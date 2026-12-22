-- Liga anlegen, importieren, verwalten, lesen

create or replace function fl_check_cfg(p jsonb) returns void language plpgsql immutable set search_path = public as $$
declare rp text[] := array(select jsonb_array_elements_text(p->'roster_positions')); n int := (p->>'teams')::int;
begin
  if n is null or n not between 2 and 32 or n % 2 = 1 then raise exception 'Bitte eine gerade Zahl von 2 bis 32 Teams wählen'; end if;
  if cardinality(rp) not between 8 and 60 then raise exception 'Der Kader braucht 8 bis 60 Plätze'; end if;
  if exists (select 1 from unnest(rp) x where x <> all(array['QB','RB','WR','TE','K','DEF','FLEX','REC_FLEX','WRRB_FLEX','SUPER_FLEX','DL','LB','DB','IDP_FLEX','DE','DT','CB','S','BN'])) then raise exception 'Unbekannter Kaderplatz'; end if;
  if not ('QB' = any(rp) or 'SUPER_FLEX' = any(rp)) or not (rp && array['DL','LB','DB','IDP_FLEX','DE','DT','CB','S']) then raise exception 'Die Duell-Wertung braucht mindestens einen QB und IDP-Plätze'; end if;
end $$;

-- Spielplan: jeder gegen jeden (Kreisverfahren), danach von vorn
create or replace function fl_make_schedule(l text) returns void language plpgsql security definer set search_path = public as $$
declare g fl_league; a int[]; n int; w int; i int; k int; last int; x int; y int;
begin
  select * into g from fl_league where league_id = l;
  select array_agg(roster_id order by md5(roster_id || l || g.season)) into a from fl_team where league_id = l; n := cardinality(a);
  last := case when g.playoff_start = 0 then 18 else g.playoff_start - 1 end;
  delete from fl_match where league_id = l and season = g.season and week >= g.start_week and not exists (select 1 from fl_week f where f.league_id = l and f.season = g.season and f.week = fl_match.week);
  for w in g.start_week..18 loop
    if w > last then insert into fl_match select l, g.season, w, unnest(a), null on conflict do nothing; continue; end if;
    k := (w - g.start_week) % (n - 1);
    for i in 0..n / 2 - 1 loop
      x := case when i = 0 then a[n] else a[(k + i) % (n - 1) + 1] end; y := a[(k - i + n - 1) % (n - 1) + 1];
      insert into fl_match values (l, g.season, w, x, i + 1), (l, g.season, w, y, i + 1) on conflict do nothing;
    end loop;
  end loop;
end $$;
create or replace function fl_make_picks(l text) returns void language sql security definer set search_path = public as $$
  insert into fl_pick select l, g.season + y, r, t.roster_id, t.roster_id from fl_league g join fl_team t using (league_id), generate_series(0, 3) y, generate_series(1, g.pick_rounds) r
  where g.league_id = l and g.ltype <> 'redraft' and g.pick_rounds > 0 on conflict do nothing $$;

create or replace function fl_new_id() returns text language sql volatile set search_path = public, extensions as $$
  select '99' || lpad((('x' || encode(gen_random_bytes(7), 'hex'))::bit(56)::bigint % 1000000000000)::text, 12, '0') $$;

create or replace function fl_create(p jsonb) returns text language plpgsql security definer set search_path = public as $$
declare l text := fl_new_id(); n int; i int; rp text[]; idp int; g text := left(trim(coalesce(p->>'name', '')), 60);
begin
  perform need_pw(); perform fl_check_cfg(p);
  if g = '' then raise exception 'Bitte einen Liganamen eingeben'; end if;
  if (select count(*) from fl_league f join leagues x using (league_id) where x.commissioner = auth.uid()) >= 10 then raise exception 'Höchstens 10 eigene Ligen je Konto'; end if;
  if jsonb_typeof(p->'scoring') <> 'object' or exists (select 1 from jsonb_each(p->'scoring') e where jsonb_typeof(e.value) <> 'number') then raise exception 'Ungültiges Scoring'; end if;
  n := (p->>'teams')::int; rp := array(select jsonb_array_elements_text(p->'roster_positions'));
  insert into leagues(league_id, name, commissioner, settings) values (l, g, auth.uid(), jsonb_build_object('scoringDecided', true, 'duels', p->'duels', 'scoringOverride', p->'scoringOverride'));
  insert into fl_league(league_id, season, ltype, teams, roster_positions, ir_slots, taxi_slots, scoring, waiver_type, faab_budget, start_week, playoff_teams, playoff_start, pick_rounds)
  values (l, (p->>'season')::int, coalesce(p->>'ltype', 'dynasty'), n, rp, coalesce((p->>'ir_slots')::int, 2), coalesce((p->>'taxi_slots')::int, 0), p->'scoring', coalesce(p->>'waiver_type', 'faab'),
    coalesce((p->>'faab_budget')::int, 100), least(greatest(coalesce((p->>'start_week')::int, 1), 1), 18), coalesce((p->>'playoff_teams')::int, least(n, 8)), coalesce((p->>'playoff_start')::int, 15), coalesce((p->>'pick_rounds')::int, 4));
  for i in 1..n loop insert into fl_team(league_id, roster_id, name, manager, faab, waiver_prio, uid) select l, i, case when i = 1 then coalesce(nullif(left(trim(p->>'team'), 30), ''), 'Team 1') else 'Team ' || i end,
    case when i = 1 then coalesce(nullif(left(trim(p->>'team'), 30), ''), 'Team 1') else 'Team ' || i end, coalesce((p->>'faab_budget')::int, 100), i, 't' || i; end loop;
  insert into members(league_id, user_id, roster_id) values (l, auth.uid(), 1);
  perform fl_make_schedule(l); perform fl_make_picks(l); perform fl_refresh_values(l);
  perform fl_write(l, 1, 'create', jsonb_build_object('name', g)); return l;
end $$;

-- Sleeper-Import, Teil 1: Liga, Teams, Kader, Picks. Die Vorlage bleibt unverändert (Sleeper wird nur gelesen).
create or replace function fl_import(src text, my_rid int) returns text language plpgsql security definer set search_path = public as $$
declare l text := fl_new_id(); b text := 'https://api.sleeper.app/v1/league/' || src; a jsonb; ro jsonb; us jsonb; tp jsonb; x jsonb; s int; n int; m int; st jsonb;
begin
  perform need_pw();
  if src !~ '^[0-9]{6,20}$' then raise exception 'Die Liga-ID besteht nur aus Ziffern'; end if;
  if (select count(*) from fl_league f join leagues z using (league_id) where z.commissioner = auth.uid()) >= 10 then raise exception 'Höchstens 10 eigene Ligen je Konto'; end if;
  a := fl_http(b); if a is null or a = 'null' then raise exception 'Diese Liga-ID gibt es bei Sleeper nicht'; end if;
  ro := fl_http(b || '/rosters'); us := fl_http(b || '/users'); tp := coalesce(fl_http(b || '/traded_picks'), '[]');
  st := a->'settings'; s := (a->>'season')::int; n := (a->>'total_rosters')::int;
  perform fl_check_cfg(jsonb_build_object('teams', n, 'roster_positions', a->'roster_positions'));
  if not exists (select 1 from jsonb_array_elements(ro) r where (r->>'roster_id')::int = my_rid) then raise exception 'Bitte dein Team wählen'; end if;
  insert into leagues(league_id, name, commissioner, settings) values (l, left(a->>'name', 60), auth.uid(), coalesce((select settings - 'scoringDraft' from leagues where league_id = src), '{}'::jsonb) || '{"scoringDecided":true}');
  insert into fl_league(league_id, season, status, ltype, teams, roster_positions, ir_slots, taxi_slots, taxi_exp, scoring, waiver_type, faab_budget, trade_deadline, start_week, playoff_start, playoff_teams, pick_rounds, raw, source_id)
  values (l, s, case when a->>'status' in ('pre_draft','drafting') then 'predraft' else 'active' end, case coalesce((st->>'type')::int, 0) when 2 then 'dynasty' when 1 then 'keeper' else 'redraft' end, n,
    array(select jsonb_array_elements_text(a->'roster_positions')), least(coalesce((st->>'reserve_slots')::int, 0), 10), least(coalesce((st->>'taxi_slots')::int, 0), 10), greatest(coalesce((st->>'taxi_years')::int, 1), 1), a->'scoring_settings',
    case coalesce((st->>'waiver_type')::int, 0) when 2 then 'faab' else 'rolling' end, greatest(coalesce((st->>'waiver_budget')::int, 100), 0), case when (st->>'trade_deadline')::int between 1 and 18 then (st->>'trade_deadline')::int end,
    greatest(coalesce((st->>'start_week')::int, 1), 1), coalesce((st->>'playoff_week_start')::int, 15), coalesce((st->>'playoff_teams')::int, 8), least(greatest(coalesce((st->>'draft_rounds')::int, 4), 1), 10),
    jsonb_build_object('settings', st, 'metadata', a->'metadata'), src);
  for x in select * from jsonb_array_elements(ro) loop
    insert into fl_team(league_id, roster_id, name, manager, division, faab, waiver_prio, uid)
    select l, (x->>'roster_id')::int, left(coalesce(nullif(u->'metadata'->>'team_name', ''), u->>'display_name', 'Team ' || (x->>'roster_id')), 30), left(coalesce(u->>'display_name', 'Team ' || (x->>'roster_id')), 30),
      (x->'settings'->>'division')::int, greatest(coalesce((st->>'waiver_budget')::int, 100) - coalesce((x->'settings'->>'waiver_budget_used')::int, 0), 0), coalesce((x->'settings'->>'waiver_position')::int, (x->>'roster_id')::int), coalesce(x->>'owner_id', 't' || (x->>'roster_id'))
    from (select 1) o left join lateral (select v u from jsonb_array_elements(us) v where v->>'user_id' = x->>'owner_id' limit 1) q on true;
    insert into fl_player(league_id, player_id, roster_id, slot)
    select l, p, (x->>'roster_id')::int, case when coalesce(x->'taxi', '[]') ? p then 'taxi' when coalesce(x->'reserve', '[]') ? p then 'ir' else 'act' end
    from jsonb_array_elements_text(case when jsonb_typeof(x->'players') = 'array' then x->'players' else '[]' end) p where exists (select 1 from nfl_player where id = p) on conflict do nothing;
  end loop;
  insert into members(league_id, user_id, roster_id) values (l, auth.uid(), my_rid);
  perform fl_make_picks(l);
  for x in select * from jsonb_array_elements(tp) loop
    update fl_pick set owner = (x->>'owner_id')::int where league_id = l and season = (x->>'season')::int and round = (x->>'round')::int and orig = (x->>'roster_id')::int; end loop;
  -- Picks der laufenden Saison sind bei einer aktiven Liga schon gezogen
  delete from fl_pick where league_id = l and season = s and a->>'status' not in ('pre_draft','drafting');
  -- letzter planmäßiger Waiver-Lauf: wer seitdem gespielt hat, liegt bis zum nächsten Lauf auf Waivers
  declare a0 timestamptz := fl_now() - interval '8 days'; a1 timestamptz; begin
    for n in 1..10 loop a1 := fl_next_run(l, a0); exit when a1 is null or a1 > fl_now(); a0 := a1; end loop; update fl_league set last_run = a0 where league_id = l; end;
  perform fl_refresh_values(l); perform fl_write(l, my_rid, 'import', jsonb_build_object('from', src)); return l;
end $$;
-- Teil 2: Begegnungen und gespielte Aufstellung einer Woche (wird je Woche einzeln aufgerufen)
create or replace function fl_import_week(l text, w int) returns int language plpgsql security definer set search_path = public as $$
declare g fl_league; m jsonb; x jsonb; n int := 0; cw int;
begin
  perform fl_boss(l); select * into g from fl_league where league_id = l;
  if g.source_id is null or w not between 1 and 18 then raise exception 'Keine Sleeper-Vorlage'; end if;
  if exists (select 1 from fl_week where league_id = l and season = g.season and week = w) then return 0; end if;
  cw := fl_nfl_week(g.season);
  m := fl_http('https://api.sleeper.app/v1/league/' || g.source_id || '/matchups/' || w);
  for x in select * from jsonb_array_elements(case when jsonb_typeof(m) = 'array' then m else '[]' end) loop
    insert into fl_match values (l, g.season, w, (x->>'roster_id')::int, (x->>'matchup_id')::int) on conflict (league_id, season, week, roster_id) do update set mid = excluded.mid;
    if w < cw then
      insert into fl_week values (l, g.season, w, (x->>'roster_id')::int, array(select jsonb_array_elements_text(coalesce(nullif(x->'players', 'null'), '[]'))), array(select jsonb_array_elements_text(coalesce(nullif(x->'starters', 'null'), '[]'))), x->'players_points') on conflict do nothing;
    elsif w = cw then
      insert into lineups(league_id, season, week, roster_id, starters, updated_by) values (l, g.season::text, w, (x->>'roster_id')::int, array(select jsonb_array_elements_text(coalesce(nullif(x->'starters', 'null'), '[]'))), auth.uid()) on conflict do nothing;
    end if; n := n + 1;
  end loop;
  -- in der App gespeicherte Aufstellungen der Vorlage zählen dort statt Sleeper – hier genauso
  insert into lineups(league_id, season, week, roster_id, starters, updated_by) select l, season, week, roster_id, starters, auth.uid() from lineups where league_id = g.source_id and season = g.season::text and week = w
    on conflict (league_id, season, week, roster_id) do update set starters = excluded.starters;
  -- bisherige Transfers ins Protokoll (imp = aus Sleeper, nicht zurückdrehbar)
  if w <= cw then
    m := fl_http('https://api.sleeper.app/v1/league/' || g.source_id || '/transactions/' || w);
    insert into fl_log(league_id, ts, season, week, roster_id, type, d)
    select l, to_timestamp((t->>'status_updated')::bigint / 1000.0), g.season, w, (t->'roster_ids'->>0)::int, t->>'type',
      jsonb_strip_nulls(jsonb_build_object('adds', nullif(t->'adds', 'null'), 'drops', nullif(t->'drops', 'null'), 'roster_ids', t->'roster_ids', 'settings', nullif(t->'settings', 'null'), 'draft_picks', t->'draft_picks', 'waiver_budget', t->'waiver_budget')) || '{"imp":true}'
    from jsonb_array_elements(case when jsonb_typeof(m) = 'array' then m else '[]' end) t where t->>'status' = 'complete' and t->>'type' in ('waiver','free_agent','trade','commissioner') order by (t->>'status_updated')::bigint;
  end if;
  if w < cw then update fl_league set frozen_week = greatest(frozen_week, w) where league_id = l; end if;
  perform fl_touch(l); return n;
end $$;

-- abgeschlossene Wochen einfrieren
create or replace function fl_freeze(l text) returns void language plpgsql security definer set search_path = public as $$
declare g fl_league; cw int; w int;
begin
  select * into g from fl_league where league_id = l for update; if g.status <> 'active' then return; end if;
  cw := fl_nfl_week(g.season);
  for w in greatest(g.start_week, g.frozen_week + 1)..least(cw - 1, 18) loop
    insert into fl_week select l, g.season, w, t.roster_id, array(select player_id from fl_player f where f.league_id = l and f.roster_id = t.roster_id), fl_lineup(l, w, t.roster_id), null from fl_team t where t.league_id = l on conflict do nothing;
    insert into lineups(league_id, season, week, roster_id, starters, updated_by) select l, g.season::text, w, f.roster_id, f.starters, (select commissioner from leagues where league_id = l) from fl_week f where f.league_id = l and f.season = g.season and f.week = w on conflict do nothing;
  end loop;
  if cw - 1 > g.frozen_week then update fl_league set frozen_week = least(cw - 1, 18), ver = ver + 1 where league_id = l; end if;
end $$;

-- Antworten im Format der Sleeper-API: damit rechnet der bestehende Kern ohne Änderung. Öffentlich lesbar wie bei Sleeper, ohne E-Mail-Adressen.
create or replace function fl_api(l text, path text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare g fl_league; w int; cw int; raws jsonb;
begin
  select * into g from fl_league where league_id = l; if not found then return null; end if;
  if path = 'league' then
    raws := coalesce(g.raw->'settings', '{}');
    return jsonb_build_object('league_id', l, 'name', (select name from leagues where league_id = l), 'season', g.season::text, 'sport', 'nfl', 'own', true, 'fl_status', g.status,
      'status', case g.status when 'active' then 'in_season' when 'predraft' then 'pre_draft' else g.status end, 'total_rosters', g.teams, 'roster_positions', to_jsonb(g.roster_positions), 'scoring_settings', g.scoring, 'metadata', g.raw->'metadata',
      'settings', raws || jsonb_build_object('type', case g.ltype when 'dynasty' then 2 when 'keeper' then 1 else 0 end, 'playoff_week_start', g.playoff_start, 'playoff_teams', g.playoff_teams, 'start_week', g.start_week,
        'reserve_slots', g.ir_slots, 'taxi_slots', g.taxi_slots, 'waiver_budget', g.faab_budget, 'waiver_type', case g.waiver_type when 'faab' then 2 else 0 end, 'num_teams', g.teams));
  elsif path = 'users' then
    return (select jsonb_agg(jsonb_build_object('user_id', uid, 'display_name', manager, 'metadata', jsonb_build_object('team_name', name)) order by roster_id) from fl_team where league_id = l);
  elsif path = 'rosters' then
    cw := least(fl_nfl_week(g.season), 18);
    return (select jsonb_agg(jsonb_build_object('roster_id', t.roster_id, 'owner_id', t.uid, 'league_id', l, 'starters', to_jsonb(fl_lineup(l, cw, t.roster_id)),
      'players', coalesce((select jsonb_agg(player_id order by player_id) from fl_player where league_id = l and roster_id = t.roster_id), '[]'),
      'reserve', (select jsonb_agg(player_id order by player_id) from fl_player where league_id = l and roster_id = t.roster_id and slot = 'ir'), 'taxi', (select jsonb_agg(player_id order by player_id) from fl_player where league_id = l and roster_id = t.roster_id and slot = 'taxi'),
      'settings', jsonb_strip_nulls(jsonb_build_object('division', t.division, 'waiver_position', t.waiver_prio, 'waiver_budget_used', g.faab_budget - t.faab))) order by t.roster_id) from fl_team t where t.league_id = l);
  elsif path ~ '^matchups/w?[0-9]+$' then
    w := substring(path from '[0-9]+$')::int; if w not between 1 and 18 then return '[]'; end if;
    return coalesce((select jsonb_agg(jsonb_build_object('roster_id', q.roster_id, 'matchup_id', q.mid, 'starters', to_jsonb(q.st), 'players', to_jsonb(q.pl), 'players_points', q.pp,
        'points', coalesce((select round(sum((q.pp->>x)::numeric), 2) from unnest(q.st) x), 0)) order by q.roster_id)
      from (select z.*, coalesce(z.points, (select jsonb_object_agg(pid, round(coalesce(fl_score(s.d, g.scoring), 0), 2)) from unnest(z.pl) pid left join nfl_stat s on s.season = g.season and s.week = w and s.kind = 's' and s.player_id = pid), '{}') pp
        from (select m.roster_id, m.mid, f.points, coalesce(f.starters, fl_lineup(l, w, m.roster_id)) st, coalesce(f.players, array(select player_id from fl_player p where p.league_id = l and p.roster_id = m.roster_id order by 1)) pl
          from fl_match m left join fl_week f using (league_id, season, week, roster_id) where m.league_id = l and m.season = g.season and m.week = w and w >= g.start_week) z) q), '[]');
  elsif path ~ '^(tx|transactions)/w?[0-9]+$' then
    w := substring(path from '[0-9]+$')::int;
    return coalesce((select jsonb_agg(jsonb_build_object('type', type, 'status', 'complete', 'leg', week, 'created', (extract(epoch from ts) * 1000)::bigint, 'status_updated', (extract(epoch from ts) * 1000)::bigint) || d order by id desc)
      from fl_log where league_id = l and season = g.season and week = w and type in ('waiver','free_agent','trade','commissioner')), '[]');
  end if; return null;
end $$;
-- NFL-Daten aus der eigenen Datenbank (Rückfall, wenn Sleeper nicht antwortet)
create or replace function nfl_week(s int, w int, k text) returns jsonb language sql stable security definer set search_path = public as $$ select jsonb_object_agg(player_id, d) from nfl_stat where season = s and week = w and kind = k $$;

-- alles für die Liga-Ansicht
create or replace function fl_state(l text) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare g fl_league; r int; cw int; d fl_draft;
begin
  perform need_pw(); if not is_member(l) then raise exception 'Kein Team in dieser Liga'; end if;
  select * into g from fl_league where league_id = l; r := my_roster(l); cw := fl_nfl_week(g.season);
  select * into d from fl_draft where league_id = l order by id desc limit 1;
  return jsonb_build_object('ver', g.ver, 'now', fl_now(), 'week', cw, 'me', r, 'boss', is_commish(l), 'name', (select name from leagues where league_id = l),
    'cfg', to_jsonb(g) - 'raw' - 'scoring', 'cap', fl_cap(l), 'nextRun', fl_next_run(l, fl_now()),
    'teams', (select jsonb_agg(jsonb_build_object('id', t.roster_id, 'name', t.name, 'mgr', t.manager, 'faab', t.faab, 'prio', t.waiver_prio, 'auto', t.autopick, 'on', exists (select 1 from members m where m.league_id = l and m.roster_id = t.roster_id)) order by t.roster_id) from fl_team t where t.league_id = l),
    'roster', coalesce((select jsonb_agg(jsonb_build_array(f.player_id, f.roster_id, f.slot, f.taxi_done) order by f.since, f.player_id) from fl_player f where f.league_id = l), '[]'),
    'locked', coalesce((select jsonb_agg(k.team) from kickoffs k where k.season = g.season::text and k.week = cw and k.kickoff <= fl_now()), '[]'),
    -- Teams, deren Spieler seit dem letzten Waiver-Lauf gespielt haben: freie Spieler liegen auf Waivers
    'wvTeams', case when g.waiver_type = 'none' then '[]' else coalesce((select jsonb_agg(distinct k.team) from kickoffs k where k.season = g.season::text and k.kickoff <= fl_now() and k.kickoff > g.last_run), '[]') end,
    'waive', coalesce((select jsonb_object_agg(player_id, until) from fl_waive where league_id = l and until > fl_now()), '{}'),
    'picks', coalesce((select jsonb_agg(jsonb_build_array(p.season, p.round, p.orig, p.owner) order by p.season, p.round, p.orig) from fl_pick p where p.league_id = l), '[]'),
    'claims', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'add', c.add_id, 'drop', c.drop_id, 'bid', c.bid, 'prio', c.prio, 'status', c.status, 'note', c.note, 'at', coalesce(c.done_at, c.created_at)) order by c.status <> 'open', c.prio, c.id desc)
      from (select * from fl_claim where league_id = l and roster_id = r and (status = 'open' or done_at > fl_now() - interval '14 days') order by id desc limit 40) c), '[]'),
    'trades', coalesce((select jsonb_agg(to_jsonb(t) order by t.id desc) from (select * from fl_trade where league_id = l and (r = any(teams) or status in ('review','done','vetoed')) order by id desc limit 40) t), '[]'),
    'log', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'ts', x.ts, 'r', x.roster_id, 'type', x.type, 'd', x.d) order by x.ts desc, x.id desc) from (select * from fl_log where league_id = l order by ts desc, id desc limit 80) x), '[]'),
    'draft', case when d.id is null then null else to_jsonb(d) end,
    'unread', (select count(*) from fl_note where user_id = auth.uid() and league_id = l and read_at is null));
end $$;
create or replace function fl_values(l text) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin perform need_pw(); if not is_member(l) then raise exception 'Kein Team in dieser Liga'; end if;
  return (select jsonb_agg(jsonb_build_array(player_id, pts, ppg, val) order by val desc) from fl_value where league_id = l); end $$;
create or replace function fl_ver(l text) returns bigint language sql stable security definer set search_path = public as $$ select ver from fl_league where league_id = l and is_member(l) $$;

create or replace function fl_team_edit(l text, r int, n text, m text) returns void language plpgsql security definer set search_path = public as $$
begin
  perform need_pw(); if my_roster(l) is distinct from r and not is_commish(l) then raise exception 'Das ist nicht dein Team'; end if;
  n := left(trim(n), 30); m := left(trim(m), 30); if n = '' or m = '' then raise exception 'Bitte einen Namen eingeben'; end if;
  if exists (select 1 from fl_team where league_id = l and roster_id <> r and lower(manager) = lower(m)) then raise exception 'Diesen Managernamen gibt es in der Liga schon'; end if;
  update fl_team set name = n, manager = m where league_id = l and roster_id = r; perform fl_touch(l);
end $$;

-- Kommissar: Einstellungen. Kaderplätze und Teamzahl nur vor dem Draft
create or replace function fl_c_settings(l text, p jsonb) returns void language plpgsql security definer set search_path = public as $$
declare g fl_league; old jsonb;
begin
  perform fl_boss(l); select * into g from fl_league where league_id = l for update; old := to_jsonb(g);
  if p ? 'roster_positions' and to_jsonb(g.roster_positions) <> p->'roster_positions' then
    if g.status = 'drafting' then raise exception 'Während des Drafts sind die Kaderplätze fest'; end if;
    perform fl_check_cfg(jsonb_build_object('teams', g.teams, 'roster_positions', p->'roster_positions')); end if;
  if p ? 'waiver_days' and (jsonb_array_length(p->'waiver_days') = 0 or exists (select 1 from jsonb_array_elements_text(p->'waiver_days') x where x::int not between 1 and 7)) then raise exception 'Bitte mindestens einen Waiver-Tag wählen'; end if;
  update fl_league set
    roster_positions = case when p ? 'roster_positions' then array(select jsonb_array_elements_text(p->'roster_positions')) else roster_positions end,
    ir_slots = coalesce((p->>'ir_slots')::int, ir_slots), taxi_slots = coalesce((p->>'taxi_slots')::int, taxi_slots), taxi_exp = coalesce((p->>'taxi_exp')::int, taxi_exp),
    waiver_type = coalesce(p->>'waiver_type', waiver_type), waiver_days = case when p ? 'waiver_days' then array(select jsonb_array_elements_text(p->'waiver_days')::int) else waiver_days end, waiver_hour = coalesce((p->>'waiver_hour')::int, waiver_hour),
    trade_review = coalesce(p->>'trade_review', trade_review), trade_hours = coalesce((p->>'trade_hours')::int, trade_hours),
    trade_deadline = case when p ? 'trade_deadline' then (p->>'trade_deadline')::int else trade_deadline end where league_id = l;
  if p ? 'name' and trim(p->>'name') <> '' then update leagues set name = left(trim(p->>'name'), 60) where league_id = l; end if;
  if p ? 'roster_positions' then perform fl_refresh_values(l); end if;
  perform fl_write(l, my_roster(l), 'settings', p);
  perform fl_tell(l, null, 'settings', 'Der Kommissar hat die Liga-Einstellungen geändert.', 'The commissioner changed the league settings.', 'liga', my_roster(l));
end $$;
-- Kommissar: Spieler einem Team geben (r) oder freistellen (r null)
create or replace function fl_c_move(l text, pid text, r int) returns void language plpgsql security definer set search_path = public as $$
declare o int; s text := 'act';
begin
  perform fl_boss(l); perform 1 from fl_league where league_id = l for update;
  select roster_id into o from fl_player where league_id = l and player_id = pid;
  if o is not distinct from r then raise exception 'Der Spieler ist schon dort'; end if;
  if o is not null then perform fl_take(l, pid, o, false); end if;
  if r is not null then perform fl_put(l, pid, r, s); end if;
  perform fl_write(l, coalesce(r, o), 'commissioner', jsonb_build_object('adds', case when r is null then '{}' else jsonb_build_object(pid, r) end, 'drops', case when o is null then '{}' else jsonb_build_object(pid, o) end));
  perform fl_tell(l, x, 'roster', 'Kommissar: ' || fl_pname(pid) || ' → ' || coalesce(fl_tname(l, r), 'freie Spieler') || '.', 'Commissioner: ' || fl_pname(pid) || ' → ' || coalesce(fl_tname(l, r), 'free agents') || '.', 'kader', my_roster(l)) from unnest(array[o, r]) x where x is not null;
end $$;
create or replace function fl_c_faab(l text, r int, v int) returns void language plpgsql security definer set search_path = public as $$
begin perform fl_boss(l); if v not between 0 and 100000 then raise exception 'Ungültiger Betrag'; end if; update fl_team set faab = v where league_id = l and roster_id = r; perform fl_write(l, r, 'faab', jsonb_build_object('to', v)); end $$;
-- Kommissar: letzte Kaderbewegung eines Protokolleintrags zurückdrehen (neuer Eintrag, der alte bleibt)
create or replace function fl_c_undo(l text, i bigint) returns void language plpgsql security definer set search_path = public as $$
declare e fl_log; k text; v int; cur int; ad jsonb; dr jsonb; it jsonb;
begin
  perform fl_boss(l); perform 1 from fl_league where league_id = l for update;
  select * into e from fl_log where id = i and league_id = l;
  if e.id is null or e.d ? 'imp' or e.type not in ('waiver','free_agent','trade','commissioner','drop') then raise exception 'Dieser Eintrag kann nicht zurückgedreht werden'; end if;
  if exists (select 1 from fl_log where league_id = l and type = 'commissioner' and (d->>'undo')::bigint = i) then raise exception 'Schon zurückgedreht'; end if;
  ad := coalesce(e.d->'adds', '{}'); dr := coalesce(e.d->'drops', '{}');
  for k, v in select key, value::int from jsonb_each_text(ad) loop
    select roster_id into cur from fl_player where league_id = l and player_id = k;
    if cur is distinct from v then raise exception '% wurde danach schon weiterbewegt', fl_pname(k); end if;
  end loop;
  for k in select key from jsonb_each_text(dr) where not ad ? key loop
    if exists (select 1 from fl_player where league_id = l and player_id = k) then raise exception '% wurde danach schon weiterbewegt', fl_pname(k); end if;
  end loop;
  for k, v in select key, value::int from jsonb_each_text(ad) loop perform fl_take(l, k, v, false); end loop;
  for k, v in select key, value::int from jsonb_each_text(dr) loop perform fl_put(l, k, v, 'act'); end loop;
  for it in select * from jsonb_array_elements(coalesce(e.d->'items', '[]')) loop
    if it->>'k' = 'pick' then update fl_pick set owner = (it->>'from')::int where league_id = l and season = (it->>'season')::int and round = (it->>'round')::int and orig = (it->>'orig')::int and owner = (it->>'to')::int; if not found then raise exception 'Ein Pick wurde danach schon weiterbewegt'; end if;
    elsif it->>'k' = 'faab' then update fl_team set faab = greatest(faab + case roster_id when (it->>'from')::int then 1 else -1 end * (it->>'amt')::int, 0) where league_id = l and roster_id in ((it->>'from')::int, (it->>'to')::int); end if;
  end loop;
  if e.type = 'waiver' and e.d->'settings'->>'waiver_bid' is not null then update fl_team set faab = faab + (e.d->'settings'->>'waiver_bid')::int where league_id = l and roster_id = e.roster_id; end if;
  perform fl_write(l, e.roster_id, 'commissioner', jsonb_build_object('adds', dr, 'drops', ad, 'undo', i));
  perform fl_tell(l, null, 'roster', 'Der Kommissar hat eine Kaderbewegung zurückgedreht.', 'The commissioner reverted a roster move.', 'liga', my_roster(l));
end $$;
-- Neue Saison (Dynasty/Keeper: Kader bleiben; Redraft: Kader leer)
create or replace function fl_c_newseason(l text) returns void language plpgsql security definer set search_path = public as $$
declare g fl_league;
begin
  perform fl_boss(l); select * into g from fl_league where league_id = l for update;
  if g.status = 'active' and fl_nfl_week(g.season) < 19 then raise exception 'Die Saison läuft noch'; end if;
  if g.status not in ('active','complete') then raise exception 'Zuerst muss der Draft abgeschlossen sein'; end if;
  perform fl_freeze(l); perform fl_snapshot(l);
  update fl_claim set status = 'cancelled', done_at = fl_now() where league_id = l and status = 'open';
  update fl_trade set status = 'cancelled', done_at = fl_now() where league_id = l and status in ('open','review');
  update fl_league set season = season + 1, start_week = 1, frozen_week = 0, last_run = fl_now(), status = case when ltype = 'redraft' then 'predraft' else 'active' end where league_id = l;
  if g.ltype = 'redraft' then delete from fl_player where league_id = l; end if;
  update fl_team set faab = g.faab_budget where league_id = l; delete from fl_waive where league_id = l;
  delete from fl_pick where league_id = l and season <= g.season;
  perform fl_make_schedule(l); perform fl_make_picks(l); perform fl_refresh_values(l);
  perform fl_write(l, null, 'season', jsonb_build_object('season', g.season + 1));
  perform fl_tell(l, null, 'season', 'Die Saison ' || g.season + 1 || ' ist eröffnet.', 'The ' || g.season + 1 || ' season is open.', 'kader');
end $$;

-- Sicherung: täglicher Stand je Liga (14 Tage), Wiederherstellen durch den Kommissar
create or replace function fl_export(l text) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('v', 1, 'at', fl_now(), 'league', to_jsonb(g), 'teams', (select jsonb_agg(to_jsonb(t)) from fl_team t where t.league_id = l), 'players', coalesce((select jsonb_agg(to_jsonb(p)) from fl_player p where p.league_id = l), '[]'),
    'picks', coalesce((select jsonb_agg(to_jsonb(p)) from fl_pick p where p.league_id = l), '[]'), 'weeks', coalesce((select jsonb_agg(to_jsonb(w)) from fl_week w where w.league_id = l and w.season = g.season), '[]')) from fl_league g where g.league_id = l $$;
create or replace function fl_snapshot(l text) returns void language plpgsql security definer set search_path = public as $$
begin
  insert into fl_backup values (l, (fl_now() at time zone 'Europe/Berlin')::date, fl_export(l) - 'weeks') on conflict (league_id, day) do update set d = excluded.d;
  delete from fl_backup where league_id = l and day < (fl_now() at time zone 'Europe/Berlin')::date - 14;
end $$;
create or replace function fl_c_export(l text) returns jsonb language plpgsql stable security definer set search_path = public as $$ begin perform fl_boss(l); return fl_export(l); end $$;
create or replace function fl_c_backups(l text) returns jsonb language plpgsql stable security definer set search_path = public as $$ begin perform fl_boss(l); return (select coalesce(jsonb_agg(day order by day desc), '[]') from fl_backup where league_id = l); end $$;
create or replace function fl_c_restore(l text, dd date) returns void language plpgsql security definer set search_path = public as $$
declare b jsonb; g fl_league;
begin
  perform fl_boss(l); select * into g from fl_league where league_id = l for update; select d into b from fl_backup where league_id = l and day = dd;
  if b is null then raise exception 'Keine Sicherung von diesem Tag'; end if;
  if (b->'league'->>'season')::int <> g.season then raise exception 'Diese Sicherung gehört zu einer anderen Saison'; end if;
  if g.status = 'drafting' then raise exception 'Während des Drafts nicht möglich'; end if;
  delete from fl_player where league_id = l;
  insert into fl_player select x.* from jsonb_populate_recordset(null::fl_player, b->'players') x;
  delete from fl_pick where league_id = l; insert into fl_pick select x.* from jsonb_populate_recordset(null::fl_pick, b->'picks') x;
  update fl_team t set faab = (x->>'faab')::int, waiver_prio = (x->>'waiver_prio')::int from jsonb_array_elements(b->'teams') x where t.league_id = l and t.roster_id = (x->>'roster_id')::int;
  update fl_trade set status = 'void', done_at = fl_now() where league_id = l and status in ('open','review');
  perform fl_write(l, null, 'restore', jsonb_build_object('day', dd));
  perform fl_tell(l, null, 'roster', 'Der Kommissar hat die Kader vom ' || to_char(dd, 'DD.MM.') || ' wiederhergestellt.', 'The commissioner restored the rosters from ' || to_char(dd, 'Mon DD') || '.', 'kader');
end $$;
