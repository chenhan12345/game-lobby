# 🏫 跨遊戲「學生點數銀行、角色換裝與道具大廳」系統

純前端、免打包編譯、可直接部署於 **GitHub Pages** 的跨遊戲點數與換裝大廳系統。  
後端使用 **Firebase Authentication（Google 登入）** 與 **Firebase Realtime Database**，並內建**本機體驗模式**（未填金鑰前即可直接試玩完整連動）。

> **正式網址**：https://chenhan12345.github.io/game-lobby/  
> **GitHub 儲存庫**：https://github.com/chenhan12345/game-lobby

---

## 一、檔案結構

| 檔案 | 說明 |
| :--- | :--- |
| `firebase-config.js` | Firebase 初始化設定（留有佔位符）與老師核銷碼 `TEACHER_REDEEM_PIN`（預設 `1234`）。未填金鑰時自動切換為「本機體驗模式」。 |
| `wallet.js` | 核心共用 SDK（ES Module）。統一管理遊戲清單、四大分類商店、點數經濟公式 `calcGameReward()`、純 SVG 男女學生＋可愛寵物渲染器 `renderAvatarSVG()` 與 Firebase / 本機雙模式同步。 |
| `index.html` | 道具大廳與總商店主頁（角色展示台、男／女學生免費切換、遊戲傳送門、四大分類商店＋子分類篩選、四大分區背包＋老師核銷彈窗）。 |
| `periodic-table.html` | 《元素週期表練功坊》深度串接版（保留認識元素、射擊練習、課堂投影與紙本填空，並接入點數銀行、角色頭像與 4 種射擊實戰道具）。 |
| `demo-game.html` | 理化快問快答測試小遊戲（驗證答題賺點、提示卡與雙倍點數卡消耗，同時作為未來新遊戲開發範本）。 |
| `database.rules.json` | Firebase Realtime Database 安全規則檔。 |

---

## 二、學生人數容量上限與無效帳號清理

### 1. 可以給多少學生使用？（Firebase 免費 Spark 方案）
- **總註冊學生人數**：**約數千至數萬名學生都綽綽有餘**！每位學生的資料（姓名、點數、角色、寵物、背包、最高分）只佔約 `1 KB`，免費版有 **1 GB** 儲存空間。
- **同時在線人數**：免費版上限為 **100 個裝置同時連線**（約可同時支援 **3 個滿班一起上課**）。
- **內建省額度保護**：`wallet.js` 已內建「**切背景／關螢幕超過 60 秒自動呼叫 `goOffline()` 釋放連線**」，切回前景自動重連。

### 2. 太久沒玩／畢業或無效帳號怎麼刪除？
目前最安全、免寫後端的刪除方式（只需在 Firebase Console 操作）：
1. **刪除登入帳號**：Firebase Console → **Build → Authentication → Users** → 查看「**上次登入時間**」欄 → 對過期或畢業帳號點右側 **`⋮` → 刪除帳戶**。
2. **刪除資料庫存檔**：Firebase Console → **Build → Realtime Database → 資料** → 展開 `users` → 滑鼠移到該學生的 `{uid}` 節點，點右側 **`×`** 刪除即可。
3. **學年大掃除（整屆畢業一次清）**：把 `users` 節點右側 `⋮` → **匯出 JSON** 留底備份後，直接用一份篩選後的 JSON（只保留仍在校學生，或將 `last_updated` 超過半年的帳號剔除）重新匯入覆蓋即可。

---

## 三、點數經濟平衡與四大商店分類

- **起始點數**：`50 點`
- **單局遊戲獎勵公式（`calcGameReward()`）**：
  - 基礎答對：`+2 點／題`（至少答對 3 題才發放）
  - 連擊獎勵：最高連擊每滿 5 連擊額外 `+5 點`
  - 高正確率獎勵：滿 10 題且正確率 ≥ 85%，額外 `+10 點`
  - 單局上限：`80 點`（使用 `⚡ 雙倍點數卡` 時 `×2`，上限 **`160 點`**）
- **商店徹底分類**：
  - `🌟 跨遊戲通用`：提示卡（20 點）、雙倍點數卡（35 點）
  - `🎮 遊戲專屬道具`：目前為《元素週期表練功坊》專屬（隕石減速卡 25 點、回復愛心卡 40 點）
  - `👗 角色外觀與寵物`：5 隻可愛寵物夥伴（120～180 點）＋ 頭飾／服裝／配件／背景／外框（60～180 點，買一次永久擁有）
  - `🎫 實體課堂獎勵`：免作業券（400 點，由老師於背包輸入核銷碼扣除）

---

## 四、Firebase 正式上線步驟

1. 前往 [Firebase Console](https://console.firebase.google.com/) 建立免費 **Spark 方案** 專案（免綁信用卡）。
2. 在 **專案設定 → 您的應用程式 → 網頁 (`</>`)** 複製 `firebaseConfig`。
3. 貼入 `firebase-config.js` 取代 `YOUR_*` 佔位符，並修改 `TEACHER_REDEEM_PIN`（預設 `1234`）。
4. 左側 **Build → Authentication → Sign-in method** 啟用 **Google**，並到 **Settings → 授權網域** 加入 `chenhan12345.github.io`。
5. 左側 **Build → Realtime Database** 建立資料庫（選新加坡 `asia-southeast1`），切換至 **規則** 分頁，貼上 `database.rules.json` 並 **發布**。
6. 更新 GitHub 上的 `firebase-config.js`，重新整理大廳即自動切換為「☁️ Firebase 雲端同步」模式。

---

## 五、未來新增新遊戲（只需 3 步驟）

1. 把新遊戲檔案放入本儲存庫根目錄。
2. 在 `wallet.js` 的 **`GAMES_CATALOG`** 新增 1 筆遊戲；若有專屬道具，在 **`SHOP_CATALOG`** 新增並填入 `category: "game_specific"`、`gameId: "你的遊戲ID"`，大廳與商店子分類就會自動出現。
3. 在新遊戲 HTML 中引入 `./wallet.js` 即可直接存取登入、點數、角色頭像與道具消耗！
