import { memo, Ref } from "react";
import { Seat, Suit, TrickPlay } from "../game/cards";
import { PlayingCard } from "./PlayingCard";

interface Props {
  trick: TrickPlay[];
  trump: Suit | null;
  collecting: boolean;
  winnerSeat: Seat | null;
  tw: number;
  showDeck: boolean;
  trickCounts: [number, number];
  tableRef: Ref<HTMLDivElement>;
}

/** where the trick is dragged to (the winner's edge) */
const COLLECT: Record<Seat, { x: number; y: number }> = {
  0: { x: 50, y: 106 },
  1: { x: 84, y: 48 },
  2: { x: 50, y: -6 },
  3: { x: 16, y: 48 },
};

const DECK_LAYERS = 9;
const SIDE_LAYERS = 7;

/**
 * A real 3D card table: the felt is a plane tilted in perspective; the wooden rim
 * has thickness, the deck and the trick-counting chips are 3D objects standing on
 * the felt, and played cards lie flat on it (foreshortened exactly like the table).
 */
export const CardTable3D = memo(function CardTable3D({
  trick, trump, collecting, winnerSeat, tw, showDeck, trickCounts, tableRef,
}: Props) {
  return (
    <div className="t3-scene" aria-hidden={false}>
      <div className="t3" ref={tableRef}>
        {/* ground shadow */}
        <div className="t3-shadow" />
        {/* wooden side wall (stacked dark rings give the rim its thickness) */}
        {Array.from({ length: SIDE_LAYERS }, (_, i) => (
          <div className="t3-side" key={i} style={{ transform: `translateZ(${(-3.2 * (i + 1)).toFixed(1)}px)` }} />
        ))}
        {/* rim + felt */}
        <div className="t3-rim" />
        <div className="t3-felt">
          <div className="t3-texture" />
          <div className="t3-light" />
          <svg className="t3-motif" viewBox="0 0 200 200">
            <g fill="none" stroke="#f3d27c" strokeOpacity="0.2" strokeWidth="1.4">
              <path d="M100 10 L122 78 L190 100 L122 122 L100 190 L78 122 L10 100 L78 78 Z" />
              <path d="M100 38 L113 87 L162 100 L113 113 L100 162 L87 113 L38 100 L87 87 Z" />
              <circle cx="100" cy="100" r="14" />
            </g>
            <text x="100" y="105" textAnchor="middle" fill="#f3d27c" fillOpacity="0.3" style={{ font: "22px Lalezar, serif" }}>BombClub</text>
          </svg>
        </div>
        <div className="t3-inlay" />

        {/* the deck, lying in the middle while cards are dealt / trump is chosen */}
        {showDeck && (
          <div className="t3-deck">
            {Array.from({ length: DECK_LAYERS }, (_, i) => (
              <div className="mini-back" key={i} style={{ transform: `translate(-50%,-50%) translate(${(i * 0.25).toFixed(2)}px, ${(i * -0.2).toFixed(2)}px) rotate(-6deg) translateZ(${(i * 0.9).toFixed(1)}px)` }} />
            ))}
          </div>
        )}

        {/* trick-counting chips (Hokm players count their tricks with chips) */}
        {([0, 1] as const).map((team) => (
          <div className={`t3-chips ${team === 0 ? "me" : "them"}`} key={team}>
            {Array.from({ length: Math.min(13, trickCounts[team]) }, (_, i) => (
              <span className="t3-chip" key={i} style={{ transform: `translateZ(${(0.6 * (i % 3)).toFixed(1)}px) rotate(${(i * 37) % 40 - 20}deg)` }} />
            ))}
          </div>
        ))}

        {/* played cards, lying on the felt */}
        <div className="play-zone">
          {trick.map((p, i) => (
            <div
              key={p.card.id}
              className={`played-card slot-${p.seat} ${collecting ? "collecting" : ""} ${winnerSeat === p.seat ? "winner" : ""}`}
              style={{
                zIndex: i + 2,
                "--cx": `${COLLECT[winnerSeat ?? 0].x}%`,
                "--cy": `${COLLECT[winnerSeat ?? 0].y}%`,
              } as React.CSSProperties}
            >
              {/* v69: deck-mine — پوستهٔ دک فقط روی کارتِ خودِ بازیکن (خریدار) */}
              <div className={p.seat === 0 ? "deck-mine" : "flip-wrap"}>
                <PlayingCard card={p.card} width={tw} trump={p.card.suit === trump} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
});
