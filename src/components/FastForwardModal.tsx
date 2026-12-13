import React, { useState } from 'react';
import type { FastForwardMode, FastForwardOptions, FastForwardReport } from '../engine/simulationEngine';
import type { GameState } from '../types/game';
import { ModalPortal } from './ModalPortal';

interface FastForwardModalProps {
  open: boolean;
  state: GameState;
  lastReport: FastForwardReport | null;
  onRun: (mode: FastForwardMode, options: FastForwardOptions) => void;
  onClose: () => void;
}

export const FastForwardModal: React.FC<FastForwardModalProps> = ({
  open,
  state,
  lastReport,
  onRun,
  onClose,
}) => {
  const [targetYear, setTargetYear] = useState<number>(state.month >= 10 ? state.year + 1 : state.year);
  const [targetMonth, setTargetMonth] = useState<number>((state.month % 12) + 1);
  const [stopOnCrisis, setStopOnCrisis] = useState<boolean>(true);
  const [stopOnMilestone, setStopOnMilestone] = useState<boolean>(true);
  const [autoShiftRail, setAutoShiftRail] = useState<boolean>(true);

  if (!open) return null;

  const opts: FastForwardOptions = {
    stopOnCrisis,
    stopOnMilestone,
    autoShiftRail,
  };

  return (
    <ModalPortal>
    <div className="modal-backdrop">
      <div className="modal-window" style={{ maxWidth: 540 }}>
        <div className="modal-head">
          <div>
            <div className="mono" style={{ fontSize: 10, color: '#c49d40', letterSpacing: '0.08em' }}>
              SCHEDULE FAST-FORWARD
            </div>
            <h2 style={{ margin: '2px 0 0', fontSize: 15, fontWeight: 900, color: '#ffffff' }}>
              指定日までおまかせ進行（自動開催決済・危機安全停止付き）
            </h2>
          </div>
          <button type="button" className="btn btn-turf" onClick={onClose}>
            閉じる
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: 12 }}>
          <div
            style={{
              background: '#08140e',
              border: '1px solid #284c39',
              padding: '8px 12px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <span style={{ color: '#9cb8a8' }}>現在の日程</span>
            <strong className="mono" style={{ color: '#fde68a', fontSize: 14 }}>
              {state.year}年目 {state.month}月 第{state.week}週
            </strong>
          </div>

          <div>
            <div style={{ fontWeight: 800, color: '#fde68a', marginBottom: 6 }}>ワンクリック進行</div>
            <div className="grid-3">
              <button
                type="button"
                className="btn btn-turf"
                onClick={() => onRun({ kind: 'next_meeting' }, opts)}
              >
                ▶ 次の開催日へ
              </button>
              <button
                type="button"
                className="btn btn-turf"
                onClick={() => onRun({ kind: 'next_graded' }, opts)}
              >
                🏆 次の重賞日へ
              </button>
              <button
                type="button"
                className="btn btn-turf"
                onClick={() => onRun({ kind: 'next_month_first' }, opts)}
              >
                📅 翌月1日(第1週)へ
              </button>
            </div>
          </div>

          <div style={{ background: '#08140e', border: '1px solid #284c39', padding: 10 }}>
            <div style={{ fontWeight: 800, color: '#fde68a', marginBottom: 8 }}>指定年月（1日／第1週）まで進める</div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <select
                value={targetYear}
                onChange={(e) => setTargetYear(Number(e.target.value))}
                className="mono"
                style={{
                  background: '#12291c',
                  border: '1px solid #386b4f',
                  color: '#ffffff',
                  padding: '6px 10px',
                  fontWeight: 700,
                }}
              >
                {Array.from({ length: 6 }, (_, i) => state.year + i).map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}年目
                  </option>
                ))}
              </select>

              <select
                value={targetMonth}
                onChange={(e) => setTargetMonth(Number(e.target.value))}
                className="mono"
                style={{
                  background: '#12291c',
                  border: '1px solid #386b4f',
                  color: '#ffffff',
                  padding: '6px 10px',
                  fontWeight: 700,
                }}
              >
                {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                  <option key={m} value={m}>
                    {m}月1日
                  </option>
                ))}
              </select>

              <button
                type="button"
                className="btn btn-brass"
                style={{ flex: 1 }}
                onClick={() => onRun({ kind: 'target_ym', targetYear, targetMonth }, opts)}
              >
                ⏩ 指定年月まで進める
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, color: '#d5e6dc' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={stopOnCrisis}
                onChange={(e) => setStopOnCrisis(e.target.checked)}
              />
              <span>経営資金が警戒ライン（¥300万未満）になったら自動停止</span>
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={stopOnMilestone}
                onChange={(e) => setStopOnMilestone(e.target.checked)}
              />
              <span>新しいJRA認定ランク（150/350/600/850pt）到達時に自動停止</span>
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={autoShiftRail}
                onChange={(e) => setAutoShiftRail(e.target.checked)}
              />
              <span>芝傷み68%以上で自動的に仮柵移動（A→B→C）を実行</span>
            </label>
          </div>

          {lastReport && (
            <div
              style={{
                background: '#06110b',
                border: '1px solid #c49d40',
                padding: 10,
                lineHeight: 1.55,
              }}
            >
              <div style={{ fontWeight: 900, color: '#fde68a' }}>直近の進行レポート</div>
              <div>{lastReport.stopReason}</div>
              <div className="mono" style={{ fontSize: 11, color: '#86efac', marginTop: 4 }}>
                経過: {lastReport.weeksAdvanced}週 / 自動消化: {lastReport.meetingsSettled}開催 / 資金増減:{' '}
                {lastReport.netCashDelta >= 0 ? '+' : ''}¥{lastReport.netCashDelta.toLocaleString()}万
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
    </ModalPortal>
  );
};
