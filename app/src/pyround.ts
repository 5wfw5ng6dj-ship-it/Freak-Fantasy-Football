/**
 * Exakte Nachbildung von Pythons round(x, n): rundet die exakte Dezimaldarstellung
 * des Doubles, bei exaktem Gleichstand auf die gerade Ziffer (Banker's Rounding).
 * Nötig, damit die Ergebnisse 1:1 mit tools/build.py übereinstimmen.
 */
export function pyRound(x: number, nd = 0): number {
  if (!isFinite(x) || x === 0) return x;
  const neg = x < 0;
  // toFixed(60) liefert die exakte Dezimalentwicklung des Doubles (bis 60 Stellen reicht für |x| < 1e21)
  const s = Math.abs(x).toFixed(60);
  const [ip, fp] = s.split('.');
  const keep = fp.slice(0, nd), rest = fp.slice(nd);
  let digits = ip + keep;
  const first = rest.charCodeAt(0) - 48;
  const tail = rest.slice(1);
  const tieExact = first === 5 && /^0*$/.test(tail);
  const up = first > 5 || (first === 5 && !tieExact) || (tieExact && (digits.charCodeAt(digits.length - 1) - 48) % 2 === 1);
  if (up) {
    const arr = digits.split('').map(Number);
    let i = arr.length - 1;
    while (i >= 0) { if (arr[i] === 9) { arr[i] = 0; i--; } else { arr[i]++; break; } }
    if (i < 0) arr.unshift(1);
    digits = arr.join('');
  }
  const r = Number(digits.slice(0, digits.length - nd) + (nd ? '.' + digits.slice(digits.length - nd) : ''));
  return neg ? -r : r;
}

/**
 * Pythons sum() für Floats (ab 3.12 Neumaier-kompensiert). Ohne diese Nachbildung weichen Summen
 * in der letzten Binärstelle ab, und nach dem Runden auf 2 Stellen fehlt dann 0,01.
 */
export class PySum {
  private f = 0; private c = 0;
  add(x: number) { const t = this.f + x; if (Math.abs(this.f) >= Math.abs(x)) this.c += (this.f - t) + x; else this.c += (x - t) + this.f; this.f = t; return this; }
  get value() { return this.c && isFinite(this.c) ? this.f + this.c : this.f; }
}
export const pySum = (xs: Iterable<number>) => { const s = new PySum(); for (const x of xs) s.add(x); return s.value; };
