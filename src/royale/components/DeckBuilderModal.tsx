import React, { useState } from 'react';
import {
  ArrowUpCircle,
  Check,
  Coins,
  Crosshair,
  Flame,
  Gauge,
  Heart,
  Shield,
  Sparkles,
  Swords,
  X,
  Zap,
} from 'lucide-react';
import {
  ALL_CARDS,
  CARDS,
  CardTypeFilter,
  DECK_PRESETS,
  getAverageDeckCost,
  getCardUpgradeCost,
  getLeveledCardStats,
  matchesCardTypeFilter,
  MAX_CARD_LEVEL,
  RARITY_META,
} from '../game/cards';
import { CardId, CardRarity, Lang } from '../game/types';
import { soundEngine } from '../game/sound';

interface DeckBuilderModalProps {
  lang: Lang;
  deck: CardId[];
  coins: number;
  cardLevels: Record<CardId, number>;
  portraits: Record<CardId, string>;
  initialInspectId?: CardId;
  onChangeDeck: (nextDeck: CardId[]) => void;
  onUpgradeCard: (cardId: CardId) => void;
  onClose: () => void;
}

export const DeckBuilderModal: React.FC<DeckBuilderModalProps> = ({
  lang,
  deck,
  coins,
  cardLevels,
  portraits,
  initialInspectId,
  onChangeDeck,
  onUpgradeCard,
  onClose,
}) => {
  const isFa = lang === 'fa';
  const [inspectId, setInspectId] = useState<CardId>(initialInspectId ?? deck[0] ?? 'megabomb');
  const [pendingAddId, setPendingAddId] = useState<CardId | null>(null);
  const [rarityFilter, setRarityFilter] = useState<'all' | CardRarity>('all');
  const [typeFilter, setTypeFilter] = useState<CardTypeFilter>('all');

  const inspected = CARDS[inspectId];
  const inspectedRarity = RARITY_META[inspected.rarity];
  const inspectedLevel = cardLevels[inspectId] ?? 1;
  const isMaxLevel = inspectedLevel >= MAX_CARD_LEVEL;
  const upgradeCost = getCardUpgradeCost(inspectedLevel);
  const canUpgrade = !isMaxLevel && coins >= upgradeCost;

  const curStats = getLeveledCardStats(inspectId, inspectedLevel);
  const nextStats = getLeveledCardStats(inspectId, Math.min(MAX_CARD_LEVEL, inspectedLevel + 1));

  const inDeck = deck.includes(inspectId);
  const avgCost = getAverageDeckCost(deck);

  const filteredCards = ALL_CARDS.filter((id) => {
    const matchRarity = rarityFilter === 'all' || CARDS[id].rarity === rarityFilter;
    const matchType = matchesCardTypeFilter(id, typeFilter);
    return matchRarity && matchType;
  });

  const handleSelectDeckSlot = (slotIdx: number) => {
    soundEngine.playClick();
    if (pendingAddId) {
      if (deck.includes(pendingAddId)) {
        setPendingAddId(null);
        return;
      }
      const next = [...deck];
      next[slotIdx] = pendingAddId;
      onChangeDeck(next);
      setInspectId(pendingAddId);
      setPendingAddId(null);
      return;
    }
    setInspectId(deck[slotIdx]);
  };

  const handleSelectCollectionCard = (id: CardId) => {
    soundEngine.playClick();
    setInspectId(id);
    if (!deck.includes(id)) {
      setPendingAddId(id);
    } else {
      setPendingAddId(null);
    }
  };

  const handleApplyPreset = (cards: CardId[]) => {
    soundEngine.playDeploy(false);
    onChangeDeck([...cards]);
    setPendingAddId(null);
  };

  return (
    <div
      dir={isFa ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-2.5 backdrop-blur-md sm:p-4"
    >
      <div className="tactical-glass flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border-amber-400/40 shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-700/75 bg-slate-900/85 px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-600 text-slate-950 shadow">
              <Swords className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-black text-amber-300 sm:text-lg">
                {isFa ? 'زرادخانه و ارتقای کارت‌ها (۳۰ کارت)' : 'Armory & Card Upgrades (30 Cards)'}
              </h2>
              <p className="text-[11px] text-slate-400">
                {isFa
                  ? '۸ کارت نبرد خودت رو بچین و با سکه، لول سربازات رو تا سطح ۱۰ ارتقا بده!'
                  : 'Build your 8-card squad deck & upgrade soldiers up to Level 10 with Gold Coins!'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="font-tactical flex items-center gap-1 rounded-xl border border-amber-400/50 bg-amber-500/15 px-3 py-1.5 text-xs font-black text-amber-300">
              <Coins className="h-3.5 w-3.5" />
              <span>{coins.toLocaleString()}</span>
            </div>
            <div className="flex items-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-950/50 px-3 py-1.5 text-xs font-black text-sky-200">
              <Zap className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
              <span className="hidden sm:inline">{isFa ? 'میانگین انرژی:' : 'Avg:'}</span>
              <span className="font-tactical text-amber-300">{avgCost}</span>
            </div>
            <button
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-800 text-slate-200 transition hover:bg-slate-700 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto p-4 lg:grid-cols-12">
          {/* Left: Active 8-Card Deck + Full 20-Card Collection */}
          <div className="flex flex-col gap-4 lg:col-span-8">
            {/* Active 8-Card Deck */}
            <div className="rounded-2xl border border-amber-400/35 bg-slate-900/80 p-3">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-amber-400" />
                  <h3 className="text-xs font-black text-white sm:text-sm">
                    {isFa ? 'ترکیب نبرد فعلی (۸ کارت)' : 'ACTIVE BATTLE DECK (8 CARDS)'}
                  </h3>
                </div>

                <div className="flex flex-wrap items-center gap-1">
                  {DECK_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      onClick={() => handleApplyPreset(preset.cards)}
                      className="rounded-lg border border-slate-600/70 bg-slate-800/90 px-2 py-1 text-[10px] font-bold text-sky-200 transition hover:border-amber-400/70 hover:text-amber-300 cursor-pointer"
                    >
                      {isFa ? preset.nameFa : preset.nameEn}
                    </button>
                  ))}
                </div>
              </div>

              {pendingAddId && (
                <div className="mb-2.5 flex items-center justify-between rounded-xl border border-amber-400/70 bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-200">
                  <span>
                    {isFa
                      ? `روی یکی از ۸ کارت زیر بزن تا «${CARDS[pendingAddId].nameFa}» جاش بشینه:`
                      : `Tap any deck slot below to swap in "${CARDS[pendingAddId].nameEn}":`}
                  </span>
                  <button
                    onClick={() => setPendingAddId(null)}
                    className="rounded-md bg-slate-900/80 px-2 py-0.5 text-[10px] text-slate-300 cursor-pointer"
                  >
                    {isFa ? 'لغو' : 'Cancel'}
                  </button>
                </div>
              )}

              <div className="grid grid-cols-4 gap-2">
                {deck.map((cardId, idx) => {
                  const c = CARDS[cardId];
                  const rm = RARITY_META[c.rarity];
                  const lv = cardLevels[cardId] ?? 1;
                  const isFocused = inspectId === cardId;
                  return (
                    <button
                      key={`${cardId}_${idx}`}
                      onClick={() => handleSelectDeckSlot(idx)}
                      className={`group relative flex flex-col items-center overflow-hidden rounded-2xl border-2 p-1.5 transition cursor-pointer card-metallic ${
                        pendingAddId
                          ? 'animate-pulse border-amber-400 hover:scale-105'
                          : isFocused
                          ? 'scale-[1.03] border-amber-300 shadow-lg'
                          : `${rm.border} hover:scale-[1.03]`
                      } ${c.rarity === 'legendary' ? 'legendary-glow' : ''}`}
                    >
                      <span className="font-tactical absolute right-1 top-1 z-10 flex h-5 min-w-[20px] items-center justify-center rounded-md bg-amber-400 px-1 text-[11px] font-black text-slate-950">
                        {c.cost}
                      </span>
                      <span className="font-tactical absolute left-1 top-1 z-10 rounded-md bg-slate-950/90 px-1 py-0.5 text-[9px] font-black text-sky-300">
                        Lv.{lv}
                      </span>
                      <div className="h-14 w-14 sm:h-16 sm:w-16">
                        {portraits[cardId] && (
                          <img
                            src={portraits[cardId]}
                            alt={c.nameEn}
                            className="h-full w-full object-contain drop-shadow"
                          />
                        )}
                      </div>
                      <span className="mt-0.5 w-full truncate text-center text-[10px] font-extrabold text-white">
                        {isFa ? c.nameFa : c.nameEn}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Full 30-Card Collection Grid with Type + Rarity Filters */}
            <div className="rounded-2xl border border-slate-700/75 bg-slate-900/65 p-3">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-black text-slate-200 sm:text-sm">
                  {isFa ? `کلکسیون BombRoyal (${filteredCards.length} از ۳۰)` : `BOMBROYAL CARDS (${filteredCards.length}/30)`}
                </h3>

                {/* Card Type Filter Chips */}
                <div className="flex flex-wrap items-center gap-1">
                  {(
                    [
                      { id: 'all', fa: 'همه', en: 'All' },
                      { id: 'classic', fa: 'اژدها و کلاسیک', en: 'Dragons & Heroes' },
                      { id: 'troops', fa: 'سرباز و تانک', en: 'Ground' },
                      { id: 'air', fa: 'هوایی', en: 'Air' },
                      { id: 'spells', fa: 'بمب و تاکتیک', en: 'Spells' },
                    ] as Array<{ id: CardTypeFilter; fa: string; en: string }>
                  ).map((tf) => (
                    <button
                      key={tf.id}
                      onClick={() => {
                        soundEngine.playClick();
                        setTypeFilter(tf.id);
                      }}
                      className={`rounded-lg px-2 py-0.5 text-[10px] font-extrabold transition cursor-pointer ${
                        typeFilter === tf.id
                          ? 'bg-sky-500 text-white shadow'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {isFa ? tf.fa : tf.en}
                    </button>
                  ))}
                </div>
              </div>

              {/* Rarity Filter Strip */}
              <div className="mb-2.5 flex flex-wrap items-center gap-1">
                {(['all', 'common', 'rare', 'epic', 'legendary'] as const).map((rf) => (
                  <button
                    key={rf}
                    onClick={() => {
                      soundEngine.playClick();
                      setRarityFilter(rf);
                    }}
                    className={`rounded-lg px-2 py-0.5 text-[10px] font-extrabold transition cursor-pointer ${
                      rarityFilter === rf
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-slate-800/80 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {rf === 'all'
                      ? isFa
                        ? 'همه کمیابی‌ها'
                        : 'All Rarities'
                      : isFa
                      ? RARITY_META[rf].fa
                      : RARITY_META[rf].en}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                {filteredCards.map((id) => {
                  const c = CARDS[id];
                  const rm = RARITY_META[c.rarity];
                  const lv = cardLevels[id] ?? 1;
                  const equipped = deck.includes(id);
                  const selected = inspectId === id;
                  return (
                    <button
                      key={id}
                      onClick={() => handleSelectCollectionCard(id)}
                      className={`relative flex flex-col items-center overflow-hidden rounded-2xl border-2 p-1.5 transition cursor-pointer card-metallic ${
                        selected
                          ? 'scale-[1.03] border-amber-300'
                          : `${rm.border} hover:scale-[1.03]`
                      } ${c.rarity === 'legendary' ? 'legendary-glow' : ''}`}
                    >
                      <span className="font-tactical absolute right-1 top-1 z-10 flex h-5 min-w-[20px] items-center justify-center rounded-md bg-slate-950/90 px-1 text-[11px] font-black text-amber-300">
                        {c.cost}
                      </span>
                      {equipped ? (
                        <span className="absolute left-1 top-1 z-10 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-slate-950">
                          <Check className="h-3 w-3 stroke-[3]" />
                        </span>
                      ) : c.isNew ? (
                        <span className="font-tactical absolute left-1 top-1 z-10 rounded bg-cyan-400 px-1 text-[8px] font-black text-slate-950">
                          NEW
                        </span>
                      ) : null}
                      <div className="h-14 w-14">
                        {portraits[id] && (
                          <img
                            src={portraits[id]}
                            alt={c.nameEn}
                            className="h-full w-full object-contain drop-shadow"
                          />
                        )}
                      </div>
                      <span className="mt-0.5 w-full truncate text-center text-[10px] font-bold text-slate-100">
                        {isFa ? c.nameFa : c.nameEn}
                      </span>
                      <div className="mt-0.5 flex items-center gap-1">
                        <span className={`rounded px-1 text-[8px] font-extrabold text-white ${rm.tagBg}`}>
                          Lv.{lv}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right: Sticky 3D Card Inspector & Level Upgrade Box */}
          <div className="flex flex-col justify-between self-start rounded-2xl border border-slate-700/80 bg-slate-900/90 p-4 lg:sticky lg:top-0 lg:col-span-4">
            <div>
              <div className="relative mb-3 flex flex-col items-center rounded-2xl border border-slate-700/60 bg-slate-950/85 p-4">
                <div
                  className="pointer-events-none absolute inset-0 rounded-2xl opacity-35"
                  style={{
                    background: `radial-gradient(circle at 50% 42%, ${inspected.accentColor} 0%, transparent 72%)`,
                  }}
                />
                <div className="relative z-10 mb-1 flex items-center gap-1.5">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-black text-white shadow ${inspectedRarity.tagBg}`}
                  >
                    {isFa ? inspectedRarity.fa : inspectedRarity.en}
                  </span>
                  <span className="font-tactical rounded-full border border-sky-400/50 bg-sky-950/80 px-2 py-0.5 text-[10px] font-black text-sky-200">
                    {isMaxLevel ? 'MAX Lv.10' : `Lv.${inspectedLevel}`}
                  </span>
                </div>

                <div className="relative z-10 h-28 w-28">
                  {portraits[inspectId] && (
                    <img
                      src={portraits[inspectId]}
                      alt={inspected.nameEn}
                      className="h-full w-full object-contain drop-shadow-[0_12px_18px_rgba(0,0,0,0.85)]"
                    />
                  )}
                </div>

                <h3 className="relative z-10 mt-1 text-lg font-black text-white">
                  {isFa ? inspected.nameFa : inspected.nameEn}
                </h3>
                <span
                  className="relative z-10 mt-0.5 rounded-lg px-2 py-0.5 text-[11px] font-bold text-white"
                  style={{ backgroundColor: inspected.badgeColor }}
                >
                  {isFa ? inspected.roleFa : inspected.roleEn}
                </span>
              </div>

              <p className="mb-3 text-xs leading-relaxed text-slate-300">
                {isFa ? inspected.descFa : inspected.descEn}
              </p>

              {/* Leveled Combat Stats */}
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl border border-slate-700/70 bg-slate-950/75 p-2">
                  <div className="flex items-center gap-1 text-[10px] text-slate-400">
                    <Zap className="h-3 w-3 text-amber-400" />
                    {isFa ? 'انرژی' : 'Cost'}
                  </div>
                  <div className="font-tactical text-base font-black text-amber-300">
                    {inspected.cost}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-700/70 bg-slate-950/75 p-2">
                  <div className="flex items-center gap-1 text-[10px] text-slate-400">
                    <Flame className="h-3 w-3 text-orange-400" />
                    {isFa ? 'آسیب' : 'Damage'}
                  </div>
                  <div className="font-tactical flex items-baseline gap-1 text-base font-black text-orange-300">
                    <span>{curStats.damage}</span>
                    {!isMaxLevel && (
                      <span className="text-[10px] text-emerald-400">
                        +{nextStats.damage - curStats.damage}
                      </span>
                    )}
                  </div>
                </div>

                {!inspected.isSpell && (
                  <div className="rounded-xl border border-slate-700/70 bg-slate-950/75 p-2">
                    <div className="flex items-center gap-1 text-[10px] text-slate-400">
                      <Shield className="h-3 w-3 text-sky-400" />
                      {isFa ? 'جان (HP)' : 'Health'}
                    </div>
                    <div className="font-tactical flex items-baseline gap-1 text-base font-black text-sky-300">
                      <span>{curStats.hp}</span>
                      {!isMaxLevel && (
                        <span className="text-[10px] text-emerald-400">
                          +{nextStats.hp - curStats.hp}
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {inspected.isHealer && (
                  <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/40 p-2">
                    <div className="flex items-center gap-1 text-[10px] text-emerald-300">
                      <Heart className="h-3 w-3 text-emerald-400" />
                      {isFa ? 'درمان' : 'Heal'}
                    </div>
                    <div className="font-tactical text-base font-black text-emerald-300">
                      +{curStats.healAmount}
                    </div>
                  </div>
                )}

                {!inspected.isSpell && (
                  <div className="rounded-xl border border-slate-700/70 bg-slate-950/75 p-2">
                    <div className="flex items-center gap-1 text-[10px] text-slate-400">
                      <Crosshair className="h-3 w-3 text-emerald-400" />
                      {isFa ? 'برد' : 'Range'}
                    </div>
                    <div className="font-tactical text-base font-black text-emerald-300">
                      {inspected.range.toFixed(1)}
                    </div>
                  </div>
                )}

                {(inspected.freezeDuration || inspected.rageDuration) && (
                  <div className="rounded-xl border border-sky-400/40 bg-sky-950/40 p-2">
                    <div className="flex items-center gap-1 text-[10px] text-sky-300">
                      <Gauge className="h-3 w-3 text-sky-300" />
                      {isFa ? 'مدت اثر' : 'Duration'}
                    </div>
                    <div className="font-tactical text-base font-black text-sky-200">
                      {inspected.freezeDuration ?? inspected.rageDuration}s
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Upgrade + Equip Actions */}
            <div className="mt-4 flex flex-col gap-2">
              {isMaxLevel ? (
                <div className="flex items-center justify-center gap-1.5 rounded-2xl border border-amber-400/50 bg-amber-500/15 py-2.5 text-xs font-black text-amber-300">
                  <Sparkles className="h-4 w-4" />
                  <span>{isFa ? 'حداکثر سطح (لول ۱۰ MAX)' : 'MAX LEVEL 10 REACHED'}</span>
                </div>
              ) : (
                <button
                  disabled={!canUpgrade}
                  onClick={() => onUpgradeCard(inspectId)}
                  className={`flex w-full items-center justify-center gap-2 rounded-2xl py-2.5 text-xs font-black shadow-lg transition cursor-pointer ${
                    canUpgrade
                      ? 'bg-gradient-to-r from-emerald-400 to-teal-500 text-slate-950 hover:brightness-110 active:scale-95'
                      : 'border border-slate-700 bg-slate-800/80 text-slate-400 opacity-75 cursor-not-allowed'
                  }`}
                >
                  <ArrowUpCircle className="h-4 w-4" />
                  <span>
                    {isFa
                      ? `ارتقا به لول ${inspectedLevel + 1}`
                      : `UPGRADE TO LV.${inspectedLevel + 1}`}
                  </span>
                  <span className="font-tactical flex items-center gap-0.5 rounded-lg bg-slate-950/30 px-1.5 py-0.5">
                    <Coins className="h-3 w-3" />
                    {upgradeCost}
                  </span>
                </button>
              )}

              {!inDeck ? (
                <button
                  onClick={() => {
                    soundEngine.playClick();
                    setPendingAddId(inspectId);
                  }}
                  className="w-full rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 py-2.5 text-sm font-black text-slate-950 shadow-lg transition hover:brightness-110 cursor-pointer"
                >
                  {isFa ? 'انتخاب برای ترکیب نبرد' : 'EQUIP INTO DECK'}
                </button>
              ) : (
                <div className="flex items-center justify-center gap-1.5 rounded-2xl border border-emerald-500/40 bg-emerald-950/40 py-2 text-xs font-extrabold text-emerald-300">
                  <Check className="h-4 w-4" />
                  <span>{isFa ? 'توی ترکیب فعالت هست' : 'EQUIPPED IN YOUR DECK'}</span>
                </div>
              )}

              <div className="pt-1 text-center text-[10px] font-bold text-slate-500">
                {isFa
                  ? '© bombClub — تمامی حقوق این بازی متعلق به bombClub می‌باشد.'
                  : '© bombClub — All rights to this game belong exclusively to bombClub.'}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
