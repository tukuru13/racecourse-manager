import { EXISTING_CALENDAR, RACE_NAME_SUFFIXES } from '../data/presetsAndMaster';
import { getPrefectureById } from '../data/prefectures';
import type { AgeGroup, CustomGradedRace, GameState, GradedSlotKey, SurfaceType } from '../types/game';

export interface TrialEvaluation {
  isTrial: boolean;
  targetGiName: string | null;
  weeksBefore: number | null;
}

export interface MajorJraGiSlot {
  name: string;
  month: number;
  week: 1 | 2 | 3 | 4;
  surface: SurfaceType;
  distance: number;
  ageGroup: AgeGroup;
}

/**
 * 年間主要JRA GIカレンダー（前哨戦・トライアル厳密判定の基準：馬場・距離・世代区分・3〜5週前）
 */
export const MAJOR_JRA_GIS: MajorJraGiSlot[] = [
  { name: 'フェブラリーS', month: 2, week: 3, surface: 'dirt', distance: 1600, ageGroup: '3yo_plus' },
  { name: '高松宮記念', month: 3, week: 4, surface: 'turf', distance: 1200, ageGroup: '3yo_plus' },
  { name: '大阪杯', month: 4, week: 1, surface: 'turf', distance: 2000, ageGroup: '3yo_plus' },
  { name: '桜花賞', month: 4, week: 2, surface: 'turf', distance: 1600, ageGroup: '3yo' },
  { name: '皐月賞', month: 4, week: 3, surface: 'turf', distance: 2000, ageGroup: '3yo' },
  { name: '天皇賞（春）', month: 5, week: 1, surface: 'turf', distance: 3200, ageGroup: '3yo_plus' },
  { name: 'NHKマイルC', month: 5, week: 2, surface: 'turf', distance: 1600, ageGroup: '3yo' },
  { name: 'ヴィクトリアマイル', month: 5, week: 3, surface: 'turf', distance: 1600, ageGroup: '3yo_plus' },
  { name: 'オークス', month: 5, week: 3, surface: 'turf', distance: 2400, ageGroup: '3yo' },
  { name: '日本ダービー', month: 5, week: 4, surface: 'turf', distance: 2400, ageGroup: '3yo' },
  { name: '安田記念', month: 6, week: 1, surface: 'turf', distance: 1600, ageGroup: '3yo_plus' },
  { name: '宝塚記念', month: 6, week: 4, surface: 'turf', distance: 2200, ageGroup: '3yo_plus' },
  { name: 'スプリンターズS', month: 9, week: 4, surface: 'turf', distance: 1200, ageGroup: '3yo_plus' },
  { name: '秋華賞', month: 10, week: 3, surface: 'turf', distance: 2000, ageGroup: '3yo' },
  { name: '菊花賞', month: 10, week: 4, surface: 'turf', distance: 3000, ageGroup: '3yo' },
  { name: '天皇賞（秋）', month: 10, week: 4, surface: 'turf', distance: 2000, ageGroup: '3yo_plus' },
  { name: 'エリザベス女王杯', month: 11, week: 2, surface: 'turf', distance: 2200, ageGroup: '3yo_plus' },
  { name: 'マイルCS', month: 11, week: 3, surface: 'turf', distance: 1600, ageGroup: '3yo_plus' },
  { name: 'ジャパンC', month: 11, week: 4, surface: 'turf', distance: 2400, ageGroup: '3yo_plus' },
  { name: 'チャンピオンズC', month: 12, week: 1, surface: 'dirt', distance: 1800, ageGroup: '3yo_plus' },
  { name: '阪神JF', month: 12, week: 2, surface: 'turf', distance: 1600, ageGroup: '2yo' },
  { name: '朝日杯FS', month: 12, week: 3, surface: 'turf', distance: 1600, ageGroup: '2yo' },
  { name: '有馬記念', month: 12, week: 4, surface: 'turf', distance: 2500, ageGroup: '3yo_plus' },
  { name: 'ホープフルS', month: 12, week: 4, surface: 'turf', distance: 2000, ageGroup: '2yo' },
];

/**
 * 前哨戦（トライアル）厳密4条件判定：
 * 1. 自場レースの格が G3 または G2 のみ（G1/国際G1/OPは不可）
 * 2. 対象GIの 3〜5週前（1〜2週前は不可）
 * 3. 芝/ダート一致 かつ 距離差 ±400m 以内
 * 4. 世代区分（2yo / 3yo / 3yo_plus）が一致
 */
export function evaluateG2TrialSynergy(
  race: Pick<CustomGradedRace, 'grade' | 'surface' | 'distance' | 'month' | 'week'> & { ageGroup?: AgeGroup },
): TrialEvaluation {
  if (race.grade !== 'G3' && race.grade !== 'G2') {
    return { isTrial: false, targetGiName: null, weeksBefore: null };
  }
  const raceAge: AgeGroup = race.ageGroup ?? '3yo_plus';
  const raceGlobalWeek = (race.month - 1) * 4 + (race.week - 1);

  let bestMatch: { name: string; diff: number } | null = null;
  for (const gi of MAJOR_JRA_GIS) {
    if (gi.surface !== race.surface) continue;
    if (gi.ageGroup !== raceAge) continue;
    if (Math.abs(gi.distance - race.distance) > 400) continue;
    const giGlobalWeek = (gi.month - 1) * 4 + (gi.week - 1);
    const diffWeeks = (giGlobalWeek - raceGlobalWeek + 48) % 48;
    if (diffWeeks >= 3 && diffWeeks <= 5) {
      if (!bestMatch || Math.abs(diffWeeks - 4) < Math.abs(bestMatch.diff - 4)) {
        bestMatch = { name: gi.name, diff: diffWeeks };
      }
    }
  }

  if (bestMatch) {
    return {
      isTrial: true,
      targetGiName: bestMatch.name,
      weeksBefore: bestMatch.diff,
    };
  }

  return { isTrial: false, targetGiName: null, weeksBefore: null };
}

export interface RaceNameSuggestionCard {
  name: string;
  themeLabel: string;
}

const SEASON_WORDS: Record<number, string[]> = {
  1: ['新春', '睦月', '初富士'],
  2: ['如月', '梅花', '白銀'],
  3: ['弥生', '春風', '桜前線'],
  4: ['卯月', '桜花', '春光'],
  5: ['皐月', '新緑', '薫風'],
  6: ['水無月', '紫陽花', '初夏'],
  7: ['文月', '盛夏', '星合'],
  8: ['葉月', '真夏', '潮風'],
  9: ['長月', '秋風', '白露'],
  10: ['神無月', '紅葉', '錦秋'],
  11: ['霜月', '晩秋', '黄金'],
  12: ['師走', '有終', '冬銀河'],
};

/**
 * ご当地名・地域モチーフ・季節・格付けに応じた重賞名候補カードを6件生成
 */
export function generateGradedNameSuggestions(
  prefectureId: string,
  grade: 'G3' | 'G2' | 'G1' | 'INTL_G1',
  month: number,
  surface: SurfaceType,
): RaceNameSuggestionCard[] {
  const pref = getPrefectureById(prefectureId);
  const suffixes = RACE_NAME_SUFFIXES[grade];
  const seasonPool = SEASON_WORDS[month] ?? ['王道'];

  const pick = <T,>(arr: T[], offset = 0): T => arr[(Math.floor(Math.random() * arr.length) + offset) % arr.length];

  const dirtWord = surface === 'dirt' ? 'ダート' : '';
  const candidates: RaceNameSuggestionCard[] = [
    {
      name: `${pref.racePrefix}${dirtWord}${pick(suffixes)}`,
      themeLabel: 'ご当地王道冠名',
    },
    {
      name: `${pick(pref.motifs)}${pick(suffixes, 1)}`,
      themeLabel: '地域名所モチーフ',
    },
    {
      name: `${pick(seasonPool)}${pref.racePrefix}${pick(suffixes, 2)}`,
      themeLabel: `${month}月季節×地元`,
    },
    {
      name: `${pref.name.replace(/[都道府県]$/, '')}${grade === 'G1' ? '優駿' : grade === 'INTL_G1' ? '国際招待S' : '記念'}`,
      themeLabel: '伝統格式テイスト',
    },
    {
      name: `${pick(pref.motifs, 2)}${surface === 'dirt' ? 'スプリントダート' : 'ターフ'}${grade === 'G3' ? 'S' : 'C'}`,
      themeLabel: 'スピード感重視',
    },
    {
      name: `${grade === 'INTL_G1' ? 'ワールド' : 'グランド'}${pref.racePrefix}${grade === 'G2' ? '大賞典' : 'GP'}`,
      themeLabel: 'ビッグレース調',
    },
  ];

  // 重複排除＆20文字制限
  const seen = new Set<string>();
  return candidates
    .map((c) => ({ ...c, name: c.name.slice(0, 20) }))
    .filter((c) => {
      if (seen.has(c.name)) return false;
      seen.add(c.name);
      return true;
    });
}

/**
 * 他の創設重賞枠と同月・同週が衝突していないか検証
 */
export function findScheduleConflict(
  customRaces: Record<GradedSlotKey, CustomGradedRace>,
  editingSlot: GradedSlotKey,
  month: number,
  week: 1 | 2 | 3 | 4,
): CustomGradedRace | null {
  const keys = Object.keys(customRaces) as GradedSlotKey[];
  for (const k of keys) {
    if (k === editingSlot) continue;
    const r = customRaces[k];
    if (r.created && r.month === month && r.week === week) {
      return r;
    }
  }
  return null;
}

/**
 * 代替GI開催オファー引き受け資格チェック
 */
export function checkAltGiEligibility(state: GameState): {
  eligible: boolean;
  reasons: string[];
} {
  const reasons: string[] = [];
  if (state.accreditation.total < 850) {
    reasons.push(`認定スコア 850pt以上（現在 ${state.accreditation.total}pt）`);
  }
  if (state.turf.wear > 45) {
    reasons.push(`芝傷み度 45%以下の良好馬場（現在 ${state.turf.wear}%）`);
  }
  if ((state.facilityLevels.main_stand ?? 1) < 2) {
    reasons.push(`メインスタンド Lv.2以上（現在 Lv.${state.facilityLevels.main_stand ?? 1}）`);
  }
  return {
    eligible: reasons.length === 0,
    reasons,
  };
}

/**
 * 空き週(+8%) / GII前哨戦(+24%) を自動で選ぶ「おすすめ配置」探索
 */
export function findRecommendedScheduleSlot(
  customRaces: Record<GradedSlotKey, CustomGradedRace>,
  slotKey: GradedSlotKey,
  race: CustomGradedRace,
): { month: number; week: 1 | 2 | 3 | 4; reason: string } | null {
  // 1. GII はまず春・秋主要GIの3〜4週前「トライアル成立」枠を最優先探索
  if (race.grade === 'G2') {
    for (let m = 1; m <= 12; m++) {
      for (const w of [1, 2, 3, 4] as const) {
        if (findScheduleConflict(customRaces, slotKey, m, w)) continue;
        const ev = evaluateG2TrialSynergy({
          grade: 'G2',
          surface: race.surface,
          distance: race.distance,
          month: m,
          week: w,
        });
        if (ev.isTrial) {
          return {
            month: m,
            week: w,
            reason: `★GI前哨戦（${ev.targetGiName}の${ev.weeksBefore}週前・売上+24%）`,
          };
        }
      }
    }
  }

  // 2. 空き週（◎ローカル好機・売上+8%）を繁忙期・好季節順に探索
  const preferredMonths =
    race.grade === 'G3'
      ? [7, 8, 4, 3, 9, 1, 2, 6, 5, 10, 11, 12]
      : race.grade === 'INTL_G1'
        ? [11, 12, 10, 5, 6, 8, 9, 4, 3, 7, 2, 1]
        : [12, 11, 5, 10, 8, 4, 6, 9, 7, 3, 2, 1];

  for (const m of preferredMonths) {
    const cal = EXISTING_CALENDAR.find((c) => c.month === m);
    if (!cal) continue;
    if (!findScheduleConflict(customRaces, slotKey, m, cal.recommendedWeek)) {
      return {
        month: m,
        week: cal.recommendedWeek,
        reason: `◎全国カレンダー空き週（${m}月第${cal.recommendedWeek}週・売上+8%）`,
      };
    }
  }
  return null;
}
