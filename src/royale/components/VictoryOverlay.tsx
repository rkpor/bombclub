import React from 'react';
import { Coins, Flame, Home, RotateCcw, Star, Swords, Target, Trophy } from 'lucide-react';
import { MAPS } from '../game/maps';
import { HudSnapshot, Lang } from '../game/types';

interface VictoryOverlayProps {
  hud: HudSnapshot;
  lang: Lang;
  trophyDelta: number | null;
  coinsEarned: number;
  currentTrophies: number;
  onRematch: () => void;
  onMainMenu: () => void;
}

export const VictoryOverlay: React.FC<VictoryOverlayProps> = ({
  hud,
  lang,
  trophyDelta,
  coinsEarned,
  currentTrophies,
  onRematch,
  onMainMenu,
}) => {
  if (hud.phase !== 'victory' && hud.phase !== 'defeat' && hud.phase !== 'draw') return null;

  const isFa = lang === 'fa';
  const isWin = hud.phase === 'victory';
  const isDraw = hud.phase === 'draw';

  return (
    <div
      dir={isFa ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-md"
    >
      <div
        className={`tactical-glass flex max-h-[92vh] w-full max-w-md flex-col items-center overflow-y-auto rounded-3xl border-2 p-5 text-center shadow-2xl sm:p-6 ${
          isWin
            ? 'border-amber-400/70 shadow-amber-500/25'
            : isDraw
            ? 'border-sky-400/60 shadow-sky-500/20'
            : 'border-rose-500/60 shadow-rose-500/20'
        }`}
      >
        {/* Top Trophy / Emblem */}
        <div
          className={`mb-2 flex h-14 w-14 items-center justify-center rounded-2xl shadow-lg ${
            isWin
              ? 'bg-gradient-to-br from-amber-300 to-orange-600 text-slate-950'
              : isDraw
              ? 'bg-gradient-to-br from-sky-400 to-blue-700 text-white'
              : 'bg-gradient-to-br from-rose-500 to-red-800 text-white'
          }`}
        >
          <Trophy className="h-8 w-8" />
        </div>

        <h2
          className={`text-3xl font-black tracking-tight ${
            isWin
              ? 'bg-gradient-to-b from-amber-100 via-amber-300 to-orange-500 bg-clip-text text-transparent'
              : isDraw
              ? 'text-sky-300'
              : 'text-rose-400'
          }`}
        >
          {isWin
            ? isFa
              ? 'پیروزی باشکوه!'
              : 'VICTORY!'
            : isDraw
            ? isFa
              ? 'نبرد مساوی!'
              : 'TACTICAL DRAW!'
            : isFa
            ? 'شکست در نبرد!'
            : 'DEFEAT!'}
        </h2>

        {/* Earned Rewards Strip: Gold Coins + Online Trophies */}
        <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
          {coinsEarned > 0 && (
            <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/60 bg-amber-500/20 px-3 py-1 text-xs font-black text-amber-200">
              <Coins className="h-3.5 w-3.5 text-amber-300" />
              <span className="font-tactical">+{coinsEarned}</span>
              <span>{isFa ? 'سکه طلا' : 'Coins'}</span>
            </div>
          )}

          {trophyDelta !== null && (
            <div
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-black ${
                trophyDelta > 0
                  ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                  : trophyDelta < 0
                  ? 'border-rose-400/60 bg-rose-500/20 text-rose-200'
                  : 'border-sky-400/60 bg-sky-500/20 text-sky-200'
              }`}
            >
              <Trophy className="h-3.5 w-3.5 text-amber-300" />
              <span className="font-tactical">
                {trophyDelta > 0 ? `+${trophyDelta}` : trophyDelta}
              </span>
              <span className="text-slate-300">•</span>
              <span className="font-tactical text-amber-300">{currentTrophies} 🏆</span>
            </div>
          )}
        </div>

        {/* Animated 3-Star Score Row */}
        <div dir="ltr" className="my-4 flex items-center justify-center gap-3">
          {[0, 1, 2].map((i) => {
            const earned = i < hud.stats.playerStars;
            return (
              <div
                key={i}
                style={{ animationDelay: `${i * 150}ms` }}
                className={`${earned ? 'animate-star-pop' : ''} ${i === 1 ? '-translate-y-2' : ''}`}
              >
                <Star
                  className={`h-11 w-11 ${
                    earned
                      ? 'fill-amber-400 text-amber-200 drop-shadow-[0_0_14px_rgba(251,191,36,0.9)]'
                      : 'fill-slate-900/60 text-slate-700'
                  }`}
                />
              </div>
            );
          })}
        </div>

        <div dir="ltr" className="mb-3 flex items-center gap-3 text-sm font-black">
          <span className="rounded-lg bg-sky-500/20 px-3 py-1 text-sky-300">
            {isFa ? 'شما' : 'YOU'}: {hud.stats.playerStars} ★
          </span>
          <span className="text-slate-500">VS</span>
          <span className="rounded-lg bg-rose-500/20 px-3 py-1 text-rose-300">
            {hud.opponentInfo ? hud.opponentInfo.name : isFa ? 'فرمانده رقیب' : 'Rival'}:{' '}
            {hud.stats.enemyStars} ★
          </span>
        </div>

        <span className="mb-3 rounded-full border border-slate-700 bg-slate-900/80 px-3 py-0.5 text-[10px] font-bold text-slate-300">
          {MAPS[hud.stats.mapId].emoji}{' '}
          {isFa ? MAPS[hud.stats.mapId].nameFa : MAPS[hud.stats.mapId].nameEn}
        </span>

        {/* Combat Telemetry Grid */}
        <div className="mb-5 grid w-full grid-cols-2 gap-2 text-xs">
          <div className="flex items-center justify-between rounded-xl border border-slate-700/70 bg-slate-900/80 px-3 py-2">
            <span className="flex items-center gap-1.5 text-slate-400">
              <Target className="h-3.5 w-3.5 text-amber-400" />
              {isFa ? 'خسارت کل' : 'Damage'}
            </span>
            <span className="font-tactical font-bold text-white">
              {hud.stats.damageDealt.toLocaleString()}
            </span>
          </div>
          <div className="flex items-center justify-between rounded-xl border border-slate-700/70 bg-slate-900/80 px-3 py-2">
            <span className="flex items-center gap-1.5 text-slate-400">
              <Swords className="h-3.5 w-3.5 text-sky-400" />
              {isFa ? 'سرباز اعزامی' : 'Deployed'}
            </span>
            <span className="font-tactical font-bold text-white">{hud.stats.unitsDeployed}</span>
          </div>
          <div className="flex items-center justify-between rounded-xl border border-slate-700/70 bg-slate-900/80 px-3 py-2">
            <span className="flex items-center gap-1.5 text-slate-400">
              <Flame className="h-3.5 w-3.5 text-orange-400" />
              {isFa ? 'بمب و موشک' : 'Airstrikes'}
            </span>
            <span className="font-tactical font-bold text-white">{hud.stats.bombsDropped}</span>
          </div>
          <div className="flex items-center justify-between rounded-xl border border-slate-700/70 bg-slate-900/80 px-3 py-2">
            <span className="flex items-center gap-1.5 text-slate-400">
              <Star className="h-3.5 w-3.5 text-emerald-400" />
              {isFa ? 'دشمن منهدم' : 'Eliminated'}
            </span>
            <span className="font-tactical font-bold text-white">
              {hud.stats.enemyUnitsDefeated}
            </span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex w-full gap-2.5">
          <button
            onClick={onRematch}
            className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 via-orange-500 to-red-500 py-3 font-black text-slate-950 shadow-lg transition hover:brightness-110 active:scale-95 cursor-pointer"
          >
            <RotateCcw className="h-5 w-5" />
            {/* v102: برچسب صادقانه — در رنک‌دار تمرینی، حریف بعدی چلنجر ربات است */}
            <span>
              {hud.matchMode === 'online_ranked'
                ? isFa ? 'چلنجر تمرینی جدید' : 'NEW PRACTICE BOT'
                : isFa ? 'نبرد دوباره' : 'REMATCH'}
            </span>
          </button>

          <button
            onClick={onMainMenu}
            className="flex items-center justify-center gap-1.5 rounded-2xl border border-slate-600/70 bg-slate-800/85 px-4 py-3 text-sm font-bold text-slate-200 transition hover:bg-slate-700 active:scale-95 cursor-pointer"
          >
            <Home className="h-4 w-4" />
            <span>{isFa ? 'منو' : 'MENU'}</span>
          </button>
        </div>

        <p className="mt-3 text-[10px] font-bold text-slate-500">
          {isFa
            ? '© bombClub — تمامی حقوق این بازی متعلق به bombClub می‌باشد'
            : '© bombClub — All rights reserved to bombClub'}
        </p>
      </div>
    </div>
  );
};
