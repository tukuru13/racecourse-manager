import React, { useMemo, useState } from 'react';
import { NPC_MASTERS } from '../data/npcs';
import { NPC_PORTRAITS } from '../data/pixelAssets';
import { getPrefectureById } from '../data/prefectures';
import { canRequestBridgeLoan, getMaxBridgeLoanMan } from '../engine/economyEngine';
import {
  buildNpcInsiderReport,
  calculateFanFiveAxisRating,
  generateFanBoardPosts,
} from '../engine/fanBoardEngine';
import type { GameState, NpcId, SurfaceType } from '../types/game';
import { NpcDialogueModal } from './NpcDialogueModal';
import { formatTimeDisplay } from './ParkManagementView';
import { formatManYen } from './PersistentHudAndNav';

interface CommunityAndFanBoardViewProps {
  state: GameState;
  onHostVipParty: (npcId: NpcId) => void;
  onRequestBridgeLoan: () => void;
  onOpenExtraTab: () => void;
  onNpcTalked?: (npcId: NpcId) => void;
}

const OWNER_POST_TEMPLATES = [
  { id: 'turf', label: '「次開催に向けて芝馬場と仮柵を万全に整備します！」' },
  { id: 'race', label: '「オリジナル冠重賞で熱い名勝負をお届けします！」' },
  { id: 'gourmet', label: '「ご当地グルメ横丁の新メニューを強化中です！」' },
  { id: 'access', label: '「スタンド＆直通アクセス改善で快適観戦を目指します！」' },
];

export const CommunityAndFanBoardView: React.FC<CommunityAndFanBoardViewProps> = ({
  state,
  onHostVipParty,
  onRequestBridgeLoan,
  onOpenExtraTab,
  onNpcTalked,
}) => {
  const [subTab, setSubTab] = useState<'npcs' | 'board' | 'hof'>('npcs');
  const [dialogueState, setDialogueState] = useState<{ open: boolean; npcId: NpcId; vipPartyMode: boolean }>({
    open: false,
    npcId: 'jockey',
    vipPartyMode: false,
  });
  const [ownerPosts, setOwnerPosts] = useState<{ id: string; text: string }[]>([]);
  const [selectedPostKey, setSelectedPostKey] = useState<string>(OWNER_POST_TEMPLATES[0].id);
  const [recordFilter, setRecordFilter] = useState<'all' | SurfaceType>('all');

  const pref = getPrefectureById(state.prefectureId);
  const fanRating = useMemo(() => calculateFanFiveAxisRating(state), [state]);
  const insider = useMemo(() => buildNpcInsiderReport(state), [state]);
  const posts = useMemo(() => generateFanBoardPosts(state, ownerPosts), [state, ownerPosts]);

  const hofList = Object.values(state.hallOfFame).sort((a, b) => b.g1Wins - a.g1Wins || b.gradedWins - a.gradedWins);
  const recordList = Object.values(state.courseRecords)
    .filter((r) => recordFilter === 'all' || r.surface === recordFilter)
    .sort((a, b) => a.distance - b.distance);

  const npcIds: NpcId[] = ['jockey', 'trainer', 'owner'];
  const maxBridgeLoan = getMaxBridgeLoanMan(state.npcs.owner.intimacyLv);
  const currentYmKey = `${state.year}-${state.month}`;
  const partyUsedThisMonth = state.lastVipPartyYm === currentYmKey;
  const eventLogs = state.npcEventLogs ?? [];

  const handlePublishOwnerPost = () => {
    const picked = OWNER_POST_TEMPLATES.find((t) => t.id === selectedPostKey);
    if (!picked) return;
    setOwnerPosts((prev) => [{ id: `own_${Date.now()}`, text: picked.label }, ...prev].slice(0, 3));
  };

  return (
    <div>
      {/* スクロール埋没を解消する3サブタブナビゲーション */}
      <div
        style={{
          display: 'flex',
          gap: 6,
          flexWrap: 'wrap',
          marginBottom: 12,
          background: '#0b1a12',
          border: '1px solid #28503b',
          padding: 6,
        }}
      >
        {(
          [
            { id: 'npcs', label: '🤝 人脈・VIP交際' },
            { id: 'board', label: `💬 ファン掲示板（総合 ${fanRating.overall}点）` },
            { id: 'hof', label: `🏆 殿堂馬 (${hofList.length})・コースレコード (${Object.keys(state.courseRecords).length})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            className="btn"
            onClick={() => setSubTab(tab.id)}
            style={{
              flex: '1 1 180px',
              background: subTab === tab.id ? '#c49d40' : '#132a1d',
              color: subTab === tab.id ? '#07120c' : '#d1fae5',
              borderColor: subTab === tab.id ? '#fde68a' : '#2c5840',
            }}
          >
            {tab.label}
          </button>
        ))}
        <button
          type="button"
          className="btn btn-turf"
          onClick={onOpenExtraTab}
          style={{ flex: '0 1 auto', fontSize: 11.5 }}
        >
          📰 号外PNG・応援
        </button>
      </div>

      {/* 1. NPC人脈・実益ブリーフィング＆VIP交際（月1回制限＋イベントログ） */}
      {subTab === 'npcs' && (
      <div className="program-sheet">
        <div className="sheet-header">
          <div>
            <h2 className="sheet-title">関係者人脈 ＆ 実益ブリーフィング（VIP交際パーティは月1回まで）</h2>
            <div style={{ fontSize: 11, color: '#4e5a53', marginTop: 2 }}>
              オーナー私財で月1回のVIP交際パーティを開くと親密度が上昇し、次走ヒントや遠征約束のイベントが発生します。
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span
              className="tag-pill"
              style={{
                background: partyUsedThisMonth ? '#fee2e2' : '#dcfce7',
                color: partyUsedThisMonth ? '#991b1b' : '#14532d',
                border: '1px solid currentColor',
              }}
            >
              {partyUsedThisMonth ? `今月(${state.month}月)開催済・翌月解禁` : `今月(${state.month}月)VIP交際 開催可能`}
            </span>
            <span className="mono" style={{ fontSize: 12, fontWeight: 900, color: '#1e3a8a' }}>
              私財: {formatManYen(state.wallet)}
            </span>
          </div>
        </div>

        <div className="grid-3">
          {npcIds.map((id) => {
            const npc = state.npcs[id];
            const master = NPC_MASTERS[id];
            const isMax = npc.intimacyLv >= 5;
            const liveBriefing =
              id === 'jockey'
                ? insider.jockeyLeak
                : id === 'trainer'
                  ? insider.trainerAdvice
                  : insider.ownerBriefing;

            return (
              <div
                key={id}
                className="white-card"
                style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 10 }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                    <img
                      src={NPC_PORTRAITS[id]}
                      alt={npc.name}
                      className="pixel-canvas"
                      style={{ width: 60, height: 60, objectFit: 'cover', border: '2px solid #c49d40', flexShrink: 0 }}
                    />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 10, fontWeight: 800, color: '#14532d' }}>{npc.title}</div>
                      <div style={{ fontWeight: 900, fontSize: 14 }}>{npc.name}</div>
                      <div className="mono" style={{ fontSize: 11, fontWeight: 800, color: '#b45309' }}>
                        親密度 Lv.{npc.intimacyLv} / 5 {isMax ? '（MAX）' : `(${npc.intimacyExp}%)`}
                      </div>
                      {/* 視覚的な親密度プログレスバー＆次Lv解放特典 */}
                      <div style={{ height: 7, background: '#e2e8f0', borderRadius: 4, overflow: 'hidden', marginTop: 4 }}>
                        <div
                          style={{
                            height: '100%',
                            width: `${isMax ? 100 : Math.min(100, npc.intimacyExp)}%`,
                            background: isMax ? '#facc15' : 'linear-gradient(90deg, #16a34a, #eab308)',
                          }}
                        />
                      </div>
                      <div style={{ fontSize: 10, color: '#475569', marginTop: 3, lineHeight: 1.35 }}>
                        {isMax
                          ? '★ 最高ランク到達済（全特典フル発動）'
                          : `Lv.${npc.intimacyLv + 1} まであと ${Math.max(0, 100 - npc.intimacyExp)}%（次特典：${master.perksByLevel[npc.intimacyLv]}）`}
                      </div>
                    </div>
                  </div>

                  <div
                    style={{
                      fontSize: 11,
                      background: '#0d2116',
                      color: '#eef8f2',
                      padding: '8px 9px',
                      border: '1px solid #2b543e',
                      lineHeight: 1.5,
                    }}
                  >
                    {liveBriefing}
                  </div>

                  <div style={{ fontSize: 11, color: '#334155', background: '#f6f2e8', padding: '6px 8px', border: '1px solid #d5cebd' }}>
                    <strong>現在パッシブ：</strong>
                    {master.perksByLevel[npc.intimacyLv - 1]}
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  <button
                    type="button"
                    className="btn btn-turf"
                    onClick={() => {
                      setDialogueState({ open: true, npcId: id, vipPartyMode: false });
                      onNpcTalked?.(id);
                    }}
                  >
                    {!isMax && state.lastNpcFreeTalkWeek?.[id] !== `${state.year}-${state.month}-${state.week}`
                      ? '💬 相談・会話する（無料・親密度+10%）'
                      : '💬 相談・会話する（無料）'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-brass"
                    disabled={isMax || partyUsedThisMonth || state.wallet < master.partyCostWallet}
                    onClick={() => {
                      onHostVipParty(id);
                      setDialogueState({ open: true, npcId: id, vipPartyMode: true });
                    }}
                  >
                    {isMax
                      ? '親密度 MAX 到達済'
                      : partyUsedThisMonth
                        ? '今月開催済（翌月解禁）'
                        : `VIP交際パーティ（私財 ${formatManYen(master.partyCostWallet)}）`}
                  </button>
                  {id === 'owner' && (
                    <button
                      type="button"
                      className="btn btn-outline"
                      disabled={!canRequestBridgeLoan(state)}
                      onClick={onRequestBridgeLoan}
                    >
                      {state.ownerBridgeDebt > 0
                        ? `無利子融資返済中 (残債 ${formatManYen(state.ownerBridgeDebt)})`
                        : state.cash >= 300
                          ? '緊急つなぎ融資（資金¥300万未満時のみ）'
                          : `緊急無利子つなぎ融資 (+${formatManYen(maxBridgeLoan)})`}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* VIP交際イベントログ（次走ヒント・遠征約束・協賛確約） */}
        <div style={{ marginTop: 12, background: '#0b1c13', border: '1px solid #2b543e', padding: 11, color: '#f3efe4' }}>
          <div className="mono" style={{ fontSize: 11, fontWeight: 900, color: '#fde68a', marginBottom: 6 }}>
            📜 VIP交際イベントログ（次走ヒント・有力馬遠征約束・協賛履歴）
          </div>
          {eventLogs.length === 0 ? (
            <div style={{ fontSize: 11, color: '#9cb8a8' }}>
              まだVIP交際パーティの履歴がありません。オーナー私財でパーティを開催すると、関係者からの具体的な次走ヒントや遠征約束がここに記録されます。
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 170, overflowY: 'auto' }}>
              {eventLogs.map((log) => (
                <div
                  key={log.id}
                  style={{
                    background: '#12291c',
                    borderLeft: '3px solid #c49d40',
                    padding: '6px 9px',
                    fontSize: 11.5,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 }}>
                    <strong style={{ color: '#fde68a' }}>
                      [{log.ymLabel}] {log.npcName}
                    </strong>
                    <span className="tag-pill" style={{ background: '#1e3a28', color: '#86efac', fontSize: 10 }}>
                      {log.tag}
                    </span>
                  </div>
                  <div style={{ color: '#e6f4ec', lineHeight: 1.45 }}>{log.message}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      )}

      {/* 2. ファン掲示板（5軸評価 ＋ リアルタイム口コミスレッド） */}
      {subTab === 'board' && (
      <div className="grid-2" style={{ marginBottom: 12 }}>
        <div className="program-sheet" style={{ marginBottom: 0 }}>
          <div className="sheet-header">
            <div>
              <h2 className="sheet-title">ファン5軸評価メーター</h2>
              <div style={{ fontSize: 11, color: '#4e5a53' }}>
                設備・馬場・ご当地グルメ・アクセスがリアルタイムにファン評価へ反映されます。
              </div>
            </div>
            <span
              className="mono"
              style={{
                background: '#0b1911',
                color: '#fde68a',
                border: '1px solid #c49d40',
                padding: '4px 10px',
                fontWeight: 900,
                fontSize: 13,
              }}
            >
              総合 {fanRating.overall} / 100
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            {[
              { label: 'コース設計', val: fanRating.courseDesign, note: '馬場状態・急坂・内ダート・排水設備' },
              { label: 'アクセス', val: fanRating.access, note: '直通駅デッキ・雨天耐性' },
              { label: 'ご当地グルメ', val: fanRating.localGourmet, note: `${pref.name}名物「${pref.gourmetName}」` },
              { label: 'ビジョン・設備', val: fanRating.visionFacility, note: '大型LED・スタンド・パドック・記念碑' },
              { label: 'レース熱気', val: fanRating.raceExcitement, note: '重賞実績・認定スコア・騎手人気' },
            ].map((item) => (
              <div key={item.label} className="white-card" style={{ padding: '8px 10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 900 }}>
                  <span>{item.label}</span>
                  <span className="mono" style={{ color: item.val >= 75 ? '#15803d' : item.val >= 55 ? '#b45309' : '#b41e1e' }}>
                    {item.val}点
                  </span>
                </div>
                <div style={{ height: 7, background: '#e2e8f0', margin: '5px 0 4px', overflow: 'hidden' }}>
                  <div
                    style={{
                      height: '100%',
                      width: `${item.val}%`,
                      background: item.val >= 75 ? '#15803d' : item.val >= 55 ? '#c49d40' : '#b41e1e',
                    }}
                  />
                </div>
                <div style={{ fontSize: 10, color: '#64748b' }}>{item.note}</div>
              </div>
            ))}
          </div>

          <div style={{ marginTop: 10, background: '#0c2015', padding: 10, border: '1px solid #2a523c', color: '#f3efe4' }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: '#fde68a', marginBottom: 6 }}>
              📢 オーナー公式広報メッセージ投稿
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <select
                value={selectedPostKey}
                onChange={(e) => setSelectedPostKey(e.target.value)}
                style={{
                  flex: '1 1 180px',
                  background: '#132a1d',
                  color: '#ffffff',
                  border: '1px solid #35674b',
                  padding: '6px 8px',
                  fontSize: 11,
                  fontWeight: 700,
                }}
              >
                {OWNER_POST_TEMPLATES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
              <button type="button" className="btn btn-brass" onClick={handlePublishOwnerPost}>
                公式投稿
              </button>
            </div>
          </div>
        </div>

        <div className="program-sheet" style={{ marginBottom: 0 }}>
          <div className="sheet-header">
            <div>
              <h2 className="sheet-title">【{state.trackName}】現地観戦・馬場・グルメ総合スレ</h2>
              <div style={{ fontSize: 11, color: '#4e5a53' }}>
                直近のレース・馬場傷み・仮柵・アクセス・経営状態にファンが反応します。
              </div>
            </div>
            <button type="button" className="btn btn-turf" onClick={onOpenExtraTab}>
              📰 号外PNGを作成
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 455, overflowY: 'auto' }}>
            {posts.map((p) => (
              <div
                key={p.id}
                className="white-card"
                style={{
                  padding: '9px 11px',
                  borderLeft:
                    p.sentiment === 'official'
                      ? '4px solid #c49d40'
                      : p.sentiment === 'warning'
                        ? '4px solid #b41e1e'
                        : '4px solid #15803d',
                  background: p.sentiment === 'official' ? '#fffbeb' : '#ffffff',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11 }}>
                  <div>
                    <span className="mono" style={{ fontWeight: 900, color: '#14532d', marginRight: 6 }}>
                      {p.no}:
                    </span>
                    <strong>{p.author}</strong>
                  </div>
                  <span
                    className="tag-pill"
                    style={{
                      fontSize: 10,
                      background:
                        p.sentiment === 'official'
                          ? '#c49d40'
                          : p.sentiment === 'warning'
                            ? '#fee2e2'
                            : '#dcfce7',
                      color:
                        p.sentiment === 'official'
                          ? '#0a160f'
                          : p.sentiment === 'warning'
                            ? '#991b1b'
                            : '#14532d',
                    }}
                  >
                    {p.tag}
                  </span>
                </div>
                <div style={{ fontSize: 12, color: '#1e293b', marginTop: 5, lineHeight: 1.5 }}>{p.body}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
      )}

      {/* 3. 殿堂馬ギャラリー ＆ 距離別コースレコード */}
      {subTab === 'hof' && (
      <div className="grid-2">
        <div className="program-sheet" style={{ marginBottom: 0 }}>
          <div className="sheet-header">
            <h2 className="sheet-title">🏆 殿堂馬ギャラリー（重賞複数勝・GI制覇ホース）</h2>
          </div>
          {hofList.length === 0 ? (
            <div className="white-card" style={{ fontSize: 12, color: '#4e5a53' }}>
              当競馬場で重賞2勝以上、またはGI制覇を成し遂げた名馬が固有称号とともに殿堂入りします。
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {hofList.map((h) => (
                <div key={h.horseId} className="white-card" style={{ borderLeft: '4px solid #c49d40' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ fontSize: 13 }}>🏆 {h.name}</strong>
                    <span className="tag-pill" style={{ background: '#0e281a', color: '#fde68a' }}>
                      {h.title}
                    </span>
                  </div>
                  <div style={{ fontSize: 11, color: '#475569', marginTop: 4 }}>
                    通算重賞 {h.gradedWins}勝（うちGI {h.g1Wins}勝）｜代表勝鞍: {h.majorRaceWon}｜{h.inductedYear}年目殿堂入り
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="program-sheet" style={{ marginBottom: 0 }}>
          <div className="sheet-header">
            <h2 className="sheet-title">⏱ 距離別コースレコード（永続保存）</h2>
            <div style={{ display: 'flex', gap: 4 }}>
              {(['all', 'turf', 'dirt'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setRecordFilter(f)}
                  className="btn"
                  style={{
                    minHeight: 26,
                    padding: '2px 8px',
                    fontSize: 11,
                    background: recordFilter === f ? '#123c27' : '#ffffff',
                    color: recordFilter === f ? '#fde68a' : '#123c27',
                    borderColor: '#123c27',
                  }}
                >
                  {f === 'all' ? 'すべて' : f === 'turf' ? '芝' : 'ダート'}
                </button>
              ))}
            </div>
          </div>

          {recordList.length === 0 ? (
            <div className="white-card" style={{ fontSize: 12, color: '#4e5a53' }}>
              該当するコースレコードはまだ記録されていません。開催を実行すると自動更新されます。
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table className="jra-table">
                <thead>
                  <tr>
                    <th>コース・距離</th>
                    <th>レコード保持馬</th>
                    <th style={{ textAlign: 'right' }}>タイム</th>
                    <th style={{ textAlign: 'right' }}>樹立年月</th>
                  </tr>
                </thead>
                <tbody>
                  {recordList.map((rec) => (
                    <tr key={rec.key}>
                      <td className="mono" style={{ fontWeight: 800 }}>
                        {rec.surface === 'dirt' ? 'ダート' : '芝'} {rec.distance}m
                      </td>
                      <td>
                        <strong>{rec.holderName}</strong>
                      </td>
                      <td className="mono" style={{ textAlign: 'right', fontWeight: 900, color: '#b41e1e' }}>
                        {formatTimeDisplay(rec.timeSec)}
                      </td>
                      <td className="mono" style={{ textAlign: 'right', fontSize: 11 }}>
                        {rec.year}年{rec.month}月
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
      )}

      <NpcDialogueModal
        open={dialogueState.open}
        npcId={dialogueState.npcId}
        state={state}
        vipPartyMode={dialogueState.vipPartyMode}
        onClose={() => setDialogueState((p) => ({ ...p, open: false }))}
      />
    </div>
  );
};
