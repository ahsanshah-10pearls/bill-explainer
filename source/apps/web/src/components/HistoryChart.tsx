import { Bar, BarChart, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { HistoryRow } from '@bill/core';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const short = (m: string) => `${MONTHS[Number(m.slice(5, 7)) - 1] ?? m.slice(5)} ${m.slice(2, 4)}`;

export function HistoryChart({ history, billMonth }: { history: HistoryRow[]; billMonth: string | null }) {
  const data = history.filter((h) => h.units != null).map((h) => ({ month: h.month, label: short(h.month), units: h.units as number }));
  const missing = history.filter((h) => h.units == null).map((h) => short(h.month));
  if (!data.length) return <p className="text-sm text-slate-500">No usage history printed on this bill.</p>;
  const hasNegative = data.some((d) => d.units < 0);
  return (
    <section aria-label="Units per month">
      <h3 className="mb-2 font-semibold">Units used each month</h3>
      <div className="h-56 w-full rounded-xl border border-slate-200 bg-white p-2">
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 600, height: 220 }}>
          <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
            <XAxis dataKey="label" tick={{ fontSize: 10 }} interval="preserveStartEnd" />
            <YAxis tick={{ fontSize: 10 }} />
            <Tooltip formatter={(v) => [`${v} units`, 'Used']} />
            <ReferenceLine y={0} stroke="#64748b" />
            <Bar dataKey="units" isAnimationActive={false}>
              {data.map((d) => (
                <Cell key={d.month} fill={d.month === billMonth ? '#047857' : '#94a3b8'} {...{ 'data-current': d.month === billMonth ? 'true' : 'false' }} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      {missing.length > 0 && <p className="mt-1 text-xs text-slate-500">Units not printed for: {missing.join(', ')}.</p>}
      <p className="mt-1 text-xs text-slate-500">
        Green is this bill's month.{hasNegative ? ' Bars below the line are net export (units sent to the grid).' : ''}
      </p>
    </section>
  );
}
