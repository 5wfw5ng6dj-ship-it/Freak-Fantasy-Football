set -e
P="psql -h /tmp/pg -p 5499 -U postgres -v ON_ERROR_STOP=1 -q"
B=/home/claude/ffapp/app/backend
$P -d postgres -c "drop database if exists t" -c "create database t"
$P -d t -f $B/test_stub.sql
$P -d t -c "alter table auth.users add encrypted_password text default 'x', add deleted_at timestamptz; create schema extensions; grant usage on schema extensions to authenticated, anon; insert into auth.users(id,email) select ('00000000-0000-0000-0000-0000000001'||lpad(i::text,2,'0'))::uuid, 'm'||i||'@example.com' from generate_series(1,16) i"
$P -d t -f $B/schema.sql 2>/tmp/pg/schema.err || { tail -3 /tmp/pg/schema.err; }
$P -d t -c "alter table leagues add column if not exists settings jsonb not null default '{}', add column if not exists sleeper_owner text"
$P -d t -c "create table if not exists join_waiting(league_id text references leagues on delete cascade, user_id uuid, at timestamptz default now(), primary key(league_id,user_id))"
$P -d t -c "create type extensions.hr as (status int, content text); create function extensions.http_set_curlopt(a text,b text) returns boolean language sql as 'select true'; create function extensions.http_get(u text) returns extensions.hr language plpgsql as \$\$ declare f text := '/tmp/pg/http/' || regexp_replace(u, '[^A-Za-z0-9]+', '_', 'g'); r extensions.hr; begin begin r.status := 200; r.content := pg_read_file(f); exception when others then r.status := 404; end; return r; end \$\$; create function extensions.http_post(u text, b text, c text) returns extensions.hr language sql as \$\$ select row(200,'')::extensions.hr \$\$"
for f in 01_tabellen 02_kern 03_liga 04_transfers 05_draft 06_betrieb; do $P -d t -f $B/own/$f.sql; done
$P -d t -f $B/migrations/join_links.sql || true
echo reset-ok
