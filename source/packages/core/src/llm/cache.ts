import type { CacheStore, LlmRequest, Part, LlmResponse, Provider } from './types.js';

export async function sha256Hex(data: Uint8Array | string): Promise<string> {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data;
  const buf = await crypto.subtle.digest('SHA-256', bytes as BufferSource);
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function cacheKey(model: string, req: LlmRequest): Promise<string> {
  const hashParts = (ps: Part[]) =>
    Promise.all(ps.map(async (p) => ('text' in p ? { text: p.text } : { image: await sha256Hex(p.image), mime: p.mime })));
  const parts = await hashParts(req.parts);
  const history = await Promise.all(
    (req.history ?? []).map(async (t) => (t.role === 'user' ? { ...t, parts: await hashParts(t.parts) } : t)),
  );
  return sha256Hex(JSON.stringify({ promptVersion: req.promptVersion, model, system: req.system, history, parts, tools: req.tools ?? null, json: !!req.json }));
}

export function memoryCache(): CacheStore {
  const m = new Map<string, LlmResponse>();
  return {
    async get(k) { return m.get(k); },
    async set(k, v) { m.set(k, v); },
    async delete(k) { m.delete(k); },
  };
}

export function withCache(p: Provider, store: CacheStore): Provider {
  return {
    name: p.name,
    model: p.model,
    async generate(req) {
      const key = await cacheKey(p.model, req);
      const hit = await store.get(key);
      if (hit) return hit;
      const res = await p.generate(req);
      await store.set(key, res);
      return res;
    },
    async invalidate(req) {
      await store.delete?.(await cacheKey(p.model, req));
    },
  };
}

