import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from "react";

export interface BurstOpts {
  count?: number;
  colors?: string[];
  speed?: number;
  gravity?: number;
  size?: number;
  shapes?: Array<"circle" | "suit" | "rect">;
  dir?: number; // radians, default random full circle
  spread?: number; // radians around dir
  life?: number;
}

export interface ParticleAPI {
  burst(x: number, y: number, opts?: BurstOpts): void;
  confetti(power?: number): void;
}

const GOLD = ["#f3d27c", "#d9b45b", "#fff3d6", "#b8903c"];
const SUIT_COLORS = ["#f3d27c", "#e2604f", "#e2604f", "#f3d27c"];

/** Draw a crisp vector suit shape centered at (0,0) with radius `r` (no OS emoji). */
function drawSuit(ctx: CanvasRenderingContext2D, kind: number, r: number) {
  ctx.beginPath();
  if (kind === 2) {
    // Diamond
    ctx.moveTo(0, -r * 1.15);
    ctx.lineTo(r * 0.9, 0);
    ctx.lineTo(0, r * 1.15);
    ctx.lineTo(-r * 0.9, 0);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 1) {
    // Heart
    ctx.moveTo(0, r);
    ctx.bezierCurveTo(-r * 1.3, r * 0.2, -r * 1.2, -r * 0.9, -r * 0.45, -r * 0.9);
    ctx.bezierCurveTo(-r * 0.1, -r * 0.9, 0, -r * 0.55, 0, -r * 0.4);
    ctx.bezierCurveTo(0, -r * 0.55, r * 0.1, -r * 0.9, r * 0.45, -r * 0.9);
    ctx.bezierCurveTo(r * 1.2, -r * 0.9, r * 1.3, r * 0.2, 0, r);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 0) {
    // Spade
    ctx.moveTo(0, -r * 1.1);
    ctx.bezierCurveTo(r * 1.2, -r * 0.2, r * 1.15, r * 0.75, r * 0.4, r * 0.75);
    ctx.bezierCurveTo(r * 0.15, r * 0.75, r * 0.08, r * 0.55, r * 0.08, r * 0.5);
    ctx.lineTo(r * 0.42, r * 1.05);
    ctx.lineTo(-r * 0.42, r * 1.05);
    ctx.lineTo(-r * 0.08, r * 0.5);
    ctx.bezierCurveTo(-r * 0.08, r * 0.55, -r * 0.15, r * 0.75, -r * 0.4, r * 0.75);
    ctx.bezierCurveTo(-r * 1.15, r * 0.75, -r * 1.2, -r * 0.2, 0, -r * 1.1);
    ctx.closePath();
    ctx.fill();
  } else {
    // Club
    const cr = r * 0.44;
    ctx.arc(0, -r * 0.45, cr, 0, Math.PI * 2);
    ctx.arc(-r * 0.48, r * 0.18, cr, 0, Math.PI * 2);
    ctx.arc(r * 0.48, r * 0.18, cr, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, r * 0.05);
    ctx.lineTo(r * 0.36, r * 1.02);
    ctx.lineTo(-r * 0.36, r * 1.02);
    ctx.closePath();
    ctx.fill();
  }
}

interface P {
  x: number;
  y: number;
  vx: number;
  vy: number;
  g: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  shape: "circle" | "suit" | "rect" | "mote";
  rot: number;
  vr: number;
  suitKind?: number;
  drag: number;
}

export const ParticleLayer = forwardRef<ParticleAPI>(function ParticleLayer(_, ref) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const parts = useRef<P[]>([]);

  useImperativeHandle(
    ref,
    () => ({
      burst(x, y, opts = {}) {
        const {
          count = 18,
          colors = GOLD,
          speed = 340,
          gravity = 620,
          size = 5,
          shapes = ["circle", "suit", "rect"],
          dir,
          spread = Math.PI * 2,
          life = 0.9,
        } = opts;
        for (let i = 0; i < count; i++) {
          const a = dir === undefined ? Math.random() * Math.PI * 2 : dir + (Math.random() - 0.5) * spread;
          const v = speed * (0.35 + Math.random() * 0.75);
          const shape = shapes[Math.floor(Math.random() * shapes.length)];
          const suitIdx = Math.floor(Math.random() * 4);
          parts.current.push({
            x,
            y,
            vx: Math.cos(a) * v,
            vy: Math.sin(a) * v - speed * 0.18,
            g: gravity,
            life: life * (0.6 + Math.random() * 0.6),
            maxLife: life,
            size: size * (0.5 + Math.random()),
            color:
              shape === "suit"
                ? SUIT_COLORS[suitIdx]
                : colors[Math.floor(Math.random() * colors.length)],
            shape,
            rot: Math.random() * Math.PI * 2,
            vr: (Math.random() - 0.5) * 12,
            suitKind: shape === "suit" ? suitIdx : undefined,
            drag: 0.9,
          });
        }
        if (parts.current.length > 500) parts.current.splice(0, parts.current.length - 500);
      },
      confetti(power = 1) {
        const w = window.innerWidth;
        const colors = [...GOLD, "#e2604f", "#3fae7a", "#f6efe0"];
        for (let i = 0; i < Math.round(64 * power); i++) {
          const x = Math.random() * w;
          parts.current.push({
            x,
            y: -20 - Math.random() * 120,
            vx: (Math.random() - 0.5) * 160,
            vy: 120 + Math.random() * 260,
            g: 260,
            life: 2.2 + Math.random() * 1.2,
            maxLife: 3,
            size: 4 + Math.random() * 5,
            color: colors[Math.floor(Math.random() * colors.length)],
            shape: Math.random() < 0.25 ? "suit" : "rect",
            rot: Math.random() * Math.PI * 2,
            vr: (Math.random() - 0.5) * 10,
            suitKind: Math.floor(Math.random() * 4),
            drag: 0.985,
          });
        }
        if (parts.current.length > 500) parts.current.splice(0, parts.current.length - 500);
      },
    }),
    []
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const reducedMotion = (() => {
      try {
        return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      } catch {
        return false;
      }
    })();

    let raf = 0;
    let last = performance.now();
    let W = 0;
    let H = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("orientationchange", resize);

    // ambient gold motes (fewer on narrow phones / disabled for reduced motion)
    const moteCount = reducedMotion ? 0 : W < 640 ? 12 : 20;
    const motes: P[] = [];
    for (let i = 0; i < moteCount; i++) {
      motes.push({
        x: Math.random() * W,
        y: Math.random() * H,
        vx: (Math.random() - 0.5) * 9,
        vy: -6 - Math.random() * 12,
        g: 0,
        life: 1,
        maxLife: 1,
        size: 1 + Math.random() * 2.1,
        color: "#f3d27c",
        shape: "mote",
        rot: 0,
        vr: 0,
        drag: 1,
      });
    }

    const tick = (now: number) => {
      raf = 0;
      if (document.hidden) return;
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, W, H);

      // ambient motes
      for (const m of motes) {
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (m.y < -8) {
          m.y = H + 8;
          m.x = Math.random() * W;
        }
        if (m.x < -8) m.x = W + 8;
        if (m.x > W + 8) m.x = -8;
        const tw = 0.25 + 0.2 * Math.sin(now / 700 + m.x);
        ctx.globalAlpha = tw;
        ctx.fillStyle = m.color;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
        ctx.fill();
      }

      const arr = parts.current;
      for (let i = arr.length - 1; i >= 0; i--) {
        const p = arr[i];
        p.life -= dt;
        if (p.life <= 0 || p.y > H + 60) {
          arr.splice(i, 1);
          continue;
        }
        p.vy += p.g * dt;
        p.vx *= p.drag;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        const alpha = Math.min(1, (p.life / p.maxLife) * 1.6);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        if (p.shape === "circle") {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.shape === "rect") {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillRect(-p.size, -p.size * 0.55, p.size * 2, p.size * 1.1);
          ctx.restore();
        } else if (p.shape === "suit") {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot * 0.4);
          drawSuit(ctx, p.suitKind ?? 0, p.size * 1.45);
          ctx.restore();
        }
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(tick);
    };

    const onVis = () => {
      if (!document.hidden && !raf) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };
    document.addEventListener("visibilitychange", onVis);
    if (!document.hidden) raf = requestAnimationFrame(tick);

    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("orientationchange", resize);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      style={{ position: "absolute", inset: 0, zIndex: 95, pointerEvents: "none" }}
    />
  );
});
