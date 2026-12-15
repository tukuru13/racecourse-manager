import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ACCREDITATION_MILESTONES } from '../data/presetsAndMaster';
import { BET_TYPE_LABELS } from '../engine/bettingEngine';
import { type ActiveMeetingProgram, calculateMeetingPL } from '../engine/economyEngine';
import { computeNationalRanking } from '../engine/rankingEngine';
import { formatMarginFromSec, type LiveRaceSession } from '../engine/racePhysicsEngine';
import { detectRaceDrama, type MeetingSettlementOutcome } from '../engine/simulationEngine';
import {
  analyzeTrackBias,
  canShiftRail,
  computeTodayTrackBias,
  ensureDioramaImage,
  getAerationCostMan,
  getCushionStatusLabel,
  getResodCostMan,
} from '../engine/turfBridge';
import { renderCourseBlueprint } from '../renderers/courseBlueprintRenderer';
import { getDioramaStage, getDioramaStageInfo } from '../renderers/dioramaRenderer';
import {
  type CameraRigState,
  createInitialCameraRig,
  renderLiveRaceBroadcast,
  WAKU_COLORS,
} from '../renderers/raceBroadcastRenderer';
import type { GameState } from '../types/game';
import { getGradeThemeColors } from './GradedRaceCutInOverlay';
import { ModalPortal } from './ModalPortal';
import { formatManYen } from './PersistentHudAndNav';

interface ParkManagementViewProps {
  state: GameState;
  program: ActiveMeetingProgram;
  liveSession: LiveRaceSession | null;
  lastOutcome: MeetingSettlementOutcome | null;
  followCamera: boolean;
  highlightedFacilityId?: string | null;
  onToggleFollowCamera: () => void;
  onChangeRaceSpeed: (speed: 1 | 2 | 4) => void;
  onAdvanceOneWeek: () => void;
  onShiftRail: () => void;
  onAerateTurf: () => void;
  onResodTurf: () => void;
  onOpenProgramBoard: () => void;
  onOpenRaceCardTab: () => void;
  onOpenExtraTab: () => void;
  onOpenPhotoModal: () => void;
  onOpenRanking: () => void;
}

export function formatTimeDisplay(sec: number): string {
  if (sec < 60) return `${sec.toFixed(1)}秒`;
  const m = Math.floor(sec / 60);
  const s = (sec - m * 60).toFixed(1).padStart(4, '0');
  return `${m}:${s}`;
}

export const ParkManagementView: React.FC<ParkManagementViewProps> = ({
  state,
  program,
  liveSession,
  lastOutcome,
  followCamera,
  highlightedFacilityId,
  onToggleFollowCamera,
  onChangeRaceSpeed,
  onAdvanceOneWeek,
  onShiftRail,
  onAerateTurf,
  onResodTurf,
  onOpenProgramBoard,
  onOpenRaceCardTab,
  onOpenExtraTab,
  onOpenPhotoModal,
  onOpenRanking,
}) => {
  const [showBlueprint, setShowBlueprint] = useState<boolean>(false);
  const [showMissionStageModal, setShowMissionStageModal] = useState<boolean>(false);
  const [showAccreditationDetails, setShowAccreditationDetails] = useState<boolean>(false);
  const dioramaStage = getDioramaStage(state);
  const dioramaStageInfo = getDioramaStageInfo(dioramaStage);
  const localStarCount = (state.localStarHorseIds ?? []).length;
  const ranking = computeNationalRanking(state);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const blueprintRef = useRef<HTMLCanvasElement | null>(null);
  const camRigRef = useRef<CameraRigState>(createInitialCameraRig(960, 540));
  const plPreview = calculateMeetingPL(state, program);
  const resodCost = getResodCostMan(state.prefectureId);
  const aerateCost = getAerationCostMan(state.prefectureId);
  const trackBias = analyzeTrackBias(state.course, state.turf);
  const todayBias = computeTodayTrackBias(state.course, state.turf, program.surface);
  const cushionLabel = getCushionStatusLabel(state.turf.cushionValue);
  const raceDrama = detectRaceDrama(state, program);

  const betHorseIds = useMemo(() => {
    const s = new Set<number>();
    state.activeTickets.forEach((tk) => tk.horseIds.forEach((id) => s.add(id)));
    return s;
  }, [state.activeTickets]);

  const top3Popular = useMemo(
    () => [...state.currentField].sort((a, b) => a.popularity - b.popularity).slice(0, 3),
    [state.currentField],
  );

  useEffect(() => {
    const draw = () => {
      if (canvasRef.current) {
        renderLiveRaceBroadcast(
          canvasRef.current,
          state,
          program,
          plPreview.attendance,
          liveSession,
          camRigRef.current,
          followCamera,
          betHorseIds,
          960,
          540,
          highlightedFacilityId,
        );
      }
      if (blueprintRef.current) {
        const bp = blueprintRef.current;
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const bpW = 560;
        const bpH = 175;
        if (bp.width !== Math.round(bpW * dpr) || bp.height !== Math.round(bpH * dpr)) {
          bp.width = Math.round(bpW * dpr);
          bp.height = Math.round(bpH * dpr);
        }
        const bctx = bp.getContext('2d');
        if (bctx) {
          bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
        renderCourseBlueprint(
          bp,
          {
            course: state.course,
            turf: state.turf,
            raceSurface: program.surface,
            raceDistance: program.distance,
            raceLabel: `${program.gradeLabel} ${program.name}`,
          },
          bpW,
          bpH,
        );
      }
    };
    ensureDioramaImage(draw);
    draw();
  }, [state, program, plPreview.attendance, liveSession, followCamera, betHorseIds, showBlueprint]);

  const liveTop3 = useMemo(() => {
    if (!liveSession) return [];
    return [...liveSession.runners]
      .sort((a, b) => (a.finished && b.finished ? a.finishTickExact - b.finishTickExact : b.progress - a.progress))
      .slice(0, 3);
  }, [liveSession]);

  const remainMeters = liveSession && liveTop3[0]
    ? Math.max(0, Math.round(program.distance * (1 - Math.min(100, liveTop3[0].progress) / 100)))
    : program.distance;
  const isRacing = Boolean(liveSession && !liveSession.completed);

  return (
    <div>
      {/* ① 32-bit ジオラマ ＆ 馬場テレメトリ（横画面時は左65%ジオラマ・右35%情報パネル） */}
      <div className="dark-board park-landscape-board">
        <div
          style={{
            padding: '8px 12px',
            background: program.isScheduledMeeting && program.isGraded
              ? getGradeThemeColors(program.grade, program.isAltGi).bg
              : '#07110b',
            borderBottom: program.isScheduledMeeting && program.isGraded
              ? `2px solid ${getGradeThemeColors(program.grade, program.isAltGi).border}`
              : 'none',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            fontSize: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span className={`grade-badge grade-${program.grade} mono`}>{program.gradeLabel}</span>
            <strong style={{ color: '#ffffff', fontSize: 13 }}>
              {program.isScheduledMeeting
                ? `${program.name}（${program.surface === 'dirt' ? 'ダート' : '芝'}${program.distance}m）`
                : '今週は開催なし（芝養生・経営準備週）'}
            </strong>
            {program.isTrialBonus && (
              <span className="tag-pill" style={{ background: '#1e3a8a', color: '#fde68a', border: '1px solid #c49d40' }}>
                ★{program.trialTargetGiName ? `${program.trialTargetGiName} ` : 'GI'}前哨戦ボーナス(+25%・有力馬UP)
              </span>
            )}
            {raceDrama.badgeText && (
              <span className="tag-pill" style={{ background: '#991b1b', color: '#fef08a', border: '1px solid #facc15' }}>
                {raceDrama.badgeText}
              </span>
            )}
            {program.calendarClash === 'clash' && (
              <span className="tag-pill" style={{ background: '#7f1d1d', color: '#fecaca' }}>
                ▲他場大レース裏開催(-16%)
              </span>
            )}
            {program.calendarClash === 'open_window' && (
              <span className="tag-pill" style={{ background: '#14532d', color: '#bbf7d0' }}>
                ◎空き週好編成(+8%)
              </span>
            )}
          </div>

          <div className="desktop-only" style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span className="mono" style={{ fontSize: 11, color: '#a7f3d0', marginRight: 4 }}>
              {state.course.direction === 'right' ? '右回り▶' : '◀左回り'} / 直線{state.course.straightLength}m /{' '}
              {state.course.hasSteepHill ? '急坂' : '平坦'}
            </span>
            <button
              type="button"
              className="btn btn-turf"
              style={{ minHeight: 26, padding: '2px 8px', fontSize: 11 }}
              onClick={onToggleFollowCamera}
            >
              🎥 {followCamera ? '直線追従カメラ' : '全体俯瞰固定'}
            </button>
            {([1, 2, 4] as const).map((sp) => (
              <button
                key={sp}
                type="button"
                className="btn mono"
                onClick={() => onChangeRaceSpeed(sp)}
                style={{
                  minHeight: 26,
                  padding: '2px 7px',
                  fontSize: 11,
                  background: state.raceSpeed === sp ? '#c49d40' : '#12281c',
                  color: state.raceSpeed === sp ? '#07120c' : '#d1fae5',
                  borderColor: '#315e45',
                }}
              >
                {sp}x
              </button>
            ))}
          </div>
        </div>

        <div
          className="desktop-only"
          style={{
            padding: '6px 12px',
            background: '#0d2015',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            fontSize: 12,
          }}
        >
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }} className="mono">
            <span style={{ color: '#fde68a', fontWeight: 800 }}>
              芝状態: {state.turf.going}（{state.turf.railCourse}コース）
            </span>
            <span style={{ color: '#86efac' }}>
              クッション値: {state.turf.cushionValue}（{cushionLabel}）
            </span>
            <span style={{ color: state.turf.wear >= 65 ? '#fca5a5' : '#d1fae5', fontWeight: 800 }}>
              芝傷み度: {state.turf.wear}%
            </span>
            <span
              className="tag-pill"
              title={todayBias.detail}
              style={{
                background:
                  todayBias.id === 'inner_front'
                    ? '#1e3a8a'
                    : todayBias.id === 'outer_closer'
                      ? '#7c2d12'
                      : todayBias.id === 'tough_stamina'
                        ? '#7f1d1d'
                        : '#14532d',
                color: '#fde68a',
                border: '1px solid #c49d40',
                fontSize: 10.5,
              }}
            >
              本日のバイアス: {todayBias.label}
            </span>
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-turf"
              style={{ minHeight: 28, padding: '3px 9px', fontSize: 11 }}
              disabled={!canShiftRail(state.turf.railCourse)}
              onClick={onShiftRail}
              title="無料で内ラチを外側へ移動し、芝傷みを-26%改善します"
            >
              仮柵移動 ({state.turf.railCourse === 'A' ? 'Bへ' : state.turf.railCourse === 'B' ? 'Cへ' : '最外C'})
            </button>
            <button
              type="button"
              className="btn btn-turf"
              style={{ minHeight: 28, padding: '3px 9px', fontSize: 11 }}
              disabled={state.turf.wear === 0}
              onClick={onAerateTurf}
              title="低コストで芝の通気性を改善し、芝傷みを-18%回復します"
            >
              エアレーション補修 ({formatManYen(aerateCost)})
            </button>
            <button
              type="button"
              className="btn btn-turf"
              style={{ minHeight: 28, padding: '3px 9px', fontSize: 11 }}
              onClick={onResodTurf}
              title="芝を全面張り替えし、Aコース・芝傷み0%へ完全回復します"
            >
              全面芝張替 ({formatManYen(resodCost)})
            </button>
          </div>
          <div style={{ width: '100%', fontSize: 10.5, color: '#9cb8a8', marginTop: -2 }}>
            💡 仮柵移動：無料・内ラチ保護＆傷み-26% ／ エアレーション：低コストで傷み-18% ／ 全面芝張替：傷み0%＆Aコース完全回復 ｜ バイアス解説：{todayBias.detail}
          </div>
        </div>

        {/* ① ミッション＆進化状況コンパクトバー（1タップで達成条件・進捗バー詳細モーダルを開く） */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => setShowMissionStageModal(true)}
          style={{
            background: '#0b1e14',
            borderBottom: '1px solid #2b543e',
            padding: '6px 10px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 6,
            cursor: 'pointer',
            fontSize: 11,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', minWidth: 0 }}>
            <span
              className="tag-pill"
              style={{
                background: state.currentMission?.completed ? '#facc15' : '#991b1b',
                color: state.currentMission?.completed ? '#07120c' : '#ffffff',
                fontSize: 9.5,
              }}
            >
              {state.currentMission?.completed ? '✓ 達成' : '🎯 ミッション'}
            </span>
            <strong style={{ color: '#f3efe4' }}>
              {state.currentMission ? state.currentMission.title : '休催・馬場養生週'}
            </strong>
            <span className="mono" style={{ color: '#fde68a', fontSize: 10 }}>
              ★看板馬 {localStarCount}/3頭
            </span>
          </div>
          <div className="mono" style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#86efac', fontSize: 10.5, whiteSpace: 'nowrap' }}>
            <button
              type="button"
              className="tag-pill mono"
              onClick={(e) => {
                e.stopPropagation();
                onOpenRanking();
              }}
              style={{
                background: '#78350f',
                color: '#fef08a',
                border: '1px solid #facc15',
                cursor: 'pointer',
                fontWeight: 900,
                fontSize: 10,
                padding: '2px 7px',
              }}
            >
              🏆全国{ranking.bestRank}位 ›
            </button>
            <span>🏟️ {dioramaStageInfo.label}</span>
            <span style={{ color: '#fde68a' }}>詳細▸</span>
          </div>
        </div>

        {/* ライブ中継上部バー（ジオラマ外枠に配置しコース・馬群を遮らない） */}
        {liveSession && (
          <div
            style={{
              background: '#06110b',
              borderBottom: '1px solid #2b543e',
              padding: '5px 8px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 6,
              flexWrap: 'wrap',
              fontSize: 11,
            }}
          >
            <div className="mono" style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#fde68a' }}>
              <span style={{ background: '#b41e1e', color: '#ffffff', padding: '1px 5px', fontWeight: 900, fontSize: 10 }}>
                LIVE
              </span>
              <span style={{ fontWeight: 800 }}>{liveSession.cameraPhaseLabel}</span>
              <span style={{ color: '#86efac', fontWeight: 900 }}>残 {remainMeters}m</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {liveTop3.map((r, i) => {
                const wc = WAKU_COLORS[r.entry.waku] ?? '#ffffff';
                return (
                  <div key={r.entry.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <span className="mono" style={{ color: i === 0 ? '#facc15' : '#86efac', fontWeight: 900, fontSize: 10 }}>
                      {i + 1}位
                    </span>
                    <span
                      className="mono"
                      style={{
                        width: 15,
                        height: 15,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: wc,
                        color: r.entry.waku === 1 || r.entry.waku === 5 ? '#111' : '#fff',
                        fontSize: 10,
                        fontWeight: 900,
                      }}
                    >
                      {r.entry.waku}
                    </span>
                    <span style={{ color: '#f3efe4', fontWeight: 700, fontSize: 11, maxWidth: 88, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {r.entry.name}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="diorama-wrap">
          <canvas ref={canvasRef} width={768} height={432} />
        </div>

        {/* ライブ中継下部実況バー（ジオラマ外枠にスリム配置） */}
        {liveSession && (
          <div
            style={{
              background: '#07120c',
              borderTop: '1px solid #c49d40',
              borderBottom: '1px solid #2b543e',
              padding: '5px 10px',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              fontSize: 11.5,
            }}
          >
            <span className="tag-pill" style={{ background: '#c81414', color: '#ffffff', flexShrink: 0, fontWeight: 900 }}>
              実況
            </span>
            <span style={{ color: '#fefce8', fontWeight: 800, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {liveSession.commentary}
            </span>
          </div>
        )}

        {/* ジオラマ枠外1行ターフビジョン（コース・馬を隠さないコンパクト常設ステータス） */}
        <div
          className="mono"
          style={{
            background: '#050e09',
            borderTop: '1px solid #2b543e',
            borderBottom: '1px solid #1e3f2d',
            padding: '4px 10px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 6,
            fontSize: 10.5,
            color: '#86efac',
          }}
        >
          <span style={{ color: '#fde68a', fontWeight: 900 }}>
            {program.gradeLabel} {program.name}（{program.surface === 'dirt' ? 'ダート' : '芝'}{program.distance}m）
          </span>
          <span>
            馬場:{state.turf.going}({state.turf.railCourse}柵) / CV:{state.turf.cushionValue} / 傷み{state.turf.wear}% / 予想来場 {plPreview.attendance.toLocaleString()}人
          </span>
        </div>

        {/* ③ 本日のレース＆上位人気（経営系カードを断捨離し1〜3人気＋馬券誘導の2カラムに集約） */}
        <div
          className="park-info-strip"
          style={{
            padding: 10,
            background: '#091710',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: 8,
            fontSize: 11,
          }}
        >
          {/* 本日の1〜3番人気 */}
          <div style={{ background: '#0e2217', border: '1px solid #244734', padding: '7px 9px' }}>
            <div className="mono" style={{ fontSize: 10, fontWeight: 900, color: '#fde68a', marginBottom: 4 }}>
              本日の上位人気（1〜3番人気）
            </div>
            {top3Popular.map((h) => {
              const wc = WAKU_COLORS[h.waku] ?? '#ffffff';
              return (
                <div
                  key={h.id}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginTop: 3 }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, minWidth: 0 }}>
                    <span className="mono" style={{ color: '#86efac', fontWeight: 800 }}>
                      {h.popularity}人気
                    </span>
                    <span
                      className="mono"
                      style={{
                        width: 16,
                        height: 16,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: wc,
                        color: h.waku === 1 || h.waku === 5 ? '#111' : '#fff',
                        fontSize: 10,
                        fontWeight: 900,
                        flexShrink: 0,
                      }}
                    >
                      {h.waku}
                    </span>
                    <span style={{ color: '#f3efe4', fontWeight: 800, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {h.name}
                    </span>
                  </div>
                  <span className="mono" style={{ color: '#fde68a', fontWeight: 800, flexShrink: 0 }}>
                    {h.winOdds.toFixed(1)}倍
                  </span>
                </div>
              );
            })}
          </div>

          {/* 出馬表・マークシート誘導（財務内訳は経営タブへ集約） */}
          <div
            style={{
              background: program.isGraded && program.isScheduledMeeting && !state.meetingSettledThisWeek ? '#163d28' : '#0e2217',
              border: program.isGraded && program.isScheduledMeeting && !state.meetingSettledThisWeek ? '1.5px solid #c49d40' : '1px solid #244734',
              padding: '7px 9px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 6,
            }}
          >
            <div>
              <div style={{ fontWeight: 900, color: '#fde68a', fontSize: 11 }}>
                {program.isGraded && program.isScheduledMeeting && !state.meetingSettledThisWeek
                  ? `🎫 ${program.gradeLabel} 重賞マークシート発売中！`
                  : '📋 本日のレース・出馬表 ＆ 馬券'}
              </div>
              <div style={{ color: '#d1fae5', fontSize: 10.5, marginTop: 2, lineHeight: 1.4 }}>
                {program.isScheduledMeeting && !state.meetingSettledThisWeek
                  ? `特別・重賞の全レースでオーナー私財から馬券購入可能（購入済 ${state.activeTickets.length}点）。馬柱や★看板馬認定も出馬表から！`
                  : '今週は休催・馬場養生週です。下部バーから次の開催日へ進めます。'}
              </div>
            </div>
            <button
              type="button"
              className={`btn ${program.isScheduledMeeting && !state.meetingSettledThisWeek ? 'btn-brass' : 'btn-turf'}`}
              style={{ width: '100%', minHeight: 30, padding: '4px 8px', fontSize: 11 }}
              disabled={isRacing}
              onClick={onOpenRaceCardTab}
            >
              {program.isScheduledMeeting && !state.meetingSettledThisWeek
                ? '🎫 出馬表・馬券購入へ進む'
                : '📋 出馬表・オッズを見る'}
            </button>
          </div>
        </div>

        {/* ミッション＆スタンド進化詳細モーダル（Portal化） */}
        {showMissionStageModal && (
          <ModalPortal>
            <div className="modal-backdrop" onClick={() => setShowMissionStageModal(false)}>
              <div className="modal-window" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
                <div className="modal-head" style={{ gap: 10 }}>
                  <div>
                    <div className="mono" style={{ fontSize: 10, color: '#facc15', fontWeight: 900 }}>
                      MISSION &amp; RACECOURSE EVOLUTION STATUS
                    </div>
                    <h3 style={{ margin: '2px 0 0', fontSize: 15, color: '#ffffff' }}>
                      🎯 ミッション・看板馬 ＆ 🏟️ 外観進化状況
                    </h3>
                  </div>
                  <button
                    type="button"
                    className="btn btn-turf"
                    style={{ whiteSpace: 'nowrap', flexShrink: 0, minHeight: 28, padding: '4px 10px' }}
                    onClick={() => setShowMissionStageModal(false)}
                  >
                    閉じる
                  </button>
                </div>
                <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 12 }}>
                  <div style={{ background: '#0b2216', border: '1px solid #2b543e', padding: 10 }}>
                    <div style={{ fontWeight: 900, color: '#fde68a', marginBottom: 4 }}>🎯 本日の観戦ミッション</div>
                    {state.currentMission ? (
                      <>
                        <div style={{ fontWeight: 800, color: '#ffffff' }}>{state.currentMission.title}</div>
                        <div style={{ color: '#a7f3d0', fontSize: 11, marginTop: 2 }}>{state.currentMission.conditionLabel}</div>
                        <div className="mono" style={{ color: '#fde68a', fontSize: 11, marginTop: 4 }}>
                          報酬: +{formatManYen(state.currentMission.rewardCashMan)} / 認定+{state.currentMission.rewardAccPts}pt
                          {state.currentMission.completed ? '（✓ 達成済）' : ''}
                        </div>
                      </>
                    ) : (
                      <div style={{ color: '#cbd5e1' }}>休催週のためミッション待機中です。</div>
                    )}
                  </div>

                  <div style={{ background: '#0b2216', border: '1px solid #c49d40', padding: 10 }}>
                    <div style={{ fontWeight: 900, color: '#fde68a', marginBottom: 4 }}>
                      🏟️ 現在のスタンド段階：{dioramaStageInfo.label}
                    </div>
                    <div style={{ fontSize: 11, color: '#d1fae5', marginBottom: 6 }}>{dioramaStageInfo.nextHint}</div>
                    <div className="mono" style={{ fontSize: 11, color: '#cbd5e1' }}>
                      メインスタンド：Lv.{state.facilityLevels.main_stand ?? 1} / 5 ／ JRA認定：{state.accreditation.total}pt
                    </div>
                    <div style={{ height: 8, background: '#1e293b', borderRadius: 4, overflow: 'hidden', marginTop: 5 }}>
                      <div
                        style={{
                          height: '100%',
                          width: `${dioramaStage === 3 ? 100 : dioramaStage === 2 ? Math.min(100, Math.round((state.accreditation.total / 600) * 100)) : Math.min(100, Math.round((state.accreditation.total / 250) * 100))}%`,
                          background: '#facc15',
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </ModalPortal>
        )}
      </div>

      {/* 確定着順 ＆ JRA公式100円単位払戻金ボード */}
      {state.meetingSettledThisWeek && lastOutcome && (
        <div className="program-sheet" style={{ borderColor: lastOutcome.settledProgram.isGraded ? '#c49d40' : '#b41e1e' }}>
          {/* 重賞決着時の表彰式・ウィナーズサークル風リザルトカード（フラッシュ＋紙吹雪＋号外PNG導線） */}
          {lastOutcome.settledProgram.isGraded && (() => {
            const gTheme = getGradeThemeColors(lastOutcome.settledProgram.grade, lastOutcome.settledProgram.isAltGi);
            const confettiColors = ['#facc15', '#ffffff', '#f87171', '#4ade80', '#60a5fa'];
            return (
              <div
                className="ceremony-banner"
                style={{
                  background: gTheme.bg,
                  border: `2px solid ${gTheme.border}`,
                }}
              >
                {Array.from({ length: 14 }, (_, idx) => (
                  <span
                    key={idx}
                    className="ceremony-confetti"
                    style={{
                      left: `${4 + idx * 7}%`,
                      background: confettiColors[idx % confettiColors.length],
                      animationDelay: `${(idx % 5) * 0.28}s`,
                    }}
                  />
                ))}
                <div style={{ position: 'relative', zIndex: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                  <div>
                    <div className="mono" style={{ fontSize: 10.5, color: gTheme.accent, fontWeight: 900, letterSpacing: '0.1em' }}>
                      🏆 WINNER&apos;S CIRCLE // {lastOutcome.settledProgram.gradeLabel} 表彰式
                    </div>
                    <div style={{ fontSize: 19, fontWeight: 900, marginTop: 2 }}>
                      優勝：{lastOutcome.winner.name}
                      <span className="mono" style={{ fontSize: 12, marginLeft: 8, color: '#e2e8f0' }}>
                        （{lastOutcome.winner.jockey} / {formatTimeDisplay(lastOutcome.orderedRunners[0].finishTimeSec)}）
                      </span>
                    </div>
                    <div style={{ fontSize: 11.5, color: '#f1f5f9', marginTop: 2 }}>
                      {lastOutcome.settledProgram.name}を制覇！スタンドから万雷の拍手が送られています。
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <button type="button" className="btn btn-brass" onClick={onOpenExtraTab}>
                      📰 号外PNGを作成する
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}

          <div className="sheet-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span className="tag-pill" style={{ background: '#b41e1e', color: '#ffffff' }}>
                確定
              </span>
              <h2 className="sheet-title">
                {lastOutcome.settledProgram.gradeLabel} {lastOutcome.settledProgram.name} — 確定着順 ＆ 払戻金（100円単位）
              </h2>
              {lastOutcome.isPhotoFinish && (
                <span className="tag-pill" style={{ background: '#78350f', color: '#fde68a' }}>
                  📸 写真判定決着（{lastOutcome.margin12Label}差）
                </span>
              )}
              {lastOutcome.isNewRecord && (
                <span className="tag-pill" style={{ background: '#991b1b', color: '#fef08a' }}>
                  ⏱ COURSE RECORD 更新！
                </span>
              )}
            </div>

            <div style={{ display: 'flex', gap: 6 }}>
              <button type="button" className="btn btn-turf" onClick={onOpenPhotoModal}>
                📸 スリット写真判定を見る
              </button>
              <button type="button" className="btn btn-brass" onClick={onAdvanceOneWeek}>
                ▶ 翌週へ進む
              </button>
            </div>
          </div>

          {/* 馬券的中時の大型払戻バナー（オーナー私財への入金を明確表示） */}
          {lastOutcome.betPayoutMan > 0 && (
            <div
              style={{
                marginBottom: 10,
                padding: '10px 14px',
                background: 'linear-gradient(90deg, #14532d 0%, #166534 55%, #854d0e 100%)',
                border: '2px solid #facc15',
                color: '#ffffff',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 8,
                boxShadow: '0 4px 12px rgba(0, 0, 0, 0.25)',
              }}
            >
              <div style={{ fontWeight: 900, fontSize: 14, color: '#fef08a' }}>
                🎯 馬券的中！払戻金 +{formatManYen(lastOutcome.betPayoutMan)}（オーナー私財へ入金済）
              </div>
              <div className="mono" style={{ fontSize: 11.5, color: '#ecfdf5', whiteSpace: 'nowrap' }}>
                投資 {formatManYen(lastOutcome.totalBetStakeMan)} → 収支{' '}
                {lastOutcome.betPayoutMan - lastOutcome.totalBetStakeMan >= 0 ? '+' : ''}
                {formatManYen(lastOutcome.betPayoutMan - lastOutcome.totalBetStakeMan)}
              </div>
            </div>
          )}

          {/* 勝因インサイト（effectivePower breakdown 上位2要因連動） */}
          {lastOutcome.winReasonSummary && (
            <div
              style={{
                marginBottom: 10,
                padding: '8px 12px',
                background: '#f8f5ed',
                borderLeft: '4px solid #c8102e',
                borderTop: '1px solid #d6d0c0',
                borderRight: '1px solid #d6d0c0',
                borderBottom: '1px solid #d6d0c0',
                fontSize: 12.5,
                fontWeight: 800,
                color: '#111111',
              }}
            >
              {lastOutcome.winReasonSummary}
            </div>
          )}

          {/* 今週の開催収支＆経営レポート（1画面で売上・支出・純損益・認定増減・芝傷み変化を明快表示） */}
          {state.lastPL && (
            <div
              style={{
                marginBottom: 12,
                padding: '10px 12px',
                background: state.lastPL.operatingProfit >= 0 ? '#0c2216' : '#2a1012',
                border: state.lastPL.operatingProfit >= 0 ? '1.5px solid #2c5840' : '1.5px solid #ef4444',
                color: '#f3efe4',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 6,
                  marginBottom: 8,
                }}
              >
                <strong style={{ fontSize: 12, color: '#fde68a' }}>
                  📊 今週の開催収支 ＆ 経営レポート（来場 {state.lastPL.attendance.toLocaleString()}人 / 売上規模 {formatManYen(state.lastPL.handleTotal)}）
                </strong>
                <div className="mono" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', fontSize: 11 }}>
                  <span
                    className="tag-pill"
                    style={{
                      background: lastOutcome.accreditationDelta >= 0 ? '#14532d' : '#7f1d1d',
                      color: '#fef08a',
                    }}
                  >
                    認定スコア: {state.accreditation.total}pt ({lastOutcome.accreditationDelta >= 0 ? '+' : ''}
                    {lastOutcome.accreditationDelta}pt)
                  </span>
                  <span
                    className="tag-pill"
                    style={{
                      background: state.turf.wear >= 65 ? '#7f1d1d' : '#1e3a28',
                      color: state.turf.wear >= 65 ? '#fecaca' : '#bbf7d0',
                    }}
                  >
                    芝傷み: {state.turf.wear}% ({lastOutcome.wearDelta >= 0 ? '+' : ''}
                    {lastOutcome.wearDelta}%)
                  </span>
                </div>
              </div>

              <div
                className="mono"
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(125px, 1fr))',
                  gap: 6,
                  fontSize: 11,
                }}
              >
                <div style={{ background: 'rgba(255,255,255,0.06)', padding: '5px 8px' }}>
                  <div style={{ color: '#86efac', fontSize: 10 }}>開催総収入</div>
                  <div style={{ fontWeight: 900, fontSize: 13 }}>+{formatManYen(state.lastPL.revenue.total)}</div>
                </div>
                <div style={{ background: 'rgba(255,255,255,0.06)', padding: '5px 8px' }}>
                  <div style={{ color: '#fca5a5', fontSize: 10 }}>賞金負担</div>
                  <div style={{ fontWeight: 900, fontSize: 13 }}>-{formatManYen(state.lastPL.expenses.prizeBurden)}</div>
                </div>
                <div style={{ background: 'rgba(255,255,255,0.06)', padding: '5px 8px' }}>
                  <div style={{ color: '#fca5a5', fontSize: 10 }}>設備固定維持費</div>
                  <div style={{ fontWeight: 900, fontSize: 13 }}>-{formatManYen(state.lastPL.expenses.facilityFixed)}</div>
                </div>
                <div style={{ background: 'rgba(255,255,255,0.06)', padding: '5px 8px' }}>
                  <div style={{ color: '#fca5a5', fontSize: 10 }}>芝養生・運営費</div>
                  <div style={{ fontWeight: 900, fontSize: 13 }}>
                    -{formatManYen(state.lastPL.expenses.turfMaintenance + state.lastPL.expenses.staffAndOps)}
                  </div>
                </div>
                <div
                  style={{
                    background: state.lastPL.operatingProfit >= 0 ? 'rgba(21, 128, 61, 0.35)' : 'rgba(185, 28, 28, 0.45)',
                    border: '1px solid #c49d40',
                    padding: '5px 8px',
                  }}
                >
                  <div style={{ color: '#fde68a', fontSize: 10 }}>
                    営業純損益（報酬 {formatManYen(state.lastPL.ownerSalaryPaid)}）
                  </div>
                  <div
                    style={{
                      fontWeight: 900,
                      fontSize: 14,
                      color: state.lastPL.operatingProfit >= 0 ? '#fef08a' : '#fca5a5',
                    }}
                  >
                    {state.lastPL.operatingProfit >= 0 ? '+' : ''}
                    {formatManYen(state.lastPL.operatingProfit)}
                  </div>
                </div>
              </div>
            </div>
          )}

          {lastOutcome.settledTicketDetails.length > 0 && (
            <div
              style={{
                marginBottom: 10,
                padding: '8px 12px',
                background: lastOutcome.betPayoutMan > 0 ? '#ecfdf5' : '#f8fafc',
                border: lastOutcome.betPayoutMan > 0 ? '2px solid #15803d' : '1px solid #cbd5e1',
                fontSize: 12,
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                gap: 8,
              }}
            >
              <div>
                <strong>
                  {lastOutcome.betPayoutMan > 0
                    ? `🎯 オーナー馬券的中！ 払戻合計 ${formatManYen(lastOutcome.betPayoutMan)}`
                    : 'オーナー購入馬券は不的中でした'}
                </strong>{' '}
                （購入総額 {formatManYen(lastOutcome.totalBetStakeMan)} / 収支{' '}
                {lastOutcome.betPayoutMan - lastOutcome.totalBetStakeMan >= 0 ? '+' : ''}
                {formatManYen(lastOutcome.betPayoutMan - lastOutcome.totalBetStakeMan)}）
              </div>
              <div className="mono" style={{ fontSize: 11 }}>
                {lastOutcome.settledTicketDetails
                  .filter((d) => d.won)
                  .map((d) => `${BET_TYPE_LABELS[d.ticket.type]}(${d.appliedYen100}円)→+${formatManYen(d.payoutMan)}`)
                  .join(' / ')}
              </div>
            </div>
          )}

          <div className="grid-2">
            {/* 上位5着までの着順・タイム・着差 */}
            <div style={{ overflowX: 'auto' }}>
              <table className="jra-table">
                <thead>
                  <tr>
                    <th>着</th>
                    <th>枠</th>
                    <th>馬名</th>
                    <th>人気</th>
                    <th>タイム</th>
                    <th>着差</th>
                  </tr>
                </thead>
                <tbody>
                  {lastOutcome.orderedRunners.slice(0, 5).map((r, idx, arr) => {
                    const prev = idx > 0 ? arr[idx - 1] : null;
                    const diff = prev ? Math.max(0, r.finishTimeSec - prev.finishTimeSec) : 0;
                    const wc = WAKU_COLORS[r.entry.waku] ?? '#fff';
                    return (
                      <tr key={r.entry.id}>
                        <td className="mono" style={{ fontWeight: 900 }}>
                          {idx + 1}着
                        </td>
                        <td>
                          <span
                            className="mono"
                            style={{
                              display: 'inline-flex',
                              width: 20,
                              height: 20,
                              alignItems: 'center',
                              justifyContent: 'center',
                              background: wc,
                              color: r.entry.waku === 1 || r.entry.waku === 5 ? '#111' : '#fff',
                              border: r.entry.waku === 1 ? '1px solid #94a3b8' : undefined,
                              fontWeight: 900,
                            }}
                          >
                            {r.entry.waku}
                          </span>
                        </td>
                        <td>
                          <strong>{r.entry.name}</strong>
                        </td>
                        <td className="mono">{r.entry.popularity}人気</td>
                        <td className="mono">{formatTimeDisplay(r.finishTimeSec)}</td>
                        <td className="mono">{idx === 0 ? '-' : formatMarginFromSec(diff)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* JRA公式スタイル 100円あたり払戻金一覧 */}
            <div style={{ background: '#091810', color: '#f3efe4', border: '1px solid #284e3a', padding: 10 }}>
              <div className="mono" style={{ fontSize: 11, fontWeight: 900, color: '#fde68a', marginBottom: 6 }}>
                OFFICIAL PAYOUTS (100円あたりの払戻金)
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 12 }} className="mono">
                <div style={{ background: '#0e2418', padding: 7, border: '1px solid #244834' }}>
                  <div style={{ color: '#86efac', fontSize: 10 }}>単勝</div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 3, fontWeight: 900 }}>
                    <span>{lastOutcome.officialPayouts.win.waku}番</span>
                    <span style={{ color: '#fde68a' }}>{lastOutcome.officialPayouts.win.yen100.toLocaleString()}円</span>
                  </div>
                </div>

                <div style={{ background: '#0e2418', padding: 7, border: '1px solid #244834' }}>
                  <div style={{ color: '#86efac', fontSize: 10 }}>馬連</div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 3, fontWeight: 900 }}>
                    <span>{lastOutcome.officialPayouts.quinella.pairLabel}</span>
                    <span style={{ color: '#fde68a' }}>
                      {lastOutcome.officialPayouts.quinella.yen100.toLocaleString()}円
                    </span>
                  </div>
                </div>

                <div style={{ background: '#0e2418', padding: 7, border: '1px solid #244834' }}>
                  <div style={{ color: '#86efac', fontSize: 10 }}>複勝</div>
                  {lastOutcome.officialPayouts.places.map((pl) => (
                    <div key={pl.waku} style={{ display: 'flex', justifyContent: 'space-between', marginTop: 2 }}>
                      <span>{pl.waku}番</span>
                      <span>{pl.yen100.toLocaleString()}円</span>
                    </div>
                  ))}
                </div>

                <div style={{ background: '#0e2418', padding: 7, border: '1px solid #244834' }}>
                  <div style={{ color: '#86efac', fontSize: 10 }}>ワイド</div>
                  {lastOutcome.officialPayouts.wides.map((wd) => (
                    <div key={wd.pairLabel} style={{ display: 'flex', justifyContent: 'space-between', marginTop: 2 }}>
                      <span>{wd.pairLabel}</span>
                      <span>{wd.yen100.toLocaleString()}円</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 段階的開示：コース平面図・馬場データ ＆ 認定4軸・履歴トグルバー（デフォルト折りたたみ） */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
        <button
          type="button"
          className={`btn ${showBlueprint ? 'btn-brass' : 'btn-turf'}`}
          style={{ flex: '1 1 240px' }}
          onClick={() => setShowBlueprint((v) => !v)}
        >
          📐 {showBlueprint ? 'コース平面図・馬場詳細を閉じる ▲' : 'コース詳細・JRA平面図を開く ▼'}
        </button>
        <button
          type="button"
          className={`btn ${showAccreditationDetails ? 'btn-brass' : 'btn-turf'}`}
          style={{ flex: '1 1 240px' }}
          onClick={() => setShowAccreditationDetails((v) => !v)}
        >
          📊 {showAccreditationDetails ? '認定4軸・開催履歴を閉じる ▲' : `認定4軸スコア(${state.accreditation.total}pt)・開催履歴を開く ▼`}
        </button>
      </div>

      {/* シングルループJRA風コース平面図（ブループリントCanvas）＆ 馬場・クッション値バイアス分析 */}
      {showBlueprint && (
      <div className="dark-board" style={{ padding: 12 }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
            gap: 12,
            alignItems: 'center',
          }}
        >
          <div style={{ background: '#05100a', border: '1px solid #28503b', padding: 6 }}>
            <canvas
              ref={blueprintRef}
              width={560}
              height={175}
              style={{ width: '100%', height: 'auto', display: 'block' }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12 }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                borderBottom: '1px solid #234734',
                paddingBottom: 5,
              }}
            >
              <span className="mono" style={{ fontWeight: 900, color: '#fde68a' }}>
                JRA COURSE BLUEPRINT &amp; TURF TELEMETRY
              </span>
              <button
                type="button"
                className="btn btn-turf"
                style={{ minHeight: 26, padding: '2px 9px', fontSize: 11 }}
                onClick={onOpenProgramBoard}
              >
                📅 年間番組・重賞編成へ
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
              <div style={{ background: '#07140d', border: '1px solid #214431', padding: '6px 8px' }}>
                <div style={{ fontSize: 10, color: '#8ab39c' }}>時計・クッション傾向</div>
                <div style={{ fontWeight: 800, color: '#86efac', marginTop: 2 }}>{trackBias.clockTrend}</div>
              </div>
              <div style={{ background: '#07140d', border: '1px solid #214431', padding: '6px 8px' }}>
                <div style={{ fontSize: 10, color: '#8ab39c' }}>有利脚質バイアス</div>
                <div style={{ fontWeight: 800, color: '#fde68a', marginTop: 2 }}>{trackBias.favoredStyle}</div>
              </div>
            </div>

            <div style={{ fontSize: 11, color: '#d5e6dc', lineHeight: 1.45 }}>
              <strong>仮柵運用：</strong> {trackBias.railStatusNote}
              <br />
              <span style={{ color: '#9cb8a8' }}>
                ※芝傷み60%超で時計がかかり集客・ネット売上が低下します。仮柵移動（A→B→C）または芝張替で馬場品質を維持してください。
              </span>
            </div>
          </div>
        </div>
      </div>
      )}

      {/* JRA認定スコア 4軸内訳 ＆ マイルストーン進行（折りたたみ対応） */}
      {showAccreditationDetails && (
      <>
      <div className="program-sheet">
        <div className="sheet-header">
          <div>
            <h2 className="sheet-title">JRA 競馬場認定スコア進行（4軸評価・最大1000pt）</h2>
            <div style={{ fontSize: 11, color: '#4e5a53', marginTop: 2 }}>
              馬場品質・施設満足度・重賞実績・売上規模の4軸合計でオリジナル重賞枠（GIII → GII → GI → 国際GI）が解放されます。
            </div>
          </div>
          <span
            className="mono"
            style={{
              background: '#0b1911',
              color: '#f6d365',
              border: '1px solid #c49d40',
              padding: '5px 11px',
              fontSize: 13,
              fontWeight: 900,
            }}
          >
            現在 {state.accreditation.total} / 1000 pt
          </span>
        </div>

        <div className="grid-4" style={{ marginBottom: 12 }}>
          {[
            { label: '1. 馬場品質', val: state.accreditation.turfQuality, hint: '芝傷み軽減・暗渠排水・適正クッション値' },
            { label: '2. 施設満足度', val: state.accreditation.facilitySatisfaction, hint: '設備拡張レベル・私財記念碑の建設' },
            { label: '3. 重賞・開催実績', val: state.accreditation.gradedTrackRecord, hint: '開催実績の蓄積・重賞成功・レコード' },
            { label: '4. 売上規模', val: state.accreditation.salesScale, hint: '場内および全国ネット投票の平均売上' },
          ].map((axis) => (
            <div key={axis.label} className="white-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 900, fontSize: 12 }}>
                <span>{axis.label}</span>
                <span className="mono" style={{ color: '#14532d' }}>
                  {axis.val} / 250pt
                </span>
              </div>
              <div
                style={{
                  height: 7,
                  background: '#e5e7eb',
                  border: '1px solid #cbd5e1',
                  margin: '6px 0',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    height: '100%',
                    width: `${Math.min(100, (axis.val / 250) * 100)}%`,
                    background: '#15803d',
                  }}
                />
              </div>
              <div style={{ fontSize: 10, color: '#526058' }}>{axis.hint}</div>
            </div>
          ))}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))', gap: 8 }}>
          {ACCREDITATION_MILESTONES.map((ms) => {
            const reached = state.accreditation.total >= ms.score;
            return (
              <div
                key={ms.score}
                style={{
                  padding: 10,
                  background: reached ? '#0e291b' : '#ffffff',
                  color: reached ? '#f3efe4' : '#1e293b',
                  border: reached ? '2px solid #c49d40' : '1px solid #c5bca7',
                  fontSize: 11,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 900 }}>
                  <span className="mono" style={{ color: reached ? '#fde68a' : '#123c27' }}>
                    {ms.score}pt
                  </span>
                  <span>{reached ? '✓ 認定済' : '未到達'}</span>
                </div>
                <div style={{ fontWeight: 900, fontSize: 12, marginTop: 3 }}>{ms.tierName}</div>
                <div style={{ marginTop: 3, color: reached ? '#bbf7d0' : '#475569', lineHeight: 1.4 }}>{ms.unlocked}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 直近開催結果・経営履歴 */}
      <div className="program-sheet">
        <div className="sheet-header">
          <h2 className="sheet-title">直近の開催リザルト ＆ 法人収支ログ</h2>
          <span className="mono" style={{ fontSize: 11, color: '#4e5a53' }}>
            通算 {state.meetingCount} 開催消化
          </span>
        </div>

        {state.history.length === 0 ? (
          <div className="white-card" style={{ fontSize: 12, color: '#4e5a53' }}>
            まだ開催実績がありません。「🏁 今週の開催を実行」または下部の「▶ 次の開催日」から初開催をスタートしてください。
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="jra-table">
              <thead>
                <tr>
                  <th>日程</th>
                  <th>メイン競走</th>
                  <th>条件・馬場</th>
                  <th>1着馬（人気・単勝）</th>
                  <th>タイム</th>
                  <th>来場者数</th>
                  <th>営業損益</th>
                </tr>
              </thead>
              <tbody>
                {state.history.slice(0, 10).map((item) => (
                  <tr key={item.id}>
                    <td className="mono">
                      {item.year}年{item.month}月{item.week}週
                    </td>
                    <td>
                      <span className={`grade-badge grade-${item.grade} mono`} style={{ marginRight: 6 }}>
                        {item.gradeLabel}
                      </span>
                      <strong>{item.raceName}</strong>
                    </td>
                    <td className="mono">
                      {item.surface === 'dirt' ? 'ダ' : '芝'}
                      {item.distance}m ({item.going})
                    </td>
                    <td>
                      <strong>{item.winnerName}</strong> ({item.winnerPop}人気 / {item.winnerOdds}倍)
                    </td>
                    <td className="mono">
                      {formatTimeDisplay(item.winTimeSec)}
                      {item.isRecord && (
                        <span style={{ color: '#b41e1e', fontWeight: 900, marginLeft: 4 }}>[R]</span>
                      )}
                    </td>
                    <td className="mono">{item.attendance.toLocaleString()}人</td>
                    <td
                      className="mono"
                      style={{
                        fontWeight: 800,
                        color: item.operatingProfit >= 0 ? '#15803d' : '#b41e1e',
                      }}
                    >
                      {item.operatingProfit >= 0 ? '+' : ''}
                      {formatManYen(item.operatingProfit)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      </>
      )}
    </div>
  );
};
