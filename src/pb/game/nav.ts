import { PLAYER_R } from "./config";
import type { GameMap, Pt } from "./maps";
import { blockedAt } from "./physics";

const STEP = 0.5;

/** Grid A* used by the robots. One instance per arena, shared by every room. */
export class Nav {
  readonly cols: number;
  readonly rows: number;
  private readonly solid: Uint8Array;
  private readonly cost: Float32Array;
  private readonly from: Int32Array;
  private readonly seen: Uint32Array;
  private readonly closed: Uint32Array;
  private gen = 0;
  private heap: number[] = [];
  private keys: number[] = [];

  constructor(map: GameMap) {
    this.cols = Math.round(map.w / STEP);
    this.rows = Math.round(map.h / STEP);
    const n = this.cols * this.rows;
    this.solid = new Uint8Array(n);
    this.cost = new Float32Array(n);
    this.from = new Int32Array(n);
    this.seen = new Uint32Array(n);
    this.closed = new Uint32Array(n);
    for (let i = 0; i < n; i++) {
      const p = this.centre(i);
      this.solid[i] = blockedAt(p.x, p.y, PLAYER_R + 0.06, map) ? 1 : 0;
    }
  }

  private centre(i: number): Pt {
    return {
      x: ((i % this.cols) + 0.5) * STEP,
      y: (((i / this.cols) | 0) + 0.5) * STEP,
    };
  }

  private cell(x: number, y: number): number {
    const cx = Math.min(this.cols - 1, Math.max(0, (x / STEP) | 0));
    const cy = Math.min(this.rows - 1, Math.max(0, (y / STEP) | 0));
    return cy * this.cols + cx;
  }

  free(x: number, y: number): boolean {
    return this.solid[this.cell(x, y)] === 0;
  }

  /** Closest walkable cell to a point, or -1. */
  private open(x: number, y: number): number {
    const c = this.cell(x, y);
    if (!this.solid[c]) return c;
    const cx = c % this.cols;
    const cy = (c / this.cols) | 0;
    for (let ring = 1; ring < 6; ring++) {
      let best = -1;
      let bestD = Infinity;
      for (let j = -ring; j <= ring; j++) {
        for (let i = -ring; i <= ring; i++) {
          if (Math.max(Math.abs(i), Math.abs(j)) !== ring) continue;
          const nx = cx + i;
          const ny = cy + j;
          if (nx < 0 || ny < 0 || nx >= this.cols || ny >= this.rows) continue;
          const k = ny * this.cols + nx;
          if (this.solid[k]) continue;
          const p = this.centre(k);
          const d = (p.x - x) ** 2 + (p.y - y) ** 2;
          if (d < bestD) {
            bestD = d;
            best = k;
          }
        }
      }
      if (best >= 0) return best;
    }
    return -1;
  }

  /** True when a straight walk between two points stays clear of bunkers. */
  walkable(x0: number, y0: number, x1: number, y1: number): boolean {
    const d = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.ceil(d / 0.2);
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      if (!this.free(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)) return false;
    }
    return true;
  }

  private push(cell: number, key: number): void {
    const { heap, keys } = this;
    let i = heap.length;
    heap.push(cell);
    keys.push(key);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (keys[p] <= key) break;
      heap[i] = heap[p];
      keys[i] = keys[p];
      i = p;
    }
    heap[i] = cell;
    keys[i] = key;
  }

  private pop(): number {
    const { heap, keys } = this;
    const top = heap[0];
    const cell = heap.pop()!;
    const key = keys.pop()!;
    const n = heap.length;
    if (n) {
      let i = 0;
      for (;;) {
        let c = i * 2 + 1;
        if (c >= n) break;
        if (c + 1 < n && keys[c + 1] < keys[c]) c++;
        if (keys[c] >= key) break;
        heap[i] = heap[c];
        keys[i] = keys[c];
        i = c;
      }
      heap[i] = cell;
      keys[i] = key;
    }
    return top;
  }

  /** Waypoints from one point to another, already straightened. Empty when unreachable. */
  path(x0: number, y0: number, x1: number, y1: number): Pt[] {
    const start = this.open(x0, y0);
    const goal = this.open(x1, y1);
    if (start < 0 || goal < 0) return [];
    if (start === goal) return [{ x: x1, y: y1 }];

    const { cols, rows, solid, cost, from, seen, closed } = this;
    const gen = ++this.gen;
    const gx = goal % cols;
    const gy = (goal / cols) | 0;
    const guess = (c: number) => {
      const dx = Math.abs((c % cols) - gx);
      const dy = Math.abs(((c / cols) | 0) - gy);
      return dx + dy - 0.586 * Math.min(dx, dy);
    };
    this.heap.length = 0;
    this.keys.length = 0;
    cost[start] = 0;
    seen[start] = gen;
    this.push(start, guess(start));

    while (this.heap.length) {
      const c = this.pop();
      if (closed[c] === gen) continue;
      closed[c] = gen;
      if (c === goal) break;
      const cx = c % cols;
      const cy = (c / cols) | 0;
      for (let j = -1; j <= 1; j++) {
        for (let i = -1; i <= 1; i++) {
          if (!i && !j) continue;
          const nx = cx + i;
          const ny = cy + j;
          if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
          const k = ny * cols + nx;
          if (solid[k] || closed[k] === gen) continue;
          if (i && j && (solid[cy * cols + nx] || solid[ny * cols + cx])) continue;
          const g = cost[c] + (i && j ? 1.414 : 1);
          if (seen[k] === gen && cost[k] <= g) continue;
          seen[k] = gen;
          cost[k] = g;
          from[k] = c;
          this.push(k, g + guess(k));
        }
      }
    }
    if (closed[goal] !== gen) return [];

    const cells: Pt[] = [];
    for (let c = goal; c !== start; c = from[c]) cells.push(this.centre(c));
    cells.reverse();

    const out: Pt[] = [];
    let ax = x0;
    let ay = y0;
    let i = 0;
    while (i < cells.length) {
      let j = i;
      while (j + 1 < cells.length && this.walkable(ax, ay, cells[j + 1].x, cells[j + 1].y)) j++;
      out.push(cells[j]);
      ax = cells[j].x;
      ay = cells[j].y;
      i = j + 1;
    }
    return out;
  }
}

const cache = new WeakMap<GameMap, Nav>();
export function navFor(map: GameMap): Nav {
  let nav = cache.get(map);
  if (!nav) cache.set(map, (nav = new Nav(map)));
  return nav;
}
