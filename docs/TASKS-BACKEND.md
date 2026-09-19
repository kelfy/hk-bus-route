# TASKS — Shared Cloudflare backend

This file is the implementation gate required by `SPEC.md` §7. The mobile app continues to use
direct providers until the deployed Worker has passed the integration and rollback checks below.
Creating Cloudflare resources, accepting service terms, choosing a production hostname and enabling
proxy mode remain owner actions. Local code and offline tests do not require an account.

## Goals and non-goals

The backend makes one shared static import after 05:00 HKT, serves immutable validated snapshots,
and reduces duplicate ETA calls with a short bounded cache. It does not identify users, store pins,
store searches, collect analytics or become an authority for predicted times. Provider timestamps
and partial failures pass through unchanged.

The first release does not implement journey planning, user accounts, push notifications, payments,
Live Activities or a silent fallback from Worker mode to direct provider mode.

## Public HTTP contract — version 1

Every JSON response uses UTF-8 and `Content-Type: application/json; charset=utf-8`. Unknown paths and
methods return a small JSON error with no reflected input. CORS is restricted by the deployment
configuration; health and immutable snapshot downloads may be public. Responses must not set cookies.

### `GET /v1/health`

Returns HTTP 200 when the request handler and snapshot binding are reachable:

```json
{
  "status": "ok",
  "schemaVersion": 1,
  "revision": "deployment version binding",
  "catalogue": {
    "version": "v1:live:2026-09-19:mtrbus2",
    "capturedAt": "2026-09-19T05:12:34+08:00"
  }
}
```

`catalogue` is `null` before the first successful import. Health never downloads provider data.

### `GET /v1/catalogue/manifest`

Returns the active immutable snapshot descriptor:

```json
{
  "schemaVersion": 1,
  "version": "v1:live:2026-09-19:mtrbus2",
  "capturedAt": "2026-09-19T05:12:34+08:00",
  "mtrBusCapturedAt": "2026-09-19T05:11:02+08:00",
  "path": "/v1/catalogue/snapshots/v1%3Alive%3A2026-09-19%3Amtrbus2.json",
  "sha256": "lowercase hexadecimal SHA-256 of the exact response bytes",
  "bytes": 6123456
}
```

The response has an ETag and honours `If-None-Match`. The manifest is promoted only after its snapshot
has been written and read back successfully. A failed import leaves the previous manifest unchanged.

### `GET /v1/catalogue/snapshots/{encoded-version}.json`

Returns the exact `StaticSnapshot` JSON defined by `src/data/cache/staticSnapshot.ts`. The version in
the URL, manifest and payload must match. Responses are immutable and carry `ETag`,
`Cache-Control: public, max-age=31536000, immutable`, `Content-Length` and a SHA-256 digest. The app
checks size, digest and the full Zod schema before atomically replacing SQLite. Only the active and
one prior snapshot must be retained; deletion happens after manifest promotion and is retryable.

### `GET /v1/eta/{operator}/{encoded-stop-id}`

`operator` is one of `KMB`, `CTB`, `MTRBUS`, `MTR`, `LRT` or `GMB`. The response is the canonical
repository result:

```json
{
  "schemaVersion": 1,
  "operator": "CTB",
  "stopId": "001027",
  "observedAt": "2026-09-19T13:37:00+08:00",
  "etas": [],
  "services": [],
  "failures": [
    { "routeId": "ctb:1:I", "stopSequence": 18, "code": "UPSTREAM_TIMEOUT" }
  ]
}
```

The Worker reads the active static index for occurrence fan-out. Citybus calls remain bounded to
three concurrent requests and retain successful route groups when another group fails. Failure codes
are an allow-list and never include upstream bodies or stack traces. `observedAt` is informational;
each ETA retains its original `dataTimestamp`/`observedAt` and expiry still follows `SPEC.md` §4.
The initial bus snapshot enables `KMB`, `CTB` and `MTRBUS`; the reserved rail/LRT/GMB values fail
closed until those sources have a validated static index in a later phase.

ETA responses use an edge cache no longer than ten seconds and `stale-if-error=120`. The app still
polls no faster than every 30 seconds. Cache keys contain only public operator/stop identifiers.

## Static import workflow

1. A schedule starts after 05:00 HKT (Cron expressions are UTC) and derives the HKT service day.
2. If the active manifest already names that version, finish without provider requests.
3. Fetch KMB/LWB routes and stops, every route sequence, CTB routes/sequences/deduplicated stops, and
   both official MTR bus CSVs. Use the same parsers and identity rules as the app.
4. Persist provider/page checkpoints so retries resume. Concurrency is at most three per provider.
5. Build and validate the complete `StaticSnapshot`; an empty required provider or incomplete join is
   a failed run. Never merge partial data into the active snapshot.
6. Serialize once, compute SHA-256/size, write an immutable R2 object and read it back.
7. Write the manifest pointer last. Retain the prior snapshot until the next successful promotion.

Use a Workflow for the long-running resumable import and R2 for snapshot bodies. A scheduled Worker
starts or resumes the daily Workflow. A normal request handler never performs a full import. Manual
retry is an authenticated operator action and is not exposed by the public API.

## Privacy, security and operations

- No accounts, cookies, analytics, IP storage, device identifiers, pin lists or search terms.
- Application logs contain only `{ op, status, latencyMs }`; never log URL paths, stop IDs, query
  strings, request headers, upstream bodies or stack traces. Review platform-level request logging
  separately before production.
- Validate path length/characters before upstream calls. All provider URLs come from fixed adapter
  templates; user input never selects a host, method or arbitrary URL.
- Bound response bytes, provider timeouts, retries, concurrency and total workflow work. Unknown 4xx
  and invalid schemas do not retry. Secrets live only in bindings/secrets, never source or logs.
- Public snapshot writes are impossible through HTTP. Deployment bindings grant only the capabilities
  needed by each environment. Production and preview use separate buckets and hostnames.

## Work items

### B0.1 — Contract and task gate

This document. Review the payload examples, privacy boundary and direct-to-proxy cutover rule.

### B0.2 — Worker request shell

**Implemented locally 2026-09-19:** strict Worker request shell, generated runtime/binding types,
health, configured CORS, security headers, generic errors and redacted operational logs. Wrangler
runtime and offline unit tests pass; no Cloudflare resources are created or deployed.

Create a strict TypeScript Worker with `/v1/health`, JSON errors, security headers, configured CORS,
request IDs generated inside the Worker and operational log redaction. Unit tests run locally with no
Cloudflare account and no network.

### B0.3 — Immutable snapshot reads

**Implemented locally 2026-09-19:** validated manifest reads, health metadata, conditional ETags,
immutable snapshot streaming and required version/SHA-256 object metadata using a structural R2
binding. Corrupt/missing/arbitrary objects fail closed in offline tests. The deployment binding and
real R2 integration remain B0.7 owner work.

Implement R2 manifest/snapshot reads, conditional ETag responses, byte/digest metadata and missing or
corrupt object behaviour. Tests use an in-memory binding and assert there is no partial promotion.

### B0.4 — Static import workflow

**Workflow core implemented locally 2026-09-19:** the runtime-neutral importer now composes with
immutable snapshot serialization, SHA-256/size metadata, storage read-back, full schema revalidation
and manifest-last promotion. It derives the 05:00 HKT service day, resumes provider checkpoints and
performs zero upstream work when the active manifest already names that day. Offline tests prove
interrupted runs resume and failed imports/corrupt read-back leave the prior pointer untouched.
Cloudflare Workflow step bindings, Cron invocation and deployed R2 remain outstanding in B0.7.

Move shared parsing/import orchestration into a runtime-neutral module. Add Workflow checkpoints,
scheduled HKT versioning, R2 staging/read-back/promotion, rollback retention and bounded concurrency.
Tests use captured fixtures and injected fetch only.

### B0.5 — ETA aggregation

**Implemented locally 2026-09-19 for the active bus scope:** the Worker route loads and validates the
active immutable snapshot, reuses the app's provider parsers/repository, routes KMB stop-wide GETs,
limits Citybus fan-out to three and uses the official MTR bus POST. Canonical output is validated;
partial failures use an allow-list. Cache API entries are fresh for ten seconds and retained for a
120-second stale-if-error window. Cache failure does not hide a valid live response. Offline tests
cover public cache keys, original timestamps, partial Citybus failure, MTR bus request shape,
last-good fallback and redacted logs. Deployment integration remains B0.7 owner work.

Implement provider routing, CTB bounded fan-out, MTR bus POST, canonical response validation, partial
errors and ten-second caching. Tests prove cache keys, original timestamps, stale-if-error and that
logs exclude path/query/provider payloads.

### B0.6 — App proxy adapter

**Download verifier implemented locally 2026-09-19:** HTTPS/local-development origin policy,
strict manifest, exact UTF-8 byte length, Expo SHA-256, full `StaticSnapshot` Zod validation and
manifest/snapshot identity checks. Offline tests cover size, digest, schema and identity corruption.
`EXPO_PUBLIC_BACKEND_URL` now selects proxy refresh explicitly, skips an already-current manifest,
promotes only after full verification and never falls back to direct providers on failure. Manifest
ETags are retained for later foreground checks, and a 304 skips parsing and snapshot download.
The same opt-in selects the Worker ETA endpoint: canonical output, query identity and failure codes
are validated before entering TanStack Query, and errors never trigger direct provider fallback.
Deployed integration remains open; unset builds retain the current direct beta mode.

Add explicit `direct | proxy` configuration and manifest/snapshot download. Validate digest and Zod
before atomic promotion. Do not silently call providers if proxy mode fails. Offline tests cover 304,
bad digest, bad schema, rollback, ETA partial errors and last-good cache behaviour.

### B0.7 — Deployment checkpoint (owner required)

Choose Cloudflare account, preview/production hostnames and R2 resources; review Cloudflare platform
logs and source-specific reuse terms. Deploy preview, run integration/cost/load checks, force an
upstream failure and demonstrate rollback. Only then enable proxy mode in a beta build.

## Definition of done

- Typecheck, lint and offline tests pass for app and Worker.
- A preview scheduled run creates a complete validated snapshot and a second run is idempotent.
- App install downloads, verifies and atomically promotes it; corrupt bytes retain the old version.
- ETA aggregation preserves source timestamps, partial failures and 30-second app polling.
- Logs sampled from success, 4xx, timeout and invalid upstream data contain no stop/search/IP/device
  data from application code.
- Direct provider mode remains a deliberate development/beta configuration until the owner approves
  the tested production cutover.

References: Cloudflare Workers scheduled handlers, Workflows and R2 Workers API documentation at
`developers.cloudflare.com`. Confirm compatibility dates and generated binding types when B0.2 starts.
