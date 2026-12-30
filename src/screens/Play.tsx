import {
  CSSProperties,
  PointerEvent as RPointerEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { HokmEngine, Snapshot, FxEvent, WIN_POINTS } from "@/game/engine";
import { BackgammonEngine, BgSnapshot, BgFx, BgLoc, mirrorBgLoc } from "@/game/backgammon";
import { estimateShelemBid, estimateSpadesBid } from "@/game/ai";
import { GameMode, MODE_MAP, MODE_EN, TrickMode } from "@/game/modes";
import { HudLogo, gameHudLogo } from "@/components/HudLogo"; /* v61: مدال لوگو کنار اسکوربورد */
import { LevelBadge } from "@/components/LevelBadge"; /* v69: نشان لول در نوار بالای بازی */
import { badgeTierOf, demoLevelOf } from "@/game/levelBadge"; /* v69: رتبهٔ نشان + لول نمایشی حریف‌ها */
import { godOn } from "@/game/god"; /* v89: حالت GoD — بدون هیچ پرداختی */
import { Seat, Suit, SUITS, SUIT_FA, SUIT_EN, SUIT_RED, seatName, legalCards } from "@/game/cards";
import { useApp } from "@/lib/store";
import { useLang } from "@/lib/i18n";
import { tuneBool, tuneNum } from "@/lib/tune"; /* v81: استودیو به‌روزرسانی */
import { motion } from "framer-motion";
import {
  levelOf,
  saveTreasure,
  syncClubRates,
  TreasureState,
  TREASURE_MAX,
  logReward,
} from "@/game/club";
import { saveStore, StoreState } from "@/game/store";
import { findProfanity, maskProfanity, saveMod, type ModRecord } from "@/game/profanity";
import { syncRates, Rates } from "@/game/currency";
import { ChatMessage, ChatTrigger, pickBotLine, TableBubble } from "@/game/chat";
import { sfx } from "@/game/sound";
import { loadScores, loadHistory, logHistory, recordForfeit } from "@/game/highscores";
import { addRap, rapOf } from "@/game/rap";
import { addGameResult, GAME_RANK_LABEL, gameRankOf } from "@/game/gameRank"; /* v58: رنک‌بندی هر بازی */
import { perksOf, runAutoAwards } from "@/game/honors"; /* v59: پاداش نشان‌های سیستمی */
import { msToNextUnit } from "@/game/health"; /* v55: شمارش معکوس باتری در تُست گیت */
import { AVATARS } from "@/lib/data"; /* v56: آواتار حریف واقعی روی میز */
import { pushSec } from "@/game/security";
import { fmtMG, fmtNum } from "@/game/format";
import { PlayingCard } from "@/components/PlayingCard";
import { SuitIcon } from "@/components/SuitIcon";
import { ParticleLayer, ParticleAPI } from "@/components/ParticleLayer";
import { I } from "@/components/icons";
import { ChatDrawer } from "@/components/ChatDrawer";
import { BackgammonBoard } from "@/components/BackgammonBoard";
import { CardTable3D } from "@/components/CardTable3D";
import { OnlineHubModal, HostConfig, HubTab } from "@/components/OnlineHubModal";
import { FingerFootballGame } from "@/components/FingerFootballGame";
import PaintballGame, { type PbMatchResult } from "@/components/PaintballGame"; /* v79: پینت‌بال بمب کلاب */
import RoyaleGame, { type RoyaleMatchResult } from "@/royale/RoyaleGame"; /* v99: بمب رویال — نبرد ۱به۱ آنلاین */
import {
  OnlineController, OnlineDeps, NetState, NetRoom, NetPlayer, humansInView,
  MatchQueue, Presence, QueueView, QueueMatch, Friend,
  loadUid, parseFragment, clearFragment, type GuestAv,
} from "@/game/online";
import {
  botTrickle,
  goLive,
  pushFame,
  resolveRound,
  stepBracket,
  Tournament,
} from "@/game/tournament";
import { LeaveDialog, BgGameOverPanel, BridgeLeaveDialog } from "@/components/MatchDialogs";
import { creditChestProgress, creditLike, creditLeaveReport, creditTournamentQuit, likedToday } from "@/game/credit"; /* v65: اعتبار — لایک حریف و جریمهٔ خروج */
import { fileSystemReport } from "@/game/playerReports"; /* v65: ریپورت خودکار خروج حریف */
import { isVip } from "@/game/vip"; /* v82: پاداش ViP */
import { AdminPlayer, AdminState, adminLog } from "@/game/admin";
import { recordMatch, recordEvent, type MatchRecordInput } from "@/game/events";
import {
  BidPicker,
  HandOverPanel,
  MatchOverPanel,
  PausePanel,
  ShelemBidPicker,
  TalahDiscardPicker,
  TrumpPicker,
} from "@/components/Overlays";

const vars = (v: Record<string, string | number>) => v as CSSProperties;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

const OPP: Array<{ seat: 1 | 2 | 3; pos: "e" | "n" | "w"; initial: string; initialEn: string; role: string; roleEn: string }> = [
  { seat: 1, pos: "e", initial: "ا", initialEn: "E", role: "حریف", roleEn: "Opponent" },
  { seat: 2, pos: "n", initial: "م", initialEn: "N", role: "یار شما", roleEn: "Your partner" },
  { seat: 3, pos: "w", initial: "ن", initialEn: "W", role: "حریف", roleEn: "Opponent" },
];


const AMBIENT: Array<[Suit, string, string, number, number, number, string]> = [
  ["spades", "6%", "18%", 74, 16, 0, ""],
  ["hearts", "88%", "12%", 56, 19, 2, "red"],
  ["diamonds", "93%", "66%", 82, 14, 1, "red"],
  ["clubs", "3%", "70%", 60, 17, 3, ""],
  ["spades", "78%", "88%", 44, 21, 1.5, ""],
  ["hearts", "14%", "44%", 38, 18, 4, "red"],
];

const MODE_KEY = "bombclub-last-mode";

/** پاداش هر برد در حالت آفلاین — ۰.۰۱ بمب گلد (اقتصاد جدید باشگاه؛ باخت پاداش بمب گلد ندارد) */
const OFFLINE_WIN_REWARD = 0.01;
/* v81: ضریب بمب گلد برد از استودیو به‌روزرسانی پنل مدیریت */
const goldWinBase = (): number => OFFLINE_WIN_REWARD * (tuneNum("ecoGoldMul", 100) / 100);
/* v81: موشک‌های جشن — کلید اصلی از استودیو به‌روزرسانی پنل مدیریت */
const confettiOn = (): boolean => tuneBool("uiConfetti", true);

/** v56: آواتار قطعی ربات از روی نام — هر ربات بمب یک آواتار ثابت و رنگ اختصاصی دارد */
const botAvatarFor = (name: string): GuestAv => {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return { i: h % Math.max(1, AVATARS.length), h: h % 360 };
};

/** v56: src آواتار صندلی — تصویر شخصی یا آواتار کلاب با چرخش رنگ */
const avatarSrcOf = (av: GuestAv | undefined): string | null => {
  if (!av) return null;
  if (av.img) return av.img;
  const a = AVATARS[Math.max(0, Math.min(AVATARS.length - 1, av.i ?? 0))];
  return a ? a.img : null;
};

/** v55: mm:ss از میلی‌ثانیه — شمارش معکوس واحد بعدی باتری در تُست‌ها */
const fmtCountdown = (ms: number): string => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

function loadMode(): GameMode {
  try {
    const v = localStorage.getItem(MODE_KEY);
    if (v === "hokm" || v === "spades" || v === "shelem" || v === "backgammon") return v;
  } catch {
    /* noop */
  }
  return "hokm";
}

interface Floater {
  id: number;
  prefix?: string;
  signed?: string;
  suffix?: string;
  cls: string;
  suit?: Suit;
}

interface Actions {
  startOffline: (override?: GameMode) => void;
  restart: () => void;
  toMenu: () => void;
  togglePause: () => void;
  toggleMute: () => void;
  toggleChat: () => void;
  tryPlayIdx: (i: number) => void;
  moveSelection: (dir: 1 | -1) => void;
}

/** Online deps are re-created every render; the controller reads them through this proxy. */
function proxyDeps(get: () => OnlineDeps | null): OnlineDeps {
  const call = (k: string) => (...a: unknown[]) => {
    const cur = get() as unknown as Record<string, ((...x: unknown[]) => void) | undefined> | null;
    cur?.[k]?.(...a);
  };
  return {
    get hostName() { return get()?.hostName ?? "بازیکن"; },
    onState: call("onState") as OnlineDeps["onState"],
    onLive: call("onLive") as OnlineDeps["onLive"],
    onGuestState: call("onGuestState") as OnlineDeps["onGuestState"],
    onGuestFx: call("onGuestFx") as OnlineDeps["onGuestFx"],
    onEnd: call("onEnd") as OnlineDeps["onEnd"],
    onDropped: call("onDropped") as OnlineDeps["onDropped"],
    onOpponentLeft: call("onOpponentLeft") as OnlineDeps["onOpponentLeft"],
    onGuestDropped: call("onGuestDropped") as OnlineDeps["onGuestDropped"],
    onSystem: call("onSystem") as OnlineDeps["onSystem"],
    onPeerChat: call("onPeerChat") as OnlineDeps["onPeerChat"],
  };
}

const QUICK_HANDS: Record<GameMode, number> = { hokm: 3, spades: 3, shelem: 3, backgammon: 0 };

const buzz = (pattern: number | number[]) => {
  try {
    if ("vibrate" in navigator) navigator.vibrate(pattern);
  } catch {
    /* noop */
  }
};

export default function PlayScreen() {
  const hokmRef = useRef<HokmEngine | null>(null);
  if (!hokmRef.current) hokmRef.current = new HokmEngine();
  const hokm = hokmRef.current;

  const bgRef = useRef<BackgammonEngine | null>(null);
  if (!bgRef.current) bgRef.current = new BackgammonEngine();
  const bg = bgRef.current;

  /* ————— state مشترک کلاب از BombProvider (قالب جدید) ————— */
  const app = useApp();
  /* v33: زبان برنامه — کل سطح میز بازی هم با تغییر زبان فارسی/انگلیسی عوض می‌شود */
  const { t, isFa, setLang } = useLang();
  /* ————— v69: لول بازیکن و رتبهٔ نشانش — چیپ نوار بالای بازی + حلقهٔ لول دور آواتار —————
     درخواست کاربر: «در نوار بالا بازی لول بازیکن و ایکون لولش کنارش یا دور قاب لول باشه جذاب خفن». */
  const myLevel = levelOf(app.club.xp).level;
  const myTier = badgeTierOf(myLevel);
  /** دسترسی پایدار به آخرین t() داخل کلوزرهای ماندگار (هندلرهای FX، دپ‌های آنلاین) */
  const tRef = useRef(t);
  tRef.current = t;
  const { club, updateClub, cosmetics: store, updateCosmetics: setStore, admin, updateAdmin, tour, setTour, treasure, setTreasure, setFame, setHistory, scores, setScores, name, hokmLen, setHokmLen, mod, muted, setMuted, setRewards, events, setEvents } = app;
  const setMod = app.updateMod;

  const [mode, setModeState] = useState<GameMode>(() => loadMode());
  const [snapLocal, setSnap] = useState<Snapshot>(() => hokm.getSnapshot());
  const [bgsnapLocal, setBgsnap] = useState<BgSnapshot>(() => bg.getSnapshot());
  /** dice announced by the roll FX — lets the 3D dice show their FINAL face while tumbling */
  const [bgRollFx, setBgRollFx] = useState<{ dice: [number, number]; by: 0 | 1; n: number } | null>(null);
  // online (friend vs friend) session
  const [rHokm, setRHokm] = useState<Snapshot | null>(null);
  const [rBg, setRBg] = useState<BgSnapshot | null>(null);
  const [net, setNet] = useState<NetState | null>(null);
  const [onlineOpen, setOnlineOpen] = useState(false);
  const [hubTab, setHubTab] = useState<HubTab>("quick");
  const [dropKind, setDropKind] = useState<"dropped" | "left" | null>(null);
  const [queue, setQueue] = useState<QueueView | null>(null);
  /* v30: دوستان در کانتکست کلاب زندگی می‌کنند (باشگاه آنلاین هم می‌بیندشان) */
  const friends = app.friends;
  const setFriends = app.setFriends;
  const [friendStatus, setFriendStatus] = useState<Record<string, "online" | "offline" | "checking">>({});
  const [inviteStatus, setInviteStatus] = useState<Record<string, string>>({});
  const [invite, setInvite] = useState<{ fromId: string; fromName: string; room: NetRoom; reply: (ok: boolean) => void } | null>(null);
  const [presenceOn, setPresenceOn] = useState(false);
  const [gyroOn, setGyroOn] = useState(false);
  const [autoJoinCode, setAutoJoinCode] = useState<string | null>(null);
  const [pendingAddId, setPendingAddId] = useState<string | null>(null);
  const [uid] = useState(() => loadUid());
  const netRef = useRef<NetState | null>(null);
  netRef.current = net;
  const onlineRef = useRef<OnlineController | null>(null);
  const queueRef = useRef<MatchQueue | null>(null);
  const presenceRef = useRef<Presence | null>(null);
  const netDeps = useRef<OnlineDeps | null>(null);
  const friendsRef = useRef(friends);
  friendsRef.current = friends;
  const guestLive = !!net && net.role === "guest" && net.phase === "live";
  const guestRef = useRef(guestLive);
  guestRef.current = guestLive;
  const netRoomLive: NetRoom | null = net && net.phase === "live" && net.room ? net.room : null;
  /** the other humans at an online table, in this viewer's own frame of reference */
  const netHumans: NetPlayer[] = netRoomLive && net ? humansInView(net.role, net.mySeat, net.players, netRoomLive.game) : [];
  const humanSeats = new Set<Seat>(netHumans.map((h) => h.seat));
  const fxRef = useRef<{ hk: (e: FxEvent, remote?: boolean) => void; bg: (e: BgFx, remote?: boolean) => void } | null>(null);
  /** What the player sees: their own engine, or — as the online guest — the host's state rotated to their seat. */
  const snap: Snapshot = useMemo(() => {
    if (!guestLive || !rHokm) return snapLocal;
    let legalIds = rHokm.legalIds;
    if (rHokm.phase === "turn" && rHokm.turn === 0) {
      legalIds = new Set(
        legalCards(rHokm.playerHand, rHokm.trick, {
          restrictSpadesLead: rHokm.mode === "spades" && rHokm.trick.length === 0 && !rHokm.spadesBroken,
        }).map((c) => c.id)
      );
    }
    return { ...rHokm, legalIds };
  }, [guestLive, rHokm, snapLocal]);
  const bgsnap: BgSnapshot = useMemo(() => (guestLive && rBg ? rBg : bgsnapLocal), [guestLive, rBg, bgsnapLocal]);
  const [selected, setSelected] = useState<number | null>(null);
  const [illegalId, setIllegalId] = useState<string | null>(null);
  const [floaters, setFloaters] = useState<Floater[]>([]);
  const [vp, setVp] = useState({ w: window.innerWidth, h: window.innerHeight });
  const [arena, setArena] = useState({ w: 0, h: 0 });
  const [lastCoinsReward, setLastCoinsReward] = useState(0);
  /* v35: واحد انرژی سلامتی که در آخرین باخت کسر شد — نمایش در پنل نتیجه */
  const [lastHealthCost, setLastHealthCost] = useState(0);

  /* treasure path state lives in the BombProvider (قالب) */
  /* ————— تورنومنت + تالار افتخارات (v22) + دفتر رویدادهای بازیکن (v28) ————— */
  const tourRef = useRef<Tournament | null>(tour);
  tourRef.current = tour;
  /** مسابقهٔ جاریِ دور تورنومنت (بازی‌های کارتی/تخته) — در matchEnd حل می‌شود */
  const tourCtxRef = useRef<Tournament | null>(null);
  /** مسابقهٔ دور تورنومنتِ فوتبال انگشتی */
  const fsTourRef = useRef(false);

  const [leaveIntent, setLeaveIntent] = useState<"menu" | "restart" | null>(null);
  /** فوتبال انگشتی (بازی کلاسیک) — full-screen bridge */
  const [fsOpen, setFsOpen] = useState(false);
  const [fsAutoOnline, setFsAutoOnline] = useState(false);
  const fsOpenRef = useRef(false);
  fsOpenRef.current = fsOpen;
  const fsAutoOnlineRef = useRef(false);
  fsAutoOnlineRef.current = fsAutoOnline;
  /* ————— v79: پینت‌بال بمب کلاب — پل تمام‌صفحهٔ بازی جدید کلاب ————— */
  const [pbOpen, setPbOpen] = useState(false);
  const [pbAutoOnline, setPbAutoOnline] = useState(false);
  const pbTourRef = useRef(false);
  const pbAutoOnlineRef = useRef(false);
  pbAutoOnlineRef.current = pbAutoOnline;
  /* ————— v82: جریان حرفه‌ای خروج از پل‌های اکشن (پینت‌بال / فوتبال انگشتی) —————
     مسابقهٔ زنده = خروج با تأیید + ثبت باخت + قوانین اعتبار؛ بدون مسابقهٔ زنده = خروج آزاد */
  const [pbLive, setPbLive] = useState(false);
  const [fsLive, setFsLive] = useState(false);
  /* ————— v99: بمب رویال — پل تمام‌صفحهٔ نبرد ۱به۱ آنلاین ————— */
  const [royaleOpen, setRoyaleOpen] = useState(false);
  const [royaleAutoOnline, setRoyaleAutoOnline] = useState(false);
  const [royaleLive, setRoyaleLive] = useState(false);
  const royaleLiveRef = useRef(false);
  royaleLiveRef.current = royaleLive;
  const royaleAutoOnlineRef = useRef(false);
  royaleAutoOnlineRef.current = royaleAutoOnline;
  const [bridgeLeave, setBridgeLeave] = useState<"paintball" | "football" | "royale" | null>(null);
  const pbLiveRef = useRef(false);
  pbLiveRef.current = pbLive;
  const fsLiveRef = useRef(false);
  fsLiveRef.current = fsLive;
  /** بستن پل — فقط بستن، بدون قواعد (برای مسیر آزاد و بعد از تأیید) */
  const closeBridge = useCallback((game: "paintball" | "football" | "royale") => {
    if (game === "paintball") { setPbOpen(false); setPbAutoOnline(false); }
    else if (game === "royale") { setRoyaleOpen(false); setRoyaleAutoOnline(false); }
    else { setFsOpen(false); setFsAutoOnline(false); }
    app.navigate("games");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  /** خروج حرفه‌ای از پل: اگر مسابقهٔ زنده است → تأیید؛ وگرنه بستن آزاد (دور تورنومنت حل می‌شود)
   *  v82: کلیدهای استودیو — «تأیید همیشه» (secWarnExit) و «خروج دولمسی» (secDoubleTapExit) */
  const bridgeLastTapRef = useRef(0);
  const exitBridge = useCallback((game: "paintball" | "football" | "royale") => {
    const live = game === "paintball" ? pbLiveRef.current : game === "royale" ? royaleLiveRef.current : fsLiveRef.current;
    const warnAlways = tuneBool("secWarnExit", false);
    const doubleTap = tuneBool("secDoubleTapExit", false);
    if (doubleTap && (live || warnAlways)) {
      const now = Date.now();
      if (now - bridgeLastTapRef.current > 1800) {
        bridgeLastTapRef.current = now;
        sfx.click();
        app.showToast(t('برای خروج از مسابقهٔ زنده، دکمه را دوباره لمس کنید', 'Tap again to leave the live match'), 'info');
        return;
      }
      bridgeLastTapRef.current = 0;
    }
    const tour = game === "paintball" ? pbTourRef.current : game === "royale" ? false : fsTourRef.current;
    if (live || (warnAlways && !doubleTap)) { setBridgeLeave(game); return; }
    if (tour) resolveTourRound(false);
    closeBridge(game);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  /** تأیید شد: قواعد جدی — ثبت باخت + رنک + اعتبار آنلاین + حذف از دور تورنومنت */
  const confirmBridgeLeave = useCallback((game: "paintball" | "football" | "royale") => {
    setBridgeLeave(null);
    const online = game === "paintball" ? pbAutoOnlineRef.current : game === "royale" ? royaleAutoOnlineRef.current : fsAutoOnlineRef.current;
    const tour = game === "paintball" ? pbTourRef.current : false;
    if (tour) {
      resolveTourRound(false);
      creditTournamentQuit(nameRef.current.trim() || tRef.current('بازیکن', 'Player'));
      app.showToast(t('خروج از ترنومنت: ۸ اعتبار از شما کم شد', 'Tournament quit: 8 credit deducted'), 'error');
    } else {
      logMatchEvent({ game, won: false, forfeit: true, online });
      if (online) {
        creditLeaveReport(nameRef.current.trim() || tRef.current('بازیکن', 'Player'));
        fileSystemReport(nameRef.current.trim() || tRef.current('بازیکن', 'Player'), tRef.current('خروج خودخواسته از میان مسابقهٔ آنلاین', 'Voluntarily left a live online match'));
        app.showToast(t('خروج از مسابقهٔ آنلاین: باخت ثبت شد و ۵ اعتبار کم شد (قوانین کلاب)', 'Online leave: loss recorded and 5 credit deducted (club rules)'), 'error');
      } else {
        app.showToast(t('خروج از مسابقه: باخت در کارنامه ثبت شد', 'Left the match: a loss was recorded in your profile'), 'error');
      }
    }
    closeBridge(game);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  /* hokm match length — از BombProvider */
  const matchStartRef = useRef(0);
  const hokmLenRef = useRef<5 | 7>(hokmLen);
  hokmLenRef.current = hokmLen;
  /* ————— v95: تعداد بازیکن بازی‌های کارتی — دونفرهٔ واقعی (شما + یک حریف روبه‌رو، بدون ربات) یا چهارنفره ————— */
  const [playersCount, setPlayersCount] = useState<2 | 4>(2);
  const playersCountRef = useRef<2 | 4>(playersCount);
  playersCountRef.current = playersCount;
  const toastShown = useRef<Set<string>>(new Set());

  // In-game chat & mute
  const [chatOpen, setChatOpen] = useState(false);
  const [chatMuted, setChatMuted] = useState(false);
  const [mutedSeats, setMutedSeats] = useState<Set<Seat>>(() => new Set());
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [unreadChat, setUnreadChat] = useState(0);
  const [bubbles, setBubbles] = useState<Partial<Record<Seat, TableBubble>>>({});
  /** Shelem talah discard: card ids the player is throwing away */
  const [discardSel, setDiscardSel] = useState<string[]>([]);

  const [coarse] = useState(() => {
    try {
      return window.matchMedia("(pointer: coarse)").matches;
    } catch {
      return false;
    }
  });


  /* ————— Treasure Path (مسیر گنجینه) helpers ————— */
  const bumpTreasureGame = useCallback(() => {
    setTreasure((t) => {
      const next: TreasureState = { ...t, played: Math.min(TREASURE_MAX, t.played + 1) };
      saveTreasure(next);
      return next;
    });
    /* v65: پیشرفت صندوق گنجینه = ۱ اعتبار به سامانهٔ Credit score */
    try { creditChestProgress(nameRef.current.trim() || tRef.current('بازیکن', 'Player')); } catch { /* noop */ }
  }, []);

  /* ————— تورنومنت: شروع مسابقهٔ دور فعلی ————— */
  const startTourRound = useCallback(() => {
    const t = tourRef.current;
    if (!t || t.status !== "live") { sfx.illegal(); return; }
    const st = adminRef.current.settings;
    if (st.maintenance || st.gameMaintenance?.[t.game]) { sfx.illegal(); return; }
    const me = t.participants.find((x) => x.you);
    if (!me || me.outIn !== undefined) { sfx.illegal(); return; }
    /* v35: گیت سلامت — با انرژی صفر ورود به میز ممکن نیست */
    if (!healthGate()) return;
    if (t.game === "fingersoccer") {
      fsTourRef.current = true;
      sfx.start();
      setFsOpen(true);
    } else if (t.game === "paintball") {
      /* v79: دور تورنومنت پینت‌بال — همان مسیر اتصال مستقیم */
      pbTourRef.current = true;
      sfx.start();
      setPbOpen(true);
      setPbAutoOnline(true);
      if (tuneBool("trnRoundToast", true)) {
        appRef.current.showToast(tRef.current(`دور تورنومنت «${t.title}» باز شد — مسابقهٔ رنک‌دار شما آماده است`, `Tournament round of “${t.title}” is open — your ranked match is ready`), "info");
      }
    } else {
      tourCtxRef.current = t;
      launchMatchRef.current?.(t.game as GameMode);
      if (tuneBool("trnRoundToast", true)) {
        appRef.current.showToast(tRef.current(`دور تورنومنت «${t.title}» باز شد — میز شما آماده است`, `Tournament round of “${t.title}” is open — your table is ready`), "info");
      }
    }
  }, []);

  /** the launcher is assigned after launchMatch is defined (stable ref bridge) */
  const launchMatchRef = useRef<((m: GameMode) => void) | null>(null);

  /* ————— تورنومنت: پایان دور — advance براکت + اهداء خودکار صندوقچه ————— */
  const resolveTourRound = useCallback((won: boolean) => {
    const base = tourCtxRef.current ?? (fsTourRef.current ? tourRef.current : null) ?? (pbTourRef.current ? tourRef.current : null);
    tourCtxRef.current = null;
    fsTourRef.current = false;
    pbTourRef.current = false;
    if (!base || base.status !== "live") return;
    const next = resolveRound(base, won);
    const youName = next.participants.find((x) => x.you)?.name;
    if (next.status === "finished" && next.winner && next.winner === youName) {
      const done: Tournament = { ...next, chestAwarded: next.chestGold };
      setTour(done);
      const items = next.chestItems;
      const chestHealth = next.chestHealth ?? 0;
      if (next.chestGold > 0 || items.length > 0 || chestHealth > 0) {
        updateClub((c) => ({ ...c, coins: Math.round((c.coins + next.chestGold) * 100) / 100 }));
        /* v35: انرژی سلامت صندوقچهٔ جایزه — مستقیم به قهرمان اهداء می‌شود */
        if (chestHealth > 0) appRef.current.grantHealth(chestHealth);
        if (items.length > 0) {
          setStore((prev) => {
            const nx: StoreState = { ...prev, owned: [...new Set([...prev.owned, ...items])] };
            saveStore(nx);
            return nx;
          });
        }
        setRewards(
          logReward({
            ts: Date.now(),
            kind: "chest",
            label: `صندوقچهٔ جایزهٔ تورنومنت «${base.title}»`,
            itemIds: items,
            gold: next.chestGold,
          })
        );
        setEventsRef.current(recordEvent(eventsRef.current, {
          kind: "tournament",
          game: base.game,
          won: true,
          label: `قهرمانی تورنومنت «${base.title}»`,
          detail: `صندوقچهٔ جایزه: ${fmtMG(next.chestGold)} بمب گلد${items.length ? ` + ${items.length} قلم اقلام` : ""}${chestHealth > 0 ? ` + ${chestHealth} انرژی سلامت` : ""}`,
          gold: next.chestGold,
        }));
        (confettiOn() ? particles.current : null)?.confetti(2.2);
        buzz([60, 80, 60, 80, 140]);
        sfx.handWin();
        updateAdmin(
          adminLog(
            adminRef.current,
            "admin",
            `صندوقچهٔ جایزهٔ تورنومنت «${base.title}» (${fmtMG(next.chestGold)} بمب گلد${items.length ? ` + ${items.length} قلم` : ""}${chestHealth > 0 ? ` + ${chestHealth} انرژی سلامت` : ""}) به قهرمان ${youName} اهداء شد ✓`
          )
        );
      }
    } else {
      setTour(next);
      if (next.status === "finished") {
        updateAdmin(adminLog(adminRef.current, "admin", `تورنومنت «${base.title}» به پایان رسید — قهرمان: ${next.winner ?? "—"} ✓`));
      }
    }
  }, [setTour, updateClub, updateAdmin]);

  /* ————— دفتر رویدادهای بازیکن (v28): ثبت برد/باخت و رویدادها در پروفایل ————— */
  const adminRef = useRef(admin);
  adminRef.current = admin;
  const modRef = useRef(mod);
  modRef.current = mod;
  const storeRef = useRef(store);
  storeRef.current = store;
  const eventsRef = useRef(events);
  eventsRef.current = events;
  const setEventsRef = useRef(setEvents);
  setEventsRef.current = setEvents;
  /* مرجع‌های کویست/تیکت حذف شد — v31 باشگاه آنلاین ورود آزاد دارد */
  const appRef = useRef(app);
  appRef.current = app;
  /** v35: گیت سلامت — با صفر بودن انرژی، ورود به هر میز جدید بسته است (حساب مدیر برای تست مستثناست)
   *  v55: تُست حالا شمارش معکوس واحد بعدی باتری را هم نشان می‌دهد */
  const healthGate = useCallback((): boolean => {
    const ap = appRef.current;
    const st = adminRef.current.settings;
    if (!st.healthEnabled || ap.isAdmin || godOn()) return true; /* v89: چشم خدا — بدون هیچ پرداختی */
    if (ap.health > 0) return true;
    sfx.illegal();
    const msLeft = msToNextUnit({ day: "", health: ap.health, lastTick: ap.healthLastTick }, st.healthRefillMin);
    ap.showToast(
      tRef.current(
        `انرژی سلامت شما تمام شده — واحد بعدی تا ${fmtCountdown(msLeft)} پر می‌شود؛ یا از فروشگاه بخرید`,
        `You are out of health energy — next unit fills in ${fmtCountdown(msLeft)}; or buy more in the store`,
      ),
      "error",
    );
    return false;
  }, []);
  /** v55: جایزهٔ شانس آفلاین — با شانس پنل‌پذیر، برد آفلاین به‌جای بمب گلد یک واحد شارژ می‌دهد */
  const payOfflineReward = useCallback((won: boolean): number => {
    if (!won) return 0;
    const st = adminRef.current.settings;
    const me = nameRef.current?.trim() || "بازیکن";
    /* v59: پاداش نشان‌های سیستمی — شانس جایزهٔ بیشتر (b04/b09/b11/b17/b27) و بمب گلد بیشتر (b10/b15/b18/b24/b30) */
    const perks = perksOf(me);
    /* v61: رویداد دوبرابر — بمب گلد برد آفلاین ×۲ */
    const ev = st.event2x;
    const goldMult = ev?.on && ev.until > Date.now() && ev.gold ? 2 : 1;
    /* v82: پاداش حرفه‌ای — ضریب بمب گلد اعضای ViP + گرد کردن با کلید استودیو */
    const vipMul = Math.max(100, Math.min(300, tuneNum("ecoVipGoldMul", 100))) / 100 * (isVip(me) ? 1 : 0) + (isVip(me) ? 0 : 1);
    const roundUp = tuneBool("ecoGoldRoundUp", false);
    const rawGold = goldWinBase() * goldMult * (1 + perks.gold / 100) * vipMul;
    if (!st.healthEnabled) return roundUp ? Math.round(rawGold) : Math.round(rawGold * 10000) / 10000;
    const chance = Math.max(0, Math.min(100, Math.round(st.offlineChargeChance + perks.luck)));
    if (chance > 0 && Math.random() * 100 < chance) {
      appRef.current.grantHealth(1);
      setLastCoinsReward(0);
      sfx.handWin();
      appRef.current.showToast(
        tRef.current("🎁 جایزهٔ شانس: ۱ شارژ انرژی به‌جای بمب گلد!", "🎁 Lucky prize: 1 health charge instead of BombGold!"),
        "success",
      );
      return 0;
    }
    return roundUp ? Math.round(rawGold) : Math.round(rawGold * 10000) / 10000;
  }, []);
  /** یک مسابقهٔ کامل را در پروفایل ثبت کن (برد/باخت + رویداد) */
  const logMatchEvent = useCallback((m: MatchRecordInput) => {
    setEventsRef.current(recordMatch(eventsRef.current, m));
    /* ————— v56 فیکس «میگه یک باتری کم شد ولی ۲ تا کم میشه»: پایان هر مسابقه (برد/باخت/مساوی،
       آنلاین یا آفلاین) دقیقاً یک هزینهٔ ثابت (healthCostFinish) از باتری کم می‌کند — دیگر
       هزینهٔ جداگانهٔ باخت روی آن سوار نمی‌شود؛ تُست دقیقاً همان عددی را می‌گوید که کم شده. ————— */
    const st = adminRef.current.settings;
    /* ————— v58: تُست واحد پایان مسابقه — نتیجه، XP، رپ و باتری همه در یک پیام ————— */
    const parts: string[] = [];
    let batteryPaid = 0;
    if (st.healthEnabled) {
      const finish = Math.max(0, Math.round(st.healthCostFinish));
      if (finish > 0) {
        const paidFinish = appRef.current.spendHealth(finish);
        if (paidFinish > 0) {
          batteryPaid = paidFinish;
          setLastHealthCost(paidFinish);
        }
      }
    }
    if (batteryPaid > 0) {
      parts.push(
        tRef.current(
          `−${batteryPaid} باتری (پایان ${GAME_RANK_LABEL[m.game] ?? m.game})`,
          `−${batteryPaid} battery (finished ${m.game})`,
        ),
      );
    }
    /* ————— v44: موتور ضد تقلب — بردِ غیرعادی سریع ثبت می‌شود ————— */
    if (st.antiCheatEnabled && m.won === true && !m.draw && matchStartRef.current > 0) {
      const secs = (Date.now() - matchStartRef.current) / 1000;
      if (secs > 0 && secs < 20) {
        pushSec("cheat", "warn", tRef.current(`برد غیرعادی سریع در ${m.game} (${Math.round(secs)} ثانیه) — برای بررسی ثبت شد`, `Suspiciously fast win in ${m.game} (${Math.round(secs)}s) — logged for review`));
      }
    }
    /* ————— v44: سامانهٔ رپ — هر برد آنلاین و آفلاین رپ می‌گیرد ————— */
    if (m.won === true && !m.draw) {
      const rate = m.online ? st.rapPerWinOnline : st.rapPerWinOffline;
      const gain = Math.max(0, Math.round(rate));
      if (gain > 0) {
        const who = nameRef.current?.trim() || "بازیکن";
        const res = addRap(who, gain, `${m.game} · ${m.online ? "برد آنلاین" : "برد آفلاین"}`);
        parts.push(tRef.current(`+${res.gained} رپ 🏅 (مجموع: ${res.rp})`, `+${res.gained} RP 🏅 (total: ${res.rp})`));
      }
    }
    /* ————— v58 فیکس لول‌بندی: پایان هر مسابقه بالاخره XP می‌دهد — برد +۳۵،
       مساوی +۲۰ و باخت +۱۲؛ تا اینجا XP فقط از پنل و شارژ کیف پول می‌آمد
       و سطح کلاب با بازی جلو نمی‌رفت ————— */
    const me = nameRef.current?.trim() || "بازیکن";
    /* v59: پاداش XP نشان سیستمی — صاعقه ‎+۱۵٪‎، تیرانداز ‎+۱۲٪‎، جام‌دار ‎+۱۰٪‎ و… */
    /* v61: رویداد دوبرابر — XP و رنک پایان مسابقه با ضریب رویداد */
    const ev = adminRef.current.settings.event2x;
    const evOn = !!ev?.on && ev.until > Date.now();
    const xpMult = evOn && ev.xp ? 2 : 1;
    /* v81: XP برد/مساوی/باخت از استودیو به‌روزرسانی پنل مدیریت */
    const xpBase = m.draw ? tuneNum("ecoXpDraw", 20) : m.won ? tuneNum("ecoXpWin", 35) : tuneNum("ecoXpLoss", 12);
    /* v82: XP اضافهٔ اعضای ViP از استودیو */
    const vipXpMul = 1 + (isVip(me) ? Math.max(0, Math.min(100, tuneNum("ecoVipXpBonus", 0))) / 100 : 0);
    const xpGain = Math.round(xpBase * (1 + Math.max(0, Math.min(60, perksOf(me).xp)) / 100) * xpMult * vipXpMul);
    /* v102: XP اضافهٔ روزهای بازی متوالی — کلید ecoXpStreak از استودیو (سقف ۷ روز) */
    let dayStreak = 0;
    try {
      const day0 = new Date().toISOString().slice(0, 10);
      const prevRaw = localStorage.getItem("bombclub-play-day");
      const prev = prevRaw ? (JSON.parse(prevRaw) as { d?: string; n?: number }) : {};
      dayStreak = prev.d === day0 ? Math.max(0, Math.min(7, prev.n ?? 0)) : 0;
      localStorage.setItem("bombclub-play-day", JSON.stringify({ d: day0, n: prev.d === day0 ? (prev.n ?? 0) + 1 : 1 }));
    } catch { /* حافظهٔ مسدود */ }
    const dayXpBonus = Math.max(0, Math.round(tuneNum("ecoXpStreak", 5))) * dayStreak;
    appRef.current.updateClub((c) => ({ ...c, xp: Math.max(0, Math.round((c.xp || 0) + xpGain + dayXpBonus)) }));
    /* v82: پاداش اولین برد روز — با کلید استودیو، پیش‌فرض خاموش */
    const firstWinBonus = Math.max(0, Math.round(tuneNum("ecoFirstWin", 0)));
    /* v102: پاداش اولین برد روز (موج سوم) — ecoFirstWinDay با پیش‌فرض ۱۰۰ */
    const firstWinBonus2 = Math.max(0, Math.round(tuneNum("ecoFirstWinDay", 100)));
    if (m.won && !m.draw && firstWinBonus + firstWinBonus2 > 0) {
      try {
        const day = new Date().toISOString().slice(0, 10);
        const key = `bombclub-firstwin-${day}`;
        if (!localStorage.getItem(key)) {
          localStorage.setItem(key, "1");
          const fwTotal = firstWinBonus + firstWinBonus2;
          appRef.current.updateClub((c) => ({ ...c, coins: Math.round((c.coins + fwTotal) * 100) / 100 }));
          parts.push(tRef.current(`🎉 اولین برد روز: +${fwTotal} بمب گلد`, `🎉 First win today: +${fwTotal} BombGold`));
        }
      } catch { /* حافظهٔ مسدود */ }
    }
    /* v102: پاداش زنجیرهٔ برد — هر برد متوالی ecoWinStreakStep بیشتر (تا ecoStreakCap پله) */
    if (m.won && !m.draw) {
      try {
        const day = new Date().toISOString().slice(0, 10);
        const prevRaw = localStorage.getItem("bombclub-win-streak");
        const prev = prevRaw ? (JSON.parse(prevRaw) as { d?: string; n?: number }) : {};
        const streak = prev.d === day ? Math.max(0, (prev.n ?? 0)) + 1 : 1;
        localStorage.setItem("bombclub-win-streak", JSON.stringify({ d: day, n: streak }));
        const step = Math.max(0, Math.round(tuneNum("ecoWinStreakStep", 10)));
        const cap = Math.max(1, Math.round(tuneNum("ecoStreakCap", 5)));
        const streakBonus = step * Math.min(streak, cap);
        if (streakBonus > 0) {
          appRef.current.updateClub((c) => ({ ...c, coins: Math.round((c.coins + streakBonus) * 100) / 100 }));
          parts.push(tRef.current(`🔥 زنجیرهٔ ${streak} برد: +${streakBonus} بمب گلد`, `🔥 ${streak}-win streak: +${streakBonus} BombGold`));
        }
      } catch { /* حافظهٔ مسدود */ }
    }
    if (xpMult > 1) parts.push(tRef.current("🔥 رویداد دوبرابر: XP ×۲", "🔥 Double event: XP ×2"));
    parts.push(
      tRef.current(
        `${m.draw ? "مساوی" : m.won ? "برد" : "باخت"} · +${xpGain + dayXpBonus} XP ⚡`,
        `${m.draw ? "Draw" : m.won ? "Win" : "Loss"} · +${xpGain + dayXpBonus} XP ⚡`,
      ),
    );
    appRef.current.showToast(parts.join(tRef.current(" · ", " · ")), m.won && !m.draw ? "success" : "info");
    /* ————— v58 رنک‌بندی هر بازی: نتیجه در رنک همان بازی ثبت می‌شود — با برد
       رنک بالا می‌رود، با باخت کمی پایین؛ رسیدن به تیر تازه جشن ارتقای رنک می‌گیرد ————— */
    const rankRes = addGameResult(nameRef.current?.trim() || "بازیکن", m.game, {
      won: m.won,
      draw: m.draw,
      online: m.online,
      tournament: m.tournament,
      mult: evOn && ev.rank ? 2 : 1,
    });
    if (rankRes.tierUp && tuneBool("rankTierToast", true)) {
      const gLabel = GAME_RANK_LABEL[m.game] ?? m.game;
      appRef.current.pushNotif({
        icon: "trophy",
        title: { fa: `ارتقای رنک در ${gLabel}!`, en: `Rank up in ${gLabel}!` },
        body: {
          fa: `حالا رنک شما «${rankRes.tier.fa}» است — ${rankRes.pts} امتیاز رنک. با ادامهٔ بردن به تیر بعدی برسید.`,
          en: `You are now “${rankRes.tier.en}” — ${rankRes.pts} rank points. Keep winning to reach the next tier.`,
        },
      });
    }
    /* ————— v59: اهدای خودکار نشان‌های سیستمی — با آمار واقعی بازی؛ هر نشان با عملکرد خودش اهدا می‌شود ————— */
    try {
      const games = ["hokm", "shelem", "spades", "backgammon", "football", "paintball"];
      const gameWins: Record<string, number> = {};
      let wins = 0;
      for (const g of games) {
        const w = gameRankOf(me, g).wins;
        gameWins[g] = w;
        wins += w;
      }
      const fresh = runAutoAwards(me, { level: levelOf(clubRef.current.xp).level, wins, gameWins, rap: rapOf(me).rp });
      for (const b of fresh) {
        sfx.handWin();
        appRef.current.showToast(tRef.current(`نشان تازه: «${b.fa}» — ${b.faDesc}`, `New badge: “${b.en}” — ${b.enDesc}`), "success");
        appRef.current.pushNotif({
          icon: "gift",
          title: { fa: `نشان سیستمی تازه: «${b.fa}»`, en: `New system badge: “${b.en}”` },
          body: { fa: b.faDesc, en: b.enDesc },
        });
      }
    } catch {
      /* noop — اهدای نشان هرگز مسابقه را نمی‌شکند */
    }
  }, []);

  /* keep the currency engine in sync with the admin peg (1 BombGold = 25,000 Toman) */
  useEffect(() => {
    const r: Rates = {
      bombGoldToman: admin.settings.bombGoldToman,
      trxToman: admin.settings.trxToman,
    };
    syncRates(r);
    syncClubRates(r);
  }, [admin.settings.bombGoldToman, admin.settings.trxToman, admin.settings]);

  /* ————— تورنومنت: تیک لابی — عضویت تدریجی ربات‌ها و شروع خودکار در زمان مقرر ————— */
  useEffect(() => {
    const iv = window.setInterval(() => {
      const t = tourRef.current;
      if (!t || t.status !== "lobby") return;
      if (Date.now() >= t.startsAt) {
        setTour(goLive(t));
        updateAdmin(adminLog(adminRef.current, "admin", `تورنومنت «${t.title}» در زمان مقرر آغاز شد — براکت زنده فعال است ✓`));
        return;
      }
      const next = botTrickle(t, nameRef.current.trim() || "بازیکن");
      if (next !== t) setTour(next);
    }, 5000);
    return () => window.clearInterval(iv);
  }, [setTour, updateAdmin]);

  /* ————— تورنومنت: تماشای زندهٔ براکت (الگوگیری از پلاتو) — وقتی بازیکن حذف شده یا
     بلیط نگرفته، هر دور با فاصلهٔ چند ثانیه به‌صورت زنده جلو می‌رود ————— */
  useEffect(() => {
    const iv = window.setInterval(() => {
      const t = tourRef.current;
      if (!t || t.status !== "live") return;
      const you = t.participants.find((p) => p.you);
      if (you && you.outIn === undefined) return; // the player must play their own match
      const next = stepBracket(t);
      if (next !== t) {
        setTour(next);
        if (next.status === "finished" && next.winner) {
          updateAdmin(adminLog(adminRef.current, "admin", `تورنومنت «${t.title}» به پایان رسید — قهرمان: ${next.winner} (پخش زندهٔ براکت) ✓`));
        }
      }
    }, 8000);
    return () => window.clearInterval(iv);
  }, [setTour, updateAdmin]);

  /* ————— تالار افتخارات: قهرمان هر تورنومنت تمام‌شده یک‌بار ثبت می‌شود ————— */
  useEffect(() => {
    const t = tour;
    if (!t || t.status !== "finished" || !t.winner || t.fameSaved) return;
    setFame(pushFame(t, nameRef.current.trim() || "بازیکن"));
    setTour({ ...t, fameSaved: true });
    updateAdmin(adminLog(adminRef.current, "admin", `قهرمان تورنومنت «${t.title}» (${t.winner}) در تالار افتخارات باشگاه ثبت شد ✓`));
  }, [tour, setTour, updateAdmin]);

  // Toast for NEW admin notifications — system announcements, store news and wallet
  // updates (bug reports stay unread for the admin inbox). The template toast is used.
  const toastTimer = useRef(0);
  useEffect(() => {
    const newest = admin.notifications
      .filter((n) => !n.read && n.kind !== "bug")
      .sort((a, b) => b.ts - a.ts)[0];
    if (!newest || toastShown.current.has(newest.id)) return;
    let last = 0;
    try { last = Number(localStorage.getItem("bombclub-last-toast-ts") || 0); } catch { last = 0; }
    if (newest.ts <= last) return;
    toastShown.current.add(newest.id);
    try { localStorage.setItem("bombclub-last-toast-ts", String(newest.ts)); } catch { /* noop */ }
    app.showToast(newest.title, newest.kind === "store" ? "info" : "success");
    if (admin.settings.soundNotifications) sfx.coin();
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => {}, 4600);
    updateAdmin({
      ...admin,
      notifications: admin.notifications.map((n) => (n.id === newest.id ? { ...n, read: true } : n)),
    });
  }, [admin.notifications, admin.settings.soundNotifications, updateAdmin, app]);

  const seatNames = useMemo<Partial<Record<Seat, string>>>(() => {
    const out: Partial<Record<Seat, string>> = {};
    if (name.trim()) out[0] = name.trim();
    for (const h of netHumans) out[h.seat] = h.name || "بازیکن";
    return out;
  }, [name, netHumans]);

  /* ————— v56: آواتار صندلی‌ها — حریف واقعی عکس پروفایل خودش را می‌فرستد؛
     ربات‌های بمب آواتار قطعی از روی نامشان می‌گیرند تا میز زنده دیده شود ————— */
  const seatAvatars = useMemo<Partial<Record<Seat, GuestAv>>>(() => {
    const out: Partial<Record<Seat, GuestAv>> = {};
    for (const h of netHumans) if (h.av) out[h.seat] = h.av;
    for (const s of [1, 2, 3] as Seat[]) {
      if (!out[s]) {
        const nm = seatName(s, seatNames);
        if (nm && nm !== "حریف" && nm !== "Opponent") out[s] = botAvatarFor(nm);
      }
    }
    return out;
  }, [netHumans, seatNames]);

  const seatInitials = useMemo<Partial<Record<Seat, string>>>(() => ({}), []);

  const modeRef = useRef(mode);
  modeRef.current = mode;
  const snapRef = useRef(snap);
  snapRef.current = snap;
  const bgsnapRef = useRef(bgsnap);
  bgsnapRef.current = bgsnap;
  const selectedRef = useRef(selected);
  selectedRef.current = selected;
  const nameRef = useRef(name);
  nameRef.current = name;
  const clubRef = useRef(club);
  clubRef.current = club;
  const chatOpenRef = useRef(chatOpen);
  chatOpenRef.current = chatOpen;
  const chatMutedRef = useRef(chatMuted);
  chatMutedRef.current = chatMuted;
  const mutedSeatsRef = useRef(mutedSeats);
  mutedSeatsRef.current = mutedSeats;
  const seatNamesRef = useRef(seatNames);
  seatNamesRef.current = seatNames;
  const treasureRef = useRef(treasure);
  treasureRef.current = treasure;

  const particles = useRef<ParticleAPI>(null);
  const shakeWrap = useRef<HTMLDivElement>(null);
  const arenaRef = useRef<HTMLDivElement>(null);
  const tableRef = useRef<HTMLDivElement>(null);
  const shakeState = useRef({ power: 0, t0: 0 });
  const tilt = useRef({ tx: 0, ty: 0, rx: 46, ry: 0 });
  const gyro = useRef({ on: false, beta0: 0, gamma0: 0, rx: 0, ry: 0 });
  const floaterId = useRef(0);
  const msgId = useRef(0);
  const illegalTimer = useRef(0);
  const bubbleTimers = useRef<Partial<Record<Seat, number>>>({});
  const gesture = useRef({ active: false, x0: 0, y0: 0, idx: -1, wasSel: false, moved: false, locked: false });

  /* ————— Chat helpers ————— */
  const showBubble = useCallback((seat: Seat, text: string) => {
    const id = ++msgId.current;
    setBubbles((b) => ({ ...b, [seat]: { seat, text, id } }));
    window.clearTimeout(bubbleTimers.current[seat]);
    bubbleTimers.current[seat] = window.setTimeout(() => {
      setBubbles((b) => (b[seat]?.id === id ? { ...b, [seat]: undefined } : b));
    }, 3200);
  }, []);

  const pushSystemChat = useCallback((text: string) => {
    const id = ++msgId.current;
    setChatMessages((list) => [...list.slice(-39), { id, seat: "system", sender: "BombClub", text, ts: Date.now() }]);
  }, []);

  const triggerBotChat = useCallback(
    (trigger: ChatTrigger, preferredSeat?: Seat) => {
      if (chatMutedRef.current) return;
      const m = modeRef.current;
      /* v95: دونفره — تنها ربات روی صندلی ۲ (حریف روبه‌رو) است */
      const duo = snapRef.current?.players === 2;
      const all: Seat[] = m === "backgammon" ? [1] : duo ? [2] : [1, 2, 3];
      const st = netRef.current;
      const humans = st && st.phase === "live" ? humansInView(st.role, st.mySeat, st.players, st.room?.game).map((h) => h.seat) : [];
      const seats: Seat[] = all.filter((x) => !humans.includes(x));
      if (!seats.length) return;
      const seat =
        preferredSeat && seats.includes(preferredSeat)
          ? preferredSeat
          : seats[Math.floor(Math.random() * seats.length)];
      if (mutedSeatsRef.current.has(seat)) return;
      const text = pickBotLine(trigger);
      const sender = seatName(seat, seatNamesRef.current);
      const id = ++msgId.current;
      setChatMessages((list) => [...list.slice(-39), { id, seat, sender, text, ts: Date.now() }]);
      showBubble(seat, text);
      if (!chatOpenRef.current) setUnreadChat((u) => Math.min(9, u + 1));
    },
    [showBubble]
  );

  /** put the local player row into the admin panel's muted list (auto-moderation) */
  const muteLocalPlayerRow = useCallback((s: AdminState, playerName: string): AdminState => {
    const nm = playerName.trim() || "بازیکن";
    const exists = s.players.find((p) => p.name === nm);
    const players: AdminPlayer[] = exists
      ? s.players.map((p) => (p.name === nm ? { ...p, status: "muted" } : p))
      : [
          {
            id: `u-local-${Date.now()}`,
            name: nm,
            level: levelOf(clubRef.current.xp).level,
            xp: clubRef.current.xp,
            coins: clubRef.current.coins,
            wins: 0,
            losses: 0,
            status: "muted",
            lastSeen: Date.now(),
            joined: Date.now(),
            vip: false,
          },
          ...s.players,
        ];
    return { ...s, players };
  }, []);

  const sendUserChat = useCallback(
    (text: string, isReaction = false) => {
      sfx.click();
      const st = adminRef.current.settings;
      const m0 = modRef.current;

      /* ——— anti-abuse pipeline: already muted? ——— */
      if (m0.autoMuted) {
        pushSystemChat(tRef.current("چت شما به‌دلیل توهین مکرر محدود است — پیام ارسال نشد.", "Your chat is restricted for repeated abuse — message not sent."));
        return;
      }

      /* ——— profanity filter → mask + count + auto-mute ——— */
      let outText = text;
      if (st.chatFilter && findProfanity(text).length > 0) {
        outText = maskProfanity(text);
        const count = m0.violations.length + 1;
        const nm = nameRef.current.trim() || "بازیکن";
        const nextMod: ModRecord = {
          ...m0,
          violations: [...m0.violations, { ts: Date.now(), text }].slice(-30),
          warnings: count,
        };
        if (st.autoMuteEnabled && count >= st.autoMuteThreshold) {
          nextMod.autoMuted = true;
          nextMod.mutedAt = Date.now();
          setMod(nextMod);
          saveMod(nextMod);
          pushSystemChat(tRef.current(
            `«${nm}» به‌دلیل ${count} بار توهین، چت او به‌صورت خودکار محدود شد.`,
            `${nm} was auto-restricted after ${count} counts of abuse.`,
          ));
          updateAdmin(
            adminLog(muteLocalPlayerRow(adminRef.current, nm), "chat", `میوت خودکار چت ${nm}: ${count} بار توهین شناسایی شد`)
          );
          sfx.illegal();
        } else {
          setMod(nextMod);
          saveMod(nextMod);
          if (st.autoMuteEnabled) {
            pushSystemChat(tRef.current(
              `هشدار ${count} از ${st.autoMuteThreshold}: توهین در چت ثبت شد؛ ادامهٔ توهین = محدودسازی خودکار چت.`,
              `Warning ${count} of ${st.autoMuteThreshold}: abuse logged; more abuse = automatic chat restriction.`,
            ));
          } else {
            pushSystemChat(tRef.current("توهین در چت برای مدیر گزارش شد.", "The abuse was reported to the management."));
          }
        }
      }

      const sender = nameRef.current.trim() || tRef.current("شما", "You");
      const id = ++msgId.current;
      setChatMessages((list) => [
        ...list.slice(-39),
        { id, seat: 0, sender, text: outText, ts: Date.now(), isReaction },
      ]);
      showBubble(0, outText);
      /* v94 فیکس «پیام برایه طرف مقابل نمیره»: پیام در اتاق انتظار هم به حاضران واقعی می‌رسد */
      const onlineSession = !!netRef.current && netRef.current.phase !== "setup" && netRef.current.phase !== "dropped";
      if (onlineSession) onlineRef.current?.sendChat(outText);
      /* v94: پاسخ ربات فقط در بازی آفلاین — روی میز آنلاین هیچ پیام ساختگی‌ای جواب نمی‌دهد */
      if (!onlineSession && !chatMutedRef.current && Math.random() < 0.72) {
        window.setTimeout(() => triggerBotChat("userReply"), 900 + Math.random() * 900);
      }
    },
    [showBubble, triggerBotChat, pushSystemChat, updateAdmin, muteLocalPlayerRow]
  );

  /* ————— v94: چت اتاق انتظار — از لحظهٔ باز شدن میز تا شروع مسابقه به حاضران واقعی می‌رسد ————— */
  const sendHubChat = useCallback((text: string) => {
    const clean = text.trim();
    if (!clean) return;
    sfx.click();
    const st = adminRef.current.settings;
    const outText = st.chatFilter && findProfanity(clean).length > 0 ? maskProfanity(clean) : clean;
    const sender = nameRef.current.trim() || tRef.current("شما", "You");
    setChatMessages((list) => [...list.slice(-39), { id: ++msgId.current, seat: 0, sender, text: outText, ts: Date.now() }]);
    if (netRef.current && netRef.current.phase !== "setup" && netRef.current.phase !== "dropped") onlineRef.current?.sendChat(outText);
  }, []);

  const toggleChatMute = useCallback(() => {
    sfx.click();
    setChatMuted((prev) => {
      const next = !prev;
      if (next) setBubbles({});
      return next;
    });
  }, []);

  const toggleSeatMute = useCallback(
    (seat: Seat) => {
      sfx.click();
      setMutedSeats((prev) => {
        const next = new Set(prev);
        const sName = seatName(seat, seatNamesRef.current);
        if (next.has(seat)) {
          next.delete(seat);
          pushSystemChat(tRef.current(`چت ${sName} وصل شد`, `${sName} unmuted`));
        } else {
          next.add(seat);
          setBubbles((b) => ({ ...b, [seat]: undefined }));
          pushSystemChat(tRef.current(`${sName} میوت شد`, `${sName} was muted`));
        }
        return next;
      });
    },
    [pushSystemChat]
  );

  /* ————— viewport & arena measurement ————— */
  useEffect(() => {
    const on = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener("resize", on);
    window.addEventListener("orientationchange", on);
    return () => {
      window.removeEventListener("resize", on);
      window.removeEventListener("orientationchange", on);
    };
  }, []);

  useLayoutEffect(() => {
    const el = arenaRef.current;
    if (!el) return;
    const measure = () => setArena({ w: el.clientWidth, h: el.clientHeight });
    measure();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", measure);
      return () => window.removeEventListener("resize", measure);
    }
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const isBg = mode === "backgammon";
  const inGame = isBg ? bgsnap.phase !== "menu" : snap.phase !== "menu";

  /* ————— v99: دکمهٔ بک تلگرام/اندروید — پایان «یهو ادامه بازی حکم میاد» —————
     بک هیچ‌وقت پنل توقف/ادامه بازی را باز نمی‌کند:
     · پل اکشن باز (رویال/پینت‌بال/فوتبال) → گفت‌وگوی خروج همان پل
     · وسط بازی آفلاین → مستقیم «خروج از میز؟»
     · لابی آنلاین باز → بستن لابی
     · پنل پیش از بازی → بازگشت به بازی‌ها */
  useEffect(() => {
    const onBack = () => {
      if (royaleOpen) { exitBridge("royale"); return; }
      if (pbOpen) { exitBridge("paintball"); return; }
      if (fsOpen) { exitBridge("football"); return; }
      if (onlineOpen) {
        const ph = netRef.current?.phase;
        if (ph === "review") onlineRef.current?.declineJoin();
        else if (ph && ph !== "live" && ph !== "setup" && ph !== "dropped") onlineRef.current?.cancel();
        if (queueRef.current) { queueRef.current.leave(); queueRef.current = null; setQueue(null); }
        setOnlineOpen(false);
        setDropKind(null);
        setAutoJoinCode(null);
        setPendingAddId(null);
        return;
      }
      if (inGame) {
        setLeaveIntent("menu");
        return;
      }
      app.navigate("games");
    };
    window.addEventListener("bombclub-back-pressed", onBack);
    return () => window.removeEventListener("bombclub-back-pressed", onBack);
  }, [royaleOpen, pbOpen, fsOpen, onlineOpen, inGame, app, exitBridge]);

  const inGameRef = useRef(inGame);
  inGameRef.current = inGame;

  // Reloading / closing the tab mid-match would silently waste a running match → browser warning
  const matchLive = inGame && (isBg ? bgsnap.phase : snap.phase) !== "matchOver";
  useEffect(() => {
    if (!matchLive) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [matchLive]);
  const isPaused = isBg ? bgsnap.paused : snap.paused;
  const myTurn = !isBg && snap.phase === "turn" && snap.turn === 0 && !snap.paused;
  const handN0 = !isBg ? snap.playerHand.length : 13;
  const hand = useMemo(() => {
    const avail = vp.w - 32;
    const n = Math.max(10, handN0 || 13);
    let cw = clamp(Math.min(vp.w * 0.122, vp.h * 0.126), 34, 60);
    /* v69 فیکس بهم‌ریختگی دست: عرض کارت طوری جمع می‌شود که همیشه ≥۵۰٪ هر کارت پیدا باشد
       و فن دست منظم بنشیند — قبلاً کارت‌ها تا ۴۹٪ روی هم می‌افتادند و رتبه‌ها ناخوانا بودند. */
    cw = Math.floor(Math.min(cw, avail / (1 + (n - 1) * 0.5)));
    const step = Math.max(cw * 0.5, Math.min(cw * 0.7, (avail - cw) / (n - 1)));
    /* v69: کمان ملایم‌تر — کارت‌های دو طرف بی‌دلیل بالا نمی‌پرند و ردیف هموار می‌ماند */
    const arcOf = (off: number) => Math.pow(Math.abs(off), 1.6) * cw * 0.012;
    return { cw, step, arcOf, arcMax: arcOf(6) };
  }, [vp, handN0]);

  const compact = arena.h > 0 && arena.h < 420;
  const tw = useMemo(() => {
    if (!arena.w || !arena.h) return 56;
    const seatNorthH = compact ? 56 : 94;
    const byHeight = (arena.h / 2 - seatNorthH) / 1.44;
    return Math.floor(clamp(Math.min(arena.h / 4.6, arena.w / 5.6, byHeight), 26, 62));
  }, [arena, compact]);
  const sideFan = clamp(arena.w * 0.11, 38, 88);
  const topFan = clamp(arena.w * 0.3, 88, 178);

  /* ————— Engine subscriptions ————— */
  useEffect(() => hokm.subscribe(setSnap), [hokm]);
  useEffect(() => bg.subscribe(setBgsnap), [bg]);

  useEffect(() => {
    const timers = new Set<number>();
    const later = (fn: () => void, ms: number) => {
      const id = window.setTimeout(() => {
        timers.delete(id);
        fn();
      }, ms);
      timers.add(id);
    };

    const point = (seat: Seat | "center") => {
      const r = arenaRef.current?.getBoundingClientRect();
      if (!r) return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      switch (seat) {
        case 0: return { x: cx, y: r.bottom - 10 };
        case 1: return { x: r.right - 50, y: cy };
        case 2: return { x: cx, y: r.top + 50 };
        case 3: return { x: r.left + 50, y: cy };
        default: return { x: cx, y: cy };
      }
    };
    const addFloater = (f: Omit<Floater, "id">) => {
      const id = ++floaterId.current;
      setFloaters((list) => [...list.slice(-2), { ...f, id }]);
      later(() => setFloaters((list) => list.filter((x) => x.id !== id)), 1550);
    };
    const shake = (power: number) => {
      shakeState.current = { power: Math.max(shakeState.current.power * 0.5, power), t0: performance.now() };
      if (shakeWrap.current) shakeWrap.current.style.willChange = "transform";
    };

    const handleHokmFx = (e: FxEvent, remote = false) => {
      const st = netRef.current;
      if (!remote && st?.role === "host" && st.phase === "live" && st.room) {
        onlineRef.current?.relayFx("hk", e);
      }
      switch (e.type) {
        case "shuffle": sfx.shuffle(); break;
        case "deal": sfx.deal(); break;
        case "turn": sfx.turn(); break;
        case "play": {
          sfx.play();
          const p = point("center");
          particles.current?.burst(p.x, p.y, { count: 6, speed: 130, size: 3, gravity: 300, life: 0.5, shapes: ["circle"] });
          break;
        }
        case "trump": {
          sfx.trump();
          const p = point("center");
          const cols = SUIT_RED[e.choice] ? ["#e2604f", "#f3d27c", "#c8453c"] : ["#3d4c5c", "#f3d27c", "#d9b45b"];
          particles.current?.burst(p.x, p.y, { count: 32, colors: cols, speed: 420, size: 6, life: 1.1 });
          addFloater({ prefix: `${tRef.current("حکم", "Trump")}: ${tRef.current(SUIT_FA[e.choice], SUIT_EN[e.choice])}`, cls: "gold", suit: e.choice });
          shake(6);
          if (Math.random() < 0.65) later(() => triggerBotChat("trump"), 600);
          break;
        }
        case "bid": {
          sfx.click();
          if (e.bid === 0) {
            addFloater({ prefix: `${seatName(e.seat, seatNamesRef.current)}: ${tRef.current("نیل!", "Nil!")}`, cls: "gold" });
            later(() => triggerBotChat("nil"), 500);
          }
          break;
        }
        case "trickEnd": {
          const p = point(e.seat);
          if (e.team === 0) {
            sfx.trickWin();
            if (e.cut) later(() => sfx.cut(), 120);
            later(() => sfx.coin(), 260);
            buzz(25);
            particles.current?.burst(p.x, p.y, { count: 24, speed: 380, size: 5, life: 1 });
            addFloater({
              prefix: e.cut ? tRef.current("حکم کردید!", "You cut it!") : undefined,
              signed: `+${e.gain}`,
              suffix: e.streak >= 2 ? tRef.current(`· ×${e.streak} پیاپی`, `· ×${e.streak} in a row`) : undefined,
              cls: "gold",
            });
            if (e.cut && Math.random() < 0.55) later(() => triggerBotChat("cut", 1), 450);
            else if (e.streak === 3) later(() => triggerBotChat("winTrick", 2), 450);
          } else {
            sfx.trickLose();
            if (e.cut) later(() => sfx.cut(), 120);
            buzz(15);
            particles.current?.burst(p.x, p.y, { count: 12, colors: ["#8f2b3a", "#5c130c", "#bfae8c"], speed: 240, size: 4, life: 0.7 });
            shake(4);
            if (e.cut) addFloater({ prefix: tRef.current("حریف حکم کرد!", "Opponent cut!"), cls: "red" });
          }
          break;
        }
        case "handEnd": {
          if (e.team === 0) {
            sfx.handWin();
            buzz([40, 60, 40]);
            (confettiOn() ? particles.current : null)?.confetti(0.8);
            shake(10);
            if (e.kind === "spades" && e.delta) {
              addFloater({ prefix: tRef.current("دست موفق!", "Hand won!"), signed: `${e.delta[0] >= 0 ? "+" : ""}${e.delta[0]}`, cls: "gold big" });
            } else {
              const label = e.kind === "kot" ? tRef.current("کُت!", "Kot!") : e.kind === "hakemKot" ? tRef.current("حکم‌کُت!", "Hakem kot!") : undefined;
              const hokmHand = e.kind === "kot" || e.kind === "normal" || e.kind === "hakemLost" || e.kind === "hakemKot";
              addFloater({ prefix: label, signed: `+${e.pts}`, suffix: hokmHand ? tRef.current("دست", "hands") : tRef.current("امتیاز", "pts"), cls: "gold big" });
              if (e.kind === "kot" || e.kind === "hakemKot") later(() => triggerBotChat("kot", 2), 500);
            }
          } else {
            sfx.handLose();
            buzz(60);
            shake(8);
            if (e.kind === "spades" && e.delta) {
              addFloater({ signed: `${e.delta[0] >= 0 ? "+" : ""}${e.delta[0]}`, suffix: tRef.current("امتیاز", "pts"), cls: "red big" });
            } else {
              const label = e.kind === "kot" ? tRef.current("کُت شدیم!", "We got kot!") : e.kind === "hakemKot" ? tRef.current("حکم‌کُت شدیم!", "Hakem kot on us!") : undefined;
              const hokmHand = e.kind === "kot" || e.kind === "normal" || e.kind === "hakemLost" || e.kind === "hakemKot";
              addFloater({ prefix: label, signed: `-${e.pts}`, suffix: hokmHand ? tRef.current("دست", "hands") : tRef.current("امتیاز", "pts"), cls: "red big" });
            }
          }
          break;
        }
        case "matchEnd": {
          const st = netRef.current;
          if (!remote && st?.role === "host" && st.phase === "live" && st.room) {
            // online friend table (free play): same rewards as offline, then tell the guest
            const reward = payOfflineReward(e.team === 0);
            setLastCoinsReward(reward);
            updateClub((c) => ({ ...c, coins: Math.round((c.coins + reward) * 100) / 100, xp: c.xp + (e.team === 0 ? 130 : 40) }));
            setScores(loadScores());
            setHistory(loadHistory());
            logMatchEvent({ game: st.room.game, won: e.team === 0, online: true });
            if (e.team === 0) later(() => bumpTreasureGame(), 60);
            onlineRef.current?.hostEnded(e.team);
          } else if (!remote) {
            setScores(loadScores());
            setHistory(loadHistory());
            const reward = payOfflineReward(e.team === 0);
            setLastCoinsReward(reward);
            updateClub((c) => ({ ...c, coins: Math.round((c.coins + reward) * 100) / 100, xp: c.xp + (e.team === 0 ? 130 : 40) }));
            logMatchEvent({ game: modeRef.current, won: e.team === 0, tournament: !!tourCtxRef.current });
            later(() => bumpTreasureGame(), 60);
          }
          if (!remote) resolveTourRound(e.team === 0);
          if (e.team === 0) {
            sfx.matchWin();
            buzz([60, 80, 60, 80, 140]);
            (confettiOn() ? particles.current : null)?.confetti(1.8);
            shake(12);
          } else {
            sfx.matchLose();
            buzz(120);
            shake(9);
          }
          break;
        }
      }
    };

    const handleBgFx = (e: BgFx, remote = false) => {
      const st = netRef.current;
      if (!remote && st?.role === "host" && st.phase === "live" && st.room) {
        onlineRef.current?.relayFx("bg", e);
      }
      switch (e.type) {
        case "opening": {
          /* v65: پرتاب آغاز سیستم — تاس‌ها روی صفحه نمایش داده می‌شوند */
          sfx.dice();
          buzz(18);
          setBgRollFx({ dice: e.dice, by: 0, n: Date.now() });
          break;
        }
        case "gameEnd": {
          if (e.winner === 0) { sfx.handWin(); buzz([40, 60, 40]); (confettiOn() ? particles.current : null)?.confetti(0.8); shake(8); }
          else { sfx.handLose(); buzz(60); shake(6); }
          break;
        }
        case "roll": {
          sfx.dice();
          buzz(18);
          setBgRollFx({ dice: e.dice, by: e.by, n: Date.now() });
          if (e.isDouble) {
            addFloater({ prefix: tRef.current(`جفت ${e.dice[0]}!`, `Doubles ${e.dice[0]}!`), suffix: tRef.current("4 حرکت", "4 moves"), cls: "gold" });
            if (e.by === 0 && Math.random() < 0.7) later(() => triggerBotChat("bgDouble", 1), 600);
          }
          break;
        }
        case "move": {
          const p = point("center");
          if (e.hit) {
            sfx.hit();
            shake(7);
            buzz(45);
            particles.current?.burst(p.x, p.y, {
              count: 22,
              colors: e.by === 0 ? ["#f3d27c", "#e2604f", "#fff3d6"] : ["#e2604f", "#8f2b3a", "#f3d27c"],
              speed: 360,
              size: 5,
              life: 0.9,
            });
            addFloater({
              prefix: e.by === 0 ? tRef.current("زدید! مهرهٔ حریف رفت بار", "Hit! Opponent checker sent to the bar") : tRef.current("مهرهٔ شما زده شد!", "Your checker was hit!"),
              cls: e.by === 0 ? "gold" : "red",
            });
            if (e.by === 0 && Math.random() < 0.65) later(() => triggerBotChat("bgHit", 1), 500);
          } else if (e.bearOff) {
            sfx.coin();
            particles.current?.burst(p.x, p.y, { count: 14, speed: 240, size: 4, life: 0.7 });
          } else {
            sfx.checker();
          }
          break;
        }
        case "noMoves": {
          sfx.illegal();
          break;
        }
        case "matchEnd": {
          const st = netRef.current;
          if (!remote && st?.role === "host" && st.phase === "live" && st.room) {
            // online friend table (free play): same rewards as offline, then tell the guest
            const reward = payOfflineReward(e.winner === 0);
            setLastCoinsReward(reward);
            updateClub((c) => ({
              ...c,
              coins: Math.round((c.coins + reward) * 100) / 100,
              xp: c.xp + (e.winner === 0 ? (e.isMars ? 220 : 140) : 45),
            }));
            setScores(loadScores());
            setHistory(loadHistory());
            logMatchEvent({ game: st.room.game, won: e.winner === 0, online: true });
            if (e.winner === 0) later(() => bumpTreasureGame(), 60);
            onlineRef.current?.hostEnded(e.winner === 0 ? 0 : 1);
          } else if (!remote) {
            setScores(loadScores());
            setHistory(loadHistory());
            const reward = payOfflineReward(e.winner === 0);
            setLastCoinsReward(reward);
            updateClub((c) => ({
              ...c,
              coins: Math.round((c.coins + reward) * 100) / 100,
              xp: c.xp + (e.winner === 0 ? (e.isMars ? 220 : 140) : 45),
            }));
            logMatchEvent({ game: modeRef.current, won: e.winner === 0, tournament: !!tourCtxRef.current });
            later(() => bumpTreasureGame(), 60);
          }
          if (!remote) resolveTourRound(e.winner === 0);
          if (e.winner === 0) {
            sfx.matchWin();
            buzz([60, 80, 60, 80, 140]);
            (confettiOn() ? particles.current : null)?.confetti(e.isMars ? 2.1 : 1.6);
            shake(12);
            if (e.isMars) later(() => triggerBotChat("bgMars", 1), 350);
          } else {
            sfx.matchLose();
            buzz(120);
            shake(9);
          }
          break;
        }
      }
    };

    const unHokm = hokm.onFx((e) => handleHokmFx(e));
    const unBg = bg.onFx((e) => handleBgFx(e));
    fxRef.current = { hk: handleHokmFx, bg: handleBgFx };
    return () => {
      unHokm();
      unBg();
      fxRef.current = null;
      timers.forEach((id) => window.clearTimeout(id));
      timers.clear();
      window.clearTimeout(illegalTimer.current);
      Object.values(bubbleTimers.current).forEach((id) => window.clearTimeout(id));
    };
  }, [hokm, bg, triggerBotChat, updateClub]);

  /* ————— table parallax + screen shake ————— */
  useEffect(() => {
    const reducedMotion = (() => {
      try {
        return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      } catch {
        return false;
      }
    })();

    let raf = 0;
    const onMove = (ev: PointerEvent) => {
      if (ev.pointerType !== "mouse" || reducedMotion) return;
      tilt.current.tx = ev.clientX / window.innerWidth - 0.5;
      tilt.current.ty = ev.clientY / window.innerHeight - 0.5;
    };
    window.addEventListener("pointermove", onMove, { passive: true });

    const tick = (now: number) => {
      raf = 0;
      if (document.hidden) return;
      if (!reducedMotion && tableRef.current) {
        const t = tilt.current;
        const g = gyro.current;
        const targetRx = 46 + (g.on ? g.rx : t.ty * 4) + Math.sin(now / 2300) * 0.7;
        const targetRy = (g.on ? g.ry : t.tx * 6) + Math.sin(now / 3100) * 0.7;
        t.rx += (targetRx - t.rx) * 0.08;
        t.ry += (targetRy - t.ry) * 0.08;
        tableRef.current.style.transform = `translate(-50%, -50%) rotateX(${t.rx.toFixed(2)}deg) rotateY(${t.ry.toFixed(2)}deg)`;
      }
      const s = shakeState.current;
      const el = shakeWrap.current;
      if (s.power > 0 && el) {
        const k = Math.max(0, 1 - (now - s.t0) / 500);
        if (k <= 0.01) {
          s.power = 0;
          el.style.transform = "";
          el.style.willChange = "";
        } else {
          const p = (reducedMotion ? s.power * 0.3 : s.power) * k;
          el.style.transform = `translate(${((Math.random() * 2 - 1) * p).toFixed(1)}px, ${((Math.random() * 2 - 1) * p).toFixed(1)}px) rotate(${((Math.random() * 2 - 1) * p * 0.04).toFixed(2)}deg)`;
        }
      }
      raf = requestAnimationFrame(tick);
    };

    const onVis = () => {
      if (!document.hidden && !raf) raf = requestAnimationFrame(tick);
    };
    document.addEventListener("visibilitychange", onVis);
    if (!document.hidden) raf = requestAnimationFrame(tick);

    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  // optional: tilt the 3D table by turning the phone (iOS asks for motion permission on the toggle)
  useEffect(() => {
    if (!gyroOn) return;
    let active = true;
    let beta0: number | null = null;
    let gamma0 = 0;
    const onOrient = (e: DeviceOrientationEvent) => {
      if (e.beta === null || e.gamma === null) return;
      if (beta0 === null) { beta0 = e.beta; gamma0 = e.gamma; }
      const g = gyro.current;
      g.on = true;
      g.rx = -Math.max(-7, Math.min(7, (e.beta - beta0) / 7));
      g.ry = Math.max(-9, Math.min(9, (e.gamma - gamma0) / 6));
    };
    const attach = () => { if (active) window.addEventListener("deviceorientation", onOrient, true); };
    const DOE = window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> };
    if (typeof DOE?.requestPermission === "function") DOE.requestPermission().then((r) => { if (r === "granted") attach(); }).catch(() => undefined);
    else attach();
    return () => { active = false; gyro.current.on = false; window.removeEventListener("deviceorientation", onOrient, true); };
  }, [gyroOn]);

  /* auto-pause on hidden tab — v94: در نشست آنلاین هرگز توقف نمی‌شود؛ توقف میزبان کل میز را خفه می‌کرد
     (گزارش کاربر: «بازی خیلی دیر رفرش میشه») */
  useEffect(() => {
    const onHide = () => {
      if (!document.hidden) return;
      const nst = netRef.current;
      if (nst && (nst.phase === "live" || nst.phase === "hosting" || nst.phase === "starting" || nst.phase === "joining")) return;
      if (modeRef.current === "backgammon") {
        const bs = bgsnapRef.current;
        if (!bs.paused && bs.phase !== "menu" && bs.phase !== "matchOver") {
          bg.pauseToggle();
          sfx.pause();
        }
      } else {
        const s = snapRef.current;
        if (!s.paused && ["dealing", "trump", "bid", "discard", "turn", "collect"].includes(s.phase)) {
          hokm.pauseToggle();
          sfx.pause();
        }
      }
    };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [hokm, bg]);

  useEffect(() => {
    if (!myTurn) setSelected(null);
  }, [myTurn]);
  useEffect(() => {
    setSelected((i) => (i === null ? null : snap.playerHand.length === 0 ? null : Math.min(i, snap.playerHand.length - 1)));
  }, [snap.playerHand.length]);
  useEffect(() => {
    const phase = isBg ? bgsnap.phase : snap.phase;
    if (phase === "handOver" || phase === "matchOver" || phase === "menu") setFloaters([]);
  }, [isBg, bgsnap.phase, snap.phase]);

  /* ————— launch & match helpers ————— */
  const launchMatch = useCallback(
    (targetMode: GameMode) => {
      /* حالت تعمیر بخش‌ها — از پنل مدیریت */
      const st = adminRef.current.settings;
      if (st.maintenance || st.gameMaintenance?.[targetMode]) {
        sfx.illegal();
        return;
      }
      /* v35: گیت سلامت — با انرژی صفر نمی‌شود میز جدیدی باز کرد */
      if (!healthGate()) return;
      showBootSplash(targetMode);
      setModeState(targetMode);
      try {
        localStorage.setItem(MODE_KEY, targetMode);
      } catch {
        /* noop */
      }
      setChatOpen(false);
      setUnreadChat(0);
      setBubbles({});
      setLastCoinsReward(0);
      setLastHealthCost(0);
      setLeaveIntent(null);
      setDiscardSel([]);
      matchStartRef.current = Date.now();

      sfx.unlock();
      sfx.start();
      const clean = nameRef.current.trim().slice(0, 14) || tRef.current("بازیکن", "Player");
      setSelected(null);

      const sysIntro = tRef.current(
        `میز ${MODE_MAP[targetMode].title} در BombClub آماده است.`,
        `The ${MODE_EN[targetMode].title} table at BombClub is ready.`,
      );
      setChatMessages([{ id: ++msgId.current, seat: "system", sender: "BombClub", text: sysIntro, ts: Date.now() }]);

      hokm.toMenu();
      bg.toMenu();

      if (targetMode === "backgammon") {
        bg.startMatch(clean, null);
        window.setTimeout(() => triggerBotChat("greet", 1), 1100);
      } else {
        /* v95: دونفرهٔ واقعی — موتور فقط صندلی ۰ و ۲ را زنده می‌کند؛ بدون هیچ رباتی */
        hokm.startMatch(clean, targetMode as TrickMode, null, targetMode === "hokm" ? hokmLenRef.current : undefined, playersCountRef.current);
        window.setTimeout(() => triggerBotChat("greet", 2), 1100);
      }
    },
    [bg, hokm, triggerBotChat]
  );

  const startOffline = (override?: GameMode) => launchMatch(override ?? modeRef.current);
  launchMatchRef.current = launchMatch;

  /* ————— boot: route the requested game (from the template screens) ————— */
  const bootedRef = useRef(false);
  /* v31: باشگاه آنلاین ورود آزاد دارد — گیت TicketRoom حذف شد */
  const openHub = () => setOnlineOpen(true);
  useEffect(() => {
    if (bootedRef.current) return;
    bootedRef.current = true;
    const g = app.gameId;
    if (g === "football") {
      /* v35: گیت سلامت فوتبال انگشتی — v82: کلید گیت از استودیو */
      if (tuneBool("gateHealthFs", true) && !healthGate()) return;
      /* v56: لودینگ لوگوموشن فوتبال انگشتی هم دارد */
      showBootSplash("football");
      sfx.start();
      setFsOpen(true);
      /* بازی سریع: ورود مستقیم به جستجوی حریف آنلاین */
      if (app.quickIntent && app.quickIntent.game === "football") {
        app.clearQuickIntent();
        setFsAutoOnline(true);
      }
    } else if (g === "paintball") {
      /* ————— v79: پینت‌بال بمب کلاب — گیت سلامت + پل مستقیم — v82: کلید گیت ————— */
      if (tuneBool("gateHealthPb", true) && !healthGate()) return;
      showBootSplash("paintball");
      sfx.start();
      setPbOpen(true);
      if (app.quickIntent && app.quickIntent.game === "paintball") {
        app.clearQuickIntent();
        setPbAutoOnline(true);
      }
    } else if (g === "royale") {
      /* ————— v99: بمب رویال — نبرد ۱به۱ آنلاین؛ گیت سلامت + پل مستقیم ————— */
      if (tuneBool("gateHealthPb", true) && !healthGate()) return;
      showBootSplash("paintball");
      sfx.start();
      setRoyaleOpen(true);
      if (app.quickIntent && app.quickIntent.game === "royale") {
        app.clearQuickIntent();
        setRoyaleAutoOnline(true);
      }
    } else if (g === "online-hub") {
      /* درخواست تب از باشگاه آنلاین (بازی سریع / دوستان) */
      const req = app.hubTabRequest;
      if (req) { setHubTab(req); app.clearHubTabRequest(); }
      else setHubTab("quick");
      openHub();
      /* بازی سریع: استارت خودکار صف حریف‌یابی برای بازی انتخاب‌شده */
      const qi = app.quickIntent;
      if (qi && qi.game !== "football") {
        app.clearQuickIntent();
        window.setTimeout(() => startQuick(qi.game as GameMode, qi.size), 120);
      }
    } else if (g) {
      /* v56: گیت باتری خالی روی خود باز کردن بازی — v82: کلید گیت از استودیو */
      if (tuneBool("gateHealthCards", true) && !healthGate()) {
        if (app.clearGameId) app.clearGameId();
        return;
      }
      /* v56: هر ورود تازه به یک بازی (حتی همان بازی آخر) لوگوموشن لودینگ دارد */
      showBootSplash(g as GameMode);
      if (g !== modeRef.current) {
        setModeState(g as GameMode);
        try { localStorage.setItem(MODE_KEY, g); } catch { /* noop */ }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ————— tournament round requested from a shell sheet ————— */
  /* v56 فیکس بیلد: tourIntentRef در نسخهٔ ۵۵ اعلام نشده بود و تایپ‌چک را می‌شکست */
  const tourIntentRef = useRef(0);
  /* ————— v56: لوگوموشن لودینگ بازی — فقط انگلیسی، با مُهر BombClub —————
     هر ورود به یک بازی جدید (منو، بازی سریع، میز آنلاین) یک اسپلش کوتاه ۱٫۷ ثانیه‌ای
     نشان می‌دهد؛ pointer-events-none است و هیچ کلیکی را نمی‌گیرد. ————— */
  const bootSeq = useRef(0);
  const [bootSplash, setBootSplash] = useState<{ mode: GameMode | "football" | "paintball"; key: number } | null>(null);
  const showBootSplash = useCallback((m: GameMode | "football" | "paintball") => {
    /* v82: لوگوموشن ورود با کلید استودیو قابل خاموش‌شدن است */
    if (!tuneBool("perfBootSplash", true)) return;
    setBootSplash({ mode: m, key: ++bootSeq.current });
  }, []);
  useEffect(() => {
    if (!bootSplash) return;
    /* v102: طول لوگوموشن ورود از استودیو — lbSplashSec (×۰٫۱ ثانیه، پیش‌فرض ۱۷ = ۱٫۷ ثانیه) */
    const ms = Math.max(800, Math.min(3000, Math.round(tuneNum("lbSplashSec", 17) * 100)));
    const id = window.setTimeout(() => setBootSplash(null), ms);
    return () => window.clearTimeout(id);
  }, [bootSplash]);
  useEffect(() => {
    if (app.tourRoundIntent > tourIntentRef.current) {
      tourIntentRef.current = app.tourRoundIntent;
      startTourRound();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [app.tourRoundIntent]);

  /** true while a match is running (leaving then counts as a loss) */
  const matchActive = () => {
    if (!inGameRef.current) return false;
    const phase = modeRef.current === "backgammon" ? bgsnapRef.current.phase : snapRef.current.phase;
    return phase !== "matchOver";
  };

  const doRestart = () => {
    sfx.shuffle();
    setSelected(null);
    setDiscardSel([]);
    setLastCoinsReward(0);
    setLeaveIntent(null);
    matchStartRef.current = Date.now();
    if (modeRef.current === "backgammon") bg.restart();
    else hokm.restart();
  };

  const doToMenu = () => {
    sfx.click();
    tourCtxRef.current = null;
    fsTourRef.current = false;
    const st = netRef.current;
    if (st && st.phase !== "setup" && st.phase !== "dropped") onlineRef.current?.leave();
    if (queueRef.current) { queueRef.current.leave(); queueRef.current = null; setQueue(null); }
    hokm.toMenu();
    bg.toMenu();
    setRHokm(null);
    setRBg(null);
    setDropKind(null);
    setDiscardSel([]);
    setChatOpen(false);
    setBubbles({});
    setLeaveIntent(null);
    setScores(loadScores());
    setHistory(loadHistory());
    app.navigate("games");
  };

  const restart = () => {
    if (matchActive()) { setLeaveIntent("restart"); return; }
    doRestart();
  };

  const toMenu = () => {
    if (matchActive()) { setLeaveIntent("menu"); return; }
    doToMenu();
  };

  /** Player confirmed leaving: log a forfeit loss, then leave/restart. */
  const confirmLeave = () => {
    /* ترک میزِ تورنومنت = حذف از دور + v65: سیستم خودکار ۸ اعتبار کم می‌کند */
    if (tourCtxRef.current) {
      resolveTourRound(false);
      creditTournamentQuit(nameRef.current.trim() || tRef.current('بازیکن', 'Player'));
      app.showToast(t('خروج از ترنومنت: ۸ اعتبار از شما کم شد', 'Tournament quit: 8 credit deducted'), 'error');
    }
    const kind = leaveIntent ?? "menu";
    const m = modeRef.current;
    const secs = Math.max(1, Math.round((Date.now() - matchStartRef.current) / 1000));
    if (m === "backgammon") {
      const bs = bgsnapRef.current;
      recordForfeit("backgammon", bs.score, Math.max(1, bs.gamesWon[0] + bs.gamesWon[1]), secs);
      logMatchEvent({ game: "backgammon", won: false, forfeit: true });
    } else {
      const sn = snapRef.current;
      recordForfeit(sn.mode, sn.score, Math.max(1, sn.handNum), secs);
      logMatchEvent({ game: sn.mode, won: false, forfeit: true });
    }
    /* ————— v65: خروج از میان بازی آنلاین — طبق قوانین، بازیکنان ریپورتش می‌کنند و ۵ اعتبار کم می‌شود ————— */
    if (netRef.current?.phase === "live" && netRef.current.started) {
      creditLeaveReport(nameRef.current.trim() || tRef.current('بازیکن', 'Player'));
      fileSystemReport(nameRef.current.trim() || tRef.current('بازیکن', 'Player'), tRef.current('خروج خودخواسته از میان بازی آنلاین', 'Voluntarily left a live online game'));
      app.showToast(t('خروج از بازی آنلاین: ۵ اعتبار کم شد (طبق قوانین کلاب)', 'Online leave: 5 credit deducted (club rules)'), 'error');
    }
    setHistory(loadHistory());
    sfx.trickLose();
    if (netRef.current?.phase === "live") { doToMenu(); return; } // online tables cannot be restarted
    if (kind === "restart") doRestart();
    else doToMenu();
  };

  const togglePause = () => {
    if (netRef.current?.phase === "live") { setLeaveIntent("menu"); return; } // online: the button means "leave table"
    if (modeRef.current === "backgammon") {
      const before = bg.getSnapshot().paused;
      const after = bg.pauseToggle();
      if (before !== after) (after ? sfx.pause : sfx.resume)();
    } else {
      const before = hokm.getSnapshot().paused;
      const after = hokm.pauseToggle();
      if (before !== after) (after ? sfx.pause : sfx.resume)();
    }
  };

  const toggleMute = () => {
    setMuted(sfx.toggleMuted());
    sfx.click();
  };

  const toggleChat = () => {
    sfx.click();
    setChatOpen((o) => {
      if (!o) setUnreadChat(0);
      return !o;
    });
  };

  const flashIllegal = (id: string) => {
    sfx.illegal();
    buzz(55);
    setIllegalId(id);
    window.clearTimeout(illegalTimer.current);
    illegalTimer.current = window.setTimeout(() => setIllegalId(null), 450);
  };

  const tryPlayIdx = (idx: number) => {
    const c = snapRef.current.playerHand[idx];
    if (!c) return;
    if (guestRef.current) {
      const legal = snapRef.current.legalIds;
      if (legal && !legal.has(c.id)) { flashIllegal(c.id); return; }
      onlineRef.current?.sendAction("hk", "play", c.id);
      return;
    }
    const result = hokm.playCard(c.id);
    if (result === "illegal") flashIllegal(c.id);
  };
  const actTrump = (c: Suit) => { if (guestRef.current) onlineRef.current?.sendAction("hk", "trump", c); else hokm.pickTrump(c); };
  const actBid = (b: number) => { if (guestRef.current) onlineRef.current?.sendAction("hk", "bid", b); else hokm.pickBid(b); };
  const actHokmCont = () => { if (guestRef.current) onlineRef.current?.sendAction("hk", "cont"); else hokm.continueHand(); };
  const actBgRoll = () => { if (!guestRef.current) bg.triggerPlayerRoll(); };
  const actBgMove = (from: BgLoc, to: BgLoc) => {
    if (guestRef.current) onlineRef.current?.sendAction("bg", "move", { from: mirrorBgLoc(from), to: mirrorBgLoc(to) });
    else bg.makePlayerMove(from, to);
  };
  const actBgUndo = () => { if (!guestRef.current) bg.undoTurn(); };
  const actBgCont = () => { if (guestRef.current) onlineRef.current?.sendAction("bg", "cont"); else bg.continueMatch(); };

  const moveSelection = (dir: 1 | -1) => {
    const s = snapRef.current;
    const n = s.playerHand.length;
    if (!n) return;
    let i = selectedRef.current ?? (dir > 0 ? -1 : n);
    while (true) {
      i += dir;
      if (i < 0 || i >= n) return;
      if (!s.legalIds || s.legalIds.has(s.playerHand[i].id)) {
        setSelected(i);
        sfx.hoverTick();
        return;
      }
    }
  };

  const act = useRef<Actions>(null as unknown as Actions);
  act.current = {
    startOffline,
    restart,
    toMenu,
    togglePause,
    toggleMute,
    toggleChat,
    tryPlayIdx,
    moveSelection,
  };

  /* ————— keyboard ————— */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const a = act.current;
      const k = e.key;
      const code = e.code;
      const tgt = e.target as HTMLElement | null;
      // typed text goes to the field; Escape still closes the open modal
      if (tgt && (tgt.tagName === "INPUT" || tgt.tagName === "TEXTAREA") && k !== "Escape") return;
      if (tgt && tgt.closest && tgt.closest("button") && (k === "Enter" || k === " ")) return;

      // Finger Soccer bridge owns the keyboard while open; Escape returns to the club
      if (fsOpenRef.current) {
        if (k === "Escape") { e.preventDefault(); setFsOpen(false); }
        return;
      }

      if (code === "KeyM") { a.toggleMute(); return; }

      const isB = modeRef.current === "backgammon";
      const s = snapRef.current;
      const bs = bgsnapRef.current;
      const phase = isB ? bs.phase : s.phase;
      const paused = isB ? bs.paused : s.paused;

      if (phase === "menu") {
        if (k === "Escape") {
          e.preventDefault();
          app.navigate("games");
          return;
        }
        if (k === "Enter" || k === " ") {
          e.preventDefault();
          a.startOffline();
        }
        return;
      }

      if (code === "KeyC" && !paused) { e.preventDefault(); a.toggleChat(); return; }
      if (chatOpenRef.current && k === "Escape") { setChatOpen(false); return; }

      if (paused) {
        if (k === "Escape" || code === "KeyP" || k === "Enter") { e.preventDefault(); a.togglePause(); }
        else if (code === "KeyR") a.restart();
        return;
      }

      if (phase === "matchOver") {
        if (code === "KeyR" || k === "Enter") { e.preventDefault(); a.restart(); }
        else if (k === "Escape") a.toMenu();
        return;
      }

      if (!isB && s.phase === "handOver") {
        if (k === "Enter" || k === " ") { e.preventDefault(); sfx.click(); actHokmCont(); }
        return;
      }

      if (k === "Escape" || code === "KeyP") { e.preventDefault(); a.togglePause(); return; }

      if (isB) {
        if (bs.phase === "gameOver") {
          if (k === "Enter" || k === " ") { e.preventDefault(); sfx.click(); actBgCont(); }
          return;
        }
        if ((k === " " || k === "Enter") && bs.phase === "rolling" && bs.turn === 0) {
          e.preventDefault();
          actBgRoll();
        } else if (code === "KeyZ" && bs.canUndo) {
          actBgUndo();
        }
        return;
      }

      if (s.phase === "trump" && s.hakem === 0) {
        const mDig = /^(?:Digit|Numpad)([1-4])$/.exec(code);
        if (mDig) {
          const suit = SUITS[Number(mDig[1]) - 1];
          if (suit) { sfx.click(); actTrump(suit); }
        }
        return;
      }

      if (s.phase === "bid" && s.turn === 0) {
        if (k === "Enter") {
          e.preventDefault();
          sfx.click();
          if (s.mode === "shelem") {
            const est = estimateShelemBid(s.playerHand);
            const min = (s.pledge ?? 0) + 5;
            actBid(Math.min(165, Math.max(100, Math.ceil(Math.max(est, min) / 5) * 5)));
          } else {
            actBid(estimateSpadesBid(s.playerHand));
          }
          return;
        }
        if (s.mode !== "shelem") {
          const mDig = /^(?:Digit|Numpad)([0-9])$/.exec(code);
          if (mDig) { sfx.click(); actBid(Number(mDig[1])); }
        }
        return;
      }

      if (s.phase === "turn" && s.turn === 0) {
        if (k === "ArrowRight") { e.preventDefault(); a.moveSelection(1); }
        else if (k === "ArrowLeft") { e.preventDefault(); a.moveSelection(-1); }
        else if (k === "Enter" || k === " " || k === "ArrowUp") {
          e.preventDefault();
          const sel = selectedRef.current;
          if (sel === null) a.moveSelection(1);
          else a.tryPlayIdx(sel);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [hokm, bg, leaveIntent]);

  /* ————— hand pointer handling ————— */
  const indexAt = (x: number, y: number): number => {
    const el = document.elementFromPoint(x, y) as HTMLElement | null;
    const slot = el?.closest("[data-i]") as HTMLElement | null;
    return slot ? Number(slot.dataset.i) : -1;
  };
  const onHandDown = (e: RPointerEvent<HTMLDivElement>) => {
    sfx.unlock();
    const idx = indexAt(e.clientX, e.clientY);
    if (idx < 0) return;
    const s0 = snapRef.current;
    // Shelem talah discard: tap toggles the 4-card selection instead of playing
    if (s0.phase === "discard" && s0.hakem === 0 && !s0.paused) {
      const c = s0.playerHand[idx];
      if (!c) return;
      sfx.hoverTick();
      setDiscardSel((list) =>
        list.includes(c.id) ? list.filter((x) => x !== c.id) : list.length < 4 ? [...list, c.id] : list
      );
      return;
    }
    if (e.pointerType === "mouse") {
      if (e.button !== 0) return;
      setSelected(idx);
      tryPlayIdx(idx);
      return;
    }
    const g = gesture.current;
    g.active = true;
    g.x0 = e.clientX;
    g.y0 = e.clientY;
    g.idx = idx;
    g.wasSel = selectedRef.current === idx;
    g.moved = false;
    g.locked = false;
    if (!g.wasSel) sfx.hoverTick();
    setSelected(idx);
  };
  const onHandMove = (e: RPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse") {
      const idx = indexAt(e.clientX, e.clientY);
      if (idx >= 0 && idx !== selectedRef.current) setSelected(idx);
      return;
    }
    const g = gesture.current;
    if (!g.active) return;
    if (Math.hypot(e.clientX - g.x0, e.clientY - g.y0) > 8) g.moved = true;
    if (!g.locked && g.y0 - e.clientY > 42) g.locked = true;
    if (!g.locked) {
      const idx = indexAt(e.clientX, e.clientY);
      if (idx >= 0 && idx !== g.idx) {
        g.idx = idx;
        setSelected(idx);
        sfx.hoverTick();
      }
    }
  };
  const onHandUp = (e: RPointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    if (!g.active) return;
    g.active = false;
    if (e.type === "pointercancel") return;
    if (snapRef.current.phase === "discard") return; // discard handled by taps in onHandDown
    if (g.locked || (!g.moved && g.wasSel)) tryPlayIdx(g.idx);
  };

  /* ————— online session callbacks ————— */
  const pushSystem = (text: string) =>
    setChatMessages((l) => [...l.slice(-39), { id: ++msgId.current, seat: "system", sender: "BombClub", text, ts: Date.now() }]);
  const netTearDown = () => {
    hokm.toMenu();
    bg.toMenu();
    setRHokm(null);
    setRBg(null);
    setChatOpen(false);
    setBubbles({});
    setLeaveIntent(null);
    setSelected(null);
    setScores(loadScores());
    setHistory(loadHistory());
  };
  netDeps.current = {
    hostName: name.trim() || "بازیکن",
    /* v56: آواتار خودِ بازیکن برای نمایش روی میز طرف مقابل */
    selfAvatar: app.customAvatar
      ? { img: app.customAvatar.length <= 60_000 ? app.customAvatar : undefined }
      : { i: app.avatarIdx, h: AVATARS[Math.min(app.avatarIdx, AVATARS.length - 1)]?.hue ?? 0 },
    onState: (st) => setNet(st),
    onLive: (room, role) => {
      setOnlineOpen(false);
      setQueue(null);
      setChatOpen(false);
      setUnreadChat(0);
      setBubbles({});
      setLastCoinsReward(0);
      setDropKind(null);
      setSelected(null);
      setDiscardSel([]);
      matchStartRef.current = Date.now();
      showBootSplash(room.game);
      setModeState(room.game);
      try { localStorage.setItem(MODE_KEY, room.game); } catch { /* noop */ }
      sfx.unlock();
      sfx.start();
      if (role !== "host") {
        hokm.toMenu();
        bg.toMenu();
        setRHokm(null);
        setRBg(null);
      }
      const others = role === "host" ? tRef.current("بازیکن‌ها", "players") : room.hostName;
      pushSystem(tRef.current(
        `میز آنلاین ${room.code} — ${others} وصل ${role === "host" ? "شدند" : "شدید"} · ${room.humans} نفره · بازی رایگان`,
        `Online table ${room.code} — ${others} joined · ${room.humans} players · free play`,
      ));
    },
    onGuestState: (g, st) => { if (g === "hk") setRHokm(st as Snapshot); else setRBg(st as BgSnapshot); },
    onGuestFx: (g, e) => { (fxRef.current?.[g] as ((ev: unknown, remote?: boolean) => void) | undefined)?.(e, true); },
    onEnd: (guestWon) => {
      const st = netRef.current;
      const room = st?.room;
      if (!room || st?.role !== "guest") return;
      const prize = payOfflineReward(guestWon);
      setLastCoinsReward(prize);
      if (prize > 0) updateClub((c) => ({ ...c, coins: Math.round((c.coins + prize) * 100) / 100, xp: c.xp + 130 }));
      const secs = Math.max(1, Math.round((Date.now() - matchStartRef.current) / 1000));
      const hs = snapRef.current;
      const bs = bgsnapRef.current;
      const [us, them, handsN] = room.game === "backgammon"
        ? [bs.gamesWon[0], bs.gamesWon[1], Math.max(1, bs.gamesWon[0] + bs.gamesWon[1])]
        : [hs.points[0], hs.points[1], Math.max(1, hs.handNum)];
      logHistory({ mode: room.game, won: guestWon, score: guestWon ? 1500 : 0, us, them, hands: handsN, secs, ts: Date.now() });
      setHistory(loadHistory());
      logMatchEvent({ game: room.game, won: guestWon, online: true, us, them });
      if (guestWon) bumpTreasureGame();
    },
    onDropped: () => {
      setDropKind("dropped");
      netTearDown();
      setOnlineOpen(true);
      sfx.trickLose();
    },
    onOpponentLeft: () => {
      const st = netRef.current;
      if (st?.room && st.started) {
        const prize = payOfflineReward(true);
        setLastCoinsReward(prize);
        updateClub((c) => ({ ...c, coins: Math.round((c.coins + prize) * 100) / 100, xp: c.xp + 130 }));
        logHistory({ mode: st.room.game, won: true, score: 1500, us: 1, them: 0, hands: 1, secs: 1, ts: Date.now() });
        setHistory(loadHistory());
        logMatchEvent({ game: st.room.game, won: true, online: true, us: 1, them: 0 });
        bumpTreasureGame();
        /* ————— v65: حریف وسط بازی آنلاین خارج شد — ریپورت خودکار سیستم + ۵ اعتبار کم ————— */
        const leaver = netHumansRef.current.map((h) => h.name).find((n) => (n || '').trim().toLowerCase() !== (nameRef.current || '').trim().toLowerCase());
        if (leaver) {
          fileSystemReport(leaver, tRef.current('خروج از میان بازی آنلاین — ریپورت خودکار سیستم', 'Left a live online game — automatic system report'));
          const acc = creditLeaveReport(leaver);
          app.showToast(tRef.current(
            `حریف خارج شد — ریپورت خودکار ثبت شد و ۵ اعتبار از او کم شد (اعتبار او: ${acc.score})`,
            `Opponent left — auto report filed, −5 credit (now ${acc.score})`,
          ), 'info');
        }
      }
      setDropKind("left");
      netTearDown();
      setOnlineOpen(true);
      sfx.handWin();
    },
    onGuestDropped: (name, seat) => {
      pushSystem(tRef.current(
        `${name} (صندلی ${seat + 1}) از میز قطع شد — ربات جای او را بازی می‌کند.`,
        `${name} (seat ${seat + 1}) disconnected — a bot plays in their place.`,
      ));
      sfx.trickLose();
    },
    onSystem: (text) => pushSystem(text),
    onPeerChat: (text, fromName) => {
      const h = netHumansRef.current.find((x) => x.name === fromName);
      const seat: Seat = h ? h.seat : 1;
      setChatMessages((l) => [...l.slice(-39), { id: ++msgId.current, seat, sender: fromName, text, ts: Date.now() }]);
      showBubble(seat, text);
      if (!chatOpenRef.current) setUnreadChat((u) => Math.min(9, u + 1));
      sfx.turn();
    },
  };
  const netHumansRef = useRef<NetPlayer[]>([]);
  netHumansRef.current = netHumans;

  useEffect(() => {
    const c = new OnlineController(hokm, bg, proxyDeps(() => netDeps.current));
    onlineRef.current = c;
    return () => { c.disposeAll(); onlineRef.current = null; };
  }, [hokm, bg]);

  // presence: lets friends see me online and invite me
  useEffect(() => {
    const pr = new Presence(
      uid,
      () => nameRef.current.trim() || tRef.current("بازیکن", "Player"),
      () => {
        const st = netRef.current;
        return inGameRef.current || !!st && (st.phase === "hosting" || st.phase === "live" || st.phase === "joining") || !!queueRef.current || !!inviteRef.current;
      },
      (fromId, fromName, room, reply) => setInvite({ fromId, fromName, room, reply })
    );
    presenceRef.current = pr;
    pr.start();
    const t = window.setTimeout(() => setPresenceOn(pr.online), 2500);
    return () => { window.clearTimeout(t); pr.stop(); presenceRef.current = null; };
  }, [uid]);
  const inviteRef = useRef(invite);
  inviteRef.current = invite;

  // invite links: #room=CODE joins a table, #add=UID opens the friends tab
  // (works on a fresh load and when the fragment changes in an already-open tab)
  useEffect(() => {
    const onHash = () => {
      const f = parseFragment();
      if (f.room) { setAutoJoinCode(f.room); setHubTab("join"); openHub(); }
      if (f.add) { setPendingAddId(f.add); setHubTab("friends"); openHub(); }
      if (f.room || f.add) clearFragment();
    };
    onHash();
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // friends' online status (refresh while the tab is open)
  useEffect(() => {
    if (!onlineOpen || hubTab !== "friends" || !friends.length) return;
    let alive = true;
    const run = async () => {
      setFriendStatus((m) => { const n = { ...m }; for (const f of friends) n[f.id] = "checking"; return n; });
      for (const f of friends) {
        if (!alive) return;
        const r = await presenceRef.current?.probe(f.id);
        if (!alive) return;
        setFriendStatus((m) => ({ ...m, [f.id]: r ? "online" : "offline" }));
        if (r) setFriends((list) => (list.some((x) => x.id === f.id && x.name !== r) ? list.map((x) => (x.id === f.id ? { ...x, name: r } : x)) : list));
      }
    };
    run();
    const t = window.setInterval(run, 20000);
    return () => { alive = false; window.clearInterval(t); };
  }, [onlineOpen, hubTab, friends.length]);

  const joinOnline = (code: string, attempt = 0) => {
    /* v35: گیت سلامت — ورود به میز حریف هم با انرژی صفر بسته است */
    if (!healthGate()) return;
    sfx.unlock();
    onlineRef.current?.join(code, nameRef.current.trim() || t("بازیکن", "Player")).catch(() => {
      // the host may still be registering a freshly created room → quick retries (v94: ~1s sooner, one extra try)
      if (attempt < 2) window.setTimeout(() => { if (netRef.current?.phase === "setup") joinOnline(code, attempt + 1); }, 1200);
    });
  };
  const onQueueMatch = (m: QueueMatch) => {
    const online = onlineRef.current;
    if (!online) return;
    setQueue(null);
    queueRef.current = null;
    if (m.youHost) {
      /* v33: طول مسابقهٔ سریع از پنل مدیریت (۰ = مسابقهٔ کامل؛ نرد همیشه تک‌بازی) */
      const st = adminRef.current.settings;
      const qh = st.quickHands === 0 || st.quickHands === 3 || st.quickHands === 5 ? st.quickHands : (QUICK_HANDS[m.game] ?? 3);
      /* v94 فیکس «بعد از ۲۵ ثانیه میره رو مود افلاین»: میز سریع دیگر تایمر ربات ندارد —
         فقط بازیکن واقعیِ وصل‌شده مسابقه را شروع می‌کند و انتظار تا آن لحظه ادامه دارد. */
      online.host({ game: m.game, hands: m.game === "backgammon" ? 0 : qh, role: "opponent", humans: m.size, auto: true, source: "quick", code: m.code, tableTheme: clubRef.current.theme }).catch(() => setOnlineOpen(false));
    } else {
      /* v94: ورود مهمان ~۱ ثانیه زودتر — کاربران راحت‌تر و زودتر به هم می‌رسند */
      window.setTimeout(() => joinOnline(m.code), 500);
    }
  };
  const startQuick = (game: GameMode, size: 2 | 4) => {
    sfx.unlock();
    if (adminRef.current.settings.maintenance || adminRef.current.settings.gameMaintenance?.online) { sfx.illegal(); return; }
    /* v33: بازی خاموش‌شدهٔ بازی سریع — از پنل مدیریت */
    if ((adminRef.current.settings.quickPerGame as Record<string, boolean | undefined> | undefined)?.[game] === false) {
      sfx.illegal();
      app.showToast(t("این بازی در بازی سریع توسط مدیریت خاموش شده است", "This game is disabled in Quick play by the management"), "error");
      return;
    }
    /* v35: گیت سلامت — صف بازی سریع هم انرژی می‌خواهد */
    if (!healthGate()) return;
    /* v95: شلم دونفره هم واقعی است — دیگر به حکم هدایت نمی‌شود؛ فقط نرد ۴نفره معنی ندارد */
    const g = game === "backgammon" && size === 4 ? "hokm" : game;
    setHubTab("quick");
    setOnlineOpen(true);
    queueRef.current?.leave();
    const q = new MatchQueue(uid, nameRef.current.trim() || t("بازیکن", "Player"), (v) => setQueue(v), onQueueMatch);
    queueRef.current = q;
    q.enter(g, size);
  };
  const inviteFriend = async (f: Friend, cfg: HostConfig) => {
    /* v35: گیت سلامت — میز دعوت دوست هم */
    if (!healthGate()) return;
    const online = onlineRef.current;
    if (!online) return;
    setHubTab("quick");
    try {
      if (netRef.current?.phase !== "hosting") {
        await online.host({ ...cfg, tableTheme: clubRef.current.theme, humans: 2, auto: true, source: "invite" });
      }
    } catch { return; }
    const room = onlineRef.current?.room;
    if (!room) return;
    setInviteStatus((m) => ({ ...m, [f.id]: tRef.current("دعوتنامه ارسال شد…", "Invite sent…") }));
    const r = await presenceRef.current?.invite(f.id, nameRef.current.trim() || tRef.current("بازیکن", "Player"), room);
    setInviteStatus((m) => ({ ...m, [f.id]: r === "accepted" ? tRef.current("قبول کرد ✓", "Accepted ✓") : r === "declined" ? tRef.current("رد کرد", "Declined") : r === "offline" ? tRef.current("آفلاین است", "Offline") : tRef.current("پاسخ نداد", "No answer") }));
  };

  /* v94 فیکس: کنترلر آنلاین فقط یک‌بار ساخته می‌شود — نسخهٔ دومِ تکراری که زیر موتور بازی
     اشتراک دوگانه می‌ساخت حذف شد (بخشی از «دیباگ کامل قسمت آنلاین») */

  /* ————— derived render helpers ————— */
  const handN = snap.playerHand.length;
  const ledSuit = snap.trick[0]?.card.suit;
  const mustFollow = !isBg && !!ledSuit && snap.playerHand.some((c) => c.suit === ledSuit);
  const spadesLockedLead =
    !isBg &&
    snap.mode === "spades" &&
    snap.trick.length === 0 &&
    !snap.spadesBroken &&
    snap.playerHand.some((c) => c.suit !== "spades");
  const winnerSeat = snap.collecting ? snap.lastTrickWinner : null;
  const bw = clamp(tw * 0.34, 18, 28);

  const backsFor = (count: number, maxW: number, pos: "n" | "e" | "w") => {
    const step = count > 1 ? Math.min(bw * 0.55, (maxW - bw) / (count - 1)) : 0;
    const width = bw + Math.max(0, count - 1) * step;
    return (
      <div className="opp-backs" style={{ width, height: bw * 1.4 }} aria-hidden>
        {Array.from({ length: count }, (_, i) => {
          const off = i - (count - 1) / 2;
          const rot = off * (pos === "n" ? 2.6 : 2);
          return (
            <div
              key={i}
              className="mini-back"
              style={{
                left: i * step,
                width: bw,
                transform: `rotate(${rot.toFixed(1)}deg) translateY(${(Math.abs(off) * 1.4).toFixed(1)}px)`,
              }}
            />
          );
        })}
      </div>
    );
  };

  const spadesTeamBid = (team: 0 | 1) => {
    /* v95: دونفره — هر تیم فقط یک بید دارد (صندلی ۰ ما، صندلی ۲ حریف) */
    if (snap.players === 2) {
      const a = snap.bids[team === 0 ? 0 : 2];
      return a === null ? "—" : String(a);
    }
    const a = snap.bids[team === 0 ? 0 : 1];
    const b = snap.bids[team === 0 ? 2 : 3];
    if (a === null && b === null) return "—";
    return String((a ?? 0) + (b ?? 0));
  };

  const chatPlayers = useMemo(() => {
    const seats: Seat[] = isBg ? [1] : snap.players === 2 ? [2] : [1, 2, 3];
    return seats.map((s) => ({ seat: s, name: seatName(s, seatNames) }));
  }, [isBg, seatNames, snap.players]);

  /* v95: دونفره — نام حریف از صندلی ۲ می‌آید، نه صندلی خالی ۱ */
  const opp1Name = seatName(!isBg && snap.players === 2 ? 2 : 1, seatNames);
  const opp1Init = seatInitials[1] ?? (isFa ? "ا" : "E");
  /* ————— v65: رنگ میز آنلاین — میزِ خریداری‌شدهٔ میزبان برای همهٔ حاضران اعمال می‌شود ————— */
  const matchTableTheme = netRoomLive?.tableTheme;
  const [likeTick, setLikeTick] = useState(0);
  const likeOpponent = (opp: string) => {
    const r = creditLike(nameRef.current.trim() || tRef.current("بازیکن", "Player"), opp);
    if (r.ok) {
      sfx.coin();
      app.showToast(t(`لایک شما به ${opp} ثبت شد — اعتبار او +۱ شد (اکنون ${r.score})`, `Like sent to ${opp} — their credit is now ${r.score}`), "success");
      setLikeTick((v) => v + 1);
    } else {
      sfx.click();
      app.showToast(t("به این حریف امروز از قبل لایک داده‌اید", "You already liked this opponent today"), "info");
    }
  };

  return (
    <div
      className={`game-root ${inGame && isBg ? "in-backgammon" : ""}`}
      data-theme={matchTableTheme ?? club.theme}
      data-bg={store.background}
      data-checkers={store.checkers}
      data-dice={store.dice}
      data-board={store.board}
      data-deck={store.deck}
      onPointerDown={() => sfx.unlock()}
      onScroll={(e) => { const el = e.currentTarget; if (el.scrollLeft || el.scrollTop) { el.scrollLeft = 0; el.scrollTop = 0; } }}
    >
      <div className="bg-pattern" />
      <div className="bg-lamp" />
      <div className="ambient-suits" aria-hidden>
        {AMBIENT.map(([suit, x, y, fs, dur, del, cls], i) => (
          <span
            key={i}
            className={cls}
            style={vars({ left: x, top: y, "--fs": `${fs}px`, "--dur": `${dur}s`, "--del": `${del}s` })}
          >
            <SuitIcon suit={suit} inheritColor />
          </span>
        ))}
      </div>

      <div className="shake-wrap" ref={shakeWrap}>
        <div className="stage">
          {/* ——— HUD ——— */}
          {inGame && (
            <header className="hud">
              <div className="hud-side">
                <HudLogo spec={gameHudLogo(mode)} />
                {/* v69: چیپ لول بازیکن — نشان لول کنار عدد، جذاب و خفن در نوار بالا */}
                <span
                  className="chip lvl-hud-chip"
                  data-testid="hud-level"
                  title={`${myTier.fa} · ${t("لول", "Level")} ${fmtNum(myLevel)}${isFa ? "" : " · " + myTier.en}`}
                  style={{ ["--lv-glow" as string]: myTier.glow }}
                >
                  <LevelBadge level={myLevel} size="xs" hideNum />
                  <span className="lvl-hud-label">{t("لول", "Lvl")}</span>
                  <b className="lvl-hud-num" dir="ltr">{fmtNum(myLevel)}</b>
                </span>
                {isBg ? (
                <div className="hud-panel team-score" data-testid="hud-scoreboard">
                  <div className="team-row">
                    <span className="t-name">{t("شما", "You")}</span>
                    <div className="prog-bar">
                      <i className="on-us" style={{ width: `${(bgsnap.off[0] / 15) * 100}%` }} />
                    </div>
                    <span className="t-num" style={{ width: "auto", minWidth: 16, fontSize: 12 }}>{bgsnap.off[0]}</span>
                  </div>
                  <div className="team-row">
                    <span className="t-name">{opp1Name.slice(0, 5)}</span>
                    <div className="prog-bar">
                      <i className="on-them" style={{ width: `${(bgsnap.off[1] / 15) * 100}%` }} />
                    </div>
                    <span className="t-num" style={{ width: "auto", minWidth: 16, fontSize: 12 }}>{bgsnap.off[1]}</span>
                  </div>
                  <div className="score-row">
                    <span>{t("امتیاز", "Score")}</span>
                    <b className="score-val flash" key={bgsnap.score}>{fmtNum(bgsnap.score)}</b>
                  </div>
                </div>
              ) : (
                <div className="hud-panel team-score" data-testid="hud-scoreboard">
                  {[0, 1].map((team) => {
                    const useBar = snap.mode === "spades" || snap.mode === "shelem";
                    const pct = clamp((snap.points[team] / snap.winTarget) * 100, 0, 100);
                    return (
                      <div className="team-row" key={team}>
                        <span className="t-name">{team === 0 ? t("ما", "Us") : t("حریف", "Opponents")}</span>
                        {useBar ? (
                          <div className="prog-bar">
                            <i className={team === 0 ? "on-us" : "on-them"} style={{ width: `${pct}%` }} />
                          </div>
                        ) : (
                          <div className="pips">
                            {Array.from({ length: snap.mode === "hokm" ? snap.winTarget : WIN_POINTS }, (_, i) => (
                              <span key={i} className={`pip ${i < snap.points[team] ? (team === 0 ? "on-us" : "on-them") : ""}`} />
                            ))}
                          </div>
                        )}
                        <span className="t-num flash" style={useBar ? { width: "auto", minWidth: 18, fontSize: 13 } : undefined} key={`n${team}-${snap.points[team]}`}>
                          {snap.points[team]}
                        </span>
                      </div>
                    );
                  })}
                  <div className="score-row">
                    <span>{t("امتیاز", "Score")}</span>
                    <b className="score-val flash" key={snap.score}>{fmtNum(snap.score)}</b>
                  </div>
                </div>
              )}
              </div>

              <div className="hud-center">
                {isBg ? (
                  <div className="hud-row">
                    <span className="chip trump-chip">{t("تخته نرد حرفه‌ای", "Backgammon Pro")}</span>
                    <span className="chip hide-sm">
                      {t("پیپ", "Pips")}: <b dir="ltr">{bgsnap.pips[0]} / {bgsnap.pips[1]}</b>
                    </span>
                  </div>
                ) : (
                  <>
                    <div className="hud-row">
                      {snap.trump ? (
                        <span
                          className="chip trump-chip trump-pulse"
                          key={snap.trump}
                          data-testid="hud-trump-chip"
                          style={{ ["--trump-glow" as string]: SUIT_RED[snap.trump] ? "rgba(226,96,79,.55)" : "rgba(210,225,245,.4)" }}
                        >
                          <span className="trump-glyph" style={{ color: SUIT_RED[snap.trump] ? "#e2604f" : "#e3e8ee" }}>
                            <SuitIcon suit={snap.trump} inheritColor />
                          </span>
                          {snap.mode === "spades" ? t("اسپیک · حکم پیک", "Spades · trump is spades") : `${t("حکم", "Trump")}: ${t(SUIT_FA[snap.trump], SUIT_EN[snap.trump])}`}
                        </span>
                      ) : (
                        <span className="chip">{t("حکم", "Trump")}: —</span>
                      )}
                      <span className="chip hide-sm">
                        {snap.mode === "spades"
                          ? t(`دست ${snap.handNum} · هدف ${snap.winTarget}`, `Hand ${snap.handNum} · target ${snap.winTarget}`)
                          : t(`دست ${snap.handNum} · حاکم: ${seatName(snap.hakem, seatNames)}`, `Hand ${snap.handNum} · hakem: ${seatName(snap.hakem, seatNames)}`)}
                      </span>
                      {snap.mode === "shelem" && snap.pledge !== null && (
                        <span className="chip pledge-chip">
                          {t("تعهد", "Pledge")}: <b dir="ltr">{snap.pledge >= (snap.players === 2 ? 120 : 330) ? t("شلم", "Shelem") : fmtNum(snap.pledge)}</b>
                        </span>
                      )}
                    </div>
                    <div className="tricks-chip" title={t("دست‌های این راند", "Tricks this round")}>
                      {snap.mode === "spades" ? (
                        snap.bids.every((b) => b !== null) ? (
                          <>
                            <span>{t("ما", "Us")} <b dir="ltr">{snap.trickCounts[0]}/{spadesTeamBid(0)}</b></span>
                            <span className="sep">:</span>
                            <span><b dir="ltr">{snap.trickCounts[1]}/{spadesTeamBid(1)}</b> {t("حریف", "Opponents")}</span>
                          </>
                        ) : (
                          <span>{t("مرحلهٔ تخمین دست‌ها…", "Bidding in progress…")}</span>
                        )
                      ) : (
                        <>
                          <span>{t("ما", "Us")} <b>{snap.trickCounts[0]}</b></span>
                          <span className="sep">:</span>
                          <span><b>{snap.trickCounts[1]}</b> {t("حریف", "Opponents")}</span>
                        </>
                      )}
                    </div>
                  </>
                )}
              </div>

              <div className="hud-btns">
                <button
                  className={`icon-btn chat-btn ${chatMuted ? "is-muted" : ""}`}
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={toggleChat}
                  aria-label={t("چت داخل بازی", "In-game chat")}
                  title={t("چت و میوت (کلید C)", "Chat & mute (C key)")}
                >
                  {chatMuted ? I.chatOff : I.chat}
                  {unreadChat > 0 && !chatMuted && <span className="unread-dot">{unreadChat}</span>}
                </button>
                <button className="icon-btn mute-btn" onPointerDown={(e) => e.preventDefault()} onClick={toggleMute} aria-label={t("صدا", "Sound")}>
                  {muted ? I.soundOff : I.soundOn}
                </button>
                <button className="icon-btn" onPointerDown={(e) => e.preventDefault()} onClick={togglePause} aria-label={t("توقف", "Pause")}>
                  {isPaused ? I.play : I.pause}
                </button>
              </div>
            </header>
          )}

          {/* ————— v70: بنر وسط میز حذف شد (گزارش کاربر: «حکم وسط بازی اذیت‌کننده شده — همان کادر بالا کافیه»).
              حکم فقط در کادر بالا زندگی می‌کند؛ چیپ نوار بالا با درخشش کوتاه تغییر حکم را خبر می‌دهد. ————— */}

          {/* ——— Main Arena ——— */}
          <div className={`arena ${inGame ? "" : "dim"}`} ref={arenaRef} style={vars({ "--tw": `${tw}px` })}>
            {(!inGame || !isBg) && (
              <CardTable3D
                trick={snap.trick}
                trump={snap.trump}
                collecting={snap.collecting}
                winnerSeat={winnerSeat}
                tw={tw}
                showDeck={inGame && (snap.phase === "dealing" || snap.phase === "trump" || snap.phase === "bid")}
                trickCounts={snap.trickCounts}
                tableRef={tableRef}
              />
            )}

            {/* ——— Backgammon Board ——— */}
            {inGame && isBg && (
              <BackgammonBoard
                snap={bgsnap}
                diceSkin={store.dice}
                rollFx={bgsnap.rolling ? bgRollFx : null}
                oppName={opp1Name}
                oppInitial={opp1Init}
                oppAvatar={seatAvatars[1]}
                oppMuted={chatMuted || mutedSeats.has(1)}
                onToggleOppMute={() => toggleSeatMute(1)}
                oppBubble={bubbles[1]}
                myBubble={bubbles[0]}
                onRoll={actBgRoll}
                onMove={actBgMove}
                onUndo={actBgUndo}
              />
            )}

            {/* ——— card board (Hokm / Spades / Shelem) — 4p: سه حریف · v95 دونفره: فقط حریف روبه‌رو ——— */}
            {inGame && !isBg && (
              <>
                {OPP.filter((m) => snap.players === 4 || m.seat === 2).map((m) => {
                  const count = snap.oppCounts[m.seat - 1];
                  const active = snap.phase === "turn" && snap.turn === m.seat && !snap.paused;
                  const seatBid = snap.mode === "spades" ? snap.bids[m.seat] : null;
                  const isMutedSeat = chatMuted || mutedSeats.has(m.seat);
                  const bubble = bubbles[m.seat];
                  const pName = seatName(m.seat, seatNames);
                  const pInit = seatInitials[m.seat] ?? (isFa ? m.initial : m.initialEn);
                  const pAv = seatAvatars[m.seat];
                  const pAvSrc = avatarSrcOf(pAv);
                  /* v69: لول نمایشی هر حریف — پایدار از هش نام؛ حلقهٔ رنگ رتبه + قرص لول دور قاب */
                  const pLevel = demoLevelOf(pName);
                  const pTier = badgeTierOf(pLevel);
                  return (
                    <div key={m.seat} className={`seat seat-${m.pos}`}>
                      {bubble && !isMutedSeat && (
                        <div className={`chat-bubble pos-${m.pos}`} key={bubble.id}>
                          {bubble.text}
                        </div>
                      )}
                      <button
                        type="button"
                        className={`avatar has-lv ${active ? "active-seat" : ""} ${isMutedSeat ? "is-muted-seat" : ""}`}
                        style={{ ["--lv-glow" as string]: pTier.glow }}
                        onClick={() => toggleSeatMute(m.seat)}
                        title={isMutedSeat ? t(`لغو میوت ${pName}`, `Unmute ${pName}`) : t(`کلیک برای میوت ${pName}`, `Click to mute ${pName}`)}
                      >
                        <span className="lv-pill" style={{ background: `linear-gradient(165deg, ${pTier.pill[0]}, ${pTier.pill[1]})` }} title={`${pTier.fa} · ${t("لول", "Level")} ${fmtNum(pLevel)}`}>{fmtNum(pLevel)}</span>
                        {snap.mode !== "spades" && snap.hakem === m.seat && <span className="hakem-dot">{t("حاکم", "Hakem")}</span>}
                        {seatBid !== null && (
                          <span className="bid-dot">
                            {seatBid === 0 ? t("نیل", "Nil") : `${snap.seatTricks[m.seat]}/${seatBid}`}
                          </span>
                        )}
                        <span className={`face ${pAvSrc ? "has-photo" : ""}`} data-testid={pAvSrc ? `seat-photo-${m.seat}` : undefined}>
                          {pAvSrc
                            ? <img src={pAvSrc} alt={pName} draggable={false} style={pAv?.img ? undefined : { filter: `hue-rotate(${pAv?.h ?? 0}deg) saturate(1.12)` }} />
                            : pInit}
                        </span>
                        <span className="nm">
                          {pName}
                          <small>{isMutedSeat ? t("میوت", "Muted") : humanSeats.has(m.seat) ? t("آنلاین", "Online") : m.seat === 2 && snap.players === 2 ? t("حریف شما", "Opponent") : t(m.role, m.roleEn)}</small>
                        </span>
                        {active && <span className="think"><i /><i /><i /></span>}
                        <span className="cnt">{count}</span>
                      </button>
                      {!compact && backsFor(count, m.pos === "n" ? topFan : sideFan, m.pos)}
                    </div>
                  );
                })}

                {snap.lastTrick.length > 0 && snap.phase !== "dealing" && (
                  <div className="last-trick">
                    <div className="lt-label">{t("دستِ قبلی", "Previous hand")} — <b>{seatName(snap.lastTrickWinner ?? 0, seatNames)}</b> {t("بُرد", "won")}</div>
                    <div className="lt-cards">
                      {snap.lastTrick.map((p) => (
                        <div key={p.card.id} className={`lt-card ${p.seat === snap.lastTrickWinner ? "lt-win" : ""} ${p.seat === 0 ? "deck-mine" : ""}`}>
                          <PlayingCard card={p.card} width={34} trump={p.card.suit === snap.trump} />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {snap.paused ? null : snap.phase === "turn" ? (
                  <div className={`turn-pill ${snap.turn === 0 ? "mine" : ""}`}>
                    {snap.turn === 0 ? (
                      <>
                        {t("نوبت شماست", "Your turn")}
                        <small>
                          {mustFollow && ledSuit ? (
                            <>
                              {t("باید", "You must play")}{" "}
                              <SuitIcon
                                suit={ledSuit}
                                inheritColor
                                style={{ color: SUIT_RED[ledSuit] ? "#f0685a" : "#e3e8ee", marginInline: "2px" }}
                              />{" "}
                              {t(SUIT_FA[ledSuit], SUIT_EN[ledSuit])}
                            </>
                          ) : spadesLockedLead ? (
                            t("پیک هنوز نشکسته — خال دیگری شروع کنید", "Spades not broken — lead another suit")
                          ) : coarse ? (
                            selected === null ? t("کارتی را لمس کنید", "Touch a card") : t("دوباره لمس کنید یا بکشید بالا", "Touch again or drag up")
                          ) : (
                            t("یک کارت بازی کنید", "Play a card")
                          )}
                        </small>
                      </>
                    ) : (
                      t(`نوبت ${seatName(snap.turn, seatNames)}…`, `${seatName(snap.turn, seatNames)}'s turn…`)
                    )}
                  </div>
                ) : snap.phase === "dealing" ? (
                  <div className="turn-pill">{t("در حال پخش کارت…", "Dealing cards…")}</div>
                ) : null}
              </>
            )}
          </div>

          {/* ——— Player Hand (Card Games) ——— */}
          {inGame && !isBg && (
            <div className="hand-wrap" style={vars({ "--cw": `${hand.cw}px`, "--step": `${hand.step}px`, "--arcmax": hand.arcMax.toFixed(1) })}>
              {bubbles[0] && (
                <div className="chat-bubble pos-s" key={bubbles[0]!.id}>{bubbles[0]!.text}</div>
              )}
              <div className={`avatar has-lv ${myTurn ? "active-seat" : ""}`} style={{ ["--lv-glow" as string]: myTier.glow }}>
                {snap.mode !== "spades" && snap.hakem === 0 && <span className="hakem-dot">{t("حاکم", "Hakem")}</span>}
                {snap.mode === "spades" && snap.bids[0] !== null && (
                  <span className="bid-dot">
                    {snap.bids[0] === 0 ? t("نیل", "Nil") : `${snap.seatTricks[0]}/${snap.bids[0]}`}
                  </span>
                )}
                <span className="lv-pill" style={{ background: `linear-gradient(165deg, ${myTier.pill[0]}, ${myTier.pill[1]})` }} title={`${myTier.fa} · ${t("لول", "Level")} ${fmtNum(myLevel)}`}>{fmtNum(myLevel)}</span>
                <span className={`face has-photo`} data-testid="my-seat-photo">
                  <img src={app.avatar.img} alt={name.trim() || "You"} draggable={false} style={app.customAvatar ? undefined : { filter: `hue-rotate(${app.avatar.hue}deg) saturate(1.12)` }} />
                </span>
                <span className="nm">
                  {name.trim() || t("شما", "You")}
                  <small>{t("بازیکن", "Player")}</small>
                </span>
                <span className="cnt">{handN}</span>
              </div>
              <div
                /* v69: deck-mine — پوستهٔ دکِ خریداری‌شده فقط روی کارت‌های خودِ من */
                className="hand-zone deck-mine"
                onPointerDown={onHandDown}
                onPointerMove={onHandMove}
                onPointerUp={onHandUp}
                onPointerCancel={onHandUp}
                onPointerLeave={(e) => {
                  if (e.pointerType === "mouse") setSelected(null);
                }}
              >
                {snap.playerHand.map((c, i) => {
                  const off = i - (handN - 1) / 2;
                  /* v69: چرخش ملایم‌تر فن دست — حداکثر ۲٫۴ درجه به‌جای ۳٫۲؛ مرتب‌تر و خواناتر */
                  const rot = off * Math.min(2.4, 18 / Math.max(handN, 1));
                  const edgeOff = Math.max(0, (handN - 1) / 2);
                  const arc = hand.arcOf(off) - hand.arcOf(edgeOff);
                  const legal = !!snap.legalIds?.has(c.id);
                  const inDiscard = snap.phase === "discard" && snap.hakem === 0;
                  return (
                    /* v71: کلید پایدار با شناسهٔ خود ورق — با بازی کردن یک ورق، بقیهٔ کارت‌ها
                       دیگر جابه‌جا/بازساخته نمی‌شوند (فیکس شوک و لرزش ورق‌ها)؛ فقط آرام به
                       جای تازه‌شان می‌لغزند. data-cid برای تست پایداری گره‌ها. */
                    <div key={c.id} data-i={i} className="hand-slot">
                      <div
                        className={[
                          "hand-card",
                          myTurn && legal ? "playable" : "",
                          myTurn && !legal ? "locked" : "",
                          inDiscard && discardSel.includes(c.id) ? "sel discard-sel" : "",
                          !inDiscard && selected === i ? "sel" : "",
                        ].join(" ")}
                        data-cid={c.id}
                        style={vars({ "--rot": rot.toFixed(2), "--arc": arc.toFixed(1), "--dx": `${(off * 24).toFixed(0)}px` })}
                      >
                        <span className="pc-float">
                          <PlayingCard
                            card={c}
                            width={hand.cw}
                            trump={c.suit === snap.trump}
                            className={illegalId === c.id ? "illegal-shake" : undefined}
                          />
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="bg-vignette" />

      {/* floating score text */}
      <div className="floaters">
        {floaters.map((f) => (
          <div key={f.id} className={`floater ${f.cls}`}>
            {f.suit && (
              <SuitIcon
                suit={f.suit}
                inheritColor
                style={{
                  color: SUIT_RED[f.suit] ? "#f0685a" : "#e3e8ee",
                  marginInlineEnd: "8px",
                  verticalAlign: "-0.14em",
                }}
              />
            )}
            {f.prefix && <span>{f.prefix}</span>}
            {f.signed && <bdi dir="ltr">{f.signed}</bdi>}
            {f.suffix && <span>{f.suffix}</span>}
          </div>
        ))}
      </div>

      {/* ——— Overlays ——— */}
      {!isBg && snap.phase === "trump" && snap.hakem === 0 && !snap.paused && (
        <TrumpPicker
          hand={snap.playerHand}
          onPick={(c) => {
            sfx.click();
            actTrump(c);
          }}
        />
      )}

      {!isBg && snap.phase === "bid" && snap.turn === 0 && !snap.paused && (
        snap.mode === "shelem" ? (
          <ShelemBidPicker
            hand={snap.playerHand}
            pledge={snap.pledge}
            players={snap.players}
            onPick={(b) => {
              sfx.click();
              actBid(b);
            }}
          />
        ) : (
          <BidPicker
            hand={snap.playerHand}
            bids={snap.bids}
            seatNames={seatNames}
            onPick={(b) => {
              sfx.click();
              actBid(b);
            }}
          />
        )
      )}

      {!isBg && snap.phase === "discard" && snap.hakem === 0 && !snap.paused && (
        <TalahDiscardPicker
          count={discardSel.length}
          onConfirm={() => {
            if (discardSel.length !== 4) return;
            sfx.click();
            const ids = [...discardSel];
            setDiscardSel([]);
            if (guestRef.current) onlineRef.current?.sendAction("hk", "discard", ids);
            else hokm.pickDiscards(ids);
          }}
        />
      )}

      {!isBg && snap.phase === "handOver" && (
        <HandOverPanel
          snap={snap}
          onContinue={() => {
            sfx.click();
            actHokmCont();
          }}
        />
      )}

      {!isBg && snap.phase === "matchOver" && (
        <MatchOverPanel
          mode={snap.mode}
          matchNote={netRoomLive ? t(`میز آنلاین${netHumans.length ? ` با ${netHumans.map((h) => h.name).join("، ")}` : ""} · کد ${netRoomLive.code}`, `Online table${netHumans.length ? ` with ${netHumans.map((h) => h.name).join(", ")}` : ""} · code ${netRoomLive.code}`) : snap.handLimit ? t(`مسابقهٔ ${snap.handLimit} دسته`, `${snap.handLimit}-hand match`) : undefined}
          won={snap.matchWinner === 0}
          us={snap.points[0]}
          them={snap.points[1]}
          score={snap.score}
          bonus={snap.matchBonus}
          coinsReward={lastCoinsReward}
          healthDelta={lastHealthCost}
          hands={snap.stats.hands}
          secs={snap.stats.secs}
          lastRank={snap.lastRank}
          scores={scores}
          oppName={opp1Name}
          likedOpponent={likedToday(nameRef.current.trim() || "", opp1Name)}
          likeTick={likeTick}
          onLikeOpponent={() => likeOpponent(opp1Name)}
          onRestart={netRoomLive ? toMenu : restart}
          onMenu={toMenu}
        />
      )}

      {isBg && bgsnap.phase === "matchOver" && (
        <MatchOverPanel
          mode="backgammon"
          matchNote={netRoomLive ? t(`میز آنلاین · کد ${netRoomLive.code}`, `Online table · code ${netRoomLive.code}`) : bgsnap.matchTarget ? t(`مسابقه تا ${bgsnap.matchTarget} برد · شما ${bgsnap.gamesWon[0]} – ${bgsnap.gamesWon[1]} ${opp1Name}`, `Match to ${bgsnap.matchTarget} wins · you ${bgsnap.gamesWon[0]} – ${bgsnap.gamesWon[1]} ${opp1Name}`) : undefined}
          won={bgsnap.winner === 0}
          us={bgsnap.winner === 0 ? (bgsnap.isMars ? 2 : 1) : 0}
          them={bgsnap.winner === 1 ? (bgsnap.isMars ? 2 : 1) : 0}
          isMars={bgsnap.isMars}
          score={bgsnap.score}
          bonus={bgsnap.matchBonus}
          coinsReward={lastCoinsReward}
          healthDelta={lastHealthCost}
          hands={bgsnap.turnsCount}
          secs={bgsnap.secs}
          lastRank={bgsnap.lastRank}
          scores={scores}
          oppName={opp1Name}
          likedOpponent={likedToday(nameRef.current.trim() || "", opp1Name)}
          likeTick={likeTick}
          onLikeOpponent={() => likeOpponent(opp1Name)}
          onRestart={netRoomLive ? toMenu : restart}
          onMenu={toMenu}
        />
      )}

      {isBg && bgsnap.phase === "gameOver" && (
        <BgGameOverPanel
          snap={bgsnap}
          oppName={opp1Name}
          onContinue={() => { sfx.click(); actBgCont(); }}
          onGiveUp={() => setLeaveIntent("menu")}
        />
      )}

      {leaveIntent && inGame && (
        <LeaveDialog
          kind={leaveIntent}
          mode={mode}
          onStay={() => { sfx.click(); setLeaveIntent(null); }}
          onLeave={confirmLeave}
        />
      )}

      {isPaused && (
        <PausePanel
          mode={mode}
          muted={muted}
          chatMuted={chatMuted}
          isOnline={!!netRoomLive}
          onResume={togglePause}
          onRestart={restart}
          onMute={toggleMute}
          onToggleChatMute={toggleChatMute}
          onOpenTheme={() => app.open('store')}
          onGyro={() => { sfx.click(); setGyroOn((g) => !g); }}
          gyroOn={gyroOn}
          onMenu={toMenu}
        />
      )}

      {inGame && (
        <ChatDrawer
          open={chatOpen}
          onClose={() => setChatOpen(false)}
          messages={chatMessages}
          onSend={sendUserChat}
          players={chatPlayers}
          chatMuted={chatMuted}
          onToggleChatMute={toggleChatMute}
          mutedSeats={mutedSeats}
          onToggleSeatMute={toggleSeatMute}
          isOnlineDemo={!!netRoomLive}
          selfMuted={mod.autoMuted}
          selfWarnings={mod.warnings}
        />
      )}

      {/* ————— پنل پیش از بازی (قالب جدید) ————— */}
      {!inGame && !fsOpen && !pbOpen && !royaleOpen && !onlineOpen && (
        <div className="absolute inset-0 z-[60] grid place-items-center px-6" style={{ paddingBottom: 20 }}>
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: 'spring', damping: 22, stiffness: 260 }}
            className="glass-dark w-full max-w-[360px] rounded-[30px] p-6 text-center shadow-[0_40px_80px_-30px_rgba(0,0,0,.9)]"
          >
            <div className="mx-auto grid h-16 w-16 place-items-center rounded-[22px] bg-linear-to-br from-violet-500/60 to-blue-600/50 text-[30px]">
              {mode === "backgammon" ? "🎲" : mode === "shelem" ? "🃏" : mode === "spades" ? "♠️" : "🂡"}
            </div>
            <h2 className="mt-4 text-[24px] font-extrabold">{t(MODE_MAP[mode].title, MODE_EN[mode].title)}</h2>
            <p className="mt-1 text-[12.5px] leading-relaxed text-white/55">{t(MODE_MAP[mode].desc, MODE_EN[mode].desc)}</p>
            {mode !== "backgammon" && (
              <div className="mt-3">
                <div className="mb-1.5 text-[11px] font-bold text-white/45">{t("تعداد بازیکن", "Players")}</div>
                <div className="flex justify-center gap-2">
                  {([2, 4] as const).map((n) => (
                    <button
                      key={n}
                      onClick={() => { sfx.click(); setPlayersCount(n); }}
                      className={`h-10 rounded-full px-5 text-[13.5px] font-bold transition ${playersCount === n ? 'btn-primary' : 'glass-lite text-white/70'}`}
                    >
                      {n === 2 ? t("۲ نفره — شما و حریف", "2 players — you vs rival") : t("۴ نفره — تیمی", "4 players — teams")}
                    </button>
                  ))}
                </div>
                <p className="mt-1.5 text-[11px] leading-snug text-white/40">
                  {playersCount === 2
                    ? t("میز دونفرهٔ واقعی — فقط شما و یک حریف روبه‌رو، بدون ربات.", "True 2-player table — just you and one opponent facing you, no bots.")
                    : t("میز چهارنفرهٔ تیمی — شما و یارت در برابر دو حریف.", "Team 4-player table — you and your partner against two rivals.")}
                </p>
              </div>
            )}
            {mode === "hokm" && (
              <div className="mt-3 flex justify-center gap-2">
                {([5, 7] as const).map((n) => (
                  <button
                    key={n}
                    onClick={() => setHokmLen(n)}
                    className={`h-10 rounded-full px-5 text-[13.5px] font-bold transition ${hokmLen === n ? 'btn-primary' : 'glass-lite text-white/70'}`}
                  >
                    {n === 5 ? t("۵ دسته", "5 hands") : t("۷ دسته", "7 hands")}
                  </button>
                ))}
              </div>
            )}
            <button onClick={() => startOffline()} className="btn-primary mt-5 h-14 w-full rounded-full text-[16px] font-bold transition active:scale-[0.98]">
              {t("شروع بازی", "Start game")}
            </button>
            <button onClick={() => app.navigate("games")} className="mt-2.5 h-12 w-full rounded-full text-[14px] font-semibold text-white/70 transition hover:bg-white/[0.06] hover:text-white">
              {t("بازگشت به بازی‌ها", "Back to games")}
            </button>
          </motion.div>
        </div>
      )}

      {onlineOpen && net && net.phase !== "live" && (
        <OnlineHubModal
          tab={hubTab}
          setTab={setHubTab}
          state={net}
          queue={queue}
          chatMessages={chatMessages}
          onHubChat={sendHubChat}
          name={name}
          uid={uid}
          friends={friends}
          presenceOn={presenceOn}
          dropKind={dropKind}
          autoJoinCode={autoJoinCode}
          pendingAddId={pendingAddId}
          friendStatus={friendStatus}
          inviteStatus={inviteStatus}
          onClose={() => {
            const ph = netRef.current?.phase;
            if (ph === "review") onlineRef.current?.declineJoin();
            else if (ph && ph !== "live" && ph !== "setup" && ph !== "dropped") onlineRef.current?.cancel();
            if (queueRef.current) { queueRef.current.leave(); queueRef.current = null; setQueue(null); }
            setOnlineOpen(false);
            setDropKind(null);
            setAutoJoinCode(null);
            setPendingAddId(null);
          }}
          onQuick={startQuick}
          onQuickCancel={() => { sfx.click(); queueRef.current?.leave(); queueRef.current = null; setQueue(null); }}
          /* v102: پیشنهاد آگاهانهٔ «تمرین با ربات» بعد از ۶۰ ثانیه صف بی‌حریف — صف بسته می‌شود و میز آفلاین ربات باز می‌شود */
          onQuickBot={(g, _sz) => {
            sfx.click();
            queueRef.current?.leave();
            queueRef.current = null;
            setQueue(null);
            setOnlineOpen(false);
            setDropKind(null);
            window.setTimeout(() => startOffline(g as GameMode), 220);
          }}
          onCancelTable={() => { sfx.click(); onlineRef.current?.cancel(); }}
          onJoin={(code) => { setAutoJoinCode(null); joinOnline(code); }}
          onConfirmJoin={() => {
            onlineRef.current?.confirmJoin(nameRef.current.trim() || t("بازیکن", "Player"));
          }}
          onDeclineJoin={() => { sfx.click(); onlineRef.current?.declineJoin(); }}
          onBackToHub={() => { sfx.click(); onlineRef.current?.cancel(); setOnlineOpen(false); setDropKind(null); }}
          onAddFriend={async (id) => {
            const list = friendsRef.current;
            if (list.some((x) => x.id === id)) return "exists";
            if (!/^[a-z0-9]{8,12}$/.test(id)) return "bad";
            /* v33: سقف دنبال کردن از پنل مدیریت */
            const cap = Math.max(3, admin.settings.maxFriends);
            if (list.length >= cap) return "full";
            const next = [...list, { id, name: t(`دوست ${id.slice(0, 4)}`, `Friend ${id.slice(0, 4)}`), ts: Date.now() }].slice(0, cap);
            setFriends(next);
            return "added";
          }}
          onRemoveFriend={(id) => setFriends(friendsRef.current.filter((x) => x.id !== id))}
          onInviteFriend={inviteFriend}
        />
      )}

      {/* incoming invitation from a friend */}
      {invite && (
        <div className="overlay online-overlay" style={{ zIndex: 122 }} onPointerDown={() => { const r = invite; setInvite(null); r.reply(false); }}>
          <div className="panel" style={{ maxWidth: 400 }} onPointerDown={(e) => e.stopPropagation()}>
            <div className="online-ico win">{I.globe}</div>
            <h2 className="display-title" style={{ fontSize: 26, margin: "6px 0 2px" }}>{t("دعوت به بازی", "Game invite")}</h2>
            <p className="leave-text">
              <b>{invite.fromName}</b> {t(`شما را به میز ${MODE_MAP[invite.room.game].title} دعوت کرد — بازی رایگان.`, `invited you to a ${MODE_EN[invite.room.game].title} table — free play.`)}
            </p>
            <div className="btn-row">
              <button type="button" className="btn" autoFocus onClick={() => {
                const r = invite; setInvite(null); r.reply(true);
                setHubTab("quick"); setOnlineOpen(true);
                window.setTimeout(() => joinOnline(r.room.code), 800);
              }}>{I.check} {t("قبول می‌کنم", "I accept")}</button>
              <button type="button" className="btn ghost" onClick={() => { const r = invite; setInvite(null); r.reply(false); }}>{t("الان نه", "Not now")}</button>
            </div>
          </div>
        </div>
      )}

      {/* ——— فوتبال انگشتی (Finger Soccer) — full-screen bridge ——— */}
      {fsOpen && (
        <div className="fs-bridge" role="dialog" aria-label={t("فوتبال انگشتی", "Finger Football")}>
          <div className="fs-bridge-bar">
            <span className="fs-bridge-title">{t("فوتبال انگشتی · BombClub", "Finger Football · BombClub")}</span>
            <button
              type="button"
              className="fs-bridge-close"
              onClick={() => { sfx.click(); exitBridge("football"); }}
              aria-label={t("بستن فوتبال انگشتی و بازگشت به باشگاه", "Close finger football and return to the club")}
              title={t("بازگشت به BombClub (Esc)", "Back to BombClub (Esc)")}
            >
              {t("بازگشت به باشگاه", "Back to club")}
            </button>
          </div>
          <div className="fs-game-host">
            <FingerFootballGame
              playerName={name.trim() || t("بازیکن بمب", "Bomb player")}
              playerAvatar={app.customAvatar || app.avatar.img}
              autoOnline={fsAutoOnline}
              botFillSec={admin.settings.quickBotFillSec}
              appLang={isFa ? "fa" : "en"}
              onAppLangChange={(l) => setLang(l)}
              onExit={() => { setFsOpen(false); setFsAutoOnline(false); }}
              onLiveChange={setFsLive}
              onMatchEnd={(res) => {
                // walkover (opponent left) pays the same flat win — abandoning can't be farmed
                const reward = payOfflineReward(res.won);
                if (reward > 0) {
                  updateClub((c) => ({ ...c, coins: Math.round((c.coins + reward) * 100) / 100 }));
                }
                /* ————— v58: پایان فوتبال انگشتی حالا از همان مسیر یکپارچهٔ logMatchEvent می‌رود —
                   ثبت در دفتر بازیکن (قبلاً فوتبال اصلاً در آمار ثبت نمی‌شد!) + رپ + XP + رنک
                   فوتبال انگشتی + هزینهٔ ثابت باتری (دقیقاً یک واحد، بدون دوکسر — همان تُست v56) ————— */
                logMatchEvent({
                  game: "football",
                  won: res.won,
                  online: fsAutoOnline,
                  us: res.us,
                  them: res.them,
                  tournament: !!fsTourRef.current,
                });
                window.setTimeout(() => bumpTreasureGame(), 60);
                if (fsTourRef.current) resolveTourRound(res.won);
                if (res.won) (confettiOn() ? particles.current : null)?.confetti(1.8);
              }}
              onGoalCelebration={(usScored) => {
                /* v82: کانفتی و لرزش گل با کلیدهای استودیو */
                if (usScored) {
                  if (tuneBool("fbGoalConfetti", true) && confettiOn()) particles.current?.confetti(0.9);
                  if (tuneBool("fbGoalHaptics", true)) { try { navigator.vibrate?.([26, 40, 26]); } catch { /* بی‌اهمیت */ } }
                }
              }}
            />
          </div>
        </div>
      )}

      {/* ——— پینت‌بال بمب کلاب (v79) — full-screen bridge ——— */}
      {pbOpen && (
        <div className="pb-bridge" role="dialog" aria-label={t("پینت‌بال بمب کلاب", "BombClub Paintball")}>
          <div className="fs-bridge-bar pb-bar">
            <span className="fs-bridge-title pb-bar-title">🎨 {t("پینت‌بال بمب کلاب", "BombClub Paintball")}</span>
            <button
              type="button"
              className="fs-bridge-close"
              onClick={() => { sfx.click(); exitBridge("paintball"); }}
              aria-label={t("بستن پینت‌بال و بازگشت به باشگاه", "Close paintball and return to the club")}
              title={t("بازگشت به BombClub", "Back to BombClub")}
            >
              {t("بازگشت به باشگاه", "Back to club")}
            </button>
          </div>
          <div className="fs-game-host">
            <PaintballGame
              playerName={name.trim() || t("بازیکن بمب", "Bomb player")}
              autoOnline={pbAutoOnline}
              onExit={() => { setPbOpen(false); setPbAutoOnline(false); }}
              onLiveChange={setPbLive}
              onMatchEnd={(res: PbMatchResult) => {
                /* v79: پایان پینت‌بال — همان مسیر یکپارچهٔ logMatchEvent (دفتر بازیکن + رپ + XP + رنک + باتری) */
                const reward = payOfflineReward(res.won);
                if (reward > 0) {
                  updateClub((c) => ({ ...c, coins: Math.round((c.coins + reward) * 100) / 100 }));
                }
                logMatchEvent({
                  game: "paintball",
                  won: res.won,
                  draw: res.draw,
                  online: pbAutoOnline,
                  us: res.us,
                  them: res.them,
                  tournament: !!pbTourRef.current,
                });
                window.setTimeout(() => bumpTreasureGame(), 60);
                if (pbTourRef.current) resolveTourRound(res.won);
                if (res.won) (confettiOn() ? particles.current : null)?.confetti(1.8);
              }}
            />
          </div>
        </div>
      )}

      {/* ——— بمب رویال (v99) — نبرد ۱به۱ آنلاین — full-screen bridge ——— */}
      {royaleOpen && (
        <div className="pb-bridge" role="dialog" aria-label={t("بمب رویال", "Bomb Royale")}>
          <div className="fs-bridge-bar pb-bar">
            <span className="fs-bridge-title pb-bar-title">👑 {t("بمب رویال · ۱ به ۱ آنلاین", "Bomb Royale · 1v1 online")}</span>
            <button
              type="button"
              className="fs-bridge-close"
              onClick={() => { sfx.click(); exitBridge("royale"); }}
              aria-label={t("بستن بمب رویال و بازگشت به باشگاه", "Close Bomb Royale and return to the club")}
              title={t("بازگشت به BombClub", "Back to BombClub")}
            >
              {t("بازگشت به باشگاه", "Back to club")}
            </button>
          </div>
          <div className="fs-game-host">
            <RoyaleGame
              playerName={name.trim() || t("فرمانده بمب", "Bomb commander")}
              isClubAdmin={app.isAdmin}
              autoOnline={royaleAutoOnline}
              onExit={() => { setRoyaleOpen(false); setRoyaleAutoOnline(false); app.navigate("games"); }}
              onLiveChange={setRoyaleLive}
              onMatchEnd={(res: RoyaleMatchResult) => {
                /* v99: پایان بمب رویال — همان مسیر یکپارچهٔ logMatchEvent (دفتر بازیکن + رپ + XP + رنک + باتری) */
                const reward = payOfflineReward(res.won);
                if (reward > 0) {
                  updateClub((c) => ({ ...c, coins: Math.round((c.coins + reward) * 100) / 100 }));
                }
                logMatchEvent({
                  game: "royale",
                  won: res.won,
                  draw: res.draw,
                  online: res.online || royaleAutoOnline,
                  us: res.us,
                  them: res.them,
                });
                window.setTimeout(() => bumpTreasureGame(), 60);
                if (res.won) (confettiOn() ? particles.current : null)?.confetti(1.8);
              }}
            />
          </div>
        </div>
      )}

      <ParticleLayer ref={particles} />
      {/* ————— v82: تأیید خروج حرفه‌ای از مسابقهٔ زندهٔ پل‌های اکشن ————— */}
      {bridgeLeave && (
        <BridgeLeaveDialog
          game={bridgeLeave}
          online={bridgeLeave === "paintball" ? pbAutoOnline : bridgeLeave === "royale" ? royaleAutoOnline : fsAutoOnline}
          onStay={() => { sfx.click(); setBridgeLeave(null); }}
          onLeave={() => { sfx.click(); confirmBridgeLeave(bridgeLeave); }}
        />
      )}
      {/* ————— v56: لوگوموشن لودینگ بازی — فقط انگلیسی ————— */}
      {bootSplash && <GameBootSplash key={bootSplash.key} mode={bootSplash.mode} />}
    </div>
  );
}

/* ————— v56: اسپلش لودینگ بازی — فقط انگلیسی، با لوگوموشن BombClub —————
   کاربر خواسته لودینگ بازی فقط انگلیسی باشد با یک لوگو موشن خفن؛ این لایه
   pointer-events-none است (هیچ کلیکی را نمی‌گیرد)، ۱٫۷ ثانیه می‌ماند، به
   prefers-reduced-motion احترام می‌گذارد و متن فارسی ندارد. ————— */
function GameBootSplash({ mode }: { mode: GameMode | "football" | "paintball" }) {
  const title = (mode === "football"
    ? { title: "Finger Football" }
    : mode === "paintball"
      ? { title: "Club Paintball" }
      : MODE_EN[mode])?.title ?? mode;
  const letters = "BOMB CLUB".split("");
  return (
    <div data-testid="boot-splash" data-lang="en" className="mcs-wrap" aria-hidden>
      <div className="mcs-inner">
        {/* لوگوموشن: قاب M با حلقهٔ چرخان گرادیانی + درخشش */}
        <div className="mcs-logo">
          <span className="mcs-ring r1" />
          <span className="mcs-ring r2" />
          <span className="mcs-tile">B</span>
        </div>
        {/* وردمارک با حروف پاپ‌شونده */}
        <div className="mcs-word">
          {letters.map((ch, i) => (
            <span key={i} className="mcs-letter" style={{ animationDelay: `${i * 55}ms` }}>{ch === " " ? "\u00A0" : ch}</span>
          ))}
        </div>
        <div className="mcs-mode">{title}</div>
        {/* نوار لودینگ */}
        <div className="mcs-bar"><i /></div>
        <div className="mcs-loading">LOADING<span className="mcs-dots"><i>.</i><i>.</i><i>.</i></span></div>
      </div>
    </div>
  );
}
