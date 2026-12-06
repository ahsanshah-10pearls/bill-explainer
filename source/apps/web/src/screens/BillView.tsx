import { useState } from 'react';
import type { ExtendedBill, ImagePrep, Provider } from '@bill/core';
import { browserPrep } from '../lib/browserPrep';
import { browserProvider } from '../lib/llmClient';
import { SummaryCards } from '../components/SummaryCards';
import { ChargesTable } from '../components/ChargesTable';
import { TaxesTable } from '../components/TaxesTable';
import { Readings } from '../components/Readings';
import { Warnings } from '../components/Warnings';
import { HistoryChart } from '../components/HistoryChart';
import { LineItemExplain } from '../components/LineItemExplain';
import { Ask, type Msg } from './Ask';
import { Compare } from './Compare';

export function BillView({ bill, warnings, imageUrl, onReset, llm = browserProvider, prep = browserPrep }: {
  bill: ExtendedBill; warnings: string[]; imageUrl: string; onReset: () => void; llm?: Provider; prep?: ImagePrep;
}) {
  const [zoom, setZoom] = useState(false);
  const [comparing, setComparing] = useState(false);
  // The chat lives here, not in Ask, so it survives a visit to Compare (Ask unmounts meanwhile).
  // BillView is mounted once per decoded bill, so the chat is per bill.
  const [chat, setChat] = useState<Msg[]>([]);
  if (comparing) return <Compare a={bill} aImageUrl={imageUrl} onBack={() => setComparing(false)} llm={llm} prep={prep} />;
  return (
    <div className="mx-auto max-w-5xl p-4">
      <button type="button" onClick={onReset} className="mb-4 text-sm font-medium text-emerald-700 underline">Decode another bill</button>
      <button type="button" onClick={() => setComparing(true)} className="mb-4 ml-4 text-sm font-medium text-emerald-700 underline">Compare with another bill</button>
      <div className="grid gap-6 md:grid-cols-[2fr_3fr]">
        <div className={zoom ? 'max-h-[80vh] overflow-auto rounded-xl border' : ''}>
          <img
            src={imageUrl} alt="Your bill" onClick={() => setZoom((z) => !z)}
            className={`rounded-xl border border-slate-200 ${zoom ? 'max-w-none w-[200%] cursor-zoom-out' : 'w-full cursor-zoom-in'}`}
          />
          <p className="mt-1 text-xs text-slate-500">Tap the image to zoom.</p>
        </div>
        <div className="space-y-5">
          <SummaryCards bill={bill} />
          <Warnings warnings={warnings} />
          <ChargesTable rows={bill.charges} total={bill.total_charges} />
          <TaxesTable rows={bill.taxes} total={bill.total_taxes} />
          <Readings bill={bill} />
          <HistoryChart history={bill.history} billMonth={bill.bill_month} />
          <LineItemExplain bill={bill} />
          <Ask bill={bill} llm={llm} messages={chat} onMessages={setChat} />
        </div>
      </div>
    </div>
  );
}
