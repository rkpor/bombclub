import {
  BTN_FIRE,
  BTN_NADE,
  CELL,
  DT,
  MARKER_LIST,
  angleTo,
  clamp,
} from "./config";
import type { Pt } from "./maps";
import { canSee } from "./physics";
import type { Cmd } from "./sim";
import type { World, WorldPlayer } from "./world";

export const BOT_NAMES = [
  "آرش", "کاوه", "نیما", "رها", "سینا", "ترانه", "بابک", "شیدا", "پویا", "مانی",
  "دریا", "کیان", "آوا", "سام", "هیوا", "یلدا", "رستم", "پریا", "ماهان", "نگار",
];

const SIGHT = 15;

/**
 * A robot plays by the same rules as everyone else: every tick it returns a command that goes
 * through the same movement code. `skill` (0–1) only changes reaction time, turning speed and
 * aim error.
 */
export class BotBrain {
  private foe = 0;
  private sees = false;
  private noticed = 0;
  private lastSeen = -9999;
  private last: Pt = { x: 0, y: 0 };
  private aim = Number.NaN;
  private err = 0;
  private errAt = 0;
  private side = 1;
  private sideAt = 0;
  private path: Pt[] = [];
  private node = 0;
  private goalUntil = 0;
  private mark: Pt = { x: 0, y: 0 };
  private markAt = 0;

  constructor(readonly skill: number) {}

  reset(): void {
    this.foe = 0;
    this.sees = false;
    this.path = [];
    this.goalUntil = 0;
    this.aim = Number.NaN;
    this.lastSeen = -9999;
  }

  think(w: World, p: WorldPlayer): Cmd {
    const s = p.sim;
    const t = w.tick;
    const m = MARKER_LIST[s.mk];
    if (Number.isNaN(this.aim)) this.aim = s.a;
    if ((t + p.id * 3) % 5 === 0) this.look(w, p);

    const foe = this.foe ? w.players.get(this.foe) : undefined;
    let mx = 0;
    let my = 0;
    let want = this.aim;
    let b = 0;

    if (foe && foe.alive && this.sees) {
      const dx = foe.sim.x - s.x;
      const dy = foe.sim.y - s.y;
      const dist = Math.hypot(dx, dy) || 0.01;
      const flight = (dist / m.speed) * (0.5 + this.skill * 0.5);
      if (t >= this.errAt) {
        this.err = (w.rng() * 2 - 1) * (0.27 - 0.19 * this.skill);
        this.errAt = t + 7 + w.rng() * 14;
      }
      want =
        Math.atan2(dy + foe.sim.vy * flight, dx + foe.sim.vx * flight) + this.err;

      const reacted = t - this.noticed > 21 - 13 * this.skill;
      if (reacted && dist < m.range && Math.abs(angleTo(this.aim, want)) < 0.3) b |= BTN_FIRE;
      if (
        reacted &&
        s.nd === 0 &&
        dist > 3.5 &&
        dist < 9 &&
        w.rng() < 0.006 + 0.02 * this.skill
      ) {
        b |= BTN_NADE;
      }

      if (t >= this.sideAt) {
        this.side = w.rng() < 0.5 ? -1 : 1;
        this.sideAt = t + 14 + w.rng() * 30;
      }
      const ideal = m.range * 0.58;
      let push = dist > ideal + 1 ? 0.75 : dist < ideal - 1.5 ? -0.75 : 0;
      if (p.hp <= 2) push = -0.95;
      const ux = dx / dist;
      const uy = dy / dist;
      mx = ux * push - uy * this.side * 0.7;
      my = uy * push + ux * this.side * 0.7;
      if (!w.nav.free(s.x + mx * 0.9, s.y + my * 0.9)) {
        this.side = -this.side;
        this.sideAt = t + 18;
        mx = -uy * this.side;
        my = ux * this.side;
      }
      this.goalUntil = Math.min(this.goalUntil, t + 5);
    } else {
      if (t >= this.goalUntil || this.node >= this.path.length) this.pickGoal(w, p);
      const step = this.follow(s);
      mx = step.x;
      my = step.y;

      const recent = t - this.lastSeen < 40;
      if (recent) {
        want = Math.atan2(this.last.y - s.y, this.last.x - s.x);
        if (this.skill > 0.45 && Math.hypot(this.last.x - s.x, this.last.y - s.y) < m.range) b |= BTN_FIRE;
      } else if (mx || my) {
        want = Math.atan2(my, mx);
      }

      if (!recent && w.mode === "turf") {
        want += Math.sin(t * 0.09 + p.id * 1.7) * 0.85;
        const reach = m.range * 0.9;
        const fresh =
          this.unowned(w, p, reach) || this.unowned(w, p, reach * 0.65);
        if (fresh) b |= BTN_FIRE;
      }
    }

    for (const q of w.players.values()) {
      if (q === p || !q.alive || q.team !== p.team) continue;
      const dx = s.x - q.sim.x;
      const dy = s.y - q.sim.y;
      const d = Math.hypot(dx, dy);
      if (d < 1.4 && d > 0.01) {
        mx += (dx / d) * 0.45;
        my += (dy / d) * 0.45;
      }
    }

    // Wedged somewhere: forget the plan and try another way.
    if (t >= this.markAt) {
      if (Math.hypot(s.x - this.mark.x, s.y - this.mark.y) < 0.35 && (mx || my)) {
        this.goalUntil = 0;
        this.side = -this.side;
      }
      this.mark = { x: s.x, y: s.y };
      this.markAt = t + 30;
    }

    const turn = (4.5 + 7.5 * this.skill) * DT;
    this.aim += clamp(angleTo(this.aim, want), -turn, turn);

    const len = Math.hypot(mx, my);
    if (len > 1) {
      mx /= len;
      my /= len;
    }
    return {
      s: t,
      mx: Math.round(mx * 100),
      my: Math.round(my * 100),
      a: Math.round(this.aim * 1000),
      b,
    };
  }

  private look(w: World, p: WorldPlayer): void {
    let best: WorldPlayer | null = null;
    let bestD = SIGHT;
    for (const q of w.players.values()) {
      if (q.team === p.team || !q.alive) continue;
      const d = Math.hypot(q.sim.x - p.sim.x, q.sim.y - p.sim.y) - (q.id === this.foe ? 1.5 : 0);
      if (d < bestD && canSee(p.sim, q.sim, w.map)) {
        bestD = d;
        best = q;
      }
    }
    if (best) {
      if (!this.sees || best.id !== this.foe) this.noticed = w.tick;
      this.foe = best.id;
      this.sees = true;
      this.lastSeen = w.tick;
      this.last = { x: best.sim.x, y: best.sim.y };
    } else {
      this.sees = false;
    }
  }

  private unowned(w: World, p: WorldPlayer, reach: number): boolean {
    const x = p.sim.x + Math.cos(this.aim) * reach;
    const y = p.sim.y + Math.sin(this.aim) * reach;
    if (x < 0 || y < 0 || x >= w.map.w || y >= w.map.h) return false;
    const i = ((y / CELL) | 0) * w.cols + ((x / CELL) | 0);
    return w.paintable[i] === 1 && w.grid[i] !== p.team + 1;
  }

  private pickGoal(w: World, p: WorldPlayer): void {
    const s = p.sim;
    let goal: Pt | null = null;

    for (const k of w.pickups) {
      if (k.kind && Math.hypot(k.x - s.x, k.y - s.y) < 9 && w.rng() < 0.6) {
        goal = k;
        break;
      }
    }

    if (!goal && w.mode === "turf") {
      let best = -Infinity;
      for (let i = 0; i < 12; i++) {
        const x = 1 + w.rng() * (w.map.w - 2);
        const y = 1 + w.rng() * (w.map.h - 2);
        if (!w.nav.free(x, y)) continue;
        let open = 0;
        for (let j = 0; j < 16; j++) {
          const cx = clamp(x + (w.rng() - 0.5) * 6, 0, w.map.w - 0.01);
          const cy = clamp(y + (w.rng() - 0.5) * 6, 0, w.map.h - 0.01);
          if (w.grid[((cy / CELL) | 0) * w.cols + ((cx / CELL) | 0)] !== p.team + 1) open++;
        }
        const score = open - Math.hypot(x - s.x, y - s.y) * 0.45;
        if (score > best) {
          best = score;
          goal = { x, y };
        }
      }
    }

    if (!goal && w.rng() < 0.75) {
      let bestD = Infinity;
      for (const q of w.players.values()) {
        if (q.team === p.team || !q.alive) continue;
        const d = Math.hypot(q.sim.x - s.x, q.sim.y - s.y) + w.rng() * 6;
        if (d < bestD) {
          bestD = d;
          goal = { x: q.sim.x + (w.rng() - 0.5) * 5, y: q.sim.y + (w.rng() - 0.5) * 5 };
        }
      }
    }

    goal ??= {
      x: 2 + w.rng() * (w.map.w - 4),
      y: w.map.h * (0.3 + w.rng() * 0.4),
    };

    this.path = w.nav.path(
      s.x,
      s.y,
      clamp(goal.x, 0.6, w.map.w - 0.6),
      clamp(goal.y, 0.6, w.map.h - 0.6),
    );
    this.node = 0;
    this.goalUntil = w.tick + (this.path.length ? 80 + w.rng() * 110 : 12);
  }

  private follow(s: Pt): Pt {
    while (this.node < this.path.length) {
      const q = this.path[this.node];
      const dx = q.x - s.x;
      const dy = q.y - s.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.4) return { x: dx / d, y: dy / d };
      this.node++;
    }
    return { x: 0, y: 0 };
  }
}
