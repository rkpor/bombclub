import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Bell, House, Menu, MessageCircleMore, ShoppingBag, User, Users, Zap } from 'lucide-react';
import { useApp, type Screen } from '@/lib/store';
import { useLang } from '@/lib/i18n';
import { fmtMG, fmtNum } from '@/game/format';
import { msToNextUnit } from '@/game/health'; /* v66: تولتیپ انگلیسی باتری */
import { levelOf } from '@/game/club'; /* v70: نشان لول در نوار بالا */
import { badgeTierOf } from '@/game/levelBadge'; /* v71: رنگ رتبهٔ نشان روی مدال لول */
import { RankShield, shieldOfBadgeTier, SHIELD_VARIANTS, VIP_SHIELD_STARS } from '@/components/RankShield'; /* v83: نشان سپری کلاب در نوار بالا · v84: پالت ViP */
import { useVip } from '@/game/vip'; /* v84: نشان ViP فقط برای عضو واقعی ViP */
import { resolveAvatarFrame } from '@/game/frames'; /* v74: قاب آواتار · v77: فقط اهدای مدیریت */
import { FramedAvatar, frameGeom, frameSizeForBudget, IconBtn, VerifiedTick } from './kit';
import { useSupportThreadOf } from '@/game/support';
import { cn } from '@/utils/cn';

/** Shell context: is the app rendered inside a phone frame + a portal target for modals */
export const ShellCtx = createContext<{ framed: boolean; portal: HTMLElement | null }>({ framed: false, portal: null });
export const useShell = () => useContext(ShellCtx);

export function ScreenScroll({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('no-scrollbar h-full overflow-y-auto overscroll-contain px-4 pb-36', className)}>{children}</div>;
}

/* ---------------- Top bar (exactly like the reference) ----------------
   v36: «فروشگاه» و «مسیر گنجینه» از این نوار حذف شدند — ورودشان در صفحهٔ خانه
   (کارت‌ها + فوتر)، منوی کناری، کیف پول و تراشهٔ سلامت هست و اینجا اضافه بودند؛
   جای خالی‌شان به دکمهٔ بمبات رسید که تا حالا از کادر بیرون زده بود.
   v66: قاب گرادیان چندرنگ + شیشهٔ عمیق‌تر + هاور نرم — و تراشهٔ باتری تولتیپِ
   شمارندهٔ انگلیسی گرفت (درخواست کاربر: «hover عدد شمارنده باتری اینگلیسی باشه قشنگ باشه»). */
export function TopBar() {
  const { open, navigate, online, notifications, avatar, isAdmin, name, setProfileTab, club, adminRole, admin } = useApp();
  /* v91: قاب آواتار نوار بالا — فقط قاب اهدایی/خریدنیِ فعال؛ قاب‌های خودکار کادر حذف شدند.
     v87 فیکس «بهم ریختگی» (اسکرین‌شات کاربر): هنر کامل قاب با reserve داخل توپک نوار بالا
     مهار می‌شود — دیگر از توپک بیرون نمی‌زند، چیپ مهمان/توست و محتوا را نمی‌پوشاند.
     بودجهٔ هنر ۵۶px؛ اندازهٔ آواتار از هندسهٔ خود قاب درمی‌آید تا سوراخ حلقه دقیق بماند. */
  const topFrame = resolveAvatarFrame(adminRole, name);
  const topFrameSize = topFrame ? frameSizeForBudget(topFrame, 56) : 40;
  const topTickGeom = topFrame ? frameGeom(topFrame, topFrameSize) : null;
  const { num, digits, t } = useLang();
  const unread = notifications.filter((n) => !n.read).length;
  /* v51: نشان ناخواندهٔ پاسخ کادر روی دکمهٔ بمبات نوار بالا */
  const supUnread = useSupportThreadOf(name || '').unread;
  /* v70: نشان لول در نوار بالا — لمس آن مستقیم به «پیشرفت من» می‌رود */
  const myLevel = levelOf(club?.xp ?? 0);
  /* v71: رنگ رتبهٔ نشان برای مدال لول */
  const myTier = badgeTierOf(myLevel.level);
  const myShield = shieldOfBadgeTier(myTier); /* v83: نشان سپری نوار بالا */
  /* v84: فقط عضو واقعی ViP نشان VIP می‌گیرد — مدال نوار بالا به سپر طلایی VIP تبدیل می‌شود؛
     رنک‌ها و نشان لول بقیهٔ بازیکنان هرگز واژهٔ VIP ندارند (فیکس «رنک برنز نوشته vip») */
  const vipRec = useVip(name || '');
  const vipOn = !!vipRec && admin?.settings?.vipProfileShow !== false;
  const mFace = vipOn ? SHIELD_VARIANTS.gold.face : myTier.face;
  const mRim = vipOn ? SHIELD_VARIANTS.gold.rim : myTier.rim;
  const mGlow = vipOn ? SHIELD_VARIANTS.gold.glow : myTier.glow;
  return (
    <div className="sticky top-0 z-30 -mx-4 bg-linear-to-b from-[#0e0c22] via-[#0e0c22]/80 to-transparent px-4 pb-3 pt-2">
      <div className="topbar-ring">
        <div className="topbar-inner topbar flex items-center justify-between p-1.5">
          <IconBtn onClick={() => open('drawer')} label="Menu">
            <Menu size={19} />
          </IconBtn>
          <BalanceChip />
          <HealthChip />
          <button onClick={() => navigate('live')} className="chip-dark hidden h-10 items-center gap-2 rounded-full px-3.5 transition hover:bg-white/[.08] active:scale-95 sm:flex">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-500 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-rose-500" />
            </span>
            <Users size={15} className="text-white/70" />
            <span className="min-w-[38px] text-[13px] font-semibold tabular-nums text-white/90">{num(online)}</span>
          </button>
          <IconBtn onClick={() => open('support')} label="Support" badge={supUnread > 0 ? digits(supUnread) : undefined}>
            <MessageCircleMore size={18} />
          </IconBtn>
          <IconBtn onClick={() => open('notifications')} label="Notifications" badge={unread ? digits(unread) : undefined}>
            <Bell size={18} />
            {unread > 0 && <span className="bell-ping" aria-hidden />}
          </IconBtn>
          {/* v71: مدال لول حرفه‌ای — حلقهٔ چندلایه با رنگ رتبهٔ نشان، کمانِ پیشرفت درخشان،
              شیشهٔ داخلی عمیق، عدد گرادیان طلایی و جاروب نور چرخان — لمس = «پیشرفت من» */}
          <button
            onClick={() => { setProfileTab('progress'); navigate('profile'); }}
            aria-label={t('نشان لول شما', 'Your level badge')}
            title={t(`سطح ${fmtNum(myLevel.level)} · ${myLevel.rank} — ${Math.round(myLevel.progress * 100)}٪ تا سطح بعد${vipOn ? ' · عضو ViP کلاب' : ''}`, `Level ${fmtNum(myLevel.level)} · ${myLevel.rank} — ${Math.round(myLevel.progress * 100)}% to next${vipOn ? ' · Club ViP member' : ''}`)}
            data-testid="topbar-level"
            className="lvl-topbar"
            style={{
              ['--lv-c1' as string]: mFace[0],
              ['--lv-c2' as string]: mFace[1],
              ['--lv-rim1' as string]: mRim[0],
              ['--lv-glow' as string]: mGlow,
            }}
          >
            <span className="lvl-medal-ring" aria-hidden />
            <svg viewBox="0 0 40 40" aria-hidden>
              <defs>
                <linearGradient id="lvlArcGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor={mRim[0]} />
                  <stop offset="55%" stopColor={mFace[0]} />
                  <stop offset="100%" stopColor={mRim[1]} />
                </linearGradient>
              </defs>
              <circle cx="20" cy="20" r="16.5" fill="none" stroke="rgba(255,255,255,.13)" strokeWidth="2.5" />
              <circle
                cx="20" cy="20" r="16.5" fill="none"
                stroke="url(#lvlArcGrad)" strokeWidth="3.4" strokeLinecap="round"
                strokeDasharray={`${Math.max(7, Math.min(104, Math.round(myLevel.progress * 104)))} 104`}
                transform="rotate(-90 20 20)"
              />
            </svg>
            {/* v83: نشان سپری کلاب جای مدال واقعی — v84: عضو ViP → سپر طلایی با واژهٔ VIP؛ بقیه نشان رنک بدون VIP */}
            <span className="lvl-medal-core">
              <RankShield
                variant={vipOn ? SHIELD_VARIANTS.gold : myShield.variant}
                stars={vipOn ? VIP_SHIELD_STARS.gold : myShield.stars}
                vipWord={vipOn}
                size={26}
                glow={false}
              />
            </span>
            <span className="lvl-topbar-n" dir="ltr">{fmtNum(myLevel.level)}</span>
            <span className="lvl-medal-sheen" aria-hidden />
            <span className="lvl-medal-spark" aria-hidden />
          </button>
          <button onClick={() => navigate('profile')} aria-label="Profile" className="relative shrink-0 rounded-full transition active:scale-90">
            {/* v87: reserve — جعبهٔ بیرونی = کل هنر قاب؛ بدون قاب همان آواتار ۴۰px */}
            <FramedAvatar src={avatar.img} hue={avatar.hue} size={topFrameSize} frame={topFrame} ring reserve />
            {isAdmin && topTickGeom ? (
              /* تیک بنفش به لبهٔ پایین-انتهایی خودِ آواتار می‌چسبد، نه گوشهٔ جعبهٔ هنر */
              <span
                className="absolute z-[3]"
                style={{
                  bottom: Math.max(2, Math.round(topTickGeom.h - topTickGeom.ay - topFrameSize - 8)),
                  insetInlineEnd: Math.max(2, Math.round(topTickGeom.ax - 8)),
                }}
              >
                <VerifiedTick size={16} />
              </span>
            ) : (
              isAdmin && (
                <span className="absolute -bottom-0.5 -end-0.5">
                  <VerifiedTick size={16} />
                </span>
              )
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Bottom navigation ----------------
   v29: «کیف پول» از نوار پایین به پروفایل منتقل شد و جای آن «باشگاه آنلاین» نشسته است.
   v66: داک شناور با لبهٔ گرادیان بنفش، قرص فعال با نقطهٔ نئون و گوی سه‌بعدی حلقه‌دار
   برای بازی سریع — جمع‌وجورتر و جذاب‌تر، همان چهار مقصد و همان وسط.
   v67 فیکس بهم‌ریختگی نوار پایین (گزارش کاربر): گوی بازی سریع کوچک‌تر و کوتاه‌تر شد تا
   با قرص فعال و برچسب‌ها تداخل نکند؛ فاصلهٔ ستون‌ها، هاور هر دکمه و جای نقطهٔ فعال مرتب شد.
   v68 فیکس ریشه‌ای «دوتا رو هم هستن» (گزارش کاربر): حلقهٔ چرخان بنفش که ۸۰px می‌شد و روی
   دکمه‌های «بازی‌ها» و «باشگاه آنلاین» می‌افتاد حذف و حلقهٔ نواری به داخل خود گوی منتقل شد
   (۶۴px، کاملاً داخل خانهٔ ۷۴px وسط) — به‌علاوه فاصلهٔ امن بین ستون‌ها، هاور لِیِفت هر دکمه،
   قرص فعال با جاروب نور و نقطهٔ نئون نبض‌دار.
   v98 (گزارش کاربر): ۱) گوی وسط حالا برچسب صریح «بازی سریع آنلاین» دارد و صفحهٔ بازی‌ها
   با عنوان «بازی‌های آفلاین» شناخته می‌شود تا بازیکنان دقیقاً بدانند کدام‌کدام آنلاین است.
   ۲) جای دکمهٔ «بازی‌ها» در نوار پایین، دکمهٔ «فروشگاه» نشسته است (بازی‌های آفلاین از
   خانه، کشو و بازی سریع در دسترس است)؛ وقتی مدیریت فروشگاه را بسته باشد، دکمه با نشان
   «بسته» کم‌رنگ می‌شود. */
export function BottomNav() {
  const { screen, navigate, open, sectionEnabled } = useApp();
  const { t } = useLang();
  const { framed } = useShell();
  const storeOff = !sectionEnabled('store');
  const items: { key: Screen; icon: typeof House; label: string }[] = [
    { key: 'home', icon: House, label: t('خانه', 'Home') },
    { key: 'live', icon: Users, label: t('باشگاه آنلاین', 'Online club') },
    { key: 'profile', icon: User, label: t('پروفایل', 'Profile') },
  ];
  const renderItem = (it: (typeof items)[number]) => {
    const active = screen === it.key;
    return (
      <button key={it.key} onClick={() => navigate(it.key)} className="nav-item group relative flex h-full min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-[19px] transition-colors hover:bg-white/[.045] active:scale-95">
        {active && (
          <motion.span
            layoutId="nav-active"
            className="nav-active-pill absolute inset-x-1.5 inset-y-1.5 overflow-hidden rounded-[19px]"
            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
          >
            <span className="nav-pill-sweep" aria-hidden />
          </motion.span>
        )}
        <it.icon size={20} strokeWidth={active ? 2.3 : 2} className={cn('relative transition group-hover:scale-108', active ? 'text-white drop-shadow-[0_0_8px_rgba(167,139,250,.55)]' : 'text-white/45 group-hover:text-white/80')} />
        <span className={cn('relative max-w-full truncate px-1 text-[10.5px] font-medium tabular-nums transition', active ? 'text-white' : 'text-white/45 group-hover:text-white/80')}>
          {it.label}
        </span>
        {active && <span className="nav-dot absolute bottom-[6px]" />}
      </button>
    );
  };
  /* v98: دکمهٔ فروشگاه در نوار پایین — همان جای قبلی «بازی‌ها» */
  const shopItem = (
    <button
      onClick={() => open('store')}
      data-testid="nav-store"
      aria-label={t('فروشگاه — خرید با بمب گلد', 'Shop — buy with BombGold')}
      className={cn('nav-item group relative flex h-full min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-[19px] transition-colors hover:bg-white/[.045] active:scale-95', storeOff && 'opacity-50')}
    >
      <span className="relative">
        <ShoppingBag size={20} strokeWidth={2} className="transition group-hover:scale-108 group-hover:text-white/80 text-white/45" />
        {storeOff && (
          <span className="absolute -top-1.5 -end-2.5 rounded-full bg-rose-500/90 px-1 text-[8px] font-black text-white shadow" aria-hidden>
            {t('بسته', 'Closed')}
          </span>
        )}
      </span>
      <span className="relative max-w-full truncate px-1 text-[10.5px] font-medium tabular-nums transition text-white/45 group-hover:text-white/80">
        {t('فروشگاه', 'Shop')}
      </span>
    </button>
  );
  return (
    <motion.div
      initial={{ y: 90, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 90, opacity: 0 }}
      transition={{ type: 'spring', damping: 26, stiffness: 260 }}
      className="pointer-events-none absolute inset-x-0 bottom-0 z-40 bg-linear-to-t from-[#07060f] via-[#07060f]/80 to-transparent px-3 pt-10"
      style={{ paddingBottom: framed ? 22 : 'max(12px, env(safe-area-inset-bottom))' }}
    >
      <div className="nav-dock pointer-events-auto relative">
        <nav className="relative flex h-[72px] items-stretch gap-1 px-1.5">
          {items.slice(0, 1).map(renderItem)}
          {shopItem}
          {/* v68: خانهٔ وسط ۷۴px — حلقهٔ چرخان داخل خود گوی است و دیگر روی همسایه‌ها نمی‌افتد */}
          <div className="relative flex w-[74px] shrink-0 justify-center">
            <span className="animate-glow absolute -top-3.5 h-[50px] w-[50px] rounded-full bg-emerald-500/25 blur-lg" aria-hidden />
            <button
              onClick={() => navigate('quick')}
              aria-label="بازی سریع آنلاین — انتخاب بازی و اتصال آنی به حریف واقعی"
              title={t('بازی سریع آنلاین — حریف واقعی، همین حالا', 'Quick play online — real opponents, right now')}
              data-testid="quick-orb"
              className="btn-primary qp-orb absolute -top-[16px] grid h-[54px] w-[54px] place-items-center rounded-full ring-4 ring-[#0c0a1c] transition active:scale-90"
            >
              <span className="qp-orb-ring" aria-hidden />
              <Zap size={23} fill="currentColor" className="relative text-white drop-shadow-[0_2px_6px_rgba(0,0,0,.35)]" />
            </button>
            {/* v98: برچسب صریح «آنلاین» — بازیکن بداند این مسیر آنلاین است */}
            <span className="absolute bottom-1 whitespace-nowrap text-[9.5px] font-semibold text-white/65">{t('بازی سریع آنلاین', 'Quick online')}</span>
          </div>
          {items.slice(1).map(renderItem)}
        </nav>
      </div>
    </motion.div>
  );
}

/* ---------------- iOS-like status bar (framed mode) ---------------- */
export function StatusBar() {
  return (
    <div dir="ltr" className="pointer-events-none absolute inset-x-0 top-0 z-[98] flex h-12 items-center justify-between px-8 pt-1 text-white">
      <span className="text-[15px] font-semibold" style={{ fontFamily: 'Inter, sans-serif' }}>
        9:41
      </span>
      <div className="flex items-center gap-1.5">
        <svg width="18" height="12" viewBox="0 0 18 12" fill="white">
          <rect x="0" y="8" width="3" height="4" rx="1" />
          <rect x="5" y="5.5" width="3" height="6.5" rx="1" />
          <rect x="10" y="3" width="3" height="9" rx="1" />
          <rect x="15" y="0" width="3" height="12" rx="1" />
        </svg>
        <svg width="16" height="12" viewBox="0 0 16 12" fill="white">
          <path d="M8 2.4c2.3 0 4.4.9 6 2.4l1.2-1.3A10.3 10.3 0 0 0 8 .6 10.3 10.3 0 0 0 .8 3.5L2 4.8a8.5 8.5 0 0 1 6-2.4Zm0 3.6c1.3 0 2.5.5 3.4 1.3l1.2-1.3A6.6 6.6 0 0 0 8 4.2c-1.8 0-3.4.7-4.6 1.8l1.2 1.3c.9-.8 2.1-1.3 3.4-1.3Zm0 3.5c-.6 0-1.1.2-1.5.6L8 11.8l1.5-1.7c-.4-.4-.9-.6-1.5-.6Z" />
        </svg>
        <svg width="27" height="13" viewBox="0 0 27 13">
          <rect x="0.5" y="0.5" width="23" height="12" rx="3.5" stroke="white" strokeOpacity=".4" fill="none" />
          <rect x="2" y="2" width="20" height="9" rx="2" fill="white" />
          <path d="M25 4.5v4c.8-.3 1.3-1.1 1.3-2s-.5-1.7-1.3-2Z" fill="white" fillOpacity=".5" />
        </svg>
      </div>
    </div>
  );
}

/* ---------------- Header with back button ---------------- */
export function BackHeader({ title, subtitle, onBack, right }: { title: string; subtitle?: string; onBack: () => void; right?: ReactNode }) {
  return (
    <div className="sticky top-0 z-30 -mx-4 flex items-center gap-3 bg-linear-to-b from-[#0e0c22] via-[#0e0c22]/85 to-transparent px-4 pb-3 pt-2">
      <IconBtn onClick={onBack} label="Back">
        <ArrowLeft size={18} className="rtl:-scale-x-100" />
      </IconBtn>
      <div className="min-w-0 flex-1">
        <div className="truncate text-[17px] font-bold">{title}</div>
        {subtitle && <div className="truncate text-[12px] text-white/50">{subtitle}</div>}
      </div>
      {right}
    </div>
  );
}

export function BalanceChip() {
  const { balance, setProfileTab, navigate } = useApp();
  return (
    <button
      onClick={() => {
        setProfileTab('wallet');
        navigate('profile');
      }}
      className="glass balance-chip flex h-10 shrink-0 items-center gap-2 rounded-full pe-3 ps-1.5 transition active:scale-95"
    >
      <span className="grid h-7 w-7 place-items-center rounded-full bg-linear-to-br from-amber-200 to-amber-500 text-[13px] font-black text-amber-950">B</span>
      <span key={balance} className="mg-pop text-[13px] font-bold tabular-nums" dir="ltr">{fmtMG(balance)}</span>
    </button>
  );
}

/* ————— v35: تراشهٔ سلامت — انرژی روزانهٔ بازیکن، کلیک = فروشگاه —————
   v66: تولتیپ شناور روی hover با شمارندهٔ انگلیسی (Latin) و قشنگ —
   درخواست کاربر: «hover عدد شمارنده باتری اینگلیسی باشه قشنگ باشه». ————— */
export function HealthChip() {
  const { health, open, admin, healthLastTick } = useApp();
  const { num } = useLang();
  const [tipOn, setTipOn] = useState(false);
  const [, setTick] = useState(0);
  /* شمارش معکوس زندهٔ تولتیپ — فقط وقتی باز است تیک می‌خورد */
  useEffect(() => {
    if (!tipOn) return;
    const id = window.setInterval(() => setTick((v) => v + 1), 1000);
    return () => window.clearInterval(id);
  }, [tipOn]);
  if (admin.settings.healthEnabled === false) return null;
  const st = admin.settings;
  const level = Math.max(0, Math.min(10, health));
  const cap = Math.max(1, Math.round(st.healthDailyFree));
  const full = level >= cap;
  const msLeft = msToNextUnit({ day: '', health: level, lastTick: healthLastTick }, st.healthRefillMin);
  const secs = Math.ceil(msLeft / 1000);
  const mm = String(Math.floor(secs / 60)).padStart(2, '0');
  const ss = String(secs % 60).padStart(2, '0');
  const filled = Math.round((level / cap) * 10);
  const tipColor = level <= 0 ? '#fda4af' : full ? '#86efac' : '#fcd34d';
  return (
    <div
      className="bat-anchor"
      onMouseEnter={() => setTipOn(true)}
      onMouseLeave={() => setTipOn(false)}
    >
      <button
        onClick={() => open('store')}
        title={health <= 0 ? 'انرژی شما تمام شده — از فروشگاه بخرید' : 'موجودی انرژی سلامت'}
        className={cn('glass flex h-10 shrink-0 items-center gap-1.5 rounded-full pe-2.5 ps-1.5 transition active:scale-95', health <= 0 && 'chip-health-zero')}
      >
        <span className={cn('grid h-7 w-7 place-items-center rounded-full text-[#052e12]', health <= 0 ? 'bg-linear-to-br from-rose-300 to-rose-500' : 'bg-linear-to-br from-lime-200 to-emerald-500')}>
          <Zap size={14} fill="currentColor" />
        </span>
        <span className="health-mini" aria-hidden>
          {Array.from({ length: 10 }, (_, i) => (
            <i key={i} className={i < level ? 'on' : 'off'} />
          ))}
        </span>
        <span className="text-[12.5px] font-bold tabular-nums text-white/90" dir="ltr">{num(health)}</span>
      </button>
      {/* ————— تولتیپ انگلیسی — شمارندهٔ قشنگ با خانوادهٔ خط Inter ————— */}
      <div className="bat-tip" dir="ltr" role="tooltip" aria-hidden={!tipOn}>
        <div className="flex items-baseline justify-between gap-3">
          <span className="bat-count" style={{ color: tipColor, textShadow: '0 0 14px ' + tipColor + '55' }}>
            {level}/{cap}
          </span>
          <span style={{ fontSize: 9.5, fontWeight: 800, letterSpacing: '.18em', color: 'rgba(255,255,255,.5)' }}>BATTERY</span>
        </div>
        <div className="bat-cells" aria-hidden>
          {Array.from({ length: 10 }, (_, i) => (
            <i key={i} className={i < filled ? 'on' : ''} />
          ))}
        </div>
        <div style={{ marginTop: 7, fontSize: 10.5, fontWeight: 600, color: 'rgba(255,255,255,.68)', fontVariantNumeric: 'tabular-nums' }}>
          {full
            ? 'Fully charged — timer paused'
            : level <= 0
              ? `Empty — new games locked until recharge`
              : `Next unit in ${mm}:${ss}`}
        </div>
      </div>
    </div>
  );
}
