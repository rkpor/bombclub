import { CSSProperties, memo } from "react";
import { Suit, SUIT_RED } from "../game/cards";

interface Props {
  suit: Suit;
  className?: string;
  style?: CSSProperties;
  /** Inherit text color instead of forcing classic suit red/black. */
  inheritColor?: boolean;
}

/**
 * Pure vector playing-card suit symbols (spade, heart, diamond, club).
 * Never falls back to OS emoji (notably iOS Apple Color Emoji).
 */
export const SuitIcon = memo(function SuitIcon({
  suit,
  className,
  style,
  inheritColor = false,
}: Props) {
  const color = inheritColor ? "currentColor" : SUIT_RED[suit] ? "#c82d2d" : "#1b2430";
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      style={{
        display: "inline-block",
        verticalAlign: "-0.12em",
        width: "1em",
        height: "1em",
        fill: color,
        flexShrink: 0,
        ...style,
      }}
      aria-hidden="true"
    >
      {suit === "spades" && (
        <path d="M12 1.6C9.3 5.5 3.4 9.5 3.4 14.1c0 2.6 2 4.4 4.3 4.4 1.5 0 2.7-.7 3.4-1.7-.2 1.9-.9 3.6-2.5 5.1h6.8c-1.6-1.5-2.3-3.2-2.5-5.1.7 1 1.9 1.7 3.4 1.7 2.3 0 4.3-1.8 4.3-4.4C20.6 9.5 14.7 5.5 12 1.6Z" />
      )}
      {suit === "hearts" && (
        <path d="M12 21.4C10.5 19.8 2.6 13.7 2.6 8.3 2.6 5 5.1 2.7 8.1 2.7c1.8 0 3.2.9 3.9 2.3.7-1.4 2.1-2.3 3.9-2.3 3 0 5.5 2.3 5.5 5.6 0 5.4-7.9 11.5-9.4 13.1Z" />
      )}
      {suit === "diamonds" && (
        <path d="M12 1.6 20.6 12 12 22.4 3.4 12 12 1.6Z" />
      )}
      {suit === "clubs" && (
        <path d="M12 2.1a4.2 4.2 0 0 0-4.2 4.2c0 1.4.7 2.6 1.7 3.4a4.2 4.2 0 1 0-1.6 7.8c1.4 0 2.6-.7 3.3-1.7-.2 2-.9 3.8-2.5 5.6h6.6c-1.6-1.8-2.3-3.6-2.5-5.6.7 1 1.9 1.7 3.3 1.7a4.2 4.2 0 1 0-1.6-7.8c1-.8 1.7-2 1.7-3.4A4.2 4.2 0 0 0 12 2.1Z" />
      )}
    </svg>
  );
});

/** Reusable SVG path strings for embedding directly inside a card SVG. */
export const SUIT_PATH: Record<Suit, string> = {
  spades:
    "M12 1.6C9.3 5.5 3.4 9.5 3.4 14.1c0 2.6 2 4.4 4.3 4.4 1.5 0 2.7-.7 3.4-1.7-.2 1.9-.9 3.6-2.5 5.1h6.8c-1.6-1.5-2.3-3.2-2.5-5.1.7 1 1.9 1.7 3.4 1.7 2.3 0 4.3-1.8 4.3-4.4C20.6 9.5 14.7 5.5 12 1.6Z",
  hearts:
    "M12 21.4C10.5 19.8 2.6 13.7 2.6 8.3 2.6 5 5.1 2.7 8.1 2.7c1.8 0 3.2.9 3.9 2.3.7-1.4 2.1-2.3 3.9-2.3 3 0 5.5 2.3 5.5 5.6 0 5.4-7.9 11.5-9.4 13.1Z",
  diamonds: "M12 1.6 20.6 12 12 22.4 3.4 12 12 1.6Z",
  clubs:
    "M12 2.1a4.2 4.2 0 0 0-4.2 4.2c0 1.4.7 2.6 1.7 3.4a4.2 4.2 0 1 0-1.6 7.8c1.4 0 2.6-.7 3.3-1.7-.2 2-.9 3.8-2.5 5.6h6.6c-1.6-1.8-2.3-3.6-2.5-5.6.7 1 1.9 1.7 3.3 1.7a4.2 4.2 0 1 0-1.6-7.8c1-.8 1.7-2 1.7-3.4A4.2 4.2 0 0 0 12 2.1Z",
};
