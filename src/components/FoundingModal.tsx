import React, { useState } from 'react';
import { COURSE_PRESETS } from '../data/presetsAndMaster';
import { PREFECTURES, REGION_LABELS } from '../data/prefectures';
import type { CourseConfig, CoursePresetId, RegionId, StraightLength, TrackDirection } from '../types/game';

interface FoundingModalProps {
  open: boolean;
  canCancel: boolean;
  initialPrefId: string;
  initialTrackName: string;
  initialCourse: CourseConfig;
  onConfirm: (prefId: string, trackName: string, course: CourseConfig) => void;
  onCancel: () => void;
}

const REGION_ORDER: RegionId[] = [
  'hokkaido_tohoku',
  'kanto',
  'chubu',
  'kinki',
  'chugoku_shikoku',
  'kyushu_okinawa',
];

export const FoundingModal: React.FC<FoundingModalProps> = ({
  open,
  canCancel,
  initialPrefId,
  initialTrackName,
  initialCourse,
  onConfirm,
  onCancel,
}) => {
  const startPref = PREFECTURES.find((p) => p.id === initialPrefId) ?? PREFECTURES[12];
  const [activeRegion, setActiveRegion] = useState<RegionId>(startPref.region);
  const [selectedPrefId, setSelectedPrefId] = useState<string>(startPref.id);
  const [trackName, setTrackName] = useState<string>(initialTrackName || startPref.defaultTrackName);
  const [course, setCourse] = useState<CourseConfig>(initialCourse);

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
    <div className="modal-backdrop">
      <div className="modal-window">
        <div className="modal-head">
          <div>
            <div className="mono" style={{ fontSize: 10, color: '#c49d40', letterSpacing: '0.08em' }}>
              FOUNDING THE 11TH RACECOURSE IN JAPAN
            </div>
            <h2 style={{ margin: '2px 0 0', fontSize: 16, fontWeight: 900, color: '#ffffff' }}>
              「第11の競馬場」新設地（47都道府県）＆ シングルループ・コース設計
            </h2>
          </div>
          {canCancel && (
            <button type="button" className="btn btn-turf" onClick={onCancel}>
              閉じる
            </button>
          )}
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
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
                gridTemplateColumns: 'repeat(auto-fill, minmax(158px, 1fr))',
                gap: 6,
                maxHeight: 195,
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
                marginTop: 8,
                padding: '8px 11px',
                background: '#091a11',
                border: '1px solid #35634a',
                fontSize: 12,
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
                地域モチーフ：{selectedPref.motifs.join('・')}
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
                      padding: 10,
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
                    <div style={{ fontSize: 11, color: '#d5e6dc', marginTop: 5, lineHeight: 1.45 }}>
                      {pr.description}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. 詳細パラメータ微調整 */}
          <div
            style={{
              background: '#08140e',
              border: '1px solid #244734',
              padding: 10,
            }}
          >
            <div style={{ fontSize: 11, fontWeight: 800, color: '#fde68a', marginBottom: 8 }}>
              3. カスタム設計パラメータ（開業後の大規模改修も可能 / ※外回りコースなし・シングルループ専業）
            </div>
            <div className="grid-4">
              <div>
                <div style={{ fontSize: 11, color: '#9cb8a8', marginBottom: 4 }}>回り方向</div>
                <div style={{ display: 'flex', gap: 4 }}>
                  {(['right', 'left'] as TrackDirection[]).map((dir) => (
                    <button
                      key={dir}
                      type="button"
                      className="btn"
                      onClick={() => updateCustomParam({ direction: dir })}
                      style={{
                        flex: 1,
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
                <div style={{ fontSize: 11, color: '#9cb8a8', marginBottom: 4 }}>最終直線長</div>
                <div style={{ display: 'flex', gap: 4 }}>
                  {([310, 410, 525] as StraightLength[]).map((len) => (
                    <button
                      key={len}
                      type="button"
                      className="btn mono"
                      onClick={() => updateCustomParam({ straightLength: len })}
                      style={{
                        flex: 1,
                        padding: '6px 4px',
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
                <div style={{ fontSize: 11, color: '#9cb8a8', marginBottom: 4 }}>ゴール前急坂</div>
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
                <div style={{ fontSize: 11, color: '#9cb8a8', marginBottom: 4 }}>内ダートコース</div>
                <div style={{ display: 'flex', gap: 4 }}>
                  {[
                    { val: false, label: '芝単体開業' },
                    { val: true, label: '内ダート併設' },
                  ].map((opt) => (
                    <button
                      key={String(opt.val)}
                      type="button"
                      className="btn"
                      onClick={() => updateCustomParam({ hasInnerDirt: opt.val })}
                      style={{
                        flex: 1,
                        padding: '6px 6px',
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

          {/* 4. 競馬場名称確定 */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: 10,
              background: '#08140e',
              border: '1px solid #35634a',
              padding: 10,
            }}
          >
            <label htmlFor="foundTrackName" style={{ fontSize: 12, fontWeight: 800, color: '#fde68a' }}>
              新設競馬場名：
            </label>
            <input
              id="foundTrackName"
              type="text"
              maxLength={22}
              value={trackName}
              onChange={(e) => setTrackName(e.target.value)}
              style={{
                flex: '1 1 220px',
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
              style={{ padding: '9px 20px', fontSize: 13 }}
              onClick={() => onConfirm(selectedPrefId, trackName, course)}
            >
              🏁 {canCancel ? '新規データで開業し直す' : 'オーナー就任・第11の競馬場を開業する'}
            </button>
          </div>
          {canCancel && (
            <div style={{ fontSize: 11, color: '#fca5a5', textAlign: 'right' }}>
              ※新しく開業すると現在のセーブデータは新しい競馬場で上書きされます。
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
