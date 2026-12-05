import { amount, label } from '../lib/format';

export function LineTable({ name, rows, total }: { name: string; rows: { type: string; amount: number }[]; total: number | null }) {
  return (
    <section>
      <h3 className="mb-2 font-semibold">{name}</h3>
      <table aria-label={name} className="w-full overflow-hidden rounded-xl border border-slate-200 bg-white text-sm">
        <thead className="bg-slate-100 text-left text-xs text-slate-600">
          <tr><th className="px-3 py-2">Item</th><th className="px-3 py-2 text-right">Rs</th></tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-slate-100">
              <td className="px-3 py-2">{label(r.type)}</td>
              <td className="px-3 py-2 text-right tabular-nums">{amount(r.amount)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t border-slate-200 font-semibold">
            <td className="px-3 py-2">Total</td><td className="px-3 py-2 text-right tabular-nums">{amount(total)}</td>
          </tr>
        </tfoot>
      </table>
    </section>
  );
}

export const ChargesTable = (p: { rows: { type: string; amount: number }[]; total: number | null }) =>
  <LineTable name="Charges" {...p} />;
