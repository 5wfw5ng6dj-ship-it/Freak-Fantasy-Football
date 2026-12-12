/**
 * Cache für abgeschlossene Wochen: Eine Woche wird nur neu berechnet, wenn sich ihre Eingaben ändern.
 * Der Schlüssel ist eine Prüfsumme über genau die Daten, die die Wochenberechnung liest (siehe build.ts, weekKey).
 */
export interface WeekCache {
  get(key: string): Promise<any | null> | any | null;
  set(key: string, value: any): Promise<void> | void;
}

/** 64-Bit-Prüfsumme (zwei unabhängige 32-Bit-Hashes, cyrb53-Art), schnell und ohne Plattform-Abhängigkeit. */
export function hash64(s: string): string {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0') + s.length.toString(36);
}

/** Einfacher Cache im Speicher (Tests, eine Sitzung). */
export class MemoryWeekCache implements WeekCache {
  private m = new Map<string, any>();
  hits = 0; misses = 0;
  get(k: string) { const v = this.m.get(k); if (v === undefined) { this.misses++; return null; } this.hits++; return structuredClone(v); }
  set(k: string, v: any) { this.m.set(k, structuredClone(v)); }
}
