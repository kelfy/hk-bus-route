# DESIGN.md — "Calm Transit Board"

Visual identity for hkbus-eta. **This app must not look like any operator's official app.**
Every value below is a hard spec: implement tokens from §2–§6, do not improvise.

---

## 1. The anti-design: what we are deliberately NOT doing

The official KMB app (the reference product users complain about) looks like this. **Never ship any of it:**

| ❌ Forbidden | Why |
|---|---|
| White/light background with saturated red + yellow brand accents | It reads as KMB-owned. Our palette is ink + mint (§2). |
| Full-width ad banners / interstitials / "sponsored" rows | The product bet is *fast and ad-free*. Ads are banned in the MVP. |
| Dense single-line rows of tiny grey text (route, dest, time all at 12pt) | Our hierarchy is countdown-first (§5). |
| Red route-number chips mimicking bus-stop signage | Trademark-adjacent. Route codes use the neutral pill (§4). |
| "Please update to continue" nag dialogs | Auto-update via EAS; never block the user. |
| Bottom tab bar with 5+ items and a "更多" junk drawer | 3 tabs max (§7). |
| Modal splash ads, animated banners, promotional cards | Banned. |

Sanity check before you commit any screen: *"Could a user mistake this for the official operator app?"*
If yes, it is wrong.

---

## 2. Colour tokens

Dark-first (transit = street = night + glare). Light mode is a mirror, not an afterthought.

```ts
// src/ui/tokens/color.ts
export const color = {
  // surfaces (dark — default)
  bg:            '#0B1015',  // near-black ink, cool
  surface:       '#141A21',  // cards
  surfaceRaised: '#1B232C',  // sheets, pressed states
  border:        '#26303B',  // 1px hairlines
  // text
  textPrimary:   '#F2F6F8',
  textSecondary: '#9BAAB8',
  textMuted:     '#63737F',
  // action
  accent:        '#2BD9A3',  // mint — our signature. NOT in any operator's palette.
  accentInk:     '#04211A',  // text on accent
  // semantic (status only — never brand)
  soon:          '#FFC64D',  // arriving in < 3 min (amber)
  live:          '#2BD9A3',  // active / live indicator
  warn:          '#FF8A5B',  // delay / service note
  danger:        '#FF5D6C',  // errors
  // light mode mirror (bg/surface/text inverted; accent/status unchanged)
  light: { bg:'#F6F8FA', surface:'#FFFFFF', surfaceRaised:'#EDF1F4', border:'#DDE4EA',
           textPrimary:'#0B1015', textSecondary:'#55636F', textMuted:'#8A98A5' },
} as const;
```

Rules:
- **Operator colours are never used to identify an operator.** Operator identity = text label in a
  neutral chip (§4). Colour only ever communicates *time* (soon / normal) or *state* (live / stale / error).
- Accent covers ≤ 10 % of any screen. It marks the single most important number on the screen.

## 3. Typography

```
Display / numerics : SF Pro Rounded  — weight 700, tabular figures, Dynamic Type
Body               : SF Pro Text (iOS) / Roboto (Android, via expo-font fallback)
Chinese            : system (PingFang HK / Noto Sans HK) — never set a custom Latin font on CJK
```
Scale (sp): `32 / 28 / 22 / 17 / 15 / 13 / 11` with `displayCountdown: 56` for the hero countdown.
**All numerals use tabular figures** (`fontVariant: ['tabular-nums']`) so countdowns don't jitter.
Chinese copy: one step smaller than the English equivalent and `lineHeight: 1.4`.

## 4. Components (build these in `src/ui/` first)

| Component | Spec |
|---|---|
| `RoutePill` | Rounded rect 10pt radius, `surfaceRaised` bg, `textPrimary`, 15pt semibold, monospace-ish tracking. Width fits content, min 44pt. |
| `OperatorChip` | 11pt uppercase, `textSecondary`, 1px `border`, pill, height 20. Text only: `KMB`, `LWB`, `CTB`, `MTR`, `LRT`, `GMB`; factual source labels are permitted. |
| `Countdown` | The hero. `56pt`/`tabular`, `textPrimary`; `< 3 min` → `soon`. Suffix `分` / `min` at 15pt `textSecondary`. `null` or expired ETA → `—`; stale cache must not claim LIVE or Due (SPEC §4). |
| `EtaRow` | Height 64pt. Layout: `RoutePill` · destination (2-line clamp, 15pt) · `Countdown` right-aligned. `remark` → `RemarkChip` under destination. |
| `RemarkChip` | 11pt, `warn` text, `warn` 12 % bg, radius 6. E.g. 原定班次 / Scheduled Bus. |
| `StopCard` | `surface`, radius 20, padding 16, 1px `border`. Title 17pt semibold + walking distance 13pt `textMuted` on the right. Contains up to 3 `EtaRow`s. |
| `FreshnessLine` | 11pt `textMuted` under the card: `更新於 12 秒前` / `Updated 12s ago`. Turns `warn` past 120 s. |
| `EmptyState` | Illustration-free. 15pt `textSecondary` + one action button. Copy: `此站暫無班次` / `No service right now`. |
| `OfflineBanner` | Full-width, `surfaceRaised`, 13pt, shows `暫無網絡 · 顯示已儲存資料` / `Offline · showing saved data`. |
| `LiveDot` | 8pt `live`, slow 2 s pulse (disabled under Reduce Motion). Used only while Live Activity is running. |

Skeletons: 3 grey `surfaceRaised` rows with a 1.2 s shimmer — never a centred spinner.

## 5. Screen inventory & hierarchy

1. **Home** — greeting-free. Top: a search field (`搜尋路線、車站 / Search routes, stops`). Below: pinned
   `StopCard`s. **One accent moment per card: the nearest countdown.**
2. **Stop Detail** — the hero screen. Stop name (22pt) + distance, big countdown for the *next* bus,
   then up to 3 arrivals total per route identity, including the hero arrival. Sticky header with the 30 s refresh indicator. Phase 1 action: pin. Live Activity and walking directions are later-phase actions.
3. **Search** — three modes: route code (`1A`), stop name, or `A → B` journey. Route/stop search is instant and local. `A → B` journey search is later phase.
4. **Route Detail** — vertical route line with a dot per stop (our own minimal treatment: 2pt line,
   6pt dots, `accent` for the selected stop). Bottom sheet with the 3 next buses at the selected stop.
5. **Nearby** — MapLibre, dark map style, our pins only (rounded square, 28pt, `surface` + accent ring).
6. **About / Data sources** — mandatory attribution (§9) + open-source licences + "not affiliated" text.
7. **Settings** — language (tc/sc/en/system), theme, big-text mode, refresh cadence, haptics.

## 6. Motion

- Countdown ticks: **no animation on digit change** (jitter is noise). Only a subtle opacity shift
  when the value crosses 3 min.
- Route → detail transitions: shared-element on the `RoutePill` + card, 220 ms `ease-out`.
- Pull-to-refresh: our own indicator — a thin `accent` arc, no bounce overshoot.
- Reduce Motion: kill all transforms, keep opacity fades ≤ 150 ms.

## 7. Layout rules

- Phase 1: **Home · Settings**; add **Nearby** in its later phase. 3 tabs maximum. Search is a persistent field on Home, not a tab.
- Safe areas respected; no content under the Dynamic Island; bottom inset ≥ 34pt.
- Card spacing 12pt; screen gutter 16pt; section gaps 24pt.
- Every tappable row ≥ 44pt tall. Max content width on tablets: 640pt, centred.
- **Big-text mode**: multiplies body sizes ×1.35 and collapses `StopCard`s to 2 rows. Must remain
  usable at Dynamic Type AX3.

## 8. Localisation

- No hardcoded user-facing string anywhere. `src/i18n/{tc,sc,en}.ts`, keyed, `tc` is the default.
- Operator-supplied names come from the payload (`*_tc` / `*_sc` / `*_en`) — never translate them.
- CTB route-list simplified origin/destination may be absent (47P review capture): fall back to tc.
- LRT has no `sc`: fall back `ch` → `sc` (documented in `docs/API-CONTRACTS.md` §7).
- Units: `分` / `分钟` / `min`. Dates: `HKT` explicitly labelled in the About screen only.

## 9. Attribution (required, exact text)

`About / Data sources` screen, and a one-line footer on Stop Detail:

> Data source: DATA.GOV.HK (Transport Department / KMB / LWB / Citybus / MTR / GMB open data). Unofficial app, not affiliated with any operator.

Canonical English attribution above must match AGENTS.md verbatim. Localised companion text:
- tc: 資料來源：DATA.GOV.HK（運輸署／九巴／龍運／城巴／港鐵／綠色小巴開放數據）。本應用並非官方應用，與任何營運商無關。
- sc: 资料来源：DATA.GOV.HK（运输署／九巴／龙运／城巴／港铁／绿色小巴开放数据）。本应用并非官方应用，与任何营运商无关。
About lists which sources are currently supported and their terms links; names in this statement
do not imply all later-phase operators are already available.

## 10. Deliverable for the design task

The existing combined `mockups/home-stop-detail.html` is the visual reference (illustrative data, not API evidence). Phase 1 omits Nearby, distances and later-phase action buttons. Before feature work, produce `mockups/` static HTML for **Home** and **Stop Detail** using these
tokens, and a screenshot. The human approves the look, then Phase 1 code follows it.
