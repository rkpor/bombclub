import { useCallback, useEffect, useRef, useState } from 'react';
import { IMG } from '@/lib/assets';
import { sfx } from '@/game/sound';
import { burstConfetti } from './fx';

/* v63 — لودینگ جهانی صفحهٔ اول بمب کلاب
   پورت وفادار از طراحی «bombclub-multi-game-loading-design» که کاربر فرستاد —
   جهان سه‌بعدی بازی‌ها (توپ فوتبال، ورق‌های پاسور، تخته‌نرد و حباب‌های گفت‌وگو)،
   هالهٔ محو، مدار خارجی، جرقه‌ها و کف شبکه‌ای + پیام‌های فارسی پیشرفت، نوار
   پیشرفت با نوک طلایی، دکمهٔ «ورود به بمب کلاب» و صحنهٔ خوش‌آمد.
   فقط و فقط صفحهٔ اول (قبل از فرم ورود)؛ یک‌بار به‌ازای هر دستگاه دیده می‌شود
   (کلید bombclub-world-boot-seen) و با ?boot=0 می‌توان از آن عبور کرد. */

const LOAD_DURATION = 7000; /* نسخهٔ دموی ۱۰.۵ ثانیه بود — برای اپ جمع‌وجورتر شد */
const LOAD_DURATION_REDUCED = 2400;

const WORLD_BOOT_KEY = 'bombclub-world-boot-seen';

/** آیا لودینگ جهانی باید نشان داده شود؟ با ?boot=0 یا کلید دیده‌شده رد می‌شود. */
export function needsWorldBoot(): boolean {
  try {
    if (typeof window === 'undefined') return false;
    if (window.location.search.includes('boot=0')) return false;
    return window.localStorage.getItem(WORLD_BOOT_KEY) !== '1';
  } catch {
    /* حافظهٔ مسدود — بدون لودینگ مستقیم به فرم (اولویت با پایداری است) */
    return false;
  }
}

function markWorldBootSeen() {
  try {
    window.localStorage.setItem(WORLD_BOOT_KEY, '1');
  } catch {
    /* noop */
  }
}

function ClubMark({ large = false }: { large?: boolean }) {
  return (
    <svg className={large ? 'mwl-mark mwl-mark-lg' : 'mwl-mark'} viewBox="0 0 52 52" fill="none" aria-hidden="true">
      <path
        d="M10.5 7.5h31v10.1a8.4 8.4 0 0 0 0 16.8v10.1h-31V34.4a8.4 8.4 0 0 0 0-16.8V7.5Z"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <path
        d="M18.5 32V20l7.5 8 7.5-8v12"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M19 12H5m0 0 6-6m-6 6 6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function getLoadingMessage(progress: number) {
  if (progress < 28) return 'در حال روشن کردن زمین بازی';
  if (progress < 56) return 'میزهای بازی چیده می‌شوند';
  if (progress < 82) return 'در حال وصل کردن دوستانت';
  if (progress < 100) return 'آخرین جزئیات در حال آماده‌سازی';
  return 'دنیای تو آماده است';
}

type Stage = 'loading' | 'ready' | 'arrival';

export default function WorldLoading({ onEnter }: { onEnter: () => void }) {
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState<Stage>('loading');
  const tiltRef = useRef<HTMLDivElement>(null);
  const doneRef = useRef(false);

  /* ————— شبیه‌سازی بارگذاری با rAF و چرخ یکنواخت ————— */
  useEffect(() => {
    let frame = 0;
    let startedAt: number | undefined;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const duration = reducedMotion ? LOAD_DURATION_REDUCED : LOAD_DURATION;

    const tick = (time: number) => {
      if (startedAt === undefined) startedAt = time;
      const elapsed = Math.min((time - startedAt) / duration, 1);
      const eased = 1 - Math.pow(1 - elapsed, 2.1);
      const p = Math.min(100, Math.round(eased * 100));
      setProgress(p);
      if (elapsed < 1) {
        frame = window.requestAnimationFrame(tick);
      } else if (!doneRef.current) {
        doneRef.current = true;
        setStage('ready');
        sfx.handWin();
        burstConfetti(['#f5d18a', '#e1a7db', '#ae67ed', '#794aee', '#ffe1a5']);
      }
    };

    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, []);

  /* ————— تیلت سه‌بعدی هنر با حرکت موس (فقط دسکتاپ) ————— */
  const handlePointerMove = useCallback((event: React.PointerEvent<HTMLElement>) => {
    if (event.pointerType !== 'mouse' || !tiltRef.current) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width - 0.5;
    const y = (event.clientY - bounds.top) / bounds.height - 0.5;
    tiltRef.current.style.setProperty('--tilt-y', `${(x * 6).toFixed(2)}deg`);
    tiltRef.current.style.setProperty('--tilt-x', `${(-y * 5).toFixed(2)}deg`);
  }, []);

  const handlePointerLeave = useCallback(() => {
    tiltRef.current?.style.setProperty('--tilt-y', '0deg');
    tiltRef.current?.style.setProperty('--tilt-x', '0deg');
  }, []);

  const handleSkip = useCallback(() => {
    sfx.click();
    markWorldBootSeen();
    onEnter();
  }, [onEnter]);

  const handleEnter = useCallback(() => {
    sfx.click();
    setStage('arrival');
  }, []);

  const handleContinue = useCallback(() => {
    sfx.click();
    markWorldBootSeen();
    onEnter();
  }, [onEnter]);

  const ready = stage !== 'loading';
  const arrival = stage === 'arrival';

  return (
    <div className="mwl-shell" data-mwl-root data-ldc-root dir="rtl">
      <div className="mwl-ambient" aria-hidden="true" />
      <div className="mwl-floor" aria-hidden="true" />

      <header className="mwl-header">
        <div className="mwl-brand" aria-label="BombClub">
          <ClubMark />
          <span className="mwl-wordmark" dir="ltr">
            BOMB<span>CLUB</span>
          </span>
        </div>
        <div className="mwl-status" aria-live="polite">
          <span className="mwl-light" aria-hidden="true" />
          <span>{stage === 'loading' ? 'یک دنیای تازه در راه است' : 'جهان بازی آماده است'}</span>
          <button type="button" className="mwl-skip" data-mwl-skip onClick={handleSkip}>
            رد کردن
          </button>
        </div>
      </header>

      <main className="mwl-hero" onPointerMove={handlePointerMove} onPointerLeave={handlePointerLeave}>
        <div className="mwl-copy">
          <span className="mwl-eyebrow" dir="ltr">
            A NEW DIMENSION OF PLAY
          </span>
          <h1>بمب کلاب</h1>
          <p>فوتبال، پاسور، تخته‌نرد و چت‌روم؛ همه در یک دنیای تازه.</p>
        </div>

        <div className="mwl-field">
          <div className="mwl-halo" aria-hidden="true" />
          <div className="mwl-orbit" aria-hidden="true" />
          <div className="mwl-float">
            <div className="mwl-tilt" ref={tiltRef}>
              <img
                className="mwl-art"
                src={IMG.worldLoading}
                alt="توپ فوتبال، ورق‌های پاسور، تخته‌نرد و حباب‌های گفت‌وگو در جهان سه‌بعدی بمب کلاب"
                draggable={false}
              />
            </div>
          </div>
          <span className="mwl-spark mwl-spark-1" aria-hidden="true" />
          <span className="mwl-spark mwl-spark-2" aria-hidden="true" />
          <span className="mwl-spark mwl-spark-3" aria-hidden="true" />
          <span className="mwl-spark mwl-spark-4" aria-hidden="true" />
        </div>
      </main>

      <footer className="mwl-footer">
        <div className="mwl-footer-in">
          <div className="mwl-info" aria-live="polite">
            <span className="mwl-msg">
              <span className="mwl-dot" aria-hidden="true" />
              {getLoadingMessage(progress)}
            </span>
            <span className="mwl-pct" dir="ltr">
              {String(progress).padStart(2, '0')}
              <span>%</span>
            </span>
          </div>

          <div
            className="mwl-track"
            role="progressbar"
            aria-label="پیشرفت بارگذاری بمب کلاب"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
          >
            <div className="mwl-fill" style={{ width: `${progress}%` }}>
              <span className="mwl-tip" />
            </div>
          </div>

          <div className="mwl-action">
            {ready ? (
              <button className="mwl-enter" type="button" data-mwl-enter onClick={handleEnter}>
                ورود به بمب کلاب <ArrowIcon />
              </button>
            ) : (
              <span className="mwl-caption">چند لحظه تا شروع یک تجربه متفاوت</span>
            )}
          </div>
        </div>
        <span className="mwl-sign" dir="ltr">
          PLAY TOGETHER. STAY CONNECTED.
        </span>
      </footer>

      <div className={`mwl-arrival${arrival ? ' mwl-arrival-on' : ''}`} role="dialog" aria-label="به بمب کلاب خوش آمدی" aria-hidden={!arrival}>
        <div className="mwl-arrival-glow" aria-hidden="true" />
        <ClubMark large />
        <span className="mwl-arrival-eyebrow" dir="ltr">
          WELCOME TO BOMB CLUB
        </span>
        <h2>بازی از اینجا شروع می‌شه.</h2>
        <p>به بمب کلاب خوش اومدی؛ یک دنیا بازی و گفت‌وگو منتظر توست.</p>
        <button className="mwl-continue" type="button" data-mwl-continue onClick={handleContinue} tabIndex={arrival ? 0 : -1}>
          ورود به کلوب <ArrowIcon />
        </button>
      </div>
    </div>
  );
}
