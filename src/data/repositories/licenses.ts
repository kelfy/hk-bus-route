import { z } from 'zod';
import raw from '../../../assets/notices/direct-dependencies.json';
export const licenseInventorySchema = z.object({
  schemaVersion: z.literal(1), scope: z.literal('direct-npm-dependencies'), lockHash: z.string().regex(/^[a-f0-9]{64}$/),
  entries: z.array(z.object({ id: z.string().regex(/^[a-f0-9]{16}$/), name: z.string().min(1), version: z.string().min(1), license: z.string().min(1), source: z.string().url().startsWith('https://').optional(), notices: z.array(z.object({ file: z.string(), text: z.string().min(1) })).min(1) })),
}).refine(inventory => new Set(inventory.entries.map(entry => entry.id)).size === inventory.entries.length, 'Duplicate licence entry');
export const licenses = licenseInventorySchema.parse(raw);
