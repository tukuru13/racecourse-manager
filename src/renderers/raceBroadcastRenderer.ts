import type { ActiveMeetingProgram } from '../engine/economyEngine';
import type { LiveRaceSession, LiveRunner } from '../engine/racePhysicsEngine';
import type { GameState } from '../types/game';
import { getSingleLoopGeometry, renderRacecourseDiorama } from './dioramaRenderer';

export const WAKU_COLORS: Record<number, string> = {
  1: '#ffffff',
  2: '#18181b',
  3: '#c81e1e',
  4: '#1d4ed8',
  5: '#eab308',
  6: '#15803d',
  7: '#ea580c',
  8: '#db2777',
};

export interface CameraRigState {
  zoom: number;
  focusX: number;
  focusY: number;
}

export function createInitialCameraRig(w: number, h: number): CameraRigState {
  return { zoom: 1.0, focusX: w * 0.5, focusY: h * 0.56 };
}

/**
 * progress (0..100) と laneFrac (0=内ラチ, 1=外ラチ) をジオラマ上の正確な (x, y, facingLeft) に変換
 * - straightEntryProg で必ず第4コーナー出口に到達し、100 で必ずゴール板 (goalX) に到達（左右両回り完全同期）
 */
export function getRunnerDioramaPosition(
  runner: LiveRunner,
  session: LiveRaceSession,
  state: GameState,
  w: number,
  h: number,
): { x: number; y: number; facingLeft: boolean } {
  const g = getSingleLoopGeometry(w, h, state);
  const isDirt = session.program.surface === 'dirt' && state.course.hasInnerDirt;

  const xL = isDirt ? 0.305 * w : g.xLeft;
  const xR = isDirt ? 0.695 * w : g.xRight;
  const cy = g.cy;

  let rx: number;
  let ry: number;
  if (isDirt) {
    const t = 0.12 + runner.laneFrac * 0.78;
    rx = w * (0.09 + t * 0.045);
    ry = h * (0.11 + t * 0.05);
  } else {
    // 現在の仮柵 (A/B/C) より外側のみを走行。逃げ馬は内ラチ沿い、差し・追込は直線で外へ持ち出す
    const minFrac = g.railShiftFrac + 0.07;
    const maxFrac = 0.93;
    const effFrac = minFrac + runner.laneFrac * (maxFrac - minFrac);
    rx = g.rxIn + g.turfWx * effFrac;
    ry = g.ryIn + g.turfWy * effFrac;
  }

  const straightLen = xR - xL;
  const curveLen = Math.PI * ((rx + ry) * 0.5);
  const perim = 2 * straightLen + 2 * curveLen;

  const straightEntryProg =
    state.course.straightLength === 525 ? 68 : state.course.straightLength === 310 ? 77 : 73;

  const goalOffset = Math.max(8, Math.min(straightLen - 8, g.goalX - xL));
  const dir = state.course.direction;

  // 総走行周回比率（短距離1000mなら約0.65周〜長距離3600mなら約1.9周）
  const lapMeters = state.course.straightLength === 525 ? 2000 : state.course.straightLength === 310 ? 1600 : 1800;
  const finalStraightArc = dir === 'right' ? goalOffset : straightLen - goalOffset;
  const totalRaceArc = Math.max(perim * 0.58, (session.program.distance / lapMeters) * perim);
  const preStraightArc = Math.max(perim * 0.42, totalRaceArc - finalStraightArc);

  // 時計回り基準の弧長 s (0 = 上辺左端 xL, straightLen = 上辺右端 xR)
  let s: number;
  const p = Math.min(100, Math.max(0, runner.progress));

  if (dir === 'right') {
    // 右回り(時計回り): 4角出口 s=0 -> ゴール s=goalOffset (左→右へ疾走)
    if (p >= straightEntryProg) {
      const t = (p - straightEntryProg) / (100 - straightEntryProg);
      s = t * goalOffset;
    } else {
      const remainTo4C = (1 - p / straightEntryProg) * preStraightArc;
      s = ((-remainTo4C % perim) + perim) % perim;
    }
  } else {
    // 左回り(反時計回り): 4角出口 s=straightLen(xR) -> ゴール s=goalOffset (右→左へ疾走)
    if (p >= straightEntryProg) {
      const t = (p - straightEntryProg) / (100 - straightEntryProg);
      s = straightLen - t * (straightLen - goalOffset);
    } else {
      const remainTo4C = (1 - p / straightEntryProg) * preStraightArc;
      s = ((straightLen + remainTo4C) % perim + perim) % perim;
    }
  }

  let x = 0;
  let y = 0;
  let cwVx = 1; // 時計回り時のx速度符号

  if (s < straightLen) {
    x = xL + s;
    y = cy - ry;
    cwVx = 1;
  } else if (s < straightLen + curveLen) {
    const angle = -Math.PI / 2 + ((s - straightLen) / curveLen) * Math.PI;
    x = xR + Math.cos(angle) * rx;
    y = cy + Math.sin(angle) * ry;
    cwVx = -Math.sin(angle);
  } else if (s < 2 * straightLen + curveLen) {
    x = xR - (s - (straightLen + curveLen));
    y = cy + ry;
    cwVx = -1;
  } else {
    const angle = Math.PI / 2 + ((s - (2 * straightLen + curveLen)) / curveLen) * Math.PI;
    x = xL + Math.cos(angle) * rx;
    y = cy + Math.sin(angle) * ry;
    cwVx = -Math.sin(angle);
  }

  const actualVx = dir === 'right' ? cwVx : -cwVx;
  return { x, y, facingLeft: actualVx < 0 };
}

function drawPixelRunnerSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facingLeft: boolean,
  runner: LiveRunner,
  tick: number,
  isBetTarget: boolean,
) {
  const wakuCol = WAKU_COLORS[runner.entry.waku] ?? '#ffffff';
  const gallopFrame = Math.floor((tick + runner.entry.id * 3) / 4) % 2;

  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));

  // 足元の接地影
  ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
  ctx.fillRect(-9, 4, 18, 3.5);

  // 馬券購入馬のゴールドマーカーリング
  if (isBetTarget) {
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 5, 13, 5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 残り200mスパート時のスピード風切り線＆芝/ダート蹴り上げパーティクル
  if (runner.spurting) {
    const trailDir = facingLeft ? 1 : -1;
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.92)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(trailDir * 13, -4);
    ctx.lineTo(trailDir * 25, -4);
    ctx.moveTo(trailDir * 11, 1);
    ctx.lineTo(trailDir * 22, 1);
    ctx.moveTo(trailDir * 10, -8);
    ctx.lineTo(trailDir * 19, -8);
    ctx.stroke();

    ctx.fillStyle = 'rgba(217, 249, 157, 0.8)';
    for (let k = 0; k < 3; k++) {
      const phase = ((tick * 3 + k * 7 + runner.entry.id) % 10) / 10;
      const kx = trailDir * (9 + phase * 14);
      const ky = 4 - Math.sin(phase * Math.PI) * 5;
      ctx.fillRect(kx, ky, 2.2, 2.2);
    }
  }

  if (facingLeft) {
    ctx.scale(-1, 1);
  }

  const p = 1.75;
  const bob = gallopFrame === 0 ? 0 : -1;

  // 尻尾
  ctx.fillStyle = '#1c1510';
  ctx.fillRect(-8 * p, (-2 + bob) * p, 2 * p, 2 * p);

  // 馬体・脚アニメーション
  ctx.fillStyle = runner.entry.coatColor;
  if (gallopFrame === 0) {
    ctx.fillRect(-6.5 * p, (1.5 + bob) * p, 1.8 * p, 2.8 * p);
    ctx.fillRect(4 * p, (1.5 + bob) * p, 1.8 * p, 2.8 * p);
  } else {
    ctx.fillRect(-4.5 * p, (1.5 + bob) * p, 1.8 * p, 2.8 * p);
    ctx.fillRect(2 * p, (1.5 + bob) * p, 1.8 * p, 2.8 * p);
  }
  ctx.fillRect(-6.5 * p, (-2 + bob) * p, 12 * p, 3.8 * p);
  ctx.fillRect(3.8 * p, (-5 + bob) * p, 2.8 * p, 4 * p);
  ctx.fillRect(5.5 * p, (-5 + bob) * p, 2.6 * p, 2 * p);

  // ゼッケン＆騎手勝負服
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-2 * p, (-2 + bob) * p, 3.8 * p, 2 * p);
  ctx.fillStyle = wakuCol;
  ctx.fillRect(-1.8 * p, (-4.8 + bob) * p, 3.5 * p, 2.8 * p);
  ctx.fillStyle = '#f5cfa0';
  ctx.fillRect(0.8 * p, (-6 + bob) * p, 1.8 * p, 1.8 * p);
  ctx.fillStyle = wakuCol;
  ctx.fillRect(0.2 * p, (-7 + bob) * p, 2.6 * p, 1.6 * p);
  ctx.restore();

  // 頭上の枠番バッジ（カメラズーム下でも視認しやすいコンパクト設計）
  const bx = Math.round(x - 5.5);
  const by = Math.round(y - 21);
  ctx.fillStyle = wakuCol;
  ctx.fillRect(bx, by, 11, 10);
  ctx.strokeStyle = '#07110b';
  ctx.lineWidth = 1;
  ctx.strokeRect(bx, by, 11, 10);
  ctx.fillStyle = runner.entry.waku === 1 || runner.entry.waku === 5 ? '#111111' : '#ffffff';
  ctx.font = 'bold 8px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(String(runner.entry.waku), Math.round(x), by + 8);
}

function drawCornerMiniRadar(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  session: LiveRaceSession,
  state: GameState,
) {
  const mw = 112;
  const mh = 52;
  const mx = 10;
  const my = h - mh - 10;

  ctx.fillStyle = 'rgba(6, 16, 10, 0.88)';
  ctx.fillRect(mx, my, mw, mh);
  ctx.strokeStyle = '#c49d40';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(mx, my, mw, mh);

  ctx.strokeStyle = '#4ade80';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(mx + 14, my + 16, mw - 28, mh - 24, 11);
  ctx.stroke();

  for (const r of session.runners) {
    const pt = getRunnerDioramaPosition(r, session, state, w, h);
    const rx = mx + 10 + ((pt.x - w * 0.14) / (w * 0.72)) * (mw - 20);
    const ry = my + 13 + ((pt.y - h * 0.38) / (h * 0.56)) * (mh - 20);
    ctx.fillStyle = WAKU_COLORS[r.entry.waku] ?? '#ffffff';
    ctx.fillRect(Math.round(rx - 2), Math.round(ry - 2), 4, 4);
  }

  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 8px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText(
    `${state.course.direction === 'right' ? '右回り▶' : '◀左回り'} ${session.program.distance}m`,
    mx + 5,
    my + 10,
  );
}

/**
 * ライブレース中継描画（道中→3・4角→最終直線ゴール方向追従カメラ・常時シェイク一切なし）
 */
export function renderLiveRaceBroadcast(
  canvas: HTMLCanvasElement,
  state: GameState,
  program: ActiveMeetingProgram,
  attendanceEst: number,
  session: LiveRaceSession | null,
  camRig: CameraRigState,
  followCameraEnabled: boolean,
  betHorseIds: Set<number>,
  logicalW = 768,
  logicalH = 432,
  highlightedFacilityId?: string | null,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const targetPixelW = Math.round(logicalW * dpr);
  const targetPixelH = Math.round(logicalH * dpr);
  if (canvas.width !== targetPixelW || canvas.height !== targetPixelH) {
    canvas.width = targetPixelW;
    canvas.height = targetPixelH;
  }

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const w = logicalW;
  const h = logicalH;

  if (!session) {
    camRig.zoom = 1.0;
    camRig.focusX = w * 0.5;
    camRig.focusY = h * 0.55;
    renderRacecourseDiorama(canvas, state, program, attendanceEst, w, h, highlightedFacilityId);
    return;
  }

  const g = getSingleLoopGeometry(w, h, state);

  // 各馬の座標計算
  const positioned = session.runners.map((r) => ({
    runner: r,
    pos: getRunnerDioramaPosition(r, session, state, w, h),
  }));

  const sortedByRank = [...positioned].sort((a, b) =>
    a.runner.finished && b.runner.finished
      ? a.runner.finishTickExact - b.runner.finishTickExact
      : b.runner.progress - a.runner.progress,
  );
  const leader = sortedByRank[0];

  const straightEntryProg =
    state.course.straightLength === 525 ? 68 : state.course.straightLength === 310 ? 77 : 73;
  const last200Prog = Math.max(80, Math.min(91, 100 - (200 / session.program.distance) * 100));

  // カメラターゲット決定（最終直線突入から滑らかに寄り、残り200mでゴール前攻防をじっくり映す）
  let targetZoom = 1.0;
  let targetX = w * 0.5;
  let targetY = h * 0.55;

  if (followCameraEnabled) {
    const lp = leader.runner.progress;
    if (lp < 52) {
      targetZoom = 1.18;
      targetX = leader.pos.x;
      targetY = leader.pos.y;
    } else if (lp < straightEntryProg) {
      targetZoom = 1.48;
      targetX = leader.pos.x;
      targetY = leader.pos.y - 4;
    } else {
      // 最終直線〜残り200mフォーカス：ゴール板方向へ先読みして差し比べをじっくり見せる
      targetZoom = lp >= last200Prog ? 2.04 : 1.78;
      const goalDirSign = state.course.direction === 'right' ? 1 : -1;
      const lookAheadPx = 28 * goalDirSign;
      const rawFocusX = leader.pos.x + lookAheadPx;
      targetX =
        state.course.direction === 'right'
          ? Math.min(g.goalX + 18, rawFocusX)
          : Math.max(g.goalX - 18, rawFocusX);
      targetY = (g.cy - g.ryOut + (g.cy - g.ryIn)) * 0.5 - 6;
    }
  }

  // 滑らかな指数補間（画面酔いする振動ゼロ）
  const lerp = 0.11;
  camRig.zoom += (targetZoom - camRig.zoom) * lerp;
  camRig.focusX += (targetX - camRig.focusX) * lerp;
  camRig.focusY += (targetY - camRig.focusY) * lerp;

  // ジオラマ外枠が見切れない安全なビューポートクランプ
  const halfViewW = w / (2 * camRig.zoom);
  const halfViewH = h / (2 * camRig.zoom);
  const clampedX = Math.min(w - halfViewW, Math.max(halfViewW, camRig.focusX));
  const clampedY = Math.min(h - halfViewH, Math.max(halfViewH, camRig.focusY));

  ctx.save();
  ctx.clearRect(0, 0, w, h);
  ctx.translate(w / 2, h / 2);
  ctx.scale(camRig.zoom, camRig.zoom);
  ctx.translate(-clampedX, -clampedY);

  // ベース滑らかジオラマ＆馬場・仮柵・ゴール板を描画
  renderRacecourseDiorama(canvas, state, program, attendanceEst, w, h);

  // y座標奥→手前の順に競走馬を描画して立体的な重なりを表現
  const depthSorted = [...positioned].sort((a, b) => a.pos.y - b.pos.y);
  for (const item of depthSorted) {
    drawPixelRunnerSprite(
      ctx,
      item.pos.x,
      item.pos.y,
      item.pos.facingLeft,
      item.runner,
      session.tick,
      betHorseIds.has(item.runner.entry.id),
    );
  }

  // 残り200m突入時のゴール板ハイライト光柱
  const leadProgNow = leader.runner.progress;
  const inFinal200 = leadProgNow >= last200Prog;
  if (inFinal200) {
    const goalGlow = Math.min(1, (leadProgNow - last200Prog) / Math.max(1, 100 - last200Prog));
    ctx.save();
    const beamGrad = ctx.createLinearGradient(g.goalX - 8, g.cy - g.ryOut - 24, g.goalX + 8, g.cy - g.ryIn + 14);
    beamGrad.addColorStop(0, `rgba(250, 204, 21, ${(0.12 + goalGlow * 0.25).toFixed(2)})`);
    beamGrad.addColorStop(0.5, `rgba(254, 240, 138, ${(0.28 + goalGlow * 0.35).toFixed(2)})`);
    beamGrad.addColorStop(1, `rgba(250, 204, 21, ${(0.08 + goalGlow * 0.18).toFixed(2)})`);
    ctx.fillStyle = beamGrad;
    ctx.fillRect(g.goalX - 5, g.cy - g.ryOut - 22, 10, g.turfWy + 36);
    ctx.restore();
  }

  ctx.restore();

  // 残り200m 臨場感スピード集中線ビネット ＆ 残り距離カウントダウンHUD（酔う振動はゼロ）
  if (inFinal200 && !session.completed) {
    const intensity = Math.min(1, (leadProgNow - last200Prog) / Math.max(1, 100 - last200Prog));
    const remainMeters = Math.max(0, Math.round(((100 - leadProgNow) / 100) * session.program.distance));
    const secondRunner = sortedByRank[1];

    // 周囲の集中スピード線＋映画的ビネット
    ctx.save();
    const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.28, w * 0.5, h * 0.5, w * 0.62);
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, `rgba(12, 6, 4, ${(0.22 + intensity * 0.26).toFixed(2)})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);

    // 画面端のダイナミック集中線（tick連動で疾走感を表現）
    ctx.strokeStyle = `rgba(254, 240, 138, ${(0.18 + intensity * 0.28).toFixed(2)})`;
    ctx.lineWidth = 1.6;
    const rays = 18;
    for (let i = 0; i < rays; i++) {
      const ang = (i / rays) * Math.PI * 2 + (session.tick % 4) * 0.015;
      const rOuter = Math.max(w, h) * 0.68;
      const rInner = Math.max(w, h) * (0.48 - intensity * 0.05);
      ctx.beginPath();
      ctx.moveTo(w * 0.5 + Math.cos(ang) * rInner, h * 0.5 + Math.sin(ang) * rInner);
      ctx.lineTo(w * 0.5 + Math.cos(ang) * rOuter, h * 0.5 + Math.sin(ang) * rOuter);
      ctx.stroke();
    }

    // 中央上部：残り距離カウントダウン ＆ 1位vs2位バトルテロップ
    const pillW = 280;
    const pillX = Math.round((w - pillW) / 2);
    const pillY = 10;
    ctx.fillStyle = remainMeters <= 60 ? 'rgba(153, 27, 27, 0.94)' : 'rgba(12, 26, 18, 0.92)';
    ctx.fillRect(pillX, pillY, pillW, 42);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2;
    ctx.strokeRect(pillX, pillY, pillW, 42);

    ctx.fillStyle = '#fef08a';
    ctx.font = '900 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(
      remainMeters <= 25 ? '🔥 GOAL直前！！ 勝負あったか！？' : `🔥 残り ${remainMeters}m // FINAL SPURT`,
      w * 0.5,
      pillY + 17,
    );

    if (secondRunner) {
      const gapMeters = Math.max(0.2, ((leadProgNow - secondRunner.runner.progress) / 100) * session.program.distance);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 10.5px "BIZ UDPGothic", sans-serif';
      ctx.fillText(
        `1位 ${leader.runner.entry.name}  vs  2位 ${secondRunner.runner.entry.name}（差 ${gapMeters.toFixed(1)}m）`,
        w * 0.5,
        pillY + 34,
        pillW - 14,
      );
    }
    ctx.restore();
  }

  // 画面左下に固定ミニオーバルレーダーを描画
  drawCornerMiniRadar(ctx, w, h, session, state);

  // テレビ競馬中継風 リアルタイム通過順バー（1〜5位：枠色ゼッケン＋馬名＋馬身差）
  ctx.save();
  const top5 = sortedByRank.slice(0, 5);
  const barY = inFinal200 ? 58 : 10;
  const chipW = 136;
  const chipH = 26;
  const startX = Math.max(8, Math.round((w - (top5.length * (chipW + 4) - 4)) / 2));

  top5.forEach((item, idx) => {
    const cx = startX + idx * (chipW + 4);
    const e = item.runner.entry;
    const wc = WAKU_COLORS[e.waku] ?? '#ffffff';
    const numCol = e.waku === 1 || e.waku === 5 ? '#111111' : '#ffffff';
    const gapM = Math.max(0, ((leadProgNow - item.runner.progress) / 100) * session.program.distance);
    const gapLabel =
      idx === 0
        ? '先頭'
        : gapM < 0.7
          ? 'ハナ'
          : gapM < 1.6
            ? 'クビ'
            : gapM < 2.6
              ? '1/2'
              : `${(gapM / 2.4).toFixed(1)}馬身`;

    ctx.fillStyle = idx === 0 ? 'rgba(12, 34, 22, 0.94)' : 'rgba(8, 16, 12, 0.88)';
    ctx.fillRect(cx, barY, chipW, chipH);
    ctx.strokeStyle = idx === 0 ? '#facc15' : '#2d5a41';
    ctx.lineWidth = idx === 0 ? 1.8 : 1;
    ctx.strokeRect(cx, barY, chipW, chipH);

    // 順位
    ctx.fillStyle = idx === 0 ? '#facc15' : '#94a3b8';
    ctx.font = '900 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(String(idx + 1), cx + 9, barY + 16.5);

    // 正式JRA枠色ゼッケン
    ctx.fillStyle = wc;
    ctx.fillRect(cx + 18, barY + 4, 16, 18);
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 1;
    ctx.strokeRect(cx + 18, barY + 4, 16, 18);
    ctx.fillStyle = numCol;
    ctx.font = '900 10.5px "JetBrains Mono", monospace';
    ctx.fillText(String(e.waku), cx + 26, barY + 16.5);

    // 馬名＋馬身差
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 9.5px "BIZ UDPGothic", sans-serif';
    ctx.fillText(e.name, cx + 38, barY + 12, chipW - 42);
    ctx.fillStyle = idx === 0 ? '#fde68a' : '#86efac';
    ctx.font = 'bold 8.5px "JetBrains Mono", monospace';
    ctx.fillText(gapLabel, cx + 38, barY + 22.5, chipW - 42);
  });

  // 画面下部：太字・高コントラストの実況字幕テロップ（ミニレーダーと干渉しない右寄りワイド帯）
  const subX = 112;
  const subW = w - subX - 10;
  const subH = 30;
  const subY = h - subH - 8;
  ctx.fillStyle = 'rgba(5, 12, 8, 0.92)';
  ctx.fillRect(subX, subY, subW, subH);
  ctx.strokeStyle = '#c49d40';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(subX, subY, subW, subH);
  ctx.fillStyle = '#c81414';
  ctx.fillRect(subX + 4, subY + 5, 44, 20);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 10px "BIZ UDPGothic", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('実況', subX + 26, subY + 18.5);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fefce8';
  ctx.font = '900 12.5px "BIZ UDPGothic", sans-serif';
  ctx.fillText(session.commentary, subX + 56, subY + 19.5, subW - 66);
  ctx.restore();
}
