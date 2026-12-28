/* ————————————————— BombClub Store —————————————————
   Professional cosmetic catalog: card tables (میز بازی کارتی),
   room backgrounds (زمینه) and backgammon checkers (مهرهای تخته).
   Everything is priced in BombGold (کاتالوگ از 3.5 بمب گلد تا 45 بمب گلد) and persisted locally.
—————————————————————————————————————————————————— */

import { TableTheme } from "./club";
import { FRAMES, FRAME_RARITY_FA, FRAME_RARITY_EN, type FrameRarity } from "./honors";
import { AVATAR_FRAMES } from "./frames"; /* v78: قاب‌های آواتار داخل فروشگاه */

/** v59 · v76 · v78: انواع اقلام ظاهری — v78: «frame» (قاب اسم) دوباره دستهٔ فروشگاه شد
 *  و «avaframe» (قاب دور عکس پروفایل) هم با دو قاب موج و قهرمانی به فروشگاه آمد */
export type StoreKind = "table" | "background" | "checkers" | "dice" | "board" | "health" | "deck" | "pack" | "frame" | "avaframe" | "vip";

export type BgTheme = "walnut" | "midnight" | "desert" | "royal" | "emerald";
export type CheckerTheme = "ivory" | "onyx" | "crystal" | "pharaoh" | "neon" | "walnutwood";
export type DiceTheme =
  | "classic" | "onyx" | "ruby" | "lumen" | "ivory" | "marble-noir" | "marble-pearl"
  | "forest" | "cedar" | "porcelain" | "crown" | "dragon" | "cyber" | "aurum";
/* ————— v34: زمینه‌های اختصاصی تخته نرد — قاب طلایی قاره‌ای مطابق تصویر مرجع ————— */
export type BoardTheme = "walnut" | "emerald" | "sapphire" | "obsidian" | "ruby" | "royal";
export const BOARD_THEMES: BoardTheme[] = ["walnut", "emerald", "sapphire", "obsidian", "ruby", "royal"];

/* ————— v51: دک‌های پاسور — پوستهٔ کارت‌های بازی‌های حکم/شلم/اسپیک —————
   هر دک ظاهر کامل روی و پشت کارت‌ها را در کل باشگاه عوض می‌کند:
   classic = دک پایهٔ باشگاه · grunwald = شوالیه‌های گرونوالد ۱۴۱۰ (کرم و یاقوتی)
   crimsonheart = قلب سرخ گوتیک (مخمل مشکی و پیک سرخ) · noirclubs = شب گوتیک (زغالی و شمشاد نئون) */
export type DeckTheme = "classic" | "grunwald" | "crimsonheart" | "noirclubs";
export const DECK_THEMES: DeckTheme[] = ["classic", "grunwald", "crimsonheart", "noirclubs"];

export interface StoreItem {
  id: string;
  kind: StoreKind;
  name: string;
  desc: string;
  price: number;              // BombGold
  rarity: "free" | "common" | "rare" | "epic" | "legendary";
  tag?: string;
  /** preview colors: [primary, secondary] */
  swatch: [string, string];
  /** v35: فقط بسته‌های سلامت — تعداد واحد انرژی این بسته */
  units?: number;
  /** v55: فقط بسته‌های ویژه (kind: pack) — بمب گلدی که با خرید به‌عنوان هدیه برمی‌گردد */
  gold?: number;
  /** v51: حداقل سطح بازیکن برای خرید این قلم (سطح باید ۵۰ باشد) */
  minLevel?: number;
  /** v55: فقط بسته‌های ویژه — شارژ همراه بسته (معادل units برای سلامت) */
  charge?: number;
  /** v59: فقط قاب‌های اسم — تصویر پیش‌نمایش قاب */
  img?: string;
}

export const RARITY_FA: Record<StoreItem["rarity"], string> = {
  free: "رایگان",
  common: "معمولی",
  rare: "کمیاب",
  epic: "حماسی",
  legendary: "افسانه‌ای",
};

export const KIND_FA: Record<StoreKind, string> = {
  table: "میز بازی کارتی",
  vip: "ویژگی ViP",
  background: "زمینه",
  checkers: "مهرهای تخته نرد",
  dice: "تاس گرافیکی",
  board: "زمینهٔ تخته نرد",
  health: "انرژی سلامت",
  deck: "دک پاسور",
  pack: "بستهٔ ویژه",
  frame: "قاب اسم",
  avaframe: "قاب آواتار",
};

/** v33: English kind names for the bilingual profile inventory */
export const KIND_EN: Record<StoreKind, string> = {
  table: "Card table",
  vip: "ViP feature",
  background: "Backdrop",
  checkers: "Backgammon checkers",
  dice: "3D dice",
  board: "Backgammon board",
  health: "Health energy",
  deck: "Poker deck",
  pack: "Value bundle",
  frame: "Name frames",
  avaframe: "Avatar frames",
};

/* ————— catalog — v78: دو دستهٔ قاب هم داخل کاتالوگ اصلی‌اند ————— */

const STORE_ITEMS_BASE: StoreItem[] = [
  /* — card game tables (felt themes) — */
  {
    id: "table-emerald", kind: "table", name: "زمرد کلاسیک",
    desc: "نمد سبز زمردی با قاب چوب گردو — میز پایهٔ BombClub",
    price: 0, rarity: "free", swatch: ["#0f6b46", "#083322"],
  },
  {
    id: "table-crimson", kind: "table", name: "یاقوت سلطنتی",
    desc: "نمد زرشکی مجلل با درون‌ریزی طلا — انتخاب حرفه‌ای‌ها",
    price: 5, rarity: "common", tag: "پرفروش", swatch: ["#7c1d2e", "#420d17"],
  },
  {
    id: "table-sapphire", kind: "table", name: "نیل شب کازینو",
    desc: "نمد سرمه‌ای عمیق با لعاب برنجی، حس کازینو لاس‌وگاس",
    price: 6.5, rarity: "common", swatch: ["#163b68", "#0a1d36"],
  },
  {
    id: "table-obsidian", kind: "table", name: "ابسیدین بلک",
    desc: "نمد مشکی الماسی‌پولیش با حاشیهٔ طلای مات؛ لوکس‌ترین میز باشگاه",
    price: 22, rarity: "epic", tag: "VIP", swatch: ["#1d1f24", "#0b0c0f"],
  },
  {
    id: "table-desert", kind: "table", name: "طلای کویر",
    desc: "نمد کهربایی گرم با قاب برنز؛ الهام از کاروان‌سرای صفوی",
    price: 9, rarity: "rare", swatch: ["#8a5a1d", "#4d2f0d"],
  },
  {
    id: "table-violet", kind: "table", name: "بنفش سلطنتی",
    desc: "نمد بنفش تیره با رگه‌های یاقوت کبود؛ میز شاهانه",
    price: 14, rarity: "rare", swatch: ["#3b2464", "#1c1038"],
  },
  {
    id: "table-royalvelvet", kind: "table", name: "مخمل شاهی و طلا",
    desc: "مخمل سرمه‌ای سلطنتی با قاب کنده‌کاری طلا و ستارهٔ هشت‌پر اسلامی؛ شکوه دربار",
    price: 26, rarity: "epic", tag: "لوکس", swatch: ["#16294f", "#0a1631"],
  },
  {
    id: "table-persianmajestic", kind: "table", name: "فرش عهد باستان",
    desc: "قالیچهٔ Persian Majestic با ترنج سنتی و نقش‌مایه‌های اصیل ایرانی",
    price: 15.5, rarity: "rare", tag: "جدید", swatch: ["#8e2f21", "#4d160e"],
  },
  {
    id: "table-emeraldlux", kind: "table", name: "زمرد لوکس",
    desc: "سبز زمردی پرقدرت با نشان طلایی BombClub؛ امضای باشگاه",
    price: 11, rarity: "rare", swatch: ["#0b5c38", "#053020"],
  },
  {
    id: "table-desertruby", kind: "table", name: "یاقوت کویر",
    desc: "سنگ‌تراشی Desert Ruby؛ نگین‌های یاقوت روی ماسه‌سنگ گرم",
    price: 12, rarity: "rare", swatch: ["#8a3226", "#4a170f"],
  },
  {
    id: "table-oceansapphire", kind: "table", name: "اقیانوس یاقوت کبود",
    desc: "Hidden Ocean Sapphire؛ نیلگون عمیق با صدف و نگین‌های کبود پنهان",
    price: 17, rarity: "epic", swatch: ["#0e3a5c", "#061c31"],
  },
  {
    id: "table-cosmicnebula", kind: "table", name: "سحابی کیهانی",
    desc: "Cosmic Nebula؛ بنفش ستاره‌ای با صور فلکی طلا — بازی زیر آسمان کهکشان",
    price: 45, rarity: "legendary", tag: "ستاره", swatch: ["#4a2a7e", "#1c0f3a"],
  },
  /* ————— v51: میز VIP باشگاه — مخمل بنفش کازینویی با قاب چوب گردو و رول طلای برلیان؛
       روی نمد، نشان تاج و سه‌ستارهٔ VIP — فقط برای بازیکنان سطح ۵۰ به بالا ————— */
  {
    id: "table-vipclub", kind: "table", name: "میز VIP باشگاه",
    desc: "مخمل بنفش کازینویی با قاب چوب گردو و رول طلای برلیان — نشان VIP روی نمد؛ مخصوص سطح ۵۰",
    price: 88, rarity: "legendary", tag: "VIP", minLevel: 50, swatch: ["#6d28d9", "#1e0b45"],
  },
  /* ————— v55: پنج میز تازهٔ کاشی‌کاری ایرانی — هر میز با نمد رنگ‌مایهٔ یک سنگ و رنگ اصیل ————— */
  {
    id: "table-turquoisegem", kind: "table", name: "فیروزهٔ کاشان",
    desc: "نمد فیروزه‌ای با رگه‌های مس و قاب سنگ فیروزه نشابور — رنگ گنبد‌های یزدی",
    price: 15, rarity: "rare", tag: "تازه", swatch: ["#14b8a6", "#0f766e"],
  },
  {
    id: "table-rosewood", kind: "table", name: "گل‌محمدی کاشان",
    desc: "نمد گل‌بهی با عطر گلاب و قاب مسی چکش‌کاری — باغ گلاب کاشان روی میز شما",
    price: 16, rarity: "rare", tag: "تازه", swatch: ["#be185d", "#831843"],
  },
  {
    id: "table-saffronloom", kind: "table", name: "زعفران قائنات",
    desc: "نمد زعفرانی سرخ‌آب با نقش‌مایهٔ بافت قائنات — گران‌بهاترین ادویهٔ جهان روی نمد",
    price: 18, rarity: "epic", tag: "تازه", swatch: ["#ea580c", "#9a3412"],
  },
  {
    id: "table-marble", kind: "table", name: "مرمر شاهانه",
    desc: "نمد مرمری نقره‌ای با رگه‌های یاقوت کبود و قاب برنج پولیش — تالار مرمر گلستان",
    price: 20, rarity: "epic", tag: "تازه", swatch: ["#94a3b8", "#475569"],
  },
  {
    id: "table-matcha", kind: "table", name: "باغ چای لاهیجان",
    desc: "نمد سبز ماتچای تازه با قاب سدر شمالی — مه صبحگاهی باغ‌های چای لاهیجان",
    price: 14, rarity: "rare", tag: "تازه", swatch: ["#65a30d", "#3f6212"],
  },

  /* — room backgrounds (زمینه) — */
  {
    id: "bg-walnut", kind: "background", name: "تالار والنوت",
    desc: "چوب گردوی گرم با نور آفتاب‌پرست کلاسیک — زمینهٔ پایه",
    price: 0, rarity: "free", swatch: ["#2c1a0f", "#0e0704"],
  },
  {
    id: "bg-midnight", kind: "background", name: "شب نیلگون",
    desc: "آسمان نیمه‌شب با مه آبی و پلاک‌های نقره‌ای",
    price: 3.5, rarity: "common", swatch: ["#0d1b2e", "#050a12"],
  },
  {
    id: "bg-desert", kind: "background", name: "غروب کویر",
    desc: "گرمای طلایی غروب با سایهٔ نارگیلی؛ حس کارت‌بازی ایرانی",
    price: 8, rarity: "rare", tag: "جدید", swatch: ["#4d2a10", "#1c0e04"],
  },
  {
    id: "bg-royal", kind: "background", name: "قصر بنفش",
    desc: "بنفش سلطنتی با هالهٔ طلایی؛ جوهر شاهانهٔ صفوی",
    price: 18, rarity: "epic", swatch: ["#2a1740", "#0f0818"],
  },
  {
    id: "bg-emerald", kind: "background", name: "جنگل زمرد",
    desc: "سبز تیرهٔ جنگلی با پخش نور مخملی؛ آرامش قبل از دست بزرگ",
    price: 10.5, rarity: "rare", swatch: ["#0e2b1c", "#04120b"],
  },

  /* — backgammon checkers (مهرهای تخته نرد) — */
  {
    id: "chk-ivory", kind: "checkers", name: "عاج و یاقوت",
    desc: "مهره‌های عاجی کرم در برابر یاقوت زرشکی — ست پایه",
    price: 0, rarity: "free", swatch: ["#f3e5c6", "#8f1c29"],
  },
  {
    id: "chk-onyx", kind: "checkers", name: "مرمر اونیکس",
    desc: "مرمر سیاه براق در برابر سفید صدفی با خطوط طلا",
    price: 6, rarity: "common", swatch: ["#26262e", "#ece7dc"],
  },
  {
    id: "chk-crystal", kind: "checkers", name: "بلور کوارتز",
    desc: "کوارتز آبی شفاف در برابر یاقوت سرخ گداخته",
    price: 9.5, rarity: "rare", swatch: ["#57c7ff", "#ff7a5c"],
  },
  {
    id: "chk-pharaoh", kind: "checkers", name: "طلای فرعون",
    desc: "طلای مصری مات در برابر لاجورد کوبل؛ شکوه اهرام",
    price: 21, rarity: "epic", tag: "لوکس", swatch: ["#e6b422", "#1d3a8f"],
  },
  {
    id: "chk-neon", kind: "checkers", name: "نئون سایبر",
    desc: "سبز نئونی درخشان در برابر ارغوانی گلو؛ مهره‌های آینده",
    price: 24, rarity: "legendary", tag: "محدود", swatch: ["#39ff88", "#ff3bd4"],
  },
  {
    id: "chk-walnutwood", kind: "checkers", name: "چوب گردوی کهنه",
    desc: "گردوی پخته در برابر افرای عسلی؛ حس مهره‌های دست‌ساز اصفهان",
    price: 3.5, rarity: "common", swatch: ["#6b4324", "#d9b45b"],
  },

  /* — backgammon dice (تاس گرافیکی) — 3D dice tossed onto the board — */
  {
    id: "dice-classic", kind: "dice", name: "تاس صدف کلاسیک",
    desc: "تاس صدفی سفید با خال مشکی — ست پایهٔ هر تخته‌باز حرفه‌ای",
    price: 0, rarity: "free", swatch: ["#ffffff", "#1c1a16"],
  },
  {
    id: "dice-onyx", kind: "dice", name: "اونیکس و طلا",
    desc: "تاس اونیکس مشکی براق با خال‌های طلای آب‌شده",
    price: 4.5, rarity: "common", tag: "پرفروش", swatch: ["#191b22", "#e6b422"],
  },
  {
    id: "dice-ruby", kind: "dice", name: "یاقوت شفاف",
    desc: "کریستال یاقوتی نیمه‌شفاف با خال‌های صدفی و درخشش داخلی",
    price: 7, rarity: "common", swatch: ["#c0273d", "#ffe9e2"],
  },
  {
    id: "dice-forest", kind: "dice", name: "شدر زمردی",
    desc: "تاس سبز زمردی مات با خال‌های تیره؛ رنگ میزهای کلاسیک",
    price: 5.5, rarity: "common", swatch: ["#0f7a4a", "#0a3520"],
  },
  {
    id: "dice-cedar", kind: "dice", name: "چوب سنجد",
    desc: "تاس تراش‌خوردهٔ چوب سنجد با رگه‌های طبیعی و خال سوخته",
    price: 7.5, rarity: "common", swatch: ["#a86833", "#5e3617"],
  },
  {
    id: "dice-lumen", kind: "dice", name: "آبی درخشان",
    desc: "تاس نئونی آبی با هالهٔ نور؛ روی تخته شب مثل ستاره می‌درخشد",
    price: 12.5, rarity: "rare", tag: "نئون", swatch: ["#2ea8ff", "#0b3d66"],
  },
  {
    id: "dice-ivory", kind: "dice", name: "عاج منقوش",
    desc: "تاس عاجی با حاشیهٔ کنده‌کاری‌شده و خال‌های قهوه‌ای کهنه",
    price: 8.5, rarity: "rare", swatch: ["#f2e0bb", "#5c4426"],
  },
  {
    id: "dice-marble-pearl", kind: "dice", name: "مرمر صدفی",
    desc: "تاس مرمر سفید با رگه‌های خاکستری و خال‌های زغالی",
    price: 13, rarity: "rare", swatch: ["#f4f2ee", "#2b2b30"],
  },
  {
    id: "dice-marble-noir", kind: "dice", name: "مرمر مشکی",
    desc: "مرمر اونیکس با رگه‌های نقره‌ای و خال‌های سفید صدفی",
    price: 14, rarity: "rare", swatch: ["#17181d", "#f2f2f0"],
  },
  {
    id: "dice-porcelain", kind: "dice", name: "چینی لاجورد",
    desc: "تاس چینی اصفهان با لاجوردکوبی آبی و خال‌های سلطنتی",
    price: 16, rarity: "rare", tag: "جدید", swatch: ["#f7f7f2", "#1d4f9c"],
  },
  {
    id: "dice-crown", kind: "dice", name: "تاج بنفش",
    desc: "تاس بنفش سلطنتی با خال‌های طلای تاج‌دار؛ شاهانه بیندازید!",
    price: 19.5, rarity: "epic", swatch: ["#5a2d9c", "#e6b422"],
  },
  {
    id: "dice-dragon", kind: "dice", name: "اژدهای سرخ",
    desc: "تاس لاکی با نگین اژدهای طلایی؛ افسانهٔ بازارهای چین",
    price: 23, rarity: "epic", tag: "لوکس", swatch: ["#8f1420", "#f3c96b"],
  },
  {
    id: "dice-cyber", kind: "dice", name: "سایبر نئون",
    desc: "تاس هولوگرام بنفش-آبی با خال‌های نئونی؛ مهمان آینده باشگاه",
    price: 27, rarity: "legendary", tag: "محدود", swatch: ["#7b2bff", "#26f0ff"],
  },
  {
    id: "dice-aurum", kind: "dice", name: "طلای برلیان",
    desc: "تاس طلای برلیان‌تراش با درخشش الماس؛ گران‌ترین تاس BombClub",
    price: 30, rarity: "legendary", tag: "VIP", swatch: ["#f7cf62", "#8a5a12"],
  },
  /* ————— v34: backgammon board grounds (زمینهٔ تخته نرد) — 6 luxury
     grounds with ornate gold frames, styled after the classic Persian
     club boards (green · blue · black-gold · red · purple · walnut) ————— */
  {
    id: "board-walnut", kind: "board", name: "چوب گردوی اصیل",
    desc: "زمین کرم و مثلث‌های یاقوتی روی قاب گردو — تختهٔ پایهٔ BombClub",
    price: 0, rarity: "free", swatch: ["#b8945a", "#4a2c12"],
  },
  {
    id: "board-emerald", kind: "board", name: "زمرد شاهانه",
    desc: "زمین سبز زمردی تیره با مثلث‌های عاجی و قاب طلای قاره‌ای",
    price: 9, rarity: "rare", tag: "جدید", swatch: ["#0f4a2f", "#e0b968"],
  },
  {
    id: "board-sapphire", kind: "board", name: "نیلگون کلاسیک",
    desc: "زمین نیلگون شب با مثلث‌های یاقوت کبود و حاشیهٔ برنجی",
    price: 7.5, rarity: "common", swatch: ["#0e2f52", "#d9b45b"],
  },
  {
    id: "board-obsidian", kind: "board", name: "مشکی و طلای برلیان",
    desc: "زمین اونیکس مشکی براق با مثلث‌های طلای آب‌شده؛ لوکس‌ترین تختهٔ باشگاه",
    price: 24, rarity: "epic", tag: "VIP", swatch: ["#14141a", "#f2cd7e"],
  },
  {
    id: "board-ruby", kind: "board", name: "یاقوت آتشین",
    desc: "زمین زرشکی عمیق با مثلث‌های عاج و قاب طلای کهنه",
    price: 12, rarity: "rare", swatch: ["#4a1017", "#eec27c"],
  },
  {
    id: "board-royal", kind: "board", name: "بنفش درباری",
    desc: "زمین بنفش مخملی با مثلث‌های یاقوت کبود و قاب طلای سلطنتی",
    price: 16, rarity: "rare", tag: "لوکس", swatch: ["#2c1a52", "#e2c472"],
  },

  /* ————— v35: بسته‌های انرژی سلامت — قیمت هر واحد از پنل مدیر (پیش‌فرض ۰٫۵ بمب گلد) ————— */
  {
    id: "hp-1", kind: "health", name: "انرژی تکی",
    desc: "۱ واحد انرژی سلامت — دقیقاً همان چیزی که برای یک بازی آفلاین لازم است",
    price: 0.5, rarity: "common", units: 1, swatch: ["#4ade80", "#14532d"],
  },
  {
    id: "hp-10", kind: "health", name: "بستهٔ برنزی · ۱۰ انرژی",
    desc: "۱۰ واحد انرژی سلامت — معادل شارژ رایگان یک روز کامل",
    price: 5, rarity: "common", tag: "پرفروش", units: 10, swatch: ["#22c55e", "#166534"],
  },
  {
    id: "hp-25", kind: "health", name: "بستهٔ طلایی · ۲۵ انرژی",
    desc: "۲۵ واحد انرژی سلامت — برای حرفه‌ای‌هایی که نمی‌خواهند هیچ میزی جا بماند",
    price: 12.5, rarity: "rare", tag: "بصرفه", units: 25, swatch: ["#84cc16", "#3f6212"],
  },
  {
    id: "hp-50", kind: "health", name: "صندوقچهٔ سلامت · ۵۰ انرژی",
    desc: "۵۰ واحد انرژی سلامت — بزرگ‌ترین بستهٔ باشگاه؛ تا یک هفته بازی بی‌وقفه",
    price: 25, rarity: "epic", tag: "VIP", units: 50, swatch: ["#a3e635", "#1a2e05"],
  },
  /* ————— v55: سه بستهٔ تازهٔ انرژی — از دوتایی تا انبار صدتایی ————— */
  {
    id: "hp-2", kind: "health", name: "انرژی دوتایی",
    desc: "۲ واحد انرژی سلامت — یک بازی آفلاین و یک بازی آنلاین بدون دغدغه",
    price: 1, rarity: "common", units: 2, swatch: ["#86efac", "#166534"],
  },
  {
    id: "hp-100", kind: "health", name: "انبار سلامت · ۱۰۰ انرژی",
    desc: "۱۰۰ واحد انرژی سلامت — انبار خصوصی حرفه‌ای‌ها؛ بازی بدون نگرانی از شارژ",
    price: 50, rarity: "epic", tag: "بصرفه", units: 100, swatch: ["#bef264", "#365314"],
  },
  {
    id: "hp-250", kind: "health", name: "معدن انرژی · ۲۵۰ انرژی",
    desc: "۲۵۰ واحد انرژی سلامت — بزرگ‌ترین معدن شارژ باشگاه؛ افسانه‌ای و بی‌پایان",
    price: 125, rarity: "legendary", tag: "افسانه‌ای", units: 250, swatch: ["#d9f99d", "#1a2e05"],
  },

  /* ————— v51: دک‌های پاسور — پوستهٔ کامل کارت‌های حکم، شلم و اسپیک —————
     سه دک افسانه‌ای از هنر کارت‌سازی کلاسیک + دک پایهٔ رایگان باشگاه.
     دک‌های افسانه‌ای فقط با سطح ۵۰ باز می‌شوند. ————— */
  {
    id: "deck-classic", kind: "deck", name: "دک کلاسیک بمب",
    desc: "دک پایهٔ باشگاه با روی صدفی و پشت بنفش رسمی — همان کلاسیک همیشگی",
    price: 0, rarity: "free", swatch: ["#fffdf7", "#7c3aed"],
  },
  {
    id: "deck-grunwald", kind: "deck", name: "دک شوالیه‌های گرونوالد ۱۴۱۰",
    desc: "هنر کارت‌سازی medieval: روی کرم عاجی با نقش‌مایهٔ دamasک، شوالیه‌های زره‌پوش و صلیب طلایی — افسانهٔ میدان نبرد",
    price: 60, rarity: "legendary", tag: "سطح ۵۰", minLevel: 50, swatch: ["#f7f1e3", "#c8273d"],
  },
  {
    id: "deck-crimsonheart", kind: "deck", name: "دک قلب سرخ گوتیک",
    desc: "مخمل مشکی با پیک‌های سرخ خونی و گل‌های رز خاردار — تاریکی پری‌های قصه‌های گوتیک",
    price: 70, rarity: "legendary", tag: "سطح ۵۰", minLevel: 50, swatch: ["#0d0a12", "#c41e3a"],
  },
  {
    id: "deck-noirclubs", kind: "deck", name: "دک شب گوتیک شمشاد",
    desc: "زغالی مات با شمشادهای نئونی سبز و ساعت‌های دودی — جادوی شب جنگل گوتیک",
    price: 70, rarity: "legendary", tag: "سطح ۵۰", minLevel: 50, swatch: ["#232326", "#8aff57"],
  },

  /* ————— v55: بسته‌های ویژهٔ باشگاه — خرید یک‌جا، شارژ + بمب گلد هدیه —————
     هر بسته یک معاملهٔ کامل است: بمب گلد بلافاصله به کیف پول برمی‌گردد و
     شارژهای همراه مستقیم به باتری سلامت اضافه می‌شوند. بسته‌های VIP فقط
     برای بازیکنان سطح ۵۰ به بالا باز می‌شوند. ————— */
  {
    id: "pack-bronze", kind: "pack", name: "بستهٔ برنز بمب",
    desc: "۵ بمب گلد → ۴ بمب گلد هدیه + ۲ شارژ — شروع هوشمندانه برای تازه‌واردها",
    price: 5, rarity: "common", tag: "اقتصادی", gold: 4, charge: 2, swatch: ["#d97706", "#7c2d12"],
  },
  {
    id: "pack-duo", kind: "pack", name: "بستهٔ دوتایی شارژ",
    desc: "۸ بمب گلد → ۶ بمب گلد هدیه + ۴ شارژ — دو روز بازی بدون توقف",
    price: 8, rarity: "common", gold: 6, charge: 4, swatch: ["#f59e0b", "#92400e"],
  },
  {
    id: "pack-silver", kind: "pack", name: "بستهٔ نقرهٔ باشگاه",
    desc: "۱۰ بمب گلد → ۸ بمب گلد هدیه + ۵ شارژ — انتخاب متوازن حرفه‌ای‌ها",
    price: 10, rarity: "rare", tag: "محبوب", gold: 8, charge: 5, swatch: ["#cbd5e1", "#64748b"],
  },
  {
    id: "pack-trio", kind: "pack", name: "بستهٔ سه‌گانهٔ شارژ",
    desc: "۱۲ بمب گلد → ۹ بمب گلد هدیه + ۸ شارژ — باتری همیشه پر، کیف همیشه پر",
    price: 12, rarity: "rare", gold: 9, charge: 8, swatch: ["#e2e8f0", "#475569"],
  },
  {
    id: "pack-gold", kind: "pack", name: "بستهٔ طلایی بمب",
    desc: "۲۰ بمب گلد → ۱۶ بمب گلد هدیه + ۱۲ شارژ — بهترین نسبت قیمت باشگاه",
    price: 20, rarity: "epic", tag: "بصرفه", gold: 16, charge: 12, swatch: ["#fbbf24", "#b45309"],
  },
  {
    id: "pack-platinum", kind: "pack", name: "بستهٔ پلاتین بمب",
    desc: "۳۵ بمب گلد → ۲۸ بمب گلد هدیه + ۲۵ شارژ — بستهٔ رسمی مسابقه‌های فصلی",
    price: 35, rarity: "epic", gold: 28, charge: 25, swatch: ["#e5e4e2", "#57534e"],
  },
  {
    id: "pack-vip-guest", kind: "pack", name: "بستهٔ VIP مهمان",
    desc: "۶۰ بمب گلد → ۵۰ بمب گلد هدیه + ۴۰ شارژ — پذیرایی رسمی میزهای VIP باشگاه",
    price: 60, rarity: "legendary", tag: "سطح ۵۰", minLevel: 50, gold: 50, charge: 40, swatch: ["#c4b5fd", "#4c1d95"],
  },
  {
    id: "pack-vip-legend", kind: "pack", name: "بستهٔ افسانهٔ VIP",
    desc: "۸۸ بمب گلد → ۷۰ بمب گلد هدیه + ۸۰ شارژ — بزرگ‌ترین بستهٔ باشگاه؛ فقط لژدارهای سطح ۵۰",
    price: 88, rarity: "legendary", tag: "سطح ۵۰", minLevel: 50, gold: 70, charge: 80, swatch: ["#a78bfa", "#2e1065"],
  },
  /* ————— v65: بخش ViP — ویژگی‌های خاص باشگاه ————— */
  {
    id: "vip-chatpass", kind: "vip", name: "ChatPass — چت خصوصی",
    desc: "بعد از خرید، دکمهٔ چت خصوصی روی پروفایل «همهٔ» بازیکنان باشگاه باز می‌شود — گفت‌وگوی خصوصی بیرون از چت کلاب (گفت‌وگو با دوستان حتی بدون ChatPass آزاد است)",
    price: 45, rarity: "epic", tag: "ViP", swatch: ["#f5c451", "#2a1a3e"],
  },
  {
    id: "vip-changeid", kind: "vip", name: "Change ID — تغییر شناسهٔ بازی",
    desc: "شناسهٔ تلگرام شما هیچ‌جا دیده نمی‌شود؛ با هر خرید یک‌بار می‌توانید شناسهٔ بازی خود را عوض کنید (قابل خرید دوباره)",
    price: 30, rarity: "legendary", tag: "ViP", units: 1, swatch: ["#8aff57", "#0d1a12"],
  },
  /* ————— v82: خودِ اکانت ViP — نمایشش فقط با کلید باز/بستهٔ پنل مدیریت ————— */
  {
    id: "vip-account", kind: "vip", name: "اکانت ViP باشگاه بمب",
    desc: "رنک ViP روی پروفایل + آیکون‌های ویژه + فروشگاه ویژهٔ اعضای ViP + دیدن کادر تیم مدیریت در چت. بعد از خرید همان لحظه فعال می‌شود؛ مدیریت کلاب هم می‌تواند اکانت را مستقیم اهداء کند.",
    price: 250, rarity: "legendary", tag: "ViP", swatch: ["#ffd76a", "#3a2203"],
  },
];

/* ————— v82: فروشگاه ویژهٔ اعضای ViP — فقط و فقط دارندهٔ اکانت VIP می‌بیند —————
   این اقلام خارج از فروشگاه عمومی‌اند؛ خریدشان از شیت «فروشگاه ViP» انجام می‌شود
   و افکت‌شان روی پروفایل و چت می‌نشیند. مدیریت می‌تواند هر قلم را جدا ببندد
   (settings.vipShopItemOff) یا کل گیت خرید را ببندد (settings.vipShopOpen). */
export interface VipShopItem {
  id: string;
  name: string;
  desc: string;
  price: number;
  rarity: "epic" | "legendary";
  swatch: [string, string];
}

export const VIPX_ITEMS: VipShopItem[] = [
  {
    id: "vipx-crown",
    name: "تاج طلایی ViP",
    desc: "تاج کوچک طلایی کنار نام شما در کارت هویت پروفایل — نشان رسمی اعضای ویژه",
    price: 120, rarity: "legendary", swatch: ["#ffd76a", "#3a2203"],
  },
  {
    id: "vipx-aura",
    name: "هالهٔ طلایی پروفایل",
    desc: "درخشش طلایی نرم دور کارت هویت پروفایل — فقط اعضای ViP می‌توانند داشته باشند",
    price: 180, rarity: "legendary", swatch: ["#f5c451", "#2a1a3e"],
  },
  {
    id: "vipx-ring",
    name: "حلقهٔ ویژهٔ ViP",
    desc: "حلقهٔ چرخان طلایی دور عکس پروفایل شما در پروفایل و نوار بالا",
    price: 150, rarity: "epic", swatch: ["#fbbf24", "#92400e"],
  },
  {
    id: "vipx-name",
    name: "نام طلایی در چت",
    desc: "نام شما در چت روم باشگاه با رنگ طلایی ویژه نشان داده می‌شود",
    price: 90, rarity: "epic", swatch: ["#fde68a", "#78350f"],
  },
  {
    id: "vipx-badge",
    name: "نشان چرخان ViP",
    desc: "نشان نبض‌دار ویژه کنار رنک ViP در پروفایل — انیمیشن نرم و رسمی",
    price: 110, rarity: "epic", swatch: ["#c4b5fd", "#4c1d95"],
  },
];

/* ————— v59 · v76 · v78: قاب‌های اسم — هنر ۲۵ قاب رسمی کلاب —————
   v78 به درخواست کاربر («قاب‌های دور اسم رو در فروشگاه فعال کن»): دستهٔ «قاب اسم»
   دوباره به کاتالوگ فروشگاه برگشت — هر ۲۵ قاب با قیمت بمب گلد فروخته می‌شود و
   خرید، مالکیت قاب را به‌ازای نام بازیکن ثبت و همان لحظه تجهیز می‌کند.
   اهدای مدیریت (صندوقچهٔ هدیه) هم مثل قبل کار می‌کند. */
export const FRAME_STORE_ITEMS: StoreItem[] = FRAMES.map((f) => ({
  id: `frame-${f.id}`,
  kind: "frame" as StoreKind,
  name: `قاب «${f.fa}»`,
  desc: `قاب اسم ${FRAME_RARITY_FA[f.rarity as FrameRarity]} — دور نام شما در چت و پروفایل (${f.en})`,
  price: f.price,
  rarity: f.rarity as StoreItem["rarity"],
  swatch: ["#8b5cf6", "#312e81"] as [string, string],
  img: f.img,
}));

/* ————— v78: قاب‌های آواتار — دور عکس پروفایل — حالا قابل خرید از فروشگاه —————
   دو قاب افسانه‌ای کلاب («موج فیروزه‌ای» و «تاج قهرمانی سکو») که در v77 فقط با
   اهدای مدیریت باز می‌شدند، حالا هم در فروشگاه فروخته می‌شوند و هم با اهدای
   مدیریت به بازیکن می‌رسند. v91: قاب‌های خودکارِ کادر کامل حذف شدند — این دو
   قاب تنها قاب‌های آواتار کلاب‌اند. */
export const AVA_FRAME_STORE_ITEMS: StoreItem[] = (
  [
    { id: "wave" as const, price: 28, rarity: "epic" as const, tag: "تازه", swatch: ["#2dd4bf", "#0f766e"] as [string, string] },
    { id: "champion" as const, price: 45, rarity: "legendary" as const, tag: "افسانه‌ای", swatch: ["#fbbf24", "#92400e"] as [string, string] },
  ]
).map(({ id, price, rarity, tag, swatch }) => {
  const m = AVATAR_FRAMES[id];
  return {
    id: `avaframe-${id}`,
    kind: "avaframe" as StoreKind,
    name: `قاب آواتار «${m.fa}»`,
    desc: `قاب دور عکس پروفایل — ${m.fa} از هنر اختصاصی کلاب؛ روی عکس شما در پروفایل، نوار بالا و منو می‌نشیند (${m.en})`,
    price,
    rarity: rarity as StoreItem["rarity"],
    tag,
    swatch,
    img: m.img,
  };
});

/** کاتالوگ کامل فروشگاه — v78: + قاب اسم + قاب آواتار */
export const STORE_ITEMS: StoreItem[] = [...STORE_ITEMS_BASE, ...FRAME_STORE_ITEMS, ...AVA_FRAME_STORE_ITEMS];
/* ————— persistence ————— */

const KEY = "bombclub-store-v1";

export interface StoreState {
  owned: string[];
  background: BgTheme;
  checkers: CheckerTheme;
  dice: DiceTheme;
  /* v34: ground of the backgammon board itself (زمینهٔ تخته نرد) */
  board: BoardTheme;
  /* v51: the active پاسور deck (دک پاسور) — restyles every card in the club */
  deck: DeckTheme;
  /* v65: اعتبارهای باقی‌ماندهٔ تغییر شناسهٔ بازی (هر خرید Change ID = +۱) */
  changeIdUses?: number;
}

const DEFAULT_STATE: StoreState = {
  owned: STORE_ITEMS.filter((i) => i.price === 0).map((i) => i.id),
  background: "walnut",
  checkers: "ivory",
  dice: "classic",
  board: "walnut",
  deck: "classic",
};

const DICE_THEMES: DiceTheme[] = [
  "classic", "onyx", "ruby", "lumen", "ivory", "marble-noir", "marble-pearl",
  "forest", "cedar", "porcelain", "crown", "dragon", "cyber", "aurum",
];

export function loadStore(): StoreState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT_STATE, owned: [...DEFAULT_STATE.owned] };
    const p = JSON.parse(raw) as Partial<StoreState>;
    const owned = Array.isArray(p.owned) ? p.owned.filter((x) => typeof x === "string") : DEFAULT_STATE.owned;
    const bg: BgTheme =
      p.background === "midnight" || p.background === "desert" || p.background === "royal" || p.background === "emerald"
        ? p.background
        : "walnut";
    const chk: CheckerTheme =
      p.checkers === "onyx" || p.checkers === "crystal" || p.checkers === "pharaoh" || p.checkers === "neon" || p.checkers === "walnutwood"
        ? p.checkers
        : "ivory";
    const die: DiceTheme = DICE_THEMES.includes(p.dice as DiceTheme) ? (p.dice as DiceTheme) : "classic";
    /* v34: زمینهٔ تخته نرد — ذخیرهٔ قدیمی فاقد آن است */
    const board: BoardTheme = BOARD_THEMES.includes(p.board as BoardTheme) ? (p.board as BoardTheme) : "walnut";
    /* v51: دک پاسور — ذخیرهٔ قدیمی فاقد آن است */
    const deck: DeckTheme = DECK_THEMES.includes(p.deck as DeckTheme) ? (p.deck as DeckTheme) : "classic";
    /* v65: اعتبار تغییر شناسه — ذخیرهٔ قدیمی فاقد آن است */
    const changeIdUses = typeof p.changeIdUses === "number" && p.changeIdUses >= 0 ? Math.floor(p.changeIdUses) : 0;
    /* v38: تم‌های فصلی حذف شدند — شناسه‌های قدیمی season-* از فهرست مالکیت پاک می‌شوند */
    const ownedClean = owned.filter((id) => !id.startsWith("season-"));
    // free items are always owned
    const next: StoreState = {
      owned: [...new Set([...DEFAULT_STATE.owned, ...ownedClean])],
      background: bg,
      checkers: chk,
      dice: die,
      board,
      deck,
      ...(changeIdUses ? { changeIdUses } : {}),
    };
    /* v38: حالت مهاجرت‌شده همان لحظه ذخیره می‌شود تا ذخیرهٔ قدیمی هم پاک شود */
    if (ownedClean.length !== owned.length) saveStore(next);
    return next;
  } catch {
    return { ...DEFAULT_STATE, owned: [...DEFAULT_STATE.owned] };
  }
}

export function saveStore(s: StoreState) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* noop */
  }
}

export const itemById = (id: string): StoreItem | undefined => STORE_ITEMS.find((i) => i.id === id);

export const itemsByKind = (kind: StoreKind): StoreItem[] => STORE_ITEMS.filter((i) => i.kind === kind);

export const diceThemeFromItemId = (id: string): DiceTheme => id.replace("dice-", "") as DiceTheme;

/** v34: the BoardTheme behind a board store item id */
export const boardThemeFromItemId = (id: string): BoardTheme => id.replace("board-", "") as BoardTheme;

/** v35: تعداد واحد انرژی یک بستهٔ سلامت */
export const healthUnitsOf = (item: StoreItem): number => Math.max(1, Math.round(item.units ?? 1));

/** v55: بمب گلد هدیهٔ یک بستهٔ ویژه */
export const packGoldOf = (item: StoreItem): number => Math.max(0, Math.round(item.gold ?? 0));

/** v55: شارژ همراه یک بستهٔ ویژه */
export const packChargeOf = (item: StoreItem): number => Math.max(0, Math.round(item.charge ?? 0));

/** v51: the DeckTheme behind a deck store item id */
export const deckThemeFromItemId = (id: string): DeckTheme => id.replace("deck-", "") as DeckTheme;

/** the felt (table) item id that matches a club TableTheme */
export const tableItemId = (theme: TableTheme): string => `table-${theme}`;
export const themeFromItemId = (id: string): TableTheme => id.replace("table-", "") as TableTheme;



/** id قاب از شناسهٔ قلم فروشگاه: frame-f07 → f07 */
export const frameIdFromItemId = (id: string): string => id.replace("frame-", "");

/** v78: id قاب آواتار از شناسهٔ قلم فروشگاه: avaframe-wave → wave */
export const avaFrameIdFromItemId = (id: string): string => id.replace("avaframe-", "");

/** برچسب فارسی/انگلیسی کمیابی قاب — برای کارت فروشگاه */
export const frameRarityLabel = (r: FrameRarity, lang: "fa" | "en" = "fa"): string =>
  lang === "fa" ? FRAME_RARITY_FA[r] : FRAME_RARITY_EN[r];
