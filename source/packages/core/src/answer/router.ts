import type { FactKey } from '../facts/index.js';

/** Ordered: more specific wordings first (e.g. late payment before payments, same-units-as-last-month before last year). */
const RULES: [FactKey, RegExp][] = [
  ['Q1', /net[- ]?meter|solar|export(ed)? units|standard connection/],
  ['Q7', /summer|winter|season/],
  ['Q3', /\bfuel\b|\bfpa\b|\bfca\b|fuel (price|charge|cost) adjust/],
  ['Q4', /late (payment )?(surcharge|fee|charge)|\bsurcharge|pay(ing)? (on time|late)|don'?t pay|after the due date|miss the due date/],
  ['Q11', /set aside|spread|evenly|budget|save (each|every|per) month|put aside/],
  ['Q12', /same (units|usage|consumption|amount)? ?as last month|what would my bill be|bill be roughly/],
  ['Q10', /next month|expect to (consume|use)|forecast|predict|projected/],
  ['Q5', /same month last year|(than|to|vs\.?|versus) last year|year[- ]on[- ]year|year over year|last year/],
  ['Q9', /last (3|three) months|recent(ly)?|trend(ing)? (up|down)|gone up or down|going up or down/],
  ['Q6', /average|\bmean\b|typical month/],
  ['Q8', /\bpa(y|id|ying|yments?)\b.*\b(every|all|each|any|miss(ed)?)\b|\b(miss(ed)?|skip(ped)?)\b.*\bpayments?\b|payment history|looking at the payments|been paying/],
  ['Q2', /highest|\bpeak\b|maximum|\bmost units\b|most electricity|biggest|largest/],
];

/** Map a question to the standard question whose fact answers it; null when unsure. */
export function routeQuestion(text: string): FactKey | null {
  const t = text.toLowerCase();
  for (const [id, re] of RULES) if (re.test(t)) return id;
  return null;
}
