#!/usr/bin/env bash
# The shared store, for real: both migrations in a throw-away PostgreSQL on this machine, asked as the page asks. Nothing here reaches a network or any other database.   bash test/store.sh
set -euo pipefail
here=$(cd "$(dirname "$0")/../store" && pwd); for v in $(compgen -e | grep '^PG' || true); do unset "$v"; done                       # no setting from outside may point psql at another server
bin=$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | while read -r d; do [ -x "$d/initdb" ] && echo "$d"; done | tail -1) || true; [ -n "$bin" ] || { echo "not ok: no PostgreSQL server under /usr/lib/postgresql/*/bin" >&2; exit 1; }
dir=$(mktemp -d /tmp/arilice-store.XXXXXX); as=(); cd "$dir"                                                                         # a short path: a socket's name may not be long
if [ "$(id -u)" = 0 ]; then who=$(id -un postgres 2>/dev/null || echo nobody); chown "$who" "$dir"; as=(setpriv --reuid "$who" --regid "$(id -g "$who")" --clear-groups); fi   # the server refuses to run as root
over() { local code=$?; trap - EXIT; for p in $(jobs -p); do kill "$p" 2>/dev/null || true; done; if [ -f "$dir/data/postmaster.pid" ]; then "${as[@]}" "$bin/pg_ctl" -D "$dir/data" -m immediate -w stop >/dev/null 2>&1 || true; fi; rm -rf "$dir"; exit $code; }
trap over EXIT; trap 'exit 130' INT TERM HUP
no() { echo "not ok: $*" >&2; exit 1; }
"${as[@]}" "$bin/initdb" -D "$dir/data" -U postgres -A trust -E UTF8 --locale=C --no-sync >"$dir/init" 2>&1 || { cat "$dir/init" >&2; no 'initdb'; }
"${as[@]}" "$bin/pg_ctl" -D "$dir/data" -l "$dir/log" -w -t 20 -o "-c listen_addresses='' -c unix_socket_directories='$dir' -c unix_socket_permissions=0700 -c fsync=off -c max_connections=60" start >/dev/null 2>&1 || { cat "$dir/log" >&2; no 'the server did not start'; }
export PGHOST=$dir PGDATABASE=postgres
sql() { "$bin/psql" -XqAt -v ON_ERROR_STOP=1 -U "$@"; }                                    # sql <role> [-c ...], or statements on its input: each its own transaction, as over HTTP
boss() { sql postgres -c "$1"; }; page() { sql anon -c "$1"; }
is() { [ "$1" = "$2" ] || no "$3 -- got '$1', expected '$2'"; }; yes() { is "$(boss "select ($1)")" t "$2"; }; ok() { echo "ok $*"; }

# what the hosted project provides: its roles, pgcrypto in its own schema, new public functions open to every role until revoked, an owner that is no superuser, and a short patience with calls from outside
sql postgres <<'SQL'
create role anon login; create role authenticated login; create role service_role; create role owner login; grant create on database postgres to owner; grant create, usage on schema public to owner;
create schema extensions; create extension pgcrypto schema extensions; grant usage on schema extensions to owner, anon, authenticated;
alter default privileges for role owner in schema public grant execute on functions to anon, authenticated, service_role;
alter role anon set statement_timeout = '3s'; alter role anon set lock_timeout = '2s';
SQL
sql owner -1 -f "$here/schema.sql"
sql postgres -c "insert into game.words (role, hash) select r, extensions.crypt(w, extensions.gen_salt('bf', 4)) from (values ('alice', 'madeupone'), ('ariel', 'madeuptwo'), ('all', 'madeupthree')) t(r, w)"
one=$(printf 'a1%.0s' {1..24}); two=$(printf 'b2%.0s' {1..24}); key() { printf '%048x' "$1"; }                                      # two phones of the main players; made-up visitors are numbers
doc='{"orn":{"star1":{"i":3,"w":"alice","x":0.5,"y":-0.25,"g":2,"t":7}},"lit":{"alice:jingle":"0110"},"done":{"alice:jingle":2},"best":{"alice:jingle":900},"plays":{"alice":3},"pts":{"phone1":1234}}'
old() { page "select public.arilice_join('Made-up ONE', '$one'), public.arilice_join('madeuptwo', '$two'), public.arilice_join('wrong', '$two')"; page "select public.arilice_keep('ariel', '$one', '$doc')"; page "select public.arilice_keep('alice', '$one', '$doc') - 'board'"; page "select public.arilice_look() - 'board'"; }
rows() { boss "select md5(concat((select string_agg(t::text, '|' order by name) from game.players t), (select string_agg(t::text, '|' order by role) from game.words t), (select string_agg(t::text, '|' order by key) from game.phones t), (select string_agg(t::text, '|') from game.guard t)))"; }
old >/dev/null; before=$(old); [[ $before == *1234* && $before == *'"no": true'* ]] || no "the store of today does not answer as expected: $before"

# ---------- the change
was=$(rows); sql owner -1 -f "$here/board.sql"; is "$(rows)" "$was" 'the migration changes a row that was there'; is "$(old)" "$before" 'an old call answers differently'
is "$(page "select public.arilice_look()->'board', public.arilice_keep('alice', '$one', '$doc')->'board'")" '[]|[]' 'look and keep answer the board too'; ok 'the calls of today answer as before, and the board with it; every row that was there is as it was'
page 'begin read only; select public.arilice_look(); commit' >/dev/null; ok 'looking works where nothing may be written (the hosted API looks that way)'
IFS='|' read -r R B crowd pace most < <(boss 'select rate, burst, crowd, extract(epoch from pace)::int, most from game.rules()')
visit() { page "select public.arilice_visit('$1', $2)->'you'->2"; }; pts() { boss "select pts from game.visitors where key = extensions.digest('$1', 'sha256')"; }; since() { boss "update game.visitors set at = at - interval '$2 seconds' where key = extensions.digest('$1', 'sha256')"; }
open() { boss "update game.door set at = '-infinity'"; }; count() { boss 'select count(*) from game.visitors'; }

# ---------- who may touch what
while IFS='|' read -r t verb s; do for r in anon authenticated; do if out=$(sql $r -c "$s" 2>&1); then no "$r can $verb $t"; fi; [[ $out == *'permission denied'* ]] || no "$r, $verb $t: $out"; done; done < <(boss "select t, v, case v when 'read' then 'select 1 from ' || t when 'add to' then 'insert into ' || t || ' default values' when 'change' then format('update %s set %I = null', t, c) else 'delete from ' || t end
  from (select a.attrelid::regclass::text t, min(a.attname) c from pg_attribute a join pg_class k on k.oid = a.attrelid where k.relnamespace = 'game'::regnamespace and k.relkind = 'r' and attnum > 0 group by 1) x, unnest(array['read', 'add to', 'change', 'delete from']) v")
yes "select count(*) >= 6 and bool_and(relrowsecurity) from pg_class where relnamespace = 'game'::regnamespace and relkind = 'r'" 'a table without row security'
is "$(boss "select string_agg(p.proname, ' ' order by p.proname) from pg_proc p where p.pronamespace in ('game'::regnamespace, 'public'::regnamespace) and has_schema_privilege('anon', p.pronamespace, 'usage') and has_function_privilege('anon', p.oid, 'execute')")" 'arilice_join arilice_keep arilice_look arilice_visit' 'what anon may call'
yes "select not bool_or(has_function_privilege('authenticated', oid, 'execute')) and bool_and(prosecdef and proconfig = array['search_path=\"\"']) from pg_proc where proname like 'arilice%'" 'closed to other roles, and no borrowed search path'; ok 'no table can be read or written directly; anon has the four calls and nothing else'
is "$(boss "select count(*) from pg_proc p, regexp_matches(regexp_replace(prosrc, '--[^\n]*', '', 'g'), '(?<!for )\m(?:update|delete from)\M[^;]*;', 'g') m where proname in ('enter', 'arilice_visit') and m[1] !~ '\mwhere\M'")" 0 'an update or delete without a where'; ok 'every update and delete has a where (the hosted API refuses one without)'

# ---------- an honest player
h=$(key 1); is "$(visit "$h" 120)" 120 'the first points'; is "$(visit "$h" 450)" 450 'they add up'; is "$(visit "$h" 450)" 450 'sent twice, counted once'; is "$(visit "$h" 200)" 450 'points never go down'
yes "select public.arilice_visit('$h', 450) = public.arilice_look() || jsonb_build_object('you', public.arilice_look()->'board'->0)" 'a visit is a look and you'; ok "an honest player's points arrive, add up, count once and never go down"
f=$(key 2); all=$((B * 5)); is "$(visit "$f" $all)" $B 'the first part at once'; n=1; while [ "$(pts "$f")" -lt $all ]; do since "$f" 3600; visit "$f" $all >/dev/null; n=$((n + 1)); [ $n -lt 9 ] || no 'the rest never comes'; done; is "$n $(pts "$f")" "5 $all" 'the whole total, in five parts'
since "$f" 3600; is "$(visit "$f" $all)" $all 'no more than was played'; ok "a player who was away with $all points gets $B at once, the rest as time passes, and then no more"

# ---------- made-up scores
c=$(key 3); is "$(visit "$c" 900000000)" $B 'a made-up score'; is "$(since "$c" 10; visit "$c" 900000000 | awk -v r="$R" -v b="$B" '{ print ($1 >= b + 10 * r && $1 <= b + 15 * r) }')" 1 'ten seconds later'; ok "a made-up 900 million is $B at once and $R a second after that"
none=$(page 'select public.arilice_look()'); was=$(boss "select md5(string_agg(t::text, '|' order by key)) from game.visitors t")
for k in null "''" "'$(key 9 | cut -c1-31)'" "'$(key 9)$(key 9)'" "'A$(key 9)'" "'$(key 9)'||chr(10)" "'alice'" "'''; drop table game.visitors; --'" "repeat('a', 1000000)"; do for p in 5 null; do is "$(page "select public.arilice_visit($k, $p)")" "$none" "the key ${k:0:40}"; done; done
for p in null 0 -5 -9223372036854775808; do is "$(visit "$h" "$p")" 450 "the points $p"; done; is "$(boss "select md5(string_agg(t::text, '|' order by key)) from game.visitors t")" "$was" 'nonsense is written'
is "$(visit "$(key 4)" null) $(visit "$(key 5)" -9223372036854775808) $(visit "$(key 6)" 9223372036854775807)" "0 0 $B" 'a new visitor with absurd points'; ok 'a bad key, nothing, negative and absurd numbers: no error, no trace, nothing written'

# ---------- a visitor and the main players; what is kept
was=$(rows); visit "$one" 777 >/dev/null; page "select public.arilice_visit('alice', 777)" >/dev/null; is "$(page "select public.arilice_keep('alice', '$h', '$doc')")" '{"no": true}' 'a visitor adds to a main player'; is "$(rows)" "$was" "a visitor touches a main player's row"
is "$(boss "select string_agg(pg_get_function_identity_arguments(oid), ';') from pg_proc where proname = 'arilice_visit'")" 'phone text, pts bigint' 'a way to say more than that'; ok "a visitor changes nothing of the main players, not even with one's key or name, and has no way to send a name"
is "$(boss "select string_agg(attname || ' ' || atttypid::regtype, ', ' order by attnum) from pg_attribute where attrelid = 'game.visitors'::regclass and attnum > 0")" 'key bytea, a smallint, b smallint, pts bigint, at timestamp with time zone' 'what is kept about a visitor'; ok 'kept about a visitor: the scrambled key, the name as two numbers, the points and one moment'
"$bin/pg_dump" -U postgres >"$dir/dump"; grep -q "$(printf %s "$h" | sha256sum | cut -d' ' -f1)" "$dir/dump" || no 'the dump should hold the sha256'; if grep -qiE "$h|$(printf %s "$h" | od -An -tx1 | tr -d ' \n')" "$dir/dump"; then no 'the key itself is stored'; fi; ok "the phone's key is stored nowhere, only its sha256"

# ---------- floods
open; n0=$(count); for i in $(seq 1000 1399); do echo "select public.arilice_visit('$(key "$i")', 5)->'you' is not null;"; done | sql anon >"$dir/flood"; in=$(grep -c t "$dir/flood" || true); is "$(count)" $((n0 + in)) 'who is told so is in, and nobody else'
[ "$in" -ge "$crowd" ] && [ "$in" -le $((crowd + 2)) ] || no "$in of 400 got in"; is "$(visit "$h" 500)" 500 'a known visitor during a flood'; ok "of 400 new players at once $in get in, and those already there go on as before"
boss "update game.door set at = now() - interval '$pace seconds' * 2.5" ; is "$(for i in 2001 2002 2003; do visit "$(key $i)" 5; done | grep -c .)" 2 'the door opens at its own pace'; ok "after that, one every $pace seconds"

# ---------- the cap: every place taken, two of them last with 5 points, everyone else far ahead
fill() { boss "delete from game.visitors; insert into game.visitors select extensions.digest('made up ' || n, 'sha256'), n / 48, n % 48, case when n in (7, 8) then 5 else $1 + n end, now() - interval '1 second' * case n when 8 then 5000 else 1000 end from generate_series(0, $most - 1) n"; open; }
gone() { boss "select concat_ws(' ', count(*) filter (where key = extensions.digest('made up 7', 'sha256')), count(*) filter (where key = extensions.digest('made up 8', 'sha256')), count(*)) from game.visitors"; }
fill $((B + 1)); door=$(boss 'select at from game.door'); is "$(visit "$(key 10)" 4)$(gone)" "1 1 $most" 'somebody ahead gives up a place'; is "$(boss 'select at from game.door')" "$door" 'the door is charged for nobody'
is "$(visit "$(key 11)" 5) $(gone)" "5 1 0 $most" 'the last one, paid up longest ago, is replaced'; is "$(visit "$(key 12)" 900000000) $(gone)" "$B 0 0 $most" 'then the other'; is "$(visit "$(key 13)" 900000000) $(gone)" "$B 0 0 $most" 'then the last again'
fill $((B + 1)); boss "update game.visitors set pts = $B + 1 where pts = 5"; is "$(visit "$(key 14)" 900000000)$(gone)" "1 1 $most" 'somebody above the burst is pushed out'; ok "never more than $most: the last gives up the place (of two, the one paid up longest ago), never anybody ahead of what the new one brings, so nobody above $B"
yes "select count(distinct (a, b)) = $most from game.visitors" 'a name twice'; yes "select jsonb_array_length(b) = 100 and b->0->2 = to_jsonb((select max(pts) from game.visitors)) and b = (select jsonb_agg(x order by (x->>2)::bigint desc) from jsonb_array_elements(b) x) from (select public.arilice_look()->'board' b) t" 'the board'; ok 'every name is there once; the board is the first 100, highest first'

fill $((B + 1)); (sql postgres <<<"begin; update game.visitors set pts = $((B * 3)) where key = extensions.digest('made up 8', 'sha256'); select pg_sleep(.5); commit" >/dev/null) & sleep .2; is "$(visit "$(key 15)" 900000000)$(gone)" "1 1 $most" 'the last one is paid just as its place is taken'; wait $!; ok 'who is paid at the very moment a new one wants the place keeps it, and the new one asks again later'

# ---------- many at once: twenty clients, and every one of them must end well within the time allowed to calls from outside
together() { local pids=() i; for i in $(seq 1 20); do "$1" "$i" >"$dir/in.$i"; done; for i in $(seq 1 20); do sql anon -f "$dir/in.$i" >"$dir/out.$i" 2>"$dir/err.$i" & pids+=($!); done; for i in $(seq 1 20); do wait "${pids[$((i - 1))]}" || no "client $i: $(cat "$dir/err.$i")"; done; }
boss 'delete from game.visitors'; open; same() { for i in $(seq 1 20); do echo "select public.arilice_visit('$c', 900000000)->'you'->2;"; done; }; one_new() { for i in $(seq 1 20); do echo "select public.arilice_visit('$h', $(((i * 7 + $1 * 13) % 400 + 1)));"; done; echo "select public.arilice_visit('$h', $((400 + $1)));"; }
together one_new; is "$(count) $(pts "$h") $(boss 'select extract(epoch from now() - at) > 200 from game.door')" '1 420 t' 'one phone, new, twenty times at once: one row, the highest total, one place at the door'
visit "$c" 900000000 >/dev/null; boss "create table public.first as select pts, at from game.visitors where key = extensions.digest('$c', 'sha256')"; together same; for i in $(seq 1 20); do sort -nc "$dir/out.$i" 2>/dev/null || no 'points go down for a moment'; done
yes "select v.pts > f.pts and abs((v.pts - f.pts) - extract(epoch from v.at - f.at) * $R) < 1 and v.at <= clock_timestamp() from game.visitors v, public.first f where v.key = extensions.digest('$c', 'sha256')" 'a point too many or lost'; ok '20 clients at once on one phone: one row, no point lost, none paid twice'
boss 'delete from game.visitors'; open; many() { for i in $(seq 1 20); do echo "select public.arilice_visit('$(key $(($1 * 1000 + i)))', $((i * 10)));"; done; }; together many; n=$(count); [ "$n" -ge "$crowd" ] && [ "$n" -le $((crowd + 2)) ] || no "$n of 400 got in"; yes "select count(distinct (a, b)) = $n from game.visitors" 'a name twice'; ok "20 clients at once with 400 new phones: $n get in, each name once"
fill 100; boss "update game.visitors set key = extensions.digest(lpad(to_hex(a * 48 + b), 48, '0'), 'sha256')"                                                        # every place taken, and the last ones play on while new ones push for their places
mixed() { for i in $(seq 1 20); do echo "select public.arilice_visit('$(key $(($1 * 1000 + 5000 + i)))', $B);"; echo "select public.arilice_visit('$(key "$i")', $((B / 2 + i * 20 + $1)));"; done; }; together mixed
yes "select count(*) = $most and count(distinct (a, b)) = $most and min(pts) >= 5 from game.visitors" 'the places after the push'; yes "select deadlocks = 0 from pg_stat_database where datname = 'postgres'" 'a deadlock'; ok '20 clients at once, new and known, for the last places of a full board: never one too many, no deadlock, no long wait'

# ---------- the numbers can be changed, and the file applied again
was=$(boss "select md5(string_agg(t::text, '|' order by key)) from game.visitors t") all=$(rows); sed -e 's/^  400::numeric,/  7::numeric,/' -e 's/^  20000::numeric,/  70::numeric,/' "$here/board.sql" >"$dir/again.sql"; sql owner -1 -f "$dir/again.sql" 2>/dev/null; is "$(boss "select md5(string_agg(t::text, '|' order by key)) from game.visitors t") $(rows)" "$was $all" 'applying it again changes rows'
boss 'delete from game.visitors'; open; is "$(visit "$h" 900000000)" 70 'the changed numbers'; ok 'the file can be applied again with other numbers, and nobody loses anything'
