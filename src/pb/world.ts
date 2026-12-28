/**
 * v79 — پینت‌بال بمب کلاب — دنیای مسابقهٔ محلی (world)
 * ─────────────────────────────────────────────
 * نسخهٔ محلی World از بازی اصلی: بدون شبکه و بدون رول‌بک — دستور بازیکن هر تیک
 * مستقیم اعمال می‌شود و ربات‌ها با همان مسیر رقابت می‌کنند. گرید رنگ‌پاشی زمین،
 * گلوله‌ها، نارنجک‌ها، پیکاپ‌ها و تولد دوباره — همه با همان قواعد اصلی.
 * رویدادهای دیداری (برخورد، حذف، انفجار) برای لایهٔ جلوه‌ها در fx[] می‌روند.
 */
import {
  BUFF_NONE,
  BULLET_R,
  CELL,
  DT,
  MARKER_LIST,
  MAX_HP,
  MODES,
  NADE_FLIGHT,
  NADE_RADIUS,
  NADE_THROW,
  PICKUP_EVERY,
  PICKUP_FIRST,
  PLAYER_R,
  PROTECT_TICKS,
  REGEN_DELAY,
  REGEN_EVERY,
  RESPAWN_TICKS,
  TICK_HZ,
  clamp,
  markerIndex,
  type MarkerId,
  type ModeId,
  type Rng,
  type Team,
} from "./core";
import { eachCell } from "./core";
import type { GameMap, Pt } from "./core";
import { Nav } from "./core";
import { blockedAt, rayMap, segCircle } from "./core";
import type { BotBrain } from "./bots";
import { type Cmd, newSim, rearm, stepSim, type Sim, type SimOut } from "./core";

const GRENADE = 3;

export interface RoundStats {
  kills: number;
  deaths: number;
  hits: number;
  shots: number;
  cells: number;
  streak: number;
  best: number;
}

export interface WorldPlayer {
  id: number;
  name: string;
  team: Team;
  marker: MarkerId;
  bot: BotBrain | null;
  sim: Sim;
  alive: boolean;
  hp: number;
  shield: number;
  respawnAt: number;
  safeUntil: number;
  hurtAt: number;
  stats: RoundStats;
}

interface Bullet {
  id: number;
  owner: number;
  team: Team;
  mk: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
  left: number;
  gone: number;
  drip: number;
  seed: number;
}

interface Nade {
  id: number;
  owner: number;
  team: Team;
  x: number;
  y: number;
  at: number;
}

export interface Pickup extends Pt {
  /** ۰ یعنی خالی، وگرنه شمارهٔ باف */
  kind: number;
  at: number;
}

export type GamePhase = "ready" | "live" | "over";

/** رویداد دیداری برای لایهٔ جلوه‌ها */
export type FxEvent =
  | ["splat", number, number, number, Team, number]
  | ["impact", number, number, 0 | 1 | 2]
  | ["kill", number, number, Team]
  | ["burst", number, number, Team]
  | ["pickup", number, number];

export class World {
  readonly map: GameMap;
  readonly mode: ModeId;
  readonly nav: Nav;
  readonly rng: Rng;
  readonly cols: number;
  readonly rows: number;
  readonly grid: Uint8Array;
  readonly paintable: Uint8Array;
  readonly paintTotal: number;

  tick = 0;
  phase: GamePhase = "ready";
  phaseEnds = 0;
  winner: Team | -1 = -1;
  players = new Map<number, WorldPlayer>();
  pickups: Pickup[];
  cells: [number, number] = [0, 0];
  kills: [number, number] = [0, 0];
  /** جلوه‌های ناخورده برای رندرر — هر فریم تخلیه می‌شود */
  fx: FxEvent[] = [];
  /** پیام‌های فوری برای HUD */
  feed: { id: number; text: string; team: Team | -1; at: number }[] = [];
  private feedSeq = 1;

  private bullets: Bullet[] = [];
  private nades: Nade[] = [];
  private nextPlayer = 1;
  private nextThing = 1;
  private readonly endless: boolean;

  constructor(opts: { map: GameMap; mode: ModeId; seed: number; endless?: boolean }) {
    this.map = opts.map;
    this.mode = opts.mode;
    this.endless = opts.endless ?? false;
    this.nav = new Nav(opts.map);
    this.rng = ((): Rng => {
      let a = opts.seed >>> 0;
      return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    })();
    this.cols = Math.round(this.map.w / CELL);
    this.rows = Math.round(this.map.h / CELL);
    this.grid = new Uint8Array(this.cols * this.rows);
    this.paintable = new Uint8Array(this.cols * this.rows);
    let total = 0;
    for (let i = 0; i < this.paintable.length; i++) {
      const x = ((i % this.cols) + 0.5) * CELL;
      const y = (((i / this.cols) | 0) + 0.5) * CELL;
      if (!blockedAt(x, y, 0, this.map)) {
        this.paintable[i] = 1;
        total++;
      }
    }
    this.paintTotal = total;
    this.pickups = this.map.pickups.map((p, i) => ({
      x: p.x,
      y: p.y,
      kind: 0,
      at: PICKUP_FIRST + i * 20,
    }));
  }

  addPlayer(o: { name: string; team: Team; marker: MarkerId; bot?: BotBrain | null }): WorldPlayer {
    const p: WorldPlayer = {
      id: this.nextPlayer++,
      name: o.name,
      team: o.team,
      marker: o.marker,
      bot: o.bot ?? null,
      sim: newSim(markerIndex(o.marker)),
      alive: false,
      hp: MAX_HP,
      shield: 0,
      respawnAt: 0,
      safeUntil: 0,
      hurtAt: -9999,
      stats: { kills: 0, deaths: 0, hits: 0, shots: 0, cells: 0, streak: 0, best: 0 },
    };
    this.players.set(p.id, p);
    this.spawn(p);
    return p;
  }

  begin(readyTicks: number): void {
    this.phase = "ready";
    this.phaseEnds = this.tick + readyTicks;
  }

  endNow(): void {
    if (this.phase === "live") this.finish();
  }

  /** پوشش زمین هر تیم — دهم درصد */
  coverage(): [number, number] {
    return [
      Math.round((this.cells[0] / this.paintTotal) * 1000),
      Math.round((this.cells[1] / this.paintTotal) * 1000),
    ];
  }

  /** دستور مستقیم بازیکن انسانی — هر تیک یک‌بار */
  applyHuman(id: number, c: Cmd): void {
    const p = this.players.get(id);
    if (!p || !p.alive || this.phase !== "live") return;
    this.apply(p, c);
  }

  step(): void {
    if (this.phase === "over") return;
    this.tick++;
    if (this.tick >= this.phaseEnds) {
      if (this.phase === "ready") {
        this.phase = "live";
        this.phaseEnds = this.endless ? Number.MAX_SAFE_INTEGER : this.tick + MODES[this.mode].seconds * TICK_HZ;
        for (const p of this.players.values()) p.safeUntil = this.tick + PROTECT_TICKS;
        this.pushFeed("مسابقه شروع شد!", -1);
      } else {
        this.finish();
        return;
      }
    }

    for (const p of this.players.values()) this.stepPlayer(p);
    if (this.phase === "live") {
      this.stepBullets();
      this.stepNades();
      this.stepPickups();
    }
  }

  private pushFeed(text: string, team: Team | -1): void {
    this.feed.push({ id: this.feedSeq++, text, team, at: this.tick });
    if (this.feed.length > 4) this.feed.shift();
  }

  private finish(): void {
    const [a, b] = this.mode === "turf" ? this.cells : this.kills;
    this.winner = a === b ? -1 : a > b ? 0 : 1;
    this.bullets = [];
    this.nades = [];
    this.phase = "over";
    this.phaseEnds = this.tick;
  }

  private spawn(p: WorldPlayer): void {
    let best = this.map.spawns[p.team][0];
    let bestScore = -Infinity;
    for (const spot of this.map.spawns[p.team]) {
      let foe = 16;
      let crowded = false;
      for (const q of this.players.values()) {
        if (q === p || !q.alive) continue;
        const d = Math.hypot(q.sim.x - spot.x, q.sim.y - spot.y);
        if (q.team === p.team) crowded = crowded || d < 1.4;
        else foe = Math.min(foe, d);
      }
      const score = foe - (crowded ? 30 : 0) + this.rng() * 3;
      if (score > bestScore) {
        bestScore = score;
        best = spot;
      }
    }
    rearm(p.sim, markerIndex(p.marker));
    p.sim.x = best.x;
    p.sim.y = best.y;
    p.sim.a = p.team === 0 ? Math.PI / 2 : -Math.PI / 2;
    p.alive = true;
    p.hp = MAX_HP;
    p.shield = 0;
    p.safeUntil = this.tick + PROTECT_TICKS;
    p.bot?.reset();
  }

  private stepPlayer(p: WorldPlayer): void {
    if (!p.alive || this.phase !== "live") {
      if (!p.alive && this.phase === "live" && this.tick >= p.respawnAt) this.spawn(p);
      return;
    }
    if (p.bot) this.apply(p, p.bot.think(this, p));

    if (p.hp < MAX_HP && this.tick - p.hurtAt > REGEN_DELAY && this.tick % REGEN_EVERY === 0) p.hp++;
  }

  private apply(p: WorldPlayer, c: Cmd): void {
    const out: SimOut = { shots: [], nade: false };
    stepSim(p.sim, c, this.map, p.id, out);
    for (const shot of out.shots) this.fire(p, shot.a, shot.seed);
    if (out.nade) this.throwNade(p);
  }

  private fire(p: WorldPlayer, a: number, seed: number): void {
    const s = p.sim;
    p.stats.shots++;
    p.safeUntil = Math.min(p.safeUntil, this.tick);
    const id = this.nextThing++;
    this.bullets.push({
      id,
      owner: p.id,
      team: p.team,
      mk: s.mk,
      x: s.x,
      y: s.y,
      dx: Math.cos(a),
      dy: Math.sin(a),
      left: MARKER_LIST[s.mk].range,
      gone: 0,
      drip: 2.6,
      seed,
    });
  }

  bulletsForView(): Bullet[] {
    return this.bullets;
  }

  private stepBullets(): void {
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      const m = MARKER_LIST[b.mk];
      const d = Math.min(m.speed * DT, b.left);
      const x1 = b.x + b.dx * d;
      const y1 = b.y + b.dy * d;
      let t = 1;
      const wall = rayMap(b.x, b.y, x1, y1, this.map);
      if (wall) t = wall.t;

      let victim: WorldPlayer | null = null;
      for (const q of this.players.values()) {
        if (!q.alive || q.team === b.team) continue;
        const k = segCircle(b.x, b.y, x1, y1, q.sim.x, q.sim.y, PLAYER_R + BULLET_R);
        if (k >= 0 && k <= t) {
          t = k;
          victim = q;
        }
      }

      const hx = b.x + (x1 - b.x) * t;
      const hy = b.y + (y1 - b.y) * t;
      b.gone += d * t;
      const owner = this.players.get(b.owner) ?? null;
      while (b.gone >= b.drip) {
        const back = b.gone - b.drip;
        this.paint(hx - b.dx * back, hy - b.dy * back, 0.34, b.team, owner, (b.seed + b.drip * 31) & 255);
        b.drip += 2.4;
      }

      if (victim) {
        this.fx.push(["impact", hx, hy, 1]);
        this.paint(hx, hy, m.splat * 0.7, b.team, owner, b.seed);
        this.hurt(victim, owner, b.team, m.dmg, b.mk);
      } else if (wall) {
        this.fx.push(["impact", hx, hy, 0]);
        this.paint(hx + wall.nx * 0.35, hy + wall.ny * 0.35, m.splat * 0.75, b.team, owner, b.seed);
      } else if (b.left - d <= 1e-6) {
        this.fx.push(["impact", hx, hy, 2]);
        this.paint(hx, hy, m.splat, b.team, owner, b.seed);
      } else {
        b.x = x1;
        b.y = y1;
        b.left -= d;
        continue;
      }
      this.bullets[i] = this.bullets[this.bullets.length - 1];
      this.bullets.pop();
      if (this.phase === "over") return;
    }
  }

  private throwNade(p: WorldPlayer): void {
    const s = p.sim;
    let x = s.x + Math.cos(s.a) * NADE_THROW;
    let y = s.y + Math.sin(s.a) * NADE_THROW;
    let bestD = 9.5;
    for (const q of this.players.values()) {
      if (q.team === p.team || !q.alive) continue;
      const dx = q.sim.x - s.x;
      const dy = q.sim.y - s.y;
      const d = Math.hypot(dx, dy);
      if (d < bestD) {
        bestD = d;
        x = q.sim.x + q.sim.vx * 0.3;
        y = q.sim.y + q.sim.vy * 0.3;
      }
    }
    x = clamp(x, 0.6, this.map.w - 0.6);
    y = clamp(y, 0.6, this.map.h - 0.6);
    const id = this.nextThing++;
    p.safeUntil = Math.min(p.safeUntil, this.tick);
    this.nades.push({ id, owner: p.id, team: p.team, x, y, at: this.tick + NADE_FLIGHT });
  }

  nadesForView(): Nade[] {
    return this.nades;
  }

  private stepNades(): void {
    for (let i = this.nades.length - 1; i >= 0; i--) {
      const n = this.nades[i];
      if (this.tick < n.at) continue;
      this.nades.splice(i, 1);
      const owner = this.players.get(n.owner) ?? null;
      this.fx.push(["burst", n.x, n.y, n.team]);
      this.burst(n.x, n.y, 2.3, n.team, owner);
      for (const q of this.players.values()) {
        if (!q.alive || q.team === n.team) continue;
        const d = Math.hypot(q.sim.x - n.x, q.sim.y - n.y);
        if (d < NADE_RADIUS) this.hurt(q, owner, n.team, d < 1.7 ? 5 : 3, GRENADE);
        if (this.phase === "over") return;
      }
    }
  }

  /** یک پاشش بزرگ با ماهواره‌های دور آن */
  private burst(x: number, y: number, r: number, team: Team, by: WorldPlayer | null): void {
    this.paint(x, y, r, team, by, (this.rng() * 256) | 0);
    const n = 5;
    const spin = this.rng() * 6.283;
    for (let i = 0; i < n; i++) {
      const a = spin + (i / n) * 6.283 + this.rng() * 0.6;
      const d = r * (1.05 + this.rng() * 0.4);
      this.paint(x + Math.cos(a) * d, y + Math.sin(a) * d, r * 0.3, team, by, (this.rng() * 256) | 0);
    }
  }

  private stepPickups(): void {
    this.pickups.forEach((k) => {
      if (!k.kind) {
        if (this.tick < k.at) return;
        k.kind = 1 + ((this.rng() * 3) | 0);
        this.fx.push(["pickup", k.x, k.y]);
        return;
      }
      for (const p of this.players.values()) {
        if (!p.alive || Math.hypot(p.sim.x - k.x, p.sim.y - k.y) > 0.95) continue;
        if (k.kind === 3) {
          p.shield = 2;
        } else {
          p.sim.bf = k.kind;
          p.sim.bt = (k.kind === 1 ? 6 : 8) * TICK_HZ;
        }
        k.kind = 0;
        k.at = this.tick + PICKUP_EVERY;
        break;
      }
    });
  }

  private hurt(victim: WorldPlayer, by: WorldPlayer | null, team: Team, dmg: number, _weapon: number): void {
    if (victim.safeUntil > this.tick) return;
    if (by) by.stats.hits++;
    if (victim.shield > 0) {
      victim.shield--;
      return;
    }
    victim.hp = Math.max(0, victim.hp - dmg);
    victim.hurtAt = this.tick;
    if (victim.hp > 0) return;

    victim.alive = false;
    victim.respawnAt = this.tick + RESPAWN_TICKS;
    victim.sim.bf = BUFF_NONE;
    victim.sim.bt = 0;
    victim.stats.deaths++;
    victim.stats.streak = 0;
    let streak = 0;
    if (by) {
      by.stats.kills++;
      streak = ++by.stats.streak;
      by.stats.best = Math.max(by.stats.best, streak);
      if (streak >= 3) this.pushFeed(`${by.name} · ${streak} حذف پیاپی!`, by.team);
    }
    this.kills[team]++;
    this.fx.push(["kill", victim.sim.x, victim.sim.y, team]);
    this.burst(victim.sim.x, victim.sim.y, 1.6, team, by);

    const target = MODES[this.mode].target;
    if (target && !this.endless && this.kills[team] >= target) this.finish();
  }

  private paint(x: number, y: number, r: number, team: Team, by: WorldPlayer | null, seed: number): void {
    const v = team + 1;
    let gained = 0;
    eachCell(this.cols, this.rows, x, y, r, (k) => {
      const old = this.grid[k];
      if (old === v || !this.paintable[k]) return;
      if (old) this.cells[old - 1]--;
      this.grid[k] = v;
      this.cells[team]++;
      gained++;
    });
    if (by && by.team === team) by.stats.cells += gained;
    this.fx.push(["splat", x, y, r, team, seed]);
  }
}
