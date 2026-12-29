import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Send, ShieldCheck, ShieldAlert, X, WifiOff } from 'lucide-react';
import { useApp } from '@/lib/store';
import { useLang } from '@/lib/i18n';
import { BRAND } from '@/lib/assets';
import { Field, Spinner, VerifiedTick } from '@/ui/kit';
import { useShell } from '@/ui/Chrome';
import { BombLogo5D } from '@/components/BombLogo5D';
import WorldLoading, { needsWorldBoot } from '@/components/login5d/WorldLoading';
import { sfx } from '@/game/sound';
import { validateGameId } from '@/game/identity'; /* v71: نام کاربری الزامی و بدون تداخل */
import { findProfanity } from '@/game/profanity'; /* v81: فیلتر نام */
import { tuneBool, tuneNum } from '@/lib/tune'; /* v81: استودیو به‌روزرسانی */
import { api, apiProbe, setApiToken, ApiError } from '@/lib/api'; /* v92: ورود واقعی */
import { telegramInitData } from '@/lib/telegram'; /* v92: مینی‌اپ تلگرام */
import { cn } from '@/utils/cn';

const TG_STEPS_FA = ['اتصال امن به سرورهای تلگرام…', 'تأیید هویت از طریق @BombClubBot…', 'ساخت نشست بازی بمب کلاب…'];
const TG_STEPS_EN = ['Secure connection to Telegram servers…', 'Verifying identity via @BombClubBot…', 'Creating your BombClub session…'];

/** صفحهٔ ورود بمب کلاب — نسخهٔ ۹۲
 *  v92: خروج کامل از دمو — ورود تلگرامی با initData واقعی و اعتبارسنجی سمت سرور؛
 *  «ورود تستی مالک» و «ورود مدیر کلاب» حذف شدند: پنل مدیریت فقط برای کاربری
 *  باز می‌شود که سرور با مقایسهٔ شناسهٔ تلگرام با ADMIN_ID تأییدش کند و
 *  برای بقیه اصلاً دیده نمی‌شود. در مرورگر (بدون تلگرام) ورود مهمان محلی
 *  صادقانه در دسترس است — بدون هیچ ادعای تلگرامی.
 *  v63: لودینگ جهانی صفحهٔ اول — یک‌بار به‌ازای هر دستگاه، با ?boot=0 رد می‌شود */
export function AuthScreen() {
  const { t, tl, isFa, setLang } = useLang();
  const { framed } = useShell();
  const [tgOpen, setTgOpen] = useState(false);
  const [worldBoot, setWorldBoot] = useState(needsWorldBoot);

  /* v63: لودینگ جهانی — تا عبور از آن، فرم ورود رندر نمی‌شود */
  if (worldBoot) {
    return (
      <div className="relative h-full overflow-hidden bg-[#07060f]">
        <WorldLoading onEnter={() => setWorldBoot(false)} />
      </div>
    );
  }

  return (
    <div className="relative h-full overflow-hidden bg-[#07060f]">
      {/* ————— پس‌زمینهٔ انیمیشنی حرفه‌ای: شفق + شبکه + کارت‌های شناور ————— */}
      <div className="pointer-events-none absolute inset-0">
        <span className="aurora-blob aurora-1" />
        <span className="aurora-blob aurora-2" />
        <span className="aurora-blob aurora-3" />
        <div className="auth-grid absolute inset-0 opacity-40" />
        {['🃏', '👑', '💎', '🎲', '🏆', '🔥'].map((e, i) => (
          <span key={i} className="auth-float absolute text-[22px]" style={{ left: `${8 + i * 15}%`, animationDelay: `${i * 1.9}s`, animationDuration: `${9 + i * 1.4}s` }}>
            {e}
          </span>
        ))}
        <div className="absolute inset-x-0 bottom-0 h-40 bg-linear-to-t from-[#07060f] to-transparent" />
      </div>

      <div className="no-scrollbar relative z-10 flex h-full flex-col overflow-y-auto px-6 pt-3" style={{ paddingBottom: framed ? 28 : 'max(20px, env(safe-area-inset-bottom))' }}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl border border-white/15 bg-black/40 text-[15px] font-black text-amber-300 shadow-[0_0_18px_-4px_rgba(251,191,36,.7)]">B</span>
            <span className="text-[16px] font-extrabold">{tl(BRAND)}</span>
          </div>
          <button onClick={() => setLang(isFa ? 'en' : 'fa')} className="glass h-9 rounded-full px-3.5 text-[12px] font-bold" style={{ fontFamily: isFa ? 'Inter, sans-serif' : 'Vazirmatn, sans-serif' }}>
            {isFa ? 'EN' : 'فا'}
          </button>
        </div>

        {/* ————— هیرو: لوگوی ۵ بعدی بمب کلاب — نام برند + مدار بازی‌های برنامه ————— */}
        <motion.div className="mt-6 flex flex-col items-center" initial={{ opacity: 0, y: 26 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55, ease: [0.2, 0.7, 0.2, 1] }}>
          <div style={{ ['--logo-m' as string]: '52px' }}>
            <BombLogo5D size={176} />
          </div>
          {/* نام برند به‌عنوان لوگو — گرادیان متحرک */}
          <h1 className="logo5d-word mt-6 text-center text-[40px] font-black leading-none tracking-tight">{tl(BRAND)}</h1>
          <span className="logo5d-word-en mt-2.5 text-[11px] font-bold uppercase" dir="ltr">BOMB CLUB</span>
          <span className="logo5d-beam mt-3" />
          <p className="mt-3.5 max-w-[300px] text-center text-[13px] leading-relaxed text-white/55">
            {t('حکم · شلم · اسپیک · نرد · فوتبال انگشتی — همه در یک کلاب', 'Hokm · Shelem · Spades · Backgammon · Finger Football — one club for all')}
          </p>
          <p className="mt-1.5 max-w-[300px] text-center text-[13px] leading-relaxed text-white/55">
            {t('ورود فقط با احراز هویت تلگرام انجام می‌شود — سریع، امن و بدون رمز', 'Sign-in is Telegram-only — fast, secure and password-free')}
          </p>
        </motion.div>

        {/* ————— کارت ورود تلگرام ————— */}
        <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15, duration: 0.5 }}>
          <button
            type="button"
            data-testid="tg-login"
            onClick={() => {
              sfx.click();
              setTgOpen(true);
            }}
            className="tg-login-btn mt-7 flex h-[60px] w-full items-center justify-center gap-3 rounded-[24px] text-[16px] font-extrabold transition active:scale-[0.98]"
          >
            <span className="grid h-9 w-9 place-items-center rounded-full bg-white/20">
              <Send size={18} className="-rotate-45" />
            </span>
            {t('ورود با تلگرام', 'Continue with Telegram')}
          </button>
          <div className="mt-2.5 flex items-center justify-center gap-1.5 text-[11px] text-white/45">
            <ShieldCheck size={12} className="text-sky-300" />
            {t('اتصال امن به ربات رسمی', 'Secure link to the official bot')}
            <span dir="ltr" className="font-bold text-sky-200/80">@BombClubBot</span>
            <VerifiedTick size={11} />
          </div>
        </motion.div>

        <div className="mt-6 flex items-center gap-3 text-[11.5px] text-white/40">
          <span className="h-px flex-1 bg-white/12" />
          {t('امنیت ورود', 'Sign-in security')}
          <span className="h-px flex-1 bg-white/12" />
        </div>

        {/* ————— v92: توضیح صادقانهٔ امنیت — ورود مدیریتی دیگر وجود ندارد ————— */}
        <div className="mt-3.5 flex items-start gap-2.5 rounded-[20px] border border-white/10 bg-white/[0.04] p-3.5">
          <ShieldCheck size={16} className="mt-0.5 shrink-0 text-emerald-300" />
          <p className="text-[11.5px] leading-relaxed text-white/55">
            {t(
              'هویت شما با امضای رمزنگاری‌شدهٔ تلگرام (initData) روی سرور اعتبارسنجی می‌شود. پنل مدیریت فقط برای مالک کلاب با شناسهٔ تأییدشدهٔ سرور باز می‌شود و برای سایر کاربران دیده یا قابل دسترس نیست.',
              'Your identity is validated on the server via Telegram’s cryptographic initData signature. The admin panel opens only for the club owner with a server-verified ID — it is neither visible nor reachable for anyone else.',
            )}
          </p>
        </div>

        <p className="mt-6 text-center text-[11px] leading-relaxed text-white/35">
          {t('بمب کلاب · نسخهٔ ۹۸ — بازی سریع آنلاین، بازی‌های آفلاین با کلید خاموش/روشن + دکمهٔ فروشگاه در نوار پایین', 'BombClub · v98 — quick online play, offline games with an on/off switch + a Shop button in the bottom bar')}
        </p>
      </div>

      {/* ————— شیت احراز هویت تلگرام: initData واقعی + fallback صادقانه ————— */}
      <AnimatePresence>{tgOpen && <TelegramAuthSheet key="tg" onClose={() => setTgOpen(false)} t={t} isFa={isFa} />}</AnimatePresence>
    </div>
  );
}

/* ————— شیت ورود واقعی — initData تلگرام سمت سرور اعتبارسنجی می‌شود (v92) —————
   داخل تلگرام: initData امضاشده به POST /api/auth/telegram می‌رود و سرور با
   BOT_TOKENِ محیطی HMAC را می‌سنجد؛ پاسخ جعلی وجود ندارد.
   در مرورگر (بدون تلگرام): پیام صادقانه «تلگرام لازم است» + ورود مهمان محلی
   که حساب واقعی روی سرور می‌سازد (هرگز ادمین نمی‌شود). */
function TelegramAuthSheet({ onClose, t, isFa }: { onClose: () => void; t: (fa: string, en: string) => string; isFa: boolean }) {
  const { login, showToast } = useApp();
  const savedName = (() => {
    try {
      return localStorage.getItem('hokm3d-name') || localStorage.getItem('bombclub-name') || '';
    } catch {
      return '';
    }
  })();
  const [nick, setNick] = useState(savedName);
  const [nickErr, setNickErr] = useState('');
  const [phase, setPhase] = useState<'form' | 'connecting' | 'error'>('form');
  const [step, setStep] = useState(-1);
  const [errText, setErrText] = useState('');
  const timers = useRef<number[]>([]);

  useEffect(() => () => timers.current.forEach((x) => window.clearTimeout(x)), []);

  const steps = isFa ? TG_STEPS_FA : TG_STEPS_EN;

  const NICK_ERR_EN: Record<string, string> = {
    'این شناسه رزرو شده است': 'This username is reserved',
    'نویسه‌های نامرئی مجاز نیست': 'Invisible characters are not allowed',
  };

  const validateNick = (): string | null => {
    const v = nick.trim();
    if (!v) return t('نام کاربری را وارد کنید — بدون نام کاربری نمی‌توانید وارد شوید', 'Enter a username — you cannot join without one');
    const minLen = Math.max(3, Math.min(12, Math.round(tuneNum('secNameMin', 3))));
    if (v.length < minLen || v.length > 14) return t(`نام کاربری باید ${minLen} تا ۱۴ نویسه باشد`, `The username must be ${minLen}–14 characters`);
    if (tuneBool('secNameFilter', true) && findProfanity(v).length > 0) {
      return t('این نام کاربری مناسب کلاب نیست — نام دیگری انتخاب کنید', 'This username is not appropriate for the club — pick another one');
    }
    const r = validateGameId('', v, { blockKnownPlayers: false });
    if (!r.ok) return t(r.error ?? 'نام کاربری نامعتبر است', NICK_ERR_EN[r.error ?? ''] ?? 'This username is not allowed');
    return null;
  };

  /** ورود تلگرامی واقعی — initData امضاشدهٔ تلگرام به سرور می‌رود */
  const connectTelegram = async () => {
    setPhase('connecting');
    setErrText('');
    const initData = telegramInitData();
    if (!initData) {
      /* مرورگر — initData وجود ندارد؛ حالت مهمان محلی صادقانه */
      setStep(steps.length);
      await new Promise((r) => setTimeout(r, 350));
      const err = validateNick();
      if (err) {
        setNickErr(err);
        setPhase('form');
        sfx.illegal();
        return;
      }
      try {
        const nm = nick.trim().slice(0, 14);
        const isLive = await apiProbe();
        if (isLive) {
          /* حساب واقعی روی سرور — هرگز ادمین نمی‌شود */
          const res = await api.authLocal(nm);
          setApiToken(res.token);
          login(res.me.name.slice(0, 14));
          showToast(t('ورود مهمان به سرور کلاب موفق — خوش آمدی', 'Guest session on the club server OK — welcome'));
        } else {
          /* بدون سرور — حالت محلی دستگاه */
          login(nm);
          showToast(t('حالت آفلاین محلی — پیشرفت روی همین دستگاه ذخیره می‌شود', 'Offline local mode — progress stays on this device'));
        }
        sfx.handWin();
        onClose();
      } catch (e) {
        setPhase('error');
        setErrText(e instanceof ApiError && e.status ? t('سرور این نام را نپذیرفت — نام دیگری امتحان کنید', 'The server rejected this name — try another one') : t('اتصال به سرور برقرار نشد — بعداً دوباره تلاش کنید', 'Could not reach the club server — try again later'));
        sfx.illegal();
      }
      return;
    }
    /* داخل تلگرام — مسیر واقعی با اعتبارسنجی سمت سرور */
    try {
      setStep(0);
      const isLive = await apiProbe();
      if (!isLive) throw new Error('offline');
      setStep(1);
      const res = await api.authTelegram(initData);
      setApiToken(res.token);
      setStep(2);
      await new Promise((r) => setTimeout(r, 420));
      sfx.handWin();
      login(res.me.name.slice(0, 14));
      showToast(`${t('ورود تلگرامی واقعی موفق — خوش آمدی', 'Real Telegram sign-in OK — welcome')} ${res.me.name} 👋`);
      onClose();
    } catch (e) {
      setPhase('error');
      const status = e instanceof ApiError ? e.status : 0;
      setErrText(
        status === 401
          ? t('امضای تلگرام تأیید نشد — لطفاً مینی‌اپ را از داخل تلگرام باز کنید', 'Telegram signature rejected — please open the mini-app from inside Telegram')
          : t('اتصال به سرور کلاب برقرار نشد — اینترنت را بررسی و دوباره تلاش کنید', 'Could not reach the club server — check your connection and retry'),
      );
      sfx.illegal();
    }
  };

  const connect = (e?: FormEvent) => {
    e?.preventDefault();
    if (phase !== 'form') return;
    setNickErr('');
    sfx.click();
    connectTelegram();
  };

  const busy = phase === 'connecting';

  return (
    <motion.div
      className="absolute inset-0 z-[70] grid place-items-end bg-black/75 px-3 pb-3 backdrop-blur-md sm:items-center sm:pb-0"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        onClick={(e) => e.stopPropagation()}
        className="tg-sheet w-full rounded-[30px] p-5"
        initial={{ y: 70, opacity: 0, scale: 0.97 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        exit={{ y: 60, opacity: 0, scale: 0.97 }}
        transition={{ type: 'spring', stiffness: 300, damping: 28 }}
        role="dialog"
        aria-label={t('ورود با تلگرام', 'Telegram sign-in')}
      >
        <div className="flex items-center gap-3">
          <span className="tg-plane grid h-12 w-12 shrink-0 place-items-center rounded-2xl text-white">
            <Send size={22} className="-rotate-45" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-[15.5px] font-extrabold">{t('ورود با تلگرام', 'Sign in with Telegram')}</div>
            <div className="flex items-center gap-1 text-[11.5px] text-white/55">
              <span dir="ltr" className="font-bold text-sky-200/85">@BombClubBot</span>
              <VerifiedTick size={11} />
            </div>
          </div>
          <button onClick={onClose} aria-label={t('بستن', 'Close')} className="grid h-9 w-9 place-items-center rounded-full bg-black/50 text-white/80 ring-1 ring-white/15 transition active:scale-90">
            <X size={15} />
          </button>
        </div>

        {/* گام‌های احراز هویت واقعی */}
        <div className="mt-4 space-y-1.5">
          {steps.map((s, i) => (
            <div key={i} className={cn('flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-[11.5px] transition', step >= i ? 'bg-sky-400/10 text-sky-100' : 'text-white/40')}>
              {step > i ? (
                <Check size={13} className="shrink-0 text-emerald-300" />
              ) : step === i && busy ? (
                <span className="h-3.5 w-3.5 shrink-0 rounded-full border-2 border-sky-300 border-t-transparent motion-safe:animate-spin" />
              ) : (
                <span className="h-3.5 w-3.5 shrink-0 rounded-full border border-white/20" />
              )}
              <span className="leading-snug">{s}</span>
            </div>
          ))}
        </div>

        {!telegramInitData() && phase !== 'error' && (
          <div className="mt-3.5 flex items-start gap-2 rounded-xl border border-amber-300/25 bg-amber-400/10 px-3 py-2.5">
            <ShieldAlert size={14} className="mt-0.5 shrink-0 text-amber-200" />
            <p className="text-[10.5px] leading-relaxed text-amber-100/85">
              {t(
                'شما در مرورگر هستید، نه تلگرام؛ ورود تلگرامی فقط داخل مینی‌اپ ممکن است. با فرم زیر می‌توانید به‌عنوان مهمان محلی وارد شوید — حسابی واقعی روی سرور کلاب می‌سازد (بدون دسترسی مدیریتی).',
                'You are in a browser, not Telegram; Telegram sign-in works only inside the mini-app. You can still join as a local guest below — it creates a real account on the club server (with no admin access).',
              )}
            </p>
          </div>
        )}

        {phase === 'error' && (
          <div className="mt-3.5 flex items-start gap-2 rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2.5">
            <WifiOff size={14} className="mt-0.5 shrink-0 text-rose-300" />
            <p className="text-[10.5px] leading-relaxed text-rose-100/90">{errText}</p>
          </div>
        )}

        {phase !== 'connecting' ? (
          <form id="auth-form" onSubmit={connect} noValidate className="mt-4 space-y-3.5">
            <Field
              label={telegramInitData() ? t('نام کاربری شما — از تلگرام خوانده می‌شود (اختیاری)', 'Your username — read from Telegram (optional)') : t('نام کاربری مهمان (الزامی) — با همین نام در کلاب دیده می‌شوید', 'Guest username (required) — the club sees you by it')}
              placeholder={t('مثلاً: آرش_۷۷', 'e.g. Arash_77')}
              maxLength={14}
              value={nick}
              error={nickErr || undefined}
              data-testid="auth-nick"
              onChange={(e) => {
                setNick(e.target.value);
                if (nickErr) setNickErr('');
              }}
            />
            <button type="submit" data-testid="tg-confirm" className="tg-login-btn flex h-[54px] w-full items-center justify-center gap-2 rounded-[22px] text-[15px] font-extrabold transition active:scale-[0.98]">
              <Send size={16} className="-rotate-45" />
              {t('ورود به کلاب', 'Enter the club')}
            </button>
            <p className="text-center text-[10.5px] leading-relaxed text-white/40">
              {t('با ورود، قوانین بمب کلاب را می‌پذیرید. اعتبارسنجی هویت سمت سرور انجام می‌شود؛ توکن ربات هرگز در مرورگر قرار نمی‌گیرد.', 'By entering you accept the BombClub rules. Identity validation happens server-side; the bot token never reaches the browser.')}
              <span className="mt-1 block text-[10px] font-bold text-emerald-300/85">
                {t('🔐 شناسهٔ تلگرام شما محرمانه می‌ماند — در کلاب فقط «شناسهٔ بازی» شما دیده می‌شود.', '🔐 Your Telegram ID stays private — only your game ID is visible in the club.')}
              </span>
            </p>
          </form>
        ) : (
          <div className="mt-4 flex h-[132px] items-center justify-center">
            <Spinner />
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}
