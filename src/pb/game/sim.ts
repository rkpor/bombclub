import {
  BTN_FIRE,
  BTN_NADE,
  BTN_RELOAD,
  BUFF_NONE,
  BUFF_RAPID,
  BUFF_TRIPLE,
  DT,
  FIRING_SLOWDOWN,
  MARKER_LIST,
  NADE_FIRST,
  PB_TUNE,
  PLAYER_R,
  RUN_SPEED,
} from "./config";
import type { GameMap } from "./maps";
import { pushOut } from "./physics";
import { hash01 } from "./rng";

/** One tick of player intent. Integers only, so both ends see identical numbers. */
export interface Cmd {
  /** Sequence number. */
  s: number;
  /** Move vector, -100…100. */
  mx: number;
  my: number;
  /** Aim angle in milliradians. */
  a: number;
  /** Button bits. */
  b: number;
}

/** Everything the browser has to predict about its own player. */
export interface Sim {
  x: number;
  y: number;
  vx: number;
  vy: number;
  a: number;
  ammo: number;
  /** Ticks until the next shot. */
  cd: number;
  /** Ticks of reloading left, 0 when ready. */
  rl: number;
  /** Ticks until the next grenade. */
  nd: number;
  /** Active buff and its remaining ticks. */
  bf: number;
  bt: number;
  /** Marker index. */
  mk: number;
}

export interface SimOut {
  shots: { a: number; seed: number }[];
  nade: boolean;
}

export const newSim = (mk: number): Sim => ({
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  a: 0,
  ammo: MARKER_LIST[mk].mag,
  cd: 0,
  rl: 0,
  nd: NADE_FIRST,
  bf: BUFF_NONE,
  bt: 0,
  mk,
});

export function rearm(s: Sim, mk: number): void {
  s.mk = mk;
  s.vx = 0;
  s.vy = 0;
  s.ammo = MARKER_LIST[mk].mag;
  s.cd = 0;
  s.rl = 0;
  s.nd = Math.max(s.nd, NADE_FIRST);
  s.bf = BUFF_NONE;
  s.bt = 0;
}

/**
 * Advances a player by exactly one tick. Runs on the server as the truth and in the browser
 * as prediction. Pass `out` to learn what was fired; replays pass null.
 */
export function stepSim(s: Sim, c: Cmd, map: GameMap, id: number, out: SimOut | null): void {
  const m = MARKER_LIST[s.mk];
  s.a = c.a / 1000;

  if (s.cd > 0) s.cd--;
  if (s.nd > 0) s.nd--;
  if (s.bt > 0 && --s.bt === 0) s.bf = BUFF_NONE;

  if (s.rl > 0) {
    if (--s.rl === 0) s.ammo = m.mag;
  } else if (s.ammo <= 0 || (c.b & BTN_RELOAD && s.ammo < m.mag)) {
    s.rl = m.reload;
  }

  const firing = (c.b & BTN_FIRE) !== 0 && s.rl === 0;
  if (firing && s.cd === 0 && s.ammo > 0) {
    const rapid = s.bf === BUFF_RAPID;
    if (!rapid) s.ammo--;
    s.cd = rapid ? Math.max(2, Math.round(m.rate * 0.55)) : m.rate;
    if (out) {
      const lanes = s.bf === BUFF_TRIPLE ? [0, -0.15, 0.15] : [0];
      lanes.forEach((lane, i) => {
        const jitter = (hash01(id, c.s, i) - 0.5) * 2 * m.spread;
        out.shots.push({ a: s.a + lane + jitter, seed: (hash01(id, c.s, i + 7) * 256) | 0 });
      });
    }
  }

  if (c.b & BTN_NADE && s.nd === 0) {
    s.nd = PB_TUNE.nadeTicks;
    if (out) out.nade = true;
  }

  let mx = c.mx / 100;
  let my = c.my / 100;
  const len = Math.sqrt(mx * mx + my * my);
  if (len > 1) {
    mx /= len;
    my /= len;
  }
  const speed = (firing ? RUN_SPEED * FIRING_SLOWDOWN : RUN_SPEED) * PB_TUNE.speed;
  s.vx += (mx * speed - s.vx) * 0.38;
  s.vy += (my * speed - s.vy) * 0.38;
  s.x += s.vx * DT;
  s.y += s.vy * DT;
  pushOut(s, PLAYER_R, map);
}
