import React, { useState } from 'react';
import { CheckCircle2, Sparkles, X } from 'lucide-react';
import { TOTAL_UPDATES_COUNT, UPDATE_CATEGORIES } from '../game/patchNotes';
import { Lang } from '../game/types';
import { soundEngine } from '../game/sound';

interface PatchNotesModalProps {
  lang: Lang;
  onClose: () => void;
}

export const PatchNotesModal: React.FC<PatchNotesModalProps> = ({ lang, onClose }) => {
  const isFa = lang === 'fa';
  const [selectedCat, setSelectedCat] = useState<string>('all');

  const visibleCats =
    selectedCat === 'all'
      ? UPDATE_CATEGORIES
      : UPDATE_CATEGORIES.filter((c) => c.id === selectedCat);

  let runningIndex = 1;

  return (
    <div
      dir={isFa ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-2.5 backdrop-blur-md sm:p-4"
    >
      <div className="tactical-glass flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border-amber-400/45 shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-700/75 bg-gradient-to-r from-slate-900 via-amber-950/40 to-slate-900 px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-600 text-slate-950 shadow-lg">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-black text-amber-300 sm:text-lg">
                {isFa ? 'اخبار و ویژگی‌های BombRoyal' : 'BombRoyal Features & News'}
              </h2>
              <p className="text-[11px] text-slate-300">
                {isFa
                  ? 'اتصال تلگرام، اژدهاها و قهرمانان کلاسیک، ۹ مپ فصلی و رقابت آنلاین bombClub'
                  : 'Telegram Mini App, Dragons & Classic Heroes, 9 Seasonal Arenas & Online PvP'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-800 text-slate-200 transition hover:bg-slate-700 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Category Filter Chips */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-800 bg-slate-950/65 px-4 py-2.5">
          <button
            onClick={() => {
              soundEngine.playClick();
              setSelectedCat('all');
            }}
            className={`rounded-xl px-3 py-1 text-xs font-black transition cursor-pointer ${
              selectedCat === 'all'
                ? 'bg-amber-400 text-slate-950 shadow'
                : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
            }`}
          >
            {isFa ? `همه (${TOTAL_UPDATES_COUNT})` : `All (${TOTAL_UPDATES_COUNT})`}
          </button>
          {UPDATE_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              onClick={() => {
                soundEngine.playClick();
                setSelectedCat(cat.id);
              }}
              className={`rounded-xl px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                selectedCat === cat.id
                  ? 'bg-sky-500 text-white shadow'
                  : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {isFa ? cat.titleFa.split('(')[0].trim() : cat.titleEn.split('(')[0].trim()}
            </button>
          ))}
        </div>

        {/* Updates List */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          {visibleCats.map((cat) => {
            const list = isFa ? cat.itemsFa : cat.itemsEn;
            return (
              <div
                key={cat.id}
                className="rounded-2xl border border-slate-700/70 bg-slate-900/80 p-3.5"
              >
                <h3
                  className="mb-2.5 flex items-center gap-2 text-sm font-black"
                  style={{ color: cat.accent }}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: cat.accent }}
                  />
                  <span>{isFa ? cat.titleFa : cat.titleEn}</span>
                </h3>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {list.map((text, idx) => {
                    const num =
                      selectedCat === 'all' ? runningIndex++ : idx + 1;
                    return (
                      <div
                        key={idx}
                        className="flex items-start gap-2 rounded-xl border border-slate-800/80 bg-slate-950/65 px-2.5 py-1.5 text-xs text-slate-200"
                      >
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                        <span className="leading-relaxed">
                          <span className="font-tactical ml-1 font-bold text-amber-400">
                            #{num}
                          </span>{' '}
                          {text}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Copyright Footer */}
        <div className="border-t border-slate-800 bg-slate-950/90 px-4 py-2 text-center text-[11px] font-bold text-slate-400">
          {isFa
            ? '© bombClub — تمامی حقوق این بازی متعلق به bombClub می‌باشد.'
            : '© bombClub — All rights to this game belong exclusively to bombClub.'}
        </div>
      </div>
    </div>
  );
};
