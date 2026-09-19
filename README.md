# HK Transit ETA

Independent, ad-free Hong Kong transit ETA app for iOS, Android and Web. The current beta includes
complete KMB/LWB and Citybus catalogues, all published MTR bus/feeder-bus routes, multilingual search,
an interactive full-catalogue stop map, route maps and station timelines, next-three arrivals, ordered pins, persisted last-good
ETA data and a prepared iOS widget timeline. App name, icon and bundle IDs remain provisional.

Node 22 LTS and npm; Python 3.12+ for smoke validation/integrity regression tests.

```
npm ci
npm run typecheck
npm run lint
npm test
npm start
```

`npm run web:export` creates and validates a Web-only SPA in `dist/`, including the MapLibre worker,
platform-specific deep-link handling and cache headers. See `docs/WEB-HOSTING.md` for Cloudflare
Pages, Netlify and ordinary Nginx/Apache deployment requirements. Set `EXPO_PUBLIC_BACKEND_URL` at
build time only after the selected Worker environment passes the backend deployment checkpoint.

`npm run ios` / `npm run android` launch available simulators. `npm run smoke` manually validates 13
official live endpoints, including the MTR bus POST API; unit tests remain offline. Fixture replacement
requires the explicit `npm run smoke -- --save` form and a subsequent full test run.
The formal fixture navigation flow is in `.maestro/fixture-route.yaml`; `npm run maestro:validate`
checks its stable selectors without a simulator. Native execution requires the selected app ID and a
development build as described in `.maestro/README.md`.

Read docs/SPEC.md first for implementation authority, then AGENTS.md, API-CONTRACTS.md and DESIGN.md.
Fixtures are captured test examples, never the production bootstrap snapshot. Live ETA polling runs
only for visible foreground screens and retains the prior result during refresh/failure. Static data
uses validated complete snapshots and atomic promotion. Widgets update on app foreground first; OS
background schedules are not guaranteed. Stale data suppresses live countdowns.

## Shared backend development

The privacy-safe Cloudflare Worker shell and immutable catalogue contract are under `worker/` and
`docs/TASKS-BACKEND.md`. Run:

```
npm run worker:typecheck
npm run worker:test
npm run worker:dev
```

`EXPO_PUBLIC_BACKEND_URL` is an explicit catalogue-and-ETA proxy opt-in. Leave it unset until a
deployed Worker and R2 snapshot pass the B0.7 rollback/integration checks. Proxy failure never
silently falls back to direct providers.
No Cloudflare resource has been created or deployed from this repository yet.

The iOS widget still needs an owner-selected independent bundle ID and simulator/device acceptance.
Source-specific reuse terms, native restart/airplane-mode checks and release migration testing remain
open. See `docs/TASKS-PHASE-0-1.md` and `docs/TASKS-BACKEND.md` for verified and pending work.
