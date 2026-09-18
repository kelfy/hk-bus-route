# AGENTS.md — hkbus-eta

> Codex reads this file automatically before doing any work. Follow it exactly.
> Project owner: Kelvin Lai / NetGuru (netguru.net.nz). Questions → ask, do not guess.

## 1. What we are building

A **trilingual (zh-HK / zh-CN / en) cross-operator real-time transit ETA app** for Hong Kong,
shipping on **iOS + Android from one TypeScript codebase**.

It is **NOT** a clone of the KMB "App 1933". It is an independent app built on public open data.
See §6 Legal guardrails — these are hard requirements, not suggestions.

Supported operators: KMB, LWB, Citybus (CTB), MTR bus / feeder bus (MTRBUS), MTR heavy rail, MTR Light Rail, Green Minibus (GMB).

## 2. Stack (do not change without asking)

| Layer | Choice |
|---|---|
| Runtime | Expo SDK 57 / React Native 0.86.3 / TypeScript (strict) |
| Routing | expo-router |
| Server state | TanStack Query |
| Client state | Zustand |
| Local storage | expo-sqlite (static data) + MMKV (prefs) |
| iOS widgets / Live Activities | `expo-widgets` + `@expo/ui` |
| Maps | MapLibre GL (`@maplibre/maplibre-react-native`) |
| Background / location | expo-background-task + expo-location |
| Validation | Zod (every external JSON payload is parsed, never cast) |
| Unit tests | Vitest |
| E2E tests | Maestro |
| Backend | Cloudflare Workers (TypeScript) — later phase; see `docs/SPEC.md` §7 |
| CI/CD | EAS Build + GitHub Actions |

## 3. Commands

```bash
npm run typecheck     # tsc --noEmit          (must pass before any task is "done")
npm run lint          # eslint
npm test              # vitest run            (unit tests)
npm run test:e2e      # maestro test .maestro/  (only when a simulator is available)
npm run smoke         # ./scripts/api-smoke.sh (LIVE network — needs network access)
```

Static data lives in `fixtures/` — **these are real captured API responses** (see `fixtures/MANIFEST.md`).

## 4. Network policy — read this before writing any fetch code

Network availability depends on the active session permissions, not this document.
The owner has authorised live fixture refreshes and npm installation for the review fixes/scaffold.
Normal automated tests stay offline. Therefore:

1. Build and test **only against `fixtures/`** except an explicitly authorised fixture refresh or manual smoke check.
2. **Never invent an API field, endpoint, or response shape.** If a field does not exist in
   `fixtures/` and `docs/API-CONTRACTS.md`, stop and ask.
3. Keep all HTTP calls behind the adapter layer (`src/data/adapters/*`). No `fetch()` in
   components, hooks, or screens — ever.
4. When network access and task scope allow it, run `npm run smoke` directly. Otherwise report it unverified.

## 5. Architecture rules

```
app/                     expo-router screens (thin: layout + wiring only)
src/features/<feature>/  screen-level components + hooks
src/domain/              pure TS: models, use-cases, formatting, sorting. NO I/O.
src/data/adapters/       one adapter per operator: raw JSON -> domain model (Zod-validated)
src/data/repositories/   orchestration + caching + React Query keys
src/ui/                  design system: tokens, primitives, icons
worker/                  Cloudflare Workers backend
fixtures/                real captured API responses (test + dev data)
docs/                    SPEC.md, API-CONTRACTS.md, DESIGN.md, TASKS-*.md
```

Rules:
- `src/domain/**` has **zero** imports from `react`, `react-native`, or network code. It must be
  unit-testable in plain Node.
- One adapter per operator. Adding an operator must never require touching another operator's file.
- Every adapter exports `parse(raw: unknown, context: ParseContext): DomainType` (Zod) and `fetchX(...)` separately, so
  `parse` can be tested offline against fixtures.
- All times are HKT. Parse payload offsets; MTR/LRT offset-free timestamps require explicit +08:00. Inject a clock for tests; see SPEC §4 for expiry.

## 6. Legal guardrails (hard requirements)

The app must look and read as an independent product. **Forbidden, always:**

- Using operator trademarks or `1933` / `App1933` to name or brand this app, its bundle ID, icon,
  developer identity, or store title. Operator names (`KMB`, `LWB`, `九巴`, `龍運`, etc.) ARE allowed
  as factual neutral data-source labels, attribution, API fields, fixture content, and internal
  identifiers. This is an independent-brand policy, not a claim that every factual mention is illegal.
- Any KMB/LWB logo, brand mark, or the KMB red/yellow brand palette.
- Copying any layout, icon, or visual treatment from the official operator apps.
- Any claim of official status. Every screen that shows operator data must be reachable from an
  "About / Data sources" screen stating: unofficial, not affiliated, data from DATA.GOV.HK.
- Ads in the MVP (the whole product bet is "fast and ad-free").

Audit shipped branding separately from source-data labels. Do not require a repo-wide zero-match
search for operator names. Verify source-specific reuse terms before release; attribution alone
does not establish permission. SPEC is the implementation authority; PLAN is historical context.

Attribution string (exact): `Data source: DATA.GOV.HK (Transport Department / KMB / LWB / Citybus / MTR / GMB open data). Unofficial app, not affiliated with any operator.`

## 7. How to work

> **待辦清單同自主度設定：見 `docs/RUNBOOK-AUTONOMOUS.md`（邊個 task 可以自動跑、邊個要人）。**

- Pick **one task** from `docs/TASKS-PHASE-0-1.md`, do it, stop, report. Do not chain tasks.
- Definition of done for every task:
  1. `npm run typecheck` passes
  2. `npm run lint` passes
  3. `npm test` passes (new logic has unit tests against a fixture)
  4. Commit with a conventional message (`feat:`, `fix:`, `test:`, `chore:`)
  5. Report: files changed, commands run, actual output, anything you could not verify
- Never claim something works if you did not run it. Say "not verified" instead.
- No new npm dependency without a one-line justification in the commit body.
- Match the design tokens in `docs/DESIGN.md`. If a visual decision is not covered there, ask.
- When a requirement is ambiguous: ask. Guessing costs more than asking.
