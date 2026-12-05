import type { ExtendedBill } from '@bill/core';
import { rs } from '../lib/format';

export function SummaryCards({ bill }: { bill: ExtendedBill }) {
  const cards: [string, string][] = [
    ['Payable by due date', rs(bill.payable_within_due_date)],
    ['Payable after due date', rs(bill.payable_after_due_date)],
    ['Current bill', rs(bill.current_bill)],
    ['Units used', bill.units_consumed == null ? '—' : String(bill.units_consumed)],
  ];
  return (
    <div className="grid grid-cols-2 gap-3">
      {cards.map(([k, v], i) => (
        <div key={k} className={`rounded-xl border bg-white p-3 ${i === 0 ? 'col-span-2 border-emerald-300' : 'border-slate-200'}`}>
          <div className="text-xs text-slate-500">{k}</div>
          <div className={`font-semibold ${i === 0 ? 'text-3xl' : 'text-xl'}`}>{v}</div>
        </div>
      ))}
      <p className="col-span-2 text-xs text-slate-500">
        {[bill.provider, bill.tariff && `Tariff ${bill.tariff}`, bill.bill_month, bill.due_date && `Due ${bill.due_date}`].filter(Boolean).join(' · ')}
      </p>
    </div>
  );
}
