import {
  Card,
  Seat,
  Suit,
  TrickPlay,
  SUITS,
  beats,
  legalCards,
  teamOf,
  winningPlay,
} from "./cards";
const lowest = (cards: Card[]): Card =>
  cards.reduce((m, c) => (c.rank < m.rank ? c : m), cards[0]);

const highest = (cards: Card[]): Card =>
  cards.reduce((m, c) => (c.rank > m.rank ? c : m), cards[0]);

/** Classic Hokm AI chooses its trump suit: volume + honors. */
export function aiChooseTrump(hand: Card[]): Suit {
  let best: Suit = hand[0]?.suit ?? "spades";
  let bestScore = -1;
  for (const suit of SUITS) {
    const cards = hand.filter((c) => c.suit === suit);
    let score = cards.length * 12;
    for (const c of cards) {
      if (c.rank === 14) score += 9;
      else if (c.rank === 13) score += 7;
      else if (c.rank === 12) score += 5;
      else if (c.rank === 11) score += 3;
      else if (c.rank === 10) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      best = suit;
    }
  }
  return best;
}

/** Realistic Spades bid estimator (0..13), also used as a subtle hint for the player. */
export function estimateSpadesBid(hand: Card[]): number {
  let expected = 0;
  const spades = hand.filter((c) => c.suit === "spades");
  const spadeCount = spades.length;

  // High spades are near-certain tricks
  for (const c of spades) {
    if (c.rank === 14) expected += 1.0;
    else if (c.rank === 13 && spadeCount >= 2) expected += 0.9;
    else if (c.rank === 12 && spadeCount >= 3) expected += 0.7;
    else if (c.rank === 11 && spadeCount >= 4) expected += 0.45;
  }
  if (spadeCount >= 4) expected += (spadeCount - 3) * 0.55;

  // Side-suit Aces, guarded Kings, and voids/singletons when holding spades
  for (const s of SUITS) {
    if (s === "spades") continue;
    const cards = hand.filter((c) => c.suit === s);
    if (cards.some((c) => c.rank === 14)) expected += 0.85;
    if (cards.some((c) => c.rank === 13) && cards.length >= 2) expected += 0.55;
    if (cards.length === 0 && spadeCount >= 2) expected += 0.65;
    else if (cards.length === 1 && spadeCount >= 3) expected += 0.35;
  }

  return Math.max(1, Math.min(10, Math.round(expected)));
}

/** AI Spades bidding (supports bold Nil bids when the hand is genuinely weak). */
export function aiChooseBid(hand: Card[]): number {
  const spades = hand.filter((c) => c.suit === "spades");
  const hasHighSpade = spades.some((c) => c.rank >= 12);
  const sideAces = hand.filter((c) => c.suit !== "spades" && c.rank === 14).length;
  const sideKings = hand.filter((c) => c.suit !== "spades" && c.rank === 13).length;

  if (!hasHighSpade && spades.length <= 2 && sideAces === 0 && sideKings === 0) {
    return 0; // Nil!
  }
  return estimateSpadesBid(hand);
}

function discardWeakest(hand: Card[], trump: Suit | null, lowWins: boolean): Card {
  const nonTrump = trump ? hand.filter((c) => c.suit !== trump) : hand;
  const pool = nonTrump.length ? nonTrump : hand;
  // In Naras, high cards (A/K/Q) are the weakest discards!
  return lowWins ? highest(pool) : lowest(pool);
}

/* ————— Shelem (شلم) AI ————— */

/** Card point value in Shelem: each 5 = 5 pts, each 10 = 10 pts, each Ace = 10 pts. */
export const shelemCardValue = (c: Card): number =>
  c.rank === 14 ? 10 : c.rank === 10 ? 10 : c.rank === 5 ? 5 : 0;

/**
 * Rough estimate of the points this hand (plus an average partner) can collect,
 * used for the Shelem auction. Total board value is 165.
 */
export function estimateShelemBid(hand: Card[], solo = false): number {
  const values = hand.reduce((s, c) => s + shelemCardValue(c), 0);
  // expected tricks from shape: long suits & top honors
  let trickExp = 0;
  for (const s of SUITS) {
    const cards = hand.filter((c) => c.suit === s);
    trickExp += Math.max(0, cards.length - 3) * 1.1;
    if (cards.some((c) => c.rank === 14)) trickExp += 0.7;
    if (cards.some((c) => c.rank === 13)) trickExp += 0.3;
  }
  // own share + typical partner share (half the board is ~82.5) — solo (دونفره) has no partner
  const own = values + trickExp * 5;
  return Math.round(own + (solo ? 8 : 25));
}

/** The bid a bot announces given the current highest pledge (0 = pass). solo = دونفرهٔ واقعی (مقیاس ۶۰–۱۱۰، شلم ۱۲۰). */
export function aiChooseShelemBid(hand: Card[], currentPledge: number | null, solo = false): number {
  const est = estimateShelemBid(hand, solo);
  const brave = 0.82 + Math.random() * 0.26; // sometimes overbids a little
  let target = Math.round((est * brave) / 5) * 5;
  const minBid = solo ? 60 : 100;
  const maxBid = solo ? 110 : 165;
  target = Math.max(minBid, Math.min(maxBid, target));
  const cur = currentPledge ?? 0;
  // after 160 (or 105 solo), going for شلم is only for monster hands
  if (cur >= (solo ? 105 : 160)) {
    if (est >= (solo ? 88 : 115) && Math.random() < 0.25) return solo ? 120 : 330;
    return 0;
  }
  if (target <= cur) return 0;
  // don't escalate forever: beyond own estimate + 25 the bot folds
  if (target > est + 25 && Math.random() < 0.8) return 0;
  return Math.min(maxBid, target);
}

/** Pick 4 cards to throw away after picking up the talah: dump the least valuable. */
export function aiChooseDiscards(hand: Card[]): Card[] {
  const scored = [...hand]
    .map((c) => {
      const suitLen = hand.filter((x) => x.suit === c.suit).length;
      // keep aces/tens/fives, keep suit length; dump lone small cards
      const keep =
        shelemCardValue(c) * 1.4 +
        Math.min(suitLen, 5) * 2 +
        (c.rank >= 13 ? 2.5 : c.rank === 14 ? 4 : 0) +
        (suitLen <= 2 && c.rank <= 6 ? -6 : 0);
      return { c, keep };
    })
    .sort((a, b) => a.keep - b.keep);
  return scored.slice(0, 4).map((s) => s.c);
}

function aiLead(
  hand: Card[],
  trump: Suit | null,
  lowWins: boolean,
  restrictSpadesLead: boolean
): Card {
  const allowed = legalCards(hand, [], { restrictSpadesLead });
  const nonTrumpSuits = SUITS.filter(
    (s) => s !== trump && allowed.some((c) => c.suit === s)
  );

  if (nonTrumpSuits.length) {
    let bestSuit = nonTrumpSuits[0];
    let bestScore = -1;
    for (const suit of nonTrumpSuits) {
      const cards = allowed.filter((c) => c.suit === suit);
      let score = cards.length * 10;
      for (const c of cards) {
        if (lowWins) {
          if (c.rank <= 4) score += 10 - c.rank;
        } else {
          if (c.rank >= 12) score += c.rank - 8;
        }
      }
      if (score > bestScore) {
        bestScore = score;
        bestSuit = suit;
      }
    }
    const cards = allowed.filter((c) => c.suit === bestSuit);
    if (lowWins) {
      const strong = lowest(cards);
      return strong.rank <= 4 || cards.length <= 2 ? strong : highest(cards);
    }
    const top = highest(cards);
    return top.rank >= 12 || cards.length <= 2 ? top : lowest(cards);
  }

  // Only trumps left
  const top = lowWins ? lowest(allowed) : highest(allowed);
  if (lowWins) return top.rank <= 3 ? top : highest(allowed);
  return top.rank >= 13 ? top : lowest(allowed);
}

export function aiChoosePlay(
  seat: Seat,
  hand: Card[],
  trick: TrickPlay[],
  trump: Suit | null,
  opts?: {
    lowWins?: boolean;
    restrictSpadesLead?: boolean;
    wantZero?: boolean;
    partnerNil?: boolean;
    /** v95: دونفرهٔ واقعی — تیم‌ها ۱نفره‌اند؛ صندلی ۲ دیگر یار صندلی ۰ نیست */
    players?: 2 | 4;
  }
): Card {
  const lowWins = !!opts?.lowWins;
  const restrictSpadesLead = !!opts?.restrictSpadesLead;
  const wantZero = !!opts?.wantZero;
  const partnerNil = !!opts?.partnerNil;
  const duo = opts?.players === 2;
  const teamOfS = (s: Seat): 0 | 1 => (duo ? (s === 0 ? 0 : 1) : teamOf(s));

  if (hand.length === 1) return hand[0];
  if (trick.length === 0) {
    if (wantZero) {
      const allowed = legalCards(hand, [], { restrictSpadesLead });
      return discardWeakest(allowed, trump, lowWins);
    }
    return aiLead(hand, trump, lowWins, restrictSpadesLead);
  }

  const led = trick[0].card.suit;
  const cur = winningPlay(trick, trump, lowWins);
  // If our partner bid Nil and is currently winning, we MUST try to overtake them!
  const partnerWinning = teamOfS(cur.seat) === teamOfS(seat) && !partnerNil;
  const ofSuit = hand.filter((c) => c.suit === led);
  const lastToAct = trick.length === (duo ? 1 : 3);

  // Trying to avoid taking tricks (Spades Nil)
  if (wantZero) {
    if (ofSuit.length) {
      const losers = ofSuit
        .filter((c) => !beats(c, cur.card, trump, lowWins))
        .sort((a, b) => b.rank - a.rank); // dump highest safe loser
      if (losers.length) return losers[0];
      return lowest(ofSuit);
    }
    // Void: dump highest dangerous card (prefer non-spades high honors)
    const nonTrump = trump ? hand.filter((c) => c.suit !== trump) : hand;
    return highest(nonTrump.length ? nonTrump : hand);
  }

  if (ofSuit.length) {
    const winners = ofSuit
      .filter((c) => beats(c, cur.card, trump, lowWins))
      .sort((a, b) => (lowWins ? b.rank - a.rank : a.rank - b.rank)); // cheapest winner first
    if (partnerWinning) {
      if (lastToAct && winners.length) return winners[0];
      return lowWins ? highest(ofSuit) : lowest(ofSuit);
    }
    if (winners.length) return winners[0];
    return lowWins ? highest(ofSuit) : lowest(ofSuit);
  }

  // Void in led suit
  if (partnerWinning || !trump) return discardWeakest(hand, trump, lowWins);

  const trumpWinners = hand
    .filter((c) => c.suit === trump && beats(c, cur.card, trump, lowWins))
    .sort((a, b) => a.rank - b.rank);

  if (trumpWinners.length && (lastToAct || trick.length >= 2)) {
    if (lastToAct) return trumpWinners[0];
    const trickHigh = cur.card.rank >= 10 || cur.card.suit === trump;
    if (trickHigh || trumpWinners[0].rank <= 11) return trumpWinners[0];
  }
  return discardWeakest(hand, trump, lowWins);
}
