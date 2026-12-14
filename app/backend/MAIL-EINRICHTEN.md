# Anmelde-Mails einrichten (Resend + Supabase)

Ziel: Anmelde-Mails kommen schnell, nicht im Spam und von der eigenen Domain. Sie enthalten einen **Code** und einen **Link**.
Der Link meldet erst nach einem Klick auf „Anmelden“ in der App an. So machen Link-Scanner (Outlook Safe Links, Firmen-Virenscanner), die Links vorab öffnen, den Link nicht ungültig.

Voraussetzung: Die Domain `freakfantasyfootball.com` ist registriert und du kannst ihre DNS-Einträge bearbeiten.

## 1. Resend

1. Konto auf https://resend.com anlegen (der Gratis-Tarif hat 3.000 Mails im Monat und höchstens 100 am Tag).
2. **Domains → Add Domain**: `mail.freakfantasyfootball.com` (Region **EU / Frankfurt**, wenn angeboten).
3. Die angezeigten DNS-Einträge (MX, SPF-TXT, DKIM-TXT) beim Domain-Anbieter eintragen und warten, bis Resend „Verified“ zeigt.
4. Zusätzlich DMARC beim Domain-Anbieter eintragen:
   `TXT  _dmarc.freakfantasyfootball.com  v=DMARC1; p=none; rua=mailto:<deine Adresse>`
   (Nach ein paar Wochen ohne Probleme auf `p=quarantine` stellen.)
5. Bei der Domain **Click Tracking** und **Open Tracking** ausgeschaltet lassen. Sonst schreibt Resend die Anmeldelinks um.
6. **API Keys → Create API Key**, Berechtigung „Sending access“, nur für diese Domain. Den Schlüssel nicht ins Repository legen.

## 2. Supabase → Authentication

**Emails → SMTP Settings → Enable custom SMTP**

| Feld | Wert |
|---|---|
| Sender email | `login@mail.freakfantasyfootball.com` |
| Sender name | `Freak Fantasy Football` |
| Host | `smtp.resend.com` |
| Port | `465` |
| Username | `resend` |
| Password | der API-Schlüssel aus Schritt 1.6 |

**Rate Limits**: „Rate limit for sending emails“ auf etwa 100 pro Stunde stellen (gilt erst mit eigenem SMTP).

**Emails → Templates**: Betreff und Inhalt aus diesen Dateien übernehmen. Der Betreff steht jeweils oben in der Datei.

| Vorlage | Datei |
|---|---|
| Magic Link | `mail/magic-link.html` |
| Confirm signup | `mail/confirm-signup.html` |

Die Vorlagen sind zweisprachig (DE/EN), weil Supabase je Vorlage nur eine Sprache kennt.

**Providers → Email**: „Email OTP Length“ bei 6 lassen, „Email OTP Expiration“ bei 3600 Sekunden (1 Stunde, so steht es in den Mails).

**URL Configuration → Redirect URLs**: zusätzlich zu den GitHub-Pages-Adressen, sobald die Domain läuft:
`https://freakfantasyfootball.com/app/**`

## 3. Testen

1. In der App **Anmelden → Code per E-Mail senden**.
2. Prüfen: Die Mail kommt von `login@mail.freakfantasyfootball.com` und nicht im Spam an. In Gmail unter „Original anzeigen“ sollten SPF, DKIM und DMARC jeweils `PASS` zeigen.
3. Den Code eingeben: Du bist angemeldet.
4. Erneut anfordern und diesmal den Button öffnen: Die App fragt „Anmelden“, nach dem Klick bist du angemeldet.
5. Einladung testen: Einladungslink öffnen → Code anfordern → Link aus der Mail → „Anmelden“. Danach bist du dem Team zugeordnet.
