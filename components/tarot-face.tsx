import { tarotName, ui, type Locale } from "@/lib/i18n";
import type { DrawnCard } from "@/lib/tarot";

export function TarotFace({ card, locale = "zh" }: { card: DrawnCard; locale?: Locale }) {
  const title = tarotName(card.index, locale, card.name);
  const orientation = card.reversed ? ui[locale].reversed : ui[locale].upright;
  const number = String(card.index + 1).padStart(2, "0");

  return (
    <span
      role="img"
      aria-label={`${title}, ${orientation}`}
      className={`deck-face ${card.reversed ? "is-reversed" : ""}`}
    >
      <span className="deck-number">{number}</span>
      <span className="deck-symbol">{card.symbol}</span>
      <span className="deck-title">{title}</span>
      <span className="deck-direction">
        {card.reversed ? "↓" : "↑"} {orientation}
      </span>
    </span>
  );
}
