import { formatFinishClock, formatMarginFromSec, type LiveRunner } from '../engine/racePhysicsEngine';

export type SlitToneMode = 'sepia' | 'mono';

/**
 * JRAスリットカメラ風・縦スリット走査モノクロ／セピア写真判定レンダラー
 * @param scanProgress 0..1 (右の決勝線から左へ縦スリット走査露光が進む演出)
 */
export function renderSlitPhotoFinish(
  canvas: HTMLCanvasElement,
  orderedRunners: LiveRunner[],
  raceTitle: string,
  scanProgress = 1,
  tone: SlitToneMode = 'sepia',
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  const finishWireX = Math.round(w * 0.80);

  // 1. スリットカメラ特有の水平引き伸ばし背景（セピア／モノクローム階調）
  const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
  if (tone === 'sepia') {
    bgGrad.addColorStop(0, '#231c14');
    bgGrad.addColorStop(0.45, '#3b3022');
    bgGrad.addColorStop(0.85, '#2b2217');
    bgGrad.addColorStop(1, '#1a140e');
  } else {
    bgGrad.addColorStop(0, '#181a1b');
    bgGrad.addColorStop(0.45, '#2e3235');
    bgGrad.addColorStop(0.85, '#222528');
    bgGrad.addColorStop(1, '#121416');
  }
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // 水平スリット走査ストリーク（静止背景が横縞になるスリットカメラ効果）
  for (let y = 0; y < h; y += 2) {
    const alpha = (y * 7) % 6 === 0 ? 0.07 : 0.025;
    ctx.fillStyle = tone === 'sepia' ? `rgba(245, 226, 190, ${alpha})` : `rgba(240, 244, 248, ${alpha})`;
    ctx.fillRect(0, y, w, 1);
  }

  // 2. 縦スリット走査露光マスク範囲（右端〜scanLeftX まで露光済）
  const scanLeftX = Math.round(w * (1 - Math.min(1, Math.max(0.04, scanProgress))));

  ctx.save();
  ctx.beginPath();
  ctx.rect(scanLeftX, 0, w - scanLeftX, h);
  ctx.clip();

  // 時間軸縦スリット目盛 (1秒 = 540px スケール：0.02秒のハナ差 ≈ 11px で肉眼判別可能！)
  const pxPerSec = 540;
  ctx.font = 'bold 9.5px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  for (let step = 1; step <= 18; step++) {
    const sec = step * 0.05;
    const gx = Math.round(finishWireX - sec * pxPerSec);
    if (gx < 18) break;
    const isMajor = step % 2 === 0;
    ctx.strokeStyle =
      tone === 'sepia'
        ? isMajor
          ? 'rgba(245, 222, 179, 0.28)'
          : 'rgba(245, 222, 179, 0.12)'
        : isMajor
          ? 'rgba(226, 232, 240, 0.28)'
          : 'rgba(226, 232, 240, 0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(gx, 22);
    ctx.lineTo(gx, h - 20);
    ctx.stroke();

    if (isMajor) {
      ctx.fillStyle = tone === 'sepia' ? 'rgba(245, 222, 179, 0.72)' : 'rgba(226, 232, 240, 0.72)';
      ctx.fillText(`-${sec.toFixed(2)}s`, gx, h - 6);
    }
  }

  // 上位4頭のスリット露光シルエット描画（鼻先が正確に noseX に一致！）
  const top4 = orderedRunners.slice(0, 4);
  const winSec = top4[0]?.finishTimeSec ?? 0;

  top4.forEach((runner, idx) => {
    const diffSec = Math.max(0, runner.finishTimeSec - winSec);
    const noseX = Math.max(54, Math.round(finishWireX - diffSec * pxPerSec));
    const laneY = 54 + idx * 42;

    // 鼻先から判定ラインへの補助破線
    ctx.save();
    ctx.strokeStyle =
      idx === 0
        ? 'rgba(250, 204, 21, 0.75)'
        : tone === 'sepia'
          ? 'rgba(235, 213, 175, 0.45)'
          : 'rgba(203, 213, 225, 0.45)';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(noseX, laneY - 13);
    ctx.lineTo(noseX, laneY + 18);
    ctx.stroke();
    ctx.restore();

    // モノクロ／セピア階調の競走馬精密ドットプロファイル（右向きに決勝線へ突入、鼻先＝noseX）
    const bodyLum = idx === 0 ? 228 : idx === 1 ? 204 : idx === 2 ? 185 : 168;
    const coatShade =
      tone === 'sepia'
        ? `rgb(${bodyLum}, ${Math.round(bodyLum * 0.88)}, ${Math.round(bodyLum * 0.68)})`
        : `rgb(${bodyLum}, ${bodyLum}, ${bodyLum})`;
    const darkShade = tone === 'sepia' ? '#241b11' : '#16181a';
    const clothShade = tone === 'sepia' ? '#fdf6e7' : '#f8fafc';

    ctx.save();
    // 鼻先オフセット +22px が noseX にぴったり重なるよう translate
    ctx.translate(noseX - 22, laneY);
    const p = 2.45;

    // 残像ブラー
    ctx.fillStyle = tone === 'sepia' ? 'rgba(240, 218, 178, 0.12)' : 'rgba(226, 232, 240, 0.12)';
    ctx.fillRect(-38, -6, 36, 13);

    // 尻尾・馬体・前傾伸展脚・首・鼻先
    ctx.fillStyle = darkShade;
    ctx.fillRect(-10 * p, -2 * p, 2.5 * p, 2 * p);

    ctx.fillStyle = coatShade;
    ctx.fillRect(-8 * p, -2.2 * p, 13.8 * p, 4.6 * p); // 胴体
    ctx.fillRect(-8.5 * p, 2.2 * p, 3.2 * p, 2.2 * p); // 後肢蹴り出し
    ctx.fillRect(4.5 * p, 1.8 * p, 4.0 * p, 2.0 * p); // 前肢伸展
    ctx.fillRect(4.2 * p, -5.6 * p, 3.3 * p, 4.4 * p); // 首
    ctx.fillRect(6.5 * p, -5.5 * p, 2.5 * p, 2.3 * p); // 頭部・鼻先 (9.0 * 2.45 ≈ +22px = noseX!)

    // ゼッケン布＋枠番刻印
    ctx.fillStyle = clothShade;
    ctx.fillRect(-2.4 * p, -2.2 * p, 4.8 * p, 3.2 * p);
    ctx.fillStyle = darkShade;
    ctx.font = 'bold 9px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(String(runner.entry.waku), 0, 0.5 * p);

    // 騎手前傾シルエット
    ctx.fillStyle = idx % 2 === 0 ? clothShade : darkShade;
    ctx.fillRect(-1.8 * p, -5.2 * p, 4.0 * p, 3.0 * p);
    ctx.fillRect(1.2 * p, -6.6 * p, 2.2 * p, 2.0 * p);
    ctx.restore();

    // 決勝線右側の確定着順・枠番・着差ラベル
    const tagX = finishWireX + 10;
    ctx.fillStyle = clothShade;
    ctx.fillRect(tagX, laneY - 10, 18, 16);
    ctx.strokeStyle = darkShade;
    ctx.lineWidth = 1;
    ctx.strokeRect(tagX, laneY - 10, 18, 16);
    ctx.fillStyle = darkShade;
    ctx.font = 'bold 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(String(runner.entry.waku), tagX + 9, laneY + 2);

    ctx.fillStyle = idx === 0 ? '#fde68a' : clothShade;
    ctx.font = 'bold 11px "BIZ UDPGothic", sans-serif';
    ctx.textAlign = 'left';
    const marginTxt = idx === 0 ? '1着' : `${idx + 1}着 (${formatMarginFromSec(diffSec)})`;
    ctx.fillText(marginTxt, tagX + 24, laneY + 2);
  });

  // 3. JRA決勝線スリットワイヤー
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(finishWireX, 0);
  ctx.lineTo(finishWireX, h);
  ctx.stroke();

  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(finishWireX - 38, 4, 76, 15);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 9.5px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('FINISH LINE', finishWireX, 14);

  ctx.restore();

  // 未走査領域の暗幕＋縦スリット走査レーザービーム演出
  if (scanProgress < 1) {
    ctx.fillStyle = 'rgba(8, 8, 8, 0.88)';
    ctx.fillRect(0, 0, scanLeftX, h);

    const beamGrad = ctx.createLinearGradient(scanLeftX - 8, 0, scanLeftX + 12, 0);
    beamGrad.addColorStop(0, 'rgba(254, 243, 199, 0)');
    beamGrad.addColorStop(0.5, 'rgba(254, 243, 199, 0.92)');
    beamGrad.addColorStop(1, 'rgba(254, 243, 199, 0)');
    ctx.fillStyle = beamGrad;
    ctx.fillRect(scanLeftX - 8, 0, 20, h);
  }

  // 左上のフィルム刻印タイムスタンプ
  ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
  ctx.fillRect(8, 6, 276, 18);
  ctx.fillStyle = tone === 'sepia' ? '#fde68a' : '#e2e8f0';
  ctx.font = 'bold 10px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`JRA SLIT-CAM 1/1000s | ${raceTitle.slice(0, 11)} | ${formatFinishClock(winSec)}`, 14, 18);
}
