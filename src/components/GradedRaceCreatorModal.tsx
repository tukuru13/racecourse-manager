import React, { useEffect, useMemo, useRef, useState } from 'react';
import { EXISTING_CALENDAR } from '../data/presetsAndMaster';
import { isTrialConditionMet } from '../engine/economyEngine';
import {
  evaluateG2TrialSynergy,
  findScheduleConflict,
  generateGradedNameSuggestions,
  type RaceNameSuggestionCard,
} from '../engine/programEngine';
import { renderCourseBlueprint } from '../renderers/courseBlueprintRenderer';
import type { AgeGroup, CustomGradedRace, GameState, GradedSlotKey, SurfaceType } from '../types/game';
import { ModalPortal } from './ModalPortal';
import { formatManYen } from './PersistentHudAndNav';

interface GradedRaceCreatorModalProps {
  open: boolean;
  state: GameState;
  slotKey: GradedSlotKey;
  onSelectSlot: (slot: GradedSlotKey) => void;
  onSave: (slotKey: GradedSlotKey, updated: CustomGradedRace) => void;
  onClose: () => void;
}

const DISTANCES_100M = Array.from({ length: 27 }, (_, i) => 1000 + i * 100); // 1000m .. 3600m (100m刻み)
const SLOT_LIST: GradedSlotKey[] = ['slot_g3_1', 'slot_g3_2', 'slot_g2_1', 'slot_g2_2', 'slot_g1', 'slot_intl'];

const AGE_GROUP_OPTIONS: { id: AgeGroup; label: string; note: string }[] = [
  { id: '2yo', label: '2歳限定', note: '賞金×0.65 / 売上×0.75（低リスク・来春クラシック候補育成）' },
  { id: '3yo', label: '3歳限定', note: '賞金×0.90 / 売上×0.95（クラシック前哨戦ボーナス対象）' },
  { id: '3yo_plus', label: '3歳以上（古馬）', note: '賞金×1.00 / 売上×1.10（最大売上・全国ランキング重視）' },
];

export const GradedRaceCreatorModal: React.FC<GradedRaceCreatorModalProps> = ({
  open,
  state,
  slotKey,
  onSelectSlot,
  onSave,
  onClose,
}) => {
  const targetRace = state.customRaces[slotKey];
  const [name, setName] = useState<string>(targetRace.name);
  const [ageGroup, setAgeGroup] = useState<AgeGroup>(targetRace.ageGroup ?? '3yo_plus');
  const [surface, setSurface] = useState<SurfaceType>(targetRace.surface);
  const [distance, setDistance] = useState<number>(targetRace.distance);
  const [month, setMonth] = useState<number>(targetRace.month);
  const [week, setWeek] = useState<1 | 2 | 3 | 4>(targetRace.week);
  const [suggestions, setSuggestions] = useState<RaceNameSuggestionCard[]>([]);
  const bpCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const r = state.customRaces[slotKey];
    setName(r.name);
    setAgeGroup(r.ageGroup ?? '3yo_plus');
    setSurface(r.surface === 'dirt' && !state.course.hasInnerDirt ? 'turf' : r.surface);
    setDistance(r.distance);
    setMonth(r.month);
    setWeek(r.week);
    setSuggestions(generateGradedNameSuggestions(state.prefectureId, r.grade, r.month, r.surface));
  }, [slotKey, state.customRaces, state.prefectureId, state.course.hasInnerDirt, open]);

  useEffect(() => {
    if (!open || !bpCanvasRef.current) return;
    renderCourseBlueprint(bpCanvasRef.current, {
      course: state.course,
      turf: state.turf,
      raceSurface: surface,
      raceDistance: distance,
      raceLabel: `${targetRace.gradeLabel} ${name || '新設重賞'}`,
    });
  }, [open, state.course, state.turf, surface, distance, name, targetRace.gradeLabel]);

  const draftRace: CustomGradedRace = useMemo(
    () => ({
      ...targetRace,
      name: name.trim() || targetRace.name,
      ageGroup,
      surface,
      distance,
      month,
      week,
      created: true,
      isTrialActive: false,
    }),
    [targetRace, name, ageGroup, surface, distance, month, week],
  );

  if (!open) return null;

  const calMonth = EXISTING_CALENDAR.find((c) => c.month === month) ?? EXISTING_CALENDAR[0];
  const conflict = findScheduleConflict(state.customRaces, slotKey, month, week);
  const exactTrial = evaluateG2TrialSynergy(draftRace);
  const trialActive = isTrialConditionMet(draftRace);
  const isClash = week === calMonth.busyWeek;
  const isOpenWindow = week === calMonth.recommendedWeek;
  const isUnlocked = state.accreditation.total >= targetRace.unlockScore;
  const needsQuarantine = targetRace.grade === 'INTL_G1' && (state.facilityLevels.intl_quarantine ?? 0) < 1;

  const handleReroll = (nextMonth = month, nextSurf = surface) => {
    setSuggestions(generateGradedNameSuggestions(state.prefectureId, targetRace.grade, nextMonth, nextSurf));
  };

  const handleApplyTrialPreset = () => {
    // 春(3月第4週:芝2000m) または 秋(9月第4週:芝2000m / 10月第4週:芝2400m) へワンタップ設定
    const presets = [
      { m: 3, w: 3 as const, s: 'turf' as SurfaceType, d: 2000 },
      { m: 4, w: 4 as const, s: 'turf' as SurfaceType, d: 2200 },
      { m: 9, w: 4 as const, s: 'turf' as SurfaceType, d: 2000 },
      { m: 10, w: 4 as const, s: 'turf' as SurfaceType, d: 2400 },
    ];
    const picked = presets.find((p) => !findScheduleConflict(state.customRaces, slotKey, p.m, p.w)) ?? presets[2];
    setMonth(picked.m);
    setWeek(picked.w);
    setSurface(picked.s);
    setDistance(picked.d);
    handleReroll(picked.m, picked.s);
  };

  return (
    <ModalPortal>
    <div className="modal-backdrop">
      <div className="modal-window" style={{ maxWidth: 860 }}>
        <div className="modal-head">
          <div>
            <div className="mono" style={{ fontSize: 10, color: '#c49d40', letterSpacing: '0.08em' }}>
              ORIGINAL GRADED RACE CREATOR &amp; SCHEDULER
            </div>
            <h2 style={{ margin: '2px 0 0', fontSize: 16, fontWeight: 900, color: '#ffffff' }}>
              オリジナル冠重賞クリエイト（名称・距離1000〜3600m・年間配置）
            </h2>
          </div>
          <button type="button" className="btn btn-turf" onClick={onClose}>
            閉じる
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: 12 }}>
          {/* 重賞枠切替タブ */}
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {SLOT_LIST.map((sk) => {
              const r = state.customRaces[sk];
              const unlocked = state.accreditation.total >= r.unlockScore;
              const active = sk === slotKey;
              return (
                <button
                  key={sk}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => unlocked && onSelectSlot(sk)}
                  className="btn"
                  style={{
                    flex: '1 1 160px',
                    background: active ? '#c49d40' : '#11281b',
                    color: active ? '#07120c' : '#e2efe7',
                    borderColor: active ? '#fde68a' : '#2c543e',
                  }}
                >
                  <span>{r.gradeLabel}枠</span>
                  <span className="mono" style={{ fontSize: 10 }}>
                    ({unlocked ? '解放済' : `🔒 ${r.unlockScore}pt`})
                  </span>
                </button>
              );
            })}
          </div>

          {(!isUnlocked || needsQuarantine) && (
            <div
              style={{
                background: '#1c2432',
                border: '1px solid #60a5fa',
                color: '#dbeafe',
                padding: '8px 10px',
                fontSize: 11,
              }}
            >
              {!isUnlocked
                ? `※この ${targetRace.gradeLabel} 枠は認定スコア ${targetRace.unlockScore}pt 到達で実開催が解禁されます（事前設計・予約保存は今すぐ可能です）。`
                : '※国際GIの開催には「国際検疫厩舎＆調教馬場 Lv.1以上」の建設が必要です。'}
            </div>
          )}

          <div className="grid-2">
            {/* 左カラム：名称・条件・日程 */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ background: '#08150e', border: '1px solid #284c39', padding: 10 }}>
                <label style={{ display: 'block', fontWeight: 800, color: '#fde68a', marginBottom: 5 }}>
                  1. 重賞レース名（自由入力 または 右の候補カードをタップ）
                </label>
                <input
                  type="text"
                  maxLength={20}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="例：武蔵野グランプリ"
                  style={{
                    width: '100%',
                    background: '#12291c',
                    border: '1px solid #c49d40',
                    color: '#ffffff',
                    padding: '7px 10px',
                    fontSize: 14,
                    fontWeight: 800,
                    fontFamily: 'inherit',
                  }}
                />
              </div>

              <div style={{ background: '#08150e', border: '1px solid #284c39', padding: 10 }}>
                <div style={{ fontWeight: 800, color: '#fde68a', marginBottom: 6 }}>
                  2. 世代区分（2歳 / 3歳 / 3歳以上）＆ コース条件（芝・ダート / 1000〜3600m）
                </div>
                <div style={{ display: 'flex', gap: 4, marginBottom: 6 }}>
                  {AGE_GROUP_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className="btn"
                      onClick={() => setAgeGroup(opt.id)}
                      style={{
                        flex: 1,
                        fontSize: 11,
                        padding: '4px 6px',
                        background: ageGroup === opt.id ? '#c49d40' : '#12261a',
                        color: ageGroup === opt.id ? '#07120c' : '#e2efe7',
                        borderColor: ageGroup === opt.id ? '#fde68a' : '#2c543e',
                      }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <div style={{ fontSize: 10.5, color: '#a7f3d0', marginBottom: 8 }}>
                  {AGE_GROUP_OPTIONS.find((o) => o.id === ageGroup)?.note}
                </div>
                <div className="grid-2">
                  <div>
                    <div style={{ fontSize: 11, color: '#9cb8a8', marginBottom: 4 }}>トラック種別</div>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button
                        type="button"
                        className="btn"
                        onClick={() => {
                          setSurface('turf');
                          handleReroll(month, 'turf');
                        }}
                        style={{
                          flex: 1,
                          background: surface === 'turf' ? '#15803d' : '#12261a',
                          color: '#ffffff',
                          borderColor: '#347851',
                        }}
                      >
                        芝コース
                      </button>
                      <button
                        type="button"
                        className="btn"
                        disabled={!state.course.hasInnerDirt}
                        onClick={() => {
                          setSurface('dirt');
                          handleReroll(month, 'dirt');
                        }}
                        title={state.course.hasInnerDirt ? '内ダートコースで開催' : '設備・財務タブで内ダートコースを新設すると選択できます'}
                        style={{
                          flex: 1,
                          background: surface === 'dirt' ? '#b45309' : '#12261a',
                          color: '#ffffff',
                          borderColor: '#78502b',
                        }}
                      >
                        {state.course.hasInnerDirt ? 'ダート' : 'ダート(未設)'}
                      </button>
                    </div>
                  </div>

                  <div>
                    <div style={{ fontSize: 11, color: '#9cb8a8', marginBottom: 4 }}>距離 (100m刻み)</div>
                    <select
                      value={distance}
                      onChange={(e) => setDistance(Number(e.target.value))}
                      className="mono"
                      style={{
                        width: '100%',
                        background: '#12291c',
                        border: '1px solid #3a6e52',
                        color: '#ffffff',
                        padding: '7px 8px',
                        fontSize: 13,
                        fontWeight: 800,
                      }}
                    >
                      {DISTANCES_100M.map((d) => (
                        <option key={d} value={d}>
                          {d}m ({d < 1400 ? '短距離' : d <= 1800 ? 'マイル' : d <= 2200 ? '中距離' : d <= 2600 ? 'クラシック' : '長距離'})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div style={{ background: '#08150e', border: '1px solid #284c39', padding: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <span style={{ fontWeight: 800, color: '#fde68a' }}>3. 開催月・開催週の編成</span>
                  {targetRace.grade === 'G2' && (
                    <button
                      type="button"
                      className="btn btn-turf"
                      style={{ minHeight: 24, padding: '2px 8px', fontSize: 10 }}
                      onClick={handleApplyTrialPreset}
                    >
                      ★GI前哨戦(3〜4週前)に自動設定
                    </button>
                  )}
                </div>

                <div className="grid-2">
                  <div>
                    <div style={{ fontSize: 11, color: '#9cb8a8', marginBottom: 4 }}>開催月 (1〜12月)</div>
                    <select
                      value={month}
                      onChange={(e) => {
                        const m = Number(e.target.value);
                        setMonth(m);
                        handleReroll(m, surface);
                      }}
                      className="mono"
                      style={{
                        width: '100%',
                        background: '#12291c',
                        border: '1px solid #3a6e52',
                        color: '#ffffff',
                        padding: '7px 8px',
                        fontWeight: 800,
                      }}
                    >
                      {EXISTING_CALENDAR.map((c) => (
                        <option key={c.month} value={c.month}>
                          {c.month}月 ({c.season}) — 主要:{c.majorRaceName.slice(0, 10)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <div style={{ fontSize: 11, color: '#9cb8a8', marginBottom: 4 }}>開催週 (第1〜第4週)</div>
                    <div style={{ display: 'flex', gap: 4 }}>
                      {([1, 2, 3, 4] as const).map((w) => (
                        <button
                          key={w}
                          type="button"
                          className="btn mono"
                          onClick={() => setWeek(w)}
                          style={{
                            flex: 1,
                            padding: '6px 2px',
                            background: week === w ? '#c49d40' : '#12261a',
                            color: week === w ? '#07120c' : '#e2efe7',
                            borderColor:
                              w === calMonth.busyWeek
                                ? '#ef4444'
                                : w === calMonth.recommendedWeek
                                  ? '#4ade80'
                                  : '#2c543e',
                          }}
                        >
                          {w}週
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* シナジー・衝突判定フィードバック */}
                <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 4, fontSize: 11 }}>
                  {conflict && (
                    <div style={{ background: '#7f1d1d', color: '#fef2f2', padding: '5px 8px', fontWeight: 800 }}>
                      ✖ 同週に「{conflict.gradeLabel} {conflict.name}」が既に配置されています。別の週を選んでください。
                    </div>
                  )}
                  {isClash && (
                    <div style={{ background: '#451a03', border: '1px solid #f59e0b', color: '#fde68a', padding: '5px 8px' }}>
                      ▲ 第{calMonth.busyWeek}週は他場の「{calMonth.majorRaceName}」と日程が重なり裏開催（集客・売上 -16%）になります。
                    </div>
                  )}
                  {isOpenWindow && (
                    <div style={{ background: '#14532d', border: '1px solid #4ade80', color: '#dcfce7', padding: '5px 8px' }}>
                      ◎ 第{calMonth.recommendedWeek}週は全国カレンダーの空き週！有力馬とネット投票が集まります（売上 +8%）。
                    </div>
                  )}
                  {trialActive && (
                    <div style={{ background: '#1e3a8a', border: '1px solid #f6d365', color: '#fef08a', padding: '5px 8px', fontWeight: 800 }}>
                      ★ GIトライアル（前哨戦）効果発動！{exactTrial.targetGiName ? `「${exactTrial.targetGiName}」の${exactTrial.weeksBefore}週前ステップ競走として` : ''}有力馬登録＆売上が +24% 上昇します！
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* 右カラム：ランダム候補提案カード ＆ スタート位置連動コース平面図 */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ background: '#08150e', border: '1px solid #284c39', padding: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <span style={{ fontWeight: 800, color: '#fde68a' }}>ご当地・季節・格付け候補カード（タップで採用）</span>
                  <button
                    type="button"
                    className="btn btn-turf"
                    style={{ minHeight: 26, padding: '2px 9px', fontSize: 11 }}
                    onClick={() => handleReroll()}
                  >
                    🎲 候補を再提案
                  </button>
                </div>

                <div className="grid-2" style={{ gap: 6 }}>
                  {suggestions.map((sug) => (
                    <button
                      key={sug.name}
                      type="button"
                      onClick={() => setName(sug.name)}
                      style={{
                        textAlign: 'left',
                        padding: '7px 9px',
                        background: name === sug.name ? '#1a4730' : '#102419',
                        border: name === sug.name ? '1.5px solid #f6d365' : '1px solid #284c39',
                        color: '#f3efe4',
                        cursor: 'pointer',
                        fontFamily: 'inherit',
                      }}
                    >
                      <div style={{ fontSize: 10, color: '#86efac' }}>{sug.themeLabel}</div>
                      <div style={{ fontWeight: 900, fontSize: 12, color: '#ffffff', marginTop: 2 }}>{sug.name}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ background: '#06130c', border: '1px solid #284c39', padding: 8 }}>
                <div className="mono" style={{ fontSize: 10, color: '#9cb8a8', marginBottom: 4 }}>
                  COURSE START/GOAL PREVIEW（青S＝スタート地点 / 赤＝ゴール板）
                </div>
                <canvas
                  ref={bpCanvasRef}
                  width={480}
                  height={165}
                  style={{ width: '100%', height: 'auto', display: 'block', border: '1px solid #1e3f2d' }}
                />
              </div>
            </div>
          </div>

          {(() => {
            const actionCost = targetRace.created ? 300 : targetRace.creationCostMan;
            const canAfford = state.cash >= actionCost;
            return (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, paddingTop: 6, borderTop: '1px solid #234432' }}>
                <span className="mono" style={{ fontSize: 11, color: canAfford ? '#fde68a' : '#fca5a5' }}>
                  {targetRace.created ? `条件・名称変更費：${formatManYen(actionCost)}` : `新規重賞創設費：${formatManYen(actionCost)}`}
                  （現在資金：{formatManYen(state.cash)}）
                </span>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" className="btn btn-turf" onClick={onClose}>
                    キャンセル
                  </button>
                  <button
                    type="button"
                    className="btn btn-brass"
                    disabled={!isUnlocked || !canAfford || Boolean(conflict) || name.trim().length === 0}
                    onClick={() =>
                      onSave(slotKey, {
                        ...draftRace,
                        isTrialActive: trialActive,
                      })
                    }
                  >
                    {!isUnlocked
                      ? `🔒 認定${targetRace.unlockScore}pt到達後に解放`
                      : !canAfford
                        ? `資金不足（必要 ${formatManYen(actionCost)}）`
                        : targetRace.created
                          ? `✓ 変更保存（${formatManYen(actionCost)}）`
                          : `✓ 重賞を創設する（${formatManYen(actionCost)}）`}
                  </button>
                </div>
              </div>
            );
          })()}
        </div>
      </div>
    </div>
    </ModalPortal>
  );
};
