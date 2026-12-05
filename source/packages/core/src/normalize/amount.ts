/** Parse a printed amount ("Rs. 19,964", "38209CR", "500-") into a number; null if absent/unparseable. */
export function parseAmount(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v !== 'string') return null;
  let s = v.trim().replace(/^(?:rs\.?|pkr)\s*/i, '').replace(/,/g, '').replace(/\s+/g, '');
  if (s === '' || s === '—' || s === '-' || /^n\/?a$/i.test(s)) return null;
  let neg = false;
  if (/cr$/i.test(s)) { neg = true; s = s.slice(0, -2); }
  else if (s.endsWith('-')) { neg = true; s = s.slice(0, -1); }
  if (!/^[-+]?(\d+\.?\d*|\.\d+)$/.test(s)) return null;
  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  return neg ? -Math.abs(n) : n;
}
