/** Whole rupees as printed, e.g. "Rs 3,430". */
export function rs(n: number | null | undefined): string {
  return n == null ? '—' : `Rs ${Math.round(n).toLocaleString('en-US')}`;
}
/** Exact decimals for tables, e.g. "1,054.00". */
export function amount(n: number | null | undefined): string {
  return n == null ? '—' : n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
const ACRONYMS: Record<string, string> = { fpa: 'FPA', gst: 'GST' };
export const label = (s: string): string => ACRONYMS[s] ?? s.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
