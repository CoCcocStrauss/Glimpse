export const hexagramNames = [
  "乾",
  "坤",
  "屯",
  "蒙",
  "需",
  "讼",
  "师",
  "比",
  "小畜",
  "履",
  "泰",
  "否",
  "同人",
  "大有",
  "谦",
  "豫",
  "随",
  "蛊",
  "临",
  "观",
  "噬嗑",
  "贲",
  "剥",
  "复",
  "无妄",
  "大畜",
  "颐",
  "大过",
  "坎",
  "离",
  "咸",
  "恒",
  "遁",
  "大壮",
  "晋",
  "明夷",
  "家人",
  "睽",
  "蹇",
  "解",
  "损",
  "益",
  "夬",
  "姤",
  "萃",
  "升",
  "困",
  "井",
  "革",
  "鼎",
  "震",
  "艮",
  "渐",
  "归妹",
  "丰",
  "旅",
  "巽",
  "兑",
  "涣",
  "节",
  "中孚",
  "小过",
  "既济",
  "未济",
];

// Rows: upper trigram; columns: lower trigram. Order: 乾、兑、离、震、巽、坎、艮、坤.
const matrix = [
  [1, 10, 13, 25, 44, 6, 33, 12],
  [43, 58, 49, 17, 28, 47, 31, 45],
  [14, 38, 30, 21, 50, 64, 56, 35],
  [34, 54, 55, 51, 32, 40, 62, 16],
  [9, 61, 37, 42, 57, 59, 53, 20],
  [5, 60, 63, 3, 48, 29, 39, 8],
  [26, 41, 22, 27, 18, 4, 52, 23],
  [11, 19, 36, 24, 46, 7, 15, 2],
];
const trigrams = [7, 3, 5, 1, 6, 2, 4, 0]; // Bit 0 is the bottom line.
const themes = [
  "主动与开创",
  "承载与顺应",
  "初生时的艰难",
  "学习与辨明",
  "等待条件成熟",
  "分歧与争执",
  "组织与纪律",
  "亲近与合作",
  "小幅积累",
  "谨慎行动",
  "通达与往来",
  "阻隔与停滞",
  "志同道合",
  "充足与持守",
  "谦逊与得位",
  "准备与行动",
  "随时而动",
  "整治积弊",
  "临近与观察",
  "审视和决定",
  "分辨阻碍",
  "文饰与实质",
  "剥落与收敛",
  "转机与复归",
  "真实与不妄",
  "积蓄力量",
  "养成与节制",
  "过重的压力",
  "险中求通",
  "明辨与依附",
  "感应与回应",
  "长久与持守",
  "适时退避",
  "力量增长",
  "渐入光明",
  "处境受限",
  "家内关系",
  "差异与沟通",
  "阻碍与审慎",
  "困境松解",
  "有所减损",
  "有所增益",
  "决断与告知",
  "意外相遇",
  "聚合与共识",
  "渐次上升",
  "受困与自持",
  "长期供养",
  "革新旧局",
  "建立新秩序",
  "震动与应对",
  "止步与边界",
  "循序推进",
  "时机未稳",
  "丰盛与遮蔽",
  "旅途与暂居",
  "柔顺进入",
  "交流与喜悦",
  "涣散与重聚",
  "界限与节制",
  "诚信与相应",
  "小事可行",
  "已成仍需谨慎",
  "尚未完成",
];

export type Cast = {
  lines: number[];
  changedLines: number[];
  moving: number[];
  base: number;
  changed: number;
  rule: string;
  ruleDetail: string;
  summary: string;
};
function identify(lines: number[]) {
  const lower = lines.slice(0, 3).reduce((n, v, i) => n | (v % 2 << i), 0);
  const upper = lines.slice(3, 6).reduce((n, v, i) => n | (v % 2 << i), 0);
  return matrix[trigrams.indexOf(upper)][trigrams.indexOf(lower)];
}
function coin() {
  const bytes = new Uint32Array(1);
  crypto.getRandomValues(bytes);
  return bytes[0] % 2 ? 3 : 2;
}
export function castHexagram(): Cast {
  const lines = Array.from({ length: 6 }, () => coin() + coin() + coin());
  return castFromLines(lines);
}
export function castFromLines(lines: number[]): Cast {
  if (lines.length !== 6 || lines.some((n) => ![6, 7, 8, 9].includes(n)))
    throw new Error("六爻数据无效");
  const moving = lines.flatMap((v, i) => (v === 6 || v === 9 ? [i] : []));
  const changedLines = lines.map((v) => (v === 6 ? 7 : v === 9 ? 8 : v));
  const base = identify(lines),
    changed = identify(changedLines),
    count = moving.length;
  const rules = [
    ["本卦卦辞", "六爻皆不变，依朱熹变占法取本卦卦辞。"],
    ["本卦动爻辞", "一爻变，取本卦该动爻的爻辞。"],
    ["本卦两条动爻辞", "二爻变，取本卦两条动爻辞，以上爻为主。"],
    ["本卦与之卦卦辞", "三爻变，兼看本卦与之卦卦辞；本卦为贞，之卦为悔。"],
    ["之卦两条不动爻辞", "四爻变，取之卦两条不动爻辞，以下爻为主。"],
    ["之卦不动爻辞", "五爻变，取之卦唯一不动爻辞。"],
    ["之卦卦辞", "六爻皆变，乾坤全变看用九、用六；其余取之卦卦辞。"],
  ][count];
  return {
    lines,
    changedLines,
    moving,
    base,
    changed,
    rule: rules[0],
    ruleDetail: rules[1],
    summary: `本卦为${hexagramNames[base - 1]}，主题是${themes[base - 1]}。${count ? `动爻提示处境可能转向${hexagramNames[changed - 1]}所代表的${themes[changed - 1]}。` : `当前更值得把握这一处境本身。`}这只是卦象层面的初步提示，细读仍须核对所取经文与王弼注。`,
  };
}
