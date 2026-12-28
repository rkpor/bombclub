/**
 * v79 — پینت‌بال بمب کلاب — رندرر بوم (view)
 * ─────────────────────────────────────────────
 * رندر بالا-به-پایین زمین: لایهٔ رنگ‌پاش روی بوم کمکی، سنگرهای بادی با سایه،
 * بازیکن‌ها با نوار جان و نام، گلوله‌های رنگ، پیکاپ‌های درخشان و دوربین دنبال‌کننده.
 * همهٔ متن‌ها فارسی و RTL-سازگار.
 */
import {
  BUFF_RAPID,
  BUFF_SHIELD,
  BUFF_TRIPLE,
  MARKER_LIST,
  MAX_HP,
  MODES,
  PAINT,
  clamp,
  type GameMap,
  type Team,
} from "./core";
import type { World, WorldPlayer } from "./world";

const INK = "#14122b";
const LINE = "rgba(255,255,255,.055)";

/** ظرف رندر — یک‌بار برای هر مسابقه ساخته می‌شود */
export class View {
  private cvs: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  /** بوم رنگ‌پاش — هر خانهٔ گرید PX px */
  private paintCvs: HTMLCanvasElement;
  private pctx: CanvasRenderingContext2D;
  private px = 7;
  /** جلوه‌های گذرا */
  private pops: { x: number; y: number; r: number; life: number; max: number; team: Team; kind: number }[] = [];
  private shake = 0;
  camX = 0;
  camY = 0;
  private zoom = 30;

  constructor(cvs: HTMLCanvasElement, private map: GameMap) {
    this.cvs = cvs;
    const ctx = cvs.getContext("2d");
    if (!ctx) throw new Error("paintball: canvas 2d unavailable");
    this.ctx = ctx;
    this.paintCvs = document.createElement("canvas");
    this.pctx = this.paintCvs.getContext("2d") as CanvasRenderingContext2D;
    this.paintCvs.width = Math.round(map.w * this.px);
    this.paintCvs.height = Math.round(map.h * this.px);
    this.camX = map.w / 2;
    this.camY = map.h / 2;
  }

  /** رویدادهای دنیا را به جلوه‌های گذرا تبدیل کن */
  consumeFx(world: World): void {
    for (const ev of world.fx) {
      if (ev[0] === "splat") {
        const [, x, y, r, team] = ev;
        this.splatPaint(x, y, r, team);
      } else if (ev[0] === "impact") {
        const [, x, y, kind] = ev;
        this.pops.push({ x, y, r: kind === 2 ? 0.5 : 0.34, life: 14, max: 14, team: 0, kind });
        this.shake = Math.min(5, this.shake + (kind === 0 ? 1.6 : 0.7));
      } else if (ev[0] === "burst") {
        const [, x, y, team] = ev;
        this.pops.push({ x, y, r: 2.6, life: 22, max: 22, team, kind: 3 });
        this.shake = Math.min(7, this.shake + 4);
      } else if (ev[0] === "kill") {
        const [, x, y, team] = ev;
        this.pops.push({ x, y, r: 1.5, life: 20, max: 20, team, kind: 4 });
      }
    }
    world.fx.length = 0;
  }

  /** پاشش رنگ روی بوم کمکی — دایره‌های تصادفی با بذر */
  private splatPaint(x: number, y: number, r: number, team: Team): void {
    const c = PAINT[team];
    const R = r * this.px;
    const cx = x * this.px;
    const cy = y * this.px;
    const g = this.pctx;
    g.globalAlpha = 0.92;
    g.fillStyle = c;
    g.beginPath();
    g.arc(cx, cy, R, 0, Math.PI * 2);
    g.fill();
    for (let i = 0; i < 4; i++) {
      const a = (i * 2.399 + r * 7) % (Math.PI * 2);
      const d = R * (0.55 + ((i * 37 + r * 91) % 100) / 160);
      g.beginPath();
      g.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, R * (0.3 + ((i * 53 + r * 17) % 100) / 420), 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
  }

  /** دوربین را به سمت بازیکن ببر */
  follow(target: WorldPlayer | null, dtMs: number): void {
    if (!target) return;
    const k = Math.min(1, dtMs / 90);
    this.camX += (target.sim.x - this.camX) * k;
    this.camY += (target.sim.y - this.camY) * k;
    this.shake *= Math.max(0, 1 - dtMs / 110);
  }

  resize(): void {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const rect = this.cvs.getBoundingClientRect();
    const w = Math.max(320, Math.round(rect.width * dpr));
    const h = Math.max(320, Math.round(rect.height * dpr));
    if (this.cvs.width !== w || this.cvs.height !== h) {
      this.cvs.width = w;
      this.cvs.height = h;
    }
    /* زوم: عرض دید حدود ۱۱ متر روی موبایل، بیشتر روی دسکتاپ */
    const viewM = rect.width < 480 ? 10.5 : 13.5;
    this.zoom = (w / dpr / viewM) * dpr;
  }

  draw(world: World, me: WorldPlayer | null, nowMs: number): void {
    const ctx = this.ctx;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = this.cvs.width / dpr;
    const H = this.cvs.height / dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const sx = this.shake > 0.2 ? (Math.random() - 0.5) * this.shake : 0;
    const sy = this.shake > 0.2 ? (Math.random() - 0.5) * this.shake : 0;
    const z = this.zoom;
    const camX = this.camX + sx / z;
    const camY = this.camY + sy / z;
    const toX = (mx: number): number => W / 2 + (mx - camX) * z;
    const toY = (my: number): number => H / 2 + (my - camY) * z;

    /* پس‌زمینهٔ زمین */
    ctx.fillStyle = INK;
    ctx.fillRect(0, 0, W, H);

    /* لایهٔ رنگ‌پاش */
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(
      this.paintCvs,
      toX(0),
      toY(0),
      this.map.w * z,
      this.map.h * z,
    );

    /* خطوط زمین */
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 1;
    ctx.strokeRect(toX(0), toY(0), this.map.w * z, this.map.h * z);
    const half = this.map.h / 2;
    ctx.setLineDash([8, 10]);
    ctx.beginPath();
    ctx.moveTo(toX(0), toY(half));
    ctx.lineTo(toX(this.map.w), toY(half));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(toX(this.map.w / 2), toY(half), 3.2 * z, 0, Math.PI * 2);
    ctx.stroke();

    /* سنگرها */
    for (const b of this.map.bunkers) {
      const bx = toX(b.x);
      const by = toY(b.y);
      const br = b.r * z;
      /* سایه */
      ctx.fillStyle = "rgba(0,0,0,.45)";
      this.bunkerPath(ctx, b, bx + br * 0.12, by + br * 0.18);
      ctx.fill();
      /* بدنه */
      this.bunkerPath(ctx, b, bx, by);
      this.bunkerFill(ctx, b, by);
      ctx.fill();
      /* خط لبه */
      this.bunkerPath(ctx, b, bx, by);
      ctx.strokeStyle = "rgba(255,255,255,.4)";
      ctx.lineWidth = Math.max(1.2, z * 0.045);
      ctx.stroke();
      /* برق */
      ctx.save();
      this.bunkerPath(ctx, b, bx, by);
      ctx.clip();
      const gg = ctx.createLinearGradient(bx - br, by - br, bx + br * 0.4, by + br);
      gg.addColorStop(0, "rgba(255,255,255,.28)");
      gg.addColorStop(0.55, "rgba(255,255,255,0)");
      ctx.fillStyle = gg;
      ctx.fillRect(bx - br * 1.6, by - br * 1.6, br * 3.2, br * 3.2);
      ctx.restore();
    }

    /* پیکاپ‌ها */
    const BUFF_KINDS = ["", "#fbbf24", "#f472b6", "#60a5fa"];
    for (const k of world.pickups) {
      if (!k.kind) continue;
      const x = toX(k.x);
      const y = toY(k.y);
      const pulse = 1 + Math.sin(nowMs / 180 + k.x) * 0.12;
      ctx.fillStyle = "rgba(0,0,0,.4)";
      ctx.beginPath();
      ctx.arc(x, y, 12 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = BUFF_KINDS[k.kind] ?? "#fff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 12 * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = BUFF_KINDS[k.kind] ?? "#fff";
      if (k.kind === BUFF_SHIELD) {
        ctx.beginPath();
        ctx.moveTo(x, y - 7);
        ctx.quadraticCurveTo(x + 6, y - 4, x + 5, y + 2);
        ctx.quadraticCurveTo(x + 3, y + 6, x, y + 8);
        ctx.quadraticCurveTo(x - 3, y + 6, x - 5, y + 2);
        ctx.quadraticCurveTo(x - 6, y - 4, x, y - 7);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(x, y, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    /* گلوله‌ها */
    for (const b of world.bulletsForView()) {
      const x = toX(b.x);
      const y = toY(b.y);
      ctx.fillStyle = PAINT[b.team];
      ctx.beginPath();
      ctx.arc(x, y, Math.max(2.5, 0.2 * z), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,.5)";
      ctx.beginPath();
      ctx.arc(x - Math.max(0.8, 0.07 * z), y - Math.max(0.8, 0.07 * z), Math.max(1, 0.08 * z), 0, Math.PI * 2);
      ctx.fill();
    }

    /* نارنجک‌ها */
    for (const n of world.nadesForView()) {
      const x = toX(n.x);
      const y = toY(n.y);
      ctx.fillStyle = "#2b2b3d";
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = PAINT[n.team];
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }

    /* جلوه‌های گذرا */
    for (let i = this.pops.length - 1; i >= 0; i--) {
      const p = this.pops[i];
      const t = p.life / p.max;
      p.life--;
      if (p.life <= 0) {
        this.pops.splice(i, 1);
        continue;
      }
      const x = toX(p.x);
      const y = toY(p.y);
      if (p.kind === 3) {
        ctx.strokeStyle = PAINT[p.team];
        ctx.globalAlpha = t * 0.9;
        ctx.lineWidth = 4 * t + 1;
        ctx.beginPath();
        ctx.arc(x, y, p.r * z * (1.6 - t), 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 4) {
        ctx.strokeStyle = "#fff";
        ctx.globalAlpha = t * 0.8;
        ctx.lineWidth = 2.5;
        const rr = (1 - t) * p.r * z * 1.7;
        ctx.beginPath();
        ctx.arc(x, y, rr, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = "rgba(255,255,255,.85)";
        ctx.globalAlpha = t * 0.7;
        ctx.beginPath();
        ctx.arc(x, y, 2 + t * 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    /* بازیکن‌ها */
    for (const p of world.players.values()) {
      const x = toX(p.sim.x);
      const y = toY(p.sim.y);
      const r = 0.45 * z;
      if (p.alive) {
        /* حلقهٔ محافظ */
        if (p.safeUntil > world.tick) {
          ctx.strokeStyle = "rgba(255,255,255,.55)";
          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(x, y, r + 5, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        if (p.shield > 0) {
          ctx.strokeStyle = "rgba(96,165,250,.9)";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(x, y, r + 3.4, 0, Math.PI * 2);
          ctx.stroke();
        }
        /* بدنه */
        ctx.fillStyle = "rgba(0,0,0,.5)";
        ctx.beginPath();
        ctx.ellipse(x, y + r * 0.28, r * 1.04, r * 0.82, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = PAINT[p.team];
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = p === me ? "#ffffff" : "rgba(0,0,0,.45)";
        ctx.lineWidth = p === me ? 2.6 : 1.6;
        ctx.stroke();
        /* لولهٔ تفنگ */
        ctx.strokeStyle = "#0e0c22";
        ctx.lineWidth = Math.max(3, 0.17 * z);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(p.sim.a) * r * 0.4, y + Math.sin(p.sim.a) * r * 0.4);
        ctx.lineTo(x + Math.cos(p.sim.a) * (r + 0.42 * z), y + Math.sin(p.sim.a) * (r + 0.42 * z));
        ctx.stroke();
        /* باف چرخش سریع */
        if (p.sim.bf === BUFF_RAPID || p.sim.bf === BUFF_TRIPLE) {
          ctx.strokeStyle = p.sim.bf === BUFF_RAPID ? "#fbbf24" : "#f472b6";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(x, y, r + 6.5, nowMs / 140, nowMs / 140 + Math.PI * 1.3);
          ctx.stroke();
        }
        /* نوار جان */
        const hw = r * 2.1;
        ctx.fillStyle = "rgba(0,0,0,.55)";
        ctx.fillRect(x - hw / 2, y - r - 11, hw, 4.5);
        ctx.fillStyle = p.hp >= 4 ? "#4ade80" : p.hp >= 2 ? "#fbbf24" : "#f87171";
        ctx.fillRect(x - hw / 2 + 1, y - r - 10.2, (hw - 2) * (p.hp / MAX_HP), 3);
        /* نام */
        ctx.font = `700 ${Math.max(9, z * 0.32)}px Vazirmatn, Tahoma, sans-serif`;
        ctx.textAlign = "center";
        ctx.fillStyle = p === me ? "#fff" : "rgba(255,255,255,.82)";
        ctx.fillText(p.name, x, y + r + Math.max(12, z * 0.42));
      } else if (p === me) {
        /* شمارش تولد دوباره */
        const left = Math.max(0, Math.ceil((p.respawnAt - world.tick) / 30));
        ctx.font = "800 15px Vazirmatn, Tahoma, sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "#fff";
        ctx.fillText(`${left}`, x, y);
      }
    }

    /* مینی‌مپ */
    this.minimap(ctx, W, H, world, me);
  }

  private bunkerPath(ctx: CanvasRenderingContext2D, b: GameMap["bunkers"][number], bx: number, by: number): void {
    if (b.pts) {
      ctx.beginPath();
      for (let i = 0; i < b.pts.length; i += 2) {
        const px = bx + (b.pts[i] - b.x) * this.zoom;
        const py = by + (b.pts[i + 1] - b.y) * this.zoom;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    } else {
      ctx.beginPath();
      ctx.arc(bx, by, b.r * this.zoom, 0, Math.PI * 2);
    }
  }

  private bunkerFill(ctx: CanvasRenderingContext2D, b: GameMap["bunkers"][number], by: number): void {
    const kindColors: Record<string, [string, string]> = {
      can: ["#3f6fb5", "#1c3a68"],
      brick: ["#b1553e", "#6d2d1e"],
      dorito: ["#e0a23c", "#9c5f14"],
      snake: ["#59b1a1", "#1f5c53"],
      pool: ["#3aa9d8", "#175b7d"],
    };
    const [c0, c1] = kindColors[b.kind] ?? ["#3f6fb5", "#1c3a68"];
    const rr = b.r * this.zoom;
    const g = ctx.createLinearGradient(0, by - rr, 0, by + rr);
    g.addColorStop(0, c0);
    g.addColorStop(1, c1);
    ctx.fillStyle = g;
  }

  /** مینی‌مپ گوشهٔ زمین — کل میدان + نقطهٔ خودت */
  private minimap(ctx: CanvasRenderingContext2D, W: number, H: number, world: World, me: WorldPlayer | null): void {
    const mw = 74;
    const mh = Math.round((mw * this.map.h) / this.map.w);
    const pad = 10;
    const x0 = W - mw - pad;
    const y0 = H - mh - pad - 64;
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = "rgba(8,7,20,.78)";
    ctx.beginPath();
    if (typeof ctx.roundRect === "function") ctx.roundRect(x0 - 4, y0 - 4, mw + 8, mh + 8, 10);
    else ctx.rect(x0 - 4, y0 - 4, mw + 8, mh + 8);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,.25)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.drawImage(this.paintCvs, x0, y0, mw, mh);
    const k = mw / this.map.w;
    for (const b of this.map.bunkers) {
      ctx.fillStyle = "rgba(0,0,0,.5)";
      ctx.beginPath();
      ctx.arc(x0 + b.x * k, y0 + b.y * k, Math.max(1.4, b.r * k), 0, Math.PI * 2);
      ctx.fill();
    }
    for (const p of world.players.values()) {
      if (!p.alive) continue;
      ctx.fillStyle = p === me ? "#ffffff" : PAINT[p.team];
      ctx.beginPath();
      ctx.arc(x0 + p.sim.x * k, y0 + p.sim.y * k, p === me ? 3.4 : 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /** شمارش معکوس پیش از شروع روی بوم */
  drawCountdown(world: World): void {
    if (world.phase !== "ready") return;
    const ctx = this.ctx;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = this.cvs.width / dpr;
    const H = this.cvs.height / dpr;
    const left = Math.max(1, Math.ceil((world.phaseEnds - world.tick) / 30));
    ctx.save();
    ctx.font = `900 ${Math.min(120, W * 0.22)}px Vazirmatn, Tahoma, sans-serif`;
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(0,0,0,.4)";
    ctx.fillText(`${left}`, W / 2 + 3, H * 0.44 + 3);
    ctx.fillStyle = "#fff";
    ctx.fillText(`${left}`, W / 2, H * 0.44);
    ctx.restore();
  }

  /** برچسب امتیاز دو تیم روی بوم (توضیر: درصد پوشش — حذفی: کشتار) */
  scoreOf(world: World): [number, number] {
    return MODES[world.mode].target ? world.kills : this.coveragePct(world);
  }

  private coveragePct(world: World): [number, number] {
    const total = Math.max(1, world.cells[0] + world.cells[1]);
    const a = Math.round((world.cells[0] / total) * 100);
    return [a, 100 - a];
  }

  ammoOf(p: WorldPlayer | null): { ammo: number; mag: number; reloading: boolean; rlLeft: number } {
    if (!p) return { ammo: 0, mag: 0, reloading: false, rlLeft: 0 };
    const m = MARKER_LIST[p.sim.mk];
    return { ammo: p.sim.ammo, mag: m.mag, reloading: p.sim.rl > 0, rlLeft: p.sim.rl };
  }

  hpOf(p: WorldPlayer | null): number {
    return p ? clamp(p.hp, 0, MAX_HP) : 0;
  }
}
