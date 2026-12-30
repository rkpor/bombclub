/* ————————————————— لایهٔ اتصال به سرور واقعی BombClub (v92) —————————————————
   · همان مبدأ (same-origin) — فرانت از خود سرور سرو می‌شود
   · تشخیص زنده/آفلاین با GET /api/health — در حالت آفلاین (بدون سرور) اپ
     همان رفتار قبلی محلی را دارد ولی هیچ دادهٔ ساختگی‌ای نمایش نمی‌دهد
   · توکن نشست در localStorage — هر درخواست با هدر Bearer
   · ادمین فقط از سمت سرور: نقش داخل توکن امضاشده است و هر درخواست مدیریتی
     دوباره با ADMIN_ID مقایسه می‌شود. */
import type { TgUser } from './telegram';
import { telegramInitData } from './telegram'; /* v97: ورود مجاز خودکار روی ۴۰۱ */

export type ApiMode = 'unknown' | 'live' | 'offline';

export interface ApiMe {
  id: string;
  tgId: number | null;
  mode: 'telegram' | 'local';
  name: string;
  username: string;
  photo: string;
  role: 'user' | 'admin';
  coins: number;
  xp: number;
  wins: number;
  losses: number;
  vip: { until: number; rank: string } | null;
  inventory: string[];
  banned: { until: number; reason: string } | null;
  scores: Record<string, { rating: number; best: number; wins: number; losses: number; plays: number }>;
  createdAt: number;
}

export interface TickerApiItem {
  id: string;
  kind: 'ticker' | 'chat';
  text: string;
  tone: 'info' | 'event' | 'warn' | 'vip';
  author: string;
  role: string;
  ts: number;
  active?: boolean;
}

export interface ChatApiItem {
  id: string;
  kind: 'chat';
  room: string;
  authorId: string;
  author: string;
  photo: string;
  text: string;
  ts: number;
}

export interface RoomApiItem {
  id: string;
  game: string;
  size: number;
  title: string;
  host: string;
  hostId: string;
  members: { id: string; name: string; photo: string }[];
  createdAt: number;
  closed: boolean;
}

export interface BootstrapResp {
  me: ApiMe;
  online: number;
  userCount: number;
  config: { tickerEnabled: boolean; shopOpen: boolean; chatEnabled: boolean; roomsEnabled: boolean; vipPriceCoins: number; coinPerWin: number; coinPerDraw: number; offlineGamesOff: boolean; maintenance?: boolean; gameMaintenanceJson?: string; notifResetAt?: number; welcomeNotifAt?: number };
  ticker: TickerApiItem[];
  leaderboards: Record<string, { id: string; name: string; photo: string; rating: number; wins: number; losses: number }[]>;
  /** v92: کاربران واقعی سرور (۲۴ ساعت اخیر) — برای رستروم‌ها و چت؛ v93: با آمار واقعی کامل */
  users: ServerUserLite[];
  /** v93: دوستی واقعی — منبع حقیقت، سرور */
  buddies: ApiBuddyView;
  /** v93: دنبال‌کردن واقعی — منبع حقیقت، سرور */
  socialFollow: ApiFollowView;
  serverAdminId: string;
  mission?: { date: string; type: 'win' | 'play'; target: number; reward: number; title: string; progress: number; claimed: boolean };
  /** v96: نسخهٔ سرور — اگر با نسخهٔ بوت فرق کند، کلاینت درجا ریلود می‌کند */
  version?: string;
  /** v96: شمارهٔ بازنگری دیتابیس سرور */
  rev?: number;
}

/** v93: ردیف واقعی کاربر از سرور — همهٔ آمار از دیتابیس دائمی */
export interface ServerUserLite {
  id: string;
  name: string;
  photo: string;
  xp: number;
  wins: number;
  losses: number;
  createdAt: number;
  vip: { until: number; rank: string } | null;
  scores: Record<string, { rating: number; best: number; wins: number; losses: number; plays: number }>;
  followers: number;
  followingCount: number;
}

/** v93: نمای دوستی سرور — دوستان + درخواست‌های دریافتی/ارسالی */
export interface ApiBuddyView {
  friends: { id: string; name: string; photo: string; since: number; via: string }[];
  incoming: { id: string; name: string; photo: string; via: string; ts: number }[];
  outgoing: { id: string; name: string; photo: string; via: string; ts: number }[];
}

/** v93: نمای دنبال‌کردن سرور */
export interface ApiFollowView {
  following: { id: string; name: string; photo: string }[];
  followers: { id: string; name: string; photo: string }[];
}

export interface AdminUserRow {
  id: string;
  tgId: number | null;
  mode: 'telegram' | 'local';
  name: string;
  photo: string;
  coins: number;
  xp: number;
  wins: number;
  losses: number;
  vip: { until: number; rank: string } | null;
  banned: { until: number; reason: string } | null;
  isAdmin: boolean;
  createdAt: number;
  lastSeen: number;
}

/** v95: رسید شارژ کیف پول روی سرور — گلد فقط با تأیید ادمین اعمال می‌شود */
export interface ServerDeposit {
  id: string;
  userId: string;
  userName: string;
  currency: 'CARD' | 'TRX';
  payAmount: number;
  coins: number;
  ref: string;
  ts: number;
  status: 'pending' | 'approved' | 'rejected';
  resolvedTs?: number;
  resolvedBy?: string;
  userCoins?: number;
}

const TOKEN_KEY = 'bombclub-api-token-v1';
const NAME_KEY = 'bombclub-session-name-v1';
const readToken = (): string => {
  try {
    return localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
};

let mode: ApiMode = 'unknown';
let token = readToken();
const listeners = new Set<() => void>();

/* ————— v97: بازیابی خودکار نشست — ریشه‌کنی «خطای بارگیری فهرست کاربران از سرور» —————
   توکن نشست ۱۲ ساعته است و با ری‌استارت سرور هم می‌میرد؛ تا حالا کلاینت روی ۴۰۱
   فقط پیام خطا می‌گرفت و هیچ راهی جز رفرش دستی نداشت. حالا روش ورودِ آخرین نشست
   (تلگرام با initData همیشه‌در دسترس، یا نام مهمان محلی) ذخیره می‌شود و روی اولین
   ۴۰۱، ورود یک‌بار خودکار تکرار و درخواستِ همان لحظه دوباره پست می‌شود — بدون
   ریلود، بدون پیام خطا، بدون دخالت کاربر. */
type SessionKind = 'telegram' | 'local' | null;
let sessionKind: SessionKind = null;

/** روش ورود نشست جاری را به یادگیری می‌سپارد (فقط در حافظه — initData هر بار از تلگرام خوانده می‌شود) */
export function noteSessionAuth(kind: Exclude<SessionKind, null>) {
  sessionKind = kind;
}

/** نام مهمان محلی را ذخیره می‌کند تا نشست وب با ریلود خودکار بازسازده شود */
export function saveLocalSessionName(name: string) {
  try {
    if (name) localStorage.setItem(NAME_KEY, name);
    else localStorage.removeItem(NAME_KEY);
  } catch {
    /* حافظهٔ مسدود */
  }
}

export function savedLocalSessionName(): string {
  try {
    return localStorage.getItem(NAME_KEY) || '';
  } catch {
    return '';
  }
}

/** بعد از بازیابی موفق نشست صدا زده می‌شود — استور با آن SSE را با توکن تازه دوباره وصل می‌کند */
let onSessionRenewed: (() => void) | null = null;
export function setSessionRenewHandler(fn: (() => void) | null) {
  onSessionRenewed = fn;
}

/** ورود مجاز تک‌پروازی — همهٔ ۴۰۱‌های هم‌زمان روی همین یک تلاش منتظر می‌مانند */
let reauthInFlight: Promise<boolean> | null = null;
async function reauthSession(): Promise<boolean> {
  if (reauthInFlight) return reauthInFlight;
  reauthInFlight = (async () => {
    setApiToken('');
    try {
      if (sessionKind === 'telegram') {
        const initData = telegramInitData();
        if (!initData) return false;
        const res = await rawJson<ApiAuthTelegram>('/api/auth/telegram', { method: 'POST', body: JSON.stringify({ initData }) }, 6000);
        setApiToken(res.token);
        sessionKind = 'telegram';
        return true;
      }
      if (sessionKind === 'local') {
        const nm = savedLocalSessionName();
        if (!nm) return false;
        const res = await rawJson<ApiAuthLocal>('/api/auth/local', { method: 'POST', body: JSON.stringify({ name: nm }) }, 6000);
        setApiToken(res.token);
        sessionKind = 'local';
        return true;
      }
      return false;
    } catch {
      return false;
    }
  })();
  const ok = await reauthInFlight;
  reauthInFlight = null;
  if (ok) {
    try {
      onSessionRenewed?.();
    } catch {
      /* شنوندهٔ خراب بازیابی را نمی‌شکند */
    }
  }
  return ok;
}

/** POST/GET خام بدون توکن — فقط برای خود مسیرهای ورود (بدون حلقهٔ ۴۰۱) */
async function rawJson<T>(path: string, init: RequestInit, timeoutMs: number): Promise<T> {
  const res = await fetch(path, { ...init, headers: { 'Content-Type': 'application/json' }, signal: timeoutSignal(timeoutMs) });
  let json: any = null;
  try {
    json = await res.json();
  } catch {
    /* پاسخ غیر JSON */
  }
  if (!res.ok) throw new ApiError(json?.error || `HTTP ${res.status}`, { status: res.status });
  return json as T;
}

interface ApiAuthTelegram {
  ok: true;
  token: string;
  me: ApiMe;
  serverAdminId: string;
  mission?: { date: string; type: 'win' | 'play'; target: number; reward: number; title: string; progress: number; claimed: boolean };
}
interface ApiAuthLocal {
  ok: true;
  token: string;
  me: ApiMe;
}

export const apiState = {
  get mode(): ApiMode {
    return mode;
  },
  get token(): string {
    return token;
  },
};

function setMode(m: ApiMode) {
  if (mode !== m) {
    mode = m;
    listeners.forEach((l) => l());
  }
}

export function subscribeApiState(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function setApiToken(t: string) {
  token = t || '';
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* حافظهٔ مسدود — نشست فقط همین صفحه */
  }
}

export function clearApiToken() {
  setApiToken('');
}

export class ApiError extends Error {
  offline: boolean;
  status: number;
  constructor(message: string, opts?: { offline?: boolean; status?: number }) {
    super(message);
    this.offline = Boolean(opts?.offline);
    this.status = opts?.status ?? 0;
  }
}

function timeoutSignal(ms: number): AbortSignal {
  if (typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal) {
    try {
      return AbortSignal.timeout(ms);
    } catch {
      /* fallthrough */
    }
  }
  const ctrl = new AbortController();
  setTimeout(() => ctrl.abort(), ms);
  return ctrl.signal;
}

async function request<T>(path: string, init?: RequestInit, timeoutMs = 6000): Promise<T> {
  if (typeof window !== 'undefined' && window.location.protocol === 'file:') {
    setMode('offline');
    throw new ApiError('offline — no server', { offline: true });
  }
  let res: Response;
  try {
    res = await fetch(path, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(init?.headers || {}),
      },
      signal: timeoutSignal(timeoutMs),
    });
  } catch {
    setMode('offline');
    throw new ApiError('server unreachable', { offline: true });
  }
  if (mode !== 'live') setMode('live');
  let json: any = null;
  try {
    json = await res.json();
  } catch {
    /* پاسخ غیر JSON */
  }
  if (!res.ok) {
    /* ————— v97: بازیابی خودکار نشست — توکن مُرد را خودکار تازه می‌کند —————
       فقط وقتی توکنی داشتیم و ورود خودکار ممکن است؛ درخواست یک‌بار با توکن
       تازه پست می‌شود و اگر باز ۴۰۱ شد، خطای واقعی به caller برمی‌گردد. */
    if (res.status === 401 && token && sessionKind) {
      const renewed = await reauthSession();
      if (renewed) {
        try {
          const retryRes = await fetch(path, {
            ...init,
            headers: {
              'Content-Type': 'application/json',
              ...(apiState.token ? { Authorization: `Bearer ${apiState.token}` } : {}),
              ...(init?.headers || {}),
            },
            signal: timeoutSignal(timeoutMs),
          });
          let retryJson: any = null;
          try {
            retryJson = await retryRes.json();
          } catch {
            /* پاسخ غیر JSON */
          }
          if (!retryRes.ok) throw new ApiError(retryJson?.error || `HTTP ${retryRes.status}`, { status: retryRes.status });
          return retryJson as T;
        } catch (e) {
          throw e instanceof ApiError ? e : new ApiError('retry-after-reauth-failed', { status: 0 });
        }
      }
    }
    if (res.status === 401 && token) {
      /* توکن منقضی و بازیابی ممکن نشد — پاک می‌شود تا ورود دوباره انجام شود */
      setApiToken('');
    }
    if (json?.error === 'restricted') { const m = json.message || 'بن شدی؛ ۵ دقیقه از این بازی محرومی'; try { (window as any).Telegram?.WebApp?.showAlert?.(m); } catch {} }
    throw new ApiError(json?.message || json?.error || `HTTP ${res.status}`, { status: res.status });
  }
  /* v97: سخت‌گیری پاسخ — ۲۰۰ با بدنهٔ غیر JSON (پروکسی/SPA fallback) دیگر به‌عنوان
     دادهٔ معتبر قبول نمی‌شود؛ caller پیام خطای واضح می‌گیرد نه TypeError بی‌ریشه */
  if (json === null || typeof json !== 'object') {
    throw new ApiError('bad-response — server did not return JSON', { status: res.status });
  }
  return json as T;
}

/** آیا سرور زنده است؟ — فقط یک‌بار در بوت صدا زده می‌شود */
export async function apiProbe(timeoutMs = 2500): Promise<boolean> {
  if (typeof window !== 'undefined' && window.location.protocol === 'file:') {
    setMode('offline');
    return false;
  }
  try {
    const j = await request<{ ok: boolean }>('/api/health', { method: 'GET' }, timeoutMs);
    setMode(j?.ok ? 'live' : 'offline');
  } catch {
    setMode('offline');
  }
  return mode === 'live';
}

export const api = {
  /** ورود واقعی تلگرام با initData امضاشده — v97: نشست برای بازیابی خودکار ثبت می‌شود */
  authTelegram: (initData: string) =>
    request<{ ok: true; token: string; me: ApiMe; serverAdminId: string }>('/api/auth/telegram', {
      method: 'POST',
      body: JSON.stringify({ initData }),
    }).then((r) => {
      noteSessionAuth('telegram');
      return r;
    }),
  /** ورود وب/مهمان — حساب واقعی روی سرور ولی هرگز ادمین نیست — v97: نام برای بازیابی ذخیره می‌شود */
  authLocal: (name: string) =>
    request<{ ok: true; token: string; me: ApiMe }>('/api/auth/local', {
      method: 'POST',
      body: JSON.stringify({ name }),
    }).then((r) => {
      saveLocalSessionName(name);
      noteSessionAuth('local');
      return r;
    }),
  me: () => request<{ ok: true; me: ApiMe }>('/api/me'),
  bootstrap: () => request<BootstrapResp>('/api/club/bootstrap'),
  /* ————— v96: همگام‌سازی اقتصادی — پیشرفت واقعی بازیکن در دیتابیس دائمی سرور ————— */
  economy: (delta: { coins?: number; xp?: number; scores?: Record<string, { rating?: number; best?: number; wins?: number; losses?: number; plays?: number }> }) =>
    request<{ ok: true; me: ApiMe; rev: number }>('/api/economy', { method: 'POST', body: JSON.stringify(delta) }),
  ticker: () => request<{ ok: true; enabled: boolean; items: TickerApiItem[] }>('/api/ticker'),
  tickerAdd: (text: string, tone: string) =>
    request<{ ok: true; item: TickerApiItem }>('/api/ticker', { method: 'POST', body: JSON.stringify({ text, tone }) }),
  tickerPatch: (id: string, patch: { active?: boolean; text?: string }) =>
    request<{ ok: true; item: TickerApiItem }>(`/api/ticker/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  tickerRemove: (id: string) =>
    request<{ ok: true; removed: number }>(`/api/ticker/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  rooms: () => request<{ ok: true; rooms: RoomApiItem[] }>('/api/rooms'),
  roomCreate: (game: string, size: number, title?: string) =>
    request<{ ok: true; room: RoomApiItem }>('/api/rooms', { method: 'POST', body: JSON.stringify({ game, size, title }) }),
  roomJoin: (id: string) => request<{ ok: true; room: RoomApiItem }>(`/api/rooms/${encodeURIComponent(id)}/join`, { method: 'POST', body: '{}' }),
  roomLeave: (id: string) => request<{ ok: true }>(`/api/rooms/${encodeURIComponent(id)}/leave`, { method: 'POST', body: '{}' }),
  roomHeartbeat: (id: string) => request<{ ok: true }>(`/api/rooms/${encodeURIComponent(id)}/heartbeat`, { method: 'POST', body: '{}' }),
  chat: (room: string, since: number) =>
    request<{ ok: true; items: ChatApiItem[]; serverNow: number }>(`/api/chat/${encodeURIComponent(room)}?since=${since}`),
  chatSend: (room: string, text: string) =>
    request<{ ok: true; item: ChatApiItem }>(`/api/chat/${encodeURIComponent(room)}`, { method: 'POST', body: JSON.stringify({ text }) }),
  leaderboard: (game: string) =>
    request<{ ok: true; game: string; top: { id: string; name: string; photo: string; rating: number; wins: number; losses: number }[] }>(`/api/leaderboard/${encodeURIComponent(game)}`),
  submitScore: (game: string, result: 'win' | 'loss' | 'draw', score: number) =>
    request<{ ok: true; me: ApiMe; rank: number | null }>('/api/scores', { method: 'POST', body: JSON.stringify({ game, result, score }) }),
  shop: () => request<{ ok: true; open: boolean; coins: number; owned: string[]; vipPrice: number }>('/api/shop'),
  shopBuy: (itemId: string, price: number) =>
    request<{ ok: true; me: ApiMe }>('/api/shop/buy', { method: 'POST', body: JSON.stringify({ itemId, price }) }),
  /* ————— v95: شارژ کیف پول — رسید ثبت می‌شود، گلد فقط با تأیید ادمین روی سرور ————— */
  walletDeposit: (body: { currency: 'CARD' | 'TRX'; payAmount: number; coins: number; ref?: string }) =>
    request<{ ok: true; deposit: ServerDeposit }>('/api/wallet/deposit', { method: 'POST', body: JSON.stringify(body) }),
  walletDeposits: () => request<{ ok: true; deposits: ServerDeposit[] }>('/api/wallet/deposits'),
  adminDeposits: (status?: 'pending') =>
    request<{ ok: true; deposits: ServerDeposit[]; pendingCount: number }>(`/api/admin/deposits${status ? `?status=${status}` : ''}`),
  adminDepositResolve: (id: string, approve: boolean) =>
    request<{ ok: true; deposit: ServerDeposit; user: { id: string; name: string; coins: number; xp: number } | null }>(
      `/api/admin/deposits/${encodeURIComponent(id)}/resolve`,
      { method: 'POST', body: JSON.stringify({ approve }) },
    ),
  adminOverview: () => request<Record<string, number> & { ok: true }>('/api/admin/overview'),
  adminUsers: (q?: string) =>
    request<{ ok: true; users: AdminUserRow[] }>(`/api/admin/users${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  adminUserAction: (id: string, body: Record<string, unknown>) =>
    request<{ ok: true; user: Partial<AdminUserRow> }>(`/api/admin/users/${encodeURIComponent(id)}/action`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  adminConfig: () => request<{ ok: true; config: BootstrapResp['config']; serverAdminId: string }>('/api/admin/config'),
  adminSetConfig: (patch: Partial<BootstrapResp['config']>) =>
    request<{ ok: true; config: BootstrapResp['config'] }>('/api/admin/config', { method: 'PUT', body: JSON.stringify(patch) }),
  /* ————— v93: دوستی واقعی — همه روی سرور ذخیره می‌شود ————— */
  buddies: () => request<{ ok: true } & ApiBuddyView>('/api/buddies'),
  buddyRequest: (name: string, via: string) =>
    request<{ ok: true; reqId: string; target: { id: string; name: string; photo: string } }>('/api/buddies/request', {
      method: 'POST',
      body: JSON.stringify({ name, via }),
    }),
  buddyRespond: (reqId: string, accept: boolean) =>
    request<{ ok: true; accepted: boolean; friend?: ApiBuddyView['friends'][number] }>('/api/buddies/respond', {
      method: 'POST',
      body: JSON.stringify({ reqId, accept }),
    }),
  buddyCancel: (reqId: string) =>
    request<{ ok: true; removed: number }>('/api/buddies/cancel', { method: 'POST', body: JSON.stringify({ reqId }) }),
  buddyRemove: (userId: string) =>
    request<{ ok: true; removed: number }>('/api/buddies/remove', { method: 'POST', body: JSON.stringify({ userId }) }),
  /* ————— v93: دنبال‌کردن واقعی ————— */
  follow: (name: string) =>
    request<{ ok: true; added: boolean }>('/api/social/follow', { method: 'POST', body: JSON.stringify({ name }) }),
  unfollow: (name: string) =>
    request<{ ok: true; removed: number }>('/api/social/unfollow', { method: 'POST', body: JSON.stringify({ name }) }),
};

export type { TgUser };
