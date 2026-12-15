// Web Audio API ＋ 実録MP3ハイブリッド音声エンジン（public/sfx/*.mp3 自動読込＋404時合成音フォールバック）
import type { RaceGrade } from '../types/game';

export type SfxKey = 'gate' | 'cheer_swell' | 'cheer_goal' | 'hoofbeats';

const SFX_FILES: Record<SfxKey, string> = {
  gate: 'sfx/gate.mp3',
  cheer_swell: 'sfx/cheer_swell.mp3',
  cheer_goal: 'sfx/cheer_goal.mp3',
  hoofbeats: 'sfx/hoofbeats.mp3',
};

let sharedAudioCtx: AudioContext | null = null;
let sharedMasterBus: AudioNode | null = null;
let iosAudioUnlocked = false;
let sfxPreloadStarted = false;

const sfxBufferCache: Partial<Record<SfxKey, AudioBuffer | null>> = {};

interface ActiveLoopHandle {
  src: AudioBufferSourceNode;
  gain: GainNode;
}
let activeHoofLoop: ActiveLoopHandle | null = null;
let activeSwellLoop: ActiveLoopHandle | null = null;

function resolveSfxUrl(relPath: string): string {
  const base = (import.meta.env.BASE_URL || './').replace(/\/?$/, '/');
  return `${base}${relPath}`;
}

async function preloadAllSfxBuffers(ctx: AudioContext): Promise<void> {
  if (sfxPreloadStarted) return;
  sfxPreloadStarted = true;

  const keys = Object.keys(SFX_FILES) as SfxKey[];
  await Promise.all(
    keys.map(async (key) => {
      try {
        const res = await fetch(resolveSfxUrl(SFX_FILES[key]));
        if (!res.ok) {
          sfxBufferCache[key] = null;
          return;
        }
        const arr = await res.arrayBuffer();
        const decoded = await ctx.decodeAudioData(arr.slice(0));
        sfxBufferCache[key] = decoded;
      } catch {
        // 404 またはデコード不可時は合成音フォールバック（レース進行を止めない）
        sfxBufferCache[key] = null;
      }
    }),
  );
}

export function isMp3HoofLoopActive(): boolean {
  return activeHoofLoop !== null;
}

function stopLoopImmediately(handle: ActiveLoopHandle | null): void {
  if (!handle) return;
  try {
    handle.src.stop();
    handle.src.disconnect();
    handle.gain.disconnect();
  } catch {
    // ignore
  }
}

/**
 * 発走瞬間：gate.mp3 (gain 0.7) ＋ hoofbeats.mp3 (loop, gain 0.35)
 */
export function startRaceAudio(enabled: boolean): void {
  const ctx = getAudioContext(enabled);
  if (!ctx) return;
  const out = getMasterOut(ctx);

  stopLoopImmediately(activeHoofLoop);
  stopLoopImmediately(activeSwellLoop);
  activeHoofLoop = null;
  activeSwellLoop = null;

  const gateBuf = sfxBufferCache.gate;
  if (gateBuf) {
    const src = ctx.createBufferSource();
    src.buffer = gateBuf;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.7, ctx.currentTime);
    src.connect(g);
    g.connect(out);
    src.start(ctx.currentTime);
  } else {
    // MP3未配置時は不快なノイズを使わずクリーンな発走チャイムのみ
    playGateOpenSE(enabled);
  }

  const hoofBuf = sfxBufferCache.hoofbeats;
  if (hoofBuf) {
    const src = ctx.createBufferSource();
    src.buffer = hoofBuf;
    src.loop = true;
    src.playbackRate.setValueAtTime(1.0, ctx.currentTime);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.35, ctx.currentTime);
    src.connect(g);
    g.connect(out);
    src.start(ctx.currentTime);
    activeHoofLoop = { src, gain: g };
  }
}

/**
 * 残り600m通過：cheer_swell.mp3 がある場合のみ 1.5秒かけて gain 0.0 → 0.45 へフェードイン
 * （未配置時は不快な砂嵐ノイズ歓声を鳴らさない）
 */
export function trigger600mCheerSwell(enabled: boolean): void {
  const ctx = getAudioContext(enabled);
  if (!ctx) return;
  const out = getMasterOut(ctx);

  const swellBuf = sfxBufferCache.cheer_swell;
  if (swellBuf) {
    stopLoopImmediately(activeSwellLoop);
    const src = ctx.createBufferSource();
    src.buffer = swellBuf;
    src.loop = true;
    const g = ctx.createGain();
    const now = ctx.currentTime;
    g.gain.setValueAtTime(0.0, now);
    g.gain.linearRampToValueAtTime(0.45, now + 1.5);
    src.connect(g);
    g.connect(out);
    src.start(now);
    activeSwellLoop = { src, gain: g };
  }
}

/**
 * 残り200m突入：cheer_goal.mp3 がある場合のみ gain 0.65 再生 ＋ hoofbeats playbackRate → 1.18
 */
export function trigger200mFinalCheer(enabled: boolean): void {
  const ctx = getAudioContext(enabled);
  if (!ctx) return;
  const out = getMasterOut(ctx);

  if (activeHoofLoop) {
    try {
      activeHoofLoop.src.playbackRate.setTargetAtTime(1.18, ctx.currentTime, 0.15);
    } catch {
      // ignore
    }
  }

  const goalBuf = sfxBufferCache.cheer_goal;
  if (goalBuf) {
    const src = ctx.createBufferSource();
    src.buffer = goalBuf;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.65, ctx.currentTime);
    src.connect(g);
    g.connect(out);
    src.start(ctx.currentTime);
  }
}

/**
 * ゴール確定後：1.5秒かけて全ループ音を gain 0.0 へフェードアウト
 */
export function fadeOutRaceAudio(): void {
  if (!sharedAudioCtx) return;
  const now = sharedAudioCtx.currentTime;
  const loops = [activeHoofLoop, activeSwellLoop];
  activeHoofLoop = null;
  activeSwellLoop = null;

  loops.forEach((handle) => {
    if (!handle) return;
    try {
      const curVal = Math.max(0.001, handle.gain.gain.value);
      handle.gain.gain.cancelScheduledValues(now);
      handle.gain.gain.setValueAtTime(curVal, now);
      handle.gain.gain.linearRampToValueAtTime(0.0, now + 1.5);
      handle.src.stop(now + 1.55);
    } catch {
      stopLoopImmediately(handle);
    }
  });
}

function ensureAudioNodes(enabled: boolean): { ctx: AudioContext; out: AudioNode } | null {
  if (!enabled || typeof window === 'undefined') return null;
  if (!sharedAudioCtx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    sharedAudioCtx = new AudioCtx();
    const comp = sharedAudioCtx.createDynamicsCompressor();
    comp.threshold.value = -10;
    comp.knee.value = 18;
    comp.ratio.value = 6;
    comp.attack.value = 0.005;
    comp.release.value = 0.15;
    comp.connect(sharedAudioCtx.destination);
    sharedMasterBus = comp;
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {
      // autoplay policy ignore
    });
  }
  return { ctx: sharedAudioCtx, out: sharedMasterBus ?? sharedAudioCtx.destination };
}

// 極小無音WAV（iOS Safari のサイレントスイッチ環境でも AudioContext をアンロックする標準テクニック）
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

/**
 * iOS Safari 対応：ユーザー操作の同期イベント内で呼び出し、
 * navigator.audioSession.type = 'playback' ＋ AudioContext.resume() ＋ 無音<audio>再生で確実にアンロックする
 */
export function unlockAudioContext(enabled: boolean): void {
  if (!enabled || typeof window === 'undefined') return;

  // iOS Safari 17+ サイレントモードでも再生可能にする AudioSession 設定
  try {
    const navAny = navigator as unknown as { audioSession?: { type: string } };
    if (navAny.audioSession && navAny.audioSession.type !== 'playback') {
      navAny.audioSession.type = 'playback';
    }
  } catch {
    // ignore unsupported browsers
  }

  const nodes = ensureAudioNodes(enabled);
  if (!nodes) return;
  const { ctx } = nodes;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  // 初回ユーザー操作時に4種のMP3をバックグラウンドでfetch＆デコードキャッシュ
  void preloadAllSfxBuffers(ctx);
  if (!iosAudioUnlocked) {
    try {
      const silentBuf = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = silentBuf;
      src.connect(ctx.destination);
      src.start(0);

      const audioEl = new Audio(SILENT_WAV_DATA_URI);
      audioEl.setAttribute('playsinline', 'true');
      audioEl.volume = 0.01;
      audioEl.play().catch(() => {});

      iosAudioUnlocked = true;
    } catch {
      // ignore
    }
  }
}

function getAudioContext(enabled: boolean): AudioContext | null {
  return ensureAudioNodes(enabled)?.ctx ?? null;
}

function getMasterOut(ctx: AudioContext): AudioNode {
  return sharedMasterBus ?? ctx.destination;
}

export function playFanfareSE(enabled: boolean, grade: RaceGrade = 'COND'): void {
  const ctx = getAudioContext(enabled);
  if (!ctx) return;

  const isGrand = grade === 'G1' || grade === 'INTL_G1';
  const isGraded = grade === 'G3' || grade === 'G2';

  // 3段階ファンファーレ：通常戦（簡潔）→ GIII/GII（華やか）→ GI/国際GI（重厚ロング＋大歓声）
  const notes: [number, number, number, number?][] = isGrand
    ? [
        [392.0, 0.0, 0.14, 0.11],
        [523.25, 0.15, 0.14, 0.12],
        [659.25, 0.3, 0.14, 0.12],
        [783.99, 0.45, 0.22, 0.13],
        [659.25, 0.69, 0.11, 0.11],
        [783.99, 0.81, 0.14, 0.12],
        [1046.5, 0.96, 0.26, 0.14],
        [987.77, 1.24, 0.12, 0.12],
        [1046.5, 1.37, 0.14, 0.13],
        [1174.66, 1.52, 0.16, 0.13],
        [1318.5, 1.69, 0.62, 0.15],
      ]
    : isGraded
      ? [
          [523.25, 0.0, 0.12, 0.11],
          [659.25, 0.13, 0.12, 0.11],
          [783.99, 0.26, 0.13, 0.12],
          [1046.5, 0.4, 0.18, 0.12],
          [880.0, 0.59, 0.11, 0.11],
          [987.77, 0.71, 0.12, 0.11],
          [1046.5, 0.84, 0.42, 0.13],
        ]
      : [
          [523.25, 0.0, 0.1, 0.09],
          [659.25, 0.11, 0.1, 0.09],
          [783.99, 0.22, 0.1, 0.1],
          [1046.5, 0.33, 0.28, 0.1],
        ];

  const out = getMasterOut(ctx);
  notes.forEach(([freq, offset, dur, vol = 0.11]) => {
    const boostedVol = Math.min(0.42, vol * 2.6);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isGrand ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(freq, ctx.currentTime + offset);

    // GI/国際GIはローパスフィルタ＋5度ハーモニーで重厚なブラス響きを演出
    if (isGrand) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2400, ctx.currentTime + offset);

      const harm = ctx.createOscillator();
      const harmGain = ctx.createGain();
      harm.type = 'triangle';
      harm.frequency.setValueAtTime(freq * 0.5, ctx.currentTime + offset);
      harmGain.gain.setValueAtTime(0.001, ctx.currentTime + offset);
      harmGain.gain.exponentialRampToValueAtTime(boostedVol * 0.55, ctx.currentTime + offset + 0.025);
      harmGain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + offset + dur);
      harm.connect(harmGain);
      harmGain.connect(out);
      harm.start(ctx.currentTime + offset);
      harm.stop(ctx.currentTime + offset + dur + 0.03);

      gain.gain.setValueAtTime(0.001, ctx.currentTime + offset);
      gain.gain.exponentialRampToValueAtTime(boostedVol * 0.78, ctx.currentTime + offset + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + offset + dur);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(out);
    } else {
      gain.gain.setValueAtTime(0.001, ctx.currentTime + offset);
      gain.gain.exponentialRampToValueAtTime(boostedVol, ctx.currentTime + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + offset + dur);
      osc.connect(gain);
      gain.connect(out);
    }

    osc.start(ctx.currentTime + offset);
    osc.stop(ctx.currentTime + offset + dur + 0.03);
  });

  // GI / 国際GIはファンファーレ終わりに大歓声の波を追加
  if (isGrand) {
    window.setTimeout(() => playGoalCheerSE(enabled), 1680);
  }
}

export function playGateOpenSE(enabled: boolean): void {
  const ctx = getAudioContext(enabled);
  if (!ctx) return;
  const out = getMasterOut(ctx);
  const now = ctx.currentTime;

  // クリーンなスタートベル和音（不快なノイズ・歪み波を廃止）
  [659.25, 987.77].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now + i * 0.04);
    gain.gain.setValueAtTime(0.18, now + i * 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.04 + 0.18);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now + i * 0.04);
    osc.stop(now + i * 0.04 + 0.2);
  });
}

/**
 * 不快な合成蹄音は廃止（public/sfx/hoofbeats.mp3 配置時のみ実録音ループ再生）
 */
export function playHoofBeatSE(_enabled: boolean, _isFinalStraight: boolean): void {
  // intentionally disabled — MP3 hoofbeats only
}

export function playSlitShutterSE(enabled: boolean): void {
  const ctx = getAudioContext(enabled);
  if (!ctx) return;
  const out = getMasterOut(ctx);

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(1320, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(660, ctx.currentTime + 0.07);

  gain.gain.setValueAtTime(0.12, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);

  osc.connect(gain);
  gain.connect(out);
  osc.start();
  osc.stop(ctx.currentTime + 0.085);
}

/**
 * 不快な合成砂嵐ノイズ歓声は全面廃止（public/sfx/*.mp3 配置時のみ実録音再生）
 */
export function playGateStirSE(_enabled: boolean): void {}
export function playCornerRumbleSE(_enabled: boolean): void {}
export function playFinal200RoarSE(_enabled: boolean): void {}

export function playGoalCheerSE(enabled: boolean): void {
  const ctx = getAudioContext(enabled);
  if (!ctx) return;
  const out = getMasterOut(ctx);

  // クリーンな確定チャイム和音のみ（砂嵐ノイズ歓声なし）
  [880, 1108.73, 1318.51].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.07);
    g.gain.setValueAtTime(0.18, ctx.currentTime + i * 0.07);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.07 + 0.34);
    osc.connect(g);
    g.connect(out);
    osc.start(ctx.currentTime + i * 0.07);
    osc.stop(ctx.currentTime + i * 0.07 + 0.36);
  });
}

/**
 * 設定メニュー用：クリーンなファンファーレ＆確定チャイムのサウンドテスト
 */
export function playSoundTestSE(): void {
  unlockAudioContext(true);
  playFanfareSE(true, 'G3');
  window.setTimeout(() => playGoalCheerSE(true), 620);
}

export function playBetHitSE(enabled: boolean): void {
  const ctx = getAudioContext(enabled);
  if (!ctx) return;
  [1046.5, 1318.5, 1567.98, 2093.0].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.075);
    g.gain.setValueAtTime(0.09, ctx.currentTime + i * 0.075);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.075 + 0.25);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(ctx.currentTime + i * 0.075);
    osc.stop(ctx.currentTime + i * 0.075 + 0.27);
  });
}
