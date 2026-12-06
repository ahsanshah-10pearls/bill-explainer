// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { STANDARD_QUESTIONS, type LlmRequest, type Provider } from '@bill/core';
import { Ask } from '../src/screens/Ask';
import { HistoryChart } from '../src/components/HistoryChart';
import { LineItemExplain } from '../src/components/LineItemExplain';
import { ke0008 } from './fixture';

afterEach(cleanup);

function fake(reply: (r: LlmRequest) => string) {
  const calls: LlmRequest[] = [];
  const llm: Provider = { name: 'f', model: 'f', async generate(r) { calls.push(r); return { text: reply(r), model: 'f' }; } };
  return { llm, calls };
}

describe('Ask', () => {
  it('shows the 12 standard questions as chips and answers a clicked one', async () => {
    const { llm, calls } = fake(() => 'It is a standard connection.');
    render(<Ask bill={ke0008} llm={llm} />);
    const chips = screen.getAllByTestId('chip');
    expect(chips).toHaveLength(12);
    expect(chips.map((c) => c.textContent)).toEqual(STANDARD_QUESTIONS.map((q) => q.question));
    fireEvent.click(chips[0]!);
    expect(await screen.findByText('It is a standard connection.')).toBeTruthy();
    expect(calls).toHaveLength(1);
    expect(screen.getAllByText(STANDARD_QUESTIONS[0]!.question).length).toBeGreaterThan(1);
  });
  it('keeps history per bill and sends it with the next question', async () => {
    const { llm, calls } = fake((r) => `answer ${calls.length}`);
    render(<Ask bill={ke0008} llm={llm} />);
    fireEvent.click(screen.getAllByTestId('chip')[0]!);
    await screen.findByText('answer 1');
    fireEvent.change(screen.getByLabelText('Your question'), { target: { value: 'Why so high?' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ask' }));
    await screen.findByText('answer 2');
    expect(calls[1]!.history!.length).toBeGreaterThanOrEqual(2);
  });
  it('clears and disables the input while the answer is pending', async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => { release = r; });
    const llm: Provider = { name: 'f', model: 'f', async generate() { await gate; return { text: 'Done.', model: 'f' }; } };
    render(<Ask bill={ke0008} llm={llm} />);
    const input = screen.getByLabelText('Your question') as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'Why so high?' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ask' }));
    await waitFor(() => expect(screen.getByRole('status')).toBeTruthy());
    expect(input.value).toBe('');
    expect(input.disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'Ask' }) as HTMLButtonElement).disabled).toBe(true);
    release();
    expect(await screen.findByText('Done.')).toBeTruthy();
    expect(input.disabled).toBe(false);
  });
  it('keeps the failed typed question for Retry without putting it back in the input', async () => {
    const llm: Provider = { name: 'f', model: 'f', async generate() { throw new Error('down'); } };
    render(<Ask bill={ke0008} llm={llm} />);
    const input = screen.getByLabelText('Your question') as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'Why so high?' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ask' }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(input.value).toBe('');
  });
  it('shows an error with the failed question retryable', async () => {
    const llm: Provider = { name: 'f', model: 'f', async generate() { throw new Error('down'); } };
    render(<Ask bill={ke0008} llm={llm} />);
    fireEvent.click(screen.getAllByTestId('chip')[1]!);
    expect(await screen.findByRole('alert')).toBeTruthy();
  });
});

describe('HistoryChart', () => {
  it('renders 13 bars for KE_0008 and highlights the bill month', () => {
    const { container } = render(<HistoryChart history={ke0008.history} billMonth={ke0008.bill_month} />);
    expect(container.querySelectorAll('.recharts-bar-rectangle')).toHaveLength(13);
    expect(container.querySelectorAll('[data-current="true"]')).toHaveLength(1);
  });
  it('notes months with no printed units', () => {
    const h = [{ month: '2026-01', units: null, bill_amount: null, payment_amount: null, payment_date: null, status: null }, { month: '2026-02', units: 50, bill_amount: null, payment_amount: null, payment_date: null, status: null }];
    render(<HistoryChart history={h} billMonth="2026-02" />);
    expect(screen.getByText('Units not printed for: Jan 26.')).toBeTruthy();
  });
  it('handles an empty history', () => {
    render(<HistoryChart history={[]} billMonth={null} />);
    expect(screen.getByText('No usage history printed on this bill.')).toBeTruthy();
  });
  it('draws negative units with a zero baseline', () => {
    const h = [{ month: '2026-01', units: -40, bill_amount: null, payment_amount: null, payment_date: null, status: null }, { month: '2026-02', units: 50, bill_amount: null, payment_amount: null, payment_date: null, status: null }];
    const { container } = render(<HistoryChart history={h} billMonth="2026-02" />);
    expect(container.querySelectorAll('.recharts-bar-rectangle')).toHaveLength(2);
    expect(container.querySelector('.recharts-reference-line')).toBeTruthy();
  });
});

describe('LineItemExplain', () => {
  it('explains every item in one call and re-asks for Urdu', async () => {
    const { llm, calls } = fake((r) => {
      const { lang, items } = JSON.parse((r.parts[0] as { text: string }).text);
      return JSON.stringify(Object.fromEntries(items.map((i: { key: string }) => [i.key, `${lang}:${i.key}`])));
    });
    render(<LineItemExplain bill={ke0008} llm={llm} />);
    fireEvent.click(screen.getByRole('button', { name: /explain/i }));
    expect(await screen.findByText('en:charge:0')).toBeTruthy();
    expect(calls).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'اردو' }));
    expect(await screen.findByText('ur:charge:0')).toBeTruthy();
    expect(calls).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'English' }));
    await waitFor(() => expect(screen.getByText('en:charge:0')).toBeTruthy());
    expect(calls).toHaveLength(2);
  });
});
