import { loadEnv, type Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { fileURLToPath } from 'node:url';

// The proxy is loaded through Vite's own module graph (core is TS source with .js specifiers).
const MAX_RAW_BYTES = 6 * 1024 * 1024;
const sourceDir = fileURLToPath(new URL('../..', import.meta.url));

/** Dev-only middleware: POST /api/llm. Keys come from source/.env on the server, never the client. */
function llmProxy(): Plugin {
  return {
    name: 'llm-proxy',
    configureServer(server) {
      const env = loadEnv(server.config.mode, sourceDir, '');
      server.middlewares.use('/api/llm', (req, res) => {
        const send = (status: number, body: unknown) => {
          res.statusCode = status;
          res.setHeader('content-type', 'application/json');
          res.end(JSON.stringify(body));
        };
        if (req.method !== 'POST') return send(405, { error: 'BadRequest', message: 'POST only' });
        const chunks: Buffer[] = [];
        let size = 0;
        let tooBig = false;
        req.on('data', (c: Buffer) => {
          size += c.length;
          if (size > MAX_RAW_BYTES) tooBig = true;
          else chunks.push(c);
        });
        req.on('end', async () => {
          if (tooBig) return send(413, { error: 'PayloadTooLarge', message: 'Image is too large.' });
          let body: unknown;
          try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); }
          catch { return send(400, { error: 'BadRequest', message: 'Invalid JSON' }); }
          const { handleLlmRequest } = await server.ssrLoadModule('/server/llmProxy.ts');
          const r = await handleLlmRequest({ body, ip: req.socket.remoteAddress ?? '' }, env);
          send(r.status, r.body);
        });
      });
    },
  };
}

export default defineConfig({
  plugins: [
    react(), tailwindcss(), llmProxy(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon-192.png', 'icon-512.png'],
      manifest: {
        name: 'Bill Decoder',
        short_name: 'Bill Decoder',
        description: 'Understand your electricity bill in plain language.',
        theme_color: '#047857',
        background_color: '#f8fafc',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Offline app shell only; the LLM proxy is never cached or served from a fallback.
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
        globPatterns: ['**/*.{js,css,html,png,svg}'],
        globIgnores: ['samples/**'],
        runtimeCaching: [],
      },
    }),
  ],
  // Core imports the Node builds of the csv libraries (they need Buffer); the browser builds are self-contained.
  resolve: {
    alias: [
      { find: /^csv-parse\/sync$/, replacement: 'csv-parse/browser/esm/sync' },
      { find: /^csv-stringify\/sync$/, replacement: 'csv-stringify/browser/esm/sync' },
    ],
  },
  test: { include: ['test/**/*.test.{ts,tsx}'] },
});
