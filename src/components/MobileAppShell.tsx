import React, { useState } from 'react';
import { FACILITY_MASTERS } from '../data/presetsAndMaster';
import {
  type ActiveMeetingProgram,
  getFacilityUpgradeCost,
} from '../engine/economyEngine';
import { computeNationalRanking } from '../engine/rankingEngine';
import type { FastForwardMode } from '../engine/simulationEngine';
import {
  canShiftRail,
  computeTodayTrackBias,
  getAerationCostMan,
  getCushionStatusLabel,
  getResodCostMan,
} from '../engine/turfEngine';
import { playSoundTestSE } from '../engine/soundEngine';
import type { ActiveTabId, GameState } from '../types/game';
import { ModalPortal } from './ModalPortal';
import { formatManYen } from './PersistentHudAndNav';

type MobileSheetType = 'turf' | 'advance' | 'menu' | null;

interface MobileAppShellProps {
  state: GameState;
  program: ActiveMeetingProgram;
  activeTab: ActiveTabId;
  isRacing: boolean;
  followCamera: boolean;
  onSelectTab: (tab: ActiveTabId) => void;
  onStartLiveRace: () => void;
  onSkipInstantRace: () => void;
  onQuickFastForward: (mode: FastForwardMode) => void;
  onOpenFastForwardModal: () => void;
  onShiftRail: () => void;
  onAerateTurf: () => void;
  onResodTurf: () => void;
  onChangeRaceSpeed: (speed: 1 | 2 | 4) => void;
  onToggleFollowCamera: () => void;
  onOpenFounding: () => void;
  onOpenRewatchPrologue: () => void;
  onOpenRanking: () => void;
  onToggleSound: () => void;
}

export const MobileAppShell: React.FC<MobileAppShellProps> = ({
  state,
  program,
  activeTab,
  isRacing,
  followCamera,
  onSelectTab,
  onStartLiveRace,
  onSkipInstantRace,
  onQuickFastForward,
  onOpenFastForwardModal,
  onShiftRail,
  onAerateTurf,
  onResodTurf,
  onChangeRaceSpeed,
  onToggleFollowCamera,
  onOpenFounding,
  onOpenRewatchPrologue,
  onOpenRanking,
  onToggleSound,
}) => {
  const [activeSheet, setActiveSheet] = useState<MobileSheetType>(null);
  const ranking = computeNationalRanking(state);

  const canRunNow = program.isScheduledMeeting && !state.meetingSettledThisWeek;
  const wearWarning = state.turf.wear >= 60;
  const gradedBetOpen = canRunNow && program.isGraded;

  // 通知バッジ判定
  const hasUnlockedGradedToCheck = Object.values(state.customRaces).some(
    (gr) => state.accreditation.total >= gr.unlockScore && !gr.created,
  ) || (state.accreditation.total >= 150 && state.meetingCount <= 12);

  const isLowCash = state.cash < 500;
  const hasAffordableUpgrade = FACILITY_MASTERS.some((m) => {
    const lv = state.facilityLevels[m.id] ?? 0;
    if (lv >= m.maxLv) return false;
    return state.cash >= getFacilityUpgradeCost(m, lv, state.npcs.owner.intimacyLv) + 600;
  });

  const vipAvailableThisMonth = state.lastVipPartyYm !== `${state.year}-${state.month}`;

  const aerateCost = getAerationCostMan(state.prefectureId);
  const resodCost = getResodCostMan(state.prefectureId);
  const todayBias = computeTodayTrackBias(state.course, state.turf, program.surface);
  const cushionLabel = getCushionStatusLabel(state.turf.cushionValue);

  const navItems: {
    id: ActiveTabId;
    icon: string;
    label: string;
    badge?: 'gold' | 'new' | 'warn' | 'dot' | null;
  }[] = [
    { id: 'park', icon: '🏇', label: '競馬場' },
    { id: 'racecard', icon: '🎫', label: '馬券', badge: gradedBetOpen ? 'gold' : null },
    { id: 'program', icon: '📅', label: '番組', badge: hasUnlockedGradedToCheck ? 'new' : null },
    { id: 'facilities', icon: '🏗️', label: '経営', badge: isLowCash ? 'warn' : hasAffordableUpgrade ? 'gold' : null },
    { id: 'community', icon: '🤝', label: '交流', badge: vipAvailableThisMonth ? 'dot' : null },
  ];

  return (
    <div className="mobile-only">
      {/* 1. 極薄トップステータスバー（46px固定・見る専用） */}
      <header className="mobile-top-bar">
        <div className="mobile-top-left" onClick={onOpenRanking} role="button" tabIndex={0}>
          <div className="mobile-track-name">{state.trackName}</div>
          <div className="mobile-date-line mono" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <span>{state.year}年{state.month}月{state.week}週</span>
            <span
              style={{
                background: '#78350f',
                color: '#fef08a',
                border: '1px solid #facc15',
                padding: '0 4px',
                borderRadius: 3,
                fontWeight: 900,
              }}
            >
              🏆全国{ranking.bestRank}位 ›
            </span>
          </div>
        </div>

        <div className="mobile-top-center mono">
          <div className="mobile-acc-row">
            <span>認定{state.accreditation.total}pt</span>
            <div className="mobile-acc-track">
              <div
                className="mobile-acc-fill"
                style={{ width: `${Math.min(100, (state.accreditation.total / 1000) * 100)}%` }}
              />
            </div>
          </div>
          <div className="mobile-money-row">
            <span className={state.cash < 500 ? 'mobile-money-danger' : 'mobile-money-gold'}>
              資:{formatManYen(state.cash)}
            </span>
            <span className="mobile-money-wallet">
              私:{formatManYen(state.wallet)}
            </span>
          </div>
        </div>

        <div className="mobile-top-right">
          <button
            type="button"
            className={`mobile-icon-btn ${activeTab === 'extra' ? 'active' : ''}`}
            onClick={() => onSelectTab('extra')}
            title="号外PNG・応援"
          >
            📰
          </button>
          <button
            type="button"
            className="mobile-icon-btn"
            onClick={() => setActiveSheet((s) => (s === 'menu' ? null : 'menu'))}
            title="メニュー（開業設定・OP・音量）"
          >
            ⚙️
          </button>
        </div>
      </header>

      {/* 2. 親指メインアクションバー（高さ48px・ボトムナビ直上） */}
      <div className="mobile-action-bar">
        {isRacing ? (
          <>
            <button
              type="button"
              className="btn btn-brass mobile-act-primary"
              onClick={() => {
                const nextSpeed: 1 | 2 | 4 = state.raceSpeed === 1 ? 2 : state.raceSpeed === 2 ? 4 : 1;
                onChangeRaceSpeed(nextSpeed);
              }}
            >
              ⚡ 速度: {state.raceSpeed}x
            </button>
            <button
              type="button"
              className="btn btn-turf mobile-act-sub"
              onClick={onSkipInstantRace}
            >
              ⏭ 即決着
            </button>
          </>
        ) : canRunNow ? (
          <>
            <button
              type="button"
              className="btn btn-brass mobile-act-primary"
              onClick={onStartLiveRace}
            >
              ▶ ライブ発走
            </button>
            <button
              type="button"
              className="btn btn-turf mobile-act-sub"
              onClick={onSkipInstantRace}
            >
              ⏭ スキップ
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className="btn btn-brass mobile-act-primary"
              disabled={isRacing}
              onClick={() => onQuickFastForward({ kind: 'next_meeting' })}
            >
              ▶ 次の開催へ
            </button>
            <button
              type="button"
              className="btn btn-turf mobile-act-sub"
              disabled={isRacing}
              onClick={() => onQuickFastForward({ kind: 'next_graded' })}
            >
              🏆 次の重賞
            </button>
          </>
        )}

        <button
          type="button"
          className={`btn btn-turf mobile-act-tool ${activeSheet === 'turf' ? 'sheet-open' : ''}`}
          disabled={isRacing}
          onClick={() => setActiveSheet((s) => (s === 'turf' ? null : 'turf'))}
        >
          🛠️ 馬場
          {wearWarning && <span className="mobile-dot-alert" />}
        </button>

        <button
          type="button"
          className={`btn btn-turf mobile-act-tool ${activeSheet === 'advance' ? 'sheet-open' : ''}`}
          disabled={isRacing}
          onClick={() => setActiveSheet((s) => (s === 'advance' ? null : 'advance'))}
        >
          ⏩ 進行
        </button>
      </div>

      {/* 3. 最下部：等幅5アイコン固定ボトムナビゲーション */}
      <nav className="mobile-bottom-nav" aria-label="メインナビゲーション">
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`mobile-nav-item ${isActive ? 'active' : ''}`}
              onClick={() => {
                setActiveSheet(null);
                onSelectTab(item.id);
              }}
            >
              <span className="mobile-nav-icon">
                {item.icon}
                {item.badge === 'gold' && <span className="mobile-badge-gold">★</span>}
                {item.badge === 'new' && <span className="mobile-badge-new">NEW</span>}
                {item.badge === 'warn' && <span className="mobile-badge-warn">!</span>}
                {item.badge === 'dot' && <span className="mobile-badge-dot" />}
              </span>
              <span className="mobile-nav-label">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* 4. 下からスライドするボトムシート（Portal描画＋背面スクロールロック） */}
      {activeSheet && (
        <ModalPortal>
        <div className="mobile-sheet-backdrop" onClick={() => setActiveSheet(null)}>
          <div className="mobile-bottom-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="mobile-sheet-handle" />

            {activeSheet === 'turf' && (
              <div>
                <div className="mobile-sheet-head">
                  <strong>🛠️ 馬場ケア ＆ トラックバイアス</strong>
                  <button type="button" className="btn btn-turf" style={{ minHeight: 28, padding: '2px 10px', fontSize: 11 }} onClick={() => setActiveSheet(null)}>
                    閉じる
                  </button>
                </div>

                <div className="mobile-turf-stats mono">
                  <div>
                    <span style={{ color: '#9cb8a8', fontSize: 10 }}>芝状態</span>
                    <strong style={{ color: '#fde68a' }}>{state.turf.going}（{state.turf.railCourse}柵）</strong>
                  </div>
                  <div>
                    <span style={{ color: '#9cb8a8', fontSize: 10 }}>芝傷み度</span>
                    <strong style={{ color: state.turf.wear >= 60 ? '#fca5a5' : '#86efac' }}>{state.turf.wear}%</strong>
                  </div>
                  <div>
                    <span style={{ color: '#9cb8a8', fontSize: 10 }}>クッション値</span>
                    <strong style={{ color: '#86efac' }}>{state.turf.cushionValue}</strong>
                  </div>
                  <div>
                    <span style={{ color: '#9cb8a8', fontSize: 10 }}>本日バイアス</span>
                    <strong style={{ color: '#fde68a' }}>{todayBias.label}</strong>
                  </div>
                </div>

                <div style={{ fontSize: 11, color: '#cbd5e1', marginBottom: 10, lineHeight: 1.45 }}>
                  CV解説：{cushionLabel} ／ {todayBias.detail}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-brass"
                    disabled={!canShiftRail(state.turf.railCourse)}
                    onClick={() => {
                      onShiftRail();
                    }}
                  >
                    🌿 仮柵移動（無料・傷み-26%）：
                    {state.turf.railCourse === 'A' ? 'Bコースへ' : state.turf.railCourse === 'B' ? 'Cコースへ' : '最外C使用中'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-turf"
                    disabled={state.turf.wear === 0}
                    onClick={() => {
                      onAerateTurf();
                    }}
                  >
                    🔧 エアレーション補修（{formatManYen(aerateCost)}・傷み-18%）
                  </button>
                  <button
                    type="button"
                    className="btn btn-turf"
                    onClick={() => {
                      onResodTurf();
                    }}
                  >
                    🌱 全面芝張替（{formatManYen(resodCost)}・Aコース0%完全回復）
                  </button>
                </div>
              </div>
            )}

            {activeSheet === 'advance' && (
              <div>
                <div className="mobile-sheet-head">
                  <strong>⏩ 日程進行 ＆ 中継設定</strong>
                  <button type="button" className="btn btn-turf" style={{ minHeight: 28, padding: '2px 10px', fontSize: 11 }} onClick={() => setActiveSheet(null)}>
                    閉じる
                  </button>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12 }}>
                  <button
                    type="button"
                    className="btn btn-turf"
                    onClick={() => {
                      setActiveSheet(null);
                      onQuickFastForward({ kind: 'next_month_first' });
                    }}
                  >
                    📅 翌月1日へ進む
                  </button>
                  <button
                    type="button"
                    className="btn btn-brass"
                    onClick={() => {
                      setActiveSheet(null);
                      onOpenFastForwardModal();
                    }}
                  >
                    ⏩ 指定年月へ進む…
                  </button>
                </div>

                <div style={{ marginBottom: 10 }}>
                  <div style={{ fontSize: 11, color: '#9cb8a8', marginBottom: 5 }}>レース再生速度</div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {([1, 2, 4] as const).map((sp) => (
                      <button
                        key={sp}
                        type="button"
                        className="btn mono"
                        style={{
                          flex: 1,
                          background: state.raceSpeed === sp ? '#c49d40' : '#12281c',
                          color: state.raceSpeed === sp ? '#07120c' : '#d1fae5',
                          borderColor: '#315e45',
                        }}
                        onClick={() => onChangeRaceSpeed(sp)}
                      >
                        {sp}x
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  className="btn btn-turf"
                  style={{ width: '100%' }}
                  onClick={onToggleFollowCamera}
                >
                  🎥 カメラモード：{followCamera ? '直線追従カメラ（ON）' : '全体俯瞰固定（OFF）'}
                </button>
              </div>
            )}

            {activeSheet === 'menu' && (
              <div>
                <div className="mobile-sheet-head">
                  <strong>⚙️ 競馬場メニュー・設定</strong>
                  <button type="button" className="btn btn-turf" style={{ minHeight: 28, padding: '2px 10px', fontSize: 11 }} onClick={() => setActiveSheet(null)}>
                    閉じる
                  </button>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-turf"
                    onClick={onToggleSound}
                  >
                    {state.soundEnabled ? '🔊 効果音・ファンファーレ：ON' : '🔇 効果音・ファンファーレ：ミュート中'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-brass"
                    onClick={() => playSoundTestSE()}
                  >
                    🔊 サウンドテスト（ファンファーレ・歓声確認）
                  </button>
                  <button
                    type="button"
                    className="btn btn-brass"
                    onClick={() => {
                      setActiveSheet(null);
                      onOpenRanking();
                    }}
                  >
                    🏆 全国11場ランキング（{ranking.remainingLabel} / {ranking.bestRank}位）
                  </button>
                  <button
                    type="button"
                    className="btn btn-turf"
                    onClick={() => {
                      setActiveSheet(null);
                      onSelectTab('extra');
                    }}
                  >
                    📰 スポーツ新聞「号外PNG」を作成する
                  </button>
                  <button
                    type="button"
                    className="btn btn-turf"
                    onClick={() => {
                      setActiveSheet(null);
                      onOpenRewatchPrologue();
                    }}
                  >
                    🎬 オープニング・プロローグを再視聴
                  </button>
                  <button
                    type="button"
                    className="btn btn-turf"
                    onClick={() => {
                      setActiveSheet(null);
                      onOpenFounding();
                    }}
                  >
                    🏟 開業設定・新規データリセット
                  </button>
                  <a
                    href="https://ofuse.me/1f78df17"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-brass"
                    style={{ textDecoration: 'none', textAlign: 'center' }}
                  >
                    ☕ OFUSEで開発者を応援する
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
        </ModalPortal>
      )}
    </div>
  );
};
