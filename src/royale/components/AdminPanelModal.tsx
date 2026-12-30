import React, { useState } from 'react';
import {
  Check,
  Lock,
  Megaphone,
  Plus,
  ShieldCheck,
  Trash2,
  Unlock,
  UserPlus,
  X,
  Zap,
} from 'lucide-react';
import { ALL_MAP_IDS, MAPS } from '../game/maps';
import { soundEngine } from '../game/sound';
import {
  addCoAdminChatId,
  getAllRegisteredAdminChatIds,
  isRegisteredTelegramAdmin,
  REGISTERED_ADMIN_CHAT_IDS,
  removeCoAdminChatId,
  TelegramUserInfo,
  triggerTelegramHaptic,
} from '../game/telegram';
import { AdminSettings, Lang, MapId } from '../game/types';

interface AdminPanelModalProps {
  lang: Lang;
  tgUser: TelegramUserInfo | null;
  adminSettings: AdminSettings;
  onUpdateSettings: (next: AdminSettings) => void;
  onClose: () => void;
}

export const AdminPanelModal: React.FC<AdminPanelModalProps> = ({
  lang,
  tgUser,
  adminSettings,
  onUpdateSettings,
  onClose,
}) => {
  const isFa = lang === 'fa';
  const [announceFa, setAnnounceFa] = useState(adminSettings.announcementFa);
  const [announceEn, setAnnounceEn] = useState(adminSettings.announcementEn);
  const [newAdminInput, setNewAdminInput] = useState('');
  const [adminIds, setAdminIds] = useState<number[]>(() => getAllRegisteredAdminChatIds());

  // Hard security guard: Never render settings for anyone whose Telegram Chat ID isn't registered!
  if (!tgUser || !isRegisteredTelegramAdmin(tgUser.id)) {
    return null;
  }

  const handlePickMap = (mapId: MapId) => {
    soundEngine.playDeploy(false);
    triggerTelegramHaptic('selection');
    onUpdateSettings({
      ...adminSettings,
      activeMap: mapId,
    });
  };

  const handleToggleLock = () => {
    soundEngine.playClick();
    triggerTelegramHaptic('light');
    onUpdateSettings({
      ...adminSettings,
      lockPlayerMapSelection: !adminSettings.lockPlayerMapSelection,
    });
  };

  const handleSetEnergyMult = (mult: 1 | 1.25 | 2) => {
    soundEngine.playClick();
    triggerTelegramHaptic('light');
    onUpdateSettings({
      ...adminSettings,
      eventEnergyMultiplier: mult,
    });
  };

  const handleSaveAnnouncement = () => {
    soundEngine.playCoinReward();
    triggerTelegramHaptic('success');
    onUpdateSettings({
      ...adminSettings,
      announcementFa: announceFa.trim(),
      announcementEn: announceEn.trim(),
    });
  };

  const handleAddCoAdmin = () => {
    const num = Number(newAdminInput.replace(/[^0-9]/g, ''));
    if (!Number.isSafeInteger(num) || num <= 0) {
      soundEngine.playError();
      return;
    }
    soundEngine.playUpgrade();
    triggerTelegramHaptic('success');
    setAdminIds(addCoAdminChatId(tgUser.id, num));
    setNewAdminInput('');
  };

  const handleRemoveCoAdmin = (id: number) => {
    soundEngine.playClick();
    setAdminIds(removeCoAdminChatId(tgUser.id, id));
  };

  return (
    <div
      dir={isFa ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-3 backdrop-blur-md"
    >
      <div className="tactical-glass flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border-amber-400/55 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-700/75 bg-gradient-to-r from-slate-900 via-amber-950/45 to-slate-900 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-600 text-slate-950 shadow-lg">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-black text-amber-300">
                {isFa ? 'تنظیمات مدیریت bombClub' : 'bombClub Admin Settings'}
              </h2>
              <p className="font-tactical text-[11px] text-emerald-300">
                {tgUser.displayName} • Chat ID: {tgUser.id}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-800 text-slate-200 hover:bg-slate-700 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4 sm:p-5">
          {/* Admin Map Lock Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-400/45 bg-emerald-950/30 px-4 py-2.5">
            <div className="flex items-center gap-2 text-xs font-black text-emerald-300">
              <ShieldCheck className="h-4 w-4" />
              <span>{isFa ? 'هویت ادمین از طریق چت آیدی تلگرام تایید شد' : 'Verified via Telegram Chat ID'}</span>
            </div>

            <button
              onClick={handleToggleLock}
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-black transition cursor-pointer ${
                adminSettings.lockPlayerMapSelection
                  ? 'border-amber-400/70 bg-amber-500/20 text-amber-200'
                  : 'border-slate-600 bg-slate-800 text-slate-300'
              }`}
            >
              {adminSettings.lockPlayerMapSelection ? (
                <Lock className="h-3.5 w-3.5" />
              ) : (
                <Unlock className="h-3.5 w-3.5" />
              )}
              <span>
                {adminSettings.lockPlayerMapSelection
                  ? isFa
                    ? 'تغییر زمین فقط برای ادمین'
                    : 'Admin-Only Map Lock ON'
                  : isFa
                  ? 'انتخاب آزاد برای بازیکنان'
                  : 'Players Can Switch Maps'}
              </span>
            </button>
          </div>

          {/* All 9 Seasonal & Pro Maps Grid */}
          <div>
            <h3 className="mb-2 text-xs font-black text-amber-200">
              {isFa ? 'تغییر زمین فعال بازی (۱۰ میدان نبرد):' : 'Active Arena Terrain (10 Arenas):'}
            </h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {ALL_MAP_IDS.map((id) => {
                const m = MAPS[id];
                const active = adminSettings.activeMap === id;
                return (
                  <button
                    key={id}
                    onClick={() => handlePickMap(id)}
                    className={`relative flex items-center gap-2.5 rounded-2xl border-2 p-2.5 text-start transition cursor-pointer ${
                      active
                        ? 'border-amber-400 bg-amber-500/20 shadow-lg'
                        : 'border-slate-700/80 bg-slate-900/85 hover:border-slate-500'
                    }`}
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-950/90 text-lg shadow">
                      {m.emoji}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-black text-white">
                        {isFa ? m.nameFa : m.nameEn}
                      </div>
                      <div className="truncate text-[9px] text-slate-300">
                        {m.threeBridges ? (isFa ? '۳ پل' : '3 Bridges') : isFa ? '۲ پل' : '2 Bridges'} •{' '}
                        {Math.round(m.energyMultiplier * 100)}% ⚡
                      </div>
                    </div>
                    {active && (
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-400 text-slate-950">
                        <Check className="h-3.5 w-3.5 stroke-[3]" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Admin Event Speed Multiplier */}
          <div className="rounded-2xl border border-slate-700/80 bg-slate-900/85 p-3">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-black text-sky-200">
              <Zap className="h-4 w-4 text-amber-400" />
              <span>{isFa ? 'رویداد سرعت انرژی:' : 'Event Energy Pace:'}</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {([1, 1.25, 2] as const).map((mult) => {
                const active = adminSettings.eventEnergyMultiplier === mult;
                return (
                  <button
                    key={mult}
                    onClick={() => handleSetEnergyMult(mult)}
                    className={`rounded-xl border py-2 text-xs font-black transition cursor-pointer ${
                      active
                        ? 'border-amber-400 bg-amber-400 text-slate-950 shadow'
                        : 'border-slate-700 bg-slate-950/80 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {mult === 1
                      ? isFa
                        ? 'عادی (1X)'
                        : 'Normal (1X)'
                      : mult === 1.25
                      ? isFa
                        ? 'جشن فصلی (1.25X)'
                        : 'Festival (1.25X)'
                      : isFa
                      ? 'طوفان انرژی (2X)'
                      : 'Turbo Event (2X)'}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Global Announcement Banner */}
          <div className="rounded-2xl border border-slate-700/80 bg-slate-900/85 p-3">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-black text-amber-200">
              <Megaphone className="h-4 w-4 text-amber-400" />
              <span>{isFa ? 'اعلان عمومی روی صفحه اصلی:' : 'Home Screen Announcement:'}</span>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input
                value={announceFa}
                onChange={(e) => setAnnounceFa(e.target.value)}
                placeholder="مثلاً: رویداد عید نوروز bombClub شروع شد!"
                maxLength={80}
                className="rounded-xl border border-slate-600 bg-slate-950/90 px-3 py-2 text-xs text-white outline-none focus:border-amber-400"
              />
              <input
                dir="ltr"
                value={announceEn}
                onChange={(e) => setAnnounceEn(e.target.value)}
                placeholder="e.g. Christmas Event is Live!"
                maxLength={80}
                className="rounded-xl border border-slate-600 bg-slate-950/90 px-3 py-2 text-xs text-white outline-none focus:border-amber-400"
              />
            </div>
            <button
              onClick={handleSaveAnnouncement}
              className="mt-2 rounded-xl bg-sky-500 px-4 py-1.5 text-xs font-black text-slate-950 hover:brightness-110 cursor-pointer"
            >
              {isFa ? 'ذخیره اعلان' : 'Save Banner'}
            </button>
          </div>

          {/* Registered Telegram Admin Chat IDs */}
          <div className="rounded-2xl border border-slate-700/80 bg-slate-900/85 p-3">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-black text-emerald-300">
              <UserPlus className="h-4 w-4" />
              <span>{isFa ? 'چت آیدی‌های مجاز ادمین تلگرام:' : 'Registered Admin Chat IDs:'}</span>
            </div>

            <div className="mb-2 flex flex-wrap gap-1.5">
              {adminIds.map((id) => {
                const isCore = REGISTERED_ADMIN_CHAT_IDS.includes(id);
                return (
                  <span
                    key={id}
                    dir="ltr"
                    className="font-tactical inline-flex items-center gap-1.5 rounded-lg border border-slate-600 bg-slate-950/90 px-2.5 py-1 text-xs font-bold text-amber-200"
                  >
                    <span>{id}</span>
                    {!isCore && id !== tgUser.id && (
                      <button
                        onClick={() => handleRemoveCoAdmin(id)}
                        className="text-rose-400 hover:text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </span>
                );
              })}
            </div>

            <div className="flex gap-2">
              <input
                dir="ltr"
                value={newAdminInput}
                onChange={(e) => setNewAdminInput(e.target.value)}
                placeholder="Chat ID (e.g. 123456789)"
                className="font-tactical flex-1 rounded-xl border border-slate-600 bg-slate-950/90 px-3 py-1.5 text-xs text-white outline-none focus:border-emerald-400"
              />
              <button
                onClick={handleAddCoAdmin}
                className="flex items-center gap-1 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-black text-slate-950 hover:brightness-110 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{isFa ? 'ثبت ادمین' : 'Add'}</span>
              </button>
            </div>
          </div>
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
