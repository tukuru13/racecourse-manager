import { getPrefectureById } from '../data/prefectures';
import { getCurrentMilestone } from '../engine/accreditationEngine';
import { getActiveMeetingProgram } from '../engine/economyEngine';
import { formatFinishClock } from '../engine/racePhysicsEngine';
import { detectRaceDrama } from '../engine/simulationEngine';
import type { GameState, MeetingHistoryItem } from '../types/game';
import { ensureDioramaImage } from './dioramaRenderer';

export type NewspaperEditionMode =
  | 'latest_race'
  | 'upset_special'
  | 'record_hof'
  | 'attendance_milestone'
  | 'prestige_milestone'
  | 'annual_report';

const WAKU_COLORS: Record<number, string> = {
  1: '#ffffff',
  2: '#18181b',
  3: '#c8102e',
  4: '#1d4ed8',
  5: '#eab308',
  6: '#15803d',
  7: '#ea580c',
  8: '#db2777',
};

type NewsPhotoKey = 'race_finish.jpg' | 'ceremony.jpg' | 'record.jpg' | 'annual.jpg';
const newsPhotoCache: Partial<Record<NewsPhotoKey, HTMLImageElement | null>> = {};
const newsPhotoLoading = new Set<NewsPhotoKey>();

function getNewsPhotoImage(key: NewsPhotoKey, onReady?: () => void): HTMLImageElement | null {
  if (key in newsPhotoCache) {
    return newsPhotoCache[key] ?? null;
  }
  if (!newsPhotoLoading.has(key) && typeof Image !== 'undefined') {
    newsPhotoLoading.add(key);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const base = (import.meta.env.BASE_URL || './').replace(/\/?$/, '/');
    img.onload = () => {
      newsPhotoCache[key] = img;
      onReady?.();
    };
    img.onerror = () => {
      newsPhotoCache[key] = null;
    };
    img.src = `${base}assets/news/${key}`;
  }
  return null;
}

function formatMan(man: number): string {
  const abs = Math.abs(man);
  const sign = man < 0 ? '-' : '';
  if (abs >= 10000) return `${sign}¥${(abs / 10000).toFixed(2)}億`;
  return `${sign}¥${abs.toLocaleString()}万`;
}

/**
 * 新聞紙ベース（#F5F2EA ＋ 透明度0.03モノクロ紙目ノイズ ＋ 二重外枠罫線）
 */
function drawNewsprintPaper(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.fillStyle = '#F5F2EA';
  ctx.fillRect(0, 0, w, h);

  // 透明度 0.03 の細かなモノクロ紙目ノイズ
  ctx.save();
  for (let i = 0; i < 4200; i++) {
    const nx = (i * 197 + (i % 29) * 13) % w;
    const ny = (i * 131 + (i % 19) * 17) % h;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(0, 0, 0, 0.03)' : 'rgba(255, 255, 255, 0.03)';
    ctx.fillRect(nx, ny, 2, 2);
  }
  ctx.restore();

  // 外枠二重罫線：x:16, y:16, w:1168, h:598 に 3px solid #111111、内側4pxに 1px solid #111111
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 3;
  ctx.strokeRect(16, 16, 1168, 598);
  ctx.lineWidth = 1;
  ctx.strokeRect(20, 20, 1160, 590);
}

/**
 * 題字ヘッダー帯（y: 28〜88, 区切り線 y: 92）
 */
function drawMasthead(ctx: CanvasRenderingContext2D, state: GameState): void {
  const pref = getPrefectureById(state.prefectureId);

  // 左端 x:32〜128, y:32〜80：赤四角 #C8102E に白極太ゴシック「号 外」(32px bold)
  ctx.fillStyle = '#C8102E';
  ctx.fillRect(32, 32, 96, 48);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 32px "Noto Sans JP", "BIZ UDPGothic", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('号 外', 80, 68);

  // 題字 x:146, y:72：明朝太字「日刊ターフスポーツ」(40px bold serif, #111111)
  ctx.fillStyle = '#111111';
  ctx.font = '900 40px "Yu Mincho", "Hiragino Mincho ProN", Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('日刊ターフスポーツ', 146, 72);

  // 右端 x:780〜1164：右揃えで 発行年月日 / 都道府県・競馬場名 / JRA認定pt (15px, #222222)
  ctx.fillStyle = '#222222';
  ctx.font = '700 15px "Noto Sans JP", "JetBrains Mono", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(
    `${state.year}年${state.month}月 第${state.week}週発行 ／ ${pref.name}・${state.trackName}`,
    1164,
    52,
    384,
  );
  ctx.fillText(`JRA認定 ${state.accreditation.total}pt ／ 開催通算 ${state.meetingCount}回`, 1164, 76, 384);

  // 区切り線：y: 92 に 3px solid #111111
  ctx.fillStyle = '#111111';
  ctx.fillRect(32, 92, 1132, 3);
}

/**
 * 左下・大判報道写真エリア（x:32〜720, y:238〜566 / 688×328px）
 * 外部写真 (public/assets/news/*.jpg) を cover トリミング描画。未配置時は32-bitジオラマのゴール前を高コントラストモノクロ網点加工。
 */
function drawPressPhoto(
  ctx: CanvasRenderingContext2D,
  photoKey: NewsPhotoKey,
  caption: string,
  state: GameState,
): void {
  const x = 32;
  const y = 238;
  const pw = 688;
  const ph = 328;

  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, pw, ph);
  ctx.clip();

  const extImg = getNewsPhotoImage(photoKey);
  if (extImg && extImg.complete && extImg.naturalWidth > 0) {
    const scale = Math.max(pw / extImg.naturalWidth, ph / extImg.naturalHeight);
    const dw = extImg.naturalWidth * scale;
    const dh = extImg.naturalHeight * scale;
    ctx.drawImage(extImg, x + (pw - dw) / 2, y + (ph - dh) / 2, dw, dh);
  } else {
    const diorama = ensureDioramaImage();
    if (diorama && diorama.complete && diorama.naturalWidth > 0) {
      const iw = diorama.naturalWidth;
      const ih = diorama.naturalHeight;
      // ゴール前直線クローズアップを切り出し、高コントラストモノクロ加工
      const sx = photoKey === 'annual.jpg' ? iw * 0.14 : iw * 0.18;
      const sy = photoKey === 'annual.jpg' ? ih * 0.12 : ih * 0.34;
      const sw = iw * 0.64;
      const sh = ih * 0.56;
      ctx.filter = 'grayscale(100%) contrast(142%) brightness(102%)';
      ctx.drawImage(diorama, sx, sy, sw, sh, x, y, pw, ph);
      ctx.filter = 'none';
    } else {
      ctx.fillStyle = '#222222';
      ctx.fillRect(x, y, pw, ph);
    }

    // 新聞写真風ハーフトーン網点パターン
    ctx.fillStyle = 'rgba(0, 0, 0, 0.11)';
    for (let gy = y; gy < y + ph; gy += 4) {
      for (let gx = x + ((gy / 4) % 2) * 2; gx < x + pw; gx += 4) {
        ctx.fillRect(gx, gy, 1.4, 1.4);
      }
    }
    // 報道写真らしい微細なビネット（周辺減光）
    const vig = ctx.createRadialGradient(x + pw / 2, y + ph / 2, pw * 0.25, x + pw / 2, y + ph / 2, pw * 0.62);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.28)');
    ctx.fillStyle = vig;
    ctx.fillRect(x, y, pw, ph);
  }

  // 写真下部 y:530〜566（h:36）：半透明黒帯 rgba(17,17,17,0.84) に白文字 15px キャプション
  ctx.fillStyle = 'rgba(17, 17, 17, 0.84)';
  ctx.fillRect(x, 530, pw, 36);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 15px "Noto Sans JP", "BIZ UDPGothic", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(caption, x + 12, 553, pw - 24);
  ctx.restore();

  // 枠線：2px solid #111111
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, pw, ph);
  void state;
}

/**
 * 右端・縦書き大見出し帯（x:1118〜1164, y:238〜566 / 46×328px）
 * 長音符 ー / − / ― は必ず縦棒 ︱ に置換、フォントサイズは min(24, floor(304 / chars.length))
 */
function drawVerticalRibbon(
  ctx: CanvasRenderingContext2D,
  text: string,
  bgColor: '#C8102E' | '#111111',
): void {
  const x = 1118;
  const y = 238;
  const rw = 46;
  const rh = 328;

  ctx.fillStyle = bgColor;
  ctx.fillRect(x, y, rw, rh);
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, rw, rh);

  const normalized = text.replace(/[ー−―]/g, '︱');
  const chars = Array.from(normalized);
  if (chars.length === 0) return;

  const fontSize = Math.max(12, Math.min(24, Math.floor(304 / chars.length)));
  const stepY = Math.min(fontSize + 4, Math.floor(304 / chars.length));
  const totalH = stepY * chars.length;
  const startY = y + Math.floor((rh - totalH) / 2) + fontSize * 0.84;

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 ${fontSize}px "Noto Sans JP", "BIZ UDPGothic", sans-serif`;
  ctx.textAlign = 'center';
  chars.forEach((ch, idx) => {
    ctx.fillText(ch, x + rw / 2, startY + idx * stepY);
  });
}

/**
 * 日本語自動折り返し描画（14px, 行間21px, #1A1A1A）
 */
function drawWrappedArticle(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  maxLines: number,
): void {
  ctx.fillStyle = '#1A1A1A';
  ctx.font = '500 14px "Noto Sans JP", "BIZ UDPGothic", sans-serif';
  ctx.textAlign = 'left';

  const lines: string[] = [];
  let current = '';
  for (const ch of Array.from(text)) {
    if (ch === '\n') {
      lines.push(current);
      current = '';
      continue;
    }
    const next = current + ch;
    if (ctx.measureText(next).width > maxWidth && current.length > 0) {
      lines.push(current);
      current = ch;
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);

  lines.slice(0, maxLines).forEach((ln, idx) => {
    ctx.fillText(ln, x, y + idx * 21, maxWidth);
  });
}

/**
 * 右下上段（x:738〜1104, y:238〜372）：白黒＋JRA枠色正方形のみの公式1〜3着成績表
 */
function drawTop3ResultsTable(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  latest: MeetingHistoryItem | null,
): void {
  const x = 738;
  const y = 238;
  const w = 366;

  // 表ヘッダー（白黒印刷スタイル）
  ctx.fillStyle = '#111111';
  ctx.fillRect(x, y, w, 24);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 12.5px "Noto Sans JP", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('公式確定 1〜3着成績', x + 8, y + 16.5);
  ctx.textAlign = 'right';
  ctx.font = '700 11.5px "JetBrains Mono", monospace';
  ctx.fillText(latest ? `${latest.surface === 'dirt' ? 'ダ' : '芝'}${latest.distance}m・${latest.going}` : '開幕準備中', x + w - 8, y + 16.5);

  const sortedField = [...state.currentField].sort((a, b) => a.popularity - b.popularity);
  const nonWinners = sortedField.filter((f) => f.name !== latest?.winnerName);
  const secName = latest?.secondName ?? nonWinners[0]?.name ?? '対抗馬';
  const secWaku = latest?.secondWaku ?? nonWinners[0]?.waku ?? 2;
  const trdName = latest?.thirdName ?? nonWinners.filter((f) => f.name !== secName)[0]?.name ?? '単穴馬';
  const trdWaku = latest?.thirdWaku ?? 3;

  const rows = latest
    ? [
        { pos: '1着', waku: latest.winnerWaku, name: latest.winnerName, sub: formatFinishClock(latest.winTimeSec), odds: `${latest.winnerOdds.toFixed(1)}倍` },
        { pos: '2着', waku: secWaku, name: secName, sub: latest.margin12Label ?? '1馬身', odds: '連対' },
        { pos: '3着', waku: trdWaku, name: trdName, sub: '好追走', odds: '複勝' },
      ]
    : sortedField.slice(0, 3).map((h, i) => ({
        pos: `${i + 1}人気`,
        waku: h.waku,
        name: h.name,
        sub: h.style,
        odds: `${h.winOdds.toFixed(1)}倍`,
      }));

  rows.forEach((row, idx) => {
    const ry = y + 24 + idx * 36;
    ctx.fillStyle = idx === 0 ? '#FFFFFF' : '#F5F2EA';
    ctx.fillRect(x, ry, w, 36);
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, ry, w, 36);

    // 着順
    ctx.textAlign = 'left';
    ctx.fillStyle = idx === 0 ? '#C8102E' : '#111111';
    ctx.font = '900 14px "Noto Sans JP", sans-serif';
    ctx.fillText(row.pos, x + 8, ry + 23);

    // JRA枠色正方形
    const wc = WAKU_COLORS[row.waku] ?? '#ffffff';
    ctx.fillStyle = wc;
    ctx.fillRect(x + 48, ry + 8, 20, 20);
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 48, ry + 8, 20, 20);
    ctx.fillStyle = row.waku === 1 || row.waku === 5 ? '#111111' : '#FFFFFF';
    ctx.font = '900 12px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(String(row.waku), x + 58, ry + 22.5);

    // 馬名
    ctx.textAlign = 'left';
    ctx.fillStyle = '#111111';
    ctx.font = '900 14.5px "Noto Sans JP", sans-serif';
    ctx.fillText(row.name, x + 76, ry + 23, 155);

    // 時計/着差 ＋ 単勝
    ctx.textAlign = 'right';
    ctx.fillStyle = idx === 0 ? '#C8102E' : '#222222';
    ctx.font = '800 12.5px "JetBrains Mono", "Noto Sans JP", sans-serif';
    ctx.fillText(`${row.sub} / ${row.odds}`, x + w - 8, ry + 22.5, 125);
  });

  // 区切り線（y: 382 に 1px solid #111111）
  ctx.fillStyle = '#111111';
  ctx.fillRect(x, 382, w, 1);
}

/**
 * 1200×630 本格スポーツ新聞「号外」PNGレンダラー（厳密ピクセル座標仕様）
 */
export function renderExtraNewspaperCanvas(
  canvas: HTMLCanvasElement,
  state: GameState,
  mode: NewspaperEditionMode,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width; // 1200
  const h = canvas.height; // 630
  const pref = getPrefectureById(state.prefectureId);
  const milestone = getCurrentMilestone(state.accreditation.total);
  const latest = state.history[0] ?? null;
  const program = getActiveMeetingProgram(state);
  const drama = detectRaceDrama(state, program);

  // 1. 新聞紙ベース＆二重外枠罫線
  drawNewsprintPaper(ctx, w, h);

  // 2. 題字ヘッダー帯（y: 28〜88, 区切り線 y: 92）
  drawMasthead(ctx, state);

  // ニュース種別ごとのコンテンツ組み立て
  const totalAttendance = state.history.reduce((s, r) => s + r.attendance, 0);
  const totalProfit = state.history.reduce((s, r) => s + r.operatingProfit, 0);
  const records = Object.values(state.courseRecords).sort(
    (a, b) => (b.year * 12 + b.month) - (a.year * 12 + a.month),
  );

  let mainHeadline = '';
  let subHeadline = '';
  let photoKey: NewsPhotoKey = 'race_finish.jpg';
  let photoCaption = '';
  let verticalText = '';
  let ribbonColor: '#C8102E' | '#111111' = '#C8102E';
  let articleBody = '';

  const winReason = latest?.winReasonSummary
    ? latest.winReasonSummary
    : '【勝因】直線での鋭い伸び脚とコース適性が噛み合った完勝。';

  if (mode === 'upset_special' && latest) {
    mainHeadline = `大波乱！${latest.winnerName}（${latest.winnerPop}人気）単勝${latest.winnerOdds.toFixed(1)}倍！`;
    subHeadline = `■ ${latest.gradeLabel} ${latest.raceName} ／ ${latest.surface === 'dirt' ? 'ダ' : '芝'}${latest.distance}m（${latest.going}） 時計 ${formatFinishClock(latest.winTimeSec)} ／ 来場 ${latest.attendance.toLocaleString()}人`;
    photoKey = 'race_finish.jpg';
    photoCaption = `▲人気薄から鮮やかに抜け出した${latest.winnerName}。スタンドはどよめきに包まれた（撮影・本紙特派）`;
    verticalText = `大波乱${latest.winnerName}`;
    ribbonColor = '#C8102E';
    articleBody = `【${pref.name}発】${state.trackName}のメイン「${latest.raceName}」は${latest.winnerPop}番人気${latest.winnerName}が単勝${latest.winnerOdds.toFixed(1)}倍の激走V。${winReason}馬場は${state.turf.going}・${state.turf.railCourse}コース（傷み${state.turf.wear}%）。名物「${pref.gourmetName}」の賑わいと共に場内は興奮の渦に包まれた。`;
  } else if (mode === 'record_hof') {
    // 勝ち馬・レコード矛盾根治：見出し・1〜3着表・レコード馬名・時計は必ず当該レース単一リザルト(latest)から取得
    const latestIsRec = Boolean(latest?.isRecord);
    if (latest) {
      mainHeadline = latestIsRec
        ? `コースレコード更新！${latest.winnerName} ${formatFinishClock(latest.winTimeSec)}`
        : `${latest.gradeLabel}${latest.raceName} ${latest.winnerName}が好時計V！`;
      subHeadline = `■ ${latest.surface === 'dirt' ? 'ダート' : '芝'}${latest.distance}m（${latest.going}） 走破時計 ${formatFinishClock(latest.winTimeSec)} ／ 単勝 ${latest.winnerOdds.toFixed(1)}倍 ／ 殿堂馬 ${Object.keys(state.hallOfFame).length}頭`;
      photoKey = 'record.jpg';
      photoCaption = latestIsRec
        ? `▲電光掲示板に刻まれた新記録${formatFinishClock(latest.winTimeSec)}！${latest.winnerName}が歴史を塗り替えた（撮影・本紙特派）`
        : `▲${latest.winnerName}が力強く駆け抜けた${state.trackName}のゴール前（撮影・本紙特派）`;
      verticalText = latestIsRec ? `新記録${latest.winnerName}` : `好時計${latest.winnerName}`;
      ribbonColor = '#C8102E';
      articleBody = `【${pref.name}発】${state.trackName}の「${latest.raceName}」は${latest.winnerName}が${formatFinishClock(latest.winTimeSec)}で勝利。${winReason}当日の馬場は${state.turf.going}・クッション値${state.turf.cushionValue}・傷み${state.turf.wear}%。現在の公式記録は計${records.length}距離、名物「${pref.gourmetName}」を味わう${latest.attendance.toLocaleString()}人の観衆から拍手が鳴り止まなかった。`;
    } else {
      mainHeadline = `${state.trackName} 歴史的レコード誕生へ`;
      subHeadline = `■ ${state.trackName} 公式格付け ${state.accreditation.total}pt（${milestone.tierName}）`;
      photoKey = 'record.jpg';
      photoCaption = `▲初開催を待つ${state.trackName}のターフ（撮影・本紙特派）`;
      verticalText = '公式記録特報';
      ribbonColor = '#C8102E';
      articleBody = `【${pref.name}発】${state.trackName}の開幕がいよいよ迫る。公式コースレコードと殿堂馬の歴史がここから刻まれる。`;
    }
  } else if (mode === 'attendance_milestone') {
    mainHeadline = `${state.trackName} 累計来場${totalAttendance.toLocaleString()}人突破！`;
    subHeadline = `■ ${pref.name}の新名所として定着 ／ 認定${state.accreditation.total}pt（${milestone.tierName}） ／ 累計開催${state.meetingCount}回`;
    photoKey = 'ceremony.jpg';
    photoCaption = `▲満員のスタンドと熱気に沸く${state.trackName}。地元グルメ横丁も長蛇の列（撮影・本紙特派）`;
    verticalText = `来場${Math.max(1, Math.floor(totalAttendance / 10000))}万人突破`;
    ribbonColor = '#C8102E';
    articleBody = `【${pref.name}発】日本の第11の競馬場「${state.trackName}」が累計来場者${totalAttendance.toLocaleString()}人を突破した。名物「${pref.gourmetName}」と臨場感あふれるレースが全国ファンを惹きつけている。${latest ? `直近メインは${latest.winnerName}が勝利。${winReason}` : '次開催も好レースが期待される。'}`;
  } else if (mode === 'prestige_milestone') {
    mainHeadline = `格付け昇格！${state.trackName}「${milestone.tierName}」到達`;
    subHeadline = `■ JRA認定スコア ${state.accreditation.total}pt ／ ${milestone.unlocked}`;
    photoKey = 'ceremony.jpg';
    photoCaption = `▲全国競馬界から高評価を獲得した${state.trackName}のターフとスタンド（撮影・本紙特派）`;
    verticalText = `格付け昇格${state.accreditation.total}pt`;
    ribbonColor = '#C8102E';
    articleBody = `【${pref.name}発】${state.trackName}がJRA認定${state.accreditation.total}ptへ到達し「${milestone.tierName}」の称号を得た。馬場管理（傷み${state.turf.wear}%・${state.turf.railCourse}コース）と設備投資の両輪が結実。${latest ? `直近は${latest.winnerName}が制覇し、${winReason}` : ''}さらなる国際GI開催場への飛躍に注目が集まる。`;
  } else if (mode === 'annual_report') {
    mainHeadline = `${state.year}年目決算！累計損益${totalProfit >= 0 ? '+' : ''}${formatMan(totalProfit)}`;
    subHeadline = `■ 法人キャッシュ ${formatMan(state.cash)} ／ 累計来場 ${totalAttendance.toLocaleString()}人 ／ JRA認定 ${state.accreditation.total}pt`;
    photoKey = 'annual.jpg';
    photoCaption = `▲${state.year}年目の経営実績を総括する${state.trackName}（撮影・本紙経済部）`;
    verticalText = totalProfit >= 0 ? '黒字経営躍進' : '経営再建正念場';
    ribbonColor = '#111111';
    articleBody = `【経済特集】${pref.name}の「${state.trackName}」は${state.year}年目時点で累計${state.meetingCount}開催を消化し、累計営業損益は${totalProfit >= 0 ? '+' : ''}${formatMan(totalProfit)}、現在資金は${formatMan(state.cash)}となった。馬券売上を柱に「${pref.gourmetName}」等の場内消費も堅調。馬場保全と重賞戦略が次年度の鍵を握る。`;
  } else {
    // latest_race（デフォルト）
    mainHeadline = latest
      ? `${latest.gradeLabel}${latest.raceName} ${latest.winnerName}が制覇！`
      : `第11の競馬場「${state.trackName}」歴史的開幕！`;
    subHeadline = latest
      ? `■ ${latest.surface === 'dirt' ? 'ダート' : '芝'}${latest.distance}m（${latest.going}） 勝ち時計 ${formatFinishClock(latest.winTimeSec)} ／ 単勝 ${latest.winnerOdds.toFixed(1)}倍（${latest.winnerPop}人気） ／ 来場 ${latest.attendance.toLocaleString()}人`
      : `■ ${state.course.direction === 'right' ? '右回り' : '左回り'}・直線${state.course.straightLength}m ／ ${pref.name}の新名所・初回メイン発走迫る`;
    photoKey = latest && latest.grade !== 'COND' && latest.grade !== 'OP' ? 'ceremony.jpg' : 'race_finish.jpg';
    photoCaption = latest
      ? `▲残り200mから一気に抜け出した${latest.winnerName}（${latest.margin12Label ?? '快勝'}・撮影：本紙特派）`
      : `▲開幕を待つ${state.trackName}の美しいターフとスタンド（撮影・本紙特派）`;
    verticalText = latest
      ? drama.newspaperHeadlinePrefix
        ? `${drama.newspaperHeadlinePrefix}${latest.winnerName}`
        : `${latest.winnerName}が制覇`
      : `${state.trackName}開幕`;
    ribbonColor = latest && (latest.grade !== 'COND' && latest.grade !== 'OP' || latest.winnerPop >= 5 || latest.isRecord)
      ? '#C8102E'
      : '#111111';
    articleBody = latest
      ? `【${pref.name}発】${state.trackName}の「${latest.raceName}」（${latest.surface === 'dirt' ? 'ダ' : '芝'}${latest.distance}m）は${latest.winnerName}が${formatFinishClock(latest.winTimeSec)}で勝利。${winReason}馬場は${state.turf.going}・${state.turf.railCourse}コース（傷み${state.turf.wear}%）。名物「${pref.gourmetName}」を求める${latest.attendance.toLocaleString()}人の観衆が熱狂した。`
      : `【${pref.name}発】日本の第11の競馬場「${state.trackName}」がいよいよ開幕を迎える。直線${state.course.straightLength}mの舞台と名物「${pref.gourmetName}」を揃え、全国ファンから熱い視線が注がれている。`;
  }

  // 3. 特大ぶち抜き見出し（y: 102〜186, x: 32〜1164, 60px 極太ゴシック #111111, maxWidth: 1120）
  ctx.fillStyle = '#111111';
  ctx.font = '900 60px "Noto Sans JP", "BIZ UDPGothic", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(mainHeadline, 32, 168, 1120);

  // 4. 黒帯サブ見出し（y: 192〜224, x: 32..1164）
  ctx.fillStyle = '#111111';
  ctx.fillRect(32, 192, 1132, 32);
  ctx.fillStyle = '#FACC15';
  ctx.font = '700 15px "Noto Sans JP", "JetBrains Mono", sans-serif';
  ctx.fillText(subHeadline, 42, 213, 1112);

  // 5. 左下・大判報道写真エリア（x: 32〜720, y: 238〜566 / 688×328px）
  drawPressPhoto(ctx, photoKey, photoCaption, state);

  // 6. 右下上段・公式1〜3着成績表（x: 738〜1104, y: 238〜372）＋下段・新聞記事（y: 386〜566）
  drawTop3ResultsTable(ctx, state, latest);
  drawWrappedArticle(ctx, articleBody, 738, 404, 366, 8);

  // 7. 右端・縦書き大見出し帯（x: 1118〜1164, y: 238〜566 / 46×328px）
  drawVerticalRibbon(ctx, verticalText, ribbonColor);

  // 8. フッター（y: 576 区切り線 1px solid #111111, y: 580〜604）
  ctx.fillStyle = '#111111';
  ctx.fillRect(32, 576, 1132, 1);
  ctx.fillStyle = '#222222';
  ctx.font = '700 12px "JetBrains Mono", "Noto Sans JP", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('RACECOURSE MANAGER // https://yohaku-labo.github.io/racecourse-manager/', 32, 597);
  ctx.textAlign = 'right';
  ctx.fillText(`#RACECOURSE_MANAGER #${pref.name}`, 1164, 597);
}
