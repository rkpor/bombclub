import React from 'react';
import { Flame, Crosshair, Zap } from 'lucide-react';
import { CARDS, RARITY_META } from '../game/cards';
import { CardId, HudSnapshot, Lang } from '../game/types';

interface CardDeckProps {
  hud: HudSnapshot;
  lang: Lang;
  portraits: Record<CardId, string>;
  selectedIndex: number | null;
  draggingIndex: number | null;
  onCardPointerDown: (index: number, e: React.PointerEvent) => void;
}

function countBadgeLabel(count: number): string {
  return `×${count.toLocaleString('fa-IR')}`;
}

export const CardDeck: React.FC<CardDeckProps> = ({
  hud,
  lang,
  portraits,
  selectedIndex,
  draggingIndex,
  onCardPointerDown,
}) => {
  if (hud.phase !== 'playing' && hud.phase !== 'paused') return null;

  const isFa = lang === 'fa';
  const energyFloor = Math.floor(hud.playerEnergy);
  const energyPct = Math.min(100, (hud.playerEnergy / hud.maxEnergy) * 100);
  const nextDef = CARDS[hud.nextCard];
  const activeCardId =
    draggingIndex !== null
      ? hud.hand[draggingIndex]
      : selectedIndex !== null
      ? hud.hand[selectedIndex]
      : null;
  const activeCardDef = activeCardId ? CARDS[activeCardId] : null;

  return (
    <div
      dir="ltr"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex flex-col items-center px-2 pb-2.5 sm:px-4 sm:pb-3.5"
    >
      {/* Compact Selected-Card Contextual Hint Pill */}
      {activeCardDef && (
        <div
          dir={isFa ? 'rtl' : 'ltr'}
          className="mb-1.5 flex items-center gap-2 rounded-full border border-sky-400/40 bg-slate-950/85 px-3.5 py-1 text-xs font-bold text-sky-100 shadow-lg backdrop-blur-md"
        >
          {activeCardDef.deployAnywhere ? (
            <Crosshair className="h-3.5 w-3.5 text-amber-400" />
          ) : (
            <Flame className="h-3.5 w-3.5 text-sky-400" />
          )}
          <span>{isFa ? activeCardDef.nameFa : activeCardDef.nameEn}</span>
          <span className="text-slate-400">•</span>
          <span className="text-amber-300">
            {activeCardDef.deployAnywhere
              ? isFa
                ? 'هر جای نقشه بخوای می‌تونی بزنی!'
                : 'Target anywhere on the arena!'
              : isFa
              ? 'روی محدوده سبز رها کن یا کلیک بزن'
              : 'Drop or tap inside the green zone'}
          </span>
        </div>
      )}

      {/* Main Command Tray */}
      <div className="pointer-events-auto flex w-full max-w-[540px] flex-col gap-2 rounded-3xl p-2 sm:p-2.5 tactical-glass shadow-[0_14px_40px_rgba(0,0,0,0.75)]">
        {/* Cards Row: 4 Active Cards + Next Card Preview */}
        <div className="flex items-end justify-center gap-1.5 sm:gap-2.5">
          {/* Next Card Mini Preview */}
          <div className="hidden flex-col items-center sm:flex">
            <span className="mb-1 text-[9px] font-extrabold uppercase tracking-widest text-slate-400">
              {isFa ? 'بعدی' : 'NEXT'}
            </span>
            <div className="relative h-16 w-13 overflow-hidden rounded-xl border border-slate-600/60 bg-slate-900/90 opacity-85 shadow-inner">
              {portraits[hud.nextCard] && (
                <img
                  src={portraits[hud.nextCard]}
                  alt={nextDef.nameEn}
                  draggable={false}
                  className="h-full w-full object-contain p-0.5"
                />
              )}
              <div className="font-tactical absolute right-0.5 top-0.5 flex h-4 w-4 items-center justify-center rounded-md bg-slate-950/90 text-[10px] font-bold text-amber-300">
                {nextDef.cost}
              </div>
            </div>
          </div>

          {/* 4 Interactive Battle Cards */}
          {hud.hand.map((cardId, idx) => {
            const card = CARDS[cardId];
            const rarity = RARITY_META[card.rarity];
            const cardLv = hud.cardLevels[cardId] ?? 1;
            const canAfford = hud.playerEnergy >= card.cost;
            const isSelected = selectedIndex === idx;
            const isDragging = draggingIndex === idx;
            const chargeFraction = Math.min(1, hud.playerEnergy / card.cost);

            return (
              <button
                key={`${cardId}_${idx}`}
                type="button"
                onPointerDown={(e) => onCardPointerDown(idx, e)}
                className={`group relative flex h-[94px] w-[72px] flex-col overflow-hidden rounded-2xl border-2 text-left transition-all duration-150 sm:h-[116px] sm:w-[96px] card-metallic cursor-pointer ${
                  isDragging
                    ? 'scale-95 border-amber-400 opacity-55'
                    : isSelected
                    ? '-translate-y-2.5 scale-105 border-amber-400 shadow-[0_0_24px_rgba(251,191,36,0.65)]'
                    : canAfford
                    ? `${rarity.border} hover:-translate-y-1.5 hover:shadow-[0_10px_22px_rgba(56,189,248,0.3)] ${
                        card.rarity === 'legendary' ? 'legendary-glow' : ''
                      }`
                    : 'border-slate-800/90 opacity-75'
                }`}
              >
                {/* Radial Studio Accent Backdrop behind 3D Soldier Portrait */}
                <div
                  className="absolute inset-0 opacity-30 transition-opacity group-hover:opacity-45"
                  style={{
                    background: `radial-gradient(circle at 50% 38%, ${card.accentColor} 0%, transparent 72%)`,
                  }}
                />

                {/* 3D Studio Rendered Soldier Portrait */}
                <div className="relative flex flex-1 items-center justify-center overflow-hidden pt-1">
                  {portraits[cardId] ? (
                    <img
                      src={portraits[cardId]}
                      alt={card.nameEn}
                      draggable={false}
                      className={`h-[68px] w-[68px] object-contain drop-shadow-[0_6px_8px_rgba(0,0,0,0.7)] transition-transform duration-150 sm:h-[84px] sm:w-[84px] ${
                        canAfford ? 'group-hover:scale-110' : 'grayscale-[45%]'
                      }`}
                    />
                  ) : (
                    <span className="text-lg font-black text-white">{card.nameEn[0]}</span>
                  )}
                </div>

                {/* Card Bottom Nameplate */}
                <div
                  dir={isFa ? 'rtl' : 'ltr'}
                  className="relative z-10 w-full bg-slate-950/90 px-1 py-1 text-center backdrop-blur-xs"
                >
                  <div className="truncate text-[10px] font-extrabold leading-tight text-slate-100 sm:text-[11px]">
                    {isFa ? card.nameFa : card.nameEn}
                  </div>
                </div>

                {/* Energy Cost Badge (Top-Right) */}
                <div
                  className={`font-tactical absolute right-1 top-1 z-20 flex h-5 min-w-[20px] items-center justify-center rounded-lg border px-1 text-xs font-extrabold shadow-md sm:h-6 sm:min-w-[24px] sm:text-sm ${
                    canAfford
                      ? 'border-amber-300/80 bg-gradient-to-b from-amber-400 to-orange-600 text-slate-950'
                      : 'border-slate-600 bg-slate-900/95 text-slate-400'
                  }`}
                >
                  {card.cost}
                </div>

                {/* Squad Count / Special Trait Tag (Top-Left) */}
                {(() => {
                  let label: string | null = null;
                  if (card.isDragon) label = 'اژدها';
                  else if (card.id === 'diamond_golem') label = 'غول سنگی';
                  else if (card.freezeDuration) label = 'یخی';
                  else if (card.rageDuration) label = 'خشم';
                  else if (card.isTankVehicle) label = 'زرهی';
                  else if (card.shieldPulseRadius) label = 'سپردار';
                  else if (card.isHealer) label = 'پزشک';
                  else if (card.isClassicPro) label = 'سلطنتی';
                  else if (card.isSpell) label = 'هوایی';
                  else if (card.chainCount) label = 'برق‌زن';
                  else if (card.count > 1) label = countBadgeLabel(card.count);
                  else if (card.isFlying) label = 'پرواز';
                  if (!label) return null;
                  return (
                    <div
                      dir="rtl"
                      className="absolute left-1 top-1 z-20 rounded-md px-1.5 py-0.5 text-[8px] font-extrabold leading-tight text-white shadow sm:text-[9px]"
                      style={{ backgroundColor: card.badgeColor }}
                    >
                      {label}
                    </div>
                  );
                })()}

                {/* Card Level Pill */}
                {cardLv > 1 && (
                  <span className="font-tactical absolute bottom-6 right-1 z-10 rounded bg-slate-950/85 px-1 text-[8px] font-black text-sky-300">
                    Lv.{cardLv}
                  </span>
                )}

                {/* Keyboard Shortcut Hint */}
                <span className="font-tactical absolute bottom-6 left-1.5 z-10 hidden text-[9px] font-bold text-slate-400/70 sm:block">
                  {idx + 1}
                </span>

                {/* Translucent Recharging Overlay when not enough energy */}
                {!canAfford && (
                  <div
                    className="pointer-events-none absolute inset-x-0 top-0 z-10 bg-slate-950/65 transition-all duration-100"
                    style={{ height: `${Math.max(0, (1 - chargeFraction) * 100)}%` }}
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Segmented Tactical Energy Bar (0 to 10) */}
        <div className="flex items-center gap-2 px-1">
          <div
            className={`font-tactical flex h-7 w-9 shrink-0 items-center justify-center gap-0.5 rounded-xl border text-sm font-black shadow-inner transition-transform ${
              energyFloor >= hud.maxEnergy ? 'scale-105 animate-pulse' : ''
            } ${
              hud.isDoubleEnergy
                ? 'border-amber-300 bg-gradient-to-b from-amber-400 to-orange-600 text-slate-950'
                : 'border-sky-400/70 bg-gradient-to-b from-sky-500 to-blue-700 text-white'
            }`}
          >
            <Zap className="h-3.5 w-3.5 fill-current" />
            <span className="tabular-nums">{energyFloor}</span>
          </div>

          <div className="relative h-5 flex-1 overflow-hidden rounded-xl border border-slate-600/80 bg-slate-950/90 shadow-inner">
            {/* Liquid Glowing Energy Fill */}
            <div
              className={`h-full transition-[width] duration-75 animate-energy-shimmer ${
                hud.isDoubleEnergy
                  ? 'bg-gradient-to-r from-amber-500 via-yellow-300 to-orange-500'
                  : 'bg-gradient-to-r from-blue-600 via-sky-400 to-cyan-300'
              }`}
              style={{ width: `${energyPct}%` }}
            />

            {/* Crisp 10-Segment Tactical Dividers */}
            <div className="pointer-events-none absolute inset-0 grid grid-cols-10">
              {Array.from({ length: 10 }).map((_, i) => (
                <div
                  key={i}
                  className="border-r border-slate-950/55 last:border-r-0"
                />
              ))}
            </div>
          </div>

          <span className="font-tactical hidden w-8 text-right text-[11px] font-bold text-slate-400 sm:inline">
            /10
          </span>
        </div>
      </div>
    </div>
  );
};
