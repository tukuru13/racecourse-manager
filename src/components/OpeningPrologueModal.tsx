import React, { useEffect, useState } from 'react';
import { COURSE_PRESETS } from '../data/presetsAndMaster';
import { PREFECTURES, REGION_LABELS } from '../data/prefectures';
import type { CourseConfig, CoursePresetId, RegionId, StraightLength, TrackDirection } from '../types/game';
import { ModalPortal } from './ModalPortal';
import { SecretaryAvatar } from './SecretaryAvatar';

export type OpeningModalMode = 'first_boot' | 'rewatch' | 'setup';

interface OpeningPrologueModalProps {
  open: boolean;
  mode: OpeningModalMode;
  canCancel: boolean;
  initialPrefId: string;
  initialTrackName: string;
  initialCourse: CourseConfig;
  onConfirmFounding: (prefId: string, trackName: string, course: CourseConfig) => void;
  onRestartFromPrologue: () => void;
  onClose: () => void;
}

const REGION_ORDER: RegionId[] = [
  'hokkaido_tohoku',
  'kanto',
  'chubu',
  'kinki',
  'chugoku_shikoku',
  'kyushu_okinawa',
];

export const OpeningPrologueModal: React.FC<OpeningPrologueModalProps> = ({
  open,
  mode,
  canCancel,
  initialPrefId,
  initialTrackName,
  initialCourse,
  onConfirmFounding,
  onRestartFromPrologue,
  onClose,
}) => {
  const startPref = PREFECTURES.find((p) => p.id === initialPrefId) ?? PREFECTURES[12];
  const [step, setStep] = useState<1 | 2 | 3>(mode === 'setup' ? 3 : 1);
  const [activeRegion, setActiveRegion] = useState<RegionId>(startPref.region);
  const [selectedPrefId, setSelectedPrefId] = useState<string>(startPref.id);
  const [trackName, setTrackName] = useState<string>(initialTrackName || startPref.defaultTrackName);
  const [course, setCourse] = useState<CourseConfig>(initialCourse);

  useEffect(() => {
    if (!open) return;
    setStep(mode === 'setup' ? 3 : 1);
  }, [open, mode]);

  if (!open) return null;

  const selectedPref = PREFECTURES.find((p) => p.id === selectedPrefId) ?? startPref;
  const regionPrefs = PREFECTURES.filter((p) => p.region === activeRegion);

  const handleSelectPref = (prefId: string) => {
    const p = PREFECTURES.find((x) => x.id === prefId);
    if (!p) return;
    setSelectedPrefId(p.id);
    setTrackName(p.defaultTrackName);
  };

  const applyPreset = (presetId: Exclude<CoursePresetId, 'custom'>) => {
    const preset = COURSE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setCourse({
      presetId: preset.id,
      direction: preset.direction,
      straightLength: preset.straightLength,
      hasSteepHill: preset.hasSteepHill,
      hasInnerDirt: course.hasInnerDirt,
    });
  };

  const updateCustomParam = (patch: Partial<CourseConfig>) => {
    setCourse((prev) => ({
      ...prev,
      ...patch,
      presetId: 'custom',
    }));
  };

  return (
    <ModalPortal>
    <div className="modal-backdrop">
      <div className="modal-window" style={{ maxWidth: step === 3 ? 880 : 640 }}>
        <div className="modal-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="tag-pill mono" style={{ background: '#c49d40', color: '#07120c' }}>
              STEP {step} / 3
            </span>
            <h2 style={{ margin: 0, fontSize: 15, fontWeight: 900, color: '#ffffff' }}>
              {step === 1
                ? 'プロローグ：日本の「第11の競馬場」新設プロジェクト'
                : step === 2
                  ? '運営秘書ロボの起動・サポート案内'
                  : '開業セットアップ：新設地（47都道府県）＆ コース設計'}
            </h2>
          </div>

          <div style={{ display: 'flex', gap: 6 }}>
            {step < 3 && mode !== 'rewatch' && (
              <button
                type="button"
                className="btn btn-turf"
                style={{ minHeight: 28, padding: '2px 10px', fontSize: 11 }}
                onClick={() => setStep(3)}
              >
                スキップして開業設定へ
              </button>
            )}
            {canCancel && (
              <button
                type="button"
                className="btn btn-turf"
                style={{ minHeight: 28, padding: '2px 10px', fontSize: 11 }}
                onClick={onClose}
              >
                閉じる
              </button>
            )}
          </div>
        </div>

        {/* SLIDE 1: 導入ストーリー */}
        {step === 1 && (
          <>
          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div
              style={{
                background: 'linear-gradient(135deg, #0b2416 0%, #123b25 100%)',
                border: '1.5px solid #c49d40',
                padding: '16px 18px',
                lineHeight: 1.7,
                fontSize: 13,
              }}
            >
              <div className="mono" style={{ fontSize: 10, color: '#fde68a', letterSpacing: '0.12em', marginBottom: 4 }}>
                JAPAN RACING NEW HORIZON PROJECT
              </div>
              <h3 style={{ margin: '0 0 8px', fontSize: 18, fontWeight: 900, color: '#ffffff' }}>
                あなたの地元に、日本「第11の競馬場」を築け。
              </h3>
              <p style={{ margin: '0 0 10px', color: '#e6f4ec' }}>
                中央競馬10場に続く、新たな夢の舞台を創設する「第11の競馬場」新設プロジェクト。
                あなたはその全権を託された <strong>競馬場オーナー</strong> に就任しました。
              </p>
              <p style={{ margin: 0, color: '#d1fae5' }}>
                最初は条件戦・オープン特別しか開けない地方の更地からのスタート。
                コース設計・芝メンテナンス・設備投資・オリジナル重賞創設・人脈構築を駆使し、
                世界の強豪が遠征してくる <strong>国際GI開催場（JRA認定 850pt）</strong> を目指しましょう！
              </p>
            </div>

            <div className="grid-4" style={{ fontSize: 11 }}>
              {[
                { pt: '150pt', label: 'GIII 解放', desc: '初の冠重賞＆馬券投票解禁' },
                { pt: '350pt', label: 'GII 解放', desc: 'GI前哨戦(トライアル)解禁' },
                { pt: '600pt', label: 'GI 解放', desc: '国内最高峰GI＆殿堂馬誕生' },
                { pt: '850pt', label: '国際GI達成', desc: '最終目標！海外馬参戦＆代替GI' },
              ].map((m) => (
                <div
                  key={m.pt}
                  style={{
                    background: '#08150e',
                    border: m.pt === '850pt' ? '1.5px solid #f6d365' : '1px solid #264a36',
                    padding: 9,
                  }}
                >
                  <div className="mono" style={{ fontWeight: 900, color: '#fde68a', fontSize: 12 }}>
                    {m.pt}
                  </div>
                  <div style={{ fontWeight: 900, color: '#86efac', marginTop: 2 }}>{m.label}</div>
                  <div style={{ color: '#cbd5e1', fontSize: 10.5, marginTop: 2 }}>{m.desc}</div>
                </div>
              ))}
            </div>
          </div>
          <div className="modal-footer" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-brass" style={{ padding: '9px 22px', fontSize: 13 }} onClick={() => setStep(2)}>
              次へ（運営秘書ロボの起動）▶
            </button>
          </div>
          </>
        )}

        {/* SLIDE 2: 運営秘書ロボの起動 */}
        {step === 2 && (
          <>
          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div
              style={{
                display: 'flex',
                gap: 14,
                alignItems: 'flex-start',
                background: '#08150e',
                border: '1.5px solid #c49d40',
                padding: 16,
              }}
            >
              <SecretaryAvatar mood="smile" size={84} />
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                  <span className="tag-pill mono" style={{ background: '#18472e', color: '#fde68a' }}>
                    RACECOURSE AI ASSISTANT
                  </span>
                  <strong style={{ fontSize: 16, color: '#ffffff' }}>運営秘書ロボ</strong>
                </div>
                <p style={{ margin: '0 0 8px', fontSize: 13, color: '#f3efe4', lineHeight: 1.65 }}>
                  「システム起動完了。オーナー、私は本競馬場の経営・馬場管理・番組編成を支援する <strong>運営秘書ロボ</strong> です。」
                </p>
                <p style={{ margin: 0, fontSize: 12.5, color: '#d1fae5', lineHeight: 1.65 }}>
                  「画面上部の <strong>秘書ナビ</strong> にて常に最優先アクションを1行でご案内し、
                  重賞解放・芝傷み警戒・資金危機などの節目では即時アラートを通知いたします。まずは新設地とコース設計を決定してください。」
                </p>
              </div>
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-turf" onClick={() => setStep(1)}>
              ◀ ストーリーへ戻る
            </button>
            {mode === 'rewatch' ? (
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="btn btn-turf" onClick={() => setStep(3)}>
                  新規競馬場で開業し直す
                </button>
                <button type="button" className="btn btn-brass" onClick={onClose}>
                  ✓ 現在の競馬場へ戻る
                </button>
              </div>
            ) : (
              <button type="button" className="btn btn-brass" style={{ padding: '9px 22px', fontSize: 13 }} onClick={() => setStep(3)}>
                次へ（47都道府県・コース設計へ）▶
              </button>
            )}
          </div>
          </>
        )}

        {/* SLIDE 3: 開業セットアップ（47都道府県・競馬場名・コース設計プリセット） */}
        {step === 3 && (
          <>
          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
            {/* 1. 47都道府県選択 */}
            <div>
              <div style={{ fontSize: 12, fontWeight: 800, color: '#fde68a', marginBottom: 6 }}>
                1. 開業する都道府県を選択（全47都道府県・ご当地グルメ＆地域ボーナス自動適用）
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 8 }}>
                {REGION_ORDER.map((reg) => (
                  <button
                    key={reg}
                    type="button"
                    onClick={() => setActiveRegion(reg)}
                    className="btn"
                    style={{
                      padding: '5px 10px',
                      minHeight: 30,
                      background: activeRegion === reg ? '#c49d40' : '#12291c',
                      color: activeRegion === reg ? '#09150e' : '#b9d8c6',
                      borderColor: '#2d5a41',
                    }}
                  >
                    {REGION_LABELS[reg]}
                  </button>
                ))}
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(156px, 1fr))',
                  gap: 6,
                  maxHeight: 180,
                  overflowY: 'auto',
                  padding: 6,
                  background: '#08140e',
                  border: '1px solid #244734',
                }}
              >
                {regionPrefs.map((p) => {
                  const isSel = p.id === selectedPrefId;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleSelectPref(p.id)}
                      style={{
                        textAlign: 'left',
                        padding: '7px 9px',
                        background: isSel ? '#19462f' : '#0e2217',
                        border: isSel ? '2px solid #f6d365' : '1px solid #234331',
                        color: '#f3efe4',
                        cursor: 'pointer',
                        fontFamily: 'inherit',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 900, fontSize: 12 }}>
                        <span>{p.name}</span>
                        <span className="mono" style={{ fontSize: 10, color: '#86efac' }}>
                          #{String(p.code).padStart(2, '0')}
                        </span>
                      </div>
                      <div style={{ fontSize: 10, color: '#fde68a', marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        🍴 {p.gourmetName}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div
                style={{
                  marginTop: 7,
                  padding: '7px 10px',
                  background: '#091a11',
                  border: '1px solid #35634a',
                  fontSize: 11.5,
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  gap: 6,
                }}
              >
                <div>
                  <strong style={{ color: '#fde68a' }}>{selectedPref.name}</strong>：{selectedPref.perkSummary}
                </div>
                <div style={{ color: '#a7f3d0', fontSize: 11 }}>
                  モチーフ：{selectedPref.motifs.join('・')}
                </div>
              </div>
            </div>

            {/* 2. コース設計プリセット */}
            <div>
              <div style={{ fontSize: 12, fontWeight: 800, color: '#fde68a', marginBottom: 6 }}>
                2. コース設計プリセット（シングルループ芝コース基準）
              </div>
              <div className="grid-3">
                {COURSE_PRESETS.map((pr) => {
                  const active = course.presetId === pr.id;
                  return (
                    <button
                      key={pr.id}
                      type="button"
                      onClick={() => applyPreset(pr.id)}
                      style={{
                        textAlign: 'left',
                        padding: 9,
                        background: active ? '#18422c' : '#0d2016',
                        border: active ? '2px solid #f6d365' : '1px solid #284c39',
                        color: '#f3efe4',
                        cursor: 'pointer',
                        fontFamily: 'inherit',
                      }}
                    >
                      <div style={{ fontWeight: 900, fontSize: 13, color: '#fde68a' }}>{pr.name}</div>
                      <div className="mono" style={{ fontSize: 11, color: '#86efac', marginTop: 2 }}>
                        {pr.subtitle}
                      </div>
                      <div style={{ fontSize: 10.5, color: '#d5e6dc', marginTop: 4, lineHeight: 1.4 }}>
                        {pr.description}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. 詳細パラメータ微調整 */}
            <div style={{ background: '#08140e', border: '1px solid #244734', padding: 9 }}>
              <div style={{ fontSize: 11, fontWeight: 800, color: '#fde68a', marginBottom: 6 }}>
                3. カスタム微調整（開業後の大規模改修も可能）
              </div>
              <div className="grid-4">
                <div>
                  <div style={{ fontSize: 10.5, color: '#9cb8a8', marginBottom: 4 }}>回り方向</div>
                  <div style={{ display: 'flex', gap: 4 }}>
                    {(['right', 'left'] as TrackDirection[]).map((dir) => (
                      <button
                        key={dir}
                        type="button"
                        className="btn"
                        onClick={() => updateCustomParam({ direction: dir })}
                        style={{
                          flex: 1,
                          minHeight: 30,
                          background: course.direction === dir ? '#c49d40' : '#132a1d',
                          color: course.direction === dir ? '#09150e' : '#e2efe7',
                          borderColor: '#315c44',
                        }}
                      >
                        {dir === 'right' ? '右回り' : '左回り'}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: 10.5, color: '#9cb8a8', marginBottom: 4 }}>最終直線長</div>
                  <div style={{ display: 'flex', gap: 4 }}>
                    {([310, 410, 525] as StraightLength[]).map((len) => (
                      <button
                        key={len}
                        type="button"
                        className="btn mono"
                        onClick={() => updateCustomParam({ straightLength: len })}
                        style={{
                          flex: 1,
                          minHeight: 30,
                          padding: '4px 2px',
                          background: course.straightLength === len ? '#c49d40' : '#132a1d',
                          color: course.straightLength === len ? '#09150e' : '#e2efe7',
                          borderColor: '#315c44',
                        }}
                      >
                        {len}m
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: 10.5, color: '#9cb8a8', marginBottom: 4 }}>ゴール前急坂</div>
                  <div style={{ display: 'flex', gap: 4 }}>
                    {[
                      { val: true, label: '急坂あり' },
                      { val: false, label: '平坦' },
                    ].map((opt) => (
                      <button
                        key={String(opt.val)}
                        type="button"
                        className="btn"
                        onClick={() => updateCustomParam({ hasSteepHill: opt.val })}
                        style={{
                          flex: 1,
                          minHeight: 30,
                          background: course.hasSteepHill === opt.val ? '#c49d40' : '#132a1d',
                          color: course.hasSteepHill === opt.val ? '#09150e' : '#e2efe7',
                          borderColor: '#315c44',
                        }}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: 10.5, color: '#9cb8a8', marginBottom: 4 }}>内ダートコース</div>
                  <div style={{ display: 'flex', gap: 4 }}>
                    {[
                      { val: false, label: '芝単体' },
                      { val: true, label: '内ダート併設' },
                    ].map((opt) => (
                      <button
                        key={String(opt.val)}
                        type="button"
                        className="btn"
                        onClick={() => updateCustomParam({ hasInnerDirt: opt.val })}
                        style={{
                          flex: 1,
                          minHeight: 30,
                          padding: '4px 4px',
                          background: course.hasInnerDirt === opt.val ? '#c49d40' : '#132a1d',
                          color: course.hasInnerDirt === opt.val ? '#09150e' : '#e2efe7',
                          borderColor: '#315c44',
                        }}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* 4. 競馬場名 ＆ 開業確定 */}
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: 8,
                background: '#08140e',
                border: '1px solid #35634a',
                padding: 10,
              }}
            >
              <label htmlFor="prologueTrackName" style={{ fontSize: 12, fontWeight: 800, color: '#fde68a' }}>
                新設競馬場名：
              </label>
              <input
                id="prologueTrackName"
                type="text"
                maxLength={22}
                value={trackName}
                onChange={(e) => setTrackName(e.target.value)}
                style={{
                  flex: '1 1 200px',
                  background: '#11261b',
                  border: '1px solid #3f7557',
                  color: '#ffffff',
                  padding: '7px 10px',
                  fontSize: 14,
                  fontWeight: 800,
                  fontFamily: 'inherit',
                }}
              />
              <button
                type="button"
                className="btn btn-brass"
                style={{ padding: '9px 18px', fontSize: 13 }}
                onClick={() => onConfirmFounding(selectedPrefId, trackName, course)}
              >
                🏁 {canCancel ? 'この条件で新規開業する' : 'オーナー就任・第11の競馬場を開業！'}
              </button>
            </div>
            {canCancel && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-crimson"
                  style={{ fontSize: 11, padding: '5px 12px' }}
                  onClick={() => {
                    onRestartFromPrologue();
                    setStep(1);
                  }}
                >
                  🔄 新規開業（データ初期化してプロローグ1画面目から再スタート）
                </button>
                <span style={{ fontSize: 11, color: '#fca5a5' }}>
                  ※新規開業すると現在のセーブデータは初期化されます。
                </span>
              </div>
            )}
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-turf" onClick={() => setStep(2)}>
              ◀ 戻る
            </button>
            <button
              type="button"
              className="btn btn-brass"
              style={{ padding: '9px 18px', fontSize: 13 }}
              onClick={() => onConfirmFounding(selectedPrefId, trackName, course)}
            >
              🏁 {canCancel ? 'この条件で新規開業する' : 'オーナー就任・第11の競馬場を開業！'}
            </button>
          </div>
          </>
        )}
      </div>
    </div>
    </ModalPortal>
  );
};
