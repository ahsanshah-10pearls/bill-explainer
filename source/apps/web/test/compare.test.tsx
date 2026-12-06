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
  it('shows no history/extras rows and colors only money and units', async () => {
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:b', revokeObjectURL: () => {} }));
    const l: Provider = { name: 'f', model: 'f', async generate() { return { text: JSON.stringify({ ...ke0008, current_reading: 9000, sanctioned_load_kw: 5, current_bill: 4000 }), model: 'f' }; } };
    const { container } = render(<Compare a={ke0008} aImageUrl="blob:a" llm={l} prep={prep} onBack={() => {}} />);
    fireEvent.change(container.querySelector('input[type=file]')!, { target: { files: [new File(['x'], 'b.png', { type: 'image/png' })] } });
    await screen.findByTestId('delta-units_consumed');
    expect(screen.queryByTestId('delta-history')).toBeNull();
    expect(container.textContent).not.toContain('[object Object]');
    expect(screen.getByTestId('delta-current_reading').className).not.toContain('red');
    expect(screen.getByTestId('delta-sanctioned_load_kw').className).not.toContain('red');
    expect(screen.getByTestId('delta-current_bill').className).toContain('red');
  });
  it('shows negative money as a credit and keeps money decimals', async () => {
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:b', revokeObjectURL: () => {} }));
    const l: Provider = { name: 'f', model: 'f', async generate() { return { text: JSON.stringify({ ...ke0008, payable_within_due_date: -54770 }), model: 'f' }; } };
    const { container } = render(<Compare a={ke0008} aImageUrl="blob:a" llm={l} prep={prep} onBack={() => {}} />);
    fireEvent.change(container.querySelector('input[type=file]')!, { target: { files: [new File(['x'], 'b.png', { type: 'image/png' })] } });
    const row = (await screen.findByTestId('delta-payable_within_due_date')).closest('tr')!;
    expect(row.textContent).toContain('54,770.00 credit');
    expect(row.textContent).toContain('3,430.00');
  });
  it('shows an error when a sample fails to load', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    render(<Compare a={ke0008} aImageUrl="blob:a" llm={llm} prep={prep} onBack={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'KE sample 1' }));
    expect(await screen.findByRole('alert')).toBeTruthy();
  });
  it('extracts bill B and shows deltas, charges and taxes', async () => {
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:b', revokeObjectURL: () => {} }));
    const { container } = render(<Compare a={ke0008} aImageUrl="blob:a" llm={llm} prep={prep} onBack={() => {}} />);
    fireEvent.change(container.querySelector('input[type=file]')!, { target: { files: [new File(['x'], 'b.png', { type: 'image/png' })] } });
    const cell = await screen.findByTestId('delta-units_consumed');
    expect(cell.textContent).toBe('+49');
    const unitsRow = cell.closest('tr')!;
    expect(unitsRow.textContent).toContain('151');
    expect(unitsRow.textContent).not.toContain('151.00');
    expect(screen.getByText('Sanctioned load (kW)')).toBeTruthy();
    expect(cell.className).toContain('red');
    expect(screen.getByText('Charges by type')).toBeTruthy();
    expect(screen.getByText('Taxes by type')).toBeTruthy();
    expect(screen.getAllByAltText(/Bill [AB]/)).toHaveLength(2);
  });
});
