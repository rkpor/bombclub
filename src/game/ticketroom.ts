/* ————————————————— TicketRoom + کویست روزانه (v30) —————————————————
   ورود به باشگاه آنلاین دو مسیر دارد:
   ۱) خرید TicketRoom با قیمت میراگلد که مدیر در پنل تعیین می‌کند؛
   ۲) کویست روزانه: «امروز ۲ بازی در شلم یا حکم بَرَدن» — با تکمیل آن
      قفل تیکت برای کاربر باز می‌شود (فقط برای سطح‌های بالاتر از حد مجاز مدیر).
   مدیریت هر دو مسیر در پنل ادمین: خاموش/روشنِ کویست، قیمت بلیط و
   حداقل سطح برای مسیر کویست. ————————————————————————————————————— */

import { todayKey } from "./club";

/* ————— settings mirrors (admin-owned) ————— */
export const TICKET_DEFAULTS = {
  /** کل گیت بلیط باشگاه آنلاین (خاموش = ورود آزاد) */
  gateEnabled: true,
  /** قیمت TicketRoom به میراگلد */
  price: 5,
  /** کویست روزانه فعال باشد؟ */
  questEnabled: true,
  /** حداقل سطح کلوپ برای استفاده از مسیر کویست (سطح‌های پایین‌تر باید بخرند) */
  questMinLevel: 3,
  /** تعداد برد موردنیاز کویست (در شلم یا حکم) */
  questGoal: 2,
};

/* ————— ticket state ————— */
export type TicketSource = "buy" | "quest";

export interface TicketRoomState {
  day: string;
  /** تیکت فعال امروز */
  active: boolean;
  /** چطور به دست آمده: خرید یا کویست */
  source: TicketSource | null;
  /** اختیاری: انقضای مطلق (پیش‌فرض: تا نیمه‌شب) */
  until: number | null;
}

const TICKET_KEY = "miraclub-ticketroom-v1";

export const emptyTicketRoom = (): TicketRoomState => ({ day: todayKey(), active: false, source: null, until: null });

export function loadTicketRoom(): TicketRoomState {
  try {
    const raw = localStorage.getItem(TICKET_KEY);
    if (!raw) return emptyTicketRoom();
    const p = JSON.parse(raw) as Partial<TicketRoomState>;
    if (p.day !== todayKey()) return emptyTicketRoom(); // تیکت‌ها روزانه‌اند — نیمه‌شب منقضی می‌شوند
    return {
      day: p.day,
      active: !!p.active,
      source: p.source === "buy" || p.source === "quest" ? p.source : null,
      until: typeof p.until === "number" ? p.until : null,
    };
  } catch {
    return emptyTicketRoom();
  }
}

export function saveTicketRoom(t: TicketRoomState) {
  try {
    localStorage.setItem(TICKET_KEY, JSON.stringify(t));
  } catch {
    /* noop */
  }
}

/** آیا تیکت معتبر است؟ (بعد از خرید/کویست و تا پایان روز) */
export function ticketValid(t: TicketRoomState): boolean {
  if (!t.active) return false;
  if (t.until !== null && Date.now() > t.until) return false;
  return t.day === todayKey();
}

/** صدور تیکت امروز (خرید یا کویست) */
export function grantTicket(prev: TicketRoomState, source: TicketSource): TicketRoomState {
  return { day: todayKey(), active: true, source: prev.active ? prev.source : source, until: null };
}

/* ————— daily quest ————— */
export interface QuestState {
  day: string;
  /** برد امروز در شلم یا حکم */
  wins: number;
  goal: number;
  done: boolean;
  /** روزی که تیکت کویستی از آن گرفته شده */
  claimedOn: string | null;
}

const QUEST_KEY = "miraclub-quest-v1";

export const emptyQuest = (goal = TICKET_DEFAULTS.questGoal): QuestState => ({ day: todayKey(), wins: 0, goal, done: false, claimedOn: null });

export function loadQuest(goal = TICKET_DEFAULTS.questGoal): QuestState {
  try {
    const raw = localStorage.getItem(QUEST_KEY);
    if (!raw) return emptyQuest(goal);
    const p = JSON.parse(raw) as Partial<QuestState>;
    if (p.day !== todayKey()) return emptyQuest(goal);
    return {
      day: p.day,
      wins: typeof p.wins === "number" && p.wins > 0 ? Math.min(goal, Math.round(p.wins)) : 0,
      goal: typeof p.goal === "number" && p.goal > 0 ? Math.round(p.goal) : goal,
      done: !!p.done,
      claimedOn: typeof p.claimedOn === "string" ? p.claimedOn : null,
    };
  } catch {
    return emptyQuest(goal);
  }
}

export function saveQuest(q: QuestState) {
  try {
    localStorage.setItem(QUEST_KEY, JSON.stringify(q));
  } catch {
    /* noop */
  }
}

export const QUEST_GAMES = ["hokm", "shelem"] as const;
export const questGameOk = (game: string): boolean => (QUEST_GAMES as readonly string[]).includes(game);

export interface QuestWinResult {
  quest: QuestState;
  /** با این برد، کویست کامل شد؟ */
  justDone: boolean;
}

/** یک برد در شلم/حکم امروز ثبت کن */
export function applyQuestWin(prev: QuestState, game: string, goal = TICKET_DEFAULTS.questGoal): QuestWinResult {
  if (!questGameOk(game)) return { quest: prev, justDone: false };
  const day = todayKey();
  const base: QuestState = prev.day === day ? prev : emptyQuest(goal);
  if (base.done) return { quest: base, justDone: false };
  const wins = Math.min(base.goal, base.wins + 1);
  const done = wins >= base.goal;
  return { quest: { ...base, wins, done }, justDone: done };
}

/** زمان باقی‌مانده تا نیمه‌شب (میلی‌ثانیه) — برای شمارش معکوس گیت */
export function ticketResetMs(): number {
  const now = new Date();
  const mid = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0);
  return Math.max(0, mid.getTime() - now.getTime());
}

/** نمایش شمارش معکوس نیمه‌شب: HH:MM:SS */
export function fmtResetCountdown(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(h)}:${p(m)}:${p(ss)}`;
}
