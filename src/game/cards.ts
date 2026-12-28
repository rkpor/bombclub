export type Suit = "spades" | "hearts" | "diamonds" | "clubs";
export type Seat = 0 | 1 | 2 | 3;

export interface Card {
  id: string;
  suit: Suit;
  rank: number; // 2..14 (A = 14)
}

export interface TrickPlay {
  seat: Seat;
  card: Card;
}

export const SUITS: Suit[] = ["spades", "hearts", "clubs", "diamonds"];

export const SUIT_GLYPH: Record<Suit, string> = {
  spades: "♠",
  hearts: "♥",
  clubs: "♣",
  diamonds: "♦",
};

export const SUIT_FA: Record<Suit, string> = {
  spades: "پیک",
  hearts: "دل",
  clubs: "گشنیز",
  diamonds: "خشت",
};

/** v33: English suit names — used by the bilingual UI (t/SUIT_FA in fa mode) */
export const SUIT_EN: Record<Suit, string> = {
  spades: "Spades",
  hearts: "Hearts",
  clubs: "Clubs",
  diamonds: "Diamonds",
};

export const SUIT_RED: Record<Suit, boolean> = {
  spades: false,
  hearts: true,
  clubs: false,
  diamonds: true,
};

/** Western digits everywhere. */
export const faNum = (n: number | string): string => String(n);

export function rankLabel(rank: number): string {
  return rankLatin(rank);
}

export function rankLatin(rank: number): string {
  if (rank === 14) return "A";
  if (rank === 13) return "K";
  if (rank === 12) return "Q";
  if (rank === 11) return "J";
  return String(rank);
}

/** Numeric value in Pasoor (A=1, 2..10 = face value; J/Q/K return 0). */
export function pasoorValue(rank: number): number {
  if (rank === 14) return 1;
  if (rank >= 2 && rank <= 10) return rank;
  return 0;
}

export function createDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (let rank = 2; rank <= 14; rank++) {
      deck.push({ id: `${suit}-${rank}`, suit, rank });
    }
  }
  return deck;
}

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const teamOf = (seat: Seat): 0 | 1 => (seat === 0 || seat === 2 ? 0 : 1);
export const partnerOf = (seat: Seat): Seat => (((seat + 2) % 4) as Seat);

/** Does card `a` beat current winner `b`? Supports trump suit, no-trump (Saras), and low-wins (Naras). */
export function beats(
  a: Card,
  b: Card,
  trump: Suit | null,
  lowWins = false
): boolean {
  if (trump) {
    if (a.suit === trump && b.suit === trump) return a.rank > b.rank;
    if (a.suit === trump) return true;
    if (b.suit === trump) return false;
  }
  if (a.suit !== b.suit) return false;
  return lowWins ? a.rank < b.rank : a.rank > b.rank;
}

/** The play currently winning the trick. */
export function winningPlay(
  trick: TrickPlay[],
  trump: Suit | null,
  lowWins = false
): TrickPlay {
  let best = trick[0];
  for (let i = 1; i < trick.length; i++) {
    const p = trick[i];
    if (beats(p.card, best.card, trump, lowWins)) best = p;
  }
  return best;
}

/** Legal cards for a player given current trick and optional Spades lead restriction. */
export function legalCards(
  hand: Card[],
  trick: TrickPlay[],
  opts?: { restrictSpadesLead?: boolean }
): Card[] {
  if (trick.length === 0) {
    if (opts?.restrictSpadesLead) {
      const nonSpades = hand.filter((c) => c.suit !== "spades");
      if (nonSpades.length) return nonSpades;
    }
    return hand;
  }
  const led = trick[0].card.suit;
  const ofSuit = hand.filter((c) => c.suit === led);
  return ofSuit.length ? ofSuit : hand;
}

const SUIT_ORDER: Suit[] = ["spades", "hearts", "clubs", "diamonds"];

export function sortHand(
  hand: Card[],
  trump: Suit | null,
  lowWins = false
): Card[] {
  const order = trump
    ? [trump, ...SUIT_ORDER.filter((s) => s !== trump)]
    : SUIT_ORDER;
  return [...hand].sort((a, b) => {
    const so = order.indexOf(a.suit) - order.indexOf(b.suit);
    if (so !== 0) return so;
    return lowWins ? a.rank - b.rank : b.rank - a.rank;
  });
}

export function seatName(seat: Seat, custom?: Partial<Record<Seat, string>>): string {
  if (custom?.[seat]) return custom[seat]!;
  switch (seat) {
    case 0:
      return "شما";
    case 1:
      return "اکبر";
    case 2:
      return "مریم";
    case 3:
      return "ناصر";
  }
}
