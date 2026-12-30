/**
 * v81→v82 — استودیو به‌روزرسانی بمب کلاب — رجیستری «۳۰۰ مورد به‌روزرسانی پنل مدیریت»
 * ─────────────────────────────────────────────────────────────────────────────────
 * v81: ۱۰۰ مورد پایه (۱۰ دسته). v82: +۲۰۰ مورد تازهٔ «بازی و ادمین» (۲۰ دستهٔ تازه،
 * فهرست در tune-items-v82.ts) — همهٔ واقعی: هر مورد جایی در برنامه مصرف می‌شود.
 * ذخیره‌سازی: localStorage روی کلید «bombclub-tune-v82» با گارد نوشتن.
 * مقادیر پیش‌فرض دقیقاً همان رفتار فعلی برنامه‌اند — یعنی تا مدیر چیزی را عوض
 * نکند، هیچ چیز عوض نمی‌شود (بازی‌ها و smoke ها دست‌نخورده می‌مانند).
 */

/* ————— سیم‌کشی موتور پینت‌بال — همان آبجکت در pb/game/config ————— */
import { PB_TUNE } from "@/pb/game/config";
import { TUNE_CATS_V82, TUNE_ITEMS_V82 } from "./tune-items-v82";
import { TUNE_CATS_V103, TUNE_ITEMS_V103 } from "./tune-items-v103";

export type TuneCat =
  | "pb"
  | "eco"
  | "shop"
  | "chat"
  | "rank"
  | "look"
  | "evt"
  | "sec"
  | "tools"
  | "pro"
  /* v82: ۲۰ دستهٔ تازه */
  | "pb2"
  | "fb"
  | "lg"
  | "vip"
  | "crew"
  | "home"
  | "card"
  | "snd"
  | "perf"
  | "trn"
  | "prof"
  | "loc"
  | "sec2"
  | "adm"
  | "eco2"
  | "ui2"
  | "chat2"
  | "pbv"
  | "gates"
  | "misc"
  /* v102: ۱۰ دستهٔ تازهٔ موج سوم */
  | "mm"
  | "ntf"
  | "shop3"
  | "ui3"
  | "eco3"
  | "lb"
  | "chat3"
  | "acc"
  | "adm3"
  | "stat";

export type TuneKind = "slider" | "toggle" | "select" | "text" | "action" | "info";

export interface TuneItem {
  id: string;
  cat: TuneCat;
  kind: TuneKind;
  label: string;
  desc: string;
  def: number | boolean | string;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  options?: { id: string; label: string }[];
  /** این مورد کجا و چطور مصرف می‌شود — در رابط مدیریت نمایش داده می‌شود */
  live: string;
}

export const TUNE_CATS: { id: TuneCat; label: string; hint: string }[] = [
  { id: "pb", label: "رنگ‌جنگ (پینت‌بال)", hint: "موتور مسابقهٔ سه‌بعدی — سرعت، جان، ربات‌ها" },
  { id: "eco", label: "اقتصاد و پاداش", hint: "XP، رنک، بمب گلد و گنجینه" },
  { id: "shop", label: "فروشگاه", hint: "قیمت‌ها، سقف خرید و جلوه‌ها" },
  { id: "chat", label: "چت کلاب", hint: "پیام‌ها، ایموجی و رفتار ارسال" },
  { id: "rank", label: "رنک و پروفایل", hint: "چیپ‌ها، مدال‌ها و نمایش رتبه" },
  { id: "look", label: "ظاهر و حس برنامه", hint: "تم زنده، تراکم و جلوه‌ها" },
  { id: "evt", label: "رویداد و اطلاع‌رسانی", hint: "بنر رویداد و نوتیف‌های خودکار" },
  { id: "sec", label: "امنیت و دسترسی", hint: "ورود، فیلترها و حالت اضطراری" },
  { id: "tools", label: "ابزارهای مدیر", hint: "کنش‌های واقعی و نمایشگرهای زنده" },
  { id: "pro", label: "حرفه‌ای‌سازی برنامه", hint: "کارایی، لرزش‌ها و بهبودهای نسخهٔ ۸۱" },
  ...TUNE_CATS_V82,
  ...TUNE_CATS_V103,
];

const SEL = (...ids: [string, string][]) => ids.map(([id, label]) => ({ id, label }));

/** ————— ۱۰۰ مورد به‌روزرسانی v81 + ۲۰۰ مورد تازهٔ v82 = ۳۰۰ مورد ————— */
export const TUNE_ITEMS: TuneItem[] = [
  /* ————— ۱. رنگ‌جنگ (پینت‌بال) — موتور مسابقه ————— */
  { id: "pbSpeed", cat: "pb", kind: "slider", label: "سرعت دویدن بازیکن", desc: "ضریب سرعت حرکت همهٔ بازیکن‌ها روی زمین رنگ‌جنگ. ۱۰۰٪ یعنی سرعت استاندارد فعلی.", def: 100, min: 60, max: 160, step: 5, unit: "٪", live: "موتور شبیه‌سازی pb/game — همان مسیر سرور اصلی" },
  { id: "pbHp", cat: "pb", kind: "slider", label: "جان هر بازیکن", desc: "تعداد ضربه‌هایی که هر بازیکن پیش از حذف تاب می‌آورد.", def: 5, min: 3, max: 8, step: 1, unit: "جان", live: "World.hurt / بازتولید جان" },
  { id: "pbTurfSec", cat: "pb", kind: "slider", label: "ثانیهٔ مسابقهٔ تصرف زمین", desc: "مدت مسابقه در حالت «تصرف زمین».", def: 150, min: 60, max: 300, step: 10, unit: "ثانیه", live: "MODES.turf در شروع مسابقه" },
  { id: "pbHuntSec", cat: "pb", kind: "slider", label: "ثانیهٔ مسابقهٔ حذفی", desc: "مدت مسابقه در حالت «حذفی».", def: 180, min: 60, max: 300, step: 10, unit: "ثانیه", live: "MODES.hunt در شروع مسابقه" },
  { id: "pbHuntTarget", cat: "pb", kind: "slider", label: "هدف حذف در حالت حذفی", desc: "تعداد حذف تیمی که پایان مسابقه را رقم می‌زند.", def: 40, min: 20, max: 60, step: 5, unit: "حذف", live: "MODES.hunt.target" },
  { id: "pbRespawn", cat: "pb", kind: "slider", label: "ثانیهٔ تولد دوباره", desc: "انتظار تا بازگشت به میدان بعد از حذف.", def: 3, min: 1, max: 8, step: 1, unit: "ثانیه", live: "RESPAWN_TICKS در World" },
  { id: "pbBotSkill", cat: "pb", kind: "slider", label: "پایهٔ مهارت ربات‌ها", desc: "مهارت میانگین ربات‌ها در مسابقهٔ رنک‌دار؛ تمرین کمی نرم‌تر است.", def: 52, min: 25, max: 95, step: 3, unit: "٪", live: "شروع مسابقه در PaintballGame" },
  { id: "pbSplat", cat: "pb", kind: "slider", label: "پهنای رنگ‌پاش", desc: "اندازهٔ لکه‌های رنگ روی زمین و سنگرها.", def: 100, min: 70, max: 150, step: 5, unit: "٪", live: "World.paint / خمیر گلوله‌ها" },
  { id: "pbNadeCd", cat: "pb", kind: "slider", label: "کول‌داون نارنجک", desc: "فاصلهٔ لازم بین دو پرتاب نارنجک.", def: 10, min: 5, max: 20, step: 1, unit: "ثانیه", live: "NADE_COOLDOWN در stepSim" },
  { id: "pbAssist", cat: "pb", kind: "slider", label: "کمک نشانه‌گیری لمسی", desc: "چسبیدن نشانهٔ لمسی به نزدیک‌ترین حریف؛ صفر یعنی خاموش.", def: 40, min: 0, max: 80, step: 5, unit: "٪", live: "ASSIST در LocalMatch.sample" },

  /* ————— ۲. اقتصاد و پاداش ————— */
  { id: "ecoRpOnline", cat: "eco", kind: "slider", label: "رنک برد آنلاین", desc: "امتیاز رنک بازی برای هر برد آنلاین.", def: 40, min: 20, max: 80, step: 5, unit: "رنک", live: "addGameResult در gameRank" },
  { id: "ecoRpOffline", cat: "eco", kind: "slider", label: "رنک برد آفلاین", desc: "امتیاز رنک بازی برای هر برد تمرینی.", def: 24, min: 10, max: 60, step: 2, unit: "رنک", live: "addGameResult در gameRank" },
  { id: "ecoRpDraw", cat: "eco", kind: "slider", label: "رنک مساوی", desc: "امتیاز رنک بازی برای مساوی.", def: 10, min: 0, max: 30, step: 1, unit: "رنک", live: "addGameResult در gameRank" },
  { id: "ecoRpLoss", cat: "eco", kind: "slider", label: "رنک باخت", desc: "امتیاز رنک بازی برای باخت — معمولاً منفی.", def: -10, min: -30, max: 0, step: 1, unit: "رنک", live: "addGameResult در gameRank" },
  { id: "ecoXpWin", cat: "eco", kind: "slider", label: "XP برد", desc: "تجربهٔ پایهٔ هر مسابقهٔ برنده.", def: 35, min: 10, max: 80, step: 5, unit: "XP", live: "logMatchEvent در Play" },
  { id: "ecoXpDraw", cat: "eco", kind: "slider", label: "XP مساوی", desc: "تجربهٔ پایهٔ هر مسابقهٔ مساوی.", def: 20, min: 5, max: 50, step: 5, unit: "XP", live: "logMatchEvent در Play" },
  { id: "ecoXpLoss", cat: "eco", kind: "slider", label: "XP باخت", desc: "تجربهٔ پایهٔ هر مسابقهٔ بازنده.", def: 12, min: 0, max: 40, step: 1, unit: "XP", live: "logMatchEvent در Play" },
  { id: "ecoGoldMul", cat: "eco", kind: "slider", label: "ضریب بمب گلد برد", desc: "ضریب پاداش بمب گلد پایان مسابقهٔ برنده. ۱۰۰٪ یعنی همان پاداش فعلی.", def: 100, min: 100, max: 400, step: 25, unit: "٪", live: "payOfflineReward در Play" },
  { id: "ecoLevelGift", cat: "eco", kind: "slider", label: "هدیهٔ ارتقای سطح کلاب", desc: "به‌ازای هر ارتقای سطح، این مقدار بمب گلد هدیه می‌گیرید. صفر یعنی خاموش.", def: 25, min: 0, max: 100, step: 5, unit: "بمب گلد", live: "اثر ارتقای سطح در store" },
  { id: "ecoTreasureLuck", cat: "eco", kind: "slider", label: "شانس صندوقچهٔ گنجینه", desc: "ضریب شانس محتوای صندوقچه‌های مسیر گنجینه — بالاتر یعنی صندوقچهٔ پوچ کمتر.", def: 100, min: 50, max: 200, step: 10, unit: "٪", live: "شانس پوچ در game/club" },

  /* ————— ۳. فروشگاه ————— */
  { id: "shopPriceMul", cat: "shop", kind: "slider", label: "ضریب قیمت فروشگاه", desc: "همهٔ قیمت‌های فروشگاه در لحظهٔ خرید با این ضریب حساب می‌شوند (تخفیف پنل جداگانه روی پایه اعمال می‌شود).", def: 100, min: 70, max: 150, step: 5, unit: "٪", live: "buyItem در ClubOverlays" },
  { id: "shopDailyCap", cat: "shop", kind: "slider", label: "سقف خرید روزانهٔ هر بازیکن", desc: "حداکثر تعداد خرید در روز؛ صفر یعنی بی‌سقف.", def: 0, min: 0, max: 20, step: 1, unit: "قلم", live: "شمارندهٔ خرید روز در buyItem" },
  { id: "shopConfirm", cat: "shop", kind: "toggle", label: "تأیید دومرحله‌ای خرید", desc: "پیش از کسر بمب گلد، یک کارت تأیید با قیمت نهایی نشان داده می‌شود.", def: false, live: "جریان خرید در buyItem" },
  { id: "shopFx", cat: "shop", kind: "select", label: "جلوهٔ جشن خرید", desc: "شدت انفجار جشن بعد از خرید موفق.", def: "full", options: SEL(["off", "خاموش"], ["simple", "ساده"], ["full", "کامل"]), live: "fireBurst در StoreModal" },
  { id: "shopFriday", cat: "shop", kind: "toggle", label: "جمعه‌ها انرژی هدیه", desc: "هر خرید در روز جمعه، یک واحد انرژی سلامت هم هدیه می‌گیرد.", def: false, live: "buyItem — روز هفته چک می‌شود" },
  { id: "shopNewBadge", cat: "shop", kind: "toggle", label: "نشان «جدید» روی اقلام تازه", desc: "قلم‌هایی که تازه به فروشگاه آمده‌اند نشان «جدید» می‌گیرند.", def: true, live: "کارت اقلام در StoreModal" },
  { id: "shopPricesShow", cat: "shop", kind: "toggle", label: "نمایش قیمت روی کارت‌ها", desc: "قیمت بمب گلدی هر قلم روی کارت ویترین دیده می‌شود.", def: true, live: "کارت اقلام در StoreModal" },
  { id: "shopQuickEnergy", cat: "shop", kind: "toggle", label: "بنر قهرمان ویترین", desc: "کارت ویژهٔ بالای ویترین فروشگاه (قلم ViP یا افسانه‌ای برجسته).", def: true, live: "بنر hero در StoreModal" },
  { id: "shopSafeLimit", cat: "shop", kind: "toggle", label: "لیمیتر خرید امن", desc: "هشدار و قفل نرم وقتی خریدهای پیاپی سریع پشت هم زده شود.", def: true, live: "limiter موجود در StoreModal" },
  { id: "shopBill", cat: "shop", kind: "toggle", label: "رسید خرید در نوتیف", desc: "بعد از هر خرید یک رسید کوچک (قلم + قیمت + موجودی) به زنگ نوتیف می‌رود.", def: true, live: "buyItem → pushNotif" },

  /* ————— ۴. چت کلاب ————— */
  { id: "chatMaxLen", cat: "chat", kind: "slider", label: "حداکثر طول پیام", desc: "سقف نویسه‌های هر پیام در چت کلاب. ۲۸۰ یعنی تقریباً بی‌سقف مثل نسخه‌های قبل.", def: 280, min: 60, max: 300, step: 10, unit: "نویسه", live: "composer چت در Live" },
  { id: "chatTimestamps", cat: "chat", kind: "toggle", label: "ساعت پیام‌ها", desc: "ساعت ارسال هر پیام کنار حباب دیده می‌شود.", def: true, live: "حباب‌های چت" },
  { id: "chatEnterSend", cat: "chat", kind: "toggle", label: "Enter بفرستد", desc: "در صفحه‌کلید، Enter پیام را می‌فرستد (Shift+Enter خط جدید).", def: true, live: "keydown composer" },
  { id: "chatSendSound", cat: "chat", kind: "toggle", label: "صدای ارسال پیام", desc: "یک تیک کوتاه بعد از ارسال هر پیام.", def: true, live: "send handler" },
  { id: "chatLinkMask", cat: "chat", kind: "toggle", label: "پوشاندن لینک‌های بیرونی", desc: "آدرس‌های بیرونی در پیام‌ها پوشیده و غیرقابل‌کلیک می‌شوند.", def: false, live: "پاک‌ساز پیام در ارسال" },
  { id: "chatFontBig", cat: "chat", kind: "toggle", label: "قلم درشت چت", desc: "متن پیام‌ها یک پله درشت‌تر می‌شود.", def: false, live: "کلاس ظاهری فید چت" },
  { id: "chatEmojiBar", cat: "chat", kind: "toggle", label: "نوار ایموجی سریع", desc: "ردیف ایموجی‌های پرکاربرد بالای دکمهٔ ارسال.", def: true, live: "composer" },
  { id: "chatWelcome", cat: "chat", kind: "text", label: "پیام خوش‌آمد کادر", desc: "کارت خوش‌آمد ثابت بالای فید چت برای همه — خالی یعنی خاموش.", def: "", live: "بالای فید چت" },
  { id: "chatMyBubble", cat: "chat", kind: "select", label: "رنگ حباب پیام‌های من", desc: "تُن رنگی حباب پیام‌های خودتان.", def: "default", options: SEL(["default", "پیش‌فرض"], ["violet", "بنفش"], ["teal", "فیروزه‌ای"], ["gold", "طلایی"]), live: "کلاس حباب پیام خودم" },
  { id: "chatStaffExempt", cat: "chat", kind: "toggle", label: "معافیت کادر از حالت آرامش", desc: "مدیریت و ناظران زیر حالت آرامش چت نمی‌روند.", def: true, live: "چک slow-mode" },

  /* ————— ۵. رنک و پروفایل ————— */
  { id: "rankChipShow", cat: "rank", kind: "toggle", label: "چیپ رنک روی کارت بازی‌ها", desc: "مدال رنک هر بازی روی کارت آن در بخش بازی‌ها.", def: true, live: "کارت بازی در Games" },
  { id: "rankMedalSpin", cat: "rank", kind: "toggle", label: "چرخش مدال‌های رنک", desc: "انیمیشن چرخان حلقهٔ مدال رنک و هالهٔ آواتار.", def: true, live: "CSS — .lvl-medal-spin / .halo-spin" },
  { id: "rankShowPos", cat: "rank", kind: "toggle", label: "نمایش رتبهٔ کلابی", desc: "شمارهٔ جایگاه شما بین همهٔ بازیکنان همان بازی.", def: true, live: "ردیف رنک پروفایل" },
  { id: "rankShowPct", cat: "rank", kind: "toggle", label: "درصد پیشرفت تیر", desc: "درصد رسیدن به تیر بعدی کنار نوار پیشرفت رنک.", def: true, live: "ردیف رنک پروفایل" },
  { id: "rankPbShow", cat: "rank", kind: "toggle", label: "ویترین رنک پینت‌بال", desc: "ردیف رنک رنگ‌جنگ در پروفایل بازیکن.", def: true, live: "ردیف‌های رنک پروفایل" },
  { id: "rankTierToast", cat: "rank", kind: "toggle", label: "جشن ارتقای تیر رنک", desc: "نوتیف و تُست وقتی به تیر رنک تازه‌ای می‌رسید.", def: true, live: "tierUp در logMatchEvent" },
  { id: "rankHistoryMax", cat: "rank", kind: "slider", label: "سابقهٔ نگه‌داشته‌شدهٔ رنک", desc: "تعداد آخرین نتیجه‌هایی که در تاریخچهٔ هر بازی می‌ماند. ۱۲ یعنی همان رفتار نسخه‌های قبل.", def: 12, min: 5, max: 50, step: 1, unit: "سطر", live: "histMax در gameRank" },
  { id: "rankConfirm", cat: "rank", kind: "toggle", label: "تأیید پیش از بازنشانی‌ها", desc: "هر کنش بازنشانی در استودیو و رنک، پیش از اجرا پرسش تأیید می‌گیرد.", def: true, live: "کنش‌های استودیو" },
  { id: "rankLeaderboard", cat: "rank", kind: "toggle", label: "سکوی برترین‌ها", desc: "سکوی طلایی/نقره‌ای/برنزی برترین‌ها در باشگاه آنلاین.", def: true, live: "هیرو Live" },
  { id: "rankTierGlow", cat: "rank", kind: "toggle", label: "هالهٔ رنگ تیر روی چیپ‌ها", desc: "چیپ رنک با رنگ تیر خودش می‌درخشد.", def: true, live: "CSS چیپ رنک" },

  /* ————— ۶. ظاهر و حس برنامه ————— */
  { id: "uiSoundVol", cat: "look", kind: "slider", label: "بلندی صدای برنامه", desc: "گین اصلی همهٔ افکت‌های صوتی باشگاه.", def: 50, min: 10, max: 100, step: 5, unit: "٪", live: "master gain در game/sound" },
  { id: "uiRadius", cat: "look", kind: "slider", label: "گردی کارت‌های شیشه‌ای", desc: "شعاع گوشه‌های کارت‌های شیشه‌ای (glass). ۲۴ یعنی پیش‌فرض فعلی.", def: 24, min: 12, max: 34, step: 2, unit: "px", live: "CSS — --tune-radius" },
  { id: "uiFontScale", cat: "look", kind: "slider", label: "بزرگ‌نمایی متن", desc: "مقیاس قلم متن‌های rem-محور برنامه.", def: 100, min: 90, max: 120, step: 5, unit: "٪", live: "CSS — font-size ریشه" },
  { id: "uiAnimSpeed", cat: "look", kind: "select", label: "سرعت انیمیشن‌های تزئینی", desc: "تندی حلقه‌ها، شعله‌ها و جاروب‌های نور.", def: "normal", options: SEL(["slow", "آرام"], ["normal", "معمولی"], ["fast", "تند"]), live: "CSS — data-tune-anim" },
  { id: "uiReduceFx", cat: "look", kind: "toggle", label: "کاهش جلوه‌های سنگین", desc: "لایه‌های تزئینی سنگین (پاشش گاگل، جرقه‌ها) ساده می‌شوند.", def: false, live: "CSS — data-tune-fx" },
  { id: "uiCompact", cat: "look", kind: "toggle", label: "تراکم جمع‌وجور", desc: "کارت‌های شیشه‌ای کم‌ارتفاع‌تر می‌شوند تا در یک صفحه جا شود.", def: false, live: "CSS — data-tune-compact" },
  { id: "uiStreakFlame", cat: "look", kind: "toggle", label: "شعلهٔ روزهای پیوسته", desc: "چیپ 🔥 روزهای پیوستهٔ بازدید در خانه.", def: true, live: "کارت سلام خانه" },
  { id: "uiConfetti", cat: "look", kind: "toggle", label: "موشک‌های جشن", desc: "کانفتی پایان مسابقهٔ برنده.", def: true, live: "ParticleLayer در Play" },
  { id: "uiNightDim", cat: "look", kind: "toggle", label: "نور شبانه", desc: "پردهٔ ملایم تیره روی کل برنامه برای چشم در تاریکی.", def: false, live: "CSS — data-tune-night" },
  { id: "uiTabDot", cat: "look", kind: "toggle", label: "نقطهٔ نئون نوار پایین", desc: "نقطهٔ نبض‌دار قرص فعال در نوار پایین.", def: true, live: "CSS dock" },

  /* ————— ۷. رویداد و اطلاع‌رسانی ————— */
  { id: "evtBannerOn", cat: "evt", kind: "toggle", label: "بنر رویداد در بخش بازی‌ها", desc: "بنر طلایی رویداد بالای فهرست بازی‌ها.", def: false, live: "هدر Games" },
  { id: "evtBannerText", cat: "evt", kind: "text", label: "متن بنر رویداد", desc: "مثلاً «پایان هفتهٔ دوبرابرها — امشب ساعت ۲۱».", def: "", live: "بنر رویداد" },
  { id: "evtBannerTone", cat: "evt", kind: "select", label: "لحن بنر رویداد", desc: "رنگ و حس بنر.", def: "event", options: SEL(["info", "اطلاعیه"], ["event", "رویداد"], ["warn", "هشدار"]), live: "بنر رویداد" },
  { id: "evtNotifLevel", cat: "evt", kind: "toggle", label: "نوتیف ارتقای سطح", desc: "زنگ نوتیف هنگام ارتقای سطح کلاب.", def: true, live: "اثر ارتقای سطح در store" },
  { id: "evtNotifStore", cat: "evt", kind: "toggle", label: "نوتیف خرید فروشگاه", desc: "رسید خرید به زنگ نوتیف می‌رود.", def: true, live: "buyItem" },
  { id: "evtNotifRank", cat: "evt", kind: "toggle", label: "نوتیف ارتقای رنک", desc: "زنگ نوتیف هنگام ارتقای تیر رنک هر بازی.", def: true, live: "logMatchEvent" },
  { id: "evtNotifTreasure", cat: "evt", kind: "toggle", label: "نوتیف گنجینه", desc: "خلاصهٔ جایزهٔ صندوقچه‌ها به زنگ نوتیف می‌رود.", def: true, live: "مسیر گنجینه" },
  { id: "evtDigest", cat: "evt", kind: "toggle", label: "گزارش هفته در دفتر", desc: "هر هفته یک سطر خلاصهٔ برد/باخت/خرید در دفتر رویدادها ثبت می‌شود.", def: true, live: "اثر راه‌اندازی در store" },
  { id: "evtStreakBonus", cat: "evt", kind: "slider", label: "پاداش زنجیرهٔ بازدید", desc: "از سومین روز پیوسته، این مقدار بمب گلد روزانه هدیه می‌گیرید. صفر یعنی خاموش.", def: 0, min: 0, max: 15, step: 1, unit: "بمب گلد", live: "اثر راه‌اندازی روزانه در store" },
  { id: "evtAnnouncePin", cat: "evt", kind: "toggle", label: "سنجاق اطلاعیهٔ کادر در خانه", desc: "اطلاعیهٔ فعال مدیریت بالای خانه سنجاق می‌شود.", def: true, live: "کارت اطلاعیهٔ Home" },

  /* ————— ۸. امنیت و دسترسی ————— */
  { id: "secNameMin", cat: "sec", kind: "slider", label: "حداقل طول نام کاربری", desc: "نام کاربری کوتاه‌تر از این ثبت نمی‌شود.", def: 3, min: 3, max: 12, step: 1, unit: "نویسه", live: "فرم ورود در Auth" },
  { id: "secNameFilter", cat: "sec", kind: "toggle", label: "فیلتر نام نامناسب", desc: "نام کاربری با الفاظ رکیک پذیرفته نمی‌شود.", def: true, live: "فرم ورود در Auth" },
  { id: "secLoginLog", cat: "sec", kind: "toggle", label: "ثبت ورود کادر", desc: "هر ورود مدیریتی در لاگ سامانه ثبت می‌شود.", def: true, live: "مسیر ورود مدیر در Auth" },
  { id: "secAdminAlert", cat: "sec", kind: "toggle", label: "هشدار ورود مدیریتی", desc: "نوتیف «ورود مدیر» هنگام ورود به پنل.", def: true, live: "مسیر ورود مدیر در Auth" },
  { id: "secWordFilter", cat: "sec", kind: "toggle", label: "فیلتر الفاظ رکیک چت", desc: "کلید اصلی پاک‌سازی/حذف الفاظ رکیک در چت کلاب.", def: true, live: "send handler چت" },
  { id: "secMsgRate", cat: "sec", kind: "slider", label: "سقف پیام در ۱۰ ثانیه", desc: "سقف نرم ارسال پیام از این دستگاه؛ ضد اسپم محلی.", def: 6, min: 3, max: 15, step: 1, unit: "پیام", live: "composer چت" },
  { id: "secNightQuiet", cat: "sec", kind: "toggle", label: "سکوت شبانه", desc: "بین ۲۳ تا ۷ صبح، افکت‌های صوتی بی‌صدا می‌شوند.", def: false, live: "game/sound" },
  { id: "secDataGuard", cat: "sec", kind: "toggle", label: "گارد داده و یکپارچگی", desc: "نوشتن تنظیمات با گارد + خودآزمایی ذخیره‌سازی در راه‌اندازی.", def: true, live: "tune store + خودآزمایی" },
  { id: "secPanicLock", cat: "sec", kind: "action", label: "قفل فوری نشست مدیریت", desc: "نشست مدیریت این دستگاه همان لحظه بیرون می‌شود و صفحهٔ ورود باز می‌گردد.", def: "", live: "کنش واقعی — پاک‌سازی نقش + بارگذاری دوباره" },
  { id: "secWipe", cat: "sec", kind: "action", label: "امن‌سازی کامل دادهٔ دستگاه", desc: "همهٔ دادهٔ محلی باشگاه این دستگاه با تأیید دومرحله‌ای پاک می‌شود.", def: "", live: "کنش واقعی — پاک‌سازی کلیدها + بارگذاری دوباره" },

  /* ————— ۹. ابزارهای مدیر ————— */
  { id: "tlExport", cat: "tools", kind: "action", label: "خروجی JSON تنظیمات", desc: "کل تنظیمات v81 + ترجیحات نمایش به‌صورت فایل JSON دانلود می‌شود.", def: "", live: "دانلود واقعی فایل" },
  { id: "tlImport", cat: "tools", kind: "action", label: "بازگردانی از JSON", desc: "فایل خروجی را برگردانید؛ فقط کلیدهای شناخته‌شده اعمال می‌شوند.", def: "", live: "ورودی فایل واقعی" },
  { id: "tlResetTune", cat: "tools", kind: "action", label: "بازنشانی ۱۰۰ مورد", desc: "همهٔ موارد به پیش‌فرض کارخانه برمی‌گردند (با تأیید).", def: "", live: "کنش واقعی" },
  { id: "tlTestNotif", cat: "tools", kind: "action", label: "آزمایش زنگ نوتیف", desc: "یک نوتیف واقعی برای بازیکن همین دستگاه می‌فرستد.", def: "", live: "pushNotif واقعی" },
  { id: "tlTestSound", cat: "tools", kind: "action", label: "آزمایش صدا", desc: "زنگ کوتاه باشگاه پخش می‌شود تا بلندی صدا را بشنوید.", def: "", live: "sfx واقعی" },
  { id: "tlCopyDiag", cat: "tools", kind: "action", label: "کپی گزارش تشخیص", desc: "گزارش کامل تشخیصی دستگاه در کلیپ‌بورد کپی می‌شود.", def: "", live: "کلیپ‌بورد واقعی" },
  { id: "tlClearLogs", cat: "tools", kind: "action", label: "پاک‌سازی لاگ قدیمی", desc: "لاگ‌های سامانه به ۲۰ مورد آخر کوتاه می‌شوند.", def: "", live: "onChange واقعی پنل" },
  { id: "tlStorageReport", cat: "tools", kind: "info", label: "گزارش حافظهٔ محلی", desc: "حجم کلیدهای باشگاه در این دستگاه و تعداد آن‌ها.", def: "", live: "خواندن زندهٔ localStorage" },
  { id: "tlWebglCheck", cat: "tools", kind: "info", label: "آزمایشگر WebGL", desc: "پشتیبانی سه‌بعدی مرورگر این دستگاه — برای پینت‌بال حیاتی است.", def: "", live: "getContext زنده" },
  { id: "tlPbQuick", cat: "tools", kind: "action", label: "اجرای سریع پینت‌بال تمرینی", desc: "مستقیم یک مسابقهٔ تمرینی رنگ‌جنگ باز می‌شود تا تغییرها را زنده ببینید.", def: "", live: "quickIntent واقعی" },

  /* ————— ۱۰. حرفه‌ای‌سازی برنامه ————— */
  { id: "proFpsCap", cat: "pro", kind: "select", label: "سقف نرخ رندر پینت‌بال", desc: "تعداد قاب در ثانیه برای موتور سه‌بعدی؛ ۳۰ برای دستگاه‌های ضعیف.", def: "60", options: SEL(["30", "۳۰"], ["60", "۶۰"], ["120", "۱۲۰"]), live: "حلقهٔ رندر PaintballGame" },
  { id: "proPixelRatio", cat: "pro", kind: "slider", label: "تراکم پیکسل سه‌بعدی", desc: "setPixelRatio رندرر — پایین‌تر یعنی سریع‌تر و کمی نرم‌تر.", def: 1.5, min: 0.75, max: 2, step: 0.25, unit: "x", live: "GameView.setPixelRatio" },
  { id: "proBatterySaver", cat: "pro", kind: "toggle", label: "ذخیرهٔ باتری", desc: "رندر ۳۰fps + تراکم ۱x در پینت‌بال، مصرف دستگاه پایین می‌آید.", def: false, live: "حلقهٔ رندر + GameView" },
  { id: "proAutoPause", cat: "pro", kind: "toggle", label: "مکث خودکار مخفی‌شدن", desc: "با رفتن به اپ دیگر، مسابقهٔ پینت‌بال خودش مکث می‌شود.", def: true, live: "visibilitychange در PaintballGame" },
  { id: "proFastMatch", cat: "pro", kind: "toggle", label: "مسابقهٔ دیباگ سریع", desc: "اجازهٔ پارامتر ?pbfast=1 برای تست خودکار ۴۵ ثانیه‌ای.", def: false, live: "PB_FAST در PaintballGame" },
  { id: "proTouchTutorial", cat: "pro", kind: "toggle", label: "راهنمای کلیدها در آماده‌باش", desc: "کارت W A S D و موس هنگام شمارش معکوس.", def: true, live: "کارت آماده‌باش pb3-keys" },
  { id: "proShortcuts", cat: "pro", kind: "toggle", label: "میان‌برهای صفحه‌کلید بازی", desc: "کلیدهای حرکت/شلیک/نارنجک/پرکردن در رنگ‌جنگ.", def: true, live: "Input.attach در pb/client" },
  { id: "proMotionSafe", cat: "pro", kind: "toggle", label: "انیمیشن‌های ورود سبک", desc: "پلکانی بالا آمدن بخش‌ها و لوگوموشن لودینگ.", def: true, live: "CSS — data-tune-motion" },
  { id: "proVersionChip", cat: "pro", kind: "toggle", label: "چیپ نسخه در پروفایل", desc: "قرص بنفش «نسخهٔ ۸۱» در بخش دربارهٔ بمب کلاب.", def: true, live: "Profile — درباره" },
  { id: "proMoveFix", cat: "pro", kind: "info", label: "وضعیت فیکس حرکت کاراکتر", desc: "گزارش زندهٔ وصلهٔ v81: فرمان‌های بازیکن از گارد pushCmds می‌گذرند.", def: "", live: "بررسی زندهٔ قالب فرمان" },

  ...TUNE_ITEMS_V82,
  ...TUNE_ITEMS_V103,
];

/* ————— store ————— */

import { useSyncExternalStore } from "react";

const KEY = "bombclub-tune-v82";
type Val = number | boolean | string;

let cache: Record<string, Val> | null = null;
let lastWrite = 0;
let version = 0;
const subs = new Set<() => void>();

function load(): Record<string, Val> {
  if (cache) return cache;
  cache = {};
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, Val>;
      if (parsed && typeof parsed === "object") {
        for (const it of TUNE_ITEMS) {
          if (it.id in parsed && typeof parsed[it.id] === typeof it.def) cache[it.id] = parsed[it.id];
        }
      }
    }
  } catch {
    /* دادهٔ خراب = پیش‌فرض‌ها */
  }
  return cache;
}

function persist(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(cache ?? {}));
    lastWrite = Date.now();
  } catch {
    /* حالت ناشناس — فقط در حافظهٔ نشست می‌ماند */
  }
}

const byId = new Map(TUNE_ITEMS.map((i) => [i.id, i]));

/** مقدار زندهٔ یک مورد — با گارد نوع */
export function tuneGet<T extends number | boolean | string>(id: string, fb: T): T {
  const v = load()[id];
  return (typeof v === typeof fb && v !== undefined ? v : fb) as T;
}
export const tuneNum = (id: string, fb: number): number => tuneGet<number>(id, fb);
export const tuneBool = (id: string, fb = false): boolean => tuneGet<boolean>(id, fb);
export const tuneStr = (id: string, fb = ""): string => tuneGet<string>(id, fb);
export const tuneItem = (id: string): TuneItem | undefined => byId.get(id);
export const tuneLastWrite = (): number => lastWrite;

/** تغییر یک مورد + اطلاع به مشترک‌ها */
export function tuneSet(id: string, v: Val): void {
  const it = byId.get(id);
  if (!it) return;
  if (typeof v !== typeof it.def) return;
  if (it.kind === "slider" && typeof v === "number") {
    v = Math.round(Math.min(it.max ?? v, Math.max(it.min ?? v, v)) * 1000) / 1000;
  }
  const s = load();
  if (s[id] === v) return;
  s[id] = v;
  persist();
  version++;
  if (id === "secDataGuard" || tuneBool("secDataGuard", true)) {
    /* گارد داده: یک بازخوانی فوری تا مطمئن شویم روی دیسک نشسته */
    try {
      const back = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, Val>;
      if (back[id] !== v) s[id] = back[id] ?? it.def;
    } catch {
      /* بی‌اهمیت */
    }
  }
  syncPb();
  applyTuneDom();
  subs.forEach((fn) => fn());
}

export const onTune = (fn: () => void): (() => void) => {
  subs.add(fn);
  return () => subs.delete(fn);
};

/** شناسهٔ مورد‌هایی که از پیش‌فرض فاصله گرفته‌اند */
export function tuneChangedIds(): string[] {
  const s = load();
  return TUNE_ITEMS.filter((i) => i.id in s && s[i.id] !== i.def).map((i) => i.id);
}

export function tuneResetAll(): void {
  cache = {};
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* بی‌اهمیت */
  }
  lastWrite = Date.now();
  version++;
  syncPb();
  applyTuneDom();
  subs.forEach((fn) => fn());
}

export function tuneExportJson(): string {
  return JSON.stringify({ v: 82, at: Date.now(), tune: { ...load() } }, null, 2);
}

/** فقط کلیدهای شناخته‌شده و هم‌نوع اعمال می‌شوند — خروجی خراب کل رجیستری را نمی‌شکند */
export function tuneImportJson(text: string): number {
  let n = 0;
  try {
    const parsed = JSON.parse(text) as { tune?: Record<string, Val> };
    const inc = parsed?.tune;
    if (!inc || typeof inc !== "object") return 0;
    const s = load();
    for (const it of TUNE_ITEMS) {
      if (it.id in inc && typeof inc[it.id] === typeof it.def) {
        s[it.id] = inc[it.id];
        n++;
      }
    }
    persist();
    version++;
    syncPb();
    applyTuneDom();
    subs.forEach((fn) => fn());
  } catch {
    return 0;
  }
  return n;
}

/** هوک واکنش‌گرا — هر تغییر تنظیمات، کامپوننت را دوباره می‌سازد */
export function useTuneVersion(): number {
  return useSyncExternalStore(
    (cb) => onTune(cb),
    () => version,
    () => 0,
  );
}

/* ————— اعمال تنظیمات ظاهری روی ریشهٔ سند ————— */

/** تنظیم‌های ظاهری را روی <html> می‌ریزد — یک‌بار در راه‌اندازی + بعد از هر تغییر */
export function applyTuneDom(): void {
  try {
    const root = document.documentElement;
    const radius = Math.round(tuneNum("uiRadius", 24));
    const font = Math.round(tuneNum("uiFontScale", 100)) / 100;
    root.style.setProperty("--tune-radius", `${radius}px`);
    root.style.setProperty("--tune-font", String(font));
    root.dataset.tuneAnim = tuneStr("uiAnimSpeed", "normal") === "normal" ? "" : tuneStr("uiAnimSpeed", "normal");
    root.dataset.tuneFx = tuneBool("uiReduceFx", false) ? "off" : "";
    root.dataset.tuneCompact = tuneBool("uiCompact", false) ? "1" : "";
    root.dataset.tuneNight = tuneBool("uiNightDim", false) ? "1" : "";
    root.dataset.tuneMedal = tuneBool("rankMedalSpin", true) ? "" : "off";
    root.dataset.tuneGlow = tuneBool("uiGlow", true) ? "" : "off";
    root.dataset.tuneDot = tuneBool("uiTabDot", true) ? "" : "off";
    root.dataset.tuneMotion = tuneBool("proMotionSafe", true) ? "" : "off";
    /* ————— v82: تنظیم‌های ظاهری تازه — همه با مقدار پیش‌فرضِ رفتار فعلی ————— */
    const num = (id: string, fb: number) => Math.round(tuneNum(id, fb) * 100) / 100;
    root.style.setProperty("--pb3-hud-scale", String(num("pbHudScale", 100) / 100));
    root.style.setProperty("--crew-blur", `${Math.round(tuneNum("crewPanelBlur", 6))}px`);
    root.style.setProperty("--home-hero-dim", `${Math.round(tuneNum("homeHeroDim", 55))}%`);
    root.style.setProperty("--card-fan", String(num("cardFanCurve", 100) / 100));
    root.style.setProperty("--card-hand-scale", String(num("cardBigHand", 100) / 100));
    root.style.setProperty("--chat2-radius", `${Math.round(tuneNum("chat2BubbleRadius", 14))}px`);
    root.style.setProperty("--chat2-emoji", `${Math.round(tuneNum("chat2EmojiSize", 18))}px`);
    root.style.setProperty("--ui2-topblur", `${Math.round(tuneNum("ui2TopbarBlur", 14))}px`);
    root.style.setProperty("--ui2-glasstint", `${Math.round(tuneNum("ui2GlassTint", 6))}%`);
    root.style.setProperty("--ui2-cardgap", `${Math.round(tuneNum("ui2CardGap", 12))}px`);
    root.style.setProperty("--tune-squish", String(num("ui2BtnSquish", 95) / 100));
    root.style.setProperty("--tune-hue", `${Math.round(tuneNum("ui2AccentHue", 0))}deg`);
    root.style.setProperty("--card-shadow", tuneStr("cardShadowDepth", "normal") === "soft" ? "0 6px 16px -10px rgba(0,0,0,.5)" : tuneStr("cardShadowDepth", "normal") === "none" ? "none" : "0 14px 30px -14px rgba(0,0,0,.65)");
    root.dataset.tuneCardflash = tuneBool("cardTrumpFlash", true) ? "" : "off";
    root.dataset.tuneCardglow = tuneBool("cardTableGlow", true) ? "" : "off";
    root.dataset.tuneScorepulse = tuneBool("cardScorePulse", true) ? "" : "off";
    root.dataset.tuneHakemchip = tuneBool("cardHakemChip", true) ? "" : "off";
    root.dataset.tuneVipcrown = tuneStr("vipCrownGlow", "soft");
    root.dataset.tuneVipaura = tuneStr("vipAuraAnim", "normal");
    root.dataset.tuneCrewchip = tuneStr("crewChipAnim", "on") === "on" ? "" : "off";
    root.dataset.tuneHometiles = tuneStr("homeTileAnim", "on") === "on" ? "" : "off";
    root.dataset.tuneLowfx = tuneBool("perfLowFx", false) ? "1" : "";
    root.dataset.tunePerfanim = tuneStr("perfAnimTrim", "full");
    root.dataset.tuneImgsmooth = tuneBool("perfImgSmooth", true) ? "" : "off";
    root.dataset.tuneDockshadow = tuneBool("perfDockShadow", true) ? "" : "off";
    root.dataset.tuneShadow = tuneStr("ui2Shadow", "deep");
    root.dataset.tuneScrollbar = tuneBool("ui2ScrollBars", true) ? "" : "off";
    root.dataset.tuneFocusring = tuneBool("ui2FocusRing", true) ? "" : "off";
    root.dataset.tuneListanim = tuneStr("ui2ListAnim", "full");
    root.dataset.tuneDockblur = tuneBool("ui2DockBlur", true) ? "" : "off";
    root.dataset.tuneChatbold = tuneBool("chat2NameBold", true) ? "" : "off";
    root.dataset.tuneStaffring = tuneBool("chat2StaffRing", true) ? "" : "off";
    root.dataset.tuneUnreadpulse = tuneBool("chat2UnreadPulse", true) ? "" : "off";
    root.dataset.tuneChatfont = tuneStr("chat2Font", "normal");
    root.dataset.tunePfglow = tuneStr("profIdGlow", "soft");
    root.dataset.tunePfnameshadow = tuneBool("profNameShadow", true) ? "" : "off";
    root.dataset.tuneAvatarspin = tuneBool("profAvatarSpin", true) ? "" : "off";
    root.dataset.tuneBracket = tuneBool("trnBracketAnim", true) ? "" : "off";
    /* ————— v102: تم آینده‌نگر — شفق، هالهٔ برند، موج لمس و میرایی انیمیشن ————— */
    root.dataset.tuneAurora = tuneBool("uiAurora", true) ? "" : "off";
    root.dataset.tuneTopglow = tuneBool("uiTopGlow", true) ? "" : "off";
    root.dataset.tuneDocklift = tuneBool("uiDockLift", true) ? "" : "off";
    root.dataset.tuneCardring = tuneBool("uiCardRing", true) ? "" : "off";
    root.dataset.tuneRipple = tuneBool("uiPressRipple", true) ? "" : "off";
    root.dataset.tuneGradtext = tuneBool("uiGradientText", true) ? "" : "off";
    root.style.setProperty("--v2-aurora-speed", String(num("uiAuroraSpeed", 100) / 100));
    root.style.setProperty("--v2-aurora-boost", String(num("uiAuroraIntensity", 100) / 100));
    root.style.setProperty("--v2-motion-damp", String(num("uiMotionDamp", 100) / 100));
    root.style.setProperty("--v2-game-dim", String(num("uiVidBgDim", 60)));
    root.style.setProperty("--chat3-radius", `${Math.round(tuneNum("chatMsgRadius", 16))}px`);
    root.dataset.tuneChatWall = tuneStr("chatWallpaper", "dots");
    root.dataset.tuneChatSys = tuneStr("chatSysColor", "violet");
  } catch {
    /* هرگز راه‌اندازی را نمی‌شکند */
  }
}

/* ————— پل به موتور پینت‌بال ————— */

/** مقادیر pb* را در آبجکت تیون موتور می‌ریزد (سرور همان پیش‌فرض را می‌ماند) */
export function syncPb(): void {
  PB_TUNE.speed = tuneNum("pbSpeed", 100) / 100;
  PB_TUNE.hp = Math.round(tuneNum("pbHp", 5));
  PB_TUNE.respawnTicks = Math.round(tuneNum("pbRespawn", 3) * 30);
  PB_TUNE.nadeTicks = Math.round(tuneNum("pbNadeCd", 10) * 30);
  PB_TUNE.splat = tuneNum("pbSplat", 100) / 100;
  PB_TUNE.assist = tuneNum("pbAssist", 40) / 100;
  PB_TUNE.skill = tuneNum("pbBotSkill", 52) / 100;
}
syncPb();

/** گزارش تشخیصی کامل برای tlCopyDiag */
export function buildDiagnostics(): string {
  const keys = (() => {
    try {
      return Object.keys(localStorage);
    } catch {
      return [];
    }
  })();
  let bytes = 0;
  for (const k of keys) {
    try {
      bytes += (localStorage.getItem(k) ?? "").length + k.length;
    } catch {
      /* بی‌اهمیت */
    }
  }
  const webgl = (() => {
    try {
      const c = document.createElement("canvas");
      return !!(c.getContext("webgl2") || c.getContext("webgl"));
    } catch {
      return false;
    }
  })();
  return [
    `BombClub v82 — گزارش تشخیصی دستگاه`,
    `زمان: ${new Date().toLocaleString("fa-IR")}`,
    `کلیدهای localStorage: ${keys.length} (${(bytes / 1024).toFixed(1)} KB)`,
    `WebGL: ${webgl ? "موجود ✓" : "غایب ✗"}`,
    `Vibration: ${typeof navigator !== "undefined" && "vibrate" in navigator ? "موجود ✓" : "غایب"}`,
    `reduced-motion: ${typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches ? "فعال" : "غیرفعال"}`,
    `موارد تغییر‌یافته از ${TUNE_ITEMS.length} مورد: ${tuneChangedIds().length}`,
    `فیکس حرکت کاراکتر v81: فعال — pushCmds قالب آبجکت+آرایه`,
  ].join("\n");
}
