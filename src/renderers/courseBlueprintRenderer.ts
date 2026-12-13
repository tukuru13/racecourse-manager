import type { CourseConfig, SurfaceType, TurfState } from '../types/game';

export interface BlueprintRenderParams {
  course: CourseConfig;
  turf: TurfState;
  raceSurface: SurfaceType;
  raceDistance: number; // 1000..3600 (100m刻み)
  raceLabel?: string;
}

/**
 * 距離(1000m〜3600m)とゴール位置からシングルループ上のスタート地点座標を算出
 * 1周標準周回長: 310m直線=1600m周回 / 410m直線=1800m周回 / 525m直線=2000m周回
 */
function getPointAlongOval(
  xL: number,
  xR: number,
  cy: number,
  rx: number,
  ry: number,
  goalX: number,
  direction: 'right' | 'left',
  distanceMeters: number,
  lapMeters: number,
): { x: number; y: number; lapsLabel: string } {
  const straightLen = xR - xL;
  const curveLen = Math.PI * ((rx + ry) * 0.5);
  const perimPx = 2 * straightLen + 2 * curveLen;

  // ゴール板は上辺 (y = cy - ry) 上にある（スタンド側を画面下または上に統一。ここではJRAコース図準拠でスタンド＝下辺ホームストレッチに配置！）
  // ※下辺 y = cy + ry をホームストレッチとする
  // 時計回り(右回り): 下辺を 右→左 ではなく、上辺(向正面)を 左→右、右カーブ(3-4角?) -> 待って！
  // JRA平面図の標準向き（上が向正面バックストレッチ、下がスタンド前ホームストレッチ）：
  // ・右回り(時計回り): ホームストレッチ(下辺)は【右 → 左】へ走る？ いいえ！時計回りなら：
  //   12時(上辺)は 左→右、3時(右端)は 上→下、6時(下辺=ホームストレッチ)は【右 → 左】！
  //   逆にジオラマ画面(スタンドが奥＝上辺にある俯瞰)と合わせるか、JRA標準平面図に合わせるか：
  //   ジオラマ画面ではスタンドが「上側(奥)」にあるため、右回り(時計回り)は上辺を【左 → 右】へ走り、左回り(反時計回り)は上辺を【右 → 左】へ走る！
  //   両方と完全に一致させ、混乱ゼロにするため「上側＝メインスタンド＆ホームストレッチ（ジオラマ完全同期）」で描画し、STAND表記を明示する！
  const goalOffsetOnTop = Math.max(0, Math.min(straightLen, goalX - xL));
  const fracLap = (distanceMeters % lapMeters) / lapMeters;
  // ゴールから進行方向の逆へ fracLap 周ぶん戻った位置がスタート地点
  // 時計回り上辺は +x 方向が進行方向なので、スタートは goalOffsetOnTop - fracLap * perimPx (右回り) / + fracLap * perimPx (左回り)
  const signedBack = direction === 'right' ? -fracLap * perimPx : fracLap * perimPx;
  const d = ((goalOffsetOnTop + signedBack) % perimPx + perimPx) % perimPx;

  let x = 0;
  let y = 0;
  if (d < straightLen) {
    x = xL + d;
    y = cy - ry;
  } else if (d < straightLen + curveLen) {
    const a = -Math.PI / 2 + ((d - straightLen) / curveLen) * Math.PI;
    x = xR + Math.cos(a) * rx;
    y = cy + Math.sin(a) * ry;
  } else if (d < 2 * straightLen + curveLen) {
    x = xR - (d - (straightLen + curveLen));
    y = cy + ry;
  } else {
    const a = Math.PI / 2 + ((d - (2 * straightLen + curveLen)) / curveLen) * Math.PI;
    x = xL + Math.cos(a) * rx;
    y = cy + Math.sin(a) * ry;
  }

  const laps = distanceMeters / lapMeters;
  const lapsLabel = laps > 1.35 ? `約${laps.toFixed(1)}周` : 'ワンターン/1周';
  return { x, y, lapsLabel };
}

/**
 * シングルループJRA風コース平面図（ブループリントCanvas）
 * - 外回りコースなし（シングルループ芝＋内ダートのみ）
 * - 左回り / 右回り の進行矢印とスタート・ゴール方向を厳密同期
 * - 310m / 410m / 525m に応じてゴール板位置および「4コーナー出口〜ゴール板」のオレンジ距離バーが視覚変化
 * - A/B/C仮柵・芝傷み帯・急坂区間を描画
 */
export function renderCourseBlueprint(
  canvas: HTMLCanvasElement,
  params: BlueprintRenderParams,
  logicalW?: number,
  logicalH?: number,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const { course, turf, raceSurface, raceDistance, raceLabel } = params;
  const w = logicalW ?? canvas.width;
  const h = logicalH ?? canvas.height;
  ctx.imageSmoothingEnabled = true;

  // ブループリント背景＋設計方眼グリッド
  ctx.fillStyle = '#06130c';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(52, 115, 80, 0.22)';
  ctx.lineWidth = 1;
  for (let gx = 20; gx < w; gx += 24) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, h);
    ctx.stroke();
  }
  for (let gy = 16; gy < h; gy += 24) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(w, gy);
    ctx.stroke();
  }

  // オーバル基本寸法（310m / 410m / 525m で直線スパン自体も伸縮し、ゴール板＆オレンジ距離バーが明確に変化）
  const cy = Math.round(h * 0.56);
  const halfStraight = course.straightLength === 525 ? w * 0.255 : course.straightLength === 310 ? w * 0.175 : w * 0.215;
  const cx = w * 0.5;
  const xL = cx - halfStraight;
  const xR = cx + halfStraight;

  const rxOut = w * 0.145;
  const ryOut = h * 0.315;
  const turfBandW = 22;
  const rxIn = rxOut - turfBandW;
  const ryIn = ryOut - turfBandW;

  // メインスタンド図形（上辺ホームストレッチ外側）
  const standW = Math.min(220, (xR - xL) * 0.78);
  const standX =
    course.direction === 'right'
      ? Math.min(xR - standW, Math.max(xL, xL + (xR - xL) * 0.25))
      : Math.max(xL, Math.min(xR - standW, xR - standW - (xR - xL) * 0.25));
  ctx.fillStyle = '#112a1d';
  ctx.fillRect(standX, 6, standW, 14);
  ctx.strokeStyle = '#c49d40';
  ctx.lineWidth = 1;
  ctx.strokeRect(standX, 6, standW, 14);
  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 9px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('MAIN STAND (スタンド前直線)', standX + standW / 2, 16);

  // 1. シングルループ芝コース帯描画
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(xL, cy - ryOut);
  ctx.lineTo(xR, cy - ryOut);
  ctx.ellipse(xR, cy, rxOut, ryOut, 0, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(xL, cy + ryOut);
  ctx.ellipse(xL, cy, rxOut, ryOut, 0, Math.PI / 2, Math.PI * 1.5);
  ctx.closePath();

  ctx.moveTo(xL, cy - ryIn);
  ctx.lineTo(xR, cy - ryIn);
  ctx.ellipse(xR, cy, rxIn, ryIn, 0, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(xL, cy + ryIn);
  ctx.ellipse(xL, cy, rxIn, ryIn, 0, Math.PI / 2, Math.PI * 1.5);
  ctx.closePath();

  ctx.fillStyle = turf.going === '不良' ? '#133b24' : turf.going === '重' ? '#17472b' : '#1d5c37';
  ctx.fill('evenodd');
  ctx.restore();

  // 芝傷み内ラチ摩耗表現
  if (turf.wear >= 12) {
    const wearRatio = Math.min(0.65, 0.18 + (turf.wear / 100) * 0.45);
    const rxWear = rxIn + turfBandW * wearRatio;
    const ryWear = ryIn + turfBandW * wearRatio;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(xL, cy - ryWear);
    ctx.lineTo(xR, cy - ryWear);
    ctx.ellipse(xR, cy, rxWear, ryWear, 0, -Math.PI / 2, Math.PI / 2);
    ctx.lineTo(xL, cy + ryWear);
    ctx.ellipse(xL, cy, rxWear, ryWear, 0, Math.PI / 2, Math.PI * 1.5);
    ctx.closePath();

    ctx.moveTo(xL, cy - ryIn);
    ctx.lineTo(xR, cy - ryIn);
    ctx.ellipse(xR, cy, rxIn, ryIn, 0, -Math.PI / 2, Math.PI / 2);
    ctx.lineTo(xL, cy + ryIn);
    ctx.ellipse(xL, cy, rxIn, ryIn, 0, Math.PI / 2, Math.PI * 1.5);
    ctx.closePath();
    ctx.fillStyle = `rgba(146, 98, 45, ${Math.min(0.68, 0.16 + (turf.wear / 100) * 0.5)})`;
    ctx.fill('evenodd');
    ctx.restore();
  }

  // 外ラチ＆基本内ラチ線
  const strokeOval = (rx: number, ry: number, color: string, width: number, dash: number[] = []) => {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(xL, cy - ry);
    ctx.lineTo(xR, cy - ry);
    ctx.ellipse(xR, cy, rx, ry, 0, -Math.PI / 2, Math.PI / 2);
    ctx.lineTo(xL, cy + ry);
    ctx.ellipse(xL, cy, rx, ry, 0, Math.PI / 2, Math.PI * 1.5);
    ctx.closePath();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);
    ctx.stroke();
    ctx.restore();
  };

  strokeOval(rxOut, ryOut, '#d1fae5', 2);
  strokeOval(rxIn, ryIn, 'rgba(209, 250, 229, 0.55)', 1.4);

  // A / B / C 仮柵ライン描画
  const railIdx = turf.railCourse === 'A' ? 0 : turf.railCourse === 'B' ? 1 : 2;
  if (railIdx > 0) {
    const shift = railIdx * 0.22;
    strokeOval(rxIn + turfBandW * shift, ryIn + turfBandW * shift, '#fbbf24', 2, [5, 4]);
  }

  // 2. 内ダートコース描画（併設時は実体オーバル、未建設時は破線ガイド）
  const dirtGap = 7;
  const dirtW = 16;
  const rxDirtOut = rxIn - dirtGap;
  const ryDirtOut = ryIn - dirtGap;
  const rxDirtIn = rxDirtOut - dirtW;
  const ryDirtIn = ryDirtOut - dirtW;

  if (course.hasInnerDirt) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(xL, cy - ryDirtOut);
    ctx.lineTo(xR, cy - ryDirtOut);
    ctx.ellipse(xR, cy, rxDirtOut, ryDirtOut, 0, -Math.PI / 2, Math.PI / 2);
    ctx.lineTo(xL, cy + ryDirtOut);
    ctx.ellipse(xL, cy, rxDirtOut, ryDirtOut, 0, Math.PI / 2, Math.PI * 1.5);
    ctx.closePath();

    ctx.moveTo(xL, cy - ryDirtIn);
    ctx.lineTo(xR, cy - ryDirtIn);
    ctx.ellipse(xR, cy, rxDirtIn, ryDirtIn, 0, -Math.PI / 2, Math.PI / 2);
    ctx.lineTo(xL, cy + ryDirtIn);
    ctx.ellipse(xL, cy, rxDirtIn, ryDirtIn, 0, Math.PI / 2, Math.PI * 1.5);
    ctx.closePath();
    ctx.fillStyle = '#b68e61';
    ctx.fill('evenodd');
    ctx.restore();
    strokeOval(rxDirtOut, ryDirtOut, '#fef3c7', 1.5);
    strokeOval(rxDirtIn, ryDirtIn, 'rgba(254, 243, 199, 0.65)', 1.2);
  } else {
    strokeOval(rxDirtOut - dirtW * 0.5, ryDirtOut - dirtW * 0.5, 'rgba(148, 163, 184, 0.25)', 1, [4, 6]);
  }

  // 3. ゴール板位置 ＆ 「4コーナー出口〜ゴール板」オレンジ直線距離バー（左右両回り・310/410/525m完全連動）
  const straightSpan = xR - xL;
  // 4コーナー出口座標: 右回りなら左カーブ出口 (xL)、左回りなら右カーブ出口 (xR)
  const corner4ExitX = course.direction === 'right' ? xL : xR;
  const barRatio = course.straightLength === 310 ? 0.52 : course.straightLength === 410 ? 0.68 : 0.86;
  const goalX =
    course.direction === 'right'
      ? xL + straightSpan * barRatio
      : xR - straightSpan * barRatio;

  const yTopOuter = cy - ryOut;
  const yTopInner = cy - ryIn;

  // 急坂区間ハイライト（ゴール手前）
  if (course.hasSteepHill) {
    const hillLen = straightSpan * 0.26;
    const hillStartX = course.direction === 'right' ? goalX - hillLen : goalX;
    ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
    ctx.fillRect(hillStartX, yTopOuter + 1, hillLen, turfBandW - 2);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 1;
    ctx.strokeRect(hillStartX, yTopOuter + 1, hillLen, turfBandW - 2);
    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 8.5px "BIZ UDPGothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('▲急坂', hillStartX + hillLen / 2, yTopOuter + turfBandW / 2 + 3);
  }

  // オレンジ直線距離バー（4角出口 -> ゴール板）
  const barY = yTopOuter - 8;
  ctx.strokeStyle = '#f97316';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(corner4ExitX, barY);
  ctx.lineTo(goalX, barY);
  ctx.stroke();

  // 4角出口端点ドット
  ctx.fillStyle = '#fdba74';
  ctx.beginPath();
  ctx.arc(corner4ExitX, barY, 3.5, 0, Math.PI * 2);
  ctx.fill();

  // 直線距離ラベル（バー中央）
  const midBarX = (corner4ExitX + goalX) / 2;
  ctx.fillStyle = '#07120c';
  ctx.fillRect(midBarX - 42, barY - 17, 84, 13);
  ctx.strokeStyle = '#f97316';
  ctx.lineWidth = 1;
  ctx.strokeRect(midBarX - 42, barY - 17, 84, 13);
  ctx.fillStyle = '#ffedd5';
  ctx.font = 'bold 9px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`直線 ${course.straightLength}m`, midBarX, barY - 7);

  // ゴール板ライン＆赤丸マーカー
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(goalX, yTopOuter - 3);
  ctx.lineTo(goalX, course.hasInnerDirt ? cy - ryDirtIn : yTopInner + 2);
  ctx.stroke();

  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(goalX, yTopOuter - 4, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 9px "JetBrains Mono", monospace';
  ctx.textAlign = course.direction === 'right' ? 'left' : 'right';
  ctx.fillText('GOAL', course.direction === 'right' ? goalX + 7 : goalX - 7, yTopOuter - 4);

  // 4. 左右回り進行方向矢印（ホームストレッチ＆向正面の両方に明示）
  const drawDirectionArrow = (ax: number, ay: number, pointRight: boolean, color: string) => {
    const s = pointRight ? 1 : -1;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(ax - s * 16, ay);
    ctx.lineTo(ax + s * 14, ay);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(ax + s * 18, ay);
    ctx.lineTo(ax + s * 8, ay - 5);
    ctx.lineTo(ax + s * 8, ay + 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  // ホームストレッチ(上辺): 右回り=左→右(true), 左回り=右→左(false)
  drawDirectionArrow(cx, yTopOuter + turfBandW * 0.5, course.direction === 'right', '#86efac');
  // バックストレッチ(下辺): 右回り=右→左(false), 左回り=左→右(true)
  drawDirectionArrow(cx, cy + ryOut - turfBandW * 0.5, course.direction === 'left', 'rgba(134, 239, 172, 0.75)');

  // コーナー番号ラベル (1C/2C/3C/4C も左右回りで正確に反転！)
  ctx.fillStyle = 'rgba(226, 232, 240, 0.78)';
  ctx.font = 'bold 9px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  if (course.direction === 'right') {
    // 右回り: ゴール後右カーブが 1C -> 2C、左カーブが 3C -> 4C
    ctx.fillText('1C', xR + rxOut + 12, cy - ryOut * 0.55);
    ctx.fillText('2C', xR + rxOut + 12, cy + ryOut * 0.55);
    ctx.fillText('3C', xL - rxOut - 12, cy + ryOut * 0.55);
    ctx.fillText('4C', xL - rxOut - 12, cy - ryOut * 0.55);
  } else {
    // 左回り: ゴール後左カーブが 1C -> 2C、右カーブが 3C -> 4C
    ctx.fillText('1C', xL - rxOut - 12, cy - ryOut * 0.55);
    ctx.fillText('2C', xL - rxOut - 12, cy + ryOut * 0.55);
    ctx.fillText('3C', xR + rxOut + 12, cy + ryOut * 0.55);
    ctx.fillText('4C', xR + rxOut + 12, cy - ryOut * 0.55);
  }

  // 5. 現在選択レース距離のスタートゲート位置 (1000m〜3600m)
  const lapMeters = course.straightLength === 525 ? 2000 : course.straightLength === 310 ? 1600 : 1800;
  const useDirtTrack = raceSurface === 'dirt' && course.hasInnerDirt;
  const trackMidRx = useDirtTrack ? (rxDirtOut + rxDirtIn) / 2 : (rxOut + rxIn) / 2;
  const trackMidRy = useDirtTrack ? (ryDirtOut + ryDirtIn) / 2 : (ryOut + ryIn) / 2;

  const startPt = getPointAlongOval(
    xL,
    xR,
    cy,
    trackMidRx,
    trackMidRy,
    goalX,
    course.direction,
    raceDistance,
    lapMeters,
  );

  ctx.fillStyle = '#2563eb';
  ctx.beginPath();
  ctx.arc(startPt.x, startPt.y, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 8px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('S', startPt.x, startPt.y + 3);

  // インフィールド中央スペック刻印
  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 11px "BIZ UDPGothic", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    `${course.direction === 'right' ? '右回り' : '左回り'}・1周${lapMeters}m（直線${course.straightLength}m）`,
    cx,
    cy - 10,
  );

  ctx.fillStyle = '#a7f3d0';
  ctx.font = 'bold 9.5px "JetBrains Mono", monospace';
  ctx.fillText(
    `芝:${turf.going} [${turf.railCourse}柵] CV:${turf.cushionValue} / ${course.hasInnerDirt ? '内ダート併設' : '芝シングルループ'}`,
    cx,
    cy + 5,
  );

  ctx.fillStyle = '#93c5fd';
  ctx.font = 'bold 9px "BIZ UDPGothic", sans-serif';
  const activeRaceText = raceLabel
    ? `${raceLabel}: ${useDirtTrack ? 'ダート' : '芝'}${raceDistance}m (${startPt.lapsLabel})`
    : `設定距離: ${useDirtTrack ? 'ダート' : '芝'}${raceDistance}m (${startPt.lapsLabel})`;
  ctx.fillText(activeRaceText, cx, cy + 20);

  // 右下にコンパクトな「高低差・急坂断面プロファイル」を描画
  const profW = 114;
  const profH = 26;
  const profX = w - profW - 8;
  const profY = h - profH - 6;
  ctx.fillStyle = 'rgba(4, 14, 9, 0.88)';
  ctx.fillRect(profX, profY, profW, profH);
  ctx.strokeStyle = '#2d5a42';
  ctx.lineWidth = 1;
  ctx.strokeRect(profX, profY, profW, profH);

  ctx.strokeStyle = course.hasSteepHill ? '#facc15' : '#4ade80';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(profX + 6, profY + profH - 6);
  if (course.hasSteepHill) {
    ctx.lineTo(profX + 52, profY + profH - 6);
    ctx.quadraticCurveTo(profX + 76, profY + profH - 18, profX + 94, profY + 8);
    ctx.lineTo(profX + profW - 6, profY + 8);
  } else {
    ctx.lineTo(profX + profW - 6, profY + profH - 6);
  }
  ctx.stroke();

  ctx.fillStyle = course.hasSteepHill ? '#fde68a' : '#86efac';
  ctx.font = 'bold 7.5px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText(course.hasSteepHill ? '断面:急坂+2.2%' : '断面:平坦', profX + 5, profY + 9);
}
