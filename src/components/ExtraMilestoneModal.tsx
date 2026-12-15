import React, { useEffect, useRef } from 'react';
import { getPrefectureById } from '../data/prefectures';
import { ensureDioramaImage } from '../renderers/dioramaRenderer';
import {
  type NewspaperEditionMode,
  renderExtraNewspaperCanvas,
} from '../renderers/extraNewspaperRenderer';
import type { GameState } from '../types/game';
import { ModalPortal } from './ModalPortal';

export interface ExtraMilestonePayload {
  id: string;
  headline: string;
  subtext: string;
  edition: NewspaperEditionMode;
}

interface ExtraMilestoneModalProps {
  payload: ExtraMilestonePayload | null;
  state: GameState;
  onNotify: (msg: string) => void;
  onClose: () => void;
}

export const ExtraMilestoneModal: React.FC<ExtraMilestoneModalProps> = ({
  payload,
  state,
  onNotify,
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cachedBlobRef = useRef<Blob | null>(null);
  const cachedFileRef = useRef<File | null>(null);

  useEffect(() => {
    if (!payload) return;
    const draw = () => {
      if (!canvasRef.current) return;
      renderExtraNewspaperCanvas(canvasRef.current, state, payload.edition);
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
  }, [payload, state]);

  if (!payload) return null;

  const pref = getPrefectureById(state.prefectureId);
  const latest = state.history[0] ?? null;

  const handleDownload = () => {
    if (!canvasRef.current) return;
    const link = document.createElement('a');
    link.download = `racecourse-extra_${payload.id}_y${state.year}m${state.month}.png`;
    link.href = canvasRef.current.toDataURL('image/png');
    link.click();
    onNotify('記念号外PNG（1200×630）を保存しました！');
  };

  const handleCopy = async () => {
    const blob = cachedBlobRef.current;
    if (!blob || !navigator.clipboard || typeof ClipboardItem === 'undefined') {
      handleDownload();
      return;
    }
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      onNotify('号外PNG画像をクリップボードにコピーしました！');
    } catch {
      handleDownload();
    }
  };

  const handleShareWithImage = async () => {
    const racePart = latest ? `${latest.raceName} ${latest.winnerName}V！` : payload.headline;
    const shareText = `【号外】${state.trackName}（${pref.name}）${racePart} #RACECOURSE_MANAGER https://yohaku-labo.github.io/racecourse-manager/`.slice(0, 140);
    const file = cachedFileRef.current;
    const blob = cachedBlobRef.current;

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

    let copied = false;
    if (blob && navigator.clipboard && typeof ClipboardItem !== 'undefined') {
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        copied = true;
      } catch {
        copied = false;
      }
    }
    if (!copied) handleDownload();
    window.open(`https://x.com/intent/tweet?text=${encodeURIComponent(shareText)}`, '_blank', 'noopener,noreferrer');
    onNotify(
      copied
        ? '画像をコピーしました！投稿画面で貼り付け（Ctrl+V / ⌘V）してください'
        : '画像を保存しました！X投稿画面に添付してシェアしてください',
    );
  };

  return (
    <ModalPortal>
      <div className="modal-backdrop" onClick={onClose}>
        <div className="modal-window" style={{ maxWidth: 820 }} onClick={(e) => e.stopPropagation()}>
          <div className="modal-head" style={{ gap: 10, alignItems: 'flex-start' }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="mono" style={{ fontSize: 10.5, color: '#facc15', fontWeight: 900 }}>
                BREAKING EXTRA EDITION // 歴史的節目達成！
              </div>
              <h3 style={{ margin: '2px 0 0', fontSize: 15, color: '#ffffff', lineHeight: 1.35, wordBreak: 'keep-all', overflowWrap: 'anywhere' }}>
                📰 号外新聞発行 — {payload.headline}
              </h3>
            </div>
            <button
              type="button"
              className="btn btn-turf"
              style={{ minHeight: 28, padding: '4px 12px', whiteSpace: 'nowrap', flexShrink: 0 }}
              onClick={onClose}
            >
              閉じる
            </button>
          </div>

          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontSize: 12, color: '#d1fae5', lineHeight: 1.5 }}>{payload.subtext}</div>
            <div style={{ background: '#d9d2c3', padding: 8, border: '1px solid #c49d40' }}>
              <canvas
                ref={canvasRef}
                width={1200}
                height={630}
                style={{ width: '100%', height: 'auto', display: 'block' }}
              />
            </div>
          </div>

          <div className="modal-footer" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}>
            <button type="button" className="btn btn-brass" style={{ width: '100%' }} onClick={handleShareWithImage}>
              📤 画像付きでシェア
            </button>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <button type="button" className="btn btn-turf" onClick={handleDownload}>
                💾 画像を保存
              </button>
              <button type="button" className="btn btn-turf" onClick={handleCopy}>
                📋 画像をコピー
              </button>
            </div>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
};
