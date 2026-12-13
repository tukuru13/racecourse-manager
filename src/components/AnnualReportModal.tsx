import React from 'react';
import type { AnnualGoalTarget, AnnualSettlementReport } from '../types/game';
import { ModalPortal } from './ModalPortal';
import { formatManYen } from './PersistentHudAndNav';
import { SecretaryAvatar } from './SecretaryAvatar';

interface AnnualReportModalProps {
  report: AnnualSettlementReport | null;
  nextYearGoals?: AnnualGoalTarget;
  onClose: () => void;
}

const RANK_STYLE: Record<AnnualSettlementReport['rank'], { bg: string; color: string; border: string }> = {
  S: { bg: '#78350f', color: '#fef08a', border: '#facc15' },
  A: { bg: '#1e3a8a', color: '#fef08a', border: '#60a5fa' },
  B: { bg: '#14532d', color: '#bbf7d0', border: '#4ade80' },
  C: { bg: '#334155', color: '#e2e8f0', border: '#94a3b8' },
  D: { bg: '#7f1d1d', color: '#fecaca', border: '#f87171' },
};

export const AnnualReportModal: React.FC<AnnualReportModalProps> = ({
  report,
  nextYearGoals,
  onClose,
}) => {
  if (!report) return null;

  const rs = RANK_STYLE[report.rank];
  const profitOk = report.actualProfitMan >= report.goals.profitTargetMan;
  const attOk = report.actualAttendance >= report.goals.attendanceTarget;
  const wearOk = report.actualAvgWear <= report.goals.maxAvgWearTarget;

  return (
    <ModalPortal>
    <div className="modal-backdrop">
      <div className="modal-window" style={{ maxWidth: 620 }}>
        <div className="modal-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <SecretaryAvatar mood={report.rank === 'S' || report.rank === 'A' ? 'excited' : report.rank === 'D' ? 'alert' : 'smile'} size={42} />
            <div>
              <div className="mono" style={{ fontSize: 10.5, color: '#fde68a', fontWeight: 900 }}>
                ANNUAL FINANCIAL REVIEW // {report.year}年目 年度決算レポート
              </div>
              <h3 style={{ margin: 0, fontSize: 17 }}>
                運営秘書ロボ・年度経営評価（達成 {report.achievedCount} / 3 項目）
              </h3>
            </div>
          </div>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {/* S〜D ランク特大評価 */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 16,
              background: '#0b1c13',
              border: `2px solid ${rs.border}`,
              padding: '12px 16px',
              color: '#f3efe4',
            }}
          >
            <div
              className="mono"
              style={{
                width: 72,
                height: 72,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 44,
                fontWeight: 900,
                background: rs.bg,
                color: rs.color,
                border: `3px solid ${rs.border}`,
                flexShrink: 0,
              }}
            >
              {report.rank}
            </div>
            <div>
              <div style={{ fontSize: 14, fontWeight: 900, color: '#fde68a' }}>
                {report.year}年目 総合経営ランク：{report.rank} 評価
              </div>
              <div style={{ fontSize: 12, color: '#e2e8f0', marginTop: 4, lineHeight: 1.5 }}>
                {report.summary}
              </div>
              {report.taxPaidMan > 0 && (
                <div className="mono" style={{ fontSize: 11.5, color: '#fca5a5', fontWeight: 800, marginTop: 4 }}>
                  🏛 国庫納付金・法人税（年間純利益の35%）：-{formatManYen(report.taxPaidMan)}
                </div>
              )}
              {(report.bonusCashMan > 0 || report.bonusWalletMan > 0) && (
                <div className="mono" style={{ fontSize: 11.5, color: '#86efac', fontWeight: 800, marginTop: 4 }}>
                  🎁 達成奨励金：経営資金 +{formatManYen(report.bonusCashMan)} ／ オーナー私財 +{formatManYen(report.bonusWalletMan)}
                </div>
              )}
            </div>
          </div>

          {/* 3項目の目標達成チェック */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {[
              {
                ok: profitOk,
                label: '① 年間営業純利益',
                actual: `${report.actualProfitMan >= 0 ? '+' : ''}${formatManYen(report.actualProfitMan)}`,
                target: `目標 +${formatManYen(report.goals.profitTargetMan)}`,
              },
              {
                ok: attOk,
                label: '② 年間総来場者数',
                actual: `${report.actualAttendance.toLocaleString()}人`,
                target: `目標 ${report.goals.attendanceTarget.toLocaleString()}人`,
              },
              {
                ok: wearOk,
                label: '③ 年間平均芝傷み（馬場品質）',
                actual: `${report.actualAvgWear}%`,
                target: `目標 ${report.goals.maxAvgWearTarget}%以下`,
              },
            ].map((row) => (
              <div
                key={row.label}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '7px 10px',
                  background: row.ok ? '#ecfdf5' : '#fef2f2',
                  border: row.ok ? '1px solid #86efac' : '1px solid #fca5a5',
                  fontSize: 12,
                }}
              >
                <span style={{ fontWeight: 800, color: '#111827' }}>
                  {row.ok ? '✅' : '❌'} {row.label}
                </span>
                <span className="mono" style={{ fontWeight: 900, color: row.ok ? '#14532d' : '#991b1b' }}>
                  {row.actual} <span style={{ fontSize: 11, color: '#475569' }}>（{row.target}）</span>
                </span>
              </div>
            ))}
          </div>

          {/* 新年度の年間目標（3項目） */}
          {nextYearGoals && (
            <div style={{ background: '#f8fafc', border: '1.5px solid #cbd5e1', padding: '10px 12px', fontSize: 11.5 }}>
              <div style={{ fontWeight: 900, color: '#0f172a', marginBottom: 4 }}>
                🎯 {nextYearGoals.year}年目の新・年間経営目標（3項目）
              </div>
              <div className="mono" style={{ color: '#334155', lineHeight: 1.6 }}>
                ・年間営業純利益：+{formatManYen(nextYearGoals.profitTargetMan)} 以上<br />
                ・年間総来場者数：{nextYearGoals.attendanceTarget.toLocaleString()}人 以上<br />
                ・年間平均芝傷み：{nextYearGoals.maxAvgWearTarget}% 以下を維持
              </div>
            </div>
          )}
        </div>
        <div className="modal-footer" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-brass" onClick={onClose}>
            新年度（{report.year + 1}年目 1月）をスタート ▶
          </button>
        </div>
      </div>
    </div>
    </ModalPortal>
  );
};
