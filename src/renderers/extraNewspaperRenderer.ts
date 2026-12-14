import { formatManYen } from '../components/PersistentHudAndNav';
import { getPrefectureById } from '../data/prefectures';
import { getCurrentMilestone } from '../engine/accreditationEngine';
import { getActiveMeetingProgram } from '../engine/economyEngine';
import { calculateFanFiveAxisRating } from '../engine/fanBoardEngine';
import { formatFinishClock } from '../engine/racePhysicsEngine';
import { detectRaceDrama } from '../engine/simulationEngine';
import type { GameState } from '../types/game';
import { ensureDioramaImage } from './dioramaRenderer';
import { WAKU_COLORS } from './raceBroadcastRenderer';

export type NewspaperEditionMode =
  | 'latest_race'
  | 'upset_special'
  | 'record_hof'
  | 'attendance_milestone'
  | 'prestige_milestone'
  | 'annual_report';

/**
 * 本格新聞紙テクスチャ（薄クリーム紙＋微細インク粒子＋黒二重罫線）
 */
function drawNewsprintBase(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = '#f5f0e3';
  ctx.fillRect(0, 0, w, h);

  // 新聞紙の微細な紙目・繊維
  ctx.fillStyle = 'rgba(30, 26, 20, 0.038)';
  for (let i = 0; i < 820; i++) {
    const x = (i * 199 + (i % 13) * 29) % w;
    const y = (i * 137 + (i % 17) * 19) % h;
    ctx.fillRect(x, y, (i % 3) + 1, 1);
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
  for (let i = 0; i < 360; i++) {
    const x = (i * 227 + 53) % w;
    const y = (i * 151 + 23) % h;
    ctx.fillRect(x, y, 2, 1);
  }

  // 外枠の黒二重罫線
  ctx.strokeStyle = '#141414';
  ctx.lineWidth = 5;
  ctx.strokeRect(14, 14, w - 28, h - 28);
  ctx.lineWidth = 1.4;
  ctx.strokeRect(22, 22, w - 44, h - 44);
}

/**
 * 縦書き太字見出し帯（スポーツ新聞の象徴：赤地白抜き or 黒地黄文字）
 */
function drawVerticalHeadlineStrip(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  stripW: number,
  stripH: number,
  text: string,
  style: 'red_white' | 'black_yellow',
) {
  ctx.save();
  ctx.fillStyle = style === 'red_white' ? '#c81414' : '#111111';
  ctx.fillRect(x, y, stripW, stripH);
  ctx.strokeStyle = style === 'red_white' ? '#ffffff' : '#facc15';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 4, y + 4, stripW - 8, stripH - 8);

  const chars = Array.from(text);
  const availH = stripH - 24;
  const stepY = Math.min(40, Math.floor(availH / Math.max(1, chars.length)));
  const fontSize = Math.min(32, Math.max(15, stepY - 4));

  ctx.fillStyle = style === 'red_white' ? '#ffffff' : '#facc15';
  ctx.font = `900 ${fontSize}px "Noto Sans JP", "BIZ UDPGothic", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const startY = y + 12 + (availH - stepY * chars.length) / 2 + stepY / 2;
  chars.forEach((ch, idx) => {
    const displayCh = ch === 'ー' || ch === '-' ? '｜' : ch;
    ctx.fillText(displayCh, x + stripW / 2, startY + idx * stepY);
  });
  ctx.restore();
}

/**
 * 2段組みスポーツ新聞記事テキスト（折り返し自動レイアウト）
 */
function drawTwoColumnArticle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  totalW: number,
  col1Lines: string[],
  col2Lines: string[],
) {
  const gap = 18;
  const colW = (totalW - gap) / 2;

  ctx.save();
  ctx.fillStyle = '#18181b';
  ctx.font = 'bold 12.5px "Noto Sans JP", "BIZ UDPGothic", sans-serif';
  ctx.textAlign = 'left';

  col1Lines.forEach((line, idx) => {
    ctx.fillText(line, x, y + idx * 20, colW);
  });

  // 段間縦罫線
  ctx.strokeStyle = '#9ca3af';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + colW + gap / 2, y - 12);
  ctx.lineTo(x + colW + gap / 2, y + Math.max(col1Lines.length, col2Lines.length) * 20 - 8);
  ctx.stroke();

  col2Lines.forEach((line, idx) => {
    ctx.fillText(line, x + colW + gap, y + idx * 20, colW);
  });
  ctx.restore();
}

/**
 * スポーツ新聞マストヘッド（赤白反転「号外」判子＋黒題字）
 */
function drawNewspaperMasthead(
  ctx: CanvasRenderingContext2D,
  w: number,
  state: GameState,
  sectionLabel: string,
) {
  const pref = getPrefectureById(state.prefectureId);
  const milestone = getCurrentMilestone(state.accreditation.total);

  // 上部黒帯
  ctx.fillStyle = '#111111';
  ctx.fillRect(30, 30, w - 60, 64);

  // 赤白反転「号外」判子
  ctx.fillStyle = '#c81414';
  ctx.fillRect(36, 36, 126, 52);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.strokeRect(40, 40, 118, 44);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 34px "Noto Sans JP", "BIZ UDPGothic", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('号 外', 99, 75);

  // 題字
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 30px "Noto Sans JP", "BIZ UDPGothic", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('日刊ターフスポーツ', 180, 72);

  // セクション白帯
  ctx.fillStyle = '#facc15';
  ctx.fillRect(475, 44, 176, 34);
  ctx.fillStyle = '#111111';
  ctx.font = '900 16px "Noto Sans JP", "BIZ UDPGothic", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(sectionLabel, 563, 67);

  // 発行情報
  ctx.textAlign = 'right';
  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 13px "JetBrains Mono", monospace';
  ctx.fillText(`${state.year}年目 ${state.month}月 第${state.week}週 特別号外`, w - 42, 56);
  ctx.fillStyle = '#e5e7eb';
  ctx.font = 'bold 12.5px "Noto Sans JP", "BIZ UDPGothic", sans-serif';
  ctx.fillText(`${pref.name}・${state.trackName}（JRA認定${state.accreditation.total}pt / ${milestone.badge}）`, w - 42, 79);
}

/**
 * 32-bitジオラマの指定地点トリミングに「新聞写真風モノクロ/セピア網点＋天候フィルター」加工を描画
 */
function drawHalftoneNewspaperPhoto(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  pw: number,
  ph: number,
  state: GameState,
  cropFocus: 'finish' | 'stand' | 'paddock' = 'finish',
) {
  const img = ensureDioramaImage();
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, pw, ph);
  ctx.clip();

  if (img && img.complete && img.naturalWidth > 0) {
    const cropMap = {
      finish: { sx: 0.20, sy: 0.24, sw: 0.60, sh: 0.50 },
      stand: { sx: 0.16, sy: 0.08, sw: 0.68, sh: 0.48 },
      paddock: { sx: 0.02, sy: 0.12, sw: 0.56, sh: 0.52 },
    }[cropFocus];
    const sx = Math.round(img.naturalWidth * cropMap.sx);
    const sy = Math.round(img.naturalHeight * cropMap.sy);
    const sw = Math.round(img.naturalWidth * cropMap.sw);
    const sh = Math.round(img.naturalHeight * cropMap.sh);

    const filterStr =
      state.weather === 'rain'
        ? 'grayscale(95%) contrast(135%) brightness(88%)'
        : 'grayscale(85%) sepia(26%) contrast(126%) brightness(96%)';
    ctx.filter = filterStr;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, sw, sh, x, y, pw, ph);
    ctx.filter = 'none';
  } else {
    ctx.fillStyle = '#2b2b2b';
    ctx.fillRect(x, y, pw, ph);
  }

  // 新聞写真の網点（ハーフトーン）
  ctx.fillStyle = 'rgba(15, 15, 15, 0.18)';
  for (let gy = y; gy < y + ph; gy += 5) {
    for (let gx = x + (gy % 10 === 0 ? 0 : 2); gx < x + pw; gx += 5) {
      ctx.fillRect(gx, gy, 1.5, 1.5);
    }
  }

  // 雨天フィルター（斜め雨筋）
  if (state.weather === 'rain') {
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 42; i++) {
      const rx = x + ((i * 53) % pw);
      const ry = y + ((i * 37) % ph);
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 8, ry + 26);
      ctx.stroke();
    }
  }

  // 四隅ビネット
  const vig = ctx.createRadialGradient(x + pw / 2, y + ph / 2, pw * 0.25, x + pw / 2, y + ph / 2, pw * 0.65);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(x, y, pw, ph);
  ctx.restore();

  ctx.strokeStyle = '#141414';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(x, y, pw, ph);
}

/**
 * ニュース状況に応じた4パターンの主役ビジュアル枠描画（ジオラマ使い回し解消）
 */
function drawDynamicHeroPhotoPanel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  pw: number,
  ph: number,
  state: GameState,
  latest: GameState['history'][number] | null,
  secondName: string,
) {
  // パターン1：写真判定・ハナ〜クビ差接戦 → JRAスリットカメラ風モノクロ高コントラスト＋赤ゴール線
  if (latest && latest.isPhotoFinish) {
    ctx.save();
    ctx.fillStyle = '#0f1115';
    ctx.fillRect(x, y, pw, ph);

    // スリットカメラ走査線テクスチャ
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    for (let sx = x; sx < x + pw; sx += 4) {
      ctx.fillRect(sx, y, 1, ph);
    }

    // 1着・2着のタイムスリット対比バー
    const wireX = x + pw * 0.66;
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(x + 24, y + 48, pw - 48, 56);
    ctx.fillStyle = WAKU_COLORS[latest.winnerWaku] ?? '#ffffff';
    ctx.fillRect(x + 24, y + 48, 16, 56);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 22px "Noto Sans JP", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`1着 ${latest.winnerName}`, x + 52, y + 83, wireX - x - 64);

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(x + 24, y + 118, pw - 48, 52);
    ctx.fillStyle = WAKU_COLORS[latest.secondWaku ?? 2] ?? '#94a3b8';
    ctx.fillRect(x + 24, y + 118, 16, 52);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 19px "Noto Sans JP", sans-serif';
    ctx.fillText(`2着 ${secondName}`, x + 52, y + 151, wireX - x - 86);

    // 赤の決勝スリットライン
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(wireX, y + 12);
    ctx.lineTo(wireX, y + ph - 12);
    ctx.stroke();

    // 上部スリットカメラ計測ラベル
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(x + 14, y + 12, 236, 26);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 13px "JetBrains Mono", monospace';
    ctx.fillText(`SLIT PHOTO FINISH // ${latest.margin12Label ?? 'ハナ'}差`, x + 22, y + 30);

    ctx.fillStyle = '#fef08a';
    ctx.font = '900 18px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`TIME ${formatFinishClock(latest.winTimeSec)}`, x + pw - 18, y + 30);
    ctx.restore();

    ctx.strokeStyle = '#141414';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(x, y, pw, ph);
    return;
  }

  // パターン2：5番人気以下の大波乱 → 黄色×黒の緊急速報帯＋「大波乱！単勝◯◯倍」特大スタンプ
  if (latest && latest.winnerPop >= 5) {
    ctx.save();
    ctx.fillStyle = '#111111';
    ctx.fillRect(x, y, pw, ph);

    // 上下の黄色×黒 緊急速報警戒ストライプ
    ctx.fillStyle = '#facc15';
    ctx.fillRect(x, y, pw, 22);
    ctx.fillRect(x, y + ph - 22, pw, 22);
    ctx.fillStyle = '#111111';
    for (let sx = x - 20; sx < x + pw + 20; sx += 28) {
      ctx.beginPath();
      ctx.moveTo(sx, y);
      ctx.lineTo(sx + 14, y);
      ctx.lineTo(sx + 4, y + 22);
      ctx.lineTo(sx - 10, y + 22);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(sx, y + ph - 22);
      ctx.lineTo(sx + 14, y + ph - 22);
      ctx.lineTo(sx + 4, y + ph);
      ctx.lineTo(sx - 10, y + ph);
      ctx.fill();
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = '#facc15';
    ctx.font = '900 22px "Noto Sans JP", sans-serif';
    ctx.fillText(`⚡ 緊急速報！ ${latest.winnerPop}番人気の伏兵が激走！`, x + pw / 2, y + 66);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 38px "Noto Sans JP", sans-serif';
    ctx.fillText(latest.winnerName, x + pw / 2, y + 124, pw - 40);

    // 特大赤スタンプ
    ctx.save();
    ctx.translate(x + pw / 2, y + 182);
    ctx.rotate(-0.05);
    ctx.fillStyle = '#cc1414';
    ctx.fillRect(-175, -24, 350, 48);
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 3;
    ctx.strokeRect(-171, -20, 342, 40);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 24px "JetBrains Mono", "Noto Sans JP", sans-serif';
    ctx.fillText(`大波乱！ 単勝 ${latest.winnerOdds.toFixed(1)}倍`, 0, 9);
    ctx.restore();
    ctx.restore();

    ctx.strokeStyle = '#141414';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(x, y, pw, ph);
    return;
  }

  // パターン3：重賞制覇 → 勝負服カラー＋ウィナーズサークル栄誉フレーム＋重賞グレード大エンブレム＋紙吹雪
  if (latest && latest.grade !== 'COND' && latest.grade !== 'OP') {
    const silkCol = WAKU_COLORS[latest.winnerWaku] ?? '#ffffff';
    const bgCol =
      latest.grade === 'INTL_G1'
        ? '#450a0a'
        : latest.grade === 'G1'
          ? '#0f172a'
          : latest.grade === 'G2'
            ? '#5c1111'
            : '#052e16';
    ctx.save();
    ctx.fillStyle = bgCol;
    ctx.fillRect(x, y, pw, ph);

    // 勝負服カラー縦帯
    ctx.fillStyle = silkCol;
    ctx.fillRect(x + 14, y + 14, 24, ph - 28);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 14, y + 14, 24, ph - 28);

    // 金の栄誉内枠
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 48, y + 14, pw - 62, ph - 28);

    // 紙吹雪アクセント
    const cCols = ['#facc15', '#ffffff', '#f87171', '#4ade80'];
    for (let i = 0; i < 20; i++) {
      ctx.fillStyle = cCols[i % cCols.length];
      ctx.fillRect(x + 64 + ((i * 73) % (pw - 90)), y + 22 + ((i * 31) % 70), 8, 4);
    }

    // 重賞グレード大エンブレム
    ctx.fillStyle = '#facc15';
    ctx.fillRect(x + 68, y + 36, 118, 44);
    ctx.fillStyle = '#111111';
    ctx.font = '900 24px "JetBrains Mono", "Noto Sans JP", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(latest.gradeLabel, x + 127, y + 66);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 14px "JetBrains Mono", monospace';
    ctx.fillText("WINNER'S CIRCLE // GRADED CHAMPION", x + 200, y + 54);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 14px "Noto Sans JP", sans-serif';
    ctx.fillText(`${latest.raceName}（${latest.surface === 'dirt' ? 'ダート' : '芝'}${latest.distance}m）`, x + 200, y + 76, pw - 220);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 38px "Noto Sans JP", sans-serif';
    ctx.fillText(latest.winnerName, x + 68, y + 148, pw - 96);

    ctx.fillStyle = '#fef08a';
    ctx.font = '900 18px "JetBrains Mono", monospace';
    ctx.fillText(
      `WINNING TIME ${formatFinishClock(latest.winTimeSec)}  ／  着差 ${latest.margin12Label ?? '快勝'}  ／  単勝 ${latest.winnerOdds.toFixed(1)}倍`,
      x + 68,
      y + 198,
      pw - 96,
    );
    ctx.restore();

    ctx.strokeStyle = '#141414';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(x, y, pw, ph);
    return;
  }

  // パターン4：通常戦／芝荒れ・赤字ニュース → ジオラマ該当エリア別トリミング＋天候フィルター
  const cropFocus: 'finish' | 'stand' | 'paddock' =
    state.turf.wear >= 65 ? 'finish' : latest && latest.operatingProfit < 0 ? 'stand' : 'paddock';
  drawHalftoneNewspaperPhoto(ctx, x, y, pw, ph, state, cropFocus);
}

/**
 * 1. 最新レース号外（新聞写真風ハーフトーン＋太字縦書き見出し＋1〜3着結果表＋2段組み記事）
 */
function renderLatestRaceEdition(ctx: CanvasRenderingContext2D, w: number, _h: number, state: GameState) {
  const pref = getPrefectureById(state.prefectureId);
  const latest = state.history[0] ?? null;
  const program = getActiveMeetingProgram(state);
  const drama = detectRaceDrama(state, program);

  drawNewspaperMasthead(ctx, w, state, 'レース特報版');

  // 右端：太字縦書き見出し帯（馬名途中で切れないよう文字数に応じて自動縮小）
  const vertText = latest
    ? drama.newspaperHeadlinePrefix
      ? `${drama.newspaperHeadlinePrefix}${latest.winnerName}`
      : latest.winnerPop >= 5
        ? `大波乱${latest.winnerName}`
        : `${latest.winnerName}が制覇`
    : `${state.trackName}開幕`;
  drawVerticalHeadlineStrip(ctx, w - 104, 104, 68, 468, vertText, 'red_white');

  const contentW = w - 154; // 1046px

  // 横大見出し（黒太字＋黄色/赤サブ帯）
  ctx.fillStyle = '#111111';
  ctx.font = '900 38px "Noto Sans JP", "BIZ UDPGothic", sans-serif';
  ctx.textAlign = 'left';
  const mainHeadline = latest
    ? `${latest.gradeLabel}${latest.raceName} ${latest.winnerName}が制覇！`
    : `第11の競馬場「${state.trackName}」ついに歴史的開幕！`;
  ctx.fillText(mainHeadline, 34, 144, contentW);

  // 黒地黄文字サブ見出し帯
  ctx.fillStyle = '#111111';
  ctx.fillRect(34, 156, contentW, 28);
  ctx.fillStyle = '#facc15';
  ctx.font = '900 15px "Noto Sans JP", "BIZ UDPGothic", sans-serif';
  ctx.fillText(
    latest
      ? `■ ${latest.surface === 'dirt' ? 'ダート' : '芝'}${latest.distance}m（${latest.going}） 勝ち時計 ${formatFinishClock(latest.winTimeSec)} ／ 単勝 ${latest.winnerOdds.toFixed(1)}倍（${latest.winnerPop}人気） ／ 来場 ${latest.attendance.toLocaleString()}人`
      : `■ ${state.course.direction === 'right' ? '右回り' : '左回り'}・直線${state.course.straightLength}m ／ ${pref.name}の新名所・初回メイン発走迫る`,
    44,
    176,
    contentW - 20,
  );

  // 1〜3着の重複を完全排除して正確な着順と着差を構築
  const sortedField = [...state.currentField].sort((a, b) => a.popularity - b.popularity);
  const nonWinners = sortedField.filter((f) => f.name !== latest?.winnerName);
  const secHorseName = latest?.secondName ?? nonWinners[0]?.name ?? '対抗馬';
  const secHorseWaku = latest?.secondWaku ?? nonWinners[0]?.waku ?? ((latest?.winnerWaku ?? 1) % 8) + 1;
  const nonTop2 = nonWinners.filter((f) => f.name !== secHorseName);
  const trdHorseName = latest?.thirdName ?? nonTop2[0]?.name ?? '単穴馬';
  const trdHorseWaku = latest?.thirdWaku ?? nonTop2[0]?.waku ?? ((secHorseWaku) % 8) + 1;

  // 左：状況別4パターン主役ビジュアル枠 (560x248)
  const px = 34;
  const py = 196;
  const pw = 560;
  const ph = 248;
  drawDynamicHeroPhotoPanel(ctx, px, py, pw, ph, state, latest, secHorseName);

  // 通常戦ジオラマ写真パターンのみ、下部に勝ち馬ゼッケン・時計帯を重ねる
  const isNormalPhoto = !latest || (!latest.isPhotoFinish && latest.winnerPop < 5 && (latest.grade === 'COND' || latest.grade === 'OP'));
  if (isNormalPhoto) {
    const waku = latest?.winnerWaku ?? 1;
    const silkCol = WAKU_COLORS[waku] ?? '#ffffff';
    ctx.fillStyle = 'rgba(17, 17, 17, 0.9)';
    ctx.fillRect(px + 10, py + ph - 66, pw - 20, 56);
    ctx.fillStyle = silkCol;
    ctx.fillRect(px + 16, py + ph - 60, 12, 44);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(px + 34, py + ph - 58, 38, 40);
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 34, py + ph - 58, 38, 40);
    ctx.fillStyle = '#111111';
    ctx.font = '900 22px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(String(waku), px + 53, py + ph - 30);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 22px "Noto Sans JP", sans-serif';
    ctx.fillText(latest ? latest.winnerName : state.trackName, px + 84, py + ph - 38, 280);
    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 12px "JetBrains Mono", monospace';
    ctx.fillText(
      latest
        ? `TIME ${formatFinishClock(latest.winTimeSec)} / ${latest.isRecord ? '★COURSE RECORD!' : `WIN ${latest.winnerOdds.toFixed(1)}x`}`
        : `STRAIGHT ${state.course.straightLength}m / TURF WEAR ${state.turf.wear}%`,
      px + 84,
      py + ph - 18,
    );
  }

  // 右：新聞風 1〜3着結果表＆開催データ（1着・2着・3着すべて別馬保証）
  const rx = 610;
  const rw = contentW - 576;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(rx, py, rw, ph);
  ctx.strokeStyle = '#141414';
  ctx.lineWidth = 2;
  ctx.strokeRect(rx, py, rw, ph);

  ctx.fillStyle = '#141414';
  ctx.fillRect(rx, py, rw, 30);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 14px "Noto Sans JP", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('【公式成績・払戻・開催メモ】', rx + 10, py + 20);

  const top3Rows = latest
    ? [
        { rank: '1着', waku: latest.winnerWaku, name: latest.winnerName, note: formatFinishClock(latest.winTimeSec) },
        { rank: '2着', waku: secHorseWaku, name: secHorseName, note: latest.margin12Label ? `${latest.margin12Label}差` : '接戦' },
        { rank: '3着', waku: trdHorseWaku, name: trdHorseName, note: '3着入線' },
      ]
    : sortedField.slice(0, 3).map((f, idx) => ({
        rank: `${idx + 1}人気`,
        waku: f.waku,
        name: f.name,
        note: `${f.winOdds.toFixed(1)}倍`,
      }));

  let ty = py + 56;
  top3Rows.forEach((row) => {
    ctx.fillStyle = row.rank === '1着' ? '#c81414' : '#111111';
    ctx.font = '900 15px "JetBrains Mono", "Noto Sans JP", sans-serif';
    ctx.fillText(row.rank, rx + 12, ty);

    const wc = WAKU_COLORS[row.waku] ?? '#ffffff';
    ctx.fillStyle = wc;
    ctx.fillRect(rx + 60, ty - 14, 20, 18);
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 1;
    ctx.strokeRect(rx + 60, ty - 14, 20, 18);
    ctx.fillStyle = row.waku === 1 || row.waku === 5 ? '#111111' : '#ffffff';
    ctx.font = '900 12px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(String(row.waku), rx + 70, ty - 1);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#111111';
    ctx.font = '900 15px "Noto Sans JP", sans-serif';
    ctx.fillText(row.name, rx + 90, ty, rw - 175);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#334155';
    ctx.font = 'bold 13px "JetBrains Mono", monospace';
    ctx.fillText(row.note, rx + rw - 12, ty);
    ctx.textAlign = 'left';

    ctx.strokeStyle = '#d6d3d1';
    ctx.beginPath();
    ctx.moveTo(rx + 10, ty + 9);
    ctx.lineTo(rx + rw - 10, ty + 9);
    ctx.stroke();
    ty += 34;
  });

  // 開催収支サマリ
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(rx + 10, ty + 4, rw - 20, 74);
  ctx.strokeStyle = '#94a3b8';
  ctx.strokeRect(rx + 10, ty + 4, rw - 20, 74);
  ctx.fillStyle = '#111111';
  ctx.font = 'bold 12px "JetBrains Mono", "Noto Sans JP", sans-serif';
  ctx.fillText(`馬場: ${state.turf.going}（傷み${state.turf.wear}% / CV${state.turf.cushionValue}）`, rx + 18, ty + 25, rw - 36);
  ctx.fillText(`営業損益: ${latest ? `${latest.operatingProfit >= 0 ? '+' : ''}${formatManYen(latest.operatingProfit)}` : '開催前'}`, rx + 18, ty + 46, rw - 36);
  ctx.fillText(`名物グルメ: ${pref.gourmetName}`, rx + 18, ty + 67, rw - 36);

  // 下部：2段組み新聞記事風リード文
  ctx.strokeStyle = '#141414';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(34, 456);
  ctx.lineTo(34 + contentW, 456);
  ctx.stroke();

  const col1 = latest
    ? [
        `【${pref.name}発】${state.trackName}で行われた「${latest.gradeLabel} ${latest.raceName}」は、`,
        `${latest.winnerPop}番人気の${latest.winnerName}が残り200mの激戦を制し、`,
        `勝ち時計${formatFinishClock(latest.winTimeSec)}（${latest.going}）で栄冠を手にした。`,
        `スタンドを埋めた${latest.attendance.toLocaleString()}人の大歓声がコースに響き渡った。`,
      ]
    : [
        `【${pref.name}発】日本の競馬界に誕生した「第11の競馬場」${state.trackName}。`,
        `${state.course.direction === 'right' ? '右回り' : '左回り'}・直線${state.course.straightLength}mの舞台がいよいよ幕を開ける。`,
        `芝状態は${state.turf.going}（クッション値${state.turf.cushionValue}）と絶好のコンディション。`,
        `地元ファンの熱い視線を受け、歴史的な初開催へ準備は万全だ。`,
      ];
  const col2 = [
    `場内ではご当地グルメ「${pref.gourmetName}」を求める来場客で長蛇の列。`,
    `現在の芝傷みは${state.turf.wear}%（${state.turf.railCourse}コース使用）で、`,
    state.turf.wear >= 65
      ? `内ラチ沿いの荒れが顕著となり、次開催へ向けた馬場保全が急務となる。`
      : `緑のターフが美しい状態を保ち、関係者からも高い評価を集めている。`,
    `JRA認定スコアは${state.accreditation.total}ptへ推移。次なる大舞台へ期待が高まる。`,
  ];
  drawTwoColumnArticle(ctx, 34, 480, contentW, col1, col2);
}

/**
 * 2. レコード・殿堂馬号外（深緑×金の重厚な公式顕彰ボード風タイポグラフィ）
 */
function renderRecordHofEdition(ctx: CanvasRenderingContext2D, w: number, _h: number, state: GameState) {
  const hofs = Object.values(state.hallOfFame).sort((a, b) => b.g1Wins - a.g1Wins || b.gradedWins - a.gradedWins);
  const records = Object.values(state.courseRecords).sort(
    (a, b) => (b.year * 12 + b.month) - (a.year * 12 + a.month) || a.distance - b.distance,
  );
  const latest = state.history[0] ?? null;
  const topHof = hofs[0] ?? null;

  // 直近レースがレコード更新だった場合は必ず今回の確定1着馬＆実タイムを最優先表示（別馬・別距離の矛盾を完全防止）
  const latestRecKey = latest ? `${latest.surface}_${latest.distance}` : null;
  const topRec =
    latest?.isRecord && latestRecKey && state.courseRecords[latestRecKey]
      ? state.courseRecords[latestRecKey]
      : records[0] ?? null;
  const isLatestRecordHero = Boolean(latest?.isRecord && topRec && topRec.holderName === latest.winnerName);

  drawNewspaperMasthead(ctx, w, state, '殿堂・記録特集');
  drawVerticalHeadlineStrip(
    ctx,
    w - 104,
    104,
    68,
    468,
    isLatestRecordHero && latest
      ? `新記録${latest.winnerName}`
      : topHof
        ? `殿堂顕彰${topHof.name}`
        : latest
          ? `記録特報${latest.winnerName}`
          : '公式記録特報',
    'black_yellow',
  );

  const contentW = w - 154;

  // 左：深緑×金の重厚な公式顕彰タイポグラフィボード
  const bx = 34;
  const by = 108;
  const bw = 510;
  const bh = 462;

  ctx.fillStyle = '#0a2215';
  ctx.fillRect(bx, by, bw, bh);
  ctx.strokeStyle = '#c49d40';
  ctx.lineWidth = 4;
  ctx.strokeRect(bx + 8, by + 8, bw - 16, bh - 16);
  ctx.lineWidth = 1;
  ctx.strokeRect(bx + 16, by + 16, bw - 32, bh - 32);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#fde68a';
  ctx.font = '900 13px "JetBrains Mono", monospace';
  ctx.fillText(
    isLatestRecordHero ? 'OFFICIAL NEW COURSE RECORD PLAQUE' : 'OFFICIAL HALL OF FAME & TRACK RECORD PLAQUE',
    bx + bw / 2,
    by + 48,
  );

  ctx.strokeStyle = '#c49d40';
  ctx.beginPath();
  ctx.moveTo(bx + 44, by + 62);
  ctx.lineTo(bx + bw - 44, by + 62);
  ctx.stroke();

  // 特大タイポグラフィ：最新更新レコードタイム（または最新レコード）
  ctx.fillStyle = '#facc15';
  ctx.font = '900 66px "JetBrains Mono", monospace';
  ctx.fillText(
    isLatestRecordHero && latest
      ? formatFinishClock(latest.winTimeSec)
      : topRec
        ? formatFinishClock(topRec.timeSec)
        : `${state.accreditation.total}pt`,
    bx + bw / 2,
    by + 150,
  );

  ctx.fillStyle = '#a7f3d0';
  ctx.font = 'bold 14px "Noto Sans JP", sans-serif';
  ctx.fillText(
    topRec
      ? `${topRec.surface === 'dirt' ? 'ダート' : '芝'} ${topRec.distance}m 公式コースレコード（${topRec.year}年${topRec.month}月樹立）`
      : `${state.trackName} 公式格付け認定ポイント`,
    bx + bw / 2,
    by + 184,
  );

  // 主役馬名（レコード更新時は必ず今回の勝ち馬名）
  const heroHorseName = isLatestRecordHero && latest
    ? latest.winnerName
    : topHof
      ? topHof.name
      : topRec
        ? topRec.holderName
        : latest?.winnerName ?? '初代レジェンド誕生待ち';

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 36px "Noto Sans JP", "BIZ UDPGothic", sans-serif';
  ctx.fillText(heroHorseName, bx + bw / 2, by + 264, bw - 60);

  // 称号リボン帯
  ctx.fillStyle = '#991b1b';
  ctx.fillRect(bx + 46, by + 286, bw - 92, 38);
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(bx + 46, by + 286, bw - 92, 38);
  ctx.fillStyle = '#fef08a';
  ctx.font = '900 16px "Noto Sans JP", sans-serif';
  ctx.fillText(
    isLatestRecordHero && latest
      ? `★ ${latest.gradeLabel} ${latest.raceName} 新レコード樹立！`
      : topHof
        ? `顕彰称号「${topHof.title}」`
        : 'GI制覇・レコード更新で公式刻印',
    bx + bw / 2,
    by + 311,
    bw - 104,
  );

  ctx.fillStyle = '#e5e7eb';
  ctx.font = 'bold 13.5px "JetBrains Mono", "Noto Sans JP", sans-serif';
  ctx.fillText(
    isLatestRecordHero && latest
      ? `単勝 ${latest.winnerOdds.toFixed(1)}倍（${latest.winnerPop}人気） ／ 馬場:${latest.going} ／ 来場 ${latest.attendance.toLocaleString()}人`
      : topHof
        ? `通算 GI ${topHof.g1Wins}勝 ／ 重賞 ${topHof.gradedWins}勝 ／ 代表勝鞍：${topHof.majorRaceWon}`
        : `現在の殿堂馬：${hofs.length}頭 ／ コースレコード：${records.length}件`,
    bx + bw / 2,
    by + 368,
    bw - 52,
  );
  ctx.fillStyle = '#9ca3af';
  ctx.font = '12px "Noto Sans JP", sans-serif';
  ctx.fillText(`${state.trackName} 競馬史料室・公式認定記録`, bx + bw / 2, by + 428);

  // 右：新聞紙面密度100%の特集エリア（記録が少ない時期は優勝馬大型見出し帯＋1〜3着表＋2段新聞記事＋馬場データ）
  const rx = 562;
  const rw = contentW - 528;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(rx, by, rw, bh);
  ctx.strokeStyle = '#141414';
  ctx.lineWidth = 2;
  ctx.strokeRect(rx, by, rw, bh);

  const sparseMode = hofs.length === 0 || records.length < 4;

  if (sparseMode && latest) {
    // 1. 優勝馬の勝負服カラー大型見出し帯
    const silkCol = WAKU_COLORS[latest.winnerWaku] ?? '#14532d';
    ctx.fillStyle = '#111111';
    ctx.fillRect(rx, by, rw, 74);
    ctx.fillStyle = silkCol;
    ctx.fillRect(rx + 8, by + 8, 12, 58);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#facc15';
    ctx.font = '900 11.5px "JetBrains Mono", "Noto Sans JP", sans-serif';
    ctx.fillText(
      `■ ${latest.year}年${latest.month}月${latest.week}週 ${latest.gradeLabel} ${latest.raceName} 特報`,
      rx + 28,
      by + 25,
      rw - 38,
    );
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 26px "Noto Sans JP", sans-serif';
    ctx.fillText(`${latest.winnerName} 圧巻の時計！`, rx + 28, by + 58, rw - 38);

    // 2. 1〜3着新聞風成績表
    let cy = by + 98;
    ctx.fillStyle = '#b91c1c';
    ctx.font = '900 13px "Noto Sans JP", sans-serif';
    ctx.fillText('【確定 1〜3着成績】', rx + 14, cy);
    cy += 22;

    const top3Rows = [
      { pos: '1着', waku: latest.winnerWaku, name: latest.winnerName, note: formatFinishClock(latest.winTimeSec), col: '#b91c1c' },
      { pos: '2着', waku: latest.secondWaku ?? 2, name: latest.secondName ?? '2着馬', note: latest.margin12Label ?? '1馬身', col: '#1e293b' },
      { pos: '3着', waku: latest.thirdWaku ?? 3, name: latest.thirdName ?? '3着馬', note: '好追走', col: '#475569' },
    ];
    top3Rows.forEach((row) => {
      const wc = WAKU_COLORS[row.waku] ?? '#ffffff';
      ctx.fillStyle = '#f8f5ed';
      ctx.fillRect(rx + 12, cy - 14, rw - 24, 24);
      ctx.strokeStyle = '#d6d0c0';
      ctx.lineWidth = 1;
      ctx.strokeRect(rx + 12, cy - 14, rw - 24, 24);

      ctx.fillStyle = row.col;
      ctx.font = '900 13px "Noto Sans JP", sans-serif';
      ctx.fillText(row.pos, rx + 18, cy + 2);

      ctx.fillStyle = wc;
      ctx.fillRect(rx + 50, cy - 11, 18, 18);
      ctx.strokeStyle = '#111';
      ctx.strokeRect(rx + 50, cy - 11, 18, 18);
      ctx.fillStyle = row.waku === 1 || row.waku === 5 ? '#111' : '#fff';
      ctx.font = '900 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(String(row.waku), rx + 59, cy + 2);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#111111';
      ctx.font = '900 13.5px "Noto Sans JP", sans-serif';
      ctx.fillText(row.name, rx + 76, cy + 2, rw - 175);

      ctx.textAlign = 'right';
      ctx.fillStyle = row.col;
      ctx.font = '900 12.5px "JetBrains Mono", "Noto Sans JP", sans-serif';
      ctx.fillText(row.note, rx + rw - 18, cy + 2);
      ctx.textAlign = 'left';
      cy += 28;
    });

    // 3. レース展開の2段新聞記事
    cy += 8;
    ctx.strokeStyle = '#141414';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(rx + 12, cy - 8);
    ctx.lineTo(rx + rw - 12, cy - 8);
    ctx.stroke();

    const colW = (rw - 36) / 2;
    const leftLines = [
      `【展開詳報】${latest.surface === 'dirt' ? 'ダート' : '芝'}${latest.distance}mの高速決着。`,
      `${latest.winnerName}は直線で力強く抜け出し、`,
      `${formatFinishClock(latest.winTimeSec)}の好時計で押し切った。`,
      `単勝${latest.winnerOdds.toFixed(1)}倍の支持に応える堂々の勝利。`,
    ];
    const rightLines = [
      `スタンドには${latest.attendance.toLocaleString()}人が詰めかけ、`,
      `ゴール前は大歓声に包まれた。`,
      `現在の公式レコード登録は全${records.length}距離。`,
      `今後の重賞戦線へ向け期待が高まる。`,
    ];
    ctx.fillStyle = '#1c1917';
    ctx.font = '12px "Noto Sans JP", sans-serif';
    leftLines.forEach((ln, idx) => ctx.fillText(ln, rx + 14, cy + 12 + idx * 20, colW));
    rightLines.forEach((ln, idx) => ctx.fillText(ln, rx + 24 + colW, cy + 12 + idx * 20, colW));

    // 4. 下部：距離別レコード＆当日馬場データ帯
    const footY = by + bh - 122;
    ctx.fillStyle = '#f6f2e7';
    ctx.fillRect(rx + 12, footY, rw - 24, 110);
    ctx.strokeStyle = '#141414';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(rx + 12, footY, rw - 24, 110);

    ctx.fillStyle = '#14532d';
    ctx.fillRect(rx + 12, footY, rw - 24, 24);
    ctx.fillStyle = '#fef08a';
    ctx.font = '900 12px "Noto Sans JP", sans-serif';
    ctx.fillText(`■ 距離別公式レコード（${records.length}件） ＆ 当日馬場データ`, rx + 20, footY + 16);

    let ry = footY + 42;
    records.slice(0, 2).forEach((rec) => {
      ctx.fillStyle = '#111111';
      ctx.font = 'bold 12px "JetBrains Mono", "Noto Sans JP", sans-serif';
      ctx.fillText(`${rec.surface === 'dirt' ? 'ダ' : '芝'}${rec.distance}m  ${rec.holderName}`, rx + 20, ry, rw - 130);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#c81414';
      ctx.font = '900 13px "JetBrains Mono", monospace';
      ctx.fillText(formatFinishClock(rec.timeSec), rx + rw - 20, ry);
      ctx.textAlign = 'left';
      ry += 22;
    });

    ctx.fillStyle = '#14532d';
    ctx.font = 'bold 11.5px "JetBrains Mono", "Noto Sans JP", sans-serif';
    ctx.fillText(
      `馬場：${state.turf.going}・${state.turf.railCourse}コース ／ CV ${state.turf.cushionValue} ／ 傷み ${state.turf.wear}% ／ 直線${state.course.straightLength}m`,
      rx + 20,
      footY + 98,
      rw - 40,
    );
    return;
  }

  ctx.fillStyle = '#141414';
  ctx.fillRect(rx, by, rw, 32);
  ctx.fillStyle = '#facc15';
  ctx.font = '900 15px "Noto Sans JP", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('■ 殿堂馬ギャラリー ＆ 公式レコード台帳', rx + 12, by + 22);

  let y = by + 58;
  ctx.fillStyle = '#b91c1c';
  ctx.font = '900 14px "Noto Sans JP", sans-serif';
  ctx.fillText(`【歴代殿堂馬】（全${hofs.length}頭）`, rx + 14, y);
  y += 24;
  if (hofs.length === 0) {
    ctx.fillStyle = '#475569';
    ctx.font = '13px "Noto Sans JP", sans-serif';
    ctx.fillText('GI制覇または重賞複数勝利で自動殿堂入りします。', rx + 16, y, rw - 32);
    y += 28;
  } else {
    hofs.slice(0, 5).forEach((item) => {
      ctx.fillStyle = '#111111';
      ctx.font = '900 14px "Noto Sans JP", sans-serif';
      ctx.fillText(`★ ${item.name}（${item.title}）`, rx + 14, y, rw - 130);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#92400e';
      ctx.font = 'bold 12.5px "JetBrains Mono", monospace';
      ctx.fillText(`GI:${item.g1Wins} 重賞:${item.gradedWins}`, rx + rw - 14, y);
      ctx.textAlign = 'left';
      y += 26;
    });
  }

  y += 14;
  ctx.strokeStyle = '#141414';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(rx + 12, y - 8);
  ctx.lineTo(rx + rw - 12, y - 8);
  ctx.stroke();

  ctx.fillStyle = '#14532d';
  ctx.font = '900 14px "Noto Sans JP", sans-serif';
  ctx.fillText(`【距離別コースレコード】（全${records.length}件）`, rx + 14, y + 10);
  y += 34;

  if (records.length === 0) {
    ctx.fillStyle = '#475569';
    ctx.font = '13px "Noto Sans JP", sans-serif';
    ctx.fillText('レース開催後に距離別の公式記録が刻まれます。', rx + 16, y, rw - 32);
  } else {
    records.slice(0, 7).forEach((rec) => {
      ctx.fillStyle = '#111111';
      ctx.font = 'bold 13px "JetBrains Mono", "Noto Sans JP", sans-serif';
      ctx.fillText(`${rec.surface === 'dirt' ? 'ダ' : '芝'}${rec.distance}m  ${rec.holderName}`, rx + 14, y, rw - 120);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#c81414';
      ctx.font = '900 14.5px "JetBrains Mono", monospace';
      ctx.fillText(formatFinishClock(rec.timeSec), rx + rw - 14, y);
      ctx.textAlign = 'left';
      y += 25;
    });
  }
}

/**
 * 3. 年間決算・経営総括号外（白黒＋赤の経済・スポーツ紙特集面＋棒グラフ＋5軸評価）
 */
function renderAnnualReportEdition(ctx: CanvasRenderingContext2D, w: number, _h: number, state: GameState) {
  const fanRating = calculateFanFiveAxisRating(state);
  const annual = state.annualStats ?? { year: state.year, profitMan: 0, attendance: 0, meetings: 0, wearSum: 0 };
  const totalProfit = state.history.reduce((s, r) => s + r.operatingProfit, 0);
  const totalAttendance = state.history.reduce((s, r) => s + r.attendance, 0);

  drawNewspaperMasthead(ctx, w, state, '経済・決算特集');
  drawVerticalHeadlineStrip(
    ctx,
    w - 104,
    104,
    68,
    468,
    totalProfit >= 0 ? '黒字経営躍進' : '経営再建正念場',
    'black_yellow',
  );

  const contentW = w - 154;

  // 大見出し
  ctx.fillStyle = '#111111';
  ctx.font = '900 36px "Noto Sans JP", "BIZ UDPGothic", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(
    `${state.trackName} 経営決算特集！ 累計営業損益 ${totalProfit >= 0 ? '+' : ''}${formatManYen(totalProfit)}`,
    34,
    142,
    contentW,
  );

  // 特大KPI 3段（白黒＋赤の経済新聞スタイル）
  const kpiY = 156;
  const kpiW = (contentW - 24) / 3;
  const kpis = [
    { label: '累計来場者数（当年計）', big: `${totalAttendance.toLocaleString()}人`, sub: `今年度: ${annual.attendance.toLocaleString()}人` },
    { label: '累計営業純利益', big: `${totalProfit >= 0 ? '+' : ''}${formatManYen(totalProfit)}`, sub: `現在キャッシュ: ${formatManYen(state.cash)}`, isRed: totalProfit < 0 },
    { label: 'JRA認定格付けスコア', big: `${state.accreditation.total}pt`, sub: `開催消化: ${state.meetingCount}回 / 私財: ${formatManYen(state.wallet)}` },
  ];

  kpis.forEach((k, idx) => {
    const x = 34 + idx * (kpiW + 12);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x, kpiY, kpiW, 108);
    ctx.strokeStyle = '#141414';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, kpiY, kpiW, 108);
    ctx.fillStyle = idx === 1 ? '#c81414' : '#141414';
    ctx.fillRect(x, kpiY, kpiW, 26);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 13px "Noto Sans JP", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(k.label, x + 10, kpiY + 18);

    ctx.fillStyle = k.isRed ? '#c81414' : '#111111';
    ctx.font = '900 28px "JetBrains Mono", "Noto Sans JP", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(k.big, x + kpiW / 2, kpiY + 68, kpiW - 16);

    ctx.fillStyle = '#475569';
    ctx.font = 'bold 12px "JetBrains Mono", "Noto Sans JP", sans-serif';
    ctx.fillText(k.sub, x + kpiW / 2, kpiY + 95, kpiW - 16);
  });

  // 左下：シンプルな棒グラフ（直近開催の営業損益推移）
  const gx = 34;
  const gy = 278;
  const gw = 580;
  const gh = 292;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(gx, gy, gw, gh);
  ctx.strokeStyle = '#141414';
  ctx.lineWidth = 2;
  ctx.strokeRect(gx, gy, gw, gh);

  ctx.fillStyle = '#141414';
  ctx.fillRect(gx, gy, gw, 28);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 13.5px "Noto Sans JP", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('■ 直近開催 営業損益推移（黒＝黒字 / 赤＝赤字）', gx + 10, gy + 19);

  const bars = state.history.slice(0, 10).reverse();
  const baseLineY = gy + 178;
  ctx.strokeStyle = '#141414';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(gx + 24, baseLineY);
  ctx.lineTo(gx + gw - 20, baseLineY);
  ctx.stroke();

  if (bars.length === 0) {
    ctx.fillStyle = '#64748b';
    ctx.font = 'bold 13px "Noto Sans JP", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('レース開催後に収支棒グラフが描画されます', gx + gw / 2, gy + 140);
  } else {
    const maxAbs = Math.max(500, ...bars.map((b) => Math.abs(b.operatingProfit)));
    const slotW = (gw - 60) / bars.length;
    bars.forEach((b, idx) => {
      const bw = Math.min(36, slotW - 10);
      const bx = gx + 30 + idx * slotW + (slotW - bw) / 2;
      const barH = Math.max(4, Math.round((Math.abs(b.operatingProfit) / maxAbs) * 110));
      const isPos = b.operatingProfit >= 0;
      ctx.fillStyle = isPos ? '#18181b' : '#c81414';
      ctx.fillRect(bx, isPos ? baseLineY - barH : baseLineY, bw, barH);

      ctx.fillStyle = '#334155';
      ctx.font = 'bold 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${b.month}/${b.week}W`, bx + bw / 2, gy + gh - 14);
    });
  }

  // 右下：5軸ファン評価表＆経営総評（引き締まった白黒＋赤デザイン）
  const fx = 630;
  const fw = contentW - 596;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(fx, gy, fw, gh);
  ctx.strokeStyle = '#141414';
  ctx.lineWidth = 2;
  ctx.strokeRect(fx, gy, fw, gh);

  ctx.fillStyle = '#141414';
  ctx.fillRect(fx, gy, fw, 28);
  ctx.fillStyle = '#facc15';
  ctx.font = '900 13.5px "Noto Sans JP", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`■ ファン5軸通信簿（総合 ${fanRating.overall}点）`, fx + 10, gy + 19);

  const axes = [
    { label: 'コース・馬場品質', val: fanRating.courseDesign },
    { label: 'ご当地グルメ満足', val: fanRating.localGourmet },
    { label: '交通アクセス評価', val: fanRating.access },
    { label: 'ビジョン・観戦設備', val: fanRating.visionFacility },
    { label: 'スタンド熱気・格', val: fanRating.raceExcitement },
  ];

  let ay = gy + 56;
  axes.forEach((ax) => {
    ctx.fillStyle = '#111111';
    ctx.font = 'bold 12.5px "Noto Sans JP", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(ax.label, fx + 14, ay);

    ctx.textAlign = 'right';
    ctx.font = '900 13px "JetBrains Mono", monospace';
    ctx.fillStyle = ax.val >= 75 ? '#c81414' : '#111111';
    ctx.fillText(`${ax.val} / 100`, fx + fw - 14, ay);

    // シンプルな横バー
    ctx.fillStyle = '#e5e7eb';
    ctx.fillRect(fx + 14, ay + 6, fw - 28, 8);
    ctx.fillStyle = ax.val >= 75 ? '#c81414' : '#18181b';
    ctx.fillRect(fx + 14, ay + 6, Math.round(((fw - 28) * ax.val) / 100), 8);
    ay += 38;
  });

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(fx + 14, gy + gh - 46, fw - 28, 34);
  ctx.strokeStyle = '#9ca3af';
  ctx.strokeRect(fx + 14, gy + gh - 46, fw - 28, 34);
  ctx.fillStyle = '#111111';
  ctx.font = 'bold 11.5px "Noto Sans JP", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(
    `年間目標進捗：利益 ${formatManYen(annual.profitMan)} ／ 来場 ${annual.attendance.toLocaleString()}人`,
    fx + 22,
    gy + gh - 24,
    fw - 44,
  );
}

/**
 * 2. 大波乱V特報（黄×黒緊急速報・特大オッズスタンプ・波乱ドキュメント）
 */
function renderUpsetSpecialEdition(ctx: CanvasRenderingContext2D, w: number, _h: number, state: GameState) {
  const pref = getPrefectureById(state.prefectureId);
  const upsetRace =
    state.history.find((h) => h.winnerPop >= 4 || h.winnerOdds >= 10) ?? state.history[0] ?? null;

  drawNewspaperMasthead(ctx, w, state, '大波乱緊急特報');
  drawVerticalHeadlineStrip(
    ctx,
    w - 104,
    104,
    68,
    468,
    upsetRace ? `大波乱${upsetRace.winnerName}` : '波乱の激戦特報',
    'red_white',
  );

  const contentW = w - 154;
  ctx.fillStyle = '#111111';
  ctx.fillRect(34, 108, contentW, 56);
  ctx.fillStyle = '#facc15';
  ctx.font = '900 34px "Noto Sans JP", "BIZ UDPGothic", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(
    upsetRace
      ? `⚡ 場内騒然！${upsetRace.winnerPop}番人気${upsetRace.winnerName}が激走V！`
      : `⚡ ${state.trackName} 波乱必至のサバイバル戦線！`,
    48,
    148,
    contentW - 28,
  );

  // 中央特大・黄黒警戒パネル＋単勝スタンプ
  const bx = 34;
  const by = 178;
  const bw = contentW;
  const bh = 248;
  ctx.fillStyle = '#141414';
  ctx.fillRect(bx, by, bw, bh);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(bx, by, bw, 18);
  ctx.fillRect(bx, by + bh - 18, bw, 18);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#fef08a';
  ctx.font = '900 18px "JetBrains Mono", "Noto Sans JP", sans-serif';
  ctx.fillText(
    upsetRace ? `${upsetRace.gradeLabel} ${upsetRace.raceName}（${upsetRace.surface === 'dirt' ? 'ダート' : '芝'}${upsetRace.distance}m）` : state.trackName,
    bx + bw / 2,
    by + 54,
  );
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 54px "Noto Sans JP", sans-serif';
  ctx.fillText(upsetRace ? upsetRace.winnerName : '穴党歓喜の舞台', bx + bw / 2, by + 128, bw - 80);

  ctx.save();
  ctx.translate(bx + bw / 2, by + 186);
  ctx.rotate(-0.03);
  ctx.fillStyle = '#cc1414';
  ctx.fillRect(-240, -26, 480, 52);
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 3;
  ctx.strokeRect(-236, -22, 472, 44);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 28px "JetBrains Mono", "Noto Sans JP", sans-serif';
  ctx.fillText(
    upsetRace ? `単勝 ${upsetRace.winnerOdds.toFixed(1)}倍 ／ 勝ち時計 ${formatFinishClock(upsetRace.winTimeSec)}` : '万馬券続出のトリッキーコース',
    0,
    10,
  );
  ctx.restore();

  // 下部2段組み記事
  const c1 = upsetRace
    ? [
        `【${pref.name}発】スタンドからどよめきと歓声が交錯した。`,
        `${upsetRace.winnerPop}番人気の伏兵${upsetRace.winnerName}が直線で鮮やかに抜け出し、`,
        `単勝${upsetRace.winnerOdds.toFixed(1)}倍の大波乱を演出してみせた。`,
      ]
    : [
        `【${pref.name}発】展開ひとつで激変する${state.trackName}のコース形態。`,
        `馬場バイアスと脚質を読み切った穴党ファンが万馬券を狙う。`,
        `次の重賞でも伏兵の激走から目が離せない。`,
      ];
  const c2 = [
    `本日の芝傷みは${state.turf.wear}%・クッション値${state.turf.cushionValue}。`,
    `場内では名物「${pref.gourmetName}」を片手に万馬券的中を祝う声も。`,
    `予測不能な名勝負こそが競馬場経営の最大の醍醐味だ。`,
  ];
  drawTwoColumnArticle(ctx, 34, 456, contentW, c1, c2);
}

/**
 * 4. 累計来場者・歴史的節目号外（1万/5万/10万/50万人突破記念）
 */
function renderAttendanceMilestoneEdition(ctx: CanvasRenderingContext2D, w: number, _h: number, state: GameState) {
  const pref = getPrefectureById(state.prefectureId);
  const totalAtt = state.history.reduce((s, r) => s + r.attendance, 0);
  const milestoneLabel =
    totalAtt >= 500000
      ? '累計来場50万人突破！'
      : totalAtt >= 100000
        ? '累計来場10万人突破！'
        : totalAtt >= 50000
          ? '累計来場5万人突破！'
          : totalAtt >= 10000
            ? '累計来場1万人突破！'
            : `累計来場 ${totalAtt.toLocaleString()}人到達！`;

  drawNewspaperMasthead(ctx, w, state, '来場記念特報');
  drawVerticalHeadlineStrip(ctx, w - 104, 104, 68, 468, milestoneLabel, 'red_white');

  const contentW = w - 154;
  ctx.fillStyle = '#111111';
  ctx.font = '900 40px "Noto Sans JP", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`祝・${state.trackName} ${milestoneLabel}`, 34, 148, contentW);

  // 特大記念数字プレート
  const px = 34;
  const py = 166;
  const pw = contentW;
  const ph = 250;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(px, py, pw, ph);
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 3;
  ctx.strokeRect(px, py, pw, ph);
  ctx.fillStyle = '#123c27';
  ctx.fillRect(px, py, pw, 38);
  ctx.fillStyle = '#fde68a';
  ctx.font = '900 17px "JetBrains Mono", "Noto Sans JP", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`OFFICIAL ATTENDANCE MILESTONE // ${state.meetingCount} MEETINGS HELD`, px + pw / 2, py + 26);

  ctx.fillStyle = '#c81414';
  ctx.font = '900 78px "JetBrains Mono", "Noto Sans JP", sans-serif';
  ctx.fillText(`${totalAtt.toLocaleString()}人`, px + pw / 2, py + 146, pw - 40);

  ctx.fillStyle = '#111111';
  ctx.font = '900 20px "Noto Sans JP", sans-serif';
  ctx.fillText(
    `${pref.name}の新たなシンボルへ！名物「${pref.gourmetName}」も大好評`,
    px + pw / 2,
    py + 210,
    pw - 40,
  );

  const c1 = [
    `【${pref.name}発】開業以来、地域とともに歩んできた${state.trackName}が、`,
    `ついに累計来場者数${totalAtt.toLocaleString()}人（全${state.meetingCount}開催）を突破した。`,
    `スタンドには家族連れから熱心な競馬ファンまで幅広い層が詰めかけている。`,
  ];
  const c2 = [
    `ご当地グルメ横丁（Lv.${state.facilityLevels.gourmet_street ?? 1}）の「${pref.gourmetName}」は遠征客の定番に。`,
    `現在のJRA認定スコアは${state.accreditation.total}pt、ファン熱気は${state.fanHype}ptへ上昇。`,
    `地域経済を牽引する「第11の競馬場」の快進撃はまだまだ止まらない。`,
  ];
  drawTwoColumnArticle(ctx, 34, 446, contentW, c1, c2);
}

/**
 * 5. 新重賞創設・格付け昇格・連覇記念号外
 */
function renderPrestigeMilestoneEdition(ctx: CanvasRenderingContext2D, w: number, _h: number, state: GameState) {
  const pref = getPrefectureById(state.prefectureId);
  const milestone = getCurrentMilestone(state.accreditation.total);
  const createdGraded = Object.values(state.customRaces).filter(
    (r) => r.created && state.accreditation.total >= r.unlockScore,
  );

  drawNewspaperMasthead(ctx, w, state, '格付・重賞特報');
  drawVerticalHeadlineStrip(ctx, w - 104, 104, 68, 468, `${milestone.badge}達成`, 'black_yellow');

  const contentW = w - 154;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(34, 108, contentW, 290);
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 4;
  ctx.strokeRect(42, 116, contentW - 16, 274);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#facc15';
  ctx.font = '900 15px "JetBrains Mono", monospace';
  ctx.fillText('JRA ACCREDITATION & GRADED PRESTIGE EXTRA', 34 + contentW / 2, 152);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px "Noto Sans JP", sans-serif';
  ctx.fillText(milestone.tierName, 34 + contentW / 2, 214, contentW - 60);

  ctx.fillStyle = '#93c5fd';
  ctx.font = '900 26px "JetBrains Mono", "Noto Sans JP", sans-serif';
  ctx.fillText(`JRA認定スコア ${state.accreditation.total} / 1000 pt`, 34 + contentW / 2, 264);

  const raceSummary =
    createdGraded.length > 0
      ? `主催オリジナル重賞：${createdGraded.map((r) => `${r.gradeLabel} ${r.name}`).join(' ／ ')}`
      : '認定150pt到達で初のオリジナルGIII創設が解禁！';
  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 16px "Noto Sans JP", sans-serif';
  ctx.fillText(raceSummary, 34 + contentW / 2, 326, contentW - 60);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '13px "Noto Sans JP", sans-serif';
  ctx.fillText(`${pref.name}・${state.trackName} ／ ${milestone.unlocked}`, 34 + contentW / 2, 364, contentW - 60);

  const c1 = [
    `【${pref.name}発】${state.trackName}の格付けが「${milestone.tierName}」へ到達した。`,
    `認定スコア${state.accreditation.total}ptは全国の関係者・ファンから高く評価された証だ。`,
    `オリジナル重賞戦線の充実とともに、東西のスター馬が続々と遠征している。`,
  ];
  const c2 = [
    `現在の解放済み重賞枠は${createdGraded.length}競走。前哨戦戦略で売上も拡大中。`,
    `最終目標の国際GI開催場（850pt）へ向け、馬場品質と設備投資の真価が問われる。`,
    `歴史に名を残す名馬と名勝負が、いまこのターフから生まれようとしている。`,
  ];
  drawTwoColumnArticle(ctx, 34, 434, contentW, c1, c2);
}

/**
 * 1200x630 (OGP標準サイズ) 本格スポーツ新聞「号外」PNGジェネレーター（6パターン完全描き分け）
 */
export function renderExtraNewspaperCanvas(
  canvas: HTMLCanvasElement,
  state: GameState,
  mode: NewspaperEditionMode,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;

  drawNewsprintBase(ctx, w, h);

  if (mode === 'latest_race') {
    renderLatestRaceEdition(ctx, w, h, state);
  } else if (mode === 'upset_special') {
    renderUpsetSpecialEdition(ctx, w, h, state);
  } else if (mode === 'record_hof') {
    renderRecordHofEdition(ctx, w, h, state);
  } else if (mode === 'attendance_milestone') {
    renderAttendanceMilestoneEdition(ctx, w, h, state);
  } else if (mode === 'prestige_milestone') {
    renderPrestigeMilestoneEdition(ctx, w, h, state);
  } else {
    renderAnnualReportEdition(ctx, w, h, state);
  }

  // 下部フッター罫線
  ctx.fillStyle = '#141414';
  ctx.fillRect(30, h - 44, w - 60, 2);
  ctx.fillStyle = '#334155';
  ctx.font = 'bold 11px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText('NIKKAN TURF SPORTS // https://yohaku-labo.github.io/racecourse-manager/', 34, h - 28);
  ctx.textAlign = 'right';
  ctx.fillText(`${state.trackName} 公認広報部`, w - 34, h - 28);
}
