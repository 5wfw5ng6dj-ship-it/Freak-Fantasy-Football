# Server einrichten (Supabase, kostenloser Tarif)

1. Auf https://supabase.com ein Konto und ein neues Projekt anlegen (Region z. B. Frankfurt, Datenbank-Passwort sicher aufbewahren).
2. Im Projekt **SQL Editor** öffnen, den Inhalt von `schema.sql` einfügen und ausführen.
3. **Authentication → Providers → Email**: aktiviert lassen, „Confirm email“ an. Anmeldung läuft per Code oder Link aus der E-Mail (danach optional Passwort). Eigener Mailversand und Mailvorlagen: siehe `MAIL-EINRICHTEN.md`.
4. **Authentication → URL Configuration**:
   - Site URL: `https://5wfw5ng6dj-ship-it.github.io/Freak-Fantasy-Football/app/`
   - Redirect URLs: dieselbe Adresse, zusätzlich `https://5wfw5ng6dj-ship-it.github.io/Freak-Fantasy-Football/app/**`
5. **Project Settings → API**: „Project URL“ und den Schlüssel „anon public“ an Claude geben. Der anon-Schlüssel ist für den Browser gedacht; geschützt wird alles über die Regeln in `schema.sql`. Den „service_role“-Schlüssel nie weitergeben.
6. Claude legt damit `app/config.json` an (`{"supabaseUrl": "…", "supabaseAnonKey": "…"}`) und testet Anmeldung, Aktivieren und Speichern.

Danach in der App: **Anmelden** → Code aus der E-Mail eingeben oder Link öffnen und „Anmelden“ tippen → **Konto** → „Liga aktivieren“ (wer aktiviert, wird Kommissar) → für jedes Team „Einladungslink“ erzeugen und verschicken.

Noch offen: zeitgesteuerter Import von Anstoßzeiten (`kickoffs`) und NFL-Teams der Spieler (`player_team`). Bis dahin sperrt nur die App selbst (ESPN-Spielstatus), der Server prüft Sperren erst nach diesem Import.
