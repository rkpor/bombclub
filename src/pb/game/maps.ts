/**
 * Arenas are speedball fields: inflatable bunkers, 180° rotational symmetry so both teams
 * get exactly the same field. Team 0 defends y = 0, team 1 defends y = H.
 */

export type MapId = "meydan" | "sara" | "bagh" | "stage";
export type BunkerKind = "can" | "brick" | "dorito" | "snake" | "pool";

export interface Pt {
  x: number;
  y: number;
}

export interface Bunker {
  kind: BunkerKind;
  x: number;
  y: number;
  /** Radius for round bunkers, bounding radius for polygons. */
  r: number;
  /** Height in metres, only used for drawing. */
  h: number;
  /** Convex, counter-clockwise, flat [x, y, …]. Null for round bunkers. */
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
/** Every arena has the same footprint, so views can rely on it. */
export const FIELD_W = W;
export const FIELD_H = H;

const can = (x: number, y: number, r = 0.85, h = 1.45): Bunker => ({
  kind: "can",
  x,
  y,
  r,
  h,
  pts: null,
});

const pool = (x: number, y: number, r: number, h: number): Bunker => ({
  kind: "pool",
  x,
  y,
  r,
  h,
  pts: null,
});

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
  return poly(
    kind,
    x,
    y,
    [
      { x: -a, y: -b },
      { x: a, y: -b },
      { x: a, y: b },
      { x: -a, y: b },
    ],
    deg,
    h,
  );
}

const brick = (x: number, y: number, w: number, d = 0.95, deg = 0) => box("brick", x, y, w, d, deg);
const snake = (x: number, y: number, len: number, deg = 0) =>
  box("snake", x, y, len, 0.85, deg, 0.95);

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
  // Classic speedball: a snake down one side, doritos down the other, an X on the fifty.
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

  // Caravanserai: four corner walls around a courtyard with a pool in the middle.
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

  // Four-part garden: hedges on the axes, round trees in the quarters.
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

  // Home screen only: the middle stays open because the logo is painted there.
  stage: field(
    "stage",
    "صحنه",
    [
      can(6, 13.4),
      brick(12, 12.4, 3, 0.95, 0),
      can(18, 13.4),
      dorito(3, 18.4, 1.15, 0),
      snake(4.6, 8, 5, 90),
      brick(18.6, 7.6, 2.8, 0.95, 24),
    ],
    [],
    [],
  ),
};

export const PLAY_MAPS: MapId[] = ["meydan", "sara", "bagh"];
export const isPlayMap = (v: unknown): v is MapId => PLAY_MAPS.includes(v as MapId);
