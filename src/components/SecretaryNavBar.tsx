import React, { useState } from 'react';
import { EXISTING_CALENDAR, FACILITY_MASTERS } from '../data/presetsAndMaster';
import { getNextMilestone } from '../engine/accreditationEngine';
import {
  type ActiveMeetingProgram,
  calculateTotalFixedMaintenance,
  getFacilityUpgradeCost,
} from '../engine/economyEngine';
import { computeTodayTrackBias } from '../engine/turfEngine';
import type { ActiveTabId, GameState } from '../types/game';
import { formatManYen } from './PersistentHudAndNav';
import { SecretaryAvatar, type SecretaryMood } from './SecretaryAvatar';

export type SecretaryActionId =
  | 'start_race'
  | 'next_meeting'
  | 'shift_rail'
  | 'open_finance'
  | 'open_marksheet'
  | 'open_program'
  | 'open_community'
  | 'open_extra'
  | 'open_park'
  | 'confirm_turf_step';

interface SecretaryNavBarProps {
  state: GameState;
  program: ActiveMeetingProgram;
  activeTab: ActiveTabId;
  isRacing: boolean;
  onAction: (action: SecretaryActionId) => void;
  onSkipTutorial: () => void;
}

interface Directive {
  mood: SecretaryMood;
  badge: string;
  message: string;
  whyItMatters?: string;
  actionLabel: string;
  actionId: SecretaryActionId;
  isTutorial?: boolean;
  stepIndex?: number;
}

function buildTabSpecificDirective(
  state: GameState,
  program: ActiveMeetingProgram,
  activeTab: ActiveTabId,
): Directive {
  // 共通の最優先アラート（資金危機）
  if (state.cash < 300) {
    return {
      mood: 'alert',
      badge: '緊急資金アラート',
      message: `経営資金が${formatManYen(state.cash)}まで低下中です。私財増資または大物馬主の無利子つなぎ融資で立て直してください。`,
      actionLabel: activeTab === 'facilities' ? '🤝 つなぎ融資へ' : '💰 財務・救済へ',
      actionId: activeTab === 'facilities' ? 'open_community' : 'open_finance',
    };
  }

  // タブ別の具体的助言
  if (activeTab === 'facilities') {
    const fixed = calculateTotalFixedMaintenance(state.facilityLevels);
    const affordable = FACILITY_MASTERS.filter((m) => {
      const lv = state.facilityLevels[m.id] ?? 0;
      if (lv >= m.maxLv) return false;
      const cost = getFacilityUpgradeCost(m, lv, state.npcs.owner.intimacyLv);
      return state.cash - cost >= 800;
    }).sort((a, b) => a.maintPerLv - b.maintPerLv);

    if (fixed >= 1200 && state.accreditation.total < 350) {
      return {
        mood: 'alert',
        badge: '固定維持費チェック',
        message: `現在の固定維持費は${formatManYen(fixed)}/開催です。GII昇格前は維持費の重い設備増築を控え、キャッシュを温存してください。`,
        actionLabel: '▶ 開催で収益確保',
        actionId: 'open_park',
      };
    }
    if (affordable.length > 0) {
      const rec = affordable[0];
      const lv = state.facilityLevels[rec.id] ?? 0;
      const cost = getFacilityUpgradeCost(rec, lv, state.npcs.owner.intimacyLv);
      return {
        mood: 'smile',
        badge: '設備投資アドバイス',
        message: `おすすめ次期投資は「${rec.name} Lv.${lv + 1}」（${formatManYen(cost)}・維持費+${formatManYen(rec.maintPerLv)}）。${rec.roiLabel}。`,
        actionLabel: '🏁 競馬場へ戻る',
        actionId: 'open_park',
      };
    }
    return {
      mood: 'smile',
      badge: '財務バランス良好',
      message: `固定維持費は${formatManYen(fixed)}/開催です。開催を重ねて資金を蓄え、排水設備やグルメ横丁から段階強化するのが安全です。`,
      actionLabel: '▶ 次の開催日へ',
      actionId: 'next_meeting',
    };
  }

  if (activeTab === 'program') {
    const cal = EXISTING_CALENDAR.find((c) => c.month === state.month) ?? EXISTING_CALENDAR[0];
    if (state.accreditation.total < 150) {
      const remain = 150 - state.accreditation.total;
      return {
        mood: 'smile',
        badge: `GIII解放まであと${remain}pt`,
        message: `現在認定${state.accreditation.total}ptです。150pt到達でGIII創設枠が解放されます。今月は第${cal.recommendedWeek}週が空き週の好枠です。`,
        actionLabel: '▶ 次の開催日へ',
        actionId: 'next_meeting',
      };
    }
    if (state.accreditation.total >= 350) {
      return {
        mood: 'excited',
        badge: '前哨戦（トライアル）提案',
        message: `3〜4月「大阪杯・皐月賞」や9〜10月「天皇賞（秋）」の3〜4週前にGIIを置くと前哨戦ボーナス(+24%)が発動します。`,
        actionLabel: '🏁 競馬場へ戻る',
        actionId: 'open_park',
      };
    }
    return {
      mood: 'smile',
      badge: '年間編成アドバイス',
      message: `${cal.month}月の他場主要戦は「${cal.majorRaceName}」（第${cal.busyWeek}週）。裏開催を避け第${cal.recommendedWeek}週への配置が推奨です。`,
      actionLabel: '🏁 競馬場へ戻る',
      actionId: 'open_park',
    };
  }

  if (activeTab === 'community') {
    const partyUsed = state.lastVipPartyYm === `${state.year}-${state.month}`;
    if (state.turf.wear >= 60) {
      return {
        mood: 'alert',
        badge: '調教師からの馬場警告',
        message: `芝傷みが${state.turf.wear}%です。神崎調教師に馬場診断を相談するか、仮柵移動で芝を保護してください。`,
        actionLabel: state.turf.railCourse !== 'C' ? '🌿 仮柵移動する' : '🌿 芝管理へ',
        actionId: state.turf.railCourse !== 'C' ? 'shift_rail' : 'open_finance',
      };
    }
    return {
      mood: partyUsed ? 'smile' : 'excited',
      badge: partyUsed ? '関係者ヒアリング' : '今月VIP交際可能',
      message: partyUsed
        ? '今月のVIP交際は実施済みです。「💬 相談・会話する（無料）」で関係者の最新見解や次走ヒントを確認できます。'
        : `今月(${state.month}月)のVIP交際パーティが開催可能です（私財 ${formatManYen(state.wallet)}）。無料会話と併せて親密度を上げましょう。`,
      actionLabel: '🏁 競馬場へ戻る',
      actionId: 'open_park',
    };
  }

  if (activeTab === 'racecard') {
    const bias = computeTodayTrackBias(state.course, state.turf, program.surface);
    const fav = [...state.currentField].sort((a, b) => a.popularity - b.popularity)[0];
    if (program.isScheduledMeeting && !state.meetingSettledThisWeek && program.isGraded) {
      return {
        mood: 'excited',
        badge: '重賞マークシート発売中',
        message: `本日バイアスは「${bias.label}」。1番人気は${fav ? `${fav.name}（${fav.winOdds.toFixed(1)}倍）` : '—'}です。私財で馬券購入後に発走できます。`,
        actionLabel: '🏁 ライブ発走',
        actionId: 'start_race',
      };
    }
    return {
      mood: 'smile',
      badge: `バイアス: ${bias.label}`,
      message: `本日のトラックバイアスは「${bias.label}」（${bias.detail}）。マークシート馬券は認定150pt以降の重賞開催週に解禁されます。`,
      actionLabel: program.isScheduledMeeting && !state.meetingSettledThisWeek ? '🏁 ライブ発走' : '▶ 次の開催日へ',
      actionId: program.isScheduledMeeting && !state.meetingSettledThisWeek ? 'start_race' : 'next_meeting',
    };
  }

  if (activeTab === 'extra') {
    const hasHof = Object.keys(state.hallOfFame).length > 0 || Object.keys(state.courseRecords).length > 0;
    const hasHistory = state.history.length > 0;
    return {
      mood: 'excited',
      badge: '号外PNGおすすめ',
      message: !hasHistory
        ? 'まずは1レース開催すると「最新レース号外」にゴール前の決定的瞬間イラストが自動生成されます。'
        : hasHof
          ? '殿堂馬やレコード記録が蓄積されています。「レコード・殿堂馬号外」または「最新レース号外」の書き出しがおすすめです。'
          : '直近レースの「最新レース号外」や、収支グラフ入りの「年間決算・経営総括」をPNG保存してシェアできます。',
      actionLabel: '🏁 競馬場へ戻る',
      actionId: 'open_park',
    };
  }

  // 毎年1月第1週はロボ秘書から新年度の年間経営目標（3項目）を提示
  if (state.month === 1 && state.week === 1 && state.annualGoals && activeTab === 'park') {
    const g = state.annualGoals;
    return {
      mood: 'excited',
      badge: `${state.year}年目 年間目標`,
      message: `新年あけましておめでとうございます！今年の3大目標は「利益+${formatManYen(g.profitTargetMan)}」「来場${g.attendanceTarget.toLocaleString()}人」「平均芝傷み${g.maxAvgWearTarget}%以下」です。`,
      actionLabel: '▶ 次の開催日へ',
      actionId: 'next_meeting',
    };
  }

  // メイン（競馬場・ライブ中継）タブの最優先アドバイス
  if (state.turf.wear >= 60) {
    return {
      mood: 'alert',
      badge: '馬場メンテナンス提案',
      message:
        state.turf.railCourse !== 'C'
          ? `芝傷み度が${state.turf.wear}%を超過しました。仮柵を${state.turf.railCourse === 'A' ? 'B' : 'C'}コースへ移動すると無料で回復します。`
          : `芝傷み度が${state.turf.wear}%（Cコース最外）です。全面芝張替でAコース・0%へ回復することを推奨します。`,
      actionLabel: state.turf.railCourse !== 'C' ? '🌿 仮柵移動する' : '🌿 芝管理へ',
      actionId: state.turf.railCourse !== 'C' ? 'shift_rail' : 'open_finance',
    };
  }

  if (program.isScheduledMeeting && !state.meetingSettledThisWeek && program.isGraded) {
    return {
      mood: 'excited',
      badge: '重賞開催週',
      message: `今週は「${program.gradeLabel} ${program.name}」開催週です。オーナー私財でマークシート馬券を購入可能です。`,
      actionLabel: '🎫 マークシートへ',
      actionId: 'open_marksheet',
    };
  }

  if (program.isScheduledMeeting && !state.meetingSettledThisWeek) {
    return {
      mood: 'smile',
      badge: '開催日スタンバイ',
      message: `今週は「${program.name}」の開催日です。準備完了次第、発走を実行してください。`,
      actionLabel: '🏁 ライブ発走',
      actionId: 'start_race',
    };
  }

  const nextMs = getNextMilestone(state.accreditation.total);
  if (nextMs) {
    const remain = Math.max(0, nextMs.score - state.accreditation.total);
    return {
      mood: 'smile',
      badge: `目標: ${nextMs.score}pt`,
      message: `次の目標・認定${nextMs.score}pt（${nextMs.badge}）まであと${remain}ptです。開催を進行してください。`,
      actionLabel: '▶ 次の開催日へ',
      actionId: 'next_meeting',
    };
  }

  return {
    mood: 'excited',
    badge: '国際GI認定場',
    message: '最高峰の国際GI認定場として稼働中です。オリジナル国際GIと代替GI誘致で名馬を輩出しましょう。',
    actionLabel: '▶ 次の開催日へ',
    actionId: 'next_meeting',
  };
}

function buildSecretaryDirective(
  state: GameState,
  program: ActiveMeetingProgram,
  activeTab: ActiveTabId,
): Directive {
  const tut = state.tutorialStep ?? 6;

  // 6ステップ親切ガイドカード（いま何をするか＋なぜ大事か＋ゴールドパルス強調ボタン）
  if (tut === 0) {
    return {
      mood: 'excited',
      badge: 'チュートリアル 1/6',
      stepIndex: 1,
      message: 'まずは開業初のメインレースを発走してみましょう！（ライブ中継またはスキップ決着）',
      whyItMatters: 'なぜ大事？：レースを開催して馬券売上・入場料を稼ぎ、JRA認定スコアを伸ばすのが経営の基本サイクルです。',
      actionLabel: '🏁 初回レースを発走する',
      actionId: 'start_race',
      isTutorial: true,
    };
  }
  if (tut === 1) {
    return {
      mood: 'smile',
      badge: 'チュートリアル 2/6',
      stepIndex: 2,
      message: `開催後の芝傷み（現在${state.turf.wear}%）と下の「今週の開催収支レポート」を確認しましょう。`,
      whyItMatters: 'なぜ大事？：芝傷みを65%以上放置すると来場者とネット売上が急落し、赤字転落の原因になります。',
      actionLabel: '✅ 馬場と収支を確認した',
      actionId: 'confirm_turf_step',
      isTutorial: true,
    };
  }
  if (tut === 2) {
    return {
      mood: 'smile',
      badge: 'チュートリアル 3/6',
      stepIndex: 3,
      message: '「設備・馬場・二層財務」タブを開き、設備の投資費と毎開催の固定維持費を確認しましょう。',
      whyItMatters: 'なぜ大事？：維持費の重い設備を序盤に建てすぎると赤字になります。まず軽維持費のグルメ横丁等から育てるのが鉄則です。',
      actionLabel: '🏗 設備・財務タブを開く',
      actionId: 'open_finance',
      isTutorial: true,
    };
  }
  if (tut === 3) {
    return {
      mood: 'smile',
      badge: 'チュートリアル 4/6',
      stepIndex: 4,
      message: '「人脈・掲示板・殿堂」タブで騎手・調教師・馬主の誰かに「💬 相談・会話する（無料）」を試しましょう。',
      whyItMatters: 'なぜ大事？：現場の馬場診断・注目馬・投資助言が得られ、親密度が上がると割引や賞金協賛の恩恵が増えます。',
      actionLabel: '🤝 人脈タブを開く',
      actionId: 'open_community',
      isTutorial: true,
    };
  }
  if (tut === 4) {
    const remain = Math.max(0, 150 - state.accreditation.total);
    return {
      mood: 'excited',
      badge: 'チュートリアル 5/6',
      stepIndex: 5,
      message:
        remain > 0
          ? `認定150ptまであと${remain}ptです！開催を重ねて初のオリジナルGIII創設を解放しましょう。`
          : '認定150pt到達！「年間番組・重賞編成」タブで当場初のオリジナルGIIIを編成しましょう。',
      whyItMatters: 'なぜ大事？：重賞を創設すると全国ネット投票が跳ね上がり、オーナー馬券投票も解禁されます。',
      actionLabel: remain > 0 ? '▶ 次の開催日へ進む' : '📅 年間番組でGIII編成',
      actionId: remain > 0 ? 'next_meeting' : 'open_program',
      isTutorial: true,
    };
  }
  if (tut === 5) {
    const isGradedReady = program.isScheduledMeeting && !state.meetingSettledThisWeek && program.isGraded;
    return {
      mood: 'excited',
      badge: 'チュートリアル 6/6',
      stepIndex: 6,
      message: isGradedReady
        ? '最終ステップ！重賞開催週です。「出馬表・重賞馬券」タブでオーナー私財の馬券を購入してみましょう。'
        : '最終ステップ！次の重賞開催週へ進み、「出馬表・重賞馬券」タブでオーナー馬券を購入してみましょう。',
      whyItMatters: 'なぜ大事？：馬券的中で増えたオーナー私財は、VIP交際や記念碑建設・緊急増資の切り札になります。',
      actionLabel: isGradedReady ? '🎫 マークシート投票へ' : '▶ 次の開催日へ進む',
      actionId: isGradedReady ? 'open_marksheet' : 'next_meeting',
      isTutorial: true,
    };
  }

  return buildTabSpecificDirective(state, program, activeTab);
}

export const SecretaryNavBar: React.FC<SecretaryNavBarProps> = ({
  state,
  program,
  activeTab,
  isRacing,
  onAction,
  onSkipTutorial,
}) => {
  const [mobileExpanded, setMobileExpanded] = useState(false);
  const dir = buildSecretaryDirective(state, program, activeTab);

  return (
    <>
      {/* スマホ専用：高さ42〜46pxの省スペース1行ロボ秘書吹き出し（タップで詳細・スキップ展開） */}
      <div className="mobile-only mobile-secretary-wrap">
        <div
          className={`mobile-secretary-bubble ${dir.mood === 'alert' ? 'alert' : ''}`}
          onClick={() => setMobileExpanded((v) => !v)}
          role="button"
          tabIndex={0}
        >
          <SecretaryAvatar mood={dir.mood} size={28} />
          <div className="mobile-secretary-text">
            <span className="mobile-secretary-badge">{dir.badge}</span>
            <span className="mobile-secretary-msg">{dir.message}</span>
          </div>
          <span style={{ fontSize: 10, color: '#fde68a', flexShrink: 0 }}>
            {mobileExpanded ? '▲' : '▼'}
          </span>
        </div>

        {mobileExpanded && (
          <div className="mobile-secretary-drawer">
            <div style={{ fontSize: 12, color: '#f3efe4', fontWeight: 700, lineHeight: 1.45 }}>
              「{dir.message}」
            </div>
            {dir.whyItMatters && (
              <div style={{ fontSize: 11, color: '#a7f3d0', marginTop: 4, lineHeight: 1.4 }}>
                💡 {dir.whyItMatters}
              </div>
            )}
            <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
              <button
                type="button"
                className={`btn btn-brass ${dir.isTutorial ? 'tutorial-pulse-btn' : ''}`}
                disabled={isRacing}
                style={{ flex: 1, minHeight: 34, fontSize: 11.5 }}
                onClick={() => {
                  setMobileExpanded(false);
                  onAction(dir.actionId);
                }}
              >
                {dir.actionLabel}
              </button>
              {dir.isTutorial && (
                <button
                  type="button"
                  className="btn btn-turf"
                  style={{ minHeight: 34, padding: '4px 10px', fontSize: 11 }}
                  onClick={() => {
                    setMobileExpanded(false);
                    onSkipTutorial();
                  }}
                >
                  スキップ
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* PC専用：従来のフルサイズ運営秘書ロボガイドカード */}
      <div
        className="desktop-only"
        style={{
          background: dir.mood === 'alert' ? '#2c1012' : '#0b1e14',
          border: dir.mood === 'alert' ? '1.5px solid #ef4444' : '1.5px solid #c49d40',
          padding: '7px 12px',
          marginBottom: 10,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          flexWrap: 'wrap',
          boxShadow: '0 3px 10px rgba(0, 0, 0, 0.28)',
        }}
      >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: '1 1 320px' }}>
        <SecretaryAvatar mood={dir.mood} size={42} />
        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span className="mono" style={{ fontSize: 10, fontWeight: 900, color: '#fde68a' }}>
              運営秘書ロボ
            </span>
            <span
              className="tag-pill"
              style={{
                background: dir.mood === 'alert' ? '#991b1b' : dir.isTutorial ? '#1e3a8a' : '#14532d',
                color: '#fef08a',
                fontSize: 9.5,
                padding: '1px 6px',
              }}
            >
              {dir.badge}
            </span>
            {dir.isTutorial && dir.stepIndex && (
              <span style={{ display: 'inline-flex', gap: 3, alignItems: 'center', marginLeft: 4 }}>
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <span
                    key={n}
                    style={{
                      width: n === dir.stepIndex ? 14 : 6,
                      height: 6,
                      borderRadius: 3,
                      background:
                        n < dir.stepIndex! ? '#4ade80' : n === dir.stepIndex ? '#facc15' : '#334155',
                    }}
                  />
                ))}
              </span>
            )}
          </div>
          <div style={{ fontSize: 12.5, color: '#f3efe4', fontWeight: 800, marginTop: 2, lineHeight: 1.4 }}>
            「{dir.message}」
          </div>
          {dir.whyItMatters && (
            <div style={{ fontSize: 11, color: '#a7f3d0', marginTop: 2, lineHeight: 1.35 }}>
              💡 {dir.whyItMatters}
            </div>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
        <button
          type="button"
          className={`btn btn-brass ${dir.isTutorial ? 'tutorial-pulse-btn' : ''}`}
          disabled={isRacing}
          style={{ minHeight: 32, padding: '5px 12px', fontSize: 11.5 }}
          onClick={() => onAction(dir.actionId)}
        >
          {dir.actionLabel}
        </button>
        {dir.isTutorial && (
          <button
            type="button"
            className="btn btn-turf"
            style={{ minHeight: 30, padding: '4px 8px', fontSize: 10.5 }}
            onClick={onSkipTutorial}
            title="チュートリアルをスキップして通常ガイドへ切替"
          >
            スキップ
          </button>
        )}
      </div>
      </div>
    </>
  );
};
