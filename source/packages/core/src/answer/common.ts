import type { ExtendedBill } from '../schema/index.js';
import { toLevel1 } from '../schema/index.js';
import type { Provider } from '../llm/types.js';

export const ANSWER_FALLBACK = "I couldn't produce an answer for this question from the bill.";

export interface AnswerDeps { llm: Provider; promptVersion?: string }

/** Bill context for the model: printed Level 1 fields, the history table and extras. */
export const billContext = (b: ExtendedBill) => ({ bill: toLevel1(b), history: b.history, extras: b.extras });
