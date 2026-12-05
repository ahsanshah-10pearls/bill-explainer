const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

const pad = (n: number) => String(n).padStart(2, '0');

function monthIndex(name: string): number | null {
  const i = MONTHS.indexOf(name.slice(0, 3).toLowerCase());
  return i >= 0 && /^[a-z]+$/i.test(name) ? i + 1 : null;
}

function year(y: string): number {
  return y.length === 2 ? 2000 + Number(y) : Number(y);
}

/** Parse many printed date styles to YYYY-MM-DD; null if unparseable. */
export function parseDate(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const s = v.trim();
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (iso) return validDate(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  const m = /^(\d{1,2})(?:st|nd|rd|th)?[\s.-]*([A-Za-z]+)[\s.,-]*(\d{4}|\d{2})$/.exec(s);
  if (!m) return null;
  const mon = monthIndex(m[2]!);
  if (mon === null) return null;
  return validDate(year(m[3]!), mon, Number(m[1]));
}

function validDate(y: number, m: number, d: number): string | null {
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCMonth() !== m - 1) return null;
  return `${y}-${pad(m)}-${pad(d)}`;
}

/** Parse "MAR 2026", "Apr-26", "Sep25", "03/26", "2026-03" to YYYY-MM; null if unparseable. */
export function parseMonth(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const s = v.trim();
  const iso = /^(\d{4})-(\d{2})$/.exec(s);
  if (iso) return Number(iso[2]) >= 1 && Number(iso[2]) <= 12 ? s : null;
  const num = /^(\d{1,2})\/(\d{4}|\d{2})$/.exec(s);
  if (num) {
    const mm = Number(num[1]);
    return mm >= 1 && mm <= 12 ? `${year(num[2]!)}-${pad(mm)}` : null;
  }
  const m = /^([A-Za-z]+)[\s.,-]*(\d{4}|\d{2})$/.exec(s);
  if (!m) return null;
  const mon = monthIndex(m[1]!);
  return mon === null ? null : `${year(m[2]!)}-${pad(mon)}`;
}
