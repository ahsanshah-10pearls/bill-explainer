import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleLlmRequest, MAX_BODY_BYTES } from '../server/llmProxy';

/** Vercel Node function: POST /api/llm. Keys come from the project's environment variables. */
export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const send = (status: number, body: unknown) => {
    res.statusCode = status;
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify(body));
  };
  if (req.method !== 'POST') return send(405, { error: 'BadRequest', message: 'POST only' });

  const chunks: Buffer[] = [];
  let size = 0;
  try {
    for await (const c of req as AsyncIterable<Buffer>) {
      size += c.length;
      if (size > MAX_BODY_BYTES) return send(413, { error: 'PayloadTooLarge', message: 'The image is too large. Try a smaller photo.' });
      chunks.push(c);
    }
  } catch {
    return send(400, { error: 'BadRequest', message: 'Could not read the request.' });
  }
  let body: unknown;
  try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { return send(400, { error: 'BadRequest', message: 'Invalid JSON' }); }

  const fwd = req.headers['x-forwarded-for'];
  const ip = (Array.isArray(fwd) ? fwd[0] : fwd)?.split(',')[0]?.trim() || req.socket?.remoteAddress || 'unknown';
  const r = await handleLlmRequest({ body: body as never, ip }, process.env);
  send(r.status, r.body);
}
