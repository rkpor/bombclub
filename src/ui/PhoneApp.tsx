import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion';
import { BadgeCheck, Ban, Check, Gavel, Gift, Lock, MessageSquare, PartyPopper, Shield, ShieldAlert, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useApp, type Screen } from '@/lib/store';
import { useLang } from '@/lib/i18n';
import { banRemaining } from '@/game/bans';
import { sfx } from '@/game/sound';
import { activeIpBanFor, deviceIp, remainingUntil } from '@/game/security';
import { ANTI_COPY_CLASS, setAntiCopy } from '@/game/anticopy';
import { bindDiagnostics } from '@/game/vault';
import { accentOf, haptic, usePrefs } from '@/game/prefs';
import { levelOf } from '@/game/club';
import { gameRankGetState, gameRankSubscribe, rankTierOf, GAME_RANK_LABEL } from '@/game/gameRank'; /* v58: رنک‌بندی هر بازی */
import { RankShield, shieldForRankTierId } from '@/components/RankShield'; /* v83: نشان سپری جشن ارتقای رنک */
import { openTicketFor, setTicketUiOpen, useTicketUiOpen, useTickets, type OfficialTicket } from '@/game/tickets';
import { BottomNav, ShellCtx, StatusBar } from './Chrome';
import { Drawer, GameSheet, NotificationsSheet, SupportSheet, ToastView } from './Overlays';
import { ClubOverlays } from './ClubOverlays';
import { TickerBar } from '@/components/TickerBar'; /* v89: نوار پیام ناظران و مدیران */
import { GodEyeOrb, GodConsole } from '@/components/GodConsole'; /* v89: حالت GoD — چشم خدا */
import { FrameGiftWatcher } from '@/components/ChestGift'; /* v77: صندوقچهٔ هدیهٔ مدیریت — باز شدن قاب اهدایی */
import { AdminScreen } from '@/screens/Admin';
import { AuthScreen } from '@/screens/Auth';
import { HomeScreen } from '@/screens/Home';
import { GamesScreen } from '@/screens/Games';
import { RulesScreen } from '@/screens/Rules'; /* v89: قوانین کلاب */
import PlayScreen from '@/screens/Play';
import { QuickScreen } from '@/screens/Quick';
import { LiveScreen } from '@/screens/Live';
import { ProfileScreen } from '@/screens/Profile';
import { cn } from '@/utils/cn';

function ScreenView({ screen }: { screen: Screen }) {
  switch (screen) {
    case 'auth':
      return <AuthScreen />;
    case 'games':
      return <GamesScreen />;
    case 'quick':
      return <QuickScreen />;
    case 'play':
      return <PlayScreen />;
    case 'live':
      return <LiveScreen />;
    case 'profile':
      return <ProfileScreen />;
    case 'admin':
      return <AdminScreen />;
    case 'rules':
      return <RulesScreen />;
    default:
      return <HomeScreen />;
  }
}

/* ————— v90: سرلوحهٔ برند در ناحیهٔ امن بالای اپ —————
   روی گوشی‌های نات‌دار (viewport-fit=cover) این ناحیه بالای نوار کادر خالی و
   بی‌دلیل بود؛ حالا با درخشش ملایم برند + خط مویی گرادیانی «طراحی‌شده» دیده
   می‌شود. وقتی چیپ حالت مهمان باز است، قفلِ برند پنهان می‌شود تا با چیپ روی هم
   نیفتند؛ اگر دستگاه اصلاً فضای امن نداشته باشد و چیپ هم بسته باشد، ارتفاع نوار
   صفر است — یعنی صفر پیکسل فضای الکی. به prefers-reduced-motion هم احترام می‌گذارد. */
function TopSafeStrip({ height, chipUp }: { height: string; chipUp: boolean }) {
  const { isFa } = useLang();
  const stripRef = useRef<HTMLDivElement | null>(null);
  const [tall, setTall] = useState(false);
  useEffect(() => {
    const el = stripRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setTall(el.getBoundingClientRect().height >= 34));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const showLockup = tall && !chipUp;
  return (
    <div ref={stripRef} data-testid="top-safe-strip" aria-hidden className="top-safe-strip relative z-30 shrink-0 overflow-hidden" style={{ height }}>
      <span className="tss-glow" />
      {showLockup && (
        <span className="tss-lockup">
          <span className="tss-bomb">💣</span>
          <span className="tss-word">{isFa ? 'بمب کلاب' : 'BombClub'}</span>
        </span>
      )}
      <span className="tss-hairline" />
    </div>
  );
}

/* v64: پراپ splash حذف شد — بدون اسپلش داخلی، ورود مستقیم */
export function PhoneApp({ framed = false, decorative = false }: { framed?: boolean; decorative?: boolean }) {
  const { screen, overlay } = useApp();
  const app = useApp();
  const { dir, isFa, t } = useLang();
  const gid = useId();
  const [portal, setPortal] = useState<HTMLDivElement | null>(null);
  /* v44: شمارندهٔ کوچک برای زنده شدن گیت بن IP و شیت تیکت رسمی */
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setTick((v) => v + 1), 2500);
    return () => window.clearInterval(id);
  }, []);
  /* v44: سامانهٔ ضد کپی — بستن منوی راست‌کلیک، کپی و Ctrl+U/S/P + هشدار */
  const antiCopy = app.admin.settings.antiCopyEnabled && !decorative;
  useEffect(() => {
    setAntiCopy(antiCopy);
    if (!antiCopy) return;
    const onBlocked = (e: Event) => {
      app.showToast((e as CustomEvent<string>).detail, 'error');
      sfx.illegal();
    };
    window.addEventListener('bombclub-copy-blocked', onBlocked);
    return () => window.removeEventListener('bombclub-copy-blocked', onBlocked);
  }, [antiCopy]);
  /* v52: نصب عیب‌یاب زنده — ثبت خطاهای صفحه در حلقهٔ دفتر عیب‌یابی */
  useEffect(() => {
    bindDiagnostics();
  }, []);
  /* v52: اعمال سراسری تنظیمات کاربر — تم رنگی، سطح انیمیشن و تراکم روی ریشهٔ اپ */
  const [prefs] = usePrefs();
  useEffect(() => {
    const root = document.documentElement;
    const acc = accentOf(prefs.accent);
    root.dataset.accent = prefs.accent;
    root.dataset.anim = prefs.anim;
    root.dataset.density = prefs.density;
    root.style.setProperty('--accent', acc.accent);
    root.style.setProperty('--accent-2', acc.accent2);
  }, [prefs]);
  const showNav = screen === 'home' || screen === 'games' || screen === 'quick' || screen === 'live' || screen === 'profile' || screen === 'rules';
  const fullBleed = screen === 'live' || screen === 'play' || screen === 'admin';
  /* v62 فیکس چیدمان: وقتی سپر حافظه حالت مهمان را تشخیص دهد، چیپ طلایی بالای اپ
     دیگر روی سرلوحه و تب‌ها نمی‌افتد — محتوای همهٔ صفحه‌ها به‌اندازهٔ چیپ پایین می‌رود.
     v90 فیکس «فضای الکی بالای اپ» (اسکرین‌شات کاربر): این pad دیگر دائمی نیست —
     با بستن چیپ مهمان رویداد bombclub-guest-chip-closed می‌آید و pad لحظه‌ای صفر
     می‌شود؛ به‌علاوه کل فضای امن بالای اپ به «سرلوحهٔ برند» طراحی‌شده تبدیل می‌شود
     (TopSafeStrip) تا هیچ‌وقت نوار بنفش خالی و بی‌دلیل بالای اپ دیده نشود. */
  const [chipGone, setChipGone] = useState(false);
  useEffect(() => {
    const onClose = () => setChipGone(true);
    window.addEventListener('bombclub-guest-chip-closed', onClose);
    return () => window.removeEventListener('bombclub-guest-chip-closed', onClose);
  }, []);
  /* ————— v99: دکمهٔ بک تلگرام/اندروید — مدیریت سراسری و حرفه‌ای —————
     · هر صفحه‌ای جز خانه/ورود → دکمهٔ بک تلگرام نمایان می‌شود
     · اورلی باز (فروشگاه/تورنومنت/…) → بک همان را می‌بندد
     · صفحهٔ بازی → رویداد bombclub-back-pressed به Play.tsx (خروج درست از میز،
       نه «یهو ادامه بازی حکم») و صفحهٔ دیگر → بازگشت به خانهٔ کلاب */
  const backScreenRef = useRef(screen);
  backScreenRef.current = screen;
  const backOverlayRef = useRef(overlay);
  backOverlayRef.current = overlay;
  useEffect(() => {
    const wb = (window as unknown as { Telegram?: { WebApp?: { BackButton?: { show: () => void; hide: () => void; onClick: (cb: () => void) => void; offClick: (cb: () => void) => void } } } }).Telegram?.WebApp;
    const bb = wb?.BackButton;
    if (!bb) return;
    const onBack = () => {
      const ov = backOverlayRef.current;
      const sc = backScreenRef.current;
      if (ov) { app.close(); return; }
      if (sc === 'play') { window.dispatchEvent(new CustomEvent('bombclub-back-pressed')); return; }
      if (sc !== 'home' && sc !== 'auth') { app.navigate('home'); return; }
    };
    bb.onClick(onBack);
    return () => bb.offClick(onBack);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const bb = (window as unknown as { Telegram?: { WebApp?: { BackButton?: { show: () => void; hide: () => void } } } }).Telegram?.WebApp?.BackButton;
    if (!bb) return;
    if (screen !== 'home' && screen !== 'auth') bb.show();
    else bb.hide();
  }, [screen]);

  const volatileNow = typeof window !== 'undefined' && window.__bombStorageVolatile === true && !decorative;
  const guestPad = volatileNow && !chipGone ? 36 : 0;
  const chipUp = guestPad > 0;
  /* سرلوحهٔ برند فقط روی گوشی واقعی و صفحه‌های غیر تمام‌صفحه می‌نشیند؛
     حالت قاب دسکتاپ (StatusBar مصنوعی) و صفحه‌های بازیِ full-bleed مثل قبل‌اند */
  const brandStripOn = !framed && !fullBleed && !decorative;
  /* وقتی چیپ مهمان باز است جمعِ فضای امن + pad چیپ (مثل رفتار قبلی)؛ وقتی چیپ
     بسته شد فقط فضای امن خود دستگاه می‌ماند — و اگر دستگاه هم فضای امن نداشته
     باشد ارتفاع صفر است: دیگر هیچ فضای الکی بالای اپ وجود ندارد */
  const safeTopCss = chipUp ? `calc(env(safe-area-inset-top, 0px) + ${guestPad}px)` : 'env(safe-area-inset-top, 0px)';

  /* ————— v33: صفحهٔ قفل مسدودسازی — بن فعال مدیر کل اپ را می‌بندد —————
     حساب مدیریتی واردشده (مالک/ادمین) مستثناست تا بتواند از پنل بن را رفع کند.
     v44: بن IP این دستگاه هم کل اپ را قفل می‌کند (باز هم مدیریت مستثناست). */
  const myIpBan = !app.isAdmin && app.admin.settings.antiDdosEnabled ? activeIpBanFor(deviceIp()) : null;
  if (app.myBan && !app.isAdmin && screen !== 'auth') {
    const b = app.myBan;
    return (
      <div dir={dir} className={cn('app-bg relative grid h-full w-full place-items-center overflow-hidden px-7 text-white', isFa ? 'font-fa' : 'font-en')}>
        <div className="glass w-full max-w-[330px] rounded-[30px] p-7 text-center">
          <span className="mx-auto grid h-16 w-16 place-items-center rounded-3xl bg-rose-500/15 text-rose-300 ring-1 ring-rose-400/30">
            <Ban size={30} />
          </span>
          <h1 className="mt-4 text-[20px] font-extrabold">{t('حساب شما مسدود شد', 'Your account was suspended')}</h1>
          <p className="mt-2 text-[13px] leading-relaxed text-white/55">
            {t('دسترسی این حساب به باشگاه بمب توسط مدیریت مسدود شده است.', 'This account has been suspended by the club management.')}
          </p>
          <div className="mt-3 rounded-2xl bg-white/[0.05] px-3 py-2.5 text-start">
            <div className="text-[11px] text-white/40">{t('دلیل:', 'Reason:')} <b className="text-white/80">{b.reason || t('عدم رعایت قوانین کلاب', 'Club rules violation')}</b></div>
            <div className="mt-1 text-[11px] text-white/40">{t('زمان باقی‌مانده:', 'Time remaining:')} <b className="text-amber-200" dir="ltr">{banRemaining(b)}</b></div>
          </div>
          <button onClick={() => app.logout()} className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-rose-500/15 text-[13.5px] font-bold text-rose-200 ring-1 ring-rose-400/40 transition active:scale-95">
            <Ban size={15} /> {t('خروج از حساب', 'Sign out')}
          </button>
        </div>
      </div>
    );
  }
  if (myIpBan && screen !== 'auth') {
    return (
      <div dir={dir} className={cn('app-bg relative grid h-full w-full place-items-center overflow-hidden px-7 text-white', isFa ? 'font-fa' : 'font-en')}>
        <div className="glass w-full max-w-[330px] rounded-[30px] p-7 text-center">
          <span className="mx-auto grid h-16 w-16 place-items-center rounded-3xl bg-rose-500/15 text-rose-300 ring-1 ring-rose-400/30">
            <ShieldAlert size={30} />
          </span>
          <h1 className="mt-4 text-[20px] font-extrabold">{t('IP شما مسدود شد', 'Your IP address is banned')}</h1>
          <p className="mt-2 text-[13px] leading-relaxed text-white/55">
            {t('دسترسی این شبکه به باشگاه بمب توسط مدیریت مسدود شده است.', 'Access from this network has been suspended by the club management.')}
          </p>
          <div className="mt-3 rounded-2xl bg-white/[0.05] px-3 py-2.5 text-start">
            <div className="text-[11px] text-white/40">IP: <b className="text-white/80" dir="ltr">{deviceIp()}</b></div>
            <div className="mt-1 text-[11px] text-white/40">{t('دلیل:', 'Reason:')} <b className="text-white/80">{myIpBan.reason}</b></div>
            <div className="mt-1 text-[11px] text-white/40">{t('زمان باقی‌مانده:', 'Time remaining:')} <b className="text-amber-200" dir="ltr">{remainingUntil(myIpBan.until)}</b></div>
          </div>
          <button onClick={() => app.logout()} className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-rose-500/15 text-[13.5px] font-bold text-rose-200 ring-1 ring-rose-400/40 transition active:scale-95">
            <Ban size={15} /> {t('خروج از حساب', 'Sign out')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <ShellCtx.Provider value={{ framed, portal }}>
      <LayoutGroup id={gid}>
        <div dir={dir} className={cn('app-bg relative h-full w-full overflow-hidden text-white', isFa ? 'font-fa' : 'font-en', decorative && 'no-blur', antiCopy && ANTI_COPY_CLASS)}>
          <div className="pointer-events-none absolute -end-28 -top-28 h-80 w-80 rounded-full bg-violet-600/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-28 -start-28 h-80 w-80 rounded-full bg-blue-600/15 blur-3xl" />
          {framed && <StatusBar />}
          <div className="absolute inset-0 flex flex-col" style={{ paddingTop: brandStripOn ? 0 : fullBleed ? guestPad : framed ? 46 + guestPad : safeTopCss }}>
            {/* v90: سرلوحهٔ برند بمب کلاب در ناحیهٔ امن بالای صفحه — جایش این فضای الکی خالی نیست؛
                ارتفاعش دقیقاً برابر فضای امن دستگاه (+ pad چیپ مهمان وقتی چیپ باز است) است،
                پس وقتی جایی نباشد کلاً صفر می‌شود و چیدمان جمع‌وجور می‌ماند */}
            {brandStripOn && <TopSafeStrip height={safeTopCss} chipUp={chipUp} />}
            {/* v89: نوار پیام ناظران و مدیران — بالای همهٔ صفحه‌های اصلی؛ با کلید پنل مدیریت جمع می‌شود */}
            {showNav && !decorative && app.admin.settings.tickerEnabled !== false && (
              <div className="shrink-0 px-4 pt-1.5">
                <TickerBar />
              </div>
            )}
            <div className="relative min-h-0 flex-1">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={screen}
                className="h-full"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.22, ease: 'easeOut' }}
              >
                <ScreenView screen={screen} />
              </motion.div>
            </AnimatePresence>
            </div>
          </div>
          <AnimatePresence>{showNav && <BottomNav key="nav" />}</AnimatePresence>
          <Drawer />
          <NotificationsSheet />
          <SupportSheet />
          <GameSheet />
          <ClubOverlays />
          <OfficialTicketLayer />
          <div ref={setPortal} className="pointer-events-none absolute inset-0 z-[65] *:pointer-events-auto" />
          <ToastView />
          <GodEyeOrb />
          <GodConsole />
          <LevelUpWatcher />
          <RankUpWatcher />
          <FrameGiftWatcher />
        </div>
      </LayoutGroup>
    </ShellCtx.Provider>
  );
}

/* ————— v52: جشن ارتقای سطح — هر بار XP در همان نشست بالا برود، بارش برندها + کارت «سطح جدید» —————
   فقط وقتی تغییر XP در همان باز بودن اپ رخ دهد جشن می‌گیرد (رفرش با XP بیشتر جشن نمی‌گیرد
   تا اپ و اسموک‌های قدیمی با نوشتن مستقیم localStorage مزاحم نشوند). لایه با pointer-events-none
   است و هرگز جلوی کلیک را نمی‌گیرد؛ به prefers-reduced-motion و سطح انیمیشن هم احترام می‌گذارد. ————— */
function LevelUpWatcher() {
  const app = useApp();
  const { t, digits } = useLang();
  const [prefs] = usePrefs();
  const lvl = levelOf(app.club.xp).level;
  const [celebrate, setCelebrate] = useState<number | null>(null);
  const prevRef = useRef<number | null>(null);
  useEffect(() => {
    if (prevRef.current === null) {
      prevRef.current = lvl;
      return;
    }
    if (lvl > prevRef.current) {
      prevRef.current = lvl;
      setCelebrate(lvl);
      sfx.handWin();
      haptic([30, 40, 80]);
    } else {
      prevRef.current = lvl;
    }
  }, [lvl]);
  useEffect(() => {
    if (!celebrate) return;
    const id = window.setTimeout(() => setCelebrate(null), 2700);
    return () => window.clearTimeout(id);
  }, [celebrate]);
  if (celebrate === null) return null;
  return (
    <div data-testid="levelup-overlay" className="pointer-events-none absolute inset-0 z-[88] overflow-hidden">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-black/35" />
      <div className="absolute inset-0" aria-hidden>
        {Array.from({ length: 22 }, (_, i) => (
          <motion.span
            key={i}
            className="levelup-confetti"
            style={{ insetInlineStart: `${(i * 4.5 + 4) % 96}%`, background: i % 3 === 0 ? '#fbbf24' : i % 3 === 1 ? 'var(--accent, #8b5cf6)' : '#34d399' }}
            initial={{ y: -30, rotate: 0, opacity: 0 }}
            animate={{ y: '110vh', rotate: 520, opacity: [0, 1, 1, 0.9, 0] }}
            transition={{ duration: prefs.anim === 'full' ? 2.2 + (i % 5) * 0.22 : 0.8, delay: (i % 7) * 0.08, ease: 'easeIn' }}
          />
        ))}
      </div>
      <motion.div
        initial={{ scale: 0.6, y: 40, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        exit={{ scale: 0.9, y: -20, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 20 }}
        className="absolute inset-x-6 top-1/4 mx-auto max-w-[300px] rounded-[28px] border border-amber-300/40 bg-[#17122b]/95 px-6 py-6 text-center shadow-[0_30px_70px_-24px_rgba(245,158,11,.55)]"
      >
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-3xl bg-linear-to-br from-amber-300 to-orange-500 text-[#3b2205] shadow-lg">
          <PartyPopper size={30} />
        </span>
        <div className="mt-3 text-[12px] font-bold text-amber-200/80">{t('قلعهٔ بمب خبر داد!', 'Bomb citadel reports!')}</div>
        <div className="mt-0.5 text-[22px] font-black">{t('سطح جدید باز شد', 'New level unlocked')}</div>
        <div className="mt-1 text-[15px] font-extrabold text-amber-300">{t(`سطح ${digits(celebrate)} 🎉`, `Level ${celebrate} 🎉`)}</div>
        <div className="mt-1.5 text-[11.5px] leading-relaxed text-white/55">{t('ادامه بده — جوایز بیشتر و نشان‌های تازه‌تر در راه است.', 'Keep going — more rewards and fresh badges are on the way.')}</div>
      </motion.div>
    </div>
  );
}

/* ————— v58: جشن ارتقای رنک بازی — همان زبان بصری LevelUpWatcher با نشان متحرک تیر —————
   حافظهٔ رنک هر بازی را زنده تماشا می‌کند؛ وقتی تیر رنک بازیکن در همان نشست بالا برود
   (مثلاً از آهنی به برنزی در نرد)، بارش برندها + کارت ارتقا با گیف نشان تازه می‌آید.
   فقط ارتقا جشن می‌گیرد (سقوط رنک ساکت است) و الگوی prevRef وصل‌شدن اول را نمی‌شمارد. ————— */
function RankUpWatcher() {
  const app = useApp();
  const { t, isFa } = useLang();
  const [prefs] = usePrefs();
  const name = app.name?.trim() || '';
  const state = useSyncExternalStore(gameRankSubscribe, gameRankGetState, gameRankGetState);
  const [celebrate, setCelebrate] = useState<{ tierId: string; accent: string; fa: string; en: string; game: string } | null>(null);
  const prevRef = useRef<Record<string, string> | null>(null);
  useEffect(() => {
    if (!name) return;
    const games = gameRankGetState().byName[name] ?? {};
    const prev = prevRef.current;
    if (prev) {
      for (const gid of Object.keys(games)) {
        const st = games[gid];
        const tierId = rankTierOf(st.pts).id;
        if (prev[gid] && prev[gid] !== tierId) {
          const nt = rankTierOf(st.pts);
          setCelebrate({ tierId: nt.id, accent: nt.color, fa: nt.fa, en: nt.en, game: gid });
          sfx.handWin();
          haptic([30, 40, 80]);
          break; /* هر بار فقط یک جشن */
        }
      }
    }
    prevRef.current = Object.fromEntries(Object.entries(games).map(([g, s2]) => [g, rankTierOf(s2.pts).id]));
  }, [state, name]);
  useEffect(() => {
    if (!celebrate) return;
    const id = window.setTimeout(() => setCelebrate(null), 3400);
    return () => window.clearTimeout(id);
  }, [celebrate]);
  if (!celebrate) return null;
  const upShield = shieldForRankTierId(celebrate.tierId); /* v83 */
  const gLabel = GAME_RANK_LABEL[celebrate.game] ?? celebrate.game;
  return (
    <div data-testid="rankup-overlay" className="pointer-events-none absolute inset-0 z-[88] overflow-hidden">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-black/35" />
      <div className="absolute inset-0" aria-hidden>
        {Array.from({ length: 22 }, (_, i) => (
          <motion.span
            key={i}
            className="levelup-confetti"
            style={{ insetInlineStart: `${(i * 4.5 + 4) % 96}%`, background: i % 3 === 0 ? celebrate.accent : i % 3 === 1 ? '#fbbf24' : '#34d399' }}
            initial={{ y: -30, rotate: 0, opacity: 0 }}
            animate={{ y: '110vh', rotate: 520, opacity: [0, 1, 1, 0.9, 0] }}
            transition={{ duration: prefs.anim === 'full' ? 2.2 + (i % 5) * 0.22 : 0.8, delay: (i % 7) * 0.08, ease: 'easeIn' }}
          />
        ))}
      </div>
      <motion.div
        initial={{ scale: 0.6, y: 40, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        exit={{ scale: 0.9, y: -20, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 20 }}
        className="absolute inset-x-6 top-1/4 mx-auto max-w-[300px] rounded-[28px] border bg-[#17122b]/95 px-6 py-6 text-center shadow-[0_30px_70px_-24px_rgba(0,0,0,.7)]"
        style={{ borderColor: `${celebrate.accent}66`, boxShadow: `0 30px 70px -24px ${celebrate.accent}88` }}
      >
        {/* v83: نشان سپری تیر تازه — هنر برداری مدل ارسالی کاربر */}
        <div className="mx-auto grid h-20 w-20 place-items-center">
          <RankShield variant={upShield.variant} stars={upShield.stars} size={70} />
        </div>
        <div className="mt-3 text-[12px] font-bold text-white/70">{t('قلعهٔ بمب خبر داد!', 'Bomb citadel reports!')}</div>
        <div className="mt-0.5 text-[21px] font-black">{t('ارتقای رنک!', 'Rank up!')}</div>
        <div className="mt-1 text-[15px] font-extrabold" style={{ color: celebrate.accent }}>
          {t(`رنک ${isFa ? celebrate.fa : celebrate.en} در ${gLabel}`, `${isFa ? celebrate.en : celebrate.fa} rank in ${gLabel}`)}
        </div>
        <div className="mt-1.5 text-[11.5px] leading-relaxed text-white/55">{t('با ادامهٔ بردن، نشان بعدی و جوایز بیشتر در راه است.', 'Keep winning — the next badge and bigger rewards are on the way.')}</div>
      </motion.div>
    </div>
  );
}

/* ————— v44: صفحهٔ رسمی تیکت مدیریت — یک‌طرفه، فقط پیام کادر، ناپدیدشونده پس از اتمام ————— */
function OfficialTicketLayer() {
  const app = useApp();
  const { t, isFa, dir } = useLang();
  const myName = app.name?.trim() || '';
  /* واکنش زنده به تیکت‌های تازه از پنل مدیریت */
  const ticketsAll = useTickets();
  const ticket: OfficialTicket | null = useMemo(
    () => (!app.isAdmin && myName ? openTicketFor(myName) : null),
    [ticketsAll, app.isAdmin, myName],
  );
  const [open, setOpen] = [useTicketUiOpen(), setTicketUiOpen] as const;
  const [seenId, setSeenId] = useState<string | null>(null);

  /* تیکت تازه → باز شدن خودکار صفحهٔ رسمی */
  useEffect(() => {
    if (ticket && ticket.id !== seenId) {
      setOpen(true);
      setSeenId(ticket.id);
      sfx.turn();
    }
    if (!ticket) setSeenId(null);
  }, [ticket, seenId]);

  if (!ticket) return null;

  /* v45: kind ناشناخته هرگز صفحهٔ رسمی بازیکن را نمی‌کند — به «اطلاعیهٔ رسمی» برمی‌گردد */
  const kindMeta =
    ({
      notice: { label: t('اطلاعیهٔ رسمی', 'Official notice'), icon: MessageSquare, ring: 'ring-sky-300/40', bg: 'bg-sky-500/15', text: 'text-sky-200' },
      warn: { label: t('اخطار رسمی', 'Official warning'), icon: Gavel, ring: 'ring-rose-300/40', bg: 'bg-rose-500/15', text: 'text-rose-200' },
      congrats: { label: t('تبریک رسمی', 'Official congrats'), icon: Gift, ring: 'ring-amber-300/40', bg: 'bg-amber-500/15', text: 'text-amber-200' },
    } as Record<string, { label: string; icon: LucideIcon; ring: string; bg: string; text: string }>)[ticket.kind] ??
    {
      label: t('اطلاعیهٔ رسمی', 'Official notice'),
      icon: MessageSquare,
      ring: 'ring-sky-300/40',
      bg: 'bg-sky-500/15',
      text: 'text-sky-200',
    };

  const Icon = kindMeta.icon;

  return (
    <>
      {/* نشان سپر شناور وقتی صفحه بسته شده — تا «اتمام» از سمت مدیریت می‌ماند */}
      <AnimatePresence>
        {!open && (
          <motion.button
            key="ticket-badge"
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            onClick={() => { setOpen(true); sfx.turn(); }}
            className="official-badge"
            aria-label={t('پیام رسمی مدیریت', 'Official management message')}
            title={t('پیام رسمی باز مدیریت', 'Open official message')}
          >
            <Shield size={20} />
            <span className="official-badge-dot" />
          </motion.button>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {open && (
          <motion.div
            className="absolute inset-0 z-[74] flex flex-col official-bg"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 40 }}
            transition={{ type: 'spring', stiffness: 280, damping: 30 }}
            dir={dir}
          >
            {/* سرلوحهٔ رسمی */}
            <div className="official-head px-5 pt-6 pb-5">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <span className={cn('grid h-14 w-14 place-items-center rounded-3xl ring-1', kindMeta.bg, kindMeta.ring, kindMeta.text)}>
                    <Icon size={26} />
                  </span>
                  <div>
                    <div className="text-[12px] font-bold text-white/55">{t('ارتباط رسمی بمب کلاب', 'BombClub official correspondence')}</div>
                    <div className={cn('mt-0.5 text-[19px] font-black', kindMeta.text)}>{kindMeta.label}</div>
                    <div className="mt-1 flex items-center gap-1.5 text-[11px] text-white/60">
                      <BadgeCheck size={13} className="text-violet-300" />
                      {ticket.openedBy}
                      <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[9.5px] font-bold">{ticket.role}</span>
                    </div>
                  </div>
                </div>
                <button onClick={() => setOpen(false)} aria-label={t('بستن موقت', 'Minimize')} className="grid h-9 w-9 place-items-center rounded-full bg-black/50 text-white/80 ring-1 ring-white/15 transition active:scale-90">
                  <X size={15} />
                </button>
              </div>
              <div className="mt-3.5 rounded-2xl border border-white/10 bg-black/30 px-3 py-2 text-[10.5px] leading-relaxed text-white/50">
                {t('این صفحه یک گفت‌وگوی رسمی یک‌طرفه است؛ پیام‌ها فقط از سمت ناظران و مدیریت کلاب ارسال می‌شود. با اتمام گفت‌وگو از سمت مدیریت، این صفحه به‌طور کامل حذف می‌شود.', 'This is a one-way official channel: only moderators and management can write. When management ends the conversation, this page is removed completely.')}
              </div>
            </div>

            {/* متن‌های رسمی */}
            <div className="no-scrollbar flex-1 space-y-2.5 overflow-y-auto px-4 pb-4">
              {ticket.messages.map((m, i) => (
                <motion.div
                  key={m.id}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(0.25, i * 0.08) }}
                  className="official-msg"
                >
                  <div className="flex items-center gap-2 text-[11px] font-bold text-amber-200">
                    <BadgeCheck size={13} />
                    <span className="truncate">{m.from}</span>
                    <span className="rounded-full bg-amber-400/15 px-1.5 py-0.5 text-[9px] font-black text-amber-200 ring-1 ring-amber-300/40">{m.role}</span>
                    <span className="ms-auto text-[9.5px] font-medium text-white/40">
                      {new Date(m.ts).toLocaleTimeString(isFa ? 'fa-IR' : 'en-US', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p className="mt-1.5 whitespace-pre-wrap text-[13.5px] leading-relaxed text-white/90">{m.text}</p>
                </motion.div>
              ))}
              <div className="flex items-center justify-center gap-1.5 pt-2 text-[10px] text-white/35">
                <Lock size={10} />
                {t('ارسال پیام فقط از سمت مدیریت است', 'Only management can send messages')}
              </div>
            </div>

            {/* پایین صفحه: تأیید خوانش — بدون ارسال از سمت بازیکن */}
            <div className="px-4 pb-5">
              <button onClick={() => { setOpen(false); sfx.click(); }} className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white/10 text-[13px] font-bold text-white/80 ring-1 ring-white/15 transition active:scale-95">
                <Check size={15} />
                {t('خواندم و مطالعه کردم — بازگشت به کلاب', 'Read & acknowledged — back to the club')}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
