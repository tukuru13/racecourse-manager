// Web Audio API による合成SE（外部音声ファイル不要・完全静的ビルド対応）

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(enabled: boolean): AudioContext | null {
  if (!enabled || typeof window === 'undefined') return null;
  if (!sharedAudioCtx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {
      // autoplay policy ignore
    });
  }
  return sharedAudioCtx;
}

import type { RaceGrade } from '../types/game';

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

  notes.forEach(([freq, offset, dur, vol = 0.11]) => {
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
      harmGain.gain.exponentialRampToValueAtTime(vol * 0.55, ctx.currentTime + offset + 0.025);
      harmGain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + offset + dur);
      harm.connect(harmGain);
      harmGain.connect(ctx.destination);
      harm.start(ctx.currentTime + offset);
      harm.stop(ctx.currentTime + offset + dur + 0.03);

      gain.gain.setValueAtTime(0.001, ctx.currentTime + offset);
      gain.gain.exponentialRampToValueAtTime(vol * 0.75, ctx.currentTime + offset + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + offset + dur);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
    } else {
      gain.gain.setValueAtTime(0.001, ctx.currentTime + offset);
      gain.gain.exponentialRampToValueAtTime(vol, ctx.currentTime + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + offset + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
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

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(240, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(52, ctx.currentTime + 0.17);

  gain.gain.setValueAtTime(0.13, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.19);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.2);
}

export function playHoofBeatSE(enabled: boolean, isFinalStraight: boolean): void {
  const ctx = getAudioContext(enabled);
  if (!ctx) return;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  const baseFreq = isFinalStraight ? 118 + Math.random() * 24 : 92 + Math.random() * 18;
  osc.frequency.setValueAtTime(baseFreq, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(38, ctx.currentTime + 0.045);

  gain.gain.setValueAtTime(isFinalStraight ? 0.055 : 0.036, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.055);
}

export function playSlitShutterSE(enabled: boolean): void {
  const ctx = getAudioContext(enabled);
  if (!ctx) return;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'square';
  osc.frequency.setValueAtTime(1480, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(190, ctx.currentTime + 0.075);

  gain.gain.setValueAtTime(0.11, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.085);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.09);
}

export function playFinal200RoarSE(enabled: boolean): void {
  const ctx = getAudioContext(enabled);
  if (!ctx) return;

  const duration = 1.15;
  const bufferSize = Math.floor(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * 0.5;
  }

  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(520, ctx.currentTime);
  filter.frequency.exponentialRampToValueAtTime(1450, ctx.currentTime + duration);
  filter.Q.value = 0.8;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.005, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + 0.55);
  gain.gain.exponentialRampToValueAtTime(0.002, ctx.currentTime + duration);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  noise.start();
}

export function playGoalCheerSE(enabled: boolean): void {
  const ctx = getAudioContext(enabled);
  if (!ctx) return;

  // 歓声ホワイトノイズ（バンドパスフィルターでスタンド大歓声を再現）
  const duration = 0.72;
  const sampleCount = Math.floor(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.sin((i / sampleCount) * Math.PI);
  }
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(950, ctx.currentTime);
  filter.Q.setValueAtTime(1.1, ctx.currentTime);

  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.09, ctx.currentTime);
  noiseGain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

  noise.connect(filter);
  filter.connect(noiseGain);
  noiseGain.connect(ctx.destination);
  noise.start();

  // 確定チャイム和音
  [880, 1108.73, 1318.51].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.07);
    g.gain.setValueAtTime(0.08, ctx.currentTime + i * 0.07);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.07 + 0.34);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(ctx.currentTime + i * 0.07);
    osc.stop(ctx.currentTime + i * 0.07 + 0.36);
  });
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
