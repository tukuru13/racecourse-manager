export type TrackDirection = 'right' | 'left';
export type StraightLength = 310 | 410 | 525;
export type RailCourse = 'A' | 'B' | 'C';
export type TrackGoing = '良' | '稍重' | '重' | '不良';
export type SurfaceType = 'turf' | 'dirt';
export type WeatherType = 'sunny' | 'cloudy' | 'rain';
export type TimeSlotId = 'morning' | 'noon' | 'afternoon' | 'evening';
export type TurfPolicyId = 'fast' | 'standard' | 'tough';
export type AdmissionPlanId = 'free' | 'normal' | 'special';
export type DividendPolicyId = 'none' | 'conservative' | 'standard' | 'aggressive';

export type CoursePresetId = 'balanced_classic' | 'speed_large' | 'tough_compact' | 'custom';

export type RaceGrade = 'COND' | 'OP' | 'G3' | 'G2' | 'G1' | 'INTL_G1';

export type RegionId = 'hokkaido_tohoku' | 'kanto' | 'chubu' | 'kinki' | 'chugoku_shikoku' | 'kyushu_okinawa';

export interface PrefectureData {
  id: string;
  code: number;
  name: string;
  region: RegionId;
  regionLabel: string;
  defaultTrackName: string;
  gourmetName: string;
  racePrefix: string;
  motifs: string[];
  perkSummary: string;
  crowdMult: number;
  betMult: number;
  sponsorMult: number;
  foodMult: number;
  turfMaintDiscount: number; // 0..0.25 (e.g. horse-breeding / cool climate bonus)
  rainPenaltyReduction: number; // 0..0.50
}

export interface CoursePreset {
  id: Exclude<CoursePresetId, 'custom'>;
  name: string;
  subtitle: string;
  description: string;
  direction: TrackDirection;
  straightLength: StraightLength;
  hasSteepHill: boolean;
  hasInnerDirt: boolean;
  tacticalNote: string;
}

export interface CourseConfig {
  presetId: CoursePresetId;
  direction: TrackDirection;
  straightLength: StraightLength;
  hasSteepHill: boolean;
  hasInnerDirt: boolean;
}

export interface TurfState {
  wear: number; // 0..100 (%)
  cushionValue: number; // 7.0..11.5
  going: TrackGoing;
  railCourse: RailCourse;
  policy: TurfPolicyId;
}

export type FacilityCategory = 'track' | 'stand' | 'area';

export interface FacilityMaster {
  id: string;
  category: FacilityCategory;
  name: string;
  maxLv: number;
  baseCost: number; // 万円
  maintPerLv: number; // 毎開催の固定維持費 (万円)
  satisfactionPts: number; // 施設満足度寄与
  roiLabel: string;
  description: string;
}

export interface OwnerMonumentMaster {
  id: string;
  name: string;
  costWallet: number; // オーナー私財コスト (万円)
  accreditationBonus: number;
  fanBoost: number;
  description: string;
}

export type GradedSlotKey = 'slot_g3_1' | 'slot_g3_2' | 'slot_g2_1' | 'slot_g2_2' | 'slot_g1' | 'slot_intl';

export type AgeGroup = '2yo' | '3yo' | '3yo_plus';

export type HorseClass = 'COND' | 'OP' | 'G3' | 'G2' | 'G1';

export interface CustomGradedRace {
  slotKey: GradedSlotKey;
  unlockScore: 150 | 280 | 400 | 520 | 650 | 850;
  creationCostMan: number; // 1500 / 3500 / 8000 / 15000
  grade: 'G3' | 'G2' | 'G1' | 'INTL_G1';
  gradeLabel: 'GIII' | 'GII' | 'GI' | '国際GI';
  name: string;
  ageGroup: AgeGroup; // 2歳 / 3歳 / 3歳以上（古馬）
  surface: SurfaceType;
  distance: number; // 1000..3600 (100m step)
  month: number; // 1..12
  week: 1 | 2 | 3 | 4;
  isTrialActive: boolean;
  created: boolean;
}

export interface ExistingCalendarEvent {
  month: number; // 1..12
  season: '春' | '夏' | '秋' | '冬';
  majorRaceName: string;
  majorSurface: SurfaceType;
  majorDistance: number;
  busyWeek: 1 | 2 | 3 | 4; // 既存大レース開催週（裏開催注意）
  recommendedWeek: 1 | 2 | 3 | 4; // 空き週・ローカル好機
  trialTargetName?: string; // 3〜4週後の主要GI名（前哨戦ボーナス対象）
  trialSurface?: SurfaceType;
  trialDistanceRange?: [number, number];
  altGiCandidate?: string; // 代替GIオファー候補
  strategicNote: string;
}

export type RunningStyle = '逃げ' | '先行' | '差し' | '追込';

export interface PastRunRecord {
  year: number;
  month: number;
  week: number;
  raceName: string;
  gradeLabel: string;
  surface: SurfaceType;
  distance: number;
  going: TrackGoing;
  finishPos: number; // 1..8
  popularity: number; // 1..8
  timeSec: number;
  jockey: string;
  isLocal?: boolean; // 当競馬場での実戦確定記録
}

export interface HorseData {
  id: number;
  waku: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  name: string;
  sexAge: string;
  style: RunningStyle;
  bestDistance: number;
  speed: number;
  stamina: number;
  power: number;
  turfApt: number;
  dirtApt: number;
  jockey: string;
  stable: string;
  coatColor: string;
  isForeign?: boolean;
  recentRuns?: PastRunRecord[];
}

export interface ActiveRosterHorse extends HorseData {
  age: number; // 2..7
  sex: '牡' | '牝' | 'セ';
  horseClass: HorseClass;
  gradedTop2Count: number;
  opWinCount: number;
  isStar?: boolean;
  lastRunGlobalWeek: number;
  recentRuns: PastRunRecord[];
}

export interface RaceEntry extends HorseData {
  dailyForm: -1 | 0 | 1 | 2;
  winProb: number;
  winOdds: number;
  placeMinOdds: number;
  placeMaxOdds: number;
  popularity: number;
  mark: '◎' | '○' | '▲' | '△' | '';
}

export type BetType = 'win' | 'place' | 'quinella' | 'wide';
export type BetMode = 'normal' | 'box' | 'nagashi';

export interface BetTicket {
  id: string;
  type: BetType;
  mode: BetMode;
  horseIds: number[]; // 1 head or 2 heads per expanded combination
  stakeMan: number; // 万円単位 (または100円単位換算表示対応)
}

export type NpcId = 'jockey' | 'trainer' | 'owner';

export interface NpcState {
  id: NpcId;
  name: string;
  title: string;
  intimacyLv: number; // 1..5
  intimacyExp: number; // 0..100
  activeLeakNote?: string;
}

export interface AccreditationBreakdown {
  turfQuality: number; // 0..250
  facilitySatisfaction: number; // 0..250
  gradedTrackRecord: number; // 0..250
  salesScale: number; // 0..250
  total: number; // 0..1000
}

export interface PLStatement {
  year: number;
  month: number;
  week: number;
  raceName: string;
  gradeLabel: string;
  attendance: number;
  handleTotal: number; // 馬券総売上 (万円)
  revenue: {
    bettingDeduction: number; // 馬券売上控除配分 (場内+ネット投票)
    admission: number; // 入場料
    gourmetAndGoods: number; // ご当地グルメ・物販
    mediaAndSponsor: number; // 放映権・スポンサー料
    altGiBonus: number; // 代替GI誘致ボーナス
    jraPrizeSubsidy?: number; // JRA開催交付金・賞金補助（総賞金の65%をJRA/スポンサーが拠出・参考表示）
    total: number;
  };
  expenses: {
    prizeBurden: number; // 賞金自己負担（総賞金の35%・馬主協賛割引後）
    turfMaintenance: number; // 馬場・芝養生費
    facilityFixed: number; // 施設維持費（固定費）
    staffAndOps: number; // 人件費・開催運営費
    loanRepayment: number; // 大物馬主つなぎ融資返済
    bankLoanRepayment?: number; // 銀行戦略ローン元利返済
    total: number;
  };
  operatingProfit: number; // 営業損益
  ownerSalaryPaid: number; // 役員報酬（黒字時のみ私財へ移動）
  netCashChange: number; // 法人キャッシュ増減
}

export interface MeetingHistoryItem {
  id: string;
  year: number;
  month: number;
  week: number;
  raceName: string;
  grade: RaceGrade;
  gradeLabel: string;
  surface: SurfaceType;
  distance: number;
  going: TrackGoing;
  winnerName: string;
  winnerWaku: number;
  winnerOdds: number;
  winnerPop: number;
  secondName?: string;
  secondWaku?: number;
  thirdName?: string;
  thirdWaku?: number;
  margin12Label?: string;
  isPhotoFinish?: boolean;
  winTimeSec: number;
  attendance: number;
  operatingProfit: number;
  accreditationAfter: number;
  betPayoutMan: number;
  isRecord?: boolean;
  winReasonSummary?: string;
}

export interface HallOfFameHorse {
  horseId: number;
  name: string;
  title: string;
  gradedWins: number;
  g1Wins: number;
  majorRaceWon: string;
  inductedYear: number;
}

export interface CourseRecordEntry {
  key: string; // e.g. 'turf_1600'
  surface: SurfaceType;
  distance: number;
  timeSec: number;
  holderName: string;
  year: number;
  month: number;
}

export interface ActiveBankLoan {
  planId: string;
  label: string;
  principalMan: number;
  totalRepayMan: number;
  remainingMan: number;
  repayPerMeetingMan: number;
  remainingInstallments: number;
  totalInstallments: number;
  interestRatePct: number;
}

export interface RaceChampionRecord {
  raceName: string;
  winnerName: string;
  secondName: string;
  year: number;
}

export interface AnnualGoalTarget {
  year: number;
  profitTargetMan: number;
  attendanceTarget: number;
  maxAvgWearTarget: number;
}

export interface AnnualProgressStats {
  year: number;
  profitMan: number;
  attendance: number;
  handleMan?: number;
  meetings: number;
  wearSum: number;
}

export interface DailyWatchMission {
  id: string;
  title: string;
  conditionLabel: string;
  kind: 'local_star_top2' | 'close_finish' | 'upset_winner' | 'good_turf_keep' | 'fast_clock';
  targetHorseId?: number;
  targetHorseName?: string;
  rewardCashMan: number;
  rewardAccPts: number;
  completed?: boolean;
}

export interface TenYearEndingResult {
  rank: 'S' | 'A' | 'B' | 'GAME_OVER';
  reason: 'ten_years_complete' | 'bankrupt';
  title: string;
  summary: string;
  finalAccreditation: number;
  attendanceRank: number;
  handleRank: number;
  bestRank: number;
  annualAttendance: number;
  annualHandleMan: number;
}

export interface AnnualSettlementReport {
  year: number;
  rank: 'S' | 'A' | 'B' | 'C' | 'D';
  achievedCount: number;
  goals: AnnualGoalTarget;
  actualProfitMan: number;
  actualAttendance: number;
  actualAvgWear: number;
  taxPaidMan: number; // 年度末「国庫納付金・法人税（年間純利益の35%）」
  bonusCashMan: number;
  bonusWalletMan: number;
  summary: string;
}

export interface AltGiOffer {
  id: string;
  raceName: string;
  month: number;
  week: 1 | 2 | 3 | 4;
  distance: number;
  surface: SurfaceType;
  bonusRevenue: number;
  accepted: boolean;
}

export type ActiveTabId = 'park' | 'program' | 'facilities' | 'racecard' | 'community' | 'extra';

export interface NpcEventLogItem {
  id: string;
  ymLabel: string;
  npcId: NpcId;
  npcName: string;
  tag: string;
  message: string;
}

export interface GameState {
  initialized: boolean;
  prefectureId: string;
  trackName: string;
  year: number;
  month: number; // 1..12
  week: 1 | 2 | 3 | 4;
  meetingCount: number;
  timeSlot: TimeSlotId;
  weather: WeatherType;

  // 二層資金システム (万円)
  cash: number; // 競馬場経営資金（法人キャッシュ）
  wallet: number; // オーナー私財（個人資産）
  ownerBridgeDebt: number; // 大物馬主からの無利子つなぎ融資残高
  repayPerMeeting: number;
  bankLoan?: ActiveBankLoan | null; // 銀行融資（競馬場開発戦略ローン）
  dividendPolicy: DividendPolicyId;
  admissionPlan: AdmissionPlanId;

  // コース ＆ 馬場
  course: CourseConfig;
  turf: TurfState;

  // 設備レベル ＆ オーナー記念碑
  facilityLevels: Record<string, number>;
  monuments: Record<string, boolean>;

  // 認定スコア ＆ 実績累積
  accreditation: AccreditationBreakdown;
  cumulativeGradedPoints: number;
  recentHandleAvg: number;
  fanHype: number; // 40..120

  // 年間番組編成（月2回開催ベース + 重賞4枠）
  regularMeetingWeeks: (1 | 2 | 3 | 4)[]; // デフォルト [2, 4] 週開催
  customRaces: Record<GradedSlotKey, CustomGradedRace>;
  altGiOffer: AltGiOffer | null;

  // 当日レース＆馬券・現役150頭ロスター
  activeRoster?: ActiveRosterHorse[];
  currentField: RaceEntry[];
  activeTickets: BetTicket[];
  meetingSettledThisWeek: boolean;

  // NPC・履歴・レコード
  npcs: Record<NpcId, NpcState>;
  lastVipPartyYm?: string; // "year-month" 形式で月1回制限管理
  lastNpcFreeTalkWeek?: Partial<Record<NpcId, string>>; // "year-month-week" 形式で無料会話の週1回親密度+10%を管理
  npcEventLogs?: NpcEventLogItem[];
  lastPL: PLStatement | null;
  cashHistory: number[];
  history: MeetingHistoryItem[];
  hallOfFame: Record<number, HallOfFameHorse>;
  courseRecords: Record<string, CourseRecordEntry>;

  // 設定
  soundEnabled: boolean;
  raceSpeed: 1 | 2 | 4;
  tutorialStep?: 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0:初発走 -> 1:馬場確認 -> 2:設備財務 -> 3:人脈会話 -> 4:150pt GIII創設 -> 5:重賞馬券 -> 6:完了
  seenMilestones?: string[]; // 'tier_150' | 'tier_350' | 'tier_600' | 'tier_850' | 'first_wear_60' | 'first_crisis'
  raceChampions?: Record<string, RaceChampionRecord>;
  annualGoals?: AnnualGoalTarget;
  annualStats?: AnnualProgressStats;
  pendingAnnualReport?: AnnualSettlementReport | null;
  localStarHorseIds?: number[]; // 最大3頭の「★当場看板馬」
  currentMission?: DailyWatchMission | null; // 毎開催の当日観戦ミッション
  endlessMode?: boolean;
  pendingEnding?: TenYearEndingResult | null;
}
