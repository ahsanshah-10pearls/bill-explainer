import { useEffect, useMemo, useState } from 'react';
import {
  generateRows, level1Csv, level2Csv, parseLevel1Template, parseLevel2Template,
  type GenerateRowsResult, type ImagePrep, type Provider,
} from '@bill/core';
import { browserPrep } from '../lib/browserPrep';
import { browserProvider } from '../lib/llmClient';
import { withRateLimitRetry } from '../lib/retry';

type Status = 'Waiting' | 'Reading the bill' | 'Answering questions' | 'Done' | 'Could not read' | 'Answers failed';
const IMG = /\.(png|jpe?g|webp)$/i;
const MIME: Record<string, string> = { png: 'image/png', webp: 'image/webp', jpg: 'image/jpeg', jpeg: 'image/jpeg' };
const stem = (name: string) => name.replace(/\.[^.]+$/, '');

export function Batch({ llm = browserProvider, prep = browserPrep, onBack }: { llm?: Provider; prep?: ImagePrep; onBack?: () => void }) {
  const [images, setImages] = useState<File[]>([]);
  const [t1, setT1] = useState<File>();
  const [t2, setT2] = useState<File>();
  const [status, setStatus] = useState<Record<string, Status>>({});
  const [order, setOrder] = useState<string[]>([]);
  const [unmatched, setUnmatched] = useState<string[]>([]);
  const [wait, setWait] = useState(0);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<GenerateRowsResult | null>(null);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((s) => Math.max(0, s - 1000)), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const urls = useMemo(() => {
    if (!result) return null;
    const mk = (s: string) => URL.createObjectURL(new Blob([s], { type: 'text/csv;charset=utf-8' }));
    return { l1: mk(level1Csv(result.level1Rows)), l2: mk(level2Csv(result.level2Rows)) };
  }, [result]);
  useEffect(() => () => { if (urls) { URL.revokeObjectURL(urls.l1); URL.revokeObjectURL(urls.l2); } }, [urls]);

  const pickImages = (list: FileList | null) => setImages(Array.from(list ?? []).filter((f) => IMG.test(f.name)));
  const ready = images.length > 0 && !!t1 && !!t2 && !running;

  const start = async () => {
    if (!t1 || !t2) return;
    setError(null);
    setResult(null);
    setRunning(true);
    try {
      const templates = { level1: parseLevel1Template(await t1.text()), level2: parseLevel2Template(await t2.text()) };
      if (!templates.level1.length) throw new Error('The level1.csv template has no rows.');
      const ids = templates.level1.map((r) => r.bill_id);
      setOrder(ids);
      setStatus(Object.fromEntries(ids.map((id) => [id, 'Waiting' as Status])));
      const byStem = new Map(images.map((f) => [stem(f.name), f]));
      const idSet = new Set(ids);
      setUnmatched(images.filter((f) => !idSet.has(stem(f.name))).map((f) => f.name));
      const bills = await Promise.all(ids.flatMap((id) => {
        const f = byStem.get(id);
        return f ? [f.arrayBuffer().then((b) => ({
          billId: id, bytes: new Uint8Array(b), mime: f.type || MIME[f.name.split('.').pop()!.toLowerCase()] || 'image/jpeg',
        }))] : [];
      }));
      const retrying = withRateLimitRetry(llm, { onWait: setWait });
      const set = (id: string, s: Status) => setStatus((m) => ({ ...m, [id]: s }));
      const r = await generateRows(bills, templates, { llm: retrying, prep }, (p) => {
        if (p.stage === 'extracting') set(p.billId, 'Reading the bill');
        else if (p.stage === 'answering') set(p.billId, 'Answering questions');
        else set(p.billId, p.outcome?.extractError ? 'Could not read' : p.outcome?.answerError ? 'Answers failed' : 'Done');
      });
      setResult(r);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setRunning(false);
      setWait(0);
    }
  };

  const picker = (text: string, accept: string | undefined, onChange: (l: FileList | null) => void, dir = false) => (
    <label className="block text-sm font-medium">
      {text}
      <input
        type="file" accept={accept} multiple={dir} {...(dir ? { webkitdirectory: '' } : {})}
        onChange={(e) => onChange(e.target.files)}
        className="mt-1 block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-slate-200 file:px-3 file:py-2"
      />
    </label>
  );
  const done = order.filter((id) => status[id] && status[id] !== 'Waiting' && status[id] !== 'Reading the bill' && status[id] !== 'Answering questions').length;

  return (
    <div className="mx-auto max-w-xl space-y-4 p-4">
      {onBack && <button type="button" onClick={onBack} className="text-sm font-medium text-emerald-700 underline">Back</button>}
      <h1 className="text-2xl font-bold">Batch mode</h1>
      <p className="text-sm text-slate-600">Pick a folder of bill images and the two CSV templates. Bills are matched to the template by file name (KESC_0002.png is KESC_0002) and processed one at a time.</p>
      {picker('Bills folder', undefined, pickImages, true)}
      {picker('level1.csv template', '.csv,text/csv', (l) => setT1(l?.[0]))}
      {picker('level2.csv template', '.csv,text/csv', (l) => setT2(l?.[0]))}
      {unmatched.length > 0 && (
        <p className="rounded-lg bg-amber-50 p-2 text-sm text-amber-900">{unmatched.length} unmatched file(s) with no template row: {unmatched.join(', ')}</p>
      )}
      {images.length > 0 && <p className="text-xs text-slate-500">{images.length} image(s) found.</p>}
      <button type="button" disabled={!ready} onClick={start} className="rounded-lg bg-emerald-700 px-5 py-3 font-medium text-white disabled:opacity-50">Start</button>
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {order.length > 0 && (
        <div>
          <p role="status" className="text-sm font-medium">{done} of {order.length} bills finished</p>
          {wait > 0 && <p className="mt-1 rounded-lg bg-amber-50 p-2 text-sm text-amber-900">The free model is busy. Waiting {Math.ceil(wait / 1000)}s before trying again.</p>}
          <ul className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white text-sm">
            {order.map((id) => (
              <li key={id} className="flex justify-between px-3 py-2"><span>{id}</span><span className={status[id] === 'Done' ? 'text-emerald-700' : status[id]?.startsWith('Could') || status[id] === 'Answers failed' ? 'text-red-700' : 'text-slate-600'}>{status[id]}</span></li>
            ))}
          </ul>
        </div>
      )}
      {result && urls && (
        <div className="flex flex-wrap gap-3">
          <a href={urls.l1} download="level1.csv" className="rounded-lg border border-emerald-700 px-4 py-2 text-sm font-medium text-emerald-800">Download level1.csv</a>
          <a href={urls.l2} download="level2.csv" className="rounded-lg border border-emerald-700 px-4 py-2 text-sm font-medium text-emerald-800">Download level2.csv</a>
        </div>
      )}
    </div>
  );
}
