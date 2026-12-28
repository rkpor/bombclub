export type GameMode = "hokm" | "spades" | "shelem" | "backgammon";
export type TrickMode = "hokm" | "spades" | "shelem";

export interface GameMeta {
  id: GameMode;
  title: string;
  short: string;
  badge: string;
  desc: string;
  players: string;
  target: string;
  onlineCount: number;
}

export const GAME_MODES: GameMeta[] = [
  {
    id: "hokm",
    title: "حکم کلاسیک",
    short: "حکم",
    badge: "رایگان",
    desc: "حاکم و انتخاب حکم · دونفره یا چهارنفره · مسابقهٔ ۵ یا ۷ دسته",
    players: "۲ و ۴ نفره",
    target: "۵ یا ۷ دسته",
    onlineCount: 184,
  },
  {
    id: "shelem",
    title: "شلم حرفه‌ای",
    short: "شلم",
    badge: "جدید",
    desc: "تعهد امتیاز، تاله و دورریز · دونفره یا چهارنفره · هدف 660",
    players: "۲ و ۴ نفره",
    target: "تا 660 امتیاز",
    onlineCount: 147,
  },
  {
    id: "spades",
    title: "حکم اسپیک",
    short: "اسپیک",
    badge: "رایگان",
    desc: "تخمین دست، نیل (+100) و شکستن پیک",
    players: "۲ و ۴ نفره",
    target: "تا 200 امتیاز",
    onlineCount: 112,
  },
  {
    id: "backgammon",
    title: "تخته نرد حرفه‌ای",
    short: "تخته نرد",
    badge: "رایگان · VIP",
    desc: "تاس سه‌بعدی، زدن مهره، مارس و هوش مصنوعی قوی",
    players: "2 نفره",
    target: "برد و مارس 2×",
    onlineCount: 165,
  },
];

export const MODE_MAP: Record<GameMode, GameMeta> = Object.fromEntries(
  GAME_MODES.map((m) => [m.id, m])
) as Record<GameMode, GameMeta>;

/** v33: English metadata — consumed through t(fa, en) so the whole table UI follows the app language */
export const MODE_EN: Record<GameMode, { title: string; short: string; badge: string; desc: string; players: string; target: string }> = {
  hokm: {
    title: "Classic Hokm",
    short: "Hokm",
    badge: "Free",
    desc: "Hakem picks the trump · 2 or 4 players · best of 5 or 7 hands",
    players: "2 or 4 players",
    target: "5 or 7 hands",
  },
  shelem: {
    title: "Shelem Pro",
    short: "Shelem",
    badge: "New",
    desc: "Pledge scoring, talah & discards · 2 or 4 players · the 660 target",
    players: "2 or 4 players",
    target: "Up to 660 points",
  },
  spades: {
    title: "Spades",
    short: "Spades",
    badge: "Free",
    desc: "Bidding, nil (+100) and breaking spades · 2 or 4 players",
    players: "2 or 4 players",
    target: "Up to 200 points",
  },
  backgammon: {
    title: "Backgammon Pro",
    short: "Backgammon",
    badge: "Free · VIP",
    desc: "3D dice, hitting checkers, mars and a strong AI",
    players: "2 players",
    target: "Match & mars 2×",
  },
};

export type TrumpChoice = "spades" | "hearts" | "diamonds" | "clubs";
