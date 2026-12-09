-- Freak Fantasy Football – Datenbank für Logins, Aufstellungen und OL-Wahl (Supabase / Postgres)
-- Einmal im SQL-Editor des Supabase-Projekts ausführen.
-- Login: Supabase Auth per E-Mail-Link. Der Kommissar einer Liga ordnet Konten den Sleeper-Teams zu.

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
  if p->>'kind' = 'players' and jsonb_array_length(p->'players') > 5 then raise exception 'Höchstens 5 OL-Spieler'; end if;
  insert into ol_picks(league_id, season, week, roster_id, pick) values (l, s, w, r, p)
  on conflict (league_id, season, week, roster_id) do update set pick = excluded.pick, updated_by = auth.uid(), updated_at = now();
end $$;
