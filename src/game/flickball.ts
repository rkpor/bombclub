/* ————————————————— MiraClub · فوتبال انگشتی (VIP GaMe) —————————————————
   Turn-based flick football (Soccer-Stars style, like Plato football):
   two teams of six flag discs flick their pieces to shoot the ball into
   the opponent's goal. First to 5 goals wins the match.

   v17 tuning (بازگشت به مدل قبلی + فیکس سرعت + پاس):
   · softer launch + stronger grass friction → the ball and the discs
     stop quickly and every flick feels controllable (no rocket shots,
     no endless ricochets)
   · PASS mechanic: while your flicked disc's ball touches ANOTHER disc
     of your own team before an opponent touches it, the pass is
     "completed" and the SAME team keeps the turn (up to 2 extra turns
     per chain). Interception by the opponent cancels it.
   Pure physics + AI engine — rendering happens in FlickFootball.tsx.
—————————————————————————————————————————————————————————————— */

/* ————— pitch geometry (logical units, rendered canvas scales to fit) ————— */
export const PITCH_W = 340;
export const PITCH_H = 470;
export const GOAL_W = 132;          // mouth width, centered
export const GOAL_DEPTH = 20;
export const DISC_R = 15.5;
export const GK_R = 16.5;
export const BALL_R = 9.5;
export const GOALS_TO_WIN = 5;

/** drag distance (logical px) that maps to maximum launch speed */
export const MAX_DRAG = 120;
/** full-flick speed — tamed from 1220 so shots stay precise */
export const MAX_SPEED = 940;

const FRICTION = 3.05;              // exponential damping per second — quick clean settle
const STOP_SPEED = 7;               // below this a piece is considered stopped
const WALL_BOUNCE = 0.55;           // calmer rebounds, no pinball chaos
const PIECE_BOUNCE = 0.88;
const BALL_MASS = 0.5;
const DT_CAP = 1 / 30;
/** consecutive pass-turns allowed before the referee forces a flip */
const MAX_PASS_EXTRAS = 2;

export type FbTeam = 0 | 1; // 0 = شما (پایین) · 1 = حریف (بالا)
export type FbPhase = "kickoff" | "aim" | "moving" | "goalPause" | "over";

export interface FbPiece {
  id: string;
  team: FbTeam | 2; // 2 = ball
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  gk: boolean;
}

export interface FbSnapshot {
  phase: FbPhase;
  turn: FbTeam;
  score: [number, number];
  pieces: FbPiece[];
  ball: { x: number; y: number };
  /** team that scored the last goal (for the celebration banner) */
  lastGoal: FbTeam | null;
  paused: boolean;
  winner: FbTeam | null;
  secs: number;
  /** total flicks taken by both sides */
  flicks: number;
  /** the disc the player may drag (id) — hint for the UI */
  myTurn: boolean;
}

export type FbFx =
  | { type: "kickoff" }
  | { type: "kick"; power: number }
  | { type: "wall" }
  | { type: "clash"; power: number }
  | { type: "pass"; team: FbTeam }
  | { type: "passTurn"; team: FbTeam; extrasLeft: number }
  | { type: "goal"; team: FbTeam; us: number; them: number }
  | { type: "turn"; team: FbTeam }
  | { type: "matchEnd"; winner: FbTeam; us: number; them: number; secs: number; points: number; flicks: number };

interface Listener {
  (s: FbSnapshot): void;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const len = (x: number, y: number) => Math.sqrt(x * x + y * y);

const OPP_NAMES = ["itachi7799", "Score_King", "Golden_Boot", "Ali_Shoot", "VIP_Striker", "Mr_Goal"];

export class FlickballEngine {
  private pieces: FbPiece[] = [];
  private phase: FbPhase = "kickoff";
  private turn: FbTeam = 0;
  private score: [number, number] = [0, 0];
  private paused = false;
  private winner: FbTeam | null = null;
  private secs = 0;
  private flicks = 0;
  private lastGoal: FbTeam | null = null;
  private listeners = new Set<Listener>();
  private fxs = new Set<(e: FbFx) => void>();
  private t0 = 0;
  private goalAt = 0;
  private aiTimer: number | null = null;
  private name = "بازیکن";
  private oppName = OPP_NAMES[0];
  private epoch = 0;
  private lastWallFx = 0;
  private lastClashFx = 0;
  private started = false;
  /* ————— pass tracking (v17) ————— */
  private passBy: FbTeam | null = null;  // team of the FIRST piece that touched the ball this move
  private passToucher = "";              // id of that piece
  private passDone: FbTeam | null = null; // a different piece of the same team received the ball
  private passBlocked = false;            // an opponent touched the ball meanwhile (interception)
  private extras = 0;                     // extra turns already granted in this chain

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    fn(this.snapshot());
    return () => void this.listeners.delete(fn);
  }

  onFx(fn: (e: FbFx) => void): () => void {
    this.fxs.add(fn);
    return () => void this.fxs.delete(fn);
  }

  get opponentName(): string {
    return this.oppName;
  }

  private emitFx(e: FbFx) {
    this.fxs.forEach((f) => f(e));
  }

  snapshot(): FbSnapshot {
    const ball = this.pieces.find((p) => p.team === 2);
    return {
      phase: this.phase,
      turn: this.turn,
      score: [this.score[0], this.score[1]],
      pieces: this.pieces.map((p) => ({ ...p })),
      ball: ball ? { x: ball.x, y: ball.y } : { x: PITCH_W / 2, y: PITCH_H / 2 },
      lastGoal: this.lastGoal,
      paused: this.paused,
      winner: this.winner,
      secs: this.secs,
      flicks: this.flicks,
      myTurn: this.phase === "aim" && this.turn === 0,
    };
  }

  private sync() {
    const s = this.snapshot();
    this.listeners.forEach((l) => l(s));
  }

  /* ————— formation ————— */

  private buildPieces() {
    const mk = (team: FbTeam, gk: boolean, x: number, y: number, id: string): FbPiece => ({
      id, team, gk, x, y, vx: 0, vy: 0, r: gk ? GK_R : DISC_R,
    });
    const cy = PITCH_H / 2;
    this.pieces = [
      // شما (پایین) — حمله به دروازهٔ بالا
      mk(0, true, PITCH_W / 2, PITCH_H - 26, "me-gk"),
      mk(0, false, PITCH_W * 0.30, PITCH_H - 108, "me-d1"),
      mk(0, false, PITCH_W * 0.70, PITCH_H - 108, "me-d2"),
      mk(0, false, PITCH_W * 0.22, PITCH_H - 186, "me-f1"),
      mk(0, false, PITCH_W / 2, PITCH_H - 198, "me-f2"),
      mk(0, false, PITCH_W * 0.78, PITCH_H - 186, "me-f3"),
      // حریف (بالا) — حمله به دروازهٔ پایین
      mk(1, true, PITCH_W / 2, 26, "op-gk"),
      mk(1, false, PITCH_W * 0.30, 108, "op-d1"),
      mk(1, false, PITCH_W * 0.70, 108, "op-d2"),
      mk(1, false, PITCH_W * 0.22, 186, "op-f1"),
      mk(1, false, PITCH_W / 2, 198, "op-f2"),
      mk(1, false, PITCH_W * 0.78, 186, "op-f3"),
      // توپ
      { id: "ball", team: 2, gk: false, x: PITCH_W / 2, y: cy, vx: 0, vy: 0, r: BALL_R },
    ];
  }

  /** start (or restart) a fresh match */
  startMatch(name?: string) {
    if (name) this.name = name;
    this.epoch++;
    this.clearAi();
    this.buildPieces();
    this.score = [0, 0];
    this.flicks = 0;
    this.secs = 0;
    this.t0 = Date.now();
    this.winner = null;
    this.lastGoal = null;
    this.paused = false;
    this.started = true;
    this.resetPassChain();
    this.oppName = OPP_NAMES[Math.floor(Math.random() * OPP_NAMES.length)];
    this.turn = Math.random() < 0.5 ? 0 : 1;
    this.phase = "aim";
    this.sync();
    this.emitFx({ type: "kickoff" });
    if (this.turn === 1) this.queueAi();
  }

  restart() {
    this.startMatch(this.name);
  }

  /** leaving mid-match: stop everything without recording a result */
  abandon() {
    this.epoch++;
    this.clearAi();
    this.started = false;
    this.paused = false;
    this.phase = "kickoff";
    this.buildPieces();
    this.score = [0, 0];
    this.sync();
  }

  togglePause(): boolean {
    if (this.phase === "over") return this.paused;
    this.paused = !this.paused;
    this.sync();
    return this.paused;
  }

  /** QA hook: teleport the ball while waiting for a flick (used by automated tests) */
  qaPlaceBall(x: number, y: number) {
    const b = this.pieces.find((p) => p.team === 2);
    if (!b || this.phase !== "aim") return false;
    b.vx = 0;
    b.vy = 0;
    b.x = x;
    b.y = y;
    this.sync();
    return true;
  }

  private clearAi() {
    if (this.aiTimer !== null) {
      window.clearTimeout(this.aiTimer);
      this.aiTimer = null;
    }
  }

  private resetPassChain() {
    this.passBy = null;
    this.passToucher = "";
    this.passDone = null;
    this.passBlocked = false;
  }

  /** QA hook: does the last completed move earn a pass-turn? (used by automated tests) */
  get qaPassPending(): boolean {
    return this.passDone !== null && !this.passBlocked;
  }

  /* ————— player action ————— */

  /** the player flicks one of their discs: direction = launch velocity vector */
  flick(id: string, vx: number, vy: number): boolean {
    if (this.paused || this.phase !== "aim" || this.turn !== 0) return false;
    const p = this.pieces.find((q) => q.id === id && q.team === 0);
    if (!p) return false;
    const sp = len(vx, vy);
    if (sp < 40) return false;
    const cap = Math.min(sp, MAX_SPEED);
    p.vx = (vx / sp) * cap;
    p.vy = (vy / sp) * cap;
    this.phase = "moving";
    this.flicks++;
    this.resetPassChain();
    this.sync();
    this.emitFx({ type: "kick", power: cap / MAX_SPEED });
    return true;
  }

  /* ————— physics ————— */

  /** advance the simulation; called from the render loop with real dt (seconds) */
  tick(dtRaw: number) {
    if (!this.started || this.paused) return;
    if (this.phase === "over" || this.phase === "kickoff") return;
    const dt = Math.min(DT_CAP, dtRaw);
    this.secs = Math.round((Date.now() - this.t0) / 1000);

    if (this.phase === "goalPause") {
      if (Date.now() - this.goalAt > 1500) this.resetAfterGoal();
      return;
    }

    const sub = 4;
    const h = dt / sub;
    for (let s = 0; s < sub; s++) this.step(h);

    if (this.phase === "moving" && this.allStopped()) {
      this.switchTurn();
    }
  }

  private allStopped(): boolean {
    for (const p of this.pieces) {
      if (len(p.vx, p.vy) > STOP_SPEED) return false;
    }
    return true;
  }

  private step(h: number) {
    for (const p of this.pieces) {
      p.x += p.vx * h;
      p.y += p.vy * h;
      const damp = Math.exp(-FRICTION * h);
      p.vx *= damp;
      p.vy *= damp;
      if (len(p.vx, p.vy) < STOP_SPEED) { p.vx = 0; p.vy = 0; }
    }
    this.collide();
    this.walls();
    this.checkGoal();
  }

  private collide() {
    for (let i = 0; i < this.pieces.length; i++) {
      for (let j = i + 1; j < this.pieces.length; j++) {
        const a = this.pieces[i];
        const b = this.pieces[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = len(dx, dy);
        const min = a.r + b.r;
        if (d >= min || d === 0) continue;
        // separate
        const nx = dx / d;
        const ny = dy / d;
        const overlap = min - d;
        const ma = a.team === 2 ? BALL_MASS : 1;
        const mb = b.team === 2 ? BALL_MASS : 1;
        const tot = ma + mb;
        a.x -= nx * overlap * (mb / tot);
        a.y -= ny * overlap * (mb / tot);
        b.x += nx * overlap * (ma / tot);
        b.y += ny * overlap * (ma / tot);
        // impulse (elastic, restitution)
        const rvx = b.vx - a.vx;
        const rvy = b.vy - a.vy;
        const rel = rvx * nx + rvy * ny;
        if (rel > 0) continue;
        const e = PIECE_BOUNCE;
        const imp = (-(1 + e) * rel) / (1 / ma + 1 / mb);
        a.vx -= (imp / ma) * nx;
        a.vy -= (imp / ma) * ny;
        b.vx += (imp / mb) * nx;
        b.vy += (imp / mb) * ny;
        // pass bookkeeping: which piece just touched the ball?
        if (a.team === 2 || b.team === 2) {
          const toucher = a.team === 2 ? b : a;
          this.noteBallTouch(toucher);
        }
        const power = Math.abs(rel);
        if (power > 130 && Date.now() - this.lastClashFx > 70) {
          this.lastClashFx = Date.now();
          this.emitFx({ type: "clash", power: Math.min(1, power / 900) });
        }
      }
    }
  }

  private walls() {
    const now = Date.now();
    for (const p of this.pieces) {
      const isBall = p.team === 2;
      const mouthHalf = GOAL_W / 2;
      // side walls
      if (p.x - p.r < 0) { p.x = p.r; p.vx = Math.abs(p.vx) * WALL_BOUNCE; if (isBall) this.wallFx(now); }
      if (p.x + p.r > PITCH_W) { p.x = PITCH_W - p.r; p.vx = -Math.abs(p.vx) * WALL_BOUNCE; if (isBall) this.wallFx(now); }
      // end lines — the goal mouth only swallows the BALL (discs always bounce)
      const inMouth = Math.abs(p.x - PITCH_W / 2) < mouthHalf - 2;
      if (!isBall || !inMouth) {
        if (p.y - p.r < 0) { p.y = p.r; p.vy = Math.abs(p.vy) * WALL_BOUNCE; if (isBall) this.wallFx(now); }
        if (p.y + p.r > PITCH_H) { p.y = PITCH_H - p.r; p.vy = -Math.abs(p.vy) * WALL_BOUNCE; if (isBall) this.wallFx(now); }
      } else {
        // ball inside the mouth: while it is mid-flight let it cross the line
        // (checkGoal fires); during the goal celebration pin it inside the net
        if (this.phase === "goalPause") {
          p.y = clamp(p.y, GOAL_DEPTH - 4, PITCH_H - GOAL_DEPTH + 4);
          p.x = clamp(p.x, PITCH_W / 2 - mouthHalf + p.r, PITCH_W / 2 + mouthHalf - p.r);
        }
      }
    }
  }

  private wallFx(now: number) {
    if (now - this.lastWallFx > 90) {
      this.lastWallFx = now;
      this.emitFx({ type: "wall" });
    }
  }

  /** v17 pass bookkeeping — called on every disc→ball contact while moving */
  private noteBallTouch(p: FbPiece) {
    if (this.phase !== "moving") return;
    const team = p.team as FbTeam;
    if (this.passBy === null) {
      this.passBy = team;
      this.passToucher = p.id;
      return;
    }
    if (team !== this.passBy) {
      // an opponent got between the ball and the receiver — pass is dead
      this.passBlocked = true;
      return;
    }
    if (p.id !== this.passToucher && this.passDone === null) {
      this.passDone = team;
      this.emitFx({ type: "pass", team });
    }
  }

  private checkGoal() {
    if (this.phase !== "moving") return;
    const ball = this.pieces.find((p) => p.team === 2)!;
    const inMouth = Math.abs(ball.x - PITCH_W / 2) < GOAL_W / 2 - BALL_R * 0.4;
    if (!inMouth) return;
    if (ball.y < BALL_R * 0.6) this.goal(0);        // بالا = دروازهٔ حریف → گل شما
    else if (ball.y > PITCH_H - BALL_R * 0.6) this.goal(1);
  }

  private goal(team: FbTeam) {
    this.score[team]++;
    this.lastGoal = team;
    this.phase = "goalPause";
    this.goalAt = Date.now();
    const ball = this.pieces.find((p) => p.team === 2)!;
    const vy = ball.vy, vx = ball.vx;
    for (const p of this.pieces) { p.vx = 0; p.vy = 0; }
    this.resetPassChain();
    this.extras = 0;
    // roll the ball into the net a touch for the visual
    ball.vy = vy * 0.25;
    ball.vx = vx * 0.25;
    if (this.score[team] >= GOALS_TO_WIN) {
      this.finish(team);
    } else {
      this.sync();
      this.emitFx({ type: "goal", team, us: this.score[0], them: this.score[1] });
    }
  }

  private resetAfterGoal() {
    this.buildPieces();
    // the conceded team restarts with the ball
    this.turn = this.lastGoal === 0 ? 1 : 0;
    this.lastGoal = null;
    this.phase = "aim";
    this.sync();
    this.emitFx({ type: "turn", team: this.turn });
    if (this.turn === 1) this.queueAi();
  }

  private switchTurn() {
    for (const p of this.pieces) { p.vx = 0; p.vy = 0; }
    // ————— v17: completed pass keeps the turn (max 2 in a row) —————
    if (this.passDone !== null && this.passDone === this.turn && !this.passBlocked && this.extras < MAX_PASS_EXTRAS) {
      this.extras++;
      const team = this.passDone;
      this.resetPassChain();
      this.phase = "aim";
      this.sync();
      this.emitFx({ type: "passTurn", team, extrasLeft: MAX_PASS_EXTRAS - this.extras });
      if (this.turn === 1) this.queueAi();
      return;
    }
    this.extras = 0;
    this.resetPassChain();
    this.turn = this.turn === 0 ? 1 : 0;
    this.phase = "aim";
    this.sync();
    this.emitFx({ type: "turn", team: this.turn });
    if (this.turn === 1) this.queueAi();
  }

  private finish(winner: FbTeam) {
    this.phase = "over";
    this.winner = winner;
    this.clearAi();
    const secs = Math.max(1, this.secs);
    const us = this.score[0];
    const them = this.score[1];
    const won = winner === 0;
    const points = won
      ? 1500 + us * 180 + Math.max(0, 900 - secs * 2)
      : 90 + us * 60;
    this.sync();
    this.emitFx({ type: "matchEnd", winner, us, them, secs, points: Math.round(points), flicks: this.flicks });
  }

  /* ————— AI حریف ————— */

  private queueAi() {
    this.clearAi();
    this.aiTimer = window.setTimeout(() => {
      this.aiTimer = null;
      if (this.phase === "aim" && this.turn === 1 && !this.paused) this.aiMove();
    }, 680);
  }

  private aiMove() {
    if (this.phase !== "aim" || this.turn !== 1) return;
    const ball = this.pieces.find((p) => p.team === 2)!;
    // target = the player's goal (bottom)
    const gx = PITCH_W / 2;
    const gy = PITCH_H + 6;

    type Cand = { piece: FbPiece; vx: number; vy: number; quality: number };
    const cands: Cand[] = [];

    for (const p of this.pieces) {
      if (p.team !== 1) continue;
      const bx = ball.x - p.x;
      const by = ball.y - p.y;
      const d = len(bx, by);
      if (d < 2) continue;
      // direction the ball will roughly take (disc → ball line)
      const dirX = bx / d;
      const dirY = by / d;
      // where would the ball cross the bottom line?
      let quality = 0;
      if (dirY > 0.12) {
        const t = (gy - ball.y) / dirY;
        const xHit = ball.x + dirX * t;
        const miss = Math.abs(xHit - gx) / (GOAL_W / 2 + 10);
        quality = Math.max(0, 1 - miss) * 1.35 + dirY * 0.4;
        // prefer close-range setups
        quality += clamp(1 - d / 220, 0, 1) * 0.35;
      } else if (dirY < -0.2) {
        // shot towards own goal — defensive value only
        quality = -0.6;
      } else {
        quality = 0.12; // sideways nudge
      }
      if (p.gk) quality -= 0.75; // leaving the goal naked is risky

      // aim error grows with distance — keeps the AI beatable
      const err = (Math.random() - 0.5) * (Math.PI / 9) * clamp(d / 170, 0.35, 1.25);
      const cos = Math.cos(err);
      const sin = Math.sin(err);
      const ax = dirX * cos - dirY * sin;
      const ay = dirX * sin + dirY * cos;

      const power = clamp(d * 6.2 + 300 + Math.random() * 150, 420, MAX_SPEED);
      cands.push({ piece: p, vx: ax * power, vy: ay * power, quality });
    }

    if (!cands.length) {
      // safety: never deadlock the turn — tap the closest disc into the ball
      const mine = this.pieces.filter((p) => p.team === 1);
      const ball0 = this.pieces.find((p) => p.team === 2)!;
      if (!mine.length) return;
      const near = mine.reduce((a, b) => (Math.hypot(b.x - ball0.x, b.y - ball0.y) < Math.hypot(a.x - ball0.x, a.y - ball0.y) ? b : a));
      const dx = ball0.x - near.x;
      const dy = ball0.y - near.y;
      const d = Math.max(1, Math.hypot(dx, dy));
      near.vx = (dx / d) * 540;
      near.vy = (dy / d) * 540;
      this.phase = "moving";
      this.flicks++;
      this.resetPassChain();
      this.sync();
      this.emitFx({ type: "kick", power: 0.5 });
      return;
    }
    cands.sort((a, b) => b.quality - a.quality);
    // mostly the best shot, sometimes the runner-up for variety
    const pick = Math.random() < 0.78 ? cands[0] : cands[Math.min(1, cands.length - 1)];
    const p = pick.piece;
    p.vx = pick.vx;
    p.vy = pick.vy;
    this.phase = "moving";
    this.flicks++;
    this.resetPassChain();
    this.sync();
    this.emitFx({ type: "kick", power: len(pick.vx, pick.vy) / MAX_SPEED });
  }
}
