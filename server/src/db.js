/* ————————————————— پایگاه دادهٔ دائمی JSON (بدون وابستگی) (v92) —————————————————
   ذخیره‌سازی پایدار روی دیسک: data/db.json با نوشتن اتمی (tmp + rename) و
   debounce. هیچ دادهٔ نمونه‌ای در ابتدای کار ساخته نمی‌شود — کلاب واقعاً خالی
   شروع می‌کند و با ورود کاربران واقعی تلگرام پر می‌شود. */
import fs from 'node:fs';
import path from 'node:path';
import { CONFIG } from './config.js';

const DB_FILE = path.join(CONFIG.dataDir, 'db.json');
const BACKUP_KEEP = 5;

const DEFAULT_CONFIG = {
  tickerEnabled: true,
  shopOpen: true,
  chatEnabled: true,
  roomsEnabled: true,
  vipPriceCoins: 2500,
  coinPerWin: 100,
  coinPerDraw: 40,
  /* v98: کلید خاموش/روشن بازی‌های آفلاین — با bootstrap/SSE به همهٔ دستگاه‌ها می‌رسد */
  offlineGamesOff: false,
  /* v102: مدیریت نوتیف‌ها از پنل — ریست زنگ همهٔ بازیکنان و ارسال دوبارهٔ اعلان نسخه؛
     هر تغییر با SSE به همهٔ دستگاه‌های متصل push می‌شود */
  notifResetAt: 0,
  welcomeNotifAt: 0,
  maintenance: false,
  gameMaintenanceJson: '{}',
};

function emptyState() {
  return {
    meta: { createdAt: Date.now(), version: CONFIG.version },
    /** کاربران — کلید: شناسهٔ پایدار («tg-<id>» تلگرام یا «w-<hash>» وب/مهمان) */
    users: {},
    /** پیام‌ها: kind=ticker (نوار کادر) یا kind=chat (چت روم‌ها) */
    messages: [],
    /** میزهای باشگاه آنلاین */
    rooms: {},
    /** v93: درخواست‌های دوستی واقعی — { id, from, to, via, ts } */
    buddyReqs: [],
    /** v93: یال‌های دوستی واقعی — { a, b, since, via } */
    buddyEdges: [],
    /** v93: یال‌های دنبال‌کردن واقعی — { follower, target, ts } */
    followEdges: [],
    /** v95: رسیدهای شارژ کیف پول — گلد فقط با تأیید ادمین روی سرور اعمال می‌شود
     *  { id, userId, userName, currency, payAmount, coins, ref, ts, status, resolvedTs, resolvedBy } */
    deposits: [],
    clans: {},
    config: { ...DEFAULT_CONFIG },
  };
}

let state = emptyState();
let saveTimer = null;
let dirty = false;

/* ————— v96: شمارندهٔ بازنگری + شنونده‌های ثبت —————
   هر تغییر دیتابیس rev را بالا می‌برد و به شنونده‌ها (SSE broadcaster)
   اعلام می‌شود تا همهٔ کلاینت‌های متصل درجا هم‌گام شوند. */
let rev = 1;
const commitListeners = new Set();
export function onCommit(cb) {
  commitListeners.add(cb);
  return () => commitListeners.delete(cb);
}
function emitCommit() {
  rev += 1;
  for (const cb of commitListeners) {
    try { cb(rev); } catch { /* شنوندهٔ خراب همهٔ دیگران را نمی‌شکند */ }
  }
}


/* ————— ذخیره‌سازی ابری (Upstash Redis) —————
   اگر UPSTASH_REDIS_REST_URL/TOKEN ست باشند، کل state در Redis نگه داشته
   می‌شود تا روی هاست‌های serverless (Netlify) کاربران پاک نشوند. */
const REMOTE_URL = String(process.env.UPSTASH_REDIS_REST_URL || '').replace(/\/$/, '');
const REMOTE_TOKEN = String(process.env.UPSTASH_REDIS_REST_TOKEN || '');
const REMOTE_KEY = 'bombclub:db';
let remoteSavePromise = null;

async function remoteCmd(cmd) {
  const r = await fetch(REMOTE_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${REMOTE_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmd),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `upstash ${r.status}`);
  return j.result;
}

function applyParsed(parsed) {
  state = {
    ...emptyState(),
    ...parsed,
    meta: { ...emptyState().meta, ...(parsed.meta || {}) },
    users: parsed.users && typeof parsed.users === 'object' ? parsed.users : {},
    messages: Array.isArray(parsed.messages) ? parsed.messages : [],
    rooms: parsed.rooms && typeof parsed.rooms === 'object' ? parsed.rooms : {},
    buddyReqs: Array.isArray(parsed.buddyReqs) ? parsed.buddyReqs : [],
    buddyEdges: Array.isArray(parsed.buddyEdges) ? parsed.buddyEdges : [],
    followEdges: Array.isArray(parsed.followEdges) ? parsed.followEdges : [],
    deposits: Array.isArray(parsed.deposits) ? parsed.deposits : [],
    clans: parsed.clans && typeof parsed.clans === 'object' ? parsed.clans : {},
    config: { ...DEFAULT_CONFIG, ...(parsed.config || {}) },
  };
}

async function ensureLoaded() {
  if (!REMOTE_URL || !REMOTE_TOKEN) return;
  if (remoteSavePromise) { try { await remoteSavePromise; } catch {} }
  try {
    const raw = await remoteCmd(['GET', REMOTE_KEY]);
    if (raw) applyParsed(JSON.parse(raw));
  } catch (e) {
    console.error('[db] remote load failed:', e.message);
  }
}

function remoteSave() {
  if (!REMOTE_URL || !REMOTE_TOKEN) return;
  const payload = JSON.stringify(state);
  remoteSavePromise = remoteCmd(['SET', REMOTE_KEY, payload])
    .then(() => { dirty = false; })
    .catch((e) => console.error('[db] remote save failed:', e.message));
}

async function flushRemote() {
  if (remoteSavePromise) { try { await remoteSavePromise; } catch {} remoteSavePromise = null; }
}

function load() {
  try {
    fs.mkdirSync(CONFIG.dataDir, { recursive: true });
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      state = {
        ...emptyState(),
        ...parsed,
        meta: { ...emptyState().meta, ...(parsed.meta || {}) },
        users: parsed.users && typeof parsed.users === 'object' ? parsed.users : {},
        messages: Array.isArray(parsed.messages) ? parsed.messages : [],
        rooms: parsed.rooms && typeof parsed.rooms === 'object' ? parsed.rooms : {},
        buddyReqs: Array.isArray(parsed.buddyReqs) ? parsed.buddyReqs : [],
        buddyEdges: Array.isArray(parsed.buddyEdges) ? parsed.buddyEdges : [],
        followEdges: Array.isArray(parsed.followEdges) ? parsed.followEdges : [],
        deposits: Array.isArray(parsed.deposits) ? parsed.deposits : [],
    clans: parsed.clans && typeof parsed.clans === 'object' ? parsed.clans : {},
        config: { ...DEFAULT_CONFIG, ...(parsed.config || {}) },
      };
    }
  } catch (e) {
    /* فایل خراب — از پشتیبان بازیابی یا شروع تازه با هشدار */
    console.error('[db] load failed:', e.message);
    state = emptyState();
  }
}

function writeNow() {
  try {
    fs.mkdirSync(CONFIG.dataDir, { recursive: true });
    const tmp = `${DB_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(state, null, 1), 'utf8');
    /* پشتیبان چرخشی سبک قبل از جایگزینی */
    try {
      if (fs.existsSync(DB_FILE)) {
        fs.copyFileSync(DB_FILE, `${DB_FILE}.bak`);
      }
    } catch { /* پشتیبان اختیاری است */ }
    fs.renameSync(tmp, DB_FILE);
    dirty = false;
    emitCommit();
  } catch (e) {
    console.error('[db] save failed:', e.message);
  }
}

function scheduleSave() {
  dirty = true;
  remoteSave();
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    if (dirty) writeNow();
  }, 300);
}

export const db = {
  load,
  ensureLoaded,
  flushRemote,
  get state() {
    return state;
  },
  /** v96: شمارهٔ بازنگری فعلی دیتابیس — کلاینت با تغییرش درجا هم‌گام می‌شود */
  get rev() {
    return rev;
  },
  saveNow: writeNow,
  save: scheduleSave,
  config() {
    return state.config;
  },
  setConfig(patch) {
    for (const [k, v] of Object.entries(patch || {})) {
      if (k in state.config && (typeof v === 'boolean' || typeof v === 'number' || typeof v === 'string')) {
        state.config[k] = v;
      }
    }
    scheduleSave();
    return state.config;
  },
  /* ————— کاربران ————— */
  getUser(id) {
    return state.users[id] || null;
  },
  allUsers() {
    return Object.values(state.users);
  },
  upsertUser(user) {
    state.users[user.id] = user;
    scheduleSave();
    return user;
  },
  /* ————— پیام‌ها ————— */
  addMessage(msg) {
    state.messages.push(msg);
    /* سقف نگهداری: ۲۰۰۰ پیام آخر (ticker + chat) */
    if (state.messages.length > 2000) state.messages = state.messages.slice(-2000);
    scheduleSave();
    return msg;
  },
  /* ————— میزها ————— */
  sweepRooms(maxIdleMs = 2 * 60_000) {
    const now = Date.now();
    let changed = false;
    for (const id of Object.keys(state.rooms)) {
      const room = state.rooms[id];
      const anyAlive = (room.members || []).some((m) => now - (m.lastSeen || 0) < maxIdleMs);
      if (!anyAlive && !room.closed) {
        room.closed = true;
        room.closedAt = now;
        changed = true;
      }
      if (room.closed && now - (room.closedAt || now) > 10 * 60_000) {
        delete state.rooms[id];
        changed = true;
      }
    }
    if (changed) scheduleSave();
  },
};

/* پاک‌سازی دوره‌ای + ذخیرهٔ اطمینان هنگام خاموشی */
setInterval(() => {
  try {
    db.sweepRooms();
    if (dirty) writeNow();
  } catch { /* noop */ }
}, 30_000).unref?.();
process.on('SIGINT', () => { if (dirty) writeNow(); process.exit(0); });
process.on('SIGTERM', () => { if (dirty) writeNow(); process.exit(0); });
