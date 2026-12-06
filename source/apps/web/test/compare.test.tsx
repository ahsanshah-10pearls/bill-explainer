// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ImagePrep, Provider } from '@bill/core';
import { Compare, classify } from '../src/screens/Compare';
import { ke0008 } from './fixture';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const prep = { async prepare(b: Uint8Array, m: string) { return { bytes: b, mime: m }; } } as unknown as ImagePrep;
const llm: Provider = {
  name: 'f', model: 'f',
  async generate() { return { text: JSON.stringify({ ...ke0008, units_consumed: 200 }), model: 'f' }; },
};

describe('classify', () => {
  it('colors increases red, decreases green', () => {
    expect(classify(5)).toContain('red');
    expect(classify(-5)).toContain('green');
    expect(classify(0)).toBe('');
    expect(classify(null)).toBe('');
  });
});

describe('Compare', () => {
  it('extracts bill B and shows deltas, charges and taxes', async () => {
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:b', revokeObjectURL: () => {} }));
    const { container } = render(<Compare a={ke0008} aImageUrl="blob:a" llm={llm} prep={prep} onBack={() => {}} />);
    fireEvent.change(container.querySelector('input[type=file]')!, { target: { files: [new File(['x'], 'b.png', { type: 'image/png' })] } });
    const cell = await screen.findByTestId('delta-units_consumed');
    expect(cell.textContent).toBe('+49.00');
    expect(cell.className).toContain('red');
    expect(screen.getByText('Charges by type')).toBeTruthy();
    expect(screen.getByText('Taxes by type')).toBeTruthy();
    expect(screen.getAllByAltText(/Bill [AB]/)).toHaveLength(2);
  });
});
