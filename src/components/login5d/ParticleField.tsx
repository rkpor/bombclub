import { useEffect, useRef } from 'react';

/* v49 — میدان ذرات صفحهٔ ورود سینمایی (پورت از طراحی حرفه‌ای؛ ایزوله با ldc-) */

type P = {
  x: number; y: number; r: number; vx: number; vy: number;
  hue: number; alpha: number; tw: number; glyph: string | null; rot: number; vr: number;
};

const GLYPHS = ['♠', '♥', '♦', '♣', '⚽', '🎲', '✦', '★', '●'];

export default function ParticleField({ density = 90, parallax }: { density?: number; parallax: { x: number; y: number } }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const par = useRef(parallax);
  par.current = parallax;

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let w = 0, h = 0, raf = 0;
    let parts: P[] = [];

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.floor((w * h) / 14000) + density * 0.4;
      parts = Array.from({ length: count }, () => spawn(true));
    };

    const spawn = (anyY = false): P => {
      const isGlyph = Math.random() < 0.22;
      return {
        x: Math.random() * w,
        y: anyY ? Math.random() * h : h + 20,
        r: isGlyph ? 10 + Math.random() * 14 : 0.8 + Math.random() * 2.4,
        vx: (Math.random() - 0.5) * 0.35,
        vy: -(0.15 + Math.random() * 0.7),
        hue: [45, 265, 300, 190, 330, 140][Math.floor(Math.random() * 6)],
        alpha: 0.25 + Math.random() * 0.6,
        tw: Math.random() * Math.PI * 2,
        glyph: isGlyph ? GLYPHS[Math.floor(Math.random() * GLYPHS.length)] : null,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.01,
      };
    };

    const tick = () => {
      ctx.clearRect(0, 0, w, h);
      const px = par.current.x, py = par.current.y;
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        p.tw += 0.02;
        p.x += p.vx; p.y += p.vy; p.rot += p.vr;
        if (p.y < -30 || p.x < -30 || p.x > w + 30) parts[i] = spawn(false);
        const depth = p.glyph ? 26 : 12;
        const ox = px * depth, oy = py * depth;
        const flicker = 0.6 + 0.4 * Math.sin(p.tw);
        if (p.glyph) {
          ctx.save();
          ctx.translate(p.x + ox, p.y + oy);
          ctx.rotate(p.rot);
          ctx.font = `${p.r}px Vazirmatn, serif`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillStyle = `hsla(${p.hue}, 90%, 70%, ${p.alpha * 0.28 * flicker})`;
          ctx.shadowColor = `hsla(${p.hue}, 95%, 65%, .8)`;
          ctx.shadowBlur = 12;
          ctx.fillText(p.glyph, 0, 0);
          ctx.restore();
        } else {
          ctx.beginPath();
          ctx.arc(p.x + ox, p.y + oy, p.r, 0, Math.PI * 2);
          const g = ctx.createRadialGradient(p.x + ox, p.y + oy, 0, p.x + ox, p.y + oy, p.r * 4);
          g.addColorStop(0, `hsla(${p.hue}, 95%, 75%, ${p.alpha * flicker})`);
          g.addColorStop(1, 'transparent');
          ctx.fillStyle = g;
          ctx.fill();
        }
      }
      raf = requestAnimationFrame(tick);
    };

    resize();
    tick();
    window.addEventListener('resize', resize);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); };
  }, [density]);

  return <canvas ref={ref} className="absolute inset-0 h-full w-full" />;
}
