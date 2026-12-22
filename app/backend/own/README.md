# Eigene Ligen (ohne Sleeper)

Reihenfolge der Migrationen: `01_tabellen` → `02_kern` → `03_liga` → `04_transfers` → `05_draft` → `06_betrieb` (vergibt am Ende alle Rechte, daher nach jeder Änderung erneut ausführen).

Danach einmalig:

```sql
insert into fl_secret values ('notify_url', '<Projekt-URL>/functions/v1/notify'), ('notify_token', encode(extensions.gen_random_bytes(24), 'hex')) on conflict do nothing;
select fl_sync_players();                                   -- Spieler
select fl_sync_stats(2026, w, 's') from generate_series(0, 18) w;  -- Statistiken, bei Zeitlimit in Teilen
select cron.schedule('fl-minute', '* * * * *', 'call public.fl_cron()');
select cron.schedule('fl-daten', '41 * * * *', 'select public.fl_sync()');
```

- Edge Function `functions/notify` ohne JWT-Prüfung veröffentlichen; sie prüft das Token selbst und erzeugt beim ersten Aufruf das Schlüsselpaar für Web-Push. Der service_role-Schlüssel wird nirgends gebraucht.
- Liga-IDs: `99` + 12 Ziffern. `fl_api(l, path)` antwortet im Format der Sleeper-API, deshalb ist der Rechenkern unverändert.
- `fl_player` (Primärschlüssel Liga + Spieler) erzwingt: ein Spieler, ein Team. `fl_log` lässt sich nur erweitern.
- Sicherung: täglich je Liga in `fl_backup` (14 Tage), Wiederherstellen in der App unter Liga → Sicherungen.
