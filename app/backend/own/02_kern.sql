-- Hilfen: Zeit, NFL-Woche, Sperren, Wertung, Kader

create or replace function fl_now() returns timestamptz language sql volatile set search_path = public as $$ select clock_timestamp() $$;
create or replace function fl_is_own(l text) returns boolean language sql immutable set search_path = public as $$ select l ~ '^99[0-9]{12}$' $$;
create or replace function fl_http(url text) returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare r record;
begin
  perform http_set_curlopt('CURLOPT_TIMEOUT_MS', '25000');
  select status, content into r from http_get(url);
  if r.status <> 200 then return null; end if;
  return r.content::jsonb;
end $$;

create or replace function fl_grp(p text, f text[]) returns text language sql immutable set search_path = public as $$
  select case when x in ('QB','WR','TE','K','DEF') then x when x in ('RB','FB') then 'RB'
    when x in ('DL','DE','DT','NT') then 'DL' when x in ('LB','ILB','OLB') then 'LB' when x in ('DB','CB','S','SS','FS') then 'DB' end
  from (select coalesce(nullif(f[1], ''), p) x) q $$;
-- passt ein Spieler (Positionen) auf einen Kaderplatz? gleiche Regeln wie app/src/lineup.ts
create or replace function fl_fits(slot text, p text, f text[]) returns boolean language sql immutable set search_path = public as $$
  select (array[p] || coalesce(f, '{}')) && case slot
    when 'FLEX' then array['RB','WR','TE'] when 'REC_FLEX' then array['WR','TE'] when 'WRRB_FLEX' then array['WR','RB'] when 'SUPER_FLEX' then array['QB','RB','WR','TE']
    when 'DL' then array['DL','DE','DT','NT'] when 'LB' then array['LB','ILB','OLB'] when 'DB' then array['DB','CB','S','SS','FS']
    when 'IDP_FLEX' then array['DL','DE','DT','NT','LB','ILB','OLB','DB','CB','S','SS','FS']
    when 'DT' then array['DT','NT'] when 'S' then array['S','SS','FS'] else array[slot] end $$;

create or replace function fl_nfl_week(s int) returns int language sql stable security definer set search_path = public as $$
  select coalesce((select week from (select week, max(kickoff) mk from kickoffs where season = s::text group by week) q where mk + interval '10 hours' > fl_now() order by week limit 1),
    case when exists (select 1 from kickoffs where season = s::text) then 19 else 1 end) $$;
-- letzter Anpfiff des NFL-Teams eines Spielers
create or replace function fl_kick(s int, pid text) returns timestamptz language sql stable security definer set search_path = public as $$
  select max(k.kickoff) from nfl_player p join kickoffs k on k.team = p.team and k.season = s::text where p.id = pid and k.kickoff <= fl_now() $$;
-- Spiel dieser Woche hat begonnen
create or replace function fl_locked(s int, pid text) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from nfl_player p join kickoffs k on k.team = p.team and k.season = s::text and k.week = fl_nfl_week(s) where p.id = pid and k.kickoff <= fl_now()) $$;

create or replace function fl_score(st jsonb, sc jsonb) returns numeric language sql immutable set search_path = public as $$
  select coalesce(sum(case when jsonb_typeof(e.value) = 'number' and jsonb_typeof(sc->e.key) = 'number' then (e.value#>>'{}')::numeric * (sc->>e.key)::numeric end), 0) from jsonb_each(st) e $$;

create or replace function fl_cap(l text) returns int language sql stable security definer set search_path = public as $$ select cardinality(roster_positions) from fl_league where league_id = l $$;
create or replace function fl_act(l text, r int) returns int language sql stable security definer set search_path = public as $$ select count(*)::int from fl_player where league_id = l and roster_id = r and slot = 'act' $$;
create or replace function fl_pname(pid text) returns text language sql stable security definer set search_path = public as $$ select coalesce((select name from nfl_player where id = pid), pid) $$;
create or replace function fl_tname(l text, r int) returns text language sql stable security definer set search_path = public as $$ select name from fl_team where league_id = l and roster_id = r $$;
create or replace function fl_touch(l text) returns void language sql security definer set search_path = public as $$ update fl_league set ver = ver + 1 where league_id = l $$;

create or replace function fl_write(l text, r int, t text, dd jsonb) returns bigint language plpgsql security definer set search_path = public as $$
declare g fl_league; i bigint;
begin
  select * into g from fl_league where league_id = l;
  insert into fl_log(league_id, ts, season, week, actor, roster_id, type, d) values (l, fl_now(), g.season, least(fl_nfl_week(g.season), 18), auth.uid(), r, t, dd) returning id into i;
  perform fl_touch(l); return i;
end $$;
-- Benachrichtigung an ein Team (r) oder an alle (r null), except = Team, das nichts bekommt
create or replace function fl_tell(l text, r int, t text, de text, en text, v text, except_r int default null) returns void language sql security definer set search_path = public as $$
  insert into fl_note(user_id, league_id, type, de, en, view) select user_id, l, t, de, en, v from members
  where league_id = l and (r is null or roster_id = r) and roster_id is distinct from except_r $$;

-- Zugriff
create or replace function fl_me(l text) returns int language plpgsql stable security definer set search_path = public as $$
declare r int; begin perform need_pw(); r := my_roster(l); if r is null then raise exception 'Kein Team in dieser Liga'; end if; return r; end $$;
create or replace function fl_boss(l text) returns void language plpgsql stable security definer set search_path = public as $$
begin perform need_pw(); if not is_commish(l) then raise exception 'Nur für den Kommissar'; end if; end $$;

-- Waiver: nächster Lauf nach einem Zeitpunkt (Berliner Zeit)
create or replace function fl_next_run(l text, a timestamptz) returns timestamptz language sql stable security definer set search_path = public as $$
  select min(t) from (select ((a at time zone 'Europe/Berlin')::date + i + make_interval(hours => g.waiver_hour)) at time zone 'Europe/Berlin' t, ((a at time zone 'Europe/Berlin')::date + i) dd, g.waiver_days wd
    from fl_league g, generate_series(0, 8) i where g.league_id = l) q where t > a and extract(isodow from dd)::int = any(wd) $$;
-- liegt ein freier Spieler auf Waivers? null = sofort frei, sonst Zeitpunkt des nächsten Laufs
create or replace function fl_waiver_until(l text, pid text) returns timestamptz language plpgsql stable security definer set search_path = public as $$
declare g fl_league; u timestamptz;
begin
  select * into g from fl_league where league_id = l;
  if g.waiver_type = 'none' then return null; end if;
  select until into u from fl_waive where league_id = l and player_id = pid and until > fl_now();
  if u is not null then return u; end if;
  if fl_kick(g.season, pid) > g.last_run then return fl_next_run(l, fl_now()); end if;
  return null;
end $$;

-- Kaderbewegungen: einzige Stellen, die fl_player schreiben
create or replace function fl_put(l text, pid text, r int, s text default 'act') returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from nfl_player where id = pid) then raise exception 'Unbekannter Spieler'; end if;
  begin insert into fl_player(league_id, player_id, roster_id, slot, since) values (l, pid, r, s, fl_now());
  exception when unique_violation then raise exception '% ist schon vergeben', fl_pname(pid); end;
  delete from fl_waive where league_id = l and player_id = pid;
end $$;
create or replace function fl_unlineup(l text, pid text, r int) returns void language sql security definer set search_path = public as $$
  update lineups set starters = array_replace(starters, pid, '0') where league_id = l and roster_id = r and pid = any(starters)
    and season = (select season::text from fl_league where league_id = l) and week >= (select fl_nfl_week(season) from fl_league where league_id = l) $$;
create or replace function fl_take(l text, pid text, r int, waive boolean) returns void language plpgsql security definer set search_path = public as $$
declare g fl_league;
begin
  select * into g from fl_league where league_id = l;
  delete from fl_player where league_id = l and player_id = pid and roster_id = r;
  if not found then raise exception '% ist nicht im Kader', fl_pname(pid); end if;
  perform fl_unlineup(l, pid, r);
  if waive and g.waiver_type <> 'none' and g.status = 'active' then
    insert into fl_waive values (l, pid, fl_next_run(l, fl_now() + interval '24 hours')) on conflict (league_id, player_id) do update set until = excluded.until;
  end if;
end $$;

-- Wert je Spieler nach dem Scoring der Liga: Punkte der letzten Saison über dem Ersatzspieler seiner Position
create or replace function fl_refresh_values(l text) returns int language plpgsql security definer set search_path = public as $$
declare g fl_league; s int; n int; sc jsonb;
begin
  select * into g from fl_league where league_id = l;
  select max(season) into s from nfl_stat where week = 0 and kind = 's' and season <= g.season;
  sc := g.scoring || coalesce((select settings->'scoringOverride'->'all' from leagues where league_id = l), '{}');
  delete from fl_value where league_id = l;
  insert into fl_value
  with need as (
    select gr, ceil(sum(w) * g.teams)::int + 1 n from unnest(g.roster_positions) sl, lateral (values
      ('QB', case sl when 'QB' then 1 when 'SUPER_FLEX' then .85 else 0 end), ('RB', case sl when 'RB' then 1 when 'FLEX' then .45 when 'WRRB_FLEX' then .5 when 'SUPER_FLEX' then .05 else 0 end),
      ('WR', case sl when 'WR' then 1 when 'FLEX' then .45 when 'WRRB_FLEX' then .5 when 'REC_FLEX' then .7 when 'SUPER_FLEX' then .1 else 0 end), ('TE', case sl when 'TE' then 1 when 'FLEX' then .1 when 'REC_FLEX' then .3 else 0 end),
      ('K', case sl when 'K' then 1 else 0 end), ('DEF', case sl when 'DEF' then 1 else 0 end),
      ('DL', case when sl in ('DL','DE','DT') then 1 when sl = 'IDP_FLEX' then .3 else 0 end), ('LB', case when sl in ('LB','ILB','OLB') then 1 when sl = 'IDP_FLEX' then .4 else 0 end),
      ('DB', case when sl in ('DB','CB','S','SS','FS') then 1 when sl = 'IDP_FLEX' then .3 else 0 end)) v(gr, w) group by gr having sum(w) > 0),
  pt as (select p.id, p.grp, coalesce(fl_score(t.d, sc), 0) pts, greatest(coalesce((t.d->>'gp')::numeric, 0), 1) gp from nfl_player p left join nfl_stat t on t.player_id = p.id and t.season = s and t.week = 0 and t.kind = 's'
    where p.active and p.grp in (select gr from need) and (p.team is not null or t.d is not null)),
  rk as (select *, row_number() over (partition by grp order by pts desc) rn from pt),
  bl as (select n.gr, coalesce((select r.pts from rk r where r.grp = n.gr and r.rn = n.n), 0) b from need n)
  -- Kicker und DEF: Vorsprung zählt nur halb, sie werden sonst zu früh gezogen
  select l, r.id, round(r.pts, 1), round(r.pts / r.gp, 2), round((r.pts - b.b) * case when r.grp in ('K','DEF') then .3 else 1 end, 1) from rk r join bl b on b.gr = r.grp;
  get diagnostics n = row_count; return n;
end $$;

-- offene Startplätze eines Teams (engste Plätze zuerst besetzt)
create or replace function fl_open_slots(l text, r int) returns text[] language plpgsql stable security definer set search_path = public as $$
declare used text[] := '{}'; o text[] := '{}'; sl text; pid text;
begin
  for sl in select x from fl_league g, unnest(g.roster_positions) x where g.league_id = l and x <> 'BN'
    order by case x when 'SUPER_FLEX' then 4 when 'IDP_FLEX' then 3 when 'FLEX' then 3 when 'REC_FLEX' then 2 when 'WRRB_FLEX' then 2 else 1 end loop
    select p.id into pid from fl_player f join nfl_player p on p.id = f.player_id where f.league_id = l and f.roster_id = r and f.slot <> 'ir' and p.id <> all(used) and fl_fits(sl, p.pos, p.fps) limit 1;
    if pid is null then o := o || sl; else used := used || pid; end if;
  end loop; return o;
end $$;
-- Aufstellung, wenn der Manager nichts gespeichert hat: beste Spieler nach Wert
create or replace function fl_auto_lineup(l text, r int) returns text[] language plpgsql stable security definer set search_path = public as $$
declare rp text[]; res text[]; i int; pid text; k int;
begin
  select array(select x from unnest(roster_positions) x where x <> 'BN') into rp from fl_league where league_id = l;
  res := array_fill('0'::text, array[cardinality(rp)]);
  for k in 1..2 loop for i in 1..cardinality(rp) loop
    if (k = 1) = (rp[i] like '%FLEX') then continue; end if;
    select p.id into pid from fl_player f join nfl_player p on p.id = f.player_id left join fl_value v on v.league_id = l and v.player_id = p.id
      where f.league_id = l and f.roster_id = r and f.slot = 'act' and p.id <> all(res) and fl_fits(rp[i], p.pos, p.fps)
      order by (p.injury in ('IR','Out','PUP','Sus')) nulls first, v.ppg desc nulls last limit 1;
    if pid is not null then res[i] := pid; end if;
  end loop; end loop; return res;
end $$;
-- gültige Aufstellung einer Woche: gespeichert, sonst die letzte frühere, sonst automatisch; nur Spieler, die noch da sind
create or replace function fl_lineup(l text, w int, r int) returns text[] language plpgsql stable security definer set search_path = public as $$
declare st text[]; s int;
begin
  select season into s from fl_league where league_id = l;
  select starters into st from lineups where league_id = l and season = s::text and week <= w and roster_id = r order by week desc limit 1;
  if st is null then return fl_auto_lineup(l, r); end if;
  return array(select case when exists (select 1 from fl_player where league_id = l and roster_id = r and player_id = x and slot = 'act') then x else '0' end from unnest(st) with ordinality u(x, o) order by o);
end $$;
