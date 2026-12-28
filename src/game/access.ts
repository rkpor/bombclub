/**
 * سامانهٔ سطوح دسترسی BombClub (سطح دسترسی کاملاً حرفه‌ای)
 * ---------------------------------------------------------
 * مالک کلاب (owner account در تنظیمات) می‌تواند از پنل مدیریت، برای هر بازیکنی
 * «اعطای ادمینی» انجام دهد: یک حساب مدیریتی با سطح مشخص می‌سازد.
 * هر سطح، مجموعهٔ مشخصی از مجوزها را باز می‌کند — همان‌ها که تب‌ها و دکمه‌های
 * پنل مدیریت را برای آن مدیر کنار می‌گذارند یا قفل می‌کنند.
 */

/** سطوح مدیریتی باشگاه */
export type AdminRole = "owner" | "manager" | "moderator" | "cashier";

/** مجوزهای پنل مدیریت — هر تب/کنش با یکی از این‌ها کنترل می‌شود */
export type Perm =
  | "dash" // داشبورد و آمار کلی
  | "players" // مدیریت بازیکنان
  | "logs" // لاگ رویدادها
  | "tournament" // سیستم تورنومنت و صندوقچه
  | "wallet" // تراکنش‌ها و شارژ دستی
  | "store" // قیمت فروشگاه
  | "bugs" // صندوق گزارش باگ
  | "notifs" // ارسال اطلاعیه
  | "chat" // نظارت چت
  | "settings" // تنظیمات سامانه و درگاه‌ها
  | "grant"; // اعطای ادمینی و مدیریت سطوح دسترسی (فقط مالک)

export interface AdminRoleInfo {
  id: AdminRole;
  label: string;
  /** توضیح کوتاه فارسی برای کارت انتخاب سطح */
  desc: string;
  /** رنگ چیپ (کلاس‌های tailwind متن/زمینه) */
  chip: string;
  /** رنگ هالهٔ آیکون */
  glow: string;
}

export const ROLES: AdminRoleInfo[] = [
  {
    id: "owner",
    label: "مالک کلاب",
    desc: "دسترسی کامل به همهٔ بخش‌ها + اعطای ادمینی به بازیکنان و تغییر تنظیمات حساس",
    chip: "bg-amber-400/15 text-amber-200 ring-amber-300/40",
    glow: "text-amber-300",
  },
  {
    id: "manager",
    label: "مدیر ارشد",
    desc: "همه‌کار به‌جز تنظیمات حساس سامانه و اعطای ادمینی؛ جانشین مالک در غیاب او",
    chip: "bg-violet-400/15 text-violet-200 ring-violet-300/40",
    glow: "text-violet-300",
  },
  {
    id: "moderator",
    label: "ناظر",
    desc: "مدیریت بازیکنان، نظارت چت، گزارش باگ‌ها و اطلاعیه — بدون دسترسی مالی",
    chip: "bg-sky-400/15 text-sky-200 ring-sky-300/40",
    glow: "text-sky-300",
  },
  {
    id: "cashier",
    label: "صندوق‌دار",
    desc: "فقط امور مالی: تأیید تراکنش‌ها، شارژ دستی و قیمت فروشگاه",
    chip: "bg-emerald-400/15 text-emerald-200 ring-emerald-300/40",
    glow: "text-emerald-300",
  },
];

export const ROLE_LABEL: Record<AdminRole, string> = Object.fromEntries(
  ROLES.map((r) => [r.id, r.label]),
) as Record<AdminRole, string>;

export const ROLE_CHIP: Record<AdminRole, string> = Object.fromEntries(
  ROLES.map((r) => [r.id, r.chip]),
) as Record<AdminRole, string>;

/** نقشهٔ مجوزها در هر سطح — گیت واقعی تب‌ها و کنش‌های پنل */
export const ROLE_PERMS: Record<AdminRole, Perm[]> = {
  owner: ["dash", "players", "logs", "tournament", "wallet", "store", "bugs", "notifs", "chat", "settings", "grant"],
  manager: ["dash", "players", "logs", "tournament", "wallet", "store", "bugs", "notifs", "chat"],
  moderator: ["dash", "players", "logs", "bugs", "notifs", "chat"],
  cashier: ["dash", "wallet", "store", "logs"],
};

/** برچسب فارسی هر مجوز — برای جدول سطوح دسترسی */
export const PERM_LABEL: Record<Perm, string> = {
  dash: "داشبورد",
  players: "بازیکنان",
  logs: "لاگ‌ها",
  tournament: "تورنومنت",
  wallet: "مالی و تراکنش‌ها",
  store: "قیمت فروشگاه",
  bugs: "گزارش باگ",
  notifs: "اطلاعیه‌ها",
  chat: "نظارت چت",
  settings: "تنظیمات سامانه",
  grant: "اعطای ادمینی",
};

/** آیا این سطح، مجوز لازم را دارد؟ (مالک همیشه همه‌چیز) */
export const can = (role: AdminRole | null | undefined, perm: Perm): boolean => {
  if (!role) return false;
  return ROLE_PERMS[role].includes(perm);
};

/** سطح یک حساب مدیریتی را از نامش پیدا می‌کند — حساب مالک از تنظیمات، بقیه از حساب‌های اعطاشده */
export const roleOfName = (
  name: string,
  ownerName: string,
  accounts: Array<{ name: string; role: AdminRole }>,
): AdminRole | null => {
  const n = name.trim();
  if (!n) return null;
  if (n === ownerName.trim()) return "owner";
  const acct = accounts.find((a) => a.name === n);
  return acct ? acct.role : null;
};
