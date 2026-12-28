import { useMemo, type CSSProperties, type InputHTMLAttributes, type ReactNode, type SVGProps } from 'react';
import { AnimatePresence, motion, useDragControls } from 'framer-motion';
import { useLang } from '@/lib/i18n';
import { GameLogo } from '@/components/GameLogo';
import { cn } from '@/utils/cn';
import { AVATAR_FRAMES, type AvatarFrameId } from '@/game/frames'; /* v74: قاب آواتار */

/** Minimal cover descriptor used by GameCover */
export interface CoverGame {
  img?: string;
  pos?: string;
  cover?: { emoji: string; from: string; to: string };
}

/* ---------------- Buttons ---------------- */
export function IconBtn({
  children,
  onClick,
  className,
  badge,
  label,
  size = 40,
  disabled,
}: {
  children: ReactNode;
  onClick?: () => void;
  className?: string;
  badge?: string | number;
  label?: string;
  size?: number;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'chip-dark relative grid shrink-0 place-items-center rounded-full text-white/90 transition hover:text-white active:scale-90 disabled:opacity-40',
        className,
      )}
      style={{ width: size, height: size }}
    >
      {children}
      {badge !== undefined && (
        <span className="absolute -end-0.5 -top-0.5 grid h-[17px] min-w-[17px] place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-bold leading-none text-white ring-2 ring-[#14112b]">
          {badge}
        </span>
      )}
    </button>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <span className={cn('inline-block h-5 w-5 animate-spin rounded-full border-2 border-white/25 border-t-white', className)} />;
}

/* ---------------- Avatar ---------------- */
export function Avatar({ src, hue = 0, size = 40, ring, className }: { src: string; hue?: number; size?: number; ring?: boolean; className?: string }) {
  const img = (
    <img
      src={src}
      alt=""
      draggable={false}
      className="h-full w-full rounded-full object-cover"
      style={hue ? { filter: `hue-rotate(${hue}deg) saturate(1.15)` } : undefined}
    />
  );
  if (!ring) {
    return (
      <div className={cn('shrink-0 overflow-hidden rounded-full', className)} style={{ width: size, height: size }}>
        {img}
      </div>
    );
  }
  return (
    <div className={cn('shrink-0 rounded-full bg-linear-to-br from-violet-400 via-indigo-400 to-sky-400 p-[2px]', className)} style={{ width: size, height: size }}>
      <div className="h-full w-full rounded-full bg-[#120f29] p-[2px]">{img}</div>
    </div>
  );
}

/* ---------------- v74: قاب آواتار — هنر اختصاصی کلاب دور عکس پروفایل ----------------
   حلقهٔ قاب با هندسهٔ سوراخِ خودش روی دایرهٔ آواتار تراز می‌شود؛ بال‌ها/تاج‌ها
   بیرون می‌زنند (pointer-events-none) و درخشش نرم زیر قاب می‌نشیند.

   v85 — فیکس «بهم ریختگی»:
   · frameGeom() هندسهٔ هنر قاب را برمی‌گرداند (ابعاد جعبهٔ هنر + جای دقیق آواتار
     داخل آن) تا هر جایی که قاب سوار می‌شود، فضای بال‌ها در چیدمان رزرو شود و
     هنر دیگر روی نام، نشان‌ها و کاشی‌ها نیفتد.
   · reserve?: وقتی روشن است، جعبهٔ بیرونی به اندازهٔ کل هنر (بال‌ها + ربان)
     بزرگ می‌شود و آواتار دقیقاً روی سوراخ حلقه می‌نشیند — بدون هیچ هم‌پوشانی. */
export interface FrameGeom {
  /** width/height of the full frame-art box */
  w: number;
  h: number;
  /** avatar top-left inside the art box (hole-centered) */
  ax: number;
  ay: number;
}

export function frameGeom(frame: AvatarFrameId | null | undefined, size: number): FrameGeom | null {
  if (!frame || !AVATAR_FRAMES[frame]) return null;
  const m = AVATAR_FRAMES[frame];
  const imgW = (size / m.holeDw) * 1.04;
  const imgH = imgW * m.aspect;
  return { w: imgW, h: imgH, ax: m.holeCx * imgW - size / 2, ay: m.holeCy * imgH - size / 2 };
}

/* v86 — فیکس «وقتی اکانت ViP می‌خرم پروفایل این‌جور می‌شود»: سقفِ سختِ هندسهٔ قاب.
   هنر قاب هرگز اجازه ندارد جعبه‌ای بزرگ‌تر از cap بسازد — اگر هنری بزرگ‌تر شود،
   کل هنر با نسبت ثابت کوچک می‌شود تا سوراخ حلقه همچنان دقیقاً روی آواتار بماند.
   این تابع فقط برای جاهایی که فضای چیدمان محدود است (کارت هویت پروفایل) استفاده
   می‌شود؛ ویترین‌ها و شیت عمومی از frameGeom کامل استفاده می‌کنند. */
export function frameGeomCapped(frame: AvatarFrameId | null | undefined, size: number, cap = 112): FrameGeom | null {
  const g = frameGeom(frame, size);
  if (!g) return null;
  const big = Math.max(g.w, g.h);
  if (big <= cap) return g;
  const k = cap / big;
  const m = AVATAR_FRAMES[frame!];
  const imgW = g.w * k;
  const imgH = g.h * k;
  return { w: imgW, h: imgH, ax: m.holeCx * imgW - size / 2, ay: m.holeCy * imgH - size / 2 };
}

/* v87 — فیکس «بهم ریختگی نوار بالا» (اسکرین‌شات کاربر): هنر قاب در جاهای تنگ
   باید داخل بودجهٔ ارتفاع بنشیند. این تابع با بودجهٔ هنر (پیش‌فرض ۵۶px) بزرگ‌ترین
   آواتاری را برمی‌گرداند که کل هنرِ قاب (حلقه + بال‌ها + ربان) کامل داخل بودجه
   می‌ماند و سوراخ حلقه همچنان دقیقاً روی آواتار است — بدون هیچ سرریز از توپک. */
export function frameSizeForBudget(frame: AvatarFrameId | null | undefined, budget = 56): number {
  if (!frame || !AVATAR_FRAMES[frame]) return 0;
  const m = AVATAR_FRAMES[frame];
  return Math.max(20, Math.floor((budget * m.holeDw) / 1.04));
}

export function FramedAvatar({ src, hue = 0, size = 40, frame, ring, className, reserve }: { src: string; hue?: number; size?: number; frame?: AvatarFrameId | null; ring?: boolean; className?: string; reserve?: boolean }) {
  if (!frame || !AVATAR_FRAMES[frame]) return <Avatar src={src} hue={hue} size={size} ring={ring} className={className} />;
  const m = AVATAR_FRAMES[frame];
  const g = frameGeom(frame, size)!;
  const imgW = g.w;
  const imgH = g.h;
  /* v85: reserve → جعبهٔ بیرونی = کل هنر؛ آواتار روی سوراخ؛ هنر دقیقاً جعبه را پر می‌کند */
  if (reserve) {
    return (
      <div className={cn('relative shrink-0', className)} style={{ width: imgW, height: imgH }}>
        <span className="pointer-events-none absolute rounded-full" aria-hidden style={{ left: g.ax - 3, top: g.ay - 3, width: size + 6, height: size + 6, background: 'radial-gradient(circle, rgba(251,191,36,.28), transparent 70%)' }} />
        <div className="absolute z-[1]" style={{ left: g.ax, top: g.ay, width: size, height: size }}>
          <Avatar src={src} hue={hue} size={size} ring={ring} />
        </div>
        <img
          src={m.img}
          alt=""
          aria-hidden
          draggable={false}
          className="pointer-events-none absolute left-0 top-0 z-[2] select-none"
          style={{ width: imgW, height: imgH, maxWidth: 'none', filter: 'drop-shadow(0 2px 5px rgba(0,0,0,.5))' }}
        />
      </div>
    );
  }
  return (
    <div className={cn('relative shrink-0', className)} style={{ width: size, height: size }}>
      <span className="pointer-events-none absolute z-[1] rounded-full" aria-hidden style={{ inset: -3, background: 'radial-gradient(circle, rgba(251,191,36,.28), transparent 70%)' }} />
      <Avatar src={src} hue={hue} size={size} ring={ring} className="relative z-[1]" />
      <img
        src={m.img}
        alt=""
        aria-hidden
        draggable={false}
        className="pointer-events-none absolute z-[2] select-none"
        style={{
          width: imgW,
          height: imgH,
          maxWidth: 'none', /* preflight tailwind (max-width:100%) قاب را به پهنای رپر می‌clamp و می‌کشاند */
          left: -g.ax,
          top: -g.ay,
          filter: 'drop-shadow(0 2px 5px rgba(0,0,0,.5))',
        }}
      />
    </div>
  );
}

/* ---------------- Purple verified tick (تیک بنفش حساب مدیر) ----------------
   The management-system verified badge shown next to the club admin's name
   everywhere it appears: drawer, profile, top-bar avatar and admin center. */
export function VerifiedTick({ size = 16, className, title = 'حساب مدیر کلاب' }: { size?: number; className?: string; title?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} role="img" aria-label={title} className={cn('inline-block shrink-0 drop-shadow-[0_0_6px_rgba(139,92,246,.8)]', className)}>
      <title>{title}</title>
      <defs>
        <linearGradient id="vt-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#a78bfa" />
          <stop offset="0.55" stopColor="#8b5cf6" />
          <stop offset="1" stopColor="#6d28d9" />
        </linearGradient>
      </defs>
      <path
        d="M12 1.8 14.7 4l3.3-.4 1.1 3.1 2.8 1.8-1 3.2 1 3.2-2.8 1.8-1.1 3.1-3.3-.4L12 22.2 9.3 20l-3.3.4-1.1-3.1L2.1 15.5l1-3.2-1-3.2 2.8-1.8L6 4.4 9.3 4.8 12 1.8Z"
        fill="url(#vt-grad)"
        stroke="rgba(255,255,255,.35)"
        strokeWidth="0.8"
      />
      <path d="m7.6 12.2 3 3 5.8-6.2" fill="none" stroke="#fff" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** a player name row that automatically shows the purple tick for the admin account */
export function AdminName({ name, isAdmin, className, tickSize = 15 }: { name: string; isAdmin: boolean; className?: string; tickSize?: number }) {
  return (
    <span className={cn('inline-flex min-w-0 items-center gap-1.5', className)}>
      <span className="truncate">{name}</span>
      {isAdmin && <VerifiedTick size={tickSize} />}
    </span>
  );
}

/* ---------------- Red verified badge (علامت وریفای قرمز بمبات) ----------------
   v30: به‌جای برچسب متنی «تیک قرمز»، نشان وریفای رسمیِ قرمز کنار نام بمبات
   نمایش داده می‌شود — همان فرم مهرِ تیک بنفشِ مدیر، اما با گرادیان قرمز. */
export function BombVerifiedTick({ size = 16, className, title = 'بمبات — حساب رسمی باشگاه' }: { size?: number; className?: string; title?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} role="img" aria-label={title} className={cn('inline-block shrink-0 drop-shadow-[0_0_7px_rgba(244,63,94,.75)]', className)}>
      <title>{title}</title>
      <defs>
        <linearGradient id="mvt-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fb7185" />
          <stop offset="0.55" stopColor="#f43f5e" />
          <stop offset="1" stopColor="#be123c" />
        </linearGradient>
      </defs>
      <path
        d="M12 1.8 14.7 4l3.3-.4 1.1 3.1 2.8 1.8-1 3.2 1 3.2-2.8 1.8-1.1 3.1-3.3-.4L12 22.2 9.3 20l-3.3.4-1.1-3.1L2.1 15.5l1-3.2-1-3.2 2.8-1.8L6 4.4 9.3 4.8 12 1.8Z"
        fill="url(#mvt-grad)"
        stroke="rgba(255,255,255,.4)"
        strokeWidth="0.8"
      />
      <path d="m7.6 12.2 3 3 5.8-6.2" fill="none" stroke="#fff" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** «بمبات» + نشان وریفای قرمز — ردیف استاندارد نام بمبات در همهٔ سطوح */
export function BombBotName({ size = 14, label = 'بمبات', className }: { size?: number; label?: string; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1', className)}>
      {label}
      <BombVerifiedTick size={size} />
    </span>
  );
}

/* ---------------- Section header ---------------- */
export function SectionHeader({ title, icon, action, onAction }: { title: string; icon?: ReactNode; action?: string; onAction?: () => void }) {
  return (
    <div className="mb-3 flex items-center justify-between">
      <h3 className="flex items-center gap-2 text-[17px] font-bold">
        {icon}
        {title}
      </h3>
      {action && (
        <button onClick={onAction} className="rounded-full bg-white/[0.06] px-3 py-1 text-[12px] font-medium text-white/70 transition hover:bg-white/10 hover:text-white">
          {action}
        </button>
      )}
    </div>
  );
}

/* ---------------- Form field ---------------- */
export function Field({
  label,
  error,
  right,
  ltr,
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label?: string; error?: string; right?: ReactNode; ltr?: boolean }) {
  const { isFa } = useLang();
  return (
    <label className="block">
      {label && <span className="mb-2 block text-[13px] font-medium text-white/70">{label}</span>}
      <span
        className={cn(
          'flex h-[52px] items-center gap-2 rounded-2xl border bg-white/[0.04] px-4 transition focus-within:border-violet-400/60 focus-within:bg-white/[0.07] focus-within:shadow-[0_0_0_4px_rgba(139,92,246,0.12)]',
          error ? 'border-rose-400/60' : 'border-white/10',
        )}
      >
        <input
          {...props}
          dir={ltr ? 'ltr' : undefined}
          style={ltr ? { textAlign: isFa ? 'right' : 'left' } : undefined}
          className={cn('h-full w-full min-w-0 bg-transparent text-[15px] text-white outline-none placeholder:text-white/30', className)}
        />
        {right}
      </span>
      {error && <span className="mt-1.5 block text-[12px] text-rose-300">{error}</span>}
    </label>
  );
}

/* ---------------- Toggle ---------------- */
export function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={cn('relative h-7 w-12 shrink-0 rounded-full transition-colors', checked ? 'bg-linear-to-r from-violet-500 to-blue-500' : 'bg-white/15')}
    >
      <span className={cn('absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all duration-300', checked ? 'start-6' : 'start-1')} />
    </button>
  );
}

/* ---------------- Pill tabs (like profile tabs) ---------------- */
export function Tabs<T extends string>({
  value,
  onChange,
  items,
  layoutId,
}: {
  value: T;
  onChange: (v: T) => void;
  items: { value: T; label: string }[];
  layoutId: string;
}) {
  return (
    <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-1">
      {items.map((it) => {
        const active = it.value === value;
        return (
          <button
            key={it.value}
            onClick={() => onChange(it.value)}
            className={cn(
              'relative h-11 shrink-0 rounded-full px-5 text-[14px] font-semibold transition-colors',
              active ? 'text-white' : 'glass-lite text-white/60 hover:text-white/90',
            )}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                className="absolute inset-0 rounded-full border border-sky-300/30 bg-linear-to-b from-[#1f1c3f] to-[#0a0916] shadow-[0_8px_24px_-6px_rgba(99,102,241,.6),inset_0_1px_0_rgba(255,255,255,.12)]"
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
              />
            )}
            <span className="relative">{it.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/* ---------------- Language switch ---------------- */
export function LangSwitch({ className }: { className?: string }) {
  const { lang, setLang } = useLang();
  return (
    <div className={cn('relative flex rounded-full border border-white/10 bg-black/30 p-1', className)}>
      {(['fa', 'en'] as const).map((l) => (
        <button
          key={l}
          onClick={() => setLang(l)}
          className={cn('relative h-9 flex-1 rounded-full text-[13px] font-semibold transition-colors', lang === l ? 'text-[#15122b]' : 'text-white/60 hover:text-white')}
        >
          {lang === l && <motion.span layoutId="lang-pill" className="absolute inset-0 rounded-full bg-white" transition={{ type: 'spring', stiffness: 420, damping: 32 }} />}
          <span className="relative" style={{ fontFamily: l === 'fa' ? 'Vazirmatn, sans-serif' : 'Inter, sans-serif' }}>
            {l === 'fa' ? 'فارسی' : 'English'}
          </span>
        </button>
      ))}
    </div>
  );
}

/* ---------------- Game cover ---------------- */
export interface CoverGame {
  id?: string;
  img?: string;
  pos?: string;
  cover?: { emoji: string; from: string; to: string };
}

export function GameCover({ game, className }: { game: CoverGame; className?: string }) {
  if (game.img) {
    return <img src={game.img} alt="" draggable={false} className={cn('h-full w-full object-cover', className)} style={{ objectPosition: game.pos ?? 'center' }} />;
  }
  const c = game.cover!;
  return (
    <div
      className={cn('relative grid h-full w-full place-items-center overflow-hidden', className)}
      style={{ background: `radial-gradient(circle at 30% 20%, ${c.from}, transparent 60%), linear-gradient(160deg, ${c.from}, ${c.to})` }}
    >
      <div className="absolute inset-0 opacity-25" style={{ backgroundImage: 'radial-gradient(rgba(255,255,255,.55) 1px, transparent 1px)', backgroundSize: '14px 14px' }} />
      {/* v41: حلقهٔ نور و بازتاب کف — صحنهٔ لوگو */}
      <div className="absolute left-1/2 top-[38%] h-[46%] w-[74%] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-40 blur-2xl" style={{ background: 'rgba(255,255,255,0.22)' }} />
      <div className="absolute bottom-[16%] left-1/2 h-4 w-[58%] -translate-x-1/2 rounded-[50%] bg-black/45 blur-[6px]" />
      <GameLogo id={game.id ?? ''} emoji={c.emoji} className="relative w-[64%] max-w-[150px] drop-shadow-[0_12px_20px_rgba(0,0,0,.5)]" />
    </div>
  );
}

export function Badge({ kind, className }: { kind: 'hot' | 'new' | 'top'; className?: string }) {
  const { t } = useLang();
  const map = {
    hot: { label: t('داغ', 'HOT'), cls: 'bg-linear-to-r from-orange-500 to-rose-500 text-white', icon: '🔥' },
    new: { label: t('جدید', 'NEW'), cls: 'bg-linear-to-r from-emerald-400 to-teal-500 text-white', icon: '✨' },
    top: { label: t('برتر', 'TOP'), cls: 'bg-linear-to-r from-amber-200 to-amber-500 text-amber-950', icon: '👑' },
  }[kind];
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold shadow-lg', map.cls, className)}>
      {map.icon} {map.label}
    </span>
  );
}

/* ---------------- Confetti ---------------- */
const CONFETTI = ['#a78bfa', '#f472b6', '#facc15', '#34d399', '#60a5fa', '#fb923c', '#ffffff'];
export function Confetti({ count = 70 }: { count?: number }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        left: Math.random() * 100,
        dx: (Math.random() - 0.5) * 180,
        rot: (Math.random() - 0.5) * 1080,
        dur: 1.8 + Math.random() * 1.6,
        delay: Math.random() * 0.45,
        color: CONFETTI[i % CONFETTI.length],
        w: 6 + Math.random() * 6,
        h: 8 + Math.random() * 10,
        round: Math.random() > 0.7,
      })),
    [count],
  );
  return (
    <div className="pointer-events-none absolute inset-0 z-[70] overflow-hidden">
      {pieces.map((p, i) => (
        <span
          key={i}
          className="confetti-piece absolute top-0 block"
          style={
            {
              left: `${p.left}%`,
              width: p.w,
              height: p.h,
              background: p.color,
              borderRadius: p.round ? 999 : 2,
              '--dx': `${p.dx}px`,
              '--rot': `${p.rot}deg`,
              '--dur': `${p.dur}s`,
              '--delay': `${p.delay}s`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

/* ---------------- Bottom sheet ---------------- */
export function Sheet({ open, onClose, children, className }: { open: boolean; onClose: () => void; children: ReactNode; className?: string }) {
  const controls = useDragControls();
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="sheet-backdrop"
          className="absolute inset-0 z-50 bg-black/65 backdrop-blur-[7px] backdrop-saturate-[1.15]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        />
      )}
      {open && (
        <motion.div
          key="sheet-panel"
          className={cn('glass-dark absolute inset-x-0 bottom-0 z-50 flex max-h-[88%] flex-col rounded-t-[34px] border-b-0', className)}
          initial={{ y: '100%' }}
          animate={{ y: 0 }}
          exit={{ y: '100%' }}
          transition={{ type: 'spring', damping: 32, stiffness: 320 }}
          drag="y"
          dragControls={controls}
          dragListener={false}
          dragConstraints={{ top: 0, bottom: 0 }}
          dragElastic={{ top: 0, bottom: 0.7 }}
          onDragEnd={(_, info) => {
            if (info.offset.y > 110 || info.velocity.y > 600) onClose();
          }}
        >
          <div className="flex shrink-0 cursor-grab touch-none justify-center pb-2 pt-3" onPointerDown={(e) => controls.start(e)}>
            <span className="h-1.5 w-12 rounded-full bg-white/25" />
          </div>
          <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto">{children}</div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ---------------- Brand icons ---------------- */
export function TelegramIcon(p: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" width={22} height={22} {...p}>
      <path
        fill="currentColor"
        d="M21.94 4.3a1.3 1.3 0 0 0-1.33-.2L2.9 11.03c-.86.34-.84 1.56.03 1.87l4.5 1.6 1.73 5.4c.22.7 1.1.93 1.63.42l2.5-2.38 4.67 3.44c.66.49 1.6.12 1.77-.68L22.4 5.6c.1-.5-.08-1-.46-1.3ZM9.9 14.6l-.4 3.5-1.3-4.1 9.6-6.9-7.9 7.5Z"
      />
    </svg>
  );
}
export function GoogleIcon(p: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 48 48" width={21} height={21} {...p}>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}
export function AppleIcon(p: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" width={21} height={21} {...p}>
      <path
        fill="currentColor"
        d="M16.37 12.6c-.02-2.3 1.88-3.4 1.96-3.46-1.07-1.56-2.73-1.77-3.32-1.8-1.41-.14-2.76.83-3.47.83-.72 0-1.82-.81-3-.79-1.54.02-2.96.9-3.76 2.28-1.6 2.78-.41 6.9 1.15 9.16.76 1.1 1.67 2.34 2.86 2.3 1.15-.05 1.58-.74 2.97-.74 1.38 0 1.77.74 2.98.72 1.23-.02 2.01-1.12 2.76-2.23.87-1.28 1.23-2.52 1.25-2.58-.03-.01-2.4-.92-2.42-3.65l.04-.04ZM14.1 5.86c.63-.77 1.06-1.83.94-2.89-.91.04-2.01.61-2.66 1.37-.58.67-1.09 1.75-.95 2.79 1.01.08 2.04-.51 2.67-1.27Z"
      />
    </svg>
  );
}
