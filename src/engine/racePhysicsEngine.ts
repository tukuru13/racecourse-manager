import type { ActiveMeetingProgram } from './economyEngine';
import { computeTodayTrackBias, computeTrackCondition } from './turfEngine';
import type { CourseConfig, GameState, RaceEntry, TurfState, WeatherType } from '../types/game';

export type PaceCategory = 'スロー' | 'ミドル' | 'ハイ';

export interface RunnerPowerBreakdown {
  baseRating: number; // 50..95
  biasDelta: number;
  conditionDelta: number;
  distanceDelta: number;
  randomDelta: number; // 三角分布 -4.5..+4.5
  effectivePower: number;
  biasLabel: string;
  conditionLabel: '絶好調' | '好調' | '平行' | '不調';
  distanceMark: '◎' | '○' | '△';
}

export interface LiveRunner {
  entry: RaceEntry;
  progress: number; // 0..100 (0=Start, 100=Goal Wire)
  laneFrac: number; // 0..1 (0=Active Inner Rail, 1=Outer Fence)
  targetLaneFrac: number;
  staminaLeft: number;
  currentSpeed: number;
  gateBreak: number;
  dayTalent: number;
  spurtPower: number;
  breakdown: RunnerPowerBreakdown;
  spurting: boolean;
  finished: boolean;
  finishTickExact: number;
  finishTimeSec: number;
}

export interface LiveRaceSession {
  program: ActiveMeetingProgram;
  course: CourseConfig;
  turf: TurfState;
  weather: WeatherType;
  pace: PaceCategory;
  tick: number;
  postWinnerTicks: number; // >0 after 1st place crosses wire for instant settlement
  completed: boolean;
  commentary: string;
  cameraPhaseLabel: string;
  runners: LiveRunner[];
  isPhotoFinish: boolean;
  margin12Sec: number;
  margin12Label: string;
  winReasonSummary: string;
}

export function formatMarginFromSec(diffSec: number): string {
  if (diffSec < 0.025) return 'ハナ';
  if (diffSec < 0.055) return 'アタマ';
  if (diffSec < 0.098) return 'クビ';
  if (diffSec < 0.15) return '1/2馬身';
  if (diffSec < 0.21) return '3/4馬身';
  if (diffSec < 0.29) return '1馬身';
  if (diffSec < 0.40) return '1 1/4馬身';
  if (diffSec < 0.52) return '1 1/2馬身';
  if (diffSec < 0.68) return '2馬身';
  if (diffSec < 0.92) return '3馬身';
  if (diffSec < 1.25) return '4馬身';
  return '5馬身';
}

function buildWinReasonSummary(winner: LiveRunner, meanBaseRating: number): string {
  const b = winner.breakdown;
  const isUpset = winner.entry.winOdds >= 10;

  // 指定優先パターン1：距離適性◎＋単勝10倍以上の波乱
  if (b.distanceDelta >= 6 && isUpset) {
    return `【波乱の勝因】距離適性◎を味方に人気薄（単勝${winner.entry.winOdds.toFixed(1)}倍）から激走！`;
  }
  // 指定優先パターン2：トラックバイアス＋調子が完璧に噛み合った勝利
  if (b.biasDelta >= 4 && b.conditionDelta >= 3) {
    return `【勝因】${b.biasLabel}の馬場傾向と${b.conditionLabel}の仕上がりが完璧に噛み合った勝利！`;
  }

  // 正の寄与が大きい上位2要因を抽出して動的生成
  const factors: { score: number; text: string }[] = [
    { score: b.biasDelta, text: `${b.biasLabel}の馬場傾向（+${b.biasDelta.toFixed(1)}）` },
    { score: b.conditionDelta, text: `${b.conditionLabel}の仕上がり（+${b.conditionDelta.toFixed(1)}）` },
    { score: b.distanceDelta, text: `距離適性${b.distanceMark}（+${b.distanceDelta.toFixed(1)}）` },
    { score: Math.max(0, b.baseRating - meanBaseRating), text: `格上の基礎能力（基準${b.baseRating.toFixed(0)}）` },
    { score: b.randomDelta, text: `絶好の展開の利（+${b.randomDelta.toFixed(1)}）` },
  ]
    .filter((f) => f.score > 0.5)
    .sort((a, b2) => b2.score - a.score);

  if (factors.length >= 2) {
    return `${isUpset ? '【波乱の勝因】' : '【勝因】'}${factors[0].text}と${factors[1].text}が決め手となり押し切った！`;
  }
  if (factors.length === 1) {
    return `${isUpset ? '【波乱の勝因】' : '【勝因】'}${factors[0].text}を最大限に活かして勝ち切った！`;
  }
  return `【勝因】終始ロスのない立ち回りで混戦を制した！`;
}

export function createLiveRaceSession(state: GameState, program: ActiveMeetingProgram): LiveRaceSession {
  const frontCount = state.currentField.filter((e) => e.style === '逃げ').length;
  const r = Math.random();
  const pace: PaceCategory =
    frontCount >= 3 ? (r < 0.55 ? 'ハイ' : 'ミドル') : frontCount <= 1 ? (r < 0.55 ? 'スロー' : 'ミドル') : (['スロー', 'ミドル', 'ハイ'] as const)[Math.floor(r * 3)];

  const todayBias = computeTodayTrackBias(state.course, state.turf, program.surface);

  // タフ戦用のスタミナ/パワー上位3頭・スタミナ下位3頭を算出
  const byToughDesc = [...state.currentField].sort((a, b) => (b.stamina + b.power) - (a.stamina + a.power));
  const toughTop3Ids = new Set(byToughDesc.slice(0, 3).map((e) => e.id));
  const byStamAsc = [...state.currentField].sort((a, b) => a.stamina - b.stamina);
  const lowStamIds = new Set(byStamAsc.slice(0, 3).map((e) => e.id));

  const runners: LiveRunner[] = state.currentField.map((entry, idx) => {
    const initialLane = Math.min(0.85, 0.06 + (idx / Math.max(1, state.currentField.length - 1)) * 0.68);
    const surfApt = program.surface === 'dirt' ? entry.dirtApt : entry.turfApt;
    const baseRating = Math.min(95, Math.max(50, Number((surfApt * 0.55 + entry.speed * 0.25 + entry.stamina * 0.1 + entry.power * 0.1).toFixed(1))));

    // 1. トラックバイアス補正（biasDelta）
    let biasDelta = 0;
    if (todayBias.id === 'inner_front') {
      if (entry.style === '逃げ' || entry.style === '先行') {
        biasDelta += 4.5;
        if (entry.waku <= 3) biasDelta += 3.0;
      } else if (entry.style === '追込' && entry.waku >= 6) {
        biasDelta -= 3.5;
      }
    } else if (todayBias.id === 'outer_closer') {
      if (entry.style === '差し' || entry.style === '追込') {
        biasDelta += 4.5;
        if (entry.waku >= 6) biasDelta += 3.0;
      } else if (entry.style === '逃げ' && entry.waku <= 2) {
        biasDelta -= 3.5;
      }
    } else if (todayBias.id === 'tough_stamina') {
      if (toughTop3Ids.has(entry.id)) biasDelta += 5.0;
      else if (lowStamIds.has(entry.id)) biasDelta -= 3.0;
    }

    // 2. 調子補正（conditionDelta）
    const conditionDelta =
      entry.dailyForm === 2 ? 6.5 : entry.dailyForm === 1 ? 3.0 : entry.dailyForm === 0 ? 0 : -5.5;
    const conditionLabel: '絶好調' | '好調' | '平行' | '不調' =
      entry.dailyForm === 2 ? '絶好調' : entry.dailyForm === 1 ? '好調' : entry.dailyForm === 0 ? '平行' : '不調';

    // 3. 距離適性補正（distanceDelta）
    const distDiff = Math.abs(entry.bestDistance - program.distance);
    const distanceMark: '◎' | '○' | '△' = distDiff <= 200 ? '◎' : distDiff <= 400 ? '○' : '△';
    const distanceDelta = distanceMark === '◎' ? 6.0 : distanceMark === '○' ? 2.0 : -5.5;

    // 4. ランダム展開ブレ（三角分布 -4.5〜+4.5）
    const randomDelta = Number((((Math.random() + Math.random()) / 2 - 0.5) * 9.0).toFixed(2));

    const effectivePower = Number((baseRating + biasDelta + conditionDelta + distanceDelta + randomDelta).toFixed(2));
    const breakdown: RunnerPowerBreakdown = {
      baseRating,
      biasDelta,
      conditionDelta,
      distanceDelta,
      randomDelta,
      effectivePower,
      biasLabel: todayBias.label,
      conditionLabel,
      distanceMark,
    };

    const gateBreak = (Math.random() - 0.5) * 0.01;
    const dayTalent = 0;
    const spurtPower = 0;

    return {
      entry,
      progress: 0,
      laneFrac: initialLane,
      targetLaneFrac: initialLane,
      staminaLeft: entry.stamina + entry.dailyForm * 2.5,
      currentSpeed: 0.18,
      gateBreak,
      dayTalent,
      spurtPower,
      breakdown,
      spurting: false,
      finished: false,
      finishTickExact: 0,
      finishTimeSec: 0,
    };
  });

  const prevChamp = program.isGraded ? state.raceChampions?.[program.name] : undefined;
  const fieldNames = new Set(runners.map((r) => r.entry.name));
  const dramaCall =
    prevChamp && fieldNames.has(prevChamp.winnerName) && fieldNames.has(prevChamp.secondName)
      ? `昨年覇者${prevChamp.winnerName}と${prevChamp.secondName}の因縁再戦！`
      : prevChamp && fieldNames.has(prevChamp.winnerName)
        ? `昨年覇者${prevChamp.winnerName}が連覇へ挑む！`
        : '';

  return {
    program,
    course: state.course,
    turf: state.turf,
    weather: state.weather,
    pace,
    tick: 0,
    postWinnerTicks: -1,
    completed: false,
    commentary: `発走しました！${program.gradeLabel}「${program.name}」（${program.surface === 'dirt' ? 'ダート' : '芝'}${program.distance}m）${dramaCall ? ` ${dramaCall}` : '、まずは先行争い！'}`,
    cameraPhaseLabel: '道中・馬群追従',
    runners,
    isPhotoFinish: false,
    margin12Sec: 0,
    margin12Label: '',
    winReasonSummary: '',
  };
}

/**
 * 1着入線後の未完走馬を現在速度から即座に投影決着（最下位を延々と待たない即決着ルール）
 */
function settleRemainingRunners(session: LiveRaceSession): void {
  for (const r of session.runners) {
    if (!r.finished) {
      const remain = Math.max(0.04, 100 - r.progress);
      const estTicks = remain / Math.max(0.09, r.currentSpeed);
      r.finishTickExact = session.tick + estTicks;
      r.progress = Math.min(99.6, r.progress);
      r.finished = true;
    }
  }

  const ordered = [...session.runners].sort((a, b) => a.finishTickExact - b.finishTickExact);
  const { timeOffsetSec } = computeTrackCondition(
    session.turf.wear,
    session.weather,
    session.turf.policy,
    session.turf.railCourse,
  );
  const hillTimeOffset = session.course.hasSteepHill ? 0.45 : -0.3;
  const paceTimeOffset = session.pace === 'ハイ' ? -0.45 : session.pace === 'スロー' ? 0.55 : 0;
  const baseWinSec = Number(
    (
      57.1 +
      (session.program.distance - 1000) * 0.0615 +
      timeOffsetSec +
      hillTimeOffset +
      paceTimeOffset +
      (Math.random() * 0.5 - 0.25)
    ).toFixed(2),
  );

  const t0 = ordered[0].finishTickExact;
  ordered.forEach((r) => {
    const dt = Math.max(0, r.finishTickExact - t0);
    // 1 tick difference ≈ 0.032s so close finishes naturally span 0.01s(ハナ) ~ 0.09s(クビ) ~ 0.30s(1馬身+)
    r.finishTimeSec = Number((baseWinSec + Math.min(2.4, dt * 0.032)).toFixed(2));
  });

  const diff12 = Number((ordered[1].finishTimeSec - ordered[0].finishTimeSec).toFixed(3));
  session.margin12Sec = diff12;
  session.margin12Label = formatMarginFromSec(diff12);
  // 1着・2着がハナ〜クビ差（0.098秒未満）の接戦時にスリット写真判定発動！
  session.isPhotoFinish = diff12 < 0.098;
  const meanBase =
    ordered.reduce((s, r) => s + r.breakdown.baseRating, 0) / Math.max(1, ordered.length);
  session.winReasonSummary = buildWinReasonSummary(ordered[0], meanBase);
  session.completed = true;
  session.cameraPhaseLabel = session.isPhotoFinish ? 'PHOTO // 写真判定！' : 'ゴール入線・確定';
  session.commentary = session.isPhotoFinish
    ? `並んでゴール板！！内${ordered[0].entry.name}か、外${ordered[1].entry.name}か！ハナ〜クビ差の写真判定です！`
    : `${ordered[0].entry.waku}枠 ${ordered[0].entry.name} が先頭でゴールイン！（勝ち時計 ${formatFinishClock(ordered[0].finishTimeSec)} / 着差: ${session.margin12Label}）`;
}

export function formatFinishClock(sec: number): string {
  if (sec < 60) return `${sec.toFixed(1)}秒`;
  const m = Math.floor(sec / 60);
  const s = (sec - m * 60).toFixed(1).padStart(4, '0');
  return `${m}:${s}`;
}

/**
 * 1フレーム分の物理更新（道中テンポ良好・密集馬群維持・コーナー減速・急坂スタミナ消費・直線進路取り）
 */
export function stepLiveRaceTick(session: LiveRaceSession): LiveRaceSession {
  if (session.completed) return session;

  session.tick += 1;
  const sortedBefore = [...session.runners].sort((a, b) => b.progress - a.progress);
  const leadProg = sortedBefore[0].progress;
  const tailProg = sortedBefore[sortedBefore.length - 1].progress;

  const isShortStraight = session.course.straightLength === 310;
  const isLongStraight = session.course.straightLength === 525;
  const straightEntryProg = isLongStraight ? 68 : isShortStraight ? 77 : 73;
  // 残り200m地点（ここからゴール前演出・スパート強調・白熱実況へ切替）
  const last200Prog = Math.max(80, Math.min(91, 100 - (200 / session.program.distance) * 100));
  const isWornInner = session.turf.wear >= 58 && session.program.surface === 'turf';
  const isHeavyGoing = session.turf.going === '重' || session.turf.going === '不良';
  const todayBias = computeTodayTrackBias(session.course, session.turf, session.program.surface);
  const distDrainScale = session.program.distance >= 2600 ? 1.32 : session.program.distance >= 2000 ? 1.1 : 0.88;

  let firstCrossedThisTick = false;

  for (const r of session.runners) {
    if (r.finished) continue;
    const p = r.progress;
    const e = r.entry;

    // 道中は軽快に進めつつ、最終直線〜残り200mはじっくり攻防を味わえる見応えのあるテンポへ
    const inCorner12 = p >= 16 && p < 34;
    const inCorner34 = p >= 52 && p < straightEntryProg;
    const baseTempo =
      p < 52
        ? inCorner12
          ? 0.255
          : 0.285
        : inCorner34
          ? 0.215
          : p < last200Prog
            ? 0.148
            : 0.104;

    // 明示的な実効能力スコア（effectivePower）を最終直線〜ゴール着順へ直結させる
    const meanEff =
      session.runners.reduce((s, x) => s + x.breakdown.effectivePower, 0) / Math.max(1, session.runners.length);
    const powerEdge = r.breakdown.effectivePower - meanEff;
    const abilityMod = powerEdge * (p >= straightEntryProg ? 0.0022 : 0.0005);

    // 区間別の脚質＆進路取り（内ラチ粘り vs 外持ち出し差し）
    let styleMult = 1.0;
    r.spurting = false;

    if (p < 50) {
      // 序盤〜向正面：脚質・枠番・個体差で明確な縦隊列＆横レーン展開（団子解消）
      const paceSpread = session.pace === 'ハイ' ? 0.03 : session.pace === 'スロー' ? -0.01 : 0.008;
      const wakuJitter = ((e.waku - 4.5) / 3.5) * 0.028;
      if (e.style === '逃げ') {
        styleMult = 1.18 + paceSpread + wakuJitter * 0.4;
        r.targetLaneFrac = isWornInner ? 0.24 : 0.08 + (e.waku % 3) * 0.08;
        if (session.pace === 'ハイ') r.staminaLeft -= 0.16 * distDrainScale;
      } else if (e.style === '先行') {
        styleMult = 1.06 + paceSpread * 0.4 + wakuJitter;
        r.targetLaneFrac = 0.16 + ((e.waku - 1) / 7) * 0.56;
        if (session.pace === 'ハイ') r.staminaLeft -= 0.10 * distDrainScale;
      } else if (e.style === '差し') {
        styleMult = 0.92 - paceSpread * 0.25 + wakuJitter;
        r.targetLaneFrac = 0.28 + ((e.waku - 1) / 7) * 0.62;
      } else {
        styleMult = 0.83 - paceSpread * 0.35 + wakuJitter;
        r.targetLaneFrac = 0.38 + ((e.waku - 1) / 7) * 0.56;
      }
    } else if (p < straightEntryProg) {
      // 3〜4コーナー：逃げ・先行がペースを落とし、差し・追込勢が外目から一気に進出開始
      const outerCornerLoss = r.laneFrac * 0.018;
      if (e.style === '逃げ') {
        styleMult = 0.96 - outerCornerLoss;
        r.targetLaneFrac = isWornInner ? 0.24 : 0.08 + (e.waku % 2) * 0.06;
      } else if (e.style === '先行') {
        styleMult = 1.005 - outerCornerLoss;
        r.targetLaneFrac = 0.20 + ((e.waku - 1) / 7) * 0.48;
      } else if (e.style === '差し') {
        styleMult = 1.095 - outerCornerLoss * 0.5;
        r.targetLaneFrac = Math.min(0.92, 0.52 + ((e.waku - 1) / 7) * 0.40);
      } else {
        styleMult = 1.15 - outerCornerLoss * 0.4;
        r.targetLaneFrac = Math.min(0.96, 0.68 + ((e.waku - 1) / 7) * 0.28);
      }
    } else {
      // 最終直線：逃げ切り vs 外から差し・追込が迫るリアルな攻防！
      const innerBadPenalty = r.laneFrac < 0.28 && isWornInner ? -0.045 : 0;
      const innerGoodBonus = r.laneFrac < 0.22 && !isWornInner && session.turf.wear < 35 ? 0.028 : 0;

      if (e.style === '逃げ' || e.style === '先行') {
        const slowHold = session.pace === 'スロー' ? 0.055 : session.pace === 'ハイ' ? -0.052 : 0.004;
        const shortBonus = isShortStraight ? 0.045 : isLongStraight ? -0.032 : 0.005;
        styleMult = (e.style === '逃げ' ? 0.975 : 1.005) + slowHold + shortBonus + innerGoodBonus + innerBadPenalty + todayBias.frontMod + r.spurtPower;
        r.targetLaneFrac = e.style === '逃げ' ? (isWornInner ? 0.22 : 0.08) : (0.18 + ((e.waku - 1) / 7) * 0.44);
        r.spurting = p >= last200Prog && r.staminaLeft > 24;
      } else {
        const highKick = session.pace === 'ハイ' ? 0.072 : session.pace === 'スロー' ? -0.025 : 0.022;
        const longBonus = isLongStraight ? 0.06 : isShortStraight ? -0.032 : 0.015;
        const outerTrackBonus = isWornInner ? 0.04 : 0;
        const speedKick = (e.speed - 84) * 0.0034;
        styleMult = (e.style === '追込' ? 1.14 : 1.10) + highKick + longBonus + outerTrackBonus + speedKick + todayBias.closerMod + r.spurtPower;
        r.targetLaneFrac = e.style === '追込' ? Math.min(0.96, 0.72 + ((e.waku - 1) / 7) * 0.24) : Math.min(0.92, 0.48 + ((e.waku - 1) / 7) * 0.42);
        r.spurting = p >= last200Prog;
      }

      // 急坂＆重馬場＆トラックバイアスでのスタミナ消費とパワー判定
      const inHillZone = session.course.hasSteepHill && p >= 83 && p <= 96;
      const hillDrain = inHillZone ? 0.34 : 0.17;
      const goingDrain = isHeavyGoing ? 1.25 : 1.0;
      r.staminaLeft -= hillDrain * distDrainScale * goingDrain * todayBias.staminaDrainMult;

      if (inHillZone) {
        styleMult += (e.power - 83) * 0.0035;
      }
      if (r.staminaLeft < 18) {
        styleMult *= 0.88; // 坂で脚が上がる失速表現
        r.spurting = false;
      }
    }

    // 進路レーンのスムーズ移動（4角〜直線で差し馬が外へ持ち出す）
    r.laneFrac = Math.min(0.96, Math.max(0.04, r.laneFrac + (r.targetLaneFrac - r.laneFrac) * 0.10));

    // 自然な縦隊列（道中は脚質差でしっかり前後に展開し、極端な大差のみ緩やかに補正）
    const gapFromLead = leadProg - p;
    let packCohesion = 1.0;
    if (p < straightEntryProg) {
      if (gapFromLead > 16.5) packCohesion = 1.045;
      else if (gapFromLead < 0.15 && leadProg - tailProg > 20.0) packCohesion = 0.98;
    } else if (gapFromLead > 18.0) {
      packCohesion = 1.03;
    }

    const rawSpeed =
      (baseTempo + abilityMod + r.dayTalent + (p < 15 ? r.gateBreak : 0)) *
      styleMult *
      packCohesion *
      (0.97 + Math.random() * 0.06);

    const step = Math.max(0.08, rawSpeed);
    r.currentSpeed = step;
    r.progress += step;

    if (r.progress >= 100) {
      if (!session.runners.some((x) => x.finished)) {
        firstCrossedThisTick = true;
      }
      const prevProg = r.progress - step;
      r.finishTickExact = session.tick - 1 + (100 - prevProg) / step;
      r.progress = 100;
      r.finished = true;
    }
  }

  // ライブ実況＆カメラフェーズ更新
  const sortedAfter = [...session.runners].sort((a, b) =>
    a.finished && b.finished
      ? a.finishTickExact - b.finishTickExact
      : a.finished
        ? -1
        : b.finished
          ? 1
          : b.progress - a.progress,
  );
  const leader = sortedAfter[0];
  const challenger = sortedAfter[1];

  if (leader.progress < 52) {
    session.cameraPhaseLabel = `道中追従（ペース:${session.pace}）`;
    if (Math.abs(leader.progress - 28) < 0.45) {
      session.commentary = `向正面をテンポ良く通過！先頭は${leader.entry.waku}枠${leader.entry.name}（${session.pace}ペース）。`;
    }
  } else if (leader.progress < last200Prog) {
    session.cameraPhaseLabel = leader.progress < straightEntryProg ? '3〜4コーナー通過' : `直線進入（残り${Math.max(200, Math.round((100 - leader.progress) * (session.program.distance / 100)))}m）`;
    if (Math.abs(leader.progress - straightEntryProg) < 0.45) {
      session.commentary = `4コーナーを回って最後の直線！${leader.entry.name}先頭、各馬スパートのタイミングを計る！`;
    }
  } else if (!session.completed) {
    session.cameraPhaseLabel = `🔥 残り200m ゴール前フォーカス（${session.course.direction === 'right' ? '右回り▶' : '◀左回り'}）`;
    if (Math.abs(leader.progress - last200Prog) < 0.45) {
      session.commentary = session.course.hasSteepHill
        ? `残り200m・ゴール前の急坂！！${leader.entry.name}踏ん張るか、外から${challenger.entry.name}が一気に強襲！！`
        : `残り200m！！先頭${leader.entry.name}に${challenger.entry.name}が猛然と迫る！！`;
    }
  }

  // 即決着ルール：1着ゴール後、上位勢が入線した時点で即決着（最下位を待たない）
  if (firstCrossedThisTick) {
    session.postWinnerTicks = 16;
  } else if (session.postWinnerTicks > 0) {
    session.postWinnerTicks -= 1;
    const finishedCount = session.runners.filter((r) => r.finished).length;
    if (session.postWinnerTicks === 0 || finishedCount >= 4) {
      settleRemainingRunners(session);
    }
  }

  return session;
}

/**
 * スキップ決着：同一物理エンジンを瞬時にゴールまで回して即座に結果確定
 */
export function fastFinishRaceSession(session: LiveRaceSession): LiveRaceSession {
  let guard = 0;
  while (!session.completed && guard < 1800) {
    stepLiveRaceTick(session);
    guard += 1;
  }
  if (!session.completed) {
    settleRemainingRunners(session);
  }
  return session;
}
