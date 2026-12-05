import { describe, expect, it } from 'vitest';
import { parse } from 'csv-parse/sync';
import { level1Csv, level2Csv, parseLevel1Template, parseLevel2Template, nullLevel1 } from '../src/index.js';

describe('csv', () => {
  it('level1Csv writes one-line JSON, quoted, with header', () => {
    const json = { ...nullLevel1('KE'), provider: 'KE' as const };
    const text = level1Csv([{ bill_id: 'KESC_0008', json }]);
    const lines = text.trim().split('\n');
    expect(lines[0]).toBe('bill_id,json');
    expect(lines).toHaveLength(2);
    expect(lines[1]).toMatch(/^KESC_0008,"\{""provider"":""KE"",/);
    const back = parse(text, { columns: true }) as { json: string }[];
    expect(JSON.parse(back[0]!.json)).toEqual(json);
  });

  it('level2Csv quotes commas and newlines and preserves order', () => {
    const rows = [
      { bill_id: 'B2', question_id: 'Q1', question: 'a, b?', answer: 'line1\nline2, with "quote"' },
      { bill_id: 'B1', question_id: 'Q2', question: 'c?', answer: 'x' },
    ];
    const text = level2Csv(rows);
    expect(text.split('\n')[0]).toBe('bill_id,question_id,question,answer');
    expect(parse(text, { columns: true })).toEqual(rows);
  });

  it('parses templates', () => {
    expect(parseLevel1Template('bill_id,json\nA_1,\nA_2,\n')).toEqual([{ bill_id: 'A_1' }, { bill_id: 'A_2' }]);
    expect(parseLevel2Template('bill_id,question_id,question,answer\nA_1,Q1,"Why, so?",\n')).toEqual([
      { bill_id: 'A_1', question_id: 'Q1', question: 'Why, so?' },
    ]);
  });
});
