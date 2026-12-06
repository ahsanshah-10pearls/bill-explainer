import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { LlmResponse, Provider } from '@bill/core';

export class CacheMissError extends Error {
  constructor(detail: string) {
    super(`cache miss (replay mode): ${detail}; no network calls are made. Re-run 'npm run eval -- --snapshot' to refresh eval/cache`);
  }
}

export interface Manifest { model: string; prompt: string }
export interface ReplayContext { billId: string; promptVersion: string; imageSha256: string }
/** One file per bill and prompt. Independent of prepared image bytes, so it replays identically on any platform. */
export interface SnapshotEntry { billId: string; promptVersion: string; model: string; imageSha256: string; responses: LlmResponse[] }
export type ProviderFor = (ctx: ReplayContext) => Provider;

const entryPath = (dir: string, c: { billId: string; promptVersion: string }) => join(dir, `${c.billId}.${c.promptVersion}.json`);

export function readManifest(dir: string): Manifest {
  const p = join(dir, 'manifest.json');
  if (!existsSync(p)) return { model: 'unknown', prompt: 'unknown' };
  return JSON.parse(readFileSync(p, 'utf8')) as Manifest;
}

export function writeManifest(dir: string, m: Manifest): void {
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'manifest.json'), JSON.stringify(m, null, 2) + '\n');
}

/** Cache-only provider factory: looks entries up by bill id + prompt version, verifies the raw image hash. Never uses the network. */
export function replayProviderFor(dir: string): ProviderFor {
  const { model } = readManifest(dir);
  return (ctx) => {
    const p = entryPath(dir, ctx);
    let entry: SnapshotEntry | undefined;
    if (existsSync(p)) entry = JSON.parse(readFileSync(p, 'utf8')) as SnapshotEntry;
    let n = 0;
    return {
      name: 'replay',
      model: entry?.model ?? model,
      async generate() {
        if (!entry) throw new CacheMissError(`no snapshot for ${ctx.billId} / ${ctx.promptVersion}`);
        if (entry.imageSha256 !== ctx.imageSha256) throw new CacheMissError(`image hash mismatch for ${ctx.billId}`);
        const r = entry.responses[n++];
        if (!r) throw new CacheMissError(`${ctx.billId} / ${ctx.promptVersion} made more calls than the snapshot holds`);
        return r;
      },
    };
  };
}

/** Wraps a live (cached) provider and records its responses per bill into `dir` (used by --snapshot). */
export function recordingProviderFor(inner: Provider, dir: string): ProviderFor {
  return (ctx) => {
    const responses: LlmResponse[] = [];
    return {
      name: inner.name,
      model: inner.model,
      ...(inner.invalidate ? { invalidate: inner.invalidate.bind(inner) } : {}),
      async generate(req) {
        const r = await inner.generate(req);
        responses.push(r);
        mkdirSync(dir, { recursive: true });
        const entry: SnapshotEntry = { billId: ctx.billId, promptVersion: ctx.promptVersion, model: inner.model, imageSha256: ctx.imageSha256, responses };
        writeFileSync(entryPath(dir, ctx), JSON.stringify(entry));
        return r;
      },
    };
  };
}
