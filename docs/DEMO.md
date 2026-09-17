# 可操作頁面示範

這是獨立、離線的 UI prototype，應用入口暫時指向 `/demo/home`。不代表 Phase 1 功能已完成。

| 路徑 | 示範 |
|---|---|
| `/demo/home` | 釘選車站卡、搜尋入口 |
| `/demo/search` | 本地路線碼、車站名稱及目的地搜尋 |
| `/demo/route` | 節錄沿途車站、點選車站及三班示範倒數 |
| `/demo/stop` | 下一班 hero、接續兩班、釘選、重播更新 |
| `/demo/nearby` | 後續階段的附近頁示意圖、車站入口 |
| `/demo/settings` | 繁簡英、深淺色、大字模式 |
| `/demo/about` | 非官方聲明、資料來源計劃、授權佔位說明 |

正常／離線／無班次選項用來重播 UI 狀態；離線倒數顯示破折號，不宣稱即時到站。名稱來自已擷取樣本；分鐘數為手製示範數字。路線頁只節錄車站，只有具樣本資料的首站提供獨立車站詳情入口。

設定及釘選透過 demo layout 的記憶體 context 共用；完整重新載入會重設。沒有網絡存取、定位、真實地圖、背景刷新、持久化、widgets 或 Live Activities。重播更新只是將更新年齡設為零。

Nearby tab 僅為今次 UI 預覽提前展示，正式 Phase 1 仍遵從 Home / Settings 兩個 tab 的計劃。三語使用現有 i18n 字典；畫面沿用已批准的色系及 system font fallback。原生 Dynamic Type AX3、真機 safe area 和原生互動仍需另行驗證。

開發：`npm run web -- --port 8099`。元件展示保留在 `/dev/kitchen-sink`。
