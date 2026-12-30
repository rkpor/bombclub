import React, { useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Coins,
  Copy,
  Crown,
  Flame,
  Globe,
  Layers,
  Lock,
  Map as MapIcon,
  Megaphone,
  Play,
  Send,
  ShieldCheck,
  Sparkles,
  Swords,
  Target,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Wifi,
  Zap,
} from 'lucide-react';
import { CARDS, DECK_PRESETS, getAverageDeckCost, RARITY_META } from '../game/cards';
import { ALL_MAP_IDS, MAPS } from '../game/maps';
import { getCommanderLevel, getLeagueForTrophies } from '../game/profile';
import { soundEngine } from '../game/sound';
import { TelegramUserInfo, triggerTelegramHaptic } from '../game/telegram';
import { AdminSettings, CardId, Difficulty, Lang, MapId, PlayerProfile } from '../game/types';
import { OnlineLobbyTab } from './OnlineLobbyModal';

type HomeTab = 'battle' | 'maps' | 'cards' | 'online' | 'club';

interface TitleOverlayProps {
  lang: Lang;
  difficulty: Difficulty;
  mapId: MapId;
  muted: boolean;
  profile: PlayerProfile;
  adminSettings: AdminSettings;
  tgUser: TelegramUserInfo | null;
  isRegisteredAdmin: boolean;
  portraits: Record<CardId, string>;
  onSelectDifficulty: (d: Difficulty) => void;
  onSelectMap: (map: MapId) => void;
  onApplyDeckPreset: (cards: CardId[]) => void;
  onStartBattle: () => void;
  onOpenOnlineLobby: (tab?: OnlineLobbyTab) => void;
  onOpenDeckBuilder: (inspectId?: CardId) => void;
  onOpenMissions: () => void;
  onOpenPatchNotes: () => void;
  onOpenAdminPanel: () => void;
  onToggleLang: () => void;
  onToggleMute: () => void;
}

const RANKS: Array<{ id: Difficulty; fa: string; en: string; descFa: string; descEn: string }> = [
  { id: 'recruit', fa: 'تازه‌نفس', en: 'Rookie', descFa: 'نبرد نرم و متعادل', descEn: 'Balanced pace' },
  { id: 'veteran', fa: 'کهنه‌کار', en: 'Veteran', descFa: 'نبرد تاکتیکی و سریع', descEn: 'Tactical duel' },
  { id: 'commander', fa: 'افسانه‌ای', en: 'Legend', descFa: 'حریف سرسخت و حرفه‌ای', descEn: 'Fierce rival' },
];

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  lang,
  difficulty,
  mapId,
  muted,
  profile,
  adminSettings,
  tgUser,
  isRegisteredAdmin,
  portraits,
  onSelectDifficulty,
  onSelectMap,
  onApplyDeckPreset,
  onStartBattle,
  onOpenOnlineLobby,
  onOpenDeckBuilder,
  onOpenMissions,
  onOpenPatchNotes,
  onOpenAdminPanel,
  onToggleLang,
  onToggleMute,
}) => {
  const isFa = lang === 'fa';
  const [activeTab, setActiveTab] = useState<HomeTab>('battle');
  const [copiedId, setCopiedId] = useState(false);

  const activeMapDef = MAPS[mapId];
  const mapLockedForPlayer = adminSettings.lockPlayerMapSelection && !isRegisteredAdmin;
  const league = getLeagueForTrophies(profile.trophies);
  const cmd = getCommanderLevel(profile.xp);
  const avgEnergy = getAverageDeckCost(profile.deck);
  const unclaimedMissions = profile.missions.filter(
    (m) => m.progress >= m.target && !m.claimed
  ).length;
  const completedMissions = profile.missions.filter((m) => m.progress >= m.target).length;
  const ArrowIcon = isFa ? ChevronLeft : ChevronRight;
  const adminBanner = isFa ? adminSettings.announcementFa : adminSettings.announcementEn;

  const switchTab = (next: HomeTab) => {
    soundEngine.playClick();
    triggerTelegramHaptic('selection');
    setActiveTab(next);
  };

  const handleCopyTgId = () => {
    if (!tgUser) return;
    navigator.clipboard?.writeText(String(tgUser.id)).catch(() => {});
    soundEngine.playClick();
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 1800);
  };

  const NAV_ITEMS: Array<{
    id: HomeTab;
    fa: string;
    en: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    { id: 'battle', fa: 'نبرد', en: 'Battle', icon: <Swords className="h-4 w-4 sm:h-5 sm:w-5" /> },
    { id: 'maps', fa: 'مپ‌ها', en: 'Maps', icon: <MapIcon className="h-4 w-4 sm:h-5 sm:w-5" /> },
    { id: 'cards', fa: 'کارت‌ها', en: 'Cards', icon: <Layers className="h-4 w-4 sm:h-5 sm:w-5" /> },
    { id: 'online', fa: 'آنلاین', en: 'Online', icon: <Wifi className="h-4 w-4 sm:h-5 sm:w-5" /> },
    {
      id: 'club',
      fa: 'باشگاه',
      en: 'Club',
      icon: <Trophy className="h-4 w-4 sm:h-5 sm:w-5" />,
      badge: unclaimedMissions > 0 ? unclaimedMissions : undefined,
    },
  ];

  return (
    <div
      dir={isFa ? 'rtl' : 'ltr'}
      className={`fixed inset-0 z-30 flex flex-col items-center justify-between p-3 transition-colors duration-300 sm:p-5 ${
        activeTab === 'battle'
          ? 'bg-gradient-to-b from-slate-950/60 via-transparent to-slate-950/85'
          : 'bg-gradient-to-b from-slate-950/75 via-slate-950/45 to-slate-950/92'
      }`}
    >
      {/* MINIMAL CLEAN TOP BAR */}
      <header className="flex w-full max-w-4xl items-center justify-between gap-2">
        <button
          onClick={() => switchTab('online')}
          className="flex items-center gap-2 rounded-2xl border border-slate-600/50 bg-slate-950/80 px-2.5 py-1.5 text-xs font-bold text-white shadow-lg backdrop-blur-md transition hover:border-amber-400/60 cursor-pointer"
        >
          <div
            className={`flex h-6 w-6 items-center justify-center rounded-lg bg-gradient-to-br ${league.badgeBg}`}
          >
            <Trophy className="h-3.5 w-3.5 text-white" />
          </div>
          <span className="max-w-[88px] truncate font-extrabold">{profile.name}</span>
          <span className="text-slate-600">|</span>
          <span className="font-tactical text-amber-300">{profile.trophies}🏆</span>
          <span className="hidden text-slate-600 sm:inline">|</span>
          <span className="font-tactical hidden items-center gap-0.5 text-amber-200 sm:flex">
            <Coins className="h-3 w-3 text-amber-400" />
            {profile.coins.toLocaleString()}
          </span>
        </button>

        <div className="flex items-center gap-1.5">
          {/* STRICTLY VISIBLE ONLY TO REGISTERED TELEGRAM ADMIN CHAT IDs */}
          {isRegisteredAdmin && (
            <button
              onClick={onOpenAdminPanel}
              title={isFa ? 'تنظیمات مدیریت' : 'Admin Settings'}
              className="flex h-9 items-center gap-1 rounded-xl border border-amber-400/70 bg-amber-500/25 px-2.5 text-xs font-extrabold text-amber-200 transition hover:bg-amber-500/35 cursor-pointer"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-amber-300" />
              <span className="hidden sm:inline">{isFa ? 'مدیریت' : 'Admin'}</span>
            </button>
          )}

          <button
            onClick={onToggleMute}
            title={isFa ? 'صدا' : 'Audio'}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-200 transition hover:bg-slate-800/90 tactical-glass cursor-pointer"
          >
            {muted ? (
              <VolumeX className="h-4 w-4 text-rose-400" />
            ) : (
              <Volume2 className="h-4 w-4 text-emerald-400" />
            )}
          </button>

          <button
            onClick={onToggleLang}
            className="flex h-9 items-center gap-1 rounded-xl px-2.5 text-xs font-bold text-amber-200 transition hover:bg-slate-800/90 tactical-glass cursor-pointer"
          >
            <Globe className="h-3.5 w-3.5 text-amber-400" />
            <span>{isFa ? 'EN' : 'فا'}</span>
          </button>
        </div>
      </header>

      {/* ==================== CATEGORY BODY ==================== */}
      <div className="my-2 flex min-h-0 w-full max-w-xl flex-1 flex-col items-center justify-center overflow-y-auto px-0.5">
        {/* CATEGORY 1: BATTLE */}
        {activeTab === 'battle' && (
          <div className="flex h-full w-full flex-col items-center justify-between py-2 sm:py-4">
            <div className="flex flex-col items-center text-center">
              <h1 className="font-tactical bg-gradient-to-b from-amber-100 via-amber-400 to-orange-600 bg-clip-text text-5xl font-black tracking-tight text-transparent drop-shadow-[0_10px_28px_rgba(249,115,22,0.55)] sm:text-7xl">
                BombRoyal
              </h1>
              <div className="mt-1 inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-slate-950/65 px-3 py-0.5 text-[11px] font-extrabold text-amber-200 backdrop-blur-md">
                <Flame className="h-3 w-3 text-amber-400" />
                <span>{isFa ? 'میدان نبرد اختصاصی bombClub' : 'bombClub Tactical Arena'}</span>
              </div>

              {adminBanner && (
                <div className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-emerald-400/50 bg-emerald-950/80 px-3.5 py-1 text-xs font-extrabold text-emerald-200 shadow-lg backdrop-blur-md">
                  <Megaphone className="h-3.5 w-3.5 text-amber-300" />
                  <span>{adminBanner}</span>
                </div>
              )}
            </div>

            <div className="flex w-full max-w-sm flex-col items-center gap-2.5">
              {/* Compact Active Arena Pill */}
              <button
                onClick={() => switchTab('maps')}
                className="flex items-center gap-2 rounded-full border border-slate-600/60 bg-slate-950/80 px-3.5 py-1 text-xs font-bold text-slate-200 shadow-lg backdrop-blur-md transition hover:border-amber-400/60 cursor-pointer"
              >
                <span className="text-sm">{activeMapDef.emoji}</span>
                <span>{isFa ? activeMapDef.nameFa : activeMapDef.nameEn}</span>
                {!mapLockedForPlayer && (
                  <span className="text-[10px] font-extrabold text-amber-300">
                    {isFa ? 'تغییر' : 'Change'}
                  </span>
                )}
              </button>

              <div className="flex w-full items-center gap-2">
                <button
                  onClick={onStartBattle}
                  className="animate-pulse-glow flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 via-orange-500 to-red-500 py-3.5 text-base font-black text-slate-950 shadow-2xl transition hover:brightness-110 active:scale-[0.98] cursor-pointer sm:text-lg"
                >
                  <Play className="h-5 w-5 fill-slate-950" />
                  <span>{isFa ? 'شروع نبرد' : 'PLAY BATTLE'}</span>
                </button>

                <button
                  onClick={() => onOpenOnlineLobby('ranked')}
                  className="flex items-center justify-center gap-1.5 rounded-2xl border border-sky-400/50 bg-gradient-to-b from-sky-500 to-blue-700 px-4 py-3.5 text-sm font-black text-white shadow-xl transition hover:brightness-110 active:scale-[0.98] cursor-pointer"
                >
                  <Wifi className="h-4 w-4" />
                  <span>{isFa ? 'آنلاین' : 'ONLINE'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* CATEGORY 2: MAPS */}
        {activeTab === 'maps' && (
          <div className="tactical-glass flex w-full flex-col gap-3 rounded-3xl border-amber-400/35 p-4 shadow-2xl sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MapIcon className="h-5 w-5 text-amber-400" />
                <h2 className="text-sm font-black text-white sm:text-base">
                  {isFa ? 'میدان نبرد فعال و سطح رقابت' : 'Active Arena & Difficulty'}
                </h2>
              </div>

              {isRegisteredAdmin && (
                <button
                  onClick={onOpenAdminPanel}
                  className="flex items-center gap-1 rounded-xl border border-amber-400/55 bg-amber-500/20 px-2.5 py-1 text-[11px] font-black text-amber-200 transition hover:bg-amber-500/30 cursor-pointer"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>{isFa ? 'تنظیمات مدیریت' : 'Admin Settings'}</span>
                </button>
              )}
            </div>

            {mapLockedForPlayer ? (
              /* Clean Active Seasonal Arena Card when managed by bombClub */
              <div className="flex items-center gap-3.5 rounded-2xl border-2 border-amber-400/65 bg-amber-500/12 p-3.5 shadow-inner">
                <div className="flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl bg-slate-950/90 text-3xl shadow">
                  {activeMapDef.emoji}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-sm font-black text-amber-200">
                    <span>{isFa ? activeMapDef.nameFa : activeMapDef.nameEn}</span>
                    <Lock className="h-3.5 w-3.5 text-amber-400/80" />
                  </div>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-slate-300">
                    {isFa ? activeMapDef.subtitleFa : activeMapDef.subtitleEn}
                  </p>
                  <p className="mt-1 text-[10px] font-bold text-amber-300/85">
                    {isFa
                      ? 'زمین فصل جاری توسط تیم bombClub فعال شده است.'
                      : 'Current seasonal arena active on bombClub.'}
                  </p>
                </div>
              </div>
            ) : (
              /* Full 9-Map Picker (visible to Registered Admin OR when players are allowed to switch) */
              <div className="grid max-h-[225px] grid-cols-3 gap-1.5 overflow-y-auto pr-0.5 sm:max-h-[260px] sm:gap-2">
                {ALL_MAP_IDS.map((id) => {
                  const m = MAPS[id];
                  const active = mapId === id;
                  return (
                    <button
                      key={id}
                      onClick={() => onSelectMap(id)}
                      className={`relative flex flex-col items-center rounded-2xl border-2 p-2 text-center transition cursor-pointer ${
                        active
                          ? 'border-amber-400 bg-amber-500/20 shadow-md'
                          : 'border-slate-700/80 bg-slate-950/75 hover:border-slate-500'
                      }`}
                    >
                      <span className="text-xl leading-none">{m.emoji}</span>
                      <span className="mt-1 w-full truncate text-[10px] font-black text-white sm:text-[11px]">
                        {isFa ? m.nameFa.replace('مپ ', '') : m.nameEn.split(' ')[0]}
                      </span>
                      <span className="text-[8px] font-bold text-slate-400">
                        {m.threeBridges ? (isFa ? '۳ پل' : '3 Br') : isFa ? '۲ پل' : '2 Br'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Clean Rank Tier Selection */}
            <div className="grid grid-cols-3 gap-1.5">
              {RANKS.map((r) => {
                const active = difficulty === r.id;
                return (
                  <button
                    key={r.id}
                    onClick={() => onSelectDifficulty(r.id)}
                    className={`flex flex-col items-center rounded-xl border py-2 px-1 transition cursor-pointer ${
                      active
                        ? 'border-sky-400 bg-sky-600/35 text-white shadow'
                        : 'border-slate-700/70 bg-slate-950/70 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span className="text-xs font-black">{isFa ? r.fa : r.en}</span>
                    <span className="text-[9px] opacity-80">{isFa ? r.descFa : r.descEn}</span>
                  </button>
                );
              })}
            </div>

            <button
              onClick={onStartBattle}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 via-orange-500 to-red-500 py-3 text-sm font-black text-slate-950 shadow-lg transition hover:brightness-110 active:scale-[0.98] cursor-pointer"
            >
              <Play className="h-4 w-4 fill-slate-950" />
              <span>
                {isFa ? `شروع نبرد در ${activeMapDef.nameFa}` : `PLAY ON ${activeMapDef.nameEn}`}
              </span>
            </button>
          </div>
        )}

        {/* CATEGORY 3: CARDS */}
        {activeTab === 'cards' && (
          <div className="tactical-glass flex w-full flex-col gap-3 rounded-3xl border-amber-400/35 p-4 shadow-2xl sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Layers className="h-5 w-5 text-amber-400" />
                <h2 className="text-base font-black text-white">
                  {isFa ? 'ترکیب ۸ کارت فعال' : 'Active 8-Card Deck'}
                </h2>
              </div>
              <div className="flex items-center gap-2 text-xs font-black">
                <span className="flex items-center gap-1 rounded-lg bg-slate-900/90 px-2 py-1 text-amber-300">
                  <Zap className="h-3.5 w-3.5 fill-amber-400" />
                  {avgEnergy}
                </span>
                <span className="font-tactical flex items-center gap-1 rounded-lg bg-slate-900/90 px-2 py-1 text-amber-200">
                  <Coins className="h-3.5 w-3.5 text-amber-400" />
                  {profile.coins.toLocaleString()}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {profile.deck.map((id, i) => {
                const c = CARDS[id];
                const rm = RARITY_META[c.rarity];
                const lv = profile.cardLevels[id] ?? 1;
                return (
                  <button
                    key={`${id}_${i}`}
                    onClick={() => onOpenDeckBuilder(id)}
                    className={`relative flex flex-col items-center overflow-hidden rounded-2xl border-2 p-1.5 transition hover:scale-105 cursor-pointer card-metallic ${rm.border} ${
                      c.rarity === 'legendary' ? 'legendary-glow' : ''
                    }`}
                  >
                    <span className="font-tactical absolute right-1 top-1 z-10 flex h-4 min-w-[16px] items-center justify-center rounded bg-amber-400 px-1 text-[10px] font-black text-slate-950">
                      {c.cost}
                    </span>
                    <span className="font-tactical absolute left-1 top-1 z-10 rounded bg-slate-950/90 px-1 text-[8px] font-black text-sky-300">
                      Lv.{lv}
                    </span>
                    <div className="h-12 w-12 sm:h-14 sm:w-14">
                      {portraits[id] && (
                        <img
                          src={portraits[id]}
                          alt={c.nameEn}
                          className="h-full w-full object-contain drop-shadow"
                        />
                      )}
                    </div>
                    <span className="mt-0.5 w-full truncate text-center text-[9px] font-extrabold text-white sm:text-[10px]">
                      {isFa ? c.nameFa : c.nameEn}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {DECK_PRESETS.slice(0, 4).map((p) => (
                <button
                  key={p.id}
                  onClick={() => {
                    soundEngine.playDeploy(false);
                    onApplyDeckPreset(p.cards);
                  }}
                  className="rounded-lg border border-slate-700 bg-slate-900/85 px-2 py-1 text-[10px] font-bold text-sky-200 transition hover:border-amber-400/70 hover:text-amber-300 cursor-pointer"
                >
                  {isFa ? p.nameFa : p.nameEn}
                </button>
              ))}
            </div>

            <button
              onClick={() => onOpenDeckBuilder()}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 py-3 text-sm font-black text-slate-950 shadow-lg transition hover:brightness-110 active:scale-[0.98] cursor-pointer"
            >
              <Layers className="h-4 w-4" />
              <span>{isFa ? 'مشاهده و ارتقای همه ۳۰ کارت' : 'OPEN FULL 30-CARD ARMORY'}</span>
            </button>
          </div>
        )}

        {/* CATEGORY 4: ONLINE HUB */}
        {activeTab === 'online' && (
          <div className="tactical-glass flex w-full flex-col gap-3 rounded-3xl border-sky-400/40 p-4 shadow-2xl sm:p-5">
            <div className="flex items-center justify-between rounded-2xl border border-slate-700/70 bg-slate-950/75 px-3.5 py-2.5">
              <div className="flex items-center gap-2.5">
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${league.badgeBg} text-white shadow`}
                >
                  <Trophy className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-sm font-black text-white">{profile.name}</div>
                  <div className="text-[11px] font-bold" style={{ color: league.color }}>
                    {isFa ? league.nameFa : league.nameEn} • {profile.trophies} 🏆
                  </div>
                </div>
              </div>
              <div className="font-tactical flex items-center gap-2 text-xs font-black">
                <span className="text-emerald-400">
                  {profile.wins} {isFa ? 'برد' : 'W'}
                </span>
                <span className="text-slate-600">/</span>
                <span className="text-rose-400">
                  {profile.losses} {isFa ? 'باخت' : 'L'}
                </span>
              </div>
            </div>

            <button
              onClick={() => onOpenOnlineLobby('ranked')}
              className="flex items-center justify-between rounded-2xl border border-amber-400/50 bg-gradient-to-r from-amber-500/20 to-orange-600/20 p-3.5 text-start transition hover:brightness-115 cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-600 text-slate-950 shadow">
                  <Swords className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-sm font-black text-white">
                    {isFa ? 'رقابت رنکد جهانی' : 'Global Ranked Match'}
                  </div>
                  <div className="text-[11px] text-amber-200/85">
                    {isFa ? 'کسب کاپ، صعود در لیگ و جایزه سکه' : 'Earn trophies, climb leagues & win coins'}
                  </div>
                </div>
              </div>
              <ArrowIcon className="h-5 w-5 text-amber-300" />
            </button>

            <button
              onClick={() => onOpenOnlineLobby('p2p')}
              className="flex items-center justify-between rounded-2xl border border-sky-400/50 bg-gradient-to-r from-sky-500/20 to-blue-600/20 p-3.5 text-start transition hover:brightness-115 cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-blue-600 text-white shadow">
                  <Users className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-sm font-black text-white">
                    {isFa ? 'اتاق دوستانه ۱ به ۱ (دعوت تلگرام)' : '1v1 Friend Room (Telegram Invite)'}
                  </div>
                  <div className="text-[11px] text-sky-200/85">
                    {isFa ? 'ساخت کد BC-XXXX و ارسال مستقیم در تلگرام' : 'Create a BC-XXXX room & share in Telegram'}
                  </div>
                </div>
              </div>
              <ArrowIcon className="h-5 w-5 text-sky-300" />
            </button>

            <button
              onClick={() => onOpenOnlineLobby('leaderboard')}
              className="flex items-center justify-between rounded-2xl border border-purple-400/45 bg-gradient-to-r from-purple-500/15 to-pink-600/15 p-3.5 text-start transition hover:brightness-115 cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-purple-500 to-pink-600 text-white shadow">
                  <Crown className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-sm font-black text-white">
                    {isFa ? 'جدول برترین‌های bombClub' : 'bombClub Leaderboard'}
                  </div>
                  <div className="text-[11px] text-purple-200/85">
                    {isFa ? 'مشاهده رتبه فرماندهان برتر' : 'View top ranked commanders'}
                  </div>
                </div>
              </div>
              <ArrowIcon className="h-5 w-5 text-purple-300" />
            </button>
          </div>
        )}

        {/* CATEGORY 5: CLUB, TELEGRAM ACCOUNT & MISSIONS */}
        {activeTab === 'club' && (
          <div className="tactical-glass flex w-full flex-col gap-2.5 rounded-3xl border-emerald-400/35 p-4 shadow-2xl sm:p-5">
            {/* Commander Level & XP */}
            <div className="rounded-2xl border border-slate-700/75 bg-slate-950/80 p-3">
              <div className="flex items-center justify-between text-xs font-black">
                <span className="text-white">
                  {isFa ? `سطح فرماندهی: لول ${cmd.level}` : `Commander Level ${cmd.level}`}
                </span>
                <span className="font-tactical text-sky-300">{cmd.progressPct}% XP</span>
              </div>
              <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-gradient-to-r from-sky-400 to-emerald-400"
                  style={{ width: `${cmd.progressPct}%` }}
                />
              </div>
            </div>

            {/* Telegram Account Status (shown cleanly when connected inside Telegram) */}
            {tgUser && (
              <div className="flex items-center justify-between rounded-2xl border border-sky-400/35 bg-sky-950/35 px-3.5 py-2.5 text-xs">
                <div className="flex items-center gap-2">
                  <Send className="h-4 w-4 text-sky-400" />
                  <div>
                    <div className="font-black text-white">
                      {tgUser.username ? `@${tgUser.username}` : tgUser.displayName}
                    </div>
                    <div className="font-tactical text-[10px] text-sky-300">
                      ID: {tgUser.id}
                    </div>
                  </div>
                </div>
                <button
                  onClick={handleCopyTgId}
                  className="flex items-center gap-1 rounded-lg bg-slate-900/90 px-2.5 py-1 text-[10px] font-bold text-slate-200 hover:bg-slate-800 cursor-pointer"
                >
                  {copiedId ? (
                    <Check className="h-3 w-3 text-emerald-400" />
                  ) : (
                    <Copy className="h-3 w-3 text-sky-300" />
                  )}
                  <span>{copiedId ? (isFa ? 'کپی شد' : 'Copied') : isFa ? 'کپی ID' : 'Copy ID'}</span>
                </button>
              </div>
            )}

            {/* Missions */}
            <button
              onClick={onOpenMissions}
              className="flex items-center justify-between rounded-2xl border border-emerald-400/50 bg-emerald-500/15 p-3 text-start transition hover:bg-emerald-500/25 cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 text-slate-950 shadow">
                  <Target className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2 text-sm font-black text-white">
                    <span>{isFa ? 'مأموریت‌های روزانه' : 'Daily Missions'}</span>
                    {unclaimedMissions > 0 && (
                      <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-black text-white">
                        {unclaimedMissions} {isFa ? 'جایزه!' : 'Ready!'}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-emerald-200/85">
                    {isFa
                      ? `${completedMissions} از ${profile.missions.length} تکمیل‌شده • پاداش سکه طلا`
                      : `${completedMissions}/${profile.missions.length} completed • Earn Gold Coins`}
                  </div>
                </div>
              </div>
              <ArrowIcon className="h-5 w-5 text-emerald-300" />
            </button>

            {/* STRICTLY VISIBLE ONLY TO REGISTERED TELEGRAM ADMIN CHAT IDs */}
            {isRegisteredAdmin && (
              <button
                onClick={onOpenAdminPanel}
                className="flex items-center justify-between rounded-2xl border border-amber-400/55 bg-amber-500/18 p-3 text-start transition hover:bg-amber-500/28 cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-600 text-slate-950 shadow">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-sm font-black text-amber-200">
                      {isFa ? 'تنظیمات مدیریت و تغییر زمین' : 'Admin Arena Settings'}
                    </div>
                    <div className="text-[11px] text-slate-300">
                      {isFa
                        ? 'تعویض مپ‌های فصلی، رویداد انرژی و اعلان عمومی'
                        : 'Switch seasonal maps, event pace & announcements'}
                    </div>
                  </div>
                </div>
                <ArrowIcon className="h-5 w-5 text-amber-300" />
              </button>
            )}

            {/* Club News & Changelog */}
            <button
              onClick={onOpenPatchNotes}
              className="flex items-center justify-between rounded-2xl border border-slate-600/60 bg-slate-900/75 p-3 text-start transition hover:bg-slate-800/85 cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-indigo-600 text-white shadow">
                  <Sparkles className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-sm font-black text-white">
                    {isFa ? 'اخبار و ویژگی‌های جدید' : 'Club News & Features'}
                  </div>
                  <div className="text-[11px] text-slate-300">
                    {isFa
                      ? 'آشنایی با کارت‌های اژدها، مپ‌های فصلی و اتصال تلگرام'
                      : 'Explore Dragons, seasonal arenas & Telegram features'}
                  </div>
                </div>
              </div>
              <ArrowIcon className="h-5 w-5 text-sky-300" />
            </button>
          </div>
        )}
      </div>

      {/* ==================== BOTTOM 5-CATEGORY NAVIGATION DOCK ==================== */}
      <div className="flex w-full max-w-xl flex-col items-center gap-1.5">
        <nav className="tactical-glass grid w-full grid-cols-5 gap-1 rounded-2xl p-1.5 shadow-2xl">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => switchTab(item.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-2 transition cursor-pointer ${
                  active
                    ? 'bg-gradient-to-b from-amber-400 to-orange-500 text-slate-950 shadow-md'
                    : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                }`}
              >
                {item.icon}
                <span className="text-[10px] font-black sm:text-xs">
                  {isFa ? item.fa : item.en}
                </span>
                {item.badge !== undefined && (
                  <span className="font-tactical absolute right-1.5 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-black text-white shadow">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <footer className="text-center text-[10px] font-bold text-slate-400/90 drop-shadow">
          {isFa
            ? '© bombClub — تمامی حقوق این بازی متعلق به bombClub می‌باشد.'
            : '© bombClub — All rights to this game belong exclusively to bombClub.'}
        </footer>
      </div>
    </div>
  );
};
