-- Ablauf-Test: psql -d <db> -f test_stub.sql -f schema.sql -f test.sql
-- Erwartete Fehler sind mit "ERWARTET FEHLER" angekündigt; alles andere muss durchlaufen.
\set ON_ERROR_STOP 0
insert into player_team values ('p1','BUF'),('p2','KC'),('p3','BUF'),('p4','KC');
insert into kickoffs values ('2026',14,'BUF',now()-interval '1 hour'),('2026',14,'KC',now()+interval '2 days');
set role authenticated;

-- Kommissar aktiviert die Liga mit Team 1
select set_config('request.uid','00000000-0000-0000-0000-000000000001',false);
select my_status('L1') as vorher;
select claim_league('L1','Test-Liga',1);
select my_status('L1') as kommissar;
\echo 'ERWARTET FEHLER: zweites Aktivieren'
select claim_league('L1','Test-Liga',1);
select create_invite('L1',2) is not null as einladung_erzeugt;
select set_config('test.token', (select token from invites where roster_id = 2), false);

-- Spieler ohne Einladung: kein Team, sieht nichts, darf nicht speichern
select set_config('request.uid','00000000-0000-0000-0000-000000000002',false);
select my_status('L1') as ohne_einladung;
\echo 'ERWARTET FEHLER: speichern ohne Team'
select save_lineup('L1','2026',14,array['p2']);
\echo 'ERWARTET FEHLER: Einladungen lesen ist nur für den Kommissar'
select count(*) as sichtbare_einladungen from invites;

-- Einladung einlösen → Team 2
select redeem_invite(current_setting('test.token')) as eingeloest;
select my_status('L1') as spieler;
\echo 'ERWARTET FEHLER: Token ist verbraucht'
select redeem_invite(current_setting('test.token'));
select save_lineup('L1','2026',14,array['p2','p4']);
\echo 'ERWARTET FEHLER: gesperrter BUF-Spieler'
select save_lineup('L1','2026',14,array['p1','p4']);
select save_ol_pick('L1','2026',14,'{"kind":"team","team":"BUF"}');
\echo 'ERWARTET FEHLER: Einzel-OL abgeschaltet'
select save_ol_pick('L1','2026',14,'{"kind":"players","players":[{"id":"1","role":"T"},{"id":"2","role":"G"},{"id":"3","role":"C"}]}');
\echo 'ERWARTET FEHLER: zwei Tackles'
select save_ol_pick('L1','2026',14,'{"kind":"players","players":[{"id":"1","role":"T"},{"id":"2","role":"T"}]}');
\echo 'ERWARTET FEHLER: vier Spieler'
select save_ol_pick('L1','2026',14,'{"kind":"players","players":[{"id":"1","role":"T"},{"id":"2","role":"G"},{"id":"3","role":"C"},{"id":"4","role":"G"}]}');
\echo 'ERWARTET FEHLER: Kommissar-Übersicht für Spieler'
select * from league_members('L1');

-- Fremder sieht nichts
select set_config('request.uid','00000000-0000-0000-0000-000000000003',false);
select count(*) as fremd_sieht from lineups;
\echo 'ERWARTET FEHLER: fremde Einladung erzeugen'
select create_invite('L1',3);

-- Kommissar-Übersicht
select set_config('request.uid','00000000-0000-0000-0000-000000000001',false);
select create_invite('L1',3) is not null as einladung_team3;
select * from league_members('L1') order by roster_id;
select roster_id, starters from lineups order by roster_id;
select roster_id, pick from ol_picks order by roster_id;
select remove_member('L1',2);
select * from league_members('L1') order by roster_id;

-- Liga-Einstellungen
select set_config('request.uid','00000000-0000-0000-0000-000000000001',false);
select set_settings('L1','{"scoringDecided":true,"scoringOverride":{"all":{"idp_tkl_solo":1.5,"idp_sack":4,"rec":0,"pass_yd":0.04},"DB":{"idp_pass_def":2.5}}}');
select my_status('L1')->'settings' as einstellungen;
\echo 'ERWARTET FEHLER: Wert nicht auf 0,5'
select set_settings('L1','{"scoringOverride":{"all":{"idp_sack":3.3}}}');
\echo 'ERWARTET FEHLER: Positionswert für Offense-Stat'
select set_settings('L1','{"scoringOverride":{"DB":{"pass_td":10}}}');
select set_config('request.uid','00000000-0000-0000-0000-000000000003',false);
\echo 'ERWARTET FEHLER: Einstellungen nur Kommissar'
select set_settings('L1','{}');
