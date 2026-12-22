import type { ScoringOverride } from '../src/scoring.js';
/**
 * Gemeinsames Speichern über Supabase: Login per E-Mail-Code oder -Link, Liga aktivieren, Einladungen, Aufstellungen und OL-Wahl.
 * Ohne Eintrag in config.json (supabaseUrl, supabaseAnonKey) bleibt die App im lokalen Modus.
 * Der Client wird über ein schmales Interface angesprochen, damit Tests ihn ersetzen können.
 */
import type { Lineups } from '../src/lineup.js';
import type { OLPick } from '../src/olpick.js';
import { tr, T } from './i18n.js';
import { isOwn } from './ownapi.js';

export interface SbLike {
  auth: {
    getSession(): Promise<{ data: { session: { user: { id: string; email?: string } } | null } }>;
    signInWithOtp(a: { email: string; options?: { emailRedirectTo?: string; shouldCreateUser?: boolean } }): Promise<{ error: { message: string } | null }>;
    signInWithPassword(a: { email: string; password: string }): Promise<{ data?: { session: { user: { id: string; email?: string } } | null }; error: { message: string } | null }>;
    updateUser(a: { password: string }): Promise<{ error: { message: string } | null }>;
    verifyOtp(a: { email: string; token: string; type: 'email' } | { token_hash: string; type: OtpType }): Promise<{ data?: { session: { user: { id: string; email?: string } } | null } | null; error: { message: string } | null }>;
    signOut(): Promise<unknown>;
  };
  rpc(fn: string, args: Record<string, unknown>): PromiseLike<{ data: any; error: { message: string } | null }>;
  from(table: string): { select(cols: string): { eq(c: string, v: unknown): { eq(c: string, v: unknown): PromiseLike<{ data: any[] | null; error: { message: string } | null }> } } };
}
/** Arten von Bestätigungslinks, die in den Mailvorlagen (backend/mail) vorkommen */
export type OtpType = 'email' | 'signup' | 'magiclink' | 'invite' | 'recovery' | 'email_change';
const OTP_TYPES: OtpType[] = ['email', 'signup', 'magiclink', 'invite', 'recovery', 'email_change'];

/**
 * Bestätigungslink aus der E-Mail: Die Vorlagen hängen „#ffl-th=<token_hash>&ffl-typ=<art>“ an die App-Adresse.
 * Der Link selbst meldet noch nicht an – erst der Klick auf „Anmelden“ löst den Token ein.
 * So verbrauchen Link-Scanner (z. B. Outlook Safe Links), die Links vorab öffnen, den Token nicht.
 */
export function mailLinkFromHash(hash: string): { tokenHash: string; type: OtpType } | null {
  const p = new URLSearchParams(hash.replace(/^#/, ''));
  const th = p.get('ffl-th'), typ = (p.get('ffl-typ') || 'email') as OtpType;
  return th && /^[A-Za-z0-9_-]{8,}$/.test(th) ? { tokenHash: th, type: OTP_TYPES.includes(typ) ? typ : 'email' } : null;
}

export interface Status { claimed: boolean; roster_id: number | null; commish: boolean; settings?: { scoringOverride?: ScoringOverride | null; scoringDecided?: boolean; duels?: 1 | 3 | null } | null }
export interface Member { roster_id: number; email: string | null; invited: boolean }

const msg = (e: { message: string } | null) => (e ? tr(e.message.replace(/^.*?ERROR:\s*/, '')) : null);

export class Cloud {
  user: { id: string; email?: string } | null = null;
  constructor(readonly sb: SbLike, readonly leagueId: string) {}

  /** Erstellt den echten Supabase-Client (nur wenn konfiguriert). Tests setzen window.__FFL_SB. */
  static async create(leagueId: string, cfg: { supabaseUrl?: string; supabaseAnonKey?: string } | null): Promise<Cloud | null> {
    const fake = (globalThis as any).__FFL_SB as SbLike | undefined;
    if (fake) return new Cloud(fake, leagueId).init();
    if (!cfg?.supabaseUrl || !cfg?.supabaseAnonKey) return null;
    const { createClient } = await import('@supabase/supabase-js');
    const sb = createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, { auth: { persistSession: true, detectSessionInUrl: true, flowType: 'implicit' } }) as unknown as SbLike;
    return new Cloud(sb, leagueId).init();
  }
  async init() { const { data } = await this.sb.auth.getSession(); this.user = data.session?.user ?? null; return this; }

  /** Code und Link per E-Mail; create = false legt kein neues Konto an (Passwort vergessen). */
  async signIn(email: string, create = true) {
    const u = new URL(location.href); u.hash = '';
    // Ansicht merken: der Anmelde-Link verliert den #-Teil (Beta stellt sie danach wieder her)
    try { if (location.hash && !/access_token|error=/.test(location.hash)) localStorage.setItem('ffl-ret', location.hash); } catch { /* egal */ }
    const { error } = await this.sb.auth.signInWithOtp({ email, options: { emailRedirectTo: u.toString(), shouldCreateUser: create } });
    return msg(error);
  }
  /** Gibt es zu der Adresse schon ein Konto – und hat es ein Passwort? null = unbekannt (Fehler) */
  async accountState(email: string): Promise<'none' | 'nopw' | 'pw' | null> {
    const r = await this.call<string>('account_state', { e: email });
    return r.data === 'none' || r.data === 'nopw' || r.data === 'pw' ? r.data : null;
  }
  /** Code aus der E-Mail eingeben (funktioniert auch, wenn die Mail auf einem anderen Gerät gelesen wird). */
  async verifyCode(email: string, code: string) {
    const { data, error } = await this.sb.auth.verifyOtp({ email, token: code.replace(/\s+/g, ''), type: 'email' });
    if (!error) this.user = data?.session?.user ?? this.user;
    return msg(error);
  }
  /** Bestätigungslink aus der E-Mail einlösen (erst nach Klick auf „Anmelden“, siehe mailLinkFromHash). */
  async verifyLink(tokenHash: string, type: OtpType) {
    const { data, error } = await this.sb.auth.verifyOtp({ token_hash: tokenHash, type });
    if (!error) this.user = data?.session?.user ?? this.user;
    return msg(error);
  }
  /** Anmelden mit Passwort (auf jedem Gerät, auch in der installierten App ohne E-Mail). */
  async signInPassword(email: string, password: string) {
    const { data, error } = await this.sb.auth.signInWithPassword({ email, password });
    if (!error) this.user = data?.session?.user ?? this.user;
    return msg(error);
  }
  /** Passwort für das angemeldete Konto festlegen oder ändern. */
  async setPassword(password: string) { const { error } = await this.sb.auth.updateUser({ password }); return msg(error); }
  async signOut() { await this.sb.auth.signOut(); this.user = null; }
  /** Abmelden auf allen Geräten: widerruft alle Sitzungen dieses Kontos (z. B. bei verlorenem Handy) */
  async signOutAll() { const r = await (this.sb.auth as any).signOut({ scope: 'global' }); this.user = null; return msg(r?.error ?? null); }
  /** Ligen, in denen das angemeldete Konto Mitglied ist (Startbildschirm) */
  async myLeagues(): Promise<{ league_id: string; name: string; roster_id: number | null; commish: boolean }[]> { const r = await this.call<any[]>('my_leagues', {}); return Array.isArray(r.data) ? r.data : []; }

  /** Funktionen der eigenen Ligen (fl_*) */
  own<T = any>(fn: string, args: Record<string, unknown> = {}) { return this.call<T>(fn, args); }
  private async call<T>(fn: string, args: Record<string, unknown>): Promise<{ data: T | null; error: string | null }> {
    // Beta-Testumgebung: schreibende Aufrufe gehen nie an den Server
    if ((globalThis as any).FFL_BETA && !isOwn(this.leagueId) && /^(save_|set_|claim_|takeover_|move_|remove_|revoke_|delete_)/.test(fn)) return { data: null, error: T('Beta-Testumgebung: Hier wird nichts gespeichert.', 'Beta test environment: nothing is saved here.') };
    const { data, error } = await this.sb.rpc(fn, args);
    return { data: data as T, error: msg(error) };
  }
  async status(): Promise<Status> {
    const r = await this.call<Status>('my_status', { l: this.leagueId });
    return r.data ?? { claimed: false, roster_id: null, commish: false };
  }
  /** Server-Berechnung der Liga anstoßen (nur Kommissar); wartet höchstens 2 s, Fehler sind egal. */
  async recompute() {
    try {
      const inv = (this.sb as any).functions?.invoke?.('nachrechnen', { body: { league: this.leagueId } });
      if (inv) await Promise.race([inv, new Promise(r => setTimeout(r, 2000))]);
    } catch { /* ohne Nachrechnen weiter – der nächste planmäßige Lauf holt es nach */ }
  }
  /** Prüfcode für die Aktivierung: muss in den Sleeper-Teamnamen eines Sleeper-Kommissars */
  claimCode() { return this.call<string>('claim_code', { l: this.leagueId }); }
  /** echte Sleeper-Kommissare übernehmen eine fremd aktivierte Liga (Prüfcode im Sleeper-Teamnamen) */
  takeover(name: string) { return this.call('takeover_league', { l: this.leagueId, n: name }).then(r => r.error); }
  claim(name: string, rosterId: number) { return this.call('claim_league', { l: this.leagueId, n: name, my_roster_id: rosterId }).then(r => r.error); }
  redeem(token: string) { return this.call<{ league_id: string; roster_id: number }>('redeem_invite', { t: token }); }
  /** gemeinsamer Liga-Link (Kommissar): vorhandenen holen oder anlegen; renew = neuen Token erzeugen */
  joinLink(renew = false) { return this.call<string>('join_link', { l: this.leagueId, renew }); }
  joinLinkState() { return this.call<string | null>('join_link_state', { l: this.leagueId }); }
  async revokeJoinLink() { return (await this.call('revoke_join_link', { l: this.leagueId })).error; }
  joinInfo(token: string) { return this.call<{ league_id: string; taken: number[]; mine: number | null }>('join_info', { t: token }); }
  joinLeague(token: string, rosterId: number) { return this.call<{ league_id: string; roster_id: number }>('join_league', { t: token, r: rosterId }); }
  createInvite(rosterId: number) { return this.call<string>('create_invite', { l: this.leagueId, r: rosterId }); }
  members() { return this.call<Member[]>('league_members', { l: this.leagueId }).then(r => ({ data: r.data || [], error: r.error })); }
  moveMember(from: number, to: number) { return this.call('move_member', { l: this.leagueId, r_from: from, r_to: to }).then(r => r.error); }
  /** Kommissar: Konto per E-Mail einem Team zuordnen (auch wenn die Person noch kein Team gewählt hat) */
  assignMember(email: string, rosterId: number) { return this.call<{ roster_id: number }>('assign_member', { l: this.leagueId, e: email, r: rosterId }).then(r => r.error); }
  /** Kommissar: Konten, die den Liga-Link geöffnet, aber noch kein Team gewählt haben */
  async waiting(): Promise<{ email: string; at: string }[]> { const r = await this.call<{ email: string; at: string }[]>('join_waiting_list', { l: this.leagueId }); return r.data || []; }
  /** Manager komplett entfernen; fromWeek/season: ab hier gespeicherte Aufstellungen löschen (nur Wochen ohne Anpfiff) */
  removeMember(rosterId: number, fromWeek?: number | null, season?: string) { return this.call('remove_member', { l: this.leagueId, r: rosterId, from_week: fromWeek ?? null, s: season ?? null }).then(r => r.error); }
  /** Festgelegte Duelle und Scoring der Liga für alle, die nicht Mitglied sind (null = Liga nicht eingerichtet). */
  async publicSettings(): Promise<{ scoringDecided: true; scoringOverride: any; duels: 1 | 3 | null } | null> {
    const r = await this.call<{ league_id: string; scoring_override: any; duels?: number | null }[]>('public_leagues', {});
    if (r.error) throw new Error(r.error);
    const x = (r.data || []).find(l => l.league_id === this.leagueId);
    return x ? { scoringDecided: true, scoringOverride: x.scoring_override || null, duels: ([1, 3] as const).find(n => n === x.duels) ?? null } : null;
  }
  deleteLeague() { return this.call('delete_league', { l: this.leagueId }).then(r => r.error); }
  setSettings(s: Record<string, unknown>) { return this.call('set_settings', { l: this.leagueId, s }).then(r => r.error); }
  saveLineup(season: string, week: number, starters: string[]) { return this.call('save_lineup', { l: this.leagueId, s: season, w: week, st: starters }).then(r => r.error); }
  saveOl(season: string, week: number, pick: OLPick) { return this.call('save_ol_pick', { l: this.leagueId, s: season, w: week, p: pick }).then(r => r.error); }

  /** Öffentliche App-Aufstellungen der Liga (auch ohne Anmeldung; zählen für die ganze Liga). */
  async publicLineups(season: string): Promise<{ lineups: Lineups; ol: Record<string, Record<string, OLPick>> } | null> {
    const r = await this.call<{ lineups: Lineups; ol: Record<string, Record<string, OLPick>> }>('public_lineups', { l: this.leagueId, s: season });
    return r.data && (Object.keys(r.data.lineups || {}).length || Object.keys(r.data.ol || {}).length) ? { lineups: r.data.lineups || {}, ol: r.data.ol || {} } : null;
  }
  /** Alle Aufstellungen und OL-Wahlen der Liga für eine Saison (sichtbar nur für Mitglieder). */
  async load(season: string): Promise<{ lineups: Lineups; ol: Record<string, Record<string, OLPick>> }> {
    const [a, b] = await Promise.all([
      this.sb.from('lineups').select('week,roster_id,starters').eq('league_id', this.leagueId).eq('season', season),
      this.sb.from('ol_picks').select('week,roster_id,pick').eq('league_id', this.leagueId).eq('season', season),
    ]);
    const lineups: Lineups = {}, ol: Record<string, Record<string, OLPick>> = {};
    for (const r of a.data || []) (lineups[String(r.week)] ||= {})[String(r.roster_id)] = r.starters;
    for (const r of b.data || []) (ol[String(r.week)] ||= {})[String(r.roster_id)] = r.pick;
    return { lineups, ol };
  }
}
