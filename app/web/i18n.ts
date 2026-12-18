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
