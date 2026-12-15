import type { ActiveMeetingProgram } from '../engine/economyEngine';
import type { LiveRaceSession, LiveRunner } from '../engine/racePhysicsEngine';
import type { GameState } from '../types/game';
import {
  getCoursePoint,
  getDioramaStage,
  getGoalLoopProgress,
  raceProgressToLoopProgress,
  renderRacecourseDiorama,
} from './dioramaRenderer';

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

export function createInitialCameraRig(w = 960, h = 540): CameraRigState {
  return { zoom: 1.0, focusX: w * 0.5, focusY: h * 0.5 };
}

/**
 * 単一共通関数 getCoursePoint(surface, progress, laneNorm, W, H) のみを使って
 * 各馬の蹄（足元）接地座標 (x, y, facingLeft) を取得する（追加倍率・オフセット一切なし）
 */
export function getRunnerDioramaPosition(
  runner: LiveRunner,
  session: LiveRaceSession,
  state: GameState,
  w: number,
  h: number,
): { x: number; y: number; facingLeft: boolean } {
  const surface: 'turf' | 'dirt' = session.program.surface === 'dirt' ? 'dirt' : 'turf';
  const loopProg = raceProgressToLoopProgress(runner.progress, session.program.distance, surface, state, w, h);

  let laneNorm: number;
  const clampedFrac = Math.min(1, Math.max(0, runner.laneFrac));
  if (surface === 'dirt') {
    // ダート：白ラチ内に余裕を持って収まる -0.88 〜 +0.88（±0.0088*H）
    laneNorm = (clampedFrac * 2 - 1) * 0.88;
  } else {
    // 芝：A/B/C仮柵の外側（minFrac..1.0）を -0.92 〜 +0.92 で走行
    const railIdx = state.turf.railCourse === 'A' ? 0 : state.turf.railCourse === 'B' ? 1 : 2;
    const minFrac = Math.min(0.35, railIdx * 0.14);
    const effFrac = minFrac + clampedFrac * (1 - minFrac);
    laneNorm = (effFrac * 2 - 1) * 0.92;
  }

  const stage = getDioramaStage(state);
  const pt = getCoursePoint(surface, loopProg, laneNorm, w, h, stage);
  const actualVx = state.course.direction === 'right' ? pt.cwVx : -pt.cwVx;
  return { x: pt.x, y: pt.y, facingLeft: actualVx < 0 };
}

/**
 * 馬の描画基準点を「蹄（足元）の接地位置 (x, y)」に完全統一し、
 * 馬体＆ゼッケンを約18%コンパクト化して白ラチ内収容・視認性を向上
 */
function drawPixelRunnerSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facingLeft: boolean,
  runner: LiveRunner,
  tick: number,
  isBetTarget: boolean,
  isDirt: boolean,
) {
  const wakuCol = WAKU_COLORS[runner.entry.waku] ?? '#ffffff';
  const gallopFrame = Math.floor((tick + runner.entry.id * 3) / 4) % 2;

  // 足元アンカー (0, 0) = 蹄の接地位置
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));

  const p = isDirt ? 1.38 : 1.50; // 960x540上で約15%コンパクト化（白ラチ内収容・視認性優先）
  const bob = gallopFrame === 0 ? 0 : -0.8;

  // 足元の接地影（y=0中心）
  ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.fillRect(-7.5, -1.5, 15, 3);

  // 馬券購入馬のゴールドマーカーリング（足元中心）
  if (isBetTarget) {
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 10.5, 3.8, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 残り200mスパート時のスピード風切り線＆芝/ダート蹴り上げパーティクル
  if (runner.spurting) {
    const trailDir = facingLeft ? 1 : -1;
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.88)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(trailDir * 10, -7);
    ctx.lineTo(trailDir * 20, -7);
    ctx.moveTo(trailDir * 9, -3);
    ctx.lineTo(trailDir * 18, -3);
    ctx.stroke();

    ctx.fillStyle = isDirt ? 'rgba(214, 197, 167, 0.85)' : 'rgba(217, 249, 157, 0.8)';
    for (let k = 0; k < 3; k++) {
      const phase = ((tick * 3 + k * 7 + runner.entry.id) % 10) / 10;
      const kx = trailDir * (7 + phase * 11);
      const ky = -Math.sin(phase * Math.PI) * 4;
      ctx.fillRect(kx, ky, 1.8, 1.8);
    }
  }

  if (facingLeft) {
    ctx.scale(-1, 1);
  }

  // 蹄の底辺が y=0 に接地するよう全パーツを -4.3*p 上方オフセット
  const oy = -4.3 * p;

  // 尻尾
  ctx.fillStyle = '#1c1510';
  ctx.fillRect(-8 * p, oy + (-2 + bob) * p, 2 * p, 2 * p);

  // 馬体・脚アニメーション（蹄底面 = oy + 4.3*p = 0）
  ctx.fillStyle = runner.entry.coatColor;
  if (gallopFrame === 0) {
    ctx.fillRect(-6.2 * p, oy + (1.5 + bob) * p, 1.7 * p, 2.8 * p);
    ctx.fillRect(3.8 * p, oy + (1.5 + bob) * p, 1.7 * p, 2.8 * p);
  } else {
    ctx.fillRect(-4.3 * p, oy + (1.5 + bob) * p, 1.7 * p, 2.8 * p);
    ctx.fillRect(2.0 * p, oy + (1.5 + bob) * p, 1.7 * p, 2.8 * p);
  }
  ctx.fillRect(-6.2 * p, oy + (-2 + bob) * p, 11.6 * p, 3.6 * p);
  ctx.fillRect(3.6 * p, oy + (-4.8 + bob) * p, 2.6 * p, 3.8 * p);
  ctx.fillRect(5.2 * p, oy + (-4.8 + bob) * p, 2.4 * p, 1.8 * p);

  // ゼッケン＆騎手勝負服
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-2 * p, oy + (-2 + bob) * p, 3.6 * p, 1.9 * p);
  ctx.fillStyle = wakuCol;
  ctx.fillRect(-1.8 * p, oy + (-4.6 + bob) * p, 3.3 * p, 2.6 * p);
  ctx.fillStyle = '#f5cfa0';
  ctx.fillRect(0.7 * p, oy + (-5.8 + bob) * p, 1.7 * p, 1.7 * p);
  ctx.fillStyle = wakuCol;
  ctx.fillRect(0.2 * p, oy + (-6.7 + bob) * p, 2.5 * p, 1.5 * p);
  ctx.restore();

  // 頭上のコンパクト馬番ゼッケン（960x540上で約15%小型化：10×9px）
  const bw = 10;
  const bh = 9;
  const bx = Math.round(x - bw / 2);
  const by = Math.round(y - (isDirt ? 21.5 : 23.5));
  ctx.fillStyle = wakuCol;
  ctx.fillRect(bx, by, bw, bh);
  ctx.strokeStyle = '#07110b';
  ctx.lineWidth = 0.9;
  ctx.strokeRect(bx, by, bw, bh);
  ctx.fillStyle = runner.entry.waku === 1 || runner.entry.waku === 5 ? '#111111' : '#ffffff';
  ctx.font = 'bold 7.5px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(String(runner.entry.waku), Math.round(x), by + 7.2);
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
  logicalW = 960,
  logicalH = 540,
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
    camRig.focusY = h * 0.5;
    renderRacecourseDiorama(canvas, state, program, attendanceEst, w, h, highlightedFacilityId);
    return;
  }

  const stage = getDioramaStage(state);
  const activeSurface: 'turf' | 'dirt' = session.program.surface === 'dirt' ? 'dirt' : 'turf';
  const isDirtRace = activeSurface === 'dirt';
  const goalLoopProg = getGoalLoopProgress(activeSurface, state, w, h);
  const goalOuter = getCoursePoint(activeSurface, goalLoopProg, 1.0, w, h, stage);
  const goalInner = getCoursePoint(activeSurface, goalLoopProg, -1.0, w, h, stage);
  const goalCenter = getCoursePoint(activeSurface, goalLoopProg, 0.0, w, h, stage);

  // 各馬の座標計算（背景画像・ゴール板と完全同一の単一関数 getCoursePoint のみ使用）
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

  // カメラ制御：通常時・道中は必ず 1.0 倍（スタンド屋根・奥の風景まで16:9全体を表示）
  // 残り200m突入時のみ、現在の surface のゴール板へ滑らかにズーム（背景と馬を同一変換内で一括描画）
  let targetZoom = 1.0;
  let targetX = w * 0.5;
  let targetY = h * 0.5;

  if (followCameraEnabled && leader.runner.progress >= last200Prog) {
    targetZoom = 1.72;
    const goalDirSign = state.course.direction === 'right' ? 1 : -1;
    const rawFocusX = leader.pos.x + 28 * goalDirSign;
    targetX =
      state.course.direction === 'right'
        ? Math.min(goalCenter.x + 20, rawFocusX)
        : Math.max(goalCenter.x - 20, rawFocusX);
    targetY = goalCenter.y - 8;
  }

  // 滑らかな指数補間（画面酔いする振動ゼロ）
  const lerp = targetZoom === 1.0 ? 0.22 : 0.14;
  camRig.zoom += (targetZoom - camRig.zoom) * lerp;
  camRig.focusX += (targetX - camRig.focusX) * lerp;
  camRig.focusY += (targetY - camRig.focusY) * lerp;
  if (Math.abs(camRig.zoom - 1.0) < 0.002 && targetZoom === 1.0) {
    camRig.zoom = 1.0;
    camRig.focusX = w * 0.5;
    camRig.focusY = h * 0.5;
  }

  // ジオラマ外枠が見切れない安全なビューポートクランプ
  const halfViewW = w / (2 * camRig.zoom);
  const halfViewH = h / (2 * camRig.zoom);
  const clampedX = Math.min(w - halfViewW, Math.max(halfViewW, camRig.focusX));
  const clampedY = Math.min(h - halfViewH, Math.max(halfViewH, camRig.focusY));

  ctx.save();
  ctx.clearRect(0, 0, w, h);
  // 単一カメラ変換ブロック：背景ジオラマ・ゴール板・ハロン棒・馬・ゴール光柱をすべて同一変換内で描画
  ctx.translate(w / 2, h / 2);
  ctx.scale(camRig.zoom, camRig.zoom);
  ctx.translate(-clampedX, -clampedY);

  // ベース16:9ジオラマ＆馬場・仮柵・ゴール板・ハロン棒を描画（skipClear=true で変換内クリア回避）
  renderRacecourseDiorama(canvas, state, program, attendanceEst, w, h, highlightedFacilityId, true);

  // 描画順：道中はY座標順、最終直線以降はY座標＋上位馬優先（先頭争いが最前面にクッキリ見える）
  const leadProgNow = leader.runner.progress;
  const inFinalStraight = leadProgNow >= straightEntryProg;
  const rankMap = new Map<number, number>();
  sortedByRank.forEach((item, idx) => rankMap.set(item.runner.entry.id, idx));

  const drawOrder = inFinalStraight
    ? [...positioned].sort((a, b) => {
        const ra = rankMap.get(a.runner.entry.id) ?? 99;
        const rb = rankMap.get(b.runner.entry.id) ?? 99;
        // 上位3頭は必ず他馬より手前に描画し、上位同士は1位を最前面へ
        const aTop = ra < 3 ? 1 : 0;
        const bTop = rb < 3 ? 1 : 0;
        if (aTop !== bTop) return aTop - bTop;
        if (aTop === 1) return rb - ra;
        return a.pos.y - b.pos.y;
      })
    : [...positioned].sort((a, b) => a.pos.y - b.pos.y);

  for (const item of drawOrder) {
    drawPixelRunnerSprite(
      ctx,
      item.pos.x,
      item.pos.y,
      item.pos.facingLeft,
      item.runner,
      session.tick,
      betHorseIds.has(item.runner.entry.id),
      isDirtRace,
    );
  }

  // 残り200m突入時のゴール板ハイライト光柱（芝/ダートそれぞれのゴール板位置に完全一致）
  const inFinal200 = leadProgNow >= last200Prog;
  if (inFinal200) {
    const goalGlow = Math.min(1, (leadProgNow - last200Prog) / Math.max(1, 100 - last200Prog));
    const beamTop = Math.min(goalOuter.y, goalInner.y) - 16;
    const beamH = Math.abs(goalInner.y - goalOuter.y) + 26;
    ctx.save();
    const beamGrad = ctx.createLinearGradient(goalOuter.x - 8, beamTop, goalOuter.x + 8, beamTop + beamH);
    beamGrad.addColorStop(0, `rgba(250, 204, 21, ${(0.12 + goalGlow * 0.25).toFixed(2)})`);
    beamGrad.addColorStop(0.5, `rgba(254, 240, 138, ${(0.28 + goalGlow * 0.35).toFixed(2)})`);
    beamGrad.addColorStop(1, `rgba(250, 204, 21, ${(0.08 + goalGlow * 0.18).toFixed(2)})`);
    ctx.fillStyle = beamGrad;
    ctx.fillRect(goalOuter.x - 5, beamTop, 10, beamH);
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

  // 画面左下に固定ミニオーバルレーダーを描画（順位表・実況はHTML側の外枠バーへ一元化）
  drawCornerMiniRadar(ctx, w, h, session, state);
}
