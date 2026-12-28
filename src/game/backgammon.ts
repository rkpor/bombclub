import { addScore } from "./highscores";

export type BgPhase = "menu" | "opening" | "rolling" | "playerTurn" | "aiTurn" | "gameOver" | "matchOver";
/** From/To location: 0..23 = board points (1..24), -1 = Bar, 24 = Bear Off */
export type BgLoc = number;

export interface BgMove {
  from: BgLoc; // -1 = bar, 0..23 = point
  to: BgLoc;   // 0..23 = point, 24 = bear off
  die: number;
  hit: boolean;
}

export interface BgBoard {
  points: number[];         // length 24; >0 = player (ivory), <0 = AI (burgundy)
  bar: [number, number];    // [player, ai]
  off: [number, number];    // [player, ai]
}

export interface BgSnapshot extends BgBoard {
  phase: BgPhase;
  turn: 0 | 1;              // 0 = player, 1 = AI
  dice: [number, number];
  diceLeft: number[];
  rolling: boolean;
  legalMoves: BgMove[];
  /** host only: moves currently open to the remote player (seat 1) */
  remoteLegal: BgMove[];
  canUndo: boolean;
  lastMove: BgMove | null;
  statusText: string;
  pips: [number, number];
  turnsCount: number;
  hits: [number, number];
  winner: 0 | 1 | null;
  isMars: boolean;
  score: number;
  matchBonus: number;
  lastRank: number;
  secs: number;
  paused: boolean;
  /** games needed to win the match (0 = single game) */
  matchTarget: number;
  gamesWon: [number, number];
}

export type BgFx =
  | { type: "roll"; by: 0 | 1; dice: [number, number]; isDouble: boolean }
  | { type: "opening"; dice: [number, number] } /* v65: تاس آغاز — سیستم یک تاس برای هر بازیکن می‌ریزد */
  | { type: "move"; by: 0 | 1; hit: boolean; bearOff: boolean }
  | { type: "noMoves"; by: 0 | 1 }
  | { type: "gameEnd"; winner: 0 | 1; isMars: boolean; gamesWon: [number, number] }
  | { type: "matchEnd"; winner: 0 | 1; isMars: boolean; bonus: number; gamesWon: [number, number] };

const ABORT = Symbol("abort");
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export function initialBoard(): BgBoard {
  const points = new Array<number>(24).fill(0);
  // Player (ivory, moves 23 -> 0, home 0..5)
  points[23] = 2;
  points[12] = 5;
  points[7] = 3;
  points[5] = 5;
  // AI (burgundy, moves 0 -> 23, home 18..23)
  points[0] = -2;
  points[11] = -5;
  points[16] = -3;
  points[18] = -5;
  return { points, bar: [0, 0], off: [0, 0] };
}

export function cloneBoard(b: BgBoard): BgBoard {
  return {
    points: [...b.points],
    bar: [b.bar[0], b.bar[1]],
    off: [b.off[0], b.off[1]],
  };
}

export function calcPips(b: BgBoard): [number, number] {
  let p0 = b.bar[0] * 25;
  let p1 = b.bar[1] * 25;
  for (let i = 0; i < 24; i++) {
    const v = b.points[i];
    if (v > 0) p0 += v * (i + 1);
    else if (v < 0) p1 += -v * (24 - i);
  }
  return [p0, p1];
}

export function canBearOff(b: BgBoard, player: 0 | 1): boolean {
  if (b.bar[player] > 0) return false;
  if (player === 0) {
    for (let i = 6; i < 24; i++) if (b.points[i] > 0) return false;
    return true;
  }
  for (let i = 0; i < 18; i++) if (b.points[i] < 0) return false;
  return true;
}

/** Generate all legal single-die moves for `player` using die `d`. */
export function singleDieMoves(b: BgBoard, player: 0 | 1, d: number): BgMove[] {
  const out: BgMove[] = [];

  if (b.bar[player] > 0) {
    const to = player === 0 ? 24 - d : d - 1;
    const dest = b.points[to];
    if (player === 0 ? dest >= -1 : dest <= 1) {
      out.push({ from: -1, to, die: d, hit: player === 0 ? dest === -1 : dest === 1 });
    }
    return out;
  }

  const bearAllowed = canBearOff(b, player);

  if (player === 0) {
    // Player moves high -> low (23..0)
    let highestHome = -1;
    if (bearAllowed) {
      for (let i = 5; i >= 0; i--) {
        if (b.points[i] > 0) {
          highestHome = i;
          break;
        }
      }
    }
    for (let i = 0; i < 24; i++) {
      if (b.points[i] <= 0) continue;
      const to = i - d;
      if (to >= 0) {
        const dest = b.points[to];
        if (dest >= -1) out.push({ from: i, to, die: d, hit: dest === -1 });
      } else if (bearAllowed) {
        if (to === -1 || i === highestHome) {
          out.push({ from: i, to: 24, die: d, hit: false });
        }
      }
    }
  } else {
    // AI moves low -> high (0..23)
    let lowestHome = 24;
    if (bearAllowed) {
      for (let i = 18; i < 24; i++) {
        if (b.points[i] < 0) {
          lowestHome = i;
          break;
        }
      }
    }
    for (let i = 0; i < 24; i++) {
      if (b.points[i] >= 0) continue;
      const to = i + d;
      if (to <= 23) {
        const dest = b.points[to];
        if (dest <= 1) out.push({ from: i, to, die: d, hit: dest === 1 });
      } else if (bearAllowed) {
        if (to === 24 || i === lowestHome) {
          out.push({ from: i, to: 24, die: d, hit: false });
        }
      }
    }
  }
  return out;
}

export function applyMove(b: BgBoard, player: 0 | 1, m: BgMove): BgBoard {
  const next = cloneBoard(b);
  const sign = player === 0 ? 1 : -1;

  if (m.from === -1) next.bar[player]--;
  else next.points[m.from] -= sign;

  if (m.to === 24) {
    next.off[player]++;
  } else {
    if (m.hit) {
      next.points[m.to] = sign;
      next.bar[player === 0 ? 1 : 0]++;
    } else {
      next.points[m.to] += sign;
    }
  }
  return next;
}

/**
 * Generates all tournament-legal maximal move sequences for remaining `dice`.
 * Deduplicates equivalent permutations to stay fast even on double rolls.
 */
export function maximalSequences(
  b: BgBoard,
  player: 0 | 1,
  dice: number[]
): BgMove[][] {
  if (dice.length === 0) return [[]];
  let bestLen = 0;
  const all: BgMove[][] = [];
  const visited = new Set<string>();

  const sig = (st: BgBoard, rem: number[]) =>
    `${st.points.join(",")}|${st.bar[0]},${st.bar[1]}|${st.off[0]},${st.off[1]}|${rem.join(",")}`;

  const dfs = (st: BgBoard, rem: number[], path: BgMove[]) => {
    if (rem.length === 0) {
      if (path.length > bestLen) {
        bestLen = path.length;
        all.length = 0;
        all.push([...path]);
      } else if (path.length === bestLen) {
        all.push([...path]);
      }
      return;
    }

    const triedDice = new Set<number>();
    let movedAny = false;

    for (let idx = 0; idx < rem.length; idx++) {
      const d = rem[idx];
      if (triedDice.has(d)) continue;
      triedDice.add(d);

      const moves = singleDieMoves(st, player, d);
      if (moves.length === 0) continue;
      movedAny = true;

      const nextRem = rem.slice(0, idx).concat(rem.slice(idx + 1));
      for (const m of moves) {
        const nextSt = applyMove(st, player, m);
        const key = sig(nextSt, nextRem);
        if (visited.has(key)) continue;
        visited.add(key);
        path.push(m);
        dfs(nextSt, nextRem, path);
        path.pop();
      }
    }

    if (!movedAny) {
      if (path.length > bestLen) {
        bestLen = path.length;
        all.length = 0;
        all.push([...path]);
      } else if (path.length === bestLen && path.length > 0) {
        all.push([...path]);
      }
    }
  };

  dfs(b, dice, []);
  if (bestLen === 0) return [];

  // Official Backgammon rule: if only 1 of 2 distinct dice can be played, must play the larger die
  if (bestLen === 1 && dice.length === 2 && dice[0] !== dice[1]) {
    const maxDie = Math.max(dice[0], dice[1]);
    const withMax = all.filter((seq) => seq[0].die === maxDie);
    if (withMax.length > 0) return withMax;
  }
  return all;
}

/** Legal first moves for the UI given current remaining dice. */
export function legalFirstMoves(b: BgBoard, player: 0 | 1, dice: number[]): BgMove[] {
  const seqs = maximalSequences(b, player, dice);
  const seen = new Set<string>();
  const out: BgMove[] = [];
  for (const seq of seqs) {
    if (!seq.length) continue;
    const m = seq[0];
    const k = `${m.from}->${m.to}:${m.die}`;
    if (!seen.has(k)) {
      seen.add(k);
      out.push(m);
    }
  }
  return out;
}

/** Position evaluator for AI (player = 1). Higher = better for AI. */
function evaluateForAi(b: BgBoard): number {
  if (b.off[1] === 15) return 100000;
  const [p0, p1] = calcPips(b);
  let score = (p0 - p1) * 1.4; // Race advantage

  // Borne-off checkers & opponent on bar
  score += b.off[1] * 18;
  score += b.bar[0] * 28;
  score -= b.bar[1] * 34;

  // Check if contact still exists (any player checker ahead of any AI checker)
  let furthestPlayer = -1;
  let backmostAi = 24;
  for (let i = 0; i < 24; i++) {
    if (b.points[i] > 0 && i > furthestPlayer) furthestPlayer = i;
    if (b.points[i] < 0 && i < backmostAi) backmostAi = i;
  }
  if (b.bar[0] > 0) furthestPlayer = 24;
  const hasContact = backmostAi <= furthestPlayer;

  let prime = 0;
  let maxPrime = 0;

  for (let i = 0; i < 24; i++) {
    const v = b.points[i];
    if (v <= -2) {
      // Made point for AI
      prime++;
      if (prime > maxPrime) maxPrime = prime;
      const inHome = i >= 18;
      const keyAnchor = i >= 16 && i <= 21;
      score += inHome ? 11 : keyAnchor ? 9 : 5;
      // Avoid over-stacking (>4 checkers on one point)
      if (-v > 4) score -= (-v - 4) * 2.5;
    } else {
      prime = 0;
    }

    if (v === -1 && hasContact) {
      // Exposed blot — danger scales with proximity to opponent & distance lost if hit
      const risk = i > 17 ? 16 : i > 11 ? 13 : 8;
      score -= risk;
    }
  }
  score += maxPrime * 6;
  return score;
}

export function aiChooseSequence(b: BgBoard, dice: number[]): BgMove[] {
  const seqs = maximalSequences(b, 1, dice);
  if (seqs.length === 0) return [];
  let best = seqs[0];
  let bestScore = -Infinity;

  for (const seq of seqs) {
    let st = b;
    for (const m of seq) st = applyMove(st, 1, m);
    const sc = evaluateForAi(st) + (Math.random() - 0.5) * 0.6;
    if (sc > bestScore) {
      bestScore = sc;
      best = seq;
    }
  }
  return best;
}

const rollOne = () => 1 + Math.floor(Math.random() * 6);

const initialSnapshot = (): BgSnapshot => {
  const b = initialBoard();
  return {
    ...b,
    phase: "menu",
    turn: 0,
    dice: [3, 5],
    diceLeft: [],
    rolling: false,
    legalMoves: [],
    remoteLegal: [],
    canUndo: false,
    lastMove: null,
    statusText: "",
    pips: calcPips(b),
    turnsCount: 0,
    hits: [0, 0],
    winner: null,
    isMars: false,
    score: 0,
    matchBonus: 0,
    lastRank: -1,
    secs: 0,
    paused: false,
    matchTarget: 0,
    gamesWon: [0, 0],
  };
};

export class BackgammonEngine {
  private epoch = 0;
  private snap: BgSnapshot = initialSnapshot();
  private board: BgBoard = initialBoard();
  private turnBackup: { board: BgBoard; diceLeft: number[]; hits: [number, number] } | null = null;
  private listeners = new Set<(s: BgSnapshot) => void>();
  private fx: ((e: BgFx) => void) | null = null;
  private name = "بازیکن";
  private t0 = 0;
  private matchHands = 0;
  /** online play: seat 1 is a remote human; the host validates each incoming move */
  private remote = false;
  private remoteRem: number[] = [];
  private remoteMoveRes: ((m: BgMove) => void) | null = null;
  private matchTarget = 0;
  private gamesWon: [number, number] = [0, 0];
  private pausedMs = 0;
  private pauseAt: number | null = null;

  subscribe(fn: (s: BgSnapshot) => void): () => void {
    this.listeners.add(fn);
    fn(this.snap);
    return () => void this.listeners.delete(fn);
  }

  onFx(fn: (e: BgFx) => void): () => void {
    this.fx = fn;
    return () => {
      if (this.fx === fn) this.fx = null;
    };
  }

  getSnapshot = (): BgSnapshot => this.snap;

  private emit(patch: Partial<BgSnapshot> = {}) {
    this.snap = { ...this.snap, ...patch };
    this.listeners.forEach((l) => l(this.snap));
  }

  private elapsedSecs(): number {
    const extra = this.pauseAt !== null ? Date.now() - this.pauseAt : 0;
    return Math.max(0, Math.round((Date.now() - this.t0 - this.pausedMs - extra) / 1000));
  }

  private async delay(ms: number, tok: number) {
    let rem = ms;
    while (rem > 0) {
      if (tok !== this.epoch) throw ABORT;
      const step = Math.min(rem, 50);
      await sleep(step);
      if (!this.snap.paused) rem -= step;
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

  startMatch(name?: string, matchHands?: number | null) {
    if (name) this.name = name;
    const tok = ++this.epoch;
    this.matchHands = matchHands && matchHands > 0 ? Math.round(matchHands) : 0;
    this.matchTarget = this.matchHands ? Math.floor(this.matchHands / 2) + 1 : 0;
    this.gamesWon = [0, 0];
    this.board = initialBoard();
    this.turnBackup = null;
    this.t0 = Date.now();
    this.pausedMs = 0;
    this.pauseAt = null;
    this.emit({
      ...initialSnapshot(),
      phase: "opening",
      turn: 0,
      matchTarget: this.matchTarget,
      gamesWon: [0, 0],
      statusText: this.matchTarget ? `مسابقهٔ ${this.matchHands} دسته — سیستم تاس آغاز را می‌ریزد…` : "شروع بازی — سیستم تاس آغاز را می‌ریزد…",
    });
    // v65: تاس آغاز را خودِ بازی (سیستم) می‌ریزد — تاس بالاتر شروع می‌کند؛ پس از شروع، هر نوبت تاس را کاربر می‌ریزد
    this.systemOpeningRoll(tok).catch((e) => {
      if (e !== ABORT) console.error(e);
    });
  }

  restart() {
    this.startMatch(undefined, this.matchHands || null);
  }

  /** Between games of a 3/5-hand match: start the next game, keep the tally. */
  continueMatch() {
    if (this.snap.phase !== "gameOver") return;
    const tok = ++this.epoch;
    this.board = initialBoard();
    this.turnBackup = null;
    this.pausedMs = 0;
    this.pauseAt = null;
    const played = this.gamesWon[0] + this.gamesWon[1] + 1;
    this.emit({
      ...initialSnapshot(),
      phase: "opening",
      turn: 0,
      score: this.snap.score,
      matchTarget: this.matchTarget,
      gamesWon: [this.gamesWon[0], this.gamesWon[1]],
      statusText: `دست ${played} از ${this.matchHands} — سیستم تاس آغاز را می‌ریزد…`,
    });
    this.systemOpeningRoll(tok).catch((e) => {
      if (e !== ABORT) console.error(e);
    });
  }

  /** ————— v65: پرتاب آغازِ سیستم — «بازی هنوز شروع نشده، خود بازی تاس می‌اندازد» —————
      سیستم یک تاس برای هر بازیکن می‌ریزد؛ تاس بالاتر شروع می‌کند و با همان دو تاس
      (تاس خودش + تاس حریف) بازی را باز می‌کند. برابر → سیستم دوباره می‌ریزد.
      بعد از شروع، تاس هر نوبت را خود بازیکن با دکمهٔ «تاس بریز» می‌ریزد. */
  private async systemOpeningRoll(tok: number) {
    await this.waitPaused(tok);
    this.emit({ phase: "opening", turn: 0, rolling: true, legalMoves: [], canUndo: false, statusText: "سیستم تاس‌های آغاز را می‌ریزد…" });
    let d0 = rollOne();
    let d1 = rollOne();
    for (let guard = 0; guard < 8; guard++) {
      this.fx?.({ type: "opening", dice: [d0, d1] });
      await this.delay(780, tok);
      if (d0 !== d1) break;
      this.emit({ phase: "opening", statusText: "تاس‌ها برابر شدند — سیستم دوباره می‌ریزد…" });
      d0 = rollOne();
      d1 = rollOne();
    }
    const youStart = d0 > d1;
    const dice: [number, number] = youStart ? [d0, d1] : [d1, d0];
    const opp = this.remote ? "دوست شما" : "حریف";
    if (youStart) {
      const legal = legalFirstMoves(this.board, 0, dice);
      this.turnBackup = {
        board: cloneBoard(this.board),
        diceLeft: [...dice],
        hits: [this.snap.hits[0], this.snap.hits[1]],
      };
      if (legal.length === 0) {
        this.emit({
          phase: "playerTurn",
          turn: 0,
          rolling: false,
          dice,
          diceLeft: dice,
          legalMoves: [],
          canUndo: false,
          statusText: `سیستم تعیین کرد شما شروع کنید (${d0} و ${d1}) — حرکتی ممکن نیست، نوبت ${opp}`,
        });
        this.fx?.({ type: "noMoves", by: 0 });
        await this.delay(1050, tok);
        await this.runAiTurn(tok);
        return;
      }
      this.emit({
        phase: "playerTurn",
        turn: 0,
        rolling: false,
        dice,
        diceLeft: dice,
        legalMoves: legal,
        canUndo: false,
        turnsCount: this.snap.turnsCount + 1,
        statusText: `سیستم تعیین کرد شما با ${d0} و ${d1} شروع کنید — یک مهره انتخاب و حرکت دهید`,
      });
    } else {
      this.emit({
        phase: "aiTurn",
        turn: 1,
        rolling: false,
        dice,
        legalMoves: [],
        remoteLegal: [],
        canUndo: false,
        statusText: `سیستم تعیین کرد ${opp} با ${d0} و ${d1} شروع کند…`,
      });
      await this.delay(500, tok);
      await this.runAiTurn(tok, dice);
    }
  }

  toMenu() {
    ++this.epoch;
    this.pauseAt = null;
    this.turnBackup = null;
    this.emit({ ...initialSnapshot(), phase: "menu" });
  }

  pauseToggle(): boolean {
    if (this.snap.phase === "menu" || this.snap.phase === "matchOver") return this.snap.paused;
    const next = !this.snap.paused;
    if (next) this.pauseAt = Date.now();
    else if (this.pauseAt !== null) {
      this.pausedMs += Date.now() - this.pauseAt;
      this.pauseAt = null;
    }
    this.emit({ paused: next });
    return next;
  }

  /** Player triggers dice roll (or auto-rolled on turn start). */
  triggerPlayerRoll() {
    if (this.snap.phase !== "rolling" || this.snap.turn !== 0 || this.snap.rolling || this.snap.paused) return;
    this.rollForPlayer(this.epoch).catch((e) => {
      if (e !== ABORT) console.error(e);
    });
  }

  private async rollForPlayer(tok: number) {
    await this.waitPaused(tok);
    this.emit({ phase: "rolling", turn: 0, rolling: true, legalMoves: [], canUndo: false, statusText: "در حال ریختن تاس…" });
    const d1 = rollOne();
    const d2 = rollOne();
    const isDouble = d1 === d2;
    this.fx?.({ type: "roll", by: 0, dice: [d1, d2], isDouble });
    await this.delay(520, tok);

    const diceLeft = isDouble ? [d1, d1, d1, d1] : [d1, d2];
    const legal = legalFirstMoves(this.board, 0, diceLeft);
    this.turnBackup = {
      board: cloneBoard(this.board),
      diceLeft: [...diceLeft],
      hits: [this.snap.hits[0], this.snap.hits[1]],
    };

    if (legal.length === 0) {
      this.emit({
        phase: "playerTurn",
        rolling: false,
        dice: [d1, d2],
        diceLeft,
        legalMoves: [],
        canUndo: false,
        statusText: "حرکتی ممکن نیست — نوبت حریف!",
      });
      this.fx?.({ type: "noMoves", by: 0 });
      await this.delay(1050, tok);
      await this.runAiTurn(tok);
      return;
    }

    this.emit({
      phase: "playerTurn",
      rolling: false,
      dice: [d1, d2],
      diceLeft,
      legalMoves: legal,
      canUndo: false,
      turnsCount: this.snap.turnsCount + 1,
      statusText: isDouble
        ? `جفت ${d1}! چهار حرکت دارید`
        : this.board.bar[0] > 0
          ? "ابتدا مهرهٔ خود را از بار وارد کنید"
          : "یک مهره انتخاب و حرکت دهید",
    });
  }

  /** Execute one chosen legal move for the player. */
  makePlayerMove(from: BgLoc, to: BgLoc) {
    const s = this.snap;
    if (s.phase !== "playerTurn" || s.turn !== 0 || s.paused) return;
    const move = s.legalMoves.find((m) => m.from === from && m.to === to);
    if (!move) return;

    this.board = applyMove(this.board, 0, move);
    const hits: [number, number] = [s.hits[0] + (move.hit ? 1 : 0), s.hits[1]];
    const idx = s.diceLeft.indexOf(move.die);
    const rem = idx >= 0 ? s.diceLeft.slice(0, idx).concat(s.diceLeft.slice(idx + 1)) : [];

    let gain = move.hit ? 150 : move.to === 24 ? 100 : 35;
    const score = s.score + gain;
    this.fx?.({ type: "move", by: 0, hit: move.hit, bearOff: move.to === 24 });

    // Check immediate player victory!
    if (this.board.off[0] === 15) {
      this.finishMatch(0, score, hits);
      return;
    }

    const nextLegal = rem.length > 0 ? legalFirstMoves(this.board, 0, rem) : [];
    const tok = this.epoch;

    if (nextLegal.length === 0) {
      this.turnBackup = null;
      this.emit({
        ...cloneBoard(this.board),
        diceLeft: [],
        legalMoves: [],
        canUndo: false,
        lastMove: move,
        pips: calcPips(this.board),
        hits,
        score,
        statusText: rem.length > 0 ? "حرکت دیگری ممکن نیست — نوبت حریف" : "نوبت حریف…",
      });
      this.runAiTurn(tok).catch((e) => {
        if (e !== ABORT) console.error(e);
      });
    } else {
      this.emit({
        ...cloneBoard(this.board),
        diceLeft: rem,
        legalMoves: nextLegal,
        canUndo: this.turnBackup !== null,
        lastMove: move,
        pips: calcPips(this.board),
        hits,
        score,
        statusText: `${rem.length} حرکت باقی مانده`,
      });
    }
  }

  undoTurn() {
    if (this.snap.phase !== "playerTurn" || !this.turnBackup || this.snap.paused) return;
    this.board = cloneBoard(this.turnBackup.board);
    const diceLeft = [...this.turnBackup.diceLeft];
    const legal = legalFirstMoves(this.board, 0, diceLeft);
    this.emit({
      ...cloneBoard(this.board),
      diceLeft,
      legalMoves: legal,
      canUndo: false,
      lastMove: null,
      pips: calcPips(this.board),
      hits: [this.turnBackup.hits[0], this.turnBackup.hits[1]],
      statusText: "حرکت برگردانده شد — دوباره انتخاب کنید",
    });
  }

  /** Online play: seat 1 is played by a remote human. */
  enableRemote() {
    this.remote = true;
  }

  /** All single-checker moves seat 1 may play right now with the remaining dice. */
  private legalFor(player: 0 | 1, rem: number[]): BgMove[] {
    const dice = [...new Set(rem)].sort((x, y) => x - y);
    const out: BgMove[] = [];
    for (const d of dice) out.push(...singleDieMoves(this.board, player, d));
    return out;
  }

  private waitForMove(tok: number): Promise<BgMove> {
    return new Promise<BgMove>((resolve, reject) => {
      if (tok !== this.epoch) { reject(ABORT); return; }
      this.remoteMoveRes = (m) => {
        this.remoteMoveRes = null;
        if (tok !== this.epoch) reject(ABORT);
        else resolve(m);
      };
    });
  }

  /** The remote player dropped: the AI takes seat 1 over from here on. */
  removeRemote() {
    if (!this.remote) return;
    this.remote = false;
    if (this.remoteMoveRes) {
      const res = this.remoteMoveRes;
      this.remoteMoveRes = null;
      const seq = aiChooseSequence(this.board, this.remoteRem);
      if (seq[0]) res(seq[0]);
    }
  }

  /** A move from the remote player. Only moves that are legal right now are accepted. */
  remoteMove(from: BgLoc, to: BgLoc): "ok" | "illegal" | "ignored" {
    if (!this.remote || !this.remoteMoveRes || this.snap.paused) return "ignored";
    const m = this.legalFor(1, this.remoteRem).find((x) => x.from === from && x.to === to);
    if (!m) return "illegal";
    const res = this.remoteMoveRes;
    this.remoteMoveRes = null;
    res(m);
    return "ok";
  }

  /** The board as the remote player should see it: they are the ivory side moving home to the bottom-right. */
  snapshotForGuest(): BgSnapshot | null {
    if (!this.remote) return null;
    const s = this.snap;
    const ml = (x: BgLoc): BgLoc => (x >= 0 && x <= 23 ? 23 - x : x);
    const base: BgSnapshot = {
      ...s,
      points: s.points.map((_, i) => -s.points[23 - i]),
      bar: [s.bar[1], s.bar[0]],
      off: [s.off[1], s.off[0]],
      pips: [s.pips[1], s.pips[0]],
      hits: [s.hits[1], s.hits[0]],
      gamesWon: [s.gamesWon[1], s.gamesWon[0]],
      winner: s.winner === null ? null : s.winner === 0 ? 1 : 0,
      lastMove: s.lastMove ? { ...s.lastMove, from: ml(s.lastMove.from), to: ml(s.lastMove.to) } : null,
      remoteLegal: [],
      legalMoves: [],
      canUndo: false,
      score: 0,
      matchBonus: 0,
      lastRank: -1,
      paused: false,
      turn: 0,
    };
    if (s.phase === "aiTurn") {
      if (s.rolling) return { ...base, phase: "aiTurn", turn: 1, rolling: true, statusText: "در حال ریختن تاس…" };
      const moves = s.remoteLegal.map((m) => ({ ...m, from: ml(m.from), to: ml(m.to) }));
      if (moves.length) {
        return { ...base, phase: "playerTurn", turn: 0, rolling: false, legalMoves: moves, statusText: "نوبت شماست — مهره را حرکت دهید" };
      }
      return { ...base, phase: "aiTurn", turn: 1, rolling: false, statusText: "" };
    }
    if (s.phase === "opening") {
      /* v65: پرتاب آغاز سیستم — از دید میزبان دور می‌شود */
      return { ...base, phase: "aiTurn", turn: 1, rolling: true, statusText: "سیستم تاس‌های آغاز را می‌ریزد…" };
    }
    if (s.phase === "rolling" || s.phase === "playerTurn") {
      return { ...base, phase: "aiTurn", turn: 1, rolling: false, legalMoves: [], statusText: "نوبت حریف…" };
    }
    return base;
  }

  private async runAiTurn(tok: number, forcedDice?: [number, number]) {
    await this.delay(450, tok);
    await this.waitPaused(tok);

    this.emit({
      phase: "aiTurn",
      turn: 1,
      rolling: true,
      legalMoves: [],
      remoteLegal: [],
      canUndo: false,
      statusText: "حریف در حال ریختن تاس…",
    });

    const d1 = forcedDice ? forcedDice[0] : rollOne();
    const d2 = forcedDice ? forcedDice[1] : rollOne();
    const isDouble = d1 === d2;
    this.fx?.({ type: "roll", by: 1, dice: [d1, d2], isDouble });
    await this.delay(560, tok);

    const diceLeft = isDouble ? [d1, d1, d1, d1] : [d1, d2];
    let rem = [...diceLeft];
    let hits: [number, number] = [this.snap.hits[0], this.snap.hits[1]];
    const opp = this.remote ? "دوست شما" : "حریف";

    const playMove = (m: BgMove) => {
      this.board = applyMove(this.board, 1, m);
      if (m.hit) hits = [hits[0], hits[1] + 1];
      const idx = rem.indexOf(m.die);
      if (idx >= 0) rem = rem.slice(0, idx).concat(rem.slice(idx + 1));
      this.fx?.({ type: "move", by: 1, hit: m.hit, bearOff: m.to === 24 });
      this.emit({
        ...cloneBoard(this.board),
        diceLeft: rem,
        lastMove: m,
        pips: calcPips(this.board),
        hits,
        remoteLegal: [],
      });
      return this.board.off[1] === 15;
    };

    if (this.remote) {
      // remote human: one validated move at a time
      for (;;) {
        if (!this.remote) {
          // the remote player dropped mid-turn → the AI finishes this turn
          const seq = aiChooseSequence(this.board, rem);
          for (const m of seq) {
            const won = playMove(m);
            if (won) { await this.delay(400, tok); this.finishMatch(1, this.snap.score, hits); return; }
            await this.delay(300, tok);
          }
          break;
        }
        const legal = this.legalFor(1, rem);
        this.remoteRem = [...rem];
        const noMoves = legal.length === 0 && rem.length === diceLeft.length;
        this.emit({
          rolling: false,
          dice: [d1, d2],
          diceLeft: [...rem],
          remoteLegal: legal,
          statusText: noMoves ? `${opp} حرکتی ندارد!` : isDouble ? `${opp} جفت ${d1} آورد!` : `${opp} در حال حرکت…`,
        });
        if (legal.length === 0) {
          if (noMoves) {
            this.fx?.({ type: "noMoves", by: 1 });
            await this.delay(950, tok);
          }
          break;
        }
        const m = await this.waitForMove(tok);
        const won = playMove(m);
        if (won) {
          await this.delay(400, tok);
          this.finishMatch(1, this.snap.score, hits);
          return;
        }
        await this.delay(120, tok);
      }
    } else {
      const seq = aiChooseSequence(this.board, diceLeft);
      this.emit({
        rolling: false,
        dice: [d1, d2],
        diceLeft: [...diceLeft],
        statusText: seq.length === 0 ? "حریف حرکتی ندارد!" : isDouble ? `حریف جفت ${d1} آورد!` : "حریف در حال حرکت…",
      });
      if (seq.length === 0) {
        this.fx?.({ type: "noMoves", by: 1 });
        await this.delay(950, tok);
      } else {
        for (const m of seq) {
          await this.delay(480, tok);
          await this.waitPaused(tok);
          const won = playMove(m);
          if (won) {
            await this.delay(400, tok);
            this.finishMatch(1, this.snap.score, hits);
            return;
          }
        }
      }
      await this.delay(350, tok);
    }

    // Back to the local player's turn
    this.emit({
      phase: "rolling",
      turn: 0,
      rolling: false,
      diceLeft: [],
      legalMoves: [],
      remoteLegal: [],
      statusText: "نوبت شماست! روی تاس بزنید",
    });
  }

  private finishMatch(winner: 0 | 1, curScore: number, hits: [number, number]) {
    const secs = this.elapsedSecs();
    const loser: 0 | 1 = winner === 0 ? 1 : 0;
    const isMars = this.board.off[loser] === 0;
    const won: [number, number] = [this.gamesWon[0], this.gamesWon[1]];
    won[winner]++;

    // Match not decided yet → show this game's result, then play the next game
    if (this.matchTarget > 0 && won[winner] < this.matchTarget) {
      this.gamesWon = won;
      const gain = winner === 0 ? 1500 : 0;
      this.emit({
        ...cloneBoard(this.board),
        phase: "gameOver",
        winner,
        isMars,
        hits,
        pips: calcPips(this.board),
        score: curScore + gain,
        secs,
        gamesWon: won,
        matchTarget: this.matchTarget,
        legalMoves: [],
        diceLeft: [],
        canUndo: false,
      });
      this.fx?.({ type: "gameEnd", winner, isMars, gamesWon: won });
      return;
    }

    this.gamesWon = won;
    let bonus = 0;
    if (winner === 0) {
      bonus = (isMars ? 4000 : 2200) + Math.max(0, 700 - secs);
    }
    const finalScore = curScore + bonus;
    const usPts = this.matchTarget ? won[0] : winner === 0 ? (isMars ? 2 : 1) : 0;
    const themPts = this.matchTarget ? won[1] : winner === 1 ? (isMars ? 2 : 1) : 0;

    const { rank } = addScore({
      mode: "backgammon",
      name: this.name,
      score: finalScore,
      won: winner === 0,
      us: usPts,
      them: themPts,
      hands: Math.max(1, this.snap.turnsCount),
      secs,
      ts: Date.now(),
    });

    this.emit({
      ...cloneBoard(this.board),
      phase: "matchOver",
      winner,
      isMars,
      hits,
      pips: calcPips(this.board),
      score: finalScore,
      matchBonus: bonus,
      lastRank: rank,
      secs,
      gamesWon: won,
      matchTarget: this.matchTarget,
      legalMoves: [],
      diceLeft: [],
      canUndo: false,
    });
    this.fx?.({ type: "matchEnd", winner, isMars, bonus, gamesWon: won });
  }
}

/** Mirror a board location for the remote player's point of view (bar -1 and bear-off 24 stay). */
export const mirrorBgLoc = (x: BgLoc): BgLoc => (x >= 0 && x <= 23 ? 23 - x : x);
