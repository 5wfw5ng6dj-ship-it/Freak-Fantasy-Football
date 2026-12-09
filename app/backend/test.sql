grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on all functions in schema public to authenticated;
-- Daten als Admin
insert into leagues values ('L1','Test','00000000-0000-0000-0000-000000000001');
insert into members values ('L1','00000000-0000-0000-0000-000000000001',1),('L1','00000000-0000-0000-0000-000000000002',2);
insert into player_team values ('p1','BUF'),('p2','KC'),('p3','BUF'),('p4','KC');
insert into kickoffs values ('2026',14,'BUF',now()-interval '1 hour'),('2026',14,'KC',now()+interval '2 days');
set role authenticated;
select set_config('request.uid','00000000-0000-0000-0000-000000000002',false);
select save_lineup('L1','2026',14,array['p2','p4']);                       -- KC noch offen: ok
\echo 'Erwartet Fehler (BUF-Spieler gesperrt):'
select save_lineup('L1','2026',14,array['p1','p4']);
select save_lineup('L1','2026',14,array['p4','p2']);                       -- Tausch zweier offener: ok
select save_ol_pick('L1','2026',14,'{"kind":"players","players":[{"id":"a","role":"T"}]}');
\echo 'Erwartet Fehler (6 OL):'
select save_ol_pick('L1','2026',14,'{"kind":"players","players":[{},{},{},{},{},{}]}');
\echo 'Erwartet Fehler (direktes Schreiben):'
insert into lineups values ('L1','2026',14,1,array['x']);
select roster_id, starters from lineups;
select set_config('request.uid','00000000-0000-0000-0000-000000000003',false);
\echo 'Nichtmitglied sieht nichts:'
select count(*) from lineups;
\echo 'Erwartet Fehler (kein Team):'
select save_lineup('L1','2026',14,array['p2']);
