/* ————————————————— دفتر فعالیت ناظران — Mod Log (v71) —————————————————
   درخواست کاربر: «چندین قابلیت جدید اضاف کن به مدیریت و اپدیت بخش ناظر ها»

   هر اقدام کادر (هشدار / میوت / بن / تنظیم اعتبار / یادداشت) اینجا با بازیگر،
   نقش، هدف و جزئیات ثبت می‌شود تا:
   · مالک در تب تازهٔ «ناظران» پنل، فعالیت هر ناظر را ببیند (امروز/مجموع)
   · خود ناظر در داشبورد پنل «گزارش فعالیت من» را ببیند
   · پاسخ‌گویی کادر شفاف باشد — هیچ اقدامی گم نمی‌شود.

   حافظه: localStorage با سقف ۲۴۰ رکورد و ترمیم خودکار دادهٔ خراب
   (همان الگوی v45). ————————————————————————————————————————————————— */

const KEY = 'bombclub-modlog-v1';
export const MODLOG_MAX = 240;

export type ModAction = 'warn' | 'mute' | 'unmute' | 'ban' | 'unban' | 'credit' | 'note';

export interface ModLogEntry {
  id: number;
  ts: number;
  actor: string;
  role: string;
  action: ModAction;
  target: string;
  detail: string;
}

const ACTIONS: ModAction[] = ['warn', 'mute', 'unmute', 'ban', 'unban', 'credit', 'note'];

export function loadModLog(): ModLogEntry[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr
      .filter((e) => e && typeof e === 'object' && typeof e.actor === 'string' && ACTIONS.includes(e.action))
      .slice(0, MODLOG_MAX)
      .map((e, i) => ({
        id: typeof e.id === 'number' ? e.id : i + 1,
        ts: typeof e.ts === 'number' ? e.ts : Date.now(),
        actor: String(e.actor || 'کادر'),
        role: String(e.role || 'ناظر'),
        action: e.action as ModAction,
        target: String(e.target || '—'),
        detail: String(e.detail || ''),
      }));
  } catch {
    return [];
  }
}

export function saveModLog(list: ModLogEntry[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, MODLOG_MAX)));
  } catch { /* حافظهٔ مسدود — بی‌صدا */ }
}

let seq = 0;
export function pushModLog(entry: Omit<ModLogEntry, 'id' | 'ts'> & { ts?: number }): ModLogEntry {
  const full: ModLogEntry = { id: Date.now() * 1000 + (++seq % 1000), ts: entry.ts ?? Date.now(), ...entry };
  const list = [full, ...loadModLog()].slice(0, MODLOG_MAX);
  saveModLog(list);
  return full;
}

export interface ModStats {
  warn: number;
  mute: number;
  ban: number;
  credit: number;
  note: number;
  total: number;
  lastTs: number | null;
}

const DAY = 86400000;

/** شمارش اقدامات یک بازیگر (یا همه با actor undefined) — همه یا فقط امروز */
export function modLogStats(actor?: string, todayOnly = false): ModStats {
  const startOfDay = todayOnly ? new Date().setHours(0, 0, 0, 0) : 0;
  const list = loadModLog().filter(
    (e) => (!actor || e.actor.trim().toLowerCase() === actor.trim().toLowerCase()) && e.ts >= startOfDay,
  );
  const count = (a: ModAction) => list.filter((e) => e.action === a).length;
  return {
    warn: count('warn'),
    mute: count('mute') + count('unmute'),
    ban: count('ban') + count('unban'),
    credit: count('credit'),
    note: count('note'),
    total: list.length,
    lastTs: list.length ? Math.max(...list.map((e) => e.ts)) : null,
  };
}

/** فاصلهٔ زمانی خوانا از آخرین اقدام */
export function modLogLastAgo(ts: number | null, fa: boolean): string {
  if (!ts) return fa ? 'بدون اقدام' : 'no actions yet';
  const d = Math.max(0, Date.now() - ts);
  if (d < 60000) return fa ? 'همین حالا' : 'just now';
  if (d < 3600000) return `${Math.floor(d / 60000)}${fa ? ' دقیقه پیش' : 'm ago'}`;
  if (d < DAY) return `${Math.floor(d / 3600000)}${fa ? ' ساعت پیش' : 'h ago'}`;
  return `${Math.floor(d / DAY)}${fa ? ' روز پیش' : 'd ago'}`;
}

export const MOD_ACTION_LABEL: Record<ModAction, { fa: string; en: string }> = {
  warn: { fa: 'هشدار', en: 'Warn' },
  mute: { fa: 'میوت', en: 'Mute' },
  unmute: { fa: 'آزادسازی', en: 'Unmute' },
  ban: { fa: 'بن', en: 'Ban' },
  unban: { fa: 'رفع بن', en: 'Unban' },
  credit: { fa: 'اعتبار', en: 'Credit' },
  note: { fa: 'یادداشت', en: 'Note' },
};
