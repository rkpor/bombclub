/* ————————————————— Change ID — تغییر شناسهٔ بازی (v65) —————————————————
   درخواست کاربر: کاربر با اکانت تلگرام وارد می‌شود ولی برای امنیت بیشتر،
   شناسهٔ تلگرام نباید دیده شود — فقط یک «شناسهٔ بازی» نمایش داده می‌شود و
   فقط با قلم ViP «Change ID» (خرید از فروشگاه) می‌تواند شناسهٔ بازی خود را
   دوباره عوض کند.

   این ماژول مهاجرت کامل نام را انجام می‌دهد تا هیچ چیزی گم نشود:
   · اعتبار (credit.ts) — امتیاز، هشدارها، لایک‌ها، میوت
   · رپ (rap.ts) — امتیاز رتبه و تاریخچه
   · رنک پنج بازی (gameRank.ts) — امتیازها و تاریخچهٔ هر بازی
   · بن‌های فعال (bans.ts) — تا تغییر شناسه راه فرار از بن نباشد
   نام قبلی در تاریخچهٔ پیام‌های قدیمی به‌عنوان گذشته می‌ماند.
—————————————————————————————————————————————————————————— */

import { creditRename } from "./credit";
import { renameRap } from "./rap";
import { renameGameRank } from "./gameRank";
import { renameVip } from "./vip"; /* v82: اکانت ViP هم همراه شناسه مهاجرت می‌کند */
import { loadBans, saveBans, type BanEntry } from "./bans";
import { tuneBool, tuneNum } from "@/lib/tune"; /* v82: قواعد شناسه از استودیو */

export interface RenameResult {
  ok: boolean;
  /** پیام خطا برای نمایش (فارسی) */
  error?: string;
}

const sameName = (a: string, b: string) => (a || "").trim().toLowerCase() === (b || "").trim().toLowerCase();

/** اعتبارسنجی شناسهٔ تازه — ۳ تا ۱۴ نویسه، بدون تداخل با بازیکنان شناخته‌شده
    v71: ورود تلگرامی فقط نام‌های رزرو را می‌بندد (blockKnownPlayers=false) — نام‌های
    دموی کلاب مثل Amir_77 برای بازیکن واقعی آزادند؛ فقط تغییر شناسه از فروشگاه
    (Change ID) هم‌پوشانی با بازیکنان شناخته‌شده را می‌بندد. */
export function validateGameId(
  current: string,
  next: string,
  opts?: { blockKnownPlayers?: boolean },
): RenameResult {
  const v = (next || "").trim();
  if (!v) return { ok: false, error: "شناسهٔ تازه را بنویسید" };
  if (v === (current || "").trim()) return { ok: false, error: "شناسهٔ تازه با فعلی یکسان است" };
  /* v82: قواعد طول شناسه از استودیو — پیش‌فرض همان ۳ تا ۱۴ */
  const minLen = Math.round(tuneNum("secMinNameLen", 3));
  const maxLen = Math.round(tuneNum("secMaxNameLen", 14));
  if (v.length < minLen || v.length > maxLen) return { ok: false, error: `شناسه باید ${minLen} تا ${maxLen} نویسه باشد` };
  /* v82: بستن ایموجی/نماد و فاصله در شناسه — پیش‌فرض باز */
  if (tuneBool("secNameNoEmoji", false) && /\p{Extended_Pictographic}/u.test(v)) {
    return { ok: false, error: "ایموجی در شناسه مجاز نیست" };
  }
  if (tuneBool("secNameNoSpace", false) && /\s/.test(v)) {
    return { ok: false, error: "فاصله در شناسه مجاز نیست" };
  }
  if (/[\u200c\u200b\u200e\u200f\u202a-\u202e]/.test(v)) return { ok: false, error: "نویسه‌های نامرئی مجاز نیست" };
  if (sameName(v, "مهمان بمب") || sameName(v, "مدیریت کلاب") || sameName(v, "کادر تیم بازی") || sameName(v, "سیستم")) {
    return { ok: false, error: "این شناسه رزرو شده است" };
  }
  /* v92: فهرست بازیکنان واقعی روی سرور است — تداخل نام سمت سرور حل می‌شود؛ این گیت محلی دیگر فهرست دمو ندارد */
  if (opts?.blockKnownPlayers && sameName(v, "مدیر بمب")) {
    return { ok: false, error: "بازیکنی با این شناسه در کلاب هست — شناسهٔ دیگری انتخاب کنید" };
  }
  return { ok: true };
}

/** مهاجرت کامل شناسه — همهٔ حساب‌های نام‌محور جابه‌جا می‌شوند */
export function renameIdentity(oldName: string, newName: string): RenameResult {
  const v = validateGameId(oldName, newName);
  if (!v.ok) return v;
  const from = (oldName || "").trim();
  const to = (newName || "").trim();

  creditRename(from, to);
  renameRap(from, to);
  renameGameRank(from, to);
  renameVip(from, to); /* v82 */

  /* بن‌های فعال هم همراه شناسه می‌آیند — تغییر شناسه راه فرار از بن نیست */
  const bans = loadBans();
  const migrated: BanEntry[] = bans.map((b) => (sameName(b.name, from) ? { ...b, name: to } : b));
  if (migrated.some((b, i) => b !== bans[i])) saveBans(migrated);

  return { ok: true };
}
