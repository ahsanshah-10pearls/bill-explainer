export type Part = { text: string } | { image: Uint8Array; mime: string };
export interface ToolDef {
  name: string;
  description: string;
  /** JSON-schema object describing the arguments. */
  parameters: Record<string, unknown>;
}
export interface ToolCall {
  id: string;
  name: string;
  args: unknown;
  /** Opaque Gemini thought signature; must be echoed back with the call. */
  thoughtSignature?: string;
}
export interface ToolResult { id: string; name: string; result: unknown }
export type Turn =
  | { role: 'user'; parts: Part[] }
  | { role: 'assistant'; text?: string; toolCalls?: ToolCall[] }
  | { role: 'tool'; results: ToolResult[] };
export interface LlmRequest {
  system: string;
  /** Earlier turns; `parts` stays the newest user turn. */
  history?: Turn[];
  parts: Part[];
  json?: boolean;
  tools?: ToolDef[];
  promptVersion: string;
}
export interface LlmResponse {
  text: string;
  toolCalls?: ToolCall[];
  model: string;
  usage?: { in: number; out: number };
}
export interface Transport {
  fetch(url: string, init: RequestInit): Promise<Response>;
}
export interface Provider {
  name: string;
  model: string;
  generate(req: LlmRequest): Promise<LlmResponse>;
  /** Cached providers only: drop the cache entry for this request. */
  invalidate?(req: LlmRequest): Promise<void>;
}
export interface CacheStore {
  get(k: string): Promise<LlmResponse | undefined>;
  set(k: string, v: LlmResponse): Promise<void>;
  delete?(k: string): Promise<void>;
}
export interface LogEntry {
  ts: string;
  promptVersion: string;
  provider: string;
  model: string;
  ms: number;
  usage?: { in: number; out: number };
  ok: boolean;
  error?: string;
}
