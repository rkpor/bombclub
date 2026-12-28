import { useEffect, useRef, useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { Gift } from 'lucide-react';
import sheet from '@/assets/chest-burst.webp';
import { useApp } from '@/lib/store';
import { useLang } from '@/lib/i18n';
import { sfx } from '@/game/sound';
import { takeFrameGifts, useHonors, frameById, type FrameGift } from '@/game/honors';
import { useAvatarFrames, AVATAR_FRAMES, type AvatarFrameId } from '@/game/frames';
import { FramedAvatar } from '@/ui/kit';

/* ————— v77: صندوقچهٔ هدیهٔ مدیریت — هنر ویدیویی اختصاصی کلاب —————
   شیت اسپرایت ۴۰ فریمی (۸×۵) که از ضبط ویدیویی کاربر برش خورده: صندوق بسته →
   پرتوهای طلایی → انفجار نور → باز شدن با باران سکه. هم برای تأیید اهدای
   ادمین استفاده می‌شود و هم برای «افتتاح هدیه» نزد بازیکن. ————— */

const FRAMES = 40;
const COLS = 8;
const ROWS = 5;
const FPS = 18;
const REVEAL_AT = 25; /* فریم انفجار — کارت هدیه از اینجا پیدا می‌شود */

/* ————— v77: گیت صندوقچه — هر بار فقط یک اورلی صندوق باز است تا اورلی‌ها انباشته نشوند —————
   اهدای چندقابه اول با صندوقچهٔ تأیید ادمین باز می‌شود و بعد از بسته‌شدنش
   صندوقچهٔ دریافتِ بازیکن (پایشگر هدیه) به‌ترتیب باز می‌شود. */
let chestGateCount = 0;
const chestGateSubs = new Set<() => void>();
const notifyChestGate = () => chestGateSubs.forEach((l) => l());
export const chestGateActive = () => chestGateCount > 0;
export function subscribeChestGate(fn: () => void) {
  chestGateSubs.add(fn);
  return () => { chestGateSubs.delete(fn); };
}

export interface ChestGiftSpec {
  title: string;
  subtitle: string;
  reward: ReactNode;
}

function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

function useChestFrame(active: boolean, onBoom: () => void) {
  const [idx, setIdx] = useState(0);
  const boomed = useRef(false);
  useEffect(() => {
    if (!active) return;
    boomed.current = false;
    if (prefersReducedMotion()) {
      setIdx(FRAMES - 1);
      if (!boomed.current) { boomed.current = true; onBoom(); }
      return;
    }
    let raf = 0;
    let start = 0;
    let last = -1;
    const step = (now: number) => {
      if (!start) start = now;
      const f = Math.min(FRAMES - 1, Math.floor(((now - start) / 1000) * FPS));
      if (f !== last) {
        last = f;
        setIdx(f);
        if (f >= REVEAL_AT && !boomed.current) { boomed.current = true; onBoom(); }
      }
      if (f < FRAMES - 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);
  return idx;
}

export function ChestGiftOverlay({ spec, onClose }: { spec: ChestGiftSpec; onClose: () => void }) {
  const { t } = useLang();
  const [open, setOpen] = useState(true);
  /* گیت: با-mount شمارش بالا، با-unmount پایین و خبر */
  useEffect(() => {
    chestGateCount += 1;
    return () => { chestGateCount -= 1; notifyChestGate(); };
  }, []);
  const boom = () => { sfx.coin(); sfx.handWin(); };
  const idx = useChestFrame(open, boom);
  const revealed = idx >= REVEAL_AT;
  const col = idx % COLS;
  const row = Math.floor(idx / COLS);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[120] grid place-items-center bg-black/80 px-6 backdrop-blur-md"
      onClick={() => { setOpen(false); window.setTimeout(onClose, 180); }}
    >
      <div className="relative flex w-full max-w-[320px] flex-col items-center" onClick={(e) => e.stopPropagation()}>
        {/* نور پس‌زمینهٔ صندوق — با انفجار شدت می‌گیرد */}
        <div
          className="pointer-events-none absolute left-1/2 top-16 h-72 w-72 -translate-x-1/2 rounded-full transition-opacity duration-500"
          style={{ background: 'radial-gradient(circle, rgba(250,204,21,.4), transparent 62%)', opacity: revealed ? 0.95 : 0.35 + (idx / FRAMES) * 0.4 }}
        />
        {/* اسپرایت صندوقچه — شیت ۸×۵ */}
        <div
          className="relative h-[168px] w-[232px]"
          style={{
            backgroundImage: `url(${sheet})`,
            backgroundSize: `${COLS * 100}% ${ROWS * 100}%`,
            backgroundPosition: `${(col / (COLS - 1)) * 100}% ${(row / (ROWS - 1)) * 100}%`,
            filter: 'drop-shadow(0 18px 40px rgba(0,0,0,.6))',
          }}
          role="img"
          aria-label={t('صندوقچهٔ هدیهٔ مدیریت کلاب', 'Club management gift chest')}
        />
        {/* کارت هدیه — از لحظهٔ انفجار پیدا می‌شود */}
        {revealed && (
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 240, damping: 20 }}
            className="relative -mt-6 w-full rounded-[26px] border border-amber-300/30 bg-[#1b1430]/95 px-5 pb-5 pt-6 text-center shadow-[0_30px_80px_-20px_rgba(250,204,21,.35)]"
            data-testid="chest-gift-card"
          >
            <div className="mx-auto -mt-16 mb-5 grid place-items-center">{spec.reward}</div>
            <div className="flex items-center justify-center gap-1.5 text-[10px] font-black uppercase tracking-wide text-amber-200/90">
              <Gift size={12} /> {spec.title}
            </div>
            <p className="mt-1.5 text-[13.5px] font-extrabold leading-relaxed text-white/95">{spec.subtitle}</p>
            <button
              type="button"
              onClick={() => { sfx.click(); setOpen(false); window.setTimeout(onClose, 180); }}
              className="mt-4 w-full rounded-2xl bg-linear-to-r from-amber-400 to-yellow-500 py-3 text-[13px] font-black text-[#221a04] shadow-lg transition active:scale-95"
            >
              {t('دریافت کردم ✨', 'Got it ✨')}
            </button>
          </motion.div>
        )}
        {!revealed && (
          <button
            type="button"
            onClick={() => { sfx.click(); setOpen(false); window.setTimeout(onClose, 180); }}
            className="mt-5 rounded-full bg-white/10 px-4 py-1.5 text-[11px] font-bold text-white/60 transition hover:bg-white/15"
          >
            {t('رد کردن', 'Skip')}
          </button>
        )}
      </div>
    </motion.div>
  );
}

/* ————— v77: پایش هدیه‌های قاب بازیکن — صندوقچهٔ باز‌نشده را خودکار باز می‌کند ————— */
export function FrameGiftWatcher() {
  const app = useApp();
  const { t } = useLang();
  const myName = app.name?.trim() || app.user.username;
  const honors = useHonors();
  const avaFrames = useAvatarFrames();
  const [gateT, gateTick] = useState(0);
  const [spec, setSpec] = useState<(ChestGiftSpec & { key: number }) | null>(null);
  const queueRef = useRef<FrameGift[]>([]);
  const keyRef = useRef(1);

  /* صندوقچهٔ دیگری (تأیید ادمین) باز است؟ با بسته‌شدنش دوباره بررسی کن */
  useEffect(() => subscribeChestGate(() => gateTick((v) => v + 1)), []);

  useEffect(() => {
    if (spec || !myName || chestGateActive()) return;
    const gifts = takeFrameGifts(myName);
    if (gifts.length === 0) return;
    const g = gifts[0];
    queueRef.current = gifts.slice(1);
    setSpec({ key: keyRef.current++, ...buildSpec(g) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [honors, avaFrames, myName, spec, gateT]);

  const close = () => {
    setSpec(null);
    const next = queueRef.current.shift();
    if (next) {
      /* هدیهٔ بعدی در صف — با تغییر state دوباره باز می‌شود */
      window.setTimeout(() => setSpec({ key: keyRef.current++, ...buildSpec(next) }), 60);
    }
  };

  const buildSpec = (g: FrameGift): ChestGiftSpec => {
    const reward: ReactNode = g.kind === 'avatar'
      ? <FramedAvatar src={app.avatar.img} hue={app.avatar.hue} size={96} ring frame={g.id as AvatarFrameId} />
      : (() => {
          const f = frameById(g.id);
          return (
            <span className="relative inline-grid h-24 w-24 place-items-center">
              <span className="absolute h-[72%] w-[72%] rounded-full bg-linear-to-br from-violet-400 via-fuchsia-400 to-sky-400" />
              {f && <img src={f.img} alt="" draggable={false} className="relative h-24 w-24 object-contain drop-shadow-[0_0_18px_rgba(250,204,21,.4)]" />}
            </span>
          );
        })();
    return {
      title: t('هدیهٔ مدیریت کلاب', 'Club management gift'),
      subtitle: g.kind === 'avatar'
        ? t(`قاب آواتار «${AVATAR_FRAMES[g.id as AvatarFrameId].fa}» به شما اهدا شد — روی عکس پروفایل شما نشست ✨`, `The “${AVATAR_FRAMES[g.id as AvatarFrameId].en}” avatar frame was granted to you ✨`)
        : t(`قاب اسم «${frameById(g.id)?.fa ?? ''}» به شما اهدا شد — دور نامتان در چت و پروفایل می‌درخشد ✨`, `The “${frameById(g.id)?.en ?? ''}” name frame was granted to you ✨`),
      reward,
    };
  };

  if (!spec) return null;
  return <ChestGiftOverlay key={spec.key} spec={spec} onClose={close} />;
}
