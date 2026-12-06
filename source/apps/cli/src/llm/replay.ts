import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { withCache, type CacheStore, type LlmResponse, type Provider } from '@bill/core';
import { fileCache } from './fileCache.js';

export class CacheMissError extends Error {
  constructor(public model: string) {
    super(`cache miss (replay mode, model ${model}): no network calls are made; re-run 'npm run eval -- --snapshot' to refresh eval/cache`);
  }
}

export interface Manifest { model: string; prompt: string }

export function readManifest(dir: string): Manifest {
  const p = join(dir, 'manifest.json');
  if (!existsSync(p)) return { model: 'unknown', prompt: 'unknown' };
  return JSON.parse(readFileSync(p, 'utf8')) as Manifest;
}

/** Cache-only provider: any request not in `dir` fails with "cache miss". Never touches the network. */
export function replayProvider(dir: string): Provider {
  const { model } = readManifest(dir);
  const inner: Provider = { name: 'replay', model, async generate() { throw new CacheMissError(model); } };
  const disk = fileCache(dir);
  // Read-only: committed entries must never be rewritten or deleted by a replay run.
  const readOnly: CacheStore = { get: (k) => disk.get(k), async set() {}, async delete() {} };
  return withCache(inner, readOnly);
}

/** Wraps a store and copies every entry read or written into `outDir` (used by --snapshot). */
export function recordingStore(base: CacheStore, outDir: string): CacheStore {
  const out = fileCache(outDir);
  return {
    async get(k) {
      const v = await base.get(k);
      if (v) await out.set(k, v);
      return v;
    },
    async set(k, v: LlmResponse) {
      await base.set(k, v);
      await out.set(k, v);
    },
    ...(base.delete ? { delete: (k: string) => base.delete!(k) } : {}),
  };
}

export function writeManifest(dir: string, m: Manifest): void {
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'manifest.json'), JSON.stringify(m, null, 2) + '\n');
}
