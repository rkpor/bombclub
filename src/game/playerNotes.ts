/* ————————————————— یادداشت مدیریت برای بازیکن — Player Notes (v71) —————————————————
   قابلیت تازهٔ مدیریت: کادر می‌تواند روی هر بازیکن یک یادداشت مدیریتی بگذارد
   (مشاهدهٔ رفتار، گزارش قبلی، قرار توافقی…). یادداشت در منوی مدیریت همان بازیکن
   دیده می‌شود و ثبتش در دفتر فعالیت ناظران هم می‌رود.

   حافظه: localStorage — نقشهٔ نام → یادداشت با سقف ۱۲۰ بازیکن. ———————— */

const KEY = 'bombclub-pnotes-v1';
export const NOTE_MAX = 160;

export interface PlayerNote {
  text: string;
  ts: number;
  by: string;
}

export type PlayerNoteMap = Record<string, PlayerNote>;

const norm = (n: string) => (n || '').trim().toLowerCase();

export function loadPlayerNotes(): PlayerNoteMap {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return {};
    const obj = JSON.parse(raw);
    if (!obj || typeof obj !== 'object') return {};
    const out: PlayerNoteMap = {};
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      const n = v as PlayerNote;
      if (n && typeof n.text === 'string' && n.text.trim()) {
        out[k] = { text: String(n.text).slice(0, NOTE_MAX), ts: typeof n.ts === 'number' ? n.ts : Date.now(), by: String(n.by || 'کادر') };
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function savePlayerNotes(map: PlayerNoteMap): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(map));
  } catch { /* بی‌صدا */ }
}

export function getPlayerNote(name: string): PlayerNote | null {
  const map = loadPlayerNotes();
  return map[norm(name)] ?? null;
}

/** ذخیرهٔ یادداشت — متن خالی یعنی پاک کردن */
export function setPlayerNote(name: string, text: string, by: string): PlayerNote | null {
  const map = loadPlayerNotes();
  const k = norm(name);
  const v = (text || '').trim().slice(0, NOTE_MAX);
  if (!v) {
    delete map[k];
    savePlayerNotes(map);
    return null;
  }
  const note: PlayerNote = { text: v, ts: Date.now(), by: (by || 'کادر').trim() };
  map[k] = note;
  /* سقف ۱۲۰ بازیکن — کهنه‌ترها حذف می‌شوند */
  const keys = Object.keys(map);
  if (keys.length > 120) {
    keys
      .sort((a, b) => (map[a]?.ts ?? 0) - (map[b]?.ts ?? 0))
      .slice(0, keys.length - 120)
      .forEach((old) => delete map[old]);
  }
  savePlayerNotes(map);
  return note;
}
