import hero from '@/assets/img/hero.jpg';
import live from '@/assets/img/live.jpg';
import deposit from '@/assets/img/deposit.jpg';
import verify from '@/assets/img/verify.jpg';
import signup from '@/assets/img/signup.jpg';
import avatar1 from '@/assets/img/avatar-1.jpg';
import avatar2 from '@/assets/img/avatar-2.jpg';
import slots from '@/assets/img/game-slots.jpg';
import crash from '@/assets/img/game-crash.jpg';
import tournament from '@/assets/img/tournament.jpg';
/* بنرهای رسمی بازی‌ها (بازی سریع) — official game banners for the Quick Play screen */
import bannerHokm from '@/assets/banners/hokm.jpg';
import bannerShelem from '@/assets/banners/shelem.jpg';
import bannerSpades from '@/assets/banners/spades.jpg';
import bannerFootball from '@/assets/banners/football.jpg';
import bannerBackgammon from '@/assets/banners/backgammon.jpg';
import bannerPaintball from '@/assets/banners/paintball.jpg'; /* v79: بنر رسمی پینت‌بال */
import bannerRoyale from '@/assets/banners/royale.jpg'; /* v99: بنر رسمی بمب رویال */
import ghostAdmin from '@/assets/img/admin-ghost.png';
/* v57: لوگوهای رسمی بازی‌ها از بنر اختصاصی کلاب — WebP شفاف‌گوشه، برش‌خورده از بنر «لوگوی بازی‌ها» */
import gameHokm from '@/assets/games/hokm.webp';
import gameShelem from '@/assets/games/shelem.webp';
import gameBackgammon from '@/assets/games/backgammon.webp';
import gameFootball from '@/assets/games/football.webp';
import gameTournament from '@/assets/games/tournament.webp';
import gamePaintball from '@/assets/games/paintball.webp'; /* v79: لوگوی رسمی پینت‌بال */
import gameRoyale from '@/assets/games/royale.webp'; /* v99: لوگوی رسمی بمب رویال */
/* v63: هنر «دنیای بازی» بمب کلاب برای لودینگ تازهٔ صفحهٔ اول — از طراحی اختصاصی کاربر */
import worldLoading from '@/assets/login/bombclub-world.webp';
/* v59: قاب‌های اسم (۲۵) و نشان‌های سیستمی (۳۱) — برش‌خورده از دو بنر اختصاصی کلاب
   v78 فیکس حیاتی: قاب‌های اسم به پوشهٔ اختصاصی «nameframes» منتقل شدند — قبلاً
   شش فایل قاب آواتار (f1-superadmin…) در همان پوشه با الگوی f*.webp گلوب می‌شدند
   و چیدمان عددی را قاطی می‌کردند؛ یعنی هنر قاب‌های اسم از v74 جابه‌جا نمایش داده می‌شد! */
const frameMods = import.meta.glob('../assets/nameframes/f*.webp', { eager: true, import: 'default' }) as Record<string, string>;
const badgeMods = import.meta.glob('../assets/badges/b*.webp', { eager: true, import: 'default' }) as Record<string, string>;
const numSort = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true });
export const FRAME_IMGS: string[] = Object.keys(frameMods).sort(numSort).map((k) => frameMods[k]);
export const BADGE_IMGS: string[] = Object.keys(badgeMods).sort(numSort).map((k) => badgeMods[k]);
import type { L } from './i18n';

export const IMG = { hero, live, deposit, verify, signup, avatar1, avatar2, slots, crash, tournament, bannerHokm, bannerShelem, bannerSpades, bannerFootball, bannerBackgammon, bannerPaintball, bannerRoyale, ghostAdmin, gameHokm, gameShelem, gameBackgammon, gameFootball, gameTournament, gamePaintball, gameRoyale, worldLoading };

/** Change your brand name here */
export const BRAND: L = { fa: 'بمب کلاب', en: 'BombClub' };
