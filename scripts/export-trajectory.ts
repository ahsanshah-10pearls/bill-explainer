#!/usr/bin/env -S npx tsx
/**
 * Export Claude Code session transcripts (JSONL) as redacted Markdown.
 *
 * npx tsx scripts/export-trajectory.ts --project <~/.claude/projects/<dir>> --out docs/trajectory \
 *   [--prompts source/packages/core/src/prompts] [--llm-logs source/logs/llm] [--max-text 4000]
 */
import { userInfo } from 'node:os';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REDACTED = '[redacted]';

const escRe = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function usernameRe(): RegExp | null {
  let u = '';
  try {
    u = userInfo().username;
  } catch {
    /* no passwd entry */
  }
  return u.length >= 3 ? new RegExp(`(?<![A-Za-z0-9])${escRe(u.length > 8 ? u.slice(0, 8) : u)}[A-Za-z0-9]*`, 'g') : null;
}
const USER_RE = usernameRe();

export function redact(input: string): string {
  return (USER_RE ? input.replace(USER_RE, '<user>') : input)
    .replace(/data:image\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=_-]*/gi, '[base64 omitted]')
    .replace(/[A-Za-z0-9+/=]{200,}/g, '[base64 omitted]')
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, REDACTED)
    .replace(/sk-or-v1-[0-9a-f]+/g, REDACTED)
    .replace(/gsk_[0-9A-Za-z]{20,}/g, REDACTED)
    .replace(/((?:api[_-]?key|token|secret)\\?["']?\s*[:=]\s*)\S+/gi, `$1${REDACTED}`)
    .replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]{8,}/g, `$1${REDACTED}`)
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, REDACTED)
    .replace(/\d{5}-\d{7}-\d/g, REDACTED)
    .replace(/\+92[ -]?\d{3}[ -]?\d{7}/g, REDACTED)
    .replace(/\b0\d{3}[- ]?\d{7}\b/g, REDACTED)
    .replace(/\d{10,}/g, REDACTED)
    .replace(/\/Users\/[^/\s"'`]+\//g, '~/')
    .replace(/\/Users\/[^/\s"'`]+/g, '~')
    .replace(/-Users-[A-Za-z0-9]*-?/g, '-~-')
    // leftovers: bare pattern mentions (e.g. a prompt describing the redaction rules) or truncated paths
    .replace(/AIza|gsk_|sk-or-|@gmail/g, '[key-prefix]')
    .replace(/\/Users\//g, '~/');
}

export function truncate(s: string, max: number): string {
  return s.length <= max ? s : `${s.slice(0, max)}… [truncated ${s.length - max} chars]`;
}

type Block = { type: string; text?: string; name?: string; input?: Record<string, unknown>; content?: unknown };
type Ev = { type?: string; timestamp?: string; isMeta?: boolean; message?: { content?: string | Block[] } };

function readEvents(file: string): Ev[] {
  const out: Ev[] = [];
  for (const l of readFileSync(file, 'utf8').split('\n')) {
    if (!l.trim()) continue;
    try {
      out.push(JSON.parse(l) as Ev);
    } catch {
      /* skip torn line */
    }
  }
  return out;
}

const oneLine = (s: string) => s.replace(/\s+/g, ' ').trim();

function toolSummary(b: Block): string {
  const i = b.input ?? {};
  const detail = (i.command ?? i.file_path ?? i.description ?? i.pattern ?? i.skill ?? i.prompt ?? i.path ?? '') as string;
  const desc = i.description && i.command ? ` (${String(i.description)})` : '';
  return `- tool \`${b.name}\`: ${truncate(oneLine(redact(String(detail))), 120)}${desc ? truncate(oneLine(redact(desc)), 80) : ''}`;
}

function resultText(c: unknown): string {
  if (typeof c === 'string') return c;
  if (Array.isArray(c)) return c.map((x: Block) => (x.type === 'text' ? (x.text ?? '') : `[${x.type}]`)).join('\n');
  return '';
}

const SKILL_PREFIX = /^Base directory for this skill:/;

interface Rendered {
  md: string;
  date: string;
  firstPrompt: string;
  outcome: string;
}

function render(events: Ev[], maxText: number): Rendered | null {
  const parts: string[] = [];
  let date = '';
  let firstPrompt = '';
  let lastAssistant = '';
  for (const e of events) {
    if (!date && e.timestamp) date = e.timestamp.slice(0, 10);
    const c = e.message?.content;
    if (e.type === 'user' && !e.isMeta) {
      const blocks: Block[] = typeof c === 'string' ? [{ type: 'text', text: c }] : (c ?? []);
      for (const b of blocks) {
        if (b.type === 'text' && b.text && !SKILL_PREFIX.test(b.text)) {
          if (!firstPrompt) firstPrompt = b.text;
          parts.push(`## User\n\n${redact(b.text)}\n`);
        } else if (b.type === 'tool_result') {
          const t = resultText(b.content);
          parts.push(`  - result: ${truncate(oneLine(redact(t)), 500)}`);
        }
      }
    } else if (e.type === 'assistant') {
      const blocks: Block[] = typeof c === 'string' ? [{ type: 'text', text: c }] : (c ?? []);
      for (const b of blocks) {
        if (b.type === 'text' && b.text?.trim()) {
          lastAssistant = b.text;
          parts.push(`## Assistant\n\n${(maxText ? truncate(redact(b.text), maxText) : redact(b.text))}\n`);
        } else if (b.type === 'tool_use') {
          parts.push(redact(toolSummary(b)));
        }
      }
    }
  }
  if (!parts.length) return null;
  const lines = lastAssistant.split('\n').map((l) => l.trim()).filter(Boolean);
  return {
    md: parts.join('\n') + '\n',
    date: date || 'unknown',
    firstPrompt,
    outcome: truncate(oneLine(redact(lines[lines.length - 1] ?? '')), 160),
  };
}

const slug = (s: string) =>
  oneLine(redact(s)).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '') || 'session';

const firstTs = (events: Ev[]) => events.find((e) => e.timestamp)?.timestamp ?? '';

export interface ExportOptions {
  project: string;
  out: string;
  maxText?: number;
}
export interface ExportResult {
  sessions: number;
  subagents: number;
  bytes: number;
}

interface Item {
  file: string;
  events: Ev[];
  title: string;
  sub: boolean;
}

export function exportTrajectory(opts: ExportOptions): ExportResult {
  const { project, out, maxText = 0 } = opts;
  const mains: Item[] = [];
  const subs: Item[] = [];
  for (const f of readdirSync(project)) {
    if (f.endsWith('.jsonl')) {
      const events = readEvents(join(project, f));
      mains.push({ file: f, events, title: '', sub: false });
      const subDir = join(project, f.replace(/\.jsonl$/, ''), 'subagents');
      if (existsSync(subDir)) {
        for (const sf of readdirSync(subDir).filter((x) => x.endsWith('.jsonl'))) {
          let title = '';
          const meta = join(subDir, sf.replace(/\.jsonl$/, '.meta.json'));
          if (existsSync(meta)) {
            try {
              title = String((JSON.parse(readFileSync(meta, 'utf8')) as { description?: string }).description ?? '');
            } catch {
              /* ignore */
            }
          }
          subs.push({ file: sf, events: readEvents(join(subDir, sf)), title, sub: true });
        }
      }
    }
  }
  const byTime = (a: Item, b: Item) => firstTs(a.events).localeCompare(firstTs(b.events));
  mains.sort(byTime);
  subs.sort(byTime);

  rmSync(out, { recursive: true, force: true });
  mkdirSync(join(out, 'subagents'), { recursive: true });
  let bytes = 0;
  const rows: string[] = [];
  const write = (path: string, text: string) => {
    writeFileSync(path, text);
    bytes += Buffer.byteLength(text);
  };
  const emit = (items: Item[], dir: string, rel: string) => {
    let n = 0;
    for (const it of items) {
      const r = render(it.events, maxText);
      if (!r) continue;
      n++;
      const num = String(n).padStart(3, '0');
      const title = it.title || r.firstPrompt;
      const name = `${num}-${r.date}-${slug(title)}${it.sub ? '-' + basename(it.file, '.jsonl').replace(/^agent-/, '').slice(0, 6) : ''}.md`;
      const heading = redact(oneLine(title)).slice(0, 100);
      write(join(dir, name), `# ${it.sub ? 'Subagent' : 'Session'} ${num}: ${heading}\n\nDate: ${r.date}\n\n${r.md}`);
      rows.push(`| ${it.sub ? 'subagent' : 'main'} | [${num}](${rel}${name}) | ${r.date} | ${heading.replace(/\|/g, '\\|')} | ${r.outcome.replace(/\|/g, '\\|')} |`);
    }
    return n;
  };
  const sessions = emit(mains, out, '');
  const subagents = emit(subs, join(out, 'subagents'), 'subagents/');
  write(
    join(out, 'INDEX.md'),
    `# Trajectory index\n\nExported Claude Code sessions (redacted). Main sessions: ${sessions}. Subagent sessions: ${subagents}.\n\n| Kind | File | Date | Title / first prompt | Outcome (last assistant line) |\n|---|---|---|---|---|\n${rows.join('\n')}\n`,
  );
  return { sessions, subagents, bytes };
}

export function copyPrompts(promptsDir: string, out: string): number {
  const dest = join(out, 'api-prompts');
  mkdirSync(dest, { recursive: true });
  let n = 0;
  for (const f of readdirSync(promptsDir).filter((x) => x.endsWith('.md'))) {
    copyFileSync(join(promptsDir, f), join(dest, f));
    n++;
  }
  return n;
}

export function sampleLlmLog(logsDir: string, out: string, maxLines = 50): number {
  if (!existsSync(logsDir)) return 0;
  const files = readdirSync(logsDir).filter((x) => x.endsWith('.jsonl')).sort();
  const last = files[files.length - 1];
  if (!last) return 0;
  const lines = readFileSync(join(logsDir, last), 'utf8').split('\n').filter(Boolean).slice(-maxLines).map(redact);
  const dest = join(out, 'api-prompts');
  mkdirSync(dest, { recursive: true });
  writeFileSync(join(dest, 'llm-call-log-sample.jsonl'), lines.join('\n') + '\n');
  return lines.length;
}

function main() {
  const a = process.argv.slice(2);
  const get = (k: string) => {
    const i = a.indexOf(k);
    return i >= 0 ? a[i + 1] : undefined;
  };
  const project = get('--project');
  const out = get('--out') ?? 'docs/trajectory';
  if (!project) {
    console.error('usage: export-trajectory --project <dir> --out <dir> [--prompts <dir>] [--llm-logs <dir>] [--max-text N]');
    process.exit(1);
  }
  const r = exportTrajectory({ project: resolve(project), out: resolve(out), maxText: Number(get('--max-text') ?? 0) });
  const prompts = get('--prompts');
  const logs = get('--llm-logs');
  const p = prompts ? copyPrompts(resolve(prompts), resolve(out)) : 0;
  const l = logs ? sampleLlmLog(resolve(logs), resolve(out)) : 0;
  console.log(`sessions=${r.sessions} subagents=${r.subagents} bytes=${r.bytes} prompts=${p} llmLogLines=${l}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) main();
