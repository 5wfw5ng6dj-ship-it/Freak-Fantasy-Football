-- Freie Spieler, Waiver, IR/Taxi, Trades

create or replace function fl_open(l text) returns fl_league language plpgsql security definer set search_path = public as $$
declare g fl_league;
begin -- sperrt die Liga-Zeile: alle Kaderbewegungen einer Liga laufen nacheinander
  select * into g from fl_league where league_id = l for update;
  if g.status is null then raise exception 'Das ist keine eigene Liga'; end if;
  if g.status <> 'active' then raise exception 'Kaderbewegungen sind erst nach dem Draft möglich'; end if;
  if g.frozen_week < least(fl_nfl_week(g.season) - 1, 18) then perform fl_freeze(l); end if; return g;
end $$;
create or replace function fl_can_drop(g fl_league, pid text, r int) returns void language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from fl_player where league_id = g.league_id and player_id = pid and roster_id = r) then raise exception '% ist nicht in deinem Kader', fl_pname(pid); end if;
  if fl_locked(g.season, pid) then raise exception '% ist gesperrt (Spiel hat begonnen)', fl_pname(pid); end if;
end $$;

-- freien Spieler holen: sofort, wenn er frei ist, sonst als Waiver-Antrag
create or replace function fl_add(l text, pid text, dropid text default null, bid int default 0) returns jsonb language plpgsql security definer set search_path = public as $$
declare g fl_league; r int := fl_me(l); u timestamptz; o int; p nfl_player;
begin
  g := fl_open(l); dropid := nullif(dropid, ''); bid := coalesce(bid, 0);
  select * into p from nfl_player where id = pid; if p.id is null then raise exception 'Unbekannter Spieler'; end if;
  if not exists (select 1 from unnest(g.roster_positions) x where x <> 'BN' and fl_fits(x, p.pos, p.fps)) then raise exception 'Diese Position gibt es in eurer Liga nicht'; end if;
  select roster_id into o from fl_player where league_id = l and player_id = pid;
  if o is not null then raise exception '% ist schon vergeben', p.name; end if;
  if dropid is not null then perform fl_can_drop(g, dropid, r); end if;
  if fl_act(l, r) - (case when exists (select 1 from fl_player where league_id = l and player_id = dropid and slot = 'act') then 1 else 0 end) >= cardinality(g.roster_positions) then raise exception 'Dein Kader ist voll – wähle einen Spieler zum Entlassen'; end if;
  u := fl_waiver_until(l, pid);
  if u is null then
    if dropid is not null then perform fl_take(l, dropid, r, true); end if;
    perform fl_put(l, pid, r);
    perform fl_write(l, r, 'free_agent', jsonb_build_object('adds', jsonb_build_object(pid, r), 'drops', case when dropid is null then '{}' else jsonb_build_object(dropid, r) end));
    return jsonb_build_object('done', true);
  end if;
  if g.waiver_type = 'faab' then
    if bid < 0 or bid > (select faab from fl_team where league_id = l and roster_id = r) then raise exception 'Dein FAAB-Budget reicht dafür nicht'; end if;
  else bid := 0; end if;
  insert into fl_claim(league_id, roster_id, add_id, drop_id, bid, prio, created_at) values (l, r, pid, dropid, bid, coalesce((select max(prio) + 1 from fl_claim where league_id = l and roster_id = r and status = 'open'), 1), fl_now())
    on conflict (league_id, roster_id, add_id, coalesce(drop_id, '')) where status = 'open' do update set bid = excluded.bid;
  return jsonb_build_object('done', false, 'until', u);
end $$;
create or replace function fl_drop(l text, pid text) returns void language plpgsql security definer set search_path = public as $$
declare g fl_league; r int := fl_me(l);
begin g := fl_open(l); perform fl_can_drop(g, pid, r); perform fl_take(l, pid, r, true); perform fl_write(l, r, 'free_agent', jsonb_build_object('adds', '{}'::jsonb, 'drops', jsonb_build_object(pid, r))); end $$;
create or replace function fl_claim_cancel(l text, i bigint) returns void language plpgsql security definer set search_path = public as $$
declare r int := fl_me(l); begin perform 1 from fl_league where league_id = l for update; update fl_claim set status = 'cancelled', done_at = fl_now() where id = i and league_id = l and roster_id = r and status = 'open'; if not found then raise exception 'Dieser Antrag ist schon erledigt'; end if; end $$;
create or replace function fl_claim_order(l text, ids bigint[]) returns void language plpgsql security definer set search_path = public as $$
declare r int := fl_me(l); begin update fl_claim c set prio = x.o from unnest(ids) with ordinality x(id, o) where c.id = x.id and c.league_id = l and c.roster_id = r and c.status = 'open'; end $$;

create or replace function fl_move(l text, pid text, s text) returns void language plpgsql security definer set search_path = public as $$
declare g fl_league; r int := fl_me(l); f fl_player; p nfl_player;
begin
  select * into g from fl_league where league_id = l for update; if g.status = 'drafting' then raise exception 'Während des Drafts nicht möglich'; end if;
  select * into f from fl_player where league_id = l and player_id = pid and roster_id = r; select * into p from nfl_player where id = pid;
  if f.player_id is null then raise exception '% ist nicht in deinem Kader', coalesce(p.name, pid); end if; if f.slot = s then return; end if;
  if fl_locked(g.season, pid) and pid = any(fl_lineup(l, fl_nfl_week(g.season), r)) then raise exception '% ist gesperrt (Spiel hat begonnen)', p.name; end if;
  if s = 'ir' then
    if coalesce(p.injury, '') not in ('IR','Out','PUP','NA','COV','Sus','DNR') and coalesce(p.status, '') not in ('Injured Reserve','Physically Unable to Perform','Non Football Injury','Suspended') then raise exception '% ist nicht verletzt gemeldet (nötig: Out, IR, PUP oder gesperrt)', p.name; end if;
    if (select count(*) from fl_player where league_id = l and roster_id = r and slot = 'ir') >= g.ir_slots then raise exception 'Alle IR-Plätze sind belegt'; end if;
  elsif s = 'taxi' then
    if coalesce(p.exp, 0) > g.taxi_exp then raise exception 'Der Taxi Squad ist nur für junge Spieler (höchstens % Jahre Erfahrung)', g.taxi_exp; end if;
    if f.taxi_done then raise exception '% wurde schon aus dem Taxi Squad hochgezogen und kann nicht zurück', p.name; end if;
    if (select count(*) from fl_player where league_id = l and roster_id = r and slot = 'taxi') >= g.taxi_slots then raise exception 'Alle Taxi-Plätze sind belegt'; end if;
  elsif s = 'act' then
    if fl_act(l, r) >= cardinality(g.roster_positions) then raise exception 'Dein Kader ist voll – entlasse zuerst einen Spieler'; end if;
  else raise exception 'Unbekannter Platz'; end if;
  if s <> 'act' then perform fl_unlineup(l, pid, r); end if;
  update fl_player set slot = s, taxi_done = taxi_done or f.slot = 'taxi' where league_id = l and player_id = pid;
  perform fl_write(l, r, 'move', jsonb_build_object('p', pid, 'from', f.slot, 'to', s));
end $$;

-- Waiver-Lauf: höchstes Gebot (FAAB) bzw. beste Position zuerst; nach jedem Zuschlag wird neu geordnet
create or replace function fl_run_waivers(l text) returns int language plpgsql security definer set search_path = public as $$
declare g fl_league; c fl_claim; t fl_team; n int := 0; why text; w int;
begin
  select * into g from fl_league where league_id = l for update;
  loop
    select k.* into c from fl_claim k join fl_team z on z.league_id = l and z.roster_id = k.roster_id where k.league_id = l and k.status = 'open'
      order by case when g.waiver_type = 'faab' then k.bid else 0 end desc, z.waiver_prio, k.prio, k.id limit 1;
    exit when c.id is null; why := null;
    select * into t from fl_team where league_id = l and roster_id = c.roster_id;
    select roster_id into w from fl_player where league_id = l and player_id = c.add_id;
    if w is not null then why := case when exists (select 1 from fl_claim where league_id = l and add_id = c.add_id and status = 'won' and done_at >= fl_now() - interval '10 minutes') then case when g.waiver_type = 'faab' then 'überboten' else 'besser platziertes Team war schneller' end else 'Spieler schon vergeben' end;
    elsif c.bid > t.faab and g.waiver_type = 'faab' then why := 'Budget reicht nicht mehr';
    elsif c.drop_id is not null and not exists (select 1 from fl_player where league_id = l and player_id = c.drop_id and roster_id = c.roster_id) then why := 'Spieler zum Entlassen nicht mehr im Kader';
    elsif c.drop_id is not null and fl_locked(g.season, c.drop_id) then why := 'Spieler zum Entlassen ist gesperrt';
    elsif fl_act(l, c.roster_id) - (case when exists (select 1 from fl_player where league_id = l and player_id = c.drop_id and slot = 'act') then 1 else 0 end) >= cardinality(g.roster_positions) then why := 'Kader voll'; end if;
    if why is null then
      if c.drop_id is not null then perform fl_take(l, c.drop_id, c.roster_id, true); end if;
      perform fl_put(l, c.add_id, c.roster_id);
      update fl_team set faab = faab - case when g.waiver_type = 'faab' then c.bid else 0 end where league_id = l and roster_id = c.roster_id;
      if g.waiver_type = 'rolling' or c.bid >= 0 then -- hinten anstellen
        update fl_team set waiver_prio = case when roster_id = c.roster_id then g.teams else waiver_prio - 1 end where league_id = l and waiver_prio >= t.waiver_prio; end if;
      update fl_claim set status = 'won', done_at = fl_now() where id = c.id;
      perform fl_write(l, c.roster_id, 'waiver', jsonb_build_object('adds', jsonb_build_object(c.add_id, c.roster_id), 'drops', case when c.drop_id is null then '{}' else jsonb_build_object(c.drop_id, c.roster_id) end, 'settings', jsonb_build_object('waiver_bid', c.bid)));
      perform fl_tell(l, c.roster_id, 'waiver', 'Waiver: Du bekommst ' || fl_pname(c.add_id) || case when g.waiver_type = 'faab' then ' für ' || c.bid || ' FAAB' else '' end || '.', 'Waivers: You got ' || fl_pname(c.add_id) || case when g.waiver_type = 'faab' then ' for ' || c.bid || ' FAAB' else '' end || '.', 'kader');
      n := n + 1;
    else
      update fl_claim set status = 'lost', note = why, done_at = fl_now() where id = c.id;
      perform fl_tell(l, c.roster_id, 'waiver', 'Waiver: ' || fl_pname(c.add_id) || ' hat nicht geklappt (' || why || ').', 'Waivers: ' || fl_pname(c.add_id) || ' did not go through.', 'markt');
    end if;
  end loop;
  delete from fl_waive where league_id = l and until <= fl_now() + interval '1 minute';
  update fl_league set last_run = fl_now(), ver = ver + 1 where league_id = l; return n;
end $$;

-- Trades ---------------------------------------------------------------------------------
-- items: {k:'player',id,from,to} | {k:'pick',season,round,orig,from,to} | {k:'dp',no,from,to} (Pick im laufenden Startup-Draft) | {k:'faab',amt,from,to}
create or replace function fl_trade_check(l text, items jsonb) returns void language plpgsql stable security definer set search_path = public as $$
declare it jsonb; f int; t int;
begin
  for it in select * from jsonb_array_elements(items) loop
    f := (it->>'from')::int; t := (it->>'to')::int;
    if f is null or t is null or f = t or (select count(*) from fl_team where league_id = l and roster_id in (f, t)) <> 2 then raise exception 'Ungültiger Trade'; end if;
    if it->>'k' = 'player' then
      if not exists (select 1 from fl_player where league_id = l and player_id = it->>'id' and roster_id = f) then raise exception '% ist nicht mehr bei %', fl_pname(it->>'id'), fl_tname(l, f); end if;
    elsif it->>'k' = 'pick' then
      if not exists (select 1 from fl_pick where league_id = l and season = (it->>'season')::int and round = (it->>'round')::int and orig = (it->>'orig')::int and owner = f) then raise exception 'Ein Pick gehört nicht mehr %', fl_tname(l, f); end if;
    elsif it->>'k' = 'dp' then
      if not exists (select 1 from fl_draft_pick p join fl_draft d on d.id = p.draft_id where d.league_id = l and d.status <> 'done' and d.kind = 'startup' and d.mode <> 'auction' and p.no = (it->>'no')::int and p.roster_id = f and p.player_id is null and p.no > d.cur - (d.status = 'pre')::int) then raise exception 'Ein Draft-Pick ist nicht mehr verfügbar'; end if;
    elsif it->>'k' = 'faab' then
      if (it->>'amt')::int <= 0 or (select faab from fl_team where league_id = l and roster_id = f) < (select sum((x->>'amt')::int) from jsonb_array_elements(items) x where x->>'k' = 'faab' and (x->>'from')::int = f) then raise exception 'Das FAAB-Budget von % reicht nicht', fl_tname(l, f); end if;
    else raise exception 'Ungültiger Trade'; end if;
  end loop;
end $$;
create or replace function fl_trade_exec(i bigint) returns boolean language plpgsql security definer set search_path = public as $$
declare t fl_trade; g fl_league; it jsonb; ad jsonb := '{}'; dr jsonb := '{}'; f int; o int;
begin
  select * into t from fl_trade where id = i for update; select * into g from fl_league where league_id = t.league_id for update;
  begin perform fl_trade_check(t.league_id, t.items);
  exception when raise_exception then
    update fl_trade set status = 'void', msg = sqlerrm, done_at = fl_now() where id = i;
    perform fl_tell(t.league_id, x, 'trade', 'Trade geplatzt: ' || sqlerrm || '.', 'Trade voided: an asset is no longer available.', 'trades') from unnest(t.teams) x; perform fl_touch(t.league_id); return false; end;
  -- läuft das Spiel eines Beteiligten schon, wartet der Trade bis zum Ende der Woche
  if exists (select 1 from jsonb_array_elements(t.items) x where x->>'k' = 'player' and fl_locked(g.season, x->>'id')) then
    update fl_trade set status = 'review', msg = 'wait', review_until = fl_now() where id = i and msg is distinct from 'wait'; return false; end if;
  for it in select * from jsonb_array_elements(t.items) loop
    f := (it->>'from')::int; o := (it->>'to')::int;
    if it->>'k' = 'player' then perform fl_unlineup(t.league_id, it->>'id', f); update fl_player set roster_id = o, slot = 'act', since = fl_now() where league_id = t.league_id and player_id = it->>'id'; ad := ad || jsonb_build_object(it->>'id', o); dr := dr || jsonb_build_object(it->>'id', f);
    elsif it->>'k' = 'pick' then
      update fl_pick set owner = o where league_id = t.league_id and season = (it->>'season')::int and round = (it->>'round')::int and orig = (it->>'orig')::int;
      update fl_draft_pick p set roster_id = o from fl_draft d where d.id = p.draft_id and d.league_id = t.league_id and d.status <> 'done' and d.kind = 'rookie' and d.season = (it->>'season')::int and p.round = (it->>'round')::int and p.orig = (it->>'orig')::int and p.player_id is null;
      update fl_draft set rev = rev + 1 where league_id = t.league_id and status <> 'done';
    elsif it->>'k' = 'dp' then update fl_draft_pick p set roster_id = o from fl_draft d where d.id = p.draft_id and d.league_id = t.league_id and d.status <> 'done' and p.no = (it->>'no')::int; update fl_draft set rev = rev + 1 where league_id = t.league_id and status <> 'done';
    else update fl_team set faab = faab + case roster_id when f then -1 else 1 end * (it->>'amt')::int where league_id = t.league_id and roster_id in (f, o); end if;
  end loop;
  update fl_trade set status = 'done', msg = null, done_at = fl_now() where id = i;
  perform fl_write(t.league_id, t.proposer, 'trade', jsonb_build_object('adds', ad, 'drops', dr, 'items', t.items, 'roster_ids', to_jsonb(t.teams), 'trade', i));
  perform fl_tell(t.league_id, null, 'trade', 'Trade abgeschlossen: ' || (select string_agg(fl_tname(t.league_id, x), ' und ') from unnest(t.teams) x) || '.', 'Trade completed: ' || (select string_agg(fl_tname(t.league_id, x), ' and ') from unnest(t.teams) x) || '.', 'trades');
  return true;
end $$;
create or replace function fl_trade_propose(l text, items jsonb, note text default null) returns bigint language plpgsql security definer set search_path = public as $$
declare g fl_league; r int := fl_me(l); ts int[]; i bigint; cl jsonb;
begin
  select * into g from fl_league where league_id = l for update;
  if g.status = 'predraft' and not exists (select 1 from fl_draft where league_id = l and status <> 'done') then raise exception 'Trades sind erst ab dem Draft möglich'; end if;
  if g.trade_deadline is not null and g.status = 'active' and fl_nfl_week(g.season) between g.trade_deadline + 1 and 18 then raise exception 'Die Trade-Deadline ist vorbei'; end if;
  if jsonb_typeof(items) <> 'array' or jsonb_array_length(items) not between 1 and 40 then raise exception 'Wähle mindestens einen Spieler oder Pick'; end if;
  select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('k', x->>'k', 'id', x->>'id', 'season', (x->>'season')::int, 'round', (x->>'round')::int, 'orig', (x->>'orig')::int, 'no', (x->>'no')::int, 'amt', (x->>'amt')::int, 'from', (x->>'from')::int, 'to', (x->>'to')::int))) into cl from (select distinct value x from jsonb_array_elements(items)) q;
  if (select count(*) <> count(distinct (x - 'to')) from jsonb_array_elements(cl) x) then raise exception 'Ungültiger Trade'; end if;
  perform fl_trade_check(l, cl);
  select array_agg(distinct z order by z) into ts from (select (x->>'from')::int z from jsonb_array_elements(cl) x union select (x->>'to')::int from jsonb_array_elements(cl) x) q;
  if not r = any(ts) then raise exception 'Du musst selbst am Trade beteiligt sein'; end if;
  if cardinality(ts) > 3 then raise exception 'Höchstens 3 Teams je Trade'; end if;
  if (select count(*) from fl_trade where league_id = l and proposer = r and status = 'open') >= 20 then raise exception 'Du hast schon 20 offene Angebote'; end if;
  insert into fl_trade(league_id, proposer, items, teams, accepted, note, created_at, expires_at) values (l, r, cl, ts, array[r], left(nullif(trim(note), ''), 300), fl_now(), fl_now() + interval '7 days') returning id into i;
  perform fl_touch(l); perform fl_tell(l, x, 'trade', fl_tname(l, r) || ' schlägt dir einen Trade vor.', fl_tname(l, r) || ' sent you a trade offer.', 'trades') from unnest(ts) x where x <> r; return i;
end $$;
create or replace function fl_trade_answer(l text, i bigint, yes boolean) returns text language plpgsql security definer set search_path = public as $$
declare t fl_trade; g fl_league; r int := fl_me(l);
begin
  select * into g from fl_league where league_id = l for update; select * into t from fl_trade where id = i and league_id = l for update;
  if t.id is null or not r = any(t.teams) then raise exception 'Trade nicht gefunden'; end if;
  if t.status <> 'open' then raise exception 'Dieser Trade ist nicht mehr offen'; end if;
  if not yes then
    update fl_trade set status = case when r = proposer then 'cancelled' else 'rejected' end, done_at = fl_now() where id = i; perform fl_touch(l);
    if r <> t.proposer then perform fl_tell(l, t.proposer, 'trade', fl_tname(l, r) || ' hat deinen Trade abgelehnt.', fl_tname(l, r) || ' declined your trade.', 'trades'); end if; return 'closed';
  end if;
  if r = any(t.accepted) then return 'waiting'; end if;
  if t.expires_at < fl_now() then raise exception 'Dieses Angebot ist abgelaufen'; end if;
  if g.trade_deadline is not null and g.status = 'active' and fl_nfl_week(g.season) between g.trade_deadline + 1 and 18 then raise exception 'Die Trade-Deadline ist vorbei'; end if;
  perform fl_trade_check(l, t.items);
  update fl_trade set accepted = accepted || r where id = i returning * into t; perform fl_touch(l);
  if not t.accepted @> t.teams then return 'waiting'; end if;
  if g.trade_review = 'none' or g.trade_hours = 0 or g.status = 'drafting' then return case when fl_trade_exec(i) then 'done' else 'review' end; end if;
  update fl_trade set status = 'review', review_until = fl_now() + make_interval(hours => g.trade_hours) where id = i;
  perform fl_tell(l, null, 'trade', 'Trade angenommen, Prüfung läuft: ' || (select string_agg(fl_tname(l, x), ' und ') from unnest(t.teams) x) || '.', 'Trade accepted, under review: ' || (select string_agg(fl_tname(l, x), ' and ') from unnest(t.teams) x) || '.', 'trades', r);
  return 'review';
end $$;
-- Einspruch der Liga (vote) bzw. Entscheidung des Kommissars
create or replace function fl_trade_vote(l text, i bigint) returns void language plpgsql security definer set search_path = public as $$
declare t fl_trade; g fl_league; r int := fl_me(l); need int;
begin
  select * into g from fl_league where league_id = l for update; select * into t from fl_trade where id = i and league_id = l for update;
  if t.status is distinct from 'review' or t.msg = 'wait' or g.trade_review <> 'vote' then raise exception 'Hier kann gerade nicht abgestimmt werden'; end if;
  if r = any(t.teams) then raise exception 'Beteiligte stimmen nicht ab'; end if;
  need := greatest(2, ceil(g.teams / 3.0)::int);
  update fl_trade set votes = case when r = any(votes) then array_remove(votes, r) else votes || r end where id = i returning * into t;
  if cardinality(t.votes) >= need then update fl_trade set status = 'vetoed', done_at = fl_now() where id = i; perform fl_tell(l, x, 'trade', 'Euer Trade wurde von der Liga abgelehnt.', 'Your trade was vetoed by the league.', 'trades') from unnest(t.teams) x; end if;
  perform fl_touch(l);
end $$;
create or replace function fl_c_trade(l text, i bigint, yes boolean) returns void language plpgsql security definer set search_path = public as $$
declare t fl_trade;
begin
  perform fl_boss(l); perform 1 from fl_league where league_id = l for update; select * into t from fl_trade where id = i and league_id = l for update;
  if t.status is distinct from 'review' then raise exception 'Dieser Trade ist nicht in Prüfung'; end if;
  if yes then update fl_trade set review_until = fl_now() where id = i; perform fl_trade_exec(i);
  else update fl_trade set status = 'vetoed', done_at = fl_now() where id = i; perform fl_tell(l, x, 'trade', 'Der Kommissar hat euren Trade abgelehnt.', 'The commissioner vetoed your trade.', 'trades') from unnest(t.teams) x; perform fl_touch(l); end if;
end $$;
