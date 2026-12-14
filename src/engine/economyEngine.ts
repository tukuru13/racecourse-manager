import {
  ADMISSION_PLANS,
  DIVIDEND_POLICIES,
  EXISTING_CALENDAR,
  FACILITY_MASTERS,
  OWNER_MONUMENTS,
  TURF_POLICIES,
} from '../data/presetsAndMaster';
import { getPrefectureById } from '../data/prefectures';
import type {
  CustomGradedRace,
  FacilityMaster,
  GameState,
  GradedSlotKey,
  PLStatement,
  RaceGrade,
  SurfaceType,
} from '../types/game';
import { evaluateG2TrialSynergy } from './programEngine';

export interface BankLoanPlan {
  id: string;
  label: string;
  principalMan: number;
  installments: number;
  interestRatePct: number;
  unlockScore: number;
  note: string;
}

export const BANK_LOAN_PLANS: BankLoanPlan[] = [
  {
    id: 'dev_2000',
    label: '地方創生・設備導入ローン',
    principalMan: 2000,
    installments: 12,
    interestRatePct: 3.5,
    unlockScore: 0,
    note: '開業直後から利用可能。グルメ横丁・排水設備の先行投資に最適。',
  },
  {
    id: 'dev_5000',
    label: '重賞開催場・拡張融資',
    principalMan: 5000,
    installments: 20,
    interestRatePct: 4.0,
    unlockScore: 150,
    note: '認定150pt（GIII解放）で利用可能。スタンド増築や直通駅デッキ整備向け。',
  },
  {
    id: 'dev_10000',
    label: '国際GI大型開発シンジケートローン',
    principalMan: 10000,
    installments: 24,
    interestRatePct: 4.5,
    unlockScore: 350,
    note: '認定350pt（GII解放）で利用可能。国際検疫厩舎や大型スタンド改修向け。',
  },
];

export interface ActiveMeetingProgram {
  isScheduledMeeting: boolean;
  slotKey: GradedSlotKey | null;
  isAltGi: boolean;
  name: string;
  grade: RaceGrade;
  gradeLabel: string;
  isGraded: boolean;
  surface: SurfaceType;
  distance: number;
  prizeBurdenBase: number;
  mediaSponsorBase: number;
  calendarClash: 'clash' | 'open_window' | 'normal';
  isTrialBonus: boolean;
  trialTargetGiName?: string | null;
}

export function isTrialConditionMet(race: CustomGradedRace): boolean {
  return evaluateG2TrialSynergy(race).isTrial;
}

/**
 * 今週 (month, week) の開催番組を判定
 */
export function getActiveMeetingProgram(state: GameState): ActiveMeetingProgram {
  const pref = getPrefectureById(state.prefectureId);
  const cal = EXISTING_CALENDAR.find((c) => c.month === state.month) ?? EXISTING_CALENDAR[3];

  // 1. 代替GI引き受け週チェック
  if (
    state.altGiOffer &&
    state.altGiOffer.accepted &&
    state.altGiOffer.month === state.month &&
    state.altGiOffer.week === state.week
  ) {
    return {
      isScheduledMeeting: true,
      slotKey: null,
      isAltGi: true,
      name: state.altGiOffer.raceName,
      grade: 'G1',
      gradeLabel: '代替GI',
      isGraded: true,
      surface: state.altGiOffer.surface,
      distance: state.altGiOffer.distance,
      prizeBurdenBase: 11500,
      mediaSponsorBase: 6800,
      calendarClash: 'open_window',
      isTrialBonus: false,
    };
  }

  // 2. オリジナル創設重賞の編成チェック
  const slots: GradedSlotKey[] = ['slot_intl', 'slot_g1', 'slot_g2', 'slot_g3'];
  for (const key of slots) {
    const gr = state.customRaces[key];
    if (
      gr.created &&
      state.accreditation.total >= gr.unlockScore &&
      gr.month === state.month &&
      gr.week === state.week
    ) {
      // 国際GIは検疫厩舎必須、ダート重賞は内ダート必須（未建設なら芝へフォールバック）
      if (gr.grade === 'INTL_G1' && (state.facilityLevels.intl_quarantine ?? 0) < 1) {
        continue;
      }
      const effSurface: SurfaceType = gr.surface === 'dirt' && state.course.hasInnerDirt ? 'dirt' : 'turf';
      const clash = gr.week === cal.busyWeek ? 'clash' : gr.week === cal.recommendedWeek ? 'open_window' : 'normal';
      const trialEval = evaluateG2TrialSynergy({ ...gr, surface: effSurface });
      const trial = trialEval.isTrial;

      const econByGrade = {
        G3: { prize: 2600, media: 1450 },
        G2: { prize: 5400, media: 2800 },
        G1: { prize: 12500, media: 6200 },
        INTL_G1: { prize: 17000, media: 8600 },
      }[gr.grade];

      return {
        isScheduledMeeting: true,
        slotKey: key,
        isAltGi: false,
        name: gr.name,
        grade: gr.grade,
        gradeLabel: gr.gradeLabel,
        isGraded: true,
        surface: effSurface,
        distance: gr.distance,
        prizeBurdenBase: econByGrade.prize,
        mediaSponsorBase: econByGrade.media,
        calendarClash: clash,
        isTrialBonus: trial,
        trialTargetGiName: trialEval.targetGiName,
      };
    }
  }

  // 3. 通常開催週（月2回：デフォルト第2・第4週）
  const isRegular = state.regularMeetingWeeks.includes(state.week);
  const isOpenSpecial = state.week === 4 || state.accreditation.total >= 100;
  const defaultDist = state.month % 3 === 0 ? 1200 : state.month % 2 === 0 ? 1600 : 2000;
  const clash = state.week === cal.busyWeek ? 'clash' : state.week === cal.recommendedWeek ? 'open_window' : 'normal';

  return {
    isScheduledMeeting: isRegular,
    slotKey: null,
    isAltGi: false,
    name: isOpenSpecial ? `${pref.racePrefix}オープン特別` : `${pref.motifs[state.month % pref.motifs.length]}特別`,
    grade: isOpenSpecial ? 'OP' : 'COND',
    gradeLabel: isOpenSpecial ? 'OP特別' : '特別戦',
    isGraded: false,
    surface: state.course.hasInnerDirt && state.month % 4 === 2 ? 'dirt' : 'turf',
    distance: defaultDist,
    prizeBurdenBase: isOpenSpecial ? 320 : 220,
    mediaSponsorBase: isOpenSpecial ? 185 : 135,
    calendarClash: clash,
    isTrialBonus: false,
  };
}

/**
 * 1開催あたりの固定維持費合計を算出（Lv.3以降は大型設備の維持費が累進上昇）
 */
export function calculateTotalFixedMaintenance(facilityLevels: Record<string, number>): number {
  return FACILITY_MASTERS.reduce((sum, m) => {
    const lv = facilityLevels[m.id] ?? 0;
    if (lv <= 0) return sum;
    const effUnits = lv <= 2 ? lv : 2 + (lv - 2) * 1.55;
    return sum + Math.round(effUnits * m.maintPerLv);
  }, 0);
}

/**
 * 休催週でも毎週発生する基本固定運営費・人件費・芝維持費（適正水準の55%：放置スキップは赤字・通常運営は黒字成長）
 */
export function calculateOffWeekMaintenance(state: GameState): number {
  const pref = getPrefectureById(state.prefectureId);
  const turfPol = TURF_POLICIES[state.turf.policy];
  const standLv = state.facilityLevels.main_stand ?? 1;
  const fixedFac = calculateTotalFixedMaintenance(state.facilityLevels);
  const baseStaff = 220 + standLv * 75;
  const turfCost = Math.round(turfPol.costMan * (1 - pref.turfMaintDiscount));
  return Math.round((fixedFac + baseStaff + turfCost) * 0.55);
}

/**
 * 大物馬主割引込みの設備投資費用（Lv.3以降は投資ハードルを段階的に引き上げ）
 */
export function getFacilityUpgradeCost(master: FacilityMaster, currentLv: number, ownerIntimacyLv: number): number {
  const discount = Math.min(0.25, ownerIntimacyLv * 0.05); // Lv1:-5% .. Lv5:-25%
  const growthBase = currentLv >= 2 ? 1.68 : 1.48;
  const raw = Math.round(master.baseCost * Math.pow(growthBase, currentLv));
  return Math.round(raw * (1 - discount));
}

/**
 * 開催損益（P/L）見積もり・決済計算
 */
export function calculateMeetingPL(state: GameState, program?: ActiveMeetingProgram): PLStatement {
  const prog = program ?? getActiveMeetingProgram(state);
  const pref = getPrefectureById(state.prefectureId);
  const adm = ADMISSION_PLANS[state.admissionPlan];
  const turfPol = TURF_POLICIES[state.turf.policy];

  // スタンド収容上限
  const standLv = state.facilityLevels.main_stand ?? 1;
  const capacity = 4000 + standLv * 3500;

  // 集客倍率
  const gradeCrowdMult =
    prog.grade === 'INTL_G1'
      ? 2.25
      : prog.grade === 'G1'
        ? 1.85
        : prog.grade === 'G2'
          ? 1.38
          : prog.grade === 'G3'
            ? 1.16
            : prog.grade === 'OP'
              ? 0.88
              : 0.78;

  const transitLv = state.facilityLevels.transit_gate ?? 0;
  const transitMult = 1 + transitLv * 0.15;

  // 雨天ペナルティ（厳格化：最大-42%。都道府県耐性＋直通駅デッキ＋メインスタンド屋根で軽減）
  let rainMult = 1.0;
  if (state.weather === 'rain') {
    const baseDrop = 0.42;
    const standCover = Math.min(0.18, (standLv - 1) * 0.05);
    const mitigation = Math.min(0.88, pref.rainPenaltyReduction + transitLv * 0.24 + standCover);
    rainMult = 1 - baseDrop * (1 - mitigation);
  }

  // 芝傷み放置ペナルティ（厳格化：60%超で赤字圏、75%以上放置で来場-50%・ネット-52%の確実赤字化）
  const wearCrowdPenalty =
    prog.surface === 'turf'
      ? state.turf.wear >= 75
        ? 0.5
        : state.turf.wear >= 60
          ? 0.78
          : state.turf.wear <= 20
            ? 1.05
            : 1.0
      : 1.0;
  const wearNetPenalty =
    prog.surface === 'turf'
      ? state.turf.wear >= 75
        ? 0.48
        : state.turf.wear >= 60
          ? 0.8
          : state.turf.wear <= 20
            ? 1.04
            : 1.0
      : 1.0;

  // カレンダー編成（裏開催 vs 空き週 vs 主要GI前哨戦ボーナス +25%）
  const clashMult = prog.calendarClash === 'clash' ? 0.80 : prog.calendarClash === 'open_window' ? 1.08 : 1.0;
  const trialMult = prog.isTrialBonus ? 1.25 : 1.0;

  // 騎手親密度・記念碑・熱気補正
  const jockeyLv = state.npcs.jockey.intimacyLv;
  const jockeyCrowdMult = 1 + (jockeyLv === 5 && prog.isGraded ? 0.15 : jockeyLv * 0.025);
  const monumentFanBonus = OWNER_MONUMENTS.reduce((s, m) => s + (state.monuments[m.id] ? m.fanBoost : 0), 0);
  const hypeMult = 0.72 + ((state.fanHype + monumentFanBonus) / 100) * 0.45;

  // 季節補正（真冬1〜2月は閑散期-18%リスク、8月夏休み・12月年末はピーク）
  const seasonMult =
    state.month === 1 || state.month === 2
      ? 0.82
      : state.month === 8 || state.month === 12
        ? 1.12
        : state.month === 5
          ? 1.06
          : 1.0;

  const rawAttendance =
    2850 *
    pref.crowdMult *
    adm.crowdMult *
    gradeCrowdMult *
    transitMult *
    rainMult *
    wearCrowdPenalty *
    clashMult *
    trialMult *
    jockeyCrowdMult *
    hypeMult *
    seasonMult;

  const attendance = Math.min(capacity, Math.max(650, Math.round(rawAttendance)));

  // 馬券総売上（場内売上 ＋ 全国電話・ネット投票）
  const visionLv = state.facilityLevels.turf_vision ?? 1;
  const mediaLv = state.facilityLevels.paddock_media ?? 0;
  const onTrackHandleMan = Math.round((attendance * 4200 * (1 + (visionLv - 1) * 0.14) * pref.betMult) / 10000);

  // 全国ネット投票は認定スコアと重賞格付けで大きく伸びる（平場は薄利・重賞が真の収益源）
  const accNetBase =
    state.accreditation.total >= 850
      ? 108000
      : state.accreditation.total >= 600
        ? 74000
        : state.accreditation.total >= 350
          ? 35000
          : state.accreditation.total >= 150
            ? 16000
            : 3200;
  const gradeNetMult =
    prog.grade === 'INTL_G1' ? 3.25 : prog.grade === 'G1' ? 2.8 : prog.grade === 'G2' ? 2.15 : prog.grade === 'G3' ? 1.75 : prog.grade === 'OP' ? 0.68 : 0.55;
  const jockeyNetMult = jockeyLv >= 4 && prog.isGraded ? 1.08 : 1.0;
  const remoteHandleMan = Math.round(
    accNetBase * gradeNetMult * (1 + mediaLv * 0.12) * wearNetPenalty * clashMult * trialMult * jockeyNetMult * pref.betMult,
  );

  const handleTotal = onTrackHandleMan + remoteHandleMan;
  // 主催者実入り控除配分（国庫納付・経費控除後のシビアな実入り：場内10.5% + 全国ネット配分5.8%）
  const bettingDeduction = Math.round(onTrackHandleMan * 0.105 + remoteHandleMan * 0.058);

  const admission = Math.round((attendance * adm.priceYen) / 10000);
  const gourmetLv = state.facilityLevels.gourmet_street ?? 1;
  // 現実的な飲食・ご当地グッズ客単価（1,200〜2,800円 × 設備Lv × 地域グルメ倍率）
  const perVisitorGourmetYen = 1200 + gourmetLv * 320;
  const gourmetAndGoods = Math.round((attendance * perVisitorGourmetYen * pref.foodMult) / 10000);

  const clockBonus = state.monuments.clock_tower ? 1.12 : 1.0;
  const mediaAndSponsor = Math.round(
    prog.mediaSponsorBase * pref.sponsorMult * (1 + mediaLv * 0.10) * clockBonus * (prog.isTrialBonus ? 1.22 : 1.0),
  );
  const altGiBonus = prog.isAltGi && state.altGiOffer ? state.altGiOffer.bonusRevenue : 0;

  // JRA開催交付金・賞金補助（総賞金の65%をJRA全国プール・スポンサーが拠出、競馬場自己負担は35%）
  const jraPrizeSubsidy = Math.round(prog.prizeBurdenBase * 0.65);

  const totalRevenue = bettingDeduction + admission + gourmetAndGoods + mediaAndSponsor + altGiBonus;

  // === 支出 ===
  // 賞金自己負担35%に対してさらに大物馬主の重賞賞金協賛割引（最大-15%）
  const ownerLv = state.npcs.owner.intimacyLv;
  const prizeSponsorCut = prog.isGraded
    ? ownerLv >= 5
      ? 0.15
      : ownerLv === 4
        ? 0.12
        : ownerLv === 3
          ? 0.10
          : ownerLv === 2
            ? 0.05
            : 0
    : 0;
  const selfPrizeRaw = prog.prizeBurdenBase - jraPrizeSubsidy;
  const prizeBurden = Math.round(selfPrizeRaw * (1 - prizeSponsorCut));

  const turfMaintenance = Math.round(turfPol.costMan * (1 - pref.turfMaintDiscount));
  const facilityFixed = calculateTotalFixedMaintenance(state.facilityLevels);
  const gradedOpsCost =
    prog.grade === 'INTL_G1'
      ? 1450
      : prog.grade === 'G1' || prog.isAltGi
        ? 1050
        : prog.grade === 'G2'
          ? 560
          : prog.grade === 'G3'
            ? 320
            : 0;
  const staffAndOps = 220 + standLv * 75 + gradedOpsCost;

  // 銀行戦略ローンの元利自動返済（毎開催確実に引き落とし）
  const bankLoanRepayment =
    state.bankLoan && state.bankLoan.remainingMan > 0
      ? Math.min(state.bankLoan.remainingMan, state.bankLoan.repayPerMeetingMan)
      : 0;

  // 黒字開催の余剰利益からのみ無利子つなぎ融資を自動分割返済する
  const preLoanProfit = totalRevenue - (prizeBurden + turfMaintenance + facilityFixed + staffAndOps + bankLoanRepayment);
  const loanRepayment =
    state.ownerBridgeDebt > 0 && preLoanProfit > 0
      ? Math.min(state.ownerBridgeDebt, state.repayPerMeeting, preLoanProfit)
      : 0;

  const totalExpenses = prizeBurden + turfMaintenance + facilityFixed + staffAndOps + bankLoanRepayment + loanRepayment;
  const operatingProfit = totalRevenue - totalExpenses;

  // 黒字開催時のみ役員報酬（配当設定に応じて私財へ移動）
  const divPol = DIVIDEND_POLICIES[state.dividendPolicy];
  const ownerSalaryPaid =
    operatingProfit > 0 && divPol.rateOfProfit > 0
      ? Math.min(operatingProfit, Math.round(operatingProfit * divPol.rateOfProfit + divPol.baseBonusMan))
      : 0;

  const netCashChange = operatingProfit - ownerSalaryPaid;

  return {
    year: state.year,
    month: state.month,
    week: state.week,
    raceName: prog.name,
    gradeLabel: prog.gradeLabel,
    attendance,
    handleTotal,
    revenue: {
      bettingDeduction,
      admission,
      gourmetAndGoods,
      mediaAndSponsor,
      altGiBonus,
      jraPrizeSubsidy,
      total: totalRevenue,
    },
    expenses: {
      prizeBurden,
      turfMaintenance,
      facilityFixed,
      staffAndOps,
      loanRepayment,
      bankLoanRepayment,
      total: totalExpenses,
    },
    operatingProfit,
    ownerSalaryPaid,
    netCashChange,
  };
}

export type FinancialAlertLevel = 'healthy' | 'caution' | 'danger' | 'insolvent';

export function getFinancialAlertLevel(cash: number): FinancialAlertLevel {
  if (cash < 0) return 'insolvent'; // 債務超過・経営再建警告
  if (cash < 350) return 'danger'; // 資金ショート警戒
  if (cash < 800) return 'caution'; // 運転資金注意
  return 'healthy';
}

export const BRIDGE_LOAN_MAX_CASH_MAN = 300;

export function canRequestBridgeLoan(state: Pick<GameState, 'cash' | 'ownerBridgeDebt'>): boolean {
  return state.cash < BRIDGE_LOAN_MAX_CASH_MAN && state.ownerBridgeDebt === 0;
}

export function getMaxBridgeLoanMan(ownerIntimacyLv: number): number {
  if (ownerIntimacyLv >= 5) return 2500;
  if (ownerIntimacyLv >= 3) return 1500;
  return 800;
}
