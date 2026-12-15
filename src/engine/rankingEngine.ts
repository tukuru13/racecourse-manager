import type { ActiveMeetingProgram } from './economyEngine';
import type { DailyWatchMission, GameState, TenYearEndingResult } from '../types/game';

export interface NationalTrackBenchmark {
  id: string;
  name: string;
  annualAttendance: number; // 人
  dailyAvgAttendance: number; // 人/日
  annualHandleMan: number; // 万円 (1億 = 10,000万)
  isPlayer?: boolean;
}

/**
 * 2025年 JRA実測ベース 全国10場ベンチマーク（固定基準データ）
 */
export const JRA_2025_BENCHMARKS: NationalTrackBenchmark[] = [
  { id: 'jra_tokyo', name: '東京競馬場', annualAttendance: 1587000, dailyAvgAttendance: 35273, annualHandleMan: 92000000 },
  { id: 'jra_nakayama', name: '中山競馬場', annualAttendance: 832000, dailyAvgAttendance: 19800, annualHandleMan: 68000000 },
  { id: 'jra_kyoto', name: '京都競馬場', annualAttendance: 743000, dailyAvgAttendance: 19049, annualHandleMan: 54000000 },
  { id: 'jra_hanshin', name: '阪神競馬場', annualAttendance: 665000, dailyAvgAttendance: 17047, annualHandleMan: 51000000 },
  { id: 'jra_chukyo', name: '中京競馬場', annualAttendance: 395000, dailyAvgAttendance: 11983, annualHandleMan: 29000000 },
  { id: 'jra_niigata', name: '新潟競馬場', annualAttendance: 278000, dailyAvgAttendance: 11581, annualHandleMan: 21000000 },
  { id: 'jra_fukushima', name: '福島競馬場', annualAttendance: 219000, dailyAvgAttendance: 10931, annualHandleMan: 15000000 },
  { id: 'jra_kokura', name: '小倉競馬場', annualAttendance: 214000, dailyAvgAttendance: 10692, annualHandleMan: 14500000 },
  { id: 'jra_sapporo', name: '札幌競馬場', annualAttendance: 203000, dailyAvgAttendance: 14517, annualHandleMan: 13500000 },
  { id: 'jra_hakodate', name: '函館競馬場', annualAttendance: 94000, dailyAvgAttendance: 7841, annualHandleMan: 8500000 },
];

export interface NationalRankingSummary {
  byAttendance: NationalTrackBenchmark[];
  byHandle: NationalTrackBenchmark[];
  attendanceRank: number; // 1..11
  handleRank: number; // 1..11
  bestRank: number; // min(attendanceRank, handleRank)
  playerEntry: NationalTrackBenchmark;
  remainingYears: number;
  remainingMonths: number;
  remainingLabel: string;
}

export function computeNationalRanking(state: GameState): NationalRankingSummary {
  const stats = state.annualStats ?? { year: state.year, profitMan: 0, attendance: 0, handleMan: 0, meetings: 0, wearSum: 0 };
  const meetings = Math.max(0, stats.meetings);
  const dailyAvg = meetings > 0 ? Math.round(stats.attendance / meetings) : 0;
  const playerEntry: NationalTrackBenchmark = {
    id: 'player_track',
    name: state.trackName,
    annualAttendance: stats.attendance,
    dailyAvgAttendance: dailyAvg,
    annualHandleMan: stats.handleMan ?? 0,
    isPlayer: true,
  };

  const all = [...JRA_2025_BENCHMARKS, playerEntry];
  const byAttendance = [...all].sort((a, b) => b.annualAttendance - a.annualAttendance);
  const byHandle = [...all].sort((a, b) => b.annualHandleMan - a.annualHandleMan);

  const attendanceRank = byAttendance.findIndex((t) => t.isPlayer) + 1;
  const handleRank = byHandle.findIndex((t) => t.isPlayer) + 1;
  const bestRank = Math.min(attendanceRank, handleRank);

  // 10年チャレンジ残り期間（10年目12月最終週まで）
  const totalMonthsLeft = Math.max(0, (10 - state.year) * 12 + (12 - state.month));
  const remainingYears = Math.floor(totalMonthsLeft / 12);
  const remainingMonths = totalMonthsLeft % 12;
  const remainingLabel = state.endlessMode
    ? `エンドレス ${state.year}年目`
    : `残 ${remainingYears}年${remainingMonths}ヶ月`;

  return {
    byAttendance,
    byHandle,
    attendanceRank,
    handleRank,
    bestRank,
    playerEntry,
    remainingYears,
    remainingMonths,
    remainingLabel,
  };
}

export function evaluateTenYearEnding(
  state: GameState,
  reason: 'ten_years_complete' | 'bankrupt',
): TenYearEndingResult {
  const rk = computeNationalRanking(state);
  const acc = state.accreditation.total;

  if (reason === 'bankrupt') {
    return {
      rank: 'GAME_OVER',
      reason: 'bankrupt',
      title: 'GAME OVER — 経営破綻・運営権剥奪',
      summary:
        '大幅な債務超過と融資枠の枯渇により、JRAおよび自治体から競馬場運営権が剥奪されました。馬場管理と固定費バランスを見直し、再起を図りましょう。',
      finalAccreditation: acc,
      attendanceRank: rk.attendanceRank,
      handleRank: rk.handleRank,
      bestRank: rk.bestRank,
      annualAttendance: rk.playerEntry.annualAttendance,
      annualHandleMan: rk.playerEntry.annualHandleMan,
    };
  }

  if (acc >= 850 && rk.bestRank <= 3) {
    return {
      rank: 'S',
      reason: 'ten_years_complete',
      title: 'RANK S — 伝説の聖地（国際GI＆全国TOP3制覇）',
      summary:
        '10年以内に国際GI認定（850pt）と全国11場TOP3の偉業を同時達成！日本の第11の競馬場は世界が注目する歴史的聖地として永遠に語り継がれます。',
      finalAccreditation: acc,
      attendanceRank: rk.attendanceRank,
      handleRank: rk.handleRank,
      bestRank: rk.bestRank,
      annualAttendance: rk.playerEntry.annualAttendance,
      annualHandleMan: rk.playerEntry.annualHandleMan,
    };
  }

  if (acc >= 600 && rk.bestRank <= 7) {
    const rank = acc >= 650 && rk.bestRank <= 5 ? 'A' : 'B';
    return {
      rank,
      reason: 'ten_years_complete',
      title:
        rank === 'A'
          ? 'RANK A — 名門競馬場（GI認定＆全国上位進出）'
          : 'RANK B — 注目の中堅GI開催場',
      summary:
        '10年間でGI開催認定（600pt以上）と全国7位以内の躍進を達成！名門競馬場としての地位を確立しました。エンドレスモードでさらなる全国TOP3・国際GI制覇も目指せます。',
      finalAccreditation: acc,
      attendanceRank: rk.attendanceRank,
      handleRank: rk.handleRank,
      bestRank: rk.bestRank,
      annualAttendance: rk.playerEntry.annualAttendance,
      annualHandleMan: rk.playerEntry.annualHandleMan,
    };
  }

  return {
    rank: 'GAME_OVER',
    reason: 'ten_years_complete',
    title: 'GAME OVER — 10年目標未達（GI開催場昇格ならず）',
    summary:
      '10年の期限内にGI開催認定（600pt）または全国7位以内へ到達できず、特区プロジェクトの継続審査を通過できませんでした。エンドレス継続または新規開業で再挑戦できます。',
    finalAccreditation: acc,
    attendanceRank: rk.attendanceRank,
    handleRank: rk.handleRank,
    bestRank: rk.bestRank,
    annualAttendance: rk.playerEntry.annualAttendance,
    annualHandleMan: rk.playerEntry.annualHandleMan,
  };
}

/**
 * 毎開催1つの「当日観戦ミッション」を生成
 */
export function createDailyWatchMission(state: GameState, program: ActiveMeetingProgram): DailyWatchMission | null {
  if (!program.isScheduledMeeting) return null;
  const starIds = new Set(state.localStarHorseIds ?? []);
  const starInField = state.currentField.find((h) => starIds.has(h.id));

  if (starInField) {
    return {
      id: `ms_${state.year}_${state.month}_${state.week}_star`,
      title: `看板馬「${starInField.name}」の連対！`,
      conditionLabel: `★当場看板馬 ${starInField.name} が2着以内に入線`,
      kind: 'local_star_top2',
      targetHorseId: starInField.id,
      targetHorseName: starInField.name,
      rewardCashMan: 450,
      rewardAccPts: 15,
    };
  }

  const seed = (state.year * 13 + state.month * 7 + state.week * 3) % 4;
  if (seed === 0) {
    return {
      id: `ms_${state.year}_${state.month}_${state.week}_close`,
      title: '手に汗握る接戦決着！',
      conditionLabel: '1着と2着の着差が「1/2馬身以内（ハナ/アタマ/クビ/1/2）」',
      kind: 'close_finish',
      rewardCashMan: 350,
      rewardAccPts: 12,
    };
  }
  if (seed === 1) {
    return {
      id: `ms_${state.year}_${state.month}_${state.week}_turf`,
      title: '極上ターフ開催の維持',
      conditionLabel: '芝傷み40%以下を保ったまま開催を完了する',
      kind: 'good_turf_keep',
      rewardCashMan: 300,
      rewardAccPts: 10,
    };
  }
  if (seed === 2) {
    return {
      id: `ms_${state.year}_${state.month}_${state.week}_upset`,
      title: '伏兵の激走で場内大沸騰！',
      conditionLabel: '4番人気以下の伏兵が1着でゴールする',
      kind: 'upset_winner',
      rewardCashMan: 400,
      rewardAccPts: 12,
    };
  }
  return {
    id: `ms_${state.year}_${state.month}_${state.week}_fast`,
    title: '高速決着のスピード勝負！',
    conditionLabel: '良〜稍重の馬場で好時計決着を演出する',
    kind: 'fast_clock',
    rewardCashMan: 300,
    rewardAccPts: 10,
  };
}
