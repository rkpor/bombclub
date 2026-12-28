/* ————————————————— تنظیمات کامل کاربر (v52) —————————————————
   مرکز تنظیمات تازهٔ پروفایل: صدا و لرزش، نمایش و تم رنگی، اعلان‌ها،
   حریم خصوصی، ابزار داده (خروجی/ورودی JSON) و درباره.
   همهٔ ترجیحات در «bombclub-prefs-v2» با گارد یکپارچگی ذخیره می‌شود و با
   useSyncExternalStore در UI زنده است. اعمال سراسری در PhoneApp انجام
   می‌شود (اتریبوت‌های data-anim / data-accent / data-density روی ریشه). ———— */

import { useSyncExternalStore } from "react";
import { dataSig, guardRead, guardWrite } from "./vault";
/* v77: قاب آواتار از ترجیحات آزاد خارج شد — مالکیت قاب در game/frames.ts با اهدای مدیریت است */

export type AccentId = "galaxy" | "emerald" | "gold" | "ruby";
export type AnimLevel = "full" | "lite" | "off";
export type Density = "cozy" | "compact";

export interface Prefs {
  /** تم رنگی — متغیرهای CSS روی ریشهٔ اپ اعمال می‌شود */
  accent: AccentId;
  /** سطح انیمیشن — full کامل، lite سبک، off خاموش (همراه prefers-reduced-motion) */
  anim: AnimLevel;
  /** تراکم کارت‌ها */
  density: Density;
  /** لرزش لمسی */
  haptics: boolean;
  /** صدای اعلان */
  notifSound: boolean;
  /** پیش‌نمایش متن اعلان در لیست */
  notifPreview: boolean;
  /** نمایش وضعیت آنلاین من به دوستان */
  showOnline: boolean;
  /** نمایش نشان سطح کنار نامم */
  showLevelBadge: boolean;
  /** گروه‌بندی اعلان‌ها بر اساس امروز/دیروز */
  notifGroups: boolean;
}

export const PREFS_KEY = "bombclub-prefs-v2";

export const DEFAULT_PREFS: Prefs = {
  accent: "galaxy",
  anim: "full",
  density: "cozy",
  haptics: true,
  notifSound: true,
  notifPreview: true,
  showOnline: true,
  showLevelBadge: true,
  notifGroups: true,
};

function sanitize(raw: unknown): Prefs {
  const p = (raw ?? {}) as Partial<Prefs>;
  const one = <T extends string>(v: unknown, allowed: T[], fb: T): T => (allowed.includes(v as T) ? (v as T) : fb);
  return {
    accent: one(p.accent, ["galaxy", "emerald", "gold", "ruby"], DEFAULT_PREFS.accent),
    anim: one(p.anim, ["full", "lite", "off"], DEFAULT_PREFS.anim),
    density: one(p.density, ["cozy", "compact"], DEFAULT_PREFS.density),
    haptics: typeof p.haptics === "boolean" ? p.haptics : DEFAULT_PREFS.haptics,
    notifSound: typeof p.notifSound === "boolean" ? p.notifSound : DEFAULT_PREFS.notifSound,
    notifPreview: typeof p.notifPreview === "boolean" ? p.notifPreview : DEFAULT_PREFS.notifPreview,
    showOnline: typeof p.showOnline === "boolean" ? p.showOnline : DEFAULT_PREFS.showOnline,
    showLevelBadge: typeof p.showLevelBadge === "boolean" ? p.showLevelBadge : DEFAULT_PREFS.showLevelBadge,
    notifGroups: typeof p.notifGroups === "boolean" ? p.notifGroups : DEFAULT_PREFS.notifGroups,
  };
}

let state: Prefs | null = null;
const listeners = new Set<() => void>();

function load(): Prefs {
  if (state) return state;
  const res = guardRead(PREFS_KEY, JSON.parse, (v) => !!v && typeof v === "object");
  state = res.value ? sanitize(JSON.parse(res.value)) : { ...DEFAULT_PREFS };
  return state;
}

function persist(next: Prefs) {
  state = next;
  guardWrite(PREFS_KEY, JSON.stringify(next));
  listeners.forEach((l) => l());
}

export function getPrefs(): Prefs {
  return load();
}

export function setPrefs(patch: Partial<Prefs>) {
  persist({ ...load(), ...patch });
}

export function resetPrefs() {
  persist({ ...DEFAULT_PREFS });
}

export function usePrefs(): [Prefs, (p: Partial<Prefs>) => void] {
  const p = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => load(),
    () => load(),
  );
  return [p, setPrefs];
}

/* ————— تم‌های رنگی — متغیرهای CSS ————— */

export interface AccentTheme {
  id: AccentId;
  name: string;
  desc: string;
  /** دو متغیر اصلی — روی ریشهٔ اپ ست می‌شود */
  accent: string;
  accent2: string;
  /** رنگ چیپ انتخاب */
  swatch: string;
}

export const ACCENTS: AccentTheme[] = [
  { id: "galaxy", name: "بنفش کهکشانی", desc: "تم اصلی بمب کلاب — بنفش و نیلی", accent: "#8b5cf6", accent2: "#4f46e5", swatch: "linear-gradient(135deg,#8b5cf6,#4f46e5)" },
  { id: "emerald", name: "زمردی", desc: "سبز کلاسیک میز بازی", accent: "#10b981", accent2: "#0d9488", swatch: "linear-gradient(135deg,#10b981,#0d9488)" },
  { id: "gold", name: "طلای بمب", desc: "طلایی VIP و لوکس", accent: "#f59e0b", accent2: "#d97706", swatch: "linear-gradient(135deg,#fbbf24,#d97706)" },
  { id: "ruby", name: "یاقوتی", desc: "سرخ پرشور کازینویی", accent: "#f43f5e", accent2: "#be123c", swatch: "linear-gradient(135deg,#fb7185,#be123c)" },
];

export const accentOf = (id: AccentId): AccentTheme => ACCENTS.find((a) => a.id === id) ?? ACCENTS[0];

/* ————— ابزار داده: خروجی / ورودی ————— */

export interface ExportBundle {
  app: "BombClub";
  version: 2;
  at: number;
  prefs: Prefs;
  profile: unknown;
  store: unknown;
}

/** بستهٔ خروجی دادهٔ بازیکن — پروفایل، فروشگاه و تنظیمات */
export function buildExport(): ExportBundle {
  const read = (k: string): unknown => {
    try {
      const raw = localStorage.getItem(k);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  };
  return {
    app: "BombClub",
    version: 2,
    at: Date.now(),
    prefs: load(),
    profile: read("bombclub-profile-v2"),
    store: read("bombclub-store-v1"),
  };
}

/** ورود بستهٔ داده — فقط کلیدهای شناخته‌شده، با پاک‌سازی مقدار */
export function applyImport(rawText: string): { ok: boolean; msg: string } {
  try {
    const b = JSON.parse(rawText) as Partial<ExportBundle>;
    if (b?.app !== "BombClub" || typeof b !== "object") return { ok: false, msg: "این بسته یک خروجی معتبر بمب کلاب نیست" };
    if (b.prefs && typeof b.prefs === "object") persist(sanitize(b.prefs));
    if (b.profile && typeof b.profile === "object") {
      guardWrite("bombclub-profile-v2", JSON.stringify(b.profile));
    }
    if (b.store && typeof b.store === "object") {
      guardWrite("bombclub-store-v1", JSON.stringify(b.store));
    }
    return { ok: true, msg: "بستهٔ داده با موفقیت بازگردانی شد — صفحه تازه‌سازی می‌شود" };
  } catch {
    return { ok: false, msg: "متن ورودی JSON معتبر نیست" };
  }
}

/** حجم گروه‌های حافظهٔ محلی — برای نمودار مصرف */
export function storageUsage(): { groups: Array<{ id: string; label: string; bytes: number }>; total: number } {
  const ids: Array<{ id: string; label: string; match: RegExp }> = [
    { id: "profile", label: "پروفایل و کلاب", match: /^bombclub-profile/ },
    { id: "store", label: "فروشگاه و اقلام", match: /^bombclub-store/ },
    { id: "security", label: "امنیت و نشست‌ها", match: /^bombclub-(sec|sessions|bans|ipbans|tmutes|pinshield|loginlim|errlog)/ },
    { id: "social", label: "گفت‌وگوها و دوستان", match: /^bombclub-(clubchat|dm|group|buddies|support)/ },
    { id: "prefs", label: "تنظیمات", match: /^bombclub-prefs/ },
    { id: "other", label: "سایر داده‌ها", match: /.*/ },
  ];
  let total = 0;
  const acc = new Map<string, number>();
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      const bytes = (localStorage.getItem(k) ?? "").length + k.length;
      const g = ids.find((x) => x.match.test(k))!;
      acc.set(g.id, (acc.get(g.id) ?? 0) + bytes);
      total += bytes;
    }
  } catch {
    /* noop */
  }
  return {
    groups: ids.map((g) => ({ id: g.id, label: g.label, bytes: acc.get(g.id) ?? 0 })),
    total,
  };
}

/** امضای داده هم در ابزار داده دیده شود */
export const sigOf = dataSig;

/* ————— لرزش لمسی — به تنظیم کاربر و پشتیبانی مرورگر احترام می‌گذارد ————— */
export function haptic(pattern: number | number[]) {
  try {
    if (!load().haptics) return;
    navigator.vibrate?.(pattern);
  } catch {
    /* noop */
  }
}
