import { useRef, useState } from 'react';
import { diffBills, diffByType, extractBill, type ExtendedBill, type ImagePrep, type Provider, type TypeDiff } from '@bill/core';
import { browserPrep } from '../lib/browserPrep';
import { browserProvider } from '../lib/llmClient';
import { amount, label, money, num } from '../lib/format';
import { SAMPLES } from './Upload';
import { ErrorBanner } from '../components/ErrorBanner';

/** Higher bills and units are worse (red); lower are better (green). */
export function classify(delta: number | null): string {
  if (delta == null || delta === 0) return '';
  return delta > 0 ? 'text-red-700 bg-red-50' : 'text-green-700 bg-green-50';
}
/** Money fields: exact decimals, negatives shown as credits. Other numbers (units, readings, kW) drop ".00". */
const MONEY = new Set(['total_charges', 'total_taxes', 'current_bill', 'arrears', 'payable_within_due_date', 'payable_after_due_date']);
const signed = (d: number | null, isMoney: boolean) => (d == null ? '—' : `${d > 0 ? '+' : ''}${isMoney ? amount(d) : num(d)}`);
const show = (v: unknown, isMoney: boolean) => (v == null ? '—' : typeof v === 'number' ? (isMoney ? money(v) : num(v)) : String(v));

/** Only money and consumption deltas get red/green; readings and load are not good/bad. */
const COLORED = new Set(['units_consumed', ...MONEY]);

function DiffTable({ title, rows, testPrefix, colorAll }: {
  title: string; rows: { key: string; name: string; a: unknown; b: unknown; delta: number | null }[]; testPrefix: string; colorAll?: boolean;
}) {
  // colorAll tables (charges, taxes by type) are all money.
  const isMoney = (key: string) => !!colorAll || MONEY.has(key);
  return (
    <section>
      <h2 className="mb-2 font-semibold">{title}</h2>
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead><tr className="text-left text-slate-500"><th className="p-2">Field</th><th className="p-2 text-right">Bill A</th><th className="p-2 text-right">Bill B</th><th className="p-2 text-right">Change</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} className="border-t border-slate-100">
                <td className="p-2">{r.name}</td>
                <td className="p-2 text-right tabular-nums">{show(r.a, isMoney(r.key))}</td>
                <td className="p-2 text-right tabular-nums">{show(r.b, isMoney(r.key))}</td>
                <td data-testid={`${testPrefix}-${r.key}`} className={`p-2 text-right tabular-nums ${colorAll || COLORED.has(r.key) ? classify(r.delta) : ''}`}>{signed(r.delta, isMoney(r.key))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
const typeRows = (d: TypeDiff[]) => d.map((x) => ({ key: x.type, name: label(x.type), a: x.a, b: x.b, delta: x.delta }));

type St = { s: 'pick' } | { s: 'loading' } | { s: 'error'; error: unknown } | { s: 'done'; b: ExtendedBill };

export function Compare({ a, aImageUrl, onBack, llm = browserProvider, prep = browserPrep }: {
  a: ExtendedBill; aImageUrl: string; onBack: () => void; llm?: Provider; prep?: ImagePrep;
}) {
  const [st, setSt] = useState<St>({ s: 'pick' });
  const [bUrl, setBUrl] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const last = useRef<File | null>(null);

  const load = async (f: File) => {
    last.current = f;
    setBUrl(URL.createObjectURL(f));
    setSt({ s: 'loading' });
    try {
      const bytes = new Uint8Array(await f.arrayBuffer());
      const r = await extractBill({ bytes, mime: f.type || 'image/jpeg' }, { llm, prep });
      setSt({ s: 'done', b: r.bill });
    } catch (error) {
      setSt({ s: 'error', error });
    }
  };
  const sample = async (id: string) => {
    setSt({ s: 'loading' });
    try {
      const res = await fetch(`/samples/${id}`);
      if (!res.ok) throw new Error(`Could not load sample ${id}`);
      const blob = await res.blob();
      await load(new File([blob], id, { type: blob.type || 'image/png' }));
    } catch (error) {
      setSt({ s: 'error', error });
    }
  };

  const b = st.s === 'done' ? st.b : null;
  const fields = b ? diffBills(a, b).map((d) => ({ key: d.field, name: label(d.field), a: d.a, b: d.b, delta: d.delta })) : [];

  return (
    <div className="mx-auto max-w-5xl p-4">
      <button type="button" onClick={onBack} className="mb-4 text-sm font-medium text-emerald-700 underline">Back to your bill</button>
      <h1 className="text-xl font-bold">Compare two bills</h1>
      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
        <figure>
          <img src={aImageUrl} alt="Bill A" className="max-h-48 w-full rounded-xl border object-contain" />
          <figcaption className="mt-1 text-xs text-slate-500">Bill A (current)</figcaption>
        </figure>
        <figure>
          {bUrl
            ? <img src={bUrl} alt="Bill B" className="max-h-48 w-full rounded-xl border object-contain" />
            : <div className="flex h-48 items-center justify-center rounded-xl border-2 border-dashed border-slate-300 text-sm text-slate-500">Bill B</div>}
          <figcaption className="mt-1 text-xs text-slate-500">Bill B</figcaption>
        </figure>
      </div>
      <div className="mt-4">
        <button type="button" onClick={() => input.current?.click()} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white">
          {b ? 'Choose a different Bill B' : 'Choose Bill B'}
        </button>
        <input ref={input} type="file" accept="image/*" aria-label="Bill B file" className="hidden"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) void load(f); e.target.value = ''; }} />
        <div className="mt-2 flex flex-wrap gap-2">
          {SAMPLES.map((s) => (
            <button key={s.id} type="button" onClick={() => void sample(s.id)} className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs">{s.name}</button>
          ))}
        </div>
      </div>
      {st.s === 'loading' && <p role="status" className="mt-4 animate-pulse font-medium">Reading Bill B…</p>}
      {st.s === 'error' && <div className="mt-4"><ErrorBanner error={st.error} onRetry={() => last.current && void load(last.current)} /></div>}
      {b && (
        <div className="mt-6 space-y-6">
          <p className="text-xs text-slate-500">Red means higher in Bill B, green means lower. A dash means not printed on that bill.</p>
          <DiffTable title="Bill fields" rows={fields} testPrefix="delta" />
          <DiffTable title="Charges by type" rows={typeRows(diffByType(a.charges, b.charges))} testPrefix="charge" colorAll />
          <DiffTable title="Taxes by type" rows={typeRows(diffByType(a.taxes, b.taxes))} testPrefix="tax" colorAll />
        </div>
      )}
    </div>
  );
}
