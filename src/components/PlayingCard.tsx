import { memo } from "react";
import { Card, SUIT_RED, SUIT_FA, rankLatin } from "../game/cards";
import { SuitIcon } from "./SuitIcon";
import { AceArt, CourtIllustration } from "./CourtArt";

/**
 * Classic pip coordinates inside the inner `.card-pips` box (0..100%).
 * Because `.card-pips` is inset away from the corner indices, pips never
 * touch or overlap the rank numbers on any screen size.
 */
const PIPS: Record<number, Array<[number, number]>> = {
  2: [[50, 14], [50, 86]],
  3: [[50, 14], [50, 50], [50, 86]],
  4: [[24, 14], [76, 14], [24, 86], [76, 86]],
  5: [[24, 14], [76, 14], [50, 50], [24, 86], [76, 86]],
  6: [[24, 14], [76, 14], [24, 50], [76, 50], [24, 86], [76, 86]],
  7: [[24, 14], [76, 14], [50, 32], [24, 50], [76, 50], [24, 86], [76, 86]],
  8: [[24, 14], [76, 14], [50, 32], [24, 50], [76, 50], [50, 68], [24, 86], [76, 86]],
  9: [[24, 13], [76, 13], [24, 38], [76, 38], [50, 50], [24, 62], [76, 62], [24, 87], [76, 87]],
  10: [[24, 13], [76, 13], [50, 26], [24, 38], [76, 38], [24, 62], [76, 62], [50, 74], [24, 87], [76, 87]],
};

interface Props {
  card: Card;
  width?: number;
  trump?: boolean;
  className?: string;
}

export const PlayingCard = memo(function PlayingCard({
  card,
  width = 72,
  trump = false,
  className,
}: Props) {
  const red = SUIT_RED[card.suit];
  const label = rankLatin(card.rank);
  const pips = PIPS[card.rank];
  const isTen = card.rank === 10;
  const isCourt = card.rank >= 11 && card.rank <= 13;

  return (
    <div
      className={`card ${trump ? "is-trump" : ""} ${className ?? ""}`}
      style={{ ["--cw" as string]: `${width}px` }}
      aria-label={`${SUIT_FA[card.suit]} ${label}`}
    >
      <div className={`card-face card-front ${red ? "is-red" : ""}`}>
        {/* Top-left corner index */}
        <div className="card-corner">
          <span className={`r ${isTen ? "r-ten" : ""}`}>{label}</span>
          <SuitIcon suit={card.suit} className="s" inheritColor />
        </div>

        {/* Mirrored bottom-right corner index */}
        <div className="card-corner br">
          <span className={`r ${isTen ? "r-ten" : ""}`}>{label}</span>
          <SuitIcon suit={card.suit} className="s" inheritColor />
        </div>

        {/* Number cards (2..10): clean vector pips inside dedicated centre area */}
        {pips && (
          <div className="card-pips">
            {pips.map(([x, y], i) => (
              <span
                key={i}
                className="pip-s"
                style={{
                  left: `${x}%`,
                  top: `${y}%`,
                  transform: `translate(-50%, -50%)${y > 55 ? " rotate(180deg)" : ""}`,
                }}
              >
                <SuitIcon suit={card.suit} inheritColor />
              </span>
            ))}
          </div>
        )}

        {/* Ace (14) */}
        {card.rank === 14 && (
          <div className="ace-wrap">
            <AceArt suit={card.suit} />
          </div>
        )}

        {/* Court cards: Jack (11), Queen (12), King (13) */}
        {isCourt && (
          <div className="court-frame">
            <CourtIllustration rank={card.rank as 11 | 12 | 13} suit={card.suit} />
          </div>
        )}
      </div>

      <div className="card-face card-back" />
    </div>
  );
});
