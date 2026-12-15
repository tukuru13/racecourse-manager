import React, { useEffect, useRef, useState } from 'react';
import { getPrefectureById } from '../data/prefectures';
import { ensureDioramaImage } from '../renderers/dioramaRenderer';
import {
  type NewspaperEditionMode,
  renderExtraNewspaperCanvas,
} from '../renderers/extraNewspaperRenderer';
import type { GameState } from '../types/game';

interface ExtraNewspaperViewProps {
  state: GameState;
  onNotify: (msg: string) => void;
}

export const ExtraNewspaperView: React.FC<ExtraNewspaperViewProps> = ({ state, onNotify }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cachedBlobRef = useRef<Blob | null>(null);
  const cachedFileRef = useRef<File | null>(null);
  const [edition, setEdition] = useState<NewspaperEditionMode>('latest_race');

  const pref = getPrefectureById(state.prefectureId);
  const latest = state.history[0] ?? null;

  useEffect(() => {
    const draw = () => {
      if (!canvasRef.current) return;
      renderExtraNewspaperCanvas(canvasRef.current, state, edition);
      // iOS Safari 対策：描画直後に Blob / File を事前生成して保持
      canvasRef.current.toBlob((blob) => {
        if (!blob) return;
        cachedBlobRef.current = blob;
        try {
          cachedFileRef.current = new File([blob], 'racecourse-extra.png', { type: 'image/png' });
        } catch {
          cachedFileRef.current = null;
        }
      }, 'image/png');
    };
    ensureDioramaImage(draw);
    draw();
  }, [state, edition]);

  const buildShareText = (): string => {
    const racePart = latest
      ? `「${latest.raceName}」は${latest.winnerName}が制覇！`
      : `「${state.trackName}」歴史的開幕！`;
    const raw = `【号外】${state.trackName}（${pref.name}）${racePart} #RACECOURSE_MANAGER https://yohaku-labo.github.io/racecourse-manager/`;
    return raw.slice(0, 140);
  };

  const handleDownloadPng = () => {
    if (!canvasRef.current) return;
    const link = document.createElement('a');
    link.download = `racecourse-extra_${state.prefectureId}_y${state.year}m${state.month}.png`;
    link.href = canvasRef.current.toDataURL('image/png');
    link.click();
    onNotify('スポーツ新聞「号外PNG」(1200×630) を保存しました！');
  };

  const handleCopyClipboard = async () => {
    const blob = cachedBlobRef.current;
    if (!blob) {
      handleDownloadPng();
      return;
    }
    try {
      if (!navigator.clipboard || typeof ClipboardItem === 'undefined') {
        handleDownloadPng();
        return;
      }
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      onNotify('号外PNG画像をクリップボードにコピーしました！');
    } catch {
      handleDownloadPng();
    }
  };

  const handleShareWithImage = async () => {
    const shareText = buildShareText();
    const file = cachedFileRef.current;
    const blob = cachedBlobRef.current;

    // a) iPhone Safari / Android Chrome 等：Web Share API で画像ファイル付きネイティブシェア
    if (file && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({
          files: [file],
          title: 'RACECOURSE MANAGER 号外',
          text: shareText,
        });
        return;
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
      }
    }

    // b) PC等非対応環境：画像を自動コピー（非対応時はPNG保存）＋ X Intent を開いて貼り付け案内
    let copied = false;
    if (blob && navigator.clipboard && typeof ClipboardItem !== 'undefined') {
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        copied = true;
      } catch {
        copied = false;
      }
    }
    if (!copied) {
      handleDownloadPng();
    }
    window.open(`https://x.com/intent/tweet?text=${encodeURIComponent(shareText)}`, '_blank', 'noopener,noreferrer');
    onNotify(
      copied
        ? '画像をコピーしました！投稿画面で貼り付け（Ctrl+V / ⌘V）してください'
        : '画像を保存しました！X投稿画面に添付してシェアしてください',
    );
  };

  return (
    <div>
      <div className="program-sheet">
        <div className="sheet-header">
          <div>
            <h2 className="sheet-title">📰 スポーツ新聞「号外」PNGジェネレーター（1200×630 OGP準拠）</h2>
            <div style={{ fontSize: 11, color: '#4e5a53', marginTop: 2 }}>
              GI初開催・コースレコード更新・年間決算の瞬間を1200×630の号外画像として書き出し、SNSシェアできます。
            </div>
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {(
              [
                { id: 'latest_race', label: '① 重賞・最新V' },
                { id: 'upset_special', label: '② 大波乱特報' },
                { id: 'record_hof', label: '③ レコード・殿堂馬' },
                { id: 'attendance_milestone', label: '④ 来場者節目' },
                { id: 'prestige_milestone', label: '⑤ 重賞創設・昇格' },
                { id: 'annual_report', label: '⑥ 年間決算' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                className={`btn ${edition === m.id ? 'btn-brass' : 'btn-outline'}`}
                onClick={() => setEdition(m.id)}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div
          style={{
            background: '#d9d2c3',
            border: '1px solid #b8af9c',
            padding: 10,
            display: 'flex',
            justifyContent: 'center',
          }}
        >
          <canvas
            ref={canvasRef}
            width={1200}
            height={630}
            style={{
              width: '100%',
              maxWidth: 920,
              height: 'auto',
              display: 'block',
              boxShadow: '0 8px 24px rgba(0,0,0,0.28)',
            }}
          />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
          <button
            type="button"
            className="btn btn-brass"
            style={{ width: '100%', minHeight: 42, fontSize: 13.5 }}
            onClick={handleShareWithImage}
          >
            📤 画像付きでシェア（iPhone / PC両対応）
          </button>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <button type="button" className="btn btn-turf" onClick={handleDownloadPng}>
              💾 画像を保存
            </button>
            <button type="button" className="btn btn-outline" onClick={handleCopyClipboard}>
              📋 画像をコピー
            </button>
          </div>
        </div>
      </div>

      {/* クリエイター応援導線（OFUSE） */}
      <div
        className="program-sheet"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          borderColor: '#c49d40',
        }}
      >
        <div>
          <div className="mono" style={{ fontSize: 10, fontWeight: 900, color: '#14532d', letterSpacing: '0.08em' }}>
            CREATOR SUPPORT / 開発応援
          </div>
          <h3 style={{ margin: '3px 0 4px', fontSize: 15, fontWeight: 900, color: '#103320' }}>
            『RACECOURSE MANAGER』の個人開発を OFUSE で応援する
          </h3>
          <div style={{ fontSize: 12, color: '#475569' }}>
            完全ブラウザ完結・無料で遊べる競馬場経営シミュレーションです。楽しんでいただけたら開発応援メッセージをお寄せください。
          </div>
        </div>

        <a
          href="https://ofuse.me/1f78df17"
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-brass"
          style={{ textDecoration: 'none', padding: '10px 18px', fontSize: 13 }}
        >
          ☕ OFUSE で開発者を応援する
        </a>
      </div>
    </div>
  );
};
