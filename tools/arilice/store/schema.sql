-- The shared copy of Arilice, all of it, in one migration. It takes the place of the first version, which nobody ever used.
-- One row for each phone that plays, made by the phone's own random key: a made-up name, points, and, for whoever plays as Alice or Ariel, what hangs on her tree. No accounts, no words to type, no text anybody could write,
-- nothing about a person. Anyone may look. A call can only ever add to the row of the key it carries, and nothing is ever taken off a tree.
-- There is no other server, so the page and the phone are never believed: a phone says what it has, this file decides how much of it to count.

-- ---------- out with the first version, but only if it is as empty as it should be
do $$ declare n bigint := 0; begin
  if to_regclass('game.players') is not null then execute 'select count(*) from game.players p where p.doc <> ''{}''' into n; end if;
  if n > 0 then raise exception 'there is something on % of the shared trees: nothing is changed', n; end if;
end $$;
drop function if exists public.arilice_look();
drop function if exists public.arilice_join(text, text);
drop function if exists public.arilice_keep(text, text, jsonb);
drop schema if exists game cascade;

create schema game;
revoke all on schema game from public, anon, authenticated;

-- ---------- every number that rules it, in this one place
create function game.rules(out rate numeric, out burst numeric, out crowd integer, out pace interval, out most integer, out trees integer, out big integer, out stroke interval) language sql stable set search_path = '' as $$ select
  400::numeric,            -- rate:   points a second that can be played, so also the fastest anyone's points can grow, a girl's like anybody else's
  20000::numeric,          -- burst:  points that may arrive at once, from a phone that was away
  50,                      -- crowd:  new phones let in at once
  interval '6 seconds',    -- pace:   after that, one new phone each time this passes
  2000,                    -- most:   rows kept; there are 48 * 48 = 2304 names, so one is always free
  800,                     -- trees:  rows that may hold a tree
  200000,                  -- big:    characters a tree may take, about two thousand decorations
  interval '1 second'      -- stroke: what writing to a tree costs, out of the same time that pays for points
$$;

create table game.players (
  key bytea primary key check (octet_length(key) = 32),                                       -- only the sha256 of the phone's random key
  a smallint not null check (a between 0 and 47), b smallint not null check (b between 0 and 47), unique (a, b),   -- the name: a place in each of two word lists that live in the page, so no text is ever stored or sent
  girl text check (girl in ('alice', 'ariel')),                                               -- whom this phone plays as; nobody else ever sees it unless they ask for this very tree
  pts bigint not null check (pts >= 0),
  at timestamptz not null,                                                                    -- the moment up to which points and writing are paid for, not when somebody played
  doc jsonb check (doc is null or girl is not null)                                           -- the tree; a visitor has none
) with (fillfactor = 70);                                                                     -- room for the next version of a row beside it: points change often, names and keys never
create table game.door (one boolean primary key default true check (one), at timestamptz not null default '-infinity');   -- the same meter for new phones: each costs one pace
alter table game.players enable row level security; alter table game.door enable row level security;
insert into game.door default values;

-- ---------- what a tree may hold: only what is known, in the shape it must have. Whatever else is sent simply is not stored
create function game.num(v jsonb, lo numeric, hi numeric) returns numeric language sql immutable set search_path = '' as
$$ select case when jsonb_typeof(v) = 'number' then trim_scale(least(greatest(round((v #>> '{}')::numeric, 4), lo), hi)) end $$;
create function game.part(d jsonb, k text) returns jsonb language sql immutable set search_path = '' as
$$ select case when jsonb_typeof(d->k) = 'object' then d->k else '{}' end $$;
create function game.counts(d jsonb, k text, names text, hi numeric) returns jsonb language sql immutable set search_path = '' as
$$ select coalesce(jsonb_object_agg(e.k, game.num(v, 0, hi)), '{}') from jsonb_each(game.part(d, counts.k)) e(k, v) where e.k ~ names and jsonb_typeof(v) = 'number' $$;

create function game.clean(d jsonb) returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object(
    'orn', coalesce((select jsonb_object_agg(k, jsonb_strip_nulls(jsonb_build_object('i', game.num(v->'i', 0, 99), 'w', v->'w', 'x', game.num(v->'x', -2, 2), 'y', game.num(v->'y', -2, 2), 'g', coalesce(game.num(v->'g', 0, 5), 0), 's', case when v->'s' = '1' then 1 end, 't', coalesce(game.num(v->'t', 0, 9e12), 0),
        'of', case when v->>'of' ~ '^(alice|ariel|duo):[a-z]{2,10}!?$' then v->'of' end)))
      from jsonb_each(game.part(d, 'orn')) e(k, v)
      where k ~ '^[a-z0-9]{2,20}$' and v->>'w' in ('alice', 'ariel') and game.num(v->'i', 0, 99) is not null and game.num(v->'x', -2, 2) is not null and game.num(v->'y', -2, 2) is not null), '{}'),
    'lit', coalesce((select jsonb_object_agg(k, v) from jsonb_each(game.part(d, 'lit')) e(k, v) where k ~ '^(alice|ariel|duo):[a-z]{2,10}$' and jsonb_typeof(v) = 'string' and v #>> '{}' ~ '^[01]{1,255}$'), '{}'),
    'done', game.counts(d, 'done', '^(alice|ariel|duo):[a-z]{2,10}!?$', 1e6), 'best', game.counts(d, 'best', '^(alice|ariel|duo):[a-z]{2,10}!?$', 1e7), 'plays', game.counts(d, 'plays', '^(alice|ariel|duo)$', 1e6))
$$;

-- two copies become one: every decoration of either, where it was put last, at its richer grade; the higher of every count
create function game.higher(a jsonb, b jsonb) returns jsonb language sql immutable set search_path = '' as
$$ select coalesce(jsonb_object_agg(k, m), '{}') from (select k, max((v #>> '{}')::numeric) m from (select * from jsonb_each(coalesce(a, '{}')) union all select * from jsonb_each(coalesce(b, '{}'))) u(k, v) group by k) q $$;
create function game.both(a jsonb, b jsonb) returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object(
    'orn', (select coalesce(jsonb_object_agg(k, v || jsonb_build_object('g', g)), '{}') from (select distinct on (k) k, v, max((v->>'g')::numeric) over (partition by k) g from (select * from jsonb_each(coalesce(a->'orn', '{}')) union all select * from jsonb_each(coalesce(b->'orn', '{}'))) u(k, v) order by k, (v->>'t')::numeric desc, v::text) q),
    'lit', (select coalesce(jsonb_object_agg(k, bits), '{}') from (select k, (select string_agg(case when substr(p, i, 1) = '1' or substr(q, i, 1) = '1' then '1' else '0' end, '' order by i) from generate_series(1, greatest(length(p), length(q))) i) bits
        from (select k, min(v #>> '{}') p, max(v #>> '{}') q from (select * from jsonb_each(coalesce(a->'lit', '{}')) union all select * from jsonb_each(coalesce(b->'lit', '{}'))) u(k, v) group by k) z) y),
    'done', game.higher(a->'done', b->'done'), 'best', game.higher(a->'best', b->'best'), 'plays', game.higher(a->'plays', b->'plays'))
$$;

-- ---------- time pays for everything
-- `at` moves on by what is granted and never past now, so asking more often, in parallel or for more earns nothing extra. Whoever was away finds at most `burst` saved up; the rest of an honest total follows at `rate`,
-- because the phone keeps asking with its whole total.
create function game.since(at timestamptz) returns timestamptz language sql stable set search_path = '' as $$ select greatest(since.at, now() - make_interval(secs => r.burst / r.rate)) from game.rules() r $$;
create function game.pay(inout pts bigint, inout at timestamptz, asked bigint) language sql stable set search_path = '' as $$
  select pay.pts + m.more, s.since + make_interval(secs => m.more / r.rate) from game.rules() r, lateral (select game.since(pay.at) since) s,
    lateral (select greatest(least(pay.asked - pay.pts, floor(extract(epoch from now() - s.since) * r.rate)), 0)::bigint more) m
$$;

-- A new phone. Lock order, everywhere: the door, then a row. Who holds a row never asks for the door, so nobody can wait in a circle. The door lets one in at a time, which makes the count, the free name and the place
-- given up all certain; known phones never come here and never wait for it. A shut door is seen without any lock, so a flood does not queue.
-- What a flood can do: keep the door busy, so that other new phones wait (their points and trees stay on the phone and count later), and, once all places are taken (over three hours at this pace), push out visitors who hold
-- no more than `burst`, one each `pace`. Who is pushed out comes back by the same door under another name. What it cannot do: slow or change a known phone, push out anyone above `burst`, or push out anyone who plays as
-- Alice or Ariel, whatever the points. The price: when every place is held like that, no new phone gets in until rows are cleared by hand. It plays on as before, on its own.
create function game.enter(k bytea, asked bigint) returns void language plpgsql set search_path = '' as $$
declare r record; paid timestamptz; begin
  select * into r from game.rules();
  select greatest(d.at, now() - r.crowd * r.pace) + r.pace into paid from game.door d where greatest(d.at, now() - r.crowd * r.pace) + r.pace <= now() for update;
  if not found or exists (select from game.players p where p.key = k) then return; end if;            -- shut; or the same phone came in while this call stood at the door
  if (select count(*) from game.players) >= r.most then                                               -- full: the last visitor on the board gives up the place, if not ahead (asked again once the row is locked: it may just have been paid)
    delete from game.players p where p.key = (select w.key from game.players w where w.girl is null order by w.pts, w.at limit 1) and p.girl is null and p.pts <= least(asked, r.burst);
    if not found then return; end if;                                                                 -- nobody to replace, and the door is not charged for it
  end if;
  insert into game.players (key, a, b, pts, at) select k, x, y, 0, now() - make_interval(secs => r.burst / r.rate) from generate_series(0, 47) x, generate_series(0, 47) y
    where not exists (select from game.players p where p.a = x and p.b = y) order by random() limit 1;   -- by chance, never from the key: keys can be tried at home until one gives a wanted name
  update game.door d set at = paid where d.one;                                                       -- the where is needed: the hosted API refuses an update without one
end $$;

-- the row of a phone, let in first if it is new; nothing if the key is no key
create function game.known(phone text, asked bigint) returns bytea language plpgsql set search_path = '' as $$
declare k bytea; begin
  if phone is null or phone !~ '^[a-f0-9]{32,64}$' then return null; end if;
  k := sha256(convert_to(phone, 'UTF8')); if not exists (select from game.players p where p.key = k) then perform game.enter(k, asked); end if; return k;
end $$;

-- the first hundred, highest first: name, points, and whether there is a tree to look at; the one tree that was asked for; and who is asking
create function game.answer(mate integer, k bytea) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'board', (select coalesce(jsonb_agg(jsonb_build_array(q.a, q.b, q.pts, q.tree) order by q.pts desc, q.a, q.b), '[]') from (select p.a, p.b, p.pts, case when p.girl is null then 0 else 1 end tree from game.players p order by p.pts desc, p.a, p.b limit 100) q),
    'her', (select coalesce(p.doc, '{}') || jsonb_build_object('girl', p.girl, 'pts', p.pts, 'name', jsonb_build_array(p.a, p.b)) from game.players p where p.girl is not null and p.a = answer.mate / 48 and p.b = answer.mate % 48 and answer.mate between 0 and 2303))
    || coalesce((select jsonb_build_object('you', jsonb_build_array(p.a, p.b, p.pts)) from game.players p where p.key = k), '{}')
$$;

-- ---------- what the page may call, and nothing else. Whatever cannot be right is not an error: it simply counts for nothing
create function public.arilice_look(mate integer default null) returns jsonb language sql stable security definer set search_path = '' as $$ select game.answer(mate, null) $$;

-- a visitor. `pts` is the phone's whole total, not what is new, so a call that is lost or sent twice changes nothing
create function public.arilice_visit(phone text, pts bigint, mate integer default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare asked bigint := greatest(arilice_visit.pts, 0); k bytea := game.known(phone, asked); begin    -- greatest passes over a null
  update game.players p set (pts, at) = (select q.pts, q.at from game.pay(p.pts, p.at, asked) q) where p.key = k and asked > p.pts;   -- one statement: of two calls at once the second reckons with what the first left
  return game.answer(mate, k);
end $$;

-- one who plays as Alice or Ariel, with her tree. `no`: this phone's row already belongs to the other one, who has something to lose, so the page makes itself a new key. `wait`: not written yet, ask again
create function public.arilice_keep(who text, phone text, mine jsonb, pts bigint, mate integer default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare asked bigint := greatest(arilice_keep.pts, 0); k bytea; p game.players; r record; d jsonb; extra jsonb := '{}'; begin
  if who is null or who not in ('alice', 'ariel') then return game.answer(mate, null); end if;
  select * into r from game.rules(); k := game.known(phone, asked);
  select * into p from game.players q where q.key = k for update;                                     -- of two calls at once the second reckons with what the first left
  if not found then return game.answer(mate, null); end if;
  if p.girl is distinct from who then
    if p.girl is not null and (p.pts > 0 or p.doc->'orn' <> '{}') then return game.answer(mate, k) || '{"no": true}'; end if;
    if p.girl is not null or (select count(*) from game.players q where q.girl is not null) < r.trees then p.girl := who; p.doc := null; end if;
  end if;
  if p.girl = who and octet_length(mine::text) <= r.big then
    d := game.both(p.doc, game.clean(mine));
    if d is distinct from p.doc and octet_length(d::text) <= r.big then
      if game.since(p.at) + r.stroke <= now() then p.doc := d; p.at := game.since(p.at) + r.stroke; else extra := '{"wait": true}'; end if;
    end if;
  end if;
  if asked > p.pts then select q.pts, q.at into p.pts, p.at from game.pay(p.pts, p.at, asked) q; end if;
  update game.players q set girl = p.girl, doc = p.doc, pts = p.pts, at = p.at where q.key = k and (q.girl, q.doc, q.pts) is distinct from (p.girl, p.doc, p.pts);
  return game.answer(mate, k) || extra;
end $$;

revoke all on all tables in schema game from public, anon, authenticated;
revoke all on all functions in schema game from public, anon, authenticated;
revoke all on function public.arilice_look(integer), public.arilice_visit(text, bigint, integer), public.arilice_keep(text, text, jsonb, bigint, integer) from public, authenticated;
grant execute on function public.arilice_look(integer), public.arilice_visit(text, bigint, integer), public.arilice_keep(text, text, jsonb, bigint, integer) to anon;
notify pgrst, 'reload schema';
