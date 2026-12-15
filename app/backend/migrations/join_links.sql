-- Ein gemeinsamer Liga-Link: jeder mit dem Link meldet sich an und wählt ein freies Team.
-- Der Kommissar kann den Link erneuern oder zurückziehen.
create table if not exists join_links (
  league_id text primary key references leagues(league_id) on delete cascade,
  token text not null unique default encode(gen_random_bytes(12), 'hex'),
  created_at timestamptz not null default now()
);
alter table join_links enable row level security; -- nur über die Funktionen unten

create or replace function join_link(l text, renew boolean default false) returns text
language plpgsql security definer set search_path = public as $$
declare t text;
begin
  perform need_pw();
  if not is_commish(l) then raise exception 'Nur der Kommissar kann den Liga-Link verwalten'; end if;
  if renew then delete from join_links where league_id = l; end if;
  insert into join_links(league_id) values (l) on conflict (league_id) do nothing;
  select token into t from join_links where league_id = l;
  return t;
end $$;

create or replace function join_link_state(l text) returns text
language plpgsql stable security definer set search_path = public as $$
begin
  perform need_pw();
  if not is_commish(l) then raise exception 'Nur für den Kommissar'; end if;
  return (select token from join_links where league_id = l);
end $$;

create or replace function revoke_join_link(l text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform need_pw();
  if not is_commish(l) then raise exception 'Nur der Kommissar kann den Liga-Link verwalten'; end if;
  delete from join_links where league_id = l;
end $$;

-- Für die Team-Auswahl: gültiger Link? welche Teams sind schon vergeben?
create or replace function join_info(t text) returns json
language plpgsql stable security definer set search_path = public as $$
declare l text;
begin
  perform need_pw();
  select league_id into l from join_links where token = t;
  if l is null then raise exception 'Liga-Link ungültig oder zurückgezogen'; end if;
  return json_build_object('league_id', l,
    'taken', coalesce((select json_agg(roster_id) from members where league_id = l), '[]'::json),
    'mine', (select roster_id from members where league_id = l and user_id = auth.uid()));
end $$;

create or replace function join_league(t text, r int) returns json
language plpgsql security definer set search_path = public as $$
declare l text;
begin
  perform need_pw();
  select league_id into l from join_links where token = t;
  if l is null then raise exception 'Liga-Link ungültig oder zurückgezogen'; end if;
  if exists (select 1 from members where league_id = l and user_id = auth.uid()) then
    raise exception 'Du bist in dieser Liga schon einem Team zugeordnet'; end if;
  if exists (select 1 from members where league_id = l and roster_id = r) then
    raise exception 'Dieses Team ist schon vergeben'; end if;
  insert into members(league_id, user_id, roster_id) values (l, auth.uid(), r);
  delete from invites where league_id = l and roster_id = r;
  return json_build_object('league_id', l, 'roster_id', r);
end $$;

revoke all on function join_link(text, boolean), join_link_state(text), revoke_join_link(text), join_info(text), join_league(text, int) from public, anon;
grant execute on function join_link(text, boolean), join_link_state(text), revoke_join_link(text), join_info(text), join_league(text, int) to authenticated;
