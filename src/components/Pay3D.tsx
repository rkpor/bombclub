import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { I } from "./icons";

/**
 * v37 · Pay3D — کادر سه‌بعدیِ «شارژ کارت‌به‌کارت / ترون»
 *
 * یک کامپوننت مشترک که در «تمامی صفحات» شارژ استفاده می‌شود:
 *  · نوار موجودی فروشگاه (StoreModal)
 *  · دکمهٔ پرداخت کیف پول (WalletTab)
 *  · پنجرهٔ واریز (WalletModal): تب‌های روش پرداخت + کارت بانکی سه‌بعدی شماره کارت + کارت ترون
 *  · مدال شارژ پروفایل (ProfilePanel)
 *  · کارت «شارژ بمب گلد» خانه (Home)
 *
 * کارتِ بانکی با CSS 3D واقعی ساخته می‌شود: پرسپکتیو، کارت پشتیِ محو برای عمق،
 * تراشهٔ طلای EMV، آنتن NFC، درخشش متحرک روی سطح و سایهٔ شناور.
 */

export type Pay3DTone = "violet" | "tron";

/** نماد بی‌تماس (NFC) — تزئینی */
function NfcArcs() {
  return (
    <svg className="p3-nfc" viewBox="0 0 18 22" fill="none" stroke="currentColor" aria-hidden>
      <circle cx="3" cy="11" r="1.35" fill="currentColor" stroke="none" />
      <path d="M6.6 6.4a8.6 8.6 0 0 1 0 9.2" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M10 8.5a5.2 5.2 0 0 1 0 5" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M13.3 10.6a2.2 2.2 0 0 1 0 .8" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

/**
 * کارت سه‌بعدی — فقط تصویر (دکمه نیست).
 * @param lg     نسخهٔ بزرگ برای پنجرهٔ واریز (تمام‌عرض)
 * @param number شمارهٔ روی کارت (LTR)
 * @param holder نام صاحب کارت
 * @param bank   نام بانک/شبکه در بالای کارت
 * @param badge  نشان گوشهٔ پایین (مثلاً لوگوی ترون یا برچسب «تومانی»)
 */
export function Pay3DCardArt({
  tone = "violet",
  lg = false,
  number = "•••• 8203",
  holder = "BOMBCLUB",
  bank,
  badge,
}: {
  tone?: Pay3DTone;
  lg?: boolean;
  number?: string;
  holder?: string;
  bank?: string;
  badge?: ReactNode;
}) {
  return (
    <span className={`p3-art tone-${tone} ${lg ? "lg" : ""}`} aria-hidden="true">
      <span className="p3-ghost" />
      <span className="p3-card">
        <i className="p3-gloss" />
        <i className="p3-sheen" />
        {bank ? <span className="p3-bank">{bank}</span> : <span className="p3-bank brand-only">BOMB<b>PAY</b></span>}
        <span className="p3-mid">
          <i className="p3-chip" />
          <NfcArcs />
          {badge ? <span className="p3-badge">{badge}</span> : null}
        </span>
        <span className="p3-num" dir="ltr">{number}</span>
        <span className="p3-hold" dir="ltr">{holder}</span>
      </span>
    </span>
  );
}

/**
 * دکمهٔ سه‌بعدی شارژ — کارت سه‌بعدی + برچسب؛ با لمس، کارت به سمت مخاطب می‌آید.
 * @param compact نسخهٔ جمع‌وجور برای نوار موجودی فروشگاه
 */
export function Pay3DButton({
  label,
  sub,
  onClick,
  tone = "violet",
  compact = false,
  className = "",
}: {
  label: string;
  sub?: string;
  onClick: () => void;
  tone?: Pay3DTone;
  compact?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      className={`pay3d-btn ${compact ? "compact" : "full"} tone-${tone} ${className}`}
      onClick={onClick}
    >
      <Pay3DCardArt tone={tone} />
      <span className="p3-txt">
        <b>{label}</b>
        {sub ? <small>{sub}</small> : null}
      </span>
      <ArrowLeft size={compact ? 15 : 17} className="p3-go rtl:-scale-x-100" aria-hidden />
    </button>
  );
}

/** مدال کوچکِ سه‌بعدی برای فضاهای فشرده (تب روش پرداخت، مدال کیف پول پروفایل) */
export function Pay3DMedal({ tone = "violet", sm = false, children }: { tone?: Pay3DTone; sm?: boolean; children?: ReactNode }) {
  return (
    <span className={`p3-medal tone-${tone} ${sm ? "sm" : ""}`} aria-hidden="true">
      <span className="p3-medal-card">{children ?? I.card}</span>
    </span>
  );
}
