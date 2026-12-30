import React from 'react';
import { Award, CheckCircle2, Coins, RefreshCw, Target, X } from 'lucide-react';
import { DailyMission, Lang } from '../game/types';

interface MissionsModalProps {
  lang: Lang;
  coins: number;
  missions: DailyMission[];
  onClaimMission: (missionId: string) => void;
  onRefreshMissions: () => void;
  onClose: () => void;
}

export const MissionsModal: React.FC<MissionsModalProps> = ({
  lang,
  coins,
  missions,
  onClaimMission,
  onRefreshMissions,
  onClose,
}) => {
  const isFa = lang === 'fa';
  const allClaimed = missions.every((m) => m.claimed);

  return (
    <div
      dir={isFa ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-3 backdrop-blur-md"
    >
      <div className="tactical-glass flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border-emerald-400/45 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-700/75 bg-gradient-to-r from-slate-900 via-emerald-950/40 to-slate-900 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 text-slate-950 shadow">
              <Target className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-black text-emerald-300">
                {isFa ? 'مأموریت‌های روزانه bombClub' : 'bombClub Daily Missions'}
              </h2>
              <p className="text-[11px] text-slate-300">
                {isFa
                  ? 'مأموریت‌ها را کامل کن و سکه طلا برای ارتقای کارت‌ها بگیر!'
                  : 'Complete combat goals to earn Gold Coins for card upgrades!'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="font-tactical flex items-center gap-1 rounded-xl border border-amber-400/45 bg-amber-500/15 px-2.5 py-1 text-xs font-black text-amber-300">
              <Coins className="h-3.5 w-3.5" />
              {coins.toLocaleString()}
            </span>
            <button
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-800 text-slate-200 hover:bg-slate-700 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Mission List */}
        <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
          {missions.map((m) => {
            const pct = Math.min(100, Math.round((m.progress / m.target) * 100));
            const ready = m.progress >= m.target && !m.claimed;
            return (
              <div
                key={m.id}
                className={`rounded-2xl border p-3.5 transition ${
                  ready
                    ? 'border-amber-400/80 bg-amber-500/10 shadow-md'
                    : m.claimed
                    ? 'border-emerald-500/35 bg-emerald-950/20 opacity-75'
                    : 'border-slate-700/75 bg-slate-900/80'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-black text-white">
                      {isFa ? m.titleFa : m.titleEn}
                    </h3>
                    <div className="mt-1.5 flex items-center gap-2">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-950">
                        <div
                          className={`h-full transition-all duration-300 ${
                            ready || m.claimed
                              ? 'bg-gradient-to-r from-emerald-400 to-amber-400'
                              : 'bg-gradient-to-r from-sky-500 to-cyan-400'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="font-tactical text-[11px] font-bold text-slate-300">
                        {m.progress}/{m.target}
                      </span>
                    </div>
                  </div>

                  {m.claimed ? (
                    <span className="flex items-center gap-1 rounded-xl bg-emerald-500/20 px-3 py-1.5 text-xs font-extrabold text-emerald-300">
                      <CheckCircle2 className="h-4 w-4" />
                      {isFa ? 'دریافت شد' : 'Claimed'}
                    </span>
                  ) : ready ? (
                    <button
                      onClick={() => onClaimMission(m.id)}
                      className="flex items-center gap-1 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-3.5 py-2 text-xs font-black text-slate-950 shadow-lg transition hover:brightness-110 active:scale-95 cursor-pointer"
                    >
                      <Award className="h-4 w-4" />
                      <span>+{m.rewardCoins}</span>
                    </button>
                  ) : (
                    <span className="font-tactical flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-950/80 px-2.5 py-1.5 text-xs font-black text-amber-300">
                      <Coins className="h-3.5 w-3.5" />
                      +{m.rewardCoins}
                    </span>
                  )}
                </div>
              </div>
            );
          })}

          {allClaimed && (
            <button
              onClick={onRefreshMissions}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 py-3 text-sm font-black text-slate-950 shadow-lg transition hover:brightness-110 cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" />
              <span>{isFa ? 'دریافت سری جدید مأموریت‌ها' : 'LOAD NEW MISSIONS'}</span>
            </button>
          )}
        </div>

        {/* Copyright */}
        <div className="border-t border-slate-800 bg-slate-950/90 px-4 py-2 text-center text-[11px] font-bold text-slate-400">
          {isFa
            ? '© bombClub — تمامی حقوق این بازی متعلق به bombClub می‌باشد.'
            : '© bombClub — All rights to this game belong exclusively to bombClub.'}
        </div>
      </div>
    </div>
  );
};
