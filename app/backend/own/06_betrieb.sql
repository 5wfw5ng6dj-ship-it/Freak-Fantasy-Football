-- Zeitplaner, Datenabgleich, Benachrichtigungen, Fehlerprotokoll, Rechte

create or replace function fl_sync_players() returns int language plpgsql security definer set search_path = public as $$
declare j jsonb := fl_http('https://freakfantasyfootball.com/spieler.json'); n int;
begin
  if j is null or (select count(*) from jsonb_object_keys(j)) < 1000 then return 0; end if;
  insert into nfl_player(id, name, pos, fps, grp, team, status, injury, exp, age, rank, gsis, active, upd)
  select k, coalesce(nullif(v->>'full_name', ''), trim(coalesce(v->>'first_name', '') || ' ' || coalesce(v->>'last_name', '')), k), v->>'position', f, fl_grp(v->>'position', f), v->>'team', v->>'status', v->>'injury_status', (v->>'years_exp')::int, (v->>'age')::int, (v->>'search_rank')::int, trim(v->>'gsis_id'), coalesce((v->>'active')::boolean, false), fl_now()
  from jsonb_each(j) e(k, v), lateral (select array(select jsonb_array_elements_text(case when jsonb_typeof(v->'fantasy_positions') = 'array' then v->'fantasy_positions' else '[]' end)) f) q
  where fl_grp(v->>'position', f) is not null
  on conflict (id) do update set name = excluded.name, pos = excluded.pos, fps = excluded.fps, grp = excluded.grp, team = excluded.team, status = excluded.status, injury = excluded.injury, exp = excluded.exp, age = excluded.age, rank = coalesce(excluded.rank, nfl_player.rank), gsis = excluded.gsis, active = excluded.active, upd = excluded.upd
  where (nfl_player.name, nfl_player.pos, nfl_player.fps, nfl_player.team, nfl_player.status, nfl_player.injury, nfl_player.exp, nfl_player.age, nfl_player.active, nfl_player.rank) is distinct from (excluded.name, excluded.pos, excluded.fps, excluded.team, excluded.status, excluded.injury, excluded.exp, excluded.age, excluded.active, coalesce(excluded.rank, nfl_player.rank));
  get diagnostics n = row_count; return n;
end $$;
-- Statistik (s) oder Prognose (p) einer Woche; Woche 0 = Saisonsumme. Nur Spieler, Team-Zeilen (TEAM_…) und keine Nullwerte.
create or replace function fl_sync_stats(s int, w int, k text) returns int language plpgsql security definer set search_path = public as $$
declare j jsonb; n int;
begin
  j := fl_http('https://api.sleeper.app/v1/' || case k when 's' then 'stats' else 'projections' end || '/nfl/regular/' || s || case when w > 0 then '/' || w else '?season_type=regular' end);
  if j is null or jsonb_typeof(j) <> 'object' then return 0; end if;
  insert into nfl_stat select s, w, k, key, c from jsonb_each(j) e, lateral (select jsonb_object_agg(z.key, z.value) c from jsonb_each(e.value) z where z.key !~ '^(rank_|pos_rank_|pts_|adp_|bonus_rec_(te|rb|wr))' and z.value <> '0' and z.value <> '0.0') q
  where jsonb_typeof(e.value) = 'object' and c is not null and (key ~ '^TEAM_' or exists (select 1 from nfl_player where id = key))
  on conflict (season, week, kind, player_id) do update set d = excluded.d where nfl_stat.d <> excluded.d;
  get diagnostics n = row_count; return n;
end $$;
create or replace function fl_sync() returns text language plpgsql security definer set search_path = public as $$
declare s int := extract(year from now() - interval '3 months')::int; w int; a int; b int := 0; l text;
begin
  a := fl_sync_players(); w := fl_nfl_week(s);
  if w <= 18 and exists (select 1 from kickoffs where season = s::text and kickoff <= now()) then
    b := fl_sync_stats(s, w, 's') + fl_sync_stats(s, 0, 's'); if w > 1 then b := b + fl_sync_stats(s, w - 1, 's'); end if;
  elsif w = 19 then b := fl_sync_stats(s, 18, 's') + fl_sync_stats(s, 0, 's'); end if;
  if w <= 18 then b := b + fl_sync_stats(s, w, 'p'); end if;
  for l in select league_id from fl_league where status in ('predraft','active') loop begin perform fl_refresh_values(l); exception when others then insert into app_error(msg, url) values ('Werte ' || l || ': ' || sqlerrm, 'cron'); end; end loop;
  return format('%s Spieler, %s Statistikzeilen, Woche %s', a, b, w);
end $$;

-- jede Minute: Drafts, Trades, Waiver, Wochenwechsel, Sicherung, Versand. Jede Liga einzeln abgesichert, damit ein Fehler die anderen nicht aufhält.
create or replace procedure fl_cron() language plpgsql as $$
declare x record; u text; t text;
begin
  -- zuerst die alte Woche einfrieren, dann erst Trades und Waiver ausführen
  for x in select league_id from public.fl_league where status = 'active' and frozen_week < least(public.fl_nfl_week(season) - 1, 18) loop
    begin perform public.fl_freeze(x.league_id); exception when others then insert into public.app_error(msg, url) values ('Woche ' || x.league_id || ': ' || sqlerrm, 'cron'); end; commit; end loop;
  for x in select id from public.fl_draft where status in ('pre','live') loop
    begin perform public.fl_d_tick(x.id, true); exception when others then insert into public.app_error(msg, url) values ('Draft ' || x.id || ': ' || sqlerrm, 'cron'); end; commit; end loop;
  update public.fl_trade set status = 'cancelled', msg = 'expired', done_at = public.fl_now() where status = 'open' and expires_at < public.fl_now(); commit;
  for x in select t.id from public.fl_trade t join public.fl_league g using (league_id) where t.status = 'review' and t.review_until <= public.fl_now() order by t.id loop
    begin perform public.fl_trade_exec(x.id); exception when others then insert into public.app_error(msg, url) values ('Trade ' || x.id || ': ' || sqlerrm, 'cron'); end; commit; end loop;
  for x in select league_id from public.fl_league where status = 'active' and waiver_type <> 'none' and public.fl_next_run(league_id, last_run) <= public.fl_now() loop
    begin perform public.fl_run_waivers(x.league_id); exception when others then insert into public.app_error(msg, url) values ('Waiver ' || x.league_id || ': ' || sqlerrm, 'cron'); end; commit; end loop;
  if extract(minute from public.fl_now()) = 23 then
    for x in select league_id from public.fl_league g where not exists (select 1 from public.fl_backup b where b.league_id = g.league_id and b.day = (public.fl_now() at time zone 'Europe/Berlin')::date) loop perform public.fl_snapshot(x.league_id); commit; end loop;
    delete from public.fl_note where created_at < public.fl_now() - interval '60 days'; delete from public.app_error where ts < public.fl_now() - interval '30 days'; commit;
  end if;
  -- Versand über die Edge Function „notify“ (nur wenn etwas offen ist)
  if exists (select 1 from public.fl_note n join public.push_sub p using (user_id) where n.sent_at is null and n.created_at > public.fl_now() - interval '2 hours') then
    select v into u from public.fl_secret where k = 'notify_url'; select v into t from public.fl_secret where k = 'notify_token';
    if u is not null then begin perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '15000'); perform extensions.http_post(u, json_build_object('token', t)::text, 'application/json'); exception when others then insert into public.app_error(msg, url) values ('Versand: ' || sqlerrm, 'cron'); end; end if; commit;
  end if;
end $$;

-- Schnittstelle der Edge Function: weist sich mit einem Zufallstoken aus, das nur in fl_secret steht
create or replace function fl_n_auth(t text) returns void language plpgsql stable security definer set search_path = public as $$ begin if t is null or t is distinct from (select v from fl_secret where k = 'notify_token') then raise exception 'Kein Zugriff'; end if; end $$;
create or replace function fl_n_keys(t text, pub text default null, priv text default null) returns jsonb language plpgsql security definer set search_path = public as $$
begin perform fl_n_auth(t); if pub is not null then insert into fl_secret values ('vapid_pub', pub), ('vapid_priv', priv) on conflict do nothing; end if;
  return jsonb_build_object('pub', (select v from fl_secret where k = 'vapid_pub'), 'priv', (select v from fl_secret where k = 'vapid_priv')); end $$;
create or replace function fl_n_take(t text) returns jsonb language plpgsql security definer set search_path = public as $$
declare r jsonb;
begin perform fl_n_auth(t);
  with x as (select id from fl_note where sent_at is null order by id limit 200 for update skip locked), n as (update fl_note f set sent_at = fl_now() from x where f.id = x.id returning f.*)
  select jsonb_agg(jsonb_build_object('endpoint', p.endpoint, 'p256dh', p.p256dh, 'auth', p.auth, 'text', case when p.lang = 'en' then n.en else n.de end, 'title', coalesce(l.name, 'Freak Fantasy Football'), 'league', n.league_id, 'view', n.view, 'app', p.app, 'tag', n.type)) into r
  from n join push_sub p using (user_id) left join leagues l on l.league_id = n.league_id where n.created_at > fl_now() - interval '2 hours'; return coalesce(r, '[]'); end $$;
create or replace function fl_n_fail(t text, ep text) returns void language plpgsql security definer set search_path = public as $$ begin perform fl_n_auth(t); delete from push_sub where endpoint = ep; end $$;

create or replace function push_key() returns text language sql stable security definer set search_path = public as $$ select v from fl_secret where k = 'vapid_pub' $$;
create or replace function push_on(ep text, k1 text, k2 text, lg text, ap text) returns void language plpgsql security definer set search_path = public as $$
begin perform need_pw(); if ep !~ '^https://([a-z0-9.-]+\.)?(fcm\.googleapis\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)/' or length(ep) > 1000 or length(k1) > 200 or length(k2) > 100 then raise exception 'Ungültiges Gerät'; end if;
  insert into push_sub(endpoint, user_id, p256dh, auth, lang, app) values (ep, auth.uid(), k1, k2, case when lg = 'en' then 'en' else 'de' end, case when ap ~ '^/[a-z0-9]+/$' then ap else '/app/' end) on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, lang = excluded.lang, app = excluded.app;
  delete from push_sub where user_id = auth.uid() and endpoint in (select endpoint from push_sub where user_id = auth.uid() order by created_at desc offset 8); end $$;
create or replace function push_off(ep text) returns void language plpgsql security definer set search_path = public as $$ begin perform need_pw(); delete from push_sub where endpoint = ep and user_id = auth.uid(); end $$;
create or replace function fl_notes(l text) returns jsonb language plpgsql security definer set search_path = public as $$
declare r jsonb; begin perform need_pw(); select coalesce(jsonb_agg(jsonb_build_object('id', id, 'type', type, 'de', de, 'en', en, 'view', view, 'at', created_at, 'new', read_at is null) order by id desc), '[]') into r from (select * from fl_note where user_id = auth.uid() and league_id = l order by id desc limit 40) q;
  update fl_note set read_at = fl_now() where user_id = auth.uid() and league_id = l and read_at is null; return r; end $$;
create or replace function log_error(m text, s text, u text, a text) returns void language plpgsql security definer set search_path = public as $$
begin if (select count(*) from app_error where ts > now() - interval '1 hour') < 200 then insert into app_error(user_id, msg, stack, url, ua) values (auth.uid(), left(m, 500), left(s, 3000), left(split_part(u, '#', 1), 300), left(a, 300)); end if; end $$;

-- Aufstellung speichern: eigene Ligen prüfen Kader und Kaderplatz auf dem Server
create or replace function fl_check_lineup(l text, s text, w int, r int, st text[]) returns void language plpgsql stable security definer set search_path = public as $$
declare g fl_league; rp text[]; i int; p nfl_player;
begin
  select * into g from fl_league where league_id = l; rp := array(select x from unnest(g.roster_positions) x where x <> 'BN');
  if s <> g.season::text or w < fl_nfl_week(g.season) then raise exception 'Diese Woche ist abgeschlossen'; end if;
  if g.status = 'drafting' then raise exception 'Während des Drafts nicht möglich'; end if;
  if cardinality(st) <> cardinality(rp) then raise exception 'Aufstellung passt nicht zu den Kaderplätzen'; end if;
  if fl_act(l, r) > cardinality(g.roster_positions) then raise exception 'Dein Kader ist zu groß – entlasse zuerst % Spieler', fl_act(l, r) - cardinality(g.roster_positions); end if;
  if (select count(*) <> count(distinct x) from unnest(st) x where x <> '0') then raise exception 'Ein Spieler ist doppelt aufgestellt'; end if;
  for i in 1..cardinality(st) loop if st[i] = '0' then continue; end if;
    select n.* into p from fl_player f join nfl_player n on n.id = f.player_id where f.league_id = l and f.roster_id = r and f.player_id = st[i] and f.slot = 'act';
    if p.id is null then raise exception '% steht nicht in deinem aktiven Kader', fl_pname(st[i]); end if; if not fl_fits(rp[i], p.pos, p.fps) then raise exception '% passt nicht auf den Platz %', p.name, rp[i]; end if; end loop;
end $$;
create or replace function save_lineup(l text, s text, w int, st text[]) returns void language plpgsql security definer set search_path = public, extensions as $$
declare r int := my_roster(l); old text[]; i int; locked text; m jsonb; own boolean := fl_is_own(l);
begin
  perform need_pw();
  if r is null then raise exception 'Kein Team in dieser Liga'; end if;
  if own then perform fl_check_lineup(l, s, w, r, st); end if;
  select starters into old from lineups where league_id = l and season = s and week = w and roster_id = r;
  if old is null and own then old := fl_lineup(l, w, r); end if;
  -- noch nichts gespeichert: aktuelle Sleeper-Aufstellung ist die Vergleichsbasis
  if old is null then
    begin
      perform http_set_curlopt('CURLOPT_TIMEOUT_MS', '10000');
      select content::jsonb into m from http_get('https://api.sleeper.app/v1/league/' || l || '/matchups/' || w);
      select array(select jsonb_array_elements_text(x->'starters')) into old
        from jsonb_array_elements(coalesce(m, '[]'::jsonb)) x
        where (x->>'roster_id')::int = r and jsonb_typeof(x->'starters') = 'array' limit 1;
    exception when others then old := null;
    end;
  end if;
  for i in 1 .. greatest(coalesce(array_length(st, 1), 0), coalesce(array_length(old, 1), 0)) loop
    if old is not null and old[i] is not distinct from st[i] then continue; end if;
    select p.player_id into locked from player_team p join kickoffs k on k.team = p.team and k.season = s and k.week = w
      where p.player_id in (st[i], coalesce(old[i], '')) and k.kickoff <= now() limit 1;
    if locked is not null then raise exception 'Spieler % ist gesperrt (Spiel hat begonnen)', case when own then fl_pname(locked) else locked end; end if;
  end loop;
  insert into lineups(league_id, season, week, roster_id, starters) values (l, s, w, r, st)
  on conflict (league_id, season, week, roster_id) do update set starters = excluded.starters, updated_by = auth.uid(), updated_at = now();
end $$;

-- Rechte: alles zu, dann gezielt öffnen
do $$ declare f record; pub text[] := array['fl_api','nfl_week','log_error','push_key','fl_n_keys','fl_n_take','fl_n_fail'];
  usr text[] := array['fl_create','fl_import','fl_import_week','fl_state','fl_values','fl_ver','fl_team_edit','fl_c_settings','fl_c_move','fl_c_faab','fl_c_undo','fl_c_newseason','fl_c_export','fl_c_backups','fl_c_restore','fl_add','fl_drop','fl_claim_cancel','fl_claim_order','fl_move',
    'fl_trade_propose','fl_trade_answer','fl_trade_vote','fl_c_trade','fl_d_create','fl_d_ctl','fl_d_pick','fl_d_bid','fl_d_queue','fl_d_auto','fl_d_state','push_on','push_off','fl_notes'];
begin
  for f in select p.oid::regprocedure sig, proname, prokind from pg_proc p where pronamespace = 'public'::regnamespace and (proname ~ '^(fl_|push_)' or proname in ('nfl_week','log_error')) loop
    execute format('revoke all on %s %s from public, anon, authenticated', case f.prokind when 'p' then 'procedure' else 'function' end, f.sig);
    if f.proname = any(pub) then execute format('grant execute on function %s to anon, authenticated', f.sig); elsif f.proname = any(usr) then execute format('grant execute on function %s to authenticated', f.sig); end if;
  end loop; end $$;
