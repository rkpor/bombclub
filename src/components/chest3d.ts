/* ————————————————— BombClub · مدل سه‌بعدی باز شدن صندوق —————————————————
   Canvas port of the user-supplied chest3d model: a wooden chest with gold
   bands that rattles, throws its lock into the air, swings its lid open and
   spills treasure (coins & gems) — or puffs of dust when it turns out پوچ.
   The renderer is a pseudo-3D painter (depth-sorted polygons) drawn on a
   transparent 600×600 canvas so it can sit on any ceremony backdrop.

   Usage:
     const chest = mountChest3D(canvas, "legend");
     chest.play("prize" | "empty");   // full ceremony (~4.5 s, then settles)
     chest.finish();                  // skip to the settled final frame
     chest.destroy();                 // stop the loop (on unmount)
—————————————————————————————————————————————————————————————— */

export type Chest3DTier = "bronze" | "bronze2" | "silver" | "legend";
export type Chest3DOutcome = "prize" | "empty";

export interface Chest3DHandle {
  play(outcome: Chest3DOutcome): void;
  finish(): void;
  destroy(): void;
}

interface TierPalette {
  wood: [number, number, number];
  gold: [number, number, number];
  dark: [number, number, number];
}

const TIERS: Record<Chest3DTier, TierPalette> = {
  bronze: { wood: [112, 74, 46], gold: [214, 166, 70], dark: [45, 26, 16] },
  bronze2: { wood: [98, 64, 40], gold: [196, 146, 60], dark: [40, 22, 13] },
  silver: { wood: [124, 136, 152], gold: [226, 232, 240], dark: [42, 48, 58] },
  legend: { wood: [92, 58, 32], gold: [246, 200, 96], dark: [54, 30, 10] },
};

const cv255 = (v: number) => Math.max(0, Math.min(255, v | 0));

export function mountChest3D(canvas: HTMLCanvasElement, tier: Chest3DTier): Chest3DHandle {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2d context unavailable");
  const g = ctx;
  const pal = TIERS[tier];
  const goldCss = `rgb(${pal.gold.map(cv255).join(",")})`;
  const lockStroke = `rgb(${pal.gold.map((v) => cv255(v + 42)).join(",")})`;

  const W = 2.6, D = 1.6, H = 1.25;
  let yaw = 0.5;
  const pit = 0.46;

  function P(p: number[]): [number, number, number] {
    const x = p[0], y = p[1], z = p[2];
    const a = x * Math.cos(yaw) - z * Math.sin(yaw);
    const b = x * Math.sin(yaw) + z * Math.cos(yaw);
    const u = y * Math.cos(pit) - b * Math.sin(pit);
    const d = b * Math.cos(pit) + y * Math.sin(pit);
    const s = (132 * 9) / (9 - d);
    return [300 + a * s, 440 - u * s, d];
  }

  interface Face { p: Array<[number, number, number]>; col: string; line: string }
  let Q: Face[] = [];

  function face(p: number[][], col: string, line: string) {
    Q.push({ p: p.map(P), col, line });
  }

  function shade(p: number[][], base: number[]): string {
    const a = p[0], b = p[1], c2 = p[2];
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [c2[0] - a[0], c2[1] - a[1], c2[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(n[0], n[1], n[2]) || 1;
    const k = 0.55 + 0.55 * Math.abs((n[0] * -0.35 + n[1] * 0.7 + n[2] * 0.6) / l);
    return `rgb(${base.map((q) => cv255(q * k)).join(",")})`;
  }

  const wood = pal.wood, gold = pal.gold, dark = pal.dark;
  function poly(p: number[][], base: number[]) {
    face(p, shade(p, base), base === gold ? "#5a3c10" : "#241408");
  }

  function flush() {
    Q.sort((a, b) => {
      const da = a.p.reduce((s, q) => s + q[2], 0) / a.p.length;
      const db = b.p.reduce((s, q) => s + q[2], 0) / b.p.length;
      return da - db;
    });
    for (const f of Q) {
      g.beginPath();
      f.p.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])));
      g.closePath();
      g.fillStyle = f.col;
      g.fill();
      g.strokeStyle = f.line;
      g.lineWidth = 1.2;
      g.stroke();
    }
    Q = [];
  }

  const X = W / 2, Z = D / 2;
  const bands = [-X, -X + 0.18, -0.62, -0.46, 0.46, 0.62, X - 0.18, X];
  const isG = (i: number) => i % 2 === 0;

  function dot(q: number[], r: number, c: string) {
    g.beginPath();
    g.arc(q[0], q[1], r, 0, 7);
    g.fillStyle = c;
    g.fill();
  }

  function walls(front: boolean) {
    // back/inside first, then front
    const sides = front
      ? [[[-X, Z], [X, Z]], [[X, Z], [X, -Z]]]
      : [[[X, -Z], [-X, -Z]], [[-X, -Z], [-X, Z]]];
    sides.forEach(([a, b]) => {
      const at = (t: number, y: number): number[] => [a[0] + (b[0] - a[0]) * t, y, a[1] + (b[1] - a[1]) * t];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const cuts = [0, 0.16 / L, 0.3, 0.3 + 0.14 / L, 0.7 - 0.14 / L, 0.7, 1 - 0.16 / L, 1];
      const ys = [0, 0.14, 0.42, 0.7, 0.98, 1.11, H];
      for (let i = 0; i < 7; i++)
        for (let j = 0; j < 6; j++) {
          const G = front && (i % 2 === 0 || j === 0 || j === 5);
          poly([at(cuts[i], ys[j]), at(cuts[i + 1], ys[j]), at(cuts[i + 1], ys[j + 1]), at(cuts[i], ys[j + 1])], G ? gold : front ? wood : dark);
        }
      flush();
      if (front)
        cuts.forEach((t, i) => {
          if (i % 2 === 0)
            for (const y of [0.07, 0.56, 1.18]) {
              const q = P(at(Math.min(0.97, t + 0.08 / L), y));
              dot(q, 3.5, "#ffe9a0");
            }
        });
    });
  }

  function lid(a: number) {
    const N = 12, R = Z, hy = 0.8;
    const T = (x: number, y: number, z: number): number[] => {
      const dz = z + Z;
      return [x, H + y * Math.cos(a) + dz * Math.sin(a), -Z + dz * Math.cos(a) - y * Math.sin(a)];
    };
    const arc = (i: number): [number, number] => {
      const t = (Math.PI * i) / N;
      return [Math.sin(t) * hy, Math.cos(t) * R];
    };
    for (let j = 0; j < 7; j++) {
      const x0 = bands[j], x1 = bands[j + 1];
      for (let i = 0; i < N; i++) {
        const [y0, z0] = arc(i);
        const [y1, z1] = arc(i + 1);
        poly([T(x0, y0, z0), T(x1, y0, z0), T(x1, y1, z1), T(x0, y1, z1)], isG(j) ? gold : wood);
      }
    }
    for (const x of [-X, X])
      for (const [s, col] of [[1, gold], [0.8, wood]] as Array<[number, number[]]>) {
        const p: number[][] = [];
        for (let i = 0; i <= N; i++) {
          const [y, z] = arc(i);
          p.push(T(x * (s < 1 ? 1.003 : 1), y * s + (s < 1 ? 0.06 : 0), z * s));
        }
        poly(p, col);
      }
    if (a > 0.5) poly([T(-X, 0, Z), T(X, 0, Z), T(X, 0, -Z), T(-X, 0, -Z)], dark);
    flush();
    return T;
  }

  function rnd(i: number): number {
    const v = Math.sin(i * 127.1) * 43758.5;
    return v - Math.floor(v);
  }

  /** prize: a mound of golden coins & gems inside the chest */
  function treasure() {
    const L: Array<[[number, number, number], number]> = [];
    for (let i = 0; i < 260; i++) {
      const x = (rnd(i) - 0.5) * (W - 0.3);
      const z = (rnd(i + 500) - 0.5) * (D - 0.3);
      const y = H - 0.12 + 0.32 * (1 - (x / X) ** 2) * (1 - (z / Z) ** 2) * rnd(i + 900) ** 0.3;
      L.push([P([x, y, z]), i]);
    }
    L.sort((a, b) => a[0][2] - b[0][2]);
    for (const [q, i] of L) {
      if (i % 17 === 0) {
        g.beginPath();
        g.moveTo(q[0], q[1] - 15);
        g.lineTo(q[0] + 12, q[1]);
        g.lineTo(q[0], q[1] + 10);
        g.lineTo(q[0] - 12, q[1]);
        g.fillStyle = ["#e85ad0", "#35d6d0", "#7d7bff"][i % 3];
        g.fill();
        g.strokeStyle = "#fff";
        g.stroke();
      } else {
        g.beginPath();
        g.ellipse(q[0], q[1], 13, 7, rnd(i + 3) - 0.5, 0, 7);
        g.fillStyle = ["#ffd54a", "#f2b324", "#ffe98a", "#d99716"][i % 4];
        g.fill();
        g.strokeStyle = "#8a5a05";
        g.stroke();
      }
    }
  }

  /** v60: برق صلیبی روی جواهرهای تپهٔ گنج */
  function gemGlint() {
    const C = P([0, H, 0]);
    for (let i = 0; i < 5; i++) {
      const x = C[0] + (rnd(i * 13 + 61) - 0.5) * 90;
      const y = C[1] - 8 - 26 * rnd(i * 7 + 17);
      const s = 2.6 + 2.2 * rnd(i * 3 + 5);
      g.fillStyle = "rgba(255,255,255,.85)";
      g.beginPath();
      g.moveTo(x, y - s * 2.4);
      g.lineTo(x + s * 0.8, y - s * 0.8);
      g.lineTo(x + s * 2.4, y);
      g.lineTo(x + s * 0.8, y + s * 0.8);
      g.lineTo(x, y + s * 2.4);
      g.lineTo(x - s * 0.8, y + s * 0.8);
      g.lineTo(x - s * 2.4, y);
      g.lineTo(x - s * 0.8, y - s * 0.8);
      g.closePath();
      g.fill();
    }
  }

  /** پوچ: grey dust puffs drifting out of the empty chest */
  function dust(t: number) {
    const u = t - 1.7;
    if (u <= 0) return;
    const C = P([0, H, 0]);
    for (let i = 0; i < 30; i++) {
      const s = u - rnd(i + 7) * 0.6;
      if (s < 0 || s > 1.9) continue;
      const x = C[0] + (rnd(i) - 0.5) * 230 * s;
      const y = C[1] - (30 + 160 * rnd(i + 40)) * s;
      const r = Math.max(1.5, (7 + 15 * rnd(i + 80)) * (1 - s / 1.9));
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.fillStyle = `rgba(158,152,144,${(0.22 * (1 - s / 1.9)).toFixed(3)})`;
      g.fill();
    }
  }

  function light(x: number, y: number, r: number, a: number, col: string) {
    const q = g.createRadialGradient(x, y, 0, x, y, r);
    q.addColorStop(0, `rgba(${col},${a})`);
    q.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = q;
    g.fillRect(-900, -2400, 2400, 4800);
  }

  /** v60: سکه‌های فواره‌ای — سکه‌های براق با مسیر سهمی و چرخش از دهانهٔ صندوق می‌پرند */
  function coinFountain(t: number) {
    const u = t - 1.35;
    if (u <= 0) return;
    const C = P([0, H, 0]);
    g.globalCompositeOperation = "source-over";
    for (let i = 0; i < 34; i++) {
      const s = u - rnd(i + 210) * 0.55;
      if (s < 0 || s > 1.6) continue;
      const dir = rnd(i + 300) > 0.5 ? 1 : -1;
      const x = C[0] + dir * (20 + rnd(i) * 240) * s;
      const y = C[1] - (300 + 220 * rnd(i + 40)) * s + 420 * s * s;
      const squish = 0.35 + 0.65 * Math.abs(Math.cos(s * 9 + i));
      const r = 9 + 5 * rnd(i + 80);
      g.save();
      g.globalAlpha = Math.max(0, 0.92 - (s / 1.6) * 0.4);
      g.translate(x, y);
      g.rotate(Math.sin(s * 7 + i) * 0.85);
      g.beginPath();
      g.ellipse(0, 0, r, r * squish, 0, 0, 7);
      const q = g.createLinearGradient(0, -r, 0, r);
      q.addColorStop(0, "#ffefb0");
      q.addColorStop(0.55, "#f7c93e");
      q.addColorStop(1, "#a3690a");
      g.fillStyle = q;
      g.fill();
      g.strokeStyle = "#7a4c06";
      g.lineWidth = 1.4;
      g.stroke();
      g.beginPath();
      g.ellipse(-r * 0.3, -r * squish * 0.35, r * 0.22, r * squish * 0.16, 0, 0, 7);
      g.fillStyle = "rgba(255,255,255,.78)";
      g.fill();
      g.restore();
    }
  }

  /** v60: حلقهٔ موج انفجار — لحظهٔ باز شدن درب، موج نور به بیرون می‌تاپد */
  function burstRing(t: number) {
    const u = t - 1.18;
    if (u <= 0 || u > 1.1) return;
    const C = P([0, H, 0]);
    const r = 40 + u * 300;
    g.save();
    g.globalCompositeOperation = "lighter";
    g.beginPath();
    g.ellipse(C[0], C[1] - 10, r * 1.15, r * 0.42, 0, 0, 7);
    g.strokeStyle = `rgba(255,224,130,${(0.5 * (1 - u / 1.1)).toFixed(3)})`;
    g.lineWidth = 7 * (1 - u / 1.1) + 1.5;
    g.stroke();
    g.restore();
  }

  /** v60: ذرات نور شناور — زندگی دائمی صندوق، طلایی برای جایزه و خاکستری برای پوچ */
  function motes(t: number, prize: boolean) {
    const C = P([0, H, 0]);
    g.globalCompositeOperation = "lighter";
    for (let i = 0; i < 16; i++) {
      const ph = t * 0.5 + rnd(i + 11) * 6.28;
      const x = C[0] + Math.sin(ph + i) * (60 + 120 * rnd(i));
      const y = C[1] - 40 - ((rnd(i + 33) * 260 + t * 14 * (0.5 + rnd(i + 5))) % 260);
      const r = 1.5 + 2.6 * rnd(i + 71);
      const a = 0.1 + 0.22 * (0.5 + 0.5 * Math.sin(ph * 2 + i * 2));
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.fillStyle = prize ? `rgba(255,214,110,${a.toFixed(3)})` : `rgba(180,196,214,${a.toFixed(3)})`;
      g.fill();
    }
    g.globalCompositeOperation = "source-over";
  }

  const cl = (t: number) => Math.max(0, Math.min(1, t));

  /** the full ceremony timeline — t in seconds, 0..4.5 */
  function draw(t: number, outcome: Chest3DOutcome) {
    g.globalCompositeOperation = "source-over";
    g.clearRect(0, 0, canvas.width, canvas.height);
    light(300, 360, 360, 0.55, "105,62,22");

    const k = cl((t - 1.2) / 1.1);
    const o = k < 1 ? 1 + 2.7 * Math.pow(k - 1, 3) + 1.7 * Math.pow(k - 1, 2) : 1;
    const a = o * 1.85;
    const sh = t > 0.4 && t < 1.2 ? Math.sin(t * 55) * 7 * (t - 0.4) : 0;
    const glow = cl((t - 1.15) / 0.5);

    // floor shadow
    g.save();
    g.translate(300, 500);
    g.scale(1, 0.25);
    light(0, 0, 260, 0.8, "0,0,0");
    g.restore();

    g.save();
    g.translate(sh, 0);

    const C = P([0, H, 0]);
    motes(t, outcome === "prize"); /* v60: ذرات شناور */
    if (outcome === "prize") {
      // god rays fanning out of the lid
      g.globalCompositeOperation = "lighter";
      for (let i = 0; i < 14; i++) {
        const an = -Math.PI * ((i + 0.5) / 14) + Math.sin(t + i) * 0.06;
        g.beginPath();
        g.moveTo(C[0], C[1]);
        g.lineTo(C[0] + Math.cos(an - 0.05) * 420, C[1] + Math.sin(an - 0.05) * 420);
        g.lineTo(C[0] + Math.cos(an + 0.05) * 420, C[1] + Math.sin(an + 0.05) * 420);
        g.fillStyle = `rgba(255,200,90,${(0.09 * glow).toFixed(3)})`;
        g.fill();
      }
      g.globalCompositeOperation = "source-over";
      burstRing(t); /* v60: موج انفجار لحظهٔ باز شدن */
    }

    let T: unknown;
    if (a > 0.9) T = lid(a);
    walls(false);
    if (k > 0 && outcome === "prize") { treasure(); gemGlint(); }
    walls(true);
    if (a <= 0.9) T = lid(a);
    void T;

    // the lock: shakes with the chest, then flies up and fades
    const f = cl((t - 0.95) / 0.55);
    const l = P([0, H - 0.12, Z + 0.06]);
    const ly = l[1] + f * f * 130;
    g.save();
    g.globalAlpha = 1 - cl((f - 0.7) / 0.3);
    g.translate(l[0], ly);
    g.rotate(f * 1.2);
    g.strokeStyle = lockStroke;
    g.lineWidth = 8;
    g.beginPath();
    g.arc(0, -14 - (f > 0 ? 8 : 0), 16, Math.PI, 0);
    g.lineTo(16, 0);
    g.stroke();
    g.fillStyle = goldCss;
    if (typeof g.roundRect === "function") {
      g.beginPath();
      g.roundRect(-27, -12, 54, 52, 10);
      g.fill();
    } else {
      g.fillRect(-27, -12, 54, 52);
    }
    g.fillStyle = "#2a1706";
    dot([0, 9], 8, "#2a1706");
    g.fillRect(-3, 10, 6, 18);
    g.restore();

    g.globalCompositeOperation = "lighter";
    if (outcome === "prize") {
      light(C[0], C[1], 230, 0.65 * glow * (1 - 0.45 * cl((t - 2) / 1.5)), "255,190,70");
    } else {
      light(C[0], C[1], 210, 0.16 * glow, "196,202,212");
    }
    if (t < 1.2) light(l[0], l[1], 70, 0.3 + 0.25 * Math.sin(t * 10), "80,230,255");

    if (outcome === "prize") {
      const u = t - 1.4;
      if (u > 0)
        for (let i = 0; i < 90; i++) {
          const s = u - rnd(i + 7) * 0.5;
          if (s < 0 || s > 1.9) continue;
          const x = C[0] + (rnd(i) - 0.5) * 520 * s;
          const y = C[1] - (220 + 330 * rnd(i + 40)) * s + 260 * s * s;
          const r = (3 + 5 * rnd(i + 80)) * (1 - s / 1.9);
          g.fillStyle = ["#ffd45a", "#fff3c0", "#5eeee0", "#f08aff"][i % 4];
          g.beginPath();
          for (let j = 0; j < 8; j++) {
            const R = j % 2 ? r * 0.4 : r * 2;
            g.lineTo(x + Math.cos(j * 0.785) * R, y + Math.sin(j * 0.785) * R);
          }
          g.fill();
        }
      coinFountain(t); /* v60: فوارهٔ سکه‌های براق */
      light(C[0], C[1], 480, Math.max(0, 0.8 - Math.abs(t - 1.55) * 2.5), "255,240,200");
    } else {
      dust(t);
    }

    g.restore();
    g.globalCompositeOperation = "source-over";
  }

  /* ————— loop control ————— */
  let raf = 0;
  let mode: "idle" | "playing" | "done" = "idle";
  let t0 = 0;
  let outcome: Chest3DOutcome = "prize";

  function frame(now: number) {
    raf = 0;
    yaw = 0.5 + 0.05 * Math.sin(now / 900); // gentle living sway
    if (mode === "idle") {
      draw(0.22 + 0.06 * Math.sin(now / 650), outcome);
    } else {
      const t = Math.min(4.5, (now - t0) / 1000);
      draw(t, outcome);
      if (t >= 4.5) { mode = "done"; return; } // settled — stop repainting
    }
    raf = requestAnimationFrame(frame);
  }

  raf = requestAnimationFrame(frame);

  return {
    play(o: Chest3DOutcome) {
      outcome = o;
      mode = "playing";
      t0 = performance.now();
      if (!raf) raf = requestAnimationFrame(frame);
    },
    finish() {
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      mode = "done";
      draw(4.5, outcome);
    },
    destroy() {
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      mode = "done";
    },
  };
}
