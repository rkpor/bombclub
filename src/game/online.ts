/*
 * Real online play between devices — no server of our own.
 *
 *  • Tables      host registers the id "bomb-<CODE>"; guests connect to it.
 *  • Quick play  the first player registers the queue id "bomb-lq-<game>-<size>" and pairs
 *                the next players in line; everyone else connects to that queue.
 *  • Friends     every player owns "bomb-u-<uid>"; invites are delivered peer-to-peer.
 *
 * Signalling goes through the free public PeerJS cloud (no key); the game itself flows
 * peer-to-peer over WebRTC data channels. The table host runs the authoritative engine.
 */
import Peer, { DataConnection } from "peerjs";
import { HokmEngine, Snapshot, FxEvent, rotateFx } from "./engine";
import { BackgammonEngine, BgSnapshot, BgFx, BgLoc } from "./backgammon";
import { GameMode } from "./modes";
import { Seat, teamOf } from "./cards";

export const ONLINE_VERSION = 2;

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I → easy to read out loud
const UID_ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789";
const peerId = (code: string) => `bomb-${code.toLowerCase()}`;
const queueId = (game: GameMode, size: number) => `bomb-lq-${game}-${size}`;
const presenceId = (uid: string) => `bomb-u-${uid}`;

export const randomCode = (): string =>
  Array.from({ length: 5 }, () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]).join("");

export const normalizeCode = (raw: string): string =>
  raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5);

export const normalizeUid = (raw: string): string =>
  raw.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 12);

export const onlineSupported = (): boolean =>
  typeof window !== "undefined" && typeof window.RTCPeerConnection === "function";

export type LinkStatus = "idle" | "signaling" | "waiting" | "open" | "failed" | "closed";
export type FailReason =
  | "timeout" | "room-not-found" | "network" | "unsupported" | "dropped" | "cancelled"
  | "room-in-use" | "room-full" | "peer-left" | null;

export type RoomSource = "table" | "quick" | "invite";

export interface NetRoom {
  code: string;
  game: GameMode;
  /** 0 = full match / single game */
  hands: number;
  /** card games with 2 humans: is the friend your opponent or your partner? */
  role: "opponent" | "partner";
  /** real players at the table (2 or 4); bots fill the other seats */
  humans: 2 | 4;
  hostName: string;
  /** guests are admitted without a confirmation step (quick play, invites) */
  auto: boolean;
  source: RoomSource;
  /** v53: when the table was opened (ms epoch) — drives the live waiting timer */
  openedAt?: number;
  /** v53: ms to wait before Bomb bots fill the empty seats (quick rooms) */
  fillAfterMs?: number;
  /* ————— v65: رنگ میز میزبان — میز خریداری‌شدهٔ میزبان برای همهٔ حاضران اعمال می‌شود ————— */
  tableTheme?: string;
}

export interface NetPlayer {
  /** seat in the host's frame of reference (host = 0) */
  seat: Seat;
  name: string;
  /** v56: عکس پروفایل بازیکن — وقتی حریف واقعی پیدا شد عکسش روی میز و اتاق انتظار دیده می‌شود */
  av?: GuestAv;
}

/** v56: آواتار حمل‌شده در پروتکل — ایندکس آواتار کلاب + رنگ، یا تصویر شخصی آپلودی (dataURL کوچک) */
export interface GuestAv {
  /** index into the club AVATARS list (0-5) */
  i?: number;
  /** hue rotation applied to the stock avatar */
  h?: number;
  /** custom uploaded avatar (dataURL, ≤ 60KB) */
  img?: string;
}

/** پاک‌سازی آواتار دریافتی از شبکه — هرگز دادهٔ بزرگ یا ناشناخته را قبول نمی‌کند */
export const cleanAv = (v: unknown): GuestAv | undefined => {
  if (!v || typeof v !== "object") return undefined;
  const p = v as { i?: unknown; h?: unknown; img?: unknown };
  const out: GuestAv = {};
  if (typeof p.i === "number" && Number.isFinite(p.i)) out.i = Math.max(0, Math.min(5, Math.round(p.i)));
  if (typeof p.h === "number" && Number.isFinite(p.h)) out.h = ((Math.round(p.h) % 360) + 360) % 360;
  if (typeof p.img === "string" && p.img.startsWith("data:image/") && p.img.length <= 60_000) out.img = p.img;
  return out.i === undefined && out.h === undefined && out.img === undefined ? undefined : out;
};

export const isOpponentTable = (room: NetRoom): boolean =>
  room.game === "backgammon" || (room.humans === 2 && room.role === "opponent");

/** The other humans' seats in the viewer's own frame of reference. */
export const humansInView = (role: "host" | "guest", mySeat: Seat, players: NetPlayer[], game: GameMode = "hokm"): NetPlayer[] =>
  players
    .filter((p) => !(role === "host" ? p.seat === 0 : p.seat === mySeat))
    .map((p) => ({
      // backgammon always shows the single opponent at seat 1; card games rotate seats
      seat: game === "backgammon" ? 1 : role === "host" ? p.seat : (((p.seat + 4 - mySeat) % 4) as Seat),
      name: p.name,
      av: p.av, /* v56: آواتار با چرخش صندلی حفظ می‌شود */
    }));

export type Wire =
  | { t: "hello"; v: number; name: string; av?: GuestAv }
  | { t: "room"; room: NetRoom; seat: Seat }
  | { t: "full" }
  | { t: "join"; name: string; av?: GuestAv }
  | { t: "decline" }
  | { t: "start"; room: NetRoom; players: NetPlayer[] }
  | { t: "hk"; s: unknown }
  | { t: "bg"; s: unknown }
  | { t: "fx"; g: "hk" | "bg"; e: unknown }
  | { t: "act"; g: "hk" | "bg"; a: string; p?: unknown }
  | { t: "end"; guestWon: boolean }
  | { t: "chat"; text: string }
  | { t: "ping" } | { t: "pong" } | { t: "bye" };

const isWire = (d: unknown): d is Wire =>
  !!d && typeof d === "object" && "t" in d && typeof (d as { t: unknown }).t === "string";
/* ————————————————————————————————————————————————
   Local storage: identity + friends + links
   ———————————————————————————————————————————————— */

export interface Friend { id: string; name: string; ts: number }

const UID_KEY = "bombclub-uid";
const FRIENDS_KEY = "bombclub-friends-v1";

export function loadUid(): string {
  try {
    const v = localStorage.getItem(UID_KEY);
    if (v && /^[a-z0-9]{8,12}$/.test(v)) return v;
  } catch { /* noop */ }
  const uid = Array.from({ length: 10 }, () => UID_ALPHABET[Math.floor(Math.random() * UID_ALPHABET.length)]).join("");
  try { localStorage.setItem(UID_KEY, uid); } catch { /* noop */ }
  return uid;
}

export function loadFriends(): Friend[] {
  try {
    const raw = localStorage.getItem(FRIENDS_KEY);
    const list = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(list) ? (list as Friend[]).filter((f) => f && typeof f.id === "string" && typeof f.name === "string") : [];
  } catch { return []; }
}

export function saveFriends(list: Friend[]) {
  try { localStorage.setItem(FRIENDS_KEY, JSON.stringify(list.slice(0, 40))); } catch { /* noop */ }
}

const baseUrl = () => (typeof location !== "undefined" ? location.href.split("#")[0] : "");
export const roomLink = (code: string) => `${baseUrl()}#room=${code}`;
export const profileLink = (uid: string) => `${baseUrl()}#add=${uid}`;

export function parseFragment(): { room?: string; add?: string } {
  if (typeof location === "undefined") return {};
  const h = location.hash || "";
  const r = /[#&?]room=([A-Za-z0-9]{5})/.exec(h);
  const a = /[#&?]add=([A-Za-z0-9]{8,12})/.exec(h);
  return { room: r ? r[1].toUpperCase() : undefined, add: a ? a[1].toLowerCase() : undefined };
}

export function clearFragment() {
  try { history.replaceState(null, "", location.pathname + location.search); } catch { /* noop */ }
}

/* ————————————————————————————————————————————————
   Transport: one peer, many data channels
   ———————————————————————————————————————————————— */

const HEARTBEAT_MS = 2500;
const DEAD_AFTER_MS = 9000;

export class NetPeer {
  readonly supported = onlineSupported();
  code = "";
  role: "host" | "guest" = "host";
  private peer: Peer | null = null;
  private conns = new Map<string, DataConnection>();
  private status: LinkStatus = "idle";
  private reason: FailReason = null;
  private statusCbs = new Set<(s: LinkStatus, r: FailReason) => void>();
  private msgCbs = new Set<(key: string, m: Wire) => void>();
  private guestCbs = new Set<(key: string, open: boolean) => void>();
  private lastBeat = new Map<string, number>();
  private beat = 0;

  keys(): string[] {
    return [...this.conns.entries()].filter(([, c]) => c.open).map(([k]) => k);
  }

  isOpen(key?: string): boolean {
    if (key === undefined) return this.keys().length > 0;
    return !!this.conns.get(key)?.open;
  }

  onStatus(cb: (s: LinkStatus, r: FailReason) => void): () => void {
    this.statusCbs.add(cb);
    cb(this.status, this.reason);
    return () => void this.statusCbs.delete(cb);
  }

  onMessage(cb: (key: string, m: Wire) => void): () => void {
    this.msgCbs.add(cb);
    return () => void this.msgCbs.delete(cb);
  }

  onGuest(cb: (key: string, open: boolean) => void): () => void {
    this.guestCbs.add(cb);
    return () => void this.guestCbs.delete(cb);
  }

  private set(s: LinkStatus, r: FailReason = null) {
    this.status = s;
    this.reason = r;
    this.statusCbs.forEach((cb) => cb(s, r));
  }

  private dispose() {
    if (this.beat) { window.clearInterval(this.beat); this.beat = 0; }
    const conns = [...this.conns.values()];
    const p = this.peer;
    this.conns.clear();
    this.lastBeat.clear();
    this.peer = null;
    conns.forEach((c) => { try { c.close(); } catch { /* noop */ } });
    try { p?.destroy(); } catch { /* noop */ }
  }

  private dropConn(key: string) {
    const c = this.conns.get(key);
    this.conns.delete(key);
    this.lastBeat.delete(key);
    try { c?.close(); } catch { /* noop */ }
    this.guestCbs.forEach((cb) => cb(key, false));
  }

  private dispatch = (key: string, d: unknown) => {
    if (!isWire(d)) return;
    this.lastBeat.set(key, Date.now());
    if (d.t === "ping") { this.send({ t: "pong" }, key); return; }
    if (d.t === "pong") return;
    this.msgCbs.forEach((cb) => cb(key, d));
  };

  private wire(key: string, c: DataConnection) {
    this.conns.set(key, c);
    this.lastBeat.set(key, Date.now());
    c.on("data", (d: unknown) => this.dispatch(key, d));
    c.on("close", () => { if (this.conns.get(key) === c) this.dropConn(key); });
    c.on("error", () => { if (this.conns.get(key) === c) this.dropConn(key); });
  }

  private startHeartbeat() {
    if (this.beat) window.clearInterval(this.beat);
    this.beat = window.setInterval(() => {
      const now = Date.now();
      for (const [key, last] of [...this.lastBeat.entries()]) {
        if (!this.conns.has(key)) continue;
        if (this.role === "host") this.send({ t: "ping" }, key);
        if (now - last > DEAD_AFTER_MS) this.dropConn(key);
      }
      if (this.role === "guest" && !this.conns.size) { this.dispose(); this.set("closed", "dropped"); }
    }, HEARTBEAT_MS);
  }

  /** Host: register "bomb-<code>" (or a given code) and accept guests. Resolves once registered. */
  host(code?: string): Promise<string> {
    if (!this.supported) { this.set("failed", "unsupported"); return Promise.reject("unsupported"); }
    this.dispose();
    this.role = "host";
    this.set("signaling");
    return new Promise<string>((resolve, reject) => {
      let settled = false;
      let attempts = 0;
      const timer = window.setTimeout(() => {
        if (settled) return;
        settled = true;
        this.dispose();
        this.set("failed", "timeout");
        reject("timeout");
      }, 12000);
      const create = () => {
        const c = code ?? randomCode();
        this.code = c;
        let peer: Peer;
        try { peer = new Peer(peerId(c), { debug: 0 }); }
        catch { if (!settled) { settled = true; window.clearTimeout(timer); this.set("failed", "network"); reject("network"); } return; }
        this.peer = peer;
        peer.on("open", () => {
          if (settled || this.peer !== peer) return;
          settled = true;
          window.clearTimeout(timer);
          this.set("waiting");
          resolve(c);
        });
        peer.on("connection", (conn) => {
          if (this.peer !== peer) { try { conn.close(); } catch { /* noop */ } return; }
          const key = conn.peer;
          if (this.conns.has(key)) { try { conn.close(); } catch { /* noop */ } return; }
          conn.on("open", () => {
            if (this.conns.has(key)) return;
            this.wire(key, conn);
            this.startHeartbeat();
            this.guestCbs.forEach((cb) => cb(key, true));
          });
        });
        peer.on("disconnected", () => {
          if (this.peer === peer && (this.status === "waiting")) { try { peer.reconnect(); } catch { /* noop */ } }
        });
        peer.on("error", (err: Error & { type?: string }) => {
          if (err && err.type === "unavailable-id" && !code && attempts < 3) {
            attempts++;
            try { peer.destroy(); } catch { /* noop */ }
            if (!settled) create();
            return;
          }
          if (this.peer !== peer) return;
          if (!settled) {
            settled = true;
            window.clearTimeout(timer);
            this.dispose();
            this.set("failed", code && err && err.type === "unavailable-id" ? "room-in-use" : "network");
            reject("network");
          }
        });
      };
      create();
    });
  }

  /** Guest: connect to a host's room code. Resolves when the data channel is open. */
  join(raw: string): Promise<void> {
    if (!this.supported) { this.set("failed", "unsupported"); return Promise.reject("unsupported"); }
    const c = normalizeCode(raw);
    if (c.length !== 5) { this.set("failed", "room-not-found"); return Promise.reject("room-not-found"); }
    this.dispose();
    this.role = "guest";
    this.code = c;
    this.set("signaling");
    return new Promise<void>((resolve, reject) => {
      let settled = false;
      const timer = window.setTimeout(() => {
        if (settled) return;
        settled = true;
        this.dispose();
        this.set("failed", "timeout");
        reject("timeout");
      }, 20000);
      let peer: Peer;
      try { peer = new Peer({ debug: 0 }); }
      catch { settled = true; window.clearTimeout(timer); this.set("failed", "network"); reject("network"); return; }
      this.peer = peer;
      peer.on("open", () => {
        if (settled || this.peer !== peer) return;
        const conn = peer.connect(peerId(c), { reliable: true });
        conn.on("open", () => {
          if (settled || this.peer !== peer) return;
          settled = true;
          window.clearTimeout(timer);
          this.wire("host", conn);
          this.startHeartbeat();
          this.set("open");
          resolve();
        });
      });
      peer.on("error", (err: Error & { type?: string }) => {
        const reason: FailReason = err && err.type === "peer-unavailable" ? "room-not-found" : "network";
        if (!settled) { settled = true; window.clearTimeout(timer); this.dispose(); this.set("failed", reason); reject(reason); }
      });
    });
  }

  send(m: Wire, key?: string): boolean {
    const targets = key === undefined ? [...this.conns.keys()] : [key];
    let ok = false;
    for (const k of targets) {
      const c = this.conns.get(k);
      if (c && c.open) { try { c.send(m); ok = true; } catch { /* noop */ } }
    }
    return ok;
  }

  kick(key: string) { this.dropConn(key); }

  /** Say goodbye (the other side then knows we left on purpose), then tear down. */
  close(reason: FailReason = null, notify = false) {
    if (notify) this.send({ t: "bye" });
    this.dispose();
    this.set("closed", reason);
  }
}

/* ————————————————————————————————————————————————
   Table session: host (authoritative) + guests
   ———————————————————————————————————————————————— */

export type NetPhase = "setup" | "hosting" | "joining" | "review" | "starting" | "live" | "dropped";

export interface NetState {
  phase: NetPhase;
  role: "host" | "guest";
  status: LinkStatus;
  reason: FailReason;
  room: NetRoom | null;
  /** everyone at the table, host frame (host = seat 0) */
  players: NetPlayer[];
  mySeat: Seat;
  /** the match has started */
  started: boolean;
  /** how many guests have confirmed (host, before start) */
  confirmed: number;
}

export interface OnlineDeps {
  hostName: string;
  /** v56: آواتار خودِ بازیکن — مهمان موقع hello/join برای میزبان می‌فرستد */
  selfAvatar?: GuestAv;
  onState(s: NetState): void;
  /** both sides: the match begins — leave the lobby and show the table */
  onLive(room: NetRoom, role: "host" | "guest", players: NetPlayer[]): void;
  onGuestState(g: "hk" | "bg", s: unknown): void;
  onGuestFx(g: "hk" | "bg", e: unknown): void;
  /** match finished. `guestWon` is from the guest's point of view. */
  onEnd(guestWon: boolean): void;
  /** connection lost mid-match (nobody's fault): the match is cancelled on this side */
  onDropped(): void;
  /** the opponent left on purpose: this side wins by forfeit (opponent tables only) */
  onOpponentLeft(): void;
  /** host: a guest disconnected — a bot took the seat */
  onGuestDropped(name: string, seat: Seat): void;
  onSystem(text: string): void;
  onPeerChat(text: string, fromName: string): void;
}

/* v95: دونفرهٔ واقعی — مهمانِ میز دونفره روی صندلی ۲ (روبه‌روی میزبان) می‌نشیند؛
   میزهای «هم‌تیمی» (۲ انسان + ۲ ربات) مثل قبل از صندلی ۲ استفاده می‌کنند و میزهای ۴نفره از ۱ و ۲ و ۳ */
const seatPlan = (room: NetRoom): Seat[] =>
  room.game === "backgammon" ? [1] : room.humans === 4 ? [1, 2, 3] : [2];

/* دونفرهٔ واقعی (دو انسان، بدون ربات): هر بازیکن یک تیم است — صندلی ۲ حریف میزبان است */
const teamOfSeat = (room: NetRoom, seat: Seat): 0 | 1 =>
  room.game === "backgammon" || isOpponentTable(room) ? (seat === 0 ? 0 : 1) : teamOf(seat);

export type RoomConfig = Omit<NetRoom, "code" | "hostName"> & { code?: string };

export class OnlineController {
  readonly peer = new NetPeer();
  private state: NetState = {
    phase: "setup", role: "host", status: "idle", reason: null, room: null,
    players: [{ seat: 0, name: "" }], mySeat: 0, started: false, confirmed: 0,
  };
  /** v56: مهمان‌ها با آواتارشان نگهداری می‌شوند تا عکس پروفایل روی میز دیده شود */
  private guests = new Map<string, { seat: Seat; name: string; confirmed: boolean; av?: GuestAv }>();
  private unsub: Array<() => void> = [];
  /** v53: quick-room bot-fill timer — fires once if the match has not started */
  private fillTimer: number | null = null;

  constructor(private hokm: HokmEngine, private bg: BackgammonEngine, private deps: OnlineDeps) {
    this.unsub.push(
      this.peer.onStatus((status, reason) => {
        const prev = this.state;
        this.patch({ status, reason });
        if (status === "failed" || status === "closed") {
          if (prev.role === "guest" && prev.phase === "live" && prev.started) {
            this.patch({ phase: "dropped" });
            this.deps.onDropped();
          } else if (prev.phase === "joining" || prev.phase === "review" || prev.phase === "starting" || prev.phase === "hosting") {
            this.patch({ phase: "setup" });
          }
        }
      })
    );
    this.unsub.push(this.peer.onMessage((key, m) => void this.receive(key, m)));
    this.unsub.push(this.peer.onGuest((key, open) => this.onGuest(key, open)));
    this.unsub.push(
      this.hokm.subscribe(() => {
        const st = this.state;
        if (st.role !== "host" || st.phase !== "live" || !st.room || st.room.game === "backgammon") return;
        for (const [key, g] of this.guests) {
          const s = this.hokm.snapshotForGuest(g.seat);
          if (s) this.peer.send({ t: "hk", s }, key);
        }
      })
    );
    this.unsub.push(
      this.bg.subscribe(() => {
        const st = this.state;
        if (st.role !== "host" || st.phase !== "live" || !st.room || st.room.game !== "backgammon") return;
        const s = this.bg.snapshotForGuest();
        if (s) this.peer.send({ t: "bg", s });
      })
    );
  }

  getState = () => this.state;
  get isLive(): boolean { return this.state.phase === "live"; }
  get room(): NetRoom | null { return this.state.room; }

  private patch(p: Partial<NetState>) {
    this.state = { ...this.state, ...p };
    this.deps.onState(this.state);
  }

  private syncPlayers() {
    const me = this.state.players[0]?.name || this.deps.hostName;
    const list: NetPlayer[] = [{ seat: 0, name: me, av: cleanAv(this.deps.selfAvatar) }];
    for (const g of this.guests.values()) if (g.name) list.push({ seat: g.seat, name: g.name, av: g.av });
    list.sort((a, b) => a.seat - b.seat);
    const confirmed = [...this.guests.values()].filter((g) => g.confirmed).length;
    this.patch({ players: list, confirmed });
  }

  private hosting(): boolean {
    const s = this.state;
    return s.role === "host" && s.phase === "live" && !!s.room;
  }

  /* ——— host ——— */

  async host(cfg: RoomConfig): Promise<string> {
    this.clearFillTimer();
    this.guests.clear();
    this.patch({ phase: "hosting", role: "host", room: null, status: "idle", reason: null });
    this.patch({ players: [{ seat: 0, name: this.deps.hostName }], mySeat: 0, started: false, confirmed: 0 });
    let code: string;
    try { code = await this.peer.host(cfg.code); }
    catch { this.patch({ phase: "setup" }); throw new Error("host-failed"); }
    const room: NetRoom = { ...cfg, code, hostName: this.deps.hostName, openedAt: Date.now() };
    this.patch({ room });
    /* v94 فیکس گزارش کاربر («بعد از ۲۵ ثانیه میره رو مود افلاین»): میزهای بازی سریع دیگر هرگز
       با ربات شروع نمی‌شوند — میز تا وقتی بازیکن واقعی به صف نیامده باز می‌ماند و فقط با
       انسان‌های واقعی وصل‌شده شروع می‌شود؛ بستن میز فقط با دست خودِ میزبان است. */
    void cfg.fillAfterMs;
    return code;
  }

  private onGuest(key: string, open: boolean) {
    const st = this.state;
    if (!open) {
      const g = this.guests.get(key);
      this.guests.delete(key);
      if (st.role !== "host") return;
      if (st.phase === "live" && st.started && g && st.room) {
        // network drop mid-match: the bot takes the seat
        if (st.room.game === "backgammon") this.bg.removeRemote();
        else this.hokm.removeRemoteSeat(g.seat);
        this.deps.onGuestDropped(g.name || "بازیکن", g.seat);
      } else if (st.phase === "hosting") {
        this.syncPlayers();
      }
      return;
    }
    if (st.role !== "host" || st.phase !== "hosting" || !st.room) { this.peer.kick(key); return; }
    const plan = seatPlan(st.room);
    const used = new Set([...this.guests.values()].map((g) => g.seat));
    const seat = plan.find((s) => !used.has(s));
    if (seat === undefined) { this.peer.send({ t: "full" }, key); this.peer.kick(key); return; }
    this.guests.set(key, { seat, name: "", confirmed: false });
  }

  private checkStart(force = false) {
    const st = this.state;
    const room = st.room;
    if (!room || st.phase !== "hosting") return;
    const need = room.humans - 1;
    const ready = [...this.guests.values()].filter((g) => g.confirmed && g.name);
    if (!force && ready.length < need) return;
    this.clearFillTimer();
    const players: NetPlayer[] = [{ seat: 0, name: this.deps.hostName, av: cleanAv(this.deps.selfAvatar) }, ...ready.map((g) => ({ seat: g.seat, name: g.name, av: g.av }))];
    players.sort((a, b) => a.seat - b.seat);
    try {
      if (room.game === "backgammon") {
        /* صندلی‌های بدون حریف واقعی را هوش مصنوعی می‌گیرد — enableRemote فقط برای مهمان واقعی */
        if (ready.length > 0) this.bg.enableRemote();
        this.bg.startMatch(this.deps.hostName, room.hands || null);
      } else {
        for (const g of ready) this.hokm.addRemoteSeat(g.seat);
        /* v95: دونفرهٔ واقعی — میز دو انسانیِ «حریف» موتور دونفره را روشن می‌کند؛
           میز «هم‌تیمی» (دوست = یار) چهارنفره با دو ربات می‌ماند */
        const enginePlayers: 2 | 4 = room.humans === 2 && room.role === "opponent" ? 2 : 4;
        this.hokm.startMatch(this.deps.hostName, room.game, room.hands || null, undefined, enginePlayers);
      }
    } catch (e) { console.error(e); }
    this.patch({ phase: "live", players, started: true });
    this.peer.send({ t: "start", room, players });
    this.deps.onLive(room, "host", players);
  }

  /** v53: فیکس قفل‌شدن میزهای بازی سریع — تایمر پرکردن ربات */
  private clearFillTimer() {
    if (this.fillTimer !== null) { window.clearTimeout(this.fillTimer); this.fillTimer = null; }
  }

  /** host UI → guests: forward a presentation event (sound/particles/text) */
  relayFx(g: "hk" | "bg", e: unknown) {
    if (!this.hosting()) return;
    if (g === "bg") { this.peer.send({ t: "fx", g, e }); return; }
    for (const [key, guest] of this.guests) {
      const nPlayers: 2 | 4 = this.state.room?.humans === 2 && this.state.room?.role === "opponent" ? 2 : 4;
      this.peer.send({ t: "fx", g, e: rotateFx(e as FxEvent, guest.seat, nPlayers) }, key);
    }
  }

  /** the authoritative engine decided the match */
  hostEnded(hostWonTeam: 0 | 1) {
    const room = this.state.room;
    if (!room || this.state.role !== "host") return;
    for (const [key, g] of this.guests) {
      const guestWon = teamOfSeat(room, g.seat) === hostWonTeam;
      this.peer.send({ t: "end", guestWon }, key);
    }
    this.patch({ started: false });
  }

  /* ——— guest ——— */

  async join(code: string, myName: string): Promise<void> {
    this.guests.clear();
    this.patch({ phase: "joining", role: "guest", room: null, players: [{ seat: 0, name: myName }], mySeat: 0, started: false, confirmed: 0 });
    try { await this.peer.join(code); }
    catch { this.patch({ phase: "setup" }); throw new Error("join-failed"); }
    this.peer.send({ t: "hello", v: ONLINE_VERSION, name: myName, av: cleanAv(this.deps.selfAvatar) }, "host");
  }

  confirmJoin(myName: string) {
    if (this.state.phase !== "review") return;
    this.peer.send({ t: "join", name: myName, av: cleanAv(this.deps.selfAvatar) }, "host");
    this.patch({ phase: "starting" });
  }

  declineJoin() {
    if (this.state.phase !== "review") return;
    this.peer.send({ t: "decline" }, "host");
    this.peer.close("cancelled");
    this.patch({ phase: "setup", room: null });
  }

  /* ——— both ——— */

  /** v94: چت از لحظهٔ ساخته‌شدن میز تا پایان مسابقه باز است — کاربران در اتاق انتظار هم حرف می‌زنند */
  sendChat(text: string) {
    if (this.peer.isOpen()) this.peer.send({ t: "chat", text });
  }

  /** آیا این نشست آنلاین فعّال است (اتاق انتظار یا مسابقهٔ زنده)؟ */
  get isSessionOpen(): boolean {
    const ph = this.state.phase;
    return ph === "hosting" || ph === "joining" || ph === "review" || ph === "starting" || ph === "live";
  }

  /** Guest → host action (the host validates it). */
  sendAction(g: "hk" | "bg", a: string, p?: unknown) {
    if (this.state.role === "guest" && this.state.phase !== "setup") this.peer.send({ t: "act", g, a, p }, "host");
  }

  /** Leave on purpose: tell the other side, then drop the link. */
  leave() {
    this.clearFillTimer();
    const wasOpen = this.peer.isOpen();
    this.peer.close("cancelled", wasOpen);
    this.guests.clear();
    this.patch({ phase: "setup", room: null, started: false });
  }

  cancel() {
    this.clearFillTimer();
    this.peer.close("cancelled");
    this.guests.clear();
    this.patch({ phase: "setup", room: null, started: false });
  }

  disposeAll() {
    this.clearFillTimer();
    this.unsub.forEach((u) => u());
    this.unsub = [];
    this.peer.close("cancelled");
  }

  /* ——— wire ——— */

  private async receive(key: string, m: Wire) {
    const st = this.state;

    if (m.t === "chat") {
      /* v94: پیام چت در اتاق انتظار هم زنده است — فقط نشست‌های واقعاً باز */
      if (st.phase === "live" || st.phase === "hosting" || st.phase === "joining" || st.phase === "review" || st.phase === "starting")
        this.deps.onPeerChat(m.text, st.role === "host" ? (this.guests.get(key)?.name || "دوست شما") : st.room?.hostName || "میزبان");
      return;
    }

    if (st.role === "host") {
      const g = this.guests.get(key);
      switch (m.t) {
        case "hello": {
          if (st.phase !== "hosting" || !st.room || !g) return;
          g.name = (m.name || "").slice(0, 14) || "بازیکن";
          g.av = cleanAv(m.av);
          this.syncPlayers();
          this.peer.send({ t: "room", room: st.room, seat: g.seat }, key);
          if (st.room.auto) { g.confirmed = true; this.syncPlayers(); this.checkStart(); }
          return;
        }
        case "join":
          if (st.phase !== "hosting" || !g) return;
          g.confirmed = true;
          if (m.name) g.name = m.name.slice(0, 14) || g.name;
          g.av = cleanAv(m.av) ?? g.av;
          this.syncPlayers();
          this.checkStart();
          return;
        case "decline":
          this.guests.delete(key);
          this.peer.kick(key);
          this.syncPlayers();
          return;
        case "bye": {
          if (!g) return;
          this.guests.delete(key);
          this.peer.kick(key);
          if (st.phase === "live" && st.started && st.room) {
            if (isOpponentTable(st.room)) {
              // the (only) human opponent walked out → we win by forfeit
              this.patch({ started: false });
              this.deps.onOpponentLeft();
            } else {
              if (st.room.game === "backgammon") this.bg.removeRemote();
              else this.hokm.removeRemoteSeat(g.seat);
              this.deps.onGuestDropped(g.name || "بازیکن", g.seat);
            }
          } else if (st.phase === "hosting") {
            this.syncPlayers();
          }
          return;
        }
        case "act": {
          if (st.phase !== "live" || !st.room || !g) return;
          if (m.g === "bg") {
            if (m.a === "move") {
              const q = m.p as { from: BgLoc; to: BgLoc } | undefined;
              if (q && typeof q.from === "number" && typeof q.to === "number") this.bg.remoteMove(q.from, q.to);
            } else if (m.a === "cont") this.bg.continueMatch();
          } else {
            this.hokm.remoteAction(g.seat, m.a, m.p);
          }
          return;
        }
        case "start": case "room": case "end": case "full": return;
        default: return;
      }
    }

    // guest
    switch (m.t) {
      case "room": {
        if (st.phase !== "joining") return;
        this.patch({ room: m.room, mySeat: m.seat });
        if (m.room.auto) {
          this.peer.send({ t: "join", name: st.players[0]?.name || "بازیکن", av: cleanAv(this.deps.selfAvatar) }, "host");
          this.patch({ phase: "starting" });
          return;
        }
        this.patch({ phase: "review" });
        return;
      }
      case "full":
        this.peer.close("room-full");
        this.patch({ phase: "setup", reason: "room-full" });
        return;
      case "start":
        if (st.phase === "starting" || st.phase === "joining" || st.phase === "review") {
          this.patch({ phase: "live", room: m.room, players: m.players, started: true });
          this.deps.onLive(m.room, "guest", m.players);
        }
        return;
      case "hk": this.deps.onGuestState("hk", m.s); return;
      case "bg": this.deps.onGuestState("bg", m.s); return;
      case "fx": this.deps.onGuestFx(m.g, m.e); return;
      case "end":
        if (st.phase === "live") { this.patch({ started: false }); this.deps.onEnd(!!m.guestWon); }
        return;
      case "bye":
        if (st.phase === "live" && st.started) {
          this.peer.close("peer-left");
          this.patch({ phase: "dropped", started: false });
          if (st.room && isOpponentTable(st.room)) this.deps.onOpponentLeft();
          else this.deps.onDropped();
        } else if (st.phase !== "setup") {
          this.peer.close("peer-left");
          this.patch({ phase: "setup", room: null });
        }
        return;
      default: return;
    }
  }
}

/* ————————————————————————————————————————————————
   Quick play: random matchmaking without a server
   ———————————————————————————————————————————————— */

export interface QueueMatch {
  code: string;
  hostId: string;
  players: Array<{ id: string; name: string }>;
  youHost: boolean;
  game: GameMode;
  size: 2 | 4;
  /** v53: how long the queue was waited before this match was grouped (ms) */
  waitedMs?: number;
}

export interface QueueView {
  state: "idle" | "connecting" | "waiting" | "matched" | "failed" | "cancelled";
  count: number;
  size: number;
  game: GameMode;
  since: number;
  reason: FailReason;
}

type QMsg =
  | { t: "q-add"; id: string; name: string }
  | { t: "q-leave" }
  | { t: "q-state"; n: number; size: number }
  | { t: "q-match"; code: string; hostId: string; players: Array<{ id: string; name: string }>; youHost: boolean }
  | { t: "q-lost" }
  | { t: "ping" } | { t: "pong" };

const FILL_AFTER_MS_DEFAULT = 25000;
/** ثانیه‌های انتظار قبل از نشستن ربات‌ها — فقط برای پل فوتبال انگشتی استفاده می‌شود؛
 *  v94: میزهای بازی سریع کارتی دیگر هرگز با ربات پر نمی‌شوند (فقط بازیکنان واقعی). */
let FILL_AFTER_MS = FILL_AFTER_MS_DEFAULT;
export function setQuickFillMs(ms: number) {
  if (Number.isFinite(ms) && ms >= 5000 && ms <= 120000) FILL_AFTER_MS = Math.round(ms);
}
export const quickFillMs = () => FILL_AFTER_MS;

export class MatchQueue {
  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
  private waiting: Array<{ id: string; name: string; conn: DataConnection | null; last: number }> = [];
  private timers: number[] = [];
  private view: QueueView = { state: "idle", count: 0, size: 2, game: "hokm", since: 0, reason: null };
  private cancelled = false;
  private retries = 0;
  private joinedAt = 0;

  constructor(private uid: string, private name: string, private onView: (v: QueueView) => void, private onMatch: (m: QueueMatch) => void) {}

  private emit(p: Partial<QueueView>) {
    this.view = { ...this.view, ...p };
    this.onView(this.view);
  }

  private destroy() {
    this.timers.forEach((t) => window.clearInterval(t));
    this.timers = [];
    const c = this.conn;
    const p = this.peer;
    this.conn = null;
    this.peer = null;
    this.waiting = [];
    try { c?.close(); } catch { /* noop */ }
    try { p?.destroy(); } catch { /* noop */ }
  }

  leave() {
    this.cancelled = true;
    if (this.peer && this.conn === null) this.waiting.forEach((w) => { try { w.conn?.send({ t: "q-lost" } as QMsg); } catch { /* noop */ } });
    else { try { this.conn?.send({ t: "q-leave" } as QMsg); } catch { /* noop */ } }
    this.destroy();
    this.emit({ state: "cancelled", count: 0 });
  }

  /** Join the queue for `game` × `size`. Becomes the queue host if nobody holds it. */
  enter(game: GameMode, size: 2 | 4) {
    this.cancelled = false;
    this.retries = 0;
    this.view = { state: "connecting", count: 0, size, game, since: Date.now(), reason: null };
    this.onView(this.view);
    this.attempt(game, size);
  }

  private attempt(game: GameMode, size: 2 | 4) {
    if (this.cancelled) return;
    this.destroy();
    this.emit({ state: "connecting" });
    const qid = queueId(game, size);
    let peer: Peer;
    try { peer = new Peer(qid, { debug: 0 }); } catch { this.failAsClient(game, size, "network"); return; }
    this.peer = peer;
    let settled = false;
    const timer = window.setTimeout(() => { if (!settled) { settled = true; this.failAsClient(game, size, "timeout"); } }, 12000);

    peer.on("open", () => {
      if (settled || this.cancelled) return;
      settled = true;
      window.clearTimeout(timer);
      this.becomeHost(game, size);
    });
    peer.on("error", (err: Error & { type?: string }) => {
      if (settled || this.cancelled) return;
      settled = true;
      window.clearTimeout(timer);
      try { peer.destroy(); } catch { /* noop */ }
      if (err && err.type === "unavailable-id") this.connectAsClient(game, size);
      else this.failAsClient(game, size, "network");
    });
  }

  private failAsClient(game: GameMode, size: 2 | 4, _reason: FailReason) {
    if (this.cancelled) return;
    /* v94 فیکس «اگ پیدا نشد تلاش مجدد»: جستجو خودکار دوباره تلاش می‌کند تا وقتی بازیکن واقعی
       پیدا شود یا کاربر خودش لغو کند — صفحهٔ مردهٔ «failed» دیگر وجود ندارد.
       v94 سرعت: فاصلهٔ تلاش مجدد ~۱ ثانیه زودتر از قبل است تا کاربران زودتر به هم می‌رسند. */
    this.retries++;
    this.timers.push(window.setTimeout(() => this.attempt(game, size), 700));
  }

  private becomeHost(game: GameMode, size: 2 | 4) {
    const peer = this.peer!;
    this.joinedAt = Date.now();
    this.waiting = [{ id: this.uid, name: this.name, conn: null, last: Date.now() }];
    this.emit({ state: "waiting", count: 1, since: this.joinedAt });
    const broadcast = () => {
      for (const w of this.waiting) { try { w.conn?.send({ t: "q-state", n: this.waiting.length, size } as QMsg); } catch { /* noop */ } }
      this.emit({ count: this.waiting.length });
    };
    const group = (n: number) => {
      const take = this.waiting.splice(0, n);
      const code = randomCode();
      const host = take[0];
      const players = take.map((w) => ({ id: w.id, name: w.name }));
      for (const w of take) {
        if (!w.conn) continue;
        try { w.conn.send({ t: "q-match", code, hostId: host.id, players, youHost: w === host } as QMsg); } catch { /* noop */ }
      }
      for (const w of this.waiting) { try { w.conn?.send({ t: "q-lost" } as QMsg); } catch { /* noop */ } }
      const includesMe = take.some((w) => w.id === this.uid);
      this.emit({ state: "matched" });
      this.timers.push(window.setTimeout(() => this.destroy(), 400));
      if (includesMe) {
        this.onMatch({ code, hostId: host.id, players, youHost: host.id === this.uid, game, size: take.length as 2 | 4, waitedMs: Date.now() - this.joinedAt });
      } else {
        // I host the queue but am not part of this group — keep waiting in a fresh queue
        this.timers.push(window.setTimeout(() => { if (!this.cancelled) this.enter(game, size); }, 600));
      }
    };
    peer.on("connection", (c) => {
      c.on("open", () => {
        if (!this.peer || this.waiting.length >= 12) { try { c.close(); } catch { /* noop */ } return; }
        c.on("data", (d: unknown) => {
          if (!d || typeof d !== "object") return;
          const m = d as QMsg;
          if (m.t === "q-add") {
            this.waiting.push({ id: String(m.id).slice(0, 12), name: String(m.name).slice(0, 14) || "بازیکن", conn: c, last: Date.now() });
            broadcast();
            if (this.waiting.length >= size) group(size);
          } else if (m.t === "q-leave") {
            this.waiting = this.waiting.filter((w) => w.conn !== c);
            broadcast();
          } else if (m.t === "pong") {
            const w = this.waiting.find((x) => x.conn === c);
            if (w) w.last = Date.now();
          }
        });
        c.on("close", () => {
          this.waiting = this.waiting.filter((w) => w.conn !== c);
          if (this.peer) broadcast();
        });
      });
    });
    peer.on("error", () => undefined);
    this.timers.push(window.setInterval(() => {
      const now = Date.now();
      for (const w of [...this.waiting]) {
        if (!w.conn) continue;
        try { w.conn.send({ t: "ping" } as QMsg); } catch { /* noop */ }
        if (now - w.last > 9000) { try { w.conn.close(); } catch { /* noop */ } this.waiting = this.waiting.filter((x) => x !== w); }
      }
      /* v94: فقط وقتی صف به اندازهٔ کافی پر شد گروه ساخته می‌شود — هیچ‌وقت با تعداد ناقص و ربات شروع نمی‌شود */
      if (this.waiting.length >= size) group(size);
    }, 1500));
  }

  private connectAsClient(game: GameMode, size: 2 | 4) {
    if (this.cancelled) return;
    let peer: Peer;
    try { peer = new Peer({ debug: 0 }); } catch { this.emit({ state: "failed", reason: "network" }); return; }
    this.peer = peer;
    let settled = false;
    const die = (reason: FailReason) => {
      if (settled || this.cancelled) return;
      settled = true;
      try { peer.destroy(); } catch { /* noop */ }
      this.failAsClient(game, size, reason);
    };
    const timer = window.setTimeout(() => die("timeout"), 15000);
    peer.on("open", () => {
      if (settled) return;
      const c = peer.connect(queueId(game, size), { reliable: true });
      this.conn = c;
      c.on("open", () => {
        if (settled) return;
        window.clearTimeout(timer);
        c.send({ t: "q-add", id: this.uid, name: this.name } as QMsg);
        this.emit({ state: "waiting", since: Date.now() });
      });
      c.on("data", (d: unknown) => {
        if (!d || typeof d !== "object") return;
        const m = d as QMsg;
        if (m.t === "ping") { try { c.send({ t: "pong" } as QMsg); } catch { /* noop */ } }
        else if (m.t === "q-state") this.emit({ count: m.n, size: m.size });
        else if (m.t === "q-match") {
          settled = true;
          this.emit({ state: "matched" });
          this.onMatch({ code: m.code, hostId: m.hostId, players: m.players, youHost: !!m.youHost, game, size, waitedMs: 0 });
          this.timers.push(window.setTimeout(() => this.destroy(), 600));
        } else if (m.t === "q-lost") {
          settled = true;
          try { peer.destroy(); } catch { /* noop */ }
          /* v94: تلاش مجدد خودکار و بی‌نهایت — تا وقتی کاربر لغو نکرده */
          if (!this.cancelled) { this.retries++; this.timers.push(window.setTimeout(() => this.attempt(game, size), 500)); }
        }
      });
      c.on("close", () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        try { peer.destroy(); } catch { /* noop */ }
        /* v94: تلاش مجدد خودکار و بی‌نهایت — تا وقتی کاربر لغو نکرده */
        if (!this.cancelled) { this.retries++; this.timers.push(window.setTimeout(() => this.attempt(game, size), 500)); }
      });
    });
    peer.on("error", (err: Error & { type?: string }) => {
      window.clearTimeout(timer);
      die(err && err.type === "peer-unavailable" ? "network" : "network");
    });
  }
}

/* ————————————————————————————————————————————————
   Presence: friends' online status + invitations
   ———————————————————————————————————————————————— */

export type InviteResult = "accepted" | "declined" | "timeout" | "offline";

export class Presence {
  private peer: Peer | null = null;
  private active = false;

  constructor(
    private uid: string,
    private name: () => string,
    private busy: () => boolean,
    private onInvite: (fromId: string, fromName: string, room: NetRoom, reply: (ok: boolean) => void) => void
  ) {}

  get online(): boolean { return this.active; }

  start() {
    if (!onlineSupported() || this.peer) return;
    try {
      const peer = new Peer(presenceId(this.uid), { debug: 0 });
      this.peer = peer;
      peer.on("open", () => { this.active = true; });
      peer.on("connection", (c) => {
        c.on("data", (d: unknown) => {
          if (!d || typeof d !== "object") return;
          const m = d as { t: string; from?: string; fromId?: string; room?: NetRoom };
          if (m.t === "probe") {
            try { c.send({ t: "probe-ok", name: this.name() }); } catch { /* noop */ }
            window.setTimeout(() => { try { c.close(); } catch { /* noop */ } }, 400);
          } else if (m.t === "inv" && m.room) {
            const reply = (ok: boolean) => {
              try { c.send({ t: "inv-reply", ok }); } catch { /* noop */ }
              window.setTimeout(() => { try { c.close(); } catch { /* noop */ } }, 400);
            };
            if (this.busy()) { reply(false); return; }
            this.onInvite(String(m.fromId ?? ""), String(m.from ?? "دوست شما"), m.room, reply);
          }
        });
      });
      peer.on("error", () => { /* id taken in another tab, or network — presence simply stays off */ });
      peer.on("disconnected", () => { try { peer.reconnect(); } catch { /* noop */ } });
    } catch { /* noop */ }
  }

  stop() {
    const p = this.peer;
    this.peer = null;
    this.active = false;
    try { p?.destroy(); } catch { /* noop */ }
  }

  private withTempPeer<T>(fn: (p: Peer, done: (v: T) => void) => void, fallback: T, ms: number): Promise<T> {
    return new Promise<T>((resolve) => {
      if (!onlineSupported()) { resolve(fallback); return; }
      let peer: Peer;
      try { peer = new Peer({ debug: 0 }); } catch { resolve(fallback); return; }
      let done = false;
      const finish = (v: T) => {
        if (done) return;
        done = true;
        window.clearTimeout(timer);
        try { peer.destroy(); } catch { /* noop */ }
        resolve(v);
      };
      const timer = window.setTimeout(() => finish(fallback), ms);
      peer.on("error", () => finish(fallback));
      peer.on("open", () => fn(peer, finish));
    });
  }

  /** Resolves with the friend's display name when they are online, null otherwise. */
  probe(friendId: string): Promise<string | null> {
    return this.withTempPeer<string | null>((peer, done) => {
      const c = peer.connect(presenceId(friendId), { reliable: true });
      c.on("open", () => { try { c.send({ t: "probe" }); } catch { /* noop */ } });
      c.on("data", (d: unknown) => {
        if (d && typeof d === "object" && (d as { t: string }).t === "probe-ok") done(String((d as { name?: string }).name ?? "") || "online");
      });
    }, null, 7000);
  }

  invite(friendId: string, myName: string, room: NetRoom): Promise<InviteResult> {
    return this.withTempPeer<InviteResult>((peer, done) => {
      let opened = false;
      const c = peer.connect(presenceId(friendId), { reliable: true });
      c.on("open", () => {
        opened = true;
        try { c.send({ t: "inv", from: myName, fromId: this.uid, room }); } catch { /* noop */ }
      });
      c.on("data", (d: unknown) => {
        if (!d || typeof d !== "object") return;
        const m = d as { t: string; ok?: boolean };
        if (m.t === "inv-reply") done(m.ok ? "accepted" : "declined");
      });
      c.on("close", () => { if (!opened) done("offline"); });
      c.on("error", () => done("offline"));
    }, "timeout", 25000);
  }
}

export type { Snapshot, FxEvent, BgSnapshot, BgFx, Seat };
