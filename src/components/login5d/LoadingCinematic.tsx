import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ShieldCheck, Trophy, Spade, Dices, MessagesSquare, Sparkles, Check,
  Users, Zap, Lightbulb, Volume2, VolumeX, Gamepad2, ChevronLeft, Gift, Crown,
} from 'lucide-react';
import OrbitLoader from './OrbitLoader';
import ParticleField from './ParticleField';
import { toFa, formatNumFa, burstConfetti } from './fx';
import { sfx } from '@/game/sound';

/* v49 — صفحهٔ ورود سینمایی ۵ بعدی بمب کلاب
   پورت وفادار از طراحی حرفه‌ای «bombclub-professional-loading-design» — فقط و فقط صفحهٔ ورود.
   بارگذاری واقعی‌نما با شش مرحله، مدار بازی‌های کلاب، ترفند حرفه‌ای‌ها، چت زنده و نبض کلوب.
   پس از ۱۰۰٪ دکمهٔ «ورود به بمب کلاب» ظاهر می‌شود و به فرم ورود خود اپ می‌رسیم. */

const STAGE_AT = [0, 16, 36, 56, 76, 90];

const STAGES = [
  { label: 'برقراری اتصال امن به سرور', icon: ShieldCheck, color: '#22d3ee' },
  { label: 'ورود به استادیوم فوتبال انگشتی', icon: Trophy, color: '#4ade80' },
  { label: 'چیدن میزهای حکم و پاسور', icon: Spade, color: '#fb7185' },
  { label: 'آماده‌سازی تخته‌نرد حرفه‌ای', icon: Dices, color: '#fbbf24' },
  { label: 'اتصال به چت‌روم باشگاه', icon: MessagesSquare, color: '#a78bfa' },
  { label: 'نهایی‌سازی تجربهٔ ۵بعدی', icon: Sparkles, color: '#facc15' },
];

const STAGE_SHORT = ['سرور', 'فوتبال', 'حکم', 'نرد', 'چت', 'نهایی'];

const TIPS = [
  { t: 'در حکم، شمارش خال‌های سوخته کلید برد است — همیشه سور را زیر نظر بگیر!', tag: 'حکم ♠️' },
  { t: 'در تخته‌نرد، گرفتن لنگر در خانهٔ ۵ حریف را کاملاً فلج می‌کند.', tag: 'تخته‌نرد 🎲' },
  { t: 'در فوتبال انگشتی، شوت‌های زاویه‌دار از کنرها بیشترین شانس گل را دارند.', tag: 'فوتبال ⚽' },
  { t: 'هر شب ساعت ۲۲ تورنمنت طلایی کلاب با جایزهٔ نقدی برگزار می‌شود.', tag: 'تورنمنت 🏆' },
  { t: 'با دعوت هر دوست، ۵۰۰ سکهٔ طلایی بمب هدیه بگیر و VIP شو!', tag: 'جایزه 🎁' },
];

type ChatMsg = { user: string; avatar: string; color: string; text: string; time: string };

const CHAT_SCRIPT: ChatMsg[] = [
  { user: 'آرش ⚡', avatar: 'آ', color: '#4ade80', text: 'کسی برای حکم ۴نفره هست؟ ♠️', time: '۲۱:۳۱' },
  { user: 'سارا', avatar: 'س', color: '#f472b6', text: 'من اومدم! یه دست بزنیم 😍', time: '۲۱:۳۱' },
  { user: 'مهرداد', avatar: 'م', color: '#fbbf24', text: 'تخته‌نرد؟ ریتینگم ۲۱۰۰ـه، حریف می‌طلبم 🎲🔥', time: '۲۱:۳۲' },
  { user: 'نگار', avatar: 'ن', color: '#22d3ee', text: 'فوتبال انگشتی این هفته جایزه‌ش ۵ میلیونه! ⚽💰', time: '۲۱:۳۲' },
  { user: 'مدیر کلوب 👑', avatar: '👑', color: '#facc15', text: '🏆 تورنمنت طلایی امشب ساعت ۲۲ شروع میشه — ثبت‌نام بازه!', time: '۲۱:۳۳' },
  { user: 'امیر', avatar: 'ا', color: '#a78bfa', text: 'من ثبت‌نام کردم، کی پایه‌ست؟ 🙋‍♂️', time: '۲۱:۳۳' },
];

export default function LoadingCinematic({ onEnter }: { onEnter: () => void }) {
  const [progress, setProgress] = useState(0);
  const [complete, setComplete] = useState(false);
  const [online, setOnline] = useState(12847);
  const [tables] = useState(834);
  const [tip, setTip] = useState(0);
  const [chatCount, setChatCount] = useState(0);
  const [sound, setSound] = useState(() => !sfx.isMuted());
  const [parallax, setParallax] = useState({ x: 0, y: 0 });
  const doneRef = useRef(false);

  const stage = STAGE_AT.reduce((acc, t, i) => (progress >= t ? i : acc), 0);

  /* ————— شبیه‌سازی بارگذاری: استارت سریع، کندی واقعی نزدیک ۷۲ و ۹۴ ————— */
  useEffect(() => {
    if (complete) return;
    const iv = setInterval(() => {
      setProgress((p) => {
        if (p >= 100) return 100;
        let step = 0.6 + Math.random() * 1.6;
        if (p > 68 && p < 78) step *= 0.35;
        if (p > 90 && p < 98) step *= 0.4;
        return Math.min(100, p + step);
      });
    }, 90);
    return () => clearInterval(iv);
  }, [complete]);

  /* ————— اتمام: فنفار + کانفتی ————— */
  useEffect(() => {
    if (progress >= 100 && !doneRef.current) {
      doneRef.current = true;
      const tm = window.setTimeout(() => {
        setComplete(true);
        sfx.handWin();
        burstConfetti();
      }, 350);
      return () => window.clearTimeout(tm);
    }
  }, [progress]);

  /* ————— تایمرهای زندهٔ محیطی ————— */
  useEffect(() => {
    const t1 = setInterval(() => setTip((t) => t + 1), 3200);
    const t2 = setInterval(() => setChatCount((c) => Math.min(c + 1, CHAT_SCRIPT.length)), 1450);
    const t3 = setInterval(() => setOnline((o) => Math.max(12000, o + Math.floor(Math.random() * 41) - 18)), 1600);
    return () => { clearInterval(t1); clearInterval(t2); clearInterval(t3); };
  }, []);

  /* ————— پارالاکس ————— */
  useEffect(() => {
    const onMove = (e: MouseEvent | TouchEvent) => {
      const cx = window.innerWidth / 2, cy = window.innerHeight / 2;
      let x = 0, y = 0;
      if ('touches' in e && e.touches[0]) { x = e.touches[0].clientX; y = e.touches[0].clientY; }
      else if ('clientX' in e) { x = e.clientX; y = e.clientY; }
      setParallax({ x: (x - cx) / cx, y: (y - cy) / cy });
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('touchmove', onMove, { passive: true });
    return () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('touchmove', onMove); };
  }, []);

  const handleEnter = useCallback(() => {
    sfx.click();
    burstConfetti(['#facc15', '#fde047', '#8b5cf6', '#22d3ee', '#f472b6']);
    onEnter();
  }, [onEnter]);

  const handleSkip = useCallback(() => {
    sfx.click();
    onEnter();
  }, [onEnter]);

  const toggleSound = useCallback(() => {
    const mutedNow = sfx.toggleMuted();
    setSound(!mutedNow);
    if (!mutedNow) sfx.click();
  }, []);

  const visibleChat = useMemo(() => CHAT_SCRIPT.slice(0, chatCount), [chatCount]);
  const StageIcon = STAGES[Math.min(stage, STAGES.length - 1)].icon;
  const stageColor = STAGES[Math.min(stage, STAGES.length - 1)].color;

  return (
    <div data-ldc-root className="ldc-noise relative h-full w-full overflow-hidden bg-[#070314]">
      {/* ===== پس‌زمینه ===== */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0" style={{ background: 'radial-gradient(120% 90% at 50% 0%, #2a1060 0%, #150833 34%, #070314 62%, #03010c 100%)' }} />
        {/* شفق‌ها */}
        <div className="absolute -top-24 right-[8%] h-[420px] w-[420px] rounded-full opacity-50 blur-[110px]"
          style={{ background: 'radial-gradient(circle,#7c3aed,transparent 70%)', animation: 'ldc-aurora-a 9s ease-in-out infinite', transform: `translate(${parallax.x * -30}px, ${parallax.y * -20}px)` }} />
        <div className="absolute left-[4%] top-[22%] h-[380px] w-[380px] rounded-full opacity-40 blur-[110px]"
          style={{ background: 'radial-gradient(circle,#db2777,transparent 70%)', animation: 'ldc-aurora-b 11s ease-in-out infinite', transform: `translate(${parallax.x * 34}px, ${parallax.y * 22}px)` }} />
        <div className="absolute bottom-[6%] right-[22%] h-[340px] w-[520px] rounded-full opacity-30 blur-[120px]"
          style={{ background: 'radial-gradient(circle,#0ea5e9,transparent 70%)', animation: 'ldc-aurora-a 13s ease-in-out infinite' }} />
        <div className="absolute left-1/2 top-[38%] h-[300px] w-[560px] -translate-x-1/2 rounded-full opacity-25 blur-[100px]"
          style={{ background: 'radial-gradient(circle,#facc15,transparent 70%)' }} />
        {/* نورهای استادیوم */}
        <div className="absolute -top-10 right-[12%] h-[480px] w-[130px] origin-top opacity-25 blur-2xl"
          style={{ background: 'linear-gradient(180deg, rgba(250,204,21,.7), transparent)', transform: 'rotate(18deg)', animation: 'ldc-beam-sway 7s ease-in-out infinite' }} />
        <div className="absolute -top-10 left-[12%] h-[480px] w-[130px] origin-top opacity-25 blur-2xl"
          style={{ background: 'linear-gradient(180deg, rgba(34,211,238,.7), transparent)', transform: 'rotate(-18deg)', animation: 'ldc-beam-sway 8s ease-in-out infinite reverse' }} />
        {/* ذرات */}
        <ParticleField parallax={parallax} />
        {/* کف شبکه‌ای */}
        <div className="ldc-grid-floor absolute inset-x-[-40%] bottom-[-8%] h-[46%] opacity-60" />
        <div className="absolute inset-x-0 bottom-0 h-[42%] bg-gradient-to-t from-[#03010c] via-transparent to-transparent" />
        {/* وینیت */}
        <div className="absolute inset-0" style={{ background: 'radial-gradient(90% 70% at 50% 45%, transparent 55%, rgba(3,1,12,.75) 100%)' }} />
      </div>

      {/* ===== محتوای اسکرول‌شونده ===== */}
      <div className="no-scrollbar absolute inset-0 overflow-y-auto">
        <div className="relative z-10 mx-auto flex min-h-full w-full max-w-6xl flex-col px-4 pb-6 pt-4 sm:px-6" style={{ paddingBottom: 'max(28px, env(safe-area-inset-bottom))' }}>
          {/* نوار بالا */}
          <header className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="ldc-font-display flex h-10 w-10 items-center justify-center rounded-xl text-lg font-black text-[#1a0b00]"
                style={{ background: 'linear-gradient(150deg,#fde047,#f59e0b)', boxShadow: '0 0 24px rgba(250,204,21,.5)' }}>B</div>
              <div className="leading-tight">
                <div className="ldc-font-display text-[13px] font-extrabold tracking-[.22em] text-white" dir="ltr">BOMB CLUB</div>
                <div className="text-[11px] font-semibold text-white/50">نسخه {toFa('4.9.0')} • فصل طلایی 🏆</div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="ldc-glass flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-bold">
                <span className="relative flex h-2 w-2">
                  <span className="absolute h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                </span>
                <Users size={13} className="text-emerald-300" />
                <span className="text-white/90">{formatNumFa(online)}</span>
                <span className="hidden text-white/50 sm:inline">آنلاین</span>
              </div>
              <button onClick={toggleSound} aria-label="صدا" className="ldc-glass flex h-9 w-9 items-center justify-center rounded-full text-white/70 transition hover:text-amber-300">
                {sound ? <Volume2 size={16} /> : <VolumeX size={16} />}
              </button>
              <button onClick={handleSkip} className="ldc-glass flex h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-3 text-[11px] font-bold text-white/60 transition hover:text-amber-300 active:scale-95">
                <Zap size={12} className="text-amber-300/80" />
                رد کردن
              </button>
            </div>
          </header>

          {/* مرکز */}
          <main className="flex flex-1 flex-col items-center">
            <div className="mt-6 w-full" style={{ transform: `translate(${parallax.x * -10}px, ${parallax.y * -8}px)` }}>
              <OrbitLoader progress={progress} complete={complete} />
            </div>

            {/* برند */}
            <div className="mt-6 text-center">
              <div className="mb-1 flex items-center justify-center gap-2 text-[11px] font-bold tracking-[.3em] text-amber-300/90" dir="ltr">
                <span className="h-px w-8 bg-gradient-to-r from-transparent to-amber-400/70" />
                <span className="ldc-font-display">5D GAMING UNIVERSE</span>
                <span className="h-px w-8 bg-gradient-to-l from-transparent to-amber-400/70" />
              </div>
              <h1 className="ldc-text-gold-grad font-black leading-[1.15]" style={{ fontSize: 'clamp(44px, 9vw, 84px)', filter: 'drop-shadow(0 6px 30px rgba(250,204,21,.25))' }}>
                بمب کلاب
              </h1>
              <p className="mt-1 text-[13px] font-semibold text-white/55 sm:text-base">کلوب مینی‌گیم‌های حرفه‌ای • حکم ♠️ تخته‌نرد 🎲 فوتبال انگشتی ⚽ چت‌روم 💬</p>
            </div>

            {/* بلوک پیشرفت */}
            <div className="mt-5 w-full max-w-xl">
              {/* ردیف مرحله */}
              <div className="mb-2.5 flex items-center justify-between text-[13px]">
                <div className="flex items-center gap-2 font-bold text-white/85">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg"
                    style={{ background: `${stageColor}1f`, border: `1px solid ${stageColor}55`, boxShadow: `0 0 14px ${stageColor}44` }}>
                    {complete ? <Check size={15} className="text-emerald-300" /> : <StageIcon size={15} style={{ color: stageColor }} />}
                  </span>
                  <span key={stage} style={{ animation: 'ldc-chat-in .4s ease' }}>
                    {complete ? '✨ همه‌چیز آماده‌ست، خوش اومدی به کلوب!' : `${STAGES[Math.min(stage, 5)].label}...`}
                  </span>
                </div>
                <div className="ldc-font-num text-sm font-bold text-white/70" dir="ltr">{Math.floor(progress)}%</div>
              </div>

              {/* نوار پیشرفت */}
              <div className="relative h-[16px] overflow-hidden rounded-full border border-white/10 bg-white/[0.06] shadow-inner backdrop-blur">
                <div className="ldc-progress-glow absolute inset-y-0 right-0 rounded-full transition-[width] duration-200"
                  style={{
                    width: `${progress}%`,
                    background: complete
                      ? 'linear-gradient(90deg,#fbbf24,#fde047,#fbbf24)'
                      : 'linear-gradient(90deg,#22d3ee,#8b5cf6 35%,#ec4899 65%,#facc15)',
                  }}>
                  <div className="absolute inset-0 overflow-hidden rounded-full">
                    <div className="absolute inset-y-0 w-16 bg-gradient-to-r from-transparent via-white/70 to-transparent" style={{ animation: 'ldc-bar-shine 1.4s linear infinite' }} />
                  </div>
                </div>
                {/* توپ جلوبرنده */}
                <div className="absolute top-1/2 -translate-y-1/2 transition-[right] duration-200"
                  style={{ right: `calc(${progress}% - 13px)` }}>
                  <div className="flex h-[26px] w-[26px] items-center justify-center rounded-full border-2 border-white/80 bg-[#0a0618] text-sm shadow-lg"
                    style={{ boxShadow: '0 0 16px rgba(250,204,21,.8)' }}>⚽</div>
                </div>
              </div>

              {/* شش گام */}
              <div className="mt-3 flex items-center justify-between" dir="rtl">
                {STAGES.map((s, i) => {
                  const done = progress >= ((i + 1) / STAGES.length) * 100 - 4;
                  const active = i === Math.min(stage, 5) && !complete;
                  return (
                    <div key={i} className="flex flex-col items-center gap-1">
                      <div className="flex h-8 w-8 items-center justify-center rounded-xl border text-sm transition-all duration-300"
                        style={{
                          background: done ? `${s.color}28` : 'rgba(255,255,255,.04)',
                          borderColor: done ? `${s.color}88` : active ? `${s.color}55` : 'rgba(255,255,255,.1)',
                          boxShadow: done ? `0 0 14px ${s.color}55` : active ? `0 0 10px ${s.color}33` : 'none',
                          transform: active ? 'scale(1.12)' : 'scale(1)',
                        }}>
                        {done ? <Check size={14} style={{ color: s.color }} /> : <s.icon size={14} className="text-white/40" />}
                      </div>
                      <span className="hidden text-[10px] font-bold sm:block" style={{ color: done ? s.color : 'rgba(255,255,255,.3)' }}>
                        {STAGE_SHORT[i]}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* دکمهٔ ورود */}
              <div className="mt-5 flex justify-center" style={{ minHeight: 62 }}>
                {complete ? (
                  <button onClick={handleEnter} className="group relative overflow-hidden rounded-2xl px-10 py-4 text-lg font-black text-[#1a0b00] transition-transform hover:scale-[1.03] active:scale-95"
                    style={{ background: 'linear-gradient(135deg,#fef08a,#facc15 40%,#f59e0b 75%,#fbbf24)', boxShadow: '0 0 40px rgba(250,204,21,.55), 0 14px 40px rgba(0,0,0,.5)', animation: 'ldc-pop-in .5s ease' }}>
                    <span className="pointer-events-none absolute inset-y-0 w-12 bg-white/50 blur-md" style={{ animation: 'ldc-bar-shine 1.6s linear infinite' }} />
                    <span className="relative flex items-center gap-2">
                      <Gamepad2 size={22} strokeWidth={2.5} />
                      ورود به بمب کلاب
                      <ChevronLeft size={22} strokeWidth={3} className="transition-transform group-hover:-translate-x-1" />
                    </span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2 text-xs font-bold text-white/35">
                    <Zap size={13} className="animate-pulse text-amber-300/70" />
                    در حال آماده‌سازی میزهای بازی — لطفاً کمی صبر کن...
                  </div>
                )}
              </div>
            </div>

            {/* پنل‌های پایین */}
            <div className="mt-4 grid w-full gap-3 pb-2 lg:grid-cols-3">
              {/* ترفند */}
              <div data-ldc-panel="tip" className="ldc-glass relative overflow-hidden rounded-2xl p-4">
                <div className="absolute -left-6 -top-6 h-20 w-20 rounded-full bg-amber-400/20 blur-2xl" />
                <div className="flex items-center gap-2 text-[12px] font-black text-amber-300">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-400/15"><Lightbulb size={15} /></span>
                  ترفند حرفه‌ای‌ها
                  <span className="mr-auto rounded-full bg-amber-400/10 px-2.5 py-0.5 text-[10px] text-amber-200/80">{TIPS[tip % TIPS.length].tag}</span>
                </div>
                <p key={tip} className="mt-2 min-h-[44px] text-[13px] font-medium leading-6 text-white/75" style={{ animation: 'ldc-chat-in .5s ease' }}>
                  {TIPS[tip % TIPS.length].t}
                </p>
                <div className="mt-2 flex gap-1.5" dir="ltr">
                  {TIPS.map((_, i) => (
                    <span key={i} className="h-1 rounded-full transition-all" style={{ width: i === tip % TIPS.length ? 22 : 8, background: i === tip % TIPS.length ? '#facc15' : 'rgba(255,255,255,.15)' }} />
                  ))}
                </div>
              </div>

              {/* چت زنده */}
              <div data-ldc-panel="chat" className="ldc-glass relative overflow-hidden rounded-2xl p-4">
                <div className="absolute -right-6 -top-6 h-20 w-20 rounded-full bg-cyan-400/20 blur-2xl" />
                <div className="flex items-center gap-2 text-[12px] font-black text-cyan-300">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-cyan-400/15"><MessagesSquare size={15} /></span>
                  چت‌روم زنده
                  <span className="mr-auto flex items-center gap-1.5 rounded-full bg-emerald-400/10 px-2.5 py-0.5 text-[10px] text-emerald-300">
                    <span className="relative flex h-1.5 w-1.5"><span className="absolute h-full w-full animate-ping rounded-full bg-emerald-400" /><span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /></span>
                    LIVE
                  </span>
                </div>
                <div className="mt-2 flex h-[76px] flex-col justify-end gap-1 overflow-hidden">
                  {visibleChat.slice(-3).map((m, i) => (
                    <div key={`${m.time}-${i}`} className="flex items-center gap-2 text-[12px]" style={{ animation: 'ldc-chat-in .45s ease' }}>
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-black text-black" style={{ background: m.color }}>{m.avatar}</span>
                      <span className="font-bold" style={{ color: m.color }}>{m.user}:</span>
                      <span className="truncate text-white/75">{m.text}</span>
                    </div>
                  ))}
                  {visibleChat.length === 0 && <div className="text-[12px] text-white/35">در حال اتصال به چت‌روم...</div>}
                </div>
              </div>

              {/* نبض کلوب */}
              <div data-ldc-panel="stats" className="ldc-glass relative overflow-hidden rounded-2xl p-4">
                <div className="absolute -left-6 -top-6 h-20 w-20 rounded-full bg-purple-500/25 blur-2xl" />
                <div className="flex items-center gap-2 text-[12px] font-black text-purple-300">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-purple-400/15"><Crown size={15} /></span>
                  نبض زنده کلوب
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2 text-center">
                  {[
                    { v: formatNumFa(online), l: 'بازیکن آنلاین', c: '#4ade80' },
                    { v: toFa(tables), l: 'میز فعال', c: '#fbbf24' },
                    { v: toFa('۵'), l: 'دنیای بازی', c: '#22d3ee' },
                  ].map((s, i) => (
                    <div key={i} className="rounded-xl border border-white/10 bg-white/[0.04] px-1 py-2">
                      <div className="text-[15px] font-black" style={{ color: s.c }}>{s.v}</div>
                      <div className="mt-0.5 text-[10px] font-bold text-white/50">{s.l}</div>
                    </div>
                  ))}
                </div>
                <div className="mt-2 flex items-center justify-center gap-1.5 text-[11px] font-bold text-white/45">
                  <Gift size={12} className="text-pink-400" />
                  جایزه امشب: {toFa('۵,۰۰۰,۰۰۰')} تومان 💰
                </div>
              </div>
            </div>
          </main>

          {/* نوار پایین */}
          <footer className="mt-1 flex items-center justify-between border-t border-white/[0.07] pt-3 text-[11px] font-semibold text-white/35">
            <span>© {toFa('2026')} بمب کلاب — ساخته شده با ❤️ برای گیمرهای ایران</span>
            <span className="hidden items-center gap-3 sm:flex" dir="ltr">
              <span className="ldc-font-num tracking-widest">BOMBCLUB.IR</span>
              <span className="flex items-end gap-[3px]" dir="ltr">
                {[0, 1, 2, 3].map((i) => (
                  <span key={i} className="w-[3px] rounded-full bg-gradient-to-t from-purple-500 to-amber-300"
                    style={{ animation: `ldc-equalizer 1s ease-in-out ${i * 0.15}s infinite`, height: 12 }} />
                ))}
              </span>
            </span>
          </footer>
        </div>
      </div>
    </div>
  );
}
