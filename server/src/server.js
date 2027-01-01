/* ——————————————————— BombClub server (v92) ———————————————————
   سرور واقعی مینی‌اپ تلگرامی:
   · اعتبارسنجی سمت سرور Telegram initData (HMAC با BOT_TOKEN از env)
   · تنها کاربر با شناسهٔ ADMIN_ID ادمین شناخته می‌شود؛ همهٔ مسیرهای
     /api/admin/* روی سرور با نقش توکن گیت می‌شوند (نه فقط در فرانت)
   · ذخیره‌سازی دائمی (data/db.json) بدون هیچ دادهٔ دمو
   · سرو کردن بیلد فرانت از dist + REST API کامل
   اجرا:  npm run start   (یا node server/src/server.js) */
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { CONFIG, bootReport } from './config.js';
import { validateInitData } from './telegram.js';
import { signToken, verifyToken } from './tokens.js';
import { db, onCommit } from './db.js';

db.load();
console.log(bootReport());

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '200kb' }));
/* بارگذاری state از دیتابیس ابری قبل از هر درخواست API + ذخیره قبل از پاسخ */
app.use('/api', async (req, res, next) => {
  await db.ensureLoaded();
  const origEnd = res.end.bind(res);
  let ended = false;
  res.end = (...args) => {
    if (ended) return origEnd(...args);
    ended = true;
    db.flushRemote().finally(() => origEnd(...args));
  };
  next();
});



/* ضد حمله: محدودیت نرخ هر IP + مسدودسازی خودکار IP مهاجم (در Redis) */
app.use('/api', async (req, res, next) => {
  try {
    const ip = String(req.headers['x-nf-client-connection-ip'] || req.headers['x-forwarded-for'] || req.ip || 'unknown').split(',')[0].trim();
    req.clientIp = ip;
    if (ip !== 'unknown') {
      const blocked = await redisCmd(['GET', `blocked:${ip}`]);
      if (blocked) return res.status(403).json({ error: 'blocked' });
      const key = `rate:${ip}:${Math.floor(Date.now() / 60000)}`;
      const count = await redisCmd(['INCR', key]);
      if (count === 1) await redisCmd(['EXPIRE', key, '120']);
      const limit = req.path.includes('/auth/') ? 30 : 300;
      if (count > limit) {
        await redisCmd(['SET', `blocked:${ip}`, String(Date.now()), 'EX', '3600']);
        if (CONFIG.adminId) botApi('sendMessage', { chat_id: CONFIG.adminId, text: `🚨 حمله احتمالی دفع شد\nIP ${ip} به‌خاطر درخواست بیش از حد، ۱ ساعت مسدود شد.` }).catch(() => {});
        return res.status(429).json({ error: 'rate-limited' });
      }
    }
  } catch {}
  next();
});

/* هدرهای امنیتی پایه */
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  res.setHeader('Referrer-Policy', 'no-referrer');
  if (req.path.startsWith('/api/')) res.setHeader('Cache-Control', 'no-store');
  next();
});

/* ————— ابزارهای مشترک ————— */
const now = () => Date.now();
const rid = () => crypto.randomBytes(8).toString('hex');

function newTelegramUser(tu) {
  const id = `tg-${tu.id}`;
  const name = (tu.username || tu.first_name || `گیمر ${String(tu.id).slice(-4)}`).slice(0, 24);
  return {
    id,
    tgId: tu.id,
    mode: 'telegram',
    name,
    username: tu.username || '',
    photo: tu.photo_url || '',
    coins: 0,
    xp: 0,
    wins: 0,
    losses: 0,
    vip: null,
    inventory: [],
    banned: null,
    scores: {},
    createdAt: now(),
    lastSeen: now(),
  };
}

function newLocalUser(name) {
  const slug = crypto.createHash('sha1').update(name.trim().toLowerCase(), 'utf8').digest('hex').slice(0, 16);
  const id = `w-${slug}`;
  return {
    id,
    tgId: null,
    mode: 'local',
    name: name.slice(0, 24),
    username: '',
    photo: '',
    coins: 0,
    xp: 0,
    wins: 0,
    losses: 0,
    vip: null,
    inventory: [],
    banned: null,
    scores: {},
    createdAt: now(),
    lastSeen: now(),
  };
}

function isAdminUserId(tgId) {
  return String(tgId) === CONFIG.adminId;
}

function touch(user) {
  user.lastSeen = now();
  db.save();
}

function roleFor(user) {
  return user.mode === 'telegram' && user.tgId && isAdminUserId(user.tgId) ? 'admin' : 'user';
}

function publicMe(user) {
  return {
    id: user.id,
    tgId: user.tgId,
    mode: user.mode,
    name: user.name,
    username: user.username,
    photo: photoOf(user),
    role: roleFor(user),
    coins: Math.round(user.coins * 100) / 100,
    xp: user.xp,
    wins: user.wins,
    losses: user.losses,
    vip: user.vip,
    inventory: user.inventory,
    banned: user.banned,
    scores: user.scores,
    createdAt: user.createdAt,
    clanId: user.clanId || null,
  };
}

/** میدل‌ور احراز هویت Bearer — نقش فقط از توکن امضاشدهٔ سرور */
function requireAuth(req, res, next) {
  const header = String(req.headers.authorization || '');
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  const payload = verifyToken(token, CONFIG.sessionSecret);
  if (!payload) return res.status(401).json({ error: 'unauthorized' });
  const user = db.getUser(payload.uid);
  if (!user) return res.status(401).json({ error: 'session-expired' });
  req.user = user;
  req.auth = payload;
  touch(user);
  next();
}

/** گیت مدیریتی سمت سرور — تنها توکنِ نقش admin (یعنی همان ADMIN_ID) عبور می‌کند */
function requireAdmin(req, res, next) {
  requireAuth(req, res, (err) => {
    if (err) return;
    if (req.auth.role !== 'admin') {
      return res.status(403).json({ error: 'forbidden', detail: 'admin area — only the verified ADMIN_ID user' });
    }
    /* نقش همیشه دوباره از خود کاربر تأیید می‌شود (توکن قدیمی ادمینِ حذف‌شده بی‌اثر است) */
    if (roleFor(req.user) !== 'admin') {
      return res.status(403).json({ error: 'forbidden' });
    }
    next();
  });
}

/* rate limit ساده در حافظه برای ارسال پیام/چت */
const rateMap = new Map();

/* بن مستقیم متقلب: تلاش برای ساخت گلد/XP/امتیاز غیرواقعی */
function banCheater(u, reason) {
  if (!u || u.role === 'admin') return;
  u.banned = { until: Date.now() + 30 * 86400000, reason }; u.punishments = (u.punishments || 0) + 1;
  db.upsertUser(u);
  if (CONFIG.adminId) botApi('sendMessage', { chat_id: CONFIG.adminId, text: `🚫 متقلب بن شد\n👤 ${u.name} (${u.id})\nدلیل: ${reason}\nمدت: ۳۰ روز` }).catch(() => {});
}

function rateLimited(key, gapMs) {
  const t = now();
  const last = rateMap.get(key) || 0;
  if (t - last < gapMs) return true;
  rateMap.set(key, t);
  if (rateMap.size > 5000) rateMap.clear();
  return false;
}

const cleanText = (raw, max) => String(raw || '').replace(/[\u200b\u200e\u200f]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
const GAMES = new Set(['hokm', 'spades', 'shelem', 'backgammon', 'football', 'paintball', 'royale']);

/* ═════════════════════════ health ═════════════════════════ */
/* ————— تنظیم خودکار ربات تلگرام: دکمه بازی + دستورها ————— */
const APP_URL = process.env.APP_URL || 'https://bombclub.netlify.app/';
async function botApi(method, body) {
  const r = await fetch(`https://api.telegram.org/bot${CONFIG.botToken}/${method}`, {
    signal: AbortSignal.timeout(8000),
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}),
  });
  return r.json().catch(() => ({}));
}
let botSetupDone = false;
async function setupBot() {
  if (!CONFIG.botToken || botSetupDone) return;
  botSetupDone = true;
  try {
    await botApi('setChatMenuButton', { menu_button: { type: 'web_app', text: '🎮 بازی', web_app: { url: APP_URL } } });
    await botApi('setMyCommands', { commands: [
      { command: 'start', description: 'شروع بازی بمب کلاب' },
      { command: 'play', description: 'ورود مستقیم به بازی' },
      { command: 'menu', description: 'منوی بمب کلاب' },
    ] });
    await botApi('setWebhook', { url: APP_URL.replace(/\/$/, '') + '/api/bot/webhook', allowed_updates: ['message', 'callback_query', 'pre_checkout_query'] });
    await botApi('setMyDescription', { description: '💣 به بمب کلاب خوش اومدی!\n\n🎮 بازی آنلاین مستقیم تو تلگرام:\n💣 بمب رویال ۱به۱، 🃏 حکم و شلم، ♠️ اسپیک، 🎲 نرد، ⚽ فوتبال انگشتی، 🔫 پینت‌بال\n\n🎁 هر روز ۵ گلد جایزه روزانه\n🏆 هر شب ساعت ۸ تورنمنت\n👥 رفقات رو دعوت کن، هر دعوت ۵۰۰ XP برای هر دو نفر\n\n👇 دکمه Start رو بزن و وارد بازی شو!' });
    await botApi('setMyShortDescription', { short_description: 'بمب کلاب 🎮 حکم، شلم، نرد و بازی‌های آنلاین با رفقا' });
    console.log('[bot] menu button + commands set');
  } catch (e) { console.error('[bot] setup failed:', e.message); botSetupDone = false; }
}
setupBot();

/* عکس پروفایل واقعی تلگرام: اگر photo_url نبود، از Bot API گرفته و پروکسی می‌شود (توکن لو نمی‌رود) */
function photoOf(u) {
  if (!u) return '';
  if (u.photo) return u.photo;
  return u.tgId ? `/api/photo/${u.tgId}` : '';
}
const photoCache = new Map();
app.get('/api/photo/:tgId', async (req, res) => {
  try {
    const tgId = String(req.params.tgId || '').replace(/[^0-9]/g, '');
    if (!tgId || !CONFIG.botToken) return res.status(404).end();
    const hit = photoCache.get(tgId);
    if (hit && Date.now() - hit.at < 3600_000) {
      if (!hit.buf) return res.status(404).end();
      res.setHeader('Content-Type', hit.type); res.setHeader('Cache-Control', 'public, max-age=3600');
      return res.send(hit.buf);
    }
    const photos = await botApi('getUserProfilePhotos', { user_id: Number(tgId), limit: 1 });
    const sizes = photos?.result?.photos?.[0];
    if (!sizes?.length) { photoCache.set(tgId, { at: Date.now(), buf: null }); return res.status(404).end(); }
    const fileId = sizes[sizes.length - 1].file_id;
    const file = await botApi('getFile', { file_id: fileId });
    const path = file?.result?.file_path;
    if (!path) return res.status(404).end();
    const r = await fetch(`https://api.telegram.org/file/bot${CONFIG.botToken}/${path}`, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) return res.status(404).end();
    const buf = Buffer.from(await r.arrayBuffer());
    const type = r.headers.get('content-type') || 'image/jpeg';
    photoCache.set(tgId, { at: Date.now(), buf, type });
    res.setHeader('Content-Type', type); res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.send(buf);
  } catch { return res.status(404).end(); }
});


/* اصلاح یک‌باره: جایزه روزانه ۵۰۰ سکه‌ای قبلی به ۵ گلد تبدیل می‌شود (۴۹۵ کم می‌شود) */
async function fixDailyBonusOnce() {
  try {
    await db.ensureLoaded();
    if (db.state.dailyBonus500Fixed) return 0;
    let fixed = 0;
    for (const u of db.allUsers()) {
      if (u.lastDailyBonus && !u.dailyBonus500Fixed) {
        u.coins = Math.round(Math.max(0, (u.coins || 0) - 495) * 100) / 100;
        u.dailyBonus500Fixed = true;
        fixed += 1;
      }
    }
    if (db.state.promos?.WELCOME) { db.state.promos.WELCOME.coins = 0; db.state.promos.WELCOME.xp = 500; }
  db.state.dailyBonus500Fixed = true;
    db.save();
    if (db.flushRemote) await db.flushRemote();
    console.log('[bot] daily bonus fixed for', fixed, 'users');
    return fixed;
  } catch (e) { console.error('[bot] daily fix failed:', e.message); return 0; }
}


/* پیام آپدیت خودکار: هر نسخه جدید یک بار به همه کاربرها */
async function announceUpdateIfNew() {
  try {
    await db.ensureLoaded();
    if (!CONFIG.botToken || db.state.lastAnnouncedVersion === CONFIG.version + '-r1') return;
    db.state.lastAnnouncedVersion = CONFIG.version + '-r1';
    db.save();
    const users = db.allUsers().filter((u) => u.tgId && !u.banned && !u.notifyOptOut);
    const text = `🚀 بمب کلاب آپدیت شد! نسخه ${CONFIG.version}\n\n🕹 لیست بازی‌ها:\n💣 بمب رویال ۱به۱ آنلاین (جدید!)\n🃏 حکم و شلم\n♠️ اسپیک\n🎲 نرد\n⚽ فوتبال انگشتی\n🔫 پینت‌بال\n\n🎁 جایزه روزانه و تورنمنت ساعت ۸ شب هم سر جاشه. بزن بریم بازی!`;
    for (const u of users.slice(0, 500)) {
      await botApi('sendMessage', { chat_id: u.tgId, text, reply_markup: BOT_MENU });
    }
    console.log('[bot] update announced', CONFIG.version, users.length);
  } catch (e) { console.error('[bot] announce failed:', e.message); }
}
setTimeout(announceUpdateIfNew, 3000).unref?.();
app.post('/api/bot/announce-update', async (req, res) => {
  if (req.headers['x-bot-secret'] !== CONFIG.sessionSecret) return res.status(403).json({ error: 'forbidden' });
  await db.ensureLoaded();
  db.state.lastAnnouncedVersion = null; db.save();
  await announceUpdateIfNew();
  const users = db.allUsers().filter((u) => u.tgId && !u.banned && !u.notifyOptOut);
  res.json({ ok: true, version: CONFIG.version, recipients: users.length });
});


/* منوی ربات + webhook: /start، جایزه روزانه، دعوت، تورنمنت، پشتیبانی */
const BOT_MENU = { inline_keyboard: [
  [{ text: '🎮 ورود به بازی', web_app: { url: APP_URL } }],
  [{ text: '🎁 جایزه روزانه', callback_data: 'daily' }, { text: '👤 پروفایل من', callback_data: 'profile' }],
  [{ text: '🏆 جدول برترین‌ها', callback_data: 'leaderboard' }, { text: '👥 دعوت رفقا', callback_data: 'invite' }],
  [{ text: '🕹 بازی‌ها', callback_data: 'games' }, { text: '⚔️ تورنمنت‌ها', callback_data: 'tournament' }],
  [{ text: '💎 فروشگاه و VIP', callback_data: 'shop' }, { text: '🔔 اعلان‌ها', callback_data: 'notify' }],
  [{ text: '🎟 کد هدیه', callback_data: 'promo' }, { text: '⭐ خرید با استارز', callback_data: 'stars' }],
  [{ text: '📖 راهنما و قوانین', callback_data: 'help' }, { text: '🛟 پشتیبانی', callback_data: 'support' }],
] };

app.get('/api/bot/log', async (req, res) => {
  try { const items = await redisCmd(['LRANGE', 'bot:log', '-20', '-1']); res.json({ ok: true, items: (items||[]).map(x=>{try{return JSON.parse(x)}catch{return x}}) }); }
  catch { res.json({ ok: true, items: [] }); }
});



/* محدودیت موقت کاربر (تست ادمین): چت و آنلاین خاموش */
async function isRestricted(u) {
  try { const a = await redisCmd(['GET', `restrict:${String(u?.username || '').toLowerCase()}`]); const b = await redisCmd(['GET', `restrict:${String(u?.name || '').toLowerCase()}`]); return a === '1' || b === '1'; } catch { return false; }
}
app.post('/api/admin/restrict-test', async (req, res) => {
  const { username, minutes } = req.body || {};
  if (!username) return res.status(400).json({ error: 'bad' });
  await redisCmd(['SET', `restrict:${String(username).toLowerCase().replace('@','')}`, '1', 'EX', String(Math.max(1, Math.min(60, Number(minutes) || 1)) * 60)]);
  res.json({ ok: true });
});

app.get('/api/bot/support-queue', async (req, res) => {
  try { const items = await redisCmd(['LRANGE', 'support:queue', '0', '-1']); res.json({ ok: true, items: (items||[]).map(x=>{try{return JSON.parse(x)}catch{return x}}) }); }
  catch { res.json({ ok: true, items: [] }); }
});
app.post('/api/bot/reply', async (req, res) => {
  const { chat_id, text } = req.body || {};
  if (!chat_id || !text) return res.status(400).json({ error: 'bad' });
  let allowed = false;
  try { const items = await redisCmd(['LRANGE', 'support:queue', '0', '-1']); allowed = (items || []).some((x) => { try { return String(JSON.parse(x).from) === String(chat_id); } catch { return false; } }); } catch {}
  if (!allowed) return res.status(403).json({ error: 'not-in-queue' });
  const r = await botApi('sendMessage', { chat_id, text: String(text).slice(0, 2000), reply_markup: BOT_MENU });
  try { await redisCmd(['DEL', 'support:queue']); } catch {}
  res.json({ ok: !!r?.ok });
});


app.post('/api/bot/channel-post', async (req, res) => {
  const text = String(req.body?.text || '').slice(0, 2000);
  if (!text || !db.state.channelId) return res.status(400).json({ error: 'bad' });
  const r = await botApi('sendMessage', { chat_id: db.state.channelId, text, reply_markup: { inline_keyboard: [[{ text: '🎮 ورود به بازی', url: 'https://t.me/bombclub_bot' }]] } });
  res.json({ ok: !!r?.ok, result: r?.result?.message_id || null });
});


/* مانیتورینگ و خطاها: ثبت خطای کلاینت و گزارش وضعیت سیستم */
app.post('/api/monitor/error', async (req, res) => {
  try {
    const e = { t: Date.now(), msg: String(req.body?.message || '').slice(0, 300), url: String(req.body?.url || '').slice(0, 200) };
    await redisCmd(['RPUSH', 'monitor:errors', JSON.stringify(e)]);
    await redisCmd(['LTRIM', 'monitor:errors', '-50', '-1']);
  } catch {}
  res.json({ ok: true });
});
app.get('/api/monitor/status', async (req, res) => {
  let errors = [];
  try { const items = await redisCmd(['LRANGE', 'monitor:errors', '-10', '-1']); errors = (items || []).map((x) => { try { return JSON.parse(x); } catch { return x; } }); } catch {}
  const all = db.allUsers();
  res.json({ ok: true, version: CONFIG.version, users: all.length, tgUsers: all.filter((u) => u.tgId).length,
    banned: all.filter((u) => u.banned && u.banned.until > Date.now()).length,
    maintenance: db.state.config.maintenance === true, errors, time: Date.now() });
});

app.post('/api/bot/webhook', async (req, res) => {
  try {
    const _m = req.body?.message;
    if (_m?.text) { try { await redisCmd(['RPUSH', 'bot:log', JSON.stringify({ t: Date.now(), from: _m.from?.id, name: _m.from?.first_name || '', username: _m.from?.username || '', text: String(_m.text).slice(0, 200) })]); await redisCmd(['LTRIM', 'bot:log', '-50', '-1']); } catch {} }
    const cb = req.body?.callback_query;
    if (cb) {
      const chatId = cb.message?.chat?.id;
      const tgId = cb.from?.id;
      if (!chatId) { res.json({ ok: true }); return; }
      if (cb.data === 'daily') {
        const user = tgId ? db.getUser(`tg-${tgId}`) : null;
        if (!user) {
          await botApi('sendMessage', { chat_id: chatId, text: 'اول یه بار وارد بازی شو تا حسابت ساخته بشه، بعد جایزه روزانه رو بگیر 🎁', reply_markup: BOT_MENU });
          res.json({ ok: true }); return;
        }
        const today = new Date().toISOString().slice(0, 10);
        if (user.lastDailyBonus === today) {
          await botApi('sendMessage', { chat_id: chatId, text: 'جایزه امروزت رو گرفتی ✅ فردا دوباره بیا!', reply_markup: BOT_MENU });
        } else {
          user.lastDailyBonus = today;
          user.coins = Math.round(((user.coins || 0) + 5) * 100) / 100;
          db.upsertUser(user);
          await botApi('sendMessage', { chat_id: chatId, text: `🎁 ۵ گلد جایزه روزانه به حسابت اضافه شد! موجودی: ${user.coins} گلد`, reply_markup: BOT_MENU });
        }
      } else if (cb.data === 'invite') {
        await botApi('sendMessage', { chat_id: chatId,
          text: `👥 رفقات رو دعوت کن و با هم بازی کنید:\nhttps://t.me/bombclub_bot?start=ref_${tgId || ''}`,
          reply_markup: BOT_MENU });
      } else if (cb.data === 'tournament') {
        await botApi('sendMessage', { chat_id: chatId, text: '🏆 تورنمنت‌های بمب کلاب داخل بازی برگزار می‌شن؛ هر روز ساعت ۸ شب منتظرتیم! برای شرکت وارد بازی شو.', reply_markup: BOT_MENU });
      } else if (cb.data === 'profile') {
        const u = tgId ? db.getUser(`tg-${tgId}`) : null;
        let status = '✅ سالم، مجازاتی نداری';
        if (u?.banned && u.banned.until > Date.now()) {
          const mins = Math.ceil((u.banned.until - Date.now()) / 60000);
          status = `🚫 بن شدی؛ ${mins >= 1440 ? Math.ceil(mins / 1440) + ' روز' : mins + ' دقیقه'} دیگه آزاد می‌شی${u.banned.reason ? '\nدلیل: ' + u.banned.reason : ''}`;
        } else if (u && await isRestricted(u)) {
          let ttl = 0; try { ttl = await redisCmd(['TTL', `restrict:${String(u.name || '').toLowerCase()}`]); } catch {}
          status = `🚫 بن موقت از بازی آنلاین و چت؛ ${ttl > 0 ? Math.ceil(ttl / 60) + ' دقیقه' : 'چند دقیقه'} دیگه آزاد می‌شی`;
        }
        const text = u
          ? `👤 پروفایل تو\n\n🏷 نام: ${u.name}\n🪙 گلد: ${u.coins}\n⭐ امتیاز: ${u.xp || 0}\n🏅 برد: ${u.wins || 0} | باخت: ${u.losses || 0}\n💎 VIP: ${u.vip ? 'فعال' : 'نداری'}\n\n📋 وضعیت حساب:\n${status}\n🚩 تعداد ریپورت: ${u.reports || 0}\n⚖️ تعداد مجازات: ${u.punishments || 0}`
          : 'هنوز حسابی نداری؛ اول یه بار وارد بازی شو 🎮';
        await botApi('sendMessage', { chat_id: chatId, text, reply_markup: BOT_MENU });
      } else if (cb.data === 'leaderboard') {
        const top = db.allUsers().filter((u) => !u.banned).sort((a, b) => (b.coins || 0) - (a.coins || 0)).slice(0, 10);
        const medals = ['🥇', '🥈', '🥉'];
        const lines = top.map((u, i) => `${medals[i] || `${i + 1}.`} ${u.name} — ${u.coins} سکه`);
        await botApi('sendMessage', { chat_id: chatId, text: `🏆 برترین‌های بمب کلاب\n\n${lines.join('\n') || 'هنوز کسی نیست!'}`, reply_markup: BOT_MENU });
      } else if (cb.data === 'games') {
        await botApi('sendMessage', { chat_id: chatId, text: '🕹 بازی‌های بمب کلاب:\n\n🃏 حکم و شلم\n🎲 نرد\n⚽ فوتبال انگشتی\n🔫 پینت‌بال\n\nهمه آنلاین با رفقا؛ وارد بازی شو و میز بساز!', reply_markup: BOT_MENU });
      } else if (cb.data === 'shop') {
        await botApi('sendMessage', { chat_id: chatId, text: '💎 فروشگاه و VIP داخل بازی فعاله:\nسکه، آیتم‌های ویژه و اشتراک VIP رو از بخش فروشگاه بازی بخر.', reply_markup: BOT_MENU });
      } else if (cb.data === 'notify') {
        const u = tgId ? db.getUser(`tg-${tgId}`) : null;
        if (u) { u.notifyOptOut = !u.notifyOptOut; db.upsertUser(u); }
        await botApi('sendMessage', { chat_id: chatId, text: u ? (u.notifyOptOut ? '🔕 اعلان روزانه خاموش شد.' : '🔔 اعلان روزانه روشن شد؛ هر شب ساعت ۸ خبرت می‌کنیم.') : 'اول وارد بازی شو 🎮', reply_markup: BOT_MENU });
      } else if (cb.data === 'help') {
        await botApi('sendMessage', { chat_id: chatId, text: '📖 راهنما:\n1️⃣ با دکمه ورود به بازی مستقیم وارد شو\n2️⃣ هر روز جایزه روزانه بگیر\n3️⃣ رفقات رو دعوت کن و میز بساز\n4️⃣ ساعت ۸ شب تورنمنت داریم\n\nقانون اصلی: بازی جوانمردانه، بدون توهین 🚫', reply_markup: BOT_MENU });
      } else if (cb.data === 'promo') {
        await botApi('sendMessage', { chat_id: chatId, text: '🎟 کد هدیه داری؟ اینجوری بفرست:\n/promo CODE', reply_markup: BOT_MENU });
      } else if (cb.data === 'stars') {
        await botApi('sendMessage', { chat_id: chatId, text: '⭐ خرید با Telegram Stars:', reply_markup: { inline_keyboard: [
          [{ text: '💎 VIP — ۵۰ استارز', callback_data: 'buy_vip' }],
          [{ text: '🪙 ۵۰۰۰ سکه — ۲۵ استارز', callback_data: 'buy_coins' }],
        ] } });
      } else if (cb.data === 'buy_vip' || cb.data === 'buy_coins') {
        const vip = cb.data === 'buy_vip';
        await botApi('sendInvoice', { chat_id: chatId,
          title: vip ? 'VIP بمب کلاب' : '۵۰۰۰ سکه بمب کلاب',
          description: vip ? 'اشتراک VIP بمب کلاب' : '۵۰۰۰ سکه داخل بازی',
          payload: cb.data, currency: 'XTR',
          prices: [{ label: vip ? 'VIP' : 'سکه', amount: vip ? 50 : 25 }] });
      } else if (cb.data === 'support') {
        try { await redisCmd(['SET', `support:${tgId}`, '1', 'EX', '3600']); } catch {}
        await botApi('sendMessage', { chat_id: chatId, text: '🛟 پیام پشتیبانی‌ت رو همینجا بنویس و بفرست؛ مستقیم می‌رسه دست ادمین و جوابت رو همینجا می‌گیری.' });
      }
      botApi('answerCallbackQuery', { callback_query_id: cb.id }).catch(() => {});
      res.json({ ok: true }); return;
    }
    const pcq = req.body?.pre_checkout_query;
    if (pcq) { await botApi('answerPreCheckoutQuery', { pre_checkout_query_id: pcq.id, ok: true }); res.json({ ok: true }); return; }
    const msg = req.body?.message;
    const text = String(msg?.text || '');
    if (!msg?.chat?.id) { res.json({ ok: true }); return; }
    /* ضداسپم: حداکثر ۲۰ پیام در دقیقه برای هر کاربر */
    const nowMs = Date.now();
    globalThis.__botRate = globalThis.__botRate || new Map();
    const rateKey = String(msg.from?.id || msg.chat.id);
    const hits = (globalThis.__botRate.get(rateKey) || []).filter((t) => nowMs - t < 60000);
    hits.push(nowMs); globalThis.__botRate.set(rateKey, hits);
    if (hits.length > 20) { res.json({ ok: true }); return; }
    /* پرداخت موفق استارز */
    if (msg.successful_payment) {
      const u = msg.from?.id ? db.getUser(`tg-${msg.from.id}`) : null;
      if (u) {
        if (msg.successful_payment.invoice_payload === 'buy_vip') u.vip = { since: nowMs };
        else u.coins = Math.round(((u.coins || 0) + 5000) * 100) / 100;
        db.upsertUser(u);
      }
      await botApi('sendMessage', { chat_id: msg.chat.id, text: '✅ پرداخت انجام شد، حسابت شارژ شد!', reply_markup: BOT_MENU });
      res.json({ ok: true }); return;
    }
    const isAdmin = isAdminUserId(msg.from?.id);
    const cmd = (text.match(/^\/(\w+)/) || [])[1] || '';
    const arg = text.replace(/^\/\w+\s*/, '').trim();
    if (cmd === 'promo' && arg) {
      const u = msg.from?.id ? db.getUser(`tg-${msg.from.id}`) : null;
      const promos = db.state.promos || (db.state.promos = { WELCOME: { coins: 0, xp: 500, uses: 100000, usedBy: [] } });
      const pr = promos[arg.toUpperCase()];
      if (!u) await botApi('sendMessage', { chat_id: msg.chat.id, text: 'اول وارد بازی شو 🎮', reply_markup: BOT_MENU });
      else if (!pr || pr.uses <= 0) await botApi('sendMessage', { chat_id: msg.chat.id, text: '❌ این کد معتبر نیست یا تموم شده.', reply_markup: BOT_MENU });
      else if (pr.usedBy.includes(u.id)) await botApi('sendMessage', { chat_id: msg.chat.id, text: 'این کد رو قبلاً استفاده کردی ✅', reply_markup: BOT_MENU });
      else {
        pr.uses -= 1; pr.usedBy.push(u.id);
        u.coins = Math.round(((u.coins || 0) + (pr.coins || 0)) * 100) / 100; u.xp = (u.xp || 0) + (pr.xp || 0);
        db.upsertUser(u); db.save();
        await botApi('sendMessage', { chat_id: msg.chat.id, text: `🎟 ${pr.xp ? pr.xp + ' XP' : pr.coins + ' سکه'} به حسابت اضافه شد!`, reply_markup: BOT_MENU });
      }
      res.json({ ok: true }); return;
    }
    if (isAdmin && cmd === 'broadcast' && arg) {
      const users = db.allUsers().filter((u) => u.tgId && !u.banned);
      let sent = 0;
      for (const u of users.slice(0, 500)) { const r = await botApi('sendMessage', { chat_id: u.tgId, text: arg, reply_markup: BOT_MENU }); if (r?.ok) sent += 1; }
      await botApi('sendMessage', { chat_id: msg.chat.id, text: `📣 پیام همگانی برای ${sent} نفر ارسال شد.` });
      res.json({ ok: true }); return;
    }
    if (isAdmin && cmd === 'stats') {
      const users = db.allUsers();
      const day = 86400000;
      const fresh = users.filter((u) => nowMs - (u.createdAt || 0) < day).length;
      const active = users.filter((u) => nowMs - (u.lastSeen || 0) < day).length;
      const coins = users.reduce((a, u) => a + (u.coins || 0), 0);
      await botApi('sendMessage', { chat_id: msg.chat.id, text: `📊 آمار بمب کلاب\n👥 کل کاربرها: ${users.length}\n🆕 جدید امروز: ${fresh}\n🟢 فعال امروز: ${active}\n🪙 مجموع سکه‌ها: ${Math.round(coins)}` });
      res.json({ ok: true }); return;
    }
    if (isAdmin && (cmd === 'ban' || cmd === 'unban') && arg) {
      const u = db.getUser(`tg-${arg.replace(/\D/g, '')}`);
      if (u) { u.banned = cmd === 'ban' ? { ts: nowMs } : null; db.upsertUser(u); }
      await botApi('sendMessage', { chat_id: msg.chat.id, text: u ? (cmd === 'ban' ? `🚫 ${u.name} بن شد.` : `✅ بن ${u.name} برداشته شد.`) : 'کاربر پیدا نشد.' });
      res.json({ ok: true }); return;
    }
    if (isAdmin && cmd === 'addpromo') {
      const [code, coins, uses] = arg.split(/\s+/);
      if (code && coins) {
        const promos = db.state.promos || (db.state.promos = {});
        promos[code.toUpperCase()] = { coins: Number(coins) || 0, uses: Number(uses) || 100, usedBy: [] };
        db.save();
        await botApi('sendMessage', { chat_id: msg.chat.id, text: `🎟 کد ${code.toUpperCase()} ساخته شد: ${coins} سکه، ${uses || 100} بار مصرف.` });
      }
      res.json({ ok: true }); return;
    }
    if (isAdmin && cmd === 'channel' && arg) {
      db.state.channelId = arg; db.save();
      await botApi('sendMessage', { chat_id: msg.chat.id, text: `📢 کانال ${arg} وصل شد؛ برنده‌های روزانه اونجا پست می‌شن. (ربات باید ادمین کانال باشه)` });
      res.json({ ok: true }); return;
    }
    if (isAdmin && cmd === 'maintenance') {
      const on = /on|روشن|فعال/.test(arg);
      db.setConfig({ maintenance: on });
      await botApi('sendMessage', { chat_id: msg.chat.id, text: on ? '🔧 حالت تعمیر برای همه بازیکن‌ها فعال شد. خودت به‌عنوان مدیر می‌تونی بازی کنی.' : '✅ حالت تعمیر خاموش شد، همه می‌تونن بازی کنن.', reply_markup: BOT_MENU });
      res.json({ ok: true }); return;
    }
    /* رفرال: /start ref_<id> */
    const refMatch = text.match(/^\/start\s+ref_(\d+)/);
    if (refMatch && msg.from?.id && String(msg.from.id) !== refMatch[1]) {
      let u = db.getUser(`tg-${msg.from.id}`);
      if (!u) { u = newTelegramUser(msg.from); db.upsertUser(u); }
      if (!u.referredBy) {
        u.referredBy = refMatch[1];
        u.xp = (u.xp || 0) + 500;
        db.upsertUser(u);
        const inviter = db.getUser(`tg-${refMatch[1]}`);
        if (inviter) {
          inviter.xp = (inviter.xp || 0) + 500;
          db.upsertUser(inviter);
          botApi('sendMessage', { chat_id: inviter.tgId, text: '👥 یه رفیق با لینک تو اومد! ۵۰۰ XP جایزه گرفتی 🎁' }).catch(() => {});
        }
      }
    }
    if (!/^\/(start|play|menu)/.test(text)) {
      const t = text.trim();
      let inSupport = false;
      try { inSupport = (await redisCmd(['GET', `support:${msg.from?.id}`])) === '1'; } catch {}
      if (inSupport && t) {
        try { await redisCmd(['DEL', `support:${msg.from?.id}`]); } catch {}
        try { await redisCmd(['RPUSH', 'support:queue', JSON.stringify({ t: Date.now(), from: msg.from?.id, name: msg.from?.first_name || '', username: msg.from?.username || '', text: t })]); } catch {}
        if (CONFIG.adminId && String(msg.from?.id) !== String(CONFIG.adminId)) {
          await botApi('sendMessage', { chat_id: CONFIG.adminId, text: `🛟 پیام پشتیبانی جدید\n👤 ${msg.from?.first_name || ''} ${msg.from?.username ? '@' + msg.from.username : ''} (آی‌دی: ${msg.from?.id})\n💬 ${t}` });
        }
        const auto = '✅ پیامت رسید، دارم بررسیش می‌کنم؛ جوابت رو همینجا می‌فرستم.';
        await botApi('sendMessage', { chat_id: msg.chat.id, text: auto, reply_markup: BOT_MENU });
        res.json({ ok: true }); return;
      }
      let reply = null;
      if (/برسی|بررسی|چک|وضعیت|آمار|امار|گزارش/.test(t)) {
        const all = db.allUsers();
        const fresh = all.filter((u) => Date.now() - (u.createdAt || 0) < 86400000).length;
        const active = all.filter((u) => Date.now() - (u.lastSeen || 0) < 86400000).length;
        reply = `🔍 بررسی بمب کلاب\n✅ سرور سالمه، نسخه ${CONFIG.version}، ورود تلگرام فعاله\n👥 کل کاربرها: ${all.length} | 🆕 جدید امروز: ${fresh} | 🟢 فعال امروز: ${active}\n🎮 بازی‌ها: بمب رویال، حکم، شلم، اسپیک، نرد، فوتبال انگشتی، پینت‌بال\n🏆 تورنمنت هر شب ساعت ۸`;
      } else if (/سلام|درود|هی/.test(t)) reply = 'سلام! 👋 به بمب کلاب خوش اومدی 🎮\nاز منوی زیر انتخاب کن:';
      else if (/چطوری|خوبی|چه خبر/.test(t)) reply = 'خوبم، سرور هم سرحاله 💣 تو چطوری؟ یه دست بازی بزنیم؟ 🎮';
      else if (/جایزه|گلد|سکه/.test(t)) reply = '🎁 جایزه روزانه ۵ گلده، از دکمه «جایزه روزانه» بگیرش. مأموریت روزانه داخل بازی هم گلد می‌ده.';
      else if (/تورنمنت|مسابقه/.test(t)) reply = '🏆 تورنمنت هر شب ساعت ۸ شروع می‌شه. قبلش وارد بازی شو تا جا نمونی!';
      else if (/بازی|شروع|ورود/.test(t)) reply = '🎮 بزن روی «ورود به بازی» تا مستقیم بری تو بازی:';
      else if (/ممنون|مرسی|تشکر/.test(t)) reply = 'خواهش می‌کنم 🙌 موفق باشی قهرمان 💣';
      else reply = 'متوجه نشدم 🤔 از منوی زیر انتخاب کن، یا بنویس «بررسی» تا وضعیت بازی رو بگم:';
      await botApi('sendMessage', { chat_id: msg.chat.id, text: reply, reply_markup: BOT_MENU });
      res.json({ ok: true }); return;
    }
    await botApi('sendMessage', {
      chat_id: msg.chat.id,
      text: 'به بمب کلاب خوش اومدی 🎮\nحکم، شلم، نرد و کلی بازی آنلاین با رفقا اینجاست. از منوی زیر انتخاب کن:',
      reply_markup: BOT_MENU,
    });
  } catch (e) { console.error('[bot] webhook failed:', e.message); }
  res.json({ ok: true });
});

/* نوتیف روزانه ساعت ۲۰ تهران: Netlify Scheduled Function این را صدا می‌زند */

/* پیام همگانی هر ۴ ساعت: متن‌های چرخشی، فقط کاربرهای تلگرامی فعال */
const BROADCAST_TEXTS = [
  '💣 بمب کلاب منتظرته! یه دست بمب رویال ۱به۱ بزن 🎮',
  '🎁 جایزه روزانه‌ت رو گرفتی؟ هر روز ۵ گلد منتظرته!',
  '🃏 حکم و شلم با رفقا، مستقیم تو تلگرام. بیا تو بازی!',
  '🏆 تورنمنت هر شب ساعت ۸! آماده‌ای قهرمان؟',
  '🎯 مأموریت روزانه رو انجام بده و گلد بگیر!',
  '👥 رفقات رو دعوت کن، هر دعوت ۵۰۰ XP برای هر دو نفر!',
];
app.post('/api/bot/broadcast-auto', async (req, res) => {
  if (req.headers['x-bot-secret'] !== CONFIG.sessionSecret) return res.status(403).json({ error: 'forbidden' });
  const hourTehran = new Date(Date.now() + 3.5 * 3600000).getUTCHours();
  if (hourTehran < 9 || hourTehran >= 23) return res.json({ ok: true, sent: 0, skipped: 'night' });
  const idx = Math.floor(Date.now() / (4 * 3600000)) % BROADCAST_TEXTS.length;
  const users = db.allUsers().filter((u) => u.tgId && !u.banned && !u.notifyOptOut);
  let sent = 0;
  for (const u of users.slice(0, 500)) {
    const r = await botApi('sendMessage', { chat_id: u.tgId, text: BROADCAST_TEXTS[idx], reply_markup: BOT_MENU });
    if (r?.ok) sent += 1;
  }
  if (db.state.channelId) await botApi('sendMessage', { chat_id: db.state.channelId, text: BROADCAST_TEXTS[idx] + '\n🎮 @bombclub_bot', reply_markup: { inline_keyboard: [[{ text: '🎮 ورود به بازی', url: 'https://t.me/bombclub_bot' }]] } }).catch(() => {});
  res.json({ ok: true, sent, text: BROADCAST_TEXTS[idx] });
});

app.post('/api/bot/notify-daily', async (req, res) => {
  if (req.headers['x-bot-secret'] !== CONFIG.sessionSecret) return res.status(403).json({ error: 'forbidden' });
  const users = db.allUsers().filter((u) => u.tgId && !u.banned && !u.notifyOptOut);
  let sent = 0;
  for (const u of users.slice(0, 500)) {
    const r = await botApi('sendMessage', {
      chat_id: u.tgId,
      text: '🎮 وقت بازیه! تورنمنت امشب ساعت ۸ شروع می‌شه و جایزه روزانه‌ت هم منتظرته 🎁',
      reply_markup: BOT_MENU,
    });
    if (r?.ok) sent += 1;
  }
  try {
    const all = db.allUsers();
    const fresh = all.filter((u) => Date.now() - (u.createdAt || 0) < 86400000).length;
    const active = all.filter((u) => Date.now() - (u.lastSeen || 0) < 86400000).length;
    if (CONFIG.adminId) await botApi('sendMessage', { chat_id: CONFIG.adminId, text: `📊 گزارش روزانه بمب کلاب\n👥 کل: ${all.length} | 🆕 جدید: ${fresh} | 🟢 فعال: ${active}` });
    if (db.state.channelId) {
      const top = all.filter((u) => !u.banned).sort((a, b) => (b.coins || 0) - (a.coins || 0))[0];
      if (top) await botApi('sendMessage', { chat_id: db.state.channelId, text: `🏆 تورنمنت بمب کلاب شروع شد!\nبرترین بازیکن: ${top.name}\n🎁 کد WELCOME = ۵۰۰ امتیاز مجانی\n🎮 بیا بازی: https://t.me/bombclub_bot` });
    }
  } catch {}
  res.json({ ok: true, sent, total: users.length });
});
app.get('/api/bot/status', async (_req, res) => {
  if (!CONFIG.botToken) return res.json({ ok: false, configured: false });
  const [me, menu, hook] = await Promise.all([
    botApi('getMe'), botApi('getChatMenuButton'), botApi('getWebhookInfo'),
  ]);
  res.json({ ok: true, configured: true, username: me?.result?.username || null,
    menuButton: menu?.result?.type || null, webhook: hook?.result?.url || '', users: db.allUsers().length, tgUsers: db.allUsers().filter((u) => u.tgId).length, announced: db.state.lastAnnouncedVersion || null });
});



app.get('/api/health', async (_req, res) => { await fixDailyBonusOnce();
  if (db.state.promos?.WELCOME && db.state.promos.WELCOME.coins) { db.state.promos.WELCOME.coins = 0; db.state.promos.WELCOME.xp = 500; db.save(); await db.flushRemote(); }
  res.json({ ok: true, live: true, version: CONFIG.version, time: now(), telegramAuth: Boolean(CONFIG.botToken) });
});

/* ═════════════════════════ v96: SSE — همگام‌سازی زوا ═════════════════════════
   هر تغییر دیتابیس (کشیدن ادمین، تأیید رسید، پیام چت، خرید فروشگاه و …) بلافاصله
   به همهٔ کلاینت‌های متصل push می‌شود تا درجا هم‌گام شوند — دیگر منتظر پولینگ نمی‌مانند.
   EventSource هدر نمی‌پذیرد؛ توکن با ‎?t=‎ می‌آید و روی سرور کامل اعتبارسنجی می‌شود. */
const sseClients = new Set();
function sseBroadcast(text) {
  for (const res of sseClients) {
    try { res.write(text); } catch { sseClients.delete(res); }
  }
}
onCommit((rev2) => sseBroadcast(`data: ${JSON.stringify({ t: 'sync', rev: rev2 })}\n\n`));

app.get('/api/events', (req, res) => {
  const payload = verifyToken(String(req.query.t || ''), CONFIG.sessionSecret);
  if (!payload || !db.getUser(payload.uid)) return res.status(401).json({ error: 'unauthorized' });
  if (sseClients.size >= 400) return res.status(503).json({ error: 'too-many-connections' });
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-store',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.write(`retry: 3000\n\n`);
  res.write(`data: ${JSON.stringify({ t: 'hello', version: CONFIG.version, rev: db.rev })}\n\n`);
  sseClients.add(res);
  const ping = setInterval(() => {
    try { res.write(': ping\n\n'); } catch { /* بسته‌شده — پاک‌سازی زیر انجام می‌شود */ }
  }, 25000);
  req.on('close', () => {
    clearInterval(ping);
    sseClients.delete(res);
  });
});

/* ═════════════════════════ auth ═════════════════════════ */
/* ورود واقعی تلگرام — initData باید با BOT_TOKEN امضا شده و تازه باشد */
app.post('/api/auth/telegram', (req, res) => {
  const initData = String(req.body?.initData || '');
  const verdict = validateInitData(initData, CONFIG.botToken, CONFIG.initDataMaxAgeMs);
  if (!verdict.ok) {
    /* برای مسدودسازی دائمی: پاسخ همیشه ۴۰۱ بدون جزئیات حساس */
    return res.status(401).json({ ok: false, error: 'invalid-initdata', reason: verdict.reason });
  }
  const tu = verdict.user;
  let user = db.getUser(`tg-${tu.id}`);
  if (!user) {
    user = newTelegramUser(tu);
    db.upsertUser(user);
  } else {
    /* اطلاعات واقعی تلگرام همیشه تازه می‌ماند */
    user.name = (tu.username || tu.first_name || user.name).slice(0, 24);
    user.username = tu.username;
    if (tu.photo_url) user.photo = tu.photo_url;
    user.lastSeen = now();
    db.upsertUser(user);
  }
  const role = roleFor(user);
  const token = signToken({ uid: user.id, role }, CONFIG.sessionSecret, CONFIG.tokenTtlMs);
  res.json({ ok: true, token, me: publicMe(user), serverAdminId: CONFIG.adminId });
});

/* ورود وب/مهمان — حساب واقعی روی سرور ولی هرگز ادمین نمی‌شود (ادمین فقط تلگرامی است) */
app.post('/api/auth/local', (req, res) => {
  if (!CONFIG.botToken) return res.status(503).json({ error: 'server-not-configured' });
  const name = cleanText(req.body?.name, 24);
  if (name.length < 3) return res.status(400).json({ error: 'bad-name' });
  let user = db.getUser(`w-${crypto.createHash('sha1').update(name.toLowerCase(), 'utf8').digest('hex').slice(0, 16)}`);
  if (!user) {
    user = newLocalUser(name);
    db.upsertUser(user);
  } else {
    user.lastSeen = now();
    db.upsertUser(user);
  }
  const token = signToken({ uid: user.id, role: 'user' }, CONFIG.sessionSecret, CONFIG.tokenTtlMs);
  res.json({ ok: true, token, me: publicMe(user) });
});


/* مأموریت روزانه رندوم: هر روز یک چالش، جایزه گلد خودکار */
const MISSIONS = [
  { type: 'win', target: 3, reward: 3, title: '۳ بازی آنلاین ببر' },
  { type: 'win', target: 2, reward: 2, title: '۲ بازی آنلاین ببر' },
  { type: 'play', target: 5, reward: 2, title: '۵ بازی آنلاین بازی کن' },
  { type: 'win', target: 5, reward: 5, title: '۵ بازی آنلاین ببر' },
  { type: 'play', target: 3, reward: 1, title: '۳ بازی آنلاین بازی کن' },
  { type: 'win', target: 1, reward: 1, title: '۱ بازی آنلاین ببر' },
  { type: 'play', target: 10, reward: 4, title: '۱۰ بازی آنلاین بازی کن' },
];
function missionToday() {
  const d = new Date(Date.now() + 3.5 * 3600_000).toISOString().slice(0, 10);
  let h = 0; for (const c of d) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return { date: d, ...MISSIONS[h % MISSIONS.length] };
}
function missionView(u) {
  const m = missionToday();
  const st = u.mission && u.mission.date === m.date ? u.mission : { date: m.date, progress: 0, claimed: false };
  return { ...m, progress: Math.min(st.progress || 0, m.target), claimed: !!st.claimed };
}
function missionProgress(u, result) {
  const m = missionToday();
  if (!u.mission || u.mission.date !== m.date) u.mission = { date: m.date, progress: 0, claimed: false };
  if (u.mission.claimed) return missionView(u);
  if (m.type === 'play' || (m.type === 'win' && result === 'win')) u.mission.progress = (u.mission.progress || 0) + 1;
  if (u.mission.progress >= m.target) {
    u.mission.claimed = true;
    u.coins = Math.round(((u.coins || 0) + m.reward) * 100) / 100;
  }
  return missionView(u);
}

/* ═════════════════════════ club bootstrap ═════════════════════════ */
app.get('/api/club/bootstrap', requireAuth, (req, res) => {
  const users = db.allUsers();
  const online = users.filter((u) => now() - u.lastSeen < 5 * 60_000).length;
  const ticker = db.state.config.tickerEnabled
    ? db.state.messages.filter((m) => m.kind === 'ticker' && m.active !== false).slice(-20).reverse()
    : [];
  const leaderboards = {};
  for (const g of GAMES) leaderboards[g] = leaderboardFor(g, 10);
  /* کاربران واقعی سرور (۲۴ ساعت اخیر) — رستروم‌ها و چت با افراد واقعی پر می‌شود */
  const usersLite = users
    .filter((u) => !u.banned && now() - u.lastSeen < 24 * 3_600_000)
    .sort((a, b) => b.lastSeen - a.lastSeen)
    .slice(0, 200)
    .map((u) => ({ ...liteUser(u), ...followStatsFor(u.id) }));
  res.json({
    ok: true,
    me: publicMe(req.user),
    online,
    userCount: users.length,
    config: db.state.config,
    ticker,
    leaderboards,
    users: usersLite,
    /* v93: دوستی و دنبال‌کردن واقعی — منبع حقیقت، سرور */
    buddies: buddyView(req.user.id),
    socialFollow: followView(req.user.id),
    serverAdminId: CONFIG.adminId,
    mission: missionView(req.user),
    /* v96: نسخهٔ سرور + شمارهٔ بازنگری — کلاینت با تغییر نسخه درجا ریلود می‌کند */
    version: CONFIG.version,
    rev: db.rev,
  });
});

app.get('/api/me', requireAuth, (req, res) => {
  res.json({ ok: true, me: publicMe(req.user) });
});

/* ═════════════════════════ v96: همگام‌سازی اقتصادی ═════════════════════════
   دیتابیس واقعی بازیکنان: هر پیشرفت محلی (برد بازی، صندوق، خرید، XP …) به‌صورت
   delta روی همین مسیر به دیتابیس دائمی سرور اعمال می‌شود تا حساب بازیکن روی همهٔ
   دستگاه‌ها و در پنل مدیریت دقیقاً یکی باشد. مقادیر با سقف امن بسته می‌شوند و
   مسیرهای مدیریتی (اهدای XP/گلد، تأیید رسید) همچنان فقط با ADMIN_ID باز می‌شوند. */
app.post('/api/economy', requireAuth, (req, res) => {
  if (rateLimited(`eco:${req.user.id}`, 900)) return res.status(429).json({ error: 'slow-down' });
  const clamp = (v, lo, hi) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : 0);
  if (Number(req.body?.coins) > 0) { banCheater(req.user, 'تلاش برای ساخت گلد'); return res.status(403).json({ error: 'banned' }); }
  if (Number(req.body?.xp) > 400) { banCheater(req.user, 'تلاش برای ساخت XP'); return res.status(403).json({ error: 'banned' }); }
  const dCoins = clamp(Number(req.body?.coins), -5000, 0); /* ضد تقلب: گلد از کلاینت زیاد نمی‌شود، فقط خرید/مأموریت/جایزه سروری */
  const dXp = clamp(Number(req.body?.xp), -400, 400);
  const u = req.user;
  if (dCoins !== 0) u.coins = Math.max(0, Math.round((u.coins + dCoins) * 100) / 100);
  if (dXp !== 0) u.xp = Math.max(0, Math.round(u.xp + dXp));
  /* آمار ردهٔ هر بازی — merge صادقانه: rating/best = بیشینه، شمارنده‌ها = جمع delta بسته‌شده */
  if (req.body?.scores && typeof req.body.scores === 'object') {
    for (const [game, patch] of Object.entries(req.body.scores)) {
      if (!GAMES.has(game) || !patch || typeof patch !== 'object') continue;
      const s = (u.scores[game] ||= { rating: 100, best: 0, wins: 0, losses: 0, plays: 0 });
      const p = patch;
      s.rating = Math.max(50, Math.min(3000, Math.max(s.rating, clamp(Number(p.rating), 50, 3000) || s.rating)));
      s.best = Math.max(s.best, clamp(Number(p.best), 0, 1_000_000));
      s.wins = Math.max(0, s.wins + clamp(Number(p.wins), 0, 20));
      s.losses = Math.max(0, s.losses + clamp(Number(p.losses), 0, 20));
      s.plays = Math.max(0, s.plays + clamp(Number(p.plays), 0, 20));
    }
  }
  db.upsertUser(u);
  res.json({ ok: true, me: publicMe(u), rev: db.rev });
});

/* ═════════════════════════ ticker (نوار پیام کادر) ═════════════════════════ */
app.get('/api/ticker', (_req, res) => {
  const enabled = db.state.config.tickerEnabled;
  const items = enabled
    ? db.state.messages.filter((m) => m.kind === 'ticker' && m.active !== false).slice(-20).reverse()
    : [];
  res.json({ ok: true, enabled, items });
});

app.post('/api/ticker', requireAdmin, (req, res) => {
  const text = cleanText(req.body?.text, 180);
  if (!text) return res.status(400).json({ error: 'empty-text' });
  const tone = ['info', 'event', 'warn', 'vip'].includes(req.body?.tone) ? req.body.tone : 'info';
  const msg = {
    id: `tk-${rid()}`,
    kind: 'ticker',
    text,
    tone,
    author: req.user.name,
    role: 'مالک کلاب',
    ts: now(),
    active: true,
  };
  db.addMessage(msg);
  res.json({ ok: true, item: msg });
});

app.patch('/api/ticker/:id', requireAdmin, (req, res) => {
  const msg = db.state.messages.find((m) => m.id === req.params.id && m.kind === 'ticker');
  if (!msg) return res.status(404).json({ error: 'not-found' });
  if (typeof req.body?.active === 'boolean') msg.active = req.body.active;
  if (typeof req.body?.text === 'string') {
    const text = cleanText(req.body.text, 180);
    if (text) msg.text = text;
  }
  db.save();
  res.json({ ok: true, item: msg });
});

app.delete('/api/ticker/:id', requireAdmin, (req, res) => {
  const before = db.state.messages.length;
  db.state.messages = db.state.messages.filter((m) => !(m.id === req.params.id && m.kind === 'ticker'));
  db.save();
  res.json({ ok: true, removed: before - db.state.messages.length });
});

/* ═════════════════════════ rooms (باشگاه آنلاین) ═════════════════════════ */
function roomPublic(room) {
  return {
    id: room.id,
    game: room.game,
    size: room.size,
    title: room.title,
    host: room.host,
    hostId: room.hostId,
    members: (room.members || []).map((m) => ({ id: m.id, name: m.name, photo: m.photo || (m.id?.startsWith('tg-') ? `/api/photo/${m.id.slice(3)}` : '') })),
    createdAt: room.createdAt,
    closed: Boolean(room.closed),
  };
}

function leaderboardFor(game, limit = 20) {
  return db
    .allUsers()
    .filter((u) => !u.banned && u.scores && u.scores[game])
    .sort((a, b) => (b.scores[game].rating || 100) - (a.scores[game].rating || 100))
    .slice(0, limit)
    .map((u) => ({ id: u.id, name: u.name, photo: photoOf(u), rating: u.scores[game].rating || 100, wins: u.scores[game].wins || 0, losses: u.scores[game].losses || 0 }));
}

/* ————— v93: لایهٔ اجتماعی واقعی (دوستی + دنبال‌کردن) روی سرور ————— */
const BUDDY_CAP = 60;
const REQ_CAP = 40;
const FOLLOW_CAP = 200;

/** ردیف واقعی سبک کاربر برای bootstrap — همهٔ آمار واقعی سرور */
function liteUser(u) {
  return {
    id: u.id,
    name: u.name,
    photo: photoOf(u),
    xp: Math.max(0, Math.round(u.xp || 0)),
    wins: Math.max(0, Math.round(u.wins || 0)),
    losses: Math.max(0, Math.round(u.losses || 0)),
    createdAt: u.createdAt || now(),
    vip: u.vip || null,
    scores: u.scores || {},
    followers: 0,
    followingCount: 0,
  };
}

/** یافتن کاربر با نام — دقیق، بعد حساس به بزرگی حروف */
function findUserByName(name) {
  const n = String(name || '').trim();
  if (!n) return null;
  const users = db.allUsers();
  return (
    users.find((u) => u.name === n) ||
    users.find((u) => u.name.toLowerCase() === n.toLowerCase()) ||
    null
  );
}

function friendsOf(userId) {
  return db.state.buddyEdges
    .filter((e) => e.a === userId || e.b === userId)
    .map((e) => {
      const other = db.getUser(e.a === userId ? e.b : e.a);
      return other ? { id: other.id, name: other.name, photo: photoOf(other), since: e.since, via: e.via || '' } : null;
    })
    .filter(Boolean);
}

function buddyView(userId) {
  const friends = friendsOf(userId);
  const incoming = db.state.buddyReqs
    .filter((r) => r.to === userId)
    .map((r) => {
      const from = db.getUser(r.from);
      return from ? { id: r.id, name: from.name, photo: photoOf(from), via: r.via || '', ts: r.ts } : null;
    })
    .filter(Boolean);
  const outgoing = db.state.buddyReqs
    .filter((r) => r.from === userId)
    .map((r) => {
      const to = db.getUser(r.to);
      return to ? { id: r.id, name: to.name, photo: photoOf(to), via: r.via || '', ts: r.ts } : null;
    })
    .filter(Boolean);
  return { friends, incoming, outgoing };
}

function followStatsFor(userId) {
  return {
    followers: db.state.followEdges.filter((e) => e.target === userId).length,
    followingCount: db.state.followEdges.filter((e) => e.follower === userId).length,
  };
}

function followView(userId) {
  const side = (key, otherKey) =>
    db.state.followEdges
      .filter((e) => e[key] === userId)
      .map((e) => {
        const other = db.getUser(e[otherKey]);
        return other ? { id: other.id, name: other.name, photo: photoOf(other) } : null;
      })
      .filter(Boolean);
  return { following: side('follower', 'target'), followers: side('target', 'follower') };
}

app.get('/api/rooms', (_req, res) => {
  db.sweepRooms();
  const rooms = Object.values(db.state.rooms)
    .filter((r) => !r.closed)
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 60)
    .map(roomPublic);
  res.json({ ok: true, rooms });
});

app.post('/api/rooms', requireAuth, async (req, res) => { if (await isRestricted(req.user)) return res.status(403).json({ error: 'restricted', message: 'بن شدی؛ ۵ دقیقه از این بازی محرومی' });
  if (!db.state.config.roomsEnabled) return res.status(423).json({ error: 'rooms-closed' });
  const game = GAMES.has(req.body?.game) ? req.body.game : null;
  if (!game) return res.status(400).json({ error: 'bad-game' });
  const size = [2, 4].includes(req.body?.size) ? req.body.size : 4;
  if (rateLimited(`room:${req.user.id}`, 3000)) return res.status(429).json({ error: 'slow-down' });
  const room = {
    id: crypto.randomBytes(3).toString('hex').toUpperCase(),
    game,
    size,
    title: cleanText(req.body?.title, 40) || '',
    host: req.user.name,
    hostId: req.user.id,
    members: [{ id: req.user.id, name: req.user.name, photo: photoOf(req.user), lastSeen: now() }],
    createdAt: now(),
    closed: false,
  };
  db.state.rooms[room.id] = room;
  db.save();
  res.json({ ok: true, room: roomPublic(room) });
});

app.post('/api/rooms/:id/join', requireAuth, async (req, res) => { if (await isRestricted(req.user)) return res.status(403).json({ error: 'restricted', message: 'بن شدی؛ ۵ دقیقه از این بازی محرومی' });
  db.sweepRooms();
  const room = db.state.rooms[req.params.id];
  if (!room || room.closed) return res.status(404).json({ error: 'room-not-found' });
  if (!room.members.some((m) => m.id === req.user.id)) {
    if (room.members.length >= room.size) return res.status(409).json({ error: 'room-full' });
    room.members.push({ id: req.user.id, name: req.user.name, photo: photoOf(req.user), lastSeen: now() });
    db.save();
  }
  res.json({ ok: true, room: roomPublic(room) });
});

app.post('/api/rooms/:id/leave', requireAuth, (req, res) => {
  const room = db.state.rooms[req.params.id];
  if (room) {
    room.members = room.members.filter((m) => m.id !== req.user.id);
    if (room.members.length === 0) {
      room.closed = true;
      room.closedAt = now();
    }
    db.save();
  }
  res.json({ ok: true });
});

app.post('/api/rooms/:id/heartbeat', requireAuth, (req, res) => {
  const room = db.state.rooms[req.params.id];
  if (room && !room.closed) {
    const me = room.members.find((m) => m.id === req.user.id);
    if (me) me.lastSeen = now();
    db.save();
  }
  res.json({ ok: true });
});

/* ═════════════════════════ chat (چت روم‌ها) ═════════════════════════ */
app.get('/api/chat/:room', requireAuth, (req, res) => {
  const since = Number(req.query.since) || 0;
  const room = String(req.params.room || '').slice(0, 40);
  const items = db.state.messages
    .filter((m) => m.kind === 'chat' && m.room === room && m.ts > since)
    .slice(-80);
  res.json({ ok: true, items, serverNow: now() });
});

app.post('/api/chat/:room', requireAuth, async (req, res) => { if (await isRestricted(req.user)) return res.status(403).json({ error: 'restricted', message: 'بن شدی؛ ۵ دقیقه از چت محرومی' });
  if (!db.state.config.chatEnabled) return res.status(423).json({ error: 'chat-closed' });
  if (req.user.banned && req.user.banned.until > now()) return res.status(403).json({ error: 'banned' });
  const room = String(req.params.room || '').slice(0, 40);
  const text = cleanText(req.body?.text, 400);
  if (!text) return res.status(400).json({ error: 'empty-text' });
  if (rateLimited(`chat:${req.user.id}`, 1200)) return res.status(429).json({ error: 'slow-down' });
  const msg = {
    id: `ch-${rid()}`,
    kind: 'chat',
    room,
    authorId: req.user.id,
    author: req.user.name,
    photo: photoOf(req.user),
    text,
    ts: now(),
  };
  db.addMessage(msg);
  res.json({ ok: true, item: msg });
});


/* صف حریف‌یابی بمب رویال: دو بازیکن منتظر به هم وصل می‌شوند */
app.post('/api/royale/queue', requireAuth, async (req, res) => { if (await isRestricted(req.user)) return res.status(403).json({ error: 'restricted', message: 'بن شدی؛ ۵ دقیقه از این بازی محرومی' });
  const clientId = String(req.body?.clientId || '').slice(0, 40);
  if (!clientId) return res.status(400).json({ error: 'bad-client' });
  db.state.royaleQueue = (db.state.royaleQueue || []).filter((q) => now() - q.at < 90_000 && q.clientId !== clientId);
  const game = String(req.body?.game || 'royale');
  const other = db.state.royaleQueue.find((q) => !q.matched && (q.game || 'royale') === game && q.userId !== req.user.id);
  const entry = { clientId, game, userId: req.user.id, name: cleanText(req.body?.name, 24) || req.user.name, trophies: Number(req.body?.trophies) || 0, mapId: String(req.body?.mapId || 'normal'), at: now(), matched: null };
  if (other) {
    const code = 'BC-' + Math.floor(1000 + Math.random() * 9000);
    other.matched = { code, isHost: true, opponentClientId: entry.clientId, opponent: { name: entry.name, trophies: entry.trophies } };
    entry.matched = { code, isHost: false, opponentClientId: other.clientId, opponent: { name: other.name, trophies: other.trophies } };
  }
  db.state.royaleQueue.push(entry);
  db.save();
  res.json({ ok: true, matched: entry.matched });
});
app.get('/api/royale/queue/:clientId', requireAuth, (req, res) => {
  const q = (db.state.royaleQueue || []).find((x) => x.clientId === req.params.clientId);
  if (!q) return res.json({ ok: true, matched: null, gone: true });
  q.at = now();
  if (!q.matched) {
    const rev = (db.state.royaleQueue || []).find((x) => x.matched && x.matched.opponentClientId === q.clientId);
    if (rev) q.matched = { code: rev.matched.code, isHost: !rev.matched.isHost, opponentClientId: rev.clientId, opponent: { name: rev.name, trophies: rev.trophies } };
  }
  res.json({ ok: true, matched: q.matched });
});
app.post('/api/royale/queue/cancel', requireAuth, (req, res) => {
  const clientId = String(req.body?.clientId || '');
  db.state.royaleQueue = (db.state.royaleQueue || []).filter((q) => q.clientId !== clientId);
  db.save();
  res.json({ ok: true });
});


/* رله سروری بمب رویال: وقتی اتصال مستقیم دو گوشی برقرار نشود، بسته‌ها از سرور رد می‌شوند */
async function redisCmd(cmd) {
  const url = String(process.env.UPSTASH_REDIS_REST_URL || '').replace(/\/$/, '');
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || '';
  if (!url || !token) return null;
  const r = await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(cmd) });
  const j = await r.json().catch(() => ({}));
  return j.result;
}
app.post('/api/royale/relay/:code', requireAuth, async (req, res) => {
  const code = String(req.params.code || '').replace(/[^0-9A-Za-z-]/g, '').slice(0, 20);
  const packet = req.body?.packet;
  if (!code || !packet || typeof packet !== 'object') return res.status(400).json({ error: 'bad-packet' });
  try {
    await redisCmd(['RPUSH', 'royale:' + code, JSON.stringify(packet)]);
    await redisCmd(['EXPIRE', 'royale:' + code, '900']);
    res.json({ ok: true });
  } catch { res.status(502).json({ error: 'relay-failed' }); }
});
app.get('/api/royale/relay/:code', requireAuth, async (req, res) => {
  const code = String(req.params.code || '').replace(/[^0-9A-Za-z-]/g, '').slice(0, 20);
  const after = Math.max(0, Number(req.query.after) || 0);
  try {
    const items = await redisCmd(['LRANGE', 'royale:' + code, String(after), '-1']);
    const packets = (items || []).map((x) => { try { return JSON.parse(x); } catch { return null; } }).filter(Boolean);
    res.json({ ok: true, packets, next: after + (items ? items.length : 0) });
  } catch { res.json({ ok: true, packets: [], next: after }); }
});


app.post('/api/royale/debug', requireAuth, async (req, res) => {
  try { await redisCmd(['RPUSH', 'royale:debug', JSON.stringify({ t: Date.now(), uid: req.user.id, ...req.body })]); await redisCmd(['EXPIRE', 'royale:debug', '3600']); } catch {}
  res.json({ ok: true });
});
app.get('/api/royale/debug', async (req, res) => {
  try { const items = await redisCmd(['LRANGE', 'royale:debug', '-40', '-1']); res.json({ ok: true, items: (items||[]).map(x=>{try{return JSON.parse(x)}catch{return x}}) }); }
  catch { res.json({ ok: true, items: [] }); }
});

/* ═════════════════════════ scores + leaderboard ═════════════════════════ */
app.get('/api/leaderboard/:game', requireAuth, (req, res) => {
  const game = String(req.params.game);
  if (!GAMES.has(game)) return res.status(400).json({ error: 'bad-game' });
  res.json({ ok: true, game, top: leaderboardFor(game, 20) });
});

app.post('/api/scores', requireAuth, (req, res) => {
  const game = String(req.body?.game || '');
  if (!GAMES.has(game)) return res.status(400).json({ error: 'bad-game' });
  if (req.user.banned && req.user.banned.until > now()) return res.status(403).json({ error: 'banned' });
  const result = ['win', 'loss', 'draw'].includes(req.body?.result) ? req.body.result : 'draw';
  const score = Math.max(0, Math.min(1_000_000, Math.round(Number(req.body?.score) || 0)));
  const s = (req.user.scores[game] ||= { rating: 100, best: 0, wins: 0, losses: 0, plays: 0 });
  s.plays += 1;
  if (score > s.best) s.best = score;
  if (result === 'win') {
    s.rating = Math.min(3000, (s.rating || 100) + 25);
    s.wins += 1;
    req.user.wins += 1;
  } else if (result === 'loss') {
    s.rating = Math.max(50, (s.rating || 100) - 15);
    s.losses += 1;
    req.user.losses += 1;
  } else {
    s.rating = Math.min(3000, (s.rating || 100) + 8);
  }
  /* v96: سکه/XP دیگر این‌جا اعطا نمی‌شود — پیشرفت واقعی با دلتای اقتصادی
     ‎POST /api/economy‎ (از خود کلاینت) به همین دیتابیس می‌رسد و دو-شمارش ریشه‌کن می‌شود */
  const mission = missionProgress(req.user, result);
  const newAchievements = recordProScore(req.user, game, result, score);
  db.upsertUser(req.user);
  const rank = leaderboardFor(game, 100).findIndex((r) => r.id === req.user.id) + 1;
  res.json({ ok: true, me: publicMe(req.user), rank: rank > 0 ? rank : null, mission, newAchievements, pro: proView(req.user) });
});


/* ═════════ حرفه‌ای: لیگ فصلی، کلن، دستاورد، براکت تورنمنت، پروفایل ═════════
   اقتصاد گلد دست‌نخورده: جایزه فصل/تورنمنت XP است، نه گلد. */
function seasonKey() {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tehran', year: 'numeric', month: '2-digit' }).formatToParts(new Date());
  return p.find((x) => x.type === 'year').value + '-' + p.find((x) => x.type === 'month').value;
}
function leagueTier(points) {
  if (points >= 700) return { id: 'diamond', fa: 'الماس', icon: '💎' };
  if (points >= 300) return { id: 'gold', fa: 'طلا', icon: '🥇' };
  if (points >= 100) return { id: 'silver', fa: 'نقره', icon: '🥈' };
  return { id: 'bronze', fa: 'برنز', icon: '🥉' };
}
function seasonOf(u) {
  const key = seasonKey();
  if (!u.season || u.season.key !== key) {
    if (u.season && u.season.points > 0) { u.lastSeason = u.season; }
    u.season = { key, points: 0, wins: 0, plays: 0 };
  }
  return u.season;
}
const ACHIEVEMENTS = [
  { id: 'first-win', fa: 'اولین برد', icon: '🏅', test: (u) => u.wins >= 1 },
  { id: 'wins-10', fa: '۱۰ برد', icon: '🎖️', test: (u) => u.wins >= 10 },
  { id: 'wins-50', fa: '۵۰ برد', icon: '🏆', test: (u) => u.wins >= 50 },
  { id: 'wins-100', fa: '۱۰۰ برد', icon: '👑', test: (u) => u.wins >= 100 },
  { id: 'streak-3', fa: '۳ برد پیاپی', icon: '🔥', test: (u) => (u.bestStreak || 0) >= 3 },
  { id: 'streak-5', fa: '۵ برد پیاپی', icon: '⚡', test: (u) => (u.bestStreak || 0) >= 5 },
  { id: 'level-5', fa: 'سطح ۵', icon: '⭐', test: (u) => levelOfXp(u.xp) >= 5 },
  { id: 'level-10', fa: 'سطح ۱۰', icon: '🌟', test: (u) => levelOfXp(u.xp) >= 10 },
  { id: 'referral', fa: 'دعوت رفیق', icon: '🤝', test: (u) => db.allUsers().some((x) => x.referredBy && String(x.referredBy) === String(u.tgId || u.id)) },
  { id: 'clan', fa: 'عضو کلن', icon: '🛡️', test: (u) => !!u.clanId },
  { id: 'season-100', fa: '۱۰۰ امتیاز فصل', icon: '📈', test: (u) => seasonOf(u).points >= 100 },
  { id: 'tournament', fa: 'قهرمان تورنمنت', icon: '🎯', test: (u) => (u.tournamentWins || 0) >= 1 },
];
function levelOfXp(xp) { return Math.floor(Math.sqrt(Math.max(0, xp || 0) / 100)) + 1; }
function refreshAchievements(u) {
  u.achievements = u.achievements || [];
  const have = new Set(u.achievements.map((a) => a.id));
  const fresh = [];
  for (const a of ACHIEVEMENTS) {
    if (!have.has(a.id) && a.test(u)) { u.achievements.push({ id: a.id, at: now() }); fresh.push(a.id); }
  }
  return fresh;
}
function proView(u) {
  const s = seasonOf(u);
  const clan = u.clanId ? (db.state.clans || {})[u.clanId] : null;
  const plays = (u.wins || 0) + (u.losses || 0);
  return {
    season: { ...s, tier: leagueTier(s.points) },
    level: levelOfXp(u.xp),
    winrate: plays ? Math.round(((u.wins || 0) / plays) * 100) : 0,
    streak: u.streak || 0, bestStreak: u.bestStreak || 0,
    clan: clan ? { id: clan.id, name: clan.name, tag: clan.tag } : null,
    achievements: ACHIEVEMENTS.map((a) => ({ id: a.id, fa: a.fa, icon: a.icon, unlocked: (u.achievements || []).some((x) => x.id === a.id) })),
    history: (u.history || []).slice(-20).reverse(),
    tournamentWins: u.tournamentWins || 0,
  };
}
function recordProScore(u, game, result, score) {
  const s = seasonOf(u);
  s.plays += 1;
  if (result === 'win') { s.points += 25; s.wins += 1; u.streak = (u.streak || 0) + 1; }
  else if (result === 'draw') { s.points += 8; }
  else { s.points = Math.max(0, s.points - 10); u.streak = 0; }
  u.bestStreak = Math.max(u.bestStreak || 0, u.streak || 0);
  u.history = [...(u.history || []), { t: now(), game, result, score }].slice(-50);
  return refreshAchievements(u);
}
app.get('/api/league', requireAuth, (req, res) => {
  const key = seasonKey();
  const top = db.allUsers().filter((u) => !u.banned)
    .map((u) => { const s = seasonOf(u); return { id: u.id, name: u.name, photo: photoOf(u), points: s.points, wins: s.wins, tier: leagueTier(s.points), clanTag: u.clanId ? (db.state.clans || {})[u.clanId]?.tag || null : null }; })
    .sort((a, b) => b.points - a.points).slice(0, 50);
  res.json({ ok: true, season: key, top, me: proView(req.user), prizeXp: 500 });
});
app.get('/api/profile/:id', requireAuth, (req, res) => {
  const u = db.getUser(req.params.id) || db.allUsers().find((x) => x.name === req.params.id);
  if (!u) return res.status(404).json({ error: 'not-found' });
  res.json({ ok: true, user: { id: u.id, name: u.name, photo: photoOf(u), xp: u.xp, wins: u.wins, losses: u.losses, vip: u.vip, createdAt: u.createdAt, ...proView(u), ...followStatsFor(u.id), following: (db.state.followEdges || []).some((e) => e.follower === req.user.id && e.target === u.id) } });
});
/* کلن‌ها */
function clanView(c) {
  const members = db.allUsers().filter((u) => u.clanId === c.id)
    .map((u) => ({ id: u.id, name: u.name, photo: photoOf(u), xp: u.xp, wins: u.wins, seasonPoints: seasonOf(u).points }))
    .sort((a, b) => b.xp - a.xp);
  return { id: c.id, name: c.name, tag: c.tag, ownerId: c.ownerId, createdAt: c.createdAt, members, memberCount: members.length, totalXp: members.reduce((a, m) => a + (m.xp || 0), 0), seasonPoints: members.reduce((a, m) => a + m.seasonPoints, 0) };
}
app.get('/api/clans', requireAuth, (req, res) => {
  const clans = Object.values(db.state.clans || {}).map(clanView).sort((a, b) => b.seasonPoints - a.seasonPoints || b.totalXp - a.totalXp);
  res.json({ ok: true, clans, myClanId: req.user.clanId || null });
});
app.post('/api/clans', requireAuth, (req, res) => {
  const name = cleanText(req.body?.name, 30); const tag = cleanText(req.body?.tag, 6).toUpperCase();
  if (name.length < 3 || tag.length < 2) return res.status(400).json({ error: 'bad-clan', message: 'نام کلن حداقل ۳ حرف و تگ حداقل ۲ حرف' });
  if (req.user.clanId) return res.status(400).json({ error: 'already-in-clan', message: 'اول از کلن فعلی خارج شو' });
  db.state.clans = db.state.clans || {};
  if (Object.values(db.state.clans).some((c) => c.name === name || c.tag === tag)) return res.status(400).json({ error: 'clan-exists', message: 'این نام یا تگ گرفته شده' });
  const clan = { id: 'clan-' + Math.random().toString(36).slice(2, 9), name, tag, ownerId: req.user.id, createdAt: now() };
  db.state.clans[clan.id] = clan; req.user.clanId = clan.id;
  refreshAchievements(req.user); db.upsertUser(req.user); db.save();
  res.json({ ok: true, clan: clanView(clan) });
});
app.post('/api/clans/:id/join', requireAuth, (req, res) => {
  const clan = (db.state.clans || {})[req.params.id];
  if (!clan) return res.status(404).json({ error: 'not-found' });
  if (req.user.clanId && req.user.clanId !== clan.id) return res.status(400).json({ error: 'already-in-clan', message: 'اول از کلن فعلی خارج شو' });
  req.user.clanId = clan.id; refreshAchievements(req.user); db.upsertUser(req.user); db.save();
  res.json({ ok: true, clan: clanView(clan) });
});
app.post('/api/clans/leave', requireAuth, (req, res) => {
  req.user.clanId = null; db.upsertUser(req.user); db.save();
  res.json({ ok: true });
});
app.get('/api/clans/:id/chat', requireAuth, (req, res) => {
  if (req.user.clanId !== req.params.id) return res.status(403).json({ error: 'not-member' });
  const items = db.state.messages.filter((m) => m.kind === 'clan' && m.room === req.params.id).slice(-50);
  res.json({ ok: true, items });
});
app.post('/api/clans/:id/chat', requireAuth, async (req, res) => {
  if (req.user.clanId !== req.params.id) return res.status(403).json({ error: 'not-member' });
  if (await isRestricted(req.user)) return res.status(403).json({ error: 'restricted', message: 'بن شدی؛ از چت محرومی' });
  const text = cleanText(req.body?.text, 300);
  if (!text) return res.status(400).json({ error: 'empty' });
  const item = { id: 'm' + now() + Math.random().toString(36).slice(2, 6), kind: 'clan', room: req.params.id, userId: req.user.id, name: req.user.name, text, ts: now() };
  db.state.messages.push(item); db.state.messages = db.state.messages.slice(-2000); db.save();
  res.json({ ok: true, item });
});
/* براکت تورنمنت حذفی شبانه ساعت ۲۰ — سیدبندی از جدول فصل، جایزه XP */
app.get('/api/tournament/bracket', requireAuth, (req, res) => {
  const seeds = db.allUsers().filter((u) => !u.banned)
    .map((u) => ({ id: u.id, name: u.name, photo: photoOf(u), points: seasonOf(u).points, xp: u.xp }))
    .sort((a, b) => b.points - a.points || b.xp - a.xp).slice(0, 8);
  while (seeds.length < 8) seeds.push({ id: null, name: 'جای خالی', photo: null, points: 0, xp: 0 });
  const pair = (a, b) => ({ a: seeds[a], b: seeds[b], winner: null });
  const tehranHour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tehran', hour: '2-digit', hour12: false }).format(new Date()));
  res.json({ ok: true, startsAt: '20:00', live: tehranHour === 20, prizeXp: 300, season: seasonKey(),
    quarter: [pair(0, 7), pair(3, 4), pair(1, 6), pair(2, 5)],
    semi: [{ a: null, b: null, winner: null }, { a: null, b: null, winner: null }],
    final: { a: null, b: null, winner: null },
    note: 'برنده هر بازی با نتیجه آنلاین مشخص می‌شود؛ جایزه قهرمان ۳۰۰ XP' });
});
app.post('/api/tournament/win', requireAdmin, (req, res) => {
  const u = db.getUser(String(req.body?.userId || ''));
  if (!u) return res.status(404).json({ error: 'not-found' });
  u.tournamentWins = (u.tournamentWins || 0) + 1; u.xp += 300;
  refreshAchievements(u); db.upsertUser(u);
  res.json({ ok: true, user: { id: u.id, name: u.name, xp: u.xp, tournamentWins: u.tournamentWins } });
});

/* ═════════════════════════ shop (فروشگاه واقعی) ═════════════════════════ */
/* قیمت‌ها روی سرور تعیین می‌شوند — خرید بدون کافی بودن سکه رد می‌شود */
app.get('/api/shop', requireAuth, (req, res) => {
  res.json({
    ok: true,
    open: db.state.config.shopOpen,
    coins: req.user.coins,
    owned: req.user.inventory,
    vipPrice: db.state.config.vipPriceCoins,
  });
});

app.post('/api/shop/buy', requireAuth, (req, res) => {
  if (!db.state.config.shopOpen) return res.status(423).json({ error: 'shop-closed' });
  const itemId = cleanText(req.body?.itemId, 40);
  const price = Math.round(Number(req.body?.price));
  if (!itemId || !Number.isFinite(price) || price < 0) return res.status(400).json({ error: 'bad-item' });
  const coins = Math.round(req.user.coins * 100) / 100;
  if (coins < price) return res.status(402).json({ error: 'insufficient-coins' });
  req.user.coins = Math.round((coins - price) * 100) / 100;
  if (!req.user.inventory.includes(itemId)) req.user.inventory.push(itemId);
  db.upsertUser(req.user);
  res.json({ ok: true, me: publicMe(req.user) });
});

/* ═════════════════════════ v93: buddies — دوستی واقعی ═════════════════════════ */
app.get('/api/buddies', requireAuth, (req, res) => {
  res.json({ ok: true, ...buddyView(req.user.id) });
});

app.post('/api/buddies/request', requireAuth, (req, res) => {
  if (rateLimited(`buddy:${req.user.id}`, 2500)) return res.status(429).json({ error: 'slow-down' });
  const via = cleanText(req.body?.via, 30);
  const target = findUserByName(req.body?.name);
  if (!target) return res.status(404).json({ error: 'user-not-found' });
  if (target.id === req.user.id) return res.status(400).json({ error: 'self' });
  if (target.banned && target.banned.until > now()) return res.status(403).json({ error: 'target-banned' });
  if (friendsOf(req.user.id).length >= BUDDY_CAP || friendsOf(target.id).length >= BUDDY_CAP) {
    return res.status(409).json({ error: 'full' });
  }
  const already =
    db.state.buddyEdges.some((e) => (e.a === req.user.id && e.b === target.id) || (e.a === target.id && e.b === req.user.id));
  if (already) return res.status(409).json({ error: 'exists' });
  const pending = db.state.buddyReqs.some(
    (r) => (r.from === req.user.id && r.to === target.id) || (r.from === target.id && r.to === req.user.id),
  );
  if (pending) return res.status(409).json({ error: 'pending' });
  if (db.state.buddyReqs.filter((r) => r.from === req.user.id || r.to === req.user.id).length >= REQ_CAP) {
    return res.status(409).json({ error: 'req-cap' });
  }
  const rec = { id: `br-${rid()}`, from: req.user.id, to: target.id, via, ts: now() };
  db.state.buddyReqs.push(rec);
  db.save();
  res.json({ ok: true, reqId: rec.id, target: { id: target.id, name: target.name, photo: photoOf(target) } });
});

app.post('/api/buddies/respond', requireAuth, (req, res) => {
  const reqId = cleanText(req.body?.reqId, 40);
  const accept = Boolean(req.body?.accept);
  const idx = db.state.buddyReqs.findIndex((r) => r.id === reqId && r.to === req.user.id);
  if (idx < 0) return res.status(404).json({ error: 'not-found' });
  const [rec] = db.state.buddyReqs.splice(idx, 1);
  if (accept) {
    const from = db.getUser(rec.from);
    if (from) {
      db.state.buddyEdges.push({ a: rec.from, b: req.user.id, since: now(), via: rec.via || '' });
      db.save();
      return res.json({ ok: true, accepted: true, friend: { id: from.id, name: from.name, photo: photoOf(from), since: now(), via: rec.via || '' } });
    }
  }
  db.save();
  res.json({ ok: true, accepted: false });
});

app.post('/api/buddies/cancel', requireAuth, (req, res) => {
  const reqId = cleanText(req.body?.reqId, 40);
  const before = db.state.buddyReqs.length;
  db.state.buddyReqs = db.state.buddyReqs.filter((r) => !(r.id === reqId && r.from === req.user.id));
  if (db.state.buddyReqs.length !== before) db.save();
  res.json({ ok: true, removed: before - db.state.buddyReqs.length });
});

app.post('/api/buddies/remove', requireAuth, (req, res) => {
  const otherId = cleanText(req.body?.userId, 40);
  const before = db.state.buddyEdges.length;
  db.state.buddyEdges = db.state.buddyEdges.filter(
    (e) => !((e.a === req.user.id && e.b === otherId) || (e.a === otherId && e.b === req.user.id)),
  );
  if (db.state.buddyEdges.length !== before) db.save();
  res.json({ ok: true, removed: before - db.state.buddyEdges.length });
});

/* ═════════════════════════ v93: social follows — دنبال‌کردن واقعی ═════════════════════════ */
app.post('/api/social/follow', requireAuth, (req, res) => {
  if (rateLimited(`follow:${req.user.id}`, 1500)) return res.status(429).json({ error: 'slow-down' });
  const target = findUserByName(req.body?.name);
  if (!target) return res.status(404).json({ error: 'user-not-found' });
  if (target.id === req.user.id) return res.status(400).json({ error: 'self' });
  const already = db.state.followEdges.some((e) => e.follower === req.user.id && e.target === target.id);
  if (already) return res.json({ ok: true, added: false });
  if (db.state.followEdges.filter((e) => e.follower === req.user.id).length >= FOLLOW_CAP) {
    return res.status(409).json({ error: 'follow-cap' });
  }
  db.state.followEdges.push({ follower: req.user.id, target: target.id, ts: now() });
  db.save();
  res.json({ ok: true, added: true });
});

app.post('/api/social/unfollow', requireAuth, (req, res) => {
  const target = findUserByName(req.body?.name);
  if (!target) return res.status(404).json({ error: 'user-not-found' });
  const before = db.state.followEdges.length;
  db.state.followEdges = db.state.followEdges.filter((e) => !(e.follower === req.user.id && e.target === target.id));
  if (db.state.followEdges.length !== before) db.save();
  res.json({ ok: true, removed: before - db.state.followEdges.length });
});

/* ═════════════════════════ v95: شارژ کیف پول — رسید فقط ثبت می‌شود؛ گلد فقط با تأیید ادمین ═════════════════════════
   حفرهٔ قدیمی بسته شد: پیش‌تر کلاینت همان لحظهٔ ثبت رسید، سکه را به خودش اضافه می‌کرد.
   الان تنها منبع حقیقت سرور است:
     · کاربر رسید را ثبت می‌کند → رکورد pending (هیچ سکه‌ای اضافه نمی‌شود)
     · تنها کاربر ADMIN_ID با /api/admin/deposits/:id/resolve گلد را اعمال یا رد می‌کند */
const DEPOSIT_COINS_MAX = 100_000;   /* سقف بمب گلد هر رسید */
const DEPOSIT_PAY_MAX = 2_000_000_000; /* سقف منطقی مبلغ پرداخت */

app.post('/api/wallet/deposit', requireAuth, (req, res) => {
  if (rateLimited(`dep:${req.user.id}`, 6000)) return res.status(429).json({ error: 'slow-down' });
  if (req.user.banned && req.user.banned.until > now()) return res.status(403).json({ error: 'banned' });
  const currency = req.body?.currency === 'TRX' ? 'TRX' : req.body?.currency === 'CARD' ? 'CARD' : null;
  const payAmount = Number(req.body?.payAmount);
  const coins = Math.round(Number(req.body?.coins) * 100) / 100;
  const ref = cleanText(req.body?.ref, 48);
  if (!currency) return res.status(400).json({ error: 'bad-currency' });
  if (!Number.isFinite(payAmount) || payAmount <= 0 || payAmount > DEPOSIT_PAY_MAX) return res.status(400).json({ error: 'bad-amount' });
  if (!Number.isFinite(coins) || coins <= 0 || coins > DEPOSIT_COINS_MAX) return res.status(400).json({ error: 'bad-coins' });
  /* سقف روزانه: هر کاربر حداکثر ۲۰ رسید در ۲۴ ساعت */
  const dayAgo = now() - 86_400_000;
  const recent = db.state.deposits.filter((d) => d.userId === req.user.id && d.ts > dayAgo).length;
  if (recent >= 20) return res.status(429).json({ error: 'daily-cap' });
  const dep = {
    id: `dp-${rid()}`,
    userId: req.user.id,
    userName: req.user.name,
    currency,
    payAmount: Math.round(payAmount * 100) / 100,
    coins,
    ref,
    ts: now(),
    status: 'pending',
  };
  db.state.deposits.push(dep);
  if (db.state.deposits.length > 500) db.state.deposits = db.state.deposits.slice(-500);
  db.save();
  res.json({ ok: true, deposit: dep });
});

app.get('/api/wallet/deposits', requireAuth, (req, res) => {
  const mine = db.state.deposits
    .filter((d) => d.userId === req.user.id)
    .sort((a, b) => b.ts - a.ts)
    .slice(0, 15);
  res.json({ ok: true, deposits: mine });
});

/* ═════════════════════════ admin — فقط ADMIN_ID ═════════════════════════ */
app.get('/api/admin/overview', requireAdmin, (_req, res) => {
  const users = db.allUsers();
  const online = users.filter((u) => now() - u.lastSeen < 5 * 60_000).length;
  const ticker = db.state.messages.filter((m) => m.kind === 'ticker').length;
  const chat = db.state.messages.filter((m) => m.kind === 'chat').length;
  res.json({
    ok: true,
    users: users.length,
    online,
    telegram: users.filter((u) => u.mode === 'telegram').length,
    vip: users.filter((u) => u.vip && u.vip.until > now()).length,
    banned: users.filter((u) => u.banned && u.banned.until > now()).length,
    rooms: Object.values(db.state.rooms).filter((r) => !r.closed).length,
    tickerMessages: ticker,
    chatMessages: chat,
    coins: Math.round(users.reduce((s, u) => s + u.coins, 0)),
  });
});

app.get('/api/admin/users', requireAdmin, (req, res) => {
  const q = String(req.query.q || '').toLowerCase().trim();
  let users = db.allUsers();
  if (q) users = users.filter((u) => u.name.toLowerCase().includes(q) || String(u.tgId || '').includes(q));
  users.sort((a, b) => b.lastSeen - a.lastSeen);
  res.json({
    ok: true,
    users: users.slice(0, 300).map((u) => ({
      id: u.id,
      tgId: u.tgId,
      mode: u.mode,
      name: u.name,
      photo: photoOf(u),
      coins: u.coins,
      xp: u.xp,
      wins: u.wins,
      losses: u.losses,
      vip: u.vip,
      banned: u.banned,
      isAdmin: roleFor(u) === 'admin',
      createdAt: u.createdAt,
      lastSeen: u.lastSeen,
    })),
  });
});

/* کنش مدیریتی روی یک کاربر — سکه/ViP/بن/هدیه — همه با پاسخ واقعی سرور */
app.post('/api/admin/users/:id/action', requireAdmin, (req, res) => {
  const user = db.getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'user-not-found' });
  const body = req.body || {};
  const action = String(body.action || '');
  const clampCoins = (v) => Math.max(0, Math.round(v * 100) / 100);
  switch (action) {
    case 'coins': {
      const delta = Math.round(Number(body.amount) || 0);
      user.coins = clampCoins(user.coins + delta);
      break;
    }
    case 'xp': {
      user.xp = Math.max(0, Math.round(user.xp + (Number(body.amount) || 0)));
      break;
    }
    case 'ban': {
      const days = Math.max(0.5, Math.min(365, Number(body.days) || 1));
      user.banned = { until: now() + days * 86_400_000, reason: cleanText(body.reason, 120) || 'نقض قوانین کلاب' };
      break;
    }
    case 'unban': {
      user.banned = null;
      break;
    }
    case 'vip': {
      const days = Math.max(1, Math.min(365, Number(body.days) || 30));
      user.vip = { until: now() + days * 86_400_000, rank: cleanText(body.rank, 30) || 'ViP' };
      break;
    }
    case 'unvip': {
      user.vip = null;
      break;
    }
    case 'grant-item': {
      const itemId = cleanText(body.itemId, 40);
      if (!itemId) return res.status(400).json({ error: 'bad-item' });
      if (!user.inventory.includes(itemId)) user.inventory.push(itemId);
      break;
    }
    default:
      return res.status(400).json({ error: 'bad-action' });
  }
  db.upsertUser(user);
  res.json({ ok: true, user: { id: user.id, name: user.name, coins: user.coins, xp: user.xp, vip: user.vip, banned: user.banned, inventory: user.inventory } });
});

app.get('/api/admin/config', requireAdmin, (_req, res) => {
  res.json({ ok: true, config: db.state.config, serverAdminId: CONFIG.adminId });
});

/* ————— v95: رسیدهای شارژ کاربران — تنها ادمین می‌تواند گلد را اعمال یا رد کند ————— */
app.get('/api/admin/deposits', requireAdmin, (req, res) => {
  const status = String(req.query.status || '');
  let deps = [...db.state.deposits].sort((a, b) => b.ts - a.ts);
  if (status === 'pending') deps = deps.filter((d) => d.status === 'pending');
  deps = deps.slice(0, 250).map((d) => {
    const u = db.getUser(d.userId);
    return { ...d, userName: u?.name || d.userName, userCoins: u ? Math.round(u.coins * 100) / 100 : undefined };
  });
  res.json({
    ok: true,
    deposits: deps,
    pendingCount: db.state.deposits.filter((d) => d.status === 'pending').length,
  });
});

app.post('/api/admin/deposits/:id/resolve', requireAdmin, (req, res) => {
  const dep = db.state.deposits.find((d) => d.id === req.params.id);
  if (!dep) return res.status(404).json({ error: 'not-found' });
  if (dep.status !== 'pending') return res.status(409).json({ error: 'already-resolved', status: dep.status });
  const approve = Boolean(req.body?.approve);
  const user = db.getUser(dep.userId);
  if (approve) {
    if (user) {
      /* گلد فقط این‌جا و فقط روی سرور اعمال می‌شود — +۸۰ XP هدیهٔ شارژ (هماهنگ با مسیر آفلاین) */
      user.coins = Math.round((user.coins + dep.coins) * 100) / 100;
      user.xp = Math.round(user.xp + 80);
      db.upsertUser(user);
    }
    dep.status = 'approved';
  } else {
    dep.status = 'rejected';
  }
  dep.resolvedTs = now();
  dep.resolvedBy = req.auth.uid;
  db.save();
  res.json({
    ok: true,
    deposit: dep,
    user: user ? { id: user.id, name: user.name, coins: Math.round(user.coins * 100) / 100, xp: user.xp } : null,
  });
});


app.put('/api/admin/config', requireAdmin, (req, res) => {
  const config = db.setConfig(req.body);
  res.json({ ok: true, config });
});

app.get('/api/admin/export', requireAdmin, (_req, res) => {
  res.setHeader('Content-Disposition', `attachment; filename="bombclub-db-${new Date().toISOString().slice(0, 10)}.json"`);
  res.json(db.state);
});

/* ═════════════════════════ static dist + fallback ═════════════════════════ */
const distIndex = path.join(CONFIG.distDir, 'index.html');
app.use(express.static(CONFIG.distDir, { index: false, maxAge: '1h' }));
app.get(/^\/(?!api\/).*/, (_req, res) => {
  if (fs.existsSync(distIndex)) {
    /* v96: بیلد هرگز کش نمی‌شود — با هر انتشار، همهٔ کاربران نسخهٔ تازه را می‌گیرند
       و «ریلود اتوماتیک درجا» بدون کشِ کهنه انجام می‌شود */
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('ETag', `"bombclub-${CONFIG.version}"`);
    return res.sendFile(distIndex);
  }
  res.status(503).send('BombClub build not found — run `npm run build` in workspace root.');
});

/* ۴۰۴ و خطا برای API */
app.use('/api', (_req, res) => res.status(404).json({ error: 'not-found' }));
app.use((err, _req, res, _next) => {
  console.error('[server] error:', err?.message || err);
  res.status(500).json({ error: 'internal-error' });
});

if (!process.env.VERCEL) {
  app.listen(CONFIG.port, () => {
    console.log(`[bombclub] listening on http://localhost:${CONFIG.port}`);
  });
}
export default app;
