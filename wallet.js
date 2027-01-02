/**
 * 跨遊戲「學生點數銀行、角色換裝與道具大廳」核心共用 SDK (wallet.js)
 * ---------------------------------------------------------------------------
 * 未來任何新遊戲只需：
 *   import { initWallet, addPoints, useItem, updateHighScore, calcGameReward, renderAvatarSVG } from "./wallet.js";
 *
 * 支援雙模式自動切換：
 * 1. Firebase 雲端模式：firebase-config.js 填入真實金鑰後自動啟用（Google 登入 + Realtime Database）
 *    內建「切背景超過 60 秒自動 goOffline() 釋放連線」保護，節省 Spark 免費版 100 人同時在線額度。
 * 2. 本機體驗模式：尚未填入真實金鑰前，使用 localStorage + BroadcastChannel 即時跨分頁同步，
 *    資料結構與 Firebase users/{uid} 完全一致。
 */

import {
  FIREBASE_SDK_VERSION,
  firebaseConfig,
  TEACHER_REDEEM_PIN_HASH,
  TEACHER_ADMIN_EMAIL,
  isFirebaseConfigured
} from "./firebase-config.js";

/* =========================================================================
   1. 遊戲分類與遊戲清單（未來新增遊戲只要在這裡加 1 筆，大廳傳送門與商店子分類就會自動出現）
   ========================================================================= */
export const GAME_GROUPS = [
  { id: "all", label: "🌟 全部遊戲" },
  { id: "junior_science", label: "🔬 國中理化" },
  { id: "preschool", label: "🧸 幼教" },
  { id: "sports_fun", label: "⚾ 體感休閒" }
];

export const GAMES_CATALOG = [
  {
    id: "periodic_table",
    group: "junior_science",
    groupLabel: "🔬 國中理化",
    name: "元素週期表練功坊",
    icon: "🧪",
    desc: "元素認識、隕石射擊挑戰、AI 手部體感、課堂投影與填空練習，支援 4 種實戰道具與結算自動賺點！",
    url: "./periodic-table.html?v=20270103b",
    badge: "已深度串接道具＆點數",
    accent: "#9b72cf"
  },
  {
    id: "chemical_formula",
    group: "junior_science",
    groupLabel: "🔬 國中理化",
    name: "化學式射擊練功坊",
    icon: "⚗️",
    desc: "國中理化八下第 3 章六大類化學式！含迷思誘答引擎、AI 手部體感、背誦閃卡、填空測驗與 4 種實戰道具！",
    url: "./chemical-formula.html?v=20270103b",
    badge: "已深度串接道具＆點數",
    accent: "#38bdf8"
  },
  {
    id: "mole_station",
    group: "junior_science",
    groupLabel: "🔬 國中理化",
    name: "莫耳黃金轉運站",
    icon: "🚉",
    desc: "國中理化莫耳數、質量、分子數與原子數四站換算！搭配進除出乘動態星圖、三步組裝操作台與 4 種實戰道具！",
    url: "./mole-station.html?v=20270103b",
    badge: "已深度串接道具＆點數",
    accent: "#f59ec0"
  },
  {
    id: "redox_challenge",
    group: "junior_science",
    groupLabel: "🔬 國中理化",
    name: "氧化還原大挑戰",
    icon: "🔥",
    desc: "國中理化八下第 2 章（燃燒氧化、搶氧煉鐵、生活氧化還原）完整 30 題！含搶氧對決卡、+/- 推理表、翻牌速查表與 4 種實戰道具！",
    url: "./redox-challenge.html?v=20270103b",
    badge: "已深度串接道具＆點數",
    accent: "#fb923c"
  },
  {
    id: "le_chatelier_racer",
    group: "junior_science",
    groupLabel: "🔬 國中理化",
    name: "平衡衝刺：勒沙特列賽道",
    icon: "🏎️",
    desc: "純粹練習化學平衡向左／向右移動（無陷阱題）！Canvas 俯視馬卡龍賽車、充裕思考後一鍵衝刺、AI 手部體感與 4 種實戰道具！",
    url: "./le-chatelier-racer.html?v=20270103b",
    badge: "NEW・支援體感＆道具",
    accent: "#f59ec0"
  },
  {
    id: "bopomofo_shooter",
    group: "preschool",
    groupLabel: "🧸 幼教",
    name: "注音符號體感射擊練功坊",
    icon: "🎈",
    desc: "專為幼教啟蒙設計！預設隕石落下 5 段調速（可切漂浮不扣血）、階段一「符號找一樣」、預錄標準台灣女聲零延遲發音、10 組易混字形對照與 AI 手部體感 0.4 秒懸停射擊！",
    url: "./bopomofo-shooter.html?v=20270103b",
    badge: "🧸 幼教・支援體感",
    accent: "#f59ec0"
  },
  {
    id: "baseball_duel",
    group: "sports_fun",
    groupLabel: "⚾ 體感休閒",
    name: "決戰好球帶：投打對決",
    icon: "⚾",
    desc: "富邦藍主場打擊實戰 BSO（看暗號／選球保送／全壘打）＋九宮格神投手甩速！支援 AI 手部體感與 4 種實戰道具！",
    url: "./baseball-duel.html?v=20270103b",
    badge: "⚾ 體感・投打雙模式",
    accent: "#38bdf8"
  }
];

/* =========================================================================
   2. 角色基底與商店徹底分類（四大主分類 + 外觀/寵物子分類 + 遊戲專屬子分類）
   ========================================================================= */
export const AVATAR_BASES = [
  { id: "boy", name: "陽光男學生", icon: "👦", img: "./img-boy.webp", desc: "清爽短髮＋校園制服" },
  { id: "girl", name: "活力女學生", icon: "👧", img: "./img-girl.webp?v=2", desc: "俏麗髮型＋蝴蝶結制服" }
];

export const SHOP_CATEGORIES = [
  { id: "universal", label: "🌟 跨遊戲通用", desc: "所有遊戲皆可帶進去使用的實用消耗道具" },
  { id: "game_specific", label: "🎮 遊戲專屬道具", desc: "依遊戲獨立分類，不與其他遊戲混淆" },
  { id: "avatar", label: "👗 角色外觀與寵物", desc: "永久擁有、自由穿脫，所有遊戲同步顯示你的角色" },
  { id: "reward", label: "🎫 實體課堂獎勵", desc: "累積高點數兌換，於背包由老師輸入核銷碼扣除" }
];

export const AVATAR_SLOTS = [
  { id: "all", label: "全部" },
  { id: "pet", label: "🐾 寵物夥伴" },
  { id: "hat", label: "🎩 頭飾" },
  { id: "outfit", label: "🥼 服裝" },
  { id: "accessory", label: "🥽 配件" },
  { id: "bg", label: "🖼️ 背景" },
  { id: "frame", label: "✨ 外框" }
];

export const SHOP_CATALOG = [
  // ---- 🌟 跨遊戲通用道具 ----
  {
    id: "hint_card",
    name: "通用提示卡",
    icon: "🔍",
    img: "./img-item-hint.webp",
    price: 20,
    category: "universal",
    type: "consumable",
    desc: "全站所有遊戲（理化與幼教）皆可使用：排除一半錯誤選項／泡泡，或高亮正解並顯示關鍵提示！"
  },
  {
    id: "double_points",
    name: "雙倍點數卡",
    icon: "⚡",
    img: "./img-item-double.webp",
    price: 30,
    category: "universal",
    type: "consumable",
    desc: "本局結算獲得的銀行點數 ×2（上限同步提升為 60 點），高分衝刺必備！"
  },

  // ---- 🎮 遊戲專屬道具：元素週期表練功坊 ----
  {
    id: "slow_time",
    name: "隕石時間減速卡",
    icon: "❄️",
    img: "./img-item-slow.webp",
    price: 25,
    category: "game_specific",
    gameId: "periodic_table",
    type: "consumable",
    desc: "射擊中發動：場上隕石落下速度減慢 55%（持續 3 題，附冰藍光暈特效）。"
  },
  {
    id: "extra_life",
    name: "射擊回復愛心卡",
    icon: "❤️",
    img: "./img-item-life.webp",
    price: 35,
    category: "game_specific",
    gameId: "periodic_table",
    type: "consumable",
    desc: "射擊中血量吃緊時發動：立即回復 +2 顆愛心（最多補至 5 顆），續命衝連擊！"
  },

  // ---- 🎮 遊戲專屬道具：化學式射擊練功坊 ----
  {
    id: "chem_slow",
    name: "化學冷凍減速卡",
    icon: "❄️",
    img: "./img-item-slow.webp",
    price: 25,
    category: "game_specific",
    gameId: "chemical_formula",
    type: "consumable",
    desc: "射擊中發動：場上化學式隕石落速減慢 55%（持續 3 題，附冰藍光暈特效）。"
  },
  {
    id: "chem_life",
    name: "化學護盾回血卡",
    icon: "❤️",
    img: "./img-item-life.webp",
    price: 35,
    category: "game_specific",
    gameId: "chemical_formula",
    type: "consumable",
    desc: "射擊中血量吃緊時發動：立即回復 +2 顆愛心（最多補至 5 顆），續命衝連擊！"
  },

  // ---- 🎮 遊戲專屬道具：莫耳黃金轉運站 ----
  {
    id: "mole_freeze",
    name: "轉運凍結卡",
    icon: "❄️",
    img: "./img-item-slow.webp",
    price: 25,
    category: "game_specific",
    gameId: "mole_station",
    type: "consumable",
    desc: "換算挑戰中發動：凍結倒數計時器（持續 3 題，附冰藍進度條特效），從容算完莫耳換算！"
  },
  {
    id: "mole_life",
    name: "莫耳護盾回血卡",
    icon: "❤️",
    img: "./img-item-life.webp",
    price: 35,
    category: "game_specific",
    gameId: "mole_station",
    type: "consumable",
    desc: "換算挑戰血量吃緊時發動：立即回復 +2 顆愛心（最多補至 5 顆），穩穩衝刺連擊！"
  },

  // ---- 🎮 遊戲專屬道具：氧化還原大挑戰 ----
  {
    id: "redox_freeze",
    name: "氧化凍結卡",
    icon: "❄️",
    img: "./img-item-slow.webp",
    price: 25,
    category: "game_specific",
    gameId: "redox_challenge",
    type: "consumable",
    desc: "答題中發動：立即凍結本題倒數計時（附冰藍進度條），從容推理搶氧與實驗表格！"
  },
  {
    id: "redox_life",
    name: "氧化護盾回血卡",
    icon: "❤️",
    img: "./img-item-life.webp",
    price: 35,
    category: "game_specific",
    gameId: "redox_challenge",
    type: "consumable",
    desc: "挑戰血量吃緊時發動：立即回復 +2 顆愛心（最多補至 5 顆），保住連擊衝高分！"
  },

  // ---- 🎮 遊戲專屬道具：平衡衝刺：勒沙特列賽道 ----
  {
    id: "racer_freeze",
    name: "賽道加時凍結卡",
    icon: "❄️",
    img: "./img-item-slow.webp",
    price: 25,
    category: "game_specific",
    gameId: "le_chatelier_racer",
    type: "consumable",
    desc: "賽道思考階段發動：凍結本題倒數計時，想清楚向左或向右再一鍵衝刺過門！"
  },
  {
    id: "racer_life",
    name: "賽道回復愛心卡",
    icon: "❤️",
    img: "./img-item-life.webp",
    price: 35,
    category: "game_specific",
    gameId: "le_chatelier_racer",
    type: "consumable",
    desc: "賽道血量吃緊時發動：立即回復 +2 顆愛心（最多補至 3 顆），穩穩衝線拿高分！"
  },

  // ---- 🎮 遊戲專屬道具：注音符號體感射擊練功坊（幼教） ----
  {
    id: "bopo_slow",
    name: "泡泡慢速卡",
    icon: "❄️",
    img: "./img-item-slow.webp",
    price: 25,
    category: "game_specific",
    gameId: "bopomofo_shooter",
    type: "consumable",
    desc: "注音挑戰中發動：場上泡泡移動速度減慢 55%（持續 3 題，附冰藍光暈特效），小朋友輕鬆瞄準！"
  },
  {
    id: "bopo_life",
    name: "注音護盾回血卡",
    icon: "❤️",
    img: "./img-item-life.webp",
    price: 35,
    category: "game_specific",
    gameId: "bopomofo_shooter",
    type: "consumable",
    desc: "挑戰血量吃緊時發動：立即回復 +2 顆愛心（最多補至 5 顆），開心地繼續認識注音！"
  },

  // ---- 🎮 遊戲專屬道具：決戰好球帶：投打對決（體感休閒） ----
  {
    id: "baseball_slow",
    name: "棒球子彈時間卡",
    icon: "❄️",
    img: "./img-item-slow.webp",
    price: 25,
    category: "game_specific",
    gameId: "baseball_duel",
    type: "consumable",
    desc: "投打對決中發動：來球速度減慢（持續 3 球），從容看準好壞球與揮棒時機！"
  },
  {
    id: "baseball_heal",
    name: "九局續命加碼卡",
    icon: "❤️",
    img: "./img-item-life.webp",
    price: 35,
    category: "game_specific",
    gameId: "baseball_duel",
    type: "consumable",
    desc: "比賽緊要關頭發動：減少 2 出局數、10 球／投球制加碼 +2 球（限時制 +10 秒）！"
  },

  // ---- 👗 角色外觀與寵物：🐾 寵物夥伴 ----
  {
    id: "pet_cat",
    name: "橘貓助教",
    icon: "🐱",
    img: "./img-pet-cat.webp",
    price: 160,
    category: "avatar",
    slot: "pet",
    type: "permanent",
    desc: "坐在你身旁的超萌小橘貓，陪你一起刷元素表與挑戰高分！"
  },
  {
    id: "pet_rabbit",
    name: "實驗兔寶",
    icon: "🐰",
    img: "./img-pet-rabbit.webp",
    price: 170,
    category: "avatar",
    slot: "pet",
    type: "permanent",
    desc: "粉紅長耳小白兔，乖乖在身邊幫你加油打氣。"
  },
  {
    id: "pet_shiba",
    name: "柴犬隊長",
    icon: "🐶",
    img: "./img-pet-shiba.webp",
    price: 180,
    category: "avatar",
    slot: "pet",
    type: "permanent",
    desc: "繫著紅色小領巾的微笑小柴犬，忠心陪伴每一局挑戰！"
  },
  {
    id: "pet_owl",
    name: "智慧貓頭鷹",
    icon: "🦉",
    img: "./img-pet-owl.webp",
    price: 200,
    category: "avatar",
    slot: "pet",
    type: "permanent",
    desc: "戴著圓眼鏡的理化博士貓頭鷹，滿滿學霸氣場。"
  },
  {
    id: "pet_robot",
    name: "AI 漂浮小機",
    icon: "🤖",
    img: "./img-pet-robot.webp",
    price: 220,
    category: "avatar",
    slot: "pet",
    type: "permanent",
    desc: "漂浮在肩旁的發光迷你小機器人，科技感十足！"
  },

  // ---- 👗 角色外觀與寵物：🎩 頭飾 ----
  {
    id: "hat_grad",
    name: "博士學士帽",
    icon: "🎓",
    price: 80,
    category: "avatar",
    slot: "hat",
    type: "permanent",
    desc: "經典金色流蘇學士帽，戴上立刻變身理化小博士。"
  },
  {
    id: "hat_wizard",
    name: "煉金巫師帽",
    icon: "🧙‍♂️",
    price: 110,
    category: "avatar",
    slot: "hat",
    type: "permanent",
    desc: "深紫星光煉金帽，散發神秘化學實驗氣息。"
  },
  {
    id: "hat_crown",
    name: "黃金皇冠",
    icon: "👑",
    price: 150,
    category: "avatar",
    slot: "hat",
    type: "permanent",
    desc: "閃耀寶石皇冠，班上最高分王者的榮耀象徵！"
  },

  // ---- 👗 角色外觀與寵物：🥼 服裝 ----
  {
    id: "outfit_labcoat",
    name: "理化實驗白袍",
    icon: "🥼",
    price: 100,
    category: "avatar",
    slot: "outfit",
    type: "permanent",
    desc: "帥氣白色實驗袍搭配口袋試管，專業實驗家造型。"
  },
  {
    id: "outfit_astro",
    name: "太空探索服",
    icon: "🧑‍🚀",
    price: 160,
    category: "avatar",
    slot: "outfit",
    type: "permanent",
    desc: "星際任務白色太空服，準備好射擊宇宙元素隕石了嗎？"
  },

  // ---- 👗 角色外觀與寵物：🥽 配件 ----
  {
    id: "acc_goggles",
    name: "實驗護目鏡",
    icon: "🥽",
    price: 60,
    category: "avatar",
    slot: "accessory",
    type: "permanent",
    desc: "安全實驗第一名！水藍色反光護目鏡超有型。"
  },
  {
    id: "acc_star",
    name: "星星墨鏡",
    icon: "🕶️",
    price: 80,
    category: "avatar",
    slot: "accessory",
    type: "permanent",
    desc: "酷炫金黃星星造型墨鏡，答對連擊超帥氣！"
  },

  // ---- 👗 角色外觀與寵物：🖼️ 背景 ----
  {
    id: "bg_lab",
    name: "彩虹燒瓶實驗室",
    icon: "🧪",
    price: 90,
    category: "avatar",
    slot: "bg",
    type: "permanent",
    desc: "夢幻泡泡與燒瓶環繞的彩色實驗室背景。"
  },
  {
    id: "bg_galaxy",
    name: "宇宙星雲",
    icon: "🌌",
    price: 120,
    category: "avatar",
    slot: "bg",
    type: "permanent",
    desc: "深藍紫璀璨星空與流星劃過的浩瀚宇宙背景。"
  },

  // ---- 👗 角色外觀與寵物：✨ 外框 ----
  {
    id: "frame_gold",
    name: "黃金榮耀頭像框",
    icon: "✨",
    price: 160,
    category: "avatar",
    slot: "frame",
    type: "permanent",
    desc: "永久解鎖專屬發光金色外框，大廳與所有遊戲同步閃耀！"
  },

  // ---- 🎫 實體課堂獎勵 ----
  {
    id: "homework_pass",
    name: "免作業券",
    icon: "🎫",
    img: "./img-item-homework.webp",
    price: 240,
    category: "reward",
    type: "reward",
    desc: "實體課堂兌換券，於背包中由老師輸入核銷碼扣除（限當面兌換）。"
  }
];

export const ITEM_MAP = Object.fromEntries(SHOP_CATALOG.map((it) => [it.id, it]));
export const GAME_MAP = Object.fromEntries(GAMES_CATALOG.map((g) => [g.id, g]));

/* =========================================================================
   3. 跨遊戲統一「點數經濟平衡公式」
   ========================================================================= */
export const STARTING_POINTS = 10;
export const SINGLE_ROUND_BASE_CAP = 30;

export function calcGameReward({ correct = 0, total = 0, maxCombo = 0, doubleActive = false, motionHits = null, manualHits = null } = {}) {
  const safeCorrect = Math.max(0, Math.floor(Number(correct) || 0));
  const safeTotal = Math.max(safeCorrect, Math.floor(Number(total) || 0));
  const safeCombo = Math.max(0, Math.floor(Number(maxCombo) || 0));

  if (safeCorrect < 5 || (safeTotal > 0 && safeCorrect / safeTotal < 0.6)) {
    return {
      points: 0,
      base: 0,
      comboBonus: 0,
      accBonus: 0,
      raw: 0,
      capped: false,
      multiplier: doubleActive ? 2 : 1,
      reason: "單局需至少答對 5 題且正確率達 60% 以上才發放點數"
    };
  }

  const base = safeCorrect * 1;
  const comboBonus = Math.floor(safeCombo / 10) * 3;
  const accBonus = safeTotal >= 15 && safeCorrect / safeTotal >= 0.9 ? 5 : 0;
  const sum = base + comboBonus + accBonus;
  const capped = sum > SINGLE_ROUND_BASE_CAP;
  const baseRaw = Math.min(SINGLE_ROUND_BASE_CAP, sum);

  // 體感 vs. 鍵鼠加權倍率：體感 100%，鍵鼠 1/6（依逐次命中比例防作弊！）
  let inputMult = 1;
  let inputMode = "standard";
  let inputLabel = "";
  if (motionHits !== null || manualHits !== null) {
    const mHits = Math.max(0, Number(motionHits) || 0);
    const kHits = Math.max(0, Number(manualHits) || 0);
    const totalHits = mHits + kHits;
    if (totalHits === 0 || mHits === 0) {
      inputMult = 1 / 6;
      inputMode = "manual";
      inputLabel = "🖱️ 鍵鼠練習模式（1/6，開啟鏡頭體感享 100% 全額！）";
    } else if (kHits === 0) {
      inputMult = 1;
      inputMode = "motion";
      inputLabel = "📷 體感全額回饋（100%）";
    } else {
      const ratio = mHits / totalHits;
      inputMult = ratio * 1 + (1 - ratio) * (1 / 6);
      inputMode = "mixed";
      inputLabel = `⚖️ 混合操作（體感 ${Math.round(ratio * 100)}%，加權 ${Math.round(inputMult * 100)}%）`;
    }
  }

  const raw = baseRaw > 0 ? Math.max(1, Math.floor(baseRaw * inputMult)) : 0;
  const multiplier = doubleActive ? 2 : 1;
  const points = raw * multiplier;

  return {
    points,
    base,
    comboBonus,
    accBonus,
    raw,
    baseRaw,
    inputMult,
    inputMode,
    inputLabel,
    capped,
    multiplier,
    reason: ""
  };
}

/* =========================================================================
   4. 純 SVG 角色＋換裝＋可愛寵物渲染引擎（免外部圖片、全站通用）
   ========================================================================= */
function renderPetSVG(petId) {
  switch (petId) {
    case "pet_cat":
      return `
        <g transform="translate(106,96)">
          <ellipse cx="0" cy="24" rx="18" ry="6" fill="rgba(0,0,0,0.12)"/>
          <path d="M12,16 Q26,8 22,-4" fill="none" stroke="#f59e0b" stroke-width="5" stroke-linecap="round"/>
          <ellipse cx="0" cy="10" rx="15" ry="14" fill="#fbbf24" stroke="#b45309" stroke-width="2"/>
          <ellipse cx="0" cy="13" rx="8" ry="9" fill="#fef3c7"/>
          <circle cx="0" cy="-6" r="13" fill="#fbbf24" stroke="#b45309" stroke-width="2"/>
          <polygon points="-11,-12 -13,-24 -3,-17" fill="#fbbf24" stroke="#b45309" stroke-width="1.8" stroke-linejoin="round"/>
          <polygon points="11,-12 13,-24 3,-17" fill="#fbbf24" stroke="#b45309" stroke-width="1.8" stroke-linejoin="round"/>
          <polygon points="-9,-14 -10,-20 -5,-16" fill="#fda4af"/>
          <polygon points="9,-14 10,-20 5,-16" fill="#fda4af"/>
          <line x1="-2" y1="-17" x2="-2" y2="-13" stroke="#b45309" stroke-width="1.6" stroke-linecap="round"/>
          <line x1="2" y1="-17" x2="2" y2="-13" stroke="#b45309" stroke-width="1.6" stroke-linecap="round"/>
          <circle cx="-4.5" cy="-6" r="2" fill="#1e293b"/>
          <circle cx="4.5" cy="-6" r="2" fill="#1e293b"/>
          <circle cx="-5.2" cy="-6.8" r="0.7" fill="#fff"/>
          <circle cx="3.8" cy="-6.8" r="0.7" fill="#fff"/>
          <polygon points="0,-3 -2,-1 2,-1" fill="#fb7185"/>
          <circle cx="-8.5" cy="-3" r="2.2" fill="#fda4af" opacity="0.65"/>
          <circle cx="8.5" cy="-3" r="2.2" fill="#fda4af" opacity="0.65"/>
          <rect x="-8" y="2" width="16" height="4" rx="2" fill="#ef4444"/>
          <circle cx="0" cy="6" r="3" fill="#fde047" stroke="#b45309" stroke-width="1"/>
        </g>`;
    case "pet_rabbit":
      return `
        <g transform="translate(106,96)">
          <ellipse cx="0" cy="24" rx="18" ry="6" fill="rgba(0,0,0,0.12)"/>
          <circle cx="14" cy="14" r="5" fill="#fff" stroke="#cbd5e1" stroke-width="1.5"/>
          <ellipse cx="-6" cy="-24" rx="4.5" ry="12" transform="rotate(-12 -6 -24)" fill="#fff" stroke="#94a3b8" stroke-width="1.8"/>
          <ellipse cx="-6" cy="-24" rx="2.3" ry="8" transform="rotate(-12 -6 -24)" fill="#fda4af"/>
          <ellipse cx="6" cy="-24" rx="4.5" ry="12" transform="rotate(12 6 -24)" fill="#fff" stroke="#94a3b8" stroke-width="1.8"/>
          <ellipse cx="6" cy="-24" rx="2.3" ry="8" transform="rotate(12 6 -24)" fill="#fda4af"/>
          <ellipse cx="0" cy="10" rx="14" ry="13" fill="#fff" stroke="#94a3b8" stroke-width="2"/>
          <circle cx="0" cy="-6" r="13" fill="#fff" stroke="#94a3b8" stroke-width="2"/>
          <circle cx="-4.5" cy="-6" r="2.1" fill="#1e293b"/>
          <circle cx="4.5" cy="-6" r="2.1" fill="#1e293b"/>
          <circle cx="-5.2" cy="-6.8" r="0.7" fill="#fff"/>
          <circle cx="3.8" cy="-6.8" r="0.7" fill="#fff"/>
          <circle cx="-8.5" cy="-2" r="2.6" fill="#fda4af" opacity="0.65"/>
          <circle cx="8.5" cy="-2" r="2.6" fill="#fda4af" opacity="0.65"/>
          <path d="M-2,-2 Q0,0 2,-2" fill="none" stroke="#fb7185" stroke-width="1.6" stroke-linecap="round"/>
          <path d="M-12,12 L-5,17 L-10,20 Z" fill="#f97316"/>
          <path d="M-13,11 L-15,9 M-12,11 L-11,8" stroke="#22c55e" stroke-width="1.8" stroke-linecap="round"/>
        </g>`;
    case "pet_shiba":
      return `
        <g transform="translate(106,96)">
          <ellipse cx="0" cy="24" rx="18" ry="6" fill="rgba(0,0,0,0.12)"/>
          <path d="M12,13 Q24,6 19,-2" fill="none" stroke="#d97706" stroke-width="5" stroke-linecap="round"/>
          <ellipse cx="0" cy="10" rx="15" ry="13" fill="#e59a3a" stroke="#92400e" stroke-width="2"/>
          <ellipse cx="0" cy="14" rx="9" ry="8" fill="#fef3c7"/>
          <polygon points="-12,-10 -15,-22 -4,-15" fill="#e59a3a" stroke="#92400e" stroke-width="1.8" stroke-linejoin="round"/>
          <polygon points="12,-10 15,-22 4,-15" fill="#e59a3a" stroke="#92400e" stroke-width="1.8" stroke-linejoin="round"/>
          <circle cx="0" cy="-6" r="13.5" fill="#e59a3a" stroke="#92400e" stroke-width="2"/>
          <ellipse cx="-5" cy="-2" rx="5.5" ry="5" fill="#fef3c7"/>
          <ellipse cx="5" cy="-2" rx="5.5" ry="5" fill="#fef3c7"/>
          <ellipse cx="0" cy="0" rx="7" ry="5.5" fill="#fef3c7"/>
          <circle cx="-5.5" cy="-9.5" r="1.6" fill="#fef3c7"/>
          <circle cx="5.5" cy="-9.5" r="1.6" fill="#fef3c7"/>
          <circle cx="-5" cy="-6" r="2" fill="#1e293b"/>
          <circle cx="5" cy="-6" r="2" fill="#1e293b"/>
          <ellipse cx="0" cy="-2.5" rx="2.4" ry="1.8" fill="#1e293b"/>
          <path d="M-3,1 Q0,4 3,1" fill="none" stroke="#92400e" stroke-width="1.6" stroke-linecap="round"/>
          <path d="M-9,4 L9,4 L0,13 Z" fill="#ef4444" stroke="#991b1b" stroke-width="1.2"/>
        </g>`;
    case "pet_owl":
      return `
        <g transform="translate(106,96)">
          <ellipse cx="0" cy="24" rx="17" ry="5.5" fill="rgba(0,0,0,0.12)"/>
          <ellipse cx="0" cy="6" rx="15" ry="17" fill="#6366f1" stroke="#312e81" stroke-width="2"/>
          <ellipse cx="0" cy="11" rx="10" ry="11" fill="#e0e7ff"/>
          <ellipse cx="-14" cy="7" rx="4.5" ry="10" transform="rotate(14 -14 7)" fill="#4f46e5" stroke="#312e81" stroke-width="1.6"/>
          <ellipse cx="14" cy="7" rx="4.5" ry="10" transform="rotate(-14 14 7)" fill="#4f46e5" stroke="#312e81" stroke-width="1.6"/>
          <polygon points="-10,-7 -13,-16 -4,-10" fill="#4f46e5" stroke="#312e81" stroke-width="1.5"/>
          <polygon points="10,-7 13,-16 4,-10" fill="#4f46e5" stroke="#312e81" stroke-width="1.5"/>
          <circle cx="-5.5" cy="-3" r="5" fill="#fff" stroke="#312e81" stroke-width="1.6"/>
          <circle cx="5.5" cy="-3" r="5" fill="#fff" stroke="#312e81" stroke-width="1.6"/>
          <circle cx="-5.5" cy="-3" r="2.2" fill="#1e293b"/>
          <circle cx="5.5" cy="-3" r="2.2" fill="#1e293b"/>
          <circle cx="-5.5" cy="-3" r="5.6" fill="none" stroke="#f59e0b" stroke-width="1.6"/>
          <circle cx="5.5" cy="-3" r="5.6" fill="none" stroke="#f59e0b" stroke-width="1.6"/>
          <line x1="-0.3" y1="-3" x2="0.3" y2="-3" stroke="#f59e0b" stroke-width="1.8"/>
          <polygon points="0,0 -3,4.5 3,4.5" fill="#f59e0b"/>
          <path d="M-7,22 L-4,22 M4,22 L7,22" stroke="#f59e0b" stroke-width="3" stroke-linecap="round"/>
        </g>`;
    case "pet_robot":
      return `
        <g transform="translate(107,60)">
          <animateTransform attributeName="transform" type="translate" values="107,60;107,53;107,60" dur="2.8s" repeatCount="indefinite"/>
          <line x1="0" y1="-15" x2="0" y2="-23" stroke="#38bdf8" stroke-width="2.5"/>
          <circle cx="0" cy="-25" r="3.5" fill="#38bdf8"/>
          <rect x="-15" y="-15" width="30" height="23" rx="8" fill="#f8fafc" stroke="#0284c7" stroke-width="2.2"/>
          <rect x="-11" y="-10" width="22" height="12" rx="4" fill="#0f172a"/>
          <circle cx="-5" cy="-4" r="2.6" fill="#38bdf8"/>
          <circle cx="5" cy="-4" r="2.6" fill="#38bdf8"/>
          <path d="M-3,1 Q0,3 3,1" fill="none" stroke="#38bdf8" stroke-width="1.4" stroke-linecap="round"/>
          <ellipse cx="0" cy="14" rx="8" ry="4" fill="#38bdf8" opacity="0.45"/>
          <rect x="-18" y="-7" width="4" height="8" rx="2" fill="#0284c7"/>
          <rect x="14" y="-7" width="4" height="8" rx="2" fill="#0284c7"/>
        </g>`;
    default:
      return "";
  }
}

export function renderAvatarSVG(profile, size = 120) {
  const av = profile?.avatar || {};
  const base = av.base === "girl" ? "girl" : "boy";
  const hat = av.hat || "";
  const outfit = av.outfit || "";
  const acc = av.accessory || "";
  const pet = av.pet || "";
  const bg = av.bg || "";
  const hasGoldFrame = av.frame === "frame_gold";

  // 1. 背景層
  let bgMarkup = `
    <defs>
      <linearGradient id="avBgDefault" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#e0f2fe"/><stop offset="100%" stop-color="#ede9fe"/>
      </linearGradient>
      <linearGradient id="avBgLab" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#cffafe"/><stop offset="50%" stop-color="#f5d0fe"/><stop offset="100%" stop-color="#fef08a"/>
      </linearGradient>
      <linearGradient id="avBgGalaxy" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#0f172a"/><stop offset="55%" stop-color="#312e81"/><stop offset="100%" stop-color="#581c87"/>
      </linearGradient>
      <linearGradient id="avGoldRing" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#fde047"/><stop offset="50%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#fef08a"/>
      </linearGradient>
      <clipPath id="avClip"><circle cx="70" cy="70" r="64"/></clipPath>
    </defs>`;

  if (bg === "bg_lab") {
    bgMarkup += `<circle cx="70" cy="70" r="64" fill="url(#avBgLab)"/>
      <g clip-path="url(#avClip)" opacity="0.65">
        <circle cx="24" cy="28" r="7" fill="#fff"/>
        <circle cx="112" cy="34" r="9" fill="#67e8f9"/>
        <circle cx="32" cy="108" r="6" fill="#f0abfc"/>
        <circle cx="118" cy="64" r="5" fill="#fde047"/>
        <path d="M16,60 L22,60 L28,74 L10,74 Z" fill="#34d399" stroke="#059669" stroke-width="1.5"/>
      </g>`;
  } else if (bg === "bg_galaxy") {
    bgMarkup += `<circle cx="70" cy="70" r="64" fill="url(#avBgGalaxy)"/>
      <g clip-path="url(#avClip)">
        <circle cx="22" cy="30" r="1.8" fill="#fff"/><circle cx="44" cy="18" r="1.4" fill="#fde047"/>
        <circle cx="96" cy="24" r="2" fill="#fff"/><circle cx="116" cy="48" r="1.5" fill="#c4b5fd"/>
        <circle cx="26" cy="72" r="1.5" fill="#fde047"/><circle cx="108" cy="84" r="1.8" fill="#fff"/>
        <path d="M18,46 L36,38" stroke="#fde047" stroke-width="1.8" stroke-linecap="round" opacity="0.8"/>
        <circle cx="36" cy="38" r="2" fill="#fff"/>
      </g>`;
  } else {
    bgMarkup += `<circle cx="70" cy="70" r="64" fill="url(#avBgDefault)"/>
      <circle cx="26" cy="28" r="10" fill="#fff" opacity="0.45"/>
      <circle cx="116" cy="42" r="7" fill="#fff" opacity="0.35"/>`;
  }

  // 2. Q 版插畫學生角色層（有寵物時人物微微左移給可愛寵物留空間）
  const shiftX = pet ? -10 : 0;
  const charImg = base === "girl" ? "./img-girl.webp?v=2" : "./img-boy.webp";

  // 3. 服裝輕量疊加（白袍領片 / 太空徽章，不遮住原本可愛臉龐）
  let outfitMarkup = "";
  if (outfit === "outfit_labcoat") {
    outfitMarkup = `
      <g opacity="0.96">
        <path d="M40,138 L44,116 L58,113 L70,132 L82,113 L96,116 L100,138 Z" fill="#f8fafc" stroke="#94a3b8" stroke-width="1.8"/>
        <polygon points="58,113 70,126 52,124" fill="#fff" stroke="#94a3b8" stroke-width="1.3"/>
        <polygon points="82,113 70,126 88,124" fill="#fff" stroke="#94a3b8" stroke-width="1.3"/>
        <rect x="82" y="125" width="9" height="8" rx="2" fill="#e2e8f0" stroke="#94a3b8" stroke-width="1"/>
        <rect x="84.5" y="121" width="3" height="5" rx="1" fill="#ec4899"/>
        <rect x="88" y="122" width="3" height="4" rx="1" fill="#3b82f6"/>
      </g>`;
  } else if (outfit === "outfit_astro") {
    outfitMarkup = `
      <g opacity="0.96">
        <path d="M36,138 L41,115 L56,112 L84,112 L99,115 L104,138 Z" fill="#f1f5f9" stroke="#64748b" stroke-width="2"/>
        <rect x="57" y="121" width="26" height="12" rx="3" fill="#cbd5e1" stroke="#475569" stroke-width="1.3"/>
        <circle cx="63" cy="127" r="2.2" fill="#ef4444"/><circle cx="70" cy="127" r="2.2" fill="#facc15"/><circle cx="77" cy="127" r="2.2" fill="#22c55e"/>
        <rect x="47" y="111" width="46" height="6" rx="3" fill="#38bdf8" stroke="#0284c7" stroke-width="1.4"/>
      </g>`;
  }

  // 4. 配件層（對齊 Q 版插畫雙眼位置 y≈82）
  let accMarkup = "";
  if (acc === "acc_goggles") {
    accMarkup = `
      <rect x="47" y="76" width="46" height="4" rx="2" fill="#1e293b"/>
      <rect x="49" y="74" width="18" height="14" rx="5.5" fill="rgba(56,189,248,0.38)" stroke="#0284c7" stroke-width="2.2"/>
      <rect x="73" y="74" width="18" height="14" rx="5.5" fill="rgba(56,189,248,0.38)" stroke="#0284c7" stroke-width="2.2"/>
      <line x1="53" y1="77" x2="57" y2="82" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>
      <line x1="77" y1="77" x2="81" y2="82" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>`;
  } else if (acc === "acc_star") {
    accMarkup = `
      <line x1="45" y1="81" x2="95" y2="81" stroke="#b45309" stroke-width="2.2"/>
      <polygon points="59,72 61.5,78 68,78 62.8,82 64.5,88 59,84.5 53.5,88 55.2,82 50,78 56.5,78" fill="#facc15" stroke="#b45309" stroke-width="1.4"/>
      <polygon points="81,72 83.5,78 90,78 84.8,82 86.5,88 81,84.5 75.5,88 77.2,82 72,78 78.5,78" fill="#facc15" stroke="#b45309" stroke-width="1.4"/>`;
  }

  // 5. 頭飾層（放在預留的頭頂空白處 y≈10..42）
  const hatY = 0;
  let hatMarkup = "";
  if (hat === "hat_grad") {
    hatMarkup = `
      <g transform="translate(0,${hatY})">
        <rect x="52" y="34" width="36" height="11" rx="3" fill="#1e293b"/>
        <polygon points="70,18 106,33 70,44 34,33" fill="#0f172a" stroke="#334155" stroke-width="1.5"/>
        <line x1="94" y1="36" x2="98" y2="54" stroke="#facc15" stroke-width="2.4"/>
        <circle cx="98" cy="56" r="3.4" fill="#facc15"/>
      </g>`;
  } else if (hat === "hat_wizard") {
    hatMarkup = `
      <g transform="translate(0,${hatY})">
        <ellipse cx="70" cy="40" rx="35" ry="8" fill="#581c87" stroke="#3b0764" stroke-width="2"/>
        <path d="M46,40 L68,9 L84,19 L94,40 Z" fill="#7e22ce" stroke="#3b0764" stroke-width="2"/>
        <polygon points="68,22 70,26.5 75,26.5 71,29.5 72,34 68,31.2 64,34 65,29.5 61,26.5 66,26.5" fill="#fde047"/>
      </g>`;
  } else if (hat === "hat_crown") {
    hatMarkup = `
      <g transform="translate(0,${hatY})">
        <polygon points="48,43 51,23 61,33 70,17 79,33 89,23 92,43" fill="#facc15" stroke="#b45309" stroke-width="2" stroke-linejoin="round"/>
        <circle cx="70" cy="36" r="3.3" fill="#ef4444"/>
        <circle cx="57" cy="37" r="2.4" fill="#38bdf8"/>
        <circle cx="83" cy="37" r="2.4" fill="#22c55e"/>
      </g>`;
  }

  // 6. 可愛寵物插畫層（使用透明 WebP）
  const petItem = pet ? ITEM_MAP[pet] : null;
  let petMarkup = "";
  if (petItem?.img) {
    if (pet === "pet_robot") {
      petMarkup = `
        <g transform="translate(90, 44)">
          <animateTransform attributeName="transform" type="translate" values="90,44;90,37;90,44" dur="2.6s" repeatCount="indefinite"/>
          <image href="${petItem.img}" x="0" y="0" width="44" height="44" preserveAspectRatio="xMidYMid meet"/>
        </g>`;
    } else {
      petMarkup = `<image href="${petItem.img}" x="81" y="76" width="52" height="52" preserveAspectRatio="xMidYMid meet"/>`;
    }
  } else if (pet) {
    petMarkup = renderPetSVG(pet);
  }

  // 7. 外框層
  const frameMarkup = hasGoldFrame
    ? `<circle cx="70" cy="70" r="65.5" fill="none" stroke="url(#avGoldRing)" stroke-width="6">
         <animate attributeName="stroke-opacity" values="0.82;1;0.82" dur="2.4s" repeatCount="indefinite"/>
       </circle>`
    : `<circle cx="70" cy="70" r="64.5" fill="none" stroke="rgba(148,163,184,0.45)" stroke-width="2.5"/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 140" width="${size}" height="${size}" role="img" aria-label="學生專屬角色頭像">
    ${bgMarkup}
    <g clip-path="url(#avClip)">
      <g transform="translate(${shiftX}, 0)">
        <image href="${charImg}" x="3" y="4" width="134" height="134" preserveAspectRatio="xMidYMax meet"/>
        ${outfitMarkup}
        ${accMarkup}
        ${hatMarkup}
      </g>
      ${petMarkup}
    </g>
    ${frameMarkup}
  </svg>`;
}

/* =========================================================================
   5. 錢包核心狀態管理（Firebase 雲端模式 / 本機體驗模式）
   ========================================================================= */
const LOCAL_KEY = "student_wallet_demo_v1";
const BC_CHANNEL = "student_wallet_sync";
const BG_OFFLINE_MS = 60_000; // 切背景超過 60 秒自動 goOffline 釋放 Spark 連線名額
export const STUDENT_SESSION_KEY = "ddjh_lobby_student_session";
const STUDENT_PWD_SALT = "ddjh-lobby-stu-pwd-v1:";
const LOCAL_STUDENT_ACCOUNTS_KEY = "student_accounts_demo_v1";
const LOCAL_STUDENT_WALLET_PREFIX = "student_wallet_demo_stu_";

let initialized = false;
let initPromise = null;
let mode = "local"; // "firebase" | "local"
let currentUser = null;
let currentProfile = null;
let listeners = new Set();
let fb = null;
let fbProfileUnsub = null;
let bc = null;
let bgTimer = null;

function sanitizeKeyPart(s) {
  return String(s || "")
    .trim()
    .replace(/[.#$/[\]\s]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "");
}

export function slugifySchool(school) {
  const raw = String(school || "").trim();
  if (!raw) return "school";
  if (raw.includes("大墩")) return "ddjh";
  const ascii = raw.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
  if (ascii && ascii.length >= 2) return ascii.slice(0, 16);
  // 穩定的 FNV-1a 短雜湊（供其他中文校名產生跨屆一致代碼）
  let h = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return "s" + (h >>> 0).toString(16).slice(0, 8);
}

export function buildStudentUid(school, enrollmentYear, studentId) {
  const slug = slugifySchool(school);
  const year = sanitizeKeyPart(enrollmentYear || "0");
  const sid = sanitizeKeyPart(studentId);
  return `stu_${slug}_${year}_${sid}`;
}

export function formatStudentDisplayName(acc) {
  const grade = String(acc?.grade || "").trim();
  const cls = String(acc?.className || "").trim();
  const clsPad = /^\d$/.test(cls) ? `0${cls}` : cls;
  const seat = String(acc?.seatNo || "").trim();
  const name = String(acc?.name || "").trim();
  if (grade && clsPad && seat && name) return `${grade}${clsPad} ${seat}號 ${name}`;
  if (name && acc?.studentId) return `${name} (${acc.studentId})`;
  return name || String(acc?.studentId || "同學");
}

export async function hashStudentPassword(plain) {
  const text = STUDENT_PWD_SALT + String(plain ?? "");
  const bytes = new TextEncoder().encode(text);
  const buf = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function isMiniGamePage() {
  try {
    const p = String(window.location?.pathname || "").toLowerCase();
    if (!p || p.endsWith("/") || p.endsWith("/index.html") || p.endsWith("/guide.html") || p.endsWith("/baseball-guide.html")) {
      return false;
    }
    return p.endsWith(".html");
  } catch {
    return false;
  }
}

function loadStudentSession() {
  try {
    const raw = localStorage.getItem(STUDENT_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.uid || !parsed.accountKey) return null;
    return parsed;
  } catch {
    return null;
  }
}

function saveStudentSession(session) {
  try {
    localStorage.setItem(STUDENT_SESSION_KEY, JSON.stringify(session));
  } catch {}
}

function clearStudentSession() {
  try {
    localStorage.removeItem(STUDENT_SESSION_KEY);
  } catch {}
}

function buildStudentUserFromSession(s) {
  return {
    uid: s.uid,
    accountKey: s.accountKey,
    displayName: s.displayName || formatStudentDisplayName(s),
    email: s.email || `${s.studentId || "student"}@${s.schoolSlug || "stu"}.local`,
    loginType: "student_id",
    school: s.school || "",
    schoolSlug: s.schoolSlug || slugifySchool(s.school),
    enrollmentYear: s.enrollmentYear || "",
    grade: s.grade || "",
    className: s.className || "",
    seatNo: s.seatNo || "",
    name: s.name || "",
    gender: s.gender || "",
    studentId: s.studentId || "",
    mustChangePassword: Boolean(s.mustChangePassword)
  };
}

function buildProfileMeta(user) {
  if (!user || user.loginType !== "student_id") return null;
  return {
    displayName: user.displayName || formatStudentDisplayName(user),
    loginType: "student_id",
    school: String(user.school || ""),
    enrollmentYear: String(user.enrollmentYear || ""),
    grade: String(user.grade || ""),
    className: String(user.className || ""),
    seatNo: String(user.seatNo || ""),
    name: String(user.name || ""),
    gender: String(user.gender || ""),
    studentId: String(user.studentId || "")
  };
}

function getLocalWalletKey(user = currentUser) {
  if (user?.loginType === "student_id" && user.uid) {
    return `${LOCAL_STUDENT_WALLET_PREFIX}${user.uid}`;
  }
  return LOCAL_KEY;
}

function defaultProfile(user = null) {
  const meta = buildProfileMeta(user);
  const p = {
    name: user?.displayName || "體驗同學",
    email: user?.email || "demo@school.edu.tw",
    points: STARTING_POINTS,
    avatar: {
      base: user?.gender === "女" ? "girl" : "boy",
      hat: "",
      outfit: "",
      accessory: "",
      pet: "",
      bg: "",
      frame: ""
    },
    inventory: {},
    games: {
      periodic_table: { high_score: 0, max_combo: 0 },
      chemical_formula: { high_score: 0, max_combo: 0 }
    },
    last_updated: Date.now()
  };
  if (meta) p.profile = meta;
  return p;
}

function normalizeProfile(raw, user = null) {
  const base = defaultProfile(user);
  if (!raw || typeof raw !== "object") return base;
  const meta = raw.profile && typeof raw.profile === "object"
    ? { ...(base.profile || {}), ...raw.profile }
    : base.profile;
  const out = {
    name: typeof raw.name === "string" && raw.name ? raw.name : base.name,
    email: typeof raw.email === "string" ? raw.email : base.email,
    points: Math.max(0, Math.floor(Number(raw.points ?? base.points) || 0)),
    avatar: {
      base: raw.avatar?.base === "girl" ? "girl" : "boy",
      hat: raw.avatar?.hat || "",
      outfit: raw.avatar?.outfit || "",
      accessory: raw.avatar?.accessory || "",
      pet: raw.avatar?.pet || "",
      bg: raw.avatar?.bg || "",
      frame: raw.avatar?.frame || ""
    },
    inventory: raw.inventory && typeof raw.inventory === "object" ? { ...raw.inventory } : {},
    games: raw.games && typeof raw.games === "object" ? JSON.parse(JSON.stringify(raw.games)) : base.games,
    last_updated: Number(raw.last_updated || Date.now())
  };
  if (meta) out.profile = meta;
  return out;
}

function getSnapshot() {
  return {
    mode,
    isFirebase: mode === "firebase",
    user: currentUser,
    profile: currentProfile,
    loggedIn: Boolean(currentUser && currentProfile),
    mustChangePassword: Boolean(currentUser?.loginType === "student_id" && currentUser?.mustChangePassword)
  };
}

function emit() {
  const snap = getSnapshot();
  listeners.forEach((fn) => {
    try { fn(snap); } catch (e) { console.error("[wallet] listener error:", e); }
  });
}

function loadLocalProfile(user = currentUser) {
  const key = getLocalWalletKey(user);
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      const p = defaultProfile(user);
      localStorage.setItem(key, JSON.stringify(p));
      return p;
    }
    return normalizeProfile(JSON.parse(raw), user);
  } catch {
    return defaultProfile(user);
  }
}

function saveLocalProfile(p, user = currentUser) {
  const key = getLocalWalletKey(user);
  p.last_updated = Date.now();
  currentProfile = p;
  try { localStorage.setItem(key, JSON.stringify(p)); } catch {}
  try { if (bc) bc.postMessage({ type: "profile_update", key, profile: p }); } catch {}
  emit();
}

function setupBgAutoOffline() {
  if (mode !== "firebase" || !fb?.goOffline || !fb?.goOnline) return;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      clearTimeout(bgTimer);
      bgTimer = setTimeout(() => {
        try { fb.goOffline(fb.db); } catch {}
      }, BG_OFFLINE_MS);
    } else {
      clearTimeout(bgTimer);
      try { fb.goOnline(fb.db); } catch {}
    }
  });
}

async function ensureAnonymousAuth() {
  if (mode !== "firebase" || !fb) return null;
  if (fb.auth.currentUser) return fb.auth.currentUser;
  const cred = await fb.signInAnonymously(fb.auth);
  return cred.user;
}

async function attachFirebaseProfile(userObj, onReady) {
  if (fbProfileUnsub) { fbProfileUnsub(); fbProfileUnsub = null; }
  currentUser = userObj;
  try { fb.goOnline(fb.db); } catch {}
  const userRef = fb.ref(fb.db, `users/${userObj.uid}`);
  await fb.runTransaction(userRef, (curr) => {
    if (!curr) return defaultProfile(userObj);
    if (userObj.loginType === "student_id") {
      const next = { ...curr };
      next.name = userObj.displayName || curr.name;
      next.profile = { ...(curr.profile || {}), ...(buildProfileMeta(userObj) || {}) };
      return next;
    }
    return curr;
  });
  let fired = false;
  fbProfileUnsub = fb.onValue(userRef, (snap) => {
    currentProfile = normalizeProfile(snap.val(), currentUser);
    emit();
    if (!fired) {
      fired = true;
      syncAllExistingHighScores(currentProfile, currentUser).catch(() => {});
      if (onReady) onReady();
    }
  }, (err) => {
    console.error("[wallet] read error:", err);
    if (!fired) { fired = true; if (onReady) onReady(); }
  });
}

function redirectToLobbyIfMustChangePassword() {
  // 已改為僅於大廳溫馨提醒可自行修改密碼，不強制攔截跳轉
  return false;
}

function loadLocalStudentAccountsMap() {
  try {
    const raw = localStorage.getItem(LOCAL_STUDENT_ACCOUNTS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function saveLocalStudentAccountsMap(map) {
  try {
    localStorage.setItem(LOCAL_STUDENT_ACCOUNTS_KEY, JSON.stringify(map || {}));
  } catch {}
}

async function fetchStudentAccountByKey(accountKey) {
  if (!accountKey) return null;
  if (mode === "firebase") {
    await ensureAnonymousAuth();
    const snap = await fb.get(fb.ref(fb.db, `studentAccounts/${accountKey}`));
    return snap.exists() ? snap.val() : null;
  }
  const map = loadLocalStudentAccountsMap();
  return map[accountKey] || null;
}

export async function initWallet() {
  if (initialized) return getSnapshot();
  if (initPromise) return initPromise;

  initPromise = (async () => {
    if (isFirebaseConfigured()) {
      mode = "firebase";
      const base = `https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}`;
      const [appMod, authMod, dbMod] = await Promise.all([
        import(`${base}/firebase-app.js`),
        import(`${base}/firebase-auth.js`),
        import(`${base}/firebase-database.js`)
      ]);

      const app = appMod.initializeApp(firebaseConfig);
      const auth = authMod.getAuth(app);
      const db = dbMod.getDatabase(app);
      const provider = new authMod.GoogleAuthProvider();

      fb = {
        app,
        auth,
        db,
        provider,
        signInWithPopup: authMod.signInWithPopup,
        signInAnonymously: authMod.signInAnonymously,
        signOut: authMod.signOut,
        onAuthStateChanged: authMod.onAuthStateChanged,
        ref: dbMod.ref,
        get: dbMod.get,
        remove: dbMod.remove,
        onValue: dbMod.onValue,
        set: dbMod.set,
        update: dbMod.update,
        runTransaction: dbMod.runTransaction,
        goOffline: dbMod.goOffline,
        goOnline: dbMod.goOnline
      };

      setupBgAutoOffline();

      await new Promise((resolve) => {
        let first = true;
        const done = () => { if (first) { first = false; resolve(); } };

        fb.onAuthStateChanged(fb.auth, async (user) => {
          // 1. Google 非匿名登入優先（老師後台 / 個人 Gmail）
          if (user && !user.isAnonymous) {
            clearStudentSession();
            const googleUser = {
              uid: user.uid,
              displayName: user.displayName || "同學",
              email: user.email || "",
              loginType: "google"
            };
            await attachFirebaseProfile(googleUser, done);
            return;
          }

          // 2. 偵測是否有學號登入 shared session
          const stuSession = loadStudentSession();
          if (stuSession) {
            if (redirectToLobbyIfMustChangePassword(stuSession)) {
              done();
              return;
            }
            if (!user) {
              try {
                await fb.signInAnonymously(fb.auth);
              } catch (err) {
                console.error("[wallet] signInAnonymously error:", err);
                currentUser = null;
                currentProfile = null;
                emit();
                done();
              }
              return;
            }
            // 已匿名連線：驗證帳號是否仍存在並同步最新 mustChangePassword 狀態
            try {
              const acc = await fetchStudentAccountByKey(stuSession.accountKey);
              if (!acc) {
                clearStudentSession();
                currentUser = null;
                currentProfile = null;
                emit();
                done();
                return;
              }
              const mergedSession = {
                ...stuSession,
                school: acc.school || stuSession.school,
                schoolSlug: slugifySchool(acc.school || stuSession.school),
                enrollmentYear: acc.enrollmentYear || stuSession.enrollmentYear,
                grade: acc.grade || stuSession.grade,
                className: acc.className || stuSession.className,
                seatNo: acc.seatNo || stuSession.seatNo,
                name: acc.name || stuSession.name,
                gender: acc.gender || stuSession.gender,
                studentId: acc.studentId || stuSession.studentId,
                displayName: formatStudentDisplayName(acc),
                mustChangePassword: Boolean(acc.mustChangePassword)
              };
              saveStudentSession(mergedSession);
              if (redirectToLobbyIfMustChangePassword(mergedSession)) {
                done();
                return;
              }
              await attachFirebaseProfile(buildStudentUserFromSession(mergedSession), done);
            } catch (err) {
              console.error("[wallet] verify student session error:", err);
              await attachFirebaseProfile(buildStudentUserFromSession(stuSession), done);
            }
            return;
          }

          // 3. 未登入
          if (fbProfileUnsub) { fbProfileUnsub(); fbProfileUnsub = null; }
          currentUser = null;
          currentProfile = null;
          emit();
          done();
        });
      });
    } else {
      // 本機體驗模式（不需金鑰即可完整測試大廳、學號登入與遊戲連動）
      mode = "local";
      const stuSession = loadStudentSession();
      if (stuSession) {
        if (redirectToLobbyIfMustChangePassword(stuSession)) {
          initialized = true;
          return getSnapshot();
        }
        currentUser = buildStudentUserFromSession(stuSession);
        currentProfile = loadLocalProfile(currentUser);
      } else {
        currentUser = { uid: "demo_student", displayName: "體驗同學", email: "demo@school.edu.tw", loginType: "demo" };
        currentProfile = loadLocalProfile(currentUser);
      }

      if (typeof BroadcastChannel !== "undefined") {
        bc = new BroadcastChannel(BC_CHANNEL);
        bc.onmessage = (e) => {
          if (e.data?.type === "profile_update" && e.data.profile && e.data.key === getLocalWalletKey()) {
            currentProfile = normalizeProfile(e.data.profile, currentUser);
            emit();
          }
        };
      }
      window.addEventListener("storage", (e) => {
        if (e.key === getLocalWalletKey() && e.newValue) {
          try {
            currentProfile = normalizeProfile(JSON.parse(e.newValue), currentUser);
            emit();
          } catch {}
        }
        if (e.key === STUDENT_SESSION_KEY) {
          const nextS = loadStudentSession();
          if (!nextS && currentUser?.loginType === "student_id") {
            currentUser = null;
            currentProfile = null;
            emit();
          } else if (nextS) {
            currentUser = buildStudentUserFromSession(nextS);
            currentProfile = loadLocalProfile(currentUser);
            emit();
          }
        }
      });
      emit();
    }

    initialized = true;
    return getSnapshot();
  })();

  return initPromise;
}

export function onWalletChange(fn) {
  listeners.add(fn);
  if (initialized) {
    try { fn(getSnapshot()); } catch {}
  }
  return () => listeners.delete(fn);
}

export function getCurrentState() {
  return getSnapshot();
}

export async function getCurrentUser() {
  await initWallet();
  if (mode === "firebase") {
    const authUser = fb?.auth?.currentUser;
    if (authUser && !authUser.isAnonymous) {
      return {
        uid: authUser.uid,
        displayName: authUser.displayName || "同學",
        email: authUser.email || "",
        loginType: "google"
      };
    }
    const stuSession = loadStudentSession();
    if (stuSession) {
      await ensureAnonymousAuth();
      return buildStudentUserFromSession(stuSession);
    }
    return null;
  }
  return currentUser ? { ...currentUser } : null;
}

export async function loginWithGoogle() {
  await initWallet();
  clearStudentSession();
  if (mode === "firebase") {
    const res = await fb.signInWithPopup(fb.auth, fb.provider);
    return res.user;
  }
  currentUser = { uid: "demo_student", displayName: "體驗同學", email: "demo@school.edu.tw", loginType: "demo" };
  currentProfile = loadLocalProfile(currentUser);
  emit();
  return currentUser;
}

export async function listStudentSchools() {
  await initWallet();
  let list = [];
  if (mode === "firebase") {
    try {
      await ensureAnonymousAuth();
      const snap = await fb.get(fb.ref(fb.db, "studentAccounts"));
      const val = snap.exists() ? snap.val() : {};
      list = Object.values(val || {});
    } catch (err) {
      console.error("[wallet] listStudentSchools error:", err);
      return { schools: [], yearsBySchool: {} };
    }
  } else {
    list = Object.values(loadLocalStudentAccountsMap());
  }
  const schoolSet = new Set();
  const yearsMap = {};
  for (const acc of list) {
    const sc = String(acc?.school || "").trim();
    const yr = String(acc?.enrollmentYear || "").trim();
    if (!sc) continue;
    schoolSet.add(sc);
    if (!yearsMap[sc]) yearsMap[sc] = new Set();
    if (yr) yearsMap[sc].add(yr);
  }
  const schools = [...schoolSet].sort((a, b) => a.localeCompare(b, "zh-Hant"));
  const yearsBySchool = {};
  for (const sc of schools) {
    yearsBySchool[sc] = [...yearsMap[sc]].sort((a, b) => b.localeCompare(a, "zh-Hant"));
  }
  return { schools, yearsBySchool };
}

export async function loginWithStudentId({ school, enrollmentYear = "", studentId, password }) {
  await initWallet();
  const sc = String(school || "").trim();
  const yr = String(enrollmentYear || "").trim();
  const sid = String(studentId || "").trim();
  const pwd = String(password ?? "");

  if (!sc) return { ok: false, message: "請先選擇學校" };
  if (!sid) return { ok: false, message: "請輸入學號" };
  if (!pwd) return { ok: false, message: "請輸入密碼" };

  let allAccounts = [];
  if (mode === "firebase") {
    try {
      await ensureAnonymousAuth();
      const snap = await fb.get(fb.ref(fb.db, "studentAccounts"));
      const val = snap.exists() ? snap.val() : {};
      allAccounts = Object.values(val || {});
    } catch (err) {
      console.error("[wallet] loginWithStudentId read error:", err);
      return { ok: false, message: "連線資料庫失敗，請確認網路與 Firebase 安全規則設定" };
    }
  } else {
    allAccounts = Object.values(loadLocalStudentAccountsMap());
  }

  let matches = allAccounts.filter(
    (a) => a && String(a.school || "").trim() === sc && String(a.studentId || "").trim() === sid
  );
  if (yr) {
    matches = matches.filter((a) => String(a.enrollmentYear || "").trim() === yr);
  }

  if (!matches.length) {
    return { ok: false, message: "查無此學號，請確認學校與學號是否輸入正確" };
  }
  if (matches.length > 1) {
    return {
      ok: false,
      needEnrollmentYear: true,
      years: [...new Set(matches.map((m) => String(m.enrollmentYear || "")))].sort(),
      message: "此學校有多個入學年使用相同學號，請選擇您的「入學年」後再登入"
    };
  }

  const acc = matches[0];
  const pwdHash = await hashStudentPassword(pwd);
  if (String(acc.passwordHash || "").toLowerCase() !== pwdHash.toLowerCase()) {
    return { ok: false, message: "密碼錯誤，若忘記密碼請找老師還原預設密碼" };
  }

  const now = Date.now();
  const displayName = formatStudentDisplayName(acc);
  const session = {
    accountKey: acc.accountKey || acc.uid,
    uid: acc.uid || acc.accountKey,
    school: acc.school,
    schoolSlug: slugifySchool(acc.school),
    enrollmentYear: String(acc.enrollmentYear || ""),
    grade: String(acc.grade || ""),
    className: String(acc.className || ""),
    seatNo: String(acc.seatNo || ""),
    name: String(acc.name || ""),
    gender: String(acc.gender || ""),
    studentId: String(acc.studentId || ""),
    displayName,
    email: `${acc.studentId}@${slugifySchool(acc.school)}.stu`,
    loginType: "student_id",
    mustChangePassword: Boolean(acc.mustChangePassword),
    loginAt: now
  };

  if (mode === "firebase") {
    try {
      await fb.update(fb.ref(fb.db, `studentAccounts/${session.accountKey}`), { lastLoginAt: now });
    } catch {}
    saveStudentSession(session);
    await attachFirebaseProfile(buildStudentUserFromSession(session));
  } else {
    const map = loadLocalStudentAccountsMap();
    if (map[session.accountKey]) {
      map[session.accountKey].lastLoginAt = now;
      saveLocalStudentAccountsMap(map);
    }
    saveStudentSession(session);
    currentUser = buildStudentUserFromSession(session);
    currentProfile = loadLocalProfile(currentUser);
    emit();
  }

  return {
    ok: true,
    mustChangePassword: session.mustChangePassword,
    user: buildStudentUserFromSession(session),
    message: session.mustChangePassword
      ? "登入成功！提醒您可至大廳修改個人密碼"
      : `歡迎回來，${displayName}！`
  };
}

export async function changeStudentPassword({ oldPassword = "", newPassword, skipOldCheck = false }) {
  await initWallet();
  const session = loadStudentSession();
  if (!session || currentUser?.loginType !== "student_id") {
    return { ok: false, message: "目前不是學號登入狀態" };
  }
  const nextPwd = String(newPassword ?? "");
  if (nextPwd.length < 4) {
    return { ok: false, message: "新密碼至少需要 4 碼" };
  }

  const acc = await fetchStudentAccountByKey(session.accountKey);
  if (!acc) {
    return { ok: false, message: "找不到您的學生帳號資料" };
  }

  if (!skipOldCheck) {
    const oldH = await hashStudentPassword(oldPassword);
    if (String(acc.passwordHash || "").toLowerCase() !== oldH.toLowerCase()) {
      return { ok: false, message: "目前的密碼輸入錯誤" };
    }
  }

  const nextH = await hashStudentPassword(nextPwd);
  if (String(acc.passwordHash || "").toLowerCase() === nextH.toLowerCase()) {
    return { ok: false, message: "新密碼不可與目前（預設）密碼相同，請換一組密碼" };
  }

  const now = Date.now();
  if (mode === "firebase") {
    await fb.update(fb.ref(fb.db, `studentAccounts/${session.accountKey}`), {
      passwordHash: nextH,
      mustChangePassword: false,
      updatedAt: now
    });
  } else {
    const map = loadLocalStudentAccountsMap();
    if (map[session.accountKey]) {
      map[session.accountKey].passwordHash = nextH;
      map[session.accountKey].mustChangePassword = false;
      map[session.accountKey].updatedAt = now;
      saveLocalStudentAccountsMap(map);
    }
  }

  const updatedSession = { ...session, mustChangePassword: false };
  saveStudentSession(updatedSession);
  currentUser = buildStudentUserFromSession(updatedSession);
  emit();

  return { ok: true, message: "密碼修改成功！請牢記您的新密碼" };
}

export async function logout() {
  await initWallet();
  clearStudentSession();
  if (fbProfileUnsub) { fbProfileUnsub(); fbProfileUnsub = null; }
  if (mode === "firebase") {
    currentUser = null;
    currentProfile = null;
    try { await fb.signOut(fb.auth); } catch {}
    try { fb.goOffline(fb.db); } catch {}
    emit();
  } else {
    currentUser = null;
    currentProfile = null;
    emit();
  }
}

/* =========================================================================
   6. 點數、道具、角色與存檔操作 API
   ========================================================================= */
function requireLogin() {
  if (!currentUser || !currentProfile) {
    throw new Error("請先登入學生帳號");
  }
}

export function getItemCount(itemId) {
  const v = currentProfile?.inventory?.[itemId];
  return typeof v === "number" && v > 0 ? Math.floor(v) : 0;
}

export function hasItem(itemId) {
  return currentProfile?.inventory?.[itemId] === true || getItemCount(itemId) > 0;
}

export function getGameData(gameId) {
  return currentProfile?.games?.[gameId] ? { ...currentProfile.games[gameId] } : {};
}

async function mutateProfile(updater) {
  await initWallet();
  requireLogin();
  if (mode === "firebase") {
    const userRef = fb.ref(fb.db, `users/${currentUser.uid}`);
    let result = { ok: false, message: "" };
    const tx = await fb.runTransaction(userRef, (curr) => {
      const p = normalizeProfile(curr, currentUser);
      const out = updater(p);
      if (out && out.abort) {
        result = { ok: false, message: out.message || "操作失敗" };
        return; // abort transaction
      }
      p.last_updated = Date.now();
      result = { ok: true, ...(out || {}) };
      return p;
    });
    if (tx.committed && tx.snapshot.exists()) {
      currentProfile = normalizeProfile(tx.snapshot.val(), currentUser);
      emit();
    }
    return result;
  } else {
    const p = loadLocalProfile();
    const out = updater(p);
    if (out && out.abort) {
      return { ok: false, message: out.message || "操作失敗" };
    }
    saveLocalProfile(p);
    return { ok: true, ...(out || {}) };
  }
}

export async function addPoints(amount, reason = "") {
  const delta = Math.floor(Number(amount) || 0);
  if (delta === 0) return { ok: true, points: currentProfile?.points || 0 };
  const res = await mutateProfile((p) => {
    const next = p.points + delta;
    if (next < 0) return { abort: true, message: "點數不足" };
    p.points = next;
    return { points: next, delta, reason };
  });
  return res;
}

export async function buyItem(itemId) {
  const item = ITEM_MAP[itemId];
  if (!item) return { ok: false, message: "找不到這個商品" };

  return mutateProfile((p) => {
    if (item.type === "permanent" && p.inventory[itemId] === true) {
      return { abort: true, message: `你已經擁有「${item.name}」囉！` };
    }
    if (p.points < item.price) {
      return { abort: true, message: `點數不足！還差 ${item.price - p.points} 點` };
    }
    p.points -= item.price;
    if (item.type === "permanent") {
      p.inventory[itemId] = true;
      // 購買角色裝扮後自動幫學生穿戴，立即看到效果！
      if (item.slot) {
        p.avatar = p.avatar || { base: "boy" };
        p.avatar[item.slot] = itemId;
      }
    } else {
      const cur = typeof p.inventory[itemId] === "number" ? p.inventory[itemId] : 0;
      p.inventory[itemId] = cur + 1;
    }
    return { itemId, points: p.points, message: `已購買「${item.name}」！` };
  });
}

export async function useItem(itemId) {
  const item = ITEM_MAP[itemId];
  if (!item) return { ok: false, message: "找不到這個道具" };
  if (item.type === "permanent") return { ok: false, message: "永久品不需消耗" };

  return mutateProfile((p) => {
    const cur = typeof p.inventory[itemId] === "number" ? Math.floor(p.inventory[itemId]) : 0;
    if (cur <= 0) {
      return { abort: true, message: `背包中沒有「${item.name}」` };
    }
    const next = cur - 1;
    if (next <= 0) {
      // 歸零即設為 null（Firebase 會移除欄位；本機 delete）
      delete p.inventory[itemId];
    } else {
      p.inventory[itemId] = next;
    }
    return { itemId, remaining: next, message: `已使用「${item.name}」` };
  });
}

async function hashRedeemPin(pin) {
  const bytes = new TextEncoder().encode("ddjh-pin:" + String(pin || "").trim());
  const buf = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function redeemReward(itemId, pin) {
  const h = await hashRedeemPin(pin);
  if (h !== String(TEACHER_REDEEM_PIN_HASH || "").toLowerCase()) {
    return { ok: false, message: "核銷碼錯誤，請由老師輸入正確核銷碼" };
  }
  return useItem(itemId);
}

export async function setAvatarBase(baseId) {
  if (baseId !== "boy" && baseId !== "girl") {
    return { ok: false, message: "無效的角色基底" };
  }
  return mutateProfile((p) => {
    p.avatar = p.avatar || {};
    p.avatar.base = baseId;
    return { base: baseId, message: baseId === "girl" ? "已切換為活力女學生" : "已切換為陽光男學生" };
  });
}

export async function equipAvatar(slot, itemId) {
  const validSlots = ["hat", "outfit", "accessory", "pet", "bg", "frame"];
  if (!validSlots.includes(slot)) return { ok: false, message: "無效的裝扮欄位" };

  return mutateProfile((p) => {
    p.avatar = p.avatar || { base: "boy" };
    if (!itemId) {
      p.avatar[slot] = "";
      return { slot, itemId: "", message: "已卸下裝扮" };
    }
    const item = ITEM_MAP[itemId];
    if (!item || item.slot !== slot) return { abort: true, message: "裝扮與欄位不符" };
    if (p.inventory[itemId] !== true) return { abort: true, message: "尚未擁有此裝扮" };
    p.avatar[slot] = itemId;
    return { slot, itemId, message: `已換上「${item.name}」` };
  });
}

export async function saveGameData(gameId, dataPatch) {
  if (!gameId || typeof dataPatch !== "object") return { ok: false };
  return mutateProfile((p) => {
    p.games = p.games || {};
    p.games[gameId] = { ...(p.games[gameId] || {}), ...dataPatch };
    return { gameId, data: p.games[gameId] };
  });
}

export async function updateHighScore(gameId, score, extra = {}) {
  const numScore = Math.max(0, Math.floor(Number(score) || 0));
  const res = await mutateProfile((p) => {
    p.games = p.games || {};
    const cur = p.games[gameId] || {};
    const isNewBest = numScore > (Number(cur.high_score) || 0);
    const next = { ...cur };
    if (isNewBest) next.high_score = numScore;
    if (extra.max_combo !== undefined) {
      next.max_combo = Math.max(Number(cur.max_combo) || 0, Math.floor(Number(extra.max_combo) || 0));
    }
    p.games[gameId] = next;
    return { isNewBest, highScore: next.high_score || 0 };
  });
  try {
    if (currentUser && currentProfile && numScore > 0) {
      const targetScore = Math.max(numScore, Number(res?.highScore) || 0);
      const combo = Math.max(
        Math.floor(Number(extra.max_combo) || 0),
        Math.floor(Number(currentProfile.games?.[gameId]?.max_combo) || 0)
      );
      await syncLeaderboardScore(gameId, targetScore, combo, currentUser, currentProfile);
    }
  } catch (err) {
    console.warn("[wallet] leaderboard sync skipped:", err?.message || err);
  }
  return res;
}

/* =========================================================================
   6B. 匿名公開單次最高分排行榜（只顯示 王O明，免登入可看）
   ========================================================================= */
const LOCAL_LB_KEY = "student_wallet_leaderboards_demo_v1";
const syncedLbUidsThisSession = new Set();

export function maskPersonName(rawName) {
  let s = String(rawName || "").trim();
  // 去掉 Email 網域與常見班級／座號／括號學號前綴後綴
  if (s.includes("@")) s = s.split("@")[0];
  s = s.replace(/^\d{2,4}\s+\d{1,3}\s*號\s*/g, "");
  s = s.replace(/\s*[（(][^）)]*[）)]\s*$/g, "");
  s = s.trim();
  const rawChars = Array.from(s);
  if (rawChars.length === 0) return "匿名O";
  if (rawChars.length === 1) return `${rawChars[0]}O`;
  if (rawChars.length === 2) return `${rawChars[0]}O`;
  if (rawChars.length === 3) return `${rawChars[0]}O${rawChars[2]}`;
  // 4 字以上（含英文名）先移除內部空白，再留頭尾各 1 字、中間最多 3 個 O
  const compact = Array.from(s.replace(/\s+/g, ""));
  if (compact.length <= 2) return `${compact[0]}O`;
  if (compact.length === 3) return `${compact[0]}O${compact[2]}`;
  const midCount = Math.min(3, compact.length - 2);
  return `${compact[0]}${"O".repeat(midCount)}${compact[compact.length - 1]}`;
}

function getMaskedNameForUser(userObj, profileObj) {
  const pure =
    userObj?.name ||
    profileObj?.profile?.name ||
    userObj?.displayName ||
    profileObj?.name ||
    "";
  return maskPersonName(pure);
}

function loadLocalLeaderboards() {
  try {
    const raw = localStorage.getItem(LOCAL_LB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") return parsed;
    }
  } catch {}
  return {};
}

function saveLocalLeaderboards(data) {
  try { localStorage.setItem(LOCAL_LB_KEY, JSON.stringify(data || {})); } catch {}
}

async function syncLeaderboardScore(gameId, score, maxCombo = 0, userObj = currentUser, profileObj = currentProfile) {
  const gid = String(gameId || "").trim();
  const uid = String(userObj?.uid || "").trim();
  const numScore = Math.max(0, Math.min(1000000, Math.floor(Number(score) || 0)));
  const numCombo = Math.max(0, Math.floor(Number(maxCombo) || 0));
  if (!gid || !uid || numScore <= 0) return { ok: false };

  const maskedName = getMaskedNameForUser(userObj, profileObj);
  const now = Date.now();

  if (mode === "firebase" && fb) {
    try {
      const entryRef = fb.ref(fb.db, `leaderboards/${gid}/${uid}`);
      await fb.runTransaction(entryRef, (curr) => {
        if (curr && Number(curr.score || 0) > numScore) {
          return undefined;
        }
        const prevCombo = curr ? Number(curr.maxCombo || 0) : 0;
        if (curr && Number(curr.score || 0) === numScore && curr.maskedName === maskedName && prevCombo >= numCombo) {
          return undefined;
        }
        return {
          maskedName,
          score: numScore,
          maxCombo: Math.max(prevCombo, numCombo),
          updatedAt: now
        };
      });
      return { ok: true };
    } catch (err) {
      console.warn("[wallet] firebase leaderboard write skipped:", err?.message || err);
      return { ok: false, error: err };
    }
  }

  const all = loadLocalLeaderboards();
  all[gid] = all[gid] || {};
  const curr = all[gid][uid];
  if (!curr || numScore >= Number(curr.score || 0)) {
    all[gid][uid] = {
      maskedName,
      score: numScore,
      maxCombo: Math.max(Number(curr?.maxCombo || 0), numCombo),
      updatedAt: now
    };
    saveLocalLeaderboards(all);
  }
  return { ok: true };
}

async function syncAllExistingHighScores(profileObj, userObj) {
  const uid = userObj?.uid;
  if (!uid || !profileObj?.games || syncedLbUidsThisSession.has(uid)) return;
  syncedLbUidsThisSession.add(uid);
  for (const [gid, gd] of Object.entries(profileObj.games)) {
    const hs = Number(gd?.high_score || 0);
    if (hs > 0) {
      await syncLeaderboardScore(gid, hs, Number(gd?.max_combo || 0), userObj, profileObj);
    }
  }
}

function sortLeaderboardMap(rawMap, limit = 30) {
  const entries = Object.entries(rawMap || {})
    .filter(([, v]) => v && typeof v === "object" && Number(v.score || 0) > 0)
    .map(([uid, v]) => ({
      uid,
      maskedName: maskPersonName(v.maskedName || "匿名O"),
      score: Math.floor(Number(v.score) || 0),
      maxCombo: Math.floor(Number(v.maxCombo) || 0),
      updatedAt: Number(v.updatedAt) || 0
    }))
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.maxCombo !== a.maxCombo) return b.maxCombo - a.maxCombo;
      return a.updatedAt - b.updatedAt;
    });
  const total = entries.length;
  const rows = entries.slice(0, limit).map((e, i) => ({
    ...e,
    rank: i + 1,
    isMe: Boolean(currentUser?.uid && e.uid === currentUser.uid)
  }));
  return { rows, total };
}

export async function fetchGameLeaderboard(gameId, limit = 30) {
  const gid = String(gameId || "").trim();
  if (!gid) return { ok: false, rows: [], total: 0 };

  if (isFirebaseConfigured() && firebaseConfig?.databaseURL) {
    const baseUrl = String(firebaseConfig.databaseURL).replace(/\/+$/, "");
    const enc = encodeURIComponent(gid);
    const indexedUrl = `${baseUrl}/leaderboards/${enc}.json?orderBy=%22score%22&limitToLast=${Math.max(1, limit)}`;
    try {
      let res = await fetch(indexedUrl, { cache: "no-store" });
      if (res.status === 400) {
        // 若 Firebase 尚未加上 .indexOn: ["score"]，自動退回一般讀取
        res = await fetch(`${baseUrl}/leaderboards/${enc}.json`, { cache: "no-store" });
      }
      if (res.status === 401 || res.status === 403) {
        return { ok: false, permissionDenied: true, rows: [], total: 0 };
      }
      if (!res.ok) {
        return { ok: false, rows: [], total: 0, status: res.status };
      }
      const data = await res.json();
      const { rows, total } = sortLeaderboardMap(data || {}, limit);
      return { ok: true, rows, total };
    } catch (err) {
      return { ok: false, rows: [], total: 0, error: err?.message || String(err) };
    }
  }

  // 本機體驗模式
  const all = loadLocalLeaderboards();
  if (!all[gid] && currentProfile?.games?.[gid]?.high_score > 0 && currentUser?.uid) {
    await syncLeaderboardScore(gid, currentProfile.games[gid].high_score, currentProfile.games[gid].max_combo || 0, currentUser, currentProfile);
  }
  const latest = loadLocalLeaderboards();
  const { rows, total } = sortLeaderboardMap(latest[gid] || {}, limit);
  return { ok: true, rows, total };
}

export async function adminSyncUsersToLeaderboards() {
  await initWallet();
  requireTeacherAdmin();
  let syncedCount = 0;
  const now = Date.now();

  if (mode === "firebase") {
    const [uSnap, lbSnap] = await Promise.all([
      fb.get(fb.ref(fb.db, "users")),
      fb.get(fb.ref(fb.db, "leaderboards"))
    ]);
    const users = uSnap.exists() ? uSnap.val() : {};
    const existingLb = lbSnap.exists() ? lbSnap.val() : {};
    const updates = {};

    for (const [uid, u] of Object.entries(users || {})) {
      if (!u || !u.games) continue;
      const maskedName = maskPersonName(u?.profile?.name || u?.name || "");
      for (const [gid, gd] of Object.entries(u.games || {})) {
        const hs = Math.floor(Number(gd?.high_score) || 0);
        if (hs <= 0 || hs > 1000000) continue;
        const mc = Math.floor(Number(gd?.max_combo) || 0);
        const cur = existingLb?.[gid]?.[uid];
        const curScore = Number(cur?.score || 0);
        if (hs > curScore || (hs === curScore && cur?.maskedName !== maskedName)) {
          updates[`leaderboards/${gid}/${uid}`] = {
            maskedName,
            score: hs,
            maxCombo: Math.max(mc, Number(cur?.maxCombo || 0)),
            updatedAt: Number(cur?.updatedAt || u?.last_updated || now)
          };
          syncedCount += 1;
        }
      }
    }

    if (Object.keys(updates).length > 0) {
      await fb.update(fb.ref(fb.db), updates);
    }
    return { ok: true, syncedCount, message: syncedCount > 0 ? `已同步 ${syncedCount} 筆高分紀錄上榜！` : "所有高分皆已同步，無新增項目。" };
  }

  // 本機體驗模式
  const list = await adminListUsers();
  const all = loadLocalLeaderboards();
  for (const u of list) {
    const maskedName = maskPersonName(u?.name || "");
    for (const [gid, gd] of Object.entries(u.games || {})) {
      const hs = Math.floor(Number(gd?.high_score) || 0);
      if (hs <= 0) continue;
      all[gid] = all[gid] || {};
      const cur = all[gid][u.uid];
      if (!cur || hs > Number(cur.score || 0)) {
        all[gid][u.uid] = { maskedName, score: hs, maxCombo: Math.floor(Number(gd?.max_combo) || 0), updatedAt: now };
        syncedCount += 1;
      }
    }
  }
  saveLocalLeaderboards(all);
  return { ok: true, syncedCount, message: `本機模式已同步 ${syncedCount} 筆高分紀錄！` };
}

export async function adminDeleteLeaderboardEntry(gameId, uid) {
  await initWallet();
  requireTeacherAdmin();
  const gid = String(gameId || "").trim();
  const targetUid = String(uid || "").trim();
  if (!gid || !targetUid) return { ok: false, message: "參數不完整" };

  if (mode === "firebase") {
    await fb.remove(fb.ref(fb.db, `leaderboards/${gid}/${targetUid}`));
  } else {
    const all = loadLocalLeaderboards();
    if (all[gid]) delete all[gid][targetUid];
    saveLocalLeaderboards(all);
  }
  return { ok: true, message: "已移除該筆排行榜紀錄" };
}

export async function adminClearGameLeaderboard(gameId) {
  await initWallet();
  requireTeacherAdmin();
  const gid = String(gameId || "").trim();
  if (!gid) return { ok: false, message: "請先選擇遊戲" };

  if (mode === "firebase") {
    await fb.remove(fb.ref(fb.db, `leaderboards/${gid}`));
  } else {
    const all = loadLocalLeaderboards();
    delete all[gid];
    saveLocalLeaderboards(all);
  }
  return { ok: true, message: "已清空該遊戲排行榜（不影響學生原本點數與道具）" };
}

/* 體驗模式專用：重置本機試玩帳號（方便測試） */
export async function resetDemoProfile() {
  if (mode !== "local") return { ok: false, message: "僅本機體驗模式支援重置" };
  saveLocalProfile(defaultProfile());
  return { ok: true, message: "已重置本機體驗資料（回到 10 點）" };
}

/* =========================================================================
   7. 老師限定管理後台 API（綁定 chartan12345@gmail.com）
   ========================================================================= */
const LOCAL_ADMIN_DEMO_KEY = "student_wallet_demo_admin_v1";

export function isTeacherAdmin(user = currentUser) {
  if (mode === "local") return Boolean(user);
  const email = String(user?.email || "").toLowerCase();
  return Boolean(email && email === String(TEACHER_ADMIN_EMAIL || "").toLowerCase());
}

function loadDemoAdminOthers() {
  try {
    const raw = localStorage.getItem(LOCAL_ADMIN_DEMO_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  const now = Date.now();
  const seed = [
    {
      uid: "demo_inactive_1",
      name: "範例：畢業學長 A",
      email: "old_student_a@school.edu.tw",
      points: 120,
      last_updated: now - 210 * 86400_000,
      games: { periodic_table: { high_score: 680 } }
    },
    {
      uid: "demo_inactive_2",
      name: "範例：太久未登入 B",
      email: "old_student_b@school.edu.tw",
      points: 50,
      last_updated: now - 115 * 86400_000,
      games: { periodic_table: { high_score: 120 } }
    }
  ];
  try { localStorage.setItem(LOCAL_ADMIN_DEMO_KEY, JSON.stringify(seed)); } catch {}
  return seed;
}

function saveDemoAdminOthers(arr) {
  try { localStorage.setItem(LOCAL_ADMIN_DEMO_KEY, JSON.stringify(arr)); } catch {}
}

export async function adminListUsers() {
  await initWallet();
  if (!isTeacherAdmin(currentUser)) {
    throw new Error(`僅限老師帳號（${TEACHER_ADMIN_EMAIL}）存取`);
  }
  if (mode === "firebase") {
    const snap = await fb.get(fb.ref(fb.db, "users"));
    const val = snap.exists() ? snap.val() : {};
    return Object.entries(val)
      .map(([uid, u]) => ({
        uid,
        name: u?.name || "未命名同學",
        email: u?.email || "",
        points: Number(u?.points) || 0,
        last_updated: Number(u?.last_updated) || 0,
        games: u?.games || {}
      }))
      .sort((a, b) => a.last_updated - b.last_updated);
  }
  // 本機體驗模式：顯示目前體驗帳號 + 2 筆範例逾期帳號供老師預覽介面
  const others = loadDemoAdminOthers();
  const me = currentProfile
    ? [{
        uid: currentUser.uid,
        name: currentProfile.name || "體驗同學",
        email: currentProfile.email || "demo@school.edu.tw",
        points: currentProfile.points || 0,
        last_updated: currentProfile.last_updated || Date.now(),
        games: currentProfile.games || {}
      }]
    : [];
  return [...others, ...me].sort((a, b) => a.last_updated - b.last_updated);
}

export async function adminDeleteUser(uid) {
  await initWallet();
  if (!isTeacherAdmin(currentUser)) {
    return { ok: false, message: `僅限老師帳號（${TEACHER_ADMIN_EMAIL}）操作` };
  }
  if (!uid || uid === currentUser?.uid) {
    return { ok: false, message: "無法刪除管理員自己的帳號" };
  }
  if (mode === "firebase") {
    await fb.remove(fb.ref(fb.db, `users/${uid}`));
    return { ok: true, uid };
  }
  const others = loadDemoAdminOthers().filter((u) => u.uid !== uid);
  saveDemoAdminOthers(others);
  return { ok: true, uid };
}

export async function adminDeleteInactiveUsers(days) {
  const minDays = Number(days) || 0;
  if (minDays <= 0) return { ok: false, deleted: 0, message: "請先選擇未登入天數門檻" };
  const users = await adminListUsers();
  const cutoff = Date.now() - minDays * 86400_000;
  const targets = users.filter((u) => u.uid !== currentUser?.uid && u.last_updated < cutoff);
  if (!targets.length) return { ok: true, deleted: 0, message: `沒有超過 ${minDays} 天未活動的帳號` };
  for (const t of targets) {
    await adminDeleteUser(t.uid);
  }
  return { ok: true, deleted: targets.length, message: `已清理 ${targets.length} 個超過 ${minDays} 天未活動的帳號` };
}

/* =========================================================================
   8. 老師後台：學生學號帳號管理 API（整批匯入 / 單筆建立 / 還原密碼 / 刪除）
   ========================================================================= */
function requireTeacherAdmin() {
  if (!isTeacherAdmin(currentUser)) {
    throw new Error(`僅限老師帳號（${TEACHER_ADMIN_EMAIL}）存取`);
  }
}

async function syncStudentUserProfile(acc) {
  const uid = acc.uid || acc.accountKey;
  const displayName = formatStudentDisplayName(acc);
  const meta = {
    displayName,
    loginType: "student_id",
    school: String(acc.school || ""),
    enrollmentYear: String(acc.enrollmentYear || ""),
    grade: String(acc.grade || ""),
    className: String(acc.className || ""),
    seatNo: String(acc.seatNo || ""),
    name: String(acc.name || ""),
    gender: String(acc.gender || ""),
    studentId: String(acc.studentId || "")
  };
  const stuEmail = `${acc.studentId}@${slugifySchool(acc.school)}.stu`;

  if (mode === "firebase") {
    const userRef = fb.ref(fb.db, `users/${uid}`);
    await fb.runTransaction(userRef, (curr) => {
      if (!curr) {
        return {
          name: displayName,
          email: stuEmail,
          points: STARTING_POINTS,
          avatar: { base: acc.gender === "女" ? "girl" : "boy", hat: "", outfit: "", accessory: "", pet: "", bg: "", frame: "" },
          inventory: {},
          games: { periodic_table: { high_score: 0, max_combo: 0 }, chemical_formula: { high_score: 0, max_combo: 0 } },
          profile: meta,
          last_updated: Date.now()
        };
      }
      return {
        ...curr,
        name: displayName,
        email: curr.email || stuEmail,
        profile: { ...(curr.profile || {}), ...meta }
      };
    });
  } else {
    const key = `${LOCAL_STUDENT_WALLET_PREFIX}${uid}`;
    let existing = null;
    try { existing = JSON.parse(localStorage.getItem(key) || "null"); } catch {}
    const next = existing
      ? { ...existing, name: displayName, profile: { ...(existing.profile || {}), ...meta } }
      : defaultProfile(buildStudentUserFromSession({ ...acc, displayName, email: stuEmail }));
    try { localStorage.setItem(key, JSON.stringify(next)); } catch {}
  }
}

export async function adminListStudentAccounts() {
  await initWallet();
  requireTeacherAdmin();
  let val = {};
  if (mode === "firebase") {
    const snap = await fb.get(fb.ref(fb.db, "studentAccounts"));
    val = snap.exists() ? snap.val() : {};
  } else {
    val = loadLocalStudentAccountsMap();
  }
  return Object.values(val || {})
    .filter((a) => a && typeof a === "object")
    .sort((a, b) => {
      const s = String(a.school || "").localeCompare(String(b.school || ""), "zh-Hant");
      if (s !== 0) return s;
      const y = String(b.enrollmentYear || "").localeCompare(String(a.enrollmentYear || ""), "zh-Hant");
      if (y !== 0) return y;
      const g = (Number(a.grade) || 0) - (Number(b.grade) || 0);
      if (g !== 0) return g;
      const c = String(a.className || "").localeCompare(String(b.className || ""), "zh-Hant", { numeric: true });
      if (c !== 0) return c;
      return (Number(a.seatNo) || 0) - (Number(b.seatNo) || 0);
    });
}

export async function adminCreateStudentAccount({
  school,
  enrollmentYear,
  grade,
  className,
  seatNo,
  name,
  gender = "男",
  studentId,
  defaultPassword,
  overwrite = false
}) {
  await initWallet();
  requireTeacherAdmin();

  const sc = String(school || "").trim();
  const yr = String(enrollmentYear || "").trim();
  const gr = String(grade || "").trim();
  const cl = String(className || "").trim();
  const se = String(seatNo || "").trim();
  const nm = String(name || "").trim();
  const gd = String(gender || "男").trim() || "男";
  const sid = String(studentId || "").trim();
  const pwd = String(defaultPassword ?? "");

  if (!sc || !yr || !gr || !cl || !se || !nm || !sid || !pwd) {
    return { ok: false, message: "請填寫所有必填欄位（學校、入學年、年級、班級、座號、姓名、學號、預設密碼）" };
  }
  if (pwd.length < 4) {
    return { ok: false, message: "預設密碼至少需要 4 碼" };
  }

  const accountKey = buildStudentUid(sc, yr, sid);
  const existing = await fetchStudentAccountByKey(accountKey);
  if (existing && !overwrite) {
    return {
      ok: false,
      exists: true,
      accountKey,
      message: `同校同入學年已存在學號「${sid}」（${existing.name || ""}），請確認是否覆蓋`
    };
  }

  const now = Date.now();
  const pwdHash = await hashStudentPassword(pwd);
  const record = {
    accountKey,
    uid: accountKey,
    school: sc,
    enrollmentYear: yr,
    grade: gr,
    className: cl,
    seatNo: se,
    name: nm,
    gender: gd,
    studentId: sid,
    passwordHash: pwdHash,
    mustChangePassword: true,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
    lastLoginAt: existing?.lastLoginAt || null
  };

  if (mode === "firebase") {
    await fb.set(fb.ref(fb.db, `studentAccounts/${accountKey}`), record);
  } else {
    const map = loadLocalStudentAccountsMap();
    map[accountKey] = record;
    saveLocalStudentAccountsMap(map);
  }
  await syncStudentUserProfile(record);

  return {
    ok: true,
    created: !existing,
    record,
    message: existing ? `已覆蓋更新學生「${nm}（${sid}）」並重設密碼` : `已建立學生帳號「${nm}（${sid}）」`
  };
}

export async function adminBatchImportStudents({
  school,
  enrollmentYear,
  defaultPassword = "",
  duplicateMode = "info_only", // "info_only" | "reset_all"
  rows = []
}) {
  await initWallet();
  requireTeacherAdmin();

  const sc = String(school || "").trim();
  const yr = String(enrollmentYear || "").trim();
  const defPwd = String(defaultPassword ?? "").trim();

  if (!sc) return { ok: false, message: "請填寫學校名稱" };
  if (!yr) return { ok: false, message: "請填寫入學年（例如 114）" };
  if (defPwd && defPwd.length < 4) return { ok: false, message: "本批預設密碼若填寫，至少需要 4 碼" };
  if (!Array.isArray(rows) || !rows.length) return { ok: false, message: "沒有可匯入的資料列" };

  const existingList = await adminListStudentAccounts();
  const existingMap = {};
  for (const a of existingList) existingMap[a.accountKey || a.uid] = a;

  const hashCache = new Map();
  async function getHash(plainPwd) {
    if (!hashCache.has(plainPwd)) {
      hashCache.set(plainPwd, await hashStudentPassword(plainPwd));
    }
    return hashCache.get(plainPwd);
  }

  const now = Date.now();
  let created = 0;
  let updated = 0;
  let resetPwd = 0;
  let skipped = 0;
  const localMap = mode === "local" ? loadLocalStudentAccountsMap() : null;
  const fbUpdates = {};
  const toSyncProfiles = [];

  for (const r of rows) {
    const gr = String(r.grade || "").trim();
    const cl = String(r.className || "").trim();
    const se = String(r.seatNo || "").trim();
    const nm = String(r.name || "").trim();
    const gd = String(r.gender || "男").trim() || "男";
    const sid = String(r.studentId || "").trim();
    const rowPwd = String(r.password ?? "").trim() || defPwd;
    if (!gr || !cl || !se || !nm || !sid) {
      skipped++;
      continue;
    }

    const accountKey = buildStudentUid(sc, yr, sid);
    const prev = existingMap[accountKey];
    let record;

    if (!prev) {
      if (!rowPwd || rowPwd.length < 4) {
        skipped++;
        continue;
      }
      const pwdHash = await getHash(rowPwd);
      record = {
        accountKey,
        uid: accountKey,
        school: sc,
        enrollmentYear: yr,
        grade: gr,
        className: cl,
        seatNo: se,
        name: nm,
        gender: gd,
        studentId: sid,
        passwordHash: pwdHash,
        mustChangePassword: true,
        createdAt: now,
        updatedAt: now,
        lastLoginAt: null
      };
      created++;
    } else if (duplicateMode === "reset_all") {
      if (!rowPwd || rowPwd.length < 4) {
        skipped++;
        continue;
      }
      const pwdHash = await getHash(rowPwd);
      record = {
        ...prev,
        school: sc,
        enrollmentYear: yr,
        grade: gr,
        className: cl,
        seatNo: se,
        name: nm,
        gender: gd,
        studentId: sid,
        passwordHash: pwdHash,
        mustChangePassword: true,
        updatedAt: now
      };
      updated++;
      resetPwd++;
    } else {
      // 僅更新基本資料，保留密碼與點數
      record = {
        ...prev,
        school: sc,
        enrollmentYear: yr,
        grade: gr,
        className: cl,
        seatNo: se,
        name: nm,
        gender: gd,
        studentId: sid,
        updatedAt: now
      };
      updated++;
    }

    if (mode === "firebase") {
      fbUpdates[`studentAccounts/${accountKey}`] = record;
    } else {
      localMap[accountKey] = record;
    }
    toSyncProfiles.push(record);
  }

  if (mode === "firebase") {
    if (Object.keys(fbUpdates).length) {
      await fb.update(fb.ref(fb.db), fbUpdates);
    }
  } else {
    saveLocalStudentAccountsMap(localMap);
  }

  for (const rec of toSyncProfiles) {
    await syncStudentUserProfile(rec);
  }

  return {
    ok: true,
    created,
    updated,
    resetPwd,
    skipped,
    total: created + updated,
    message: `匯入完成：新增 ${created} 筆、更新 ${updated} 筆${resetPwd ? `（含重設密碼 ${resetPwd} 筆）` : ""}${skipped ? `、略過異常 ${skipped} 筆` : ""}`
  };
}

export async function adminUpdateStudentAccount(accountKey, patch) {
  await initWallet();
  requireTeacherAdmin();
  const prev = await fetchStudentAccountByKey(accountKey);
  if (!prev) return { ok: false, message: "找不到該學生帳號" };

  const updated = {
    ...prev,
    grade: patch.grade !== undefined ? String(patch.grade).trim() : prev.grade,
    className: patch.className !== undefined ? String(patch.className).trim() : prev.className,
    seatNo: patch.seatNo !== undefined ? String(patch.seatNo).trim() : prev.seatNo,
    name: patch.name !== undefined ? String(patch.name).trim() : prev.name,
    gender: patch.gender !== undefined ? String(patch.gender).trim() : prev.gender,
    updatedAt: Date.now()
  };

  if (mode === "firebase") {
    await fb.update(fb.ref(fb.db, `studentAccounts/${accountKey}`), {
      grade: updated.grade,
      className: updated.className,
      seatNo: updated.seatNo,
      name: updated.name,
      gender: updated.gender,
      updatedAt: updated.updatedAt
    });
  } else {
    const map = loadLocalStudentAccountsMap();
    map[accountKey] = updated;
    saveLocalStudentAccountsMap(map);
  }
  await syncStudentUserProfile(updated);
  return { ok: true, record: updated, message: `已更新「${updated.name}」的資料` };
}

export async function adminResetStudentPassword(accountKey, newDefaultPassword) {
  await initWallet();
  requireTeacherAdmin();
  const pwd = String(newDefaultPassword ?? "");
  if (pwd.length < 4) return { ok: false, message: "還原密碼至少需要 4 碼" };

  const prev = await fetchStudentAccountByKey(accountKey);
  if (!prev) return { ok: false, message: "找不到該學生帳號" };

  const pwdHash = await hashStudentPassword(pwd);
  const now = Date.now();
  if (mode === "firebase") {
    await fb.update(fb.ref(fb.db, `studentAccounts/${accountKey}`), {
      passwordHash: pwdHash,
      mustChangePassword: true,
      updatedAt: now
    });
  } else {
    const map = loadLocalStudentAccountsMap();
    if (map[accountKey]) {
      map[accountKey].passwordHash = pwdHash;
      map[accountKey].mustChangePassword = true;
      map[accountKey].updatedAt = now;
      saveLocalStudentAccountsMap(map);
    }
  }
  return { ok: true, message: `已將「${prev.name}（${prev.studentId}）」的密碼還原為預設密碼，下次登入將提醒可自行修改密碼` };
}

export async function adminBatchResetStudentPasswords(accountKeys, newDefaultPassword) {
  await initWallet();
  requireTeacherAdmin();
  const pwd = String(newDefaultPassword ?? "");
  if (pwd.length < 4) return { ok: false, message: "還原密碼至少需要 4 碼" };
  if (!Array.isArray(accountKeys) || !accountKeys.length) {
    return { ok: false, message: "請先勾選或篩選要還原密碼的學生" };
  }
  const pwdHash = await hashStudentPassword(pwd);
  const now = Date.now();
  if (mode === "firebase") {
    const updates = {};
    for (const k of accountKeys) {
      updates[`studentAccounts/${k}/passwordHash`] = pwdHash;
      updates[`studentAccounts/${k}/mustChangePassword`] = true;
      updates[`studentAccounts/${k}/updatedAt`] = now;
    }
    await fb.update(fb.ref(fb.db), updates);
  } else {
    const map = loadLocalStudentAccountsMap();
    for (const k of accountKeys) {
      if (map[k]) {
        map[k].passwordHash = pwdHash;
        map[k].mustChangePassword = true;
        map[k].updatedAt = now;
      }
    }
    saveLocalStudentAccountsMap(map);
  }
  return { ok: true, count: accountKeys.length, message: `已批次還原 ${accountKeys.length} 位學生的密碼` };
}

export async function adminDeleteStudentAccount(accountKey, alsoDeleteUserPoints = false) {
  await initWallet();
  requireTeacherAdmin();
  const prev = await fetchStudentAccountByKey(accountKey);
  if (!prev) return { ok: false, message: "找不到該學生帳號" };

  if (mode === "firebase") {
    await fb.remove(fb.ref(fb.db, `studentAccounts/${accountKey}`));
    if (alsoDeleteUserPoints) {
      await fb.remove(fb.ref(fb.db, `users/${prev.uid || accountKey}`));
    }
  } else {
    const map = loadLocalStudentAccountsMap();
    delete map[accountKey];
    saveLocalStudentAccountsMap(map);
    if (alsoDeleteUserPoints) {
      try { localStorage.removeItem(`${LOCAL_STUDENT_WALLET_PREFIX}${prev.uid || accountKey}`); } catch {}
    }
  }
  return { ok: true, message: `已刪除學生帳號「${prev.name}（${prev.studentId}）」${alsoDeleteUserPoints ? "（含點數紀錄）" : ""}` };
}
