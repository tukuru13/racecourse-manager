import { TURF_POLICIES } from '../data/presetsAndMaster';
import { getPrefectureById } from '../data/prefectures';
import type {
  CourseConfig,
  GameState,
  RailCourse,
  SurfaceType,
  TrackGoing,
  TurfPolicyId,
  TurfState,
  WeatherType,
} from '../types/game';

export function computeTrackCondition(
  wear: number,
  weather: WeatherType,
  policy: TurfPolicyId,
  railCourse: RailCourse,
): { going: TrackGoing; cushionValue: number; timeOffsetSec: number } {
  const pol = TURF_POLICIES[policy];
  const railCoverBonus = railCourse === 'C' ? 10 : railCourse === 'B' ? 6 : 0;
  const effectiveMoisture = Math.max(0, wear - railCoverBonus) * 0.55 + (weather === 'rain' ? 48 : weather === 'cloudy' ? 10 : 0);

  const going: TrackGoing =
    effectiveMoisture >= 78 ? '不良' : effectiveMoisture >= 54 ? '重' : effectiveMoisture >= 32 ? '稍重' : '良';

  const rawCushion =
    9.6 +
    pol.cushionOffset +
    (railCourse !== 'A' ? 0.2 : 0) -
    wear * 0.016 -
    (weather === 'rain' ? 1.4 : weather === 'cloudy' ? 0.2 : 0);

  const cushionValue = Number(Math.min(11.5, Math.max(7.0, rawCushion)).toFixed(1));
  const timeOffsetSec = going === '不良' ? 2.3 : going === '重' ? 1.4 : going === '稍重' ? 0.6 : 0.0;

  return { going, cushionValue, timeOffsetSec };
}

export function refreshTurfTelemetry(turf: TurfState, weather: WeatherType): TurfState {
  const { going, cushionValue } = computeTrackCondition(turf.wear, weather, turf.policy, turf.railCourse);
  return {
    ...turf,
    going,
    cushionValue,
  };
}

export function getResodCostMan(prefectureId: string): number {
  const pref = getPrefectureById(prefectureId);
  return Math.round(450 * (1 - pref.turfMaintDiscount));
}

export function getAerationCostMan(prefectureId: string): number {
  const pref = getPrefectureById(prefectureId);
  return Math.round(120 * (1 - pref.turfMaintDiscount));
}

export function applyPartialAeration(turf: TurfState, weather: WeatherType): TurfState {
  const nextWear = Math.max(0, turf.wear - 18);
  return refreshTurfTelemetry({ ...turf, wear: nextWear }, weather);
}

export type TrackBiasId = 'inner_front' | 'flat' | 'outer_closer' | 'tough_stamina';

export interface TodayTrackBias {
  id: TrackBiasId;
  label: '内前有利' | 'フラット' | '外差し傾向' | 'タフ戦';
  detail: string;
  frontMod: number; // レース物理: 逃げ・先行の直線補正
  closerMod: number; // レース物理: 差し・追込の直線補正
  staminaDrainMult: number; // レース物理: スタミナ消費倍率
}

export function getCushionStatusLabel(cushionValue: number): string {
  if (cushionValue >= 10.2) return '超高速・反発強';
  if (cushionValue >= 9.7) return 'やや硬め・スピード出やすい';
  if (cushionValue >= 9.0) return '標準・走りやすい';
  if (cushionValue >= 8.2) return 'やや軟らかめ・パワー要';
  return '軟らかめ・時計かかる';
}

/**
 * 芝傷み・クッション値・仮柵・コース特性から「本日のトラックバイアス」を算出
 * （UI表示・レース物理・ファン掲示板コメントの3箇所に共通連動）
 */
export function computeTodayTrackBias(
  course: CourseConfig,
  turf: TurfState,
  surface: SurfaceType = 'turf',
): TodayTrackBias {
  if (surface === 'dirt') {
    const wetDirt = turf.going === '重' || turf.going === '不良';
    return wetDirt
      ? {
          id: 'inner_front',
          label: '内前有利',
          detail: '脚抜きの良い湿ったダートで先行スピード馬が止まりにくい',
          frontMod: 0.028,
          closerMod: -0.015,
          staminaDrainMult: 0.96,
        }
      : {
          id: 'tough_stamina',
          label: 'タフ戦',
          detail: '力の要る乾いたダートでパワーとスタミナが問われる',
          frontMod: 0.008,
          closerMod: 0.004,
          staminaDrainMult: 1.14,
        };
  }

  // 重・不良または低クッション(8.4以下)はタフ戦
  if (turf.going === '重' || turf.going === '不良' || turf.cushionValue <= 8.4) {
    return {
      id: 'tough_stamina',
      label: 'タフ戦',
      detail: '水分を含んだ軟らかい馬場でスタミナ消耗が激しいパワー勝負',
      frontMod: -0.012,
      closerMod: 0.016,
      staminaDrainMult: 1.24,
    };
  }

  // 芝傷み58%以上（特にAコース）または直線525m＋傷み35%以上は外差し傾向
  if (turf.wear >= 58 || (course.straightLength === 525 && turf.wear >= 35)) {
    return {
      id: 'outer_closer',
      label: '外差し傾向',
      detail: '内ラチ沿いの芝が傷み、外へ持ち出す差し・追込馬の末脚が伸びる',
      frontMod: -0.026,
      closerMod: 0.032,
      staminaDrainMult: 1.05,
    };
  }

  // 仮柵移動直後や傷み30%未満＋高クッション(9.6+)または小回り310mは内前有利
  if (
    (turf.wear <= 30 && turf.cushionValue >= 9.6) ||
    (course.straightLength === 310 && turf.wear <= 45) ||
    (turf.railCourse !== 'A' && turf.wear <= 40)
  ) {
    return {
      id: 'inner_front',
      label: '内前有利',
      detail: '綺麗な内ラチと良好なクッションで逃げ・先行馬がそのまま粘り込みやすい',
      frontMod: 0.03,
      closerMod: -0.02,
      staminaDrainMult: 0.95,
    };
  }

  return {
    id: 'flat',
    label: 'フラット',
    detail: '内外・脚質の極端な偏りがなく、展開と実力が素直に出る標準馬場',
    frontMod: 0,
    closerMod: 0,
    staminaDrainMult: 1.0,
  };
}

export function analyzeTrackBias(course: CourseConfig, turf: TurfState): {
  clockTrend: string;
  favoredStyle: string;
  railStatusNote: string;
} {
  const fastClock = turf.going === '良' && turf.cushionValue >= 9.8 && turf.wear < 35;
  const slowClock = turf.going === '重' || turf.going === '不良' || turf.wear >= 65 || turf.cushionValue <= 8.3;

  const clockTrend = fastClock
    ? '高速決着（レコード好機）'
    : slowClock
      ? '時計かかるタフ馬場（消耗戦）'
      : '標準タイム水準';

  let favoredStyle = '脚質フラット（実力勝負）';
  if (course.straightLength === 310 && turf.wear < 50) {
    favoredStyle = course.hasSteepHill ? '先行・パワー型有利（粘り込み）' : '逃げ・内枠先行が圧倒的有利';
  } else if (course.straightLength === 525 || turf.wear >= 60) {
    favoredStyle = turf.wear >= 60 ? '外差し・追込有利（内ラチ荒れ）' : '差し・追込の瞬発力勝負';
  } else if (turf.cushionValue >= 10.0 && turf.railCourse !== 'A') {
    favoredStyle = '仮柵効果でイン先行復活';
  }

  const railStatusNote =
    turf.railCourse === 'A'
      ? 'Aコース（最内基準柵・コース幅最大）'
      : turf.railCourse === 'B'
        ? 'Bコース（内ラチ3m外移動・内荒れ保護中）'
        : 'Cコース（内ラチ6m最外移動・次の一手は全面芝張替）';

  return { clockTrend, favoredStyle, railStatusNote };
}

export function canShiftRail(rail: RailCourse): boolean {
  return rail !== 'C';
}

export function applyRailShift(turf: TurfState, weather: WeatherType): TurfState {
  if (turf.railCourse === 'C') return turf;
  const nextRail: RailCourse = turf.railCourse === 'A' ? 'B' : 'C';
  const nextWear = Math.max(0, turf.wear - 26);
  return refreshTurfTelemetry(
    {
      ...turf,
      railCourse: nextRail,
      wear: nextWear,
    },
    weather,
  );
}

export function applyFullResod(turf: TurfState, weather: WeatherType): TurfState {
  return refreshTurfTelemetry(
    {
      ...turf,
      wear: 0,
      railCourse: 'A',
    },
    weather,
  );
}

export function applyPostRaceTurfWear(state: GameState, surface: SurfaceType): TurfState {
  if (surface === 'dirt') {
    // ダート開催週は芝を温存しわずかに自然養生回復
    const healed = Math.max(0, state.turf.wear - 4);
    return refreshTurfTelemetry({ ...state.turf, wear: healed }, state.weather);
  }

  const pol = TURF_POLICIES[state.turf.policy];
  const drainageLv = state.facilityLevels.drainage_turf ?? 0;
  const drainageMult = Math.max(0.5, 1 - drainageLv * 0.15);

  const trainerLv = state.npcs.trainer.intimacyLv;
  const trainerMult = trainerLv === 5 ? 0.78 : trainerLv === 4 ? 0.82 : trainerLv === 3 ? 0.84 : trainerLv === 2 ? 0.90 : 0.95;

  const baseWear = state.weather === 'rain' ? 23 : state.weather === 'cloudy' ? 16 : 14;
  const delta = Math.max(5, Math.round(baseWear * pol.wearMult * drainageMult * trainerMult));
  const nextWear = Math.min(100, state.turf.wear + delta);

  return refreshTurfTelemetry({ ...state.turf, wear: nextWear }, state.weather);
}
