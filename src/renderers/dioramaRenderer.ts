import { DIORAMA_SRC } from '../data/pixelAssets';
import type { ActiveMeetingProgram } from '../engine/economyEngine';
import type { GameState } from '../types/game';

let cachedDiorama: HTMLImageElement | null = null;
let dioramaLoaded = false;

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
  const xLeft = 0.285 * w;
  const xRight = 0.715 * w;
  const cy = 0.67 * h;
  const rxIn = 0.148 * w;
  const ryIn = 0.18 * h;
  const turfWx = 0.072 * w;
  const turfWy = 0.082 * h;
  const rxOut = rxIn + turfWx;
  const ryOut = ryIn + turfWy;

  const railIdx = state.turf.railCourse === 'A' ? 0 : state.turf.railCourse === 'B' ? 1 : 2;
  const railShiftFrac = railIdx * 0.17;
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
  highlightedFacilityId?: string | null,
) {
  const standLv = state.facilityLevels.main_stand ?? 1;
  const gourmetLv = state.facilityLevels.gourmet_street ?? 1;
  const transitLv = state.facilityLevels.transit_gate ?? 0;
  const paddockLv = state.facilityLevels.paddock_media ?? 0;
  const visionLv = state.facilityLevels.turf_vision ?? 1;
  const drainLv = state.facilityLevels.drainage_turf ?? 0;

  ctx.save();

  // 1. 直通駅デッキ＆シャトル網（上部道路沿い x:0.28..0.72, y:0.02..0.11）
  if (transitLv >= 1) {
    const dx = w * 0.30;
    const dy = h * 0.032;
    const dw = w * 0.40;
    const dh = 14 + transitLv * 3;
    ctx.fillStyle = 'rgba(226, 232, 240, 0.88)';
    ctx.fillRect(dx, dy, dw, dh);
    ctx.strokeStyle = '#1e3a8a';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(dx, dy, dw, dh);
    // 連絡デッキ屋根の青いガラス帯
    ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.fillRect(dx + 4, dy + 3, dw - 8, 5);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 7.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`STATION DECK Lv.${transitLv}`, dx + dw / 2, dy + dh - 3);

    // Lv.2+: シャトルバス
    if (transitLv >= 2) {
      [0.24, 0.72].forEach((bxFrac) => {
        const bx = w * bxFrac;
        const by = dy + 4;
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(bx, by, 22, 9);
        ctx.fillStyle = '#1e3a8a';
        ctx.fillRect(bx + 2, by + 2, 18, 3);
      });
    }
    // Lv.3: 入場門への人波
    if (transitLv >= 3) {
      for (let i = 0; i < 18; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#fde68a' : '#ffffff';
        ctx.fillRect(dx + 14 + i * 16, dy + dh + 2 + (i % 3) * 2, 2.5, 2.5);
      }
    }
  }

  // 2. メインスタンド増築（Lv.2: 屋根フラッグ＆観客密度 / Lv.3: 四隅ナイター照明塔 / Lv.4-5: 最上階VIPガラス席＆横断幕）
  if (standLv >= 2) {
    // 屋根フラッグ群
    const flagCols = ['#dc2626', '#facc15', '#2563eb', '#16a34a', '#f97316'];
    for (let i = 0; i < 8; i++) {
      const fx = w * (0.28 + i * 0.062);
      const fy = h * 0.145;
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(fx, fy - 12, 1.5, 12);
      ctx.fillStyle = flagCols[i % flagCols.length];
      ctx.beginPath();
      ctx.moveTo(fx + 1.5, fy - 12);
      ctx.lineTo(fx + 11, fy - 9);
      ctx.lineTo(fx + 1.5, fy - 6);
      ctx.closePath();
      ctx.fill();
    }
    // スタンド観客密度アップ
    const crowdDots = Math.min(80, standLv * 16);
    for (let i = 0; i < crowdDots; i++) {
      ctx.fillStyle = i % 4 === 0 ? '#fef08a' : i % 3 === 0 ? '#fca5a5' : '#ffffff';
      const cx = w * (0.27 + ((i * 37) % 46) * 0.01);
      const cy = h * (0.25 + ((i * 19) % 10) * 0.008);
      ctx.fillRect(cx, cy, 2, 2);
    }
  }
  if (standLv >= 4) {
    // 最上階VIPガラス席＆重賞横断幕
    const vx = w * 0.33;
    const vy = h * 0.165;
    const vw = w * 0.34;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(vx, vy, vw, 14);
    ctx.fillStyle = 'rgba(125, 211, 252, 0.55)';
    ctx.fillRect(vx + 3, vy + 3, vw - 6, 8);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(vx, vy, vw, 14);
    if (standLv >= 5) {
      ctx.fillStyle = '#991b1b';
      ctx.fillRect(vx + 22, vy + 16, vw - 44, 10);
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 7.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('★ GRANDSTAND VIP ROYAL SUITE ★', vx + vw / 2, vy + 23.5);
    }
  }
  if (standLv >= 3) {
    // コース四隅のナイター照明塔（LED投光器＋光芒）
    const towers: [number, number][] = [
      [w * 0.10, h * 0.40],
      [w * 0.90, h * 0.40],
      [w * 0.11, h * 0.86],
      [w * 0.89, h * 0.86],
    ];
    towers.forEach(([tx, ty]) => {
      // 光芒（夕方や悪天候でより映える）
      const glow = ctx.createRadialGradient(tx, ty - 26, 2, tx, ty - 14, 42);
      glow.addColorStop(0, 'rgba(254, 249, 195, 0.55)');
      glow.addColorStop(1, 'rgba(254, 249, 195, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(tx, ty - 22, 42, 0, Math.PI * 2);
      ctx.fill();

      // 鉄塔支柱
      ctx.fillStyle = '#475569';
      ctx.fillRect(tx - 2, ty - 26, 4, 28);
      // LED投光器パネル
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(tx - 10, ty - 33, 20, 9);
      ctx.fillStyle = '#fef9c3';
      ctx.fillRect(tx - 8, ty - 31, 16, 5);
    });
  }

  // 3. ご当地グルメ横丁（右上広場 x:0.74..0.96, y:0.13..0.33 — 32-bitジオラマに馴染む落ち着いた彩度＋影＋輪郭）
  if (gourmetLv >= 1) {
    const stallCount = Math.min(5, gourmetLv + 1);
    const awningCols = ['#9e3b33', '#3b5d7a', '#a67432', '#3a6b48', '#6b4d7a'];
    for (let i = 0; i < stallCount; i++) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const sx = w * 0.745 + col * 52;
      const sy = h * 0.165 + row * 34;
      // ドロップシャドウ
      ctx.fillStyle = 'rgba(10, 22, 14, 0.38)';
      ctx.fillRect(sx + 2, sy + 18, 37, 4);
      // 屋台テント本体（落ち着いた生成り色）
      ctx.fillStyle = '#e5dfd1';
      ctx.fillRect(sx, sy + 7, 36, 13);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
      ctx.fillRect(sx, sy + 7, 36, 3);
      ctx.fillStyle = awningCols[i % awningCols.length];
      ctx.fillRect(sx - 2, sy, 40, 8);
      ctx.strokeStyle = '#1c2620';
      ctx.lineWidth = 1.1;
      ctx.strokeRect(sx - 2, sy, 40, 8);
      ctx.strokeRect(sx, sy + 8, 36, 12);
      // のぼり旗（抑えた山吹色）
      ctx.fillStyle = '#c9a23f';
      ctx.fillRect(sx + 38, sy - 4, 3.5, 16);
      ctx.strokeStyle = '#1c2620';
      ctx.lineWidth = 0.7;
      ctx.strokeRect(sx + 38, sy - 4, 3.5, 16);
      // Lv.3+: 提灯（温かみのある朱色）
      if (gourmetLv >= 3) {
        ctx.fillStyle = '#c24136';
        ctx.beginPath();
        ctx.arc(sx + 10, sy + 11, 2.2, 0, Math.PI * 2);
        ctx.arc(sx + 26, sy + 11, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      // Lv.2+: 行列する来場客
      if (gourmetLv >= 2) {
        for (let p = 0; p < Math.min(5, gourmetLv); p++) {
          ctx.fillStyle = p % 2 === 0 ? '#d6c69c' : '#cbd5e1';
          ctx.fillRect(sx + 4 + p * 6, sy + 22, 2.5, 3);
        }
      }
    }
  }

  // 4. 全天候パドック＆放送席（左上パドック周辺 x:0.04..0.24, y:0.15..0.34）
  if (paddockLv >= 1) {
    const px = w * 0.05;
    const py = h * 0.17;
    const pw = w * 0.17;
    const ph = h * 0.13;
    // 半透明ガラス屋根キャノピー
    ctx.fillStyle = 'rgba(186, 230, 253, 0.34)';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(px, py, pw, ph, 14);
    ctx.fill();
    ctx.stroke();

    // Lv.2+: 中継カメラ塔＆赤タリーランプ
    if (paddockLv >= 2) {
      const cx = px + pw - 10;
      const cy = py + 8;
      ctx.fillStyle = '#334155';
      ctx.fillRect(cx - 2, cy - 16, 4, 24);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(cx - 8, cy - 22, 16, 8);
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(cx + 5, cy - 19, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    // Lv.3: 放送席ガラスブース
    if (paddockLv >= 3) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
      ctx.fillRect(px + 8, py - 14, 68, 12);
      ctx.fillStyle = '#fde68a';
      ctx.font = 'bold 7px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText('ON AIR STUDIO', px + 13, py - 5.5);
    }
  }

  // 5. 投資直後の2秒間ゴールドハイライト枠フラッシュ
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
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = logicalW ?? canvas.width;
  const h = logicalH ?? canvas.height;
  ctx.clearRect(0, 0, w, h);

  // 1. 元の32-bitドット絵ジオラマ画像を高品位スムージングで滑らかにスケーリング描画
  const img = ensureDioramaImage();
  if (dioramaLoaded && img.naturalWidth > 0) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, w, h);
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

  // 4. 内ダートコース（併設時のみインフィールド内周に自然な半透明ダート帯）
  if (state.course.hasInnerDirt) {
    const xL = w * 0.305;
    const xR = w * 0.695;
    const cy = h * 0.67;
    const dirtCol =
      state.turf.going === '不良'
        ? 'rgba(104, 73, 45, 0.84)'
        : state.weather === 'rain'
          ? 'rgba(140, 104, 68, 0.82)'
          : 'rgba(201, 166, 121, 0.82)';
    fillOvalBand(ctx, xL, xR, cy, w * 0.136, h * 0.162, w * 0.09, h * 0.11, dirtCol);
    traceOval(ctx, xL, xR, cy, w * 0.136, h * 0.162);
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.82)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // 5. 自然な距離標（200m / 400m）とゴール板のみ（オレンジ直線バーなし）
  const gyTop = g.cy - g.ryOut;
  const gyBot = g.cy - g.ryIn;
  const signDir = g.dir === 'right' ? -1 : 1;
  const pxPer200 = w * 0.095;

  [200, 400].forEach((m) => {
    if (m === 400 && state.course.straightLength === 310) return;
    const px = g.goalX + signDir * (m / 200) * pxPer200;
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
  ctx.moveTo(g.goalX, gyTop);
  ctx.lineTo(g.goalX, gyBot);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(g.goalX - 2, gyTop - 15, 4, 15);
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(g.goalX, gyTop - 15, 5.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // 6. 設備投資に応じた競馬場ジオラマ視覚進化（スタンド・照明塔・グルメ・駅デッキ・パドック・ハイライト）
  drawFacilityVisualEvolutions(ctx, w, h, state, highlightedFacilityId);

  // 7. 高精細2行ターフビジョン
  drawTurfVisionBoard(ctx, w, h, state, program, attendanceEst);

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
