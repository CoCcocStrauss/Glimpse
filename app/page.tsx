"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { castHexagram, hexagramNames, type Cast } from "@/lib/iching";
import { drawTarot, type DrawnCard } from "@/lib/tarot";
import { TarotFace } from "@/components/tarot-face";
import { selectPassages } from "@/lib/reading";
import { currentTimeLabel, readWeather, type DailyContext } from "@/lib/daily-context";
import { CoinCast, DailyReveal, TarotDraw } from "@/components/reading-interactions";
import {
  castRule,
  contextLabel,
  hexName,
  noteHeading,
  passageHeading,
  tarotName,
  ui,
  type Locale,
} from "@/lib/i18n";

type Mode = "tarot" | "iching";
type Interpretation = {
  answer: string;
  details: string;
  cardReadings?: string[];
  hexReading?: string;
  synthesis?: string;
  passageTranslations?: { original: string; wangbi: string | null }[];
};
type Shared = {
  question: string;
  daily: boolean;
  date: string;
  context?: DailyContext;
  id: string;
  locale: Locale;
  ai?: Interpretation;
  aiError?: string;
  aiStatus?: "loading" | "unavailable";
};
type Result = ({ kind: "tarot"; cards: DrawnCard[] } | { kind: "iching"; cast: Cast }) & Shared;
function resultId() {
  return crypto.randomUUID();
}
function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function dayLabel(s: string, locale: Locale) {
  const [, m, d] = s.split("-");
  return locale === "zh"
    ? `${Number(m)}月${Number(d)}日`
    : new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(
        new Date(2020, Number(m) - 1, Number(d)),
      );
}

function Hexagram({
  lines,
  moving = [],
  faint = false,
  locale,
}: {
  lines: number[];
  moving?: number[];
  faint?: boolean;
  locale: Locale;
}) {
  return (
    <div
      className={`hex-lines ${faint ? "faint" : ""}`}
      role="img"
      aria-label={
        locale === "zh"
          ? `六爻，自下而上：${lines.map((v, i) => `${v % 2 ? "阳" : "阴"}${moving.includes(i) ? "动" : ""}`).join("、")}`
          : `Six lines, bottom to top: ${lines.map((v, i) => `${v % 2 ? "yang" : "yin"}${moving.includes(i) ? " changing" : ""}`).join(", ")}`
      }
    >
      {lines
        .map((_, i) => 5 - i)
        .map((i) => (
          <div className="hex-line" key={i}>
            <span className={`stroke ${lines[i] % 2 ? "yang" : "yin"}`}>
              <b />
              <b />
            </span>
            {moving.includes(i) && <em className="motion-dot" />}
          </div>
        ))}
    </div>
  );
}
function Card({
  card,
  position,
  mini = false,
  locale,
}: {
  card: DrawnCard;
  position: number;
  mini?: boolean;
  locale: Locale;
}) {
  return (
    <div className={`drawn-card ${mini ? "mini" : ""}`}>
      <div className="card-art">
        <TarotFace card={card} locale={locale} />
      </div>
      {!mini && locale === "zh" && (
        <div className="card-caption">
          <small>{ui[locale].position[position]}</small>
          <strong>{tarotName(card.index, locale, card.name)}</strong>
          <small>{card.reversed ? ui[locale].reversed : ui[locale].upright}</small>
        </div>
      )}
    </div>
  );
}
function RetryReading({
  onRetry,
  reason,
  locale,
}: {
  onRetry: () => void;
  reason?: string;
  locale: Locale;
}) {
  return (
    <div className="reading-error" role="status">
      <p>{reason || ui[locale].retryMessage}</p>
      <button onClick={onRetry}>{ui[locale].retry}</button>
    </div>
  );
}
function paragraphs(text: string, answer = false, locale: Locale = "zh") {
  const base = text
    .split(/\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (answer && base.length === 1 && base[0].length >= (locale === "zh" ? 45 : 100)) {
    const value = base[0],
      bounds = [...value.matchAll(locale === "zh" ? /[。！？；，]/g : /[.!?;:]/g)]
        .map((m) => m.index! + 1)
        .filter((n) => n >= 18 && n <= value.length - 18);
    if (bounds.length) {
      const cut = bounds.reduce((best, n) =>
        Math.abs(n - value.length / 2) < Math.abs(best - value.length / 2) ? n : best,
      );
      base.splice(0, 1, value.slice(0, cut).trim(), value.slice(cut).trim());
    }
  }
  return base.flatMap((paragraph) => {
    if (paragraph.length < (locale === "zh" ? 155 : 280)) return [paragraph];
    const sentences = paragraph.match(
      locale === "zh" ? /[^。！？；]+[。！？；]?/g : /[^.!?;]+[.!?;]?/g,
    ) || [paragraph];
    const parts: string[] = [];
    let group = "";
    for (const sentence of sentences) {
      group += sentence;
      if (group.length >= (locale === "zh" ? 95 : 180)) {
        parts.push(group.trim());
        group = "";
      }
    }
    if (group) parts.push(group.trim());
    return parts;
  });
}
function Prose({
  text,
  className = "",
  locale,
}: {
  text: string;
  className?: string;
  locale: Locale;
}) {
  return (
    <div className={`reading-prose ${className}`}>
      {paragraphs(text, className.includes("answer-prose"), locale).map((paragraph, i) => (
        <p key={i}>{paragraph}</p>
      ))}
    </div>
  );
}
function TarotResult({
  result,
  onRetry,
  locale,
}: {
  result: Extract<Result, { kind: "tarot" }>;
  onRetry: () => void;
  locale: Locale;
}) {
  const t = ui[locale];
  const [first] = result.cards;
  if (result.daily)
    return (
      <div className="daily-result">
        <Card card={first} position={0} mini locale={locale} />
        <span className="daily-card-name">
          {tarotName(first.index, locale, first.name)} · {first.reversed ? t.reversed : t.upright}
        </span>
        {result.aiStatus === "loading" ? (
          <p className="reading-loading" role="status">
            {t.reading}
          </p>
        ) : result.aiStatus === "unavailable" ? (
          <RetryReading onRetry={onRetry} reason={result.aiError} locale={locale} />
        ) : (
          <h2>{result.ai?.answer}</h2>
        )}
        <p>
          {contextLabel(result.context?.time, locale)}
          {result.context?.weather
            ? ` · ${locale === "zh" ? t.near + "" : ""}${contextLabel(result.context.weather, locale)}`
            : ""}
          {locale === "zh" ? "。" : ". "}
          {t.dailyNote}
        </p>
      </div>
    );
  return (
    <div className="reading">
      <span className="eyebrow">{t.about}</span>
      {result.aiStatus === "loading" ? (
        <p className="reading-loading" role="status">
          {t.readingQuestion}
        </p>
      ) : result.aiStatus === "unavailable" ? (
        <RetryReading onRetry={onRetry} reason={result.aiError} locale={locale} />
      ) : (
        result.ai && <Prose text={result.ai.answer} className="answer-prose" locale={locale} />
      )}
      <p className="reading-note">{t.tarotNote}</p>
      <div className="card-row">
        {result.cards.map((c, i) => (
          <Card key={c.index} card={c} position={i} locale={locale} />
        ))}
      </div>
      {result.ai && (
        <>
          <h3>{t.cards}</h3>
          {result.cards.map((c, i) => (
            <section className="detail-item" key={c.index}>
              <div className="detail-title">
                <small>{`${String(i + 1).padStart(2, "0")}  ${t.position[i]}`}</small>
                <strong>
                  {tarotName(c.index, locale, c.name)} · {c.reversed ? t.reversed : t.upright}
                </strong>
              </div>
              <Prose text={result.ai?.cardReadings?.[i] || ""} locale={locale} />
            </section>
          ))}
          <section className="text-detail synthesis">
            <h3>{t.synthesis}</h3>
            <Prose text={result.ai.synthesis || ""} locale={locale} />
          </section>
          <p className="source-note">{t.sourceNote}</p>
        </>
      )}
    </div>
  );
}
function IChingResult({
  result,
  onRetry,
  locale,
}: {
  result: Extract<Result, { kind: "iching" }>;
  onRetry: () => void;
  locale: Locale;
}) {
  const t = ui[locale];
  const c = result.cast;
  const passages = selectPassages(c);
  return (
    <div className="reading">
      <span className="eyebrow">{result.daily ? t.dailyHex : t.about}</span>
      {result.aiStatus === "loading" ? (
        <p className="reading-loading" role="status">
          {t.readingQuestion}
        </p>
      ) : result.aiStatus === "unavailable" ? (
        <RetryReading onRetry={onRetry} reason={result.aiError} locale={locale} />
      ) : (
        result.ai && <Prose text={result.ai.answer} className="answer-prose" locale={locale} />
      )}
      {!result.daily && <p className="reading-note">{t.ichingNote}</p>}
      <div className="hex-pair">
        <div className="hex-block">
          <Hexagram lines={c.lines} moving={c.moving} locale={locale} />
          <small>
            {t.base} · {locale === "zh" ? `第${c.base}卦` : `No. ${c.base}`}
          </small>
          <strong>{hexName(c.base, locale, hexagramNames[c.base - 1])}</strong>
        </div>
        {c.moving.length > 0 && (
          <>
            <span className="hex-arrow" aria-hidden="true">
              →
            </span>
            <div className="hex-block">
              <Hexagram lines={c.changedLines} faint locale={locale} />
              <small>
                {t.changed} · {locale === "zh" ? `第${c.changed}卦` : `No. ${c.changed}`}
              </small>
              <strong>{hexName(c.changed, locale, hexagramNames[c.changed - 1])}</strong>
            </div>
          </>
        )}
      </div>
      <p className="line-summary">
        {c.moving.length
          ? locale === "zh"
            ? `动爻：${c.moving.map((i) => ["初", "二", "三", "四", "五", "上"][i]).join("、")}爻`
            : `${t.moving}: ${c.moving.map((i) => i + 1).join(", ")}`
          : t.noMoving}{" "}
        · {castRule(c.moving.length, locale, c.rule)}
      </p>
      <section className="text-detail">
        <h3>{t.selection}</h3>
        <p>{castRule(c.moving.length, locale, c.ruleDetail, true)}</p>
      </section>
      {(locale === "zh" || result.aiStatus !== "loading") && (
        <section className="text-detail">
          <h3>{t.texts}</h3>
          {locale === "en" && (
            <p className="source-note original-notice">
              {result.ai?.passageTranslations
                ? t.originalNotice
                : "English rendering unavailable; the Chinese source is shown below."}
            </p>
          )}
          {passages.map((p, i) => {
            const translation = result.ai?.passageTranslations?.[i];
            return (
              <div className="passage" key={i}>
                <small>{passageHeading(p.hex, p.heading, locale)}</small>
                <blockquote lang={locale === "en" && translation ? "en" : "zh-CN"}>
                  {locale === "en" && translation ? translation.original : p.original}
                </blockquote>
                {p.wangbi ? (
                  <>
                    <span className="annotation-label">{noteHeading(p.noteType, locale)}</span>
                    <p lang={locale === "en" && translation ? "en" : "zh-CN"}>
                      {locale === "en" && translation ? translation.wangbi : p.wangbi}
                    </p>
                  </>
                ) : (
                  <p className="pending">{t.missingNote}</p>
                )}
                {locale === "en" && translation && (
                  <details className="chinese-source">
                    <summary>{t.chineseOriginal}</summary>
                    <blockquote lang="zh-CN">{p.original}</blockquote>
                    {p.wangbi && <p lang="zh-CN">{p.wangbi}</p>}
                  </details>
                )}
                <a href={p.source} target="_blank" rel="noreferrer">
                  {t.viewSource}
                </a>
              </div>
            );
          })}
          <p className="source-note">{t.textsNote}</p>
          {locale === "en" && <p className="source-note">{t.renderingCredit}</p>}
          <a
            className="reference-link"
            href="https://cup.columbia.edu/book/the-classic-of-changes/9780231082952/"
            target="_blank"
            rel="noreferrer"
          >
            {t.referenceLabel}
          </a>
        </section>
      )}
      {!result.daily && result.ai?.hexReading && (
        <section className="text-detail">
          <h3>{t.hexReading}</h3>
          <Prose text={result.ai.hexReading} locale={locale} />
        </section>
      )}
      {!result.daily && result.ai?.synthesis && (
        <section className="text-detail synthesis">
          <h3>{t.applied}</h3>
          <Prose text={result.ai.synthesis} locale={locale} />
        </section>
      )}
      {result.daily && (
        <p className="source-note">
          {contextLabel(result.context?.time, locale)}
          {result.context?.weather
            ? ` · ${locale === "zh" ? t.near : ""}${contextLabel(result.context.weather, locale)}`
            : ""}
          {locale === "zh" ? "。" : ". "}
          {t.coinNote}
        </p>
      )}
    </div>
  );
}

export default function Home() {
  const [mode, setMode] = useState<Mode>("tarot");
  const [locale, setLocale] = useState<Locale>("zh");
  const [questions, setQuestions] = useState({ tarot: "", iching: "" });
  const [results, setResults] = useState<{ tarot: Result | null; iching: Result | null }>({
    tarot: null,
    iching: null,
  });
  const [stages, setStages] = useState<{ tarot: string | null; iching: string | null }>({
    tarot: null,
    iching: null,
  });
  const [dailyStages, setDailyStages] = useState<{ tarot: Result | null; iching: Result | null }>({
    tarot: null,
    iching: null,
  });
  const [ready, setReady] = useState(false);
  const [date] = useState(today);
  const lastShown = useRef<string | null>(null);
  useEffect(() => {
    const saved = localStorage.getItem("glimpse-locale");
    if (saved === "en") setLocale("en");
    setReady(true);
  }, []);
  useEffect(() => {
    document.documentElement.lang = locale === "en" ? "en" : "zh-CN";
    if (ready) localStorage.setItem("glimpse-locale", locale);
  }, [locale, ready]);
  useLayoutEffect(() => {
    for (const which of ["tarot", "iching"] as Mode[]) {
      const result = results[which];
      if (stages[which] && result && !result.daily && result.ai && !result.aiStatus)
        setStage(which, null);
    }
  }, [stages, results]);
  useLayoutEffect(() => {
    const result = results[mode];
    if (result?.ai && !result.aiStatus && !stages[mode] && lastShown.current !== result.id) {
      lastShown.current = result.id;
      window.scrollTo(0, 0);
    }
  }, [mode, results, stages]);
  useEffect(() => {
    type Context = {
      registerTool: (
        tool: {
          name: string;
          title: string;
          description: string;
          inputSchema: object;
          annotations: object;
          execute: (input: unknown) => unknown;
        },
        options: { signal: AbortSignal },
      ) => void | Promise<void>;
    };
    const context = (document as Document & { modelContext?: Context }).modelContext;
    if (!context?.registerTool) return;
    const controller = new AbortController();
    try {
      void Promise.resolve(
        context.registerTool(
          {
            name: "draw_reading",
            title: locale === "zh" ? "抽牌或起卦" : "Draw or cast",
            description:
              locale === "zh"
                ? "根据输入的问题在可见页面生成一次塔罗抽牌或周易起卦。"
                : "Create a Tarot draw or I Ching cast for a question on the visible page.",
            inputSchema: {
              type: "object",
              properties: {
                mode: { type: "string", enum: ["tarot", "iching"] },
                question: { type: "string", minLength: 1, maxLength: 500 },
              },
              required: ["mode", "question"],
              additionalProperties: false,
            },
            annotations: { readOnlyHint: false, untrustedContentHint: false },
            execute(input) {
              const x = input as { mode?: unknown; question?: unknown };
              if (
                (x.mode !== "tarot" && x.mode !== "iching") ||
                typeof x.question !== "string" ||
                !x.question.trim() ||
                x.question.length > 500
              )
                throw Error(
                  locale === "zh"
                    ? "请提供塔罗或周易模式，以及 1–500 字的问题。"
                    : "Choose Tarot or I Ching and enter a question of 1–500 characters.",
                );
              const mode = x.mode,
                question = x.question.trim();
              const result: Result =
                mode === "tarot"
                  ? {
                      kind: "tarot",
                      question,
                      cards: drawTarot(3),
                      daily: false,
                      date,
                      id: resultId(),
                      locale,
                      aiStatus: "loading",
                    }
                  : {
                      kind: "iching",
                      question,
                      cast: castHexagram(),
                      daily: false,
                      date,
                      id: resultId(),
                      locale,
                      aiStatus: "loading",
                    };
              setQuestions((current) => ({ ...current, [mode]: question }));
              setResults((current) => ({ ...current, [mode]: result }));
              setMode(mode);
              void interpret(mode, result);
              return mode === "tarot"
                ? {
                    mode,
                    question,
                    cards: (result as Extract<Result, { kind: "tarot" }>).cards.map((c) => ({
                      name: c.name,
                      reversed: c.reversed,
                    })),
                  }
                : {
                    mode,
                    question,
                    base: (result as Extract<Result, { kind: "iching" }>).cast.base,
                    changed: (result as Extract<Result, { kind: "iching" }>).cast.changed,
                  };
            },
          },
          { signal: controller.signal },
        ),
      ).catch(() => {});
    } catch {}
    return () => controller.abort();
  }, [date, locale]);
  function setResult(which: Mode, value: Result | null) {
    setResults((current) => ({ ...current, [which]: value }));
  }
  function setStage(which: Mode, value: string | null) {
    setStages((current) => ({ ...current, [which]: value }));
  }
  function backToCompose(which: Mode) {
    setResult(which, null);
    setStage(which, null);
    setDailyStages((current) => ({ ...current, [which]: null }));
    setQuestions((current) => ({ ...current, [which]: "" }));
  }
  async function interpret(which: Mode, value: Result) {
    const expectedLocale = value.locale;
    setResults((current) =>
      current[which]?.id === value.id && current[which]?.locale === expectedLocale
        ? {
            ...current,
            [which]: { ...current[which]!, ai: undefined, aiError: undefined, aiStatus: "loading" },
          }
        : current,
    );
    try {
      const response = await fetch("/api/reading", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(value),
      });
      if (!response.ok) {
        const failure = (await response.json().catch(() => ({ error: "模型暂时不可用" }))) as {
          error?: unknown;
        };
        throw Error(typeof failure.error === "string" ? failure.error : "模型暂时不可用");
      }
      const ai = (await response.json()) as Interpretation;
      if (
        typeof ai.answer !== "string" ||
        typeof ai.details !== "string" ||
        (!value.daily && value.kind === "iching" && (!ai.hexReading || !ai.synthesis)) ||
        (value.locale === "en" &&
          value.kind === "iching" &&
          ai.passageTranslations?.length !== selectPassages(value.cast).length)
      )
        throw Error("invalid response");
      setResults((current) =>
        current[which]?.id === value.id && current[which]?.locale === expectedLocale
          ? { ...current, [which]: { ...current[which]!, ai, aiStatus: undefined } }
          : current,
      );
    } catch (error) {
      setResults((current) =>
        current[which]?.id === value.id && current[which]?.locale === expectedLocale
          ? {
              ...current,
              [which]: {
                ...current[which]!,
                aiError:
                  error instanceof Error && error.message !== "invalid response"
                    ? error.message
                    : ui[expectedLocale].unknownError,
                aiStatus: "unavailable",
              },
            }
          : current,
      );
    }
  }
  function switchLanguage() {
    const next: Locale = locale === "zh" ? "en" : "zh";
    setLocale(next);
    setDailyStages((current) => ({
      tarot: current.tarot ? { ...current.tarot, locale: next } : null,
      iching: current.iching ? { ...current.iching, locale: next } : null,
    }));
    for (const which of ["tarot", "iching"] as Mode[]) {
      const value = results[which];
      if (value) {
        const updated = {
          ...value,
          locale: next,
          ai: undefined,
          aiStatus: "loading" as const,
        } as Result;
        setResult(which, updated);
        void interpret(which, updated);
      }
    }
  }
  function ask(which: Mode) {
    const question = questions[which].trim();
    if (question) {
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      setStage(which, question);
    }
  }
  function finishTarot(cards: DrawnCard[]) {
    const value: Result = {
      kind: "tarot",
      question: stages.tarot!,
      cards,
      daily: false,
      date,
      id: resultId(),
      locale,
      aiStatus: "loading",
    };
    setResult("tarot", value);
    void interpret("tarot", value);
  }
  function finishCast(cast: Cast) {
    const value: Result = {
      kind: "iching",
      question: stages.iching!,
      cast,
      daily: false,
      date,
      id: resultId(),
      locale,
      aiStatus: "loading",
    };
    setResult("iching", value);
    void interpret("iching", value);
  }
  function daily(which: Mode) {
    if (results[which]?.daily && results[which]?.date === date) return;
    try {
      const prior = JSON.parse(localStorage.getItem("quiet-oracle-daily") || "{}");
      if (prior[which]?.date === date && prior[which]?.daily) {
        setDailyStages((current) => ({
          ...current,
          [which]: { ...prior[which], locale, id: resultId(), ai: undefined, aiStatus: "loading" },
        }));
        return;
      }
    } catch {}
    const context = { time: currentTimeLabel() };
    const value: Result =
      which === "tarot"
        ? {
            kind: "tarot",
            question: "当下传讯",
            cards: drawTarot(1),
            daily: true,
            date,
            context,
            id: resultId(),
            locale,
            aiStatus: "loading",
          }
        : {
            kind: "iching",
            question: "当下传讯",
            cast: castHexagram(),
            daily: true,
            date,
            context,
            id: resultId(),
            locale,
            aiStatus: "loading",
          };
    setDailyStages((current) => ({ ...current, [which]: value }));
  }
  function finishDaily(which: Mode) {
    const value = dailyStages[which];
    if (!value) return;
    setDailyStages((current) => ({ ...current, [which]: null }));
    setResult(which, value);
    try {
      const prior = JSON.parse(localStorage.getItem("quiet-oracle-daily") || "{}");
      localStorage.setItem("quiet-oracle-daily", JSON.stringify({ ...prior, [which]: value }));
    } catch {}
    void readWeather().then((weather) => {
      const context = {
        time: value.context?.time || currentTimeLabel(),
        ...(weather ? { weather } : {}),
      };
      const updated = { ...value, context } as Result;
      setResults((current) =>
        current[which]?.id === value.id && current[which]?.locale === value.locale
          ? { ...current, [which]: { ...current[which]!, context } }
          : current,
      );
      if (weather)
        try {
          const prior = JSON.parse(localStorage.getItem("quiet-oracle-daily") || "{}");
          if (prior[which]?.date === date)
            localStorage.setItem(
              "quiet-oracle-daily",
              JSON.stringify({ ...prior, [which]: updated }),
            );
        } catch {}
      void interpret(which, updated);
    });
  }
  function askInOtherMode(from: Mode, result: Result) {
    const target: Mode = from === "tarot" ? "iching" : "tarot";
    setQuestions((current) => ({
      ...current,
      [target]: result.daily
        ? locale === "zh"
          ? "此刻我需要留意什么？"
          : "What should I pay attention to now?"
        : result.question,
    }));
    setResults((current) => ({ ...current, [target]: null }));
    setStages((current) => ({ ...current, [target]: null }));
    setDailyStages((current) => ({ ...current, [target]: null }));
    setMode(target);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const input = document.getElementById(`question-${target}`) as HTMLTextAreaElement | null;
        input?.scrollIntoView({ block: "center", behavior: "smooth" });
        input?.focus({ preventScroll: true });
      }),
    );
  }
  return (
    <main className="shell" data-locale={locale} lang={locale === "en" ? "en" : "zh-CN"}>
      <div className="sheet">
        <header className="header">
          <div className="brand">
            <span aria-hidden="true">◌</span>
            <div className="brand-wordmark">
              <strong>见微</strong>
              <small>glimpse</small>
            </div>
          </div>
          <div className="header-end">
            <time>{dayLabel(date, locale)}</time>
            <button
              type="button"
              className="language-switch"
              data-locale={locale}
              onClick={switchLanguage}
              aria-label={locale === "zh" ? "Switch to English" : "切换为中文"}
              title={locale === "zh" ? "Switch to English" : "切换为中文"}
            >
              {locale === "zh" ? "EN" : "中"}
            </button>
          </div>
        </header>
        <Tabs value={mode} onValueChange={(v) => setMode(v as Mode)} className="tabs-root">
          <TabsList variant="line" className="tab-bar">
            <TabsTrigger value="tarot" className="tab">
              {ui[locale].tarot}
            </TabsTrigger>
            <TabsTrigger value="iching" className="tab">
              {ui[locale].iching}
            </TabsTrigger>
          </TabsList>
          {(["tarot", "iching"] as Mode[]).map((which) => (
            <TabsContent value={which} key={which} className="tab-panel">
              {stages[which] &&
              results[which] &&
              !results[which]!.daily &&
              results[which]!.aiStatus ? (
                which === "tarot" ? (
                  <TarotDraw
                    question={stages.tarot!}
                    onBack={() => backToCompose(which)}
                    onComplete={finishTarot}
                    pending={results[which]!.aiStatus}
                    pendingError={results[which]!.aiError}
                    onRetry={() => void interpret(which, results[which]!)}
                    locale={locale}
                  />
                ) : (
                  <CoinCast
                    question={stages.iching!}
                    onBack={() => backToCompose(which)}
                    onComplete={finishCast}
                    pending={results[which]!.aiStatus}
                    pendingError={results[which]!.aiError}
                    onRetry={() => void interpret(which, results[which]!)}
                    locale={locale}
                  />
                )
              ) : results[which] ? (
                <div className="result-page">
                  <div className="result-nav">
                    <button onClick={() => backToCompose(which)}>
                      <ArrowLeft size={17} />
                      {ui[locale].back}
                    </button>
                    <span>
                      {results[which]!.daily
                        ? `${dayLabel(date, locale)} · ${ui[locale].daily}`
                        : which === "tarot"
                          ? ui[locale].tarotReading
                          : ui[locale].ichingReading}
                    </span>
                  </div>
                  {!results[which]!.daily && (
                    <p className="asked-question">{results[which]!.question}</p>
                  )}
                  {results[which]!.kind === "tarot" ? (
                    <TarotResult
                      result={results[which] as Extract<Result, { kind: "tarot" }>}
                      onRetry={() => void interpret(which, results[which]!)}
                      locale={locale}
                    />
                  ) : (
                    <IChingResult
                      result={results[which] as Extract<Result, { kind: "iching" }>}
                      onRetry={() => void interpret(which, results[which]!)}
                      locale={locale}
                    />
                  )}
                  <button className="again" onClick={() => askInOtherMode(which, results[which]!)}>
                    {which === "tarot" ? ui[locale].askOtherIChing : ui[locale].askOtherTarot}
                    <ArrowUpRight size={15} />
                  </button>
                </div>
              ) : dailyStages[which] ? (
                <DailyReveal
                  value={
                    dailyStages[which]! as
                      | { kind: "tarot"; cards: DrawnCard[] }
                      | { kind: "iching"; cast: Cast }
                  }
                  onBack={() => backToCompose(which)}
                  onComplete={() => finishDaily(which)}
                  locale={locale}
                />
              ) : stages[which] ? (
                which === "tarot" ? (
                  <TarotDraw
                    question={stages.tarot!}
                    onBack={() => backToCompose(which)}
                    onComplete={finishTarot}
                    locale={locale}
                  />
                ) : (
                  <CoinCast
                    question={stages.iching!}
                    onBack={() => backToCompose(which)}
                    onComplete={finishCast}
                    locale={locale}
                  />
                )
              ) : (
                <div className="compose">
                  <div className="intro">
                    <small>{which === "tarot" ? "TAROT" : "I CHING"}</small>
                  </div>
                  <label className="question-label" htmlFor={`question-${which}`}>
                    {ui[locale].question}
                  </label>
                  <div className="question-box">
                    <Textarea
                      id={`question-${which}`}
                      aria-label={ui[locale].question}
                      maxLength={500}
                      value={questions[which]}
                      onChange={(e) => setQuestions({ ...questions, [which]: e.target.value })}
                      placeholder={
                        which === "tarot"
                          ? ui[locale].tarotPlaceholder
                          : ui[locale].ichingPlaceholder
                      }
                      className="question-input"
                    />
                    <div className="question-actions">
                      <button onClick={() => ask(which)} disabled={!questions[which].trim()}>
                        {which === "tarot" ? ui[locale].askTarot : ui[locale].askIChing}
                        <ArrowUpRight size={16} />
                      </button>
                    </div>
                  </div>
                  <button className="daily-entry" onClick={() => daily(which)} disabled={!ready}>
                    <span className="daily-icon">{which === "tarot" ? "✳" : "☰"}</span>
                    <span>
                      <strong>{ui[locale].daily}</strong>
                    </span>
                    <ArrowUpRight size={18} />
                  </button>
                </div>
              )}
            </TabsContent>
          ))}
        </Tabs>
        <footer>
          {ui[locale].footer}
          <br />
          <small>{ui[locale].copyright}</small>
        </footer>
      </div>
    </main>
  );
}
