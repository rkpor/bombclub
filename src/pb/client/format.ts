const DIGITS = "۰۱۲۳۴۵۶۷۸۹";

/** Swaps Latin digits for Persian ones without touching anything else. */
export const fa = (v: number | string) => String(v).replace(/\d/g, (d) => DIGITS[Number(d)]);

/** Whole number with Persian digits and grouping. */
export const faNum = (v: number) => Math.round(v).toLocaleString("fa-IR");

/** Reads digits typed with a Persian, Arabic or Latin keyboard. */
export const readDigits = (text: string) =>
  text
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/\D/g, "");

export const clock = (seconds: number) =>
  fa(`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`);

/** 471 tenths of a percent → "۴۷٪" */
export const wholePercent = (tenths: number) => `${fa(Math.floor(tenths / 10))}٪`;

/** 471 tenths of a percent → "۴۷٫۱٪" */
export const percent = (tenths: number) =>
  `${(tenths / 10).toLocaleString("fa-IR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}٪`;

export function ago(iso: string): string {
  const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  if (minutes < 1) return "همین حالا";
  if (minutes < 60) return `${fa(minutes)} دقیقه پیش`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${fa(hours)} ساعت پیش`;
  return `${fa(Math.round(hours / 24))} روز پیش`;
}
