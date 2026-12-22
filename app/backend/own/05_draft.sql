-- Draft: Uhr auf dem Server. Jede Abfrage und jede Minute der Zeitplaner rufen fl_d_tick auf; abgelaufene Picks macht der Autopick.

-- Ende der Bedenkzeit; Nachtruhe (Berliner Zeit) zählt nicht
create or replace function fl_d_end(a timestamptz, secs int, q1 int, q2 int) returns timestamptz language plpgsql immutable set search_path = public as $$
declare t timestamp := a at time zone 'Europe/Berlin'; rem interval := make_interval(secs => secs); q timestamp; h int; i int := 0;
begin
  if q1 is null or q2 is null or q1 = q2 then return a + rem; end if;
  loop i := i + 1; exit when i > 60; h := extract(hour from t);
    if (q1 < q2 and h >= q1 and h < q2) or (q1 > q2 and (h >= q1 or h < q2)) then t := date_trunc('day', t) + make_interval(hours => q2) + case when q1 > q2 and h >= q1 then interval '1 day' else interval '0' end; end if;
    q := date_trunc('day', t) + make_interval(hours => q1); if q <= t then q := q + interval '1 day'; end if;
    if t + rem <= q then return (t + rem) at time zone 'Europe/Berlin'; end if; rem := rem - (q - t); t := q;
  end loop; return (t + rem) at time zone 'Europe/Berlin';
end $$;

create or replace function fl_d_pool(g fl_league, d fl_draft, pid text) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from nfl_player p where p.id = pid and p.active and exists (select 1 from unnest(g.roster_positions) x where x <> 'BN' and fl_fits(x, p.pos, p.fps))
    and case d.pool when 'rookies' then coalesce(p.exp, 0) = 0 when 'vets' then coalesce(p.exp, 1) > 0 else true end)
    and not exists (select 1 from fl_player where league_id = g.league_id and player_id = pid) $$;
create or replace function fl_d_best(g fl_league, d fl_draft, r int) returns text language plpgsql stable security definer set search_path = public as $$
declare pid text; o text[]; rest int; must boolean; ok text[]; c record;
begin
  select x into pid from fl_queue q, unnest(q.ids) with ordinality u(x, n) where q.draft_id = d.id and q.roster_id = r and fl_d_pool(g, d, x) order by n limit 1;
  if pid is not null then return pid; end if;
  o := fl_open_slots(g.league_id, r);
  rest := case when d.mode = 'auction' then d.rounds - (select count(*) from fl_draft_pick where draft_id = d.id and roster_id = r) else (select count(*) from fl_draft_pick where draft_id = d.id and roster_id = r and player_id is null) end;
  -- Startplätze gehen vor, wenn die restlichen Picks gerade dafür reichen; sonst bester Wert mit Obergrenze je Position.
  -- Kandidaten in Wert-Reihenfolge durchgehen und beim ersten passenden aufhören (statt alle Spieler zu prüfen)
  must := cardinality(o) >= rest;
  if d.kind <> 'rookie' then
    select array_agg(gr) into ok from unnest(array['QB','RB','WR','TE','K','DEF','DL','LB','DB']) gr
      where (select count(*) from fl_player f join nfl_player z on z.id = f.player_id where f.league_id = g.league_id and f.roster_id = r and z.grp = gr)
        < (select count(*) from unnest(g.roster_positions) x where x <> 'BN' and fl_fits(x, gr, array[gr])) * case when gr in ('K','DEF') then 1 else 2 end + case when gr in ('K','DEF') then 0 else 1 end;
  end if;
  for c in select p.id, p.pos, p.fps from fl_value v join nfl_player p on p.id = v.player_id where v.league_id = g.league_id and p.active and (ok is null or p.grp = any(ok))
      and (d.pool = 'all' or (d.pool = 'rookies') = (coalesce(p.exp, 0) = 0)) and not exists (select 1 from fl_player f where f.league_id = g.league_id and f.player_id = p.id) order by v.val desc, p.rank nulls last, p.id loop
    if must and not exists (select 1 from unnest(o) x where fl_fits(x, c.pos, c.fps)) then continue; end if;
    if fl_d_pool(g, d, c.id) then return c.id; end if;
  end loop;
  for c in select p.id from nfl_player p where p.active and p.grp is not null and not exists (select 1 from fl_player f where f.league_id = g.league_id and f.player_id = p.id) order by (p.team is null), p.rank nulls last, p.id loop
    if fl_d_pool(g, d, c.id) then return c.id; end if;
  end loop;
  return pid;
end $$;

create or replace function fl_d_left(d fl_draft, r int) returns int language sql stable security definer set search_path = public as $$ select d.budget - coalesce(sum(amount), 0)::int from fl_draft_pick where draft_id = d.id and roster_id = r $$;
create or replace function fl_d_max(d fl_draft, r int) returns int language sql stable security definer set search_path = public as $$
  select case when n >= d.rounds then 0 else fl_d_left(d, r) - (d.rounds - n - 1) end from (select count(*)::int n from fl_draft_pick where draft_id = d.id and roster_id = r) q $$;
-- wer ist gerade dran (Auktion: wer nominiert)
create or replace function fl_d_turn(d fl_draft) returns int language plpgsql stable security definer set search_path = public as $$
declare i int; r int;
begin
  if d.mode <> 'auction' then return (select roster_id from fl_draft_pick where draft_id = d.id and no = d.cur); end if;
  if d.nom_player is not null then return null; end if;
  for i in 0..cardinality(d.ord) - 1 loop r := d.ord[(d.cur - 1 + i) % cardinality(d.ord) + 1]; if (select count(*) from fl_draft_pick where draft_id = d.id and roster_id = r) < d.rounds then return r; end if; end loop; return null;
end $$;
create or replace function fl_d_finish(did bigint) returns void language plpgsql security definer set search_path = public as $$
declare d fl_draft; g fl_league;
begin
  update fl_draft set status = 'done', deadline = null, rev = rev + 1 where id = did returning * into d; select * into g from fl_league where league_id = d.league_id;
  update fl_league set status = 'active', last_run = fl_now(), start_week = case when d.kind = 'startup' and frozen_week = 0 then least(greatest(start_week, fl_nfl_week(season)), 18) else start_week end where league_id = d.league_id;
  if d.kind = 'startup' then delete from fl_match where league_id = d.league_id and season = d.season; perform fl_make_schedule(d.league_id); 
    delete from fl_pick where league_id = d.league_id and season = d.season; -- mit dem Startup-Draft sind die Picks dieser Saison verbraucht
  else delete from fl_pick where league_id = d.league_id and season = d.season; end if;
  perform fl_write(d.league_id, null, 'draft_done', jsonb_build_object('draft', did));
  perform fl_tell(d.league_id, null, 'draft', 'Der Draft ist beendet. Stell jetzt dein Team auf.', 'The draft is complete. Set your lineup now.', 'kader');
end $$;
create or replace function fl_d_isauto(l text, r int) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select autopick or not exists (select 1 from members m where m.league_id = l and m.roster_id = r) from fl_team where league_id = l and roster_id = r), false) $$;
-- nächsten Pick anzeigen und Uhr stellen
create or replace function fl_d_next(did bigint) returns void language plpgsql security definer set search_path = public as $$
declare d fl_draft; r int; a boolean; s int;
begin
  select * into d from fl_draft where id = did;
  if d.mode <> 'auction' then
    select min(no) into r from fl_draft_pick where draft_id = did and player_id is null and no >= d.cur;
    if r is null then perform fl_d_finish(did); return; end if; d.cur := r;
  end if;
  update fl_draft set cur = d.cur where id = did; r := fl_d_turn(d);
  if r is null and d.nom_player is null then perform fl_d_finish(did); return; end if;
  a := fl_d_isauto(d.league_id, r);
  s := case when a then least(3, d.secs) else d.secs end;
  update fl_draft set deadline = case when status = 'live' then case when a then fl_now() + make_interval(secs => s) else fl_d_end(fl_now(), s, quiet_from, quiet_to) end end, left_secs = s, rev = rev + 1 where id = did;
  if d.status = 'live' and not a then perform fl_tell(d.league_id, r, 'turn', case when d.mode = 'auction' then 'Draft: Du bist mit Nominieren dran.' else 'Draft: Du bist dran (Pick ' || d.cur || ').' end, case when d.mode = 'auction' then 'Draft: Your turn to nominate.' else 'Draft: You are on the clock (pick ' || d.cur || ').' end, 'draft'); end if;
end $$;
create or replace function fl_d_assign(did bigint, pid text, r int, isauto boolean, amt int default null) returns void language plpgsql security definer set search_path = public as $$
declare d fl_draft; g fl_league; i int;
begin
  select * into d from fl_draft where id = did; select * into g from fl_league where league_id = d.league_id;
  if pid is null or not fl_d_pool(g, d, pid) then raise exception '% ist nicht mehr verfügbar', coalesce(fl_pname(pid), 'Spieler'); end if;
  perform fl_put(d.league_id, pid, r);
  if d.kind = 'rookie' and (select count(*) from fl_player where league_id = d.league_id and roster_id = r and slot = 'taxi') < g.taxi_slots then update fl_player set slot = 'taxi' where league_id = d.league_id and player_id = pid; end if;
  if d.mode = 'auction' then
    select count(*) + 1 into i from fl_draft_pick where draft_id = did;
    insert into fl_draft_pick values (did, i, 1 + (i - 1) / cardinality(d.ord), 1, r, r, pid, amt, isauto, fl_now());
    update fl_draft set nom_player = null, nom_bid = null, nom_team = null, nom_by = null, cur = cur + 1 where id = did;
  else
    update fl_draft_pick set player_id = pid, auto = isauto, at = fl_now() where draft_id = did and no = d.cur and player_id is null; if not found then raise exception 'Dieser Pick ist schon gemacht'; end if;
    update fl_draft set cur = cur + 1 where id = did;
  end if;
  perform fl_d_next(did);
end $$;
-- fast (Zeitplaner): Teams mit Autopick sofort ziehen lassen, damit ein Draft auch ohne Zuschauer vorankommt
create or replace function fl_d_tick(did bigint, fast boolean default false) returns void language plpgsql security definer set search_path = public as $$
declare d fl_draft; g fl_league; r int; i int := 0; pid text;
begin
  -- ohne Sperre vorprüfen: die meisten Abfragen haben nichts zu tun
  if not exists (select 1 from fl_draft where id = did and ((status = 'live' and (deadline <= fl_now() or fast)) or (status = 'pre' and start_at <= fl_now()))) then return; end if;
  select * into d from fl_draft where id = did for update skip locked; if d.id is null then return; end if;
  if d.status = 'pre' then perform fl_d_go(did); return; end if;
  select * into g from fl_league where league_id = d.league_id;
  while d.status = 'live' and i < case when fast then 30 else 8 end and (d.deadline <= fl_now() or (fast and d.nom_player is null and fl_d_isauto(d.league_id, fl_d_turn(d)))) loop i := i + 1;
    if d.mode = 'auction' and d.nom_player is not null then perform fl_d_assign(did, d.nom_player, d.nom_team, false, d.nom_bid);
    elsif d.mode = 'auction' then r := fl_d_turn(d); pid := fl_d_best(g, d, r); update fl_draft set nom_player = pid, nom_bid = 1, nom_team = r, nom_by = r, deadline = fl_now() + make_interval(secs => d.secs), rev = rev + 1 where id = did;
    else r := fl_d_turn(d); perform fl_d_assign(did, fl_d_best(g, d, r), r, true); end if;
    select * into d from fl_draft where id = did;
  end loop;
end $$;

create or replace function fl_d_create(l text, p jsonb) returns bigint language plpgsql security definer set search_path = public as $$
declare g fl_league; i bigint; o int[]; n int; rd int; mo text := p->>'mode'; ki text := p->>'kind'; no int := 0; r int; s int; sl int; rev boolean; se int;
begin
  perform fl_boss(l); select * into g from fl_league where league_id = l for update; n := g.teams;
  if exists (select 1 from fl_draft where league_id = l and status <> 'done') then raise exception 'Es ist schon ein Draft angelegt'; end if;
  if ki = 'startup' and g.status <> 'predraft' then raise exception 'Der Startup-Draft ist nur vor der ersten Saison möglich'; end if;
  if ki = 'rookie' and (g.status <> 'active' or g.ltype = 'redraft') then raise exception 'Der Rookie-Draft kommt nach dem Startup-Draft'; end if;
  if ki = 'rookie' and mo = 'auction' then raise exception 'Der Rookie-Draft läuft über Picks, nicht als Auktion'; end if;
  o := array(select jsonb_array_elements_text(p->'ord')::int);
  if cardinality(o) <> n or (select count(distinct x) from unnest(o) x join fl_team t on t.league_id = l and t.roster_id = x) <> n then raise exception 'Die Draft-Reihenfolge ist unvollständig'; end if;
  se := g.season; if ki = 'rookie' then select min(season) into se from fl_pick where league_id = l; if se is null then raise exception 'Es gibt keine Rookie-Picks'; end if; end if;
  rd := case when ki = 'rookie' then (select max(round) from fl_pick where league_id = l and season = se) else cardinality(g.roster_positions) end;
  if ki = 'startup' and p->>'rounds' is not null then rd := (p->>'rounds')::int; if rd not between 1 and cardinality(g.roster_positions) then raise exception 'Höchstens so viele Runden wie Kaderplätze'; end if; end if;
  if mo = 'auction' and coalesce((p->>'budget')::int, 200) < rd then raise exception 'Das Auktionsbudget muss mindestens 1 je Kaderplatz betragen'; end if;
  insert into fl_draft(league_id, season, kind, mode, rounds, secs, pool, ord, budget, quiet_from, quiet_to, start_at) values (l, se, ki, mo, rd, (p->>'secs')::int, case when ki = 'rookie' then 'rookies' else coalesce(p->>'pool', 'all') end, o, coalesce((p->>'budget')::int, 200),
    (p->>'quiet_from')::int, (p->>'quiet_to')::int, (p->>'start_at')::timestamptz) returning id into i;
  if mo <> 'auction' then for r in 1..rd loop for s in 1..n loop
    rev := case mo when 'snake' then r % 2 = 0 when '3rr' then r = 2 or (r >= 3 and r % 2 = 1) else false end; sl := case when rev then n + 1 - s else s end; no := no + 1;
    insert into fl_draft_pick(draft_id, no, round, slot, orig, roster_id) values (i, no, r, sl, o[sl], coalesce(case when ki = 'rookie' then (select owner from fl_pick where league_id = l and season = se and round = r and orig = o[sl]) end, o[sl]));
  end loop; end loop; end if;
  perform fl_refresh_values(l); perform fl_write(l, null, 'draft', jsonb_build_object('kind', ki, 'mode', mo));
  perform fl_tell(l, null, 'draft', case when p->>'start_at' is null then 'Der Draft ist angelegt. Fülle schon deine Merkliste.' else 'Der Draft startet am ' || to_char((p->>'start_at')::timestamptz at time zone 'Europe/Berlin', 'DD.MM. "um" HH24:MI') || ' Uhr.' end, 'The draft is set up. You can already build your queue.', 'draft', my_roster(l));
  return i;
end $$;
create or replace function fl_d_go(did bigint) returns void language plpgsql security definer set search_path = public as $$
declare d fl_draft;
begin
  update fl_draft set status = 'live', rev = rev + 1 where id = did and status = 'pre' returning * into d; if d.id is null then return; end if;
  if d.kind = 'startup' then update fl_league set status = 'drafting', ver = ver + 1 where league_id = d.league_id; end if;
  perform fl_tell(d.league_id, null, 'draft', 'Der Draft läuft!', 'The draft is live!', 'draft'); perform fl_d_next(did);
end $$;
-- Kommissar: start | pause | resume | undo | delete | clock (Uhr neu stellen)
create or replace function fl_d_ctl(did bigint, what text) returns void language plpgsql security definer set search_path = public as $$
declare d fl_draft; p fl_draft_pick;
begin
  select * into d from fl_draft where id = did for update; if d.id is null then raise exception 'Draft nicht gefunden'; end if; perform fl_boss(d.league_id);
  if what = 'start' and d.status = 'pre' then perform fl_d_go(did);
  elsif what = 'pause' and d.status = 'live' then update fl_draft set status = 'paused', left_secs = greatest(5, extract(epoch from deadline - fl_now())::int), deadline = null, rev = rev + 1 where id = did; perform fl_tell(d.league_id, null, 'draft', 'Der Draft ist pausiert.', 'The draft is paused.', 'draft', my_roster(d.league_id));
  elsif what = 'resume' and d.status = 'paused' then update fl_draft set status = 'live', deadline = fl_now() + make_interval(secs => coalesce(left_secs, secs)), rev = rev + 1 where id = did; perform fl_tell(d.league_id, null, 'draft', 'Der Draft geht weiter.', 'The draft has resumed.', 'draft', my_roster(d.league_id));
  elsif what = 'undo' and d.status in ('live','paused') then
    select * into p from fl_draft_pick where draft_id = did and player_id is not null order by at desc, no desc limit 1; if p.no is null then raise exception 'Es gibt noch keinen Pick'; end if;
    delete from fl_player where league_id = d.league_id and player_id = p.player_id;
    if d.mode = 'auction' then delete from fl_draft_pick where draft_id = did and no = p.no; update fl_draft set nom_player = null, nom_bid = null, nom_team = null, cur = greatest(cur - 1, 1) where id = did;
    else update fl_draft_pick set player_id = null, auto = false, at = null where draft_id = did and no = p.no; update fl_draft set cur = p.no where id = did; end if;
    -- nach dem Zurücknehmen erst einmal anhalten, damit der Autopick nicht sofort wieder zieht
    update fl_draft set status = 'paused' where id = did; perform fl_d_next(did); perform fl_touch(d.league_id);
  elsif what = 'delete' and d.status in ('pre','paused') and not exists (select 1 from fl_draft_pick where draft_id = did and player_id is not null) then
    delete from fl_draft where id = did; update fl_league set status = case when d.kind = 'startup' then 'predraft' else status end, ver = ver + 1 where league_id = d.league_id;
  else raise exception 'Das geht im aktuellen Zustand des Drafts nicht'; end if;
end $$;
-- pno = Pick, den der Manager auf dem Bildschirm sieht: verhindert, dass ein Doppeltipp oder eine alte Ansicht den nächsten Pick auslöst
create or replace function fl_d_pick(did bigint, pid text, pno int) returns void language plpgsql security definer set search_path = public as $$
declare d fl_draft; r int; me int;
begin
  perform fl_d_tick(did); select * into d from fl_draft where id = did for update; if d.id is null then raise exception 'Draft nicht gefunden'; end if;
  perform need_pw(); me := my_roster(d.league_id); if d.mode = 'auction' then raise exception 'In der Auktion wird nominiert und geboten'; end if;
  if d.status <> 'live' and not (d.status = 'paused' and is_commish(d.league_id)) then raise exception 'Der Draft läuft gerade nicht'; end if;
  if d.cur is distinct from pno then raise exception 'Der Draft ist schon weiter – bitte noch einmal wählen'; end if;
  r := fl_d_turn(d); if r is distinct from me and not is_commish(d.league_id) then raise exception 'Du bist nicht dran'; end if;
  perform fl_d_assign(did, pid, r, false);
end $$;
create or replace function fl_d_bid(did bigint, pid text, amt int) returns void language plpgsql security definer set search_path = public as $$
declare d fl_draft; g fl_league; me int;
begin
  perform fl_d_tick(did); select * into d from fl_draft where id = did for update; if d.id is null then raise exception 'Draft nicht gefunden'; end if; me := fl_me(d.league_id); select * into g from fl_league where league_id = d.league_id;
  if d.status <> 'live' or d.mode <> 'auction' then raise exception 'Der Draft läuft gerade nicht'; end if;
  if amt is null or amt < 1 or amt > fl_d_max(d, me) then raise exception 'Du kannst höchstens % bieten', fl_d_max(d, me); end if;
  if d.nom_player is null then
    if fl_d_turn(d) is distinct from me then raise exception 'Du bist nicht mit Nominieren dran'; end if; if not fl_d_pool(g, d, pid) then raise exception 'Dieser Spieler ist nicht verfügbar'; end if;
    update fl_draft set nom_player = pid, nom_bid = amt, nom_team = me, nom_by = me, deadline = fl_now() + make_interval(secs => d.secs), rev = rev + 1 where id = did;
  else
    if d.nom_player <> pid then raise exception 'Es wird gerade ein anderer Spieler versteigert'; end if; if amt <= d.nom_bid then raise exception 'Das Gebot muss höher sein als %', d.nom_bid; end if; if d.nom_team = me then raise exception 'Du bist schon Höchstbietender'; end if;
    update fl_draft set nom_bid = amt, nom_team = me, deadline = greatest(deadline, fl_now() + make_interval(secs => least(10, d.secs))), rev = rev + 1 where id = did;
  end if;
end $$;
create or replace function fl_d_queue(did bigint, q text[]) returns void language plpgsql security definer set search_path = public as $$
declare l text; r int; begin select league_id into l from fl_draft where id = did; r := fl_me(l); if cardinality(q) > 300 then raise exception 'Höchstens 300 Spieler'; end if; insert into fl_queue values (did, r, q) on conflict (draft_id, roster_id) do update set ids = excluded.ids; end $$;
create or replace function fl_d_auto(l text, a boolean) returns void language plpgsql security definer set search_path = public as $$
declare r int := fl_me(l); d fl_draft;
begin
  update fl_team set autopick = a where league_id = l and roster_id = r; select * into d from fl_draft where league_id = l and status = 'live' for update;
  if d.id is not null and d.nom_player is null and fl_d_turn(d) = r then update fl_draft set deadline = case when a then fl_now() + interval '3 seconds' else fl_d_end(fl_now(), d.secs, d.quiet_from, d.quiet_to) end, rev = rev + 1 where id = d.id; else update fl_draft set rev = rev + 1 where id = d.id; end if;
end $$;
-- Stand des Drafts; since = zuletzt gesehene Fassung (dann nur Uhr und Fassung)
create or replace function fl_d_state(did bigint, since bigint default 0) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare d fl_draft; me int;
begin
  perform fl_d_tick(did); select * into d from fl_draft where id = did; perform need_pw(); if d.id is null or not is_member(d.league_id) then raise exception 'Draft nicht gefunden'; end if;
  if since = d.rev then return jsonb_build_object('rev', d.rev, 'now', fl_now()); end if; me := my_roster(d.league_id);
  return jsonb_build_object('rev', d.rev, 'now', fl_now(), 'd', to_jsonb(d), 'turn', fl_d_turn(d), 'me', me, 'queue', coalesce((select to_jsonb(ids) from fl_queue where draft_id = did and roster_id = me), '[]'),
    'auto', (select jsonb_agg(roster_id) from fl_team where league_id = d.league_id and autopick),
    'picks', coalesce((select jsonb_agg(jsonb_build_array(no, round, slot, orig, roster_id, player_id, amount, auto) order by no) from fl_draft_pick where draft_id = did), '[]'),
    'left', case when d.mode = 'auction' then (select jsonb_object_agg(x, jsonb_build_array(fl_d_left(d, x), fl_d_max(d, x))) from unnest(d.ord) x) end);
end $$;
