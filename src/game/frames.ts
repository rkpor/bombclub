/**
 * v91 — قاب‌های آواتار بمب کلاب — «فقط قاب‌های بازیکن»
 * ─────────────────────────────────────────────
 * به درخواست مالک («این قاب‌های دور عکس پروفایل که ادمین و ابرمدیر دارن حذف کن»):
 *  · قاب‌های خودکارِ نقش‌های کادر — سپر ابرمدیر، بال‌وتاج مدیر، بال‌های ناظر
 *    و حلقهٔ رسمی — کامل حذف شدند؛ هیچ قابی دیگر خودکارِ نقش مدیریتی نیست
 *    و هیچ حساب کادری قاب پیش‌فرض ندارد.
 *  · دو قاب «موج فیروزه‌ای» و «تاج قهرمانی سکو» باقی‌اند — خرید از فروشگاه
 *    (v78) یا اهدای مدیریت با صندوقچهٔ هدیه (v77).
 * هندسهٔ سوراخ هر قاب (holeCx/holeCy/holeDw/aspect) از خط تولید برش می‌آید
 * تا حلقه دقیقاً روی دایرهٔ آواتار بنشیند.
 */

import f5 from '@/assets/frames/f5-wave.webp';
import f6 from '@/assets/frames/f6-champion.webp';
import { useSyncExternalStore } from "react";
import { guardRead, guardWrite } from "./vault";
import { pushFrameGift } from "./honors";

export type AvatarFrameId = 'wave' | 'champion';

export interface AvatarFrameMeta {
  img: string;
  fa: string;
  en: string;
  /** مرکز و قطر سوراخ (کسری از پهنای تصویر) + نسبت ارتفاع/پهنا */
  holeCx: number;
  holeCy: number;
  holeDw: number;
  aspect: number;
}

export const AVATAR_FRAMES: Record<AvatarFrameId, AvatarFrameMeta> = {
  wave: { img: f5, fa: 'موج فیروزه‌ای', en: 'Turquoise Wave', holeCx: 0.5, holeCy: 0.5, holeDw: 0.671, aspect: 0.9725 },
  champion: { img: f6, fa: 'تاج قهرمانی سکو', en: 'Champion Wreath', holeCx: 0.4953, holeCy: 0.4948, holeDw: 0.5024, aspect: 1.0 },
};

export const FRAME_IDS: AvatarFrameId[] = ['wave', 'champion'];

/** قاب‌های قابل‌اهدای مدیریت — همهٔ قاب‌های باقی‌مانده */
export const GIFTABLE_AVATAR_FRAME_IDS: AvatarFrameId[] = ['wave', 'champion'];

/* ————— مالکیت قاب آواتار به‌ازای نام — فقط با اهدای مدیریت یا خرید فروشگاه ————— */

export interface AvatarFrameRec {
  /** قاب‌های اهدایی دارایی */
  owned: AvatarFrameId[];
  /** قاب فعال روی عکس پروفایل */
  frame: AvatarFrameId | null;
}

interface AvaFrameState {
  byName: Record<string, AvatarFrameRec>;
}

export const AVAFRAMES_KEY = "bombclub-avaframes-v1";

const AVAFRAMES_DEFAULT: AvaFrameState = { byName: {} };

const AVA_FRAME_IDS: AvatarFrameId[] = ["wave", "champion"];

const avaRecSanitize = (raw: unknown): AvatarFrameRec => {
  const r = (raw ?? {}) as Partial<AvatarFrameRec>;
  const owned = Array.isArray(r.owned)
    ? (r.owned as unknown[]).filter((x): x is AvatarFrameId => typeof x === "string" && (AVA_FRAME_IDS as string[]).includes(x)).slice(0, 8)
    : [];
  const frame = typeof r.frame === "string" && (AVA_FRAME_IDS as string[]).includes(r.frame) ? (r.frame as AvatarFrameId) : null;
  return { owned, frame: frame && owned.includes(frame) ? frame : null };
};

function avaFramesSanitize(raw: unknown): AvaFrameState {
  const s = (raw ?? {}) as Partial<AvaFrameState>;
  const byName: Record<string, AvatarFrameRec> = {};
  if (s.byName && typeof s.byName === "object") {
    for (const [k, v] of Object.entries(s.byName)) {
      if (typeof k === "string" && k && v && typeof v === "object") byName[k.slice(0, 48)] = avaRecSanitize(v);
    }
  }
  return { byName };
}

let avaFramesState: AvaFrameState | null = null;
const avaFramesListeners = new Set<() => void>();

function avaFramesLoad(): AvaFrameState {
  if (avaFramesState) return avaFramesState;
  const res = guardRead(AVAFRAMES_KEY, JSON.parse, (v) => !!v && typeof v === "object");
  avaFramesState = res.value ? avaFramesSanitize(safeJsonParse(res.value)) : { ...AVAFRAMES_DEFAULT, byName: {} };
  return avaFramesState;
}

function safeJsonParse(v: string): unknown {
  try {
    return JSON.parse(v);
  } catch {
    return null;
  }
}

function avaFramesPersist(next: AvaFrameState) {
  avaFramesState = next;
  guardWrite(AVAFRAMES_KEY, JSON.stringify(next));
  avaFramesListeners.forEach((l) => l());
}

/** استور واکنش‌گرای مالکیت قاب آواتار */
export function useAvatarFrames(): AvaFrameState {
  return useSyncExternalStore(
    (l) => {
      avaFramesListeners.add(l);
      return () => avaFramesListeners.delete(l);
    },
    () => avaFramesLoad(),
    () => avaFramesLoad(),
  );
}

const normAvaName = (n: string | undefined | null): string =>
  (n || "").trim().toLowerCase().replace(/\s+/g, " ").slice(0, 40);

function mutateAvaRec(name: string | undefined | null, fn: (r: AvatarFrameRec) => AvatarFrameRec) {
  const k = normAvaName(name);
  if (!k) return;
  const state = avaFramesLoad();
  const prev = state.byName[k] ?? { owned: [], frame: null };
  avaFramesPersist({ ...state, byName: { ...state.byName, [k]: fn({ ...prev }) } });
}

/** قاب‌های اهدایی دارایی این نام */
export function ownedAvatarFramesOf(name: string | undefined | null): AvatarFrameId[] {
  const k = normAvaName(name);
  if (!k) return [];
  return avaFramesLoad().byName[k]?.owned ?? [];
}

/** قاب آواتار فعال این نام — فقط قاب اهدایی خودش */
export function equippedAvatarFrameOf(name: string | undefined | null): AvatarFrameId | null {
  const k = normAvaName(name);
  if (!k) return null;
  return avaFramesLoad().byName[k]?.frame ?? null;
}

/** اهدای قاب آواتار از مدیریت — قاب به مالکیت بازیکن می‌رود و به صندوقچهٔ هدیه‌اش اضافه می‌شود.
 *  v78: خرید از فروشگاه هم ممکن شد — viaGift=false یعنی خرید مستقیم، بدون صندوقچهٔ هدیه. */
export function grantAvatarFrame(name: string | undefined | null, frameId: AvatarFrameId, autoEquip = true, viaGift = true) {
  if (!(AVA_FRAME_IDS as string[]).includes(frameId)) return;
  mutateAvaRec(name, (r) => {
    const owned = r.owned.includes(frameId) ? r.owned : [...r.owned, frameId];
    return { owned, frame: autoEquip ? frameId : r.frame };
  });
  if (viaGift) pushFrameGift(name, "avatar", frameId);
}

/** تجهیز/برداشتن قاب آواتار — فقط بین قاب‌های اهدایی دارایی */
export function equipAvatarFrame(name: string | undefined | null, frameId: AvatarFrameId | null) {
  mutateAvaRec(name, (r) => {
    const ok = frameId !== null && r.owned.includes(frameId);
    return { ...r, frame: ok ? frameId : null };
  });
}

/** قاب نهایی این نام — v91: فقط قاب اهدایی/خریدنیِ فعال خودش؛
 *  نقش کادر دیگر هیچ قابی ندارد (پارامتر اول برای سازگاری صداها نگه داشته
 *  شده ولی کاملاً نادیده گرفته می‌شود). */
export function resolveAvatarFrame(_role: unknown, name?: string | null): AvatarFrameId | null {
  return equippedAvatarFrameOf(name);
}
