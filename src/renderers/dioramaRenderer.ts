import { DIORAMA_SRC } from '../data/pixelAssets';
import type { ActiveMeetingProgram } from '../engine/economyEngine';
import type { GameState } from '../types/game';

let cachedDiorama: HTMLImageElement | null = null;
let dioramaLoaded = false;

const stageImageCache: Record<string, HTMLImageElement | null> = {};
const stageImageLoaded = new Set<string>();
const stageImageLoading = new Set<string>();

export function getDioramaStage(state: GameState): 1 | 2 | 3 {
  const standLv = state.facilityLevels.main_stand ?? 1;
  if (standLv >= 3 || state.accreditation.total >= 600) return 3;
  if (standLv >= 2 || state.accreditation.total >= 250) return 2;
  return 1;
}

export function getDioramaStageInfo(stage: 1 | 2 | 3): { label: string; nextHint: string } {
  if (stage === 3) {
    return { label: 'Stage 3：国際GI聖地期', nextHint: '最終外観段階に到達済' };
  }
  if (stage === 2) {
    return { label: 'Stage 2：地方重賞期', nextHint: '次進化：メインスタンドLv.3 または 認定600pt' };
  }
  return { label: 'Stage 1：開業ローカル期', nextHint: '次進化：メインスタンドLv.2 または 認定250pt' };
}

function getStageDioramaFilename(state: GameState): string {
  const stage = getDioramaStage(state);
  if (stage === 3) return 'stage3_grand.jpg';
  if (stage === 2) return 'stage2_regional.jpg';
  return 'stage1_local.jpg';
}

function resolveStageDioramaImage(
  state: GameState,
  onLoad?: () => void,
): { img: HTMLImageElement | null; isBakedDirt: boolean } {
  const filename = getStageDioramaFilename(state);
  if (stageImageLoaded.has(filename) && stageImageCache[filename]) {
    // 新3枚ジオラマは全ステージ「芝＋内ダート一体型」
    return { img: stageImageCache[filename]!, isBakedDirt: true };
  }
  if (!stageImageLoading.has(filename) && typeof Image !== 'undefined') {
    stageImageLoading.add(filename);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const base = `${import.meta.env.BASE_URL}`.replace(/\/?$/, '/');
    img.onload = () => {
      stageImageCache[filename] = img;
      stageImageLoaded.add(filename);
      onLoad?.();
    };
    img.onerror = () => {
      stageImageCache[filename] = null;
    };
    img.src = `${base}assets/diorama/${filename}`;
  }
  return { img: null, isBakedDirt: false };
}

export function ensureDioramaImage(onLoad?: () => void): HTMLImageElement {
  if (!cachedDiorama) {
    cachedDiorama = new Image();
    cachedDiorama.onload = () => {
      dioramaLoaded = true;
      onLoad?.();
    };
    cachedDiorama.src = DIORAMA_SRC;
  } else if (dioramaLoaded && onLoad) {
    // already ready
  }
  return cachedDiorama;
}

const WEAR_SEEDS = Array.from({ length: 90 }, (_, i) => ({
  p: (i * 37.3) % 100,
  lane: Math.pow(((i * 19.7) % 100) / 100, 1.8),
  sz: 2.5 + (i % 4),
}));

export function getSingleLoopGeometry(w: number, h: number, state: GameState) {
  // 実測座標適用（芝・単一画像座標系 imgX=0, imgY=0, imgW=w, imgH=h）：
  // cx=0.500*W, cy=0.6335*H, rxTotal=0.411*W (左8.9%〜右91.1%), ryCenter=0.215*H (上41.85%〜下84.85%)
  // 馬の足元アンカー基準の縦レーン広がり幅：±0.025*H (turfWy = 0.050*H)
  const cx = 0.500 * w;
  const halfStraight = 0.195 * w;
  const xLeft = cx - halfStraight; // 0.305 * w
  const xRight = cx + halfStraight; // 0.695 * w
  const cy = 0.6335 * h;
  const rxCenter = 0.411 * w - halfStraight; // 0.216 * w
  const ryCenter = 0.215 * h;
  const turfWx = 0.050 * w; // ±2.5%
  const turfWy = 0.050 * h; // ±2.5%
  const rxIn = rxCenter - turfWx * 0.5;
  const ryIn = ryCenter - turfWy * 0.5;
  const rxOut = rxCenter + turfWx * 0.5;
  const ryOut = ryCenter + turfWy * 0.5;

  const railIdx = state.turf.railCourse === 'A' ? 0 : state.turf.railCourse === 'B' ? 1 : 2;
  const railShiftFrac = railIdx * 0.14;
  const rxRail = rxIn + turfWx * railShiftFrac;
  const ryRail = ryIn + turfWy * railShiftFrac;

  const dir = state.course.direction;
  const st = state.course.straightLength;

  let goalX: number;
  if (dir === 'right') {
    goalX = st === 310 ? 0.455 * w : st === 525 ? 0.64 * w : 0.545 * w;
  } else {
    goalX = st === 310 ? 0.545 * w : st === 525 ? 0.36 * w : 0.455 * w;
  }

  return {
    xLeft,
    xRight,
    cy,
    rxIn,
    ryIn,
    turfWx,
    turfWy,
    rxOut,
    ryOut,
    railIdx,
    railShiftFrac,
    rxRail,
    ryRail,
    dir,
    st,
    goalX,
  };
}

/**
 * 実測座標適用（ダート・単一画像座標系）：
 * cx=0.500*W, cy=0.617*H, rxTotal=0.315*W (左18.5%〜右81.5%), ryCenter=0.121*H (上49.6%〜下73.8%)
 * 馬の足元アンカー基準の縦レーン広がり幅：±0.011*H (dirtWy = 0.022*H) — 白ラチ・植え込み侵入ゼロ
 */
export function getDirtLoopGeometry(w: number, h: number, state: GameState) {
  const cx = 0.500 * w;
  const halfStraight = 0.195 * w;
  const xLeft = cx - halfStraight; // 0.305 * w
  const xRight = cx + halfStraight; // 0.695 * w
  const cy = 0.617 * h;
  const rxCenter = 0.315 * w - halfStraight; // 0.120 * w
  const ryCenter = 0.121 * h;
  const dirtWx = 0.022 * w; // ±1.1%
  const dirtWy = 0.022 * h; // ±1.1%
  const rxIn = rxCenter - dirtWx * 0.5;
  const ryIn = ryCenter - dirtWy * 0.5;
  const rxOut = rxCenter + dirtWx * 0.5;
  const ryOut = ryCenter + dirtWy * 0.5;
  const dir = state.course.direction;
  const st = state.course.straightLength;
  const goalX =
    dir === 'right'
      ? st === 310 ? 0.46 * w : st === 525 ? 0.62 * w : 0.54 * w
      : st === 310 ? 0.54 * w : st === 525 ? 0.38 * w : 0.46 * w;
  return { xLeft, xRight, cy, rxIn, ryIn, dirtWx, dirtWy, rxOut, ryOut, dir, goalX };
}

function traceOval(ctx: CanvasRenderingContext2D, xL: number, xR: number, cy: number, rx: number, ry: number) {
  ctx.beginPath();
  ctx.moveTo(xL, cy - ry);
  ctx.lineTo(xR, cy - ry);
  ctx.ellipse(xR, cy, rx, ry, 0, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(xL, cy + ry);
  ctx.ellipse(xL, cy, rx, ry, 0, Math.PI / 2, Math.PI * 1.5);
  ctx.closePath();
}

function fillOvalBand(
  ctx: CanvasRenderingContext2D,
  xL: number,
  xR: number,
  cy: number,
  rxOuter: number,
  ryOuter: number,
  rxInner: number,
  ryInner: number,
  fill: string,
) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(xL, cy - ryOuter);
  ctx.lineTo(xR, cy - ryOuter);
  ctx.ellipse(xR, cy, rxOuter, ryOuter, 0, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(xL, cy + ryOuter);
  ctx.ellipse(xL, cy, rxOuter, ryOuter, 0, Math.PI / 2, Math.PI * 1.5);
  ctx.closePath();

  ctx.moveTo(xL, cy - ryInner);
  ctx.lineTo(xR, cy - ryInner);
  ctx.ellipse(xR, cy, rxInner, ryInner, 0, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(xL, cy + ryInner);
  ctx.ellipse(xL, cy, rxInner, ryInner, 0, Math.PI / 2, Math.PI * 1.5);
  ctx.closePath();

  ctx.fillStyle = fill;
  ctx.fill('evenodd');
  ctx.restore();
}

/**
 * 見切れゼロの2行構成JRA大型ターフビジョン（HiDPIクッキリ描画）
 */
function drawTurfVisionBoard(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  state: GameState,
  program: ActiveMeetingProgram,
  attendanceEst: number,
) {
  const vLv = state.facilityLevels.turf_vision ?? 1;
  const tvW = vLv === 1 ? 178 : vLv === 2 ? 196 : 212;
  const tvH = vLv === 1 ? 72 : vLv === 2 ? 80 : 86;
  const tvX = Math.round(w * 0.585 - tvW / 2);
  const tvY = Math.round(h * 0.65 - tvH / 2);

  // 支柱＆影
  ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.fillRect(tvX + 10, tvY + tvH + 10, tvW - 20, 6);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(tvX + 20, tvY + tvH, 7, 13);
  ctx.fillRect(tvX + tvW - 27, tvY + tvH, 7, 13);

  // 時計アーチ
  const clockLabel =
    state.timeSlot === 'morning'
      ? '10:30 朝'
      : state.timeSlot === 'noon'
        ? '13:15 昼'
        : state.timeSlot === 'afternoon'
          ? '15:40 発走'
          : '16:50 夕';
  ctx.fillStyle = '#0b2216';
  ctx.fillRect(tvX + tvW / 2 - 42, tvY - 15, 84, 13);
  ctx.strokeStyle = '#c49d40';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(tvX + tvW / 2 - 42, tvY - 15, 84, 13);
  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 9px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(clockLabel, tvX + tvW / 2, tvY - 5.5);

  // LED外枠・盤面（重賞グレード別カラー演出）
  const gradeHeaderBg =
    program.grade === 'INTL_G1'
      ? '#7f1d1d'
      : program.grade === 'G1' || program.isAltGi
        ? '#1e3a8a'
        : program.grade === 'G2'
          ? '#991b1b'
          : program.grade === 'G3'
            ? '#14532d'
            : '#12402a';
  const gradeBorderCol =
    program.grade === 'INTL_G1' || program.grade === 'G1' || program.isAltGi
      ? '#facc15'
      : program.grade === 'G2'
        ? '#f87171'
        : program.grade === 'G3'
          ? '#4ade80'
          : vLv >= 3
            ? '#f6d365'
            : '#c49d40';

  ctx.fillStyle = '#091b12';
  ctx.fillRect(tvX - 4, tvY - 4, tvW + 8, tvH + 8);
  ctx.strokeStyle = gradeBorderCol;
  ctx.lineWidth = program.isGraded ? 2.5 : 2;
  ctx.strokeRect(tvX - 4, tvY - 4, tvW + 8, tvH + 8);
  ctx.fillStyle = '#050c08';
  ctx.fillRect(tvX, tvY, tvW, tvH);

  // 2行構成ヘッダー（1行目: グレード＋レース名全文 / 2行目: コース距離＋日程）
  ctx.fillStyle = gradeHeaderBg;
  ctx.fillRect(tvX, tvY, tvW, 27);

  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 9.5px "BIZ UDPGothic", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${program.gradeLabel} ${program.name}`, tvX + 6, tvY + 11.5, tvW - 12);

  ctx.fillStyle = '#bbf7d0';
  ctx.font = 'bold 8.5px "JetBrains Mono", monospace';
  ctx.fillText(
    `${program.surface === 'dirt' ? 'ダート' : '芝'}${program.distance}m / ${state.year}年${state.month}月${state.week}週`,
    tvX + 6,
    tvY + 23,
    tvW - 12,
  );

  // 馬場テレメトリ＆確定/予想情報
  ctx.fillStyle = '#86efac';
  ctx.font = 'bold 9px "BIZ UDPGothic", sans-serif';
  ctx.fillText(
    `芝:${state.turf.going}(${state.turf.railCourse}柵) CV:${state.turf.cushionValue} 傷み${state.turf.wear}%`,
    tvX + 6,
    tvY + 41,
    tvW - 12,
  );

  const lastWinner = state.history[0];
  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 9px "BIZ UDPGothic", sans-serif';
  ctx.fillText(
    state.meetingSettledThisWeek && lastWinner
      ? `確定1着: ${lastWinner.winnerWaku}枠 ${lastWinner.winnerName}`
      : program.isScheduledMeeting
        ? `予想来場: ${attendanceEst.toLocaleString()}人 / 熱気${state.fanHype}%`
        : '今週: 休催・馬場養生週',
    tvX + 6,
    tvY + 56,
    tvW - 12,
  );

  if (vLv >= 2) {
    ctx.fillStyle = '#93c5fd';
    ctx.font = 'bold 8.5px "JetBrains Mono", monospace';
    ctx.fillText(`JRA認定 ${state.accreditation.total} / 1000pt`, tvX + 6, tvY + 70, tvW - 12);
  }
  if (vLv >= 3) {
    // Lv.3: 下部電光スクロールテロップ帯
    ctx.fillStyle = '#14532d';
    ctx.fillRect(tvX, tvY + tvH - 13, tvW, 13);
    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 8px "JetBrains Mono", "BIZ UDPGothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`★ ${state.trackName} LIVE HD VISION ★`, tvX + tvW / 2, tvY + tvH - 3.5, tvW - 10);
  }
}

/**
 * 設備レベルに応じたジオラマ視覚進化オーバーレイ（元の32-bitジオラマを壊さず段階的に豪華化）
 */
function drawFacilityVisualEvolutions(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  state: GameState,
  program: ActiveMeetingProgram,
  highlightedFacilityId?: string | null,
) {
  const standLv = state.facilityLevels.main_stand ?? 1;
  const gourmetLv = state.facilityLevels.gourmet_street ?? 1;
  const transitLv = state.facilityLevels.transit_gate ?? 0;
  const paddockLv = state.facilityLevels.paddock_media ?? 0;
  const visionLv = state.facilityLevels.turf_vision ?? 1;
  const drainLv = state.facilityLevels.drainage_turf ?? 0;

  ctx.save();

  // 1. グルメ・商業・アクセス系Lv連動：スタンド前＆右上広場の観客ドット密度と賑わい演出
  const standCrowdDots = Math.min(120, standLv * 14 + transitLv * 16 + gourmetLv * 10);
  for (let i = 0; i < standCrowdDots; i++) {
    ctx.fillStyle =
      i % 5 === 0
        ? 'rgba(254, 240, 138, 0.80)'
        : i % 3 === 0
          ? 'rgba(252, 165, 165, 0.74)'
          : 'rgba(241, 245, 249, 0.80)';
    const cx = w * (0.28 + ((i * 37) % 44) * 0.01);
    const cy = h * (0.24 + ((i * 19) % 10) * 0.0085);
    ctx.fillRect(cx, cy, 1.8, 1.8);
  }
  const plazaDots = Math.min(70, gourmetLv * 12 + transitLv * 10);
  for (let i = 0; i < plazaDots; i++) {
    ctx.fillStyle = i % 3 === 0 ? 'rgba(253, 224, 71, 0.75)' : 'rgba(248, 250, 252, 0.72)';
    const px = w * (0.68 + ((i * 29) % 21) * 0.01);
    const py = h * (0.19 + ((i * 17) % 13) * 0.009);
    ctx.fillRect(px, py, 1.7, 1.7);
  }

  // 2. 照明・ナイター系（メインスタンドLv3+）：重賞や夕方/雨天時に四隅からコースへ向かう柔らかなライトブルーム点灯
  if (standLv >= 3 && (program.isGraded || state.timeSlot === 'evening' || state.weather === 'rain')) {
    const glareIntensity = state.timeSlot === 'evening' ? 0.44 : program.isGraded ? 0.34 : 0.24;
    const lights: [number, number][] = [
      [w * 0.09, h * 0.36],
      [w * 0.91, h * 0.36],
      [w * 0.10, h * 0.82],
      [w * 0.90, h * 0.82],
    ];
    lights.forEach(([lx, ly]) => {
      const glow = ctx.createRadialGradient(lx, ly, 3, lx, ly, 62);
      glow.addColorStop(0, `rgba(254, 249, 195, ${glareIntensity})`);
      glow.addColorStop(0.5, `rgba(253, 224, 71, ${glareIntensity * 0.35})`);
      glow.addColorStop(1, 'rgba(254, 249, 195, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(lx, ly, 62, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // 3. 投資直後の2秒間ゴールドハイライト枠フラッシュ
  if (highlightedFacilityId) {
    const zoneMap: Record<string, { x: number; y: number; w: number; h: number; label: string }> = {
      main_stand: { x: w * 0.25, y: h * 0.12, w: w * 0.50, h: h * 0.24, label: `✨ メインスタンド Lv.${standLv} 進化！` },
      gourmet_street: { x: w * 0.72, y: h * 0.13, w: w * 0.25, h: h * 0.24, label: `✨ グルメ横丁 Lv.${gourmetLv} 進化！` },
      turf_vision: { x: w * 0.44, y: h * 0.52, w: w * 0.30, h: h * 0.26, label: `✨ ターフビジョン Lv.${visionLv} 進化！` },
      transit_gate: { x: w * 0.27, y: h * 0.02, w: w * 0.46, h: h * 0.11, label: `✨ 直通駅デッキ Lv.${transitLv} 進化！` },
      paddock_media: { x: w * 0.03, y: h * 0.12, w: w * 0.22, h: h * 0.22, label: `✨ 全天候パドック Lv.${paddockLv} 進化！` },
      drainage_turf: { x: w * 0.14, y: h * 0.40, w: w * 0.72, h: h * 0.50, label: `✨ 暗渠排水・芝養生 Lv.${drainLv} 進化！` },
    };
    const z = zoneMap[highlightedFacilityId];
    if (z) {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3.5;
      ctx.strokeRect(z.x, z.y, z.w, z.h);
      ctx.fillStyle = 'rgba(250, 204, 21, 0.16)';
      ctx.fillRect(z.x, z.y, z.w, z.h);
      ctx.fillStyle = '#07120c';
      ctx.fillRect(z.x, Math.max(4, z.y - 18), 185, 17);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(z.x, Math.max(4, z.y - 18), 185, 17);
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 10px "BIZ UDPGothic", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(z.label, z.x + 6, Math.max(16, z.y - 6));
    }
  }

  ctx.restore();
}

/**
 * 元の32-bitドット絵競馬場ジオラマ画像を保護・高品位スムージング描画し、
 * 半透明の芝傷み・雨天ウェット感・仮柵・距離標・ゴール板・設備進化・HiDPIターフビジョンを重ね描画
 */
export function renderRacecourseDiorama(
  canvas: HTMLCanvasElement,
  state: GameState,
  program: ActiveMeetingProgram,
  attendanceEst: number,
  logicalW?: number,
  logicalH?: number,
  highlightedFacilityId?: string | null,
  skipClear = false,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = logicalW ?? canvas.width;
  const h = logicalH ?? canvas.height;
  if (!skipClear) {
    ctx.clearRect(0, 0, w, h);
  }

  // 1. 新「芝＋内ダート一体型」3段階ジオラマ画像を自動切替描画（stage1_local / stage2_regional / stage3_grand）
  const stageRes = resolveStageDioramaImage(state, () => {
    renderRacecourseDiorama(canvas, state, program, attendanceEst, logicalW, logicalH, highlightedFacilityId);
  });
  const fallbackImg = ensureDioramaImage();
  const activeImg = stageRes.img ?? (dioramaLoaded && fallbackImg.naturalWidth > 0 ? fallbackImg : null);
  const usingBakedDirt = stageRes.isBakedDirt;

  if (activeImg && activeImg.naturalWidth > 0) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(activeImg, 0, 0, w, h);
  } else {
    ctx.fillStyle = '#0d2618';
    ctx.fillRect(0, 0, w, h);
  }

  const g = getSingleLoopGeometry(w, h, state);

  // 2. 芝コース領域への控えめな半透明オーバーレイのみ（元のコース画像を塗りつぶさない）
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(g.xLeft, g.cy - g.ryOut);
  ctx.lineTo(g.xRight, g.cy - g.ryOut);
  ctx.ellipse(g.xRight, g.cy, g.rxOut, g.ryOut, 0, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(g.xLeft, g.cy + g.ryOut);
  ctx.ellipse(g.xLeft, g.cy, g.rxOut, g.ryOut, 0, Math.PI / 2, Math.PI * 1.5);
  ctx.closePath();

  ctx.moveTo(g.xLeft, g.cy - g.ryIn);
  ctx.lineTo(g.xRight, g.cy - g.ryIn);
  ctx.ellipse(g.xRight, g.cy, g.rxIn, g.ryIn, 0, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(g.xLeft, g.cy + g.ryIn);
  ctx.ellipse(g.xLeft, g.cy, g.rxIn, g.ryIn, 0, Math.PI / 2, Math.PI * 1.5);
  ctx.closePath();
  ctx.clip('evenodd');

  // 暗渠排水＆芝養生設備（Lv.1〜3）：芝の刈り目ツヤUP＆雨天水たまり軽減
  const drainLv = state.facilityLevels.drainage_turf ?? 0;
  if (drainLv >= 1) {
    ctx.fillStyle = `rgba(34, 197, 94, ${(0.04 + drainLv * 0.035).toFixed(3)})`;
    for (let sx = 0; sx < w; sx += 26) {
      ctx.fillRect(sx, 0, 13, h);
    }
  }

  // 雨天・重馬場の控えめな半透明ウェット感（暗渠排水Lvで水たまり軽減）
  if (state.turf.going !== '良' || state.weather === 'rain') {
    const baseAlpha = state.turf.going === '不良' ? 0.28 : state.turf.going === '重' ? 0.2 : 0.11;
    const alpha = Math.max(0.04, baseAlpha - drainLv * 0.055);
    ctx.fillStyle = `rgba(10, 36, 20, ${alpha.toFixed(2)})`;
    ctx.fillRect(0, 0, w, h);
  }

  // B/C仮柵で保護された内帯の控えめな半透明陰影
  if (g.railIdx > 0) {
    fillOvalBand(ctx, g.xLeft, g.xRight, g.cy, g.rxRail, g.ryRail, g.rxIn, g.ryIn, 'rgba(110, 78, 38, 0.28)');
  }

  // 芝傷み50%以上の内ラチ沿い摩耗帯（特に3〜4角〜直線内側を段階的に茶色・土色で視覚化）
  if (state.turf.wear >= 50) {
    const severity = Math.min(1, (state.turf.wear - 50) / 50); // 0.0 .. 1.0
    const innerFracStart = g.railShiftFrac;
    const innerFracMid = Math.min(0.75, g.railShiftFrac + 0.18 + severity * 0.22);
    const rxMid = g.rxIn + g.turfWx * ((innerFracStart + innerFracMid) * 0.5);
    const ryMid = g.ryIn + g.turfWy * ((innerFracStart + innerFracMid) * 0.5);
    const strokeW = Math.max(5, (innerFracMid - innerFracStart) * g.turfWy * 1.35);

    ctx.save();
    ctx.strokeStyle =
      state.weather === 'rain'
        ? `rgba(76, 48, 24, ${(0.34 + severity * 0.34).toFixed(2)})`
        : `rgba(124, 82, 40, ${(0.3 + severity * 0.34).toFixed(2)})`;
    ctx.lineWidth = strokeW;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (g.dir === 'right') {
      // 右回り：3〜4コーナー（左側カーブ）から最終直線内側（上辺）
      ctx.ellipse(g.xLeft, g.cy, rxMid, ryMid, 0, Math.PI * 0.55, Math.PI * 1.5);
      ctx.lineTo(g.xRight, g.cy - ryMid);
    } else {
      // 左回り：3〜4コーナー（右側カーブ）から最終直線内側（上辺）
      ctx.ellipse(g.xRight, g.cy, rxMid, ryMid, 0, Math.PI * 0.45, -Math.PI * 0.5, true);
      ctx.lineTo(g.xLeft, g.cy - ryMid);
    }
    ctx.stroke();
    ctx.restore();
  }

  // 芝傷み（15%〜100%）の控えめな半透明ディボット表現
  if (state.turf.wear >= 15) {
    const wearAlpha = Math.min(0.42, (state.turf.wear - 10) / 160);
    const bandFrac = Math.min(0.62, g.railShiftFrac + 0.1 + (state.turf.wear / 100) * 0.24);
    fillOvalBand(
      ctx,
      g.xLeft,
      g.xRight,
      g.cy,
      g.rxIn + g.turfWx * bandFrac,
      g.ryIn + g.turfWy * bandFrac,
      g.rxIn + g.turfWx * g.railShiftFrac,
      g.ryIn + g.turfWy * g.railShiftFrac,
      `rgba(120, 84, 42, ${wearAlpha * 0.45})`,
    );

    const straightLen = g.xRight - g.xLeft;
    const count = Math.floor((state.turf.wear / 100) * WEAR_SEEDS.length);
    for (let i = 0; i < count; i++) {
      const sd = WEAR_SEEDS[i];
      const frac = Math.min(0.86, g.railShiftFrac * 0.6 + sd.lane * (0.34 + state.turf.wear * 0.004));
      const rx = g.rxIn + g.turfWx * frac;
      const ry = g.ryIn + g.turfWy * frac;
      const curveLen = Math.PI * ((rx + ry) * 0.5);
      const perim = 2 * straightLen + 2 * curveLen;
      const d = (sd.p / 100) * perim;
      let px = 0;
      let py = 0;
      if (d < straightLen) {
        px = g.xLeft + d;
        py = g.cy - ry;
      } else if (d < straightLen + curveLen) {
        const a = -Math.PI / 2 + ((d - straightLen) / curveLen) * Math.PI;
        px = g.xRight + Math.cos(a) * rx;
        py = g.cy + Math.sin(a) * ry;
      } else if (d < 2 * straightLen + curveLen) {
        px = g.xRight - (d - (straightLen + curveLen));
        py = g.cy + ry;
      } else {
        const a = Math.PI / 2 + ((d - (2 * straightLen + curveLen)) / curveLen) * Math.PI;
        px = g.xLeft + Math.cos(a) * rx;
        py = g.cy + Math.sin(a) * ry;
      }
      ctx.fillStyle = state.weather === 'rain' ? 'rgba(68, 44, 22, 0.44)' : 'rgba(128, 92, 46, 0.36)';
      ctx.beginPath();
      ctx.ellipse(px, py, sd.sz * 0.8, 1.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // 3. 仮柵ライン（B/Cコース時のみ控えめに表示）
  if (g.railIdx > 0) {
    traceOval(ctx, g.xLeft, g.xRight, g.cy, g.rxRail, g.ryRail);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.lineWidth = 2;
    ctx.stroke();

    traceOval(ctx, g.xLeft, g.xRight, g.cy, g.rxRail, g.ryRail);
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.88)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // 4. 内ダートコース：ダートレース時のみ湿り砂オーバーレイ（一体型3枚画像なので手続き型帯はオフ）
  const dg = getDirtLoopGeometry(w, h, state);
  const isDirtRace = program.surface === 'dirt';
  if (isDirtRace) {
    const isWetDirt = state.turf.going === '重' || state.turf.going === '不良' || state.weather === 'rain';
    if (usingBakedDirt) {
      if (isWetDirt) {
        const wetAlpha = state.turf.going === '不良' ? 0.30 : 0.20;
        fillOvalBand(ctx, dg.xLeft, dg.xRight, dg.cy, dg.rxOut, dg.ryOut, dg.rxIn, dg.ryIn, `rgba(74, 52, 32, ${wetAlpha})`);
      }
    } else {
      const rxMid = (dg.rxOut + dg.rxIn) * 0.5;
      const ryMid = (dg.ryOut + dg.ryIn) * 0.5;
      const outerSand = isWetDirt ? '#8B7355' : '#D6C5A7';
      const innerSand = isWetDirt ? '#725C42' : '#B59C77';
      ctx.save();
      fillOvalBand(ctx, dg.xLeft, dg.xRight, dg.cy, dg.rxOut, dg.ryOut, rxMid, ryMid, outerSand);
      fillOvalBand(ctx, dg.xLeft, dg.xRight, dg.cy, rxMid, ryMid, dg.rxIn, dg.ryIn, innerSand);
      traceOval(ctx, dg.xLeft, dg.xRight, dg.cy, dg.rxOut, dg.ryOut);
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.88)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      traceOval(ctx, dg.xLeft, dg.xRight, dg.cy, dg.rxIn, dg.ryIn);
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.85)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
    }
  }

  // 5. 芝用／ダート用それぞれの正確なゴール板＆距離標
  const activeGoalX = isDirtRace ? dg.goalX : g.goalX;
  const gyTop = isDirtRace ? dg.cy - dg.ryOut : g.cy - g.ryOut;
  const gyBot = isDirtRace ? dg.cy - dg.ryIn : g.cy - g.ryIn;
  const signDir = g.dir === 'right' ? -1 : 1;
  const pxPer200 = w * 0.095;

  [200, 400].forEach((m) => {
    if (m === 400 && state.course.straightLength === 310) return;
    const px = activeGoalX + signDir * (m / 200) * pxPer200;
    if (px > g.xLeft + 10 && px < g.xRight - 10) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(px - 1, gyTop - 9, 2, 9);
      ctx.fillStyle = m === 200 ? '#dc2626' : '#1d4ed8';
      ctx.beginPath();
      ctx.roundRect(px - 10.5, gyTop - 19, 21, 10.5, 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 7.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${m}m`, px, gyTop - 11);
    }
  });

  // JRAゴール板＆決勝線
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(activeGoalX, gyTop);
  ctx.lineTo(activeGoalX, gyBot);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(activeGoalX - 2, gyTop - 15, 4, 15);
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(activeGoalX, gyTop - 15, 5.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // 6. 個別施設の環境演出（観客密度・ナイターライトブルーム・投資ハイライト）
  drawFacilityVisualEvolutions(ctx, w, h, state, program, highlightedFacilityId);
  void attendanceEst;
  void drawTurfVisionBoard;

  // 7. 時間帯・雨天の控えめな環境トーン
  if (state.timeSlot === 'morning') {
    ctx.fillStyle = 'rgba(120, 190, 245, 0.07)';
    ctx.fillRect(0, 0, w, h);
  } else if (state.timeSlot === 'evening') {
    ctx.fillStyle = 'rgba(175, 72, 24, 0.16)';
    ctx.fillRect(0, 0, w, h);
  }

  if (state.weather === 'rain') {
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.30)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 48; i++) {
      const rx = (i * 53) % w;
      const ry = (i * 29) % h;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 5, ry + 14);
      ctx.stroke();
    }
  }
}
