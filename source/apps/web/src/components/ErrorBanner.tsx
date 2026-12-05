import { useEffect, useState } from 'react';
import { describeError } from '../lib/errors';

export function ErrorBanner({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const { title, detail, retryAfterMs } = describeError(error);
  const [left, setLeft] = useState(Math.ceil((retryAfterMs ?? 0) / 1000));
  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);
  return (
    <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-900">
      <p className="font-semibold">{title}</p>
      <p className="mt-1 text-sm">{detail}</p>
      {left > 0 && <p className="mt-1 text-sm">Try again in {left}s</p>}
      <button
        type="button" onClick={onRetry} disabled={left > 0}
        className="mt-3 rounded-lg bg-red-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
      >Retry</button>
    </div>
  );
}
