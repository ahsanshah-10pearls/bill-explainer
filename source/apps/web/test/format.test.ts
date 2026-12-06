import { describe, expect, it } from 'vitest';
import { label } from '../src/lib/format';

describe('label', () => {
  it('uses acronyms for fpa and gst', () => {
    expect(label('fpa')).toBe('FPA');
    expect(label('gst')).toBe('GST');
  });
  it('capitalises and de-underscores others', () => {
    expect(label('electricity_duty')).toBe('Electricity duty');
    expect(label('quarterly_adjustment')).toBe('Quarterly adjustment');
  });
});

describe('credits and plain numbers (final review c, d)', () => {
  it('shows a negative rupee amount as a credit', async () => {
    const { rs, money } = await import('../src/lib/format');
    expect(rs(-54770)).toBe('Rs 54,770 credit');
    expect(rs(3430.24)).toBe('Rs 3,430');
    expect(money(-54770)).toBe('54,770.00 credit');
    expect(money(1054)).toBe('1,054.00');
  });
  it('formats integers without decimals and keeps decimals otherwise', async () => {
    const { num } = await import('../src/lib/format');
    expect(num(901)).toBe('901');
    expect(num(10)).toBe('10');
    expect(num(12238.4)).toBe('12,238.40');
    expect(num(null)).toBe('—');
  });
  it('labels the sanctioned load with its unit', () => {
    expect(label('sanctioned_load_kw')).toBe('Sanctioned load (kW)');
  });
});
