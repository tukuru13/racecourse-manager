import type { NpcId, NpcState } from '../types/game';

export interface NpcMaster {
  id: NpcId;
  name: string;
  title: string;
  partyCostWallet: number; // VIP交際パーティ費用 (私財 万円)
  perksByLevel: [string, string, string, string, string];
  greeting: string;
}

export const NPC_MASTERS: Record<NpcId, NpcMaster> = {
  jockey: {
    id: 'jockey',
    name: '蒼井 ハヤト',
    title: '地元出身の若きエース騎手',
    partyCostWallet: 25,
    perksByLevel: [
      'Lv.1: 地元開催の来場者数 +3%',
      'Lv.2: パドック本音リーク（当日絶好調馬ヒント）解放・来場+6%',
      'Lv.3: 展開ペース予想ヒント解放・地元重賞ファン熱気+8%',
      'Lv.4: 創設重賞のネット投票売上 +8%・来場+10%',
      'Lv.5: 看板ジョッキー効果（重賞開催日の集客+15%・本命気配高精度リーク）',
    ],
    greeting: '「オーナーが作ったこのターフ、めちゃくちゃ乗りやすいっすよ！もっとファンを沸かせましょう！」',
  },
  trainer: {
    id: 'trainer',
    name: '神崎 源蔵',
    title: '名伯楽・ベテラン調教師',
    partyCostWallet: 30,
    perksByLevel: [
      'Lv.1: 芝傷み進行を -5% 軽減',
      'Lv.2: 芝傷み軽減 -10%・馬場品質スコア +8pt',
      'Lv.3: 有力管理馬の遠征登録（出走馬レベル上昇）・芝傷み軽減 -16%',
      'Lv.4: コースレコード更新時の認定スコア＆注目ボーナス強化',
      'Lv.5: 名門厩舎全面バックアップ（芝傷み -22%・馬場品質スコア +24pt）',
    ],
    greeting: '「馬場造園課の仕事ぶりで競馬場の格が決まる。脚元に優しい良質な芝を頼むぞ、オーナー。」',
  },
  owner: {
    id: 'owner',
    name: '黒川 龍之介',
    title: '日本馬主協会の重鎮・大物馬主',
    partyCostWallet: 40,
    perksByLevel: [
      'Lv.1: 設備建設コスト -5% 割引・緊急時の無利子つなぎ融資枠(¥800万)',
      'Lv.2: 設備建設コスト -10% 割引・重賞賞金協賛(負担-5%)',
      'Lv.3: 設備建設コスト -15% 割引・重賞賞金協賛(負担-10%)・融資枠(¥1,500万)',
      'Lv.4: 設備建設コスト -20% 割引・重賞賞金協賛(負担-12%)',
      'Lv.5: 最大パトロン優待（設備建設費 -25%・重賞賞金負担 -15%・無利子融資枠 ¥2,500万）',
    ],
    greeting: '「地方から国際GIを目指す心意気、気に入った。資金繰りや設備投資で困ったらいつでも声をかけたまえ。」',
  },
};

export function createInitialNpcs(): Record<NpcId, NpcState> {
  return {
    jockey: { id: 'jockey', name: NPC_MASTERS.jockey.name, title: NPC_MASTERS.jockey.title, intimacyLv: 1, intimacyExp: 0 },
    trainer: { id: 'trainer', name: NPC_MASTERS.trainer.name, title: NPC_MASTERS.trainer.title, intimacyLv: 1, intimacyExp: 0 },
    owner: { id: 'owner', name: NPC_MASTERS.owner.name, title: NPC_MASTERS.owner.title, intimacyLv: 1, intimacyExp: 0 },
  };
}
