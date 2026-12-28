/* ————————————————— افتخارات بازیکن — نسخهٔ ۵۹ —————————————————
   سامانهٔ کامل «قاب اسم» + «نشان‌های سیستمی» + «ناظرها» + «تاج ادمین»:

   · قاب اسم — ۲۵ قاب رسمی برش‌خورده از بنر اختصاصی کلاب؛ دور نام بازیکن در
     چت و پروفایل دیده می‌شود. v76: دیگر در فروشگاه فروخته نمی‌شود — قاب‌های تازه
     فقط با «اهدای قاب اسم» از پنل مدیریت کلاب به بازیکن می‌رسند.
   · نشان‌های سیستمی — ۲۸ نشان محافظتی؛ هر نشان یک «کار خاص» واقعی انجام
     می‌دهد (پاداش XP، سپر رنک، بمب گلد بیشتر، شانس جایزه، تخفیف فروشگاه،
     انرژی روزانه، هالهٔ نام در چت و اورای پروفایل) و با عملکرد واقعی بازی
     خودکار اهدا می‌شود؛ هر نشان دیگری را مدیر کل می‌تواند اهدا کند.
   · ناظر — دو سطح: ناظر سطح ۱ (نشان ستاره) و ناظر سطح ۲ (نشان «چشمِ ناظر» — v79: جایگزین اسب)؛
     با فعال‌کردن «ناظر شدن» از پنل مدیریت، آیکون کنار نام باز می‌شود.
   · تاج — فقط کنار نام مدیر کل در چت فعال است و مدیر می‌تواند فعال/غیرفعالش کند.

   ذخیره: «bombclub-honors-v1» با خزانهٔ امنیت (guardRead/guardWrite).
   برای نام‌های دموی چت، سقوط نرم روی مقادیر قطعیِ هش‌محور انجام می‌شود تا
   باشگاه بدون ثبتِ قبلی هم زنده و متنوع دیده شود؛ اهدای مدیر همیشه بر آن
   مقدار مقدم است. ———— */

import { useSyncExternalStore } from "react";
import { guardRead, guardWrite } from "./vault";
import { FRAME_IMGS } from "../lib/assets";
import { badgeIconUri, CROWN_ICON, STAR_ICON, HORSE_ICON } from "../components/HonorIcons";

/* ————— نشان‌های رزروِ سیستمی — نسخهٔ ۶۱: هنر وکتوری اختصاصی —————
   ستاره = ناظر سطح ۱ · تاج = مدیر کل · چشمِ ناظر (v79) = ناظر سطح ۲ */
export { CROWN_ICON, STAR_ICON, HORSE_ICON };

/* ————— قاب‌های اسم ————— */

export type FrameRarity = "common" | "rare" | "epic" | "legendary";

export interface FrameDef {
  id: string;
  fa: string;
  en: string;
  rarity: FrameRarity;
  /** قیمت به بمب گلد — صفر = رایگان برای همه */
  price: number;
  img: string;
}

export const FRAME_RARITY_FA: Record<FrameRarity, string> = {
  common: "معمولی",
  rare: "کمیاب",
  epic: "حماسی",
  legendary: "افسانه‌ای",
};

export const FRAME_RARITY_EN: Record<FrameRarity, string> = {
  common: "Common",
  rare: "Rare",
  epic: "Epic",
  legendary: "Legendary",
};

/** ۲۵ قاب رسمی کلاب — به ترتیب بنر اصلی (سطری) */
export const FRAMES: FrameDef[] = [
  { id: "f01", fa: "پلاک زرین", en: "Golden Plate", rarity: "common", price: 0, img: FRAME_IMGS[0] },
  { id: "f02", fa: "شب بنفش", en: "Violet Night", rarity: "common", price: 4, img: FRAME_IMGS[1] },
  { id: "f03", fa: "طومار کهن", en: "Old Scroll", rarity: "common", price: 5, img: FRAME_IMGS[2] },
  { id: "f04", fa: "تخته‌چوب کلاب", en: "Club Plank", rarity: "common", price: 6, img: FRAME_IMGS[3] },
  { id: "f05", fa: "شب پرستاره", en: "Starry Night", rarity: "rare", price: 12, img: FRAME_IMGS[4] },
  { id: "f06", fa: "چرم دوختهٔ راه", en: "Traveler Leather", rarity: "common", price: 7, img: FRAME_IMGS[5] },
  { id: "f07", fa: "سایه‌بان کلاسیک", en: "Classic Canopy", rarity: "rare", price: 10, img: FRAME_IMGS[6] },
  { id: "f08", fa: "ماه‌های شوم", en: "Ominous Moons", rarity: "epic", price: 22, img: FRAME_IMGS[7] },
  { id: "f09", fa: "رز ملودیک", en: "Melodic Rose", rarity: "rare", price: 12, img: FRAME_IMGS[8] },
  { id: "f10", fa: "تئاتر باشگاه", en: "Club Theater", rarity: "epic", price: 24, img: FRAME_IMGS[9] },
  { id: "f11", fa: "لاج قارچی", en: "Mushy Grove", rarity: "common", price: 6, img: FRAME_IMGS[10] },
  { id: "f12", fa: "کندهٔ جنگل", en: "Forest Log", rarity: "common", price: 7, img: FRAME_IMGS[11] },
  { id: "f13", fa: "چرم سرخ‌دوخته", en: "Stitched Hide", rarity: "rare", price: 11, img: FRAME_IMGS[12] },
  { id: "f14", fa: "تراس ابرها", en: "Cloud Terrace", rarity: "epic", price: 26, img: FRAME_IMGS[13] },
  { id: "f15", fa: "مرجان فیروزه", en: "Turquoise Coral", rarity: "rare", price: 14, img: FRAME_IMGS[14] },
  { id: "f16", fa: "گل‌باران", en: "Blossom Rain", rarity: "rare", price: 15, img: FRAME_IMGS[15] },
  { id: "f17", fa: "شعلهٔ دیو", en: "Demon Blaze", rarity: "epic", price: 30, img: FRAME_IMGS[16] },
  { id: "f18", fa: "بال شب", en: "Night Wings", rarity: "epic", price: 28, img: FRAME_IMGS[17] },
  { id: "f19", fa: "مخمل صورتی", en: "Pink Velvet", rarity: "rare", price: 16, img: FRAME_IMGS[18] },
  { id: "f20", fa: "مخمل آبی", en: "Blue Velvet", rarity: "rare", price: 16, img: FRAME_IMGS[19] },
  { id: "f21", fa: "مخمل سرخ سلطنتی", en: "Royal Crimson Velvet", rarity: "legendary", price: 55, img: FRAME_IMGS[20] },
  { id: "f22", fa: "مخمل بنفش سلطنتی", en: "Royal Violet Velvet", rarity: "legendary", price: 60, img: FRAME_IMGS[21] },
  { id: "f23", fa: "موج نیمه‌شب", en: "Midnight Waves", rarity: "rare", price: 13, img: FRAME_IMGS[22] },
  { id: "f24", fa: "رنگین‌کمان", en: "Rainbow Hands", rarity: "legendary", price: 70, img: FRAME_IMGS[23] },
  { id: "f25", fa: "فلس اژدها", en: "Dragon Scales", rarity: "legendary", price: 80, img: FRAME_IMGS[24] },
];

/** قاب پیش‌فرض هر بازیکن تازه‌وارد — رایگان و همیشه در دسترس */
export const STARTER_FRAME = "f01";
export const frameById = (id: string | null | undefined): FrameDef | undefined =>
  FRAMES.find((f) => f.id === id);

/* ————— نشان‌های سیستمی — هر نشان یک کار خاص واقعی ————— */

export type BadgePerk = "xp" | "rank" | "gold" | "luck" | "store" | "energy" | "glow" | "aura";

export interface BadgeDef {
  id: string;
  fa: string;
  en: string;
  img: string;
  /** نوع کار خاص نشان */
  perk: BadgePerk;
  /** شدت اثر (٪ برای xp/gold/luck/store، امتیاز برای rank، واحد برای energy) */
  perkVal: number;
  faDesc: string;
  enDesc: string;
  /** اهدای خودکار — با رسیدن به آستانه، نشان خودکار اهدا می‌شود؛ بدون این فیلد فقط از پنل مدیر */
  auto?: { kind: "level" | "wins" | "gameWins" | "rap"; game?: string; value: number };
}

/** رنگ هالهٔ نام برای نشان‌های glow */
export const GLOW_COLORS: Partial<Record<BadgePerk, string>> = {
  glow: "#fbbf24",
};

export const BADGES: BadgeDef[] = [
  { id: "b01", fa: "زره‌پوش", en: "Armored", img: badgeIconUri("b01"), perk: "rank", perkVal: 5, faDesc: "سپر رنک: با باخت ۵ امتیاز کمتر از رنک شما کم می‌شود", enDesc: "Rank shield: losses take 5 fewer rank points", auto: { kind: "level", value: 8 } },
  { id: "b02", fa: "جام‌دار", en: "Cup Holder", img: badgeIconUri("b02"), perk: "xp", perkVal: 10, faDesc: "پاداش XP پایان مسابقه ‎+۱۰٪‎", enDesc: "Match-end XP reward +10%", auto: { kind: "wins", value: 20 } },
  { id: "b04", fa: "بمب‌گذار", en: "Bomber", img: badgeIconUri("b04"), perk: "luck", perkVal: 10, faDesc: "شانس «جایزهٔ شانس» آفلاین ‎+۱۰٪‎", enDesc: "Offline lucky-prize chance +10%", auto: { kind: "wins", value: 10 } },
  { id: "b07", fa: "تاس‌باز", en: "Dice Master", img: badgeIconUri("b07"), perk: "xp", perkVal: 8, faDesc: "پاداش XP پایان مسابقه ‎+۸٪‎", enDesc: "Match-end XP reward +8%", auto: { kind: "gameWins", game: "backgammon", value: 8 } },
  { id: "b08", fa: "طلسم شمن", en: "Shaman Charm", img: badgeIconUri("b08"), perk: "aura", perkVal: 1, faDesc: "اورای رنگین‌کمانی دور آواتار در پروفایل", enDesc: "A rainbow aura around your profile avatar" },
  { id: "b09", fa: "استخوان‌دست", en: "Bone Hand", img: badgeIconUri("b09"), perk: "luck", perkVal: 5, faDesc: "شانس «جایزهٔ شانس» آفلاین ‎+۵٪‎", enDesc: "Offline lucky-prize chance +5%", auto: { kind: "gameWins", game: "football", value: 8 } },
  { id: "b10", fa: "شمشیرزن", en: "Swordsman", img: badgeIconUri("b10"), perk: "gold", perkVal: 15, faDesc: "بمب گلد برد آفلاین ‎+۱۵٪‎", enDesc: "Offline-win BombGold +15%", auto: { kind: "gameWins", game: "hokm", value: 10 } },
  { id: "b11", fa: "نعل شانس", en: "Lucky Horseshoe", img: badgeIconUri("b11"), perk: "luck", perkVal: 8, faDesc: "شانس «جایزهٔ شانس» آفلاین ‎+۸٪‎", enDesc: "Offline lucky-prize chance +8%", auto: { kind: "rap", value: 150 } },
  { id: "b12", fa: "میزبان کلاب", en: "Club Host", img: badgeIconUri("b12"), perk: "glow", perkVal: 1, faDesc: "هالهٔ طلایی دور نام شما در چت", enDesc: "A golden glow on your chat name", auto: { kind: "level", value: 15 } },
  { id: "b13", fa: "جمجمهٔ سرخ", en: "Crimson Skull", img: badgeIconUri("b13"), perk: "rank", perkVal: 7, faDesc: "سپر رنک: با باخت ۷ امتیاز کمتر از رنک شما کم می‌شود", enDesc: "Rank shield: losses take 7 fewer rank points", auto: { kind: "gameWins", game: "shelem", value: 10 } },
  { id: "b14", fa: "صاعقه", en: "Lightning", img: badgeIconUri("b14"), perk: "xp", perkVal: 15, faDesc: "پاداش XP پایان مسابقه ‎+۱۵٪‎", enDesc: "Match-end XP reward +15%", auto: { kind: "wins", value: 50 } },
  { id: "b15", fa: "چشم اژدها", en: "Dragon Eye", img: badgeIconUri("b15"), perk: "gold", perkVal: 25, faDesc: "بمب گلد برد آفلاین ‎+۲۵٪‎", enDesc: "Offline-win BombGold +25%", auto: { kind: "wins", value: 100 } },
  { id: "b16", fa: "سپر خاردار", en: "Spiked Shield", img: badgeIconUri("b16"), perk: "rank", perkVal: 8, faDesc: "سپر رنک: با باخت ۸ امتیاز کمتر از رنک شما کم می‌شود", enDesc: "Rank shield: losses take 8 fewer rank points", auto: { kind: "rap", value: 300 } },
  { id: "b17", fa: "خلبان کلاب", en: "Club Pilot", img: badgeIconUri("b17"), perk: "luck", perkVal: 6, faDesc: "شانس «جایزهٔ شانس» آفلاین ‎+۶٪‎", enDesc: "Offline lucky-prize chance +6%" },
  { id: "b18", fa: "تبرزن", en: "Axeman", img: badgeIconUri("b18"), perk: "gold", perkVal: 10, faDesc: "بمب گلد برد آفلاین ‎+۱۰٪‎", enDesc: "Offline-win BombGold +10%", auto: { kind: "level", value: 25 } },
  { id: "b19", fa: "زنجیر آهنین", en: "Iron Chain", img: badgeIconUri("b19"), perk: "rank", perkVal: 6, faDesc: "سپر رنک: با باخت ۶ امتیاز کمتر از رنک شما کم می‌شود", enDesc: "Rank shield: losses take 6 fewer rank points" },
  { id: "b20", fa: "قفل‌شکن", en: "Lockbreaker", img: badgeIconUri("b20"), perk: "store", perkVal: 10, faDesc: "تخفیف همیشگی ‎۱۰٪‎ روی همهٔ اقلام فروشگاه", enDesc: "Permanent 10% discount on every store item" },
  { id: "b21", fa: "تیرانداز", en: "Marksman", img: badgeIconUri("b21"), perk: "xp", perkVal: 12, faDesc: "پاداش XP پایان مسابقه ‎+۱۲٪‎", enDesc: "Match-end XP reward +12%", auto: { kind: "gameWins", game: "spades", value: 10 } },
  { id: "b22", fa: "پتک سنگی", en: "Stone Maul", img: badgeIconUri("b22"), perk: "energy", perkVal: 1, faDesc: "هر روز ۱ واحد انرژی سلامت رایگان بیشتر", enDesc: "One extra free health unit every day" },
  { id: "b23", fa: "دو شمشیر", en: "Twin Blades", img: badgeIconUri("b23"), perk: "rank", perkVal: 9, faDesc: "سپر رنک: با باخت ۹ امتیاز کمتر از رنک شما کم می‌شود", enDesc: "Rank shield: losses take 9 fewer rank points", auto: { kind: "wins", value: 75 } },
  { id: "b24", fa: "مشت پولادین", en: "Iron Fist", img: badgeIconUri("b24"), perk: "gold", perkVal: 20, faDesc: "بمب گلد برد آفلاین ‎+۲۰٪‎", enDesc: "Offline-win BombGold +20%", auto: { kind: "level", value: 40 } },
  { id: "b25", fa: "چرخ‌دندهٔ فولادی", en: "Steel Cog", img: badgeIconUri("b25"), perk: "store", perkVal: 5, faDesc: "تخفیف همیشگی ‎۵٪‎ روی همهٔ اقلام فروشگاه", enDesc: "Permanent 5% discount on every store item" },
  { id: "b26", fa: "دیوار یخی", en: "Ice Wall", img: badgeIconUri("b26"), perk: "energy", perkVal: 1, faDesc: "هر روز ۱ واحد انرژی سلامت رایگان بیشتر", enDesc: "One extra free health unit every day" },
  { id: "b27", fa: "چهاربرگ شانس", en: "Four-Leaf Clover", img: badgeIconUri("b27"), perk: "luck", perkVal: 15, faDesc: "شانس «جایزهٔ شانس» آفلاین ‎+۱۵٪‎", enDesc: "Offline lucky-prize chance +15%" },
  { id: "b28", fa: "سپر و شمشیر", en: "Shield & Sword", img: badgeIconUri("b28"), perk: "xp", perkVal: 6, faDesc: "پاداش XP پایان مسابقه ‎+۶٪‎", enDesc: "Match-end XP reward +6%", auto: { kind: "level", value: 20 } },
  { id: "b29", fa: "پرِ نقره", en: "Silver Quill", img: badgeIconUri("b29"), perk: "glow", perkVal: 2, faDesc: "هالهٔ بنفش دور نام شما در چت", enDesc: "A violet glow on your chat name" },
  { id: "b30", fa: "گلولهٔ آتش", en: "Fireball", img: badgeIconUri("b30"), perk: "gold", perkVal: 12, faDesc: "بمب گلد برد آفلاین ‎+۱۲٪‎", enDesc: "Offline-win BombGold +12%", auto: { kind: "gameWins", game: "backgammon", value: 25 } },
  { id: "b31", fa: "مشت‌زن", en: "Boxer", img: badgeIconUri("b31"), perk: "xp", perkVal: 10, faDesc: "پاداش XP پایان مسابقه ‎+۱۰٪‎", enDesc: "Match-end XP reward +10%", auto: { kind: "gameWins", game: "football", value: 20 } },
];

export const badgeById = (id: string | null | undefined): BadgeDef | undefined =>
  BADGES.find((b) => b.id === id);

export const PERK_LABEL_FA: Record<BadgePerk, string> = {
  xp: "پاداش XP",
  rank: "سپر رنک",
  gold: "بمب گلد بیشتر",
  luck: "شانس جایزه",
  store: "تخفیف فروشگاه",
  energy: "انرژی روزانه",
  glow: "هالهٔ نام در چت",
  aura: "اورای پروفایل",
};

export const PERK_LABEL_EN: Record<BadgePerk, string> = {
  xp: "XP reward",
  rank: "Rank shield",
  gold: "Bonus gold",
  luck: "Lucky chance",
  store: "Store discount",
  energy: "Daily energy",
  glow: "Chat name glow",
  aura: "Profile aura",
};

/* ————— ناظرها ————— */

export type ObserverLv = 0 | 1 | 2;

export const OBSERVER_FA: Record<ObserverLv, string> = {
  0: "بدون سمت",
  1: "ناظر سطح ۱",
  2: "ناظر سطح ۲",
};

export const OBSERVER_EN: Record<ObserverLv, string> = {
  0: "No role",
  1: "Observer Lv1",
  2: "Observer Lv2",
};

export const OBSERVER_ICON: Record<1 | 2, string> = { 1: STAR_ICON, 2: HORSE_ICON };

/* ————— ذخیره‌سازی ————— */

export interface HonorsRec {
  /** قاب‌های دارایی */
  frames: string[];
  /** قاب فعال روی نام */
  frame: string | null;
  /** نشان‌های دارایی */
  badges: string[];
  /** نشان فعال کنار نام */
  badge: string | null;
  /** سطح ناظری — از پنل مدیریت */
  observer: ObserverLv;
  /** v77: هدیه‌های قابِ باز‌نشده — صندوقچهٔ مدیریت هنوز باز نشده (قاب اسم یا قاب آواتار) */
  gifts?: FrameGift[];
}

/** v77: یک هدیهٔ قاب از مدیریت — قاب اسم یا قاب آواتار */
export interface FrameGift {
  kind: "name" | "avatar";
  id: string;
  at: number;
}

export interface HonorsState {
  byName: Record<string, HonorsRec>;
  /** تاج کنار نام مدیر کل در چت — خودش روشن/خاموشش می‌کند */
  crown: boolean;
}

export const HONORS_KEY = "bombclub-honors-v1";

const HONORS_DEFAULT: HonorsState = { byName: {}, crown: true };

const recSanitize = (raw: unknown): HonorsRec => {
  const r = (raw ?? {}) as Partial<HonorsRec>;
  const arr = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, 64) : []);
  const one = (v: unknown, ok: (s: string) => boolean): string | null => (typeof v === "string" && ok(v) ? v : null);
  const obs = (r.observer ?? 0) as ObserverLv;
  /* v77: هدیه‌های قاب — فقط شکل درست نگه داشته می‌شود */
  const gifts = Array.isArray(r.gifts)
    ? (r.gifts as unknown[])
        .filter((g) => !!g && typeof g === "object")
        .map((g) => g as Partial<FrameGift>)
        .filter((g) => (g.kind === "name" || g.kind === "avatar") && typeof g.id === "string" && !!g.id)
        .map((g) => ({ kind: g.kind, id: g.id as string, at: typeof g.at === "number" ? g.at : Date.now() } as FrameGift))
        .slice(-8)
    : [];
  return {
    frames: arr(r.frames),
    frame: one(r.frame, (s) => !!frameById(s)),
    badges: arr(r.badges),
    badge: one(r.badge, (s) => !!badgeById(s)),
    observer: obs === 1 || obs === 2 ? obs : 0,
    gifts,
  };
};

function honorsSanitize(raw: unknown): HonorsState {
  const s = (raw ?? {}) as Partial<HonorsState>;
  const byName: Record<string, HonorsRec> = {};
  if (s.byName && typeof s.byName === "object") {
    for (const [k, v] of Object.entries(s.byName)) {
      if (typeof k === "string" && k && v && typeof v === "object") byName[k.slice(0, 48)] = recSanitize(v);
    }
  }
  return { byName, crown: typeof s.crown === "boolean" ? s.crown : true };
}

let honorsState: HonorsState | null = null;
const honorsListeners = new Set<() => void>();

function honorsLoad(): HonorsState {
  if (honorsState) return honorsState;
  const res = guardRead(HONORS_KEY, JSON.parse, (v) => !!v && typeof v === "object");
  honorsState = res.value ? honorsSanitize(JSON.parse(res.value)) : { ...HONORS_DEFAULT, byName: {} };
  return honorsState;
}

function honorsPersist(next: HonorsState) {
  honorsState = next;
  guardWrite(HONORS_KEY, JSON.stringify(next));
  honorsListeners.forEach((l) => l());
}

export function getHonors(): HonorsState {
  return honorsLoad();
}

export function setHonors(patch: Partial<HonorsState>) {
  honorsPersist({ ...honorsLoad(), ...patch });
}

export function useHonors(): HonorsState {
  return useSyncExternalStore(
    (l) => {
      honorsListeners.add(l);
      return () => honorsListeners.delete(l);
    },
    () => honorsLoad(),
    () => honorsLoad(),
  );
}

/* ————— نام‌ها — نرمال‌سازی ————— */

export const normHonorsName = (n: string | undefined | null): string =>
  (n || "").trim().toLowerCase().replace(/\s+/g, " ").slice(0, 40);

const emptyRec = (): HonorsRec => ({ frames: [], frame: null, badges: [], badge: null, observer: 0 });

/** رکورد ذخیره‌شده — بدون مقدار پیش‌فرض دمو */
export const storedRecOf = (name: string | undefined | null): HonorsRec | null => {
  const k = normHonorsName(name);
  if (!k) return null;
  return honorsLoad().byName[k] ?? null;
};

/* ————— مقادیر قطعی دمو برای نام‌های بدون رکورد — باشگاه زنده و متنوع ————— */

function demoHash(n: string): number {
  let h = 5381;
  for (let i = 0; i < n.length; i++) h = ((h * 33) ^ n.charCodeAt(i)) >>> 0;
  return h >>> 0;
}

/** قاب دموی قطعی برای نام‌های چت — ۷۵٪ نام‌ها قاب دارند */
export function demoFrameOf(name: string): string | null {
  const h = demoHash(normHonorsName(name));
  if (h % 4 === 0) return null;
  return FRAMES[(h >>> 3) % FRAMES.length].id;
}

/** نشان دموی قطعی — حدود ۴۰٪ نام‌ها یک نشان دارند */
export function demoBadgeOf(name: string): string | null {
  const h = demoHash(normHonorsName(name));
  if (h % 5 > 1) return null;
  return BADGES[(h >>> 6) % BADGES.length].id;
}

/** ناظر دموی قطعی — دو سطح پخش‌شده در باشگاه (چشمِ ناظر کمیاب‌تر از ستاره) */
export function demoObserverOf(name: string): ObserverLv {
  const h = demoHash(normHonorsName(name));
  if (h % 13 === 0) return 2;
  if (h % 7 === 4) return 1;
  return 0;
}

/* ————— نما (view) مؤثر یک نام — رکورد ذخیره‌شده بر دمو مقدم است ————— */

export interface HonorsView {
  frame: FrameDef | null;
  badge: BadgeDef | null;
  observer: ObserverLv;
  /** آیا از رکورد واقعی آمده (نه دمو) */
  real: boolean;
}

export function honorsOf(name: string | undefined | null): HonorsView {
  const rec = storedRecOf(name);
  if (rec) {
    return { frame: frameById(rec.frame) ?? null, badge: badgeById(rec.badge) ?? null, observer: rec.observer, real: true };
  }
  const n = (name || "").trim();
  if (!n) return { frame: null, badge: null, observer: 0, real: false };
  return {
    frame: frameById(demoFrameOf(n)) ?? null,
    badge: badgeById(demoBadgeOf(n)) ?? null,
    observer: demoObserverOf(n),
    real: false,
  };
}

/* ————— تغییرها (اهدای مدیر / خرید / تجهیز) ————— */

function mutateRec(name: string | undefined | null, fn: (r: HonorsRec) => HonorsRec) {
  const k = normHonorsName(name);
  if (!k) return;
  const state = honorsLoad();
  const prev = state.byName[k] ?? emptyRec();
  honorsPersist({ ...state, byName: { ...state.byName, [k]: fn({ ...prev }) } });
}

/** اهدای قاب برای یک نام — v77: هر اهدا به صف صندوقچهٔ هدیه می‌رود تا بازیکن با انیمیشن صندوقچه بازش کند.
 *  v78: خرید از فروشگاه هم ممکن شد — viaGift=false یعنی خرید مستقیم، بدون صندوقچهٔ هدیهٔ مدیریت. */
export function grantFrame(name: string | undefined | null, frameId: string, autoEquip = true, viaGift = true) {
  if (!frameById(frameId)) return;
  mutateRec(name, (r) => {
    const frames = r.frames.includes(frameId) ? r.frames : [...r.frames, frameId];
    const gifts = viaGift ? [...(r.gifts ?? []), { kind: "name" as const, id: frameId, at: Date.now() }].slice(-8) : r.gifts ?? [];
    return { ...r, frames, frame: autoEquip ? frameId : r.frame, gifts };
  });
}

export function equipFrame(name: string | undefined | null, frameId: string | null) {
  mutateRec(name, (r) => ({ ...r, frame: frameId && frameById(frameId) ? frameId : null }));
}

/* ————— v77: صندوقچهٔ هدیهٔ قاب — صف باز‌نشدن‌ها ————— */

/** ثبت یک هدیهٔ قاب در صف بازیکن (قاب اسم از grantFrame، قاب آواتار از grantAvatarFrame) */
export function pushFrameGift(name: string | undefined | null, kind: "name" | "avatar", id: string) {
  mutateRec(name, (r) => ({ ...r, gifts: [...(r.gifts ?? []), { kind, id, at: Date.now() }].slice(-8) }));
}

/** برداشتن همهٔ هدیه‌های باز‌نشده — با باز کردن صندوقچه خالی می‌شود */
export function takeFrameGifts(name: string | undefined | null): FrameGift[] {
  const k = normHonorsName(name);
  if (!k) return [];
  const rec = honorsLoad().byName[k];
  const gifts = rec?.gifts ?? [];
  if (gifts.length > 0) mutateRec(name, (r) => ({ ...r, gifts: [] }));
  return gifts;
}

/** نسخهٔ فقط‌خواندنی صف — برای نشان «صندوق آماده» بدون مصرف */
export function peekFrameGifts(name: string | undefined | null): FrameGift[] {
  const k = normHonorsName(name);
  if (!k) return [];
  return honorsLoad().byName[k]?.gifts ?? [];
}

export function grantBadge(name: string | undefined | null, badgeId: string, autoEquip = false) {
  if (!badgeById(badgeId)) return;
  mutateRec(name, (r) => {
    const badges = r.badges.includes(badgeId) ? r.badges : [...r.badges, badgeId];
    return { ...r, badges, badge: autoEquip ? badgeId : r.badge };
  });
}

export function equipBadge(name: string | undefined | null, badgeId: string | null) {
  mutateRec(name, (r) => ({ ...r, badge: badgeId && badgeById(badgeId) ? badgeId : null }));
}

export function setObserver(name: string | undefined | null, lv: ObserverLv) {
  mutateRec(name, (r) => ({ ...r, observer: lv }));
}

export function revokeBadge(name: string | undefined | null, badgeId: string) {
  mutateRec(name, (r) => ({
    ...r,
    badges: r.badges.filter((b) => b !== badgeId),
    badge: r.badge === badgeId ? null : r.badge,
  }));
}

/** تاج کنار نام مدیر کل در چت — روشن/خاموش */
export function setCrownVisible(on: boolean) {
  honorsPersist({ ...honorsLoad(), crown: on });
}

export const crownVisible = (): boolean => honorsLoad().crown;

/** v59: هدیهٔ «قاب شروع» رایگان به هر بازیکن واقعی — رکورد از اول ساخته می‌شود
 *  تا مقادیر دموی چت روی نام خود بازیکن سقوط نکنند و قاب پیش‌فرض داشته باشد. */
export function ensurePlayerHonors(name: string | undefined | null) {
  const k = normHonorsName(name);
  if (!k) return;
  const st = honorsLoad();
  if (st.byName[k]) return;
  honorsPersist({
    ...st,
    byName: { ...st.byName, [k]: { frames: [STARTER_FRAME], frame: STARTER_FRAME, badges: [], badge: null, observer: 0 } },
  });
}

/* ————— کار خاص نشان فعال — موتور پاداش‌ها ————— */

export interface PerkPack {
  /** ــ٪ پاداش XP پایان مسابقه */
  xp: number;
  /** امتیاز سپر رنک — کسر از جریمهٔ باخت */
  rank: number;
  /** ــ٪ بمب گلد بیشتر برای برد آفلاین */
  gold: number;
  /** ــ٪ شانس جایزهٔ شانس آفلاین */
  luck: number;
  /** ــ٪ تخفیف فروشگاه */
  store: number;
  /** واحد انرژی رایگان بیشتر در روز */
  energy: number;
}

const PERKS_EMPTY: PerkPack = { xp: 0, rank: 0, gold: 0, luck: 0, store: 0, energy: 0 };

/** پاداش‌های نشان فعال یک نام — فقط نشانِ تجهیز‌شده کار می‌کند */
export function perksOf(name: string | undefined | null): PerkPack {
  const { badge } = honorsOf(name);
  if (!badge) return PERKS_EMPTY;
  const out: PerkPack = { ...PERKS_EMPTY };
  switch (badge.perk) {
    case "xp": out.xp = badge.perkVal; break;
    case "rank": out.rank = badge.perkVal; break;
    case "gold": out.gold = badge.perkVal; break;
    case "luck": out.luck = badge.perkVal; break;
    case "store": out.store = badge.perkVal; break;
    case "energy": out.energy = badge.perkVal; break;
    default: break;
  }
  return out;
}

/** رنگ هالهٔ نام در چت — از نشان glow (null = بدون هاله) */
export function chatGlowOf(name: string | undefined | null): string | null {
  const { badge } = honorsOf(name);
  if (badge && badge.perk === "glow") return GLOW_COLORS.glow ?? "#fbbf24";
  return null;
}

/** اورای پروفایل — نشان aura */
export function auraOf(name: string | undefined | null): boolean {
  const { badge } = honorsOf(name);
  return !!badge && badge.perk === "aura";
}

/* ————— اهدای خودکار نشان‌ها — با آمار واقعی بازی ————— */

export interface AutoStats {
  level: number;
  /** مجموع برد همهٔ بازی‌ها */
  wins: number;
  /** برد هر بازی: game → برد */
  gameWins: Record<string, number>;
  /** رپ بازیکن */
  rap: number;
}

/** چک آستانه‌ها و اهدای نشان‌های تازه — فهرست نشان‌های تازه‌اهدا را برمی‌گرداند */
export function runAutoAwards(name: string | undefined | null, stats: AutoStats): BadgeDef[] {
  const k = normHonorsName(name);
  if (!k) return [];
  const rec = storedRecOf(name) ?? emptyRec();
  const fresh: BadgeDef[] = [];
  for (const b of BADGES) {
    if (!b.auto || rec.badges.includes(b.id)) continue;
    const a = b.auto;
    const hit =
      a.kind === "level" ? stats.level >= a.value
      : a.kind === "wins" ? stats.wins >= a.value
      : a.kind === "rap" ? stats.rap >= a.value
      : a.kind === "gameWins" ? (stats.gameWins[a.game ?? ""] ?? 0) >= a.value
      : false;
    if (hit) {
      grantBadge(name, b.id);
      fresh.push(b);
    }
  }
  return fresh;
}

/* ————— قاب فعال برای رندر نام ————— */

/** قاب مؤثر یک نام برای پس‌زمینهٔ نام در چت/پروفایل (null = بدون قاب) */
export function frameOf(name: string | undefined | null): FrameDef | null {
  return honorsOf(name).frame;
}
