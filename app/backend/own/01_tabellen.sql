-- Eigene Ligen (ohne Sleeper): Spieler, Statistiken, Kader, Picks, Waiver, Trades, Draft, Protokoll.
-- Eigene Ligen haben eine Liga-ID der Form 99 + 12 Ziffern und stehen wie alle anderen in leagues/members/lineups.
-- Alle Tabellen fl_* sind per RLS geschlossen; gelesen und geschrieben wird nur über die Funktionen in 02–05.

create table if not exists nfl_player (
  id text primary key, name text not null, pos text, fps text[] not null default '{}', grp text, team text,
  status text, injury text, exp int, age int, rank int, gsis text, active boolean not null default true, upd timestamptz not null default now());
create index if not exists nfl_player_grp on nfl_player(grp) where active;
-- week 0 = Saisonsumme; kind s = Statistik, p = Prognose
create table if not exists nfl_stat (
  season int not null, week int not null, kind char(1) not null check (kind in ('s','p')), player_id text not null, d jsonb not null,
  primary key (season, week, kind, player_id));

create table if not exists fl_league (
  league_id text primary key references leagues(league_id) on delete cascade,
  season int not null, status text not null default 'predraft' check (status in ('predraft','drafting','active','complete')),
  ltype text not null default 'dynasty' check (ltype in ('redraft','keeper','dynasty')),
  teams int not null check (teams between 2 and 32),
  roster_positions text[] not null, ir_slots int not null default 2 check (ir_slots between 0 and 10),
  taxi_slots int not null default 0 check (taxi_slots between 0 and 10), taxi_exp int not null default 1,
  scoring jsonb not null,
  waiver_type text not null default 'faab' check (waiver_type in ('faab','rolling','none')),
  faab_budget int not null default 100 check (faab_budget between 0 and 10000),
  waiver_days int[] not null default '{3}', waiver_hour int not null default 9 check (waiver_hour between 0 and 23),
  trade_review text not null default 'commish' check (trade_review in ('none','commish','vote')),
  trade_hours int not null default 24 check (trade_hours between 0 and 96),
  trade_deadline int check (trade_deadline between 1 and 18),
  start_week int not null default 1 check (start_week between 1 and 18),
  playoff_start int not null default 15 check (playoff_start between 0 and 18), playoff_teams int not null default 8,
  pick_rounds int not null default 4 check (pick_rounds between 0 and 10),
  raw jsonb not null default '{}', source_id text,
  last_run timestamptz not null default now(), frozen_week int not null default 0,
  ver bigint not null default 1, created_at timestamptz not null default now());

create table if not exists fl_team (
  league_id text not null references fl_league on delete cascade, roster_id int not null,
  name text not null, manager text not null default '', division int, faab int not null default 100, waiver_prio int not null default 1,
  autopick boolean not null default false, uid text, primary key (league_id, roster_id));

-- Ein Spieler gehört je Liga höchstens einem Team: das erzwingt der Primärschlüssel, nicht nur der Code
create table if not exists fl_player (
  league_id text not null, player_id text not null, roster_id int not null,
  slot text not null default 'act' check (slot in ('act','ir','taxi')), taxi_done boolean not null default false,
  since timestamptz not null default now(), primary key (league_id, player_id),
  foreign key (league_id, roster_id) references fl_team on delete cascade);
create index if not exists fl_player_r on fl_player(league_id, roster_id);

create table if not exists fl_pick (
  league_id text not null, season int not null, round int not null, orig int not null, owner int not null,
  primary key (league_id, season, round, orig), foreign key (league_id, orig) references fl_team on delete cascade);

create table if not exists fl_match (
  league_id text not null references fl_league on delete cascade, season int not null, week int not null, roster_id int not null, mid int,
  primary key (league_id, season, week, roster_id));
-- eingefrorene Wochen: Kader und Aufstellung, wie sie gespielt wurden
create table if not exists fl_week (
  league_id text not null references fl_league on delete cascade, season int not null, week int not null, roster_id int not null,
  players text[] not null, starters text[] not null, points jsonb, primary key (league_id, season, week, roster_id));

create table if not exists fl_waive (league_id text not null references fl_league on delete cascade, player_id text not null, until timestamptz not null, primary key (league_id, player_id));
create table if not exists fl_claim (
  id bigint generated always as identity primary key, league_id text not null, roster_id int not null, add_id text not null, drop_id text,
  bid int not null default 0 check (bid >= 0), prio int not null default 1, status text not null default 'open' check (status in ('open','won','lost','cancelled')),
  note text, created_at timestamptz not null default now(), done_at timestamptz, foreign key (league_id, roster_id) references fl_team on delete cascade);
create unique index if not exists fl_claim_u on fl_claim(league_id, roster_id, add_id, coalesce(drop_id, '')) where status = 'open';
create index if not exists fl_claim_o on fl_claim(league_id) where status = 'open';

create table if not exists fl_trade (
  id bigint generated always as identity primary key, league_id text not null references fl_league on delete cascade, proposer int not null,
  items jsonb not null, teams int[] not null, accepted int[] not null default '{}', votes int[] not null default '{}',
  status text not null default 'open' check (status in ('open','review','done','rejected','vetoed','cancelled','void')),
  note text, msg text, review_until timestamptz, expires_at timestamptz not null default now() + interval '7 days', created_at timestamptz not null default now(), done_at timestamptz);
create index if not exists fl_trade_o on fl_trade(league_id) where status in ('open','review');

-- Protokoll jeder Kaderbewegung: nur anhängen, nie ändern
create table if not exists fl_log (
  id bigint generated always as identity primary key, league_id text not null references leagues(league_id) on delete cascade,
  ts timestamptz not null default now(), season int, week int, actor uuid, roster_id int, type text not null, d jsonb not null default '{}');
create index if not exists fl_log_l on fl_log(league_id, id desc);

create table if not exists fl_draft (
  id bigint generated always as identity primary key, league_id text not null references fl_league on delete cascade, season int not null,
  kind text not null check (kind in ('startup','rookie')), mode text not null check (mode in ('snake','linear','3rr','auction')),
  rounds int not null check (rounds between 1 and 60), secs int not null check (secs between 5 and 172800), pool text not null default 'all' check (pool in ('all','rookies','vets')),
  ord int[] not null, budget int not null default 200, quiet_from int, quiet_to int, start_at timestamptz,
  status text not null default 'pre' check (status in ('pre','live','paused','done')), cur int not null default 1, deadline timestamptz, left_secs int,
  nom_player text, nom_bid int, nom_team int, nom_by int, rev bigint not null default 1, created_at timestamptz not null default now());
create unique index if not exists fl_draft_one on fl_draft(league_id) where status <> 'done';
create table if not exists fl_draft_pick (
  draft_id bigint not null references fl_draft on delete cascade, no int not null, round int not null, slot int not null, orig int not null, roster_id int not null,
  player_id text, amount int, auto boolean not null default false, at timestamptz, primary key (draft_id, no), unique (draft_id, player_id));
create table if not exists fl_queue (draft_id bigint not null references fl_draft on delete cascade, roster_id int not null, ids text[] not null default '{}', primary key (draft_id, roster_id));
create table if not exists fl_value (league_id text not null references fl_league on delete cascade, player_id text not null, pts numeric not null, ppg numeric not null, val numeric not null, primary key (league_id, player_id));

create table if not exists fl_note (
  id bigint generated always as identity primary key, user_id uuid not null references auth.users(id) on delete cascade, league_id text references leagues(league_id) on delete cascade,
  type text not null, de text not null, en text not null, view text, created_at timestamptz not null default now(), read_at timestamptz, sent_at timestamptz);
create index if not exists fl_note_u on fl_note(user_id, id desc);
create index if not exists fl_note_s on fl_note(id) where sent_at is null;
create table if not exists push_sub (endpoint text primary key, user_id uuid not null references auth.users(id) on delete cascade, p256dh text not null, auth text not null, lang text not null default 'de', app text, created_at timestamptz not null default now(), fails int not null default 0);
create table if not exists fl_secret (k text primary key, v text not null);
create table if not exists fl_backup (league_id text not null references leagues(league_id) on delete cascade, day date not null, d jsonb not null, primary key (league_id, day));
create table if not exists app_error (id bigint generated always as identity primary key, ts timestamptz not null default now(), user_id uuid, msg text not null, stack text, url text, ua text);

do $$ declare t text; begin
  foreach t in array array['nfl_player','nfl_stat','fl_league','fl_team','fl_player','fl_pick','fl_match','fl_week','fl_waive','fl_claim','fl_trade','fl_log','fl_draft','fl_draft_pick','fl_queue','fl_value','fl_note','push_sub','fl_secret','fl_backup','app_error'] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from anon, authenticated', t);
  end loop; end $$;

create or replace function fl_log_guard() returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'DELETE' and not exists (select 1 from leagues where league_id = old.league_id) then return old; end if; -- Liga gelöscht
  raise exception 'Das Protokoll kann nicht geändert werden';
end $$;
drop trigger if exists fl_log_guard on fl_log;
create trigger fl_log_guard before update or delete on fl_log for each row execute function fl_log_guard();
