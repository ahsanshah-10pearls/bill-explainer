import { loadEnv, buildProvider, specsFromEnv, fetchTransport } from '../config.js';

loadEnv();
const specs = specsFromEnv(process.env);
for (const spec of specs) {
  const p = buildProvider(spec, process.env, fetchTransport);
  try {
    await p.generate({ system: 'Reply briefly.', parts: [{ text: 'Say "pong".' }], promptVersion: 'ping' });
    console.log(`ok ${p.name} ${p.model}`);
  } catch (e) {
    console.log(`fail ${p.name} ${p.model} ${e instanceof Error ? e.name : 'Error'}`);
  }
}
