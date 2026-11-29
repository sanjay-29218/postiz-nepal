import { serve } from 'srvx';
import { staticMiddleware } from 'srvx/static';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const clientDir = resolve(__dirname, '..', 'dist', 'client');
const { default: server } = await import(
  resolve(__dirname, '..', 'dist', 'server', 'server.mjs')
);

// fingerprinted build output can be cached forever, the rest of public/ can't
const assets = staticMiddleware({
  dir: clientDir,
  maxAge: 31536000,
  immutable: true,
});
const files = staticMiddleware({ dir: clientDir });

// Always 4200 like `next start -p 4200`, PORT belongs to the backend (same .env)
serve({
  port: 4200,
  middleware: [
    (request, next) =>
      new URL(request.url).pathname.startsWith('/assets/')
        ? assets(request, next)
        : files(request, next),
  ],
  fetch: server.fetch,
});
