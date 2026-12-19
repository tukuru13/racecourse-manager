import {
  buildRaceFieldHorses,
  createInitialActiveRoster,
  getGlobalWeek,
  rotateAnnualRoster,
  selectRaceFieldFromRoster,
} from '../data/horseGenerator';
import { createInitialNpcs } from '../data/npcs';
import { COURSE_PRESETS, EXISTING_CALENDAR } from '../data/presetsAndMaster';
import { getPrefectureById } from '../data/prefectures';
import type {
  AnnualGoalTarget,
  AnnualProgressStats,
  AnnualSettlementReport,
  CourseConfig,
  CustomGradedRace,
  GameState,
  GradedSlotKey,
  MeetingHistoryItem,
  RaceEntry,
  WeatherType,
} from '../types/game';
import { calculateAccreditation, getCurrentMilestone } from './accreditationEngine';
import { createDailyWatchMission, evaluateTenYearEnding } from './rankingEngine';
import {
  calculateOfficialJraPayouts,
  type OfficialJraPayoutTable,
  type SettledTicketDetail,
  settleTicketsWithOfficialPayouts,
} from './bettingEngine';
import {
  type ActiveMeetingProgram,
  calculateMeetingPL,
  calculateOffWeekMaintenance,
  getActiveMeetingProgram,
  isTrialConditionMet,
} from './economyEngine';
import {
  createLiveRaceSession,
  fastFinishRaceSession,
  type LiveRaceSession,
  type LiveRunner,
} from './racePhysicsEngine';
import { applyPostRaceTurfWear, refreshTurfTelemetry } from './turfEngine';

export function createAnnualGoals(year: number, accreditationTotal: number): AnnualGoalTarget {
  if (accreditationTotal >= 600) {
    return { year, profitTargetMan: 25000, attendanceTarget: 160000, maxAvgWearTarget: 48 };
  }
  if (accreditationTotal >= 350) {
    return { year, profitTargetMan: 10000, attendanceTarget: 100000, maxAvgWearTarget: 50 };
  }
  if (accreditationTotal >= 150) {
    return { year, profitTargetMan: 3500, attendanceTarget: 70000, maxAvgWearTarget: 52 };
  }
  return { year, profitTargetMan: 800, attendanceTarget: 42000, maxAvgWearTarget: 55 };
}

export interface RaceDramaInfo {
  defendingChampName: string | null;
  rematchRivalName: string | null;
  badgeText: string | null;
  commentaryHook: string | null;
  newspaperHeadlinePrefix: string | null;
}

/**
 * 重賞の「連覇挑戦」「前回1・2着の因縁再戦」ドラマを自動検知
 */
export function detectRaceDrama(state: GameState, program: ActiveMeetingProgram): RaceDramaInfo {
  if (!program.isGraded) {
    return {
      defendingChampName: null,
      rematchRivalName: null,
      badgeText: null,
      commentaryHook: null,
      newspaperHeadlinePrefix: null,
    };
  }
  const prev = state.raceChampions?.[program.name];
  if (!prev) {
    return {
      defendingChampName: null,
      rematchRivalName: null,
      badgeText: null,
      commentaryHook: null,
      newspaperHeadlinePrefix: null,
    };
  }
  const fieldNames = new Set(state.currentField.map((f) => f.name));
  const hasChamp = fieldNames.has(prev.winnerName);
  const hasRival = fieldNames.has(prev.secondName);

  if (hasChamp && hasRival) {
    return {
      defendingChampName: prev.winnerName,
      rematchRivalName: prev.secondName,
      badgeText: `🔥 因縁の再戦（昨年覇者${prev.winnerName} vs ${prev.secondName}）`,
      commentaryHook: `昨年覇者${prev.winnerName}の連覇か、雪辱に燃える${prev.secondName}の逆襲か！因縁の再戦！`,
      newspaperHeadlinePrefix: '因縁の再戦制す！',
    };
  }
  if (hasChamp) {
    return {
      defendingChampName: prev.winnerName,
      rematchRivalName: null,
      badgeText: `👑 昨年覇者 ${prev.winnerName} が連覇に挑戦！`,
      commentaryHook: `ディフェンディングチャンピオン${prev.winnerName}が史上初の連覇へ挑みます！`,
      newspaperHeadlinePrefix: '堂々の連覇達成！',
    };
  }
  return {
    defendingChampName: null,
    rematchRivalName: null,
    badgeText: null,
    commentaryHook: null,
    newspaperHeadlinePrefix: null,
  };
}

const STORAGE_KEY = 'racecourse_manager_v1_save';

function rollWeather(month: number): WeatherType {
  const rainChance = month === 6 ? 0.38 : month === 9 ? 0.28 : 0.16;
  const r = Math.random();
  if (r < rainChance) return 'rain';
  if (r < rainChance + 0.24) return 'cloudy';
  return 'sunny';
}

export function generateFieldEntries(state: GameState, program: ActiveMeetingProgram): RaceEntry[] {
  const avoidStarRaid = program.surface === 'turf' && state.turf.wear >= 85;
  const isIntl = !avoidStarRaid && program.grade === 'INTL_G1' && (state.facilityLevels.intl_quarantine ?? 0) >= 1;
  const pool =
    state.activeRoster && state.activeRoster.length >= 16
      ? selectRaceFieldFromRoster(
          state.activeRoster,
          program,
          getGlobalWeek(state.year, state.month, state.week),
          isIntl,
          avoidStarRaid,
        )
      : buildRaceFieldHorses(program, isIntl, avoidStarRaid);

  const trainerSkillBoost = (state.npcs.trainer.intimacyLv - 1) * 1.2;
  const straightMod =
    state.course.straightLength === 525 ? 2.6 : state.course.straightLength === 310 ? -2.4 : 0;

  const scored = pool.map((h) => {
    const r = Math.random();
    const dailyForm: -1 | 0 | 1 | 2 = r < 0.16 ? -1 : r < 0.56 ? 0 : r < 0.85 ? 1 : 2;
    const baseApt = program.surface === 'dirt' ? h.dirtApt : h.turfApt;
    const distPenalty = Math.min(12, Math.abs(h.bestDistance - program.distance) / 160);
    const styleBias =
      h.style === '差し' || h.style === '追込' ? straightMod : -straightMod * 0.85;
    const hillFit = state.course.hasSteepHill ? (h.power - 82) * 0.25 : (h.speed - 84) * 0.22;
    const noise = (Math.random() - 0.5) * 4.0;
    const rating = baseApt + trainerSkillBoost - distPenalty + styleBias + hillFit + dailyForm * 1.6 + noise;
    return { horse: h, dailyForm, rating };
  });

  // 1番人気の極端な偏り（1.1〜1.4倍連発）を緩和し、上位3〜4頭が2.4〜6.8倍帯で割れる現実的オッズ分布に調整
  const maxR = Math.max(...scored.map((s) => s.rating));
  const temp = program.isGraded ? 7.6 : 6.8;
  const weights = scored.map((s) => Math.exp((s.rating - maxR) / temp));
  const sumW = weights.reduce((a, b) => a + b, 0);

  const rawEntries = scored.map((s, i) => {
    const winProb = weights[i] / sumW;
    // JRA準拠 控除率20% (払戻率80%) パリミュチュエル単勝・複勝オッズ
    const winOdds = Number(Math.min(99.9, Math.max(1.8, 0.80 / winProb)).toFixed(1));
    const placeMinOdds = Number(Math.max(1.1, winOdds * 0.27 + 0.55).toFixed(1));
    const placeMaxOdds = Number(Math.max(placeMinOdds + 0.2, winOdds * 0.43 + 0.75).toFixed(1));
    return {
      ...s.horse,
      dailyForm: s.dailyForm,
      winProb,
      winOdds,
      placeMinOdds,
      placeMaxOdds,
      popularity: 1,
      mark: '' as '◎' | '○' | '▲' | '△' | '',
    };
  });

  const byOdds = [...rawEntries].sort((a, b) => a.winOdds - b.winOdds);
  return rawEntries.map((entry) => {
    const popIdx = byOdds.findIndex((x) => x.id === entry.id);
    const mark: '◎' | '○' | '▲' | '△' | '' =
      popIdx === 0 ? '◎' : popIdx === 1 ? '○' : popIdx === 2 ? '▲' : popIdx === 3 ? '△' : '';
    return {
      ...entry,
      popularity: popIdx + 1,
      mark,
    };
  });
}

export function createDefaultCustomRaces(prefectureId: string): Record<GradedSlotKey, CustomGradedRace> {
  const pref = getPrefectureById(prefectureId);
  return {
    slot_g3_1: {
      slotKey: 'slot_g3_1',
      unlockScore: 150,
      creationCostMan: 1500,
      grade: 'G3',
      gradeLabel: 'GIII',
      name: `${pref.racePrefix}ステークス`,
      ageGroup: '3yo_plus',
      surface: 'turf',
      distance: 1600,
      month: 7,
      week: 3,
      isTrialActive: false,
      created: false,
    },
    slot_g3_2: {
      slotKey: 'slot_g3_2',
      unlockScore: 280,
      creationCostMan: 1500,
      grade: 'G3',
      gradeLabel: 'GIII',
      name: `${pref.racePrefix}2歳S`,
      ageGroup: '2yo',
      surface: 'turf',
      distance: 1600,
      month: 8,
      week: 4,
      isTrialActive: false,
      created: false,
    },
    slot_g2_1: {
      slotKey: 'slot_g2_1',
      unlockScore: 400,
      creationCostMan: 3500,
      grade: 'G2',
      gradeLabel: 'GII',
      name: `${pref.motifs[0]}トライアル`,
      ageGroup: '3yo',
      surface: 'turf',
      distance: 2000,
      month: 3,
      week: 3,
      isTrialActive: true,
      created: false,
    },
    slot_g2_2: {
      slotKey: 'slot_g2_2',
      unlockScore: 520,
      creationCostMan: 3500,
      grade: 'G2',
      gradeLabel: 'GII',
      name: `${pref.motifs[0]}大賞典`,
      ageGroup: '3yo_plus',
      surface: 'turf',
      distance: 2000,
      month: 9,
      week: 4,
      isTrialActive: true,
      created: false,
    },
    slot_g1: {
      slotKey: 'slot_g1',
      unlockScore: 650,
      creationCostMan: 8000,
      grade: 'G1',
      gradeLabel: 'GI',
      name: `${pref.racePrefix}グランプリ`,
      ageGroup: '3yo_plus',
      surface: 'turf',
      distance: 2400,
      month: 11,
      week: 2,
      isTrialActive: false,
      created: false,
    },
    slot_intl: {
      slotKey: 'slot_intl',
      unlockScore: 850,
      creationCostMan: 15000,
      grade: 'INTL_G1',
      gradeLabel: '国際GI',
      name: `${pref.racePrefix}インターナショナルC`,
      ageGroup: '3yo_plus',
      surface: 'turf',
      distance: 2400,
      month: 12,
      week: 2,
      isTrialActive: false,
      created: false,
    },
  };
}

export function createNewGameState(
  prefectureId = 'tokyo',
  customTrackName?: string,
  courseOverride?: CourseConfig,
): GameState {
  const pref = getPrefectureById(prefectureId);
  const preset = COURSE_PRESETS[0];
  const course: CourseConfig = courseOverride ?? {
    presetId: preset.id,
    direction: preset.direction,
    straightLength: preset.straightLength,
    hasSteepHill: preset.hasSteepHill,
    hasInnerDirt: preset.hasInnerDirt,
  };

  const weather: WeatherType = 'sunny';
  const initialTurf = refreshTurfTelemetry(
    {
      wear: 8,
      cushionValue: 9.5,
      going: '良',
      railCourse: 'A',
      policy: 'standard',
    },
    weather,
  );

  const facilityLevels: Record<string, number> = {
    turf_vision: 1,
    drainage_turf: 0,
    main_stand: 1,
    gourmet_street: 1,
    transit_gate: 0,
    paddock_media: 0,
    intl_quarantine: 0,
  };

  const monuments: Record<string, boolean> = {
    founder_statue: false,
    hof_colonnade: false,
    clock_tower: false,
  };

  const npcs = createInitialNpcs();
  const recentHandleAvg = 4500;
  const cumulativeGradedPoints = 0;

  const accreditation = calculateAccreditation({
    turf: initialTurf,
    course,
    facilityLevels,
    monuments,
    npcs,
    cumulativeGradedPoints,
    recentHandleAvg,
  });

  const baseState: GameState = {
    initialized: true,
    prefectureId: pref.id,
    trackName: (customTrackName?.trim() || pref.defaultTrackName),
    year: 1,
    month: 4,
    week: 2, // 開業初開催週（1年目 4月 第2週）からすぐ開催可能
    meetingCount: 0,
    timeSlot: 'morning',
    weather,
    cash: 16000,
    wallet: 300,
    ownerBridgeDebt: 0,
    repayPerMeeting: 0,
    dividendPolicy: 'standard',
    admissionPlan: 'normal',
    course,
    turf: initialTurf,
    facilityLevels,
    monuments,
    accreditation,
    cumulativeGradedPoints,
    recentHandleAvg,
    fanHype: 68,
    regularMeetingWeeks: [2, 4],
    customRaces: createDefaultCustomRaces(pref.id),
    altGiOffer: null,
    activeRoster: createInitialActiveRoster(1, 4, 2),
    currentField: [],
    activeTickets: [],
    meetingSettledThisWeek: false,
    npcs,
    lastPL: null,
    cashHistory: [16000],
    history: [],
    hallOfFame: {},
    courseRecords: {},
    soundEnabled: true,
    raceSpeed: 1,
    tutorialStep: 0,
    seenMilestones: [],
    raceChampions: {},
    annualGoals: createAnnualGoals(1, accreditation.total),
    annualStats: { year: 1, profitMan: 0, attendance: 0, meetings: 0, wearSum: 0 },
    pendingAnnualReport: null,
  };

  const prog = getActiveMeetingProgram(baseState);
  baseState.currentField = generateFieldEntries(baseState, prog);
  baseState.currentMission = createDailyWatchMission(baseState, prog);
  return baseState;
}

export function createUnfoundedBootState(): GameState {
  const draft = createNewGameState('tokyo');
  return { ...draft, initialized: false };
}

export function saveGameState(state: GameState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // localStorage quota or private mode ignore
  }
}

export function loadGameState(): GameState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GameState;
    if (!parsed || !parsed.initialized || typeof parsed.cash !== 'number' || !parsed.course || !parsed.accreditation) {
      return null;
    }
    // 旧セーブデータ移行：6枠重賞（2歳/3歳/古馬）＆現役150頭ロスターを自動補完
    const defaults6 = createDefaultCustomRaces(parsed.prefectureId || 'tokyo');
    const oldRaces = parsed.customRaces as Record<string, Partial<CustomGradedRace>> | undefined;
    if (!oldRaces || !oldRaces.slot_g3_1 || !oldRaces.slot_g2_1) {
      const migrated: Record<GradedSlotKey, CustomGradedRace> = { ...defaults6 };
      if (oldRaces?.slot_g3) {
        migrated.slot_g3_1 = { ...defaults6.slot_g3_1, ...oldRaces.slot_g3, slotKey: 'slot_g3_1', unlockScore: 150, creationCostMan: 1500, ageGroup: oldRaces.slot_g3.ageGroup ?? '3yo_plus' };
      }
      if (oldRaces?.slot_g2) {
        migrated.slot_g2_2 = { ...defaults6.slot_g2_2, ...oldRaces.slot_g2, slotKey: 'slot_g2_2', unlockScore: 520, creationCostMan: 3500, ageGroup: oldRaces.slot_g2.ageGroup ?? '3yo_plus' };
      }
      if (oldRaces?.slot_g1) {
        migrated.slot_g1 = { ...defaults6.slot_g1, ...oldRaces.slot_g1, slotKey: 'slot_g1', unlockScore: 650, creationCostMan: 8000, ageGroup: oldRaces.slot_g1.ageGroup ?? '3yo_plus' };
      }
      if (oldRaces?.slot_intl) {
        migrated.slot_intl = { ...defaults6.slot_intl, ...oldRaces.slot_intl, slotKey: 'slot_intl', unlockScore: 850, creationCostMan: 15000, ageGroup: oldRaces.slot_intl.ageGroup ?? '3yo_plus' };
      }
      parsed.customRaces = migrated;
    }
    if (!parsed.activeRoster || parsed.activeRoster.length < 20 || !parsed.activeRoster[0].horseClass) {
      parsed.activeRoster = createInitialActiveRoster(parsed.year, parsed.month, parsed.week);
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearSavedGameState(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

export interface MeetingSettlementOutcome {
  nextState: GameState;
  settledProgram: ActiveMeetingProgram;
  orderedRunners: LiveRunner[];
  winner: RaceEntry;
  second: RaceEntry;
  third: RaceEntry;
  winTimeSec: number;
  isPhotoFinish: boolean;
  margin12Label: string;
  officialPayouts: OfficialJraPayoutTable;
  settledTicketDetails: SettledTicketDetail[];
  totalBetStakeMan: number;
  betPayoutMan: number;
  unlockedMilestoneName: string | null;
  isNewRecord: boolean;
  accreditationDelta: number;
  wearDelta: number;
  winReasonSummary: string;
}

/**
 * 完走済みの LiveRaceSession を経営収支・JRA公式100円単位払戻・レコード・殿堂馬へ反映
 */
export function settleCompletedLiveSession(
  state: GameState,
  completedSession: LiveRaceSession,
): MeetingSettlementOutcome {
  const prog = completedSession.program;
  const orderedRunners = [...completedSession.runners].sort((a, b) => a.finishTickExact - b.finishTickExact);
  const winner = orderedRunners[0].entry;
  const second = orderedRunners[1].entry;
  const third = orderedRunners[2].entry;
  const winTimeSec = Number(orderedRunners[0].finishTimeSec.toFixed(1));

  // JRA準拠 100円単位の公式払戻金テーブル算出＆購入済み馬券精算（OP・特別・重賞の全レースで確実に精算＆オーナー私財へ加算）
  const officialPayouts = calculateOfficialJraPayouts(winner, second, third);
  const ticketResult =
    state.activeTickets.length > 0
      ? settleTicketsWithOfficialPayouts(state.activeTickets, winner, second, third, officialPayouts)
      : { totalStakeMan: 0, totalPayoutMan: 0, details: [] };
  const betPayoutMan = ticketResult.totalPayoutMan;

  // 損益決済
  const pl = calculateMeetingPL(state, prog);
  const nextCash = state.cash + pl.netCashChange;
  const nextWallet = state.wallet + pl.ownerSalaryPaid + betPayoutMan;
  const nextDebt = Math.max(0, state.ownerBridgeDebt - pl.expenses.loanRepayment);
  const bankPay = pl.expenses.bankLoanRepayment ?? 0;
  const nextBankLoan =
    state.bankLoan && bankPay > 0
      ? state.bankLoan.remainingMan - bankPay <= 0
        ? null
        : {
            ...state.bankLoan,
            remainingMan: Math.max(0, state.bankLoan.remainingMan - bankPay),
            remainingInstallments: Math.max(0, state.bankLoan.remainingInstallments - 1),
          }
      : state.bankLoan ?? null;

  // 馬場傷み更新
  const nextTurf = applyPostRaceTurfWear(state, prog.surface);

  // コースレコード更新判定（初回樹立は台帳登録のみ、既存レコード塗り替えの2回目以降のみ「更新！」扱い）
  const recKey = `${prog.surface}_${prog.distance}`;
  const prevRec = state.courseRecords[recKey];
  const shouldSaveRecord = !prevRec || winTimeSec < prevRec.timeSec;
  const isNewRecord = Boolean(prevRec && winTimeSec < prevRec.timeSec);
  const nextRecords = { ...state.courseRecords };
  if (shouldSaveRecord) {
    nextRecords[recKey] = {
      key: recKey,
      surface: prog.surface,
      distance: prog.distance,
      timeSec: winTimeSec,
      holderName: winner.name,
      year: state.year,
      month: state.month,
    };
  }

  // 殿堂馬判定（重賞2勝以上またはGI勝利）
  const nextHof = { ...state.hallOfFame };
  if (prog.isGraded) {
    const existing = nextHof[winner.id];
    const gWins = (existing?.gradedWins ?? 0) + 1;
    const g1Wins = (existing?.g1Wins ?? 0) + (prog.grade === 'G1' || prog.grade === 'INTL_G1' ? 1 : 0);
    if (gWins >= 2 || g1Wins >= 1 || existing) {
      nextHof[winner.id] = {
        horseId: winner.id,
        name: winner.name,
        title: g1Wins >= 2 ? '不滅の絶対王者' : g1Wins >= 1 ? `${state.trackName}の覇王` : '地元ターフの巧者',
        gradedWins: gWins,
        g1Wins,
        majorRaceWon: prog.name,
        inductedYear: existing?.inductedYear ?? state.year,
      };
    }
  }

  // 実績ポイント＆平均売上更新 → 4軸認定スコア再計算
  const prevMilestone = getCurrentMilestone(state.accreditation.total);
  const recordBonus = isNewRecord && state.npcs.trainer.intimacyLv >= 4 ? 5 : isNewRecord ? 2 : 0;
  const gainPts =
    (prog.grade === 'INTL_G1'
      ? 26
      : prog.grade === 'G1'
        ? 20
        : prog.grade === 'G2'
          ? 14
          : prog.grade === 'G3'
            ? 10
            : 6) + recordBonus;

  // 芝傷み75%以上放置開催は認定pt減少ペナルティ（-4pt）
  const wearAccPenalty = state.turf.wear >= 75 && prog.surface === 'turf' ? -4 : 0;
  const nextCumGraded = Math.max(0, Math.min(250, state.cumulativeGradedPoints + gainPts + wearAccPenalty));
  const nextRecentHandle = Math.round(state.recentHandleAvg * 0.72 + pl.handleTotal * 0.28);

  const nextAccreditation = calculateAccreditation({
    turf: nextTurf,
    course: state.course,
    facilityLevels: state.facilityLevels,
    monuments: state.monuments,
    npcs: state.npcs,
    cumulativeGradedPoints: nextCumGraded,
    recentHandleAvg: nextRecentHandle,
  });

  const afterMilestone = getCurrentMilestone(nextAccreditation.total);
  const unlockedMilestoneName =
    afterMilestone.score > prevMilestone.score ? `${afterMilestone.tierName}（${afterMilestone.score}pt到達）` : null;

  // ファン熱気変動（芝傷み85%以上放置時は急落）
  const wearHypeDrop = state.turf.wear >= 85 ? -12 : state.turf.wear >= 65 ? -5 : 0;
  const hypeDelta =
    (prog.isGraded ? 4 : 1) + (isNewRecord ? 3 : 0) + wearHypeDrop + (pl.operatingProfit > 0 ? 1 : -3);
  const nextHype = Math.min(120, Math.max(30, state.fanHype + hypeDelta));

  const historyItem: MeetingHistoryItem = {
    id: `y${state.year}m${state.month}w${state.week}_${state.meetingCount + 1}`,
    year: state.year,
    month: state.month,
    week: state.week,
    raceName: prog.name,
    grade: prog.grade,
    gradeLabel: prog.gradeLabel,
    surface: prog.surface,
    distance: prog.distance,
    going: state.turf.going,
    winnerName: winner.name,
    winnerWaku: winner.waku,
    winnerOdds: winner.winOdds,
    winnerPop: winner.popularity,
    secondName: second.name,
    secondWaku: second.waku,
    thirdName: third.name,
    thirdWaku: third.waku,
    margin12Label: completedSession.margin12Label,
    isPhotoFinish: completedSession.isPhotoFinish,
    winTimeSec,
    attendance: pl.attendance,
    operatingProfit: pl.operatingProfit,
    accreditationAfter: nextAccreditation.total,
    betPayoutMan,
    isRecord: isNewRecord,
    winReasonSummary: completedSession.winReasonSummary,
  };

  // 重賞の歴代覇者＆2着馬を記録（翌年の連覇・因縁再戦ドラマ用）
  const nextRaceChampions = { ...(state.raceChampions ?? {}) };
  if (prog.isGraded) {
    nextRaceChampions[prog.name] = {
      raceName: prog.name,
      winnerName: winner.name,
      secondName: second.name,
      year: state.year,
    };
  }

  // 年間集計を更新（全国11場ランキング用の年間売上 handleMan も合算）
  const prevAnnual: AnnualProgressStats =
    state.annualStats && state.annualStats.year === state.year
      ? state.annualStats
      : { year: state.year, profitMan: 0, attendance: 0, handleMan: 0, meetings: 0, wearSum: 0 };
  const nextAnnualStats: AnnualProgressStats = {
    year: state.year,
    profitMan: prevAnnual.profitMan + pl.operatingProfit,
    attendance: prevAnnual.attendance + pl.attendance,
    handleMan: (prevAnnual.handleMan ?? 0) + pl.handleTotal,
    meetings: prevAnnual.meetings + 1,
    wearSum: prevAnnual.wearSum + state.turf.wear,
  };

  // 当日観戦ミッション達成判定（達成でスポンサーボーナス＋認定pt加算）
  let missionBonusCash = 0;
  let missionBonusAcc = 0;
  let nextMission = state.currentMission ?? null;
  if (nextMission && !nextMission.completed) {
    let achieved = false;
    if (nextMission.kind === 'local_star_top2' && nextMission.targetHorseId) {
      achieved = winner.id === nextMission.targetHorseId || second.id === nextMission.targetHorseId;
    } else if (nextMission.kind === 'close_finish') {
      achieved = completedSession.margin12Sec <= 0.16;
    } else if (nextMission.kind === 'good_turf_keep') {
      achieved = nextTurf.wear <= 40;
    } else if (nextMission.kind === 'upset_winner') {
      achieved = winner.popularity >= 4;
    } else if (nextMission.kind === 'fast_clock') {
      achieved = state.turf.going === '良' || state.turf.going === '稍重';
    }
    if (achieved) {
      missionBonusCash = nextMission.rewardCashMan;
      missionBonusAcc = nextMission.rewardAccPts;
      nextMission = { ...nextMission, completed: true };
    }
  }

  // 代替GI消化後はクリア
  const nextAltOffer = prog.isAltGi ? null : state.altGiOffer;

  // 現役150頭ロスターへ今回の実戦確定結果（着順・人気・タイム・騎手・馬場）を100%整合で先頭追記＆休養カウント開始
  const currentGWeek = getGlobalWeek(state.year, state.month, state.week);
  const runByHorseId = new Map<number, { finishPos: number; timeSec: number; popularity: number; jockey: string }>();
  orderedRunners.forEach((runner, idx) => {
    runByHorseId.set(runner.entry.id, {
      finishPos: idx + 1,
      timeSec: Number(runner.finishTimeSec.toFixed(1)),
      popularity: runner.entry.popularity,
      jockey: runner.entry.jockey,
    });
  });

  const nextActiveRoster = (state.activeRoster ?? []).map((h) => {
    const rec = runByHorseId.get(h.id);
    if (!rec) return h;
    const newRun = {
      year: state.year,
      month: state.month,
      week: state.week,
      raceName: prog.name,
      gradeLabel: prog.gradeLabel,
      surface: prog.surface,
      distance: prog.distance,
      going: state.turf.going,
      finishPos: rec.finishPos,
      popularity: rec.popularity,
      timeSec: rec.timeSec,
      jockey: rec.jockey,
      isLocal: true,
    };
    const nextGradedTop2 = h.gradedTop2Count + (prog.isGraded && rec.finishPos <= 2 ? 1 : 0);
    const nextOpWin = h.opWinCount + (!prog.isGraded && rec.finishPos === 1 ? 1 : 0);
    let nextClass = h.horseClass;
    if ((prog.grade === 'G1' || prog.grade === 'INTL_G1') && rec.finishPos <= 2) nextClass = 'G1';
    else if (prog.grade === 'G2' && rec.finishPos <= 2 && nextClass !== 'G1') nextClass = 'G2';
    else if (prog.grade === 'G3' && rec.finishPos <= 2 && (nextClass === 'COND' || nextClass === 'OP')) nextClass = 'G3';
    else if (nextOpWin >= 1 && nextClass === 'COND') nextClass = 'OP';

    return {
      ...h,
      horseClass: nextClass,
      gradedTop2Count: nextGradedTop2,
      opWinCount: nextOpWin,
      lastRunGlobalWeek: currentGWeek,
      recentRuns: [newRun, ...(h.recentRuns ?? [])].slice(0, 5),
    };
  });

  const nextState: GameState = {
    ...state,
    activeRoster: nextActiveRoster.length > 0 ? nextActiveRoster : state.activeRoster,
    meetingCount: state.meetingCount + 1,
    timeSlot: 'evening',
    cash: nextCash + missionBonusCash,
    wallet: nextWallet,
    ownerBridgeDebt: nextDebt,
    repayPerMeeting: nextDebt === 0 ? 0 : state.repayPerMeeting,
    bankLoan: nextBankLoan,
    turf: nextTurf,
    accreditation: missionBonusAcc > 0
      ? calculateAccreditation({
          ...state,
          turf: nextTurf,
          cumulativeGradedPoints: nextCumGraded + missionBonusAcc,
          recentHandleAvg: nextRecentHandle,
        })
      : nextAccreditation,
    cumulativeGradedPoints: nextCumGraded + missionBonusAcc,
    recentHandleAvg: nextRecentHandle,
    fanHype: nextHype,
    activeTickets: [],
    meetingSettledThisWeek: true,
    lastPL: pl,
    cashHistory: [...state.cashHistory.slice(-19), nextCash + missionBonusCash],
    history: [historyItem, ...state.history].slice(0, 48),
    hallOfFame: nextHof,
    courseRecords: nextRecords,
    altGiOffer: nextAltOffer,
    raceChampions: nextRaceChampions,
    annualStats: nextAnnualStats,
    currentMission: nextMission,
  };

  // 大幅債務超過（-¥3,000万未満）＋融資枠枯渇（銀行ローン返済中＆つなぎ融資返済中）で経営破綻GAME OVER
  if (
    !state.endlessMode &&
    !nextState.pendingEnding &&
    nextState.cash < -3000 &&
    Boolean(nextState.bankLoan) &&
    nextState.ownerBridgeDebt > 0
  ) {
    nextState.pendingEnding = evaluateTenYearEnding(nextState, 'bankrupt');
  }

  return {
    nextState,
    settledProgram: prog,
    orderedRunners,
    winner,
    second,
    third,
    winTimeSec,
    isPhotoFinish: completedSession.isPhotoFinish,
    margin12Label: completedSession.margin12Label,
    officialPayouts,
    settledTicketDetails: ticketResult.details,
    totalBetStakeMan: ticketResult.totalStakeMan,
    betPayoutMan,
    unlockedMilestoneName,
    isNewRecord,
    accreditationDelta: nextAccreditation.total - state.accreditation.total,
    wearDelta: nextTurf.wear - state.turf.wear,
    winReasonSummary: completedSession.winReasonSummary,
  };
}

/**
 * スキップ発走・指定日早送り用：同一物理エンジンを即時完走させて決済
 */
export function settleCurrentMeeting(state: GameState): MeetingSettlementOutcome {
  const prog = getActiveMeetingProgram(state);
  const ensuredState =
    state.currentField.length >= 8
      ? state
      : { ...state, currentField: generateFieldEntries(state, prog) };
  const session = fastFinishRaceSession(createLiveRaceSession(ensuredState, prog));
  return settleCompletedLiveSession(ensuredState, session);
}

/**
 * カレンダーを1週間進める（非開催週は芝が少し自然回復）
 */
export function advanceOneWeek(state: GameState): GameState {
  let nextWeek = (state.week + 1) as 1 | 2 | 3 | 4 | 5;
  let nextMonth = state.month;
  let nextYear = state.year;

  if (nextWeek > 4) {
    nextWeek = 1;
    nextMonth += 1;
    if (nextMonth > 12) {
      nextMonth = 1;
      nextYear += 1;
    }
  }

  const nextWeather = rollWeather(nextMonth);
  // 休催週だった場合は自然芝回復 (-5%)
  const naturalRecovery = state.meetingSettledThisWeek ? 0 : 5;
  const nextTurf = refreshTurfTelemetry(
    {
      ...state.turf,
      wear: Math.max(0, state.turf.wear - naturalRecovery),
    },
    nextWeather,
  );

  // トライアル状態同期
  const syncedCustomRaces = { ...state.customRaces };
  (Object.keys(syncedCustomRaces) as GradedSlotKey[]).forEach((k) => {
    syncedCustomRaces[k] = {
      ...syncedCustomRaces[k],
      isTrialActive: isTrialConditionMet(syncedCustomRaces[k]),
    };
  });

  // 数年に一度（偶数年の1月または4月）または850pt到達後に代替GIオファー発生
  let nextAltOffer = state.altGiOffer;
  if (
    !nextAltOffer &&
    (state.accreditation.total >= 600) &&
    ((nextWeek === 1 && (nextMonth === 1 || nextMonth === 4) && nextYear % 2 === 0) ||
      (state.accreditation.total >= 850 && nextWeek === 1 && nextMonth % 4 === 1))
  ) {
    const candidates = EXISTING_CALENDAR.filter((c) => Boolean(c.altGiCandidate));
    const futureCandidates = candidates.filter((c) => c.month > nextMonth);
    const pool = futureCandidates.length > 0 ? futureCandidates : candidates;
    const picked = pool[(nextYear + nextMonth) % pool.length];
    if (picked && picked.altGiCandidate) {
      nextAltOffer = {
        id: `alt_y${nextYear}_m${picked.month}`,
        raceName: picked.altGiCandidate,
        month: picked.month,
        week: picked.recommendedWeek,
        distance: picked.majorDistance,
        surface: picked.majorSurface,
        bonusRevenue: 680,
        accepted: false,
      };
    }
  }

  // 休催週（開催しなかった週）でも基本固定運営費・人件費・芝維持費を毎週徴収（放置スキップ無限黒字を完全防止）
  const offWeekCost = state.meetingSettledThisWeek ? 0 : calculateOffWeekMaintenance(state);
  let nextCash = state.cash - offWeekCost;
  let nextWallet = state.wallet;
  const nextCashHistory = offWeekCost > 0 ? [...state.cashHistory, nextCash].slice(-28) : state.cashHistory;

  // 12月第4週 → 翌年1月第1週 遷移時に年度決算レポート（S〜D評価）＆新年度目標を生成
  let nextAnnualGoals = state.annualGoals ?? createAnnualGoals(nextYear, state.accreditation.total);
  let nextAnnualStats = state.annualStats ?? { year: state.year, profitMan: 0, attendance: 0, meetings: 0, wearSum: 0 };
  let pendingAnnualReport: AnnualSettlementReport | null = state.pendingAnnualReport ?? null;

  if (state.month === 12 && state.week === 4) {
    const goals = state.annualGoals ?? createAnnualGoals(state.year, state.accreditation.total);
    const actualAvgWear =
      nextAnnualStats.meetings > 0 ? Math.round(nextAnnualStats.wearSum / nextAnnualStats.meetings) : state.turf.wear;
    let achieved = 0;
    if (nextAnnualStats.profitMan >= goals.profitTargetMan) achieved += 1;
    if (nextAnnualStats.attendance >= goals.attendanceTarget) achieved += 1;
    if (actualAvgWear <= goals.maxAvgWearTarget) achieved += 1;

    const rank: AnnualSettlementReport['rank'] =
      achieved === 3 && nextAnnualStats.profitMan >= goals.profitTargetMan * 1.25
        ? 'S'
        : achieved === 3
          ? 'A'
          : achieved === 2
            ? 'B'
            : achieved === 1
              ? 'C'
              : 'D';

    // Ver.2.0: 年末法人税(35%)は撤廃(0%)。代わりに毎開催のJRA第一国庫納付金(10%)・全国プール拠出差引後配分(1.2〜1.4%)で厳密管理
    const taxPaidMan = 0;
    const bonusCashMan = rank === 'S' ? 1200 : rank === 'A' ? 600 : rank === 'B' ? 250 : 0;
    const bonusWalletMan = rank === 'S' ? 120 : rank === 'A' ? 60 : rank === 'B' ? 25 : 0;
    nextCash = nextCash + bonusCashMan;
    nextWallet += bonusWalletMan;

    const summaryMap: Record<AnnualSettlementReport['rank'], string> = {
      S: '圧倒的経営手腕！全目標を大幅超過し、JRA・馬主会から最高評価と特大奨励金が授与されました。',
      A: '素晴らしい1年でした！全3項目の年間目標を完全達成し、名門場への階段を着実に駆け上がっています。',
      B: '堅実な経営年度でした。来年は残る1項目を攻略してA〜S評価を狙いましょう。',
      C: '課題の残る年度となりました。芝管理と重賞の配置バランスを見直して巻き返しましょう。',
      D: '厳しい赤字・苦戦年度です。固定維持費の抑制と馬場保全を最優先に立て直しを図ってください。',
    };

    pendingAnnualReport = {
      year: state.year,
      rank,
      achievedCount: achieved,
      goals,
      actualProfitMan: nextAnnualStats.profitMan,
      actualAttendance: nextAnnualStats.attendance,
      actualAvgWear,
      taxPaidMan,
      bonusCashMan,
      bonusWalletMan,
      summary: summaryMap[rank],
    };

    nextAnnualGoals = createAnnualGoals(nextYear, state.accreditation.total);
    nextAnnualStats = { year: nextYear, profitMan: 0, attendance: 0, handleMan: 0, meetings: 0, wearSum: 0 };
  }

  // 10年目12月最終週終了時に10年チャレンジ決着エンディングを自動判定
  const pendingEnding =
    !state.endlessMode && !state.pendingEnding && state.year === 10 && state.month === 12 && state.week === 4
      ? evaluateTenYearEnding(state, 'ten_years_complete')
      : state.pendingEnding ?? null;

  // 毎年4月第1週に現役150頭プールの世代交代（加齢・老齢引退・新2歳馬補充）を実施
  const nextActiveRoster =
    nextMonth === 4 && nextWeek === 1 && state.activeRoster && state.activeRoster.length > 0
      ? rotateAnnualRoster(state.activeRoster, nextYear)
      : state.activeRoster;

  const draft: GameState = {
    ...state,
    activeRoster: nextActiveRoster,
    year: nextYear,
    month: nextMonth,
    week: nextWeek as 1 | 2 | 3 | 4,
    timeSlot: 'morning',
    weather: nextWeather,
    cash: nextCash,
    wallet: nextWallet,
    cashHistory: nextCashHistory,
    turf: nextTurf,
    customRaces: syncedCustomRaces,
    altGiOffer: nextAltOffer,
    activeTickets: [],
    meetingSettledThisWeek: false,
    annualGoals: nextAnnualGoals,
    annualStats: nextAnnualStats,
    pendingAnnualReport,
    pendingEnding,
  };

  const nextAccreditation = calculateAccreditation(draft);
  const prog = getActiveMeetingProgram({ ...draft, accreditation: nextAccreditation });
  const field = generateFieldEntries({ ...draft, accreditation: nextAccreditation }, prog);
  const withField = { ...draft, accreditation: nextAccreditation, currentField: field };

  return {
    ...withField,
    currentMission: createDailyWatchMission(withField, prog),
  };
}

export type FastForwardMode =
  | { kind: 'next_meeting' }
  | { kind: 'next_graded' }
  | { kind: 'next_month_first' }
  | { kind: 'target_ym'; targetYear: number; targetMonth: number };

export interface FastForwardOptions {
  stopOnCrisis: boolean;
  stopOnMilestone: boolean;
  autoShiftRail: boolean;
}

export interface FastForwardReport {
  nextState: GameState;
  weeksAdvanced: number;
  meetingsSettled: number;
  netCashDelta: number;
  stopReason: string;
}

/**
 * 指定日早送り（「次の開催日」「次の重賞日」「翌月1日」「指定年月」）
 */
export function runFastForward(
  initialState: GameState,
  mode: FastForwardMode,
  options: FastForwardOptions = { stopOnCrisis: true, stopOnMilestone: true, autoShiftRail: true },
): FastForwardReport {
  let cur = initialState;
  const startCash = cur.cash;
  let weeksAdvanced = 0;
  let meetingsSettled = 0;
  let consecutiveDeficitWeeks = 0;
  let stopReason = '目標日程に到達しました。';
  const maxSteps = 56; // 最大14ヶ月保護

  for (let step = 0; step < maxSteps; step++) {
    // 現週に未決済の開催がある場合は、目標到達前なら自動消化して進む
    const curProg = getActiveMeetingProgram(cur);
    if (curProg.isScheduledMeeting && !cur.meetingSettledThisWeek && step > 0) {
      if (mode.kind === 'next_meeting') {
        stopReason = `次の開催日（${cur.year}年目 ${cur.month}月 第${cur.week}週：${curProg.name}）の朝に到達しました。`;
        break;
      }
      if (mode.kind === 'next_graded' && curProg.isGraded) {
        stopReason = `次の重賞日（${cur.year}年目 ${cur.month}月 第${cur.week}週：${curProg.gradeLabel} ${curProg.name}）の朝に到達しました。`;
        break;
      }
    }

    const cashBeforeWeek = cur.cash;

    // 今週未決済開催がある場合：自動決済（※放置スキップで自動救済しない）
    if (curProg.isScheduledMeeting && !cur.meetingSettledThisWeek) {
      const outcome = settleCurrentMeeting(cur);
      cur = outcome.nextState;
      meetingsSettled += 1;

      if (options.stopOnMilestone && outcome.unlockedMilestoneName) {
        stopReason = `祝・${outcome.unlockedMilestoneName} が解放されたため進行を停止しました！`;
        break;
      }
    }

    // 1週間進める（休催週も基本固定費を徴収・年度末なら決算レポート生成）
    cur = advanceOneWeek(cur);
    weeksAdvanced += 1;

    if (cur.cash < cashBeforeWeek) {
      consecutiveDeficitWeeks += 1;
    } else {
      consecutiveDeficitWeeks = 0;
    }

    // 緊急自動停止セーフティ（①芝傷み75%到達 ②2週連続赤字 ③資金¥500万未満 ④年度決算到達）
    if (cur.pendingAnnualReport) {
      stopReason = `📊 ${cur.pendingAnnualReport.year}年目の年度決算レポート（ランク${cur.pendingAnnualReport.rank}）が届いたため停止しました！`;
      break;
    }
    if (cur.turf.wear >= 75) {
      stopReason = `⚠️ 【緊急自動停止】芝傷みが${cur.turf.wear}%（危険域75%以上）に到達しました！仮柵移動や芝張替を行わずに開催すると大赤字・認定低下になります。`;
      break;
    }
    if (consecutiveDeficitWeeks >= 2) {
      stopReason = `⚠️ 【緊急自動停止】2週連続の資金減少（赤字）となったためスキップを中断しました！固定費と芝状態を確認してください。`;
      break;
    }
    if (cur.cash < 500) {
      stopReason = `⚠️ 【緊急自動停止】経営資金が危険水域（¥${cur.cash.toLocaleString()}万 / ¥500万未満）を下回ったため停止しました！`;
      break;
    }

    // 進めた先の到達判定
    const arrivedProg = getActiveMeetingProgram(cur);
    if (mode.kind === 'next_meeting' && arrivedProg.isScheduledMeeting) {
      stopReason = `次の開催日（${cur.year}年目 ${cur.month}月 第${cur.week}週：${arrivedProg.name}）に到達しました。`;
      break;
    }
    if (mode.kind === 'next_graded' && arrivedProg.isScheduledMeeting && arrivedProg.isGraded) {
      stopReason = `次の重賞日（${cur.year}年目 ${cur.month}月 第${cur.week}週：${arrivedProg.gradeLabel} ${arrivedProg.name}）に到達しました。`;
      break;
    }
    if (mode.kind === 'next_month_first' && cur.week === 1) {
      stopReason = `翌月1日（${cur.year}年目 ${cur.month}月 第1週）に到達しました。`;
      break;
    }
    if (
      mode.kind === 'target_ym' &&
      (cur.year > mode.targetYear || (cur.year === mode.targetYear && cur.month >= mode.targetMonth)) &&
      cur.week === 1
    ) {
      stopReason = `指定日（${cur.year}年目 ${cur.month}月 第1週）に到達しました。`;
      break;
    }
  }

  return {
    nextState: cur,
    weeksAdvanced,
    meetingsSettled,
    netCashDelta: cur.cash - startCash,
    stopReason,
  };
}
