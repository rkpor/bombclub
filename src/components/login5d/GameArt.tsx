/* v49 — آثار هنری کوچک بازی‌های کلاب برای صفحهٔ ورود سینمایی (CSS/SVG خالص، بدون تصویر) */

export function Football({ size = 56, animate = true }: { size?: number; animate?: boolean }) {
  return (
    <div className="relative flex flex-col items-center" style={{ width: size, height: size + 12 }}>
      <div className={animate ? 'ldc-anim-ball-bounce' : ''} style={{ width: size, height: size }}>
        <svg viewBox="0 0 100 100" width={size} height={size} className="drop-shadow-[0_0_18px_rgba(74,222,128,.55)]">
          <defs>
            <radialGradient id="ldcBallG" cx="35%" cy="30%" r="80%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="45%" stopColor="#f1f5f9" />
              <stop offset="100%" stopColor="#94a3b8" />
            </radialGradient>
          </defs>
          <circle cx="50" cy="50" r="46" fill="url(#ldcBallG)" stroke="#0f172a" strokeWidth="2" />
          <polygon points="50,34 63,43 58,58 42,58 37,43" fill="#0f172a" />
          <g stroke="#0f172a" strokeWidth="2.5" fill="none">
            <path d="M50 34 L50 18 M63 43 L78 38 M58 58 L68 72 M42 58 L32 72 M37 43 L22 38" />
            <path d="M50 18 L64 12 M78 38 L90 46 M68 72 L72 88 M32 72 L28 88 M22 38 L10 46" opacity=".6" />
          </g>
          <circle cx="50" cy="50" r="46" fill="none" stroke="#22c55e" strokeWidth="1.5" opacity=".5" />
        </svg>
      </div>
      <div className={animate ? 'ldc-anim-ball-shadow' : ''} style={{ width: size * 0.7, height: 8, marginTop: 4, borderRadius: 99, background: 'radial-gradient(ellipse, rgba(0,0,0,.6), transparent)' }} />
    </div>
  );
}

export function MiniCards({ compact = false }: { compact?: boolean }) {
  const w = compact ? 34 : 44;
  const h = compact ? 48 : 62;
  return (
    <div className="relative flex items-center justify-center" style={{ width: w * 2.2, height: h + 10 }}>
      {/* کارت پشت */}
      <div
        className="absolute left-1/2 top-1/2 rounded-md border border-white/20 shadow-xl"
        style={{
          width: w, height: h,
          background: 'linear-gradient(135deg,#b91c1c,#7f1d1d)',
          transform: 'translate(-50%,-50%) rotate(-22deg) translateX(-14px)',
          backgroundImage: 'repeating-linear-gradient(45deg, rgba(255,255,255,.14) 0 4px, transparent 4px 9px)',
        }}
      />
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
        <div
          className="rounded-md border border-white/20 shadow-xl ldc-anim-card-flip"
          style={{ width: w, height: h, background: 'linear-gradient(160deg,#fff,#e2e8f0)' }}
        >
          <div className="flex h-full flex-col items-center justify-between p-1">
            <span className="font-black leading-none text-slate-900" style={{ fontSize: compact ? 11 : 14 }}>A</span>
            <span style={{ fontSize: compact ? 16 : 22 }}>♠️</span>
            <span className="font-black leading-none text-slate-900" style={{ fontSize: compact ? 11 : 14 }}>A</span>
          </div>
        </div>
      </div>
      <div
        className="absolute left-1/2 top-1/2 rounded-md border border-white/20 shadow-xl"
        style={{
          width: w, height: h,
          background: 'linear-gradient(160deg,#fff,#fecdd3)',
          transform: 'translate(-50%,-50%) rotate(20deg) translateX(14px)',
        }}
      >
        <div className="flex h-full flex-col items-center justify-between p-1">
          <span className="font-black leading-none text-rose-600" style={{ fontSize: compact ? 11 : 14 }}>K</span>
          <span style={{ fontSize: compact ? 16 : 22 }}>♥️</span>
          <span className="font-black leading-none text-rose-600" style={{ fontSize: compact ? 11 : 14 }}>K</span>
        </div>
      </div>
    </div>
  );
}

const DICE_FACES: Record<number, string> = {
  1: '⚀', 2: '⚁', 3: '⚂', 4: '⚃', 5: '⚄', 6: '⚅',
};

export function DicePair({ faceA = 6, faceB = 3 }: { faceA?: number; faceB?: number }) {
  return (
    <div className="relative flex items-center justify-center gap-1" dir="ltr">
      <div className="ldc-anim-dice rounded-xl bg-gradient-to-br from-white via-slate-100 to-slate-300 shadow-[0_8px_24px_rgba(0,0,0,.5),0_0_20px_rgba(251,191,36,.35)] border border-white/60 flex items-center justify-center"
        style={{ width: 46, height: 46, fontSize: 38, color: '#b91c1c', textShadow: '0 1px 2px rgba(0,0,0,.3)' }}>
        {DICE_FACES[faceA]}
      </div>
      <div className="ldc-anim-dice rounded-xl bg-gradient-to-br from-amber-50 via-amber-100 to-amber-300 shadow-[0_8px_24px_rgba(0,0,0,.5),0_0_20px_rgba(251,191,36,.35)] border border-amber-200/70 flex items-center justify-center"
        style={{ width: 38, height: 38, fontSize: 30, color: '#1e1b4b', animationDelay: '.35s', marginTop: 14 }}>
        {DICE_FACES[faceB]}
      </div>
    </div>
  );
}

export function ChatArt() {
  return (
    <div className="relative" dir="ltr">
      <div className="ldc-glass rounded-2xl rounded-bl-sm px-3 py-2 shadow-lg" style={{ minWidth: 92 }}>
        <div className="flex items-center gap-1.5" dir="ltr">
          {[0, 1, 2].map((i) => (
            <span key={i} className="h-2 w-2 rounded-full bg-cyan-300"
              style={{ animation: `ldc-typing-dot 1.2s ease-in-out ${i * 0.18}s infinite`, boxShadow: '0 0 8px rgba(103,232,249,.9)' }} />
          ))}
        </div>
        <div className="mt-1.5 h-1.5 w-16 rounded-full bg-gradient-to-r from-cyan-400/60 to-transparent" />
      </div>
      <div className="absolute -right-2 -top-3 flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-pink-500 to-rose-600 text-[11px] font-black shadow-lg shadow-pink-500/40 ldc-anim-float-y-sm">
        ۳
      </div>
      <div className="absolute -left-4 top-8 ldc-glass rounded-xl rounded-br-sm px-2 py-1 text-[10px] text-emerald-300 ldc-anim-float-y-sm" style={{ animationDelay: '.8s' }}>
        ✓✓ آنلاین
      </div>
    </div>
  );
}
