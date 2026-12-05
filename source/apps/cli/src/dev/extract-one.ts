// Dev: extract one bill image and print the ExtendedBill JSON.
// Usage (from source/): npx tsx apps/cli/src/dev/extract-one.ts ../data/train/bills/KESC_0008.png
import { appendFileSync, mkdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { basename, extname } from 'node:path';
import { extractBill, withCache, withLog } from '@bill/core';
import { buildProvidersFromEnv, fetchTransport, loadEnv } from '../config.js';
import { fileCache } from '../llm/fileCache.js';
import { sharpPrep } from '../image/sharp.js';

const file = process.argv[2];
if (!file) {
  console.error('usage: extract-one <image>');
  process.exit(2);
}
loadEnv();
mkdirSync('logs/llm', { recursive: true });
const logFile = `logs/llm/${new Date().toISOString().slice(0, 10)}.jsonl`;
const llm = withCache(
  withLog(buildProvidersFromEnv(process.env, fetchTransport), (e) => appendFileSync(logFile, JSON.stringify(e) + '\n')),
  fileCache('.cache/llm'),
);
const ext = extname(file).toLowerCase();
const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
const billId = basename(file, ext);
const r = await extractBill({ bytes: new Uint8Array(await readFile(file)), mime, billId }, { llm, prep: sharpPrep });
console.log(JSON.stringify(r, null, 2));
