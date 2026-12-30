/* ————————————————— BombClub server config — تنظیمات سرور (v102) —————————————————
   همهٔ مقادیر حساس فقط از متغیرهای محیطی (فایل .env کنار package.json یا env هاست)
   خوانده می‌شوند. توکن ربات هرگز به فرانت‌اند نمی‌رود و در هیچ پاسخی برنمی‌گردد. */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = import.meta.url ? path.dirname(fileURLToPath(import.meta.url)) : process.cwd();
export const SERVER_ROOT = path.resolve(__dirname, '..');       // workspace/server
export const WORKSPACE_ROOT = path.resolve(SERVER_ROOT, '..');  // workspace

/* — لودر سبک .env بدون وابستگی — مقادیر موجود در env هاست بازنویسی نمی‌شوند — */
function loadDotEnv() {
  const candidates = [path.join(WORKSPACE_ROOT, '.env'), path.join(SERVER_ROOT, '.env')];
  for (const file of candidates) {
    try {
      if (!fs.existsSync(file)) continue;
      const raw = fs.readFileSync(file, 'utf8');
      for (const line of raw.split(/\r?\n/)) {
        const m = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/.exec(line);
        if (!m) continue;
        const key = m[1];
        let val = m[2];
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
          val = val.slice(1, -1);
        }
        if (process.env[key] === undefined) process.env[key] = val;
      }
    } catch {
      /* .env خوانا نبود — ادامه با env هاست */
    }
  }
}
loadDotEnv();

const num = (v, d) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : d;
};

export const CONFIG = {
  port: num(process.env.PORT, 3000),
  /** توکن ربات — فقط سرور. برای کارکرد ورود تلگرامی الزامی است. */
  botToken: String(process.env.BOT_TOKEN || '').trim(),
  /** تنها شناسهٔ تلگرامی که ادمین شناخته می‌شود */
  adminId: String(process.env.ADMIN_ID || '6950307679').trim(),
  dataDir: process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(SERVER_ROOT, 'data'),
  /** عمر مجاز initData تلگرام — جلوگیری از replay (پیش‌فرض ۲۴ ساعت) */
  initDataMaxAgeMs: num(process.env.INITDATA_MAX_AGE_H, 24) * 3_600_000,
  /** عمر توکن نشست */
  tokenTtlMs: num(process.env.TOKEN_TTL_H, 12) * 3_600_000,
  distDir: path.join(WORKSPACE_ROOT, 'dist'),
  version: 'v102',
};

/** کلید امضای توکن‌ها — اگر در env نبود، یک‌بار ساخته و در data/.session-secret ذخیره می‌شود */
function sessionSecret() {
  const fromEnv = String(process.env.SESSION_SECRET || '').trim();
  if (fromEnv) return fromEnv;
  const file = path.join(CONFIG.dataDir, '.session-secret');
  try {
    fs.mkdirSync(CONFIG.dataDir, { recursive: true });
    if (fs.existsSync(file)) {
      const saved = fs.readFileSync(file, 'utf8').trim();
      if (saved.length >= 32) return saved;
    }
    const generated = crypto.randomBytes(48).toString('hex');
    fs.writeFileSync(file, generated, { mode: 0o600 });
    return generated;
  } catch {
    /* دیسک ناپذیر — کلید موقت (تا ری‌استارت نشست‌ها می‌مانند) */
    return crypto.randomBytes(48).toString('hex');
  }
}
CONFIG.sessionSecret = sessionSecret();

/** گزارش راه‌اندازی — هرگز مقدار توکن/کلید را چاپ نمی‌کند */
export function bootReport() {
  const lines = [
    `BombClub server ${CONFIG.version}`,
    `  port        : ${CONFIG.port}`,
    `  admin id    : ${CONFIG.adminId} (only this Telegram user is admin)`,
    `  data dir    : ${CONFIG.dataDir}`,
    `  dist        : ${CONFIG.distDir} ${fs.existsSync(path.join(CONFIG.distDir, 'index.html')) ? '(found)' : '(MISSING — npm run build)'}`,
    `  bot token   : ${CONFIG.botToken ? 'set' : 'NOT SET — Telegram sign-in disabled'}`,
    `  session key : ${process.env.SESSION_SECRET ? 'from env' : 'auto-generated (data/.session-secret)'}`,
  ];
  return lines.join('\n');
}
