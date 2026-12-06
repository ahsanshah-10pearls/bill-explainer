const whole = (n: number) => Math.round(Math.abs(n)).toLocaleString('en-US');
const twoDp = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Whole rupees as printed, e.g. "Rs 3,430"; a negative amount is a credit: "Rs 54,770 credit". */
export function rs(n: number | null | undefined): string {
  if (n == null) return '—';
  return n < 0 ? `Rs ${whole(n)} credit` : `Rs ${whole(n)}`;
}
/** Exact decimals for tables, e.g. "1,054.00". */
export function amount(n: number | null | undefined): string {
  return n == null ? '—' : twoDp(n);
}
/** Money with exact decimals; a negative amount is a credit: "54,770.00 credit". */
export function money(n: number | null | undefined): string {
  if (n == null) return '—';
  return n < 0 ? `${twoDp(Math.abs(n))} credit` : twoDp(n);
}
/** Non-money numbers (units, readings, kW): integers without decimals, e.g. "901"; others with 2 decimals. */
export function num(n: number | null | undefined): string {
  if (n == null) return '—';
  return Number.isInteger(n) ? n.toLocaleString('en-US') : twoDp(n);
}
const LABELS: Record<string, string> = { fpa: 'FPA', gst: 'GST', sanctioned_load_kw: 'Sanctioned load (kW)' };
export const label = (s: string): string => LABELS[s] ?? s.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
