import type { CSSProperties, ReactNode } from 'react';
import { useState } from 'react';
import { motion } from 'framer-motion';
import { Bot, Gamepad2, House, ShoppingBag, Sparkles, Trophy, User, Users, Wallet, Zap, type LucideIcon } from 'lucide-react';
import { LangProvider, useLang } from '@/lib/i18n';
import { AppProvider, useApp, type Screen } from '@/lib/store';
import { useViewport } from '@/lib/hooks';
import { BRAND, IMG } from '@/lib/assets';
import { PhoneApp } from '@/ui/PhoneApp';
import { LangSwitch, BombBotName } from '@/ui/kit';
import { cn } from '@/utils/cn';

const PW = 414;
const PH = 868;

export default function App() {
  return (
    <LangProvider>
      <AppProvider>
        <Root />
      </AppProvider>
    </LangProvider>
  );
}

function Root() {
  const vp = useViewport();
  // Real phones: the app takes the whole screen
  if (vp.w < 640) {
    return (
      <div className="h-[100dvh] w-full overflow-hidden bg-[#0b0a18]">
        <PhoneApp />
        {/* v54: chip حالت مهمان — فقط وقتی سپر حافظه تشخیص دهد حافظهٔ دائمی مسدود است */}
        <GuestModeChip overlay="fixed" />
      </div>
    );
  }
  return <Showcase vp={vp} />;
}

/* ————— v54: chip طلایی «حالت مهمان» —————
   سپر حافظهٔ index.html وقتی localStorage/sessionStorage/کوکی مسدود باشد (پیش‌نمایش
   داخل اپ، iOS Safari با جلوگیری از ردیابی، حالت خصوصی سخت‌گیرانه) نسخهٔ حافظه‌ای
   نصب می‌کند و پرچم __bombStorageVolatile می‌گذارد. این chip همان لحظه بالای اپ
   می‌نشیند تا کاربر بداند پیشرفتش فقط تا بستن صفحه می‌ماند — با × بسته می‌شود. */
function GuestModeChip({ overlay }: { overlay: 'fixed' | 'absolute' }) {
  const [closed, setClosed] = useState(false);
  const { isFa } = useLang();
  if (closed) return null;
  const volatile = typeof window !== 'undefined' && window.__bombStorageVolatile === true;
  if (!volatile) return null;
  return (
    <div
      data-testid="guest-mode-chip"
      className={cn(
        'pointer-events-none z-[96] flex max-w-[80%] items-center gap-2 rounded-full border border-amber-300/40 bg-gradient-to-l from-amber-500/25 to-amber-400/10 px-3 py-1.5 shadow-lg backdrop-blur-md',
        overlay === 'fixed' ? 'fixed left-1/2 top-1.5 -translate-x-1/2' : 'absolute left-1/2 top-1.5 -translate-x-1/2',
      )}
    >
      <span className="relative flex h-2 w-2 shrink-0">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-300 opacity-60" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-amber-300" />
      </span>
      <span className="truncate text-[10px] font-bold text-amber-100">
        {isFa
          ? 'حالت مهمان — پیشرفت پس از بستن صفحه ذخیره نمی‌شود'
          : 'Guest mode — progress is not saved after closing'}
      </span>
      <button
        aria-label="بستن هشدار حالت مهمان"
        onClick={() => {
          setClosed(true);
          /* v90: بستن چیپ = آزاد شدن فوری فضای بالای اپ — PhoneApp به همین رویداد
             گوش می‌دهد و pad رزروشدهٔ ۳۶px را لحظه‌ای جمع می‌کند تا هیچ فضای الکی
             خالی بالای نوار کادر نماند (فیکس اسکرین‌شات «فضایه خالی بالا»). */
          window.dispatchEvent(new CustomEvent('bombclub-guest-chip-closed'));
        }}
        className="pointer-events-auto shrink-0 rounded-full bg-white/10 px-1.5 text-[11px] leading-5 text-amber-100/90"
      >
        ×
      </button>
    </div>
  );
}

/* ---------------- Device frame ---------------- */
function PhoneFrame({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn('relative rounded-[62px] p-[12px]', className)}
      style={{
        width: PW,
        height: PH,
        background: 'linear-gradient(150deg,#4a4957 0%,#1b1b23 22%,#0a0a0f 60%,#2b2a35 100%)',
        boxShadow: '0 70px 120px -40px rgba(0,0,0,.9), 0 30px 60px -30px rgba(40,20,120,.6), inset 0 0 0 1.5px rgba(255,255,255,.12), inset 0 0 0 5px #08080c',
      }}
    >
      <span className="absolute -left-[3px] top-[150px] h-8 w-[3px] rounded-l bg-[#2a2a33]" />
      <span className="absolute -left-[3px] top-[205px] h-14 w-[3px] rounded-l bg-[#2a2a33]" />
      <span className="absolute -left-[3px] top-[275px] h-14 w-[3px] rounded-l bg-[#2a2a33]" />
      <span className="absolute -right-[3px] top-[230px] h-20 w-[3px] rounded-r bg-[#2a2a33]" />
      <div className="relative h-full w-full overflow-hidden rounded-[50px] bg-black [transform:translateZ(0)]">
        {children}
        {/* v54: chip حالت مهمان داخل قاب نمایش هم — فقط وقتی حافظهٔ دائمی مسدود است */}
        <GuestModeChip overlay="absolute" />
        <div className="pointer-events-none absolute left-1/2 top-[11px] z-[100] h-[33px] w-[120px] -translate-x-1/2 rounded-full bg-black" />
        <div className="pointer-events-none absolute bottom-[8px] left-1/2 z-[100] h-[5px] w-[134px] -translate-x-1/2 rounded-full bg-white/70" />
      </div>
    </div>
  );
}

/* Decorative phones in the back (like the reference) – click to open the screen */
function BackPhone({ screen, style, onOpen, delay = 0 }: { screen: Screen; style: CSSProperties; onOpen: () => void; delay?: number }) {
  const { t } = useLang();
  return (
    <div style={style}>
      <div className="animate-float" style={{ animationDelay: `${delay}s`, animationDuration: '6s' }}>
        <div role="button" tabIndex={0} onClick={onOpen} onKeyDown={(e) => e.key === 'Enter' && onOpen()} className="group relative block cursor-pointer transition duration-500 hover:-translate-y-3">
          <PhoneFrame className="brightness-[.8] saturate-[.95] transition duration-500 group-hover:brightness-100">
            <div className="pointer-events-none h-full w-full select-none">
              <AppProvider initialScreen={screen} decorative>
                <PhoneApp framed decorative />
              </AppProvider>
            </div>
          </PhoneFrame>
          <span className="pointer-events-none absolute inset-x-0 top-1/2 mx-auto w-fit -translate-y-1/2 rounded-full bg-black/70 px-5 py-2.5 text-[14px] font-semibold opacity-0 backdrop-blur transition group-hover:opacity-100">
            {t('باز کردن این صفحه', 'Open this screen')}
          </span>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Desktop showcase ---------------- */
function Showcase({ vp }: { vp: { w: number; h: number } }) {
  const { dir, isFa } = useLang();
  const app = useApp();
  const scale = Math.min(1, Math.max(0.5, (vp.h - 36) / PH));
  const showPanel = vp.w >= 1100;
  const showBack = vp.w >= 1280;
  const stageW = PW + (showBack ? 440 : 0);
  const m = dir === 'rtl' ? -1 : 1;
  const side = dir === 'rtl' ? 'right' : 'left';
  const other = dir === 'rtl' ? 'left' : 'right';

  return (
    <div dir={dir} className={cn('showcase-bg grain relative flex min-h-screen w-full items-center justify-center overflow-x-hidden text-white', isFa ? 'font-fa' : 'font-en')}>
      <div className="pointer-events-none absolute -top-40 end-[10%] h-[520px] w-[520px] rounded-full bg-indigo-400/20 blur-[120px]" />
      <div className="pointer-events-none absolute -bottom-40 start-[5%] h-[480px] w-[480px] rounded-full bg-violet-500/25 blur-[120px]" />
      {!showPanel && (
        <div className="absolute end-5 top-5 z-30 w-[200px]">
          <LangSwitch />
        </div>
      )}

      <div className="relative z-10 flex w-full max-w-[1480px] items-center justify-center gap-12 px-8 py-4">
        {showPanel && <InfoPanel />}

        <div className="relative shrink-0" style={{ width: stageW * scale, height: PH * scale }}>
          <div className="absolute top-0" style={{ [other]: 0, width: stageW, height: PH, transform: `scale(${scale})`, transformOrigin: `top ${other}` }}>
            {showBack && (
              <BackPhone
                screen="games"
                delay={0.8}
                onOpen={() => app.navigate('games')}
                style={{ position: 'absolute', top: 120, [side]: 0, zIndex: 1, transform: `perspective(1800px) rotateY(${26 * m}deg) rotateX(12deg) rotateZ(${-17 * m}deg) scale(.84)` }}
              />
            )}
            {showBack && (
              <BackPhone
                screen="live"
                delay={0}
                onOpen={() => app.navigate('live')}
                style={{ position: 'absolute', top: 50, [side]: 215, zIndex: 2, transform: `perspective(1800px) rotateY(${16 * m}deg) rotateZ(${-6 * m}deg) scale(.92)` }}
              />
            )}
            <motion.div
              className="absolute top-0"
              style={{ [other]: 0, zIndex: 3 }}
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, ease: [0.2, 0.7, 0.2, 1] }}
            >
              <PhoneFrame className="main-phone">
                <PhoneApp framed />
              </PhoneFrame>
            </motion.div>
          </div>
        </div>
      </div>
    </div>
  );
}

function InfoPanel() {
  const { t, tl, isFa } = useLang();
  const app = useApp();
  const items: { label: string; icon: LucideIcon; go: () => void; active: boolean }[] = [
    { label: t('خانه', 'Home'), icon: House, go: () => app.navigate('home'), active: app.screen === 'home' },
    { label: t('بازی سریع', 'Quick play'), icon: Zap, go: () => app.navigate('quick'), active: app.screen === 'quick' },
    { label: t('بازی‌ها', 'Games'), icon: Gamepad2, go: () => app.navigate('games'), active: app.screen === 'games' },
    { label: t('تورنومنت', 'Tournament'), icon: Trophy, go: () => app.open('tournament'), active: app.overlay === 'tournament' },
    { label: t('گنجینه', 'Treasure'), icon: Sparkles, go: () => app.open('treasure'), active: app.overlay === 'treasure' },
    { label: t('فروشگاه', 'Store'), icon: ShoppingBag, go: () => app.open('store'), active: app.overlay === 'store' },
    { label: t('کیف پول', 'Wallet'), icon: Wallet, go: () => { app.setProfileTab('wallet'); app.navigate('profile'); }, active: app.screen === 'profile' && app.profileTab === 'wallet' },
    { label: t('باشگاه آنلاین', 'Online club'), icon: Users, go: () => app.navigate('live'), active: app.screen === 'live' },
    { label: t('بمبات', 'BombBot'), icon: Bot, go: () => app.open('support'), active: app.overlay === 'support' },
    { label: t('پروفایل', 'Profile'), icon: User, go: () => app.navigate('profile'), active: app.screen === 'profile' },
  ];
  const features = isFa
    ? ['راست‌چین و چپ‌چین', 'طراحی شیشه‌ای', 'حکم، شلم، اسپیک، نرد', 'فوتبال انگشتی', 'بازی سریع آنلاین', 'تورنومنت و بلیط', 'مسیر گنجینهٔ روزانه', 'بمب گلد ۲۵٬۰۰۰ تومان', 'حساب مدیر با تیک بنفش', 'آمار برد و باخت پروفایل']
    : ['RTL & LTR', 'Glassmorphism', 'Hokm, Shelem, Spades, Backgammon', 'Finger football', 'Online quick play', 'Tournaments & tickets', 'Daily treasure path', 'BombGold economy', 'Verified admin account', 'Full W/L profile stats'];

  return (
    <motion.div id="info-panel" initial={{ opacity: 0, x: isFa ? 30 : -30 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.7 }} className="w-[min(420px,32vw)] shrink-0">
      <div className="flex items-center gap-3">
        <img src={IMG.avatar1} alt="" className="h-12 w-12 rounded-2xl border border-white/15 object-cover shadow-lg shadow-violet-900/50" />
        <div>
          <div className="text-[20px] font-black">{tl(BRAND)}</div>
          <div className="text-[12px] text-white/50">{t('کلاب مینی‌گیم‌های حرفه‌ای', 'Pro mini-game club')}</div>
        </div>
      </div>
      <h1 className={cn('mt-7 font-black', isFa ? 'text-[38px] leading-[1.4]' : 'text-[46px] leading-[1.05] tracking-tight')}>
        {t('بمب کلاب روی قالب', 'BombClub on the')}
        <br />
        <span className="bg-linear-to-r from-violet-300 via-fuchsia-300 to-sky-300 bg-clip-text text-transparent">{t('موبایل گیم حرفه‌ای', 'pro mobile-gaming template')}</span>
      </h1>
      <p className="mt-4 max-w-[390px] text-[15px] leading-relaxed text-white/60">
        {t(
          'تمام کلاب — بازی‌ها، بازی سریع، تورنومنت، گنجینه، فروشگاه، کیف پول، حساب مدیر با تیک بنفش و آمار کامل برد و باخت — روی قالب جدید پیاده‌سازی شده است.',
          'The whole club — games, quick play, tournaments, treasure, store, wallet, a verified admin account and full W/L stats — rebuilt on the new template.',
        )}
      </p>
      <div className="mt-6 max-w-[260px]">
        <LangSwitch />
      </div>
      <div className="mt-6 text-[12px] font-semibold text-white/45">{t('صفحه‌ها را امتحان کنید', 'Jump to a screen')}</div>
      <div className="mt-2.5 grid grid-cols-3 gap-2">
        {items.map((it) => (
          <button
            key={it.label}
            onClick={it.go}
            className={cn(
              'flex h-[66px] flex-col items-center justify-center gap-1.5 rounded-2xl border text-[12px] font-medium transition',
              it.active ? 'border-violet-300/40 bg-violet-500/25 text-white shadow-[0_0_24px_-6px_rgba(139,92,246,.8)]' : 'border-white/10 bg-white/[0.04] text-white/65 hover:bg-white/[0.08] hover:text-white',
            )}
          >
            <it.icon size={18} />
            {it.label}
          </button>
        ))}
      </div>
      <div className="mt-6 flex flex-wrap gap-2">
        {features.map((f) => (
          <span key={f} className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[12px] text-white/70">
            {f}
          </span>
        ))}
      </div>
      <div className="mt-6 flex items-center gap-2 text-[12px] text-white/40">
        <Bot size={14} />
        <BombBotName size={14} className="text-white/60" />
        <span>{t('همراه بازی‌های تو در کلاب', 'your play buddy in the club')}</span>
      </div>
    </motion.div>
  );
}
