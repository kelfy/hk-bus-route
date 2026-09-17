# HK Transit ETA — development scaffold

Independent, ad-free Hong Kong ETA app. Foundations through T0.2: no production ETA/search/widget UI yet.
Expo SDK 57 official blank TypeScript template, React Native 0.86.3 (owner-approved SDK pairing),
Expo Router, strict TypeScript, ESLint and offline Vitest tests. App name is provisional;
template icons are placeholders, not release branding. No final bundle IDs or account deployment.

Node 22 LTS and npm; Python 3.12+ for smoke validation/integrity regression tests.

```
npm ci
npm run typecheck
npm run lint
npm test
npm start
```

`npm run ios` / `npm run android` launch available simulators (not required for Node unit tests).
`npm run smoke` is a manual live network check (25 s timeout, concurrency 3; separate from
the planned app HTTP wrapper's 8 s timeout); `npm run smoke -- --save` stages checked responses
and only saves if all validate. Refresh is per-file atomic, not an all-files snapshot transaction;
run `npm test` after refreshing to detect broken cross-capture joins.
No live requests are made by unit tests or the scaffold app.

Read docs/SPEC.md first for implementation authority, then AGENTS.md, API-CONTRACTS.md and DESIGN.md.
Phase 1 is direct operator transport via adapters; shared Worker is later. Widgets update on app
foreground first; OS background schedules are not guaranteed. Stale data suppresses live countdowns.
Fixtures are captured test examples, never the production bootstrap snapshot. T1.5 must supply
full-network route-stop coverage/import, atomic snapshot switch, resumability and migrations.

Scaffold origin: official `expo-template-blank-typescript@57.0.25` tarball. create-expo-app rejected
npm 12's keyed JSON output, so template files were copied selectively without touching existing docs.
Router required peers are installed using `expo install`; future feature dependencies remain deferred.

## T0.2 component preview

Open `/dev/kitchen-sink` after `npm start` (`--web` for browser preview). Dark/light controls show
RoutePill, OperatorChip, Countdown and FreshnessLine. `?lang=en` / `?lang=sc` preview language
variants. State examples are fixed-clock illustrative data, not live arrivals. Primitives receive
minutes/observation age from their parent; no fetch or hidden timer. Exact original palette retained
pending owner choice on light contrast. Typography currently inherits system fallback, uses bold
tabular numerals and permits native font scaling; SF Pro Rounded/native AX3 are not verified.
