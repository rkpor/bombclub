export type TeamFamilyId =
  // Plato Premium Teams
  | 's4_gold'
  | 'constellations'
  | 'paris'
  | 'azzurri'
  | 'stereophonics'
  | 'persepolis_lions'
  | 'esteghlal_crown'
  // Regular National Teams
  | 'brazil'
  | 'france'
  | 'iran'
  | 'argentina'
  | 'germany'
  | 'spain'
  | 'portugal'
  | 'england';

export type KitVariant = 'home' | 'away';

export type PuckStyleId = `${TeamFamilyId}:${KitVariant}`;

export type StadiumId =
  | 'red_tehran'
  | 'standard'
  | 'retronica'
  | 'creepy'
  | 'blue_capital'
  | 'lusail_gold';

export type BallStyleId =
  | 'pro_telstar'
  | 'champions_blue'
  | 'royal_gold'
  | 'crimson_flame';

export type FormationId =
  | 'att_1_3_2'
  | 'att_1_2_3'
  | 'att_1_4_1'
  | 'att_1_2_1_2'
  | 'def_1_3_2'
  | 'def_1_2_3'
  | 'def_1_4_1'
  | 'def_1_2_1_2';

export type GameMode = 'ai' | 'online' | '2p';

export type Difficulty = 'easy' | 'medium' | 'pro';

export type PlayerSide = 'bottom' | 'top';

export type UILanguage = 'en' | 'fa';

export type PreGameFlowStage =
  | 'entry_prompt'
  | 'searching_online'
  | 'select_stadium'
  | 'select_team'
  | 'select_formation'
  | 'waiting_opponent'
  | 'playing';

export interface TeamFamilyInfo {
  id: TeamFamilyId;
  name: string;
  nameFa: string;
  category: 'premium' | 'regular';
  primaryColor: string;
  awayColor: string;
}

export interface StadiumInfo {
  id: StadiumId;
  name: string;
  nameFa: string;
}

export interface FormationInfo {
  id: FormationId;
  label: string;
  category: 'attacking' | 'defensive';
  topPositions: Array<[number, number]>;
}

export interface Disc {
  id: string;
  kind: 'puck' | 'ball';
  side?: PlayerSide;
  puckStyle?: PuckStyleId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  mass: number;
  spinX?: number;
  spinY?: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  decay: number;
  color: string;
  shape: 'circle' | 'confetti' | 'ring';
  rotation?: number;
  vRot?: number;
}

export interface NetRipple {
  side: PlayerSide;
  impactX: number;
  strength: number;
  phase: number;
}

export interface MatchSettings {
  mode: GameMode;
  difficulty: Difficulty;
  goalsToWin: 2 | 3 | 5;
  turnDuration: number;
  stadium: StadiumId;
  ballStyle: BallStyleId;
  bottomPuck: PuckStyleId;
  topPuck: PuckStyleId;
  bottomFormation: FormationId;
  topFormation: FormationId;
  bottomName: string;
  topName: string;
  onlinePingMs?: number;
  soundEnabled: boolean;
  muteChat: boolean;
  aimGuide: boolean;
  aimStyle: 'slingshot' | 'direct';
  lang: UILanguage;
}

export interface MatchStats {
  bottomShots: number;
  topShots: number;
  bottomPostHits: number;
  topPostHits: number;
  bottomBallTouches: number;
  topBallTouches: number;
}

export interface ChatBubble {
  id: string;
  sender: PlayerSide;
  text: string;
  timestamp: number;
}
