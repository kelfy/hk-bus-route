# Fixture Manifest

All fixtures captured **live** from production APIs on **2026-09-17 17:36 ** by NetGuru.
They are REAL responses (trimmed where noted) so Codex can develop and test offline.
**Codex sandbox has NO network access by default** - these fixtures are the only data source unless
`[sandbox_workspace_write].network_access = true` is set in `.codex/config.toml`.

| File | Source URL | Notes | Trimming |
|---|---|---|---|
| `kmb_route_list.json` | `https://data.etabus.gov.hk/v1/transport/kmb/route/` | 20 of 1600 route x bound x service_type entries | trimmed to 20 |
| `kmb_stop_list.json` | `https://data.etabus.gov.hk/v1/transport/kmb/stop` | 30 of 6741 stops | trimmed to 30 |
| `kmb_route_stop_1A_O.json` | `https://data.etabus.gov.hk/v1/transport/kmb/route-stop/1A/outbound/1` | FULL 35 stops, route 1A outbound svc 1 | - |
| `kmb_stop_detail.json` | `https://data.etabus.gov.hk/v1/transport/kmb/stop/A3ADFCDF8487ADB9` | single stop detail (Sau Mau Ping Central KT975) | - |
| `kmb_stop_eta.json` | `https://data.etabus.gov.hk/v1/transport/kmb/stop-eta/A3ADFCDF8487ADB9` | all routes ETA at one stop (KEY endpoint) | - |
| `kmb_route_eta.json` | `https://data.etabus.gov.hk/v1/transport/kmb/eta/A3ADFCDF8487ADB9/1A/1` | single route ETA at stop | - |
| `ctb_route_list.json` | `https://rt.data.gov.hk/v2/transport/citybus/route/CTB` | 20 of 408 CTB routes | trimmed to 20 |
| `ctb_route_stop.json` | `https://rt.data.gov.hk/v2/transport/citybus/route-stop/CTB/1/outbound` | first 10 route-stop rows for CTB route 1 | trimmed to 10 |
| `ctb_eta.json` | `https://rt.data.gov.hk/v2/transport/citybus/eta/CTB/001027/1` | CTB route 1 ETA at stop 001027 | - |
| `mtr_schedule_TML_TWW.json` | `https://rt.data.gov.hk/v1/transport/mtr/getSchedule.php?line=TML&sta=TWW` | Tuen Ma Line @ Tsuen Wan West, UP+DOWN | - |
| `mtr_lrt_600.json` | `https://rt.data.gov.hk/v1/transport/mtr/lrt/getSchedule?station_id=600&with_special=1` | Light Rail station 600, 1 of 2 platforms | 1 platform |
| `gmb_route_list.json` | `https://data.etagmb.gov.hk/route` | 15 routes per region (HKI/KLN/NT) | 15 per region |
| `gmb_stop.json` | `https://data.etagmb.gov.hk/stop/20000010` | single GMB stop | - |
| `gmb_stop_eta.json` | `https://data.etagmb.gov.hk/eta/stop/20000010` | GMB ETA at one stop | - |
