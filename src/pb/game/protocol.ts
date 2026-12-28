import type { MarkerId, ModeId, Team } from "./config";
import type { MapId } from "./maps";

/**
 * Wire format. Positions travel as integer centimetres, angles as integer milliradians,
 * time as simulation ticks.
 */

export type GamePhase = "ready" | "live" | "over";

export const IMPACT_GROUND = 0;
export const IMPACT_WALL = 1;
export const IMPACT_PLAYER = 2;

export type Ev =
  /** Ball fired: tick, ball, owner, x, y, angle, marker, command seq, seed */
  | ["b", number, number, number, number, number, number, number, number, number]
  /** Ball ended: tick, ball, x, y, impact kind, wall normal angle or victim id */
  | ["x", number, number, number, number, number, number]
  /** Paint landed: tick, x, y, radius, team, seed, owner */
  | ["p", number, number, number, number, Team, number, number]
  /** Player hit: tick, victim, attacker, damage (0 = absorbed), hp left */
  | ["h", number, number, number, number, number]
  /** Player eliminated: tick, victim, attacker, weapon (marker index, 3 = grenade), streak */
  | ["k", number, number, number, number, number]
  /** Player spawned: tick, player, x, y */
  | ["r", number, number, number, number]
  /** Grenade thrown: tick, id, owner, x0, y0, x1, y1 */
  | ["n", number, number, number, number, number, number, number]
  /** Grenade burst: tick, id, x, y, team */
  | ["o", number, number, number, number, Team]
  /** Pickup appeared: tick, slot, kind */
  | ["u", number, number, number]
  /** Pickup taken: tick, slot, player, kind */
  | ["t", number, number, number, number]
  /** Phase change: tick, phase, tick at which it ends */
  | ["g", number, GamePhase, number]
  /** Quick phrase: tick, player, phrase */
  | ["s", number, number, number];

export const F_ALIVE = 1;
export const F_SAFE = 2;
export const F_SHIELD = 4;
export const F_RAPID = 8;
export const F_TRIPLE = 16;
export const F_RELOAD = 32;
/** The marker index sits in the two bits above the flags. */
export const F_MARKER = 6;

/** id, x, y, angle, hp, flags */
export type PlayerRow = [number, number, number, number, number, number];

/** ack, x, y, vx, vy, ammo, cd, reload, grenade, buff, buffTicks, hp, alive, respawnAt, marker, shield */
export type MeRow = number[];

export interface RosterRow {
  i: number;
  n: string;
  t: Team;
  /** 1 for robots. */
  b: 0 | 1;
  lv: number;
  ph: string | null;
}

export interface FullMsg {
  k: "full";
  /** Identifies the round, so a reconnect can be told from a new one. */
  rid: string;
  /** Watching instead of playing: `me` is 0 and there is no local player. */
  spec: boolean;
  /** This seat runs the room: it may end a round early. */
  host: boolean;
  code: string;
  pub: boolean;
  mode: ModeId;
  map: MapId;
  gp: GamePhase;
  n: number;
  ends: number;
  me: number;
  /** Last command sequence the server has from this player. */
  sq: number;
  ros: RosterRow[];
  grid: string;
  pk: number[];
  sc: [number, number];
  cv: [number, number];
}

export interface SnapMsg {
  k: "s";
  n: number;
  p: PlayerRow[];
  e: Ev[];
  m: MeRow;
  sc: [number, number];
  cv: [number, number];
}

export interface RosterMsg {
  k: "ros";
  ros: RosterRow[];
}

export interface LobbySeat {
  id: number;
  name: string;
  photo: string | null;
  team: Team;
  level: number;
  marker: MarkerId;
  host: boolean;
  on: boolean;
  /** Watching from above instead of playing. */
  spec: boolean;
}

export interface Standing {
  id: number;
  name: string;
  pts: number;
}

export interface TournamentInfo {
  rounds: number;
  round: number;
  standings: Standing[];
}

export interface LobbyMsg {
  k: "lob";
  code: string;
  you: number;
  mode: ModeId;
  map: MapId;
  fill: boolean;
  seats: LobbySeat[];
  tournament: TournamentInfo | null;
}

export interface ResultRow {
  id: number;
  name: string;
  team: Team;
  bot: boolean;
  photo: string | null;
  kills: number;
  deaths: number;
  painted: number;
  mvp: boolean;
}

export interface EndMsg {
  k: "end";
  code: string;
  pub: boolean;
  mode: ModeId;
  map: MapId;
  win: Team | -1;
  sc: [number, number];
  cv: [number, number];
  rows: ResultRow[];
  me: number;
  xp: number;
  gain: number;
  /** Milliseconds until the next round (public) or the lobby (private). */
  next: number;
  tournament: TournamentInfo | null;
  /** Player id of the tournament champion, on the last round. */
  champion: number | null;
}

export interface ByeMsg {
  k: "bye";
  why: "afk" | "closed" | "moved";
}

export type ServerMsg = FullMsg | SnapMsg | RosterMsg | LobbyMsg | EndMsg | ByeMsg;

export const cm = (v: number) => Math.round(v * 100);
export const mrad = (v: number) => {
  const tau = Math.PI * 2;
  return Math.round((v - tau * Math.round(v / tau)) * 1000);
};

const GLYPH = ".ab";

/** Run-length encoded ownership grid, e.g. "120.3a5b". */
export function packGrid(grid: Uint8Array): string {
  let out = "";
  let i = 0;
  while (i < grid.length) {
    const v = grid[i];
    let n = 1;
    while (i + n < grid.length && grid[i + n] === v) n++;
    out += n + GLYPH[v];
    i += n;
  }
  return out;
}

export function unpackGrid(text: string, size: number): Uint8Array {
  const grid = new Uint8Array(size);
  let i = 0;
  for (const m of text.matchAll(/(\d+)([.ab])/g)) {
    const n = Number(m[1]);
    grid.fill(GLYPH.indexOf(m[2]), i, i + n);
    i += n;
  }
  return grid;
}
