import { describe, expect, it } from 'vitest';
import { diffBills, diffByType, diffTaxes } from '../src/index.js';
import { ke0008 } from './fixtures/ke0008.js';

describe('diffBills', () => {
  const b = { ...ke0008, units_consumed: 200 };
  const rows = diffBills(ke0008, b);
  const row = (f: string) => rows.find((r) => r.field === f)!;

  it('computes numeric deltas', () => {
    expect(row('units_consumed')).toEqual({ field: 'units_consumed', a: 151, b: 200, delta: 49 });
    expect(row('current_bill').delta).toBe(0);
  });
  it('non-numeric fields have null delta; list fields are excluded', () => {
    expect(row('tariff').delta).toBeNull();
    expect(row('provider').a).toBe('KE');
    expect(rows.find((r) => r.field === 'charges')).toBeUndefined();
  });
  it('only emits Level 1 fields, never history or extras', () => {
    const fields = rows.map((r) => r.field);
    expect(fields).not.toContain('history');
    expect(fields).not.toContain('extras');
    expect(fields).toHaveLength(16);
  });
  it('null on either side gives null delta and rounds to 2dp', () => {
    const r = diffBills({ ...ke0008, arrears: null }, { ...ke0008, current_bill: 3430.24 + 0.1 + 0.2 });
    expect(r.find((x) => x.field === 'arrears')!.delta).toBeNull();
    expect(r.find((x) => x.field === 'current_bill')!.delta).toBe(0.3);
  });
});

describe('diffByType', () => {
  it('covers the union of types, null for the missing side', () => {
    const a = ke0008.charges;
    const bb = [{ type: 'energy' as const, amount: 100 }, { type: 'meter_rent' as const, amount: 5 }];
    const d = diffByType(a, bb);
    const types = d.map((x) => x.type);
    for (const t of new Set(a.map((c) => c.type))) expect(types).toContain(t);
    expect(types).toContain('meter_rent');
    expect(d.find((x) => x.type === 'energy')).toEqual({ type: 'energy', a: 1717.51, b: 100, delta: -1617.51 });
    expect(d.find((x) => x.type === 'fixed')).toEqual({ type: 'fixed', a: 900, b: null, delta: null });
    expect(d.find((x) => x.type === 'meter_rent')).toEqual({ type: 'meter_rent', a: null, b: 5, delta: null });
  });
  it('diffs taxes by type', () => {
    const d = diffTaxes(ke0008.taxes, [{ type: 'gst', amount: 600 }]);
    expect(d.find((x) => x.type === 'gst')!.delta).toBe(79.79);
    expect(d.find((x) => x.type === 'municipal_tax')!.b).toBeNull();
  });
});
