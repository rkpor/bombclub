/* ————— v42: «ربات پشتیبان» دلخواه ادمین —————
   کادر هویت پروفایل ادمین که قبلاً اسپرایت آزمایشی «روحِ شنل‌قرمز» با برچسب
   «جهت تست» بود، حالا تصویر و متن دلخواه ادمین را نشان می‌دهد؛ پیش‌فرض همان
   اسپرایت روح با برچسب «ربات پشتیبان» است و ادمین هر عکس/متنی می‌تواند بگذارد.
   تصویر آپلودشده در پنل «کادر تیم بازی» باشگاه آنلاین هم نمایش داده می‌شود. */

export interface SupportBotCustom {
  /** تصویر دلخواه (dataURL)؛ null = اسپرایت پیش‌فرض روحِ شنل‌قرمز */
  img: string | null;
  /** متن زیر کادر؛ خالی = برچسب پیش‌فرض «ربات پشتیبان» */
  caption: string;
}

const SB_KEY = 'bombclub-supportbot-v1';

export const SUPPORT_BOT_MAX_CAPTION = 30;

export function loadSupportBot(): SupportBotCustom {
  try {
    const raw = JSON.parse(localStorage.getItem(SB_KEY) || '{}');
    return {
      img: typeof raw?.img === 'string' && raw.img.startsWith('data:image') ? raw.img : null,
      caption: typeof raw?.caption === 'string' ? raw.caption.slice(0, SUPPORT_BOT_MAX_CAPTION) : '',
    };
  } catch {
    return { img: null, caption: '' };
  }
}

export function saveSupportBot(v: SupportBotCustom) {
  try {
    localStorage.setItem(SB_KEY, JSON.stringify({ img: v.img, caption: v.caption.slice(0, SUPPORT_BOT_MAX_CAPTION) }));
  } catch {
    /* حافظه پر است — بی‌صدا رد می‌شود */
  }
}
