/* v82: کلیدهای استودیو برای قالب‌بندی */
import { tuneBool, tuneStr } from "@/lib/tune";

/** Western digits everywhere. */
export const fmtNum = (n: number): string => Math.round(n).toLocaleString("en-US");

/**
 * BombGold amounts support decimals (برد آفلاین = 0.01 · فروشگاه از 3.5 تا 45):
 * 0.01 → «0.01» · 3.5 → «3.5» · 45 → «45» · 129.25 → «129.25»
 */
export const fmtMG = (n: number): string => {
  const v = Math.round(n * 100) / 100;
  if (Object.is(v, -0)) return "0";
  /* v82: جداکنندهٔ هزارگان بمب گلد با کلید استودیو (پیش‌فرض روشن = رفتار فعلی) */
  let grouping = true;
  try { grouping = tuneBool("locCompactGold", true); } catch { grouping = true; }
  /* v102: قالب قیمت‌های فروشگاه از استودیو — «کامل» جداکنندهٔ هزارگان را برمی‌دارد */
  try { if (tuneStr("shopCoinFormat", "compact") === "full") grouping = false; } catch { /* noop */ }
  return v.toLocaleString("en-US", { maximumFractionDigits: 2, useGrouping: grouping });
};

export const fmtTime = (secs: number): string =>
  `${String(Math.floor(secs / 60)).padStart(2, "0")}:${String(Math.floor(secs % 60)).padStart(2, "0")}`;

export const fmtDate = (ts: number): string => {
  try {
    return new Date(ts).toLocaleDateString("fa-IR-u-nu-latn");
  } catch {
    try {
      return new Date(ts).toLocaleDateString();
    } catch {
      return "";
    }
  }
};
