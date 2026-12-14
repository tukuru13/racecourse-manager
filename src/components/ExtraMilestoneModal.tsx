import React, { useEffect, useRef } from 'react';
import { getPrefectureById } from '../data/prefectures';
import { getCurrentMilestone } from '../engine/accreditationEngine';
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

  useEffect(() => {
    if (!payload) return;
    const draw = () => {
      if (canvasRef.current) {
        renderExtraNewspaperCanvas(canvasRef.current, state, payload.edition);
      }
    };
    ensureDioramaImage(draw);
    draw();
  }, [payload, state]);

  if (!payload) return null;

  const pref = getPrefectureById(state.prefectureId);
  const milestone = getCurrentMilestone(state.accreditation.total);

  const handleDownload = () => {
    if (!canvasRef.current) return;
    const link = document.createElement('a');
    link.download = `racecourse_extra_${payload.id}_y${state.year}m${state.month}.png`;
    link.href = canvasRef.current.toDataURL('image/png');
    link.click();
    onNotify('記念号外PNG（1200×630）を保存しました！');
  };

  const handleShareX = () => {
    const text = `【号外発行！】${payload.headline}｜${pref.name}「${state.trackName}」（JRA認定${state.accreditation.total}pt・${milestone.tierName}）\nhttps://yohaku-labo.github.io/racecourse-manager/\n#RACECOURSE_MANAGER #競馬場経営`;
    window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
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

          <div className="modal-footer">
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-brass" onClick={handleDownload}>
                📥 号外PNGを保存
              </button>
              <button type="button" className="btn btn-turf" onClick={handleShareX}>
                𝕏 Xでシェア
              </button>
            </div>
            <button type="button" className="btn btn-turf" onClick={onClose}>
              競馬場へ戻る
            </button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
};
