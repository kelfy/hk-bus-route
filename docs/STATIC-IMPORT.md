# Static catalogue capture and foreground refresh

Formal screens read the active validated catalogue. Live mode seeds `assets/data/bus-bootstrap.json`; fixture mode explicitly seeds the labelled development catalogue. These are separate databases. A development snapshot is never promoted as live production.

The bundled capture completed at 2026-09-18T15:15:32Z: 1,600 KMB/LWB variants plus 812 CTB direction variants, 9,325 unique source stop IDs and 53,569 route-stop occurrences. All 125 empty CTB direction sequences were returned empty by the source and are recorded explicitly. Coverage describes the source route lists at capture time, not a guarantee that discontinued, special or unsupported services run today. The adjacent manifest records 4,999 endpoint requests with capture/server timestamps and status.

To explicitly refresh the shipped bundle, run `npm run capture:production -- --capture-production`. This is a live network operation. The CLI uses the same adapters/importer, an exclusive process lock and a resumable SQLite journal in gitignored `work/static-capture/`. It validates the full snapshot before writing the bundle; interrupted runs can resume. Original fixture responses remain separate.

- Run identity includes schema, fixture/live mode and the date starting at 05:00 HKT. Same completed version skips downloads; incomplete runs reuse validated checkpoints.
- Every route variant gets its own route-stop request. CTB stop details are deduplicated and fetched once. Each phase permits at most three concurrent tasks.
- Failure/cancellation waits for in-flight workers, stops scheduling and never promotes partial data. Valid completed tasks stay in the journal.
- Validation checks source identities, coordinates, all joins, contiguous occurrence sequences, explicit empty sequences and both bus sources for production. Repeated physical stops remain separate occurrences.
- Native SQLite batches at most 200 rows per bridge call and promotes versioned tables and the active pointer in one transaction. Web preview uses IndexedDB because the catalogue exceeds common localStorage quotas. Current/previous snapshots are retained and user pins are untouched.
- Foreground/online checks read metadata first; current daily versions skip downloads. Background/offline cancels import. Failure leaves the active catalogue usable, with a five-minute retry cooldown and explicit Settings retry. A successful promotion swaps the screen/search/ETA index and invalidates current-mode ETA queries.
- Journals retain the successful run and prune older runs only after promotion. Failed runs retain checkpoints. Maintenance failure cannot turn an already committed catalogue into an import failure; later successful promotion retries cleanup. A future schema uses a different run identity/database upgrade; future record schemas are rejected rather than guessed.

Verified offline: full shipped capture provenance/coverage; complete actual SQLite seed/reload; transactional rollback/retention; persistent journal/resume/pruning; concurrency limit; mode separation; HKT cutoff; foreground scheduling/cooldown/cancellation; invalid input. Web verified: complete-catalogue cold seed, Home ETA cards, search for KMB 2, its 18-stop interactive map and selected-stop live estimates (provider returned two). iOS/Android/Web JavaScript exports pass.

Still pending: native SQLite bridge/app restart, native import cancellation/relaunch, device startup-time measurement and release migration/upgrade acceptance. Daily refresh remains best effort while foreground; it makes no background-completion promise.
