\set ON_ERROR_STOP 1
\timing on
set role authenticated; select set_config('request.uid','00000000-0000-0000-0000-000000000101',false) \g /dev/null
select fl_import('1389959398931070976', 1) as l \gset
select :'l';
select fl_import_week(:'l', w) from generate_series(1,18) w \g /dev/null
select length(fl_state(:'l')::text), length(fl_values(:'l')::text);
select length(fl_api(:'l','rosters')::text), length(fl_api(:'l','matchups/16')::text), length(fl_api(:'l','matchups/3')::text), length(fl_api(:'l','league')::text);
select x[2]::text||' '||(select 1) from (select array[1,2] x) q \g /dev/null
reset role;
select p.name, p.grp, v.* from fl_value v join nfl_player p on p.id=v.player_id where league_id=:'l' order by val desc limit 12;
select grp, count(*), max(val), round(avg(val)) from fl_value v join nfl_player p on p.id=v.player_id where league_id=:'l' group by 1;
