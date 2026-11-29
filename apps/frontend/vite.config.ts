import { defineConfig } from 'vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import viteReact from '@vitejs/plugin-react';

// Next.js inlined NEXT_PUBLIC_* at build time and gave the browser an empty
// process.env, keep both so client code reads the same values as before.
// Everything else (backend url, stripe, sentry dsn...) is read on the server
// at request time and handed to the browser by the root route.
const clientEnv = ['NEXT_PUBLIC_VERSION', 'NEXT_PUBLIC_APP_VERSION'].reduce(
  (all, key) => ({
    ...all,
    [`process.env.${key}`]:
      process.env[key] === undefined
        ? 'undefined'
        : JSON.stringify(process.env[key]),
  }),
  {} as Record<string, string>
);

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  server: {
    port: 4200,
    host: true,
  },
  preview: {
    port: 4200,
  },
  envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
  build: {
    sourcemap: 'hidden',
  },
  environments: {
    client: {
      define: {
        ...clientEnv,
        'process.env': '{}',
      },
    },
  },
  plugins: [
    tanstackStart({
      srcDirectory: 'src',
      serverFns: {
        // server functions here only read public configuration, they never
        // change anything
        disableCsrfMiddlewareWarning: true,
      },
    }),
    viteReact(),
  ],
});
