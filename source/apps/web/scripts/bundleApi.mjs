// Vercel build step: bundle api/llm.ts (with @bill/core TS source) into a single self-contained api/llm.js,
// then drop the .ts source from the build checkout so only one file serves /api/llm.
// Local builds (no VERCEL env) are left untouched.
import { build } from 'esbuild';
import { rmSync } from 'node:fs';

if (process.env.VERCEL) {
  await build({
    entryPoints: ['api/llm.ts'], outfile: 'api/llm.js', bundle: true, platform: 'node', format: 'esm',
    target: 'node22', logLevel: 'info',
    banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
  });
  rmSync('api/llm.ts');
} else {
  console.log('bundleApi: skipped (not on Vercel)');
}
