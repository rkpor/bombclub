import React, { useState } from 'react';
import {
  Camera,
  Globe,
  LogOut,
  Map as MapIcon,
  MessageSquare,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Snowflake,
  Star,
  Volume2,
  VolumeX,
  Wifi,
  Zap,
} from 'lucide-react';
import { MAPS } from '../game/maps';
import { CameraMode, EmoteId, HudSnapshot, Lang } from '../game/types';

interface TacticalHudProps {
  hud: HudSnapshot;
  lang: Lang;
  muted: boolean;
  showMinimap: boolean;
  onToggleMinimap: () => void;
  onToggleMute: () => void;
  onToggleLang: () => void;
  onCycleCamera: () => void;
  onTogglePause: () => void;
  onReturnToTitle: () => void;
  onSendEmote: (emote: EmoteId) => void;
}

function formatClock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

const CAMERA_LABELS: Record<CameraMode, { fa: string; en: string }> = {
  dynamic: { fa: 'نمای پویا', en: 'Dynamic' },
  classic: { fa: 'کلاسیک', en: 'Classic' },
  cinematic: { fa: 'سینمایی', en: 'Cinema' },
};

const EMOTE_DATA: Record<EmoteId, { icon: string; fa: string; en: string }> = {
  thumbs_up: { icon: '👍', fa: 'دمت گرم!', en: 'Nice!' },
  fire: { icon: '🔥', fa: 'آتیشی شد!', en: 'On Fire!' },
  bomb: { icon: '💣', fa: 'بوم!', en: 'BOOM!' },
  laugh: { icon: '😂', fa: 'هاها!', en: 'Haha!' },
  gg: { icon: '🏆', fa: 'عالی بود!', en: 'GG!' },
  angry: { icon: '😡', fa: 'حالا ببین!', en: 'Watch out!' },
};

export const TacticalHud: React.FC<TacticalHudProps> = ({
  hud,
  lang,
  muted,
  showMinimap,
  onToggleMinimap,
  onToggleMute,
  onToggleLang,
  onCycleCamera,
  onTogglePause,
  onReturnToTitle,
  onSendEmote,
}) => {
  const [emoteOpen, setEmoteOpen] = useState(false);
  const isFa = lang === 'fa';
  const showCombatHud = hud.phase === 'playing' || hud.phase === 'paused';
  const playerEmote = hud.activeEmotes.find((e) => e.team === 'player');
  const enemyEmote = hud.activeEmotes.find((e) => e.team === 'enemy');

  return (
    <>
      {/* 3D-Projected World HP Bars & Floating Combat Damage Numbers */}
      {showCombatHud && (
        <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
          {/* Floating Combat Popups (-195, +82, ⚡, RAGE) */}
          {hud.floatingTexts.map((ft) => (
            <div
              key={ft.id}
              style={{
                transform: `translate3d(${ft.screenX}px, ${ft.screenY}px, 0) translate(-50%, -100%)`,
                opacity: ft.alpha,
              }}
              className={`font-tactical absolute left-0 top-0 whitespace-nowrap font-black drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)] ${
                ft.tone === 'crit'
                  ? 'text-base text-amber-300'
                  : ft.tone === 'heal'
                  ? 'text-sm text-emerald-300'
                  : ft.tone === 'zap'
                  ? 'text-sm text-cyan-300'
                  : ft.tone === 'rage'
                  ? 'text-sm text-purple-300'
                  : ft.tone === 'freeze'
                  ? 'text-sm text-sky-200'
                  : 'text-xs text-white'
              }`}
            >
              {ft.text}
            </div>
          ))}

          {/* Soldier Unit Health Bars */}
          {hud.units.map(
            (u) =>
              u.visible && (
                <div
                  key={u.id}
                  style={{
                    transform: `translate3d(${u.screenX}px, ${u.screenY}px, 0) translate(-50%, -100%)`,
                  }}
                  className="absolute left-0 top-0 flex flex-col items-center"
                >
                  <div className="mb-0.5 flex items-center gap-0.5">
                    {u.frozen && <Snowflake className="h-3 w-3 text-cyan-300 drop-shadow" />}
                    {u.raged && <Zap className="h-3 w-3 fill-purple-400 text-purple-300 drop-shadow" />}
                  </div>
                  <div
                    className={`overflow-hidden rounded-full border border-black/70 bg-slate-950/80 shadow-md ${
                      u.isBoss ? 'h-2.5 w-14' : 'h-1.5 w-10'
                    }`}
                  >
                    <div
                      className={`h-full transition-all duration-100 ${
                        u.frozen
                          ? 'bg-gradient-to-r from-cyan-300 to-sky-400'
                          : u.raged
                          ? 'bg-gradient-to-r from-purple-400 to-fuchsia-500'
                          : u.team === 'player'
                          ? 'bg-gradient-to-r from-sky-400 to-blue-500'
                          : 'bg-gradient-to-r from-rose-500 to-orange-500'
                      }`}
                      style={{ width: `${Math.max(0, Math.min(100, (u.hp / u.maxHp) * 100))}%` }}
                    />
                  </div>
                </div>
              )
          )}

          {/* Bunker & Command Citadel Health Plates */}
          {hud.towers.map(
            (t) =>
              t.visible && (
                <div
                  key={t.id}
                  style={{
                    transform: `translate3d(${t.screenX}px, ${t.screenY}px, 0) translate(-50%, -100%)`,
                  }}
                  className="absolute left-0 top-0 flex flex-col items-center"
                >
                  <div
                    className={`flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-bold shadow-lg backdrop-blur-sm ${
                      t.frozen
                        ? 'border-cyan-300/80 bg-cyan-950/85 text-cyan-200'
                        : t.raged
                        ? 'border-purple-400/85 bg-purple-950/85 text-purple-200'
                        : t.team === 'player'
                        ? 'border-sky-400/60 bg-slate-950/80 text-sky-200'
                        : 'border-rose-400/60 bg-slate-950/80 text-rose-200'
                    }`}
                  >
                    {t.frozen ? (
                      <Snowflake className="h-2.5 w-2.5 text-cyan-300" />
                    ) : t.raged ? (
                      <Zap className="h-2.5 w-2.5 fill-purple-400 text-purple-300" />
                    ) : (
                      t.kind === 'citadel' && <Shield className="h-2.5 w-2.5 text-amber-400" />
                    )}
                    <span className="font-tactical tabular-nums leading-none">{t.hp}</span>
                  </div>
                  <div
                    className={`mt-0.5 overflow-hidden rounded-full border border-black/80 bg-slate-950/85 shadow-md ${
                      t.kind === 'citadel' ? 'h-2.5 w-20' : 'h-2 w-14'
                    }`}
                  >
                    <div
                      className={`h-full transition-all duration-150 ${
                        t.frozen
                          ? 'bg-gradient-to-r from-cyan-300 to-sky-400'
                          : t.raged
                          ? 'bg-gradient-to-r from-purple-400 to-fuchsia-500'
                          : t.team === 'player'
                          ? 'bg-gradient-to-r from-cyan-400 via-blue-500 to-indigo-500'
                          : 'bg-gradient-to-r from-orange-400 via-red-500 to-rose-600'
                      }`}
                      style={{ width: `${Math.max(0, Math.min(100, (t.hp / t.maxHp) * 100))}%` }}
                    />
                  </div>
                </div>
              )
          )}
        </div>
      )}

      {/* Top Tactical Command Strip */}
      {showCombatHud && (
        <header
          dir="ltr"
          className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-start justify-between px-2.5 pt-2 sm:px-5 sm:pt-3"
        >
          {/* Left: Star Scoreboard + Opponent Badge */}
          <div className="flex flex-col items-start gap-1.5">
            <div className="pointer-events-auto flex items-center gap-2 rounded-2xl px-3 py-1.5 tactical-glass shadow-xl">
              <div className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-sky-400 shadow-[0_0_8px_#38bdf8]" />
                <div className="flex items-center gap-0.5">
                  {[0, 1, 2].map((i) => (
                    <Star
                      key={`p_${i}`}
                      className={`h-4 w-4 transition-all ${
                        i < hud.playerStars
                          ? 'fill-amber-400 text-amber-300 drop-shadow-[0_0_6px_rgba(251,191,36,0.9)]'
                          : 'text-slate-600'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <span className="font-tactical px-1 text-xs font-bold text-slate-400">VS</span>

              <div className="flex items-center gap-1">
                <div className="flex items-center gap-0.5">
                  {[0, 1, 2].map((i) => (
                    <Star
                      key={`e_${i}`}
                      className={`h-4 w-4 transition-all ${
                        i < hud.enemyStars
                          ? 'fill-rose-500 text-rose-400 drop-shadow-[0_0_6px_rgba(244,63,94,0.9)]'
                          : 'text-slate-600'
                      }`}
                    />
                  ))}
                </div>
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500 shadow-[0_0_8px_#f43f5e]" />
              </div>
            </div>

            {hud.opponentInfo && (
              <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-rose-400/35 bg-slate-950/80 px-2.5 py-1 text-[11px] font-bold shadow-lg backdrop-blur-md">
                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                <span className="max-w-[115px] truncate text-white">{hud.opponentInfo.name}</span>
                <span className="font-tactical text-amber-300">{hud.opponentInfo.trophies}🏆</span>
                <span className="font-tactical flex items-center gap-0.5 text-[10px] text-emerald-300">
                  <Wifi className="h-3 w-3" />
                  {hud.opponentInfo.pingMs}ms
                </span>
              </div>
            )}

            {enemyEmote && (
              <div
                key={enemyEmote.id}
                className="animate-emote-pop flex items-center gap-1.5 rounded-2xl border-2 border-rose-400/80 bg-slate-950/90 px-3 py-1.5 text-sm font-black text-white shadow-2xl"
              >
                <span className="text-xl leading-none">{EMOTE_DATA[enemyEmote.emote].icon}</span>
                <span>{isFa ? EMOTE_DATA[enemyEmote.emote].fa : EMOTE_DATA[enemyEmote.emote].en}</span>
              </div>
            )}
          </div>

          {/* Center: Clock + Active Map Pill */}
          <div className="pointer-events-auto flex flex-col items-center">
            <div
              className={`flex items-center gap-2 rounded-2xl px-4 py-1.5 tactical-glass shadow-xl ${
                hud.isOvertime
                  ? 'border-rose-500/70 shadow-rose-500/20'
                  : hud.isDoubleEnergy
                  ? 'border-amber-400/70 shadow-amber-500/20'
                  : ''
              }`}
            >
              <span
                className={`font-tactical text-lg font-bold tabular-nums tracking-wider sm:text-xl ${
                  hud.timeRemaining <= 15
                    ? 'animate-pulse text-rose-400'
                    : hud.isDoubleEnergy
                    ? 'text-amber-300'
                    : 'text-white'
                }`}
              >
                {formatClock(hud.timeRemaining)}
              </span>

              {hud.isDoubleEnergy && (
                <span className="flex items-center gap-0.5 rounded-lg bg-gradient-to-r from-amber-500 to-orange-500 px-1.5 py-0.5 font-tactical text-[11px] font-extrabold text-slate-950 shadow-sm">
                  <Zap className="h-3 w-3 fill-slate-950" />
                  2X
                </span>
              )}
            </div>

            <div className="mt-1 flex items-center gap-1">
              {hud.mapId !== 'normal' && (
                <span className="flex items-center gap-1 rounded-full border border-amber-400/45 bg-slate-950/85 px-2.5 py-0.5 text-[9px] font-black text-amber-200 shadow">
                  <span>{MAPS[hud.mapId].emoji}</span>
                  <span>{isFa ? MAPS[hud.mapId].nameFa : MAPS[hud.mapId].nameEn}</span>
                </span>
              )}
              {hud.isOvertime && (
                <span className="rounded-full bg-rose-600/90 px-2.5 py-0.5 text-[10px] font-extrabold text-white shadow">
                  {isFa ? 'وقت اضافه' : 'SUDDEN DEATH'}
                </span>
              )}
            </div>
          </div>

          {/* Right: Camera / Radar / Audio / Lang / Pause */}
          <div className="flex flex-col items-end gap-1.5">
            <div className="pointer-events-auto flex items-center gap-1">
              <button
                onClick={onCycleCamera}
                title={isFa ? 'تغییر زاویه دوربین' : 'Switch Camera'}
                className="flex items-center gap-1.5 rounded-xl px-2 py-1.5 text-xs font-bold text-sky-200 transition hover:bg-slate-800/90 active:scale-95 tactical-glass cursor-pointer"
              >
                <Camera className="h-3.5 w-3.5 text-sky-400" />
                <span className="hidden sm:inline">{CAMERA_LABELS[hud.cameraMode][lang]}</span>
              </button>

              <button
                onClick={onToggleMinimap}
                title={isFa ? 'مینی‌مپ رادار (M)' : 'Radar Minimap (M)'}
                className={`flex h-8 w-8 items-center justify-center rounded-xl transition active:scale-95 tactical-glass cursor-pointer ${
                  showMinimap ? 'text-emerald-300 border-emerald-400/50' : 'text-slate-400'
                }`}
              >
                <MapIcon className="h-4 w-4" />
              </button>

              <button
                onClick={onToggleMute}
                title={isFa ? 'صدا' : 'Audio'}
                className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-200 transition hover:bg-slate-800/90 active:scale-95 tactical-glass cursor-pointer"
              >
                {muted ? (
                  <VolumeX className="h-4 w-4 text-rose-400" />
                ) : (
                  <Volume2 className="h-4 w-4 text-emerald-400" />
                )}
              </button>

              <button
                onClick={onToggleLang}
                title="FA / EN"
                className="flex h-8 items-center gap-1 rounded-xl px-2 text-[11px] font-bold text-amber-200 transition hover:bg-slate-800/90 active:scale-95 tactical-glass cursor-pointer"
              >
                <Globe className="h-3.5 w-3.5 text-amber-400" />
                <span>{isFa ? 'EN' : 'فا'}</span>
              </button>

              {hud.matchMode !== 'online_p2p' ? (
                <button
                  onClick={onTogglePause}
                  title={isFa ? 'توقف' : 'Pause'}
                  className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-200 transition hover:bg-slate-800/90 active:scale-95 tactical-glass cursor-pointer"
                >
                  {hud.phase === 'paused' ? (
                    <Play className="h-4 w-4 text-amber-400" />
                  ) : (
                    <Pause className="h-4 w-4" />
                  )}
                </button>
              ) : (
                <button
                  onClick={onReturnToTitle}
                  title={isFa ? 'خروج از اتاق آنلاین' : 'Leave Online Room'}
                  className="flex h-8 w-8 items-center justify-center rounded-xl border border-rose-400/45 bg-rose-950/60 text-rose-300 transition hover:bg-rose-900/80 active:scale-95 cursor-pointer"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              )}
            </div>

            <span className="font-tactical rounded-md bg-slate-950/55 px-2 py-0.5 text-[9px] font-bold tracking-wider text-slate-400/90">
              © bombClub
            </span>
          </div>
        </header>
      )}

      {/* Live Battle Emotes (Bottom-Left — safe clear spacing above CardDeck!) */}
      {showCombatHud && (
        <div className="fixed bottom-[162px] left-2.5 z-30 flex flex-col items-start gap-2 sm:bottom-[184px] sm:left-5">
          {playerEmote && (
            <div
              key={playerEmote.id}
              className="animate-emote-pop flex items-center gap-1.5 rounded-2xl border-2 border-sky-400/80 bg-slate-950/90 px-3 py-1.5 text-sm font-black text-white shadow-2xl"
            >
              <span className="text-xl leading-none">{EMOTE_DATA[playerEmote.emote].icon}</span>
              <span>{isFa ? EMOTE_DATA[playerEmote.emote].fa : EMOTE_DATA[playerEmote.emote].en}</span>
            </div>
          )}

          {emoteOpen && (
            <div className="tactical-glass grid grid-cols-3 gap-1.5 rounded-2xl p-2 shadow-2xl">
              {(Object.keys(EMOTE_DATA) as EmoteId[]).map((eid) => (
                <button
                  key={eid}
                  onClick={() => {
                    onSendEmote(eid);
                    setEmoteOpen(false);
                  }}
                  className="flex flex-col items-center rounded-xl bg-slate-800/85 px-2.5 py-1.5 transition hover:scale-110 hover:bg-slate-700 cursor-pointer"
                >
                  <span className="text-lg leading-none">{EMOTE_DATA[eid].icon}</span>
                  <span className="mt-0.5 text-[9px] font-bold text-slate-200">
                    {isFa ? EMOTE_DATA[eid].fa : EMOTE_DATA[eid].en}
                  </span>
                </button>
              ))}
            </div>
          )}

          <button
            onClick={() => setEmoteOpen((o) => !o)}
            title={isFa ? 'ایموجی نبرد' : 'Battle Emotes'}
            className="tactical-glass flex h-10 w-10 items-center justify-center rounded-2xl text-amber-300 shadow-xl transition hover:scale-105 hover:border-amber-400/60 active:scale-95 cursor-pointer"
          >
            <MessageSquare className="h-5 w-5" />
          </button>
        </div>
      )}

      {/* Live Tactical Minimap Radar (Bottom-Right — safe clear spacing above CardDeck!) */}
      {showCombatHud && showMinimap && (
        <div
          dir="ltr"
          className="pointer-events-none fixed bottom-[162px] right-2.5 z-20 hidden overflow-hidden rounded-2xl border border-slate-500/50 bg-slate-950/85 p-1 shadow-2xl backdrop-blur-md sm:bottom-[184px] sm:right-5 sm:block"
        >
          <div className="relative h-28 w-18 overflow-hidden rounded-xl bg-slate-900/90">
            {/* River / Ice / Lava / Cyber Trench */}
            <div
              className={`absolute inset-x-0 top-1/2 h-2.5 -translate-y-1/2 ${MAPS[hud.mapId].radarRiverClass}`}
            />
            {/* Bridges on Radar */}
            <div className="absolute left-[18%] top-1/2 h-3.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-xs bg-amber-400/80" />
            <div className="absolute left-[82%] top-1/2 h-3.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-xs bg-amber-400/80" />
            {MAPS[hud.mapId].threeBridges && (
              <div className="absolute left-1/2 top-1/2 h-3.5 w-2 -translate-x-1/2 -translate-y-1/2 rounded-xs bg-sky-300/90" />
            )}

            {/* Live Soldier & Bunker Radar Blips */}
            {hud.minimapBlips.map((b) => (
              <span
                key={b.id}
                style={{
                  left: `${Math.max(4, Math.min(96, b.nx * 100))}%`,
                  top: `${Math.max(4, Math.min(96, b.nz * 100))}%`,
                }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full ${
                  b.isTower
                    ? b.team === 'player'
                      ? 'h-2.5 w-2.5 border border-white bg-sky-400'
                      : 'h-2.5 w-2.5 border border-white bg-rose-500'
                    : b.isBoss
                    ? b.team === 'player'
                      ? 'h-2 w-2 bg-cyan-300 ring-1 ring-amber-300'
                      : 'h-2 w-2 bg-orange-400 ring-1 ring-white'
                    : b.team === 'player'
                    ? 'h-1.5 w-1.5 bg-sky-400'
                    : 'h-1.5 w-1.5 bg-rose-500'
                }`}
              />
            ))}
          </div>
          <div className="font-tactical mt-0.5 text-center text-[8px] font-bold tracking-wider text-slate-400">
            {isFa ? 'رادار' : 'RADAR'}
          </div>
        </div>
      )}

      {/* Center Dramatic Battle Callout Banner */}
      {showCombatHud && hud.callout && (
        <div
          key={hud.callout.id}
          className="pointer-events-none fixed inset-x-0 top-16 z-30 flex justify-center px-4 sm:top-20"
        >
          <div
            className={`animate-banner-pop rounded-2xl border px-5 py-2 text-center text-sm font-black shadow-2xl backdrop-blur-md sm:text-base ${
              hud.callout.tone === 'gold'
                ? 'border-amber-400/70 bg-gradient-to-r from-amber-950/90 via-amber-900/85 to-orange-950/90 text-amber-200'
                : hud.callout.tone === 'purple'
                ? 'border-purple-400/80 bg-gradient-to-r from-purple-950/90 via-fuchsia-900/85 to-indigo-950/90 text-purple-100'
                : hud.callout.tone === 'orange'
                ? 'border-orange-400/80 bg-gradient-to-r from-orange-950/90 via-red-900/85 to-amber-950/90 text-orange-100'
                : hud.callout.tone === 'red'
                ? 'border-rose-500/80 bg-rose-950/90 text-rose-100'
                : 'border-sky-400/70 bg-slate-900/90 text-sky-200'
            }`}
          >
            {isFa ? hud.callout.textFa : hud.callout.textEn}
          </div>
        </div>
      )}

      {/* Pause Modal Overlay */}
      {hud.phase === 'paused' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm">
          <div className="tactical-glass flex w-full max-w-xs flex-col items-center gap-4 rounded-3xl border-amber-400/30 p-6 text-center shadow-2xl">
            <h2 className="text-2xl font-black text-amber-300">
              {isFa ? 'بازی متوقف شد' : 'BATTLE PAUSED'}
            </h2>
            <div className="flex w-full flex-col gap-2.5">
              <button
                onClick={onTogglePause}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 py-3 font-extrabold text-slate-950 shadow-lg transition hover:brightness-110 active:scale-95 cursor-pointer"
              >
                <Play className="h-5 w-5 fill-slate-950" />
                {isFa ? 'ادامه نبرد' : 'RESUME'}
              </button>
              <button
                onClick={onReturnToTitle}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border border-slate-600/70 bg-slate-800/80 py-2.5 text-sm font-bold text-slate-200 transition hover:bg-slate-700/80 active:scale-95 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                {isFa ? 'برگشت به منو' : 'MAIN MENU'}
              </button>
            </div>
            <p className="text-[10px] font-bold text-slate-400">
              {isFa
                ? '© bombClub — تمامی حقوق این بازی متعلق به bombClub می‌باشد.'
                : '© bombClub — All rights reserved to bombClub.'}
            </p>
          </div>
        </div>
      )}
    </>
  );
};
