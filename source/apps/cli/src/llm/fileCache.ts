import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { CacheStore, LlmResponse } from '@bill/core';

export function fileCache(dir: string): CacheStore {
  return {
    async get(k) {
      try {
        return JSON.parse(await readFile(join(dir, `${k}.json`), 'utf8')) as LlmResponse;
      } catch {
        return undefined;
      }
    },
    async set(k, v) {
      await mkdir(dir, { recursive: true });
      await writeFile(join(dir, `${k}.json`), JSON.stringify(v));
    },
    async delete(k) {
      await rm(join(dir, `${k}.json`), { force: true });
    },
  };
}
