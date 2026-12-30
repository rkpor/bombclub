import { useCallback, useEffect, useMemo, useRef, useState, type InputHTMLAttributes, type ReactNode } from "react";
import {
  Activity,
  AlertTriangle,
  Ban,
  BadgeCheck,
  Bell,
  Bug,
  Check,
  ChevronDown,
  Coins,
  History,
  Copy,
  CreditCard,
  Crown,
  Dices,
  Eraser,
  Eye,
  EyeOff,
  Fingerprint,
  Gem,
  Gift,
  Globe,
  Headset,
  KeyRound,
  LayoutDashboard,
  Lock,
  Megaphone,
  MessageSquare,
  Palette,
  Play,
  Plus,
  Power,
  Radar,
  RefreshCcw,
  Rocket,
  ScrollText,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  ShieldPlus,
  SlidersHorizontal,
  HeartPulse,
  ShoppingBag,
  Snowflake,
  Timer,
  Trash2,
  Trophy,
  Users,
  Wallet,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react";
import {
  AdminNotif,
  AdminPlayer,
  AdminSettings,
  AdminState,
  AdminTx,
  accountOf,
  adminLog,
  adminStats,
  grantAdmin,
  revokeAdmin,
  SECTIONS_FA,
  storePriceOf,
  discountedPrice,
  unreadNotifications,
  updateAdminAccount,
} from "../game/admin";
import type { AdminAccount } from "../game/admin";
import { PERM_LABEL, ROLES, ROLE_CHIP, ROLE_LABEL, ROLE_PERMS, can, type AdminRole, type Perm } from "../game/access";
import { fmtToman, bombToToman } from "../game/currency";
import { UpdateStudio } from "./UpdateStudio"; /* v81+82: استودیو به‌روزرسانی — ۳۰۰ مورد */
import { grantVip, revokeVip, vipMembers, useVipVersion, isVip } from "../game/vip"; /* v82: سامانهٔ حساب ViP */
import { tuneStr } from "../lib/tune"; /* v82: ظرفیت پیش‌فرض تورنومنت */
import { VIPX_ITEMS } from "../game/store"; /* v82: اقلام فروشگاه ویژهٔ ViP */
import { BUG_CATEGORIES, BUG_STATUS_FA, BugReport, BugStatus, loadBugs, patchBug, saveBugs } from "../game/reports";
import { addTickerItem, removeTickerItem, setTickerItemActive, useTicker, TICKER_TONE_LABEL, type TickerItem, type TickerTone } from "../game/ticker"; /* v89: نوار پیام ناظران و مدیران */
import { useGod, godSet } from "../game/god"; /* v89: حالت GoD — چشم خدا */
import { KIND_FA, StoreItem, StoreKind, STORE_ITEMS } from "../game/store";
import { TourGame } from "../game/tournament";
import { clearMod, loadMod } from "../game/profanity";
import { fmtDate, fmtMG, fmtNum, fmtTime } from "../game/format";
import { adminAward, addChestGold, addChestHealth, CAPACITY_OPTIONS, FameEntry, goLive, newTournament, resizeLobby, roundName, saveFame, TOUR_GAMES, Tournament } from "../game/tournament";
import { BAN_DURATIONS, banActive, banRemaining, newBanId, pruneBans, type BanEntry } from "../game/bans";
import { creditAdjust, creditOf, creditWarn, creditLeaveReport, maybeAutoMute, creditReleaseMute } from "../game/credit"; /* v65: مدیریت اعتبار */
import { CLUB_ROOM_LEVELS, loadClubRooms, saveClubRooms } from "../lib/clubRooms"; /* v65: چت‌روم‌های رنکی */
import { deletePlayerReport, filePlayerReport, reportReasonLabel, setReportStatus, usePlayerReports, type PlayerReportReason } from "../game/playerReports"; /* v65: ریپورت واقعی بازیکنان */
import { addIpBan, addTimedMute, deviceIp, IP_DURATIONS, MUTE_DURATIONS, pushSec, remainingUntil, removeIpBan, removeTimedMute, resetRateLimits, secKindLabel, useIpBans, useSecEvents, useTimedMutes } from "../game/security";
import { bindDiagnostics, clearErrors, loadErrors, loadSessions, pinFailOnce, pinShieldState, pinSucceed, securitySelfTest, SESSION_KIND_FA, verifyJournalChain } from "../game/vault";
import { addRap, rapLeaderboard, rapOf, rapTierOf, useRap } from "../game/rap";
/* v59: افتخارات — قاب اسم، نشان‌های سیستمی، ناظرها و تاج ادمین */
import { FRAMES, BADGES, grantFrame, grantBadge, setObserver, STAR_ICON, HORSE_ICON, CROWN_ICON, useHonors, setCrownVisible, type ObserverLv } from "../game/honors";
import { grantAvatarFrame, AVATAR_FRAMES, GIFTABLE_AVATAR_FRAME_IDS, type AvatarFrameId } from "../game/frames"; /* v77: اهدای قاب آواتار — قاب‌ها فقط با اهدای ادمین */
import { ChestGiftOverlay, type ChestGiftSpec } from "./ChestGift"; /* v77: صندوقچهٔ هدیهٔ مدیریت — هنر ویدیویی کلاب */
import { setGameRankPts, RANK_TIERS, GAME_RANK_LABEL } from "../game/gameRank";
import { HonorsMark } from "./HonorsBits";
import { closeOfficialTicket, openOfficialTicket, replyOfficialTicket, TICKET_KINDS, useTickets, type TicketKind } from "../game/tickets";
import { closeSupportThread, SUPPORT_IDENTITY_META, SUPPORT_IDENTITIES, supportAllowedIdentities, supportDefaultIdentity, supportIdentityLabel, pushStaffSupport, supportAwaitingStaff, useSupportThreads, type SupportIdentity } from "../game/support";
import { GameMode, MODE_MAP } from "../game/modes";
/* v71: قابلیت‌های تازهٔ مدیریت — دفتر فعالیت ناظران، حالت آرامش، سخن روز، هدیهٔ لحظه‌ای */
import { loadModLog, modLogStats, modLogLastAgo, MOD_ACTION_LABEL } from "../game/modLog";
import { getDailyMsg, getSlowMode, setDailyMsg, setSlowMode } from "../game/clubFlow";
import { sfx } from "../game/sound";
import { getHonors } from "../game/honors";
import { realUsersAll } from "@/game/levelBadge"; /* v93: شمارش واقعی دنبال‌کننده‌ها از رجیستری سرور */
import { Toggle } from "@/ui/kit";
import { cn } from "@/utils/cn";
import { levelOf } from "../game/club";
import { badgeTierOf } from "../game/levelBadge";
import { LevelBadge } from "./LevelBadge";
/* v92: خروج از حالت دمو — اتصال پنل به سرور واقعی */
import { useApp } from "../lib/store"; /* وضعیت زندهٔ سرور (app.live) و toast کل اپ */
import { api, ApiError, apiState, setApiToken, type AdminUserRow, type ServerDeposit, type TickerApiItem } from "../lib/api"; /* لایهٔ اتصال به سرور BombClub · v95: رسیدهای شارز */
import { telegramInitData } from "../lib/telegram"; /* v95: ورود مجدد بی‌صدای تلگرام هنگام باز کردن قفل پنل */

/** compact Toman display for KPI tiles: 2500 MG → «62.5M تومان» */
const fmtM = (mg: number) => `${(bombToToman(mg) / 1e6).toFixed(1)}M تومان`;
/** compact Toman display for raw Toman values */
const fmtTomanM = (toman: number) => `${(toman / 1e6).toFixed(1)}M تومان`;

/* v41: ارقام فارسی/عربی هم پذیرفته می‌شوند — مدیر «۱۰۰» تایپ کند همان 100 است */
const faDigits = (v: string) =>
  v
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
const numInput = (v: string) => {
  const cleaned = faDigits(v).replace(/[^\d.]/g, "");
  // keep only the first decimal point (3.5 بمب گلد — قیمت‌های فروشگاه اعشاری‌اند)
  const first = cleaned.indexOf(".");
  return first >= 0 ? Number(cleaned.slice(0, first + 1) + cleaned.slice(first + 1).replace(/\./g, "")) || 0 : Number(cleaned) || 0;
};

/** decimal-friendly BombGold input state (accepts «3.5») */
const mgInput = (v: string) => {
  const cleaned = v.replace(/[^\d.]/g, "").replace(/\.(?=.*\.)/g, "");
  return cleaned;
};

/** Persian weekday single letters, index = Date.getDay() (0 = Sunday) */
const WD_FA = ["ی", "د", "س", "چ", "پ", "ج", "ش"];

/** نشان وریفای قرمز بمبات (جایگزین تیک قرمز ساده — همان فرم مهرِ وریفای بنفش مدیر) */
export function BotTick({ size = 13 }: { size?: number }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} aria-hidden style={{ flex: "none", filter: "drop-shadow(0 0 4px rgba(244,63,94,.75))" }}>
      <defs>
        <linearGradient id="bt-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fb7185" />
          <stop offset="1" stopColor="#be123c" />
        </linearGradient>
      </defs>
      <path d="M8 .8 10 2.4l2.4-.3.8 2.3 2 1.3-.7 2.3.7 2.3-2 1.3-.8 2.3-2.4-.3L8 15.2 6 13.6l-2.4.3-.8-2.3-2-1.3.7-2.3-.7-2.3 2-1.3.8-2.3 2.4.3L8 .8Z" fill="url(#bt-grad)" stroke="rgba(255,255,255,.4)" strokeWidth=".6" />
      <path d="M5 8.2 7 10.2 11.2 5.8" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** the management system's purple verified tick (تیک بنفش حساب مدیر) */
export function PurpleTick({ size = 14 }: { size?: number }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} aria-hidden style={{ flex: "none", filter: "drop-shadow(0 0 4px rgba(139,92,246,.8))" }}>
      <defs>
        <linearGradient id="pt-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#a78bfa" />
          <stop offset="1" stopColor="#6d28d9" />
        </linearGradient>
      </defs>
      <path d="M8 .8 10 2.4l2.4-.3.8 2.3 2 1.3-.7 2.3.7 2.3-2 1.3-.8 2.3-2.4-.3L8 15.2 6 13.6l-2.4.3-.8-2.3-2-1.3.7-2.3-.7-2.3 2-1.3.8-2.3 2.4.3L8 .8Z" fill="url(#pt-grad)" stroke="rgba(255,255,255,.35)" strokeWidth=".6" />
      <path d="M5 8.2 7 10.2 11.2 5.8" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** HH:MM:SS countdown to the tournament start (لابی باز است) */
function countdownOf(startsAt: number, now: number): string {
  const s = Math.max(0, Math.round((startsAt - now) / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(ss).padStart(2, "0")}`;
}

/** stable avatar hue from a player name */
const hueOf = (name: string) => [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);

/** approved revenue in Toman for each of the last 7 days (oldest → today) */
function revenueByDay(txs: AdminTx[], bombGoldToman: number): Array<{ label: string; toman: number; ts: number }> {
  const day0 = new Date();
  day0.setHours(0, 0, 0, 0);
  const out: Array<{ label: string; toman: number; ts: number }> = [];
  for (let i = 6; i >= 0; i--) {
    const start = day0.getTime() - i * 86400000;
    const end = start + 86400000;
    const sum = txs
      .filter((t) => t.status === "approved" && t.ts >= start && t.ts < end)
      .reduce((acc, t) => acc + t.coins, 0);
    const d = new Date(start);
    out.push({ label: WD_FA[d.getDay()], toman: Math.round(sum * bombGoldToman), ts: start });
  }
  return out;
}

/* ————————————————— v29 design kit ————————————————— */

type Tone = "violet" | "gold" | "sky" | "emerald" | "rose" | "amber";
const TONE: Record<Tone, string> = {
  violet: "bg-violet-500/15 text-violet-200 ring-1 ring-violet-400/30",
  gold: "bg-amber-400/15 text-amber-200 ring-1 ring-amber-300/30",
  sky: "bg-sky-500/15 text-sky-200 ring-1 ring-sky-400/30",
  emerald: "bg-emerald-500/15 text-emerald-200 ring-1 ring-emerald-400/30",
  rose: "bg-rose-500/15 text-rose-200 ring-1 ring-rose-400/30",
  amber: "bg-orange-500/15 text-orange-200 ring-1 ring-orange-400/30",
};

/** modern admin card with an icon chip header */
function ACard({ icon, title, side, children, className, tone = "violet" }: { icon: LucideIcon; title: ReactNode; side?: ReactNode; children: ReactNode; className?: string; tone?: Tone }) {
  const I = icon;
  return (
    <div className={cn("mb-3 rounded-[24px] border border-white/10 bg-white/[0.05] p-4 shadow-[0_18px_44px_-28px_rgba(76,29,149,.9)]", className)}>
      <div className="mb-3 flex items-center gap-2.5">
        <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-2xl", TONE[tone])}>
          <I size={17} />
        </span>
        <b className="min-w-0 flex-1 text-[14.5px] font-bold leading-tight">{title}</b>
        {side}
      </div>
      {children}
    </div>
  );
}

function KPI({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: string; tone?: Tone }) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.05] p-3">
      <span className={cn("absolute inset-y-0 start-0 w-[3px]", tone ? TONE[tone].split(" ")[0] : "bg-white/10")} />
      <div className="text-[10.5px] leading-tight text-white/50">{label}</div>
      <div className="mt-1 text-[17px] font-extrabold tabular-nums leading-tight">{value}</div>
      {sub && <div className="mt-0.5 truncate text-[10.5px] text-white/40">{sub}</div>}
    </div>
  );
}

function AInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={cn(
        "h-11 w-full rounded-xl border border-white/10 bg-black/35 px-3 text-[13.5px] outline-none transition placeholder:text-white/25 focus:border-violet-400/60 focus:shadow-[0_0_0_3px_rgba(139,92,246,.14)]",
        props.className,
      )}
    />
  );
}

function ASelect({ value, onChange, children, className }: { value: string; onChange: (v: string) => void; children: ReactNode; className?: string }) {
  return (
    <span className={cn("relative block", className)}>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 w-full appearance-none rounded-xl border border-white/10 bg-black/35 px-3 pe-8 text-[13.5px] outline-none transition focus:border-violet-400/60"
      >
        {children}
      </select>
      <ChevronDown size={15} className="pointer-events-none absolute end-2.5 top-1/2 -translate-y-1/2 text-white/40" />
    </span>
  );
}

function ABtn({ children, onClick, kind = "ghost", disabled, title, className }: { children: ReactNode; onClick?: () => void; kind?: "primary" | "ghost" | "danger" | "ok" | "warn"; disabled?: boolean; title?: string; className?: string }) {
  const base = "inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 text-[12.5px] font-bold transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-45";
  const kinds = {
    primary: "bg-linear-to-b from-violet-500 to-indigo-600 text-white shadow-[0_10px_24px_-10px_rgba(124,58,237,.9)]",
    ghost: "bg-white/[0.06] text-white/80 ring-1 ring-white/10 hover:bg-white/10 hover:text-white",
    danger: "bg-rose-500/15 text-rose-200 ring-1 ring-rose-400/40 hover:bg-rose-500/25",
    ok: "bg-emerald-500/15 text-emerald-200 ring-1 ring-emerald-400/40 hover:bg-emerald-500/25",
    warn: "bg-amber-400/15 text-amber-200 ring-1 ring-amber-300/40 hover:bg-amber-400/25",
  } as const;
  return (
    <button type="button" onClick={onClick} disabled={disabled} title={title} className={cn(base, kinds[kind], className)}>
      {children}
    </button>
  );
}

function AForm({ label, children, span2 }: { label: string; children: ReactNode; span2?: boolean }) {
  return (
    <label className={cn("flex flex-col gap-1.5 text-[11px] font-bold text-white/60", span2 && "sm:col-span-2")}>
      {label}
      {children}
    </label>
  );
}

function FormGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">{children}</div>;
}

/** pill row for the logs / notifs filters */
function Pills<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { id: T; label: string }[] }) {
  return (
    <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
      {items.map((it) => (
        <button
          key={it.id}
          type="button"
          onClick={() => onChange(it.id)}
          className={cn(
            "h-9 shrink-0 rounded-full px-4 text-[12px] font-bold transition active:scale-95",
            value === it.id ? "bg-linear-to-b from-violet-500 to-indigo-600 text-white shadow-[0_8px_20px_-8px_rgba(124,58,237,.9)]" : "bg-white/[0.06] text-white/55 ring-1 ring-white/10 hover:text-white/80",
          )}
        >
          {it.label}
        </button>
      ))}
    </div>
  );
}

/** فیلتر دستی الفاظ رکیک — مدیر واژه‌ها را خودش وارد می‌کند (v30) */
function ProfanityWordsCard({ words, onWords, logIt }: { words: string[]; onWords: (list: string[]) => void; logIt: (text: string, list: string[]) => void }) {
  const [w, setW] = useState("");
  const [bulk, setBulk] = useState("");
  const add = () => {
    const v = w.trim();
    if (!v) return;
    if (words.some((x) => x.toLowerCase() === v.toLowerCase())) { setW(""); return; }
    const next = [...words, v].slice(0, 120);
    onWords(next);
    logIt(`واژهٔ رکیک «${v}» به فیلتر چت اضافه شد`, next);
    sfx.click();
    setW("");
  };
  return (
    <div>
      <div className="flex items-center gap-2">
        <input
          className="h-11 w-full min-w-0 flex-1 rounded-xl border border-white/10 bg-white/[0.05] px-3 text-[13px] outline-none transition focus:border-rose-400/60"
          placeholder="واژهٔ رکیک را بنویس و Enter بزن…"
          value={w}
          onChange={(e) => setW(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }}
        />
        <ABtn onClick={add} disabled={!w.trim()}>افزودن</ABtn>
      </div>
      {words.length === 0 ? (
        <div className="mt-2.5 rounded-xl bg-white/[0.04] px-3 py-3 text-center text-[12px] text-white/45">فهرست دستی خالی است — فقط واژه‌های پیش‌فرض سامانه فعال‌اند.</div>
      ) : (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {words.map((x) => (
            <span key={x} className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/12 px-2.5 py-1 text-[12px] font-semibold text-rose-100 ring-1 ring-rose-400/35">
              {x}
              <button
                type="button"
                aria-label={`حذف ${x}`}
                className="text-rose-300/80 transition hover:text-white"
                onClick={() => {
                  const next = words.filter((y) => y !== x);
                  onWords(next);
                  logIt(`واژهٔ رکیک «${x}» از فیلتر چت حذف شد`, next);
                  sfx.click();
                }}
              >
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="mt-3">
        <AForm label="افزودن گروهی (هر خط یک واژه)">
          <textarea
            className="min-h-[72px] w-full rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2 text-[12.5px] leading-relaxed outline-none transition focus:border-rose-400/60"
            placeholder={"واژهٔ اول\nواژهٔ دوم\n…"}
            value={bulk}
            onChange={(e) => setBulk(e.target.value)}
          />
        </AForm>
        <div className="mt-2 flex gap-2">
          <ABtn
            onClick={() => {
              const adds = bulk.split(/\r?\n|[,،]/).map((s) => s.trim()).filter(Boolean);
              if (!adds.length) return;
              const merged = [...new Set([...words, ...adds])].slice(0, 120);
              onWords(merged);
              logIt(`${adds.length} واژهٔ رکیک گروهی به فیلتر چت اضافه شد`, merged);
              sfx.click();
              setBulk("");
            }}
            disabled={!bulk.trim()}
          >
            افزودن گروهی
          </ABtn>
          {words.length > 0 && (
            <ABtn kind="danger" onClick={() => { onWords([]); logIt("فهرست دستی الفاظ رکیک پاک شد", []); sfx.click(); }}>
              پاک‌سازی فهرست دستی
            </ABtn>
          )}
        </div>
      </div>
    </div>
  );
}

const STATUS_PILL: Record<AdminPlayer["status"], { label: string; cls: string }> = {
  active: { label: "فعال", cls: "bg-emerald-500/15 text-emerald-200 ring-1 ring-emerald-400/40" },
  muted: { label: "میوت", cls: "bg-amber-400/15 text-amber-200 ring-1 ring-amber-300/40" },
  banned: { label: "مسدود", cls: "bg-rose-500/15 text-rose-200 ring-1 ring-rose-400/40" },
};

const TX_STATUS: Record<AdminTx["status"], { label: string; cls: string }> = {
  pending: { label: "در انتظار", cls: "bg-amber-400/15 text-amber-200 ring-1 ring-amber-300/40" },
  approved: { label: "تأیید", cls: "bg-emerald-500/15 text-emerald-200 ring-1 ring-emerald-400/40" },
  rejected: { label: "رد", cls: "bg-rose-500/15 text-rose-200 ring-1 ring-rose-400/40" },
};

/* ————————————————— the panel ————————————————— */

type AdminTab = "dash" | "access" | "players" | "tournament" | "wallet" | "store" | "health" | "bugs" | "notifs" | "chat" | "security" | "control" | "settings" | "logs" | "modlog" | "studio";

const TAB_GROUPS: Array<{ label: string; tabs: Array<{ id: AdminTab; label: string; icon: LucideIcon; perm: Perm }> }> = [
  {
    label: "مرور و کنترل",
    tabs: [
      { id: "dash", label: "داشبورد", icon: LayoutDashboard, perm: "dash" },
      { id: "players", label: "بازیکنان", icon: Users, perm: "players" },
      { id: "logs", label: "لاگ‌ها", icon: ScrollText, perm: "logs" },
      { id: "security", label: "امنیت", icon: ShieldAlert, perm: "settings" },
      /* v71: تب تازهٔ ناظران — فعالیت کادر، پاسخ‌گویی شفاف */
      { id: "modlog", label: "ناظران", icon: Eye, perm: "dash" },
    ],
  },
  {
    label: "دسترسی‌ها",
    tabs: [{ id: "access", label: "اعطای ادمینی", icon: ShieldPlus, perm: "grant" }],
  },
  {
    label: "رویدادها",
    tabs: [{ id: "tournament", label: "تورنومنت", icon: Trophy, perm: "tournament" }],
  },
  {
    label: "مالی",
    tabs: [
      { id: "wallet", label: "کیف پول", icon: Wallet, perm: "wallet" },
      { id: "store", label: "قیمت فروشگاه", icon: ShoppingBag, perm: "store" },
    ],
  },
  {
    label: "پشتیبانی",
    tabs: [
      { id: "bugs", label: "گزارش باگ", icon: Bug, perm: "bugs" },
      { id: "notifs", label: "نوتیفیکیشن", icon: Bell, perm: "notifs" },
      { id: "chat", label: "چت و مدیریت چت", icon: MessageSquare, perm: "chat" },
    ],
  },
  {
    label: "سامانه",
    tabs: [
      { id: "control", label: "کنترل کلاب", icon: SlidersHorizontal, perm: "settings" },
      { id: "health", label: "سلامت و تخفیف", icon: HeartPulse, perm: "settings" },
      { id: "settings", label: "تنظیمات", icon: Settings, perm: "settings" },
      /* v81: استودیو به‌روزرسانی — ۱۰۰ مورد جدید نسخهٔ ۸۱ */
      { id: "studio", label: "استودیو v81", icon: Rocket, perm: "settings" },
    ],
  },
];

export function AdminPanel({
  open,
  onClose,
  admin,
  onChange,
  onChargeLocal,
  onBroadcastNotif,
  onOpenTreasureTest,
  tour,
  onChangeTour,
  onAwardLocal,
  onGrantLocal,
  onGrantXpLocal,
  playerName,
  fame,
  myName,
  myRole,
  bans,
  setBans,
}: {
  open: boolean;
  onClose: () => void;
  admin: AdminState;
  onChange: (next: AdminState) => void;
  /** credits (or debits with a negative amount) the local (this-browser) player when the admin charges them by name */
  onChargeLocal?: (playerName: string, amount: number) => void;
  /** v38: هر پیام ادمین به‌صورت نوتیف واقعی برای بازیکن ارسال می‌شود */
  onBroadcastNotif?: (title: string, body: string) => void;
  /** opens the daily Treasure Path with every chest unlocked & free (admin QA mode) */
  onOpenTreasureTest?: () => void;
  /** the current tournament (or null) — full management lives here */
  tour: Tournament | null;
  onChangeTour: (t: Tournament | null) => void;
  /** awards the tournament chest to the local player (gold + items + v35 health) */
  onAwardLocal?: (playerName: string, gold: number, itemIds: string[], health: number) => void;
  /** v35: grants health energy to the local player of this device (target may be any name) */
  onGrantLocal?: (target: string, amount: number) => void;
  /** v40: اهدای XP از مدیریت — XP واقعی بازیکن همین دستگاه بالا می‌رود و لول/نشان ارتقا می‌گیرد */
  onGrantXpLocal?: (playerName: string, amount: number) => void;
  /** v35: نام بازیکن این دستگاه — هدف پیش‌فرض اهدای سلامت */
  playerName?: string;
  /** تالار افتخارات — champions of past tournaments */
  fame: FameEntry[];
  /** نام حساب مدیریتی واردشده (مالک یا حساب اعطایی) — در هیرو نمایش داده می‌شود */
  myName: string;
  /** سطح دسترسی مدیر واردشده — تب‌ها و کنش‌های پنل با همین گیت می‌شوند */
  myRole: AdminRole | null;
  /** v33: بن‌های کلاب — مدیریت مسدودسازی از تب «کنترل کلاب» */
  bans: BanEntry[];
  setBans: (list: BanEntry[] | ((prev: BanEntry[]) => BanEntry[])) => void;
}) {
  const [unlocked, setUnlocked] = useState(false);
  const [pin, setPin] = useState("");
  const [pinError, setPinError] = useState(false);
  /* ————— v52: قلعهٔ امنیت — گیت ضد پتک PIN + قفل خودکار نشست + عیب‌یاب زنده ————— */
  const shield = pinShieldState();
  const [, setGateTick] = useState(0);
  const [, setDiagTick] = useState(0);
  const lastActRef = useRef(Date.now());
  useEffect(() => {
    if (!shield.locked) return;
    const id = window.setInterval(() => setGateTick((v) => v + 1), 1000);
    return () => window.clearInterval(id);
  }, [shield.locked]);
  /* v52: قفل خودکار پنل مدیریت پس از بی‌کاری (از تب تنظیمات، صفر = خاموش) */
  const idleMin = Math.max(0, admin.settings.idleLockMin);
  useEffect(() => {
    if (!unlocked || idleMin <= 0) return;
    lastActRef.current = Date.now();
    const bump = () => { lastActRef.current = Date.now(); };
    const evs: (keyof WindowEventMap)[] = ["pointerdown", "keydown", "wheel"];
    evs.forEach((e) => window.addEventListener(e, bump, { passive: true }));
    const id = window.setInterval(() => {
      if (Date.now() - lastActRef.current > idleMin * 60_000) {
        setUnlocked(false);
        pushSec("session", "warn", `نشست مدیریت پس از ${idleMin} دقیقه بی‌کاری به‌صورت خودکار قفل شد`);
      }
    }, 5000);
    return () => {
      window.clearInterval(id);
      evs.forEach((e) => window.removeEventListener(e, bump));
    };
  }, [unlocked, idleMin]);
  /* v52: نصب عیب‌یاب خطاهای زمان اجرا (هم‌زمان با باز شدن پنل) */
  useEffect(() => {
    bindDiagnostics();
  }, []);
  const [tab, setTab] = useState<AdminTab>("dash");
  const [logFilter, setLogFilter] = useState<string>("all");
  const [notifKind, setNotifKind] = useState<"system" | "store">("system");
  const [notifTitle, setNotifTitle] = useState("");
  /* v102: ابزارهای ریست اعلان‌ها — نتیجهٔ کنش روی سرور */
  const [notifResetMsg, setNotifResetMsg] = useState("");
  const [notifResetBusy, setNotifResetBusy] = useState<"reset" | "repush" | null>(null);
  const [notifBody, setNotifBody] = useState("");
  const [notifMsg, setNotifMsg] = useState("");
  const [playerSearch, setPlayerSearch] = useState("");
  const [settingsMsg, setSettingsMsg] = useState("");
  /* ————— v51: مدیریت میزها — بازخورد درون‌کارتی کارت «مدیریت میزها» ————— */
  const [tablesMsg, setTablesMsg] = useState("");
  const [chargePlayer, setChargePlayer] = useState<string>(admin.players[0]?.name ?? "");
  const [chargeAmount, setChargeAmount] = useState("10");
  const [chargeNote, setChargeNote] = useState("");
  const [chargeMsg, setChargeMsg] = useState("");
  /* ————— v38: شارژ/کسر دستی با تاییدیهٔ دو مرحله‌ای — مدیر اشتباه نمی‌کند ————— */
  const [chargeMode, setChargeMode] = useState<"add" | "deduct">("add");
  const [chargeConfirm, setChargeConfirm] = useState<{ player: string; amount: number; mode: "add" | "deduct"; note: string; balance: number } | null>(null);
  /* ————— v40: اهدای XP از مدیریت — ارتقای لول و نشان بازیکن با تاییدیهٔ دو مرحله‌ای ————— */
  const [xpPlayer, setXpPlayer] = useState<string>(admin.players[0]?.name ?? "");
  const [xpAmount, setXpAmount] = useState("100");
  const [xpNote, setXpNote] = useState("");
  const [xpMsg, setXpMsg] = useState("");
  const [xpConfirm, setXpConfirm] = useState<{ player: string; amount: number; xp: number; note: string } | null>(null);
  /* v41: اهدای سریع XP از ردیف بازیکن — state باید پیش از return زودهنگام (!open) باشد */
  const [xpRow, setXpRow] = useState<{ id: string; name: string; amount: number; msg: string } | null>(null);
  /* ————— v65: تنظیم دستی اعتبار از ردیف بازیکن ————— */
  const [creditRow, setCreditRow] = useState<string | null>(null);
  const [creditMsg, setCreditMsg] = useState<string>("");
  /* v65: تیک بازخوانی فهرست چت‌روم‌ها بعد از تغییر دروازهٔ سطح */
  const [roomsTick, setRoomsTick] = useState(0);
  /* ————— v71: حالت آرامش چت، سخن روز کادر، هدیهٔ لحظه‌ای ————— */
  const [slowSecs, setSlowSecs] = useState(() => getSlowMode());
  const [dailyDraft, setDailyDraft] = useState(() => getDailyMsg()?.text ?? "");
  const [dailySaved, setDailySaved] = useState(() => getDailyMsg());
  const [giftAmount, setGiftAmount] = useState(10);
  const [giftMsg, setGiftMsg] = useState("");
  /* ————— v82: سامانهٔ حساب ViP — اعطای/سلب + گیت خرید + قیمت + اقلام فروشگاه ویژه ————— */
  const vipVersionTick = useVipVersion();
  const [vipTarget, setVipTarget] = useState<string>(admin.players[0]?.name ?? "");
  const [vipCustom, setVipCustom] = useState("");
  const [vipMsg, setVipMsg] = useState<{ ok: boolean; text: string } | null>(null);

  /* ————— v44: امنیت — بن IP، میوت زمان‌دار، ضد تقلب/ضد حمله، تیکت رسمی و رپ ————— */
  const secEvents = useSecEvents();
  const ipBans = useIpBans();
  const timedMutes = useTimedMutes();
  const ticketsAll = useTickets();
  const [ipInput, setIpInput] = useState("");
  const [ipReason, setIpReason] = useState("");
  const [ipDur, setIpDur] = useState("1h");
  const [tmName, setTmName] = useState("");
  const [tmReason, setTmReason] = useState("");
  const [tmDur, setTmDur] = useState("10m");
  const [tkPlayer, setTkPlayer] = useState(admin.players[0]?.name ?? "");
  /* ————— v65: ریپورت واقعی بازیکنان + ثبت دستی ————— */
  const preports = usePlayerReports();
  const [manualRepTarget, setManualRepTarget] = useState("");
  const [manualRepReason, setManualRepReason] = useState<PlayerReportReason>("swear");
  const [tkKind, setTkKind] = useState<TicketKind>("notice");
  const [tkText, setTkText] = useState("");
  const [tkReply, setTkReply] = useState<Record<string, string>>({});
  /* v45: بازخورد درون‌کارتی — خطاهای تیکت رسمی باید همین‌جا دیده شوند، نه فقط در تب تنظیمات */
  const [tkMsg, setTkMsg] = useState<{ ok: boolean; text: string } | null>(null);
  /* v46: پیش‌نمایش صفحهٔ رسمی — مدیریت می‌بیند بازیکن دقیقاً چه چیزی می‌بیند */
  const [tkPreviewId, setTkPreviewId] = useState<string | null>(null);
  /* ————— v48: ارتباط با پشتیبان — درخواست‌های بازیکنان + پاسخ با عنوان‌های رسمی ————— */
  const supThreadsAll = useSupportThreads();
  const [supIdentity, setSupIdentity] = useState<SupportIdentity>(() => supportDefaultIdentity(myRole));
  const [supReply, setSupReply] = useState<Record<string, string>>({});
  const [supMsg, setSupMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [supNameMsg, setSupNameMsg] = useState("");
  const [rapPlayer, setRapPlayer] = useState(admin.players[0]?.name ?? "");
  /* ————— v59: افتخارات — اهدای رنک/ناظر/قاب/نشان — پیش‌فرض: خودش به خودش ————— */
  const honSelfName = myName || admin.settings.adminName || playerName || "مدیر کل";
  const [honTarget, setHonTarget] = useState<string>("self");
  const [honObserver, setHonObserver] = useState<string>("");
  const [honFrame, setHonFrame] = useState<string>("");
  const [honBadge, setHonBadge] = useState<string>("");
  const [honGame, setHonGame] = useState<string>("hokm");
  const [honTier, setHonTier] = useState<string>("");
  const [honMsg, setHonMsg] = useState<string | null>(null);
  /* ————— v77: اهدای قاب آواتار + اورلی صندوقچهٔ هدیه ————— */
  const [honAvaFrame, setHonAvaFrame] = useState<string>("");
  const [chestFx, setChestFx] = useState<ChestGiftSpec | null>(null);
  const honorsUi = useHonors();
  const [rapAmount, setRapAmount] = useState("100");
  const [rapNote, setRapNote] = useState("");
  const [rapMsg, setRapMsg] = useState("");
  const myRap = useRap(playerName ?? "");

  /* ————— v29: اعطای ادمینی ————— */
  const [grantPlayer, setGrantPlayer] = useState("");
  const [grantRole, setGrantRole] = useState<AdminRole>("moderator");
  const [grantPass, setGrantPass] = useState("");
  const [grantMsg, setGrantMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [editPassId, setEditPassId] = useState("");
  const [editPassVal, setEditPassVal] = useState("");

  /* ————— tournament management state ————— */
  const [tTitle, setTTitle] = useState("");
  const [tGame, setTGame] = useState<TourGame>("hokm");
  /* v82: ظرفیت پیش‌فرض لابی از استودیو */
  const [tCapacity, setTCapacity] = useState<number>(() => {
    const v = Number(tuneStr("trnCapacity", "16"));
    return [8, 12, 16, 32].includes(v) ? v : 8;
  });
  const [tWhen, setTWhen] = useState(() => {
    const d = new Date(Date.now() + 3600000);
    d.setSeconds(0, 0);
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  });
  const [tMsg, setTMsg] = useState("");
  const [chestInput, setChestInput] = useState("5");
  const [chestItem, setChestItem] = useState("");
  const [chestHealthInput, setChestHealthInput] = useState("10");
  const [awardTo, setAwardTo] = useState("");
  const [modKey, setModKey] = useState(0);
  const [priceMsg, setPriceMsg] = useState("");
  /* ————— v33: مسدودسازی بازیکن ————— */
  const [banName, setBanName] = useState("");
  const [banReason, setBanReason] = useState("");
  const [banDur, setBanDur] = useState<string>("24h");
  const [banMsg, setBanMsg] = useState<{ ok: boolean; text: string } | null>(null);
  /* ————— v35: سلامت و تخفیف ————— */
  const [grantTarget, setGrantTarget] = useState("");
  const [grantHealthInput, setGrantHealthInput] = useState("10");
  const [healthMsg, setHealthMsg] = useState<{ ok: boolean; text: string } | null>(null);
  /* per-second tick: hero clock + لابی countdown both derive from it */
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!open || !unlocked) return;
    setNow(Date.now());
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [open, unlocked]);
  /* v33: باز شدن تب «کنترل کلاب» → بن‌های منقضی بی‌سروصدا از حافظه پاک می‌شوند */
  useEffect(() => {
    if (!open || !unlocked || tab !== "control") return;
    setBans((prev) => {
      const pruned = pruneBans(prev, Date.now());
      return pruned.length === prev.length ? prev : pruned;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, open, unlocked]);
  const clock = new Date(now).toLocaleTimeString("fa-IR-u-nu-latn", { hour: "2-digit", minute: "2-digit" });

  const stats = adminStats(admin);
  const unread = unreadNotifications(admin);
  const bugs = useMemo(() => loadBugs(), [tab, modKey]);
  const bugCounts = useMemo(
    () => ({
      new: bugs.filter((b) => b.status === "new").length,
      reviewing: bugs.filter((b) => b.status === "reviewing").length,
      fixed: bugs.filter((b) => b.status === "fixed").length,
    }),
    [bugs],
  );
  const modRec = useMemo(() => loadMod(), [tab, modKey]);

  /* the bug inbox refreshes live while the panel is open, so a report a
     player just sent appears here without reopening the panel */
  useEffect(() => {
    if (!open) return;
    const t = window.setInterval(() => setModKey((k) => k + 1), 4000);
    return () => window.clearInterval(t);
  }, [open]);
  /* v45 + v95: همگام‌سازی مقصد تیکت با فهرست بازیکنان در افکت خودترمیم بعد از تعریف panelPlayers انجام می‌شود */
  /* v45: ورودی پاسخِ تیکت‌هایی که بسته شده‌اند از state پاک می‌شود */
  useEffect(() => {
    setTkReply((r) => {
      const ids = new Set(ticketsAll.map((t) => t.id));
      const next: Record<string, string> = {};
      for (const k of Object.keys(r)) if (ids.has(k)) next[k] = r[k];
      return Object.keys(next).length === Object.keys(r).length ? r : next;
    });
  }, [ticketsAll]);
  /* v48: عنوان انتخابی باید با مجوز سطح حساب هم‌خوان باشد — ناظر فقط GM، صندوق‌دار فقط Operator */
  useEffect(() => {
    const allowed = supportAllowedIdentities(myRole);
    if (!allowed.includes(supIdentity)) setSupIdentity(allowed[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myRole]);
  /* v48: ورودی پاسخِ گفت‌وگوهای اتمام‌شده از state پاک می‌شود */
  useEffect(() => {
    setSupReply((r) => {
      const ids = new Set(supThreadsAll.map((t) => t.id));
      const next: Record<string, string> = {};
      for (const k of Object.keys(r)) if (ids.has(k)) next[k] = r[k];
      return Object.keys(next).length === Object.keys(r).length ? r : next;
    });
  }, [supThreadsAll]);

  /* ————— v92: خروج از حالت دمو — اتصال پنل به داده و کنش‌های واقعی سرور —————
     · app.live = سرور در دسترس است و نشست احراز شده
     · در حالت زنده: فهرست کاربران از api.adminUsers، آمار از api.adminOverview،
       نوار پیام از api.ticker و کنش‌ها با api.adminUserAction روی سرور اعمال می‌شود
     · در حالت آفلاین: دقیقاً همان رفتار محلی قبلی + نشان صادقانه «حالت محلی» */
  const appCtx = useApp();
  const showToastCtx = appCtx.showToast;
  const liveMode = appCtx.live === true;
  const adminRef = useRef(admin);
  adminRef.current = admin;

  /* فهرست زندهٔ کاربران سرور (AdminUserRow) — در حالت زنده با باز شدن پنل بارگیری می‌شود (هر تب، نه فقط بازیکنان) */
  const [liveUsers, setLiveUsers] = useState<AdminUserRow[]>([]);
  const [liveLoading, setLiveLoading] = useState(false);
  const [liveErr, setLiveErr] = useState<string | null>(null);
  /** v95: true یعنی سرور این حساب را ادمین نشناخت (۴۰۳) — پیام واضح + fallback فهرست محلی */
  const [live403, setLive403] = useState(false);
  const [liveQ, setLiveQ] = useState("");
  const [liveQDeb, setLiveQDeb] = useState("");
  /* جستجوی زندهٔ کاربران با debounce حدود ۳۰۰ms */
  useEffect(() => {
    const id = window.setTimeout(() => setLiveQDeb(liveQ.trim()), 300);
    return () => window.clearTimeout(id);
  }, [liveQ]);

  const liveById = useMemo(() => new Map(liveUsers.map((u): [string, AdminUserRow] => [u.id, u])), [liveUsers]);

  const refreshLiveUsers = useCallback(
    async (q?: string) => {
      if (!liveMode) return;
      setLiveLoading(true);
      try {
        const r = await api.adminUsers(q || undefined);
        setLiveUsers(r.users);
        setLive403(false);
        setLiveErr(null);
      } catch (e) {
        if (e instanceof ApiError && e.status === 403) {
          /* v95: دیباگ «کاربران نشون داده نمیشه» — علت واقعی: حساب جاری روی سرور ادمین نیست */
          setLive403(true);
          setLiveErr("سرور این حساب را ادمین نشناخت (۴۰۳) — فهرست زنده فقط با اکانت تلگرام مالک (ADMIN_ID) باز می‌شود؛ فعلاً فهرست محلی نمایش داده می‌شود");
        } else {
          setLive403(false);
          setLiveErr(
            e instanceof ApiError && e.offline
              ? "سرور در دسترس نیست — فهرست زندهٔ کاربران بارگیری نشد"
              : `بارگیری فهرست کاربران از سرور ناموفق بود${e instanceof Error && e.message ? ` (${e.message})` : ""}`,
          );
        }
      } finally {
        setLiveLoading(false);
      }
    },
    [liveMode],
  );

  /* v95: بارگیری فهرست کاربران سرور — با باز شدن پنل در حالت زنده (هر تب) + جستجوی debounce‌شده */
  useEffect(() => {
    if (!open || !unlocked || !liveMode) return;
    void refreshLiveUsers(liveQDeb);
  }, [open, unlocked, liveMode, liveQDeb, refreshLiveUsers]);

  /* ————— v95: رسیدهای شارژ کاربران روی سرور — تأیید/رد فقط از همین پنل و فقط ادمین ————— */
  const [liveDeps, setLiveDeps] = useState<ServerDeposit[]>([]);
  const [liveDepsLoading, setLiveDepsLoading] = useState(false);
  const [liveDepsErr, setLiveDepsErr] = useState<string | null>(null);
  const refreshLiveDeps = useCallback(async () => {
    if (!liveMode) return;
    setLiveDepsLoading(true);
    try {
      const r = await api.adminDeposits();
      setLiveDeps(r.deposits);
      setLiveDepsErr(null);
    } catch (e) {
      setLiveDepsErr(
        e instanceof ApiError && e.status === 403
          ? "سرور این حساب را ادمین نشناخت (۴۰۳) — رسیدها فقط با اکانت تلگرام مالک باز می‌شود"
          : e instanceof ApiError && e.offline
            ? "سرور در دسترس نیست — رسیدها بارگیری نشد"
            : `بارگیری رسیدهای شارژ ناموفق بود${e instanceof Error && e.message ? ` (${e.message})` : ""}`,
      );
    } finally {
      setLiveDepsLoading(false);
    }
  }, [liveMode]);

  /* رسیدها هنگام ورود به تب کیف پول بارگیری می‌شوند */
  useEffect(() => {
    if (!open || !unlocked || !liveMode || tab !== "wallet") return;
    void refreshLiveDeps();
  }, [open, unlocked, liveMode, tab, refreshLiveDeps]);

  /* v95: تأیید/رد رسید سرور — گلد فقط روی سرور و فقط با همین کنش ادمین اعمال می‌شود */
  const resolveLiveDep = useCallback(
    async (id: string, approve: boolean) => {
      try {
        const r = await api.adminDepositResolve(id, approve);
        setLiveDeps((prev) => prev.map((d) => (d.id === id ? { ...d, ...r.deposit, userCoins: r.user?.coins } : d)));
        if (r.user) {
          /* ردیف کاربر در فهرست زنده هم همگام می‌شود */
          setLiveUsers((prev) => prev.map((u) => (u.id === r.user!.id ? ({ ...u, coins: r.user!.coins, xp: r.user!.xp }) as AdminUserRow : u)));
        }
        showToastCtx(
          approve
            ? `✓ تأیید شد — ${fmtMG(r.deposit.coins)} بمب گلد به حساب ${r.deposit.userName} روی سرور اضافه شد`
            : `رسید ${r.deposit.userName} رد شد — بمب گلدی اضافه نشد`,
          approve ? undefined : "error",
        );
      } catch (e) {
        showToastCtx(
          e instanceof ApiError && e.status === 409
            ? "این رسید قبلاً تأیید/رد شده است"
            : e instanceof ApiError && e.offline
              ? "سرور در دسترس نیست — کنش اعمال نشد"
              : "اعمال کنش روی سرور ناموفق بود",
          "error",
        );
        void refreshLiveDeps();
      }
    },
    [showToastCtx, refreshLiveDeps],
  );

  /* v95: باز کردن قفل پنل — اگر نشست سرور از دست رفته باشد، با initData تلگرام بی‌صدا ورود دوباره انجام می‌شود
     (دیباگ «کاربران نشون داده نمیشه»: نشست ۴۰۱/خالی دیگر یعنی لیست خالی نمی‌شود) */
  const postUnlockReauth = useCallback(() => {
    if (!liveMode || apiState.token) return;
    const initData = telegramInitData();
    if (!initData) return;
    api.authTelegram(initData)
      .then((res) => {
        setApiToken(res.token);
        void refreshLiveUsers(liveQDeb);
      })
      .catch(() => { /* بی‌صدا — پیام ۴۰۳ خودش راهنماست */ });
  }, [liveMode, refreshLiveUsers, liveQDeb]);

  /* ————— v92: آمار واقعی سرور — بارگیری هنگام ورود + هر ۳۰ ثانیه ————— */
  const [ovr, setOvr] = useState<{ users: number; online: number; telegram: number; vip: number; banned: number; rooms: number; tickerMessages: number; chatMessages: number; coins: number } | null>(null);
  const [ovrErr, setOvrErr] = useState(false);
  useEffect(() => {
    if (!open || !unlocked || !liveMode) return;
    let dead = false;
    const pullOvr = async () => {
      try {
        const r = await api.adminOverview();
        if (dead) return;
        setOvr({
          users: r.users,
          online: r.online,
          telegram: r.telegram,
          vip: r.vip,
          banned: r.banned,
          rooms: r.rooms,
          tickerMessages: r.tickerMessages,
          chatMessages: r.chatMessages,
          coins: r.coins,
        });
        setOvrErr(false);
      } catch {
        if (!dead) setOvrErr(true);
      }
    };
    void pullOvr();
    const id = window.setInterval(() => void pullOvr(), 30000);
    return () => { dead = true; window.clearInterval(id); };
  }, [open, unlocked, liveMode]);

  /* ————— v92: هم‌گام‌سازی تنظیمات کلیددار با سرور — بهترین‌تلاش و بی‌صدا در خطا ————— */
  const apiSetConfig = useCallback(
    (patch: { tickerEnabled?: boolean; shopOpen?: boolean; chatEnabled?: boolean; roomsEnabled?: boolean; vipPriceCoins?: number; coinPerWin?: number; coinPerDraw?: number; offlineGamesOff?: boolean }) => {
      if (!liveMode) return;
      api.adminSetConfig(patch).catch(() => { /* بی‌صدا — بهترین‌تلاش */ });
    },
    [liveMode],
  );

  /* در حالت زنده، مقادیر سرور (نوار/فروشگاه/چت/قیمت ViP) هنگام ورود به پنل منعکس می‌شود */
  const cfgSyncRef = useRef("");
  useEffect(() => {
    if (!liveMode) {
      cfgSyncRef.current = "";
      return;
    }
    if (!open || !unlocked) return;
    if (cfgSyncRef.current === "live") return;
    cfgSyncRef.current = "live";
    api.adminConfig()
      .then((r) => {
        const s = adminRef.current.settings;
        const c = r.config;
        const nextSettings: AdminSettings = {
          ...s,
          tickerEnabled: c.tickerEnabled,
          storeEnabled: c.shopOpen,
          clubChatEnabled: c.chatEnabled,
          vipPrice: Math.max(0, Math.min(9999, Math.round(c.vipPriceCoins || 0))),
          offlineGamesOff: c.offlineGamesOff === true, /* v98 */
        };
        /* فقط وقتی واقعاً تفاوت هست commit می‌شود تا حلقهٔ بی‌پایان نسازد */
        if (nextSettings.tickerEnabled !== s.tickerEnabled || nextSettings.storeEnabled !== s.storeEnabled || nextSettings.clubChatEnabled !== s.clubChatEnabled || nextSettings.vipPrice !== s.vipPrice || nextSettings.offlineGamesOff !== s.offlineGamesOff) {
          onChange({ ...adminRef.current, settings: nextSettings });
        }
      })
      .catch(() => { /* بی‌صدا — مقادیر محلی می‌مانند */ });
  }, [open, unlocked, liveMode, onChange]);

  /* ردیف‌های تب بازیکنان: در حالت زنده از دادهٔ واقعی سرور (AdminUserRow) ساخته می‌شوند — همان UI ردیف
     v96: پایان دادهٔ دمو — در حالت آفلاین هیچ بازیکن ساختگی نمایش داده نمی‌شود؛ فهرست واقعی فقط از دیتابیس سرور می‌آید */
  const panelPlayers: AdminPlayer[] = useMemo(() => {
    if (!liveMode) return [];
    if (liveUsers.length === 0 && (liveErr || live403)) return [];
    return liveUsers.map((u) => ({
      id: u.id,
      name: u.name,
      level: levelOf(u.xp).level,
      xp: u.xp,
      coins: u.coins,
      wins: u.wins,
      losses: u.losses,
      status: (u.banned && u.banned.until > Date.now() ? "banned" : "active") as AdminPlayer["status"],
      lastSeen: u.lastSeen,
      joined: u.createdAt,
      vip: Boolean(u.vip && u.vip.until > Date.now()),
    }));
  }, [liveMode, admin.players, liveUsers, liveErr, live403]);

  /* ————— v95: خودترمیم انتخاب‌های کهنه — وقتی فهرست واقعی سرور می‌رسد، اگر نام انتخاب‌شدهٔ قبلی
     (از لیست محلی/seed) در آن نیست، خودکار به اولین بازیکن واقعی می‌رود تا دراپ‌داون‌های XP/رنک/
     شارژ/ViP/تیکت هرگز روی نامی نامعتبر بمانند — v96: با فهرست خالی، انتخاب‌ها هم پاک می‌شوند ————— */
  useEffect(() => {
    if (panelPlayers.length === 0) {
      setXpPlayer("");
      setChargePlayer("");
      setVipTarget("");
      setTkPlayer("");
      setRapPlayer("");
      return;
    }
    const names = new Set(panelPlayers.map((p) => p.name));
    const first = panelPlayers[0].name;
    setXpPlayer((v) => (names.has(v) ? v : first));
    setChargePlayer((v) => (names.has(v) ? v : first));
    setVipTarget((v) => (names.has(v) ? v : first));
    setTkPlayer((v) => (names.has(v) ? v : first));
    setRapPlayer((v) => (names.has(v) ? v : first));
  }, [panelPlayers]);

  /* ————— v92: کنش مدیریتی واقعی روی کاربر سرور — پاسخ سرور همان ردیف را به‌روز می‌کند —————
     موفق: toast «روی سرور اعمال شد» + ادغام کاربر برگشتی در فهرست زنده
     خطا (شامل ApiError.offline): toast صادقانهٔ خطا — هرگز موفقیت جعلی نمایش داده نمی‌شود */
  const liveUserAction = useCallback(
    async (id: string, body: Record<string, unknown>, okText?: string): Promise<boolean> => {
      try {
        const r = await api.adminUserAction(id, body);
        setLiveUsers((prev) => prev.map((u) => (u.id === id ? ({ ...u, ...(r.user as Partial<AdminUserRow>) }) as AdminUserRow : u)));
        showToastCtx(okText || "روی سرور اعمال شد");
        return true;
      } catch (e) {
        showToastCtx(
          e instanceof ApiError && e.offline
            ? "سرور در دسترس نیست — تغییر اعمال نشد"
            : e instanceof ApiError
              ? `سرور کنش را نپذیرفت${e.status === 403 ? " — فقط مالک وریفای‌شده مجاز است" : ""}${e.message ? `: ${e.message}` : ""}`
              : "اعمال تغییر روی سرور ناموفق بود",
          "error",
        );
        return false;
      }
    },
    [showToastCtx],
  );

  /* v92: در حالت زنده، جستجو سمت سرور انجام شده (نام یا شناسهٔ تلگرام) — فیلتر نامی محلی دوباره اعمال نمی‌شود
     تا کاربرانی که با tgId پیدا شده‌اند حذف نشوند */
  const filteredPlayers = useMemo(
    () => (liveMode ? panelPlayers : panelPlayers.filter((p) => p.name.toLowerCase().includes(playerSearch.trim().toLowerCase()))),
    [liveMode, panelPlayers, playerSearch],
  );

  /* ————— v29: گیت سطح دسترسی — تب‌ها بر اساس مجوزها فیلتر می‌شوند ————— */
  const allow = (p: Perm) => can(myRole, p);
  const role = (myRole ?? "moderator") as AdminRole;
  const roleInfo = ROLES.find((r) => r.id === role) ?? ROLES[1];
  /* ————— v48: ارتباط با پشتیبان — مجوز عنوان‌ها بر اساس سطح حساب + نام‌های نمایشی از تنظیمات ————— */
  const supAllowed = supportAllowedIdentities(myRole);
  const supNames = { owner: admin.settings.gmNameOwner, gm: admin.settings.gmNameGm, operator: admin.settings.gmNameOperator };
  const groups = useMemo(
    () =>
      TAB_GROUPS.map((g) => ({ ...g, tabs: g.tabs.filter((t) => allow(t.perm)) })).filter((g) => g.tabs.length > 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [myRole],
  );

  if (!open) return null;

  /* ————— v46: پیش‌نمایش صفحهٔ رسمی — مشتقات ————— */
  const tkPreview = tkPreviewId ? ticketsAll.find((x) => x.id === tkPreviewId) ?? null : null;
  const PV_META = {
    notice: { label: "اطلاعیهٔ رسمی", icon: MessageSquare, ring: "ring-sky-300/40", bg: "bg-sky-500/15", text: "text-sky-200" },
    warn: { label: "اخطار رسمی", icon: ShieldAlert, ring: "ring-rose-300/40", bg: "bg-rose-500/15", text: "text-rose-200" },
    congrats: { label: "تبریک رسمی", icon: Gift, ring: "ring-amber-300/40", bg: "bg-amber-500/15", text: "text-amber-200" },
  } as Record<string, { label: string; icon: typeof MessageSquare; ring: string; bg: string; text: string }>;
  const pvMeta = tkPreview ? PV_META[tkPreview.kind] ?? PV_META.notice : PV_META.notice;
  const PvIcon = pvMeta.icon;

  const commit = (next: AdminState) => onChange(next);

  const logIt = (s: AdminState, kind: "admin" | "wallet" | "player" | "chat" | "treasure", text: string) => {
    const withLog = adminLog(s, kind, text);
    commit(withLog);
    return withLog;
  };

  const updateSetting = <K extends keyof AdminSettings>(key: K, val: AdminSettings[K]) => {
    const next = { ...admin, settings: { ...admin.settings, [key]: val } };
    commit(next);
  };

  /* ————— v33: مسدودسازی بازیکن — بن کلاب ————— */
  const activeBans = bans.filter((b) => banActive(b, now));
  const addBan = () => {
    const nm = banName.trim();
    if (!nm) {
      setBanMsg({ ok: false, text: "نام بازیکن را بنویسید" });
      return;
    }
    if (bans.some((b) => banActive(b, now) && (b.name || "").trim().toLowerCase() === nm.toLowerCase())) {
      setBanMsg({ ok: false, text: "این بازیکن همین حالا بن فعال دارد" });
      return;
    }
    const dur = BAN_DURATIONS.find((d) => d.id === banDur);
    const entry: BanEntry = {
      id: newBanId(),
      name: nm,
      reason: banReason.trim(),
      ts: Date.now(),
      until: dur && dur.ms > 0 ? Date.now() + dur.ms : 0,
      by: myName || admin.settings.adminName,
    };
    setBans([...pruneBans(bans, Date.now()), entry].slice(-60));
    const next = { ...admin, settings: admin.settings };
    logIt(next, "admin", `بازیکن «${nm}» مسدود شد (${dur?.label ?? "—"}${entry.reason ? ` — ${entry.reason}` : ""})`);
    setBanMsg({ ok: true, text: dur && dur.ms > 0 ? `بن «${nm}» ثبت شد — تا ${banRemaining(entry, Date.now())} دیگر` : `بن دائمی «${nm}» ثبت شد` });
    setBanName("");
    setBanReason("");
    setBanDur("24h");
    sfx.illegal();
  };
  const liftBan = (id: string) => {
    const b = bans.find((x) => x.id === id);
    setBans(bans.filter((x) => x.id !== id));
    logIt(admin, "admin", `بن «${b?.name ?? "?"}» توسط مدیر رفع شد`);
    sfx.click();
  };

  const adjustCoins = (id: string, amount: number) => {
    /* v92: در حالت زنده، شارژ/کسر با کنش واقعی سرور اعمال می‌شود — ردیف از پاسخ سرور به‌روز می‌شود */
    if (liveMode) {
      const u = liveById.get(id);
      void liveUserAction(id, { action: "coins", amount }, `روی سرور اعمال شد — ${amount >= 0 ? "+" : "−"}${fmtMG(Math.abs(amount))} برای ${u?.name ?? "کاربر"}`);
      return;
    }
    const p = admin.players.find((x) => x.id === id);
    const next = { ...admin, players: admin.players.map((x) => (x.id !== id ? x : { ...x, coins: Math.max(0, x.coins + amount) })) };
    logIt(next, "player", `${amount >= 0 ? "افزایش" : "کاهش"} ${fmtMG(Math.abs(amount))} بمب گلد برای ${p?.name}`);
    sfx.coin();
  };

  const setPlayerStatus = (id: string, status: AdminPlayer["status"]) => {
    /* v92: در حالت زنده فقط بن/رفع بن واقعی روی سرور وجود دارد — میوت چت کنش سروری ندارد و پیام صادقانه می‌گیرد */
    if (liveMode) {
      if (status === "banned") {
        void liveUserAction(id, { action: "ban", days: 1, reason: "مسدودی از پنل مدیریت" }, "مسدودی روی سرور اعمال شد");
        return;
      }
      if (status === "muted") {
        showToastCtx("میوت چت روی سرور پشتیبانی نمی‌شود — فقط در حالت محلی کار می‌کند", "error");
        return;
      }
      void liveUserAction(id, { action: "unban" }, "مسدودی روی سرور برداشته شد");
      return;
    }
    const p = admin.players.find((x) => x.id === id);
    const next = { ...admin, players: admin.players.map((x) => (x.id === id ? { ...x, status } : x)) };
    logIt(next, "player", `${p?.name} → وضعیت ${status === "banned" ? "مسدود" : status === "muted" ? "میوت چت" : "فعال"}`);
    sfx.click();
  };

  const resolveTx = (id: string, status: AdminTx["status"]) => {
    const tx = admin.txs.find((t) => t.id === id);
    let next: AdminState = { ...admin, txs: admin.txs.map((t) => (t.id === id ? { ...t, status } : t)) };
    if (status === "approved" && tx) {
      next = {
        ...next,
        players: next.players.map((p) => (p.name === tx.player ? { ...p, coins: p.coins + tx.coins } : p)),
      };
      /* v95: حفرهٔ گلد بسته شد — در ثبت رسید دیگر سکه اعمال نمی‌شود؛ سکه این‌جا و فقط با تأیید ادمین
         به کیف پول محلی اضافه می‌شود (تراکنش دستی از قبل اعمال شده و این مسیر را طی نمی‌کند) */
      if (!tx.manual) onChargeLocal?.(tx.player, tx.coins);
    }
    /* v38: بازیکن از تأیید/رد شارژش نوتیف می‌گیرد */
    if (tx) {
      if (status === "approved") {
        onBroadcastNotif?.(`شارژ تأیید شد — +${fmtMG(tx.coins)} بمب گلد`, `تراکنش ${tx.currency === "MG" ? "دستی" : tx.currency === "CARD" ? "کارت‌به‌کارت" : "ترون"} شما به ${fmtMG(tx.coins)} بمب گلد توسط مدیریت تأیید و به حساب شما اضافه شد.`);
      } else if (status === "rejected") {
        onBroadcastNotif?.("تراکنش شما رد شد", `درخواست شارژ شما (معادل ${fmtMG(tx.coins)} بمب گلد) توسط مدیریت رد شد — مبلغی از حساب شما کم نشده است.`);
      }
    }
    next = adminLog(next, "wallet", `تراکنش ${tx?.hash ?? id} (${tx?.player}) ${status === "approved" ? "تأیید" : "رد"} شد`);
    sfx.click();
    commit(next);
  };

  /* ————— v38: شارژ/کسر دستی حساب — دو مرحله‌ای: اول تاییدیه، بعد ثبت ————— */
  const requestCharge = () => {
    const amount = numInput(chargeAmount);
    /* v95: در حالت زنده از فهرست واقعی سرور حل می‌شود — دیگر نام‌های کهنهٔ محلی */
    const p = (liveMode ? panelPlayers : admin.players).find((x) => x.name === chargePlayer);
    if (!p) {
      setChargeMsg(liveMode && panelPlayers.length === 0 ? "فهرست کاربران هنوز بارگیری نشده — چند لحظه صبر کنید" : "بازیکن را انتخاب کنید");
      return;
    }
    if (amount <= 0) {
      setChargeMsg(chargeMode === "add" ? "مبلغ شارژ دستی باید بیشتر از صفر باشد" : "مبلغ کسر باید بیشتر از صفر باشد");
      return;
    }
    if (chargeMode === "deduct" && amount > p.coins) {
      setChargeMsg(`موجودی ${p.name} فقط ${fmtMG(p.coins)} بمب گلد است — کسر بیشتر از موجودی ممکن نیست`);
      return;
    }
    setChargeMsg("");
    setChargeConfirm({ player: p.name, amount, mode: chargeMode, note: chargeNote.trim(), balance: p.coins });
    sfx.click();
  };

  const runCharge = () => {
    if (!chargeConfirm) return;
    const { player, amount, mode, note } = chargeConfirm;
    /* v95: در حالت زنده، شارژ/کسر با کنش واقعی سرور اعمال می‌شود — نه روی لیست محلی */
    const p = (liveMode ? panelPlayers : admin.players).find((x) => x.name === player);
    if (!p) {
      setChargeConfirm(null);
      return;
    }
    const delta = mode === "add" ? amount : -amount;
    const tx: AdminTx = {
      id: `tx-m-${Date.now()}`,
      player: p.name,
      currency: "MG",
      payAmount: amount,
      coins: delta,
      status: "approved",
      ts: Date.now(),
      hash: "manual",
      note: note || (mode === "add" ? "شارژ دستی توسط مدیر" : "کسر دستی توسط مدیر"),
      manual: true,
    };
    if (liveMode) {
      /* ثبت گواهی محلی + اعمال واقعی روی سرور */
      commit(adminLog({ ...admin, txs: [tx, ...admin.txs] }, "wallet", mode === "add" ? `شارژ دستی ${fmtMG(amount)} بمب گلد برای ${p.name} روی سرور ارسال شد` : `کسر ${fmtMG(amount)} بمب گلد از حساب ${p.name} روی سرور ارسال شد`));
      void liveUserAction(p.id, { action: "coins", amount: delta }, mode === "add" ? `✓ ${fmtMG(amount)} بمب گلد به حساب ${p.name} روی سرور اضافه شد` : `✓ ${fmtMG(amount)} بمب گلد از حساب ${p.name} روی سرور کسر شد`).then((ok) => {
        if (!ok) setChargeMsg("اعمال روی سرور ناموفق بود — دوباره تلاش کنید");
      });
      onBroadcastNotif?.(
        mode === "add" ? `شارژ حساب — +${fmtMG(amount)} بمب گلد` : `کسر از حساب — ${fmtMG(amount)} بمب گلد`,
        mode === "add"
          ? `مدیریت باشگاه ${fmtMG(amount)} بمب گلد به حساب شما شارژ کرد.${note ? ` یادداشت: ${note}` : ""}`
          : `مدیریت باشگاه ${fmtMG(amount)} بمب گلد از حساب شما کسر کرد.${note ? ` یادداشت: ${note}` : ""}`,
      );
      setChargeMsg(`درخواست روی سرور ارسال شد — ${mode === "add" ? "+" : "−"}${fmtMG(amount)} بمب گلد برای ${p.name}`);
      setChargeNote("");
      setChargeAmount("10");
      setChargeConfirm(null);
      sfx.coin();
      return;
    }
    let next: AdminState = { ...admin, txs: [tx, ...admin.txs] };
    next = {
      ...next,
      players: next.players.map((x) => (x.id === p.id ? { ...x, coins: Math.max(0, x.coins + delta) } : x)),
    };
    onChargeLocal?.(p.name, delta);
    /* v38: بازیکن هم نوتیف واقعی می‌گیرد */
    onBroadcastNotif?.(
      mode === "add" ? `شارژ حساب — +${fmtMG(amount)} بمب گلد` : `کسر از حساب — ${fmtMG(amount)} بمب گلد`,
      mode === "add"
        ? `مدیریت باشگاه ${fmtMG(amount)} بمب گلد به حساب شما شارژ کرد.${note ? ` یادداشت: ${note}` : ""}`
        : `مدیریت باشگاه ${fmtMG(amount)} بمب گلد از حساب شما کسر کرد.${note ? ` یادداشت: ${note}` : ""}`,
    );
    next = adminLog(next, "wallet", mode === "add" ? `شارژ دستی ${fmtMG(amount)} بمب گلد برای ${p.name} ثبت شد` : `${fmtMG(amount)} بمب گلد از حساب ${p.name} کسر شد`);
    setChargeMsg(mode === "add" ? `✓ ${fmtMG(amount)} بمب گلد به حساب ${p.name} اضافه شد (${fmtToman(bombToToman(amount))})` : `✓ ${fmtMG(amount)} بمب گلد از حساب ${p.name} کسر شد (${fmtToman(bombToToman(amount))})`);
    setChargeNote("");
    setChargeAmount("10");
    setChargeConfirm(null);
    sfx.coin();
    commit(next);
  };

  /* ————— v40: اهدای XP — دو مرحله‌ای: اول تاییدیهٔ کامل لول/نشان، بعد ثبت ————— */
  const requestXp = () => {
    const amount = Math.round(numInput(xpAmount));
    /* v92: در حالت زنده، انتخاب‌ها از فهرست واقعی سرور (panelPlayers) حل می‌شود */
    const p = (liveMode ? panelPlayers : admin.players).find((x) => x.name === xpPlayer);
    if (!p) {
      setXpMsg("بازیکن را انتخاب کنید");
      return;
    }
    if (amount <= 0) {
      setXpMsg("مقدار XP باید بیشتر از صفر باشد");
      return;
    }
    setXpMsg("");
    setXpConfirm({ player: p.name, amount, xp: p.xp, note: xpNote.trim() });
    sfx.click();
  };

  /* ————— v41: هستهٔ مشترک اهدای XP — کارت اصلی و دکمهٔ سریع +XP هر دو از همین استفاده می‌کنند ————— */
  const applyXpGrant = (playerName: string, amount: number, note: string) => {
    /* v92: در حالت زنده، XP با کنش واقعی سرور اعمال می‌شود — نتیجه با toast صادقانه اعلام می‌گردد */
    if (liveMode) {
      const su = liveUsers.find((x) => x.name === playerName);
      if (!su || amount <= 0) return null;
      void liveUserAction(su.id, { action: "xp", amount }, `روی سرور اعمال شد — ${fmtNum(amount)} XP به ${playerName}${note ? ` (${note})` : ""}`);
      const lvLive = levelOf(su.xp + amount);
      return { level: lvLive.level, upgraded: false, tierFa: badgeTierOf(lvLive.level).fa };
    }
    const p = admin.players.find((x) => x.name === playerName);
    if (!p || amount <= 0) return null;
    const newXp = p.xp + amount;
    const lv = levelOf(newXp);
    const beforeTier = badgeTierOf(levelOf(p.xp).level);
    const afterTier = badgeTierOf(lv.level);
    let next: AdminState = {
      ...admin,
      players: admin.players.map((x) => (x.id === p.id ? { ...x, xp: newXp, level: lv.level } : x)),
    };
    /* v40: اگر هدف بازیکن همین دستگاه باشد، XP واقعی او هم بالا می‌رود و اعلان لول می‌بیند */
    onGrantXpLocal?.(p.name, amount);
    /* v40: بازیکن هم نوتیف واقعی اهدای XP می‌گیرد */
    onBroadcastNotif?.(
      `اهدای XP — +${fmtNum(amount)} XP`,
      `مدیریت باشگاه ${fmtNum(amount)} XP به شما اهداء کرد${note ? ` — یادداشت: ${note}` : ""}. لول شما به ${fmtNum(lv.level)} رسید و نشان «${afterTier.fa}» را می‌گیرید.`,
    );
    next = adminLog(next, "player", `اهدای ${fmtNum(amount)} XP به ${p.name} — لول ${lv.level} («${afterTier.fa}») ثبت شد`);
    sfx.coin();
    commit(next);
    return { level: lv.level, upgraded: afterTier.id !== beforeTier.id, tierFa: afterTier.fa };
  };

  const runXp = () => {
    if (!xpConfirm) return;
    const { player, amount, note } = xpConfirm;
    const r = applyXpGrant(player, amount, note);
    if (!r) {
      setXpConfirm(null);
      return;
    }
    /* v92: در حالت زنده پیام کارت صادقانه است — نتیجهٔ نهایی با toast سرور اعلام می‌شود */
    setXpMsg(liveMode
      ? `درخواست اهدای ${fmtNum(amount)} XP برای ${player} به سرور ارسال شد — نتیجه با اعلان نشان داده می‌شود`
      : r.upgraded
        ? `✓ ${fmtNum(amount)} XP به ${player} اهداء شد — لول ${r.level} و نشان به «${r.tierFa}» ارتقا یافت`
        : `✓ ${fmtNum(amount)} XP به ${player} اهداء شد — لول فعلی: ${r.level}`);
    setXpNote("");
    setXpAmount("100");
    setXpConfirm(null);
  };

  /* ————— v59: اجرای اهدای افتخارات — ناظر، قاب، نشان، رنک ————— */
  const runHonorsGrant = () => {
    const target = honTarget === "self" ? honSelfName : honTarget;
    const parts: string[] = [];
    if (honObserver !== "") {
      const lv = Number(honObserver) as ObserverLv;
      setObserver(target, lv);
      parts.push(lv === 0 ? "حذف سمت ناظری" : lv === 2 ? "ناظر سطح ۲ (نشان ناظری کنار نام)" : "ناظر سطح ۱ (ستاره کنار نام)");
    }
    if (honFrame !== "") {
      grantFrame(target, honFrame, true);
      const f = FRAMES.find((x) => x.id === honFrame);
      parts.push(`قاب اسم «${f?.fa ?? honFrame}»`);
    }
    /* v77: قاب آواتار — فقط با اهدای مدیریت؛ موج/قهرمانی دیگر رایگان نیستند */
    if (honAvaFrame !== "") {
      grantAvatarFrame(target, honAvaFrame as AvatarFrameId, true);
      parts.push(`قاب آواتار «${AVATAR_FRAMES[honAvaFrame as AvatarFrameId].fa}»`);
    }
    if (honBadge !== "") {
      grantBadge(target, honBadge, true);
      const b = BADGES.find((x) => x.id === honBadge);
      parts.push(`نشان «${b?.fa ?? honBadge}» — ${b?.faDesc ?? ""}`);
    }
    if (honTier !== "") {
      const tier = RANK_TIERS.find((x) => x.id === honTier);
      const r = setGameRankPts(target, honGame, tier?.min ?? 0);
      parts.push(`رنک ${GAME_RANK_LABEL[honGame] ?? honGame} → «${tier?.fa}» (${fmtNum(r.pts)} امتیاز)`);
    }
    if (parts.length === 0) {
      setHonMsg("هیچ تغییردی انتخاب نشده — یکی از فهرست‌ها را عوض کنید.");
      return;
    }
    setHonMsg(`✓ اهدا شد برای «${target}»: ${parts.join(" · ")}`);
    onChange(adminLog(admin, "admin", `اهدای افتخارات به «${target}»: ${parts.join(" · ")}`));
    onBroadcastNotif?.(
      "افتخارات کلاب",
      `${parts.join(" · ")} به «${target}» اهدا شد — کنار نامش در چت یا روی عکس پروفایلش دیده می‌شود.`,
    );
    sfx.handWin();
    /* v92: در حالت زنده، قاب اسم/قاب آواتار به‌عنوان آیتم واقعی هم به حساب کاربر روی سرور اهدا می‌شود */
    if (liveMode && (honFrame !== "" || honAvaFrame !== "")) {
      const su = liveUsers.find((x) => x.name === target);
      if (!su) {
        showToastCtx("اهدای قاب روی سرور انجام نشد — کاربر هدف در سرور پیدا نشد", "error");
      } else {
        for (const itemId of [honFrame, honAvaFrame].filter(Boolean)) {
          void liveUserAction(su.id, { action: "grant-item", itemId }, `آیتم «${itemId}» روی سرور به حساب کاربر اهدا شد`);
        }
      }
    }
    /* ————— v77: صندوقچهٔ هدیه — تأیید بصری اهدای قاب برای ادمین ————— */
    const avaMeta = honAvaFrame !== "" ? AVATAR_FRAMES[honAvaFrame as AvatarFrameId] : null;
    const nameMeta = honFrame !== "" ? FRAMES.find((x) => x.id === honFrame) ?? null : null;
    if (avaMeta || nameMeta) {
      const img = avaMeta?.img ?? nameMeta?.img ?? "";
      setChestFx({
        title: "هدیهٔ مدیریت کلاب",
        subtitle: `قاب «${avaMeta?.fa ?? nameMeta?.fa}» برای «${target}» اهدا شد — صندوقچهٔ هدیه همین حالا برایش باز می‌شود`,
        reward: (
          <span className="relative inline-grid h-24 w-24 place-items-center">
            <span className="absolute h-[72%] w-[72%] rounded-full bg-linear-to-br from-violet-400 via-fuchsia-400 to-sky-400" />
            <img src={img} alt="" draggable={false} className="relative h-24 w-24 object-contain drop-shadow-[0_0_18px_rgba(250,204,21,.4)]" />
          </span>
        ),
      });
    }
    setHonAvaFrame("");
  };

  /* ————— v92: اعطای/سلب ViP — در حالت زنده با کنش واقعی سرور ({action:'vip', days, rank} / 'unvip') ————— */
  const grantVipNow = async () => {
    const who = (vipCustom || vipTarget || "").trim();
    if (!who) { setVipMsg({ ok: false, text: "ابتدا بازیکن را انتخاب یا شناسه را بنویسید" }); return; }
    if (liveMode) {
      const su = liveUsers.find((x) => x.name === who);
      if (!su) {
        setVipMsg({ ok: false, text: "کاربر با این نام روی سرور پیدا نشد — با کادر جستجو فهرست زنده را عوض کنید" });
        return;
      }
      setVipMsg({ ok: true, text: "در حال ثبت روی سرور…" });
      const ok = await liveUserAction(su.id, { action: "vip", days: 30, rank: "ViP" }, `اکانت ViP «${who}» روی سرور فعال شد (۳۰ روزه)`);
      if (ok) logIt(admin, "admin", `«${who}» روی سرور عضو ViP شد (۳۰ روزه)`);
      setVipMsg(ok ? { ok: true, text: `✓ اکانت ViP «${who}» روی سرور فعال شد` } : { ok: false, text: "اعطای ViP روی سرور ناموفق بود" });
      return;
    }
    grantVip(who, myName || admin.settings.adminName, "admin");
    logIt(admin, "admin", `«${who}» با اعطای مستقیم مدیریت عضو ViP شد`);
    setVipMsg({ ok: true, text: `✓ اکانت ViP «${who}» فعال شد — رنک ViP و فروشگاه ویژه همان لحظه باز است` });
    sfx.handWin();
  };

  const revokeVipNow = async () => {
    const who = (vipCustom || vipTarget || "").trim();
    if (!who) { setVipMsg({ ok: false, text: "ابتدا بازیکن را انتخاب یا شناسه را بنویسید" }); return; }
    if (liveMode) {
      const su = liveUsers.find((x) => x.name === who);
      if (!su) {
        setVipMsg({ ok: false, text: "کاربر با این نام روی سرور پیدا نشد" });
        return;
      }
      const ok = await liveUserAction(su.id, { action: "unvip" }, `عضویت ViP «${who}» روی سرور سلب شد`);
      if (ok) logIt(admin, "admin", `عضویت ViP «${who}» روی سرور سلب شد`);
      setVipMsg(ok ? { ok: true, text: `✓ عضویت ViP «${who}» روی سرور سلب شد` } : { ok: false, text: "سلب ViP روی سرور ناموفق بود" });
      return;
    }
    const done = revokeVip(who);
    if (done) logIt(admin, "admin", `عضویت ViP «${who}» با دستور مدیریت سلب شد`);
    setVipMsg(done ? { ok: true, text: `✓ عضویت ViP «${who}» سلب شد` } : { ok: false, text: `«${who}» از قبل عضو ViP نبود` });
    sfx.click();
  };

  /* ————— v41: اهدای سریع XP از ردیف بازیکن — همان لحظه با پنل درون‌ردیفی ثبت می‌شود ————— */
  const quickXp = (name: string, amount: number) => {
    /* v92: در حالت زنده، پیام درون‌ردیفی فقط پس از پاسخ سرور قطعی می‌شود */
    if (liveMode) {
      const su = liveUsers.find((x) => x.name === name);
      if (!su) {
        showToastCtx("کاربر روی سرور پیدا نشد", "error");
        return;
      }
      setXpRow({ id: `${Date.now()}`, name, amount, msg: "در حال اعمال روی سرور…" });
      void liveUserAction(su.id, { action: "xp", amount }, `روی سرور اعمال شد — ${fmtNum(amount)} XP به ${name}`).then((ok) => {
        setXpRow((cur) => (cur && cur.name === name ? { ...cur, msg: ok ? `✓ روی سرور اعمال شد — +${fmtNum(amount)} XP` : "اعمال روی سرور ناموفق بود" } : cur));
      });
      /* کارت اهدای XP بالای تب هم همگام می‌ماند */
      setXpPlayer(name);
      setXpAmount(String(amount));
      setXpMsg("");
      setXpConfirm(null);
      return;
    }
    const r = applyXpGrant(name, amount, "اهدای سریع از ردیف بازیکن");
    if (!r) return;
    setXpRow({ id: `${Date.now()}`, name, amount, msg: r.upgraded
      ? `✓ ${fmtNum(amount)} XP اهداء شد — لول ${r.level} و نشان «${r.tierFa}»`
      : `✓ ${fmtNum(amount)} XP اهداء شد — لول فعلی: ${r.level}` });
    /* کارت اهدای XP بالای تب هم همگام می‌ماند */
    setXpPlayer(name);
    setXpAmount(String(amount));
    setXpMsg("");
    setXpConfirm(null);
  };

  /* ————— v44: امنیت — کنش‌های بن IP، میوت زمان‌دار، تیکت رسمی و رپ ————— */
  const addIpBanNow = () => {
    const ip = ipInput.trim();
    if (!/^[0-9a-fA-F.:]{3,39}$/.test(ip)) {
      setSettingsMsg("آدرس IP معتبر نیست");
      return;
    }
    const dur = IP_DURATIONS.find((d) => d.id === ipDur);
    addIpBan(ip, ipReason.trim(), dur?.mins ?? 60, myName || admin.settings.adminName);
    logIt(admin, "admin", `بن IP «${ip}» ثبت شد (${dur?.label ?? "—"})`);
    setSettingsMsg(`✓ IP «${ip}» مسدود شد — ${dur?.label ?? ""}`);
    setIpInput("");
    setIpReason("");
    setIpDur("1h");
    sfx.illegal();
  };

  const removeIpBanNow = (id: string) => {
    removeIpBan(id);
    logIt(admin, "admin", "یک بن IP توسط مدیر رفع شد");
    sfx.click();
  };

  const addTimedMuteNow = () => {
    const nm = tmName.trim();
    if (!nm) {
      setSettingsMsg("نام بازیکن میوت را بنویسید");
      return;
    }
    const dur = MUTE_DURATIONS.find((d) => d.id === tmDur);
    addTimedMute(nm, dur?.mins ?? 10, tmReason.trim(), myName || admin.settings.adminName);
    logIt(admin, "chat", `میوت زمان‌دار «${nm}» ثبت شد (${dur?.label ?? "—"})`);
    setSettingsMsg(`✓ چت «${nm}» به مدت ${dur?.label ?? ""} محدود شد`);
    setTmName("");
    setTmReason("");
    setTmDur("10m");
    sfx.illegal();
  };

  const removeTimedMuteNow = (id: string) => {
    removeTimedMute(id);
    logIt(admin, "chat", "میوت زمان‌دار بازیکن زودتر از موعد آزاد شد");
    sfx.click();
  };

  /* v45: همهٔ پیام‌های تیکت رسمی داخل خود کارت دیده می‌شوند (tkMsg) + در تب تنظیمات هم ثبت می‌شوند */
  const tkFeedback = (ok: boolean, text: string) => {
    setTkMsg({ ok, text });
    setSettingsMsg(text);
  };

  const openTicketNow = () => {
    const txt = tkText.trim();
    if (panelPlayers.length === 0) {
      tkFeedback(false, "فهرست بازیکنان خالی است — بازیکنی برای باز کردن تیکت رسمی وجود ندارد");
      return;
    }
    if (!tkPlayer) {
      tkFeedback(false, "بازیکن مقصد را انتخاب کنید");
      return;
    }
    if (!txt) {
      tkFeedback(false, "متن پیام رسمی را بنویسید — دکمهٔ ارسال با متن خالی کار نمی‌کند");
      return;
    }
    const tk = openOfficialTicket({ player: tkPlayer, kind: tkKind, from: myName || admin.settings.adminName, role: ROLE_LABEL[role], firstMessage: txt });
    if (!tk) {
      tkFeedback(false, "باز کردن تیکت رسمی ناموفق بود — دوباره تلاش کنید");
      return;
    }
    if (tkKind === "warn") pushSec("system", "warn", `اخطار رسمی از ${myName || admin.settings.adminName} برای «${tkPlayer}» ثبت شد`, tkPlayer);
    onBroadcastNotif?.(
      `${TICKET_KINDS[tkKind]?.label ?? "پیام رسمی"} از مدیریت کلاب`,
      `${myName || admin.settings.adminName} یک صفحهٔ گفت‌وگوی رسمی برای شما باز کرد — برای مشاهده روی نشان سپر بالای صفحه بزنید.`,
    );
    logIt(admin, "chat", `${TICKET_KINDS[tkKind]?.label ?? "پیام رسمی"} رسمی برای «${tkPlayer}» باز شد`);
    setTkText("");
    tkFeedback(true, `✓ تیکت رسمی برای «${tkPlayer}» باز شد — نوتیف برایش رفت و صفحهٔ رسمی بالای بازی او باز می‌شود`);
    sfx.handWin();
  };

  const replyTicketNow = (id: string) => {
    const tk = ticketsAll.find((x) => x.id === id);
    const txt = (tkReply[id] ?? "").trim();
    if (!tk) {
      tkFeedback(false, "این گفت‌وگو دیگر باز نیست — فهرست را به‌روز کنید");
      return;
    }
    if (!txt) {
      tkFeedback(false, `متن پیام برای «${tk.player}» را بنویسید و دوباره ارسال را بزنید`);
      return;
    }
    const ok = replyOfficialTicket(id, myName || admin.settings.adminName, ROLE_LABEL[role], txt);
    if (!ok) {
      tkFeedback(false, "ارسال پیام رسمی ناموفق بود — دوباره تلاش کنید");
      return;
    }
    setTkReply((r) => ({ ...r, [id]: "" }));
    tkFeedback(true, `✓ پیام رسمی برای «${tk.player}» ارسال شد — صفحهٔ رسمی او همان لحظه به‌روز می‌شود`);
    sfx.click();
  };

  const finishTicketNow = (id: string) => {
    const tk = ticketsAll.find((x) => x.id === id);
    closeOfficialTicket(id);
    logIt(admin, "chat", `گفت‌وگوی رسمی با «${tk?.player ?? "؟"}» اتمام شد — صفحه از بازیکن کلاً حذف شد`);
    tkFeedback(true, "✓ گفت‌وگوی رسمی اتمام شد — صفحه برای بازیکن کامل ناپدید شد");
    sfx.illegal();
  };

  /* ————— v48: ارتباط با پشتیبان — پاسخ به درخواست‌های رسیده با عنوان‌های Owner/GM/Operator ————— */
  const supFeedback = (ok: boolean, text: string) => {
    setSupMsg({ ok, text });
  };

  const replySupNow = (threadId: string) => {
    const th = supThreadsAll.find((x) => x.id === threadId);
    const txt = (supReply[threadId] ?? "").trim();
    if (!th) {
      supFeedback(false, "این درخواست دیگر باز نیست — فهرست به‌روز شده");
      return;
    }
    if (!supAllowed.includes(supIdentity)) {
      supFeedback(false, `عنوان «${supportIdentityLabel(supIdentity, supNames)}» برای سطح حساب شما مجاز نیست — عنوان‌های مجاز: ${supAllowed.map((a) => supportIdentityLabel(a, supNames)).join("، ")}`);
      return;
    }
    if (!txt) {
      supFeedback(false, `متن پاسخ برای «${th.player}» را بنویسید و دوباره ارسال را بزنید`);
      return;
    }
    const ok = pushStaffSupport(th.player, supIdentity, myName || admin.settings.adminName, txt) !== null;
    if (!ok) {
      supFeedback(false, "ارسال پاسخ پشتیبانی ناموفق بود — دوباره تلاش کنید");
      return;
    }
    onBroadcastNotif?.(
      `پاسخ پشتیبانی از کادر کلاب — ${supportIdentityLabel(supIdentity, supNames)}`,
      `${myName || admin.settings.adminName} با عنوان «${supportIdentityLabel(supIdentity, supNames)}» به درخواست پشتیبانی شما پاسخ داد — از «پشتیبانی بمبات» بخوانید.`,
    );
    setSupReply((r) => ({ ...r, [threadId]: "" }));
    supFeedback(true, `✓ پاسخ پشتیبانی با عنوان «${supportIdentityLabel(supIdentity, supNames)}» برای «${th.player}» ارسال شد — بمبات او نشان ناخوانده می‌گیرد`);
    sfx.click();
  };

  const finishSupNow = (threadId: string) => {
    const th = supThreadsAll.find((x) => x.id === threadId);
    closeSupportThread(th?.player ?? "");
    logIt(admin, "chat", `گفت‌وگوی پشتیبانی با «${th?.player ?? "؟"}» اتمام و کامل حذف شد`);
    supFeedback(true, "✓ گفت‌وگوی پشتیبانی اتمام شد — رشته برای بازیکن کامل پاک شد");
    sfx.illegal();
  };

  const grantRapNow = () => {
    const amount = Math.round(numInput(rapAmount));
    const p = (liveMode ? panelPlayers : admin.players).find((x) => x.name === rapPlayer);
    if (!p) {
      setRapMsg("بازیکن را انتخاب کنید");
      return;
    }
    if (amount <= 0) {
      setRapMsg("مقدار رپ باید بیشتر از صفر باشد");
      return;
    }
    const res = addRap(p.name, amount, rapNote.trim() || "اهدای مدیریت");
    onBroadcastNotif?.(
      `اهدای امتیاز رپ — +${fmtNum(amount)} رپ 🏅`,
      `مدیریت باشگاه ${fmtNum(amount)} امتیاز رپ به شما اهداء کرد${rapNote.trim() ? ` — یادداشت: ${rapNote.trim()}` : ""}. مجموع رپ شما: ${fmtNum(res.rp)} (${rapTierOf(res.rp)}).`,
    );
    logIt(admin, "player", `اهدای ${fmtNum(amount)} امتیاز رپ به ${p.name} — مجموع: ${fmtNum(res.rp)} رپ`);
    setRapMsg(`✓ ${fmtNum(amount)} رپ به ${p.name} اهداء شد — مجموع رپ او: ${fmtNum(res.rp)} (${rapTierOf(res.rp)})`);
    setRapNote("");
    setRapAmount("100");
    sfx.coin();
  };

  const createTestTour = () => {
    if (tour && (tour.status === "lobby" || tour.status === "live")) {
      setTMsg("یک تورنومنت فعال وجود دارد — اول آن را لغو یا تا پایان دنبال کنید.");
      return;
    }
    const t = addChestGold(newTournament(tGame, "تورنومنت تست بمب", tCapacity, Date.now()), 2);
    commitTour(t, "تورنومنت تست ساخته شد — شروع فوری، بلیط رایگان در صفحهٔ اصلی");
    setTMsg("تورنومنت تست ساخته شد ✓ — لابی باز است، بلیط را بردار و براکت را تست کن");
    sfx.handWin();
  };

  /* ————— v29: اعطای ادمینی ————— */
  const doGrant = () => {
    const name = grantPlayer.trim();
    if (!name) {
      setGrantMsg({ ok: false, text: "اول بازیکن را انتخاب کنید" });
      return;
    }
    if (name === admin.settings.adminName) {
      setGrantMsg({ ok: false, text: "این حساب، مالک کلاب است و سطحش قابل تغییر نیست" });
      return;
    }
    if (grantPass.trim().length < 4) {
      setGrantMsg({ ok: false, text: "گذرواژهٔ حساب مدیریتی باید حداقل ۴ نویسه باشد" });
      return;
    }
    const { state } = grantAdmin(admin, name, grantRole, grantPass.trim(), admin.settings.adminName);
    commit(state);
    setGrantMsg({ ok: true, text: `✓ «${name}» با سطح «${ROLE_LABEL[grantRole]}» مدیر شد — از صفحهٔ ورود با «ورود مدیر کلاب» وارد می‌شود و تیک بنفش می‌گیرد` });
    setGrantPass("");
    sfx.handWin();
  };

  const doRevoke = (acc: AdminAccount) => {
    commit(revokeAdmin(admin, acc.id));
    sfx.illegal();
  };

  const doRoleChange = (acc: AdminAccount, r: AdminRole) => {
    if (r === acc.role) return;
    commit(updateAdminAccount(admin, acc.id, { role: r }));
    sfx.click();
  };

  const doPassSave = (acc: AdminAccount) => {
    const p = editPassVal.trim();
    if (p.length < 4) {
      setGrantMsg({ ok: false, text: "گذرواژهٔ جدید باید حداقل ۴ نویسه باشد" });
      return;
    }
    commit(updateAdminAccount(admin, acc.id, { pass: p }));
    setEditPassId("");
    setEditPassVal("");
    setGrantMsg({ ok: true, text: `✓ گذرواژهٔ ${acc.name} به‌روزرسانی شد` });
    sfx.click();
  };

  /* ————— notifications: system-wide announcements ————— */
  const sendNotif = () => {
    if (!notifTitle.trim()) {
      setNotifMsg("عنوان نوتیفیکیشن را وارد کنید");
      return;
    }
    const notif: AdminNotif = {
      id: `n-${Date.now()}`,
      kind: notifKind,
      title: notifTitle.trim(),
      body: notifBody.trim() || "پیام مدیر باشگاه BombClub",
      ts: Date.now(),
      read: false,
    };
    const next = adminLog(
      { ...admin, notifications: [notif, ...admin.notifications].slice(0, 40) },
      "admin",
      `اطلاعیهٔ ${notifKind === "system" ? "سامانه" : "فروشگاه"} «${notif.title}» برای همهٔ بازیکنان ارسال شد`,
    );
    /* v38: هر پیام ادمین = نوتیف واقعی برای بازیکنان */
    onBroadcastNotif?.(notif.title, notif.body);
    commit(next);
    setNotifTitle("");
    setNotifBody("");
    setNotifMsg("نوتیفیکیشن با موفقیت برای بازیکنان ارسال شد ✓ (هم‌زمان به صندوق نوتیف بازیکنان هم رفت)");
    sfx.handWin();
  };

  const markAllRead = () => {
    commit({ ...admin, notifications: admin.notifications.map((n) => ({ ...n, read: true })) });
    sfx.click();
  };

  /* ————— store price management (تمامی قیمت‌های فروشگاه از پنل مدیر) ————— */
  const setStorePrice = (item: StoreItem, value: number) => {
    const v = Math.max(0, Math.min(999999, Math.round((value || 0) * 100) / 100));
    const next: AdminState = {
      ...admin,
      storePrices: { ...admin.storePrices, [item.id]: v },
    };
    commit(adminLog(next, "admin", `قیمت «${item.name}» به ${fmtMG(v)} بمب گلد (${fmtToman(bombToToman(v))}) تغییر کرد`));
    setPriceMsg(`قیمت «${item.name}» ذخیره شد ✓`);
  };

  const resetStorePrice = (item: StoreItem) => {
    const prices = { ...admin.storePrices };
    delete prices[item.id];
    commit(adminLog({ ...admin, storePrices: prices }, "admin", `قیمت «${item.name}» به پیش‌فرض کاتالوگ (${fmtMG(item.price)} بمب گلد) برگشت`));
    setPriceMsg(`قیمت «${item.name}» به پیش‌فرض برگشت ✓`);
    sfx.click();
  };

  const resetAllStorePrices = () => {
    commit(adminLog({ ...admin, storePrices: {} }, "admin", "همهٔ قیمت‌های فروشگاه به پیش‌فرض کاتالوگ بازنشانی شد"));
    setPriceMsg("همهٔ قیمت‌ها به پیش‌فرض کاتالوگ برگشت ✓");
    sfx.click();
  };

  const setBugStatus = (id: string, status: BugStatus) => {
    const next = patchBug(loadBugs(), id, { status });
    saveBugs(next);
    setModKey((k) => k + 1);
    sfx.click();
    commit(adminLog(admin, "admin", `وضعیت گزارش باگ ${id} → ${BUG_STATUS_FA[status]}`));
  };

  const deleteBug = (id: string) => {
    const next = loadBugs().filter((b) => b.id !== id);
    saveBugs(next);
    setModKey((k) => k + 1);
    sfx.click();
  };

  const resetAdmin = () => {
    commit(adminLog({ ...admin }, "admin", "بازنشانی تنظیمات توسط مدیر"));
    sfx.click();
  };

  /* ————— tournament management (سیستم تورنومنت — فقط مدیر) ————— */

  /** commit tournament + an admin log line in one go */
  const commitTour = (t: Tournament | null, logText?: string) => {
    onChangeTour(t);
    if (logText) commit(adminLog(admin, "admin", logText));
  };

  const createTournament = () => {
    if (tour && (tour.status === "lobby" || tour.status === "live")) {
      setTMsg("در حال حاضر یک تورنومنت فعال وجود دارد — اول آن را پایان یا لغو کنید.");
      return;
    }
    const ts = new Date(tWhen).getTime();
    const t = newTournament(tGame, tTitle, tCapacity, Number.isFinite(ts) && ts > Date.now() - 60000 ? ts : Date.now() + 3600000);
    commitTour(t, `تورنومنت «${t.title}» با بازی ${TOUR_GAMES.find((g) => g.id === t.game)?.label ?? t.game} برای ${t.capacity} نفر ساخته شد — لابی باز است`);
    setTMsg(`تورنومنت «${t.title}» ساخته شد ✓ — لابی باز است و بلیط در صفحهٔ اصلی ظاهر می‌شود`);
    sfx.handWin();
  };

  const startTourNow = () => {
    if (!tour || tour.status !== "lobby") return;
    commitTour(goLive(tour), `تورنومنت «${tour.title}» زودتر از موعد توسط مدیر آغاز شد`);
    sfx.handWin();
  };

  const cancelTournament = () => {
    if (!tour) return;
    commitTour(null, `تورنومنت «${tour.title}» توسط مدیر لغو و صندوقچهٔ آن آزاد شد`);
    sfx.illegal();
  };

  const depositChest = () => {
    if (!tour) return;
    const v = numInput(chestInput);
    if (v <= 0) {
      setTMsg("مبلغ واریز به صندوقچه باید بیشتر از صفر باشد");
      return;
    }
    commitTour(addChestGold(tour, v), `مدیر ${fmtMG(v)} بمب گلد به صندوقچهٔ جایزهٔ تورنومنت واریز کرد`);
    setTMsg(`${fmtMG(v)} بمب گلد به صندوقچهٔ جایزه اضافه شد ✓`);
    sfx.coin();
  };

  /* ————— v35: واریز انرژی سلامت به صندوقچهٔ جایزه ————— */
  const depositChestHealth = () => {
    if (!tour) return;
    const v = numInput(chestHealthInput);
    if (v <= 0) {
      setTMsg("تعداد انرژی باید بیشتر از صفر باشد");
      return;
    }
    commitTour(addChestHealth(tour, v), `مدیر ${Math.round(v)} واحد انرژی سلامت به صندوقچهٔ جایزهٔ تورنومنت واریز کرد`);
    setTMsg(`${Math.round(v)} واحد انرژی سلامت به صندوقچهٔ جایزه اضافه شد ⚡`);
    sfx.coin();
  };

  const addChestItem = () => {
    if (!tour || !chestItem) return;
    const it = STORE_ITEMS.find((x) => x.id === chestItem);
    if (!it) return;
    if (tour.chestItems.includes(it.id)) {
      setTMsg("این قلم قبلاً در صندوقچه هست");
      return;
    }
    commitTour({ ...tour, chestItems: [...tour.chestItems, it.id] }, `قلم «${it.name}» به صندوقچهٔ جایزهٔ تورنومنت اضافه شد`);
    setChestItem("");
    sfx.click();
  };

  const removeChestItem = (id: string) => {
    if (!tour) return;
    const it = STORE_ITEMS.find((x) => x.id === id);
    commitTour({ ...tour, chestItems: tour.chestItems.filter((x) => x !== id) }, `قلم «${it?.name ?? id}» از صندوقچهٔ جایزه حذف شد`);
    sfx.click();
  };

  const awardChestTo = () => {
    if (!tour) return;
    const target = awardTo || tour.winner || tour.participants[0]?.name;
    if (!target) {
      setTMsg("برنده یا بازیکنی برای اهداء انتخاب کنید");
      return;
    }
    const gold = tour.chestGold;
    const items = [...tour.chestItems];
    const health = tour.chestHealth ?? 0;
    commitTour(adminAward(tour, target), `صندوقچهٔ جایزهٔ تورنومنت (${fmtMG(gold)} بمب گلد${items.length ? ` + ${items.length} قلم` : ""}${health > 0 ? ` + ${health} انرژی سلامت` : ""}) به ${target} اهداء شد`);
    onAwardLocal?.(target, gold, items, health);
    setTMsg(`صندوقچهٔ جایزه به ${target} اهداء شد ✓`);
    sfx.handWin();
  };

  /* ————— PIN gate ————— */
  if (!unlocked) {
    return (
      <div className="grid h-full place-items-center px-5">
        <div className="glass-dark w-full max-w-[330px] rounded-[32px] border border-violet-400/25 p-6 shadow-[0_40px_80px_-40px_rgba(76,29,149,1)]">
          <div className="flex items-center justify-between">
            <span className="relative grid h-12 w-12 place-items-center rounded-2xl bg-linear-to-b from-violet-500/30 to-indigo-600/30 text-violet-200 ring-1 ring-violet-400/40">
              <ShieldCheck size={24} />
              <span className="absolute -end-1 -top-1">
                <PurpleTick size={16} />
              </span>
            </span>
            <button type="button" className="glass-lite grid h-9 w-9 place-items-center rounded-full text-white/70 transition active:scale-90" onClick={onClose} aria-label="بستن">
              <X size={16} />
            </button>
          </div>
          <div className="mt-4 text-[11px] font-bold tracking-wide text-violet-200/70">ناحیهٔ مدیریت BombClub</div>
          <h2 className="mt-1 text-[22px] font-extrabold">ورود مدیر سامانه</h2>
          <p className="mt-1.5 text-[12px] leading-relaxed text-white/50">
            لایهٔ دوم امنیت: رمز پنل (PIN) — پیش‌فرض دمو <b dir="ltr" className="font-bold text-amber-300">{admin.settings.pin}</b>
          </p>
          <div className={cn("mt-4 flex items-center justify-center gap-2 rounded-2xl border bg-black/40 py-3", pinError ? "border-rose-400/60" : "border-white/10")} dir="ltr">
            <span className="text-[18px] font-black tracking-[0.35em] text-violet-200">{pin ? "•".repeat(pin.length) : "— — — —"}</span>
          </div>
          {/* v52: قفل ضد پتک — وضعیت تلاش‌ها و شمارش معکوس قفل */}
          {shield.locked ? (
            <div data-testid="pin-lock-banner" className="mt-3 rounded-2xl border border-rose-400/40 bg-rose-500/10 px-3 py-2.5 text-center text-[12px] font-bold text-rose-200">
              {`گیت قفل شد — ${shield.secsLeft} ثانیه دیگر دوباره`}
            </div>
          ) : shield.fails > 0 ? (
            <div className="mt-3 rounded-2xl border border-amber-400/40 bg-amber-500/10 px-3 py-2.5 text-center text-[11.5px] font-bold text-amber-200">
              {`${shield.fails} تلاش ناموفق — تا قفل شدن ${3 - shield.fails} تلاش مانده`}
            </div>
          ) : null}
          <div className="mt-3 grid grid-cols-3 gap-2">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9", "del", "0", "ok"].map((k) => (
              <button
                key={k}
                type="button"
                data-pin={k}
                className={cn(
                  "grid h-12 place-items-center rounded-2xl text-[16px] font-extrabold transition active:scale-90",
                  k === "ok"
                    ? "bg-linear-to-b from-violet-500 to-indigo-600 text-white shadow-[0_10px_22px_-8px_rgba(124,58,237,.9)]"
                    : k === "del"
                      ? "bg-rose-500/15 text-rose-200 ring-1 ring-rose-400/30"
                      : "bg-white/[0.06] text-white/85 ring-1 ring-white/10 hover:bg-white/10",
                )}
                onClick={() => {
                  /* v52: قفل ضد پتک — در حالت قفل همهٔ کلیدها از کار می‌افتند */
                  if (shield.locked) {
                    sfx.illegal();
                    return;
                  }
                  sfx.click();
                  if (k === "del") {
                    setPin(pin.slice(0, -1));
                    setPinError(false);
                    return;
                  }
                  if (k === "ok") {
                    if (pin === admin.settings.pin) {
                      pinSucceed();
                      setUnlocked(true);
                      postUnlockReauth();
                      sfx.handWin();
                    } else {
                      pinFailOnce();
                      setPinError(true);
                      setPin("");
                      sfx.illegal();
                    }
                    return;
                  }
                  const next = (pin + k).slice(0, 6);
                  setPin(next);
                  setPinError(false);
                  if (next.length === admin.settings.pin.length) {
                    if (next === admin.settings.pin) {
                      pinSucceed();
                      setUnlocked(true);
                      postUnlockReauth();
                      sfx.handWin();
                    } else {
                      pinFailOnce();
                      setPinError(true);
                      setPin("");
                      sfx.illegal();
                    }
                  }
                }}
                disabled={shield.locked}
              >
                {k === "del" ? "⌫" : k === "ok" ? "✓" : k}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  /* ————— full panel ————— */
  return (
    <div className="flex h-full flex-col">
      {/* hero */}
      <div className="shrink-0 px-4 pb-2 pt-1">
        <div
          className="relative overflow-hidden rounded-[28px] border border-white/10 p-4 shadow-[0_28px_60px_-30px_rgba(76,29,149,1)]"
          style={{ background: "radial-gradient(130% 140% at 100% 0%, rgba(168,85,247,.5) 0%, transparent 52%), radial-gradient(110% 130% at 0% 100%, rgba(37,99,235,.42) 0%, transparent 55%), linear-gradient(140deg,#1c1838,#0e0c20)" }}
        >
          <div className="pointer-events-none absolute -bottom-14 -end-10 h-44 w-44 rounded-full border border-white/10" />
          <div className="pointer-events-none absolute -bottom-6 -end-4 h-28 w-28 rounded-full border border-white/10" />
          <div className="relative flex items-center gap-3">
            <span className="relative grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-linear-to-b from-violet-500/40 to-indigo-600/40 text-violet-100 ring-1 ring-violet-300/40">
              <ShieldCheck size={24} />
              <span className="absolute -bottom-1 -end-1">
                <PurpleTick size={17} />
              </span>
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-[16.5px] font-extrabold leading-tight">
                <span className="truncate">مرکز کنترل BombClub</span>
                <PurpleTick size={15} />
              </div>
              <div className="mt-1 flex min-w-0 flex-wrap items-center gap-1.5 text-[11px] text-white/55">
                <span className="truncate">{myName || admin.settings.adminName}</span>
                <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ring-1", ROLE_CHIP[role])}>{roleInfo.label}</span>
                <span>· دسترسی محدود</span>
              </div>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1.5">
              <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10.5px] font-bold ring-1", admin.settings.maintenance ? "bg-violet-500/15 text-violet-200 ring-violet-400/40" : "bg-emerald-500/15 text-emerald-200 ring-emerald-400/40")}>
                <i className={cn("h-1.5 w-1.5 rounded-full", admin.settings.maintenance ? "bg-violet-300" : "bg-emerald-300 animate-pulse")} />
                {admin.settings.maintenance ? "حالت تعمیرات" : "سامانه فعال"}
              </span>
              <span className="rounded-lg border border-violet-400/25 bg-black/35 px-2 py-0.5 text-[11px] font-bold tabular-nums text-white/70" dir="ltr">
                {clock || "\u00A0"}
              </span>
            </div>
          </div>
          <div className="relative mt-3 flex gap-1.5">
            <button
              type="button"
              onClick={() => {
                sfx.click();
                setUnlocked(false);
                setPin("");
              }}
              className="glass-lite flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl text-[12px] font-bold text-white/75 transition active:scale-95"
            >
              <Lock size={13} /> قفل پنل
            </button>
            <button type="button" onClick={onClose} className="glass-lite flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl text-[12px] font-bold text-white/75 transition active:scale-95">
              <X size={14} /> بستن
            </button>
          </div>
        </div>
      </div>

      {/* tab rail */}
      <div className="no-scrollbar shrink-0 overflow-x-auto px-4 pb-2 pt-1">
        <div className="flex min-w-max items-stretch gap-4">
          {groups.map((g) => (
            <div key={g.label} className="flex flex-col gap-1.5">
              <small className="text-[10px] font-bold tracking-wide text-white/35">{g.label}</small>
              <div className="flex gap-1.5">
                {g.tabs.map((t) => {
                  const on = tab === t.id;
                  const Icon = t.icon;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        sfx.click();
                        setTab(t.id);
                      }}
                      className={cn(
                        "relative flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-bold transition active:scale-95",
                        on ? "ap-tab-on bg-linear-to-b from-violet-500 to-indigo-600 text-white shadow-[0_10px_22px_-8px_rgba(124,58,237,.9)]" : "glass-lite text-white/55 hover:text-white/85",
                      )}
                    >
                      <Icon size={14} />
                      <span>{t.label}</span>
                      {t.id === "notifs" && unread > 0 && <em className="absolute -end-1.5 -top-1.5 grid h-[17px] min-w-[17px] place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-bold not-italic leading-none text-white ring-2 ring-[#14112b]">{unread}</em>}
                      {t.id === "wallet" && stats.pending > 0 && <em className="absolute -end-1.5 -top-1.5 grid h-[17px] min-w-[17px] place-items-center rounded-full bg-rose-600 px-1 text-[10px] font-bold not-italic leading-none text-white ring-2 ring-[#14112b]">{stats.pending}</em>}
                      {t.id === "bugs" && bugCounts.new > 0 && <em className="absolute -end-1.5 -top-1.5 grid h-[17px] min-w-[17px] place-items-center rounded-full bg-orange-500 px-1 text-[10px] font-bold not-italic leading-none text-white ring-2 ring-[#14112b]">{bugCounts.new}</em>}
                      {t.id === "access" && admin.accounts.length > 0 && <em className="absolute -end-1.5 -top-1.5 grid h-[17px] min-w-[17px] place-items-center rounded-full bg-violet-500 px-1 text-[10px] font-bold not-italic leading-none text-white ring-2 ring-[#14112b]">{admin.accounts.length}</em>}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* body */}
      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-4 pb-10">
        {/* ————— داشبورد ————— */}
        {tab === "dash" &&
          (() => {
            const rev = revenueByDay(admin.txs, admin.settings.bombGoldToman);
            const maxRev = Math.max(...rev.map((r) => r.toman), 1);
            const topItems = STORE_ITEMS.slice(0, 4);
            const maxPrice = Math.max(...topItems.map((it) => storePriceOf(it, admin.storePrices)), 1);
                      const ev = admin.settings.event2x;
            const evOn = !!ev.on && ev.until > now;
            const evMult = (k: "xp" | "rank" | "gold") => evOn && ev[k];
            const sparkPts = Array.from({ length: 16 }, (_, i) => {
              const y = 25 - Math.round(8 * Math.sin(i * 0.9 + admin.players.length) + 6 * Math.sin(i * 1.7));
              return `${i * 8},${Math.max(4, Math.min(30, y))}`;
            }).join(" ");
            const honorsCount = (() => {
              try {
                const st = getHonors();
                let n = 0;
                for (const r of Object.values(st.byName)) n += r.frames.length + r.badges.length;
                return n + (st.crown ? 1 : 0);
              } catch { return 0; }
            })();
            const fmt2x = (ms: number) => {
              const t = Math.max(0, Math.floor(ms / 1000));
              const hh = Math.floor(t / 3600);
              const mm = Math.floor((t % 3600) / 60);
              const ss = t % 60;
              return `${hh > 0 ? `${hh}:` : ""}${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`;
            };
            const start2x = (hours: number) => {
              /* v61 فیکس: یک commit واحد — با logIt روی وضعیت تازه، وگرنه commit دوم قدیمی را برمی‌گرداند */
              const withEv = {
                ...admin,
                settings: { ...admin.settings, event2x: { ...admin.settings.event2x, on: true, until: Date.now() + hours * 3600000 } },
              };
              logIt(withEv, "admin", `رویداد دوبرابر تا ${hours} ساعت فعال شد — پاداش مسابقه‌ها ×۲`);
              sfx.handWin();
            };
            const stop2x = () => {
              const withEv = {
                ...admin,
                settings: { ...admin.settings, event2x: { ...admin.settings.event2x, on: false, until: 0 } },
              };
              logIt(withEv, "admin", "رویداد دوبرابر متوقف شد — پاداش‌ها به حالت عادی برگشت");
              sfx.click();
            };
            return (
              <>
                {/* ————— v61: هیرو فرماندهی — قلب تپندهٔ مرکز مدیریت ————— */}
                <div className="adm-hero" data-testid="adm-hero">
                  <div className="flex items-center gap-3">
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-amber-400/30 to-violet-500/30 text-amber-200 shadow-lg shadow-violet-900/40 ring-1 ring-amber-300/40">
                      <LayoutDashboard size={22} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-[15.5px] font-black text-white">
                        مرکز فرماندهی کلاب
                        <span className="adm-pulse" aria-hidden><i /><i /><i /></span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-white/55">
                        {/* v92: در حالت زنده، شمار کاربران از آمار واقعی سرور خوانده می‌شود */}
                        ساعت باشگاه <b className="adm-clock" dir="ltr">{clock}</b> · {liveMode && ovr ? `${fmtNum(ovr.online)} کاربر آنلاین از ${fmtNum(ovr.users)} کاربر سرور` : `${stats.active} بازیکن فعال از ${admin.players.length} نفر`} · {bugCounts.fixed} باگ رفع‌شده
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1.5">
                      {admin.settings.maintenance ? (
                        <span className="rounded-full bg-amber-400/15 px-2.5 py-1 text-[10px] font-black text-amber-200 ring-1 ring-amber-300/40">حالت تعمیر</span>
                      ) : (
                        <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-[10px] font-black text-emerald-200 ring-1 ring-emerald-400/40">پنل زنده</span>
                      )}
                      {evOn && <span className="adm-2x-chip">رویداد ×۲ فعال</span>}
                    </div>
                  </div>
                  <div className="mt-3 flex items-center gap-3 rounded-2xl bg-black/30 px-3 py-2 ring-1 ring-white/10">
                    <Activity size={14} className="shrink-0 text-violet-300" />
                    <span className="min-w-0 flex-1 text-[10.5px] font-bold text-white/55">ضربان باشگاه — پالس زندهٔ سامانه</span>
                    <svg className="max-w-[150px] flex-none" viewBox="0 0 120 34" width="150" height="34" aria-hidden>
                      <polyline fill="none" stroke="#a78bfa" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" points={sparkPts} />
                    </svg>
                  </div>
                </div>

                {/* ————— v71: گزارش فعالیت من — شمارش اقدامات امروزِ بازیگر واردشده ————— */}
                {myRole && (() => {
                  const mine = modLogStats(myName, true);
                  const allStaff = modLogStats();
                  return (
                    <div className="mt-3 flex flex-wrap items-center gap-2 rounded-2xl bg-black/25 px-3 py-2.5 ring-1 ring-sky-300/25" data-testid="dash-my-activity">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-sky-400/15 text-sky-300"><Eye size={15} /></span>
                      <div className="min-w-0 flex-1">
                        <div className="text-[12px] font-extrabold text-white/85">
                          گزارش فعالیت من — {ROLE_LABEL[myRole]} · امروز
                        </div>
                        <div className="mt-0.5 text-[10.5px] leading-relaxed text-white/50">
                          هشدار {fmtNum(mine.warn)} · میوت {fmtNum(mine.mute)} · بن {fmtNum(mine.ban)} · اعتبار {fmtNum(mine.credit)} · یادداشت {fmtNum(mine.note)}
                          {mine.lastTs ? ` — آخرین اقدام: ${modLogLastAgo(mine.lastTs, true)}` : " — امروز اقدامی ثبت نشده"}
                        </div>
                      </div>
                      <button
                        onClick={() => { setTab("modlog"); sfx.click(); }}
                        className="rounded-full bg-sky-400/15 px-3 py-1.5 text-[10.5px] font-bold text-sky-200 ring-1 ring-sky-300/30 transition active:scale-95"
                      >
                        دفتر فعالیت کادر — مجموع {fmtNum(allStaff.total)} اقدام
                      </button>
                    </div>
                  );
                })()}

                {/* ————— v92: نشان صادقانهٔ منبع آمار — زندهٔ سرور یا محلی ————— */}
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10.5px] font-bold ring-1",
                      liveMode && ovr ? "bg-emerald-500/15 text-emerald-200 ring-emerald-400/40" : "bg-white/[0.06] text-white/55 ring-white/10",
                    )}
                    data-testid="dash-stats-source"
                  >
                    {liveMode && ovr ? "آمار زندهٔ سرور — هر ۳۰ ثانیه به‌روز می‌شود" : "آمار محلی"}
                  </span>
                  {liveMode && ovrErr && <span className="text-[10.5px] font-bold text-rose-300">آخرین دریافت آمار سرور ناموفق بود — ارقام قبلی نشان داده می‌شود</span>}
                </div>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  <KPI label="درآمد تأییدشده" value={<span dir="ltr">{fmtM(stats.revenueCoins)}</span>} sub={`≈ ${fmtMG(stats.revenueCoins)} بمب گلد`} tone="gold" />
                  {/* v92: در حالت زنده، موجودی کل از سرور می‌آید */}
                  <KPI label="بمب گلد بازیکنان" value={<span dir="ltr">{liveMode && ovr ? fmtMG(ovr.coins) : fmtMG(stats.playersGold)}</span>} sub={liveMode && ovr ? "موجودی کل کاربران سرور" : "موجودی کل باشگاه"} tone="violet" />
                  <KPI label="بازیکنان فعال" value={liveMode && ovr ? fmtNum(ovr.online) : stats.active} sub={liveMode && ovr ? `از ${fmtNum(ovr.users)} کاربر سرور` : `از ${admin.players.length} نفر`} tone="emerald" />
                  <KPI label="اقلام فروشگاه" value={STORE_ITEMS.length} sub={`${Object.keys(admin.storePrices).length} قیمت دستی`} tone="sky" />
                  <KPI label="تراکنش در انتظار" value={stats.pending} sub="نیازمند بررسی" tone="amber" />
                  {/* v92: در حالت زنده، بن فعال از سرور شمرده می‌شود */}
                  <KPI label="حساب‌های مسدود" value={liveMode && ovr ? fmtNum(ovr.banned) : stats.banned} sub={liveMode && ovr ? "بن فعال روی سرور" : "ریسک تقلب"} tone="rose" />
                  <KPI label="شارژ دستی امروز" value={stats.manual} sub="تراکنش دستی" tone="violet" />
                  <KPI label="گزارش باگ باز" value={bugCounts.new + bugCounts.reviewing} sub={`${bugCounts.fixed} رفع‌شده`} tone="amber" />
                  <KPI label="حساب‌های مدیریتی" value={admin.accounts.length} sub="اعطای ادمینی" tone="gold" />
                  {/* ————— v92: ارقام واقعی سرور — فقط در حالت زنده رندر می‌شوند (همان کامپوننت KPI) ————— */}
                  {liveMode && ovr && <KPI label="کل کاربران سرور" value={fmtNum(ovr.users)} sub="حساب‌های ثبت‌شده" tone="gold" />}
                  {liveMode && ovr && <KPI label="کاربران تلگرام" value={fmtNum(ovr.telegram)} sub="ورود با تلگرام وریفای‌شده" tone="sky" />}
                  {liveMode && ovr && <KPI label="اعضای ViP سرور" value={fmtNum(ovr.vip)} sub="اکانت ViP فعال" tone="gold" />}
                  {liveMode && ovr && <KPI label="اتاق‌های باز سرور" value={fmtNum(ovr.rooms)} sub="لابی باشگاه آنلاین" tone="violet" />}
                  {liveMode && ovr && <KPI label="پیام‌های نوار" value={fmtNum(ovr.tickerMessages)} sub="نوار پیام کادر روی سرور" tone="amber" />}
                  {liveMode && ovr && <KPI label="پیام‌های چت" value={fmtNum(ovr.chatMessages)} sub="چت‌روم‌های سرور" tone="sky" />}
                  {/* v62: شبکهٔ اجتماعی — مجموع دنبال‌کننده‌های ثبت‌شدهٔ باشگاه */}
                  <KPI label="دنبال‌کننده‌های باشگاه" value={(() => { try { return realUsersAll().reduce((x, u) => x + Math.max(0, Math.round(u.followers || 0)), 0); } catch { return 0; } })()} sub="گرهٔ اجتماعی بازیکنان" tone="rose" />
                  <KPI label="نشان‌های افتخارات" value={honorsCount} sub="قاب و نشان اهداشده" tone="violet" />
                  <KPI label="رویداد دوبرابر" value={evOn ? "×۲" : "خاموش"} sub={evOn ? `تا ${fmt2x(ev.until - now)} دیگر` : "بدون رویداد فعال"} tone={evOn ? "gold" : "sky"} />
                </div>

                {/* ————— v61: کارت رویداد دوبرابر — ×۲ XP/رنک/گلد با مهلت ————— */}
                <ACard icon={Zap} title="رویداد دوبرابر — پاداش پایان مسابقه ×۲" tone="gold" side={<small className="shrink-0 text-[10.5px] text-white/45">XP · رنک · بمب گلد</small>}>
                  <div className="flex flex-wrap items-center gap-2">
                    {([["xp", "XP پایان مسابقه"], ["rank", "امتیاز رنک"], ["gold", "بمب گلد برد"]] as const).map(([k, label]) => (
                      <button
                        key={k}
                        type="button"
                        data-testid={`ev2x-${k}`}
                        onClick={() => { sfx.click(); updateSetting("event2x", { ...admin.settings.event2x, [k]: !admin.settings.event2x[k] }); }}
                        className={cn(
                          "h-9 rounded-full px-4 text-[11.5px] font-extrabold transition active:scale-95",
                          evMult(k)
                            ? "bg-linear-to-b from-amber-300 to-amber-500 text-amber-950 shadow-lg shadow-amber-500/30"
                            : "bg-white/[0.07] text-white/60 ring-1 ring-white/15",
                        )}
                      >
                        {label} {evMult(k) ? "×۲ ✓" : ""}
                      </button>
                    ))}
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {([1, 6, 24, 48] as const).map((h) => (
                      <ABtn key={h} kind="ok" onClick={() => start2x(h)}>
                        فعال‌سازی {h === 1 ? "۱" : h === 6 ? "۶" : h === 24 ? "۲۴" : "۴۸"} ساعته
                      </ABtn>
                    ))}
                    {evOn && (
                      <ABtn kind="danger" onClick={stop2x}>توقف رویداد</ABtn>
                    )}
                    <span className="text-[11px] font-bold text-amber-200" data-testid="ev2x-status">
                      {evOn ? `فعال — تا ${fmt2x(ev.until - now)} دیگر` : "خاموش — پاداش‌ها عادی"}
                    </span>
                  </div>
                  <div className="mt-2 rounded-xl bg-white/[0.04] px-3 py-2 text-[11px] leading-relaxed text-white/50">
                    در طول رویداد، برد و مساوی دوبرابر پاداش می‌گیرد (XP پایان مسابقه، امتیاز رنک برد/مساوی و بمب گلد برد آفلاین)؛ جریمهٔ باخت هرگز دوبرابر نمی‌شود. چیپ طلایی «رویداد دوبرابر» بالای بخش بازی‌ها هم دیده می‌شود.
                  </div>
                </ACard>

                <ACard icon={LayoutDashboard} title="درآمد ۷ روز اخیر (میلیون تومان)" tone="gold" side={<small className="shrink-0 text-[11px] text-white/45">مجموع: <b dir="ltr" className="text-amber-200">{fmtTomanM(rev.reduce((s, r) => s + r.toman, 0))}</b></small>}>
                  <svg viewBox="0 0 320 92" className="block w-full" role="img" aria-label="نمودار درآمد ۷ روز اخیر">
                    <defs>
                      <linearGradient id="acg" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#a78bfa" />
                        <stop offset="100%" stopColor="#6366f1" />
                      </linearGradient>
                    </defs>
                    {rev.map((r, i) => {
                      const h = Math.max(4, Math.round((r.toman / maxRev) * 62));
                      const today = i === 6;
                      const tomanM = r.toman / 1e6;
                      return (
                        <g key={r.ts}>
                          <rect x={14 + i * 43} y={80 - h} width="26" height={h} rx="5" fill={today ? "url(#acg)" : "rgba(167,139,250,.22)"}>
                            <title>{`${fmtDate(r.ts)} · ${tomanM >= 0.1 ? `${tomanM.toFixed(1)} میلیون تومان` : "بدون فروش"}`}</title>
                          </rect>
                          {tomanM >= 0.1 && (
                            <text x={27 + i * 43} y={74 - h} textAnchor="middle" fontSize="7.5" fill="#c4b5fd">
                              {tomanM.toFixed(1)}M
                            </text>
                          )}
                          <text x={27 + i * 43} y="90" textAnchor="middle" fontSize="8" fill="rgba(255,255,255,.45)">
                            {r.label}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                  {rev.every((r) => r.toman === 0) && <div className="mt-1 rounded-xl bg-white/[0.04] px-3 py-2 text-[11.5px] leading-relaxed text-white/50">در ۷ روز اخیر تراکنش تأییدشده‌ای ثبت نشده — با تأیید شارژها نمودار پر می‌شود.</div>}
                </ACard>

                <div className="grid gap-3 sm:grid-cols-2">
                  <ACard icon={ShoppingBag} title="گران‌ترین اقلام فروشگاه" tone="sky">
                    {topItems.map((it) => {
                      const pr = storePriceOf(it, admin.storePrices);
                      return (
                        <div className="flex items-center gap-2 border-b border-white/[0.06] py-2 last:border-0" key={it.id}>
                          <span className="w-[84px] shrink-0 truncate text-[11.5px] text-white/70">{it.name}</span>
                          <span className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-white/[0.07]">
                            <i className="block h-full rounded-full bg-linear-to-r from-violet-400 to-sky-400" style={{ width: `${Math.max(8, (pr / maxPrice) * 100)}%` }} />
                          </span>
                          <b className="shrink-0 text-[11.5px] tabular-nums text-amber-200" dir="ltr">
                            {fmtMG(pr)} MG
                          </b>
                        </div>
                      );
                    })}
                  </ACard>
                  <ACard icon={ScrollText} title="آخرین رویدادها" tone="violet">
                    {admin.logs.slice(0, 4).map((l) => (
                      <div className="flex items-start justify-between gap-2 border-b border-white/[0.06] py-2 last:border-0" key={l.id}>
                        <span className="min-w-0 flex-1 text-[11.5px] leading-snug text-white/70">{l.text}</span>
                        <small className="shrink-0 text-[10px] text-white/35">{fmtTime(Math.round((Date.now() - l.ts) / 1000))} پیش</small>
                      </div>
                    ))}
                  </ACard>
                </div>

                <ACard icon={Gift} title="تست صندوق‌های مسیر گنجینه" tone="emerald">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="min-w-0 flex-1 text-[11.5px] leading-relaxed text-white/55">همهٔ صندوق‌های امروز برای ادمین رایگان و بدون شرطِ بازی باز می‌شوند — انیمیشن گیفت، جوایز و حالت پوچ را بررسی کنید.</span>
                    <ABtn kind="ok" onClick={() => { sfx.click(); onOpenTreasureTest?.(); }}>
                      <Gift size={14} /> باز کردن همهٔ صندوق‌ها
                    </ABtn>
                  </div>
                </ACard>

                <div className="flex flex-wrap gap-2">
                  {allow("store") && (
                    <ABtn kind="primary" onClick={() => setTab("store")}>
                      <ShoppingBag size={14} /> قیمت‌های فروشگاه
                    </ABtn>
                  )}
                  {allow("wallet") && (
                    <ABtn onClick={() => setTab("wallet")}>
                      <Wallet size={14} /> بررسی تراکنش‌ها
                    </ABtn>
                  )}
                  {allow("notifs") && (
                    <ABtn onClick={() => setTab("notifs")}>
                      <Bell size={14} /> ارسال نوتیفیکیشن
                    </ABtn>
                  )}
                  {allow("grant") && (
                    <ABtn onClick={() => setTab("access")}>
                      <ShieldPlus size={14} /> اعطای ادمینی
                    </ABtn>
                  )}
                  {allow("bugs") && (
                    <ABtn onClick={() => setTab("bugs")}>
                      <Bug size={14} /> گزارش باگ‌ها
                    </ABtn>
                  )}
                </div>
              </>
            );
          })()}

        {/* ————— v29: اعطای ادمینی + سطوح دسترسی ————— */}
        {tab === "access" &&
          (() => {
            const playerOptions = panelPlayers.filter((p) => p.name !== admin.settings.adminName);
            return (
              <>
                <ACard icon={ShieldPlus} title="اعطای ادمینی — ساخت حساب مدیریتی جدید" tone="gold" side={<small className="shrink-0 text-[10.5px] text-white/40">فقط مالک کلاب</small>}>
                  <FormGrid>
                    <AForm label="انتخاب بازیکن">
                      <ASelect value={grantPlayer} onChange={(v) => { setGrantPlayer(v); setGrantMsg(null); }}>
                        <option value="">— بازیکن را انتخاب کنید —</option>
                        {playerOptions.map((p) => (
                          <option key={p.id} value={p.name}>
                            {p.name} — سطح {p.level} · برد {p.wins}
                          </option>
                        ))}
                      </ASelect>
                    </AForm>
                    <AForm label="گذرواژهٔ حساب مدیریتی (حداقل ۴ نویسه)">
                      <AInput dir="ltr" value={grantPass} onChange={(e) => { setGrantPass(e.target.value.slice(0, 24)); setGrantMsg(null); }} placeholder="مثلاً: sara-mg-88" />
                    </AForm>
                  </FormGrid>
                  <div className="mb-2 mt-3 text-[11px] font-bold text-white/60">سطح دسترسی</div>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {ROLES.filter((r) => r.id !== "owner").map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => {
                          sfx.click();
                          setGrantRole(r.id);
                          setGrantMsg(null);
                        }}
                        className={cn(
                          "rounded-2xl border p-3 text-start transition active:scale-[0.98]",
                          grantRole === r.id ? "border-violet-400/60 bg-violet-500/15 shadow-[0_10px_26px_-12px_rgba(124,58,237,.9)]" : "border-white/10 bg-white/[0.04] hover:bg-white/[0.07]",
                        )}
                      >
                        <span className="flex items-center justify-between gap-1">
                          <b className="text-[13px] font-bold">{r.label}</b>
                          {grantRole === r.id ? <Check size={15} className="text-violet-300" /> : <span className="text-[10px] text-white/35">{ROLE_PERMS[r.id].length} مجوز</span>}
                        </span>
                        <span className="mt-1 block text-[10.5px] leading-relaxed text-white/50">{r.desc}</span>
                      </button>
                    ))}
                  </div>
                  {grantMsg && (
                    <div className={cn("mt-3 rounded-xl px-3 py-2 text-[12px] leading-relaxed", grantMsg.ok ? "bg-emerald-500/12 text-emerald-200 ring-1 ring-emerald-400/40" : "bg-rose-500/12 text-rose-200 ring-1 ring-rose-400/40")}>{grantMsg.text}</div>
                  )}
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <ABtn kind="primary" onClick={doGrant}>
                      <ShieldPlus size={14} /> اعطای دسترسی مدیر
                    </ABtn>
                    <span className="text-[11px] leading-relaxed text-white/45">حساب‌های اعطایی از صفحهٔ ورود با «ورود مدیر کلاب» و نام + گذرواژهٔ همین‌جا وارد می‌شوند؛ کنار نامشان تیک بنفش نمایش داده می‌شود.</span>
                  </div>
                </ACard>

                <ACard icon={Users} title={`حساب‌های مدیریتی اعطاشده (${admin.accounts.length})`} tone="violet">
                  {admin.accounts.length === 0 ? (
                    <div className="rounded-xl bg-white/[0.04] px-3 py-3 text-center text-[12px] text-white/45">هنوز حساب مدیریتی اعطا نشده — بازیکنی را از فرم بالا انتخاب کنید.</div>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {admin.accounts.map((a) => {
                        const hue = hueOf(a.name);
                        const isMe = a.name === admin.settings.adminName;
                        return (
                          <div key={a.id} className="rounded-2xl border border-white/10 bg-black/25 p-3">
                            <div className="flex items-center gap-2.5">
                              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-[14px] font-black text-white" style={{ background: `linear-gradient(150deg, hsl(${hue} 55% 46%), hsl(${(hue + 46) % 360} 60% 28%))` }}>
                                {a.name[0]}
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                  <b className="truncate text-[13.5px] font-bold">{a.name}</b>
                                  <PurpleTick size={13} />
                                  {isMe && <span className="rounded-full bg-amber-400/15 px-2 py-0.5 text-[10px] font-bold text-amber-200 ring-1 ring-amber-300/40">مالک</span>}
                                </div>
                                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10.5px] text-white/45">
                                  <span className={cn("rounded-full px-2 py-0.5 font-bold ring-1", ROLE_CHIP[a.role])}>{ROLE_LABEL[a.role]}</span>
                                  <span>اعطا توسط {a.grantedBy}</span>
                                  <span>· {fmtDate(a.grantedAt)}</span>
                                </div>
                              </div>
                              {!isMe && (
                                <div className="flex shrink-0 gap-1.5">
                                  <ABtn kind="danger" onClick={() => doRevoke(a)} title="لغو دسترسی">
                                    <Ban size={13} /> لغو
                                  </ABtn>
                                </div>
                              )}
                            </div>
                            {!isMe && (
                              <div className="mt-2.5 flex flex-wrap items-end gap-2 border-t border-white/[0.06] pt-2.5">
                                <AForm label="تغییر سطح دسترسی">
                                  <ASelect className="w-[150px]" value={a.role} onChange={(v) => doRoleChange(a, v as AdminRole)}>
                                    {ROLES.filter((r) => r.id !== "owner").map((r) => (
                                      <option key={r.id} value={r.id}>
                                        {r.label}
                                      </option>
                                    ))}
                                  </ASelect>
                                </AForm>
                                {editPassId === a.id ? (
                                  <>
                                    <AForm label="گذرواژهٔ جدید">
                                      <AInput dir="ltr" value={editPassVal} onChange={(e) => setEditPassVal(e.target.value.slice(0, 24))} className="w-[150px]" />
                                    </AForm>
                                    <ABtn kind="ok" onClick={() => doPassSave(a)}>
                                      <Check size={13} /> ذخیره
                                    </ABtn>
                                    <ABtn onClick={() => { setEditPassId(""); setEditPassVal(""); }}>لغو</ABtn>
                                  </>
                                ) : (
                                  <ABtn kind="warn" onClick={() => { setEditPassId(a.id); setEditPassVal(""); }}>
                                    <KeyRound size={13} /> تغییر گذرواژه
                                  </ABtn>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </ACard>

                <ACard icon={ShieldAlert} title="جدول سطوح دسترسی — چه کسی چه چیزی می‌بیند؟" tone="sky">
                  <div className="overflow-hidden rounded-2xl border border-white/10">
                    <table className="w-full border-collapse text-[11.5px]">
                      <thead>
                        <tr className="bg-white/[0.06]">
                          <th className="p-2.5 text-start font-bold text-white/70">مجوز</th>
                          {ROLES.map((r) => (
                            <th key={r.id} className={cn("p-2.5 text-center font-bold", r.id === "owner" ? "text-amber-200" : "text-white/70")}>
                              {r.label}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {(Object.keys(PERM_LABEL) as Perm[]).map((p, i) => (
                          <tr key={p} className={cn(i % 2 === 0 ? "bg-black/20" : "bg-white/[0.02]")}>
                            <td className="p-2.5 text-white/75">{PERM_LABEL[p]}</td>
                            {ROLES.map((r) => (
                              <td key={r.id} className="p-2.5 text-center">
                                {ROLE_PERMS[r.id].includes(p) ? <Check size={14} className="mx-auto text-emerald-300" /> : <X size={13} className="mx-auto text-white/25" />}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="mt-2.5 text-[11px] leading-relaxed text-white/50">
                    سطح شما: <b className={cn("rounded-full px-2 py-0.5 text-[10.5px] font-bold ring-1", ROLE_CHIP[role])}>{roleInfo.label}</b> — تب‌های پنل و دکمه‌های حساس بر همین جدول گیت می‌شوند؛ مالک می‌تواند هر لحظه از همین بخش دسترسی را لغو یا تغییر دهد.
                  </div>
                </ACard>
              </>
            );
          })()}

        {/* ————— بازیکنان ————— */}
        {tab === "players" && (
          <>
            {/* ————— v92: نشان صادقانهٔ منبع داده — زندهٔ سرور یا محلی ————— */}
            <div
              className={cn(
                "mb-1 flex items-center gap-2 rounded-2xl px-3 py-2 text-[11.5px] font-bold ring-1",
                liveMode && !live403 ? "bg-emerald-500/12 text-emerald-200 ring-emerald-400/40" : "bg-amber-400/12 text-amber-200 ring-amber-300/40",
              )}
              data-testid="players-mode-banner"
            >
              {liveMode && !live403 ? "حالت زندهٔ سرور — فهرست و تغییرات واقعی روی حساب‌های سرور اعمال می‌شود" : live403 ? "حالت محلی (فهرست زنده بدون دسترسی ادمین سرور)" : "حالت محلی — تغییرات فقط روی این دستگاه ذخیره می‌شود"}
            </div>
            {/* ————— v95: تشخیص شفاف ۴۰۳ — چرا فهرست زنده خالی می‌ماند + تلاش مجدد ————— */}
            {liveErr && (
              <div className="mb-1 flex flex-wrap items-center gap-2 rounded-2xl bg-rose-500/12 px-3 py-2 text-[11.5px] font-bold text-rose-200 ring-1 ring-rose-400/40" data-testid="players-live-error">
                <span className="min-w-0 flex-1">{liveErr}{live403 ? " — پنل را از داخل تلگرام با اکانت مالک باز کنید؛ ورود وب/مهمان هرگز ادمین سرور نیست." : ""}</span>
                <button
                  type="button"
                  onClick={() => { sfx.click(); void refreshLiveUsers(liveQDeb); }}
                  className="shrink-0 rounded-lg bg-white/10 px-2.5 py-1.5 text-[11px] font-bold text-white/80 transition active:scale-95"
                >
                  <span className="inline-flex items-center gap-1"><RefreshCcw size={12} /> تلاش مجدد</span>
                </button>
              </div>
            )}
            {/* ————— v59: افتخارات، ناظرها و اهدای رنک — خودش به خودش یا هر بازیکن ————— */}
            <ACard icon={Crown} title="افتخارات و اهدای رنک — ناظر، قاب اسم، قاب آواتار، نشان سیستمی، رنک بازی" tone="violet">
              <div className="mb-2.5 flex flex-wrap items-center gap-2 rounded-xl bg-black/25 px-3 py-2 text-[11px] leading-relaxed text-white/55">
                <img src={CROWN_ICON} alt="" draggable={false} className="h-5 w-5" title="تاج — فقط مدیر کل" />
                <span>تاج فقط برای مدیر کل است و خودش روشن/خاموشش می‌کند ({honorsUi.crown ? "الان روشن است" : "الان خاموش است"}).</span>
                <img src={HORSE_ICON} alt="" draggable={false} className="h-5 w-5" title="ناظر سطح ۲" />
                <span>ناظر سطح ۲ ·</span>
                <img src={STAR_ICON} alt="" draggable={false} className="h-5 w-5" title="ناظر سطح ۱" />
                <span>ناظر سطح ۱ = ستاره — با فعال‌کردن «ناظر شدن» هر بازیکن، آیکون کنار نامش در چت باز می‌شود.</span>
              </div>
              <FormGrid>
                <AForm label="به چه کسی اهدا شود؟ — پیش‌فرض: خودِ شما">
                  <ASelect value={honTarget} onChange={(v) => { setHonTarget(v); setHonMsg(null); }}>
                    <option value="self">خودم — {honSelfName} (اهدای رنک به خودم)</option>
                    {/* v92: در حالت زنده، فهرست اهداء از کاربران واقعی سرور */}
                    {panelPlayers.map((p) => (
                      <option key={p.id} value={p.name}>{p.name}</option>
                    ))}
                  </ASelect>
                </AForm>
                <AForm label="سمت ناظری">
                  <ASelect value={honObserver} onChange={(v) => { setHonObserver(v); setHonMsg(null); }}>
                    <option value="">بدون تغییر</option>
                    <option value="0">حذف سمت ناظری</option>
                    <option value="1">ناظر سطح ۱ — ستاره</option>
                    <option value="2">ناظر سطح ۲</option>
                  </ASelect>
                </AForm>
                <AForm label="اهدای قاب اسم (دور نام در چت و پروفایل)">
                  <ASelect value={honFrame} onChange={(v) => { setHonFrame(v); setHonMsg(null); }}>
                    <option value="">بدون تغییر</option>
                    {FRAMES.map((f) => (
                      <option key={f.id} value={f.id}>قاب «{f.fa}»</option>
                    ))}
                  </ASelect>
                </AForm>
                <AForm label="اهدای قاب آواتار (دور عکس پروفایل) — فقط موج و تاج قهرمانی">
                  <ASelect value={honAvaFrame} onChange={(v) => { setHonAvaFrame(v); setHonMsg(null); }}>
                    <option value="">بدون تغییر</option>
                    {GIFTABLE_AVATAR_FRAME_IDS.map((id) => (
                      <option key={id} value={id}>قاب آواتار «{AVATAR_FRAMES[id].fa}»</option>
                    ))}
                  </ASelect>
                </AForm>
                <AForm label="اهدای نشان سیستمی (هر نشان یک کار خاص دارد)">
                  <ASelect value={honBadge} onChange={(v) => { setHonBadge(v); setHonMsg(null); }}>
                    <option value="">بدون تغییر</option>
                    {BADGES.map((b) => (
                      <option key={b.id} value={b.id}>{b.fa} — {b.faDesc}</option>
                    ))}
                  </ASelect>
                </AForm>
                <AForm label="اهدای رنک بازی — بازی">
                  <ASelect value={honGame} onChange={(v) => { setHonGame(v); setHonMsg(null); }}>
                    {Object.entries(GAME_RANK_LABEL).map(([id, label]) => (
                      <option key={id} value={id}>{label}</option>
                    ))}
                  </ASelect>
                </AForm>
                <AForm label="تیر رنک هدف">
                  <ASelect value={honTier} onChange={(v) => { setHonTier(v); setHonMsg(null); }}>
                    <option value="">بدون تغییر</option>
                    {RANK_TIERS.map((tier) => (
                      <option key={tier.id} value={tier.id}>{tier.fa} ({fmtNum(tier.min)}+ امتیاز)</option>
                    ))}
                  </ASelect>
                </AForm>
              </FormGrid>
              <div className="mt-2 text-[11px] leading-relaxed text-white/45">
                نشان‌های سیستمی علاوه بر اهدای دستی، با عملکرد واقعی بازیکن هم خودکار اهدا می‌شوند (لول، شمار برد، برد هر بازی و رپ). قاب اسم و قاب آواتار اهدا‌شده همان لحظه فعال می‌شوند و صندوقچهٔ هدیه برای بازیکن باز می‌شود؛ قاب آواتار در هیچ فروشگاهی فروخته نمی‌شود و تنها راهش همین اهدای مدیریت است.
              </div>
              {honMsg && <div className={cn("mt-2 rounded-xl px-3 py-2 text-[12px] ring-1", honMsg.startsWith("✓") ? "bg-emerald-500/12 text-emerald-200 ring-emerald-400/40" : "bg-rose-500/12 text-rose-200 ring-rose-400/40")}>{honMsg}</div>}
              <div className="mt-3">
                <ABtn kind="primary" onClick={runHonorsGrant}>
                  <Crown size={14} /> اهدای افتخارات و رنک
                </ABtn>
              </div>
            </ACard>

            {/* ————— v40: اهدای XP از مدیریت — ارتقای لول و نشان بازیکن با تاییدیهٔ دو مرحله‌ای ————— */}
            <ACard icon={Zap} title="اهدای XP — ارتقای لول بازیکنان" tone="gold">
              <FormGrid>
                <AForm label="انتخاب بازیکن">
                  <ASelect value={xpPlayer} onChange={(v) => { setXpPlayer(v); setXpMsg(""); setXpConfirm(null); }}>
                    {/* v92: در حالت زنده، فهرست از کاربران واقعی سرور */}
                    {panelPlayers.map((p) => (
                      <option key={p.id} value={p.name}>
                        {p.name} — لول {fmtNum(levelOf(p.xp).level)} ({fmtNum(p.xp)} XP)
                      </option>
                    ))}
                  </ASelect>
                </AForm>
                <AForm label="مقدار XP">
                  <AInput inputMode="numeric" value={xpAmount} onChange={(e) => { setXpAmount(e.target.value); setXpMsg(""); setXpConfirm(null); }} dir="ltr" />
                </AForm>
                <AForm label="یادداشت مدیر (دلخواه)" span2>
                  <AInput value={xpNote} placeholder="مثلاً جایزهٔ قهرمانی تورنومنت جمعه‌شب" onChange={(e) => setXpNote(e.target.value)} />
                </AForm>
              </FormGrid>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {[50, 100, 250, 500, 1000].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => { sfx.click(); setXpAmount(String(v)); setXpMsg(""); setXpConfirm(null); }}
                    className={cn(
                      "rounded-full px-3 py-1.5 text-[11.5px] font-bold ring-1 transition active:scale-95",
                      numInput(xpAmount) === v
                        ? "bg-amber-400/20 text-amber-100 ring-amber-300/60"
                        : "bg-white/[0.05] text-white/60 ring-white/10 hover:text-white/85",
                    )}
                  >
                    +{fmtNum(v)} XP
                  </button>
                ))}
              </div>
              <div className="mt-2 text-[11px] leading-relaxed text-white/45">
                هر ۲۵۰ XP یک لول است؛ با هر لول، نشان بازیکن (از سپر برنزی تا تاج افسانه‌ای) ارتقا می‌گیرد. XP واقعی بازیکن همین دستگاه هم همان لحظه اضافه می‌شود تا ارتقای لول را زنده ببینید؛ بازیکن هم نوتیف اهدای XP دریافت می‌کند.
              </div>
              {xpMsg && <div className={cn("mt-2 rounded-xl px-3 py-2 text-[12px] ring-1", xpMsg.startsWith("✓") ? "bg-emerald-500/12 text-emerald-200 ring-emerald-400/40" : "bg-rose-500/12 text-rose-200 ring-rose-400/40")}>{xpMsg}</div>}

              {xpConfirm ? (
                <div className="confirm-card mt-3">
                  <div className="mb-1 flex items-center gap-2 text-[13px] font-extrabold text-amber-200">
                    <ShieldCheck size={15} />
                    تاییدیهٔ اهدای XP
                  </div>
                  <div className="cf-row"><span className="k">بازیکن:</span><span className="v">{xpConfirm.player}</span></div>
                  <div className="cf-row"><span className="k">مقدار اهداء:</span><span className="v" style={{ color: "#fcd34d" }}>+{fmtNum(xpConfirm.amount)} XP</span></div>
                  <div className="cf-row"><span className="k">XP فعلی:</span><span className="v">{fmtNum(xpConfirm.xp)} XP · لول {fmtNum(levelOf(xpConfirm.xp).level)} («{badgeTierOf(levelOf(xpConfirm.xp).level).fa}»)</span></div>
                  <div className="cf-row"><span className="k">پس از ثبت:</span><span className="v">{fmtNum(xpConfirm.xp + xpConfirm.amount)} XP · لول {fmtNum(levelOf(xpConfirm.xp + xpConfirm.amount).level)} («{badgeTierOf(levelOf(xpConfirm.xp + xpConfirm.amount).level).fa}»)</span></div>
                  {badgeTierOf(levelOf(xpConfirm.xp).level).id !== badgeTierOf(levelOf(xpConfirm.xp + xpConfirm.amount).level).id && (
                    <div className="cf-row"><span className="k">ارتقای نشان:</span><span className="v" style={{ color: "#86efac" }}>«{badgeTierOf(levelOf(xpConfirm.xp).level).fa}» ← «{badgeTierOf(levelOf(xpConfirm.xp + xpConfirm.amount).level).fa}»</span></div>
                  )}
                  {xpConfirm.note && <div className="cf-row"><span className="k">یادداشت:</span><span className="v">{xpConfirm.note}</span></div>}
                  <div className="cf-warn">با ثبت، XP بلافاصله اعمال و لول/نشان بازیکن ارتقا می‌گیرد؛ بازیکن هم نوتیف دریافت می‌کند. این عملیات بلافاصله ثبت می‌شود — دوباره چک کنید.</div>
                  <div className="mt-3 flex gap-2">
                    <ABtn kind="primary" onClick={runXp}>
                      <Check size={14} /> تایید و ثبت نهایی
                    </ABtn>
                    <ABtn kind="ghost" onClick={() => { setXpConfirm(null); sfx.click(); }}>
                      <X size={14} /> انصراف
                    </ABtn>
                  </div>
                </div>
              ) : (
                <div className="mt-3">
                  <ABtn kind="primary" onClick={requestXp}>
                    <Check size={14} /> اهدای XP — نمایش تاییدیه
                  </ABtn>
                </div>
              )}
            </ACard>

            {/* ————— v82: سامانهٔ حساب ViP — فقط و فقط ادمین کاربر را VIP می‌کند ————— */}
            <ACard icon={Crown} title="حساب ViP — اعطای مستقیم + گیت خرید فروشگاه + فروشگاه ویژه" tone="gold">
              <div className="mb-2.5 rounded-xl bg-black/25 px-3 py-2 text-[11px] leading-relaxed text-white/55">
                قانون v82: عضویت ViP فقط و فقط با اعطای مستقیم مدیریت ساخته می‌شود؛ خرید از فروشگاه هم با کلید زیر باز/بسته می‌شود. رنک ViP و آیکون‌های ویژه روی پروفایل می‌نشیند و «فروشگاه ویژهٔ ViP» فقط برای دارندهٔ اکانت دیده می‌شود. ({fmtNum(vipMembers().length)} عضو فعلی)
              </div>
              <FormGrid>
                <AForm label="اعطای ViP به بازیکن — انتخاب از فهرست">
                  <ASelect value={vipTarget} onChange={(v) => { setVipTarget(v); setVipMsg(null); }}>
                    {/* v92: در حالت زنده، فهرست از کاربران واقعی سرور */}
                    {panelPlayers.map((p) => (
                      <option key={p.id} value={p.name}>
                        {p.name}{isVip(p.name) ? " — ✓ عضو ViP" : ""}
                      </option>
                    ))}
                  </ASelect>
                </AForm>
                <AForm label="یا شناسهٔ دلخواه (اگر در فهرست نیست)">
                  <AInput value={vipCustom} placeholder="مثلاً آرش_۷۷" onChange={(e) => { setVipCustom(e.target.value); setVipMsg(null); }} />
                </AForm>
                <AForm label="قیمت اکانت ViP در فروشگاه (بمب گلد)">
                  {/* v92: در حالت زنده، قیمت ViP روی سرور هم هم‌گام می‌شود (best-effort) */}
                  <AInput inputMode="numeric" value={String(admin.settings.vipPrice)} onChange={(e) => { updateSetting("vipPrice", Math.max(0, Math.min(9999, numInput(e.target.value)))); apiSetConfig({ vipPriceCoins: Math.max(0, Math.min(9999, numInput(e.target.value))) }); setSettingsMsg("تنظیمات با موفقیت ذخیره شد"); }} dir="ltr" />
                </AForm>
              </FormGrid>
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <ABtn kind="primary" onClick={() => { void grantVipNow(); }}>
                  <Crown size={14} /> اعطای ViP
                </ABtn>
                <ABtn kind="danger" onClick={() => { void revokeVipNow(); }}>
                  <X size={14} /> سلب ViP
                </ABtn>
              </div>
              {vipMsg && <div className={cn("mt-2 rounded-xl px-3 py-2 text-[12px] ring-1", vipMsg.ok ? "bg-emerald-500/12 text-emerald-200 ring-emerald-400/40" : "bg-rose-500/12 text-rose-200 ring-rose-400/40")}>{vipMsg.text}</div>}

              <div className="mt-4 mb-1.5 text-[12px] font-bold text-white/70">کلیدهای خرید ViP — باز/بسته حرفه‌ای</div>
              <div className="flex flex-col gap-1.5">
                {([
                  { k: "vipShopOpen" as const, label: "امکان خرید اکانت ViP از فروشگاه", hint: "بسته شدن = کاربران نمی‌توانند بخرند؛ اعطای مستقیم مدیریت باز می‌ماند" },
                  { k: "vipProfileShow" as const, label: "نمایش رنک ViP و آیکون‌های ویژه در پروفایل", hint: "خاموش شدن = چیپ رنک و آیکون‌ها پنهان می‌شود" },
                ]).map((row) => (
                  <div key={row.k} className="flex items-center justify-between rounded-xl bg-white/[0.04] px-3 py-2.5">
                    <span className="text-[12.5px] font-semibold">
                      {row.label}
                      <small className="ms-2 text-[10.5px] font-medium text-white/40">{row.hint}</small>
                    </span>
                    <Toggle checked={admin.settings[row.k] !== false} onChange={(v) => { updateSetting(row.k, v); setSettingsMsg("تنظیمات با موفقیت ذخیره شد"); sfx.click(); }} />
                  </div>
                ))}
              </div>

              <div className="mt-4 mb-1.5 text-[12px] font-bold text-white/70">فروشگاه ویژهٔ ViP — باز/بستهٔ هر قلم</div>
              <div className="flex flex-col gap-1.5">
                {VIPX_ITEMS.map((it) => {
                  const off = !!admin.settings.vipShopItemOff?.[it.id];
                  return (
                    <div key={it.id} className={cn("flex items-center justify-between rounded-xl px-3 py-2.5", off ? "bg-rose-500/[0.08] ring-1 ring-rose-400/25" : "bg-white/[0.04]")}>
                      <span className="text-[12.5px] font-semibold">
                        {it.name}
                        <small className="ms-2 text-[10.5px] font-medium text-white/40">{fmtMG(it.price)} بمب گلد · {off ? "بسته" : "باز"}</small>
                      </span>
                      <Toggle checked={!off} onChange={(v) => {
                        updateSetting("vipShopItemOff", { ...admin.settings.vipShopItemOff, [it.id]: !v });
                        setSettingsMsg("تنظیمات با موفقیت ذخیره شد");
                        sfx.click();
                      }} />
                    </div>
                  );
                })}
              </div>

              {vipMembers().length > 0 && (
                <>
                  <div className="mt-4 mb-1.5 text-[12px] font-bold text-white/70">اعضای فعلی ViP</div>
                  <div className="flex flex-wrap gap-1.5">
                    {vipMembers().map(({ name, rec }) => (
                      <span key={`${name}-${rec.since}-${vipVersionTick}`} className="flex items-center gap-1.5 rounded-full bg-amber-400/15 px-3 py-1.5 text-[11.5px] font-bold text-amber-100 ring-1 ring-amber-300/40">
                        <Crown size={11} /> {name}
                        <small className="text-[9px] text-white/45">{rec.source === "shop" ? "خرید" : "اهدای مدیریت"}</small>
                      </span>
                    ))}
                  </div>
                </>
              )}
            </ACard>

            {/* ————— v44: اهدای امتیاز رپ — سامانهٔ رتبهٔ بازیکن ————— */}
            <ACard icon={Trophy} title="اهدای امتیاز رپ (RAP) — رتبهٔ رسمی بازیکن" tone="sky">
              <FormGrid>
                <AForm label="انتخاب بازیکن">
                  <ASelect value={rapPlayer} onChange={(v) => { setRapPlayer(v); setRapMsg(""); }}>
                    {/* v92: در حالت زنده، فهرست از کاربران واقعی سرور */}
                    {panelPlayers.map((p) => {
                      const acc = rapOf(p.name);
                      return (
                        <option key={p.id} value={p.name}>
                          {p.name} — {fmtNum(acc.rp)} رپ
                        </option>
                      );
                    })}
                  </ASelect>
                </AForm>
                <AForm label="مقدار رپ">
                  <AInput inputMode="numeric" value={rapAmount} onChange={(e) => { setRapAmount(e.target.value); setRapMsg(""); }} dir="ltr" />
                </AForm>
                <AForm label="یادداشت مدیر (دلخواه)" span2>
                  <AInput value={rapNote} placeholder="مثلاً جایزهٔ بهترین بازیکن هفته" onChange={(e) => setRapNote(e.target.value)} />
                </AForm>
              </FormGrid>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {[50, 100, 250, 500, 1000].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => { sfx.click(); setRapAmount(String(v)); setRapMsg(""); }}
                    className={cn(
                      "rounded-full px-3 py-1.5 text-[11.5px] font-bold ring-1 transition active:scale-95",
                      numInput(rapAmount) === v
                        ? "bg-sky-400/20 text-sky-100 ring-sky-300/60"
                        : "bg-white/[0.05] text-white/60 ring-white/10 hover:text-white/85",
                    )}
                  >
                    +{fmtNum(v)} رپ
                  </button>
                ))}
              </div>
              <div className="mt-2 text-[11px] leading-relaxed text-white/45">
                هر برد آنلاین به‌طور خودکار {fmtNum(admin.settings.rapPerWinOnline)} رپ و هر برد آفلاین {fmtNum(admin.settings.rapPerWinOffline)} رپ می‌گیرد (نرخ‌ها در تب «امنیت» قابل تغییر است). بازیکن این دستگاه همین حالا <b className="text-sky-200">{fmtNum(myRap.rp)} رپ</b> دارد ({rapTierOf(myRap.rp)})؛ بازیکن هم نوتیف اهدای رپ می‌گیرد.
              </div>
              {rapMsg && <div className={cn("mt-2 rounded-xl px-3 py-2 text-[12px] ring-1", rapMsg.startsWith("✓") ? "bg-emerald-500/12 text-emerald-200 ring-emerald-400/40" : "bg-rose-500/12 text-rose-200 ring-rose-400/40")}>{rapMsg}</div>}
              {rapLeaderboard().length > 0 && (
                <div className="mt-2 rounded-xl bg-black/30 px-3 py-2">
                  <div className="text-[10.5px] font-bold text-white/45">لِدِربُرد رپ</div>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {rapLeaderboard().map((r, i) => (
                      <span key={r.name} className="rounded-full bg-white/[0.06] px-2 py-1 text-[10.5px] font-bold text-white/70">
                        {fmtNum(i + 1)}. {r.name} · {fmtNum(r.rp)} رپ
                      </span>
                    ))}
                  </div>
                </div>
              )}
              <div className="mt-3">
                <ABtn kind="primary" onClick={grantRapNow}>
                  <Trophy size={14} /> اهدای رپ به بازیکن
                </ABtn>
              </div>
            </ACard>

            <div className="mb-2.5 flex items-center gap-2">
              <span className="relative min-w-0 flex-1">
                <Search size={15} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-white/40" />
                <AInput placeholder="جستجوی نام بازیکن…" value={playerSearch} onChange={(e) => { setPlayerSearch(e.target.value); /* v92: در حالت زنده، جستجو با debounce روی سرور هم اجرا می‌شود */ if (liveMode) setLiveQ(e.target.value); }} className="ps-9" />
              </span>
              <span className="shrink-0 rounded-full bg-violet-500/12 px-3 py-2 text-[11px] font-bold text-violet-200 ring-1 ring-violet-400/30">
                {liveMode ? `${panelPlayers.length} کاربر از جستجوی سرور` : `${filteredPlayers.length} از ${panelPlayers.length} بازیکن`}
              </span>
            </div>
            {/* v92: وضعیت بارگیری/خطای فهرست زندهٔ سرور — پیام صادقانه */}
            {!liveMode && (
              <div className="mb-2 rounded-xl bg-amber-500/10 px-3 py-3 text-[12px] font-bold leading-relaxed text-amber-200 ring-1 ring-amber-400/30">
                حالت محلی — فهرست واقعی بازیکنان (XP، رنک، گلد و…) فقط با اتصال به سرور کلاب بارگیری می‌شود؛ دیگر هیچ دادهٔ ساختگی نمایش داده نمی‌شود.
              </div>
            )}
            {liveMode && liveLoading && <div className="mb-2 rounded-xl bg-white/[0.04] px-3 py-3 text-center text-[12px] text-white/50">در حال دریافت فهرست زندهٔ کاربران از سرور…</div>}
            {liveMode && liveErr && <div className="mb-2 rounded-xl bg-rose-500/10 px-3 py-3 text-center text-[12px] font-bold text-rose-200 ring-1 ring-rose-400/30">{liveErr}</div>}
            <div className="flex flex-col gap-2">
              {filteredPlayers.map((p) => {
                const total = p.wins + p.losses;
                const rate = total ? Math.round((p.wins / total) * 100) : 0;
                const hue = hueOf(p.name);
                const acct = accountOf(admin, p.name);
                const isOwner = p.name === admin.settings.adminName;
                /* v92: ردیف زندهٔ سرور — برای نمایش شناسهٔ تلگرام و دلیل بن */
                const lu = liveMode ? liveById.get(p.id) : null;
                return (
                  <div className={cn("rounded-2xl border p-3", p.status === "banned" ? "border-rose-400/25 bg-rose-500/[0.05] opacity-80" : "border-white/10 bg-black/25")} key={p.id}>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-[14px] font-black text-white" style={{ background: `linear-gradient(150deg, hsl(${hue} 55% 46%), hsl(${(hue + 46) % 360} 60% 28%))` }}>
                        {p.name[0]}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <b className="text-[13.5px] font-bold">{p.name}</b>
                          {/* v40: نشان لول واقعی از XP کنار نام بازیکن */}
                          <LevelBadge level={levelOf(p.xp).level} size="xs" />
                          {/* v59: آیکون سیستمی کنار نام — تاج فقط مالک، اسب/ستاره فقط ناظر، نشان فعال */}
                          <HonorsMark name={p.name} adminOwn={isOwner} size={14} />
                          {isOwner && <PurpleTick size={13} />}
                          {acct && !isOwner && <PurpleTick size={13} />}
                          {acct && <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-bold ring-1", ROLE_CHIP[acct.role])}>{ROLE_LABEL[acct.role]}</span>}
                          {p.vip && <span className="rounded-full bg-amber-400/15 px-1.5 py-0.5 text-[9px] font-black text-amber-200 ring-1 ring-amber-300/40">VIP</span>}
                          {/* v92: شناسهٔ تلگرام برای کاربران تلگرامی — فقط در حالت زنده */}
                          {lu?.tgId ? <em className="rounded-full bg-sky-500/15 px-2 py-0.5 text-[9px] font-bold not-italic text-sky-200 ring-1 ring-sky-400/30" dir="ltr">TG {lu.tgId}</em> : null}
                          <em className="rounded-full bg-white/[0.07] px-2 py-0.5 text-[10px] font-bold not-italic text-white/55">لول {fmtNum(levelOf(p.xp).level)} · {fmtNum(p.xp)} XP</em>
                          {/* v92: دلیل بن واقعی سرور در tooltip نشان داده می‌شود */}
                          <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-bold", STATUS_PILL[p.status].cls)} title={lu?.banned ? `دلیل مسدودی: ${lu.banned.reason}` : undefined}>{STATUS_PILL[p.status].label}</span>
                        </div>
                        <small className="mt-1 block text-[11px] text-white/50">
                          <b dir="ltr" className="text-amber-200">{fmtMG(p.coins)}</b> بمب گلد · W/L <b dir="ltr">{p.wins}/{p.losses}</b> · برد {rate}٪ · آخرین فعالیت {fmtDate(p.lastSeen)}
                        </small>
                        <span className="mt-1.5 block h-1.5 max-w-[180px] overflow-hidden rounded-full bg-white/[0.07]" title={`برد ${rate}٪`}>
                          <i className="block h-full rounded-full bg-linear-to-r from-emerald-400 to-sky-400" style={{ width: `${Math.max(4, rate)}%` }} />
                        </span>
                      </div>
                    </div>
                    <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-white/[0.06] pt-2.5">
                      <ABtn onClick={() => adjustCoins(p.id, 1000)}>+1K</ABtn>
                      <ABtn onClick={() => adjustCoins(p.id, 10000)}>+10K</ABtn>
                      {/* v41: اهدای سریع XP از ردیف بازیکن — پنل درون‌ردیفی همان‌جا باز می‌شود و همان‌جا ثبت */}
                      <ABtn kind={xpRow?.name === p.name ? "primary" : "ok"} onClick={() => { sfx.click(); setXpRow(xpRow?.name === p.name ? null : { id: p.id, name: p.name, amount: 100, msg: "" }); }} title={`اهدای سریع XP به ${p.name}`}>
                        <Zap size={13} /> +XP
                      </ABtn>
                      <ABtn kind={p.status === "muted" ? "ok" : "warn"} onClick={() => setPlayerStatus(p.id, p.status === "muted" ? "active" : "muted")}>
                        {p.status === "muted" ? "وصل چت" : "میوت"}
                      </ABtn>
                      <ABtn kind={p.status === "banned" ? "ok" : "danger"} onClick={() => setPlayerStatus(p.id, p.status === "banned" ? "active" : "banned")}>
                        {p.status === "banned" ? "رفع مسدودی" : "مسدود"}
                      </ABtn>
                      {/* ————— v65: تنظیم دستی اعتبار از ردیف بازیکن ————— */}
                      <ABtn kind={creditRow === p.name ? "primary" : "ghost"} onClick={() => { sfx.click(); setCreditRow(creditRow === p.name ? null : p.name); }} title={`اعتبار ${p.name}: ${creditOf(p.name).score}/110`}>
                        <ShieldCheck size={13} /> اعتبار {creditOf(p.name).score}
                      </ABtn>
                      {allow("grant") && !isOwner && !acct && (
                        <ABtn
                          kind="primary"
                          onClick={() => {
                            sfx.click();
                            setGrantPlayer(p.name);
                            setGrantMsg(null);
                            setTab("access");
                          }}
                          title="اعطای ادمینی به این بازیکن"
                        >
                          <ShieldPlus size={13} /> ادمینی
                        </ABtn>
                      )}
                    </div>
                    {/* v41: پنل اهدای سریع XP — درون همان ردیف، با مقدارهای آماده و ثبت فوری */}
                    {xpRow?.name === p.name && (
                      <div className="xp-quick mt-2.5 rounded-xl border border-amber-300/25 bg-amber-400/[0.06] p-2.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11.5px] font-bold text-amber-100">اهدای سریع XP به {p.name}:</span>
                          {[50, 100, 250, 500].map((v) => (
                            <button
                              key={v}
                              type="button"
                              onClick={() => { sfx.click(); setXpRow({ id: p.id, name: p.name, amount: v, msg: "" }); }}
                              className={cn(
                                "rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 transition active:scale-95",
                                xpRow.amount === v ? "bg-amber-400/25 text-amber-100 ring-amber-300/60" : "bg-white/[0.05] text-white/60 ring-white/10 hover:text-white/85",
                              )}
                            >
                              +{fmtNum(v)}
                            </button>
                          ))}
                          <ABtn kind="primary" onClick={() => quickXp(p.name, xpRow.amount)}>
                            <Zap size={12} /> اهدای فوری
                          </ABtn>
                          <ABtn kind="ghost" onClick={() => { sfx.click(); setXpRow(null); }}>
                            <X size={12} /> بستن
                          </ABtn>
                        </div>
                        {xpRow.msg && <div className="mt-2 rounded-lg bg-emerald-500/12 px-2.5 py-1.5 text-[11.5px] font-bold text-emerald-200 ring-1 ring-emerald-400/40">{xpRow.msg}</div>}
                      </div>
                    )}
                    {/* ————— v65: پنل تنظیم دستی اعتبار — کم/زیاد کردن با دلیل + میوت خودکار در ۸۰ ————— */}
                    {creditRow === p.name && (
                      <div className="xp-quick mt-2.5 rounded-xl border border-emerald-300/25 bg-emerald-400/[0.06] p-2.5" data-testid="credit-row-panel">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11.5px] font-bold text-emerald-100">اعتبار {p.name}: {creditOf(p.name).score}/۱۱۰</span>
                          {[+10, +5, +1, -1, -5, -15].map((v) => (
                            <button
                              key={v}
                              type="button"
                              onClick={() => {
                                const acc = creditAdjust(p.name, v, "تنظیم دستی از پنل مدیریت");
                                if (v < 0) maybeAutoMute(p.name); else creditReleaseMute(p.name);
                                setCreditMsg(v > 0 ? `اعتبار به ${acc.score} رسید (+${fmtNum(v)})` : `اعتبار به ${acc.score} رسید (${fmtNum(v)})`);
                                commit(adminLog(admin, "player", `اعتبار ${p.name} ${v > 0 ? "+" : ""}${v} از پنل — الان ${acc.score}/۱۱۰`));
                              }}
                              className={cn(
                                "rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 transition active:scale-95",
                                v > 0 ? "bg-emerald-400/25 text-emerald-100 ring-emerald-300/60" : "bg-rose-400/25 text-rose-100 ring-rose-300/60",
                              )}
                            >
                              {v > 0 ? `+${fmtNum(v)}` : fmtNum(v)}
                            </button>
                          ))}
                          <ABtn kind="ghost" onClick={() => { sfx.click(); setCreditRow(null); setCreditMsg(""); }}>
                            <X size={12} /> بستن
                          </ABtn>
                        </div>
                        {creditMsg && <div className="mt-2 rounded-lg bg-emerald-500/12 px-2.5 py-1.5 text-[11.5px] font-bold text-emerald-200 ring-1 ring-emerald-400/40">{creditMsg}</div>}
                        <div className="mt-1.5 text-[10.5px] leading-relaxed text-white/45">در ۸۰ یا پایین‌تر، میوت خودکار ۲ تا ۴ ساعت فعال می‌شود؛ افزودن مثبت، میوت فعال را آزاد می‌کند.</div>
                      </div>
                    )}
                  </div>
                );
              })}
              {filteredPlayers.length === 0 && <div className="rounded-xl bg-white/[0.04] px-3 py-4 text-center text-[12px] text-white/45">بازیکنی با این نام پیدا نشد.</div>}
            </div>
          </>
        )}

        {/* ————— تورنومنت ————— */}
        {tab === "tournament" &&
          (() => {
            const active = tour && (tour.status === "lobby" || tour.status === "live");
            const chestHasPrize = !!tour && (tour.chestGold > 0 || tour.chestItems.length > 0 || (tour.chestHealth ?? 0) > 0);
            return (
              <>
                {/* ————— v44: تورنومنت تست — یک لمس، لابی فوری با بلیط ————— */}
                <ACard icon={Play} title="تورنومنت تست — آزمایش سریع براکت" tone="violet">
                  <div className="flex flex-wrap items-center gap-2">
                    <ABtn kind="primary" onClick={createTestTour}>
                      <Play size={13} /> ساخت تورنومنت تست ({tCapacity} نفره)
                    </ABtn>
                    {CAPACITY_OPTIONS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => { sfx.click(); setTCapacity(c); }}
                        className={cn(
                          "h-9 rounded-full px-3.5 text-[11.5px] font-bold transition active:scale-95",
                          tCapacity === c ? "bg-violet-500/30 text-white ring-1 ring-violet-300/60" : "bg-white/[0.06] text-white/60 ring-1 ring-white/10",
                        )}
                      >
                        {fmtNum(c)} نفره
                      </button>
                    ))}
                  </div>
                  <div className="mt-2 text-[11px] leading-relaxed text-white/45">
                    با یک لمس، تورنومنت «تست بمب» با بازی انتخابی زیر ساخته می‌شود: شروع همین حالا، صندوقچهٔ ۲ بمب گلد، بلیط در صفحهٔ اصلی ظاهر می‌شود و ربات‌ها لابی را زنده نگه می‌دارند — برای تست کامل براکت، تماشای زنده و اهدای صندوقچه.
                  </div>
                </ACard>

                <ACard
                  icon={Trophy}
                  title="سیستم تورنومنت باشگاه"
                  side={
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-rose-500/12 px-2 py-1 text-[10px] font-bold text-rose-200 ring-1 ring-rose-400/40">
                      <BotTick size={11} /> بمبات
                      <span className="text-white/45">· دستیار رسمی کلاب</span>
                    </span>
                  }
                >
                  {!active ? (
                    <>
                      <FormGrid>
                        <AForm label="عنوان تورنومنت">
                          <AInput placeholder="مثلاً جام رمضان BombClub" value={tTitle} onChange={(e) => setTTitle(e.target.value.slice(0, 40))} />
                        </AForm>
                        <AForm label="بازی تورنومنت">
                          <ASelect value={tGame} onChange={(v) => setTGame(v as TourGame)}>
                            {TOUR_GAMES.map((g) => (
                              <option key={g.id} value={g.id}>
                                {g.label}
                              </option>
                            ))}
                          </ASelect>
                        </AForm>
                      </FormGrid>
                      <div className="mt-2.5 text-[11px] font-bold text-white/60">ظرفیت عضویت (قابل تغییر تا شروع)</div>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {CAPACITY_OPTIONS.map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => {
                              sfx.click();
                              setTCapacity(c);
                            }}
                            className={cn(
                              "h-9 rounded-full px-4 text-[12px] font-bold transition active:scale-95",
                              tCapacity === c ? "bg-linear-to-b from-violet-500 to-indigo-600 text-white" : "bg-white/[0.06] text-white/60 ring-1 ring-white/10 hover:text-white/85",
                            )}
                          >
                            {fmtNum(c)} نفره
                          </button>
                        ))}
                      </div>
                      <div className="mt-3 text-[11px] font-bold text-white/60">زمان شروع (به‌دلخواه مدیر)</div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2">
                        <AInput dir="ltr" type="datetime-local" value={tWhen} onChange={(e) => setTWhen(e.target.value)} className="w-[210px]" />
                        {[
                          { l: "+۳۰ دقیقه", ms: 30 * 60000 },
                          { l: "+۱ ساعت", ms: 3600000 },
                          { l: "+۲۴ ساعت", ms: 24 * 3600000 },
                        ].map((q) => (
                          <ABtn
                            key={q.l}
                            onClick={() => {
                              const d = new Date(Date.now() + q.ms);
                              d.setSeconds(0, 0);
                              const pad = (n: number) => String(n).padStart(2, "0");
                              setTWhen(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`);
                              sfx.click();
                            }}
                          >
                            {q.l}
                          </ABtn>
                        ))}
                      </div>
                      <div className="mt-3">
                        <ABtn kind="primary" onClick={createTournament}>
                          <Trophy size={14} /> ساخت تورنومنت و باز کردن لابی
                        </ABtn>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={cn("rounded-full px-2.5 py-1 text-[11px] font-bold", tour?.status === "lobby" ? "bg-emerald-500/15 text-emerald-200 ring-1 ring-emerald-400/40" : "bg-rose-500/15 text-rose-200 ring-1 ring-rose-400/40")}>
                          {tour?.status === "lobby" ? "لابی باز است" : "در حال رقابت"}
                        </span>
                        <b className="text-[14px]">{tour?.title}</b>
                        <small className="text-[11px] text-white/50">{TOUR_GAMES.find((g) => g.id === tour?.game)?.label}</small>
                        <small className="text-[11px] tabular-nums text-white/50" dir="ltr">
                          {tour?.participants.length}/{tour?.capacity} نفر
                        </small>
                        <small className="text-[11px] text-white/50">{tour?.status === "live" ? roundName(tour.capacity, tour.round) : `شروع: ${fmtDate(tour.startsAt)}`}</small>
                      </div>
                      {tour?.status === "lobby" && (
                        <div className="mt-2 flex flex-wrap items-center gap-2 rounded-xl bg-black/30 px-3 py-2">
                          <span className="inline-flex items-center gap-1.5 text-[12px] font-bold text-emerald-200">
                            <i className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-300" />
                            شروع در <b dir="ltr" className="tabular-nums">{countdownOf(tour.startsAt, now)}</b>
                          </span>
                          <span className="text-[11px] text-white/45">ساعت {new Date(tour.startsAt).toLocaleTimeString("fa-IR-u-nu-latn", { hour: "2-digit", minute: "2-digit" })}</span>
                        </div>
                      )}
                      <div className="mt-3">
                        <div className="flex items-center justify-between text-[11px] text-white/55">
                          <span>ظرفیت لابی</span>
                          <span>
                            <b dir="ltr">{tour?.participants.length ?? 0}</b> از {tour?.capacity ?? 0} نفر
                          </span>
                        </div>
                        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-black/40">
                          <i className="block h-full rounded-full bg-linear-to-r from-violet-400 to-sky-400" style={{ width: `${Math.min(100, Math.round(((tour?.participants.length ?? 0) / Math.max(1, tour?.capacity ?? 1)) * 100))}%` }} />
                        </div>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <ABtn kind="primary" onClick={startTourNow}>
                          <Play size={13} /> شروع فوری
                        </ABtn>
                        <ABtn kind="danger" onClick={cancelTournament}>
                          <Trash2 size={13} /> لغو تورنومنت
                        </ABtn>
                      </div>
                      <div className="mt-3 border-t border-white/[0.06] pt-3">
                        <div className="text-[11px] font-bold text-white/60">ظرفیت لابی (تا لحظهٔ شروع قابل جابه‌جایی است)</div>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {CAPACITY_OPTIONS.map((c) => (
                            <button
                              key={c}
                              type="button"
                              onClick={() => {
                                sfx.click();
                                if (tour) commitTour(resizeLobby(tour, c), `ظرفیت تورنومنت «${tour.title}» به ${c} نفر تغییر کرد`);
                              }}
                              className={cn(
                                "h-9 rounded-full px-4 text-[12px] font-bold transition active:scale-95",
                                tour?.capacity === c ? "bg-linear-to-b from-violet-500 to-indigo-600 text-white" : "bg-white/[0.06] text-white/60 ring-1 ring-white/10",
                              )}
                            >
                              {fmtNum(c)} نفره
                            </button>
                          ))}
                        </div>
                        <div className="mt-3 flex flex-wrap items-end gap-2">
                          <AForm label="تغییر زمان شروع">
                            <AInput dir="ltr" type="datetime-local" value={tWhen} onChange={(e) => setTWhen(e.target.value)} className="w-[210px]" />
                          </AForm>
                          <ABtn
                            kind="ok"
                            onClick={() => {
                              if (!tour) return;
                              const ts = new Date(tWhen).getTime();
                              if (!Number.isFinite(ts)) return;
                              commitTour({ ...tour, startsAt: Math.max(Date.now(), ts) }, `زمان شروع تورنومنت «${tour.title}» به ${fmtDate(Math.max(Date.now(), ts))} تغییر کرد`);
                              setTMsg("زمان شروع تورنومنت به‌روزرسانی شد ✓");
                            }}
                          >
                            <Check size={13} /> اعمال
                          </ABtn>
                        </div>
                      </div>
                    </>
                  )}
                  {tMsg && <div className="mt-2.5 rounded-xl bg-emerald-500/12 px-3 py-2 text-[12px] text-emerald-200 ring-1 ring-emerald-400/40">{tMsg}</div>}
                  <div className="mt-2.5 text-[11px] leading-relaxed text-white/45">
                    وقتی تورنومنت ساخته شود، در صفحهٔ اصلی بازی یک <b className="text-white/70">بلیط</b> ظاهر می‌شود؛ ورود به لابی فقط با بلیط امکان‌پذیر است. ظرفیت و زمان شروع تا لحظهٔ شروع قابل تغییر است و صندوقچهٔ جایزه فقط در دسترس مدیر است.
                  </div>
                </ACard>

                {tour && active && (
                  <ACard icon={Gift} title="صندوقچهٔ جایزهٔ تورنومنت" tone="gold" side={<small className="inline-flex shrink-0 items-center gap-1 text-[10.5px] text-white/45"><Lock size={11} /> فقط مدیر دسترسی دارد</small>}>
                    <div className="mb-3 flex flex-wrap items-center gap-2 rounded-2xl bg-black/30 px-3.5 py-3">
                      <b className="text-[20px] font-black tabular-nums text-amber-200" dir="ltr">
                        {fmtMG(tour.chestGold)}
                      </b>
                      <span className="text-[12px] text-white/60">بمب گلد ({fmtToman(bombToToman(tour.chestGold))})</span>
                      <em className="rounded-full bg-white/[0.07] px-2 py-0.5 text-[10.5px] font-bold not-italic text-white/60">+ {tour.chestItems.length} قلم فروشگاه</em>
                      {(tour.chestHealth ?? 0) > 0 && (
                        <em className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10.5px] font-bold not-italic text-emerald-200 ring-1 ring-emerald-400/40" dir="ltr">+ {tour.chestHealth} ⚡</em>
                      )}
                    </div>
                    <FormGrid>
                      <AForm label="واریز بمب گلد به صندوقچه">
                        <div className="flex gap-2">
                          <AInput inputMode="decimal" value={chestInput} onChange={(e) => setChestInput(mgInput(e.target.value))} dir="ltr" />
                          <ABtn kind="primary" onClick={depositChest}>
                            <Coins size={13} /> واریز
                          </ABtn>
                        </div>
                      </AForm>
                      <AForm label="واریز انرژی سلامت به صندوقچه — واحد">
                        <div className="flex gap-2">
                          <AInput inputMode="numeric" value={chestHealthInput} onChange={(e) => setChestHealthInput(e.target.value.replace(/[^0-9]/g, ""))} dir="ltr" />
                          <ABtn kind="primary" onClick={depositChestHealth}>
                            <Zap size={13} /> واریز
                          </ABtn>
                        </div>
                      </AForm>
                      <AForm label="افزودن قلم جایزه">
                        <div className="flex gap-2">
                          <ASelect value={chestItem} onChange={setChestItem} className="min-w-0 flex-1">
                            <option value="">— انتخاب قلم فروشگاه —</option>
                            {STORE_ITEMS.map((it) => (
                              <option key={it.id} value={it.id}>
                                {it.name} ({KIND_FA[it.kind]})
                              </option>
                            ))}
                          </ASelect>
                          <ABtn onClick={addChestItem}>
                            <Plus size={13} /> افزودن
                          </ABtn>
                        </div>
                      </AForm>
                    </FormGrid>
                    {tour.chestItems.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {tour.chestItems.map((id) => {
                          const it = STORE_ITEMS.find((x) => x.id === id);
                          return (
                            <span key={id} className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.07] py-1 pe-1.5 ps-3 text-[11.5px] font-semibold text-white/80 ring-1 ring-white/10">
                              {it?.name ?? id}
                              <button type="button" onClick={() => removeChestItem(id)} aria-label="حذف قلم" className="grid h-5 w-5 place-items-center rounded-full bg-rose-500/20 text-rose-200 transition active:scale-90">
                                <X size={11} />
                              </button>
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </ACard>
                )}

                {tour && (active || tour.status === "finished") && (
                  <ACard icon={Trophy} title="اهداء صندوقچه به بازیکن برنده" tone="gold">
                    <div className="flex flex-wrap items-end gap-2">
                      <AForm label="بازیکن برنده" span2>
                        <ASelect value={awardTo} onChange={setAwardTo}>
                          <option value="">{tour.winner ? `برندهٔ براکت: ${tour.winner}` : "— انتخاب بازیکن برنده —"}</option>
                          {tour.participants.map((p, i) => (
                            <option key={`${p.name}-${i}`} value={p.name}>
                              {p.name}
                              {p.you ? " (شما)" : ""}
                              {p.outIn !== undefined ? " — حذف‌شده" : ""}
                            </option>
                          ))}
                        </ASelect>
                      </AForm>
                    </div>
                    <div className="mt-2.5">
                      <ABtn kind="primary" disabled={!chestHasPrize} onClick={awardChestTo}>
                        <Gift size={14} /> اهداء صندوقچه
                      </ABtn>
                    </div>
                    {!chestHasPrize && <div className="mt-2 text-[11px] text-white/45">صندوقچه خالی است — اول بمب گلد یا قلم جایزه واریز کنید.</div>}
                  </ACard>
                )}

                {tour && active && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <ACard icon={Users} title={`بازیکنان لابی (${tour.participants.length}/${tour.capacity})`} tone="violet">
                      {tour.participants.length === 0 ? (
                        <div className="text-[12px] text-white/45">هنوز کسی با بلیط وارد لابی نشده است.</div>
                      ) : (
                        tour.participants.map((p, i) => {
                          const hue = hueOf(p.name);
                          return (
                            <div className="flex items-center gap-2.5 border-b border-white/[0.06] py-2 last:border-0" key={`${p.name}-${i}`}>
                              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-[12px] font-black text-white" style={{ background: `linear-gradient(150deg, hsl(${hue} 55% 46%), hsl(${(hue + 46) % 360} 60% 28%))` }}>
                                {p.name[0]}
                              </span>
                              <span className="min-w-0 flex-1 truncate text-[12.5px] font-semibold">
                                {p.name}
                                {p.you ? " (بازیکن این مرورگر)" : ""}
                              </span>
                              <small className="shrink-0 text-[10.5px] text-white/40">
                                {p.bot ? "ربات" : "واقعی"}
                                {p.outIn !== undefined ? ` · حذف در دور ${p.outIn + 1}` : ""}
                              </small>
                            </div>
                          );
                        })
                      )}
                    </ACard>
                    <ACard icon={ShieldAlert} title={<span className="inline-flex items-center gap-1.5"><BotTick size={13} /> رخدادنامهٔ تورنومنت</span>} tone="rose">
                      {tour.feed.length === 0 ? (
                        <div className="text-[12px] text-white/45">هنوز رخدادی ثبت نشده — با شروع رقابت، رخدادها این‌جا می‌آیند.</div>
                      ) : (
                        [...tour.feed]
                          .reverse()
                          .slice(0, 6)
                          .map((f) => (
                            <div className="flex items-start gap-2 border-b border-white/[0.06] py-2 last:border-0" key={f.id}>
                              <BotTick size={12} />
                              <span className="min-w-0 flex-1 text-[11.5px] leading-snug text-white/70">{f.text}</span>
                              <small className="shrink-0 text-[10px] tabular-nums text-white/35" dir="ltr">
                                {new Date(f.ts).toLocaleTimeString("fa-IR-u-nu-latn", { hour: "2-digit", minute: "2-digit" })}
                              </small>
                            </div>
                          ))
                      )}
                    </ACard>
                  </div>
                )}

                {tour && tour.status === "finished" && (
                  <ACard icon={Trophy} title={`تورنومنت «${tour.title}» — پایان‌یافته`} tone="gold">
                    <div className="mb-2.5 flex items-center gap-2.5 rounded-2xl bg-amber-400/10 px-3.5 py-3 ring-1 ring-amber-300/30">
                      <span className="grid h-10 w-10 place-items-center rounded-2xl bg-linear-to-b from-amber-300 to-orange-500 text-amber-950">
                        <Trophy size={20} />
                      </span>
                      <span className="text-[12.5px] text-white/60">قهرمان:</span>
                      <b className="text-[15px] font-extrabold text-amber-200">{tour.winner ?? "—"}</b>
                    </div>
                    <div className="flex items-center justify-between border-b border-white/[0.06] py-2 text-[12px]">
                      <span className="text-white/60">صندوقچهٔ اهداءشده</span>
                      <b className="tabular-nums text-amber-200" dir="ltr">{fmtMG(tour.chestAwarded ?? tour.chestGold)} MG</b>
                    </div>
                    <div className="flex items-center justify-between py-2 text-[12px]">
                      <span className="text-white/60">تالار افتخارات</span>
                      <b className={fame.some((f) => f.id === tour.id) ? "text-emerald-300" : "text-white/50"}>{fame.some((f) => f.id === tour.id) ? "ثبت شد ✓" : "در انتظار ثبت"}</b>
                    </div>
                    <div className="mt-2">
                      <ABtn kind="danger" onClick={() => { commitTour(null, `بایگانی تورنومنت «${tour.title}» پاک شد`); }}>
                        <Trash2 size={13} /> پاک‌سازی و ساخت تورنومنت جدید
                      </ABtn>
                    </div>
                  </ACard>
                )}

                <ACard icon={Trophy} title="تالار افتخارات باشگاه" tone="gold">
                  {fame.length === 0 ? (
                    <div className="text-[12px] text-white/45">هنوز قهرمانی ثبت نشده.</div>
                  ) : (
                    <>
                      <div className="flex items-center justify-between border-b border-white/[0.06] py-2 text-[12px]">
                        <span className="text-white/60">قهرمانی‌های ثبت‌شده</span>
                        <b className="tabular-nums" dir="ltr">{fame.length}</b>
                      </div>
                      <div className="flex items-center justify-between border-b border-white/[0.06] py-2 text-[12px]">
                        <span className="text-white/60">آخرین قهرمان</span>
                        <b>{fame[0].champion} · {fmtMG(fame[0].gold)} MG</b>
                      </div>
                      <div className="mt-1 flex flex-col gap-1.5">
                        {fame.slice(0, 6).map((f, i) => (
                          <div key={f.id} className="flex flex-wrap items-center gap-2 rounded-xl bg-white/[0.04] px-3 py-2">
                            <span className={cn("grid h-7 w-7 shrink-0 place-items-center rounded-full text-[12px] font-black", i === 0 ? "bg-amber-400/20 text-amber-200 ring-1 ring-amber-300/40" : i === 1 ? "bg-slate-300/15 text-slate-200 ring-1 ring-slate-300/30" : i === 2 ? "bg-orange-500/15 text-orange-200 ring-1 ring-orange-400/30" : "bg-white/[0.06] text-white/50")}>
                              {i + 1}
                            </span>
                            <b className="text-[13px]">{f.champion}</b>
                            <small className="min-w-0 flex-1 truncate text-[10.5px] text-white/45">{f.title}</small>
                            <em className="shrink-0 text-[12px] font-bold tabular-nums not-italic text-amber-200" dir="ltr">{fmtMG(f.gold)} MG</em>
                            <small className="shrink-0 text-[10px] text-white/35">{fmtDate(f.ts)}</small>
                          </div>
                        ))}
                      </div>
                      <div className="mt-2.5">
                        <ABtn kind="danger" onClick={() => { saveFame([]); onChangeTour(tour); setTMsg("تالار افتخارات پاک‌سازی شد"); }} title="پاک‌سازی کامل تالار افتخارات (بدون بازگشت)">
                          <Trash2 size={13} /> پاک‌سازی تالار افتخارات
                        </ABtn>
                      </div>
                    </>
                  )}
                </ACard>
              </>
            );
          })()}

        {/* ————— کیف پول ————— */}
        {tab === "wallet" && (
          <>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              <KPI label="کل شارژ تأییدشده" value={<span dir="ltr">{fmtM(stats.revenueCoins)}</span>} sub={`${fmtMG(stats.revenueCoins)} بمب گلد`} tone="gold" />
              <KPI
                label="در انتظار تأیید"
                value={liveMode ? (liveDepsLoading ? "…" : liveDeps.filter((d) => d.status === "pending").length) : stats.pending}
                sub={liveMode ? "رسید سرور" : "تراکنش"}
                tone="amber"
              />
              <KPI label="حداقل واریز کارت‌به‌کارت" value={<span dir="ltr">{fmtToman(admin.settings.minDepositToman)}</span>} sub="تومان" tone="sky" />
            </div>

            {/* ————— v95: رسیدهای شارژ کاربران روی سرور — تنها راه افزودن گلد کاربر در حالت زنده ————— */}
            {liveMode && (
              <ACard icon={Wallet} title="رسیدهای شارژ کاربران (سرور) — تأیید ادمین" tone="gold" side={
                <button
                  type="button"
                  onClick={() => { sfx.click(); void refreshLiveDeps(); }}
                  className="glass-lite flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[11px] font-bold text-white/70 transition active:scale-95"
                >
                  <RefreshCcw size={12} /> بازبینی
                </button>
              }>
                <div className="mb-2 text-[11px] leading-relaxed text-white/50">
                  گلد کاربران فقط از همین کارت اضافه می‌شود: کاربر رسید کارت‌به‌کارت/ترون را در کیف پول ثبت می‌کند، این‌جا می‌آید و با «تأیید» بمب گلد واقعاً روی سرور به حسابش اضافه می‌شود؛ با «رد» چیزی اضافه نمی‌شود. تا قبل از تأیید، هیچ گلدی به حساب کاربر نمی‌رود.
                </div>
                {liveDepsLoading && <div className="rounded-xl bg-white/[0.04] px-3 py-3 text-center text-[12px] text-white/50">در حال دریافت رسیدها از سرور…</div>}
                {liveDepsErr && (
                  <div className="rounded-xl bg-rose-500/12 px-3 py-2.5 text-[12px] font-bold text-rose-200 ring-1 ring-rose-400/40">
                    {liveDepsErr}
                    <button type="button" onClick={() => { sfx.click(); void refreshLiveDeps(); }} className="ms-2 rounded-lg bg-white/10 px-2 py-1 text-[11px] font-bold text-white/80">تلاش مجدد</button>
                  </div>
                )}
                {!liveDepsLoading && !liveDepsErr && liveDeps.length === 0 && (
                  <div className="rounded-xl bg-white/[0.04] px-3 py-4 text-center text-[12px] text-white/45">هنوز رسیدی ثبت نشده است — کاربران از «شارژ کیف پول» در پروفایل رسیدشان را ثبت می‌کنند.</div>
                )}
                <div className="flex flex-col gap-2">
                  {liveDeps.map((d) => (
                    <div key={d.id} className="rounded-2xl border border-white/10 bg-black/25 p-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-xl text-[10px] font-black", d.currency === "CARD" ? "bg-sky-500/15 text-sky-200 ring-1 ring-sky-400/40" : "bg-rose-500/15 text-rose-200 ring-1 ring-rose-400/40")}>
                          {d.currency === "CARD" ? "کارت" : "TRX"}
                        </span>
                        <div className="min-w-0 flex-1">
                          <b className="block truncate text-[13px]">
                            {d.userName} · <bdi dir="ltr">{d.currency === "CARD" ? `${d.payAmount.toLocaleString("en-US")} تومان` : `${d.payAmount} TRX`}</bdi> · +{fmtMG(d.coins)} بمب گلد
                          </b>
                          <small className="mt-0.5 block truncate text-[10.5px] text-white/45">
                            کد پیگیری: <bdi dir="ltr">{d.ref || "—"}</bdi> · {fmtDate(d.ts)}{d.userCoins !== undefined ? ` · موجودی فعلی: ${fmtMG(d.userCoins)} MG` : ""}
                          </small>
                        </div>
                        <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-bold", d.status === "pending" ? TX_STATUS.pending.cls : d.status === "approved" ? TX_STATUS.approved.cls : TX_STATUS.rejected.cls)}>
                          {d.status === "pending" ? TX_STATUS.pending.label : d.status === "approved" ? TX_STATUS.approved.label : TX_STATUS.rejected.label}
                        </span>
                        {d.status === "pending" && (
                          <div className="flex shrink-0 gap-1.5">
                            <ABtn kind="ok" onClick={() => { sfx.click(); void resolveLiveDep(d.id, true); }}>
                              <Check size={13} /> تأیید و واریز گلد
                            </ABtn>
                            <ABtn kind="danger" onClick={() => { sfx.click(); void resolveLiveDep(d.id, false); }}>
                              <X size={13} /> رد
                            </ABtn>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </ACard>
            )}

            <ACard icon={Plus} title="شارژ و کسر دستی حساب بازیکن" tone="violet">
              {/* v38: انتخاب نوع عملیات — شارژ (افزایش) یا کسر (کم کردن از حساب) */}
              <div className="mb-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => { sfx.click(); setChargeMode("add"); setChargeMsg(""); setChargeConfirm(null); }}
                  className={cn(
                    "flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-[12.5px] font-bold transition",
                    chargeMode === "add"
                      ? "bg-emerald-500/18 text-emerald-200 ring-1 ring-emerald-400/50"
                      : "bg-white/[0.05] text-white/55 ring-1 ring-white/10 hover:text-white/80",
                  )}
                >
                  <Plus size={14} /> شارژ حساب (افزایش)
                </button>
                <button
                  type="button"
                  onClick={() => { sfx.click(); setChargeMode("deduct"); setChargeMsg(""); setChargeConfirm(null); }}
                  className={cn(
                    "flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-[12.5px] font-bold transition",
                    chargeMode === "deduct"
                      ? "bg-rose-500/18 text-rose-200 ring-1 ring-rose-400/50"
                      : "bg-white/[0.05] text-white/55 ring-1 ring-white/10 hover:text-white/80",
                  )}
                >
                  <X size={14} /> کسر از حساب (کم کردن)
                </button>
              </div>
              <FormGrid>
                <AForm label="انتخاب بازیکن">
                  <ASelect value={chargePlayer} onChange={(v) => { setChargePlayer(v); setChargeMsg(""); setChargeConfirm(null); }}>
                    {/* v95: در حالت زنده فهرست واقعی کاربران سرور — دیگر لیست کهنهٔ محلی */}
                    {panelPlayers.map((p) => (
                      <option key={p.id} value={p.name}>
                        {p.name} ({fmtMG(p.coins)} MG)
                      </option>
                    ))}
                  </ASelect>
                </AForm>
                <AForm label={chargeMode === "add" ? "مبلغ شارژ (بمب گلد)" : "مبلغ کسر (بمب گلد)"}>
                  <AInput inputMode="numeric" value={chargeAmount} onChange={(e) => { setChargeAmount(e.target.value); setChargeMsg(""); setChargeConfirm(null); }} dir="ltr" />
                </AForm>
                <AForm label="یادداشت مدیر" span2>
                  <AInput value={chargeNote} placeholder="مثلاً رسید کارت‌به‌کارت ۲٬۵۰۰٬۰۰۰ تومانی" onChange={(e) => setChargeNote(e.target.value)} />
                </AForm>
              </FormGrid>
              <div className="mt-2 text-[11px] leading-relaxed text-white/45">
                {numInput(chargeAmount) > 0
                  ? `${fmtMG(numInput(chargeAmount))} بمب گلد = ${fmtToman(bombToToman(numInput(chargeAmount)))} · عملیات بعد از تاییدیه ثبت می‌شود · اگر نام بازیکن با بازیکن همین دستگاه یکی باشد، کیف پول او هم به‌روز می‌شود.`
                  : "عملیات پس از تاییدیه ثبت و در تراکنش‌ها با برچسب «دستی» ذخیره می‌شود."}
              </div>
              {chargeMsg && <div className={cn("mt-2 rounded-xl px-3 py-2 text-[12px] ring-1", chargeMsg.startsWith("✓") ? "bg-emerald-500/12 text-emerald-200 ring-emerald-400/40" : "bg-rose-500/12 text-rose-200 ring-rose-400/40")}>{chargeMsg}</div>}

              {/* ————— v38: تاییدیهٔ دو مرحله‌ای — مدیر قبل از ثبت، دقیقاً می‌بیند چه اتفاقی می‌افتد ————— */}
              {chargeConfirm ? (
                <div className="confirm-card mt-3">
                  <div className="mb-1 flex items-center gap-2 text-[13px] font-extrabold text-violet-200">
                    <ShieldCheck size={15} />
                    {chargeConfirm.mode === "add" ? "تاییدیهٔ شارژ دستی" : "تاییدیهٔ کسر از حساب"}
                  </div>
                  <div className="cf-row"><span className="k">بازیکن:</span><span className="v">{chargeConfirm.player}</span></div>
                  <div className="cf-row"><span className="k">نوع عملیات:</span><span className="v" style={{ color: chargeConfirm.mode === "add" ? "#86efac" : "#fca5a5" }}>{chargeConfirm.mode === "add" ? `افزایش ${fmtMG(chargeConfirm.amount)} بمب گلد` : `کسر ${fmtMG(chargeConfirm.amount)} بمب گلد`}</span></div>
                  <div className="cf-row"><span className="k">موجودی فعلی:</span><span className="v">{fmtMG(chargeConfirm.balance)} بمب گلد</span></div>
                  <div className="cf-row"><span className="k">موجودی پس از ثبت:</span><span className="v">{fmtMG(chargeConfirm.mode === "add" ? chargeConfirm.balance + chargeConfirm.amount : chargeConfirm.balance - chargeConfirm.amount)} بمب گلد</span></div>
                  <div className="cf-row"><span className="k">معادل تومان:</span><span className="v">{fmtToman(bombToToman(chargeConfirm.amount))}</span></div>
                  {chargeConfirm.note && <div className="cf-row"><span className="k">یادداشت:</span><span className="v">{chargeConfirm.note}</span></div>}
                  <div className="cf-warn">
                    {chargeConfirm.mode === "add"
                      ? "با ثبت، مبلغ بلافاصله به حساب بازیکن اضافه می‌شود و در تراکنش‌ها با برچسب «دستی» ثبت می‌شود. بازیکن هم نوتیف دریافت می‌کند."
                      : "با ثبت، مبلغ بلافاصله از حساب بازیکن کم می‌شود و بازیکن نوتیف دریافت می‌کند. این عملیات قابل بازگشت خودکار نیست — دوباره چک کنید."}
                  </div>
                  <div className="mt-3 flex gap-2">
                    <ABtn kind="primary" onClick={runCharge}>
                      <Check size={14} /> تایید و ثبت نهایی
                    </ABtn>
                    <ABtn kind="ghost" onClick={() => { setChargeConfirm(null); sfx.click(); }}>
                      <X size={14} /> انصراف
                    </ABtn>
                  </div>
                </div>
              ) : (
                <div className="mt-3">
                  <ABtn kind={chargeMode === "add" ? "primary" : "danger"} onClick={requestCharge}>
                    {chargeMode === "add" ? (<><Check size={14} /> ثبت شارژ دستی — نمایش تاییدیه</>) : (<><X size={14} /> ثبت کسر از حساب — نمایش تاییدیه</>)}
                  </ABtn>
                </div>
              )}
            </ACard>

            {/* v95: فهرست محلی تراکنش‌ها فقط در حالت آفلاین — در حالت زنده رسیدهای سرور بالای صفحه است */}
            {!liveMode && (
              <ACard icon={Wallet} title="مدیریت تراکنش‌های کارت‌به‌کارت و ترون (محلی)" tone="gold">
              <div className="flex flex-col gap-2">
                {admin.txs.length === 0 && (
                  <div className="rounded-xl bg-white/[0.04] px-3 py-4 text-center text-[12px] text-white/45">هنوز تراکنشی ثبت نشده است.</div>
                )}
                {admin.txs.map((t) => {
                  const st = TX_STATUS[t.status];
                  return (
                    <div key={t.id} className="rounded-2xl border border-white/10 bg-black/25 p-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-xl text-[10px] font-black", t.currency === "CARD" ? "bg-sky-500/15 text-sky-200 ring-1 ring-sky-400/40" : t.currency === "TRX" ? "bg-rose-500/15 text-rose-200 ring-1 ring-rose-400/40" : "bg-amber-400/15 text-amber-200 ring-1 ring-amber-300/40")}>
                          {t.currency === "MG" ? "MG" : t.currency === "CARD" ? "کارت" : "TRX"}
                        </span>
                        <div className="min-w-0 flex-1">
                          <b className="block truncate text-[13px]">
                            {t.player} · <bdi dir="ltr">{t.currency === "MG" ? `${fmtMG(t.payAmount)} بمب گلد` : t.currency === "CARD" ? `${t.payAmount.toLocaleString("en-US")} تومان` : `${t.payAmount} TRX`}</bdi>
                          </b>
                          <small className="mt-0.5 block truncate text-[10.5px] text-white/45">
                            {t.manual ? <span className="rounded-full bg-violet-500/15 px-1.5 py-0.5 font-bold text-violet-200">دستی</span> : <bdi dir="ltr">{t.hash}</bdi>} · {fmtDate(t.ts)} · +{fmtMG(t.coins)} بمب گلد{t.note ? ` · ${t.note}` : ""}
                          </small>
                        </div>
                        <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-bold", st.cls)}>{st.label}</span>
                        {t.status === "pending" && (
                          <div className="flex shrink-0 gap-1.5">
                            <ABtn kind="ok" onClick={() => resolveTx(t.id, "approved")}>
                              <Check size={13} /> تأیید
                            </ABtn>
                            <ABtn kind="danger" onClick={() => resolveTx(t.id, "rejected")}>
                              <X size={13} /> رد
                            </ABtn>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              </ACard>
            )}
          </>
        )}

        {/* ————— قیمت فروشگاه ————— */}
        {tab === "store" && (
          <>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              <KPI label="اقلام فروشگاه" value={STORE_ITEMS.length} sub="در ۸ دسته" tone="sky" />
              <KPI label="قیمت‌های تغییر‌یافته" value={Object.keys(admin.storePrices).length} sub="از پیش‌فرض کاتالوگ" tone="violet" />
              <KPI label="قیمت هر بمب گلد" value={<span dir="ltr">{fmtNum(admin.settings.bombGoldToman)}</span>} sub="تومان" tone="gold" />
              <KPI label="وضعیت فروشگاه" value={<span style={{ color: admin.settings.storeEnabled ? "#8be0a4" : "#ffb3a3" }}>{admin.settings.storeEnabled ? "باز" : "بسته"}</span>} sub="کلید خاموش/روشن" tone="emerald" />
              <KPI label="دسته‌های بسته‌شده" value={Object.values(admin.settings.storeKindOff || {}).filter(Boolean).length} sub="از ۸ دستهٔ فروشگاه" tone={Object.values(admin.settings.storeKindOff || {}).some(Boolean) ? "rose" : "emerald"} />
              <KPI label="بسته‌های ویژه" value={STORE_ITEMS.filter((i) => i.kind === "pack").length} sub="شارژ + بمب گلد هدیه" tone="gold" />
            </div>

            {/* ————— v55: مدیریت دسته‌های فروشگاه — خاموش/روشن هر دسته ————— */}
            <ACard icon={ShoppingBag} title="مدیریت دسته‌های فروشگاه — باز و بسته کردن هر دسته" tone="violet">
              <div className="mb-2.5 rounded-xl bg-white/[0.04] px-3 py-2 text-[11px] leading-relaxed text-white/50">
                هر دسته را جداگانه باز یا بسته کنید؛ دستهٔ بسته در فروشگاه بازیکنان با نشان «دسته بسته است» خاکستری می‌شود و باز شدنش قفل است. مدال فروشگاه کل در همین تب (وضعیت فروشگاه) بالای صفحه کنترل می‌شود.
              </div>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {(["table", "deck", "pack", "background", "board", "checkers", "dice", "health"] as StoreKind[]).map((kind) => {
                  const items = STORE_ITEMS.filter((i) => i.kind === kind);
                  const off = !!admin.settings.storeKindOff?.[kind];
                  return (
                    <div key={kind} className={cn("flex items-center justify-between rounded-xl px-3 py-2.5", off ? "bg-rose-500/[0.08] ring-1 ring-rose-300/25" : "bg-white/[0.04]")}>
                      <span className="text-[12.5px] font-semibold">
                        {KIND_FA[kind]}
                        <small className="ms-2 text-[10.5px] font-medium text-white/40">{items.length} قلم — {off ? "بسته" : "باز"}</small>
                      </span>
                      <Toggle
                        checked={!off}
                        onChange={(v) => {
                          const nextOff = { ...(admin.settings.storeKindOff || {}) };
                          if (v) delete nextOff[kind];
                          else nextOff[kind] = true;
                          updateSetting("storeKindOff", nextOff);
                          logIt({ ...admin, settings: { ...admin.settings, storeKindOff: nextOff } }, "player", v ? `دستهٔ «${KIND_FA[kind]}» فروشگاه باز شد` : `دستهٔ «${KIND_FA[kind]}» فروشگاه بسته شد`);
                          sfx.click();
                        }}
                      />
                    </div>
                  );
                })}
              </div>
            </ACard>

            <ACard icon={ShoppingBag} title="مدیریت قیمت فروشگاه — همهٔ اقلام" tone="sky">
              <div className="mb-2.5 rounded-xl bg-white/[0.04] px-3 py-2 text-[11px] leading-relaxed text-white/50">
                قیمت هر قلم را با بمب گلد تعیین کنید؛ بلافاصله در فروشگاه بازیکنان اعمال می‌شود. مقدار ۰ یعنی رایگان. معادل تومان هر قیمت بر اساس «قیمت هر بمب گلد» در تب تنظیمات حساب می‌شود. بسته‌های انرژی سلامت در تب «سلامت و تخفیف» و با قیمت واحد تنظیم می‌شوند؛ تخفیف سراسری هم روی همهٔ قیمت‌ها اعمال می‌شود.
              </div>
              {(["table", "deck", "pack", "background", "checkers", "dice", "board"] as StoreKind[]).map((kind) => {
                const items = STORE_ITEMS.filter((i) => i.kind === kind);
                const overridden = items.filter((i) => admin.storePrices[i.id] !== undefined).length;
                const KIcon = kind === "table" ? Crown : kind === "background" ? Palette : kind === "deck" ? Gem : kind === "pack" ? Gift : Dices;
                return (
                  <div className="mb-2.5 rounded-2xl border border-white/[0.08] bg-black/20 p-3 last:mb-0" key={kind}>
                    <div className="mb-2.5 flex items-center gap-2 text-[13px] font-bold">
                      <span className={cn("grid h-7 w-7 place-items-center rounded-lg", TONE[kind === "table" ? "gold" : kind === "background" ? "sky" : "violet"])}>
                        <KIcon size={14} />
                      </span>
                      {KIND_FA[kind]}
                      <small className="font-medium text-white/40">
                        ({items.length} قلم{overridden ? ` · ${overridden} قیمت دستی` : ""})
                      </small>
                    </div>
                    <div className="flex flex-col gap-1.5">
                      {items.map((it) => {
                        const eff = storePriceOf(it, admin.storePrices);
                        const isOver = admin.storePrices[it.id] !== undefined;
                        return (
                          <div className={cn("flex flex-wrap items-center gap-2 rounded-xl px-2.5 py-2", isOver ? "bg-violet-500/10 ring-1 ring-violet-400/30" : "bg-white/[0.03]")} key={it.id}>
                            <div className="min-w-0 flex-1">
                              <b className="block truncate text-[12.5px]">{it.name}</b>
                              <small className="block text-[10px] text-white/40">
                                پیش‌فرض: {it.price === 0 ? "رایگان" : `${fmtMG(it.price)} بمب گلد`}
                                {it.rarity !== "free" && it.rarity !== "common" ? `· ${it.rarity === "rare" ? "کمیاب" : it.rarity === "epic" ? "حماسی" : "افسانه‌ای"}` : ""}
                              </small>
                            </div>
                            <div className="flex items-center gap-1">
                              <AInput inputMode="decimal" dir="ltr" defaultValue={String(eff)} key={`${it.id}-${eff}`} className="w-[86px] text-center" onBlur={(e) => { const v = numInput(e.target.value); if (v !== eff) setStorePrice(it, v); }} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} />
                              <em className="text-[10px] not-italic text-white/40">بمب گلد</em>
                            </div>
                            <small className="w-[76px] shrink-0 text-end text-[10px] tabular-nums text-white/40" dir="ltr">
                              {fmtToman(bombToToman(eff))}
                            </small>
                            <button type="button" title="بازگشت به قیمت پیش‌فرض" onClick={() => resetStorePrice(it)} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white/[0.06] text-white/60 transition hover:text-white active:scale-90">
                              <RefreshCcw size={13} />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
              {priceMsg && <div className="rounded-xl bg-emerald-500/12 px-3 py-2 text-[12px] text-emerald-200 ring-1 ring-emerald-400/40">{priceMsg}</div>}
              <div className="mt-2.5">
                <ABtn kind="danger" onClick={resetAllStorePrices}>بازنشانی همهٔ قیمت‌ها به پیش‌فرض</ABtn>
              </div>
            </ACard>
          </>
        )}

        {/* ————— v35: سلامت و تخفیف ————— */}
        {tab === "health" &&
          (() => {
            const sample = STORE_ITEMS.find((i) => i.id === "table-crimson");
            const sampleBase = sample ? storePriceOf(sample, admin.storePrices) : 5;
            const sampleFinal = discountedPrice(sampleBase, admin.settings.storeDiscountPct);
            const unitToman = fmtToman(bombToToman(admin.settings.healthUnitPrice));
            return (
              <>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  <KPI label="سیستم سلامت" value={<span style={{ color: admin.settings.healthEnabled ? "#8be0a4" : "#ffb3a3" }}>{admin.settings.healthEnabled ? "روشن" : "خاموش"}</span>} sub="کلید اصلی" tone="emerald" />
                  <KPI label="شارژ رایگان روزانه" value={<span dir="ltr">{fmtNum(admin.settings.healthDailyFree)}</span>} sub="واحد در هر روز" tone="sky" />
                  <KPI label="بازهٔ باتری" value={<span dir="ltr">{fmtNum(admin.settings.healthRefillMin)} دقیقه</span>} sub="هر واحد با تایمر" tone="violet" />
                  <KPI label="هزینهٔ پایان هر مسابقه" value={<span dir="ltr">−{fmtNum(admin.settings.healthCostFinish)}</span>} sub="برد/باخت/مساوی — همان یک عدد کم می‌شود (v56)" tone="rose" />
                  <KPI label="شانس جایزهٔ شانس آفلاین" value={<span dir="ltr">{fmtNum(admin.settings.offlineChargeChance)}٪</span>} sub="۱ شارژ به‌جای بمب گلد — v55" tone="amber" />
                  <KPI label="قیمت هر واحد" value={<span dir="ltr">{fmtMG(admin.settings.healthUnitPrice)}</span>} sub={`بمب گلد · ≈ ${unitToman}`} tone="gold" />
                  <KPI label="تخفیف فروشگاه" value={<span dir="ltr">−{fmtNum(admin.settings.storeDiscountPct)}٪</span>} sub={admin.settings.storeDiscountPct > 0 ? "جشنواره فعال" : "بدون تخفیف"} tone={admin.settings.storeDiscountPct > 0 ? "amber" : "violet"} />
                </div>

                <ACard icon={HeartPulse} title="سیستم سلامت (انرژی) — تنظیمات اصلی" tone="emerald">
                  {/* ————— v65: دروازهٔ اعتبار — میوت خودکار + جلوگیری از بازی در ۸۰ ————— */}
                  <div className="flex items-center justify-between rounded-xl bg-white/[0.04] px-3 py-2.5">
                    <span className="text-[12.5px] font-semibold">
                      دروازهٔ اعتبار بازیکن (Credit score)
                      <small className="ms-2 text-[10.5px] font-medium text-white/40">{admin.settings.creditGateEnabled !== false ? "افت تا ۸۰ = میوت خودکار ۲ تا ۴ ساعت + جلوگیری از شروع بازی" : "هیچ محدودیتی اعمال نمی‌شود — اعتبار فقط نمایشی است"}</small>
                    </span>
                    <Toggle
                      checked={admin.settings.creditGateEnabled !== false}
                      onChange={(v) => {
                        updateSetting("creditGateEnabled", v);
                        logIt({ ...admin, settings: { ...admin.settings, creditGateEnabled: v } }, "player", v ? "دروازهٔ اعتبار روشن شد — میوت خودکار در ۸۰ فعال است" : "دروازهٔ اعتبار خاموش شد — محدودیت اعتباری برداشته شد");
                        sfx.click();
                      }}
                    />
                  </div>
                  <div className="flex items-center justify-between rounded-xl bg-white/[0.04] px-3 py-2.5">
                    <span className="text-[12.5px] font-semibold">
                      پاداش ورود روزانهٔ اعتبار
                      <small className="ms-2 text-[10.5px] font-medium text-white/40">{admin.settings.creditDailyEnabled !== false ? "هر ورود روزانه ۱ تا ۴ اعتبار (سقف ۱۱۰)" : "پاداش ورود روزانه داده نمی‌شود"}</small>
                    </span>
                    <Toggle
                      checked={admin.settings.creditDailyEnabled !== false}
                      onChange={(v) => {
                        updateSetting("creditDailyEnabled", v);
                        logIt({ ...admin, settings: { ...admin.settings, creditDailyEnabled: v } }, "player", v ? "پاداش ورود روزانهٔ اعتبار روشن شد" : "پاداش ورود روزانهٔ اعتبار خاموش شد");
                        sfx.click();
                      }}
                    />
                  </div>

                  <div className="flex items-center justify-between rounded-xl bg-white/[0.04] px-3 py-2.5">
                    <span className="text-[12.5px] font-semibold">
                      فعال بودن سیستم سلامت
                      <small className="ms-2 text-[10.5px] font-medium text-white/40">{admin.settings.healthEnabled ? "باختن بازیکن‌ها هزینه دارد" : "هیچ هزینه‌ای کسر نمی‌شود و ورود همیشه آزاد است"}</small>
                    </span>
                    <Toggle
                      checked={admin.settings.healthEnabled}
                      onChange={(v) => {
                        updateSetting("healthEnabled", v);
                        logIt({ ...admin, settings: { ...admin.settings, healthEnabled: v } }, "player", v ? "سیستم سلامت (انرژی) روشن شد" : "سیستم سلامت (انرژی) خاموش شد");
                        sfx.click();
                      }}
                    />
                  </div>

                  <div className="mt-3">
                    <AForm label={`شارژ رایگان روزانه هر بازیکن — ${admin.settings.healthDailyFree} واحد`}>
                      <AInput inputMode="numeric" dir="ltr" value={admin.settings.healthDailyFree} onChange={(e) => updateSetting("healthDailyFree", Math.min(50, Math.max(0, numInput(e.target.value))))} />
                    </AForm>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {[5, 10, 15, 20].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => { updateSetting("healthDailyFree", n); sfx.click(); }}
                          className={cn(
                            "h-8 rounded-full px-3 text-[11.5px] font-bold transition active:scale-95",
                            admin.settings.healthDailyFree === n ? "bg-linear-to-b from-emerald-500 to-teal-600 text-white" : "bg-white/[0.06] text-white/55 ring-1 ring-white/10 hover:text-white/80",
                          )}
                        >
                          {fmtNum(n)}
                        </button>
                      ))}
                    </div>
                    <div className="mt-2 text-[11px] leading-relaxed text-white/45">
                      هر روزِ تقویم، در اولین باز کردن برنامه، سلامتِ بازیکن تا این عدد پر می‌شود (اگر بیشتر از این داشته باشد، دست‌نخورده می‌ماند). بازهٔ مجاز ۰ تا ۵۰.
                    </div>
                  </div>

                  {/* ————— v55: باتری شارژ — بازهٔ پر شدن هر واحد با تایمر ————— */}
                  <div className="mt-4">
                    <AForm label={`بازهٔ پر شدن هر واحد باتری — ${admin.settings.healthRefillMin} دقیقه`}>
                      <AInput inputMode="numeric" dir="ltr" value={admin.settings.healthRefillMin} onChange={(e) => updateSetting("healthRefillMin", Math.min(180, Math.max(10, numInput(e.target.value))))} />
                    </AForm>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {[15, 30, 45, 60, 90].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => { updateSetting("healthRefillMin", n); sfx.click(); }}
                          className={cn(
                            "h-8 rounded-full px-3 text-[11.5px] font-bold transition active:scale-95",
                            admin.settings.healthRefillMin === n ? "bg-linear-to-b from-lime-500 to-emerald-600 text-white" : "bg-white/[0.06] text-white/55 ring-1 ring-white/10 hover:text-white/80",
                          )}
                        >
                          {fmtNum(n)} دقیقه
                        </button>
                      ))}
                    </div>
                    <div className="mt-2 text-[11px] leading-relaxed text-white/45">
                      باتری شارژ در پروفایل هر بازیکن همین بازه را نشان می‌دهد و شمارش معکوس واحد بعدی زنده است. وقتی باتری پر است تایمر مکث می‌کند تا شارژ خریداری‌شده هدر نرود. بازهٔ مجاز ۱۰ تا ۱۸۰ دقیقه.
                    </div>
                  </div>

                  {/* ————— v55: هزینهٔ پایان هر مسابقه + شانس جایزهٔ شانس آفلاین ————— */}
                  <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <AForm label={`هزینهٔ پایان هر مسابقه (برد/باخت/مساوی) — ${admin.settings.healthCostFinish} واحد`}>
                        <AInput inputMode="numeric" dir="ltr" value={admin.settings.healthCostFinish} onChange={(e) => updateSetting("healthCostFinish", Math.min(20, Math.max(0, numInput(e.target.value))))} />
                      </AForm>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {[0, 1, 2, 3].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => { updateSetting("healthCostFinish", n); sfx.click(); }}
                            className={cn(
                              "h-8 rounded-full px-3 text-[11.5px] font-bold transition active:scale-95",
                              admin.settings.healthCostFinish === n ? "bg-linear-to-b from-rose-500 to-red-600 text-white" : "bg-white/[0.06] text-white/55 ring-1 ring-white/10 hover:text-white/80",
                            )}
                          >
                            {n === 0 ? "خاموش" : `−${fmtNum(n)}`}
                          </button>
                        ))}
                      </div>
                      <div className="mt-2 text-[11px] leading-relaxed text-white/45">
                        v56: تنها هزینهٔ باتری همین است — پایان هر مسابقه (برد، باخت، مساوی، آنلاین یا آفلاین) دقیقاً همین عدد را کم می‌کند و تُست بازیکن همان عدد را می‌بیند؛ دیگر هزینهٔ دوم روی آن سوار نمی‌شود.
                      </div>
                    </div>
                    <div>
                      <AForm label={`شانس جایزهٔ شانس آفلاین — ${admin.settings.offlineChargeChance}٪`}>
                        <AInput inputMode="numeric" dir="ltr" value={admin.settings.offlineChargeChance} onChange={(e) => updateSetting("offlineChargeChance", Math.min(100, Math.max(0, numInput(e.target.value))))} />
                      </AForm>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {[0, 10, 25, 50, 100].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => { updateSetting("offlineChargeChance", n); sfx.click(); }}
                            className={cn(
                              "h-8 rounded-full px-3 text-[11.5px] font-bold transition active:scale-95",
                              admin.settings.offlineChargeChance === n ? "bg-linear-to-b from-amber-400 to-orange-500 text-amber-950" : "bg-white/[0.06] text-white/55 ring-1 ring-white/10 hover:text-white/80",
                            )}
                          >
                            {n === 0 ? "خاموش" : `${fmtNum(n)}٪`}
                          </button>
                        ))}
                      </div>
                      <div className="mt-2 text-[11px] leading-relaxed text-white/45">
                        با هر برد آفلاین، با این شانس به‌جای بمب گلد یک واحد شارژ باتری جایزه می‌گیرد — تُست «جایزهٔ شانس» می‌آید.
                      </div>
                    </div>
                  </div>

                  {/* ————— v56: هزینهٔ یکپارچهٔ باتری — کارت توضیح فیکس دوکسر شدن ————— */}
                  <div className="mt-4 rounded-2xl border border-emerald-400/20 bg-emerald-500/[0.07] px-4 py-3">
                    <div className="flex items-start gap-2.5">
                      <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-emerald-500/15 text-emerald-300">⚡</span>
                      <div className="text-[11.5px] leading-relaxed text-white/60">
                        <b className="text-emerald-200">هزینهٔ یکپارچهٔ باتری (فیکس v56):</b> دیگر «هزینهٔ جداگانهٔ باخت آنلاین/آفلاین» وجود ندارد. خروج از هر بازی فقط همان <b className="text-white/85">هزینهٔ پایان مسابقه</b> را کم می‌کند — تُست «−۱ باتری» یعنی دقیقاً یک واحد کم شده. وقتی سلامت بازیکن صفر شود، ورود به هر میز جدید تا شارژ بعدی بسته است (حساب مدیریتی برای تست مستثناست).
                      </div>
                    </div>
                  </div>

                  <div className="mt-4">
                    <AForm label={`قیمت هر یک واحد انرژی در فروشگاه — ${fmtMG(admin.settings.healthUnitPrice)} بمب گلد`}>
                      <AInput inputMode="decimal" dir="ltr" value={admin.settings.healthUnitPrice} onChange={(e) => updateSetting("healthUnitPrice", Math.min(1000, Math.max(0, numInput(e.target.value))))} />
                    </AForm>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {[0.25, 0.5, 1, 2].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => { updateSetting("healthUnitPrice", n); sfx.click(); }}
                          className={cn(
                            "h-8 rounded-full px-3 text-[11.5px] font-bold transition active:scale-95",
                            admin.settings.healthUnitPrice === n ? "bg-linear-to-b from-amber-400 to-orange-500 text-amber-950" : "bg-white/[0.06] text-white/55 ring-1 ring-white/10 hover:text-white/80",
                          )}
                        >
                          <span dir="ltr">{fmtMG(n)}</span> بمب گلد
                        </button>
                      ))}
                    </div>
                    <div className="mt-2 text-[11px] leading-relaxed text-white/45">
                      قیمت بسته‌های فروشگاه (۱ / ۱۰ / ۲۵ / ۵۰ واحد) به‌طور خودکار از همین قیمت واحد ساخته می‌شود — معادل تومان هر واحد: ≈ {unitToman}. تخفیف سراسری زیر هم روی بسته‌ها اعمال می‌شود.
                    </div>
                  </div>
                </ACard>

                <ACard icon={Zap} title="اهدای سلامت به بازیکن — هر عدد، هر کاربر" tone="violet">
                  <FormGrid>
                    <AForm label="بازیکن هدف">
                      <ASelect
                        value={grantTarget}
                        onChange={setGrantTarget}
                      >
                        <option value="">{playerName ? `بازیکن این دستگاه — ${playerName}` : "بازیکن این دستگاه"}</option>
                        {panelPlayers.map((p) => (
                          <option key={p.id} value={p.name}>
                            {p.name} — سطح {fmtNum(p.level)}
                          </option>
                        ))}
                      </ASelect>
                    </AForm>
                    <AForm label="تعداد واحد انرژی">
                      <AInput inputMode="numeric" dir="ltr" value={grantHealthInput} onChange={(e) => setGrantHealthInput(e.target.value.replace(/[^0-9]/g, ""))} />
                    </AForm>
                  </FormGrid>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {[1, 5, 10, 25, 50, 100].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => { setGrantHealthInput(String(n)); sfx.click(); }}
                        className={cn(
                          "h-8 rounded-full px-3 text-[11.5px] font-bold transition active:scale-95",
                          grantHealthInput === String(n) ? "bg-linear-to-b from-lime-500 to-emerald-600 text-white" : "bg-white/[0.06] text-white/55 ring-1 ring-white/10 hover:text-white/80",
                        )}
                      >
                        +{fmtNum(n)}
                      </button>
                    ))}
                  </div>
                  <div className="mt-3">
                    <ABtn
                      kind="primary"
                      onClick={() => {
                        const v = numInput(grantHealthInput);
                        if (v <= 0) {
                          setHealthMsg({ ok: false, text: "تعداد انرژی باید بیشتر از صفر باشد" });
                          return;
                        }
                        const target = grantTarget || playerName || "بازیکن این دستگاه";
                        logIt(
                          { ...admin, settings: { ...admin.settings } },
                          "player",
                          `مدیر ${Math.round(v)} واحد انرژی سلامت به «${target}» اهداء کرد`,
                        );
                        onGrantLocal?.(grantTarget, Math.round(v));
                        /* v38: بازیکن از اهدای سلامت نوتیف می‌گیرد */
                        onBroadcastNotif?.(
                          `انرژی سلامت دریافت کردید — +${Math.round(v)} ⚡`,
                          `مدیریت باشگاه ${Math.round(v)} واحد انرژی سلامت به حساب شما اضافه کرد — با انرژی به همهٔ میزها برگردید.`,
                        );
                        setHealthMsg({ ok: true, text: `${Math.round(v)} واحد انرژی سلامت به «${target}» اهداء شد ⚡${grantTarget ? "" : " — موجودی بازیکن این دستگاه به‌روزرسانی شد"}` });
                        sfx.handWin();
                      }}
                    >
                      <HeartPulse size={14} /> اهدای انرژی سلامت
                    </ABtn>
                  </div>
                  {healthMsg && (
                    <div className={cn("mt-2.5 rounded-xl px-3 py-2 text-[12px]", healthMsg.ok ? "bg-emerald-500/12 text-emerald-200 ring-1 ring-emerald-400/40" : "bg-rose-500/12 text-rose-200 ring-1 ring-rose-400/40")}>
                      {healthMsg.text}
                    </div>
                  )}
                  <div className="mt-2 text-[11px] leading-relaxed text-white/45">
                    اهدای سلامت در لاگ‌ها ثبت می‌شود. برای بازیکن این دستگاه موجودی همان لحظه اضافه می‌شود؛ برای نام‌های دیگر (حساب‌های دیگر دستگاه‌ها) دستور در لاگ مدیریت ثبت می‌شود.
                  </div>
                </ACard>

                <ACard icon={Snowflake} title="جشنوارهٔ تخفیف فروشگاه — سراسری و لحظه‌ای" tone="gold">
                  <AForm label={`درصد تخفیف روی همهٔ اقلام فروشگاه — ${admin.settings.storeDiscountPct}٪`}>
                    <AInput inputMode="numeric" dir="ltr" value={admin.settings.storeDiscountPct} onChange={(e) => updateSetting("storeDiscountPct", Math.min(90, Math.max(0, numInput(e.target.value))))} />
                  </AForm>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {[0, 10, 20, 30, 50, 70].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => { updateSetting("storeDiscountPct", n); sfx.click(); }}
                        className={cn(
                          "h-8 rounded-full px-3 text-[11.5px] font-bold transition active:scale-95",
                          admin.settings.storeDiscountPct === n ? "bg-linear-to-b from-amber-400 to-orange-500 text-amber-950" : "bg-white/[0.06] text-white/55 ring-1 ring-white/10 hover:text-white/80",
                        )}
                      >
                        <span dir="ltr">{n === 0 ? "بدون تخفیف" : `−${fmtNum(n)}٪`}</span>
                      </button>
                    ))}
                  </div>
                  <div className="mt-3 rounded-2xl bg-black/30 px-3.5 py-3">
                    <div className="text-[11px] text-white/50">پیش‌نمایش زنده روی یک قلم نمونه{sample ? ` («${sample.name}»)` : ""}:</div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[13px] font-bold">
                      <span className="text-white/45 line-through" dir="ltr">{fmtMG(sampleBase)} MG</span>
                      <span className="text-amber-200" dir="ltr">{fmtMG(sampleFinal)} MG</span>
                      {admin.settings.storeDiscountPct > 0 && <em className="rounded-full bg-amber-400/15 px-2 py-0.5 text-[10.5px] font-bold not-italic text-amber-200 ring-1 ring-amber-300/40" dir="ltr">−{fmtNum(admin.settings.storeDiscountPct)}٪</em>}
                    </div>
                  </div>
                  <div className="mt-2 text-[11px] leading-relaxed text-white/45">
                    تخفیف بلافاصله روی همهٔ دسته‌ها — میز، زمینه، مهره، تاس، تخته نرد و بسته‌های انرژی سلامت — اعمال می‌شود؛ در فروشگاه بازیکنان قیمت قدیم خط‌خورده و نشان «٪−» نمایش داده می‌شود. بازهٔ مجاز ۰ تا ۹۰ درصد.
                  </div>
                </ACard>
              </>
            );
          })()}

        {/* ————— گزارش باگ ————— */}
        {tab === "bugs" && (
          <>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              <KPI label="گزارش جدید" value={bugCounts.new} sub="نیازمند بررسی" tone="amber" />
              <KPI label="در حال بررسی" value={bugCounts.reviewing} sub="جریان کار فنی" tone="sky" />
              <KPI label="رفع‌شده" value={bugCounts.fixed} sub="بسته‌شده" tone="emerald" />
              <KPI label="مجموع گزارش‌ها" value={bugs.length} sub="همهٔ زمان‌ها" tone="violet" />
            </div>
            <ACard icon={Bug} title="صندوق گزارش باگ بازیکنان" tone="rose">
              {bugs.length === 0 ? (
                <div className="text-[12px] text-white/45">هنوز گزارشی ثبت نشده است. بازیکنان از دکمهٔ «گزارش باگ» در منوی اصلی می‌فرستند.</div>
              ) : (
                <div className="flex flex-col gap-2">
                  {bugs.map((b: BugReport) => (
                    <div key={b.id} className={cn("rounded-2xl border p-3", b.status === "new" ? "border-amber-300/30 bg-amber-400/[0.06]" : b.status === "reviewing" ? "border-sky-300/25 bg-sky-400/[0.06]" : "border-emerald-300/20 bg-emerald-400/[0.05]")}>
                      <div className="flex flex-wrap items-start gap-2">
                        <div className="min-w-0 flex-1">
                          <b className="block text-[13.5px]">{b.title}</b>
                          <small className="mt-0.5 block text-[10.5px] text-white/45">
                            {BUG_CATEGORIES.find((c) => c.id === b.category)?.label} · {fmtDate(b.ts)} · {b.ua}
                          </small>
                          <p className="mt-1.5 text-[12px] leading-relaxed text-white/70">{b.desc}</p>
                          {b.contact && <em className="mt-1 block text-[10.5px] not-italic text-violet-200/80">راه ارتباطی: {b.contact}</em>}
                        </div>
                        <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-[10.5px] font-bold", b.status === "new" ? "bg-amber-400/15 text-amber-200 ring-1 ring-amber-300/40" : b.status === "reviewing" ? "bg-sky-500/15 text-sky-200 ring-1 ring-sky-400/40" : "bg-emerald-500/15 text-emerald-200 ring-1 ring-emerald-400/40")}>
                          {BUG_STATUS_FA[b.status]}
                        </span>
                      </div>
                      <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-white/[0.06] pt-2.5">
                        {b.status === "new" && <ABtn onClick={() => setBugStatus(b.id, "reviewing")}>شروع بررسی</ABtn>}
                        {b.status !== "fixed" && (
                          <ABtn kind="ok" onClick={() => setBugStatus(b.id, "fixed")}>
                            <Check size={13} /> رفع شد
                          </ABtn>
                        )}
                        <ABtn kind="danger" onClick={() => deleteBug(b.id)} title="حذف">
                          <Trash2 size={13} /> حذف
                        </ABtn>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </ACard>
          </>
        )}

        {/* ————— نوتیفیکیشن ————— */}
        {tab === "notifs" && (
          <>
            {/* ————— v102: ابزارهای ریست اعلان‌ها — روی سرور ثبت و با SSE به همهٔ دستگاه‌ها می‌رسد ————— */}
            <ACard icon={Bell} title="ریست اعلان‌های بازیکنان (همهٔ دستگاه‌ها)" tone="gold">
              <div className="text-[12px] leading-relaxed text-white/60">
                دو ابزار رسمی مدیریت نوتیف‌ها: ریست، زنگ همهٔ بازیکنان را خالی و نشان‌های ناخوانده را صفر می‌کند؛
                ارسال دوباره، اعلان کامل تغییرات نسخهٔ جاری را برای همه می‌فرستد. هر کنش روی سرور ثبت می‌شود و
                با هم‌گامی زندهٔ SSE چند ثانیه‌ای روی دستگاه همهٔ بازیکنان اعمال می‌شود.
              </div>
              <div className="mt-2.5 flex flex-wrap gap-2">
                <ABtn
                  kind="danger"
                  disabled={notifResetBusy !== null || !liveMode}
                  onClick={async () => {
                    setNotifResetBusy("reset");
                    try {
                      await api.adminSetConfig({ notifResetAt: Date.now() });
                      setNotifResetMsg("ریست اعلان‌ها روی سرور ثبت شد — زنگ همهٔ دستگاه‌ها تا چند ثانیه خالی می‌شود ✓");
                      logIt({ ...admin }, "admin", "اعلان‌های همهٔ بازیکنان با کلید ریست سرور پاک شد");
                    } catch {
                      setNotifResetMsg("ریست ناموفق بود — اتصال سرور را بررسی کنید");
                    } finally {
                      setNotifResetBusy(null);
                    }
                  }}
                >
                  <Eraser size={14} /> {notifResetBusy === "reset" ? "در حال اجرا…" : "ریست اعلان‌های همهٔ بازیکنان"}
                </ABtn>
                <ABtn
                  kind="primary"
                  disabled={notifResetBusy !== null || !liveMode}
                  onClick={async () => {
                    setNotifResetBusy("repush");
                    try {
                      await api.adminSetConfig({ welcomeNotifAt: Date.now() });
                      setNotifResetMsg("اعلان نسخهٔ تازه برای همهٔ بازیکنان ارسال شد ✓");
                      logIt({ ...admin }, "admin", "اعلان نسخهٔ تازه برای همهٔ بازیکنان ارسال شد");
                    } catch {
                      setNotifResetMsg("ارسال ناموفق بود — اتصال سرور را بررسی کنید");
                    } finally {
                      setNotifResetBusy(null);
                    }
                  }}
                >
                  <Megaphone size={14} /> {notifResetBusy === "repush" ? "در حال ارسال…" : "ارسال دوبارهٔ اعلان نسخهٔ تازه"}
                </ABtn>
              </div>
              {!liveMode && <div className="mt-2 rounded-xl bg-amber-500/12 px-3 py-2 text-[12px] text-amber-200 ring-1 ring-amber-400/40">این ابزارها با اتصال سرور کار می‌کنند — در حالت محلی فقط پس از اتصال فعال می‌شوند.</div>}
              {notifResetMsg && <div className="mt-2 rounded-xl bg-emerald-500/12 px-3 py-2 text-[12px] text-emerald-200 ring-1 ring-emerald-400/40">{notifResetMsg}</div>}
            </ACard>
            <ACard icon={Bell} title="ارسال نوتیفیکیشن دستی" tone="violet">
              <Pills
                value={notifKind}
                onChange={(v) => {
                  setNotifKind(v);
                  setNotifMsg("");
                }}
                items={[
                  { id: "system", label: "اطلاعیهٔ سامانه" },
                  { id: "store", label: "فروشگاه" },
                ]}
              />
              <FormGrid>
                <AForm label="عنوان" span2>
                  <AInput value={notifTitle} placeholder="مثلاً مسیر گنجینهٔ امشب با پاداش ویژه" onChange={(e) => setNotifTitle(e.target.value)} />
                </AForm>
                <AForm label="متن پیام" span2>
                  <AInput value={notifBody} placeholder="توضیح کوتاه برای بازیکنان…" onChange={(e) => setNotifBody(e.target.value)} />
                </AForm>
              </FormGrid>
              <div className="mt-2 text-[11px] leading-relaxed text-white/45">اطلاعیهٔ سامانه/فروشگاه برای همهٔ بازیکنان نمایش داده می‌شود؛ گزارش‌های باگ بازیکنان هم مستقیم به همین صندوق می‌ریزند.</div>
              {notifMsg && <div className="mt-2 rounded-xl bg-emerald-500/12 px-3 py-2 text-[12px] text-emerald-200 ring-1 ring-emerald-400/40">{notifMsg}</div>}
              <div className="mt-2.5">
                <ABtn kind="primary" disabled={!admin.settings.autoNotifications} onClick={sendNotif}>
                  <Megaphone size={14} /> ارسال به بازیکنان
                </ABtn>
              </div>
              {!admin.settings.autoNotifications && <div className="mt-2 rounded-xl bg-rose-500/12 px-3 py-2 text-[12px] text-rose-200 ring-1 ring-rose-400/40">ارسال نوتیفیکیشن در تنظیمات خاموش است.</div>}
            </ACard>
            <ACard
              icon={Bell}
              title={`صندوق نوتیفیکیشن (${admin.notifications.length})`}
              side={
                <button type="button" onClick={markAllRead} className="shrink-0 text-[11px] font-bold text-emerald-300 underline decoration-emerald-300/40 underline-offset-4">
                  علامت‌گذاری همه به‌عنوان خوانده‌شده
                </button>
              }
            >
              <div className="flex flex-col gap-1.5">
                {admin.notifications.map((n) => (
                  <div key={n.id} className={cn("flex items-start gap-2.5 rounded-xl px-3 py-2.5", n.read ? "bg-white/[0.03] opacity-65" : "bg-violet-500/[0.08] ring-1 ring-violet-400/25")}>
                    <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-lg", n.kind === "store" ? TONE.sky : n.kind === "bug" ? TONE.rose : n.kind === "wallet" ? TONE.gold : TONE.violet)}>
                      {n.kind === "store" ? <ShoppingBag size={14} /> : n.kind === "bug" ? <Bug size={14} /> : n.kind === "wallet" ? <Wallet size={14} /> : <Megaphone size={14} />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <b className="block truncate text-[12.5px]">{n.title}</b>
                      <small className="mt-0.5 block text-[11px] leading-snug text-white/50">{n.body}</small>
                      <em className="mt-0.5 block text-[10px] not-italic text-white/35">{new Date(n.ts).toLocaleString("fa-IR-u-nu-latn")}</em>
                    </div>
                    {!n.read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-violet-400 shadow-[0_0_8px_rgba(167,139,250,.9)]" />}
                  </div>
                ))}
              </div>
            </ACard>
          </>
        )}

        {/* ————— چت و مدیریت چت ————— */}
        {tab === "chat" && (
          <>
            <ACard icon={ShieldCheck} title="مدیریت خودکار چت (ضد فحاشی)" tone="emerald">
              <div className="flex items-center justify-between rounded-xl bg-white/[0.04] px-3 py-2.5">
                <span className="text-[12.5px] font-semibold">محدودسازی خودکار بازیکن متخلف</span>
                <Toggle
                  checked={admin.settings.autoMuteEnabled}
                  onChange={(v) => {
                    updateSetting("autoMuteEnabled", v);
                    logIt({ ...admin, settings: { ...admin.settings, autoMuteEnabled: v } }, "chat", `میوت خودکار ${v ? "روشن" : "خاموش"} شد`);
                  }}
                />
              </div>
              <div className="mt-2.5">
                <FormGrid>
                  <AForm label="آستانهٔ هشدار (تعداد فحش تا میوت خودکار)">
                    <AInput inputMode="numeric" value={admin.settings.autoMuteThreshold} onChange={(e) => updateSetting("autoMuteThreshold", Math.max(1, Math.min(10, numInput(e.target.value))))} dir="ltr" />
                  </AForm>
                </FormGrid>
              </div>
              <div className="mt-2 text-[11px] leading-relaxed text-white/45">
                با رسیدن هر بازیکن به <b className="text-white/70">{admin.settings.autoMuteThreshold}</b> بار توهین، چت او به‌صورت خودکار محدود و رویداد در لاگ ثبت می‌شود. فیلتر کلمات رکیک نیز کلمه را با «***» جایگزین می‌کند.
              </div>
              <div className="mt-2 flex items-center justify-between rounded-xl bg-white/[0.04] px-3 py-2.5">
                <span className="text-[12.5px] font-semibold">فیلتر کلمات رکیک در چت</span>
                <Toggle
                  checked={admin.settings.chatFilter}
                  onChange={(v) => {
                    updateSetting("chatFilter", v);
                    logIt({ ...admin, settings: { ...admin.settings, chatFilter: v } }, "chat", `فیلتر چت ${v ? "روشن" : "خاموش"} شد`);
                  }}
                />
              </div>
            </ACard>

            <ACard icon={MessageSquare} title="فیلتر دستی الفاظ رکیک (ورود دستی مدیر)" tone="rose">
              <ProfanityWordsCard
                words={admin.settings.profanityWords ?? []}
                onWords={(list) => {
                  updateSetting("profanityWords", list);
                  setSettingsMsg("فهرست الفاظ رکیک به‌روزرسانی شد");
                }}
                logIt={(text, list) => logIt({ ...admin, settings: { ...admin.settings, profanityWords: list } }, "chat", text)}
              />
              <div className="mt-2 text-[11px] leading-relaxed text-white/45">
                این واژه‌ها به فیلتر خودکار چت اضافه می‌شوند: در چت میز با «***» جایگزین می‌شوند و در شمارش میوت خودکار هم حساب می‌شوند.
              </div>
            </ACard>

            <ACard icon={ShieldAlert} title={`تخلف‌های ثبت‌شدهٔ بازیکن این دستگاه (${modRec.violations.length})`} tone="rose">
              {modRec.violations.length === 0 ? (
                <div className="text-[12px] text-white/45">موردی ثبت نشده — چت پاک است.</div>
              ) : (
                <div className="flex flex-col gap-1.5">
                  {[...modRec.violations].reverse().map((v, i) => (
                    <div key={`${v.ts}-${i}`} className="flex flex-wrap items-center gap-2 rounded-xl bg-white/[0.04] px-3 py-2">
                      <b dir="ltr" className="text-[11px] text-white/50">#{modRec.violations.length - i}</b>
                      <span className="min-w-0 flex-1 truncate text-[12px] text-white/75">«{v.text}»</span>
                      <em className="shrink-0 text-[10px] not-italic text-white/35">{fmtDate(v.ts)}</em>
                    </div>
                  ))}
                </div>
              )}
              {modRec.autoMuted && (
                <div className="mt-2.5 flex items-center gap-2 rounded-xl bg-rose-500/12 px-3 py-2.5 text-[12px] text-rose-200 ring-1 ring-rose-400/40">
                  <Ban size={15} className="shrink-0" /> این بازیکن به‌صورت خودکار میوت شده است. با دکمهٔ زیر پاک‌سازی می‌شود.
                </div>
              )}
              <div className="mt-2.5">
                <ABtn kind="danger" onClick={() => { clearMod(); setModKey((k) => k + 1); commit(adminLog(admin, "chat", "سابقهٔ تخلف چت بازیکن این دستگاه پاک شد")); }}>
                  پاک‌سازی سابقهٔ تخلف
                </ABtn>
              </div>
            </ACard>

            <ACard icon={MessageSquare} title={`گزارش‌های بازیکنان — ریپورت واقعی (${preports.filter((r) => r.status === "new").length} جدید از ${preports.length})`} tone="sky">
              <div className="text-[11px] leading-relaxed text-white/50">
                بازیکن‌ها از پروفایل همدیگر با دلیل ریپورت می‌کنند؛ خروج از بازی آنلاین هم ریپورت خودکار سیستم می‌گیرد (−۵ اعتبار). با «هشدار» ۱ اعتبار کم می‌شود و با «ریپوت تأیید» تا ۱۵ اعتبار.
              </div>
              {preports.length === 0 ? (
                <div className="mt-2.5 rounded-2xl border border-white/10 bg-black/25 p-4 text-center text-[12px] text-white/45">هنوز ریپورتی ثبت نشده است.</div>
              ) : (
                <div className="mt-2.5 flex flex-col gap-2">
                  {preports.map((r) => (
                    <div key={r.id} className="rounded-2xl border border-white/10 bg-black/25 p-3" data-testid={`preport-${r.id}`}>
                      <div className="flex flex-wrap items-center gap-2">
                        <b className="text-[13px]">{r.target}</b>
                        <em className="rounded-full bg-rose-500/12 px-2 py-0.5 text-[10px] font-bold not-italic text-rose-200 ring-1 ring-rose-400/40">
                          {reportReasonLabel(r.reason, true)}{r.from === "سیستم" ? " · خودکار سیستم" : ` · از ${r.from}`}
                        </em>
                        {r.status === "new" && <em className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold not-italic text-amber-200 ring-1 ring-amber-400/40">جدید</em>}
                        {r.status === "reviewed" && <em className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold not-italic text-emerald-200 ring-1 ring-emerald-400/40">بررسی شد</em>}
                        {r.status === "dismissed" && <em className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] font-bold not-italic text-white/50 ring-1 ring-white/10">رد شد</em>}
                        {typeof r.penalty === "number" && <em className="rounded-full bg-violet-500/15 px-2 py-0.5 text-[10px] font-bold not-italic text-violet-200 ring-1 ring-violet-400/40">جریمه: −{r.penalty} اعتبار</em>}
                        <span className="text-[10px] text-white/35">{creditOf(r.target) ? `اعتبار: ${creditOf(r.target).score}` : ""}</span>
                      </div>
                      {r.note && <div className="mt-1 truncate text-[11.5px] text-white/60">«{r.note}»</div>}
                      <div className="mt-2 flex flex-wrap gap-1.5 border-t border-white/[0.06] pt-2.5">
                        <ABtn kind="warn" onClick={() => { creditWarn(r.target, `هشدار کادر — ریپورت ${r.reason === "other" ? "سایر" : reportReasonLabel(r.reason, true)}`); maybeAutoMute(r.target); setReportStatus(r.id, "reviewed", 1); commit(adminLog(admin, "chat", `ریپورت ${r.target} بررسی شد — هشدار رسمی (−۱ اعتبار)`)); }}>هشدار (−۱)</ABtn>
                        <ABtn kind="danger" onClick={() => { creditLeaveReport(r.target); maybeAutoMute(r.target); setReportStatus(r.id, "reviewed", 5); commit(adminLog(admin, "chat", `ریپورت ${r.target} تأیید شد — ۵ اعتبار کم شد`)); }}>تأیید (−۵)</ABtn>
                        <ABtn onClick={() => { const acc = creditAdjust(r.target, -15, `ریپورت شدید تأییدشده — ${reportReasonLabel(r.reason, true)}`); maybeAutoMute(r.target); setReportStatus(r.id, "reviewed", 15); commit(adminLog(admin, "chat", `ریپورت شدید ${r.target} — ۱۵ اعتبار کم شد (اعتبار: ${acc.score})`)); }}>شدید (−۱۵)</ABtn>
                        <ABtn onClick={() => { setReportStatus(r.id, "dismissed"); commit(adminLog(admin, "chat", `ریپورت ${r.target} رد شد — بدون جریمه`)); }}>رد</ABtn>
                        <ABtn kind="ghost" onClick={() => { deletePlayerReport(r.id); commit(adminLog(admin, "chat", `ریپورت ${r.target} بایگانی/حذف شد`)); }}>حذف</ABtn>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <div className="mt-2.5 border-t border-white/[0.06] pt-2.5">
                <div className="text-[11.5px] font-bold text-white/65">ثبت ریپورت دستی توسط کادر</div>
                <FormGrid>
                  <AForm label="نام بازیکن مقصد">
                    <AInput value={manualRepTarget} onChange={(e) => setManualRepTarget(e.target.value)} placeholder="مثلاً آرش_۷۷" dir="ltr" />
                  </AForm>
                  <AForm label="دلیل">
                    <ASelect value={manualRepReason} onChange={(v) => setManualRepReason(v as typeof manualRepReason)}>
                      <option value="swear">فحاشی و توهین</option>
                      <option value="leave">خروج از بازی آنلاین</option>
                      <option value="cheat">تقلب در بازی</option>
                      <option value="toxic">رفتار نامناسب</option>
                      <option value="other">سایر</option>
                    </ASelect>
                  </AForm>
                </FormGrid>
                <ABtn onClick={() => {
                  const res = filePlayerReport({ from: admin.settings.adminName, target: manualRepTarget.trim(), reason: manualRepReason, note: "ثبت دستی از پنل مدیریت" });
                  if (res.ok) { setManualRepTarget(""); commit(adminLog(admin, "chat", `ریپورت دستی دربارهٔ ${manualRepTarget.trim()} ثبت شد`)); }
                }}>ثبت ریپورت</ABtn>
              </div>
            </ACard>
            {/* ————— v44: تیکت رسمی یک‌طرفه — فقط ناظر و مدیریت می‌فرستد ————— */}
            <ACard icon={Megaphone} title="تیکت رسمی به بازیکن — اطلاعیه، اخطار یا تبریک" tone="violet">
              <div className="text-[11px] leading-relaxed text-white/50">
                یک صفحهٔ گفت‌وگوی رسمی یک‌طرفه برای بازیکن باز کنید: او نوتیف می‌گیرد، صفحهٔ رسمی بالای بازی‌اش باز می‌شود، فقط کادر می‌تواند بنویسد و با «اتمام چت» صفحه از بازی کلاً حذف می‌شود.
              </div>
              <div className="mt-2.5">
                <FormGrid>
                  <AForm label="بازیکن مقصد">
                    <ASelect value={tkPlayer} onChange={(v) => setTkPlayer(v)}>
                      {panelPlayers.map((p) => (
                        <option key={p.id} value={p.name}>
                          {p.name}
                        </option>
                      ))}
                    </ASelect>
                  </AForm>
                </FormGrid>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {(Object.keys(TICKET_KINDS) as TicketKind[]).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => { sfx.click(); setTkKind(k); }}
                    className={cn(
                      "h-9 rounded-full px-3.5 text-[11.5px] font-bold transition active:scale-95",
                      tkKind === k ? "bg-violet-500/30 text-violet-100 ring-1 ring-violet-300/60" : "bg-white/[0.06] text-white/60 ring-1 ring-white/10",
                    )}
                    title={TICKET_KINDS[k].hint}
                  >
                    {TICKET_KINDS[k].label}
                  </button>
                ))}
              </div>
              <div className="mt-2">
                <AInput
                  placeholder="متن پیام رسمی — مثلاً: با احترام، از رفتار نامناسب شما در چت هشدار رسمی دریافت می‌کنید."
                  value={tkText}
                  onChange={(e) => setTkText(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); openTicketNow(); } }}
                />
              </div>
              <div className="mt-2.5 flex flex-wrap gap-2">
                <ABtn kind="primary" onClick={openTicketNow}>
                  <Megaphone size={13} /> باز کردن تیکت رسمی + نوتیف
                </ABtn>
              </div>
              {tkMsg && (
                <div
                  className={cn(
                    "mt-2 rounded-xl px-3 py-2 text-[12px] font-semibold ring-1",
                    tkMsg.ok ? "bg-emerald-500/12 text-emerald-200 ring-emerald-400/40" : "bg-amber-400/12 text-amber-200 ring-amber-300/40",
                  )}
                >
                  {tkMsg.text}
                </div>
              )}

              <div className="mt-3 border-t border-white/[0.06] pt-2.5">
                <div className="text-[11px] font-bold text-white/60">گفت‌وگوهای رسمی باز ({ticketsAll.filter((t) => t.status === "open").length})</div>
                {ticketsAll.filter((t) => t.status === "open").length === 0 ? (
                  <div className="mt-1.5 rounded-xl bg-white/[0.04] px-3 py-2 text-[12px] text-white/45">تیکت رسمی بازی ندارید</div>
                ) : (
                  <div className="mt-1.5 flex flex-col gap-2">
                    {ticketsAll.filter((t) => t.status === "open").map((t) => (
                      <div key={t.id} className="rounded-2xl border border-violet-400/25 bg-violet-500/[0.07] p-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <b className="text-[13px] text-violet-100">{t.player}</b>
                          <span className="rounded-full bg-violet-500/20 px-2 py-0.5 text-[10px] font-bold text-violet-100 ring-1 ring-violet-300/40">{TICKET_KINDS[t.kind]?.label ?? "پیام رسمی"}</span>
                          <span className="text-[10.5px] text-white/45">گشوده با {t.openedBy} · {fmtDate(t.openedAt)}</span>
                        </div>
                        <div className="mt-2 flex max-h-[140px] flex-col gap-1.5 overflow-y-auto">
                          {t.messages.map((m) => (
                            <div key={m.id} className="rounded-xl bg-black/30 px-3 py-2">
                              <div className="flex items-center gap-1.5 text-[10px] font-bold text-amber-200">
                                {m.from} <span className="rounded-full bg-amber-400/15 px-1.5 py-0.5 text-[9px]">{m.role}</span>
                              </div>
                              <div className="mt-1 text-[12px] leading-relaxed text-white/80">{m.text}</div>
                            </div>
                          ))}
                        </div>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <AInput
                            placeholder="پیام رسمی بعدی (فقط کادر می‌فرستد)…"
                            value={tkReply[t.id] ?? ""}
                            onChange={(e) => setTkReply((r) => ({ ...r, [t.id]: e.target.value }))}
                            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); replyTicketNow(t.id); } }}
                          />
                          <ABtn kind="primary" onClick={() => replyTicketNow(t.id)}>
                            <Check size={13} /> ارسال
                          </ABtn>
                          <ABtn kind="ok" onClick={() => { setTkPreviewId(t.id); sfx.click(); }} title="باز کردن پیش‌نمایش — دقیقاً همان صفحه‌ای که بازیکن می‌بیند">
                            <ShieldCheck size={13} /> پیش‌نمایش صفحهٔ بازیکن
                          </ABtn>
                          <ABtn kind="danger" onClick={() => finishTicketNow(t.id)} title="با اتمام، صفحهٔ رسمی از بازیکن کلاً حذف می‌شود">
                            <Trash2 size={13} /> اتمام چت
                          </ABtn>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </ACard>

            {/* ————— v48: ارتباط با پشتیبان — درخواست‌های بازیکنان که مستقیم به ناظر/Operator می‌رسد ————— */}
            <ACard icon={Headset} title="پشتیبانی بازیکنان — بمبات" tone="violet">
              <div className="text-[11px] leading-relaxed text-white/50">
                بازیکن از «پشتیبانی بمبات» (منوی کناری، صفحهٔ خانه یا نوار بالا — نسخهٔ ۵۱) حالت «گفت‌وگو با کادر» را باز می‌کند و درخواستش را می‌نویسد؛ پیام او مستقیم به این‌جا وصل می‌شود — یعنی به ناظر و Operator و مالک. چت GM نسخهٔ قبل حذف شد: دیگر کادر نمی‌تواند از صفر به بازیکن پیام بدهد، فقط به درخواست‌های رسیده پاسخ می‌دهد. پاسخ‌ها با عنوان رسمی و کادر رنگی می‌آید — Owner طلایی، GM بنفش و Operator آبی. مالک با هر سه عنوان پاسخ می‌دهد، مدیر ارشد با GM و Operator، ناظر فقط با GM و صندوق‌دار فقط با Operator.
              </div>
              {/* v55: قفل تیکت — قانون یک‌پیام بازیکن */}
              <div className="mt-2 flex items-start gap-2 rounded-xl bg-rose-500/[0.08] px-3 py-2 ring-1 ring-rose-300/25">
                <Lock size={13} className="mt-0.5 shrink-0 text-rose-300" />
                <p className="text-[11px] font-semibold leading-relaxed text-rose-100/90">
                  قانون تیکت (نسخهٔ ۵۵): بازیکن فقط همان پیام اول را می‌فرستد و تیکت قفل می‌شود؛ او تا بسته‌شدن تیکت نمی‌تواند پیام جدیدی بفرستد و منتظر پاسخ شما می‌ماند. با «اتمام گفت‌وگو» تیکت بسته و حافظه پاک می‌شود و بازیکن می‌تواند درخواست تازه‌ای باز کند.
                </p>
              </div>
              <div className="mt-2">
                <div className="mb-1.5 flex flex-wrap items-center gap-1.5 text-[10.5px] text-white/45">
                  <Lock size={11} /> سطح حساب شما ({ROLE_LABEL[role]}) — عنوان‌های مجاز:
                  {supAllowed.map((a) => (
                    <span key={a} className={cn("rounded-full px-1.5 py-0.5 text-[9.5px] font-bold ring-1", SUPPORT_IDENTITY_META[a].badge)}>{supportIdentityLabel(a, supNames)}</span>
                  ))}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {SUPPORT_IDENTITIES.map((id) => {
                    const ok = supAllowed.includes(id);
                    const meta = SUPPORT_IDENTITY_META[id];
                    return (
                      <button
                        key={id}
                        type="button"
                        disabled={!ok}
                        onClick={() => { sfx.click(); setSupIdentity(id); }}
                        title={ok ? `پاسخ با عنوان ${supportIdentityLabel(id, supNames)}` : "این سطح حساب اجازهٔ پاسخ با این عنوان را ندارد"}
                        className={cn(
                          "h-9 rounded-full px-3.5 text-[11.5px] font-bold transition active:scale-95",
                          ok
                            ? supIdentity === id
                              ? meta.chip
                              : "bg-white/[0.06] text-white/60 ring-1 ring-white/10"
                            : "cursor-not-allowed bg-white/[0.03] text-white/30 ring-1 ring-white/[0.06] line-through decoration-rose-400/60",
                        )}
                      >
                        {supportIdentityLabel(id, supNames)}
                      </button>
                    );
                  })}
                </div>
              </div>
              {supMsg && (
                <div
                  className={cn(
                    "mt-2 rounded-xl px-3 py-2 text-[12px] font-semibold ring-1",
                    supMsg.ok ? "bg-emerald-500/12 text-emerald-200 ring-emerald-400/40" : "bg-amber-400/12 text-amber-200 ring-amber-300/40",
                  )}
                >
                  {supMsg.text}
                </div>
              )}

              <div className="mt-3 border-t border-white/[0.06] pt-2.5">
                <div className="text-[11px] font-bold text-white/60">درخواست‌های پشتیبانی باز ({supThreadsAll.length})</div>
                {supThreadsAll.length === 0 ? (
                  <div className="mt-1.5 rounded-xl bg-white/[0.04] px-3 py-2 text-[12px] text-white/45">درخواست پشتیبانی بازی ندارید — بازیکن از «پشتیبانی بمبات» (حالت گفت‌وگو با کادر) می‌فرستد</div>
                ) : (
                  <div className="mt-1.5 flex flex-col gap-2">
                    {supThreadsAll.map((th) => (
                      <div key={th.id} className="rounded-2xl border border-violet-400/25 bg-violet-500/[0.07] p-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <b className="text-[13px] text-violet-100">{th.player}</b>
                          <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold text-white/70">{th.messages.length} پیام</span>
                          <span className="text-[10.5px] text-white/45">آخرین: {fmtDate(th.updatedAt)}</span>
                          {supportAwaitingStaff(th) && <span className="rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-200 ring-1 ring-rose-300/40">در انتظار پاسخ کادر</span>}
                          {th.unread > 0 && <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-200 ring-1 ring-emerald-300/40">ناخواندهٔ بازیکن: {th.unread}</span>}
                          {th.rating > 0 && <span title="امتیاز بازیکن به پاسخ کادر (v51)" className="rounded-full bg-amber-400/15 px-2 py-0.5 text-[10px] font-bold text-amber-200 ring-1 ring-amber-300/40">امتیاز بازیکن: ★ {th.rating.toLocaleString("fa-IR")} از ۵</span>}
                        </div>
                        <div className="mt-2 flex max-h-[160px] flex-col gap-1.5 overflow-y-auto">
                          {th.messages.map((m) => {
                            const meta = m.side === "staff" && m.identity ? SUPPORT_IDENTITY_META[m.identity] : null;
                            const lbl = m.side === "staff" && m.identity ? supportIdentityLabel(m.identity, supNames) : null;
                            if (m.side === "system") {
                              return (
                                <div key={m.id} className="rounded-xl border border-emerald-300/25 bg-emerald-400/[0.07] px-3 py-2 text-[11.5px] leading-relaxed text-emerald-100/90">
                                  ✓ {m.text}
                                </div>
                              );
                            }
                            return (
                              <div key={m.id} className={cn("rounded-xl px-3 py-2 ring-1", meta ? meta.frame : "bg-white/[0.06] ring-white/15")}>
                                <div className="flex items-center gap-1.5 text-[10px] font-bold">
                                  {lbl && meta ? (
                                    <span className={cn("rounded-full px-1.5 py-0.5 text-[9px] font-black", meta.badge)}>{lbl}</span>
                                  ) : (
                                    <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[9px] font-black text-white/70">بازیکن</span>
                                  )}
                                  <span className="truncate text-white/55">{m.from}</span>
                                </div>
                                <div className="mt-1 text-[12px] leading-relaxed text-white/85">{m.text}</div>
                              </div>
                            );
                          })}
                        </div>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <AInput
                            placeholder="پاسخ پشتیبانی به بازیکن…"
                            value={supReply[th.id] ?? ""}
                            onChange={(e) => setSupReply((r) => ({ ...r, [th.id]: e.target.value }))}
                            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); replySupNow(th.id); } }}
                          />
                          <ABtn kind="primary" onClick={() => replySupNow(th.id)}>
                            <Check size={13} /> ارسال
                          </ABtn>
                          {/* v52: خروجی متن گفت‌وگو — بایگانی رسمی پشتیبانی */}
                          <ABtn
                            kind="ghost"
                            title="کپی متن کامل گفت‌وگو برای بایگانی"
                            onClick={() => {
                              const txt = th.messages
                                .map((m) => `[${new Date(m.ts).toLocaleString("fa-IR")}] ${m.side === "staff" ? `${supportIdentityLabel((m.identity ?? "gm") as SupportIdentity, { owner: admin.settings.gmNameOwner, gm: admin.settings.gmNameGm, operator: admin.settings.gmNameOperator })}: ` : m.side === "system" ? "سیستم: " : `${m.from}: `}${m.text}`)
                                .join("\n");
                              const head = `بایگانی پشتیبانی بمبات — بازیکن: ${th.player}\n${txt}`;
                              navigator.clipboard?.writeText(head).then(
                                () => setSupMsg({ ok: true, text: `متن گفت‌وگوی «${th.player}» برای بایگانی کپی شد` }),
                                () => setSupMsg({ ok: false, text: "کپی متن ممکن نشد" }),
                              );
                            }}
                          >
                            <Copy size={13} /> بایگانی گفت‌وگو
                          </ABtn>
                          <ABtn kind="danger" onClick={() => finishSupNow(th.id)} title="با اتمام، کل رشتهٔ گفت‌وگو از بازیکن حذف می‌شود">
                            <Trash2 size={13} /> اتمام گفت‌وگو
                          </ABtn>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </ACard>
          </>
        )}

        {/* ————— v44: تب امنیت — ضد تقلب، ضد حمله، ضد کپی، بن IP و میوت زمان‌دار ————— */}
        {tab === "security" && (
          <>
            <ACard icon={Fingerprint} title="موتور ضد تقلب (Anticheat)" tone={admin.settings.antiCheatEnabled ? "emerald" : "amber"}>
              <div className="flex items-center justify-between rounded-xl bg-white/[0.04] px-3 py-2.5">
                <span className="text-[12.5px] font-semibold">پایش خودکار رفتار مشکوک</span>
                <Toggle
                  checked={admin.settings.antiCheatEnabled}
                  onChange={(v) => {
                    updateSetting("antiCheatEnabled", v);
                    logIt({ ...admin, settings: { ...admin.settings, antiCheatEnabled: v } }, "admin", `موتور ضد تقلب ${v ? "روشن" : "خاموش"} شد`);
                  }}
                />
              </div>
              <div className="mt-2 text-[11px] leading-relaxed text-white/45">
                برد غیرعادی سریع، پرش غیرمنطقی امتیاز و رفتار ماشینی شناسایی و در دفتر امنیت ثبت می‌شود. برای کنش، از کارت «میوت زمان‌دار» همین تب استفاده کنید.
              </div>
              <div className="mt-2.5">
                <div className="text-[11px] font-bold text-white/60">آخرین رویدادهای ضد تقلب</div>
                {secEvents.filter((e) => e.kind === "cheat").length === 0 ? (
                  <div className="mt-1.5 rounded-xl bg-white/[0.04] px-3 py-2 text-[12px] text-white/45">موردی ثبت نشده — بازی پاک است ✓</div>
                ) : (
                  <div className="mt-1.5 flex flex-col gap-1.5">
                    {secEvents.filter((e) => e.kind === "cheat").slice(0, 6).map((e) => (
                      <div key={e.id} className="flex flex-wrap items-center gap-2 rounded-xl bg-white/[0.04] px-3 py-2">
                        <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-bold", e.sev === "high" ? "bg-rose-500/15 text-rose-200" : e.sev === "warn" ? "bg-amber-400/15 text-amber-200" : "bg-sky-500/15 text-sky-200")}>{e.sev === "high" ? "بحرانی" : e.sev === "warn" ? "هشدار" : "اطلاع"}</span>
                        <span className="min-w-0 flex-1 text-[12px] text-white/75">{e.text}</span>
                        <em className="shrink-0 text-[10px] not-italic text-white/35">{fmtTime(e.ts)}</em>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </ACard>

            <ACard icon={Radar} title="محافظ ضد حمله (ضد DDoS / ضد اسپم)" tone={admin.settings.antiDdosEnabled ? "emerald" : "amber"}>
              <div className="flex items-center justify-between rounded-xl bg-white/[0.04] px-3 py-2.5">
                <span className="text-[12.5px] font-semibold">محافظ فعال باشد</span>
                <Toggle
                  checked={admin.settings.antiDdosEnabled}
                  onChange={(v) => {
                    updateSetting("antiDdosEnabled", v);
                    logIt({ ...admin, settings: { ...admin.settings, antiDdosEnabled: v } }, "admin", `محافظ ضد حمله ${v ? "روشن" : "خاموش"} شد`);
                  }}
                />
              </div>
              <div className="mt-2.5">
                <FormGrid>
                  <AForm label="سقف کنش در هر ۱۰ ثانیه (پیام/ری‌اکشن)">
                    <AInput inputMode="numeric" value={admin.settings.antiDdosMaxPer10s} onChange={(e) => updateSetting("antiDdosMaxPer10s", Math.max(3, Math.min(60, Math.round(numInput(e.target.value)))))} dir="ltr" />
                  </AForm>
                  <AForm label="طول کول‌داون پس از هر موج (ثانیه)">
                    <AInput inputMode="numeric" value={admin.settings.antiDdosCooldownSec} onChange={(e) => updateSetting("antiDdosCooldownSec", Math.max(5, Math.min(600, Math.round(numInput(e.target.value)))))} dir="ltr" />
                  </AForm>
                </FormGrid>
              </div>
              <div className="mt-2 text-[11px] leading-relaxed text-white/45">
                عبور از سقف = مسدودی کنش + کول‌داون. با هر موج واقعی، بازیکن ۱۰ دقیقه میوت خودکار می‌شود و بعد از ۳ موج، IP او ۱ ساعت بن خودکار می‌گیرد. حساب مدیریت مستثناست.
              </div>
              <div className="mt-2.5 flex flex-wrap gap-2">
                <ABtn
                  kind="ghost"
                  onClick={() => {
                    resetRateLimits();
                    setSettingsMsg("شمارنده‌های ضد حمله صفر شد");
                    sfx.click();
                  }}
                >
                  <RefreshCcw size={13} /> صفر کردن شمارنده‌ها
                </ABtn>
              </div>
              <div className="mt-2">
                <div className="text-[11px] font-bold text-white/60">آخرین رویدادهای ضد حمله</div>
                {secEvents.filter((e) => e.kind === "ddos").length === 0 ? (
                  <div className="mt-1.5 rounded-xl bg-white/[0.04] px-3 py-2 text-[12px] text-white/45">حمله‌ای ثبت نشده — شبکه آرام است ✓</div>
                ) : (
                  <div className="mt-1.5 flex flex-col gap-1.5">
                    {secEvents.filter((e) => e.kind === "ddos").slice(0, 6).map((e) => (
                      <div key={e.id} className="flex flex-wrap items-center gap-2 rounded-xl bg-white/[0.04] px-3 py-2">
                        <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-bold", e.sev === "high" ? "bg-rose-500/15 text-rose-200" : "bg-amber-400/15 text-amber-200")}>{e.sev === "high" ? "بحرانی" : "هشدار"}</span>
                        <span className="min-w-0 flex-1 text-[12px] text-white/75">{e.text}</span>
                        <em className="shrink-0 text-[10px] not-italic text-white/35">{fmtTime(e.ts)}</em>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </ACard>

            <ACard icon={Copy} title="سامانهٔ ضد کپی محتوا" tone={admin.settings.antiCopyEnabled ? "emerald" : "amber"}>
              <div className="flex items-center justify-between rounded-xl bg-white/[0.04] px-3 py-2.5">
                <span className="text-[12.5px] font-semibold">قفل کپی، راست‌کلیک و Ctrl+U/S/P</span>
                <Toggle
                  checked={admin.settings.antiCopyEnabled}
                  onChange={(v) => {
                    updateSetting("antiCopyEnabled", v);
                    logIt({ ...admin, settings: { ...admin.settings, antiCopyEnabled: v } }, "admin", `سامانهٔ ضد کپی ${v ? "روشن" : "خاموش"} شد`);
                  }}
                />
              </div>
              <div className="mt-2 text-[11px] leading-relaxed text-white/45">
                با روشن بودن، انتخاب متن، منوی راست‌کلیک، کپی/برش و کلیدهای Ctrl+U و Ctrl+S و Ctrl+P در کل اپ بسته می‌شود و هر تلاش در دفتر امنیت ثبت می‌شود (ورودی‌ها مستثنا هستند).
              </div>
            </ACard>

            <ACard icon={Globe} title="بن IP — مسدودسازی شبکه" tone="rose">
              <div className="flex flex-wrap items-center gap-2 rounded-xl bg-white/[0.04] px-3 py-2.5">
                <span className="text-[12px] text-white/60">IP این دستگاه مدیریت:</span>
                <b dir="ltr" className="text-[12.5px] text-sky-200">{deviceIp()}</b>
                <span className="ms-auto text-[10.5px] text-white/40">مدیریت از بن IP مستثناست</span>
              </div>
              <div className="mt-2.5">
                <FormGrid>
                  <AForm label="آدرس IP">
                    <AInput dir="ltr" placeholder="مثلاً 5.112.44.120" value={ipInput} onChange={(e) => setIpInput(e.target.value)} />
                  </AForm>
                  <AForm label="دلیل">
                    <AInput placeholder="مثلاً حملهٔ تکراری" value={ipReason} onChange={(e) => setIpReason(e.target.value)} />
                  </AForm>
                </FormGrid>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {IP_DURATIONS.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => { sfx.click(); setIpDur(d.id); }}
                    className={cn(
                      "h-9 rounded-full px-3.5 text-[11.5px] font-bold transition active:scale-95",
                      ipDur === d.id ? "bg-rose-500/25 text-rose-100 ring-1 ring-rose-300/60" : "bg-white/[0.06] text-white/60 ring-1 ring-white/10",
                    )}
                  >
                    {d.label}
                  </button>
                ))}
                <ABtn kind="danger" onClick={addIpBanNow}>
                  <Ban size={13} /> ثبت بن IP
                </ABtn>
              </div>
              <div className="mt-3">
                <div className="text-[11px] font-bold text-white/60">بن‌های فعال ({ipBans.filter((b) => b.until === 0 || b.until > now).length})</div>
                {ipBans.filter((b) => b.until === 0 || b.until > now).length === 0 ? (
                  <div className="mt-1.5 rounded-xl bg-white/[0.04] px-3 py-2 text-[12px] text-white/45">هیچ IP مسدودی وجود ندارد</div>
                ) : (
                  <div className="mt-1.5 flex flex-col gap-1.5">
                    {ipBans.filter((b) => b.until === 0 || b.until > now).map((b) => (
                      <div key={b.id} className="flex flex-wrap items-center gap-2 rounded-xl bg-rose-500/[0.08] px-3 py-2 ring-1 ring-rose-400/25">
                        <b dir="ltr" className="text-[12px] text-rose-200">{b.ip}</b>
                        <span className="min-w-0 flex-1 truncate text-[11.5px] text-white/65">{b.reason}</span>
                        <span className="shrink-0 text-[10.5px] font-bold text-amber-200">{remainingUntil(b.until, now)}</span>
                        {b.auto && <span className="rounded-full bg-amber-400/15 px-1.5 py-0.5 text-[9px] font-bold text-amber-200">خودکار</span>}
                        <ABtn kind="ghost" onClick={() => removeIpBanNow(b.id)}>
                          <Trash2 size={12} /> رفع
                        </ABtn>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </ACard>

            <ACard icon={Timer} title="میوت زمان‌دار — دستی و خودکار (دقیقه تا ساعت)" tone="amber">
              <div className="mt-2.5">
                <FormGrid>
                  <AForm label="نام بازیکن">
                    <AInput placeholder="مثلاً آرش_۷۷" value={tmName} onChange={(e) => setTmName(e.target.value)} />
                  </AForm>
                  <AForm label="دلیل">
                    <AInput placeholder="مثلاً توهین در چت" value={tmReason} onChange={(e) => setTmReason(e.target.value)} />
                  </AForm>
                </FormGrid>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {MUTE_DURATIONS.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => { sfx.click(); setTmDur(d.id); }}
                    className={cn(
                      "h-9 rounded-full px-3.5 text-[11.5px] font-bold transition active:scale-95",
                      tmDur === d.id ? "bg-amber-400/25 text-amber-100 ring-1 ring-amber-300/60" : "bg-white/[0.06] text-white/60 ring-1 ring-white/10",
                    )}
                  >
                    {d.label}
                  </button>
                ))}
                <ABtn kind="warn" onClick={addTimedMuteNow}>
                  <Timer size={13} /> ثبت میوت زمان‌دار
                </ABtn>
              </div>
              <div className="mt-2 text-[11px] leading-relaxed text-white/45">
                میوت خودکار: محافظ ضد حمله به‌طور خودکار متجاور را ۱۰ دقیقه میوت می‌کند و موتور ضد تقلب رویدادها را برای تصمیم شما ثبت می‌کند. تا پایان مدت، بازیکن در چت کلاب، گروه‌ها و پیام شخصی نمی‌تواند بنویسد.
              </div>
              <div className="mt-3">
                <div className="text-[11px] font-bold text-white/60">میوت‌های فعال ({timedMutes.filter((m) => m.until > now).length})</div>
                {timedMutes.filter((m) => m.until > now).length === 0 ? (
                  <div className="mt-1.5 rounded-xl bg-white/[0.04] px-3 py-2 text-[12px] text-white/45">هیچ میوت فعالی وجود ندارد</div>
                ) : (
                  <div className="mt-1.5 flex flex-col gap-1.5">
                    {timedMutes.filter((m) => m.until > now).map((m) => (
                      <div key={m.id} className="flex flex-wrap items-center gap-2 rounded-xl bg-amber-400/[0.08] px-3 py-2 ring-1 ring-amber-300/25">
                        <b className="text-[12px] text-amber-100">{m.name}</b>
                        <span className="min-w-0 flex-1 truncate text-[11.5px] text-white/65">{m.reason}</span>
                        <span className="shrink-0 text-[10.5px] font-bold text-amber-200">{remainingUntil(m.until, now)}</span>
                        {m.auto && <span className="rounded-full bg-amber-400/15 px-1.5 py-0.5 text-[9px] font-bold text-amber-200">خودکار</span>}
                        <ABtn kind="ghost" onClick={() => removeTimedMuteNow(m.id)}>
                          <Trash2 size={12} /> آزاد
                        </ABtn>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </ACard>

            {/* ————— v52: قلعهٔ امنیت — خودتست ۸ نقطه‌ای + زنجیرهٔ دفتر + نشست‌ها + عیب‌یاب ————— */}
            <ACard icon={ShieldCheck} title="خودتست امنیت — ۸ نقطهٔ سلامت قلعه" tone="violet" side={
              <span data-testid="selftest-score" className={cn("rounded-full px-2.5 py-1 text-[10.5px] font-bold ring-1", securitySelfTest().score === 8 ? "bg-emerald-500/15 text-emerald-200 ring-emerald-400/40" : "bg-amber-500/15 text-amber-200 ring-amber-400/40")}>{`امتیاز سلامت: ${String(securitySelfTest().score).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)])} از ۸`}</span>
            }>
              <div data-testid="selftest" className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {securitySelfTest().points.map((p) => (
                  <div key={p.id} className="flex items-center gap-2 rounded-xl bg-white/[0.04] px-3 py-2">
                    {p.ok ? <BadgeCheck size={15} className="shrink-0 text-emerald-300" /> : <AlertTriangle size={15} className="shrink-0 text-amber-300" />}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12px] font-semibold text-white/85">{p.label}</span>
                      <span className="block truncate text-[10px] text-white/40">{p.hint}</span>
                    </span>
                  </div>
                ))}
              </div>
              <div className="mt-2 text-[11px] leading-relaxed text-white/45">
                خودتست هر بار که این تب باز شود از نو اجرا می‌شود: حافظهٔ محلی، امضای یکپارچگی، زنجیرهٔ دفتر، گیت‌های PIN و ورود، IP دستگاه، عیب‌یاب و دفتر نشست‌ها.
              </div>
            </ACard>

            <ACard icon={History} title="دفتر نشست‌ها — ورود و خروج کل کلاب" tone="sky" side={
              <span data-testid="chain-chip" className={cn("rounded-full px-2.5 py-1 text-[10.5px] font-bold ring-1", verifyJournalChain().ok ? "bg-emerald-500/15 text-emerald-200 ring-emerald-400/40" : "bg-rose-500/15 text-rose-200 ring-rose-400/40")}>{verifyJournalChain().ok ? `زنجیرهٔ دفتر سالم ✓ (${fmtNum(verifyJournalChain().len)})` : "زنجیرهٔ دفتر ناهمخوان!"}</span>
            }>
              {loadSessions().length === 0 ? (
                <div className="text-[12px] text-white/45">هنوز نشستی ثبت نشده — با اولین ورود/خروج، سابقه اینجا می‌آید.</div>
              ) : (
                <div data-testid="sessions-card" className="flex flex-col gap-1.5">
                  {loadSessions().slice(0, 8).map((s) => (
                    <div key={s.id} className="flex flex-wrap items-center gap-2 rounded-xl bg-white/[0.04] px-3 py-2">
                      <span className="rounded-full bg-white/[0.07] px-2 py-0.5 text-[10px] font-bold text-white/60">{SESSION_KIND_FA[s.kind]}</span>
                      <b className="text-[12px] text-white/85">{s.who}</b>
                      <span className="text-[10.5px] text-white/45">{s.role}</span>
                      <span className="min-w-0 flex-1 text-[10px] text-white/35" dir="ltr">IP {s.ip}</span>
                      <em className="shrink-0 text-[10px] not-italic text-white/35">{fmtDate(s.ts)}</em>
                    </div>
                  ))}
                </div>
              )}
            </ACard>

            <ACard icon={Activity} title="عیب‌یاب زنده — خطاهای زمان اجرا" tone={loadErrors().length === 0 ? "emerald" : "amber"} side={
              <span data-testid="diag-count" className="rounded-full bg-white/[0.07] px-2.5 py-1 text-[10.5px] font-bold text-white/70">{`${fmtNum(loadErrors().length)} خطای اخیر`}</span>
            }>
              {loadErrors().length === 0 ? (
                <div className="text-[12px] text-white/45">هیچ خطای زمان اجرا ثبت نشده — صفحه‌ها تمیز است ✓</div>
              ) : (
                <div className="flex flex-col gap-1.5">
                  {loadErrors().slice(0, 10).map((e) => (
                    <div key={e.id} className="flex flex-wrap items-center gap-2 rounded-xl bg-white/[0.04] px-3 py-2">
                      <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[9.5px] font-bold text-amber-200">{e.src === "page" ? "خطای صفحه" : "Promise"}</span>
                      <span className="min-w-0 flex-1 truncate text-[11.5px] text-white/70" dir="ltr">{e.msg}</span>
                      <em className="shrink-0 text-[10px] not-italic text-white/35">{fmtDate(e.ts)}</em>
                    </div>
                  ))}
                </div>
              )}
              <div className="mt-2 flex items-center gap-2">
                <ABtn
                  kind="ghost"
                  onClick={() => {
                    clearErrors();
                    setDiagTick((v) => v + 1);
                  }}
                >
                  <Trash2 size={12} /> پاک‌سازی لاگ خطا
                </ABtn>
                <span className="text-[10.5px] text-white/35">حلقهٔ ۲۰ خطای آخر — با باز شدن پنل نصب می‌شود</span>
              </div>
            </ACard>

            <ACard icon={Radar} title="دفتر رویدادهای امنیت — همهٔ موتورها" tone="sky">
              {secEvents.length === 0 ? (
                <div className="text-[12px] text-white/45">دفتر امنیت خالی است — همه‌چیز آرام است ✓</div>
              ) : (
                <div className="flex flex-col gap-1.5">
                  {secEvents.slice(0, 12).map((e) => (
                    <div key={e.id} className="flex flex-wrap items-center gap-2 rounded-xl bg-white/[0.04] px-3 py-2">
                      <span className="rounded-full bg-white/[0.07] px-2 py-0.5 text-[10px] font-bold text-white/60">{secKindLabel(e.kind)}</span>
                      <span className="min-w-0 flex-1 text-[12px] text-white/75">{e.text}</span>
                      <em className="shrink-0 text-[10px] not-italic text-white/35">{fmtDate(e.ts)}</em>
                    </div>
                  ))}
                </div>
              )}
            </ACard>
          </>
        )}

        {/* ————— تنظیمات (فقط مالک) ————— */}
        {/* ————— v33: کنترل کلاب — چت کلاب / بازی سریع / دوستان / اطلاعیه / بن ————— */}
        {tab === "modlog" && (
          <ACard icon={Eye} title="ناظران و فعالیت کادر — دفتر پاسخ‌گویی کلاب" tone="sky" side={
            <span className="rounded-full bg-sky-500/15 px-2.5 py-1 text-[10.5px] font-bold text-sky-200 ring-1 ring-sky-300/40">{fmtNum(modLogStats().total)} اقدام ثبت‌شده</span>
          }>
            <div className="text-[11px] leading-relaxed text-white/50">
              هر هشدار، میوت، بن، تنظیم اعتبار و یادداشتِ کادر با بازیگر، نقش، هدف و جزئیات اینجا ثبت می‌شود — پاسخ‌گویی شفاف: مالک می‌بیند چه کسی، چه زمانی و روی چه بازیکنی اقدام کرده است.
            </div>
            {/* شمارش کلی امروز و مجموع */}
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(() => {
                const today = modLogStats(undefined, true);
                const all = modLogStats();
                return (
                  <>
                    <KPI label="اقدامات امروز" value={fmtNum(today.total)} sub="کل کادر" tone="sky" />
                    <KPI label="هشدار امروز" value={fmtNum(today.warn)} sub={`مجموع: ${fmtNum(all.warn)}`} tone="amber" />
                    <KPI label="میوت امروز" value={fmtNum(today.mute)} sub={`مجموع: ${fmtNum(all.mute)}`} tone="violet" />
                    <KPI label="بن امروز" value={fmtNum(today.ban)} sub={`مجموع: ${fmtNum(all.ban)}`} tone="rose" />
                  </>
                );
              })()}
            </div>
            {/* فعالیت به‌تفکیک هر عضو کادر */}
            <div className="mt-3 text-[12px] font-bold text-white/70">فعالیت هر عضو کادر</div>
            <div className="mt-2 flex flex-col gap-2">
              {(() => {
                const members = Array.from(new Set(loadModLog().map((e) => e.actor)));
                if (members.length === 0) return <div className="rounded-xl bg-white/[0.04] px-3 py-3 text-center text-[12px] text-white/45">هنوز اقدامی در دفتر ثبت نشده — بعد از اولین هشدار/میوت/بن، فعالیت اینجا دیده می‌شود.</div>;
                return members.map((actor) => {
                  const st = modLogStats(actor);
                  const entry = loadModLog().find((e) => e.actor === actor);
                  return (
                    <div key={actor} className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-black/25 p-3">
                      <span className="grid h-9 w-9 place-items-center rounded-xl bg-linear-to-br from-sky-500/30 to-violet-600/30 text-sky-200"><ShieldCheck size={16} /></span>
                      <div className="min-w-0 flex-1">
                        <b className="text-[13px]">{actor}</b>
                        <small className="ms-2 text-[10px] font-bold text-white/40">{entry?.role ?? "کادر"}</small>
                        <div className="mt-0.5 text-[10.5px] text-white/50">
                          هشدار {fmtNum(st.warn)} · میوت {fmtNum(st.mute)} · بن {fmtNum(st.ban)} · اعتبار {fmtNum(st.credit)} · یادداشت {fmtNum(st.note)} · آخرین اقدام: {modLogLastAgo(st.lastTs, true)}
                        </div>
                      </div>
                    </div>
                  );
                });
              })()}
            </div>
            {/* آخرین اقدامات */}
            <div className="mt-3 text-[12px] font-bold text-white/70">آخرین اقدامات</div>
            <div className="mt-2 flex flex-col gap-1.5">
              {(() => {
                const recent = loadModLog().slice(0, 10);
                if (recent.length === 0) return <div className="rounded-xl bg-white/[0.04] px-3 py-2.5 text-center text-[11.5px] text-white/45">دفتر خالی است.</div>;
                return recent.map((e) => (
                  <div key={e.id} className="flex flex-wrap items-center gap-1.5 rounded-xl bg-black/25 px-3 py-2 text-[11px] ring-1 ring-white/[0.07]" data-testid="modlog-row">
                    <span className="rounded-full bg-violet-500/15 px-2 py-0.5 font-bold text-violet-200 ring-1 ring-violet-300/30">{MOD_ACTION_LABEL[e.action].fa}</span>
                    <b>{e.actor}</b>
                    <span className="text-white/40">({e.role})</span>
                    <span className="text-white/55">→ {e.target}</span>
                    <span className="min-w-0 flex-1 truncate text-white/40">{e.detail}</span>
                    <span className="shrink-0 text-[10px] text-white/35" dir="ltr">{fmtTime(e.ts)}</span>
                  </div>
                ));
              })()}
            </div>
          </ACard>
        )}

        {tab === "control" && (
          <>
            {/* ————— v71: حالت آرامش چت — فاصلهٔ اجباری بین دو پیام پیاپی ————— */}
            <ACard icon={Timer} title="حالت آرامش چت — فاصلهٔ اجباری بین دو پیام پیاپی" tone={slowSecs > 0 ? "sky" : "violet"}>
              <div className="text-[11px] leading-relaxed text-white/50">
                ضد اسپم نرم: بعد از هر پیام، بازیکن باید چند ثانیه صبر کند. ناظر و مدیریت مستثنا هستند. نشان «حالت آرام» کنار سرلوحهٔ چت کلاب دیده می‌شود.
              </div>
              <div className="mt-2.5" data-testid="slow-mode-pills">
                <Pills
                  value={String(slowSecs) as "0" | "5" | "10" | "30"}
                  onChange={(v) => {
                    const secs = parseInt(v, 10);
                    setSlowMode(secs);
                    setSlowSecs(secs);
                    sfx.click();
                    logIt(admin, "chat", secs > 0 ? `حالت آرامش چت روی ${secs} ثانیه فعال شد` : "حالت آرامش چت خاموش شد");
                  }}
                  items={[
                    { id: "0" as const, label: "خاموش" },
                    { id: "5" as const, label: "۵ ثانیه" },
                    { id: "10" as const, label: "۱۰ ثانیه" },
                    { id: "30" as const, label: "۳۰ ثانیه" },
                  ]}
                />
              </div>
              <div className="mt-2 text-[11px] font-bold text-white/60">
                وضعیت فعلی: {slowSecs > 0 ? `فعال — ${fmtNum(slowSecs)} ثانیه فاصله` : "خاموش — پیام‌ها آزاد"}
              </div>
            </ACard>

            {/* ————— v71: سخن روز کادر — پیام طلایی بالای چت کلاب ————— */}
            <ACard icon={Megaphone} title="سخن روز کادر — پیام طلایی ثابت بالای چت باشگاه" tone={dailySaved ? "gold" : "violet"}>
              <div className="text-[11px] leading-relaxed text-white/50">
                اطلاعیهٔ کوتاه روز (تا ۹۰ نویسه) که بالای چت کلاب برای همه با قاب طلایی نشان داده می‌شود — مثلاً «تورنومنت امشب ساعت ۲۱، جایزهٔ ۵۰۰ بمب گلد». با پاک کردن، از چت حذف می‌شود.
              </div>
              <div className="mt-2.5 flex gap-2">
                <AInput
                  value={dailyDraft}
                  onChange={(e) => setDailyDraft(e.target.value.slice(0, 90))}
                  placeholder="متن سخن روز…"
                  maxLength={90}
                  data-testid="daily-msg-input"
                />
                <ABtn
                  kind="primary"
                  onClick={() => {
                    const msg = setDailyMsg(dailyDraft, myName || "کادر");
                    setDailySaved(msg.text ? msg : null);
                    sfx.handWin();
                    logIt(admin, "chat", msg.text ? `سخن روز کادر تنظیم شد: «${msg.text}»` : "سخن روز کادر پاک شد");
                    setGiftMsg(msg.text ? "سخن روز ذخیره شد — بالای چت کلاب دیده می‌شود ✓" : "سخن روز پاک شد ✓");
                  }}
                >
                  ذخیره
                </ABtn>
                {dailySaved && (
                  <ABtn
                    onClick={() => {
                      setDailyMsg("", "");
                      setDailySaved(null);
                      setDailyDraft("");
                      sfx.click();
                      logIt(admin, "chat", "سخن روز کادر پاک شد");
                      setGiftMsg("سخن روز پاک شد ✓");
                    }}
                  >
                    پاک کردن
                  </ABtn>
                )}
              </div>
              {dailySaved && (
                <div className="mt-2 flex items-center gap-2 rounded-xl border border-amber-300/30 bg-amber-400/[0.08] px-3 py-2 text-[11px] text-amber-100" data-testid="daily-msg-preview">
                  <Megaphone size={13} className="shrink-0 text-amber-300" />
                  <span className="min-w-0 flex-1 font-bold">{dailySaved.text}</span>
                  <span className="shrink-0 text-[9.5px] text-amber-200/70">روی چت کلاب زنده است</span>
                </div>
              )}
              {giftMsg && <div className="mt-2 rounded-xl bg-emerald-500/10 px-3 py-2 text-[11px] font-bold text-emerald-200">{giftMsg}</div>}
            </ACard>

            {/* ————— v71: هدیهٔ لحظه‌ای — بمب گلد برای بازیکن این دستگاه با جشن ————— */}
            <ACard icon={Gift} title="هدیهٔ لحظه‌ای — بمب گلد فوری با نوتیف و جشن" tone="gold">
              <div className="text-[11px] leading-relaxed text-white/50">
                یک هدیهٔ فوری به بازیکن این دستگاه بدهید (مثلاً جشن رودرحلمی یا جبران یک مشکل) — بمب گلد واقعاً به کیف پول می‌رسد، نوتیف «هدیهٔ لحظه‌ای» می‌رود و در لاگ ثبت می‌شود.
              </div>
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <Pills
                  value={String(giftAmount) as "5" | "10" | "25" | "50"}
                  onChange={(v) => setGiftAmount(parseInt(v, 10))}
                  items={[
                    { id: "5" as const, label: "+۵" },
                    { id: "10" as const, label: "+۱۰" },
                    { id: "25" as const, label: "+۲۵" },
                    { id: "50" as const, label: "+۵۰" },
                  ]}
                />
                <ABtn
                  kind="primary"
                  onClick={() => {
                    const target = playerName || myName;
                    if (!target || !onChargeLocal) {
                      setGiftMsg("بازیکن مقصد پیدا نشد");
                      return;
                    }
                    onChargeLocal(target, giftAmount);
                    onBroadcastNotif?.("هدیهٔ لحظه‌ای کادر", `یک هدیهٔ ${fmtNum(giftAmount)} بمب گلدی از مدیریت کلاب برای شما ارسال شد — خوش بگذره!`);
                    logIt(admin, "wallet", `هدیهٔ لحظه‌ای +${fmtNum(giftAmount)} بمب گلد برای ${target} ارسال شد`);
                    sfx.handWin();
                    setGiftMsg(`هدیهٔ +${fmtNum(giftAmount)} بمب گلد برای «${target}» ارسال شد ✓`);
                  }}
                >
                  <span className="flex items-center gap-1.5"><Gift size={14} /> ارسال هدیه</span>
                </ABtn>
              </div>
              {giftMsg && <div className="mt-2 rounded-xl bg-emerald-500/10 px-3 py-2 text-[11px] font-bold text-emerald-200">{giftMsg}</div>}
            </ACard>

            {/* ————— v65: مدیریت چت‌روم‌های رنکی — اتاق سطح‌دار ساختهٔ مدیریت ————— */}
            <ACard icon={Users} title="چت‌روم‌های رنکی — اتاق دستی برای هر سطح از بازیکنان" tone="violet">
              <div data-rooms-tick={roomsTick}>
              <div className="text-[11px] leading-relaxed text-white/50">
                اتاق چت بسازید که فقط بازیکنان با سطح (رنک) مشخص بتوانند وارد شوند — مثلاً اتاق ویژهٔ سطح ۲۰ به بالا. بازیکنانِ کمتر از سطح، دکمهٔ قفل می‌بینند و وارد نمی‌شوند؛ مدیریت همیشه می‌تواند وارد شود.
              </div>
              <div className="mt-2.5 flex flex-col gap-2">
                {loadClubRooms().map((r) => (
                  <div key={r.id} className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-black/25 p-3">
                    <span className="grid h-9 w-9 place-items-center rounded-xl bg-linear-to-br from-indigo-500 to-blue-600 text-[17px]">{r.icon}</span>
                    <b className="text-[13px]">{r.name}</b>
                    <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-bold", r.minLevel ? "bg-amber-500/15 text-amber-200 ring-1 ring-amber-400/40" : "bg-emerald-500/15 text-emerald-200 ring-1 ring-emerald-400/30")}>
                      {r.minLevel ? `ویژهٔ سطح ${fmtNum(r.minLevel)}+` : "بدون محدودیت"}
                    </span>
                    <span className="min-w-0 flex-1" />
                    <ASelect
                      value={String(r.minLevel ?? 0)}
                      onChange={(v) => {
                        const lv = parseInt(v, 10);
                        const list = loadClubRooms().map((x) => (x.id === r.id ? (lv > 0 ? { ...x, minLevel: lv } : { id: x.id, name: x.name, icon: x.icon }) : x));
                        saveClubRooms(list);
                        setRoomsTick((k) => k + 1);
                        commit(adminLog(admin, "chat", `دروازهٔ سطح چت‌روم «${r.name}» به ${lv > 0 ? `سطح ${lv}+` : "بدون محدودیت"} تغییر کرد`));
                      }}
                    >
                      {CLUB_ROOM_LEVELS.map((lv) => (
                        <option key={lv} value={lv}>{lv === 0 ? "بدون محدودیت" : `سطح ${lv}+`}</option>
                      ))}
                    </ASelect>
                  </div>
                ))}
                {loadClubRooms().length === 0 && <div className="rounded-xl bg-white/[0.04] px-3 py-3 text-center text-[12px] text-white/45">هنوز چت‌روم دستی‌ای ساخته نشده — از «باشگاه آنلاین» با حساب مدیریت بسازید.</div>}
              </div>
              <div className="mt-2 text-[11px] text-white/40">ساخت اتاق جدید با دروازهٔ سطح، از شیت «ساخت چت‌روم» در باشگاه آنلاین انجام می‌شود؛ اینجا فقط دروازهٔ سطح تغییر می‌کند.</div>
              </div>
            </ACard>

            <ACard icon={MessageSquare} title="چت کلاب در «باشگاه آنلاین» — قطع/وصل و رفتار با الفاظ رکیک" tone={admin.settings.clubChatEnabled ? "sky" : "amber"}>
              <div className="flex items-center justify-between rounded-xl bg-white/[0.04] px-3 py-2.5">
                <span className="text-[12.5px] font-semibold">
                  چت زندهٔ کلاب فعال باشد
                  <small className="ms-2 text-[10.5px] font-medium text-white/40">{admin.settings.clubChatEnabled ? "باز — همه می‌توانند بنویسند" : "بسته — کادر پیام برای همه خاموش است"}</small>
                </span>
                <Toggle
                  checked={admin.settings.clubChatEnabled}
                  onChange={(v) => {
                    const next = { ...admin, settings: { ...admin.settings, clubChatEnabled: v } };
                    logIt(next, "chat", v ? "چت کلاب (باشگاه آنلاین) فعال شد" : "چت کلاب (باشگاه آنلاین) خاموش شد");
                    /* v92: در حالت زنده، کلید چت روی سرور هم هم‌گام می‌شود (best-effort و بی‌صدا) */
                    apiSetConfig({ chatEnabled: v });
                    sfx.click();
                  }}
                />
              </div>

              <div className="mt-3 mb-1.5 text-[12px] font-bold text-white/70">رفتار با پیام دارای الفاظ رکیک</div>
              <Pills
                value={admin.settings.clubChatMode}
                onChange={(v) => {
                  const next = { ...admin, settings: { ...admin.settings, clubChatMode: v } };
                  logIt(next, "chat", v === "mask" ? "رفتار چت کلاب: پاک‌سازی واژهٔ رکیک با «***»" : "رفتار چت کلاب: پیام رکیک اصلاً ارسال نمی‌شود");
                  sfx.click();
                }}
                items={[
                  { id: "mask" as const, label: "پاک‌سازی با «***»" },
                  { id: "block" as const, label: "حذف کامل پیام" },
                ]}
              />

              <div className="mt-2 text-[11px] leading-relaxed text-white/45">
                خط لولهٔ ضدتوهین چت کلاب: چت بازیکنِ میوت‌شده از ابتدا بسته است؛ اگر «فیلتر خودکار چت» روشن باشد، هر پیام بررسی می‌شود — در حالت «پاک‌سازی» واژهٔ رکیک با *** جایگزین شده و تخلف ثبت می‌شود و در حالت «حذف کامل» پیام اصلاً ارسال نمی‌شود. بعد از رسیدن به «حد آستانهٔ میوت خودکار» (تب تنظیمات)، چت بازیکن به‌طور خودکار محدود و در لاگ ثبت می‌شود. واژه‌های دستی فیلتر را در تب «چت و مدیریت چت» اضافه کنید.
              </div>
            </ACard>

            <ACard icon={Crown} title="مدیریت میزها — شروع میزها از مرکز مدیریت" tone={admin.settings.vipTableEnabled ? "gold" : "sky"} side={
              admin.settings.tablesScheduleEnabled ? <span data-testid="tbl-sched-side" className="rounded-full bg-amber-500/15 px-2.5 py-1 text-[10.5px] font-bold text-amber-200 ring-1 ring-amber-400/40">زمان‌بندی: {admin.settings.tablesStartTime}</span> : <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-[10.5px] font-bold text-emerald-200 ring-1 ring-emerald-400/40">میزها باز</span>
            }>
              {/* v51: زمان‌بندی شروع میزها */}
              <div className="flex items-center justify-between rounded-xl bg-white/[0.04] px-3 py-2.5">
                <span className="text-[12.5px] font-semibold">
                  زمان‌بندی شروع میزها فعال باشد
                  <small className="ms-2 text-[10.5px] font-medium text-white/40">{admin.settings.tablesScheduleEnabled ? `میزها در ساعت ${admin.settings.tablesStartTime} شروع می‌شوند — تا آن ساعت ساخت و ورود میز بسته است` : "میزها همیشه بازند — بدون ساعت شروع"}</small>
                </span>
                <Toggle
                  checked={admin.settings.tablesScheduleEnabled}
                  onChange={(v) => {
                    updateSetting("tablesScheduleEnabled", v);
                    setTablesMsg(v ? `زمان‌بندی شروع میزها فعال شد — میزها ساعت ${admin.settings.tablesStartTime} باز می‌شوند` : "زمان‌بندی خاموش شد — همهٔ میزها همیشه بازند");
                    sfx.click();
                  }}
                />
              </div>
              <div className="mt-3 mb-1.5 text-[12px] font-bold text-white/70">ساعت شروع میزها</div>
              <AForm label="ساعت شروع (HH:MM) — بازیکن‌ها در لابی همین ساعت را می‌بینند">
                <AInput
                  dir="ltr"
                  value={admin.settings.tablesStartTime}
                  aria-label="ساعت شروع میزها"
                  onChange={(e) => {
                    updateSetting("tablesStartTime", e.target.value);
                    setTablesMsg("");
                  }}
                />
              </AForm>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {["18:00", "21:00", "22:30", "23:00"].map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => { updateSetting("tablesStartTime", h); setTablesMsg(`ساعت شروع میزها روی ${h} ثبت شد`); sfx.click(); }}
                    className={cn(
                      "h-8 rounded-full px-3 text-[11.5px] font-bold tabular-nums transition active:scale-95",
                      admin.settings.tablesStartTime === h ? "bg-linear-to-b from-amber-400 to-amber-600 text-amber-950" : "bg-white/[0.06] text-white/55 ring-1 ring-white/10 hover:text-white/80",
                    )}
                  >
                    {h}
                  </button>
                ))}
              </div>

              {/* باز/بستهٔ تک‌به‌تک میزهای لابی */}
              <div className="mt-4 mb-1.5 text-[12px] font-bold text-white/70">میزهای لابی هر بازی — باز/بسته</div>
              <div className="flex flex-col gap-1.5">
                {([
                  { id: "hokm", label: "حکم" },
                  { id: "shelem", label: "شلم" },
                  { id: "spades", label: "حکم اسپیک" },
                  { id: "backgammon", label: "تخته نرد" },
                  { id: "football", label: "فوتبال انگشتی" },
                  { id: "paintball", label: "پینت‌بال" },
                ] as const).map((g) => {
                  const on = admin.settings.tablesOpen[g.id] !== false;
                  return (
                    <div key={g.id} data-testid={`tbl-ctl-${g.id}`} className={cn("flex items-center justify-between rounded-xl px-3 py-2.5", on ? "bg-white/[0.04]" : "bg-rose-500/[0.08] ring-1 ring-rose-400/25")}>
                      <span className="text-[12.5px] font-semibold">
                        {g.label}
                        <small className="ms-2 text-[10.5px] font-medium text-white/40">{on ? "میزهای لابی باز است" : "بسته — میزهایش از لابی همهٔ بازیکن‌ها حذف می‌شود"}</small>
                      </span>
                      <Toggle checked={on} onChange={(v) => { updateSetting("tablesOpen", { ...admin.settings.tablesOpen, [g.id]: v }); sfx.click(); }} />
                    </div>
                  );
                })}
              </div>

              {/* میز رسمی VIP */}
              <div className="mt-4 mb-1.5 text-[12px] font-bold text-white/70">میز رسمی VIP باشگاه</div>
              <div data-testid="vip-ctl" className="flex items-center justify-between rounded-xl bg-white/[0.04] px-3 py-2.5">
                <span className="text-[12.5px] font-semibold">
                  میز VIP در لابی باشگاه باز باشد
                  <small className="ms-2 text-[10.5px] font-medium text-white/40">{admin.settings.vipTableEnabled ? "باز — بالای لابی با تاج طلایی؛ فقط بازیکنان سطح ۵۰ به بالا" : "بسته — هیچ بازیکنی نمی‌بیند"}</small>
                </span>
                <Toggle
                  checked={admin.settings.vipTableEnabled}
                  onChange={(v) => {
                    updateSetting("vipTableEnabled", v);
                    setTablesMsg(v ? "میز رسمی VIP در لابی باز شد — فقط برای بازیکنان سطح ۵۰ به بالا" : "میز رسمی VIP بسته شد");
                    sfx.click();
                  }}
                />
              </div>
              <div className="mt-2 text-[11px] leading-relaxed text-white/45">
                شروع میزها فقط از همین کارت تعیین می‌شود: با فعال بودن زمان‌بندی، تا ساعت مقرر ساخت لابی و ورود به میزها در باشگاه آنلاین بسته است و چیپ «شروع میزها» بالای لابی به بازیکن‌ها نشان داده می‌شود؛ بعد از آن ساعت، میزها خودکار باز می‌شوند. بازیِ بسته‌شده از فهرست لابی و شیت ساخت میز حذف می‌شود. میز VIP هم با تاج طلایی بالای لابی می‌نشیند و ورود به آن فقط برای بازیکنان سطح ۵۰ به بالاست.
              </div>
              {tablesMsg && <div className="mt-2 rounded-xl bg-emerald-500/12 px-3 py-2 text-[12px] text-emerald-200 ring-1 ring-emerald-400/40" data-testid="tbl-msg">{tablesMsg}</div>}
            </ACard>

            <ACard icon={Zap} title="بازی سریع — قواعد صف، طول مسابقه و بازی‌های مجاز" tone="violet">
              <div className="mb-2 rounded-xl bg-emerald-500/12 px-3 py-2 text-[11.5px] leading-relaxed text-emerald-200 ring-1 ring-emerald-400/35">
                v102 — میزهای بازی سریع کارتی (حکم، شلم، اسپیک، نرد) فقط با بازیکن واقعی شروع می‌شوند و هیچ‌وقت ربات نمی‌گیرند؛ بعد از ۶۰ ثانیه انتظار، فقط کارت پیشنهاد «تمرین با ربات‌ها» به بازیکن نشان داده می‌شود و اگر ادامه بدهد، جستجوی واقعی سر جایش می‌ماند.
              </div>
              <AForm label={`مهلت جستجوی واقعی پل فوتبال انگشتی تا پیشنهاد ربات — ${Math.max(60, admin.settings.quickBotFillSec)} ثانیه`}>
                <AInput inputMode="numeric" dir="ltr" value={admin.settings.quickBotFillSec} onChange={(e) => updateSetting("quickBotFillSec", Math.min(120, Math.max(60, numInput(e.target.value))))} />
              </AForm>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {[60, 75, 90, 120].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => { updateSetting("quickBotFillSec", s); sfx.click(); }}
                    className={cn(
                      "h-8 rounded-full px-3 text-[11.5px] font-bold transition active:scale-95",
                      admin.settings.quickBotFillSec === s ? "bg-linear-to-b from-violet-500 to-indigo-600 text-white" : "bg-white/[0.06] text-white/55 ring-1 ring-white/10 hover:text-white/80",
                    )}
                  >
                    {fmtNum(s)} ثانیه
                  </button>
                ))}
              </div>
              <div className="mt-2 text-[11px] leading-relaxed text-white/45">
                v102 — ربات دیگر هرگز بی‌اجازه وارد نمی‌شود: بعد از این مدت جستجوی واقعی، فقط «پیشنهاد بازی با ربات» به بازیکن نشان داده می‌شود و خودش انتخاب می‌کند. حداقل قاعده ۶۰ ثانیه است (درخواست کاربر: بعد از ۱ دقیقه تلاش برای بازی آنلاین). بازی‌های کارتی هم هیچ‌وقت ربات نمی‌گیرند و بعد از ۶۰ ثانیه فقط پیشنهاد تمرین می‌بینند. بازهٔ مجاز ۶۰ تا ۱۲۰ ثانیه.
              </div>

              <div className="mt-4 mb-1.5 text-[12px] font-bold text-white/70">طول مسابقهٔ سریع بازی‌های کارتی</div>
              <Pills
                value={String(admin.settings.quickHands) as "0" | "3" | "5"}
                onChange={(v) => { updateSetting("quickHands", Number(v)); sfx.click(); }}
                items={[
                  { id: "0" as const, label: "مسابقهٔ کامل" },
                  { id: "3" as const, label: "۳ دسته" },
                  { id: "5" as const, label: "۵ دسته" },
                ]}
              />
              <div className="mt-2 text-[11px] text-white/45">«مسابقهٔ کامل» یعنی بازی تا رسیدن به هدف امتیاز ادامه دارد؛ تخته نرد همیشه تک‌بازی است و از این قاعده پیروی نمی‌کند.</div>

              <div className="mt-4 mb-1.5 text-[12px] font-bold text-white/70">بازی‌های مجاز در بازی سریع</div>
              <div className="flex flex-col gap-1.5">
                {(["hokm", "shelem", "spades", "backgammon"] as GameMode[]).map((g) => {
                  const on = admin.settings.quickPerGame[g] !== false;
                  return (
                    <div key={g} className={cn("flex items-center justify-between rounded-xl px-3 py-2.5", on ? "bg-white/[0.04]" : "bg-rose-500/[0.08] ring-1 ring-rose-400/25")}>
                      <span className="text-[12.5px] font-semibold">
                        {MODE_MAP[g].title}
                        <small className="ms-2 text-[10.5px] font-medium text-white/40">{on ? "در بازی سریع فعال" : "خاموش — از صفحهٔ بازی سریع حذف می‌شود"}</small>
                      </span>
                      <Toggle checked={on} onChange={(v) => { updateSetting("quickPerGame", { ...admin.settings.quickPerGame, [g]: v }); sfx.click(); }} />
                    </div>
                  );
                })}
              </div>
              <div className="mt-2 text-[11px] text-white/45">بازی خاموش‌شده از صفحهٔ «بازی سریع» برداشته می‌شود و شروع صف برایش بسته است؛ میزهای دوستانه و «ورود با کد» از این قاعده مستثنا هستند.</div>
            </ACard>

            <ACard icon={Users} title="دوستان — سقف دنبال کردن" tone="emerald">
              <AForm label={`حداکثر تعداد دوستِ قابل دنبال کردن برای هر بازیکن — ${admin.settings.maxFriends} نفر`}>
                <AInput inputMode="numeric" dir="ltr" value={admin.settings.maxFriends} onChange={(e) => updateSetting("maxFriends", Math.min(100, Math.max(3, numInput(e.target.value))))} />
              </AForm>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {[10, 20, 50, 100].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => { updateSetting("maxFriends", n); sfx.click(); }}
                    className={cn(
                      "h-8 rounded-full px-3 text-[11.5px] font-bold transition active:scale-95",
                      admin.settings.maxFriends === n ? "bg-linear-to-b from-emerald-500 to-teal-600 text-white" : "bg-white/[0.06] text-white/55 ring-1 ring-white/10 hover:text-white/80",
                    )}
                  >
                    {fmtNum(n)}
                  </button>
                ))}
              </div>
              <div className="mt-2 text-[11px] text-white/45">بعد از پر شدن سقف، دکمهٔ «دنبال کردن» با پیام «سقف پر است» بسته می‌شود؛ دنبال‌شده‌های قبلی دست‌نخورده می‌مانند. بازهٔ مجاز ۳ تا ۱۰۰ نفر.</div>
            </ACard>

            <ACard icon={Megaphone} title="اطلاعیهٔ کلاب — بنر دستور روی صفحهٔ اصلی همهٔ بازیکنان" tone="amber" side={
              admin.settings.announce.active ? <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-[10.5px] font-bold text-emerald-200 ring-1 ring-emerald-400/40">روشن</span> : <span className="rounded-full bg-white/10 px-2.5 py-1 text-[10.5px] font-bold text-white/50">پنهان</span>
            }>
              <div className="flex items-center justify-between rounded-xl bg-white/[0.04] px-3 py-2.5">
                <span className="text-[12.5px] font-semibold">
                  نمایش بنر اطلاعیه
                  <small className="ms-2 text-[10.5px] font-medium text-white/40">{admin.settings.announce.active ? "روی صفحهٔ اصلی همه است" : "هیچ‌کس نمی‌بیند"}</small>
                </span>
                <Toggle checked={admin.settings.announce.active} onChange={(v) => { updateSetting("announce", { ...admin.settings.announce, active: v }); sfx.click(); }} />
              </div>

              <div className="mt-3 mb-1.5 text-[12px] font-bold text-white/70">نوع و لحن اطلاعیه</div>
              <Pills
                value={admin.settings.announce.tone}
                onChange={(v) => { updateSetting("announce", { ...admin.settings.announce, tone: v }); sfx.click(); }}
                items={[
                  { id: "info" as const, label: "اطلاعیه" },
                  { id: "event" as const, label: "رویداد" },
                  { id: "warn" as const, label: "هشدار" },
                ]}
              />

              <AForm label={`متن اطلاعیه (${admin.settings.announce.text.length}/200)`}>
                <textarea
                  className="min-h-[72px] w-full rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2 text-[12.5px] leading-relaxed outline-none transition focus:border-amber-400/60"
                  placeholder="مثلاً: امشب ساعت ۲۱ تورنومنت حکم با صندوقچهٔ ۵۰ بمب گلد برگزار می‌شود — بلیط را از صفحهٔ اصلی بگیرید!"
                  maxLength={200}
                  value={admin.settings.announce.text}
                  onChange={(e) => updateSetting("announce", { ...admin.settings.announce, text: e.target.value.slice(0, 200) })}
                />
              </AForm>

              {admin.settings.announce.text.trim() && (
                <div className={cn(
                  "mt-2 flex items-center gap-2.5 rounded-[20px] border px-4 py-3",
                  admin.settings.announce.tone === "info" ? "border-sky-400/25 bg-sky-500/10 text-sky-200" : admin.settings.announce.tone === "event" ? "border-violet-400/25 bg-violet-500/10 text-violet-200" : "border-amber-400/25 bg-amber-500/10 text-amber-200",
                )}>
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/10">{admin.settings.announce.tone === "info" ? "📣" : admin.settings.announce.tone === "event" ? "🎉" : "⚠️"}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[11px] font-bold opacity-70">پیش‌نمایش بنر بازیکن</span>
                    <span className="block whitespace-pre-wrap text-[13px] font-semibold leading-relaxed">{admin.settings.announce.text}</span>
                  </span>
                </div>
              )}
              {/* v38: ارسال متن اطلاعیه به‌صورت نوتیف واقعی به صندوق بازیکنان */}
              {admin.settings.announce.text.trim() && (
                <div className="mt-2.5">
                  <ABtn
                    kind="primary"
                    onClick={() => {
                      onBroadcastNotif?.(
                        "اطلاعیهٔ کلاب",
                        admin.settings.announce.text.trim(),
                      );
                      commit(adminLog(admin, "admin", `اطلاعیهٔ کلاب «${admin.settings.announce.text.trim().slice(0, 40)}${admin.settings.announce.text.length > 40 ? "…" : ""}» به‌صورت نوتیف برای بازیکنان ارسال شد`));
                      sfx.handWin();
                      setSettingsMsg("اطلاعیه به صندوق نوتیف بازیکنان ارسال شد ✓");
                    }}
                  >
                    <Bell size={14} /> ارسال این اطلاعیه به‌صورت نوتیف
                  </ABtn>
                  <div className="mt-1.5 text-[11px] text-white/45">همراه نمایش بنر، با این دکمه متن اطلاعیه به صندوق نوتیف همهٔ بازیکنان هم می‌رود و زنگ بالای صفحه روشن می‌شود.</div>
                </div>
              )}
              <div className="mt-2 text-[11px] leading-relaxed text-white/45">
                بعد از هر تغییر متن یا نوع، بنر برای همهٔ دستگاه‌ها دوباره باز می‌شود — حتی برای کسانی که قبلاً بنر قبلی را با × بسته بودند. بنر فقط روی صفحهٔ اصلی نمایش داده می‌شود و بازیکن می‌تواند ببندد.
              </div>
            </ACard>

            {/* ————— v89: نوار پیام ناظران و مدیران — نوار حرکتی بالای همهٔ صفحه‌ها ————— */}
            <TickerCard
              enabled={admin.settings.tickerEnabled !== false}
              authorName={myName || "کادر کلاب"}
              roleLabel={myRole ? ROLE_LABEL[myRole] : "کادر"}
              /* v92: در حالت زنده، فهرست و کنش‌های نوار با سرور واقعی است */
              live={liveMode}
              onToggleEnabled={(v) => {
                updateSetting("tickerEnabled", v);
                /* v92: کلید نوار روی سرور هم هم‌گام می‌شود (best-effort و بی‌صدا) */
                apiSetConfig({ tickerEnabled: v });
                sfx.click();
                logIt(admin, "chat", v ? "نوار پیام ناظران و مدیران فعال شد" : "نوار پیام ناظران و مدیران خاموش شد");
              }}
              onLog={(text) => logIt(admin, "chat", text)}
            />

            {/* ————— v89: حالت GoD «چشم خدا» — کارت مخفی؛ فقط مالک این کارت را می‌بیند ————— */}
            {myRole === "owner" && (
              <GodCard
                adminName={myName || "مالک"}
                onLog={(text) => logIt(admin, "admin", text)}
              />
            )}

            <ACard icon={Ban} title="مسدودسازی بازیکن — بنِ کلاب" tone="rose" side={
              <span className="rounded-full bg-rose-500/15 px-2.5 py-1 text-[10.5px] font-bold text-rose-200 ring-1 ring-rose-400/40">{fmtNum(activeBans.length)} بن فعال</span>
            }>
              <div className="text-[11px] leading-relaxed text-white/45">
                بن روی نام بازیکن بسته می‌شود: تا پایان مدت، کل اپ برای او با صفحهٔ «حساب شما مسدود شد» قفل می‌شود (دلیل و زمان باقی‌مانده را می‌بیند). حساب‌های مدیریتی مستثنا هستند تا بتوانند از پنل، بن را رفع کنند.
              </div>

              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <AForm label="نام بازیکن (دقیقاً همان نام درون بازی)">
                  <AInput value={banName} onChange={(e) => setBanName(e.target.value.slice(0, 24))} placeholder="مثلاً: آرش" />
                </AForm>
                <AForm label="دلیل مسدودی (برای خودش نمایش داده می‌شود)">
                  <AInput value={banReason} onChange={(e) => setBanReason(e.target.value.slice(0, 80))} placeholder="مثلاً: توهین مکرر در چت" />
                </AForm>
              </div>
              <div className="mt-2 mb-1.5 text-[12px] font-bold text-white/70">مدت بن</div>
              <Pills
                value={banDur}
                onChange={(v) => { setBanDur(v); sfx.click(); }}
                items={BAN_DURATIONS.map((d) => ({ id: d.id, label: d.label }))}
              />
              <div className="mt-2 flex items-center gap-2">
                <ABtn kind="danger" onClick={addBan} disabled={!banName.trim()}>
                  <span className="inline-flex items-center gap-1.5"><Ban size={13} /> ثبت مسدودی</span>
                </ABtn>
                {banMsg && (
                  <span className={cn("rounded-xl px-3 py-2 text-[12px] ring-1", banMsg.ok ? "bg-emerald-500/12 text-emerald-200 ring-emerald-400/40" : "bg-rose-500/12 text-rose-200 ring-rose-400/40")}>
                    {banMsg.text}
                  </span>
                )}
              </div>

              <div className="mt-3 flex flex-col gap-1.5">
                {activeBans.length === 0 && (
                  <div className="rounded-xl bg-white/[0.04] px-3 py-3 text-center text-[12px] text-white/45">هیچ بن فعالی وجود ندارد — کلاب کاملاً باز است.</div>
                )}
                {activeBans.map((b) => (
                  <div key={b.id} className="flex flex-wrap items-center gap-2 rounded-xl bg-rose-500/[0.08] px-3 py-2.5 ring-1 ring-rose-400/25">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-rose-500/15 text-rose-300"><Ban size={14} /></span>
                    <span className="min-w-0 flex-1">
                      <b className="block text-[12.5px] font-bold text-white/85">{b.name}</b>
                      <small className="block truncate text-[10.5px] text-white/45">{b.reason || "بدون دلیل ثبت‌شده"} · توسط {b.by}</small>
                    </span>
                    <span className="rounded-full bg-black/30 px-2.5 py-1 text-[10.5px] font-bold text-amber-200 tabular-nums" dir="ltr">{banRemaining(b, now)}</span>
                    <ABtn kind="ghost" onClick={() => liftBan(b.id)} title="رفع بن">
                      <span className="inline-flex items-center gap-1 text-emerald-200"><Check size={13} /> رفع بن</span>
                    </ABtn>
                  </div>
                ))}
              </div>
            </ACard>
          </>
        )}

        {tab === "settings" && (
          <>
            {/* ————— v98: کلید خاموش/روشن کل بازی‌های آفلاین — همگام با سرور و همهٔ دستگاه‌ها ————— */}
            <ACard icon={Power} title="بازی‌های آفلاین — خاموش/روشنِ کل بخش" tone={admin.settings.offlineGamesOff ? "violet" : "emerald"} className={admin.settings.offlineGamesOff ? "ring-1 ring-violet-400/40" : ""}>
              <div className="flex items-center justify-between rounded-xl bg-white/[0.04] px-3 py-2.5">
                <span className="text-[12.5px] font-semibold">
                  {admin.settings.offlineGamesOff ? "بازی‌های آفلاین خاموش است" : "بازی‌های آفلاین فعال است"}
                  <small className="ms-2 text-[10.5px] font-medium text-white/40">حکم، شلم، اسپیک، نرد، فوتبال، پینت‌بال — رویدادها و بازی سریع آنلاین بی‌تأثیر</small>
                </span>
                <Toggle checked={!admin.settings.offlineGamesOff} onChange={(v) => { updateSetting("offlineGamesOff", !v); apiSetConfig({ offlineGamesOff: !v }); setSettingsMsg("بازی‌های آفلاین روی همهٔ دستگاه‌ها درجا اعمال شد"); sfx.click(); }} />
              </div>
              <p className="mt-2 text-[10.5px] leading-relaxed text-white/40">
                با خاموش‌کردن، کارت‌های بازی آفلاین روی صفحهٔ «بازی‌های آفلاین» همهٔ بازیکنان قفل می‌شود و ورود از هر مسیر دیگری (خانه، کشو و…) هم بسته می‌شود؛ برچسب «بازی سریع آنلاین» راهنمای بازیکنان برای بازی آنلاین می‌ماند.
              </p>
            </ACard>
            <ACard icon={AlertTriangle} title="حالت تعمیر بخش‌ها — خاموش/روشنِ تک‌به‌تک" tone={admin.settings.maintenance ? "violet" : "amber"} className={admin.settings.maintenance ? "ring-1 ring-violet-400/40" : ""}>
              <div className="flex items-center justify-between rounded-xl bg-white/[0.04] px-3 py-2.5">
                <span className="text-[12.5px] font-semibold">
                  حالت تعمیر کل سامانه
                  <small className="ms-2 text-[10.5px] font-medium text-white/40">{admin.settings.maintenance ? "همهٔ بازی‌ها خاموش است" : "سامانه فعال"}</small>
                </span>
                <Toggle checked={admin.settings.maintenance} onChange={(v) => { updateSetting("maintenance", v); setSettingsMsg("تنظیمات با موفقیت ذخیره شد"); }} />
              </div>
              <div className="mt-2 flex flex-col gap-1.5">
                {Object.entries(SECTIONS_FA).map(([k, label]) => {
                  const off = k === "store" ? !admin.settings.storeEnabled : k === "treasure" ? !admin.settings.treasureEnabled : !!admin.settings.gameMaintenance[k];
                  const setOff = (v: boolean) => {
                    if (k === "store") {
                      updateSetting("storeEnabled", !v);
                      /* v92: در حالت زنده، کلید فروشگاه روی سرور هم هم‌گام می‌شود (best-effort) */
                      apiSetConfig({ shopOpen: !v });
                    }
                    else if (k === "treasure") updateSetting("treasureEnabled", !v);
                    else updateSetting("gameMaintenance", { ...admin.settings.gameMaintenance, [k]: v });
                    setSettingsMsg("تنظیمات با موفقیت ذخیره شد");
                  };
                  return (
                    <div key={k} className={cn("flex items-center justify-between rounded-xl px-3 py-2.5", off ? "bg-rose-500/[0.08] ring-1 ring-rose-400/25" : "bg-white/[0.04]")}>
                      <span className="text-[12.5px] font-semibold">
                        {label}
                        <small className="ms-2 text-[10.5px] font-medium text-white/40">{off ? "در حالت تعمیر — خاموش" : "فعال"}</small>
                      </span>
                      <Toggle checked={!off} onChange={(v) => { sfx.click(); setOff(!v); }} />
                    </div>
                  );
                })}
              </div>
              <div className="mt-2 text-[11px] leading-relaxed text-white/45">
                هر بخش که تیک تعمیر بخورد، از منوی بازیکنان حذف یا غیرفعال می‌شود: کارت بازی «تعمیرات» می‌گیرد، شروع بازی و مسابقهٔ تورنومنت بسته می‌شود و دکمه‌های مرتبط قفل می‌شوند.
              </div>
            </ACard>

            <ACard icon={ShieldCheck} title="حساب مالک کلاب — ورود و تیک بنفش" tone="gold">
              <FormGrid>
                <AForm label="نام کاربری مالک (تیک بنفش کنار همین نام نمایش داده می‌شود)">
                  <AInput value={admin.settings.adminName} onChange={(e) => updateSetting("adminName", e.target.value.slice(0, 24))} />
                </AForm>
                <AForm label="گذرواژهٔ ورود مالک">
                  <AInput dir="ltr" value={admin.settings.adminPass} onChange={(e) => updateSetting("adminPass", e.target.value.slice(0, 24))} />
                </AForm>
              </FormGrid>
              <div className="mt-2 text-[11px] leading-relaxed text-white/45">
                فقط با همین حساب می‌توان از صفحهٔ ورود (دکمهٔ «ورود مدیر کلاب») وارد سامانهٔ مدیریت شد؛ حساب‌های اعطایی هم از همان دکمه با نام و گذرواژهٔ خودشان وارد می‌شوند (سطحشان را از تب «اعطای ادمینی» تنظیم کنید). رمز پنل (PIN) لایهٔ دوم امنیت است.
              </div>
              {/* v59: تاج کنار نام مدیر کل در چت — فقط همین حساب، روشن/خاموش */}
              <div className="mt-2.5 flex items-center justify-between rounded-xl bg-amber-400/[0.06] px-3 py-2.5 ring-1 ring-amber-300/20">
                <span className="flex items-center gap-2 text-[12.5px] font-semibold">
                  <img src={CROWN_ICON} alt="" draggable={false} className="h-6 w-6" />
                  <span>
                    تاج کنار نام من در چت
                    <small className="ms-2 text-[10.5px] font-medium text-white/40">فقط کنار نام مدیر کل دیده می‌شود</small>
                  </span>
                </span>
                <Toggle
                  checked={honorsUi.crown}
                  onChange={(v) => { sfx.click(); setCrownVisible(v); setSettingsMsg(v ? "✓ تاج کنار نام شما در چت روشن شد" : "✓ تاج خاموش شد — نام شما تمیز نشان داده می‌شود"); }}
                />
              </div>
            </ACard>

            {/* ————— v48: پشتیبانی — نام نمایشی عنوان‌های کادر (قابل تنظیم توسط مالک) ————— */}
            <ACard icon={Headset} title="پشتیبانی بمبات — نام نمایشی عنوان‌های کادر" tone="violet">
              <div className="mb-2.5 text-[11px] leading-relaxed text-white/45">
                در «پشتیبانی بمبات»، پاسخ‌های کادر با سه عنوان رسمی و کادر رنگی متفاوت می‌آید. نام هر عنوان را اینجا عوض کنید — خالی بماند به پیش‌فرض برمی‌گردد.
              </div>
              <FormGrid>
                <AForm label="نام عنوان مالک (پیش‌فرض: Owner — کادر طلایی)">
                  <AInput value={admin.settings.gmNameOwner} onChange={(e) => { updateSetting("gmNameOwner", e.target.value.slice(0, 24)); setSupNameMsg("نام‌های پشتیبانی ذخیره شد ✓"); }} />
                </AForm>
                <AForm label="نام عنوان ناظر (پیش‌فرض: GM — کادر بنفش)">
                  <AInput value={admin.settings.gmNameGm} onChange={(e) => { updateSetting("gmNameGm", e.target.value.slice(0, 24)); setSupNameMsg("نام‌های پشتیبانی ذخیره شد ✓"); }} />
                </AForm>
                <AForm label="نام عنوان اپراتور (پیش‌فرض: Operator — کادر آبی)">
                  <AInput value={admin.settings.gmNameOperator} onChange={(e) => { updateSetting("gmNameOperator", e.target.value.slice(0, 24)); setSupNameMsg("نام‌های پشتیبانی ذخیره شد ✓"); }} />
                </AForm>
              </FormGrid>
              {supNameMsg && <div className="mt-2 rounded-xl bg-emerald-500/12 px-3 py-2 text-[12px] text-emerald-200 ring-1 ring-emerald-400/40">{supNameMsg}</div>}
              <div className="mt-2 text-[11px] leading-relaxed text-white/45">
                قواعد پاسخ: مالک با هر سه عنوان، مدیر ارشد با GM و Operator، ناظر فقط با GM و صندوق‌دار فقط با Operator — چیپ‌های غیرمجاز در تب چت قفل می‌شوند و پاسخ با عنوان غیرمجاز ارسال نمی‌شود.
              </div>
            </ACard>

            <ACard icon={Settings} title="تنظیمات سامانه" tone="violet">
              <FormGrid>
                <AForm label="رمز پنل مدیریت (PIN)">
                  <AInput dir="ltr" value={admin.settings.pin} onChange={(e) => updateSetting("pin", e.target.value.slice(0, 8))} />
                </AForm>
                <AForm label="حداقل واریز کارت‌به‌کارت (تومان)">
                  <AInput inputMode="numeric" value={admin.settings.minDepositToman} onChange={(e) => updateSetting("minDepositToman", Math.max(0, numInput(e.target.value)))} dir="ltr" />
                </AForm>
                {/* v52: قفل خودکار نشست مدیریت پس از بی‌کاری */}
                <AForm label="قفل خودکار پنل پس از بی‌کاری (دقیقه — صفر یعنی خاموش)">
                  <AInput
                    inputMode="numeric"
                    dir="ltr"
                    value={String(admin.settings.idleLockMin)}
                    onChange={(e) => updateSetting("idleLockMin", Math.max(0, Math.min(60, numInput(e.target.value) || 0)))}
                  />
                </AForm>
              </FormGrid>
              {/* v52: سنجش قدرت PIN — راهنمای امن حین تغییر رمز */}
              {(() => {
                const p = admin.settings.pin;
                const strong = p.length >= 7 && /^(?=.*\d)(?=.*[a-zA-Z])/i.test(p);
                const good = p.length >= 5 && !/^(\d)\1+$/.test(p);
                const label = strong ? "قوی — عالی" : good ? "متوسط — قابل قبول" : "ضعیف — ترکیب حرف و عدد بلندتر بگذارید";
                return (
                  <div data-testid="pin-strength" className="mt-2 flex items-center gap-2 rounded-xl bg-white/[0.04] px-3 py-2 text-[11.5px] font-bold">
                    <span className={cn("h-2 w-2 rounded-full", strong ? "bg-emerald-400" : good ? "bg-amber-400" : "bg-rose-400")} />
                    <span className={strong ? "text-emerald-200" : good ? "text-amber-200" : "text-rose-200"}>{label}</span>
                    <span className="text-white/35">— گیت ضد پتک فعّال است: ۳ تلاش اشتباه = قفل ۴۵ ثانیه (تدریجی ×۲)</span>
                  </div>
                );
              })()}

              <div className="mb-2 mt-4 flex items-center gap-2 text-[13px] font-bold">
                <span className={cn("grid h-7 w-7 place-items-center rounded-lg", TONE.sky)}>
                  <CreditCard size={14} />
                </span>
                درگاه شارژ و قیمت‌گذاری بمب گلد
              </div>
              <FormGrid>
                <AForm label="قیمت هر بمب گلد (تومان)">
                  <AInput inputMode="numeric" value={admin.settings.bombGoldToman} onChange={(e) => updateSetting("bombGoldToman", Math.max(1, numInput(e.target.value)))} dir="ltr" />
                </AForm>
                <AForm label="نرخ هر ترون (تومان)">
                  <AInput inputMode="numeric" value={admin.settings.trxToman} onChange={(e) => updateSetting("trxToman", Math.max(1, numInput(e.target.value)))} dir="ltr" />
                </AForm>
                <AForm label="شماره کارت واریز (کارت‌به‌کارت)" span2>
                  <AInput dir="ltr" value={admin.settings.cardNumber} onChange={(e) => updateSetting("cardNumber", e.target.value.slice(0, 24))} />
                </AForm>
                <AForm label="نام صاحب کارت">
                  <AInput value={admin.settings.cardHolder} onChange={(e) => updateSetting("cardHolder", e.target.value.slice(0, 40))} />
                </AForm>
                <AForm label="بانک">
                  <AInput value={admin.settings.cardBank} onChange={(e) => updateSetting("cardBank", e.target.value.slice(0, 30))} />
                </AForm>
                <AForm label="آدرس ولت ترون (TRX)" span2>
                  <AInput dir="ltr" value={admin.settings.trxAddress} onChange={(e) => updateSetting("trxAddress", e.target.value.slice(0, 60))} />
                </AForm>
              </FormGrid>
              <div className="mt-2 text-[11px] leading-relaxed text-white/45">
                شارژ فقط از دو راه انجام می‌شود: <b className="text-white/70">کارت‌به‌کارت تومانی</b> (شماره کارت بالا برای بازیکنان نمایش داده می‌شود) یا <b className="text-white/70">ترون TRX</b>. ماشین‌حساب شارژ بر همین مبنا حساب می‌کند: ۱ بمب گلد = {fmtToman(admin.settings.bombGoldToman)} ≈ {(admin.settings.bombGoldToman / admin.settings.trxToman).toFixed(2)} ترون.
              </div>

              {settingsMsg && <div className="mt-2 rounded-xl bg-emerald-500/12 px-3 py-2 text-[12px] text-emerald-200 ring-1 ring-emerald-400/40">{settingsMsg}</div>}
              <div className="mt-3 flex flex-col gap-1.5">
                {[
                  { k: "maintenance" as const, label: "حالت تعمیرات سامانه" },
                  { k: "chatFilter" as const, label: "فیلتر خودکار چت" },
                  { k: "autoMuteEnabled" as const, label: "میوت خودکار متخلفان چت" },
                  { k: "autoApproveTx" as const, label: "تأیید خودکار تراکنش‌های شارژ" },
                  { k: "autoNotifications" as const, label: "نوتیفیکیشن‌های اطلاعیهٔ سامانه" },
                  { k: "soundNotifications" as const, label: "صدای اعلان نوتیفیکیشن" },
                ].map((row) => (
                  <div key={row.k} className="flex items-center justify-between rounded-xl bg-white/[0.04] px-3 py-2.5">
                    <span className="text-[12.5px] font-semibold">{row.label}</span>
                    <Toggle checked={admin.settings[row.k]} onChange={(v) => { updateSetting(row.k, v); setSettingsMsg("تنظیمات با موفقیت ذخیره شد"); }} />
                  </div>
                ))}
              </div>
              <div className="mt-3 flex gap-2">
                <ABtn onClick={() => { setSettingsMsg("تنظیمات ذخیره شد ✓"); updateSetting("bombGoldToman", admin.settings.bombGoldToman); }}>ذخیره تنظیمات</ABtn>
                <ABtn kind="danger" onClick={resetAdmin}>بازنشانی</ABtn>
              </div>
            </ACard>

            <ACard icon={ShieldAlert} title="امنیت مدیر" tone="sky">
              <div className="flex flex-col gap-1.5 text-[12px]">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/[0.04] px-3 py-2.5">
                  <span className="text-white/60">حساب مالک (ورود از صفحهٔ ورود)</span>
                  <b className="inline-flex items-center gap-1.5">
                    {admin.settings.adminName} <PurpleTick size={13} />
                  </b>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/[0.04] px-3 py-2.5">
                  <span className="text-white/60">حساب‌های اعطایی (اعطای ادمینی)</span>
                  <b className="tabular-nums">{admin.accounts.length} حساب · در تب «اعطای ادمینی»</b>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/[0.04] px-3 py-2.5">
                  <span className="text-white/60">تأیید دو مرحله‌ای (حساب + PIN)</span>
                  <b className="text-emerald-300">فعال</b>
                </div>
              </div>
            </ACard>
          </>
        )}

        {/* ————— لاگ‌ها ————— */}
        {/* ————— v81: استودیو به‌روزرسانی — ۱۰۰ مورد جدید ————— */}
        {tab === "studio" && (
          <UpdateStudio admin={admin} onChange={onChange} playerName={playerName} />
        )}

        {tab === "logs" && (
          <>
            <Pills
              value={logFilter}
              onChange={setLogFilter}
              items={[
                { id: "all", label: "همه" },
                { id: "admin", label: "مدیر" },
                { id: "wallet", label: "کیف پول" },
                { id: "player", label: "بازیکنان" },
                { id: "chat", label: "چت" },
                { id: "store", label: "فروشگاه" },
                { id: "treasure", label: "گنجینه" },
              ]}
            />
            <div className="flex flex-col gap-1.5">
              {admin.logs.filter((l) => logFilter === "all" || l.kind === logFilter).length === 0 ? (
                <div className="rounded-xl bg-white/[0.04] px-3 py-4 text-center text-[12px] text-white/45">رویدادی در این دسته ثبت نشده است</div>
              ) : (
                admin.logs
                  .filter((l) => logFilter === "all" || l.kind === logFilter)
                  .map((l) => (
                    <div key={l.id} className="flex items-start gap-2.5 rounded-xl bg-white/[0.04] px-3 py-2.5">
                      <span
                        className={cn(
                          "mt-1 h-2 w-2 shrink-0 rounded-full",
                          l.kind === "admin" ? "bg-violet-400" : l.kind === "wallet" ? "bg-amber-300" : l.kind === "player" ? "bg-sky-400" : l.kind === "chat" ? "bg-emerald-400" : l.kind === "store" ? "bg-fuchsia-400" : "bg-orange-400",
                        )}
                      />
                      <span className="min-w-0 flex-1 text-[12px] leading-snug text-white/75">{l.text}</span>
                      <small className="shrink-0 text-[10px] tabular-nums text-white/35" dir="ltr">
                        {new Date(l.ts).toLocaleTimeString("fa-IR-u-nu-latn")}
                      </small>
                    </div>
                  ))
              )}
            </div>
          </>
        )}
      </div>

      {/* ————— v46: پیش‌نمایش صفحهٔ رسمی — همان صفحه‌ای که بازیکن بالای بازی‌اش می‌بیند ————— */}
      {tkPreview && (
        <div className="official-bg fixed inset-0 z-[86] flex flex-col" dir="rtl">
          <div className="flex items-center justify-between bg-black/55 px-4 py-2.5 text-[11px] font-bold text-amber-200 backdrop-blur">
            <span className="flex items-center gap-1.5">
              <ShieldCheck size={14} />
              پیش‌نمایش مدیریت — بازیکن این صفحه را دقیقاً به این شکل می‌بیند
            </span>
            <button onClick={() => setTkPreviewId(null)} className="grid h-8 w-8 place-items-center rounded-full bg-white/10 text-white/80 ring-1 ring-white/15 transition active:scale-90" aria-label="بستن پیش‌نمایش">
              <X size={14} />
            </button>
          </div>
          <div className="official-head px-5 pt-6 pb-5">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <span className={cn("grid h-14 w-14 place-items-center rounded-3xl ring-1", pvMeta.bg, pvMeta.ring, pvMeta.text)}>
                  <PvIcon size={26} />
                </span>
                <div>
                  <div className="text-[12px] font-bold text-white/55">ارتباط رسمی بمب کلاب</div>
                  <div className={cn("mt-0.5 text-[19px] font-black", pvMeta.text)}>{pvMeta.label}</div>
                  <div className="mt-1 flex items-center gap-1.5 text-[11px] text-white/60">
                    <BadgeCheck size={13} className="text-violet-300" />
                    {tkPreview.openedBy}
                    <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[9.5px] font-bold">{tkPreview.role}</span>
                  </div>
                </div>
              </div>
              <span className="grid h-9 w-9 place-items-center rounded-full bg-black/50 text-white/45 ring-1 ring-white/15">
                <Lock size={15} />
              </span>
            </div>
            <div className="mt-3.5 rounded-2xl border border-white/10 bg-black/30 px-3 py-2 text-[10.5px] leading-relaxed text-white/50">
              این یک گفت‌وگوی رسمی یک‌طرفه است؛ پیام‌ها فقط از سمت ناظران و مدیریت کلاب ارسال می‌شود و با «اتمام چت» به‌طور کامل حذف می‌شود.
            </div>
          </div>
          <div className="no-scrollbar flex-1 space-y-2.5 overflow-y-auto px-4 pb-4">
            {tkPreview.messages.map((m) => (
              <div key={m.id} className="official-msg">
                <div className="flex items-center gap-2 text-[11px] font-bold text-amber-200">
                  <BadgeCheck size={13} />
                  <span className="truncate">{m.from}</span>
                  <span className="rounded-full bg-amber-400/15 px-1.5 py-0.5 text-[9px] font-black text-amber-200 ring-1 ring-amber-300/40">{m.role}</span>
                  <span className="ms-auto text-[9.5px] font-medium text-white/40">{new Date(m.ts).toLocaleTimeString("fa-IR-u-nu-latn", { hour: "2-digit", minute: "2-digit" })}</span>
                </div>
                <p className="mt-1.5 whitespace-pre-wrap text-[13.5px] leading-relaxed text-white/90">{m.text}</p>
              </div>
            ))}
            <div className="flex items-center justify-center gap-1.5 pt-2 text-[10px] text-white/35">
              <Lock size={10} />
              ارسال پیام فقط از سمت مدیریت است
            </div>
          </div>
          <div className="px-4 pb-5">
            <button onClick={() => { setTkPreviewId(null); sfx.click(); }} className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white/10 text-[13px] font-bold text-white/80 ring-1 ring-white/15 transition active:scale-95">
              <X size={15} />
              بستن پیش‌نمایش
            </button>
          </div>
        </div>
      )}
      {chestFx && (
        <ChestGiftOverlay spec={chestFx} onClose={() => setChestFx(null)} />
      )}
    </div>
  );
}

/* ————————————————— v89: کارت «نوار پیام ناظران و مدیران» —————————————————
   مدیریت کامل نوار حرکتی: کلید فعال بودن نوار، افزودن پیام با لحن،
   روشن/خاموش کردن هر پیام و حذف — نویسنده و عنوان رسمی خودکار ثبت می‌شود. */
function TickerCard({ enabled, authorName, roleLabel, onToggleEnabled, onLog, live }: {
  enabled: boolean;
  authorName: string;
  roleLabel: string;
  onToggleEnabled: (v: boolean) => void;
  onLog: (text: string) => void;
  /** v92: در حالت زنده، فهرست پیام‌ها و کنش‌ها با سرور واقعی است */
  live?: boolean;
}) {
  const { items } = useTicker();
  const { showToast } = useApp();
  const [text, setText] = useState("");
  const [tone, setTone] = useState<TickerTone>("info");
  /* ————— v92: وضعیت زندهٔ نوار روی سرور ————— */
  const [srvItems, setSrvItems] = useState<TickerApiItem[]>([]);
  const [srvBusy, setSrvBusy] = useState(false);
  const [srvErr, setSrvErr] = useState<string | null>(null);

  /* در حالت زنده، فهرست پیام‌ها از سرور بارگیری و پس از هر کنش تازه می‌شود */
  const pullSrv = useCallback(async () => {
    if (!live) return;
    setSrvBusy(true);
    try {
      const r = await api.ticker();
      setSrvItems(r.items || []);
      setSrvErr(null);
    } catch (e) {
      setSrvErr(e instanceof ApiError && e.offline ? "سرور در دسترس نیست — فهرست زندهٔ نوار بارگیری نشد" : "دریافت پیام‌های نوار از سرور ناموفق بود");
    } finally {
      setSrvBusy(false);
    }
  }, [live]);

  useEffect(() => {
    if (!live) return;
    void pullSrv();
  }, [live, pullSrv]);

  /* در حالت زنده، ردیف‌ها از سرور می‌آیند؛ در حالت محلی همان استور قبلی */
  const list: TickerItem[] = live
    ? srvItems.map((it) => ({ id: it.id, text: it.text, tone: it.tone, author: it.author, role: it.role, ts: it.ts, active: it.active !== false }))
    : items;

  const send = async () => {
    const clean = text.trim();
    if (!clean) return;
    /* v92: در حالت زنده، پیام واقعی روی سرور ثبت می‌شود — موفق/ناموفق با toast صادقانه */
    if (live) {
      try {
        await api.tickerAdd(clean, tone);
        showToast("روی سرور اعمال شد");
        onLog(`پیام تازه روی نوار سرور ثبت شد (${TICKER_TONE_LABEL[tone].fa}): «${clean.slice(0, 40)}${clean.length > 40 ? "…" : ""}»`);
        setText("");
        void pullSrv();
      } catch (e) {
        showToast(e instanceof ApiError && e.offline ? "سرور در دسترس نیست — پیام ثبت نشد" : "ثبت پیام روی سرور ناموفق بود", "error");
      }
      return;
    }
    addTickerItem({ text: clean, tone, author: authorName, role: roleLabel });
    onLog(`پیام تازه در نوار ناظران و مدیران ثبت شد (${TICKER_TONE_LABEL[tone].fa}): «${clean.slice(0, 40)}${clean.length > 40 ? "…" : ""}»`);
    sfx.coin();
    setText("");
  };

  /* v92: روشن/خاموش کردن هر پیام — در حالت زنده با PATCH سرور */
  const toggleItem = async (it: TickerItem) => {
    if (live) {
      try {
        await api.tickerPatch(it.id, { active: !it.active });
        showToast("روی سرور اعمال شد");
        onLog(`پیام نوار «${it.text.slice(0, 24)}…» ${it.active ? "خاموش" : "روشن"} شد`);
        void pullSrv();
      } catch (e) {
        showToast(e instanceof ApiError && e.offline ? "سرور در دسترس نیست — تغییر اعمال نشد" : "تغییر وضعیت پیام روی سرور ناموفق بود", "error");
      }
      return;
    }
    setTickerItemActive(it.id, !it.active);
    sfx.click();
    onLog(`پیام نوار «${it.text.slice(0, 24)}…» ${it.active ? "خاموش" : "روشن"} شد`);
  };

  /* v92: حذف پیام — در حالت زنده با DELETE سرور */
  const removeItem = async (it: TickerItem) => {
    if (live) {
      try {
        await api.tickerRemove(it.id);
        showToast("روی سرور اعمال شد");
        onLog(`پیام نوار «${it.text.slice(0, 24)}…» حذف شد`);
        void pullSrv();
      } catch (e) {
        showToast(e instanceof ApiError && e.offline ? "سرور در دسترس نیست — پیام حذف نشد" : "حذف پیام روی سرور ناموفق بود", "error");
      }
      return;
    }
    removeTickerItem(it.id);
    sfx.illegal();
    onLog(`پیام نوار «${it.text.slice(0, 24)}…» حذف شد`);
  };
  return (
    <ACard icon={Megaphone} title="نوار پیام ناظران و مدیران — نوار حرکتی بالای صفحه‌های بازیکنان" tone="amber" side={
      enabled
        ? <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-[10.5px] font-bold text-emerald-200 ring-1 ring-emerald-400/40" data-testid="ticker-on">روشن</span>
        : <span className="rounded-full bg-white/10 px-2.5 py-1 text-[10.5px] font-bold text-white/50" data-testid="ticker-off">خاموش</span>
    }>
      <div className="flex items-center justify-between rounded-xl bg-white/[0.04] px-3 py-2.5">
        <span className="text-[12.5px] font-semibold">
          نمایش نوار حرکتی
          <small className="ms-2 text-[10.5px] font-medium text-white/40">{enabled ? "بالای همهٔ صفحه‌های اصلی دیده می‌شود" : "هیچ بازیکنی نوار را نمی‌بیند"}</small>
        </span>
        <button
          onClick={() => onToggleEnabled(!enabled)}
          className={cn("relative h-7 w-12 shrink-0 rounded-full transition-colors", enabled ? "bg-emerald-500/80" : "bg-white/15")}
          aria-label={enabled ? "خاموش کردن نوار" : "روشن کردن نوار"}
          data-testid="ticker-toggle"
        >
          <span className={cn("absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all", enabled ? "start-6" : "start-1")} />
        </button>
      </div>

      <div className="mt-3 space-y-2" data-testid="ticker-list">
        {/* v92: وضعیت هم‌گام‌سازی/خطای سرور — پیام صادقانه */}
        {live && srvBusy && <div className="text-[10.5px] font-bold text-white/45">هم‌گام‌سازی با سرور…</div>}
        {live && srvErr && <div className="rounded-xl bg-rose-500/12 px-3 py-2 text-[11.5px] font-bold text-rose-200 ring-1 ring-rose-400/40">{srvErr}</div>}
        {list.length === 0 && <div className="rounded-xl bg-white/[0.03] px-3 py-3 text-center text-[11px] text-white/40">هنوز پیامی ثبت نشده — اولین پیام کادر را بنویسید.</div>}
        {list.map((it) => (
          <div key={it.id} className={cn("rounded-xl px-3 py-2 ring-1", it.active ? "bg-white/[0.05] ring-white/10" : "bg-white/[0.02] ring-white/5 opacity-55")} data-testid="ticker-item">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: TICKER_TONE_LABEL[it.tone].color }} />
              <span className="rounded-full px-1.5 py-0.5 text-[9px] font-black" style={{ color: TICKER_TONE_LABEL[it.tone].color, background: `${TICKER_TONE_LABEL[it.tone].color}1f` }}>{TICKER_TONE_LABEL[it.tone].fa}</span>
              <span className="truncate text-[10.5px] font-bold text-white/70">{it.author} · {it.role}</span>
              <button
                onClick={() => { void toggleItem(it); }}
                className="ms-auto shrink-0 rounded-full bg-white/10 px-2 py-1 text-[9.5px] font-bold text-white/70 transition hover:bg-white/15"
              >
                {it.active ? "خاموش کن" : "روشن کن"}
              </button>
              <button
                onClick={() => { void removeItem(it); }}
                className="shrink-0 rounded-full bg-rose-500/15 px-2 py-1 text-[9.5px] font-bold text-rose-200 transition hover:bg-rose-500/25"
              >
                حذف
              </button>
            </div>
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-white/75">{it.text}</p>
          </div>
        ))}
      </div>

      <div className="mt-3 rounded-xl border border-white/10 bg-white/[0.03] p-3">
        <div className="text-[11px] font-bold text-white/60">پیام تازهٔ کادر — همان لحظه روی نوار حرکتی همه می‌رود</div>
        <textarea
          className="mt-2 min-h-[64px] w-full rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2 text-[12.5px] leading-relaxed outline-none transition focus:border-amber-400/60"
          placeholder="مثلاً: تورنومنت شلم امشب ساعت ۲۲ — جایزهٔ ۱۰۰ بمب گلد!"
          maxLength={180}
          value={text}
          onChange={(e) => setText(e.target.value.slice(0, 180))}
          data-testid="ticker-input"
        />
        <div className="mt-2 flex items-center gap-2">
          <ASelect value={tone} onChange={(v) => setTone(v as TickerTone)}>
            <option value="info">اطلاعیه</option>
            <option value="event">رویداد</option>
            <option value="warn">هشدار</option>
            <option value="vip">ViP</option>
          </ASelect>
          <ABtn kind="primary" onClick={send} disabled={!text.trim()}>
            <Megaphone size={14} /> ثبت روی نوار
          </ABtn>
          <span className="text-[10px] text-white/35">{text.length}/180</span>
        </div>
        <div className="mt-1.5 text-[10.5px] text-white/40">نویسنده و عنوان شما ({authorName} · {roleLabel}) خودکار ثبت می‌شود؛ لمس نوار توسط بازیکن، فهرست کامل پیام‌ها را باز می‌کند.</div>
      </div>
    </ACard>
  );
}

/* ————————————————— v89: کارت مخفی «GoD · چشم خدا» — فقط مالک —————————————————
   کلید روشن/خاموش حالت نظارت کامل: دسترسی بدون پرداختی به همهٔ بخش‌ها،
   خواندن بی‌صدهای پیام‌ها، دفتر ناظران و کنسول چشم خدا. برای بازیکنان و
   سایر سطوح کادر این کارت اصلاً رندر نمی‌شود. */
function GodCard({ adminName, onLog }: { adminName: string; onLog: (text: string) => void }) {
  const god = useGod();
  return (
    <ACard icon={EyeOff} title="GoD · چشم خدا — حالت نظارت کامل (مخفی، فقط مالک)" tone="gold" side={
      god.on
        ? <span className="rounded-full bg-amber-400/20 px-2.5 py-1 text-[10.5px] font-black text-amber-100 ring-1 ring-amber-300/50" data-testid="god-on">فعال</span>
        : <span className="rounded-full bg-white/10 px-2.5 py-1 text-[10.5px] font-bold text-white/50" data-testid="god-off">خاموش</span>
    }>
      <div className="text-[11px] leading-relaxed text-white/55">
        وقتی فعال باشد: گوی چشم برای خودت روی صفحه می‌آید و کنسول نظارت باز می‌شود — آمار کامل سیستم، وضعیت تک‌تک بازی‌ها و میزها، دفتر پیام‌های همهٔ چت‌روم‌ها و پیام‌های شخصی و گروه‌ها (بدون دیده شدن، بدون نشان ناخوانده)، تیکت‌های رسمی و اعضای ViP. همهٔ دروازه‌ها هم برای تو باز است: باتری، اعتبار، لِوِل اتاق‌ها، میز ViP و خریدها بدون هیچ پرداختی.
      </div>
      <div className="mt-2.5 flex items-center justify-between rounded-xl bg-white/[0.04] px-3 py-2.5">
        <span className="text-[12.5px] font-semibold">
          حالت چشم خدا
          <small className="ms-2 text-[10.5px] font-medium text-white/40">{god.on ? "نظارت نامرئی فعال است" : "برای هیچ‌کس دیده نمی‌شود"}</small>
        </span>
        <button
          onClick={() => { godSet(!god.on, adminName); onLog(god.on ? "حالت GoD (چشم خدا) خاموش شد" : "حالت GoD (چشم خدا) فعال شد — نظارت نامرئی"); sfx.click(); }}
          className={cn("relative h-7 w-12 shrink-0 rounded-full transition-colors", god.on ? "bg-amber-400/90" : "bg-white/15")}
          aria-label={god.on ? "خاموش کردن چشم خدا" : "روشن کردن چشم خدا"}
          data-testid="god-toggle"
        >
          <span className={cn("absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all", god.on ? "start-6" : "start-1")} />
        </button>
      </div>
      <div className="mt-2 text-[10.5px] text-white/40">برای بازیکنان و حتی سایر سطوح کادر، این حالت و گوی چشم کاملاً نامرئی است — هیچ اثری در هیچ صفحه‌ای ندارد.</div>
    </ACard>
  );
}
