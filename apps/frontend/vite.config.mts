import { builtinModules } from 'node:module';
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

// Loaded by Node on the server: its built-in modules (polyfills like the util
// package are installed for the browser and must not replace them), and
// packages reading native or data files next to their code
const ssrExternal = [
  ...builtinModules,
  ...builtinModules.map((name) => `node:${name}`),
  'isomorphic-dompurify',
  'i18n-iso-countries',
  '@prisma/client',
];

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
  ssr: {
    // Bundle the dependencies for the server like Next.js did, many of them
    // are CommonJS packages Node can't import the way the browser bundle does
    noExternal: true,
    external: ssrExternal,
  },
  envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
  build: {
    sourcemap: 'hidden',
  },
  environments: {
    ssr: {
      optimizeDeps: {
        noDiscovery: false,
        exclude: ssrExternal,
      },
    },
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
      importProtection: {
        // files named *.client.* in this codebase are the ones Next.js marked
        // "use client", they render on the server too
        server: { files: [] },
      },
      serverFns: {
        // server functions here only read public configuration, they never
        // change anything
        disableCsrfMiddlewareWarning: true,
      },
    }),
    viteReact(),
  ],
});
