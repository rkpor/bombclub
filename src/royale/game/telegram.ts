import { Lang } from './types';

/**
 * لیست آیدی عددی تلگرام (Chat ID) ادمین‌های مجاز bombClub.
 * فقط و فقط کاربرانی که چت آیدی تلگرام آن‌ها در این لیست یا در متغیر محیطی VITE_ADMIN_CHAT_IDS ثبت شده باشد،
 * دسترسی و مشاهده پنل تنظیمات زمین و مدیریت را خواهند داشت.
 * برای گرفتن چت آیدی خود در تلگرام به ربات @userinfobot پیام دهید و عدد ID را اینجا وارد کنید.
 */
export const REGISTERED_ADMIN_CHAT_IDS: readonly number[] = [
  // مثال: 123456789,
];

const EXTRA_ADMINS_KEY = 'bombroyal_bombclub_extra_admins_v1';

export interface TelegramUserInfo {
  id: number;
  firstName: string;
  lastName?: string;
  username?: string;
  displayName: string;
  photoUrl?: string;
  languageCode?: string;
}

interface TgWebApp {
  initData?: string;
  initDataUnsafe?: {
    user?: {
      id: number;
      first_name?: string;
      last_name?: string;
      username?: string;
      language_code?: string;
      photo_url?: string;
    };
    start_param?: string;
  };
  platform?: string;
  ready?: () => void;
  expand?: () => void;
  close?: () => void;
  disableVerticalSwipes?: () => void;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
  openTelegramLink?: (url: string) => void;
  sendData?: (data: string) => void;
  BackButton?: {
    show: () => void;
    hide: () => void;
    onClick: (cb: () => void) => void;
    offClick: (cb: () => void) => void;
  };
  HapticFeedback?: {
    impactOccurred?: (style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft') => void;
    notificationOccurred?: (type: 'error' | 'success' | 'warning') => void;
    selectionChanged?: () => void;
  };
}

/* v99: اعلان سراسری Window این ماژول حذف شد — با اعلان lib/telegram.ts بمب کلاب تداخل داشت */

export function getTelegramWebApp(): TgWebApp | null {
  if (typeof window === 'undefined') return null;
  const wa = (window as unknown as { Telegram?: { WebApp?: TgWebApp } }).Telegram?.WebApp;
  if (!wa) return null;
  // Confirm we are genuinely inside a Telegram WebApp session (has user or non-empty initData)
  if (!wa.initDataUnsafe?.user && !wa.initData) return null;
  return wa;
}

function getViteEnv(key: string): string {
  const meta = import.meta as unknown as { env?: Record<string, string | undefined> };
  return meta.env?.[key] ?? '';
}

function parseEnvAdminIds(): number[] {
  try {
    const raw = getViteEnv('VITE_ADMIN_CHAT_IDS');
    return raw
      .split(/[,\s]+/)
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isSafeInteger(n) && n > 0);
  } catch {
    return [];
  }
}

function loadExtraAdminIds(): number[] {
  try {
    const raw = localStorage.getItem(EXTRA_ADMINS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((n): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n > 0);
  } catch {
    return [];
  }
}

export function getAllRegisteredAdminChatIds(): number[] {
  const merged = new Set<number>([
    ...REGISTERED_ADMIN_CHAT_IDS.filter((n) => Number.isSafeInteger(n) && n > 0),
    ...parseEnvAdminIds(),
    ...loadExtraAdminIds(),
  ]);
  return Array.from(merged);
}

/**
 * Strict Admin check: ONLY returns true when running with an authenticated Telegram user
 * whose numeric Telegram Chat ID is explicitly registered in the bombClub Admin list!
 */
export function isRegisteredTelegramAdmin(chatId: number | null | undefined): boolean {
  if (typeof chatId !== 'number' || !Number.isSafeInteger(chatId) || chatId <= 0) {
    return false;
  }
  return getAllRegisteredAdminChatIds().includes(chatId);
}

export function addCoAdminChatId(requesterChatId: number | null, newChatId: number): number[] {
  if (!isRegisteredTelegramAdmin(requesterChatId)) {
    return getAllRegisteredAdminChatIds();
  }
  if (!Number.isSafeInteger(newChatId) || newChatId <= 0) {
    return getAllRegisteredAdminChatIds();
  }
  const extra = new Set<number>(loadExtraAdminIds());
  extra.add(newChatId);
  try {
    localStorage.setItem(EXTRA_ADMINS_KEY, JSON.stringify(Array.from(extra)));
  } catch {
    // ignore storage errors
  }
  return getAllRegisteredAdminChatIds();
}

export function removeCoAdminChatId(requesterChatId: number | null, targetChatId: number): number[] {
  if (!isRegisteredTelegramAdmin(requesterChatId)) {
    return getAllRegisteredAdminChatIds();
  }
  // Base hardcoded/env admins cannot be removed from localStorage
  const extra = loadExtraAdminIds().filter((id) => id !== targetChatId);
  try {
    localStorage.setItem(EXTRA_ADMINS_KEY, JSON.stringify(extra));
  } catch {
    // ignore storage errors
  }
  return getAllRegisteredAdminChatIds();
}

export interface TelegramBootResult {
  inTelegram: boolean;
  user: TelegramUserInfo | null;
  isAdmin: boolean;
  inviteRoomCode: string | null;
}

export function initTelegramMiniApp(): TelegramBootResult {
  const wa = getTelegramWebApp();
  if (!wa) {
    return {
      inTelegram: false,
      user: null,
      isAdmin: false,
      inviteRoomCode: null,
    };
  }

  try {
    wa.ready?.();
    wa.expand?.();
    wa.disableVerticalSwipes?.();
    wa.setHeaderColor?.('#020617');
    wa.setBackgroundColor?.('#020617');
  } catch {
    // ignore unsupported old Telegram clients
  }

  const rawUser = wa.initDataUnsafe?.user;
  let user: TelegramUserInfo | null = null;
  if (rawUser && typeof rawUser.id === 'number' && rawUser.id > 0) {
    const first = (rawUser.first_name ?? '').trim();
    const last = (rawUser.last_name ?? '').trim();
    const uname = (rawUser.username ?? '').trim();
    const displayName = (first || uname || `User_${rawUser.id}`).slice(0, 18);
    user = {
      id: rawUser.id,
      firstName: first || displayName,
      lastName: last || undefined,
      username: uname || undefined,
      displayName,
      photoUrl: rawUser.photo_url,
      languageCode: rawUser.language_code,
    };
  }

  // Detect Telegram deep-link room invite (e.g. ?startapp=room_4829)
  let inviteRoomCode: string | null = null;
  const startParam = wa.initDataUnsafe?.start_param ?? '';
  const match = startParam.match(/^room[_-]?([0-9]{4})$/i);
  if (match) {
    inviteRoomCode = `BC-${match[1]}`;
  }

  return {
    inTelegram: true,
    user,
    isAdmin: isRegisteredTelegramAdmin(user?.id),
    inviteRoomCode,
  };
}

export function triggerTelegramHaptic(
  kind: 'light' | 'medium' | 'heavy' | 'success' | 'error' | 'selection'
) {
  const hf = getTelegramWebApp()?.HapticFeedback;
  if (!hf) return;
  try {
    if (kind === 'selection') hf.selectionChanged?.();
    else if (kind === 'success' || kind === 'error') hf.notificationOccurred?.(kind);
    else hf.impactOccurred?.(kind);
  } catch {
    // ignore
  }
}

export function shareRoomToTelegram(roomCode: string, lang: Lang) {
  const digits = roomCode.replace(/[^0-9]/g, '');
  const botUsername = getViteEnv('VITE_TELEGRAM_BOT_USERNAME').trim();
  const appLink = botUsername
    ? `https://t.me/${botUsername}?startapp=room_${digits}`
    : typeof window !== 'undefined'
    ? window.location.href
    : 'https://t.me';

  const text =
    lang === 'fa'
      ? `بیا توی BombRoyal (باشگاه bombClub) یه دست ۱ به ۱ بزنیم! کد اتاق من: ${roomCode}`
      : `Join my BombRoyal 1v1 room on bombClub! Room Code: ${roomCode}`;

  const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(appLink)}&text=${encodeURIComponent(text)}`;
  const wa = getTelegramWebApp();
  if (wa?.openTelegramLink) {
    wa.openTelegramLink(shareUrl);
  } else if (typeof window !== 'undefined') {
    window.open(shareUrl, '_blank', 'noopener,noreferrer');
  }
}

export function bindTelegramBackButton(visible: boolean, handler: () => void): () => void {
  const bb = getTelegramWebApp()?.BackButton;
  if (!bb) return () => {};
  try {
    if (visible) {
      bb.onClick(handler);
      bb.show();
    } else {
      bb.hide();
    }
  } catch {
    // ignore
  }
  return () => {
    try {
      bb.offClick(handler);
      bb.hide();
    } catch {
      // ignore
    }
  };
}
