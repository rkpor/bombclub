import { clamp } from "./config";
import type { GameMap, Pt } from "./maps";

/** Moves a circle out of every bunker it overlaps and keeps it inside the field. */
export function pushOut(o: Pt, r: number, map: GameMap): void {
  for (let pass = 0; pass < 2; pass++) {
    for (const b of map.bunkers) {
      const dx = o.x - b.x;
      const dy = o.y - b.y;
      const reach = b.r + r;
      const d2 = dx * dx + dy * dy;
      if (d2 >= reach * reach) continue;
      if (b.pts) {
        pushOutPoly(o, r, b.pts);
      } else {
        const d = Math.sqrt(d2) || 1e-6;
        o.x = b.x + (dx / d) * reach;
        o.y = b.y + (dy / d) * reach;
      }
    }
  }
  o.x = clamp(o.x, r, map.w - r);
  o.y = clamp(o.y, r, map.h - r);
}

function pushOutPoly(o: Pt, r: number, p: number[]): void {
  const n = p.length;
  let depth = -Infinity;
  let dnx = 0;
  let dny = 0;
  let near = Infinity;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < n; i += 2) {
    const ax = p[i];
    const ay = p[i + 1];
    const ex = p[(i + 2) % n] - ax;
    const ey = p[(i + 3) % n] - ay;
    const len2 = ex * ex + ey * ey;
    const len = Math.sqrt(len2);
    const nx = ey / len;
    const ny = -ex / len;
    const s = (o.x - ax) * nx + (o.y - ay) * ny;
    if (s > depth) {
      depth = s;
      dnx = nx;
      dny = ny;
    }
    const t = clamp(((o.x - ax) * ex + (o.y - ay) * ey) / len2, 0, 1);
    const qx = ax + ex * t;
    const qy = ay + ey * t;
    const d = (o.x - qx) * (o.x - qx) + (o.y - qy) * (o.y - qy);
    if (d < near) {
      near = d;
      cx = qx;
      cy = qy;
    }
  }
  if (depth <= 0) {
    o.x += dnx * (r - depth);
    o.y += dny * (r - depth);
  } else if (near < r * r) {
    const d = Math.sqrt(near) || 1e-6;
    o.x = cx + ((o.x - cx) / d) * r;
    o.y = cy + ((o.y - cy) / d) * r;
  }
}

/** True when a circle at this point would touch a bunker or the edge. */
export function blockedAt(x: number, y: number, r: number, map: GameMap): boolean {
  if (x < r || y < r || x > map.w - r || y > map.h - r) return true;
  for (const b of map.bunkers) {
    const dx = x - b.x;
    const dy = y - b.y;
    const reach = b.r + r;
    if (dx * dx + dy * dy >= reach * reach) continue;
    if (!b.pts) return true;
    const o = { x, y };
    pushOutPoly(o, r, b.pts);
    if (Math.abs(o.x - x) > 1e-9 || Math.abs(o.y - y) > 1e-9) return true;
  }
  return false;
}

export interface RayHit {
  /** Fraction of the segment travelled before the hit. */
  t: number;
  /** Surface normal. */
  nx: number;
  ny: number;
  /** Bunker index, or -1 for the edge of the field. */
  b: number;
}

/** First thing a ball meets on the way from (x0,y0) to (x1,y1). */
export function rayMap(x0: number, y0: number, x1: number, y1: number, map: GameMap): RayHit | null {
  const dx = x1 - x0;
  const dy = y1 - y0;
  let t = 2;
  let nx = 0;
  let ny = 0;
  let index = -1;

  if (x1 < 0) {
    t = x0 / (x0 - x1);
    nx = 1;
  } else if (x1 > map.w) {
    t = (map.w - x0) / dx;
    nx = -1;
  }
  if (y1 < 0) {
    const k = y0 / (y0 - y1);
    if (k < t) {
      t = k;
      nx = 0;
      ny = 1;
    }
  } else if (y1 > map.h) {
    const k = (map.h - y0) / dy;
    if (k < t) {
      t = k;
      nx = 0;
      ny = -1;
    }
  }

  const len2 = dx * dx + dy * dy;
  if (len2 < 1e-12) return null;

  for (let i = 0; i < map.bunkers.length; i++) {
    const b = map.bunkers[i];
    const fx = x0 - b.x;
    const fy = y0 - b.y;
    const half = fx * dx + fy * dy;
    const c = fx * fx + fy * fy - b.r * b.r;
    const disc = half * half - len2 * c;
    if (disc < 0) continue;

    if (!b.pts) {
      if (c < 0) continue;
      const k = (-half - Math.sqrt(disc)) / len2;
      if (k >= 0 && k <= 1 && k < t) {
        t = k;
        nx = (x0 + dx * k - b.x) / b.r;
        ny = (y0 + dy * k - b.y) / b.r;
        index = i;
      }
      continue;
    }

    const p = b.pts;
    const n = p.length;
    let tin = -Infinity;
    let tout = Infinity;
    let inx = 0;
    let iny = 0;
    let open = true;
    for (let e = 0; e < n; e += 2) {
      const ax = p[e];
      const ay = p[e + 1];
      const ox = p[(e + 3) % n] - ay;
      const oy = -(p[(e + 2) % n] - ax);
      const num = (ax - x0) * ox + (ay - y0) * oy;
      const den = dx * ox + dy * oy;
      if (Math.abs(den) < 1e-9) {
        if (num < 0) {
          open = false;
          break;
        }
        continue;
      }
      const k = num / den;
      if (den < 0) {
        if (k > tin) {
          tin = k;
          inx = ox;
          iny = oy;
        }
      } else if (k < tout) {
        tout = k;
      }
      if (tin > tout) {
        open = false;
        break;
      }
    }
    if (open && tin >= 0 && tin <= 1 && tin < t) {
      const l = Math.sqrt(inx * inx + iny * iny);
      t = tin;
      nx = inx / l;
      ny = iny / l;
      index = i;
    }
  }

  return t <= 1 ? { t, nx, ny, b: index } : null;
}

export const canSee = (a: Pt, b: Pt, map: GameMap) => rayMap(a.x, a.y, b.x, b.y, map) === null;

/** Entry fraction of a segment into a circle, or -1. */
export function segCircle(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  cx: number,
  cy: number,
  r: number,
): number {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const fx = x0 - cx;
  const fy = y0 - cy;
  const c = fx * fx + fy * fy - r * r;
  if (c <= 0) return 0;
  const a = dx * dx + dy * dy;
  const half = fx * dx + fy * dy;
  const disc = half * half - a * c;
  if (disc < 0 || a < 1e-12) return -1;
  const t = (-half - Math.sqrt(disc)) / a;
  return t >= 0 && t <= 1 ? t : -1;
}
