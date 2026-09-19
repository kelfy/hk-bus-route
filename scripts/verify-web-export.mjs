import { readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';

const root = new URL('../dist/', import.meta.url);
const required = [
  'index.html',
  '_headers',
  'metadata.json',
  'maplibre/LICENSE.txt',
  'maplibre/maplibre-gl-shared.mjs',
  'maplibre/maplibre-gl-worker.mjs',
];

async function filesUnder(directory, prefix = '') {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const relative = join(prefix, entry.name);
    if (entry.isDirectory()) files.push(...await filesUnder(new URL(`${relative}/`, root), relative));
    else files.push(relative);
  }
  return files;
}

for (const relative of required) {
  const info = await stat(new URL(relative, root));
  if (!info.isFile() || info.size === 0) throw new Error(`Missing or empty Web export file: ${relative}`);
}

const files = await filesUnder(root);
const index = await readFile(new URL('index.html', root), 'utf8');
const headers = await readFile(new URL('_headers', root), 'utf8');
const netlify = await readFile(new URL('../netlify.toml', root), 'utf8');

if (!index.includes('/_expo/static/js/web/')) throw new Error('Web entry bundle is not referenced by index.html');
if (!index.includes('/_expo/static/css/')) throw new Error('Web stylesheet is not referenced by index.html');
if (files.some(file => file.endsWith('.hbc'))) throw new Error('Native Hermes bundles were included in the Web-only export');
if (!netlify.includes('from = "/*"') || !netlify.includes('to = "/index.html"') || !netlify.includes('status = 200')) throw new Error('Netlify SPA deep-link fallback is missing');
if (!headers.includes('/_expo/static/*') || !headers.includes('immutable')) throw new Error('Hashed asset cache policy is missing');
if (!headers.includes('/index.html') || !headers.includes('no-cache')) throw new Error('HTML revalidation policy is missing');

let bytes = 0;
for (const file of files) bytes += (await stat(new URL(file, root))).size;
console.log(`Web export verified: ${files.length} files, ${(bytes / 1024 / 1024).toFixed(1)} MiB`);
