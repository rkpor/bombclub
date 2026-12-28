import { StoreItem } from "./store";
import type { AdminRole } from "./access";

export type PlayerStatus = "active" | "muted" | "banned";
export type TxStatus = "pending" | "approved" | "rejected";
export type AdminNotifKind = "wallet" | "system" | "store" | "bug";
/** CARD = Toman card-to-card deposit · TRX = Tron crypto · MG = manual gold charge */
export type TxCurrency = "CARD" | "TRX" | "MG";

export interface AdminPlayer {
  id: string;
  name: string;
  level: number;
  /** v40: تجربهٔ انباشتهٔ بازیکن — لول از همین مقدار با levelOf مشتق می‌شود */
  xp: number;
  coins: number;
  wins: number;
  losses: number;
  status: PlayerStatus;
  lastSeen: number;
  joined: number;
  vip: boolean;
}

export interface AdminTx {
  id: string;
  player: string;
  currency: TxCurrency;
  /** paid amount: Toman for CARD, TRX for TRX, BombGold for MG */
  payAmount: number;
  coins: number;
  status: TxStatus;
  ts: number;
  hash: string;
  note?: string;
  /** true for deposits charged by the admin by hand */
  manual?: boolean;
}

export interface AdminNotif {
  id: string;
  kind: AdminNotifKind;
  title: string;
  body: string;
  ts: number;
  read: boolean;
}

export interface AdminLog {
  id: string;
  kind: "admin" | "wallet" | "player" | "chat" | "store" | "treasure";
  text: string;
  ts: number;
}

/** حساب مدیریتی که مالک از پنل «اعطای ادمینی» می‌سازد — با سطح دسترسی مشخص */
export interface AdminAccount {
  id: string;
  name: string;
  role: AdminRole;
  pass: string;
  grantedAt: number;
  grantedBy: string;
}

export interface AdminSettings {
  pin: string;
  maintenance: boolean;
  /** minimum top-up in Toman (applies to card-to-card) */
  minDepositToman: number;
  chatFilter: boolean;
  autoApproveTx: boolean;
  autoNotifications: boolean;
  soundNotifications: boolean;
  /* — kill-switches — */
  /** master switch for the cosmetic store */
  storeEnabled: boolean;
  /** master switch for the daily treasure path (مسیر گنجینه) */
  treasureEnabled: boolean;
  /* — chat auto-moderation — */
  autoMuteEnabled: boolean;
  autoMuteThreshold: number;
  /* — currency peg (BombGold = 25,000 Toman by default) — */
  bombGoldToman: number;
  trxToman: number;
  /* — the two top-up gateways — */
  cardNumber: string;
  cardHolder: string;
  cardBank: string;
  trxAddress: string;
  /* — حالت تعمیر تک‌به‌تک: هر بازی/بخش را می‌توان از پنل مدیریت خاموش کرد — */
  gameMaintenance: Record<string, boolean>;
  /* — حساب مدیر با دسترسی محدود (ورود مدیر از صفحهٔ ورود) — */
  /** نام کاربری حساب مالک — کنار این نام تیک بنفش نمایش داده می‌شود */
  adminName: string;
  /** گذرواژهٔ ورود مالک */
  adminPass: string;
  /** فهرست دستی الفاظ رکیک که مدیر در پنل وارد می‌کند */
  profanityWords: string[];
  /* ————— v33: کنترل چت کلاب ————— */
  /** چت زندهٔ کلاب (صفحهٔ باشگاه آنلاین) — خاموش/روشن */
  clubChatEnabled: boolean;
  /** رفتار با پیام رکیک: ماسک با «***» یا حذف کامل پیام */
  clubChatMode: "mask" | "block";
  /* ————— v33: قواعد بازی سریع ————— */
  /** ثانیه‌های انتظار برای پر شدن صف با بازیکن واقعی (۱۰–۶۰)، بعدش ربات می‌نشیند */
  quickBotFillSec: number;
  /** تعداد دست مسابقهٔ سریع: ۳ / ۵ / 0 یعنی مسابقهٔ کامل */
  quickHands: number;
  /** خاموش/روشن تک‌به‌تک بازی‌ها در بازی سریع */
  quickPerGame: Record<string, boolean>;
  /* ————— v33: سقف دنبال کردن دوستان ————— */
  maxFriends: number;
  /* ————— v33: اطلاعیهٔ کلاب — بنر دستور مدیر ————— */
  announce: { text: string; tone: "info" | "event" | "warn"; active: boolean };
  /* ————— v35: سیستم سلامت (انرژی) ————— */
  /** کلید خاموش/روشن کل سیستم سلامت */
  healthEnabled: boolean;
  /* ————— v65: سامانهٔ اعتبار بازیکن (Credit score) ————— */
  /** دروازهٔ اعتبار: اگر اعتبار تا ۸۰ یا پایین‌تر بیفتد، میوت خودکار و جلوگیری از شروع بازی */
  creditGateEnabled: boolean;
  /** پاداش ورود روزانهٔ اعتبار — روشن/خاموش */
  creditDailyEnabled: boolean;
  /** سلامت رایگان روزانه — هر روز تقویم، سلامت بازیکن تا این عدد پر می‌شود */
  healthDailyFree: number;
  /* v56 فیکس «میگه یک باتری کم شد ولی ۲ تا کم میشه»: دیگر هزینهٔ جداگانهٔ باخت آنلاین/آفلاین
     وجود ندارد — پایان هر مسابقه دقیقاً یک هزینه (healthCostFinish) از باتری کم می‌کند. */
  /** قیمت هر یک عدد سلامت در فروشگاه (بمب گلد) — قابل تغییر توسط مدیر */
  healthUnitPrice: number;
  /* ————— v55: باتری شارژ — تایمر پر شدن واحد + هزینهٔ پایان مسابقه ————— */
  /** بازهٔ پر شدن هر واحد باتری (دقیقه، ۱۰ تا ۱۸۰ — پیش‌فرض ۴۵) */
  healthRefillMin: number;
  /** هزینهٔ پایان هر مسابقه (برد/باخت/مساوی) — پیش‌فرض ۱ واحد، ۰ یعنی خاموش */
  healthCostFinish: number;
  /** شانس جایزهٔ شانس آفلاین: ٪ بردن یک شارژ به‌جای بمب گلد (۰ تا ۱۰۰ — پیش‌فرض ۲۵) */
  offlineChargeChance: number;
  /* ————— v55: مدیریت فروشگاه — خاموش/روشن هر دستهٔ فروشگاه ————— */
  /** دسته‌های فروشگاه که مدیر بسته است (کلید = kind فروشگاه؛ غایب = باز) */
  storeKindOff: Record<string, boolean>;
  /* ————— v35: تخفیف سراسری فروشگاه (٪ ۰ تا ۹۰) ————— */
  storeDiscountPct: number;
  /* ————— v44: سامانهٔ رپ (Rank Points) — نرخ رپ هر برد ————— */
  /** رپ هر برد آفلاین */
  rapPerWinOffline: number;
  /** رپ هر برد آنلاین */
  rapPerWinOnline: number;
  /* ————— v44: موتور ضد تقلب ————— */
  antiCheatEnabled: boolean;
  /* ————— v44: محافظ ضد حمله (ضد DDoS) ————— */
  antiDdosEnabled: boolean;
  /** سقف کنش در هر پنجرهٔ ۱۰ ثانیه‌ای (پیام چت/ری‌اکشن) */
  antiDdosMaxPer10s: number;
  /** طول کول‌داون پس از هر موج حمله (ثانیه) */
  antiDdosCooldownSec: number;
  /* ————— v44: سامانهٔ ضد کپی ————— */
  antiCopyEnabled: boolean;
  /* ————— v47: چت GM — نام نمایشی سه عنوان کادر (Owner/GM/Operator) ————— */
  gmNameOwner: string;
  gmNameGm: string;
  gmNameOperator: string;
  /* ————— v51: مدیریت میزها — شروع میزها از مرکز مدیریت ————— */
  /** باز/بسته بودن میزهای هر بازی در لابی باشگاه (کلید = hokm/shelem/spades/backgammon/football؛ غایب = باز) */
  tablesOpen: Record<string, boolean>;
  /** زمان‌بندی شروع میزها — تا ساعت تعیین‌شده، ساخت و ورود میز در لابی بسته است */
  tablesScheduleEnabled: boolean;
  /** ساعت شروع میزها (HH:MM) */
  tablesStartTime: string;
  /** میز رسمی VIP باشگاه در لابی — فقط بازیکنان سطح ۵۰ به بالا */
  vipTableEnabled: boolean;
  /* ————— v82: سامانهٔ حساب ViP — فقط ادمین اعطا می‌کند؛ خرید از فروشگاه با کلید ادمین ————— */
  /** گیت «خرید VIP از فروشگاه» — باز/بسته از پنل مدیریت؛ اعطای مستقیم همیشه باز است */
  vipShopOpen: boolean;
  /** قیمت اکانت VIP بر حسب بمب گلد — پنل مدیریت می‌تواند عوض کند */
  vipPrice: number;
  /** نمایش رنک و آیکون‌های ویژهٔ VIP در پروفایل — از پنل مدیریت */
  vipProfileShow: boolean;
  /** باز/بستهٔ هر قلم فروشگاه ویژهٔ ViP (کلید = vipx-*) */
  vipShopItemOff: Record<string, boolean>;
  /* ————— v52: قلعهٔ امنیت — قفل خودکار نشست مدیریت ————— */
  /** قفل خودکار پنل پس از N دقیقه بی‌کاری — 0 یعنی خاموش */
  idleLockMin: number;
  /* ————— v61: رویداد دوبرابر — ×۲ XP/رنک/گلد با مهلت زمانی ————— */
  /** رویداد جاری: کدام پاداش دوبرابر می‌شود و تا کی */
  event2x: { on: boolean; xp: boolean; rank: boolean; gold: boolean; until: number };
  /* ————— v89: نوار پیام ناظران و مدیران ————— */
  /** کلید خاموش/روشن کل نوار حرکتی بالای صفحه‌ها */
  tickerEnabled: boolean;
}

/** the toggleable sections of the club (حالت تعمیر بخش‌ها) */
export const SECTIONS_FA: Record<string, string> = {
  hokm: "حکم کلاسیک",
  shelem: "شلم حرفه‌ای",
  spades: "حکم اسپیک",
  backgammon: "تخته نرد حرفه‌ای",
  fingersoccer: "فوتبال انگشتی",
  paintball: "پینت‌بال",
  online: "باشگاه آنلاین (میز و کد)",
  tournament: "تورنومنت",
  treasure: "مسیر گنجینهٔ روزانه",
  store: "فروشگاه اقلام ظاهری",
};

export interface AdminState {
  players: AdminPlayer[];
  txs: AdminTx[];
  notifications: AdminNotif[];
  logs: AdminLog[];
  settings: AdminSettings;
  /** admin-set prices for every store item (id → BombGold); falls back to the catalog default */
  storePrices: Record<string, number>;
  /** حساب‌های مدیریتی اعطاشده از پنل «اعطای ادمینی» — مالک در settings.adminName است */
  accounts: AdminAccount[];
}

const KEY = "bombclub-admin-v1";
const now = Date.now();

const seedPlayers: AdminPlayer[] = [
  { id: "u1", name: "Amir_77", level: 11, xp: 2600, coins: 48.5, wins: 142, losses: 96, status: "active", lastSeen: now - 120000, joined: now - 86400000 * 80, vip: true },
  { id: "u2", name: "Sara.Queen", level: 9, xp: 2120, coins: 21.8, wins: 88, losses: 71, status: "active", lastSeen: now - 400000, joined: now - 86400000 * 52, vip: false },
  { id: "u3", name: "RezaKing", level: 14, xp: 3360, coins: 129, wins: 310, losses: 180, status: "active", lastSeen: now - 60000, joined: now - 86400000 * 120, vip: true },
  { id: "u4", name: "Niloofar", level: 6, xp: 1290, coins: 7.2, wins: 39, losses: 44, status: "muted", lastSeen: now - 3600000, joined: now - 86400000 * 25, vip: false },
  { id: "u5", name: "Parsa_Pro", level: 17, xp: 4030, coins: 342, wins: 512, losses: 209, status: "active", lastSeen: now - 20000, joined: now - 86400000 * 190, vip: true },
  { id: "u7", name: "مدیر بمب", level: 20, xp: 4870, coins: 999, wins: 640, losses: 210, status: "active", lastSeen: now - 5000, joined: now - 86400000 * 365, vip: true },
  { id: "u6", name: "Kian_021", level: 5, xp: 1140, coins: 3.1, wins: 22, losses: 31, status: "banned", lastSeen: now - 86400000 * 2, joined: now - 86400000 * 14, vip: false },
];

const seedTxs: AdminTx[] = [
  { id: "tx-1", player: "Amir_77", currency: "CARD", payAmount: 3000000, coins: 120, status: "pending", ts: now - 900000, hash: "کارت‌به‌کارت" },
  { id: "tx-2", player: "Sara.Queen", currency: "TRX", payAmount: 36, coins: 120.9, status: "pending", ts: now - 1500000, hash: "0xa23d…91c0" },
  { id: "tx-3", player: "Parsa_Pro", currency: "TRX", payAmount: 179, coins: 601.4, status: "approved", ts: now - 9200000, hash: "0x77bc…3f11" },
  { id: "tx-5", player: "RezaKing", currency: "MG", payAmount: 45, coins: 45, status: "approved", ts: now - 6400000, hash: "manual", note: "شارژ دستی پس از تماس پشتیبانی", manual: true },
];

const seedNotifs: AdminNotif[] = [
  {
    id: "n2",
    kind: "system",
    title: "فروشگاه BombClub افتتاح شد",
    body: "میزهای کارتی، زمینه، مهرها و تاس‌های سه‌بعدی — با بمب گلد خرید کنید",
    ts: now - 3600000,
    read: false,
  },
  {
    id: "n3",
    kind: "system",
    title: "مسیر گنجینهٔ روزانه فعال شد",
    body: "با ادامهٔ بازی، صندوق‌های برنزی تا افسانه‌ای را باز کن — جوایز: تاس و زمینهٔ فروشگاه",
    ts: now - 3400000,
    read: false,
  },
];

const seedSettings: AdminSettings = {
  pin: "1979",
  maintenance: false,
  minDepositToman: 100000,
  chatFilter: true,
  autoApproveTx: false,
  autoNotifications: true,
  soundNotifications: true,
  storeEnabled: true,
  treasureEnabled: true,
  autoMuteEnabled: true,
  autoMuteThreshold: 3,
  bombGoldToman: 25000,
  trxToman: 84000,
  cardNumber: "6037-9975-1234-5678",
  cardHolder: "باشگاه بازی بمب",
  cardBank: "بانک ملی ایران",
  trxAddress: "TBombClub9xK4pL2wN7cYf5bHj3dMeTRX99",
  gameMaintenance: {},
  adminName: "مدیر بمب",
  adminPass: "bomb1979",
  profanityWords: [],
  clubChatEnabled: true,
  clubChatMode: "mask",
  quickBotFillSec: 25,
  quickHands: 3,
  quickPerGame: {},
  maxFriends: 20,
  announce: { text: "", tone: "info", active: false },
  healthEnabled: true,
  healthDailyFree: 10,
  /* v65: سامانهٔ اعتبار — پیش‌فرض‌ها */
  creditGateEnabled: true,
  creditDailyEnabled: true,
  healthUnitPrice: 0.5,
  /* v55: باتری شارژ + هزینهٔ پایان مسابقه + جایزهٔ شانس آفلاین — پیش‌فرض‌ها */
  healthRefillMin: 45,
  healthCostFinish: 1,
  offlineChargeChance: 25,
  /* v55: مدیریت فروشگاه — همهٔ دسته‌ها باز */
  storeKindOff: {},
  storeDiscountPct: 0,
  rapPerWinOffline: 10,
  rapPerWinOnline: 25,
  antiCheatEnabled: true,
  antiDdosEnabled: true,
  antiDdosMaxPer10s: 8,
  antiDdosCooldownSec: 30,
  antiCopyEnabled: true,
  gmNameOwner: "Owner",
  gmNameGm: "GM",
  gmNameOperator: "Operator",
  /* v51: مدیریت میزها — پیش‌فرض همهٔ میزها باز، بدون زمان‌بندی، VIP خاموش */
  tablesOpen: {},
  tablesScheduleEnabled: false,
  tablesStartTime: "21:00",
  vipTableEnabled: false,
  /* v82: سامانهٔ ViP — خرید از فروشگاه باز، قیمت پایه ۲۵۰ بمب گلد، پروفایل VIP روشن */
  vipShopOpen: true,
  vipPrice: 250,
  vipProfileShow: true,
  vipShopItemOff: {},
  /* v52: قفل خودکار نشست مدیریت — پیش‌فرض خاموش */
  idleLockMin: 0,
  /* v61: رویداد دوبرابر — پیش‌فرض خاموش */
  event2x: { on: false, xp: true, rank: true, gold: true, until: 0 },
  /* v89: نوار پیام ناظران و مدیران — کلید خاموش/روشن کل نوار حرکتی */
  tickerEnabled: true,
};

const seedStorePrices: Record<string, number> = {};

const seedAccounts: AdminAccount[] = [
  {
    id: "acc-1",
    name: "Parsa_Pro",
    role: "manager",
    pass: "parsa-mg",
    grantedAt: now - 86400000 * 6,
    grantedBy: "مدیر بمب",
  },
  {
    id: "acc-2",
    name: "Amir_77",
    role: "moderator",
    pass: "amir-mod",
    grantedAt: now - 86400000 * 3,
    grantedBy: "مدیر بمب",
  },
];

export const initialAdminState = (): AdminState => ({
  players: seedPlayers.map((p) => ({ ...p })),
  txs: seedTxs.map((t) => ({ ...t })),
  notifications: seedNotifs.map((n) => ({ ...n })),
  logs: [
    { id: "l2", kind: "wallet", text: "درخواست شارژ کارت‌به‌کارت ۳٬۰۰۰٬۰۰۰ تومانی از Amir_77 در انتظار تأیید", ts: now - 900000 },
    { id: "l3", kind: "admin", text: "ورود مدیر سامانه با موفقیت انجام شد", ts: now - 1200000 },
  ],
  settings: { ...seedSettings },
  storePrices: { ...seedStorePrices },
  accounts: seedAccounts.map((a) => ({ ...a })),
});

export function loadAdmin(): AdminState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return initialAdminState();
    const p = JSON.parse(raw) as Partial<AdminState>;
    const base = initialAdminState();
    const sp = p.storePrices && typeof p.storePrices === "object"
      ? Object.fromEntries(
          Object.entries(p.storePrices).filter(([, v]) => typeof v === "number" && Number.isFinite(v) && v >= 0)
        )
      : {};
    const settings = { ...base.settings, ...(p.settings ?? {}) } as AdminSettings;
    // migration: an old build stored minDeposit in USDT (small value) → reset it to the Toman default
    if (!settings.minDepositToman || settings.minDepositToman < 10000) settings.minDepositToman = base.settings.minDepositToman;
    if (!settings.gameMaintenance || typeof settings.gameMaintenance !== "object") settings.gameMaintenance = { ...base.settings.gameMaintenance };
    settings.gameMaintenance = Object.fromEntries(
      Object.entries(settings.gameMaintenance).filter(([k, v]) => typeof v === "boolean" && k !== "wheel")
    );
    /* حساب مدیر: مقادیر پیش‌فرض اگر ذخیرهٔ قدیمی فاقد آن بود */
    if (!settings.adminName || typeof settings.adminName !== "string") settings.adminName = base.settings.adminName;
    if (!settings.adminPass || typeof settings.adminPass !== "string") settings.adminPass = base.settings.adminPass;
    /* v30: فیلتر دستی الفاظ رکیک */
    if (!Array.isArray(settings.profanityWords)) settings.profanityWords = [];
    settings.profanityWords = settings.profanityWords.filter((w): w is string => typeof w === "string" && w.trim().length > 0).slice(0, 120).map((w) => w.trim());
    /* v33: کنترل چت کلاب + قواعد بازی سریع + سقف دوستان + اطلاعیه */
    if (typeof settings.clubChatEnabled !== "boolean") settings.clubChatEnabled = base.settings.clubChatEnabled;
    if (settings.clubChatMode !== "mask" && settings.clubChatMode !== "block") settings.clubChatMode = "mask";
    if (!(settings.quickBotFillSec >= 5 && settings.quickBotFillSec <= 120)) settings.quickBotFillSec = base.settings.quickBotFillSec;
    if (![0, 3, 5].includes(settings.quickHands)) settings.quickHands = base.settings.quickHands;
    if (!settings.quickPerGame || typeof settings.quickPerGame !== "object") settings.quickPerGame = {};
    settings.quickPerGame = Object.fromEntries(
      Object.entries(settings.quickPerGame).filter(([, v]) => typeof v === "boolean")
    );
    if (!(settings.maxFriends >= 3 && settings.maxFriends <= 100)) settings.maxFriends = base.settings.maxFriends;
    if (!settings.announce || typeof settings.announce !== "object") settings.announce = { ...base.settings.announce };
    else {
      settings.announce = {
        text: typeof settings.announce.text === "string" ? settings.announce.text.slice(0, 200) : "",
        tone: settings.announce.tone === "event" || settings.announce.tone === "warn" ? settings.announce.tone : "info",
        active: !!settings.announce.active,
      };
    }
    /* v35: سیستم سلامت + تخفیف فروشگاه — ذخیرهٔ قدیمی فاقد آن است */
    if (typeof settings.healthEnabled !== "boolean") settings.healthEnabled = base.settings.healthEnabled;
    /* v65: سامانهٔ اعتبار — ذخیرهٔ قدیمی فاقد آن است */
    if (typeof settings.creditGateEnabled !== "boolean") settings.creditGateEnabled = base.settings.creditGateEnabled;
    if (typeof settings.creditDailyEnabled !== "boolean") settings.creditDailyEnabled = base.settings.creditDailyEnabled;
    if (!(settings.healthDailyFree >= 0 && settings.healthDailyFree <= 50)) settings.healthDailyFree = base.settings.healthDailyFree;
    if (!(settings.healthUnitPrice >= 0 && settings.healthUnitPrice <= 1000)) settings.healthUnitPrice = base.settings.healthUnitPrice;
    settings.healthUnitPrice = Math.round(settings.healthUnitPrice * 100) / 100;
    /* v55: باتری شارژ — تایمر + هزینهٔ پایان + شانس جایزهٔ شانس — ذخیرهٔ قدیمی فاقد آن است */
    if (!(settings.healthRefillMin >= 10 && settings.healthRefillMin <= 180)) settings.healthRefillMin = base.settings.healthRefillMin;
    settings.healthRefillMin = Math.round(settings.healthRefillMin);
    if (!(settings.healthCostFinish >= 0 && settings.healthCostFinish <= 20)) settings.healthCostFinish = base.settings.healthCostFinish;
    if (!(settings.offlineChargeChance >= 0 && settings.offlineChargeChance <= 100)) settings.offlineChargeChance = base.settings.offlineChargeChance;
    settings.offlineChargeChance = Math.round(settings.offlineChargeChance);
    /* v55: مدیریت فروشگاه — دسته‌های بسته‌شده */
    if (!settings.storeKindOff || typeof settings.storeKindOff !== "object") settings.storeKindOff = {};
    settings.storeKindOff = Object.fromEntries(
      Object.entries(settings.storeKindOff).filter(([, v]) => typeof v === "boolean"),
    );
    if (!(settings.storeDiscountPct >= 0 && settings.storeDiscountPct <= 90)) settings.storeDiscountPct = base.settings.storeDiscountPct;
    settings.storeDiscountPct = Math.round(settings.storeDiscountPct);
    /* v44: رپ + ضد تقلب + ضد حمله + ضد کپی — ذخیرهٔ قدیمی فاقد آن است */
    if (!(settings.rapPerWinOffline >= 0 && settings.rapPerWinOffline <= 500)) settings.rapPerWinOffline = base.settings.rapPerWinOffline;
    if (!(settings.rapPerWinOnline >= 0 && settings.rapPerWinOnline <= 500)) settings.rapPerWinOnline = base.settings.rapPerWinOnline;
    settings.rapPerWinOffline = Math.round(settings.rapPerWinOffline);
    settings.rapPerWinOnline = Math.round(settings.rapPerWinOnline);
    if (typeof settings.antiCheatEnabled !== "boolean") settings.antiCheatEnabled = base.settings.antiCheatEnabled;
    if (typeof settings.antiDdosEnabled !== "boolean") settings.antiDdosEnabled = base.settings.antiDdosEnabled;
    if (!(settings.antiDdosMaxPer10s >= 3 && settings.antiDdosMaxPer10s <= 60)) settings.antiDdosMaxPer10s = base.settings.antiDdosMaxPer10s;
    if (!(settings.antiDdosCooldownSec >= 5 && settings.antiDdosCooldownSec <= 600)) settings.antiDdosCooldownSec = base.settings.antiDdosCooldownSec;
    if (typeof settings.antiCopyEnabled !== "boolean") settings.antiCopyEnabled = base.settings.antiCopyEnabled;
    /* v47: چت GM — نام‌های نمایشی کادر؛ خالی/خراب → پیش‌فرض Owner/GM/Operator */
    const gmNameFix = (v: unknown, fb: string) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 24) : fb);
    settings.gmNameOwner = gmNameFix(settings.gmNameOwner, base.settings.gmNameOwner);
    settings.gmNameGm = gmNameFix(settings.gmNameGm, base.settings.gmNameGm);
    settings.gmNameOperator = gmNameFix(settings.gmNameOperator, base.settings.gmNameOperator);
    /* v51: مدیریت میزها — ذخیرهٔ قدیمی فاقد آن است */
    if (!settings.tablesOpen || typeof settings.tablesOpen !== "object") settings.tablesOpen = {};
    settings.tablesOpen = Object.fromEntries(
      Object.entries(settings.tablesOpen).filter(([, v]) => typeof v === "boolean")
    );
    if (typeof settings.tablesScheduleEnabled !== "boolean") settings.tablesScheduleEnabled = base.settings.tablesScheduleEnabled;
    if (!/^\d{1,2}:\d{2}$/.test(settings.tablesStartTime ?? "")) settings.tablesStartTime = base.settings.tablesStartTime;
    if (typeof settings.vipTableEnabled !== "boolean") settings.vipTableEnabled = base.settings.vipTableEnabled;
    /* v82: سامانهٔ ViP — مهاجرت ذخیرهٔ قدیمی */
    if (typeof settings.vipShopOpen !== "boolean") settings.vipShopOpen = base.settings.vipShopOpen;
    if (typeof settings.vipPrice !== "number" || !isFinite(settings.vipPrice)) settings.vipPrice = base.settings.vipPrice;
    settings.vipPrice = Math.max(0, Math.min(9999, Math.round(settings.vipPrice)));
    if (typeof settings.vipProfileShow !== "boolean") settings.vipProfileShow = base.settings.vipProfileShow;
    if (!settings.vipShopItemOff || typeof settings.vipShopItemOff !== "object") settings.vipShopItemOff = {};
    settings.vipShopItemOff = Object.fromEntries(
      Object.entries(settings.vipShopItemOff).filter(([, v]) => typeof v === "boolean"),
    );
    /* v52: قفل خودکار — عدد صحیح 0 تا 60 */
    if (typeof settings.idleLockMin !== "number" || !isFinite(settings.idleLockMin)) settings.idleLockMin = base.settings.idleLockMin;
    settings.idleLockMin = Math.max(0, Math.min(60, Math.round(settings.idleLockMin)));
    /* v61: رویداد دوبرابر — ساختار صحیح و مهلت معتبر */
    if (!settings.event2x || typeof settings.event2x !== "object") settings.event2x = { ...base.settings.event2x };
    else {
      const e = settings.event2x;
      settings.event2x = {
        on: !!e.on && typeof e.until === "number" && isFinite(e.until) && e.until > Date.now(),
        xp: !!e.xp,
        rank: !!e.rank,
        gold: !!e.gold,
        until: typeof e.until === "number" && isFinite(e.until) ? e.until : 0,
      };
    }
    /* حساب‌های اعطایی (اعطای ادمینی): ذخیرهٔ قدیمی فاقد آن است */
    const accounts = Array.isArray(p.accounts)
      ? p.accounts.filter(
          (a): a is AdminAccount =>
            !!a && typeof a === "object" && typeof a.name === "string" && typeof a.pass === "string" && !!a.role,
        )
      : base.accounts;
    return {
      /* v40: مهاجرت XP — ذخیرهٔ قدیمی فاقد xp است؛ از لول ذخیره‌شده مشتق می‌شود */
      players: Array.isArray(p.players)
        ? p.players.map((pl: AdminPlayer) => ({
            ...pl,
            xp: pl && typeof pl.xp === "number" && isFinite(pl.xp) && pl.xp >= 0
              ? Math.round(pl.xp)
              : Math.max(0, ((pl?.level ?? 1) - 1) * 250),
          }))
        : base.players,
      txs: Array.isArray(p.txs) ? p.txs : base.txs,
      notifications: Array.isArray(p.notifications) ? p.notifications : base.notifications,
      logs: Array.isArray(p.logs) ? p.logs : base.logs,
      settings,
      storePrices: sp,
      accounts,
    };
  } catch {
    return initialAdminState();
  }
}

export function saveAdmin(s: AdminState) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* noop */
  }
}

/** the price a player actually pays: admin override first, catalog default second */
export const storePriceOf = (item: StoreItem, prices?: Record<string, number>): number => {
  const v = prices?.[item.id];
  if (typeof v === "number" && Number.isFinite(v) && v >= 0) return Math.round(v * 100) / 100;
  return item.price;
};

/** v35: the counter price after the store-wide discount (٪ ۰ تا ۹۰ از پنل مدیریت) */
export const discountedPrice = (base: number, pct: number): number =>
  pct > 0 ? Math.round(base * (100 - Math.min(90, Math.round(pct)))) / 100 : base;

/* v82: ماندگاری لاگ مدیریت از استودیو — پیش‌فرض همان ۸۰ رکورد */
function logKeep(): number {
  try {
    const parsed = JSON.parse(localStorage.getItem("bombclub-tune-v82") || "{}") as { secLogKeep?: number };
    const v = Number(parsed.secLogKeep);
    return Number.isFinite(v) && v >= 20 ? Math.min(200, Math.round(v)) : 80;
  } catch {
    return 80;
  }
}

export const adminLog = (s: AdminState, kind: AdminLog["kind"], text: string): AdminState => ({
  ...s,
  logs: [{ id: `l-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, kind, text, ts: Date.now() }, ...s.logs].slice(0, logKeep()), /* v82: ماندگاری از استودیو */
});

/** unread count across every kind (announcements + bug inbox) */
export const unreadNotifications = (s: AdminState) => s.notifications.filter((n) => !n.read).length;

/**
 * A player-submitted bug report lands directly in the admin's notification
 * inbox (with a log entry), so مدیریت آن را بلافاصله می‌بیند.
 */
export function notifyNewBug(s: AdminState, title: string, body: string): AdminState {
  return adminLog(
    {
      ...s,
      notifications: [
        {
          id: `n-bug-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          kind: "bug" as const,
          title,
          body,
          ts: Date.now(),
          read: false,
        },
        ...s.notifications,
      ].slice(0, 40),
    },
    "player",
    `گزارش باگ جدید از بازیکن: ${title}`
  );
}

/** آیا این بازیکن حساب مدیریتی دارد؟ (تیک بنفش + چیپ سطح) */
export const accountOf = (s: AdminState, name: string): AdminAccount | undefined =>
  s.accounts.find((a) => a.name === name);

/** اعطای ادمینی: ساخت حساب مدیریتی جدید با سطح مشخص */
export function grantAdmin(
  s: AdminState,
  name: string,
  role: AdminRole,
  pass: string,
  grantedBy: string,
): { state: AdminState; account: AdminAccount } {
  const account: AdminAccount = {
    id: `acc-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    name,
    role,
    pass,
    grantedAt: Date.now(),
    grantedBy,
  };
  const next = adminLog(
    { ...s, accounts: [account, ...s.accounts.filter((a) => a.name !== name)] },
    "admin",
    `اعطای ادمینی: ${name} با سطح «${role === "manager" ? "مدیر ارشد" : role === "moderator" ? "ناظر" : "صندوق‌دار"}» توسط ${grantedBy} افزوده شد`,
  );
  return { state: next, account };
}

/** لغو دسترسی یک حساب مدیریتی */
export function revokeAdmin(s: AdminState, id: string): AdminState {
  const a = s.accounts.find((x) => x.id === id);
  return adminLog(
    { ...s, accounts: s.accounts.filter((x) => x.id !== id) },
    "admin",
    `دسترسی مدیریتی ${a?.name ?? id} لغو شد`,
  );
}

/** تغییر سطح یا گذرواژهٔ یک حساب اعطایی */
export function updateAdminAccount(s: AdminState, id: string, patch: Partial<Pick<AdminAccount, "role" | "pass">>): AdminState {
  const a = s.accounts.find((x) => x.id === id);
  return adminLog(
    { ...s, accounts: s.accounts.map((x) => (x.id !== id ? x : { ...x, ...patch })) },
    "admin",
    `حساب مدیریتی ${a?.name ?? id} به‌روزرسانی شد${patch.role ? ` — سطح جدید: ${patch.role === "manager" ? "مدیر ارشد" : patch.role === "moderator" ? "ناظر" : "صندوق‌دار"}` : ""}`,
  );
}

export function adminStats(s: AdminState) {
  const approved = s.txs.filter((t) => t.status === "approved");
  const revenueCoins = approved.reduce((sum, t) => sum + t.coins, 0);
  const active = s.players.filter((p) => p.status === "active").length;
  const pending = s.txs.filter((t) => t.status === "pending").length;
  const banned = s.players.filter((p) => p.status === "banned").length;
  const manual = s.txs.filter((t) => t.manual && t.status === "approved").length;
  const playersGold = Math.round(s.players.reduce((sum, p) => sum + p.coins, 0) * 100) / 100;
  return { revenueCoins, active, pending, banned, manual, playersGold };
}
