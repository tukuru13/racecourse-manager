import React, { useEffect, useRef, useState } from 'react';
import { AnnualProgramBoard } from './components/AnnualProgramBoard';
import { AnnualReportModal } from './components/AnnualReportModal';
import { CommunityAndFanBoardView } from './components/CommunityAndFanBoardView';
import { ExtraMilestoneModal, type ExtraMilestonePayload } from './components/ExtraMilestoneModal';
import { ExtraNewspaperView } from './components/ExtraNewspaperView';
import { FacilitiesFinanceView } from './components/FacilitiesFinanceView';
import { FastForwardModal } from './components/FastForwardModal';
import { GradedRaceCreatorModal } from './components/GradedRaceCreatorModal';
import { GradedRaceCutInOverlay } from './components/GradedRaceCutInOverlay';
import { MarksheetBettingView } from './components/MarksheetBettingView';
import { MobileAppShell } from './components/MobileAppShell';
import { type OpeningModalMode, OpeningPrologueModal } from './components/OpeningPrologueModal';
import { ModalPortal } from './components/ModalPortal';
import { ParkManagementView } from './components/ParkManagementView';
import { formatManYen, PersistentHudAndNav } from './components/PersistentHudAndNav';
import { PhotoFinishModal } from './components/PhotoFinishModal';
import { NationalRankingModal, TenYearEndingModal } from './components/RankingAndEndingModal';
import { getDioramaStage } from './renderers/dioramaRenderer';
import {
  MILESTONE_DEFINITIONS,
  type SecretaryMilestoneEvent,
  SecretaryMilestoneModal,
} from './components/SecretaryMilestoneModal';
import { type SecretaryActionId, SecretaryNavBar } from './components/SecretaryNavBar';
import { NPC_MASTERS } from './data/npcs';
import { FACILITY_MASTERS, OWNER_MONUMENTS } from './data/presetsAndMaster';
import { calculateAccreditation } from './engine/accreditationEngine';
import {
  BANK_LOAN_PLANS,
  canRequestBridgeLoan,
  getActiveMeetingProgram,
  getFacilityUpgradeCost,
  getMaxBridgeLoanMan,
  isTrialConditionMet,
} from './engine/economyEngine';
import { findRecommendedScheduleSlot, findScheduleConflict } from './engine/programEngine';
import {
  createLiveRaceSession,
  fastFinishRaceSession,
  type LiveRaceSession,
  stepLiveRaceTick,
} from './engine/racePhysicsEngine';
import {
  advanceOneWeek,
  clearSavedGameState,
  createNewGameState,
  createUnfoundedBootState,
  type FastForwardMode,
  type FastForwardOptions,
  type FastForwardReport,
  generateFieldEntries,
  loadGameState,
  type MeetingSettlementOutcome,
  runFastForward,
  saveGameState,
  settleCompletedLiveSession,
} from './engine/simulationEngine';
import {
  fadeOutRaceAudio,
  isMp3HoofLoopActive,
  playBetHitSE,
  playFanfareSE,
  playGoalCheerSE,
  playHoofBeatSE,
  playSlitShutterSE,
  startRaceAudio,
  trigger200mFinalCheer,
  trigger600mCheerSwell,
  unlockAudioContext,
} from './engine/soundEngine';
import {
  applyFullResod,
  applyPartialAeration,
  applyRailShift,
  getAerationCostMan,
  getResodCostMan,
  refreshTurfTelemetry,
} from './engine/turfEngine';
import type {
  ActiveTabId,
  AdmissionPlanId,
  BetTicket,
  CourseConfig,
  CustomGradedRace,
  DividendPolicyId,
  GameState,
  GradedSlotKey,
  NpcId,
  TurfPolicyId,
} from './types/game';

export const App: React.FC = () => {
  const [state, setState] = useState<GameState>(() => loadGameState() ?? createUnfoundedBootState());
  const [activeTab, setActiveTab] = useState<ActiveTabId>('park');
  const [prologueModal, setPrologueModal] = useState<{ open: boolean; mode: OpeningModalMode }>(() => ({
    open: !state.initialized,
    mode: 'first_boot',
  }));
  const [milestoneEvent, setMilestoneEvent] = useState<SecretaryMilestoneEvent | null>(null);
  const [extraMilestone, setExtraMilestone] = useState<ExtraMilestonePayload | null>(null);
  const [rankingModalOpen, setRankingModalOpen] = useState<boolean>(false);
  const [stageEvoBanner, setStageEvoBanner] = useState<2 | 3 | null>(null);
  const [ffModalOpen, setFfModalOpen] = useState<boolean>(false);
  const [creatorSlot, setCreatorSlot] = useState<GradedSlotKey | null>(null);
  const [lastFFReport, setLastFFReport] = useState<FastForwardReport | null>(null);
  const [liveSession, setLiveSession] = useState<LiveRaceSession | null>(null);
  const [gradedCutInOpen, setGradedCutInOpen] = useState<boolean>(false);
  const [lastOutcome, setLastOutcome] = useState<MeetingSettlementOutcome | null>(null);
  const [followCamera, setFollowCamera] = useState<boolean>(true);
  const [highlightedFacilityId, setHighlightedFacilityId] = useState<string | null>(null);
  const [photoModal, setPhotoModal] = useState<{ open: boolean; animate: boolean }>({
    open: false,
    animate: false,
  });
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const stateRef = useRef<GameState>(state);
  stateRef.current = state;

  useEffect(() => {
    if (state.initialized) {
      saveGameState(state);
    }
  }, [state]);

  // 節目マイルストーン＆初の危機・芝傷み60%超の秘書カットイン自動検知
  useEffect(() => {
    if (!state.initialized || prologueModal.open || liveSession || milestoneEvent) return;
    const seen = new Set(state.seenMilestones ?? []);
    const candidates: [string, boolean][] = [
      ['tier_850', state.accreditation.total >= 850],
      ['tier_600', state.accreditation.total >= 600],
      ['tier_350', state.accreditation.total >= 350],
      ['tier_150', state.accreditation.total >= 150],
      ['first_crisis', state.cash < 300],
      ['first_wear_60', state.turf.wear >= 60],
    ];
    for (const [id, met] of candidates) {
      if (met && !seen.has(id) && MILESTONE_DEFINITIONS[id]) {
        setState((prev) => ({
          ...prev,
          seenMilestones: [...(prev.seenMilestones ?? []), id],
        }));
        setMilestoneEvent(MILESTONE_DEFINITIONS[id]);
        break;
      }
    }
    if (milestoneEvent || extraMilestone) return;
    const totalAtt = state.history.reduce((s, r) => s + r.attendance, 0);
    const hasRec = Object.keys(state.courseRecords).length > 0;
    const hasHof = Object.keys(state.hallOfFame).length > 0;
    const heldGrades = new Set(state.history.map((h) => h.grade));
    const extraChecks: (ExtraMilestonePayload & { met: boolean })[] = [
      { id: 'extra_att_500k', met: totalAtt >= 500000, headline: '累計来場50万人突破！', subtext: '全国から50万人のファンが訪れた伝説の競馬場となりました！記念号外を保存・シェアできます。', edition: 'attendance_milestone' },
      { id: 'extra_att_100k', met: totalAtt >= 100000, headline: '累計来場10万人突破！', subtext: '累計来場者がついに10万人を突破しました！記念号外が発行されました。', edition: 'attendance_milestone' },
      { id: 'extra_att_50k', met: totalAtt >= 50000, headline: '累計来場5万人突破！', subtext: '地元に愛される名所として累計来場5万人を達成しました！', edition: 'attendance_milestone' },
      { id: 'extra_att_10k', met: totalAtt >= 10000, headline: '累計来場1万人突破！', subtext: '開業初の大きな節目・累計来場1万人を突破しました！', edition: 'attendance_milestone' },
      { id: 'extra_first_hof', met: hasHof, headline: '当場初の殿堂馬が誕生！', subtext: '歴史に名を刻む初代殿堂馬が誕生しました！記念号外を保存できます。', edition: 'record_hof' },
      { id: 'extra_first_record', met: hasRec && state.meetingCount >= 2, headline: '公式コースレコード更新！', subtext: '当場のコースレコードが塗り替えられました！記念号外が発行されました。', edition: 'record_hof' },
      { id: 'extra_first_intl', met: heldGrades.has('INTL_G1'), headline: '史上初の国際GI開催達成！', subtext: '世界の強豪馬を迎えた歴史的な国際GI開催を達成しました！', edition: 'prestige_milestone' },
      { id: 'extra_first_g1', met: heldGrades.has('G1'), headline: '当場初の国内GI開催達成！', subtext: '国内最高峰GIをついに主催しました！記念号外が発行されました。', edition: 'prestige_milestone' },
      { id: 'extra_first_g2', met: heldGrades.has('G2'), headline: '当場初のGII重賞開催達成！', subtext: '伝統のGII戦線へ参入しました！記念号外が発行されました。', edition: 'prestige_milestone' },
      { id: 'extra_first_g3', met: heldGrades.has('G3'), headline: '当場初のGIII重賞開催達成！', subtext: '初のオリジナル重賞GIIIが大盛況のうちに幕を閉じました！', edition: 'prestige_milestone' },
    ];
    for (const item of extraChecks) {
      if (item.met && !seen.has(item.id)) {
        setState((prev) => ({
          ...prev,
          seenMilestones: [...(prev.seenMilestones ?? []), item.id],
        }));
        playFanfareSE(state.soundEnabled, 'G1');
        setExtraMilestone({ id: item.id, headline: item.headline, subtext: item.subtext, edition: item.edition });
        break;
      }
    }
  }, [
    state.initialized,
    state.accreditation.total,
    state.cash,
    state.turf.wear,
    state.seenMilestones,
    state.history,
    state.courseRecords,
    state.hallOfFame,
    state.meetingCount,
    state.soundEnabled,
    prologueModal.open,
    liveSession,
    milestoneEvent,
    extraMilestone,
  ]);

  const notify = (msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 3400);
  };

  const program = getActiveMeetingProgram(state);

  const handleConfirmFounding = (prefId: string, trackName: string, course: CourseConfig) => {
    const fresh = createNewGameState(prefId, trackName, course);
    setState(fresh);
    setLiveSession(null);
    setLastOutcome(null);
    setMilestoneEvent(null);
    setPrologueModal({ open: false, mode: 'setup' });
    setLastFFReport(null);
    setActiveTab('park');
    notify(`「${fresh.trackName}」が開業しました！運営秘書ロボの案内で初回レースを発走してください。`);
  };

  const handleRestartFromPrologue = () => {
    clearSavedGameState();
    const boot = createUnfoundedBootState();
    setState(boot);
    setLiveSession(null);
    setLastOutcome(null);
    setMilestoneEvent(null);
    setLastFFReport(null);
    setActiveTab('park');
    setPrologueModal({ open: true, mode: 'first_boot' });
    notify('データを初期化し、プロローグ（新規開業）から再スタートします。');
  };

  const handleSkipTutorial = () => {
    setState((prev) => ({ ...prev, tutorialStep: 6 }));
    notify('チュートリアルをスキップしました。運営秘書ロボは全タブで最優先アドバイスを継続案内します。');
  };

  useEffect(() => {
    if (activeTab === 'park' && highlightedFacilityId) {
      const t = window.setTimeout(() => setHighlightedFacilityId(null), 2200);
      return () => window.clearTimeout(t);
    }
  }, [activeTab, highlightedFacilityId]);

  const handleSelectTab = (tab: ActiveTabId) => {
    setActiveTab(tab);
    if (tab === 'facilities' && (state.tutorialStep ?? 6) === 2) {
      setState((prev) => ({ ...prev, tutorialStep: 3 }));
    } else if (tab === 'program' && (state.tutorialStep ?? 6) === 4 && state.accreditation.total >= 150) {
      setState((prev) => ({ ...prev, tutorialStep: 5 }));
    }
  };

  const handleSecretaryAction = (action: SecretaryActionId) => {
    if (action === 'start_race') {
      handleStartLiveRace();
    } else if (action === 'next_meeting') {
      handleRunFastForward({ kind: 'next_meeting' });
    } else if (action === 'shift_rail') {
      handleShiftRail();
    } else if (action === 'confirm_turf_step') {
      setState((prev) => ({ ...prev, tutorialStep: (prev.tutorialStep ?? 6) === 1 ? 2 : prev.tutorialStep }));
      notify('馬場管理を確認しました！次は「設備・馬場・二層財務」タブを見てみましょう。');
    } else if (action === 'open_finance') {
      handleSelectTab('facilities');
    } else if (action === 'open_community') {
      handleSelectTab('community');
    } else if (action === 'open_marksheet') {
      handleSelectTab('racecard');
    } else if (action === 'open_program') {
      handleSelectTab('program');
    } else if (action === 'open_extra') {
      handleSelectTab('extra');
    } else if (action === 'open_park') {
      handleSelectTab('park');
    }
  };

  const handleMilestoneCta = (target: SecretaryMilestoneEvent['ctaTarget']) => {
    setMilestoneEvent(null);
    if (target === 'program') {
      setActiveTab('program');
      if ((state.tutorialStep ?? 3) === 2 && state.accreditation.total >= 150) {
        setState((prev) => ({ ...prev, tutorialStep: 3 }));
      }
    } else if (target === 'facilities') {
      setActiveTab('facilities');
    } else if (target === 'racecard') {
      setActiveTab('racecard');
    } else if (target === 'shift_rail') {
      handleShiftRail();
    }
  };

  const applyCompletedRaceSession = (completed: LiveRaceSession, autoPhotoReveal: boolean) => {
    const soundOn = stateRef.current.soundEnabled;
    const outcome = settleCompletedLiveSession(stateRef.current, completed);
    const nextTut =
      (outcome.nextState.tutorialStep ?? 3) === 0 ? (1 as const) : outcome.nextState.tutorialStep;
    setState({ ...outcome.nextState, tutorialStep: nextTut });
    setLiveSession(null);
    setLastOutcome(outcome);
    if (outcome.isPhotoFinish && autoPhotoReveal) {
      playSlitShutterSE(soundOn);
      setPhotoModal({ open: true, animate: true });
    }
    fadeOutRaceAudio();
    playGoalCheerSE(soundOn);
    if (outcome.betPayoutMan > 0) {
      window.setTimeout(() => playBetHitSE(soundOn), 340);
    }
    const pl = outcome.nextState.lastPL!;
    const milestoneTxt = outcome.unlockedMilestoneName ? ` ★${outcome.unlockedMilestoneName}解放！` : '';
    const betTxt = outcome.betPayoutMan > 0 ? ` / 馬券払戻 +${formatManYen(outcome.betPayoutMan)}` : '';
    notify(
      `${outcome.settledProgram.name} 1着:${outcome.winner.name} (${outcome.margin12Label}) | 営業損益 ${pl.operatingProfit >= 0 ? '+' : ''}${formatManYen(pl.operatingProfit)}${betTxt}${milestoneTxt}`,
    );
  };

  // ライブ中継アニメーションループ (1x / 2x / 4x 速度切替・蹄音SE・即決着ルール対応)
  useEffect(() => {
    if (!liveSession) return;
    if (liveSession.completed) {
      const timer = window.setTimeout(() => {
        applyCompletedRaceSession(liveSession, true);
      }, 420);
      return () => window.clearTimeout(timer);
    }

    const interval = window.setInterval(() => {
      setLiveSession((prev) => {
        if (!prev || prev.completed) return prev;
        const next: LiveRaceSession = {
          ...prev,
          runners: prev.runners.map((r) => ({ ...r })),
        };
        const ticks = stateRef.current.raceSpeed;
        for (let i = 0; i < ticks; i++) {
          stepLiveRaceTick(next);
          if (next.completed) break;
        }
        if (!next.completed) {
          const prevLeadProg = Math.max(...prev.runners.map((r) => r.progress));
          const leadProg = Math.max(...next.runners.map((r) => r.progress));
          const dist = next.program.distance;
          const prevRemainM = ((100 - prevLeadProg) / 100) * dist;
          const curRemainM = ((100 - leadProg) / 100) * dist;
          // 残り600m通過：cheer_swell.mp3 を1.5秒かけて 0.0→0.45 へフェードイン
          if (prevRemainM > 600 && curRemainM <= 600) {
            trigger600mCheerSwell(stateRef.current.soundEnabled);
          }
          // 残り200m突入：cheer_goal.mp3 (gain 0.65) ＋ hoofbeats playbackRate 1.18
          if (prevRemainM > 200 && curRemainM <= 200) {
            trigger200mFinalCheer(stateRef.current.soundEnabled);
          }
          // MP3蹄音ループ未配置時のみWeb Audio合成蹄音へフォールバック
          if (!isMp3HoofLoopActive()) {
            const hoofStride = curRemainM <= 200 ? 5 : 8;
            if (next.tick % hoofStride === 0) {
              playHoofBeatSE(stateRef.current.soundEnabled, curRemainM <= 200);
            }
          }
        }
        return next;
      });
    }, 33);

    return () => window.clearInterval(interval);
  }, [liveSession]);

  // 初回ユーザー操作（pointerdown）で AudioContext 解除＆MP3プリロードを確実に実行
  useEffect(() => {
    const onFirstPointer = () => {
      unlockAudioContext(stateRef.current.soundEnabled);
    };
    window.addEventListener('pointerdown', onFirstPointer, { once: true, passive: true });
    return () => window.removeEventListener('pointerdown', onFirstPointer);
  }, []);

  const launchLiveRaceNow = () => {
    const curState = stateRef.current;
    const curProg = getActiveMeetingProgram(curState);
    if (!curProg.isScheduledMeeting || curState.meetingSettledThisWeek) return;
    startRaceAudio(curState.soundEnabled);
    const ensuredField =
      curState.currentField.length >= 8 ? curState.currentField : generateFieldEntries(curState, curProg);
    const readyState: GameState = { ...curState, timeSlot: 'afternoon', currentField: ensuredField };
    setState(readyState);
    setLiveSession(createLiveRaceSession(readyState, curProg));
  };

  const handleStartLiveRace = () => {
    if (!program.isScheduledMeeting || state.meetingSettledThisWeek || liveSession || gradedCutInOpen) return;
    // iOS Safari オーディオロックを同期タップイベント内で確実に解除
    unlockAudioContext(state.soundEnabled);
    setActiveTab('park');
    const fanfareGrade = program.isAltGi ? 'G1' : program.grade;
    playFanfareSE(state.soundEnabled, fanfareGrade);
    if (program.isGraded) {
      setGradedCutInOpen(true);
      return;
    }
    window.setTimeout(() => launchLiveRaceNow(), 420);
  };

  const handleSkipInstantRace = () => {
    if (!program.isScheduledMeeting || state.meetingSettledThisWeek) return;
    unlockAudioContext(state.soundEnabled);
    setActiveTab('park');
    const baseSession =
      liveSession ??
      createLiveRaceSession(
        state.currentField.length >= 8
          ? state
          : { ...state, currentField: generateFieldEntries(state, program) },
        program,
      );
    const finished = fastFinishRaceSession({
      ...baseSession,
      runners: baseSession.runners.map((r) => ({ ...r })),
    });
    applyCompletedRaceSession(finished, finished.isPhotoFinish);
  };

  const handleBuyTickets = (tickets: BetTicket[]) => {
    const costMan = tickets.reduce((s, t) => s + t.stakeMan, 0);
    const existingMan = state.activeTickets.reduce((s, t) => s + t.stakeMan, 0);
    if (existingMan + costMan > 1000) {
      notify('1レースあたりの馬券購入上限（¥1,000万）を超過しています。');
      return;
    }
    if (costMan <= 0 || state.wallet < costMan) {
      notify('オーナー私財が不足しています。');
      return;
    }
    const finishingTutorial = (state.tutorialStep ?? 6) === 5;
    setState({
      ...state,
      cash: finishingTutorial ? state.cash + 100 : state.cash,
      wallet: state.wallet - costMan,
      activeTickets: [...state.activeTickets, ...tickets],
      tutorialStep: finishingTutorial ? 6 : state.tutorialStep,
    });
    notify(
      finishingTutorial
        ? `馬券 ${tickets.length}点購入！🎉 チュートリアル全6ステップ完走！開業祝い金 +¥100万を獲得しました！`
        : `馬券 ${tickets.length}点（${formatManYen(costMan)}）を購入しました！`,
    );
  };

  const handleCancelTicket = (ticketId: string) => {
    const target = state.activeTickets.find((t) => t.id === ticketId);
    if (!target) return;
    setState({
      ...state,
      wallet: state.wallet + target.stakeMan,
      activeTickets: state.activeTickets.filter((t) => t.id !== ticketId),
    });
    notify(`馬券を取り消し、私財 ${formatManYen(target.stakeMan)} を返還しました。`);
  };

  const handleClearAllTickets = () => {
    const refund = state.activeTickets.reduce((s, t) => s + t.stakeMan, 0);
    if (refund <= 0) return;
    setState({
      ...state,
      wallet: state.wallet + refund,
      activeTickets: [],
    });
    notify(`購入済み馬券をすべて取り消し、私財 ${formatManYen(refund)} を返還しました。`);
  };

  const handleAdvanceOneWeek = () => {
    if (liveSession) return;
    const next = advanceOneWeek(state);
    const nextTut = (next.tutorialStep ?? 3) === 1 ? (2 as const) : next.tutorialStep;
    setState({ ...next, tutorialStep: nextTut });
    setLastOutcome(null);
    notify(`${next.year}年目 ${next.month}月 第${next.week}週へ進みました。`);
  };

  const handleRunFastForward = (
    mode: FastForwardMode,
    options: FastForwardOptions = { stopOnCrisis: true, stopOnMilestone: true, autoShiftRail: true },
  ) => {
    if (liveSession) return;
    const report = runFastForward(state, mode, options);
    const curTut = report.nextState.tutorialStep ?? 3;
    const nextTut = curTut <= 1 && report.nextState.meetingCount >= 1 ? (2 as const) : curTut;
    setState({ ...report.nextState, tutorialStep: nextTut });
    setLastOutcome(null);
    setLastFFReport(report);
    notify(report.stopReason);
  };

  const handleShiftRail = () => {
    if (state.turf.railCourse === 'C') {
      notify('すでに最外のCコースです。全面芝張替でAコースへ戻せます。');
      return;
    }
    const nextTurf = applyRailShift(state.turf, state.weather);
    const nextAcc = calculateAccreditation({ ...state, turf: nextTurf });
    setState({ ...state, turf: nextTurf, accreditation: nextAcc });
    notify(`仮柵を「${nextTurf.railCourse}コース」へ移動しました（芝傷み軽減・馬場回復）。`);
  };

  const handleResodTurf = () => {
    const cost = getResodCostMan(state.prefectureId);
    if (state.cash < cost) {
      notify(`経営資金が不足しています（必要: ${formatManYen(cost)}）。`);
      return;
    }
    const nextTurf = applyFullResod(state.turf, state.weather);
    const nextAcc = calculateAccreditation({ ...state, turf: nextTurf });
    setState({
      ...state,
      cash: state.cash - cost,
      turf: nextTurf,
      accreditation: nextAcc,
    });
    notify(`全面芝張替を完了しました（Aコース・傷み0%へ回復）。`);
  };

  const handleAerateTurf = () => {
    const cost = getAerationCostMan(state.prefectureId);
    if (state.cash < cost) {
      notify(`エアレーション資金が不足しています（必要: ${formatManYen(cost)}）。`);
      return;
    }
    const nextTurf = applyPartialAeration(state.turf, state.weather);
    const nextAcc = calculateAccreditation({ ...state, turf: nextTurf });
    setState({
      ...state,
      cash: state.cash - cost,
      turf: nextTurf,
      accreditation: nextAcc,
    });
    notify(`エアレーション部分養生を実施しました（芝傷み ${nextTurf.wear}% に改善）。`);
  };

  const handleSaveGradedRace = (slotKey: GradedSlotKey, updated: CustomGradedRace) => {
    const prevRace = state.customRaces[slotKey];
    const costMan = prevRace.created ? 300 : prevRace.creationCostMan;
    if (state.cash < costMan) {
      notify(`経営資金が不足しています（必要: ${formatManYen(costMan)}）。`);
      return;
    }
    const nextCustom = {
      ...state.customRaces,
      [slotKey]: { ...updated, created: true, isTrialActive: isTrialConditionMet(updated) },
    };
    const nextCash = state.cash - costMan;
    const draft: GameState = {
      ...state,
      cash: nextCash,
      cashHistory: [...state.cashHistory.slice(-19), nextCash],
      customRaces: nextCustom,
    };
    const nextProg = getActiveMeetingProgram(draft);
    draft.currentField = generateFieldEntries(draft, nextProg);
    setState(draft);
    setCreatorSlot(null);
    const ageLbl = updated.ageGroup === '2yo' ? '2歳' : updated.ageGroup === '3yo' ? '3歳' : '3歳以上';
    notify(
      `${prevRace.created ? '条件変更' : '新設創設'}「${updated.gradeLabel} ${updated.name}」（${ageLbl}・${updated.month}月第${updated.week}週・${updated.surface === 'dirt' ? 'ダ' : '芝'}${updated.distance}m / 費用 ${formatManYen(costMan)}）`,
    );
  };

  const handleQuickMoveGraded = (slotKey: GradedSlotKey, month: number, week: 1 | 2 | 3 | 4) => {
    if (findScheduleConflict(state.customRaces, slotKey, month, week)) {
      notify('同じ週に他のオリジナル重賞が配置されています。');
      return;
    }
    const cur = state.customRaces[slotKey];
    const moved: CustomGradedRace = { ...cur, month, week };
    moved.isTrialActive = isTrialConditionMet(moved);
    const draft: GameState = {
      ...state,
      customRaces: { ...state.customRaces, [slotKey]: moved },
    };
    const nextProg = getActiveMeetingProgram(draft);
    draft.currentField = generateFieldEntries(draft, nextProg);
    setState(draft);
    notify(`「${moved.gradeLabel} ${moved.name}」を ${month}月 第${week}週 へ移動しました。`);
  };

  const handleAutoRecommendGraded = (slotKey: GradedSlotKey) => {
    const cur = state.customRaces[slotKey];
    if (state.accreditation.total < cur.unlockScore) {
      notify(`認定スコア ${cur.unlockScore}pt 到達後に編成可能です。`);
      return;
    }
    const rec = findRecommendedScheduleSlot(state.customRaces, slotKey, cur);
    if (!rec) {
      notify('おすすめ配置に空いている枠が見つかりませんでした。');
      return;
    }
    const updated: CustomGradedRace = {
      ...cur,
      month: rec.month,
      week: rec.week,
    };
    updated.isTrialActive = isTrialConditionMet(updated);
    const draft: GameState = {
      ...state,
      customRaces: { ...state.customRaces, [slotKey]: updated },
    };
    const nextProg = getActiveMeetingProgram(draft);
    draft.currentField = generateFieldEntries(draft, nextProg);
    setState(draft);
    notify(`「${updated.gradeLabel} ${updated.name}」を ${rec.month}月 第${rec.week}週 へおすすめ配置！（${rec.reason}）`);
  };

  const handleToggleRegularWeek = (week: 1 | 2 | 3 | 4) => {
    const exists = state.regularMeetingWeeks.includes(week);
    if (exists && state.regularMeetingWeeks.length <= 1) {
      notify('通常開催は最低でも月1週は必要です。');
      return;
    }
    if (!exists && state.regularMeetingWeeks.length >= 3) {
      notify('芝保護のため通常開催は月3週までです（最低1週の休催養生が必要）。');
      return;
    }
    const nextWeeks = exists
      ? state.regularMeetingWeeks.filter((w) => w !== week)
      : ([...state.regularMeetingWeeks, week].sort((a, b) => a - b) as (1 | 2 | 3 | 4)[]);
    const draft: GameState = { ...state, regularMeetingWeeks: nextWeeks };
    const nextProg = getActiveMeetingProgram(draft);
    draft.currentField = generateFieldEntries(draft, nextProg);
    setState(draft);
    notify(`毎月の通常開催枠を「第${nextWeeks.join('・')}週」に変更しました。`);
  };

  const handleRespondAltGi = (accept: boolean) => {
    if (!state.altGiOffer) return;
    if (!accept) {
      setState({ ...state, altGiOffer: null });
      notify('今回の代替GI開催オファーを見送りました。');
      return;
    }
    const draft: GameState = {
      ...state,
      altGiOffer: { ...state.altGiOffer, accepted: true },
    };
    const nextProg = getActiveMeetingProgram(draft);
    draft.currentField = generateFieldEntries(draft, nextProg);
    setState(draft);
    notify(`「${state.altGiOffer.raceName}」（${state.altGiOffer.month}月第${state.altGiOffer.week}週）の代替GI開催を引き受けました！`);
  };

  const handleUpgradeFacility = (facilityId: string) => {
    const master = FACILITY_MASTERS.find((f) => f.id === facilityId);
    if (!master) return;
    const curLv = state.facilityLevels[facilityId] ?? 0;
    if (curLv >= master.maxLv) return;
    const cost = getFacilityUpgradeCost(master, curLv, state.npcs.owner.intimacyLv);
    if (state.cash < cost) {
      notify(`経営資金が不足しています（必要: ${formatManYen(cost)}）。`);
      return;
    }
    const prevStage = getDioramaStage(state);
    const nextLevels = { ...state.facilityLevels, [facilityId]: curLv + 1 };
    const nextAcc = calculateAccreditation({ ...state, facilityLevels: nextLevels });
    const nextState: GameState = {
      ...state,
      cash: state.cash - cost,
      facilityLevels: nextLevels,
      accreditation: nextAcc,
    };
    const nextStage = getDioramaStage(nextState);
    setState(nextState);
    setHighlightedFacilityId(facilityId);
    if (nextStage > prevStage && (nextStage === 2 || nextStage === 3)) {
      setStageEvoBanner(nextStage);
    }
    notify(`✨ ${master.name} が Lv.${curLv + 1} に進化しました！競馬場画面で外観変化を確認できます。`);
  };

  const handleBuildMonument = (monumentId: string) => {
    const mon = OWNER_MONUMENTS.find((m) => m.id === monumentId);
    if (!mon || state.monuments[monumentId]) return;
    if (state.wallet < mon.costWallet) {
      notify(`オーナー私財が不足しています（必要: ${formatManYen(mon.costWallet)}）。`);
      return;
    }
    const nextMonuments = { ...state.monuments, [monumentId]: true };
    const nextAcc = calculateAccreditation({ ...state, monuments: nextMonuments });
    setState({
      ...state,
      wallet: state.wallet - mon.costWallet,
      monuments: nextMonuments,
      accreditation: nextAcc,
      fanHype: Math.min(120, state.fanHype + mon.fanBoost),
    });
    notify(`オーナー私財で「${mon.name}」を建立しました！（認定+${mon.accreditationBonus}pt）`);
  };

  const handleInjectWallet = (amountMan: number) => {
    const amt = Math.min(state.wallet, Math.max(0, Math.round(amountMan)));
    if (amt <= 0) return;
    setState({
      ...state,
      wallet: state.wallet - amt,
      cash: state.cash + amt,
    });
    notify(`オーナー私財から経営資金へ ${formatManYen(amt)} を増資しました。`);
  };

  const handleTakeBankLoan = (planId: string) => {
    if (state.bankLoan) {
      notify('すでに銀行融資を返済中です。完済または一括繰上返済後に新規借入できます。');
      return;
    }
    const plan = BANK_LOAN_PLANS.find((p) => p.id === planId);
    if (!plan) return;
    if (state.accreditation.total < plan.unlockScore) {
      notify(`認定スコア ${plan.unlockScore}pt 到達で借入可能になります。`);
      return;
    }
    const totalRepayMan = Math.round(plan.principalMan * (1 + plan.interestRatePct / 100));
    const repayPerMeetingMan = Math.ceil(totalRepayMan / plan.installments);
    setState({
      ...state,
      cash: state.cash + plan.principalMan,
      cashHistory: [...state.cashHistory.slice(-19), state.cash + plan.principalMan],
      bankLoan: {
        planId: plan.id,
        label: plan.label,
        principalMan: plan.principalMan,
        totalRepayMan,
        remainingMan: totalRepayMan,
        repayPerMeetingMan,
        remainingInstallments: plan.installments,
        totalInstallments: plan.installments,
        interestRatePct: plan.interestRatePct,
      },
    });
    notify(`🏦 ${plan.label}（${formatManYen(plan.principalMan)}）を実行しました！毎開催 ${formatManYen(repayPerMeetingMan)} を自動返済します。`);
  };

  const handleRepayBankLoanEarly = () => {
    const loan = state.bankLoan;
    if (!loan) return;
    if (state.cash < loan.remainingMan) {
      notify(`経営資金が不足しています（残高 ${formatManYen(loan.remainingMan)}）。`);
      return;
    }
    setState({
      ...state,
      cash: state.cash - loan.remainingMan,
      cashHistory: [...state.cashHistory.slice(-19), state.cash - loan.remainingMan],
      bankLoan: null,
    });
    notify(`🏦 銀行融資の残高 ${formatManYen(loan.remainingMan)} を一括繰上返済しました！`);
  };

  const handleNpcFreeTalk = (npcId: NpcId) => {
    const weekKey = `${state.year}-${state.month}-${state.week}`;
    const npc = state.npcs[npcId];
    const nextTut = (state.tutorialStep ?? 6) === 3 ? (4 as const) : state.tutorialStep;
    if (npc.intimacyLv >= 5 || state.lastNpcFreeTalkWeek?.[npcId] === weekKey) {
      if (nextTut !== state.tutorialStep) {
        setState((prev) => ({ ...prev, tutorialStep: nextTut }));
      }
      return;
    }
    let nextLv = npc.intimacyLv;
    let nextExp = npc.intimacyExp + 10;
    let leveledUp = false;
    if (nextExp >= 100 && nextLv < 5) {
      nextLv += 1;
      nextExp = nextLv >= 5 ? 0 : nextExp - 100;
      leveledUp = true;
    }
    const nextNpcs = {
      ...state.npcs,
      [npcId]: { ...npc, intimacyLv: nextLv, intimacyExp: nextExp },
    };
    const nextAcc = calculateAccreditation({ ...state, npcs: nextNpcs });
    setState({
      ...state,
      npcs: nextNpcs,
      accreditation: nextAcc,
      lastNpcFreeTalkWeek: { ...(state.lastNpcFreeTalkWeek ?? {}), [npcId]: weekKey },
      tutorialStep: nextTut,
    });
    notify(
      leveledUp
        ? `💬 ${npc.name}との会話で親密度が Lv.${nextLv} にアップしました！`
        : `💬 ${npc.name}と会話しました（親密度 +10% → ${nextExp}%）`,
    );
  };

  const handleRequestBridgeLoan = () => {
    if (!canRequestBridgeLoan(state)) {
      notify(
        state.ownerBridgeDebt > 0
          ? `無利子つなぎ融資を返済中です（残債 ${formatManYen(state.ownerBridgeDebt)}）。完済後に再度利用できます。`
          : '緊急無利子つなぎ融資は経営資金が¥300万未満の危機時のみ利用できます。',
      );
      return;
    }
    const loan = getMaxBridgeLoanMan(state.npcs.owner.intimacyLv);
    const repay = Math.ceil(loan / 10);
    setState({
      ...state,
      cash: state.cash + loan,
      ownerBridgeDebt: loan,
      repayPerMeeting: repay,
    });
    notify(`大物馬主・黒川龍之介から無利子つなぎ融資 ${formatManYen(loan)} を受けました（今後の黒字開催から自動分割返済）。`);
  };

  const handleChangeDividend = (policy: DividendPolicyId) => {
    setState({ ...state, dividendPolicy: policy });
    notify('黒字開催時の役員報酬（配当方針）を変更しました。');
  };

  const handleChangeAdmission = (plan: AdmissionPlanId) => {
    setState({ ...state, admissionPlan: plan });
    notify('入場料プランを変更しました。');
  };

  const handleChangeTurfPolicy = (policy: TurfPolicyId) => {
    const nextTurf = refreshTurfTelemetry({ ...state.turf, policy }, state.weather);
    const nextAcc = calculateAccreditation({ ...state, turf: nextTurf });
    setState({ ...state, turf: nextTurf, accreditation: nextAcc });
    notify('馬場・芝養生方針を変更しました。');
  };

  const handleRenovateCourse = (patch: Partial<CourseConfig>, costMan: number, label: string) => {
    if (state.cash < costMan) {
      notify(`改修資金が不足しています（必要: ${formatManYen(costMan)}）。`);
      return;
    }
    const nextCourse: CourseConfig = { ...state.course, ...patch };
    const nextAcc = calculateAccreditation({ ...state, course: nextCourse });
    const draft: GameState = {
      ...state,
      cash: state.cash - costMan,
      course: nextCourse,
      accreditation: nextAcc,
    };
    const nextProg = getActiveMeetingProgram(draft);
    draft.currentField = generateFieldEntries(draft, nextProg);
    setState(draft);
    notify(`${label}が完了しました！（-${formatManYen(costMan)}）`);
  };

  const handleHostVipParty = (npcId: NpcId) => {
    const master = NPC_MASTERS[npcId];
    const cur = state.npcs[npcId];
    const ymKey = `${state.year}-${state.month}`;
    if (state.lastVipPartyYm === ymKey) {
      notify('VIP交際パーティは月1回までです（翌月になると再開催できます）。');
      return;
    }
    if (cur.intimacyLv >= 5 || state.wallet < master.partyCostWallet) return;
    let nextExp = cur.intimacyExp + 55;
    let nextLv = cur.intimacyLv;
    if (nextExp >= 100) {
      nextLv = Math.min(5, nextLv + 1);
      nextExp = nextLv === 5 ? 100 : nextExp - 100;
    }

    // 具体的な次走ヒント・遠征約束・協賛確約イベントログを生成
    const topFormHorse =
      [...state.currentField].sort((a, b) => b.dailyForm - a.dailyForm || a.winOdds - b.winOdds)[0] ?? null;
    const logEntry =
      npcId === 'jockey'
        ? {
            id: `ev_${Date.now()}`,
            ymLabel: `${state.year}年${state.month}月`,
            npcId,
            npcName: master.name,
            tag: '次走パドック極秘ヒント',
            message: topFormHorse
              ? `「次のレースは ${topFormHorse.waku}枠 ${topFormHorse.name}（単勝${topFormHorse.winOdds}倍）の追い切りが抜群でしたよ！馬券検討の参考にしてください！」`
              : '「次開催のパドック気配と展開読み、ばっちり共有します！」',
          }
        : npcId === 'trainer'
          ? {
              id: `ev_${Date.now()}`,
              ymLabel: `${state.year}年${state.month}月`,
              npcId,
              npcName: master.name,
              tag: '有力馬遠征＆芝養生約束',
              message: `「当場の芝管理に感服した！次回重賞へ自厩舎の有力馬を遠征登録すると約束しよう。芝傷み軽減ノウハウも現場へ伝達したぞ（親密度Lv.${nextLv}）。」`,
            }
          : {
              id: `ev_${Date.now()}`,
              ymLabel: `${state.year}年${state.month}月`,
              npcId,
              npcName: master.name,
              tag: '馬主会推薦＆割引確約',
              message: `「馬主会の有力者たちへ当場の評判を広めておいた！設備建設費-${Math.min(25, nextLv * 5)}%割引と重賞賞金協賛を引き続き確約しよう（親密度Lv.${nextLv}）。」`,
            };

    const nextNpcs = {
      ...state.npcs,
      [npcId]: { ...cur, intimacyLv: nextLv, intimacyExp: nextExp },
    };
    const nextAcc = calculateAccreditation({ ...state, npcs: nextNpcs });
    setState({
      ...state,
      wallet: state.wallet - master.partyCostWallet,
      npcs: nextNpcs,
      accreditation: nextAcc,
      fanHype: Math.min(120, state.fanHype + 3),
      lastVipPartyYm: ymKey,
      npcEventLogs: [logEntry, ...(state.npcEventLogs ?? [])].slice(0, 12),
    });
    notify(`${master.name}とVIP交際パーティを開催！${logEntry.tag}を獲得しました（親密度 Lv.${nextLv}）。`);
  };

  const handleToggleLocalStar = (horseId: number) => {
    const cur = state.localStarHorseIds ?? [];
    const targetHorse =
      state.currentField.find((h) => h.id === horseId) ?? state.activeRoster?.find((h) => h.id === horseId);
    const horseName = targetHorse?.name ?? '競走馬';
    if (cur.includes(horseId)) {
      setState({ ...state, localStarHorseIds: cur.filter((id) => id !== horseId) });
      notify(`「${horseName}」の★当場看板馬指定を解除しました。`);
      return;
    }
    if (cur.length >= 3) {
      notify('★当場看板馬は最大3頭までです。他の馬を解除してから指定してください。');
      return;
    }
    setState({ ...state, localStarHorseIds: [...cur, horseId] });
    notify(`★「${horseName}」を当場看板馬に認定！（出走時に来場+20%・グルメ+25%＆専用ミッション発生）`);
  };

  const isRacing = Boolean(liveSession && !liveSession.completed);

  return (
    <div className="app-shell">
      <PersistentHudAndNav
        state={state}
        program={program}
        activeTab={activeTab}
        isRacing={isRacing}
        onSelectTab={handleSelectTab}
        onOpenFounding={() => !isRacing && setPrologueModal({ open: true, mode: 'setup' })}
        onOpenRewatchPrologue={() => !isRacing && setPrologueModal({ open: true, mode: 'rewatch' })}
        onOpenFastForwardModal={() => !isRacing && setFfModalOpen(true)}
        onOpenRanking={() => setRankingModalOpen(true)}
        onToggleSound={() => {
          const nextOn = !state.soundEnabled;
          if (nextOn) unlockAudioContext(true);
          setState((prev) => ({
            ...prev,
            soundEnabled: !prev.soundEnabled,
          }));
        }}
        onStartLiveRace={handleStartLiveRace}
        onSkipInstantRace={handleSkipInstantRace}
        onQuickFastForward={(mode) => handleRunFastForward(mode)}
      />

      <MobileAppShell
        state={state}
        program={program}
        activeTab={activeTab}
        isRacing={isRacing}
        followCamera={followCamera}
        onSelectTab={handleSelectTab}
        onStartLiveRace={handleStartLiveRace}
        onSkipInstantRace={handleSkipInstantRace}
        onQuickFastForward={(mode) => handleRunFastForward(mode)}
        onOpenFastForwardModal={() => !isRacing && setFfModalOpen(true)}
        onShiftRail={handleShiftRail}
        onAerateTurf={handleAerateTurf}
        onResodTurf={handleResodTurf}
        onChangeRaceSpeed={(sp) => setState((prev) => ({ ...prev, raceSpeed: sp }))}
        onToggleFollowCamera={() => setFollowCamera((v) => !v)}
        onOpenFounding={() => !isRacing && setPrologueModal({ open: true, mode: 'setup' })}
        onOpenRewatchPrologue={() => !isRacing && setPrologueModal({ open: true, mode: 'rewatch' })}
        onOpenRanking={() => setRankingModalOpen(true)}
        onToggleSound={() => {
          const nextOn = !state.soundEnabled;
          if (nextOn) unlockAudioContext(true);
          setState((prev) => ({
            ...prev,
            soundEnabled: !prev.soundEnabled,
          }));
        }}
      />

      <main className="main-area container-xl">
        {/* 全6タブ常設：運営秘書ロボ助言バー（タブ別・現在状況連動） */}
        <SecretaryNavBar
          state={state}
          program={program}
          activeTab={activeTab}
          isRacing={isRacing}
          onAction={handleSecretaryAction}
          onSkipTutorial={handleSkipTutorial}
        />

        {activeTab === 'park' && (
          <ParkManagementView
            state={state}
            program={program}
            liveSession={liveSession}
            lastOutcome={lastOutcome}
            followCamera={followCamera}
            highlightedFacilityId={highlightedFacilityId}
            onToggleFollowCamera={() => setFollowCamera((v) => !v)}
            onChangeRaceSpeed={(sp) => setState((prev) => ({ ...prev, raceSpeed: sp }))}
            onAdvanceOneWeek={handleAdvanceOneWeek}
            onShiftRail={handleShiftRail}
            onAerateTurf={handleAerateTurf}
            onResodTurf={handleResodTurf}
            onOpenProgramBoard={() => handleSelectTab('program')}
            onOpenRaceCardTab={() => handleSelectTab('racecard')}
            onOpenExtraTab={() => handleSelectTab('extra')}
            onOpenPhotoModal={() => setPhotoModal({ open: true, animate: false })}
            onOpenRanking={() => setRankingModalOpen(true)}
          />
        )}

        {activeTab === 'facilities' && (
          <FacilitiesFinanceView
            state={state}
            program={program}
            onUpgradeFacility={handleUpgradeFacility}
            onBuildMonument={handleBuildMonument}
            onInjectWallet={handleInjectWallet}
            onRequestBridgeLoan={handleRequestBridgeLoan}
            onTakeBankLoan={handleTakeBankLoan}
            onRepayBankLoanEarly={handleRepayBankLoanEarly}
            onChangeDividend={handleChangeDividend}
            onChangeAdmission={handleChangeAdmission}
            onChangeTurfPolicy={handleChangeTurfPolicy}
            onRenovateCourse={handleRenovateCourse}
          />
        )}

        {activeTab === 'program' && (
          <AnnualProgramBoard
            state={state}
            onOpenCreator={(sk) => setCreatorSlot(sk)}
            onQuickMoveGraded={handleQuickMoveGraded}
            onAutoRecommendGraded={handleAutoRecommendGraded}
            onToggleRegularWeek={handleToggleRegularWeek}
            onRespondAltGi={handleRespondAltGi}
          />
        )}

        {activeTab === 'racecard' && (
          <MarksheetBettingView
            state={state}
            program={program}
            isRacing={isRacing}
            onBuyTickets={handleBuyTickets}
            onCancelTicket={handleCancelTicket}
            onClearAllTickets={handleClearAllTickets}
            onStartLiveRace={handleStartLiveRace}
            onSkipInstantRace={handleSkipInstantRace}
            onToggleLocalStar={handleToggleLocalStar}
          />
        )}

        {activeTab === 'community' && (
          <CommunityAndFanBoardView
            state={state}
            onHostVipParty={handleHostVipParty}
            onRequestBridgeLoan={handleRequestBridgeLoan}
            onOpenExtraTab={() => handleSelectTab('extra')}
            onNpcTalked={handleNpcFreeTalk}
          />
        )}

        {activeTab === 'extra' && <ExtraNewspaperView state={state} onNotify={notify} />}
      </main>

      {lastOutcome && (
        <PhotoFinishModal
          open={photoModal.open}
          orderedRunners={lastOutcome.orderedRunners}
          raceTitle={`${lastOutcome.settledProgram.gradeLabel} ${lastOutcome.settledProgram.name}`}
          animateReveal={photoModal.animate}
          onClose={() => setPhotoModal({ open: false, animate: false })}
        />
      )}

      {creatorSlot && (
        <GradedRaceCreatorModal
          open={Boolean(creatorSlot)}
          state={state}
          slotKey={creatorSlot}
          onSelectSlot={(sk) => setCreatorSlot(sk)}
          onSave={handleSaveGradedRace}
          onClose={() => setCreatorSlot(null)}
        />
      )}

      <OpeningPrologueModal
        open={prologueModal.open || !state.initialized}
        mode={!state.initialized ? 'first_boot' : prologueModal.mode}
        canCancel={state.initialized}
        initialPrefId={state.prefectureId}
        initialTrackName={state.trackName}
        initialCourse={state.course}
        onConfirmFounding={handleConfirmFounding}
        onRestartFromPrologue={handleRestartFromPrologue}
        onClose={() => {
          if (state.initialized) {
            setPrologueModal((p) => ({ ...p, open: false }));
          }
        }}
      />

      <SecretaryMilestoneModal
        event={milestoneEvent}
        onAction={handleMilestoneCta}
        onClose={() => setMilestoneEvent(null)}
      />

      <AnnualReportModal
        report={state.pendingAnnualReport ?? null}
        nextYearGoals={state.annualGoals}
        onClose={() => setState((prev) => ({ ...prev, pendingAnnualReport: null }))}
      />

      <ExtraMilestoneModal
        payload={extraMilestone}
        state={state}
        onNotify={notify}
        onClose={() => setExtraMilestone(null)}
      />

      <NationalRankingModal
        open={rankingModalOpen}
        state={state}
        onClose={() => setRankingModalOpen(false)}
      />

      <TenYearEndingModal
        ending={state.pendingEnding ?? null}
        state={state}
        onContinueEndless={() => {
          setState((prev) => ({ ...prev, endlessMode: true, pendingEnding: null }));
          notify('エンドレスモードへ移行しました！さらなる記録と全国1位を目指しましょう。');
        }}
        onOpenExtraNewspaper={() => {
          setState((prev) => ({ ...prev, endlessMode: true, pendingEnding: null }));
          setActiveTab('extra');
        }}
        onRestartNewGame={handleRestartFromPrologue}
      />

      {stageEvoBanner && (
        <ModalPortal>
          <div className="modal-backdrop" onClick={() => setStageEvoBanner(null)}>
            <div className="modal-window" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
              <div className="modal-head" style={{ background: stageEvoBanner === 3 ? '#422006' : '#0d2e1e' }}>
                <div>
                  <div className="mono" style={{ fontSize: 10, color: '#facc15', fontWeight: 900 }}>
                    RACECOURSE VISUAL EVOLUTION // STAGE {stageEvoBanner}
                  </div>
                  <h3 style={{ margin: '3px 0 0', fontSize: 16, color: '#ffffff' }}>
                    🏟️ 競馬場が『{stageEvoBanner === 3 ? '国際GI聖地期（Stage 3）' : '地方重賞期（Stage 2）'}』へ進化しました！
                  </h3>
                </div>
              </div>
              <div className="modal-body" style={{ fontSize: 13, color: '#e2efe7', lineHeight: 1.65 }}>
                {stageEvoBanner === 3
                  ? '黄金ガラス屋根の巨大グランドスタンド、ナイター照明塔、噴水庭園を備えた最高峰の国際GI聖地へ生まれ変わりました！'
                  : '2層スタンドと賑わうグルメ横丁・パドックを備えた本格的な地方重賞開催場へ外観が進化しました！'}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-turf" onClick={() => setStageEvoBanner(null)}>
                  このまま経営を続ける
                </button>
                <button
                  type="button"
                  className="btn btn-brass"
                  onClick={() => {
                    setStageEvoBanner(null);
                    setActiveTab('park');
                  }}
                >
                  🏇 競馬場を見る
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      <FastForwardModal
        open={ffModalOpen}
        state={state}
        lastReport={lastFFReport}
        onRun={handleRunFastForward}
        onClose={() => setFfModalOpen(false)}
      />

      {gradedCutInOpen && (
        <GradedRaceCutInOverlay
          program={program}
          field={state.currentField}
          onComplete={() => {
            setGradedCutInOpen(false);
            launchLiveRaceNow();
          }}
        />
      )}

      {toastMsg && <div className="toast-banner">{toastMsg}</div>}
    </div>
  );
};
