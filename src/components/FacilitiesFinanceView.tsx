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
  onChangeDividend: (policy: DividendPolicyId) => void;
  onChangeAdmission: (plan: AdmissionPlanId) => void;
  onChangeTurfPolicy: (policy: TurfPolicyId) => void;
  onRenovateCourse: (patch: Partial<CourseConfig>, costMan: number, label: string) => void;
}

export const FacilitiesFinanceView: React.FC<FacilitiesFinanceViewProps> = ({
  state,
  program,
  onUpgradeFacility,
  onBuildMonument,
  onInjectWallet,
  onRequestBridgeLoan,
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
              黒字開催時の役員報酬と重賞馬券的中金が「オーナー私財」に蓄積され、緊急増資・VIP交際・記念碑建設に活用できます。
            </div>
          </div>
          <span className="mono" style={{ fontSize: 12, fontWeight: 900, color: '#b41e1e' }}>
            現在の毎開催固定維持費: {formatManYen(fixedTotal)} / 開催
          </span>
        </div>

        <div className="grid-2">
          <div className="white-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong>1. 競馬場経営資金（法人キャッシュ）</strong>
              <span className="mono" style={{ fontSize: 16, fontWeight: 900, color: state.cash < 0 ? '#b41e1e' : '#123c27' }}>
                {formatManYen(state.cash)}
              </span>
            </div>

            <div style={{ fontSize: 11, color: '#475569' }}>
              大物馬主つなぎ融資残債:{' '}
              <strong className="mono" style={{ color: state.ownerBridgeDebt > 0 ? '#b41e1e' : '#123c27' }}>
                {formatManYen(state.ownerBridgeDebt)}
              </strong>
              {state.ownerBridgeDebt > 0 && `（今後の黒字開催から上限 ${formatManYen(state.repayPerMeeting)} ずつ自動分割返済）`}
            </div>

            {/* 法人キャッシュ推移ミニチャート（警戒ライン付き） */}
            {state.cashHistory.length >= 2 && (() => {
              const vals = state.cashHistory;
              const minV = Math.min(0, ...vals);
              const maxV = Math.max(2500, ...vals);
              const span = Math.max(100, maxV - minV);
              const pts = vals
                .map((v, i) => {
                  const x = (i / (vals.length - 1)) * 280;
                  const y = 48 - ((v - minV) / span) * 42;
                  return `${x.toFixed(1)},${y.toFixed(1)}`;
                })
                .join(' ');
              const zeroY = 48 - ((0 - minV) / span) * 42;
              return (
                <div style={{ background: '#07140d', border: '1px solid #264a36', padding: '6px 8px' }}>
                  <div className="mono" style={{ fontSize: 10, color: '#86efac', marginBottom: 3 }}>
                    法人キャッシュ推移（直近{vals.length}回）
                  </div>
                  <svg viewBox="0 0 280 54" style={{ width: '100%', height: 50, display: 'block' }}>
                    <line x1="0" y1={zeroY} x2="280" y2={zeroY} stroke="#ef4444" strokeDasharray="3 3" strokeWidth="1" />
                    <polyline fill="none" stroke="#f6d365" strokeWidth="2.2" points={pts} />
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
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong>2. オーナー私財（役員報酬設定）</strong>
              <span className="mono" style={{ fontSize: 16, fontWeight: 900, color: '#1e3a8a' }}>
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
                <td>馬券売上控除配分（総売上 {formatManYen(pl.handleTotal)}）</td>
                <td className="mono" style={{ textAlign: 'right', color: '#15803d', fontWeight: 700 }}>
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
                <td className="mono" style={{ textAlign: 'right', color: '#15803d', fontWeight: 700 }}>
                  +{formatManYen(pl.revenue.mediaAndSponsor + pl.revenue.altGiBonus)}
                </td>
              </tr>
              <tr>
                <td>開催賞金負担</td>
                <td className="mono" style={{ textAlign: 'right', color: '#b41e1e' }}>
                  -{formatManYen(pl.expenses.prizeBurden)}
                </td>
              </tr>
              <tr>
                <td>施設固定維持費 ＆ 馬場養生費</td>
                <td className="mono" style={{ textAlign: 'right', color: '#b41e1e' }}>
                  -{formatManYen(pl.expenses.facilityFixed + pl.expenses.turfMaintenance)}
                </td>
              </tr>
              <tr>
                <td>人件費・運営費・融資返済</td>
                <td className="mono" style={{ textAlign: 'right', color: '#b41e1e' }}>
                  -{formatManYen(pl.expenses.staffAndOps + pl.expenses.loanRepayment)}
                </td>
              </tr>
              <tr style={{ background: '#eef5f0', fontWeight: 900 }}>
                <td>開催営業損益（役員報酬控除前）</td>
                <td
                  className="mono"
                  style={{
                    textAlign: 'right',
                    color: pl.operatingProfit >= 0 ? '#15803d' : '#b41e1e',
                  }}
                >
                  {pl.operatingProfit >= 0 ? '+' : ''}
                  {formatManYen(pl.operatingProfit)}
                </td>
              </tr>
              <tr>
                <td>オーナー役員報酬（私財へ支給）</td>
                <td className="mono" style={{ textAlign: 'right', color: '#1e3a8a', fontWeight: 800 }}>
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
