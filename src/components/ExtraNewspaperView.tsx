import React, { useEffect, useRef, useState } from 'react';
import { getPrefectureById } from '../data/prefectures';
import { getCurrentMilestone } from '../engine/accreditationEngine';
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
  const [edition, setEdition] = useState<NewspaperEditionMode>('latest_race');

  const pref = getPrefectureById(state.prefectureId);
  const milestone = getCurrentMilestone(state.accreditation.total);
  const latest = state.history[0] ?? null;

  useEffect(() => {
    const draw = () => {
      if (canvasRef.current) {
        renderExtraNewspaperCanvas(canvasRef.current, state, edition);
      }
    };
    ensureDioramaImage(draw);
    draw();
  }, [state, edition]);

  const handleDownloadPng = () => {
    if (!canvasRef.current) return;
    const link = document.createElement('a');
    link.download = `racecourse_extra_${state.prefectureId}_y${state.year}m${state.month}.png`;
    link.href = canvasRef.current.toDataURL('image/png');
    link.click();
    onNotify('スポーツ新聞「号外PNG」(1200×630) を保存しました！');
  };

  const handleCopyClipboard = async () => {
    if (!canvasRef.current) return;
    try {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvasRef.current?.toBlob((b) => resolve(b), 'image/png'),
      );
      if (!blob || !navigator.clipboard || typeof ClipboardItem === 'undefined') {
        onNotify('このブラウザ環境では画像コピーに非対応のため、PNG保存をご利用ください。');
        return;
      }
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      onNotify('号外PNG画像をクリップボードにコピーしました！Xにそのまま貼り付け可能です。');
    } catch {
      onNotify('クリップボードへのコピーに失敗しました。PNG保存をご利用ください。');
    }
  };

  const handleShareToX = () => {
    const racePart = latest
      ? `直近メイン「${latest.raceName}」は${latest.winnerName}が制覇！`
      : `いよいよ日本の第11の競馬場が開業！`;
    const text = `【号外】${pref.name}に新設した「${state.trackName}」（JRA認定 ${state.accreditation.total}pt・${milestone.tierName}）を経営中！${racePart}\nhttps://yohaku-labo.github.io/racecourse-manager/\n#RACECOURSE_MANAGER #競馬場経営`;
    const url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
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

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
          <button type="button" className="btn btn-brass" onClick={handleDownloadPng}>
            💾 号外PNGを保存 (1200×630)
          </button>
          <button type="button" className="btn btn-turf" onClick={handleCopyClipboard}>
            📋 画像をクリップボードにコピー
          </button>
          <button type="button" className="btn btn-outline" onClick={handleShareToX}>
            𝕏 X (Twitter) で号外をシェア
          </button>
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
