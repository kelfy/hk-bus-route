# Static import implementation status

`importStaticSnapshot` accepts provider sources, a restart journal and a snapshot target. Live static endpoints are confined to KMB/CTB adapters and use the shared retry/cancellation transport. Unit tests inject captured data and perform no network calls.

- Run identity includes schema, fixture/live mode and the date that starts at 05:00 HKT. Same completed version skips downloads; incomplete runs reuse validated checkpoints.
- All route variants get individual route-stop requests. Citybus stops are deduplicated across both directions/routes and fetched once; each phase permits at most three concurrent tasks.
- A failed/cancelled phase waits for in-flight workers, stops scheduling further work and never promotes the partial snapshot. Completed tasks remain in the journal.
- Snapshot validation checks unique source identities, coordinates, every route/stop join, contiguous occurrence sequences, explicit empty API route sequences and both bus sources for production coverage. Repeated physical stops are permitted when occurrence sequences differ.
- SQLite promotion inserts versioned route/stop/route-stop tables and moves the active pointer inside one transaction. One SELECT reads a consistent active snapshot. Current/previous snapshots are retained; pin records are untouched. SQL and resumed JSON are validated.

Verified: actual SQLite promotion/rollback/retention and persistent journal; interrupted fixture import/resume; deduplicated CTB details; concurrency limit; mode separation; HKT cutoff; corrupt/mismatched/cancelled input. 198 tests, typecheck/lint pass.

**Still pending:** full live production capture/bundled bootstrap, app foreground importer scheduling, progress/retry UI, importer journal retention/migration strategy, native SQLite runtime/restart verification. Formal screens still use the explicitly labelled development catalogue until production data is wired. These tests do not establish full network coverage or release acceptance.
