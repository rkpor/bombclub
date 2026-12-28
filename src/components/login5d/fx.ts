/* v49 — ابزارهای صفحهٔ ورود سینمایی: اعداد فارسی + کانفتی سبک بدون وابستگی */

export const toFa = (n: number | string): string => {
  const s = String(n);
  const fa = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  return s.replace(/[0-9]/g, (d) => fa[Number(d)]).replace(/,/g, '٬');
};

export const formatNum = (n: number): string => n.toLocaleString('en-US');

export const formatNumFa = (n: number): string => toFa(formatNum(n));

/* ————— انفجار کانفتی سبک روی canvas — بدون کتابخانهٔ بیرونی ————— */
type Piece = {
  x: number; y: number; vx: number; vy: number;
  w: number; h: number; rot: number; vr: number; color: string; life: number;
};

export function burstConfetti(colors: string[] = ['#facc15', '#fde047', '#8b5cf6', '#22d3ee', '#f472b6', '#4ade80']) {
  if (typeof window === 'undefined') return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const host = document.querySelector('[data-ldc-root]') as HTMLElement | null;
  if (!host) return;
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:80;';
  host.appendChild(canvas);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const W = host.clientWidth || 360;
  const H = host.clientHeight || 760;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const pieces: Piece[] = [];
  const spawn = (n: number, ox = 0.5, oy = 0.38, power = 1) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI; // پرتاب رو به بالا
      const sp = (5 + Math.random() * 9) * power;
      pieces.push({
        x: W * ox + (Math.random() - 0.5) * 60,
        y: H * oy,
        vx: Math.cos(a) * sp * 1.4,
        vy: -Math.abs(Math.sin(a)) * sp - 7,
        w: 5 + Math.random() * 6,
        h: 8 + Math.random() * 8,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.3,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 1,
      });
    }
  };
  spawn(110, 0.5, 0.42, 1);
  spawn(40, 0.12, 0.6, 0.8);
  spawn(40, 0.88, 0.6, 0.8);

  let raf = 0;
  const tick = () => {
    ctx.clearRect(0, 0, W, H);
    let alive = false;
    for (const p of pieces) {
      if (p.life <= 0) continue;
      alive = true;
      p.vy += 0.28;
      p.vx *= 0.992;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      p.life -= 0.011;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 1.4));
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    }
    if (alive) raf = requestAnimationFrame(tick);
    else {
      ctx.clearRect(0, 0, W, H);
      canvas.remove();
    }
  };
  raf = requestAnimationFrame(tick);
  // اطمینان از پاک‌سازی حتی اگر فریم‌ها متوقف شوند
  window.setTimeout(() => {
    cancelAnimationFrame(raf);
    canvas.remove();
  }, 4200);
}
