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
  AgeGroup,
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
    id: 'dev_5000',
    label: '地方創生・設備導入ローン',
    principalMan: 5000,
    installments: 12,
    interestRatePct: 3.5,
    unlockScore: 0,
    note: '開業直後から利用可能。グルメ横丁・排水設備の先行投資に最適。',
  },
  {
    id: 'dev_15000',
    label: '重賞開催場・拡張融資',
    principalMan: 15000,
    installments: 20,
    interestRatePct: 4.0,
    unlockScore: 150,
    note: '認定150pt（GIII解放）で利用可能。スタンド増築や直通駅デッキ整備向け。',
  },
  {
    id: 'dev_30000',
    label: '国際GI大型開発シンジケートローン',
    principalMan: 30000,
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
  ageGroup: AgeGroup;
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
      ageGroup: '3yo_plus',
      surface: state.altGiOffer.surface,
      distance: state.altGiOffer.distance,
      prizeBurdenBase: 28000,
      mediaSponsorBase: 4200,
      calendarClash: 'open_window',
      isTrialBonus: false,
    };
  }

  // 2. オリジナル創設重賞（最大6枠）の編成チェック
  const slots: GradedSlotKey[] = ['slot_intl', 'slot_g1', 'slot_g2_2', 'slot_g2_1', 'slot_g3_2', 'slot_g3_1'];
  for (const key of slots) {
    const gr = state.customRaces[key];
    if (!gr) continue;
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
      const effAge: AgeGroup = gr.ageGroup ?? '3yo_plus';
      const clash = gr.week === cal.busyWeek ? 'clash' : gr.week === cal.recommendedWeek ? 'open_window' : 'normal';
      const trialEval = evaluateG2TrialSynergy({ ...gr, surface: effSurface, ageGroup: effAge });
      const trial = trialEval.isTrial;

      const econByGrade = {
        G3: { prize: 5800, media: 1100 },
        G2: { prize: 10500, media: 2000 },
        G1: { prize: 28000, media: 4200 },
        INTL_G1: { prize: 38000, media: 6200 },
      }[gr.grade];

      return {
        isScheduledMeeting: true,
        slotKey: key,
        isAltGi: false,
        name: gr.name,
        grade: gr.grade,
        gradeLabel: gr.gradeLabel,
        isGraded: true,
        ageGroup: effAge,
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
    ageGroup: '3yo_plus',
    surface: state.course.hasInnerDirt && state.month % 4 === 2 ? 'dirt' : 'turf',
    distance: defaultDist,
    prizeBurdenBase: 1000,
    mediaSponsorBase: isOpenSpecial ? 240 : 180,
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
 * 休催週でも毎週発生する基本固定運営費・人件費・芝維持費（開催週固定費の40%：放置すると確実に赤字化）
 */
export function calculateOffWeekMaintenance(state: GameState): number {
  const pref = getPrefectureById(state.prefectureId);
  const turfPol = TURF_POLICIES[state.turf.policy];
  const standLv = state.facilityLevels.main_stand ?? 1;
  const fixedFac = calculateTotalFixedMaintenance(state.facilityLevels);
  const baseStaff = 620 + standLv * 180;
  const turfCost = Math.round(turfPol.costMan * (1 - pref.turfMaintDiscount));
  return Math.round((fixedFac + baseStaff + turfCost) * 0.40);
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

  // スタンド収容上限（Lv1:16,000 .. Lv5:76,000 で国際GI 72,000人規模まで収容可能）
  const standLv = state.facilityLevels.main_stand ?? 1;
  const capacity = 16000 + (standLv - 1) * 15000;

  // 世代別の賞金・売上倍率（2歳:賞金×0.65/売上×0.75, 3歳:賞金×0.90/売上×0.95, 3歳以上:賞金×1.00/売上×1.10）
  const agePrizeMult = prog.ageGroup === '2yo' ? 0.65 : prog.ageGroup === '3yo' ? 0.90 : 1.0;
  const ageHandleMult = prog.ageGroup === '2yo' ? 0.75 : prog.ageGroup === '3yo' ? 0.95 : 1.10;

  // グレード別基準来場者（OP 3,500-8,500 / GIII 10,000-20,000 / GII 16,000-30,000 / GI 28,000-52,000 / 国際GI 42,000-72,000）
  const baseCrowdByGrade =
    prog.grade === 'INTL_G1'
      ? 54000
      : prog.grade === 'G1' || prog.isAltGi
        ? 39000
        : prog.grade === 'G2'
          ? 22500
          : prog.grade === 'G3'
            ? 14500
            : prog.grade === 'OP'
              ? 6000
              : 5200;

  const transitLv = state.facilityLevels.transit_gate ?? 0;
  const transitMult = 1 + transitLv * 0.12;

  // 雨天ペナルティ（来場 -35%。都道府県耐性＋直通駅デッキ＋メインスタンド屋根で軽減）
  let rainMult = 1.0;
  if (state.weather === 'rain') {
    const baseDrop = 0.35;
    const standCover = Math.min(0.16, (standLv - 1) * 0.04);
    const mitigation = Math.min(0.75, pref.rainPenaltyReduction + transitLv * 0.20 + standCover);
    rainMult = 1 - baseDrop * (1 - mitigation);
  }

  // 芝傷み放置ペナルティ（75%超放置：来場-40%・売上-45%で確実に赤字化）
  const wearCrowdPenalty =
    prog.surface === 'turf'
      ? state.turf.wear >= 75
        ? 0.60
        : state.turf.wear >= 60
          ? 0.82
          : state.turf.wear <= 20
            ? 1.05
            : 1.0
      : 1.0;
  const wearHandlePenalty =
    prog.surface === 'turf'
      ? state.turf.wear >= 75
        ? 0.55
        : state.turf.wear >= 60
          ? 0.80
          : state.turf.wear <= 20
            ? 1.04
            : 1.0
      : 1.0;

  // カレンダー編成（裏開催 vs 空き週 vs 厳密4条件トライアル +20%）
  const clashMult = prog.calendarClash === 'clash' ? 0.82 : prog.calendarClash === 'open_window' ? 1.08 : 1.0;
  const trialMult = prog.isTrialBonus ? 1.20 : 1.0;

  // 騎手親密度・記念碑・熱気補正
  const jockeyLv = state.npcs.jockey.intimacyLv;
  const jockeyCrowdMult = 1 + (jockeyLv === 5 && prog.isGraded ? 0.12 : jockeyLv * 0.02);
  const monumentFanBonus = OWNER_MONUMENTS.reduce((s, m) => s + (state.monuments[m.id] ? m.fanBoost : 0), 0);
  const hypeMult = 0.78 + ((state.fanHype + monumentFanBonus) / 100) * 0.34;

  // 季節補正
  const seasonMult =
    state.month === 1 || state.month === 2
      ? 0.86
      : state.month === 8 || state.month === 12
        ? 1.10
        : state.month === 5
          ? 1.05
          : 1.0;

  // ★当場看板馬（LOCAL STAR）出走ボーナス：来場+20%・グルメ+25%
  const starIds = new Set(state.localStarHorseIds ?? []);
  const hasLocalStarRunning = state.currentField.some((h) => starIds.has(h.id));
  const localStarCrowdMult = hasLocalStarRunning ? 1.20 : 1.0;
  const localStarGourmetMult = hasLocalStarRunning ? 1.25 : 1.0;

  const rawAttendance =
    baseCrowdByGrade *
    (prog.ageGroup === '2yo' ? 0.86 : prog.ageGroup === '3yo' ? 0.96 : 1.0) *
    pref.crowdMult *
    adm.crowdMult *
    transitMult *
    rainMult *
    wearCrowdPenalty *
    clashMult *
    trialMult *
    jockeyCrowdMult *
    hypeMult *
    seasonMult *
    localStarCrowdMult;

  const attendance = Math.min(capacity, Math.max(900, Math.round(rawAttendance)));

  // 馬券総売上（JRA Ver.2.0 現実準拠テーブル：OP 4〜9億 / GIII 25〜45億 / GII 55〜90億 / GI 150〜240億 / 国際GI 220〜360億）
  const visionLv = state.facilityLevels.turf_vision ?? 1;
  const mediaLv = state.facilityLevels.paddock_media ?? 0;
  const baseHandleByGradeMan =
    prog.grade === 'INTL_G1'
      ? 2450000
      : prog.grade === 'G1' || prog.isAltGi
        ? 1680000
        : prog.grade === 'G2'
          ? 620000
          : prog.grade === 'G3'
            ? 300000
            : prog.grade === 'OP'
              ? 58000
              : 46000;

  const accBoost = 0.92 + Math.min(0.30, state.accreditation.total / 3400);
  const facHandleMult = 1 + (visionLv - 1) * 0.08 + mediaLv * 0.10;
  const jockeyNetMult = jockeyLv >= 4 && prog.isGraded ? 1.08 : 1.0;
  const handleTotal = Math.round(
    baseHandleByGradeMan *
      (prog.isGraded ? ageHandleMult : 1.0) *
      accBoost *
      facHandleMult *
      wearHandlePenalty *
      clashMult *
      trialMult *
      jockeyNetMult *
      pref.betMult *
      (state.weather === 'rain' ? 0.90 : 1.0),
  );

  // JRA現実準拠：払戻(75〜80%)・第一国庫納付金(10%)・全国プール拠出差引後の単一競馬場運営配分（総売上の 1.2%〜1.4%）
  const operatingShareRate =
    prog.grade === 'INTL_G1' || prog.grade === 'G1' || prog.isAltGi
      ? 0.012
      : prog.grade === 'G2'
        ? 0.013
        : 0.014;
  const bettingDeduction = Math.round(handleTotal * operatingShareRate);

  const admission = Math.round((attendance * adm.priceYen) / 10000);
  const gourmetLv = state.facilityLevels.gourmet_street ?? 1;
  const perVisitorGourmetYen = Math.round(1400 * (0.85 + gourmetLv * 0.15));
  const gourmetAndGoods = Math.round((attendance * perVisitorGourmetYen * pref.foodMult * localStarGourmetMult) / 10000);

  const clockBonus = state.monuments.clock_tower ? 1.12 : 1.0;
  const mediaAndSponsor = Math.round(
    prog.mediaSponsorBase * pref.sponsorMult * (1 + mediaLv * 0.08) * clockBonus * (prog.isTrialBonus ? 1.2 : 1.0),
  );
  const altGiBonus = prog.isAltGi && state.altGiOffer ? state.altGiOffer.bonusRevenue : 0;

  // JRA開催交付金・賞金補助（総賞金の65%をJRA全国プール・スポンサーが拠出、競馬場自己負担は35%×世代倍率）
  const adjPrizeBase = Math.round(prog.prizeBurdenBase * (prog.isGraded ? agePrizeMult : 1.0));
  const jraPrizeSubsidy = Math.round(adjPrizeBase * 0.65);

  const totalRevenue = bettingDeduction + admission + gourmetAndGoods + mediaAndSponsor + altGiBonus;

  // === 支出 ===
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
  const selfPrizeRaw = adjPrizeBase - jraPrizeSubsidy;
  const prizeBurden = Math.round(selfPrizeRaw * (1 - prizeSponsorCut));

  const turfMaintenance = Math.round(turfPol.costMan * (1 - pref.turfMaintDiscount));
  const facilityFixed = calculateTotalFixedMaintenance(state.facilityLevels);
  // 開催グレード別運営・警備・中継人件費（総支出：OP 1,100-2,100万 / GIII 3,500-6,300万 / GII 6,200-9,500万 / GI 1.55-2.3億 / 国際GI 2.1-3.1億）
  const gradedOpsCost =
    prog.grade === 'INTL_G1'
      ? 11200
      : prog.grade === 'G1' || prog.isAltGi
        ? 8200
        : prog.grade === 'G2'
          ? 3400
          : prog.grade === 'G3'
            ? 1850
            : 0;
  const staffAndOps = 560 + standLv * 170 + gradedOpsCost;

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
