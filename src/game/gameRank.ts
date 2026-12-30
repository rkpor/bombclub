/* ————————————————— رنک‌بندی هر بازی (Game Ranks — v58) —————————————————
   رنک‌بندی تخصصی بخش بازی‌ها: هر بازی (حکم، شلم، اسپیک، نرد، فوتبال انگشتی)
   رنک مستقل خودش را دارد — با برد و باخت در همان بازی، امتیاز رنک همان بازی
   کم و زیاد می‌شود و بازیکن از آهنی تا افسانه‌ای بالا می‌رود.

   · برد آنلاین +۴۰ · برد آفلاین +۲۴ · مساوی +۱۰ · باخت −۱۰ (کف صفر)
   · برد تورنومنت دو برابر محاسبه می‌شود
   · ۷ تیر رنک با نشان متحرک اختصاصی (گیف WebP)
   · لیدربورد مستقل هر بازی + رتبهٔ بازیکن در آن
   · حافظهٔ امن: دادهٔ خراب ترمیم می‌شود و NaN هرگز وارد نمی‌شود
—————————————————————————————————————————————————————————— */

import { useSyncExternalStore } from "react";
import { tuneNum } from "@/lib/tune"; /* v81 نرخ‌های رنک + v82 اقتصاد ۲ */

export type GameRankId = "hokm" | "shelem" | "spades" | "backgammon" | "football" | "paintball" | "royale";

export interface GameRankStats {
  pts: number;
  wins: number;
  losses: number;
  draws: number;
  /** آخرین تغییر امتیاز برای نمایش */
  history: Array<{ ts: number; amount: number; label: string }>;
}

export interface GameRankState {
  /** نام بازیکن → شناسهٔ بازی → حساب رنک */
  byName: Record<string, Record<string, GameRankStats>>;
}

const KEY = "bombclub-gamerank-v1";
/** v81: سابقهٔ رنک از پنل مدیریت کنترل می‌شود (۵ تا ۵۰ — پیش‌فرض ۱۲ مثل نسخه‌های قبل) */
const histMax = (): number => Math.max(5, Math.min(50, Math.round(tuneNum("rankHistoryMax", 12))));

/* امتیازهای نتیجه — v81: از استودیو به‌روزرسانی پنل مدیریت خوانده می‌شوند */
export const RANK_WIN_ONLINE = 40;
export const RANK_WIN_OFFLINE = 24;
export const RANK_DRAW = 10;
export const RANK_LOSS = -10;
const rpOnline = (): number => tuneNum("ecoRpOnline", RANK_WIN_ONLINE);
const rpOffline = (): number => tuneNum("ecoRpOffline", RANK_WIN_OFFLINE);
const rpDraw = (): number => tuneNum("ecoRpDraw", RANK_DRAW);
const rpLoss = (): number => tuneNum("ecoRpLoss", RANK_LOSS);

export interface RankTier {
  id: string;
  min: number;
  fa: string;
  en: string;
  /** رنگ چیپ و پیش‌رفت */
  color: string;
  color2: string;
  /** نشان متحرک (گیف) */
  gif: string;
}

import { perksOf } from "./honors"; /* v59: سپر رنک نشان‌های سیستمی */
import ironGif from "@/assets/ranks/iron.webp";
import bronzeGif from "@/assets/ranks/bronze.webp";
import silverGif from "@/assets/ranks/silver.webp";
import goldGif from "@/assets/ranks/gold.webp";
import platinumGif from "@/assets/ranks/platinum.webp";
import diamondGif from "@/assets/ranks/diamond.webp";
import legendGif from "@/assets/ranks/legend.webp";

export const RANK_TIERS: RankTier[] = [
  { id: "iron", min: 0, fa: "آهنی", en: "Iron", color: "#9ca3af", color2: "#5d6672", gif: ironGif },
  { id: "bronze", min: 150, fa: "برنزی", en: "Bronze", color: "#e0a970", color2: "#8a5225", gif: bronzeGif },
  { id: "silver", min: 400, fa: "نقره‌ای", en: "Silver", color: "#e2e8f0", color2: "#94a3b8", gif: silverGif },
  { id: "gold", min: 800, fa: "طلایی", en: "Gold", color: "#ffdd7a", color2: "#e29013", gif: goldGif },
  { id: "platinum", min: 1400, fa: "پلاتینی", en: "Platinum", color: "#7ee8d2", color2: "#0f9d8c", gif: platinumGif },
  { id: "diamond", min: 2200, fa: "الماسی", en: "Diamond", color: "#8fb8ff", color2: "#2f5fe0", gif: diamondGif },
  { id: "legend", min: 3200, fa: "افسانه‌ای", en: "Legendary", color: "#ff9c6e", color2: "#cf2214", gif: legendGif },
];

/** تیر رنک از امتیاز — ورودی خراب هم امن است */
export function rankTierOf(pts: number): RankTier {
  const p = Number.isFinite(pts) ? Math.max(0, Math.floor(pts)) : 0;
  let out = RANK_TIERS[0];
  for (const t of RANK_TIERS) if (p >= t.min) out = t;
  return out;
}

/** تیر بعدی و درصد پیش‌رفت داخل تیر فعلی */
export function rankProgressOf(pts: number): { tier: RankTier; next: RankTier | null; pct: number; toNext: number } {
  const p = Number.isFinite(pts) ? Math.max(0, Math.floor(pts)) : 0;
  const idx = RANK_TIERS.reduce((acc, t, i) => (p >= t.min ? i : acc), 0);
  const tier = RANK_TIERS[idx];
  const next = idx + 1 < RANK_TIERS.length ? RANK_TIERS[idx + 1] : null;
  if (!next) return { tier, next: null, pct: 100, toNext: 0 };
  const span = next.min - tier.min;
  const pct = Math.max(0, Math.min(100, Math.round(((p - tier.min) / span) * 100)));
  return { tier, next, pct, toNext: Math.max(0, next.min - p) };
}

/* ————— حافظهٔ امن (الگوی rap.ts با ترمیم دادهٔ خراب) ————— */
const FALLBACK = (): GameRankState => ({ byName: {} });

const sanitizeStats = (v: unknown): GameRankStats => {
  const o = (v && typeof v === "object" ? v : {}) as Partial<GameRankStats>;
  const num = (x: unknown) => (Number.isFinite(Number(x)) ? Math.max(0, Math.floor(Number(x))) : 0);
  const hist = Array.isArray(o.history)
    ? o.history
        .filter((h) => h && typeof h === "object")
        .slice(0, histMax())
        .map((h) => ({ ts: Number((h as { ts?: number }).ts) || 0, amount: Math.round(Number((h as { amount?: number }).amount)) || 0, label: String((h as { label?: unknown }).label ?? "") }))
    : [];
  return {
    pts: num(o.pts),
    wins: num(o.wins),
    losses: num(o.losses),
    draws: num(o.draws),
    history: hist,
  };
};

const store = (() => {
  let state: GameRankState | null = null;
  let version = 0;
  const listeners = new Set<() => void>();
  const get = (): GameRankState => {
    if (state) return state;
    try {
      const raw = localStorage.getItem(KEY);
      const parsed = raw ? (JSON.parse(raw) as GameRankState) : null;
      if (parsed && typeof parsed === "object" && parsed.byName && typeof parsed.byName === "object") {
        const clean: GameRankState = { byName: {} };
        for (const [n, games] of Object.entries(parsed.byName)) {
          if (!games || typeof games !== "object") continue;
          clean.byName[n] = {};
          for (const [g, st] of Object.entries(games)) clean.byName[n][g] = sanitizeStats(st);
        }
        state = clean;
      } else {
        state = FALLBACK();
      }
    } catch {
      state = FALLBACK();
    }
    return state;
  };
  const set = (next: GameRankState) => {
    state = next;
    version++;
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* noop — حافظهٔ مسدود */
    }
    listeners.forEach((l) => l());
  };
  return {
    get,
    set,
    version: () => version,
    subscribe: (l: () => void) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
  };
})();

/* v82: نسخهٔ دادهٔ رنک — جدول‌های لیگ با هر مسابقه زنده به‌روز می‌شوند
   (اشتراک خام از پیش با gameRankSubscribe/store.subscribe در دسترس است) */
export const gameRankVersion = (): number => store.version();

/** v82: تازه‌سازی دستی همهٔ مشترک‌های رنک/لیگ — کنش استودیو مدیریت */
export function gameRankTouch(): void {
  const cur = store.get();
  store.set({ byName: { ...cur.byName } });
}

const cleanName = (name: string) => (name || "").trim() || "بازیکن";

/** v82: طول زنجیرهٔ برد فعلی از سر تاریخچهٔ رنک (برای پاداش زنجیرهٔ برد) */
function streakOf(stats?: GameRankStats): number {
  let n = 0;
  for (const h of stats?.history ?? []) {
    if (h.amount > 0) n++;
    else break;
  }
  return Math.min(5, n);
}
export const gameRankOf = (name: string, gameId: GameRankId | string): GameRankStats => {
  const s = store.get();
  const games = s.byName[cleanName(name)];
  return (games && games[gameId]) || { pts: 0, wins: 0, losses: 0, draws: 0, history: [] };
};

export function useGameRank(name: string, gameId: GameRankId | string): GameRankStats {
  const state = useSyncExternalStore(store.subscribe, store.get, store.get);
  const games = state.byName[cleanName(name)];
  return (games && games[gameId]) || { pts: 0, wins: 0, losses: 0, draws: 0, history: [] };
}

/** دسترسی خام حافظه برای واچرهای سراسری (جشن ارتقای رنک) */
export const gameRankSubscribe = store.subscribe;
export const gameRankGetState = store.get;

export interface GameRankResult {
  pts: number;
  gained: number;
  tier: RankTier;
  prevTier: RankTier;
  tierUp: boolean;
}

/** ثبت نتیجهٔ یک مسابقه در رنک همان بازی */

export function addGameResult(
  name: string,
  gameId: GameRankId | string,
  res: { won?: boolean; draw?: boolean; online?: boolean; tournament?: boolean; /** v61: رویداد دوبرابر — فقط برد و مساوی ×۲ */ mult?: number },
): GameRankResult {
  const k = cleanName(name);
  const s = store.get();
  const games = s.byName[k] ?? {};
  const acc = games[gameId] ?? { pts: 0, wins: 0, losses: 0, draws: 0, history: [] };
  const won = !!res.won && !res.draw;
  const draw = !!res.draw;
  let gain: number;
  /* v61: رویداد دوبرابر — برد و مساوی با ضریب رویداد؛ جریمهٔ باخت هرگز دوبرابر نمی‌شود */
  const evMult = res.mult && res.mult > 1 ? res.mult : 1;
  /* v82: پاداش زنجیرهٔ برد — به‌ازای هر برد پیوستهٔ اخیر، این مقدار رنک اضافه می‌شود (پیش‌فرض خاموش) */
  const streakBonus = won && !draw ? Math.max(0, Math.min(10, tuneNum("ecoStreakRank", 0))) * streakOf(s.byName[k]?.[gameId]) : 0;
  if (draw) gain = rpDraw() * evMult;
  else if (won) gain = (res.online ? rpOnline() : rpOffline()) * (res.tournament ? 2 : 1) * evMult + streakBonus;
  else {
    /* v59: سپر رنک نشان سیستمی — با نشانِ سپر، جریمهٔ باخت کمتر می‌شود (b01 +۵، b16 +۸، b23 +۹)
       v82: سقف سپر از استودیو (ecoShieldCap، پیش‌فرض ۹ = بی‌تغییر) */
    const cap = Math.round(tuneNum("ecoShieldCap", 9));
    const shield = Math.max(0, Math.min(cap, Math.round(perksOf(k).rank)));
    gain = rpLoss() + shield;
  }
  if (!Number.isFinite(gain)) gain = 0;
  const prevPts = Math.max(0, acc.pts);
  /* v82: کف امتیاز رنک — امتیاز هرگز زیر این مقدار نمی‌رود (پیش‌فرض صفر = بی‌تغییر) */
  const floor = Math.max(0, Math.round(tuneNum("ecoRankFloor", 0)));
  const nextPts = Math.max(floor, prevPts + gain);
  const prevTier = rankTierOf(prevPts);
  const tier = rankTierOf(nextPts);
  const label = `${gameId} · ${draw ? "مساوی" : won ? (res.online ? "برد آنلاین" : "برد آفلاین") : "باخت"}${res.tournament ? " · تورنومنت" : ""}`;
  const next: GameRankState = {
    byName: {
      ...s.byName,
      [k]: {
        ...games,
        [gameId]: {
          pts: nextPts,
          wins: acc.wins + (won ? 1 : 0),
          losses: acc.losses + (!won && !draw ? 1 : 0),
          draws: acc.draws + (draw ? 1 : 0),
          history: [{ ts: Date.now(), amount: gain, label }, ...acc.history].slice(0, histMax()),
        },
      },
    },
  };
  store.set(next);
  return { pts: nextPts, gained: gain, tier, prevTier, tierUp: tier.id !== prevTier.id && nextPts > prevPts };
}

/* ————— v65: مهاجرت نام — تغییر شناسهٔ بازی (Change ID) ————— */
export function renameGameRank(oldName: string, newName: string): void {
  const s = store.get();
  const from = cleanName(oldName);
  const to = cleanName(newName);
  const games = s.byName[from];
  if (!games || from === to) return;
  const byName = { ...s.byName };
  delete byName[from];
  /* اگر مقصد از قبل رنک داشت، امتیازها در هر بازی جمع می‌شوند */
  const prevGames = byName[to];
  if (prevGames) {
    const merged: Record<string, GameRankStats> = { ...prevGames };
    for (const [g, st] of Object.entries(games)) {
      const p = merged[g];
      merged[g] = p
        ? {
            pts: p.pts + st.pts,
            wins: p.wins + st.wins,
            losses: p.losses + st.losses,
            draws: p.draws + st.draws,
            history: [...st.history, ...p.history].slice(0, histMax()),
          }
        : st;
    }
    byName[to] = merged;
  } else {
    byName[to] = games;
  }
  store.set({ byName });
}

/** v59: اهدای رنک از پنل مدیریت — تنظیم مستقیم امتیاز رنک یک بازیکن در یک بازی */
export function setGameRankPts(name: string, gameId: GameRankId | string, pts: number): GameRankResult {
  const k = cleanName(name);
  const s = store.get();
  const games = s.byName[k] ?? {};
  const acc = games[gameId] ?? { pts: 0, wins: 0, losses: 0, draws: 0, history: [] };
  const prevPts = Math.max(0, acc.pts);
  const nextPts = Math.max(0, Number.isFinite(pts) ? Math.min(999_999, Math.round(pts)) : 0);
  const prevTier = rankTierOf(prevPts);
  const tier = rankTierOf(nextPts);
  const gain = nextPts - prevPts;
  const label = `${gameId} · اهدای رنک از پنل (${gain >= 0 ? "+" : "−"}${Math.abs(gain)})`;
  const next: GameRankState = {
    byName: {
      ...s.byName,
      [k]: {
        ...games,
        [gameId]: {
          pts: nextPts,
          wins: acc.wins,
          losses: acc.losses,
          draws: acc.draws,
          history: [{ ts: Date.now(), amount: gain, label }, ...acc.history].slice(0, histMax()),
        },
      },
    },
  };
  store.set(next);
  return { pts: nextPts, gained: gain, tier, prevTier, tierUp: tier.id !== prevTier.id && nextPts > prevPts };
}

/** لیدربورد رنک یک بازی — برترین‌های کلاب در همان بازی */
export const gameRankLeaderboard = (gameId: GameRankId | string, limit = 10): Array<{ name: string; pts: number; tier: RankTier }> =>
  Object.entries(store.get().byName)
    .map(([n, games]) => ({ name: n, pts: games?.[gameId]?.pts ?? 0 }))
    .filter((r) => r.pts > 0)
    .sort((a, b) => b.pts - a.pts)
    .slice(0, limit)
    .map((r) => ({ ...r, tier: rankTierOf(r.pts) }));

/* ————— v82: لیگ رسمی هر بازی — جدول کامل با برد/باخت/مساوی ————— */
export interface LeagueRow {
  name: string;
  pts: number;
  wins: number;
  losses: number;
  draws: number;
  played: number;
  tier: RankTier;
}

/** جدول کامل لیگ یک بازی — همهٔ بازیکنانِ امتیازدار، مرتب بر اساس امتیاز رنک */
export const gameLeagueTable = (gameId: GameRankId | string): LeagueRow[] =>
  Object.entries(store.get().byName)
    .map(([n, games]) => {
      const st = games?.[gameId];
      return {
        name: n,
        pts: st?.pts ?? 0,
        wins: st?.wins ?? 0,
        losses: st?.losses ?? 0,
        draws: st?.draws ?? 0,
        played: (st?.wins ?? 0) + (st?.losses ?? 0) + (st?.draws ?? 0),
      };
    })
    .filter((r) => r.pts > 0 || r.played > 0)
    .sort((a, b) => b.pts - a.pts || b.wins - a.wins || a.losses - b.losses)
    .map((r) => ({ ...r, tier: rankTierOf(r.pts) }));

/** رتبهٔ بازیکن در لیدربورد یک بازی (۱-مبنا؛ 0 اگر امتیازی ندارد) */
export function gameRankPosition(name: string, gameId: GameRankId | string): { rank: number; total: number } {
  const k = cleanName(name);
  const rows = gameRankLeaderboard(gameId, 9999);
  const idx = rows.findIndex((r) => r.name === k);
  return { rank: idx >= 0 ? idx + 1 : 0, total: rows.length };
}

/** برچسب فارسی بازی برای پیام‌ها — v79: + پینت‌بال */
export const GAME_RANK_LABEL: Record<string, string> = {
  hokm: "حکم کلاسیک",
  shelem: "شلم حرفه‌ای",
  spades: "حکم اسپیک",
  backgammon: "تخته نرد حرفه‌ای",
  football: "فوتبال انگشتی",
  paintball: "پینت‌بال",
  royale: "بمب رویال",
};
