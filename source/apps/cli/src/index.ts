#!/usr/bin/env tsx
import { parseArgs } from 'node:util';
import { resolve } from 'node:path';
import { checkSubmission } from './submission/check.js';

async function main(argv: string[]): Promise<number> {
  const [cmd, ...rest] = argv;
  if (cmd === 'check-submission') {
    const { values } = parseArgs({ args: rest, options: { root: { type: 'string' }, templates: { type: 'string' } } });
    const base = process.env.INIT_CWD ?? process.cwd();
    const root = resolve(base, values.root ?? '..');
    const templates = resolve(base, values.templates ?? `${root}/data/test/csv`);
    const r = await checkSubmission(root, templates);
    for (const w of r.warnings) console.warn(`WARN  ${w}`);
    for (const e of r.errors) console.error(`ERROR ${e}`);
    console.log(r.ok ? 'Submission check passed.' : `Submission check failed: ${r.errors.length} error(s).`);
    return r.ok ? 0 : 1;
  }
  console.error('Usage: bill check-submission [--root <dir>] [--templates <dir>]');
  return 2;
}

main(process.argv.slice(2)).then((c) => process.exit(c));
