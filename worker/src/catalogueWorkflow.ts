import { staticSnapshotSchema, type StaticSnapshot } from '../../src/data/cache/staticSnapshot';
import { importStaticSnapshot, type ImportJournal, type ImportProgress, type StaticSource } from '../../src/data/repositories/staticImporter';
import { staticVersion } from '../../src/domain/staticVersion';
import { parseManifest, type CatalogueManifest } from './catalogue';
import { publishCatalogue, type WritableCatalogueBucket } from './cataloguePublication';

export interface CatalogueWorkflowOptions {
  bucket: WritableCatalogueBucket;
  source: StaticSource;
  journal: ImportJournal;
  now: Date;
  signal?: AbortSignal;
  progress?: (progress: ImportProgress) => void;
}
export type CatalogueWorkflowResult = { status: 'unchanged' | 'published'; manifest: CatalogueManifest };

async function currentManifest(bucket: WritableCatalogueBucket): Promise<CatalogueManifest | null> {
  const object = await bucket.get('catalogue/manifest.json'); if (!object) return null;
  const parsed = parseManifest(await object.text()); if (!parsed) throw new Error('Active catalogue manifest is invalid'); return parsed;
}

/** Runtime-neutral workflow core. Cloudflare Workflow steps supply the journal and invoke this function. */
export async function runCatalogueWorkflow(options: CatalogueWorkflowOptions): Promise<CatalogueWorkflowResult> {
  const expectedVersion = `v1:live:${staticVersion(options.now)}:mtrbus2`;
  const current = await currentManifest(options.bucket); if (current?.version === expectedVersion) return { status: 'unchanged', manifest: current };
  if (!options.source.mtrBusCatalogue) throw new Error('MTR bus catalogue source is required');
  let candidate: StaticSnapshot | undefined;
  const target = { load: async () => null, replace: async (snapshot: StaticSnapshot) => { candidate = staticSnapshotSchema.parse(snapshot); } };
  const snapshot = await importStaticSnapshot(options.source, options.journal, target, { now: options.now, mode: 'live', signal: options.signal, progress: (phase, completed, total) => options.progress?.({ phase, completed, total }) });
  if (!candidate || candidate.metadata.version !== expectedVersion || snapshot.metadata.version !== expectedVersion) throw new Error('Workflow candidate identity mismatch');
  const manifest = await publishCatalogue(options.bucket, candidate, value => staticSnapshotSchema.parse(value));
  return { status: 'published', manifest };
}
