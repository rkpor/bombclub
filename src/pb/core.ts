/**
 * v79 — پینت‌بال بمب کلاب — هستهٔ بازی (core)
 * ─────────────────────────────────────────────
 * پرت اختصاصی موتور پینت‌بال تلگرام (telegram-multiplayer-paintball-game) برای اجرای
 * کاملاً محلی داخل BombClub: ثابت‌ها، زمین‌ها، فیزیک، مسیریابی ربات‌ها و شبیه‌سازی
 * بازیکن — همه با همان حس‌وحال اصلی (زمین ۲۴×۳۸ متری، سنگرهای بادی، رنگ‌پاشی زمین).
 * هیچ وابستگی شبکه‌ای ندارد؛ کل مسابقه در همین حافظه شبیه‌سازی می‌شود.
 */

export const TICK_HZ = 30;
export const TICK_MS = 1000 / TICK_HZ;
export const DT = 1 / TICK_HZ;

export const PLAYER_R = 0.45;
export const BULLET_R = 0.2;
export const RUN_SPEED = 5.4;
export const FIRING_SLOWDOWN = 0.8;
export const MAX_HP = 5;
export const TEAM_SIZE = 4;

/** ضلع خانهٔ مالکیت زمین، متر */
export const CELL = 0.5;

export const RESPAWN_TICKS = 3 * TICK_HZ;
export const PROTECT_TICKS = 2 * TICK_HZ;
export const REGEN_DELAY = 5 * TICK_HZ;
export const REGEN_EVERY = 20;

export const NADE_COOLDOWN = 10 * TICK_HZ;
export const NADE_FIRST = 3 * TICK_HZ;
export const NADE_FLIGHT = 20;
export const NADE_RADIUS = 2.9;
export const NADE_THROW = 7;

export const PICKUP_FIRST = 8 * TICK_HZ;
export const PICKUP_EVERY = 14 * TICK_HZ;

export type Team = 0 | 1;
export type ModeId = "turf" | "hunt";
export type MarkerId = "classic" | "rapid" | "pump";

export const BTN_FIRE = 1;
export const BTN_NADE = 2;
export const BTN_RELOAD = 4;

export const BUFF_NONE = 0;
export const BUFF_RAPID = 1;
export const BUFF_TRIPLE = 2;
export const BUFF_SHIELD = 3;

/** سه رنگ رنگ‌پاش — تیم ۰ و ۱ و خنثی */
export const PAINT = ["#ff9a00", "#04b5ab", "#e3174f"] as const;
export const INK = "#1c1a33";
export const CHALK = "#f5f7f6";

export const TEAMS: { name: string; color: string }[] = [
  { name: "زعفرانی", color: PAINT[0] },
  { name: "فیروزه‌ای", color: PAINT[1] },
];

export interface ModeSpec {
  id: ModeId;
  name: string;
  goal: string;
  seconds: number;
  target: number;
}

export const MODES: Record<ModeId, ModeSpec> = {
  turf: { id: "turf", name: "تصرف زمین", goal: "زمین بیشتری را رنگ کنید", seconds: 150, target: 0 },
  hunt: { id: "hunt", name: "حذفی", goal: "زودتر به ۴۰ حذف برسید", seconds: 180, target: 40 },
};

export interface MarkerSpec {
  id: MarkerId;
  name: string;
  blurb: string;
  rate: number;
  mag: number;
  reload: number;
  range: number;
  speed: number;
  spread: number;
  dmg: number;
  splat: number;
}

export const MARKER_LIST: MarkerSpec[] = [
  { id: "classic", name: "کلاسیک", blurb: "متعادل و دقیق", rate: 5, mag: 24, reload: 40, range: 13, speed: 22, spread: 0.03, dmg: 3, splat: 0.92 },
  { id: "rapid", name: "رگبار", blurb: "تند، برای نزدیک", rate: 3, mag: 40, reload: 50, range: 11, speed: 20, spread: 0.075, dmg: 2, splat: 0.72 },
  { id: "pump", name: "تک‌تیر", blurb: "دور، دو تیر یک حذف", rate: 34, mag: 8, reload: 50, range: 18, speed: 30, spread: 0, dmg: 5, splat: 1.5 },
];

export const markerIndex = (id: MarkerId): number => MARKER_LIST.findIndex((m) => m.id === id);
export const isMode = (v: unknown): v is ModeId => v === "turf" || v === "hunt";
export const isMarker = (v: unknown): v is MarkerId => typeof v === "string" && (v === "classic" || v === "rapid" || v === "pump");

export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

/** کوتاه‌ترین چرخش از a به b */
export function angleTo(a: number, b: number): number {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  else if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/* ————— rng ————— */
export type Rng = () => number;

export function mulberry(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** هش بی‌حافظه به [۰,۱) — پراکندگی شلیک از (بازیکن، دستور) مشتق می‌شود */
export function hash01(a: number, b: number, c = 0): number {
  let h = Math.imul(a | 0, 0x9e3779b1) ^ Math.imul(b | 0, 0x85ebca6b) ^ Math.imul(c | 0, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/* ————— زمین‌ها — میدان‌های اسپیدبال با سنگر بادی و تقارن ۱۸۰ درجه ————— */
export type MapId = "meydan" | "sara" | "bagh";
export type BunkerKind = "can" | "brick" | "dorito" | "snake" | "pool";

export interface Pt {
  x: number;
  y: number;
}

export interface Bunker {
  kind: BunkerKind;
  x: number;
  y: number;
  r: number;
  h: number;
  pts: number[] | null;
}

export interface GameMap {
  id: MapId;
  name: string;
  w: number;
  h: number;
  bunkers: Bunker[];
  spawns: [Pt[], Pt[]];
  pickups: Pt[];
}

const W = 24;
const H = 38;
export const FIELD_W = W;
export const FIELD_H = H;

const can = (x: number, y: number, r = 0.85, h = 1.45): Bunker => ({ kind: "can", x, y, r, h, pts: null });
const pool = (x: number, y: number, r: number, h: number): Bunker => ({ kind: "pool", x, y, r, h, pts: null });

function poly(kind: BunkerKind, x: number, y: number, local: Pt[], deg: number, h: number): Bunker {
  const a = (deg * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const pts: number[] = [];
  let r = 0;
  for (const p of local) {
    pts.push(x + p.x * c - p.y * s, y + p.x * s + p.y * c);
    r = Math.max(r, Math.hypot(p.x, p.y));
  }
  return { kind, x, y, r, h, pts };
}

function box(kind: BunkerKind, x: number, y: number, w: number, d: number, deg = 0, h = 1.35): Bunker {
  const a = w / 2;
  const b = d / 2;
  return poly(kind, x, y, [
    { x: -a, y: -b },
    { x: a, y: -b },
    { x: a, y: b },
    { x: -a, y: b },
  ], deg, h);
}

const brick = (x: number, y: number, w: number, d = 0.95, deg = 0): Bunker => box("brick", x, y, w, d, deg);
const snake = (x: number, y: number, len: number, deg = 0): Bunker => box("snake", x, y, len, 0.85, deg, 0.95);

function dorito(x: number, y: number, size: number, deg = 0): Bunker {
  const tri = [90, 210, 330].map((d) => ({
    x: Math.cos((d * Math.PI) / 180) * size,
    y: Math.sin((d * Math.PI) / 180) * size,
  }));
  return poly("dorito", x, y, tri, deg, 1.7);
}

const flip = (b: Bunker): Bunker => ({
  ...b,
  x: W - b.x,
  y: H - b.y,
  pts: b.pts ? b.pts.map((v, i) => (i % 2 ? H - v : W - v)) : null,
});

const flipPt = (p: Pt): Pt => ({ x: W - p.x, y: H - p.y });

function field(id: MapId, name: string, half: Bunker[], centre: Bunker[], halfPickups: Pt[]): GameMap {
  const home: Pt[] = [
    { x: 4.6, y: 1.9 },
    { x: 9.5, y: 1.9 },
    { x: 14.5, y: 1.9 },
    { x: 19.4, y: 1.9 },
  ];
  return {
    id,
    name,
    w: W,
    h: H,
    bunkers: [...half, ...half.map(flip), ...centre],
    spawns: [home, home.map(flipPt)],
    pickups: [...halfPickups, ...halfPickups.map(flipPt)],
  };
}

export const MAPS: Record<MapId, GameMap> = {
  /* اسپیدبال کلاسیک: مار از یک سمت، دولاچه از سمت دیگر، ضربدر وسط */
  meydan: field(
    "meydan",
    "میدان",
    [
      brick(12, 6.2, 3.4),
      can(6.4, 7.6),
      can(18.4, 8.2),
      dorito(21, 12.2, 1.2, 90),
      snake(2.7, 13.4, 6.4, 90),
      brick(8.4, 12.4, 2.6, 0.95, -28),
      can(14.6, 12, 0.95),
      dorito(18, 15.6, 1.3, 30),
      brick(6.6, 17, 0.95, 2.3),
    ],
    [brick(12, 19, 4.3, 0.85, 45), brick(12, 19, 4.3, 0.85, -45)],
    [
      { x: 2.4, y: 19 },
      { x: 12.2, y: 15.2 },
    ],
  ),
  /* کاروانسرا: چهار دیوار گوشه‌ای دور یک حیاط با استخر وسط */
  sara: field(
    "sara",
    "کاروانسرا",
    [
      brick(6.2, 6.4, 2.8, 0.95, 18),
      brick(17.8, 6.4, 2.8, 0.95, -18),
      can(12, 5.8, 0.8),
      can(3, 10.8),
      can(21, 10.8),
      brick(12, 10, 3),
      brick(8, 14, 3.5),
      brick(6.72, 15.95, 0.95, 2.6),
      brick(16, 14, 3.5),
      brick(17.28, 15.95, 0.95, 2.6),
      dorito(3, 17.2, 1.1, 0),
    ],
    [pool(12, 19, 1.5, 0.8)],
    [
      { x: 9, y: 17 },
      { x: 3, y: 14.2 },
    ],
  ),
  /* چهارباغ: پرچین روی محورها، درخت‌های گرد در چهار قطعه */
  bagh: field(
    "bagh",
    "چهارباغ",
    [
      brick(7.6, 6.4, 3),
      brick(16.4, 6.4, 3),
      snake(12, 12, 5.6, 90),
      can(3, 9.8, 0.75),
      can(21, 9.8, 0.75),
      can(6.8, 11.4, 0.85),
      can(17.2, 11.4, 0.85),
      can(9, 15.6, 0.65),
      can(15, 15.6, 0.65),
      dorito(20.2, 15, 1.15, 180),
      can(4, 14.6, 0.75),
      snake(5.2, 19, 5, 0),
    ],
    [box("pool", 12, 19, 2.7, 2.7, 45, 0.8)],
    [
      { x: 8.9, y: 19 },
      { x: 12, y: 7.4 },
    ],
  ),
};

export const PLAY_MAPS: MapId[] = ["meydan", "sara", "bagh"];
export const isMap = (v: unknown): v is MapId => typeof v === "string" && v in MAPS;

/* ————— فیزیک ————— */

/** بیرون‌دادن دایره از هر سنگری که لمس می‌کند + نگه‌داشتن داخل زمین */
export function pushOut(o: Pt, r: number, map: GameMap): void {
  for (let pass = 0; pass < 2; pass++) {
    for (const b of map.bunkers) {
      const dx = o.x - b.x;
      const dy = o.y - b.y;
      const reach = b.r + r;
      const d2 = dx * dx + dy * dy;
      if (d2 >= reach * reach) continue;
      if (b.pts) pushOutPoly(o, r, b.pts);
      else {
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

/** آیا دایره‌ای در این نقطه با سنگر یا لبهٔ زمین برخورد دارد */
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
  t: number;
  nx: number;
  ny: number;
  b: number;
}

/** اولین برخورد گلوله از (x0,y0) تا (x1,y1) */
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

export const canSee = (a: Pt, b: Pt, map: GameMap): boolean => rayMap(a.x, a.y, b.x, b.y, map) === null;

/** کسر ورود پاره‌خط به دایره، یا -۱ */
export function segCircle(x0: number, y0: number, x1: number, y1: number, cx: number, cy: number, r: number): number {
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

/* ————— گرید رنگ — بازدید همهٔ خانه‌های داخل دایره ————— */
export function eachCell(
  cols: number,
  rows: number,
  x: number,
  y: number,
  r: number,
  visit: (index: number) => void,
): void {
  const c0 = Math.max(0, Math.floor((x - r) / CELL));
  const c1 = Math.min(cols - 1, Math.floor((x + r) / CELL));
  const r0 = Math.max(0, Math.floor((y - r) / CELL));
  const r1 = Math.min(rows - 1, Math.floor((y + r) / CELL));
  for (let j = r0; j <= r1; j++) {
    const dy = (j + 0.5) * CELL - y;
    for (let i = c0; i <= c1; i++) {
      const dx = (i + 0.5) * CELL - x;
      if (dx * dx + dy * dy <= r * r) visit(j * cols + i);
    }
  }
}

/* ————— مسیریابی ربات — A* گریدی با گام نیم‌متری ————— */
const STEP = 0.5;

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
    const cell = heap.pop() as number;
    const key = keys.pop() as number;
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

  /** مسیر صاف‌شده از یک نقطه به نقطهٔ دیگر؛ خالی یعنی نرسیدنی */
  path(x0: number, y0: number, x1: number, y1: number): Pt[] {
    const start = this.open(x0, y0);
    const goal = this.open(x1, y1);
    if (start < 0 || goal < 0) return [];
    if (start === goal) return [{ x: x1, y: y1 }];

    const { cols, rows, solid, cost, from, seen, closed } = this;
    const gen = ++this.gen;
    const gx = goal % cols;
    const gy = (goal / cols) | 0;
    const guess = (c: number): number => {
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

/* ————— شبیه‌سازی بازیکن — یک تیک کامل ————— */
export interface Cmd {
  s: number;
  mx: number;
  my: number;
  a: number;
  b: number;
}

export interface Sim {
  x: number;
  y: number;
  vx: number;
  vy: number;
  a: number;
  ammo: number;
  cd: number;
  rl: number;
  nd: number;
  bf: number;
  bt: number;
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
    s.nd = NADE_COOLDOWN;
    if (out) out.nade = true;
  }

  let mx = c.mx / 100;
  let my = c.my / 100;
  const len = Math.sqrt(mx * mx + my * my);
  if (len > 1) {
    mx /= len;
    my /= len;
  }
  const speed = firing ? RUN_SPEED * FIRING_SLOWDOWN : RUN_SPEED;
  s.vx += (mx * speed - s.vx) * 0.38;
  s.vy += (my * speed - s.vy) * 0.38;
  s.x += s.vx * DT;
  s.y += s.vy * DT;
  pushOut(s, PLAYER_R, map);
}
