import { AdminSettings, MapId } from './types';

export type ArenaVisualStyle =
  | 'classic_green'
  | 'snow_palace'
  | 'dragon_island'
  | 'blossom'
  | 'nowruz_fest'
  | 'summer_beach'
  | 'desert_dirt'
  | 'xmas_palace'
  | 'volcano'
  | 'neon_night';

export interface MapDefinition {
  id: MapId;
  style: ArenaVisualStyle;
  nameFa: string;
  nameEn: string;
  subtitleFa: string;
  subtitleEn: string;
  emoji: string;
  threeBridges: boolean;
  energyMultiplier: number;
  bonusCoins: number;
  badgeColor: string;
  skyHex: number;
  sunHex: number;
  rimHex: number;
  rimIntensity: number;
  groundHemisphereHex: number;
  cliffHex: number;
  lowerRockHex: number;
  wallHex: number;
  particleHex: number;
  particleDirection: 'up' | 'down'; // snow/petals drift DOWN, embers/dust drift UP!
  particleSize: number;
  radarRiverClass: string;
}

export const MAPS: Record<MapId, MapDefinition> = {
  normal: {
    id: 'normal',
    style: 'classic_green',
    nameFa: 'سرسبز کلاسیک',
    nameEn: 'Classic Valley',
    subtitleFa: 'چمن سبز • جاده خاکی • ۲ پل چوبی • درختان',
    subtitleEn: 'Green Turf • Dirt Lanes • 2 Wooden Bridges',
    emoji: '🌿',
    threeBridges: false,
    energyMultiplier: 1.0,
    bonusCoins: 0,
    badgeColor: '#22c55e',
    skyHex: 0x8fd9ff,
    sunHex: 0xfff6dd,
    rimHex: 0x38bdf8,
    rimIntensity: 0.55,
    groundHemisphereHex: 0x5b8a3c,
    cliffHex: 0x7a5c3d,
    lowerRockHex: 0x5e442d,
    wallHex: 0x8e98a6,
    particleHex: 0xe4ffb8,
    particleDirection: 'up',
    particleSize: 0.13,
    radarRiverClass: 'bg-sky-400/80',
  },
  winter: {
    id: 'winter',
    style: 'snow_palace',
    nameFa: 'کاخ برفی سلطنتی',
    nameEn: 'Royal Frost Palace',
    subtitleFa: 'کاشی سنگی • دیوارهای پوشیده از برف • ستاره طلایی • ۲ پل سنگی',
    subtitleEn: 'Stone Tiles • Snow Parapets • Gold Star • 2 Stone Bridges',
    emoji: '❄️',
    threeBridges: false,
    energyMultiplier: 1.08,
    bonusCoins: 35,
    badgeColor: '#60a5fa',
    skyHex: 0x8fa2c2,
    sunHex: 0xf2f6ff,
    rimHex: 0xc4b5fd,
    rimIntensity: 0.85,
    groundHemisphereHex: 0x94a8c4,
    cliffHex: 0x66748a,
    lowerRockHex: 0x495568,
    wallHex: 0xffffff,
    particleHex: 0xffffff,
    particleDirection: 'down',
    particleSize: 0.26,
    radarRiverClass: 'bg-cyan-200/90',
  },
  dragon: {
    id: 'dragon',
    style: 'dragon_island',
    nameFa: 'جزیره اژدهای معلق',
    nameEn: 'Dragon Sky Island',
    subtitleFa: 'جزیره آسمان • چشمه‌های آبشار • اژدهای سرخ • کاشی مرجانی',
    subtitleEn: 'Sky Island • Waterfalls • Red Dragon • Mossy Stone',
    emoji: '🐉',
    threeBridges: false,
    energyMultiplier: 1.1,
    bonusCoins: 40,
    badgeColor: '#f97316',
    skyHex: 0x5fc5ff,
    sunHex: 0xfff7e2,
    rimHex: 0x38bdf8,
    rimIntensity: 0.75,
    groundHemisphereHex: 0x8ab876,
    cliffHex: 0x7f7196,
    lowerRockHex: 0x5d5175,
    wallHex: 0xe4cfa6,
    particleHex: 0xbdf2ff,
    particleDirection: 'up',
    particleSize: 0.18,
    radarRiverClass: 'bg-sky-300/90',
  },
  christmas: {
    id: 'christmas',
    style: 'xmas_palace',
    nameFa: 'کاخ کریسمس برفی',
    nameEn: 'Christmas Palace',
    subtitleFa: 'کاخ برفی • درختان کریسمس چراغانی • کادو و آب‌نبات',
    subtitleEn: 'Snow Palace • Lit Christmas Trees • Gifts & Candy',
    emoji: '🎄',
    threeBridges: false,
    energyMultiplier: 1.2,
    bonusCoins: 55,
    badgeColor: '#ef4444',
    skyHex: 0x7c8fb5,
    sunHex: 0xfff1dc,
    rimHex: 0xef4444,
    rimIntensity: 0.95,
    groundHemisphereHex: 0x8ea3bf,
    cliffHex: 0x5e6e87,
    lowerRockHex: 0x3e4b63,
    wallHex: 0xffffff,
    particleHex: 0xffffff,
    particleDirection: 'down',
    particleSize: 0.27,
    radarRiverClass: 'bg-cyan-200/90',
  },
  spring: {
    id: 'spring',
    style: 'blossom',
    nameFa: 'بهاری شکوفه',
    nameEn: 'Spring Blossom',
    subtitleFa: 'چمن بهاری • درختان شکوفه صورتی • بارش گلبرگ',
    subtitleEn: 'Fresh Green • Pink Cherry Blossoms • Petals',
    emoji: '🌸',
    threeBridges: false,
    energyMultiplier: 1.05,
    bonusCoins: 20,
    badgeColor: '#ec4899',
    skyHex: 0xa5e3ff,
    sunHex: 0xfff7ec,
    rimHex: 0xf472b6,
    rimIntensity: 0.7,
    groundHemisphereHex: 0x5f9b40,
    cliffHex: 0x76624e,
    lowerRockHex: 0x554538,
    wallHex: 0xd9cbb4,
    particleHex: 0xf9a8d4,
    particleDirection: 'down',
    particleSize: 0.25,
    radarRiverClass: 'bg-sky-400/85',
  },
  nowruz: {
    id: 'nowruz',
    style: 'nowruz_fest',
    nameFa: 'عید نوروز',
    nameEn: 'Nowruz Garden',
    subtitleFa: 'سبزه نوروزی • فانوس‌های طلایی و فیروزه‌ای • بارش گل‌سرخی',
    subtitleEn: 'Persian Sabzeh • Golden Lanterns & Turquoise',
    emoji: '🌱',
    threeBridges: true,
    energyMultiplier: 1.15,
    bonusCoins: 45,
    badgeColor: '#f59e0b',
    skyHex: 0x7fd4f0,
    sunHex: 0xfff1c4,
    rimHex: 0xfbbf24,
    rimIntensity: 0.95,
    groundHemisphereHex: 0x459149,
    cliffHex: 0x8c6c43,
    lowerRockHex: 0x5e4a2e,
    wallHex: 0xf1dca8,
    particleHex: 0xfde047,
    particleDirection: 'down',
    particleSize: 0.25,
    radarRiverClass: 'bg-teal-400/85',
  },
  summer: {
    id: 'summer',
    style: 'summer_beach',
    nameFa: 'ساحل تابستانی',
    nameEn: 'Sunny Beach',
    subtitleFa: 'شن‌های طلایی • نخل‌های ساحلی • آب آبی روشن',
    subtitleEn: 'Golden Sand • Palm Trees • Azure Water',
    emoji: '☀️',
    threeBridges: false,
    energyMultiplier: 1.1,
    bonusCoins: 25,
    badgeColor: '#fb923c',
    skyHex: 0x54c8ff,
    sunHex: 0xffebbd,
    rimHex: 0x38bdf8,
    rimIntensity: 0.8,
    groundHemisphereHex: 0xb09156,
    cliffHex: 0xb18c56,
    lowerRockHex: 0x87653b,
    wallHex: 0xf2dfb2,
    particleHex: 0xfef08a,
    particleDirection: 'up',
    particleSize: 0.16,
    radarRiverClass: 'bg-sky-400/90',
  },
  desert: {
    id: 'desert',
    style: 'desert_dirt',
    nameFa: 'خاکی و کویری',
    nameEn: 'Dusty Canyon',
    subtitleFa: 'میدان خاکی • صخره‌های سرخ کویری • کاکتوس',
    subtitleEn: 'Dirt Ground • Canyon Rocks • Cacti',
    emoji: '🏜️',
    threeBridges: false,
    energyMultiplier: 1.05,
    bonusCoins: 20,
    badgeColor: '#d97706',
    skyHex: 0xe8b778,
    sunHex: 0xffdfb0,
    rimHex: 0xf59e0b,
    rimIntensity: 0.75,
    groundHemisphereHex: 0x8c5d36,
    cliffHex: 0x965d38,
    lowerRockHex: 0x6d3f23,
    wallHex: 0xc49a6c,
    particleHex: 0xffd5a5,
    particleDirection: 'up',
    particleSize: 0.18,
    radarRiverClass: 'bg-amber-700/80',
  },
  pro: {
    id: 'pro',
    style: 'volcano',
    nameFa: 'دژ آتشفشانی',
    nameEn: 'Volcano Fort',
    subtitleFa: 'سنگ آتشفشانی • رود گدازه • ۳ پل • +۱۵٪ انرژی',
    subtitleEn: 'Obsidian Fort • Molten Lava • 3 Bridges',
    emoji: '🌋',
    threeBridges: true,
    energyMultiplier: 1.15,
    bonusCoins: 45,
    badgeColor: '#f97316',
    skyHex: 0x301720,
    sunHex: 0xffcaa0,
    rimHex: 0xff6b2b,
    rimIntensity: 1.15,
    groundHemisphereHex: 0x3b1f18,
    cliffHex: 0x261f24,
    lowerRockHex: 0x161217,
    wallHex: 0x3f3b4a,
    particleHex: 0xff7b29,
    particleDirection: 'up',
    particleSize: 0.22,
    radarRiverClass: 'bg-orange-500/85',
  },
  cyber: {
    id: 'cyber',
    style: 'neon_night',
    nameFa: 'شبانه نئون',
    nameEn: 'Neon Night',
    subtitleFa: 'شب نئونی • کانال پلاسما • ۳ پل • +۲۰٪ انرژی',
    subtitleEn: 'Neon Night • Plasma Trench • 3 Bridges',
    emoji: '⚡',
    threeBridges: true,
    energyMultiplier: 1.2,
    bonusCoins: 55,
    badgeColor: '#22d3ee',
    skyHex: 0x0b1533,
    sunHex: 0xb8ecff,
    rimHex: 0x22d3ee,
    rimIntensity: 1.3,
    groundHemisphereHex: 0x172554,
    cliffHex: 0x101935,
    lowerRockHex: 0x090f24,
    wallHex: 0x1e2b4d,
    particleHex: 0x38f9ff,
    particleDirection: 'up',
    particleSize: 0.22,
    radarRiverClass: 'bg-gradient-to-r from-cyan-400 via-purple-500 to-cyan-400 opacity-85',
  },
};

export const ALL_MAP_IDS: MapId[] = [
  'normal',
  'winter',
  'dragon',
  'christmas',
  'spring',
  'nowruz',
  'summer',
  'desert',
  'pro',
  'cyber',
];

export function isValidMapId(value: unknown): value is MapId {
  return typeof value === 'string' && (ALL_MAP_IDS as string[]).includes(value);
}

const ADMIN_STORAGE_KEY = 'bombroyal_bombclub_admin_v4';

export const DEFAULT_ADMIN_SETTINGS: AdminSettings = {
  activeMap: 'normal',
  lockPlayerMapSelection: true, // Default: Arena map controlled by bombClub Admin!
  eventEnergyMultiplier: 1,
  announcementFa: '',
  announcementEn: '',
};

export function loadAdminSettings(): AdminSettings {
  try {
    const raw = localStorage.getItem(ADMIN_STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<AdminSettings>;
      return {
        activeMap: isValidMapId(p.activeMap) ? p.activeMap : 'normal',
        lockPlayerMapSelection:
          typeof p.lockPlayerMapSelection === 'boolean' ? p.lockPlayerMapSelection : true,
        eventEnergyMultiplier:
          p.eventEnergyMultiplier === 1.25 || p.eventEnergyMultiplier === 2
            ? p.eventEnergyMultiplier
            : 1,
        announcementFa: typeof p.announcementFa === 'string' ? p.announcementFa.slice(0, 80) : '',
        announcementEn: typeof p.announcementEn === 'string' ? p.announcementEn.slice(0, 80) : '',
      };
    }
  } catch {
    // ignore storage errors
  }
  return { ...DEFAULT_ADMIN_SETTINGS };
}

export function saveAdminSettings(settings: AdminSettings) {
  try {
    localStorage.setItem(ADMIN_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export const ADMIN_BROADCAST_CHANNEL = 'bombclub-admin-arena-sync';
