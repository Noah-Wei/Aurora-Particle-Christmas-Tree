export type SongId = 'wish' | 'jingle' | 'silent';

export interface SongMeta {
  id: SongId;
  title: string;
  shortTitle: string;
  subtitle: string;
}

export const SONGS: readonly SongMeta[] = [
  {
    id: 'wish',
    title: 'We Wish You a Merry Christmas',
    shortTitle: '圣诞祝福曲',
    subtitle: '温暖轻快的八音盒三拍子',
  },
  {
    id: 'silent',
    title: 'Silent Night',
    shortTitle: '平安夜',
    subtitle: '静谧温柔的冬夜摇篮曲',
  },
  {
    id: 'jingle',
    title: 'Jingle Bells',
    shortTitle: '铃儿响叮当',
    subtitle: '清脆悦耳的冬日铃音',
  },
] as const;

export interface WishSlip {
  id: number;
  tag: string;
  title: string;
  text: string;
}

export const WISH_SLIPS: readonly WishSlip[] = [
  {
    id: 1,
    tag: '雪夜安暖',
    title: '一盏不灭的冬日小灯',
    text: '愿你冬夜有灯，归途有风也有暖意，每个寻常的日子里都藏着不期而遇的小确幸。',
  },
  {
    id: 2,
    tag: '星辰入梦',
    title: '你本身就在发光',
    text: '不必急着去追赶远方的星光，你认真生活、温柔待人的样子，本身就已经在闪闪发光。',
  },
  {
    id: 3,
    tag: '如期而至',
    title: '心愿的回响',
    text: '愿你心底念念不忘的小愿望，都能在下一场温柔的雪落之前，悄悄开出清澈的回响。',
  },
  {
    id: 4,
    tag: '岁岁常安',
    title: '三冬暖，春不寒',
    text: '愿往后的每一个冬天，都有温热的茶、安稳的好梦，以及愿意与你并肩看雪的人。',
  },
  {
    id: 5,
    tag: '冬夜来信',
    title: '轻装走向明天',
    text: '如果这一年偶有疲惫，就把烦恼轻轻折进雪花里融化吧，明天会有更明亮的晴空等你。',
  },
  {
    id: 6,
    tag: '满怀热爱',
    title: '保留浪漫的勇气',
    text: '愿你永远保有一点点对世界的好奇与浪漫，在喧嚣人海里，依然拥有独自璀璨的底气。',
  },
  {
    id: 7,
    tag: '奇遇降临',
    title: '正在路上的好运',
    text: '圣诞老人的驯鹿或许会在云端小憩，但藏在生活拐角处的好运气，正朝你飞奔而来。',
  },
  {
    id: 8,
    tag: '平安喜乐',
    title: '最朴素也最珍贵',
    text: '所有华丽的辞藻都不及一句真挚的祝愿：愿你吃得好、睡得香、少忧虑，永远平安喜乐。',
  },
] as const;

export interface CardConfig {
  to: string;
  msg: string;
  from: string;
  song: SongId;
}

export const CARD_CONFIG: CardConfig = {
  to: '小铄同学',
  msg: '愿这片冬夜里的温润星光，替我捎去最柔和的祝愿。\n所有期待如初雪般如期而至，平安顺遂，常有星辰相伴。',
  from: 'Noah',
  song: 'wish',
};

export function getSongMeta(songId: SongId): SongMeta {
  return SONGS.find((s) => s.id === songId) ?? SONGS[0];
}
