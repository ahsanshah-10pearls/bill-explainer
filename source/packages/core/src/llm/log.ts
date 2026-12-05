import type { LogEntry, Provider } from './types.js';

export function withLog(p: Provider, sink: (entry: LogEntry) => void): Provider {
  return {
    name: p.name,
    model: p.model,
    async generate(req) {
      const start = Date.now();
      const base = { ts: new Date(start).toISOString(), promptVersion: req.promptVersion, provider: p.name };
      try {
        const res = await p.generate(req);
        sink({ ...base, model: res.model, ms: Date.now() - start, usage: res.usage, ok: true });
        return res;
      } catch (e) {
        sink({ ...base, model: p.model, ms: Date.now() - start, ok: false, error: e instanceof Error ? e.name : 'Error' });
        throw e;
      }
    },
  };
}
