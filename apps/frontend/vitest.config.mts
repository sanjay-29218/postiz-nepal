import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    environment: 'node',
    include: [
      'src/**/*.test.{ts,tsx}',
      '../../libraries/helpers/src/**/*.test.{ts,tsx}',
      '../../libraries/react-shared-libraries/src/**/*.test.{ts,tsx}',
    ],
  },
});
