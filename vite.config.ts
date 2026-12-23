import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  resolve: { alias: { postprocessing: fileURLToPath(new URL('./src/world/postprocessing-stub.ts', import.meta.url)) } },
  build: { target: 'es2023', chunkSizeWarningLimit: 1500 },
  test: { environment: 'node', hookTimeout: 40000, testTimeout: 20000, include: ['tests/**/*.test.ts'] },
});
