# 課堂點數銀行與網頁遊戲標準範本（Golden Master）

> 適用專案：`https://chenhan12345.github.io/game-lobby/`  
> 製作維護：大墩國中 Hank 老師  
> 核心共用檔案：[`audio.js`](./audio.js)、[`wallet.js`](./wallet.js)、[`bgm-lobby.mp3`](./bgm-lobby.mp3)、[`bgm-game.mp3`](./bgm-game.mp3)

未來所有新增的課堂網頁遊戲（如生物、地科、英文、數學等互動遊戲），一律依照本範本串接 **聲音系統**、**點數銀行／道具系統** 與 **快取更新規範**，確保全站體驗與音量完全一致。

---

## 一、背景音樂（BGM）與音效（SFX）標準規範

### 1. 共用引擎架構（`audio.js`）
- **SFX 合成與播放方式**：
  - 採用純 JS 即時合成 **16-bit mono 22050Hz PCM WAV**（透過 `Blob` URL 交由 `HTMLAudioElement` 播放），並自動正規化峰值至 **88%**（`0.88`）。
  - 與手機背景音樂共用同一條媒體音軌，避開手機靜音鍵／`AudioContext` 掛起吃掉聲音的問題，並保留 Web Audio API 作為自動備援。
  - 單發音效播放音量範圍：**`0.85 ～ 0.95`**（確保清脆穿透背景音樂）。
- **獨立雙開關記憶（全站共用 `localStorage`）**：
  - `🎵 音樂`（`game_lobby_bgm_on`）與 `🔊 音效`（`game_lobby_sfx_on`）獨立開關，跨頁面自動同步。
- **行動裝置友善機制**：
  - Capture 階段監聽 `pointerdown` / `touchstart` / `click` / `keydown` 自動解鎖音訊。
  - 監聽 `visibilitychange`：切背景或鎖螢幕自動暫停 BGM，切回前景自動恢復。

### 2. BGM 音量黃金比例與生命週期

| 頁面類型 | 音樂檔 | `volume` | `autoPlay` | 播放時機規範 |
| --- | --- | :---: | :---: | --- |
| **道具大廳**（`index.html`） | `./bgm-lobby.mp3` | **`0.38`** | `true` | 進入大廳點一下畫面即自動循環播放 |
| **遊戲頁面**（如元素週期表、化學式） | `./bgm-game.mp3` | **`0.35`** | `false` | 停留在設定頁／背誦表／填空測驗時**不播**；按下「開始遊戲」呼叫 `playBgm()` 才播；按「暫停／結束／回設定」呼叫 `pauseBgm()` 立即停止，讓勝負結算音效完整呈現 |

> `initAudio` 預設值：`volume = 0.35`。

### 3. 必接標準音效 Hook（`sfx.*`）

| 遊戲事件 | 呼叫函式 | 播放音量 | 說明 |
| --- | --- | :---: | --- |
| 發射雷射／點擊射擊 | `sfx.laser()` | `0.85` | `1100Hz → 240Hz` 清脆電漿掃頻 |
| 命中答對 | `sfx.hit(G.combo)` | `0.92` | 10 階隨連擊數升調的明亮 chime |
| 每 5 連擊里程碑 | `sfx.milestone()` | `0.95` | C5–E5–G5–C6 慶祝和弦 fanfare |
| 答錯／漏掉扣血 | `sfx.wrong()` | `0.92` | 明顯低沉雙層街機錯誤音 |
| 提示卡 | `sfx.itemHint()` | `0.92` | 三音閃亮提示 |
| 時間減速卡 | `sfx.itemSlow()` | `0.92` | 冰晶滑降音 |
| 雙倍點數卡 | `sfx.itemDouble()` | `0.95` | 四音能量強化 |
| 回血卡 | `sfx.itemLife()` | `0.92` | 溫暖回復琶音 |
| 勝利結算 | `sfx.win()` | `0.95` | 五音勝利 fanfare |
| 失敗結算 | `sfx.lose()` | `0.92` | 下降旋律 |
| 大廳購買／核銷 | `sfx.buy()` | `0.95` | 兩聲金幣叮噹 |
| 換裝／切換角色／開音效 | `sfx.equip()` | `0.85` | 清脆確認音 |

### 4. 新遊戲接入範例

```js
import { initAudio, playBgm, pauseBgm, toggleBgm, toggleSfx, sfx } from "./audio.js?v=20261227d";

initAudio({
  bgmSrc: "./bgm-game.mp3",
  volume: 0.35,
  autoPlay: false,
  onChange: ({ bgmOn, sfxOn }) => {
    btnBgm.textContent = bgmOn ? "🎵 音樂" : "🔇 音樂";
    btnSfx.textContent = sfxOn ? "🔊 音效" : "🔇 音效";
  }
});
btnBgm.onclick = () => toggleBgm();
btnSfx.onclick = () => toggleSfx();

// startGame(): playBgm();
// pauseGame(): pauseBgm();
// resumeGame(): playBgm();
// quitGame() / endGame(): pauseBgm(); (接著播放 sfx.win() / sfx.lose())
```

---

## 二、點數銀行與道具系統規範（`wallet.js`）

1. **註冊新遊戲**：在 `wallet.js` 的 `GAMES_CATALOG` 新增 1 筆（含 `id`、`name`、`icon`、`desc`、`url`、`badge`、`accent`），大廳傳送門與商店分類即自動出現。
2. **四種標準實戰道具列**：
   - `hint_card`（通用提示卡）→ 呼叫 `useItem("hint_card")` + `sfx.itemHint()`
   - 減速卡（遊戲專屬）→ `useItem(...)` + `sfx.itemSlow()`
   - `double_points`（雙倍點數卡）→ `useItem("double_points")` + `sfx.itemDouble()`
   - 回血卡（遊戲專屬）→ `useItem(...)` + `sfx.itemLife()`
3. **結算同步**：
   - `calcGameReward({ correct, total, maxCombo, doubleActive })` 計算合理獎勵點數。
   - 已登入時呼叫 `addPoints(reward.points, gameId)` 與 `updateHighScore(gameId, score, { max_combo: maxCombo })`。
4. **頂部共用列**：透過 `renderAvatarSVG(profile, size)` 同步顯示學生頭像與寵物夥伴，並附上返回大廳（`./index.html`）與圖文使用說明連結。

---

## 三、快取更新（Cache-Busting）規範

GitHub Pages 預設有 `Cache-Control: max-age=600` 快取。每次修改 `audio.js`、`wallet.js` 或遊戲 HTML 時：
1. 同步遞增版本參數（目前基準：`?v=20261227d`）。
2. 更新位置包含：
   - `wallet.js` 內 `GAMES_CATALOG` 的遊戲 `url`
   - `index.html`、`periodic-table.html`、`chemical-formula.html` 等頁面中的 `import ... from "./wallet.js?v=..."`、`from "./audio.js?v=..."` 與內頁跳轉連結。
3. 上線後以 `urllib.request` 搭配 `?t=<timestamp>` 驗證 HTTP 200 與最新標記。
