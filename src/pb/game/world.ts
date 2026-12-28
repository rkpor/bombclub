import { BotBrain } from "./bots";
import {
  BUFF_NONE,
  BUFF_RAPID,
  BUFF_SHIELD,
  BUFF_TRIPLE,
  BULLET_R,
  CELL,
  DT,
  MARKER_LIST,
  MAX_HP,
  MODES,
  NADE_FLIGHT,
  NADE_RADIUS,
  NADE_THROW,
  PB_TUNE,
  PICKUP_EVERY,
  PICKUP_FIRST,
  PLAYER_R,
  PROTECT_TICKS,
  REGEN_DELAY,
  REGEN_EVERY,
  TICK_HZ,
  angleTo,
  clamp,
  markerIndex,
  type MarkerId,
  type ModeId,
  type Team,
} from "./config";
import { eachCell } from "./grid";
import type { GameMap, Pt } from "./maps";
import { navFor, type Nav } from "./nav";
import { blockedAt, rayMap, segCircle } from "./physics";
import {
  F_ALIVE,
  F_MARKER,
  F_RAPID,
  F_RELOAD,
  F_SAFE,
  F_SHIELD,
  F_TRIPLE,
  IMPACT_GROUND,
  IMPACT_PLAYER,
  IMPACT_WALL,
  cm,
  mrad,
  type Ev,
  type GamePhase,
  type MeRow,
  type PlayerRow,
} from "./protocol";
import { mulberry, type Rng } from "./rng";
import { newSim, rearm, stepSim, type Cmd, type Sim, type SimOut } from "./sim";

const HISTORY = 16;
const MAX_REWIND = 12;
const GRENADE = 3;

export interface RoundStats {
  kills: number;
  deaths: number;
  hits: number;
  shots: number;
  /** Paint cells taken from nobody or from the other team. */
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
  queue: Cmd[];
  /** Highest command sequence received and applied. */
  queued: number;
  ack: number;
  /** Commands this player may still spend; refills once per tick, so nobody can run fast. */
  budget: number;
  /** How far in the past (ticks) this player was seeing the others when they fired. */
  rewind: number;
  hx: Float32Array;
  hy: Float32Array;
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
  rewind: number;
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
  /** 0 while empty, otherwise the buff it gives. */
  kind: number;
  at: number;
}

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
  /** Everything that happened since the host last drained it. */
  events: Ev[] = [];

  private bullets: Bullet[] = [];
  private nades: Nade[] = [];
  private nextPlayer = 1;
  private nextThing = 1;
  private readonly endless: boolean;

  constructor(opts: { map: GameMap; mode: ModeId; seed: number; endless?: boolean }) {
    this.map = opts.map;
    this.mode = opts.mode;
    this.endless = opts.endless ?? false;
    this.nav = navFor(opts.map);
    this.rng = mulberry(opts.seed);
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
      queue: [],
      queued: 0,
      ack: 0,
      budget: 5,
      rewind: 0,
      hx: new Float32Array(HISTORY),
      hy: new Float32Array(HISTORY),
      stats: { kills: 0, deaths: 0, hits: 0, shots: 0, cells: 0, streak: 0, best: 0 },
    };
    this.players.set(p.id, p);
    this.spawn(p);
    return p;
  }

  removePlayer(id: number): void {
    this.players.delete(id);
  }

  begin(readyTicks: number): void {
    this.setPhase("ready", this.tick + readyTicks);
  }

  /** Ends the round right now (host or God). */
  endNow(): void {
    if (this.phase === "live") this.finish();
  }

  /** Coverage per team in tenths of a percent. */
  coverage(): [number, number] {
    return [
      Math.round((this.cells[0] / this.paintTotal) * 1000),
      Math.round((this.cells[1] / this.paintTotal) * 1000),
    ];
  }

  /** Accepts commands from the network. Anything malformed or already seen is ignored.
   *  v81 fix: the local match passed Cmd objects, but this gate only accepted wire
   *  arrays — every human command was silently dropped and the character froze.
   *  Now both formats go through exactly the same validation. */
  pushCmds(id: number, raw: unknown, seenTick: number): void {
    const p = this.players.get(id);
    if (!p || !Array.isArray(raw)) return;
    if (Number.isFinite(seenTick)) {
      p.rewind = clamp(Math.round(this.tick - seenTick), 0, MAX_REWIND);
    }
    for (const c of raw.slice(-40)) {
      let s: number, mx: number, my: number, a: number, b: number;
      if (Array.isArray(c) && c.length >= 5) {
        [s, mx, my, a, b] = c.map(Number);
      } else if (c && typeof c === "object" && "s" in c) {
        const o = c as Cmd;
        s = o.s;
        mx = o.mx;
        my = o.my;
        a = o.a;
        b = o.b;
      } else continue;
      if (!Number.isInteger(s) || s <= p.queued || !Number.isFinite(mx + my + a + b)) continue;
      p.queued = s;
      p.queue.push({
        s,
        mx: clamp(Math.round(mx), -100, 100),
        my: clamp(Math.round(my), -100, 100),
        a: Math.round(a) % 6_283_185,
        b: b & 7,
      });
    }
    if (p.queue.length > 30) p.queue.splice(0, p.queue.length - 30);
  }

  say(id: number, phrase: number): void {
    if (this.players.has(id)) this.events.push(["s", this.tick, id, phrase]);
  }

  step(): void {
    if (this.phase === "over") return;
    this.tick++;
    if (this.tick >= this.phaseEnds) {
      if (this.phase === "ready") {
        this.setPhase(
          "live",
          this.endless ? Number.MAX_SAFE_INTEGER : this.tick + MODES[this.mode].seconds * TICK_HZ,
        );
        for (const p of this.players.values()) p.safeUntil = this.tick + PROTECT_TICKS;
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
    const h = this.tick % HISTORY;
    for (const p of this.players.values()) {
      p.hx[h] = p.sim.x;
      p.hy[h] = p.sim.y;
    }
  }

  playerRows(): PlayerRow[] {
    const rows: PlayerRow[] = [];
    for (const p of this.players.values()) {
      const s = p.sim;
      const flags =
        (p.alive ? F_ALIVE : 0) |
        (p.safeUntil > this.tick ? F_SAFE : 0) |
        (p.shield > 0 ? F_SHIELD : 0) |
        (s.bf === BUFF_RAPID ? F_RAPID : 0) |
        (s.bf === BUFF_TRIPLE ? F_TRIPLE : 0) |
        (s.rl > 0 ? F_RELOAD : 0) |
        (s.mk << F_MARKER);
      rows.push([p.id, cm(s.x), cm(s.y), mrad(s.a), p.hp, flags]);
    }
    return rows;
  }

  meRow(id: number): MeRow {
    const p = this.players.get(id);
    if (!p) return [];
    const s = p.sim;
    const r = (v: number) => Math.round(v * 1000) / 1000;
    return [
      p.ack, r(s.x), r(s.y), r(s.vx), r(s.vy), s.ammo, s.cd, s.rl, s.nd, s.bf, s.bt,
      p.hp, p.alive ? 1 : 0, p.respawnAt, s.mk, p.shield,
    ];
  }

  private setPhase(phase: GamePhase, ends: number): void {
    this.phase = phase;
    this.phaseEnds = ends;
    this.events.push(["g", this.tick, phase, ends]);
  }

  private finish(): void {
    const [a, b] = this.mode === "turf" ? this.cells : this.kills;
    this.winner = a === b ? -1 : a > b ? 0 : 1;
    this.bullets = [];
    this.nades = [];
    this.setPhase("over", this.tick);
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
        if (q.team === p.team) crowded ||= d < 1.4;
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
    p.hx.fill(best.x);
    p.hy.fill(best.y);
    p.alive = true;
    p.hp = PB_TUNE.hp;
    p.shield = 0;
    p.safeUntil = this.tick + PROTECT_TICKS;
    p.bot?.reset();
    this.events.push(["r", this.tick, p.id, cm(best.x), cm(best.y)]);
  }

  private stepPlayer(p: WorldPlayer): void {
    p.budget = Math.min(p.budget + 1, 15);

    if (!p.alive || this.phase !== "live") {
      // Nothing moves, but commands still have to be acknowledged.
      const last = p.queue.at(-1);
      if (last) {
        p.ack = last.s;
        if (p.alive) p.sim.a = last.a / 1000;
        p.queue.length = 0;
      }
      if (!p.alive && this.phase === "live" && this.tick >= p.respawnAt) this.spawn(p);
      return;
    }

    if (p.bot) {
      this.apply(p, p.bot.think(this, p));
    } else {
      // One command per tick, a little faster when a late packet left a backlog.
      let n = p.queue.length > 8 ? 3 : p.queue.length > 4 ? 2 : 1;
      while (n-- > 0 && p.queue.length && p.budget > 0) {
        const c = p.queue.shift()!;
        p.budget--;
        p.ack = c.s;
        this.apply(p, c);
      }
    }

    if (p.hp < PB_TUNE.hp && this.tick - p.hurtAt > REGEN_DELAY && this.tick % REGEN_EVERY === 0) p.hp++;
  }

  private apply(p: WorldPlayer, c: Cmd): void {
    const out: SimOut = { shots: [], nade: false };
    stepSim(p.sim, c, this.map, p.id, out);
    for (const shot of out.shots) this.fire(p, shot.a, shot.seed, c.s);
    if (out.nade) this.throwNade(p);
  }

  private fire(p: WorldPlayer, a: number, seed: number, seq: number): void {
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
      rewind: p.bot ? 0 : p.rewind,
      seed,
    });
    this.events.push(["b", this.tick, id, p.id, cm(s.x), cm(s.y), mrad(a), s.mk, seq, seed]);
  }

  private stepBullets(): void {
    const h = HISTORY + this.tick;
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      const m = MARKER_LIST[b.mk];
      const d = Math.min(m.speed * DT, b.left);
      const x1 = b.x + b.dx * d;
      const y1 = b.y + b.dy * d;
      let t = 1;
      const wall = rayMap(b.x, b.y, x1, y1, this.map);
      if (wall) t = wall.t;

      // Balls meet the others where the shooter actually saw them.
      let victim: WorldPlayer | null = null;
      for (const q of this.players.values()) {
        if (!q.alive || q.team === b.team) continue;
        const qx = b.rewind ? q.hx[(h - b.rewind) % HISTORY] : q.sim.x;
        const qy = b.rewind ? q.hy[(h - b.rewind) % HISTORY] : q.sim.y;
        const k = segCircle(b.x, b.y, x1, y1, qx, qy, PLAYER_R + BULLET_R);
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
        this.paint(hx - b.dx * back, hy - b.dy * back, 0.34 * PB_TUNE.splat, b.team, owner, (b.seed + b.drip * 31) & 255);
        b.drip += 2.4;
      }

      if (victim) {
        this.events.push(["x", this.tick, b.id, cm(hx), cm(hy), IMPACT_PLAYER, victim.id]);
        this.paint(hx, hy, m.splat * 0.7 * PB_TUNE.splat, b.team, owner, b.seed);
        this.hurt(victim, owner, b.team, m.dmg, b.mk);
      } else if (wall) {
        const angle = Math.atan2(wall.ny, wall.nx);
        this.events.push(["x", this.tick, b.id, cm(hx), cm(hy), IMPACT_WALL, mrad(angle)]);
        this.paint(hx + wall.nx * 0.35, hy + wall.ny * 0.35, m.splat * 0.75 * PB_TUNE.splat, b.team, owner, b.seed);
      } else if (b.left - d <= 1e-6) {
        this.events.push(["x", this.tick, b.id, cm(hx), cm(hy), IMPACT_GROUND, 0]);
        this.paint(hx, hy, m.splat * PB_TUNE.splat, b.team, owner, b.seed);
      } else {
        b.x = x1;
        b.y = y1;
        b.left -= d;
        continue;
      }
      this.bullets[i] = this.bullets[this.bullets.length - 1];
      this.bullets.pop();
      if ((this.phase as GamePhase) === "over") return;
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
      if (d < bestD && Math.abs(angleTo(s.a, Math.atan2(dy, dx))) < 0.6) {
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
    this.events.push(["n", this.tick, id, p.id, cm(s.x), cm(s.y), cm(x), cm(y)]);
  }

  private stepNades(): void {
    for (let i = this.nades.length - 1; i >= 0; i--) {
      const n = this.nades[i];
      if (this.tick < n.at) continue;
      this.nades.splice(i, 1);
      const owner = this.players.get(n.owner) ?? null;
      this.events.push(["o", this.tick, n.id, cm(n.x), cm(n.y), n.team]);
      this.burst(n.x, n.y, 2.3, n.team, owner);
      for (const q of this.players.values()) {
        if (!q.alive || q.team === n.team) continue;
        const d = Math.hypot(q.sim.x - n.x, q.sim.y - n.y);
        if (d < NADE_RADIUS) this.hurt(q, owner, n.team, d < 1.7 ? 5 : 3, GRENADE);
        if ((this.phase as GamePhase) === "over") return;
      }
    }
  }

  /** One big splash with satellites around it. */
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
    this.pickups.forEach((k, slot) => {
      if (!k.kind) {
        if (this.tick < k.at) return;
        k.kind = 1 + ((this.rng() * 3) | 0);
        this.events.push(["u", this.tick, slot, k.kind]);
        return;
      }
      for (const p of this.players.values()) {
        if (!p.alive || Math.hypot(p.sim.x - k.x, p.sim.y - k.y) > 0.95) continue;
        if (k.kind === BUFF_SHIELD) {
          p.shield = 2;
        } else {
          p.sim.bf = k.kind;
          p.sim.bt = (k.kind === BUFF_RAPID ? 6 : 8) * TICK_HZ;
        }
        this.events.push(["t", this.tick, slot, p.id, k.kind]);
        k.kind = 0;
        k.at = this.tick + PICKUP_EVERY;
        break;
      }
    });
  }

  private hurt(
    victim: WorldPlayer,
    by: WorldPlayer | null,
    team: Team,
    dmg: number,
    weapon: number,
  ): void {
    const byId = by?.id ?? 0;
    if (victim.safeUntil > this.tick) {
      this.events.push(["h", this.tick, victim.id, byId, 0, victim.hp]);
      return;
    }
    if (by) by.stats.hits++;
    if (victim.shield > 0) {
      victim.shield--;
      this.events.push(["h", this.tick, victim.id, byId, 0, victim.hp]);
      return;
    }
    victim.hp = Math.max(0, victim.hp - dmg);
    victim.hurtAt = this.tick;
    this.events.push(["h", this.tick, victim.id, byId, dmg, victim.hp]);
    if (victim.hp > 0) return;

    victim.alive = false;
    victim.respawnAt = this.tick + Math.max(30, Math.round(PB_TUNE.respawnTicks));
    victim.sim.bf = BUFF_NONE;
    victim.sim.bt = 0;
    victim.stats.deaths++;
    victim.stats.streak = 0;
    let streak = 0;
    if (by) {
      by.stats.kills++;
      streak = ++by.stats.streak;
      by.stats.best = Math.max(by.stats.best, streak);
    }
    this.kills[team]++;
    this.events.push(["k", this.tick, victim.id, byId, weapon, streak]);
    this.burst(victim.sim.x, victim.sim.y, 1.6, team, by);

    const target = MODES[this.mode].target;
    if (target && !this.endless && this.kills[team] >= target) this.finish();
  }

  private paint(
    x: number,
    y: number,
    r: number,
    team: Team,
    by: WorldPlayer | null,
    seed: number,
  ): void {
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
    this.events.push(["p", this.tick, cm(x), cm(y), cm(r), team, seed, by?.id ?? 0]);
  }
}
