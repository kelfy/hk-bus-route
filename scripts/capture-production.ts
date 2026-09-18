import { DatabaseSync } from 'node:sqlite';
import { openSync, closeSync, existsSync, readFileSync, writeFileSync, rmSync, mkdirSync, renameSync } from 'node:fs';
import { z } from 'zod';
import { staticVersion } from '../src/domain/staticVersion';
import { SqlStaticSnapshot, staticSnapshotSchema } from '../src/data/cache/staticSnapshot';
import { SqlImportJournal, importStaticSnapshot } from '../src/data/repositories/staticImporter';
import { createLiveStaticSource } from '../src/data/repositories/liveStaticSource';
import type { SqlConnection } from '../src/data/cache/pinRepository';
const lockPath = 'work/static-capture/capture.lock';
if (existsSync(lockPath)) {
  const raw: unknown = JSON.parse(readFileSync(lockPath, 'utf8')); const lock = z.object({ pid: z.number().int().positive() }).parse(raw);
  let running = true; try { process.kill(lock.pid, 0); } catch (error) { if (error instanceof Error && 'code' in error && error.code === 'ESRCH') running = false; else throw error; }
  if (running) throw new Error('Another production capture is running'); rmSync(lockPath);
}
const lock = openSync(lockPath, 'wx'); writeFileSync(lock, JSON.stringify({ pid: process.pid }));
const db = new DatabaseSync('work/static-capture/production.sqlite'); const controller = new AbortController();
const stop = () => { console.log('Cancelling; completed journal tasks can resume.'); controller.abort(); };
process.once('SIGINT', stop); process.once('SIGTERM', stop);
const sql: SqlConnection = {
  async execAsync(statement) { db.exec(statement); }, async runAsync(statement, ...params) { return db.prepare(statement).run(...params); }, async getAllAsync(statement, ...params) { return db.prepare(statement).all(...params); },
  async withTransactionAsync(task) { db.exec('BEGIN'); try { await task(); db.exec('COMMIT'); } catch (error) { db.exec('ROLLBACK'); throw error; } },
};
const now = new Date(); const runId = `v1:live:${staticVersion(now)}`;
try {
  db.exec('CREATE TABLE IF NOT EXISTS capture_provenance (run_id TEXT NOT NULL, url TEXT NOT NULL, captured_at TEXT NOT NULL, generated_at TEXT, status INTEGER NOT NULL, PRIMARY KEY(run_id,url))');
  const fetcher: typeof fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const response = await fetch(input, init); let generatedAt: string | null = null;
    if (response.ok) { try { const raw: unknown = await response.clone().json(); const parsed = z.object({ generated_timestamp: z.string() }).safeParse(raw); if (parsed.success) generatedAt = parsed.data.generated_timestamp; } catch { /* The adapter, not provenance logging, owns malformed JSON/schema errors. */ } }
    db.prepare('INSERT INTO capture_provenance VALUES (?, ?, ?, ?, ?) ON CONFLICT(run_id,url) DO UPDATE SET captured_at=excluded.captured_at, generated_at=excluded.generated_at, status=excluded.status').run(runId, url, new Date().toISOString(), generatedAt, response.status);
    return response;
  };
  const target = new SqlStaticSnapshot(sql); await target.initialise(); const journal = new SqlImportJournal(sql); let lastReport = 0;
  const snapshot = await importStaticSnapshot(createLiveStaticSource({ fetcher }), journal, target, { now, mode: 'live', signal: controller.signal, progress(phase, completed, total) { if (Date.now() - lastReport > 10_000 || completed === total) { console.log(`${phase}: ${completed}/${total}`); lastReport = Date.now(); } } });
  const valid = staticSnapshotSchema.parse(snapshot); const sourceRows = z.array(z.object({ url: z.string().url(), captured_at: z.string(), generated_at: z.string().nullable(), status: z.number().int() })).parse(db.prepare('SELECT url, captured_at, generated_at, status FROM capture_provenance WHERE run_id=? ORDER BY url').all(runId));
  const manifest = { schemaVersion: 1, version: valid.metadata.version, completedAt: new Date().toISOString(), counts: { routes: valid.routes.length, stops: valid.stops.length, routeStops: valid.routeStops.length, emptyRoutes: valid.metadata.emptyRouteIds.length }, requests: sourceRows };
  mkdirSync('assets/data', { recursive: true }); writeFileSync('assets/data/bus-bootstrap.json.tmp', JSON.stringify(valid)); renameSync('assets/data/bus-bootstrap.json.tmp', 'assets/data/bus-bootstrap.json');
  writeFileSync('assets/data/bus-bootstrap.manifest.json.tmp', JSON.stringify(manifest, null, 2)); renameSync('assets/data/bus-bootstrap.manifest.json.tmp', 'assets/data/bus-bootstrap.manifest.json');
  console.log(`Captured ${manifest.counts.routes} route variants, ${manifest.counts.stops} stops, ${manifest.counts.routeStops} occurrences; ${manifest.counts.emptyRoutes} explicitly empty sequences.`);
} finally { process.removeListener('SIGINT', stop); process.removeListener('SIGTERM', stop); db.close(); closeSync(lock); rmSync(lockPath); }
