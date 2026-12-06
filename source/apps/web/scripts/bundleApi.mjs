// Bundles server/vercelHandler.ts (+ @bill/core TS source) into the committed, self-contained api/llm.js.
// Run: npm -w @bill/web run bundle:api. A vitest asserts the committed file matches a fresh build.
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import { writeFileSync } from 'node:fs';

const root = fileURLToPath(new URL('..', import.meta.url));
export const OUT = `${root}api/llm.js`;

export async function buildApi() {
  const r = await build({
    absWorkingDir: root, entryPoints: ['server/vercelHandler.ts'], outfile: 'api/llm.js', write: false,
    bundle: true, platform: 'node', format: 'esm', target: 'node22', logLevel: 'silent',
    banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
  });
  return r.outputFiles[0].text;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(OUT, await buildApi());
  console.log('wrote api/llm.js');
}
