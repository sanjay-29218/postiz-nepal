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

serve({
  port: process.env.PORT || 4200,
  hostname: process.env.HOST || '0.0.0.0',
  middleware: [
    (request, next) =>
      new URL(request.url).pathname.startsWith('/assets/')
        ? assets(request, next)
        : files(request, next),
  ],
  fetch: server.fetch,
});
