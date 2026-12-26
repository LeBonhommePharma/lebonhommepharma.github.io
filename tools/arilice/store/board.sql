-- One board for everyone who plays. Comes after schema.sql and only adds to it: no existing row or table is touched, and the file may be applied again as it is.
-- The two main players keep their own rows. Anyone else is a visitor: a made-up name, points, and the moment up to which those points are paid for.
-- There is no other server, so the page and the phone are never believed: a phone says what total it has, this file decides how much of it to count.

-- every number that rules the board, in this one place; to change one, change it here and apply the file again
create or replace function game.rules(out rate numeric, out burst numeric, out crowd integer, out pace interval, out most integer) language sql stable set search_path = '' as $$ select
  400::numeric,            -- rate:  points a second that can be played, so also the fastest anyone's points can grow
  20000::numeric,          -- burst: points that may arrive at once, from a phone that was away
  50,                      -- crowd: new visitors let in at once
  interval '6 seconds',    -- pace:  after that, one new visitor each time this passes
  2000                     -- most:  visitors kept; there are 48 * 48 = 2304 names, so one is always free
$$;

create table if not exists game.visitors (
  key bytea primary key check (octet_length(key) = 32),                                       -- only the sha256 of the phone's random key
  a smallint not null check (a between 0 and 47), b smallint not null check (b between 0 and 47), unique (a, b),   -- the name: a place in each of two word lists that live in the page, so no text is ever stored or sent
  pts bigint not null check (pts >= 0),
  at timestamptz not null                                                                     -- the moment up to which the points are paid for, not when somebody played
) with (fillfactor = 70);                                                                     -- room for the next version of a row beside it: points change often, names and keys never
create table if not exists game.door (one boolean primary key default true check (one), at timestamptz not null default '-infinity');   -- the same meter for new visitors: each costs one pace
alter table game.visitors enable row level security; alter table game.door enable row level security;
insert into game.door default values on conflict do nothing;

-- Points are paid for with time. `at` moves on by what the granted points take to play and never past now, so asking more often, in parallel or for more earns nothing extra.
-- Whoever was away finds at most `burst` saved up; the rest of an honest total follows at `rate`, because the phone keeps asking with its whole total.
create or replace function game.pay(inout pts bigint, inout at timestamptz, asked bigint) language sql stable set search_path = '' as $$
  select pay.pts + m.more, s.since + make_interval(secs => m.more / r.rate) from game.rules() r,
    lateral (select greatest(pay.at, now() - make_interval(secs => r.burst / r.rate)) since) s,
    lateral (select greatest(least(pay.asked - pay.pts, floor(extract(epoch from now() - s.since) * r.rate)), 0)::bigint more) m
$$;

-- A new visitor. Lock order, everywhere: the door, then a visitor's row. Who holds a visitor's row never asks for the door, so nobody can wait in a circle. The door lets one in at a time,
-- which makes the count, the free name and the place given up all certain; known visitors never come here and never wait for it. A shut door is seen without any lock, so a flood does not queue.
-- What a flood can do: keep the door busy, so that other new visitors wait (their points stay on the phone and count later), and, once all places are taken (over three hours at this pace),
-- push out rows that hold no more than `burst`, one each `pace`. Who is pushed out comes back by the same door under another name. What it cannot do: slow or change a known visitor, or push out
-- anyone above `burst`, because a new visitor never brings more than that. The price: when every place is held by someone above `burst`, no new visitor gets in until rows are cleared by hand.
create or replace function game.enter(k bytea, asked bigint) returns void language plpgsql set search_path = '' as $$
declare r record; paid timestamptz; begin
  select * into r from game.rules();
  select greatest(d.at, now() - r.crowd * r.pace) + r.pace into paid from game.door d where greatest(d.at, now() - r.crowd * r.pace) + r.pace <= now() for update;
  if not found or exists (select from game.visitors v where v.key = k) then return; end if;          -- shut; or the same phone came in while this call stood at the door
  if (select count(*) from game.visitors) >= r.most then                                              -- full: the last on the board gives up the place, if not ahead (asked again once the row is locked: it may just have been paid)
    delete from game.visitors v where v.key = (select w.key from game.visitors w order by w.pts, w.at limit 1) and v.pts <= least(asked, r.burst);
    if not found then return; end if;                                                                 -- nobody to replace, and the door is not charged for it
  end if;
  insert into game.visitors (key, a, b, pts, at) select k, x, y, 0, now() - make_interval(secs => r.burst / r.rate) from generate_series(0, 47) x, generate_series(0, 47) y
    where not exists (select from game.visitors v where v.a = x and v.b = y) order by random() limit 1;   -- by chance, never from the key: keys can be tried at home until one gives a wanted name
  update game.door d set at = paid where d.one;                                                       -- the where is needed: the hosted API refuses an update without one
end $$;

create or replace function game.board() returns jsonb language sql stable set search_path = '' as
$$ select coalesce(jsonb_agg(jsonb_build_array(q.a, q.b, q.pts) order by q.pts desc, q.a, q.b), '[]') from (select v.a, v.b, v.pts from game.visitors v order by v.pts desc, v.a, v.b limit 100) q $$;

-- what the page may call: the same look as before and the board with it (arilice_keep answers with this look, so it needs no change)
create or replace function public.arilice_look() returns jsonb language sql stable security definer set search_path = '' as
$$ select jsonb_object_agg(name, doc) || jsonb_build_object('board', game.board()) from game.players $$;

-- `pts` is the phone's whole total, not what is new, so a call that is lost or sent twice changes nothing. Whatever cannot be right is not an error: it simply counts for nothing.
create or replace function public.arilice_visit(phone text, pts bigint) returns jsonb language plpgsql security definer set search_path = '' as $$
declare k bytea; asked bigint := greatest(arilice_visit.pts, 0); begin                                -- greatest passes over a null
  if phone ~ '^[a-f0-9]{32,64}$' then
    k := extensions.digest(phone, 'sha256');
    if not exists (select from game.visitors v where v.key = k) then perform game.enter(k, asked); end if;
    update game.visitors v set (pts, at) = (select p.pts, p.at from game.pay(v.pts, v.at, asked) p) where v.key = k and asked > v.pts;   -- one statement: of two calls at once the second reckons with what the first left
  end if;
  return public.arilice_look() || coalesce((select jsonb_build_object('you', jsonb_build_array(v.a, v.b, v.pts)) from game.visitors v where v.key = k), '{}');
end $$;

revoke all on game.visitors, game.door from public, anon, authenticated;
revoke all on all functions in schema game from public, anon, authenticated;
revoke all on function public.arilice_look(), public.arilice_visit(text, bigint) from public, authenticated;
grant execute on function public.arilice_look(), public.arilice_visit(text, bigint) to anon;
