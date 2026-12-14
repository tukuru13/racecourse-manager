import type {
  AdmissionPlanId,
  CoursePreset,
  DividendPolicyId,
  ExistingCalendarEvent,
  FacilityMaster,
  HorseData,
  OwnerMonumentMaster,
  TurfPolicyId,
} from '../types/game';

/**
 * Ver.1 コース設計プリセット（シングルループ芝＋内ダートのみ・外回りコース廃止）
 */
export const COURSE_PRESETS: CoursePreset[] = [
  {
    id: 'balanced_classic',
    name: 'バランス王道型',
    subtitle: '右回り・直線410m・急坂あり',
    description: '先行から差しまで脚質バランスに優れ、クラシックや大レース開催に適した標準王道設計。',
    direction: 'right',
    straightLength: 410,
    hasSteepHill: true,
    hasInnerDirt: false,
    tacticalNote: '脚質偏りが少なく実力勝負になりやすい。急坂でゴール前の底力が問われる。',
  },
  {
    id: 'speed_large',
    name: '大箱スピード型',
    subtitle: '左回り・直線525m・平坦',
    description: '日本最長級の525mロングストレートを持つ左回り大箱コース。末脚自慢の差し・追込が決まりやすい。',
    direction: 'left',
    straightLength: 525,
    hasSteepHill: false,
    hasInnerDirt: false,
    tacticalNote: '差し・追込の瞬発力勝負になりやすく、高速決着・コースレコードが出やすい。',
  },
  {
    id: 'tough_compact',
    name: '小回りタフ型',
    subtitle: '右回り・直線310m・急坂あり',
    description: '310mの短い直線とゴール前の急坂を組み合わせたトリッキーな小回りコース。波乱と粘り込みを生む。',
    direction: 'right',
    straightLength: 310,
    hasSteepHill: true,
    hasInnerDirt: false,
    tacticalNote: '逃げ・先行とパワー型が圧倒的有利。人気馬が差し届かず穴馬が激走しやすい。',
  },
];

/**
 * 設備マスター（Ver.1：外回りコース増設は廃止、固定維持費による赤字リスクを明確化）
 */
export const FACILITY_MASTERS: FacilityMaster[] = [
  {
    id: 'turf_vision',
    category: 'track',
    name: '大型ターフビジョン',
    maxLv: 3,
    baseCost: 3600,
    maintPerLv: 150,
    satisfactionPts: 28,
    roiLabel: '馬券売上 +8%/Lv',
    description: '高精細LEDボードを拡張。着順・ラップ・クッション値表示が進化し場内購買意欲を高める。',
  },
  {
    id: 'drainage_turf',
    category: 'track',
    name: '暗渠排水＆芝養生設備',
    maxLv: 3,
    baseCost: 4200,
    maintPerLv: 140,
    satisfactionPts: 24,
    roiLabel: '芝傷み進行 -15%/Lv・馬場品質UP',
    description: '雨天開催での馬場悪化と連続開催の芝摩耗を抑え、認定スコアの「馬場品質」を底上げする。',
  },
  {
    id: 'main_stand',
    category: 'stand',
    name: 'メインスタンド増築',
    maxLv: 5,
    baseCost: 7000,
    maintPerLv: 320,
    satisfactionPts: 36,
    roiLabel: '収容人数 +14,000人/Lv（維持費重）',
    description: '収容上限を大幅拡大。Lv.3でナイター照明完備。集客が伴わない早期増築は固定費赤字の原因となる。',
  },
  {
    id: 'gourmet_street',
    category: 'area',
    name: 'ご当地グルメ横丁',
    maxLv: 5,
    baseCost: 3000,
    maintPerLv: 110,
    satisfactionPts: 22,
    roiLabel: '飲食客単価UP・序盤の安定収益源',
    description: '開催地ならではの地元名物グルメ屋台街。維持費が軽く序盤の黒字基盤づくりに最適。',
  },
  {
    id: 'transit_gate',
    category: 'area',
    name: '直通駅デッキ＆シャトル網',
    maxLv: 3,
    baseCost: 6500,
    maintPerLv: 240,
    satisfactionPts: 30,
    roiLabel: '来場者 +12%/Lv・雨天客減を緩和',
    description: '鉄道アクセスを直結し、雨天開催時の来場減少ペナルティを大幅に抑える。',
  },
  {
    id: 'paddock_media',
    category: 'stand',
    name: '全天候パドック＆放送席',
    maxLv: 3,
    baseCost: 5800,
    maintPerLv: 220,
    satisfactionPts: 28,
    roiLabel: '全国ネット投票売上 +10%/Lv',
    description: 'パドック中継品質を高め、電話・インターネット投票の売上配分と放映権料を引き上げる。',
  },
  {
    id: 'intl_quarantine',
    category: 'track',
    name: '国際検疫厩舎＆調教馬場',
    maxLv: 2,
    baseCost: 18000,
    maintPerLv: 750,
    satisfactionPts: 45,
    roiLabel: '国際GI開催・海外馬招聘の必須設備',
    description: '維持費は非常に重いが、認定850pt到達後の「国際GI」開催と海外強豪馬の遠征を受け入れる。',
  },
];

/**
 * オーナー私財専用：記念碑・殿堂モニュメント（個人資産 wallet から建設）
 */
export const OWNER_MONUMENTS: OwnerMonumentMaster[] = [
  {
    id: 'founder_statue',
    name: '創設オーナー顕彰ブロンズ像',
    costWallet: 800,
    accreditationBonus: 25,
    fanBoost: 6,
    description: '正門広場に建立。競馬場の格付けスコア(+25pt)とファン熱気を恒久ブースト。',
  },
  {
    id: 'hof_colonnade',
    name: '名馬メモリアル殿堂回廊',
    costWallet: 2500,
    accreditationBonus: 45,
    fanBoost: 10,
    description: '歴代重賞勝ち馬を顕彰する石造回廊。格付け(+45pt)と重賞開催日の集客力を恒久強化。',
  },
  {
    id: 'clock_tower',
    name: '黄金時計塔パドックアーチ',
    costWallet: 6000,
    accreditationBonus: 70,
    fanBoost: 15,
    description: '名門競馬場の象徴となる伝統時計塔。格付け(+70pt)とスポンサー評価を恒久ブースト。',
  },
];

export const ACCREDITATION_MILESTONES = [
  {
    score: 0,
    tierName: '地方新設場（未認定）',
    badge: 'OP / 特別',
    unlocked: '条件戦・特別戦・オープン特別のみ開催可',
    economicEffect: 'まずは地元グルメと適正設備で黒字実績と馬場評価を積む段階',
  },
  {
    score: 150,
    tierName: 'GIII 開催認定場',
    badge: 'GIII 解放',
    unlocked: 'オリジナル GIII 創設枠（1枠目）＆ 重賞馬券購入解放',
    economicEffect: '全国ネット投票売上が増加し、オーナー私財での重賞馬券購入が解禁',
  },
  {
    score: 350,
    tierName: 'GII 開催認定場',
    badge: 'GII 解放',
    unlocked: 'オリジナル GII 創設枠（2枠目）＆ GI前哨戦（トライアル）設定解禁',
    economicEffect: '主要GIの3〜4週前に同条件GIIを編成すると有力馬登録＆売上ボーナス発生',
  },
  {
    score: 600,
    tierName: 'GI 開催認定・名門場',
    badge: 'GI 解放',
    unlocked: 'オリジナル GI 創設枠（3枠目）',
    economicEffect: '放映権料・入場者数が飛躍的に増加し、当場ゆかりの殿堂馬が誕生しやすくなる',
  },
  {
    score: 850,
    tierName: '国際 GI 認定・世界基準場',
    badge: '国際GI 解放',
    unlocked: '国際 GI 創設枠（4枠目）＆ 他場改修年の代替GI誘致',
    economicEffect: '海外強豪馬が遠征参戦し、代替GI引き受けで特大ボーナス収益を獲得可能',
  },
] as const;

export const ADMISSION_PLANS: Record<
  AdmissionPlanId,
  { id: AdmissionPlanId; label: string; priceYen: number; crowdMult: number; note: string }
> = {
  free: { id: 'free', label: 'フリーパスの日 (¥0)', priceYen: 0, crowdMult: 1.28, note: '入場無料・グルメ＆場内馬券重視' },
  normal: { id: 'normal', label: '通常入場 (¥200)', priceYen: 200, crowdMult: 1.0, note: '標準のJRA準拠入場料' },
  special: { id: 'special', label: '重賞特別指定 (¥500)', priceYen: 500, crowdMult: 0.86, note: 'GII/GI開催時の客単価アップ向け' },
};

export const TURF_POLICIES: Record<
  TurfPolicyId,
  { id: TurfPolicyId; label: string; costMan: number; wearMult: number; cushionOffset: number; note: string }
> = {
  fast: { id: 'fast', label: '高速野芝仕上げ', costMan: 150, wearMult: 1.15, cushionOffset: 0.6, note: '好タイムが出るが摩耗やや早め' },
  standard: { id: 'standard', label: '標準養生管理', costMan: 70, wearMult: 1.0, cushionOffset: 0.0, note: 'コストと馬場持ちの標準バランス' },
  tough: { id: 'tough', label: '深根タフ養生', costMan: 170, wearMult: 0.78, cushionOffset: -0.5, note: '芝傷みを抑え雨天にも強い丁寧養生' },
};

export const DIVIDEND_POLICIES: Record<
  DividendPolicyId,
  { id: DividendPolicyId; label: string; rateOfProfit: number; baseBonusMan: number; note: string }
> = {
  none: { id: 'none', label: '役員報酬ゼロ（内部留保優先）', rateOfProfit: 0, baseBonusMan: 0, note: '法人キャッシュを100%温存' },
  conservative: { id: 'conservative', label: '控えめ配当（黒字の1.5%）', rateOfProfit: 0.015, baseBonusMan: 0, note: '黒字開催時のみ少額を私財へ' },
  standard: { id: 'standard', label: '標準役員報酬（黒字の3%）', rateOfProfit: 0.03, baseBonusMan: 0, note: '経営と私財の現実的バランス（標準）' },
  aggressive: { id: 'aggressive', label: '上限配当（黒字の5%）', rateOfProfit: 0.05, baseBonusMan: 0, note: '黒字開催時の上限5%を私財へ配分' },
};

/**
 * 12ヶ月・既存主要カレンダー枠（空き週・トライアル対象・代替GI候補）
 */
export const EXISTING_CALENDAR: ExistingCalendarEvent[] = [
  {
    month: 1,
    season: '冬',
    majorRaceName: '新春金杯・重賞開幕シリーズ',
    majorSurface: 'turf',
    majorDistance: 2000,
    busyWeek: 1,
    recommendedWeek: 3,
    trialTargetName: 'フェブラリーS（2月GI）',
    trialSurface: 'dirt',
    trialDistanceRange: [1400, 1800],
    strategicNote: '第3・4週は正月開催後の空き枠。ダート重賞を置くと2月「フェブラリーS」前哨戦として人気化。',
  },
  {
    month: 2,
    season: '冬',
    majorRaceName: 'フェブラリーS（GI）',
    majorSurface: 'dirt',
    majorDistance: 1600,
    busyWeek: 3,
    recommendedWeek: 2,
    trialTargetName: '高松宮記念（3月GI）',
    trialSurface: 'turf',
    trialDistanceRange: [1200, 1400],
    strategicNote: '第3週「フェブラリーS」の裏開催を避け、第2週に芝1200〜1400mで「高松宮記念」前哨戦を狙える。',
  },
  {
    month: 3,
    season: '春',
    majorRaceName: '高松宮記念（GI）・大阪杯前哨戦',
    majorSurface: 'turf',
    majorDistance: 1200,
    busyWeek: 4,
    recommendedWeek: 2,
    trialTargetName: '大阪杯・桜花賞・皐月賞（4月GI）',
    trialSurface: 'turf',
    trialDistanceRange: [1600, 2000],
    altGiCandidate: '高松宮記念（改修代替GI）',
    strategicNote: '第2週に芝1600〜2000mのGIIを置くと「大阪杯・桜花賞・皐月賞」前哨戦ボーナス発動！',
  },
  {
    month: 4,
    season: '春',
    majorRaceName: '大阪杯・桜花賞・皐月賞（GI）',
    majorSurface: 'turf',
    majorDistance: 2000,
    busyWeek: 3,
    recommendedWeek: 1,
    trialTargetName: '天皇賞（春）・NHKマイルC・ヴィクトリアマイル・オークス・日本ダービー（5月GI）',
    trialSurface: 'turf',
    trialDistanceRange: [1600, 2400],
    strategicNote: '春クラシックGIラッシュ。第1・2週は行楽客も多く、5月「日本ダービー」「天皇賞（春）」前哨戦に最適。',
  },
  {
    month: 5,
    season: '春',
    majorRaceName: '天皇賞（春）・NHKマイルC・ヴィクトリアマイル・オークス・日本ダービー（GI）',
    majorSurface: 'turf',
    majorDistance: 2400,
    busyWeek: 4,
    recommendedWeek: 2,
    trialTargetName: '安田記念・宝塚記念（6月GI）',
    trialSurface: 'turf',
    trialDistanceRange: [1600, 2200],
    strategicNote: '第4週は「日本ダービー」裏開催のため回避推奨。第2週に「安田記念・宝塚記念」前哨戦を配置すると好調。',
  },
  {
    month: 6,
    season: '夏',
    majorRaceName: '安田記念・宝塚記念（GI）',
    majorSurface: 'turf',
    majorDistance: 2200,
    busyWeek: 4,
    recommendedWeek: 2,
    altGiCandidate: '宝塚記念（改修代替GI）',
    strategicNote: '上半期総決算「安田記念・宝塚記念」の月。梅雨の芝傷みに注意しつつ第2週開催が狙い目。',
  },
  {
    month: 7,
    season: '夏',
    majorRaceName: 'サマーシリーズ開幕（GI休止期）',
    majorSurface: 'turf',
    majorDistance: 1800,
    busyWeek: 1,
    recommendedWeek: 3,
    strategicNote: '他場GIが休止するローカル黄金期！オリジナルGIII創設枠の最大の稼ぎ時。',
  },
  {
    month: 8,
    season: '夏',
    majorRaceName: 'サマー2000・真夏の重賞戦線',
    majorSurface: 'turf',
    majorDistance: 2000,
    busyWeek: 3,
    recommendedWeek: 2,
    trialTargetName: 'スプリンターズS（9月GI）',
    trialSurface: 'turf',
    trialDistanceRange: [1200, 1400],
    strategicNote: '夏休み観光ピーク！芝1200m重賞なら「スプリンターズS」前哨戦としても注目度抜群。',
  },
  {
    month: 9,
    season: '秋',
    majorRaceName: 'スプリンターズS（GI）',
    majorSurface: 'turf',
    majorDistance: 1200,
    busyWeek: 4,
    recommendedWeek: 2,
    trialTargetName: '秋華賞・菊花賞・天皇賞（秋）（10月GI）',
    trialSurface: 'turf',
    trialDistanceRange: [1800, 2400],
    strategicNote: '第2週に芝1800〜2400mのGII配置で「秋華賞・菊花賞・天皇賞（秋）」トライアル特需が発生！',
  },
  {
    month: 10,
    season: '秋',
    majorRaceName: '秋華賞・菊花賞・天皇賞（秋）（GI）',
    majorSurface: 'turf',
    majorDistance: 2000,
    busyWeek: 4,
    recommendedWeek: 2,
    trialTargetName: 'エリザベス女王杯・マイルCS・ジャパンC（11月GI）',
    trialSurface: 'turf',
    trialDistanceRange: [1600, 2400],
    altGiCandidate: '天皇賞（秋）（改修代替GI）',
    strategicNote: '第2週のGIIは11月「エリザベス女王杯・マイルCS・ジャパンC」への王道前哨戦として高売上！',
  },
  {
    month: 11,
    season: '秋',
    majorRaceName: 'エリザベス女王杯・マイルCS・ジャパンC（GI）',
    majorSurface: 'turf',
    majorDistance: 2400,
    busyWeek: 4,
    recommendedWeek: 2,
    trialTargetName: 'チャンピオンズC・有馬記念（12月GI）',
    trialSurface: 'turf',
    trialDistanceRange: [1800, 2500],
    strategicNote: '秋の国際招待シーズン「ジャパンC」の裏開催（第4週）を避け、第2週開催が効果的。',
  },
  {
    month: 12,
    season: '冬',
    majorRaceName: 'チャンピオンズC・有馬記念（GI）',
    majorSurface: 'turf',
    majorDistance: 2500,
    busyWeek: 4,
    recommendedWeek: 2,
    strategicNote: '「チャンピオンズC」「有馬記念」で年間売上最大ピーク。第2・3週の重賞開催は特大収益が見込める。',
  },
];

export const RACE_NAME_SUFFIXES: Record<'G3' | 'G2' | 'G1' | 'INTL_G1', string[]> = {
  G3: ['ステークス', 'カップ', 'トロフィー', 'チャレンジS', 'スプリントS', 'マイルC'],
  G2: ['記念', '大賞典', 'クラシック', 'オールカマー', '金杯', 'ステイヤーズS'],
  G1: ['グランプリ', '優駿', '王座決定戦', 'カップGI', 'エンペラー賞'],
  INTL_G1: ['インターナショナルC', 'ワールドGP', '国際招待S', 'グローバル王座GI'],
};

export const DEFAULT_HORSES: HorseData[] = [
  { id: 1, waku: 1, name: 'サクラテンペスト', sexAge: '牡4', style: '逃げ', bestDistance: 1600, speed: 86, stamina: 76, power: 82, turfApt: 87, dirtApt: 70, jockey: '蒼井 ハヤト', stable: '神崎厩舎', coatColor: '#7c3f1d' },
  { id: 2, waku: 2, name: 'ミドリノカゼ', sexAge: '牝4', style: '先行', bestDistance: 2000, speed: 84, stamina: 86, power: 83, turfApt: 85, dirtApt: 76, jockey: '水野 レイ', stable: '高田厩舎', coatColor: '#4a2815' },
  { id: 3, waku: 3, name: 'アカツキノホシ', sexAge: '牡5', style: '差し', bestDistance: 2400, speed: 85, stamina: 91, power: 84, turfApt: 86, dirtApt: 82, jockey: '橘 ケンジ', stable: '大沢厩舎', coatColor: '#9b4b22' },
  { id: 4, waku: 4, name: 'サンドストーム', sexAge: '牡4', style: '先行', bestDistance: 1800, speed: 82, stamina: 83, power: 90, turfApt: 74, dirtApt: 90, jockey: '藤原 ソラ', stable: '森本厩舎', coatColor: '#332924' },
  { id: 5, waku: 5, name: 'コガネムソウ', sexAge: '牡5', style: '先行', bestDistance: 2200, speed: 83, stamina: 89, power: 87, turfApt: 83, dirtApt: 81, jockey: '黒田 シン', stable: '神崎厩舎', coatColor: '#a65d20' },
  { id: 6, waku: 6, name: 'エメラルドノヴァ', sexAge: '牝3', style: '差し', bestDistance: 1400, speed: 88, stamina: 74, power: 78, turfApt: 84, dirtApt: 72, jockey: '白石 ユウ', stable: '西村厩舎', coatColor: '#aeb6bf' },
  { id: 7, waku: 7, name: 'タイヨウブレイズ', sexAge: '牡6', style: '逃げ', bestDistance: 1200, speed: 89, stamina: 71, power: 86, turfApt: 80, dirtApt: 87, jockey: '赤坂 レン', stable: '柴田厩舎', coatColor: '#632914' },
  { id: 8, waku: 8, name: 'ハヤテファンタジア', sexAge: '牝4', style: '追込', bestDistance: 2400, speed: 87, stamina: 90, power: 81, turfApt: 85, dirtApt: 75, jockey: '桜井 ミナ', stable: '高田厩舎', coatColor: '#eceae4' },
];

export const FOREIGN_HORSES: HorseData[] = [
  { id: 101, waku: 1, name: '[FR] ルミエール・ドール', sexAge: '牡4', style: '差し', bestDistance: 2400, speed: 91, stamina: 93, power: 88, turfApt: 92, dirtApt: 74, jockey: 'L.モロー', stable: '仏国遠征', coatColor: '#6b3a1e', isForeign: true },
  { id: 102, waku: 2, name: '[GB] ロイヤルクラウン', sexAge: '牡5', style: '先行', bestDistance: 2000, speed: 90, stamina: 90, power: 89, turfApt: 90, dirtApt: 76, jockey: 'H.スミス', stable: '英国遠征', coatColor: '#262322', isForeign: true },
  { id: 103, waku: 4, name: '[US] サンダーボルト', sexAge: '牡4', style: '逃げ', bestDistance: 1600, speed: 92, stamina: 85, power: 93, turfApt: 85, dirtApt: 94, jockey: 'J.ロペス', stable: '米国遠征', coatColor: '#8e451e', isForeign: true },
];
