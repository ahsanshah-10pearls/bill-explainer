import { useRef, useState, type DragEvent } from 'react';

export const SAMPLES = [
  { id: 'KESC_0004.png', name: 'KE sample 1' },
  { id: 'KESC_0008.png', name: 'KE sample 2' },
  { id: 'LESCO_0005.png', name: 'LESCO sample 1' },
  { id: 'LESCO_0006.png', name: 'LESCO sample 2' },
  { id: 'IESCO_0004.jpg', name: 'IESCO sample' },
];
export const NOT_IMAGE = "This file isn't an image. Upload a PNG or JPG photo of your bill.";

export function Upload({ onFile, onSample, onBatch }: { onFile: (f: File) => void; onSample: (id: string) => void; onBatch?: () => void }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const take = (f: File | undefined) => {
    if (!f) return;
    // Empty type: some browsers omit it for HEIC; let the decoder decide.
    if (f.type && !f.type.startsWith('image/')) return setMsg(NOT_IMAGE);
    if (!f.type && !/\.(png|jpe?g|webp|heic|heif)$/i.test(f.name)) return setMsg(NOT_IMAGE);
    setMsg(null);
    onFile(f);
  };
  const drop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    take(e.dataTransfer.files[0]);
  };

  return (
    <div className="mx-auto max-w-xl p-4">
      <h1 className="mt-6 text-2xl font-bold">Bill Decoder</h1>
      <p className="mt-1 text-slate-600">Upload a photo of your electricity bill and see where every rupee goes.</p>
      <div
        onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}
        className={`mt-5 rounded-2xl border-2 border-dashed p-8 text-center ${over ? 'border-emerald-500 bg-emerald-50' : 'border-slate-300 bg-white'}`}
      >
        <p className="mb-3 text-sm text-slate-500">Drag a bill here, or</p>
        <button type="button" onClick={() => input.current?.click()} className="rounded-lg bg-emerald-700 px-5 py-3 font-medium text-white">
          Choose or take a photo
        </button>
        <input
          ref={input} type="file" accept="image/*" capture="environment" className="hidden"
          onChange={(e) => { take(e.target.files?.[0]); e.target.value = ''; }}
        />
      </div>
      {msg && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-800">{msg}</p>}
      <p className="mt-6 text-sm font-medium">Or try a sample bill</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {SAMPLES.map((s) => (
          <button key={s.id} type="button" onClick={() => onSample(s.id)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
            {s.name}
          </button>
        ))}
      </div>
      {onBatch && (
        <button type="button" onClick={onBatch} className="mt-8 text-sm font-medium text-emerald-700 underline">
          Have a folder of bills? Use batch mode
        </button>
      )}
    </div>
  );
}
