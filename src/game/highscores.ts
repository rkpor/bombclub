import { GameMode } from "./modes";

export interface ScoreEntry {
  mode: GameMode;
  name: string;
  score: number;
  won: boolean;
  us: number;
  them: number;
  hands: number;
  secs: number;
  ts: number;
}

const KEY = "hokm3d-scores-v2";
const NAME_KEY = "hokm3d-name";
const MAX_PER_MODE = 10;

const num = (v: unknown, d = 0): number => (typeof v === "number" && isFinite(v) ? v : d);
const VALID_MODES: GameMode[] = ["hokm", "spades", "shelem", "backgammon"];

function sanitize(raw: unknown): ScoreEntry | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.score !== "number") return null;
  // entries of removed games (or corrupted ones) are dropped, not re-labelled
  if (!VALID_MODES.includes(r.mode as GameMode)) return null;
  const mode = r.mode as GameMode;
  return {
    mode,
    name: typeof r.name === "string" && r.name.trim() ? r.name.slice(0, 14) : "بازیکن",
    score: num(r.score),
    won: !!r.won,
    us: num(r.us),
    them: num(r.them),
    hands: num(r.hands),
    secs: num(r.secs),
    ts: num(r.ts, Date.now()),
  };
}

export function loadScores(mode?: GameMode): ScoreEntry[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const list = JSON.parse(raw);
    if (!Array.isArray(list)) return [];
    const all = list.map(sanitize).filter((e): e is ScoreEntry => e !== null);
    return mode ? all.filter((e) => e.mode === mode) : all;
  } catch {
    return [];
  }
}

/** Adds a result, keeps top 10 per mode, returns the mode's sorted list + rank of the new entry (-1 if dropped). */
export function addScore(entry: ScoreEntry): { list: ScoreEntry[]; rank: number } {
  const all = loadScores();
  const others = all.filter((e) => e.mode !== entry.mode);
  const sameMode = [...all.filter((e) => e.mode === entry.mode), entry]
    .sort((a, b) => b.score - a.score || b.ts - a.ts)
    .slice(0, MAX_PER_MODE);
  logHistory({ mode: entry.mode, won: entry.won, score: entry.score, us: entry.us, them: entry.them, hands: entry.hands, secs: entry.secs, ts: entry.ts });
  const rank = sameMode.indexOf(entry);
  const next = [...others, ...sameMode].sort((a, b) => b.score - a.score || b.ts - a.ts);
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* storage unavailable – game still works */
  }
  return { list: sameMode, rank };
}

export function clearScores(mode?: GameMode): ScoreEntry[] {
  try {
    if (!mode) {
      localStorage.removeItem(KEY);
      return [];
    }
    const kept = loadScores().filter((e) => e.mode !== mode);
    localStorage.setItem(KEY, JSON.stringify(kept));
    return kept;
  } catch {
    return [];
  }
}

export function scoreStats(list: ScoreEntry[]): { wins: number; total: number; best: number } {
  return {
    wins: list.filter((s) => s.won).length,
    total: list.length,
    best: list.reduce((m, s) => Math.max(m, s.score), 0),
  };
}

export function loadName(): string {
  try {
    return (localStorage.getItem(NAME_KEY) || "").slice(0, 14);
  } catch {
    return "";
  }
}

export function saveName(name: string) {
  try {
    localStorage.setItem(NAME_KEY, name);
  } catch {
    /* noop */
  }
}

/* ————— Match history (last 60 results, incl. forfeits) for the profile chart ————— */
export interface HistoryEntry {
  mode: GameMode;
  won: boolean;
  score: number;
  us: number;
  them: number;
  hands: number;
  secs: number;
  ts: number;
  forfeited?: boolean;
}

const HIST_KEY = "bombclub-history-v1";
const HIST_MAX = 60;

export function loadHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(HIST_KEY);
    const list = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(list) ? (list as HistoryEntry[]) : [];
  } catch {
    return [];
  }
}

export function logHistory(e: HistoryEntry): HistoryEntry[] {
  const next = [e, ...loadHistory()].slice(0, HIST_MAX);
  try {
    localStorage.setItem(HIST_KEY, JSON.stringify(next));
  } catch {
    /* noop */
  }
  return next;
}

/** Leaving a table mid-match counts as a loss (recorded in the profile, not the high-score table). */
export function recordForfeit(mode: GameMode, score: number, hands: number, secs: number) {
  return logHistory({ mode, won: false, score, us: 0, them: 1, hands, secs, ts: Date.now(), forfeited: true });
}
