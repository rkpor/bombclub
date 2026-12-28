/* ————————————————— Bug reports (گزارش باگ) —————————————————
   Players submit structured bug reports from the main menu; the admin
   panel triages them (new → reviewing → fixed) and can delete them.
———————————————————————————————————————————————— */

export type BugCategory = "crash" | "payment" | "gameplay" | "chat" | "visual" | "suggestion";
export type BugStatus = "new" | "reviewing" | "fixed";

export interface BugReport {
  id: string;
  title: string;
  category: BugCategory;
  desc: string;
  contact: string;
  status: BugStatus;
  ts: number;
  /** device snapshot appended automatically */
  ua: string;
}

export const BUG_CATEGORIES: Array<{ id: BugCategory; label: string; icon: string }> = [
  { id: "crash", label: "کرش / قطع بازی", icon: "⚠️" },
  { id: "payment", label: "پرداخت و شارژ", icon: "💳" },
  { id: "gameplay", label: "قوانین و گیم‌پلی", icon: "🎲" },
  { id: "chat", label: "چت و بازیکنان", icon: "💬" },
  { id: "visual", label: "ظاهر و صدا", icon: "🎨" },
  { id: "suggestion", label: "پیشنهاد بهبود", icon: "💡" },
];

export const BUG_STATUS_FA: Record<BugStatus, string> = {
  new: "جدید",
  reviewing: "در حال بررسی",
  fixed: "رفع شد",
};

const KEY = "bombclub-bugs-v1";

/**
 * In-memory mirror. Some preview environments (sandboxed iframes, private
 * mode) throw on ANY localStorage access — previously the report vanished
 * silently and "never reached the admin". Now the inbox keeps working for
 * the whole session even when persistence is blocked.
 */
let memBugs: BugReport[] | null = null;

export function loadBugs(): BugReport[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw !== null) {
      const p = JSON.parse(raw) as unknown;
      if (!Array.isArray(p)) return memBugs ? [...memBugs] : [];
      const list = (p as BugReport[])
        .filter((b) => b && typeof b.title === "string" && typeof b.desc === "string")
        .slice(0, 60);
      memBugs = list;
      return [...list];
    }
  } catch {
    /* localStorage blocked — fall through to the memory inbox */
  }
  return memBugs ? [...memBugs] : [];
}

export function saveBugs(list: BugReport[]) {
  memBugs = list.slice(0, 60);
  try {
    localStorage.setItem(KEY, JSON.stringify(memBugs));
  } catch {
    /* persistence blocked — the session inbox still holds the reports */
  }
}

export function newBug(input: { title: string; category: BugCategory; desc: string; contact: string }): BugReport {
  let ua = "";
  try {
    ua = `${navigator.userAgent.includes("Android") ? "Android" : navigator.userAgent.includes("iPhone") ? "iOS" : "Desktop"} · ${window.innerWidth}×${window.innerHeight}`;
  } catch {
    ua = "unknown";
  }
  return {
    id: `bug-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: input.title.trim().slice(0, 80),
    category: input.category,
    desc: input.desc.trim().slice(0, 600),
    contact: input.contact.trim().slice(0, 40),
    status: "new",
    ts: Date.now(),
    ua,
  };
}

export function patchBug(list: BugReport[], id: string, patch: Partial<Pick<BugReport, "status">>): BugReport[] {
  return list.map((b) => (b.id === id ? { ...b, ...patch } : b));
}
