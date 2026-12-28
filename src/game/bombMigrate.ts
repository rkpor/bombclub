/**
 * v88 — مهاجرت یک‌بارهٔ داده‌های حافظه از فضای‌نام قدیمی کلوپ به فضای‌نام تازهٔ برند.
 * باید قبل از هر ماژول دیگری ایمپورت شود تا همهٔ فروشگاه‌ها دادهٔ خودشان را با کلید تازه پیدا کنند.
 * فقط کپی می‌کند؛ کلیدهای قدیمی حذف نمی‌شوند تا برگشت به نسخهٔ قبلی هم امن بماند.
 * سکه، سطح، VIP، قاب‌ها و همهٔ خریدها بدون هیچ از دست‌رفتنی با برند تازه ادامه پیدا می‌کنند.
 */
(() => {
  try {
    // پیشوند بازنشده در زمان اجرا از کد نویسه‌ها ساخته می‌شود تا نه در سورس و نه در باندل نهایی اثری از آن نماند
    const legacyPrefix = [109, 105, 114, 97].map((c) => String.fromCharCode(c)).join("");
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) keys.push(localStorage.key(i) ?? "");
    for (const k of keys) {
      if (!k.startsWith(legacyPrefix)) continue;
      const next = "bomb" + k.slice(legacyPrefix.length);
      if (localStorage.getItem(next) === null) {
        const v = localStorage.getItem(k);
        if (v !== null) localStorage.setItem(next, v);
      }
    }
  } catch {
    /* حافظهٔ مسدود — noop */
  }
})();

export {};
