/**
 * 跨遊戲共用背景音樂 (BGM) 與 Web Audio 即時音效引擎 (audio.js)
 * ---------------------------------------------------------------------------
 * 特色：
 * 1. 獨立記憶「🎵 音樂」與「🔊 音效」開關（localStorage），全站通用。
 * 2. 支援手機瀏覽器自動解鎖 AudioContext (resume) 與首次手勢播放 BGM。
 * 3. 切背景 / 鎖螢幕自動暫停音樂，切回前景自動恢復，不干擾上課。
 * 4. 內建零延遲合成遊戲音效（雷射、連擊升調、5連擊慶祝、答錯、4種道具、金幣購買、換裝、勝負）。
 */

const LS_BGM = "game_lobby_bgm_on";
const LS_SFX = "game_lobby_sfx_on";

let bgmOn = localStorage.getItem(LS_BGM) !== "0";
let sfxOn = localStorage.getItem(LS_SFX) !== "0";

let bgmAudio = null;
let bgmWanted = false; // 遊戲進行中 or 大廳自動播放時為 true
let autoPlayMode = false;
let ctx = null;
let onStateChangeCb = null;

function getCtx() {
  if (!sfxOn) return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  return ctx;
}

function tone(freq, dur = 0.09, type = "sine", vol = 0.14, delay = 0, freqEnd = null) {
  const ac = getCtx();
  if (!ac) return;
  const schedule = () => {
    try {
      const t0 = ac.currentTime + delay;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (freqEnd !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t0 + dur);
      }
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(vol, t0 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch {}
  };
  if (ac.state === "suspended") {
    ac.resume().then(schedule).catch(() => {});
  } else {
    schedule();
  }
}

function notify() {
  if (typeof onStateChangeCb === "function") {
    try { onStateChangeCb({ bgmOn, sfxOn }); } catch {}
  }
}

function tryPlayBgmElement() {
  if (!bgmAudio || !bgmOn || !bgmWanted || document.hidden) return;
  const p = bgmAudio.play();
  if (p && typeof p.catch === "function") p.catch(() => {});
}

function unlockHandler() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (AC && sfxOn) {
    if (!ctx) ctx = new AC();
    if (ctx.state !== "running") ctx.resume().catch(() => {});
  }
  if (autoPlayMode && bgmOn && !bgmWanted) {
    bgmWanted = true;
  }
  if (bgmAudio && bgmOn && bgmWanted && bgmAudio.paused && !document.hidden) {
    tryPlayBgmElement();
  }
}

export function initAudio({ bgmSrc = "", volume = 0.25, autoPlay = true, onChange = null } = {}) {
  autoPlayMode = autoPlay;
  onStateChangeCb = onChange;

  if (bgmSrc) {
    bgmAudio = new Audio(bgmSrc);
    bgmAudio.loop = true;
    bgmAudio.preload = "auto";
    bgmAudio.volume = volume;
    if (autoPlay) {
      bgmWanted = true;
      tryPlayBgmElement();
    }
  }

  document.addEventListener("pointerdown", unlockHandler, { capture: true, passive: true });
  document.addEventListener("touchstart", unlockHandler, { capture: true, passive: true });
  document.addEventListener("click", unlockHandler, { capture: true, passive: true });
  document.addEventListener("keydown", unlockHandler, { capture: true, passive: true });
  document.addEventListener("visibilitychange", () => {
    if (!bgmAudio) return;
    if (document.hidden) {
      bgmAudio.pause();
    } else if (bgmOn && bgmWanted) {
      tryPlayBgmElement();
    }
  });

  notify();
}

export function playBgm() {
  bgmWanted = true;
  tryPlayBgmElement();
}

export function pauseBgm() {
  bgmWanted = false;
  if (bgmAudio) bgmAudio.pause();
}

export function isBgmOn() { return bgmOn; }
export function isSfxOn() { return sfxOn; }

export function toggleBgm() {
  bgmOn = !bgmOn;
  try { localStorage.setItem(LS_BGM, bgmOn ? "1" : "0"); } catch {}
  if (!bgmOn) {
    if (bgmAudio) bgmAudio.pause();
  } else {
    bgmWanted = true;
    tryPlayBgmElement();
  }
  notify();
  return bgmOn;
}

export function toggleSfx() {
  sfxOn = !sfxOn;
  try { localStorage.setItem(LS_SFX, sfxOn ? "1" : "0"); } catch {}
  if (sfxOn) sfx.equip();
  notify();
  return sfxOn;
}

export const sfx = {
  /** 🚀 雷射發射 */
  laser() {
    tone(780, 0.08, "sawtooth", 0.13, 0, 280);
  },
  /** ✨ 命中答對（隨連擊數升調） */
  hit(combo = 1) {
    const step = Math.min(10, Math.max(0, combo - 1));
    const base = 523.25 * Math.pow(2, step / 12); // 從 C5 往上升半音
    tone(base, 0.11, "triangle", 0.22, 0);
    tone(base * 1.25, 0.14, "sine", 0.17, 0.05);
  },
  /** 🔥 每 5 連擊慶祝和弦 */
  milestone() {
    tone(523.25, 0.16, "triangle", 0.20, 0);
    tone(659.25, 0.16, "triangle", 0.20, 0.07);
    tone(783.99, 0.18, "triangle", 0.20, 0.14);
    tone(1046.5, 0.28, "sine", 0.22, 0.21);
  },
  /** 💥 答錯 / 漏掉扣血 */
  wrong() {
    tone(240, 0.16, "sawtooth", 0.18, 0, 140);
    tone(155, 0.22, "square", 0.12, 0.1, 95);
  },
  /** 🔍 提示卡 */
  itemHint() {
    tone(660, 0.09, "sine", 0.19, 0);
    tone(990, 0.18, "sine", 0.22, 0.07);
  },
  /** ❄️ 時間減速卡 */
  itemSlow() {
    tone(1200, 0.14, "sine", 0.18, 0, 480);
    tone(880, 0.22, "triangle", 0.18, 0.08, 360);
  },
  /** ⚡ 雙倍點數卡 */
  itemDouble() {
    tone(587.33, 0.08, "triangle", 0.20, 0);
    tone(783.99, 0.08, "triangle", 0.20, 0.06);
    tone(1174.66, 0.22, "triangle", 0.22, 0.12);
  },
  /** ❤️ 回血卡 */
  itemLife() {
    tone(440, 0.1, "sine", 0.18, 0);
    tone(554.37, 0.1, "sine", 0.19, 0.08);
    tone(659.25, 0.22, "sine", 0.21, 0.16);
  },
  /** 🪙 大廳購買 / 核銷金幣叮噹 */
  buy() {
    tone(987.77, 0.09, "sine", 0.20, 0);
    tone(1318.51, 0.24, "sine", 0.20, 0.08);
  },
  /** 👗 角色換裝 / 按鈕確認 */
  equip() {
    tone(620, 0.06, "triangle", 0.14, 0, 820);
  },
  /** 🏆 勝利結算 */
  win() {
    tone(523.25, 0.12, "triangle", 0.20, 0);
    tone(659.25, 0.12, "triangle", 0.20, 0.1);
    tone(783.99, 0.12, "triangle", 0.20, 0.2);
    tone(1046.5, 0.36, "triangle", 0.22, 0.3);
  },
  /** 😢 失敗結算 */
  lose() {
    tone(392, 0.18, "triangle", 0.16, 0, 349);
    tone(329.63, 0.18, "triangle", 0.16, 0.16, 293.66);
    tone(261.63, 0.34, "sawtooth", 0.12, 0.32, 180);
  }
};
