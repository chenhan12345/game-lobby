/**
 * Firebase 初始化設定與老師核銷碼
 * ---------------------------------------------------------------------------
 * 上線步驟：
 * 1. 前往 https://console.firebase.google.com/ 建立免費 Spark 方案專案
 * 2. 新增 Web 應用程式，將產生的 firebaseConfig 貼到下方取代佔位符
 * 3. 左側啟用 Authentication → Google 登入（並將 <帳號>.github.io 加入授權網域）
 * 4. 左側建立 Realtime Database（選新加坡 asia-southeast1），將 database.rules.json 貼上發布
 *
 * 💡 在您填入真實金鑰之前，系統會自動啟用「本機體驗模式」，
 *    可以直接在瀏覽器與 GitHub Pages 上完整試玩賺點數、換裝與道具消耗流程！
 */

export const FIREBASE_SDK_VERSION = "10.14.1";

export const firebaseConfig = {
  apiKey: "AIzaSyDtsAIK97o-Z3twulL0LKMhFYkcKrjbtGo",
  authDomain: "ddjh-game-lobby.firebaseapp.com",
  databaseURL: "https://ddjh-game-lobby-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "ddjh-game-lobby",
  storageBucket: "ddjh-game-lobby.firebasestorage.app",
  messagingSenderId: "946925280740",
  appId: "1:946925280740:web:db4421862c13c477fd3bf1"
};

/**
 * 實體獎勵券（例如免作業券）核銷碼 — 建議正式上線前改成只有老師知道的密碼！
 * （提醒：純前端核銷碼用於課堂當面確認；若需防學生檢視原始碼，可另設管理員白名單規則）
 */
export const TEACHER_REDEEM_PIN_HASH = "016179a31c2451af634224b0fa230f68669a9c3db1ff31ace9555a3436750025";

/**
 * 老師限定管理後台管理員 Email（僅此帳號登入時可查看學生清單與批次刪除無效帳號）
 */
export const TEACHER_ADMIN_EMAIL = "chartan12345@gmail.com";

/**
 * 自動判斷是否已填入真實 Firebase 設定
 * 尚未填入時，wallet.js 會自動切換為「本機體驗模式」
 */
export function isFirebaseConfigured() {
  if (!firebaseConfig) return false;
  const { apiKey, databaseURL, projectId } = firebaseConfig;
  if (!apiKey || !databaseURL || !projectId) return false;
  if (
    String(apiKey).startsWith("YOUR_") ||
    String(databaseURL).includes("YOUR_PROJECT_ID") ||
    String(projectId).startsWith("YOUR_")
  ) {
    return false;
  }
  return true;
}
