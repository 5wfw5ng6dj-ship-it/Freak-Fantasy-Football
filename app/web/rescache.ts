/**
 * Geräte-Cache für fertig berechnete Liga-Ergebnisse (Stufe 1 des Skalierungsplans).
 * Ein Eintrag gilt, solange sich nichts geändert hat, was die Berechnung beeinflusst:
 * Rechenkern-Version, Liga-Einstellungen, Kader und Starter (rosters), NFL-Woche, App-Aufstellungen und Scoring.
 * Zusätzlich verfällt er nach MAX_AGE, weil Prognosen und Verletzungsstatus sich laufend ändern.
 */
declare const __ENGINE__: string;
export const ENGINE = typeof __ENGINE__ === 'string' ? __ENGINE__ : 'dev';
const DB = 'ffl-cache', STORE = 'results';
export const MAX_AGE = 6 * 3600 * 1000;

function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((res, rej) => { const q = fn(db.transaction(STORE, mode).objectStore(STORE)); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
}
export interface Cached { sig: string; engine?: string; ts: number; files: Record<string, any> }
export async function getResult(league: string): Promise<Cached | null> {
  try { return ((await tx('readonly', s => s.get(league))) as Cached) || null; } catch { return null; }
}
export async function putResult(league: string, v: Cached): Promise<void> {
  try { await tx('readwrite', s => s.put(v, league)); } catch { /* Speicher voll oder privat: ohne Cache weiter */ }
}
export async function dropResult(league: string): Promise<void> {
  try { await tx('readwrite', s => s.delete(league)); } catch { /* egal */ }
}
