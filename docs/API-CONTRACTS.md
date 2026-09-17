# API Contracts — verified live 2026-09-17

Every payload below was captured from production on **2026-09-17 17:36 NZST (13:36 HKT)**.
Field lists are **exact** — taken from the real responses saved in `fixtures/`.
No authentication, no API key, no rate-limit header. All timestamps are ISO-8601 with `+08:00`.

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

### 1.4 Route-stop sequence — `GET /route-stop/{route}/{bound}/{service_type}`
→ `fixtures/kmb_route_stop_1A_O.json` (35 rows for route 1A outbound)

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
| `eta` | string \| **null** | ISO-8601 arrival. **`null` = no further bus / last bus departed → render `—`, never "0 min"** |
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
| `GET /route-stop/CTB/{route}/{dir}` | `ctb_route_stop.json` | `co`, `route`, `dir`, `seq`, `stop`, `data_timestamp` |
| `GET /eta/CTB/{stop_id}/{route}` | `ctb_eta.json` | `co`, `route`, `dir`, `seq`, `stop`, `dest_tc/en/sc`, `eta`, `eta_seq`, `rmk_tc/en/sc`, `data_timestamp` |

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
  "status": 0, "system_time": "..." }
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
| `GET /eta/stop/{stop_id}` | `gmb_stop_eta.json` | array of `{ route_id, route_seq, stop_seq, enabled, eta: [ {eta_seq, eta, ...} ] }` |

GMB route identity is **`route_id` (number) + `route_seq`** — not a route code string. Route codes are
only unique within a region, so always display region + code.

---

## 6. Ferries (HKKF — Hong Kong & Kowloon Ferry)
Dataset exists on DATA.GOV.HK (3 JSON + 2 CSV) but **was not verified in this capture**. Phase 3 — ask
before implementing.

---

## 7. Cross-provider gotchas (these cause real bugs)

1. **Null ETA means "no more buses", not "now".** `eta: null` → render `—`. Never `0 分鐘`.
2. **`seq` / `service_type` / `lat` / `long` / `ttnt` arrive as strings** in KMB payloads but as
   numbers in others. Normalise in the adapter; the domain model uses numbers.
3. **No `sc` (simplified) for MTR Light Rail** — fall back `ch` → `sc`.
4. **LWB routes are delivered inside the KMB dataset** (`co: "KMB"`), including the stop list and ETAs.
   Do not build a separate LWB adapter or a separate LWB fetch. Attribute as "KMB / LWB".
5. **MTR schedule timestamps have no timezone offset** (`"2026-09-17 13:26:55"`). Parse as HKT.
6. **Empty is normal.** `data: []` (no bus), `NT-204` (no train), `eta: []` (GMB route not running now)
   are all valid states that need an empty-state UI — none of them are errors.
7. **Never sum or "improve" ETAs.** Display what the operator published, plus its `data_timestamp`.
   We are not an authority on bus location.
8. KMB route list must be **fetched once daily, not per user session** — the backend worker owns this.

---

## 8. Canonical domain model (target shape for all adapters)

```ts
type Lang = 'tc' | 'sc' | 'en';
type Operator = 'KMB' | 'LWB' | 'CTB' | 'MTR' | 'LRT' | 'GMB';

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
  minutes: number | null;          // derived from timestamp-now, floor; null = no service
  arrivalAt: string | null;        // ISO-8601 with offset
  seq: number;                     // 1,2,3 = the next three
  remark: LocalisedText | null;    // e.g. 原定班次 / Scheduled Bus
  dataTimestamp: string | null;
  platform?: string;               // MTR only
  direction?: string;              // "O"/"I"/"UP"/"DOWN"
}
```

`minutes` is **derived at render time** from `arrivalAt`, never stored, never cached.
