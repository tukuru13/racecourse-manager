import { ACCREDITATION_MILESTONES, FACILITY_MASTERS, OWNER_MONUMENTS } from '../data/presetsAndMaster';
import type { AccreditationBreakdown, GameState } from '../types/game';

/**
 * 競馬場認定スコア（0〜1000pt）4軸算出
 * 1. 馬場品質 (0..250)
 * 2. 施設満足度 (0..250)
 * 3. 重賞・開催実績 (0..250)
 * 4. 売上規模 (0..250)
 */
export function calculateAccreditation(state: Pick<
  GameState,
  'turf' | 'course' | 'facilityLevels' | 'monuments' | 'npcs' | 'cumulativeGradedPoints' | 'recentHandleAvg'
>): AccreditationBreakdown {
  // 1. 馬場品質 (0..250): 開業初期は約 36〜48pt（全体合計 65〜85pt で未認定OPフェーズから開始）
  const healthScore = Math.round(((100 - state.turf.wear) / 100) * 32);
  const drainageScore = (state.facilityLevels.drainage_turf ?? 0) * 48;
  const cushionHealth = state.turf.cushionValue >= 8.5 && state.turf.cushionValue <= 10.6 ? 8 : 2;
  const trainerBonus = state.npcs.trainer.intimacyLv >= 5 ? 36 : state.npcs.trainer.intimacyLv >= 2 ? (state.npcs.trainer.intimacyLv - 1) * 8 : 0;
  const courseVariety = (state.course.hasInnerDirt ? 12 : 0) + (state.course.hasSteepHill ? 4 : 0);
  const turfQuality = Math.min(250, Math.max(8, healthScore + drainageScore + cushionHealth + trainerBonus + courseVariety));

  // 2. 施設満足度 (0..250): 開業初期は約 21pt、設備投資＋記念碑で最大250pt
  const facScore = FACILITY_MASTERS.reduce((sum, m) => {
    const lv = state.facilityLevels[m.id] ?? 0;
    return sum + lv * m.satisfactionPts;
  }, 0);
  const monumentScore = OWNER_MONUMENTS.reduce((sum, mon) => {
    return sum + (state.monuments[mon.id] ? mon.accreditationBonus : 0);
  }, 0);
  const facilitySatisfaction = Math.min(250, Math.round(facScore * 0.24 + monumentScore));

  // 3. 重賞・開催実績 (0..250): 開催消化と重賞成功で蓄積（数回の開催で150pt到達）
  const gradedTrackRecord = Math.min(250, Math.round(state.cumulativeGradedPoints));

  // 4. 売上規模 (0..250): リアル寄り経済スケール連動（開業初期 ~23pt → GI/国際GIで高スコア）
  const salesScale = Math.min(250, Math.round(Math.sqrt(Math.max(0, state.recentHandleAvg)) * 0.34));

  const total = Math.min(1000, turfQuality + facilitySatisfaction + gradedTrackRecord + salesScale);

  return {
    turfQuality,
    facilitySatisfaction,
    gradedTrackRecord,
    salesScale,
    total,
  };
}

export function getCurrentMilestone(score: number) {
  let current: (typeof ACCREDITATION_MILESTONES)[number] = ACCREDITATION_MILESTONES[0];
  for (const m of ACCREDITATION_MILESTONES) {
    if (score >= m.score) current = m;
  }
  return current;
}

export function getNextMilestone(score: number) {
  for (const m of ACCREDITATION_MILESTONES) {
    if (score < m.score) return m;
  }
  return null;
}
