set -e
P="psql -h /tmp/pg -p 5499 -U postgres -v ON_ERROR_STOP=1 -q -d t"
curl -s https://api.sleeper.app/schedule/nfl/regular/2026 > /tmp/pg/sched.json; chmod a+r /tmp/pg/sched.json
$P -c "insert into kickoffs select '2026',(x->>'week')::int,t,((x->>'date')||' 18:00+00')::timestamptz from jsonb_array_elements(pg_read_file('/tmp/pg/sched.json')::jsonb) x, unnest(array[x->>'home',x->>'away']) t on conflict do nothing"
$P -At -c "select 'spieler', fl_sync_players()" -c "insert into player_team select id, team from nfl_player where team is not null" 
$P -At -c "select 'stat0', fl_sync_stats(2026,0,'s')"
for w in $(seq 1 16); do $P -At -c "select fl_sync_stats(2026,$w,'s')"; done | tr '\n' ' '
$P -At -c "select fl_sync_stats(2026,16,'p')" -c "select 'groesse', pg_size_pretty(pg_total_relation_size('nfl_stat')), fl_nfl_week(2026)"
