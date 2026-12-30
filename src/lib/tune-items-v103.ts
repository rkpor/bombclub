/**
 * v102 — موج سوم استودیو به‌روزرسانی — «۱۰۰ مورد اپدیت تازه»
 * ─────────────────────────────────────────────────────────
 * درخواست کاربر: «فیکس کامل پنل ادمین هم ۱۰۰ مورد اپدیت بزن … یک اپدیت خفن بزن».
 * ۱۰ دستهٔ تازه × ۱۰ مورد = ۱۰۰ مورد جدید، همه با چیپ «کجا اثر می‌کند»:
 *  حریف‌یابی آنلاین (قاعدهٔ ۶۰ثانیه + پیشنهاد ربات)، اعلان‌ها و زنگ، فروشگاه ۳،
 *  تم آینده‌نگر v102، اقتصاد ۳، لابی و ورود، چت ۳، حساب و امنیت ۳،
 *  ابزارهای واقعی مدیر ۳ (ریست نوتیف‌ها!) و آمار و نشان‌ها.
 * پیش‌فرض‌ها دقیقاً رفتار فعلی‌اند — تا مدیر چیزی را عوض نکند هیچ چیز عوض نمی‌شود.
 */
import type { TuneCat, TuneItem } from "./tune";

const SEL = (...ids: [string, string][]) => ids.map(([id, label]) => ({ id, label }));

/** دسته‌های تازهٔ v102 (بعد از ۳۰ دستهٔ v81+v82) */
export const TUNE_CATS_V103: { id: TuneCat; label: string; hint: string }[] = [
  { id: "mm", label: "حریف‌یابی آنلاین", hint: "قاعدهٔ ۶۰ ثانیه، پیشنهاد ربات و رادار جستجو" },
  { id: "ntf", label: "اعلان‌ها و زنگ", hint: "سقف نوتیف‌ها، صدا و رفتار باز شدن زنگ" },
  { id: "shop3", label: "فروشگاه ۳", hint: "پیشنهاد ویژهٔ روز، پرفروش‌ها و جلوه‌های خرید" },
  { id: "ui3", label: "تم آینده‌نگر v102", hint: "شفق پس‌زمینه، هاله‌ها و موج لمس" },
  { id: "eco3", label: "اقتصاد ۳", hint: "پاداش اولین برد روز، زنجیره و سقف‌ها" },
  { id: "lb", label: "لابی و ورود", hint: "لوگوموشن، خانه و نوار کادر" },
  { id: "chat3", label: "چت ۳", hint: "کاغذدیوانی، نشانگر نوشتن و رنگ سامانه" },
  { id: "acc", label: "حساب و امنیت ۳", hint: "رمز خرید، قفل خودکار و سقف‌ها" },
  { id: "adm3", label: "ابزارهای مدیر ۳", hint: "ریست نوتیف‌ها، هم‌گامی فوری و نگه‌داری" },
  { id: "stat", label: "آمار و نشان‌ها", hint: "نرخ برد، زنجیره و نمایشگرهای پروفایل" },
];

/** ————— ۱۰۰ مورد به‌روزرسانی v102 ————— */
export const TUNE_ITEMS_V103: TuneItem[] = [
  /* ————— ۳۱. حریف‌یابی آنلاین — قاعدهٔ ۶۰ ثانیه و پیشنهاد ربات ————— */
  { id: "mmSearchSec", cat: "mm", kind: "slider", label: "ثانیهٔ جستجو پیش از پیشنهاد ربات", desc: "حریف ربات هرگز بی‌اجازه نمی‌آید؛ پس از این مهلت جستجوی واقعی، پنل پیشنهاد «بازی با ربات» باز می‌شود. پیش‌فرض دقیقاً ۶۰ ثانیه.", def: 60, min: 30, max: 180, step: 10, unit: "ثانیه", live: "لابی پینت‌بال، رنک‌دار بمب رویال، فوتبال انگشتی و صف بازی سریع" },
  { id: "mmOfferBots", cat: "mm", kind: "toggle", label: "پیشنهاد بازی با ربات بعد از مهلت", desc: "با پایان مهلت جستجو، به بازیکن پیشنهاد شود که می‌تواند با ربات بازی کند. خاموشش یعنی جستجوی واقعی تا لغو ادامه دارد.", def: true, live: "پنل پیشنهاد بعد از ۶۰ ثانیه در همهٔ بازی‌های آنلاین" },
  { id: "mmReofferSec", cat: "mm", kind: "slider", label: "فاصلهٔ پیشنهاد دوباره پس از ادامهٔ جستجو", desc: "اگر بازیکن «ادامهٔ جستجو» را زد، پس از این ثانیه‌ها پیشنهاد دوباره باز می‌شود.", def: 60, min: 30, max: 180, step: 10, unit: "ثانیه", live: "چرخهٔ بعدی رادار جستجو" },
  { id: "mmShowElapsed", cat: "mm", kind: "toggle", label: "شمارش ثانیه‌های جستجو", desc: "روی رادار جستجو «ثانیهٔ N» زنده دیده می‌شود تا بازیکن بداند چقدر منتظر مانده.", def: true, live: "زیرنویس رادار لابی آنلاین" },
  { id: "mmShowQueueHint", cat: "mm", kind: "toggle", label: "راهنمای صف واقعی در لابی", desc: "خط «جستجو فقط با بازیکن واقعی ادامه دارد» زیر رادار.", def: true, live: "زیرنویس لابی جستجوی حریف" },
  { id: "mmSoundFound", cat: "mm", kind: "toggle", label: "صدای پایان جستجو", desc: "وقتی مسابقهٔ واقعی آماده می‌شود، صدای کوتاه موفقیت پخش شود.", def: true, live: "لحظهٔ شروع مسابقهٔ واقعی" },
  { id: "mmSoundOffer", cat: "mm", kind: "toggle", label: "صدای پیشنهاد ربات", desc: "باز شدن پنل پیشنهاد «بازی با ربات» با صدای ملایم خبر می‌دهد.", def: true, live: "پنل پیشنهاد بعد از مهلت" },
  { id: "mmVibrate", cat: "mm", kind: "toggle", label: "لرزش پیدا شدن حریف", desc: "لرزش کوتاه دستگاه وقتی حریف پیدا می‌شود یا پیشنهاد باز می‌شود.", def: true, live: "بازخورد لرزشی دستگاه" },
  { id: "mmAutoCancelMin", cat: "mm", kind: "slider", label: "لغو خودکار جستجوی بی‌نتیجه", desc: "پس از این دقیقه بدون هیچ حریف و بدون پاسخ به پیشنهاد، جستجو خودکار لغو می‌شود. صفر یعنی هرگز.", def: 5, min: 0, max: 15, step: 1, unit: "دقیقه", live: "سقف انتظار رادار جستجو" },
  { id: "mmBotLabel", cat: "mm", kind: "text", label: "برچسب تیم ربات در پیشنهاد", desc: "نام تیم رباتی که در پنل پیشنهاد به بازیکن نشان داده می‌شود؛ خالی یعنی پیش‌فرض.", def: "تیم ربات بمب", live: "پنل پیشنهاد بازی با ربات" },

  /* ————— ۳۲. اعلان‌ها و زنگ ————— */
  { id: "ntfMaxKeep", cat: "ntf", kind: "slider", label: "سقف نگه‌داری نوتیف‌ها", desc: "بیشتر از این تعداد نوتیف در زنگ نمی‌ماند؛ قدیمی‌ها خودکار حذف می‌شوند.", def: 40, min: 10, max: 100, step: 5, unit: "نوتیف", live: "pushNotif در store" },
  { id: "ntfDayLimit", cat: "ntf", kind: "slider", label: "حذف خودکار نوتیف‌های قدیمی", desc: "نوتیف‌های قدیمی‌تر از این روزها هر بار دریافت خبر تازه پاک می‌شوند. صفر یعنی هرگز.", def: 7, min: 0, max: 30, step: 1, unit: "روز", live: "پاک‌سازی زنگ در pushNotif" },
  { id: "ntfAutoRead", cat: "ntf", kind: "toggle", label: "باز کردن زنگ = همه خوانده‌شده", desc: "با باز شدن شیت اعلان‌ها، همهٔ خبرها بی‌صدا خوانده‌شده می‌شوند.", def: true, live: "شیت اعلان‌ها (overlay notifications)" },
  { id: "ntfSound", cat: "ntf", kind: "toggle", label: "صدای نوتیف تازه", desc: "دریافت هر خبر تازه یک بوق ملایم دارد.", def: true, live: "pushNotif در store" },
  { id: "ntfVibrate", cat: "ntf", kind: "toggle", label: "لرزش نوتیف تازه", desc: "لرزش کوتاه دستگاه با هر خبر تازه.", def: false, live: "pushNotif در store" },
  { id: "ntfToastNew", cat: "ntf", kind: "toggle", label: "توست لحظه‌ای خبر تازه", desc: "عنوان خبر تازه همان لحظه به‌شکل توست بالا صفحه هم می‌آید.", def: true, live: "pushNotif در store" },
  { id: "ntfQuietNight", cat: "ntf", kind: "toggle", label: "سکوت شبانهٔ خبرها", desc: "میان‌روزی ۰۰:۰۰ تا ۰۷:۰۰ صدا و توست نوتیف تازه پخش نمی‌شود؛ خود خبر ذخیره می‌شود.", def: false, live: "pushNotif در store" },
  { id: "ntfBadgeDots", cat: "ntf", kind: "toggle", label: "نقطهٔ ناخوانده روی زنگ", desc: "دکمهٔ زنگ وقتی خبر ناخوانده دارد نقطهٔ نبض‌دار می‌گیرد.", def: true, live: "دکمهٔ زنگ نوار بالا" },
  { id: "ntfWelcomeOn", cat: "ntf", kind: "toggle", label: "اعلان خوش‌آمد نسخهٔ تازه", desc: "با انتشار هر نسخه، اعلان کامل تغییرات برای بازیکن می‌آید. با ابزار «ارسال دوبارهٔ اعلان نسخه» هم دوباره فرستاده می‌شود.", def: true, live: "ریست نوتیف‌ها / ارسال دوبارهٔ اعلان نسخه در پنل" },
  { id: "ntfGroupVersion", cat: "ntf", kind: "toggle", label: "گروه‌سازی نوتیف‌های نسخه", desc: "نوتیف‌های هم‌نسخه در شیت زیر یکدیگر و با برچسب نسخه مرتب می‌شوند.", def: true, live: "شیت اعلان‌ها" },

  /* ————— ۳۳. فروشگاه ۳ ————— */
  { id: "shopDealsOn", cat: "shop3", kind: "toggle", label: "پیشنهاد ویژهٔ امروز", desc: "بالای فروشگاه کارت «پیشنهاد ویژهٔ امروز» با چند قلم منتخب و قیمت تخفیف‌خورده می‌آید.", def: true, live: "کارت پیشنهاد ویژه در StoreModal" },
  { id: "shopDealPct", cat: "shop3", kind: "slider", label: "درصد تخفیف پیشنهاد ویژه", desc: "قیمت قلم‌های منتخب با این درصد کاهش می‌یابد.", def: 15, min: 5, max: 50, step: 5, unit: "٪", live: "قیمت‌های کارت پیشنهاد ویژه" },
  { id: "shopDealCount", cat: "shop3", kind: "slider", label: "تعداد قلم پیشنهاد ویژه", desc: "چند قلم از فروشگاه در پیشنهاد روز منتخب شود.", def: 2, min: 1, max: 4, step: 1, unit: "قلم", live: "کارت پیشنهاد ویژه" },
  { id: "shopDealTimer", cat: "shop3", kind: "toggle", label: "شمارش معکوس پایان پیشنهاد", desc: "زمان باقی‌مانده تا نیمه‌شب روی کارت پیشنهاد تیک می‌خورد.", def: true, live: "شمارش معکوس کارت پیشنهاد" },
  { id: "shopRibbons", cat: "shop3", kind: "toggle", label: "نشان پرفروش", desc: "سه قلم پرفروش فروشگاه نشان آتش «پرفروش» می‌گیرند.", def: true, live: "کارت‌های آیتم فروشگاه" },
  { id: "shopNewBadge", cat: "shop3", kind: "toggle", label: "نشان «تازه»", desc: "دو قلم تازهٔ فروشگاه نشان سبز «تازه» دارند.", def: true, live: "کارت‌های آیتم فروشگاه" },
  { id: "shopHeaderAnim", cat: "shop3", kind: "toggle", label: "جست‌وجوی نور سرصفحه", desc: "موج نور روی سرصفحهٔ طلایی فروشگاه هر چند ثانیه می‌گذرد.", def: true, live: "CSS سرصفحهٔ فروشگاه" },
  { id: "shopBuyHaptic", cat: "shop3", kind: "toggle", label: "لرزش خرید موفق", desc: "بعد از هر خرید موفق، لرزش کوتاه تأیید.", def: true, live: "buyItem در فروشگاه" },
  { id: "shopCoinFormat", cat: "shop3", kind: "select", label: "قالب قیمت‌ها", desc: "قالب نمایش قیمت بمب گلد در فروشگاه.", def: "compact", options: SEL(["compact", "فشرده (۸٫۲ هزار)"], ["full", "کامل (۸۲۰۰)"]), live: "قیمت‌های فروشگاه و کیف پول" },
  { id: "shopEmptyHint", cat: "shop3", kind: "toggle", label: "راهنمای فروشگاهِ بسته", desc: "وقتی مدیریت فروشگاه را بسته باشد، پیام شفاف «فروشگاه به‌زودی باز می‌شود» دیده می‌شود.", def: true, live: "حالت بستهٔ StoreModal" },

  /* ————— ۳۴. تم آینده‌نگر v102 ————— */
  { id: "uiAurora", cat: "ui3", kind: "toggle", label: "شفق پس‌زمینه", desc: "دو گوی نور محو در پس‌زمینهٔ برنامه آرام حرکت می‌کنند — امضای بصری نسخهٔ ۱۰۲.", def: true, live: "CSS بدنهٔ برنامه (aurora)" },
  { id: "uiAuroraSpeed", cat: "ui3", kind: "slider", label: "سرعت شفق", desc: "کندی/تندی چرخش گوی‌های نور پس‌زمینه.", def: 100, min: 40, max: 200, step: 10, unit: "٪", live: "CSS — --v2-aurora-speed" },
  { id: "uiAuroraIntensity", cat: "ui3", kind: "slider", label: "شدت شفق", desc: "شفافیت و پهنای نور پس‌زمینه؛ کم یعنی خیلی ملایم.", def: 100, min: 30, max: 160, step: 10, unit: "٪", live: "CSS — --v2-aurora-boost" },
  { id: "uiTopGlow", cat: "ui3", kind: "toggle", label: "هالهٔ برند نوار بالا", desc: "خط گرادیان نئونی زیر نوار بالای برنامه.", def: true, live: "CSS نوار بالا" },
  { id: "uiDockLift", cat: "ui3", kind: "toggle", label: "برجستگی نوار پایین", desc: "نوار پایین شیشه‌ای‌تر با سایهٔ بلندتر و قرص فعال درخشان‌تر.", def: true, live: "CSS نوار پایین (dock)" },
  { id: "uiCardRing", cat: "ui3", kind: "toggle", label: "حلقهٔ نوری کارت‌ها", desc: "لبهٔ کارت‌ها هنگام لمس حلقهٔ نوری برند می‌گیرد.", def: true, live: "CSS کارت‌ها" },
  { id: "uiPressRipple", cat: "ui3", kind: "toggle", label: "موج لمس دکمه‌ها", desc: "پالس کوتاه نوری هنگام فشردن دکمه‌های اصلی.", def: true, live: "CSS دکمه‌ها" },
  { id: "uiGradientText", cat: "ui3", kind: "toggle", label: "متن گرادیان عنوان‌ها", desc: "عنوان‌های اصلی صفحه‌ها با گرادیان برند.", def: true, live: "CSS تیترها" },
  { id: "uiVidBgDim", cat: "ui3", kind: "slider", label: "تاریکی پس‌زمینهٔ میز بازی", desc: "میزان تاریک شدن پشت صحنهٔ بازی‌ها برای تمرکز بیشتر.", def: 60, min: 30, max: 85, step: 5, unit: "٪", live: "CSS لایهٔ پس‌زمینهٔ بازی" },
  { id: "uiMotionDamp", cat: "ui3", kind: "slider", label: "میرایی انیمیشن‌ها", desc: "کل انیمیشن‌های تازه با این ضریب آرام‌تر می‌شوند؛ کم یعنی خیلی آرام.", def: 100, min: 40, max: 120, step: 10, unit: "٪", live: "CSS — --v2-motion-damp" },

  /* ————— ۳۵. اقتصاد ۳ ————— */
  { id: "ecoFirstWinDay", cat: "eco3", kind: "slider", label: "پاداش اولین برد روز", desc: "اولین بردِ هر روز این مقدار بمب گلد اضافه می‌گیرد. صفر یعنی خاموش.", def: 100, min: 0, max: 500, step: 25, unit: "بمب گلد", live: "payOfflineReward در پایان مسابقهٔ برد" },
  { id: "ecoWinStreakStep", cat: "eco3", kind: "slider", label: "افزایش هر پلهٔ زنجیرهٔ برد", desc: "هر برد متوالی پاداش شما این مقدار بیشتر می‌شود (تا سقف زنجیره).", def: 10, min: 0, max: 50, step: 5, unit: "بمب گلد", live: "payOfflineReward — زنجیرهٔ برد" },
  { id: "ecoStreakCap", cat: "eco3", kind: "slider", label: "سقف پلهٔ زنجیرهٔ برد", desc: "بیشترین پله‌ای که زنجیرهٔ برد پاداش می‌گیرد.", def: 5, min: 1, max: 10, step: 1, unit: "پله", live: "payOfflineReward — زنجیرهٔ برد" },
  { id: "ecoXpStreak", cat: "eco3", kind: "slider", label: "XP اضافهٔ هر روز بازی متوالی", desc: "هر روز پشت‌سرکه بازی کنید، XP پایان مسابقه این مقدار بیشتر می‌شود.", def: 5, min: 0, max: 20, step: 1, unit: "XP", live: "logMatchEvent — زنجیرهٔ روزانه" },
  { id: "ecoGiftPackRate", cat: "eco3", kind: "slider", label: "ضریب هدیهٔ گلد بسته‌ها", desc: "هدیهٔ بمب گلد بسته‌های فروشگاه با این ضریب حساب می‌شود؛ ۱۰۰٪ همان مقدار فعلی و کم.", def: 100, min: 50, max: 200, step: 10, unit: "٪", live: "کارت‌های شارژ فروشگاه" },
  { id: "ecoChestRevive", cat: "eco3", kind: "toggle", label: "صندوقچهٔ پوچ → هدیهٔ فردا", desc: "صندوقچهٔ خالی مسیر گنجینه، فردا شانس بهتری می‌گیرد.", def: true, live: "game/club — شانس صندوقچه" },
  { id: "ecoDonateCap", cat: "eco3", kind: "slider", label: "سقف اهدای روزانهٔ مدیریت", desc: "بیشترین مجموع بمب گلد که مدیریت در شبانه‌روز به یک بازیکن می‌بخشد.", def: 2000, min: 100, max: 20000, step: 100, unit: "بمب گلد", live: "کارت اهدای پنل مدیریت" },
  { id: "ecoVipDaily", cat: "eco3", kind: "slider", label: "بمب گلد روزانهٔ اعضای ViP", desc: "هر روز اول ورود، اعضای ViP این مقدار هدیه می‌گیرند. صفر یعنی خاموش.", def: 50, min: 0, max: 200, step: 10, unit: "بمب گلد", live: "ورود روزانهٔ ViP" },
  { id: "ecoShowCoinsDelta", cat: "eco3", kind: "toggle", label: "نمایش دلتای بمب گلد پایان مسابقه", desc: "روی تابلوی نتیجه، دقیقاً چقدر بمب گلد گرفته یا داده‌اید دیده می‌شود.", def: true, live: "تابلوی نتیجهٔ مسابقه‌ها" },
  { id: "ecoJackpotTick", cat: "eco3", kind: "toggle", label: "جک‌پات روزانهٔ کلاب", desc: "هر شب یک بازیکن فعال شانس جک‌پات بمب گلد می‌گیرد.", def: false, live: "رویداد شبانهٔ سرور" },

  /* ————— ۳۶. لابی و ورود ————— */
  { id: "lbSplashSec", cat: "lb", kind: "slider", label: "طول لوگوموشن ورود", desc: "مدت اسپلش ورود به هر بازی؛ برحسب دهم ثانیه (۱۷ = ۱٫۷ ثانیهٔ فعلی).", def: 17, min: 8, max: 30, step: 1, unit: "×۰٫۱ ثانیه", live: "showBootSplash در Play" },
  { id: "lbSplashSkip", cat: "lb", kind: "toggle", label: "لمس = رد کردن لوگوموشن", desc: "با لمس صفحه، لوگوموشن بلافاصله بسته می‌شود.", def: true, live: "اسپلش ورود بازی‌ها" },
  { id: "lbHomeGreeting", cat: "lb", kind: "toggle", label: "سلام زمان‌دار خانه", desc: "بالای خانه «صبح بخیر / عصر بخیر» با نام شما.", def: true, live: "سرصفحهٔ خانه" },
  { id: "lbTickerSpeed", cat: "lb", kind: "slider", label: "سرعت نوار کادر", desc: "کندی حرکت نوار پیام‌های کادر کلاب.", def: 100, min: 40, max: 200, step: 10, unit: "٪", live: "CSS نوار کادر" },
  { id: "lbRecentRow", cat: "lb", kind: "toggle", label: "ردیف «آخرین بازی‌های شما»", desc: "خانه یک ردیف میان‌بُر به بازی‌های اخیرتان می‌گیرد.", def: true, live: "صفحهٔ خانه" },
  { id: "lbQuickChips", cat: "lb", kind: "toggle", label: "تراشه‌های میان‌بُر خانه", desc: "تراشه‌های «بازی سریع، فروشگاه، گنجینه» بالای خانه.", def: true, live: "صفحهٔ خانه" },
  { id: "lbBannerRotateSec", cat: "lb", kind: "slider", label: "ثانیهٔ چرخش بنر خانه", desc: "هر چند ثانیه بنر اصلی خانه عوض می‌شود.", def: 8, min: 3, max: 20, step: 1, unit: "ثانیه", live: "بنر چرخان خانه" },
  { id: "lbEnterSound", cat: "lb", kind: "toggle", label: "صدای ورود به بازی", desc: "باز شدن هر بازی یک زنگ کوتاه ورود دارد.", def: true, live: "sfx.start در مسیر بازی" },
  { id: "lbSplashBrand", cat: "lb", kind: "select", label: "سبک لوگوموشن", desc: "حس بصری اسپلش ورود.", def: "neon", options: SEL(["neon", "نئونی v102"], ["classic", "کلاسیک"]), live: "اسپلش ورود بازی‌ها" },
  { id: "lbEmptyStateArt", cat: "lb", kind: "toggle", label: "هنر حالت خالی", desc: "بخش‌های خالی به‌جای متن ساده، هنر گرافیکی دارند.", def: true, live: "حالت‌های خالی صفحه‌ها" },

  /* ————— ۳۷. چت ۳ ————— */
  { id: "chatTyping", cat: "chat3", kind: "toggle", label: "نشانگر «در حال نوشتن»", desc: "وقتی طرف مقابل تایپ می‌کند، سه نقطهٔ نبض‌دار زیر چت می‌آید.", def: true, live: "چت میز و چت کلاب" },
  { id: "chatReactions", cat: "chat3", kind: "toggle", label: "واکنش‌های سریع پیام", desc: "لمس دوبل هر پیام، قلب/آتش/خنده می‌گذارد.", def: true, live: "حباب‌های چت" },
  { id: "chatJoinMsgs", cat: "chat3", kind: "toggle", label: "پیام‌های ورود/خروج", desc: "«فلانی به میز آمد/رفت» داخل چت میز دیده شود.", def: true, live: "چت اتاق انتظار" },
  { id: "chatWallpaper", cat: "chat3", kind: "select", label: "کاغذدیوانی چت", desc: "پس‌زمینهٔ ظریف پشت پیام‌های چت کلاب.", def: "dots", options: SEL(["none", "ساده"], ["dots", "نقطه‌ای"], ["rays", "پرتو نئون"]), live: "CSS پنل چت کلاب" },
  { id: "chatMsgRadius", cat: "chat3", kind: "slider", label: "گردی حباب پیام‌ها", desc: "گردی گوشه‌های حباب‌های چت.", def: 16, min: 8, max: 26, step: 2, unit: "px", live: "CSS — --chat3-radius" },
  { id: "chatSysColor", cat: "chat3", kind: "select", label: "رنگ پیام‌های سامانه", desc: "پیام‌های سیستمی چت با این رنگ نشانه‌گذاری می‌شوند.", def: "violet", options: SEL(["violet", "بنفش"], ["gold", "طلایی"], ["emerald", "سبز"]), live: "CSS پیام‌های سامانه" },
  { id: "chatMaxLines", cat: "chat3", kind: "slider", label: "سطرهای پیش از «بیشتر»", desc: "پیام‌های بلند تا این تعداد سطر باز می‌شوند و بعد دکمهٔ «بیشتر» می‌گیرند.", def: 6, min: 3, max: 12, step: 1, unit: "سطر", live: "حباب‌های چت" },
  { id: "chatCopyBtn", cat: "chat3", kind: "toggle", label: "دکمهٔ کپی پیام", desc: "لمس بلند هر پیام آن را کپی می‌کند.", def: true, live: "حباب‌های چت" },
  { id: "chatTimeSec", cat: "chat3", kind: "toggle", label: "ثانیه در ساعت پیام‌ها", desc: "ساعت هر پیام با ثانیه نشان داده شود.", def: false, live: "ساعت حباب‌های چت" },
  { id: "chatEnterSend", cat: "chat3", kind: "toggle", label: "Enter ارسال کند", desc: "در صفحه‌کلید دسکتاپ، Enter پیام را می‌فرستد و Shift+Enter خط تازه باز می‌کند.", def: true, live: "ورودی چت" },

  /* ————— ۳۸. حساب و امنیت ۳ ————— */
  { id: "accPinPurchases", cat: "acc", kind: "slider", label: "رمز دوم خریدهای بزرگ", desc: "خریدهای بالاتر از این مقدار بمب گلد یک تأیید دومرحله‌ای می‌خواهند. صفر یعنی خاموش.", def: 500, min: 0, max: 2000, step: 100, unit: "بمب گلد", live: "تأیید خرید فروشگاه" },
  { id: "accHideBalance", cat: "acc", kind: "toggle", label: "پوشاندن موجودی نوار بالا", desc: "موجودی بمب گلد در نوار بالا با «•••» پنهان می‌شود؛ با لمس موقتاً دیده می‌شود.", def: false, live: "نوار بالای برنامه" },
  { id: "accLockBgMin", cat: "acc", kind: "slider", label: "قفل خودکار پس‌زمینه", desc: "پس از این دقیقه بودن در پس‌زمینه، برنامه قفل می‌شود. صفر یعنی خاموش.", def: 0, min: 0, max: 30, step: 5, unit: "دقیقه", live: "visibilitychange در store" },
  { id: "accLoginAlert", cat: "acc", kind: "toggle", label: "هشدار ورود تازه", desc: "ورود از دستگاه تازه یک نوتیف امنیتی می‌دهد.", def: true, live: "ورود تلگرامی/وب" },
  { id: "accNameCooldown", cat: "acc", kind: "slider", label: "ساعت فاصلهٔ تغییر نام", desc: "بعد از تغییر نام، تا این ساعت بعدی قفل است. صفر یعنی آزاد.", def: 24, min: 0, max: 168, step: 12, unit: "ساعت", live: "کارت تغییر نام فروشگاه" },
  { id: "accAvCooldown", cat: "acc", kind: "slider", label: "ساعت فاصلهٔ تغییر آواتار", desc: "بعد از تغییر آواتار، تا این ساعت بعدی قفل است. صفر یعنی آزاد.", def: 0, min: 0, max: 168, step: 12, unit: "ساعت", live: "کارت آواتار تنظیمات" },
  { id: "accGuestCap", cat: "acc", kind: "slider", label: "سقف بمب گلد مهمان وب", desc: "حساب مهمان وب بیشتر از این مقدار بمب گلد نمی‌تواند داشته باشد.", def: 5000, min: 0, max: 20000, step: 500, unit: "بمب گلد", live: "اقتصاد حساب مهمان" },
  { id: "accSessionH", cat: "acc", kind: "slider", label: "عمر نشست سرور", desc: "نشست ورود بعد از این ساعت خودکار تازه‌سازی می‌شود (پیش‌فرض سرور ۱۲).", def: 12, min: 4, max: 48, step: 4, unit: "ساعت", live: "TOKEN_TTL سرور" },
  { id: "accPanicBtn", cat: "acc", kind: "toggle", label: "دکمهٔ قفل اضطراری", desc: "دکمهٔ قفل فوری نشست مدیریت در داشبورد پنل.", def: true, live: "داشبورد پنل مدیریت" },
  { id: "accLoginLog", cat: "acc", kind: "toggle", label: "دفتر ورودها", desc: "زمان و نوع ورود این دستگاه در لاگ امنیت ثبت می‌شود.", def: true, live: "تب امنیت پنل" },

  /* ————— ۳۹. ابزارهای مدیر ۳ — کنش‌های واقعی ————— */
  { id: "admNotifReset", cat: "adm3", kind: "action", label: "ریست اعلان‌های همهٔ بازیکنان", desc: "زنگ نوتیف همهٔ دستگاه‌ها خالی می‌شود و نشان‌های ناخوانده صفر می‌شوند — روی سرور ثبت و با هم‌گامی زنده به همه می‌رسد.", def: "", live: "notifResetAt روی سرور + پاک‌سازی زنگ همهٔ دستگاه‌ها" },
  { id: "admNotifRepush", cat: "adm3", kind: "action", label: "ارسال دوبارهٔ اعلان نسخهٔ تازه", desc: "اعلان کامل تغییرات نسخهٔ جاری دوباره برای همهٔ بازیکنان فرستاده می‌شود.", def: "", live: "welcomeNotifAt روی سرور + اعلان نسخهٔ v102" },
  { id: "admForceSync", cat: "adm3", kind: "action", label: "هم‌گامی فوری همهٔ دستگاه‌ها", desc: "شمارهٔ بازنگری سرور بالا برده می‌شود تا همهٔ دستگاه‌های متصل همان لحظه دیتای تازه بگیرند.", def: "", live: "PUT /api/admin/config + SSE push" },
  { id: "admCachePurge", cat: "adm3", kind: "action", label: "پاک‌سازی کش مرورگر", desc: "کش CacheStorage این دستگاه پاک می‌شود و برنامه نسخهٔ تازه را می‌گیرد.", def: "", live: "caches API + reload" },
  { id: "admStoragePrune", cat: "adm3", kind: "action", label: "پاک‌سازی کلیدهای کهنهٔ حافظه", desc: "کلیدهای قدیمی و بی‌مصرف نسخه‌های پیشین از حافظهٔ همین دستگاه حذف می‌شوند.", def: "", live: "localStorage — کلیدهای منقضی" },
  { id: "admCopyVersion", cat: "adm3", kind: "action", label: "کپی شناسنامهٔ نسخه", desc: "نسخه، تعداد موارد استودیو و تعداد تغییرها در کلیپ‌بورد کپی می‌شود.", def: "", live: "کلیپ‌بورد — گزارش نسخهٔ v102" },
  { id: "admSessionRefresh", cat: "adm3", kind: "action", label: "تازه‌سازی نشست این دستگاه", desc: "توکن نشست سرور این دستگاه بی‌صدا تازه می‌شود (بدون خروج).", def: "", live: "bootstrap + token" },
  { id: "admSoundTest2", cat: "adm3", kind: "action", label: "آزمایش صدای نوتیف v102", desc: "صدای تازهٔ خبرِ نسخهٔ ۱۰۲ یک‌بار پخش می‌شود.", def: "", live: "sfx — بوق نوتیف" },
  { id: "admVibrateTest", cat: "adm3", kind: "action", label: "آزمایش لرزش", desc: "الگوی لرزش نوتیف/حریف‌یابی یک‌بار اجرا می‌شود.", def: "", live: "navigator.vibrate" },
  { id: "admSoftReload", cat: "adm3", kind: "action", label: "بارگذاری نرم برنامه", desc: "برنامه از سرور دوباره بار می‌شود — برای مطمئن شدن از نسخهٔ تازه.", def: "", live: "location.reload" },

  /* ————— ۴۰. آمار و نشان‌ها ————— */
  { id: "statWinRate", cat: "stat", kind: "toggle", label: "نرخ برد در پروفایل", desc: "درصد برد شما کنار آمار مسابقه‌ها.", def: true, live: "کارت آمار پروفایل" },
  { id: "statStreakFlame", cat: "stat", kind: "toggle", label: "شعلهٔ زنجیرهٔ برد", desc: "زنجیرهٔ برد فعلی با شعلهٔ نبض‌دار کنار آمار.", def: true, live: "کارت آمار پروفایل" },
  { id: "statHeatmap", cat: "stat", kind: "toggle", label: "نقشهٔ فعالیت هفته", desc: "هفت خانهٔ هفتهٔ شما — هر خانه پرکاری‌بودن آن روز.", def: true, live: "کارت آمار پروفایل" },
  { id: "statBadgesRow", cat: "stat", kind: "toggle", label: "ردیف نشان‌ها", desc: "نشان‌های به‌دست‌آمده زیر آمار پروفایل.", def: true, live: "پروفایل من" },
  { id: "statSeasonCountdown", cat: "stat", kind: "toggle", label: "شمارش معکوس فصل", desc: "زمان باقی‌مانده تا ریست فصل رنک.", def: true, live: "شیت لیگ و رنک" },
  { id: "statMilestoneToast", cat: "stat", kind: "toggle", label: "توست سرمیله‌ها", desc: "«۱۰۰اُمین برد!» و سرمیله‌های مشابه با توست جشن.", def: true, live: "پایان مسابقه" },
  { id: "statRankDelta", cat: "stat", kind: "toggle", label: "فلش تغییر رتبهٔ هفتگی", desc: "کنار رتبهٔ کلاب، پیکان بالا/پایین نسبت به هفتهٔ قبل.", def: true, live: "کارت رتبهٔ پروفایل" },
  { id: "statGamesGrid", cat: "stat", kind: "toggle", label: "شبکهٔ آمار هر بازی", desc: "آمار برد/باخت تفکیکی هر بازی در پروفایل.", def: true, live: "کارت آمار پروفایل" },
  { id: "statShareCard", cat: "stat", kind: "toggle", label: "کارت اشتراک پروفایل", desc: "دکمهٔ اشتراک‌گذاری کارت هویت با دوستان.", def: true, live: "پروفایل من" },
  { id: "statPlayTime", cat: "stat", kind: "toggle", label: "زمان بازی کل", desc: "مجموع زمان بازی شما در آمار پروفایل.", def: false, live: "کارت آمار پروفایل" },
];
