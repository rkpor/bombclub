import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  Flame,
  Globe,
  Loader2,
  Radio,
  Send,
  Shield,
  Swords,
  Trophy,
  UserCheck,
  Users,
  Wifi,
  X,
} from 'lucide-react';
import { CardId, Lang, MapId, OnlineOpponentInfo, PlayerProfile } from '../game/types';
import { ALL_MAP_IDS, MAPS } from '../game/maps';
import { OnlineConnStatus } from '../game/network';
import {
  getGlobalLeaderboard,
  getLeagueForTrophies,
  matchOnlineChallenger,
} from '../game/profile';
import { soundEngine } from '../game/sound';
import { shareRoomToTelegram } from '../game/telegram';

export type OnlineLobbyTab = 'ranked' | 'p2p' | 'leaderboard';

interface OnlineLobbyModalProps {
  lang: Lang;
  profile: PlayerProfile;
  mapId: MapId;
  mapLockedByAdmin?: boolean;
  initialTab?: OnlineLobbyTab;
  p2pStatus: OnlineConnStatus;
  p2pRoomCode: string;
  p2pErrorMsg: string;
  onSelectMap: (map: MapId) => void;
  onUpdateName: (name: string) => void;
  onStartRankedMatch: (opponent: OnlineOpponentInfo, enemyDeck: CardId[]) => void;
  onCreateP2pRoom: () => void;
  onRankedSearch?: () => void;
  onJoinP2pRoom: (code: string) => void;
  onCancelP2p: () => void;
  onClose: () => void;
}

export const OnlineLobbyModal: React.FC<OnlineLobbyModalProps> = ({
  lang,
  profile,
  mapId,
  mapLockedByAdmin = false,
  initialTab = 'ranked',
  p2pStatus,
  p2pRoomCode,
  p2pErrorMsg,
  onSelectMap,
  onUpdateName,
  onStartRankedMatch,
  onCreateP2pRoom,
  onRankedSearch,
  onJoinP2pRoom,
  onCancelP2p,
  onClose,
}) => {
  const isFa = lang === 'fa';
  const [tab, setTab] = useState<OnlineLobbyTab>(initialTab);
  const [nameInput, setNameInput] = useState(profile.name);
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);

  // Ranked Matchmaking Radar state — v102: قاعدهٔ ۶۰ ثانیه + پیشنهاد آگاهانهٔ ربات
  const [searching, setSearching] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [botOffer, setBotOffer] = useState(false);
  const [foundMatch, setFoundMatch] = useState<{
    opponent: OnlineOpponentInfo;
    deck: CardId[];
  } | null>(null);
  const deadlineRef = useRef(0);

  const league = getLeagueForTrophies(profile.trophies);
  const leaderboard = getGlobalLeaderboard(profile);

  /* v102 فیکس «حریف ربات نیاد»: جستجوی واقعی تا ۶۰ ثانیه ادامه دارد و هیچ چلنجر رباتی
     بی‌اجازه وارد نمی‌شود. با پایان مهلت، پنل پیشنهاد باز می‌شود: بازی با ربات /
     ادامهٔ جستجو / لغو. فقط با انتخاب خود بازیکن مسابقهٔ تمرینی شروع می‌شود. */
  useEffect(() => {
    if (!searching) return;
    deadlineRef.current = Date.now() + 60_000;
    setElapsed(0);
    const iv = window.setInterval(() => {
      const left = deadlineRef.current - Date.now();
      setElapsed(Math.max(0, Math.floor((60_000 - Math.max(0, left)) / 1000)));
      if (left <= 0) {
        window.clearInterval(iv);
        setSearching(false);
        setBotOffer(true);
      }
    }, 250);
    return () => window.clearInterval(iv);
  }, [searching]);

  useEffect(() => {
    if (!foundMatch) return;
    const t2 = window.setTimeout(() => {
      onStartRankedMatch(foundMatch.opponent, foundMatch.deck);
    }, 1500);
    return () => window.clearTimeout(t2);
  }, [foundMatch, onStartRankedMatch]);

  const startSearch = () => {
    soundEngine.playDeploy(false);
    setBotOffer(false);
    setFoundMatch(null);
    setSearching(true);
    onRankedSearch?.();
  };
  const cancelSearch = () => {
    soundEngine.playClick();
    onCancelP2p();
    setSearching(false);
    setBotOffer(false);
    setFoundMatch(null);
  };
  /* قبول آگاهانهٔ پیشنهاد ربات — فقط با انتخاب خود بازیکن */
  const acceptBotMatch = () => {
    soundEngine.playMatchFound();
    const matched = matchOnlineChallenger(profile.trophies);
    setBotOffer(false);
    setFoundMatch(matched);
  };

  const handleSaveName = () => {
    const trimmed = nameInput.trim();
    if (trimmed) {
      soundEngine.playClick();
      onUpdateName(trimmed);
    }
  };

  const handleCopyCode = () => {
    if (!p2pRoomCode) return;
    navigator.clipboard?.writeText(p2pRoomCode).catch(() => {});
    soundEngine.playClick();
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      dir={isFa ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-2.5 backdrop-blur-md sm:p-4"
    >
      <div className="tactical-glass flex max-h-[93vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border-sky-400/40 shadow-[0_20px_60px_rgba(0,0,0,0.85)]">
        {/* Top Online Server Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-700/75 bg-gradient-to-r from-slate-900 via-sky-950/60 to-slate-900 px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-400 to-blue-700 text-white shadow-lg">
              <Globe className="h-5 w-5" />
            </div>
            <div>
              <h2 className="flex items-center gap-2 text-base font-black text-white sm:text-lg">
                <span>{isFa ? 'بخش آنلاین حرفه‌ای bombClub' : 'bombClub Online Arena'}</span>
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/50 bg-emerald-500/20 px-2 py-0.5 text-[10px] font-extrabold text-emerald-300">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                  {isFa ? 'سرور فعال' : 'ONLINE'}
                </span>
              </h2>
              <p className="text-[11px] text-sky-200/80">
                {isFa
                  ? 'نبرد ۱به۱ واقعی — اتاق بساز و کد را برای حریف بفرست'
                  : 'Real 1v1 battles — create a room and share the code with your rival'}
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              onCancelP2p();
              onClose();
            }}
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-800/90 text-slate-200 transition hover:bg-slate-700 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="grid grid-cols-3 gap-1.5 border-b border-slate-800 bg-slate-950/60 p-2">
          <button
            onClick={() => {
              soundEngine.playClick();
              setSearching(false);
              setBotOffer(false);
              setFoundMatch(null);
              setTab('ranked');
            }}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-black transition cursor-pointer sm:text-sm ${
              tab === 'ranked'
                ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 shadow-md'
                : 'text-slate-300 hover:bg-slate-800/70'
            }`}
          >
            <Swords className="h-4 w-4" />
            <span>{isFa ? 'رقابت رنکد جهانی' : 'Ranked Match'}</span>
          </button>

          <button
            onClick={() => {
              soundEngine.playClick();
              setSearching(false);
              setBotOffer(false);
              setFoundMatch(null);
              setTab('p2p');
            }}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-black transition cursor-pointer sm:text-sm ${
              tab === 'p2p'
                ? 'bg-gradient-to-r from-sky-400 to-blue-600 text-white shadow-md'
                : 'text-slate-300 hover:bg-slate-800/70'
            }`}
          >
            <Users className="h-4 w-4" />
            <span>{isFa ? 'اتاق آنلاین 1v1' : '1v1 Friend Room'}</span>
          </button>

          <button
            onClick={() => {
              soundEngine.playClick();
              setSearching(false);
              setBotOffer(false);
              setFoundMatch(null);
              setTab('leaderboard');
            }}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-black transition cursor-pointer sm:text-sm ${
              tab === 'leaderboard'
                ? 'bg-gradient-to-r from-purple-500 to-pink-600 text-white shadow-md'
                : 'text-slate-300 hover:bg-slate-800/70'
            }`}
          >
            <Crown className="h-4 w-4" />
            <span>{isFa ? 'برترین‌ها' : 'Leaderboard'}</span>
          </button>
        </div>

        {/* Compact Active Map Bar inside Online Arena (Admin-Controlled or Selectable) */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 bg-slate-900/70 px-4 py-2 text-xs">
          <span className="font-extrabold text-slate-300">
            {isFa ? 'زمین نبرد آنلاین:' : 'Online Arena:'}{' '}
            <span className="text-amber-300">
              {MAPS[mapId].emoji} {isFa ? MAPS[mapId].nameFa : MAPS[mapId].nameEn}
            </span>
          </span>
          {mapLockedByAdmin ? (
            <span className="rounded-lg border border-amber-400/35 bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-200">
              {isFa ? 'میدان فصل جاری bombClub' : 'Active Season Arena'}
            </span>
          ) : (
            <div className="flex flex-wrap items-center gap-1">
              {ALL_MAP_IDS.map((id) => (
                <button
                  key={id}
                  onClick={() => onSelectMap(id)}
                  title={isFa ? MAPS[id].nameFa : MAPS[id].nameEn}
                  className={`rounded-lg px-2 py-0.5 text-[11px] font-black transition cursor-pointer ${
                    mapId === id
                      ? 'bg-amber-400 text-slate-950 shadow'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {MAPS[id].emoji}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {/* TAB 1: RANKED ONLINE MATCH */}
          {tab === 'ranked' && (
            <div className="flex flex-col gap-4">
              {/* Commander Online Profile Card */}
              <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-700/80 bg-slate-900/85 p-4 sm:flex-row sm:items-center">
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${league.badgeBg} text-white shadow-lg`}
                  >
                    <Trophy className="h-7 w-7 drop-shadow" />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <input
                        value={nameInput}
                        onChange={(e) => setNameInput(e.target.value)}
                        onBlur={handleSaveName}
                        maxLength={18}
                        className="w-36 rounded-lg border border-slate-600/80 bg-slate-950/90 px-2.5 py-1 text-sm font-black text-white outline-none focus:border-amber-400"
                      />
                      <button
                        onClick={handleSaveName}
                        className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-800 text-emerald-400 hover:bg-slate-700 cursor-pointer"
                        title={isFa ? 'ثبت نام' : 'Save Name'}
                      >
                        <UserCheck className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-xs font-bold">
                      <span style={{ color: league.color }}>
                        {isFa ? league.nameFa : league.nameEn}
                      </span>
                      <span className="text-slate-600">•</span>
                      <span className="font-tactical text-amber-300">{profile.trophies} 🏆</span>
                    </div>
                  </div>
                </div>

                {/* Commander Online Stats */}
                <div className="flex items-center gap-2 text-center text-xs">
                  <div className="rounded-xl border border-slate-700/70 bg-slate-950/80 px-3 py-1.5">
                    <div className="text-[10px] text-slate-400">{isFa ? 'برد' : 'Wins'}</div>
                    <div className="font-tactical font-black text-emerald-400">{profile.wins}</div>
                  </div>
                  <div className="rounded-xl border border-slate-700/70 bg-slate-950/80 px-3 py-1.5">
                    <div className="text-[10px] text-slate-400">{isFa ? 'باخت' : 'Losses'}</div>
                    <div className="font-tactical font-black text-rose-400">{profile.losses}</div>
                  </div>
                  <div className="rounded-xl border border-slate-700/70 bg-slate-950/80 px-3 py-1.5">
                    <div className="text-[10px] text-slate-400">{isFa ? 'رشته برد' : 'Streak'}</div>
                    <div className="font-tactical flex items-center justify-center gap-0.5 font-black text-amber-400">
                      <Flame className="h-3 w-3" />
                      {profile.streak}
                    </div>
                  </div>
                </div>
              </div>

              {/* Live Matchmaking Radar / Bot Offer / Found Match Screen */}
              {searching || botOffer || foundMatch ? (
                <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-sky-400/50 bg-slate-950/90 p-6 text-center shadow-inner">
                  {searching && !foundMatch ? (
                    <>
                      <div className="relative flex h-24 w-24 items-center justify-center">
                        <div className="animate-radar-spin absolute inset-0 rounded-full border-2 border-dashed border-sky-400/70" />
                        <div className="absolute inset-3 animate-ping rounded-full bg-sky-400/20" />
                        <Radio className="h-9 w-9 text-sky-300" />
                      </div>
                      <h3 className="text-lg font-black text-sky-200">
                        {isFa ? 'در حال جستجوی حریف آنلاین هم‌سطح...' : 'SEARCHING ONLINE OPPONENT...'}
                      </h3>
                      <p className="font-tactical text-xs text-sky-300/90" data-testid="royale-search-elapsed">
                        {isFa ? `ثانیهٔ جستجو: ${elapsed} / ۶۰` : `SEARCHING… ${elapsed}s / 60s`}
                      </p>
                      <p className="text-xs text-slate-400">
                        {isFa
                          ? 'حریف ربات خودکار نمی‌آید — بعد از یک دقیقه جستجو، انتخاب با شماست'
                          : 'No auto bots — after one minute of searching the choice is yours'}
                      </p>
                      <button
                        onClick={cancelSearch}
                        className="mt-1 rounded-xl border border-rose-500/60 bg-rose-950/50 px-4 py-1.5 text-xs font-bold text-rose-300 hover:bg-rose-900/60 cursor-pointer"
                      >
                        {isFa ? 'لغو جستجو' : 'Cancel Search'}
                      </button>
                    </>
                  ) : botOffer && !foundMatch ? (
                    <div className="flex flex-col items-center gap-3" data-testid="royale-search-offer">
                      <span className="rounded-full bg-amber-500/20 px-3 py-1 text-xs font-black text-amber-300">
                        {isFa ? 'حریف آنلاین پیدا نشد' : 'NO ONLINE OPPONENT FOUND'}
                      </span>
                      <h3 className="text-lg font-black text-amber-200">
                        {isFa ? 'می‌خواهید با چلنجر ربات مسابقه بدید؟' : 'Practice against a bot challenger?'}
                      </h3>
                      <p className="max-w-sm text-xs leading-relaxed text-slate-400">
                        {isFa
                          ? `بیش از ${elapsed} ثانیه جستجو شد و حریف واقعی هم‌اکنون در صف نیست. می‌توانید یک مسابقهٔ تمرینی رنک‌دار با چلنجر ربات بازی کنید یا جستجو را ادامه بدهید.`
                          : `We searched for over ${elapsed}s and no real opponent is in the queue right now. You can play a ranked practice match against a bot challenger, or keep searching.`}
                      </p>
                      <div className="mt-1 flex w-full max-w-sm flex-col gap-2">
                        <button
                          onClick={acceptBotMatch}
                          data-testid="royale-offer-bot"
                          className="flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 via-orange-500 to-red-500 py-3 text-sm font-black text-slate-950 shadow-lg transition hover:brightness-110 active:scale-[0.98] cursor-pointer"
                        >
                          <Swords className="h-4 w-4" />
                          {isFa ? 'بازی تمرینی با ربات' : 'Practice with a bot'}
                        </button>
                        <button
                          onClick={startSearch}
                          data-testid="royale-offer-keep"
                          className="rounded-2xl border border-sky-400/50 bg-sky-950/60 py-2.5 text-xs font-black text-sky-300 hover:bg-sky-900/60 cursor-pointer"
                        >
                          {isFa ? 'ادامهٔ جستجوی آنلاین' : 'Keep searching online'}
                        </button>
                        <button
                          onClick={cancelSearch}
                          data-testid="royale-offer-cancel"
                          className="rounded-xl border border-rose-500/50 bg-rose-950/40 py-2 text-xs font-bold text-rose-300 hover:bg-rose-900/50 cursor-pointer"
                        >
                          {isFa ? 'لغو' : 'Cancel'}
                        </button>
                      </div>
                    </div>
                  ) : foundMatch ? (
                    <>
                      <span className="rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-black text-emerald-300">
                        {isFa ? 'چلنجر تمرینی آماده است' : 'PRACTICE CHALLENGER READY'}
                      </span>
                      <div dir="ltr" className="my-2 flex items-center gap-4">
                        <div className="rounded-2xl border border-sky-400/60 bg-sky-950/50 px-4 py-2.5">
                          <div className="text-sm font-black text-white">{profile.name}</div>
                          <div className="font-tactical text-xs text-amber-300">{profile.trophies} 🏆</div>
                        </div>
                        <span className="font-tactical text-xl font-black text-amber-400">VS</span>
                        <div className="rounded-2xl border border-rose-400/60 bg-rose-950/50 px-4 py-2.5">
                          <div className="text-sm font-black text-white">{foundMatch.opponent.name}</div>
                          <div className="font-tactical text-xs text-amber-300">
                            {foundMatch.opponent.trophies} 🏆
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 text-xs font-bold text-sky-300">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>{isFa ? 'در حال ورود به میدان نبرد...' : 'Entering Battlefield...'}</span>
                      </div>
                    </>
                  ) : null}
                </div>
              ) : (
                <div className="flex flex-col items-center gap-3 rounded-3xl border border-amber-400/35 bg-gradient-to-b from-slate-900/90 to-slate-950/90 p-5 text-center">
                  <div className="flex items-center gap-3 text-xs font-bold text-slate-300">
                    <span className="flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2.5 py-1 text-emerald-300">
                      <Wifi className="h-3.5 w-3.5" /> 28ms
                    </span>
                    <span className="rounded-lg bg-amber-500/15 px-2.5 py-1 text-amber-300">
                      {isFa ? 'جایزه برد: +۳۰ کاپ 🏆' : 'Win Reward: +30 🏆'}
                    </span>
                    <span className="rounded-lg bg-sky-500/15 px-2.5 py-1 text-sky-300">
                      {isFa ? 'ایموجی زنده فعال' : 'Live Battle Emotes'}
                    </span>
                  </div>

                  <button
                    onClick={startSearch}
                    className="animate-pulse-glow mt-1 flex w-full max-w-sm items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-amber-400 via-orange-500 to-red-500 py-3.5 text-base font-black text-slate-950 shadow-xl transition hover:brightness-110 active:scale-[0.98] cursor-pointer"
                  >
                    <Swords className="h-5 w-5" />
                    <span>{isFa ? 'پیدا کردن حریف آنلاین (رنکد)' : 'FIND ONLINE RANKED MATCH'}</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: REAL ONLINE 1V1 PRIVATE ROOM (WebRTC P2P + Cross-Tab Sync!) */}
          {tab === 'p2p' && (
            <div className="flex flex-col gap-4">
              <div className="rounded-2xl border border-sky-400/35 bg-sky-950/30 p-3.5 text-xs leading-relaxed text-sky-100">
                <div className="mb-1 flex items-center gap-1.5 font-black text-sky-300">
                  <Shield className="h-4 w-4" />
                  <span>{isFa ? 'نبرد واقعی دو نفره آنلاین (P2P مستقیم)' : 'Real 1v1 Live Multiplayer Room (WebRTC P2P)'}</span>
                </div>
                {isFa
                  ? 'یک اتاق آنلاین بسازید و کد اتاق را برای دوستتان بفرستید (حتی در موبایل یا مرورگر دیگر یا تب دوم همین مرورگر!) تا به‌صورت زنده ۱ به ۱ نبرد کنید.'
                  : 'Create an online room and share the Room Code with a friend (on another device or even a second browser tab!) for a real live 1v1 duel.'}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {/* Create Room Panel */}
                <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-700/80 bg-slate-900/90 p-4">
                  <div>
                    <h3 className="text-sm font-black text-amber-300">
                      {isFa ? '۱. ساخت اتاق آنلاین جدید' : '1. Create Online Room'}
                    </h3>
                    <p className="mt-1 text-[11px] text-slate-400">
                      {isFa
                        ? 'کد اختصاصی دریافت کنید و منتظر پیوستن دوست خود بمانید.'
                        : 'Generate a live invite code and wait for your rival to join.'}
                    </p>
                  </div>

                  {p2pStatus === 'waiting' || p2pStatus === 'creating' ? (
                    <div className="flex flex-col items-center gap-2 rounded-2xl border border-amber-400/50 bg-slate-950/90 p-3 text-center">
                      <span className="text-[10px] font-bold text-slate-400">
                        {isFa ? 'کد اتاق آنلاین شما:' : 'YOUR ROOM CODE:'}
                      </span>
                      <div className="flex items-center gap-2">
                        <span
                          dir="ltr"
                          className="font-tactical text-2xl font-black tracking-widest text-amber-300"
                        >
                          {p2pRoomCode || '...'}
                        </span>
                        <button
                          onClick={handleCopyCode}
                          className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-800 text-sky-300 hover:bg-slate-700 cursor-pointer"
                        >
                          {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
                        </button>
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-sky-300">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>{isFa ? 'در انتظار پیوستن دوستت...' : 'Waiting for friend...'}</span>
                      </div>
                      <div className="mt-1 flex w-full gap-1.5">
                        <button
                          onClick={() => {
                            soundEngine.playClick();
                            if (p2pRoomCode) shareRoomToTelegram(p2pRoomCode, lang);
                          }}
                          className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-sky-500 px-3 py-1.5 text-[11px] font-black text-slate-950 transition hover:brightness-110 cursor-pointer"
                        >
                          <Send className="h-3.5 w-3.5" />
                          <span>{isFa ? 'دعوت در تلگرام' : 'Share in Telegram'}</span>
                        </button>
                        <button
                          onClick={onCancelP2p}
                          className="rounded-xl bg-slate-800 px-3 py-1.5 text-[11px] font-bold text-rose-300 hover:bg-slate-700 cursor-pointer"
                        >
                          {isFa ? 'بستن' : 'Close'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      onClick={() => {
                        soundEngine.playClick();
                        onCreateP2pRoom();
                      }}
                      className="w-full rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 py-2.5 text-sm font-black text-slate-950 shadow-md transition hover:brightness-110 cursor-pointer"
                    >
                      {isFa ? 'ساخت اتاق و دریافت کد' : 'CREATE ROOM CODE'}
                    </button>
                  )}
                </div>

                {/* Join Room Panel */}
                <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-700/80 bg-slate-900/90 p-4">
                  <div>
                    <h3 className="text-sm font-black text-sky-300">
                      {isFa ? '۲. پیوستن به اتاق دوست' : '2. Join Friend Room'}
                    </h3>
                    <p className="mt-1 text-[11px] text-slate-400">
                      {isFa
                        ? 'کد اتاق مانند BC-4829 را وارد کنید تا مستقیم وارد نبرد شوید.'
                        : 'Enter a Room Code like BC-4829 to connect directly.'}
                    </p>
                  </div>

                  <div className="flex flex-col gap-2">
                    <input
                      dir="ltr"
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && joinCode.trim() && p2pStatus !== 'connecting') {
                          soundEngine.playClick();
                          onJoinP2pRoom(joinCode);
                        }
                      }}
                      placeholder="BC-1234"
                      maxLength={9}
                      className="font-tactical w-full rounded-xl border border-slate-600 bg-slate-950/90 px-3 py-2.5 text-center text-lg font-black tracking-widest text-white uppercase outline-none focus:border-sky-400"
                    />
                    <button
                      disabled={!joinCode.trim() || p2pStatus === 'connecting'}
                      onClick={() => {
                        soundEngine.playClick();
                        onJoinP2pRoom(joinCode);
                      }}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 py-2.5 text-sm font-black text-white shadow-md transition hover:brightness-110 disabled:opacity-50 cursor-pointer"
                    >
                      {p2pStatus === 'connecting' ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>{isFa ? 'در حال اتصال...' : 'Connecting...'}</span>
                        </>
                      ) : (
                        <span>{isFa ? 'ورود به اتاق نبرد' : 'JOIN BATTLE ROOM'}</span>
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {p2pStatus === 'error' && (
                <div className="rounded-xl border border-rose-500/50 bg-rose-950/60 px-3.5 py-2 text-center text-xs font-bold text-rose-200">
                  {p2pErrorMsg === 'connection_failed'
                    ? isFa
                      ? 'اتصال به اتاق برقرار نشد. اینترنت را بررسی کنید و دوباره تلاش کنید.'
                      : 'Could not connect to room. Check your connection and retry.'
                    : isFa
                    ? 'اتاق پیدا نشد یا میزبان آفلاین است. کد اتاق را بررسی کنید و دوباره امتحان کنید.'
                    : 'Room not found or host is offline. Double-check the Room Code and try again.'}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: bombClub GLOBAL LEADERBOARD */}
          {tab === 'leaderboard' && (
            <div className="flex flex-col gap-2">
              {leaderboard.map((row) => (
                <div
                  key={`${row.name}_${row.rank}`}
                  className={`flex items-center justify-between rounded-2xl border px-3.5 py-2.5 ${
                    row.isYou
                      ? 'border-amber-400/75 bg-amber-500/15 shadow-md'
                      : 'border-slate-700/70 bg-slate-900/80'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`font-tactical flex h-7 w-7 items-center justify-center rounded-lg text-xs font-black ${
                        row.rank === 1
                          ? 'bg-amber-400 text-slate-950'
                          : row.rank === 2
                          ? 'bg-slate-300 text-slate-950'
                          : row.rank === 3
                          ? 'bg-orange-500 text-slate-950'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      #{row.rank}
                    </span>
                    <div>
                      <div className="flex items-center gap-1.5 text-sm font-black text-white">
                        <span>{row.name}</span>
                        {row.isYou && (
                          <span className="rounded-md bg-amber-400 px-1.5 py-0.5 text-[9px] font-black text-slate-950">
                            {isFa ? 'شما' : 'YOU'}
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] font-bold text-slate-400">{row.clan}</div>
                    </div>
                  </div>

                  <div className="font-tactical flex items-center gap-1 text-sm font-black text-amber-300">
                    <span>{row.trophies}</span>
                    <Trophy className="h-3.5 w-3.5 text-amber-400" />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer Copyright Ownership Bar */}
        <div className="border-t border-slate-800 bg-slate-950/90 px-4 py-2 text-center text-[11px] font-bold text-slate-400">
          {isFa
            ? '© bombClub — تمامی حقوق این بازی متعلق به bombClub می‌باشد'
            : '© bombClub — All rights reserved to bombClub'}
        </div>
      </div>
    </div>
  );
};
