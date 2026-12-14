import React, { useMemo, useState } from 'react';
import {
  BET_MODE_LABELS,
  BET_TYPE_LABELS,
  calcQuinellaOdds,
  calcWideOdds,
  expandMarksheetCombinations,
} from '../engine/bettingEngine';
import type { ActiveMeetingProgram } from '../engine/economyEngine';
import { buildNpcInsiderReport } from '../engine/fanBoardEngine';
import { detectRaceDrama } from '../engine/simulationEngine';
import { computeTodayTrackBias, getCushionStatusLabel } from '../engine/turfEngine';
import type { BetMode, BetTicket, BetType, GameState, RaceEntry } from '../types/game';
import { formatManYen } from './PersistentHudAndNav';

interface MarksheetBettingViewProps {
  state: GameState;
  program: ActiveMeetingProgram;
  isRacing: boolean;
  onBuyTickets: (tickets: BetTicket[]) => void;
  onCancelTicket: (ticketId: string) => void;
  onClearAllTickets: () => void;
  onStartLiveRace: () => void;
  onSkipInstantRace: () => void;
}

const WAKU_STYLES: Record<number, { bg: string; fg: string; border?: string }> = {
  1: { bg: '#ffffff', fg: '#111111', border: '1px solid #94a3b8' },
  2: { bg: '#18181b', fg: '#ffffff' },
  3: { bg: '#c81e1e', fg: '#ffffff' },
  4: { bg: '#1d4ed8', fg: '#ffffff' },
  5: { bg: '#eab308', fg: '#111111' },
  6: { bg: '#15803d', fg: '#ffffff' },
  7: { bg: '#ea580c', fg: '#ffffff' },
  8: { bg: '#db2777', fg: '#ffffff' },
};

function formatFormBadge(form: -1 | 0 | 1 | 2): { text: string; color: string } {
  if (form === 2) return { text: '↑絶好', color: '#b41e1e' };
  if (form === 1) return { text: '↗好調', color: '#15803d' };
  if (form === 0) return { text: '→平行', color: '#475569' };
  return { text: '↘平凡', color: '#64748b' };
}

export const MarksheetBettingView: React.FC<MarksheetBettingViewProps> = ({
  state,
  program,
  isRacing,
  onBuyTickets,
  onCancelTicket,
  onClearAllTickets,
  onStartLiveRace,
  onSkipInstantRace,
}) => {
  const [betType, setBetType] = useState<BetType>('win');
  const [betMode, setBetMode] = useState<BetMode>('normal');
  const [axisId, setAxisId] = useState<number | null>(null);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [stakePerComboMan, setStakePerComboMan] = useState<number>(5);

  const entryById = useMemo(() => {
    const m = new Map<number, RaceEntry>();
    state.currentField.forEach((e) => m.set(e.id, e));
    return m;
  }, [state.currentField]);

  const isSingleType = betType === 'win' || betType === 'place';

  const handleChangeBetType = (nextType: BetType) => {
    setBetType(nextType);
    if ((nextType === 'win' || nextType === 'place') && betMode === 'nagashi') {
      setBetMode('normal');
    }
  };

  const handleToggleMark = (horseId: number) => {
    if (betMode === 'normal') {
      if (isSingleType) {
        setSelectedIds(selectedIds[0] === horseId ? [] : [horseId]);
      } else {
        if (selectedIds.includes(horseId)) {
          setSelectedIds(selectedIds.filter((id) => id !== horseId));
        } else if (selectedIds.length >= 2) {
          setSelectedIds([selectedIds[1], horseId]);
        } else {
          setSelectedIds([...selectedIds, horseId]);
        }
      }
      return;
    }

    if (betMode === 'nagashi') {
      if (axisId === horseId) {
        setAxisId(null);
        return;
      }
      if (axisId === null) {
        setAxisId(horseId);
        setSelectedIds((prev) => prev.filter((id) => id !== horseId));
        return;
      }
    }

    setSelectedIds((prev) =>
      prev.includes(horseId) ? prev.filter((id) => id !== horseId) : [...prev, horseId],
    );
  };

  const expandedCombos = useMemo(
    () => expandMarksheetCombinations(betType, betMode, axisId, selectedIds),
    [betType, betMode, axisId, selectedIds],
  );

  const comboPreviews = useMemo(() => {
    return expandedCombos.map((ids) => {
      if (ids.length === 1) {
        const h = entryById.get(ids[0])!;
        if (betType === 'win') {
          const yen100 = Math.round(h.winOdds * 10) * 10;
          return {
            ids,
            label: `${h.waku}番 ${h.name.slice(0, 7)}`,
            oddsText: `${h.winOdds.toFixed(1)}倍 (100円→${yen100.toLocaleString()}円)`,
            estReturnMan: Math.round((stakePerComboMan * yen100) / 100),
          };
        }
        const mid = Number(((h.placeMinOdds + h.placeMaxOdds) * 0.5).toFixed(1));
        const yen100 = Math.round(mid * 10) * 10;
        return {
          ids,
          label: `${h.waku}番 ${h.name.slice(0, 7)}`,
          oddsText: `${h.placeMinOdds.toFixed(1)}〜${h.placeMaxOdds.toFixed(1)}倍`,
          estReturnMan: Math.round((stakePerComboMan * yen100) / 100),
        };
      }

      const hA = entryById.get(ids[0])!;
      const hB = entryById.get(ids[1])!;
      const pairWaku = [hA.waku, hB.waku].sort((a, b) => a - b).join('-');
      if (betType === 'quinella') {
        const qOdds = calcQuinellaOdds(hA, hB);
        const yen100 = Math.round(qOdds * 10) * 10;
        return {
          ids,
          label: `馬連 ${pairWaku}`,
          oddsText: `${qOdds.toFixed(1)}倍 (100円→${yen100.toLocaleString()}円)`,
          estReturnMan: Math.round((stakePerComboMan * yen100) / 100),
        };
      }
      const wOdds = calcWideOdds(hA, hB);
      const yen100 = Math.round(wOdds.mid * 10) * 10;
      return {
        ids,
        label: `ワイド ${pairWaku}`,
        oddsText: `${wOdds.min.toFixed(1)}〜${wOdds.max.toFixed(1)}倍`,
        estReturnMan: Math.round((stakePerComboMan * yen100) / 100),
      };
    });
  }, [expandedCombos, entryById, betType, stakePerComboMan]);

  // 人気上位4頭の馬連オッズ早見
  const topPopPairs = useMemo(() => {
    const top = [...state.currentField].sort((a, b) => a.popularity - b.popularity).slice(0, 4);
    const list: { pair: string; qOdds: number; wMin: number; wMax: number }[] = [];
    for (let i = 0; i < top.length; i++) {
      for (let j = i + 1; j < top.length; j++) {
        const a = top[i];
        const b = top[j];
        const pair = [a.waku, b.waku].sort((x, y) => x - y).join('-');
        const qOdds = calcQuinellaOdds(a, b);
        const w = calcWideOdds(a, b);
        list.push({ pair, qOdds, wMin: w.min, wMax: w.max });
      }
    }
    return list;
  }, [state.currentField]);

  const MAX_RACE_BET_MAN = 1000;
  const alreadyBetMan = state.activeTickets.reduce((s, t) => s + t.stakeMan, 0);
  const remainingCapMan = Math.max(0, MAX_RACE_BET_MAN - alreadyBetMan);
  const totalOrderMan = expandedCombos.length * stakePerComboMan;
  const overCap = totalOrderMan > remainingCapMan;
  const canBetThisWeek = program.isScheduledMeeting && !state.meetingSettledThisWeek && !isRacing;
  const insider = useMemo(() => buildNpcInsiderReport(state), [state]);
  const raceDrama = useMemo(() => detectRaceDrama(state, program), [state, program]);
  const todayBias = useMemo(
    () => computeTodayTrackBias(state.course, state.turf, program.surface),
    [state.course, state.turf, program.surface],
  );
  const cvLabel = getCushionStatusLabel(state.turf.cushionValue);

  const handleConfirmPurchase = () => {
    if (!canBetThisWeek || expandedCombos.length === 0 || state.wallet < totalOrderMan || overCap) return;
    const now = Date.now();
    const created: BetTicket[] = expandedCombos.map((ids, idx) => ({
      id: `tk_${now}_${idx}`,
      type: betType,
      mode: betMode,
      horseIds: ids,
      stakeMan: stakePerComboMan,
    }));
    onBuyTickets(created);
    setSelectedIds([]);
    setAxisId(null);
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 12 }}>
      {/* 左：レーシングプログラム出馬表 ＆ JRA準拠オッズ */}
      <div className="program-sheet" style={{ marginBottom: 0 }}>
        <div className="sheet-header">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span className={`grade-badge grade-${program.grade} mono`}>{program.gradeLabel}</span>
              <h2 className="sheet-title">{program.name}</h2>
              <span className="mono" style={{ fontSize: 12, fontWeight: 800, color: '#14532d' }}>
                {program.surface === 'dirt' ? 'ダート' : '芝'}
                {program.distance}m（{state.course.direction === 'right' ? '右回り' : '左回り'}・直線{state.course.straightLength}m）
              </span>
              {raceDrama.badgeText && (
                <span className="tag-pill" style={{ background: '#991b1b', color: '#fef08a', border: '1px solid #facc15' }}>
                  {raceDrama.badgeText}
                </span>
              )}
            </div>
            <div style={{ fontSize: 11, color: '#4e5a53', marginTop: 3 }}>
              馬場状態: {state.turf.going}（{state.turf.railCourse}コース / CV {state.turf.cushionValue}・{cvLabel}）｜{' '}
              <strong style={{ color: '#14532d' }}>本日のバイアス：{todayBias.label}</strong>（{todayBias.detail}）
            </div>
          </div>

          {program.isScheduledMeeting && !state.meetingSettledThisWeek && (
            <div style={{ display: 'flex', gap: 6 }}>
              <button type="button" className="btn btn-brass" disabled={isRacing} onClick={onStartLiveRace}>
                🏁 ライブ中継で発走
              </button>
              <button type="button" className="btn btn-turf" disabled={isRacing} onClick={onSkipInstantRace}>
                ⏭ スキップ決着
              </button>
            </div>
          )}
        </div>

        {state.npcs.jockey.intimacyLv >= 2 && (
          <div
            style={{
              marginBottom: 8,
              padding: '7px 10px',
              background: '#0d2217',
              color: '#eef8f2',
              border: '1px solid #c49d40',
              fontSize: 11,
            }}
          >
            <strong style={{ color: '#fde68a' }}>🎙 蒼井騎手（親密度Lv.{state.npcs.jockey.intimacyLv}）パドック本音リーク：</strong>
            {insider.jockeyLeak}
          </div>
        )}

        {/* スマホ専用：netkeiba風 2行コンパクト馬カードリスト（タップで馬券軸/相手選択） */}
        <div className="mobile-only mobile-horse-list">
          {state.currentField.map((entry) => {
            const ws = WAKU_STYLES[entry.waku] ?? WAKU_STYLES[1];
            const form = formatFormBadge(entry.dailyForm);
            const isAxis = betMode === 'nagashi' && axisId === entry.id;
            const isMarked = selectedIds.includes(entry.id);
            return (
              <div
                key={entry.id}
                className={`mobile-horse-card ${isAxis ? 'is-axis' : isMarked ? 'is-marked' : ''}`}
                style={{ borderLeft: `5px solid ${entry.waku === 1 ? '#94a3b8' : ws.bg}` }}
                onClick={() => canBetThisWeek && handleToggleMark(entry.id)}
                role={canBetThisWeek ? 'button' : undefined}
              >
                <div className="mobile-hc-row1">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, minWidth: 0 }}>
                    <span
                      className="mono"
                      style={{
                        width: 20,
                        height: 20,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 900,
                        fontSize: 11,
                        background: ws.bg,
                        color: ws.fg,
                        border: ws.border,
                        flexShrink: 0,
                      }}
                    >
                      {entry.waku}
                    </span>
                    {entry.mark && (
                      <span style={{ color: '#b41e1e', fontWeight: 900, fontSize: 12, flexShrink: 0 }}>
                        {entry.mark}
                      </span>
                    )}
                    <span style={{ fontWeight: 900, fontSize: 13, color: '#111827', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {entry.name}
                    </span>
                  </div>
                  <div className="mono" style={{ display: 'flex', alignItems: 'baseline', gap: 6, flexShrink: 0 }}>
                    <strong style={{ fontSize: 13.5, color: entry.winOdds < 10 ? '#b41e1e' : '#111827' }}>
                      {entry.winOdds.toFixed(1)}倍
                    </strong>
                    <span style={{ fontSize: 10, color: '#64748b' }}>
                      複{entry.placeMinOdds.toFixed(1)}-{entry.placeMaxOdds.toFixed(1)}
                    </span>
                  </div>
                </div>

                <div className="mobile-hc-row2">
                  <span className="mono" style={{ color: '#334155' }}>
                    {entry.style}・{entry.bestDistance}m ／ {entry.jockey}
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
                    <strong style={{ color: form.color, fontSize: 10.5 }}>{form.text}</strong>
                    {canBetThisWeek && (
                      <span
                        className="mono"
                        style={{
                          padding: '1px 7px',
                          borderRadius: 999,
                          fontSize: 10,
                          fontWeight: 900,
                          background: isAxis ? '#b41e1e' : isMarked ? '#15803d' : '#e2e8f0',
                          color: isAxis || isMarked ? '#ffffff' : '#334155',
                        }}
                      >
                        {isAxis ? '軸' : isMarked ? '選択中' : '選択'}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="desktop-only" style={{ overflowX: 'auto' }}>
          <table className="jra-table">
            <thead>
              <tr>
                <th style={{ width: 40, textAlign: 'center' }}>枠</th>
                <th style={{ width: 32, textAlign: 'center' }}>印</th>
                <th>馬名 / 気配</th>
                <th>脚質・適距離</th>
                <th>騎手</th>
                <th style={{ textAlign: 'right' }}>単勝(100円)</th>
                <th style={{ textAlign: 'right' }}>複勝</th>
                {canBetThisWeek && <th style={{ width: 52, textAlign: 'center' }}>マーク</th>}
              </tr>
            </thead>
            <tbody>
              {state.currentField.map((entry) => {
                const ws = WAKU_STYLES[entry.waku] ?? WAKU_STYLES[1];
                const form = formatFormBadge(entry.dailyForm);
                const isAxis = betMode === 'nagashi' && axisId === entry.id;
                const isMarked = selectedIds.includes(entry.id);
                const winYen100 = Math.round(entry.winOdds * 10) * 10;

                return (
                  <tr
                    key={entry.id}
                    style={{
                      background: isAxis ? '#fef2f2' : isMarked ? '#ecfdf5' : undefined,
                    }}
                  >
                    <td style={{ textAlign: 'center' }}>
                      <span
                        className="mono"
                        style={{
                          display: 'inline-flex',
                          width: 22,
                          height: 22,
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontWeight: 900,
                          background: ws.bg,
                          color: ws.fg,
                          border: ws.border,
                        }}
                      >
                        {entry.waku}
                      </span>
                    </td>
                    <td style={{ textAlign: 'center', fontWeight: 900, color: '#b41e1e' }}>{entry.mark}</td>
                    <td>
                      <div style={{ fontWeight: 900 }}>{entry.name}</div>
                      <div style={{ fontSize: 10 }}>
                        <span style={{ color: '#64748b' }}>{entry.sexAge}</span>{' '}
                        <strong style={{ color: form.color }}>{form.text}</strong>
                      </div>
                    </td>
                    <td className="mono" style={{ fontSize: 11 }}>
                      {entry.style} / {entry.bestDistance}m
                    </td>
                    <td style={{ fontSize: 11 }}>{entry.jockey}</td>
                    <td style={{ textAlign: 'right' }} className="mono">
                      <div style={{ fontWeight: 900, color: entry.winOdds < 10 ? '#b41e1e' : '#161c18' }}>
                        {entry.winOdds.toFixed(1)}倍
                      </div>
                      <div style={{ fontSize: 10, color: '#475569' }}>{winYen100.toLocaleString()}円</div>
                    </td>
                    <td className="mono" style={{ textAlign: 'right', fontSize: 11 }}>
                      {entry.placeMinOdds.toFixed(1)}-{entry.placeMaxOdds.toFixed(1)}
                    </td>
                    {canBetThisWeek && (
                      <td style={{ textAlign: 'center' }}>
                        <button
                          type="button"
                          onClick={() => handleToggleMark(entry.id)}
                          className="mono"
                          style={{
                            width: 34,
                            height: 24,
                            borderRadius: 999,
                            border: isAxis ? '2px solid #b41e1e' : '1.5px solid #165b33',
                            background: isAxis ? '#b41e1e' : isMarked ? '#165b33' : '#ffffff',
                            color: isAxis || isMarked ? '#ffffff' : '#165b33',
                            fontWeight: 900,
                            fontSize: 11,
                            cursor: 'pointer',
                          }}
                        >
                          {isAxis ? '軸' : isMarked ? '●' : entry.waku}
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* 上位人気 馬連・ワイド 100円単位オッズ早見表 */}
        <div style={{ marginTop: 10, background: '#ffffff', border: '1px solid #c5bca7', padding: 9 }}>
          <div style={{ fontSize: 11, fontWeight: 900, color: '#123c27', marginBottom: 6 }}>
            📊 人気上位 馬連・ワイド予想オッズ（100円あたり想定払戻）
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 6, fontSize: 11 }}>
            {topPopPairs.map((item) => (
              <div
                key={item.pair}
                className="mono"
                style={{
                  background: '#f7f4ec',
                  border: '1px solid #d5cebd',
                  padding: '4px 7px',
                  display: 'flex',
                  justifyContent: 'space-between',
                }}
              >
                <strong>[{item.pair}]</strong>
                <span>
                  馬連 {item.qOdds} ({Math.round(item.qOdds * 10) * 10}円)
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 右：重賞限定 JRA緑枠マークシート投票カード */}
      <div
        style={{
          background: '#fffdf7',
          border: '2px solid #165b33',
          boxShadow: '3px 3px 0 #070d0a',
          padding: 14,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              paddingBottom: 8,
              borderBottom: '2px solid #165b33',
            }}
          >
            <div>
              <div className="mono" style={{ fontSize: 10, color: '#165b33', fontWeight: 800 }}>
                JRA MARKSHEET BETTING CARD
              </div>
              <h3 style={{ margin: 0, fontSize: 15, fontWeight: 900, color: '#103b22' }}>
                重賞限定 オーナー私財投票
              </h3>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 10, color: '#475569' }}>投票可能私財</div>
              <div className="mono" style={{ fontSize: 15, fontWeight: 900, color: '#1e3a8a' }}>
                {formatManYen(state.wallet)}
              </div>
            </div>
          </div>

          {!program.isScheduledMeeting ? (
            <div style={{ background: '#f1f5f9', border: '1px solid #94a3b8', padding: 14, fontSize: 12 }}>
              今週は休催週のため馬券発売はありません。下部バーの「▶ 次の開催日」または「🏆 次の重賞日」で進行してください。
            </div>
          ) : state.meetingSettledThisWeek ? (
            <div style={{ background: '#f1f5f9', border: '1px solid #94a3b8', padding: 14, fontSize: 12 }}>
              今週のレースは確定済みです。次の開催日にオーナー私財で馬券を購入できます。
            </div>
          ) : (
            <>
              <div
                style={{
                  padding: '6px 10px',
                  background: program.isGraded ? '#fef3c7' : '#ecfdf5',
                  border: program.isGraded ? '1.5px solid #d97706' : '1px solid #86efac',
                  fontSize: 11,
                  fontWeight: 800,
                  color: program.isGraded ? '#92400e' : '#14532d',
                  display: 'flex',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 4,
                }}
              >
                <span>
                  {program.isGraded
                    ? `🏆 ${program.gradeLabel} 重賞特別発売中（全国注目度・配当期待UP！）`
                    : `🎫 ${program.gradeLabel} 特別競走マークシート発売中`}
                </span>
                <span className="mono">
                  1R上限 ¥1,000万（残枠 {formatManYen(remainingCapMan)}）
                </span>
              </div>
              {/* 1. 式別 */}
              <div>
                <div style={{ fontSize: 11, fontWeight: 800, color: '#165b33', marginBottom: 4 }}>
                  1. 式別（単勝 / 複勝 / 馬連 / ワイド）
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 5 }}>
                  {(['win', 'place', 'quinella', 'wide'] as BetType[]).map((bt) => (
                    <button
                      key={bt}
                      type="button"
                      onClick={() => handleChangeBetType(bt)}
                      className="btn"
                      style={{
                        background: betType === bt ? '#165b33' : '#ffffff',
                        color: betType === bt ? '#ffffff' : '#165b33',
                        borderColor: '#165b33',
                      }}
                    >
                      {BET_TYPE_LABELS[bt]}
                    </button>
                  ))}
                </div>
              </div>

              {/* 2. 買い方 */}
              <div>
                <div style={{ fontSize: 11, fontWeight: 800, color: '#165b33', marginBottom: 4 }}>
                  2. 買い方（通常 / ボックス / 流し）
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 5 }}>
                  {(['normal', 'box', 'nagashi'] as BetMode[]).map((bm) => {
                    const disabled = isSingleType && bm === 'nagashi';
                    return (
                      <button
                        key={bm}
                        type="button"
                        disabled={disabled}
                        onClick={() => {
                          setBetMode(bm);
                          setSelectedIds([]);
                          setAxisId(null);
                        }}
                        className="btn"
                        style={{
                          background: betMode === bm ? '#165b33' : '#ffffff',
                          color: betMode === bm ? '#ffffff' : '#165b33',
                          borderColor: '#165b33',
                        }}
                      >
                        {BET_MODE_LABELS[bm]}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3. 馬番マーク欄 */}
              <div style={{ background: '#f3f8f4', border: '1px solid #9dc3ad', padding: 9 }}>
                {betMode === 'nagashi' && !isSingleType ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div>
                      <div style={{ fontSize: 11, fontWeight: 800, color: '#b41e1e', marginBottom: 4 }}>
                        軸馬（1頭マーク）：
                      </div>
                      <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                        {state.currentField.map((e) => {
                          const active = axisId === e.id;
                          return (
                            <button
                              key={e.id}
                              type="button"
                              onClick={() => {
                                setAxisId(active ? null : e.id);
                                setSelectedIds((prev) => prev.filter((x) => x !== e.id));
                              }}
                              className="mono"
                              style={{
                                width: 34,
                                height: 26,
                                borderRadius: 999,
                                border: '1.5px solid #b41e1e',
                                background: active ? '#b41e1e' : '#ffffff',
                                color: active ? '#ffffff' : '#b41e1e',
                                fontWeight: 900,
                                cursor: 'pointer',
                              }}
                            >
                              {e.waku}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <div style={{ fontSize: 11, fontWeight: 800, color: '#165b33', marginBottom: 4 }}>
                        相手（複数マーク可）：
                      </div>
                      <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                        {state.currentField.map((e) => {
                          const isAxisHere = axisId === e.id;
                          const active = selectedIds.includes(e.id);
                          return (
                            <button
                              key={e.id}
                              type="button"
                              disabled={isAxisHere}
                              onClick={() =>
                                setSelectedIds((prev) =>
                                  prev.includes(e.id) ? prev.filter((x) => x !== e.id) : [...prev, e.id],
                                )
                              }
                              className="mono"
                              style={{
                                width: 34,
                                height: 26,
                                borderRadius: 999,
                                border: '1.5px solid #165b33',
                                background: active ? '#165b33' : '#ffffff',
                                color: active ? '#ffffff' : '#165b33',
                                opacity: isAxisHere ? 0.3 : 1,
                                fontWeight: 900,
                                cursor: isAxisHere ? 'not-allowed' : 'pointer',
                              }}
                            >
                              {e.waku}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div>
                    <div style={{ fontSize: 11, fontWeight: 800, color: '#165b33', marginBottom: 5 }}>
                      馬番マーク（{betMode === 'box' ? '2頭以上を自由にマーク' : isSingleType ? '1頭をマーク' : '2頭をマーク'}）：
                    </div>
                    <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                      {state.currentField.map((e) => {
                        const active = selectedIds.includes(e.id);
                        return (
                          <button
                            key={e.id}
                            type="button"
                            onClick={() => handleToggleMark(e.id)}
                            className="mono"
                            style={{
                              width: 34,
                              height: 26,
                              borderRadius: 999,
                              border: '1.5px solid #165b33',
                              background: active ? '#165b33' : '#ffffff',
                              color: active ? '#ffffff' : '#165b33',
                              fontWeight: 900,
                              cursor: 'pointer',
                            }}
                          >
                            {e.waku}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* 4. 1点あたり購入額（+1万 / +10万 / +100万 / 上限¥1,000万） */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11, fontWeight: 800, color: '#165b33', marginBottom: 4 }}>
                  <span>3. 1点あたりの購入額（現在：{formatManYen(stakePerComboMan)}）</span>
                  <button
                    type="button"
                    className="btn btn-outline mono"
                    style={{ minHeight: 22, padding: '1px 7px', fontSize: 10 }}
                    onClick={() => setStakePerComboMan(1)}
                  >
                    ¥1万に戻す
                  </button>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 }}>
                  {([1, 10, 100] as const).map((delta) => (
                    <button
                      key={delta}
                      type="button"
                      onClick={() => {
                        const maxPerCombo = Math.max(1, Math.floor(Math.min(state.wallet, remainingCapMan) / Math.max(1, expandedCombos.length || 1)));
                        setStakePerComboMan((cur) => Math.min(maxPerCombo, Math.min(1000, cur + delta)));
                      }}
                      className="btn mono"
                      style={{
                        padding: '6px 2px',
                        fontSize: 11,
                        background: '#ffffff',
                        color: '#165b33',
                        borderColor: '#165b33',
                      }}
                    >
                      +¥{delta}万
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      const combos = Math.max(1, expandedCombos.length || 1);
                      const maxTotal = Math.min(state.wallet, remainingCapMan);
                      setStakePerComboMan(Math.max(1, Math.floor(maxTotal / combos)));
                    }}
                    className="btn btn-brass mono"
                    style={{ padding: '6px 2px', fontSize: 10.5 }}
                  >
                    上限(¥1,000万)
                  </button>
                </div>
              </div>

              {/* 5. 展開買い目＆想定払戻プレビュー */}
              <div style={{ background: '#f7f4eb', border: '1px solid #c5bca7', padding: 9, fontSize: 11 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 900, color: '#165b33', marginBottom: 4 }}>
                  <span>展開買い目プレビュー</span>
                  <span className="mono">
                    {expandedCombos.length}点 / 合計 {formatManYen(totalOrderMan)} ({(totalOrderMan * 100).toLocaleString()}口)
                  </span>
                </div>
                {comboPreviews.length === 0 ? (
                  <div style={{ color: '#64748b' }}>馬番をマークすると100円単位オッズと想定払戻が表示されます。</div>
                ) : (
                  <div style={{ maxHeight: 110, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 3 }}>
                    {comboPreviews.map((cp, idx) => (
                      <div key={idx} className="mono" style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <strong>{cp.label}</strong>
                        <span>
                          {cp.oddsText} → 想定 {formatManYen(cp.estReturnMan)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                className="btn btn-brass"
                style={{ width: '100%', padding: '10px 14px', fontSize: 13 }}
                disabled={expandedCombos.length === 0 || state.wallet < totalOrderMan || overCap}
                onClick={handleConfirmPurchase}
              >
                {overCap
                  ? `1レース購入上限（¥1,000万）を超過しています（残枠 ${formatManYen(remainingCapMan)}）`
                  : state.wallet < totalOrderMan
                    ? `オーナー私財が不足しています（必要 ${formatManYen(totalOrderMan)}）`
                    : `✓ マークシートを確定・購入する（${expandedCombos.length}点 / ${formatManYen(totalOrderMan)}）`}
              </button>
            </>
          )}

          {/* 購入済み馬券一覧 */}
          <div style={{ borderTop: '1px solid #c5bca7', paddingTop: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <strong style={{ fontSize: 12, color: '#165b33' }}>
                購入済み馬券（{state.activeTickets.length}点）
              </strong>
              {state.activeTickets.length > 0 && !isRacing && !state.meetingSettledThisWeek && (
                <button
                  type="button"
                  onClick={onClearAllTickets}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#b41e1e',
                    fontSize: 11,
                    fontWeight: 800,
                    textDecoration: 'underline',
                    cursor: 'pointer',
                  }}
                >
                  すべて取消・返金
                </button>
              )}
            </div>

            {state.activeTickets.length === 0 ? (
              <div style={{ fontSize: 11, color: '#64748b' }}>現在購入済みの馬券はありません。</div>
            ) : (
              <div style={{ maxHeight: 145, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 4 }}>
                {state.activeTickets.map((tk) => {
                  const labelWaku = tk.horseIds
                    .map((id) => entryById.get(id)?.waku ?? '?')
                    .join(tk.horseIds.length > 1 ? '-' : '');
                  return (
                    <div
                      key={tk.id}
                      className="mono"
                      style={{
                        background: '#ffffff',
                        border: '1px solid #cbd5e1',
                        padding: '4px 8px',
                        fontSize: 11,
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <span>
                        <strong>[{BET_TYPE_LABELS[tk.type]}]</strong> 馬番 {labelWaku} — {formatManYen(tk.stakeMan)}
                      </span>
                      {!isRacing && !state.meetingSettledThisWeek && (
                        <button
                          type="button"
                          onClick={() => onCancelTicket(tk.id)}
                          style={{
                            background: 'none',
                            border: 'none',
                            color: '#b41e1e',
                            fontWeight: 800,
                            cursor: 'pointer',
                          }}
                        >
                          ×
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
