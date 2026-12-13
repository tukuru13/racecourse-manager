import React, { useEffect } from 'react';
import type { ActiveMeetingProgram } from '../engine/economyEngine';
import type { RaceEntry } from '../types/game';
import { ModalPortal } from './ModalPortal';
import { formatManYen } from './PersistentHudAndNav';

interface GradedRaceCutInOverlayProps {
  program: ActiveMeetingProgram;
  field: RaceEntry[];
  onComplete: () => void;
}

export function getGradeThemeColors(grade: ActiveMeetingProgram['grade'], isAltGi = false) {
  if (grade === 'INTL_G1') {
    return {
      bg: 'linear-gradient(135deg, #450a0a 0%, #881337 55%, #450a0a 100%)',
      accent: '#facc15',
      badgeBg: '#991b1b',
      badgeText: '#fef08a',
      border: '#facc15',
      subtitle: 'INTERNATIONAL GRADE I // 世界最高峰の決戦',
    };
  }
  if (grade === 'G1' || isAltGi) {
    return {
      bg: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 55%, #172554 100%)',
      accent: '#facc15',
      badgeBg: '#1d4ed8',
      badgeText: '#fef08a',
      border: '#facc15',
      subtitle: isAltGi ? 'ALTERNATIVE GRADE I // 歴史的代替GI開催' : 'GRADE I // 国内最高峰タイトル戦',
    };
  }
  if (grade === 'G2') {
    return {
      bg: 'linear-gradient(135deg, #450a0a 0%, #991b1b 55%, #7f1d1d 100%)',
      accent: '#fecaca',
      badgeBg: '#b91c1c',
      badgeText: '#ffffff',
      border: '#f87171',
      subtitle: 'GRADE II // 伝統のスーパーGII戦線',
    };
  }
  return {
    bg: 'linear-gradient(135deg, #052e16 0%, #14532d 55%, #064e3b 100%)',
    accent: '#86efac',
    badgeBg: '#15803d',
    badgeText: '#ffffff',
    border: '#4ade80',
    subtitle: 'GRADE III // 注目の重賞タイトル戦',
  };
}

export const GradedRaceCutInOverlay: React.FC<GradedRaceCutInOverlayProps> = ({
  program,
  field,
  onComplete,
}) => {
  const theme = getGradeThemeColors(program.grade, program.isAltGi);
  const topFavs = [...field].sort((a, b) => a.popularity - b.popularity).slice(0, 2);
  const firstPrizeEst = Math.round(program.prizeBurdenBase * 0.55);

  useEffect(() => {
    const duration = program.grade === 'G1' || program.grade === 'INTL_G1' || program.isAltGi ? 2400 : 1950;
    const timer = window.setTimeout(() => {
      onComplete();
    }, duration);
    return () => window.clearTimeout(timer);
  }, [program.grade, program.isAltGi, onComplete]);

  return (
    <ModalPortal>
    <div
      className="modal-backdrop graded-cutin-backdrop"
      style={{ zIndex: 9999, cursor: 'pointer' }}
      onClick={onComplete}
    >
      <div
        className="graded-cutin-card"
        style={{
          background: theme.bg,
          border: `3px solid ${theme.border}`,
          boxShadow: '0 22px 54px rgba(0, 0, 0, 0.78)',
          maxWidth: 640,
          width: '92%',
          padding: '24px 28px',
          color: '#ffffff',
          textAlign: 'center',
          position: 'relative',
        }}
        onClick={(e) => {
          e.stopPropagation();
          onComplete();
        }}
      >
        <div className="mono" style={{ fontSize: 11, letterSpacing: '0.16em', color: theme.accent, fontWeight: 900 }}>
          {theme.subtitle}
        </div>

        <div style={{ margin: '10px 0 6px', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span
            className="mono"
            style={{
              background: theme.badgeBg,
              color: theme.badgeText,
              border: `1.5px solid ${theme.border}`,
              padding: '3px 12px',
              fontSize: 15,
              fontWeight: 900,
            }}
          >
            {program.gradeLabel}
          </span>
          <h2 style={{ margin: 0, fontSize: 28, fontWeight: 900, letterSpacing: '0.04em', textShadow: '0 2px 10px rgba(0,0,0,0.5)' }}>
            {program.name}
          </h2>
        </div>

        <div className="mono" style={{ fontSize: 13, color: '#e2e8f0', fontWeight: 700, marginBottom: 14 }}>
          {program.surface === 'dirt' ? 'ダート' : '芝'} {program.distance}m ／ 1着本賞金 {formatManYen(firstPrizeEst)}
        </div>

        {topFavs.length > 0 && (
          <div
            style={{
              display: 'inline-flex',
              gap: 12,
              flexWrap: 'wrap',
              justifyContent: 'center',
              background: 'rgba(0, 0, 0, 0.36)',
              border: '1px solid rgba(255,255,255,0.2)',
              padding: '8px 14px',
              fontSize: 12,
              marginBottom: 12,
            }}
          >
            {topFavs.map((h) => (
              <span key={h.id} className="mono">
                <strong style={{ color: theme.accent }}>{h.popularity}人気</strong> {h.name}（{h.winOdds.toFixed(1)}倍）
              </span>
            ))}
          </div>
        )}

        <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.75)' }}>
          クリックまたはタップでスキップして即発走 ▶
        </div>
      </div>
    </div>
    </ModalPortal>
  );
};
