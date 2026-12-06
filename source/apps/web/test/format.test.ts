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
