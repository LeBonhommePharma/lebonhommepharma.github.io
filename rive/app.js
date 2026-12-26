/* Rive standalone atlas. Copyright 2026 Rive contributors. Apache-2.0 */
import { acquireGpuDevice, computeWallShades, metalShadeAvailable, probeGpuLabel } from "./webgpu.js";
import { observerLight } from "./celestial.js";
import { SHADE_AMBIENT, lightVectorForMap, mixHex, shadeFactor, shadeMany, wallOutwardNormal } from "./shade.js";
import {
  acceptRiderFix,
  forgetInAppLocationGrant,
  applyFusedEtaToDue,
  emptyProbeStore,
  emptyRiderStore,
  fuseRouteProbes,
  headingFromSample,
  ingestProbe,
  annotateTimeGaps,
  applyLivePulse,
  boardingStopName,
  isCrowdProbeSource,
  livePulseEnd,
  lineStrokeColor,
  livePulseFromTransit,
  mixLabel,
  navStepLabel,
  parseClock24,
  rankByDoorToDoor,
  bikeMinutes,
  roadMinutes,
  walkMinutes,
  snapToShape,
  cityForPoint,
  cityAfterHereSample,
  chipsForCities,
  CITY_VISITS,
  escapeHtml,
  resolveCityRequest,
  viewportCityHint,
  tripStrokeStyle,
  setServedCenters,
  themeButtonLabel,
} from "./rive-kit.js";
import {
  BUILDING_ENDPOINTS,
  BUILDING_ZOOM,
  MOTION_BUILDING_CAP,
  METRO_DEPTH_M,
  applyPitch,
  invertPitch,
  overpassAccessQuery,
  overpassMotionQuery,
  overpassPostBody,
  parseOverpassBuildings,
  parseOverpassWays,
} from "./buildings.js";
import {
  motionBuildingQueryAllowed,
  motionViewBbox,
  weatherFromOpenMeteo,
} from "./visibility.js";
import {
  MismatchedFiles,
  boardAt,
  civilTime,
  clockOn,
  dayNumber,
  findJourneys,
  instantOf,
  isServed,
  openNetwork,
  ridePath,
  wallMinutes,
} from "./schedule.js";
import { formatShownLine, shouldDrawPrecip, shownConditions, precipIntensity } from "./conditions.js";
import { BIKE_FEEDS, feedUrl, mergeStations, nearbyStations } from "./bikes.js";

const state = {
  city: "quebec",
  locale: "fr",
  messages: {},
  cityLocked: false,
  visitId: "",
  cityCenters: {
    quebec: { lon: -71.2082, lat: 46.8131 },
    montreal: { lon: -73.5673, lat: 45.5017 },
    sherbrooke: { lon: -71.8908, lat: 45.4042 },
    "trois-rivieres": { lon: -72.5415, lat: 46.3432 },
  },
  cityNames: {
    quebec: "Québec",
    montreal: "Montréal",
    sherbrooke: "Sherbrooke",
    "trois-rivieres": "Trois-Rivières",
  },
  /** The city being loaded, or loaded last if that failed. `city` is the one on screen. */
  wantedCity: "",
  atlas: null,
  /** The atlas with every trip it runs, as schedule.js reads them. */
  net: null,
  /** The instant the rider asked about, once a time was typed. Null follows the clock. */
  at: null,
  query: "",
  destQuery: "",
  dest: null,
  trips: [],
  tripIndex: 0,
  navigating: false,
  routeId: null,
  stop: null,
  /** The stop trips leave from, when the rider has given no other start. */
  from: null,
  here: null,
  heading: null,
  rider: emptyRiderStore(),
  probes: emptyProbeStore(),
  watchId: null,
  geoStatus: "idle",
  geoError: null,
  selectingOrigin: false,
  pois: [],
  searchPois: [],
  buildings: [],
  ways: [],
  weather: null,
  bikes: [],
  vehicles: [],
  tripUpdates: [],
  shapePatches: {},
  detours: [],
  theme: "day",
  sheetOpen: true,
  userMoved: false,
  pin: null,
  camera: { lon: -71.2082, lat: 46.8131, zoom: 12.4, pitch: 0 },
};

function atlasText(french, english) {
  return String(state.locale || "fr").toLowerCase().startsWith("fr") ? french : english;
}

/** Replace what a box shows, unless it shows that already: a button being pressed must not be swapped for its twin. */
const shownHtml = new WeakMap();
function setHtml(box, html) {
  if (shownHtml.get(box) === html && box.innerHTML) return false;
  box.innerHTML = html;
  shownHtml.set(box, html);
  return true;
}

function chooseAtlasLocale(wanted, available) {
  for (const raw of wanted) {
    const tag = String(raw || "").toLowerCase().replaceAll("_", "-");
    const exact = available.find((key) => key.toLowerCase() === tag);
    if (exact) return exact;
    const base = tag.split("-")[0];
    const baseMatch = available.find((key) => key.toLowerCase() === base)
      || available.find((key) => key.toLowerCase().startsWith(base + "-"));
    if (baseMatch) return baseMatch;
  }
  return available.includes("fr") ? "fr" : available.includes("en") ? "en" : available[0] || "fr";
}

function atlasLocaleTable(tables, locale) {
  return { ...tables.en, ...tables[locale.split("-")[0]], ...tables[locale] };
}

function paintAtlasLabels(table) {
  for (const element of document.querySelectorAll("[data-i18n]")) {
    const label = table[element.dataset.i18n];
    if (typeof label === "string") element.textContent = label;
  }
  for (const [marker, attribute] of [["data-i18n-aria", "aria-label"], ["data-i18n-title", "title"]]) {
    for (const element of document.querySelectorAll(`[${marker}]`)) {
      const label = table[element.getAttribute(marker)];
      if (typeof label === "string") element.setAttribute(attribute, label);
    }
  }
}

async function readJsonResponseLimited(response, maxBytes, heard = () => {}) {
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const advertised = response.headers.get("content-length");
  if (advertised && Number(advertised) > maxBytes) throw new Error("Response too large");
  if (!response.body) throw new Error("Response has no body");
  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    heard();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new Error("Response too large");
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return JSON.parse(new TextDecoder().decode(bytes));
}

/**
 * How long a connection may stay silent. The wait starts over with the headers
 * and with every chunk: a slow phone finishes its download, however long that
 * takes, and a dead connection does not leave a spinner up for ever.
 */
const FETCH_SILENCE_MS = 20_000;

async function fetchJsonLimited(url, init = {}, maxBytes = 4 * 1024 * 1024) {
  const request = new AbortController();
  let silence = 0;
  const heard = () => {
    clearTimeout(silence);
    silence = setTimeout(() => request.abort(), FETCH_SILENCE_MS);
  };
  heard();
  try {
    const response = await fetch(url, { ...init, redirect: "error", signal: request.signal });
    heard();
    return await readJsonResponseLimited(response, maxBytes, heard);
  } finally {
    clearTimeout(silence);
  }
}

function fold(value) {
  if (typeof value !== "string") return "";
  return value
    .slice(0, 4000)
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const SEARCH_INTENT_WORDS = new Set([
  "a",
  "at",
  "de",
  "des",
  "du",
  "from",
  "horaire",
  "itineraire",
  "near",
  "nearby",
  "ou",
  "pour",
  "prochain",
  "prochains",
  "schedule",
  "to",
  "trajet",
  "vers",
  "where",
]);

function searchTokens(value) {
  return fold(value)
    .split(/\s+/)
    // A lone letter is an elision ("d'Youville"); a lone digit is a line.
    .filter((token) => token.length > 1 || /\d/.test(token))
    .map((token) => token.slice(0, 64))
    .slice(0, 8);
}

function searchSimilarity(query, candidate) {
  if (!query || !candidate) return 0;
  if (query === candidate) return 1;
  if (query.length >= 4 && candidate.startsWith(query)) return 0.86;
  if (query.startsWith(candidate) && candidate.length >= 3 && query.length - candidate.length <= 2) return 0.86;
  if (query.length >= 4 && candidate.includes(query) && candidate.length <= query.length * 2) return 0.74;
  if (candidate.length >= 3 && query.length >= 4 && query.includes(candidate) && query.length <= candidate.length * 2) return 0.74;
  if (query.length < 4 || candidate.length < 3) return 0;
  const maxDistance = query.length >= 5 ? 2 : 1;
  if (Math.abs(query.length - candidate.length) > Math.max(2, Math.floor(query.length / 3))) return 0;
  let beforePrevious = null;
  let previous = Array.from({ length: candidate.length + 1 }, (_, i) => i);
  for (let i = 1; i <= query.length; i++) {
    const current = [i];
    for (let j = 1; j <= candidate.length; j++) {
      const cost = query[i - 1] === candidate[j - 1] ? 0 : 1;
      const transposition = beforePrevious && i > 1 && j > 1 && query[i - 1] === candidate[j - 2] && query[i - 2] === candidate[j - 1] ? beforePrevious[j - 2] + 1 : Infinity;
      const value = Math.min(current[j - 1] + 1, previous[j] + 1, previous[j - 1] + cost, transposition);
      current[j] = value;
    }
    beforePrevious = previous;
    previous = current;
  }
  const distance = previous[candidate.length];
  return distance <= maxDistance ? Math.max(0.52, 1 - distance / Math.max(query.length, candidate.length)) : 0;
}

function searchImportance(value) {
  return Math.max(0, Math.min(100, Number.isFinite(Number(value)) ? Number(value) : 0));
}

function searchMatchScore(query, queryTokens, fields) {
  const normalized = fields.map(fold).filter(Boolean);
  if (!normalized.length || !queryTokens.length) return 0;
  const exact = normalized.some((field) => field === query);
  const starts = normalized.some((field) => field.startsWith(query));
  const candidates = [...new Set(normalized.flatMap(searchTokens))];
  let matched = 0;
  let similarity = 0;
  for (const [i, token] of queryTokens.entries()) {
    // The last word is still being typed: "uni" is on its way to "Université", "80" to "807".
    const typing = i === queryTokens.length - 1;
    const best = Math.max(0, ...candidates.map((candidate) => (typing && candidate !== token && candidate.startsWith(token) ? 0.86 : searchSimilarity(token, candidate))));
    if (best > 0) {
      matched += 1;
      similarity += best;
    }
  }
  if (!matched) return 0;
  const coverage = matched / queryTokens.length;
  if (coverage < (queryTokens.length <= 2 ? 1 : 0.5)) return 0;
  const base = exact ? 100 : starts ? 84 : coverage === 1 ? 72 : 42 + coverage * 24;
  return base + (similarity / matched) * 26 - (queryTokens.length - matched) * 6;
}

function searchStopImportance(stop) {
  return Math.max(
    searchImportance(stop.importance),
    searchImportance(stop.popularity),
    (stop.kind === 1 ? 58 : 0) +
      Math.min(24, Math.log2(1 + (stop.routes || []).length) * 8) +
      Math.min(18, (stop.children || []).length * 4) +
      (stop.temporary ? 0 : 8),
  );
}

function searchRouteImportance(route) {
  const stopCount = (route.dirs || []).reduce((n, dir) => n + (dir.stops || []).length, 0);
  return Math.max(searchImportance(route.importance), (route.type === 1 ? 58 : 0) + Math.min(32, Math.log2(1 + stopCount) * 4));
}

function searchPointProximity(point) {
  if (!state.here || !point || !Number.isFinite(point.lon) || !Number.isFinite(point.lat)) return 0;
  const meters = haversineMeters(state.here, point);
  return Number.isFinite(meters) && meters < 3000 ? (1 - meters / 3000) * 24 : 0;
}

function searchPlaces(atlas, query, limit = 7) {
  const q = fold(query);
  if (q.length > 512) return [];
  const allTokens = searchTokens(q);
  const contextWords = new Set([
    ...searchTokens(atlas.meta?.city),
    ...searchTokens(atlas.meta?.name),
    ...searchTokens(atlas.meta?.agencyId),
  ]);
  const queryTokens = allTokens.filter((token) => !SEARCH_INTENT_WORDS.has(token) && !contextWords.has(token));
  const withoutIntent = allTokens.filter((token) => !SEARCH_INTENT_WORDS.has(token));
  const tokens = (queryTokens.length ? queryTokens : withoutIntent.length ? withoutIntent : allTokens).slice(0, 8);
  if (!q || !tokens.length) return [];
  const hits = [];
  // Digits are a line, or the whole number on a stop's pole: "80" is not the start of stop 8002.
  const digits = /^\d+$/.test(q);
  const pool = atlas === state.atlas ? liveStops() : atlas.stops;
  for (const stop of pool) {
    if (stop.kind === 2) continue;
    if (!stop.temporary && !stopHasService(stop)) continue;
    const code = digits && !searchTokens(String(stop.code ?? "")).includes(q) ? null : stop.code;
    const relevance = searchMatchScore(q, tokens, [stop.name, code, stop.agencyId, ...(stop.aliases || [])]);
    if (!relevance) continue;
    const importance = searchStopImportance(stop);
    const codeBoost = fold(stop.code) === q ? 48 : 0;
    hits.push({ kind: "stop", stop, importance, score: relevance + importance * 1.15 + codeBoost + searchPointProximity(stop) });
  }
  for (const route of atlas.routes || []) {
    const relevance = searchMatchScore(q, tokens, [route.shortName, route.longName, route.agencyId, route.agencyName, ...(route.aliases || [])]);
    if (!relevance) continue;
    const importance = searchRouteImportance(route);
    const codeBoost = fold(route.shortName) === q ? 48 : 0;
    hits.push({ kind: "route", route, importance, score: relevance + importance * 1.15 + codeBoost });
  }
  for (const poi of state.searchPois || []) {
    const relevance = searchMatchScore(q, tokens, [poi.name, poi.category, ...(poi.aliases || [])]);
    if (!relevance) continue;
    const importance = Math.max(searchImportance(poi.popularity), searchImportance(poi.importance));
    hits.push({ kind: "poi", poi, importance, score: relevance + importance * 1.15 + searchPointProximity(poi) });
  }
  hits.sort((a, b) => b.score - a.score || b.importance - a.importance);
  return hits.slice(0, Math.min(20, Math.max(1, Math.floor(limit))));
}

function haversineMeters(a, b) {
  const R = 6371000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLon = ((b.lon - a.lon) * Math.PI) / 180;
  const la1 = (a.lat * Math.PI) / 180;
  const la2 = (b.lat * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(la1) * Math.cos(la2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

function pinHereForCity(here, center, maxMeters = 40000) {
  if (here && (here.source === "gps" || here.source === "manual") && Number.isFinite(here.lon) && Number.isFinite(here.lat)) {
    const meters = haversineMeters(here, center);
    if (Number.isFinite(meters) && meters <= maxMeters) {
      return { ...here };
    }
  }
  return { lon: center.lon, lat: center.lat, source: "map" };
}

/** Whether any trip calls there at all. */
function stopHasService(stop) {
  return !state.net || isServed(state.net, stop);
}

function nearbyStops(stops, point, radiusM = 700, limit = 14) {
  if (!point || !Number.isFinite(point.lon) || !Number.isFinite(point.lat)) return [];
  const out = [];
  for (const stop of stops) {
    if (stop.kind === 2) continue;
    if (!stop.temporary && !stopHasService(stop)) continue;
    if (!Number.isFinite(stop.lon) || !Number.isFinite(stop.lat)) continue;
    const meters = haversineMeters(point, { lon: stop.lon, lat: stop.lat });
    if (!Number.isFinite(meters) || meters > radiusM) continue;
    out.push({ ...stop, meters: Math.round(meters * 10) / 10 });
  }
  out.sort((a, b) => {
    if (a.temporary !== b.temporary) return a.temporary ? -1 : 1;
    if (a.kind !== b.kind) return a.kind === 1 ? -1 : b.kind === 1 ? 1 : 0;
    return a.meters - b.meters;
  });
  return out.slice(0, limit);
}

function epochMs(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return undefined;
  return n < 1e12 ? n * 1000 : n;
}

function parseTempStops(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const row of raw.slice(0, 500)) {
    if (!row || typeof row !== "object") continue;
    const lon = Number(row.lon ?? row.longitude ?? row.stop_lon);
    const lat = Number(row.lat ?? row.latitude ?? row.stop_lat);
    if (!Number.isFinite(lon) || !Number.isFinite(lat) || lon < -180 || lon > 180 || lat < -90 || lat > 90 || (lon === 0 && lat === 0)) continue;
    const id = typeof row.id === "string" ? row.id : row.stopId || row.stop_id;
    if (!id) continue;
    out.push({
      id: String(id).slice(0, 128),
      name: (typeof row.name === "string" && row.name ? row.name : String(row.stop_name || id)).slice(0, 160),
      lon,
      lat,
      routeId: typeof row.routeId === "string" ? row.routeId : typeof row.route_id === "string" ? row.route_id : undefined,
    });
  }
  return out;
}

function mergeStopsWithDetours(stops, detours) {
  const banned = new Map();
  for (const d of detours || []) {
    for (const id of d.skipStopIds || []) {
      const set = banned.get(id) || new Set();
      set.add(d.routeId || "*");
      banned.set(id, set);
    }
  }
  const out = [];
  for (const stop of stops || []) {
    const drop = banned.get(stop.id);
    if (!drop) {
      out.push({ ...stop, routes: [...(stop.routes || [])] });
      continue;
    }
    if (drop.has("*")) continue;
    const routes = (stop.routes || []).filter((id) => !drop.has(id));
    if (!routes.length && (stop.routes || []).length) continue;
    out.push({ ...stop, routes });
  }
  for (const d of detours || []) {
    for (const temp of d.tempStops || []) {
      const hit = out.find((s) => s.id === temp.id);
      const rid = temp.routeId || d.routeId;
      if (hit) {
        if (rid && !hit.routes.includes(rid)) hit.routes.push(rid);
        hit.temporary = true;
        continue;
      }
      out.push({
        id: temp.id,
        name: temp.name,
        lon: temp.lon,
        lat: temp.lat,
        routes: rid ? [rid] : [],
        kind: 0,
        temporary: true,
      });
    }
  }
  return out;
}

function detourIsActive(detour, now) {
  const clock = typeof now === "number" && Number.isFinite(now) ? now : Date.now();
  if (typeof detour.from === "number" && Number.isFinite(detour.from) && clock < detour.from) return false;
  if (typeof detour.until === "number" && Number.isFinite(detour.until) && clock >= detour.until) return false;
  return true;
}

function liveDetours(now) {
  return (state.detours || []).filter((d) => detourIsActive(d, now));
}

/** Every stop of the city. Called for each frame drawn, so the stops are only copied when a detour changes them. */
function liveStops() {
  if (!state.atlas) return [];
  const detours = liveDetours();
  return detours.length ? mergeStopsWithDetours(state.atlas.stops, detours) : state.atlas.stops;
}

/** What the board and the planner ask of a stop on a line: is it closed by a detour? */
function closedStops() {
  const detours = liveDetours().filter((detour) => (detour.skipStopIds || []).length > 0);
  if (!detours.length) return undefined;
  return (routeId, stopId) =>
    detours.some((detour) => (!detour.routeId || detour.routeId === routeId) && detour.skipStopIds.includes(stopId));
}

function activeDetourForRoute(routeId) {
  return liveDetours().find((d) => !d.routeId || d.routeId === routeId) || null;
}

function detourAlertHtml(detour, stop) {
  if (!detour) return "";
  const title = detour.title || atlasText("Détour en cours", "Detour under way");
  const description = detour.description || atlasText("Le parcours est temporairement modifié.", "The route is temporarily changed.");
  const closed = stop && (detour.skipStopIds || []).includes(stop.id);
  const stopLine = closed ? `${atlasText("Arrêt temporairement non desservi :", "Stop temporarily not served:")} ${escapeHtml(stop.name)}. ` : "";
  const source = typeof detour.sourceUrl === "string" && detour.sourceUrl.startsWith("https://") ? detour.sourceUrl : "";
  const sourceLink = source ? ` <a href="${escapeHtml(source)}" rel="noopener">${atlasText("Avis officiel", "Official notice")}</a>` : "";
  return `<div class="alert" role="status"><strong>${escapeHtml(title)}</strong><br>${stopLine}${escapeHtml(description)}${sourceLink}</div>`;
}

function findStop(id) {
  return liveStops().find((s) => s.id === id) || state.atlas?.stops.find((s) => s.id === id);
}

/** The instant the page answers for: the one the rider typed, until it comes, and otherwise now. */
function queryTime() {
  if (state.at !== null && state.at <= Date.now()) state.at = null;
  return state.at ?? Date.now();
}

/** What a clock on the wall shows at that instant, in minutes since midnight. */
function clockMinutes() {
  return civilTime(queryTime()).minutes;
}

let clockShown = null;
/** The same instant as the schedule reads it. One object a minute: the planner keeps its working on it. */
function currentClock() {
  const minute = Math.floor(queryTime() / 60_000);
  if (clockShown?.net !== state.net || clockShown.minute !== minute) {
    clockShown = { net: state.net, minute, clock: clockOn(state.net, minute * 60_000) };
  }
  return clockShown.clock;
}

/** A minute of the schedule, as the clock on the wall will show it. */
function showTime(clock, minutes) {
  return formatClock(wallMinutes(clock, minutes));
}

/** The next time a clock shows `minutes`: later today, or tomorrow. This very minute is no request at all. */
function nextInstant(minutes) {
  const now = civilTime(Date.now());
  if (minutes === now.minutes) return null;
  return instantOf(minutes > now.minutes ? now.day : now.day + 1, minutes);
}

/** "demain " in front of a time that is not today. A typed time that has gone by today is one. */
function dayWord(instant = queryTime()) {
  const days = civilTime(instant).day - civilTime(Date.now()).day;
  return ["", atlasText("demain ", "tomorrow "), atlasText("après-demain ", "in two days ")][days] ?? "";
}

/** The time the page shows, in a sentence: "à 07:30", "demain à 07:30". */
function whenText(clock) {
  return `${dayWord()}${atlasText("à", "at")} ${showTime(clock, clock.now)}`;
}

/** Nothing leaves: "Aucun passage demain après 07:30." */
function noneAfterText(clock) {
  const time = showTime(clock, clock.now);
  return atlasText(`Aucun passage ${dayWord()}après ${time}.`, `No departures ${dayWord()}after ${time}.`);
}

/** "demain " for a departure that the board says is not in the day it was asked about. */
function rowDay(clock, row) {
  return row.tomorrow ? dayWord(clock.origin + row.depart * 60_000) : "";
}

/** The time field shows the time the page answers for. It is left alone while the rider types in it. */
function fillClockInput(force) {
  const input = document.getElementById("at");
  if (!input || (!force && input === document.activeElement)) return;
  input.value = formatClock(clockMinutes());
}

/** An empty field follows the clock again. A time nobody can read changes nothing. */
function readClockInput() {
  const input = document.getElementById("at");
  const typed = parseClock24(input.value);
  if (typed !== null) state.at = nextInstant(typed);
  else if (!input.value.trim()) state.at = null;
  fillClockInput(true);
}

function detectCity(lon, lat) {
  return cityForPoint(lon, lat, state.cityCenters);
}

/** One leg made by one's own means, straight from here to there. */
function ownLeg(kind, minutes, meters, from, to) {
  const word = kind === "walk" ? atlasText("Marche", "Walk") : kind === "bike" ? atlasText("Vélo", "Bike") : atlasText("Auto", "Car");
  return {
    kind,
    minutes,
    meters: Math.round(meters),
    label: `${word} ${formatMeters(meters)}`,
    from,
    to,
    line: [
      [from.lon, from.lat],
      [to.lon, to.lat],
    ],
  };
}

/** A journey the schedule found, with what the map, the card and the watch face need of it. */
function dressJourney(journey, clock) {
  const legs = journey.legs.map((leg, i) => {
    if (leg.kind === "transit") {
      const detourShape = activeDetourForRoute(leg.routeId)?.shape;
      return {
        ...leg,
        clocks: [showTime(clock, leg.depart), showTime(clock, leg.arrive)],
        // An instant means the same thing tomorrow; a minute of the day does not.
        departAt: clock.origin + leg.depart * 60_000,
        line: ridePath(state.net, leg, detourShape ? () => coordsFor(detourShape) : coordsFor),
      };
    }
    const walk = ownLeg("walk", leg.minutes, leg.meters, leg.from, leg.to);
    const between = journey.legs[i - 1]?.kind === "transit" && journey.legs[i + 1]?.kind === "transit";
    if (!between) return walk;
    const here = atlasText("Correspondance au même arrêt", "Change at the same stop");
    return { ...walk, change: true, label: leg.from.stopId === leg.to.stopId ? here : `${atlasText("Correspondance", "Change")} · ${walk.label}` };
  });
  timeLegs(legs);
  return { ...journey, leave: legs[0].start, legs };
}

/** When each leg begins and ends. The walk to the first stop begins as late as it can: nobody waits at a pole for it. */
function timeLegs(legs) {
  const first = legs.findIndex((leg) => leg.kind === "transit");
  let at = first > 0 ? legs[first].depart - legs[0].minutes : 0;
  for (const leg of legs) {
    leg.start = leg.kind === "transit" ? leg.depart : at;
    leg.end = leg.kind === "transit" ? leg.arrive : at + leg.minutes;
    at = leg.end;
  }
}

/**
 * Ways to get there, in the order the page shows them. First what the page is
 * for: the agencies' trips, and going on foot, soonest there first. A bike or a
 * car comes after them, as another way to go. It is an estimate as the crow
 * flies, so it is no measure of how late a bus is, and never the first answer.
 */
function planFromHere(from, destStop, clock) {
  if (!state.net || !from || !destStop) return [];
  const { now } = clock;
  const to = { lon: destStop.lon, lat: destStop.lat, name: destStop.name, label: destStop.name, stopId: destStop.id };
  const found = findJourneys(state.net, { from, to, clock, isClosed: closedStops() }).map((journey) => dressJourney(journey, clock));
  const others = [];
  const byOneself = (list, kind, mix, minutes, meters) => {
    list.push({
      id: kind,
      minutes,
      walkMeters: kind === "walk" ? Math.round(meters) : 0,
      depart: now,
      leave: now,
      arrive: now + minutes,
      mix,
      other: list === others,
      legs: [{ ...ownLeg(kind, minutes, meters, from, to), start: now, end: now + minutes }],
    });
  };
  const walkM = haversineMeters(from, destStop);
  const walkMin = walkMinutes(walkM);
  if (walkM <= 2800 && walkMin > 0) {
    byOneself(found, "walk", "marche", walkMin, walkM);
    byOneself(others, "bike", "vélo", bikeMinutes(walkM), walkM);
  }
  const roadMin = roadMinutes(walkM);
  if (walkM >= 500 && walkM < 200000 && roadMin > 0 && roadMin !== walkMin) byOneself(others, "road", "auto", roadMin, walkM);
  return [...annotateTimeGaps(rankByDoorToDoor(found).slice(0, 8)), ...rankByDoorToDoor(others)];
}

/** What a rider calls a line. An agency may file each variant, and each season, under an id of its own. */
function lineOf(route) {
  return `${route.agencyId}|${route.shortName}`;
}

/** Whether a route id names the line the rider chose. */
function onChosenLine(routeId) {
  if (!state.routeId || !state.net) return false;
  const [chosen, other] = [state.routeId, routeId].map((id) => state.net.routes.get(id));
  return routeId === state.routeId || Boolean(chosen && other && lineOf(chosen) === lineOf(other));
}

/** How far off a line can be and still be offered, and its departures shown. */
const LINE_REACH_M = 1200;

function nearbyLines(atlas, here, dest, radiusM = LINE_REACH_M) {
  if (!here || !Number.isFinite(here.lon) || !Number.isFinite(here.lat)) return [];
  const poles = atlas === state.atlas ? liveStops() : atlas.stops;
  const near = nearbyStops(poles, here, radiusM, 24);
  if (!near.length) return [];
  const routes = new Map(atlas.routes.map((r) => [r.id, r]));
  const linesOf = (stop) => (stop.routes || []).flatMap((id) => (routes.has(id) ? [lineOf(routes.get(id))] : []));
  const reachesDest = dest && Number.isFinite(dest.lon) && Number.isFinite(dest.lat);
  const destLines = new Set(reachesDest ? nearbyStops(poles, dest, 900, 16).flatMap(linesOf) : []);
  const best = new Map();
  for (const stop of near) {
    for (const routeId of stop.routes || []) {
      const route = routes.get(routeId);
      if (!route || !route.shortName) continue;
      const line = lineOf(route);
      const prev = best.get(line);
      if (prev && prev.meters <= stop.meters) continue;
      best.set(line, {
        routeId: route.id,
        shortName: route.shortName,
        color: route.color,
        textColor: route.textColor,
        type: route.type,
        meters: stop.meters,
        stopId: stop.id,
        towardDest: destLines.has(line),
      });
    }
  }
  return [...best.values()].sort((a, b) => {
    const metroA = a.type === 1 ? 0 : a.type === 2 ? 1 : 2;
    const metroB = b.type === 1 ? 0 : b.type === 2 ? 1 : 2;
    if (metroA !== metroB) return metroA - metroB;
    if (a.towardDest !== b.towardDest) return a.towardDest ? -1 : 1;
    return a.meters - b.meters;
  });
}

/** The next departures of the chosen line, one row a direction, at the closest stop that has any. */
function nextDueOnLine(here, clock, limit = 12) {
  if (!here || !state.net || !state.routeId) return [];
  const isClosed = closedStops();
  const near = nearbyStops(liveStops().filter((stop) => (stop.routes || []).some(onChosenLine)), here, LINE_REACH_M, 16);
  const rows = [];
  for (const stop of near) {
    for (const row of boardAt(state.net, stop, clock, { isClosed })) {
      if (!onChosenLine(row.routeId)) continue;
      rows.push({
        ...row,
        routeId: state.routeId,
        stopId: stop.id,
        stopName: stop.name,
        meters: stop.meters,
        clocks: row.times.map((minute) => showTime(clock, minute)),
        departsAt: row.times.map((minute) => clock.origin + minute * 60_000),
      });
    }
  }
  return collapseDueByDirection(rows, limit);
}

function collapseDueByDirection(rows, limit = 12) {
  const ranked = rows.slice().sort((a, b) => a.meters - b.meters || a.depart - b.depart);
  const seen = new Set();
  const unique = [];
  for (const row of ranked) {
    const key = `${row.routeId}|${fold(row.headsign)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(row);
    if (unique.length >= limit) break;
  }
  unique.sort((a, b) => a.depart - b.depart || a.meters - b.meters);
  return unique;
}

function formatRelative(wait) {
  if (wait <= 0) return atlasText("maintenant", "now");
  if (wait < 60) return `${wait} min`;
  const h = Math.floor(wait / 60);
  const m = wait % 60;
  return m === 0 ? `${h} h` : `${h} h ${m}`;
}

/** Whether the start is a point the rider gave: where they are, or a place on the map. */
function startGiven() {
  const here = state.here;
  return Boolean(here && here.source !== "map" && Number.isFinite(here.lon) && Number.isFinite(here.lat));
}

/** Where a trip starts: where the rider is, else the stop they leave from. The centre of the city is nobody's choice. */
function startPoint() {
  return startGiven() ? state.here : state.from || state.here || null;
}

function riderPoint() {
  const start = startPoint();
  if (start && start === state.from) return stopPoint(start);
  if (start && Number.isFinite(start.lon) && Number.isFinite(start.lat)) return { lon: start.lon, lat: start.lat, source: start.source };
  return { lon: state.camera.lon, lat: state.camera.lat };
}

function stopPoint(stop) {
  return { lon: stop.lon, lat: stop.lat, stopId: stop.id, name: stop.name, label: stop.name };
}

function originDescription(start = startPoint()) {
  if (start && (start === state.from || start === state.stop)) return `${atlasText("l’arrêt", "the stop")} ${escapeHtml(start.name)}`;
  if (state.here?.source === "gps") return atlasText("ta dernière position reçue", "your last received location");
  if (state.here?.source === "manual") return atlasText("ton départ choisi", "your chosen starting point");
  const name = escapeHtml(centrePlace());
  return atlasText(`le centre de ${name}, par défaut`, `${name} city centre, by default`);
}

function boardPoint() {
  if (state.stop && Number.isFinite(state.stop.lon) && Number.isFinite(state.stop.lat)) {
    return stopPoint(state.stop);
  }
  return riderPoint();
}

function pickPois(candidates, budget) {
  const n = Math.max(0, Math.floor(budget));
  if (n === 0 || !candidates.length) return [];
  return [...candidates]
    .filter((poi) => Number.isFinite(poi.popularity) && Number.isFinite(poi.lon) && Number.isFinite(poi.lat))
    .sort((a, b) => b.popularity - a.popularity || String(a.name).localeCompare(String(b.name), "fr"))
    .slice(0, n);
}

function parseRealtimePayload(raw) {
  const empty = { updates: [], vehicles: [], shapes: {}, detours: [] };
  if (!raw || typeof raw !== "object") return empty;
  const updates = [];
  const vehicles = [];
  const shapes = {};
  const detours = [];
  if (Array.isArray(raw.updates)) {
    for (const row of raw.updates.slice(0, 5000)) {
      if (!row || typeof row !== "object") continue;
      updates.push({
        routeId: typeof row.routeId === "string" ? row.routeId.slice(0, 128) : undefined,
        stopId: typeof row.stopId === "string" ? row.stopId.slice(0, 128) : undefined,
        delaySec: Number.isFinite(Number(row.delaySec)) ? Number(row.delaySec) : undefined,
        canceled: Boolean(row.canceled),
        departure: Number.isFinite(Number(row.departure)) ? Number(row.departure) : undefined,
      });
    }
  }
  if (Array.isArray(raw.vehicles)) {
    for (const row of raw.vehicles.slice(0, 5000)) {
      if (!row || !Number.isFinite(Number(row.lon)) || !Number.isFinite(Number(row.lat))) continue;
      const lon = Number(row.lon);
      const lat = Number(row.lat);
      if (lon < -180 || lon > 180 || lat < -90 || lat > 90) continue;
      vehicles.push({
        routeId: typeof row.routeId === "string" ? row.routeId.slice(0, 128) : undefined,
        lon,
        lat,
      });
    }
  }
  if (Array.isArray(raw.detours)) {
    for (const row of raw.detours.slice(0, 500)) {
      if (!row || typeof row !== "object") continue;
      detours.push({
        routeId: typeof row.routeId === "string" ? row.routeId.slice(0, 128) : typeof row.route_id === "string" ? row.route_id.slice(0, 128) : undefined,
        shape: typeof row.shape === "string" && row.shape.length <= 200000 ? row.shape : undefined,
        skipStopIds: Array.isArray(row.skipStopIds) ? row.skipStopIds.filter((id) => typeof id === "string").slice(0, 5000).map((id) => id.slice(0, 128)) : [],
        extraMinutes: Number.isFinite(Number(row.extraMinutes)) ? Number(row.extraMinutes) : undefined,
        tempStops: parseTempStops(row.tempStops || row.temporaryStops || row.addedStops),
        title: typeof row.title === "string" ? row.title.slice(0, 128) : undefined,
        description: typeof (row.description || row.text || row.summary) === "string" ? String(row.description || row.text || row.summary).slice(0, 512) : undefined,
        sourceUrl: typeof (row.sourceUrl || row.source_url || row.url) === "string" ? String(row.sourceUrl || row.source_url || row.url).slice(0, 128) : undefined,
        from: epochMs(row.from ?? row.start ?? row.validFrom),
        until: epochMs(row.until ?? row.end ?? row.validUntil),
      });
    }
  }
  if (raw.shapes && typeof raw.shapes === "object") {
    for (const [id, line] of Object.entries(raw.shapes).slice(0, 500)) {
      if (id.length <= 128 && typeof line === "string" && line && line.length <= 200000) shapes[id] = line;
    }
  }
  const entities = raw.entity || raw.entities;
  if (Array.isArray(entities)) {
    for (const entity of entities.slice(0, 5000)) {
      if (!entity || typeof entity !== "object") continue;
      const tripUpdate = entity.trip_update || entity.tripUpdate;
      if (tripUpdate) {
        const trip = tripUpdate.trip || {};
        const routeId = trip.route_id || trip.routeId;
        const canceled = tripUpdate.schedule_relationship === 3 || trip.schedule_relationship === 3;
        // One trip cancelled, or passing one stop by, says nothing about the rest of its line.
        const oneTrip = Boolean(trip.trip_id || trip.tripId);
        const stus = canceled && oneTrip ? [] : tripUpdate.stop_time_update || tripUpdate.stopTimeUpdate || [];
        if (stus.length) {
          for (const stu of stus.slice(0, 5000)) {
            const dep = stu.departure || stu.arrival || {};
            const stopId = stu.stop_id || stu.stopId;
            const skipped = stu.schedule_relationship === 1 || stu.scheduleRelationship === "SKIPPED";
            if (skipped && oneTrip) continue;
            updates.push({
              routeId,
              stopId,
              delaySec: Number.isFinite(Number(dep.delay)) ? Number(dep.delay) : undefined,
              canceled: canceled || skipped,
            });
            if (skipped && stopId) {
              const existing = detours.find((d) => d.routeId === routeId);
              if (existing) existing.skipStopIds = (existing.skipStopIds || []).concat(stopId);
              else detours.push({ routeId, skipStopIds: [stopId] });
            }
          }
        } else if (!oneTrip) {
          updates.push({ routeId, canceled: Boolean(canceled) });
        }
      }
      const alert = entity.alert;
      if (alert) {
        const effect = alert.effect;
        const skipEffect =
          effect === 2 || effect === 5 || effect === 9 || effect === "NO_SERVICE" || effect === "DETOUR" || effect === "STOP_MOVED";
          const informed = alert.informed_entity || alert.informedEntity || [];
          if (skipEffect && Array.isArray(informed)) {
          for (const ent of informed.slice(0, 5000)) {
            const routeId = ent && typeof (ent.route_id || ent.routeId) === "string" ? (ent.route_id || ent.routeId).slice(0, 128) : undefined;
            const stopId = ent && typeof (ent.stop_id || ent.stopId) === "string" ? (ent.stop_id || ent.stopId).slice(0, 128) : undefined;
            if (!stopId) continue;
            const existing = detours.find((d) => d.routeId === routeId);
            if (existing) existing.skipStopIds = (existing.skipStopIds || []).concat(stopId);
            else detours.push({ routeId, skipStopIds: [stopId] });
          }
        }
        const temps = parseTempStops(alert.tempStops || alert.temporaryStops || alert.addedStops || alert.replacement_stops);
        if (temps.length) detours.push({ tempStops: temps });
      }
      const vehicle = entity.vehicle;
        if (vehicle && vehicle.position && vehicles.length < 5000) {
          const lon = Number(vehicle.position.longitude ?? vehicle.position.lon);
          const lat = Number(vehicle.position.latitude ?? vehicle.position.lat);
        if (Number.isFinite(lon) && Number.isFinite(lat) && lon >= -180 && lon <= 180 && lat >= -90 && lat <= 90) {
          vehicles.push({
            routeId: vehicle.trip && typeof (vehicle.trip.route_id || vehicle.trip.routeId) === "string" ? (vehicle.trip.route_id || vehicle.trip.routeId).slice(0, 128) : undefined,
            lon,
            lat,
          });
        }
      }
    }
  }
  return { updates, vehicles, shapes, detours };
}

/** What is known of the day's detours and buses, from the file published with the city's schedule. */
async function loadRealtime() {
  const city = state.city;
  let news = { updates: [], vehicles: [], shapes: {}, detours: [] };
  try {
    news = parseRealtimePayload(await fetchJsonLimited(new URL(`./data/${city}/realtime.json`, import.meta.url), { cache: "no-store" }, 5 * 1024 * 1024));
  } catch {
    /* The schedule stands on its own. */
  }
  if (city !== state.city) return;
  state.tripUpdates = news.updates;
  state.vehicles = news.vehicles;
  state.shapePatches = news.shapes;
  state.detours = news.detours;
}

function applyTripUpdatesToDue(due, updates, now) {
  if (!updates.length) return due;
  const out = [];
  for (const row of due) {
    const update = updates.find(
      (item) =>
        (!item.routeId || item.routeId === row.routeId) &&
        (!item.stopId || item.stopId === row.stopId),
    );
    if (!update) {
      out.push(row);
      continue;
    }
    if (update.canceled) continue;
    let depart = row.depart;
    if (Number.isFinite(update.departure)) depart = update.departure;
    else if (Number.isFinite(update.delaySec)) depart = row.depart + Math.round(update.delaySec / 60);
    out.push({
      ...row,
      depart,
      wait: depart - now,
      clocks: [formatClock(depart), ...(row.clocks || []).slice(1)],
    });
  }
  return out;
}

const lineCache = new Map();

function coordsFor(encoded) {
  if (!encoded) return [];
  let pts = lineCache.get(encoded);
  if (pts) return pts;
  pts = decodePolyline(encoded);
  // LRU, not clear-all. Montréal is ~250 routes x 2 directions, which sat exactly on the
  // old 500 boundary: the cache filled, wiped, and re-decoded every shape every frame.
  const cap = Math.max(600, ((state.atlas && state.atlas.routes && state.atlas.routes.length) || 0) * 3);
  while (lineCache.size >= cap) {
    const oldest = lineCache.keys().next();
    if (oldest.done) break;
    lineCache.delete(oldest.value);
  }
  lineCache.set(encoded, pts);
  return pts;
}

/** Mirrors vehiclesOnRoute in src/lib/realtime.ts: a route's own dots, plus unattributed ones. */
function vehiclesOnRoute(vehicles, routeId) {
  return (vehicles || []).filter((item) => !item.routeId || item.routeId === routeId);
}

// Route geometry only. This used to be overlayWithVehicles, which prepended live vehicle
// coordinates to the shape; draw() strokes the result as ONE path, so every pair of
// vehicles got a straight segment between them plus one from the last vehicle back to the
// shape's first point — stray chords across the map whenever realtime was up. Vehicles are
// drawn as their own dots below. The [...dots, ...base] contract still lives in
// src/lib/realtime.ts, where it is a data helper and is asserted by rive.test.ts.
function routeGeometry(staticEncoded, shape) {
  return shape ? coordsFor(shape) : coordsFor(staticEncoded);
}

// Lazily cached lon/lat bbox per direction, so offscreen routes are skipped before any
// point is projected. Only cached for unpatched geometry; a detour shape computes inline.
function lineBounds(coords, holder) {
  if (holder && holder._bb) return holder._bb;
  let minLon = Infinity;
  let minLat = Infinity;
  let maxLon = -Infinity;
  let maxLat = -Infinity;
  for (let i = 0; i < coords.length; i++) {
    const p = coords[i];
    if (p[0] < minLon) minLon = p[0];
    if (p[0] > maxLon) maxLon = p[0];
    if (p[1] < minLat) minLat = p[1];
    if (p[1] > maxLat) maxLat = p[1];
  }
  const bb = [minLon, minLat, maxLon, maxLat];
  if (holder) holder._bb = bb;
  return bb;
}

/** Precompute the per-route classification draw() used to recompute every frame. */
function prepareAtlas(atlas) {
  if (!atlas || !Array.isArray(atlas.routes)) return atlas;
  for (const route of atlas.routes) {
    route.isMetro = route.type === 1;
    route.isRail = route.type === 2;
    route.isTrunk = /^80/.test(route.shortName || "");
    for (const dir of route.dirs || []) dir._bb = null;
  }
  return atlas;
}

const SHEET_IDLE_MS = 12000;
let sheetIdle = 0;

function sheetHasFocus() {
  const sheet = document.getElementById("sheet");
  const el = document.activeElement;
  return !!(sheet && el && sheet.contains(el));
}

function setSheetTall(on) {
  const sheet = document.getElementById("sheet");
  if (sheet) sheet.classList.toggle("tall", !!on);
}

function setSheetOpen(open) {
  state.sheetOpen = open !== false;
  const sheet = document.getElementById("sheet");
  const fold = document.getElementById("fold");
  if (sheet) sheet.classList.toggle("folded", !state.sheetOpen);
  if (!state.sheetOpen) {
    setSheetTall(false);
    clearTimeout(sheetIdle);
    sheetIdle = 0;
  }
  if (fold) {
    const label = state.sheetOpen ? atlasText("Carte", "Map") : atlasText("Fiche", "Panel");
    // Write the label span, not the button: textContent here used to wipe the glyph.
    const foldLabel = fold.querySelector(".tl");
    if (foldLabel) foldLabel.textContent = label;
    else fold.textContent = label;
    const hint = state.sheetOpen ? atlasText("Replier la fiche pour voir la carte", "Collapse the panel to see the map") : atlasText("Ouvrir la fiche", "Open the panel");
    fold.title = hint;
    fold.setAttribute("aria-label", hint);
    fold.setAttribute("aria-expanded", state.sheetOpen ? "true" : "false");
  }
  paintMapHud();
  paintGeoAsk();
  requestDraw();
}

function armSheetIdle() {
  clearTimeout(sheetIdle);
  sheetIdle = setTimeout(() => {
    if (sheetHasFocus() || sheetHasAnswer()) {
      armSheetIdle();
      return;
    }
    minimizeSheet();
  }, SHEET_IDLE_MS);
}

/** A board, the next departures or a trip on show is there to be read, however long that takes. */
function sheetHasAnswer() {
  return ["board", "due", "trips"].some((id) => document.getElementById(id)?.hidden === false);
}

/** Opens the sheet. Tall is for typing; an answer leaves half the phone to the map that shows it. */
function bumpSheet(tall = true) {
  setSheetOpen(true);
  setSheetTall(tall);
  armSheetIdle();
}

/** One size up or down: folded, half, tall. */
function stepSheet(up) {
  const tall = document.getElementById("sheet").classList.contains("tall");
  if (up) bumpSheet(state.sheetOpen);
  else if (tall) bumpSheet(false);
  else minimizeSheet();
  tripFollowsSheet();
}

/** The trip moves into the larger or smaller map, unless the rider has moved it by hand. */
function tripFollowsSheet() {
  if (currentTrip() && !state.userMoved) fitTrip(currentTrip());
}

function minimizeSheet() {
  clearTimeout(sheetIdle);
  sheetIdle = 0;
  setSheetTall(false);
  setSheetOpen(false);
}

function paintMapHud() {
  const hud = document.getElementById("map-hud");
  if (!hud) return;
  if (state.sheetOpen) {
    hud.hidden = true;
    setHtml(hud, "");
    return;
  }
  const trip = state.dest ? currentTrip() : null;
  // A trip under way has its own card, so this one is left for the stops the rider touches.
  const guided = Boolean(trip && state.navigating);
  const heading = trip && !guided
    ? `<div class="hud-title">${atlasText("Vers", "To")} ${escapeHtml(state.dest.name)}</div>
    ${tripLines(trip).map((line) => `<div class="hud-due">${escapeHtml(line)}</div>`).join("")}`
    : "";
  // Beside the trip, the stop the rider touched on the way. Without one, the stop they are at.
  const stop = state.stop && !(trip && state.stop === state.from)
    ? state.stop
    : !trip && state.atlas && riderPoint() ? nearbyStops(liveStops(), riderPoint(), 400, 1)[0] : null;
  hud.hidden = guided && !stop;
  if (trip && !stop) {
    setHtml(hud, heading);
    return;
  }
  let dueLine = atlasText("Touche un arrêt sur la carte.", "Tap a stop on the map.");
  if (stop && state.net) {
    const clock = currentClock();
    const rows = boardAt(state.net, stop, clock, { isClosed: closedStops() }).slice(0, 3);
    dueLine = rows.length
      ? rows.map((row) => `${row.shortName} ${rowDay(clock, row)}${showTime(clock, row.depart)}`).join(" · ")
      : atlasText("Aucun passage maintenant.", "No departures right now.");
  }
  const meters = stop && stop !== state.from ? haversineMeters(riderPoint(), stop) : NaN;
  const title = stop
    ? `${stop.name}${Number.isFinite(meters) ? ` · ${formatMeters(meters)}` : ""}`
    : state.dest
      ? `${atlasText("Vers", "To")} ${state.dest.name}`
      : atlasText("Carte", "Map");
  setHtml(hud, `${heading}<div class="hud-title${heading ? " hud-stop" : ""}">${escapeHtml(title)}</div>
    <div class="hud-due">${escapeHtml(dueLine)}</div>`);
}

function inspectMapPoint(cx, cy) {
  if (!state.atlas) return;
  const w = innerWidth;
  const h = innerHeight;
  const pitch = state.camera.pitch || 0;
  let best = null;
  let bestD = 28;
  for (const stop of liveStops()) {
    if (stop.kind === 2) continue;
    if (!stop.temporary && !stopHasService(stop)) continue;
    const [x, y] = worldToScreen(stop.lon, stop.lat, state.camera, w, h);
    let d = Math.hypot(x - cx, y - cy);
    if (stop.kind === 1 && pitch > 0.15) {
      const [ux, uy] = worldToScreen(stop.lon, stop.lat, state.camera, w, h, METRO_DEPTH_M);
      d = Math.min(d, Math.hypot(ux - cx, uy - cy));
    }
    if (d < bestD) {
      bestD = d;
      best = stop;
    }
  }
  if (!best) return;
  if (state.sheetOpen) openStop(best);
  else lookAtStop(best);
}

/** Night is the page's own theme. Whoever picks the other one finds it again next time. */
const THEME_KEY = "rive.theme";
function keptTheme() {
  try {
    return localStorage.getItem(THEME_KEY) === "day" ? "day" : "night";
  } catch {
    return "night";
  }
}

function applyTheme(mode) {
  state.theme = mode || keptTheme();
  document.documentElement.classList.toggle("day", state.theme === "day");
  document.documentElement.classList.toggle("night", state.theme === "night");
  const btn = document.getElementById("theme");
  if (btn) {
    const label = atlasText(themeButtonLabel(state.theme), state.theme === "night" ? "Day" : "Night");
    btn.setAttribute("aria-label", label);
    btn.title = label;
  }
  const color = getComputedStyle(document.documentElement).getPropertyValue("--paper").trim();
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta && color) themeMeta.setAttribute("content", color);
  refreshPaint();
  requestDraw();
}

async function loadPois() {
  const city = state.city;
  try {
    const table = await fetchJsonLimited(new URL("./data/pois.json", import.meta.url), {}, 2 * 1024 * 1024);
    if (city !== state.city) return;
    const cityPlaces = (table.places || []).filter((poi) => !poi.city || poi.city === city);
    state.searchPois = cityPlaces.slice(0, 2000);
    state.pois = pickPois(cityPlaces, table.budget || 8);
  } catch {
    if (city !== state.city) return;
    state.pois = [];
    state.searchPois = [];
  }
}

/** An example of a destination, from the city on screen. */
function paintPlaceholder() {
  const dest = document.getElementById("dest");
  const known = [...state.searchPois].sort((a, b) => b.popularity - a.popularity)[0];
  if (dest && known) dest.placeholder = `${known.name}…`;
}

function paintCityButtons() {
  document.querySelectorAll("[data-city]").forEach((button) => {
    const visit = button.dataset.visit || "";
    const on = visit ? state.visitId === visit : button.dataset.city === cityOnShow() && !state.visitId;
    button.classList.toggle("on", on);
  });
}

function bindCityButtons() {
  document.querySelectorAll("[data-city]").forEach((button) => {
    button.onclick = () => {
      const visit = CITY_VISITS.find((item) => item.id === button.dataset.visit) || null;
      switchCity(button.dataset.city, visit);
    };
  });
}

function renderCityChips(cities) {
  const citiesBox = document.querySelector(".cities");
  if (!citiesBox) return;
  citiesBox.innerHTML = chipsForCities(cities)
    .map((chip) => {
      const visit = chip.kind === "visit" ? ` data-visit="${escapeHtml(chip.id)}"` : "";
      return `<button type="button" data-city="${escapeHtml(chip.city)}"${visit}>${escapeHtml(chip.label)}</button>`;
    })
    .join("");
  bindCityButtons();
  paintCityButtons();
}

function applyVisit(visit) {
  if (!visit || !Number.isFinite(visit.lon) || !Number.isFinite(visit.lat)) return;
  // A default start is the middle of what the rider picked, not of the city beside it.
  if (!state.here || state.here.source === "map") {
    state.here = { lon: visit.lon, lat: visit.lat, source: "map" };
    startMoved();
    renderLines();
    renderBikes();
  }
  state.userMoved = false;
  paintHereButton();
  paintPanCityHint();
  flyTo({
    lon: visit.lon,
    lat: visit.lat,
    zoom: Number.isFinite(visit.zoom) ? visit.zoom : state.camera.zoom,
  });
  scheduleBuildings();
  scheduleWeather();
}

async function loadCityIndex() {
  try {
    const table = await fetchJsonLimited(new URL("./data/index.json", import.meta.url), {}, 2 * 1024 * 1024);
    const cities = Array.isArray(table.cities)
      ? table.cities.filter((item) => item && typeof item.city === "string" && item.city.length <= 64 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.city))
      : [];
    if (!cities.length) return;
    state.cityCenters = Object.fromEntries(
      cities.map((item) => [item.city, { lon: Number(item.center?.[0]), lat: Number(item.center?.[1]) }]).filter(([, center]) => Number.isFinite(center.lon) && Number.isFinite(center.lat)),
    );
    state.cityNames = Object.fromEntries(
      cities.map((item) => [
        item.city,
        typeof item.name === "string" && item.name ? item.name : item.city,
      ]),
    );
    setServedCenters(state.cityCenters);
    renderCityChips(cities);
  } catch {
    bindCityButtons();
  }
}

/**
 * Look for a newer publication of the city's schedule. Asked by the rider, it
 * says how that went; on its own, once an hour, it only speaks through the times
 * it changes. After a city that failed to load, asking is what tries it again.
 */
async function refreshFeeds(asked) {
  const btn = document.getElementById("refresh");
  const say = (busy, kind, title, message) => {
    if (!asked) return;
    toolStatus(message, kind);
    if (!btn) return;
    btn.classList.toggle("busy", busy);
    btn.classList.toggle("ok", kind === "ok");
    btn.classList.toggle("err", kind === "err");
    btn.title = title;
    btn.setAttribute("aria-busy", String(busy));
    btn.setAttribute("aria-label", title);
  };
  // A city on its way comes with its newest schedule.
  if (coming && !asked) return;
  const wanted = state.wantedCity;
  const city = asked || !state.atlas ? wanted || state.city : state.city;
  say(true, undefined, "…", atlasText("Lecture des flux officiels…", "Reading official feeds…"));
  feedsReadAt = Date.now();
  try {
    const meta = await fetchJsonLimited(new URL(`./data/${city}/meta.json?t=${Date.now()}`, import.meta.url), {}, 512 * 1024);
    if (state.wantedCity !== wanted) {
      say(false, undefined, atlasText("Actualiser", "Refresh"), "");
      return;
    }
    if (city !== state.city || !state.atlas || meta.build !== state.atlas.meta.build) await loadCity(city, "no-cache");
    else await Promise.allSettled([loadRealtime(), loadBikes()]);
    repaintTimes();
    renderNearby();
    requestDraw();
    say(false, "ok", atlasText("À jour", "Up to date"), atlasText("Horaires à jour.", "Schedules updated."));
  } catch {
    say(false, "err", atlasText("Actualiser", "Refresh"), atlasText("Réseau indisponible. Réessaie.", "Network unavailable. Try again."));
  }
}

/** How often a page left open looks for a newer publication. */
const FEED_CHECK_MS = 60 * 60_000;
let feedsReadAt = Date.now();
let minuteShown = 0;

/** Everything on the page that names a time, said again for this minute. */
function repaintTimes() {
  if (!state.net) return;
  if (state.stop && document.getElementById("board")?.hidden === false) paintBoard(state.stop);
  renderDue();
  if (watched === "line") pulseFromSelectedLine();
  if (state.dest && !state.navigating) openPlan(state.dest, true);
  if (state.navigating) paintNav();
  paintMapHud();
}

/** Run every few seconds, and as soon as the rider comes back to the page. */
function followClock() {
  const minute = Math.floor(Date.now() / 60_000);
  if (minute === minuteShown || document.hidden) return;
  minuteShown = minute;
  fillClockInput();
  repaintTimes();
  if (Date.now() - feedsReadAt > FEED_CHECK_MS) refreshFeeds(false);
}

let hour12Cache = null;
function prefersHour12() {
  if (hour12Cache !== null) return hour12Cache;
  hour12Cache = resolveHour12();
  return hour12Cache;
}

function resolveHour12() {
  try {
    const opts = new Intl.DateTimeFormat(undefined, { hour: "numeric" }).resolvedOptions();
    if (opts.hourCycle === "h23" || opts.hourCycle === "h24") return false;
    if (opts.hourCycle === "h11" || opts.hourCycle === "h12") return true;
    return Boolean(opts.hour12);
  } catch {
    return false;
  }
}

function formatClock(minutes) {
  const wrap = ((minutes % 1440) + 1440) % 1440;
  const h = Math.floor(wrap / 60);
  const m = wrap % 60;
  const mm = String(m).padStart(2, "0");
  if (!prefersHour12()) return `${String(h).padStart(2, "0")}:${mm}`;
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mm} ${suffix}`;
}

function formatMeters(meters) {
  if (!Number.isFinite(meters)) return "";
  if (meters < 950) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

function decodePolyline(encoded, precision = 5) {
  if (typeof encoded !== "string" || !encoded || encoded.length > 200000) return [];
  const factor = 10 ** precision;
  const coords = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  const nextDelta = () => {
    let result = 0;
    let shift = 0;
    for (let count = 0; count < 7; count += 1) {
      if (index >= encoded.length) return null;
      const b = encoded.charCodeAt(index++) - 63;
      if (b < 0 || b > 63) return null;
      result |= (b & 0x1f) << shift;
      shift += 5;
      if (b < 0x20) return result & 1 ? ~(result >> 1) : result >> 1;
    }
    return null;
  };
  while (index < encoded.length && coords.length < 10000) {
    const latDelta = nextDelta();
    const lngDelta = nextDelta();
    if (latDelta == null || lngDelta == null) break;
    lat += latDelta;
    lng += lngDelta;
    const point = [lng / factor, lat / factor];
    if (!Number.isFinite(point[0]) || !Number.isFinite(point[1]) || point[0] < -180 || point[0] > 180 || point[1] < -90 || point[1] > 90) return [];
    coords.push(point);
  }
  return coords;
}

function project(lon, lat) {
  const x = (lon + 180) / 360;
  const s = Math.sin((lat * Math.PI) / 180);
  const y = 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI);
  return [x, y];
}

function worldToScreen(lon, lat, cam, w, h, altM = 0) {
  const [x, y] = project(lon, lat);
  const [cx, cy] = project(cam.lon, cam.lat);
  const scale = 2 ** cam.zoom;
  const px = (x - cx) * scale * 256 + w / 2;
  const py = (y - cy) * scale * 256 + h / 2;
  const pitched = applyPitch(px, py, w, h, cam.pitch || 0, altM || 0, cam.zoom || 15);
  return [pitched.x, pitched.y];
}

function horizonY(h, pitch) {
  const p = Number.isFinite(pitch) ? Math.min(1, Math.max(0, pitch)) : 0;
  return h * (0.16 + (1 - p) * 0.1);
}

function syncPitchButton() {
  const btn = document.getElementById("pitch");
  const on = (state.camera.pitch || 0) > 0.2;
  if (!btn) return;
  btn.classList.toggle("on", on);
  btn.setAttribute("aria-pressed", on ? "true" : "false");
}

function setPitch(value) {
  const next = Math.min(1, Math.max(0, Number(value) || 0));
  state.camera.pitch = next;
  syncPitchButton();
}

/**
 * A city's two files are published together. If a cache still holds one of the
 * last pair, ask for both under an address that no cache has seen.
 */
async function fetchNetwork(city, cache, unseen = "") {
  const base = new URL("./data/" + city + "/", import.meta.url);
  const read = (name) => fetchJsonLimited(new URL(`${name}.json${unseen}`, base), { cache }, 32 * 1024 * 1024);
  const [atlas, trips] = await Promise.all([read("atlas"), read("trips")]);
  try {
    return openNetwork(atlas, trips);
  } catch (error) {
    if (!(error instanceof MismatchedFiles) || unseen) throw error;
    return fetchNetwork(city, "reload", `?t=${Date.now()}`);
  }
}

/** The city on its way, if one is. */
let coming = null;

/**
 * Brings a city's schedule in and shows it. Whoever wants a city that is on its
 * way already waits for the same one. False when the rider goes on to another
 * city before it is here.
 */
function loadCity(city, cache = "default") {
  state.wantedCity = city;
  if (coming?.city !== city) {
    const load = { city, done: null };
    coming = load;
    load.done = bringCity(load, cache).finally(() => {
      if (coming === load) coming = null;
    });
  }
  return coming.done;
}

async function bringCity(load, cache) {
  const { city } = load;
  let net;
  try {
    net = await fetchNetwork(city, cache);
  } catch (error) {
    // The rider has gone on to another city: that this one failed is no news.
    if (coming !== load) return false;
    throw error;
  }
  if (coming !== load) return false;
  const { atlas } = net;
  const chosen = state.net?.routes.get(state.routeId);
  const start = startPoint();
  const arriving = city !== state.city || !state.atlas;
  const leaving = arriving && Boolean(state.atlas);
  if (arriving) clearSelection(true);
  prepareAtlas(atlas);
  state.city = city;
  state.atlas = atlas;
  state.net = net;
  paintCityButtons();
  lineCache.clear();
  if (!arriving) {
    // A newer publication of the same city. The rider stays where they were, if that still exists.
    const { stop: board, from } = state;
    state.stop = stopAgain(board);
    state.from = from === board ? state.stop : stopAgain(from);
    if (!state.stop) document.getElementById("board").hidden = true;
    state.dest = stopAgain(state.dest) ?? state.dest;
    if (!net.routes.has(state.routeId)) state.routeId = (chosen && atlas.routes.find((route) => lineOf(route) === lineOf(chosen))?.id) ?? null;
    if (start && start === from && !state.from && !state.navigating) closeTrips();
  } else {
    state.buildings = [];
    buildingsAsker.forget();
    if (!state.selectingOrigin) {
      state.camera = {
        lon: atlas.meta.center[0],
        lat: atlas.meta.center[1],
        zoom: atlas.meta.zoom,
        pitch: state.camera.pitch || 0,
      };
      state.userMoved = false;
      cancelFlight();
      state.here = pinHereForCity(state.here, {
        lon: atlas.meta.center[0],
        lat: atlas.meta.center[1],
      });
    }
  }
  paintHereButton();
  paintGeoAsk();
  paintSources();
  hideLoadError();
  renderNearby();
  renderLines();
  paintPanCityHint();
  requestDraw();
  scheduleBuildings();
  if (leaving) syncUrl();
  if (state.destQuery) renderDestHits();
  if (state.query) renderHits();
  loadSurroundings(city);
  return true;
}

/** What comes with a city beside its schedule, which waits for none of it. */
async function loadSurroundings(city) {
  const places = loadPois().then(() => {
    if (city !== state.city) return;
    paintPlaceholder();
    openLinked(true);
    if (state.query) renderHits();
    if (state.destQuery) renderDestHits();
  });
  await Promise.allSettled([places, loadRealtime(), loadBikes()]);
  if (city !== state.city) return;
  scheduleWeather();
  renderNearby();
  renderLines();
  repaintTimes();
  requestDraw();
}

/**
 * A stop of the last publication in this one. STTR numbers its stops afresh each
 * season; the code is what is printed on the pole.
 */
function stopAgain(stop) {
  if (!stop) return null;
  return findStop(stop.id) || state.atlas.stops.find((other) => stop.code && other.code === stop.code && other.agencyId === stop.agencyId) || null;
}

/** A trip whose starting point is gone is no trip any more. */
function closeTrips() {
  state.dest = null;
  state.trips = [];
  state.tripIndex = 0;
  plannedFor = null;
  document.getElementById("trips").hidden = true;
}

function showLoadError(err) {
  const box = document.getElementById("load-err");
  if (!box) return;
  const why = err && err.name !== "AbortError" && err.message ? err.message : atlasText("réseau", "network");
  box.hidden = false;
  box.textContent = atlasText(`Horaires indisponibles (${why}). Touche Actualiser.`, `Schedules unavailable (${why}). Tap Refresh.`);
  renderHits();
  renderDestHits();
}

function hideLoadError() {
  const box = document.getElementById("load-err");
  if (!box) return;
  box.hidden = true;
  box.textContent = "";
}

function renderHits() {
  const box = document.getElementById("hits");
  if (!box) return;
  if (!state.atlas || state.query.trim().length < 1) {
    box.innerHTML = state.query.trim() ? waitingHtml() : "";
    return;
  }
  const hits = searchPlaces(state.atlas, state.query);
  box.innerHTML = hits.length ? hits.map(searchHitHtml).join("") : emptySearchHtml(state.query);
  box.querySelectorAll("button").forEach((btn) => {
    btn.onclick = () => selectSearchHit(hits[Number(btn.dataset.index)] || null, false);
  });
}

function renderDestHits() {
  const box = document.getElementById("dest-hits");
  if (!box) return;
  // The field that names the chosen destination is no search.
  if (state.dest || !state.atlas || state.destQuery.trim().length < 1) {
    box.innerHTML = !state.dest && state.destQuery.trim() ? waitingHtml() : "";
    return;
  }
  const hits = searchPlaces(state.atlas, state.destQuery);
  box.innerHTML = hits.length ? hits.map(searchHitHtml).join("") : emptySearchHtml(state.destQuery);
  box.querySelectorAll("button").forEach((btn) => {
    btn.onclick = () => selectSearchHit(hits[Number(btn.dataset.index)] || null, true);
  });
}

/** The rider can type before the schedule is here. The page says that it heard, unless it already says that none is coming. */
function waitingHtml() {
  if (document.getElementById("load-err")?.textContent) return "";
  return `<li class="search-empty" role="status">${atlasText("Chargement des horaires…", "Loading schedules…")}</li>`;
}

function emptySearchHtml(query) {
  // One letter says nothing yet, so there is nothing to have missed.
  if (/^\p{L}?$/u.test(query.trim())) return "";
  const message = String(state.locale || "fr").startsWith("fr")
    ? "Aucun résultat dans ce réseau. Essaie un arrêt, un lieu ou un numéro de ligne."
    : "No results in this network. Try a stop, a place or a route number.";
  return `<li class="search-empty" role="status">${message}</li>`;
}

function searchHitHtml(hit, index) {
  if (hit.kind === "stop") {
    const stop = hit.stop;
    const served = (stop.routes || []).length;
    const bits = [
      stop.kind === 1 ? "metro" : atlasText("arrêt", "stop"),
      stop.agencyId ? escapeHtml(stop.agencyId) : "",
      stop.code ? escapeHtml(stop.code) : "",
      served ? `${served} ${atlasText("ligne", "route")}${served > 1 ? "s" : ""}` : "",
    ].filter(Boolean);
    return `<li><button type="button" data-index="${index}" data-id="${escapeHtml(stop.id)}"><span>${escapeHtml(hit.stop.name)}</span><span class="meta">${bits.join(" · ")}</span></button></li>`;
  }
  if (hit.kind === "poi") {
    return `<li><button type="button" data-index="${index}"><span>${escapeHtml(hit.poi.name)}</span><span class="meta">${escapeHtml(hit.poi.category || atlasText("lieu", "place"))}</span></button></li>`;
  }
  const route = hit.route;
  // RTC and others file the number again as the long name. Where the line goes says more.
  const ends = [...new Set((route.dirs || []).map((dir) => dir.headsign).filter(Boolean))].slice(0, 2).join(" / ");
  const about = route.longName && route.longName !== route.shortName ? route.longName : ends || route.agencyName;
  return `<li><button type="button" data-index="${index}"><span>${escapeHtml(route.shortName)}${about ? ` · ${escapeHtml(about)}` : ""}</span><span class="meta">${atlasText("ligne", "route")}${route.agencyId ? ` · ${escapeHtml(route.agencyId)}` : ""}</span></button></li>`;
}

function selectSearchHit(hit, destination) {
  if (!hit) return;
  if (hit.kind === "stop") {
    if (destination) pickDest(hit.stop);
    else {
      clearField("q"); // the board carries the stop's name from here on
      openStop(hit.stop);
      moveTo("q", "board");
    }
    return;
  }
  if (hit.kind === "route") {
    // A line is nowhere to go to. It shows its departures, and the field is free for a place.
    if (destination) clearField("dest");
    else clearField("q");
    bumpSheet(false);
    chooseLine(hit.route.id);
    reveal("due");
    moveTo(destination ? "dest" : "q", "due");
    return;
  }
  const point = poiPlace(hit.poi);
  if (destination) {
    pickDest(point);
    return;
  }
  const nearest = nearbyStops(liveStops(), point, 900, 1)[0];
  clearField("q");
  if (nearest) openStop(nearest);
  else applyHere(point.lon, point.lat, "manual", Date.now(), true);
}

function renderLines() {
  const box = document.getElementById("lines");
  if (!box || !state.atlas) return;
  const here = boardPoint();
  const dest = state.dest;
  let lines = nearbyLines(state.atlas, here, dest);
  if (state.stop && (state.stop.routes || []).length) {
    const routeOf = (id) => state.net?.routes.get(id);
    const official = new Set(state.stop.routes.flatMap((id) => (routeOf(id) ? [lineOf(routeOf(id))] : [])));
    const served = lines.filter((line) => official.has(lineOf(routeOf(line.routeId))));
    if (served.length) lines = served;
  }
  box.innerHTML = lines
    .slice(0, 16)
    .map((line) => {
      const on = onChosenLine(line.routeId) ? " on" : "";
      const kind = line.type === 1 ? "metro" : line.towardDest ? atlasText("vers", "toward") : "";
      return `<button type="button" class="${on}" role="option" aria-selected="${on ? "true" : "false"}" data-id="${escapeHtml(line.routeId)}" style="background:${safeColor(line.color)};color:${safeColor(line.textColor, "#ffffff")}" title="${escapeHtml(line.shortName)}">${escapeHtml(line.shortName)}${kind ? ` <span class="meta">${kind}</span>` : ""}</button>`;
    })
    .join("");
  box.querySelectorAll("button").forEach((btn) => {
    btn.onclick = () => {
      // Pressed again, the line is let go of.
      chooseLine(onChosenLine(btn.dataset.id) ? null : btn.dataset.id);
      if (!state.navigating) watched = state.routeId ? "line" : "";
      pulseFromSelectedLine();
    };
  });
}

/** The line whose departures are wanted, or none. The map shows it from end to end, unless a trip has the map. */
function chooseLine(routeId) {
  state.routeId = routeId;
  renderLines();
  renderDue();
  // An agency can file one line as several routes. They light up together, so they are framed together.
  if (state.net && routeId && !state.trips.length) {
    const lit = state.atlas.routes.filter((route) => selectedRouteSet().has(route.id));
    frame(lit.flatMap((route) => (route.dirs || []).flatMap((dir) => routeGeometry(dir.line))));
  }
  requestDraw();
}

function renderDue() {
  const box = document.getElementById("due");
  if (!box || !state.net || !state.routeId) {
    state.fusedVehicle = null; // the vehicle was that line's
    if (box) box.hidden = true;
    return;
  }
  const clock = currentClock();
  const { now } = clock;
  const when = whenText(clock);
  const scheduled = nextDueOnLine(boardPoint(), clock);
  const official = applyTripUpdatesToDue(scheduled, state.tripUpdates || [], now);
  const fused = fuseSelectedRoute(official[0]?.depart ?? now);
  const due = applyFusedEtaToDue(official, fused, now, prefersHour12());
  const notice = detourAlertHtml(activeDetourForRoute(state.routeId));
  const title = `<h2>${atlasText("Prochains", "Next departures")}</h2>`;
  state.fusedVehicle = fused;
  box.hidden = false;
  if (!due.length) {
    setHtml(box, `${notice}${title}<p class="lead">${atlasText(`Aucun passage de cette ligne ${when} près d'ici.`, `No departures for this route ${when} nearby.`)}</p>`);
    return;
  }
  const near = originDescription(state.stop || undefined);
  const rows = due.map(
    (row) => `<div class="row">
          <span class="badge" style="background:${safeColor(row.color)};color:${safeColor(row.textColor, "#ffffff")}">${escapeHtml(row.shortName)}</span>
          <div>
            <div class="wait">${escapeHtml(formatRelative(row.wait))}</div>
            <div>${escapeHtml(row.headsign)}</div>
            <div class="times">${escapeHtml(row.stopName)} · ${formatMeters(row.meters)} · ${rowDay(clock, row)}${row.clocks.join("  ")}</div>
          </div>
        </div>`,
  );
  setHtml(box, `${notice}${title}<p class="lead">${when[0].toUpperCase()}${when.slice(1)}${atlasText(`, près de ${near}. Horaires officiels.`, `, near ${near}. Official schedules.`)}</p>${rows.join("")}`);
}

function pickDest(destStop, linked = false) {
  if (!destStop) return;
  const first = !state.dest;
  // One stop cannot be both ends of the trip.
  if (state.from && state.from.id === destStop.id) state.from = null;
  if (state.stop && state.stop.id === destStop.id) closeBoard(false);
  if (state.navigating) letGoOfTrip();
  state.dest = destStop;
  state.destQuery = destStop.name;
  clearTimeout(searchTick);
  const destInput = document.getElementById("dest");
  if (destInput) {
    destInput.value = destStop.name;
  }
  const destHits = document.getElementById("dest-hits");
  if (destHits) destHits.innerHTML = "";
  if (state.stop) paintBoard(state.stop);
  renderLines();
  openPlan(destStop);
  document.getElementById("sheet-body").scrollTop = 0;
  if (!linked) moveTo("dest", "trips");
  syncUrl(first && !linked);
}

/** The field no longer names the destination, so the page stops answering for it. */
function leaveDest() {
  if (!state.dest) return;
  if (state.navigating) letGoOfTrip();
  closeTrips();
  if (state.stop) paintBoard(state.stop);
  renderLines();
  paintMapHud();
  syncUrl();
  requestDraw();
}

/** A trip under way ends here: nothing follows it any more. */
function letGoOfTrip() {
  if (state.navigating) chooseLine(null); // the trip chose it, not the rider
  state.navigating = false;
  if (watched === "trip") {
    watched = "";
    broadcastPulse(livePulseEnd());
  }
  paintNav();
  paintMapHud();
}

/** Empties one of the two search fields, and lets go of what it had found. */
function clearField(id) {
  const input = document.getElementById(id);
  input.value = "";
  clearTimeout(searchTick);
  if (id === "dest") {
    state.destQuery = "";
    leaveDest();
    renderDestHits();
  } else {
    state.query = "";
    renderHits();
  }
}

function closeBoard(write = true) {
  // The stop goes, and with it the start it stood in for. The start of a trip on show stays.
  const start = !state.dest && state.from === state.stop;
  if (start) state.from = null;
  state.stop = null;
  document.getElementById("board").hidden = true;
  if (watched === "board") {
    watched = "";
    broadcastPulse(livePulseEnd());
  }
  if (start) startMoved();
  renderLines();
  if (state.routeId) renderDue();
  paintMapHud();
  if (write) syncUrl();
  requestDraw();
}

/** The start has changed. The page says so, and a trip on show starts there. `chosen` by the rider, it is also shown on the map. */
function startMoved(chosen = false) {
  paintGeoAsk();
  renderNearby();
  if (!state.dest || state.navigating) return;
  if (chosen) state.userMoved = false;
  openPlan(state.dest, !chosen);
}

/** From a search field to what it found: a phone puts its keyboard away, and a screen reader goes along. */
function moveTo(field, id) {
  document.getElementById(field)?.blur?.();
  document.getElementById(id)?.focus?.({ preventScroll: true });
}

function reveal(id) {
  document.getElementById(id)?.scrollIntoView?.({ block: "start", behavior: prefersReducedMotion() ? "auto" : "smooth" });
}

/**
 * The address says what the page shows: the city, the open stop, the destination.
 * A reload, a shared link and the Back button all read it. What a link asked for
 * and the page has yet to find stays in it.
 *
 * The first destination is one `step` further, so that Back leads out of it. The
 * next ones, and the empty page between two of them, stay on that same step.
 */
let address = location.search;
function syncUrl(step = false) {
  const query = { city: state.visitId || state.city };
  const pending = linked.city === state.city ? linked : {};
  // Where the trip leaves from, unless the rider gave a point: that one is nobody else's.
  const from = state.dest ? (!startGiven() && state.from?.id) : pending.from;
  const stop = state.stop?.id ?? pending.stop;
  const to = state.dest?.id ?? pending.to;
  if (from) query.from = from;
  if (stop) query.stop = stop;
  if (to) query.to = to;
  setAddress(query, step);
}

function setAddress(query, step = false) {
  const next = `?${new URLSearchParams(query)}`;
  if (goingBack || (next === address && !step)) return;
  address = next;
  try {
    const further = step && !history.state?.rive;
    history[further ? "pushState" : "replaceState"](further ? { rive: true } : history.state, "", address);
  } catch {
    /* ignore */
  }
}

/** What an address asks for that is not open yet. Its ids mean something in its own city only. */
const nothingLinked = () => ({ city: "", from: null, stop: null, to: null });
let linked = nothingLinked();
/** While Back or Forward is being followed: the address leads, and is not rewritten. */
let goingBack = false;
/** `complete` once the city's places are in, or are not coming. They arrive after its stops. */
function openLinked(complete = false) {
  if (!state.atlas || (linked.city && linked.city !== state.city)) return;
  const { from, stop, to } = linked;
  if (!complete && to?.startsWith("poi:") && !state.searchPois.length) return;
  linked = nothingLinked();
  const called = (id) => (id && (findStop(id) || state.atlas.stops.find((other) => other.code === id))) || null;
  const poi = state.searchPois.find((place) => `poi:${place.id}` === to);
  const dest = poi ? poiPlace(poi) : called(to);
  // The rider may have opened or typed something else while the schedule was on its way.
  if (dest && !state.dest && !state.destQuery) {
    state.from ??= called(from);
    pickDest(dest, true);
  }
  if (called(stop) && !state.stop) (state.dest ? lookAtStop : openStop)(called(stop));
}

function poiPlace(poi) {
  return { id: `poi:${poi.id}`, name: poi.name, lon: poi.lon, lat: poi.lat, routes: [], kind: 0 };
}

function renderNearby() {
  const box = document.getElementById("nearby");
  if (!box || !state.atlas) return;
  const origin = riderPoint();
  const title = document.getElementById("nearby-title");
  if (title) title.textContent = state.here?.source === "gps" ? atlasText("Les arrêts autour de toi", "Stops near you") : atlasText("Les arrêts autour du départ", "Stops near your starting point");
  const stops = nearbyStops(liveStops(), origin, 700, 8);
  box.innerHTML = stops
    .map(
      (stop) =>
        `<li><button type="button" data-id="${escapeHtml(stop.id)}">${escapeHtml(stop.name)} <span class="meta">${formatMeters(stop.meters)}</span></button></li>`,
    )
    .join("");
  box.querySelectorAll("button").forEach((btn) => {
    btn.onclick = () => {
      openStop(findStop(btn.dataset.id));
      moveTo("dest", "board");
    };
  });
}

async function loadBikes() {
  const city = state.city;
  const spec = BIKE_FEEDS[city];
  const title = document.getElementById("bikes-title");
  if (title && spec) title.textContent = `${spec.label} ${atlasText("à proximité", "nearby")}`;
  if (!spec) {
    state.bikes = [];
    renderBikes();
    return;
  }
  try {
    const discovery = await fetchJsonLimited(spec.gbfs, {}, 2 * 1024 * 1024);
    const origin = new URL(spec.gbfs).origin;
    const infoUrl = feedUrl(discovery, "station_information", origin);
    const statusUrl = feedUrl(discovery, "station_status", origin);
    if (!infoUrl || !statusUrl) throw new Error("GBFS discovery names no stations");
    const [info, status] = await Promise.all([
      fetchJsonLimited(infoUrl, {}, 4 * 1024 * 1024),
      fetchJsonLimited(statusUrl, {}, 4 * 1024 * 1024),
    ]);
    if (city !== state.city) return;
    state.bikes = mergeStations(info, status, spec.system);
  } catch {
    if (city !== state.city) return;
    state.bikes = [];
  }
  renderBikes();
}

function renderBikes() {
  const box = document.getElementById("bikes");
  if (!box) return;
  const spec = BIKE_FEEDS[state.city];
  const title = document.getElementById("bikes-title");
  if (title) title.textContent = spec ? `${spec.label} ${atlasText("à proximité", "nearby")}` : atlasText("Un vélo à proximité", "A bike nearby");
  const racks = nearbyStations(state.bikes || [], riderPoint(), 500, 6);
  box.innerHTML = racks
    .map(
      (row) =>
        `<li>${escapeHtml(row.name)} <span class="meta">${formatMeters(row.meters)} · ${row.bikes} ${atlasText("vélos", "bikes")} · ${row.docks} ${atlasText("places", "docks")}</span></li>`,
    )
    .join("");
}

function shapeForRoute(routeId) {
  const route = state.atlas?.routes.find((r) => r.id === routeId);
  const encoded = route?.dirs?.[0]?.line;
  return encoded ? decodePolyline(encoded) : [];
}

function fuseSelectedRoute(officialDepart) {
  if (!state.routeId) return null;
  const shape = shapeForRoute(state.routeId);
  const officialVeh = (state.vehicles || []).find((v) => v.routeId === state.routeId);
  const expected = officialVeh ? snapToShape(officialVeh, shape) : null;
  return fuseRouteProbes({
    store: state.probes,
    routeId: state.routeId,
    shape,
    now: Date.now(),
    officialDepart,
    expectedAlongMeters: expected ? expected.alongMeters : undefined,
  });
}

function paintHereButton() {
  const btn = document.getElementById("here");
  if (!btn) return;
  const fixed = Boolean(state.here && state.here.source === "gps");
  const following = fixed && !state.userMoved;
  btn.classList.toggle("on", following);
  btn.classList.toggle("dim", !fixed);
  btn.setAttribute("aria-pressed", following ? "true" : "false");
  btn.setAttribute("aria-busy", state.geoStatus === "locating" ? "true" : "false");
  btn.title = !fixed
    ? locationCopy().locate
    : following
      ? (state.locale?.startsWith("fr") ? "La carte suit ta position" : "The map follows your location")
      : locationCopy().recenter;
  btn.setAttribute("aria-label", btn.title);
}

function paintHeading() {
  const el = document.getElementById("heading");
  if (!el) return;
  const h = state.heading;
  const live = state.here && state.here.source === "gps";
  if (!h || !live) {
    el.hidden = true;
    el.textContent = "";
    return;
  }
  el.hidden = false;
  el.textContent = `${h.cardinal} ${Math.round(h.degrees)}°`;
}

function applyHeading(sample) {
  if (!state.here || state.here.source !== "gps") return;
  const compass = headingFromSample(sample);
  if (!compass) return;
  state.heading = compass;
  paintHeading();
  requestDraw();
}

let headingListen = false;
function listenHeading() {
  if (headingListen) return;
  headingListen = true;
  const apply = (event) => {
    applyHeading({
      webkitCompassHeading: event.webkitCompassHeading,
      heading: event.webkitCompassHeading,
      alpha: event.absolute ? event.alpha : undefined,
    });
  };
  window.addEventListener("deviceorientationabsolute", apply, true);
  window.addEventListener("deviceorientation", apply, true);
}

function resetPermissions() {
  // A page cannot reset browser or system permissions. Keep the last fix and
  // explain where the rider can change those permissions instead.
  const help = document.getElementById("geo-help");
  locationHelpWasShown = true;
  if (help) {
    help.hidden = false;
    help.open = true;
  }
  bumpSheet();
  document.getElementById("geo-panel")?.scrollIntoView({ block: "nearest" });
}

function askHeadingPermission() {
  const DOE = typeof DeviceOrientationEvent !== "undefined" ? DeviceOrientationEvent : null;
  if (DOE && typeof DOE.requestPermission === "function") {
    Promise.resolve(DOE.requestPermission())
      .then((status) => {
        if (status === "granted") listenHeading();
      })
      .catch(() => listenHeading());
    return;
  }
  listenHeading();
}

function applyHere(lon, lat, source, at, follow, accuracy) {
  // While the rider picks a departure under the reticle, a late GPS sample
  // must not replace the point being chosen.
  if (state.selectingOrigin && source === "gps") return false;
  const stamp = at ?? Date.now();
  const prev = state.here;
  // A deliberate switch from a chosen departure to GPS may use a valid cached
  // fix whose timestamp predates the manual choice. Keep its actual timestamp.
  const store = source === "gps" && follow === true && state.rider.here?.source !== "gps"
    ? emptyRiderStore() : state.rider;
  const next = acceptRiderFix(store, { lon, lat, at: stamp, source: source || "gps", accuracy }, Date.now());
  if (!next.here || next === store) return false;
  state.rider = next;
  state.here = { ...next.here };
  const moved = !prev || haversineMeters(prev, next.here) > 15;
  const wantSnap = follow || !prev || moved || state.navigating;
  if (state.routeId && isCrowdProbeSource(next.here.source)) {
    state.probes = ingestProbe(
      state.probes,
      {
        lon: next.here.lon,
        lat: next.here.lat,
        at: next.here.at,
        routeId: state.routeId,
        heading: state.heading?.degrees,
      },
      Date.now(),
    );
  }
  const detected = detectCity(next.here.lon, next.here.lat);
  const { city, snap } = cityAfterHereSample({
    explicitCity: state.city,
    detectedCity: detected,
    locked: state.cityLocked,
    wantSnap,
  });
  const go = () => {
    if (state.rider.here !== next.here || state.selectingOrigin) return;
    // follow === true means the rider asked (boot fix, Ici, GPS). A passive
    // watchPosition sample must never move a map the rider has panned or zoomed.
    const asked = follow === true;
    if (snap && (asked || state.navigating || !state.userMoved)) {
      if (asked) state.userMoved = false;
      flyTo({
        lon: next.here.lon,
        lat: next.here.lat,
        zoom: asked || !state.userMoved ? Math.max(state.camera.zoom, 14.2) : state.camera.zoom,
      });
    }
    paintHereButton();
    paintGeoAsk();
    renderNearby();
    renderLines();
    renderBikes();
    if (state.routeId) renderDue();
    // The trip under way stays the one the rider chose.
    if (state.dest && !state.navigating) openPlan(state.dest, !asked && source !== "manual");
    if (state.dest && !state.navigating) syncUrl();
    if (state.navigating) {
      state.camera.zoom = Math.max(state.camera.zoom, 15);
      paintNav();
      pulseFromTrip(currentTrip());
    }
    paintHeading();
    paintMapHud();
    requestDraw();
    if (snap) {
      scheduleBuildings();
      scheduleWeather();
    }
  };
  if (city && city !== state.city) {
    state.visitId = "";
    paintCityButtons();
    loadCity(city).then((loaded) => { if (loaded !== false) go(); }).catch(showLoadError);
    return true;
  }
  go();
  return true;
}

let toolStatusTimer = 0;
let userAskedLocation = false;
let locationRequest = 0;
let locationDeadline = 0;
let locationHelpWasShown = false;

function toolStatus(message, kind) {
  const el = document.getElementById("tool-status");
  const row = document.getElementById("toolrow");
  if (!el || !row) return;
  clearTimeout(toolStatusTimer);
  el.textContent = message;
  row.classList.remove("ok", "err");
  if (!message) return row.classList.remove("show");
  if (kind) row.classList.add(kind);
  row.classList.add("show");
  toolStatusTimer = setTimeout(() => {
    row.classList.remove("show", "ok", "err");
    const refresh = document.getElementById("refresh");
    if (refresh) refresh.classList.remove("ok", "err");
  }, 3600);
}

const LOCATION_COPY = {
  fr: {
    locate: "Me localiser", recenter: "Me recentrer", retry: "Réessayer", searching: "Recherche de ta position…",
    selectingTitle: "Choisis ton point de départ", ready: "Position reçue", manualTitle: "Départ choisi sur la carte", gpsTitle: "Ma position",
    selectingMessage: "Déplace la carte sous le repère, puis confirme ce point de départ.",
    searchingMessage: "Autorise la position si ton navigateur te le demande. Tu peux annuler à tout moment.",
    readyMessage: "Reçue de ton appareil.", accuracy: "Précision : environ",
    manualMessage: "Le carré sur la carte.", stopMessage: "Cet arrêt sert de départ.",
    idleMessage: "Départ par défaut, pas ta position.",
    keepGps: "Ta dernière position reçue reste affichée.", keepManual: "Ton départ choisi est conservé.", keepStop: "L’arrêt choisi reste ton départ.", defaultMessage: "Le centre par défaut n’est pas ta position.",
    change: "Changer le départ", choose: "Choisir sur la carte", confirm: "Confirmer ce point de départ", retryLocation: "Réessayer la localisation",
    cancel: "Annuler la recherche", cancelPick: "Annuler le choix", confirmHint: "Utiliser le point sous le repère comme départ", locateHint: "Recevoir la position de ton appareil",
    panelLabel: "Ton point de départ", helpLabel: "Aide pour autoriser la localisation", helpSummary: "J’ai déjà autorisé, mais ça ne marche pas",
    helpHtml: `<ol><li>Dans les réglages de ce site, vérifie que la <strong>localisation est autorisée</strong>.</li><li>Sur Mac : <strong>Réglages Système → Confidentialité et sécurité → Service de localisation</strong>. Autorise aussi l’application qui ouvre cette page : ton navigateur, ChatGPT ou Codex, selon celle que tu utilises.</li><li>Active le Wi-Fi : un ordinateur peut s’en servir pour déterminer sa position. Reviens ici et touche <strong>Réessayer</strong>.</li></ol><p>Si le navigateur intégré ne transmet toujours aucune position, ouvre la même adresse dans Safari ou Chrome. Tu peux aussi choisir ton départ sur la carte sans autoriser la localisation.</p>`,
    insecure: ["La connexion doit être sécurisée", "Ouvre Rive en HTTPS pour partager ta position. Tu peux aussi choisir ton départ sur la carte."],
    unsupported: ["Ce navigateur ne fournit pas de position", "Ouvre Rive dans Safari ou Chrome, ou choisis ton départ sur la carte."],
    denied: ["La localisation est bloquée", "Autorise la position pour ce site, puis vérifie le service de localisation de ton appareil pour l’application qui ouvre cette page."],
    timeout: ["La position prend trop de temps", "Aucune position reçue à temps. Active le Wi-Fi et le service de localisation, puis réessaie ou choisis ton départ."],
    unavailable: ["Ton appareil ne transmet pas de position", "Même après avoir autorisé le site, le navigateur peut ne recevoir aucune position. Vérifie le Wi-Fi et le service de localisation, ou choisis ton départ."],
  },
  en: {
    locate: "Locate me", recenter: "Recenter on me", retry: "Try again", searching: "Finding your location…",
    selectingTitle: "Choose your starting point", ready: "Location received", manualTitle: "Starting point chosen on the map", gpsTitle: "My location",
    selectingMessage: "Move the map beneath the crosshair, then confirm your starting point.",
    searchingMessage: "Allow location access if your browser asks. You can cancel at any time.",
    readyMessage: "Received from your device.", accuracy: "Accuracy: about",
    manualMessage: "The square on the map.", stopMessage: "This stop is your starting point.",
    idleMessage: "Default start, not your location.",
    keepGps: "Your last received location stays on the map.", keepManual: "Your chosen starting point is kept.", keepStop: "The stop you chose is still your starting point.", defaultMessage: "The default centre is not your location.",
    change: "Change starting point", choose: "Choose on the map", confirm: "Confirm this starting point", retryLocation: "Try location again",
    cancel: "Cancel search", cancelPick: "Cancel selection", confirmHint: "Use the point beneath the crosshair as your starting point", locateHint: "Get the location from your device",
    panelLabel: "Your starting point", helpLabel: "Help with location permissions", helpSummary: "I already allowed access. Why isn’t it working?",
    helpHtml: `<ol><li>In this site’s settings, check that <strong>location access is allowed</strong>.</li><li>On Mac: <strong>System Settings → Privacy & Security → Location Services</strong>. Also allow the app displaying this page: your browser, ChatGPT or Codex, whichever you are using.</li><li>Turn on Wi-Fi: your computer can use it to determine its location. Return here and tap <strong>Try again</strong>.</li></ol><p>If the embedded browser still receives no location, open the same address in Safari or Chrome. You can also choose a starting point on the map without allowing location access.</p>`,
    insecure: ["A secure connection is needed", "Open Rive over HTTPS to share your location, or choose your starting point on the map."],
    unsupported: ["This browser does not provide location", "Open Rive in Safari or Chrome, or choose your starting point on the map."],
    denied: ["Location access is blocked", "Allow location access for this site, then check your device’s Location Services for the app displaying this page."],
    timeout: ["Finding your location took too long", "No location was received in time. Turn on Wi-Fi and Location Services, then try again or choose your starting point."],
    unavailable: ["Your device is not providing a location", "Even after you allow access, the browser may receive no location. Check Wi-Fi and Location Services, or choose your starting point."],
  },
};

/** The place whose middle stands in for a start nobody has given: the city on screen, or the district picked in it. */
function centrePlace() {
  const visit = CITY_VISITS.find((item) => item.id === state.visitId);
  const city = cityOnShow();
  return visit ? visit.label : state.cityNames?.[city] || city;
}

/** The city on the map, or the one on its way while the map has none yet. */
function cityOnShow() {
  return state.atlas ? state.city : state.wantedCity || state.city;
}

function locationCopy() {
  return LOCATION_COPY[String(state.locale || "fr").startsWith("fr") ? "fr" : "en"];
}

function locationFailure(error) {
  const copy = locationCopy();
  const reason = window.isSecureContext === false ? "insecure" : !navigator.geolocation ? "unsupported"
    : Number(error?.code) === 1 ? "denied" : Number(error?.code) === 3 ? "timeout" : "unavailable";
  const [title, message] = copy[reason];
  return { title, message };
}

function paintGeoAsk() {
  const copy = locationCopy();
  const el = document.getElementById("geo-ask");
  const gps = state.here?.source === "gps";
  const manual = state.here?.source === "manual";
  const searching = state.geoStatus === "locating";
  const failure = state.geoError ? locationFailure(state.geoError) : null;
  const title = document.getElementById("geo-title");
  const message = document.getElementById("geo-message");
  const locateButton = document.getElementById("geo-locate");
  const cancelButton = document.getElementById("geo-cancel");
  const mapCancel = document.getElementById("geo-map-cancel");
  const help = document.getElementById("geo-help");
  const accuracy = Number.isFinite(state.here?.accuracy) ? ` ${copy.accuracy} ${formatMeters(state.here.accuracy)}.` : "";
  // The same start as the trips have: see startPoint().
  const opened = !gps && !manual && state.from ? state.from : null;
  if (title) title.textContent = state.selectingOrigin ? copy.selectingTitle
    : searching ? copy.searching : failure ? failure.title : gps ? copy.gpsTitle : manual ? copy.manualTitle
      : opened ? opened.name : atlasText(`Centre de ${centrePlace()}`, `${centrePlace()} city centre`);
  if (message) message.textContent = state.selectingOrigin ? copy.selectingMessage
    : searching ? copy.searchingMessage
      : failure ? `${failure.message} ${gps ? copy.keepGps : manual ? copy.keepManual : opened ? copy.keepStop : copy.defaultMessage}`
        : gps ? accuracy.trim() || copy.readyMessage : manual ? copy.manualMessage : opened ? copy.stopMessage : copy.idleMessage;
  if (locateButton) {
    locateButton.textContent = failure ? copy.retry : gps ? copy.recenter : copy.locate;
    locateButton.disabled = searching;
  }
  if (cancelButton) { cancelButton.hidden = !searching; cancelButton.textContent = copy.cancel; }
  if (mapCancel) {
    mapCancel.hidden = !state.selectingOrigin && !(searching && state.sheetOpen === false);
    mapCancel.textContent = state.selectingOrigin ? copy.cancelPick : copy.cancel;
  }
  const manualButton = document.getElementById("geo-manual");
  if (manualButton) manualButton.textContent = manual ? copy.change : copy.choose;
  if (help) {
    help.hidden = !failure && !locationHelpWasShown;
    if (failure) locationHelpWasShown = true;
  }
  const summary = document.getElementById("geo-help-summary");
  if (summary) summary.textContent = copy.helpSummary;
  const helpContent = document.getElementById("geo-help-content");
  if (helpContent && helpContent.dataset.locale !== state.locale) {
    helpContent.innerHTML = copy.helpHtml;
    helpContent.dataset.locale = state.locale;
  }
  document.getElementById("geo-panel")?.setAttribute("aria-label", copy.panelLabel);
  const permissionsButton = document.getElementById("perms");
  if (permissionsButton) {
    permissionsButton.setAttribute("aria-label", copy.helpLabel);
    permissionsButton.title = copy.helpLabel;
  }
  if (el) {
    el.hidden = state.sheetOpen !== false && !state.selectingOrigin;
    el.disabled = searching;
    el.textContent = state.selectingOrigin ? copy.confirm : searching ? copy.searching : failure ? copy.retryLocation : gps ? copy.recenter : copy.locate;
    el.title = state.selectingOrigin ? copy.confirmHint : copy.locateHint;
  }
  paintNav(); // the guidance steps aside for the button that confirms a place on the map
  paintHereButton();
  requestDraw();
}

function cancelLocation() {
  locationRequest += 1;
  clearTimeout(locationDeadline);
  locationDeadline = 0;
  if (state.watchId != null && navigator.geolocation?.clearWatch) navigator.geolocation.clearWatch(state.watchId);
  state.watchId = null;
  userAskedLocation = false;
  if (state.geoStatus === "locating") state.geoStatus = state.here?.source === "gps" ? "ready" : "idle";
}

function chooseMapOrigin() {
  cancelLocation();
  state.selectingOrigin = true;
  state.geoError = null;
  cancelFlight();
  minimizeSheet();
  // The crosshair begins at the start there is, near which the other one mostly is. A tilted camera does not look straight at it.
  const from = riderPoint();
  const camera = { ...state.camera, zoom: Math.max(state.camera.zoom, 14.2) };
  const sight = screenToWorld(innerWidth / 2, innerHeight / 2, camera, innerWidth, innerHeight);
  flyTo({ lon: from.lon + camera.lon - sight.lon, lat: from.lat + camera.lat - sight.lat, zoom: camera.zoom });
  paintGeoAsk();
  document.getElementById("geo-ask")?.focus();
}

function confirmMapOrigin() {
  // Pitch shifts the camera's geographic centre away from the visual reticle.
  const { lon, lat } = screenToWorld(innerWidth / 2, innerHeight / 2, state.camera, innerWidth, innerHeight);
  state.selectingOrigin = false;
  state.rider = forgetInAppLocationGrant(state.rider);
  state.geoStatus = "manual";
  state.geoError = null;
  state.cityLocked = false;
  state.visitId = "";
  if (state.navigating) letGoOfTrip(); // it was a trip from somewhere else
  if (state.dest) state.userMoved = false; // the map shows the trip from there
  applyHere(lon, lat, "manual", Date.now(), false);
  paintGeoAsk();
  bumpSheet(!state.dest);
}

function locateFromButton() {
  state.selectingOrigin = false;
  if (state.here?.source === "gps") {
    state.userMoved = false;
    flyTo({ lon: state.here.lon, lat: state.here.lat, zoom: Math.max(state.camera.zoom, 14.2) });
  }
  paintHereButton();
  paintPanCityHint();
  locate();
}

function locate() {
  if (state.geoStatus === "locating") return;
  cancelLocation();
  const request = locationRequest;
  state.selectingOrigin = false;
  state.geoStatus = "locating";
  state.geoError = null;
  userAskedLocation = true;
  paintGeoAsk();
  const current = () => request === locationRequest;
  const fail = (error) => {
    if (!current()) return;
    clearTimeout(locationDeadline);
    locationDeadline = 0;
    state.geoStatus = "error";
    state.geoError = error || { code: 2 };
    userAskedLocation = false;
    paintGeoAsk();
    toolStatus(locationFailure(state.geoError).title, "err");
    locationRequest += 1;
  };
  if (window.isSecureContext === false || !navigator.geolocation) {
    fail({ code: 2 });
    return;
  }
  const acceptFix = (pos, follow) => {
    if (!current()) return false;
    const coords = pos?.coords;
    if (!coords || !Number.isFinite(coords.longitude) || Math.abs(coords.longitude) > 180 ||
        !Number.isFinite(coords.latitude) || Math.abs(coords.latitude) > 90) return false;
    const at = Number.isFinite(pos.timestamp) ? pos.timestamp : Date.now();
    if (Date.now() - at > 120000 || at > Date.now() + 60000 ||
        (state.here?.source === "gps" && at < state.here.at)) return false;
    if (follow) {
      state.cityLocked = false;
      state.visitId = "";
      state.userMoved = false;
    }
    if (!applyHere(coords.longitude, coords.latitude, "gps", at, follow, coords.accuracy)) return false;
    clearTimeout(locationDeadline);
    locationDeadline = 0;
    state.geoStatus = "ready";
    state.geoError = null;
    applyHeading(pos.coords);
    paintGeoAsk();
    if (userAskedLocation) toolStatus(locationCopy().ready, "ok");
    userAskedLocation = false;
    return true;
  };
  const startWatch = () => {
    if (!current() || state.watchId != null || typeof navigator.geolocation.watchPosition !== "function") return;
    try {
      const watchId = navigator.geolocation.watchPosition(
        (pos) => { acceptFix(pos, false); },
        (error) => {
          if (!current()) return;
          // Keep the last real fix visible and stop a failing watch. A retry is
          // always deliberate; permission failures must not loop in a WebView.
          if (state.watchId != null) navigator.geolocation.clearWatch(state.watchId);
          state.watchId = null;
          fail(error);
        },
        { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 },
      );
      if (current()) state.watchId = watchId;
      else navigator.geolocation.clearWatch(watchId);
    } catch (error) { fail(error); }
  };
  const attempt = (precise) => {
    let settled = false;
    const failedAttempt = (error) => {
      if (settled || !current()) return;
      settled = true;
      clearTimeout(locationDeadline);
      if (!precise && Number(error?.code) !== 1) attempt(true);
      else fail(error);
    };
    // Native location may wait indefinitely for a host permission dialog. This
    // deadline also bounds WebViews that ignore the API timeout option.
    locationDeadline = setTimeout(() => failedAttempt({ code: 3 }), precise ? 16000 : 11000);
    try {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (settled || !current()) return;
          if (!acceptFix(pos, true)) { failedAttempt({ code: 2 }); return; }
          settled = true;
          startWatch();
        },
        failedAttempt,
        { enableHighAccuracy: precise, maximumAge: precise ? 0 : 60000, timeout: precise ? 15000 : 10000 },
      );
    } catch (error) { failedAttempt(error); }
  };
  attempt(false);
}

window.addEventListener("pagehide", cancelLocation);

function safeColor(value, fallback = "#0071e3") {
  const color = typeof value === "string" ? value : "";
  return /^#[0-9a-f]{3,8}$/i.test(color) ? color : fallback;
}

function tripMix(trip) {
  const label = trip.mix || mixLabel(trip.legs || []);
  if (atlasText(true, false)) return label;
  const words = { marche: "walk", vélo: "bike", auto: "car", métro: "metro", traversier: "ferry", câble: "cable car", funiculaire: "funicular" };
  return label.split(" + ").map((word) => words[word] || word).join(" + ");
}

function tripLine(trip) {
  const coords = [];
  for (const leg of trip.legs || []) {
    if (Array.isArray(leg.line) && leg.line.length) {
      for (const pt of leg.line) coords.push(pt);
    } else if (leg.from && leg.to) {
      coords.push([leg.from.lon, leg.from.lat], [leg.to.lon, leg.to.lat]);
    }
  }
  return coords;
}

/** The part of the map that nothing covers, as { x, y, w, h } on the screen. */
function openMap() {
  const all = { x: 0, y: 0, w: innerWidth, h: innerHeight };
  const sheet = document.getElementById("sheet");
  if (!sheet?.getBoundingClientRect) return all;
  // A sheet on its way to another size is measured where it is going.
  const moving = sheet.style.transition;
  sheet.style.transition = "none";
  const box = sheet.getBoundingClientRect();
  sheet.style.transition = moving;
  // Cards float over the map too. One that is hidden measures nothing.
  const card = (id) => document.getElementById(id)?.getBoundingClientRect?.();
  const under = (ids) =>
    Math.max(document.querySelector(".cities")?.getBoundingClientRect().bottom ?? 0, ...ids.map((id) => card(id)?.bottom ?? 0));
  // The same width as in the stylesheet: below it the sheet lies at the foot of the page, above it at the side.
  const phone = matchMedia("(max-width: 640px)").matches;
  const top = under(phone ? ["status-rail", "geo-ask", "nav"] : ["status-rail", "geo-ask"]);
  const hud = phone ? card("map-hud") : null;
  const foot = hud?.height ? Math.min(hud.top, box.top) : box.top;
  const free = phone
    ? { x: 0, y: top, w: innerWidth, h: foot - top }
    : { x: box.right, y: top, w: innerWidth - box.right, h: innerHeight - top };
  return free.w > 0 && free.h > 0 ? free : all;
}

/** Brings these points into the open part of the map, as large as they fit there and no closer than `closest`. */
function frame(points, closest = 15.2) {
  if (!points.length) return;
  let [west, south] = points[0];
  let [east, north] = points[0];
  for (const [lon, lat] of points) {
    west = Math.min(west, lon);
    east = Math.max(east, lon);
    south = Math.min(south, lat);
    north = Math.max(north, lat);
  }
  const { x, y, w, h } = openMap();
  const middle = { lon: (west + east) / 2, lat: (south + north) / 2, zoom: 0, pitch: 0 };
  const [left, foot] = worldToScreen(west, south, middle, innerWidth, innerHeight);
  const [right, head] = worldToScreen(east, north, middle, innerWidth, innerHeight);
  const fits = (room, size) => (size > 0 ? Math.log2((room * 0.8) / size) : Infinity);
  middle.zoom = Math.min(closest, Math.max(MIN_ZOOM, Math.min(fits(w, right - left), fits(h, foot - head))));
  // The camera looks at the centre of the whole screen, so it aims as far to the other side of the open part's centre.
  const { lon, lat } = screenToWorld(innerWidth - (x + w / 2), innerHeight - (y + h / 2), middle, innerWidth, innerHeight);
  flyTo({ lon, lat, zoom: middle.zoom });
}

function fitTrip(trip) {
  frame(tripLine(trip));
}

function renderTrips(quiet = false) {
  const box = document.getElementById("trips");
  if (!box) return;
  const destHits = document.getElementById("dest-hits");
  if (destHits && !quiet) destHits.innerHTML = "";
  if (!state.trips.length) {
    box.hidden = true;
    box.innerHTML = "";
    return;
  }
  box.hidden = false;
  const destName = state.dest?.name || "";
  const shown = state.trips.map((trip, i) => ({ trip, i }));
  const main = shown.filter(({ trip }) => !trip.other);
  const others = shown.filter(({ trip }) => trip.other);
  const rides = main.some(({ trip }) => tripRides(trip).length > 0);
  const cards = (list) => list.map(({ trip, i }) => tripCard(trip, i, destName)).join("");
  // The cards are drawn anew, every minute too. Whoever stands on one stays there.
  const held = document.activeElement?.closest?.("#trips") ? document.activeElement : null;
  const again = held?.matches?.(".go") ? ".trip.on .go" : held?.dataset?.i ? `.trip-pick[data-i="${Number(held.dataset.i)}"]` : "";
  box.innerHTML =
    `<h2 class="sr-only">${atlasText("Vers", "To")} ${escapeHtml(destName)}</h2><p class="${state.at === null ? "sr-only" : "lead"}">${atlasText("Départ", "Starting")} ${state.at === null ? "" : `${whenText(currentClock())} `}${atlasText("depuis", "from")} ${originDescription()}.</p>` +
    (rides ? "" : `<p class="no-ride" role="status">${noRideText()}</p>`) +
    cards(main) +
    (others.length ? `<h3 class="other-ways">${atlasText("Autrement", "Other ways")}</h3>${cards(others)}` : "");
  box.querySelectorAll(".trip-pick").forEach((btn) => {
    btn.onclick = () => {
      state.tripIndex = Number(btn.dataset.i);
      letGoOfTrip();
      renderTrips();
      const trip = state.trips[state.tripIndex];
      if (trip) fitTrip(trip);
      requestDraw();
    };
  });
  box.querySelectorAll(".go").forEach((btn) => {
    btn.onclick = (e) => {
      e.stopPropagation();
      startTrip(Number(btn.dataset.go));
    };
  });
  if (again) (box.querySelector(again) || box).focus({ preventScroll: true });
}

function tripRides(trip) {
  return (trip.legs || []).filter((leg) => leg.kind === "transit");
}

/** No agency goes there at that time. The rider is told, not handed a walk or a car as if it were the answer. */
function noRideText() {
  const when = whenText(currentClock());
  return atlasText(
    `Aucun trajet en transport en commun ${when}. L’heure se change en haut de la fiche.`,
    `No public transit trip ${when}. You can change the time at the top of the panel.`,
  );
}

/** The clock whose minutes the trips on show are counted in. A trip under way keeps its own past midnight. */
function tripClock() {
  return plannedFor?.clock || currentClock();
}

/** "demain " in front of a minute of a trip that is not today's. */
function minuteDay(minute) {
  return dayWord(tripClock().origin + minute * 60_000);
}

function ownWay(trip) {
  return trip.id === "bike" ? atlasText("À vélo", "By bike") : trip.id === "road" ? atlasText("En auto", "By car") : atlasText("À pied", "On foot");
}

/**
 * The trip in a line or two, for where its card cannot be seen: "08:12 → 08:40 · 28 min",
 * and the bus to be at the stop for. A trip on one's own says how, and a car never passes for a bus.
 */
function tripLines(trip) {
  const clock = tripClock();
  const [ride] = tripRides(trip);
  const window = `${minuteDay(trip.leave)}${showTime(clock, trip.leave)} → ${showTime(clock, trip.arrive)} · ${trip.arrive - trip.leave} min`;
  if (ride) return [window, rideStart(ride)];
  const own = `${ownWay(trip)} · ${trip.other ? `≈ ${trip.minutes} min` : window}`;
  return state.trips.some((other) => tripRides(other).length > 0) ? [own] : [noRideText(), own];
}

/** "805 à 08:20, T. D'Youville": the bus to be at the stop for. */
function rideStart(leg) {
  const time = showTime(tripClock(), leg.depart);
  return `${leg.shortName} ${minuteDay(leg.depart)}${atlasText("à", "at")} ${time}${leg.from?.name ? `, ${leg.from.name}` : ""}`;
}

const WALK_ICON =
  '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8.8" cy="2.6" r="1.4" fill="currentColor"/><path d="M8.4 5.2 7.4 9l2.4 2 .7 3.4M7.4 9l-1.6 5.4M8.4 5.2 5.6 6.8l-.5 2.2M8.4 5.2l1.8 2.2 2 .5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function lineBadge(leg) {
  return `<span class="badge" style="background:${safeColor(leg.color)};color:${safeColor(leg.textColor, "#ffffff")}">${escapeHtml(leg.shortName)}</span>`;
}

/** The whole trip in one row: on foot, line, on foot. */
function tripStrip(trip) {
  return (trip.legs || [])
    .filter((leg) => leg.minutes > 0 || leg.kind === "transit")
    .map((leg) => leg.kind === "transit"
      ? lineBadge(leg)
      : `<span class="foot">${WALK_ICON}<span class="sr-only">${atlasText("à pied", "walk")} </span>${leg.minutes}<span class="sr-only"> min</span></span>`)
    .join('<span class="then" aria-hidden="true">›</span>');
}

/** One way to get there. Every card says when to leave and when one arrives; the picked one says each step. */
function tripCard(trip, i, destName) {
  const on = i === state.tripIndex;
  const clock = tripClock();
  const time = (minutes) => showTime(clock, minutes);
  let head;
  let about;
  if (trip.other) {
    head = `<span class="wait">${ownWay(trip)}</span><span class="trip-min">≈ ${trip.minutes} min</span>`;
    about = `<div class="gap">${formatMeters(trip.legs[0].meters)} ${atlasText("à vol d’oiseau, durée estimée", "as the crow flies, estimated time")}</div>`;
  } else {
    const soon = trip.leave - Math.round((currentClock().origin - clock.origin) / 60_000) - currentClock().now;
    const leave = state.at !== null ? "" : soon > 0 ? `${atlasText("Pars dans", "Leave in")} ${formatRelative(soon)}` : atlasText("Pars maintenant", "Leave now");
    const gap = trip.gap > 0 ? atlasText(`Arrive ${trip.gap} min plus tard`, `Arrives ${trip.gap} min later`) : atlasText("Arrive en premier", "Arrives first");
    // The lead already says which day was asked about.
    const day = minuteDay(trip.leave) === dayWord() ? "" : minuteDay(trip.leave);
    head = `<span class="wait">${day}${time(trip.leave)} → ${time(trip.arrive)}</span><span class="trip-min">${trip.arrive - trip.leave} min</span>`;
    about = `<div class="strip">${tripStrip(trip)}</div><div class="gap">${[gap, leave].filter(Boolean).join(" · ")}</div>`;
  }
  const goes = on && !trip.other;
  return `<article class="trip${on ? " on" : ""}${trip.other ? " other" : ""}" data-i="${i}">
          <button type="button" class="trip-pick" data-i="${i}" aria-pressed="${on}">
            <span class="trip-head">${head}</span>
            ${about}
          </button>
          ${goes ? `<ol class="steps">${tripSteps(trip, destName, time)}</ol>` : ""}
          ${goes ? atlasText(`<button type="button" class="go" data-go="${i}">Aller</button>`, `<button type="button" class="go" data-go="${i}">Go</button>`) : ""}
        </article>`;
}

/** What to do, in order, with the clock beside it: where to walk, which line to board and where, and where to get off. */
function tripSteps(trip, destName, time) {
  const step = (kind, minute, html) => `<li class="step ${kind}"><span class="at-time">${time(minute)}</span><div>${html}</div></li>`;
  const steps = trip.legs.map((leg, i) => {
    if (leg.kind === "transit") {
      const stops = Math.max(1, (leg.stopIds || []).length - 1);
      const count = `${stops} ${atlasText("arrêt", "stop")}${stops > 1 ? "s" : ""}`;
      return step("ride", leg.depart, `<div class="step-line">${lineBadge(leg)}<span>${escapeHtml(leg.headsign)}</span></div>
        <div class="times">${atlasText("Monte à", "Board at")} ${escapeHtml(leg.from.name)}</div>
        <div class="times">${count} · ${leg.minutes} min</div>
        <div class="times">${atlasText("Descends à", "Get off at")} ${escapeHtml(leg.to.name)}, ${time(leg.arrive).replace(" ", "\u00a0")}</div>`);
    }
    if (leg.change) return step("walk", leg.start, `<div>${escapeHtml(leg.label)}</div>`);
    const to = trip.legs[i + 1]?.from?.name || destName;
    return step("walk", leg.start, `<div>${atlasText("Marche", "Walk")} ${leg.minutes} min</div>
        <div class="times">${formatMeters(leg.meters)} ${atlasText("jusqu’à", "to")} ${escapeHtml(to)}</div>`);
  });
  return steps.join("") + step("end", trip.arrive, `<div>${escapeHtml(destName)}</div>`);
}

function currentTrip() {
  return state.trips[state.tripIndex] || null;
}

function currentLeg() {
  const trip = currentTrip();
  // Only a position from the phone can tell how far along the rider is.
  if (!trip || state.here?.source !== "gps") return (trip && trip.legs && trip.legs[0]) || null;
  let best = trip.legs[0];
  let bestD = Infinity;
  for (const leg of trip.legs || []) {
    const end = leg.to || (leg.line && leg.line[leg.line.length - 1]);
    if (!end) continue;
    const pt = Array.isArray(end) ? { lon: end[0], lat: end[1] } : end;
    const d = haversineMeters(state.here, pt);
    if (d < bestD) {
      bestD = d;
      best = leg;
    }
  }
  return best;
}

function paintNav() {
  const nav = document.getElementById("nav");
  if (!nav) return;
  if (!state.navigating || !currentTrip() || state.selectingOrigin) {
    nav.hidden = true;
    nav.innerHTML = "";
    return;
  }
  const trip = currentTrip();
  const leg = currentLeg();
  const step = !leg ? tripMix(trip) : navStepLabel(leg);
  const ride = leg?.kind === "transit" ? leg : trip.legs[trip.legs.indexOf(leg) + 1];
  nav.hidden = false;
  setHtml(nav, `<div class="nav-step">${escapeHtml(step)}</div>
    ${ride?.kind === "transit" ? `<div class="nav-meta">${escapeHtml(rideStart(ride))}</div>` : ""}
    <div class="nav-meta">${atlasText("Arrivée", "Arrival")} ${minuteDay(trip.arrive)}${showTime(tripClock(), trip.arrive)} · ${escapeHtml(state.dest?.name || "")}</div>
    <button type="button" id="nav-stop">${atlasText("Fin", "End")}</button>`);
  const stop = document.getElementById("nav-stop");
  if (stop) stop.onclick = () => stopTrip();
}

function startTrip(index) {
  if (Number.isFinite(index)) state.tripIndex = index;
  const trip = currentTrip();
  if (!trip) return;
  state.navigating = true;
  const transit = (trip.legs || []).find((leg) => leg.kind === "transit" && leg.routeId);
  if (transit) state.routeId = transit.routeId;
  watched = "trip";
  setSheetOpen(false);
  if (state.here?.source === "gps") {
    if (state.watchId == null) locate();
    askHeadingPermission();
  }
  paintNav();
  fitTrip(trip); // in all of the map there is, now that the sheet has made room
  pulseFromTrip(trip);
  requestDraw();
}

function stopTrip() {
  chooseLine(null);
  state.navigating = false;
  watched = "";
  paintNav();
  setSheetOpen(true);
  if (state.dest) openPlan(state.dest, true); // the bus of when it began has gone
  syncUrl();
  const trip = currentTrip();
  if (trip) fitTrip(trip);
  broadcastPulse(livePulseEnd());
  requestDraw();
}

function pulseStorage() {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

function broadcastPulse(command) {
  const applied = applyLivePulse(command, pulseStorage());
  const footerWatch = document.getElementById("watch-link");
  if (footerWatch) footerWatch.setAttribute("href", applied.href);
  try {
    const bridge = globalThis.webkit && globalThis.webkit.messageHandlers && globalThis.webkit.messageHandlers.riveLive;
    if (bridge && typeof bridge.postMessage === "function") bridge.postMessage(command);
  } catch {
    /* no native shell */
  }
  return applied;
}

function pulseFromTrip(trip) {
  const transit = (trip && trip.legs ? trip.legs : []).find((leg) => leg.kind === "transit");
  const command = livePulseFromTransit(
    {
      city: state.city,
      stop: boardingStopName(trip),
      route: transit && transit.shortName,
      color: transit && transit.color,
      headsign: transit && transit.headsign,
      clocks: transit ? transit.clocks.slice(0, 1) : [],
      departs: transit ? [transit.departAt] : [],
    },
    new Date(),
  );
  return broadcastPulse(command);
}

function pulseFromSelectedLine() {
  const first = state.net && state.routeId ? nextDueOnLine(boardPoint(), currentClock())[0] : null;
  if (!first) {
    broadcastPulse(livePulseEnd());
    return;
  }
  const { stopName, shortName, color, headsign, clocks, departsAt } = first;
  broadcastPulse(
    livePulseFromTransit({ city: state.city, stop: stopName, route: shortName, color, headsign, clocks, departs: departsAt }, new Date()),
  );
}

/** The question the trips on show answer, so that a watch reporting every second does not ask it again. */
let plannedFor = null;
const STILL_THERE_METERS = 40;

function openPlan(destStop, quiet) {
  if (!destStop || !state.net) return;
  const from = riderPoint();
  const clock = currentClock();
  const asked = plannedFor;
  if (quiet && asked && asked.clock === clock && asked.to === destStop && asked.from.stopId === from.stopId && haversineMeters(asked.from, from) < STILL_THERE_METERS) return;
  plannedFor = { clock, to: destStop, from };
  const itineraries = planFromHere(from, destStop, clock);
  const destHits = document.getElementById("dest-hits");
  if (destHits && !quiet) destHits.innerHTML = "";
  // The card the rider picked stays picked, wherever a new minute ranks it. A car that came first for want of anything else was no pick.
  const picked = quiet && !(state.tripIndex === 0 && currentTrip()?.other) ? itineraries.findIndex((trip) => trip.id === currentTrip()?.id) : -1;
  state.trips = itineraries;
  state.tripIndex = Math.max(0, picked);
  renderTrips(quiet);
  if (!itineraries.length) {
    const box = document.getElementById("trips");
    if (box) {
      box.hidden = false;
      box.innerHTML = `<h2 class="sr-only">${atlasText("Vers", "To")} ${escapeHtml(destStop.name)}</h2>
        <p class="lead">${atlasText(`Pas de trajet ${whenText(clock)} depuis ${originDescription()}. Change le départ ou l’heure.`, `No trip ${whenText(clock)} from ${originDescription()}. Change the starting point or the time.`)}</p>`;
    }
  }
  if (!quiet) {
    // First the sheet takes its size, then the map shows the trip in what is left.
    bumpSheet(false);
    if (!state.navigating) {
      if (itineraries[0]) fitTrip(itineraries[0]);
      else frame([[destStop.lon, destStop.lat]]);
    }
  }
  requestDraw();
}

/** A stop's departures. Until there is somewhere to go, the stop one looks at is also where one would leave from. */
function lookAtStop(stop) {
  if (!stop || !state.net) return;
  state.stop = stop;
  if (!state.dest) state.from = stop;
  document.getElementById("board").hidden = false;
  if (!state.navigating) watched = "board";
  paintBoard(stop);
  syncUrl();
  if (!state.dest) startMoved();
  renderLines();
  if (state.routeId) renderDue();
  paintMapHud();
  requestDraw();
}

function openStop(stop) {
  if (!stop || !state.net) return;
  lookAtStop(stop);
  for (const id of ["hits", "dest-hits"]) document.getElementById(id).innerHTML = "";
  bumpSheet(false);
  frame([[stop.lon, stop.lat]], Math.max(state.camera.zoom, 14.2));
  reveal("board");
}

/** The trip on show leaves from this stop instead. */
function leaveFrom(stop) {
  if (state.navigating) letGoOfTrip();
  state.from = stop;
  paintBoard(stop);
  startMoved(true);
  syncUrl();
  document.getElementById("sheet-body").scrollTop = 0;
  moveTo("dest", "trips");
}

/** What an open stop can be to a trip: its end, or its start in place of the one it has. */
function boardActs(stop) {
  const { dest, from } = state;
  if (dest?.id === stop.id) return "";
  const leave = dest && !startGiven() && from?.id !== stop.id
    ? `<button type="button" data-act="from">${atlasText("Partir d’ici", "Leave from here")}</button>` : "";
  return `<div class="board-acts"><button type="button" data-act="go">${atlasText("Y aller", "Go there")}</button>${leave}</div>`;
}

const CLOSE_ICON =
  '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';

function paintBoard(stop) {
  const clock = currentClock();
  const rows = boardAt(state.net, stop, clock, { isClosed: closedStops() });
  const when = whenText(clock);
  const detour = (stop.routes || []).map((routeId) => activeDetourForRoute(routeId)).find(Boolean);
  const none = state.at === null
    ? atlasText("Aucun passage restant aujourd'hui.", "No more departures today.")
    : noneAfterText(clock);
  const lines = rows.map(
    (row) => `<div class="row">
                <span class="badge" style="background:${safeColor(row.color)};color:${safeColor(row.textColor, "#ffffff")}">${escapeHtml(row.shortName)}</span>
                <div>
                  <div>${escapeHtml(row.headsign)}</div>
                  <div class="times">${rowDay(clock, row)}${row.times.map((minute) => showTime(clock, minute)).join("  ")}</div>
                </div>
              </div>`,
  );
  const watch = pulseFromBoard(stop, rows[0], clock);
  const box = document.getElementById("board");
  // Drawn anew every minute: whoever stands on one of its buttons stays there.
  const held = document.activeElement?.closest?.("#board [data-act]")?.dataset.act;
  const drawn = setHtml(
    box,
    `<div class="board-head"><h2>${escapeHtml(stop.name)}</h2>
      <button type="button" class="clear" data-act="close" aria-label="${atlasText("Fermer l’arrêt", "Close the stop")}">${CLOSE_ICON}</button></div>
    ${boardActs(stop)}
    <p class="lead">${atlasText(`Passages ${when}. Tu n'as pas besoin d'être sur le quai.`, `Departures ${when}. You do not need to be at the stop.`)}</p>
    ${detourAlertHtml(detour, stop)}
    ${rows.length === 0 ? `<p class="lead">${none}</p>` : lines.join("")}
    ${sourcesHtml(new Set([stop.agencyId, ...rows.map((row) => row.agencyId)]), clock.day)}
    <p class="lead"><a id="watch-open" href="${escapeHtml(watch)}">${atlasText("Cadran Watch", "Watch face")}</a></p>`,
  );
  if (drawn && held) (box.querySelector(`[data-act="${held}"]`) || box).focus({ preventScroll: true });
}

/** What the watch face follows: the board that was opened, the line that was picked, or the trip under way. */
let watched = "";

/** A link to the board's first line on the watch face. The face itself shows it only while it follows the board. */
function pulseFromBoard(stop, first, clock) {
  const command = livePulseFromTransit(
    {
      city: state.city,
      stop: stop.name,
      route: first?.shortName,
      color: first?.color,
      headsign: first?.headsign,
      clocks: first?.times.map((minute) => showTime(clock, minute)),
      departs: first?.times.map((minute) => clock.origin + minute * 60_000),
    },
    new Date(),
  );
  return watched === "board" ? broadcastPulse(command).href : applyLivePulse(command, null).href;
}

/**
 * Whose times these are, until when that agency has published any, and where it
 * posts its notices. A file cannot say that a storm or a holiday notice has
 * overtaken it, so the rider is told where that would be said.
 */
function sourcesHtml(agencyIds, day) {
  const date = new Intl.DateTimeFormat(state.locale, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  return (state.atlas.meta.agencies || [])
    .filter((agency) => agencyIds.has(agency.id) && /^\d{8}$/.test(agency.end))
    .map((agency) => {
      const last = dayNumber(agency.end);
      const until = date.format(last * 86_400_000);
      const text = last < day
        ? atlasText(`${agency.id} n'a publié aucun horaire après le ${until}.`, `${agency.id} has published no schedule after ${until}.`)
        : atlasText(`Horaires publiés par ${agency.id}, jusqu'au ${until}.`, `Schedule published by ${agency.id}, through ${until}.`);
      const site = /^https?:\/\//.test(agency.url || "")
        ? ` <a href="${escapeHtml(agency.url)}" rel="noopener">${atlasText("Ses avis de service", "Its service notices")}</a>`
        : "";
      return `<p class="lead">${escapeHtml(text)}${site}</p>`;
    })
    .join("");
}

function paintSources() {
  const box = document.getElementById("attr");
  if (!box || !state.atlas) return;
  box.textContent = `${state.atlas.meta.attribution} · ${atlasText(
    "Rues et bâtiments © OpenStreetMap, demandés autour d’un point arrondi à 200 m. Météo Open-Meteo, à 2 km.",
    "Streets and buildings © OpenStreetMap, asked for around a point rounded to 200 m. Weather Open-Meteo, to 2 km.",
  )}`;
}

const canvas = document.getElementById("stage");
const ctx = canvas.getContext("2d", { alpha: false });

let drawFrame = 0;
let mapBusy = false;
let mapBusyUntil = 0;
let paint = null;
let wheelIdle = 0;
let safariPinch = false;

function refreshPaint() {
  const css = getComputedStyle(document.documentElement);
  paint = {
    stage: css.getPropertyValue("--stage").trim() || "#d5dde4",
    ink: css.getPropertyValue("--ink").trim() || "#2b2723",
    gold: css.getPropertyValue("--gold").trim() || "#d97706",
    sodium: css.getPropertyValue("--sodium").trim() || "#0e7490",
    terra: css.getPropertyValue("--terra").trim() || "#8B5CF6",
    tunnel: css.getPropertyValue("--tunnel").trim() || "#4b5563",
    tunnelHi: css.getPropertyValue("--tunnel-hi").trim() || "#8b949e",
    dot: css.getPropertyValue("--dot").trim() || "#fff8ee",
    dotEdge: css.getPropertyValue("--dot-edge").trim() || "#2b2723",
    metro: css.getPropertyValue("--metro").trim() || "#1d1d1f",
    soft: css.getPropertyValue("--ink-soft").trim() || "#5A6478",
    metroEdge: css.getPropertyValue("--metro-edge").trim() || "#FFB84D",
    night: document.documentElement.classList.contains("night"),
  };
  return paint;
}

let flight = 0;

function cancelFlight() {
  if (!flight) return;
  cancelAnimationFrame(flight);
  flight = 0;
}

function prefersReducedMotion() {
  try {
    return matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

// Eases the camera instead of teleporting it. Long hops jump: flying across the
// province would just stream buildings the whole way.
function flyTo(target, ms = 420) {
  cancelFlight();
  const from = { lon: state.camera.lon, lat: state.camera.lat, zoom: state.camera.zoom };
  const to = {
    lon: Number.isFinite(target.lon) ? target.lon : from.lon,
    lat: Number.isFinite(target.lat) ? target.lat : from.lat,
    zoom: Number.isFinite(target.zoom) ? target.zoom : from.zoom,
  };
  const far = Math.abs(to.lon - from.lon) > 0.35 || Math.abs(to.lat - from.lat) > 0.35;
  if (ms <= 0 || far || prefersReducedMotion()) {
    state.camera.lon = to.lon;
    state.camera.lat = to.lat;
    state.camera.zoom = to.zoom;
    requestDraw();
    scheduleBuildings();
    schedulePanCityHint();
    return;
  }
  const start = performance.now();
  const step = (now) => {
    const p = Math.min(1, (now - start) / ms);
    const k = 1 - (1 - p) ** 3;
    state.camera.lon = from.lon + (to.lon - from.lon) * k;
    state.camera.lat = from.lat + (to.lat - from.lat) * k;
    state.camera.zoom = from.zoom + (to.zoom - from.zoom) * k;
    requestDraw();
    if (p < 1) {
      flight = requestAnimationFrame(step);
      return;
    }
    flight = 0;
    scheduleBuildings();
    schedulePanCityHint();
  };
  flight = requestAnimationFrame(step);
}

function beginGesture() {
  cancelFlight();
  if (!state.userMoved) {
    state.userMoved = true;
    paintHereButton();
  }
  mapBusy = true;
  mapBusyUntil = Date.now() + 120;
}

let panCityTick = 0;
function schedulePanCityHint() {
  if (!state.userMoved) {
    clearTimeout(panCityTick);
    panCityTick = 0;
    paintPanCityHint();
    return;
  }
  clearTimeout(panCityTick);
  panCityTick = setTimeout(() => {
    panCityTick = 0;
    paintPanCityHint();
  }, 280);
}

function paintPanCityHint() {
  const btn = document.getElementById("load-city");
  const note = document.getElementById("atlas-gap");
  if (!btn) return;
  if (!state.userMoved) {
    btn.hidden = true;
    btn.removeAttribute("data-city");
    if (note) {
      note.hidden = true;
      note.textContent = "";
    }
    return;
  }
  const detected = cityForPoint(state.camera.lon, state.camera.lat, state.cityCenters);
  const hint = viewportCityHint(detected, state.city, state.cityNames);
  if (hint.kind === "offer") {
    btn.hidden = false;
    btn.dataset.city = hint.city;
    btn.textContent = hint.label;
    if (note) {
      note.hidden = true;
      note.textContent = "";
    }
    return;
  }
  btn.hidden = true;
  btn.removeAttribute("data-city");
  if (hint.kind === "outside") {
    if (note) {
      note.hidden = false;
      note.textContent = hint.text;
    }
    return;
  }
  if (note) {
    note.hidden = true;
    note.textContent = "";
  }
}

function endGesture() {
  mapBusyUntil = Date.now() + 80;
  schedulePanCityHint();
  setTimeout(() => {
    if (Date.now() < mapBusyUntil || pointers.size >= 2) return;
    mapBusy = false;
    requestDraw();
    scheduleBuildings();
  }, 90);
}

function requestDraw() {
  if (drawFrame) return;
  drawFrame = requestAnimationFrame(() => {
    drawFrame = 0;
    draw();
  });
}

function screenToWorld(sx, sy, cam, w, h) {
  const flat = invertPitch(sx, sy, w, h, cam.pitch || 0);
  const [cx, cy] = project(cam.lon, cam.lat);
  const scale = 2 ** cam.zoom * 256;
  const x = cx + (flat.x - w / 2) / scale;
  const y = cy + (flat.y - h / 2) / scale;
  const lon = x * 360 - 180;
  const n = Math.PI * (1 - 2 * y);
  const lat = (Math.atan(Math.sinh(n)) * 180) / Math.PI;
  return { lon, lat };
}

/** As far out as the map goes. */
const MIN_ZOOM = 10.2;

function zoomAt(sx, sy, nextZoom) {
  const zoom = Math.min(16.5, Math.max(MIN_ZOOM, nextZoom));
  const w = innerWidth;
  const h = innerHeight;
  if (!Number.isFinite(sx) || !Number.isFinite(sy) || !Number.isFinite(w) || !Number.isFinite(h)) {
    state.camera.zoom = zoom;
    return;
  }
  const hold = screenToWorld(sx, sy, state.camera, w, h);
  state.camera.zoom = zoom;
  const now = screenToWorld(sx, sy, state.camera, w, h);
  if (Number.isFinite(hold.lon) && Number.isFinite(now.lon)) {
    state.camera.lon += hold.lon - now.lon;
    state.camera.lat += hold.lat - now.lat;
  }
}

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(innerWidth * dpr);
  canvas.height = Math.floor(innerHeight * dpr);
  canvas.style.width = innerWidth + "px";
  canvas.style.height = innerHeight + "px";
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // Setting canvas.width resets every context property, font included.
  labelFontSize = 0;
  renderScale = dpr;
  paintGpuLabel();
  requestDraw();
}

function drawPrecip(w, h) {
  if (!shouldDrawPrecip(state.weather)) return;
  const t = precipIntensity(state.weather);
  if (!(t > 0)) return;
  const night = (paint || refreshPaint()).night;
  ctx.save();
  ctx.globalAlpha = 0.08 + t * 0.18;
  ctx.fillStyle = night ? "#6b8cac" : "#6a8eae";
  ctx.fillRect(0, 0, w, h);
  ctx.globalAlpha = 0.22 + t * 0.35;
  ctx.strokeStyle = night ? "#9bb4c8" : "#4d6f88";
  ctx.lineWidth = 1;
  const step = Math.max(18, Math.round(36 - t * 14));
  const len = 7 + t * 10;
  for (let x = 8; x < w; x += step) {
    for (let y = (x % (step * 2)) - 12; y < h; y += step) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 2, y + len);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawHorizon(w, h) {
  const pitch = state.camera.pitch || 0;
  if (pitch <= 0) return;
  const y = horizonY(h, pitch);
  const theme = paint || refreshPaint();
  const sky = ctx.createLinearGradient(0, 0, 0, y);
  if (theme.night) {
    sky.addColorStop(0, "#070b12");
    sky.addColorStop(1, "#141c28");
  } else {
    sky.addColorStop(0, "#8eb8d8");
    // Was a getComputedStyle() per frame while pitched — a full style recalc for a token
    // refreshPaint() had already read.
    sky.addColorStop(1, theme.stage);
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, Math.max(1, y + 1));
}

let showBusStops = false;
let showLocalRoutes = false;
let showMetroStops = true;
let heldLabels = new Set();
const labelQueue = [];
let labelBoxes = [];

function queueLabel(id, text, x, y, size, pri) {
  if (!id || !text) return;
  labelQueue.push({ id, text, x, y, size, pri });
}

let labelFontSize = 0;
const labelWidths = new Map();

function setLabelFont(size) {
  if (labelFontSize === size) return;
  labelFontSize = size;
  ctx.font = `${size}px "Rive Text", sans-serif`;
}

// Real metrics instead of text.length * size * 0.52. The estimate drifted on accented
// French stop names, which read as either overlapping labels or labels suppressed for no
// visible reason. The label set is stable between frames, so this amortises to a Map hit.
function labelWidth(text, size) {
  const key = size + "|" + text;
  let w = labelWidths.get(key);
  if (w === undefined) {
    setLabelFont(size);
    w = ctx.measureText(text).width;
    if (labelWidths.size > 4000) labelWidths.clear();
    labelWidths.set(key, w);
  }
  return w;
}

if (document.fonts && document.fonts.ready) {
  document.fonts.ready
    .then(() => {
      // Metrics measured before "Rive Text" loaded were the fallback's.
      labelWidths.clear();
      labelFontSize = 0;
      requestDraw();
    })
    .catch(() => {});
}

function flushLabels(ink, zoom) {
  const held = heldLabels;
  labelQueue.sort((a, b) => {
    const ha = held.has(a.id) ? 1 : 0;
    const hb = held.has(b.id) ? 1 : 0;
    if (ha !== hb) return hb - ha;
    if (a.pri !== b.pri) return b.pri - a.pri;
    // Plain compare: ids are machine strings, and localeCompare went through Intl
    // collation on every label on every frame.
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
  labelBoxes = [];
  const next = new Set();
  const cap = zoom < 12.6 ? 8 : zoom < 13.4 ? 18 : 56;
  ctx.fillStyle = ink;
  // The page's own colour around each name, so that a line behind it does not strike it through.
  ctx.strokeStyle = (paint || refreshPaint()).stage;
  ctx.lineWidth = 3;
  ctx.lineJoin = "round";
  ctx.globalAlpha = 0.92;
  for (const c of labelQueue) {
    if (next.size >= cap && !held.has(c.id) && c.pri < 80) continue;
    const tw = labelWidth(c.text, c.size);
    const th = c.size + 4;
    let hit = false;
    for (const box of labelBoxes) {
      if (c.x < box.x + box.w && c.x + tw > box.x && c.y - th < box.y + box.h && c.y > box.y) {
        hit = true;
        break;
      }
    }
    if (hit) continue;
    setLabelFont(c.size);
    ctx.strokeText(c.text, c.x, c.y);
    ctx.fillText(c.text, c.x, c.y);
    labelBoxes.push({ x: c.x, y: c.y - th, w: tw, h: th });
    next.add(c.id);
  }
  heldLabels = next;
  labelQueue.length = 0;
  ctx.globalAlpha = 1;
}

let selStop = null;
let selRoutes = null;
let selSet = new Set();

/** The selected stop's route ids. Rebuilt only when the stop or its routes array changes. */
function selectedRouteSet() {
  // The line the rider chose, or else those of the stop they are looking at.
  const stop = state.routeId || state.stop || null;
  const routes = state.routeId ? state.atlas.routes : (stop && stop.routes) || null;
  if (stop !== selStop || routes !== selRoutes) {
    selStop = stop;
    selRoutes = routes;
    selSet = new Set(state.routeId ? routes.map((route) => route.id).filter(onChosenLine) : routes || []);
  }
  return selSet;
}

// Visible lon/lat box, padded. Only used unpitched: with pitch the top of the viewport
// approaches the horizon and the inverse projection is unbounded there.
function viewBounds(w, h) {
  const cam = state.camera;
  if ((cam.pitch || 0) > 0.15) return null;
  const a = screenToWorld(0, 0, cam, w, h);
  const b = screenToWorld(w, h, cam, w, h);
  if (!Number.isFinite(a.lon) || !Number.isFinite(a.lat) || !Number.isFinite(b.lon) || !Number.isFinite(b.lat)) return null;
  const minLon = Math.min(a.lon, b.lon);
  const maxLon = Math.max(a.lon, b.lon);
  const minLat = Math.min(a.lat, b.lat);
  const maxLat = Math.max(a.lat, b.lat);
  const padLon = (maxLon - minLon) * 0.2 + 0.003;
  const padLat = (maxLat - minLat) * 0.2 + 0.003;
  return [minLon - padLon, minLat - padLat, maxLon + padLon, maxLat + padLat];
}

function draw() {
  const w = innerWidth;
  const h = innerHeight;
  const cam = state.camera;
  const theme = paint || refreshPaint();
  const stage = theme.stage;
  const ink = theme.ink;
  const gold = theme.gold;
  const sodium = theme.sodium;
  const terra = theme.terra;
  ctx.fillStyle = stage;
  ctx.fillRect(0, 0, w, h);
  if (!mapBusy) drawHorizon(w, h);
  drawPrecip(w, h);
  labelQueue.length = 0;
  if (!state.atlas) return;
  const selected = selectedRouteSet();
  const pitch = cam.pitch || 0;
  const zoom = cam.zoom;
  const view = viewBounds(w, h);
  const detours = liveDetours();
  const trip = currentTrip();
  if (zoom >= 13.05) showLocalRoutes = true;
  else if (zoom < 12.8) showLocalRoutes = false;
  if (zoom >= 13.15 || !state.sheetOpen) showBusStops = true;
  else if (zoom < 12.85 && state.sheetOpen) showBusStops = false;
  if (zoom >= 12.65 || !state.sheetOpen) showMetroStops = true;
  else if (zoom < 12.35 && state.sheetOpen) showMetroStops = false;
  const drawRouteSet = (onlyMetro, underground) => {
    for (const route of state.atlas.routes) {
      const metro = route.isMetro !== undefined ? route.isMetro : route.type === 1;
      const rail = route.isRail !== undefined ? route.isRail : route.type === 2;
      if (onlyMetro && !metro && !rail) continue;
      if (!onlyMetro && (metro || rail) && pitch > 0.15) continue;
      const trunk = route.isTrunk !== undefined ? route.isTrunk : /^80/.test(route.shortName || "");
      const frequent = metro || rail || trunk;
      if (!frequent && (mapBusy || !showLocalRoutes) && !selected.has(route.id)) continue;
      ctx.strokeStyle = underground ? theme.tunnel : lineStrokeColor(route);
      ctx.globalAlpha = underground
        ? 0.55
        : trip || (selected.size && !selected.has(route.id))
          ? 0.12 // a trip on show has the map to itself
          : frequent
            ? 0.9
            : 0.35;
      ctx.lineWidth = metro || rail ? (underground ? 3.4 : 4.4) : trunk ? 2.8 : 1.4;
      ctx.setLineDash(underground ? [5, 6] : []);
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      const alt = underground ? METRO_DEPTH_M : 0;
      // Hoisted out of the direction loop: it only depends on route.id, and was running
      // per direction per pass per frame.
      const detour = detours.length ? detours.find((d) => !d.routeId || d.routeId === route.id) : null;
      const shape = (detour && detour.shape) || (state.shapePatches && state.shapePatches[route.id]);
      for (const dir of route.dirs) {
        const line = routeGeometry(dir.line, shape);
        if (line.length < 2) continue;
        if (view) {
          const bb = lineBounds(line, shape ? null : dir);
          if (bb[0] > view[2] || bb[2] < view[0] || bb[1] > view[3] || bb[3] < view[1]) continue;
        }
        ctx.beginPath();
        let lastX = 0;
        let lastY = 0;
        let started = false;
        const last = line.length - 1;
        for (let i = 0; i <= last; i++) {
          const p = line[i];
          const [x, y] = worldToScreen(p[0], p[1], cam, w, h, alt);
          if (!started) {
            ctx.moveTo(x, y);
            lastX = x;
            lastY = y;
            started = true;
            continue;
          }
          // Drop points that land within ~1.2px of the last one emitted; always keep the
          // endpoint so no line is truncated.
          if (i < last) {
            const dx = x - lastX;
            const dy = y - lastY;
            if (dx * dx + dy * dy < 1.44) continue;
          }
          ctx.lineTo(x, y);
          lastX = x;
          lastY = y;
        }
        if (started) ctx.stroke();
      }
      ctx.setLineDash([]);
    }
  };
  if (!mapBusy && pitch > 0.15) drawRouteSet(true, true);
  drawAccessWays(w, h);
  // Under a whole trip they are only specks.
  if (!trip || showLocalRoutes || isMotionView()) drawBuildings(w, h);
  drawRouteSet(false, false);
  if (trip) {
    for (const leg of trip.legs || []) {
      const coords = Array.isArray(leg.line) && leg.line.length >= 2
        ? leg.line
        : leg.from && leg.to
          ? [[leg.from.lon, leg.from.lat], [leg.to.lon, leg.to.lat]]
          : [];
      if (coords.length < 2) continue;
      const tunnel = pitch > 0.15 && leg.kind === "transit" && leg.type === 1;
      ctx.beginPath();
      coords.forEach(([lon, lat], i) => {
        const [x, y] = worldToScreen(lon, lat, state.camera, w, h, tunnel ? METRO_DEPTH_M : 0);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      const stroke = tripStrokeStyle(leg);
      // Agencies pick a line's colour for paper. An edge in the ink of the page keeps a dark one
      // in sight by night and a pale one by day.
      ctx.globalAlpha = 1;
      ctx.strokeStyle = leg.kind === "transit" ? theme.ink : stage;
      ctx.lineWidth = stroke.width + 3;
      ctx.stroke();
      ctx.setLineDash(stroke.dash);
      ctx.strokeStyle = leg.kind === "transit" ? stroke.color : theme.soft;
      ctx.lineWidth = stroke.width;
      ctx.globalAlpha = 0.95;
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // A start the phone gave, or the rider chose, has its own mark further down.
    const start = trip.legs[0]?.from;
    if (start && state.here?.source !== "gps" && state.here?.source !== "manual") {
      const [sx, sy] = worldToScreen(start.lon, start.lat, cam, w, h);
      ctx.globalAlpha = 1;
      ctx.fillStyle = stage;
      ctx.strokeStyle = sodium;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(sx, sy, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      queueLabel("trip:start", atlasText("Départ", "Start"), sx + 11, sy + 4, 12, 118); // where the bus stops is worth more than this word
    }
  }
  const dest = state.dest;
  if (dest && Number.isFinite(dest.lon)) {
    const [dx, dy] = worldToScreen(dest.lon, dest.lat, cam, w, h);
    ctx.globalAlpha = 1;
    ctx.fillStyle = gold;
    ctx.strokeStyle = stage;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(dx, dy, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = stage;
    ctx.beginPath();
    ctx.arc(dx, dy, 3, 0, Math.PI * 2);
    ctx.fill();
    queueLabel("trip:end", dest.name, dx + 13, dy + 4, 12, 120);
  }
  ctx.globalAlpha = 1;
  // Live skittles. The selected line's vehicles stay solid and a touch larger; the rest
  // dim, matching how off-route strokes are dimmed above.
  const focus = state.routeId ? new Set(vehiclesOnRoute(state.vehicles, state.routeId)) : null;
  for (const veh of mapBusy ? [] : state.vehicles || []) {
    const [vx, vy] = worldToScreen(veh.lon, veh.lat, cam, w, h);
    if (vx < -8 || vy < -8 || vx > w + 8 || vy > h + 8) continue;
    const hot = !focus || focus.has(veh);
    ctx.globalAlpha = hot ? 1 : 0.32;
    // --terra, not a literal: night lifts it to #A78BFA for contrast on #0d1219.
    ctx.fillStyle = terra;
    ctx.beginPath();
    ctx.arc(vx, vy, hot ? 5.6 : 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = theme.dot;
    ctx.beginPath();
    ctx.arc(vx, vy, 2.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (!mapBusy) {
    for (const poi of state.pois) {
      if (dest?.id === `poi:${poi.id}`) continue; // it has the destination's mark
      const [px, py] = worldToScreen(poi.lon, poi.lat, cam, w, h);
      if (px < -12 || py < -12 || px > w + 12 || py > h + 12) continue;
      ctx.fillStyle = state.theme === "night" ? "#c9b27a" : "#8a6a2f";
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(px, py, 3.2, 0, Math.PI * 2);
      ctx.fill();
      if (zoom >= 12.3 || heldLabels.has("poi:" + poi.name)) {
        queueLabel("poi:" + poi.name, poi.name, px + 6, py + 3, 11, 20);
      }
    }
  }
  ctx.globalAlpha = 1;
  if (state.here && (state.here.source === "gps" || state.here.source === "manual")) {
    const [hx, hy] = worldToScreen(state.here.lon, state.here.lat, cam, w, h);
    if (state.here.source === "gps") {
      ctx.fillStyle = sodium;
      ctx.beginPath();
      ctx.arc(hx, hy, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = theme.dot;
      ctx.lineWidth = 2;
      ctx.stroke();
    } else {
      ctx.strokeStyle = sodium;
      ctx.lineWidth = 3;
      ctx.strokeRect(hx - 6, hy - 6, 12, 12);
    }
    if (state.here.source === "gps" && state.heading && Number.isFinite(state.heading.degrees)) {
      const rad = ((state.heading.degrees - 90) * Math.PI) / 180;
      ctx.beginPath();
      ctx.moveTo(hx + Math.cos(rad) * 14, hy + Math.sin(rad) * 14);
      ctx.lineTo(hx + Math.cos(rad + 2.6) * 6, hy + Math.sin(rad + 2.6) * 6);
      ctx.lineTo(hx + Math.cos(rad - 2.6) * 6, hy + Math.sin(rad - 2.6) * 6);
      ctx.closePath();
      ctx.fill();
    }
  }
  if (state.selectingOrigin) {
    ctx.strokeStyle = sodium;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 12, 0, Math.PI * 2);
    ctx.moveTo(w / 2 - 20, h / 2); ctx.lineTo(w / 2 + 20, h / 2);
    ctx.moveTo(w / 2, h / 2 - 20); ctx.lineTo(w / 2, h / 2 + 20);
    ctx.stroke();
  }
  if (state.fusedVehicle && Number.isFinite(state.fusedVehicle.lon)) {
    const [fx, fy] = worldToScreen(state.fusedVehicle.lon, state.fusedVehicle.lat, cam, w, h);
    ctx.fillStyle = terra;
    ctx.beginPath();
    ctx.arc(fx, fy, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  const rides = trip ? tripRides(trip) : [];
  const onTrip = new Set(rides.flatMap((ride) => ride.stopIds || []));
  // Where to board and where to get off, in sight from however far away.
  const ends = new Set(rides.flatMap((ride) => [ride.stopIds?.[0], ride.stopIds?.at(-1)]));
  if (showMetroStops || ends.size) {
    for (const stop of liveStops()) {
      if (stop.kind === 2) continue;
      if (!stop.temporary && !stopHasService(stop)) continue;
      const end = ends.has(stop.id);
      if (!end && (!showMetroStops || (stop.kind !== 1 && !showBusStops && !stop.temporary))) continue;
      const picked = state.stop && state.stop.id === stop.id;
      const metro = stop.kind === 1;
      const temp = Boolean(stop.temporary);
      if (mapBusy && !picked && !metro && !temp && !end) continue;
      const aside = trip && !state.selectingOrigin && !picked && !temp && !onTrip.has(stop.id);
      const alt = temp ? 10 : 0;
      const [x, y] = worldToScreen(stop.lon, stop.lat, cam, w, h, alt);
      if (x < -10 || y < -10 || x > w + 10 || y > h + 10) continue;
      const r = temp ? 7 : picked ? 6.2 : metro ? 5.2 : end ? 5 : 3.8;
      if (metro && pitch > 0.15 && !mapBusy && !aside) {
        const [ux, uy] = worldToScreen(stop.lon, stop.lat, cam, w, h, METRO_DEPTH_M);
        ctx.globalAlpha = 0.55;
        ctx.strokeStyle = theme.tunnelHi;
        ctx.lineWidth = 1.2;
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(ux, uy);
        ctx.stroke();
        ctx.globalAlpha = 0.9;
        ctx.beginPath();
        ctx.arc(ux, uy, r * 0.85, 0, Math.PI * 2);
        ctx.fillStyle = theme.metro;
        ctx.fill();
        ctx.strokeStyle = theme.metroEdge;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
      ctx.globalAlpha = aside ? 0.2 : 1;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = temp || picked ? gold : metro ? theme.metro : theme.dot;
      ctx.fill();
      ctx.lineWidth = temp ? 2.4 : metro ? 2 : 1.5;
      ctx.strokeStyle = metro && !temp && !picked ? theme.metroEdge : theme.dotEdge;
      ctx.stroke();
      const wantLabel =
        picked ||
        temp ||
        end ||
        (!mapBusy && !aside &&
          (metro || heldLabels.has(stop.id) || (!state.sheetOpen && zoom >= 13) || zoom >= 14.4));
      if (wantLabel) {
        const label = temp ? `${stop.name} · ${atlasText("temporaire", "temporary")}` : stop.name;
        queueLabel(stop.id, label, x + r + 3, y + 3, temp || metro || end ? 11 : 10, end ? 119 : temp ? 110 : picked ? 100 : metro ? 70 : 40);
      }
    }
  }
  flushLabels(ink, zoom);
}

let buildingTimer = 0;
/**
 * Buildings and footways come from public servers with many others to answer.
 * They are asked each question once, only the latest one, and after they have
 * all refused, nothing for a minute.
 */
const OVERPASS_REST_MS = 60_000;
let overpassRest = 0;

function overpassAsker(maxBytes, parse) {
  let asked = "";
  let running = null;
  return {
    forget: () => (asked = ""),
    /** The answer, or null when there is none, or not any more. */
    async ask(key, query) {
      if (!query || key === asked || Date.now() < overpassRest) return null;
      running?.abort();
      const { signal } = (running = new AbortController());
      asked = key;
      for (const url of BUILDING_ENDPOINTS) {
        try {
          const res = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
            body: overpassPostBody(query),
            signal,
            redirect: "error",
          });
          const raw = res.ok ? await readJsonResponseLimited(res, maxBytes) : null;
          if (signal.aborted) return null;
          // A query that ran out of time comes back as a success with a remark.
          if (raw && !raw.remark) return parse(raw);
        } catch {
          if (signal.aborted) return null;
        }
      }
      asked = "";
      overpassRest = Date.now() + OVERPASS_REST_MS;
      return null;
    },
  };
}

const buildingsAsker = overpassAsker(6 * 1024 * 1024, (raw) => parseOverpassBuildings(raw, MOTION_BUILDING_CAP));
const waysAsker = overpassAsker(2 * 1024 * 1024, (raw) => parseOverpassWays(raw, 64));

function isMotionView() {
  return (state.here && state.here.source === "gps") || (state.camera.pitch || 0) > 0.2;
}

function motionCenter() {
  if (state.here && Number.isFinite(state.here.lat) && Number.isFinite(state.here.lon)) return state.here;
  return { lon: state.camera.lon, lat: state.camera.lat };
}

function viewBbox() {
  return motionViewBbox(motionCenter(), state.weather);
}

function buildingQueryAllowed() {
  return motionBuildingQueryAllowed(state.here, state.camera);
}

function scheduleBuildings() {
  clearTimeout(buildingTimer);
  buildingTimer = setTimeout(() => {
    loadBuildings();
    loadAccessWays();
  }, 280);
}

let weatherTimer = 0;
let weatherKey = "";
function scheduleWeather() {
  clearTimeout(weatherTimer);
  weatherTimer = setTimeout(loadWeather, 400);
}

async function loadWeather() {
  const c = motionCenter();
  if (!Number.isFinite(c.lat) || !Number.isFinite(c.lon)) return;
  const qlat = Math.round(c.lat * 50) / 50;
  const qlon = Math.round(c.lon * 50) / 50;
  const key = `${qlat},${qlon}`;
  if (key === weatherKey && state.weather) return;
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${qlat}&longitude=${qlon}&current=temperature_2m,precipitation,rain,snowfall,weather_code,wind_speed_10m,wind_direction_10m,visibility,uv_index&hourly=visibility,weather_code,precipitation,uv_index&forecast_hours=6&timezone=America%2FMontreal`;
  const air = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${qlat}&longitude=${qlon}&current=european_aqi`;
  try {
    const [res, airRes] = await Promise.all([
      fetch(url, { redirect: "error" }),
      fetch(air, { redirect: "error" }).catch(() => null),
    ]);
    if (!res.ok) return;
    const parsed = weatherFromOpenMeteo(await readJsonResponseLimited(res, 256 * 1024));
    if (!parsed) return;
    if (airRes && airRes.ok) {
      try {
        const aq = await readJsonResponseLimited(airRes, 64 * 1024);
        const aqi = aq && aq.current && aq.current.european_aqi;
        if (aqi != null) parsed.european_aqi = aqi;
      } catch {
        /* AQI optional */
      }
    }
    state.weather = parsed;
    weatherKey = key;
    paintWx();
    scheduleBuildings();
    requestDraw();
  } catch {
    /* keep last weather or default vis */
  }
}

function paintWx() {
  const el = document.getElementById("wx");
  if (!el) return;
  const shown = shownConditions(state.weather);
  const line = atlasText(true, false) ? formatShownLine(shown) : [
    shown.precip ? `rain ${shown.precip}` : "",
    shown.road ? `${shown.road === "glissante" ? "slippery" : "wet"} roads` : "",
    shown.wind ? `wind ${shown.wind}` : "",
    shown.uv ? `UV ${shown.uv}` : "",
    shown.aqi ? `AQI ${shown.aqi}` : "",
  ].filter(Boolean).join("  ·  ");
  if (!line) {
    el.hidden = true;
    el.textContent = "";
    return;
  }
  el.hidden = false;
  el.textContent = line;
}

async function loadBuildings() {
  if (!buildingQueryAllowed()) return;
  if (!isMotionView() && state.camera.zoom < BUILDING_ZOOM - 0.85) {
    if (state.buildings.length) {
      state.buildings = [];
      buildingsAsker.forget();
      requestDraw();
    }
    return;
  }
  if (!isMotionView() && state.camera.zoom < BUILDING_ZOOM) return;
  const pack = viewBbox();
  if (!pack) return;
  const center = motionCenter();
  const key = [
    center.lat,
    center.lon,
    Math.round(pack.extents.loadM),
    Math.round(pack.extents.continueM),
  ]
    .map((n) => Number(n).toFixed(3))
    .join(",");
  const found = await buildingsAsker.ask(key, overpassMotionQuery(center, pack.extents.loadM, pack.extents.continueM));
  if (!found) return;
  state.buildings = found.sort((a, b) => b.ring[0][1] - a.ring[0][1]);
  requestDraw();
}

async function loadAccessWays() {
  const c = motionCenter();
  if (!Number.isFinite(c.lat) || !Number.isFinite(c.lon)) return;
  const found = await waysAsker.ask(`${c.lat.toFixed(3)},${c.lon.toFixed(3)}`, overpassAccessQuery(c, 700, 64));
  if (!found) return;
  state.ways = found;
  requestDraw();
}

function drawAccessWays(w, h) {
  if (!state.ways || !state.ways.length || state.camera.zoom < 13.2) return;
  const theme = paint || refreshPaint();
  for (const way of state.ways) {
    if (!way.line || way.line.length < 2) continue;
    ctx.globalAlpha = theme.night ? 0.28 : 0.22;
    // #0e7490 was day --sodium spelled out; #8b949e was day --tunnel-hi.
    ctx.strokeStyle = way.kind === "cycle" ? theme.sodium : way.kind === "foot" ? "#6f675c" : theme.tunnelHi;
    ctx.lineWidth = way.kind === "road" ? 1.5 : 1.1;
    ctx.beginPath();
    way.line.forEach(([lon, lat], i) => {
      const [x, y] = worldToScreen(lon, lat, state.camera, w, h, 0);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

const gpuLightState = { inflight: false, key: "", shades: null };

function observerForLight() {
  const here = state.here;
  if (here && Number.isFinite(here.lat) && Number.isFinite(here.lon)) return here;
  return { lon: state.camera.lon, lat: state.camera.lat };
}

function mapLightNow() {
  const here = observerForLight();
  const body = observerLight(here.lat, here.lon, new Date());
  if (!body) return { body: null, light: null };
  const heading = state.heading && Number.isFinite(state.heading.degrees) ? state.heading.degrees : null;
  return { body, light: lightVectorForMap(body.azimuth, body.altitude, heading) };
}

function drawBuildings(w, h) {
  if (!state.buildings.length) return;
  if (!isMotionView() && state.camera.zoom < BUILDING_ZOOM - 0.85) return;
  const night = (paint || refreshPaint()).night;
  const wall = night ? "#2a3642" : "#b4a99a";
  const wallDark = night ? "#1c2530" : "#8f867a";
  const roof = night ? "#3a4754" : "#efe6d6";
  const edge = night ? "#121820" : "#6f675c";
  const { body, light } = mapLightNow();
  const jobs = [];
  const normals = [];
  for (const b of state.buildings) {
    const ground = b.ring.map(([lon, lat]) => worldToScreen(lon, lat, state.camera, w, h, 0));
    const top = b.ring.map(([lon, lat]) => worldToScreen(lon, lat, state.camera, w, h, b.heightM));
    let sx = 0;
    let sy = 0;
    let n = 0;
    for (const p of ground) {
      if (Number.isFinite(p[0]) && Number.isFinite(p[1])) {
        sx += p[0];
        sy += p[1];
        n += 1;
      }
    }
    const cx = n ? sx / n : 0;
    const cy = n ? sy / n : 0;
    const wallNormals = [];
    for (let i = 0; i < ground.length - 1; i++) {
      wallNormals.push(wallOutwardNormal(ground[i], ground[i + 1], cx, cy));
    }
    jobs.push({ ground, top, wallNormals });
    for (const normal of wallNormals) normals.push(normal || { x: 0, y: 0, z: 0 });
  }
  const shades = light ? shadeMany(light, normals) : normals.map(() => SHADE_AMBIENT);
  const cam = state.camera;
  const first = state.buildings[0] && state.buildings[0].ring && state.buildings[0].ring[0];
  const last = state.buildings[state.buildings.length - 1];
  const geom = `${state.buildings.length}:${first ? first[0] : 0}:${first ? first[1] : 0}:${last ? last.heightM : 0}:${normals.length}`;
  const lightPart = light && body
    ? `${body.source}:${light.x.toFixed(3)}:${light.y.toFixed(3)}:${light.z.toFixed(3)}`
    : "none";
  const key = `${lightPart}:${cam.lon}:${cam.lat}:${cam.zoom}:${cam.pitch || 0}:${w}x${h}:${geom}`;
  const gpu = globalThis.navigator && globalThis.navigator.gpu;
  const canGpu = metalShadeAvailable() || (gpu && typeof gpu.requestAdapter === "function");
  if (canGpu && light && normals.length && !gpuLightState.inflight && gpuLightState.key !== key) {
    gpuLightState.inflight = true;
    const want = key;
    computeWallShades(gpu, normals, light)
      .then((row) => {
        gpuLightState.inflight = false;
        if (!row || !row.shades || row.shades.length !== normals.length) return;
        gpuLightState.shades = row.shades;
        gpuLightState.key = want;
      })
      .catch(() => {
        gpuLightState.inflight = false;
      });
  }
  ctx.lineWidth = 0.6;
  ctx.strokeStyle = edge;
  let si = 0;
  const roofShade = light ? shadeFactor(light, { x: 0, y: 0, z: 1 }) : SHADE_AMBIENT;
  for (const job of jobs) {
    for (let i = 0; i < job.ground.length - 1; i++) {
      ctx.fillStyle = mixHex(wallDark, wall, shades[si++] ?? 0.4);
      ctx.beginPath();
      ctx.moveTo(job.ground[i][0], job.ground[i][1]);
      ctx.lineTo(job.ground[i + 1][0], job.ground[i + 1][1]);
      ctx.lineTo(job.top[i + 1][0], job.top[i + 1][1]);
      ctx.lineTo(job.top[i][0], job.top[i][1]);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = mixHex(wallDark, roof, Math.max(roofShade, 0.32));
    ctx.beginPath();
    job.top.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

let gpuLabel = "";
let renderScale = 1;

/** DPR is capped at 2 in resize(); surface the effective scale so a soft map is diagnosable. */
function paintGpuLabel() {
  const el = document.getElementById("gpu");
  if (!el || !gpuLabel) return;
  const scale = Math.round(renderScale * 10) / 10;
  el.textContent = scale > 1 ? `${gpuLabel} · ${scale}×` : gpuLabel;
}

async function tryWebGPU() {
  const gpu = globalThis.navigator && globalThis.navigator.gpu;
  gpuLabel = await probeGpuLabel(gpu);
  paintGpuLabel();
  await acquireGpuDevice(gpu);
  try {
    await computeWallShades(gpu, [{ x: 1, y: 0, z: 0 }], { x: 1, y: 0, z: 0 });
  } catch {
    /* degrade */
  }
}

let drag = null;
const pointers = new Map();
let gestureZoom0 = 0;

function pointerSpan() {
  const pts = [...pointers.values()];
  if (pts.length < 2) return null;
  return {
    dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1,
    x: (pts[0].x + pts[1].x) / 2,
    y: (pts[0].y + pts[1].y) / 2,
  };
}

canvas.addEventListener("pointerdown", (e) => {
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch {
    /* iOS */
  }
  if (pointers.size >= 2) {
    beginGesture();
    const span = pointerSpan();
    drag = {
      mode: "pinch",
      dist: span ? span.dist : 1,
      x: span ? span.x : e.clientX,
      y: span ? span.y : e.clientY,
      zoom: state.camera.zoom,
      pitch: state.camera.pitch || 0,
      moved: 0,
    };
    return;
  }
  drag = {
    mode: e.shiftKey || e.altKey ? "tilt" : "pan",
    x: e.clientX,
    y: e.clientY,
    lon: state.camera.lon,
    lat: state.camera.lat,
    pitch: state.camera.pitch || 0,
    moved: 0,
  };
});
canvas.addEventListener("pointerup", (e) => {
  pointers.delete(e.pointerId);
  const tap = drag && drag.mode === "pan" && drag.moved < 8;
  const sx = e.clientX;
  const sy = e.clientY;
  if (pointers.size === 0) {
    endGesture();
    drag = null;
  } else if (pointers.size === 1) {
    const p = [...pointers.values()][0];
    drag = {
      mode: "pan",
      x: p.x,
      y: p.y,
      lon: state.camera.lon,
      lat: state.camera.lat,
      pitch: state.camera.pitch || 0,
      moved: 8,
    };
    endGesture();
  }
  if (tap) inspectMapPoint(sx, sy);
});
canvas.addEventListener("pointercancel", (e) => {
  pointers.delete(e.pointerId);
  if (pointers.size === 0) {
    if (drag && drag.mode === "pinch") endGesture();
    drag = null;
  }
});
canvas.addEventListener("pointermove", (e) => {
  if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (!drag) return;
  if (drag.mode === "pinch") {
    beginGesture();
    const span = pointerSpan();
    if (!span) return;
    const ratio = span.dist / Math.max(1, drag.dist);
    zoomAt(span.x, span.y, drag.zoom + Math.log2(ratio));
    if (Math.abs(span.y - drag.y) > 10 && Math.abs(Math.log(ratio)) < 0.04) {
      setPitch(drag.pitch - (span.y - drag.y) / 260);
    }
    drag.moved = 16;
    requestDraw();
    return;
  }
  if (drag.mode === "tilt") {
    beginGesture();
    const dy = e.clientY - drag.y;
    drag.moved = Math.max(drag.moved || 0, Math.abs(dy));
    setPitch(drag.pitch - dy / 260);
    requestDraw();
    return;
  }
  beginGesture();
  drag.moved = Math.max(drag.moved || 0, Math.hypot(e.clientX - drag.x, e.clientY - drag.y));
  const scale = 256 * 2 ** state.camera.zoom;
  const dx = (e.clientX - drag.x) / scale;
  const dy = (e.clientY - drag.y) / scale;
  state.camera.lon = drag.lon - dx * 360;
  const cy = project(drag.lon, drag.lat)[1];
  const ny = cy - dy;
  const n = Math.PI * (1 - 2 * ny);
  state.camera.lat = (Math.atan(Math.sinh(n)) * 180) / Math.PI;
  requestDraw();
});
canvas.addEventListener(
  "wheel",
  (e) => {
    e.preventDefault();
    if (safariPinch) return;
    beginGesture();
    if (e.shiftKey) {
      setPitch((state.camera.pitch || 0) - e.deltaY * 0.002);
      requestDraw();
    } else {
      const step = e.ctrlKey ? 0.01 : 0.004;
      zoomAt(e.clientX, e.clientY, state.camera.zoom - e.deltaY * step);
      requestDraw();
    }
    clearTimeout(wheelIdle);
    wheelIdle = setTimeout(endGesture, 140);
  },
  { passive: false },
);
canvas.addEventListener(
  "touchmove",
  (e) => {
    e.preventDefault();
  },
  { passive: false },
);

function onSafariGesture(e) {
  e.preventDefault();
  if (e.type === "gesturestart") {
    safariPinch = true;
    beginGesture();
    gestureZoom0 = state.camera.zoom;
    return;
  }
  if (e.type === "gesturechange") {
    safariPinch = true;
    beginGesture();
    const x = Number.isFinite(e.clientX) ? e.clientX : innerWidth / 2;
    const y = Number.isFinite(e.clientY) ? e.clientY : innerHeight / 2;
    zoomAt(x, y, gestureZoom0 + Math.log2(e.scale || 1));
    requestDraw();
    return;
  }
  safariPinch = false;
  endGesture();
}
for (const ev of ["gesturestart", "gesturechange", "gestureend"]) {
  canvas.addEventListener(ev, onSafariGesture, { passive: false });
}

fetchJsonLimited(new URL("l10n/rive.json", import.meta.url), {}, 512 * 1024)
  .then((tables) => {
    const wanted = [...(navigator.languages || []), navigator.language || "fr"];
    const loc = chooseAtlasLocale(wanted, Object.keys(tables));
    const t = atlasLocaleTable(tables, loc);
    state.locale = loc;
    state.messages = t;
    paintAtlasLabels(t);
    setSheetOpen(state.sheetOpen);
    applyTheme(state.theme);
    renderNearby();
    renderBikes();
    paintSources();
    document.documentElement.lang = loc;
    paintGeoAsk();
    const destTitle = document.getElementById("dest-title");
    const destLead = document.getElementById("dest-lead");
    const elseTitle = document.getElementById("else-title");
    const elseLead = document.getElementById("else-lead");
    const hereBtn = document.getElementById("here");
    if (destTitle && t.whereTo) destTitle.textContent = t.whereTo;
    if (destLead) destLead.textContent = t.destLead || destLead.textContent;
    if (elseTitle && t.elsewhere) elseTitle.textContent = t.elsewhere;
    if (elseLead && t.elsewhereLead) elseLead.textContent = t.elsewhereLead;
    if (hereBtn && t.myPosition) {
      hereBtn.setAttribute("aria-label", t.myPosition);
      hereBtn.title = t.myPosition;
    }
    document.getElementById("q").placeholder = t.placeholder;
  })
  .catch(() => {});

bindCityButtons();
const loadCityBtn = document.getElementById("load-city");
if (loadCityBtn) {
  loadCityBtn.onclick = () => {
    const city = loadCityBtn.dataset.city;
    if (city) switchCity(city);
  };
}
document.getElementById("here").onclick = locateFromButton;
document.getElementById("geo-locate").onclick = locateFromButton;
document.getElementById("geo-ask").onclick = () => {
  if (state.selectingOrigin) confirmMapOrigin();
  else locateFromButton();
};
document.getElementById("geo-manual").onclick = chooseMapOrigin;
document.getElementById("geo-cancel").onclick = () => {
  cancelLocation();
  state.geoError = null;
  paintGeoAsk();
};
document.getElementById("geo-map-cancel").onclick = () => {
  cancelLocation();
  state.selectingOrigin = false;
  paintGeoAsk();
  bumpSheet(!state.dest);
  if (currentTrip()) fitTrip(currentTrip()); // the map had gone looking for a start
  requestDraw();
};
const perms = document.getElementById("perms");
if (perms) perms.onclick = resetPermissions;
document.getElementById("pitch").onclick = () => {
  const on = (state.camera.pitch || 0) > 0.2;
  setPitch(on ? 0 : 0.72);
  if (!on && state.camera.zoom < 13.2) state.camera.zoom = 13.4;
  toolStatus(on ? atlasText("Vue à plat.", "Flat map view.") : atlasText("Vue 3D : hauteurs et souterrain.", "3D view: heights and underground routes."));
  scheduleBuildings();
  requestDraw();
};
document.getElementById("refresh").onclick = () => refreshFeeds(true);
document.getElementById("theme").onclick = () => {
  applyTheme(state.theme === "night" ? "day" : "night");
  try {
    localStorage.setItem(THEME_KEY, state.theme);
  } catch {
    /* a private window keeps nothing */
  }
  toolStatus(state.theme === "night" ? atlasText("Thème nuit.", "Night theme.") : atlasText("Thème jour.", "Day theme."));
};
document.getElementById("fold").onclick = () => {
  if (state.sheetOpen) minimizeSheet();
  else bumpSheet(false);
  tripFollowsSheet();
};
document.getElementById("board").onclick = (event) => {
  const act = event.target?.closest?.("[data-act]")?.dataset.act;
  if (act === "close") closeBoard();
  if (act === "go" && state.stop) pickDest(state.stop);
  if (act === "from" && state.stop) leaveFrom(state.stop);
};
document.getElementById("dest-clear").onclick = () => {
  clearField("dest");
  document.getElementById("dest").focus();
};
document.getElementById("q-clear").onclick = () => {
  clearField("q");
  document.getElementById("q").focus();
};
const grab = document.getElementById("grab");
let grabbedAt = 0;
let swiped = false;
grab.addEventListener("pointerdown", (event) => {
  grabbedAt = event.clientY;
  swiped = false;
  grab.setPointerCapture?.(event.pointerId);
});
grab.addEventListener("pointerup", (event) => {
  const pulled = event.clientY - grabbedAt;
  if (Math.abs(pulled) < 12) return; // a tap, which the click answers
  swiped = true;
  stepSheet(pulled < 0);
});
grab.onclick = () => {
  if (!swiped) stepSheet(!document.getElementById("sheet").classList.contains("tall"));
  swiped = false;
};
const sheetBody = document.getElementById("sheet-body");
if (sheetBody) {
  // Expanding on pointerdown can move a button before pointerup and swallow
  // the first click. Only text-entry focus needs the taller sheet.
  sheetBody.addEventListener("pointerdown", armSheetIdle);
  sheetBody.addEventListener("focusin", (event) => {
    if (event.target?.matches?.("input, textarea, select")) bumpSheet();
    else armSheetIdle();
  });
  sheetBody.addEventListener("scroll", armSheetIdle, { passive: true });
}
document.getElementById("dest").addEventListener("focus", () => {
  bumpSheet();
  if (state.destQuery) renderDestHits();
});
document.getElementById("q").addEventListener("focus", () => bumpSheet());
const atInput = document.getElementById("at");
if (atInput) {
  atInput.addEventListener("change", () => {
    readClockInput();
    repaintTimes();
  });
  atInput.addEventListener("blur", () => fillClockInput(true));
}
let searchTick = 0;
function scheduleSearch(render) {
  clearTimeout(searchTick);
  searchTick = setTimeout(() => {
    searchTick = 0;
    render();
  }, 90);
}

function bindSearchKeys(inputId, resultsId, render) {
  const input = document.getElementById(inputId);
  const results = document.getElementById(resultsId);
  if (!input || !results) return;
  const dismiss = () => {
    clearTimeout(searchTick);
    searchTick = 0;
    results.innerHTML = "";
  };
  input.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      dismiss();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      render();
      const buttons = results.querySelectorAll("button");
      const target = event.key === "ArrowDown" ? buttons[0] : buttons[buttons.length - 1];
      if (target) { event.preventDefault(); target.focus(); }
    }
  });
  results.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      dismiss();
      input.focus();
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const buttons = [...results.querySelectorAll("button")];
    const index = buttons.indexOf(document.activeElement);
    if (index < 0) return;
    event.preventDefault();
    if (event.key === "ArrowUp" && index === 0) input.focus();
    else buttons[Math.max(0, Math.min(buttons.length - 1, index + (event.key === "ArrowDown" ? 1 : -1)))].focus();
  });
}

bindSearchKeys("q", "hits", renderHits);
bindSearchKeys("dest", "dest-hits", renderDestHits);

document.getElementById("q").addEventListener("input", (e) => {
  state.query = e.target.value;
  scheduleSearch(renderHits);
  bumpSheet();
});
document.getElementById("q").addEventListener("keydown", (e) => {
  if (e.key !== "Enter" || !state.atlas) return;
  const hits = searchPlaces(state.atlas, state.query);
  const first = hits.find((hit) => hit.kind === "stop") || hits[0];
  if (first) selectSearchHit(first, false);
});
document.getElementById("dest").addEventListener("input", (e) => {
  state.destQuery = e.target.value;
  linked = nothingLinked();
  // Another word in the field is another question. The last answer goes with the last one.
  if (state.dest && state.destQuery !== state.dest.name) leaveDest();
  scheduleSearch(renderDestHits);
  bumpSheet();
});
document.getElementById("dest").addEventListener("keydown", (e) => {
  if (e.key !== "Enter" || !state.atlas || state.dest) return;
  const first = searchPlaces(state.atlas, state.destQuery, 1)[0];
  if (first) selectSearchHit(first, true);
});

function switchCity(city, visit) {
  if (typeof city !== "string" || city.length > 64 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(city)) return;
  cancelLocation();
  state.selectingOrigin = false;
  state.geoError = null;
  state.cityLocked = true;
  state.visitId = visit && typeof visit.id === "string" ? visit.id : "";
  paintCityButtons();
  paintGeoAsk();
  clearSelection();
  linked = nothingLinked(); // whatever a link asked for was in the place being left
  if (city === state.city && state.atlas) {
    if (coming?.city !== city) coming = null;
    state.wantedCity = city;
    const [lon, lat] = state.atlas.meta.center;
    applyVisit(visit || { lon, lat, zoom: state.atlas.meta.zoom });
    syncUrl();
    return;
  }
  setAddress({ city: state.visitId || city });
  loadCity(city).then((loaded) => {
    if (loaded === false) return;
    applyVisit(visit);
    openLinked();
  }).catch(showLoadError);
}

/**
 * A stop, a line or a destination belongs to one city, and does not follow the
 * rider into the next. A search does, when it is `typed` while that city loads.
 */
function clearSelection(typed = false) {
  const [query, destQuery] = typed ? [state.stop ? "" : state.query, state.dest ? "" : state.destQuery] : ["", ""];
  state.stop = null;
  state.from = null;
  document.getElementById("board").hidden = true;
  state.dest = null;
  state.trips = [];
  state.tripIndex = 0;
  state.navigating = false;
  state.routeId = null;
  watched = "";
  for (const [input, results, kept] of [["q", "hits", query], ["dest", "dest-hits", destQuery]]) {
    document.getElementById(input).value = kept || "";
    document.getElementById(results).innerHTML = "";
  }
  state.query = query || "";
  state.destQuery = destQuery || "";
  broadcastPulse(livePulseEnd());
  paintNav();
  for (const id of ["trips", "due"]) document.getElementById(id).hidden = true;
  document.getElementById("lines").innerHTML = "";
}

let resizeTick = 0;
window.addEventListener("resize", () => {
  if (resizeTick) return;
  resizeTick = requestAnimationFrame(() => {
    resizeTick = 0;
    resize();
  });
});
resize();
tryWebGPU();

const boot = new URLSearchParams(location.search);
const bootResolved = resolveCityRequest(boot.get("city") || "");
const bootCity =
  bootResolved.city.length <= 64 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(bootResolved.city) ? bootResolved.city : "quebec";
const bootVisit = bootResolved.visit;
linked = { city: bootResolved.city, from: boot.get("from"), stop: boot.get("stop"), to: boot.get("to") };
state.cityLocked = Boolean(boot.get("city"));
state.visitId = bootVisit ? bootVisit.id : "";
state.wantedCity = bootCity;
paintCityButtons();
bindCityButtons();
fillClockInput();
applyTheme();
listenHeading();
paintHeading();
paintHereButton();
paintGeoAsk(true);
loadCity(bootCity)
  .then((loaded) => {
    if (loaded === false) return;
    if (bootVisit) applyVisit(bootVisit);
    openLinked();
    paintGeoAsk();
  })
  .catch(showLoadError);
loadCityIndex();
/** Back, or Forward: the page becomes what that address says. */
function followAddress() {
  if (location.search === address) return; // a link within the page, such as the one on the logo
  address = location.search;
  const query = new URLSearchParams(location.search);
  const { city, visit } = resolveCityRequest(query.get("city") || bootCity);
  const [from, stop, to] = ["from", "stop", "to"].map((name) => query.get(name));
  goingBack = true;
  // What is on show goes, half-typed searches too, and comes back as the address has it.
  clearField("dest");
  if (state.stop && state.stop.id !== stop) closeBoard();
  const elsewhere = coming && coming.city !== city; // on its way, and no longer asked for
  if (elsewhere || city !== state.city || (visit?.id ?? "") !== state.visitId) switchCity(city, visit);
  state.from = to ? null : state.stop;
  startMoved();
  linked = { city, from, stop, to };
  if (city === state.city) openLinked();
  goingBack = false;
  if (city === state.city) syncUrl(); // where the rider is comes before a stop of that address
}
window.addEventListener("popstate", followAddress);
setInterval(followClock, 5000);
document.addEventListener("visibilitychange", followClock);
window.addEventListener("pageshow", followClock);
