import { useCallback, useEffect, useRef, useState } from 'react';
import { extractBill, type ExtendedBill, type ImagePrep, type Provider } from '@bill/core';
import { browserPrep } from './lib/browserPrep';
import { browserProvider } from './lib/llmClient';
import { Upload } from './screens/Upload';
import { Batch } from './screens/Batch';
import { BillView } from './screens/BillView';
import { ErrorBanner } from './components/ErrorBanner';

type State =
  | { s: 'idle' }
  | { s: 'loading'; file: File; url: string }
  | { s: 'error'; file: File; url: string; error: unknown }
  | { s: 'done'; url: string; bill: ExtendedBill; warnings: string[] };

export function App({ llm = browserProvider, prep = browserPrep }: { llm?: Provider; prep?: ImagePrep } = {}) {
  const [st, setSt] = useState<State>({ s: 'idle' });
  const [batch, setBatch] = useState(false);
  // App owns the bill image's object URL: created once per uploaded bill, revoked only when a new
  // bill replaces it (or the app unmounts), so the Compare screen and "Back to your bill" keep a live URL.
  const imageUrl = useRef<string | null>(null);
  useEffect(() => () => { if (imageUrl.current) URL.revokeObjectURL(imageUrl.current); }, []);

  const run = useCallback(async (file: File, url: string) => {
    setSt({ s: 'loading', file, url });
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const r = await extractBill({ bytes, mime: file.type || 'image/jpeg' }, { llm, prep });
      setSt({ s: 'done', url, bill: r.bill, warnings: r.warnings });
    } catch (error) {
      setSt({ s: 'error', file, url, error });
    }
  }, [llm, prep]);

  const onFile = (f: File) => {
    if (imageUrl.current) URL.revokeObjectURL(imageUrl.current);
    imageUrl.current = URL.createObjectURL(f);
    return run(f, imageUrl.current);
  };
  const onSample = async (id: string) => {
    const blob = await (await fetch(`/samples/${id}`)).blob();
    onFile(new File([blob], id, { type: blob.type || 'image/png' }));
  };
  const reset = () => setSt({ s: 'idle' });

  if (batch) return <Batch onBack={() => setBatch(false)} />;
  if (st.s === 'idle') return <Upload onFile={onFile} onSample={onSample} onBatch={() => setBatch(true)} />;
  if (st.s === 'done') return <BillView bill={st.bill} warnings={st.warnings} imageUrl={st.url} onReset={reset} llm={llm} prep={prep} />;
  return (
    <div className="mx-auto max-w-xl space-y-4 p-4">
      <img src={st.url} alt="Your bill" className="max-h-80 w-full rounded-xl border object-contain" />
      {st.s === 'loading'
        ? <p role="status" className="animate-pulse text-center font-medium">Reading your bill…</p>
        : <ErrorBanner error={st.error} onRetry={() => run(st.file, st.url)} />}
      {st.s === 'error' && <button type="button" onClick={reset} className="text-sm underline">Choose a different photo</button>}
    </div>
  );
}
