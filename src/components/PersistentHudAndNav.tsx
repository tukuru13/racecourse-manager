import React from 'react';
import { getPrefectureById } from '../data/prefectures';
import { getCurrentMilestone, getNextMilestone } from '../engine/accreditationEngine';
import { type ActiveMeetingProgram, getFinancialAlertLevel } from '../engine/economyEngine';
import { computeNationalRanking } from '../engine/rankingEngine';
import type { FastForwardMode } from '../engine/simulationEngine';
import type { ActiveTabId, GameState } from '../types/game';

interface PersistentHudAndNavProps {
  state: GameState;
  program: ActiveMeetingProgram;
  activeTab: ActiveTabId;
  isRacing: boolean;
  onSelectTab: (tab: ActiveTabId) => void;
  onOpenFounding: () => void;
  onOpenRewatchPrologue: () => void;
  onOpenFastForwardModal: () => void;
  onOpenRanking: () => void;
  onToggleSound: () => void;
  onStartLiveRace: () => void;
  onSkipInstantRace: () => void;
  onQuickFastForward: (mode: FastForwardMode) => void;
}

export function formatManYen(val: number): string {
  const sign = val < 0 ? '-' : '';
  const abs = Math.abs(Math.round(val));
  if (abs >= 10000) {
    const oku = Math.floor(abs / 10000);
    const man = abs % 10000;
    return man > 0 ? `${sign}¥${oku.toLocaleString()}億${man.toLocaleString()}万` : `${sign}¥${oku.toLocaleString()}億円`;
  }
  return `${sign}¥${abs.toLocaleString()}万`;
}

export const PersistentHudAndNav: React.FC<PersistentHudAndNavProps> = ({
  state,
  program,
  activeTab,
  isRacing,
  onSelectTab,
  onOpenFounding,
  onOpenRewatchPrologue,
  onOpenFastForwardModal,
  onOpenRanking,
  onToggleSound,
  onStartLiveRace,
  onSkipInstantRace,
  onQuickFastForward,
}) => {
  const pref = getPrefectureById(state.prefectureId);
  const milestone = getCurrentMilestone(state.accreditation.total);
  const nextMilestone = getNextMilestone(state.accreditation.total);
  const alertLevel = getFinancialAlertLevel(state.cash);
  const ranking = computeNationalRanking(state);

  const tabs: { id: ActiveTabId; label: string }[] = [
    { id: 'park', label: '競馬場・ライブ中継' },
    { id: 'racecard', label: '出馬表・重賞馬券' },
    { id: 'program', label: '年間番組・重賞編成' },
    { id: 'facilities', label: '設備・馬場・二層財務' },
    { id: 'community', label: '人脈・掲示板・殿堂' },
    { id: 'extra', label: '号外PNG・応援' },
  ];

  const canRunNow = program.isScheduledMeeting && !state.meetingSettledThisWeek;
  const gradedHeaderStyle: React.CSSProperties | undefined =
    program.isScheduledMeeting && program.isGraded
      ? {
          borderBottom:
            program.grade === 'INTL_G1' || program.grade === 'G1' || program.isAltGi
              ? '3px solid #facc15'
              : program.grade === 'G2'
                ? '3px solid #ef4444'
                : '3px solid #22c55e',
          background:
            program.grade === 'INTL_G1'
              ? 'linear-gradient(90deg, #2d090f 0%, #5c1020 50%, #2d090f 100%)'
              : program.grade === 'G1' || program.isAltGi
                ? 'linear-gradient(90deg, #0b1633 0%, #172d66 50%, #0b1633 100%)'
                : program.grade === 'G2'
                  ? 'linear-gradient(90deg, #2a0a0a 0%, #5c1515 50%, #2a0a0a 100%)'
                  : 'linear-gradient(90deg, #082415 0%, #134628 50%, #082415 100%)',
        }
      : undefined;

  return (
    <>
      <header className="top-header desktop-only" style={gradedHeaderStyle}>
        <div className="container-xl">
          <div className="hud-row">
            <div className="track-identity">
              <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                <button type="button" className="btn btn-turf" style={{ padding: '5px 8px', fontSize: 11 }} onClick={onOpenFounding} title="新規開業・リセット">
                  開業設定
                </button>
                <button type="button" className="btn btn-turf" style={{ padding: '5px 8px', fontSize: 11 }} onClick={onOpenRewatchPrologue} title="オープニング・プロローグを再視聴">
                  🎬 OP
                </button>
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <span className="tag-pill tag-owner">第11場 OWNER</span>
                  <h1 className="track-title">{state.trackName}</h1>
                  <span className="tag-pill tag-pref">{pref.name}</span>
                  <span className="tag-pill tag-date mono">
                    {state.year}年目 {state.month}月 第{state.week}週 ({state.weather === 'rain' ? '雨' : state.weather === 'cloudy' ? '曇' : '晴'})
                  </span>
                  <button
                    type="button"
                    className="tag-pill mono"
                    onClick={onOpenRanking}
                    style={{
                      background: '#78350f',
                      color: '#fef08a',
                      border: '1px solid #facc15',
                      cursor: 'pointer',
                      fontWeight: 900,
                    }}
                    title="2025年JRA実測ベース 全国11場ランキング＆10年チャレンジ詳細を開く"
                  >
                    🏆 {ranking.remainingLabel} / 全国{ranking.bestRank}位 ›
                  </button>
                </div>
                <div className="accreditation-mini">
                  <span style={{ fontSize: 11, fontWeight: 800, color: '#9cb8a8' }}>JRA認定</span>
                  <div className="progress-track">
                    <div
                      className="progress-fill"
                      style={{ width: `${Math.min(100, (state.accreditation.total / 1000) * 100)}%` }}
                    />
                  </div>
                  <span className="mono" style={{ fontSize: 11, fontWeight: 800, color: '#fde68a' }}>
                    {state.accreditation.total}pt / {milestone.badge}
                    {nextMilestone ? ` (次:${nextMilestone.score}pt)` : ' (最高峰到達)'}
                  </span>
                </div>
              </div>
            </div>

            <div className="scoreboard-group">
              <div className={`led-box ${alertLevel === 'insolvent' || alertLevel === 'danger' ? 'danger' : ''}`}>
                <div className="led-label">
                  競馬場経営資金 {alertLevel === 'insolvent' ? '【債務超過】' : alertLevel === 'danger' ? '【危機】' : ''}
                  {state.ownerBridgeDebt > 0 ? ` / 融資残:${formatManYen(state.ownerBridgeDebt)}` : ''}
                </div>
                <div className="led-val-gold mono">{formatManYen(state.cash)}</div>
              </div>

              <div className="led-box" onClick={() => onSelectTab('facilities')} style={{ cursor: 'pointer' }} title="タップで私財増資・役員報酬・記念碑へ">
                <div className="led-label">オーナー私財</div>
                <div className="led-val-blue mono">{formatManYen(state.wallet)}</div>
              </div>

              <button
                type="button"
                className="btn btn-turf mono"
                onClick={onToggleSound}
                title="効果音（ファンファーレ・ゲート・蹄音・歓声）ON/OFF"
              >
                {state.soundEnabled ? '🔊 音:ON' : '🔇 ミュート'}
              </button>
            </div>
          </div>

          <nav className="nav-tabs">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`nav-tab ${activeTab === t.id ? 'active' : ''}`}
                onClick={() => onSelectTab(t.id)}
              >
                {t.label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      {/* 常設ボトム進行コントロール（PC専用・スマホはMobileAppShellへ統合） */}
      <div className="bottom-quick-bar desktop-only">
        <div className="bottom-quick-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
            <span className={`grade-badge grade-${program.grade} mono`}>{program.gradeLabel}</span>
            <strong style={{ color: '#ffffff' }}>
              {program.isScheduledMeeting
                ? `${program.name} (${program.surface === 'dirt' ? 'ダ' : '芝'}${program.distance}m)`
                : '今週は休催・馬場養生週'}
            </strong>
            {state.meetingSettledThisWeek && (
              <span className="tag-pill" style={{ background: '#b41e1e', color: '#fff' }}>
                今週開催済
              </span>
            )}
          </div>

          <div className="quick-actions">
            {canRunNow && !isRacing && (
              <button type="button" className="btn btn-brass" onClick={onStartLiveRace}>
                🏁 ライブ発走
              </button>
            )}
            {(canRunNow || isRacing) && (
              <button type="button" className="btn btn-turf" onClick={onSkipInstantRace}>
                ⏭ スキップ決着
              </button>
            )}
            <button
              type="button"
              className="btn btn-brass"
              disabled={isRacing}
              style={canRunNow ? { background: '#18472f', color: '#fde68a', borderColor: '#c49d40', boxShadow: 'none' } : undefined}
              onClick={() => onQuickFastForward({ kind: 'next_meeting' })}
            >
              ▶ 次の開催日
            </button>
            <button
              type="button"
              className="btn btn-turf"
              disabled={isRacing}
              onClick={() => onQuickFastForward({ kind: 'next_graded' })}
            >
              🏆 次の重賞日
            </button>
            <button
              type="button"
              className="btn btn-turf"
              disabled={isRacing}
              onClick={() => onQuickFastForward({ kind: 'next_month_first' })}
            >
              📅 翌月1日
            </button>
            <button type="button" className="btn btn-turf" disabled={isRacing} onClick={onOpenFastForwardModal}>
              ⏩ 指定年月…
            </button>
            <a
              href="https://ofuse.me/1f78df17"
              target="_blank"
              rel="noopener noreferrer"
              className="btn"
              style={{
                background: '#25180a',
                borderColor: '#c49d40',
                color: '#fde68a',
                textDecoration: 'none',
                fontSize: 11,
              }}
            >
              ☕ OFUSE応援
            </a>
          </div>
        </div>
      </div>
    </>
  );
};
