import { describe, expect, it } from 'vitest';
import { nullLevel1, scoreHistory, scoreLevel1, type HistoryRow, type Level1 } from '../src/index.js';

const base = (): Level1 => ({
  ...nullLevel1('KE'),
  tariff: 'A-1', units_consumed: 100, total_charges: 3430.24,
  charges: [{ type: 'energy', amount: 10 }, { type: 'fixed', amount: 5 }, { type: 'energy', amount: 10 }],
});
const get = (r: ReturnType<typeof scoreLevel1>, f: string) => r.find((x) => x.field === f)!;

describe('scoreLevel1', () => {
  it('returns 18 field results', () => {
    const r = scoreLevel1(base(), base());
    expect(r).toHaveLength(18);
    expect(r.every((x) => x.ok)).toBe(true);
  });
  it('numbers must be exactly equal', () => {
    const p = { ...base(), total_charges: 3430.2 };
    expect(get(scoreLevel1(p, base()), 'total_charges').ok).toBe(false);
  });
  it('treats -0 and 0 as equal', () => {
    const p = { ...base(), arrears: -0 };
    const t = { ...base(), arrears: 0 };
    expect(get(scoreLevel1(p, t), 'arrears').ok).toBe(true);
  });
  it('null matches only null', () => {
    expect(get(scoreLevel1({ ...base(), arrears: null }, { ...base(), arrears: null }), 'arrears').ok).toBe(true);
    expect(get(scoreLevel1({ ...base(), arrears: null }, { ...base(), arrears: 0 }), 'arrears').ok).toBe(false);
    expect(get(scoreLevel1({ ...base(), arrears: 0 }, { ...base(), arrears: null }), 'arrears').ok).toBe(false);
  });
  it('strings compare after trimming', () => {
    expect(get(scoreLevel1({ ...base(), tariff: ' A-1 ' }, base()), 'tariff').ok).toBe(true);
    expect(get(scoreLevel1({ ...base(), tariff: 'A-2' }, base()), 'tariff').ok).toBe(false);
  });
  it('charges are multisets of type:amount', () => {
    const reordered = [{ type: 'energy' as const, amount: 10 }, { type: 'energy' as const, amount: 10 }, { type: 'fixed' as const, amount: 5 }];
    expect(get(scoreLevel1({ ...base(), charges: reordered }, base()), 'charges').ok).toBe(true);
    const dropped = [{ type: 'energy' as const, amount: 10 }, { type: 'fixed' as const, amount: 5 }];
    expect(get(scoreLevel1({ ...base(), charges: dropped }, base()), 'charges').ok).toBe(false);
  });
  it('taxes use the same multiset rule', () => {
    const t = { ...base(), taxes: [{ type: 'gst' as const, amount: 1 }] };
    expect(get(scoreLevel1({ ...t, taxes: [{ type: 'gst', amount: 2 }] }, t), 'taxes').ok).toBe(false);
  });
});

const row = (month: string, o: Partial<HistoryRow> = {}): HistoryRow =>
  ({ month, units: 1, bill_amount: 2, payment_amount: 3, payment_date: null, status: null, ...o });

describe('scoreHistory', () => {
  it('matches by month and ignores payment_date/status', () => {
    const r = scoreHistory([row('2026-02', { status: 'x' }), row('2026-01')], [row('2026-01'), row('2026-02', { payment_date: '2026-02-03' })]);
    expect(r).toHaveLength(6);
    expect(r.every((x) => x.ok)).toBe(true);
  });
  it('flags wrong cells', () => {
    const r = scoreHistory([row('2026-01', { units: 9 })], [row('2026-01')]);
    expect(r.filter((x) => !x.ok).map((x) => x.field)).toEqual(['history.2026-01.units']);
  });
  it('missing truth rows count as all wrong', () => {
    const r = scoreHistory([], [row('2026-01')]);
    expect(r).toHaveLength(3);
    expect(r.every((x) => !x.ok)).toBe(true);
  });
  it('extra predicted months count as one wrong each', () => {
    const r = scoreHistory([row('2026-01'), row('2026-05')], [row('2026-01')]);
    expect(r).toHaveLength(4);
    expect(r.filter((x) => !x.ok).map((x) => x.field)).toEqual(['history.2026-05']);
  });
});
