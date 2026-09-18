import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { z } from 'zod';
import { licenses } from './licenses';
const root = new URL('../../../', import.meta.url);
it('keeps shipped notices aligned with the current direct dependencies and exact MapLibre licence text', () => {
  const pkg = z.object({ dependencies: z.record(z.string(), z.string()) }).parse(JSON.parse(readFileSync(new URL('package.json', root), 'utf8')));
  const lock = readFileSync(new URL('package-lock.json', root));
  expect(licenses.lockHash).toBe(createHash('sha256').update(lock).digest('hex'));
  expect(licenses.entries.map(entry => entry.name).sort()).toEqual(Object.keys(pkg.dependencies).sort());
  const map = licenses.entries.find(entry => entry.name === 'maplibre-gl')!;
  expect(map.license).toBe('BSD-3-Clause'); expect(map.notices.find(notice => notice.file === 'LICENSE.txt')?.text).toBe(readFileSync(new URL('node_modules/maplibre-gl/LICENSE.txt', root), 'utf8'));
  expect(licenses.entries.find(entry => entry.name === '@expo/ui')?.notices.some(notice => notice.file.includes('segmented-control'))).toBe(true);
});
