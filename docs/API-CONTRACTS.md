# API Contracts — verified live 2026-09-17

Original ETA samples were captured on **2026-09-17 around 13:37 HKT**.
Static lists and join fixtures were refreshed during the review; `fixtures/capture-index.json`
records exact UTC capture time, URL and trimming for each new capture.
Field lists are **exact** — taken from the real responses saved in `fixtures/`.
No authentication, no API key, no rate-limit header. Bus/GMB timestamps carry `+08:00`; MTR/LRT server times have no offset and must be parsed as HKT. Counts below describe original captures, not permanent API guarantees.

**Rule: if a field is not listed here and does not appear in `fixtures/`, do not use it.**

---

## 1. KMB / LWB — `https://data.etabus.gov.hk/v1/transport/kmb/…`

Wrapper for every response: `{ "type": string, "version": string, "generated_timestamp": ISO, "data": ... }`

### 1.1 Route list — `GET /route/` → `fixtures/kmb_route_list.json`
Returns **1600** entries (route × bound × service_type). **Official guidance: fetch once daily after 05:00 HKT** — repeating during the day returns stale data and wastes their bandwidth.

| Field | Type | Notes |
|---|---|---|
| `route` | string | e.g. `"1"`, `"1A"`, `"74B"` |
| `bound` | string | `"O"` = outbound, `"I"` = inbound |
| `service_type` | string | `"1"` normal; other values = special/mare service |
| `orig_en` / `orig_tc` / `orig_sc` | string | origin name, 3 languages |
| `dest_en` / `dest_tc` / `dest_sc` | string | destination name, 3 languages |

### 1.2 Stop list — `GET /stop` → `fixtures/kmb_stop_list.json`
**6741** stops.

| Field | Type | Notes |
|---|---|---|
| `stop` | string | opaque ID, e.g. `"A3ADFCDF8487ADB9"` |
| `name_en` / `name_tc` / `name_sc` | string | stop name (includes a pole code, e.g. `(KT975)`) |
| `lat` / `long` | **string** | decimal degrees — parse to number, do not assume numeric |

### 1.3 Single stop — `GET /stop/{stop_id}` → `fixtures/kmb_stop_detail.json`
Same shape as one row of 1.2, inside `data`.

### 1.4 Route-stop sequence — `GET /route-stop/{route}/{direction}/{service_type}`
→ `fixtures/kmb_route_stop_1A_O.json` (35 rows for route 1A outbound)
Path direction is `outbound` / `inbound`; payload `bound` is `O` / `I`.

| Field | Type | Notes |
|---|---|---|
| `route`, `bound`, `service_type` | string | |
| `seq` | string | **1-based, string** — convert to number for sorting |
| `stop` | string | stop ID → join to 1.2 |

### 1.5 ETA — `GET /stop-eta/{stop_id}` (PREFERRED) and `GET /eta/{stop_id}/{route}/{service_type}`
→ `fixtures/kmb_stop_eta.json` (6 rows), `fixtures/kmb_route_eta.json`

| Field | Type | Notes |
|---|---|---|
| `co` | string | `"KMB"` (LWB routes report as KMB here — see §7 gotcha 4) |
| `route` | string | |
| `dir` | string | `"O"` / `"I"` — equivalent to `bound` |
| `service_type` | number | **number here**, string in 1.1/1.4 |
| `seq` | number | stop sequence |
| `dest_en` / `dest_tc` / `dest_sc` | string | |
| `eta_seq` | number | 1, 2, 3 … the 3 next buses |
| `eta` | string \| **null** | ISO-8601 arrival. **`null` = no arrival estimate for this row → render `—`, never "0 min"; preserve remarks rather than infer why** |
| `rmk_en` / `rmk_tc` / `rmk_sc` | string | free text, often empty. Real example: `原定班次` / `Scheduled Bus` |
| `data_timestamp` | ISO | when the operator generated this ETA — use for the "updated Ns ago" indicator |

Query cadence: ETA refreshes every **1 minute** upstream. Poll no faster than every 30 s, and only for
the visible screen. A stop with no service returns `data: []`.

---

## 2. Citybus (CTB) — `https://rt.data.gov.hk/v2/transport/citybus/…`

Same wrapper as KMB.

| Endpoint | Fixture | Row fields |
|---|---|---|
| `GET /route/CTB` (408 routes) | `ctb_route_list.json` | `co`, `route`, `orig_tc/en/sc`, `dest_tc/en/sc`, `data_timestamp` |
| `GET /route-stop/CTB/{route}/{direction}` | `ctb_route_stop.json` | `co`, `route`, `dir`, `seq`, `stop`, `data_timestamp` |
| `GET /eta/CTB/{stop_id}/{route}` | `ctb_eta.json` | `co`, `route`, `dir`, `seq`, `stop`, `dest_tc/en/sc`, `eta`, `eta_seq`, `rmk_tc/en/sc`, `data_timestamp` |

Stop detail: `GET /stop/{stop_id}` → `fixtures/ctb_stop_*.json`, `data` object
with `stop`, `name_tc/en/sc`, `lat`, `long` (coordinate strings). IDs retain leading zeroes.
Route-stop path direction is `outbound` / `inbound`; payload `dir` is `O` / `I`.
Stop-wide ETA requires the local stop→route index and one request per route, with concurrency
limited to 3; filter each response by route identity/direction/stop sequence before grouping.

Full review capture: CTB route 47P lacks `orig_sc` and `dest_sc`; these fields are optional
in route-list schema only, with tc→sc fallback in the parser. Do not weaken required tc/en fields.

Additional live capture `ctb_eta_111_joint.json` (2026-09-19 05:49 HKT) records `eta: ""` for joint-service rows with `九巴時段` / `KMB Cycle` remarks. The CTB ETA schema accepts exactly an ISO timestamp, null or the empty string; both null and empty string normalise to an unknown arrival, preserving remarks. Whitespace and other text are still rejected. Static and ETA stop sequences can change across daily captures; never attach an estimate to a different occurrence.

Note: CTB uses `dir` (`"O"`/`"I"`) everywhere — there is no `bound` field.

---

## 3. MTR heavy rail — `https://rt.data.gov.hk/v1/transport/mtr/getSchedule.php?line={line}&sta={sta}`
→ `fixtures/mtr_schedule_TML_TWW.json` (Tuen Ma Line @ Tsuen Wan West)

```jsonc
{
  "sys_time": "2026-09-17 13:27:02",          // server time, "YYYY-MM-DD HH:MM:SS" (NO offset!)
  "curr_time": "2026-09-17 13:26:55",
  "data": {
    "TML-TWW": {                               // key = "{line}-{station}"
      "curr_time": "...", "sys_time": "...",
      "UP":   [ { "seq":"1", "dest":"TUM", "plat":"1", "time":"2026-09-17 13:26:55", "ttnt":"0", "valid":"Y", "source":"-" } ],
      "DOWN": [ ... ]
    }
  }
}
```

| Field | Notes |
|---|---|
| `ttnt` | **minutes to next train, as a string** — this is the number to display |
| `time` | scheduled arrival, `"YYYY-MM-DD HH:MM:SS"`, **no timezone offset → treat as HKT** |
| `valid` | `"Y"`/`"N"` — filter out `"N"` |
| `plat` | platform number |
| `UP` / `DOWN` | direction arrays; each has up to 4 trains |

Error envelope when a station has no service:
`{ "resultCode": 0, "error": { "errorCode": "NT-204", "errorMsg": "The contents are empty!" }, "status": 0 }`
→ handle as "no trains", **not** as a failure.

Line codes seen: `AEL`, `TCL`, `TML` (others: `TWL`, `KTL`, `ISL`, `EAL`, `SIL`, `TKL`, `DRL`).

---

## 4. MTR Light Rail — `https://rt.data.gov.hk/v1/transport/mtr/lrt/getSchedule?station_id={id}[&with_special=1]`
→ `fixtures/mtr_lrt_600.json`

```jsonc
{ "platform_list": [ { "platform_id": 2,
    "route_list": [ { "train_length":1, "arrival_departure":"D", "dest_en":"Tuen Mun Ferry Pier",
      "dest_ch":"屯門碼頭", "time_en":"14 mins", "time_ch":"14 分鐘", "route_no":"614",
      "special":0, "stop":0, "additionalInfo1":"", "routeRemarkEng2":"", "routeRemarkChi2":"" } ] } ],
  "status": 1, "system_time": "..." }
```

- **Pre-formatted strings**, not timestamps: `time_en` `"14 mins"` / `time_ch` `"14 分鐘"`; `"-"` when unknown.
- `arrival_departure`: `"A"` arriving / `"D"` departing. `special: 1` = special route (`additionalInfo1` explains).
- Only `en`/`ch` here — no `sc`. Map `ch` → both `tc` and `sc` fallback (see §7 gotcha 3).
- HTTP 429 = too many requests. Back off.

---

## 5. Green Minibus (GMB) — `https://data.etagmb.gov.hk/…`
Wrapper: `{ "type", "version", "generated_timestamp", "data" }`

| Endpoint | Fixture | Shape |
|---|---|---|
| `GET /route` | `gmb_route_list.json` | `data.routes` = `{ HKI: [codes], KLN: [...], NT: [...] }`, plus `data.data_timestamp` |
| `GET /route/{region}` | — | same but one region. Region ∈ `HKI`, `KLN`, `NT` (**case sensitive — lowercase returns HTTP 500**) |
| `GET /stop/{stop_id}` | `gmb_stop.json` | `data.coordinates.wgs84.{latitude,longitude}`, `data.coordinates.hk80`, `data.enabled`, `data.remarks_tc/sc/en`, `data.data_timestamp` |
| `GET /eta/stop/{stop_id}` | `gmb_stop_eta.json` | array of `{ route_id, route_seq, stop_seq, enabled, eta: [ {eta_seq, diff, timestamp, remarks_tc/sc/en} ] }`; disabled rows may instead carry `description_tc/sc/en` |

Additional verified join endpoints (official spec and captured payloads):
- `GET /route/{route_id}` → `gmb_route_<id>.json`: `data` is an array of route variants
  with `region`, `route_code`, `route_id`, `description_tc/sc/en`, `directions`, `data_timestamp`.
  Each direction has `route_seq`, `orig_tc/sc/en`, `dest_tc/sc/en`, `remarks_tc/sc/en`, `headways`, `data_timestamp`.
- `GET /stop-route/{stop_id}` → `gmb_stop_routes_20000010.json`: `data` rows contain
  `route_id`, `route_seq`, `stop_seq`, `name_tc/sc/en`. Names may differ by route occurrence;
  keep occurrence labels rather than invent one universal station name.
- `GET /route-stop/{route_id}/{route_seq}`: official spec supports `data.route_stops` rows
  `{stop_seq, stop_id, name_tc/sc/en}` and `data.data_timestamp`; no captured fixture yet,
  so capture before implementing full GMB route browsing.

Inner ETA `timestamp` is absolute arrival, `diff` is provider-relative minutes; remarks are nullable.
Use wrapper `generated_timestamp` as observation time because an ETA row has no `data_timestamp`.
Join ETA `(route_id, route_seq)` to route directions for destination and `(route_id, route_seq, stop_seq)`
to stop-route names. `GET /stop/{id}` supplies coordinates, not a name or ID (ID is request context).

GMB route identity is **`route_id` (number) + `route_seq`** — not a route code string. Route codes are
only unique within a region, so always display region + code.

---

## 6. Ferries (HKKF — Hong Kong & Kowloon Ferry)
Dataset exists on DATA.GOV.HK (3 JSON + 2 CSV) but **was not verified in this capture**. Phase 3 — ask
before implementing.

---

## 7. Cross-provider gotchas (these cause real bugs)

1. **Null ETA means no estimate for that row, not "now".** `eta: null` → render `—`. Never `0 分鐘`.
2. **`seq` / `service_type` / `lat` / `long` arrive as strings** in KMB static payloads;
   KMB ETA seq/service_type are numeric, MTR `ttnt` is string, CTB coordinates are strings. Normalise in the adapter; the domain model uses numbers.
3. **No `sc` (simplified) for MTR Light Rail** — fall back `ch` → `sc`.
4. **LWB routes are delivered inside the KMB dataset** (`co: "KMB"`), including the stop list and ETAs.
   Do not build a separate LWB adapter or a separate LWB fetch. Attribute as "KMB / LWB".
5. **MTR schedule timestamps have no timezone offset** (`"2026-09-17 13:26:55"`). Parse as HKT.
6. **Empty is normal.** `data: []` (no bus), `NT-204` (no train), `eta: []` (GMB route not running now)
   are all valid states that need an empty-state UI — none of them are errors.
7. **Never sum or "improve" ETAs.** Display what the operator published, plus its `data_timestamp`.
   We are not an authority on bus location.
8. KMB static lists use a daily version, refreshed after 05:00 HKT. Phase 1 uses the local
   repository and bootstrap snapshot; later a Worker owns shared refresh (SPEC §5–7).

---

## 8. Canonical domain model (target shape for all adapters)

```ts
type Lang = 'tc' | 'sc' | 'en';
type Operator = 'KMB' | 'LWB' | 'CTB' | 'MTRBUS' | 'MTR' | 'LRT' | 'GMB';

interface LocalisedText { tc: string; sc: string; en: string }

interface Stop {
  id: string;                      // provider-scoped, namespaced: "kmb:A3ADFCDF8487ADB9"
  operator: Operator;
  name: LocalisedText;
  lat: number; long: number;
}

interface Eta {
  operator: Operator;
  routeCode: string;               // display code, e.g. "1A", "614"
  destination: LocalisedText;
  stopId: string;                  // provider-namespaced, from request context if absent
  routeId: string;                 // stable canonical route identity, see rules below
  serviceType?: number;           // KMB variant
  region?: 'HKI' | 'KLN' | 'NT'; // GMB
  providerRouteId?: number;        // GMB numeric route_id
  routeSequence?: number;         // GMB route_seq
  stopSequence?: number;          // upstream seq / stop_seq, not arrival order
  arrivalSequence: number;        // upstream eta_seq / train seq
  arrivalAt: string | null;        // timestamp-based operators only, ISO with +08:00
  reportedMinutes: number | null; // MTR ttnt / LRT time_en / GMB diff; null for KMB/CTB
  observedAt: string;             // explicit provider observation timestamp, HKT-normalised
  remark: LocalisedText | null;    // e.g. 原定班次 / Scheduled Bus
  dataTimestamp: string | null;
  platform?: string;               // MTR only
  direction?: string;              // "O"/"I"/"UP"/"DOWN"
}
```

Persist raw arrival/observation data, never a display countdown. Inject `now` at render/use-case time.
- Route identities: `kmb:<code>:<O|I>:<serviceType>` (LWB shares KMB source),
  `ctb:<code>:<O|I>`, `mtr:<line>:<UP|DOWN>:<destination>`,
  `lrt:<route>:<platform>:<destination>`, `gmb:<region>:<route_id>:<route_seq>`.
- ETA identity: `(stopId, routeId, stopSequence, arrivalSequence)`; preserve repeated stop occurrences.
- `Route` is `{id, operator, code, direction, origin: LocalisedText, destination: LocalisedText,
  serviceType?, region?, providerRouteId?, routeSequence?}`. Code alone is not a key.
- Parser context includes requested stop/line and static join tables; `parse(raw, context)` is allowed.
  Missing required joins produce a typed incomplete-static-data error, never invented names.
- MTR preserves published `ttnt` and scheduled `time`; its display countdown ages `ttnt`
  from `curr_time`. LRT ages parsed `time_en` from `system_time` without claiming a precise arrival.
- Bus/GMB display countdown derives from the absolute arrival. SPEC §4 governs stale/expiry.

Primary references: [GMB official specification](https://data.etagmb.gov.hk/static/GMB_ETA_API_Specification.pdf)
and the URLs recorded in the fixture manifest. Unknown status codes are errors, not empty service.

## MTR bus / feeder bus — independent `MTRBUS` source (added at owner request)

Official ETA dataset: https://data.gov.hk/tc-data/dataset/mtr-mtr_bus-mtr-bus-eta-data
Dictionary v1.19 / specification v1.13 (2026-03-01) are linked there. These are separate from heavy rail `MTR` and light rail `LRT`.

ETA: POST `https://rt.data.gov.hk/v1/transport/mtr/bus/getSchedule`, JSON body `{ "language": "zh", "routeName": "K12" }`. No API key. Decode with `mtrBusEtaSchema`; captured full responses for all 26 CSV route codes are in fixtures with exact request bodies and capture provenance. The provider's ten-second dataset publication frequency is distinct from our visible-screen thirty-second polling.

`npm run smoke` includes this POST request and validates the response structure without changing fixtures. `npm run smoke -- --save` remains the explicit fixture-refresh path and records the method/body in capture provenance.

Static routes/stations: official `https://opendata.mtr.com.hk/data/mtr_bus_routes.csv` and `https://opendata.mtr.com.hk/data/mtr_bus_stops.csv`, linked from the MTR routes/fares dataset. CSV BOM/quoting/CRLF are decoded before Zod validation. Join via `REFERENCE_ID` + `DIRECTION`; retain `LINE_UP`/`LINE_DOWN` as the exact per-direction ETA `lineRef`. Route identity is `mtrbus:{REFERENCE_ID}:{O|I}`, stop identity `mtrbus:{STATION_ID}`. Special variants share the public code, retain distinct reference IDs/line references, and never borrow another variant's estimates. No special timetable is promised when its API has no service.

Captured differences from examples: `routeStatusTime` uses `yyyy/MM/dd HH:mm` (also accept documented hyphen dates); offsets are explicitly HKT, never device timezone. `footerRemarks` can be null. Departure seconds can be negative (already departed); unknown/negative/explicitly departed observations render —; a combined arriving/departed label with non-negative seconds is a valid due estimate. An empty arrival label can indicate departure-only data with `108000` seconds; use the departure field only when a departure label exists, mark it as departure time, and never show the placeholder as a thirty-hour arrival. Anchor relative seconds at response receipt; preserve the original minute-precision server timestamp for freshness, so revalidation cannot make an old source fresh. Captured test parsing uses an explicit clock.

`status:"0"` is an error/alert flag: captured responses can still contain valid predictions and a system-testing disclaimer. Preserve this warning; do not claim those are verified bus GPS observations. Preserve `isScheduled` and suspended/empty states. Valid captured routes can return an empty station array or omit inactive variant stations: an indexed station then has no supplied predictions, not a fabricated ETA or an HTTP failure. Official station CSV K73 inbound skips sequence 6; canonical UI positions follow the fifteen sorted real records, without inventing a missing station. Repeated station IDs with the same coordinates may have optional interchange suffixes; retain the first official label. Conflicting coordinates, missing reference joins or duplicated positions fail validation.
