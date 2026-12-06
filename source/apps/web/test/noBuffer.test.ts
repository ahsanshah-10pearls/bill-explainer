import { describe, expect, it } from 'vitest';
import { level1Csv, level2Csv, nullLevel1, parseLevel1Template, parseLevel2Template } from '@bill/core';

// The browser has no Buffer global. Node's csv builds use it at call time, so run them without it.
describe('csv in a browser-like environment (no Buffer)', () => {
  it('parses and writes templates without a Buffer global', () => {
    const saved = globalThis.Buffer;
    // @ts-expect-error simulate the browser
    globalThis.Buffer = undefined;
    try {
      expect(parseLevel1Template('bill_id,json\nKESC_0002,\n')).toEqual([{ bill_id: 'KESC_0002' }]);
      expect(parseLevel2Template('bill_id,question_id,question,answer\nA,Q1,"Why, so?",\n')).toHaveLength(1);
      expect(level1Csv([{ bill_id: 'A', json: nullLevel1('KE') }])).toContain('A,');
      expect(level2Csv([{ bill_id: 'A', question_id: 'Q1', question: 'q', answer: 'a' }])).toContain('A,Q1,q,a');
    } finally {
      globalThis.Buffer = saved;
    }
  });
});
