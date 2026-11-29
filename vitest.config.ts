import { defineConfig } from 'vitest/config';
import tsconfigPaths from 'vite-tsconfig-paths';

// Unit tests for the backend, orchestrator and shared nest libraries.
// No decorator metadata is emitted, so services are built directly with
// mocked collaborators instead of through the Nest container.
export default defineConfig({
  plugins: [tsconfigPaths({ projects: ['./tsconfig.base.json'] })],
  test: {
    environment: 'node',
    include: [
      'apps/backend/src/**/*.spec.ts',
      'apps/orchestrator/src/**/*.spec.ts',
      'libraries/nestjs-libraries/src/**/*.spec.ts',
    ],
  },
});
