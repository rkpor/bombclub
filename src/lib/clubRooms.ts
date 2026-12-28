/* ————— v42: چت‌روم‌های ساخته‌شده توسط ادمین در باشگاه آنلاین —————
   لابی تلگرامی باشگاه به‌جز «چت روم باشگاه» (اتاق اصلی) می‌تواند چند
   چت‌روم دلخواه داشته باشد که فقط مدیریت کلاب می‌سازد و حذف می‌کند.

   ————— v43: ماندگاری چندلایه — فیکس «چت روم بعد از رفرش پاک می‌شود» —————
   گزارش کاربر: اتاقِ ساخته‌شده بعد از یک بار رفرش پاک می‌شد. در برخی محیط‌ها
   (مرورگرهای درون‌برنامه‌ای، پیش‌نمایش داخل اپ، حالت خصوصی سخت‌گیرانه، پارتیشن‌بندی
   حافظهٔ مرورگر) نوشتن/خواندن localStorage بی‌صدا شکست می‌خورد یا بین باز شدن‌ها
   خالی می‌شود. پس تعریف اتاق‌ها حالا در چهار لایه نگه داشته می‌شود:
     ۱) حافظهٔ ماژول (مقاوم در برابر رندرهای مجدد همان نشست)
     ۲) localStorage (لایهٔ اصلی مرورگر)
     ۳) sessionStorage (جان سالم به در بردن از رفرش در وب‌ویوها)
     ۴) کوکی یک‌سالهٔ کوچک (وقتی حافظهٔ عادی قفل است)
   و در زمان خواندن همهٔ لایه‌ها ادغام می‌شوند تا اتاق‌ها با بالاترین شانس برگردند. */

export interface ClubChatRoom {
  id: string;
  name: string;
  /** آیکون دلخواه از ردیف ایموجی‌های شیت ساخت */
  icon: string;
  /* ————— v65: دروازهٔ سطح (رنک) — فقط مدیریت می‌سازد؛ کاربران با لِول کمتر
     نمی‌توانند وارد شوند (۰ یا undefined = بدون محدودیت) ————— */
  minLevel?: number;
}

export const CLUB_ROOM_LEVELS = [0, 10, 20, 30, 50] as const;

export const CLUB_MAIN_ROOM = 'main';
export const CLUB_ROOMS_MAX = 9;
export const CLUB_ROOM_NAME_MAX = 24;

/** هم‌نام برای localStorage و sessionStorage — دو حافظهٔ جدا با کلید یکسان */
const ROOMS_KEY = 'bombclub-clubrooms-v1';
const COOKIE_NAME = 'bombclub_rooms_v1';
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365; /* یک سال */

/* لایهٔ صفر: حافظهٔ ماژول — در رفرش پاک می‌شود ولی در رندرهای مجدد همان نشست می‌ماند */
let memRooms: ClubChatRoom[] | null = null;

const safeLSGet = (k: string): string | null => {
  try {
    return window.localStorage.getItem(k);
  } catch {
    return null;
  }
};
const safeLSSet = (k: string, v: string) => {
  try {
    window.localStorage.setItem(k, v);
  } catch {
    /* ignore */
  }
};
const safeSSGet = (k: string): string | null => {
  try {
    return window.sessionStorage.getItem(k);
  } catch {
    return null;
  }
};
const safeSSSet = (k: string, v: string) => {
  try {
    window.sessionStorage.setItem(k, v);
  } catch {
    /* ignore */
  }
};
const safeCookieGet = (): string | null => {
  try {
    const m = new RegExp(`(?:^|;\\s*)${COOKIE_NAME}=([^;]*)`).exec(document.cookie || '');
    return m ? decodeURIComponent(m[1]) : null;
  } catch {
    return null;
  }
};
const safeCookieSet = (v: string) => {
  try {
    document.cookie = `${COOKIE_NAME}=${encodeURIComponent(v)};path=/;max-age=${COOKIE_MAX_AGE};SameSite=Lax`;
  } catch {
    /* ignore */
  }
};

/** هر ورودی خام را پاک‌سازی می‌کند؛ ورودی‌های خراب کنار گذاشته می‌شوند */
const normalizeRooms = (raw: unknown): ClubChatRoom[] => {
  if (!Array.isArray(raw)) return [];
  const out: ClubChatRoom[] = [];
  for (const r of raw.slice(0, CLUB_ROOMS_MAX)) {
    if (!r || typeof r.id !== 'string' || typeof r.name !== 'string') continue;
    const name = String(r.name).trim().slice(0, CLUB_ROOM_NAME_MAX);
    if (!name) continue;
    const minLevel = typeof r.minLevel === 'number' && r.minLevel > 0 && isFinite(r.minLevel) ? Math.min(200, Math.round(r.minLevel)) : undefined;
    out.push({ id: r.id, name, icon: typeof r.icon === 'string' && r.icon ? r.icon : '💬', ...(minLevel ? { minLevel } : {}) });
  }
  return out;
};

const parseRooms = (raw: string | null): ClubChatRoom[] => {
  if (!raw) return [];
  try {
    return normalizeRooms(JSON.parse(raw));
  } catch {
    return [];
  }
};

/** ادغام لایه‌ها به‌ترتیب اولویت؛ اولین بارِ دیدنِ هر id برنده است (ترتیب ساخت حفظ می‌شود) */
const mergeLayers = (...layers: ClubChatRoom[][]): ClubChatRoom[] => {
  const seen = new Set<string>();
  const out: ClubChatRoom[] = [];
  for (const layer of layers) {
    for (const r of layer) {
      if (seen.has(r.id)) continue;
      seen.add(r.id);
      out.push(r);
      if (out.length >= CLUB_ROOMS_MAX) return out;
    }
  }
  return out;
};

export function loadClubRooms(): ClubChatRoom[] {
  if (memRooms) return memRooms.map((r) => ({ ...r }));
  const ls = parseRooms(safeLSGet(ROOMS_KEY));
  const ss = parseRooms(safeSSGet(ROOMS_KEY));
  const ck = parseRooms(safeCookieGet());
  const merged = mergeLayers(ls, ss, ck);
  memRooms = merged;
  /* ترمیم: اگر لایهٔ اصلی از لایه‌های پشتیبان چیزی از دست داده بود، دوباره نوشته می‌شود */
  if (ls.length < merged.length) saveClubRooms(merged);
  return merged.map((r) => ({ ...r }));
}

export function saveClubRooms(list: ClubChatRoom[]) {
  const next = list.slice(0, CLUB_ROOMS_MAX).map((r) => ({ ...r }));
  memRooms = next;
  const raw = JSON.stringify(next);
  safeLSSet(ROOMS_KEY, raw);
  safeSSSet(ROOMS_KEY, raw);
  safeCookieSet(raw);
}
