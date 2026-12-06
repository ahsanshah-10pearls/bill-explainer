#!/usr/bin/env tsx
import { parseArgs } from 'node:util';
import { resolve } from 'node:path';
import { checkSubmission } from './submission/check.js';
import { AllBillsFailedError, runEval } from './commands/eval.js';
import { appendFileSync, mkdirSync } from 'node:fs';
import { withCache, withLog, type Provider } from '@bill/core';
import { CacheMissError, readManifest, recordingProviderFor, replayProviderFor, writeManifest, type ProviderFor } from './llm/replay.js';
import { buildAnswerProvidersFromEnv, buildProvidersFromEnv, fetchTransport, loadEnv } from './config.js';
import { fileCache } from './llm/fileCache.js';
import { runGenerate } from './commands/generate.js';
import { sharpPrep } from './image/sharp.js';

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
  if (cmd === 'eval') {
    const { values } = parseArgs({
      args: rest,
      options: {
        prompt: { type: 'string' }, bills: { type: 'string' }, note: { type: 'string' },
        replay: { type: 'boolean' }, snapshot: { type: 'boolean' }, 'cache-dir': { type: 'string' },
        'ground-truth': { type: 'string' }, images: { type: 'string' }, runs: { type: 'string' }, history: { type: 'string' },
      },
    });
    const base = process.env.INIT_CWD ?? process.cwd();
    const snapDir = resolve(base, values['cache-dir'] ?? 'eval/cache');
    let llm: Provider;
    let llmFor: ProviderFor | undefined;
    if (values.replay) {
      const m = readManifest(snapDir);
      llm = { name: 'replay', model: m.model, async generate() { throw new CacheMissError('no per-bill provider'); } };
      llmFor = replayProviderFor(snapDir);
    } else {
      loadEnv(resolve(base, '.env'));
      mkdirSync(resolve(base, 'logs/llm'), { recursive: true });
      const logFile = resolve(base, `logs/llm/${new Date().toISOString().slice(0, 10)}.jsonl`);
      llm = withCache(
        withLog(buildProvidersFromEnv(process.env, fetchTransport), (e) => appendFileSync(logFile, JSON.stringify(e) + '\n')),
        fileCache(resolve(base, '.cache/llm')),
      );
      if (values.snapshot) llmFor = recordingProviderFor(llm, snapDir);
    }
    try {
    const res = await runEval(
      {
        groundTruthDir: resolve(base, values['ground-truth'] ?? 'eval/ground-truth'),
        imagesDir: resolve(base, values.images ?? '../data/train/bills'),
        runsDir: resolve(base, values.runs ?? 'eval/runs'),
        historyFile: resolve(base, values.history ?? 'eval/HISTORY.md'),
        ...(values.prompt ? { prompt: values.prompt } : {}),
        ...(values.bills ? { bills: values.bills.split(',').map((s) => s.trim()).filter(Boolean) } : {}),
        ...(values.note ? { note: values.note } : {}),
        ...(values.replay ? { noWrite: true } : {}),
      },
      { llm, ...(llmFor ? { llmFor } : {}), prep: sharpPrep },
    );
    if (values.snapshot) writeManifest(snapDir, { model: res.run.model, prompt: res.run.prompt });

    } catch (e) {
      if (e instanceof AllBillsFailedError || e instanceof CacheMissError) {
        console.error(e.message);
        return 1;
      }
      throw e;
    }
    return 0;
  }
  if (cmd === 'generate') {
    const { values } = parseArgs({ args: rest, options: { bills: { type: 'string' }, templates: { type: 'string' }, out: { type: 'string' }, refresh: { type: 'string' } } });
    const base = process.env.INIT_CWD ?? process.cwd();
    loadEnv(resolve(base, '.env'));
    mkdirSync(resolve(base, 'logs/llm'), { recursive: true });
    const logFile = resolve(base, `logs/llm/${new Date().toISOString().slice(0, 10)}.jsonl`);
    const cache = fileCache(resolve(base, '.cache/llm'));
    const sink = (e: unknown) => appendFileSync(logFile, JSON.stringify(e) + '\n');
    const llm = withCache(withLog(buildProvidersFromEnv(process.env, fetchTransport), sink), cache);
    const answerLlm = withCache(withLog(buildAnswerProvidersFromEnv(process.env, fetchTransport), sink), cache);
    const list = (v: string | undefined) => (v ?? '').split(',').map((x) => x.trim()).filter(Boolean);
    try {
      const r = await runGenerate(
        {
          billsDir: resolve(base, values.bills ?? '../data/test/bills'),
          templatesDir: resolve(base, values.templates ?? '../data/test/csv'),
          outDir: resolve(base, values.out ?? '../output'),
          logsDir: resolve(base, 'logs'),
          refresh: list(values.refresh),
          approvedExtractModels: list(process.env.SUBMISSION_EXTRACT_MODELS),
        },
        { llm, answerLlm, prep: sharpPrep },
      );
      console.log(`Done: ${r.failedExtraction.length} bills failed extraction, ${r.failedAnswering.length} failed answering.`);
      if (r.failedExtraction.length + r.failedAnswering.length > 0) return 1;
    } catch (e) {
      if (!(e instanceof AllBillsFailedError)) throw e;
      console.error(e.message);
      console.error('Every bill failed extraction; output files NOT written.');
      return 1;
    }
    return 0;
  }
  console.error('Usage: bill generate [--bills <dir>] [--templates <dir>] [--out <dir>] [--refresh id,...] | bill check-submission [--root <dir>] [--templates <dir>] | bill eval [--prompt extract.vN] [--bills id,...] [--note "..."] [--replay | --snapshot] [--cache-dir <dir>]');
  return 2;
}

main(process.argv.slice(2)).then((c) => process.exit(c));
