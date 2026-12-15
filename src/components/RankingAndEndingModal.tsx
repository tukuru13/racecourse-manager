import React, { useState } from 'react';
import { computeNationalRanking } from '../engine/rankingEngine';
import type { GameState, TenYearEndingResult } from '../types/game';
import { ModalPortal } from './ModalPortal';

interface NationalRankingModalProps {
  open: boolean;
  state: GameState;
  onClose: () => void;
}

function formatOkuMan(man: number): string {
  if (man >= 10000) return `${(man / 10000).toFixed(1)}億円`;
  return `${man.toLocaleString()}万円`;
}

export const NationalRankingModal: React.FC<NationalRankingModalProps> = ({ open, state, onClose }) => {
  const [sortBy, setSortBy] = useState<'attendance' | 'handle'>('attendance');
  if (!open) return null;

  const rk = computeNationalRanking(state);
  const rows = sortBy === 'attendance' ? rk.byAttendance : rk.byHandle;
  const curRank = sortBy === 'attendance' ? rk.attendanceRank : rk.handleRank;
  const nextAbove = curRank > 1 ? rows[curRank - 2] : null;
  const gapAttendance = nextAbove ? Math.max(1, nextAbove.annualAttendance - rk.playerEntry.annualAttendance) : 0;
  const gapHandleMan = nextAbove ? Math.max(1, nextAbove.annualHandleMan - rk.playerEntry.annualHandleMan) : 0;

  return (
    <ModalPortal>
      <div className="modal-backdrop" onClick={onClose}>
        <div className="modal-window" style={{ maxWidth: 760 }} onClick={(e) => e.stopPropagation()}>
          <div className="modal-head" style={{ gap: 10 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="mono" style={{ fontSize: 10, color: '#facc15', fontWeight: 900 }}>
                2025 JRA BENCHMARK // NATIONAL 11-TRACK RANKING &amp; 10-YEAR CHALLENGE
              </div>
              <h3 style={{ margin: '2px 0 0', fontSize: 16, color: '#ffffff' }}>
                🏆 全国11場ランキング（{rk.remainingLabel} ／ 最高 {rk.bestRank}位）
              </h3>
            </div>
            <button
              type="button"
              className="btn btn-turf"
              style={{ whiteSpace: 'nowrap', flexShrink: 0, minHeight: 28, padding: '4px 12px' }}
              onClick={onClose}
            >
              閉じる
            </button>
          </div>

          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div
              style={{
                background: '#0b2216',
                border: '1px solid #c49d40',
                padding: '8px 10px',
                fontSize: 11.5,
                color: '#d1fae5',
                lineHeight: 1.5,
              }}
            >
              {nextAbove ? (
                <div style={{ color: '#fef08a', fontWeight: 900, marginBottom: 4 }}>
                  🔥 次の順位（{curRank - 1}位 {nextAbove.name}）まで：
                  {sortBy === 'attendance'
                    ? `あと ${gapAttendance.toLocaleString()}人！`
                    : `あと ${formatOkuMan(gapHandleMan)}！`}
                </div>
              ) : (
                <div style={{ color: '#fef08a', fontWeight: 900, marginBottom: 4 }}>
                  👑 現在 全国第1位を独走中！
                </div>
              )}
              <strong style={{ color: '#fde68a' }}>🎯 10年チャレンジ達成基準（10年目12月最終週決着）</strong>
              <br />
              ・<strong>RANK S（伝説の聖地）</strong>：国際GI認定（850pt）＆ 全国TOP3（入場者数または年間売上）
              <br />
              ・<strong>RANK A〜B（名門競馬場）</strong>：GI認定（600pt以上）＆ 全国7位以内
            </div>

            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className={`btn ${sortBy === 'attendance' ? 'btn-brass' : 'btn-turf'}`}
                style={{ flex: 1 }}
                onClick={() => setSortBy('attendance')}
              >
                👥 年間入場者数（現在 {rk.attendanceRank}位）
              </button>
              <button
                type="button"
                className={`btn ${sortBy === 'handle' ? 'btn-brass' : 'btn-turf'}`}
                style={{ flex: 1 }}
                onClick={() => setSortBy('handle')}
              >
                💴 年間馬券総売上（現在 {rk.handleRank}位）
              </button>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table className="jra-table" style={{ background: '#ffffff', color: '#111111' }}>
                <thead>
                  <tr>
                    <th style={{ width: 42, textAlign: 'center' }}>順位</th>
                    <th>競馬場</th>
                    <th style={{ textAlign: 'right' }}>年間累計来場</th>
                    <th style={{ textAlign: 'right' }}>1日平均</th>
                    <th style={{ textAlign: 'right' }}>年間売上目安</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((track, idx) => (
                    <tr
                      key={track.id}
                      style={{
                        background: track.isPlayer ? '#fef9c3' : idx < 3 ? '#f0fdf4' : undefined,
                        fontWeight: track.isPlayer ? 900 : 600,
                      }}
                    >
                      <td className="mono" style={{ textAlign: 'center', fontWeight: 900, color: idx < 3 ? '#b41e1e' : '#111111' }}>
                        {idx + 1}位
                      </td>
                      <td>
                        {track.isPlayer ? `★ ${track.name}（自場）` : track.name}
                      </td>
                      <td className="mono" style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        {track.annualAttendance.toLocaleString()}人
                      </td>
                      <td className="mono" style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        {track.dailyAvgAttendance.toLocaleString()}人
                      </td>
                      <td className="mono" style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        {formatOkuMan(track.annualHandleMan)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
};

interface TenYearEndingModalProps {
  ending: TenYearEndingResult | null;
  state: GameState;
  onContinueEndless: () => void;
  onOpenExtraNewspaper: () => void;
  onRestartNewGame: () => void;
}

export const TenYearEndingModal: React.FC<TenYearEndingModalProps> = ({
  ending,
  state,
  onContinueEndless,
  onOpenExtraNewspaper,
  onRestartNewGame,
}) => {
  if (!ending) return null;

  const isGameOver = ending.rank === 'GAME_OVER';

  return (
    <ModalPortal>
      <div className="modal-backdrop">
        <div className="modal-window" style={{ maxWidth: 680 }}>
          <div
            className="modal-head"
            style={{
              background: isGameOver ? '#450a0a' : ending.rank === 'S' ? '#422006' : '#0b2216',
              borderBottom: '2px solid #c49d40',
            }}
          >
            <div>
              <div className="mono" style={{ fontSize: 10.5, color: '#facc15', fontWeight: 900 }}>
                10-YEAR CHALLENGE FINAL EVALUATION // {state.trackName}
              </div>
              <h2 style={{ margin: '3px 0 0', fontSize: 18, color: '#ffffff' }}>{ending.title}</h2>
            </div>
          </div>

          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <p style={{ margin: 0, fontSize: 13, color: '#f3efe4', lineHeight: 1.65 }}>{ending.summary}</p>

            <div className="grid-2" style={{ gap: 8 }}>
              <div style={{ background: '#091810', border: '1px solid #2b543e', padding: 10 }}>
                <div style={{ fontSize: 10.5, color: '#86efac' }}>最終 JRA認定スコア</div>
                <div className="mono" style={{ fontSize: 20, fontWeight: 900, color: '#fde68a' }}>
                  {ending.finalAccreditation} / 1000pt
                </div>
              </div>
              <div style={{ background: '#091810', border: '1px solid #2b543e', padding: 10 }}>
                <div style={{ fontSize: 10.5, color: '#86efac' }}>全国11場 最高ランク</div>
                <div className="mono" style={{ fontSize: 20, fontWeight: 900, color: '#fde68a' }}>
                  全国 {ending.bestRank}位（来場{ending.attendanceRank}位 / 売上{ending.handleRank}位）
                </div>
              </div>
            </div>
          </div>

          <div className="modal-footer" style={{ flexWrap: 'wrap', gap: 8 }}>
            <button type="button" className="btn btn-turf" onClick={onOpenExtraNewspaper}>
              📰 10年総括・号外PNGを出力
            </button>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-turf" onClick={onRestartNewGame}>
                🔄 新規開業で再挑戦
              </button>
              <button type="button" className="btn btn-brass" onClick={onContinueEndless}>
                ▶ エンドレスモードで継続する
              </button>
            </div>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
};
