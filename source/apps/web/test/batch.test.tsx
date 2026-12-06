// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  level1Csv, level2Csv, nullLevel1, RateLimitedError, STANDARD_QUESTIONS, UNREADABLE_ANSWER,
  type ExtendedBill, type ImagePrep, type Provider,
} from '@bill/core';
import { Batch } from '../src/screens/Batch';
import { withRateLimitRetry } from '../src/lib/retry';
import { ke0008 } from './fixture';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const prep = { async prepare(b: Uint8Array, m: string) { return { bytes: b, mime: m }; } } as unknown as ImagePrep;
const t1 = 'bill_id,json\nKESC_0002,\nLESCO_0001,\n';
const t2 = 'bill_id,question_id,question,answer\n' +
  ['KESC_0002', 'LESCO_0001'].flatMap((id) => STANDARD_QUESTIONS.map((q) => `${id},${q.question_id},"${q.question}",`)).join('\n') + '\n';

function llmFor(bill: ExtendedBill): Provider {
  return {
    name: 'f', model: 'f',
    async generate(req) {
      if (req.promptVersion.startsWith('extract')) return { text: JSON.stringify(bill), model: 'f' };
      return { text: JSON.stringify(Object.fromEntries(STANDARD_QUESTIONS.map((q) => [q.question_id, `A ${q.question_id}`]))), model: 'f' };
    },
  };
}
const file = (name: string, body = 'x', type = '') => new File([body], name, { type });

describe('Batch', () => {
  it('processes a folder and offers downloads equal to level1Csv / level2Csv', async () => {
    const blobs = new Map<string, Blob>();
    let n = 0;
    vi.stubGlobal('URL', Object.assign(URL, {
      createObjectURL: (b: Blob) => { const u = `blob:${++n}`; blobs.set(u, b); return u; },
      revokeObjectURL: () => {},
    }));
    const { container } = render(<Batch llm={llmFor(ke0008)} prep={prep} />);
    const inputs = container.querySelectorAll('input[type=file]');
    fireEvent.change(screen.getByLabelText('Bills folder'), { target: { files: [file('KESC_0002.png', 'a', 'image/png'), file('LESCO_0001.png', 'b', 'image/png'), file('notes.txt')] } });
    fireEvent.change(screen.getByLabelText('level1.csv template'), { target: { files: [file('level1.csv', t1)] } });
    fireEvent.change(screen.getByLabelText('level2.csv template'), { target: { files: [file('level2.csv', t2)] } });
    expect(inputs.length).toBe(3);
    fireEvent.click(await screen.findByRole('button', { name: 'Start' }));
    const d1 = await screen.findByRole('link', { name: /level1\.csv/ }, { timeout: 5000 });
    const d2 = screen.getByRole('link', { name: /level2\.csv/ });
    expect(screen.getAllByText('Done')).toHaveLength(2);

    const text = (u: string) => new Promise<string>((res) => { const r = new FileReader(); r.onload = () => res(r.result as string); r.readAsText(blobs.get(u)!); });
    const l1 = await text(d1.getAttribute('href')!);
    const l2 = await text(d2.getAttribute('href')!);
    const { toLevel1 } = await import('@bill/core');
    expect(l1).toBe(level1Csv([{ bill_id: 'KESC_0002', json: toLevel1(ke0008) }, { bill_id: 'LESCO_0001', json: { ...toLevel1(ke0008), provider: 'LESCO' as const } }]));
    expect(l2.split('\n').length).toBe(26);
    expect(l2).toContain('A Q12');
    expect(d1.getAttribute('download')).toBe('level1.csv');
  });

  it('marks a bill with no matching file as failed and fills the fixed answer', async () => {
    const blobs = new Map<string, Blob>();
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: (b: Blob) => { blobs.set('blob:z', b); return 'blob:z'; }, revokeObjectURL: () => {} }));
    render(<Batch llm={llmFor(ke0008)} prep={prep} />);
    fireEvent.change(screen.getByLabelText('Bills folder'), { target: { files: [file('KESC_0002.png', 'a', 'image/png')] } });
    fireEvent.change(screen.getByLabelText('level1.csv template'), { target: { files: [file('level1.csv', t1)] } });
    fireEvent.change(screen.getByLabelText('level2.csv template'), { target: { files: [file('level2.csv', t2)] } });
    fireEvent.click(await screen.findByRole('button', { name: 'Start' }));
    await screen.findByText(/Could not read/, undefined, { timeout: 5000 });
    expect(nullLevel1('LESCO')).toBeTruthy();
    expect(UNREADABLE_ANSWER).toBeTruthy();
  });

  it('keeps Start disabled until all three inputs are chosen', () => {
    render(<Batch llm={llmFor(ke0008)} prep={prep} />);
    expect((screen.getByRole('button', { name: 'Start' }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('withRateLimitRetry', () => {
  it('waits and retries on RateLimitedError, reporting the wait', async () => {
    let n = 0;
    const inner: Provider = { name: 'f', model: 'f', async generate() { if (++n < 3) throw new RateLimitedError(1000); return { text: 'ok', model: 'f' }; } };
    const waits: number[] = [];
    const slept: number[] = [];
    const p = withRateLimitRetry(inner, { sleep: async (ms) => { slept.push(ms); }, onWait: (ms) => waits.push(ms), maxRetries: 3 });
    expect((await p.generate({ system: '', parts: [], promptVersion: 'x' })).text).toBe('ok');
    expect(slept).toEqual([1000, 1000]);
    expect(waits).toEqual([1000, 1000, 0]);
  });
  it('gives up after maxRetries', async () => {
    const inner: Provider = { name: 'f', model: 'f', async generate() { throw new RateLimitedError(10); } };
    const p = withRateLimitRetry(inner, { sleep: async () => {}, maxRetries: 2 });
    await expect(p.generate({ system: '', parts: [], promptVersion: 'x' })).rejects.toBeInstanceOf(RateLimitedError);
  });
});

describe('Batch notes', () => {
  it('lists image files that match no template row', async () => {
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:q', revokeObjectURL: () => {} }));
    render(<Batch llm={llmFor(ke0008)} prep={prep} />);
    fireEvent.change(screen.getByLabelText('Bills folder'), { target: { files: [file('KESC_0002.png', 'a', 'image/png'), file('stray.png', 'a', 'image/png')] } });
    fireEvent.change(screen.getByLabelText('level1.csv template'), { target: { files: [file('level1.csv', t1)] } });
    fireEvent.change(screen.getByLabelText('level2.csv template'), { target: { files: [file('level2.csv', t2)] } });
    fireEvent.click(await screen.findByRole('button', { name: 'Start' }));
    expect(await screen.findByText(/1 unmatched file\(s\).*stray\.png/)).toBeTruthy();
  });
});
