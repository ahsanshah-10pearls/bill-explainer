export type Part = { text: string } | { image: Uint8Array; mime: string };
export interface ToolDef {
  name: string;
  description: string;
  /** JSON-schema object describing the arguments. */
  parameters: Record<string, unknown>;
}
export interface LlmRequest {
  system: string;
  parts: Part[];
  json?: boolean;
  tools?: ToolDef[];
  promptVersion: string;
}
export interface LlmResponse {
  text: string;
  toolCalls?: { name: string; args: unknown }[];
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
}
export interface CacheStore {
  get(k: string): Promise<LlmResponse | undefined>;
  set(k: string, v: LlmResponse): Promise<void>;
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
