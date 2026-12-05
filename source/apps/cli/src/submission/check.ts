import { readFile, access, realpath } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { basename } from 'node:path';
import { join } from 'node:path';
import { parse } from 'csv-parse/sync';
import { Level1Schema } from '@bill/core';
import { readLevel1Template, readLevel2Template } from '../io/csv.js';

export interface CheckResult { ok: boolean; errors: string[]; warnings: string[] }

const KEYS = [
  'provider', 'tariff', 'sanctioned_load_kw', 'bill_month', 'reading_date', 'issue_date', 'due_date',
  'previous_reading', 'current_reading', 'units_consumed', 'charges', 'total_charges', 'taxes',
  'total_taxes', 'current_bill', 'arrears', 'payable_within_due_date', 'payable_after_due_date',
];
const README_SECTIONS = ['Setup', 'Run', 'AI usage', 'Design decisions', 'Limitations'];
const PII = /\d{5}-\d{7}-\d|\d{10,}/;

const run = promisify(execFile);

/** Tracked .env paths when root is itself a git work tree top level; null otherwise. */
async function trackedEnvFiles(root: string): Promise<string[] | null> {
  try {
    const top = (await run('git', ['-C', root, 'rev-parse', '--show-toplevel'])).stdout.trim();
    if ((await realpath(top)) !== (await realpath(root))) return null;
    const files = (await run('git', ['-C', root, 'ls-files', '-z'], { maxBuffer: 64 * 1024 * 1024 })).stdout.split('\0');
    return files.filter((f) => basename(f) === '.env' && !f.startsWith('source/apps/cli/test/fixtures/'));
  } catch {
    return null;
  }
}

const exists = (p: string) => access(p).then(() => true, () => false);

async function readRows(path: string, name: string, errors: string[]): Promise<Record<string, string>[] | null> {
  let text: string;
  try {
    text = await readFile(path, 'utf8');
  } catch {
    errors.push(`${name} is missing`);
    return null;
  }
  try {
    return parse(text.replace(/^﻿/, ''), { columns: true, skip_empty_lines: true, relax_column_count: true });
  } catch (e) {
    errors.push(`${name} is not valid CSV: ${(e as Error).message}`);
    return null;
  }
}

export async function checkSubmission(root: string, templatesDir: string): Promise<CheckResult> {
  const errors: string[] = [];
  const warnings: string[] = [];
  const t1 = await readLevel1Template(join(templatesDir, 'level1.csv'));
  const t2 = await readLevel2Template(join(templatesDir, 'level2.csv'));

  const l1 = await readRows(join(root, 'output/level1.csv'), 'level1.csv', errors);
  if (l1) {
    if (l1.length !== t1.length) errors.push(`level1.csv has ${l1.length} rows, expected ${t1.length}`);
    else if (l1.some((r, i) => r.bill_id !== t1[i]!.bill_id)) errors.push('level1.csv row order differs from template');
    l1.forEach((r, i) => {
      const id = r.bill_id ?? '';
      const cell = r.json ?? '';
      if (!cell.trim()) {
        errors.push(`level1.csv: empty json at row ${i + 2} (${id})`);
        return;
      }
      let parsed: unknown;
      try {
        parsed = JSON.parse(cell);
      } catch {
        errors.push(`level1.csv: invalid JSON for ${id}`);
        return;
      }
      const keys = parsed && typeof parsed === 'object' ? Object.keys(parsed) : [];
      if (keys.join(',') !== KEYS.join(',')) errors.push(`level1.csv: schema error for ${id}: keys must be exactly the 18 Level 1 keys in order`);
      else {
        const res = Level1Schema.safeParse(parsed);
        if (!res.success) {
          const iss = res.error.issues[0];
          errors.push(`level1.csv: schema error for ${id}: ${iss?.path.join('.')} ${iss?.message}`);
        }
      }
      if (PII.test(cell)) errors.push(`level1.csv: possible identifier in json at row ${i + 2} (${id})`);
    });
  }

  const l2 = await readRows(join(root, 'output/level2.csv'), 'level2.csv', errors);
  if (l2) {
    if (l2.length !== t2.length) errors.push(`level2.csv has ${l2.length} rows, expected ${t2.length}`);
    else if (l2.some((r, i) => r.bill_id !== t2[i]!.bill_id || r.question_id !== t2[i]!.question_id || r.question !== t2[i]!.question)) {
      errors.push('level2.csv row order differs from template (or bill_id/question_id/question changed)');
    }
    l2.forEach((r, i) => {
      const ans = r.answer ?? '';
      if (!ans.trim()) errors.push(`level2.csv: empty answer at row ${i + 2} (${r.bill_id} ${r.question_id})`);
      else if (PII.test(ans)) errors.push(`level2.csv: possible identifier in answer at row ${i + 2} (${r.bill_id} ${r.question_id})`);
    });
  }

  const src = join(root, 'source');
  const tracked = await trackedEnvFiles(root);
  if (tracked !== null) {
    for (const f of tracked) errors.push(`${f}: .env must not be committed`);
  } else if (await exists(join(src, '.env'))) errors.push('source/.env: .env must not be committed');
  if (!(await exists(join(src, '.env.example')))) errors.push('source/.env.example is missing');
  let readme: string | null = null;
  try {
    readme = await readFile(join(src, 'README.md'), 'utf8');
  } catch {
    errors.push('source/README.md is missing');
  }
  if (readme !== null) {
    for (const s of README_SECTIONS) {
      const re = new RegExp(`^#{1,6}\\s+.*${s}`, 'im');
      if (!re.test(readme)) errors.push(`README missing section: ${s}`);
    }
  }

  if (!(await exists(join(root, 'CLAUDE.md')))) warnings.push('CLAUDE.md missing at submission root');
  if (!(await exists(join(root, '.claude')))) warnings.push('.claude/ missing at submission root');
  if (!(await exists(join(root, 'demo/demo.mp4')))) warnings.push('demo/demo.mp4 not found (optional)');

  return { ok: errors.length === 0, errors, warnings };
}
