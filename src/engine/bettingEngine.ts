import type { BetMode, BetTicket, BetType, RaceEntry } from '../types/game';

export const BET_TYPE_LABELS: Record<BetType, string> = {
  win: '単勝',
  place: '複勝',
  quinella: '馬連',
  wide: 'ワイド',
};

export const BET_MODE_LABELS: Record<BetMode, string> = {
  normal: '通常',
  box: 'ボックス',
  nagashi: '流し（軸1頭）',
};

/**
 * Harville公式＋JRA準拠払戻率（単複80%・馬連/ワイド77.5%）による2頭組合せオッズ算出
 */
export function calcQuinellaOdds(a: RaceEntry, b: RaceEntry): number {
  if (a.id === b.id) return 1.0;
  const pAB = (a.winProb * b.winProb) / Math.max(0.04, 1 - a.winProb);
  const pBA = (b.winProb * a.winProb) / Math.max(0.04, 1 - b.winProb);
  const pairProb = Math.max(0.002, pAB + pBA);
  return Number(Math.min(350.0, Math.max(1.8, 0.775 / pairProb)).toFixed(1));
}

export function calcWideOdds(a: RaceEntry, b: RaceEntry): { min: number; max: number; mid: number } {
  if (a.id === b.id) return { min: 1.0, max: 1.0, mid: 1.0 };
  const qOdds = calcQuinellaOdds(a, b);
  const min = Number(Math.max(1.2, qOdds * 0.29 + 0.35).toFixed(1));
  const max = Number(Math.max(min + 0.2, qOdds * 0.42 + 0.65).toFixed(1));
  const mid = Number(((min + max) * 0.5).toFixed(1));
  return { min, max, mid };
}

/**
 * マークシートの選択馬番リストから買い目組合せを展開
 * - nagashi の場合: axisId を軸とし、partnerIds との組合せを展開（単複では通常と同じ単一選択扱い）
 */
export function expandMarksheetCombinations(
  betType: BetType,
  betMode: BetMode,
  axisId: number | null,
  selectedIds: number[],
): number[][] {
  const isSingle = betType === 'win' || betType === 'place';

  if (isSingle) {
    if (betMode === 'normal') {
      return selectedIds.length > 0 ? [[selectedIds[0]]] : [];
    }
    if (betMode === 'nagashi') {
      return axisId ? [[axisId]] : selectedIds.length > 0 ? [[selectedIds[0]]] : [];
    }
    // box: 選択した全頭の単勝/複勝を各1点購入
    return selectedIds.map((id) => [id]);
  }

  // 馬連・ワイド（2頭組合せ）
  if (betMode === 'normal') {
    if (selectedIds.length < 2) return [];
    const pair = [selectedIds[0], selectedIds[1]].sort((x, y) => x - y);
    return [pair];
  }

  if (betMode === 'box') {
    if (selectedIds.length < 2) return [];
    const sorted = [...selectedIds].sort((x, y) => x - y);
    const combos: number[][] = [];
    for (let i = 0; i < sorted.length; i++) {
      for (let j = i + 1; j < sorted.length; j++) {
        combos.push([sorted[i], sorted[j]]);
      }
    }
    return combos;
  }

  // nagashi（軸1頭流し）
  if (!axisId) return [];
  const partners = selectedIds.filter((id) => id !== axisId);
  return partners.map((pid) => [axisId, pid].sort((x, y) => x - y));
}

export interface OfficialJraPayoutTable {
  win: { waku: number; name: string; yen100: number; odds: number };
  places: { waku: number; name: string; yen100: number; odds: number }[];
  quinella: { pairLabel: string; yen100: number; odds: number };
  wides: { pairLabel: string; pairIds: [number, number]; yen100: number; odds: number }[];
}

function toJraYen100(odds: number): number {
  return Math.max(110, Math.round(odds * 10) * 10);
}

/**
 * 確定上位3頭からJRA公式形式（100円単位・10円刻み端数処理）の払戻金一覧を算出
 */
export function calculateOfficialJraPayouts(
  first: RaceEntry,
  second: RaceEntry,
  third: RaceEntry,
): OfficialJraPayoutTable {
  const winYen = toJraYen100(first.winOdds);

  const calcPlaceExactOdds = (h: RaceEntry) => {
    // 3着内の人気バランスで複勝レンジ内の確定倍率を決定
    const otherAvg = (first.winOdds + second.winOdds + third.winOdds - h.winOdds) / 2;
    const ratio = Math.min(1, Math.max(0, (otherAvg - 3) / 22));
    return Number((h.placeMinOdds + (h.placeMaxOdds - h.placeMinOdds) * ratio).toFixed(1));
  };

  const places = [first, second, third].map((h) => {
    const odds = calcPlaceExactOdds(h);
    return { waku: h.waku, name: h.name, odds, yen100: toJraYen100(odds) };
  });

  const qOdds = calcQuinellaOdds(first, second);
  const qWaku = [first.waku, second.waku].sort((a, b) => a - b).join(' - ');

  const widePairs: [RaceEntry, RaceEntry][] = [
    [first, second],
    [first, third],
    [second, third],
  ];
  const wides = widePairs.map(([a, b]) => {
    const wCalc = calcWideOdds(a, b);
    const pairWaku = [a.waku, b.waku].sort((x, y) => x - y).join(' - ');
    const sortedIds = [a.id, b.id].sort((x, y) => x - y) as [number, number];
    return {
      pairLabel: pairWaku,
      pairIds: sortedIds,
      odds: wCalc.mid,
      yen100: toJraYen100(wCalc.mid),
    };
  });

  return {
    win: { waku: first.waku, name: first.name, yen100: winYen, odds: first.winOdds },
    places,
    quinella: { pairLabel: qWaku, yen100: toJraYen100(qOdds), odds: qOdds },
    wides,
  };
}

export interface SettledTicketDetail {
  ticket: BetTicket;
  won: boolean;
  appliedYen100: number;
  payoutMan: number;
}

/**
 * 購入済み馬券を公式100円払戻金に基づいて厳密精算
 * (例: 1点 10万円購入 × 払戻 340円/100円 = 34万円払戻)
 */
export function settleTicketsWithOfficialPayouts(
  tickets: BetTicket[],
  first: RaceEntry,
  second: RaceEntry,
  third: RaceEntry,
  official: OfficialJraPayoutTable,
): { totalStakeMan: number; totalPayoutMan: number; details: SettledTicketDetail[] } {
  const top3Map = new Map<number, number>([
    [first.id, official.places[0].yen100],
    [second.id, official.places[1].yen100],
    [third.id, official.places[2].yen100],
  ]);
  const qKey = [first.id, second.id].sort((a, b) => a - b).join('-');

  let totalStakeMan = 0;
  let totalPayoutMan = 0;

  const details: SettledTicketDetail[] = tickets.map((tk) => {
    totalStakeMan += tk.stakeMan;
    let won = false;
    let appliedYen100 = 0;

    if (tk.type === 'win' && tk.horseIds[0] === first.id) {
      won = true;
      appliedYen100 = official.win.yen100;
    } else if (tk.type === 'place' && top3Map.has(tk.horseIds[0])) {
      won = true;
      appliedYen100 = top3Map.get(tk.horseIds[0])!;
    } else if (tk.type === 'quinella') {
      const k = [...tk.horseIds].sort((a, b) => a - b).join('-');
      if (k === qKey) {
        won = true;
        appliedYen100 = official.quinella.yen100;
      }
    } else if (tk.type === 'wide') {
      const k = [...tk.horseIds].sort((a, b) => a - b).join('-');
      const hitWide = official.wides.find((w) => w.pairIds.join('-') === k);
      if (hitWide) {
        won = true;
        appliedYen100 = hitWide.yen100;
      }
    }

    const payoutMan = won && tk.stakeMan > 0 ? Math.max(1, Math.round((tk.stakeMan * appliedYen100) / 100)) : 0;
    totalPayoutMan += payoutMan;

    return {
      ticket: tk,
      won,
      appliedYen100,
      payoutMan,
    };
  });

  return { totalStakeMan, totalPayoutMan, details };
}
