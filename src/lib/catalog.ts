import { IMG } from './assets';
import type { L } from './i18n';

/** BombClub game catalog — drives the Games screen, GameSheet and maintenance gating */
export interface CatalogGame {
  id: string;
  section: string; // admin maintenance key (SECTIONS_FA)
  name: L;
  tagline: L;
  provider: L;
  cover: { emoji: string; from: string; to: string };
  img?: string;
  pos?: string;
  badge?: 'hot' | 'new' | 'top';
  players: number;
  /** extra cards that are not playable modes */
  special?: 'tournament' | 'treasure';
  /** v99: بازی آنلاین‌محور — با کلید «خاموش کردن بازی‌های آفلاین» قفل نمی‌شود */
  onlineOnly?: boolean;
}

export const CATALOG: CatalogGame[] = [
  {
    id: 'hokm',
    section: 'hokm',
    name: { fa: 'حکم کلاسیک', en: 'Classic Hokm' },
    tagline: { fa: '۵ یا ۷ دسته · حاکم باش', en: '5 or 7 hands · be the hakem' },
    provider: { fa: 'بمب استودیو', en: 'Bomb Studio' },
    cover: { emoji: '🂡', from: '#7c3aed', to: '#1e1b4b' },
    img: IMG.gameHokm, /* v57: لوگوی رسمی حکم از بنر کلاب */
    badge: 'hot',
    players: 812,
  },
  {
    id: 'shelem',
    section: 'shelem',
    name: { fa: 'شلم حرفه‌ای', en: 'Pro Shelem' },
    tagline: { fa: 'مزایده ۳ نفره با تالاه', en: '3-player bidding with talah' },
    provider: { fa: 'بمب استودیو', en: 'Bomb Studio' },
    cover: { emoji: '🃏', from: '#4f46e5', to: '#312e81' },
    img: IMG.gameShelem, /* v57: لوگوی رسمی شلم از بنر کلاب */
    badge: 'top',
    players: 534,
  },
  {
    id: 'spades',
    section: 'spades',
    name: { fa: 'حکم اسپیک', en: 'Spades' },
    tagline: { fa: 'پیک حاکم · نیل و اسلم', en: 'spades trump · nil & slam' },
    provider: { fa: 'بمب اوریجینال', en: 'Bomb Originals' },
    cover: { emoji: '♠️', from: '#0f172a', to: '#334155' },
    players: 402,
  },
  {
    id: 'backgammon',
    section: 'backgammon',
    name: { fa: 'تخته نرد حرفه‌ای', en: 'Pro Backgammon' },
    tagline: { fa: 'تاس سه‌بعدی و حسّاسیت لرزش', en: '3D dice with shake sensing' },
    provider: { fa: 'بمب استودیو', en: 'Bomb Studio' },
    cover: { emoji: '🎲', from: '#b45309', to: '#78350f' },
    img: IMG.gameBackgammon, /* v57: لوگوی رسمی نرد از بنر کلاب */
    badge: 'hot',
    players: 688,
  },
  {
    id: 'football',
    section: 'fingersoccer',
    name: { fa: 'فوتبال انگشتی', en: 'Finger Football' },
    tagline: { fa: 'پرتاب و گل با فیزیک واقعی', en: 'flick & score with real physics' },
    provider: { fa: 'بمب اوریجینال', en: 'Bomb Originals' },
    cover: { emoji: '⚽', from: '#059669', to: '#065f46' },
    img: IMG.gameFootball, /* v57: لوگوی رسمی فوتبال انگشتی از بنر کلاب */
    badge: 'new',
    players: 911,
  },
  {
    id: 'paintball',
    section: 'paintball',
    name: { fa: 'پینت‌بال', en: 'Paintball' },
    tagline: { fa: '۴به۴ · زمین را رنگ کن یا حذف کن', en: '4v4 · paint the turf or eliminate' },
    provider: { fa: 'بمب اوریجینال', en: 'Bomb Originals' },
    cover: { emoji: '🎨', from: '#f97316', to: '#4c1d95' },
    img: IMG.gamePaintball, /* v79: لوگوی رسمی پینت‌بال */
    badge: 'new',
    players: 764,
  },
  {
    id: 'royale',
    section: 'royale',
    name: { fa: 'بمب رویال', en: 'Bomb Royale' },
    tagline: { fa: '۱ به ۱ آنلاین · نبرد برج‌ها با کارت‌های جنگی', en: '1v1 online · tower duel with battle cards' },
    provider: { fa: 'بمب اوریجینال', en: 'Bomb Originals' },
    cover: { emoji: '👑', from: '#7c3aed', to: '#312e81' },
    img: IMG.gameRoyale, /* v99: لوگوی رسمی بمب رویال */
    badge: 'new',
    players: 596,
    onlineOnly: true,
  },
  {
    id: 'tournament',
    section: 'tournament',
    special: 'tournament',
    name: { fa: 'تورنومنت باشگاه', en: 'Club Tournament' },
    tagline: { fa: 'بلیطدار · صندوقچهٔ جایزه', en: 'ticketed · prize chest' },
    provider: { fa: 'بمب کلاب', en: 'BombClub' },
    cover: { emoji: '🏆', from: '#d97706', to: '#92400e' },
    img: IMG.gameTournament, /* v57: لوگوی رسمی تورنومنت (گوریلا جام‌دار) از بنر کلاب */
    players: 0,
  },
  {
    id: 'treasure',
    section: 'treasure',
    special: 'treasure',
    name: { fa: 'مسیر گنجینهٔ روزانه', en: 'Daily Treasure Path' },
    tagline: { fa: 'با هر بازی صندوقچه باز کن', en: 'play to open chests' },
    provider: { fa: 'بمب کلاب', en: 'BombClub' },
    cover: { emoji: '🧰', from: '#a16207', to: '#451a03' },
    players: 0,
  },
];

export const PLAYABLE_IDS = ['hokm', 'shelem', 'spades', 'backgammon', 'football', 'paintball', 'royale'];
