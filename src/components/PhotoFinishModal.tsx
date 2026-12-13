import React, { useEffect, useRef, useState } from 'react';
import { formatFinishClock, formatMarginFromSec, type LiveRunner } from '../engine/racePhysicsEngine';
import { renderSlitPhotoFinish, type SlitToneMode } from '../renderers/photoFinishRenderer';
import { ModalPortal } from './ModalPortal';

interface PhotoFinishModalProps {
  open: boolean;
  orderedRunners: LiveRunner[];
  raceTitle: string;
  animateReveal: boolean;
  onClose: () => void;
}

export const PhotoFinishModal: React.FC<PhotoFinishModalProps> = ({
  open,
  orderedRunners,
  raceTitle,
  animateReveal,
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [tone, setTone] = useState<SlitToneMode>('sepia');
  const [scanProgress, setScanProgress] = useState<number>(animateReveal ? 0.05 : 1);

  useEffect(() => {
    if (!open) return;
    if (!animateReveal) {
      setScanProgress(1);
      return;
    }

    setScanProgress(0.05);
    let raf = 0;
    const start = performance.now();
    const duration = 780;

    const step = (now: number) => {
      const p = Math.min(1, 0.05 + ((now - start) / duration) * 0.95);
      setScanProgress(p);
      if (p < 1) {
        raf = requestAnimationFrame(step);
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [open, animateReveal]);

  useEffect(() => {
    if (!open || !canvasRef.current || orderedRunners.length < 2) return;
    renderSlitPhotoFinish(canvasRef.current, orderedRunners, raceTitle, scanProgress, tone);
  }, [open, orderedRunners, raceTitle, scanProgress, tone]);

  if (!open || orderedRunners.length < 2) return null;

  const first = orderedRunners[0];
  const second = orderedRunners[1];
  const diffSec = Math.max(0, second.finishTimeSec - first.finishTimeSec);
  const marginLabel = formatMarginFromSec(diffSec);
  const isJudging = scanProgress < 1;

  return (
    <ModalPortal>
    <div className="modal-backdrop">
      <div className="modal-window" style={{ maxWidth: 720 }}>
        <div className="modal-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span
              className="tag-pill mono"
              style={{
                background: isJudging ? '#d97706' : '#b41e1e',
                color: '#ffffff',
                padding: '3px 8px',
              }}
            >
              {isJudging ? 'スリット走査判定中…' : '写真判定・確定'}
            </span>
            <strong style={{ color: '#fde68a', fontSize: 13 }}>
              JRA SLIT-CAMERA PHOTO FINISH — {raceTitle}
            </strong>
          </div>

          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className="btn btn-turf"
              style={{ minHeight: 28, padding: '3px 9px', fontSize: 11 }}
              onClick={() => setTone(tone === 'sepia' ? 'mono' : 'sepia')}
            >
              色調: {tone === 'sepia' ? 'セピア印画' : 'モノクロ白黒'}
            </button>
            <button type="button" className="btn btn-brass" style={{ minHeight: 28, padding: '3px 11px' }} onClick={onClose}>
              閉じる
            </button>
          </div>
        </div>

        <div className="modal-body" style={{ background: '#09120d', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ border: '2px solid #3f382c', background: '#14110c' }}>
            <canvas
              ref={canvasRef}
              width={660}
              height={232}
              className="pixel-canvas"
              style={{ width: '100%', height: 'auto', display: 'block' }}
            />
          </div>

          <div
            style={{
              background: '#0e2016',
              border: '1px solid #2e5640',
              padding: '9px 12px',
              fontSize: 12,
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8,
            }}
          >
            {isJudging ? (
              <span style={{ color: '#fde68a', fontWeight: 800 }}>
                決勝線スリットフィルムを走査しています…
              </span>
            ) : (
              <>
                <div>
                  1着 <strong style={{ color: '#fde68a' }}>{first.entry.waku}番 {first.entry.name}</strong>（{formatFinishClock(first.finishTimeSec)}）
                  {' ／ '}
                  2着 <strong>{second.entry.waku}番 {second.entry.name}</strong>
                </div>
                <div className="mono" style={{ color: '#86efac', fontWeight: 900 }}>
                  着差：{marginLabel}（{diffSec.toFixed(3)}秒差）
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
    </ModalPortal>
  );
};
