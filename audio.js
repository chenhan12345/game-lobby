/**
 * 跨遊戲共用背景音樂 (BGM) 與高清晰度 PCM WAV 音效引擎 (audio.js)
 * ---------------------------------------------------------------------------
 * 特色：
 * 1. 獨立記憶「🎵 音樂」與「🔊 音效」開關（localStorage），全站通用。
 * 2. 所有音效採用純 JS 即時合成 16-bit PCM WAV（經 HTMLAudioElement 播放，
 *    音量飽滿清脆、穿透背景音樂，與手機媒體音軌完全一致，不受 Web Audio 靜音問題影響），
 *    並保留 Web Audio API 作為備援。
 * 3. 大廳頁採 autoPlay: true（點一下頁面即播）；遊戲頁採 autoPlay: false（進入遊戲才播，
 *    結束／回設定頁即停，讓勝利／失敗音效清晰呈現）。
 * 4. 切背景 / 鎖螢幕自動暫停音樂，切回前景自動恢復。
 */

const LS_BGM = "game_lobby_bgm_on";
const LS_SFX = "game_lobby_sfx_on";

let bgmOn = localStorage.getItem(LS_BGM) !== "0";
let sfxOn = localStorage.getItem(LS_SFX) !== "0";

let bgmAudio = null;
let bgmWanted = false;
let autoPlayMode = false;
let ctx = null;
let onStateChangeCb = null;

const SAMPLE_RATE = 22050;
const wavCache = new Map();

function writeStr(view, offset, str) {
  for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
}

function sampleWave(type, phase) {
  const p = phase - Math.floor(phase);
  switch (type) {
    case "square":
      return p < 0.5 ? 0.85 : -0.85;
    case "sawtooth":
      return 2 * p - 1;
    case "triangle":
      return p < 0.5 ? 4 * p - 1 : 3 - 4 * p;
    default:
      return Math.sin(2 * Math.PI * p);
  }
}

/**
 * 將音符陣列合成為標準 16-bit mono PCM WAV Blob URL（峰值正規化至約 0.88）
 * 每個 note: { f, fEnd?, d, t?, type?, v? }
 */
function buildWavBytes(notes) {
  let maxEnd = 0.05;
  for (const n of notes) {
    const end = (n.t || 0) + (n.d || 0.1) + 0.025;
    if (end > maxEnd) maxEnd = end;
  }
  const numSamples = Math.ceil(maxEnd * SAMPLE_RATE);
  const mix = new Float32Array(numSamples);

  for (const n of notes) {
    const startIdx = Math.floor((n.t || 0) * SAMPLE_RATE);
    const dur = Math.max(0.015, n.d || 0.1);
    const len = Math.floor(dur * SAMPLE_RATE);
    const f0 = Math.max(40, n.f || 440);
    const f1 = n.fEnd != null ? Math.max(40, n.fEnd) : f0;
    const type = n.type || "sine";
    const vol = n.v != null ? n.v : 0.7;
    const attack = Math.min(0.008, dur * 0.2);
    const release = Math.min(dur * 0.65, Math.max(0.02, dur * 0.45));
    const ratio = f1 / f0;

    let phase = 0;
    for (let i = 0; i < len; i++) {
      const idx = startIdx + i;
      if (idx >= numSamples) break;
      const t = i / SAMPLE_RATE;
      const u = i / len;
      const freq = f1 === f0 ? f0 : f0 * Math.pow(ratio, u);
      phase += freq / SAMPLE_RATE;

      let env = 1;
      if (t < attack) {
        env = t / attack;
      } else if (t > dur - release) {
        const k = (dur - t) / release;
        env = k * k;
      }
      // 柔和微泛音讓音色在手機小喇叭上更容易聽清楚
      let s = sampleWave(type, phase);
      if (type === "sine") {
        s = s * 0.85 + Math.sin(4 * Math.PI * phase) * 0.15;
      }
      mix[idx] += s * env * vol;
    }
  }

  let peak = 0;
  for (let i = 0; i < numSamples; i++) {
    const a = Math.abs(mix[i]);
    if (a > peak) peak = a;
  }
  const norm = peak > 0.001 ? 0.88 / peak : 1;

  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);
  writeStr(view, 0, "RIFF");
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(view, 8, "WAVE");
  writeStr(view, 12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(view, 36, "data");
  view.setUint32(40, numSamples * 2, true);

  for (let i = 0; i < numSamples; i++) {
    let x = mix[i] * norm;
    // soft limiter
    if (x > 1) x = 1;
    else if (x < -1) x = -1;
    view.setInt16(44 + i * 2, Math.round(x * 32767), true);
  }
  return buffer;
}

function buildWavUrl(notes) {
  const bytes = buildWavBytes(notes);
  const blob = new Blob([bytes], { type: "audio/wav" });
  return URL.createObjectURL(blob);
}

function getCtx() {
  if (!sfxOn) return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  return ctx;
}

function fallbackWebAudio(notes) {
  const ac = getCtx();
  if (!ac) return;
  const schedule = () => {
    try {
      for (const n of notes) {
        const t0 = ac.currentTime + (n.t || 0);
        const dur = Math.max(0.015, n.d || 0.1);
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = n.type || "sine";
        osc.frequency.setValueAtTime(Math.max(40, n.f || 440), t0);
        if (n.fEnd != null) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(40, n.fEnd), t0 + dur);
        }
        const vol = Math.min(0.45, (n.v != null ? n.v : 0.7) * 0.45);
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.linearRampToValueAtTime(vol, t0 + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(t0);
        osc.stop(t0 + dur + 0.02);
      }
    } catch {}
  };
  if (ac.state === "suspended") {
    ac.resume().then(schedule).catch(() => {});
  } else {
    schedule();
  }
}

function playSfx(key, notes, volume = 0.92) {
  if (!sfxOn) return;
  try {
    let url = wavCache.get(key);
    if (!url) {
      url = buildWavUrl(notes);
      wavCache.set(key, url);
    }
    const a = new Audio(url);
    a.volume = volume;
    const p = a.play();
    if (p && typeof p.catch === "function") {
      p.catch(() => fallbackWebAudio(notes));
    }
  } catch {
    fallbackWebAudio(notes);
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

export function initAudio({ bgmSrc = "", volume = 0.35, autoPlay = true, onChange = null } = {}) {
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
    if (autoPlayMode) bgmWanted = true;
    if (bgmWanted) tryPlayBgmElement();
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
    playSfx("laser", [
      { f: 1100, fEnd: 240, d: 0.11, t: 0, type: "sawtooth", v: 0.72 },
      { f: 1650, fEnd: 420, d: 0.08, t: 0, type: "triangle", v: 0.4 }
    ], 0.85);
  },
  /** ✨ 命中答對（10 階隨連擊升調） */
  hit(combo = 1) {
    const step = Math.min(9, Math.max(0, combo - 1));
    const base = 523.25 * Math.pow(2, step / 12);
    playSfx(`hit_${step}`, [
      { f: base, d: 0.11, t: 0, type: "triangle", v: 0.8 },
      { f: base * 1.5, d: 0.16, t: 0.045, type: "sine", v: 0.75 },
      { f: base * 2, d: 0.14, t: 0.055, type: "sine", v: 0.35 }
    ], 0.92);
  },
  /** 🔥 每 5 連擊慶祝和弦 */
  milestone() {
    playSfx("milestone", [
      { f: 523.25, d: 0.16, t: 0, type: "triangle", v: 0.65 },
      { f: 659.25, d: 0.16, t: 0.065, type: "triangle", v: 0.68 },
      { f: 783.99, d: 0.18, t: 0.13, type: "triangle", v: 0.72 },
      { f: 1046.5, d: 0.34, t: 0.195, type: "sine", v: 0.82 },
      { f: 523.25, d: 0.32, t: 0.195, type: "triangle", v: 0.4 },
      { f: 659.25, d: 0.32, t: 0.195, type: "triangle", v: 0.4 },
      { f: 783.99, d: 0.32, t: 0.195, type: "triangle", v: 0.4 }
    ], 0.95);
  },
  /** 💥 答錯 / 漏掉扣血 */
  wrong() {
    playSfx("wrong", [
      { f: 220, fEnd: 115, d: 0.16, t: 0, type: "sawtooth", v: 0.75 },
      { f: 150, fEnd: 82, d: 0.24, t: 0.09, type: "square", v: 0.6 }
    ], 0.92);
  },
  /** 🔍 提示卡 */
  itemHint() {
    playSfx("itemHint", [
      { f: 783.99, d: 0.1, t: 0, type: "sine", v: 0.72 },
      { f: 1174.66, d: 0.12, t: 0.075, type: "sine", v: 0.78 },
      { f: 1567.98, d: 0.24, t: 0.15, type: "sine", v: 0.82 }
    ], 0.92);
  },
  /** ❄️ 時間減速卡 */
  itemSlow() {
    playSfx("itemSlow", [
      { f: 1600, fEnd: 520, d: 0.26, t: 0, type: "sine", v: 0.75 },
      { f: 1200, fEnd: 380, d: 0.3, t: 0.06, type: "triangle", v: 0.55 }
    ], 0.92);
  },
  /** ⚡ 雙倍點數卡 */
  itemDouble() {
    playSfx("itemDouble", [
      { f: 587.33, d: 0.09, t: 0, type: "triangle", v: 0.7 },
      { f: 783.99, d: 0.09, t: 0.065, type: "triangle", v: 0.72 },
      { f: 1174.66, d: 0.11, t: 0.13, type: "triangle", v: 0.78 },
      { f: 1567.98, d: 0.26, t: 0.195, type: "sine", v: 0.85 }
    ], 0.95);
  },
  /** ❤️ 回血卡 */
  itemLife() {
    playSfx("itemLife", [
      { f: 440, d: 0.1, t: 0, type: "sine", v: 0.7 },
      { f: 554.37, d: 0.1, t: 0.075, type: "sine", v: 0.74 },
      { f: 659.25, d: 0.12, t: 0.15, type: "sine", v: 0.78 },
      { f: 880, d: 0.28, t: 0.225, type: "sine", v: 0.85 }
    ], 0.92);
  },
  /** 🪙 大廳購買 / 核銷金幣叮噹 */
  buy() {
    playSfx("buy", [
      { f: 987.77, d: 0.11, t: 0, type: "sine", v: 0.82 },
      { f: 1975.53, d: 0.09, t: 0, type: "sine", v: 0.28 },
      { f: 1318.51, d: 0.3, t: 0.085, type: "sine", v: 0.88 },
      { f: 2637.02, d: 0.22, t: 0.085, type: "sine", v: 0.25 }
    ], 0.95);
  },
  /** 👗 角色換裝 / 按鈕確認 */
  equip() {
    playSfx("equip", [
      { f: 660, fEnd: 990, d: 0.09, t: 0, type: "triangle", v: 0.78 }
    ], 0.85);
  },
  /** 🏆 勝利結算 */
  win() {
    playSfx("win", [
      { f: 523.25, d: 0.12, t: 0, type: "triangle", v: 0.72 },
      { f: 659.25, d: 0.12, t: 0.1, type: "triangle", v: 0.74 },
      { f: 783.99, d: 0.12, t: 0.2, type: "triangle", v: 0.76 },
      { f: 1046.5, d: 0.16, t: 0.3, type: "triangle", v: 0.82 },
      { f: 1046.5, d: 0.4, t: 0.44, type: "sine", v: 0.88 },
      { f: 523.25, d: 0.38, t: 0.44, type: "triangle", v: 0.38 },
      { f: 783.99, d: 0.38, t: 0.44, type: "triangle", v: 0.38 }
    ], 0.95);
  },
  /** 😢 失敗結算 */
  lose() {
    playSfx("lose", [
      { f: 392, d: 0.18, t: 0, type: "triangle", v: 0.74 },
      { f: 329.63, d: 0.18, t: 0.16, type: "triangle", v: 0.74 },
      { f: 261.63, d: 0.22, t: 0.32, type: "triangle", v: 0.72 },
      { f: 196, fEnd: 155, d: 0.38, t: 0.5, type: "sawtooth", v: 0.6 }
    ], 0.92);
  }
};
