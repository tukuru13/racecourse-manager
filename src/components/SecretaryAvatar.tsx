import React from 'react';

export type SecretaryMood = 'smile' | 'excited' | 'alert';

interface SecretaryAvatarProps {
  mood?: SecretaryMood;
  size?: number;
}

/**
 * 固有名詞なしの「運営秘書ロボ」（深緑×ゴールド配色に馴染むクリーンなロボットSVGアイコン）
 */
export const SecretaryAvatar: React.FC<SecretaryAvatarProps> = ({ mood = 'smile', size = 56 }) => {
  const rimCol = mood === 'alert' ? '#f87171' : '#c49d40';
  const eyeCol = mood === 'alert' ? '#f87171' : mood === 'excited' ? '#fde047' : '#4ade80';
  const antennaGlow = mood === 'alert' ? '#ef4444' : '#f6d365';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label="運営秘書ロボ"
      style={{
        display: 'block',
        flexShrink: 0,
        border: `2px solid ${rimCol}`,
        background: '#08160e',
      }}
    >
      <defs>
        <linearGradient id={`roboBg_${mood}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={mood === 'alert' ? '#331212' : '#123322'} />
          <stop offset="100%" stopColor="#07120c" />
        </linearGradient>
        <linearGradient id="roboHead" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1e5238" />
          <stop offset="100%" stopColor="#0f2f1f" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" fill={`url(#roboBg_${mood})`} />

      {/* アンテナ */}
      <line x1="32" y1="14" x2="32" y2="7" stroke="#c49d40" strokeWidth="2.2" />
      <circle cx="32" cy="6.5" r="3" fill={antennaGlow} />

      {/* 肩・ボディシャーシ */}
      <path d="M14 64 C15 51 21 47 32 47 C43 47 49 51 50 64 Z" fill="#113824" stroke="#c49d40" strokeWidth="1.4" />
      <rect x="26" y="52" width="12" height="5" rx="1.5" fill="#07130c" stroke="#c49d40" strokeWidth="1" />
      <line x1="29" y1="54.5" x2="35" y2="54.5" stroke={eyeCol} strokeWidth="1.6" strokeLinecap="round" />

      {/* 首ジョイント */}
      <rect x="28" y="42" width="8" height="6" rx="1.5" fill="#94a3b8" />

      {/* サイドイヤーユニット */}
      <rect x="11" y="24" width="5" height="12" rx="2" fill="#c49d40" />
      <rect x="48" y="24" width="5" height="12" rx="2" fill="#c49d40" />

      {/* 頭部シャーシ */}
      <rect x="15" y="14" width="34" height="29" rx="7" fill="url(#roboHead)" stroke="#c49d40" strokeWidth="2" />

      {/* バイザーディスプレイ */}
      <rect x="19" y="19" width="26" height="16" rx="4" fill="#050e09" stroke="#2d6346" strokeWidth="1.2" />

      {/* LEDアイ表情 */}
      {mood === 'alert' ? (
        <>
          <path d="M23.5 24 L29 28 M29 24 L23.5 28" stroke={eyeCol} strokeWidth="2" strokeLinecap="round" />
          <path d="M35 24 L40.5 28 M40.5 24 L35 28" stroke={eyeCol} strokeWidth="2" strokeLinecap="round" />
        </>
      ) : mood === 'excited' ? (
        <>
          <path d="M23 28 Q26.5 22.5 30 28" stroke={eyeCol} strokeWidth="2.3" fill="none" strokeLinecap="round" />
          <path d="M34 28 Q37.5 22.5 41 28" stroke={eyeCol} strokeWidth="2.3" fill="none" strokeLinecap="round" />
        </>
      ) : (
        <>
          <rect x="23.5" y="24" width="5.5" height="5.5" rx="2.7" fill={eyeCol} />
          <rect x="35" y="24" width="5.5" height="5.5" rx="2.7" fill={eyeCol} />
        </>
      )}

      {/* スピーカーインジケータ */}
      <line x1="25" y1="39" x2="39" y2="39" stroke="#c49d40" strokeWidth="1.6" strokeLinecap="round" strokeDasharray="2.5 2.5" />
    </svg>
  );
};
