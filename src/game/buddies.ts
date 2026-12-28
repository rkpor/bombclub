/* ————————————————— دوستان بازیکن (v41 · واقعی‌شده در v93) —————————————————
   لایهٔ اجتماعی «دوستان»: هر بازیکن می‌تواند برای بازیکن دیگر درخواست
   دوستی بفرستد — از باشگاه آنلاین (چت یا لابی بازی)، از کارت پروفایل
   او، یا از تب «دوستان» پروفایل خودش. v93: همهٔ درخواست‌ها و دوستی‌ها
   روی سرور واقعی ذخیره می‌شوند (db.json)؛ هیچ پذیرش شبیه‌سازی‌شده‌ای
   وجود ندارد — دوست‌شدن فقط با پذیرش واقعی بازیکن مقابل رخ می‌دهد.
   درخواست‌ها دوطرفه‌اند: دریافتی (می‌پذیرد یا رد می‌کند) و ارسالی
   (می‌تواند لغو کند). —————————————————————————————————————— */

export interface Buddy {
  id: string;
  /** نام بازیکن دوست‌شده */
  name: string;
  /** زمان پذیرش دوستی */
  since: number;
  /** از کجا آشنا شدند — «باشگاه آنلاین»، «لابی بازی»، «پروفایل» */
  via: string;
}

export interface BuddyReq {
  id: string;
  name: string;
  /** «in» = دریافتی (منتظر پذیرش من)، «out» = ارسالی (منتظر پاسخ طرف) */
  dir: 'in' | 'out';
  ts: number;
  via: string;
}

export const BUDDY_CAP = 60;

const BUDDIES_KEY = 'bombclub-buddies-v1';
const REQS_KEY = 'bombclub-buddy-reqs-v1';

export function loadBuddies(): Buddy[] {
  try {
    const raw = localStorage.getItem(BUDDIES_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw) as unknown;
    if (!Array.isArray(arr)) return [];
    return arr
      .filter((b): b is Buddy => !!b && typeof (b as Buddy).name === 'string')
      .slice(0, BUDDY_CAP);
  } catch {
    return [];
  }
}

export function saveBuddies(list: Buddy[]) {
  try {
    localStorage.setItem(BUDDIES_KEY, JSON.stringify(list.slice(0, BUDDY_CAP)));
  } catch {
    /* noop */
  }
}

export function loadBuddyReqs(): BuddyReq[] {
  try {
    const raw = localStorage.getItem(REQS_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw) as unknown;
    if (!Array.isArray(arr)) return [];
    return arr
      .filter(
        (r): r is BuddyReq =>
          !!r && typeof (r as BuddyReq).name === 'string' && ((r as BuddyReq).dir === 'in' || (r as BuddyReq).dir === 'out'),
      )
      .slice(0, 80);
  } catch {
    return [];
  }
}

export function saveBuddyReqs(list: BuddyReq[]) {
  try {
    localStorage.setItem(REQS_KEY, JSON.stringify(list.slice(0, 80)));
  } catch {
    /* noop */
  }
}

export const newBuddyId = () => `bd-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
export const newReqId = () => `br-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

export const sameName = (a: string, b: string) => (a || '').trim().toLowerCase() === (b || '').trim().toLowerCase();

export type BuddySendResult = 'sent' | 'exists' | 'pending' | 'self' | 'bad' | 'full' | 'offline';

/** وضعیت دوستی با یک نام — برای نمایش دکمهٔ درست در UI */
export function buddyStateFor(
  name: string,
  me: string,
  buddies: Buddy[],
  reqs: BuddyReq[],
): 'me' | 'buddy' | 'in' | 'out' | 'none' {
  const n = (name || '').trim();
  if (!n) return 'none';
  if (sameName(n, me)) return 'me';
  if (buddies.some((b) => sameName(b.name, n))) return 'buddy';
  if (reqs.some((r) => sameName(r.name, n) && r.dir === 'in')) return 'in';
  if (reqs.some((r) => sameName(r.name, n) && r.dir === 'out')) return 'out';
  return 'none';
}
