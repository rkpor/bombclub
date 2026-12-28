/**
 * Shared tuning values. Everything under src/game is isomorphic: the server runs it
 * as the authority, the browser runs the same code for prediction and the home-screen match.
 */

export const TICK_HZ = 30;
export const TICK_MS = 1000 / TICK_HZ;
export const DT = 1 / TICK_HZ;
/** A network snapshot goes out every N simulation ticks. */
export const SNAP_EVERY = 2;

export const PLAYER_R = 0.45;
export const BULLET_R = 0.2;
export const RUN_SPEED = 5.4;
export const FIRING_SLOWDOWN = 0.8;
export const MAX_HP = 5;
export const TEAM_SIZE = 4;

/**
 * v81 — پل تنظیمات پنل مدیریت (استودیو به‌روزرسانی) به موتور مسابقه.
 * سرور همان پیش‌فرض‌ها را می‌ماند؛ مرورگر در شروع هر نسخه از lib/tune پرش می‌کند.
 * همهٔ مقادیر ضریب/عدد خالص‌اند تا هیچ حالت فیزیکی غیرممکن نشود.
 */
export const PB_TUNE = {
  /** ضریب سرعت دویدن (۱ = استاندارد) */
  speed: 1,
  /** جان هر بازیکن */
  hp: 5,
  /** تیک‌های تولد دوباره — پیش‌فرض ۳ ثانیه × ۳۰ تیک */
  respawnTicks: 90,
  /** تیک‌های کول‌داون نارنجک — پیش‌فرض ۱۰ ثانیه × ۳۰ تیک */
  nadeTicks: 300,
  /** ضریب پهنای رنگ‌پاش */
  splat: 1,
  /** کمک نشانه‌گیری لمسی (۰..۱) */
  assist: 0.4,
  /** پایهٔ مهارت ربات‌های رنک‌دار (۰.۲۵..۰.۹۵) */
  skill: 0.52,
};

/** Edge of one ownership cell on the paint grid, in metres. */
export const CELL = 0.5;
export const CELL_AREA = CELL * CELL;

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

/** The three paints. Index 0 and 1 are the teams, index 2 is the neutral paint. */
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
  turf: {
    id: "turf",
    name: "تصرف زمین",
    goal: "زمین بیشتری را رنگ کنید",
    seconds: 150,
    target: 0,
  },
  hunt: {
    id: "hunt",
    name: "حذفی",
    goal: "زودتر به ۴۰ حذف برسید",
    seconds: 180,
    target: 40,
  },
};

export interface MarkerSpec {
  id: MarkerId;
  name: string;
  blurb: string;
  /** Ticks between two shots. */
  rate: number;
  mag: number;
  /** Ticks. */
  reload: number;
  range: number;
  speed: number;
  /** Largest deviation from the aim line, radians. */
  spread: number;
  dmg: number;
  /** Paint radius on impact, metres. */
  splat: number;
}

export const MARKER_LIST: MarkerSpec[] = [
  {
    id: "classic",
    name: "کلاسیک",
    blurb: "متعادل و دقیق",
    rate: 5,
    mag: 24,
    reload: 40,
    range: 13,
    speed: 22,
    spread: 0.03,
    dmg: 3,
    splat: 0.92,
  },
  {
    id: "rapid",
    name: "رگبار",
    blurb: "تند، برای نزدیک",
    rate: 3,
    mag: 40,
    reload: 50,
    range: 11,
    speed: 20,
    spread: 0.075,
    dmg: 2,
    splat: 0.72,
  },
  {
    id: "pump",
    name: "تک‌تیر",
    blurb: "دور، دو تیر یک حذف",
    rate: 34,
    mag: 8,
    reload: 50,
    range: 18,
    speed: 30,
    spread: 0,
    dmg: 5,
    splat: 1.5,
  },
];

export const MARKERS = Object.fromEntries(MARKER_LIST.map((m) => [m.id, m])) as Record<
  MarkerId,
  MarkerSpec
>;

export const markerIndex = (id: MarkerId) => MARKER_LIST.findIndex((m) => m.id === id);
export const isMarker = (v: unknown): v is MarkerId => typeof v === "string" && v in MARKERS;
export const isMode = (v: unknown): v is ModeId => v === "turf" || v === "hunt";

/** Quick phrases players can shout during a match. */
export const PHRASES = ["حمله!", "کمک!", "ایول!", "مراقب باش!", "بریم وسط!", "ببخشید!"];

/** XP needed to reach a level: 0, 200, 600, 1200, 2000, … */
export const xpForLevel = (level: number) => (200 * (level - 1) * level) / 2;

export function levelOf(xp: number): number {
  let level = 1;
  while (xp >= xpForLevel(level + 1)) level++;
  return level;
}

const TITLES: [number, string][] = [
  [22, "افسانه"],
  [15, "استاد رنگ"],
  [10, "قلم‌مو"],
  [6, "نشانه‌گیر"],
  [3, "رنگ‌پاش"],
  [1, "تازه‌وارد"],
];
export const titleOf = (level: number) => TITLES.find(([min]) => level >= min)![1];

export const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

/** Signed shortest turn from a to b. */
export function angleTo(a: number, b: number): number {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  else if (d < -Math.PI) d += Math.PI * 2;
  return d;
}
