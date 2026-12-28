/* ————————————————— میرا بات — پشتیبانی حرفه‌ای میرا کلاپ (v51) —————————————————
   میرابات حالا درگاه واحد پشتیبانی است (v51 — به درخواست مالک، کارت پشتیبانی از
   پروفایل حذف شد و همه‌چیز به میرابات منتقل شد):
     ۱) پاسخ فوری هوشمند روی ۱۰ موضوع پرتکرار (پایگاه دانش این فایل)
     ۲) حالت «گفت‌وگو با کادر» — پیام بازیکن با pushPlayerSupport مستقیم به
        ناظر و Operator در پنل مدیریت می‌رسد و پاسخ کادر با کادر رنگی و عنوان
        رسمی (Owner طلایی، GM بنفش، Operator آبی) داخل همان چت می‌آید.
   پاسخ‌دهی کادر و مجوز عنوان‌ها همان game/support.ts نسخهٔ ۴۸ است و در پنل
   مدیریت هیچ چیز عوض نشده جز متن‌های راهنما.
———————————————————————————————————————————————————————————— */

import type { LucideIcon } from 'lucide-react';
import { Ban, Coins, Gamepad2, Lock, Medal, MessagesSquare, ShieldCheck, ShoppingBag, Sparkles, Trophy, Zap } from 'lucide-react';

/** یک موضوع پاسخ فوری میرابات — پاسخ دو زبانه + کلیدواژه‌های فارسی و انگلیسی */
export interface BotFaq {
  key: string;
  icon: LucideIcon;
  label: { fa: string; en: string };
  answer: { fa: string; en: string };
  keywords: string[];
}

/** پایگاه دانش میرابات — ۱۰ موضوع پرتکرار با پاسخ آماده و دقیق */
export const BOT_FAQ: BotFaq[] = [
  {
    key: 'deposit',
    icon: Coins,
    label: { fa: 'شارژ میراگلد', en: 'Top up MiraGold' },
    answer: {
      fa: 'هر میراگلد ۲۵٬۰۰۰ تومان است. از بخش کیف پول (منوی کناری یا پروفایل) با کارت‌به‌کارت یا ترون شارژ کن؛ تأیید نهایی در پنل مدیریت انجام می‌شود و میراگلد آنی به حسابت می‌آید.',
      en: 'Each MiraGold is 25,000 Toman. Top up from the wallet (side menu or profile) via card transfer or TRX; final approval happens in the admin center and the gold lands instantly.',
    },
    keywords: ['شارژ', 'واریز', 'میراگلد', 'کیف پول', 'کارت', 'ترون', 'تتر', 'deposit', 'top up', 'gold', 'wallet'],
  },
  {
    key: 'withdraw',
    icon: Trophy,
    label: { fa: 'برداشت جوایز', en: 'Withdraw prizes' },
    answer: {
      fa: 'جوایز تورنومنت پس از پایان مسابقه توسط کادر از صندوقچه به حسابت اهداء می‌شود و همان‌جا در کیف پول می‌نشیند؛ برای پیگیری جایزه، حالت «گفت‌وگو با کادر» را بزن.',
      en: 'Tournament prizes are granted from the staff-only chest when the event ends and land in your wallet; to follow up on a prize, use the «Talk to staff» mode.',
    },
    keywords: ['برداشت', 'جوایز', 'جایزه', 'صندوقچه', 'برداشت جوایز', 'withdraw', 'prize'],
  },
  {
    key: 'bonus',
    icon: Sparkles,
    label: { fa: 'گنجینه و بونوس', en: 'Treasure & bonus' },
    answer: {
      fa: 'پاداش‌ها در «مسیر گنجینهٔ روزانه» است: با بازی کردن، صندوق‌های برنزی تا طلایی را باز کن؛ کارت گنجینه در صفحهٔ خانه و ردیف گنجینه در منوی کناری میان‌بُرهای تو هستند.',
      en: 'Rewards live in the daily Treasure Path: keep playing to open bronze-to-golden chests; the treasure card on home and the treasure row in the side menu are your shortcuts.',
    },
    keywords: ['گنجینه', 'بونوس', 'پاداش', 'صندوق', 'bonus', 'treasure', 'chest'],
  },
  {
    key: 'tournament',
    icon: Trophy,
    label: { fa: 'قوانین تورنومنت', en: 'Tournament rules' },
    answer: {
      fa: 'برای ورود به تورنومنت باید بلیط بگیری؛ تعداد نفرات و زمان شروع را کادر کلوپ تعیین می‌کند و براکت به‌صورت زنده پخش می‌شود — تماشای زندهٔ بازی‌ها هم در همان صفحه است.',
      en: 'You need a ticket to enter; capacity and start time are set by the club staff, the bracket is streamed live — live spectating is on the same page.',
    },
    keywords: ['تورنومنت', 'مسابقه', 'براکت', 'بلیط', 'تماشا', 'tournament', 'bracket', 'ticket'],
  },
  {
    key: 'rap',
    icon: Medal,
    label: { fa: 'رپ و رتبه', en: 'Rank & rap points' },
    answer: {
      fa: 'رپ امتیاز رتبه‌بندی کلوپ است: با بردها و نتایج تورنومنت بالا می‌رود و در تب پیشرفت پروفایل دیده می‌شود. اهدای رپ فقط از سمت مدیریت انجام می‌شود و هیچ‌کس نمی‌تواند رپ بخرد.',
      en: 'Rap is the club ranking score: it grows with wins and tournament results and shows on the profile’s Progress tab. Rap grants come only from management and cannot be bought.',
    },
    keywords: ['رپ', 'رتبه', 'رنک', 'امتیاز رتبه', 'rap', 'rank'],
  },
  {
    key: 'level',
    icon: Zap,
    label: { fa: 'لول و XP', en: 'Level & XP' },
    answer: {
      fa: 'با هر بازی XP می‌گیری و لول ۱ تا ۱۰۰ با نشان‌های سپر و تاج بالا می‌رود؛ XP اهدایی مدیریت هم به همین حساب اضافه می‌شود. پیشرفتت در کارت هویت پروفایل هست.',
      en: 'Every game grants XP and levels 1–100 climb with shield & crown badges; admin-granted XP counts too. Your progress sits on the profile identity card.',
    },
    keywords: ['لول', 'سطح', 'تجربه', 'level', 'xp'],
  },
  {
    key: 'account',
    icon: Ban,
    label: { fa: 'حساب و مسدودی', en: 'Account & bans' },
    answer: {
      fa: 'اگر حساب‌ات مسدود شده باشد، دلیل و زمان باقی‌مانده در صفحهٔ ورود نمایش داده می‌شود. درخواست بازبینی را با حالت «گفت‌وگو با کادر» بفرست تا ناظر بررسی کند.',
      en: 'If your account is suspended, the reason and remaining time show on the sign-in screen. Send an appeal with the «Talk to staff» mode so a moderator reviews it.',
    },
    keywords: ['مسدود', 'بن', 'بلاک', 'حساب', 'قفل', 'ban', 'blocked', 'suspend', 'account'],
  },
  {
    key: 'chat',
    icon: MessagesSquare,
    label: { fa: 'قوانین چت', en: 'Chat rules' },
    answer: {
      fa: 'احترام مقدم است؛ تبلیغ، توهین و محتوای غیرمجاز در چت‌روم‌ها ممنوع است و کادر با آن برخورد می‌کند. گزارش تخلف را با حالت «گفت‌وگو با کادر» و موضوع «گزارش تقلب» بفرست.',
      en: 'Respect comes first; ads, insults and forbidden content are banned in chat rooms and handled by staff. Report abuse via «Talk to staff» with the cheating topic.',
    },
    keywords: ['چت', 'گفت‌وگو', 'قوانین', 'اتاق', 'chat', 'rules', 'room'],
  },
  {
    key: 'store',
    icon: ShoppingBag,
    label: { fa: 'فروشگاه اقلام', en: 'Items store' },
    answer: {
      fa: 'فروشگاه اقلام ظاهری میز کارتی، زمینه، مهر و تاس دارد که با میراگلد خریداری می‌شوند؛ اگر کادر فروشگاه را بسته باشد، برچسب «بسته» می‌بینی تا دوباره باز شود.',
      en: 'The items store carries card tables, felt themes, stamps and dice bought with MiraGold; if staff closed the store you’ll see a «Closed» tag until it reopens.',
    },
    keywords: ['فروشگاه', 'آیتم', 'قالب', 'زمینه', 'میز', 'store', 'shop', 'item'],
  },
  {
    key: 'security',
    icon: Lock,
    label: { fa: 'امنیت و رمز', en: 'Security & password' },
    answer: {
      fa: 'گذرواژه و کد مالکیت حسابت را با هیچ‌کس درمیان نگذار؛ شارژ فقط از کیف پول انجام می‌شود و مدیریت هرگز برای رمز یا کد پیام خصوصی نمی‌فرستد — این کارها کلاهبرداری است.',
      en: 'Never share your password or ownership code; top-ups only happen inside the wallet and management never privately asks for passwords or codes — that is always a scam.',
    },
    keywords: ['امنیت', 'رمز', 'کلاهبرداری', 'اسکم', 'security', 'password', 'scam'],
  },
  {
    key: 'battery',
    icon: Zap,
    label: { fa: 'باتری شارژ', en: 'Charge battery' },
    answer: {
      fa: 'پایان هر مسابقه یک واحد از باتری شارژ کم می‌کند و هر ۴۵ دقیقه یک واحد با تایمر پر می‌شود — پیشرفت باتری در پروفایل (تب پیشرفت) دیده می‌شود. وقتی باتری خالی شود، ورود به میز جدید تا پر شدن واحد بعدی بسته است؛ می‌توانی از فروشگاه بستهٔ انرژی بخری یا با شانس، جایزهٔ شانس آفلاین یک شارژ ب‌گیری.',
      en: 'Every finished match takes one battery unit and one unit refills every 45 minutes on a timer — the battery lives in the profile (Progress tab). When empty, new tables lock until the next unit; buy an energy pack in the store or win the offline lucky prize.',
    },
    keywords: ['باتری', 'شارژ', 'انرژی', 'سلامت', 'health', 'battery', 'charge', 'energy'],
  },
  {
    key: 'ticket',
    icon: Lock,
    label: { fa: 'قفل تیکت پشتیبانی', en: 'Support ticket lock' },
    answer: {
      fa: 'در حالت «گفت‌وگو با کادر» فقط همان پیام اول شما ارسال می‌شود و تیکت قفل می‌شود؛ کادر پشتیبانی پاسخ را همین‌جا با کادر رنگی می‌فرستد و تا تیکت بسته نشود امکان پیام جدید نیست. سوال‌های عمومی را همان‌جا از من می‌پرس — پاسخ من بی‌نهایت است.',
      en: 'In «Talk to staff» mode only your first message is sent and the ticket locks; staff reply lands right here in a colored frame and no new messages are possible until the ticket closes. Ask general questions from me — my answers are unlimited.',
    },
    keywords: ['تیکت', 'قفل', 'پشتیبانی', 'کادر', 'ticket', 'lock', 'support', 'staff'],
  },
];

/** بهترین تطبیق پایگاه دانش — امتیاز = تعداد کلیدواژه‌های یافت‌شده؛ صفر = بی‌پاسخ */
export function matchFaq(text: string): BotFaq | null {
  const low = (text || '').toLowerCase().trim();
  if (!low) return null;
  let best: BotFaq | null = null;
  let bestScore = 0;
  for (const f of BOT_FAQ) {
    let score = 0;
    for (const kw of f.keywords) {
      const k = kw.toLowerCase().trim();
      if (k && low.includes(k)) score++;
    }
    if (score > bestScore) {
      bestScore = score;
      best = f;
    }
  }
  return bestScore > 0 ? best : null;
}

/** موضوع‌های آمادهٔ ارسال به کادر — با یک لمس متن درخواست آماده می‌شود (v48 حفظ شد) */
export const STAFF_TOPICS: { icon: LucideIcon; fa: string; en: string }[] = [
  { icon: Coins, fa: 'مشکل در شارژ میراگلد', en: 'MiraGold top-up issue' },
  { icon: Gamepad2, fa: 'باگ یا خطا در بازی', en: 'Bug or error in a game' },
  { icon: ShieldCheck, fa: 'گزارش تقلب یا تخلف', en: 'Report cheating or abuse' },
  { icon: Medal, fa: 'سوال دربارهٔ رپ و رتبه', en: 'Question about rank points' },
];

/** جملات میرابات در مسیر ارتقا به کادر */
export const MIRABOT_LINES = {
  /** پاسخ فصل‌کلام — وقتی هیچ موضوعی تطبیق نکرد */
  faqMiss: {
    fa: 'این یکی از تخصص‌های من نیست! 🤔 اگر جواب دقیق از خود کادر می‌خواهی، حالت «گفت‌وگو با کادر» را بزن — پیامت را مستقیم به ناظر و Operator پشتیبانی می‌رسانم.',
    en: 'That one is beyond me! 🤔 If you need a precise answer from the team, switch to «Talk to staff» — I’ll deliver your message straight to the support moderator and Operator.',
  },
  /** بعد از ارسال موفق درخواست به کادر */
  handoff: {
    fa: 'انجام شد! ✅ پیامت را مستقیم به ناظر و Operator پشتیبانی رساندم — پاسخ کادر با عنوان رسمی و کادر رنگی همین‌جا می‌آید. 🎧',
    en: 'Done! ✅ Your message went straight to the support moderator and Operator — the staff reply lands right here with an official title and a colored frame. 🎧',
  },
};
