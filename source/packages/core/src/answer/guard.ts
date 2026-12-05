const CNIC = /\b\d{5}-\d{7}-\d\b/g;
/** Integer runs only: never the fractional part of a decimal (e.g. 16.6058351602) nor a run that has decimals. */
const LONG_DIGITS = /(?<![\d.])\d{10,}(?!\d|\.\d)/g;

/** Redact CNIC-shaped values and plain runs of 10+ digits (account, reference, meter numbers). Amounts with separators are untouched. */
export function guardAnswer(text: string): string {
  return text.replace(CNIC, '[redacted]').replace(LONG_DIGITS, '[redacted]');
}
