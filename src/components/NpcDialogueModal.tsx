import React, { useMemo, useState } from 'react';
import { NPC_MASTERS } from '../data/npcs';
import { NPC_PORTRAITS } from '../data/pixelAssets';
import { getPrefectureById } from '../data/prefectures';
import { calculateTotalFixedMaintenance, getActiveMeetingProgram } from '../engine/economyEngine';
import { formatFinishClock } from '../engine/racePhysicsEngine';
import { computeTodayTrackBias } from '../engine/turfEngine';
import type { GameState, NpcId } from '../types/game';
import { ModalPortal } from './ModalPortal';
import { formatManYen } from './PersistentHudAndNav';

interface DialogueTurn {
  speaker: 'npc' | 'owner';
  name: string;
  text: string;
}

interface ReplyBranch {
  id: string;
  ownerReply: string;
  npcFollowUp: string;
}

interface TopicOption {
  id: string;
  label: string;
  isSpecialEvent?: boolean;
  lockedHint?: string;
  openingTurns: DialogueTurn[];
  replyBranches: [ReplyBranch, ReplyBranch];
}

interface NpcDialogueModalProps {
  open: boolean;
  npcId: NpcId;
  state: GameState;
  vipPartyMode?: boolean;
  onClose: () => void;
}

function getSeasonLabel(month: number): string {
  if (month >= 3 && month <= 5) return '春';
  if (month >= 6 && month <= 8) return '夏';
  if (month >= 9 && month <= 11) return '秋';
  return '冬';
}

function getWeatherLabel(weather: GameState['weather']): string {
  return weather === 'rain' ? '雨天' : weather === 'cloudy' ? '曇天' : '晴天';
}

function buildNpcTopics(npcId: NpcId, state: GameState): TopicOption[] {
  const npc = state.npcs[npcId];
  const pref = getPrefectureById(state.prefectureId);
  const program = getActiveMeetingProgram(state);
  const bias = computeTodayTrackBias(state.course, state.turf, program.surface);
  const fav = [...state.currentField].sort((a, b) => a.popularity - b.popularity)[0];
  const darkHorse = [...state.currentField].sort((a, b) => b.dailyForm - a.dailyForm || b.speed - a.speed)[0];
  const latest = state.history[0] ?? null;
  const isPostRace = state.meetingSettledThisWeek && latest !== null;
  const fixedMaint = calculateTotalFixedMaintenance(state.facilityLevels);
  const season = getSeasonLabel(state.month);
  const weatherLabel = getWeatherLabel(state.weather);
  const lastProfit = state.lastPL?.operatingProfit ?? latest?.operatingProfit ?? 0;
  const isDeficit = lastProfit < 0;

  if (npcId === 'jockey') {
    const firstTopic: TopicOption = isPostRace && latest
      ? {
          id: 'post_race_review',
          label: '🏁 さきほどのレース感想',
          openingTurns: [
            {
              speaker: 'owner',
              name: 'オーナー',
              text: `蒼井騎手、さきほどの「${latest.raceName}」お疲れ様でした！騎乗してみて手応えはどうでしたか？`,
            },
            {
              speaker: 'npc',
              name: npc.name,
              text: `いやあ熱かったですね！勝った${latest.winnerName}（勝ち時計${formatFinishClock(latest.winTimeSec)}）は、${latest.winnerPop === 1 ? '1番人気の貫禄そのままに押し切りましたね。' : latest.winnerPop >= 4 ? `${latest.winnerPop}人気の伏兵ながら見事な一撃！スタンドがどよめきましたよ！` : '勝負どころの反応が抜群でした。'}${state.turf.wear >= 65 ? ` ただ、内ラチ沿いの芝傷み（${state.turf.wear}%）がかなり響いてきています。` : ' 馬場の踏み込みも良好でしたよ！'}`,
            },
          ],
          replyBranches: [
            {
              id: 'r1',
              ownerReply: '次開催に向けて馬場整備をしっかり進めるよ。',
              npcFollowUp: 'ありがとうございます！きれいな芝なら各馬が全力を出せるので、さらに熱い名勝負をお見せできます！',
            },
            {
              id: 'r2',
              ownerReply: 'この盛り上がりを次の重賞につなげよう！',
              npcFollowUp: `もちろんです！${state.accreditation.total >= 150 ? '重賞のファンファーレが鳴ると騎手も気合が一段違いますからね！' : 'まずは認定150ptのGIII創設に向けて勝ち星を積み上げます！'}`,
            },
          ],
        }
      : {
          id: 'pre_race_paddock',
          label: '👀 パドック注目馬を聞く',
          openingTurns: [
            {
              speaker: 'owner',
              name: 'オーナー',
              text: `今週の「${program.name}」に向けて、パドックや追い切りで気配の良い馬はいますか？`,
            },
            {
              speaker: 'npc',
              name: npc.name,
              text: fav
                ? `中心はやはり${fav.waku}枠${fav.name}（単勝${fav.winOdds.toFixed(1)}倍・${fav.style}）ですね。${npc.intimacyLv >= 2 && darkHorse ? `ただオーナーだけに言うと、${darkHorse.waku}枠${darkHorse.name}の歩様と気合乗りが抜群ですよ！` : '親密度が上がれば、さらに踏み込んだパドックの裏気配もお伝えできます。'}`
                : '今週は休催週ですが、来週に向けて各厩舎の追い切りピッチが上がっていますよ！',
            },
          ],
          replyBranches: [
            {
              id: 'r1',
              ownerReply: '参考になる！馬券や展開予想のヒントにするよ。',
              npcFollowUp: 'ゲートが開く瞬間まで気が抜けませんが、オーナーの期待に応える騎乗をお見せします！',
            },
            {
              id: 'r2',
              ownerReply: '本日のトラックバイアスとの相性はどうかな？',
              npcFollowUp: `今日は「${bias.label}」なので、${bias.id === 'inner_front' ? '内枠の先行勢がしぶとく粘りそうですよ。' : bias.id === 'outer_closer' ? '直線で外へ持ち出せる差し馬が怖いですね。' : '力通りの真っ向勝負になりそうです！'}`,
            },
          ],
        };

    return [
      firstTopic,
      {
        id: 'course_tactics',
        label: '🏇 コース攻略・バイアス',
        openingTurns: [
          {
            speaker: 'owner',
            name: 'オーナー',
            text: `現在のコース（${state.course.direction === 'right' ? '右回り' : '左回り'}・直線${state.course.straightLength}m）の攻略ポイントを教えてください。`,
          },
          {
            speaker: 'npc',
            name: npc.name,
            text: `今の馬場は「${bias.label}」（クッション値${state.turf.cushionValue}）。${state.course.straightLength === 525 ? '525mの長い直線は瞬発力の我慢比べです。' : state.course.straightLength === 310 ? '310mの短直線は4角のポジション取りが命です。' : '410mの王道直線は自在性が問われます。'}${state.course.hasSteepHill ? 'ゴール前の急坂でパワー不足の馬は止まりますね。' : ''}`,
          },
        ],
        replyBranches: [
          {
            id: 'r1',
            ownerReply: '仮柵の運用でバイアスをコントロールしてみるよ。',
            npcFollowUp: 'いいですね！A→B→Cと仮柵を動かすだけでレース展開がガラッと変わって玄人ファンも喜びますよ！',
          },
          {
            id: 'r2',
            ownerReply: '騎手として乗っていて一番気持ちいい瞬間は？',
            npcFollowUp: 'やっぱり残り200mでスタンドの大歓声が一気に押し寄せてくる瞬間ですね！鳥肌が立ちますよ！',
          },
        ],
      },
      {
        id: 'season_weather',
        label: `🌤 ${season}・${weatherLabel}の乗り心地`,
        openingTurns: [
          {
            speaker: 'owner',
            name: 'オーナー',
            text: `${state.month}月（${season}）の${weatherLabel}コンディションですが、騎手から見て馬場や気候はどうですか？`,
          },
          {
            speaker: 'npc',
            name: npc.name,
            text:
              state.weather === 'rain'
                ? `雨の${state.turf.going}馬場は蹄が滑るのでパワー型が有利ですね。スタンドのお客様も濡れやすいので、屋根や直通駅デッキがあると歓声が落ちにくいですよ。`
                : state.month === 1 || state.month === 2
                  ? '真冬の乾燥した芝は締まっていますが、寒さで来場客が減りやすい時期です。熱い接戦でスタンドを温めたいですね！'
                  : `${season}の${weatherLabel}は絶好の競馬日和！${pref.name}の風が気持ちよくて馬の気合乗りも最高ですよ。`,
          },
        ],
        replyBranches: [
          {
            id: 'r1',
            ownerReply: '悪天候でも快適に観戦できる設備を整えていくよ。',
            npcFollowUp: '心強いですね！雨の日でも満員のスタンドで乗れる日を楽しみにしてます！',
          },
          {
            id: 'r2',
            ownerReply: '馬の安全第一で頼むよ。',
            npcFollowUp: 'もちろんです！オーナーが芝傷み（現在' + state.turf.wear + '%）を気にかけてくれるので安心して追えます！',
          },
        ],
      },
      {
        id: 'local_fans',
        label: '📣 地元ファンの評判',
        openingTurns: [
          {
            speaker: 'owner',
            name: 'オーナー',
            text: `${pref.name}の地元ファンやスタンドの反応はどう感じていますか？`,
          },
          {
            speaker: 'npc',
            name: npc.name,
            text: `今のファン熱気は${state.fanHype}pt！${state.fanHype >= 80 ? '検量室まで届く大歓声で、地元に完全に定着しましたね！' : state.turf.wear >= 80 ? 'ただ、最近は芝がボロボロだという声も少し聞こえます…。' : '少しずつ常連さんが増えて、ご当地グルメ横丁も賑わっていますよ。'}`,
          },
        ],
        replyBranches: [
          {
            id: 'r1',
            ownerReply: 'ご当地グルメと重賞でさらに盛り上げよう！',
            npcFollowUp: `賛成です！${pref.gourmetName}を食べながらGI観戦できたら最高の名所になりますね！`,
          },
          {
            id: 'r2',
            ownerReply: '経営が厳しい時もあるけど必ず応えてみせるよ。',
            npcFollowUp: isDeficit
              ? '直近は少し赤字だったと聞きましたが、僕らがレースで沸かせてお客さんを呼び戻します！'
              : 'その意気です！僕もウィナーズサークルで何度でも笑顔を届けますよ！',
          },
        ],
      },
      {
        id: 'graded_ambition',
        label: '🏆 重賞・GIへの抱負',
        openingTurns: [
          {
            speaker: 'owner',
            name: 'オーナー',
            text: `当場の認定スコアは現在${state.accreditation.total}ptです。今後の重賞戦線への意気込みを聞かせてください。`,
          },
          {
            speaker: 'npc',
            name: npc.name,
            text:
              state.accreditation.total >= 600
                ? 'ついにGI開催場ですね！全国トップジョッキーが集う大舞台で、当場生え抜きとして絶対に負けられません！'
                : `まずは${state.accreditation.total < 150 ? '150ptのGIII創設' : state.accreditation.total < 350 ? '350ptのGII前哨戦' : '600ptのGI昇格'}ですね！一歩ずつ歴史を刻んでいきましょう。`,
          },
        ],
        replyBranches: [
          {
            id: 'r1',
            ownerReply: '当場のオリジナル重賞を全国区の名レースにしよう！',
            npcFollowUp: 'はい！実況で名前が轟くような伝説のレースを一緒に作りましょう！',
          },
          {
            id: 'r2',
            ownerReply: '親密度も上げてさらに連携を深めていこう。',
            npcFollowUp: `現在Lv.${npc.intimacyLv}ですね！もっと信頼を深めて、重賞集客もパドック情報も全力で支えます！`,
          },
        ],
      },
      {
        id: 'special_jockey_consult',
        label: '✨ 【固有相談】地元ファンの本音要望',
        isSpecialEvent: true,
        lockedHint: npc.intimacyLv < 2 ? '親密度 Lv.2 で解放' : undefined,
        openingTurns: [
          {
            speaker: 'npc',
            name: npc.name,
            text: `オーナー、親密度がLv.${npc.intimacyLv}まで深まったので、スタンドのファンから直接預かった本音の要望をお伝えします！`,
          },
          {
            speaker: 'npc',
            name: npc.name,
            text:
              (state.facilityLevels.turf_vision ?? 1) < 2
                ? '「大型ターフビジョンをもっと大きくして、残り200mのラップとオッズを見やすくしてほしい！」という声が一番多いですよ。'
                : (state.facilityLevels.transit_gate ?? 0) < 1
                  ? '「雨の日のアクセスが大変だから、直通駅デッキ＆シャトル網ができると毎週通える！」と熱望されています。'
                  : '「次はオリジナル重賞を名物レースにして、全国から遠征ファンが来る聖地にしてほしい！」と期待が高まっていますよ！',
          },
        ],
        replyBranches: [
          {
            id: 'r1',
            ownerReply: '生の声は本当にありがたい。優先投資の計画に組み込むよ！',
            npcFollowUp: 'ファンの声を聞いてくれるオーナーで本当に良かったです！これからも現場の空気を真っ先に届けますね！',
          },
          {
            id: 'r2',
            ownerReply: 'まずは資金繰りを固めてから確実に実現させるよ。',
            npcFollowUp: 'さすが堅実な経営判断ですね。実現の日まで僕らがレースで熱気を保ち続けます！',
          },
        ],
      },
    ];
  }

  if (npcId === 'trainer') {
    const firstTopic: TopicOption = isPostRace && latest
      ? {
          id: 'post_race_turf',
          label: '🏁 直近レースと芝のダメージ',
          openingTurns: [
            {
              speaker: 'owner',
              name: 'オーナー',
              text: `神崎先生、さきほどの「${latest.raceName}」後の芝コースのダメージはどう見ていますか？`,
            },
            {
              speaker: 'npc',
              name: npc.name,
              text: `勝った${latest.winnerName}（${formatFinishClock(latest.winTimeSec)}）は見事な脚だったな。ただ、今の芝傷みは${state.turf.wear}%・クッション値${state.turf.cushionValue}だ。${state.turf.wear >= 85 ? 'はっきり言って限界を超えている！このまま放置すれば有力馬は遠征を避け、売上も大赤字になるぞ。' : state.turf.wear >= 65 ? '内ラチの掘れが目立ち始めた。早めに仮柵移動かエアレーションを打っておけ。' : 'まだ十分に耐えられる状態だ。良い管理ができているな。'}`,
            },
          ],
          replyBranches: [
            {
              id: 'r1',
              ownerReply: 'すぐ馬場メンテナンスの判断をします！',
              npcFollowUp: 'うむ、その素早さが名門場を作る。馬の脚元を守ることが結果的に最高収益へつながるのだ。',
            },
            {
              id: 'r2',
              ownerReply: '今回の勝ち馬の走りはどう評価されましたか？',
              npcFollowUp: `${latest.winnerPop === 1 ? '人気馬が力を出し切れるフェアな馬場だった証拠だ。' : '展開と馬場バイアスが噛み合った見事な激走だったな。'}次も良いレースを頼むぞ。`,
            },
          ],
        }
      : {
          id: 'pre_race_turf',
          label: '🌿 本日の芝・馬場診断',
          openingTurns: [
            {
              speaker: 'owner',
              name: 'オーナー',
              text: `神崎先生、本日の芝コンディション（${state.turf.going}・傷み${state.turf.wear}%・CV${state.turf.cushionValue}）の診断をお願いします。`,
            },
            {
              speaker: 'npc',
              name: npc.name,
              text:
                state.turf.wear >= 85
                  ? `傷み${state.turf.wear}%は危険水域だ！美浦・栗東の調教師仲間からも「あそこは馬場が荒れすぎている」と敬遠の声が出始めているぞ！`
                  : state.turf.wear >= 65
                    ? `傷み${state.turf.wear}%で内が荒れてきたな。${state.turf.railCourse !== 'C' ? '仮柵を移動すれば無料で-26%カバーできるぞ。' : 'Cコース最外だ。全面芝張替を検討すべきタイミングだな。'}`
                    : `傷み${state.turf.wear}%・CV${state.turf.cushionValue}なら文句なしの良質ターフだ。各馬が安心してトップスピードに乗れるぞ。`,
            },
          ],
          replyBranches: [
            {
              id: 'r1',
              ownerReply: '仮柵と養生方針を組み合わせてベストを保ちます。',
              npcFollowUp: `よし。私の親密度（現在Lv.${npc.intimacyLv}）による芝摩耗軽減も活かしつつ、計画的に回していけ。`,
            },
            {
              id: 'r2',
              ownerReply: '暗渠排水設備への投資効果は大きいですか？',
              npcFollowUp: `現在Lv.${state.facilityLevels.drainage_turf ?? 0}だな。雨天時の馬場悪化と摩耗を劇的に抑えるので、中盤以降は最優先級の投資だぞ。`,
            },
          ],
        };

    return [
      firstTopic,
      {
        id: 'raider_trend',
        label: '🐎 有力馬の遠征動向',
        openingTurns: [
          {
            speaker: 'owner',
            name: 'オーナー',
            text: '東西トレセンの有力厩舎から、当場への遠征意欲はどうですか？',
          },
          {
            speaker: 'npc',
            name: npc.name,
            text:
              state.turf.wear >= 85
                ? '正直に言うぞ。今のボロボロの芝ではGI級の有力馬は脚元を恐れて回避する。まずは芝を治すのが先決だ！'
                : state.accreditation.total >= 350
                  ? `認定${state.accreditation.total}ptまで上がり、主要GIの3〜4週前のトライアル重賞には東西のエース級が挙って登録したがっているぞ。`
                  : `まだ認定${state.accreditation.total}ptだが評判は上々だ。150ptのGIII、350ptのGII前哨戦が揃えば一気にスター馬が集まり始めるぞ。`,
          },
        ],
        replyBranches: [
          {
            id: 'r1',
            ownerReply: '実名GIの前哨戦カレンダーを狙って重賞を編成します！',
            npcFollowUp: '賢明だ！大阪杯・日本ダービー・天皇賞（秋）の3〜4週前を押さえれば遠征馬の質が跳ね上がるぞ。',
          },
          {
            id: 'r2',
            ownerReply: '将来は海外強豪馬も呼びたいんです。',
            npcFollowUp: '国際検疫厩舎と認定850ptだな。維持費は重いが、世界の名馬が走る姿はホースマン全員の夢だ！',
          },
        ],
      },
      {
        id: 'season_turf_care',
        label: `🌦 ${season}・${weatherLabel}の馬場養生`,
        openingTurns: [
          {
            speaker: 'owner',
            name: 'オーナー',
            text: `${state.month}月（${season}）・${weatherLabel}の時期に気をつけるべき養生方針はありますか？`,
          },
          {
            speaker: 'npc',
            name: npc.name,
            text:
              state.weather === 'rain' || state.month === 6
                ? '雨や梅雨時は「深根タフ養生」に切り替えると傷み進行を抑えられる。コストは増えるが放置赤字より遥かに安くつくぞ。'
                : state.month === 1 || state.month === 2
                  ? '真冬は集客が落ち込みやすい閑散期だ。無理に高速野芝でコストをかけるより「標準養生管理」で固定費を抑えるのも手だ。'
                  : '気候が安定している時期は「高速野芝仕上げ」でレコード更新とファン熱気アップを狙うのも面白いぞ。',
          },
        ],
        replyBranches: [
          {
            id: 'r1',
            ownerReply: '季節に合わせて養生方針を切り替えてみます！',
            npcFollowUp: 'それでこそ一流の馬場管理者だ。コストと傷みのバランス感覚が問われるぞ。',
          },
          {
            id: 'r2',
            ownerReply: '休催週の自然回復も計算に入れます。',
            npcFollowUp: 'うむ、月2回の開催ペースなら合間の休催週で芝が息を吹き返す。無理な連戦を避けるのも立派な戦略だ。',
          },
        ],
      },
      {
        id: 'course_opinion',
        label: '📐 コース特性・改修意見',
        openingTurns: [
          {
            speaker: 'owner',
            name: 'オーナー',
            text: `現在のコース設計（直線${state.course.straightLength}m・${state.course.hasSteepHill ? '急坂あり' : '平坦'}・${state.course.hasInnerDirt ? '内ダート併設' : '芝専用'}）をどう評価しますか？`,
          },
          {
            speaker: 'npc',
            name: npc.name,
            text: `${state.course.hasInnerDirt ? '内ダートがあるおかげで芝を休ませながらダート重賞も回せるな。' : '内ダートを併設すると、冬のフェブラリーS前哨戦など番組の幅が大きく広がるぞ。'}${state.course.hasSteepHill ? '急坂は名馬の底力を試す最高の舞台装置だ。' : '平坦コースはスピード決着で時計が出やすい個性がある。'}`,
          },
        ],
        replyBranches: [
          {
            id: 'r1',
            ownerReply: '資金が貯まったら内ダートやコース改修も検討します。',
            npcFollowUp: '大型改修は資金に余裕がある時にやれ。まずは日々の馬場品質を磨くのが王道だ。',
          },
          {
            id: 'r2',
            ownerReply: '今のコース個性を活かした名物重賞を作ります！',
            npcFollowUp: 'いい心がけだ！コース形態と距離が噛み合った重賞は、何十年も語り継がれるぞ。',
          },
        ],
      },
      {
        id: 'stable_finance',
        label: '💰 経営状況と厩舎の期待',
        openingTurns: [
          {
            speaker: 'owner',
            name: 'オーナー',
            text: `今の経営資金は${formatManYen(state.cash)}です。厩舎サイドから見て経営面の要望はありますか？`,
          },
          {
            speaker: 'npc',
            name: npc.name,
            text: isDeficit
              ? '直近の開催が赤字だったと聞いたぞ。重賞は賞金負担も重いから、馬場や天候で客が落ちる週は特に注意が必要だ。'
              : '健全な黒字経営は我々ホースマンにとっても安心材料だ。無理な借金に頼らず、着実に格を上げてくれ。',
          },
        ],
        replyBranches: [
          {
            id: 'r1',
            ownerReply: '黒字を積み上げて必ずGI開催場に育てます！',
            npcFollowUp: '期待しているぞ！その時はうちの最高傑作を必ず出走させてやる。',
          },
          {
            id: 'r2',
            ownerReply: '馬主さんや騎手とも連携して乗り切ります。',
            npcFollowUp: '競馬は人馬と運営のチーム戦だ。いつでも相談に来い。',
          },
        ],
      },
      {
        id: 'special_trainer_consult',
        label: '✨ 【固有相談】新設重賞の距離提案',
        isSpecialEvent: true,
        lockedHint: npc.intimacyLv < 2 ? '親密度 Lv.2 で解放' : undefined,
        openingTurns: [
          {
            speaker: 'npc',
            name: npc.name,
            text: `オーナー、親密度Lv.${npc.intimacyLv}のよしみで、東西の調教師たちが今もっとも求めている重賞条件を教えてやろう。`,
          },
          {
            speaker: 'npc',
            name: npc.name,
            text:
              state.course.straightLength === 525
                ? '「直線525mの大箱コースなら、芝2000m〜2400mの王道中距離重賞を作ってほしい！」とクラシック陣営が熱望しているぞ。天皇賞やダービーの前哨戦に完璧だ！'
                : state.course.straightLength === 310
                  ? '「小回り急坂なら芝1200m〜1600mの電撃スプリント／マイル重賞が面白い！」と短距離陣営が色めき立っているぞ。高松宮記念・スプリンターズS前哨戦に最適だ！'
                  : '「バランス型410mなら芝1800m〜2000mのGIIトライアルが最も有力馬が集まりやすい！」と現場で評判だぞ。',
          },
        ],
        replyBranches: [
          {
            id: 'r1',
            ownerReply: 'その距離条件でオリジナル重賞を編成してみます！',
            npcFollowUp: 'おお、楽しみだ！うちの看板馬も真っ先に登録させてもらうぞ！',
          },
          {
            id: 'r2',
            ownerReply: '年間番組タブのおすすめ配置と合わせて検討します！',
            npcFollowUp: '他場GIの裏開催だけは避けて、ベストな週を選んでくれ！',
          },
        ],
      },
    ];
  }

  // owner (大物馬主・黒川 龍之介)
  const ownerFirstTopic: TopicOption = isPostRace && latest
    ? {
        id: 'post_race_pl',
        label: '📊 直近開催の収支講評',
        openingTurns: [
          {
            speaker: 'owner',
            name: 'オーナー',
            text: `黒川さん、さきほどの「${latest.raceName}」の決算が出ました（営業損益 ${latest.operatingProfit >= 0 ? '+' : ''}${formatManYen(latest.operatingProfit)}）。どう評価されますか？`,
          },
          {
            speaker: 'npc',
            name: npc.name,
            text:
              latest.operatingProfit < 0
                ? `厳しい数字が出たな（${formatManYen(latest.operatingProfit)}）。${state.turf.wear >= 65 ? `芝傷み${state.turf.wear}%による集客・ネット売上減が致命傷だ。` : state.weather === 'rain' ? '雨天の客足減少と固定費が重なったな。' : '賞金負担と固定維持費に対して売上が足りなかったな。'}原因を潰せば次は必ず黒字に戻せる。`
                : `見事な黒字決算だ（+${formatManYen(latest.operatingProfit)}・来場${latest.attendance.toLocaleString()}人）！勝った${latest.winnerName}の走りも華があった。だが浮かれて維持費を増やしすぎるなよ。`,
          },
        ],
        replyBranches: [
          {
            id: 'r1',
            ownerReply: '収支内訳を分析して次の投資と馬場管理に活かします！',
            npcFollowUp: 'その冷静な数字感覚があれば大丈夫だ。経営とは「稼ぐ力」と「固定費の規律」の両輪だからな。',
          },
          {
            id: 'r2',
            ownerReply: '役員報酬も確保しつつ私財戦略も進めます。',
            npcFollowUp: 'うむ、私財は馬券・記念碑・VIP交際の源泉だ。法人キャッシュとのバランスを見極めたまえ。',
          },
        ],
      }
    : {
        id: 'facility_invest',
        label: '🏗 設備投資・維持費の相談',
        openingTurns: [
          {
            speaker: 'owner',
            name: 'オーナー',
            text: `黒川さん、現在の経営資金は${formatManYen(state.cash)}、固定維持費は${formatManYen(fixedMaint)}/開催です。次の投資戦略をどう見るべきでしょう？`,
          },
          {
            speaker: 'npc',
            name: npc.name,
            text: `Lv.3以降の大型設備は建設費も維持費も急激に重くなる。${state.cash < 2000 ? '今はキャッシュが薄い。無理な増築は避け、開催で内部留保を厚くせよ。' : 'まずは維持費の軽い「グルメ横丁」やネット売上が伸びる「パドック＆放送席」を優先し、スタンド増築は来場者が上限に近づいてからにせよ。'}`,
          },
        ],
        replyBranches: [
          {
            id: 'r1',
            ownerReply: '固定維持費が膨らみすぎないよう優先順位を絞ります！',
            npcFollowUp: `賢明だ。私との親密度（現在Lv.${npc.intimacyLv}）による建設費-${Math.min(25, npc.intimacyLv * 5)}%割引も有効に使い給え。`,
          },
          {
            id: 'r2',
            ownerReply: '思い切って攻めの大型投資も考えています。',
            npcFollowUp: '攻めるなら重賞開催週の収益で回収できる見込みを立ててからにせよ。万一の危機（¥300万未満）にはつなぎ融資で支えてやる。',
          },
        ],
      };

  return [
    ownerFirstTopic,
    {
      id: 'sponsor_terms',
      label: '💎 重賞協賛・賞金負担',
      openingTurns: [
        {
          speaker: 'owner',
          name: 'オーナー',
          text: '重賞は賞金と運営費がかなり重いですね。馬主会の協賛を最大化するコツはありますか？',
        },
        {
          speaker: 'npc',
          name: npc.name,
          text: `GIIIでも数千万円、GIともなれば1億円超の負担がかかるのが現実の競馬経営だ。私の親密度（現在Lv.${npc.intimacyLv}）が上がれば最大-15%まで賞金協賛できる。さらに空き週や前哨戦ボーナスを狙って売上を最大化せよ。`,
        },
      ],
      replyBranches: [
        {
          id: 'r1',
          ownerReply: '他場GIの裏開催を避けて確実に黒字化させます！',
          npcFollowUp: 'そうだ！有馬記念や日本ダービーの裏にぶつける愚だけは避けたまえ。',
        },
        {
          id: 'r2',
          ownerReply: 'VIP交際パーティで親密度を上げて協賛を強化します！',
          npcFollowUp: '月1回の懇親を楽しみにしているぞ。馬主会への口利きは任せたまえ。',
        },
      ],
    },
    {
      id: 'management_eval',
      label: '📈 当場の経営評価',
      openingTurns: [
        {
          speaker: 'owner',
          name: 'オーナー',
          text: `現在の「${state.trackName}」（認定${state.accreditation.total}pt・${state.meetingCount}回開催）の経営ぶりはどう映っていますか？`,
        },
        {
          speaker: 'npc',
          name: npc.name,
          text:
            state.accreditation.total >= 600
              ? `見事だ！名実ともに国内トップクラスのGI開催場だな。${isDeficit ? 'ただ直近の赤字だけは油断するな。' : '財務規律も盤石だ。'}`
              : state.accreditation.total >= 150
                ? 'GIII開催場として軌道に乗ったな。ここからは「芝管理×設備投資×前哨戦編成」の総合力が試されるぞ。'
                : 'まだ開業間もない挑戦者だが、焦らず黒字を積み上げて150ptの壁を突破したまえ。',
        },
      ],
      replyBranches: [
        {
          id: 'r1',
          ownerReply: '最終目標の国際GI開催場（850pt）まで駆け上がります！',
          npcFollowUp: 'その志が気に入った。日本の競馬史に名を刻む第11の競馬場にしてみせたまえ！',
        },
        {
          id: 'r2',
          ownerReply: 'まずは赤字を出さない堅実な足場固めを徹底します。',
          npcFollowUp: '名経営者の鉄則だな。キャッシュこそ最大の武器だ。',
        },
      ],
    },
    {
      id: 'weather_season_risk',
      label: `🌧 ${season}・悪天候のリスク管理`,
      openingTurns: [
        {
          speaker: 'owner',
          name: 'オーナー',
          text: `${state.month}月（${season}）・${weatherLabel}ですが、天候や閑散期による赤字リスクをどう防ぐべきでしょう？`,
        },
        {
          speaker: 'npc',
          name: npc.name,
          text: '雨天は来場者が最大4割以上落ち、真冬（1〜2月）も閑散期で客足が鈍る。直通駅デッキやスタンド屋根で雨天耐性を高めるか、真冬は無理に高コスト重賞をぶつけない編成判断が重要だ。',
        },
      ],
      replyBranches: [
        {
          id: 'r1',
          ownerReply: '雨天対策として直通駅デッキの優先度を上げます！',
          npcFollowUp: '良い判断だ。梅雨時の6月開催でも客足が崩れにくくなるぞ。',
        },
        {
          id: 'r2',
          ownerReply: '重賞は気候と需要の良い春秋・年末に集中させます！',
          npcFollowUp: '実に見事なカレンダー戦略だ。繁忙期に重賞を当てるのが収益最大化の王道だな。',
        },
      ],
    },
    {
      id: 'intl_vision',
      label: '🌍 国際GI・名門場への道',
      openingTurns: [
        {
          speaker: 'owner',
          name: 'オーナー',
          text: '認定850ptの先にある国際GIと代替GI誘致について、オーナーとして今から備えるべき点は？',
        },
        {
          speaker: 'npc',
          name: npc.name,
          text: '国際検疫厩舎は建設費1億2,000万、維持費も極めて重い。GII/GIで数億円の内部留保を築いてから一気に整備するのが定石だ。慌てて建てると固定費で首が絞まるぞ。',
        },
      ],
      replyBranches: [
        {
          id: 'r1',
          ownerReply: '資金が十分に貯まってから満を持して建設します！',
          npcFollowUp: '完璧な計画だ。その日が来たら私も欧州・米国の馬主仲間に声をかけてやろう。',
        },
        {
          id: 'r2',
          ownerReply: 'オーナー記念碑の建設も並行して進めます。',
          npcFollowUp: '私財で建てる記念碑は維持費ゼロで認定スコアを底上げできる。実に賢い一手だぞ。',
        },
      ],
    },
    {
      id: 'special_owner_consult',
      label: '✨ 【固有相談】協賛アップの投資条件',
      isSpecialEvent: true,
      lockedHint: npc.intimacyLv < 2 ? '親密度 Lv.2 で解放' : undefined,
      openingTurns: [
        {
          speaker: 'npc',
          name: npc.name,
          text: `オーナー、親密度Lv.${npc.intimacyLv}の信頼に応えて、私から特別な経営ミッションを提案しよう。`,
        },
        {
          speaker: 'npc',
          name: npc.name,
          text:
            (state.facilityLevels.paddock_media ?? 0) < 2
              ? '「全天候パドック＆放送席」をLv.2以上へ引き上げたまえ。全国ネット投票の配分と放映権が跳ね上がり、馬主会からの評価も一段上がるぞ！'
              : (state.facilityLevels.main_stand ?? 1) < 3
                ? '「メインスタンド」をLv.3（ナイター照明完備）まで育てたまえ。GI開催時の収容力とスポンサー価値が劇的に高まるぞ！'
                : '素晴らしい設備陣容だ！あとは芝傷みを50%未満に保ちながらGIを成功させ続ければ、間違いなく日本一の競馬場になるぞ！',
        },
      ],
      replyBranches: [
        {
          id: 'r1',
          ownerReply: '承知しました！次の設備投資目標として必ず達成します！',
          npcFollowUp: '頼もしい返答だ。達成の暁には馬主会を挙げて当場の重賞をバックアップしよう！',
        },
        {
          id: 'r2',
          ownerReply: '維持費と相談しながら計画的に進めます。',
          npcFollowUp: 'それでいい。無理のない成長曲線こそが名門競馬場の条件だ。',
        },
      ],
    },
  ];
}

function buildVipPartyTurns(npcId: NpcId, state: GameState): DialogueTurn[] {
  const npc = state.npcs[npcId];
  const latestLog = state.npcEventLogs?.[0];
  if (npcId === 'jockey') {
    return [
      { speaker: 'owner', name: 'オーナー', text: `${npc.name}さん、今夜はお忙しい中VIPパーティへお越しいただきありがとうございます！` },
      { speaker: 'npc', name: npc.name, text: latestLog ? latestLog.message : '素晴らしいおもてなしに感謝します！次の重賞は必ず結果で応えますよ！' },
      { speaker: 'owner', name: 'オーナー', text: '心強いお言葉です。スタンドのファンも蒼井騎手の騎乗を楽しみにしています！' },
    ];
  }
  if (npcId === 'trainer') {
    return [
      { speaker: 'owner', name: 'オーナー', text: `${npc.name}先生、日頃の馬場へのアドバイスに感謝し、ささやかな懇親の席を設けました。` },
      { speaker: 'npc', name: npc.name, text: latestLog ? latestLog.message : 'オーナーの熱意は十分伝わった。うちの看板馬を当場の重賞へ必ず送り込もう！' },
      { speaker: 'owner', name: 'オーナー', text: 'ありがとうございます！最高の馬場コンディションでお迎えします！' },
    ];
  }
  return [
    { speaker: 'owner', name: 'オーナー', text: `${npc.name}会長、当場の将来ビジョンをご説明したくお招きいたしました。` },
    { speaker: 'npc', name: npc.name, text: latestLog ? latestLog.message : '素晴らしいもてなしだ。今後の設備投資と重賞協賛、全面的にバックアップしよう！' },
    { speaker: 'owner', name: 'オーナー', text: 'ありがとうございます！ご期待以上の競馬場へ成長させてみせます！' },
  ];
}

export const NpcDialogueModal: React.FC<NpcDialogueModalProps> = ({
  open,
  npcId,
  state,
  vipPartyMode = false,
  onClose,
}) => {
  const npc = state.npcs[npcId];
  const master = NPC_MASTERS[npcId];
  const topics = useMemo(() => buildNpcTopics(npcId, state), [npcId, state]);
  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(null);
  const [selectedReplyId, setSelectedReplyId] = useState<string | null>(null);

  if (!open) return null;

  const activeTopic = topics.find((t) => t.id === selectedTopicId) ?? null;
  const activeReply = activeTopic?.replyBranches.find((r) => r.id === selectedReplyId) ?? null;

  const displayedTurns: DialogueTurn[] | null = vipPartyMode
    ? buildVipPartyTurns(npcId, state)
    : activeTopic
      ? [
          ...activeTopic.openingTurns,
          ...(activeReply
            ? [
                { speaker: 'owner' as const, name: 'オーナー', text: activeReply.ownerReply },
                { speaker: 'npc' as const, name: npc.name, text: activeReply.npcFollowUp },
              ]
            : []),
        ]
      : null;

  const handleClose = () => {
    setSelectedTopicId(null);
    setSelectedReplyId(null);
    onClose();
  };

  return (
    <ModalPortal>
    <div className="modal-backdrop" onClick={handleClose}>
      <div className="modal-window" style={{ maxWidth: 660 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <img
              src={NPC_PORTRAITS[npcId]}
              alt={npc.name}
              className="pixel-canvas"
              style={{ width: 44, height: 44, objectFit: 'cover', border: '2px solid #c49d40' }}
            />
            <div>
              <div style={{ fontSize: 10.5, color: '#fde68a', fontWeight: 800 }}>
                {vipPartyMode
                  ? '🥂 VIP交際パーティ 特別対談'
                  : `💬 関係者ヒアリング（無料・${state.meetingSettledThisWeek ? '今週開催後' : '開催前'}） // ${npc.title}`}
              </div>
              <h3 style={{ margin: 0, fontSize: 16 }}>
                {npc.name}{' '}
                <span className="mono" style={{ fontSize: 11, color: '#86efac' }}>
                  親密度 Lv.{npc.intimacyLv}/5
                </span>
              </h3>
            </div>
          </div>
          <button type="button" className="btn btn-turf" style={{ minHeight: 28, padding: '2px 10px' }} onClick={handleClose}>
            閉じる
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {!vipPartyMode && (
            <div>
              <div style={{ fontSize: 11.5, fontWeight: 800, color: '#334155', marginBottom: 6 }}>
                相談する話題を選んでください（全6話題・季節/天候/芝/収支連動）：
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))', gap: 6 }}>
                {topics.map((t) => {
                  const locked = Boolean(t.lockedHint);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      disabled={locked}
                      className={`btn ${selectedTopicId === t.id ? 'btn-brass' : t.isSpecialEvent ? 'btn-turf' : 'btn-outline'}`}
                      style={{ fontSize: 11, minHeight: 34, padding: '4px 8px', opacity: locked ? 0.6 : 1 }}
                      onClick={() => {
                        setSelectedTopicId(t.id);
                        setSelectedReplyId(null);
                      }}
                    >
                      {locked ? `🔒 ${t.label} (${t.lockedHint})` : t.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {displayedTurns ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {displayedTurns.map((turn, idx) => (
                <div
                  key={idx}
                  style={{
                    display: 'flex',
                    justifyContent: turn.speaker === 'owner' ? 'flex-end' : 'flex-start',
                    gap: 8,
                    alignItems: 'flex-start',
                  }}
                >
                  {turn.speaker === 'npc' && (
                    <img
                      src={NPC_PORTRAITS[npcId]}
                      alt={npc.name}
                      className="pixel-canvas"
                      style={{ width: 38, height: 38, objectFit: 'cover', border: '1.5px solid #c49d40', flexShrink: 0 }}
                    />
                  )}
                  <div
                    style={{
                      maxWidth: '82%',
                      background: turn.speaker === 'owner' ? '#eef2ff' : '#0d2217',
                      color: turn.speaker === 'owner' ? '#1e293b' : '#f3efe4',
                      border: turn.speaker === 'owner' ? '1px solid #c7d2fe' : '1.5px solid #2c5840',
                      padding: '8px 11px',
                      fontSize: 12,
                      lineHeight: 1.55,
                    }}
                  >
                    <div
                      style={{
                        fontSize: 10,
                        fontWeight: 900,
                        color: turn.speaker === 'owner' ? '#3730a3' : '#fde68a',
                        marginBottom: 2,
                      }}
                    >
                      {turn.name}
                    </div>
                    {turn.text}
                  </div>
                </div>
              ))}

              {/* オーナー返答の2択（掛け合い演出） */}
              {!vipPartyMode && activeTopic && !activeReply && (
                <div style={{ background: '#f8fafc', border: '1.5px dashed #94a3b8', padding: '9px 10px', marginTop: 2 }}>
                  <div style={{ fontSize: 11, fontWeight: 900, color: '#334155', marginBottom: 6 }}>
                    💬 オーナーの返答を選んで会話を続ける：
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {activeTopic.replyBranches.map((br) => (
                      <button
                        key={br.id}
                        type="button"
                        className="btn btn-outline"
                        style={{ textAlign: 'left', justifyContent: 'flex-start', fontSize: 11.5, minHeight: 34 }}
                        onClick={() => setSelectedReplyId(br.id)}
                      >
                        ▶ 「{br.ownerReply}」
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div
              style={{
                background: '#0d2217',
                color: '#e6f4ec',
                border: '1px solid #2c5840',
                padding: '12px 14px',
                fontSize: 12.5,
                lineHeight: 1.6,
              }}
            >
              <strong style={{ color: '#fde68a' }}>{npc.name}：</strong>
              「オーナー、お疲れ様です。{state.meetingSettledThisWeek ? 'さきほどの開催を振り返りつつ、' : ''}上の話題から気になるものを選んでください。現在の季節・天候・馬場・収支を踏まえて率直にお話ししますよ。」
              <div style={{ marginTop: 6, fontSize: 11, color: '#86efac' }}>
                ※現在パッシブ効果：{master.perksByLevel[npc.intimacyLv - 1]}
              </div>
            </div>
          )}
        </div>
        <div className="modal-footer" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-brass" onClick={handleClose}>
            {vipPartyMode ? 'パーティを締める' : '会話を終える'}
          </button>
        </div>
      </div>
    </div>
    </ModalPortal>
  );
};
