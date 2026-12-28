/**
 * v82 — استودیو به‌روزرسانی — «۲۰۰ مورد اپشن جدید بازی و ادمین»
 * ─────────────────────────────────────────────────────────────
 * درخواست کاربر: «۲۰۰ مورد اپشن جدید به بازی و ادمین».
 * ۲۰ دستهٔ تازه × ۱۰ مورد = ۲۰۰ مورد، همهٔ واقعی: هر مورد جایی در خود برنامه
 * مصرف می‌شود (موتور بازی‌ها، لیگ، ViP، کادر تیم، خانه، صدا، کارایی، امنیت…).
 * پیش‌فرض‌ها دقیقاً رفتار فعلی‌اند — تا مدیر چیزی را عوض نکند هیچ چیز عوض نمی‌شود.
 * این فایل فقط داده است؛ مصرف‌کننده‌ها در کامپوننت‌های مربوطه و applyTuneDom.
 */
import type { TuneCat, TuneItem } from "./tune";

const SEL = (...ids: [string, string][]) => ids.map(([id, label]) => ({ id, label }));

/** دسته‌های تازهٔ v82 (بعد از ۱۰ دستهٔ v81) */
export const TUNE_CATS_V82: { id: TuneCat; label: string; hint: string }[] = [
  { id: "pb2", label: "رنگ‌جنگ حرفه‌ای — حس بازی", hint: "مینی‌مپ، فید حذف، شعارها و لرزش دوربین" },
  { id: "fb", label: "فوتبال انگشتی", hint: "دور بازی، ربات‌ها و جلوهٔ گل" },
  { id: "lg", label: "لیگ بازی‌ها", hint: "جدول رسمی رنک هر بازی — سکو، فصل و ستون‌ها" },
  { id: "vip", label: "سامانهٔ ViP", hint: "رنک ViP، آیکون‌های ویژه و فروشگاه ویژه" },
  { id: "crew", label: "کادر تیم بازی", hint: "چیپ، پنل قاب‌طلایی و گیت ViP" },
  { id: "home", label: "خانه و ویجت‌ها", hint: "کاشی‌های تازهٔ خانه و بنرها" },
  { id: "card", label: "میزهای کارتی", hint: "حکم، شلم و اسپیک — ظاهر و صدا" },
  { id: "snd", label: "صدا و لرزش", hint: "گین اصلی و کلید هر خانوادهٔ صدا" },
  { id: "perf", label: "کارایی رندر", hint: "سایه، مه، آنتی‌الیاس و بهینه‌سازی" },
  { id: "trn", label: "تورنومنت", hint: "صندوقچه، ظرفیت و جدول حذفی" },
  { id: "prof", label: "پروفایل من", hint: "کارت‌های پروفایل و جلوهٔ کارت هویت" },
  { id: "loc", label: "زمان و اعداد", hint: "ساعت، تاریخ، ارقام و درصدها" },
  { id: "sec2", label: "امنیت ۲", hint: "گیت خروج، قواعد شناسه و لاگ‌ها" },
  { id: "adm", label: "کنش‌های سریع مدیر", hint: "کنش‌ها و نمایشگرهای زندهٔ تازه" },
  { id: "eco2", label: "اقتصاد ۲", hint: "پاداش‌های حرفه‌ای: سقف رنک، زنجیره برد و پاداش ViP" },
  { id: "ui2", label: "ظاهر ۲", hint: "شیشه، سایه، فاصله‌ها و رنگ تأکیدی" },
  { id: "chat2", label: "چت ۲", hint: "حباب‌ها، زمان‌ها و جلوه‌های ریز گفت‌وگو" },
  { id: "pbv", label: "نمای رنگ‌جنگ", hint: "زمین، سنگرها، پرچم‌ها و اَترکت" },
  { id: "gates", label: "دروازه‌ها و گیت‌ها", hint: "شرط ورود به بازی‌ها، فروشگاه، لیگ و رنک‌دار" },
  { id: "misc", label: "نمایشگرها و ابزارهای نو", hint: "وضعیت زندهٔ کلاب و کنش‌های نگه‌داری" },
];

/** ————— ۲۰۰ مورد به‌روزرسانی v82 ————— */
export const TUNE_ITEMS_V82: TuneItem[] = [
  /* ————— ۲۱. رنگ‌جنگ حرفه‌ای — حس بازی ————— */
  { id: "pbMinimapZoom", cat: "pb2", kind: "slider", label: "بزرگ‌نمایی مینی‌مپ", desc: "مقیاس نقشهٔ کوچک گوشهٔ صفحه؛ ۱۰۰٪ همان پیش‌فرض.", def: 100, min: 60, max: 160, step: 10, unit: "٪", live: "MatchStage مینی‌مپ در PaintballGame" },
  { id: "pbFeedLines", cat: "pb2", kind: "slider", label: "سطرهای فید حذف", desc: "چند حذفِ آخر هم‌زمان در فید گوشهٔ صفحه دیده شود.", def: 3, min: 1, max: 5, step: 1, unit: "سطر", live: "pb3-feedbox در MatchStage" },
  { id: "pbShout", cat: "pb2", kind: "toggle", label: "شعارهای بزرگ وسط صفحه", desc: "پیام‌های «شلیک!»، «حذف شد» و… روی صحنه.", def: true, live: "shout در LocalMatch" },
  { id: "pbStreakMsg", cat: "pb2", kind: "toggle", label: "پیام زنجیرهٔ حذف", desc: "«۲ حذف پشت هم!» و تشویق‌های زنجیره‌ای.", def: true, live: "onKill در LocalMatch" },
  { id: "pbCameraShake", cat: "pb2", kind: "slider", label: "لرزش دوربین با ضربه", desc: "شدت تکان دوربین هنگام ضربه و نارنجک. صفر یعنی کاملاً ثابت.", def: 100, min: 0, max: 200, step: 10, unit: "٪", live: "view.bump در LocalMatch" },
  { id: "pbAimLine", cat: "pb2", kind: "toggle", label: "خط راهنمای نشانه", desc: "خط نازک مسیر شلیک روی زمین.", def: true, live: "fx.aim در LocalMatch" },
  { id: "pbGoggleSplash", cat: "pb2", kind: "toggle", label: "پاشش رنگ روی گاگل", desc: "لایهٔ رنگ روی صفحه وقتی ضربه می‌خورید.", def: true, live: "لایهٔ pb3-splash-layer" },
  { id: "pbBotChatter", cat: "pb2", kind: "toggle", label: "گفت‌وگوی ربات‌ها", desc: "حباب‌های صحبت ربات‌ها بالای سرشان.", def: true, live: "labels.say در LocalMatch" },
  { id: "pbReadySec", cat: "pb2", kind: "slider", label: "ثانیهٔ آماده‌باش", desc: "طول شمارش معکوس پیش از شروع مسابقه.", def: 3, min: 1, max: 5, step: 1, unit: "ثانیه", live: "READY_TICKS در LocalMatch" },
  { id: "pbHudScale", cat: "pb2", kind: "slider", label: "بزرگ‌نمایی HUD", desc: "مقیاس کل نوار بالای بازی و گاگ‌ها.", def: 100, min: 85, max: 125, step: 5, unit: "٪", live: "CSS — --pb3-hud-scale" },

  /* ————— ۲۲. فوتبال انگشتی ————— */
  { id: "fbTurnSec", cat: "fb", kind: "slider", label: "ثانیهٔ هر نوبت", desc: "زمان فکر کردن در هر نوبت فوتبال انگشتی.", def: 20, min: 5, max: 40, step: 5, unit: "ثانیه", live: "settings.turnDuration در FingerSoccerApp" },
  { id: "fbGoalsWin", cat: "fb", kind: "slider", label: "گل‌های برد", desc: "چند گل مسابقه را می‌بَرد.", def: 3, min: 1, max: 7, step: 1, unit: "گل", live: "settings.goalsToWin" },
  { id: "fbBotIQ", cat: "fb", kind: "select", label: "هوش ربات حریف", desc: "سطح سختی ربات در بازی تک‌نفره.", def: "pro", options: SEL(["easy", "آسان"], ["medium", "متوسط"], ["pro", "حرفه‌ای"]), live: "settings.difficulty" },
  { id: "fbAimGuide", cat: "fb", kind: "toggle", label: "خط راهنمای ضربه", desc: "خط پیش‌نمایش مسیر توپ پیش از شوت.", def: false, live: "settings.aimGuide" },
  { id: "fbQuickChat", cat: "fb", kind: "toggle", label: "چت سریع میز باز", desc: "دکمهٔ حباب‌های گفت‌وگوی سریع داخل میز.", def: true, live: "settings.muteChat" },
  { id: "fbSound", cat: "fb", kind: "toggle", label: "صدای فوتبال", desc: "افکت‌های صوتی داخل خود بازی.", def: true, live: "settings.soundEnabled" },
  { id: "fbSetupCount", cat: "fb", kind: "slider", label: "ثانیهٔ شمارش آماده‌سازی", desc: "مهلت انتخاب زمین/تیم پیش از مسابقه.", def: 35, min: 10, max: 60, step: 5, unit: "ثانیه", live: "setupCountdown در FingerSoccerApp" },
  { id: "fbGoalConfetti", cat: "fb", kind: "toggle", label: "کانفتی گل", desc: "جلوهٔ جشن بعد از هر گل شما.", def: true, live: "onGoalCelebration در Play" },
  { id: "fbGoalHaptics", cat: "fb", kind: "toggle", label: "لرزش گل", desc: "ویبرهٔ کوتاه بعد از هر گل.", def: true, live: "buzz در Play" },
  { id: "fbWalkoverPay", cat: "fb", kind: "toggle", label: "پاداش برد با انصراف حریف", desc: "وقتی حریف وسط مسابقه آنلاین را رها کند، بردِ شما همان پاداش کامل را دارد.", def: true, live: "FingerFootballGame.handleMatchEnd" },

  /* ————— ۲۳. لیگ بازی‌ها ————— */
  { id: "lgPodium", cat: "lg", kind: "toggle", label: "سکوی قهرمانی", desc: "سه نفر اول با مدال طلا/نقره/برنز بالای جدول.", def: true, live: "league-podium در LeagueSheet" },
  { id: "lgLeaderBar", cat: "lg", kind: "toggle", label: "نوار صدرنشین", desc: "خط «صدرنشین فعلی» با امتیاز و برد/باخت.", def: true, live: "league-leader در LeagueSheet" },
  { id: "lgRowsShown", cat: "lg", kind: "slider", label: "سطرهای ابتدایی جدول", desc: "چند بازیکن اول پیش از دکمهٔ «بیشتر» دیده شود.", def: 12, min: 6, max: 30, step: 1, unit: "سطر", live: "slice جدول لیگ" },
  { id: "lgWlCol", cat: "lg", kind: "toggle", label: "ستون برد/باخت", desc: "شمار برد و باخت هر بازیکن کنار امتیاز.", def: true, live: "ستون چهارم جدول لیگ" },
  { id: "lgMinPts", cat: "lg", kind: "slider", label: "حداقل امتیاز ورود به جدول", desc: "بازیکنانی با امتیاز کمتر از این مقدار در جدول نمی‌آیند.", def: 0, min: 0, max: 50, step: 5, unit: "رنک", live: "فیلتر gameLeagueTable در شیت" },
  { id: "lgYouHighlight", cat: "lg", kind: "toggle", label: "هایلایت ردیف شما", desc: "ردیف طلایی «شما» در جدول و جایگاه بیرون از سطرها.", def: true, live: "league-row-me" },
  { id: "lgSeasonName", cat: "lg", kind: "text", label: "نام فصل لیگ", desc: "مثلاً «فصل پاییز ۱۴۰۵» — بالای جدول می‌نشیند؛ خالی یعنی خاموش.", def: "", live: "چیپ فصل در LeagueSheet" },
  { id: "lgSeasonBanner", cat: "lg", kind: "toggle", label: "بنر طلایی فصل", desc: "نوار طلایی فصل در سرصفحهٔ لیگ.", def: false, live: "league-season-banner" },
  { id: "lgLiveTick", cat: "lg", kind: "toggle", label: "به‌روزرسانی زندهٔ جدول", desc: "جدول با هر نتیجهٔ رنک همان لحظه تازه می‌شود.", def: true, live: "useRankVersion در LeagueSheet" },
  { id: "lgEmptyHint", cat: "lg", kind: "toggle", label: "راهنمای جدول خالی", desc: "پیام «اولین مسابقه را بازی کن» وقتی جدول خالی است.", def: true, live: "خالی‌حالت LeagueSheet" },

  /* ————— ۲۴. سامانهٔ ViP ————— */
  { id: "vipRankChip", cat: "vip", kind: "toggle", label: "چیپ رنک ViP در پروفایل", desc: "قرص طلایی «رنک ViP» کنار رتبهٔ کلاب.", def: true, live: "vip-rank-chip در Profile" },
  { id: "vipIconsRow", cat: "vip", kind: "toggle", label: "ردیف آیکون‌های ویژه", desc: "پنج آیکون ویژهٔ اعضای ViP زیر نام.", def: true, live: "vip-icons در Profile" },
  { id: "vipCrownGlow", cat: "vip", kind: "select", label: "درخشش تاج ViP", desc: "شدت نور تاج طلایی کنار نام.", def: "soft", options: SEL(["off", "خاموش"], ["soft", "ملایم"], ["full", "کامل"]), live: "CSS — data-tune-vipcrown" },
  { id: "vipAuraAnim", cat: "vip", kind: "select", label: "نفس هالهٔ طلایی", desc: "سرعت تپش هالهٔ دور کارت هویت ViP.", def: "normal", options: SEL(["calm", "آرام"], ["normal", "معمولی"], ["vivid", "پرانرژی"]), live: "CSS — data-tune-vipaura" },
  { id: "vipEntryBanner", cat: "vip", kind: "toggle", label: "بنر فروشگاه ویژه در فروشگاه", desc: "کارت ورودی «فروشگاه ویژهٔ ViP» بالای فروشگاه اصلی.", def: true, live: "vip-shop-entry در StoreModal" },
  { id: "vipShopHero", cat: "vip", kind: "toggle", label: "سرصفحهٔ طلایی شیت ViP", desc: "نوار معرفی بالای فروشگاه ویژهٔ ViP.", def: true, live: "vipshop-gem در VipShopSheet" },
  { id: "vipPriceTag", cat: "vip", kind: "toggle", label: "برچسب قیمت اقلام ViP", desc: "قیمت بمب گلدی هر قلم فروشگاه ویژه.", def: true, live: "vipshop-item قیمت" },
  { id: "vipOwnersList", cat: "vip", kind: "toggle", label: "فهرست اعضای ViP در پنل", desc: "کارت‌های طلایی اعضا در پنل مدیریت.", def: true, live: "کارت ViP در AdminPanel" },
  { id: "vipAutoWelcome", cat: "vip", kind: "toggle", label: "خوش‌آمد عضویت ViP", desc: "تُست جشن بعد از اعطا یا خرید موفق اکانت.", def: true, live: "grantVip در AdminPanel/ClubOverlays" },
  { id: "vipGateNote", cat: "vip", kind: "text", label: "پیام راهنمای گیت ViP", desc: "پیام سفارشی برای غیر ViPها در دروازه‌های ویژه؛ خالی یعنی پیام پیش‌فرض.", def: "", live: "تُست دروازه‌های ViP" },

  /* ————— ۲۵. کادر تیم بازی ————— */
  { id: "crewChipShow", cat: "crew", kind: "toggle", label: "چیپ «کادر تیم بازی»", desc: "دکمهٔ طلایی باز کردن پنل کادر در سرصفحهٔ چت‌روم.", def: true, live: "team-crew-chip در Live" },
  { id: "crewOwnerRow", cat: "crew", kind: "toggle", label: "ردیف مالک کلاب", desc: "سطر مالک/ادمین دستگاه در پنل کادر.", def: true, live: "team-row اول در پنل" },
  { id: "crewAccountsRow", cat: "crew", kind: "toggle", label: "ردیف حساب‌های اعطایی", desc: "سطر GM/ناظر/صندوق‌دارهای اعطاشده.", def: true, live: "admin.accounts در پنل" },
  { id: "crewBotRow", cat: "crew", kind: "toggle", label: "ردیف بمب بات", desc: "سطر دستیار نظارتی کلاب.", def: true, live: "team-ava-bot در پنل" },
  { id: "crewLevelBadges", cat: "crew", kind: "toggle", label: "نشان لول اعضا", desc: "مدال لول کنار هر عضو کادر.", def: true, live: "LevelBadge در team-row" },
  { id: "crewLiveDot", cat: "crew", kind: "toggle", label: "نقطهٔ نبض اعضا", desc: "دایرهٔ سبز نبض‌دار کنار اعضای آنلاین.", def: true, live: "team-row pulse dot" },
  { id: "crewPanelBlur", cat: "crew", kind: "slider", label: "مات پس‌زمینهٔ پنل", desc: "میزان بلور پشت پنل قاب‌طلایی.", def: 6, min: 0, max: 16, step: 1, unit: "px", live: "CSS — --crew-blur" },
  { id: "crewChipAnim", cat: "crew", kind: "select", label: "جاروب نور چیپ کادر", desc: "انیمیشن موج نور روی چیپ طلایی.", def: "on", options: SEL(["on", "روشن"], ["off", "خاموش"]), live: "CSS — data-tune-crewchip" },
  { id: "crewGateMsg", cat: "crew", kind: "text", label: "پیام گیت کادر برای غیر ViP", desc: "جای پیام پیش‌فرض «ویژهٔ اعضای ViP» می‌نشیند؛ خالی یعنی پیش‌فرض.", def: "", live: "تُست team-crew-chip" },
  { id: "crewFootNote", cat: "crew", kind: "toggle", label: "یادداشت پایین پنل کادر", desc: "کادر توضیح تاج افسانه‌ای لول ۱۰۰.", def: true, live: "team-panel footnote" },

  /* ————— ۲۶. خانه و ویجت‌ها ————— */
  { id: "homeWidgets", cat: "home", kind: "select", label: "ردیف ویجت‌های تازهٔ خانه", desc: "کاشی‌های میان‌بر لیگ، ViP، کادر و فصل در خانه.", def: "compact", options: SEL(["hidden", "پنهان"], ["compact", "جمع‌وجور"], ["full", "کامل"]), live: "widget-row در Home" },
  { id: "homeLeagueTile", cat: "home", kind: "toggle", label: "کاشی لیگ بازی‌ها", desc: "میان‌بر جدول رنک هر بازی از خانه.", def: true, live: "home-widget-league" },
  { id: "homeVipTile", cat: "home", kind: "toggle", label: "کاشی فروشگاه ViP", desc: "میان‌بر اکانت/فروشگاه ویژه از خانه.", def: true, live: "home-widget-vip" },
  { id: "homeCrewTile", cat: "home", kind: "toggle", label: "کاشی کادر تیم", desc: "میان‌بر پنل کادر تیم بازی از خانه.", def: true, live: "home-widget-crew" },
  { id: "homeSeasonTile", cat: "home", kind: "toggle", label: "کاشی رویداد/فصل", desc: "کاشی بنر رویداد فعال با متن بنر.", def: true, live: "home-widget-season" },
  { id: "homeTileAnim", cat: "home", kind: "select", label: "انیمیشن کاشی‌ها", desc: "ورود پلکانی کاشی‌های خانه.", def: "on", options: SEL(["on", "روشن"], ["off", "خاموش"]), live: "CSS — data-tune-hometiles" },
  { id: "homeHeroDim", cat: "home", kind: "slider", label: "تاریکی روی هیرو خانه", desc: "پردهٔ تیرهٔ خوانایی روی بنر بزرگ خانه.", def: 55, min: 20, max: 90, step: 5, unit: "٪", live: "CSS — --home-hero-dim" },
  { id: "homeNewsLine", cat: "home", kind: "text", label: "خط خبری خانه", desc: "یک خط خبر زیر هیرو — مثلاً «چرخهٔ لیگ شنبه بازنشانی می‌شود». خالی یعنی خاموش.", def: "", live: "home-news-line" },
  { id: "homeOnlineChip", cat: "home", kind: "toggle", label: "تیکر قهرمانان خانه", desc: "نوار متحرک برترین‌های کلاب زیر بنر خانه.", def: true, live: "ChampionsTicker در Home" },
  { id: "homeGreetName", cat: "home", kind: "toggle", label: "نام بازیکن در سلام خانه", desc: "«سلام، {نام}» با نام واقعی شما.", def: true, live: "greeting در Home" },

  /* ————— ۲۷. میزهای کارتی ————— */
  { id: "cardTrumpFlash", cat: "card", kind: "toggle", label: "درخشش تغییر حکم", desc: "انیمیشن کوتاه چیپ حکم هنگام عوض‌شدن.", def: true, live: "CSS — data-tune-cardflash" },
  { id: "cardTableGlow", cat: "card", kind: "toggle", label: "هالهٔ میز", desc: "نور ملایم دور میز بازی کارتی.", def: true, live: "CSS — data-tune-cardglow" },
  { id: "cardFanCurve", cat: "card", kind: "slider", label: "قوس بادبزن دست", desc: "خمیدگی چیدمان کارت‌های دست شما.", def: 100, min: 80, max: 120, step: 5, unit: "٪", live: "CSS — --card-fan" },
  { id: "cardBigHand", cat: "card", kind: "slider", label: "اندازهٔ کارت‌های دست", desc: "مقیاس کارت‌های دست در میز.", def: 100, min: 90, max: 120, step: 5, unit: "٪", live: "CSS — --card-hand-scale" },
  { id: "cardDealSound", cat: "card", kind: "toggle", label: "صدای پخش کارت", desc: "صورتِ پخش‌شدن کارت‌ها.", def: true, live: "sfx.deal در game/sound" },
  { id: "cardTurnSound", cat: "card", kind: "toggle", label: "تیک نوبت", desc: "تیک کوتاه شروع نوبت شما.", def: true, live: "sfx.turn در game/sound" },
  { id: "cardCoinSound", cat: "card", kind: "toggle", label: "صدای سکه", desc: "جلوهٔ سکه در خرید و پاداش.", def: true, live: "sfx.coin در game/sound" },
  { id: "cardScorePulse", cat: "card", kind: "toggle", label: "نبض امتیاز", desc: "چیپ امتیاز با تغییر امتیاز نفس می‌کشد.", def: true, live: "CSS — data-tune-scorepulse" },
  { id: "cardHakemChip", cat: "card", kind: "toggle", label: "چیپ حکمِ نوار بالا", desc: "نشان حکم در کادر بالای میز (مدل v70).", def: true, live: "CSS — data-tune-hakemchip" },
  { id: "cardShadowDepth", cat: "card", kind: "select", label: "عمق سایهٔ کارت‌ها", desc: "سایهٔ افتادهٔ کارت‌ها روی میز.", def: "normal", options: SEL(["soft", "کم"], ["normal", "معمولی"], ["deep", "زیاد"]), live: "CSS — --card-shadow" },

  /* ————— ۲۸. صدا و لرزش ————— */
  { id: "sndMaster", cat: "snd", kind: "slider", label: "تریم گین اصلی", desc: "ضریب نهایی روی بلندی کل برنامه (روی بلندی v81 ضرب می‌شود).", def: 100, min: 20, max: 150, step: 10, unit: "٪", live: "masterVol در game/sound" },
  { id: "sndUi", cat: "snd", kind: "toggle", label: "صدای رابط (کلیک‌ها)", desc: "کلیک، هاور و تیک دکمه‌ها.", def: true, live: "sfx.click/hoverTick" },
  { id: "sndCards", cat: "snd", kind: "toggle", label: "صدای کارت و نرد", desc: "پخش، شافل، کُت و تاس.", def: true, live: "sfx.deal/shuffle/cut/dice" },
  { id: "sndCoin", cat: "snd", kind: "toggle", label: "صدای سکه و خرید", desc: "جلوهٔ سکه در همهٔ پرداخت‌ها.", def: true, live: "sfx.coin" },
  { id: "sndWin", cat: "snd", kind: "toggle", label: "صدای برد", desc: "جشن برد دست و مسابقه.", def: true, live: "sfx.handWin" },
  { id: "sndLose", cat: "snd", kind: "toggle", label: "صدای باخت", desc: "جلوهٔ باخت دست.", def: true, live: "sfx.trickLose" },
  { id: "sndAlarm", cat: "snd", kind: "toggle", label: "صدای هشدار", desc: "حرکت غیرمجاز، خطا و قفل‌ها.", def: true, live: "sfx.illegal" },
  { id: "sndStart", cat: "snd", kind: "toggle", label: "صدای شروع بازی", desc: "زنگ ورود به هر بازی.", def: true, live: "sfx.start" },
  { id: "sndHapticNight", cat: "snd", kind: "toggle", label: "لرزش شبانه", desc: "در سکوت شبانه، لرزش‌ها هم بی‌صدا شوند.", def: false, live: "buzz در pb/local" },
  { id: "sndHapticLevel", cat: "snd", kind: "select", label: "شدت لرزش", desc: "قدرت الگوهای ویبرهٔ بازی‌ها.", def: "normal", options: SEL(["off", "خاموش"], ["light", "سبک"], ["normal", "معمولی"]), live: "buzz در pb/local" },

  /* ————— ۲۹. کارایی رندر ————— */
  { id: "perfShadowQ", cat: "perf", kind: "select", label: "کیفیت سایهٔ سه‌بعدی", desc: "وضوح نقشهٔ سایهٔ خورشید در رنگ‌جنگ.", def: "high", options: SEL(["low", "کم"], ["med", "متوسط"], ["high", "زیاد"]), live: "sun.shadow.mapSize در GameView" },
  { id: "perfAntialias", cat: "perf", kind: "toggle", label: "آنتی‌الیاس سه‌بعدی", desc: "نرمی لبه‌ها؛ خاموشی یعنی رندر سبک‌تر.", def: true, live: "WebGLRenderer در GameView" },
  { id: "perfFog", cat: "perf", kind: "toggle", label: "مه دوردست", desc: "مه کم‌عمق برای عمق صحنه؛ خاموشی کمی کارایی می‌دهد.", def: true, live: "scene.fog در GameView" },
  { id: "perfBootSplash", cat: "perf", kind: "toggle", label: "لوگوموشن ورود بازی", desc: "اسپلش ۱٫۷ ثانیه‌ای هنگام باز شدن هر بازی.", def: true, live: "GameBootSplash در Play" },
  { id: "perfLowFx", cat: "perf", kind: "toggle", label: "حالت کم‌جلوه", desc: "حذف حباب‌های بلور سنگین پس‌زمینه‌ها.", def: false, live: "CSS — data-tune-lowfx" },
  { id: "perfAnimTrim", cat: "perf", kind: "select", label: "برش انیمیشن‌های تزئینی", desc: "کاهش حلقه‌های نور و شعله برای دستگاه ضعیف.", def: "full", options: SEL(["full", "کامل"], ["trim", "بریده"], ["off", "خاموش"]), live: "CSS — data-tune-perfanim" },
  { id: "perfPingHud", cat: "perf", kind: "toggle", label: "نمایشگر FPS پینت‌بال", desc: "عدد کوچک فریم‌برثانیه گوشهٔ HUD مسابقه.", def: false, live: "perf badge در pb3-hud" },
  { id: "perfImgSmooth", cat: "perf", kind: "toggle", label: "نرمی تصاویر بنر", desc: "فیلتر نرم روی بنرهای بازی‌ها.", def: true, live: "CSS — data-tune-imgsmooth" },
  { id: "perfDockShadow", cat: "perf", kind: "toggle", label: "سایهٔ نوار پایین", desc: "سایهٔ نرم زیر داک پایین برنامه.", def: true, live: "CSS — data-tune-dockshadow" },
  { id: "perfRatioInfo", cat: "perf", kind: "info", label: "تراکم پیکسل فعال", desc: "تراکم دستگاه و سقف فعلی رندرر را زنده نشان می‌دهد.", def: "", live: "خواندن زندهٔ devicePixelRatio" },

  /* ————— ۳۰. تورنومنت ————— */
  { id: "trnChestMul", cat: "trn", kind: "slider", label: "ضریب جایزهٔ صندوقچه", desc: "بمب گلد صندوقچهٔ قهرمانی با این ضریب ساخته می‌شود.", def: 100, min: 50, max: 300, step: 10, unit: "٪", live: "newTournament در game/tournament" },
  { id: "trnCapacity", cat: "trn", kind: "select", label: "ظرفیت پیش‌فرض لابی", desc: "ظرفیت تورنومنت‌های تازهٔ مدیریت.", def: "16", options: SEL(["8", "۸ نفره"], ["12", "۱۲ نفره"], ["16", "۱۶ نفره"], ["32", "۳۲ نفره"]), live: "newTournament capacity" },
  { id: "trnPrize2nd", cat: "trn", kind: "slider", label: "جایزهٔ نایب‌قهرمان", desc: "درصدی از صندوقچه به نفر دوم می‌رسد؛ صفر یعنی خاموش.", def: 0, min: 0, max: 50, step: 5, unit: "٪", live: "resolveRound در game/tournament" },
  { id: "trnEntryBadge", cat: "trn", kind: "toggle", label: "نشان ورودی در مودال", desc: "برچسب «ورودی رایگان» روی کارت تورنومنت.", def: true, live: "TournamentModal" },
  { id: "trnBracketAnim", cat: "trn", kind: "toggle", label: "انیمیشن جدول حذفی", desc: "حرکت نرم شاخه‌ها هنگام پیش‌روی دورها.", def: true, live: "CSS — data-tune-bracket" },
  { id: "trnChestItemsShow", cat: "trn", kind: "toggle", label: "فهرست اقلام صندوقچه", desc: "نام اقلام فروشگاهِ همراه جایزهٔ نقدی.", def: true, live: "chestItemNames در مودال" },
  { id: "trnJoinConfirm", cat: "trn", kind: "toggle", label: "تأیید پیش از دریافت بلیط", desc: "پرسش کوتاه قبل از نشستن در لابی.", def: false, live: "claimTourTicket در ClubOverlays" },
  { id: "trnFameRows", cat: "trn", kind: "slider", label: "سطرهای تالار قهرمانان", desc: "چند رکورد آخر در تالار قهرمانی‌ها؛ ۴ یعنی همان نمایش فعلی.", def: 4, min: 4, max: 20, step: 1, unit: "سطر", live: "فهرست fame در مودال" },
  { id: "trnRoundToast", cat: "trn", kind: "toggle", label: "تُست شروع دور", desc: "پیام کوتاه هنگام باز شدن دور تورنومنت.", def: true, live: "startTourRound در Play" },
  { id: "trnAutoStart", cat: "trn", kind: "toggle", label: "شروع خودکار دور برای شما", desc: "وقتی نوبت شماست، دور به‌صورت خودکار باز می‌شود.", def: false, live: "tourRoundIntent در Play" },

  /* ————— ۳۱. پروفایل من ————— */
  { id: "profShowLevelCard", cat: "prof", kind: "toggle", label: "ویترین لول", desc: "کارت سطح و نشان فعلی شما در پروفایل.", def: true, live: "id-showcase در Profile" },
  { id: "profShowActivity", cat: "prof", kind: "toggle", label: "نوار فعالیت ۷ روز", desc: "نمودار میله‌ای بازی‌های هفتهٔ اخیر.", def: true, live: "daily strip در Profile" },
  { id: "profShowCompleteness", cat: "prof", kind: "toggle", label: "کارت کامل بودن پروفایل", desc: "درصد تکمیل ۶ شاخص پروفایل.", def: true, live: "checks در Profile" },
  { id: "profShowFeats", cat: "prof", kind: "toggle", label: "کارت افتخارات", desc: "نشان‌های کلیدی مثل «۵ برد» و «لول ۵».", def: true, live: "feats در Profile" },
  { id: "profShowCredit", cat: "prof", kind: "toggle", label: "کارت اعتبار", desc: "کارت امتیاز اعتبار و میوت در پروفایل.", def: true, live: "credit card در Profile" },
  { id: "profIdGlow", cat: "prof", kind: "select", label: "درخشش کارت هویت", desc: "شدت نور بنفش دور کارت هویت.", def: "soft", options: SEL(["off", "خاموش"], ["soft", "ملایم"], ["full", "کامل"]), live: "CSS — data-tune-pfglow" },
  { id: "profAvatarSpin", cat: "prof", kind: "toggle", label: "چرخش هالهٔ آواتار", desc: "انیمیشن چرخان حلقهٔ دور عکس شما.", def: true, live: "CSS — .avatar-halo spin" },
  { id: "profAboutMax", cat: "prof", kind: "slider", label: "سقف متن زیر کادر هویت", desc: "حداکثر نویسه‌های متن دلخواه زیر کادر هویت پروفایل (کپشن ربات پشتیبان).", def: 30, min: 10, max: 80, step: 5, unit: "نویسه", live: "maxLength کپشن کادر هویت" },
  { id: "profNameShadow", cat: "prof", kind: "toggle", label: "سایهٔ نام", desc: "سایهٔ نرم زیر نام شما در کارت هویت.", def: true, live: "CSS — data-tune-pfnameshadow" },
  { id: "profSinceLine", cat: "prof", kind: "toggle", label: "خط «عضو از»", desc: "تاریخ عضویت زیر نشان‌ها.", def: true, live: "since در Profile" },

  /* ————— ۳۲. زمان و اعداد ————— */
  { id: "locClock24", cat: "loc", kind: "toggle", label: "ساعت ۲۴ساعته چت", desc: "ساعت پیام‌ها بدون صبح/عصر.", def: true, live: "زمان حباب چت در Live" },
  { id: "locTsSeconds", cat: "loc", kind: "toggle", label: "ثانیه در ساعت پیام", desc: "نمایش ثانیه کنار ساعت هر پیام.", def: false, live: "زمان حباب چت در Live" },
  { id: "locHoursPad", cat: "loc", kind: "toggle", label: "صفر ابتدای ساعت", desc: "۰۷:۰۵ به‌جای ۷:۰۵.", def: true, live: "زمان حباب چت در Live" },
  { id: "locDateFmt", cat: "loc", kind: "select", label: "قالب تاریخ پروفایل", desc: "کوتاه/متوسط/بلند در خط «عضو از».", def: "medium", options: SEL(["short", "کوتاه"], ["medium", "متوسط"], ["long", "بلند"]), live: "sinceLabel در Profile" },
  { id: "locJalaliMonth", cat: "loc", kind: "toggle", label: "ماه‌های شمسی", desc: "نام ماه در تاریخ پروفایل با تقویم فارسی.", def: true, live: "Intl fa-IR در sinceLabel" },
  { id: "locWeekdayFa", cat: "loc", kind: "toggle", label: "روزهای هفتهٔ فارسی", desc: "حروف روز هفته در نوار فعالیت.", def: true, live: "WD_FA در Profile" },
  { id: "locPbPercent", cat: "loc", kind: "toggle", label: "علامت درصد پینت‌بال", desc: "«٪» بعد از پوشش زمین در نتیجه.", def: true, live: "pb3-results-score" },
  { id: "locPbLatinCount", cat: "loc", kind: "toggle", label: "شمارش آماده‌باش با ارقام لاتین", desc: "اعداد شمارش معکوس رنگ‌جنگ لاتین می‌شوند.", def: false, live: "pb3-count در MatchStage" },
  { id: "locTomanShow", cat: "loc", kind: "toggle", label: "معادل تومانی قیمت‌ها", desc: "خط «≈ تومان» زیر قیمت‌های فروشگاه.", def: true, live: "tomanOf در StoreModal" },
  { id: "locCompactGold", cat: "loc", kind: "toggle", label: "بمب گلد فشرده در کیف", desc: "اعداد بزرگ با فاصلهٔ هزارگان — خاموشی یعنی نمایش ساده.", def: true, live: "fmtMG در game/format" },

  /* ————— ۳۳. امنیت ۲ ————— */
  { id: "secWarnExit", cat: "sec2", kind: "toggle", label: "تأیید خروج حتی بدون مسابقهٔ زنده", desc: "دروازهٔ خروج پل‌های اکشن همیشه می‌پرسد — نه فقط وسط مسابقه.", def: false, live: "exitBridge در Play" },
  { id: "secDoubleTapExit", cat: "sec2", kind: "toggle", label: "خروج با دو لمس", desc: "دکمهٔ «بازگشت به باشگاه» باید دو بار لمس شود تا مسابقهٔ زنده بسته شود.", def: false, live: "exitBridge در Play" },
  { id: "secMinNameLen", cat: "sec2", kind: "slider", label: "حداقل طول شناسهٔ بازی", desc: "در تغییر شناسه (Change ID) هم اعمال می‌شود.", def: 3, min: 3, max: 8, step: 1, unit: "نویسه", live: "validateGameId در identity" },
  { id: "secMaxNameLen", cat: "sec2", kind: "slider", label: "حداکثر طول شناسهٔ بازی", desc: "سقف نویسه‌های شناسهٔ تازه.", def: 14, min: 8, max: 20, step: 1, unit: "نویسه", live: "validateGameId در identity" },
  { id: "secNameNoEmoji", cat: "sec2", kind: "toggle", label: "شناسه بدون ایموجی", desc: "ایموجی و نمادهای خاص در شناسهٔ تازه بسته می‌شود.", def: false, live: "validateGameId در identity" },
  { id: "secNameNoSpace", cat: "sec2", kind: "toggle", label: "شناسه بدون فاصله", desc: "فاصله در شناسهٔ بازی پذیرفته نمی‌شود.", def: false, live: "validateGameId در identity" },
  { id: "secDmBuddyOnly", cat: "sec2", kind: "toggle", label: "چت خصوصی فقط دوستان", desc: "درخواست چت خصوصی فقط برای دوستان شما باز است.", def: false, live: "canDmWith در Live" },
  { id: "secLogKeep", cat: "sec2", kind: "slider", label: "ماندگاری لاگ مدیریت", desc: "چند رکورد آخر در لاگ پنل بماند.", def: 80, min: 20, max: 200, step: 10, unit: "رکورد", live: "adminLog در game/admin" },
  { id: "secHapticQuiet", cat: "sec2", kind: "toggle", label: "گارد لرزش شبانه", desc: "لرزش‌ها هم در بازهٔ سکوت شبانه خاموش می‌شوند.", def: false, live: "buzz در pb/local" },
  { id: "secAdminEcho", cat: "sec2", kind: "toggle", label: "بازخورد لحظهٔ ذخیرهٔ تنظیمات", desc: "تُست «ذخیره شد» بعد از هر تغییر در پنل.", def: false, live: "updateSetting در AdminPanel" },

  /* ————— ۳۴. کنش‌های سریع مدیر ————— */
  { id: "admSweepNotifs", cat: "adm", kind: "action", label: "خواندن همهٔ نوتیف‌ها", desc: "نشان ناخواندهٔ زنگ نوتیف بازیکن همین دستگاه صفر می‌شود.", def: "", live: "markAllRead واقعی" },
  { id: "admSweepBans", cat: "adm", kind: "action", label: "پاک‌سازی بن‌های منقضی", desc: "بن‌های تمام‌شده از فهرست بن فعال حذف می‌شوند.", def: "", live: "pruneBans واقعی" },
  { id: "admReleaseMutes", cat: "adm", kind: "action", label: "آزادسازی میوت‌های منقضی", desc: "میوت‌های خودکار تمام‌شده بازیکنان برداشته می‌شود.", def: "", live: "creditClearStaleMute واقعی" },
  { id: "admSyncBridges", cat: "adm", kind: "action", label: "هم‌گامی پل‌ها", desc: "تنظیم‌های موتور پینت‌بال و ظاهر یک‌جا بازاعمال می‌شود.", def: "", live: "syncPb + applyTuneDom" },
  { id: "admVipRevokeAll", cat: "adm", kind: "action", label: "سلب همهٔ اکانت‌های ViP", desc: "با تأیید دومرحله‌ای، عضویت ViP همهٔ بازیکنان گرفته می‌شود.", def: "", live: "vipResetAll واقعی" },
  { id: "admResetPrefs", cat: "adm", kind: "action", label: "بازنشانی ترجیحات نمایش", desc: "ترجیحات پروفایل/نمایش بازیکن به پیش‌فرض برمی‌گردد.", def: "", live: "resetPrefs واقعی" },
  { id: "admResetLook", cat: "adm", kind: "action", label: "بازنشانی تم میز و زمینه", desc: "زمینه، مهره، تاس و دک به پیش‌فرض برمی‌گردند (خریدها می‌مانند).", def: "", live: "saveStore واقعی" },
  { id: "admVipAudit", cat: "adm", kind: "info", label: "نمایشگر اعضای ViP", desc: "شمار و نام اعضای فعلی ViP.", def: "", live: "خواندن زندهٔ vipMembers" },
  { id: "admLeagueTop", cat: "adm", kind: "info", label: "نمایشگر صدرنشین کل", desc: "بازیکنی که جمع امتیاز رنک همهٔ بازی‌ها بالاترین است.", def: "", live: "خواندن زندهٔ gameRank" },
  { id: "miscBuildStamp", cat: "adm", kind: "info", label: "مُهر نسخهٔ ساخته", desc: "نسخهٔ فعلی بیلد برنامه.", def: "", live: "مقدار ثابت نسخهٔ v82" },

  /* ————— ۳۵. اقتصاد ۲ ————— */
  { id: "ecoRankFloor", cat: "eco2", kind: "slider", label: "کف امتیاز رنک", desc: "امتیاز رنک هیچ‌وقت از این مقدار پایین‌تر نمی‌رود.", def: 0, min: 0, max: 100, step: 5, unit: "رنک", live: "addGameResult در gameRank" },
  { id: "ecoShieldCap", cat: "eco2", kind: "slider", label: "سقف سپر رنک نشان‌ها", desc: "حداکثر تخفیف جریمهٔ باخت از نشان‌های سیستمی.", def: 9, min: 0, max: 9, step: 1, unit: "رنک", live: "perksOf rank در addGameResult" },
  { id: "ecoVipGoldMul", cat: "eco2", kind: "slider", label: "ضریب بمب گلد اعضای ViP", desc: "پاداش پایان مسابقهٔ اعضای ViP — ۱۰۰٪ یعنی مثل بقیه.", def: 100, min: 100, max: 300, step: 10, unit: "٪", live: "payOfflineReward در Play" },
  { id: "ecoVipXpBonus", cat: "eco2", kind: "slider", label: "XP اضافهٔ اعضای ViP", desc: "درصد XP بیشتر برای اعضای ViP در پایان هر مسابقه.", def: 0, min: 0, max: 100, step: 10, unit: "٪", live: "logMatchEvent در Play" },
  { id: "ecoFirstWin", cat: "eco2", kind: "slider", label: "پاداش اولین برد روز", desc: "بمب گلد اضافه برای نخستین برد هر روز؛ صفر یعنی خاموش.", def: 0, min: 0, max: 20, step: 1, unit: "بمب گلد", live: "logMatchEvent در Play" },
  { id: "ecoStreakRank", cat: "eco2", kind: "slider", label: "پاداش زنجیرهٔ برد رنک", desc: "به‌ازای هر برد پیوسته این مقدار رنک اضافه می‌شود؛ صفر خاموش.", def: 0, min: 0, max: 10, step: 1, unit: "رنک", live: "addGameResult در gameRank" },
  { id: "ecoGoldRoundUp", cat: "eco2", kind: "toggle", label: "گرد کردن پاداش بمب گلد", desc: "پاداش پایان مسابقه به عدد صحیح گرد می‌شود.", def: false, live: "payOfflineReward در Play" },
  { id: "ecoDailySeed", cat: "eco2", kind: "slider", label: "هدیهٔ روزانهٔ ورود", desc: "بمب گلد ثابت روز اول هر روز — صفر یعنی خاموش.", def: 0, min: 0, max: 50, step: 5, unit: "بمب گلد", live: "اثر روزانهٔ ورود در store" },
  { id: "ecoShopXp", cat: "eco2", kind: "slider", label: "XP هر خرید فروشگاه", desc: "تجربهٔ دریافتی بعد از هر خرید.", def: 30, min: 10, max: 60, step: 5, unit: "XP", live: "buyItem در ClubOverlays" },
  { id: "ecoHealthGift", cat: "eco2", kind: "slider", label: "هدیهٔ انرژی روزانهٔ ViP", desc: "اعضای ViP روزانه این انرژی هدیه می‌گیرند؛ صفر خاموش.", def: 0, min: 0, max: 5, step: 1, unit: "انرژی", live: "اثر روزانهٔ ورود در store" },

  /* ————— ۳۶. ظاهر ۲ ————— */
  { id: "ui2TopbarBlur", cat: "ui2", kind: "slider", label: "بلور نوار بالا", desc: "شدت مات شدن پس‌زمینهٔ نوار بالای صفحه‌ها.", def: 14, min: 0, max: 24, step: 2, unit: "px", live: "CSS — --ui2-topblur" },
  { id: "ui2GlassTint", cat: "ui2", kind: "slider", label: "رنگ شیشه‌ها", desc: "شفافی رنگ سفید روی کارت‌های شیشه‌ای.", def: 6, min: 0, max: 20, step: 1, unit: "٪", live: "CSS — --ui2-glasstint" },
  { id: "ui2CardGap", cat: "ui2", kind: "slider", label: "فاصلهٔ کارت‌های بازی", desc: "فاصلهٔ شبکهٔ کارت‌ها در بخش بازی‌ها.", def: 12, min: 8, max: 20, step: 2, unit: "px", live: "CSS — --ui2-cardgap" },
  { id: "ui2BtnSquish", cat: "ui2", kind: "slider", label: "فشرده‌شدن دکمه‌ها", desc: "مقیاس دکمه هنگام لمس — کمتر یعنی فشرده‌تر.", def: 95, min: 85, max: 100, step: 1, unit: "٪", live: "CSS — --tune-squish" },
  { id: "ui2Shadow", cat: "ui2", kind: "select", label: "پروفایل سایه", desc: "عمق سایهٔ کارت‌ها و مودال‌ها.", def: "deep", options: SEL(["none", "بدون"], ["soft", "کم"], ["deep", "زیاد"]), live: "CSS — data-tune-shadow" },
  { id: "ui2AccentHue", cat: "ui2", kind: "slider", label: "چرخش رنگ تأکیدی", desc: "چرخش رنگی دکمه‌های اصلی بنفش (۰ یعنی همین بنفش).", def: 0, min: 0, max: 300, step: 15, unit: "°", live: "CSS — --tune-hue" },
  { id: "ui2ScrollBars", cat: "ui2", kind: "toggle", label: "اسکرول‌بار سفارشی", desc: "اسکرول‌بار باریک شیشه‌ای فهرست‌ها.", def: true, live: "CSS — data-tune-scrollbar" },
  { id: "ui2FocusRing", cat: "ui2", kind: "toggle", label: "حلقهٔ فوکوس", desc: "حلقهٔ روشن روی دکمهٔ فوکوس‌شده با کیبورد.", def: true, live: "CSS — data-tune-focusring" },
  { id: "ui2ListAnim", cat: "ui2", kind: "select", label: "انیمیشن ورود فهرست‌ها", desc: "پلکانی بالا آمدن کارت‌ها.", def: "full", options: SEL(["full", "کامل"], ["quick", "سریع"], ["off", "خاموش"]), live: "CSS — data-tune-listanim" },
  { id: "ui2DockBlur", cat: "ui2", kind: "toggle", label: "شیشه‌ای نوار پایین", desc: "بلور پس‌زمینهٔ داک پایین.", def: true, live: "CSS — data-tune-dockblur" },

  /* ————— ۳۷. چت ۲ ————— */
  { id: "chat2BubbleRadius", cat: "chat2", kind: "slider", label: "گردی حباب پیام", desc: "شعاع گوشه‌های حباب‌های چت.", def: 14, min: 6, max: 24, step: 1, unit: "px", live: "CSS — --chat2-radius" },
  { id: "chat2NameBold", cat: "chat2", kind: "toggle", label: "نام پررنگ فرستنده", desc: "وزن قلم نام بالای هر پیام.", def: true, live: "CSS — data-tune-chatbold" },
  { id: "chat2StaffRing", cat: "chat2", kind: "toggle", label: "حلقهٔ طلایی پیام کادر", desc: "حاشیهٔ طلایی دور پیام‌های رسمی مدیریت.", def: true, live: "CSS — data-tune-staffring" },
  { id: "chat2WelcomeCard", cat: "chat2", kind: "toggle", label: "کارت خوش‌آمد چت", desc: "کارت متن خوش‌آمد بالای فید (متن از چت کلاب v81).", def: true, live: "chatWelcome کارت" },
  { id: "chat2UnreadPulse", cat: "chat2", kind: "toggle", label: "نبض نشان ناخوانده", desc: "انیمیشن نبض نشان پیام تازه.", def: true, live: "CSS — data-tune-unreadpulse" },
  { id: "chat2EmojiSize", cat: "chat2", kind: "slider", label: "اندازهٔ ایموجی‌ها", desc: "بزرگی ایموجی‌های داخل پیام‌ها.", def: 18, min: 14, max: 28, step: 2, unit: "px", live: "CSS — --chat2-emoji" },
  { id: "chat2MentionPing", cat: "chat2", kind: "toggle", label: "تیک منشن", desc: "صدا وقتی کسی نام شما را منشن کند.", def: false, live: "send/receive در Live" },
  { id: "chat2DoubleTapLike", cat: "chat2", kind: "toggle", label: "دولمسی = قلب", desc: "دو لمس سریع روی حباب، قلب می‌فرستد.", def: false, live: "حباب چت در Live" },
  { id: "chat2Font", cat: "chat2", kind: "select", label: "اندازهٔ متن پیام", desc: "سه پله اندازهٔ متن چت.", def: "normal", options: SEL(["normal", "معمولی"], ["medium", "متوسط"], ["big", "درشت"]), live: "CSS — data-tune-chatfont" },
  { id: "chat2SlowAuto", cat: "chat2", kind: "toggle", label: "چیپ حالت آرامش خودکار", desc: "وقتی حالت آرامش فعال است چیپ آن دیده شود.", def: true, live: "slow-chip در Live" },

  /* ————— ۳۸. نمای رنگ‌جنگ ————— */
  { id: "pbvOutsideTone", cat: "pbv", kind: "select", label: "تُن زمین بیرونی", desc: "رنگ آپرون اطراف میدان.", def: "standard", options: SEL(["standard", "استاندارد"], ["cool", "سرد"], ["warm", "گرم"], ["dark", "تیره"]), live: "outside mesh در arena" },
  { id: "pbvSkyDim", cat: "pbv", kind: "slider", label: "روشنایی پس‌زمینه", desc: "روشنایی رنگ افق پشت میدان.", def: 100, min: 70, max: 120, step: 5, unit: "٪", live: "scene.background در GameView" },
  { id: "pbvFlags", cat: "pbv", kind: "toggle", label: "پرچم‌های تیمی", desc: "چهار پرچم گوشه‌های میدان.", def: true, live: "flags در arena" },
  { id: "pbvKerb", cat: "pbv", kind: "toggle", label: "دیوارک دور میدان", desc: "لوله‌های سفید/سرمه‌ای حاشیه.", def: true, live: "kerb در arena" },
  { id: "pbvTeamNames", cat: "pbv", kind: "toggle", label: "نام تیم‌ها روی زمین", desc: "خط رنگی و اسم تیم در دو سر زمین.", def: true, live: "floorTexture در arena" },
  { id: "pbvAttractLogo", cat: "pbv", kind: "toggle", label: "لوگوی رنگ‌جنگ منو", desc: "نوشتهٔ رنگ‌جنگ روی زمین منو.", def: true, live: "pourLogo در GameView" },
  { id: "pbvAttractSpeed", cat: "pbv", kind: "slider", label: "سرعت اَترکت منو", desc: "تندی ربات‌های نمایشی پشت منو.", def: 100, min: 50, max: 150, step: 10, unit: "٪", live: "attract.frame در PaintballGame" },
  { id: "pbvIdleSway", cat: "pbv", kind: "toggle", label: "تکون‌خوردن دوربین منو", desc: "حرکت نرم دوربین در نمای خانه.", def: true, live: "home rig در GameView" },
  { id: "pbvShadows", cat: "pbv", kind: "toggle", label: "سایه‌های بازیکنان", desc: "سایهٔ افتادهٔ سنگرها و بازیکن‌ها.", def: true, live: "sun.castShadow در GameView" },
  { id: "pbvSplashBoost", cat: "pbv", kind: "slider", label: "ذرات پاشش پایان‌کُش", desc: "شمار ذرات رنگ هنگام حذف حریف.", def: 28, min: 8, max: 60, step: 2, unit: "ذره", live: "fx.spray در onKill" },

  /* ————— ۳۹. دروازه‌ها و گیت‌ها ————— */
  { id: "gateHealthPb", cat: "gates", kind: "toggle", label: "گیت سلامت پینت‌بال", desc: "ورود رنگ‌جنگ با باتری/انرژی صفر بسته است.", def: true, live: "healthGate در مسیر paintball" },
  { id: "gateHealthFs", cat: "gates", kind: "toggle", label: "گیت سلامت فوتبال", desc: "ورود فوتبال انگشتی با انرژی صفر بسته است.", def: true, live: "healthGate در مسیر football" },
  { id: "gateHealthCards", cat: "gates", kind: "toggle", label: "گیت سلامت بازی‌های میز", desc: "باز شدن میزهای کارتی/نرد با انرژی صفر.", def: true, live: "healthGate در مسیر عمومی" },
  { id: "gateCreditOpen", cat: "gates", kind: "toggle", label: "دروازهٔ اعتبار باز کردن بازی", desc: "بازیکنِ بی‌اعتبار نمی‌تواند بازی تازه باز کند (کلید AND با کلید پنل).", def: true, live: "openGame در store" },
  { id: "gateLowHealthPct", cat: "gates", kind: "slider", label: "آستانهٔ قفل بازی‌ها", desc: "زیر این انرژی، کارت‌های بازی قفل می‌شوند؛ صفر یعنی فقط صفر مطلق.", def: 0, min: 0, max: 5, step: 1, unit: "انرژی", live: "batteryEmpty در Games" },
  { id: "gateVipRanked", cat: "gates", kind: "toggle", label: "مسابقهٔ رنک‌دار پینت‌بال فقط ViP", desc: "مسابقهٔ رنک‌دار رنگ‌جنگ مخصوص اعضای ViP می‌شود.", def: false, live: "startMatch در PaintballGame" },
  { id: "gateLeagueMinLevel", cat: "gates", kind: "slider", label: "حداقل لول برای لیگ", desc: "باز کردن جدول لیگ فقط بالای این لول؛ صفر یعنی باز برای همه.", def: 0, min: 0, max: 100, step: 5, unit: "لول", live: "league-entry در Games" },
  { id: "gateStoreMinLevel", cat: "gates", kind: "slider", label: "حداقل لول برای فروشگاه", desc: "باز کردن فروشگاه فقط بالای این لول؛ صفر یعنی باز.", def: 0, min: 0, max: 50, step: 5, unit: "لول", live: "open('store') در store" },
  { id: "gateCrewMinLevel", cat: "gates", kind: "slider", label: "حداقل لول برای پنل کادر", desc: "جدا از گیت ViP، لول کمینه برای دیدن کادر.", def: 0, min: 0, max: 100, step: 5, unit: "لول", live: "team-crew-chip در Live" },
  { id: "gateMaintText", cat: "gates", kind: "text", label: "متن تعمیر سفارشی", desc: "جای «حالت تعمیر» روی کارت‌های بسته؛ خالی یعنی متن پیش‌فرض.", def: "", live: "کارت بازی در حالت تعمیر" },

  /* ————— ۴۰. نمایشگرها و ابزارهای نو ————— */
  { id: "miscVipCount", cat: "misc", kind: "info", label: "شمار اعضای ViP", desc: "تعداد عضو فعلی اکانت ویژه.", def: "", live: "خواندن زندهٔ vipMembers" },
  { id: "miscRankCount", cat: "misc", kind: "info", label: "بازیکنان امتیازدار رنک", desc: "تعداد بازیکنانی که امتیاز رنک دارند.", def: "", live: "خواندن زندهٔ gameRank" },
  { id: "miscLeagueGames", cat: "misc", kind: "info", label: "جدول‌های فعال لیگ", desc: "بازی‌هایی که جدول لیگ پرتشان است.", def: "", live: "خواندن زندهٔ gameLeagueTable" },
  { id: "miscRoomsCount", cat: "misc", kind: "info", label: "چت‌روم‌های باشگاه", desc: "تعداد چت‌روم‌های ذخیره‌شدهٔ کلاب.", def: "", live: "خواندن زندهٔ clubRooms" },
  { id: "miscFameCount", cat: "misc", kind: "info", label: "رکوردهای تالار تورنومنت", desc: "تعداد قهرمانی‌های ثبت‌شده.", def: "", live: "خواندن زندهٔ fame" },
  { id: "miscLeagueRefresh", cat: "misc", kind: "action", label: "تازه‌سازی جدول‌های لیگ", desc: "نسخهٔ دادهٔ رنک دستی بالا برده می‌شود تا همهٔ شیت‌ها بازرندر شوند.", def: "", live: "gameRankTouch واقعی" },
  { id: "miscNotifPing", cat: "misc", kind: "action", label: "تست اعلان ViP", desc: "نوتیف نمونهٔ فعال‌شدن اکانت ViP برای همین دستگاه.", def: "", live: "pushNotif واقعی" },
  { id: "miscDiagVip", cat: "misc", kind: "action", label: "کپی گزارش ViP و لیگ", desc: "خلاصهٔ اعضای ViP + صدرنشین هر بازی در کلیپ‌بورد.", def: "", live: "کلیپ‌بورد واقعی" },
  { id: "miscQuickRankedPb", cat: "misc", kind: "action", label: "اجرای سریع پینت‌بال رنک‌دار", desc: "مستقیم یک مسابقهٔ رنک‌دار رنگ‌جنگ باز می‌شود.", def: "", live: "quickIntent واقعی" },
  { id: "miscStorageMeter", cat: "misc", kind: "info", label: "متر حافظهٔ لیگ و ViP", desc: "حجم کلیدهای gamerank و vip در این دستگاه.", def: "", live: "خواندن زندهٔ localStorage" },
];
