/* ————————————————— Telegram WebApp bridge (v92) —————————————————
   خواندن امن initData تلگرام: اول از SDK رسمی (telegram-web-app.js)، سپس
   fallback روی hash لینک (#tgWebAppData=…) — تا اگر اسکریپت تلگرام لود نشد،
   ورود واقعی همچنان کار کند. هیچ کلید یا توکنی اینجا وجود ندارد. */

export interface TgUser {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  photo_url?: string;
}

declare global {
  interface Window {
    Telegram?: {
      WebApp?: {
        initData: string;
        initDataUnsafe?: { user?: TgUser };
        ready: () => void;
        expand: () => void;
        version?: string;
        platform?: string;
        setHeaderColor?: (c: string) => void;
        setBackgroundColor?: (c: string) => void;
        HapticFeedback?: { impactOccurred: (s: string) => void };
      };
    };
  }
}

/** initData امضاشدهٔ تلگرام — رشتهٔ خام برای ارسال به سرور */
export function telegramInitData(): string {
  try {
    const viaSdk = window.Telegram?.WebApp?.initData;
    if (viaSdk && typeof viaSdk === 'string' && viaSdk.length > 0) return viaSdk;
  } catch {
    /* SDK موجود نیست */
  }
  try {
    const hash = window.location.hash.startsWith('#') ? window.location.hash.slice(1) : window.location.hash;
    if (hash) {
      const raw = new URLSearchParams(hash).get('tgWebAppData');
      if (raw) return raw;
    }
  } catch {
    /* noop */
  }
  return '';
}

/** اطلاعات کاربر تلگرام (بدون اعتبار cryptographic — اعتبارش با initData روی سرور است) */
export function telegramUser(): TgUser | null {
  try {
    return window.Telegram?.WebApp?.initDataUnsafe?.user ?? null;
  } catch {
    return null;
  }
}

/** آماده‌سازی WebApp تلگرام — all-safe، هرگز بوت را نمی‌شکند */
export function telegramReady(): void {
  try {
    const wa = window.Telegram?.WebApp;
    if (!wa) return;
    wa.ready();
    wa.expand();
    try {
      wa.setHeaderColor?.('#0e0c22');
      wa.setBackgroundColor?.('#0e0c22');
    } catch {
      /* نسخه‌های قدیمی */
    }
  } catch {
    /* noop */
  }
}

/* ————— v92: تزریق پویا و غیرمسدودکنندهٔ SDK تلگرام —————
   اسکریپت خارجی هرگز در <head> گذاشته نمی‌شود تا رویداد load صفحه روی شبکه
   قفل نشود (رفع ریشه‌ای تایم‌اوت بوت در محیط‌های آفلاین/کند). تزریق بعد از
   پایدار شدن صفحه انجام می‌شود؛ اگر شبکه نبود، هیچ چیزی نمی‌شکند و initData
   از hash لینک (tgWebAppData) خوانده می‌شود که تلگرام همیشه می‌فرستد. */
let sdkInjected = false;
export function injectTelegramSdk(): void {
  if (sdkInjected) return;
  sdkInjected = true;
  const install = () => {
    try {
      if (typeof window === 'undefined' || window.location.protocol === 'file:') return;
      if (window.Telegram?.WebApp) {
        telegramReady();
        return;
      }
      const s = document.createElement('script');
      s.src = 'https://telegram.org/js/telegram-web-app.js';
      s.async = true;
      s.onload = () => telegramReady();
      s.onerror = () => {
        /* بدون SDK هم اپ کار می‌کند — initData از hash لینک می‌آید */
      };
      document.head.appendChild(s);
    } catch {
      /* هرگز بوت را نمی‌شکند */
    }
  };
  /* بعد از رویداد load — تا هیچ شبکه‌ای راه‌اندازی اپ را نگه ندارد */
  if (typeof window !== 'undefined' && document.readyState === 'complete') install();
  else {
    try {
      window.addEventListener('load', install, { once: true });
    } catch {
      setTimeout(install, 800);
    }
  }
}

/** آیا داخل مینی‌اپ تلگرام هستیم؟ */
export function insideTelegram(): boolean {
  return telegramInitData().length > 0 || Boolean(telegramUser());
}
