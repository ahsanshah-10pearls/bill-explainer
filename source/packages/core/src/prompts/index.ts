import { PROMPTS } from './bundle.generated.js';

/** Load a bundled prompt by name, e.g. getPrompt('extract') or getPrompt('extract', 'v1'). */
export function getPrompt(name: string, version?: string): { text: string; version: string } {
  if (version !== undefined) {
    const key = version.startsWith(`${name}.`) ? version : `${name}.${version}`;
    const text = PROMPTS[key];
    if (text === undefined) throw new Error(`Unknown prompt: ${key}`);
    return { text, version: key };
  }
  let best: { n: number; key: string } | undefined;
  for (const key of Object.keys(PROMPTS)) {
    const m = /^(.+)\.v(\d+)$/.exec(key);
    if (m && m[1] === name && (!best || Number(m[2]) > best.n)) best = { n: Number(m[2]), key };
  }
  if (!best) throw new Error(`Unknown prompt: ${name}`);
  return { text: PROMPTS[best.key]!, version: best.key };
}
