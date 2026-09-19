import { defineConfig } from 'vitest/config';

export default defineConfig({ root: 'worker', test: { include: ['src/**/*.test.ts'] } });
