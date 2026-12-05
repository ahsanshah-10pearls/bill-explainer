// Dev: live-check answering on the KESC_0008 fixture (spec §6.2 samples via answerFreeform, then the 12 standard questions).
// Usage (from source/): npx tsx apps/cli/src/dev/answer-one.ts
import { appendFileSync, mkdirSync } from 'node:fs';
import { answerFreeform, answerStandard, withCache, withLog } from '@bill/core';
import { buildProvidersFromEnv, fetchTransport, loadEnv } from '../config.js';
import { fileCache } from '../llm/fileCache.js';
import { ke0008 } from '../../../../packages/core/test/fixtures/ke0008.js';

const STANDARD = [
  'Is this a net-metered (solar) connection or a standard connection? How did you tell?',
  'Which month in the last 12 months had the highest units consumed?',
  'How much fuel adjustment am I being charged (shown as FPA or FCA on the bill), and for which month?',
  "If I don't pay on time, what late payment surcharges will be added?",
  'Am I consuming more units than in the same month last year?',
  'What are my average monthly units consumed, and how does this month compare?',
  'How many more units do I consume in summer (June-August) than in winter (December-February)?',
  'Looking at the payments for the 12 months shown on the bill, have I been paying every bill?',
  'Have my units consumed gone up or down over the last 3 months?',
  'Based on the 12 months trend, how many units should I expect to consume next month?',
  'If I wanted to spread my electricity cost evenly across the year, how much should I set aside each month?',
  'If I consume the same units as last month, what would my bill be roughly?',
].map((question, i) => ({ question_id: `Q${i + 1}`, question }));

loadEnv();
mkdirSync('logs/llm', { recursive: true });
const logFile = `logs/llm/${new Date().toISOString().slice(0, 10)}.jsonl`;
const llm = withCache(
  withLog(buildProvidersFromEnv(process.env, fetchTransport), (e) => appendFileSync(logFile, JSON.stringify(e) + '\n')),
  fileCache('.cache/llm'),
);

const history: { q: string; a: string }[] = [];
for (const q of ['How much of my bill is taxes?', 'How many months in my history went above 200 units?']) {
  const a = await answerFreeform(ke0008, q, history, { llm });
  history.push({ q, a });
  console.log(`\n[free-form] ${q}\n${a}`);
}
const answers = await answerStandard(ke0008, STANDARD, { llm });
for (const { question_id, question } of STANDARD) console.log(`\n[${question_id}] ${question}\n${answers[question_id]}`);
