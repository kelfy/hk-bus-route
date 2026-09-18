import { readFileSync, readdirSync, statSync, mkdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, relative } from 'node:path';
import { z } from 'zod';
const root = z.object({ dependencies: z.record(z.string(), z.string()) }).parse(JSON.parse(readFileSync('package.json', 'utf8')));
const lockText = readFileSync('package-lock.json', 'utf8');
const lock = z.object({ packages: z.record(z.string(), z.object({ version: z.string().optional(), license: z.string().optional() })) }).parse(JSON.parse(lockText));
const metadata = z.object({ name: z.string(), version: z.string(), license: z.string(), repository: z.union([z.string(), z.object({ url: z.string() })]).optional() });
const upstream = z.array(z.object({ name: z.string(), version: z.string(), file: z.string(), sha256: z.string(), url: z.string().url() })).parse(JSON.parse(readFileSync('assets/notices/upstream/capture-index.json', 'utf8')));
const entries = Object.keys(root.dependencies).sort().map(name => {
  const directory = join('node_modules', name); const pkg = metadata.parse(JSON.parse(readFileSync(join(directory, 'package.json'), 'utf8')));
  const locked = lock.packages[directory]; if (locked?.version !== pkg.version || locked.license !== pkg.license) throw new Error(`Installed dependency mismatch: ${name}`);
  const notices = readdirSync(directory).filter(file => /^(licen[cs]e|copying|notice)/i.test(file) && statSync(join(directory, file)).isFile()).sort().map(file => ({ file, text: readFileSync(join(directory, file), 'utf8') }));
  // Expo packages declare the same monorepo MIT licence; preserve the installed monorepo text.
  const repository = typeof pkg.repository === 'string' ? pkg.repository : pkg.repository?.url;
  if (!notices.length && repository === 'https://github.com/expo/expo.git' && pkg.license === 'MIT') notices.push({ file: 'Expo monorepo LICENSE (installed expo/LICENSE)', text: readFileSync('node_modules/expo/LICENSE', 'utf8') });
  if (!notices.length) { const captured = upstream.find(entry => entry.name === name && entry.version === pkg.version); if (captured) { const text = readFileSync(captured.file, 'utf8'); if (createHash('sha256').update(text).digest('hex') !== captured.sha256) throw new Error(`Upstream notice changed: ${name}`); notices.push({ file: `Upstream LICENSE (${captured.url})`, text }); } }
  if (!notices.length) throw new Error(`No bundled licence text: ${name}`);
  // Preserve vendored licence notices shipped by the direct package as well.
  const collect = (folder, depth) => { if (depth > 6) return; for (const entry of readdirSync(folder, { withFileTypes: true })) { if (entry.name === 'node_modules') continue; const path = join(folder, entry.name); if (entry.isDirectory()) collect(path, depth + 1); else if (/^(licen[cs]e|copying|notice)/i.test(entry.name)) notices.push({ file: relative(directory, path), text: readFileSync(path, 'utf8') }); } };
  for (const child of readdirSync(directory, { withFileTypes: true }).filter(child => child.isDirectory() && child.name !== 'node_modules')) collect(join(directory, child.name), 1);
  const source = repository?.replace(/^git\+/, '').replace(/^git:\/\//, 'https://').replace(/\.git$/, '');
  if (source && !source.startsWith('https://')) throw new Error(`Unsupported source link: ${name}`);
  return { id: createHash('sha256').update(`${name}@${pkg.version}`).digest('hex').slice(0, 16), name, version: pkg.version, license: pkg.license, ...(source ? { source } : {}), notices };
});
mkdirSync('assets/notices', { recursive: true });
writeFileSync('assets/notices/direct-dependencies.json', JSON.stringify({ schemaVersion: 1, scope: 'direct-npm-dependencies', lockHash: createHash('sha256').update(lockText).digest('hex'), entries }, null, 2) + '\n');
console.log(`Preserved licence text for ${entries.length} direct dependencies, including ${entries.reduce((total, entry) => total + entry.notices.length, 0)} notices.`);
