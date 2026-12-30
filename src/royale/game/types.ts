export type Team = 'player' | 'enemy';
export type Lang = 'fa' | 'en';
export type Difficulty = 'recruit' | 'veteran' | 'commander';
export type CameraMode = 'dynamic' | 'classic' | 'cinematic';
export type GamePhase = 'title' | 'playing' | 'paused' | 'victory' | 'defeat' | 'draw';
export type CardRarity = 'common' | 'rare' | 'epic' | 'legendary';
export type MatchMode = 'skirmish' | 'online_ranked' | 'online_p2p';
export type MapId =
  | 'normal'
  | 'winter'
  | 'dragon'
  | 'spring'
  | 'nowruz'
  | 'summer'
  | 'desert'
  | 'christmas'
  | 'pro'
  | 'cyber';

export interface AdminSettings {
  activeMap: MapId;
  lockPlayerMapSelection: boolean;
  eventEnergyMultiplier: 1 | 1.25 | 2;
  announcementFa: string;
  announcementEn: string;
}

export type EmoteId = 'thumbs_up' | 'fire' | 'bomb' | 'laugh' | 'gg' | 'angry';

export interface ActiveEmote {
  id: number;
  team: Team;
  emote: EmoteId;
}

export interface OnlineOpponentInfo {
  name: string;
  clan: string;
  trophies: number;
  leagueFa: string;
  leagueEn: string;
  pingMs: number;
  isRealPlayer: boolean;
  roomCode?: string;
}

export interface DailyMission {
  id: string;
  titleFa: string;
  titleEn: string;
  target: number;
  progress: number;
  rewardCoins: number;
  claimed: boolean;
  kind: 'wins' | 'towers' | 'bombs' | 'pro_matches' | 'units';
}

export interface PlayerProfile {
  name: string;
  trophies: number;
  coins: number;
  xp: number;
  wins: number;
  losses: number;
  streak: number;
  deck: CardId[];
  cardLevels: Record<CardId, number>;
  selectedMap: MapId;
  missions: DailyMission[];
}

export type CardId =
  | 'rifleman'
  | 'juggernaut'
  | 'bomber'
  | 'sniper'
  | 'rpg'
  | 'pyro'
  | 'paratrooper'
  | 'megabomb'
  | 'medic'
  | 'minigunner'
  | 'drone_swarm'
  | 'mortar_team'
  | 'cryo_strike'
  | 'titan_mech'
  | 'shotgunner'
  | 'tesla_trooper'
  | 'jetpack_trooper'
  | 'inferno_trooper'
  | 'rage_beacon'
  | 'cluster_bomb'
  | 'cyber_ninja'
  | 'railgun_tank'
  | 'shield_engineer'
  | 'nuke_missile'
  | 'fire_dragon'
  | 'storm_dragon'
  | 'royal_knight'
  | 'pro_archer'
  | 'grand_wizard'
  | 'diamond_golem';

export type UnitKind =
  | 'rifleman'
  | 'juggernaut'
  | 'bomber'
  | 'sniper'
  | 'rpg'
  | 'pyro'
  | 'paratrooper'
  | 'medic'
  | 'minigunner'
  | 'drone_swarm'
  | 'mortar_team'
  | 'titan_mech'
  | 'shotgunner'
  | 'tesla_trooper'
  | 'jetpack_trooper'
  | 'inferno_trooper'
  | 'cyber_ninja'
  | 'railgun_tank'
  | 'shield_engineer'
  | 'fire_dragon'
  | 'storm_dragon'
  | 'royal_knight'
  | 'pro_archer'
  | 'grand_wizard'
  | 'diamond_golem';

export type ProjectileKind =
  | 'bullet'
  | 'sniper'
  | 'bomb'
  | 'rocket'
  | 'flame'
  | 'melee'
  | 'megabomb'
  | 'heal'
  | 'minigun'
  | 'drone_bomb'
  | 'mortar'
  | 'cryo'
  | 'plasma'
  | 'shotgun'
  | 'tesla'
  | 'jet_plasma'
  | 'inferno'
  | 'rage'
  | 'cluster'
  | 'katana'
  | 'railgun'
  | 'aegis_bolt'
  | 'nuke'
  | 'dragon_fire'
  | 'dragon_storm'
  | 'knight_sword'
  | 'arrow'
  | 'arcane_fire'
  | 'golem_smash';

export interface CardDefinition {
  id: CardId;
  rarity: CardRarity;
  cost: number;
  isNew?: boolean;
  isClassicPro?: boolean;
  isDragon?: boolean;
  isSpell?: boolean;
  deployAnywhere?: boolean;
  isFlying?: boolean;
  canTargetAir?: boolean;
  isHealer?: boolean;
  isTankVehicle?: boolean;
  deathExplosionDamage?: number;
  deathExplosionRadius?: number;
  shieldPulseRadius?: number;
  healAmount?: number;
  freezeDuration?: number;
  rageDuration?: number;
  chainCount?: number;
  stunDuration?: number;
  suicideOnAttack?: boolean;
  count: number;
  unitKind?: UnitKind;
  nameFa: string;
  nameEn: string;
  roleFa: string;
  roleEn: string;
  descFa: string;
  descEn: string;
  accentColor: string;
  badgeColor: string;
  // Base Level 1 Combat stats
  hp: number;
  damage: number;
  attackSpeed: number; // attacks per second
  range: number; // world units
  moveSpeed: number; // world units / sec
  aggroRange: number;
  splashRadius: number;
  targetsBuildingsOnly?: boolean;
  projectileType?: ProjectileKind;
  towerDamageMultiplier?: number;
  radius: number; // collision radius
}

export interface TowerSnapshot {
  id: string;
  team: Team;
  kind: 'guard_left' | 'guard_right' | 'citadel';
  hp: number;
  maxHp: number;
  alive: boolean;
  active: boolean;
  frozen: boolean;
  raged: boolean;
  screenX: number;
  screenY: number;
  visible: boolean;
}

export interface UnitHpSnapshot {
  id: string;
  team: Team;
  hp: number;
  maxHp: number;
  frozen: boolean;
  raged: boolean;
  screenX: number;
  screenY: number;
  visible: boolean;
  isBoss?: boolean;
}

export interface FloatingCombatText {
  id: number;
  text: string;
  tone: 'damage' | 'crit' | 'heal' | 'freeze' | 'zap' | 'rage';
  screenX: number;
  screenY: number;
  alpha: number;
}

export interface MinimapBlip {
  id: string;
  team: Team;
  nx: number; // 0..1
  nz: number; // 0..1
  isTower?: boolean;
  isBoss?: boolean;
}

export interface FloatingCallout {
  id: number;
  textFa: string;
  textEn: string;
  tone: 'gold' | 'red' | 'cyan' | 'orange' | 'purple';
}

export interface MatchStats {
  playerStars: number;
  enemyStars: number;
  damageDealt: number;
  unitsDeployed: number;
  bombsDropped: number;
  enemyUnitsDefeated: number;
  matchDuration: number;
  towersDestroyed: number;
  mapId: MapId;
}

export interface HudSnapshot {
  phase: GamePhase;
  matchMode: MatchMode;
  mapId: MapId;
  opponentInfo: OnlineOpponentInfo | null;
  timeRemaining: number; // seconds
  isOvertime: boolean;
  isDoubleEnergy: boolean;
  playerEnergy: number;
  maxEnergy: number;
  playerStars: number;
  enemyStars: number;
  hand: CardId[];
  nextCard: CardId;
  cardLevels: Record<CardId, number>;
  towers: TowerSnapshot[];
  units: UnitHpSnapshot[];
  floatingTexts: FloatingCombatText[];
  minimapBlips: MinimapBlip[];
  callout: FloatingCallout | null;
  activeEmotes: ActiveEmote[];
  stats: MatchStats;
  cameraMode: CameraMode;
  difficulty: Difficulty;
  enemyZoneUnlockedLeft: boolean;
  enemyZoneUnlockedRight: boolean;
}

export const ARENA = {
  WIDTH: 18, // X: -9 to +9
  LENGTH: 30, // Z: -15 to +15
  HALF_W: 9,
  HALF_L: 15,
  RIVER_HALF_W: 1.45, // River / Lava spans Z: -1.45 to +1.45
  BRIDGE_LEFT_X: -5.1,
  BRIDGE_CENTER_X: 0,
  BRIDGE_RIGHT_X: 5.1,
  BRIDGE_WIDTH: 2.8,
  CENTER_BRIDGE_WIDTH: 2.35,
  PLAYER_GUARD_LEFT: { x: -5.1, z: 8.6 },
  PLAYER_GUARD_RIGHT: { x: 5.1, z: 8.6 },
  PLAYER_CITADEL: { x: 0, z: 12.2 },
  ENEMY_GUARD_LEFT: { x: -5.1, z: -8.6 },
  ENEMY_GUARD_RIGHT: { x: 5.1, z: -8.6 },
  ENEMY_CITADEL: { x: 0, z: -12.2 },
  MATCH_TIME: 150, // 2:30 normal match
  DOUBLE_ENERGY_TIME: 60, // Last 60 seconds = 2X energy
  OVERTIME_TIME: 60,
  MAX_ENERGY: 10,
  BASE_ENERGY_RATE: 1 / 2.2, // Smooth tactical energy flow (1 unit every 2.2s)
} as const;
