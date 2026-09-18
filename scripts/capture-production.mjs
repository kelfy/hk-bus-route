import { build } from 'esbuild';
import { mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
if (!process.argv.includes('--capture-production')) {
  throw new Error('Live capture is explicit: npm run capture:production -- --capture-production');
}
await mkdir('work/static-capture', { recursive: true });
const outfile = resolve('work/static-capture/capture.mjs');
await build({ entryPoints: ['scripts/capture-production.ts'], outfile, bundle: true, platform: 'node', format: 'esm', target: 'node22', packages: 'external' });
await import(pathToFileURL(outfile).href);
