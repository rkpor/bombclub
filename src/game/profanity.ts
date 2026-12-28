/* ————————————————— Chat moderation —————————————————
   Profanity detection for the table chat + automatic progressive
   restriction: after N violations (admin-set, default 3) the player
   is muted automatically and the event is logged to the admin panel.
—————————————————————————————————————————————————— */

/** Persian + English profanity roots used ONLY for filtering. */
const BAD_WORDS: string[] = [
  // Persian
  "کیر", "کون", "کص", "کس‌کش", "کسکش", "جنده", "هرزه", "فاحشه", "گوه", "گه خورد", "ننت", "ننه‌سگ", "سگ‌سگ", "خار", "حرومزاده", "حرومت", "عوضی", "لاک‌لش", "لاک لش", "بیشعور", "احمق", "خنگ", "گاوی", "الاغ", "سگ", "خر", "دیوث", "بی‌ناموس", "بیناموس", "ناموست", "ابله", "مغزخوش", "گوز", "آب‌گه", "کره خر", "مادرسگ", "بدنام", "شرارت", "چت‌ناز", "داف",
  // Latin
  "fuck", "fck", "shit", "bitch", "asshole", "bastard", "whore", "slut", "dick", "cunt", "motherfucker", "idiot", "stupid", "retard",
];

/** normalize Persian text: unify K/Y letters, strip diacritics/ZWNJ, drop punctuation. */
function normalizeFa(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")          // diacritics + tatweel
    .replace(/\u200c|\u200f|\u200e/g, " ")                // ZWNJ / RTL marks
    .replace(/[یي]/g, "ی")
    .replace(/[کك]/g, "ک")
    .replace(/[ۀة]/g, "ه")
    .replace(/[أإآ]/g, "ا")
    .replace(/[ؤو]/g, "و")
    .replace(/[^a-z0-9\u0600-\u06FF ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/* ————— فهرست دستی مدیر (پنل ادمین) — در حافظهٔ ماژول نگه داشته می‌شود ————— */
let CUSTOM_WORDS: string[] = [];

/** words the admin entered manually in the panel (merged with the built-in roots) */
export function setCustomProfanity(words: string[]) {
  CUSTOM_WORDS = (words ?? []).map((w) => w.trim()).filter(Boolean).slice(0, 120);
}

export function customProfanity(): string[] {
  return [...CUSTOM_WORDS];
}

const NORM_BAD = BAD_WORDS.map(normalizeFa);

/** returns the matched roots (if any) — built-in + admin-entered lists merged */
export function findProfanity(text: string): string[] {
  const norm = normalizeFa(text);
  if (!norm) return [];
  const hits: string[] = [];
  for (const root of NORM_BAD) {
    if (!root) continue;
    if (norm.includes(root)) hits.push(root);
  }
  for (const raw of CUSTOM_WORDS) {
    const root = normalizeFa(raw);
    if (!root) continue;
    if (norm.includes(root) && !hits.includes(raw)) hits.push(raw);
  }
  return hits;
}

/** mask violations with «***» so the rest of the sentence stays readable. */
export function maskProfanity(text: string): string {
  let out = text;
  for (const root of BAD_WORDS) {
    if (!root) continue;
    const rx = new RegExp(root.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
    out = out.replace(rx, "***");
  }
  for (const raw of CUSTOM_WORDS) {
    if (!raw) continue;
    const rx = new RegExp(raw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
    out = out.replace(rx, "***");
  }
  return out;
}

/* ————— per-player moderation record (persisted) ————— */

export interface ModRecord {
  violations: Array<{ ts: number; text: string }>;
  autoMuted: boolean;
  mutedAt?: number;
  warnings: number;
}

const MOD_KEY = "bombclub-mod-v1";

const EMPTY: ModRecord = { violations: [], autoMuted: false, warnings: 0 };

export function loadMod(): ModRecord {
  try {
    const raw = localStorage.getItem(MOD_KEY);
    if (!raw) return { ...EMPTY, violations: [] };
    const p = JSON.parse(raw) as Partial<ModRecord>;
    return {
      violations: Array.isArray(p.violations) ? p.violations.slice(0, 30) : [],
      autoMuted: !!p.autoMuted,
      mutedAt: typeof p.mutedAt === "number" ? p.mutedAt : undefined,
      warnings: typeof p.warnings === "number" ? p.warnings : 0,
    };
  } catch {
    return { ...EMPTY, violations: [] };
  }
}

export function saveMod(m: ModRecord) {
  try {
    localStorage.setItem(MOD_KEY, JSON.stringify({ ...m, violations: m.violations.slice(0, 30) }));
  } catch {
    /* noop */
  }
}

export function clearMod(): ModRecord {
  try {
    localStorage.removeItem(MOD_KEY);
  } catch {
    /* noop */
  }
  return { ...EMPTY, violations: [] };
}
