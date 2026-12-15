import React, { useState } from 'react';
import { EXISTING_CALENDAR } from '../data/presetsAndMaster';
import { isTrialConditionMet } from '../engine/economyEngine';
import { checkAltGiEligibility, evaluateG2TrialSynergy, findScheduleConflict } from '../engine/programEngine';
import type { CustomGradedRace, GameState, GradedSlotKey } from '../types/game';
import { formatManYen } from './PersistentHudAndNav';

interface AnnualProgramBoardProps {
  state: GameState;
  onOpenCreator: (slotKey: GradedSlotKey) => void;
  onQuickMoveGraded: (slotKey: GradedSlotKey, month: number, week: 1 | 2 | 3 | 4) => void;
  onAutoRecommendGraded: (slotKey: GradedSlotKey) => void;
  onToggleRegularWeek: (week: 1 | 2 | 3 | 4) => void;
  onRespondAltGi: (accept: boolean) => void;
}

const SLOT_ORDER: GradedSlotKey[] = ['slot_g3_1', 'slot_g3_2', 'slot_g2_1', 'slot_g2_2', 'slot_g1', 'slot_intl'];

const AGE_GROUP_LABELS: Record<CustomGradedRace['ageGroup'], string> = {
  '2yo': '2歳',
  '3yo': '3歳',
  '3yo_plus': '3歳以上',
};

export const AnnualProgramBoard: React.FC<AnnualProgramBoardProps> = ({
  state,
  onOpenCreator,
  onQuickMoveGraded,
  onAutoRecommendGraded,
  onToggleRegularWeek,
  onRespondAltGi,
}) => {
  const [quickAssignSlot, setQuickAssignSlot] = useState<GradedSlotKey | null>(null);
  const [mobileSeason, setMobileSeason] = useState<'春' | '夏' | '秋' | '冬'>(() =>
    state.month >= 3 && state.month <= 5
      ? '春'
      : state.month >= 6 && state.month <= 8
        ? '夏'
        : state.month >= 9 && state.month <= 11
          ? '秋'
          : '冬',
  );
  const altEligibility = checkAltGiEligibility(state);

  const findGradedAt = (month: number, week: 1 | 2 | 3 | 4): CustomGradedRace | null => {
    for (const sk of SLOT_ORDER) {
      const r = state.customRaces[sk];
      // 認定スコア未到達の重賞枠はカレンダー上に配置・表示しない
      if (r.created && state.accreditation.total >= r.unlockScore && r.month === month && r.week === week) {
        return r;
      }
    }
    return null;
  };

  return (
    <div>
      {/* 1. 他場改修に伴う「代替GI開催」オファーパネル */}
      {state.altGiOffer ? (
        <div
          className="program-sheet"
          style={{
            background: '#13261b',
            color: '#f3efe4',
            borderColor: '#c49d40',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <div>
              <div className="mono" style={{ fontSize: 10, color: '#fde68a', letterSpacing: '0.08em' }}>
                SPECIAL JRA RENOVATION REPLACEMENT GI OFFER
              </div>
              <h2 style={{ margin: '3px 0 4px', fontSize: 15, fontWeight: 900, color: '#ffffff' }}>
                🏆 他場改修工事に伴う代替GI開催オファー：「{state.altGiOffer.raceName}」
              </h2>
              <div style={{ fontSize: 12, color: '#bbf7d0' }}>
                指定日程: {state.altGiOffer.month}月 第{state.altGiOffer.week}週 /{' '}
                {state.altGiOffer.surface === 'dirt' ? 'ダート' : '芝'}
                {state.altGiOffer.distance}m / 特別誘致ボーナス:{' '}
                <strong className="mono" style={{ color: '#fde68a' }}>
                  +{formatManYen(state.altGiOffer.bonusRevenue)}
                </strong>
              </div>
              {!altEligibility.eligible && !state.altGiOffer.accepted && (
                <div style={{ fontSize: 11, color: '#fca5a5', marginTop: 4 }}>
                  引き受け不足条件: {altEligibility.reasons.join(' / ')}
                </div>
              )}
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              {state.altGiOffer.accepted ? (
                <span className="tag-pill" style={{ background: '#c49d40', color: '#08140d', padding: '6px 12px', fontSize: 12 }}>
                  ✓ 代替GI開催 引き受け確定済
                </span>
              ) : (
                <>
                  <button
                    type="button"
                    className="btn btn-brass"
                    disabled={!altEligibility.eligible}
                    onClick={() => onRespondAltGi(true)}
                  >
                    代替GIを引き受ける
                  </button>
                  <button type="button" className="btn btn-turf" onClick={() => onRespondAltGi(false)}>
                    今回は見送る
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="program-sheet" style={{ padding: '10px 14px', background: '#eae5d7' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 6, fontSize: 12 }}>
            <div>
              <strong>🏛 代替GI開催イベント状況：</strong>{' '}
              現在は他場改修オファー待機中です（認定850pt以上・芝傷み45%以下・メインスタンドLv.2以上で偶数年初頭等に受諾可能）。
            </div>
            <span className="mono" style={{ fontSize: 11, color: altEligibility.eligible ? '#15803d' : '#64748b', fontWeight: 800 }}>
              {altEligibility.eligible ? '✓ 施設・馬場基準クリア済' : '基準未達（認定・芝・スタンド整備で解放）'}
            </span>
          </div>
        </div>
      )}

      {/* 2. オリジナル冠重賞 最大6枠クリエイト＆配置コントロール */}
      <div className="program-sheet">
        <div className="sheet-header">
          <div>
            <h2 className="sheet-title">創設オリジナル重賞 最大6枠（2歳・3歳・古馬 / 自由命名・距離1000〜3600m）</h2>
            <div style={{ fontSize: 11, color: '#4e5a53', marginTop: 2 }}>
              認定スコアで順次解放（150/280/400/520/650/850pt）。創設後は名称・距離・世代変更を¥300万でいつでも編集できます。
            </div>
          </div>
          {quickAssignSlot && (
            <button type="button" className="btn btn-crimson" onClick={() => setQuickAssignSlot(null)}>
              移動モード解除（選択中: {state.customRaces[quickAssignSlot].gradeLabel}）
            </button>
          )}
        </div>

        <div className="grid-4">
          {SLOT_ORDER.map((sk) => {
            const r = state.customRaces[sk];
            const unlocked = state.accreditation.total >= r.unlockScore;
            const cal = EXISTING_CALENDAR.find((c) => c.month === r.month) ?? EXISTING_CALENDAR[0];
            const isClash = r.week === cal.busyWeek;
            const isOpenWin = r.week === cal.recommendedWeek;
            const trial = isTrialConditionMet(r);
            const exactTrial = evaluateG2TrialSynergy(r);
            const isMoving = quickAssignSlot === sk;

            return (
              <div
                key={sk}
                className="white-card"
                style={{
                  border: isMoving ? '2px solid #b41e1e' : unlocked ? '2px solid #15803d' : '1px dashed #94a3b8',
                  background: unlocked ? '#fffdf8' : '#ece9e0',
                  opacity: unlocked ? 1 : 0.85,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: 8,
                }}
              >
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className={`grade-badge grade-${r.grade} mono`}>{r.gradeLabel}</span>
                    <span
                      className="mono"
                      style={{
                        fontSize: 11,
                        fontWeight: 900,
                        color: unlocked ? '#15803d' : '#b41e1e',
                      }}
                    >
                      {unlocked ? '✓ 開催認定済' : `🔒 認定${r.unlockScore}ptで解放`}
                    </span>
                  </div>

                  {unlocked ? (
                    <>
                      <div style={{ fontWeight: 900, fontSize: 14, marginTop: 6, color: '#103320' }}>
                        {r.name}{' '}
                        <span className="tag-pill" style={{ background: '#0f172a', color: '#fde68a', fontSize: 10 }}>
                          {AGE_GROUP_LABELS[r.ageGroup ?? '3yo_plus']}
                        </span>
                        {!r.created && (
                          <span className="tag-pill" style={{ background: '#991b1b', color: '#ffffff', fontSize: 10, marginLeft: 4 }}>
                            未創設（{formatManYen(r.creationCostMan)}）
                          </span>
                        )}
                      </div>
                      <div className="mono" style={{ fontSize: 12, fontWeight: 700, color: '#1e293b', marginTop: 3 }}>
                        {r.month}月 第{r.week}週 / {r.surface === 'dirt' ? 'ダート' : '芝'}
                        {r.distance}m
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
                        {trial && (
                          <span
                            className="tag-pill"
                            style={{ background: '#1e3a8a', color: '#fde68a', fontSize: 10 }}
                            title={exactTrial.targetGiName ? `${exactTrial.targetGiName}の${exactTrial.weeksBefore}週前トライアル` : undefined}
                          >
                            ★{exactTrial.targetGiName ? `${exactTrial.targetGiName} ` : 'GI'}前哨戦ボーナス(+20%・有力馬UP)
                          </span>
                        )}
                        {isOpenWin && (
                          <span className="tag-pill" style={{ background: '#dcfce7', color: '#14532d', fontSize: 10 }}>
                            ◎空き週好機(+8%)
                          </span>
                        )}
                        {isClash && (
                          <span className="tag-pill" style={{ background: '#fee2e2', color: '#991b1b', fontSize: 10 }}>
                            ▲裏開催(-16%)
                          </span>
                        )}
                      </div>
                    </>
                  ) : (
                    <div style={{ marginTop: 8, fontSize: 11, color: '#475569', lineHeight: 1.5 }}>
                      <strong>🔒 未解放（未配置）</strong>
                      <br />
                      JRA認定スコアが <strong className="mono">{r.unlockScore}pt</strong> に到達すると解放され、名称・距離・開催週を自由に編成できます（あと{' '}
                      <strong className="mono">{Math.max(0, r.unlockScore - state.accreditation.total)}pt</strong>）。
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  <div style={{ display: 'flex', gap: 5 }}>
                    <button
                      type="button"
                      className="btn btn-turf"
                      style={{ flex: 1, padding: '5px 8px', fontSize: 11 }}
                      disabled={!unlocked}
                      onClick={() => onOpenCreator(sk)}
                    >
                      {unlocked ? '✎ 条件・名称編集' : `🔒 ${r.unlockScore}pt待ち`}
                    </button>
                    <button
                      type="button"
                      className={`btn ${isMoving ? 'btn-crimson' : 'btn-outline'}`}
                      style={{ padding: '5px 8px', fontSize: 11 }}
                      disabled={!unlocked}
                      onClick={() => setQuickAssignSlot(isMoving ? null : sk)}
                    >
                      {isMoving ? '週を選択中' : '日程移動'}
                    </button>
                  </div>
                  <button
                    type="button"
                    className="btn btn-brass"
                    style={{ width: '100%', minHeight: 28, padding: '4px 8px', fontSize: 11 }}
                    disabled={!unlocked}
                    onClick={() => onAutoRecommendGraded(sk)}
                    title={r.grade === 'G2' ? '主要GIの3〜4週前（前哨戦+24%）または空き週へ自動配置します' : '全国カレンダーの空き週（売上+8%）へ自動配置します'}
                  >
                    ✨ おすすめ配置（{r.grade === 'G2' ? 'GI前哨戦/空き週' : '空き週'}を自動選択）
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. 12ヶ月×4週 年間番組編成ボード */}
      <div className="program-sheet">
        <div className="sheet-header">
          <div>
            <h2 className="sheet-title">12ヶ月・年間番組編成ボード（空き週・裏開催・GIトライアル戦略）</h2>
            <div style={{ fontSize: 11, color: '#4e5a53', marginTop: 2 }}>
              各月の通常開催週も調整可能です（開催を増やすと売上機会が増える一方、連続開催で芝傷みが進行します）。
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', fontSize: 11 }}>
            <span style={{ fontWeight: 800, color: '#103320' }}>毎月の通常開催週：</span>
            {([1, 2, 3, 4] as const).map((wk) => {
              const active = state.regularMeetingWeeks.includes(wk);
              return (
                <button
                  key={wk}
                  type="button"
                  onClick={() => onToggleRegularWeek(wk)}
                  className="btn mono"
                  style={{
                    minHeight: 28,
                    padding: '3px 9px',
                    fontSize: 11,
                    background: active ? '#123c27' : '#ffffff',
                    color: active ? '#fde68a' : '#334155',
                    borderColor: '#123c27',
                  }}
                >
                  {active ? '✓ ' : ''}第{wk}週
                </button>
              );
            })}
          </div>
        </div>

        {/* 初心者向けカレンダー簡易凡例 */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 10,
            background: '#eef4ef',
            border: '1px solid #b8cbbd',
            padding: '7px 10px',
            marginBottom: 10,
            fontSize: 11,
            color: '#1e293b',
          }}
        >
          <span>
            <strong style={{ color: '#15803d' }}>◎空き週（売上+8%）</strong>：他場大レースと被らない狙い目週
          </span>
          <span>
            <strong style={{ color: '#b91c1c' }}>▲裏開催（売上-16%）</strong>：全国主要GIと日程が重なる注意週
          </span>
          <span>
            <strong style={{ color: '#1d4ed8' }}>★前哨戦（売上+24%）</strong>：主要GIの3〜4週前に同条件GIIを配置すると発動
          </span>
        </div>

        {/* スマホ専用：春夏秋冬 季節セグメント切替（12ヶ月縦スクロール地獄を解消） */}
        <div className="mobile-only mobile-seg-bar">
          {(
            [
              { id: '春', label: '🌸 春(3-5月)' },
              { id: '夏', label: '🌻 夏(6-8月)' },
              { id: '秋', label: '🍁 秋(9-11月)' },
              { id: '冬', label: '❄️ 冬(12-2月)' },
            ] as const
          ).map((s) => (
            <button
              key={s.id}
              type="button"
              className={`mobile-seg-btn ${mobileSeason === s.id ? 'active' : ''}`}
              onClick={() => setMobileSeason(s.id)}
            >
              {s.label}
            </button>
          ))}
        </div>

        <div className="grid-3">
          {EXISTING_CALENDAR.map((cal) => {
            const isCurMonth = state.month === cal.month;
            const hideOnMobile = cal.season !== mobileSeason;
            return (
              <div
                key={cal.month}
                className={`white-card ${hideOnMobile ? 'mobile-seg-hidden' : ''}`}
                style={{
                  border: isCurMonth ? '2px solid #b41e1e' : '1px solid #c5bca7',
                  background: isCurMonth ? '#fffaf0' : '#ffffff',
                  padding: 10,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <div style={{ fontWeight: 900, fontSize: 13, color: '#103320' }}>
                    {cal.month}月（{cal.season}）
                    {isCurMonth && (
                      <span style={{ marginLeft: 5, fontSize: 10, color: '#b41e1e' }}>●現在月</span>
                    )}
                  </div>
                  <span className="mono" style={{ fontSize: 10, color: '#1e3a8a', fontWeight: 700 }}>
                    他場主要:第{cal.busyWeek}週
                  </span>
                </div>

                <div style={{ fontSize: 11, color: '#334155', marginBottom: 6 }}>
                  全国主要: <strong>{cal.majorRaceName}</strong>（{cal.majorSurface === 'dirt' ? 'ダ' : '芝'}
                  {cal.majorDistance}m）
                </div>

                {/* 第1週〜第4週 インタラクティブセル */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {([1, 2, 3, 4] as const).map((wk) => {
                    const isHereNow = isCurMonth && state.week === wk;
                    const graded = findGradedAt(cal.month, wk);
                    const isAltHere =
                      state.altGiOffer?.accepted &&
                      state.altGiOffer.month === cal.month &&
                      state.altGiOffer.week === wk;
                    const isRegular = state.regularMeetingWeeks.includes(wk);
                    const isBusy = cal.busyWeek === wk;
                    const isRec = cal.recommendedWeek === wk;

                    const canClickMove =
                      quickAssignSlot !== null &&
                      !findScheduleConflict(state.customRaces, quickAssignSlot, cal.month, wk);

                    return (
                      <div
                        key={wk}
                        onClick={() => {
                          if (quickAssignSlot && canClickMove) {
                            onQuickMoveGraded(quickAssignSlot, cal.month, wk);
                            setQuickAssignSlot(null);
                          } else if (graded && !quickAssignSlot) {
                            onOpenCreator(graded.slotKey);
                          }
                        }}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 6,
                          padding: '5px 7px',
                          fontSize: 11,
                          background: isHereNow
                            ? '#fef3c7'
                            : graded
                              ? '#ecfdf5'
                              : isBusy
                                ? '#fef2f2'
                                : isRec
                                  ? '#f0fdf4'
                                  : '#f8fafc',
                          border: isHereNow
                            ? '1.5px solid #d97706'
                            : canClickMove
                              ? '1.5px dashed #b41e1e'
                              : graded
                                ? '1px solid #15803d'
                                : '1px solid #e2e8f0',
                          cursor: canClickMove || graded ? 'pointer' : 'default',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 5, minWidth: 0 }}>
                          <span className="mono" style={{ fontWeight: 800, color: '#334155', flexShrink: 0 }}>
                            {wk}週
                          </span>

                          {isAltHere ? (
                            <span style={{ fontWeight: 900, color: '#7c2d12', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              🏆 代替GI {state.altGiOffer!.raceName}
                            </span>
                          ) : graded ? (
                            <span
                              style={{
                                fontWeight: 900,
                                color: state.accreditation.total >= graded.unlockScore ? '#14532d' : '#64748b',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              [{graded.gradeLabel}] {graded.name} ({graded.surface === 'dirt' ? 'ダ' : '芝'}
                              {graded.distance})
                            </span>
                          ) : isRegular ? (
                            <span style={{ color: '#1e293b', fontWeight: 700 }}>通常開催（特別/OP）</span>
                          ) : (
                            <span style={{ color: '#94a3b8' }}>休催・芝養生</span>
                          )}
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 3, flexShrink: 0, fontSize: 10 }}>
                          {graded && isTrialConditionMet(graded) && (
                            <span style={{ color: '#1d4ed8', fontWeight: 900 }}>★前哨戦</span>
                          )}
                          {isRec && <span style={{ color: '#15803d', fontWeight: 800 }}>◎空き週</span>}
                          {isBusy && <span style={{ color: '#b91c1c', fontWeight: 800 }}>▲裏開催</span>}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div style={{ fontSize: 10, color: '#526058', marginTop: 6, lineHeight: 1.35 }}>
                  {cal.strategicNote}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
