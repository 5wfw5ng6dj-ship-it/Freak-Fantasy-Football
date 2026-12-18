-- Freak Fantasy Football – Datenbank für Logins, Aufstellungen und OL-Wahl (Supabase / Postgres)
-- Einmal im SQL-Editor des Supabase-Projekts ausführen.
-- Login: Supabase Auth per E-Mail-Link. Der Kommissar einer Liga ordnet Konten den Sleeper-Teams zu.

create extension if not exists pgcrypto;

create table if not exists leagues (
  league_id   text primary key,                    -- Sleeper-Liga-ID
  name        text not null,
  commissioner uuid not null references auth.users(id),
  created_at  timestamptz not null default now()
);

create table if not exists members (
  league_id  text not null references leagues(league_id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  roster_id  int  not null,                          -- Sleeper roster_id des Teams
  primary key (league_id, user_id),
  unique (league_id, roster_id)
);

-- Aufstellung je Team und Woche: Player-IDs in der Reihenfolge der Kaderplätze (ohne BN), '0' = leer
create table if not exists lineups (
  league_id  text not null references leagues(league_id) on delete cascade,
  season     text not null,
  week       int  not null check (week between 1 and 18),
  roster_id  int  not null,
  starters   text[] not null,
  updated_by uuid not null default auth.uid(),
  updated_at timestamptz not null default now(),
  primary key (league_id, season, week, roster_id)
);

-- OL-Wahl je Team und Woche: {"kind":"team","team":"BUF"} oder {"kind":"players","players":[{"id":"…","role":"T"}]}
create table if not exists ol_picks (
  league_id  text not null references leagues(league_id) on delete cascade,
  season     text not null,
  week       int  not null check (week between 1 and 18),
  roster_id  int  not null,
  pick       jsonb not null check (pick->>'kind' in ('team','players')),
  updated_by uuid not null default auth.uid(),
  updated_at timestamptz not null default now(),
  primary key (league_id, season, week, roster_id)
);

-- Sperrzeiten: Kickoff je NFL-Team und Woche, vom zeitgesteuerten Import gefüllt (Quelle: ESPN-Spielplan)
create table if not exists kickoffs (
  season text not null, week int not null, team text not null, kickoff timestamptz not null,
  primary key (season, week, team)
);

-- NFL-Team je Spieler (vom Import gepflegt), für die Sperre je Spieler
create table if not exists player_team (player_id text primary key, team text);

alter table player_team enable row level security;
alter table leagues  enable row level security;
alter table members  enable row level security;
alter table lineups  enable row level security;
alter table ol_picks enable row level security;
alter table kickoffs enable row level security;

create or replace function my_roster(l text) returns int language sql stable security definer set search_path = public as
  $$ select roster_id from members where league_id = l and user_id = auth.uid() $$;
create or replace function is_commish(l text) returns boolean language sql stable security definer set search_path = public as
  $$ select exists(select 1 from leagues where league_id = l and commissioner = auth.uid()) $$;
create or replace function is_member(l text) returns boolean language sql stable security definer set search_path = public as
  $$ select exists(select 1 from members where league_id = l and user_id = auth.uid()) or is_commish(l) $$;

-- Lesen: alle Mitglieder der Liga sehen alles (Aufstellungen sind nach Kickoff ohnehin öffentlich)
create policy lg_read on leagues  for select using (is_member(league_id));
create policy lg_new  on leagues  for insert with check (commissioner = auth.uid());
create policy mb_read on members  for select using (is_member(league_id));
create policy mb_admin on members for all using (is_commish(league_id)) with check (is_commish(league_id));
create policy lu_read on lineups  for select using (is_member(league_id));
create policy ol_read on ol_picks for select using (is_member(league_id));
create policy ko_read on kickoffs for select using (true);
create policy pt_read on player_team for select using (true);

-- Schreiben: nur das eigene Team. Die Sperre je Spieler zum Kickoff prüft save_lineup (unten) auf dem Server,
-- direktes Schreiben in die Tabellen ist deshalb nicht erlaubt.
create or replace function save_lineup(l text, s text, w int, st text[]) returns void
language plpgsql security definer set search_path = public as $$
declare r int := my_roster(l); old text[]; i int; locked text;
begin
  if r is null then raise exception 'Kein Team in dieser Liga'; end if;
  select starters into old from lineups where league_id = l and season = s and week = w and roster_id = r;
  -- Sperre je Spieler: Wer an einer Position ein- oder ausgewechselt wird, dessen Spiel darf noch nicht begonnen haben
  for i in 1 .. greatest(coalesce(array_length(st, 1), 0), coalesce(array_length(old, 1), 0)) loop
    if old is not null and old[i] is not distinct from st[i] then continue; end if;
    select p.player_id into locked from player_team p join kickoffs k on k.team = p.team and k.season = s and k.week = w
      where p.player_id in (st[i], coalesce(old[i], '')) and k.kickoff <= now() limit 1;
    if locked is not null then raise exception 'Spieler % ist gesperrt (Spiel hat begonnen)', locked; end if;
  end loop;
  insert into lineups(league_id, season, week, roster_id, starters) values (l, s, w, r, st)
  on conflict (league_id, season, week, roster_id) do update set starters = excluded.starters, updated_by = auth.uid(), updated_at = now();
end $$;

create or replace function save_ol_pick(l text, s text, w int, p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare r int := my_roster(l);
begin
  if r is null then raise exception 'Kein Team in dieser Liga'; end if;
  -- Einzel-OL vorerst abgeschaltet (keine Blocking-Daten je Spieler)
  if p->>'kind' = 'players' then raise exception 'Einzel-OL ist derzeit nicht verfügbar'; end if;
  -- Einzel-OL: höchstens drei Spieler, je einer auf T, G und C
  if p->>'kind' = 'players' and (jsonb_array_length(p->'players') > 3
     or exists (select 1 from jsonb_array_elements(p->'players') x where x->>'role' not in ('T','G','C'))
     or (select count(distinct x->>'role') from jsonb_array_elements(p->'players') x) <> jsonb_array_length(p->'players'))
  then raise exception 'Einzel-OL: höchstens je ein Tackle, Guard und Center'; end if;
  insert into ol_picks(league_id, season, week, roster_id, pick) values (l, s, w, r, p)
  on conflict (league_id, season, week, roster_id) do update set pick = excluded.pick, updated_by = auth.uid(), updated_at = now();
end $$;

-- ============ Liga aktivieren, Einladungen, Kommissar-Übersicht ============

-- Einladung je Team: der Kommissar erzeugt einen Link, wer ihn eingeloggt öffnet, wird diesem Team zugeordnet
create table if not exists invites (
  token      text primary key default encode(gen_random_bytes(18), 'hex'),
  league_id  text not null references leagues(league_id) on delete cascade,
  roster_id  int  not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days'
);
alter table invites enable row level security;
create policy iv_read on invites for select using (is_commish(league_id));

-- Liga aktivieren: wer zuerst aktiviert, wird Kommissar und bekommt sein eigenes Team
create or replace function claim_league(l text, n text, my_roster_id int) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Nicht angemeldet'; end if;
  if exists (select 1 from leagues where league_id = l) then raise exception 'Liga ist schon aktiviert'; end if;
  insert into leagues(league_id, name, commissioner) values (l, n, auth.uid());
  insert into members(league_id, user_id, roster_id) values (l, auth.uid(), my_roster_id);
end $$;

create or replace function create_invite(l text, r int) returns text
language plpgsql security definer set search_path = public as $$
declare t text;
begin
  if not is_commish(l) then raise exception 'Nur der Kommissar kann einladen'; end if;
  delete from invites where league_id = l and roster_id = r;
  insert into invites(league_id, roster_id) values (l, r) returning token into t;
  return t;
end $$;

create or replace function redeem_invite(t text) returns json
language plpgsql security definer set search_path = public as $$
declare i invites;
begin
  if auth.uid() is null then raise exception 'Nicht angemeldet'; end if;
  select * into i from invites where token = t and expires_at > now();
  if i is null then raise exception 'Einladung ungültig oder abgelaufen'; end if;
  if exists (select 1 from members where league_id = i.league_id and roster_id = i.roster_id and user_id <> auth.uid()) then
    raise exception 'Dieses Team ist schon einem anderen Konto zugeordnet'; end if;
  delete from members where league_id = i.league_id and user_id = auth.uid();
  insert into members(league_id, user_id, roster_id) values (i.league_id, auth.uid(), i.roster_id);
  delete from invites where token = t;
  return json_build_object('league_id', i.league_id, 'roster_id', i.roster_id);
end $$;

-- Eigener Status in einer Liga: aktiviert? Mitglied mit welchem Team? Kommissar?
create or replace function my_status(l text) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'claimed', exists(select 1 from leagues where league_id = l),
    'roster_id', (select roster_id from members where league_id = l and user_id = auth.uid()),
    'commish', is_commish(l))
$$;

-- Kommissar-Übersicht: welches Team gehört zu welchem Konto (E-Mail), offene Einladungen
create or replace function league_members(l text) returns table(roster_id int, email text, invited boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_commish(l) then raise exception 'Nur für den Kommissar'; end if;
  return query
    select r.rid, (select u.email::text from members m join auth.users u on u.id = m.user_id where m.league_id = l and m.roster_id = r.rid),
           exists(select 1 from invites i where i.league_id = l and i.roster_id = r.rid and i.expires_at > now())
    from (select mm.roster_id as rid from members mm where mm.league_id = l union select ii.roster_id from invites ii where ii.league_id = l) r;
end $$;

create or replace function remove_member(l text, r int) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_commish(l) then raise exception 'Nur für den Kommissar'; end if;
  delete from members where league_id = l and roster_id = r and user_id <> auth.uid();
end $$;

-- Konto einem anderen Team zuordnen (Kommissar); ist das Ziel-Team vergeben, tauschen beide Konten die Teams
create or replace function move_member(l text, r_from int, r_to int) returns void
language plpgsql security definer set search_path = public as $$
declare u_from uuid; u_to uuid;
begin
  if not is_commish(l) then raise exception 'Nur für den Kommissar'; end if;
  if r_from = r_to then return; end if;
  select user_id into u_from from members where league_id = l and roster_id = r_from;
  if u_from is null then raise exception 'Diesem Team ist kein Konto zugeordnet'; end if;
  select user_id into u_to from members where league_id = l and roster_id = r_to;
  update members set roster_id = -1 where league_id = l and user_id = u_from;
  if u_to is not null then update members set roster_id = r_from where league_id = l and user_id = u_to; end if;
  update members set roster_id = r_to where league_id = l and user_id = u_from;
  delete from invites where league_id = l and roster_id = r_to;
end $$;
grant execute on function move_member to authenticated;
revoke execute on function move_member from anon, public;

-- Rechte für eingeloggte Nutzer (Supabase-Rolle "authenticated"): lesen per RLS, schreiben nur über die Funktionen
grant select on leagues, members, lineups, ol_picks, kickoffs, player_team, invites to authenticated;
grant execute on function save_lineup, save_ol_pick, claim_league, create_invite, redeem_invite, my_status, league_members, remove_member to authenticated;
revoke execute on function save_lineup, save_ol_pick, claim_league, create_invite, redeem_invite, my_status, league_members, remove_member from anon, public;

-- ============ Liga-Einstellungen (ligaeigenes IDP-Scoring) ============
alter table leagues add column if not exists settings jsonb not null default '{}';

create or replace function my_status(l text) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'claimed', exists(select 1 from leagues where league_id = l),
    'roster_id', (select roster_id from members where league_id = l and user_id = auth.uid()),
    'commish', is_commish(l),
    'settings', (select settings from leagues where league_id = l))
$$;

create or replace function set_settings(l text, s jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_commish(l) then raise exception 'Nur der Kommissar kann Liga-Einstellungen ändern'; end if;
  if jsonb_typeof(s) <> 'object' then raise exception 'Ungültige Einstellungen'; end if;
  -- Duelle und Scoring werden einmal beim Einrichten festgelegt; ändern nur über Entfernen und neu Einrichten
  if coalesce((select (settings->>'scoringDecided')::boolean from leagues where league_id = l), false) then
    raise exception 'Die Liga ist bereits eingerichtet. Ändern geht nur, wenn die Liga entfernt und neu eingerichtet wird.';
  end if;
  -- Ligaeigenes Scoring: {all: {Stat: Zahl}, DL|LB|DB: {idp_…: Zahl}} zwischen −50 und 50;
  -- IDP-Stats (außer Yards) nur in Schritten von 0,5
  if s ? 'scoringOverride' and s->'scoringOverride' <> 'null'::jsonb then
    if jsonb_typeof(s->'scoringOverride') <> 'object' or exists (
      select 1 from jsonb_each(s->'scoringOverride') g
      where g.key not in ('all','DL','LB','DB') or jsonb_typeof(g.value) <> 'object' or exists (
        select 1 from jsonb_each(g.value) w
        where w.key !~ '^[a-z][a-z_0-9]*$' or (g.key <> 'all' and w.key !~ '^idp_') or jsonb_typeof(w.value) <> 'number'
           or (w.value)::text::numeric not between -50 and 50
           or (w.key ~ '^idp_' and w.key !~ '_yd$' and (w.value)::text::numeric * 2 <> round((w.value)::text::numeric * 2))))
    then raise exception 'Ungültiges Scoring (IDP-Werte nur in Schritten von 0,5, Positionswerte nur für IDP-Stats)'; end if;
  end if;
  -- ligaeigene Zahl der Duelle (Drives): 1 oder 3; null = Vorschlag aus den Kaderplätzen
  if s ? 'duels' and s->'duels' <> 'null'::jsonb and not (s->'duels' in ('1'::jsonb, '3'::jsonb)) then
    raise exception 'Ungültige Zahl der Duelle';
  end if;
  update leagues set settings = s where league_id = l;
end $$;
grant execute on function set_settings to authenticated;
revoke execute on function set_settings from anon, public;
-- Liga ganz entfernen (Mitglieder, Einladungen, Aufstellungen, OL-Wahl, Einstellungen); danach neu aktivierbar
create or replace function delete_league(l text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_commish(l) then raise exception 'Nur der Kommissar kann die Liga entfernen'; end if;
  delete from leagues where league_id = l;
end $$;
grant execute on function delete_league to authenticated;
revoke execute on function delete_league from anon, public;
-- Hilfsfunktionen nur für eingeloggte Nutzer (sonst ohnehin immer „nein“)
revoke execute on function my_roster, is_commish, is_member from anon, public;
grant execute on function my_roster, is_commish, is_member to authenticated;

-- ============ Öffentliche Aufstellungen (Website-Aktualisierung und Live-Anzeige; wie bei Sleeper für alle sichtbar) ============
create or replace function public_lineups(l text, s text) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'lineups', coalesce((select json_object_agg(week::text, x) from (select week, json_object_agg(roster_id::text, starters) x from lineups where league_id = l and season = s group by week) q), '{}'::json),
    'ol', coalesce((select json_object_agg(week::text, x) from (select week, json_object_agg(roster_id::text, pick) x from ol_picks where league_id = l and season = s group by week) q), '{}'::json))
$$;
revoke execute on function public_lineups(text, text) from public;
grant execute on function public_lineups(text, text) to anon, authenticated;

-- ============ Aktivierte Ligen für die Vorberechnung (Daten-Pipeline): nur Liga-ID und Scoring-Einstellung ============
drop function if exists public_leagues();
create or replace function public_leagues() returns table(league_id text, scoring_override jsonb, duels int)
language sql stable security definer set search_path = public as $$
  select l.league_id, l.settings->'scoringOverride', case when l.settings->>'duels' in ('1','3') then (l.settings->>'duels')::int end from leagues l order by l.created_at
$$;
revoke execute on function public_leagues() from public;
grant execute on function public_leagues() to anon, authenticated;

-- Gibt es zu einer E-Mail schon ein Konto (mit Passwort)? Für die Anmeldung: Konto mit Passwort → keine Mail, sondern Passwort-Anmeldung.
-- Antwort nur 'none' | 'nopw' | 'pw'. Hinweis: verrät, ob eine Adresse registriert ist (bewusst in Kauf genommen).
create or replace function public.account_state(e text) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce((select case when coalesce(u.encrypted_password,'') <> '' then 'pw' else 'nopw' end
    from auth.users u where lower(u.email) = lower(trim(e)) and u.deleted_at is null limit 1), 'none');
$$;
revoke all on function public.account_state(text) from public;
grant execute on function public.account_state(text) to anon, authenticated;

-- Ohne Passwort kein Zugriff (Migration require_password): has_pw()/need_pw(); is_commish, is_member und my_roster
-- verlangen ein Passwort, und alle Schreib-Funktionen beginnen mit „perform need_pw();“
-- (claim_league, create_invite, delete_league, league_members, move_member, redeem_invite, remove_member,
--  save_lineup, save_ol_pick, set_settings). Die Definitionen oben sind damit überholt; maßgeblich ist die Datenbank.
create or replace function public.has_pw() returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from auth.users u where u.id = auth.uid() and coalesce(u.encrypted_password,'') <> '')
$$;
create or replace function public.need_pw() returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Nicht angemeldet'; end if;
  if not public.has_pw() then raise exception 'Bitte zuerst ein Passwort festlegen'; end if;
end $$;

-- Migration ol_auto_qb: save_ol_pick ignoriert ab Saison 2026 Woche 15 jede Wahl (OL = Line des aufgestellten QB):
--   if s::int > 2026 or (s::int = 2026 and w >= 15) then return; end if;

-- Migration join_links: gemeinsamer Liga-Link (siehe Funktionen join_link, join_link_state, revoke_join_link, join_info, join_league)
create table if not exists join_links (
  league_id text primary key references leagues(league_id) on delete cascade,
  token text not null unique default encode(gen_random_bytes(12), 'hex'),
  created_at timestamptz not null default now()
);
alter table join_links enable row level security; -- nur über die Funktionen
-- Funktionsdefinitionen: backend/migrations/join_links.sql

-- Migration assign_member_waiting: Tabelle join_waiting (Liga-Link geöffnet, noch kein Team), join_info merkt Wartende,
-- join_league entfernt sie, join_waiting_list(l) und assign_member(l, e, r) für den Kommissar. Siehe Datenbank für die Definitionen.

-- Migration remove_member_from_week: remove_member(l, r, from_week, s) entfernt den Manager komplett (Zuordnung, Einladung,
-- Warteliste) und löscht seine gespeicherten Aufstellungen/OL-Wahlen nur für Wochen ohne Anpfiff (per kickoffs, sonst ab from_week).

-- Migration schedule_sync_and_verified_claim: Erweiterungen http + pg_cron; ffl_sync_schedule() füllt stündlich (Cron „ffl-spielplan“, Minute 7)
-- kickoffs (ESPN, Saison-Wochen 1–18) und player_team (spieler.json der Website) → Spielersperre auf dem Server.
-- Liga aktivieren nur als Sleeper-Kommissar: claim_code(l) liefert „FFF-1234“, der in den Sleeper-Teamnamen muss;
-- claim_league(l, n, r) prüft per sleeper_verify (is_owner + Teamname) und ordnet das Team automatisch zu.
-- leagues.sleeper_owner merkt den geprüften Sleeper-Kommissar; eine ungeprüfte Aktivierung kann der echte Kommissar übernehmen.

-- Migration open_claim_with_takeover: claim_league(l, n, r) wieder ohne Nachweis (wer zuerst aktiviert, wird Kommissar);
-- takeover_league(l, n) übernimmt eine aktivierte Liga für den echten Sleeper-Kommissar per Prüfcode (claim_code) und setzt die Einrichtung zurück.

-- Migration scoring_editable_after_setup: set_settings erlaubt nach der Einrichtung Änderungen am Scoring
-- (scoringDraft = Entwurf, scoringOverride = angewendet); die Zahl der Duelle und scoringDecided bleiben fest.

-- Migration save_lineup_sleeper_baseline (18.12.2026): Gibt es für die Woche noch keine gespeicherte Aufstellung,
-- dient die aktuelle Sleeper-Aufstellung (GET /league/{l}/matchups/{w}, starters des eigenen Rosters) als
-- Vergleichsbasis. Vorher wurde dann jeder Slot geprüft, und ein unveränderter, bereits gesperrter Starter
-- (z. B. QB aus dem Donnerstagsspiel) blockierte das Speichern. Schlägt der Abruf fehl, gilt weiter die strenge Prüfung.
