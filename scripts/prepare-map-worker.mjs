import { mkdir, copyFile } from 'node:fs/promises';
const output = new URL('../public/maplibre/', import.meta.url);
await mkdir(output, { recursive: true });
for (const name of ['maplibre-gl-worker.mjs', 'maplibre-gl-shared.mjs']) {
  await copyFile(new URL(`../node_modules/maplibre-gl/dist/${name}`, import.meta.url), new URL(name, output));
}
await copyFile(new URL('../node_modules/maplibre-gl/LICENSE.txt', import.meta.url), new URL('LICENSE.txt', output));
