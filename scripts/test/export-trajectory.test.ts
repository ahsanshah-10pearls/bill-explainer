import { describe, expect, it } from 'vitest';
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { exportTrajectory, redact, truncate } from '../export-trajectory.ts';

const line = (o: unknown) => JSON.stringify(o);

function fixture() {
  const dir = mkdtempSync(join(tmpdir(), 'traj-'));
  const sid = '11111111-2222-3333-4444-555555555555';
  const key = 'AIza' + 'A'.repeat(30);
  const events = [
    { type: 'user', timestamp: '2026-12-05T10:00:00Z', message: { role: 'user', content: `build it, key ${key} cnic 35202-1234567-1 mail me@gmail.com` } },
    { type: 'assistant', timestamp: '2026-12-05T10:00:05Z', message: { role: 'assistant', content: [
      { type: 'thinking', thinking: 'secret thoughts' },
      { type: 'text', text: 'Working in /Users/someone/dev/x now.' },
      { type: 'tool_use', id: 't1', name: 'Bash', input: { command: 'ls -la', description: 'list' } },
    ] } },
    { type: 'user', timestamp: '2026-12-05T10:00:06Z', message: { role: 'user', content: [
      { type: 'tool_result', tool_use_id: 't1', content: 'x'.repeat(2000) },
    ] } },
    { type: 'assistant', timestamp: '2026-12-05T10:00:09Z', message: { role: 'assistant', content: [{ type: 'text', text: 'All done.' }] } },
  ];
  writeFileSync(join(dir, sid + '.jsonl'), events.map(line).join('\n'));
  mkdirSync(join(dir, sid, 'subagents'), { recursive: true });
  writeFileSync(join(dir, sid, 'subagents', 'agent-abc.jsonl'), events.slice(0, 1).map(line).join('\n'));
  writeFileSync(join(dir, sid, 'subagents', 'agent-abc.meta.json'), line({ description: 'Review Task 9' }));
  return { dir, out: join(dir, 'out') };
}

describe('redact', () => {
  it('redacts keys, emails, cnic, long digits, base64, home paths', () => {
    const s = redact(
      'AIza' + 'B'.repeat(25) + ' sk-or-v1-abcdef0123 gsk_' + 'c'.repeat(25) +
        ' api_key=hunter2 a@b.com 35202-1234567-1 12345678901 /Users/bob/x data:image/png;base64,AAAA ' + 'Qm'.repeat(150),
    );
    expect(s).not.toMatch(/AIza|sk-or|gsk_|hunter2|a@b\.com|35202|12345678901|\/Users\/|AAAA|QmQm/);
    expect(s).toContain('[redacted]');
    expect(s).toContain('~/x');
    expect(s).toContain('[base64 omitted]');
  });
  it('masks bare pattern mentions and truncated home paths', () => {
    expect(redact('grep AIza|gsk_|sk-or-|@gmail|/Users/ end')).not.toMatch(/AIza|gsk_|sk-or-|@gmail|\/Users\//);
  });
  it('truncates', () => {
    expect(truncate('x'.repeat(600), 500).length).toBeLessThan(530);
    expect(truncate('short', 500)).toBe('short');
  });
});

describe('exportTrajectory', () => {
  it('writes redacted session, subagent and index', () => {
    const { dir, out } = fixture();
    const r = exportTrajectory({ project: dir, out });
    expect(r.sessions).toBe(1);
    expect(r.subagents).toBe(1);
    const files = readdirSync(out);
    const md = files.find((f) => /^001-2026-12-05-.*\.md$/.test(f))!;
    const text = readFileSync(join(out, md), 'utf8');
    expect(text).toContain('[redacted]');
    expect(text).not.toMatch(/AIza|35202|@gmail|\/Users\//);
    expect(text).not.toContain('secret thoughts');
    expect(text).toContain('Bash');
    expect(text).not.toContain('x'.repeat(600));
    expect(readdirSync(join(out, 'subagents')).length).toBe(1);
    const index = readFileSync(join(out, 'INDEX.md'), 'utf8');
    expect(index).toContain('001');
    expect(index).toContain('All done.');
    expect(index).toContain('Review Task 9');
  });
});
