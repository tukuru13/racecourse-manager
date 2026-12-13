import React from 'react';
import { ModalPortal } from './ModalPortal';
import { SecretaryAvatar, type SecretaryMood } from './SecretaryAvatar';

export interface SecretaryMilestoneEvent {
  id: string;
  mood: SecretaryMood;
  badge: string;
  title: string;
  quote: string;
  unlockBullets: string[];
  ctaLabel: string;
  ctaTarget: 'program' | 'facilities' | 'racecard' | 'shift_rail' | 'close';
}

export const MILESTONE_DEFINITIONS: Record<string, SecretaryMilestoneEvent> = {
  tier_150: {
    id: 'tier_150',
    mood: 'excited',
    badge: 'JRA認定 150pt 到達！',
    title: '祝・GIII開催認定場に昇格しました！',
    quote: '認定150pt到達を確認しました。当場初のオリジナル重賞創設と馬券発売機能が解禁されました。',
    unlockBullets: [
      'オリジナル GIII 創設枠（1枠目）が解放！名称・距離・開催週を自由に編成可能',
      '重賞開催週にオーナー私財でJRAマークシート馬券を購入可能に',
      '全国ネット投票の売上が増加し、経営規模が一段階拡大',
    ],
    ctaLabel: '📅 年間番組でGIIIを編成する',
    ctaTarget: 'program',
  },
  tier_350: {
    id: 'tier_350',
    mood: 'excited',
    badge: 'JRA認定 350pt 到達！',
    title: '祝・GII開催認定場 ＆ GI前哨戦（トライアル）解禁！',
    quote: '認定350pt到達を確認しました。主要GIの3〜4週前にGIIを編成すると前哨戦ボーナス(+24%)が発動します。',
    unlockBullets: [
      'オリジナル GII 創設枠（2枠目）が解放',
      '主要GIの3〜4週前＆同条件にGIIを編成すると「★GI前哨戦ボーナス(+24%)」発動',
      '「✨ おすすめ配置」で最適なトライアル週をワンクリック設定可能',
    ],
    ctaLabel: '📅 年間番組でGII＆前哨戦を編成',
    ctaTarget: 'program',
  },
  tier_600: {
    id: 'tier_600',
    mood: 'excited',
    badge: 'JRA認定 600pt 到達！',
    title: '祝・国内最高峰 GI 開催認定・名門場へ！',
    quote: '認定600ptに到達しました。国内最高峰GIの主催権限を獲得しました。殿堂馬の輩出を目指しましょう。',
    unlockBullets: [
      'オリジナル GI 創設枠（3枠目）が解放',
      '放映権料・入場者数・全国ネット売上が飛躍的に上昇',
      'GI制覇ホースは当場の「殿堂馬ギャラリー」へ自動殿堂入り',
    ],
    ctaLabel: '📅 オリジナルGIを創設する',
    ctaTarget: 'program',
  },
  tier_850: {
    id: 'tier_850',
    mood: 'excited',
    badge: 'JRA認定 850pt 到達・最終目標達成！',
    title: '祝・国際GI認定（世界基準場）＆ 代替GI誘致解禁！',
    quote: '最終目標・認定850ptに到達しました。世界基準の国際GI開催場への成長を完了しました。',
    unlockBullets: [
      'オリジナル 国際GI 創設枠（4枠目）解放（※国際検疫厩舎 Lv.1以上で海外強豪馬が遠征参戦）',
      '他場改修工事に伴う「代替GI開催」オファーの引き受け資格を獲得',
      '号外PNGジェネレーターで歴史的偉業を1200×630新聞号外としてシェア可能',
    ],
    ctaLabel: '📅 国際GI・代替GIを確認する',
    ctaTarget: 'program',
  },
  first_wear_60: {
    id: 'first_wear_60',
    mood: 'alert',
    badge: '初の芝傷み 60% 超過',
    title: '内ラチ沿いの芝が傷んできました！',
    quote: '連続開催で芝傷みが60%を超えました。放置すると時計がかかり集客やネット売上が落ちてしまいます！',
    unlockBullets: [
      '「仮柵移動（無料）」でA→B→Cコースへ内ラチを移すと傷みを-26%カバーできます',
      '軽めのケアなら「エアレーション補修」、Cコース到達後は「全面芝張替」で0%回復できます',
      '芝傷みが進むと「外差し傾向」のトラックバイアスに変化します',
    ],
    ctaLabel: '🌿 今すぐ仮柵移動で芝を守る',
    ctaTarget: 'shift_rail',
  },
  first_crisis: {
    id: 'first_crisis',
    mood: 'alert',
    badge: '初の資金ショート警戒',
    title: '経営資金が危険水域（¥300万未満）です！',
    quote: 'オーナー、固定維持費が重く資金繰りが厳しくなっています。今すぐ救済策で立て直しましょう！',
    unlockBullets: [
      '「オーナー私財からの緊急増資」で法人キャッシュを即座に補充できます',
      '資金¥300万未満の危機時限定で、大物馬主・黒川氏から「無利子つなぎ融資」を受けられます',
      'つなぎ融資は今後の黒字開催からのみ自動分割返済されるため安心です',
    ],
    ctaLabel: '💰 財務・救済画面を開く',
    ctaTarget: 'facilities',
  },
};

interface SecretaryMilestoneModalProps {
  event: SecretaryMilestoneEvent | null;
  onAction: (target: SecretaryMilestoneEvent['ctaTarget']) => void;
  onClose: () => void;
}

export const SecretaryMilestoneModal: React.FC<SecretaryMilestoneModalProps> = ({
  event,
  onAction,
  onClose,
}) => {
  if (!event) return null;

  return (
    <ModalPortal>
    <div className="modal-backdrop">
      <div className="modal-window" style={{ maxWidth: 560 }}>
        <div className="modal-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span
              className="tag-pill mono"
              style={{
                background: event.mood === 'alert' ? '#b91c1c' : '#c49d40',
                color: event.mood === 'alert' ? '#ffffff' : '#08140d',
              }}
            >
              {event.badge}
            </span>
            <strong style={{ color: '#ffffff', fontSize: 13 }}>運営秘書ロボからの重要通知</strong>
          </div>
          <button type="button" className="btn btn-turf" style={{ minHeight: 28, padding: '2px 10px' }} onClick={onClose}>
            閉じる
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
            <SecretaryAvatar mood={event.mood} size={74} />
            <div>
              <h3 style={{ margin: '0 0 6px', fontSize: 16, fontWeight: 900, color: '#fde68a' }}>{event.title}</h3>
              <p style={{ margin: 0, fontSize: 12.5, color: '#e6f4ec', lineHeight: 1.55 }}>「{event.quote}」</p>
            </div>
          </div>

          <div
            style={{
              background: '#07140d',
              border: '1px solid #2b543e',
              padding: '10px 12px',
              fontSize: 12,
            }}
          >
            <div style={{ fontWeight: 900, color: '#86efac', marginBottom: 6 }}>
              {event.mood === 'alert' ? '▼ いま取るべき対策' : '▼ 新しく解放された機能・効果'}
            </div>
            <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 5, color: '#f3efe4', lineHeight: 1.5 }}>
              {event.unlockBullets.map((b, i) => (
                <li key={i}>{b}</li>
              ))}
            </ul>
          </div>
        </div>
        <div className="modal-footer" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-turf" onClick={onClose}>
            あとで確認する
          </button>
          <button type="button" className="btn btn-brass" onClick={() => onAction(event.ctaTarget)}>
            {event.ctaLabel}
          </button>
        </div>
      </div>
    </div>
    </ModalPortal>
  );
};
