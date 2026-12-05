const CNIC = /\b\d{5}-\d{7}-\d\b/g;
const LONG_DIGITS = /\d{10,}/g;

/** Redact CNIC-shaped values and plain runs of 10+ digits (account, reference, meter numbers). Amounts with separators are untouched. */
export function guardAnswer(text: string): string {
  return text.replace(CNIC, '[redacted]').replace(LONG_DIGITS, '[redacted]');
}
