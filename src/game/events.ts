import type { GameMode } from "./modes";

/* ————————————————— دفتر رویدادهای بازیکن (Player events journal) —————————————————
   Every club event is recorded here forever: برد و باخت هر مسابقه، انصراف،
   قهرمانی تورنومنت، صندوق گنجینه، خرید فروشگاه، شارژ کیف پول و… .
   The profile screen reads this journal (تعداد برد/باخت + تایم‌لاین رویدادها)
   and the aggregate counters keep growing even after old entries rotate out. */

export type PlayerEventKind =
  | "match"      // نتیجهٔ یک مسابقهٔ کامل (برد/باخت/مساوی)
  | "forfeit"    // انصراف از میز (شمرده می‌شود باخت)
  | "tournament" // قهرمانی یا حضور در تورنومنت
  | "chest"      // صندوق مسیر گنجینهٔ روزانه
  | "shop"       // خرید از فروشگاه اقلام ظاهری
  | "deposit"    // شارژ بمب گلد (کارت‌به‌کارت / ترون)
  | "reward"     // پاداش‌های متفرقهٔ کلاب
  | "level";     // ارتقای سطح کلاب

export const GAME_FA: Record<string, string> = {
  hokm: "حکم کلاسیک",
  shelem: "شلم حرفه‌ای",
  spades: "حکم اسپیک",
  backgammon: "تخته نرد حرفه‌ای",
  football: "فوتبال انگشتی",
  paintball: "پینت‌بال",
  royale: "بمب رویال",
};

export interface PlayerEvent {
  id: string;
  ts: number;
  kind: PlayerEventKind;
  /** بازی مرتبط (برای رویدادهای مسابقه/تورنومنت) */
  game?: string;
  /** true = برد · false = باخت · undefined = بدون نتیجهٔ برد/باخت */
  won?: boolean;
  /** مساوی (فقط تخته نرد) */
  draw?: boolean;
  label: string;
  /** توضیح تکمیلی: نتیجه، رتبهٔ تورنومنت و… */
  detail?: string;
  /** بمب گلد جابجاشده: مثبت = دریافتی، منفی = هزینه */
  gold?: number;
}

export interface GameTally {
  played: number;
  wins: number;
  losses: number;
  draws: number;
}

export interface PlayerStats {
  wins: number;
  losses: number;
  draws: number;
  forfeits: number;
  played: number;
  perGame: Record<string, GameTally>;
  tournamentsWon: number;
  chestsOpened: number;
  shopBuys: number;
  deposits: number;
  /** بردِ متوالی فعلی و بهترین رکورد */
  streakCur: number;
  streakBest: number;
}

const KEY = "bombclub-events-v1";
const EVENTS_MAX = 120;

export interface EventsJournal {
  events: PlayerEvent[];
  stats: PlayerStats;
}

export const emptyStats = (): PlayerStats => ({
  wins: 0,
  losses: 0,
  draws: 0,
  forfeits: 0,
  played: 0,
  perGame: {},
  tournamentsWon: 0,
  chestsOpened: 0,
  shopBuys: 0,
  deposits: 0,
  streakCur: 0,
  streakBest: 0,
});

const num = (v: unknown, d = 0): number => (typeof v === "number" && isFinite(v) ? v : d);
const tally = (v: unknown): GameTally => {
  const t = (v ?? {}) as Partial<GameTally>;
  return { played: num(t.played), wins: num(t.wins), losses: num(t.losses), draws: num(t.draws) };
};

function sanitizeEvent(x: unknown): PlayerEvent | null {
  if (!x || typeof x !== "object") return null;
  const e = x as Partial<PlayerEvent>;
  if (typeof e.ts !== "number" || typeof e.label !== "string") return null;
  const kind = (["match", "forfeit", "tournament", "chest", "shop", "deposit", "reward", "level"] as const).find((k) => k === e.kind);
  if (!kind) return null;
  return {
    id: typeof e.id === "string" ? e.id : `e-${e.ts}-${Math.random().toString(36).slice(2, 6)}`,
    ts: e.ts,
    kind,
    game: typeof e.game === "string" ? e.game : undefined,
    won: typeof e.won === "boolean" ? e.won : undefined,
    draw: !!e.draw,
    label: e.label.slice(0, 90),
    detail: typeof e.detail === "string" ? e.detail.slice(0, 120) : undefined,
    gold: typeof e.gold === "number" && isFinite(e.gold) ? Math.round(e.gold * 100) / 100 : undefined,
  };
}

export function loadEvents(): EventsJournal {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { events: [], stats: emptyStats() };
    const p = JSON.parse(raw) as Partial<EventsJournal>;
    const s = (p.stats ?? {}) as Partial<PlayerStats>;
    const perGame: Record<string, GameTally> = {};
    for (const [k, v] of Object.entries((s.perGame ?? {}) as Record<string, unknown>)) {
      if (typeof k === "string") perGame[k] = tally(v);
    }
    return {
      events: Array.isArray(p.events) ? p.events.map(sanitizeEvent).filter((e): e is PlayerEvent => e !== null).slice(0, EVENTS_MAX) : [],
      stats: {
        wins: num(s.wins),
        losses: num(s.losses),
        draws: num(s.draws),
        forfeits: num(s.forfeits),
        played: num(s.played),
        perGame,
        tournamentsWon: num(s.tournamentsWon),
        chestsOpened: num(s.chestsOpened),
        shopBuys: num(s.shopBuys),
        deposits: num(s.deposits),
        streakCur: num(s.streakCur),
        streakBest: num(s.streakBest),
      },
    };
  } catch {
    return { events: [], stats: emptyStats() };
  }
}

export function saveEvents(j: EventsJournal) {
  try {
    localStorage.setItem(KEY, JSON.stringify(j));
  } catch {
    /* noop */
  }
}

let seq = 0;
const uid = () => `e-${Date.now().toString(36)}-${(seq++).toString(36)}`;

/** append a raw event and update the aggregate counters */
function pushEvent(j: EventsJournal, e: Omit<PlayerEvent, "id">): EventsJournal {
  const event: PlayerEvent = { ...e, id: uid() };
  const next: EventsJournal = { events: [event, ...j.events].slice(0, EVENTS_MAX), stats: { ...j.stats } };
  const st = next.stats;
  if (e.kind === "match" || e.kind === "forfeit") {
    st.played += 1;
    if (e.draw) st.draws += 1;
    else if (e.won) st.wins += 1;
    else st.losses += 1;
    if (e.kind === "forfeit") st.forfeits += 1;
    if (e.game) {
      const t = st.perGame[e.game] ?? { played: 0, wins: 0, losses: 0, draws: 0 };
      st.perGame[e.game] = {
        played: t.played + 1,
        wins: t.wins + (e.won && !e.draw ? 1 : 0),
        losses: t.losses + (!e.won && !e.draw ? 1 : 0),
        draws: t.draws + (e.draw ? 1 : 0),
      };
    }
    if (e.draw) {
      st.streakCur = 0;
    } else if (e.won) {
      st.streakCur += 1;
      st.streakBest = Math.max(st.streakBest, st.streakCur);
    } else {
      st.streakCur = 0;
    }
  } else if (e.kind === "tournament") {
    if (e.won) st.tournamentsWon += 1;
  } else if (e.kind === "chest") {
    st.chestsOpened += 1;
  } else if (e.kind === "shop") {
    st.shopBuys += 1;
  } else if (e.kind === "deposit") {
    st.deposits += 1;
  }
  return next;
}

export interface MatchRecordInput {
  game: GameMode | "football" | string;
  won: boolean;
  draw?: boolean;
  forfeit?: boolean;
  /** نتیجهٔ نهایی برای نمایش */
  us?: number;
  them?: number;
  hands?: number;
  online?: boolean;
  tournament?: boolean;
}

/** یک مسابقهٔ کامل ثبت شد — برد یا باخت در پروفایل ثبت می‌شود */
export function recordMatch(j: EventsJournal, m: MatchRecordInput): EventsJournal {
  const g = GAME_FA[m.game] ?? m.game;
  const res = m.draw ? "مساوی" : m.won ? "برد" : "باخت";
  const parts = [g];
  if (m.us !== undefined || m.them !== undefined) parts.push(`${m.us ?? 0}–${m.them ?? 0}`);
  if (m.hands) parts.push(`${m.hands} دست`);
  if (m.online) parts.push("آنلاین");
  if (m.tournament) parts.push("تورنومنت");
  return pushEvent(j, {
    ts: Date.now(),
    kind: m.forfeit ? "forfeit" : "match",
    game: m.game,
    won: m.draw ? undefined : m.won,
    draw: !!m.draw,
    label: `${res} در ${parts.join(" · ")}`,
    detail: m.forfeit ? "انصراف از میز — شمرده شد باخت" : undefined,
  });
}

/** رویداد عمومی: قهرمانی تورنومنت، صندوق، خرید، شارژ و… */
export function recordEvent(j: EventsJournal, e: Omit<PlayerEvent, "id" | "ts"> & { ts?: number }): EventsJournal {
  return pushEvent(j, { ...e, ts: e.ts ?? Date.now() } as Omit<PlayerEvent, "id">);
}

/** درصد برد (۰ تا ۱۰۰) */
export const winRateOf = (s: PlayerStats): number => {
  const decided = s.wins + s.losses;
  return decided ? Math.round((s.wins / decided) * 100) : 0;
};
