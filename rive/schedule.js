/* Rive schedule engine. Copyright 2026 Rive contributors. Apache-2.0
 *
 * Reads atlas.json with trips.json (see scripts/gtfs-trips.mjs for its format)
 * and answers two questions: what leaves this stop, and how do I get there.
 * No DOM and no network. The page riders load, the watch face's page and the
 * Next app all run this one copy.
 *
 * Minutes here count from the start of today's service day. That is midnight,
 * except on the two nights a year the clocks change: GTFS measures a day from
 * noon minus twelve hours. `wallMinutes` turns them into what a clock shows.
 */

/** @typedef {{ id: string, name: string, lon: number, lat: number, code?: string, kind?: number, agencyId?: string, parent?: string, children?: string[], routes?: string[] }} Stop */
/** @typedef {{ id: string, shortName: string, longName: string, type: number, color: string, textColor: string, agencyId: string, dirs: Array<{ id: number, headsign: string, line: string, stops: string[] }> }} Route */
/** @typedef {{ lon: number, lat: number, label?: string, name?: string, stopId?: string }} Place */
/** @typedef {{ routeId: string, shortName: string, color: string, textColor: string, headsign: string, type: number, agencyId: string, depart: number, wait: number, times: number[], tomorrow: boolean }} BoardRow */
/** @typedef {{ kind: "walk", minutes: number, meters: number, from: Place, to: Place }} WalkLeg */
/** @typedef {{ kind: "transit", minutes: number, routeId: string, shortName: string, color: string, textColor: string, headsign: string, type: number, agencyId: string, dir: number, from: Place, to: Place, depart: number, arrive: number, stopIds: string[], onCourse?: number }} RideLeg */
/** @typedef {{ id: string, minutes: number, walkMeters: number, transfers: number, depart: number, arrive: number, legs: Array<WalkLeg | RideLeg> }} Journey */

const TZ = "America/Montreal";
const DAY = 1440;
const MINUTE_MS = 60_000;
const DAY_MS = DAY * MINUTE_MS;

/* ------------------------------------------------------------------ clock */

const civilParts = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

/** What a Montréal clock and calendar show at an instant: days since 1970, and minutes since midnight. */
export function civilTime(ms) {
  const part = {};
  for (const { type, value } of civilParts.formatToParts(new Date(ms))) part[type] = Number(value);
  return {
    day: Date.UTC(part.year, part.month - 1, part.day) / DAY_MS,
    minutes: part.hour * 60 + part.minute,
  };
}

/** Days since 1970 of a YYYYMMDD. */
export function dayNumber(stamp) {
  return Date.UTC(Number(stamp.slice(0, 4)), Number(stamp.slice(4, 6)) - 1, Number(stamp.slice(6, 8))) / DAY_MS;
}

const origins = new Map();

/** The instant from which the GTFS times of a service day are counted: its noon, minus twelve hours. */
export function serviceOrigin(day) {
  let origin = origins.get(day);
  if (origin === undefined) {
    const guess = day * DAY_MS + 17 * 60 * MINUTE_MS; // noon EST, 13:00 EDT: never in the hour that changes
    const seen = civilTime(guess);
    origin = guess - ((seen.day - day) * DAY + seen.minutes) * MINUTE_MS;
    origins.set(day, origin);
  }
  return origin;
}

/**
 * The instant of a wall-clock time on a day. Of a time the clocks repeat, the
 * first; of a time they skip, the one an hour later.
 */
export function instantOf(day, minutes) {
  const HOUR = 60 * MINUTE_MS;
  const near = serviceOrigin(day) + minutes * MINUTE_MS;
  const shows = (ms) => {
    const seen = civilTime(ms);
    return seen.day * DAY + seen.minutes === day * DAY + minutes;
  };
  return [near - HOUR, near].find(shows) ?? near + HOUR;
}

/* ---------------------------------------------------------------- network */

export class MismatchedFiles extends Error {
  constructor() {
    super("atlas.json and trips.json come from two different builds");
    this.name = "MismatchedFiles";
  }
}

function decodeNumbers(text) {
  if (text.includes(",")) return text.split(",").map(Number);
  return Array.from(text, (c) => parseInt(c, 36));
}

/** Minutes after the first departure at which a run arrives at and leaves each stop. */
function decodeRun(text) {
  const [hops, waits] = text.split("|").map(decodeNumbers);
  let at = 0;
  const leave = hops.map((hop) => (at += hop));
  return { leave, arrive: waits ? leave.map((minute, i) => minute - waits[i]) : leave };
}

/**
 * The atlas with only the lines a rider can take. An agency's file can list its
 * buses on their way to and from the garage as lines too, where nobody may get
 * on, and lines that no trip runs on.
 */
function withoutIdleLines(atlas, patterns) {
  const taken = new Set(
    patterns.flatMap(({ r, s, x = [], e = [] }) => {
      const on = s.findIndex((_, i) => !x.includes(i));
      return s.some((_, i) => on !== -1 && i > on && !e.includes(i)) ? [r] : [];
    }),
  );
  const isTaken = (id) => taken.has(id);
  return {
    ...atlas,
    routes: atlas.routes.filter((route) => isTaken(route.id)),
    stops: atlas.stops.map((stop) => ((stop.routes ?? []).every(isTaken) ? stop : { ...stop, routes: stop.routes.filter(isTaken) })),
  };
}

/**
 * Index one city. Cheap: lists of times are only unpacked for the lines asked about.
 * @param {any} atlas
 * @param {any} trips
 */
export function openNetwork(atlas, trips) {
  if (trips?.v !== 1) throw new Error("unknown trips.json format");
  if (trips.build !== atlas.meta?.build) throw new MismatchedFiles();
  const shown = withoutIdleLines(atlas, trips.patterns);
  /** @type {Map<string, Route>} */
  const routes = new Map([...(trips.routes ?? []), ...atlas.routes].map((route) => [route.id, route]));
  /** @type {Map<string, Stop>} */
  const stops = new Map([...(trips.stopsExtra ?? []), ...shown.stops].map((stop) => [stop.id, stop]));
  /** @type {Map<string, number>} */
  const stopIndex = new Map(trips.stops.map((id, i) => [id, i]));
  const places = trips.stops.map((id) => stops.get(id));
  const calls = trips.stops.map(() => []);
  let lastMinute = 0;
  const patterns = trips.patterns.map((packed, p) => {
    packed.s.forEach((stop, i) => calls[stop].push(p, i));
    for (const [, starts] of packed.t) lastMinute = Math.max(lastMinute, starts[starts.length - 1]);
    return {
      route: routes.get(packed.r),
      dir: packed.d,
      headsign: packed.h,
      stops: packed.s,
      noBoarding: new Set(packed.x),
      noAlighting: new Set(packed.e),
      packed,
      runs: null,
      leads: new Map(),
    };
  });
  return {
    atlas: shown,
    routes,
    stops,
    stopIds: trips.stops,
    stopIndex,
    places,
    calls,
    patterns,
    firstDay: dayNumber(trips.from),
    services: trips.services.map(([, bits]) => bits),
    agencies: trips.agencies ?? [],
    /** How many days back a trip can still be on the road. */
    spill: Math.ceil(lastMinute / DAY),
    transferRules: null,
    grid: null,
    walks: new Map(),
  };
}

/** @typedef {ReturnType<typeof openNetwork>} Network */

function runsOf(pattern) {
  return (pattern.runs ??= pattern.packed.k.map(decodeRun));
}

/** The services that run on a day (days since 1970). @param {Network} net */
export function servicesOn(net, day) {
  const at = day - net.firstDay;
  const active = new Set();
  if (at >= 0) net.services.forEach((bits, i) => bits[at] === "1" && active.add(i));
  return active;
}

/**
 * Everything the clock decides for one question: now, and which service days
 * are on the road. `shift` turns a pass's own minutes into today's.
 * @param {Network} net
 * @param {Date | number} at
 */
export function clockOn(net, at) {
  const ms = Number(at);
  const { day } = civilTime(ms);
  const origin = serviceOrigin(day);
  const passes = [];
  for (let k = -net.spill; k <= 1; k++) {
    passes.push({
      day: day + k,
      shift: (serviceOrigin(day + k) - origin) / MINUTE_MS,
      services: servicesOn(net, day + k),
    });
  }
  return { ms, day, now: Math.floor((ms - origin) / MINUTE_MS), passes, origin };
}

/** @typedef {{ now: number, origin?: number, passes: Array<{ day: number, shift: number, services: Set<number> }>, day: number }} Clock */

/**
 * `minutes`, moved by the hour on the nights the clocks change, so that its
 * remainder by 1440 is what a clock on the wall shows then.
 * @param {Clock} clock
 * @param {number} minutes
 */
export function wallMinutes(clock, minutes) {
  if (clock.origin === undefined) return minutes;
  const off = civilTime(clock.origin + minutes * MINUTE_MS).minutes - (((minutes % DAY) + DAY) % DAY);
  return minutes + off - DAY * Math.round(off / DAY);
}

/* ------------------------------------------------------------------ board */

/** A stop's own id, its platforms, and the station it belongs to. @param {Stop} stop */
export function platformIds(stop) {
  if (!stop.children?.length) return stop.parent ? [stop.id, stop.parent] : [stop.id];
  return [...new Set([stop.id, ...stop.children, ...(stop.parent ? [stop.parent] : [])])];
}

/**
 * Every line still to leave a stop, each with its next minutes in order.
 *
 * Trips are read, not times: a bus that ends here does not leave here, and one
 * that only lets riders off is no use to someone waiting.
 *
 * A board reaches 24 hours ahead: past that, a clock time stands for two
 * departures. Tomorrow's first is only told of a line that ran today and has run
 * out. A line that did not run today says nothing about tomorrow.
 *
 * @param {Network} net
 * @param {Stop} stop
 * @param {Clock} clock
 * @param {{ perLine?: number, isClosed?: (routeId: string, stopId: string) => boolean }} [options]
 * @returns {BoardRow[]}
 */
export function boardAt(net, stop, clock, { perLine = 6, isClosed } = {}) {
  const lines = new Map();
  for (const id of platformIds(stop)) {
    const number = net.stopIndex.get(id);
    if (number === undefined) continue;
    const calls = net.calls[number];
    for (let c = 0; c < calls.length; c += 2) {
      const pattern = net.patterns[calls[c]];
      const at = calls[c + 1];
      const { route } = pattern;
      if (!route || at === pattern.stops.length - 1 || pattern.noBoarding.has(at)) continue;
      if (isClosed?.(route.id, id)) continue;
      const headsign = pattern.headsign || route.longName;
      const key = `${route.id}|${headsign}`;
      let line = lines.get(key);
      if (!line) lines.set(key, (line = { route, headsign, minutes: new Set(), ranToday: false, tomorrow: Infinity }));
      const runs = runsOf(pattern);
      for (const [services, starts, run] of pattern.packed.t) {
        for (const pass of clock.passes) {
          if (!services.some((s) => pass.services.has(s))) continue;
          if (pass.day === clock.day) line.ranToday = true;
          for (let i = 0; i < starts.length; i++) {
            const leave = starts[i] + runs[typeof run === "number" ? run : run[i]].leave[at] + pass.shift;
            if (leave < clock.now) continue;
            if (pass.day <= clock.day && leave < clock.now + DAY) line.minutes.add(leave);
            else line.tomorrow = Math.min(line.tomorrow, leave);
          }
        }
      }
    }
  }
  const rows = [];
  for (const { route, headsign, minutes, ranToday, tomorrow } of lines.values()) {
    const ranOut = minutes.size === 0 && ranToday && Number.isFinite(tomorrow);
    if (minutes.size === 0 && !ranOut) continue;
    const times = ranOut ? [tomorrow] : [...minutes].sort((a, b) => a - b).slice(0, perLine);
    rows.push({
      routeId: route.id,
      shortName: route.shortName,
      color: route.color,
      textColor: route.textColor,
      headsign,
      type: route.type,
      agencyId: route.agencyId,
      depart: times[0],
      wait: times[0] - clock.now,
      times,
      tomorrow: ranOut,
    });
  }
  return rows.sort((a, b) => a.depart - b.depart || a.shortName.localeCompare(b.shortName, "fr"));
}

/** Whether any trip calls at a stop. @param {Network} net @param {Stop} stop */
export function isServed(net, stop) {
  return platformIds(stop).some((id) => net.stopIndex.has(id));
}

/* ---------------------------------------------------------------- walking */

const WALK_METERS_PER_MINUTE = 75;
/** Twenty minutes on foot in one go: to the first stop, between two rides, or from the last. */
const MAX_WALK_METERS = 1500;
/** Closer than this, the rider is at the stop. */
const AT_STOP_METERS = 40;
/** Off one bus and onto the next, at the least. */
const MIN_CONNECTION = 2;
const MAX_RIDES = 3;

function metersBetween(a, b) {
  const rad = Math.PI / 180;
  const s =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lon - a.lon) * rad) / 2) ** 2;
  return 12_742_000 * Math.asin(Math.min(1, Math.sqrt(s)));
}

function minutesOnFoot(meters) {
  return meters > AT_STOP_METERS ? Math.max(1, Math.round(meters / WALK_METERS_PER_MINUTE)) : 0;
}

const CELL = 0.01; // about 1.1 km north to south, 0.8 km east to west

function stopsNear(net, point, radius) {
  if (!net.grid) {
    net.grid = new Map();
    net.places.forEach((place, i) => {
      if (!place) return;
      const key = `${Math.floor(place.lat / CELL)}|${Math.floor(place.lon / CELL)}`;
      const cell = net.grid.get(key);
      if (cell) cell.push(i);
      else net.grid.set(key, [i]);
    });
  }
  const near = [];
  const dLat = radius / 111_000;
  const dLon = dLat / Math.cos((point.lat * Math.PI) / 180);
  for (let y = Math.floor((point.lat - dLat) / CELL); y <= Math.floor((point.lat + dLat) / CELL); y++) {
    for (let x = Math.floor((point.lon - dLon) / CELL); x <= Math.floor((point.lon + dLon) / CELL); x++) {
      for (const stop of net.grid.get(`${y}|${x}`) ?? []) {
        const meters = metersBetween(point, net.places[stop]);
        if (meters <= radius) near.push({ stop, meters });
      }
    }
  }
  return near;
}

/** transfers.txt: how long the agency says a change takes, and which it says cannot be made. */
function transferRules(net) {
  if (net.transferRules) return net.transferRules;
  const minimum = new Map();
  const forbidden = new Set();
  const named = new Set();
  const partners = new Map();
  for (const row of net.atlas.transfers ?? []) {
    if (typeof row?.from !== "string" || typeof row.to !== "string") continue;
    const key = `${row.from}|${row.to}`;
    named.add(row.from).add(row.to);
    if (Number(row.type) === 3) forbidden.add(key);
    // Rounded up: 90 s is two minutes of a rider's day, not one.
    else if (Number(row.sec) > 0) minimum.set(key, Math.max(minimum.get(key) ?? 0, Math.ceil(Number(row.sec) / 60)));
    if (Number(row.type) !== 3 && row.from !== row.to) partners.set(row.from, [...(partners.get(row.from) ?? []), row.to]);
  }
  return (net.transferRules = { minimum, forbidden, named, partners });
}

/**
 * Minutes from stepping off at one stop to being ready to board at another, or
 * null when the agency says the change cannot be made.
 */
function connection(net, from, to, meters) {
  const rules = transferRules(net);
  const named = (stop) => platformIds(net.places[stop]).filter((id) => rules.named.has(id));
  let least = MIN_CONNECTION;
  for (const x of rules.named.size > 0 ? named(from) : []) {
    for (const y of named(to)) {
      if (rules.forbidden.has(`${x}|${y}`)) return null;
      least = Math.max(least, rules.minimum.get(`${x}|${y}`) ?? 0);
    }
  }
  return Math.max(least, minutesOnFoot(meters));
}

/** Where a rider who steps off at a stop can go and wait, and how long that takes. */
function changesFrom(net, from) {
  let list = net.walks.get(from);
  if (list) return list;
  const here = net.places[from];
  list = [];
  if (here) {
    const near = new Map(stopsNear(net, here, MAX_WALK_METERS).map(({ stop, meters }) => [stop, meters]));
    for (const id of platformIds(here).flatMap((x) => transferRules(net).partners.get(x) ?? [])) {
      const stop = net.stopIndex.get(id);
      if (stop !== undefined && !near.has(stop) && net.places[stop]) near.set(stop, metersBetween(here, net.places[stop]));
    }
    near.set(from, 0);
    for (const [stop, meters] of near) {
      const minutes = connection(net, from, stop, meters);
      if (minutes !== null) list.push({ stop, meters, minutes });
    }
  }
  net.walks.set(from, list);
  return list;
}

/* --------------------------------------------------------------- journeys */

const lineups = new WeakMap();

/**
 * The trips of a pattern that run around `clock`, as lists in which no bus
 * overtakes another: at every stop, the next one in the list is the next to
 * come. One list is nearly always enough. An express that serves the same stops
 * as a slower bus, and passes it on the way, makes a second.
 */
function lineupsOf(pattern, clock) {
  let ofClock = lineups.get(clock);
  if (!ofClock) lineups.set(clock, (ofClock = new Map()));
  let lists = ofClock.get(pattern);
  if (lists) return lists;
  const runs = runsOf(pattern);
  const longest = Math.max(...runs.map(({ leave }) => leave[leave.length - 1]));
  const trips = [];
  for (const [services, starts, run] of pattern.packed.t) {
    for (const pass of clock.passes) {
      if (!services.some((s) => pass.services.has(s))) continue;
      for (let i = 0; i < starts.length; i++) {
        const start = starts[i] + pass.shift;
        if (start + longest >= clock.now) trips.push({ start, run: typeof run === "number" ? run : run[i] });
      }
    }
  }
  trips.sort((a, b) => a.start - b.start);
  lists = [];
  for (const trip of trips) {
    const list = lists.find((other) => staysBehind(pattern, trip, other[other.length - 1]));
    if (list) list.push(trip);
    else lists.push([trip]);
  }
  ofClock.set(pattern, lists);
  return lists;
}

/** Whether a trip is never ahead of the one before it, at any stop. */
function staysBehind(pattern, trip, before) {
  if (trip.run === before.run) return trip.start >= before.start;
  const key = `${before.run}|${trip.run}`;
  let lead = pattern.leads.get(key);
  if (lead === undefined) {
    const [a, b] = [runsOf(pattern)[before.run], runsOf(pattern)[trip.run]];
    lead = Math.max(...a.leave.map((minute, i) => Math.max(minute - b.leave[i], a.arrive[i] - b.arrive[i])));
    pattern.leads.set(key, lead);
  }
  return trip.start - before.start >= lead;
}

/** The first trip of a lineup to leave stop `at` at or after `ready`. */
function catchTrip(runs, trips, at, ready) {
  let lo = 0;
  let hi = trips.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (trips[mid].start + runs[trips[mid].run].leave[at] < ready) lo = mid + 1;
    else hi = mid;
  }
  return trips[lo];
}

const lineKey = (route) => `${route.agencyId}|${route.shortName}`;

/** The stops within reach of a place on foot, in metres. At a stop the rider named, there is no walk. */
function onFoot(net, place) {
  const reach = new Map(stopsNear(net, place, MAX_WALK_METERS).map(({ stop, meters }) => [stop, meters]));
  const named = place.stopId ? net.stops.get(place.stopId) : undefined;
  for (const id of named ? platformIds(named) : []) {
    const stop = net.stopIndex.get(id);
    if (stop !== undefined) reach.set(stop, 0);
  }
  return reach;
}

/**
 * Round by round: where can the rider be with one ride, with two, with three.
 * Each round boards real trips from where the round before could be ready, so an
 * arrival is the minute that very bus arrives, and a connection is one it makes.
 */
function search(net, { from, to, clock, isClosed, banned, latest }) {
  const count = net.places.length;
  const ready = [new Map()];
  const access = onFoot(net, from);
  const egress = onFoot(net, to);
  for (const [stop, meters] of access) ready[0].set(stop, clock.now + minutesOnFoot(meters));
  if (access.size === 0 || egress.size === 0) return [];

  const bestReady = new Float64Array(count).fill(Infinity);
  const bestArrive = new Float64Array(count).fill(Infinity);
  for (const [stop, minute] of ready[0]) bestReady[stop] = minute;
  let bestEnd = latest;
  const rides = [];
  const changes = [];
  const found = [];

  for (let round = 0; round < MAX_RIDES; round++) {
    const metersTo = (stop) => (round === 0 ? access.get(stop) : changes[round - 1].get(stop).meters);
    const queue = new Map();
    for (const stop of ready[round].keys()) {
      const calls = net.calls[stop];
      for (let c = 0; c < calls.length; c += 2) {
        const at = calls[c + 1];
        if (!(at >= queue.get(calls[c]))) queue.set(calls[c], at);
      }
    }
    const ride = new Map();
    let end = null;
    for (const [p, first] of queue) {
      const pattern = net.patterns[p];
      const { route, stops } = pattern;
      if (!route || banned?.has(lineKey(route))) continue;
      const runs = runsOf(pattern);
      for (const trips of lineupsOf(pattern, clock)) {
        let trip = null;
        let boarded = -1;
        for (let at = first; at < stops.length; at++) {
          const stop = stops[at];
          const closed = isClosed?.(route.id, net.places[stop]?.id);
          if (trip && !closed && !pattern.noAlighting.has(at)) {
            const minute = trip.start + runs[trip.run].arrive[at];
            if (minute < bestArrive[stop] && minute < bestEnd) {
              bestArrive[stop] = minute;
              ride.set(stop, { pattern, board: boarded, alight: at, start: trip.start, run: trip.run, arrive: minute });
              if (egress.has(stop)) {
                const total = minute + minutesOnFoot(egress.get(stop));
                // As soon by either stop: the one with less to walk.
                if (total < bestEnd || (total === bestEnd && end && egress.get(stop) < egress.get(end.stop))) {
                  bestEnd = total;
                  end = { stop, arrive: total };
                }
              }
            }
          }
          if (closed || at === stops.length - 1 || pattern.noBoarding.has(at)) continue;
          const from = ready[round].get(stop);
          if (from === undefined || (trip && from > trip.start + runs[trip.run].leave[at])) continue;
          const caught = catchTrip(runs, trips, at, from);
          // Of the stops where the same bus can be caught, the one the rider walks least to.
          if (caught && (caught !== trip || metersTo(stop) < metersTo(stops[boarded]))) {
            trip = caught;
            boarded = at;
          }
        }
      }
    }
    rides.push(ride);
    if (end) found.push({ round, ...end });
    if (round === MAX_RIDES - 1) break;
    const next = new Map();
    const change = new Map();
    for (const [stop, { arrive }] of ride) {
      for (const walk of changesFrom(net, stop)) {
        const minute = arrive + walk.minutes;
        if (minute >= bestReady[walk.stop] || minute >= bestEnd) continue;
        bestReady[walk.stop] = minute;
        next.set(walk.stop, minute);
        change.set(walk.stop, { from: stop, meters: walk.meters, minutes: walk.minutes });
      }
    }
    ready.push(next);
    changes.push(change);
    if (next.size === 0) break;
  }

  return found.map(({ round, stop, arrive }) => {
    const legs = [];
    let at = stop;
    for (let r = round; r >= 0; r--) {
      const taken = rides[r].get(at);
      const board = taken.pattern.stops[taken.board];
      legs.unshift({ ...taken, from: board, to: at });
      if (r > 0) {
        const change = changes[r - 1].get(board);
        legs[0].change = change;
        at = change.from;
      } else {
        at = board;
      }
    }
    return { legs, arrive, access: access.get(at), egress: egress.get(stop) };
  });
}

function placeOf(stop) {
  return { lon: stop.lon, lat: stop.lat, name: stop.name, label: stop.name, stopId: stop.id };
}

/**
 * Ways to go by bus, metro or ferry, soonest arrival first.
 *
 * After the best of all, the search runs again without the line it set out on,
 * so that the rider sees the other line at the corner too. An option that takes
 * more than twice as long as the best one is no option.
 *
 * @param {Network} net
 * @param {{ from: Place, to: Place, clock: Clock, options?: number, isClosed?: (routeId: string, stopId: string) => boolean }} query
 * @returns {Journey[]}
 */
export function findJourneys(net, { from, to, clock, options = 4, isClosed }) {
  const journeys = [];
  const banned = new Set();
  let latest = Infinity;
  for (let pass = 0; pass < options; pass++) {
    const found = search(net, { from, to, clock, isClosed, banned, latest });
    if (found.length === 0) break;
    journeys.push(...found);
    const best = Math.min(...journeys.map((journey) => journey.arrive)) - clock.now;
    latest = clock.now + Math.max(2 * best, best + 30);
    for (const { legs } of found) banned.add(lineKey(legs[0].pattern.route));
  }
  const seen = new Set();
  return journeys
    .filter((journey) => journey.arrive <= latest)
    .map((journey) => describeJourney(net, journey, from, to, clock))
    .sort((a, b) => a.arrive - b.arrive || a.transfers - b.transfers || a.walkMeters - b.walkMeters)
    .filter(({ id }) => !seen.has(id) && seen.add(id));
}

function describeJourney(net, { legs: rides, arrive, access, egress }, from, to, clock) {
  const legs = [];
  let walked = 0;
  const walk = (meters, minutes, a, b) => {
    walked += meters;
    legs.push({ kind: "walk", minutes, meters: Math.round(meters), from: a, to: b });
  };
  for (const [i, ride] of rides.entries()) {
    const { route } = ride.pattern;
    const board = placeOf(net.places[ride.from]);
    const alight = placeOf(net.places[ride.to]);
    const depart = ride.start + runsOf(ride.pattern)[ride.run].leave[ride.board];
    if (i === 0) {
      if (minutesOnFoot(access) > 0) walk(access, minutesOnFoot(access), from, board);
    } else {
      walk(ride.change.meters, ride.change.minutes, placeOf(net.places[ride.change.from]), board);
    }
    legs.push({
      kind: "transit",
      minutes: ride.arrive - depart,
      routeId: route.id,
      shortName: route.shortName,
      color: route.color,
      textColor: route.textColor,
      headsign: ride.pattern.headsign || route.longName,
      type: route.type,
      agencyId: route.agencyId,
      dir: ride.pattern.dir,
      from: board,
      to: alight,
      depart,
      arrive: ride.arrive,
      stopIds: ride.pattern.stops.slice(ride.board, ride.alight + 1).map((stop) => net.stopIds[stop]),
      onCourse: boardsOnCourse(net, ride),
    });
  }
  if (minutesOnFoot(egress) > 0) walk(egress, minutesOnFoot(egress), placeOf(net.places[rides[rides.length - 1].to]), to);
  const transit = legs.filter((leg) => leg.kind === "transit");
  return {
    id: transit.map((leg) => `${leg.routeId}:${leg.from.stopId}:${leg.to.stopId}:${leg.depart}`).join("|"),
    minutes: arrive - clock.now,
    walkMeters: Math.round(walked),
    transfers: rides.length - 1,
    depart: legs[0].kind === "walk" ? clock.now : transit[0].depart,
    arrive,
    legs,
  };
}

/* --------------------------------------------------------------- geometry */

/** Encoded polylines count in 1e-5 of a degree. */
const POLYLINE_STEP = 1e-5;

/**
 * The part of a line's drawing that a ride covers, [lon, lat] points.
 *
 * A bus passes some corners twice, so the nearest point to a stop can be on the
 * way back. All the stops of the course are matched to the drawing in order,
 * together, for the least total distance, and the ride is cut out of that. A
 * ride that leaves the drawn course (a short turn, a school variant) is drawn
 * from stop to stop instead.
 *
 * @param {Network} net
 * @param {{ routeId: string, dir: number, stopIds: string[], onCourse?: number }} leg
 * @param {(encoded: string) => number[][]} decode
 * @returns {number[][]}
 */
export function ridePath(net, leg, decode) {
  const spot = (id) => net.stops.get(id);
  const straight = leg.stopIds.map(spot).filter(Boolean).map((stop) => [stop.lon, stop.lat]);
  const drawn = net.routes.get(leg.routeId)?.dirs.find((dir) => dir.id === leg.dir);
  const at = drawn?.line ? (leg.onCourse ?? positionOn(drawn.stops, leg.stopIds)) : -1;
  if (at === -1 || !drawn.stops.every(spot)) return straight;
  const line = decode(drawn.line);
  if (line.length < 2 || straight.length < 2) return straight;
  const course = drawn.stops.map(spot);
  const cos = Math.cos((course[0].lat * Math.PI) / 180);
  const gap = (stop, [lon, lat]) => ((lon - stop.lon) * cos) ** 2 + (lat - stop.lat) ** 2;
  let cost = line.map((point) => gap(course[0], point));
  const came = [];
  for (const stop of course.slice(1)) {
    let best = 0;
    const back = [];
    cost = line.map((point, v) => {
      if (cost[v] < cost[best]) best = v;
      back.push(best);
      return cost[best] + gap(stop, point);
    });
    came.push(back);
  }
  const vertex = [cost.indexOf(Math.min(...cost))];
  for (const back of came.reverse()) vertex.unshift(back[vertex[0]]);
  const [first, last] = [vertex[at], vertex[at + leg.stopIds.length - 1]];
  // The stop itself is added where the drawing starts or ends beside it, not where it is already a point of it.
  const beside = (stop, v) => gap(stop, line[v]) > POLYLINE_STEP ** 2;
  return [
    ...(beside(course[at], first) ? [straight[0]] : []),
    ...line.slice(first, last + 1),
    ...(beside(course[at + leg.stopIds.length - 1], last) ? [straight[straight.length - 1]] : []),
  ];
}

/** Where on the course a ride boards, if it calls at the course's stops one after the other. Otherwise -1. */
function positionOn(course, ride) {
  for (let i = course.indexOf(ride[0]); i !== -1; i = course.indexOf(ride[0], i + 1)) {
    if (ride.every((id, k) => course[i + k] === id)) return i;
  }
  return -1;
}

/** The same for a ride of a trip. A course can pass two stops twice, and only the whole trip tells which time this is. */
function boardsOnCourse(net, { pattern, board, alight }) {
  const course = pattern.route.dirs.find((dir) => dir.id === pattern.dir)?.stops ?? [];
  const calls = pattern.stops.map((stop) => net.stopIds[stop]);
  const whole = positionOn(course, calls);
  return whole === -1 ? positionOn(course, calls.slice(board, alight + 1)) : whole + board;
}
