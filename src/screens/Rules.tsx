/* ————————————————— v89 — قوانین کلاب (RulesScreen) —————————————————
   درخواست مالک: «یک قسمت قوانین بزاز کامل توضیحات رو داخلش بنویس از قوانین چت
   تا امتیازها ریز به ریز رو بنویس کاملاً حرفه‌ای»
   ─────────────────────────────────────────────
   اساسنامهٔ کامل بمب کلاب در ۹ فصل: قوانین عمومی، چت و گفت‌وگو، امتیازها و
   رتبه‌ها (ریز به ریز — XP، رنک هر بازی، رپ، اعتبار، سلامت، بمب گلد)، قوانین
   بازی‌ها، فروشگاه و اقتصاد، حساب ViP، امنیت و تخلفات، حقوق بازیکن.
   اعداد حساس (نرخ‌ها، قیمت‌ها، سقف‌ها) مستقیم از تنظیمات زندهٔ پنل مدیریت
   خوانده می‌شود تا همیشه دقیق باشد.
———————————————————————————————————————————————————————————— */

import { useMemo, useState } from 'react';
import {
  ArrowRight, BadgeCheck, ChevronDown, Crown, Gamepad2, LifeBuoy,
  MessagesSquare, ScrollText, ShieldAlert, ShoppingBag, Trophy, Users, type LucideIcon,
} from 'lucide-react';
import { useApp } from '@/lib/store';
import { useLang } from '@/lib/i18n';
import { RANK_TIERS } from '@/game/gameRank';
import { cn } from '@/utils/cn';

/* ————— ردیف قانون ————— */
function RuleRow({ n, children }: { n: number; children: React.ReactNode }) {
  const { digits } = useLang();
  return (
    <li className="rules-row" data-testid="rules-row">
      <span className="rules-row-n">{digits(n)}</span>
      <p className="flex-1 text-[12.5px] leading-[1.9] text-white/78">{children}</p>
    </li>
  );
}

/* ————— فصل ————— */
interface Chapter {
  id: string;
  icon: LucideIcon;
  fa: string;
  en: string;
  desc: { fa: string; en: string };
  rows: { fa: string; en: string }[];
}

export function RulesScreen() {
  const app = useApp();
  const { t, isFa, digits, num } = useLang();
  const st = app.admin.settings;
  const [openIds, setOpenIds] = useState<Record<string, boolean>>({});
  const toggle = (id: string) => setOpenIds((o) => ({ ...o, [id]: !o[id] }));
  const isOpen = (id: string) => openIds[id] !== false; /* پیش‌فرض: همهٔ فصل‌ها باز */

  const chapters: Chapter[] = useMemo(() => [
    {
      id: 'intro',
      icon: ScrollText,
      fa: 'فصل ۱ — اساسنامه و مقدمه',
      en: 'Chapter 1 — Charter & intro',
      desc: {
        fa: 'بمب کلاب یک کلاب بازی حرفه‌ای است: بازی‌های کارتی و تخته‌ای، چت زندهٔ باشگاه، مسابقه‌های تورنومنت و اقتصاد بمب گلد. این سند، قرارداد شما با کلاب است — با ساخت حساب و ادامهٔ بازی، همهٔ فصل‌های آن را می‌پذیرید.',
        en: 'BombClub is a professional gaming club: card & board games, a live club chat, tournaments and the BombGold economy. This document is your contract with the club — by creating an account and continuing to play you accept every chapter of it.',
      },
      rows: [
        { fa: 'حساب شما شخصی است؛ فروش، اجاره یا واگذاری حساب به دیگری ممنوع است و مسئولیت هر کنش با نام حساب، با خود صاحب حساب است.', en: 'Your account is personal; selling, renting or handing the account to someone else is forbidden — every action under your account is your own responsibility.' },
        { fa: 'نام کاربری باید محترم باشد؛ نام توهین‌آمیز، نام‌برندهٔ خارجی یا جعل هویت کادر و دیگران با اولین گزارش اصلاح یا مسدود می‌شود.', en: 'Game IDs must stay respectful: insulting names, brand impersonation or faking staff/others gets corrected or suspended on first report.' },
        { fa: 'تغییر شناسه (Change ID) یک قلم فروشگاه است و مهاجرت همهٔ داده‌ها — سکه، لول، رنک‌ها، VIP و خریدها — را خودکار انجام می‌دهد؛ سوءاستفاده برای فرار از جریمه باطل است.', en: 'Change ID is a store item that automatically migrates all data — coins, level, ranks, ViP and purchases; using it to dodge penalties is void.' },
        { fa: 'نسخهٔ جاری این اساسنامه همیشه با برچسب نسخه در انتهای همین صفحه دیده می‌شود و تغییرها با اعلان رسمی به همه اعلام می‌شود.', en: 'The current charter version is always tagged at the bottom of this page; changes are announced with an official notice.' },
      ],
    },
    {
      id: 'general',
      icon: Users,
      fa: 'فصل ۲ — قوانین عمومی کلاب',
      en: 'Chapter 2 — General club rules',
      desc: {
        fa: 'احترام، بازی تمیز و صداقت — سه ستون بمب کلاب.',
        en: 'Respect, fair play and honesty — the three pillars of BombClub.',
      },
      rows: [
        { fa: 'احترام متقابل اجباری است: توهین، تهدید، اذیت و آزار، تبعیض و دعوا در هر بخش کلاب ممنوع است.', en: 'Mutual respect is mandatory: insults, threats, harassment, discrimination and flame wars are banned everywhere in the club.' },
        { fa: 'بازی تمیز: تقلب، سوءاستفاده از باگ، استفاده از ابزار تغییر نتیجه و هم‌دستی در باخت (تیم‌بازی جعلی) ممنوع است؛ موتور ضد تقلب بردهای غیرعادی را ثبت می‌کند.', en: 'Fair play: cheating, bug abuse, result manipulation tools and staged losses are forbidden — the anti-cheat engine logs abnormal wins.' },
        { fa: 'تبلیغ و لینک بی‌اجازه: معرفی سرویس دیگر، فروش شارژ خارج از کلاب و هر پیام تبلیغاتی بدون اجازهٔ مدیریت ممنوع است.', en: 'No unsolicited ads: promoting other services, selling charges outside the club or any promotional message needs management approval.' },
        { fa: 'محرمانگی پرداخت: رسید واریز، شماره کارت کادر و اطلاعات حساب‌های دیگران را منتشر نکنید؛ پرداخت فقط از درگاه‌های رسمی کیف پول معتبر است.', en: 'Payment confidentiality: never publish deposit receipts, staff card numbers or other users’ info; payments are only valid through the official wallet gateways.' },
        { fa: 'هر بازیکن فقط یک حساب فعال مجاز دارد؛ ساخت حساب دوم برای دور زدن میوت، بن یا سقف‌ها ممنوع است.', en: 'One active account per player; creating a second account to bypass mutes, bans or caps is forbidden.' },
      ],
    },
    {
      id: 'chat',
      icon: MessagesSquare,
      fa: 'فصل ۳ — قوانین چت و گفت‌وگو',
      en: 'Chapter 3 — Chat & conversation rules',
      desc: {
        fa: 'چت کلاب زنده است: چت روم اصلی، چت‌روم‌های ساختهٔ کادر، پیام شخصی، گروه‌های شخصی و پشتیبانی. همهٔ آن‌ها تابع این فصل‌اند.',
        en: 'Club chat is live: the main room, staff-created rooms, DMs, personal groups and support. All of them follow this chapter.',
      },
      rows: [
        { fa: `فیلتر الفاظ رکیک روشن است و رفتار پیام رکیک از پنل مدیریت تعیین می‌شود (ماسک با «***» یا حذف کامل پیام). فهرست الفاظ ممنوعه توسط کادر نگه‌داری می‌شود.`, en: 'The profanity filter is on; how a flagged message is treated (masked with “***” or removed entirely) is set from the admin panel. The banned-word list is maintained by staff.' },
        { fa: `میوت خودکار: بعد از ${digits(st.autoMuteThreshold)} تخلف رکیک در یک نشست، میوت خودکار فعال می‌شود؛ تکرار بعد از میوت یعنی گزارش به کادر و مسدودسازی.`, en: `Auto-mute: after ${st.autoMuteThreshold} profanity strikes in one session the auto-mute fires; repeating after a mute is reported to staff and escalates to suspension.` },
        { fa: 'کاراکترهای نامرئی، جعل نام، فریب با متن جعلی و دور زدن فیلتر (فاصله‌گذاری و ترکیب حروف) ممنوع است — سامانه همهٔ پیام‌ها را پیش از ثبت پاک‌سازی می‌کند.', en: 'Invisible characters, name spoofing, fake-message tricks and filter evasion (spacing, letter mixing) are banned — the system sanitizes every message before storing.' },
        { fa: `حالت آرامش چت: کادر می‌تواند بین دو پیام پیاپی بازیکنان فاصلهٔ اجباری (۵/۱۰/۳۰ ثانیه) بگذارد؛ ناظر و مدیریت مستثنا هستند.`, en: 'Slow mode: staff can enforce a mandatory gap (5/10/30s) between consecutive player messages; moderators and management are exempt.' },
        { fa: 'چت‌روم‌های اختصاصی فقط کادر می‌سازد (تا ۹ اتاق، نام تا ۲۴ حرف) و می‌تواند هر اتاق را با دروازهٔ سطح (۱۰/۲۰/۳۰/۵۰+) محدود کند؛ ورود غیرمجاز به اتاق رنکی ممنوع است.', en: 'Exclusive rooms are staff-created only (up to 9 rooms, 24-char names) and can be gated by level (10/20/30/50+); entering a gated room without the level is forbidden.' },
        { fa: 'گروه‌های شخصی: هر بازیکن تا ۶ گروه با نام تا ۲۶ حرف می‌سازد؛ سازندهٔ گروه میزبان است و دستورهای /kick /mute /unmute /pin /welcome /del /close فقط در گروه خودش کار می‌کند.', en: 'Personal groups: each player may create up to 6 groups (26-char names); the creator is the host and the /kick /mute /unmute /pin /welcome /del /close commands work only in their own group.' },
        { fa: 'پیام صوتی فقط داخل گروه‌های شخصی مجاز است؛ ارسال صدای توهین‌آمیز یا نویز آزاردهنده با همان قواعد متنی جریمه می‌شود.', en: 'Voice messages are allowed only inside personal groups; abusive or noisy audio gets the same penalties as text.' },
        { fa: 'پشتیبانی: گفت‌وگوی پشتیبانی با بازیکن آغاز می‌شود و تا وقتی کادر تیکت را نبسته، پیام جدید پذیرفته نمی‌شود؛ ارسال پیام‌های بی‌مورد و تکراری در پشتیبانی = کاهش اعتبار.', en: 'Support: the thread is opened by the player; no new messages until staff closes the ticket — spamming support costs credit.' },
        { fa: 'تیکت رسمی کادر یک‌طرفه است: فقط ناظران و مدیریت می‌نویسند و با «اتمام چت» کامل از حافظه پاک می‌شود؛ صفحهٔ رسمی را نبندید و مطالعه کنید.', en: 'Official staff tickets are one-way: only moderators and management write; the page is wiped from memory on “end chat” — read it before acknowledging.' },
        { fa: 'حفظ حریم خصوصی: ضبط، اسکرین‌شات یا بازنشر گفت‌وگوی خصوصی دیگران بدون اجازهٔ طرفین ممنوع است.', en: 'Privacy: recording, screenshotting or re-publishing others’ private conversations without consent is forbidden.' },
      ],
    },
    {
      id: 'points',
      icon: Trophy,
      fa: 'فصل ۴ — امتیازها و رتبه‌ها (ریز به ریز)',
      en: 'Chapter 4 — Points & ranks (in detail)',
      desc: {
        fa: 'چهار سامانهٔ امتیازی جدا داریم: XP و لِوِل، رنک هر بازی، رپ (مدال‌های کلاب) و اعتبار. این‌ها را با هم اشتباه نگیرید:',
        en: 'Four separate scoring systems: XP & level, per-game rank, Rap (club medals) and credit. Keep them apart:',
      },
      rows: [
        { fa: `XP و لِوِل: هر ۲۵۰ XP یک لِوِل. برد بازی کارتی ≈ ${digits(130)} XP، برد نرد ${digits(140)} XP و مارس ${digits(220)} XP، باخت‌ها ۴۰ تا ۴۵ XP، و هر خرید فروشگاه ≈ ${digits(30)} XP می‌دهد. عناوین لِوِل: برنزی (تا ۳)، نقره‌ای (۴ تا ۷)، طلایی (۸ تا ۱۴)، الماسی (۱۵ به بالا).`, en: `XP & level: one level per 250 XP. Card-game win ≈ 130 XP, backgammon win 140 / mars 220, losses 40–45, each store purchase ≈ 30 XP. Level titles: Bronze (≤3), Silver (4–7), Gold (8–14), Diamond (15+).` },
        { fa: 'رنک هر بازی (مستقل برای حکم، شلم، اسپیک، نرد، فوتبال انگشتی و پینت‌بال): برد آنلاین +۴۰، برد آفلاین +۲۴، مساوی +۱۰، باخت −۱۰. پله‌های رنک:', en: 'Per-game rank (independent for Hokm, Shelem, Spades, Backgammon, Finger football and Paintball): online win +40, offline win +24, draw +10, loss −10. Rank tiers:' },
        { fa: `رپ (Rank Points): هر برد آنلاین +${digits(st.rapPerWinOnline)} و هر برد آفلاین +${digits(st.rapPerWinOffline)} رپ؛ نرخ‌ها از پنل مدیریت قابل تغییر است و در رویدادهای ×۲ دوبرابر می‌شود. رپ مبنای جدول قهرمانی کلاب است.`, en: `Rap: +${st.rapPerWinOnline} per online win and +${st.rapPerWinOffline} per offline win; rates are panel-managed and double in ×2 events. Rap drives the club leaderboard.` },
        { fa: `اعتبار (Credit): هر حساب از سقف ${digits(110)} شروع می‌کند؛ پاداش ورود روزانه ${digits(1)} تا ${digits(4)} اعتبار. جرایم: هشدار رسمی −۱، تأیید ریپورت −۵، ریپورت شدید −۱۵. افت تا ${digits(80)} = میوت خودکار و قفل شروع بازی تا بازگشت اعتبار.`, en: `Credit: every account starts at a cap of 110; daily login gives 1–4. Penalties: official warning −1, confirmed report −5, severe report −15. Falling to 80 = auto-mute and locked game starts until credit recovers.` },
        { fa: `سلامت (باتری): روزانه ${digits(st.healthDailyFree)} واحد رایگان؛ هر واحد ${digits(st.healthRefillMin)} دقیقه بعد پر می‌شود. پایان هر مسابقه ${digits(st.healthCostFinish || 1)} واحد هزینه دارد و هر واحد در فروشگاه ${st.healthUnitPrice === 0.5 ? '۰٫۵' : digits(st.healthUnitPrice)} بمب گلد است. باتری خالی = قفل میز جدید تا شارژ.`, en: `Health (battery): ${st.healthDailyFree} free units daily; each unit refills every ${st.healthRefillMin} minutes. Finishing a match costs ${st.healthCostFinish || 1} unit; one unit costs 0.5 BombGold in the store. An empty battery locks new tables until recharge.` },
        { fa: `بمب گلد: ارز کلاب. هر بمب گلد ${num(st.bombGoldToman)} تومان و هر ترون ${num(st.trxToman)} تومان؛ حداقل شارژ ${num(st.minDepositToman)} تومان. تأیید نهایی واریز در پنل مدیریت انجام می‌شود و سکه آنی نشسته می‌شود.`, en: `BombGold: the club currency. One BombGold = ${st.bombGoldToman} Toman, TRX = ${st.trxToman} Toman; minimum deposit ${st.minDepositToman} Toman. Deposits are approved in the admin panel and credited instantly.` },
        { fa: `گنجینهٔ روزانه: با ${digits(2)} تا ${digits(10)} بازی در روز، صندوق‌های برنزی تا طلایی باز می‌شود (بمب گلد، قلم ظاهری و کیسهٔ شانس). بلیط تورنومنت ${st.vipPrice ? '' : ''}${'۲٫۵'} بمب گلد است و جایزه‌اش را مدیریت تعیین می‌کند.`, en: 'Daily treasure: 2–10 games a day open the bronze-to-gold chests (BombGold, cosmetic items, chance pouches). The tournament ticket costs 2.5 BombGold and prizes are set by management.' },
      ],
    },
    {
      id: 'games',
      icon: Gamepad2,
      fa: 'فصل ۵ — قوانین بازی‌ها',
      en: 'Chapter 5 — Game rules',
      desc: {
        fa: 'قواعد هر میز در لحظهٔ بازی هم کنار شماست؛ این فصل چارچوب کلی است.',
        en: 'Each table shows its rules live; this chapter is the framework.',
      },
      rows: [
        { fa: 'حکم کلاسیک و حکم اسپیک: حاکم حکم را انتخاب می‌کند، کُت یعنی همهٔ ۱۳ دست، مارس یعنی هر دو تیم یک‌بار کُت. قطع کردن حکم حاکم ممنوع است. امتیاز دست‌ها به رنک و رپ همان بازی اضافه می‌شود.', en: 'Hokm & Spades: the hakem picks the trump, kot = all 13 tricks, mars = each team kot once. Cutting the hakem’s suit is forbidden. Trick points feed that game’s rank and rap.' },
        { fa: 'شلم حرفه‌ای: پیشنهاد از ۴۰۰ شروع می‌شود و هر پیشنهاد باید بالاتر باشد؛ ناکام شدن تیم در پیشنهاد یعنی اسکرو. ثبت نتیجه به امتیاز رنک شلم می‌رود.', en: 'Shelem: bidding starts at 400 and every bid must be higher; failing the bid scores the opponents. Results feed Shelem’s rank points.' },
        { fa: 'تخته نرد: با تاس واقعی رندومی، مارس دوبرابر امتیاز است و دبل‌کردن مکعب داگ قبل از رول حاکمیت دارد. تاخیر طولانی در نوبت = باخت فنی با تشخیص سامانه.', en: 'Backgammon: real random dice, mars doubles the points, the doubling cube applies before the roll. Long turn stalls = technical loss by the system.' },
        { fa: 'فوتبال انگشتی و پینت‌بال: زمان مسابقه کوتاه است؛ قطع اتصال وسط مسابقه = باخت آن راند. پینت‌بال رنک مستقل دارد و نتیجهٔ آن در لیگ همان بازی ثبت می‌شود.', en: 'Finger football & Paintball: matches are short; disconnecting mid-game loses that round. Paintball has its own rank and its result is logged in its league.' },
        { fa: 'بازی سریع آنلاین: صف تا ۲۵ ثانیه با بازیکن واقعی پر می‌شود و بعد ربات می‌نشیند؛ مسابقهٔ سریع معمولاً ۳ دست است (از پنل تا مسابقهٔ کامل تغییر می‌کند).', en: 'Quick play online: the queue waits ~25s for a real player, then a bot joins; quick matches are usually 3 hands (panel-set, up to a full match).' },
        { fa: 'میزها و ساعت کاری: کادر می‌تواند هر بازی را موقتاً به تعمیرات ببرد، میزها را ببندد یا ساعت شروع بگذارد؛ میز رسمی ViP مخصوص اعضای ViP است.', en: 'Tables & hours: staff can put any game under maintenance, close tables or set a start time; the official ViP table is members-only.' },
      ],
    },
    {
      id: 'store',
      icon: ShoppingBag,
      fa: 'فصل ۶ — فروشگاه و اقتصاد',
      en: 'Chapter 6 — Store & economy',
      desc: {
        fa: 'همهٔ خریدها با بمب گلد و در درگاه رسمی فروشگاه انجام می‌شود.',
        en: 'Every purchase is BombGold-only, through the official store.',
      },
      rows: [
        { fa: 'فروشگاه اقلام ظاهری است: میز کارتی، زمینه، قاب‌ها، مهر و تاس، Change ID و سلامت. هیچ قلمی مزیت ناعادلانهٔ بازی نمی‌دهد.', en: 'The store is cosmetic: card tables, backgrounds, frames, stamps & dice, Change ID and health. No item grants an unfair game advantage.' },
        { fa: `کادر می‌تواند قیمت هر قلم را عوض کند، تخفیف سراسری (تا ۹۰٪) بگذارد، هر دسته را موقتاً ببندد یا سقف خرید روزانه تعیین کند؛ قیمت ویترینِ لحظهٔ خرید معتبر است.`, en: 'Staff can re-price items, apply up to 90% global discount, close categories or set daily purchase caps; the price shown at purchase time is the valid one.' },
        { fa: `شارژ کیف پول فقط با کارت‌به‌کارت به کارت رسمی کادر یا ترون به آدرس رسمی است؛ رسید جعلی = مسدودسازی. حداقل شارژ ${num(st.minDepositToman)} تومان و تأیید نهایی در پنل کادر است.`, en: `Wallet top-ups go only to the staff’s official card or the official TRON address; fake receipts = suspension. Minimum ${st.minDepositToman} Toman, approved in the staff panel.` },
        { fa: 'خرید برگشتی و استرداد: قلم مصرف‌شده (سلامت، Change ID) بازخرید نمی‌شود؛ خطای دوباره‌خریدی با پشتیبانی رسیدگی می‌شود.', en: 'Refunds: consumed items (health, Change ID) are non-refundable; double-purchase errors are handled via support.' },
      ],
    },
    {
      id: 'vip',
      icon: Crown,
      fa: 'فصل ۷ — حساب ViP',
      en: 'Chapter 7 — ViP account',
      desc: {
        fa: 'ViP یک عضویت افتخاری است که فقط مدیریت کلاب اعطا می‌کند.',
        en: 'ViP is an honorary membership granted only by club management.',
      },
      rows: [
        { fa: `دو مسیر عضویت: اعطای مستقیم از پنل مدیریت (منبع رسمی) یا خرید از فروشگاه وقتی کادر آن را باز گذاشته باشد؛ قیمت پایه ${digits(st.vipPrice)} بمب گلد است و کادر می‌تواند تغییرش دهد.`, en: `Two paths: direct granting from the admin panel (the official source) or buying from the store if staff left it open; base price ${st.vipPrice} BombGold, panel-adjustable.` },
        { fa: 'مزایا: فروشگاه ویژهٔ ViP، میز رسمی ViP در لابی، پروفایل با رنک و نشان ViP، آیکون‌های ویژه و پری‌ویو قاب‌ها. مزیت ناعادلانهٔ بازی به هیچ‌کس داده نمی‌شود.', en: 'Benefits: the ViP-only store, the official ViP lobby table, a ViP-rank profile with special icons and frame previews. No unfair gameplay advantage is ever granted.' },
        { fa: 'فروشگاه ویژهٔ ViP می‌تواند به‌تفکیک قلم باز/بسته شود؛ اقلام ViP فقط با عضویت فعال قابل خرید و تجهیز هستند.', en: 'The ViP store can be open/closed per item; ViP items require an active membership to buy and equip.' },
        { fa: 'سلب عضویت: تخلف سنگین، سوءاستفاده از مزایا یا توقف پرداخت‌های مشکل‌دار می‌تواند به سلب ViP منجر شود؛ سکه و خریدهای دیگر بازنمی‌گردند.', en: 'Revocation: serious violations, benefit abuse or problematic payments can end ViP; coins and other purchases remain.' },
      ],
    },
    {
      id: 'security',
      icon: ShieldAlert,
      fa: 'فصل ۸ — امنیت، تخلفات و جرایم',
      en: 'Chapter 8 — Security, violations & penalties',
      desc: {
        fa: 'موتورهای امنیت کلاب همیشه بیدارند و دفتر فعالیت ناظران همه‌چیز را ثبت می‌کند.',
        en: 'The club’s security engines never sleep; the moderator journal logs everything.',
      },
      rows: [
        { fa: 'ضد تقلب: برد غیرعادی سریع ثبت و برای بازبینی کادر می‌رود؛ تکرار = بازگشت جوایز و جریمهٔ رنک.', en: 'Anti-cheat: abnormally fast wins are logged for staff review; repetition = reward rollback and rank penalties.' },
        { fa: `ضد حمله: بیش از ${digits(st.antiDdosMaxPer10s)} کنش چت/ری‌اکشن در ۱۰ ثانیه = کول‌داون؛ ادامهٔ موج = میوت خودکار ۱۰ دقیقه‌ای و بعد از ۳ موج، بن IP خودکار.`, en: `Anti-flood: more than ${st.antiDdosMaxPer10s} chat/reaction actions per 10s = cooldown; continuing the wave = 10-minute auto-mute, and after 3 waves an automatic IP ban.` },
        { fa: 'ضد کپی: بستن راست‌کلیک، کپی و کلیدهای Ctrl+U/S/P برای حفاظت از محتوای کلاب؛ هر تلاش ثبت می‌شود.', en: 'Anti-copy: right-click, copy and Ctrl+U/S/P are blocked to protect club content; every attempt is logged.' },
        { fa: 'بن IP: مدیریت می‌تواند یک شبکه را با مدت مشخص مسدود کند؛ دستگاه‌های آن شبکه تا پایان مدت قفل می‌شوند (حساب‌های کادر مستثنا هستند تا بن را رفع کنند).', en: 'IP ban: staff can block a network for a set duration; devices on it stay locked (staff accounts are exempt so they can lift it).' },
        { fa: 'پله‌های جریمه: هشدار رسمی (−۱ اعتبار) → میوت زمان‌دار (۵ دقیقه تا ۲۴ ساعت) → بن کلاب (موقت تا دائمی). جرایم سنگین: تقلب، کلاهبرداری پرداخت، توهین شدید و اذیت و آزار.', en: 'Penalty ladder: official warning (−1 credit) → timed mute (5min–24h) → club ban (temporary to permanent). Heavy offenses: cheating, payment fraud, severe insults and harassment.' },
        { fa: 'دفتر امنیت و دفتر ناظران: همهٔ بن‌ها، میوت‌ها، هشدارها و موج‌های ضدحمله با نام کادرِ اجراکننده ثبت می‌شوند؛ هیچ جریمه‌ای بدون ردپا نیست.', en: 'Security & moderator journals: every ban, mute, warning and anti-flood wave is recorded with the acting staff name — no penalty is untraceable.' },
        { fa: 'نظارت رسمی: مدیریت برای حفظ سلامت کلاب بازبینی فنی روی بازی‌ها و گفت‌وگوها دارد؛ این بازبینی حرفه‌ای و بدون دخالت در بازی معمولی است.', en: 'Official oversight: management performs technical review across games and conversations to keep the club healthy — professional and never interfering with normal play.' },
      ],
    },
    {
      id: 'rights',
      icon: LifeBuoy,
      fa: 'فصل ۹ — حقوق بازیکن',
      en: 'Chapter 9 — Player rights',
      desc: {
        fa: 'حقوق تو هم مثل قوانین تو جدی است.',
        en: 'Your rights matter exactly as much as your rules.',
      },
      rows: [
        { fa: 'دسترسی به پشتیبانی: از دکمهٔ بمبات در نوار بالا، پیام شما مستقیم به ناظر و Operator پشتیبانی می‌رسد و پاسخ با عنوان رسمی کادر می‌آید.', en: 'Support access: from the BombBot button in the top bar your message goes straight to the support moderator and Operator, answered with official staff titles.' },
        { fa: 'ریپورت: هر بازیکن می‌تواند تخلف دیگران را با دلیل گزارش کند؛ ریپورت خلاف واقع که ثابت شود خودش جریمه دارد، ریپورت درست به کلاب کمک می‌کند.', en: 'Reporting: anyone can report violations with a reason; proven false reports penalize the reporter, honest ones help the club.' },
        { fa: 'دادهٔ شما مال شماست: سکه‌ها، لول، رنک‌ها، خریدها و تنظیمات روی همین دستگاه ذخیره می‌شود؛ پاک‌سازی حافظهٔ مرورگر یعنی از نو — پس قبل از پاک‌کردن داده، از پشتیبانی راهنما بگیرید.', en: 'Your data is yours: coins, level, ranks, purchases and settings live on this device; clearing browser storage means starting over — ask support before wiping data.' },
        { fa: 'اعتراض به جریمه: هر جریمه از پشتیبانی قابل اعتراض است؛ کادر با بررسی دفتر امنیت پاسخ رسمی می‌دهد.', en: 'Appeals: every penalty can be appealed through support; staff answers officially after reviewing the security journal.' },
        { fa: 'اعلان رسمی: تغییرهای مهم (قوانین، نرخ‌ها، تعمیرات) با نوتیف و نوار پیام ناظران و مدیران اعلام می‌شود.', en: 'Official announcements: major changes (rules, rates, maintenance) are announced via notifications and the moderators & management ticker.' },
      ],
    },
  ], [st, digits, num]);

  const tierChips = RANK_TIERS;

  return (
    <div className="relative h-full">
      <div className="no-scrollbar h-full overflow-y-auto overscroll-contain px-4 pb-36">
        {/* سرلوحه */}
        <div className="sticky top-0 z-30 -mx-4 flex items-center gap-3 bg-linear-to-b from-[#0e0c22] via-[#0e0c22]/85 to-transparent px-4 pb-3 pt-2">
          <button onClick={() => app.back()} aria-label={t('بازگشت', 'Back')} className="grid h-10 w-10 place-items-center rounded-full bg-white/[0.06] text-white/80 ring-1 ring-white/10 transition active:scale-90">
            <ArrowRight size={18} className="rtl:-scale-x-100" />
          </button>
          <div className="min-w-0 flex-1">
            <div className="text-[17px] font-black">{t('قوانین کلاب', 'Club rules')}</div>
            <div className="text-[11.5px] text-white/50">{t('اساسنامهٔ کامل بمب کلاب — از چت تا امتیازها', 'The full BombClub charter — from chat to points')}</div>
          </div>
          <span className="grid h-10 w-10 place-items-center rounded-full bg-amber-400/15 text-amber-200 ring-1 ring-amber-300/30">
            <ScrollText size={18} />
          </span>
        </div>

        {/* هیرو */}
        <div className="rules-hero mt-1 overflow-hidden rounded-[26px] p-5" data-testid="rules-hero">
          <div className="flex items-center gap-2 text-[11px] font-black text-amber-200">
            <BadgeCheck size={14} />
            {t('سند رسمی کلاب', 'Official club document')}
          </div>
          <h1 className="mt-1.5 text-[21px] font-black leading-snug">{t('اساسنامهٔ بمب کلاب', 'The BombClub charter')}</h1>
          <p className="mt-1.5 text-[12px] leading-relaxed text-white/60">
            {t('۹ فصل، تک‌تک قواعد چت، امتیازها، بازی‌ها، فروشگاه، ViP و امنیت — ریز به ریز و شفاف. با ادامهٔ بازی در کلاب، این سند را پذیرفته‌ای.', 'Nine chapters covering chat, points, games, store, ViP and security — detailed and transparent. By continuing to play you accept this document.')}
          </p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {chapters.map((c, i) => (
              <button
                key={c.id}
                onClick={() => { document.getElementById(`ch-${c.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}
                className="rules-jump-chip"
                data-testid={`rules-jump-${c.id}`}
              >
                <span className="font-black text-amber-200">{digits(i + 1)}</span>
                {isFa ? c.fa.split('— ')[1] : c.en.split('— ')[1]}
              </button>
            ))}
          </div>
        </div>

        {/* فصل‌ها */}
        <div className="mt-3 space-y-3">
          {chapters.map((c, ci) => {
            const open = isOpen(c.id);
            const Icon = c.icon;
            return (
              <section key={c.id} id={`ch-${c.id}`} className="rules-chapter" data-testid={`rules-ch-${c.id}`}>
                <button onClick={() => toggle(c.id)} aria-expanded={open} className="flex w-full items-center gap-3 px-4 pb-2.5 pt-3.5 text-start">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-violet-400/15 text-violet-200 ring-1 ring-violet-300/25">
                    <Icon size={18} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14.5px] font-black">{isFa ? c.fa : c.en}</span>
                    <span className="block truncate text-[10.5px] text-white/45">{isFa ? c.desc.fa : c.desc.en}</span>
                  </span>
                  <ChevronDown size={16} className={cn('shrink-0 text-white/40 transition-transform', open && 'rotate-180')} />
                </button>
                {open && (
                  <div className="px-4 pb-4">
                    <ol className="space-y-2">
                      {c.rows.map((r, ri) => (
                        <RuleRow key={ri} n={ri + 1}>
                          {isFa ? r.fa : r.en}
                          {c.id === 'points' && ri === 1 && (
                            <span className="mt-2 flex flex-wrap gap-1.5">
                              {tierChips.map((tt) => (
                                <span key={tt.id} className="rounded-full px-2 py-0.5 text-[10px] font-black ring-1" style={{ color: tt.color, background: `${tt.color}18`, borderColor: 'transparent', boxShadow: `inset 0 0 0 1px ${tt.color}55` }}>
                                  {isFa ? tt.fa : tt.en} · {num(tt.min)}+
                                </span>
                              ))}
                            </span>
                          )}
                        </RuleRow>
                      ))}
                    </ol>
                    {ci === chapters.length - 1 && (
                      <div className="mt-3 rounded-2xl border border-amber-300/25 bg-amber-400/[0.07] px-4 py-3 text-center text-[11px] font-bold text-amber-100/85">
                        {t('بمب کلاب — بازی تمیز، چت تمیز، بردهای واقعی 💣', 'BombClub — clean play, clean chat, real wins 💣')}
                      </div>
                    )}
                  </div>
                )}
              </section>
            );
          })}
        </div>

        {/* پانویس */}
        <div className="mt-4 flex items-center justify-center gap-2 text-[10px] text-white/35">
          <span className="rounded-full bg-white/[0.06] px-2.5 py-1 font-bold" data-testid="rules-version">{t('اساسنامه · نسخهٔ ۱۰۰', 'Charter · v100')}</span>
          <span>{t('آخرین به‌روزرسانی نرخ‌ها از پنل مدیریت زنده خوانده می‌شود', 'rates are read live from the admin panel')}</span>
        </div>
      </div>
    </div>
  );
}
