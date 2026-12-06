import { useState } from 'react';
import { explainLineItems, type ExplainLang, type ExtendedBill, type Provider } from '@bill/core';
import { browserProvider } from '../lib/llmClient';
import { amount, label } from '../lib/format';
import { ErrorBanner } from './ErrorBanner';

export function LineItemExplain({ bill, llm = browserProvider }: { bill: ExtendedBill; llm?: Provider }) {
  const [lang, setLang] = useState<ExplainLang>('en');
  const [cache, setCache] = useState<Partial<Record<ExplainLang, Record<string, string>>>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [open, setOpen] = useState(false);

  const load = async (l: ExplainLang) => {
    setLang(l);
    setOpen(true);
    if (cache[l]) return;
    setBusy(true);
    setError(null);
    try {
      const r = await explainLineItems(bill, l, { llm });
      setCache((c) => ({ ...c, [l]: r }));
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };

  const items = [
    ...bill.charges.map((c, i) => ({ key: `charge:${i}`, name: label(c.type), amount: c.amount })),
    ...bill.taxes.map((t, i) => ({ key: `tax:${i}`, name: label(t.type), amount: t.amount })),
  ];
  if (!items.length) return null;
  const texts = cache[lang] ?? {};
  const tab = (l: ExplainLang, text: string) => (
    <button
      type="button" aria-pressed={open && lang === l} onClick={() => load(l)}
      className={`rounded-lg border px-3 py-1.5 text-sm ${open && lang === l ? 'border-emerald-700 bg-emerald-700 text-white' : 'border-slate-300 bg-white'}`}
    >{text}</button>
  );
  return (
    <section>
      <h3 className="mb-2 font-semibold">What do these charges mean?</h3>
      {!open && (
        <button type="button" onClick={() => load('en')} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white">
          Explain these charges
        </button>
      )}
      {open && <div className="flex gap-2">{tab('en', 'English')}{tab('ur', 'اردو')}</div>}
      {busy && <p role="status" className="mt-2 animate-pulse text-sm">Writing explanations…</p>}
      {error != null && <div className="mt-2"><ErrorBanner error={error} onRetry={() => load(lang)} /></div>}
      {open && !busy && cache[lang] && (
        <ul className="mt-3 space-y-2" dir={lang === 'ur' ? 'rtl' : 'ltr'}>
          {items.map((it) => (
            <li key={it.key} className="rounded-xl border border-slate-200 bg-white p-3 text-sm">
              <p className="font-medium">{it.name} <span className="tabular-nums text-slate-500">Rs {amount(it.amount)}</span></p>
              {texts[it.key] && <p className="mt-1 text-slate-700">{texts[it.key]}</p>}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-xs text-slate-500">Explanations are written by an AI and only describe what each line is; the amounts are as printed.</p>
    </section>
  );
}
