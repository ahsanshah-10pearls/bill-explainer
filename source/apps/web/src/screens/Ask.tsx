import { useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { answerFreeform, STANDARD_QUESTIONS, type ExtendedBill, type Provider } from '@bill/core';
import { browserProvider } from '../lib/llmClient';
import { ErrorBanner } from '../components/ErrorBanner';

export interface Msg { q: string; a: string }

export function Ask({ bill, llm = browserProvider, messages, onMessages }: {
  bill: ExtendedBill; llm?: Provider;
  /** Optional lifted chat state, so the conversation outlives this component. */
  messages?: Msg[]; onMessages?: Dispatch<SetStateAction<Msg[]>>;
}) {
  const [ownMsgs, setOwnMsgs] = useState<Msg[]>([]);
  const msgs = messages ?? ownMsgs;
  const setMsgs = onMessages ?? setOwnMsgs;
  const [pending, setPending] = useState<string | null>(null);
  const [failed, setFailed] = useState<{ q: string; error: unknown } | null>(null);
  const [text, setText] = useState('');
  const history = useRef<Msg[]>([]);
  history.current = msgs;

  const send = async (q: string, fromInput = false) => {
    const question = q.trim();
    if (!question || pending) return;
    if (fromInput) setText('');
    setPending(question);
    setFailed(null);
    try {
      const a = await answerFreeform(bill, question, history.current, { llm });
      setMsgs((m) => [...m, { q: question, a }]);
    } catch (error) {
      setFailed({ q: question, error });
    } finally {
      setPending(null);
    }
  };

  return (
    <section aria-label="Ask about this bill">
      <h3 className="mb-2 font-semibold">Ask about this bill</h3>
      <div className="flex flex-wrap gap-2">
        {STANDARD_QUESTIONS.map((q) => (
          <button
            key={q.question_id} type="button" data-testid="chip" disabled={pending != null} onClick={() => send(q.question)}
            className="rounded-2xl border border-slate-300 bg-white px-3 py-1.5 text-left text-xs disabled:opacity-50 sm:text-sm"
          >{q.question}</button>
        ))}
      </div>
      <div className="mt-4 space-y-3" aria-live="polite">
        {msgs.map((m, i) => (
          <div key={i} className="space-y-1">
            <p className="ml-auto w-fit max-w-[90%] rounded-2xl bg-emerald-700 px-3 py-2 text-sm text-white">{m.q}</p>
            <p className="max-w-[95%] whitespace-pre-wrap rounded-2xl bg-slate-100 px-3 py-2 text-sm">{m.a}</p>
          </div>
        ))}
        {pending && (
          <div className="space-y-1">
            <p className="ml-auto w-fit max-w-[90%] rounded-2xl bg-emerald-700 px-3 py-2 text-sm text-white">{pending}</p>
            <p role="status" className="animate-pulse text-sm text-slate-500">Thinking…</p>
          </div>
        )}
      </div>
      {failed && <div className="mt-3"><ErrorBanner error={failed.error} onRetry={() => send(failed.q)} /></div>}
      <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); void send(text, true); }}>
        <input
          aria-label="Your question" value={text} onChange={(e) => setText(e.target.value)} disabled={pending != null} placeholder="Type your own question"
          className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
        />
        <button type="submit" disabled={pending != null || !text.trim()} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-50">Ask</button>
      </form>
    </section>
  );
}
