import texts from "./zhouyi-texts.json";
import notes from "./wangbi-notes.json";
import extras from "./wangbi-extra.json";
import type { Cast } from "./iching";

export type Passage = {
  hex: number;
  heading: string;
  original: string;
  wangbi: string | null;
  noteType: "爻辞注" | "《彖传》注" | "用九／用六注" | null;
  source: string;
};
const source = (n: number) => notes[n - 1].url;
const judgment = (n: number): Passage => ({
  hex: n,
  heading: `第${n}卦 · 卦辞`,
  original: texts[n - 1].judgment,
  wangbi: extras[n - 1].tuan,
  noteType: extras[n - 1].tuan ? "《彖传》注" : null,
  source: source(n),
});
const line = (n: number, i: number): Passage => ({
  hex: n,
  heading: `第${n}卦 · ${["初", "二", "三", "四", "五", "上"][i]}爻`,
  original: texts[n - 1].lineTexts[i],
  wangbi: notes[n - 1].notes[i],
  noteType: notes[n - 1].notes[i] ? "爻辞注" : null,
  source: source(n),
});
export function selectPassages(c: Cast): Passage[] {
  const m = c.moving,
    n = m.length;
  if (!n) return [judgment(c.base)];
  if (n === 1) return m.map((i) => line(c.base, i));
  if (n === 2) return [...m].reverse().map((i) => line(c.base, i)); // Upper moving line has priority.
  if (n === 3) return [judgment(c.base), judgment(c.changed)];
  const still = [0, 1, 2, 3, 4, 5].filter((i) => !m.includes(i));
  if (n === 4 || n === 5) return still.map((i) => line(c.changed, i)); // Lower still line already comes first.
  if (c.base === 1 || c.base === 2) {
    const x = texts[c.base - 1].extra;
    if (x)
      return [
        {
          hex: c.base,
          heading: `第${c.base}卦 · ${x.name}`,
          original: x.text,
          wangbi: extras[c.base - 1].special,
          noteType: extras[c.base - 1].special ? "用九／用六注" : null,
          source: source(c.base),
        },
      ];
  }
  return [judgment(c.changed)];
}
