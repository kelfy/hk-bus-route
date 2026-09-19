> Reviewed: SPEC.md is authoritative. Widget foreground first slice is Phase 1; background refresh/Live Activity/Worker are later. Production snapshots are not fixtures.

# TASKS — Phase 0 & Phase 1

One task per Codex run. Do not start the next task in the same run.
Every task ends with: typecheck + lint + tests green, one commit, and a short report.
Report format: **what changed / commands run / actual output / anything unverified**.

---

## Phase 0 — Foundations (no product code yet)

### T0.1 — Project scaffold
**Objective:** create the Expo TypeScript app in the repo root, without breaking the existing docs.
**Steps:** Generate the official SDK 57 blank TypeScript template in a temporary directory and copy scaffold-only files into the non-empty repo (never overwrite AGENTS.md/docs); if create-expo-app is incompatible with npm JSON output, extract the pinned official template tarball (repo already contains `docs/ fixtures/ scripts/ mockups/ prompts/` — keep them), then add `expo-router` and its required peer dependencies per its official install guide, set `"strict": true` in tsconfig, add scripts `typecheck` / `lint` / `test` / `smoke` to package.json, install and configure Vitest + eslint.
**Acceptance:** `npm run typecheck` and `npm test` pass (0 tests is acceptable here), `npx expo start` boots, `git log` has one `chore:` commit.
**Do not:** add any feature dependency (TanStack Query, Zustand, MapLibre, expo-widgets) yet.

### T0.2 — Design tokens & primitives
**Objective:** implement `src/ui/tokens/{color,type,space}.ts` exactly as specified in `docs/DESIGN.md` §2–§3 and §7 spacing values (token names documented in T0.2), plus `RoutePill`, `OperatorChip`, `Countdown`, `FreshnessLine`.
**Acceptance:** a `src/ui/__tests__/tokens.test.ts` asserts the token values equal the DESIGN.md hex/RGB values; a temporary `/dev/kitchen-sink` route renders every primitive in both themes; typecheck + lint + tests green.
**Token names:** `space.cardGap=12`, `gutter=16`, `sectionGap=24`, `bottomInset=34`, `minTapTarget=44`, `maxContentWidth=640`; pill/chip padding comes from the combined HTML mockup. Typography sizes use named semantic tokens with the documented scale.
**Verification for the human:** screenshot of the kitchen-sink route; browser preview does not prove native font/Dynamic Type behaviour.

### T0.3 — Domain model + Zod schemas *(pure TS, offline)*
**Completed 2026-09-19:** canonical Route/Stop/Eta models and five provider schemas; 82 captured payloads validate offline, derived corrupt/empty/disabled cases covered. Typecheck/lint green; full suite 118 tests. Parsing/normalisation and live transport remain T0.5/T0.6.
**Objective:** `src/domain/models.ts` + one Zod schema per operator under `src/data/adapters/`, matching `docs/API-CONTRACTS.md` field-for-field.
**Files:** `src/data/adapters/{kmb,ctb,mtr,lrt,gmb}.schema.ts`, `src/domain/models.ts`.
**Tests:** each schema `.parse()`s its fixture successfully, and rejects a deliberately corrupted copy (e.g. `lat: {}`).
**Acceptance:** `npm test` green with ≥ 10 assertions; **no network calls anywhere in this task**.

### T0.4 — Domain logic + tests
**Completed 2026-09-19:** pure TypeScript ETA countdown, freshness/expiry, HKT timestamp validation, three-language formatting and stable grouping/sorting. Fixture-clock and derived boundary tests pass in host, UTC and Pacific/Honolulu timezones. Full suite: 127 tests; typecheck/lint green. UI wiring remains a later task.
**Objective:** implement `minutesUntil`, `sortEtas`, `formatCountdown`, `isStale` and the T0.4 clock/expiry/grouping tests in `docs/SPEC.md` §4.
**Acceptance:** all specified T0.4 tests pass; `src/domain` imports nothing from `react`/`react-native` (verify with a grep in the report).

### T0.5 — Adapter parse layer
**Completed 2026-09-19:** all five provider parsers and bus/GMB static joins. Typed missing-join/request-mismatch errors; GMB disabled/empty status and occurrence labels preserved. Typecheck/lint pass; 137 tests. No network calls in this task.
**Objective:** `parse()` for each operator: raw fixture JSON + request/static context → domain models, including the string→number normalisation and `ch`→`sc` fallback from `docs/API-CONTRACTS.md` §7.
**Acceptance:** all T0.5 cases in SPEC §4, including complete GMB route/name joins and disabled rows; tests parse each fixture and assert: KMB `seq`/`lat`/`service_type` are numbers, LRT `"14 mins"` → 14 and `"-"` → null, MTR `valid:"N"` filtered, `NT-204` → `[]` not a throw.

### T0.6 — Live transport + repository skeleton
**Completed 2026-09-19:** 8 s per-attempt HTTP wrapper, two retries, bounded Retry-After/jitter, abort support and schema validation. Five operator fetch functions and explicit live/fixture repository; CTB deduplicated bounded fan-out with group failures. Tests use injected fetch only; default fixture repository covers captured KMB/CTB/LRT samples. Production full static indexes remain T1.5. Typecheck/lint pass; 155 tests.
**Objective:** `src/data/http.ts` (8 s timeout, 2 retries, backoff + jitter, User-Agent, Zod validation) and `fetchEtaForStop(op, stopId)` per operator, wired to `fixtures/` via a `EXPO_PUBLIC_USE_FIXTURES=1` switch.
**Acceptance:** unit test proves timeout → retry → typed error; with `EXPO_PUBLIC_USE_FIXTURES=1` the repository returns 3+ ETAs for `kmb:A3ADFCDF8487ADB9`. No live network needed. Phase 1 uses direct API adapters (SPEC §5), later Worker mode is reserved. CTB requires a stop→route index and bounded per-route fan-out. Unknown joins/errors must be typed.

---

## Phase 1 — MVP

### T1.1 — Home screen shell
**Implemented 2026-09-19:** formal Home/Nearby/Settings tabs and empty pins state; root now opens Home while /demo stays available. Nearby was promoted at the owner's explicit request and uses every validated KMB/CTB/MTRBUS stop in the active catalogue, local clustering, pan/zoom, in-bounds names, marker/list selection, live next-three groups and Stop Detail navigation. Web verified with 6,673 stops in the initial viewport and a selected live KMB stop; native simulator acceptance remains unverified.
Route `app/(tabs)/index.tsx`: search field (non-functional yet), empty pinned state, `OfflineBanner` placeholder. Follows `docs/DESIGN.md` §5.1 / §7.
**Acceptance:** renders in the simulator in dark + light, matches `mockups/home-stop-detail.html (Home panel)` structure; screenshot in the report.

### T1.2 — StopCard + EtaRow against fixtures
**Implemented 2026-09-19:** canonical StopCard/EtaRow connected to live/fixture repository. Home shows one next arrival per route occurrence; remarks/null/stale states preserved. Web verified; full suite 165 tests.
`src/features/home/StopCard.tsx` rendering pinned stops from `fixtures/` (hardcoded two stops for now). Implements `EtaRow`, `RemarkChip`, `FreshnessLine`.
**Acceptance:** shows 1A/中秀茂坪 with 3 countdowns; `eta: null` row renders `—`; `原定班次` shows the remark chip.

### T1.3 — Search over static data
**Domain/index completed 2026-09-19:** validated KMB catalogue plus captured CTB/A11 stops, case-insensitive multilingual/full-width query matching, bounded results and stable route variant identities. Typecheck/lint pass; 159 tests. Formal screens now also use the complete captured production catalogue; special service variants are labelled. Formal /search → route → stop flow verified in Web, including all 35 captured 1A outbound stations. User-requested formal route maps now embed captured sequences, real stop coordinates and repository ETA expansions; A11 live row/map-pin selection verified. 203 tests and all-platform export pass.
`src/domain/search.ts`: match by route code (`1A`), stop name (tc/sc/en substring), operator-agnostic. Data loaded from `fixtures/` first, SQLite later.
**Acceptance:** unit tests: `"1a"` → route 1A; `"中秀"` → 中秀茂坪; `"sau mau"` → same stop; empty query → recent/none, never a crash.

### T1.4 — Stop Detail screen
**Implemented 2026-09-19:** thin /stop/[id] route, selected route/occurrence hero plus two follow-ons, every other group capped at three, pin/refresh/attribution. Web and SSR null/stale tests pass; native UI acceptance pending.
Route `app/stop/[id].tsx`: hero countdown, next-3 rows, pin action, attribution footer, freshness line, empty state.
**Acceptance:** matches `mockups/home-stop-detail.html (Stop Detail panel; Phase 1 omits later actions)`; `—` case and empty case both reachable; screenshot in the report.

### T1.5 — Persistence (pinned stops)
**Core implemented 2026-09-19:** ordered versioned pins; validated SQLite/IndexedDB static snapshots; complete production bus bundle (2,412 variants, 9,325 stops, 53,569 occurrences) with endpoint provenance; atomic current/previous promotion; resumable concurrency-3 importer; HKT 05:00 foreground checks, cancellation and Settings retry; post-promotion journal pruning. Complete bundle seed/reload and rollback run against actual SQLite; Web cold-load/search/map checks pass. Native bridge/restart, startup performance and release upgrade acceptance remain pending. See STATIC-IMPORT.md.
`expo-sqlite` + `src/data/cache/`: pinned stops survive an app restart; versioned static route/stop/route-stop tables seeded from test fixtures in fixture mode only. Build full production bootstrap snapshot and resumable daily importer for KMB/LWB+CTB, including route-stop joins and CTB deduplicated stop details. Validate then atomically switch snapshots; preserve removed-stop pins.
**Acceptance:** unit test on the repository + manual restart check documented in the report.

### T1.6 — 30 s foreground refresh + offline behaviour
**Partial 2026-09-19:** React Query 30 s staleTime/polling only for visible subscribed focused foreground screens; AppState cancellation, separate mode caches, retained last-good and failed group estimates with original timestamps. Web live verified. Validated persisted last-good cache (native SQLite / Web localStorage, 128 entries) hydrates before network-first mount refresh; original timestamps and partial failures retained. expo-network connectivity listener cancels live requests offline and rechecks on foreground. 186 tests and all-platform exports pass. Native airplane-mode check remains pending.
`useEta` hook: React Query `staleTime: 30_000`, polling stops on background (`AppState`), keeps last-good data on failure, flips `FreshnessLine` to warn past 120 s.
**Acceptance:** airplane-mode manual test documented with the actual banner text observed; no spinner-only screen.

### T1.7 — i18n + About screen
**Implemented 2026-09-19:** formal Settings language/theme controls, About canonical attribution and navigable direct-dependency licence text/notices; dictionaries retain key parity. Language/theme/large-text preferences use a versioned MMKV record in native development builds and localStorage in Web; corrupt/future records are preserved. Ordered writes/hydration are unit tested. Browser language switching verified; native storage/font/Dynamic Type acceptance pending.
`src/i18n/{tc,sc,en}.ts`, language switch in Settings, `app/about.tsx` with the exact attribution text from `docs/DESIGN.md` §9.
**Acceptance:** all three languages render with no missing keys (test asserts key parity across files); About text matches DESIGN.md verbatim.

### T1.8 — Widget (iOS) — first slice
**Prepared 2026-09-19:** isolated SwiftUI layout, serialisable props, one pinned stop/up to three route groups, source attribution/deep link, original timestamps and minute/stale/expiry timeline boundaries. Foreground revalidation and shared last-good cache publication are unit tested; Expo Go/Web/Android do not attempt the native widget module. SDK-matched dependencies and extension plugin configured. Native prebuild and simulator/widget-home-screen acceptance remain pending an explicitly selected provisional bundle ID. This task is not complete.
`expo-widgets` widget showing one pinned stop with up to 3 route-group/countdown pairs; timeline refreshed on app foreground; unknown/stale/expired estimates show — and updated-at text. No five-minute background-refresh guarantee. Use serialisable props, no shared RN primitives/module-scope constants in isolated runtime.
**Acceptance:** widget visible on the iOS simulator home screen (screenshot in the report); code lives in the widget's isolated runtime with no hooks/async; tests verify stale timeline entries and manual foreground update.
**Note:** requires a development build, not Expo Go. Select an explicit provisional independent bundle ID before prebuild.

---

## Not in Phase 1 (do not start)
Live Activity, watchOS, geofence alerts, MTR/LRT/GMB adapters in the UI, map, journey planner,
Android widget, payments, the Cloudflare Worker. Each has its own task file later.

## Owner-authorised scope addition — MTR bus / feeder bus
Implementation connects the independent MTRBUS provider to formal Search, route directions/variants, draggable/zoomable route maps, numbered station timeline, next-three expansions, Stop Detail, ordered pins, original-observation ETA cache and the shared widget timeline input. Uses official captured CSV coordinates and a route POST API; no heavy-rail endpoint is reused. All 26 CSV codes/57 variants are catalogued; operating availability depends on the provider, not catalogue presence. Native acceptance and full next-day live import remain unverified. See API-CONTRACTS and STATIC-IMPORT for observed provider alerts/departure handling and atomic migration.
