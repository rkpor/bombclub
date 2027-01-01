/**
 * v80 — رنگ‌جنگ (پینت‌بال تلگرامی) — پل میزبانی کامل داخل بمب کلاب
 * ─────────────────────────────────────────────
 * دقیقاً همان بازی آپلودشده کاربر: شبیه‌سازی izomورفیک چهاربهچهار با ربات‌ها،
 * رندر سه‌بعدی Three.js (زمین رنگ‌خور، سنگرهای بادی، بازیکن‌ها، نارنجک، پیکاپ)،
 * HUD کامل (نوار امتیاز، ساعت، مینی‌مپ، فید حذف، گاگل رنگ‌پاش)، جوی‌استیک لمسی
 * و کیبورد+موس. پس‌زمینهٔ منو هم «اَترکت» زندهٔ خود بازی است — میدان صحنه با
 * هشت ربات در حال رنگ‌پاشی و لوگوی رنگ‌جنگ روی زمین.
 * نتیجه با onMatchEnd به جریان رسمی باشگاه (رنک/XP/گنجینه) وصل می‌شود —
 * همان قرارداد v79، بدون هیچ تغییری در Play.tsx.
 */
import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent, type ReactNode } from "react";
import {
  Bomb,
  Bot,
  ChevronLeft,
  Flag,
  Home,
  Pause,
  RotateCw,
  Skull,
  Swords,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import {
  MARKER_LIST,
  MODES,
  PAINT,
  TEAMS,
  type MarkerId,
  type ModeId,
} from "@/pb/game/config";
import { BOT_NAMES } from "@/pb/game/bots";
import { MAPS, PLAY_MAPS, type MapId } from "@/pb/game/maps";
import { Attract } from "@/pb/attract";
import { LocalMatch, type LocalResult } from "@/pb/local";
import { GameView } from "@/pb/view3d/game-view";
import { Labels } from "@/pb/client/labels";
import { Input } from "@/pb/client/input";
import { Sound } from "@/pb/client/sound";
import { useStore } from "@/pb/client/store";
import { clock, fa, wholePercent } from "@/pb/client/format";
import { sfx } from "@/game/sound";
import { useLang } from "@/lib/i18n";
import { clamp, PB_TUNE } from "@/pb/game/config";
import { syncPb, tuneBool, tuneNum, tuneStr } from "@/lib/tune";
import { isVip } from "@/game/vip"; /* v82: گیت رنک‌دار فقط ViP */

/* v81: هم‌گام‌سازی ثانیهٔ مسابقه‌ها با استودیو به‌روزرسانی — کارت‌های منو همیشه عدد واقعی را نشان می‌دهند */
syncPb();
MODES.turf.seconds = Math.round(tuneNum("pbTurfSec", 150));
MODES.hunt.seconds = Math.round(tuneNum("pbHuntSec", 180));
MODES.hunt.target = Math.round(tuneNum("pbHuntTarget", 40));

export interface PbMatchResult {
  won: boolean;
  draw: boolean;
  us: number;
  them: number;
  kills: number;
  deaths: number;
  cells: number;
  secs: number;
}

interface Opts {
  mode: ModeId;
  mapId: MapId;
  marker: MarkerId;
  ranked: boolean;
}

const shuffle = (arr: string[]): string[] => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const teamColor = (team: 0 | 1): string => PAINT[team];

const PB_FAST =
  (() => {
    try {
      return new URLSearchParams(location.search).has("pbfast");
    } catch {
      return false;
    }
  })() && tuneBool("proFastMatch", false); /* v81: مسابقهٔ دیباگ فقط با اجازهٔ پنل مدیریت */;

export default function PaintballGame({
  playerName,
  autoOnline = false,
  onExit,
  onMatchEnd,
  onLiveChange,
}: {
  playerName: string;
  /** بازی سریع: مستقیم وارد مسابقهٔ رنک‌دار شو */
  autoOnline?: boolean;
  onExit?: () => void;
  onMatchEnd: (res: PbMatchResult) => void;
  /** v82: مسابقهٔ زنده = خروجِ وسط بازی، بدون مسابقهٔ زنده = خروجِ آزاد — برای جریان حرفه‌ای خروج */
  onLiveChange?: (live: boolean) => void;
}) {
  const { t, isFa } = useLang();
  const hostRef = useRef<HTMLDivElement | null>(null);
  const cvsRef = useRef<HTMLCanvasElement | null>(null);
  const tagsRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<GameView | null>(null);
  const attractRef = useRef<Attract | null>(null);
  const matchRef = useRef<LocalMatch | null>(null);
  const inputRef = useRef<Input | null>(null);
  const soundRef = useRef<Sound | null>(null);
  const labelsRef = useRef<Labels | null>(null);
  const pausedRef = useRef(false);
  const finishedRef = useRef(false);
  const [broken, setBroken] = useState(false);
  const [screen, setScreen] = useState<"menu" | "match">("menu");
  const [mode, setMode] = useState<ModeId>("turf");
  const [mapId, setMapId] = useState<MapId>("meydan");
  const [marker, setMarker] = useState<MarkerId>("classic");
  const [ranked, setRanked] = useState(autoOnline);
  const [matchKey, setMatchKey] = useState(0);
  const [ready, setReady] = useState(false);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [over, setOver] = useState<LocalResult | null>(null);
  const [last, setLast] = useState<PbMatchResult | null>(null);
  const optsRef = useRef<Opts>({ mode: "turf", mapId: "meydan", marker: "classic", ranked: autoOnline });
  const onEndRef = useRef(onMatchEnd);
  useEffect(() => {
    onEndRef.current = onMatchEnd;
  }, [onMatchEnd]);
  /* v82: گزارش وضعیت «مسابقهٔ زنده» به میزبان — پایهٔ جریان حرفه‌ای خروج */
  const onLiveRef = useRef(onLiveChange);
  useEffect(() => {
    onLiveRef.current = onLiveChange;
  }, [onLiveChange]);
  const liveRef = useRef(false);
  const announceLive = useCallback((live: boolean) => {
    if (liveRef.current === live) return;
    liveRef.current = live;
    onLiveRef.current?.(live);
  }, []);

  /* پل شروع مسابقه از مسیرهای برنامه‌ای (جستجوی آنلاین / بازی سریع) — v82 */
  const beginMatchRef = useRef<((o?: Partial<Opts>) => void) | null>(null);

  /* ————— v102: قاعدهٔ ۶۰ ثانیه — حریف ربات هرگز بی‌اجازه نمی‌آید —————
     گزارش کاربر: «حریف ربات نیاد؛ اگ پیدا نشد یک پیشنهاد بده که با ربات می‌تونی بازی کنی،
     بعد از ۱ دقیقه تلاش برای انلاین بازی کردن». جستجوی واقعی تا مهلت (پیش‌فرض دقیقاً ۶۰ثانیه)
     ادامه دارد و رادار + شمارش ثانیه‌ها زنده است. هیچ مسابقهٔ رباتی خودکار شروع نمی‌شود؛
     با پایان مهلت فقط «پیشنهاد» باز می‌شود: بازی با تیم ربات / ادامهٔ جستجو / لغو. */
  const [onlineLobby, setOnlineLobby] = useState(false);
  const [onlinePhase, setOnlinePhase] = useState<"searching" | "offer" | "botready">("searching");
  const [onlineElapsed, setOnlineElapsed] = useState(0);
  const netRef = useRef<{ code: string; clientId: string } | null>(null);
  const [onlineTeams, setOnlineTeams] = useState<{ allies: string[]; foes: string[]; ping: number; bot: boolean } | null>(null);
  const searchTimersRef = useRef<number[]>([]);
  const clearSearchTimers = useCallback(() => {
    for (const id of searchTimersRef.current) window.clearTimeout(id);
    searchTimersRef.current = [];
  }, []);
  /* چرخهٔ جستجو — مهلت اول = mmSearchSec، مهلت ادامهٔ جستجو = mmReofferSec */
  const searchStartRef = useRef(0);
  const cycleDeadlineRef = useRef(0);
  const buzz = useCallback((ms: number) => {
    if (!tuneBool("mmVibrate", true)) return;
    try { navigator.vibrate?.(ms); } catch { /* پشتیبانی نمی‌شود */ }
  }, []);
  const startOnlineSearch = useCallback(() => {
    sfx.click();
    clearSearchTimers();
    searchStartRef.current = Date.now();
    cycleDeadlineRef.current = Date.now() + Math.max(30, Math.round(tuneNum("mmSearchSec", 60))) * 1000;
    setOnlineElapsed(0);
    setOnlineTeams(null);
    setOnlinePhase("searching");
    setOnlineLobby(true);
  }, [clearSearchTimers]);
  /* قبول آگاهانهٔ پیشنهاد ربات — تیم ربات با نام واقعی ربات‌های بمب شروع می‌شود */
  const acceptBotOffer = useCallback(() => {
    clearSearchTimers();
    if (tuneBool("mmSoundFound", true)) sfx.start();
    buzz(35);
    const names = shuffle(BOT_NAMES);
    setOnlineTeams({ allies: names.slice(0, 3), foes: names.slice(3, 7), ping: 22 + ((Math.random() * 30) | 0), bot: true });
    setOnlinePhase("botready");
    const t2 = window.setTimeout(() => {
      setOnlineLobby(false);
      setRanked(true);
      try {
        beginMatchRef.current?.({ ranked: true });
      } catch (e) {
        console.error("[paintball] bot match start failed", e);
        setBroken(true);
      }
    }, 1500);
    searchTimersRef.current.push(t2);
  }, [buzz, clearSearchTimers]);
  const continueOnlineSearch = useCallback(() => {
    sfx.click();
    setOnlineTeams(null);
    setOnlinePhase("searching");
    cycleDeadlineRef.current = Date.now() + Math.max(30, Math.round(tuneNum("mmReofferSec", 60))) * 1000;
    setOnlineElapsed(0);
  }, []);
  const cancelOnlineSearch = useCallback(() => {
    sfx.click();
    clearSearchTimers();
    setOnlineLobby(false);
    setOnlineTeams(null);
    setOnlinePhase("searching");
    setOnlineElapsed(0);
  }, [clearSearchTimers]);
  /* تیک جستجو — هر ۲۵۰ms: شمارش زنده، پیشنهاد در مهلت و لغو خودکارِ بی‌نتیجه */
  useEffect(() => {
    if (!onlineLobby || onlinePhase !== "searching") return;
    const iv = window.setInterval(() => {
      const now = Date.now();
      setOnlineElapsed(Math.max(0, Math.floor((now - searchStartRef.current) / 1000)));
      if (now >= cycleDeadlineRef.current) {
        if (tuneBool("mmOfferBots", true)) {
          if (tuneBool("mmSoundOffer", true)) sfx.click();
          buzz(24);
          setOnlinePhase("offer");
        } else {
          /* پیشنهاد ربات خاموش است — جستجوی واقعی تا لغو ادامه دارد */
          cycleDeadlineRef.current = now + Math.max(30, Math.round(tuneNum("mmReofferSec", 60))) * 1000;
        }
      }
      const capMin = Math.max(0, Math.round(tuneNum("mmAutoCancelMin", 5)));
      if (capMin > 0 && now - searchStartRef.current >= capMin * 60_000) {
        clearSearchTimers();
        setOnlineLobby(false);
        setOnlineTeams(null);
        setOnlinePhase("searching");
        setOnlineElapsed(0);
      }
    }, 250);
    return () => window.clearInterval(iv);
  }, [onlineLobby, onlinePhase, buzz, clearSearchTimers]);
  /* صف واقعی سرور — مثل بمب رویال */
  useEffect(() => {
    if (!onlineLobby || onlinePhase !== "searching") return;
    const clientId = 'pb_' + Math.random().toString(36).slice(2, 10);
    let stop = false;
    const headers = () => { let tok=''; try { tok = localStorage.getItem('bombclub-api-token-v1') || ''; } catch {} return { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }; };
    const matched = (oppName: string, code?: string) => {
      if (stop) return; stop = true;
      if (code) netRef.current = { code, clientId };
      const names = shuffle(BOT_NAMES);
      setOnlineTeams({ allies: names.slice(0, 3), foes: [oppName, ...names.slice(3, 6)], ping: 30, bot: false });
      setOnlinePhase("botready");
      buzz(35);
      const t2 = window.setTimeout(() => { setOnlineLobby(false); setRanked(true); try { beginMatchRef.current?.({ ranked: true }); } catch { setBroken(true); } }, 1500);
      searchTimersRef.current.push(t2);
    };
    (async () => {
      try {
        const r = await fetch('/api/royale/queue', { method: 'POST', headers: headers(), body: JSON.stringify({ clientId, game: 'paintball', name: playerName || 'بازیکن' }) });
        const j = await r.json();
        if (j?.matched?.opponent?.name) { matched(j.matched.opponent.name, j.matched.code); return; }
      } catch {}
      while (!stop) {
        await new Promise((res) => setTimeout(res, 2500));
        if (stop) break;
        try {
          const r = await fetch('/api/royale/queue/' + clientId, { headers: headers() });
          const j = await r.json();
          if (j?.matched?.opponent?.name) { matched(j.matched.opponent.name, j.matched.code); break; }
        } catch {}
      }
    })();
    return () => { stop = true; fetch('/api/royale/queue/cancel', { method: 'POST', headers: headers(), body: JSON.stringify({ clientId }) }).catch(() => {}); };
  }, [onlineLobby, onlinePhase, buzz]);
  /* سینک کامل آنلاین پینت‌بال از رله سرور: موقعیت/نشانه/شلیک دو گوشی */
  useEffect(() => {
    if (screen !== "match" || !netRef.current) return;
    const { code, clientId } = netRef.current;
    let stop = false; let after = 0;
    const headers = () => { let tok=''; try { tok = localStorage.getItem('bombclub-api-token-v1') || ''; } catch {} return { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }; };
    const send = window.setInterval(() => {
      const m = matchRef.current as any;
      if (!m?.netSnapshot) return;
      fetch('/api/royale/relay/' + code, { method: 'POST', headers: headers(), body: JSON.stringify({ packet: { kind: 'pb', from: clientId, ...m.netSnapshot() } }) }).catch(() => {});
    }, 300);
    (async () => {
      while (!stop) {
        try {
          const r = await fetch('/api/royale/relay/' + code + '?after=' + after, { headers: headers() });
          const j = await r.json();
          after = j.next ?? after;
          for (const pkt of j.packets || []) {
            if (pkt.kind === 'pb' && pkt.from !== clientId) (matchRef.current as any)?.applyRemote?.(pkt);
          }
        } catch {}
        await new Promise((res) => setTimeout(res, 300));
      }
    })();
    return () => { stop = true; window.clearInterval(send); };
  }, [screen]);
  /* خروج از بازی وسط جستجو — تایمرها هرگز مسابقهٔ پشت‌سرِ بسته‌شده را روشن نمی‌کنند */
  useEffect(() => clearSearchTimers, [clearSearchTimers]);

  /* ————— بوت صحنهٔ سه‌بعدی + اَترکت منو + حلقهٔ رندر ————— */
  useEffect(() => {
    const cvs = cvsRef.current;
    const host = hostRef.current;
    if (!cvs || !host) return;

    const sound = new Sound();
    const input = new Input();
    const labels = new Labels(tagsRef.current!);
    soundRef.current = sound;
    inputRef.current = input;
    labelsRef.current = labels;
    setMuted(sound.muted);

    let view: GameView;
    try {
      view = new GameView(cvs);
    } catch (e) {
      console.error("[paintball] WebGL unavailable", e);
      setBroken(true);
      return;
    }
    viewRef.current = view;
    const offInput = input.attach();

    const observer = new ResizeObserver(() => view.resize(host.clientWidth, host.clientHeight));
    observer.observe(host);
    view.resize(host.clientWidth, host.clientHeight);

    let dead = false;
    let attract: Attract | null = null;
    let raf = 0;
    let lastT = performance.now();
    /* v81: سقف نرخ رندر + ذخیرهٔ باتری از پنل مدیریت */
    let lastFrame = 0;
    let ratioCap = -1;

    /* v83 فیکس ریشه‌ای «پینت‌بال آنلاین بازی نمی‌شود» — آماده‌سازی هرگز نباید دکمهٔ
       بازی را برای همیشه خاموش نگه دارد: هر خطای prepare() روی دستگاه‌های ضعیف/iOS
       گرفته می‌شود و ready همیشه روشن می‌شود؛ + تایمر ایمن ۶ ثانیه‌ای به‌عنوان تور
       نجات اگر هم‌چنان منتظر مانده بودیم. */
    void (async () => {
      try {
        await view.prepare();
      } catch (e) {
        console.error("[paintball] prepare failed — continuing without the pour logo", e);
      }
      if (dead || matchRef.current) return;
      try {
        attract = new Attract(view);
        attractRef.current = attract;
        view.setRig("home", 0, true);
      } catch (e) {
        console.error("[paintball] attract failed", e);
      }
      setReady(true);
    })();
    const readyKick = window.setTimeout(() => {
      if (!dead) setReady(true);
    }, 6000);

    const loop = (now: number): void => {
      raf = requestAnimationFrame(loop);
      /* v81: سقف نرخ رندر — ۳۰/۶۰/۱۲۰ + حالت ذخیرهٔ باتری */
      const saver = tuneBool("proBatterySaver", false);
      const cap = saver ? 30 : parseInt(tuneStr("proFpsCap", "60"), 10) || 60;
      if (cap < 120 && now - lastFrame < 1000 / cap - 1.5) return;
      lastFrame = now;
      const wantRatio = saver ? 1 : tuneNum("proPixelRatio", 1.5);
      if (wantRatio !== ratioCap) {
        ratioCap = wantRatio;
        view.setRatioCap(wantRatio);
      }
      const dt = Math.min(0.1, Math.max(0.001, (now - lastT) / 1000));
      lastT = now;
      const m = matchRef.current;
      if (m && !pausedRef.current) {
        m.frame(dt);
        /* پایان مسابقه — سوت، نمای بالا، تابلوی نتیجه */
        const res = m.result;
        if (res && !finishedRef.current) {
          finishedRef.current = true;
          announceLive(false); /* پایان مسابقه — خروج دیگر جریمه ندارد */
          input.enabled = false;
          input.reset();
          if (res.win === m.team) sound.win();
          else if (res.win !== -1) sound.lose();
          window.setTimeout(() => {
            if (!matchRef.current) return;
            view.setRig("top", m.team);
          }, 850);
          window.setTimeout(() => {
            if (!matchRef.current) return;
            const mine = m.team;
            const us = res.sc[mine];
            const them = res.sc[1 - mine];
            const out: PbMatchResult = {
              won: res.win === mine,
              draw: res.win === -1,
              us,
              them,
              kills: res.kills,
              deaths: res.deaths,
              cells: res.cells,
              secs: res.secs,
            };
            onEndRef.current(out);
            setLast(out);
            setOver(res);
          }, 2500);
        }
      } else if (attract) {
        /* v82: سرعت اَترکت منو از استودیو — تندی ربات‌های نمایشی */
        attract.frame(dt * (tuneNum("pbvAttractSpeed", 100) / 100));
      }
      view.render(dt);
      m?.late();
    };
    raf = requestAnimationFrame(loop);

    return () => {
      dead = true;
      window.clearTimeout(readyKick);
      cancelAnimationFrame(raf);
      observer.disconnect();
      offInput();
      labels.clear();
      announceLive(false);
      matchRef.current?.dispose();
      matchRef.current = null;
      attractRef.current = null;
      view.dispose();
      viewRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [announceLive]);

  /* ————— v100 فیکس «پینت‌بال آنلاین نمی‌شود» — مسیر بازی سریع/تورنومنت —————
     ورود خودکار حالا از همان تجربهٔ رسمی جستجوی حریف می‌گذرد (رادار → حریف پیدا شد →
     ورود به میدان)؛ دیگر شروع بی‌مقدمهٔ مسابقه نیست و هیچ صفحهٔ مرده‌ای باقی نمی‌ماند. */
  const autoSearchRef = useRef(false);
  useEffect(() => {
    if (autoOnline && ready && !matchRef.current && !autoSearchRef.current) {
      autoSearchRef.current = true;
      startOnlineSearch();
    }
    if (!autoOnline) autoSearchRef.current = false;
  }, [autoOnline, ready, startOnlineSearch]);

  const buildMatch = useCallback(
    (o: Opts) => {
      const view = viewRef.current;
      const input = inputRef.current;
      if (!view || !input) return;
      /* v83: ساخت مسابقه هرگز صفحه را مرده رها نمی‌کند — هر خطا به صفحهٔ «WebGL ندارد»
         با پیام روشن می‌رود تا بازیکن به‌جای یک صفحهٔ بی‌کنترل، یک راه‌خروج داشته باشد */
      let m: LocalMatch;
      try {
        const names = shuffle(BOT_NAMES);
        /* پایهٔ مهارت ربات‌ها از پنل مدیریت */
        const base = o.ranked ? PB_TUNE.skill : clamp(PB_TUNE.skill * 0.58, 0.25, 0.95);
        const skill = o.ranked ? base + Math.random() * 0.34 : base + Math.random() * 0.28;
        m = new LocalMatch(view, input, soundRef.current!, labelsRef.current!, {
          mapId: o.mapId,
          mode: o.mode,
          marker: o.marker,
          name: playerName,
          allies: names.slice(0, 3),
          foes: names.slice(3, 7),
          skill,
          fast: PB_FAST,
        });
      } catch (e) {
        console.error("[paintball] match start failed", e);
        setBroken(true);
        return;
      }
      attractRef.current = null;
      finishedRef.current = false;
      pausedRef.current = false;
      setPaused(false);
      setOver(null);
      matchRef.current = m;
      input.enabled = true;
      input.touch = matchMedia("(pointer: coarse)").matches;
      /* v82: اینست بالای HUD با نوار امتیاز هم‌تراز شد — فضای خالی بالای صحنه حذف شد */
      view.setInsets({ top: 8, bottom: input.touch ? 186 : 108, left: 0, right: 0 });
      announceLive(true);
      setScreen("match");
      setMatchKey((k) => k + 1);
    },
    [playerName, announceLive],
  );

  const startMatch = useCallback(() => {
    const view = viewRef.current;
    const input = inputRef.current;
    if (!view || !input) return;
    /* v82: گیت ViP برای مسابقهٔ رنک‌دار — با کلید پنل مدیریت (پیش‌فرض: باز برای همه) */
    const rankedNow = ranked && tuneBool("gateVipRanked", false) ? isVip(playerName) : ranked;
    if (ranked && !rankedNow) {
      sfx.illegal();
      return;
    }
    soundRef.current?.unlock();
    sfx.start();
    const o: Opts = { mode, mapId, marker, ranked: rankedNow };
    optsRef.current = o;
    buildMatch(o);
  }, [mode, mapId, marker, ranked, buildMatch]);
  beginMatchRef.current = (o) => {
    const base: Opts = { mode, mapId, marker, ranked: o?.ranked ?? ranked };
    const merged: Opts = { ...base, ...o };
    optsRef.current = merged;
    buildMatch(merged);
  };

  const toMenu = useCallback(() => {
    const view = viewRef.current;
    const input = inputRef.current;
    if (!view || !input) return;
    sfx.click();
    matchRef.current?.dispose();
    matchRef.current = null;
    finishedRef.current = false;
    pausedRef.current = false;
    setPaused(false);
    setOver(null);
    input.enabled = false;
    input.reset();
    view.setInsets({ top: 0, bottom: 0, left: 0, right: 0 });
    announceLive(false);
    const a = new Attract(view);
    attractRef.current = a;
    view.setRig("home", 0, true);
    setScreen("menu");
  }, [announceLive]);

  const togglePause = useCallback(
    (next?: boolean) => {
      const m = matchRef.current;
      if (!m || m.result) return;
      const v = next ?? !pausedRef.current;
      pausedRef.current = v;
      setPaused(v);
      const input = inputRef.current;
      if (v) {
        input?.reset();
      } else {
        input && (input.enabled = true);
        soundRef.current?.unlock();
      }
    },
    [],
  );

  const rematch = useCallback(() => {
    const view = viewRef.current;
    const input = inputRef.current;
    if (!view || !input) return;
    sfx.start();
    matchRef.current?.dispose();
    buildMatch(optsRef.current);
  }, [buildMatch]);

  /* Escape — مکث/ادامه */
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== "Escape") return;
      if (screen === "match" && matchRef.current) togglePause();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [screen, togglePause]);

  /* ————— v81: مکث خودکار وقتی تب/اپ مخفی می‌شود ————— */
  useEffect(() => {
    const onVis = (): void => {
      if (!document.hidden || !matchRef.current) return;
      if (!pausedRef.current && !matchRef.current.result) togglePause(true);
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [togglePause]);

  if (broken) {
    return (
      <div className="pb3-broken" data-testid="pb3-broken">
        <Trophy size={30} />
        <p>{t("بالا آمدن صحنهٔ بازی روی این دستگاه ممکن نشد — یک‌بار دیگر تلاش کنید یا با پشتیبانی در تماس باشید.", "The game scene could not start on this device — try again or contact support.")}</p>
        <button type="button" className="pb3-btn pb3-btn-ink" onClick={onExit}>
          {t("بازگشت به باشگاه", "Back to club")}
        </button>
      </div>
    );
  }

  /* ————— همیشه صحنه بالا می‌ماند؛ منو یا HUD روی آن می‌نشیند ————— */
  const stage = screen === "match" && matchRef.current ? (
    <MatchStage
      key={matchKey}
      match={matchRef.current}
      input={inputRef.current!}
      playerName={playerName}
      opts={optsRef.current}
      over={over}
      paused={paused}
      muted={muted}
      onTogglePause={() => togglePause()}
      onToggleMute={() => {
        const sd = soundRef.current!;
        sd.unlock();
        sd.setMuted(!sd.muted);
        setMuted(sd.muted);
      }}
      onMarker={(mk) => matchRef.current?.setMarker(mk)}
      onRematch={rematch}
      onExitToMenu={toMenu}
    />
  ) : null;

  return (
    <div className="pb3-root" ref={hostRef} data-testid={screen === "match" ? "pb-match" : "pb3-root"}>
      <canvas ref={cvsRef} className="pb3-scene" data-testid="pb3-canvas" />
      <div className="pb3-tags" ref={tagsRef} />
      {!ready && screen !== "match" && <div className="pb3-loading" data-testid="pb3-loading"><span className="pb3-loading-ball" /></div>}
      {stage}
      {screen !== "match" && (
      <div className="pb3-panel pb3-panel-home" data-testid="pb-menu">
        <div className="pb3-panel-body">
          <div className="pb3-menu-head">
            <div>
              <h1 className="pb3-display">{t("رنگ‌جنگ بمب", "Bomb Paintball")}</h1>
              <p>
                {t(
                  "زمین را رنگ کنید یا تیم حریف را حذف کنید — نبرد چهاربهچهار روی سنگرهای بادی",
                  "Paint the turf or wipe the other team — a 4v4 war over inflatable bunkers",
                )}
              </p>
            </div>
            {ranked && <span className="pb3-ranked-chip" data-testid="pb-online-chip">⚔ {t("رنک‌دار", "Ranked")}</span>}
          </div>

          <div className="pb3-label">{t("حالت مسابقه", "Match mode")}</div>
          <div className="pb3-cards">
            {(Object.keys(MODES) as ModeId[]).map((m) => (
              <button
                key={m}
                type="button"
                data-testid={`pb-mode-${m}`}
                onClick={() => { sfx.click(); setMode(m); }}
                className={`pb3-card ${mode === m ? "on" : ""}`}
              >
                <b className="pb3-display">{MODES[m].name}</b>
                <small>{MODES[m].goal}</small>
                <span className="pb3-card-meta">
                  {fa(MODES[m].seconds)} {t("ثانیه", "s")}
                </span>
              </button>
            ))}
          </div>

          <div className="pb3-label">{t("زمین بازی", "Arena")}</div>
          <div className="pb3-cards three">
            {PLAY_MAPS.map((m) => (
              <button
                key={m}
                type="button"
                data-testid={`pb-map-${m}`}
                onClick={() => { sfx.click(); setMapId(m); }}
                className={`pb3-card slim ${mapId === m ? "on" : ""}`}
              >
                <b className="pb3-display">{MAPS[m].name}</b>
              </button>
            ))}
          </div>

          <div className="pb3-label">{t("تفنگ رنگ‌پاش", "Paint marker")}</div>
          <div className="pb3-cards three">
            {MARKER_LIST.map((m) => (
              <button
                key={m.id}
                type="button"
                data-testid={`pb-marker-${m.id}`}
                onClick={() => { sfx.click(); setMarker(m.id); }}
                className={`pb3-card slim ${marker === m.id ? "on" : ""}`}
              >
                <b className="pb3-display">{m.name}</b>
                <small>{m.blurb}</small>
              </button>
            ))}
          </div>

          {/* ————— v100: جستجوی حریف آنلاین — مسیر رسمی آنلاینِ پینت‌بال، مشابه بقیهٔ بازی‌ها ————— */}
          <button
            type="button"
            onClick={startOnlineSearch}
            className="pb3-online-btn"
            data-testid="pb-online-search-btn"
          >
            <Swords size={17} />
            <span className="pb3-display">{t("جستجوی حریف آنلاین (۴به۴ رنک‌دار)", "FIND ONLINE 4v4 RANKED MATCH")}</span>
          </button>

          <button
            type="button"
            onClick={() => { sfx.click(); setRanked((v) => !v); }}
            className={`pb3-toggle ${ranked ? "on" : ""}`}
            data-testid="pb-online-toggle"
          >
            <Swords size={15} />
            <span>
              {ranked
                ? t("مسابقهٔ رنک‌دار — برد آنلاین ‎+۴۰‎ امتیاز رنک", "Ranked — online win +40 RP")
                : t("تمرین آفلاین — برد ‎+۲۴‎ امتیاز رنک", "Offline practice — win +24 RP")}
            </span>
          </button>

          <div className="pb3-start-row">
            <button type="button" className="pb3-ball" data-testid="pb-start" onClick={startMatch} disabled={!ready}>
              <span className="pb3-display">{t("بازی", "PLAY")}</span>
            </button>
            <button type="button" className="pb3-back" onClick={() => { sfx.click(); onExit?.(); }}>
              <ChevronLeft size={16} style={{ transform: isFa ? "none" : "rotate(180deg)" }} />
              {t("بازگشت به باشگاه", "Back to club")}
            </button>
          </div>

          {last && (
            <div className={`pb3-last-result ${last.won ? "win" : ""}`} data-testid="pb-last-result">
              {last.won
                ? t("مسابقهٔ قبل: برد!", "Last match: victory!")
                : last.draw
                  ? t("مسابقهٔ قبل: مساوی", "Last match: draw")
                  : t("مسابقهٔ قبل: باخت", "Last match: loss")}
            </div>
          )}
        </div>
      </div>
      )}

      {/* ————— v100: لابی جستجوی حریف آنلاین — رادار زنده و ورود به میدان ————— */}
      {onlineLobby && (
        <div className="pb3-lobby" data-testid="pb-online-search" dir={isFa ? "rtl" : "ltr"}>
          <div className="pb3-lobby-card">
            <div className="pb3-lobby-head">
              <span className="pb3-lobby-dot" />
              <b className="pb3-display">{t("بخش آنلاین رنگ‌جنگ بمب", "BOMB PAINTBALL ONLINE")}</b>
              <span className="pb3-lobby-live">{t("سرور فعال", "ONLINE")}</span>
            </div>

            {onlinePhase === "searching" ? (
              <div className="pb3-lobby-body">
                <div className="pb3-radar">
                  <span className="pb3-radar-ring" />
                  <span className="pb3-radar-core" />
                  <Swords size={30} />
                </div>
                <h3>{t("در حال جستجوی حریف آنلاین…", "SEARCHING FOR ONLINE OPPONENT...")}</h3>
                <p>{t("اتصال به سرورهای تاکتیکی بمب کلاب • نبرد ۴به۴ رنک‌دار", "Connecting to BombClub tactical servers • ranked 4v4")}</p>
                {tuneBool("mmShowElapsed", true) && (
                  <div className="pb3-elapsed" data-testid="pb-search-elapsed">
                    {t(`ثانیهٔ جستجو: ${fa(onlineElapsed)}`, `Searching… ${onlineElapsed}s`)}
                  </div>
                )}
                {tuneBool("mmShowQueueHint", true) && (
                  <div className="pb3-lobby-hint">{t("حریف ربات خودکار نمی‌آید — جستجوی واقعی ادامه دارد؛ بعد از یک دقیقه پیشنهاد بازی با ربات می‌آید", "No auto bots — the real search keeps running; after a minute you can choose to play with a bot squad")}</div>
                )}
                <button type="button" className="pb3-lobby-cancel" onClick={cancelOnlineSearch} data-testid="pb-search-cancel">
                  {t("لغو جستجو", "Cancel search")}
                </button>
              </div>
            ) : onlinePhase === "offer" ? (
              <div className="pb3-lobby-body" data-testid="pb-search-offer">
                <span className="pb3-offer-chip">{t("حریف آنلاین پیدا نشد", "NO ONLINE OPPONENT FOUND")}</span>
                <h3>{t("می‌خواهید با تیم ربات‌ها مسابقه بدهید؟", "Play against the bot squad instead?")}</h3>
                <p>
                  {t(
                    `بیش از ${fa(onlineElapsed)} ثانیه جستجو شد و حریف واقعی هم‌اکنون در صف نیست. می‌توانید همین حالا با ${tuneStr("mmBotLabel", "تیم ربات بمب")} مسابقهٔ رنک‌دار بدید یا جستجو را ادامه بدهید.`,
                    `We searched for over ${onlineElapsed}s and no real opponent is in the queue right now. You can start a ranked match against the ${tuneStr("mmBotLabel", "Bomb bot squad")} now, or keep searching.`,
                  )}
                </p>
                <div className="pb3-offer-actions">
                  <button type="button" className="pb3-offer-bot" onClick={acceptBotOffer} data-testid="pb-offer-bot">
                    <Bot size={16} />
                    {t("بازی با ربات‌ها", "Play with bots")}
                  </button>
                  <button type="button" className="pb3-offer-keep" onClick={continueOnlineSearch} data-testid="pb-offer-keep">
                    {t("ادامهٔ جستجوی آنلاین", "Keep searching online")}
                  </button>
                  <button type="button" className="pb3-lobby-cancel" onClick={cancelOnlineSearch} data-testid="pb-offer-cancel">
                    {t("لغو", "Cancel")}
                  </button>
                </div>
              </div>
            ) : (
              <div className="pb3-lobby-body">
                <span className="pb3-found-chip">{t("تیم ربات آمادهٔ مسابقه است", "BOT SQUAD READY")}</span>
                <div className="pb3-vs" dir="ltr">
                  <div className="pb3-team you">
                    <b>{playerName}</b>
                    <small>{t("تیم شما", "Your squad")}</small>
                    <span>{(onlineTeams?.allies ?? []).join(" · ")}</span>
                  </div>
                  <b className="pb3-vs-mark">VS</b>
                  <div className="pb3-team foe">
                    <b>{onlineTeams?.foes?.[0] ?? "??"}</b>
                    <small>{tuneStr("mmBotLabel", "تیم ربات بمب")}</small>
                    <span>{(onlineTeams?.foes ?? []).slice(1).join(" · ")}</span>
                  </div>
                </div>
                <div className="pb3-entering">
                  <span className="pb3-entering-dot" />
                  {t("در حال ورود به میدان نبرد…", "Entering battlefield...")}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* ————————————————— صحنهٔ مسابقه + HUD ————————————————— */

function MatchStage({
  match,
  input,
  playerName,
  opts,
  over,
  paused,
  muted,
  onTogglePause,
  onToggleMute,
  onMarker,
  onRematch,
  onExitToMenu,
}: {
  match: LocalMatch;
  input: Input;
  playerName: string;
  opts: Opts;
  over: LocalResult | null;
  paused: boolean;
  muted: boolean;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onMarker: (mk: MarkerId) => void;
  onRematch: () => void;
  onExitToMenu: () => void;
}) {
  const { t, digits } = useLang();
  const hud = useStore(match.hud, (s) => s);
  const us = hud.team;
  const them: 0 | 1 = us === 0 ? 1 : 0;
  const full = hud.mode === "turf" ? 100 : MODES.hunt.target;
  const urgent = hud.phase === "live" && hud.clock <= 15;
  const touch = input.touch;
  const gaugeRef = useRef<HTMLSpanElement | null>(null);
  const nadeRef = useRef<HTMLButtonElement | null>(null);
  const dotsRef = useRef<HTMLCanvasElement | null>(null);
  const floorRef = useRef<HTMLCanvasElement | null>(null);
  const splashRef = useRef<HTMLDivElement | null>(null);
  const seenSplash = useRef(hud.splashes);

  /* ————— مینی‌مپ — کف زمین + نقطه‌های هم‌تیمی — v82: بزرگ‌نمایی از استودیو ————— */
  useEffect(() => {
    const floor = floorRef.current;
    if (!floor) return;
    const g = floor.getContext("2d");
    if (!g) return;
    const SCALE = 3 * (tuneNum("pbMinimapZoom", 100) / 100);
    const map = match.map;
    floor.width = map.w * SCALE;
    floor.height = map.h * SCALE;
    const wall = new Path2D();
    for (const b of map.bunkers) {
      if (b.pts) {
        b.pts.forEach((v, i) => {
          if (i % 2) return;
          const x = v * SCALE;
          const y = (map.h - b.pts![i + 1]) * SCALE;
          if (i) wall.lineTo(x, y);
          else wall.moveTo(x, y);
        });
        wall.closePath();
      } else {
        wall.moveTo((b.x + b.r) * SCALE, (map.h - b.y) * SCALE);
        wall.arc(b.x * SCALE, (map.h - b.y) * SCALE, b.r * SCALE, 0, 7);
      }
    }
    g.fillStyle = "#f5f7f6";
    g.fillRect(0, 0, floor.width, floor.height);
    match.owned.forEach((v, i) => {
      if (!v) return;
      g.fillStyle = PAINT[v - 1];
      const row = (i / match.cols) | 0;
      g.fillRect(
        (i % match.cols) * 0.5 * SCALE,
        (map.h - (row + 1) * 0.5 * SCALE),
        0.5 * SCALE + 0.5,
        0.5 * SCALE + 0.5,
      );
    });
    g.fillStyle = "#1c1a33";
    g.fill(wall);
    return match.watchPaint((x, y, r, paint) => {
      g.fillStyle = PAINT[paint];
      g.beginPath();
      g.arc(x * SCALE, (map.h - y) * SCALE, r * SCALE, 0, 7);
      g.fill();
      g.fillStyle = "#1c1a33";
      g.fill(wall);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [match]);

  /* حلقهٔ HUD — گاگ‌ها، نقطه‌های مینی‌مپ، پاشش گاگل */
  useEffect(() => {
    let raf = 0;
    const loop = (): void => {
      raf = requestAnimationFrame(loop);
      const g = match.gauge;
      gaugeRef.current?.style.setProperty("--fill", String(g.reload || g.ammo));
      nadeRef.current?.style.setProperty("--fill", String(g.nade));
      const dots = dotsRef.current?.getContext("2d");
      if (dots && match.map) {
        const map = match.map;
        const S = 3 * (tuneNum("pbMinimapZoom", 100) / 100);
        dots.clearRect(0, 0, map.w * S, map.h * S);
        for (const f of match.frames) {
          if (!f.alive || f.team !== match.team) continue;
          dots.beginPath();
          dots.arc(f.x * S, (map.h - f.y) * S, f.me ? 7 : 5, 0, 7);
          dots.fillStyle = f.me ? "#ffffff" : "#1c1a33";
          dots.strokeStyle = f.me ? "#1c1a33" : "#ffffff";
          dots.lineWidth = f.me ? 4 : 2;
          dots.fill();
          dots.stroke();
        }
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [match]);

  /* پاشش رنگ روی گاگل هنگام ضربه خوردن — v82: کلید از استودیو */
  useEffect(() => {
    if (!tuneBool("pbGoggleSplash", true)) return;
    if (hud.splashes === seenSplash.current) return;
    const n = hud.splashes - seenSplash.current;
    seenSplash.current = hud.splashes;
    const box = splashRef.current;
    if (!box) return;
    for (let i = 0; i < n; i++) {
      const el = document.createElement("span");
      el.className = "pb3-goggle";
      const size = 54 + Math.random() * 62;
      el.style.width = `${size}px`;
      el.style.height = `${size * (0.7 + Math.random() * 0.5)}px`;
      el.style.left = `${Math.random() * 82}%`;
      el.style.top = `${Math.random() * 46}%`;
      el.style.background = PAINT[(Math.random() * 2) | 0];
      el.style.setProperty("--turn", `${(Math.random() * 50 - 25).toFixed(0)}deg`);
      box.append(el);
      window.setTimeout(() => el.remove(), 1600);
    }
  }, [hud.splashes]);

  return (
    <div className="pb3-stage">
      <div className="pb3-hud" data-testid="pb3-hud">
        {/* نوار امتیاز و ساعت */}
        <div className="pb3-scorebar" role="status" data-testid="pb-scorebar">
          <div className="pb3-score-fill">
            {[us, them].map((team) => (
              <span
                key={team}
                style={{
                  width: `${Math.min(100, (hud.score[team] / full) * 100)}%`,
                  background: teamColor(team),
                }}
              />
            ))}
          </div>
          <span className="pb3-score-num" style={{ color: teamColor(us) }}>
            {hud.mode === "turf" ? wholePercent(hud.score[us]) : fa(hud.score[us])}
          </span>
          <span className="pb3-score-num right" style={{ color: teamColor(them) }}>
            {hud.mode === "turf" ? wholePercent(hud.score[them]) : fa(hud.score[them])}
          </span>
          <span className={`pb3-clock ${urgent ? "urgent" : ""}`} dir="ltr" data-testid="pb-clock">
            {hud.phase === "live" ? clock(hud.clock) : "۰:۰۰"}
          </span>
          {/* v82: نمایشگر FPS — فقط با کلید استودیو */}
          {tuneBool("perfPingHud", false) && <span className="pb3-fps" data-testid="pb-fps">FPS</span>}
        </div>

        {/* مینی‌مپ */}
        <div
          className="pb3-minimap"
          style={match.team === 1 ? { rotate: "180deg" } : undefined}
          aria-hidden
        >
          <canvas ref={floorRef} className="pb3-mini-floor" />
          <canvas ref={dotsRef} className="pb3-mini-dots" />
        </div>

        {/* فید حذف‌ها — v82: تعداد سطرها از استودیو */}
        <div className="pb3-feedbox">
          {hud.feed.slice(-Math.max(1, Math.round(tuneNum("pbFeedLines", 3)))).map((f) => (
            <div key={f.id} className={`pb3-feed ${f.mine ? "mine" : ""}`}>
              <b style={{ color: teamColor(f.byTeam) }}>{f.by}</b>
              <i className="pb3-feed-w" />
              <span style={{ color: teamColor(f.victimTeam) }}>{f.victim}</span>
            </div>
          ))}
        </div>

        {/* دکمه‌های گوشه — مکث و صدا */}
        <div className="pb3-corner">
          <button type="button" className="pb3-ghost" onClick={onToggleMute} aria-label="sound">
            {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </button>
          <button type="button" className="pb3-ghost" onClick={onTogglePause} aria-label="pause" data-testid="pb-pause-btn">
            <Pause size={15} />
          </button>
        </div>

        {/* شعار بزرگ وسط صفحه */}
        {hud.phase === "over" && !over ? (
          <p className="pb3-big pb3-count pb3-outlined">{t("تمام!", "Time!")}</p>
        ) : hud.shout && hud.phase !== "over" ? (
          <p key={hud.shout.id} className="pb3-big pb3-shout pb3-outlined" aria-live="polite">
            {hud.shout.text}
          </p>
        ) : null}

        {/* آماده‌باش — شمارش معکوس */}
        {hud.phase === "ready" && (
          <div className="pb3-ready" data-testid="pb-ready">
            <p className="pb3-display pb3-outlined">{MODES[hud.mode].goal}</p>
            <span className="pb3-team-chip" style={{ background: teamColor(hud.team) }}>
              {t("تو در تیم", "You are on team")} {TEAMS[hud.team].name}
            </span>
            <p key={hud.clock} className="pb3-display pb3-count pb3-outlined pb3-count-big">
              {hud.clock > 0 ? (tuneBool("locPbLatinCount", false) ? String(hud.clock) : fa(hud.clock)) : ""}
            </p>
            {!touch && tuneBool("proTouchTutorial", true) && (
              <div className="pb3-keys">
                <span><kbd>W A S D</kbd> {t("حرکت", "move")}</span>
                <span>{t("موس: نشانه و شلیک", "Mouse: aim & fire")}</span>
                <span><kbd>E</kbd> {t("نارنجک", "grenade")}</span>
                <span><kbd>R</kbd> {t("پر کردن", "reload")}</span>
              </div>
            )}
          </div>
        )}

        {/* حذف شدی — تولد دوباره */}
        {!hud.alive && hud.phase === "live" && (
          <div className="pb3-rise pb3-out-card" data-testid="pb-out">
            <div className="pb3-out-head">
              <div>
                <p className="pb3-display">{t("حذف شدی", "You are out")}</p>
                {hud.killer && <p className="pb3-out-killer">{t("کار", "by")} {hud.killer} {t("بود", "was")}</p>}
              </div>
              <span className="pb3-respawn-num pb3-display">{fa(Math.max(1, hud.respawn))}</span>
            </div>
            <p className="pb3-out-label">{t("سلاح برای برگشت", "Weapon for the comeback")}</p>
            <div className="pb3-out-markers">
              {MARKER_LIST.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => { sfx.click(); onMarker(m.id); }}
                  className={m.id === MARKER_LIST[hud.mk]?.id ? "on" : ""}
                >
                  <b>{m.name}</b>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ————— کنترل لمسی — ————— */}
        {touch && !over && (
          <>
            <Pad side="left" label={t("حرکت", "move")} onMove={(on, x, y) => input.setMove(on, x, y)} />
            <Pad side="right" label={t("بکش و شلیک کن", "drag to shoot")} onMove={(on, x, y) => input.setAim(on, x, y)}>
              <span ref={gaugeRef} className="pb3-gauge" style={{ "--gauge-color": hud.reloading ? "#e3174f" : teamColor(hud.team) } as CSSProperties}>
                <span className="pb3-display pb3-gauge-num">
                  {hud.reloading ? <RotateCw className="size-6" /> : fa(hud.ammo)}
                </span>
              </span>
            </Pad>
            <button
              ref={nadeRef}
              type="button"
              tabIndex={-1}
              aria-label="grenade"
              onPointerDown={() => input.press("nade")}
              className="pb3-gauge pb3-nade-btn"
              style={{ "--gauge-color": teamColor(hud.team) } as CSSProperties}
            >
              {hud.nade ? <span className="pb3-display">{fa(hud.nade)}</span> : <Bomb className="size-6" />}
            </button>
            {!hud.reloading && hud.ammo < MARKER_LIST[hud.mk]?.mag * 0.6 && (
              <button type="button" tabIndex={-1} aria-label="reload" onPointerDown={() => input.press("reload")} className="pb3-reload-btn">
                <RotateCw className="size-5" />
              </button>
            )}
          </>
        )}

        {/* ————— گاگ‌های دسکتاپ — ————— */}
        {!touch && !over && (
          <div className="pb3-desk">
            <span className="pb3-desk-col">
              <span
                ref={gaugeRef}
                className="pb3-gauge pb3-desk-gauge"
                style={{ "--gauge-color": hud.reloading ? "#e3174f" : teamColor(hud.team) } as CSSProperties}
              >
                <span className="pb3-display">{hud.reloading ? <RotateCw className="size-6" /> : fa(hud.ammo)}</span>
              </span>
              <span className="pb3-desk-hint"><kbd>R</kbd> {t("پر کردن", "reload")}</span>
            </span>
            <span className="pb3-desk-col">
              <span ref={nadeRef} className="pb3-gauge pb3-desk-gauge" style={{ "--gauge-color": teamColor(hud.team) } as CSSProperties}>
                <span className="pb3-display">{hud.nade ? fa(hud.nade) : <Bomb className="size-6" />}</span>
              </span>
              <span className="pb3-desk-hint"><kbd>E</kbd> {t("نارنجک", "grenade")}</span>
            </span>
          </div>
        )}

        {/* لایهٔ پاشش رنگ روی گاگل */}
        <div className="pb3-splash-layer" ref={splashRef} />
      </div>

      {/* ————— مکث — ————— */}
      {paused && !over && (
        <div className="pb3-pause" onClick={onTogglePause} data-testid="pb-pause">
          <div className="pb3-pause-card" onClick={(e) => e.stopPropagation()}>
            <p className="pb3-display">{t("مکث", "Paused")}</p>
            <button type="button" className="pb3-btn pb3-btn-anar" onClick={onTogglePause}>
              {t("ادامهٔ مسابقه", "Resume")}
            </button>
            <button type="button" className="pb3-btn pb3-btn-mist" onClick={onRematch}>
              <RotateCw size={15} />
              {t("مسابقهٔ دوباره", "Restart")}
            </button>
            <button type="button" className="pb3-btn pb3-btn-ink" onClick={onExitToMenu}>
              <Home size={15} />
              {t("بازگشت به منو", "Back to menu")}
            </button>
          </div>
        </div>
      )}

      {/* ————— تابلوی نتیجه — ————— */}
      {over && (
        <div className="pb3-results" data-testid="pb-over">
          <div className={`pb3-results-card ${over.win === hud.team ? "win" : over.win === -1 ? "draw" : "loss"}`}>
            <Trophy size={26} className={over.win === hud.team ? "gold" : ""} />
            <h2 className="pb3-display">
              {over.win === -1
                ? t("مساوی!", "Draw!")
                : over.win === hud.team
                  ? t("پیروزی!", "Victory!")
                  : t("باخت", "Defeat")}
            </h2>
            <p className="pb3-results-sub">
              {over.win === -1
                ? t("دو زمین نیم‌نیم شد", "The field split in half")
                : `${t("برد با تیم", "Team win —")} ${TEAMS[over.win === hud.team ? us : them].name}`}
            </p>
            <div className="pb3-results-score">
              <span style={{ color: teamColor(us) }}>{over.mode === "turf" ? `${fa(over.sc[us])}${tuneBool("locPbPercent", true) ? "٪" : ""}` : fa(over.sc[us])}</span>
              <small>{over.mode === "turf" ? t("پوشش زمین", "turf coverage") : t("حذف تیمی", "team elims")}</small>
              <span style={{ color: teamColor(them) }}>{over.mode === "turf" ? `${fa(over.sc[them])}${tuneBool("locPbPercent", true) ? "٪" : ""}` : fa(over.sc[them])}</span>
            </div>
            <div className="pb3-results-table" data-testid="pb-results-table">
              {over.rows.map((r, i) => (
                <div key={r.id} className={`pb3-results-row ${r.team === hud.team ? "mine" : ""}`}>
                  <b>{fa(i + 1)}</b>
                  <span className="pb3-results-name">
                    {r.name === playerName ? t("شما", "You") : r.name}
                    {r.mvp ? " ★" : ""}
                  </span>
                  <span style={{ color: teamColor(r.team) }}>{TEAMS[r.team].name}</span>
                  <span className="pb3-results-kd">{fa(r.kills)}/{fa(r.deaths)}</span>
                </div>
              ))}
            </div>
            <div className="pb3-results-stats">
              <span><Skull size={13} /> {t("حذف شما", "your elims")}: <b>{digits(String(over.kills))}</b></span>
              <span><Swords size={13} /> {t("حذف‌شدن", "deaths")}: <b>{digits(String(over.deaths))}</b></span>
              <span><Flag size={13} /> {t("خانهٔ رنگ‌شده", "cells painted")}: <b>{digits(String(over.cells))}</b></span>
              <span><Timer size={13} /> {t("زمان", "duration")}: <b>{digits(String(over.secs))} {t("ثانیه", "s")}</b></span>
            </div>
            <div className="pb3-results-note">
              {opts.ranked
                ? t("نتیجه در رنک پینت‌بال ثبت شد — برد آنلاین ‎+۴۰‎ امتیاز رنک", "Recorded in the Paintball rank — online win +40 RP")
                : t("نتیجه در رنک تمرین ثبت شد — برد آفلاین ‎+۲۴‎ امتیاز رنک", "Recorded as practice — offline win +24 RP")}
            </div>
            <button type="button" className="pb3-btn pb3-btn-anar" data-testid="pb-again" onClick={onRematch}>
              <Zap size={15} fill="currentColor" />
              {t("مسابقهٔ دوباره", "Play again")}
            </button>
            <button type="button" className="pb3-btn pb3-btn-mist" data-testid="pb-exit" onClick={onExitToMenu}>
              <Home size={15} />
              {t("بازگشت به منو", "Back to menu")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ————— جوی‌استیک شناور — هر جا شست بگذی همان‌جا سبز می‌شود ————— */
function Pad({
  side,
  label,
  onMove,
  children,
}: {
  side: "left" | "right";
  label: string;
  onMove: (on: boolean, x: number, y: number) => void;
  children?: ReactNode;
}) {
  const stick = useRef<HTMLDivElement | null>(null);
  const knob = useRef<HTMLDivElement | null>(null);
  const held = useRef<{ id: number; x: number; y: number } | null>(null);
  const [used, setUsed] = useState(false);
  const report = useRef(onMove);
  useEffect(() => {
    report.current = onMove;
  });
  useEffect(() => () => report.current(false, 0, 0), []);
  /* v83: رهاسازی انگشت بیرون از پد هم باید استیک را صفر کند — وقتی setPointerCapture
     روی iOS در دسترس نباشد، pointerup ممکن است به خود پد نرسد؛ بدون این شبکهٔ ایمنی
     کاراکتر تا ابد به همان جهت راه می‌رود یا شلیک روشن می‌ماند. */
  useEffect(() => {
    const release = (): void => {
      if (!held.current) return;
      held.current = null;
      if (knob.current) knob.current.style.transform = "";
      if (stick.current) {
        stick.current.style.left = "";
        stick.current.style.top = "";
      }
      report.current(false, 0, 0);
    };
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    return () => {
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
    };
  }, []);
  const REACH = 52;

  const down = (e: RPointerEvent<HTMLDivElement>) => {
    if (held.current) return;
    /* v83 فیکس ریشه‌ای «پینت‌بال آنلاین بازی نمی‌شود» — iOS Safari در لمس واقعی
       setPointerCapture را با «No active pointer» می‌شکند؛ پرتابِ خطا بقیهٔ هندلر را
       می‌کُشد و جوی‌استیک هرگز فعّال نمی‌شود. کپچر فقط بهینه است، نه الزام —
       touch-action:none جلوی اسکرول را می‌گیرد و پد رویدادهای لمس را همان‌جا می‌گیرد. */
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* بی‌کپچر هم قابل بازی است */
    }
    held.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    const box = e.currentTarget.getBoundingClientRect();
    if (stick.current) {
      stick.current.style.left = `${e.clientX - box.left}px`;
      stick.current.style.top = `${e.clientY - box.top}px`;
    }
    setUsed(true);
    onMove(true, 0, 0);
  };
  const move = (e: RPointerEvent<HTMLDivElement>) => {
    const h = held.current;
    if (!h || h.id !== e.pointerId) return;
    let dx = e.clientX - h.x;
    let dy = e.clientY - h.y;
    const d = Math.hypot(dx, dy);
    if (d > REACH) {
      dx *= REACH / d;
      dy *= REACH / d;
    }
    if (knob.current) knob.current.style.transform = `translate(${dx}px, ${dy}px)`;
    onMove(true, dx / REACH, -dy / REACH);
  };
  const up = (e: RPointerEvent<HTMLDivElement>) => {
    if (held.current?.id !== e.pointerId) return;
    held.current = null;
    if (knob.current) knob.current.style.transform = "";
    if (stick.current) {
      stick.current.style.left = "";
      stick.current.style.top = "";
    }
    onMove(false, 0, 0);
  };

  return (
    <div
      className="pb3-pad"
      style={side === "left" ? { left: 0 } : { right: 0 }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    >
      <div
        ref={stick}
        className={`pb3-stick ${side === "left" ? "pb3-stick-l" : "pb3-stick-r"}`}
      >
        <div ref={knob} className="pb3-knob">
          {children}
        </div>
        {!used && <span className="pb3-pad-label">{label}</span>}
      </div>
    </div>
  );
}
