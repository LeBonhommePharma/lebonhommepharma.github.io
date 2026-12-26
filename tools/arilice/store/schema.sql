-- The shared trees. Two rows, one per girl; what hangs where, songs finished and points. No accounts, no free text, nothing about a person.
-- Anyone may look. Only a phone that once gave the right secret word may add to that girl's row, and nothing is ever taken off a tree.
create schema if not exists game;
revoke all on schema game from public, anon, authenticated;

create table game.players (name text primary key check (name in ('alice', 'ariel')), doc jsonb not null default '{}', at timestamptz not null default now());
create table game.words   (role text primary key check (role in ('alice', 'ariel', 'all')), hash text not null);           -- only the hash of each word
create table game.phones  (key bytea primary key, role text not null references game.words (role) on delete cascade, at timestamptz not null default now());   -- only the hash of each phone's random key
create table game.guard   (one boolean primary key default true check (one), wrong real not null default 0, last timestamptz not null default now());
alter table game.players enable row level security; alter table game.words enable row level security; alter table game.phones enable row level security; alter table game.guard enable row level security;
insert into game.players (name) values ('alice'), ('ariel'); insert into game.guard default values;

-- keep only what is known, in the shape it must have: whatever else is sent simply is not stored
create function game.num(v jsonb, lo numeric, hi numeric) returns numeric language sql immutable set search_path = '' as
$$ select case when jsonb_typeof(v) = 'number' then least(greatest(round((v #>> '{}')::numeric, 4), lo), hi) end $$;

create function game.clean(d jsonb) returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object(
    'orn', coalesce((select jsonb_object_agg(k, jsonb_strip_nulls(jsonb_build_object('i', game.num(v->'i', 0, 99), 'w', v->'w', 'x', game.num(v->'x', -2, 2), 'y', game.num(v->'y', -2, 2), 'g', coalesce(game.num(v->'g', 0, 5), 0), 's', case when v->'s' = '1' then 1 end, 't', coalesce(game.num(v->'t', 0, 9e12), 0),
        'of', case when v->>'of' ~ '^(alice|ariel|duo):[a-z]{2,10}!?$' then v->'of' end)))
      from jsonb_each(case when jsonb_typeof(d->'orn') = 'object' then d->'orn' else '{}' end) e(k, v)
      where k ~ '^[a-z0-9]{2,20}$' and v->>'w' in ('alice', 'ariel') and game.num(v->'i', 0, 99) is not null and game.num(v->'x', -2, 2) is not null and game.num(v->'y', -2, 2) is not null), '{}'),
    'lit', coalesce((select jsonb_object_agg(k, v) from jsonb_each(case when jsonb_typeof(d->'lit') = 'object' then d->'lit' else '{}' end) e(k, v) where k ~ '^(alice|ariel|duo):[a-z]{2,10}$' and v #>> '{}' ~ '^[01]{1,255}$'), '{}'),
    'done', coalesce((select jsonb_object_agg(k, game.num(v, 0, 1e6)) from jsonb_each(case when jsonb_typeof(d->'done') = 'object' then d->'done' else '{}' end) e(k, v) where k ~ '^(alice|ariel|duo):[a-z]{2,10}!?$' and jsonb_typeof(v) = 'number'), '{}'),
    'best', coalesce((select jsonb_object_agg(k, game.num(v, 0, 1e7)) from jsonb_each(case when jsonb_typeof(d->'best') = 'object' then d->'best' else '{}' end) e(k, v) where k ~ '^(alice|ariel|duo):[a-z]{2,10}!?$' and jsonb_typeof(v) = 'number'), '{}'),
    'plays', coalesce((select jsonb_object_agg(k, game.num(v, 0, 1e6)) from jsonb_each(case when jsonb_typeof(d->'plays') = 'object' then d->'plays' else '{}' end) e(k, v) where k in ('alice', 'ariel', 'duo') and jsonb_typeof(v) = 'number'), '{}'),
    'pts', coalesce((select jsonb_object_agg(k, round(game.num(v, 0, 1e9))) from jsonb_each(case when jsonb_typeof(d->'pts') = 'object' then d->'pts' else '{}' end) e(k, v) where k ~ '^[a-z0-9]{4,12}$' and jsonb_typeof(v) = 'number'), '{}'))
$$;

-- two copies become one: every decoration of either, where it was put last; the higher of every count
create function game.higher(a jsonb, b jsonb) returns jsonb language sql immutable set search_path = '' as
$$ select coalesce(jsonb_object_agg(k, m), '{}') from (select k, max((v #>> '{}')::numeric) m from (select * from jsonb_each(coalesce(a, '{}')) union all select * from jsonb_each(coalesce(b, '{}'))) u(k, v) group by k) q $$;

create function game.both(a jsonb, b jsonb) returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object(
    'orn', (select coalesce(jsonb_object_agg(k, v || jsonb_build_object('g', g)), '{}') from (select distinct on (k) k, v, max((v->>'g')::numeric) over (partition by k) g from (select * from jsonb_each(coalesce(a->'orn', '{}')) union all select * from jsonb_each(coalesce(b->'orn', '{}'))) u(k, v) order by k, (v->>'t')::numeric desc) q),
    'lit', (select coalesce(jsonb_object_agg(k, bits), '{}') from (select k, (select string_agg(case when substr(p, i, 1) = '1' or substr(q, i, 1) = '1' then '1' else '0' end, '' order by i) from generate_series(1, greatest(length(p), length(q))) i) bits
        from (select k, min(v #>> '{}') p, max(v #>> '{}') q from (select * from jsonb_each(coalesce(a->'lit', '{}')) union all select * from jsonb_each(coalesce(b->'lit', '{}'))) u(k, v) group by k) z) y),
    'done', game.higher(a->'done', b->'done'), 'best', game.higher(a->'best', b->'best'), 'plays', game.higher(a->'plays', b->'plays'), 'pts', game.higher(a->'pts', b->'pts'))
$$;

-- what the page may call
create function public.arilice_look() returns jsonb language sql stable security definer set search_path = '' as
$$ select jsonb_object_agg(name, doc) from game.players $$;

create function public.arilice_join(word text, phone text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r text; w real; since real; wait real; begin
  if phone !~ '^[a-f0-9]{32,64}$' or length(word) > 60 then return jsonb_build_object('role', null); end if;
  select g.wrong, extract(epoch from now() - g.last) into w, since from game.guard g for update;
  w := w * exp(-since / 600); wait := power(1.8, greatest(w - 4, 0)) - 1;                       -- each wrong try makes the next one wait longer; it is forgotten over ten minutes
  if since < wait then return jsonb_build_object('role', null, 'wait', ceil(wait - since)); end if;
  select q.role into r from game.words q where q.hash = extensions.crypt(regexp_replace(lower(word), '[^a-z0-9]', '', 'g'), q.hash) limit 1;
  if r is null then update game.guard set wrong = w + 1, last = now(); return jsonb_build_object('role', null); end if;
  update game.guard set wrong = 0, last = now();
  insert into game.phones (key, role) values (extensions.digest(phone, 'sha256'), r) on conflict (key) do update set role = excluded.role, at = now();
  return jsonb_build_object('role', r);
end $$;

create function public.arilice_keep(who text, phone text, mine jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare d jsonb; begin
  if not exists (select 1 from game.phones p where p.key = extensions.digest(phone, 'sha256') and p.role = who) then return jsonb_build_object('no', true); end if;
  if pg_column_size(mine) > 200000 then return jsonb_build_object('no', true); end if;
  update game.players p set doc = game.both(p.doc, game.clean(mine)), at = now() where p.name = who returning p.doc into d;
  return public.arilice_look();
end $$;

revoke all on all functions in schema game from public, anon, authenticated;
revoke all on function public.arilice_look(), public.arilice_join(text, text), public.arilice_keep(text, text, jsonb) from public, authenticated;
grant execute on function public.arilice_look(), public.arilice_join(text, text), public.arilice_keep(text, text, jsonb) to anon;
