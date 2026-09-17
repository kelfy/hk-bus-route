> 2026-09-17 review update: 本文件為歷史產品構想。實作、MVP 範圍、ETA 過期、API transport、widget 驗收以 SPEC.md 為準；估算及審批／法律結論唔係保證。

# 計劃書：類「App1933 - KMB/LWB」iOS 應用程式（獨立自建版）

**日期：** 2026-09-17（NZST）
**撰寫：** Alex（NetGuru 虛擬運營官）
**委託人：** Kelvin Lai / NetGuru
**參考對象：** APP 1933 - KMB/LWB（九龍巴士 1933 有限公司）— Google Play 5M+ 下載、iOS 版 1.7★ / 18k 評論

---

## 0. 執行摘要（TL;DR）

| 問題 | 答案 |
|---|---|
| Codex 做唔做得到？ | **做得到功能對等的約 85%**（UI、API 整合、離線快取、Widget、Live Activity、通知、測試、CI） |
| 做唔到嘅係 | 品牌／設計資產、KMB 專有數據（載客量、club1933、廣告）、Apple 帳號與審批往來、法律判斷 |
| 1:1 複製原 App？ | **唔建議，唔可行**。商標侵權 + App Store 4.3(a) Spam 條款會直接 reject，最壞情況封 developer account |
| 建議路線 | 用**政府/營運商開放數據**做一個**獨立品牌、功能更強**嘅跨營運商 ETA App |
| 數據底盤 | ✅ 今日已全部實測通過（KMB/LWB、城巴、港鐵重鐵、輕鐵、綠色小巴）— 全部免費、免 key |
| 工作量估算 | MVP **1.5–2 週**；完整版 **9–11 週**（單人 + Codex，比傳統開發快約 40–50%） |
| **技術棧建議** | **Expo (React Native) SDK 57 / TypeScript** — 一套 code 出 iOS + Android。**唔係 Electron**：Electron 官方只出 macOS／Windows／Linux binary，完全冇 iOS／Android |
| 環境狀況 | 你部機已裝 **Xcode 26.0.1 / Swift**；**Codex CLI 未安裝**（要 `npm install -g @openai/codex`，而且要在 git repo 內跑） |

---

## 1. 已實測嘅數據底盤（2026-09-17 實測，非假設）

所有 API 都係 **HTTPS、免費、免註冊、免 API key**，回應格式 JSON。

| 營運商 | API Base / Endpoint | 實測結果 | 規模 |
|---|---|---|---|
| 九巴 + 龍運 (KMB/LWB) | `https://data.etabus.gov.hk/v1/transport/kmb/route/` | ✅ 真實數據 | **1,600** 條 route×方向×服務類型 |
| 同上 | `/v1/transport/kmb/stop` | ✅ | **6,741** 個車站 |
| 同上 | `/v1/transport/kmb/route-stop/{route}/{bound}/{service_type}` | ✅ 1A 出九龍 35 個站 | — |
| 同上 | `/v1/transport/kmb/eta/{stop_id}/{route}/{service_type}` | ✅ 有真實到站時間 | — |
| 同上 | `/v1/transport/kmb/stop-eta/{stop_id}` | ✅ 一個站全部路線（6班） | — |
| 城巴 (CTB) | `https://rt.data.gov.hk/v2/transport/citybus/route/CTB` | ✅ | **408** 條路線 |
| 城巴 | `/v2/transport/citybus/eta/CTB/{stop_id}/{route}` | ✅ | — |
| 港鐵重鐵 (MTR) | `https://rt.data.gov.hk/v1/transport/mtr/getSchedule.php?line={line}&sta={sta}` | ✅ AEL／TCL／TML 都測到真實班次（TWW、HUH、HOK、TSY） | 全線 |
| 港鐵輕鐵 (LRT) | `https://rt.data.gov.hk/v1/transport/mtr/lrt/getSchedule?station_id={id}` | ✅ station_id=600 有真實班次 | 全線 |
| 綠色小巴 (GMB) | `https://data.etagmb.gov.hk/route` `/route/{region}` `/stop/{id}` `/eta/stop/{id}` | ✅ 真實 ETA | 3 區全線 |
| 渡輪 (港九小輪 HKKF) | data.gov.hk dataset（3 JSON + 2 CSV） | ⚠️ 未實測（Phase 3 驗） | — |

**實測樣本（真實抓取，用作驗收基準）：**
```json
// GET /v1/transport/kmb/stop-eta/A3ADFCDF8487ADB9 （中秀茂坪 KT975）
{"co":"KMB","route":"1A","dir":"O","service_type":1,"seq":1,
 "dest_tc":"尖沙咀碼頭","eta_seq":1,"eta":"2026-09-17T13:26:00+08:00",
 "data_timestamp":"2026-09-17T13:25:48+08:00"}
```

**使用限制（官方註明）：**
- ETA 每 **1 分鐘**更新一次；路線／車站靜態數據每日更新。
- 官方建議：路線列表**每日 05:00（HKT）後只抓一次**，重複抓唔會更新，屬資源浪費。
- 冇 SLA、冇 uptime 保證 → 必須自建 cache + 監控 + adapter 層隔離。

---

## 2. 原 App 功能拆解：邊啲做得到、邊啲做唔到

| # | App1933 功能 | 數據來源 | Codex 做得？ | 難度 | 備註 |
|---|---|---|---|---|---|
| 1 | 一 APP 睇晒（巴士／小巴／渡輪／航班） | 政府開放數據 + 機管局航班 API | ✅ | 中 | 純整合問題 |
| 2 | 預計到站時間（未來 3 班） | KMB ETA API | ✅ | 低 | 核心功能，最快做得到 |
| 3 | 智能搵路線（點到點） | 需自建 GTFS graph + routing | ✅ | **中高** | Dijkstra/A* + 轉乘 heuristic；最花時間 |
| 4 | 落車時間／路面擠塞預測 | 運輸署行車速度數據 | ✅ | **高** | 要歷史數據 + 簡單模型，唔會同官方一樣準 |
| 5 | club1933 會員積分 | ❌ KMB 專有後台 | ❌ | — | 可做自家積分制度，但要後端 + 支付 + 法務 |
| 6 | 九巴遊戲室 | 自建 | ✅ | 低 | 同巴士無關，純 retention 工具 |
| 7 | 實時載客量 | ❌ KMB 專有（車上感應器） | ❌ | — | 替代方案：歷史擁擠統計 + 用戶眾包回報 |
| 8 | 鄰近路線 | 座標 + geospatial query | ✅ | 低 | — |
| 9 | 落車提示（到站前通知） | CoreLocation geofence | ✅ | 中 | 要注意電池用量（官方都有註明） |
| 10 | 收藏車站 | 本地 SQLite | ✅ | 低 | — |
| 11 | 廣告 | AdMob / 自家 | ✅ | 低 | 但見第 5 節：建議反其道而行 |

---

## 3. Codex 可行性評估（老實話）

### ✅ Codex 做得到（技術層，佔整體約 85%）
- SwiftUI 全套 UI + MVVM／TCA 架構
- API client（async/await + retry + backoff + timeout）
- 多營運商 adapter 層 + 統一 domain model
- SQLite 離線快取（路線／車站可完全離線搜）
- WidgetKit（車站 widget）+ ActivityKit（Live Activity / Dynamic Island 倒數）
- MapKit 地圖、CoreLocation geofence 落車提示
- XCTest / swift-testing 單元測試 + snapshot test + mock API fixtures
- GitHub Actions CI、fastlane / Xcode Cloud 上 TestFlight
- App Store 文案草稿、私隱政策草稿
- 反過來：Codex 可以**幫你 review KMB 開放數據嘅 API spec**，一晚上生成 adapter

### ❌ Codex 做唔到（要人或要錢）
- **品牌資產**：App icon、色系、字體、命名（要設計師／你決定）
- **專有數據**：實時載客量、club1933、廣告排期 — 冇 API 就冇得做
- **Apple 帳號與流程**：Developer Program 申請、憑證、App Store Connect 設定、TestFlight 團隊、審批往來、被拒上訴
- **法律判斷**：商標風險、私隱標籤、開放數據授權解讀
- **香港本地判斷**：路線命名習慣、ETA 顯示邏輯（「-」＝尾班車已過）、特別班次處理
- **上架後運維**：客服、API 變更跟進、iOS 新版適配

### ⚙️ 環境現況（實測）
```
Xcode 26.0.1 (Build 17A400)  ✅ 已安裝
Swift                        ✅ 可用
node / npm                   ✅ (v via ~/.hermes/node)
codex CLI                    ❌ 未安裝 → npm install -g @openai/codex
```
> Codex 強制要求在 **git repo** 內執行；建議 `codex exec --sandbox workspace-write "<task>"` 模式。

**結論：** Codex 可以將「零到可上 TestFlight 嘅 beta」由 6–8 週壓到 **2–3 週**，但唔可以代替 product decision、設計同法律。

---

## 4. 法律與 App Store 風險（這節最重要，唔可以跳）

| 風險 | 條款 / 依據 | 影響 | 對策 |
|---|---|---|---|
| **商標侵權** | App Store Guideline **5.2.1**（唔可以用其他公司名／logo）＋香港商標註冊 | 應用被下架 + 律師信 | 完全自研品牌；禁止冒充官方、使用營運商品牌作 App 名或複製 logo／品牌視覺。營運商名稱可作中性資料來源標示；授權條款要逐項核實 |
| **4.3(a) Spam 被拒** | App Review 慣用語：*"your app shares a similar binary, metadata, and/or concept as apps previously submitted by a third party"* | 上唔到架 | 必須有**明顯差異化功能** + 明確標示「非官方」 |
| **抄襲** | Guideline 引言：*"copy another developer's work"* → 移出 App Store 並**開除 Apple Developer Program** | 失去整個開發者身份 | 唔好 scrape 原 App／反編譯／1:1 抄 UI |
| **開放數據授權** | data.gov.hk — 知識產權擁有人為九巴／龍運；運輸署代為發放 | 被要求下架 | 標明數據來源 + 聲明「非官方、與九巴無關、唔代表其立場」 |
| **現有競爭者** | hkbus.app、HKBUS、城巴官方、MTR Mobile、HKeMobility | 審查員會參考「重複性」 | 集中做對手做唔到／做得差嘅位（見第 5 節） |

> 審查員唔會睇你嘅程式碼，只會睇你嘅**功能描述 + 介面 + metadata**。所以「似樣」比「實際技術」更危險 — 介面一定要自己設計。

---

## 5. 建議產品定位（差異化＝過審＋有生意）

**市場缺口（用真實評論做證）：**
- iOS 版 App1933 **1.7★ / 18k 評論**，頭號投訴係**廣告太多**、強制更新、書籤功能差。
- 呢個就係你嘅切入點：**「無廣告、開得快、唔會逼你睇片」**。

**建議差異化功能（審查員一眼睇得出唔同）：**
1. 🚫 **零廣告**（訂閱制：每月 NZD 2 或一次性買斷）
2. 📌 **Live Activity + Dynamic Island 倒數**（鎖屏／動態島實時倒數，原 App 冇）
3. ⌚ **Apple Watch 複雜功能 + 手錶 App**
4. 🏠 **主畫面／鎖屏 Widget**（一開機就見到 3 班車）
5. 🔔 **落車震動提示 + 到站前 N 分鐘通知**
6. 🔀 **跨營運商一頁搞掂**（KMB + CTB + MTR + 小巴 + 渡輪，原 App 主打自家）
7. 🔍 **智能快搜**（打「旺角 去 荃灣」即刻出方案）
8. 🌙 **離線模式**（路線／車站資料全離線）
9. 👴 **大字／輪椅／長者模式**（無障礙是審查加分位）
10. 📊 **ETA 準確度自學校正**（記錄實際到站 vs 預測）

**命名建議（必須完全避開商標）：**
- 候選：`Route HK`、`等陣 / Dang2 Zan6`、`HK Transit Now`、`SnapBus HK`、`候車 Hou4 Ce1`
- ❌ 唔可以用：任何含 "1933"、"KMB"、"九巴"、"龍運"、"LWB" 嘅名

---

## 6. 技術架構

**技術棧選型（2026-09 更新）**

結論：用 **Expo (React Native) SDK 57 + TypeScript**，一套 codebase 出 iOS + Android。
**唔用 Electron** — Electron 官方 README 寫明只提供 macOS / Windows / Linux binary，**完全冇 iOS / Android 支援**。

| 選項 | iOS | Android | 共用率 | Widget / Live Activity | App Store 4.2 風險 | 上手成本 | 判斷 |
|---|---|---|---|---|---|---|---|
| **Expo / React Native**（SDK 57 / RN 0.86.3） | ✅ | ✅ | 90–95% | ✅ `expo-widgets` SDK 56 起 stable（iOS） | 無（非 webview） | 低（TypeScript） | ⭐ **建議** |
| Flutter | ✅ | ✅ | ~90% | 插件分散、質素參差 | 無 | 中（Dart） | 次選 |
| Capacitor 8 / Ionic | ✅ | ✅ | ~95%（直接搬 web） | 要自己寫 native plugin | ⚠️ **高**（webview shell 易被判 "repackaged website"） | 低 | 唔建議 |
| Tauri 2（2.11） | ✅ | ✅ | 前端共用，native 要寫 Rust | 生態新、插件未齊 | ⚠️ **高**（WKWebView） | 高（Rust） | 唔建議（本項目） |
| **Electron 44** | ❌ | ❌ | — | — | — | 低 | 🚫 **技術上唔可能** |
| 純原生 Swift + Kotlin | ✅ | ✅ | 0–30% | 最好 | 無 | 最高（兩套 code） | 最後手段 |

**點解 Expo 係呢個項目嘅正確答案：**
- **差異化武器開箱即用**：`expo-widgets`（SDK 56 起 stable，SDK 57 版本 ~57.0.19）可以用 React／TS 寫 iOS Widget 同 Live Activity；Continuous Native Generation 自動處理 Widget Extension target 同 App Group — **唔需要維護獨立 Xcode project**。呢個正正係 Phase 2 嘅核心賣點。
- **4.2 Minimum Functionality 仍須按實際功能審查**：React Native 唔係 webview shell，框架本身唔保證過審，須以實際功能及原創介面判斷。
- **Codex 產出質素更高**：Codex 對 TypeScript／JS 生態最強，遠比寫 Swift 可靠；每行程式你（web developer）自己睇得明、改得動、日後可複用於其他客戶項目。
- **一套 build pipeline 出兩邊**：EAS Build 直接出 IPA + APK／AAB。

**唔好被「一套 code」呃到 — 現實限制：**
- `expo-widgets` **只支援 iOS**；Android 桌面 widget 要另做（AndroidX Glance / Kotlin）→ 排去 Phase 3。
- **watchOS 冇得共用**（Apple 冇 JS runtime）→ 手錶 App 仍要寫 Swift，可當加值功能後做或外判。
- Live Activity 頻繁更新受系統 throttle（Info.plist 要設 `NSSupportsLiveActivitiesFrequentUpdates`）；widget code 跑獨立 runtime，唔可以用 React hooks／非同步。
- **現實共用率 85–90%**，剩返係 widget extension、背景定位、平台權限設定。

**具體 Stack**
- Expo SDK 57 / React Native 0.86.3 / TypeScript
- 路由：expo-router｜狀態：Zustand｜資料：TanStack Query + SQLite／MMKV 離線快取
- Widget / Live Activity：`expo-widgets` + `@expo/ui`（iOS）
- 地圖：MapLibre GL｜背景：expo-background-task + expo-location（geofence）
- 測試：Vitest（domain 層）+ Maestro（E2E）｜CI/CD：EAS Build + GitHub Actions
- 架構：Feature Modules → Domain (UseCase) → Data (Adapter + Cache + Persistence) → Core

**後端（強烈建議做，成本極低）**
- Cloudflare Workers：API proxy + edge cache + 多營運商聚合 + 速率保護
- 好處：① 萬一 KMB 改 API 只需改一個地方 ② 減少對官方 API 直接壓力 ③ 可以日後收訂閱（Apple iap 驗證）

```
┌─── Expo App (React Native + TS) — iOS & Android 一套 code ─┐
│  Home / Route Search / Stop Detail / Nearby / Favourites   │
│  iOS: Widget + Live Activity Extension (expo-widgets)      │
│  watchOS: 另寫 Swift（Phase 2 之後）                        │
└─────────────────────────┬─────────────────────────────────┘
                          │ async/await
┌─────────────────────────▼─────────────────────────────────┐
│  Domain: UseCases (ETA, Search, Nearby, Geofence)          │
├────────────────────────────────────────────────────────────┤
│  Data Layer                                                │
│   ├─ Operators: KMBAdapter │ CTBAdapter │ MTRAdapter        │
│   │             │ LRTAdapter │ GMBAdapter │ FerryAdapter    │
│   ├─ Cache: SQLite (靜態) + 記憶體 TTL (ETA 30s)         │
│   └─ Remote: Workers Proxy (cache + 聚合 + 降級)            │
└─────────────────────────┬─────────────────────────────────┘
                          │ HTTPS / JSON
     data.etabus.gov.hk │ rt.data.gov.hk │ data.etagmb.gov.hk
```

---

## 7. 分階段路線圖（每階段都有可交付成果）

### Phase 0 — 準備（2–3 日）
- [ ] Apple Developer Program 申請（USD 99/年）
- [ ] 開 git repo（`hkbus-eta`）+ `npm install -g @openai/codex`
- [ ] 寫 API smoke test script（`scripts/api-smoke.sh`，跑 5 個端點，5 秒內完成）
- [ ] `npx create-expo-app@latest`（TypeScript）+ EAS 帳號 + 首次 dev build
- [ ] 定義 domain model（Route / Stop / ETA）+ Zod schema 對應 5 家營運商 JSON
- **驗收：** `./scripts/api-smoke.sh` 全綠；Expo dev build 在 iOS 模擬器 + Android 模擬器都跑得起

### Phase 1 — MVP：到站時間（1.5–2 週）
- [ ] 路線搜尋（路線號／起點終點關鍵字，支援中／英／簡）
- [ ] 車站頁：未來 3 班 ETA（30 秒自動刷新）
- [ ] 收藏車站（SQLite 持久化）
- [ ] 主畫面 Widget
- [ ] 離線快取（路線 + 車站可離線搜）
- **驗收：** 用戶搜「1A」→「中秀茂坪」→ 見到真實 ETA，30 秒自動更新，飛航模式下仍可搜路線

### Phase 2 — 差異化體驗（1.5 週）
- [ ] Live Activity + Dynamic Island 倒數（跟蹤指定車站）— 用 `expo-widgets`，唔使寫 Xcode target
- [ ] 落車提示：CoreLocation geofence + 本地通知（可揀震動）
- [ ] Apple Watch App + 複雜功能
- [ ] 鄰近路線（地圖 + 距離排序）
- [ ] 大字／無障礙模式
- **驗收：** 鎖屏／動態島實時倒數；進入 geofence 有震動通知；手錶睇到 3 班車

### Phase 3 — 跨營運商（1.5–2 週）
- [ ] CTB / MTR 重鐵 / 輕鐵 / GMB / 渡輪 adapter（統一 domain model）
- [ ] 全網絡統一搜尋
- [ ] 轉乘建議 v1（同一轉車站 heuristic）
- **驗收：** 一個介面睇齊巴士＋地鐵＋小巴 ETA；「旺角→荃灣」出至少 2 個合理組合

### Phase 4 — 智能路線 + 落車時間（2–3 週）
- [ ] 建立 GTFS 資料庫（每日 05:00 後抓一次靜態數據）
- [ ] Routing engine（graph + Dijkstra/A*，加轉乘成本）
- [ ] 運輸署行車速度數據 → 行車時間估算 + 擠塞顏色
- [ ] ETA 準確度自學校正（記錄實際 vs 預測）
- **驗收：** 路線建議合理（本地人肉眼判斷）；擠塞顏色同現實相符

### Phase 5 — 上架（1–2 週）
- [ ] App icon + 品牌資產（外判或自製）
- [ ] App Store 文案（**必須明寫「非官方、非九巴出品、數據來自 data.gov.hk」**）
- [ ] 私隱政策（唔收個人資料 → 審查加分）
- [ ] TestFlight 內測（10–20 人）
- [ ] 送審 + 答辯準備（4.3 若被拒，準備差異化論證 + 上訴）
- **驗收：** 通過審查上架，或收到明確拒因並有改版計劃

**總計：約 9–11 週**（單人 + Codex 輔助）

---

## 8. 成本估算

| 項目 | 費用 |
|---|---|
| Apple Developer Program | USD 99 / 年 |
| Domain + Cloudflare Workers | USD 0–15 / 月（免費額度內可能係 0） |
| 設計外判（icon + UI kit + 截圖） | NZD 1,500 – 4,000（可省：SF Symbols + 自定色系） |
| 工時（MVP） | 80 – 110 小時 |
| 工時（完整版） | 220 – 300 小時 |
| 上架後維護 | 每月 4 – 8 小時 |

**如果係接客戶項目報價（參考 NZ 自由職業 rate NZD 90–140/hr）：**
- MVP 範圍：**NZD 8,000 – 14,000**
- 全功能 + 上架：**NZD 25,000 – 40,000** ＋月維護 NZD 400–800
- 備註：以上未計入第三方品牌的法務諮詢費用

---

## 9. 風險登記表

| # | 風險 | 機率 | 影響 | 對策 |
|---|---|---|---|---|
| 1 | App Store 4.3(a) Spam 被拒 | 中高 | 高 | 差異化必須「一眼睇得出」；下載前準備好上訴理據 |
| 2 | 商標投訴（九巴／匯達） | 中 | 高 | 零商標使用；App 內外都標明非官方 |
| 3 | 官方 API 無預警改版 | 中 | 中 | Adapter 層 + 後端 proxy + 每日 smoke test + 監控告警 |
| 4 | 官方收緊開放數據 | 低中 | 中 | 多源策略（TD 速度數據、政府 GIS、GTFS） |
| 5 | ETA 準確度被用戶投訴 | 中 | 中 | 標示「預計」；顯示數據更新時間；自學校正 |
| 6 | 收入不足 | 中 | 中 | 唔靠廣告 → 訂閱／一次性買斷／B2B 授權 |
| 7 | Codex 產出需人手 review | 高 | 低 | 每個 Phase 有驗收標準；Codex review 由你或我做 second pass |

---

## 10. 下一步（建議行動）

1. **你決定定位** — 自用／開源作品集／商業上架／接客戶項目？（直接影響法律風險同工作量）
2. 我可以幫你做：
   - [ ] 開 git repo + 寫好 **Codex 第一個 task prompt**（Phase 0 + Phase 1 骨架）
   - [ ] 寫 `scripts/api-smoke.sh`（已驗證嘅 5 個端點一鍵測試）
   - [ ] 出「無廣告 ETA App」競品／市場分析（含定價建議）
   - [ ] 如果係客戶項目：出正式 Quotation（連報價信）
   - [ ] 做 HTML / PDF 版計劃書（可用嚟見客）
3. **唔可以跳嘅一步：** 商標檢索（香港知識產權署網上檢索）+ 決定最終 App 名，先開始做 icon 同 metadata。

---

## 附錄 A：已驗證 API 快速參考

```bash
# 九巴/龍運 路線列表（每日抓一次）
curl "https://data.etabus.gov.hk/v1/transport/kmb/route/"

# 九巴/龍運 全部車站
curl "https://data.etabus.gov.hk/v1/transport/kmb/stop"

# 某路線某方向嘅站序（1A 出九龍）
curl "https://data.etabus.gov.hk/v1/transport/kmb/route-stop/1A/outbound/1"

# 某站指定路線 ETA
curl "https://data.etabus.gov.hk/v1/transport/kmb/eta/{stop_id}/1A/1"

# 某站全部路線 ETA（最有價值：一次過攞齊）
curl "https://data.etabus.gov.hk/v1/transport/kmb/stop-eta/{stop_id}"

# 城巴
curl "https://rt.data.gov.hk/v2/transport/citybus/route/CTB"
curl "https://rt.data.gov.hk/v2/transport/citybus/eta/CTB/{stop_id}/{route}"

# 港鐵重鐵下一班（line: AEL/TCL/TML/TWL/KTL/ISL/…）
curl "https://rt.data.gov.hk/v1/transport/mtr/getSchedule.php?line=TML&sta=TWW"

# 輕鐵
curl "https://rt.data.gov.hk/v1/transport/mtr/lrt/getSchedule?station_id=600&with_special=1"

# 綠色小巴
curl "https://data.etagmb.gov.hk/route"
curl "https://data.etagmb.gov.hk/eta/stop/{stop_id}"
```

## 附錄 B：官方文件連結
- KMB/LWB ETA API 規格：`https://data.etabus.gov.hk/datagovhk/kmb_eta_api_specification.pdf`
- KMB/LWB 數據字典：`https://data.etabus.gov.hk/datagovhk/kmb_eta_data_dictionary.pdf`
- data.gov.hk 九巴龍運數據集：`https://data.gov.hk/tc-data/dataset/hk-td-tis_21-etakmb`
- 綠色小巴 API 規格：`https://data.etagmb.gov.hk/static/GMB_ETA_API_Specification.pdf`
- 輕鐵下一班列車 API：`https://opendata.mtr.com.hk/doc/LR_Next_Train_API_Spec_v1.1.pdf`
- Apple App Review Guidelines（4.3 Spam、5.2 IP）：`https://developer.apple.com/app-store/review/guidelines/`

---
*本計劃書內所有 API 數據均於 2026-09-17 13:25–13:27（HKT）實際呼叫驗證。*
