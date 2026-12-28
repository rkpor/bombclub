import {
  Card,
  Seat,
  Suit,
  TrickPlay,
  createDeck,
  shuffle,
  sortHand,
  legalCards,
  winningPlay,
  teamOf,
} from "./cards";
import {
  aiChooseBid,
  aiChooseDiscards,
  aiChoosePlay,
  aiChooseShelemBid,
  aiChooseTrump,
  shelemCardValue,
} from "./ai";
import { addScore, ScoreEntry } from "./highscores";
import { TrickMode, TrumpChoice } from "./modes";

export type Phase =
  | "menu"
  | "dealing"
  | "trump"
  | "bid"
  | "discard"
  | "turn"
  | "collect"
  | "handOver"
  | "matchOver";

/**
 * normal    – hakem's team wins (1 pt)
 * kot       – hakem's team wins 7-0 (2 pts)
 * hakemLost – other team beats hakem (2 pts)
 * hakemKot  – other team wins 7-0 (3 pts)
 * spades    – Spades hand resolved via bids
 * shelem…   – Shelem pledge resolved (success / fail / slam variants)
 */
export type HandKind =
  | "normal" | "kot" | "hakemLost" | "hakemKot" | "spades"
  | "shelem" | "shelemFail" | "shelemSlam" | "shelemSlamFail";

export type FxEvent =
  | { type: "shuffle" }
  | { type: "deal" }
  | { type: "play"; seat: Seat; card: Card }
  | { type: "turn"; seat: Seat }
  | { type: "trump"; choice: TrumpChoice; seat: Seat }
  | { type: "bid"; seat: Seat; bid: number }
  | { type: "trickEnd"; seat: Seat; team: 0 | 1; cut: boolean; streak: number; gain: number }
  | { type: "handEnd"; team: 0 | 1; pts: number; kind: HandKind; gain: number; delta?: [number, number] }
  | { type: "matchEnd"; team: 0 | 1; bonus: number };

export interface Snapshot {
  mode: TrickMode;
  /** v95: تعداد بازیکن واقعی روی میز کارت — ۲ = دونفرهٔ واقعی (حریف روبه‌رو، بدون ربات) */
  players: 2 | 4;
  phase: Phase;
  playerHand: Card[];
  oppCounts: [number, number, number]; // seats 1,2,3
  trick: TrickPlay[];
  collecting: boolean;
  trump: Suit | null;
  trumpChoice: TrumpChoice | null;
  lowWins: boolean;
  spadesBroken: boolean;
  /** Shelem: current highest pledge of the auction (330 = شلم) — kept for the whole hand */
  pledge: number | null;
  /** Shelem: seat holding the highest pledge */
  pledger: Seat | null;
  /** Shelem: the 4 talah cards (only shared with a remote hakem during the discard phase) */
  talah: Card[];
  /** Shelem: board points collected by the hakem's team so far (incl. talah discards) */
  hakamPts: number;
  bids: [number | null, number | null, number | null, number | null];
  seatTricks: [number, number, number, number];
  bags: [number, number];
  handDelta: [number, number];
  winTarget: number;
  turn: Seat;
  leader: Seat;
  hakem: Seat;
  handNum: number;
  trickCounts: [number, number];
  points: [number, number];
  legalIds: Set<string> | null;
  handWinner: 0 | 1 | null;
  handPts: number;
  handKind: HandKind;
  handGain: number;
  matchWinner: 0 | 1 | null;
  matchBonus: number;
  paused: boolean;
  stats: { tricks: [number, number]; hands: number; secs: number };
  lastRank: number;
  handLimit: number | null;
  lastTrick: TrickPlay[];
  lastTrickWinner: Seat | null;
  score: number;
  streak: number;
}

export const WIN_POINTS = 7;
export const WIN_TRICKS = 7;
export const SPADES_TARGET = 200;
export const SHELEM_TARGET = 660;
/** v95: هدف امتیاز شلم دونفره — نصف بازی چهارنفره چون فقط یک جمع‌کننده در هر تیم است */
export const SHELEM_TARGET_2P = 330;
/** v95: مقیاس تعهد شلم دونفره — فقط ۲۸ کارت (۲۴ دست + ۴ تاله) روی میز است؛ شلم = ۱۲۰ */
export const SHELEM_MIN_BID_2P = 60;
export const SHELEM_MAX_BID_2P = 110;
export const SHELEM_SLAM_2P = 120;
/** Total board value in Shelem: 12 tricks ×5 + talah hand ×5 + 4 fives + 4 tens + 4 aces. */
export const SHELEM_BOARD_VALUE = 165;

const ABORT = Symbol("abort");
const FAST = typeof window !== "undefined" && /[?&]fast\b/.test(window.location.search);
const TIME = FAST ? 0.03 : 1;
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

const initialSnapshot = (mode: TrickMode = "hokm", players: 2 | 4 = 4): Snapshot => ({
  mode,
  players,
  phase: "menu",
  playerHand: [],
  oppCounts: [0, 0, 0],
  trick: [],
  collecting: false,
  trump: null,
  trumpChoice: null,
  lowWins: false,
  spadesBroken: false,
  pledge: null,
  pledger: null,
  talah: [],
  hakamPts: 0,
  bids: [null, null, null, null],
  seatTricks: [0, 0, 0, 0],
  bags: [0, 0],
  handDelta: [0, 0],
  winTarget: mode === "spades" ? SPADES_TARGET : mode === "shelem" ? (players === 2 ? SHELEM_TARGET_2P : SHELEM_TARGET) : WIN_POINTS,
  turn: 0,
  leader: 0,
  hakem: 0,
  handNum: 0,
  trickCounts: [0, 0],
  points: [0, 0],
  legalIds: null,
  handWinner: null,
  handPts: 0,
  handKind: "normal",
  handGain: 0,
  matchWinner: null,
  matchBonus: 0,
  paused: false,
  stats: { tricks: [0, 0], hands: 0, secs: 0 },
  lastRank: -1,
  lastTrick: [],
  lastTrickWinner: null,
  score: 0,
  streak: 0,
  handLimit: null,
});

export class HokmEngine {
  private epoch = 0;
  private mode: TrickMode = "hokm";
  /** v95: دونفرهٔ واقعی یا چهارنفره — دونفره فقط صندلی‌های ۰ و ۲ زنده‌اند */
  private players: 2 | 4 = 4;
  private snap: Snapshot = initialSnapshot();
  private hands: Card[][] = [[], [], [], []];
  private trump: Suit | null = null;
  private lowWins = false;
  private listeners = new Set<(s: Snapshot) => void>();
  private fx: ((e: FxEvent) => void) | null = null;
  private playRes: ((c: Card) => void) | null = null;
  private trumpRes: ((s: TrumpChoice) => void) | null = null;
  private bidRes: ((b: number) => void) | null = null;
  private discardRes: ((ids: string[]) => void) | null = null;
  private pendingDiscardSeat: Seat = 0;
  private talah: Card[] = [];
  private contRes: (() => void) | null = null;
  private abortFn: (() => void) | null = null;
  private t0 = 0;
  private pausedMs = 0;
  private pauseAt: number | null = null;
  private name = "بازیکن";
  private score = 0;
  private handLimit: number | null = null;
  /** hokm match length in hands (۵ دسته یا ۷ دسته) — spades/shelem use their own targets */
  private winPoints: number = WIN_POINTS;
  /** seat played by a remote human (online friend); null offline */
  private remoteSeats = new Set<Seat>();
  private pendingSeat: Seat = 0;
  private pendingLegal: Set<string> | null = null;
  private pendingBidSeat: Seat = 0;
  private streak = 0;
  private points: [number, number] = [0, 0];
  private bags: [number, number] = [0, 0];
  private totalTricks: [number, number] = [0, 0];

  subscribe(fn: (s: Snapshot) => void): () => void {
    this.listeners.add(fn);
    fn(this.snap);
    return () => void this.listeners.delete(fn);
  }

  onFx(fn: (e: FxEvent) => void): () => void {
    this.fx = fn;
    return () => {
      if (this.fx === fn) this.fx = null;
    };
  }

  getSnapshot = (): Snapshot => this.snap;

  /* ————— v95: کمکی‌های میز دونفره — صندلی‌های زنده فقط ۰ و ۲ هستند ————— */
  private ring(): Seat[] {
    return this.players === 2 ? [0, 2] : [0, 1, 2, 3];
  }
  private seatAt(start: Seat, k: number): Seat {
    const r = this.ring();
    const i = r.indexOf(start);
    return r[(((i >= 0 ? i : 0) + k) % r.length + r.length) % r.length] as Seat;
  }
  private seatAfter(seat: Seat): Seat {
    return this.seatAt(seat, 1);
  }
  /** دونفره: هر بازیکن یک تیم است؛ چهارنفره: صندلی ۰ و ۲ هم‌تیم */
  private teamOfP(seat: Seat): 0 | 1 {
    return this.players === 2 ? (seat === 0 ? 0 : 1) : teamOf(seat);
  }

  private emit(patch: Partial<Snapshot> = {}) {
    this.snap = { ...this.snap, ...patch };
    this.listeners.forEach((l) => l(this.snap));
  }

  private emitFx(e: FxEvent) {
    this.fx?.(e);
  }

  private async delay(ms: number, tok: number) {
    let remaining = ms * TIME;
    while (remaining > 0) {
      if (tok !== this.epoch) throw ABORT;
      const step = Math.min(remaining, 50);
      await sleep(step);
      if (!this.snap.paused) remaining -= step;
    }
    if (tok !== this.epoch) throw ABORT;
  }

  private async waitPaused(tok: number) {
    while (this.snap.paused) {
      if (tok !== this.epoch) throw ABORT;
      await sleep(60);
    }
    if (tok !== this.epoch) throw ABORT;
  }

  /* ————— public actions ————— */

  private cancelPending() {
    this.playRes = this.trumpRes = this.bidRes = this.discardRes = this.contRes = null;
    const ab = this.abortFn;
    this.abortFn = null;
    ab?.();
  }

  private elapsedSecs(): number {
    const extra = this.pauseAt !== null ? Date.now() - this.pauseAt : 0;
    return Math.max(0, Math.round((Date.now() - this.t0 - this.pausedMs - extra) / 1000));
  }

  private waitFor<T>(assign: (res: (v: T) => void) => void, tok: number): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      if (tok !== this.epoch) {
        reject(ABORT);
        return;
      }
      this.abortFn = () => reject(ABORT);
      assign((v) => {
        this.abortFn = null;
        if (tok !== this.epoch) reject(ABORT);
        else resolve(v);
      });
    });
  }

  startMatch(name?: string, mode?: TrickMode, handLimit?: number | null, winPoints?: number, players?: 2 | 4) {
    if (name) this.name = name;
    if (mode) this.mode = mode;
    /* v95: دونفرهٔ واقعی — فقط وقتی صریحاً خواسته شده؛ جدول‌های «هم‌تیمی» چهارنفره می‌مانند */
    if (players) this.players = players === 2 ? 2 : 4;
    this.handLimit = handLimit && handLimit > 0 ? Math.round(handLimit) : null;
    this.winPoints = winPoints && winPoints >= 3 ? Math.round(winPoints) : WIN_POINTS;
    const tok = ++this.epoch;
    this.cancelPending();
    this.hands = [[], [], [], []];
    this.trump = null;
    this.lowWins = false;
    this.totalTricks = [0, 0];
    this.points = [0, 0];
    this.bags = [0, 0];
    this.score = 0;
    this.streak = 0;
    this.t0 = Date.now();
    this.pausedMs = 0;
    this.pauseAt = null;
    const base = initialSnapshot(this.mode, this.players);
    this.emit({
      ...base,
      phase: "dealing",
      handNum: 1,
      handLimit: this.handLimit,
      ...(this.mode === "hokm" ? { winTarget: this.winPoints } : {}),
    });
    this.drive(tok).catch((e) => {
      if (e !== ABORT) console.error(e);
    });
  }

  restart() {
    this.startMatch();
  }

  toMenu() {
    ++this.epoch;
    this.cancelPending();
    this.pauseAt = null;
    this.emit({ ...initialSnapshot(this.mode, this.players), phase: "menu" });
  }

  pauseToggle(): boolean {
    const p = this.snap.phase;
    if (p !== "dealing" && p !== "trump" && p !== "bid" && p !== "turn" && p !== "collect") {
      return this.snap.paused;
    }
    const next = !this.snap.paused;
    if (next) {
      this.pauseAt = Date.now();
    } else if (this.pauseAt !== null) {
      this.pausedMs += Date.now() - this.pauseAt;
      this.pauseAt = null;
    }
    this.emit({ paused: next });
    return next;
  }

  playCard(cardId: string): "ok" | "illegal" | "ignored" {
    const s = this.snap;
    if (s.phase !== "turn" || this.pendingSeat !== 0 || s.paused || !this.playRes) return "ignored";
    const card = this.hands[0].find((c) => c.id === cardId);
    if (!card) return "ignored";
    if (this.pendingLegal && !this.pendingLegal.has(cardId)) return "illegal";
    const res = this.playRes;
    this.playRes = null;
    res(card);
    return "ok";
  }

  pickTrump(choice: TrumpChoice) {
    if (this.snap.phase !== "trump" || this.snap.hakem !== 0 || this.snap.paused || !this.trumpRes) return;
    const res = this.trumpRes;
    this.trumpRes = null;
    res(choice);
  }

  pickBid(bid: number) {
    if (this.snap.phase !== "bid" || this.snap.paused || !this.bidRes) return;
    if (this.pendingBidSeat !== 0) return; // it is the remote player's bid, not ours
    const clamped = this.mode === "shelem"
      ? Math.max(0, Math.min(this.players === 2 ? SHELEM_SLAM_2P : 330, Math.round(bid)))
      : Math.max(0, Math.min(13, Math.round(bid)));
    const res = this.bidRes;
    this.bidRes = null;
    res(clamped);
  }

  /** Shelem: the hakem confirms the 4 cards to throw away after picking up the talah. */
  pickDiscards(ids: string[]): "ok" | "illegal" | "ignored" {
    if (this.snap.phase !== "discard" || this.snap.paused || !this.discardRes) return "ignored";
    if (this.pendingDiscardSeat !== 0) return "ignored";
    const uniq = [...new Set(ids)].filter((id) => this.hands[0].some((c) => c.id === id));
    if (uniq.length !== 4) return "illegal";
    const res = this.discardRes;
    this.discardRes = null;
    res(uniq);
    return "ok";
  }

  private isHuman(seat: Seat): boolean {
    return seat === 0 || this.remoteSeats.has(seat);
  }

  /** Online play: seat `seat` is played by a remote human instead of the AI. */
  addRemoteSeat(seat: Seat) {
    this.remoteSeats.add(seat);
  }

  /** A remote player dropped: the AI takes over, finishing whatever that seat was doing. */
  removeRemoteSeat(seat: Seat) {
    this.remoteSeats.delete(seat);
    const hand = this.hands[seat];
    if (this.pendingSeat === seat && this.playRes && hand) {
      const partner = ((seat + 2) % 4) as Seat;
      const opts = this.mode === "spades"
        ? {
            restrictSpadesLead: this.snap.trick.length === 0 && !this.snap.spadesBroken,
            wantZero: this.snap.bids[seat] === 0 && this.snap.seatTricks[seat] === 0,
            partnerNil: this.players === 4 && this.snap.bids[partner] === 0 && this.snap.seatTricks[partner] === 0,
            players: this.players,
          }
        : { lowWins: this.lowWins, players: this.players };
      const card = aiChoosePlay(seat, hand, this.snap.trick, this.trump, opts);
      const res = this.playRes;
      this.playRes = null;
      res(card);
    }
    if (this.snap.phase === "trump" && this.snap.hakem === seat && this.trumpRes && hand.length) {
      const r = this.trumpRes;
      this.trumpRes = null;
      r(aiChooseTrump(hand));
    }
    if (this.snap.phase === "bid" && this.pendingBidSeat === seat && this.bidRes && hand.length) {
      const r = this.bidRes;
      this.bidRes = null;
      r(this.mode === "shelem" ? aiChooseShelemBid(hand, this.snap.pledge) : aiChooseBid(hand));
    }
    if (this.snap.phase === "discard" && this.pendingDiscardSeat === seat && this.discardRes && hand.length) {
      const r = this.discardRes;
      this.discardRes = null;
      r(aiChooseDiscards(hand).map((c) => c.id));
    }
  }

  /** Actions received from a remote player (validated here, on the authoritative side). */
  remoteAction(seat: Seat, a: string, p?: unknown): "ok" | "illegal" | "ignored" {
    const g = seat;
    if (!this.remoteSeats.has(g)) return "ignored";
    if (a === "play") {
      const id = typeof p === "string" ? p : "";
      if (this.snap.phase !== "turn" || this.pendingSeat !== g || this.snap.paused || !this.playRes) return "ignored";
      const card = this.hands[g].find((c) => c.id === id);
      if (!card) return "ignored";
      if (this.pendingLegal && !this.pendingLegal.has(id)) return "illegal";
      const res = this.playRes;
      this.playRes = null;
      res(card);
      return "ok";
    }
    if (a === "trump") {
      if (this.snap.phase !== "trump" || this.snap.hakem !== g || this.snap.paused || !this.trumpRes) return "ignored";
      if (typeof p !== "string" || !(["spades", "hearts", "diamonds", "clubs"] as string[]).includes(p)) return "illegal";
      const res = this.trumpRes;
      this.trumpRes = null;
      res(p as TrumpChoice);
      return "ok";
    }
    if (a === "bid") {
      if (this.snap.phase !== "bid" || this.pendingBidSeat !== g || this.snap.paused || !this.bidRes) return "ignored";
      const bid = Number(p);
      if (!Number.isFinite(bid)) return "illegal";
      const res = this.bidRes;
      this.bidRes = null;
      /* v95 فیکس: بید شلم آنلاین تا حالا با سقف ۱۳ گره می‌خورد (بید ۱۰۰ مهمان → ۱۳!)
         سقف باید از روی مود و تعداد بازیکن بیاید — اسپیک ۱۳، شلم ۳۳۰، شلم دونفره ۱۲۰ */
      const cap = this.mode === "shelem" ? (this.players === 2 ? SHELEM_SLAM_2P : 330) : 13;
      res(Math.max(0, Math.min(cap, Math.round(bid))));
      return "ok";
    }
    if (a === "discard") {
      if (this.snap.phase !== "discard" || this.pendingDiscardSeat !== g || this.snap.paused || !this.discardRes) return "ignored";
      const ids = Array.isArray(p) ? (p as unknown[]).filter((x): x is string => typeof x === "string") : [];
      const uniq = [...new Set(ids)].filter((id) => this.hands[g].some((c) => c.id === id));
      if (uniq.length !== 4) return "illegal";
      const res = this.discardRes;
      this.discardRes = null;
      res(uniq);
      return "ok";
    }
    if (a === "cont") {
      this.continueHand();
      return "ok";
    }
    return "ignored";
  }

  /** The state as the remote player should see it: their seat becomes seat 0. */
  snapshotForGuest(g: Seat): Snapshot | null {
    if (!this.remoteSeats.has(g)) return null;
    const r = (4 - g) % 4;
    const rot = (x: Seat): Seat => ((x + r) % 4) as Seat;
    const inv = (x: number): Seat => (((x + g) % 4) as Seat);
    const swap = r % 2 === 1;
    /* v95: دونفره — مهمان صندلی ۲ است و در چارچوب میزبان تیمِ حریف (۱)؛ در نمای خودش باید «ما» ببیندد */
    const invert = this.players === 2 || swap;
    const team = (t: 0 | 1): 0 | 1 => (invert ? (t === 0 ? 1 : 0) : t);
    const s = this.snap;
    const bids = [null, null, null, null] as [number | null, number | null, number | null, number | null];
    const seatTricks: [number, number, number, number] = [0, 0, 0, 0];
    for (let i = 0; i < 4; i++) {
      bids[rot(i as Seat)] = s.bids[i as Seat];
      seatTricks[rot(i as Seat)] = s.seatTricks[i as Seat];
    }
    return {
      ...s,
      playerHand: [...this.hands[g]],
      oppCounts: [this.hands[inv(1)].length, this.hands[inv(2)].length, this.hands[inv(3)].length],
      trick: s.trick.map((pl) => ({ seat: rot(pl.seat), card: pl.card })),
      turn: rot(s.turn),
      leader: rot(s.leader),
      hakem: rot(s.hakem),
      bids,
      seatTricks,
      trickCounts: [s.trickCounts[invert ? 1 : 0], s.trickCounts[invert ? 0 : 1]],
      points: [s.points[invert ? 1 : 0], s.points[invert ? 0 : 1]],
      handWinner: s.handWinner === null ? null : team(s.handWinner),
      matchWinner: s.matchWinner === null ? null : team(s.matchWinner),
      handDelta: [s.handDelta[invert ? 1 : 0], s.handDelta[invert ? 0 : 1]],
      lastTrick: s.lastTrick.map((pl) => ({ seat: rot(pl.seat), card: pl.card })),
      lastTrickWinner: s.lastTrickWinner === null ? null : rot(s.lastTrickWinner),
      pledge: s.pledge,
      pledger: s.pledger === null ? null : rot(s.pledger),
      talah: s.phase === "discard" && s.hakem === g ? s.talah : [],
      hakamPts: s.hakamPts,
      legalIds: null,
      score: 0,
      handGain: 0,
      streak: 0,
      matchBonus: 0,
      lastRank: -1,
      stats: { tricks: [s.stats.tricks[invert ? 1 : 0], s.stats.tricks[invert ? 0 : 1]], hands: s.stats.hands, secs: s.stats.secs },
    };
  }

  continueHand() {
    if (this.snap.phase !== "handOver" || !this.contRes) return;
    const res = this.contRes;
    this.contRes = null;
    res();
  }

  /* ————— main driver ————— */

  private async drive(tok: number) {
    let hakem: Seat = 0;
    let dealer: Seat = 0;
    let handNum = 1;

    while (true) {
      if (this.mode === "shelem") {
        await this.playShelemHand(tok, dealer, handNum);
        const us = this.points[0];
        const them = this.points[1];
        const sTarget = this.players === 2 ? SHELEM_TARGET_2P : SHELEM_TARGET;
        const reached = !this.handLimit && (us >= sTarget || them >= sTarget);
        const limitHit = !!this.handLimit && handNum >= this.handLimit && us !== them;
        if (reached || limitHit) {
          await this.finishMatch(tok, us > them ? 0 : 1, handNum);
          return;
        }
        this.emit({ phase: "handOver", stats: this.makeStats(handNum) });
        await this.waitFor<void>((r) => (this.contRes = r), tok);
        // the deal rotates every hand in Shelem
        dealer = this.seatAfter(dealer);
        handNum++;
      } else if (this.mode === "spades") {
        await this.playSpadesHand(tok, hakem, handNum);
        const us = this.points[0];
        const them = this.points[1];
        // fixed-length matches (3/5 hands) play exactly N hands; otherwise the standard target applies
        const reached = !this.handLimit && (us >= SPADES_TARGET || them >= SPADES_TARGET || us <= -150 || them <= -150);
        const limitHit = !!this.handLimit && handNum >= this.handLimit;
        if ((reached || limitHit) && us !== them) {
          await this.finishMatch(tok, us > them ? 0 : 1, handNum);
          return;
        }
        this.emit({ phase: "handOver", stats: this.makeStats(handNum) });
        await this.waitFor<void>((r) => (this.contRes = r), tok);
        hakem = this.seatAfter(hakem);
        handNum++;
      } else {
        const { winTeam } = await this.playHokmHand(tok, hakem, handNum);
        const p0 = this.points[0];
        const p1 = this.points[1];
        const decided = !this.handLimit && (p0 >= this.winPoints || p1 >= this.winPoints);
        const limitHit = !!this.handLimit && handNum >= this.handLimit && p0 !== p1;
        if (decided || limitHit) {
          const winner: 0 | 1 = p0 === p1 ? (p1 >= this.winPoints ? 1 : 0) : p0 > p1 ? 0 : 1;
          await this.finishMatch(tok, winner, handNum);
          return;
        }
        this.emit({ phase: "handOver", stats: this.makeStats(handNum) });
        await this.waitFor<void>((r) => (this.contRes = r), tok);
        if (winTeam !== this.teamOfP(hakem)) hakem = this.seatAfter(hakem);
        handNum++;
      }
    }
  }

  private makeStats(hands: number) {
    return {
      tricks: [this.totalTricks[0], this.totalTricks[1]] as [number, number],
      hands,
      secs: this.elapsedSecs(),
    };
  }

  private sortAll() {
    for (let i = 0; i < 4; i++) {
      this.hands[i] = sortHand(this.hands[i], this.trump, this.lowWins);
    }
  }

  private async dealRounds(
    deck: Card[],
    startSeat: Seat,
    rounds: number,
    gap: number,
    tok: number
  ) {
    const ring = this.ring();
    const si = Math.max(0, ring.indexOf(startSeat));
    for (let r = 0; r < rounds; r++) {
      for (let k = 0; k < ring.length; k++) {
        const seat = ring[(si + k) % ring.length] as Seat;
        this.hands[seat].push(deck.pop()!);
        this.hands[seat] = sortHand(this.hands[seat], this.trump, this.lowWins);
        this.syncCounts();
        this.emitFx({ type: "deal" });
        await this.delay(gap, tok);
      }
    }
  }

  /* ————— Classic Hokm & Saras/Naras hand ————— */

  private async playHokmHand(
    tok: number,
    hakem: Seat,
    handNum: number
  ): Promise<{ winTeam: 0 | 1 }> {
    this.hands = [[], [], [], []];
    this.trump = null;
    this.lowWins = false;
    this.streak = 0;
    this.emit({
      phase: "dealing",
      hakem,
      handNum,
      turn: hakem,
      leader: hakem,
      playerHand: [],
      oppCounts: [0, 0, 0],
      trick: [],
      collecting: false,
      trump: null,
      trumpChoice: null,
      lowWins: false,
      spadesBroken: false,
      bids: [null, null, null, null],
      seatTricks: [0, 0, 0, 0],
      trickCounts: [0, 0],
      legalIds: null,
      lastTrick: [],
      lastTrickWinner: null,
      handWinner: null,
      streak: 0,
    });
    this.emitFx({ type: "shuffle" });
    await this.delay(280, tok);

    const deck = shuffle(createDeck());
    await this.dealRounds(deck, hakem, 5, 58, tok);

    // Trump selection (4 suits in classic Hokm)
    let choice: TrumpChoice;
    if (this.isHuman(hakem)) {
      await this.waitPaused(tok);
      this.emit({ phase: "trump" });
      choice = await this.waitFor<TrumpChoice>((r) => (this.trumpRes = r), tok);
    } else {
      await this.delay(900, tok);
      choice = aiChooseTrump(this.hands[hakem]);
    }

    this.trump = choice;
    this.lowWins = false;
    this.sortAll();
    this.emit({
      phase: "dealing",
      trump: this.trump,
      trumpChoice: choice,
      lowWins: this.lowWins,
    });
    this.syncCounts();
    this.emitFx({ type: "trump", choice, seat: hakem });
    await this.delay(720, tok);

    await this.dealRounds(deck, hakem, 8, 30, tok);

    let leader = hakem;
    const tc: [number, number] = [0, 0];
    const seatTricks: [number, number, number, number] = [0, 0, 0, 0];

    for (let t = 0; t < 13; t++) {
      if (tc[0] >= WIN_TRICKS || tc[1] >= WIN_TRICKS) break;
      const trick: TrickPlay[] = [];
      this.emit({ phase: "turn", trick: [], leader, turn: leader, legalIds: null, collecting: false });

      const ringLen = this.players === 2 ? 2 : 4;
      for (let k = 0; k < ringLen; k++) {
        await this.waitPaused(tok);
        const seat = this.seatAt(leader, k);
        let card: Card;
        if (this.isHuman(seat)) {
          const legal = new Set(legalCards(this.hands[seat], trick).map((c) => c.id));
          this.pendingSeat = seat;
          this.pendingLegal = legal;
          this.emit({ turn: seat, legalIds: seat === 0 ? legal : null });
          this.emitFx({ type: "turn", seat });
          card = await this.waitFor<Card>((r) => (this.playRes = r), tok);
        } else {
          this.emit({ turn: seat, legalIds: null });
          this.emitFx({ type: "turn", seat });
          await this.delay(480 + Math.random() * 380, tok);
          await this.waitPaused(tok);
          card = aiChoosePlay(seat, this.hands[seat], trick, this.trump, { lowWins: this.lowWins, players: this.players });
        }
        this.hands[seat] = this.hands[seat].filter((c) => c.id !== card.id);
        trick.push({ seat, card });
        this.emit({
          trick: [...trick],
          turn: this.seatAfter(seat),
          legalIds: null,
        });
        this.syncCounts();
        this.emitFx({ type: "play", seat, card });
        if (k < ringLen - 1) await this.delay(260, tok);
      }

      const win = winningPlay(trick, this.trump, this.lowWins);
      const winTeam = this.teamOfP(win.seat);
      const cut = !!this.trump && win.card.suit === this.trump && trick[0].card.suit !== this.trump;
      tc[winTeam]++;
      seatTricks[win.seat]++;
      this.totalTricks[winTeam]++;

      let gain = 0;
      if (winTeam === 0) {
        this.streak++;
        gain = 100 + 50 * Math.min(this.streak - 1, 4) + (cut ? 50 : 0);
        this.score += gain;
      } else {
        this.streak = 0;
      }

      this.emit({
        phase: "collect",
        collecting: true,
        trickCounts: [tc[0], tc[1]],
        seatTricks: [...seatTricks] as [number, number, number, number],
        lastTrick: [...trick],
        lastTrickWinner: win.seat,
        legalIds: null,
        score: this.score,
        streak: this.streak,
      });
      this.emitFx({ type: "trickEnd", seat: win.seat, team: winTeam, cut, streak: this.streak, gain });
      await this.delay(1100, tok);
      leader = win.seat;
    }

    const winTeam: 0 | 1 = tc[0] >= WIN_TRICKS ? 0 : 1;
    const loserTeam: 0 | 1 = winTeam === 0 ? 1 : 0;
    const shutout = tc[loserTeam] === 0;
    const hakemWon = winTeam === this.teamOfP(hakem);
    // Hand-based match counting: every won deal registers exactly 1 hand (۵/۷ دسته).
    // Kot / hakem-kot no longer register extra hands — they keep only their gold bonus.
    const pts = 1;
    const kind: HandKind = hakemWon
      ? (shutout ? "kot" : "normal")
      : (shutout ? "hakemKot" : "hakemLost");
    this.points[winTeam] += pts;
    const goldMult = hakemWon ? (shutout ? 2 : 1) : (shutout ? 3 : 2);
    const gain = winTeam === 0 ? 400 * goldMult : 0;
    this.score += gain;

    this.emit({
      points: [this.points[0], this.points[1]],
      handWinner: winTeam,
      handPts: pts,
      handKind: kind,
      handGain: gain,
      trickCounts: [tc[0], tc[1]],
      score: this.score,
    });
    this.emitFx({ type: "handEnd", team: winTeam, pts, kind, gain });
    await this.delay(850, tok);

    return { winTeam };
  }

  /* ————— Spades (حکم اسپیک) hand ————— */

  private async playSpadesHand(tok: number, leader0: Seat, handNum: number) {
    this.hands = [[], [], [], []];
    this.trump = "spades";
    this.lowWins = false;
    this.streak = 0;

    const bids: [number | null, number | null, number | null, number | null] = [null, null, null, null];
    const seatTricks: [number, number, number, number] = [0, 0, 0, 0];
    let spadesBroken = false;

    this.emit({
      phase: "dealing",
      hakem: leader0,
      handNum,
      turn: leader0,
      leader: leader0,
      playerHand: [],
      oppCounts: [0, 0, 0],
      trick: [],
      collecting: false,
      trump: "spades",
      trumpChoice: "spades",
      lowWins: false,
      spadesBroken: false,
      bids: [null, null, null, null],
      seatTricks: [0, 0, 0, 0],
      bags: [this.bags[0], this.bags[1]],
      handDelta: [0, 0],
      trickCounts: [0, 0],
      legalIds: null,
      lastTrick: [],
      lastTrickWinner: null,
      handWinner: null,
      streak: 0,
    });
    this.emitFx({ type: "shuffle" });
    await this.delay(250, tok);

    const deck = shuffle(createDeck());
    // Deal all 13 cards quickly so player sees full hand & bids within seconds
    await this.dealRounds(deck, leader0, 13, 24, tok);

    // Bidding phase: players bid in turn starting from leader0
    const bidRing = this.players === 2 ? 2 : 4;
    for (let k = 0; k < bidRing; k++) {
      await this.waitPaused(tok);
      const seat = this.seatAt(leader0, k);
      if (this.isHuman(seat)) {
        this.emit({ phase: "bid", turn: seat });
        this.pendingBidSeat = seat;
        const b = await this.waitFor<number>((r) => (this.bidRes = r), tok);
        bids[seat] = b;
        this.emit({ phase: "dealing", bids: [...bids] as [number | null, number | null, number | null, number | null] });
        this.emitFx({ type: "bid", seat, bid: b });
        await this.delay(350, tok);
      } else {
        this.emit({ phase: "dealing", turn: seat });
        await this.delay(380, tok);
        const b = aiChooseBid(this.hands[seat]);
        bids[seat] = b;
        this.emit({ bids: [...bids] as [number | null, number | null, number | null, number | null] });
        this.emitFx({ type: "bid", seat, bid: b });
        await this.delay(260, tok);
      }
    }

    let leader = leader0;
    const tc: [number, number] = [0, 0];

    for (let t = 0; t < 13; t++) {
      const trick: TrickPlay[] = [];
      this.emit({ phase: "turn", trick: [], leader, turn: leader, legalIds: null, collecting: false });

      const ringLen = this.players === 2 ? 2 : 4;
      for (let k = 0; k < ringLen; k++) {
        await this.waitPaused(tok);
        const seat = this.seatAt(leader, k);
        const restrictSpadesLead = k === 0 && !spadesBroken;
        let card: Card;
        if (this.isHuman(seat)) {
          const legal = new Set(legalCards(this.hands[seat], trick, { restrictSpadesLead }).map((c) => c.id));
          this.pendingSeat = seat;
          this.pendingLegal = legal;
          this.emit({ turn: seat, legalIds: seat === 0 ? legal : null });
          this.emitFx({ type: "turn", seat });
          card = await this.waitFor<Card>((r) => (this.playRes = r), tok);
        } else {
          const partner = (((seat + 2) % 4) as Seat);
          this.emit({ turn: seat, legalIds: null });
          this.emitFx({ type: "turn", seat });
          await this.delay(440 + Math.random() * 340, tok);
          await this.waitPaused(tok);
          card = aiChoosePlay(seat, this.hands[seat], trick, "spades", {
            restrictSpadesLead,
            wantZero: bids[seat] === 0 && seatTricks[seat] === 0,
            partnerNil: this.players === 4 && bids[partner] === 0 && seatTricks[partner] === 0,
            players: this.players,
          });
        }
        if (card.suit === "spades") spadesBroken = true;
        this.hands[seat] = this.hands[seat].filter((c) => c.id !== card.id);
        trick.push({ seat, card });
        this.emit({
          trick: [...trick],
          turn: this.seatAfter(seat),
          spadesBroken,
          legalIds: null,
        });
        this.syncCounts();
        this.emitFx({ type: "play", seat, card });
        if (k < ringLen - 1) await this.delay(240, tok);
      }

      const win = winningPlay(trick, "spades", false);
      const winTeam = this.teamOfP(win.seat);
      const cut = win.card.suit === "spades" && trick[0].card.suit !== "spades";
      tc[winTeam]++;
      seatTricks[win.seat]++;
      this.totalTricks[winTeam]++;

      let gain = 0;
      if (winTeam === 0) {
        this.streak++;
        gain = 80 + 30 * Math.min(this.streak - 1, 4) + (cut ? 50 : 0);
        this.score += gain;
      } else {
        this.streak = 0;
      }

      this.emit({
        phase: "collect",
        collecting: true,
        trickCounts: [tc[0], tc[1]],
        seatTricks: [...seatTricks] as [number, number, number, number],
        lastTrick: [...trick],
        lastTrickWinner: win.seat,
        legalIds: null,
        score: this.score,
        streak: this.streak,
      });
      this.emitFx({ type: "trickEnd", seat: win.seat, team: winTeam, cut, streak: this.streak, gain });
      await this.delay(1000, tok);
      leader = win.seat;
    }

    // Score Spades hand
    const delta: [number, number] = [0, 0];
    for (const team of [0, 1] as const) {
      /* v95: دونفره — هر تیم فقط یک صندلی دارد (۰ برای ما، ۲ برای حریف روبه‌رو) */
      const seats: Seat[] = this.players === 2
        ? [team === 0 ? 0 : 2]
        : team === 0 ? [0, 2] : [1, 3];
      let teamBid = 0;
      let teamTaken = 0;
      for (const s of seats) {
        const b = bids[s] ?? 0;
        if (b === 0) {
          delta[team] += seatTricks[s] === 0 ? 100 : -100;
          teamTaken += seatTricks[s]; // failed nil tricks count toward team bags
        } else {
          teamBid += b;
          teamTaken += seatTricks[s];
        }
      }
      if (teamBid > 0) {
        if (teamTaken >= teamBid) {
          const over = teamTaken - teamBid;
          delta[team] += teamBid * 10 + over;
          this.bags[team] += over;
          if (this.bags[team] >= 10) {
            delta[team] -= 100;
            this.bags[team] -= 10;
          }
        } else {
          delta[team] -= teamBid * 10;
        }
      }
      this.points[team] += delta[team];
    }

    const winTeam: 0 | 1 = delta[0] >= delta[1] ? 0 : 1;
    const gain = delta[0] > 0 ? delta[0] * 10 : 0;
    this.score += gain;

    this.emit({
      points: [this.points[0], this.points[1]],
      bags: [this.bags[0], this.bags[1]],
      handDelta: delta,
      handWinner: winTeam,
      handPts: Math.abs(delta[winTeam]),
      handKind: "spades",
      handGain: gain,
      trickCounts: [tc[0], tc[1]],
      score: this.score,
    });
    this.emitFx({ type: "handEnd", team: winTeam, pts: Math.abs(delta[winTeam]), kind: "spades", gain, delta });
    await this.delay(850, tok);
  }

  /* ————— Shelem (شلم) hand: auction → talah → discard → trump → 12 tricks ————— */

  private async playShelemHand(tok: number, dealer: Seat, handNum: number) {
    this.hands = [[], [], [], []];
    this.talah = [];
    this.trump = null;
    this.lowWins = false;
    this.streak = 0;

    const firstBidder = this.seatAfter(dealer);

    this.emit({
      phase: "dealing",
      hakem: dealer,
      handNum,
      turn: firstBidder,
      leader: firstBidder,
      playerHand: [],
      oppCounts: [0, 0, 0],
      trick: [],
      collecting: false,
      trump: null,
      trumpChoice: null,
      lowWins: false,
      spadesBroken: false,
      pledge: null,
      pledger: null,
      talah: [],
      hakamPts: 0,
      bids: [null, null, null, null],
      seatTricks: [0, 0, 0, 0],
      handDelta: [0, 0],
      trickCounts: [0, 0],
      legalIds: null,
      lastTrick: [],
      lastTrickWinner: null,
      handWinner: null,
      streak: 0,
    });
    this.emitFx({ type: "shuffle" });
    await this.delay(260, tok);

    // Deal 12 cards to each player; the 4 talah cards stay face down.
    const deck = shuffle(createDeck());
    const dealRing = this.players === 2 ? 2 : 4;
    for (let r = 0; r < 12; r++) {
      for (let k = 0; k < dealRing; k++) {
        const seat = this.seatAt(firstBidder, k);
        this.hands[seat].push(deck.pop()!);
        this.hands[seat] = sortHand(this.hands[seat], null, false);
        this.syncCounts();
        this.emitFx({ type: "deal" });
        await this.delay(20, tok);
      }
    }
    for (let i = 0; i < 4; i++) this.talah.push(deck.pop()!);

    /* ————— auction: higher pledge or pass, until everyone else passes ————— */
    let pledge: number | null = null;
    let pledger: Seat | null = null;
    let passes = 0;
    let idx = 0;
    /* v95: دونفره — بعد از یک پاس، بازیکن دیگر هم حق پیشنهاد دارد (پاس دوم مزایده را می‌بندد)؛
       چهارنفره مثل قبل با سه پاس متوالی بسته می‌شود */
    const passNeeded = this.players === 2 ? 2 : 3;
    while (passes < passNeeded) {
      await this.waitPaused(tok);
      const seat = this.seatAt(firstBidder, idx);
      idx++;
      let bid = 0;
      const solo = this.players === 2;
      if (pledge === (solo ? SHELEM_SLAM_2P : 330)) {
        // شلم ends the auction: every other seat passes automatically
        await this.delay(240, tok);
      } else if (this.isHuman(seat)) {
        this.emit({ phase: "bid", turn: seat, pledge, pledger });
        this.pendingBidSeat = seat;
        bid = await this.waitFor<number>((r) => (this.bidRes = r), tok);
      } else {
        this.emit({ phase: "dealing", turn: seat, pledge, pledger });
        await this.delay(430 + Math.random() * 320, tok);
        await this.waitPaused(tok);
        bid = aiChooseShelemBid(this.hands[seat], pledge, solo);
      }
      if (bid > 0 && (pledge === null || bid > pledge)) {
        pledge = bid;
        pledger = seat;
        passes = 0;
        this.emit({ pledge, pledger });
        this.emitFx({ type: "bid", seat, bid });
        await this.delay(340, tok);
      } else {
        passes++;
        this.emitFx({ type: "bid", seat, bid: 0 });
        await this.delay(250, tok);
      }
    }

    const hakem = (pledger ?? firstBidder) as Seat;
    this.emit({ phase: "dealing", hakem, turn: hakem });

    // the hakam picks up the 4 talah cards
    this.hands[hakem] = sortHand([...this.hands[hakem], ...this.talah], null, false);
    this.syncCounts();
    await this.delay(430, tok);

    /* ————— discard: throw 4 cards back (they count as won cards for the hakam's team) ————— */
    let dropped: Card[] = [];
    if (this.isHuman(hakem)) {
      this.emit({ phase: "discard", turn: hakem });
      this.pendingDiscardSeat = hakem;
      const ids = await this.waitFor<string[]>((r) => (this.discardRes = r), tok);
      dropped = ids
        .map((id) => this.hands[hakem].find((c) => c.id === id))
        .filter((c): c is Card => !!c);
    } else {
      this.emit({ phase: "discard", turn: hakem });
      await this.delay(720, tok);
      dropped = aiChooseDiscards(this.hands[hakem]);
    }
    const droppedIds = new Set(dropped.map((c) => c.id));
    this.hands[hakem] = this.hands[hakem].filter((c) => !droppedIds.has(c.id));
    this.talah = [];
    this.syncCounts();
    this.emit({ phase: "dealing" });
    await this.delay(320, tok);
    const talahPts = 5 + dropped.reduce((s, c) => s + shelemCardValue(c), 0);

    // hakam announces the trump suit
    let choice: TrumpChoice;
    if (this.isHuman(hakem)) {
      await this.waitPaused(tok);
      this.emit({ phase: "trump" });
      choice = await this.waitFor<TrumpChoice>((r) => (this.trumpRes = r), tok);
    } else {
      await this.delay(850, tok);
      choice = aiChooseTrump(this.hands[hakem]);
    }
    this.trump = choice;
    this.lowWins = false;
    this.sortAll();
    this.emit({
      phase: "dealing",
      trump: this.trump,
      trumpChoice: choice,
      lowWins: false,
    });
    this.emitFx({ type: "trump", choice, seat: hakem });
    await this.delay(650, tok);

    /* ————— 12 tricks ————— */
    let leader = hakem;
    const tc: [number, number] = [0, 0];
    const seatTricks: [number, number, number, number] = [0, 0, 0, 0];
    const teamPts: [number, number] = [0, 0];
    const hakamTeam = this.teamOfP(hakem);

    for (let t = 0; t < 12; t++) {
      const trick: TrickPlay[] = [];
      this.emit({ phase: "turn", trick: [], leader, turn: leader, legalIds: null, collecting: false });

      const ringLen = this.players === 2 ? 2 : 4;
      for (let k = 0; k < ringLen; k++) {
        await this.waitPaused(tok);
        const seat = this.seatAt(leader, k);
        let card: Card;
        // the very first card of the hand is led by the hakam and must be a trump (it declares حکم)
        const mustTrumpLead = t === 0 && k === 0 && seat === hakem && !!this.trump;
        if (this.isHuman(seat)) {
          const pool = mustTrumpLead
            ? this.hands[seat].filter((c) => c.suit === this.trump)
            : legalCards(this.hands[seat], trick);
          const legal = new Set(pool.map((c) => c.id));
          this.pendingSeat = seat;
          this.pendingLegal = legal;
          this.emit({ turn: seat, legalIds: seat === 0 ? legal : null });
          this.emitFx({ type: "turn", seat });
          card = await this.waitFor<Card>((r) => (this.playRes = r), tok);
        } else {
          this.emit({ turn: seat, legalIds: null });
          this.emitFx({ type: "turn", seat });
          await this.delay(460 + Math.random() * 340, tok);
          await this.waitPaused(tok);
          card = aiChoosePlay(seat, this.hands[seat], trick, this.trump, { lowWins: false, players: this.players });
        }
        this.hands[seat] = this.hands[seat].filter((c) => c.id !== card.id);
        trick.push({ seat, card });
        this.emit({
          trick: [...trick],
          turn: this.seatAfter(seat),
          legalIds: null,
        });
        this.syncCounts();
        this.emitFx({ type: "play", seat, card });
        if (k < ringLen - 1) await this.delay(250, tok);
      }

      const win = winningPlay(trick, this.trump, false);
      const winTeam = this.teamOfP(win.seat);
      const cut = win.card.suit === this.trump && trick[0].card.suit !== this.trump;
      tc[winTeam]++;
      seatTricks[win.seat]++;
      teamPts[winTeam] += 5 + trick.reduce((s, p) => s + shelemCardValue(p.card), 0);

      let gain = 0;
      if (winTeam === 0) {
        this.streak++;
        gain = 90 + 40 * Math.min(this.streak - 1, 4) + (cut ? 50 : 0);
        this.score += gain;
      } else {
        this.streak = 0;
      }

      this.emit({
        phase: "collect",
        collecting: true,
        trickCounts: [tc[0], tc[1]],
        seatTricks: [...seatTricks] as [number, number, number, number],
        hakamPts: talahPts + teamPts[hakamTeam],
        lastTrick: [...trick],
        lastTrickWinner: win.seat,
        legalIds: null,
        score: this.score,
        streak: this.streak,
      });
      this.emitFx({ type: "trickEnd", seat: win.seat, team: winTeam, cut, streak: this.streak, gain });
      await this.delay(1000, tok);
      leader = win.seat;
    }

    /* ————— scoring (per fa.wikipedia: collected vs pledged, slam = شلم) ————— */
    const oppTeam: 0 | 1 = hakamTeam === 0 ? 1 : 0;
    const hakamCollected = talahPts + teamPts[hakamTeam];
    /* v95: دونفره — فقط ۲۸ کارت روی میز است؛ ارزش کل میز از همان دست‌های واقعی جمع‌شده درمی‌آید (در چهارنفره دقیقاً برابر ۱۶۵ ثابت است) */
    const boardTotal = talahPts + teamPts[0] + teamPts[1];
    const slamAt = this.players === 2 ? SHELEM_SLAM_2P : 330;
    const isSlam = (pledge ?? 0) >= slamAt;
    const pledged = pledge ?? (this.players === 2 ? SHELEM_MIN_BID_2P : 100);
    const success = isSlam ? tc[hakamTeam] === 12 : hakamCollected >= pledged;

    const delta: [number, number] = [0, 0];
    if (success) {
      if (isSlam) {
        delta[hakamTeam] = slamAt;
      } else {
        delta[hakamTeam] = hakamCollected;
        delta[oppTeam] = boardTotal - hakamCollected;
      }
    } else {
      delta[hakamTeam] = -pledged;
      delta[oppTeam] = hakamCollected;
    }
    this.points[0] += delta[0];
    this.points[1] += delta[1];

    const winTeam: 0 | 1 = success ? hakamTeam : oppTeam;
    const kind: HandKind = isSlam
      ? success ? "shelemSlam" : "shelemSlamFail"
      : success ? "shelem" : "shelemFail";
    const gain = delta[0] > 0 ? Math.round(delta[0] * 2.5) : 0;
    this.score += gain;

    this.emit({
      points: [this.points[0], this.points[1]],
      handDelta: delta,
      handWinner: winTeam,
      handPts: Math.abs(delta[winTeam]),
      handKind: kind,
      handGain: gain,
      trickCounts: [tc[0], tc[1]],
      hakamPts: hakamCollected,
      score: this.score,
    });
    this.emitFx({ type: "handEnd", team: winTeam, pts: Math.abs(delta[winTeam]), kind, gain, delta });
    await this.delay(900, tok);
  }

  /* ————— match finish ————— */

  private async finishMatch(tok: number, winner: 0 | 1, handNum: number) {
    const stats = this.makeStats(handNum);
    const us = this.points[0];
    const them = this.points[1];
    let bonus = 0;
    if (winner === 0) {
      const perPt = this.mode === "hokm" ? 250 : 5;
      const marginBonus = perPt * Math.max(0, us - them);
      bonus = 2000 + marginBonus + Math.max(0, 900 - stats.secs);
    }
    this.score += bonus;
    const entry: ScoreEntry = {
      mode: this.mode,
      name: this.name,
      score: this.score,
      won: winner === 0,
      us,
      them,
      hands: handNum,
      secs: stats.secs,
      ts: Date.now(),
    };
    const { rank } = addScore(entry);
    this.emit({
      phase: "matchOver",
      matchWinner: winner,
      matchBonus: bonus,
      stats,
      lastRank: rank,
      legalIds: null,
      collecting: false,
      score: this.score,
    });
    this.emitFx({ type: "matchEnd", team: winner, bonus });
    await this.delay(50, tok);
  }

  private syncCounts() {
    this.emit({
      oppCounts: [this.hands[1].length, this.hands[2].length, this.hands[3].length],
      playerHand: [...this.hands[0]],
    });
  }
}

/** Rotate an fx event so a remote viewer (whose seat is rotated to 0) sees correct seats/teams. */
export function rotateFx(e: FxEvent, guestSeat: Seat, players: 2 | 4 = 4): FxEvent {
  const r = (4 - guestSeat) % 4;
  const rot = (x: Seat): Seat => ((x + r) % 4) as Seat;
  /* v95: دونفره — مهمان همیشه حریف میزبان است و تیم‌ها در نمای او برعکس می‌شوند */
  const swap = r % 2 === 1 || players === 2;
  const team = (t: 0 | 1): 0 | 1 => (swap ? (t === 0 ? 1 : 0) : t);
  switch (e.type) {
    case "play": return { ...e, seat: rot(e.seat) };
    case "turn": return { ...e, seat: rot(e.seat) };
    case "trump": return { ...e, seat: rot(e.seat) };
    case "bid": return { ...e, seat: rot(e.seat) };
    case "trickEnd": return { ...e, seat: rot(e.seat), team: team(e.team) };
    case "handEnd": return { ...e, team: team(e.team), delta: e.delta ? [e.delta[swap ? 1 : 0], e.delta[swap ? 0 : 1]] : undefined };
    case "matchEnd": return { ...e, team: team(e.team) };
    default: return e;
  }
}
