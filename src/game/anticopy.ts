/* ————————————————— سامانهٔ ضد کپی (v44) —————————————————
   محتوای بمب کلاب — طراحی، متن‌ها، کدها و کارت‌های بازی — مالکیت
   باشگاه است. این ماژول روی کل اپ این محافظ‌ها را فعال می‌کند:

   · جلوگیری از انتخاب متن (select) به‌جز ورودی‌ها و متن‌های پازل
   · بستن منوی راست‌کلیک (contextmenu) به‌جز ورودی‌ها
   · بستن رویداد کپی/برش و ثبت رویداد در دفتر امنیت
   · Ctrl+U و Ctrl+S و Ctrl+P هم بسته می‌شود (نمایش سورس/ذخیره/چاپ)
   · خاموش/روشن از پنل مدیریت (settings.antiCopyEnabled)
—————————————————————————————————————————————————————————— */

import { pushSec } from "./security";

let bound = false;
let enabled = false;
let lastWarnAt = 0;

const isEditable = (el: EventTarget | null): boolean => {
  if (!(el instanceof HTMLElement)) return false;
  const tag = el.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || el.isContentEditable;
};

export function setAntiCopy(on: boolean) {
  enabled = on;
  if (!on) return;
  if (bound) return;
  bound = true;
  document.addEventListener("contextmenu", onCtx);
  document.addEventListener("copy", onCopy as EventListener);
  document.addEventListener("cut", onCopy as EventListener);
  document.addEventListener("dragstart", onCopy as EventListener);
  document.addEventListener("keydown", onKey);
}

function warnOnce(text: string) {
  const at = Date.now();
  if (at - lastWarnAt < 2500) return;
  lastWarnAt = at;
  window.dispatchEvent(new CustomEvent<string>("bombclub-copy-blocked", { detail: text }));
}

function onCtx(e: MouseEvent) {
  if (!enabled || isEditable(e.target)) return;
  e.preventDefault();
  warnOnce("کپی و منوی راست‌کلیک توسط مدیریت کلاب غیرفعال است");
}

function onCopy(e: Event) {
  if (!enabled || isEditable(e.target)) return;
  e.preventDefault();
  warnOnce("کپی کردن محتوای کلاب توسط مدیریت غیرفعال است");
  pushSec("copy", "warn", "تلاش برای کپی محتوای کلاب مسدود شد");
}

function onKey(e: KeyboardEvent) {
  if (!enabled) return;
  const k = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && ["u", "s", "p"].includes(k) && !isEditable(e.target)) {
    e.preventDefault();
    warnOnce("این کنش توسط مدیریت کلاب غیرفعال است");
    pushSec("copy", "warn", `کلید ترکیبی Ctrl+${k.toUpperCase()} برای دور زدن کپی مسدود شد`);
  }
}

/* CSS: کلاس ریشه — انتخاب متن کلاً خاموش می‌شود */
export const ANTI_COPY_CLASS = "bomb-no-copy";
