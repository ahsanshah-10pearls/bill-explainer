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

describe('browserPrep memory bounds', () => {
  const png = (w: number, h: number) => {
    const b = new Uint8Array(32);
    b.set([0x89, 0x50, 0x4e, 0x47]);
    b.set([0x49, 0x48, 0x44, 0x52], 12);
    new DataView(b.buffer).setUint32(16, w);
    new DataView(b.buffer).setUint32(20, h);
    return b;
  };
  it('decodes large images straight to the target size', async () => {
    const cib = vi.fn(async (..._a: unknown[]) => { throw new Error('stop'); });
    vi.stubGlobal('createImageBitmap', cib);
    await browserPrep.prepare(png(8000, 6000), 'image/png').catch(() => {});
    expect(cib.mock.calls[0]![1]).toEqual({ resizeWidth: 2000, resizeHeight: 1500, resizeQuality: 'high' });
  });
  it('does not resize images within limits', async () => {
    const cib = vi.fn(async (..._a: unknown[]) => { throw new Error('stop'); });
    vi.stubGlobal('createImageBitmap', cib);
    await browserPrep.prepare(png(1200, 900), 'image/png').catch(() => {});
    expect(cib.mock.calls[0]).toHaveLength(1);
  });
  it('maps canvas and toBlob failures to UnreadableImageError', async () => {
    const close = vi.fn();
    vi.stubGlobal('createImageBitmap', vi.fn(async () => ({ width: 100, height: 100, close })));
    const ctx = { fillRect: vi.fn(), drawImage: vi.fn(), fillStyle: '' };
    const spy = vi.spyOn(document, 'createElement');
    spy.mockReturnValueOnce({ getContext: () => ctx, toBlob: (cb: (b: Blob | null) => void) => cb(null) } as never);
    await expect(browserPrep.prepare(new Uint8Array([1]), 'image/png')).rejects.toThrow(/couldn't read this image/i);
    spy.mockReturnValueOnce({ getContext: () => null } as never);
    await expect(browserPrep.prepare(new Uint8Array([1]), 'image/png')).rejects.toThrow(/couldn't read this image/i);
    expect(close).toHaveBeenCalledTimes(2);
    spy.mockRestore();
  });
});
