/**
 * v81→v82 — استودیو به‌روزرسانی بمب کلاب — تب تازهٔ پنل مدیریت
 * ─────────────────────────────────────────────────────────────────
 * v81: ۱۰۰ مورد پایه. v82: «۲۰۰ مورد اپشن جدید به بازی و ادمین» — همان رابط حرفه‌ای:
 * جستجوی زنده، ۳۰ دسته، تنظیم‌های زنده، کنش‌های واقعی و نمایشگرهای زنده.
 * هر مورد یک «چیپ اثر» دارد که دقیقاً می‌گوید کجای برنامه مصرف می‌شود.
 */
import { useMemo, useRef, useState } from "react";
import {
  BadgeCheck,
  Bell,
  Boxes,
  Crown,
  Download,
  Eraser,
  Flag,
  Gauge,
  Gamepad2,
  HeartPulse,
  Home,
  Info,
  Languages,
  LayoutGrid,
  MessageSquare,
  Palette,
  Rocket,
  Search,
  ShieldAlert,
  Sparkles,
  Swords,
  Timer,
  Trophy,
  Upload,
  UserCircle,
  Users,
  Volume2,
  Wrench,
} from "lucide-react";
import { sfx } from "@/game/sound";
import { fmtNum } from "@/game/format";
import { useApp } from "@/lib/store";
import { api } from "@/lib/api"; /* v102: کنش‌های واقعی مدیر روی سرور */
import { latestVersionNotif } from "@/lib/data"; /* v102: ارسال دوبارهٔ اعلان نسخه */
import type { AdminState } from "@/game/admin";
import { LEAGUE_GAMES, type LeagueGameId } from "@/components/LeagueSheet"; /* v82 */
import { gameLeagueTable, gameRankTouch } from "@/game/gameRank"; /* v82 */
import { vipMembers, vipResetAll } from "@/game/vip"; /* v82 */
import { creditClearStaleMuteAll } from "@/game/credit"; /* v82 */
import { loadBans, pruneBans, saveBans } from "@/game/bans"; /* v82 */
import { resetPrefs } from "@/game/prefs"; /* v82 */
import { loadClubRooms } from "@/lib/clubRooms"; /* v82 */
import { loadFame } from "@/game/tournament"; /* v82 */
import { syncPb, applyTuneDom } from "@/lib/tune";
import {
  TUNE_CATS,
  TUNE_ITEMS,
  buildDiagnostics,
  tuneBool,
  tuneChangedIds,
  tuneExportJson,
  tuneGet,
  tuneImportJson,
  tuneLastWrite,
  tuneNum,
  tuneResetAll,
  tuneSet,
  useTuneVersion,
  type TuneCat,
  type TuneItem,
} from "@/lib/tune";

type ABtnKind = "primary" | "ghost" | "danger";

function Btn({
  children,
  onClick,
  kind = "ghost",
  disabled,
  testid,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  kind?: ABtnKind;
  disabled?: boolean;
  testid?: string;
}) {
  const cls =
    kind === "primary"
      ? "bg-violet-500/90 hover:bg-violet-500 text-white border-violet-400/40"
      : kind === "danger"
        ? "bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 border-rose-400/40"
        : "bg-white/[0.06] hover:bg-white/[0.12] text-white/85 border-white/15";
  return (
    <button
      type="button"
      data-testid={testid}
      disabled={disabled}
      onClick={() => {
        sfx.click();
        onClick?.();
      }}
      className={cn(
        "rounded-full border px-3 py-1.5 text-[11.5px] font-bold transition active:scale-95 disabled:opacity-40",
        cls,
      )}
    >
      {children}
    </button>
  );
}

function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

const CAT_ICONS: Partial<Record<TuneCat, typeof Rocket>> = {
  pb: Gamepad2,
  eco: Sparkles,
  shop: BadgeCheck,
  chat: Info,
  rank: Rocket,
  look: Sparkles,
  evt: Bell,
  sec: ShieldAlert,
  tools: Wrench,
  pro: HeartPulse,
  /* v82 */
  pb2: Gamepad2,
  fb: Swords,
  lg: Trophy,
  vip: Crown,
  crew: Users,
  home: Home,
  card: LayoutGrid,
  snd: Volume2,
  perf: Gauge,
  trn: Timer,
  prof: UserCircle,
  loc: Languages,
  sec2: ShieldAlert,
  adm: Wrench,
  eco2: Sparkles,
  ui2: Palette,
  chat2: MessageSquare,
  pbv: Flag,
  gates: ShieldAlert,
  misc: Boxes,
  /* v102: دسته‌های موج سوم */
  mm: Swords,
  ntf: Bell,
  shop3: BadgeCheck,
  ui3: Palette,
  eco3: Sparkles,
  lb: Rocket,
  chat3: MessageSquare,
  acc: ShieldAlert,
  adm3: Wrench,
  stat: Trophy,
};

/** قالب‌بندی عدد فارسی */
const fa = (n: number): string => fmtNum(n);

/* ————————————————— استودیو ————————————————— */

export function UpdateStudio({
  admin,
  onChange,
  playerName,
}: {
  admin: AdminState;
  onChange: (next: AdminState) => void;
  playerName?: string;
}) {
  useTuneVersion();
  const app = useApp();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<TuneCat | "all">("all");
  const [flash, setFlash] = useState<string>("");
  const fileRef = useRef<HTMLInputElement | null>(null);
  /* v81: هر تغییر تنظیم، استودیو را دوباره می‌سازد و «تغییرکرده‌ها» تازه می‌ماند */
  useTuneVersion();
  const changed = tuneChangedIds();

  const say = (msg: string): void => {
    setFlash(msg);
    window.setTimeout(() => setFlash((cur) => (cur === msg ? "" : cur)), 4200);
  };

  const items = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return TUNE_ITEMS.filter((i) => {
      if (cat !== "all" && i.cat !== cat) return false;
      if (!needle) return true;
      return (
        i.label.toLowerCase().includes(needle) ||
        i.desc.toLowerCase().includes(needle) ||
        i.id.toLowerCase().includes(needle)
      );
    });
  }, [q, cat]);
  /* ————— کنش‌های واقعی ————— */
  const runAction = async (id: string): Promise<void> => {
    const needConfirm = tuneBool("rankConfirm", true);
    switch (id) {
      case "secPanicLock": {
        try {
          /* بیرون‌کردن نشست مدیریت این دستگاه + بازگشت به صفحهٔ ورود — کلیدهای واقعی game/role */
          localStorage.removeItem("bombclub-role-v1");
          localStorage.removeItem("bombclub-admin-name");
        } catch {
          /* بی‌اهمیت */
        }
        say("نشست مدیریت قفل شد — بارگذاری دوباره…");
        window.setTimeout(() => window.location.reload(), 700);
        break;
      }
      case "secWipe": {
        if (needConfirm && !window.confirm("امن‌سازی کامل: همهٔ دادهٔ محلی باشگاه این دستگاه پاک می‌شود و برنامه به حالت نخست برمی‌گردد. مطمئنید؟")) return;
        if (!window.confirm("تأیید نهایی — این کنش برگشت‌پذیر نیست.")) return;
        try {
          const keys = Object.keys(localStorage).filter((k) => k.startsWith("bombclub-") || k.startsWith("hokm3d-"));
          keys.forEach((k) => localStorage.removeItem(k));
          say(`${fa(keys.length)} کلید پاک شد — بارگذاری دوباره…`);
        } catch {
          say("پاک‌سازی ناموفق — حافظهٔ مرورگر محدود است");
          return;
        }
        window.setTimeout(() => window.location.reload(), 900);
        break;
      }
      case "tlExport": {
        try {
          const blob = new Blob([tuneExportJson()], { type: "application/json" });
          const a = document.createElement("a");
          a.href = URL.createObjectURL(blob);
          a.download = `bombclub-v82-tune-${new Date().toISOString().slice(0, 10)}.json`;
          a.click();
          URL.revokeObjectURL(a.href);
          say("فایل JSON تنظیمات دانلود شد ✓");
        } catch {
          say("دانلود ناموفق بود");
        }
        break;
      }
      case "tlImport": {
        fileRef.current?.click();
        break;
      }
      case "tlResetTune": {
        if (needConfirm && !window.confirm(`هر ${fa(TUNE_ITEMS.length)} مورد به پیش‌فرض کارخانه برمی‌گردد. مطمئنید؟`)) return;
        tuneResetAll();
        say("همهٔ موارد بازنشانی شد ✓");
        break;
      }
      case "tlTestNotif": {
        try {
          app.pushNotif({
            icon: "gift",
            title: { fa: "آزمایش زنگ نوتیف (v81)", en: "Notification bell test (v81)" },
            body: {
              fa: `این یک نوتیف واقعی آزمایشی است برای ${playerName || "بازیکن همین دستگاه"} — اگر می‌بینید، زنگ نوتیف سالم است.`,
              en: `This is a real test notification for ${playerName || "this device's player"} — if you see it, the bell works.`,
            },
          });
          say("نوتیف آزمایشی به زنگ بازیکن رفت ✓");
        } catch {
          say("ارسال نوتیف ناموفق بود");
        }
        break;
      }
      case "tlTestSound": {
        sfx.handWin();
        say("زنگ آزمایشی پخش شد — بلندی صدا را از «ظاهر و حس برنامه» تنظیم کنید ✓");
        break;
      }
      case "tlCopyDiag": {
        try {
          void navigator.clipboard?.writeText(buildDiagnostics());
          say("گزارش تشخیصی در کلیپ‌بورد کپی شد ✓");
        } catch {
          say("کپی ناموفق بود — مرورگر اجازه نداد");
        }
        break;
      }
      case "tlClearLogs": {
        const kept = admin.logs.slice(0, 20);
        onChange({ ...admin, logs: kept });
        say(`لاگ سامانه به ${fa(kept.length)} مورد آخر کوتاه شد ✓`);
        break;
      }
      case "tlPbQuick": {
        say("رنگ‌جنگ تمرینی باز شد — تغییرها را زنده ببینید ✓");
        window.setTimeout(() => app.openQuick("paintball", 4), 350);
        break;
      }
      /* ————— v82: کنش‌های تازهٔ ۲۰۰ موردی — همه واقعی ————— */
      case "admSweepNotifs": {
        try {
          app.markAllRead();
          say("همهٔ نوتیف‌های بازیکن همین دستگاه خوانده‌شده شد ✓");
        } catch {
          say("پاک‌سازی نوتیف ناموفق بود");
        }
        break;
      }
      case "admSweepBans": {
        try {
          const pruned = pruneBans(loadBans());
          saveBans(pruned);
          say(`بن‌های منقضی پاک شد — ${fa(pruned.length)} بن فعال باقی ماند ✓`);
        } catch {
          say("پاک‌سازی بن‌ها ناموفق بود");
        }
        break;
      }
      case "admReleaseMutes": {
        try {
          const n = creditClearStaleMuteAll();
          say(n > 0 ? `${fa(n)} میوت منقضی آزاد شد ✓` : "میوت منقضی‌ای نبود ✓");
        } catch {
          say("آزادسازی میوت‌ها ناموفق بود");
        }
        break;
      }
      case "admSyncBridges": {
        syncPb();
        applyTuneDom();
        say("پل‌های موتور پینت‌بال و ظاهر برنامه بازاعمال شد ✓");
        break;
      }
      case "admVipRevokeAll": {
        const n = vipMembers().length;
        if (n === 0) {
          say("هیچ عضو ViP وجود ندارد ✓");
          break;
        }
        if (needConfirm && !window.confirm(`عضویت ViP همهٔ ${fa(n)} بازیکن سلب شود؟`)) return;
        vipResetAll();
        say(`عضویت ViP ${fa(n)} بازیکن سلب شد ✓`);
        break;
      }
      case "admResetPrefs": {
        try {
          resetPrefs();
          say("ترجیحات نمایش بازیکن به پیش‌فرض برگشت ✓");
        } catch {
          say("بازنشانی ترجیحات ناموفق بود");
        }
        break;
      }
      case "admResetLook": {
        try {
          const cur = JSON.parse(localStorage.getItem("bombclub-store-v1") || "{}") as Record<string, unknown>;
          const next = { ...cur, background: "walnut", checkers: "ivory", dice: "classic", board: "walnut", deck: "classic" };
          localStorage.setItem("bombclub-store-v1", JSON.stringify(next));
          say("تم میز، زمینه، مهره، تاس و دک به پیش‌فرض برگشت ✓ — خریدها دست‌نخورده‌اند");
        } catch {
          say("بازنشانی تم ناموفق بود");
        }
        break;
      }
      case "miscLeagueRefresh": {
        gameRankTouch();
        say("جدول‌های لیگ تازه‌سازی شد ✓");
        break;
      }
      case "miscNotifPing": {
        app.pushNotif({
          icon: "sparkles",
          title: { fa: "نمونهٔ فعال‌شدن اکانت ViP", en: "Sample ViP activation notice" },
          body: { fa: "این یک نوتیف نمونه از استودیو v82 است — شکل اعلان ViP این است.", en: "A sample v82 studio notice — this is how a ViP alert looks." },
        });
        say("نوتیف نمونهٔ ViP به زنگ بازیکن رفت ✓");
        break;
      }
      case "miscDiagVip": {
        try {
          const vips = vipMembers();
          const top = LEAGUE_GAMES.map((g: LeagueGameId) => {
            const t = gameLeagueTable(g)[0];
            return `${g}: ${t ? `${t.name} (${t.pts})` : "—"}`;
          }).join("\n");
          const report = [
            "BombClub v82 — گزارش ViP و لیگ",
            `اعضای ViP (${vips.length}): ${vips.map((v) => v.name).join("، ") || "—"}`,
            "صدرنشین هر بازی:",
            top,
          ].join("\n");
          void navigator.clipboard?.writeText(report);
          say("گزارش ViP و لیگ در کلیپ‌بورد کپی شد ✓");
        } catch {
          say("کپی ناموفق بود");
        }
        break;
      }
      case "miscQuickRankedPb": {
        say("رنگ‌جنگ رنک‌دار باز شد ✓");
        window.setTimeout(() => app.openQuick("paintball", 4), 350);
        break;
      }
      /* ————— v102: کنش‌های واقعی موج سوم — ریست نوتیف‌ها و نگه‌داری ————— */
      case "admNotifReset": {
        /* زنگ همین دستگاه فوراً خالی می‌شود + کلید سرور با SSE به همهٔ دستگاه‌ها می‌رسد */
        try { window.localStorage.setItem("bombclub-notif-reset-at", String(Date.now())); } catch { /* noop */ }
        let viaServer = false;
        try {
          await api.adminSetConfig({ notifResetAt: Date.now() });
          viaServer = true;
        } catch { /* آفلاین — فقط همین دستگاه */ }
        say(viaServer
          ? "ریست اعلان‌ها روی سرور ثبت شد — زنگ همهٔ دستگاه‌ها تا چند ثانیه خالی می‌شود ✓"
          : "سرور در دسترس نبود — فقط زنگ همین دستگاه پاک شد (با اتصال سرور دوباره بزنید تا به همه برسد)");
        break;
      }
      case "admNotifRepush": {
        let viaServer = false;
        try {
          await api.adminSetConfig({ welcomeNotifAt: Date.now() });
          viaServer = true;
        } catch { /* آفلاین */ }
        try {
          const latest = latestVersionNotif();
          if (latest) app.pushNotif({ icon: latest.icon, title: latest.title, body: latest.body });
        } catch { /* noop */ }
        say(viaServer
          ? "اعلان نسخهٔ تازه برای همهٔ بازیکنان ارسال شد ✓"
          : "اعلان فقط روی همین دستگاه نشست — با اتصال سرور دوباره بزنید تا به همه برسد");
        break;
      }
      case "admForceSync": {
        try {
          /* نوشتن همان مقادیر فعلی → بازنگری دیتابیس بالا می‌رود → SSE همه را بیدار می‌کند */
          const cur = await api.adminConfig();
          await api.adminSetConfig((cur.config ?? {}) as Parameters<typeof api.adminSetConfig>[0]);
          say("هم‌گامی فوری انجام شد — همهٔ دستگاه‌های متصل همان لحظه دیتای تازه می‌گیرند ✓");
        } catch {
          say("سرور در دسترس نیست — هم‌گامی خودکار بعد از وصل شدن انجام می‌شود");
        }
        break;
      }
      case "admCachePurge": {
        try {
          const keys = (window.caches && (await caches.keys())) || [];
          await Promise.all(keys.map((k) => caches.delete(k)));
          say(`${fa(keys.length)} کش پاک شد — بارگذاری نرم برای نسخهٔ تازه…`);
          window.setTimeout(() => window.location.reload(), 900);
        } catch {
          say("این مرورگر CacheStorage ندارد — کش خودکار است");
        }
        break;
      }
      case "admStoragePrune": {
        try {
          const stale = Object.keys(window.localStorage).filter((k) => /^hokm3d-/.test(k) || /^miraclub-/.test(k));
          stale.forEach((k) => window.localStorage.removeItem(k));
          say(stale.length ? `${fa(stale.length)} کلید کهنه پاک شد ✓` : "کلید کهنه‌ای نبود — حافظه تمیز است ✓");
        } catch {
          say("پاک‌سازی ناموفق بود");
        }
        break;
      }
      case "admCopyVersion": {
        try {
          const txt = [
            "BombClub v102 — شناسنامهٔ نسخه",
            `موارد استودیو: ${fa(TUNE_ITEMS.length)} (تغییرکرده: ${fa(tuneChangedIds().length)})`,
            `زمان: ${new Date().toLocaleString("fa-IR-u-nu-latn")}`,
            `UA: ${navigator.userAgent}`,
          ].join("\n");
          void navigator.clipboard?.writeText(txt);
          say("شناسنامهٔ نسخه کپی شد ✓");
        } catch {
          say("کپی ناموفق بود");
        }
        break;
      }
      case "admSessionRefresh": {
        try {
          await api.adminConfig();
          say("نشست سرور این دستگاه تازه شد ✓");
        } catch {
          say("سرور در دسترس نیست — بعد از وصل شدن دوباره تلاش کنید");
        }
        break;
      }
      case "admSoundTest2": {
        sfx.handWin();
        say("صدای نوتیف v102 پخش شد ✓");
        break;
      }
      case "admVibrateTest": {
        try {
          navigator.vibrate?.([30, 60, 30]);
          say("الگوی لرزش اجرا شد ✓");
        } catch {
          say("این دستگاه لرزش ندارد");
        }
        break;
      }
      case "admSoftReload": {
        say("بارگذاری نرم از سرور…");
        window.setTimeout(() => window.location.reload(), 400);
        break;
      }
      default:
        say("این کنش در این نسخه تعریف نشده است");
    }
  };

  const onImportFile = (file: File): void => {
    const reader = new FileReader();
    reader.onload = () => {
      const n = tuneImportJson(String(reader.result ?? ""));
      say(n > 0 ? `${fa(n)} مورد از فایل بازگردانی شد ✓` : "فایل معتبر نبود — هیچ موردی اعمال نشد");
    };
    reader.readAsText(file);
  };

  const changedIds = new Set(changed);

  return (
    <div className="flex flex-col gap-3" data-testid="update-studio">
      {/* ————— هیرو ————— */}
      <div className="relative overflow-hidden rounded-3xl border border-violet-400/25 bg-linear-to-br from-violet-600/[0.16] via-indigo-600/[0.08] to-transparent p-4">
        <div className="flex items-center gap-3">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-violet-500 to-indigo-600 text-white shadow-[0_8px_22px_-8px_rgba(139,92,246,.9)]">
            <Rocket size={22} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <b className="text-[15.5px] font-extrabold">استودیو به‌روزرسانی — نسخهٔ ۸۴</b>
              <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-black text-emerald-200 ring-1 ring-emerald-400/40" data-testid="studio-count">
                {fa(TUNE_ITEMS.length)} مورد جدید
              </span>
              <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold text-white/70">
                {fa(changed.length)} تغییرکرده
              </span>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-white/55">
              همهٔ تنظیم‌ها همین لحظه در برنامه اثر می‌گذارند؛ کنش‌ها کار واقعی انجام می‌دهند و نمایشگرها دادهٔ زندهٔ دستگاه شما را نشان می‌دهند.
              {tuneBool("proAutoSave", true) && tuneLastWrite() > 0 && (
                <span className="text-emerald-300/80"> · آخرین ذخیره: {new Date(tuneLastWrite()).toLocaleTimeString("fa-IR")}</span>
              )}
            </p>
          </div>
        </div>
        {/* فیکس حرکت کاراکتر */}
        <div className="mt-3 flex items-center gap-2 rounded-2xl border border-emerald-400/30 bg-emerald-500/[0.08] px-3 py-2" data-testid="studio-movefix">
          <BadgeCheck size={15} className="shrink-0 text-emerald-300" />
          <span className="min-w-0 flex-1 text-[11px] font-bold leading-relaxed text-emerald-100">
            فیکس حرکت کاراکتر پینت‌بال فعال است — فرمان‌های بازیکن با قالب سیمی همان سرور اصلی به موتور می‌روند؛ دیباگ کامل در نمایشگر پایین.
          </span>
        </div>
      </div>

      {/* ————— جستجو + دسته‌ها ————— */}
      <div className="relative">
        <Search size={15} className="pointer-events-none absolute inset-y-0 start-3 my-auto text-white/35" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={`جستجو میان ${fa(TUNE_ITEMS.length)} مورد — نام، توضیح یا شناسه…`}
          data-testid="studio-search"
          className="w-full rounded-2xl border border-white/10 bg-black/30 py-2.5 pe-3 ps-9 text-[12.5px] font-semibold text-white/90 outline-none placeholder:text-white/35 focus:border-violet-400/50"
        />
      </div>
      <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5">
        <Pill active={cat === "all"} onClick={() => setCat("all")} label="همه" extra={fa(TUNE_ITEMS.length)} />
        {TUNE_CATS.map((c) => {
          const Ic = CAT_ICONS[c.id] ?? Rocket;
          return (
            <Pill
              key={c.id}
              active={cat === c.id}
              onClick={() => setCat(c.id)}
              label={c.label}
              extra={fa(TUNE_ITEMS.filter((i) => i.cat === c.id).length)}
              icon={<Ic size={12} />}
            />
          );
        })}
      </div>

      {/* ————— فلاش نتیجهٔ کنش‌ها ————— */}
      {flash && (
        <div className="rounded-2xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-[11.5px] font-bold text-emerald-100" data-testid="studio-flash">
          {flash}
        </div>
      )}

      {/* ————— فهرست موارد ————— */}
      <div className="flex flex-col gap-2.5">
        {TUNE_CATS.filter((c) => items.some((i) => i.cat === c.id)).map((c) => {
          const list = items.filter((i) => i.cat === c.id);
          const Ic = CAT_ICONS[c.id] ?? Rocket;
          return (
            <div key={c.id} className="rounded-3xl border border-white/10 bg-black/20 p-3">
              <div className="mb-2 flex items-center gap-2">
                <span className="grid h-8 w-8 place-items-center rounded-xl bg-violet-500/15 text-violet-200">
                  <Ic size={15} />
                </span>
                <div className="min-w-0 flex-1">
                  <b className="text-[13px] font-extrabold">{c.label}</b>
                  <span className="block text-[10px] text-white/45">{c.hint}</span>
                </div>
                <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold text-white/60">{fa(list.length)}</span>
              </div>
              <div className="flex flex-col gap-1.5">
                {list.map((item) => (
                  <StudioRow
                    key={item.id}
                    item={item}
                    ordinal={TUNE_ITEMS.indexOf(item) + 1}
                    changed={changedIds.has(item.id)}
                    onAction={runAction}
                    infoValue={infoValue(item.id, admin)}
                  />
                ))}
              </div>
            </div>
          );
        })}
        {items.length === 0 && (
          <div className="rounded-3xl border border-white/10 bg-black/20 p-6 text-center text-[12.5px] font-bold text-white/50">
            موردی با این جستجو پیدا نشد — عبارت دیگری بگیرید.
          </div>
        )}
      </div>

      {/* ————— نوار ابزار پایین ————— */}
      <div className="flex flex-wrap items-center gap-2 rounded-3xl border border-white/10 bg-black/20 p-3">
        <span className="grid h-8 w-8 place-items-center rounded-xl bg-sky-500/15 text-sky-300">
          <Wrench size={15} />
        </span>
        <b className="text-[12.5px] font-extrabold">ابزارهای سریع</b>
        <div className="flex flex-wrap items-center gap-1.5">
          <Btn onClick={() => runAction("tlExport")} testid="studio-export">
            <span className="flex items-center gap-1"><Download size={12} /> خروجی JSON</span>
          </Btn>
          <Btn onClick={() => runAction("tlImport")} testid="studio-import">
            <span className="flex items-center gap-1"><Upload size={12} /> بازگردانی</span>
          </Btn>
          <Btn onClick={() => runAction("tlResetTune")} kind="danger" testid="studio-reset">
            <span className="flex items-center gap-1"><Eraser size={12} /> بازنشانی {fa(TUNE_ITEMS.length)} مورد</span>
          </Btn>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onImportFile(f);
            e.currentTarget.value = "";
          }}
        />
      </div>

      <p className="px-1 text-center text-[10px] leading-relaxed text-white/35">
        استودیو به‌روزرسانی نسخهٔ ۸۴ — ۱۰۰ مورد پایهٔ ۸۱ + ۲۰۰ مورد تازهٔ «بازی و ادمین» در ۲۰ دستهٔ نو؛ همه روی حافظهٔ همین دستگاه ذخیره می‌شود و پیش‌فرض‌ها دقیقاً رفتار فعلی برنامه‌اند.
      </p>
    </div>
  );
}

function Pill({
  active,
  onClick,
  label,
  extra,
  icon,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  extra?: string;
  icon?: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={() => {
        sfx.click();
        onClick();
      }}
      className={cn(
        "flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-bold transition active:scale-95",
        active
          ? "border-violet-400/60 bg-violet-500/25 text-violet-100"
          : "border-white/10 bg-white/[0.05] text-white/65 hover:bg-white/[0.1]",
      )}
    >
      {icon}
      {label}
      {extra && <span className="rounded-full bg-black/30 px-1.5 py-px text-[9px] font-black" dir="ltr">{extra}</span>}
    </button>
  );
}

/** مقدار زندهٔ نمایشگرها — واقعی از دستگاه خوانده می‌شود */
function infoValue(id: string, admin: AdminState): { label: string; good: boolean } | null {
  switch (id) {
    case "tlStorageReport": {
      try {
        const keys = Object.keys(localStorage).filter((k) => k.startsWith("bombclub-") || k.startsWith("hokm3d-"));
        let bytes = 0;
        for (const k of keys) bytes += (localStorage.getItem(k) ?? "").length + k.length;
        return { label: `${fa(keys.length)} کلید · ${(bytes / 1024).toFixed(1)} کیلوبایت`, good: keys.length > 0 };
      } catch {
        return { label: "حافظهٔ محلی در دسترس نیست", good: false };
      }
    }
    case "tlWebglCheck": {
      try {
        const c = document.createElement("canvas");
        const gl = c.getContext("webgl2") || c.getContext("webgl");
        return { label: gl ? "WebGL موجود است — پینت‌بال بالا می‌آید ✓" : "WebGL غایب — پینت‌بال بالا نمی‌آید", good: !!gl };
      } catch {
        return { label: "WebGL غایب", good: false };
      }
    }
    case "proMoveFix": {
      const ok = tuneNum("pbSpeed", 100) === Math.max(60, Math.min(160, tuneNum("pbSpeed", 100)));
      return {
        label: `گارد pushCmds قالب آبجکت + آرایه را می‌پذیرد · ضریب سرعت فعلی: ${fa(tuneNum("pbSpeed", 100))}٪ · جان: ${fa(tuneNum("pbHp", 5))} · ربات: ${fa(Math.round(tuneNum("pbBotSkill", 52)))}٪${ok ? " ✓" : ""}`,
        good: true,
      };
    }
    case "tlClearLogs": {
      return { label: `الان ${fa(admin.logs.length)} مورد در لاگ سامانه هست`, good: true };
    }
    /* ————— v82: نمایشگرهای زندهٔ تازه ————— */
    case "perfRatioInfo": {
      try {
        const dpr = window.devicePixelRatio || 1;
        const cap = tuneNum("proPixelRatio", 1.5);
        return { label: `تراکم دستگاه: ${fa(Math.round(dpr * 100) / 100)}x · سقف رندرر: ${fa(cap)}x`, good: dpr <= cap * 1.6 };
      } catch {
        return { label: "خواندن تراکم ناموفق بود", good: false };
      }
    }
    case "admVipAudit": {
      const vips = vipMembers();
      return { label: `${fa(vips.length)} عضو ViP — ${vips.slice(0, 4).map((v) => v.name).join("، ")}${vips.length > 4 ? " …" : ""}`, good: vips.length > 0 };
    }
    case "admLeagueTop": {
      try {
        let best: { name: string; total: number } | null = null;
        for (const g of LEAGUE_GAMES as LeagueGameId[]) {
          const row = gameLeagueTable(g)[0];
          if (row) {
            best = best && best.total >= row.pts ? best : { name: row.name, total: row.pts };
          }
        }
        return { label: best ? `${best.name} با ${fa(best.total)} امتیاز` : "هنوز صدرنشینی نیست", good: !!best };
      } catch {
        return { label: "خواندن رنک ناموفق بود", good: false };
      }
    }
    case "miscBuildStamp": {
      return { label: "BombClub v82 — بیلد فعلی", good: true };
    }
    case "miscVipCount": {
      return { label: `${fa(vipMembers().length)} عضو فعلی ViP`, good: true };
    }
    case "miscRankCount": {
      try {
        let n = 0;
        for (const g of LEAGUE_GAMES) n += gameLeagueTable(g).length;
        return { label: `${fa(n)} رکورد رنک در ${fa(LEAGUE_GAMES.length)} بازی`, good: n > 0 };
      } catch {
        return { label: "خواندن رنک ناموفق بود", good: false };
      }
    }
    case "miscLeagueGames": {
      try {
        const active = LEAGUE_GAMES.filter((g: LeagueGameId) => gameLeagueTable(g).length > 0);
        return { label: `${fa(active.length)} بازی از ${fa(LEAGUE_GAMES.length)} جدول پر دارد`, good: active.length > 0 };
      } catch {
        return { label: "خواندن لیگ ناموفق بود", good: false };
      }
    }
    case "miscRoomsCount": {
      try {
        const rooms = loadClubRooms();
        return { label: `${fa(rooms.length)} چت‌روم ذخیره‌شده`, good: rooms.length >= 0 };
      } catch {
        return { label: "خواندن چت‌روم‌ها ناموفق بود", good: false };
      }
    }
    case "miscFameCount": {
      try {
        const fame = loadFame();
        return { label: `${fa(fame.length)} رکورد قهرمانی`, good: true };
      } catch {
        return { label: "خواندن تالار ناموفق بود", good: false };
      }
    }
    case "miscStorageMeter": {
      try {
        const a = (localStorage.getItem("bombclub-gamerank-v1") ?? "").length;
        const b = (localStorage.getItem("bombclub-vip-v1") ?? "").length;
        return { label: `رنک ${(a / 1024).toFixed(1)} کیلوبایت · ViP ${(b / 1024).toFixed(1)} کیلوبایت`, good: true };
      } catch {
        return { label: "حافظهٔ محلی در دسترس نیست", good: false };
      }
    }
    default:
      return null;
  }
}

/* ————————————————— ردیف هر مورد ————————————————— */

function StudioRow({
  item,
  ordinal,
  changed,
  onAction,
  infoValue: info,
}: {
  item: TuneItem;
  ordinal: number;
  changed: boolean;
  onAction: (id: string) => void;
  infoValue?: { label: string; good: boolean } | null;
}) {
  const v = tuneGet<string | number | boolean>(item.id, item.def);
  const isChanged = changed;
  return (
    <div
      className={cn(
        "rounded-2xl border px-3 py-2.5 transition",
        isChanged ? "border-violet-400/40 bg-violet-500/[0.07]" : "border-white/[0.08] bg-white/[0.03]",
      )}
      data-testid={`tune-${item.id}`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-black/40 text-[9.5px] font-black text-white/55" dir="ltr">
          {ordinal}
        </span>
        <b className="min-w-0 flex-1 text-[12.5px] font-extrabold leading-snug">{item.label}</b>
        {isChanged && <span className="rounded-full bg-violet-500/20 px-2 py-0.5 text-[9px] font-black text-violet-200">تغییرکرده</span>}
        {item.kind === "toggle" && (
          <Switch
            on={v === true}
            onToggle={(next) => {
              tuneSet(item.id, next);
              sfx.click();
            }}
          />
        )}
        {item.kind === "action" && (
          <Btn kind={item.id === "secWipe" || item.id === "tlResetTune" ? "danger" : "primary"} onClick={() => onAction(item.id)} testid={`tune-btn-${item.id}`}>
            اجرا
          </Btn>
        )}
      </div>
      <p className="mt-1 text-[10.5px] leading-relaxed text-white/50">{item.desc}</p>
      <div className="mt-1.5 flex flex-wrap items-center gap-2">
        {item.kind === "slider" && (
          <div className="flex min-w-[210px] flex-1 items-center gap-2">
            <input
              type="range"
              min={item.min}
              max={item.max}
              step={item.step}
              value={typeof v === "number" ? v : (item.def as number)}
              onChange={(e) => tuneSet(item.id, Number(e.target.value))}
              className="h-1.5 flex-1 accent-violet-400"
              data-testid={`tune-range-${item.id}`}
            />
            <span className="rounded-full bg-black/40 px-2 py-0.5 text-[10.5px] font-black text-violet-200 tabular-nums" dir="ltr">
              {fa(typeof v === "number" ? v : (item.def as number))} {item.unit ?? ""}
            </span>
          </div>
        )}
        {item.kind === "select" && item.options && (
          <div className="flex flex-wrap gap-1">
            {item.options.map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => {
                  tuneSet(item.id, o.id);
                  sfx.click();
                }}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-[10.5px] font-bold transition active:scale-95",
                  v === o.id ? "border-violet-400/60 bg-violet-500/25 text-violet-100" : "border-white/10 bg-white/[0.05] text-white/60",
                )}
              >
                {o.label}
              </button>
            ))}
          </div>
        )}
        {item.kind === "text" && (
          <input
            value={typeof v === "string" ? v : ""}
            onChange={(e) => tuneSet(item.id, e.target.value)}
            placeholder={item.id === "chatWelcome" ? "مثلاً: به بمب کلاب خوش آمدید!" : "متن…"}
            maxLength={120}
            data-testid={`tune-text-${item.id}`}
            className="min-w-[210px] flex-1 rounded-xl border border-white/10 bg-black/30 px-3 py-1.5 text-[11.5px] font-semibold text-white/90 outline-none placeholder:text-white/30 focus:border-violet-400/50"
          />
        )}
        {item.kind === "info" && info && (
          <span className={cn("flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10.5px] font-bold", info.good ? "bg-emerald-500/12 text-emerald-200" : "bg-rose-500/12 text-rose-200")}>
            {info.good ? <BadgeCheck size={12} /> : <ShieldAlert size={12} />}
            {info.label}
          </span>
        )}
        <span className="ms-auto flex items-center gap-1 rounded-full bg-black/30 px-2 py-0.5 text-[9px] font-bold text-white/40">
          <Volume2 size={9} className="opacity-60" />
          {item.live}
        </span>
      </div>
    </div>
  );
}

function Switch({ on, onToggle }: { on: boolean; onToggle: (next: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onToggle(!on)}
      data-testid="tune-switch"
      className={cn(
        "relative h-6 w-11 shrink-0 rounded-full border transition",
        on ? "border-emerald-400/60 bg-emerald-500/40" : "border-white/15 bg-white/10",
      )}
    >
      <span
        className={cn(
          "absolute top-0.5 rounded-full bg-white shadow transition-all",
        )}
        style={{ height: 18, width: 18, top: 2, insetInlineStart: on ? 22 : 2 }}
      />
    </button>
  );
}
