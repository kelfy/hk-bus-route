# TASKS — Phase 0 & Phase 1

One task per Codex run. Do not start the next task in the same run.
Every task ends with: typecheck + lint + tests green, one commit, and a short report.
Report format: **what changed / commands run / actual output / anything unverified**.

---

## Phase 0 — Foundations (no product code yet)

### T0.1 — Project scaffold
**Objective:** create the Expo TypeScript app in the repo root, without breaking the existing docs.
**Steps:** `npx create-expo-app@latest . --template blank-typescript` (repo already contains `docs/ fixtures/ scripts/ mockups/ prompts/` — keep them), then add `expo-router` per its install guide, set `"strict": true` in tsconfig, add scripts `typecheck` / `lint` / `test` / `smoke` to package.json, install and configure Vitest + eslint.
**Acceptance:** `npm run typecheck` and `npm test` pass (0 tests is acceptable here), `npx expo start` boots, `git log` has one `chore:` commit.
**Do not:** add any feature dependency (TanStack Query, Zustand, MapLibre, expo-widgets) yet.

### T0.2 — Design tokens & primitives
**Objective:** implement `src/ui/tokens/{color,type,space}.ts` exactly as specified in `docs/DESIGN.md` §2–§3, plus `RoutePill`, `OperatorChip`, `Countdown`, `FreshnessLine`.
**Acceptance:** a `src/ui/__tests__/tokens.test.ts` asserts the token values equal the DESIGN.md hex/RGB values; a temporary `/dev/kitchen-sink` route renders every primitive in both themes; typecheck + lint + tests green.
**Verification for the human:** screenshot of the kitchen-sink route.

### T0.3 — Domain model + Zod schemas *(pure TS, offline)*
**Objective:** `src/domain/models.ts` + one Zod schema per operator under `src/data/adapters/`, matching `docs/API-CONTRACTS.md` field-for-field.
**Files:** `src/data/adapters/{kmb,ctb,mtr,lrt,gmb}.schema.ts`, `src/domain/models.ts`.
**Tests:** each schema `.parse()`s its fixture successfully, and rejects a deliberately corrupted copy (e.g. `lat: {}`).
**Acceptance:** `npm test` green with ≥ 10 assertions; **no network calls anywhere in this task**.

### T0.4 — Domain logic + tests
**Objective:** implement `minutesUntil`, `sortEtas`, `formatCountdown`, `isStale` and the 8 required unit tests in `docs/SPEC.md` §4.
**Acceptance:** all 8 tests pass; `src/domain` imports nothing from `react`/`react-native` (verify with a grep in the report).

### T0.5 — Adapter parse layer
**Objective:** `parse()` for each operator: raw fixture JSON → domain models, including the string→number normalisation and `ch`→`sc` fallback from `docs/API-CONTRACTS.md` §7.
**Acceptance:** tests parse each fixture and assert: KMB `seq`/`lat`/`service_type` are numbers, LRT `"14 mins"` → 14 and `"-"` → null, MTR `valid:"N"` filtered, `NT-204` → `[]` not a throw.

### T0.6 — Live transport + repository skeleton
**Objective:** `src/data/http.ts` (8 s timeout, 2 retries, backoff + jitter, User-Agent, Zod validation) and `fetchEtaForStop(op, stopId)` per operator, wired to `fixtures/` via a `USE_FIXTURES=1` switch.
**Acceptance:** unit test proves timeout → retry → typed error; with `USE_FIXTURES=1` the repository returns 3+ ETAs for `kmb:A3ADFCDF8487ADB9`. No live network needed.

---

## Phase 1 — MVP

### T1.1 — Home screen shell
Route `app/(tabs)/index.tsx`: search field (non-functional yet), empty pinned state, `OfflineBanner` placeholder. Follows `docs/DESIGN.md` §5.1 / §7.
**Acceptance:** renders in the simulator in dark + light, matches `mockups/home.html` structure; screenshot in the report.

### T1.2 — StopCard + EtaRow against fixtures
`src/features/home/StopCard.tsx` rendering pinned stops from `fixtures/` (hardcoded two stops for now). Implements `EtaRow`, `RemarkChip`, `FreshnessLine`.
**Acceptance:** shows 1A/中秀茂坪 with 3 countdowns; `eta: null` row renders `—`; `原定班次` shows the remark chip.

### T1.3 — Search over static data
`src/domain/search.ts`: match by route code (`1A`), stop name (tc/sc/en substring), operator-agnostic. Data loaded from `fixtures/` first, SQLite later.
**Acceptance:** unit tests: `"1a"` → route 1A; `"中秀"` → 中秀茂坪; `"sau mau"` → same stop; empty query → recent/none, never a crash.

### T1.4 — Stop Detail screen
Route `app/stop/[id].tsx`: hero countdown, next-3 rows, pin action, attribution footer, freshness line, empty state.
**Acceptance:** matches `mockups/stop-detail.html`; `—` case and empty case both reachable; screenshot in the report.

### T1.5 — Persistence (pinned stops)
`expo-sqlite` + `src/data/cache/`: pinned stops survive an app restart; static route/stop tables created and seeded from fixtures.
**Acceptance:** unit test on the repository + manual restart check documented in the report.

### T1.6 — 30 s foreground refresh + offline behaviour
`useEta` hook: React Query `staleTime: 30_000`, polling stops on background (`AppState`), keeps last-good data on failure, flips `FreshnessLine` to warn past 120 s.
**Acceptance:** airplane-mode manual test documented with the actual banner text observed; no spinner-only screen.

### T1.7 — i18n + About screen
`src/i18n/{tc,sc,en}.ts`, language switch in Settings, `app/about.tsx` with the exact attribution text from `docs/DESIGN.md` §9.
**Acceptance:** all three languages render with no missing keys (test asserts key parity across files); About text matches DESIGN.md verbatim.

### T1.8 — Widget (iOS) — first slice
`expo-widgets` widget showing one pinned stop with up to 3 route/countdown pairs; timeline refreshed on app foreground.
**Acceptance:** widget visible on the iOS simulator home screen (screenshot in the report); code lives in the widget's isolated runtime with no hooks/async.
**Note:** requires a development build, not Expo Go.

---

## Not in Phase 1 (do not start)
Live Activity, watchOS, geofence alerts, MTR/LRT/GMB adapters in the UI, map, journey planner,
Android widget, payments, the Cloudflare Worker. Each has its own task file later.
