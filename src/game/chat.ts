import { Seat } from "./cards";

export interface ChatMessage {
  id: number;
  seat: Seat | "system";
  sender: string;
  text: string;
  ts: number;
  isReaction?: boolean;
}

export interface TableBubble {
  seat: Seat;
  text: string;
  id: number;
}

/* v33: bilingual quick chat — the drawer picks the side with t() */
export const QUICK_PHRASES: Array<{ fa: string; en: string }> = [
  { fa: "سلام به همه! 👋", en: "Hello everyone! 👋" },
  { fa: "عالی بود! 🔥", en: "That was great! 🔥" },
  { fa: "دست‌خوش! 👏", en: "Well played! 👏" },
  { fa: "کُت و مارس میشید! 😎", en: "Kot & mars incoming! 😎" },
  { fa: "عجب تاسی اومد! 🎲", en: "What a dice roll! 🎲" },
  { fa: "زود باش نوبتته ⏳", en: "Hurry up, it's your turn ⏳" },
  { fa: "عجب حرکتی! 😮", en: "What a move! 😮" },
  { fa: "بازی خوبی بود 🤝", en: "Good game 🤝" },
];

export const QUICK_REACTIONS: Array<{ label: string; fa: string; en: string }> = [
  { label: "🔥", fa: "🔥 عالی!", en: "🔥 Awesome!" },
  { label: "👏", fa: "👏 آفرین", en: "👏 Bravo" },
  { label: "😎", fa: "😎 حرفه‌ای", en: "😎 Pro move" },
  { label: "🎲", fa: "🎲 جفت شش!", en: "🎲 Double sixes!" },
  { label: "😮", fa: "😮 عجب!", en: "😮 Wow!" },
  { label: "👑", fa: "👑 سلطان", en: "👑 The king" },
];

export type ChatTrigger =
  | "greet"
  | "trump"
  | "cut"
  | "kot"
  | "nil"
  | "winTrick"
  | "bgHit"
  | "bgDouble"
  | "bgMars"
  | "userReply";

const LINES: Record<ChatTrigger, string[]> = {
  greet: [
    "سلام! بازی خوبی داشته باشیم 👋",
    "سلام به BombClub! بزن بریم 🔥",
    "آماده‌ام! ببینیم کی می‌بره 😎",
  ],
  trump: [
    "عجب حکمی انتخاب شد! 😮",
    "ببینیم با این حکم چیکار می‌کنیم 🃏",
    "خوبه، دستم بد نیست!",
  ],
  cut: [
    "ای بابا! حکم کرد! 😅",
    "چه برش تمیزی! 🔥",
    "حسابش رو نکرده بودم 😮",
  ],
  kot: [
    "وای عجب کُتی شد! 🤯",
    "دست‌خوش، بی‌نقص بود 👏",
    "این دست تلافی می‌کنیم! 💪",
  ],
  nil: [
    "نیل گفتی؟ حواسم هست! 😎",
    "ریسک بزرگیه، موفق باشی 🔥",
  ],
  winTrick: [
    "این دست مال ماست! 💪",
    "بفرما، نوش جان 😄",
    "خوب بازی کردی یار! 👏",
  ],
  bgHit: [
    "ای وای زدی مهره‌مو! 😅",
    "تلافیش رو در میارم! 🔥",
    "عجب ضربه‌ای! 😮",
  ],
  bgDouble: [
    "عجب جفتی اومد! 🎲🔥",
    "تاس با توئه امروز! 😎",
    "شانس جفت آوردی! 😂",
  ],
  bgMars: [
    "وای مارس شد! دست‌خوش 👑",
    "تخته‌نردباز حرفه‌ای هستی! 👏",
  ],
  userReply: [
    "ایول! 🔥",
    "حله، بریم بعدی 😎",
    "موافقم! 👏",
    "آفرین، بازی داغ شد 😄",
    "مرسی رفیق 🤝",
  ],
};

export function pickBotLine(trigger: ChatTrigger): string {
  const pool = LINES[trigger];
  return pool[Math.floor(Math.random() * pool.length)];
}
