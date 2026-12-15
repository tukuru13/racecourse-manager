import React, { useState } from 'react';
import {
  ADMISSION_PLANS,
  DIVIDEND_POLICIES,
  FACILITY_MASTERS,
  OWNER_MONUMENTS,
  TURF_POLICIES,
} from '../data/presetsAndMaster';
import {
  type ActiveMeetingProgram,
  BANK_LOAN_PLANS,
  calculateMeetingPL,
  calculateTotalFixedMaintenance,
  canRequestBridgeLoan,
  getFacilityUpgradeCost,
  getFinancialAlertLevel,
  getMaxBridgeLoanMan,
} from '../engine/economyEngine';
import type {
  AdmissionPlanId,
  CourseConfig,
  DividendPolicyId,
  GameState,
  StraightLength,
  TrackDirection,
  TurfPolicyId,
} from '../types/game';
import { formatManYen } from './PersistentHudAndNav';

interface FacilitiesFinanceViewProps {
  state: GameState;
  program: ActiveMeetingProgram;
  onUpgradeFacility: (facilityId: string) => void;
  onBuildMonument: (monumentId: string) => void;
  onInjectWallet: (amountMan: number) => void;
  onRequestBridgeLoan: () => void;
  onTakeBankLoan: (planId: string) => void;
  onRepayBankLoanEarly: () => void;
  onChangeDividend: (policy: DividendPolicyId) => void;
  onChangeAdmission: (plan: AdmissionPlanId) => void;
  onChangeTurfPolicy: (policy: TurfPolicyId) => void;
  onRenovateCourse: (patch: Partial<CourseConfig>, costMan: number, label: string) => void;
}

const FACILITY_VISUAL_LABELS: Record<string, string> = {
  main_stand: '外観反映：Lv.2で地方重賞期(Stage2)／Lv.3で国際GI聖地期(Stage3)＋ナイター照明点灯',
  gourmet_street: '外観反映：スタンド前＆右上広場の観客ドット密度・賑わいが段階アップ',
  transit_gate: '外観反映：スタンド前・広場の来場客密度が大幅増加',
  drainage_turf: '外観反映：芝の緑の鮮やかさUP＆傷み褪色・雨天水たまり軽減',
  turf_vision: '外観反映：コース下部ステータス表示・場内演出を強化',
  paddock_media: '外観反映：中継カメラ演出＆全国ネット配分を強化',
  intl_quarantine: '外観反映：国際GI開催・海外馬招聘を解禁',
};

export const FacilitiesFinanceView: React.FC<FacilitiesFinanceViewProps> = ({
  state,
  program,
  onUpgradeFacility,
  onBuildMonument,
  onInjectWallet,
  onRequestBridgeLoan,
  onTakeBankLoan,
  onRepayBankLoanEarly,
  onChangeDividend,
  onChangeAdmission,
  onChangeTurfPolicy,
  onRenovateCourse,
}) => {
  const [mobileSeg, setMobileSeg] = useState<'finance' | 'facilities' | 'course'>('finance');
  const alertLevel = getFinancialAlertLevel(state.cash);
  const pl = state.lastPL ?? calculateMeetingPL(state, program);
  const fixedTotal = calculateTotalFixedMaintenance(state.facilityLevels);
  const ownerLv = state.npcs.owner.intimacyLv;
  const maxBridgeLoan = getMaxBridgeLoanMan(ownerLv);

  return (
    <div>
      {/* 債務超過・経営再建警告バナー */}
      {(alertLevel === 'insolvent' || alertLevel === 'danger') && (
        <div className="crisis-banner">
          <div>
            <div style={{ fontWeight: 900, fontSize: 14 }}>
              {alertLevel === 'insolvent'
                ? '🚨 【経営再建警告】法人キャッシュが債務超過（マイナス）に転落しています！'
                : '⚠ 【資金ショート警戒】経営資金が危険水域（¥350万未満）です！'}
            </div>
            <div style={{ fontSize: 12, marginTop: 2 }}>
              オーナー私財からの緊急増資、または大物馬主・黒川龍之介からの無利子つなぎ融資で経営を立て直してください。
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-brass"
              disabled={state.wallet <= 0}
              onClick={() => onInjectWallet(state.wallet)}
            >
              私財全額を緊急増資 ({formatManYen(state.wallet)})
            </button>
            <button
              type="button"
              className="btn btn-outline"
              disabled={!canRequestBridgeLoan(state)}
              onClick={onRequestBridgeLoan}
            >
              {state.ownerBridgeDebt > 0
                ? `返済中（残債 ${formatManYen(state.ownerBridgeDebt)}）`
                : state.cash >= 300
                  ? 'つなぎ融資（¥300万未満時のみ）'
                  : `大物馬主 無利子つなぎ融資 (+${formatManYen(maxBridgeLoan)})`}
            </button>
          </div>
        </div>
      )}

      {/* スマホ専用：3セグメント切替（資金・財務 / 設備投資 / コース改修） */}
      <div className="mobile-only mobile-seg-bar" style={{ marginBottom: 10 }}>
        {(
          [
            { id: 'finance', label: '💰 資金・財務' },
            { id: 'facilities', label: '🏗️ 設備投資' },
            { id: 'course', label: '📐 コース改修' },
          ] as const
        ).map((s) => (
          <button
            key={s.id}
            type="button"
            className={`mobile-seg-btn ${mobileSeg === s.id ? 'active' : ''}`}
            onClick={() => setMobileSeg(s.id)}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* 二層資金システム（競馬場経営資金 vs オーナー私財） */}
      <div className={`program-sheet ${mobileSeg !== 'finance' ? 'mobile-seg-hidden' : ''}`}>
        <div className="sheet-header">
          <div>
            <h2 className="sheet-title">二層資金システム（法人経営資金 ＆ オーナー私財）</h2>
            <div style={{ fontSize: 11, color: '#4e5a53', marginTop: 2 }}>
              黒字開催時の役員報酬と特別・重賞の馬券的中金が「オーナー私財」に蓄積され、緊急増資・VIP交際・記念碑建設に活用できます。
            </div>
          </div>
          <span className="mono" style={{ fontSize: 'clamp(11px, 3vw, 12px)', fontWeight: 900, color: '#b41e1e', whiteSpace: 'nowrap' }}>
            固定維持費: {formatManYen(fixedTotal)}/開催
          </span>
        </div>

        <div className="grid-2">
          <div className="white-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <strong style={{ whiteSpace: 'nowrap', fontSize: 'clamp(12px, 3.2vw, 14px)' }}>
                1. 法人キャッシュ（経営資金）
              </strong>
              <span
                className="mono"
                style={{
                  fontSize: 'clamp(14px, 4vw, 17px)',
                  fontWeight: 900,
                  color: state.cash < 0 ? '#b41e1e' : '#123c27',
                  whiteSpace: 'nowrap',
                }}
              >
                {formatManYen(state.cash)}
              </span>
            </div>

            <div style={{ fontSize: 11, color: '#475569' }}>
              大物馬主つなぎ融資残債:{' '}
              <strong className="mono" style={{ color: state.ownerBridgeDebt > 0 ? '#b41e1e' : '#123c27', whiteSpace: 'nowrap' }}>
                {formatManYen(state.ownerBridgeDebt)}
              </strong>
              {state.ownerBridgeDebt > 0 && `（黒字開催から上限 ${formatManYen(state.repayPerMeeting)} ずつ自動返済）`}
            </div>

            {/* 経営財務チャート（明確な ¥0 基準線から黒字上向き緑・赤字下向き赤の棒グラフ ＋ キャッシュ残高折れ線） */}
            {(() => {
              const cashPts = state.cashHistory.slice(-12);
              const plBars = state.history.slice(0, 12).reverse();
              const W = 320;
              const H = 122;
              const padL = 46;
              const padR = 36;
              const padT = 12;
              const padB = 18;
              const plotW = W - padL - padR;
              const plotH = H - padT - padB;

              const minCash = Math.min(0, ...cashPts, -200);
              const maxCash = Math.max(5000, ...cashPts);
              const cashSpan = Math.max(500, maxCash - minCash);
              const cashY = (v: number) => padT + plotH - ((v - minCash) / cashSpan) * plotH;

              const maxAbsPl = Math.max(400, ...plBars.map((b) => Math.abs(b.operatingProfit)));
              const zeroPlY = padT + plotH * 0.56;
              const maxBarUp = zeroPlY - padT - 4;
              const maxBarDown = padT + plotH - zeroPlY - 4;

              const linePoints =
                cashPts.length >= 2
                  ? cashPts
                      .map((v, i) => {
                        const x = padL + (i / (cashPts.length - 1)) * plotW;
                        return `${x.toFixed(1)},${cashY(v).toFixed(1)}`;
                      })
                      .join(' ')
                  : '';

              return (
                <div style={{ background: '#07140d', border: '1px solid #264a36', padding: '7px 9px' }}>
                  <div
                    className="mono"
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: 6,
                      fontSize: 10,
                      color: '#cbd5e1',
                      marginBottom: 4,
                    }}
                  >
                    <strong style={{ color: '#fde68a', whiteSpace: 'nowrap' }}>
                      📊 経営財務チャート（直近{Math.max(cashPts.length, plBars.length)}回）
                    </strong>
                    <span style={{ whiteSpace: 'nowrap' }}>
                      <span style={{ color: '#4ade80' }}>▲黒字</span>{' '}
                      <span style={{ color: '#f87171' }}>▼赤字</span>{' '}
                      <span style={{ color: '#facc15' }}>━残高</span>
                    </span>
                  </div>
                  <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 116, display: 'block' }}>
                    {/* 左軸：キャッシュ残高目盛り */}
                    {[maxCash, Math.round((maxCash + minCash) / 2)].map((tickVal, idx) => {
                      const ty = cashY(tickVal);
                      return (
                        <g key={idx}>
                          <line x1={padL} y1={ty} x2={W - padR} y2={ty} stroke="#1a3426" strokeWidth="1" />
                          <text
                            x={padL - 4}
                            y={ty + 3}
                            textAnchor="end"
                            fill="#94a3b8"
                            fontSize="7.5"
                            fontFamily="JetBrains Mono, monospace"
                          >
                            {tickVal >= 10000 ? `${(tickVal / 10000).toFixed(1)}億` : `${tickVal}万`}
                          </text>
                        </g>
                      );
                    })}

                    {/* 収支棒グラフの明確な ¥0 基準線（上向き＝黒字、下向き＝赤字） */}
                    <line
                      x1={padL}
                      y1={zeroPlY}
                      x2={W - padR}
                      y2={zeroPlY}
                      stroke="#94a3b8"
                      strokeDasharray="3 2"
                      strokeWidth="1.2"
                    />
                    <text
                      x={W - padR + 4}
                      y={zeroPlY + 3}
                      textAnchor="start"
                      fill="#cbd5e1"
                      fontSize="7.5"
                      fontWeight="bold"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      損益¥0
                    </text>

                    {/* 開催ごとの黒字(上向き緑)/赤字(下向き赤) 収支棒グラフ（必ず ¥0 基準線から生える） */}
                    {plBars.map((item, i) => {
                      const slotW = plotW / Math.max(1, plBars.length);
                      const bw = Math.max(5, Math.min(14, slotW - 4));
                      const bx = padL + i * slotW + (slotW - bw) / 2;
                      const isPos = item.operatingProfit >= 0;
                      const ratio = Math.min(1, Math.abs(item.operatingProfit) / maxAbsPl);
                      const bh = Math.max(3, ratio * (isPos ? maxBarUp : maxBarDown));
                      return (
                        <g key={item.id}>
                          <rect
                            x={bx}
                            y={isPos ? zeroPlY - bh : zeroPlY}
                            width={bw}
                            height={bh}
                            fill={isPos ? 'rgba(74, 222, 128, 0.72)' : 'rgba(248, 113, 113, 0.78)'}
                          />
                          <text
                            x={bx + bw / 2}
                            y={H - 4}
                            textAnchor="middle"
                            fill="#64748b"
                            fontSize="7.5"
                            fontFamily="JetBrains Mono, monospace"
                          >
                            {item.month}/{item.week}
                          </text>
                        </g>
                      );
                    })}

                    {/* 法人キャッシュ残高 折れ線グラフ */}
                    {linePoints && (
                      <polyline fill="none" stroke="#facc15" strokeWidth="2.2" points={linePoints} />
                    )}
                    {cashPts.length >= 1 && (
                      <circle
                        cx={cashPts.length === 1 ? padL : W - padR}
                        cy={cashY(cashPts[cashPts.length - 1])}
                        r="3"
                        fill="#fef08a"
                        stroke="#07140d"
                        strokeWidth="1"
                      />
                    )}
                  </svg>
                </div>
              );
            })()}

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-turf"
                disabled={state.wallet < 50}
                onClick={() => onInjectWallet(50)}
              >
                私財から +¥50万増資
              </button>
              <button
                type="button"
                className="btn btn-turf"
                disabled={state.wallet < 150}
                onClick={() => onInjectWallet(150)}
              >
                私財から +¥150万増資
              </button>
              <button
                type="button"
                className="btn btn-brass"
                disabled={state.wallet <= 0}
                onClick={() => onInjectWallet(state.wallet)}
              >
                私財全額増資
              </button>
              <button
                type="button"
                className="btn btn-outline"
                disabled={!canRequestBridgeLoan(state)}
                onClick={onRequestBridgeLoan}
                title="経営資金が¥300万未満の危機時のみ利用可能（黒字開催から自動分割返済）"
              >
                {state.ownerBridgeDebt > 0
                  ? `返済中（残債 ${formatManYen(state.ownerBridgeDebt)}）`
                  : state.cash >= 300
                    ? 'つなぎ融資（¥300万未満時のみ）'
                    : `緊急無利子融資 (+${formatManYen(maxBridgeLoan)})`}
              </button>
            </div>
          </div>

          <div className="white-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <strong style={{ whiteSpace: 'nowrap', fontSize: 'clamp(12px, 3.2vw, 14px)' }}>
                2. オーナー私財（役員報酬設定）
              </strong>
              <span
                className="mono"
                style={{
                  fontSize: 'clamp(14px, 4vw, 17px)',
                  fontWeight: 900,
                  color: '#1e3a8a',
                  whiteSpace: 'nowrap',
                }}
              >
                {formatManYen(state.wallet)}
              </span>
            </div>

            <label style={{ fontSize: 11, fontWeight: 800, color: '#123c27' }}>
              黒字開催時の役員報酬（配当方針）：
            </label>
            <select
              value={state.dividendPolicy}
              onChange={(e) => onChangeDividend(e.target.value as DividendPolicyId)}
              style={{ padding: '6px 8px', fontSize: 12, fontWeight: 700, border: '1px solid #8e9b93' }}
            >
              {Object.values(DIVIDEND_POLICIES).map((pol) => (
                <option key={pol.id} value={pol.id}>
                  {pol.label} — {pol.note}
                </option>
              ))}
            </select>

            <div className="grid-2" style={{ marginTop: 2 }}>
              <div>
                <div style={{ fontSize: 11, fontWeight: 800, marginBottom: 3 }}>入場料プラン</div>
                <select
                  value={state.admissionPlan}
                  onChange={(e) => onChangeAdmission(e.target.value as AdmissionPlanId)}
                  style={{ width: '100%', padding: '5px 6px', fontSize: 11, fontWeight: 700 }}
                >
                  {Object.values(ADMISSION_PLANS).map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <div style={{ fontSize: 11, fontWeight: 800, marginBottom: 3 }}>芝養生方針</div>
                <select
                  value={state.turf.policy}
                  onChange={(e) => onChangeTurfPolicy(e.target.value as TurfPolicyId)}
                  style={{ width: '100%', padding: '5px 6px', fontSize: 11, fontWeight: 700 }}
                >
                  {Object.values(TURF_POLICIES).map((tp) => (
                    <option key={tp.id} value={tp.id}>
                      {tp.label} (¥{tp.costMan}万)
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 銀行融資（競馬場開発・戦略ローン） */}
      <div className={`program-sheet ${mobileSeg !== 'finance' ? 'mobile-seg-hidden' : ''}`}>
        <div className="sheet-header">
          <div>
            <h2 className="sheet-title">🏦 銀行融資（競馬場開発 戦略ローン）</h2>
            <div style={{ fontSize: 11, color: '#4e5a53', marginTop: 2 }}>
              設備投資やコース改修を前倒しするための戦略的借入です。毎開催自動で元利均等返済され、資金に余裕があれば一括繰上返済も可能です。
            </div>
          </div>
          {state.bankLoan && (
            <span className="tag-pill mono" style={{ background: '#7f1d1d', color: '#fef08a' }}>
              返済中：残高 {formatManYen(state.bankLoan.remainingMan)}（残{state.bankLoan.remainingInstallments}開催）
            </span>
          )}
        </div>

        {state.bankLoan ? (
          <div className="white-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <div>
                <strong style={{ fontSize: 13 }}>{state.bankLoan.label}</strong>
                <div className="mono" style={{ fontSize: 11, color: '#475569', marginTop: 2 }}>
                  元本 {formatManYen(state.bankLoan.principalMan)}（年利 {state.bankLoan.interestRatePct}%） ／ 毎開催返済 {formatManYen(state.bankLoan.repayPerMeetingMan)}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-brass"
                disabled={state.cash < state.bankLoan.remainingMan}
                onClick={onRepayBankLoanEarly}
              >
                💰 一括繰上返済（{formatManYen(state.bankLoan.remainingMan)}）
              </button>
            </div>
            <div>
              <div className="mono" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5, marginBottom: 3 }}>
                <span>返済進捗：{state.bankLoan.totalInstallments - state.bankLoan.remainingInstallments} / {state.bankLoan.totalInstallments} 開催</span>
                <span>残高：{formatManYen(state.bankLoan.remainingMan)}</span>
              </div>
              <div style={{ height: 8, background: '#e2e8f0', borderRadius: 4, overflow: 'hidden' }}>
                <div
                  style={{
                    height: '100%',
                    width: `${Math.min(100, Math.round(((state.bankLoan.totalRepayMan - state.bankLoan.remainingMan) / Math.max(1, state.bankLoan.totalRepayMan)) * 100))}%`,
                    background: '#15803d',
                  }}
                />
              </div>
            </div>
          </div>
        ) : (
          <div className="grid-3">
            {BANK_LOAN_PLANS.map((plan) => {
              const unlocked = state.accreditation.total >= plan.unlockScore;
              const totalRepay = Math.round(plan.principalMan * (1 + plan.interestRatePct / 100));
              const perMeeting = Math.ceil(totalRepay / plan.installments);
              return (
                <div key={plan.id} className="white-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 8, opacity: unlocked ? 1 : 0.72 }}>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4 }}>
                      <strong style={{ fontSize: 12.5 }}>{plan.label}</strong>
                      <span className="tag-pill mono" style={{ background: unlocked ? '#dcfce7' : '#e2e8f0', color: unlocked ? '#14532d' : '#475569', fontSize: 10 }}>
                        {unlocked ? '借入可' : `🔒 認定${plan.unlockScore}pt`}
                      </span>
                    </div>
                    <div className="mono" style={{ fontSize: 16, fontWeight: 900, color: '#1e3a8a', marginTop: 4 }}>
                      {formatManYen(plan.principalMan)}
                    </div>
                    <div className="mono" style={{ fontSize: 10.5, color: '#334155', marginTop: 2 }}>
                      {plan.installments}開催返済・年利{plan.interestRatePct}%（約{formatManYen(perMeeting)}/開催）
                    </div>
                    <div style={{ fontSize: 11, color: '#475569', marginTop: 4, lineHeight: 1.4 }}>{plan.note}</div>
                  </div>
                  <button
                    type="button"
                    className={`btn ${unlocked ? 'btn-turf' : 'btn-outline'}`}
                    disabled={!unlocked}
                    onClick={() => onTakeBankLoan(plan.id)}
                  >
                    {unlocked ? `${formatManYen(plan.principalMan)} を借り入れる` : `認定${plan.unlockScore}ptで解放`}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* コース大規模改修（シングルループ芝＋内ダート） */}
      <div className={`program-sheet ${mobileSeg !== 'course' ? 'mobile-seg-hidden' : ''}`}>
        <div className="sheet-header">
          <div>
            <h2 className="sheet-title">コース大規模改修（シングルループ芝 ＋ 内ダート）</h2>
            <div style={{ fontSize: 11, color: '#4e5a53', marginTop: 2 }}>
              開業後に直線長・急坂・内ダートコースを改修できます（※Ver.1はシングルループ構成）。
            </div>
          </div>
        </div>

        <div className="grid-4">
          <div className="white-card">
            <div style={{ fontWeight: 900, fontSize: 12, marginBottom: 6 }}>回り方向転換 (¥450万)</div>
            <div style={{ display: 'flex', gap: 4 }}>
              {(['right', 'left'] as TrackDirection[]).map((dir) => (
                <button
                  key={dir}
                  type="button"
                  className={`btn ${state.course.direction === dir ? 'btn-brass' : 'btn-outline'}`}
                  style={{ flex: 1 }}
                  disabled={state.course.direction === dir}
                  onClick={() =>
                    onRenovateCourse({ direction: dir, presetId: 'custom' }, 450, dir === 'right' ? '右回り改修' : '左回り改修')
                  }
                >
                  {dir === 'right' ? '右回り' : '左回り'}
                </button>
              ))}
            </div>
          </div>

          <div className="white-card">
            <div style={{ fontWeight: 900, fontSize: 12, marginBottom: 6 }}>最終直線長改修 (¥550万)</div>
            <div style={{ display: 'flex', gap: 4 }}>
              {([310, 410, 525] as StraightLength[]).map((len) => (
                <button
                  key={len}
                  type="button"
                  className={`btn mono ${state.course.straightLength === len ? 'btn-brass' : 'btn-outline'}`}
                  style={{ flex: 1, padding: '6px 4px' }}
                  disabled={state.course.straightLength === len}
                  onClick={() => onRenovateCourse({ straightLength: len, presetId: 'custom' }, 550, `直線${len}m改修`)}
                >
                  {len}m
                </button>
              ))}
            </div>
          </div>

          <div className="white-card">
            <div style={{ fontWeight: 900, fontSize: 12, marginBottom: 6 }}>ゴール前急坂工事 (¥480万)</div>
            <button
              type="button"
              className="btn btn-turf"
              style={{ width: '100%' }}
              onClick={() =>
                onRenovateCourse(
                  { hasSteepHill: !state.course.hasSteepHill, presetId: 'custom' },
                  480,
                  state.course.hasSteepHill ? '平坦化改修' : '急坂新設工事',
                )
              }
            >
              現在: {state.course.hasSteepHill ? '急坂あり (平坦化する)' : '平坦 (急坂を新設する)'}
            </button>
          </div>

          <div className="white-card">
            <div style={{ fontWeight: 900, fontSize: 12, marginBottom: 6 }}>内ダートコース新設 (¥950万)</div>
            <button
              type="button"
              className={`btn ${state.course.hasInnerDirt ? 'btn-brass' : 'btn-turf'}`}
              style={{ width: '100%' }}
              disabled={state.course.hasInnerDirt}
              onClick={() => onRenovateCourse({ hasInnerDirt: true }, 950, '内ダートコース新設')}
            >
              {state.course.hasInnerDirt ? '✓ 内ダートコース併設済' : '内ダートを建設 (ダート重賞解禁)'}
            </button>
          </div>
        </div>
      </div>

      {/* 施設投資（法人資金） */}
      <div className={`program-sheet ${mobileSeg !== 'facilities' ? 'mobile-seg-hidden' : ''}`}>
        <div className="sheet-header">
          <div>
            <h2 className="sheet-title">競馬場設備投資（法人経営資金 / 大物馬主割引 -{ownerLv * 5}% 適用中）</h2>
            <div style={{ fontSize: 11, color: '#b41e1e', fontWeight: 700, marginTop: 2 }}>
              ※設備レベルを上げるほど毎開催の固定維持費が上昇します。集客・認定ランクに見合わない過剰投資は赤字の原因となります。
            </div>
          </div>
        </div>

        <div className="grid-3">
          {FACILITY_MASTERS.map((fac) => {
            const lv = state.facilityLevels[fac.id] ?? 0;
            const isMax = lv >= fac.maxLv;
            const cost = getFacilityUpgradeCost(fac, lv, ownerLv);
            return (
              <div key={fac.id} className="white-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 8 }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ fontSize: 13 }}>{fac.name}</strong>
                    <span className="mono tag-pill" style={{ background: '#123c27', color: '#fde68a' }}>
                      Lv.{lv}/{fac.maxLv}
                    </span>
                  </div>
                  <div style={{ fontSize: 11, fontWeight: 800, color: '#15803d', marginTop: 4 }}>{fac.roiLabel}</div>
                  {FACILITY_VISUAL_LABELS[fac.id] && (
                    <div
                      style={{
                        fontSize: 10.5,
                        fontWeight: 800,
                        color: '#92400e',
                        background: '#fef3c7',
                        border: '1px solid #f59e0b',
                        padding: '2px 6px',
                        marginTop: 5,
                        lineHeight: 1.35,
                      }}
                    >
                      ✨ {FACILITY_VISUAL_LABELS[fac.id]}
                    </div>
                  )}
                  <div style={{ fontSize: 11, color: '#475569', marginTop: 4, lineHeight: 1.45 }}>{fac.description}</div>
                </div>

                <div>
                  <div className="mono" style={{ fontSize: 11, color: '#b41e1e', marginBottom: 6 }}>
                    固定維持費: ¥{lv * fac.maintPerLv}万 (+¥{fac.maintPerLv}万/Lv)
                  </div>
                  <button
                    type="button"
                    className={`btn ${isMax ? 'btn-outline' : 'btn-turf'}`}
                    style={{ width: '100%' }}
                    disabled={isMax}
                    onClick={() => onUpgradeFacility(fac.id)}
                  >
                    {isMax ? '最大レベル到達' : `拡張投資 (${formatManYen(cost)})`}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* オーナー専用記念碑・殿堂モニュメント（個人私財） ＆ 損益計算書 */}
      <div className={`grid-2 ${mobileSeg !== 'finance' ? 'mobile-seg-hidden' : ''}`}>
        <div className="program-sheet" style={{ marginBottom: 0 }}>
          <div className="sheet-header">
            <h2 className="sheet-title">オーナー記念碑・モニュメント（私財専用）</h2>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {OWNER_MONUMENTS.map((mon) => {
              const built = Boolean(state.monuments[mon.id]);
              return (
                <div key={mon.id} className="white-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                  <div>
                    <div style={{ fontWeight: 900, fontSize: 12 }}>{mon.name}</div>
                    <div style={{ fontSize: 11, color: '#475569', marginTop: 2 }}>{mon.description}</div>
                  </div>
                  <button
                    type="button"
                    className={`btn ${built ? 'btn-outline' : 'btn-brass'}`}
                    style={{ flexShrink: 0 }}
                    disabled={built || state.wallet < mon.costWallet}
                    onClick={() => onBuildMonument(mon.id)}
                  >
                    {built ? '建立済' : `私財 ${formatManYen(mon.costWallet)}`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div className="program-sheet" style={{ marginBottom: 0 }}>
          <div className="sheet-header">
            <h2 className="sheet-title">
              {state.lastPL ? `直近開催の損益計算書 (${pl.year}年${pl.month}月${pl.week}週)` : '次回開催の予想損益計算書 (P/L)'}
            </h2>
          </div>
          <table className="jra-table">
            <tbody>
              <tr>
                <td>
                  競馬場 運営配分（総売上 {formatManYen(pl.handleTotal)} の 1.2〜1.4%）
                  <div style={{ fontSize: 10, color: '#64748b' }}>
                    (参考) 第一国庫納付金(10%)・全国プール拠出差引後の配分
                  </div>
                </td>
                <td className="mono" style={{ textAlign: 'right', color: '#15803d', fontWeight: 700, whiteSpace: 'nowrap' }}>
                  +{formatManYen(pl.revenue.bettingDeduction)}
                </td>
              </tr>
              <tr>
                <td>入場料収入（{pl.attendance.toLocaleString()}人）</td>
                <td className="mono" style={{ textAlign: 'right', color: '#15803d', fontWeight: 700 }}>
                  +{formatManYen(pl.revenue.admission)}
                </td>
              </tr>
              <tr>
                <td>ご当地グルメ・物販売上</td>
                <td className="mono" style={{ textAlign: 'right', color: '#15803d', fontWeight: 700 }}>
                  +{formatManYen(pl.revenue.gourmetAndGoods)}
                </td>
              </tr>
              <tr>
                <td>放映権・スポンサー協賛金</td>
                <td className="mono" style={{ textAlign: 'right', color: '#15803d', fontWeight: 700, whiteSpace: 'nowrap' }}>
                  +{formatManYen(pl.revenue.mediaAndSponsor + pl.revenue.altGiBonus)}
                </td>
              </tr>
              <tr style={{ background: '#f8fafc' }}>
                <td style={{ color: '#0f766e', fontSize: 11 }}>
                  （参考）JRA開催交付金・賞金補助（総賞金の65%拠出）
                </td>
                <td className="mono" style={{ textAlign: 'right', color: '#0f766e', fontWeight: 700, fontSize: 11, whiteSpace: 'nowrap' }}>
                  +{formatManYen(pl.revenue.jraPrizeSubsidy ?? 0)}相当
                </td>
              </tr>
              <tr>
                <td>開催賞金 自己負担（総賞金の35%・馬主協賛後）</td>
                <td className="mono" style={{ textAlign: 'right', color: '#b41e1e', whiteSpace: 'nowrap' }}>
                  -{formatManYen(pl.expenses.prizeBurden)}
                </td>
              </tr>
              <tr>
                <td>施設固定維持費 ＆ 馬場養生費</td>
                <td className="mono" style={{ textAlign: 'right', color: '#b41e1e', whiteSpace: 'nowrap' }}>
                  -{formatManYen(pl.expenses.facilityFixed + pl.expenses.turfMaintenance)}
                </td>
              </tr>
              <tr>
                <td>人件費・運営費・融資返済（銀行＋つなぎ）</td>
                <td className="mono" style={{ textAlign: 'right', color: '#b41e1e', whiteSpace: 'nowrap' }}>
                  -{formatManYen(pl.expenses.staffAndOps + pl.expenses.loanRepayment + (pl.expenses.bankLoanRepayment ?? 0))}
                </td>
              </tr>
              <tr style={{ background: '#eef5f0', fontWeight: 900 }}>
                <td>開催営業損益（役員報酬控除前）</td>
                <td
                  className="mono"
                  style={{
                    textAlign: 'right',
                    color: pl.operatingProfit >= 0 ? '#15803d' : '#b41e1e',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {pl.operatingProfit >= 0 ? '+' : ''}
                  {formatManYen(pl.operatingProfit)}
                </td>
              </tr>
              <tr>
                <td>オーナー役員報酬（私財へ支給）</td>
                <td className="mono" style={{ textAlign: 'right', color: '#1e3a8a', fontWeight: 800, whiteSpace: 'nowrap' }}>
                  {formatManYen(pl.ownerSalaryPaid)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
