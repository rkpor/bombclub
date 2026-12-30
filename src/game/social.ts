/* ————————————————— شبکهٔ اجتماعی کلاب — نسخهٔ ۶۱ (واقعی‌شده در ۹۳) —————————————————
   پروفایل عمومی به سبک اینستاگرام + دنبال کردن:

   · فهرست بازیکنان باشگاه — کاربران واقعی سرور (serverUsers) + حساب واقعی خود بازیکن.
     v93: هیچ آمار ساختگی‌ای از هش نام ساخته نمی‌شود؛ لول، برد/باخت، رنک هر بازی،
     روز عضویت و شمارندهٔ دنبال‌کنندهٔ همه از رجیستری واقعی سرور
     (levelBadge.setRealUsersIndex) می‌آید. نام ناشناخته = صفر واقعی.
   · دنبال کردن — گراف واقعی روی سرور (followEdges در db.json): هر دنبال‌کردن
     با POST /api/social/follow ثبت می‌شود و شمارنده‌ها از سرور می‌آیند.
   · برترین‌ها — سکوی قهرمانی لابی از دل همین رستر با ترتیب رپ/لول.

   ذخیرهٔ محلی فقط «فهرست دنبال‌شده‌های من» برای حالت آفلاین؛ حالت زنده منبع حقیقت سرور است. ———— */

import { useSyncExternalStore } from "react";
import { guardRead, guardWrite } from "./vault";
import { AVATARS } from "../lib/data"; /* v92: نام‌های دمو (CHAT_USERS) حذف شد — رستر فقط از کاربران واقعی سرور می‌آید */
import { demoLevelOf, realUserOf } from "./levelBadge";
import { rankTierOf, type RankTier, gameRankGetState } from "./gameRank";
import { honorsOf } from "./honors";

/* ————— رستر اعضا ————— */

export interface ClubMember {
  name: string;
  level: number;
  /** خودِ بازیکن هستیم؟ */
  self: boolean;
  /** حاضر در چت باشگاه (نقطهٔ سبز) */
  online: true;
  /** آمار واقعی سرور */
  wins: number;
  losses: number;
  matches: number;
  winRate: number;
  rp: number;
  /** روز عضویت واقعی (نسبت به امروز) */
  joinedDaysAgo: number;
  bio: string;
  bioEn: string;
}

const hash = (n: string): number => {
  let h = 2166136261;
  const s = (n || "").trim().toLowerCase();
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0);
};

/** بیوی خنثی واقعی — هیچ متن ساختگی‌ای برای کسی ساخته نمی‌شود */
const DEFAULT_BIO = { fa: "عضو باشگاه بمب کلاب", en: "BombClub member" };

/** آمار واقعی یک نام از رجیستری سرور — نام ناشناخته = همهٔ صفر */
export function memberStats(name: string): { wins: number; losses: number; matches: number; winRate: number; rp: number; joinedDaysAgo: number } {
  const u = realUserOf(name);
  if (!u) return { wins: 0, losses: 0, matches: 0, winRate: 0, rp: 0, joinedDaysAgo: 0 };
  const wins = Math.max(0, Math.round(u.wins || 0));
  const losses = Math.max(0, Math.round(u.losses || 0));
  const matches = wins + losses;
  /* رپ واقعی = مجموع امتیاز رنک هر بازی از دیتابیس */
  const rp = Object.values(u.scores || {}).reduce((s, g) => s + Math.max(0, Math.round(g?.rating || 0)), 0);
  const joinedDaysAgo = u.createdAt ? Math.max(0, Math.floor((Date.now() - u.createdAt) / 86_400_000)) : 0;
  return { wins, losses, matches, winRate: Math.round((wins / Math.max(1, matches)) * 100), rp, joinedDaysAgo };
}

/** بیو واقعی — پیش‌فرض خنثی؛ در نسخهٔ بعد بیوی قابل‌ویرایش اضافه می‌شود */
export function memberBio(_name: string): { fa: string; en: string } {
  return { ...DEFAULT_BIO };
}

/** رنک واقعی یک نام در یک بازی — امتیاز واقعی دیتابیس سرور؛ ناشناخته = صفر */
export function demoRankPts(name: string, game: string, _salt = 0): number {
  const u = realUserOf(name);
  if (!u) return 0;
  return Math.max(0, Math.round(u.scores?.[game]?.rating || 0));
}

/** رستر کامل اعضا — خود بازیکن همیشه سرِ فهرست حاضران — v93: همهٔ آمار واقعی سرور */
export function clubMembers(selfName: string | undefined | null, extraNames: string[] = []): ClubMember[] {
  const me = (selfName || "").trim();
  const out: ClubMember[] = [];
  const seen = new Set<string>();
  const push = (name: string, self: boolean) => {
    const key = name.trim().toLowerCase();
    if (!key || seen.has(key)) return;
    seen.add(key);
    const st = memberStats(name);
    out.push({
      name: name.trim(),
      level: demoLevelOf(name),
      self,
      online: true,
      ...st,
      bio: DEFAULT_BIO.fa,
      bioEn: DEFAULT_BIO.en,
    });
  };
  if (me) push(me, true);
  for (const n of extraNames) push(n, false);
  return out;
}

/** برترین‌های کلاب برای سکوی لابی — بر اساس رپ واقعی؛ v93: فقط از کاربران واقعی سرور */
export function clubTopMembers(selfName: string | undefined | null, limit = 3, extraNames: string[] = []): ClubMember[] {
  return clubMembers(selfName, extraNames)
    .filter((m) => !m.self)
    .sort((a, b) => b.rp - a.rp)
    .slice(0, limit);
}

/* ————— گراف دنبال کردن — واقعی روی سرور (v93) ————— */

export interface SocialState {
  /** اعضایی که خودم دنبال می‌کنم (کلید نام نرمال‌شده) */
  following: string[];
}

export const SOCIAL_KEY = "bombclub-social-v1";

const SOCIAL_DEFAULT: SocialState = { following: [] };

const normName = (n: string | undefined | null): string => ((n || "") as string).trim().toLowerCase().replace(/\s+/g, " ").slice(0, 40);

function socialSanitize(raw: unknown): SocialState {
  const s = (raw ?? {}) as Partial<SocialState>;
  const following = Array.isArray(s.following)
    ? [...new Set(s.following.filter((x) => typeof x === "string").map(normName).filter(Boolean))].slice(0, 200)
    : [];
  return { following };
}

let socialState: SocialState | null = null;
const socialListeners = new Set<() => void>();

function socialLoad(): SocialState {
  if (socialState) return socialState;
  const res = guardRead(SOCIAL_KEY, JSON.parse, (v) => !!v && typeof v === "object");
  socialState = res.value ? socialSanitize(JSON.parse(res.value)) : { ...SOCIAL_DEFAULT };
  return socialState;
}

function socialPersist(next: SocialState) {
  socialState = next;
  guardWrite(SOCIAL_KEY, JSON.stringify(next));
  socialListeners.forEach((l) => l());
}

export function getSocial(): SocialState {
  return socialLoad();
}

export function useSocial(): SocialState {
  return useSyncExternalStore(
    (l) => {
      socialListeners.add(l);
      return () => socialListeners.delete(l);
    },
    () => socialLoad(),
    () => socialLoad(),
  );
}

/* ————— v93: مسیر واقعی دنبال‌کردن — store.tsx این حمل‌ونقل را با apiClient پر می‌کند ————— */

type FollowTransport = {
  follow: (name: string) => Promise<void>;
  unfollow: (name: string) => Promise<void>;
};

let followTransport: FollowTransport | null = null;

export function setFollowTransport(t: FollowTransport | null): void {
  followTransport = t;
}

/** همگام‌سازی فهرست دنبال‌شده‌ها با حقیقت سرور (بعد از هر bootstrap) */
export function setSocialFollowing(names: string[]): void {
  const cur = socialLoad();
  const next = [...new Set((names || []).map(normName).filter(Boolean))].slice(0, 200);
  if (next.join("\u0001") === cur.following.join("\u0001")) return;
  socialPersist({ ...cur, following: next });
}

/** آیا «من» این نام را دنبال می‌کنم؟ */
export function isFollowing(name: string | undefined | null, selfName?: string | undefined | null): boolean {
  const me = normName(selfName ?? "");
  const k = normName(name);
  if (!k || (me && k === me)) return false;
  return socialLoad().following.includes(k);
}

/** دنبال کردن — true = تازه دنبال شد، false = از قبل دنبال بود */
export function followMember(name: string | undefined | null, selfName?: string | undefined | null): boolean {
  const me = normName(selfName);
  const k = normName(name);
  if (!k || (me && k === me)) return false;
  const st = socialLoad();
  if (st.following.includes(k)) return false;
  socialPersist({ ...st, following: [...st.following, k] });
  followTransport?.follow(k).catch(() => {
    /* خطای شبکه — دفعهٔ بعد همگام سرور درستش می‌کند */
  });
  return true;
}

/** لغو دنبال کردن — true = لغو شد */
export function unfollowMember(name: string | undefined | null, _selfName?: string | undefined | null): boolean {
  const k = normName(name);
  if (!k) return false;
  const st = socialLoad();
  if (!st.following.includes(k)) return false;
  socialPersist({ ...st, following: st.following.filter((x) => x !== k) });
  followTransport?.unfollow(k).catch(() => {
    /* خطای شبکه — همگام سرور درستش می‌کند */
  });
  return true;
}

/** شمارندهٔ دنبال‌کنندهٔ واقعی یک عضو — از دیتابیس سرور؛ ناشناخته = صفر */
export function followersOf(name: string | undefined | null): number {
  const u = realUserOf(name);
  return u ? Math.max(0, Math.round(u.followers || 0)) : 0;
}

/** شمارندهٔ دنبال‌شدهٔ واقعی یک عضو — از دیتابیس سرور */
export function followingCountOf(name: string | undefined | null): number {
  const u = realUserOf(name);
  return u ? Math.max(0, Math.round(u.followingCount || 0)) : 0;
}

/** شمارندهٔ دنبال‌کنندهٔ «خودم» — واقعی از سرور (بدون هیچ عدد ساختگی) */
export function myFollowersDisplay(selfName: string | undefined | null): number {
  return followersOf(selfName);
}

/* ————— رنک‌های نمایشی پروفایل عمومی ————— */

export interface MemberRankView {
  game: string;
  label: string;
  labelEn: string;
  pts: number;
  tier: RankTier;
}

export const MEMBER_RANK_GAMES: Array<{ id: string; fa: string; en: string }> = [
  { id: "hokm", fa: "حکم کلاسیک", en: "Classic Hokm" },
  { id: "shelem", fa: "شلم حرفه‌ای", en: "Pro Shelem" },
  { id: "spades", fa: "حکم اسپیک", en: "Spades" },
  { id: "backgammon", fa: "تخته نرد", en: "Backgammon" },
  { id: "football", fa: "فوتبال انگشتی", en: "Finger Football" },
  { id: "paintball", fa: "پینت‌بال", en: "Paintball" },
];

/** رنک‌های یک عضو برای کارت پروفایل عمومی — خود بازیکن از رنک واقعی، بقیه از دیتابیس سرور */
export function memberRanks(name: string, selfName?: string | undefined | null): MemberRankView[] {
  const self = normName(selfName ?? "");
  const me = normName(name);
  return MEMBER_RANK_GAMES.map((g) => {
    let pts = 0;
    if (self && me === self) {
      pts = gameRankPtsOfSelf(name, g.id);
    } else {
      pts = demoRankPts(name, g.id, 0);
    }
    return { game: g.id, label: g.fa, labelEn: g.en, pts, tier: rankTierOf(pts) };
  });
}

/** رنک واقعی خود بازیکن (بدون سقوط به دمو) */
function gameRankPtsOfSelf(name: string, game: string): number {
  try {
    const st = gameRankGetState();
    const key = normName(name);
    const acc = st.byName[key]?.[game];
    return acc?.pts ?? 0;
  } catch {
    return 0;
  }
}

/** نشان فعال و قاب یک نام — میان‌بر برای شیت پروفایل */
export function memberHonors(name: string) {
  return honorsOf(name);
}

/** آواتار قطعی یک نام — هر عضو چهرهٔ ثابت خودش را دارد (نقشهٔ هویتی بصری، نه داده) */
export function fakeAvatarOf(name: string | undefined | null): string {
  const list = AVATARS;
  const h = hash(`av::${normName(name)}`);
  return list[Math.min(list.length - 1, h % list.length)].img;
}

/** آواتار واقعی: عکس پروفایل تلگرام کاربر؛ اگر نبود، آواتار پیش‌فرض */
export function avatarOf(name: string | undefined | null): string {
  const photo = realUserOf(name)?.photo;
  return photo ? photo : fakeAvatarOf(name);
}
