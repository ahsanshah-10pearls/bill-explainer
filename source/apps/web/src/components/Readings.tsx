import { amount } from '../lib/format';
import type { ExtendedBill } from '@bill/core';

const n = (v: number | null) => (v == null ? '—' : String(v));

export function Readings({ bill }: { bill: ExtendedBill }) {
  return (
    <section>
      <h3 className="mb-2 font-semibold">Meter readings</h3>
      <dl className="grid grid-cols-3 gap-2 rounded-xl border border-slate-200 bg-white p-3 text-sm">
        <div><dt className="text-xs text-slate-500">Previous</dt><dd>{n(bill.previous_reading)}</dd></div>
        <div><dt className="text-xs text-slate-500">Current</dt><dd>{n(bill.current_reading)}</dd></div>
        <div><dt className="text-xs text-slate-500">Units</dt><dd>{n(bill.units_consumed)}</dd></div>
        <div className="col-span-3 text-xs text-slate-500">
          Arrears: {amount(bill.arrears)} · Read {bill.reading_date ?? '—'} · Issued {bill.issue_date ?? '—'}
        </div>
      </dl>
    </section>
  );
}
