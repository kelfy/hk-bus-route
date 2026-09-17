> Review update: network access follows active session permissions. Authorised npm installs, fixture refresh and smoke checks may run directly; unit tests remain offline. Phase 1 transport/widget/expiry follow SPEC.md.

# RUNBOOK — 無人值守運行手冊（Codex Desktop）

**目的**：Kelvin 唔得閒，想 Codex 自己跑。呢份文件寫明**邊啲可以自動跑、邊啲一定要人、點樣設定**。
**核實日期**：2026-09-17（依據 OpenAI 官方文件 + 你部機實際狀態）

---

## 0. 先講結論

| 你想嘅 | 可行性 | 原因 |
|---|---|---|
| 一份計劃書丟俾 Codex，佢自己跑到上架 | ❌ **唔可行** | 三個硬限制，見下面 |
| 一個 task list + 4 個 checkpoint，其餘無人跑 | ✅ **可行** | 呢份 runbook 就係設計成呢個模式 |

### 三個硬限制（唔係 AI 唔夠叻，係制度問題）

1. **Codex 遇到要決定嘅事會暫停。** 官方文件原文：*"Starting a goal doesn't grant
   broader access. It keeps the same sandbox and approval policy and **pauses when it needs a
   decision**."* 你唔在場 = 佢停喺度等你。
2. **需要帳號／身份／錢嘅步驟做唔到**：Apple Developer Program（USD 99 + 身份驗證）、
   EAS／Expo 帳號、Cloudflare 帳號、Google Play（USD 25）——冇人可以代簽。
3. **冇得自動驗證嘅事**：設計好唔好睇、真機 widget 效果、App Store 審查結果。

> 另外：桌面 app 嘅 scheduled tasks 官方明文要求 **「Keep the computer on and the app running」**。
> 你熄機 = 停。要真正離線都跑，就要走 §8 嘅 Codex Cloud 路線。

---

## 1. 你部機現況（已核實）

| 項目 | 狀態 |
|---|---|
| Codex Desktop | ✅ 已裝（ChatGPT.app，Codex 已整合入去） |
| `~/.codex` 設定 | ✅ 已配置：model `gpt-5.6-sol`、projects 已包含 `/Users/kelvinlai`、browser + computer-use plugin |
| `~/.codex/AGENTS.md` | ⚠️ 存在但**係空檔**（0 bytes）→ 專案層 `AGENTS.md` 會蓋過佢，冇衝突 |
| Xcode | ✅ 26.0.1（模擬器可用） |
| Codex CLI | ❌ 未裝 — **你唔需要裝**，下面全部用桌面 app |

---

## 2. Codex Desktop 一次性設定（約 10 分鐘，只做一次）

1. **開自動覆核權限**：`Settings > General > Permissions` → 開啟
   **Approve for me**（設定檔顯示為 *Auto-review*）。
   → 效果：越界要求交給自動 reviewer 判斷，**唔會擴大沙盒邊界**，但唔會停低等你。
2. **唔好開 Full access**。冇必要，風險唔對稱。
3. **每個 task 開一個新 chat**，指向 `~/Projects/hkbus-eta`。
4. **開啟 worktree**（每個 chat 一個獨立 worktree）→ 防止兩個 chat 同時改同一批檔案。
5. **網絡**：Codex 沙盒預設**完全冇網絡**。Phase 0–1 基本上唔需要（`fixtures/` 已包含真實
   API 回應）。只有 T0.1（`npm install` / `create-expo-app`）需要——
   喺 composer 下面嘅權限選單**針對嗰次**允許，做完即關。

---

## 3. 自主度矩陣（邊個做、要幾久）

| Task | 內容 | 可以自動？ | 需要人嘅位 | 你嘅時間 |
|---|---|---|---|---|
| T0.1 | Expo scaffold | ⚠️ 大部分 | 允許一次網絡 | 2 分鐘 |
| T0.2 | Design tokens + primitives | ✅ 全自動 | — | 0 |
| T0.3 | Zod schemas + domain model | ✅ 全自動 | — | 0 |
| T0.4 | Domain logic + 8 個單元測試 | ✅ 全自動 | — | 0 |
| T0.5 | 5 家營運商 adapter | ✅ 全自動 | — | 0 |
| T0.6 | http wrapper + repository | ✅ 全自動 | — | 0 |
| **CP-1** | **睇 6 個 commit + 跑測試** | — | **你** | **10 分鐘** |
| T1.1 | Home shell | ✅ 程式碼自動 | 睇截圖 | 5 分鐘 |
| T1.2 | StopCard / EtaRow | ✅ 全自動 | — | 0 |
| T1.3 | 搜尋邏輯 | ✅ 全自動 | — | 0 |
| T1.4 | Stop Detail 畫面 | ✅ 程式碼自動 | 對比 mockup | 5 分鐘 |
| T1.5 | 釘選持久化（SQLite） | ✅ 全自動 | — | 0 |
| T1.6 | 30 秒刷新 + 離線行為 | ✅ 全自動 | — | 0 |
| T1.7 | 三語 + About 頁 | ✅ 全自動 | — | 0 |
| **CP-2** | **真機／模擬器睇樣 + 離線測試** | — | **你** | **15 分鐘** |
| T1.8 | iOS Widget | ❌ 半自動 | dev build + 睇 widget | 20 分鐘 |
| **CP-3** | **Phase 1 驗收（8 條準則）** | — | **你** | **20 分鐘** |
| Phase 2+ | Live Activity / 手錶 / geofence / 地圖 | ⚠️ 一半 | 每個功能要睇真機 | 每次 10–20 分鐘 |
| Phase 5 | App Store 送審 | ❌ **做唔到** | 帳號持有人簽署 + 回覆審查 | 由你 |

**Phase 0 + Phase 1 總共需要你：約 60–75 分鐘**（分 3 次），其餘時間 Codex 自己跑。

### 一定要你本人做（做唔到就卡死，唔係 Codex 問題）
- Apple Developer Program 申請（USD 99／年，要身份驗證 + 接受法律協議）
- Expo／EAS 帳號建立
- Cloudflare 帳號 + Workers 部署授權
- Google Play Console（USD 25，要身份驗證）
- **App 名 + 商標檢索**（香港知識產權署）— 未定名就唔可以出 icon、bundle id、App Store 文案
- App Store 送審：同意協議、回覆審查員、必要時上訴

---

## 4. 每個 task 點樣交俾 Codex（複製即用）

Codex Desktop 支援 **Goal mode**：喺 composer 打 `/goal`，佢會用「目標文字」同時做第一句 prompt
**同完成準則**，並且有進度列可以暫停／繼續。目標必須包含三樣：
**Outcome（要咩結果）· Constraints（限制）· Verification（點證明做完）**。

### 範本：T0.1（第一個 task）

```
/goal 在這個 repo（~/Projects/hkbus-eta）建立 Expo + TypeScript 專案骨架。

Outcome:
- 依 docs/TASKS-PHASE-0-1.md 的 T0.1 完成，repo 內現有的 docs/ fixtures/ scripts/ mockups/ prompts/ 必須保留
- tsconfig 開啟 strict；package.json 有 typecheck / lint / test / smoke 四個 script
- Vitest 與 eslint 已設定
- 建立一個空的 src/ 目錄結構，依照 docs/SPEC.md §3

Constraints:
- 只做 T0.1，不要開始 T0.2 或任何功能程式碼
- 不要安裝 TanStack Query / Zustand / MapLibre / expo-widgets
- 遵守 AGENTS.md 全部規則，特別是 §6 法律護欄
- 全程使用繁體中文或英文回報，不要用簡體

Verification（每項都要貼實際輸出）:
- `npm run typecheck` 通過
- `npm test` 通過
- `npx expo start` 能啟動（啟動後即可關閉）
- `git log --oneline` 有一個 chore: commit

回報格式：改了哪些檔案 / 執行了哪些指令 / 實際輸出 / 有咩你無法驗證的。
規格有歧義就停下來問我，不要猜。
```

### 之後每個 task 都一樣（T0.2 → T1.8）

只改第一行同 Outcome 清單，其餘照抄：

```
/goal 實作 docs/TASKS-PHASE-0-1.md 的 T0.4（domain logic 與 8 個單元測試）。

Outcome:
- 依 docs/SPEC.md §4 實作 minutesUntil / sortEtas / formatCountdown / isStale
- 8 個指定測試全部存在且通過
Constraints:
- src/domain 不得 import react / react-native / 任何網絡程式碼
- 只做 T0.4
Verification:
- `npm test` 通過，貼出測試清單
- `grep -r "react" src/domain` 應無結果，貼出輸出
- 一個 commit
回報格式同上；有歧義就問。
```

### 每 3 個 task 之後（review pass）

```
/goal 稽核最近 3 個 commit 是否符合 docs/SPEC.md 與 docs/DESIGN.md。
Verification（每項貼指令與輸出）:
- 稽核 AGENTS.md §6：App 名、bundle id、商店標題、icon 有冇使用營運商品牌／冒充官方；資料來源標示及 API 原文允許
- src/data 以外有無 fetch()
- src/i18n 以外有無硬編碼使用者可見字串
- 對照那些 task 的驗收準則，逐條用指令證明
先只報告，不要修改任何東西。
```

---

## 5. 你嘅 checkpoint 清單（可照做）

**CP-1（10 分鐘）— Phase 0 出關**
- [ ] `cd ~/Projects/hkbus-eta && npm run typecheck && npm test`
- [ ] `git log --oneline` 有 6 個 task commit
- [ ] 檢查 app 名／bundle id／icon 冇營運商品牌或冒充官方；API 原文與資料來源標示允許
- [ ] 睇一眼 `src/data/adapters/` 有冇 5 個檔案

**CP-2（15 分鐘）— 樣同體驗**
- [ ] 喺模擬器開 app，同 `mockups/home-stop-detail.html` 對比（間距、顏色、字級）
- [ ] 開飛航模式 → 要有灰色 OfflineBanner，唔可以白畫面轉圈
- [ ] 搜「1A」→ 開中秀茂坪 → 見到三個真實 ETA

**CP-3（20 分鐘）— Phase 1 驗收**
- [ ] 逐條核對 `docs/SPEC.md` §9 嘅 8 條準則
- [ ] Widget 喺模擬器主畫面出現
- [ ] 三語切換無缺字

**CP-4（你返嚟之後）— Phase 2 開始前**
- [ ] 決定 App 名 + 商標檢索
- [ ] 開 Apple / EAS / Cloudflare / Google 帳號

---

## 6. 卡住／失敗處理 SOP

| 情況 | 做法 |
|---|---|
| Task 做到一半停咗（等你決定） | 唔好叫佢「繼續試」。叫佢先**報告**：仲有咩未完成、貼實際錯誤。然後開新 chat 重下 `/goal`，並喺 Constraints 加一句避免同一個坑。 |
| Task 交咗但唔合格 | `git reset --hard HEAD~1` 退回，改寫 `/goal` 嘅 Verification 再交一次。 |
| 改壞咗好多檔案 | 每個 task 一個 commit = 天然 check point。退回上一個 commit 即可。 |
| Codex 話「已完成」但冇證據 | 官方原則：**冇親眼見到輸出就唔收貨**。叫佢貼指令同輸出。 |
| 兩個 chat 撞車 | 一律用 worktree；同名檔案只准一個 chat 改。 |

---

## 7. 完全離線嘅話：Codex Cloud 路線（跑喺 OpenAI 伺服器）

若你會離開部電腦（唔想部機長時間開住）：

1. Repo 推上 GitHub（private 可以）
2. `chatgpt.com/codex` → 連接 GitHub → 建立 environment（Node 版本、`npm ci`、快取）
3. 每個 task 開一個 cloud chat，貼上 §4 同一條 `/goal`
4. 每個 task 出一個 PR → 你返嚟一次過 review 同 merge
5. 好處：平行跑、唔佔你部機、可以設定 agent 網絡存取
6. 限制：**帳號類步驟（Apple／EAS／Cloudflare）一樣做唔到**；App Store 送審一定要你

---

## 8. 我可以代你監工（Alex）

如果你想「完全唔理」，我可以：
- 設定每日定時檢查：跑 `npm run typecheck && npm test`、數 commit、檢查禁字，出報告
- Task 失敗就標記並寫明原因，唔會自己亂改
- 你返嚟我幫你一次過 review 所有 diff，整理成一頁摘要

**老實講嘅限制**：呢個機制要**部機開住 + Hermes 有運行**先得。你完全熄機嘅話，
只有 Codex Cloud（§8）會繼續跑。
