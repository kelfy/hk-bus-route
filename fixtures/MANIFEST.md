# Fixture Manifest

Original ETA fixtures: live capture 2026-09-17 around 13:37 HKT. Review refreshes are recorded
in `capture-index.json` (exact UTC time and URL). Unlisted original samples retain their original timestamps.
Unit tests are offline; network permissions depend on the active session. Fixed ETA samples require
an injected clock (KMB demo: 2026-09-17T13:37:00+08:00). Never silently serve them as live production data.
Static lists now contain full KMB stops/routes and CTB routes, but route sequences cover selected
examples only. The separate full-network production bootstrap now lives in `assets/data/bus-bootstrap.json`, with endpoint/time provenance in its adjacent manifest; fixture data is never promoted as live production.

| File | Source URL | Notes | Trimming |
|---|---|---|---|
| `kmb_route_list.json` | `https://data.etabus.gov.hk/v1/transport/kmb/route/` | full route x bound x service_type list | full |
| `kmb_stop_list.json` | `https://data.etabus.gov.hk/v1/transport/kmb/stop` | full stop list | full |
| `kmb_route_stop_1A_O.json` | `https://data.etabus.gov.hk/v1/transport/kmb/route-stop/1A/outbound/1` | FULL 35 stops, route 1A outbound svc 1 | - |
| `kmb_stop_detail.json` | `https://data.etabus.gov.hk/v1/transport/kmb/stop/A3ADFCDF8487ADB9` | single stop detail (Sau Mau Ping Central KT975) | - |
| `kmb_stop_eta.json` | `https://data.etabus.gov.hk/v1/transport/kmb/stop-eta/A3ADFCDF8487ADB9` | all routes ETA at one stop (KEY endpoint) | - |
| `kmb_route_eta.json` | `https://data.etabus.gov.hk/v1/transport/kmb/eta/A3ADFCDF8487ADB9/1A/1` | single route ETA at stop | - |
| `ctb_route_list.json` | `https://rt.data.gov.hk/v2/transport/citybus/route/CTB` | full CTB route list | full |
| `ctb_route_stop.json` | `https://rt.data.gov.hk/v2/transport/citybus/route-stop/CTB/1/outbound` | full outbound route 1 stop sequence | full |
| `ctb_eta.json` | `https://rt.data.gov.hk/v2/transport/citybus/eta/CTB/001027/1` | CTB route 1 ETA at stop 001027 | - |
| `mtr_schedule_TML_TWW.json` | `https://rt.data.gov.hk/v1/transport/mtr/getSchedule.php?line=TML&sta=TWW` | Tuen Ma Line @ Tsuen Wan West, UP+DOWN | - |
| `mtr_lrt_600.json` | `https://rt.data.gov.hk/v1/transport/mtr/lrt/getSchedule?station_id=600&with_special=1` | Light Rail station 600, 1 of 2 platforms | 1 platform |
| `gmb_route_list.json` | `https://data.etagmb.gov.hk/route` | 15 routes per region (HKI/KLN/NT) | 15 per region |
| `gmb_stop.json` | `https://data.etagmb.gov.hk/stop/20000010` | single GMB stop | - |
| `gmb_stop_eta.json` | `https://data.etagmb.gov.hk/eta/stop/20000010` | GMB ETA at one stop | - |

## Added review captures

- `ctb_route_stop_1_I.json`: full CTB 1 inbound sequence.
- `ctb_stop_*.json`: full stop-detail responses for every unique stop in CTB 1 both directions.
- `gmb_route_<id>.json`: details/directions for every route_id in the original GMB stop ETA.
- `gmb_stop_routes_20000010.json`: per-route-occurrence station names for the sample GMB stop.
- `capture-index.json`: capture provenance metadata, NOT a provider payload.

No ETA for mockup-only 11C/11K or second pinned stop is claimed. Phase 1 demo uses the captured
1A stop and CTB 1 stop 001027. Synthetic null/empty/disabled/error fixtures live in test code and
are explicitly derived, not live captures.

## A11 route-map captures

- `ctb_a11/route_stop_I.json`: full 22-stop CTB A11 inbound sequence, captured from `https://rt.data.gov.hk/v2/transport/citybus/route-stop/CTB/A11/inbound`. Airport Ground Transportation Centre → North Point Ferry Pier.
- `ctb_a11/stop_*.json`: all 22 stop-detail payloads from `https://rt.data.gov.hk/v2/transport/citybus/stop/{stop_id}`. No trimming.
- `ctb_a11/capture-index.json`: exact source URLs and UTC capture times; provenance only. No new ETA payload was captured. Route-screen arrival minutes are explicitly synthetic UI examples.

## Joint-service ETA capture

`ctb_eta_111_joint.json`: untrimmed Citybus route 111 response at stop 001027; exact capture provenance in `capture-index.json`. Empty-string estimates preserve `九巴時段` / `KMB Cycle` remarks and render unknown arrivals.

### MTR bus captures (2026-09-19 HKT)
`mtr_bus_routes.csv` and `mtr_bus_stops.csv` are complete, unmodified official CSV responses. `mtr_bus_eta_K12.json` plus `mtr_bus/{route-code}.json` cover all 26 published route codes, each an untrimmed POST response. Exact URL/body/capture times are in `capture-index.json`. These are offline test/development captures, never fallback responses for a live request. The separate production raw-CSV asset is validated at load time and compared to the originals offline. K12 fixture ETA uses its own captured server clock; other displayed operator fixtures keep their original clocks. Empty/suspended/alert cases are real observations; derived corrupt cases remain in tests only.
