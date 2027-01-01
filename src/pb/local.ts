/**
 * v80 — پینت‌بال تلگرامی بمب کلاب — موتور مسابقهٔ محلی (LocalMatch)
 * ─────────────────────────────────────────────
 * بازی کاملِ آپلودشده «رنگ‌جنگ» حالا صددرصد داخل بمب کلاب اجرا می‌شود:
 * دنیای izomورفیک (pb/game) همان شبیه‌سازی سرور را روی مرورگر اجرا می‌کند،
 * ربات‌های BotBrain مثل سرور واقعی فرمان می‌دهند و بازیکن انسانی از طریق
 * Input (جوی‌استیک لمسی / کیبورد و موس) همان مسیر فرمان سرور را می‌رود.
 * رویدادها → جلوه‌های سه‌بعدی (view3d/fx) + رنگ زمین (view3d/paint) + صدا و HUD.
 * بدون شبکه — دقیقاً الگوی Attract و Play بازی اصلی، ولی همه‌چیز محلی.
 */
import {
  BULLET_R,
  BTN_FIRE,
  BTN_NADE,
  BTN_RELOAD,
  CELL,
  DT,
  MARKER_LIST,
  MAX_HP,
  MODES,
  NADE_COOLDOWN,
  PB_TUNE,
  PHRASES,
  PLAYER_R,
  TICK_HZ,
  angleTo,
  clamp,
  type MarkerId,
  type ModeId,
  type Team,
} from "./game/config";
import type { Cmd } from "./game/sim";
import { eachCell } from "./game/grid";
import { MAPS, type GameMap, type MapId } from "./game/maps";
import { canSee, segCircle } from "./game/physics";
import { F_SAFE, F_SHIELD, IMPACT_PLAYER, type Ev, type GamePhase } from "./game/protocol";
import { BotBrain } from "./game/bots";
import { World, type WorldPlayer } from "./game/world";
import { fa } from "./client/format";
import type { Input } from "./client/input";
import type { Sound } from "./client/sound";
import { Labels } from "./client/labels";
import { Store } from "./client/store";
import { tuneBool, tuneNum, tuneStr } from "@/lib/tune";
import type { ActorFrame } from "./view3d/actors";
import type { GameView } from "./view3d/game-view";

export interface FeedItem {
  id: number;
  by: string;
  byTeam: Team;
  victim: string;
  victimTeam: Team;
  /** شاخص اسلحه — ۳ یعنی نارنجک */
  weapon: number;
  mine: boolean;
}

export interface HudState {
  phase: GamePhase;
  mode: ModeId;
  team: Team;
  /** ثانیهٔ کامل باقی‌ماندهٔ فاز */
  clock: number;
  /** حذفی‌ها، یا پوشش زمین بر حسب دهم درصد */
  score: [number, number];
  alive: boolean;
  hp: number;
  /** ثانیه تا تولد دوباره */
  respawn: number;
  killer: string;
  mk: number;
  ammo: number;
  reloading: boolean;
  /** ثانیه تا نارنجک بعدی — صفر یعنی آماده */
  nade: number;
  buff: number;
  shield: number;
  feed: FeedItem[];
  shout: { id: number; text: string } | null;
  /** با هر ضربه یک واحد بالا می‌رود تا لایهٔ رنگ روی گاگل بپاشد */
  splashes: number;
  /** با شروع هر راند یکی بالا می‌رود */
  round: number;
  net: "ok" | "slow" | "lost";
}

type PaintListener = (x: number, y: number, r: number, paint: number) => void;

export const FRESH_HUD: HudState = {
  phase: "ready",
  mode: "turf",
  team: 0,
  clock: 0,
  score: [0, 0],
  alive: true,
  hp: MAX_HP,
  respawn: 0,
  killer: "",
  mk: 0,
  ammo: 0,
  reloading: false,
  nade: 0,
  buff: 0,
  shield: 0,
  feed: [],
  shout: null,
  splashes: 0,
  round: 0,
  net: "ok",
};

/** زاویهٔ چسباندن نشانهٔ لمسی به دشمن — v81: از پنل مدیریت کنترل می‌شود */
/* v82: ثانیهٔ آماده‌باش از استودیو — پیش‌فرض همان ۳ ثانیه */
const readyTicks = (): number => Math.max(1, Math.round(tuneNum("pbReadySec", 3))) * TICK_HZ;

export interface LocalResultRow {
  id: number;
  name: string;
  team: Team;
  kills: number;
  deaths: number;
  cells: number;
  mvp: boolean;
}

export interface LocalResult {
  win: Team | -1;
  mode: ModeId;
  /** امتیاز نمایشی — حذفی: تعداد، زمین: درصد نسبی */
  sc: [number, number];
  rows: LocalResultRow[];
  /** آمار خود بازیکن */
  kills: number;
  deaths: number;
  cells: number;
  secs: number;
}

export interface LocalOpts {
  mapId: MapId;
  mode: ModeId;
  marker: MarkerId;
  name: string;
  /** نام سه هم‌تیمی بعد از خود بازیکن */
  allies: string[];
  /** نام چهار حریف */
  foes: string[];
  /** ۰٫۳ تا ۰٫۹ — مهارت ربات‌ها */
  skill: number;
  /** مسابقهٔ دیباگ (?pbfast=1) — آماده‌باش کوتاه و پایان سریع برای تست خودکار */
  fast?: boolean;
}

/**
 * یک مسابقهٔ کامل ۴به۴ محلی: انسانی + سه ربات هم‌تیمی در برابر چهار ربات حریف.
 * رندر و صدا و HUD دقیقاً با معماری بازی اصلی (رنگ‌جنگ) جلو می‌رود.
 */
export class LocalMatch {
  readonly hud = new Store<HudState>({ ...FRESH_HUD, round: 1 });
  /** مقادیر ریز که HUD هر فریم می‌خواند */
  readonly gauge = { reload: 0, nade: 0, ammo: 1 };
  frames: ActorFrame[] = [];
  readonly world: World;
  readonly map: GameMap;
  readonly mode: ModeId;
  team: Team = 0;
  cols: number;
  rows: number;
  /** مالکیت هر خانهٔ زمین برای مینی‌مپ */
  owned: Uint8Array;
  private me: WorldPlayer;
  private onPaint: PaintListener | null = null;
  private prev = new Map<number, { x: number; y: number }>();
  private acc = 0;
  private aim = Math.PI / 2;
  private seq = 0;
  private lastBeep = -1;
  private feedId = 0;
  private phase: GamePhase = "ready";
  private ends = 0;
  private finished: LocalResult | null = null;
  private startAt = 0;
  private ballTeam = new Map<number, Team>();
  private remote: { x: number; y: number; a: number; hp: number; alive: boolean; fire: boolean } | null = null;
  private remoteSeq = 0;

  constructor(
    private readonly view: GameView,
    private readonly input: Input,
    private readonly sound: Sound,
    private readonly labels: Labels,
    opts: LocalOpts,
  ) {
    this.map = MAPS[opts.mapId];
    this.mode = opts.mode;
    this.cols = Math.round(this.map.w / CELL);
    this.rows = Math.round(this.map.h / CELL);
    this.owned = new Uint8Array(this.cols * this.rows);
    this.world = new World({
      map: this.map,
      mode: opts.mode,
      seed: (Math.random() * 2 ** 31) | 0,
    });
    this.me = this.world.addPlayer({ name: opts.name, team: 0, marker: opts.marker, bot: null });
    const mk = (): MarkerId => MARKER_LIST[(Math.random() * MARKER_LIST.length) | 0].id;
    for (const name of opts.allies) {
      this.world.addPlayer({
        name,
        team: 0,
        marker: mk(),
        bot: new BotBrain(clamp(opts.skill + (Math.random() * 0.14 - 0.05), 0.25, 0.95)),
      });
    }
    for (const name of opts.foes) {
      this.world.addPlayer({
        name,
        team: 1,
        marker: mk(),
        bot: new BotBrain(clamp(opts.skill + (Math.random() * 0.14 - 0.05), 0.25, 0.95)),
      });
    }
    this.view.loadMap(this.map);
    this.view.setRig("follow", 0, true);
    this.hud.set({ mode: opts.mode, team: 0, phase: "ready", clock: Math.ceil(readyTicks() / TICK_HZ) });
    if (opts.fast) {
      /* دیباگ: مسابقهٔ ۴۵ ثانیه‌ای (حذفی با هدف ۳) — فقط با پارامتر ?pbfast=1 */
      const spec = MODES[this.mode];
      spec.seconds = 45;
      spec.target = this.mode === "hunt" ? 3 : 0;
      this.world.begin(15);
      this.hud.set({ clock: 1 });
    } else {
      this.world.begin(readyTicks());
      /* v81: ثانیه و هدف مسابقه از استودیو به‌روزرسانی پنل مدیریت */
      const spec = MODES[this.mode];
      spec.seconds = Math.round(this.mode === "turf" ? tuneNum("pbTurfSec", 150) : tuneNum("pbHuntSec", 180));
      if (this.mode === "hunt") spec.target = Math.round(tuneNum("pbHuntTarget", 40));
    }
    this.startAt = Date.now();
    this.labels.clear();
    this.input.reset();
  }

  /** برای مینی‌مپ — هر لکهٔ تازه را گزارش می‌دهد */
  watchPaint(fn: PaintListener): () => void {
    this.onPaint = fn;
    return () => {
      if (this.onPaint === fn) this.onPaint = null;
    };
  }

  nameOf = (id: number): string => this.world.players.get(id)?.name ?? "";

  /* سینک آنلاین: وضعیت من برای حریف واقعی */
  netSnapshot(): { x: number; y: number; a: number; hp: number; alive: boolean; fire: boolean } {
    return { x: this.me.sim.x, y: this.me.sim.y, a: this.aim, hp: this.me.hp, alive: this.me.alive, fire: this.input.firing };
  }
  /* وضعیت حریف واقعی روی اولین بازیکن تیم مقابل می‌نشیند؛ بقیه ربات می‌مانند */
  applyRemote(st: { x: number; y: number; a: number; hp: number; alive: boolean; fire: boolean }): void {
    this.remote = st;
    const foe = [...this.world.players.values()].find((p) => p.team === 1);
    if (foe) foe.bot = null;
  }

  /** تعویض اسلحه برای تولد دوباره — مثل فرمان «marker» سرور بازی اصلی */
  setMarker(id: MarkerId): void {
    this.me.marker = id;
  }

  /** نتیجهٔ نهایی وقتی مسابقه تمام شده؛ در غیر این صورت null */
  get result(): LocalResult | null {
    return this.finished;
  }

  dispose(): void {
    this.labels.clear();
  }

  /* ————— حلقه — ————— */

  frame(dt: number): void {
    this.acc = Math.min(this.acc + dt, 0.25);
    while (this.acc >= DT) {
      this.acc -= DT;
      this.tick();
    }
    const k = this.acc / DT;
    const me = this.me;
    const prev = this.prev.get(me.id) ?? { x: me.sim.x, y: me.sim.y };
    const shown = {
      x: prev.x + (me.sim.x - prev.x) * k,
      y: prev.y + (me.sim.y - prev.y) * k,
    };

    /* فریم‌های همهٔ بازیکنان — همان الگوی Attract بازی اصلی */
    const frames: ActorFrame[] = [];
    for (const p of this.world.players.values()) {
      const from = this.prev.get(p.id) ?? { x: p.sim.x, y: p.sim.y };
      const jumped = Math.abs(from.x - p.sim.x) + Math.abs(from.y - p.sim.y) > 2;
      const isMe = p.id === me.id;
      frames.push({
        id: p.id,
        team: p.team,
        mk: p.sim.mk,
        x: jumped ? p.sim.x : isMe ? shown.x : from.x + (p.sim.x - from.x) * k,
        y: jumped ? p.sim.y : isMe ? shown.y : from.y + (p.sim.y - from.y) * k,
        a: p.sim.a,
        vx: p.sim.vx,
        vy: p.sim.vy,
        alive: p.alive,
        hp: p.hp,
        flags: (p.safeUntil > this.world.tick ? F_SAFE : 0) | (p.shield > 0 ? F_SHIELD : 0),
        me: isMe,
      });
    }
    this.frames = frames;
    this.view.actors.sync(frames, dt);

    const playing = me.alive && this.phase !== "over";
    /* v82: خط راهنمای نشانه با کلید استودیو */
    this.view.fx.aim(playing && this.phase === "live" && tuneBool("pbAimLine", true), shown.x, shown.y, this.aim, me.sim.mk);
    this.view.fx.touch(
      (x0, y0, x1, y1) =>
        frames.some(
          (o) =>
            o.alive &&
            o.team !== this.team &&
            segCircle(x0, y0, x1, y1, o.x, o.y, PLAYER_R + BULLET_R) >= 0,
        ),
      dt,
    );
    if (playing) this.view.follow(shown.x, shown.y, this.aim);

    const m = MARKER_LIST[me.sim.mk];
    const s = me.sim;
    this.gauge.reload = s.rl > 0 ? 1 - s.rl / m.reload : 0;
    this.gauge.ammo = s.ammo / m.mag;
    this.gauge.nade = 1 - s.nd / NADE_COOLDOWN;
    const left = this.clockLeft();
    this.hud.set({
      ammo: s.ammo,
      reloading: s.rl > 0,
      nade: Math.ceil(s.nd / TICK_HZ),
      clock: left,
      score: this.scoreOf(),
      alive: me.alive,
      hp: me.hp,
      respawn: me.alive ? 0 : Math.max(0, Math.ceil((me.respawnAt - this.world.tick) / TICK_HZ)),
      buff: s.bf,
      shield: me.shield,
      mk: s.mk,
      net: "ok",
    });
  }

  /** بعد از حرکت دوربین — برچسب نام‌ها */
  late(): void {
    this.labels.sync(this.phase === "over" ? [] : this.frames, this.nameOf, this.view);
  }

  private clockLeft(): number {
    return Math.max(0, Math.ceil((this.ends - this.world.tick) / TICK_HZ));
  }

  /** امتیاز نمایشی — حذفی: شمارش، زمین: درصد نسبی دو تیم */
  private scoreOf(): [number, number] {
    if (MODES[this.mode].target) return [this.world.kills[0], this.world.kills[1]];
    const total = Math.max(1, this.world.cells[0] + this.world.cells[1]);
    const a = Math.round((this.world.cells[0] / total) * 100);
    return [a, 100 - a];
  }

  /* ————— تیک شبیه‌سازی — ————— */

  private tick(): void {
    const w = this.world;
    this.snapshotPrev();
    const cmd = this.sample();
    /* v81 فیکس «کاراکتر حرکت نمی‌کند»: فرمان حالا با قالب سیمی همان سرور اصلی
       (آرایهٔ [s,mx,my,a,b]) فرستاده می‌شود — قبلاً آبجکت خام می‌رفت و در
       World.pushCmds بی‌صدا کنار گذاشته می‌شد؛ نتیجه: بازیکن انسانی کامل میخکوب بود. */
    w.pushCmds(this.me.id, [[cmd.s, cmd.mx, cmd.my, cmd.a, cmd.b]], w.tick);
    if (this.remote) {
      const foe = [...w.players.values()].find((p) => p.team === 1);
      if (foe) w.pushCmds(foe.id, [[++this.remoteSeq, 0, 0, Math.round(this.remote.a * 1000), this.remote.fire ? BTN_FIRE : 0]], w.tick);
    }
    w.step();
    if (this.remote) {
      const foe = [...w.players.values()].find((p) => p.team === 1);
      if (foe) {
        foe.sim.x = this.remote.x; foe.sim.y = this.remote.y; foe.sim.a = this.remote.a;
        foe.hp = this.remote.hp; foe.alive = this.remote.alive;
      }
    }
    this.processEvents();
    if (this.phase === "live") {
      const left = this.clockLeft();
      if (left !== this.lastBeep) {
        this.lastBeep = left;
        if (left > 0 && left <= 3) this.sound.beep(false);
      }
    }
    if (w.phase === "over" && !this.finished) this.finish();
  }

  private snapshotPrev(): void {
    for (const p of this.world.players.values()) {
      this.prev.set(p.id, { x: p.sim.x, y: p.sim.y });
    }
  }

  /** وضعیت کنترل‌ها را به یک فرمان شبیه‌سازی تبدیل می‌کند — پورت Play.sample */
  private sample(): Cmd {
    const inp = this.input;
    const me = this.me;
    const walk = inp.walk();
    let mx = walk.x;
    let my = walk.y;
    const len = Math.hypot(mx, my);
    if (len > 1) {
      mx /= len;
      my /= len;
    }

    if (inp.touch) {
      if (inp.aim.on && inp.aim.mag > 0.24) {
        this.aim = this.assist(Math.atan2(inp.aim.y, inp.aim.x));
      } else if (inp.aim.on) {
        this.aim = this.nearestFoe() ?? (len > 0.2 ? Math.atan2(my, mx) : this.aim);
      } else if (len > 0.2) {
        this.aim += angleTo(this.aim, Math.atan2(my, mx)) * 0.35;
      }
    } else {
      const at = this.view.groundAt(inp.mouse.x, inp.mouse.y);
      if (at) this.aim = Math.atan2(at.y - me.sim.y, at.x - me.sim.x);
    }

    let b = 0;
    if (inp.firing) b |= BTN_FIRE;
    if (inp.take("nade")) b |= BTN_NADE;
    if (inp.take("reload")) b |= BTN_RELOAD;
    this.aim = Math.atan2(Math.sin(this.aim), Math.cos(this.aim));
    return {
      s: ++this.seq,
      mx: Math.round(mx * 100),
      my: Math.round(my * 100),
      a: Math.round(this.aim * 1000),
      b,
    };
  }

  /** زاویه‌ای که با زمان پرواز گلوله از هدف متحرک جلوتر می‌ایستد */
  private lead(o: ActorFrame): number {
    const me = this.me;
    const d = Math.hypot(o.x - me.sim.x, o.y - me.sim.y);
    const t = d / MARKER_LIST[this.me.sim.mk].speed;
    return Math.atan2(o.y + o.vy * t - me.sim.y, o.x + o.vx * t - me.sim.x);
  }

  private targets(): ActorFrame[] {
    const range = MARKER_LIST[this.me.sim.mk].range;
    return this.frames.filter(
      (o) =>
        o.alive &&
        o.team !== this.team &&
        Math.hypot(o.x - this.me.sim.x, o.y - this.me.sim.y) < range &&
        canSee(this.me.sim, o, this.map),
    );
  }

  private assist(stick: number): number {
    let best = PB_TUNE.assist;
    let out = stick;
    for (const o of this.targets()) {
      const a = this.lead(o);
      const off = Math.abs(angleTo(stick, a));
      if (off < best) {
        best = off;
        out = stick + angleTo(stick, a) * 0.95;
      }
    }
    return out;
  }

  private nearestFoe(): number | null {
    let best: ActorFrame | null = null;
    let bestD = Infinity;
    for (const o of this.targets()) {
      const d = Math.hypot(o.x - this.me.sim.x, o.y - this.me.sim.y);
      if (d < bestD) {
        bestD = d;
        best = o;
      }
    }
    return best ? this.lead(best) : null;
  }

  /* ————— رویدادها → جلوه / صدا / HUD — ————— */

  private processEvents(): void {
    const w = this.world;
    for (const e of w.events) this.perform(e);
    w.events = [];
  }

  private near(x: number, y: number): { gain: number; pan: number } {
    const me = this.me;
    const d = Math.hypot(x - me.sim.x, y - me.sim.y);
    const side = x - me.sim.x;
    return { gain: clamp(1 - d / 19, 0, 1) ** 1.6, pan: clamp(side / 11, -0.9, 0.9) };
  }

  private perform(e: Ev): void {
    const { fx, paint, actors } = this.view;
    const sound = this.sound;
    const w = this.world;
    switch (e[0]) {
      case "b": {
        const x = e[4] / 100;
        const y = e[5] / 100;
        const team = w.players.get(e[3])?.team ?? 0;
        this.ballTeam.set(e[2], team);
        fx.fire({ key: e[2], x, y, a: e[6] / 1000, mk: e[7], team, seed: e[9] });
        actors.kick(e[3]);
        const n = this.near(x, y);
        sound.shot(e[7], 0.4 + n.gain * 0.6, n.pan);
        break;
      }
      case "x": {
        const x = e[3] / 100;
        const y = e[4] / 100;
        fx.end(e[2], x, y, e[5], e[6] / 1000, this.ballTeam.get(e[2]) ?? 0);
        this.ballTeam.delete(e[2]);
        const n = this.near(x, y);
        sound.splat(0.35 + n.gain * (e[5] === IMPACT_PLAYER ? 0.65 : 0.35), n.pan);
        break;
      }
      case "p": {
        const x = e[2] / 100;
        const y = e[3] / 100;
        paint.add(x, y, e[4] / 100, e[5], e[6]);
        eachCell(this.cols, this.rows, x, y, e[4] / 100, (i) => (this.owned[i] = e[5] + 1));
        this.onPaint?.(x, y, e[4] / 100, e[5]);
        break;
      }
      case "h":
        actors.flash(e[2]);
        if (e[3] === this.me.id && e[2] !== this.me.id) {
          if (e[4] > 0) sound.hit();
          else sound.blocked();
        }
        if (e[2] === this.me.id && e[4] > 0) {
          sound.hurt();
          buzz("heavy");
          /* v82: شدت لرزش دوربین از استودیو — صفر یعنی کاملاً ثابت */
          this.view.bump(0.25 * (tuneNum("pbCameraShake", 100) / 100));
          this.hud.set({ splashes: this.hud.get().splashes + 1 });
        }
        break;
      case "k":
        this.onKill(e[2], e[3], e[4], e[5]);
        break;
      case "r":
        break;
      case "n": {
        const team = w.players.get(e[3])?.team ?? 0;
        fx.throwNade(e[2], e[4] / 100, e[5] / 100, e[6] / 100, e[7] / 100, team);
        if (e[3] !== this.me.id) sound.toss();
        break;
      }
      case "o": {
        const x = e[3] / 100;
        const y = e[4] / 100;
        fx.burstNade(e[2], x, y, e[5]);
        const n = this.near(x, y);
        sound.boom(Math.max(0.12, n.gain), n.pan);
        this.view.bump(n.gain * 0.6 * (tuneNum("pbCameraShake", 100) / 100));
        break;
      }
      case "u":
        fx.setPickup(e[2], e[3]);
        break;
      case "t": {
        fx.setPickup(e[2], 0);
        const at = this.map.pickups[e[2]];
        if (at) fx.ring(at.x, at.y, 2);
        if (e[3] === this.me.id) {
          sound.pickup();
          buzz("medium");
          this.shout(["", "رگبار!", "سه‌تایی!", "سپر!"][e[4]] ?? "");
        }
        break;
      }
      case "g":
        this.phase = e[2];
        this.ends = e[3];
        this.hud.set({ phase: e[2] });
        if (e[2] === "live") {
          sound.beep(true);
          buzz("medium");
          this.shout("شلیک!");
        }
        break;
      case "s":
        /* v82: گفت‌وگوی ربات‌ها با کلید استودیو خاموش می‌شود */
        if (tuneBool("pbBotChatter", true)) this.labels.say(e[2], PHRASES[e[3]] ?? "");
        if (e[2] !== this.me.id) sound.tap();
        break;
    }
  }

  private onKill(victim: number, by: number, weapon: number, streak: number): void {
    const v = this.world.players.get(victim);
    const k = this.world.players.get(by);
    if (!v) return;
    const frame = this.frames.find((f) => f.id === victim);
    if (frame) this.view.fx.spray(frame.x, frame.y, 0.8, v.team === 0 ? 1 : 0, Math.round(tuneNum("pbvSplashBoost", 28)), 4.2);

    if (k) {
      const item: FeedItem = {
        id: ++this.feedId,
        by: k.name,
        byTeam: k.team,
        victim: v.name,
        victimTeam: v.team,
        weapon,
        mine: by === this.me.id || victim === this.me.id,
      };
      this.hud.set({ feed: [...this.hud.get().feed.slice(-2), item] });
    }
    if (by === this.me.id) {
      this.sound.kill();
      buzz("success");
      /* v82: پیام زنجیرهٔ حذف با کلید جداگانه از استودیو */
      if (tuneBool("pbStreakMsg", true)) {
        this.shout(
          streak >= 5 ? "کسی جلودارت نیست!" : streak >= 2 ? `${fa(streak)} حذف پشت هم!` : `${v.name} حذف شد`,
        );
      }
    }
    if (victim === this.me.id) {
      this.sound.out();
      buzz("error");
      this.view.bump(0.6);
      this.hud.set({ killer: k?.name ?? "", splashes: this.hud.get().splashes + 2 });
    }
  }

  private shout(text: string): void {
    if (!text) return;
    /* v82: کلید شعارهای بزرگ وسط صفحه از استودیو */
    if (!tuneBool("pbShout", true)) return;
    this.hud.set({ shout: { id: performance.now(), text } });
  }

  /* ————— پایان مسابقه — ————— */

  private finish(): void {
    const w = this.world;
    const win: Team | -1 =
      w.winner === -1 || w.winner === 0 || w.winner === 1 ? w.winner : -1;
    const sc = this.scoreOf();
    const rows: LocalResultRow[] = [];
    for (const p of w.players.values()) {
      rows.push({
        id: p.id,
        name: p.name,
        team: p.team,
        kills: p.stats.kills,
        deaths: p.stats.deaths,
        cells: p.stats.cells,
        mvp: false,
      });
    }
    rows.sort((a, b) => b.kills * 2 + b.cells * 0.02 - (a.kills * 2 + a.cells * 0.02));
    const best = rows[0];
    if (best) best.mvp = true;
    const mine = this.me.stats;
    this.finished = {
      win,
      mode: this.mode,
      sc,
      rows,
      kills: mine.kills,
      deaths: mine.deaths,
      cells: mine.cells,
      secs: Math.round((Date.now() - this.startAt) / 1000),
    };
  }
}

 /** لرزش گوشی — اگر سخت‌افزار پشتیبانی کند؛ v81: کلید اصلی لرزش از پنل مدیریت
  *  v82: شدت لرزش (sndHapticLevel) + گارد شبانهٔ لرزش (sndHapticNight/secHapticQuiet) */
function buzz(kind: "light" | "medium" | "heavy" | "success" | "error"): void {
  try {
    if (!tuneBool("uiHaptics", true)) return;
    const level = tuneStr("sndHapticLevel", "normal");
    if (level === "off") return;
    if (tuneBool("sndHapticNight", false) && tuneBool("secNightQuiet", false)) {
      const h = new Date().getHours();
      if (h >= 23 || h < 7) return;
    }
    const k = level === "light" ? 0.6 : 1;
    const pat =
      kind === "heavy" ? [30, 40, 30] : kind === "success" ? [18, 30, 18, 30, 36] : kind === "error" ? [90] : kind === "medium" ? [24] : [12];
    navigator.vibrate?.(pat.map((p) => Math.round(p * k)));
  } catch {
    /* بی‌اهمیت */
  }
}
