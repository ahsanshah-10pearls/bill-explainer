import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const repo = resolve(import.meta.dirname, '../../../..');
const script = resolve(repo, 'scripts/hooks/typecheck-edited.sh');
const run = (file: unknown) =>
  spawnSync('sh', [script], { input: JSON.stringify({ tool_input: { file_path: file } }), encoding: 'utf8' });

describe('typecheck-edited.sh hook', () => {
  it('ignores non-TS files', () => {
    expect(run(resolve(repo, 'README.md')).status).toBe(0);
    expect(run(resolve(repo, 'source/package.json')).status).toBe(0);
  });
  it('ignores TS files outside source workspaces', () => {
    expect(run('/tmp/elsewhere/x.ts').status).toBe(0);
    expect(run(resolve(repo, 'source/eval/x.ts')).status).toBe(0);
  });
  it('exits 0 on malformed input', () => {
    const r = spawnSync('sh', [script], { input: 'not json', encoding: 'utf8' });
    expect(r.status).toBe(0);
  });
  it('typechecks a workspace file and exits 0 when clean', () => {
    const r = run(resolve(repo, 'source/apps/cli/src/index.ts'));
    expect(r.status).toBe(0);
  }, 60_000);
});
