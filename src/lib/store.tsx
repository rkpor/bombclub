import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AVATARS, INITIAL_NOTIFS, latestVersionNotif, type Notif, type Tx } from './data';
import { api as apiClient, apiProbe, apiState, setApiToken, setSessionRenewHandler, savedLocalSessionName, type ApiBuddyView, type ApiMe, type ServerUserLite } from './api'; /* v92: اتصال به سرور واقعی · v93: دوستی واقعی · v97: بازیابی خودکار نشست */
import { telegramInitData, injectTelegramSdk } from './telegram'; /* v92: مینی‌اپ تلگرام */
import type { L } from './i18n';
import { levelOf, loadClub, loadTreasure, loadRewards, saveClub, saveTreasure, type ClubProfile, type RewardLogEntry, type TreasureState } from '@/game/club';
import { godOn } from '@/game/god'; /* v89: حالت GoD — بدون هیچ پرداختی */
import { syncTickerFromServer } from '@/game/ticker'; /* v92: پیام‌های واقعی کادر از سرور */
import { loadStore, saveStore, type StoreState } from '@/game/store';
import { loadAdmin, saveAdmin, type AdminState, adminLog, notifyNewBug } from '@/game/admin';
import { loadTournament, saveTournament, loadTicket, saveTicket, loadFame, type Tournament, type TourTicket, type FameEntry } from '@/game/tournament';
import { loadScores, loadHistory, loadName, saveName, type ScoreEntry, type HistoryEntry } from '@/game/highscores';
import { loadMod, saveMod, setCustomProfanity, type ModRecord } from '@/game/profanity';
import { clearRole } from '@/game/role';
import { roleOfName, type AdminRole } from '@/game/access';
import { loadEvents, saveEvents, recordEvent, type EventsJournal } from '@/game/events';
import { loadFriends, saveFriends, setQuickFillMs, type Friend } from '@/game/online';
import {
  buddyStateFor,
  loadBuddies,
  loadBuddyReqs,
  sameName as sameBuddyName,
  saveBuddies,
  saveBuddyReqs,
  BUDDY_CAP,
  type Buddy,
  type BuddyReq,
  type BuddySendResult,
} from '@/game/buddies';
import { setRealUsersIndex } from '@/game/levelBadge'; /* v93: رجیستری آمار واقعی سرور */
import { setFollowTransport, setSocialFollowing } from '@/game/social'; /* v93: دنبال‌کردن واقعی روی سرور */
import { loadBans, saveBans, activeBanFor, type BanEntry } from '@/game/bans';
import { recordSession } from '@/game/vault'; /* v52: دفتر نشست‌ها */
import { tuneBool, tuneNum } from '@/lib/tune'; /* v81: استودیو به‌روزرسانی */
import { isVip, grantVip } from '@/game/vip'; /* v82 انرژی روزانهٔ ViP · v92 همگام‌سازی ViP سرور */
import { saveAdminAccountName, type Role } from '@/game/role'; /* v92: نقش فقط از سرور */
import { addHealth, applyDailyRefill, applyTimedRefill, loadHealth, payHealth, saveHealth, type HealthState } from '@/game/health';
import { dailyLoginCredit, creditMuteFor, creditOf, creditMuteRemaining } from '@/game/credit'; /* v65: پاداش ورود روزانهٔ اعتبار + دروازهٔ اعتبار */
import { ensurePlayerHonors, perksOf } from '@/game/honors'; /* v59: قاب شروع + انرژی نشان */
import { sfx } from '@/game/sound';
import {
  connectSSE,
  consumeServerGuard,
  disconnectSSE,
  kickEconomyFlush,
  markServerApply,
  noteBootVersion,
  noteEconomyDelta,
  noteServerRev,
  noteServerVersion,
  setEconomyAppliedHandler,
  subscribeSync,
} from './sync'; /* v96: همگام‌سازی زوا — دیتابیس واقعی + اعمال فوری */

export type Screen = 'auth' | 'home' | 'games' | 'play' | 'quick' | 'profile' | 'live' | 'admin' | 'rules';
export type Overlay = 'drawer' | 'notifications' | 'support' | 'game' | 'store' | 'treasure' | 'tournament' | null;
/** کیف پول از نوار پایین به پروفایل منتقل شد (تب «کیف پول») — v29 */
export type ProfileTab = 'general' | 'progress' | 'friends' | 'wallet' | 'security';
export type ToastKind = 'success' | 'info' | 'error';
/** playable ids: real game modes + the finger-football / paintball bridges */
/* v99: بمب رویال هم یک مقصد GameId است */
export type GameId = 'hokm' | 'spades' | 'shelem' | 'backgammon' | 'football' | 'paintball' | 'royale' | 'online-hub';
/* v98: شناسهٔ بازی‌های آفلاینِ تحت کلید خاموش/روشن — رویدادها و مسیرهای آنلاین خارج هستند */
const OFFLINE_GAME_GATE = new Set<string>(['hokm', 'shelem', 'spades', 'backgammon', 'football', 'paintball']);
/** games reachable from the Quick Play screen (بازی سریع) — v79: + پینت‌بال */
/* v99: بمب رویال هم به بازی سریع نشست — نبرد ۱به۱ آنلاین */
export type QuickGame = 'hokm' | 'spades' | 'shelem' | 'backgammon' | 'football' | 'paintball' | 'royale';
/** one-shot launch intent from the Quick Play screen → consumed by the Play screen on mount */
export interface QuickIntent {
  game: QuickGame;
  /** real players at the table (card games only; football/backgammon are 1v1) */
  size: 2 | 4;
  seq: number;
}

export interface User {
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  dob: string;
  gender: string;
  nationality: string;
  contactEmail: string;
  phone: string;
  address: string;
}

type TxInput = { type: Tx['type']; method: L; status?: Tx['status'] };

export interface AppApi {
  decorative: boolean;
  screen: Screen;
  prevScreen: Screen;
  navigate: (s: Screen) => void;
  back: () => void;
  overlay: Overlay;
  open: (o: Overlay) => void;
  close: () => void;
  gameId: GameId | null;
  openGame: (id: GameId) => void;
  /** v56: پاک کردن gameId پس از بلاک شدن توسط گیت باتری خالی */
  clearGameId: () => void;
  play: (id: GameId) => void;
  /** Quick Play (بازی سریع): launch a game straight into its online matchmaking */
  quickIntent: QuickIntent | null;
  openQuick: (game: QuickGame, size?: 2 | 4) => void;
  clearQuickIntent: () => void;
  balance: number;
  bonus: number;
  changeBalance: (delta: number, tx?: TxInput) => void;
  addBonus: (n: number) => void;
  user: User;
  updateUser: (p: Partial<User>) => void;
  avatar: { img: string; hue: number };
  avatarIdx: number;
  setAvatarIdx: (i: number) => void;
  customAvatar: string | null;
  setCustomAvatar: (url: string) => void;
  favorites: string[];
  toggleFav: (id: string) => void;
  notifications: Notif[];
  pushNotif: (n: Omit<Notif, 'id' | 'time' | 'read'>) => void;
  markAllRead: () => void;
  transactions: Tx[];
  toast: { id: number; text: string; kind: ToastKind } | null;
  showToast: (text: string, kind?: ToastKind) => void;
  profileTab: ProfileTab;
  setProfileTab: (t: ProfileTab) => void;
  online: number;
  /** v92: اتصال زندهٔ سرور واقعی — false یعنی حالت آفلاین محلی (بدون هیچ دادهٔ دمو) */
  live: boolean;
  /** v92: کاربران واقعی سرور (۲۴ ساعت اخیر) — برای رستروم‌ها، چت و هدیه‌ها؛ آفلاین خالی؛ v93: با آمار واقعی */
  serverUsers: ServerUserLite[];
  mission: { date: string; type: 'win' | 'play'; target: number; reward: number; title: string; progress: number; claimed: boolean } | null;
  /** v92: ثبت نتیجهٔ بازی روی سرور واقعی (رنک/سکه) — در حالت آفلاین بی‌اثر */
  submitScore: (game: 'hokm' | 'spades' | 'shelem' | 'backgammon' | 'football' | 'paintball', result: 'win' | 'loss' | 'draw', score: number) => void;
  login: (name?: string) => void;
  logout: () => void;
  /* ————— BombClub shared data (کلاب) ————— */
  club: ClubProfile;
  updateClub: (fn: (prev: ClubProfile) => ClubProfile) => void;
  cosmetics: StoreState;
  updateCosmetics: (fn: (prev: StoreState) => StoreState) => void;
  admin: AdminState;
  updateAdmin: (next: AdminState) => void;
  /** v98: هم‌گام‌سازی کلیدهای پیکربندی مدیریتی با سرور (best-effort) — از هر مسیر مدیریتی */
  pushAdminConfig: (patch: { offlineGamesOff?: boolean; tickerEnabled?: boolean; shopOpen?: boolean; chatEnabled?: boolean; maintenance?: boolean; gameMaintenanceJson?: string }) => void;
  tour: Tournament | null;
  setTour: (t: Tournament | null) => void;
  ticket: TourTicket | null;
  setTicket: (t: TourTicket | null) => void;
  treasure: TreasureState;
  setTreasure: (t: TreasureState | ((prev: TreasureState) => TreasureState)) => void;
  fame: FameEntry[];
  setFame: (f: FameEntry[]) => void;
  history: HistoryEntry[];
  setHistory: (h: HistoryEntry[]) => void;
  scores: ScoreEntry[];
  clearScores: () => void;
  name: string;
  setName: (n: string) => void;
  hokmLen: 5 | 7;
  setHokmLen: (n: 5 | 7) => void;
  mod: ModRecord;
  updateMod: (m: ModRecord | ((prev: ModRecord) => ModRecord)) => void;
  muted: boolean;
  setMuted: (m: boolean) => void;
  rewards: RewardLogEntry[];
  setRewards: (r: RewardLogEntry[] | ((prev: RewardLogEntry[]) => RewardLogEntry[])) => void;
  setScores: (list: ScoreEntry[]) => void;
  /* ————— حساب مدیر با دسترسی محدود + تیک بنفش ————— */
  /** نقش فعلی دستگاه: بازیکن یا مدیر کلاب */
  role: Role;
  isAdmin: boolean;
  /** سطح دسترسی مدیر واردشده (مالک/مدیر ارشد/ناظر/صندوق‌دار) — null یعنی بازیکن */
  adminRole: AdminRole | null;
  /** نام حساب مدیریتی که با آن وارد شده‌ایم */
  myAdminName: string;
  /** ورود با حساب مدیریت (مالک یا حساب اعطایی از پنل «اعطای ادمینی») — false یعنی اشتباه */
  signInAdmin: (name: string, pass: string) => boolean;
  signOutAdmin: () => void;
  /* ————— دفتر رویدادهای بازیکن (برد/باخت و …) ————— */
  events: EventsJournal;
  setEvents: (j: EventsJournal) => void;
  /** whether a club section is switched on (admin maintenance switches) */
  sectionEnabled: (id: string) => boolean;
  /** bump when the player asks to start the current tournament round from a shell sheet */
  tourRoundIntent: number;
  requestTourRound: () => void;
  /** admin free-test mode for the treasure path */
  treasureTest: boolean;
  setTreasureTest: (v: boolean) => void;
  /* ————— دوستان دنبال‌شده (lifted to context so the club screen can read them) ————— */
  friends: Friend[];
  setFriends: (list: Friend[] | ((prev: Friend[]) => Friend[])) => void;
  /* ————— v41: لایهٔ اجتماعی دوستان — درخواست دوستی، پذیرش/رد و فهرست دوستان ————— */
  buddies: Buddy[];
  buddyReqs: BuddyReq[];
  /** وضعیت دوستی با یک نام: من/دوست/درخواست دریافتی/ارسالی/هیچ */
  buddyState: (name: string) => 'me' | 'buddy' | 'in' | 'out' | 'none';
  /** ارسال درخواست دوستی به یک نام — از باشگاه آنلاین، لابی بازی یا پروفایل */
  sendBuddyRequest: (name: string, via: string) => BuddySendResult;
  acceptBuddyReq: (id: string) => void;
  rejectBuddyReq: (id: string) => void;
  cancelBuddyReq: (id: string) => void;
  removeBuddy: (id: string) => void;
  /* ————— v33: مسدودسازی بازیکن — بن فعالِ نام این دستگاه ————— */
  bans: BanEntry[];
  setBans: (list: BanEntry[] | ((prev: BanEntry[]) => BanEntry[])) => void;
  /** بن فعال روی نام بازیکن همین دستگاه (null یعنی باز) — با تیک ۳۰ ثانیه‌ای منقضی‌ها را هم می‌بیند */
  myBan: BanEntry | null;
  /** باز کردن باشگاه آنلاین روی تب مشخص (بازی سریع/ورود با کد/دوستان) */
  openClubHub: (tab?: 'quick' | 'join' | 'friends') => void;
  /** درخواست تبِ هاب آنلاین — Play مصرفش می‌کند */
  hubTabRequest: 'quick' | 'join' | 'friends' | null;
  clearHubTabRequest: () => void;
  /** v67: چت خصوصی از هر صفحه — پرستایل به باشگاه آنلاین می‌رود و گفت‌وگو را باز می‌کند */
  dmIntent: string | null;
  openDm: (name: string) => void;
  clearDmIntent: () => void;
  /* ————— v35: سلامت (انرژی) ————— */
  /** سلامت فعلی بازیکن همین دستگاه */
  health: number;
  /** v55: مهر زمانی شمارندهٔ باتری — مبنای شمارش معکوس واحد بعدی */
  healthLastTick: number;
  /** افزودن سلامت (خرید فروشگاه / اهدای مدیر / جایزهٔ تورنومنت) */
  grantHealth: (n: number) => void;
  /** پرداخت سلامت (باخت/خروج از میز) — مقدار واقعاً پرداخت‌شده را برمی‌گرداند */
  spendHealth: (cost: number) => number;
}

const Ctx = createContext<AppApi | null>(null);
let seq = 0;
const uid = () => `${Date.now().toString(36)}${(seq++).toString(36)}`;

const AV_KEY = 'bombclub-avatar-idx';
const AVC_KEY = 'bombclub-avatar-custom';
const FAV_KEY = 'bombclub-favs';

const readLS = (k: string, fb: string): string => {
  try {
    return localStorage.getItem(k) ?? fb;
  } catch {
    return fb;
  }
};
const writeLS = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* ignore */
  }
};

export function AppProvider({
  children,
  initialScreen,
  decorative = false,
}: {
  children: ReactNode;
  initialScreen?: Screen;
  decorative?: boolean;
}) {
  const [screen, setScreen] = useState<Screen>(() => {
    if (initialScreen) return initialScreen;
    if (decorative) return 'home';
    /* guests with a saved name land straight on home; first visit sees the welcome gate */
    try {
      return localStorage.getItem('hokm3d-name') || localStorage.getItem('bombclub-name') ? 'home' : 'auth';
    } catch {
      return 'auth';
    }
  });
  const [prevScreen, setPrevScreen] = useState<Screen>('home');
  const screenRef = useRef(screen);
  screenRef.current = screen;
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [gameId, setGameId] = useState<GameId | null>(null);
  const [toast, setToast] = useState<AppApi['toast']>(null);
  const toastTimer = useRef<number | undefined>(undefined);
  const [profileTab, setProfileTab] = useState<ProfileTab>('general');
  /* v92: شمارش آنلاین واقعی از سرور — دیگر عدد ساختگی نمایش داده نمی‌شود */
  const [online, setOnline] = useState(0);
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const raw = JSON.parse(readLS(FAV_KEY, '[]'));
      return Array.isArray(raw) ? raw : [];
    } catch {
      return [];
    }
  });
  const [avatarIdx, setAvatarIdxState] = useState(() => parseInt(readLS(AV_KEY, '0'), 10) || 0);
  const [customAvatar, setCustomAvatarState] = useState<string | null>(() => readLS(AVC_KEY, '') || null);

  /* ————— BombClub persisted data ————— */
  const [club, setClub] = useState<ClubProfile>(() => loadClub());
  const [cosmetics, setCosmetics] = useState<StoreState>(() => loadStore());
  const [admin, setAdmin] = useState<AdminState>(() => loadAdmin());
  const [tour, setTourState] = useState<Tournament | null>(() => loadTournament());
  const [ticket, setTicketState] = useState<TourTicket | null>(() => loadTicket());
  const [treasure, setTreasureState] = useState<TreasureState>(() => loadTreasure());
  const [fame, setFameState] = useState<FameEntry[]>(() => loadFame());
  const [history, setHistoryState] = useState<HistoryEntry[]>(() => loadHistory());
  const [scores, setScores] = useState<ScoreEntry[]>(() => loadScores());
  const [name, setNameState] = useState<string>(() => loadName());
  /* v59: قاب شروع رایگان — رکورد افتخارات بازیکن واقعی از اول ساخته می‌شود */
  ensurePlayerHonors(loadName());
  const [hokmLen, setHokmLenState] = useState<5 | 7>(() => (readLS('bombclub-hokm-len', '7') === '5' ? 5 : 7));
  const [mod, setMod] = useState<ModRecord>(() => loadMod());
  const [muted, setMutedState] = useState(() => sfx.isMuted());
  const [rewards, setRewardsState] = useState<RewardLogEntry[]>(() => loadRewards());
  /* v92 امنیت: نقش هرگز از حافظهٔ محلی خوانده نمی‌شود — فقط تأیید سرور با ADMIN_ID نقش admin می‌دهد */
  const [role, setRoleState] = useState<Role>('player');
  const [myAdminName, setMyAdminName] = useState<string>('');
  const [serverVerified, setServerVerified] = useState(false);
  const [live, setLive] = useState(false);
  const [sessionReady, setSessionReady] = useState(false);
  const [serverUsers, setServerUsers] = useState<ServerUserLite[]>([]);
  const [mission, setMission] = useState<{ date: string; type: 'win' | 'play'; target: number; reward: number; title: string; progress: number; claimed: boolean } | null>(null);
  const [events, setEventsState] = useState<EventsJournal>(() => loadEvents());
  const [notifs, setNotifs] = useState<Notif[]>(INITIAL_NOTIFS);
  const [tourRoundIntent, setTourRoundIntent] = useState(0);
  const [treasureTest, setTreasureTest] = useState(false);
  const [quickIntent, setQuickIntent] = useState<QuickIntent | null>(null);
  /* ————— دوستان در کانتکست ————— */
  const [friends, setFriendsState] = useState<Friend[]>(() => loadFriends());
  const [hubTabRequest, setHubTabRequest] = useState<AppApi['hubTabRequest']>(null);
  /* ————— v33: مسدودسازی ————— */
  const [bans, setBansState] = useState<BanEntry[]>(() => loadBans());
  const [banTick, setBanTick] = useState(Date.now());
  /* ————— v35: سلامت (انرژی) — شارژ رایگان روزانه در افکت پایین ————— */
  const [healthState, setHealthState] = useState<HealthState>(() => loadHealth());
  const healthRef = useRef(healthState);
  healthRef.current = healthState;
  useEffect(() => {
    const id = window.setInterval(() => setBanTick(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);
  const setBans = useCallback((list: BanEntry[] | ((prev: BanEntry[]) => BanEntry[])) => {
    setBansState((prev) => {
      const next = typeof list === 'function' ? list(prev) : list;
      saveBans(next);
      return next;
    });
  }, []);
  const myBan = useMemo(() => activeBanFor(bans, name, banTick), [bans, name, banTick]);
  /* ————— v35: سلامت — شارژ رایگان روزانه + API پرداخت/اهداء ————— */
  const grantHealth = useCallback((n: number) => {
    const next = addHealth(healthRef.current, n);
    if (next === healthRef.current) return;
    healthRef.current = next;
    setHealthState(next);
    saveHealth(next);
  }, []);
  const spendHealth = useCallback((cost: number): number => {
    /* v89: چشم خدا — بدون هیچ پرداختی؛ باتری مالک در حالت GoD مصرف نمی‌شود */
    if (godOn()) return 0;
    const r = payHealth(healthRef.current, cost);
    if (r.paid <= 0) return 0;
    healthRef.current = r.next;
    setHealthState(r.next);
    saveHealth(r.next);
    return r.paid;
  }, []);
  /* شارژ رایگان روزانه: اجرا در راه‌اندازی + هر ۶۰ ثانیه (گذشتن از نیمه‌شب) + وقتی عدد روزانه از پنل مدیر عوض شود
     v55: باتری شارژ — در همان تیک ۶۰ ثانیه‌ای، واحد‌های سررسید تایمر باتری هم پرداخت می‌شود */
  const dailyFreeRef = useRef(admin.settings.healthDailyFree);
  dailyFreeRef.current = admin.settings.healthDailyFree;
  const refillMinRef = useRef(admin.settings.healthRefillMin);
  refillMinRef.current = admin.settings.healthRefillMin;
  useEffect(() => {
    const run = () => {
      /* v55: تایمر باتری — هر بازهٔ پنل‌پذیر یک واحد تا سقف شارژ رایگان روزانه */
      const tick = applyTimedRefill(healthRef.current, refillMinRef.current, dailyFreeRef.current);
      let cur = tick.next;
      /* v59: نشان پتک سنگی/دیوار یخی — انرژی رایگان روزانه بیشتر */
      const daily = dailyFreeRef.current + Math.max(0, perksOf(name).energy);
      const next = applyDailyRefill(cur, daily);
      if (tick.gained > 0) {
        saveHealth(next);
        healthRef.current = next;
        setHealthState(next);
      } else if (next !== healthRef.current) {
        healthRef.current = next;
        setHealthState(next);
        saveHealth(next);
      }
    };
    run();
    const id = window.setInterval(run, 60000);
    return () => window.clearInterval(id);
  }, [admin.settings.healthDailyFree, admin.settings.healthRefillMin, name]);
  /* ————— v65: پاداش ورود روزانهٔ اعتبار — ۱ تا ۴ امتیاز، یک‌بار در هر روز تقویم ————— */
  useEffect(() => {
    if (!name) return;
    if (admin.settings.creditDailyEnabled === false) return;
    const gained = dailyLoginCredit(name);
    if (gained > 0) {
      pushNotifRef.current({
        icon: 'sparkles',
        title: { fa: `پاداش ورود روزانه: +${gained} اعتبار`, en: `Daily login bonus: +${gained} credit` },
        body: { fa: 'هر روز ورودت، اعتبارت ۱ تا ۴ امتیاز بالا می‌رود (سقف ۱۱۰). اعتبار بالا یعنی چت و بازی بدون محدودیت.', en: 'Daily sign-ins add 1–4 credit (max 110). High credit keeps chat and play restriction-free.' },
      });
    }
  }, [name, admin.settings.creditDailyEnabled]);

  /* v33: ثانیه‌های پر شدن صف بازی سریع با بازیکن واقعی — از پنل مدیریت */
  useEffect(() => {
    setQuickFillMs(admin.settings.quickBotFillSec * 1000);
  }, [admin.settings.quickBotFillSec]);

  const setFriends = useCallback((list: Friend[] | ((prev: Friend[]) => Friend[])) => {
    setFriendsState((prev) => {
      const next = typeof list === "function" ? list(prev) : list;
      saveFriends(next);
      return next;
    });
  }, []);

  /* ————— v41→v93: لایهٔ اجتماعی دوستان — کاملاً واقعی روی سرور؛ هیچ پذیرش شبیه‌سازی‌شده‌ای وجود ندارد ————— */
  const [buddies, setBuddies] = useState<Buddy[]>(() => loadBuddies());
  const [buddyReqs, setBuddyReqs] = useState<BuddyReq[]>(() => loadBuddyReqs());
  const meRef = useRef(name);
  meRef.current = name;
  const pushNotifRef = useRef<(n: Omit<Notif, 'id' | 'time' | 'read'>) => void>(() => {});
  const showToastRef = useRef<(text: string, kind?: ToastKind) => void>(() => {});

  const setBuddiesPersist = useCallback((list: Buddy[] | ((prev: Buddy[]) => Buddy[])) => {
    setBuddies((prev) => {
      const next = typeof list === 'function' ? list(prev) : list;
      saveBuddies(next);
      return next;
    });
  }, []);
  const setReqsPersist = useCallback((list: BuddyReq[] | ((prev: BuddyReq[]) => BuddyReq[])) => {
    setBuddyReqs((prev) => {
      const next = typeof list === 'function' ? list(prev) : list;
      saveBuddyReqs(next);
      return next;
    });
  }, []);

  /* v93: همگام‌سازی دوستی با حقیقت سرور — نوتیف فقط برای تغییرات واقعیِ بعد از اولین واکشی */
  const buddySyncBootedRef = useRef(false);
  const prevBuddyNamesRef = useRef<Set<string>>(new Set());
  const prevOutNamesRef = useRef<Set<string>>(new Set());
  const prevInIdsRef = useRef<Set<string>>(new Set());
  const syncBuddiesFromServer = useCallback(
    (view: ApiBuddyView | undefined | null) => {
      if (!view) return;
      const friends: Buddy[] = (view.friends || []).map((f) => ({
        id: f.id,
        name: f.name,
        since: f.since,
        via: f.via || 'باشگاه آنلاین',
      }));
      const reqs: BuddyReq[] = [
        ...(view.incoming || []).map((r) => ({ id: r.id, name: r.name, dir: 'in' as const, ts: r.ts, via: r.via || 'باشگاه آنلاین' })),
        ...(view.outgoing || []).map((r) => ({ id: r.id, name: r.name, dir: 'out' as const, ts: r.ts, via: r.via || 'باشگاه آنلاین' })),
      ];
      setBuddiesPersist(friends);
      setReqsPersist(reqs);
      if (!buddySyncBootedRef.current) {
        /* اولین واکشی: فقط وضعیت پایه — بدون نوتیف تاریخی */
        buddySyncBootedRef.current = true;
        prevBuddyNamesRef.current = new Set(friends.map((b) => b.name.toLowerCase()));
        prevOutNamesRef.current = new Set(reqs.filter((r) => r.dir === 'out').map((r) => r.name.toLowerCase()));
        prevInIdsRef.current = new Set(reqs.filter((r) => r.dir === 'in').map((r) => r.id));
        return;
      }
      for (const b of friends) {
        const k = b.name.toLowerCase();
        if (!prevBuddyNamesRef.current.has(k) && prevOutNamesRef.current.has(k)) {
          pushNotifRef.current({
            icon: 'check',
            title: { fa: `${b.name} درخواست دوستی شما را پذیرفت`, en: `${b.name} accepted your friend request` },
            body: {
              fa: 'حالا دوست هستید — از تب «دوستان» پروفایل دعوتش کنید.',
              en: 'You are friends now — invite them from the «Friends» tab.',
            },
          });
        }
      }
      for (const r of reqs) {
        if (r.dir === 'in' && !prevInIdsRef.current.has(r.id)) {
          pushNotifRef.current({
            icon: 'sparkles',
            title: { fa: `درخواست دوستی از ${r.name}`, en: `Friend request from ${r.name}` },
            body: {
              fa: 'از تب «دوستان» پروفایل می‌توانید بپذیرید یا رد کنید.',
              en: 'Accept or reject from the «Friends» tab of your profile.',
            },
          });
        }
      }
      prevBuddyNamesRef.current = new Set(friends.map((b) => b.name.toLowerCase()));
      prevOutNamesRef.current = new Set(reqs.filter((r) => r.dir === 'out').map((r) => r.name.toLowerCase()));
      prevInIdsRef.current = new Set(reqs.filter((r) => r.dir === 'in').map((r) => r.id));
    },
    [setBuddiesPersist, setReqsPersist],
  );

  /** پذیرش یک درخواست دریافتی — روی سرور واقعی ثبت می‌شود؛ هر دو طرف واقعاً دوست می‌شوند */
  const acceptBuddyReq = useCallback(
    (id: string) => {
      const req = buddyReqs.find((r) => r.id === id && r.dir === 'in');
      if (!req) return;
      sfx.click();
      setReqsPersist((list) => list.filter((r) => r.id !== id));
      setBuddiesPersist((list) =>
        list.some((b) => sameBuddyName(b.name, req.name))
          ? list
          : [...list, { id: req.id, name: req.name, since: Date.now(), via: req.via }],
      );
      pushNotifRef.current({
        icon: 'check',
        title: { fa: `شما و ${req.name} حالا دوست هستید`, en: `You and ${req.name} are friends now` },
        body: {
          fa: 'از تب «دوستان» پروفایل می‌توانید دعوتش کنید یا در لابی باشگاه به میزش سر بزنید.',
          en: 'Invite them from the «Friends» tab or visit their table in the club lobby.',
        },
      });
      apiClient.buddyRespond(id, true).catch(() => {
        /* قطعی موقت — همگام بعدیِ سرور وضعیت را درست می‌کند */
      });
    },
    [buddyReqs, pushNotifRef, setBuddiesPersist, setReqsPersist],
  );

  const rejectBuddyReq = useCallback(
    (id: string) => {
      sfx.click();
      setReqsPersist((list) => list.filter((r) => r.id !== id));
      apiClient.buddyRespond(id, false).catch(() => {
        /* همگام بعدی سرور */
      });
    },
    [setReqsPersist],
  );

  const cancelBuddyReq = useCallback(
    (id: string) => {
      sfx.click();
      setReqsPersist((list) => list.filter((r) => r.id !== id));
      apiClient.buddyCancel(id).catch(() => {
        /* همگام بعدی سرور */
      });
    },
    [setReqsPersist],
  );

  const removeBuddy = useCallback(
    (id: string) => {
      sfx.click();
      setBuddiesPersist((list) => list.filter((b) => b.id !== id));
      apiClient.buddyRemove(id).catch(() => {
        /* همگام بعدی سرور */
      });
    },
    [setBuddiesPersist],
  );

  /** ارسال درخواست دوستی — v93: واقعی روی سرور؛ بدون هیچ پذیرش ساختگی */
  const sendBuddyRequest = useCallback(
    (target: string, via: string): BuddySendResult => {
      const n = (target || '').trim().slice(0, 24);
      if (!n) return 'bad';
      if (sameBuddyName(n, meRef.current || '')) return 'self';
      if (buddies.some((b) => sameBuddyName(b.name, n))) return 'exists';
      if (buddyReqs.some((r) => sameBuddyName(r.name, n))) return 'pending';
      if (buddies.length >= BUDDY_CAP) return 'full';
      if (!live || !apiState.token) return 'offline';
      sfx.click();
      const viaSafe = (via || 'باشگاه آنلاین').slice(0, 30);
      apiClient
        .buddyRequest(n, viaSafe)
        .then((res) => {
          setReqsPersist((list) =>
            list.some((r) => r.id === res.reqId)
              ? list
              : [...list, { id: res.reqId, name: res.target.name, dir: 'out', ts: Date.now(), via: viaSafe }],
          );
        })
        .catch(() => {
          /* درخواست روی سرور ثبت نشد — به‌صورت صادقانه پس گرفته می‌شود */
          setReqsPersist((list) => list.filter((r) => !(r.name.toLowerCase() === n.toLowerCase() && r.dir === 'out')));
          showToastRef.current(
            'ارسال درخواست دوستی ممکن نشد — باید آنلاین باشید و نام بازیکن روی سرور وجود داشته باشد',
            'error',
          );
        });
      return 'sent';
    },
    [buddies, buddyReqs, live, setReqsPersist],
  );

  /** وضعیت دوستی با یک نام برای UI */
  const buddyState = useCallback(
    (n: string) => buddyStateFor(n, meRef.current || '', buddies, buddyReqs),
    [buddies, buddyReqs],
  );

  const buddyStateApi = useMemo(
    () => ({
      buddies,
      buddyReqs,
      buddyState,
      sendBuddyRequest,
      acceptBuddyReq,
      rejectBuddyReq,
      cancelBuddyReq,
      removeBuddy,
    }),
    [buddies, buddyReqs, buddyState, sendBuddyRequest, acceptBuddyReq, rejectBuddyReq, cancelBuddyReq, removeBuddy],
  );

  const openClubHub = useCallback((tab?: 'quick' | 'join' | 'friends') => {
    sfx.click();
    setHubTabRequest(tab ?? null);
    setGameId('online-hub');
    setOverlay(null);
    if (screenRef.current !== 'play') {
      setPrevScreen(screenRef.current);
      setScreen('play');
    }
  }, []);
  const clearHubTabRequest = useCallback(() => setHubTabRequest(null), []);
  /* ————— v67: چت خصوصی از هر صفحه — نیت DM با بازیکن ————— */
  const [dmIntent, setDmIntent] = useState<string | null>(null);
  const openDm = useCallback((nm: string) => {
    sfx.click();
    setDmIntent(nm);
    setOverlay(null);
    setScreen('live');
  }, []);
  const clearDmIntent = useCallback(() => setDmIntent(null), []);

  /* فهرست دستی الفاظ رکیکِ مدیر را به موتور فیلتر تزریق کن */
  useEffect(() => {
    setCustomProfanity(admin.settings.profanityWords ?? []);
  }, [admin.settings.profanityWords]);

  /* ————— quick play (بازی سریع) ————— */
  const openQuick = useCallback((game: QuickGame, size: 2 | 4 = 2) => {
    sfx.click();
    setQuickIntent({ game, size, seq: Date.now() });
    setGameId(game === 'football' || game === 'paintball' || game === 'royale' ? game : 'online-hub');
    setOverlay(null);
    if (screenRef.current !== 'play') {
      setPrevScreen(screenRef.current);
      setScreen('play');
    }
  }, []);
  const clearQuickIntent = useCallback(() => setQuickIntent(null), []);

  /* v93: شمارندهٔ آنلاین ساختگی (random walk با کف ۳۰۰) کامل حذف شد —
     شمارش آنلاین فقط از bootstrap واقعی سرور می‌آید؛ آفلاین صفرِ صادقانه. */

  /* v93: مسیر واقعی دنبال‌کردن — هر follow/unfollow روی سرور ثبت می‌شود */
  useEffect(() => {
    setFollowTransport({
      follow: (n) => apiClient.follow(n).then(() => undefined),
      unfollow: (n) => apiClient.unfollow(n).then(() => undefined),
    });
    return () => setFollowTransport(null);
  }, []);

  const showToast = useCallback((text: string, kind: ToastKind = 'success') => {
    window.clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), text, kind });
    toastTimer.current = window.setTimeout(() => setToast(null), 2600);
  }, []);
  /* v93: ارجاع دیرهنگام توست برای لایهٔ دوستی واقعی */
  showToastRef.current = showToast;

  const navigate = useCallback((s: Screen) => {
    setOverlay(null);
    if (screenRef.current !== s) setPrevScreen(screenRef.current);
    setScreen(s);
  }, []);

  const back = useCallback(() => {
    setOverlay(null);
    setScreen(() => {
      const target = prevScreen === 'auth' || prevScreen === 'play' || prevScreen === 'admin' ? 'home' : prevScreen;
      return target;
    });
  }, [prevScreen]);

  const play = useCallback((id: GameId) => {
    sfx.click();
    setGameId(id);
    setOverlay(null);
    if (screenRef.current !== 'play') setPrevScreen(screenRef.current);
    setScreen('play');
  }, []);

  /* ————— club mutations ————— */
  const updateClub = useCallback((fn: (prev: ClubProfile) => ClubProfile) => {
    setClub((prev) => {
      const next = fn(prev);
      saveClub(next);
      return next;
    });
  }, []);
  const updateCosmetics = useCallback((fn: (prev: StoreState) => StoreState) => {
    setCosmetics((prev) => {
      const next = fn(prev);
      saveStore(next);
      return next;
    });
  }, []);
  const updateAdmin = useCallback((next: AdminState) => {
    setAdmin(next);
    saveAdmin(next);
    try {
      if (apiState.token) apiClient.adminSetConfig({ maintenance: next.settings.maintenance === true, gameMaintenanceJson: JSON.stringify(next.settings.gameMaintenance || {}) }).catch(() => {});
    } catch {}
  }, []);
  /* ————— v98: push پیکربندی مدیریتی به سرور — فقط دستگاه مالکِ تأییدشده و با نشست زنده —————
     بهترین‌تلاش و بی‌صدا در خطا؛ از صفحهٔ بازی‌ها و پنل مدیریت هر دو همین مسیر را دارند */
  const pushAdminConfig = useCallback(
    (patch: { offlineGamesOff?: boolean; tickerEnabled?: boolean; shopOpen?: boolean; chatEnabled?: boolean; maintenance?: boolean; gameMaintenanceJson?: string }) => {
      if (!live || !apiState.token || !serverVerified) return;
      apiClient.adminSetConfig(patch).catch(() => { /* بی‌صدا — بهترین‌تلاش */ });
    },
    [live, serverVerified],
  );
  const setTour = useCallback((t: Tournament | null) => {
    setTourState(t);
    saveTournament(t);
  }, []);
  const setTicket = useCallback((tk: TourTicket | null) => {
    setTicketState(tk);
    saveTicket(tk);
  }, []);
  const setTreasure = useCallback((t: TreasureState | ((prev: TreasureState) => TreasureState)) => {
    setTreasureState((prev) => {
      const next = typeof t === "function" ? (t as (p: TreasureState) => TreasureState)(prev) : t;
      saveTreasure(next);
      return next;
    });
  }, []);
  const setFame = useCallback((f: FameEntry[]) => setFameState(f), []);
  /* ————— حساب مدیر + تیک بنفش —————
     ورود با حساب مالک یا هر حساب اعطایی (اعطای ادمینی) — سطح دسترسی از همان حساب خوانده می‌شود */
  /* v92 امنیت: ورود مدیریتی سمت کلاینت حذف شد — نقش admin فقط از سرور با تأیید
     ADMIN_ID (شناسهٔ تلگرام مالک) می‌آید و هر درخواست مدیریتی روی سرور گیت می‌شود. */
  const signInAdmin = useCallback((_nm: string, _pass: string): boolean => false, []);
  const signOutAdmin = useCallback(() => {
    setRoleState('player');
    setMyAdminName('');
    clearRole();
    sfx.click();
    /* v52: خروج از حالت مدیر ثبت می‌شود */
    recordSession(myAdminName, 'out', 'خروج از حالت مدیر');
  }, [myAdminName]);
  const setEvents = useCallback((j: EventsJournal) => {
    setEventsState(j);
    saveEvents(j);
  }, []);
  const setHistory = useCallback((h: HistoryEntry[]) => {
    setHistoryState(h);
    /* persistence is handled by highscores.logHistory at the call site */
  }, []);
  const setName = useCallback((n: string) => {
    setNameState(n);
    saveName(n);
    /* v59: با تغییر نام هم قاب شروع صادر می‌شود */
    ensurePlayerHonors(n);
  }, []);
  const setHokmLen = useCallback((n: 5 | 7) => {
    sfx.click();
    setHokmLenState(n);
    writeLS('bombclub-hokm-len', String(n));
  }, []);
  const updateMod = useCallback((m: ModRecord | ((prev: ModRecord) => ModRecord)) => {
    setMod((prev) => {
      const next = typeof m === "function" ? m(prev) : m;
      saveMod(next);
      return next;
    });
  }, []);
  const setMutedBoth = useCallback((m: boolean) => {
    if (sfx.isMuted() !== m) sfx.toggleMuted();
    setMutedState(m);
  }, []);

  /* ————— wallet ————— */
  const changeBalance = useCallback(
    (delta: number, tx?: TxInput) => {
      updateClub((c) => ({ ...c, coins: Math.max(0, Math.round((c.coins + delta) * 100) / 100) }));
      /* tx journaling is handled by the caller (club deposits / admin) */
      void tx;
    },
    [updateClub],
  );
  const addBonus = useCallback(
    (n: number) => {
      updateClub((c) => ({ ...c, coins: Math.max(0, c.coins + n) }));
    },
    [updateClub],
  );

  /* ————— notifications (admin notifs) —————
     v102: رفتار زنگ از استودیو — سقف نگه‌داری، پاک‌سازی روزهای قدیمی، صدا/لرزش/توست خبر تازه
     و سکوت شبانه؛ همهٔ کلیدهای ntf* واقعاً همین‌جا مصرف می‌شوند. */
  const pushNotif = useCallback(
    (n: Omit<Notif, 'id' | 'time' | 'read'>) => {
      const now = Date.now();
      setNotifs((list) => {
        const maxKeep = Math.max(10, Math.round(tuneNum('ntfMaxKeep', 40)));
        const dayLimit = Math.max(0, Math.round(tuneNum('ntfDayLimit', 7)));
        const cutoff = dayLimit > 0 ? now - dayLimit * 86_400_000 : 0;
        return [{ ...n, id: uid(), time: now, read: false }, ...list]
          .filter((x) => x.time >= cutoff)
          .slice(0, maxKeep);
      });
      /* mirror into the admin center so the manager sees it too */
      setAdmin((prev) => ({ ...prev, notifications: notifyNewBug(prev, n.title.fa, n.body.fa).notifications }));
      /* v102: بازخورد خبر تازه — با سکوت شبانهٔ اختیاری */
      const quiet = tuneBool('ntfQuietNight', false) && new Date().getHours() < 7;
      if (!quiet) {
        if (tuneBool('ntfSound', true)) {
          try { sfx.click(); } catch { /* صدا در دسترس نیست */ }
        }
        if (tuneBool('ntfVibrate', false)) {
          try { navigator.vibrate?.(30); } catch { /* پشتیبانی نمی‌شود */ }
        }
        if (tuneBool('ntfToastNew', true)) {
          try { showToastRef.current?.(n.title.fa, 'info'); } catch { /* توست اختیاری است */ }
        }
      }
    },
    [],
  );
  /* v41: ارجاع دیرهنگام نوتیف برای لایهٔ دوستان (پذیرش خودکار/درخواست ورودی) */
  pushNotifRef.current = pushNotif;

  /* ————— v92: نشست واقعی سرور — ورود تلگرامی با initData + همگام‌سازی دوره‌ای —————
     v96: اقتصاد سرور-محور — coins/xp فقط از دیتابیس واقعی سرور اعمال می‌شوند؛
     پیشرفت محلی با دلتا روی /api/economy به همان دیتابیس پُست می‌شود، پس حساب بازیکن
     روی همهٔ دستگاه‌ها و در پنل مدیریت یکی است و اهدای XP/گلد از پنل «درجا» روی کاربر می‌نشیند. */
  const bootedRef = useRef(false);
  const ecoArmedRef = useRef(false);
  const ecoRef = useRef({ coins: 0, xp: 0 });
  const bootVersionRef = useRef('');
  const applyServerMe = useCallback(
    (me: ApiMe, opts?: { fresh?: boolean }) => {
      try {
        if (me.name && opts?.fresh && me.name.trim()) {
          const nm = me.name.trim().slice(0, 14);
          setNameState(nm);
          saveName(nm);
          ensurePlayerHonors(nm);
        }
        if (me.photo) {
          setCustomAvatarState(me.photo);
          writeLS(AVC_KEY, me.photo);
        }
        /* امنیت: نقش فقط از توکن امضاشدهٔ سرور — ADMIN_ID همان مالک است */
        const adminVerified = me.role === 'admin';
        setServerVerified(adminVerified);
        setRoleState(adminVerified ? 'admin' : 'player');
        if (adminVerified) {
          setMyAdminName(admin.settings.adminName);
          saveAdminAccountName(admin.settings.adminName);
        }
        if (me.vip && me.vip.until > Date.now()) grantVip(me.name, 'سرور کلاب', 'admin');
        if (me.inventory?.length) {
          updateCosmetics((prev) => ({ ...prev, owned: [...new Set([...prev.owned, ...me.inventory])] }));
        }
        /* ————— v96: اقتصاد واقعی — سرور منبع حقیقت است —————
           مقدارهای دقیق دیتابیس (پس از اهدای ادمین، تأیید رسید، برد بازی‌ها) مستقیم
           روی پروفایل می‌نشیند؛ watcher هم‌گام‌سازی همین‌جا مسلح می‌شود تا هر تغییر
           محلی بعدی به‌صورت دلتا به سرور برگردد — بدون حلقه و بدون دو-شمارش. */
        const srvCoins = Math.max(0, Math.round(me.coins * 100) / 100);
        const srvXp = Math.max(0, Math.round(me.xp || 0));
        updateClub((c) => ({ ...c, coins: srvCoins, xp: srvXp }));
        markServerApply(srvCoins, srvXp);
        ecoRef.current = { coins: srvCoins, xp: srvXp };
        ecoArmedRef.current = true;
      } catch {
        /* هرگز نشست را نمی‌شکند */
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [admin.settings.adminName, updateClub, updateCosmetics],
  );

  /* ————— v96: watcher اقتصادی — هر تغییر واقعی محلی دلتا می‌شود و به دیتابیس سرور می‌رود —————
     برد بازی، صندوق، خرید استودیو، هدیهٔ سطح و … همه از این یک نقطهٔ واحد عبور می‌کنند؛
     اعمال‌های سرور با guard مصرف می‌شوند تا حلقهٔ بی‌پایان ساخته نشود. */
  useEffect(() => {
    if (!ecoArmedRef.current) return;
    const prev = ecoRef.current;
    const dCoins = Math.round((club.coins - prev.coins) * 100) / 100;
    const dXp = Math.round(club.xp - prev.xp);
    if (dCoins === 0 && dXp === 0) return;
    if (consumeServerGuard(club.coins, club.xp)) {
      ecoRef.current = { coins: club.coins, xp: club.xp };
      return;
    }
    ecoRef.current = { coins: club.coins, xp: club.xp };
    noteEconomyDelta({ coins: dCoins || undefined, xp: dXp || undefined });
  }, [club.coins, club.xp]);

  /* ————— v96: پاسخ flush اقتصادی — مقدارهای تأییدشدهٔ سرور همان‌جا اعمال می‌شود ————— */
  useEffect(() => {
    setEconomyAppliedHandler((me) => applyServerMe(me));
    return () => setEconomyAppliedHandler(null);
  }, [applyServerMe]);

  /* ————— v97: بازیابی خودکار نشست — بعد از ورود مجاز، SSE با توکن تازه دوباره وصل می‌شود ————— */
  useEffect(() => {
    setSessionRenewHandler(() => {
      setSessionReady(true);
      connectSSE(apiState.token, { force: true });
    });
    return () => setSessionRenewHandler(null);
  }, []);

  /* بوت واقعی: تشخیص سرور + ورود تلگرامی با initData امضاشده + v97: بازسازی خودکار نشست مهمان وب */
  useEffect(() => {
    if (decorative || bootedRef.current) return;
    bootedRef.current = true;
    injectTelegramSdk(); /* v92: تزریق غیرمسدودکنندهٔ SDK — بوت هرگز روی شبکه قفل نمی‌شود */
    try {
      /* v92: نقش قدیمیِ محلی پاک می‌شود — ادمین فقط با تأیید سرور */
      clearRole();
    } catch {
      /* noop */
    }
    (async () => {
      let isLive = false;
      try {
        isLive = await apiProbe();
      } catch {
        isLive = false;
      }
      setLive(isLive);
      const initData = telegramInitData();
      if (initData && isLive) {
        try {
          const res = await apiClient.authTelegram(initData);
          setApiToken(res.token);
          applyServerMe(res.me, { fresh: true });
          setSessionReady(true);
          if (screenRef.current === 'auth') {
            setPrevScreen('home');
            setScreen('home');
          }
        } catch {
          /* initData رد شد یا سرور توکن ربات ندارد — فرم ورود عادی می‌ماند */
        }
      } else if (isLive && !initData) {
        /* ————— v97: بازسازی خودکار نشست مهمان وب —————
           نام مهمان قبلی ذخیره شده؟ نشست سرور بی‌سروصدا با همان نام از نو ساخته
           می‌شود — حتی وقتی توکن قدیمی در حافظه مانده (منقضی/بی‌اعتبار). کاربر
           دیگر هیچ‌وقت بعد از هر ریلود فرم ورود را نمی‌بیند و هرگز با نشست مرده
           به «خطای بارگیری فهرست کاربران از سرور» نمی‌خورد. */
        const savedNm = savedLocalSessionName();
        if (savedNm) {
          try {
            const res = await apiClient.authLocal(savedNm);
            setApiToken(res.token);
            applyServerMe(res.me, { fresh: true });
            setSessionReady(true);
            if (screenRef.current === 'auth') {
              setPrevScreen('home');
              setScreen('home');
            }
          } catch {
            /* نام رد شد (فیلتر نام) — فرم ورود می‌ماند */
          }
        }
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ————— v96: همگام‌سازی زوا با سرور — SSE + پولینگ کمکی —————
     هر تغییر روی سرور (اهدای XP/گلد از پنل مدیریت، تأیید رسید، پیام چت، خرید …)
     با SSE بلافاصله به همین دستگاه push می‌شود و درجا اعمال می‌شود؛
     پولینگ ۸ ثانیه‌ای فقط تورِ اطمینان است و با برگشتن اتصال، پیشرفت آفلاین هم پُست می‌شود. */
  useEffect(() => {
    /* v96: کافیست نشست واقعی روی سرور داشته باشیم (تلگرام یا وب/مهمان) */
    if (decorative || !live || (!sessionReady && !apiState.token)) return;
    let stop = false;
    let inFlight = false;
    const pull = async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        const b = await apiClient.bootstrap();
        if (stop) return;
        /* v96: نسخهٔ سرور — اگر با نسخهٔ بوت فرق کند، ریلود اتوماتیک درجا */
        const srvVersion = String(b.version || '');
        if (!bootVersionRef.current) {
          bootVersionRef.current = srvVersion;
          noteBootVersion(srvVersion);
        } else if (noteServerVersion(srvVersion)) {
          try { window.location.reload(); } catch { /* noop */ }
          return;
        }
        noteServerRev(b.rev || 0);
        setServerUsers(b.users || []);
        if (b.mission) setMission(b.mission);
        /* v93: رجیستری آمار واقعی — لول/برد/دنبال‌کنندهٔ همه از سرور */
        setRealUsersIndex(b.users || []);
        /* v98: پیکربندی مدیریتی سرور → همهٔ دستگاه‌ها — کلیدهای خاموش/روشن (بازی‌های آفلاین،
           نوار کادر، فروشگاه، چت کلاب) از حقیقت سرور می‌آیند و درجا اعمال می‌شوند؛
           یعنی هر تغییری که مدیریت می‌دهد بدون رفرش روی دستگاه همهٔ بازیکنان می‌نشیند. */
        if (b.config) {
          const c = b.config;
          setAdmin((prev) => {
            const s = prev.settings;
            const next = {
              ...s,
              offlineGamesOff: c.offlineGamesOff === true,
              tickerEnabled: c.tickerEnabled !== false,
              storeEnabled: c.shopOpen !== false,
              clubChatEnabled: c.chatEnabled !== false,
              maintenance: c.maintenance === true,
              gameMaintenance: (() => { try { return JSON.parse(c.gameMaintenanceJson || '{}'); } catch { return s.gameMaintenance; } })(),
            };
            if (next.offlineGamesOff === s.offlineGamesOff && next.tickerEnabled === s.tickerEnabled && next.storeEnabled === s.storeEnabled && next.clubChatEnabled === s.clubChatEnabled && next.maintenance === s.maintenance && JSON.stringify(next.gameMaintenance) === JSON.stringify(s.gameMaintenance)) return prev;
            saveAdmin({ ...prev, settings: next });
            return { ...prev, settings: next };
          });
          /* ————— v102: ریست اعلان‌ها از پنل مدیریت — روی همهٔ دستگاه‌ها درجا —————
             notifResetAt → زنگ این دستگاه خالی می‌شود؛ welcomeNotifAt → اعلان نسخهٔ تازه
             دوباره می‌نشیند. هر دو با نشانگر محلی فقط یک‌بار اجرا می‌شوند. */
          const rst = Number(c.notifResetAt || 0);
          if (rst > 0 && rst > Number(readLS('bombclub-notif-reset-at', '0') || '0')) {
            writeLS('bombclub-notif-reset-at', String(rst));
            setNotifs([]);
          }
          const wcn = Number(c.welcomeNotifAt || 0);
          if (wcn > 0 && wcn > Number(readLS('bombclub-notif-welcome-at', '0') || '0')) {
            writeLS('bombclub-notif-welcome-at', String(wcn));
            const latest = latestVersionNotif();
            if (latest && tuneBool('ntfWelcomeOn', true)) {
              const maxKeep = Math.max(10, Math.round(tuneNum('ntfMaxKeep', 40)));
              setNotifs((list) => {
                const bare = list.filter((x) => x.id !== latest.id);
                return [{ ...latest, id: `${latest.id}-${wcn}`, time: Date.now(), read: false }, ...bare].slice(0, maxKeep);
              });
            }
          }
        }
        /* v93: دوستی و دنبال‌کردن واقعی از حقیقت سرور */
        syncBuddiesFromServer(b.buddies);
        setSocialFollowing((b.socialFollow?.following || []).map((f) => f.name));
        setOnline(b.online || 0);
        applyServerMe(b.me);
        syncTickerFromServer(b.ticker || []); /* v92: پیام‌های واقعی کادر از سرور */
        /* v96: با برگشتن اتصال، پیشرفت انباشتهٔ آفلاین به دیتابیس می‌رود */
        kickEconomyFlush();
      } catch {
        /* قطعی موقت — تیک بعدی/SSE دوباره */
      } finally {
        inFlight = false;
      }
    };
    void pull();
    const id = window.setInterval(() => void pull(), 8000);
    /* v96: push فوری SSE — هر تغییر دیتابیس سرور = هم‌گام‌سازی درجا */
    const unsub = subscribeSync(() => {
      if (!stop) void pull();
    });
    connectSSE(apiState.token);
    const onVis = () => {
      if (document.visibilityState === 'visible') void pull();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      stop = true;
      window.clearInterval(id);
      unsub();
      disconnectSSE();
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [live, sessionReady, applyServerMe]);

  const submitScore = useCallback(
    (game: 'hokm' | 'spades' | 'shelem' | 'backgammon' | 'football' | 'paintball', result: 'win' | 'loss' | 'draw', score: number) => {
      if (!live || !apiState.token) return;
      /* v96: رتبهٔ رده فقط همین‌جا ثبت می‌شود؛ سکه/XP پیشرفتِ واقعی با دلتای اقتصادی
         از watcher همگام‌سازی به دیتابیس سرور می‌رود — بدون دو-شمارش. */
      apiClient.submitScore(game, result, score).catch(() => { /* قطعی موقت — نتیجهٔ بعدی دوباره ثبت می‌شود */ });
    },
    [live],
  );
  const markAllRead = useCallback(() => {
    setNotifs((list) => list.map((n) => ({ ...n, read: true })));
    setAdmin((prev) => ({ ...prev, notifications: prev.notifications.map((n) => ({ ...n, read: true })) }));
  }, []);

  /* v102: باز کردن زنگ = همهٔ خبرها خوانده‌شده (کلید استودیو ntfAutoRead — پیش‌فرض روشن) */
  useEffect(() => {
    if (overlay !== 'notifications') return;
    if (!tuneBool('ntfAutoRead', true)) return;
    setNotifs((list) => (list.some((x) => !x.read) ? list.map((x) => ({ ...x, read: true })) : list));
  }, [overlay]);

  const clearScores = useCallback(() => setScores([]), []);

  /* ————— ارتقای سطح کلاب: ثبت رویداد در دفتر بازیکن ————— */
  const lastLevelRef = useRef(levelOf(club.xp).level);
  useEffect(() => {
    const lvl = levelOf(club.xp).level;
    if (lvl > lastLevelRef.current) {
      /* ————— v81 استودیو به‌روزرسانی: هدیهٔ بمب گلد ارتقای سطح + نوتیف ————— */
      const gift = 0; /* گلد فقط با خرید + مأموریت روزانه */
      if (gift > 0) {
        updateClub((c) => ({ ...c, coins: Math.round((c.coins + gift) * 100) / 100 }));
      }
      if (tuneBool('evtNotifLevel', true)) {
        pushNotif({
          icon: 'gift',
          title: { fa: `ارتقا به سطح ${lvl} کلاب!`, en: `Club level ${lvl} reached!` },
          body: {
            fa: gift > 0 ? `هدیهٔ مدیریت: ${gift} بمب گلد به کیف پول شما اضافه شد.` : 'با ادامهٔ بازی به سطح بالاتر برسید.',
            en: gift > 0 ? `Management gift: ${gift} BombGold was added to your wallet.` : 'Keep playing to reach the next level.',
          },
        });
      }
      setEventsState((prev) => {
        const next = recordEvent(prev, {
          kind: 'level',
          label: `ارتقا به سطح ${lvl} کلاب`,
          detail: gift > 0 ? `هدیهٔ ارتقا: ${gift} بمب گلد` : 'با ادامهٔ بازی، XP بیشتری بگیر',
        });
        saveEvents(next);
        return next;
      });
    }
    lastLevelRef.current = lvl;
  }, [club.xp]);

  /* ————— v81 استودیو به‌روزرسانی: پاداش زنجیرهٔ بازدید + گزارش هفتهٔ دفتر ————— */
  useEffect(() => {
    if (decorative) return;
    try {
      const today = new Date().toISOString().slice(0, 10);
      /* پاداش زنجیرهٔ بازدید — از سومین روز پیوسته، روزی یک‌بار */
      /* v82: هدیهٔ روزانهٔ ورود + انرژی روزانهٔ ViP — پیش‌فرض‌ها صفر یعنی بی‌تغییر */
      try {
        const dayKey = 'bombclub-daily-seed-day';
        const today2 = new Date().toISOString().slice(0, 10);
        const seedGold = Math.max(0, Math.round(tuneNum('ecoDailySeed', 0)));
        const vipGift = Math.max(0, Math.round(tuneNum('ecoHealthGift', 0)));
        if ((seedGold > 0 || vipGift > 0) && localStorage.getItem(dayKey) !== today2) {
          localStorage.setItem(dayKey, today2);
          if (seedGold > 0) updateClub((c) => ({ ...c, coins: Math.round((c.coins + seedGold) * 100) / 100 }));
          if (vipGift > 0 && isVip(name || '')) grantHealth(vipGift);
        }
      } catch { /* بی‌اهمیت */ }

      const bonus = Math.max(0, Math.round(tuneNum('evtStreakBonus', 0)));
      const streakRaw = JSON.parse(localStorage.getItem('bombclub-visit-streak') || '{}') as { last?: string; n?: number };
      const bkey = 'bombclub-streak-bonus-day';
      if (bonus > 0 && (streakRaw.n ?? 0) >= 3 && localStorage.getItem(bkey) !== today) {
        localStorage.setItem(bkey, today);
        updateClub((c) => ({ ...c, coins: Math.round((c.coins + bonus) * 100) / 100 }));
        pushNotif({
          icon: 'gift',
          title: { fa: 'پاداش روزهای پیوسته 🔥', en: 'Visit-streak bonus 🔥' },
          body: {
            fa: `${streakRaw.n ?? 0} روز پیوسته در باشگاه — ${bonus} بمب گلد هدیه گرفتید.`,
            en: `${streakRaw.n ?? 0} days in a row — a ${bonus} BombGold gift landed in your wallet.`,
          },
        });
      }
      /* گزارش هفته در دفتر رویدادها — هفته‌ای یک سطر خلاصهٔ واقعی */
      const week = Math.floor(Date.now() / 604_800_000);
      const dkey = 'bombclub-digest-week';
      if (tuneBool('evtDigest', true) && localStorage.getItem(dkey) !== String(week)) {
        localStorage.setItem(dkey, String(week));
        setEventsState((prev) => {
          const cut = Date.now() - 7 * 86_400_000;
          const week7 = prev.events.filter((e) => e.ts >= cut);
          const wins = week7.filter((e) => e.won === true).length;
          const losses = week7.filter((e) => e.won === false).length;
          const buys = week7.filter((e) => e.kind === 'shop').length;
          const chests = week7.filter((e) => e.kind === 'chest').length;
          const next = recordEvent(prev, {
            kind: 'reward',
            label: 'گزارش هفتهٔ کلاب',
            detail: `${wins} برد · ${losses} باخت · ${buys} خرید · ${chests} صندوقچه`,
          });
          saveEvents(next);
          return next;
        });
      }
    } catch {
      /* هرگز راه‌اندازی را نمی‌شکند */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sectionEnabled = useCallback(
    (id: string) => {
      if (role === 'admin') return true; /* مدیر از حالت تعمیر رد می‌شود */
      const s = admin.settings;
      /* master switch: every section off (حالت تعمیر کل سایت) */
      if (s.maintenance) return false;
      if (id === 'store') return s.storeEnabled;
      if (id === 'treasure') return s.treasureEnabled;
      /* per-section switches: true = خاموش (under maintenance) */
      return !s.gameMaintenance?.[id];
    },
    [admin, role],
  );

  const user: User = useMemo(
    () => ({
      username: name || 'مهمان بمب',
      email: '',
      firstName: '',
      lastName: '',
      dob: '',
      gender: '',
      nationality: '',
      contactEmail: '',
      phone: '',
      address: '',
    }),
    [name],
  );

  const transactions: Tx[] = useMemo(() => {
    const out: Tx[] = [];
    for (const d of club.deposits.slice(0, 10)) {
      out.push({
        id: d.id,
        type: 'deposit',
        amount: d.coinsAdded,
        method: d.currency === 'CARD' ? { fa: 'کارت‌به‌کارت', en: 'Card transfer' } : { fa: 'تتر (TRX)', en: 'USDT (TRX)' },
        date: d.ts,
        status: 'completed',
      });
    }
    for (const r of rewards.slice(0, 10)) {
      out.push({
        id: `rw-${r.ts}-${r.label}`,
        type: r.gold >= 0 ? 'bonus' : 'withdraw',
        amount: Math.abs(r.gold),
        method: { fa: r.label, en: r.label },
        date: r.ts,
        status: 'completed',
      });
    }
    return out.sort((a, b) => b.date - a.date);
  }, [club.deposits, rewards]);

  const avatar = customAvatar ? { img: customAvatar, hue: 0 } : AVATARS[Math.min(avatarIdx, AVATARS.length - 1)];

  const api: AppApi = {
    decorative,
    screen,
    prevScreen,
    navigate,
    back,
    overlay,
    /* v82: حداقل لول باز کردن فروشگاه — دروازهٔ واقعی روی باز شدن مودال فروشگاه */
    open: (o) => {
      if (o === 'store' && role !== 'admin' && !godOn()) { /* v89: چشم خدا بدون پرداختی و بدون گیت */
        const minLvl = Math.round(tuneNum('gateStoreMinLevel', 0));
        const lvl = levelOf(club.xp).level;
        if (minLvl > 0 && lvl < minLvl) {
          sfx.illegal();
          showToast(`فروشگاه ویژهٔ لول ${minLvl} به بالا است — سطح شما ${lvl}`, 'info');
          return;
        }
      }
      setOverlay(o);
    },
    close: () => setOverlay(null),
    gameId,
    openGame: (id) => {
      /* ————— v98: کلید خاموش/روشن بازی‌های آفلاین — دروازهٔ مرکزی همهٔ ورودی‌ها
         (صفحهٔ بازی‌ها، کارت‌های خانه، کشو و هر مسیر دیگر) — فقط ۶ بازی آفلاین؛
         رویدادها (تورنومنت/گنجینه) و مسیرهای آنلاین بی‌تأثیر می‌مانند ————— */
      if (admin.settings.offlineGamesOff === true && OFFLINE_GAME_GATE.has(id)) {
        sfx.illegal();
        showToast('بازی‌های آفلاین موقتاً خاموش است — برای بازی آنلاین به «بازی سریع آنلاین» بروید', 'info');
        return;
      }
      /* ————— v65: دروازهٔ اعتبار — افت اعتبار تا ۸۰ یعنی میوت خودکار + جلوگیری از شروع بازی ————— */
      if (admin.settings.creditGateEnabled !== false && tuneBool('gateCreditOpen', true) && role !== 'admin' && !godOn()) { /* v82: کلید استودیو · v89: چشم خدا */
        const cm = creditMuteFor(name || '');
        if (cm.active) {
          sfx.illegal();
          showToast(`اعتبار شما ${creditOf(name || '').score} است — شروع بازی تا ${creditMuteRemaining(cm.remainingMs)} محدود است`, 'error');
          return;
        }
      }
      sfx.click();
      setGameId(id);
      setOverlay('game');
    },
    clearGameId: () => setGameId(null),
    play,
    quickIntent,
    openQuick,
    clearQuickIntent,
    balance: club.coins,
    bonus: 0,
    changeBalance,
    addBonus,
    user,
    updateUser: (p) => {
      if (p.username !== undefined) setName(p.username);
    },
    avatar,
    avatarIdx,
    setAvatarIdx: (i) => {
      setCustomAvatarState(null);
      setAvatarIdxState(i);
      writeLS(AV_KEY, String(i));
      writeLS(AVC_KEY, '');
    },
    customAvatar,
    setCustomAvatar: (url) => {
      setCustomAvatarState(url);
      writeLS(AVC_KEY, url);
    },
    favorites,
    toggleFav: (id) =>
      setFavorites((f) => {
        const next = f.includes(id) ? f.filter((x) => x !== id) : [...f, id];
        writeLS(FAV_KEY, JSON.stringify(next));
        return next;
      }),
    notifications: notifs,
    pushNotif,
    markAllRead,
    transactions,
    toast,
    showToast,
    profileTab,
    setProfileTab,
    online,
    live,
    serverUsers,
    mission,
    submitScore,
    login: (nm) => {
      if (nm) setName(nm);
      /* v96: ورود وب/مهمان هم نشست سرور را آماده می‌کند — همگام‌سازی زنده (SSE + bootstrap +
         دلتای اقتصادی) برای همهٔ حساب‌های واقعی روشن می‌شود، نه فقط تلگرام */
      if (apiState.token) setSessionReady(true);
      setOverlay(null);
      setPrevScreen('home');
      setScreen('home');
      /* v52: دفتر نشست‌ها — ورود بازیکن یا مالک ثبت می‌شود */
      recordSession(nm ?? name, role === 'admin' ? 'owner' : 'telegram', role === 'admin' ? 'مالک کلاب' : 'بازیکن');
    },
    logout: () => {
      setOverlay(null);
      if (role === 'admin') {
        setRoleState('player');
        setMyAdminName('');
        clearRole();
      }
      /* v52: خروج هم در دفتر نشست‌ها ثبت می‌شود */
      recordSession(name, 'out', role === 'admin' ? 'مالک کلاب' : 'بازیکن');
      setScreen('auth');
    },
    club,
    updateClub,
    cosmetics,
    updateCosmetics,
    admin,
    updateAdmin,
    pushAdminConfig,
    tour,
    setTour,
    ticket,
    setTicket,
    treasure,
    setTreasure,
    fame,
    setFame,
    history,
    setHistory,
    scores,
    clearScores,
    name,
    setName,
    hokmLen,
    setHokmLen,
    mod,
    updateMod,
    muted,
    setMuted: setMutedBoth,
    rewards,
    setRewards: setRewardsState,
    setScores,
    role,
    isAdmin: role === 'admin',
    adminRole: role === 'admin' ? (serverVerified ? 'owner' : roleOfName(myAdminName, admin.settings.adminName, admin.accounts)) : null,
    myAdminName,
    signInAdmin,
    signOutAdmin,
    events,
    setEvents,
    sectionEnabled,
    tourRoundIntent,
    treasureTest,
    setTreasureTest,
    friends,
    setFriends,
    ...buddyStateApi,
    bans,
    setBans,
    myBan,
    openClubHub,
    hubTabRequest,
    clearHubTabRequest,
    dmIntent,
    openDm,
    clearDmIntent,
    health: healthState.health,
    healthLastTick: healthState.lastTick ?? Date.now(),
    grantHealth,
    spendHealth,
    requestTourRound: () => {
      setOverlay(null);
      const g = tour?.game;
      if (g) setGameId(g === 'fingersoccer' ? 'football' : (g as GameId));
      setTourRoundIntent((n) => n + 1);
      if (screenRef.current !== 'play') {
        setPrevScreen(screenRef.current);
        setScreen('play');
      }
    },
  };

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useApp() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useApp must be used inside <AppProvider>');
  return c;
}

/* re-export handy admin helpers used by the shell */
export { adminLog };
