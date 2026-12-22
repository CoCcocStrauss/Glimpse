const majors = [
  "愚者",
  "魔术师",
  "女祭司",
  "皇后",
  "皇帝",
  "教皇",
  "恋人",
  "战车",
  "力量",
  "隐者",
  "命运之轮",
  "正义",
  "倒吊人",
  "死神",
  "节制",
  "恶魔",
  "高塔",
  "星星",
  "月亮",
  "太阳",
  "审判",
  "世界",
];
const suits = ["权杖", "圣杯", "宝剑", "星币"];
const ranks = [
  "王牌",
  "二",
  "三",
  "四",
  "五",
  "六",
  "七",
  "八",
  "九",
  "十",
  "侍从",
  "骑士",
  "王后",
  "国王",
];
import meanings from "./tarot-meanings.json";
export type DrawnCard = {
  index: number;
  name: string;
  reversed: boolean;
  symbol: string;
  group: string;
};
function randomIndex(max: number) {
  const b = new Uint32Array(1);
  crypto.getRandomValues(b);
  return b[0] % max;
}
export function tarotCard(index: number, reversed: boolean): DrawnCard {
  const suit = Math.floor((index - 22) / 14),
    rank = (index - 22) % 14;
  return {
    index,
    name: index < 22 ? majors[index] : `${suits[suit]}${ranks[rank]}`,
    reversed,
    symbol:
      index < 22
        ? [
            "◌",
            "✳",
            "☽",
            "✿",
            "▣",
            "◇",
            "∞",
            "↗",
            "⌁",
            "◯",
            "☼",
            "⚖",
            "⌄",
            "✦",
            "◐",
            "⌘",
            "△",
            "✧",
            "☾",
            "☀",
            "✺",
            "◎",
          ][index]
        : ["✳", "◡", "◇", "◈"][suit],
    group: index < 22 ? "MAJOR ARCANA" : ["WANDS", "CUPS", "SWORDS", "PENTACLES"][suit],
  };
}
export function drawTarot(count: number): DrawnCard[] {
  const deck = Array.from({ length: 78 }, (_, i) => i);
  return Array.from({ length: count }, () => {
    const at = randomIndex(deck.length),
      index = deck.splice(at, 1)[0];
    return tarotCard(index, randomIndex(2) === 0);
  });
}
export function tarotMeaning(card: DrawnCard) {
  const [upright, reversed] = meanings[card.index];
  const theme = card.reversed ? reversed : upright;
  return {
    focus: theme,
    upright,
    reversed,
    daily: `今天留意${theme}。${card.reversed ? "先看清阻碍，再决定是否推进。" : "可以从一件具体的小事着手。"}`,
    outlook: card.reversed
      ? `眼下不宜认定事情会顺利推进；${theme}可能是主要影响。`
      : `目前有继续推进的空间，可能走向与${theme}有关。`,
    detail: `这张牌正位涉及${upright}；逆位则可能指向${reversed}。本次为${card.reversed ? "逆" : "正"}位，因此先以“${theme}”来理解它在这一牌位的作用。具体指向还应结合你的问题及另外两张牌。`,
  };
}
