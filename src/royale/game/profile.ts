import { ALL_CARDS, DEFAULT_DECK } from './cards';
import { isValidMapId } from './maps';
import { CardId, DailyMission, MapId, MatchStats, OnlineOpponentInfo, PlayerProfile } from './types';

const STORAGE_KEY = 'bombroyal_bombclub_profile_v3';

export interface LeagueInfo {
  id: string;
  nameFa: string;
  nameEn: string;
  minTrophies: number;
  color: string;
  badgeBg: string;
}

export const LEAGUES: LeagueInfo[] = [
  {
    id: 'bronze',
    nameFa: 'لیگ برنزی',
    nameEn: 'Bronze Arena',
    minTrophies: 0,
    color: '#fb923c',
    badgeBg: 'from-amber-700 to-orange-900',
  },
  {
    id: 'silver',
    nameFa: 'لیگ نقره‌ای',
    nameEn: 'Silver Division',
    minTrophies: 1100,
    color: '#e2e8f0',
    badgeBg: 'from-slate-400 to-slate-700',
  },
  {
    id: 'gold',
    nameFa: 'لیگ طلایی',
    nameEn: 'Gold Command',
    minTrophies: 1300,
    color: '#fbbf24',
    badgeBg: 'from-amber-400 to-yellow-700',
  },
  {
    id: 'diamond',
    nameFa: 'لیگ الماسی',
    nameEn: 'Diamond League',
    minTrophies: 1600,
    color: '#38bdf8',
    badgeBg: 'from-cyan-400 to-blue-700',
  },
  {
    id: 'master',
    nameFa: 'افسانه bombClub',
    nameEn: 'bombClub Legend',
    minTrophies: 2000,
    color: '#f43f5e',
    badgeBg: 'from-amber-400 via-rose-500 to-purple-700',
  },
];

export function getDefaultCardLevels(): Record<CardId, number> {
  return ALL_CARDS.reduce((acc, id) => {
    acc[id] = 1;
    return acc;
  }, {} as Record<CardId, number>);
}

export function getDefaultMissions(): DailyMission[] {
  return [
    {
      id: 'm_win_2',
      titleFa: 'در ۲ نبرد پیروز شوید',
      titleEn: 'Win 2 battles',
      target: 2,
      progress: 0,
      rewardCoins: 350,
      claimed: false,
      kind: 'wins',
    },
    {
      id: 'm_towers_4',
      titleFa: '۴ سنگر حریف را تخریب کنید',
      titleEn: 'Destroy 4 enemy bunkers',
      target: 4,
      progress: 0,
      rewardCoins: 400,
      claimed: false,
      kind: 'towers',
    },
    {
      id: 'm_bombs_3',
      titleFa: '۳ بمب یا موشک هوایی بزنید',
      titleEn: 'Launch 3 Airstrike Bombs',
      target: 3,
      progress: 0,
      rewardCoins: 300,
      claimed: false,
      kind: 'bombs',
    },
    {
      id: 'm_pro_1',
      titleFa: 'یک مسابقه در مپ حرفه‌ای بازی کنید',
      titleEn: 'Play 1 match on Pro Map',
      target: 1,
      progress: 0,
      rewardCoins: 450,
      claimed: false,
      kind: 'pro_matches',
    },
    {
      id: 'm_units_25',
      titleFa: '۲۵ سرباز به میدان بفرستید',
      titleEn: 'Deploy 25 soldiers in battle',
      target: 25,
      progress: 0,
      rewardCoins: 320,
      claimed: false,
      kind: 'units',
    },
  ];
}

export function getLeagueForTrophies(trophies: number): LeagueInfo {
  let current = LEAGUES[0];
  for (const l of LEAGUES) {
    if (trophies >= l.minTrophies) current = l;
  }
  return current;
}

export function getCommanderLevel(xp: number): { level: number; progressPct: number } {
  const level = Math.floor(xp / 250) + 1;
  const progressPct = Math.round(((xp % 250) / 250) * 100);
  return { level, progressPct };
}

export function loadProfile(telegramName?: string): PlayerProfile {
  const fallbackName = telegramName?.trim().slice(0, 18) || 'فرمانده_BC';
  const defaultLevels = getDefaultCardLevels();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
      const validDeck = Array.isArray(parsed.deck)
        ? parsed.deck.filter((c): c is CardId => ALL_CARDS.includes(c as CardId))
        : [];
      const uniqueDeck = Array.from(new Set(validDeck)).slice(0, 8);
      const mergedLevels: Record<CardId, number> = { ...defaultLevels };
      if (parsed.cardLevels && typeof parsed.cardLevels === 'object') {
        for (const id of ALL_CARDS) {
          const val = (parsed.cardLevels as Record<string, number>)[id];
          if (typeof val === 'number' && val >= 1 && val <= 10) {
            mergedLevels[id] = Math.floor(val);
          }
        }
      }
      const selectedMap: MapId = isValidMapId(parsed.selectedMap) ? parsed.selectedMap : 'normal';
      const missions =
        Array.isArray(parsed.missions) && parsed.missions.length >= 4
          ? parsed.missions
          : getDefaultMissions();

      return {
        name:
          typeof parsed.name === 'string' && parsed.name.trim() && parsed.name !== 'فرمانده_BC'
            ? parsed.name.trim().slice(0, 18)
            : fallbackName,
        trophies: typeof parsed.trophies === 'number' ? Math.max(0, parsed.trophies) : 1080,
        coins: typeof parsed.coins === 'number' ? Math.max(0, parsed.coins) : 750,
        xp: typeof parsed.xp === 'number' ? Math.max(0, parsed.xp) : 140,
        wins: typeof parsed.wins === 'number' ? parsed.wins : 0,
        losses: typeof parsed.losses === 'number' ? parsed.losses : 0,
        streak: typeof parsed.streak === 'number' ? parsed.streak : 0,
        deck: uniqueDeck.length === 8 ? uniqueDeck : [...DEFAULT_DECK],
        cardLevels: mergedLevels,
        selectedMap,
        missions,
      };
    }
  } catch {
    // ignore storage failures
  }
  return {
    name: fallbackName,
    trophies: 1080,
    coins: 750,
    xp: 140,
    wins: 0,
    losses: 0,
    streak: 0,
    deck: [...DEFAULT_DECK],
    cardLevels: defaultLevels,
    selectedMap: 'normal',
    missions: getDefaultMissions(),
  };
}

export function saveProfile(profile: PlayerProfile) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage failures
  }
}

export function applyMatchMissionProgress(
  missions: DailyMission[],
  outcome: 'victory' | 'defeat' | 'draw',
  stats: MatchStats
): DailyMission[] {
  return missions.map((m) => {
    if (m.claimed) return m;
    let inc = 0;
    if (m.kind === 'wins' && outcome === 'victory') inc = 1;
    else if (m.kind === 'towers') inc = stats.towersDestroyed;
    else if (m.kind === 'bombs') inc = stats.bombsDropped;
    else if (m.kind === 'pro_matches' && (stats.mapId === 'pro' || stats.mapId === 'cyber')) inc = 1;
    else if (m.kind === 'units') inc = stats.unitsDeployed;
    return {
      ...m,
      progress: Math.min(m.target, m.progress + inc),
    };
  });
}

const CHALLENGERS = [
  { name: 'Arash_King', clan: 'bombClub' },
  { name: 'Sina_Sniper', clan: 'تکاوران تهران' },
  { name: 'Reza_Bomb', clan: 'bombClub Elite' },
  { name: 'Nima_Shadow', clan: 'عقاب‌های شب' },
  { name: 'Kian_Titan', clan: 'گارد اژدها' },
  { name: 'Parsa_RPG', clan: 'bombClub Squad' },
  { name: 'Amir_Frost', clan: 'گارد سلطنتی' },
  { name: 'Mahan_Sky', clan: 'شکارچیان آسمان' },
  { name: 'Darius_Fire', clan: 'bombClub' },
  { name: 'Sepehr_Bolt', clan: 'دژ آهنین' },
];

export function matchOnlineChallenger(playerTrophies: number): {
  opponent: OnlineOpponentInfo;
  deck: CardId[];
} {
  const pick = CHALLENGERS[Math.floor(Math.random() * CHALLENGERS.length)];
  const delta = Math.floor((Math.random() - 0.45) * 110);
  const oppTrophies = Math.max(850, playerTrophies + delta);
  const league = getLeagueForTrophies(oppTrophies);

  const shuffled = [...ALL_CARDS].sort(() => Math.random() - 0.5);
  const deck = shuffled.slice(0, 8);

  return {
    opponent: {
      name: pick.name,
      clan: pick.clan,
      trophies: oppTrophies,
      leagueFa: league.nameFa,
      leagueEn: league.nameEn,
      pingMs: 22 + Math.floor(Math.random() * 32),
      isRealPlayer: false,
    },
    deck,
  };
}

export interface LeaderboardEntry {
  rank: number;
  name: string;
  clan: string;
  trophies: number;
  isYou?: boolean;
}

const BASE_LEADERBOARD: Array<{ name: string; clan: string; trophies: number }> = [
  { name: 'King_bombClub', clan: 'bombClub HQ', trophies: 2680 },
  { name: 'Sardar_Royal', clan: 'bombClub Elite', trophies: 2410 },
  { name: 'Ghost_SniperIR', clan: 'عقاب‌های شب', trophies: 2190 },
  { name: 'Titan_Master', clan: 'bombClub', trophies: 1960 },
  { name: 'Aria_Dragon', clan: 'گارد سلطنتی', trophies: 1750 },
  { name: 'Mehdi_Gatling', clan: 'گارد اژدها', trophies: 1520 },
  { name: 'Omid_Tesla', clan: 'دژ آهنین', trophies: 1310 },
  { name: 'Poya_Sky', clan: 'bombClub Squad', trophies: 1140 },
  { name: 'Navid_Knight', clan: 'شکارچیان آسمان', trophies: 980 },
];

export function getGlobalLeaderboard(profile: PlayerProfile): LeaderboardEntry[] {
  const combined = [
    ...BASE_LEADERBOARD.map((e) => ({ ...e, isYou: false })),
    {
      name: profile.name,
      clan: 'bombClub',
      trophies: profile.trophies,
      isYou: true,
    },
  ];
  combined.sort((a, b) => b.trophies - a.trophies);
  return combined.map((entry, idx) => ({
    rank: idx + 1,
    ...entry,
  }));
}
