export interface UpdateCategory {
  id: string;
  titleFa: string;
  titleEn: string;
  accent: string;
  itemsFa: string[];
  itemsEn: string[];
}

export const UPDATE_CATEGORIES: UpdateCategory[] = [
  {
    id: 'telegram',
    titleFa: 'اتصال کامل به مینی‌اپ تلگرام',
    titleEn: 'Telegram Mini App Integration',
    accent: '#38bdf8',
    itemsFa: [
      'اتصال رسمی بازی به Telegram WebApp با شناخت خودکار نام کاربری تلگرام',
      'باز شدن تمام‌صفحه بدون تداخل با کشیدن صفحه به پایین روی موبایل',
      'پشتیبانی از لرزش لمسی تلگرام (Haptic) هنگام شلیک، انفجار و پیروزی',
      'دکمه ارسال مستقیم دعوت‌نامه اتاق ۱ به ۱ داخل چت‌های تلگرام',
      'پیوستن خودکار به اتاق دوست شما با لمس لینک دعوت تلگرام',
      'هماهنگی دکمه بازگشت بالای تلگرام (BackButton) برای بستن پنجره‌ها',
    ],
    itemsEn: [
      'Connected directly to Telegram WebApp with automatic Telegram profile name',
      'Full-screen mobile framing with vertical-swipe protection while dragging cards',
      'Native Telegram Haptic feedback on card drops, explosions, and victory',
      'One-tap Share Room Invite button directly inside Telegram chats',
      'Automatic deep-link room join when opening an invite link',
      'Native Telegram BackButton support for closing overlays smoothly',
    ],
  },
  {
    id: 'heroes_dragons',
    titleFa: 'اژدهاها و قهرمانان کلاسیک',
    titleEn: 'Dragons & Classic Heroes',
    accent: '#f59e0b',
    itemsFa: [
      'اژدهای آتشین با بال‌زدن زنده در آسمان و گلوله آتشین انفجاری',
      'اژدهای صاعقه با شلیک رعدوبرق زنجیره‌ای روی ۴ هدف هم‌زمان',
      'شوالیه سلطنتی با کلاه‌خود پردار، شنل قهرمانی و شمشیر سنگین',
      'کمانداران سلطنتی با کمان انرژی درخشان برای شکار اژدها و پهپادها',
      'جادوگر آتش با عصای کریستالی و گوی آتشین منطقه‌ای علیه زمین و هوا',
      'گولم الماسی با زره بلورین و انفجار موج شوک هنگام سقوط',
      'تانک سنگین زنجیردار، نینجای سایبری، مهندس سپر و موشک سنگین',
    ],
    itemsEn: [
      'Fire Dragon with animated flapping wings and splash molten fireballs',
      'Storm Dragon striking up to 4 targets with crackling chain lightning',
      'Royal Knight featuring plumed steel helm, cape & radiant greatsword',
      'Royal Archers firing glowing arrows against both ground and air units',
      'Fire Wizard wielding a crystal staff hurling splash fireballs',
      'Diamond Golem marching at bunkers with a crystal shatter blast on defeat',
      'Battle Tank, Shadow Ninja, Shield Ops & Mega Missile airstrike',
    ],
  },
  {
    id: 'seasonal_maps',
    titleFa: 'زمین‌های فصلی و مناسبتی',
    titleEn: 'Seasonal & Event Arenas',
    accent: '#34d399',
    itemsFa: [
      'مپ سرسبز کلاسیک با چمنزار تازه، درختان کاج و رودخانه فیروزه‌ای',
      'مپ بهاری شکوفه با درختان صورتی و بارش زنده گلبرگ‌ها',
      'مپ عید نوروز با سبزه هفت‌سین، فانوس‌های طلایی و ۳ پل جشن',
      'مپ تابستانی ساحلی با شن طلایی، درختان نخل و چتر ساحلی',
      'مپ خاکی و کویری با صخره‌های سرخ و پل‌های نظامی',
      'مپ زمستانی برفی با رودخانه یخ‌زده و بارش زنده برف',
      'مپ کریسمس با درختان چراغانی، جعبه‌های کادو و پل آب‌نباتی ۳مسیره',
      'مپ حرفه‌ای آتشفشانی با رود گدازه و مپ شبانه نئون با کانال پلاسما',
      'برجک‌های چهارگوشه استادیوم با پرچم‌های متحرک، مشعل‌های زنده، آبشارهای کناره جزیره و افق کوهستانی و ابرهای متحرک',
      'آتش‌بازی سه‌بعدی در آسمان هنگام پیروزی در نبرد',
    ],
    itemsEn: [
      'Lush Green Valley with emerald grass, pines & turquoise stream',
      'Spring Blossom with pink cherry trees & falling petals',
      'Nowruz Festival with golden lanterns, Sabzeh planters & 3 bridges',
      'Summer Beach Oasis with golden sands, palms & umbrellas',
      'Dusty Dirt Outpost with red mesas, cacti & armored bridges',
      'Frozen Winter Peak with glacier river & live falling snow',
      'Christmas Wonderland with lit trees, gifts & 3 candy-cane bridges',
      'Pro Volcano Fort with molten lava & Neon Night plasma arena',
      'Corner stadium towers with waving flags, flickering torches, cascading side waterfalls, distant peaks & drifting clouds',
      'Celebratory 3D sky fireworks bursting across the battlefield on Victory',
    ],
  },
  {
    id: 'combat_fixes',
    titleFa: 'بهبودهای نبرد و رفع اشکال‌ها',
    titleEn: 'Combat Polish & Bug Fixes',
    accent: '#f43f5e',
    itemsFa: [
      'تفکیک دقیق هدف‌گیری زمینی و هوایی (شمشیرزن‌ها دیگر اژدها را در آسمان نمی‌زنند)',
      'اصلاح جهت پرواز تیر کمانداران تا نوک تیر دقیقاً به سمت هدف باشد',
      'رفع کامل نشت حافظه گرافیکی هنگام تعویض زمین‌ها و نبردهای طولانی',
      'ارتقای کارت‌ها تا سطح ۱۰ با سکه طلا و مأموریت‌های روزانه',
      'نبرد آنلاین رنکد جهانی، اتاق دوستانه ۱ به ۱ و جدول برترین‌های bombClub',
      'خلوت‌سازی صفحه اصلی با نوار ۵ دسته‌بندی منظم و روان',
      'تنظیم کاملاً جدید سرعت حرکت نیروها به ریتم استاندارد نبردهای کلش (سنگین‌تر و خواناتر از قبل)',
      'انیمیشن راه رفتن طبیعی هماهنگ با سرعت زمین، نوبت گرفتن نرم و آرام‌تر و پرتاب قوسی قابل‌مشاهده',
      'فرود چتربازان با چتر به‌صورت آرام و نرم‌تر و همراهی توپ قلعه با پرتاب قوسی دیدنی'
    ],
    itemsEn: [
      'Accurate ground vs air targeting so melee fighters no longer slash flying dragons',
      'Fixed archer arrow alignment so arrows always fly tip-first toward targets',
      'Full GPU memory cleanup across arena switches and extended matches',
      'Card upgrades up to Level 10 with Gold Coins and Daily Missions',
      'Global Ranked ladder, live 1v1 Friend Rooms & bombClub Leaderboard',
      'Clean 5-category main hub with smooth mobile viewport support',
      'Re-calibrated troop movement speeds to authentic Clash Royale pacing (steady & readable)',
      'Ground-synced walking stride, gentle body sway, smooth turning & graceful parachute descent',
      'Slower arcing cannonballs, arrows & bombs you can clearly watch fly across the river'
    ],
  },
];

export const TOTAL_UPDATES_COUNT = UPDATE_CATEGORIES.reduce(
  (sum, c) => sum + c.itemsFa.length,
  0
);
