/* ————————————————— BombClub Tournament Engine (سیستم تورنومنت) —————————————————
   A fully admin-managed tournament system with BombBot supervision (تیک قرمز):

   · مدیر یکی از بازی‌های مجموعه را به تورنومنت اختصاص می‌دهد
   · تعداد ظرفیت عضویت (۴ / ۸ / ۱۶ نفر) در پنل مدیریت قابل تغییر است
   · زمان شروع به‌دلخواه مدیر تنظیم می‌شود (یا «شروع فوری»)
   · صندوقچهٔ جایزه فقط در دسترس مدیر است و می‌تواند بمب گلد + اقلام فروشگاه باشد
   · وقتی تورنومنت فعال می‌شود در صفحهٔ اصلی یک بلیط ظاهر می‌شود؛ ورود به لابی
     فقط با بلیط ممکن است (هر بازیکن یک بلیط برای هر تورنومنت)
   · کاربران به لابی عضو می‌شوند و ربات‌ها لابی را زنده نگه می‌دارند
   · بعد از شروع، براکت راند‌به‌راند پیش می‌رود؛ مسابقهٔ خودِ بازیکن با بازیِ
     انتخابی واقعاً اجرا می‌شود و با برد/باخت او جلو می‌رود.
———————————————————————————————————————————————————————————— */

import { GameMode, MODE_MAP } from "./modes";

export type TourStatus = "lobby" | "live" | "finished" | "cancelled";

/** بازی‌های مجاز تورنومنت: چهار بازی اصلی باشگاه + فوتبال انگشتی */
export type TourGame = GameMode | "fingersoccer" | "paintball";

export const TOUR_GAMES: Array<{ id: TourGame; label: string }> = [
  { id: "hokm", label: "حکم کلاسیک" },
  { id: "shelem", label: "شلم حرفه‌ای" },
  { id: "spades", label: "حکم اسپیک" },
  { id: "backgammon", label: "تخته نرد حرفه‌ای" },
  { id: "fingersoccer", label: "فوتبال انگشتی" },
  { id: "paintball", label: "پینت‌بال" },
];

export const tourGameTitle = (g: TourGame): string =>
  g === "fingersoccer" ? "فوتبال انگشتی" : g === "paintball" ? "پینت‌بال" : MODE_MAP[g].title;

export interface TourPlayer {
  name: string;
  bot: boolean;
  /** the local player */
  you?: boolean;
  joinedAt: number;
  /** eliminated in this round index (0-based) */
  outIn?: number;
}

export interface TourFeedEntry {
  id: string;
  ts: number;
  /** BombBot supervision line (تیک قرمز) */
  text: string;
}

export interface Tournament {
  id: string;
  title: string;
  game: TourGame;
  /** 4 | 8 | 16 — قابل تغییر در پنل مدیریت */
  capacity: number;
  /** epoch ms — زمان شروع به‌دلخواه مدیر */
  startsAt: number;
  status: TourStatus;
  participants: TourPlayer[];
  /** صندوقچهٔ جایزه (بمب گلد) — فقط مدیر دسترسی دارد */
  chestGold: number;
  /** اقلام فروشگاه به‌عنوان جایزه */
  chestItems: string[];
  /** v35: انرژی سلامت به‌عنوان جایزه (تعداد واحد) */
  chestHealth: number;
  /** current bracket round when live (0 = first round) */
  round: number;
  winner?: string;
  /** بمب گلدِ صندوقچه در زمان اهداء (برای نمایش) */
  chestAwarded?: number;
  createdAt: number;
  finishedAt?: number;
  feed: TourFeedEntry[];
  /** تالار افتخارات برای این تورنومنت ثبت شده است (از ثبت دوباره جلوگیری می‌کند) */
  fameSaved?: boolean;
}

export interface TourTicket {
  tourId: string;
  ts: number;
}

const KEY = "bombclub-tournament-v1";
const TICKET_KEY = "bombclub-ticket-v1";

/* ————— bot lobby names ————— */
const BOT_NAMES = [
  "Amir_77", "Sara.Queen", "RezaKing", "Niloofar", "Parsa_Pro", "Kian_021",
  "Sina_VIP", "Mina.Club", "Hooman_GT", "Arshia_10", "MahdiKnight", "Roya_S",
  "Behnam_x", "Tara.Pro", "Shervin_9", "Elica_88", "Navid_2024", "Golnar",
  "Omid_Best", "Hana.Club", "Saeed_777", "Parham_K", "Donya.VIP", "Farzan_1",
  "Mehrsa", "Kourosh_9", "Lily_2024", "Babak_K", "Shirin_A", "Cyrus_III",
];

export const CAPACITY_OPTIONS = [4, 8, 16];

export const totalRoundsOf = (capacity: number): number => Math.round(Math.log2(capacity));

/** name of a bracket round: «نیمه‌نهایی»، «یک‌چهارم نهایی» … */
export const roundName = (capacity: number, round: number): string => {
  const remaining = capacity / Math.pow(2, round);
  if (remaining <= 2) return "فینال";
  if (remaining === 4) return "نیمه‌نهایی";
  if (remaining === 8) return "یک‌چهارم نهایی";
  return `دور ${remaining} نفره`;
};

const feedEntry = (text: string): TourFeedEntry => ({
  id: `f-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
  ts: Date.now(),
  text,
});

export function newTournament(
  game: TourGame,
  title: string,
  capacity: number,
  startsAt: number
): Tournament {
  return {
    id: `t-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    title: title.trim() || "تورنومنت باشگاه BombClub",
    game,
    capacity,
    startsAt: Math.max(Date.now(), startsAt),
    status: "lobby",
    participants: [],
    chestGold: 0,
    chestItems: [],
    chestHealth: 0,
    round: 0,
    createdAt: Date.now(),
    feed: [
      feedEntry("BombBot: تورنومنت ساخته شد؛ لابی باز است — بلیط‌ها آمادهٔ دریافت است ✓"),
    ],
  };
}

import { tuneNum } from "@/lib/tune"; /* v82: جایزهٔ نایب‌قهرمان و ضریب صندوقچه */

/* ————— persistence ————— */

export function loadTournament(): Tournament | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as Partial<Tournament>;
    if (!p || typeof p.id !== "string") return null;
    return {
      ...p,
      game: (p.game ?? "hokm") as TourGame,
      capacity: p.capacity === 8 || p.capacity === 16 ? p.capacity : 4,
      startsAt: typeof p.startsAt === "number" ? p.startsAt : Date.now(),
      status: (p.status ?? "lobby") as TourStatus,
      participants: Array.isArray(p.participants) ? p.participants : [],
      chestGold: typeof p.chestGold === "number" && isFinite(p.chestGold) ? Math.round(p.chestGold * 100) / 100 : 0,
      chestItems: Array.isArray(p.chestItems) ? p.chestItems : [],
      /* v35: انرژی سلامت صندوقچه — ذخیرهٔ قدیمی فاقد آن است */
      chestHealth: typeof p.chestHealth === "number" && isFinite(p.chestHealth) && p.chestHealth > 0 ? Math.min(999, Math.round(p.chestHealth)) : 0,
      round: typeof p.round === "number" ? p.round : 0,
      createdAt: typeof p.createdAt === "number" ? p.createdAt : Date.now(),
      feed: Array.isArray(p.feed) ? p.feed : [],
    } as Tournament;
  } catch {
    return null;
  }
}

export function saveTournament(t: Tournament | null) {
  try {
    if (t) localStorage.setItem(KEY, JSON.stringify(t));
    else localStorage.removeItem(KEY);
  } catch {
    /* noop */
  }
}

export function loadTicket(): TourTicket | null {
  try {
    const raw = localStorage.getItem(TICKET_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as Partial<TourTicket>;
    return p && typeof p.tourId === "string" ? (p as TourTicket) : null;
  } catch {
    return null;
  }
}

export function saveTicket(tk: TourTicket | null) {
  try {
    if (tk) localStorage.setItem(TICKET_KEY, JSON.stringify(tk));
    else localStorage.removeItem(TICKET_KEY);
  } catch {
    /* noop */
  }
}

/* ————— lobby membership ————— */

export const joinedYou = (t: Tournament | null, name: string): boolean =>
  !!t && t.participants.some((p) => p.you && (!name || p.name === name));

const pickBotName = (t: Tournament): string => {
  const used = new Set(t.participants.map((p) => p.name));
  const free = BOT_NAMES.filter((n) => !used.has(n));
  if (free.length) return free[Math.floor(Math.random() * free.length)];
  return `Bomb_${Math.floor(1000 + Math.random() * 9000)}`;
};

/** one trickle step: a bot (or two) joins the lobby — called on a timer */
export function botTrickle(t: Tournament, _meName: string): Tournament {
  if (t.status !== "lobby") return t;
  const joined = t.participants.length;
  if (joined >= t.capacity - 1) return t; // keep ONE seat for the player until start
  const fill = Math.min(t.capacity - 1 - joined, Math.random() < 0.25 ? 2 : 1);
  const ps = [...t.participants];
  const names: string[] = [];
  for (let i = 0; i < fill; i++) {
    const nm = pickBotName({ ...t, participants: ps });
    names.push(nm);
    ps.push({ name: nm, bot: true, joinedAt: Date.now() });
  }
  const last = names[names.length - 1];
  return {
    ...t,
    participants: ps,
    feed: [...t.feed, feedEntry(`BombBot: ${last} با بلیط معتبر وارد لابی شد ✓`)].slice(-40),
  };
}

/** make sure the local player is a participant (used when claiming the ticket) */
export function joinMe(t: Tournament, name: string): Tournament {
  if (t.participants.some((p) => p.you)) return t;
  const nm = name.trim().slice(0, 14) || "بازیکن";
  return {
    ...t,
    participants: [{ name: nm, bot: false, you: true, joinedAt: Date.now() }, ...t.participants],
    feed: [...t.feed, feedEntry(`BombBot: بلیط ${nm} تأیید شد و به لابی اضافه شد ✓`)].slice(-40),
  };
}

/** capacity change from the admin panel — trim extra bots if it shrinks */
export function resizeLobby(t: Tournament, capacity: number): Tournament {
  const cap = CAPACITY_OPTIONS.includes(capacity) ? capacity : 4;
  if (t.status !== "lobby") return { ...t, capacity: cap };
  let ps = [...t.participants];
  while (ps.length > cap) {
    const idx = ps.map((p) => (p.bot ? 1 : 0)).lastIndexOf(1);
    if (idx < 0) break;
    ps.splice(idx, 1);
  }
  return { ...t, capacity: cap, participants: ps };
}

/* ————— bracket simulation ————— */

const shuffle = <T,>(arr: T[]): T[] => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/** go live: fill remaining seats with bots, set round 0 */
export function goLive(t: Tournament): Tournament {
  const ps = [...t.participants];
  while (ps.length < t.capacity) {
    ps.push({ name: pickBotName({ ...t, participants: ps }), bot: true, joinedAt: Date.now() });
  }
  const shuffled = shuffle(ps);
  return {
    ...t,
    status: "live",
    participants: shuffled,
    round: 0,
    startsAt: Date.now(),
    feed: [
      ...t.feed,
      feedEntry(
        `BombBot: تورنومنت «${t.title}» با ${t.capacity} بازیکن در بازی ${tourGameTitle(t.game)} آغاز شد`
      ),
    ].slice(-40),
  };
}

/**
 * Player's round match ended.
 *  playerWon  → the player advances; the other matches of this round are simulated.
 *  !playerWon → the player is eliminated; THIS round resolves fully and the rest of
 *               the bracket progresses round-by-round via stepBracket() (تماشای زنده،
 *               الگوگیری از پلاتو) instead of being resolved instantly.
 */
export function resolveRound(t: Tournament, playerWon: boolean): Tournament {
  if (t.status !== "live") return t;
  const R = totalRoundsOf(t.capacity);
  const alive = t.participants.filter((p) => p.outIn === undefined);
  if (alive.length < 2) return t;

  const ps = t.participants.map((p) => ({ ...p }));
  const aliveIdx = ps.map((p, i) => (p.outIn === undefined ? i : -1)).filter((i) => i >= 0);
  const youIdx = aliveIdx.find((i) => ps[i].you);

  if (youIdx === undefined) {
    // player is already out (or absent) — advance one round of bot matches
    return stepBracket(t);
  }

  const winners: number[] = [];
  for (let k = 0; k < aliveIdx.length; k += 2) {
    const a = aliveIdx[k];
    const b = aliveIdx[k + 1];
    if (b === undefined) { winners.push(a); continue; }
    if (a === youIdx || b === youIdx) {
      // the player's own pairing is decided strictly by their match result
      winners.push(playerWon ? youIdx : a === youIdx ? b : a);
    } else {
      winners.push(Math.random() < 0.5 ? a : b);
    }
  }
  // mark eliminated
  for (const i of aliveIdx) {
    if (!winners.includes(i)) ps[i].outIn = t.round;
  }
  const nextRound = t.round + 1;
  const youAlive = winners.includes(youIdx);
  const feed: TourFeedEntry[] = [
    ...t.feed,
    feedEntry(
      playerWon
        ? `BombBot: بازیکن شما دور «${roundName(t.capacity, t.round)}» را برد و به دور بعد راه یافت ✓`
        : `BombBot: بازیکن شما در دور «${roundName(t.capacity, t.round)}» حذف شد — براکت به‌صورت زنده پخش می‌شود ✓`
    ),
  ];

  if (nextRound >= R) {
    // the final just completed — a champion exists (player or bot)
    const champ = ps[winners[0]];
    /* v82: جایزهٔ نایب‌قهرمان — درصدی از صندوقچه به نفر دوم می‌رسد (پیش‌فرض صفر = خاموش) */
    const runnerUp = ps.find((p) => p.name && p.name !== champ?.name && !winners.includes(ps.indexOf(p)));
    const prize2 = Math.max(0, Math.min(50, tuneNum("trnPrize2nd", 0)));
    const chestMul = Math.max(50, Math.min(300, tuneNum("trnChestMul", 100))) / 100;
    const baseChest = Math.round(t.chestGold * chestMul * 100) / 100;
    const share = prize2 > 0 && runnerUp ? Math.round(baseChest * (prize2 / 100) * 100) / 100 : 0;
    return {
      ...t,
      participants: ps,
      status: "finished",
      round: nextRound,
      winner: champ?.name,
      finishedAt: Date.now(),
      chestGold: baseChest,
      chestAwarded: Math.max(0, baseChest - share),
      feed: [
        ...feed,
        feedEntry(`BombBot: پایان تورنومنت — قهرمان: ${champ?.name} ✓`),
        ...(share > 0 && runnerUp ? [feedEntry(`BombBot: جایزهٔ نایب‌قهرمانی به ${runnerUp.name} رسید (${prize2}٪ صندوقچه) ✓`)] : []),
      ].slice(-40),
    };
  }

  const feed2 = youAlive
    ? [...feed, feedEntry(`BombBot: دور «${roundName(t.capacity, nextRound)}» آماده است ✓`)]
    : [
        ...feed,
        feedEntry(`BombBot: ادامهٔ رقابت‌ها به‌صورت زنده پخش می‌شود — نتایج هر دور همین‌جا اعلام می‌شود ✓`),
        feedEntry(`BombBot: دور «${roundName(t.capacity, nextRound)}» آغاز شد ✓`),
      ];
  return {
    ...t,
    participants: ps,
    round: nextRound,
    feed: feed2.slice(-40),
  };
}

/**
 * One spectator step: resolves ALL bot matches of the current round (called on a
 * timer while the tournament is live and the local player is out/absent — like
 * Plato's live tournament progression). Crowns the champion on the final round.
 */
export function stepBracket(t: Tournament): Tournament {
  if (t.status !== "live") return t;
  const you = t.participants.find((p) => p.you);
  if (you && you.outIn === undefined) return t; // the player must play their own match

  const ps = t.participants.map((p) => ({ ...p }));
  const aliveIdx = ps.map((p, i) => (p.outIn === undefined ? i : -1)).filter((i) => i >= 0);
  if (aliveIdx.length < 2) return t;

  const winners: number[] = [];
  for (let k = 0; k < aliveIdx.length; k += 2) {
    const a = aliveIdx[k];
    const b = aliveIdx[k + 1];
    if (b === undefined) { winners.push(a); continue; }
    winners.push(Math.random() < 0.5 ? a : b);
  }
  for (const i of aliveIdx) {
    if (!winners.includes(i)) ps[i].outIn = t.round;
  }
  const nextRound = t.round + 1;
  const R = totalRoundsOf(t.capacity);

  if (nextRound >= R || winners.length === 1) {
    const champ = ps[winners[0]];
    return {
      ...t,
      participants: ps,
      status: "finished",
      round: nextRound,
      winner: champ?.name,
      finishedAt: Date.now(),
      feed: [
        ...t.feed,
        feedEntry(`BombBot: فینال برگزار شد و قهرمان مشخص است ✓`),
        feedEntry(`BombBot: پایان تورنومنت — قهرمان: ${champ?.name} ✓`),
      ].slice(-40),
    };
  }

  const ups = winners.map((i) => ps[i].name).slice(0, 4).join("، ");
  return {
    ...t,
    participants: ps,
    round: nextRound,
    feed: [
      ...t.feed,
      feedEntry(`BombBot: دور «${roundName(t.capacity, t.round)}» پایان یافت — صعود: ${ups}${winners.length > 4 ? " و …" : ""} ✓`),
      feedEntry(`BombBot: دور «${roundName(t.capacity, nextRound)}» آغاز شد ✓`),
    ].slice(-40),
  };
}

/* ————— bracket derivation (براکت زنده — الگوگیری از پلاتو) ————— */

export interface BracketSlot {
  p?: TourPlayer;
  /** placeholder for undecided slots («برندهٔ بازی ۳») */
  label?: string;
}

export interface BracketMatch {
  idx: number;
  a: BracketSlot;
  b: BracketSlot;
  winner?: TourPlayer;
  done: boolean;
  /** the local player sits in this match */
  isYou: boolean;
  /** match is of the round currently being played */
  isCurrent: boolean;
}

export interface BracketRound {
  idx: number;
  name: string;
  done: boolean;
  matches: BracketMatch[];
}

/** players alive at the START of round r (outIn === undefined → still alive; outIn ≥ r → died later) */
const aliveAtRound = (t: Tournament, r: number): TourPlayer[] =>
  t.participants.filter((p) => p.outIn === undefined || p.outIn >= r);

export function bracketOf(t: Tournament): BracketRound[] {
  const R = totalRoundsOf(t.capacity);
  const rounds: BracketRound[] = [];
  for (let r = 0; r < R; r++) {
    const matches: BracketMatch[] = [];
    const count = t.capacity / Math.pow(2, r + 1);
    const isPastOrCurrent =
      r < t.round || (r === t.round && (t.status === "live" || t.status === "finished"));
    for (let m = 0; m < count; m++) {
      if (r === 0 || isPastOrCurrent) {
        const members = aliveAtRound(t, r);
        const a = members[m * 2];
        const b = members[m * 2 + 1];
        // winner of a completed pair = the member who did NOT go out in this round
        const winOf = (p?: TourPlayer): TourPlayer | undefined =>
          p && (p.outIn === undefined || p.outIn > r) ? p : undefined;
        const done = t.status === "finished" || (t.status === "live" && r < t.round);
        matches.push({
          idx: m,
          a: { p: a, label: a ? undefined : t.status === "lobby" ? "صندلی خالی" : `برندهٔ بازی ${m * 2 + 1} · دور ${r}` },
          b: { p: b, label: b ? undefined : t.status === "lobby" ? "صندلی خالی" : `برندهٔ بازی ${m * 2 + 2} · دور ${r}` },
          winner: done ? (winOf(a) ?? winOf(b)) : undefined,
          done,
          isYou: !!(a?.you || b?.you),
          isCurrent: t.status === "live" && r === t.round,
        });
      } else {
        // future round — placeholders feed from the previous round's matches
        matches.push({
          idx: m,
          a: { label: `برندهٔ بازی ${m * 2 + 1}` },
          b: { label: `برندهٔ بازی ${m * 2 + 2}` },
          done: false,
          isYou: false,
          isCurrent: false,
        });
      }
    }
    rounds.push({ idx: r, name: roundName(t.capacity, r), done: t.status === "finished" || (t.status === "live" && r < t.round), matches });
  }
  return rounds;
}

/** the player's opponent in the current live round (null when none) */
export function opponentOf(t: Tournament): TourPlayer | null {
  if (t.status !== "live") return null;
  const members = t.participants.filter((p) => p.outIn === undefined);
  const yi = members.findIndex((p) => p.you);
  if (yi < 0) return null;
  const partner = yi % 2 === 0 ? members[yi + 1] : members[yi - 1];
  return partner ?? null;
}

/* ————— تالار افتخارات (Hall of Fame — الگوگیری از پلاتو Leaderboard) ————— */

export interface FameEntry {
  /** tournament id */
  id: string;
  title: string;
  game: TourGame;
  champion: string;
  /** بمب گلدِ صندوقچه در زمان اهداء */
  gold: number;
  items: number;
  ts: number;
  /** قهرمان، بازیکنِ همین مرورگر است */
  you?: boolean;
}

const FAME_KEY = "bombclub-tour-fame-v1";
const FAME_MAX = 30;

export function loadFame(): FameEntry[] {
  try {
    const raw = localStorage.getItem(FAME_KEY);
    if (!raw) return [];
    const p = JSON.parse(raw) as unknown;
    if (!Array.isArray(p)) return [];
    return (p as FameEntry[])
      .filter((f) => f && typeof f.champion === "string" && typeof f.id === "string")
      .slice(0, FAME_MAX);
  } catch {
    return [];
  }
}

export function saveFame(f: FameEntry[]) {
  try {
    localStorage.setItem(FAME_KEY, JSON.stringify(f.slice(0, FAME_MAX)));
  } catch {
    /* noop */
  }
}

/** prepend the finished tournament's champion — «you» is marked when champion === meName */
export function pushFame(t: Tournament, meName: string): FameEntry[] {
  if (!t.winner) return loadFame();
  const entry: FameEntry = {
    id: t.id,
    title: t.title,
    game: t.game,
    champion: t.winner,
    gold: Math.round((t.chestAwarded ?? t.chestGold) * 100) / 100,
    items: t.chestItems.length,
    ts: t.finishedAt ?? Date.now(),
    you: t.winner === meName,
  };
  const next = [entry, ...loadFame().filter((f) => f.id !== t.id)].slice(0, FAME_MAX);
  saveFame(next);
  return next;
}

/** all championships of one player, newest first */
export const fameOf = (f: FameEntry[], name: string): FameEntry[] =>
  f.filter((x) => x.you || (name && x.champion === name));

/** admin awards the chest to a player by hand (فقط مدیر) */
export function adminAward(t: Tournament, player: string): Tournament {
  return {
    ...t,
    status: "finished",
    winner: player,
    chestAwarded: t.chestGold,
    finishedAt: Date.now(),
    feed: [
      ...t.feed,
      feedEntry(`BombBot: صندوقچهٔ جایزهٔ تورنومنت به ${player} اهداء شد ✓`),
    ].slice(-40),
  };
}

/** deposit into the prize chest — admin panel contributions */
export function addChestGold(t: Tournament, amount: number): Tournament {
  return { ...t, chestGold: Math.round((t.chestGold + amount) * 100) / 100 };
}

/** v35: deposit health units into the prize chest — admin panel contributions */
export function addChestHealth(t: Tournament, amount: number): Tournament {
  const v = Math.max(0, Math.min(999, Math.round(amount)));
  return { ...t, chestHealth: Math.min(999, t.chestHealth + v) };
}
