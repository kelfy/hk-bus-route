# 可操作頁面示範

這是獨立的 UI prototype（到站資料離線，附近地圖會載入網絡圖磚），應用入口暫時指向 `/demo/home`。不代表 Phase 1 功能已完成。

| 路徑 | 示範 |
|---|---|
| `/demo/home` | 釘選車站卡、搜尋入口 |
| `/demo/search` | 本地路線碼、車站名稱及目的地搜尋 |
| `/demo/route` | 完整路線地圖、地圖與站名同步選站、展開三班示範倒數 |
| `/demo/stop` | 下一班 hero、接續兩班、釘選、重播更新 |
| `/demo/nearby` | 可拖動／縮放真實地圖、群組、實際站頭座標及範圍列表 |
| `/demo/settings` | 繁簡英、深淺色、大字模式 |
| `/demo/about` | 非官方聲明、資料來源計劃、授權佔位說明 |

正常／離線／無班次選項用來重播 UI 狀態；離線倒數顯示破折號，不宣稱即時到站。名稱來自已擷取樣本；分鐘數為手製示範數字。路線頁展示已擷取路線的全部車站；點站名會展開三班手製示範數字。

設定及釘選透過 demo layout 的記憶體 context 共用；完整重新載入會重設。沒有即時 ETA 網絡存取、定位、背景刷新、持久化、widgets 或 Live Activities。地圖圖磚由 MapLibre 載入 OpenStreetMap。重播更新只是將更新年齡設為零。

按用戶要求，Nearby 已提前加入可操作地圖預覽，正式 Phase 1 仍遵從 Home / Settings 兩個 tab 的計劃。三語使用現有 i18n 字典；畫面沿用已批准的色系及 system font fallback。原生 Dynamic Type AX3、真機 safe area 和原生互動仍需另行驗證。

開發：`npm run web -- --port 8099`。元件展示保留在 `/dev/kitchen-sink`。


## 真實站頭地圖

位置來自 `fixtures/kmb_stop_list.json` 的 6,741 個 KMB 目錄站頭，加 36 個 `ctb_stop_*.json` 樣本站。每個 payload 經 Zod 解析，座標保留原始精度，以 `[longitude, latitude]` 建立 GeoJSON。不是全營運商車站覆蓋；KMB/CTB 分別是來源標籤，沒有推斷路線或方向。選取資料面板不會捏造到站數字，只有兩個現有樣本站提供 ETA demo 入口。

Web 用 MapLibre GL JS；原生用已指定的 MapLibre React Native，含 config plugin，但需要 development build，Expo Go 沒有此原生模組。原生互動尚未真機驗證。

本次底圖採 OpenStreetMap 標準 raster（保留原圖道路／文字以方便識別），應用介面仍沿用 ink / mint。保留可見 OpenStreetMap attribution、標準 browser Referer/cache，以及原生識別 User-Agent；沒有批次下載、圖磚預取、離線地圖或用戶定位。正式發佈前需選定符合 dark-map 規格、容量及條款的圖磚供應商。

MapLibre v6 的獨立 ES module worker 及 shared module 由 `scripts/prepare-map-worker.mjs` 從 lockfile 對應的 npm 套件複製到 `public/maplibre`，避免 Metro 改寫 worker 路徑。`npm run web` / `npm start` / `npm run export` 會先準備檔案；不要直接用 `npx expo export` 跳過準備步驟。產生檔不進 git 或 lint，複製時附帶 MapLibre BSD licence。

參考：[MapLibre Expo setup](https://maplibre.org/maplibre-react-native/docs/setup/expo/)、[MapLibre clustering](https://maplibre.org/maplibre-gl-js/docs/examples/cluster/)、[OpenStreetMap Tile Usage Policy](https://operations.osmfoundation.org/policies/tiles/)。


## 地圖選站與之後三班

點選地圖站頭會即時打開地圖內到站摘要，現有 KMB / CTB 樣本站分別展示 4 / 12 / 19 分及 2 / 9 / 17 分，三個值全部由相同固定時鐘起計，不是兩班車的間隔。未接駁的車站不產生班次或 ETA；空班次及離線狀態沿用既有規則。

車站詳情保持下一班 hero 加兩個接續班次（合共三班），加入班次順序與由現在起計說明。原生下拉使用 RefreshControl，重播更新按鈕共用同一處理：重設示範更新年齡並顯示完成提示。Web 保留按鈕；原生手勢尚未真機驗證。

## 完整路線地圖

`/demo/route?route=a11` 展示 A11 回程：機場往北角，共 22 個站。另可切換 KMB 1A 去程（35 站）及 CTB 1 的兩個方向。所有位置及次序都來自已擷取 API payload，逐站經 Zod 驗證及 join；缺座標會報錯，避免悄悄遺漏站頭。同一實體站如重複經過，會保留每次行車次序。

地圖開始時縮放至全線範圍，使用者可拖動及縮放。點標記會突出該站並同步捲動下方列表；點列表站名會聚焦實際座標及展開三班；再點可收起。「查看全線」恢復全線範圍。各站皆可試此流程，但 ETA 是固定示範值（KMB 4 / 12 / 19 分、CTB 2 / 9 / 17 分），並非即時資料，不代表各站實際預測。

A11 座標及次序的擷取紀錄在 `fixtures/ctb_a11/capture-index.json`。目前只展示上述四個方向樣本，完整網絡匯入及即時 ETA 仍需後續接駁。没有道路走線資料，因此不以直線冒充巴士實際行車路徑。Web 已操作驗證，原生 MapLibre development build 尚未真機驗證。

車站列表使用 2pt mint 連線及 6pt 站點串連行車次序；首尾站截斷連線，選中站點突出顯示。展開三班後連線隨列高延伸，保持同一路線的連續性。
