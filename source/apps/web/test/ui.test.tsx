// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { RateLimitedError } from '@bill/core';
import { Upload } from '../src/screens/Upload';
import { BillView } from '../src/screens/BillView';
import { ErrorBanner } from '../src/components/ErrorBanner';
import { browserPrep } from '../src/lib/browserPrep';
import { ke0008 } from './fixture';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const fileInput = (c: HTMLElement) => c.querySelector('input[type=file]') as HTMLInputElement;

describe('Upload', () => {
  it('rejects non-image files', () => {
    const onFile = vi.fn();
    const { container } = render(<Upload onFile={onFile} onSample={vi.fn()} />);
    fireEvent.change(fileInput(container), { target: { files: [new File(['x'], 'a.txt', { type: 'text/plain' })] } });
    expect(screen.getByText("This file isn't an image. Upload a PNG or JPG photo of your bill.")).toBeTruthy();
    expect(onFile).not.toHaveBeenCalled();
  });
  it('passes images through', () => {
    const onFile = vi.fn();
    const { container } = render(<Upload onFile={onFile} onSample={vi.fn()} />);
    fireEvent.change(fileInput(container), { target: { files: [new File(['x'], 'a.png', { type: 'image/png' })] } });
    expect(onFile).toHaveBeenCalledTimes(1);
  });
});

describe('browserPrep', () => {
  it('maps a failed decode (e.g. HEIC) to UnreadableImageError', async () => {
    vi.stubGlobal('createImageBitmap', vi.fn(async () => { throw new Error('nope'); }));
    await expect(browserPrep.prepare(new Uint8Array([1]), 'image/heic')).rejects.toThrow(/couldn't read this image/i);
  });
});

describe('BillView', () => {
  it('renders the KE_0008 fixture', () => {
    render(<BillView bill={ke0008} warnings={[]} imageUrl="blob:x" onReset={vi.fn()} />);
    expect(screen.getAllByText('Rs 3,430').length).toBeGreaterThan(0);
    expect(screen.getByRole('table', { name: 'Charges' }).querySelectorAll('tbody tr')).toHaveLength(6);
    expect(screen.getByRole('table', { name: 'Taxes' }).querySelectorAll('tbody tr')).toHaveLength(3);
    expect(screen.getByText('663.51')).toBeTruthy();
  });
});

describe('ErrorBanner', () => {
  it('shows a retry countdown for rate limits', () => {
    vi.useFakeTimers();
    render(<ErrorBanner error={new RateLimitedError(5000)} onRetry={vi.fn()} />);
    expect(screen.getByText(/Try again in 5s/)).toBeTruthy();
    expect((screen.getByRole('button', { name: /retry/i }) as HTMLButtonElement).disabled).toBe(true);
    vi.advanceTimersByTime(5000);
    vi.useRealTimers();
  });
});
