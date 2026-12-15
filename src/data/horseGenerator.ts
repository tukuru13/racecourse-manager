import type { ActiveMeetingProgram } from '../engine/economyEngine';
import type {
  ActiveRosterHorse,
  HorseClass,
  HorseData,
  PastRunRecord,
  RunningStyle,
  SurfaceType,
  TrackGoing,
} from '../types/game';

/**
 * 120語以上の前半語・オリジナル冠名（JRAカタカナ規約準拠）
 */
export const HORSE_NAME_PREFIXES: readonly string[] = [
  'サクラ', 'ミドリ', 'アカツキ', 'コガネ', 'ハヤテ', 'タイヨウ', 'ギンガ', 'ヒカリ', 'ホシゾラ', 'ツバサ',
  'カゼノ', 'アオゾラ', 'スズカゼ', 'ユウヤケ', 'シラユキ', 'アサヒ', 'ヤマト', 'アズマ', 'ミヤコ', 'ナニワ',
  'キタノ', 'ミナミ', 'ニシノ', 'ヒガシ', 'トキワ', 'チトセ', 'コトブキ', 'イナズマ', 'カミナリ', 'フブキ',
  'アラシ', 'シデン', 'コハク', 'ヒスイ', 'サンゴ', 'ルリ', 'アヤメ', 'ツバキ', 'モミジ', 'カエデ',
  'イチョウ', 'キキョウ', 'スミレ', 'フジノ', 'タチバナ', 'クシナダ', 'ヤクモ', 'イヅモ', 'アマテラス', 'スサノオ',
  'ヴァル', 'グラン', 'ノーブル', 'ロイヤル', 'ゴールド', 'シルバー', 'クリスタル', 'エメラルド', 'サファイア', 'ルビー',
  'ダイヤモンド', 'プラチナ', 'ステラ', 'ルナ', 'ソーラー', 'アストラ', 'コメット', 'メテオ', 'オーロラ', 'ゼファー',
  'テンペスト', 'フェニックス', 'ペガサス', 'グリフォン', 'ドラゴン', 'レジェンド', 'エンペラー', 'キング', 'クイーン', 'プリンス',
  'ナイト', 'ブレイブ', 'シャイン', 'ブライト', 'ミラージュ', 'ファントム', 'クロノ', 'アルカ', 'ヴェル', 'ルミエ',
  'ソレイユ', 'シエル', 'エトワール', 'シャン', 'ベル', 'モンテ', 'ヴィクト', 'グロリア', 'フォルト', 'リベル',
  'サンダー', 'ライト', 'ストーム', 'ブレイズ', 'フレイム', 'フロスト', 'ブリザード', 'サイクロン', 'タイタン', 'アポロ',
  'アルテミス', 'ポセイドン', 'ヘルメス', 'アテナ', 'オリオン', 'シリウス', 'ベガ', 'アルタイル', 'リゲル', 'スピカ',
  'レグルス', 'アンタレス', 'カノープス', 'プロキオン', 'カペラ', 'ポルックス',
];

/**
 * 100語以上の後半語（126 × 104 = 13,104通り以上。9文字上限フィルタ適用）
 */
export const HORSE_NAME_SUFFIXES: readonly string[] = [
  'オー', 'キング', 'クイーン', 'エース', 'スター', 'ホープ', 'ドリーム', 'ウィング', 'アロー', 'ソード',
  'ランス', 'シールド', 'クラウン', 'ティアラ', 'ダイヤ', 'パール', 'ノヴァ', 'フレア', 'スパーク', 'フラッシュ',
  'ダッシュ', 'スプリント', 'ターボ', 'ジェット', 'ロケット', 'ソニック', 'マッハ', 'ボルト', 'ウェーブ', 'ストリーム',
  'ブリーズ', 'ゲイル', 'タイフーン', 'ハリケーン', 'トルネード', 'ブリッツ', 'インパクト', 'チャージ', 'ドライブ', 'ライナー',
  'ランナー', 'チェイサー', 'ハンター', 'ファイター', 'ウォリアー', 'セイバー', 'ブレイカー', 'スレイヤー', 'ガーディアン', 'ディフェンダー',
  'ロード', 'バロン', 'デューク', 'カイザー', 'ツァーリ', 'モナーク', 'レックス', 'プライド', 'グローリー', 'ビクトリー',
  'トライアンフ', 'フェイム', 'ミラクル', 'マジック', 'ワンダー', 'ファンタジー', 'メロディ', 'シンフォニー', 'ラプソディ', 'ソナタ',
  'ワルツ', 'タンゴ', 'リズム', 'ビート', 'ハーモニー', 'コーラス', 'アンセム', 'バラード', 'ロマンス', 'ポエム',
  'ムソウ', 'ヒリュウ', 'コウリュウ', 'ハヤブサ', 'ワシ', 'タカ', 'ツバメ', 'ツル', 'カモメ', 'ライオン',
  'タイガー', 'ウルフ', 'ファルコン', 'イーグル', 'ホーク', 'パンサー', 'ジャガー', 'レパード', 'チーター', 'ペガサス',
  'カゼ', 'ホシ', 'ヒカリ', 'ツキ',
];

export const TOTAL_NAME_COMBINATIONS = HORSE_NAME_PREFIXES.length * HORSE_NAME_SUFFIXES.length;

const JOCKEYS = [
  '蒼井 ハヤト', '水野 レイ', '橘 ケンジ', '藤原 ソラ', '黒田 シン', '白石 ユウ', '赤坂 レン', '桜井 ミナ',
  '武田 リク', '森川 アオイ', '石川 カイト', '原田 コウタ', '長谷川 ナオ', '村上 タクミ', '岡田 ヒロ', '小川 サトシ',
  '松井 ユウト', '竹内 マサト', '清水 ショウ', '斉藤 アキラ',
];

const STABLES = [
  '神崎厩舎', '高田厩舎', '大沢厩舎', '森本厩舎', '西村厩舎', '柴田厩舎',
  '美浦・東雲厩舎', '美浦・北条厩舎', '栗東・桂厩舎', '栗東・伏見厩舎', '栗東・嵐山厩舎', '美浦・筑波厩舎',
];

const COAT_COLORS = [
  '#7c3f1d', '#4a2815', '#9b4b22', '#332924', '#a65d20', '#aeb6bf', '#632914', '#eceae4', '#5c3317', '#262322',
];

const RUNNING_STYLES: RunningStyle[] = ['逃げ', '先行', '差し', '追込'];
const DIST_POOL = [1200, 1400, 1600, 1800, 2000, 2200, 2400];

/**
 * 固定スター馬・重賞常連プール（24頭：複数シーズン活躍し因縁の対決・殿堂入りを生む）
 */
export const STAR_DOMESTIC_HORSES: HorseData[] = [
  { id: 1, waku: 1, name: 'サクラテンペスト', sexAge: '牡4', style: '逃げ', bestDistance: 1600, speed: 88, stamina: 78, power: 84, turfApt: 89, dirtApt: 72, jockey: '蒼井 ハヤト', stable: '神崎厩舎', coatColor: '#7c3f1d' },
  { id: 2, waku: 2, name: 'ミドリノカゼ', sexAge: '牝4', style: '先行', bestDistance: 2000, speed: 86, stamina: 88, power: 85, turfApt: 88, dirtApt: 76, jockey: '水野 レイ', stable: '高田厩舎', coatColor: '#4a2815' },
  { id: 3, waku: 3, name: 'アカツキノホシ', sexAge: '牡5', style: '差し', bestDistance: 2400, speed: 87, stamina: 93, power: 86, turfApt: 90, dirtApt: 82, jockey: '橘 ケンジ', stable: '大沢厩舎', coatColor: '#9b4b22' },
  { id: 4, waku: 4, name: 'サンドストーム', sexAge: '牡4', style: '先行', bestDistance: 1800, speed: 84, stamina: 85, power: 92, turfApt: 74, dirtApt: 92, jockey: '藤原 ソラ', stable: '森本厩舎', coatColor: '#332924' },
  { id: 5, waku: 5, name: 'コガネムソウ', sexAge: '牡5', style: '先行', bestDistance: 2200, speed: 85, stamina: 90, power: 89, turfApt: 87, dirtApt: 83, jockey: '黒田 シン', stable: '神崎厩舎', coatColor: '#a65d20' },
  { id: 6, waku: 6, name: 'エメラルドノヴァ', sexAge: '牝3', style: '差し', bestDistance: 1400, speed: 90, stamina: 76, power: 80, turfApt: 88, dirtApt: 72, jockey: '白石 ユウ', stable: '西村厩舎', coatColor: '#aeb6bf' },
  { id: 7, waku: 7, name: 'タイヨウブレイズ', sexAge: '牡6', style: '逃げ', bestDistance: 1200, speed: 91, stamina: 73, power: 88, turfApt: 84, dirtApt: 89, jockey: '赤坂 レン', stable: '柴田厩舎', coatColor: '#632914' },
  { id: 8, waku: 8, name: 'ハヤテファンタジア', sexAge: '牝4', style: '追込', bestDistance: 2400, speed: 89, stamina: 91, power: 83, turfApt: 89, dirtApt: 75, jockey: '桜井 ミナ', stable: '高田厩舎', coatColor: '#eceae4' },
  { id: 9, waku: 1, name: 'ギンガエンペラー', sexAge: '牡4', style: '差し', bestDistance: 2000, speed: 89, stamina: 89, power: 87, turfApt: 91, dirtApt: 74, jockey: '武田 リク', stable: '栗東・桂厩舎', coatColor: '#262322' },
  { id: 10, waku: 2, name: 'シラユキティアラ', sexAge: '牝3', style: '先行', bestDistance: 1600, speed: 88, stamina: 82, power: 81, turfApt: 89, dirtApt: 70, jockey: '森川 アオイ', stable: '美浦・東雲厩舎', coatColor: '#eceae4' },
  { id: 11, waku: 3, name: 'イナズマソニック', sexAge: '牡4', style: '逃げ', bestDistance: 1200, speed: 92, stamina: 72, power: 85, turfApt: 88, dirtApt: 80, jockey: '石川 カイト', stable: '栗東・伏見厩舎', coatColor: '#7c3f1d' },
  { id: 12, waku: 4, name: 'ヤマトクラウン', sexAge: '牡5', style: '先行', bestDistance: 2400, speed: 86, stamina: 94, power: 88, turfApt: 90, dirtApt: 78, jockey: '原田 コウタ', stable: '美浦・北条厩舎', coatColor: '#5c3317' },
  { id: 13, waku: 5, name: 'クロノレジェンド', sexAge: '牡4', style: '追込', bestDistance: 2000, speed: 90, stamina: 87, power: 85, turfApt: 90, dirtApt: 75, jockey: '長谷川 ナオ', stable: '栗東・嵐山厩舎', coatColor: '#332924' },
  { id: 14, waku: 6, name: 'アズマタイタン', sexAge: '牡5', style: '先行', bestDistance: 1800, speed: 84, stamina: 86, power: 93, turfApt: 72, dirtApt: 93, jockey: '村上 タクミ', stable: '美浦・筑波厩舎', coatColor: '#632914' },
  { id: 15, waku: 7, name: 'ルミエソレイユ', sexAge: '牝4', style: '差し', bestDistance: 1800, speed: 88, stamina: 84, power: 82, turfApt: 88, dirtApt: 73, jockey: '岡田 ヒロ', stable: '高田厩舎', coatColor: '#9b4b22' },
  { id: 16, waku: 8, name: 'シデンカイザー', sexAge: '牡4', style: '先行', bestDistance: 2200, speed: 87, stamina: 90, power: 88, turfApt: 89, dirtApt: 81, jockey: '小川 サトシ', stable: '大沢厩舎', coatColor: '#4a2815' },
  { id: 17, waku: 1, name: 'ホシゾラワルツ', sexAge: '牝3', style: '追込', bestDistance: 1600, speed: 89, stamina: 80, power: 79, turfApt: 87, dirtApt: 71, jockey: '松井 ユウト', stable: '西村厩舎', coatColor: '#aeb6bf' },
  { id: 18, waku: 2, name: 'カミナリボルト', sexAge: '牡4', style: '逃げ', bestDistance: 1400, speed: 91, stamina: 75, power: 89, turfApt: 77, dirtApt: 91, jockey: '竹内 マサト', stable: '森本厩舎', coatColor: '#a65d20' },
  { id: 19, waku: 3, name: 'ステラシンフォニー', sexAge: '牝5', style: '差し', bestDistance: 2400, speed: 87, stamina: 92, power: 84, turfApt: 89, dirtApt: 74, jockey: '清水 ショウ', stable: '栗東・桂厩舎', coatColor: '#7c3f1d' },
  { id: 20, waku: 4, name: 'ブレイブモナーク', sexAge: '牡5', style: '先行', bestDistance: 2000, speed: 86, stamina: 88, power: 91, turfApt: 84, dirtApt: 90, jockey: '斉藤 アキラ', stable: '柴田厩舎', coatColor: '#262322' },
  { id: 21, waku: 5, name: 'アストラペガサス', sexAge: '牡3', style: '差し', bestDistance: 1600, speed: 90, stamina: 81, power: 84, turfApt: 88, dirtApt: 76, jockey: '蒼井 ハヤト', stable: '神崎厩舎', coatColor: '#eceae4' },
  { id: 22, waku: 6, name: 'モミジノマイ', sexAge: '牝4', style: '先行', bestDistance: 1400, speed: 89, stamina: 79, power: 82, turfApt: 88, dirtApt: 74, jockey: '水野 レイ', stable: '栗東・嵐山厩舎', coatColor: '#9b4b22' },
  { id: 23, waku: 7, name: 'オリオンブレイカー', sexAge: '牡4', style: '追込', bestDistance: 2200, speed: 88, stamina: 90, power: 87, turfApt: 88, dirtApt: 80, jockey: '橘 ケンジ', stable: '美浦・東雲厩舎', coatColor: '#332924' },
  { id: 24, waku: 8, name: 'コハクヒリュウ', sexAge: '牡6', style: '先行', bestDistance: 2000, speed: 85, stamina: 87, power: 92, turfApt: 76, dirtApt: 92, jockey: '藤原 ソラ', stable: '美浦・筑波厩舎', coatColor: '#a65d20' },
];

/**
 * 海外遠征スター馬プール（6頭：国際GI開催時に来日）
 */
export const STAR_FOREIGN_HORSES: HorseData[] = [
  { id: 101, waku: 1, name: '[FR] ルミエールドール', sexAge: '牡4', style: '差し', bestDistance: 2400, speed: 92, stamina: 94, power: 89, turfApt: 93, dirtApt: 74, jockey: 'L.モロー', stable: '仏国遠征', coatColor: '#6b3a1e', isForeign: true },
  { id: 102, waku: 2, name: '[GB] ロイヤルクラウン', sexAge: '牡5', style: '先行', bestDistance: 2000, speed: 91, stamina: 91, power: 90, turfApt: 92, dirtApt: 76, jockey: 'H.スミス', stable: '英国遠征', coatColor: '#262322', isForeign: true },
  { id: 103, waku: 3, name: '[US] サンダーボルト', sexAge: '牡4', style: '逃げ', bestDistance: 1600, speed: 93, stamina: 86, power: 94, turfApt: 85, dirtApt: 95, jockey: 'J.ロペス', stable: '米国遠征', coatColor: '#8e451e', isForeign: true },
  { id: 104, waku: 4, name: '[IE] ケルトエンペラー', sexAge: '牡4', style: '先行', bestDistance: 2400, speed: 91, stamina: 93, power: 88, turfApt: 93, dirtApt: 75, jockey: 'R.オブライエン', stable: '愛国遠征', coatColor: '#4a2815', isForeign: true },
  { id: 105, waku: 5, name: '[HK] ドラゴンフラッシュ', sexAge: '牡5', style: '差し', bestDistance: 1400, speed: 94, stamina: 82, power: 88, turfApt: 92, dirtApt: 78, jockey: 'Z.チャン', stable: '香港遠征', coatColor: '#5c3317', isForeign: true },
  { id: 106, waku: 6, name: '[AU] サザンスター', sexAge: '牝4', style: '逃げ', bestDistance: 1200, speed: 94, stamina: 80, power: 89, turfApt: 91, dirtApt: 80, jockey: 'C.ウィリアムズ', stable: '豪州遠征', coatColor: '#9b4b22', isForeign: true },
];

// 現役世代内で同一馬名が連続重複しないよう直近履歴を管理
const recentGeneratedNames = new Set<string>();
let nextGeneratedHorseId = 1000;

function pickRandom<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * JRA規約（2〜9文字カタカナ）準拠のユニーク馬名を生成
 */
export function generateUniqueHorseName(excludeNames: Set<string>): string {
  if (recentGeneratedNames.size > 400) {
    recentGeneratedNames.clear();
  }
  for (let attempt = 0; attempt < 60; attempt++) {
    const prefix = pickRandom(HORSE_NAME_PREFIXES);
    const suffix = pickRandom(HORSE_NAME_SUFFIXES);
    if (prefix === suffix) continue;
    const candidate = `${prefix}${suffix}`;
    if (candidate.length < 2 || candidate.length > 9) continue;
    if (excludeNames.has(candidate) || recentGeneratedNames.has(candidate)) continue;
    recentGeneratedNames.add(candidate);
    return candidate;
  }
  const fallback = `${pickRandom(HORSE_NAME_PREFIXES).slice(0, 4)}${pickRandom(HORSE_NAME_SUFFIXES).slice(0, 4)}`;
  return fallback.slice(0, 9);
}

function createGeneratedHorse(
  program: ActiveMeetingProgram,
  excludeNames: Set<string>,
  tierBonus: number,
): HorseData {
  const name = generateUniqueHorseName(excludeNames);
  excludeNames.add(name);

  const sex = Math.random() < 0.42 ? '牝' : '牡';
  const age = 3 + Math.floor(Math.random() * 4); // 3〜6歳
  const style = pickRandom(RUNNING_STYLES);

  // 開催距離に近い適性馬がやや出走しやすいようにしつつ多様性を確保
  const bestDistance =
    Math.random() < 0.55
      ? program.distance
      : pickRandom(DIST_POOL);

  const randStat = (base: number) => Math.round(Math.min(92, Math.max(68, base + (Math.random() - 0.5) * 14)));
  const isDirt = program.surface === 'dirt';

  return {
    id: nextGeneratedHorseId++,
    waku: 1,
    name,
    sexAge: `${sex}${age}`,
    style,
    bestDistance,
    speed: randStat(78 + tierBonus),
    stamina: randStat(77 + tierBonus),
    power: randStat(77 + tierBonus),
    turfApt: randStat((isDirt ? 72 : 80) + tierBonus),
    dirtApt: randStat((isDirt ? 81 : 71) + tierBonus),
    jockey: pickRandom(JOCKEYS),
    stable: pickRandom(STABLES),
    coatColor: pickRandom(COAT_COLORS),
  };
}

function scoreStarFit(horse: HorseData, program: ActiveMeetingProgram): number {
  const surfaceApt = program.surface === 'dirt' ? horse.dirtApt : horse.turfApt;
  const distGap = Math.abs(horse.bestDistance - program.distance);
  return surfaceApt - distGap * 0.015 + Math.random() * 12;
}

/**
 * 二層構造（固定スター馬＋13,000通り自動生成馬）で8頭の出走メンバーを編成
 */
export function buildRaceFieldHorses(
  program: ActiveMeetingProgram,
  isIntlAllowed: boolean,
  avoidStarRaid = false,
): HorseData[] {
  const excludeNames = new Set<string>();
  const picked: HorseData[] = [];

  const starDomesticRanked = [...STAR_DOMESTIC_HORSES]
    .sort((a, b) => scoreStarFit(b, program) - scoreStarFit(a, program));
  const starForeignRanked = [...STAR_FOREIGN_HORSES]
    .sort((a, b) => scoreStarFit(b, program) - scoreStarFit(a, program));

  let foreignCount = 0;
  let domesticStarCount = 2;
  let generatedTierBonus = 0;

  if (avoidStarRaid) {
    // 芝傷み85%以上放置時は有力スター馬・海外馬が脚元を嫌って遠征回避！
    foreignCount = 0;
    domesticStarCount = program.isGraded ? 1 : 0;
    generatedTierBonus = 0;
  } else if (program.grade === 'INTL_G1' && isIntlAllowed) {
    foreignCount = 3;
    domesticStarCount = 4;
    generatedTierBonus = 7;
  } else if (program.grade === 'G1' || program.isAltGi) {
    domesticStarCount = 6;
    generatedTierBonus = 6;
  } else if (program.grade === 'G2') {
    domesticStarCount = 5;
    generatedTierBonus = 4;
  } else if (program.grade === 'G3') {
    domesticStarCount = 4;
    generatedTierBonus = 2;
  } else {
    // 通常戦（条件/OP）：1〜2頭のスター馬＋6〜7頭の一般自動生成馬で毎回新鮮な顔ぶれ
    domesticStarCount = Math.random() < 0.5 ? 1 : 2;
    generatedTierBonus = 0;
  }

  for (let i = 0; i < foreignCount && i < starForeignRanked.length; i++) {
    const h = starForeignRanked[i];
    picked.push({ ...h });
    excludeNames.add(h.name);
  }

  // スター馬は上位候補から少しシャッフルして毎回固定化を防ぐ
  const starPoolSlice = starDomesticRanked.slice(0, Math.min(starDomesticRanked.length, domesticStarCount + 5));
  for (let i = starPoolSlice.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [starPoolSlice[i], starPoolSlice[j]] = [starPoolSlice[j], starPoolSlice[i]];
  }
  for (let i = 0; i < domesticStarCount && i < starPoolSlice.length; i++) {
    const h = starPoolSlice[i];
    picked.push({ ...h });
    excludeNames.add(h.name);
  }

  while (picked.length < 8) {
    picked.push(createGeneratedHorse(program, excludeNames, generatedTierBonus));
  }

  // 枠順シャッフル
  for (let i = picked.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [picked[i], picked[j]] = [picked[j], picked[i]];
  }

  return picked.slice(0, 8).map((h, idx) => ({
    ...h,
    waku: (idx + 1) as 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8,
  }));
}

// ============================================================
// 常時150頭規模の現役競走馬プール（世代交代・休養間隔・整合性100%馬柱）
// ============================================================

export function getGlobalWeek(year: number, month: number, week: number): number {
  return (year - 1) * 48 + (month - 1) * 4 + week;
}

// 月別の実在JRA開催場テーブル（季節矛盾を完全排除：1月札幌等は絶対に生成しない）
function getVenuesForMonth(month: number): string[] {
  if (month <= 2) return ['東京', '中山', '京都', '中京', '小倉'];
  if (month <= 5) return ['中山', '阪神', '東京', '京都', '新潟', '福島'];
  if (month <= 8) return ['東京', '阪神', '函館', '札幌', '福島', '新潟', '小倉', '中京'];
  return ['中山', '阪神', '東京', '京都', '中京', '新潟', '福島'];
}

const SEASONAL_GRADED_BY_MONTH: Record<number, { name: string; gradeLabel: 'GIII' | 'GII' | 'GI' }[]> = {
  1: [{ name: '日経新春杯', gradeLabel: 'GII' }, { name: 'AJCC', gradeLabel: 'GII' }, { name: '中山金杯', gradeLabel: 'GIII' }, { name: '京都金杯', gradeLabel: 'GIII' }],
  2: [{ name: '京都記念', gradeLabel: 'GII' }, { name: '中山記念', gradeLabel: 'GII' }, { name: '共同通信杯', gradeLabel: 'GIII' }, { name: '東京新聞杯', gradeLabel: 'GIII' }],
  3: [{ name: '弥生賞', gradeLabel: 'GII' }, { name: '阪神大賞典', gradeLabel: 'GII' }, { name: '日経賞', gradeLabel: 'GII' }, { name: '毎日杯', gradeLabel: 'GIII' }],
  4: [{ name: 'マイラーズC', gradeLabel: 'GII' }, { name: '青葉賞', gradeLabel: 'GII' }, { name: 'ダービー卿CT', gradeLabel: 'GIII' }, { name: '福島牝馬S', gradeLabel: 'GIII' }],
  5: [{ name: '京王杯SC', gradeLabel: 'GII' }, { name: '目黒記念', gradeLabel: 'GII' }, { name: '新潟大賞典', gradeLabel: 'GIII' }, { name: '平安S', gradeLabel: 'GIII' }],
  6: [{ name: '鳴尾記念', gradeLabel: 'GIII' }, { name: 'エプソムC', gradeLabel: 'GIII' }, { name: '函館スプリントS', gradeLabel: 'GIII' }, { name: 'ユニコーンS', gradeLabel: 'GIII' }],
  7: [{ name: '七夕賞', gradeLabel: 'GIII' }, { name: '函館記念', gradeLabel: 'GIII' }, { name: '中京記念', gradeLabel: 'GIII' }, { name: 'アイビスSD', gradeLabel: 'GIII' }],
  8: [{ name: '札幌記念', gradeLabel: 'GII' }, { name: '関屋記念', gradeLabel: 'GIII' }, { name: '小倉記念', gradeLabel: 'GIII' }, { name: 'キーンランドC', gradeLabel: 'GIII' }],
  9: [{ name: 'オールカマー', gradeLabel: 'GII' }, { name: '神戸新聞杯', gradeLabel: 'GII' }, { name: 'セントライト記念', gradeLabel: 'GII' }, { name: '京成杯AH', gradeLabel: 'GIII' }],
  10: [{ name: '毎日王冠', gradeLabel: 'GII' }, { name: '京都大賞典', gradeLabel: 'GII' }, { name: '富士S', gradeLabel: 'GII' }, { name: 'スワンS', gradeLabel: 'GII' }],
  11: [{ name: 'アルゼンチン共和国杯', gradeLabel: 'GII' }, { name: '京阪杯', gradeLabel: 'GIII' }, { name: '福島記念', gradeLabel: 'GIII' }, { name: '武蔵野S', gradeLabel: 'GIII' }],
  12: [{ name: 'ステイヤーズS', gradeLabel: 'GII' }, { name: '阪神C', gradeLabel: 'GII' }, { name: 'チャレンジC', gradeLabel: 'GIII' }, { name: '中日新聞杯', gradeLabel: 'GIII' }],
};

const GOING_POOL: TrackGoing[] = ['良', '良', '良', '稍重', '重'];
const DIST_BUCKETS = [1200, 1400, 1600, 1800, 2000, 2200, 2400];

function estimateRealisticTimeSec(surface: SurfaceType, distance: number, going: TrackGoing, finishPos: number): number {
  const basePer200 = surface === 'dirt' ? 12.25 : 11.75;
  const goingAdd = going === '良' ? 0 : going === '稍重' ? 0.6 : going === '重' ? 1.4 : 2.2;
  const posAdd = (finishPos - 1) * 0.14;
  const jitter = (Math.random() - 0.5) * 0.8;
  return Number(((distance / 200) * basePer200 + 2.4 + goingAdd + posAdd + jitter).toFixed(1));
}

function createSeededPastRuns(
  horse: Pick<HorseData, 'bestDistance' | 'turfApt' | 'dirtApt' | 'jockey' | 'speed'>,
  year: number,
  month: number,
  week: number,
  horseClass: HorseClass,
  age: number,
  count = 3,
): PastRunRecord[] {
  const runs: PastRunRecord[] = [];
  let curGWeek = Math.max(1, getGlobalWeek(year, month, week) - (3 + Math.floor(Math.random() * 4)));
  const prefSurface: SurfaceType = horse.dirtApt > horse.turfApt + 2 ? 'dirt' : 'turf';

  for (let i = 0; i < count; i++) {
    const rYear = Math.max(1, Math.floor((curGWeek - 1) / 48) + 1);
    const rem = ((curGWeek - 1) % 48 + 48) % 48;
    const rMonth = Math.floor(rem / 4) + 1;
    const rWeek = (rem % 4) + 1;
    const venue = pickRandom(getVenuesForMonth(rMonth));

    let raceName: string;
    let gradeLabel: string;
    const isUpper = horseClass === 'G1' || horseClass === 'G2' || horseClass === 'G3';

    if (age === 2) {
      if (i === count - 1) {
        raceName = `${venue}2歳新馬`;
        gradeLabel = '新馬';
      } else if (isUpper) {
        raceName = `${venue}2歳S`;
        gradeLabel = 'OP';
      } else {
        raceName = `${venue}2歳1勝クラス`;
        gradeLabel = '条件';
      }
    } else if (isUpper) {
      const pool = SEASONAL_GRADED_BY_MONTH[rMonth] ?? SEASONAL_GRADED_BY_MONTH[4];
      const chosen = pickRandom(pool);
      raceName = chosen.name;
      gradeLabel = chosen.gradeLabel;
    } else if (horseClass === 'OP') {
      const opType = pickRandom([`${venue}S`, `${venue}リステッド`, `${venue}オープン`]);
      raceName = opType;
      gradeLabel = 'OP';
    } else {
      raceName = pickRandom([`${venue}2勝クラス`, `${venue}3勝クラス`, `${venue}特別`]);
      gradeLabel = '条件';
    }

    // 馬の適性距離 ±400m 以内で整合させる
    const distance = Math.max(1200, Math.min(2400, horse.bestDistance + pickRandom([-400, -200, 0, 200, 400])));
    const going = pickRandom(GOING_POOL);
    const finishPos =
      horseClass === 'G1' || horseClass === 'G2'
        ? Math.min(8, Math.max(1, 1 + Math.floor(Math.pow(Math.random(), 1.45) * 5)))
        : horseClass === 'G3' || horseClass === 'OP'
          ? Math.min(10, Math.max(1, 1 + Math.floor(Math.pow(Math.random(), 1.2) * 7)))
          : Math.min(10, Math.max(1, 1 + Math.floor(Math.random() * 10)));
    const popularity = Math.min(10, Math.max(1, finishPos + Math.floor(Math.random() * 5) - 2));
    const timeSec = estimateRealisticTimeSec(prefSurface, distance, going, finishPos);

    runs.push({
      year: rYear,
      month: rMonth,
      week: rWeek,
      raceName,
      gradeLabel,
      surface: prefSurface,
      distance,
      going,
      finishPos,
      popularity,
      timeSec,
      jockey: horse.jockey,
      isLocal: false,
    });
    curGWeek = Math.max(1, curGWeek - (4 + Math.floor(Math.random() * 5)));
  }
  return runs;
}

function parseSexAge(sexAge: string): { sex: '牡' | '牝' | 'セ'; age: number } {
  const sex = (sexAge.startsWith('牝') ? '牝' : sexAge.startsWith('セ') ? 'セ' : '牡') as '牡' | '牝' | 'セ';
  const num = Number(sexAge.replace(/[^\d]/g, '')) || 4;
  return { sex, age: Math.max(2, Math.min(7, num)) };
}

function createRosterMember(
  excludeNames: Set<string>,
  year: number,
  month: number,
  week: number,
  ageOverride?: number,
  classOverride?: HorseClass,
): ActiveRosterHorse {
  const name = generateUniqueHorseName(excludeNames);
  excludeNames.add(name);
  const sex = pickRandom(['牡', '牝', '牡', '牝', 'セ'] as const);
  const age = ageOverride ?? pickRandom([2, 2, 3, 3, 3, 4, 4, 5, 5, 6]);
  const horseClass: HorseClass =
    classOverride ??
    (age === 2
      ? Math.random() < 0.35
        ? 'OP'
        : 'COND'
      : Math.random() < 0.12
        ? 'G2'
        : Math.random() < 0.30
          ? 'G3'
          : Math.random() < 0.58
            ? 'OP'
            : 'COND');

  const isDirt = Math.random() < 0.28;
  const bestDistance = pickRandom(DIST_BUCKETS);
  const tierBonus = horseClass === 'G1' ? 6 : horseClass === 'G2' ? 5 : horseClass === 'G3' ? 3 : horseClass === 'OP' ? 1 : 0;
  // 同クラス内の能力差を現実的に近づけ、1.1倍台の極端な1強連発を防止
  const randStat = (base: number) => Math.round(Math.min(91, Math.max(70, base + (Math.random() - 0.5) * 9)));
  const speed = randStat(78 + tierBonus);
  const stamina = randStat(78 + tierBonus);
  const power = randStat(78 + tierBonus);
  const turfApt = randStat((isDirt ? 72 : 80) + tierBonus);
  const dirtApt = randStat((isDirt ? 81 : 71) + tierBonus);
  const jockey = pickRandom(JOCKEYS);

  const member: ActiveRosterHorse = {
    id: nextGeneratedHorseId++,
    waku: 1,
    name,
    sexAge: `${sex}${age}`,
    sex,
    age,
    horseClass,
    gradedTop2Count: horseClass === 'G1' || horseClass === 'G2' ? 2 : horseClass === 'G3' ? 1 : 0,
    opWinCount: horseClass !== 'COND' ? 1 : 0,
    style: pickRandom(RUNNING_STYLES),
    bestDistance,
    speed,
    stamina,
    power,
    turfApt,
    dirtApt,
    jockey,
    stable: pickRandom(STABLES),
    coatColor: pickRandom(COAT_COLORS),
    isStar: false,
    lastRunGlobalWeek: -99,
    recentRuns: [],
  };
  member.recentRuns = createSeededPastRuns(member, year, month, week, horseClass, age, age === 2 ? 2 : 3);
  return member;
}

/**
 * 開業時の現役競走馬プール（スター馬＋2歳〜7歳の自動生成馬＝計150頭）を構築
 */
export function createInitialActiveRoster(year: number, month: number, week: number): ActiveRosterHorse[] {
  const roster: ActiveRosterHorse[] = [];
  const usedNames = new Set<string>();

  [...STAR_DOMESTIC_HORSES, ...STAR_FOREIGN_HORSES].forEach((s) => {
    usedNames.add(s.name);
    const { sex, age } = parseSexAge(s.sexAge);
    const hClass: HorseClass = s.isForeign ? 'G1' : s.turfApt >= 90 || s.dirtApt >= 90 ? 'G1' : 'G2';
    roster.push({
      ...s,
      sex,
      age,
      horseClass: hClass,
      gradedTop2Count: 2,
      opWinCount: 2,
      isStar: true,
      lastRunGlobalWeek: -99,
      recentRuns: createSeededPastRuns(s, year, month, week, hClass, age, 3),
    });
  });

  // 2歳馬を最低24頭、3歳馬を最低28頭確保して世代別重賞が必ず成立するようにする
  for (let i = 0; i < 24; i++) {
    roster.push(createRosterMember(usedNames, year, month, week, 2));
  }
  for (let i = 0; i < 28; i++) {
    roster.push(createRosterMember(usedNames, year, month, week, 3));
  }
  while (roster.length < 150) {
    roster.push(createRosterMember(usedNames, year, month, week));
  }
  return roster;
}

/**
 * 毎年4月第1週の世代交代：全馬+1歳、老齢馬引退、新2歳馬35頭を補充して常時約150頭を維持
 */
export function rotateAnnualRoster(roster: ActiveRosterHorse[], newYear: number): ActiveRosterHorse[] {
  const survived: ActiveRosterHorse[] = [];
  const usedNames = new Set<string>();

  for (const h of roster) {
    const nextAge = h.age + 1;
    const retire = h.isStar ? nextAge >= 9 : nextAge >= 8 || (nextAge === 7 && Math.random() < 0.45);
    if (retire) continue;
    usedNames.add(h.name);
    survived.push({
      ...h,
      age: nextAge,
      sexAge: `${h.sex}${nextAge}`,
    });
  }

  const freshCount = Math.max(28, 150 - survived.length);
  for (let i = 0; i < freshCount; i++) {
    survived.push(createRosterMember(usedNames, newYear, 4, 1, 2));
  }
  return survived.slice(0, 165);
}

/**
 * 現役150頭プールから世代区分（2歳/3歳/古馬）・クラス資格（GI/GIIはOP勝以上・重賞連対実績馬のみ）・休養間隔で8頭を選出
 */
export function selectRaceFieldFromRoster(
  roster: ActiveRosterHorse[],
  program: ActiveMeetingProgram,
  currentGlobalWeek: number,
  isIntlAllowed: boolean,
  avoidStarRaid = false,
): HorseData[] {
  const ageGroup = program.ageGroup ?? '3yo_plus';
  const ageMatches = (h: ActiveRosterHorse) => {
    if (ageGroup === '2yo') return h.age === 2;
    if (ageGroup === '3yo') return h.age === 3;
    return h.age >= 3;
  };

  // GI・GIIは重賞連対またはOP勝ち以上の実績を持つ上位クラス馬のみ出走許可（条件戦敗退馬を排除）
  const classMatches = (h: ActiveRosterHorse) => {
    if (program.grade === 'G1' || program.grade === 'INTL_G1' || program.grade === 'G2' || program.isAltGi) {
      return h.horseClass !== 'COND' && (h.gradedTop2Count >= 1 || h.opWinCount >= 1 || Boolean(h.isStar));
    }
    if (program.grade === 'G3') {
      return ageGroup === '2yo' ? true : h.horseClass !== 'COND' || h.opWinCount >= 1;
    }
    return true;
  };

  const agePool = roster.filter(ageMatches);
  const classPool = agePool.filter(classMatches);
  const qualifiedPool = classPool.length >= 8 ? classPool : agePool.length >= 8 ? agePool : roster;

  const rested4 = qualifiedPool.filter((h) => currentGlobalWeek - h.lastRunGlobalWeek >= 4);
  const rested3 = qualifiedPool.filter((h) => currentGlobalWeek - h.lastRunGlobalWeek >= 3);
  const basePool = rested4.length >= 16 ? rested4 : rested3.length >= 8 ? rested3 : qualifiedPool;

  const foreignPool = basePool
    .filter((h) => h.isForeign)
    .sort((a, b) => scoreStarFit(b, program) - scoreStarFit(a, program));
  const starDomesticPool = basePool
    .filter((h) => h.isStar && !h.isForeign)
    .sort((a, b) => scoreStarFit(b, program) - scoreStarFit(a, program));
  const regularPool = basePool
    .filter((h) => !h.isStar && !h.isForeign)
    .sort((a, b) => scoreStarFit(b, program) - scoreStarFit(a, program));

  let foreignCount = 0;
  let domesticStarCount = 1;

  if (avoidStarRaid) {
    foreignCount = 0;
    domesticStarCount = program.isGraded ? 1 : 0;
  } else if (program.grade === 'INTL_G1' && isIntlAllowed) {
    foreignCount = 3;
    domesticStarCount = 4;
  } else if (program.grade === 'G1' || program.isAltGi) {
    domesticStarCount = 5;
  } else if (program.grade === 'G2') {
    domesticStarCount = 4;
  } else if (program.grade === 'G3') {
    domesticStarCount = 3;
  } else {
    domesticStarCount = Math.random() < 0.45 ? 1 : 0;
  }

  const picked: ActiveRosterHorse[] = [];
  const usedIds = new Set<number>();

  const takeShuffledFrom = (list: ActiveRosterHorse[], want: number, windowExtra: number) => {
    const slice = list.filter((h) => !usedIds.has(h.id)).slice(0, Math.min(list.length, want + windowExtra));
    for (let i = slice.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [slice[i], slice[j]] = [slice[j], slice[i]];
    }
    for (let i = 0; i < want && i < slice.length; i++) {
      picked.push(slice[i]);
      usedIds.add(slice[i].id);
    }
  };

  if (foreignCount > 0) takeShuffledFrom(foreignPool, foreignCount, 3);
  if (domesticStarCount > 0) takeShuffledFrom(starDomesticPool, domesticStarCount, 8);
  takeShuffledFrom(regularPool, 8 - picked.length, 28);

  // 万が一不足したら残余プールから補完
  if (picked.length < 8) {
    const fallback = basePool.filter((h) => !usedIds.has(h.id));
    for (const h of fallback) {
      if (picked.length >= 8) break;
      picked.push(h);
      usedIds.add(h.id);
    }
  }

  // 枠順シャッフル
  for (let i = picked.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [picked[i], picked[j]] = [picked[j], picked[i]];
  }

  return picked.slice(0, 8).map((h, idx) => ({
    ...h,
    waku: (idx + 1) as 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8,
    recentRuns: h.recentRuns.slice(0, 5),
  }));
}
