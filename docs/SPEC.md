# SPEC.md — hkbus-eta implementation specification

Companion documents: `docs/API-CONTRACTS.md` (exact upstream payloads), `docs/DESIGN.md` (visual system),
`AGENTS.md` (operating rules), `fixtures/` (real captured responses).

## 1. Goal

One Expo/TypeScript codebase shipping an ad-free, fast, cross-operator real-time ETA app on iOS and
Android. Independent brand. Data from DATA.GOV.HK open data only.

## 2. Scope

**In (Phase 1 MVP):** route-code + stop-name search (offline), stop detail with the next 3 ETAs for
KMB/LWB + CTB, pinned stops, 30 s foreground refresh, offline cache, iOS home-screen widget,
freshness indicator, trilingual UI, About/attribution screen.

**In (later phases):** Live Activity / Dynamic Island, Apple Watch (native Swift), geofence alighting
alerts, MTR heavy rail + Light Rail + GMB adapters, nearby map, journey planner, cross-operator
transfer suggestions, Android home-screen widget (AndroidX Glance), travel-time estimation.

**Out of scope, permanently:** passenger-count data, loyalty/points, advertising, any operator-branded
asset, any feature requiring operator credentials, ride booking, ticketing.

## 3. Architecture

```
app/                              expo-router routes (thin)
  (tabs)/index.tsx                Home
  (tabs)/nearby.tsx               Nearby
  (tabs)/settings.tsx             Settings
  stop/[id].tsx                   Stop Detail
  route/[operator]/[code].tsx     Route Detail
  about.tsx                       Attribution
src/
  domain/                         pure TS, no I/O, no react
    models.ts                     Stop, Route, Eta, LocalisedText, Operator
    eta.ts                        minutesUntil(), sortEtas(), formatCountdown()
    search.ts                     route/stop matcher
  data/
    adapters/kmb.ts ctb.ts mtr.ts lrt.ts gmb.ts
    adapters/index.ts             registry: Operator -> Adapter
    repositories/stops.ts etas.ts
    http.ts                       fetch wrapper (timeout, retry, backoff, User-Agent)
    cache/sqlite.ts               static data (routes, stops, route-stops)
    cache/keys.ts                 React Query keys
  features/home|stop|search|settings/  screen components + hooks
  ui/                             tokens + primitives (see DESIGN.md §4)
  i18n/{tc,sc,en}.ts
worker/                           Cloudflare Workers (see §7)
fixtures/  mockups/  docs/  scripts/
```

Data flow: `screen → feature hook (React Query) → repository → adapter.fetch → http → API`
and back through `adapter.parse` (Zod) → domain model. Static data is served cache-first from SQLite;
ETA is always network-first with a 30 s stale time and a persisted last-good value.

## 4. Domain rules (testable, no UI involved)

```ts
minutesUntil(iso: string|null, now: Date): number|null   // null in => null out; floor; never negative-display => 0
sortEtas(etas: Eta[]): Eta[]                             // by minutes asc, nulls last, then routeCode
formatCountdown(min: number|null, lang: Lang): string    // null => '—' ; 0 => '即將 / Due' ; else '3 分'
isStale(dataTimestamp: string|null, now: Date, limitMs=120_000): boolean
```

Required unit tests (Vitest, offline against fixtures):
1. `eta: null` renders `—`, never `0 分`.
2. `minutesUntil` of a timestamp 30 s in the past returns `0` and still renders.
3. KMB string numbers (`seq`, `lat`, `service_type`) become numbers after `parse`.
4. Light Rail `time_en: "14 mins"` parses to 14; `"-"` parses to `null`.
5. MTR `valid: "N"` rows are filtered; `NT-204` yields an empty list, **not** a thrown error.
6. Empty `data: []` (KMB) and `eta: []` (GMB) both yield `[]` and drive `EmptyState`.
7. `ch`→`sc` fallback for Light Rail localised text.
8. Sorting puts `null` ETAs last.

## 5. Networking policy

- Single `http.ts` wrapper: 8 s timeout, 2 retries with exponential backoff + jitter, `User-Agent: hkbus-eta/<version>`, Zod validation on every response.
- Poll only the visible screen. Stop polling when the app is backgrounded (`AppState`).
- Minimum ETA poll interval **30 s** (upstream updates once a minute — faster is waste and looks broken).
- Static data (routes, stops, route-stops) refreshed **once per day** in the background, never on
  every app launch.
- Every failure path renders: cached data (if any) + `OfflineBanner` + freshness line. Never a blank screen.

## 6. iOS widget & Live Activity (Phase 2 — plan for it in Phase 1)

- `expo-widgets` + `expo/ui`; widget and Live Activity are React components with the `'widget'` directive
  (isolated runtime: no hooks, no async, `@expo/ui/swift-ui` components only).
- Widget shows a pinned stop: stop name + up to 3 `RoutePill`/countdown pairs, timeline refreshed every
  5 min in the background and on app foreground.
- Live Activity: starts from Stop Detail for one stop, shows the next bus countdown, ends automatically
  5 min after the last ETA passes, or on user dismiss.
- `with_special`/`NSSupportsLiveActivitiesFrequentUpdates: true` in Info.plist for frequent push budget.
- **Android has no `expo-widgets` support** — an Android widget needs AndroidX Glance in a native module.
  Phase 3. Do not attempt a cross-platform widget abstraction in Phase 1.

## 7. Backend — Cloudflare Workers (`worker/`)

Purpose: keep the app fast and legal, and insulate us from upstream changes.

| Route | Behaviour |
|---|---|
| `GET /v1/routes?op=kmb\|ctb\|gmb` | Serves the daily static route list from KV. Cron refreshes at 05:15 HKT. |
| `GET /v1/stops?op=kmb` | Daily static stop list from KV. |
| `GET /v1/eta?op=kmb&stop=<id>` | Proxies the operator ETA, `Cache-Control: max-age=15`, strips upstream headers, normalises error envelopes. |
| `GET /v1/search?q=` | Route/stop prefix search over the KV index (offline-capable, no upstream call). |
| `GET /health` | Provider reachability + last successful cron timestamp. |

Rules: no user accounts, no cookies, no analytics, no PII. Log only `{op, status, latencyMs}`.
The worker is the only component allowed to talk to operators; the app talks to the worker,
with a documented direct-API fallback for Phase 1 development.

## 8. Testing & CI

- Vitest unit tests over `src/domain/**` and `src/data/adapters/**` using `fixtures/` — no network.
- Maestro flows: app launches offline → shows cached data → search "1A" → stop detail shows ETAs.
- GitHub Actions: typecheck, lint, unit tests on every push. EAS Build for preview builds on `main`.
- `scripts/api-smoke.sh` is a **manual/operator** check (needs network) — run before each release.

## 9. Acceptance criteria (Phase 1 done)

1. Cold start to a usable Home screen < 1.5 s on an iPhone 12 with a warm cache.
2. Search "1A" offline returns the route; opening 中秀茂坪 shows three real ETAs from the KMB fixture.
3. Toggle airplane mode: the last data stays visible with an `OfflineBanner`; no crash, no spinner.
4. All four empty/edge states render (§4 tests 5–6), with correct trilingual text.
5. `npm run typecheck && npm run lint && npm test` all green; CI green on GitHub.
6. iOS home-screen widget shows a pinned stop's next bus and refreshes on app foreground.
7. Screens match `mockups/` within reasonable tolerance (spacing, colour, type scale).
8. No occurrence of the forbidden strings from `AGENTS.md` §6 anywhere in the repo.

## 10. Open questions (ask before implementing)

- Final app name + bundle id (needs trademark clearance) — currently `hkbus-eta` placeholder.
- Cloudflare account: use NetGuru's existing account or a new one?
- Monetisation: free-only MVP, or subscription from day one?
- Do we ship an Android home-screen widget in Phase 3, or skip it?
