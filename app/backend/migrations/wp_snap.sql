-- Siegchance-Schnappschüsse: die App schreibt während Live-Spieltagen alle 2 Minuten je Matchup den Wert der Siegchance-Leiste
create table if not exists public.wp_snap(
  league_id text not null, season text not null, week int not null, mu text not null,
  bucket bigint not null, ts timestamptz not null default now(),
  p real not null, a real, b real,
  primary key(league_id,season,week,mu,bucket));
alter table public.wp_snap enable row level security;
drop policy if exists wp_snap_read on public.wp_snap;
create policy wp_snap_read on public.wp_snap for select to anon, authenticated using (true);
grant select on public.wp_snap to anon, authenticated;
create or replace function public.wp_snap_put(l text, s text, w int, m text, p real, a real, b real)
returns void language sql security definer set search_path = public as $$
  insert into public.wp_snap(league_id,season,week,mu,bucket,p,a,b)
  select l,s,w,m,floor(extract(epoch from now())/120)::bigint,p,a,b
  where p between 0 and 1 and length(l) < 40 and length(s) < 8 and length(m) < 200 and w between 1 and 22
    and (a is null or abs(a) < 10000) and (b is null or abs(b) < 10000)
  on conflict do nothing
$$;
revoke all on function public.wp_snap_put(text,text,int,text,real,real,real) from public;
grant execute on function public.wp_snap_put(text,text,int,text,real,real,real) to anon, authenticated;
