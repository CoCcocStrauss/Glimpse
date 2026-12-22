"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { castFromLines, hexagramNames, type Cast } from "@/lib/iching";
import { drawTarot, type DrawnCard } from "@/lib/tarot";
import { TarotFace } from "@/components/tarot-face";
import { hexName, tarotName, ui, type Locale } from "@/lib/i18n";

function touch() {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(12);
}
function randCoin(): 2 | 3 {
  const bits = new Uint32Array(1);
  crypto.getRandomValues(bits);
  return bits[0] % 2 ? 3 : 2;
}

function ReadingWait({
  pending,
  error,
  onRetry,
  onBack,
  locale,
}: {
  pending?: "loading" | "unavailable";
  error?: string;
  onRetry?: () => void;
  onBack: () => void;
  locale: Locale;
}) {
  if (!pending) return null;
  const t = ui[locale];
  return (
    <div className="ritual-wait-overlay" role="status" aria-live="polite">
      <div className="ritual-wait-message">
        {pending === "loading" ? (
          <>
            <span className="wait-spinner" aria-hidden="true" />
            <span>{t.reading}</span>
          </>
        ) : (
          <>
            <span>{error || t.retryMessage}</span>
            <button onClick={onRetry}>{t.retry}</button>
            <button className="wait-back" onClick={onBack}>
              {t.back}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export function TarotDraw({
  question,
  onBack,
  onComplete,
  pending,
  pendingError,
  onRetry,
  locale,
}: {
  question: string;
  onBack: () => void;
  onComplete: (cards: DrawnCard[]) => void;
  pending?: "loading" | "unavailable";
  pendingError?: string;
  onRetry?: () => void;
  locale: Locale;
}) {
  const [deck] = useState(() => drawTarot(22));
  const [picked, setPicked] = useState<number[]>([]);
  const [turning, setTurning] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  function choose(i: number) {
    if (picked.includes(i) || turning !== null || picked.length === 3 || pending) return;
    touch();
    setTurning(i);
    timer.current = setTimeout(() => {
      const next = [...picked, i];
      setPicked(next);
      setTurning(null);
      touch();
      if (next.length === 3)
        timer.current = setTimeout(() => onComplete(next.map((index) => deck[index])), 480);
    }, 750);
  }
  // Keep the original physical position of every card after one is removed.
  const positions = deck.map((_, i) => i);
  const t = ui[locale];
  return (
    <div className="ritual-page tarot-ritual">
      <div className="result-nav">
        <button onClick={onBack}>
          <ArrowLeft size={17} />
          {t.back}
        </button>
        <span>
          {t.tarot} · {t.draw}
        </span>
      </div>
      <p className="ritual-question">{question}</p>
      <div className="tarot-instruction">
        <p>{t.drawHint}</p>
        <small>{picked.length} / 3</small>
      </div>
      {picked.length > 0 && (
        <div className="revealed-row" aria-live="polite">
          {picked.map((i, slot) => {
            const card = deck[i];
            return (
              <div
                className="revealed-card"
                key={card.index}
                style={{ "--arrival": `${slot * 60}ms` } as React.CSSProperties}
              >
                <TarotFace card={card} locale={locale} />
                {locale === "zh" && (
                  <span>
                    {tarotName(card.index, locale, card.name)} ·{" "}
                    {card.reversed ? t.reversed : t.upright}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}
      <div className="fan-table">
        <div className="card-fan" aria-label={t.deckLabel}>
          {positions.map((index, position) => {
            const card = deck[index],
              row = position < 13 ? 0 : 1,
              column = row ? position - 13 : position;
            const middle = row ? 4 : 6;
            return (
              <button
                key={card.index}
                onClick={() => choose(index)}
                disabled={picked.includes(index) || turning !== null || picked.length === 3}
                aria-hidden={picked.includes(index)}
                className={`fan-card ${turning === index ? "flying" : ""} ${picked.includes(index) ? "picked" : ""}`}
                style={
                  {
                    "--fan-left": `${8 + (position / 21) * 84}%`,
                    "--fan-angle": `${(position - 10.5) * 1.25}deg`,
                    "--fan-drop": `${Math.abs(position - 10.5) * 0.65}px`,
                    "--mobile-left": `${row ? 20 + column * 7.5 : 12 + column * (76 / 12)}%`,
                    "--mobile-top": `${row * 74}px`,
                    "--mobile-angle": `${(column - middle) * 1.8}deg`,
                    "--mobile-drop": `${Math.abs(column - middle) * 0.8}px`,
                    "--fly-distance": row ? "195px" : "120px",
                    zIndex: turning === index ? 40 : position + 1,
                  } as React.CSSProperties
                }
                aria-label={
                  locale === "zh"
                    ? `抽取牌堆中的第${position + 1}张牌`
                    : `Draw card ${position + 1}`
                }
              >
                <span className="fan-inner" aria-hidden="true">
                  <span className="fan-back">
                    <b>◌</b>
                    <i>JIÀN WĒI</i>
                  </span>
                  <span className="fan-front">
                    <TarotFace card={card} locale={locale} />
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <ReadingWait
        pending={pending}
        error={pendingError}
        onRetry={onRetry}
        onBack={onBack}
        locale={locale}
      />
    </div>
  );
}

function LinePreview({ lines, locale }: { lines: number[]; locale: Locale }) {
  return (
    <div
      className="cast-lines"
      role="img"
      aria-label={
        locale === "zh"
          ? `已形成${lines.length}爻，自下而上`
          : `${lines.length} lines formed, bottom to top`
      }
    >
      {[5, 4, 3, 2, 1, 0].map((i) => {
        const value = lines[i];
        return (
          <div
            key={i}
            className={`cast-line ${value === undefined ? "empty" : value % 2 ? "solid" : "broken"} ${value === 6 || value === 9 ? "moving" : ""}`}
          >
            <b />
            <b />
            {(value === 6 || value === 9) && <em />}
          </div>
        );
      })}
    </div>
  );
}

function YuanCoin({
  face,
  small = false,
  locale = "zh",
}: {
  face: 2 | 3;
  small?: boolean;
  locale?: Locale;
}) {
  return (
    <span
      className={`yuan-coin ${small ? "small" : ""}`}
      role="img"
      aria-label={
        locale === "zh"
          ? face === 3
            ? "字面，古钱"
            : "纹面，古钱"
          : face === 3
            ? "Lettered side of a coin"
            : "Patterned side of a coin"
      }
    >
      <span className="yuan-inner">
        <span className="coin-square" />
        {face === 3 ? (
          <>
            <b className="cash-glyph top">聖</b>
            <b className="cash-glyph right">宋</b>
            <b className="cash-glyph bottom">元</b>
            <b className="cash-glyph left">寶</b>
          </>
        ) : (
          <span className="coin-flower" aria-hidden="true">
            ✤
          </span>
        )}
      </span>
    </span>
  );
}

export function CoinCast({
  question,
  onBack,
  onComplete,
  pending,
  pendingError,
  onRetry,
  locale,
}: {
  question: string;
  onBack: () => void;
  onComplete: (cast: Cast) => void;
  pending?: "loading" | "unavailable";
  pendingError?: string;
  onRetry?: () => void;
  locale: Locale;
}) {
  const [lines, setLines] = useState<number[]>([]);
  const [rounds, setRounds] = useState<Array<[(2 | 3)[], (2 | 3)[]]>>([]);
  const [active, setActive] = useState<(2 | 3)[] | null>(null);
  const [shaking, setShaking] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const submitted = useRef(false);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  useEffect(() => {
    if (lines.length !== 6 || submitted.current) return;
    submitted.current = true;
    const timer = setTimeout(() => onComplete(castFromLines(lines)), 580);
    timers.current.push(timer);
  }, [lines, onComplete]);
  function shake() {
    if (shaking || rounds.length === 3) return;
    touch();
    setShaking(true);
    setActive(null);
    const first = [randCoin(), randCoin(), randCoin()],
      second = [randCoin(), randCoin(), randCoin()];
    timers.current.push(
      setTimeout(() => {
        setActive(first);
        setLines((current) => [...current, first.reduce((a, b) => a + b, 0)]);
        touch();
      }, 730),
    );
    timers.current.push(
      setTimeout(() => {
        setActive(second);
        setLines((current) => [...current, second.reduce((a, b) => a + b, 0)]);
        setRounds((current) => [...current, [first, second]]);
        setShaking(false);
        touch();
      }, 1480),
    );
  }
  const cast = lines.length === 6 ? castFromLines(lines) : null;
  const t = ui[locale];
  return (
    <div className="ritual-page coin-ritual">
      <div className="result-nav">
        <button onClick={onBack}>
          <ArrowLeft size={17} />
          {t.back}
        </button>
        <span>
          {t.iching} · {t.cast}
        </span>
      </div>
      <p className="ritual-question">{question}</p>
      <div className="coin-instruction">
        {t.coinHint}
        <span>{rounds.length} / 3</span>
      </div>
      <div className={`shake-layout ${lines.length ? "has-result" : ""}`}>
        <div className="shake-main">
          <button
            className={`shake-box ${shaking ? "is-shaking" : ""}`}
            onClick={shake}
            disabled={shaking || !!cast}
            aria-label={
              cast
                ? t.formed
                : locale === "zh"
                  ? `摇动硬币，第${rounds.length + 1}轮`
                  : `Shake the coins, round ${rounds.length + 1}`
            }
          >
            <span className="shake-glass">
              {[0, 1, 2].map((i) => (
                <span className="hidden-coin" key={i}>
                  <b>◌</b>
                </span>
              ))}
            </span>
          </button>
          <span className="shake-hint">{cast ? t.formed : shaking ? t.settling : t.shake}</span>
        </div>
        <div className="coin-side" aria-live="polite">
          {active && (
            <div className="active-coins">
              {active.map((face, i) => (
                <YuanCoin key={`${rounds.length}-${i}-${face}`} face={face} locale={locale} />
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="cast-progress">
        <span>{t.lines}</span>
        <LinePreview lines={lines} locale={locale} />
        <span>{lines.length} / 6</span>
        {cast && (
          <strong className="cast-name">
            {locale === "en" ? `No. ${cast.base}` : `第${cast.base}卦`} ·{" "}
            {hexName(cast.base, locale, hexagramNames[cast.base - 1])}
            {cast.moving.length > 0 &&
              ` → ${hexName(cast.changed, locale, hexagramNames[cast.changed - 1])}`}
          </strong>
        )}
      </div>
      <ReadingWait
        pending={pending}
        error={pendingError}
        onRetry={onRetry}
        onBack={onBack}
        locale={locale}
      />
    </div>
  );
}

export function DailyReveal({
  value,
  onBack,
  onComplete,
  locale,
}: {
  value: { kind: "tarot"; cards: DrawnCard[] } | { kind: "iching"; cast: Cast };
  onBack: () => void;
  onComplete: () => void;
  locale: Locale;
}) {
  const [step, setStep] = useState(0);
  const finish = useRef(onComplete);
  useEffect(() => {
    finish.current = onComplete;
  }, [onComplete]);
  useEffect(() => {
    const duration = value.kind === "tarot" ? 1550 : 560 * 7;
    const interval =
      value.kind === "iching"
        ? setInterval(() => setStep((n) => Math.min(6, n + 1)), 560)
        : setTimeout(() => setStep(1), 720);
    const done = setTimeout(() => finish.current(), duration);
    return () => {
      clearInterval(interval);
      clearTimeout(done);
    };
  }, [value]);
  const cast = value.kind === "iching" ? value.cast : null;
  const card = value.kind === "tarot" ? value.cards[0] : null;
  const total = cast?.lines[Math.max(0, step - 1)] ?? 7;
  const faces =
    total === 6 ? [2, 2, 2] : total === 7 ? [3, 2, 2] : total === 8 ? [3, 3, 2] : [3, 3, 3];
  const t = ui[locale];
  return (
    <div className="ritual-page daily-reveal">
      <div className="result-nav">
        <button onClick={onBack}>
          <ArrowLeft size={17} />
          {t.back}
        </button>
        <span>{t.daily}</span>
      </div>
      <div className="ritual-heading">
        <small>{cast ? "CAST THE COINS" : "DRAW A CARD"}</small>
        <h1>{cast ? (step < 6 ? t.forming : t.formed) : step ? t.revealed : t.drawing}</h1>
      </div>
      {cast ? (
        <>
          <div className="coin-workspace">
            <div className="coin-trio">
              {faces.map((f, i) => (
                <span key={`${step}-${i}`} className={step < 6 ? "daily-coin-spin" : ""}>
                  <YuanCoin face={f as 2 | 3} locale={locale} />
                </span>
              ))}
            </div>
          </div>
          <div className="cast-progress">
            <span>{t.lines}</span>
            <LinePreview lines={cast.lines.slice(0, step)} locale={locale} />
            <span>{step} / 6</span>
            {step === 6 && (
              <strong className="cast-name">
                {locale === "en" ? `No. ${cast.base}` : `第${cast.base}卦`} ·{" "}
                {hexName(cast.base, locale, hexagramNames[cast.base - 1])}
              </strong>
            )}
          </div>
        </>
      ) : (
        <div className={`daily-card-reveal ${step ? "open" : ""}`}>
          <div className="daily-card-inner">
            <span className="spread-back">
              <b>◌</b>
              <i>JIÀN WĒI</i>
            </span>
            <span className="spread-front">
              <TarotFace card={card!} locale={locale} />
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
