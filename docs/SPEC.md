# SPEC.md — hkbus-eta implementation authority

Reviewed 2026-09-17. This document supersedes architectural/phase claims in PLAN-zh.md.
Companions: API-CONTRACTS.md, DESIGN.md, AGENTS.md, fixtures/MANIFEST.md.

## 1. Goal

Independent, ad-free, fast, trilingual (tc/sc/en) Hong Kong ETA app on iOS + Android
from one Expo/TypeScript codebase. Public operator open data, with source-specific reuse terms
reviewed before release. Operator names are factual source labels, never our app branding.

## 2. Scope

Phase 1: KMB/LWB + CTB route-code and stop-name offline search, route stop selection,
stop detail, up to 3 arrivals PER route identity/direction/variant, pinned stops,
30 s foreground refresh, persisted last-good ETA, freshness/expiry indicators,
trilingual settings/About, and an iOS widget first slice updated on app foreground.

Later: shared Cloudflare Worker, autonomous widget data refresh, Live Activity,
Watch (native Swift), geofence alighting alerts, MTR/LRT/GMB UI integration,
Nearby/map, journey planner, transfers, Android widget (native Glance), travel-time estimates.

Out permanently: passenger-count feeds requiring private access, loyalty/points, ads,
operator-branded assets, operator credentials, ride booking and ticketing.

## 3. Architecture

```
app/                              thin expo-router screens
  _layout.tsx                     root Stack
  (tabs)/index.tsx                 Home (Phase 1)
  (tabs)/settings.tsx              Settings (Phase 1)
  stop/[id].tsx                    provider-namespaced stop
  route/[operator]/[code].tsx      query params carry direction/service type, not code alone
  about.tsx
src/domain/                       pure TS models, ETA formatting/grouping, search
src/data/adapters/                provider Zod schemas, parse(raw, context), fetch functions
src/data/http.ts                  timeout/retry wrapper, invoked only by adapters
src/data/repositories/            orchestration, local indexes and query keys
src/data/cache/                   SQLite static snapshots + persisted last-good ETA
src/features/{home,stop,search,settings}/
src/ui/                           tokens/primitives
src/i18n/{tc,sc,en}.ts
worker/                           reserved; no Phase 1 production dependency
fixtures/ mockups/ docs/ scripts/
```

Phase 1 flow: screen → feature hook → repository → adapter.fetch → http → operator;
response → adapter.parse (Zod) → domain. No fetch in screens/hooks/domain.
Static data is cache-first. ETA is network-first with 30 s staleTime and persisted last-good values.
Fixture mode is explicit `EXPO_PUBLIC_USE_FIXTURES=1`; production defaults to live adapters.
Fixture mode must be labelled sample data and cannot silently replace a failed live request.

## 4. Domain and clock rules

Canonical Route/Stop/Eta and identities are defined in API-CONTRACTS.md §8.
Group by route identity AND stop occurrence, never just route code. Sort by display countdown,
null/expired last, routeCode as tie-breaker, then stable arrivalSequence. Home shows one next
arrival per route group (up to 3 groups/card); Stop Detail shows every group, up to 3 arrivals
per group total, hero included. User-selected route group drives the hero.

All tests/use cases inject `now: Date`. Never use device timezone to parse provider dates.
Offset-free MTR/LRT timestamps are HKT (+08:00). Never cache a display `minutes` value.

- `minutesUntil(iso: string|null, now: Date): number|null`: valid absolute arrivals only;
  floor remaining minutes; a timestamp up to 60 s in the past returns 0; older returns null.
  Invalid timestamp is a typed validation error, not a Due result.
- `isStale(dataTimestamp: string|null, now, limitMs=120_000)`: missing, >120 s old,
  or >60 s in the future is stale/untrusted. Receipt time must not reset provider freshness.
- `countdown(eta, now)`: KMB/CTB/GMB use arrivalAt; MTR ages reported ttnt from curr_time;
  LRT ages parsed relative minutes from system_time, without fabricating a precise arrivalAt.
  Relative estimate elapsed by >60 s is expired. Unknown estimate remains null.
- Stale observations retain published arrival time/remarks, but countdown displays `—`
  with saved-data/updated-at text. Never LIVE or Due on stale/untrusted data.
- Recent past arrival within 60 s may display Due only while observation is fresh.
- Offline status and stale status are separate. Timeout/HTTP/schema errors show a service-error
  message, not an assertion that the device has no internet.
- `formatCountdown(null)` → `—`; fresh 0 → `即將 / 即将 / Due`; otherwise language units.
- LRT `-` is unknown; handle documented arriving/departing strings explicitly after capture.
  Unsupported strings produce unknown estimate with preserved text, never guessed 0.
- Null bus ETA means no estimate for this row. Preserve provider remarks; do not infer that the
  last bus departed solely from null. Normal empty responses are distinct from disabled service/errors.

Required tests, divided by responsible task:
T0.4: null, fresh 30 s past, >60 s expired, stale cache suppression, timezone independence,
relative ageing and stable grouping/sorting. Freeze `now` at a fixture's observed time when testing it.
T0.5: numeric normalisation, LRT 14 mins/unknown, MTR valid=N filtering and documented
NT-204 empty envelope, KMB empty data, GMB empty ETA and disabled rows, GMB joins,
LRT tc→sc fallback, same-code opposite-direction separation.
Synthetic edge inputs are labelled derived test cases; do not call them live captures.

## 5. Networking and static data lifecycle

8 s timeout PER attempt; up to 2 retries on network timeout, 429 and 5xx only;
exponential backoff+jitter, bounded Retry-After (maximum 60 s), no retry for other 4xx
or schema errors. User-Agent hkbus-eta/<version>. Abort when screen/app leaves foreground.
ETA polling minimum 30 s; deduplicate by provider/stop/route query keys. CTB fans out from
local stop→route index with maximum 3 concurrent requests and partial-failure status per group.
Home may poll visible pinned cards only; no hidden-screen polling.

Static initial install uses a validated bundled production snapshot (full supported network,
not the test fixtures). Daily refresh is eligible after 05:00 HKT; opportunistic background work
is best-effort. On foreground check metadata only; refresh if the daily version is missing/stale,
never blindly download on every launch. If missed/background-disabled/offline, keep last complete
snapshot and catch up on next foreground. Replace SQLite snapshot atomically only after every join
validates; preserve pin references and mark removed stops unavailable rather than delete user pins.

For KMB/LWB import routes, stops and route-stop sequences for every route variant. For CTB import
routes, route-stop sequences for both directions and deduplicated stop details to build stop→route
index. Persist snapshot version/capture time/schema version. Resume interrupted import; limit
concurrency to 3. Failure must leave last usable snapshot intact. Per-install fetching is a Phase 1
tradeoff; shared daily refresh moves to Worker before scaling beyond the initial beta.

First install offline: bootstrap route/stop search works; ETA shows no cached estimate with retry
when online. No endless spinner. Pin storage in SQLite; theme/language preferences may later use MMKV.

## 6. iOS widget and later Live Activity

Phase 1 widget uses expo-widgets and @expo/ui/swift-ui in a development build (not Expo Go).
Pure 'widget' component: no React hooks, async, app state or React Native primitives;
no module-scope helper/constants. Pass serialisable props from app runtime.
No shared React Native RoutePill in the isolated widget runtime.

App foreground sends selected pinned stop and up to 3 route groups into widget timeline.
Timeline entries age existing predictions and switch to `—`/updated-at after 120 s; this is not
new network data. No pin → add-a-pin prompt; deep link opens stop; unavailable stop → status text.
Background refresh is OS-controlled and has no five-minute guarantee. Acceptance checks foreground
update and stale timeline behaviour, not an exact background schedule.

Live Activity is later: requires a separate task for APNs token lifecycle, push auth/budget,
staleDate/end behaviour, and foreground/background real-device tests. Info.plist key
NSSupportsLiveActivitiesFrequentUpdates may request higher push budget; throttling still applies.
`with_special=1` belongs only to the LRT URL, never Info.plist. Widget bundle/App Group IDs require
an explicit provisional independent bundle ID for development; final name/IDs before release.

Sources: [Expo widgets](https://docs.expo.dev/versions/latest/sdk/widgets/),
[Apple widget refresh budgets](https://developer.apple.com/videos/play/wwdc2021/10048/).

## 7. Backend — later phase, not required for Phase 1

Cloudflare Worker owns shared daily static imports after 05:00 HKT, snapshot manifests/versioning,
route/stop/route-stop snapshots, provider-specific ETA aggregation, bounded cache and rate protection.
The app switches transport mode through adapter configuration; screen/domain code does not change.
Only once Worker is deployed and integration-tested does it become the sole upstream caller.
Do not implement a silent direct fallback in released proxy mode; policy must be explicitly reviewed.

Before implementation write TASKS-BACKEND.md and worker contracts, including CTB route fan-out,
partial errors, preserved provider timestamps, snapshot integrity, health monitoring and deployment.
No user accounts/cookies/analytics/PII. Operational logs only {op,status,latencyMs}; no stop/search
queries/IPs/device identifiers in application logs. Review infrastructure logging separately.

## 8. Testing & CI

Vitest offline domain/adapters tests and fixture integrity tests. Smoke uses shared validator
and normal empty-service detection; unknown provider errors fail. Manual network checks before
release. `--save` validates all responses before replacing fixtures and records provenance.
Maestro: clean offline install → bundled search/no ETA; warm cache → offline saved arrivals/stale
states; separate online fixture-clock scenario verifies next 3 arrivals. Add flow tasks before claiming E2E.
GitHub Actions typecheck/lint/unit tests on every push and PR; EAS preview config may be committed,
but account/signing credentials and actual builds remain separately verified.

## 9. Acceptance criteria — Phase 1

1. Cold launch usable Home <1.5 s on iPhone 12 with warm cache (measure, no claim from Metro alone).
2. Offline search 1A → 中秀茂坪 and CTB 1 → selectable named stops. Live mode displays published
   arrivals when available; fixture mode at 2026-09-17T13:37:00+08:00 displays 1A outbound 3 arrivals.
3. Airplane mode retains last-good data; suppress stale/expired countdowns with explicit saved-data text.
4. Null, empty, expired, disabled-service, partial-failure and first-offline-install states are distinct.
5. typecheck, lint, npm test pass; CI green once remote configured.
6. iOS widget shows chosen pin, updates on app foreground, and ages into stale state without claiming LIVE.
7. Match combined mockup tokens/layout with Phase 1 omissions documented in DESIGN.
8. Branding contains no operator name/mark suggesting official status; factual data-source labels and
   raw API identifiers remain permitted. About and Stop Detail use the canonical attribution.
9. Full production static snapshot coverage/atomic refresh/resume and schema migration validated.

## 10. Open release decisions

Final independent app name/bundle IDs, source-specific licence review, Cloudflare account when
backend starts, monetisation (no payment implementation in MVP), Android widget scope.
Temporary development name is HK Transit ETA; no commercial/trademark clearance implied.

## Owner-requested addition: MTR bus and feeder bus
MTRBUS is an independent bus provider included in the current bus UI scope at the owner's explicit request. Use the official route/station CSVs and MTR bus POST ETA endpoint, with separate identity from MTR rail. Preserve service variants, direction/line references, real coordinates, scheduled/departure labels, suspension and source alerts. Include it in static catalogue migration/daily promotion, search, route maps, stop details, pins and original-observation cache. Existing networking, freshness, attribution and native acceptance requirements still apply.
