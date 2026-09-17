# Review fixes 1–8 and T0.1 — 2026-09-17

## Resolved planning blockers

| Finding | Resolution |
|---|---|
| 1. Forbidden operator strings conflict with labels/models/attribution | AGENTS §6 permits factual labels/raw data/internal IDs, forbids operator-branded app identity. DESIGN uses the same canonical English attribution. Repo-wide zero-match criterion removed. Source terms remain a pre-release review. |
| 2. Phase 1 depends on excluded Worker | SPEC §3/5/7 explicitly uses direct API adapters for Phase 1; later Worker has a separate contract/task gate. Bootstrap/daily local refresh policy defined. |
| 3. Incomplete joins/fixture acceptance | Full KMB route/stop lists and full CTB route list captured. CTB 1 both directions and 36 unique stop-detail responses captured. All 35 sample 1A stops and all CTB sample stops resolve. Mockup-only arrivals no longer claimed as fixture evidence. Full-network route-stop production bootstrap is assigned to T1.5. |
| 4. Wrong/missing GMB contracts | Inner ETA uses timestamp/diff/nullable remarks. Captured 7 route-detail responses and stop-route occurrence names join every sample ETA occurrence. Request context supplies missing stop ID. Full GMB route browsing requires later route-stop capture. |
| 5. Insufficient identity | Canonical Route/ETA adds stop/route identity, provider route ID, region, direction, variant, separate stopSequence/arrivalSequence, observation time and relative estimate fields. Grouping and repeated-stop rules specified. |
| 6. Old ETA remains Due forever | SPEC requires injected clock, 60 s expired threshold, 120 s stale cutoff, suppression of stale countdown/LIVE, distinction between no estimate/empty/disabled/error and relative-estimate ageing. Parser-clock tests assigned to T0.4/T0.5. This is a specification fix; product ETA implementation is not yet built. |
| 7. Five-minute widget promise | Phase 1 foreground-only data update plus ageing/stale timelines; OS background refresh not guaranteed. Isolated widget constraints include no shared RN primitives/module-scope helpers. Live Activity/APNs is later. with_special removed from Info.plist guidance. |
| 8. Smoke false positives and unimplemented --save | Shared structural validator rejects malformed/unknown error envelopes, recognises documented normal empty states. Manual checks cover 12 endpoints. --save stages all validated results, changes none on validation failure, records provenance and preserves unrelated captures. Each replacement is atomic; fixture set is not a production snapshot transaction. |

Full CTB capture also revealed route 47P missing simplified origin/destination: optional sc fields
with tc fallback are documented and tested; tc/en remain required.

## Scaffold

Official Expo SDK 57 template @57.0.25, Expo ~57.0.23, React 19.2.3,
React Native 0.86.3 (owner explicitly approved official template pairing).
expo-router entry, required SDK-matched peers, strict TypeScript, ESLint Expo config,
Vitest, lockfile, basic localised scaffold route, empty planned layer directories,
GitHub Actions check workflow. No ETA/product features or deployment credentials added.

create-expo-app failed parsing npm 12 keyed JSON; selectively extracted the pinned official
blank TypeScript tarball. React DOM and native animation/worklet peers were explicitly pinned
because npm's automatic latest peers conflicted with the SDK. No --force/legacy-peer-deps used.

## Verification: actual results

- `npm run typecheck`: exit 0, `tsc --noEmit`, no diagnostics.
- `npm run lint`: exit 0, `eslint .`, no diagnostics.
- `npm test`: exit 0, Test Files 2 passed; Tests 5 passed. Includes fixture joins and Python validator/save regression harness.
- `python3 scripts/test_api_validate.py -v`: Ran 11 tests; OK (all offline, save tests use temporary directories).
- `npx expo install --check`: exit 0, Dependencies are up to date.
- `npx expo start --offline --port 8099`: Starting Metro Bundler; Waiting on http://localhost:8099. Stopped after verification.
- `npx expo export --platform all --output-dir work/export`: exit 0; Web, Android, iOS Bundled; Exported work/export. Bundling is not a native simulator/device test.
- `npm run smoke`: final run exit 0, PASS: 12 FAIL: 0. Earlier run with 8 s timeout had CTB route-list timeout (11/12); manual smoke now uses 25 s, separate from planned app wrapper's 8 s.
- `git diff --check`: exit 0.

Not verified: native simulator/device UI, signed dev builds, widgets, EAS deployment, remote CI,
release branding/licences. No full-network production snapshot yet (T1.5).

npm installation reports 13 moderate upstream dependency advisories (Expo/xcode/uuid and
Router/query-string/decode-uri-component). npm's suggested fixes downgrade Expo/Router outside
the selected SDK; no forced downgrade applied. Recheck compatible upstream patches before release.
