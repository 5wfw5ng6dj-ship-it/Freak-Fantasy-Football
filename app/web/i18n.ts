/**
 * Sprache der App: dieselbe Einstellung wie auf der Website (Zahnrad → Sprache).
 * Reihenfolge: Ansichtszustand der Liga, zuletzt gewählte Sprache, Browsersprache.
 */
export function isEn(): boolean {
  try {
    const s = JSON.parse(localStorage.getItem('duell-ui') || '{}');
    if (s.lang) return s.lang === 'en';
    const g = localStorage.getItem('ffl-lang');
    if (g) return g === 'en';
  } catch { /* ohne localStorage */ }
  return !/^de\b/i.test(navigator.language || 'de');
}
export const T = (de: string, en: string) => (isEn() ? en : de);
export const LOC = () => (isEn() ? 'en-US' : 'de-DE');
export function setLang(l: 'de' | 'en') {
  try {
    localStorage.setItem('ffl-lang', l);
    const s = JSON.parse(localStorage.getItem('duell-ui') || '{}'); s.lang = l; localStorage.setItem('duell-ui', JSON.stringify(s));
  } catch { /* egal */ }
}
/** Bezeichnungen der Stats im Scoring-Dialog */
const STAT_EN: Record<string, string> = {
  idp_tkl_solo: 'Solo tackle', idp_tkl_ast: 'Assisted tackle', idp_tkl_loss: 'Tackle for loss', idp_sack: 'Sack', idp_qb_hit: 'QB hit',
  idp_pass_def: 'Pass defended', idp_int: 'Interception', idp_ff: 'Forced fumble', idp_fum_rec: 'Fumble recovery',
  bonus_tkl_10p: 'Bonus 10+ tackles', bonus_sack_2p: 'Bonus 2+ sacks', idp_pass_def_3p: 'Bonus 3+ passes defended',
  rec: 'Reception (PPR)', fd: 'First down (RB, TE, WR)', rec_td: 'Receiving TD', rush_td: 'Rushing TD', pass_td: 'Passing TD', pass_cmp: 'Completion (QB)',
  bonus_rec_rb: 'PPR bonus RB', bonus_rec_te: 'PPR bonus TE', bonus_rec_wr: 'PPR bonus WR',
};
export const statLabel = (k: string, de: string | undefined) => (isEn() ? STAT_EN[k] || de || k : de || k);
/** Meldungen aus dem Rechenkern und vom Server (deutsch) für die englische Ansicht übersetzen */
const MSG: [RegExp, string][] = [
  [/^Wochen 1–(\d+)$/, 'weeks 1–$1'], [/^Prognose Woche (\d+)$/, 'forecast week $1'],
  [/^Erwartet (\d+) Plätze, erhalten (\d+)$/, 'Expected $1 slots, got $2'],
  [/^(.+) ist nicht im Kader$/, '$1 is not on the roster'], [/^(.+) doppelt aufgestellt$/, '$1 is in the lineup twice'],
  [/^(.+) passt nicht auf (\S+)$/, '$1 does not fit $2'],
  [/^Unbekanntes Team-Kürzel: (.*)$/, 'Unknown team abbreviation: $1'],
  [/^Keine OL-Spieler gewählt$/, 'No OL players picked'], [/^Höchstens (\d+) OL-Spieler$/, 'At most $1 OL players'],
  [/^Doppelt gewählt: (.*)$/, 'Picked twice: $1'],
  [/^Liga nicht gefunden – Liga-ID prüfen$/, 'League not found – check the league ID'],
  [/^Kein Team in dieser Liga$/, 'No team in this league'],
  [/^Spieler (\S+) ist gesperrt \(Spiel hat begonnen\)$/, 'Player $1 is locked (game has started)'],
  [/^Einzel-OL ist derzeit nicht verfügbar$/, 'Individual OL picks are currently not available'],
  [/^Einzel-OL: höchstens je ein Tackle, Guard und Center$/, 'Individual OL: at most one tackle, guard and center'],
  [/^Nicht angemeldet$/, 'Not signed in'], [/^Liga ist schon aktiviert$/, 'League is already activated'],
  [/^Nur der Kommissar kann einladen$/, 'Only the commissioner can invite'],
  [/^Einladung ungültig oder abgelaufen$/, 'Invite invalid or expired'],
  [/^Dieses Team ist schon einem anderen Konto zugeordnet$/, 'This team is already assigned to another account'],
  [/^Nur für den Kommissar$/, 'Commissioner only'],
  [/^Nur der Kommissar kann Liga-Einstellungen ändern$/, 'Only the commissioner can change league settings'],
  [/^Ungültige Einstellungen$/, 'Invalid settings'],
  [/^Ungültiges Scoring.*$/, 'Invalid scoring (IDP values only in steps of 0.5, position values only for IDP stats)'],
  [/^Der Server ist gerade nicht erreichbar$/, 'The server is currently not reachable'],
  // eigene Ligen (Datenbank-Funktionen fl_*)
  [/^Spieler (.+) ist gesperrt \(Spiel hat begonnen\)$/, '$1 is locked (game has started)'],
  [/^(.+) ist gesperrt \(Spiel hat begonnen\)$/, '$1 is locked (game has started)'],
  [/^(.+) ist nicht in deinem Kader$/, '$1 is not on your roster'],
  [/^(.+) ist nicht mehr bei (.+)$/, '$1 is no longer with $2'],
  [/^(.+) ist nicht mehr verfügbar$/, '$1 is no longer available'],
  [/^(.+) ist nicht verletzt gemeldet.*$/, '$1 is not listed as injured (needs Out, IR, PUP or suspended)'],
  [/^(.+) ist schon vergeben$/, '$1 is already taken'],
  [/^(.+) passt nicht auf den Platz (.+)$/, '$1 does not fit the $2 spot'],
  [/^(.+) steht nicht in deinem aktiven Kader$/, '$1 is not on your active roster'],
  [/^(.+) wurde danach schon weiterbewegt$/, '$1 has already moved on since then'],
  [/^(.+) wurde schon aus dem Taxi Squad.*$/, '$1 was already promoted from the taxi squad and cannot go back'],
  [/^Alle IR-Plätze sind belegt$/, 'All IR spots are taken'],
  [/^Alle Taxi-Plätze sind belegt$/, 'All taxi spots are taken'],
  [/^Aufstellung passt nicht zu den Kaderplätzen$/, 'The lineup does not match the roster spots'],
  [/^Beteiligte stimmen nicht ab$/, 'Teams involved cannot vote'],
  [/^Bitte dein Team wählen$/, 'Please choose your team'],
  [/^Bitte eine gerade Zahl von 2 bis 32 Teams wählen$/, 'Please choose an even number of teams from 2 to 32'],
  [/^Bitte einen Liganamen eingeben$/, 'Please enter a league name'],
  [/^Bitte einen Namen eingeben$/, 'Please enter a name'],
  [/^Bitte mindestens einen Waiver-Tag wählen$/, 'Please choose at least one waiver day'],
  [/^Das Auktionsbudget muss.*$/, 'The auction budget must be at least 1 per roster spot'],
  [/^Das FAAB-Budget von (.+) reicht nicht$/, '$1 does not have enough FAAB'],
  [/^Das Gebot muss höher sein als (.+)$/, 'The bid must be higher than $1'],
  [/^Das geht im aktuellen Zustand.*$/, 'This is not possible in the current state of the draft'],
  [/^Das ist nicht dein Team$/, 'This is not your team'],
  [/^Dein FAAB-Budget reicht dafür nicht$/, 'You do not have enough FAAB'],
  [/^Dein Kader ist voll – entlasse zuerst einen Spieler$/, 'Your roster is full – drop a player first'],
  [/^Dein Kader ist voll – wähle.*$/, 'Your roster is full – choose a player to drop'],
  [/^Dein Kader ist zu groß – entlasse zuerst (.+) Spieler$/, 'Your roster is over the limit – drop $1 player(s) first'],
  [/^Der Draft ist schon weiter.*$/, 'The draft has moved on – please choose again'],
  [/^Der Draft läuft gerade nicht$/, 'The draft is not running right now'],
  [/^Der Kader braucht 8 bis 60 Plätze$/, 'The roster needs 8 to 60 spots'],
  [/^Der Rookie-Draft kommt nach.*$/, 'The rookie draft comes after the startup draft'],
  [/^Der Rookie-Draft läuft über Picks.*$/, 'The rookie draft uses picks and cannot be an auction'],
  [/^Der Spieler ist schon dort$/, 'The player is already there'],
  [/^Der Startup-Draft ist nur.*$/, 'The startup draft is only possible before the first season'],
  [/^Der Taxi Squad ist nur für junge Spieler \(höchstens (.+) Jahre Erfahrung\)$/, 'The taxi squad is for young players only (up to $1 years of experience)'],
  [/^Die Draft-Reihenfolge ist unvollständig$/, 'The draft order is incomplete'],
  [/^Die Duell-Wertung braucht mindestens.*$/, 'Duel scoring needs at least one QB and IDP spots'],
  [/^Die Liga-ID besteht nur aus Ziffern$/, 'The league ID consists of digits only'],
  [/^Die Saison läuft noch$/, 'The season is still running'],
  [/^Die Trade-Deadline ist vorbei$/, 'The trade deadline has passed'],
  [/^Diese Liga-ID gibt es bei Sleeper nicht$/, 'This league ID does not exist on Sleeper'],
  [/^Diese Position gibt es in eurer Liga nicht$/, 'Your league does not use this position'],
  [/^Diese Sicherung gehört.*$/, 'This backup belongs to another season'],
  [/^Diese Woche ist abgeschlossen$/, 'This week is over'],
  [/^Diesen Managernamen gibt es.*$/, 'This manager name is already used in the league'],
  [/^Dieser Antrag ist schon erledigt$/, 'This claim has already been processed'],
  [/^Dieser Eintrag kann nicht.*$/, 'This entry cannot be reverted'],
  [/^Dieser Pick ist schon gemacht$/, 'This pick has already been made'],
  [/^Dieser Spieler ist nicht verfügbar$/, 'This player is not available'],
  [/^Dieser Trade ist nicht in Prüfung$/, 'This trade is not under review'],
  [/^Dieser Trade ist nicht mehr offen$/, 'This trade is no longer open'],
  [/^Dieses Angebot ist abgelaufen$/, 'This offer has expired'],
  [/^Draft nicht gefunden$/, 'Draft not found'],
  [/^Du bist nicht dran$/, 'It is not your turn'],
  [/^Du bist nicht mit Nominieren dran$/, 'It is not your turn to nominate'],
  [/^Du bist schon Höchstbietender$/, 'You already have the highest bid'],
  [/^Du hast schon 20 offene Angebote$/, 'You already have 20 open offers'],
  [/^Du kannst höchstens (.+) bieten$/, 'Your maximum bid is $1'],
  [/^Du musst selbst am Trade beteiligt sein$/, 'You must be part of the trade'],
  [/^Ein Draft-Pick ist nicht mehr verfügbar$/, 'A draft pick is no longer available'],
  [/^Ein Pick gehört nicht mehr (.+)$/, 'A pick no longer belongs to $1'],
  [/^Ein Pick wurde danach.*$/, 'A pick has already moved on since then'],
  [/^Ein Spieler ist doppelt aufgestellt$/, 'A player is in the lineup twice'],
  [/^Es gibt keine Rookie-Picks$/, 'There are no rookie picks'],
  [/^Es gibt noch keinen Pick$/, 'There is no pick yet'],
  [/^Es ist schon ein Draft angelegt$/, 'A draft is already set up'],
  [/^Es wird gerade ein anderer.*$/, 'Another player is being auctioned'],
  [/^Hier kann gerade nicht abgestimmt werden$/, 'Voting is not possible right now'],
  [/^Höchstens 10 eigene Ligen je Konto$/, 'At most 10 own leagues per account'],
  [/^Höchstens 3 Teams je Trade$/, 'At most 3 teams per trade'],
  [/^Höchstens so viele Runden.*$/, 'No more rounds than roster spots'],
  [/^In der Auktion wird.*$/, 'In an auction you nominate and bid'],
  [/^Kaderbewegungen sind erst.*$/, 'Roster moves are possible after the draft'],
  [/^Keine Sicherung von diesem Tag$/, 'No backup from this day'],
  [/^Schon zurückgedreht$/, 'Already reverted'],
  [/^Trade nicht gefunden$/, 'Trade not found'],
  [/^Trades sind erst ab dem Draft möglich$/, 'Trades open with the draft'],
  [/^Unbekannter Kaderplatz$/, 'Unknown roster spot'],
  [/^Unbekannter Spieler$/, 'Unknown player'],
  [/^Ungültiger (Betrag|Trade|Platz)$/, 'Invalid entry'],
  [/^Wähle mindestens einen Spieler oder Pick$/, 'Choose at least one player or pick'],
  [/^Während des Drafts nicht möglich$/, 'Not possible during the draft'],
  [/^Während des Drafts sind.*$/, 'Roster spots are fixed during the draft'],
  [/^Zuerst muss der Draft.*$/, 'The draft must be completed first'],
];
/** englische Meldungen von Supabase (Anmeldung) auf Deutsch */
const SB_DE: [RegExp, string][] = [
  [/^Invalid login credentials$/i, 'E-Mail oder Passwort falsch.'],
  [/^Email not confirmed$/i, 'E-Mail-Adresse noch nicht bestätigt – bitte „Code per E-Mail“ nutzen.'],
  [/^Token has expired or is invalid$/i, 'Der Code ist falsch oder abgelaufen.'],
  [/^For security purposes, you can only request this after (\d+) seconds?\.?$/i, 'Aus Sicherheitsgründen erst nach $1 Sekunden erneut möglich.'],
  [/^Email rate limit exceeded$/i, 'Zu viele E-Mails in kurzer Zeit – bitte etwas warten.'],
  [/^Signups not allowed for otp$/i, 'Zu dieser Adresse gibt es noch kein Konto.'],
  [/^User already registered$/i, 'Zu dieser Adresse gibt es schon ein Konto.'],
];
export function tr(m: string): string {
  if (!m) return m;
  if (!isEn()) { for (const [re, de] of SB_DE) if (re.test(m)) return m.replace(re, de); return m; }
  for (const [re, en] of MSG) if (re.test(m)) return m.replace(re, en);
  return m;
}
export function trList(ms: string[]): string[] { return ms.map(tr); }

/** Englische Meldungen von Supabase-Auth für die deutsche Ansicht */
const AUTH_DE: [RegExp, string][] = [
  [/invalid login credentials/i, 'E-Mail oder Passwort falsch. Passwort vergessen oder noch keins festgelegt? Tippe auf „Passwort vergessen?“ – du bekommst einen Code und legst danach ein neues fest.'],
  [/password should be at least (\d+)/i, 'Das Passwort braucht mindestens $1 Zeichen.'],
  [/should be different from the old password/i, 'Das neue Passwort muss sich vom alten unterscheiden.'],
  [/rate limit|too many|security purposes/i, 'Zu viele Versuche oder E-Mails in kurzer Zeit. Bitte etwas später erneut versuchen.'],
  [/token has expired|otp.*(expired|invalid)|expired or is invalid|invalid.*(token|otp)/i, 'Code oder Link ist abgelaufen oder wurde schon benutzt. Bitte einen neuen anfordern.'],
  [/email not confirmed/i, 'Die E-Mail-Adresse ist noch nicht bestätigt. Bitte zuerst mit Link anmelden.'],
  [/weak|pwned|known to be/i, 'Dieses Passwort ist zu schwach oder bekannt. Bitte ein anderes wählen.'],
  [/reauthentication|nonce/i, 'Zum Ändern des Passworts bitte zuerst neu mit Link anmelden.'],
  [/invalid email|unable to validate email/i, 'Ungültige E-Mail-Adresse.'],
];
export function authMsg(m: string | null): string | null {
  if (!m) return m;
  if (isEn()) return m;
  for (const [re, de] of AUTH_DE) { const r = m.match(re); if (r) return de.replace('$1', r[1] || ''); }
  return m;
}
