import { getPrefectureById } from '../data/prefectures';
import type { GameState } from '../types/game';
import { getFinancialAlertLevel } from './economyEngine';
import { formatFinishClock } from './racePhysicsEngine';
import { computeTodayTrackBias, getCushionStatusLabel } from './turfEngine';

export interface FanFiveAxisRating {
  courseDesign: number; // コース設計 (0..100)
  access: number; // アクセス (0..100)
  localGourmet: number; // ご当地グルメ (0..100)
  visionFacility: number; // ビジョン・設備 (0..100)
  raceExcitement: number; // レース熱気 (0..100)
  overall: number; // 総合 (0..100)
}

export interface FanBoardPost {
  id: string;
  no: number;
  author: string;
  tag: string;
  body: string;
  sentiment: 'positive' | 'neutral' | 'warning' | 'official';
}

export interface NpcInsiderReport {
  jockeyLeak: string;
  trainerAdvice: string;
  ownerBriefing: string;
  highlightedHorseId: number | null;
}

export function calculateFanFiveAxisRating(state: GameState): FanFiveAxisRating {
  const pref = getPrefectureById(state.prefectureId);

  // 1. コース設計: 馬場保全・内ダート・急坂・排水設備・直線個性
  const courseDesign = Math.min(
    100,
    Math.max(
      25,
      Math.round(
        50 +
          (100 - state.turf.wear) * 0.22 +
          (state.course.hasInnerDirt ? 12 : 0) +
          (state.course.hasSteepHill ? 8 : 4) +
          (state.facilityLevels.drainage_turf ?? 0) * 6,
      ),
    ),
  );

  // 2. アクセス: 直通駅デッキ・雨天耐性
  const transitLv = state.facilityLevels.transit_gate ?? 0;
  const rainHit = state.weather === 'rain' && transitLv === 0 ? -12 : 0;
  const access = Math.min(
    100,
    Math.max(20, Math.round(42 + transitLv * 18 + pref.rainPenaltyReduction * 24 + rainHit)),
  );

  // 3. ご当地グルメ: グルメ横丁Lv × 地域飲食補正
  const gourmetLv = state.facilityLevels.gourmet_street ?? 1;
  const localGourmet = Math.min(
    100,
    Math.max(30, Math.round(40 + gourmetLv * 11 + (pref.foodMult - 1) * 80)),
  );

  // 4. ビジョン・設備: ターフビジョン・メインスタンド・パドック放送席・記念碑
  const visionLv = state.facilityLevels.turf_vision ?? 1;
  const standLv = state.facilityLevels.main_stand ?? 1;
  const mediaLv = state.facilityLevels.paddock_media ?? 0;
  const monumentCount = Object.values(state.monuments).filter(Boolean).length;
  const visionFacility = Math.min(
    100,
    Math.max(25, Math.round(28 + visionLv * 12 + standLv * 7 + mediaLv * 8 + monumentCount * 6)),
  );

  // 5. レース熱気: fanHype・認定スコア・重賞実績・騎手親密度
  const wearCrash = state.turf.wear >= 85 ? -26 : state.turf.wear >= 65 ? -10 : 0;
  const raceExcitement = Math.min(
    100,
    Math.max(
      15,
      Math.round(
        state.fanHype * 0.58 +
          (state.accreditation.total / 1000) * 26 +
          state.npcs.jockey.intimacyLv * 3 +
          wearCrash,
      ),
    ),
  );

  const overall = Math.round((courseDesign + access + localGourmet + visionFacility + raceExcitement) / 5);

  return {
    courseDesign,
    access,
    localGourmet,
    visionFacility,
    raceExcitement,
    overall,
  };
}

/**
 * 騎手・調教師・大物馬主からの実益ブリーフィング＆本音リーク生成
 */
export function buildNpcInsiderReport(state: GameState): NpcInsiderReport {
  const jockeyLv = state.npcs.jockey.intimacyLv;
  const trainerLv = state.npcs.trainer.intimacyLv;
  const ownerLv = state.npcs.owner.intimacyLv;

  // 騎手：Lv2以上で絶好調馬の本音リーク、Lv3以上で展開予想も追加
  const bestFormHorse =
    [...state.currentField].sort((a, b) => b.dailyForm - a.dailyForm || a.winOdds - b.winOdds)[0] ?? null;
  const frontRunners = state.currentField.filter((e) => e.style === '逃げ').length;
  const paceHint =
    frontRunners >= 3 ? '逃げ馬が揃ってハイペース寄り（差し有利）' : frontRunners <= 1 ? '単騎逃げのスローペース濃厚（先行粘り）' : '落ち着いたミドルペース想定';

  const latest = state.history[0] ?? null;
  const isPostRace = state.meetingSettledThisWeek && latest !== null;

  let jockeyLeak = '親密度Lv.2に上げると、パドックでの絶好調馬の本音リークを教えてくれます。';
  let highlightedHorseId: number | null = null;
  if (isPostRace && latest) {
    const upsetTxt =
      latest.winnerPop === 1
        ? '1番人気が貫禄勝ちを収めましたね！'
        : latest.winnerPop >= 4
          ? `${latest.winnerPop}人気の波乱決着で場内が沸きました！`
          : '上位勢の締まった好勝負でした！';
    jockeyLeak = `【レース後レビュー】さきほどの「${latest.raceName}」は${latest.winnerName}（${formatFinishClock(latest.winTimeSec)}）が見事勝利！${upsetTxt}${state.turf.wear >= 65 ? ` 芝傷み${state.turf.wear}%で内が荒れてきたので次開催はケアが必要です。` : ''}`;
  } else if (jockeyLv >= 2 && bestFormHorse) {
    highlightedHorseId = bestFormHorse.id;
    jockeyLeak =
      jockeyLv >= 3
        ? `【本音リーク】パドックで一番気配が抜群なのは「${bestFormHorse.waku}枠 ${bestFormHorse.name}（単勝${bestFormHorse.winOdds}倍）」！さらに展開は「${paceHint}」になりそうです。`
        : `【パドック気配】「${bestFormHorse.waku}枠 ${bestFormHorse.name}」の毛艶と気合乗りが頭ひとつ抜けてますよ、オーナー！`;
  }

  // 調教師：芝傷み軽減アドバイス（開催後は直近レースの芝負荷に言及）
  const wear = state.turf.wear;
  const trainerAdvice =
    wear >= 85
      ? `【緊急馬場警告】芝傷みが${wear}%（限界域）だ！美浦・栗東の有力馬が遠征を回避し始めている。即座に${state.turf.railCourse !== 'C' ? '仮柵移動' : '全面芝張替'}を実施しろ！`
      : wear >= 65
        ? `【馬場診断】${isPostRace && latest ? `${latest.raceName}を終えて` : ''}内ラチの芝傷みが${wear}%に達した。放置すると集客・ネット売上が急落するぞ。${state.turf.railCourse !== 'C' ? '仮柵移動' : '全面芝張り替え'}を検討せよ！（Lv.${trainerLv}軽減中）`
        : isPostRace && latest
          ? `【レース後所見】${latest.raceName}（${formatFinishClock(latest.winTimeSec)}）は芝傷み${wear}%・CV${state.turf.cushionValue}の良質な馬場で走れたな。次週に向けて養生を続けよう。`
          : `【馬場診断】傷み${wear}%・クッション値${state.turf.cushionValue}の絶好の良馬場です！これなら美浦・栗東の有力馬も喜んで遠征登録してきますよ。`;

  // 大物馬主：設備割引・賞金協賛・資金繰り助言（開催後は直近収支に連動）
  const discountPct = Math.min(25, ownerLv * 5);
  const prizeCutPct = ownerLv >= 5 ? 15 : ownerLv === 4 ? 12 : ownerLv === 3 ? 10 : ownerLv === 2 ? 5 : 0;
  const alert = getFinancialAlertLevel(state.cash);
  const ownerBriefing =
    alert === 'insolvent' || alert === 'danger'
      ? `【緊急支援待機】法人キャッシュが厳しいな。いつでも無利子つなぎ融資を申し出てくれ。設備割引-${discountPct}%／重賞賞金協賛-${prizeCutPct}%も継続適用中だ。`
      : isPostRace && latest
        ? `【開催決算所見】「${latest.raceName}」は営業損益 ${latest.operatingProfit >= 0 ? '+' : ''}¥${Math.round(latest.operatingProfit).toLocaleString()}万（来場${latest.attendance.toLocaleString()}人）。${latest.operatingProfit < 0 ? '赤字要因（芝傷み・固定費・天候）を精査して次開催で巻き返したまえ。' : '堅実な黒字だ。設備維持費の膨張には常に目を光らせておけよ。'}`
        : `【パトロン優待稼働中】設備建設費 -${discountPct}%割引・重賞賞金負担 -${prizeCutPct}%協賛を適用中だ。固定維持費と集客のバランスを見極めて着実に規模を広げたまえ。`;

  return {
    jockeyLeak,
    trainerAdvice,
    ownerBriefing,
    highlightedHorseId,
  };
}

/**
 * 経営状態・馬場・直近の激戦に反応する競馬ファン掲示板スレッド生成
 */
export function generateFanBoardPosts(
  state: GameState,
  ownerAnnouncements: { id: string; text: string }[],
): FanBoardPost[] {
  const pref = getPrefectureById(state.prefectureId);
  const rating = calculateFanFiveAxisRating(state);
  const latest = state.history[0] ?? null;
  const alert = getFinancialAlertLevel(state.cash);
  const posts: FanBoardPost[] = [];
  let no = 1;

  // オーナー公式投稿を最上部に反映
  ownerAnnouncements.slice(0, 3).forEach((ann) => {
    posts.push({
      id: ann.id,
      no: no++,
      author: `【公式】${state.trackName} 広報室`,
      tag: 'OWNER公式',
      body: ann.text,
      sentiment: 'official',
    });
  });

  // 直近レースへの反応
  if (latest) {
    if (latest.isRecord) {
      posts.push({
        id: 'post_rec',
        no: no++,
        author: '現地観戦勢＠指定席',
        tag: 'レコード衝撃',
        body: `さっきの${latest.raceName}、${latest.winnerName}の勝ち時計えぐすぎだろ！！コースレコード更新に立ち会えて現地来てよかったわ！`,
        sentiment: 'positive',
      });
    }
    if (latest.winnerOdds >= 12) {
      posts.push({
        id: 'post_upset',
        no: no++,
        author: '穴党おじさん',
        tag: '大波乱',
        body: `${latest.raceName}で${latest.winnerPop}人気の${latest.winnerName}（単勝${latest.winnerOdds}倍）が突っ込んできたｗｗ ${state.course.straightLength}m直線は展開ハマると夢あるな！`,
        sentiment: 'positive',
      });
    } else {
      posts.push({
        id: 'post_race',
        no: no++,
        author: 'ターフビジョン見守り隊',
        tag: 'レース感想',
        body: `${latest.raceName}は${latest.winnerName}が堂々の勝利！${state.course.direction === 'right' ? '右回り' : '左回り'}・直線${state.course.straightLength}m${state.course.hasSteepHill ? 'の急坂' : ''}の攻防、現地だと迫力違うわ。`,
        sentiment: 'positive',
      });
    }
  } else {
    posts.push({
      id: 'post_open',
      no: no++,
      author: `${pref.name}の地元民`,
      tag: '開業祝賀',
      body: `ついに${pref.name}に日本の「第11の競馬場」が誕生した！！${state.trackName}、これから重賞やGIが開かれる名門に育ってほしい！`,
      sentiment: 'positive',
    });
  }

  // 重賞の連覇・因縁再戦ドラマ自動反応スレ
  const prevChamps = Object.values(state.raceChampions ?? {});
  const fieldNameSet = new Set(state.currentField.map((f) => f.name));
  const activeRivalry = prevChamps.find((c) => fieldNameSet.has(c.winnerName));
  if (activeRivalry) {
    const isRematch = fieldNameSet.has(activeRivalry.secondName);
    posts.push({
      id: 'post_rivalry_drama',
      no: no++,
      author: '重賞ウォッチャー',
      tag: isRematch ? '因縁の再戦' : '連覇挑戦',
      body: isRematch
        ? `【胸熱】${activeRivalry.raceName}の覇者${activeRivalry.winnerName}と2着${activeRivalry.secondName}がまた激突！！歴史に残るライバル対決になるぞ！`
        : `昨年の${activeRivalry.raceName}を制した${activeRivalry.winnerName}が連覇に挑む展開きたー！！絶対現地で見届ける！`,
      sentiment: 'positive',
    });
  }

  // 本日のトラックバイアス連動コメント（玄人ファンの馬場読みスレ）
  const todayBias = computeTodayTrackBias(state.course, state.turf, 'turf');
  const cvLabel = getCushionStatusLabel(state.turf.cushionValue);
  const biasBodyMap = {
    inner_front: `今日の馬場（CV${state.turf.cushionValue}・${cvLabel}）完全に「内前有利」バイアス出てるな！内枠の逃げ・先行馬を軸に狙うわ。`,
    outer_closer: `内ラチ傷んできて明確に「外差し傾向」だな！直線で外に持ち出せる差し・追込勢の一撃に期待。`,
    tough_stamina: `クッション値${state.turf.cushionValue}（${cvLabel}）で今日は完全な「タフ戦」模様。スピード自慢よりスタミナ＆パワー型が残りそう！`,
    flat: `今日の馬場は「フラット」で極端な偏りなし（CV${state.turf.cushionValue}・${cvLabel}）。シンプルに能力と展開読みがハマりそう。`,
  };
  posts.push({
    id: 'post_track_bias',
    no: no++,
    author: 'トラックバイアス研究勢',
    tag: `馬場傾向:${todayBias.label}`,
    body: biasBodyMap[todayBias.id],
    sentiment: todayBias.id === 'tough_stamina' ? 'warning' : 'positive',
  });

  // 馬場・仮柵へのリアルな反応
  if (state.turf.wear >= 68) {
    posts.push({
      id: 'post_wear_bad',
      no: no++,
      author: '馬場オタク',
      tag: '芝傷み警戒',
      body: `内ラチ沿いがかなり掘れてきてるな（傷み${state.turf.wear}%・CV${state.turf.cushionValue}）。そろそろ仮柵移動か全面張替しないと有力陣営が敬遠しそう。`,
      sentiment: 'warning',
    });
  } else if (state.turf.railCourse !== 'A') {
    posts.push({
      id: 'post_rail',
      no: no++,
      author: 'パドック解説員(自称)',
      tag: '仮柵効果',
      body: `${state.turf.railCourse}コースに仮柵移動してから内側の芝が綺麗なまま走れてるね！クッション値${state.turf.cushionValue}で馬場管理うまいと思う。`,
      sentiment: 'positive',
    });
  } else {
    posts.push({
      id: 'post_turf_ok',
      no: no++,
      author: '緑の絨毯ファン',
      tag: '馬場良好',
      body: `今日の芝（${state.turf.going}・傷み${state.turf.wear}%）めちゃくちゃ綺麗で写真映えする！単一ループの見晴らしも最高。`,
      sentiment: 'positive',
    });
  }

  // ご当地グルメ反応
  posts.push({
    id: 'post_gourmet',
    no: no++,
    author: '競馬場グルメ巡り',
    tag: '場内グルメ',
    body: `${pref.name}名物の「${pref.gourmetName}」目当てで来場したけどマジで旨い！（グルメ評価 ${rating.localGourmet}点）遠征ファンにも絶対推せる。`,
    sentiment: 'positive',
  });

  // アクセス・雨天・設備反応
  if (state.weather === 'rain' && (state.facilityLevels.transit_gate ?? 0) === 0) {
    posts.push({
      id: 'post_rain_access',
      no: no++,
      author: 'ずぶ濡れファン',
      tag: 'アクセス要望',
      body: `雨の日の帰りバス行列がしんどい…！直通駅デッキ＆シャトル網を整備してくれたら雨でも毎週通うんだけどなあ。`,
      sentiment: 'warning',
    });
  } else if ((state.facilityLevels.transit_gate ?? 0) >= 1) {
    posts.push({
      id: 'post_access_ok',
      no: no++,
      author: '鉄道遠征組',
      tag: '快適アクセス',
      body: `直通駅デッキができてから雨の日でも傘いらずでスタンド入れるの快適すぎる！`,
      sentiment: 'positive',
    });
  }

  // 経営危機・認定ランク反応
  if (alert === 'insolvent' || alert === 'danger') {
    posts.push({
      id: 'post_finance_warn',
      no: no++,
      author: 'スポーツ紙記者',
      tag: '経営速報',
      body: `${state.trackName}の資金繰りが緊迫しているとの噂…。オーナー私財増資や馬主会の支援でここを乗り切れるかが正念場だ。`,
      sentiment: 'warning',
    });
  } else if (state.accreditation.total >= 600) {
    posts.push({
      id: 'post_prestige',
      no: no++,
      author: 'オールドファン',
      tag: '名門の風格',
      body: `認定スコア${state.accreditation.total}pt！地方の更地からGI開催場まで成り上がったの胸アツすぎる。次は国際GIだ！`,
      sentiment: 'positive',
    });
  }

  return posts;
}
