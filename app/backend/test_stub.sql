create schema auth;
create table auth.users(id uuid primary key, email text);
-- wie Supabase: Nutzer-ID aus den JWT-Angaben, für Tests alternativ aus request.uid
create function auth.uid() returns uuid language sql stable as $$ select coalesce(nullif(current_setting('request.uid', true),''), nullif(current_setting('request.jwt.claims', true),'')::json->>'sub')::uuid $$;
insert into auth.users values ('00000000-0000-0000-0000-000000000001','kommissar@example.com'),('00000000-0000-0000-0000-000000000002','spieler@example.com'),('00000000-0000-0000-0000-000000000003','fremd@example.com');
do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
do $$ begin create role anon; exception when duplicate_object then null; end $$;
grant usage on schema public, auth to authenticated;
