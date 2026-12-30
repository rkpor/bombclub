import React, { useEffect, useState } from 'react';
import {
  Volume2,
  VolumeX,
  Trophy,
  RotateCcw,
  Bot,
  Crosshair,
  X,
  Globe,
  Wifi,
  Users,
  Loader2,
  Copy,
  Check,
  Hash,
} from 'lucide-react';
import {
  ATTACKING_FORMATIONS,
  BALL_STYLE_LIST,
  DEFENSIVE_FORMATIONS,
  getTeamDisplayName,
  parsePuckStyle,
  PREMIUM_TEAMS,
  REGULAR_TEAMS,
  STADIUM_LIST,
  STADIUMS,
} from './teamsAndFormations';
import { OnlineStatusSnapshot } from './onlineClient';
import {
  Difficulty,
  FormationId,
  MatchSettings,
  MatchStats,
  PlayerSide,
  PreGameFlowStage,
  PuckStyleId,
  StadiumId,
} from './types';
import {
  BallPreviewIcon,
  FormationMiniPitch,
  PuckCanvasIcon,
  StadiumPreviewThumb,
} from './Avatars';

/**
 * 1. SINGLE CLEAN ENTRY PROMPT + REAL CLOUD SERVER MATCHMAKING
 */
interface EntryPromptModalProps {
  stage: PreGameFlowStage;
  goalsToWin: 2 | 3 | 5;
  onlineStatus: OnlineStatusSnapshot;
  activeRoomCode: string;
  /** v53: ثانیهٔ باقی‌مانده تا پایان جستجوی واقعی (null = بدون مهلت — اتاق دوستانه) */
  fillCountdown?: number | null;
  /** v102: ثانیهٔ گذشته از شروع جستجوی واقعی */
  searchElapsed?: number;
  /** v102: پایان مهلت جستجو — پنل پیشنهاد آگاهانهٔ ربات */
  botOffer?: boolean;
  /** v102: قبول آگاهانهٔ بازی با ربات */
  onAcceptBot?: () => void;
  /** v102: ادامهٔ جستجوی آنلاین (چرخهٔ بعدی ۶۰ ثانیه) */
  onKeepSearching?: () => void;
  onSelectGoals: (g: 2 | 3 | 5) => void;
  onStartVsAI: () => void;
  onStartOnlineAutoSearch: () => void;
  onJoinOrCreateRoomCode: (code: string) => void;
  onCancelOnlineSearch: () => void;
}

export const EntryPromptModal: React.FC<EntryPromptModalProps> = ({
  stage,
  goalsToWin,
  onlineStatus,
  activeRoomCode,
  fillCountdown = null,
  searchElapsed = 0,
  botOffer = false,
  onAcceptBot,
  onKeepSearching,
  onSelectGoals,
  onStartVsAI,
  onStartOnlineAutoSearch,
  onJoinOrCreateRoomCode,
  onCancelOnlineSearch,
}) => {
  const [roomInput, setRoomInput] = useState('');
  const [copied, setCopied] = useState(false);

  if (stage !== 'entry_prompt' && stage !== 'searching_online') return null;
  const isSearching = stage === 'searching_online';

  const handleCopyCode = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/65 backdrop-blur-[3px] p-4">
      <div
        dir="rtl"
        className="w-full max-w-[345px] rounded-2xl bg-[#14112b]/95 border border-white/10 shadow-[0_20px_60px_rgba(0,0,0,0.88)] p-5 text-center font-fa animate-goal-pop"
      >
        {!isSearching ? (
          <div className="space-y-4">
            <div className="space-y-1">
              <h2 className="text-[17px] font-black text-[#e9e6ff] tracking-tight">
                شروع مسابقه فوتبال انگشتی
              </h2>
              <p className="text-[11.5px] text-neutral-400">
                تعداد گل برنده و نوع حریف را انتخاب کنید
              </p>
            </div>

            <div className="space-y-1.5">
              <span className="text-[11px] font-bold text-neutral-300 block">
                تعداد گل برای برد:
              </span>
              <div className="grid grid-cols-3 gap-2">
                {([2, 3, 5] as const).map((g) => {
                  const active = goalsToWin === g;
                  return (
                    <button
                      key={g}
                      type="button"
                      onClick={() => onSelectGoals(g)}
                      className={`py-2.5 rounded-xl text-xs font-black border transition-all cursor-pointer ${
                        active
                          ? 'bg-gradient-to-l from-[#7c3aed] to-[#6366f1] border-violet-300 text-white shadow-[0_0_15px_rgba(139,92,246,0.5)] scale-[1.03]'
                          : 'bg-[#1a1d21] border-white/10 text-neutral-300 hover:bg-[#24282e]'
                      }`}
                    >
                      {g === 2 ? '۲ گل' : g === 3 ? '۳ گل' : '۵ گل'}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={onStartVsAI}
                className="w-full flex items-center justify-center gap-2.5 py-3 px-4 rounded-xl bg-gradient-to-l from-[#7c3aed] to-[#6366f1] hover:brightness-110 active:scale-[0.99] text-white text-[13.5px] font-extrabold shadow-lg shadow-sky-600/25 transition cursor-pointer"
              >
                <Bot className="w-4 h-4" />
                <span>بازی با هوش مصنوعی</span>
              </button>

              <button
                type="button"
                onClick={onStartOnlineAutoSearch}
                className="w-full flex items-center justify-center gap-2.5 py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.99] text-white text-[13.5px] font-extrabold shadow-lg shadow-emerald-600/25 transition cursor-pointer"
              >
                <Wifi className="w-4 h-4" />
                <span>جستجوی بازیکن آنلاین</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3.5 py-1">
            <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-[11px]">
              <div className="flex items-center gap-1.5">
                <span
                  className={`w-2 h-2 rounded-full ${
                    onlineStatus.connected
                      ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]'
                      : onlineStatus.error
                      ? 'bg-red-500'
                      : 'bg-amber-400 animate-pulse'
                  }`}
                />
                <span className="font-bold text-neutral-200">
                  {onlineStatus.connected
                    ? 'متصل به سرور آنلاین زنده'
                    : onlineStatus.error
                    ? 'خطا در اتصال سرور'
                    : 'در حال اتصال به سرور...'}
                </span>
              </div>
              {onlineStatus.connected && onlineStatus.pingMs !== null && (
                <span className="font-en font-bold text-emerald-300" dir="ltr">
                  {onlineStatus.pingMs} ms
                </span>
              )}
            </div>

            <div className="relative mx-auto w-14 h-14 flex items-center justify-center">
              <span className="absolute inset-0 rounded-full bg-emerald-500/25 animate-ping" />
              <div className="relative w-12 h-12 rounded-full bg-emerald-500/20 border border-emerald-400/60 flex items-center justify-center text-emerald-300">
                <Loader2 className="w-6 h-6 animate-spin" />
              </div>
            </div>

            <div className="space-y-1">
              <h3 className="text-sm font-extrabold text-white">
                {activeRoomCode
                  ? `منتظر ورود حریف به اتاق #${activeRoomCode}`
                  : 'در حال جستجوی بازیکن آنلاین...'}
              </h3>
              <p className="text-[11px] text-neutral-400">
                {activeRoomCode
                  ? 'کد زیر را برای دوست خود بفرستید'
                  : `مسابقه تا ${goalsToWin} گل`}
              </p>
            </div>

            <div className="rounded-xl bg-[#14171c] border border-white/10 p-2.5 space-y-2">
              {!activeRoomCode && !botOffer && fillCountdown !== null && (
                <div className="rounded-lg bg-emerald-500/10 border border-emerald-400/25 px-2.5 py-1.5 text-[11px] text-emerald-200 font-bold">
                  {fillCountdown > 0
                    ? `جستجوی واقعی در جریان است (${searchElapsed} ثانیه) — ربات خودکار وارد نمی‌شود`
                    : 'پایان مهلت جستجو — پیشنهاد ربات باز شد'}
                </div>
              )}
              {!activeRoomCode && botOffer && (
                <div className="space-y-2 rounded-lg bg-amber-500/10 border border-amber-400/35 px-2.5 py-2" data-testid="fs-search-offer">
                  <b className="block text-[12px] font-black text-amber-200">حریف آنلاین پیدا نشد</b>
                  <p className="text-[10.5px] leading-relaxed text-amber-100/80">
                    بیش از {searchElapsed} ثانیه جستجو شد و حریف واقعی در صف نیست. می‌توانید با ربات بمب بازی کنید یا جستجو را ادامه بدهید.
                  </p>
                  <button
                    type="button"
                    onClick={() => onAcceptBot?.()}
                    data-testid="fs-offer-bot"
                    className="w-full flex items-center justify-center gap-2 py-2 rounded-lg bg-gradient-to-l from-[#7c3aed] to-[#6366f1] hover:brightness-110 text-white text-[11.5px] font-extrabold transition cursor-pointer"
                  >
                    <Bot className="w-3.5 h-3.5" />
                    <span>بازی با ربات بمب</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onKeepSearching?.()}
                    data-testid="fs-offer-keep"
                    className="w-full py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 text-[11px] font-bold transition cursor-pointer"
                  >
                    ادامهٔ جستجوی آنلاین (۶۰ ثانیهٔ دیگر)
                  </button>
                </div>
              )}
              {activeRoomCode ? (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-neutral-300 font-bold">کد اتاق:</span>
                  <button
                    type="button"
                    onClick={() => handleCopyCode(activeRoomCode)}
                    className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 font-en font-black text-sm tracking-widest cursor-pointer"
                  >
                    <span>{activeRoomCode}</span>
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => {
                      const gen = String(Math.floor(1000 + Math.random() * 9000));
                      onJoinOrCreateRoomCode(gen);
                    }}
                    className="w-full py-1.5 px-2.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-300 text-[11px] font-bold transition cursor-pointer"
                  >
                    ساخت کد اتاق دو نفره با دوست
                  </button>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (roomInput.trim().length >= 3) {
                        onJoinOrCreateRoomCode(roomInput.trim());
                      }
                    }}
                    className="flex items-center gap-1.5"
                  >
                    <div className="relative flex-1">
                      <Hash className="w-3.5 h-3.5 text-neutral-500 absolute right-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        maxLength={6}
                        value={roomInput}
                        onChange={(e) => setRoomInput(e.target.value)}
                        placeholder="کد اتاق دوست (مثلاً 4821)"
                        className="w-full pr-7 pl-2.5 py-1.5 rounded-lg bg-black/50 border border-white/10 text-xs text-white placeholder:text-neutral-500 focus:outline-none focus:border-emerald-400 font-en"
                        dir="ltr"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={roomInput.trim().length < 3}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-extrabold transition cursor-pointer"
                    >
                      اتصال
                    </button>
                  </form>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onCancelOnlineSearch}
              className="w-full py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/15 text-neutral-200 text-xs font-bold transition cursor-pointer"
            >
              انصراف
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

/**
 * 2. EXACT 1:1 PLATO 3-STEP PRE-GAME SETUP WIZARD
 *   Step 1: SELECT THE STADIUM
 *   Step 2: SELECT YOUR TEAM (REGULAR | PREMIUM + HOME / AWAY)
 *   Step 3: SELECT YOUR FORMATION (ATTACKING / DEFENSIVE)
 *   + "Starting game in XX" + full-width `#2189ea` CONFIRM bar!
 */
interface PreGameSetupWizardProps {
  stage: PreGameFlowStage;
  countdown: number;
  settings: MatchSettings;
  onSelectStadium: (stadium: StadiumId) => void;
  onConfirmStadium: () => void;
  onSelectPuck: (puck: PuckStyleId) => void;
  onConfirmTeam: () => void;
  onSelectFormation: (formation: FormationId) => void;
  onConfirmFormation: () => void;
}

export const PreGameSetupWizard: React.FC<PreGameSetupWizardProps> = ({
  stage,
  countdown,
  settings,
  onSelectStadium,
  onConfirmStadium,
  onSelectPuck,
  onConfirmTeam,
  onSelectFormation,
  onConfirmFormation,
}) => {
  const parsedCurrent = parsePuckStyle(settings.bottomPuck);
  const initialTab = PREMIUM_TEAMS.some((t) => t.id === parsedCurrent.family)
    ? 'premium'
    : 'regular';
  const [teamTab, setTeamTab] = useState<'regular' | 'premium'>(initialTab);

  useEffect(() => {
    const p = parsePuckStyle(settings.bottomPuck);
    if (PREMIUM_TEAMS.some((t) => t.id === p.family)) {
      setTeamTab('premium');
    } else {
      setTeamTab('regular');
    }
  }, [settings.bottomPuck]);

  if (
    stage !== 'select_stadium' &&
    stage !== 'select_team' &&
    stage !== 'select_formation' &&
    stage !== 'waiting_opponent'
  ) {
    return null;
  }

  const displayedTeams = teamTab === 'premium' ? PREMIUM_TEAMS : REGULAR_TEAMS;
  const selectedTeamName = getTeamDisplayName(settings.bottomPuck, settings.lang);
  const selectedStadiumName = STADIUMS[settings.stadium]?.[settings.lang === 'fa' ? 'nameFa' : 'name'] || 'Red Tehran Stadium';
  const isFa = settings.lang === 'fa';

  return (
    <div
      dir="ltr"
      className="absolute inset-x-2.5 top-2 bottom-2.5 z-30 flex flex-col bg-[#050607]/95 rounded-[4px] shadow-[0_12px_45px_rgba(0,0,0,0.9)] overflow-hidden font-en select-none"
    >
      {/* === STEP 1: SELECT THE STADIUM === */}
      {stage === 'select_stadium' && (
        <>
          <div className="pt-4 pb-3 px-4 text-center shrink-0">
            <h2 className="text-[18px] font-extrabold tracking-wide text-[#e9e6ff] uppercase">
              {isFa ? 'انتخاب استادیوم' : 'SELECT THE STADIUM'}
            </h2>
          </div>

          <div className="flex-1 overflow-y-auto custom-scroll px-3.5 py-1 space-y-2.5">
            {STADIUM_LIST.map((st) => {
              const isSelected = settings.stadium === st.id;
              return (
                <div
                  key={st.id}
                  onClick={() => onSelectStadium(st.id)}
                  className={`flex items-center justify-between gap-2 pl-4 pr-1.5 py-1.5 rounded-lg cursor-pointer transition ${
                    isSelected ? 'bg-[#212326]' : 'bg-[#1a1c1e] hover:bg-[#202225]'
                  }`}
                >
                  <span
                    className={`text-[13.5px] font-extrabold tracking-tight ${
                      isSelected ? 'text-[#e8cf65]' : 'text-[#d6c36c]/80'
                    }`}
                  >
                    {isFa ? st.nameFa : st.name}
                  </span>

                  <StadiumPreviewThumb stadiumId={st.id} selected={isSelected} />
                </div>
              );
            })}
          </div>

          <div className="pt-2.5 shrink-0 bg-[#050607]">
            <div className="text-center text-[13.5px] font-bold text-white pb-2.5">
              {isFa ? (
                <>شروع بازی تا <span className="text-[17px] font-black">{countdown}</span> ثانیه</>
              ) : (
                <>Starting game in <span className="text-[17px] font-black">{countdown}</span></>
              )}
            </div>
            <button
              type="button"
              onClick={onConfirmStadium}
              className="w-full py-3.5 px-4 bg-gradient-to-l from-[#7c3aed] to-[#6366f1] hover:brightness-110 active:brightness-95 text-white text-[15px] font-extrabold tracking-wide transition cursor-pointer"
            >
              {isFa ? `تایید — ${selectedStadiumName}` : `CONFIRM ${selectedStadiumName}`}
            </button>
          </div>
        </>
      )}

      {/* === STEP 2: SELECT YOUR TEAM === */}
      {stage === 'select_team' && (
        <>
          <div className="pt-4 pb-1 px-4 text-center shrink-0">
            <h2 className="text-[18px] font-extrabold tracking-wide text-[#e9e6ff] uppercase">
              {isFa ? 'انتخاب تیم شما' : 'SELECT YOUR TEAM'}
            </h2>
          </div>

          <div className="grid grid-cols-2 border-b border-white/10 shrink-0">
            <button
              type="button"
              onClick={() => setTeamTab('regular')}
              className={`py-2.5 text-[13px] font-extrabold uppercase tracking-wider border-b-[3px] transition cursor-pointer ${
                teamTab === 'regular'
                  ? 'text-white border-[#2189ea]'
                  : 'text-neutral-400 border-transparent hover:text-neutral-200'
              }`}
            >
              {isFa ? 'تیم‌های ملی' : 'REGULAR'}
            </button>
            <button
              type="button"
              onClick={() => setTeamTab('premium')}
              className={`py-2.5 text-[13px] font-extrabold uppercase tracking-wider border-b-[3px] transition cursor-pointer ${
                teamTab === 'premium'
                  ? 'text-white border-[#2189ea]'
                  : 'text-neutral-400 border-transparent hover:text-neutral-200'
              }`}
            >
              {isFa ? 'تیم‌های ویژه' : 'PREMIUM'}
            </button>
          </div>

          <div className="flex-1 overflow-y-auto custom-scroll px-3.5 py-2.5 space-y-2.5">
            {displayedTeams.map((team) => {
              const homeId: PuckStyleId = `${team.id}:home`;
              const awayId: PuckStyleId = `${team.id}:away`;
              const homeSelected = settings.bottomPuck === homeId;
              const awaySelected = settings.bottomPuck === awayId;
              const rowActive = homeSelected || awaySelected;

              return (
                <div
                  key={team.id}
                  onClick={() => {
                    if (!rowActive) onSelectPuck(homeId);
                  }}
                  className={`flex items-center justify-between px-3.5 py-2 rounded-lg transition cursor-pointer ${
                    rowActive ? 'bg-[#242629]' : 'bg-[#1c1e20] hover:bg-[#222428]'
                  }`}
                >
                  <span
                    className={`text-[13px] font-extrabold truncate pr-2 ${
                      rowActive ? 'text-[#e9e6ff]' : 'text-[#dcc45a]/90'
                    }`}
                  >
                    {isFa ? team.nameFa : team.name}
                  </span>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectPuck(homeId);
                      }}
                      className="flex items-center gap-1.5 cursor-pointer group focus:outline-none"
                    >
                      <span
                        className={`text-[10.5px] font-extrabold uppercase ${
                          homeSelected ? 'text-white' : 'text-neutral-300 group-hover:text-white'
                        }`}
                      >
                        {isFa ? 'اصلی' : 'HOME'}
                      </span>
                      <PuckCanvasIcon puckStyle={homeId} size={50} selected={homeSelected} />
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectPuck(awayId);
                      }}
                      className="flex items-center gap-1.5 cursor-pointer group focus:outline-none"
                    >
                      <PuckCanvasIcon puckStyle={awayId} size={50} selected={awaySelected} />
                      <span
                        className={`text-[10.5px] font-extrabold uppercase ${
                          awaySelected ? 'text-white' : 'text-neutral-300 group-hover:text-white'
                        }`}
                      >
                        {isFa ? 'دوم' : 'AWAY'}
                      </span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-2 shrink-0 bg-[#050607]">
            <div className="text-center text-[13.5px] font-bold text-white pb-2.5">
              {isFa ? (
                <>شروع بازی تا <span className="text-[17px] font-black">{countdown}</span> ثانیه</>
              ) : (
                <>Starting game in <span className="text-[17px] font-black">{countdown}</span></>
              )}
            </div>
            <button
              type="button"
              onClick={onConfirmTeam}
              className="w-full py-3.5 px-4 bg-gradient-to-l from-[#7c3aed] to-[#6366f1] hover:brightness-110 active:brightness-95 text-white text-[15px] font-extrabold tracking-wide transition cursor-pointer"
            >
              {isFa ? `تایید — ${selectedTeamName}` : `CONFIRM ${selectedTeamName}`}
            </button>
          </div>
        </>
      )}

      {/* === STEP 3: SELECT YOUR FORMATION === */}
      {stage === 'select_formation' && (
        <>
          <div className="pt-4 pb-2 px-4 text-center shrink-0">
            <h2 className="text-[18px] font-extrabold tracking-wide text-[#e9e6ff] uppercase">
              {isFa ? 'انتخاب ترکیب تاکتیکی' : 'SELECT YOUR FORMATION'}
            </h2>
          </div>

          <div className="flex-1 overflow-y-auto custom-scroll px-3.5 py-2 flex flex-col justify-center space-y-5">
            <div className="space-y-2.5">
              <h3 className="text-center text-[14.5px] font-extrabold text-white tracking-wider uppercase">
                {isFa ? 'هجومی' : 'ATTACKING'}
              </h3>
              <div className="grid grid-cols-4 gap-2.5">
                {ATTACKING_FORMATIONS.map((f) => (
                  <FormationMiniPitch
                    key={f.id}
                    formation={f}
                    selected={settings.bottomFormation === f.id}
                    onClick={() => onSelectFormation(f.id)}
                  />
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              <h3 className="text-center text-[14.5px] font-extrabold text-white tracking-wider uppercase">
                {isFa ? 'دفاعی' : 'DEFENSIVE'}
              </h3>
              <div className="grid grid-cols-4 gap-2.5">
                {DEFENSIVE_FORMATIONS.map((f) => (
                  <FormationMiniPitch
                    key={f.id}
                    formation={f}
                    selected={settings.bottomFormation === f.id}
                    onClick={() => onSelectFormation(f.id)}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="pt-2 shrink-0 bg-[#050607]">
            <div className="text-center text-[13.5px] font-bold text-white pb-2.5">
              {isFa ? (
                <>شروع بازی تا <span className="text-[17px] font-black">{countdown}</span> ثانیه</>
              ) : (
                <>Starting game in <span className="text-[17px] font-black">{countdown}</span></>
              )}
            </div>
            <button
              type="button"
              onClick={onConfirmFormation}
              className="w-full py-3.5 px-4 bg-gradient-to-l from-[#7c3aed] to-[#6366f1] hover:brightness-110 active:brightness-95 text-white text-[15px] font-extrabold tracking-wider uppercase transition cursor-pointer"
            >
              {isFa ? 'تایید و شروع' : 'CONFIRM'}
            </button>
          </div>
        </>
      )}

      {/* === ONLINE READY SYNC BARRIER === */}
      {stage === 'waiting_opponent' && (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-4">
          <Loader2 className="w-10 h-10 text-[#2189ea] animate-spin" />
          <div className="space-y-1">
            <h3 className="text-lg font-extrabold text-[#e9e6ff] uppercase">
              {isFa ? 'آمادهٔ شروع مسابقه!' : 'READY FOR KICKOFF'}
            </h3>
            <p className="text-xs text-neutral-300 font-fa">
              منتظر تایید ترکیب توسط {settings.topName}...
            </p>
          </div>
          <div className="text-sm font-bold text-white">
            {isFa ? (
              <>شروع بازی تا <span className="text-lg font-black">{countdown}</span> ثانیه</>
            ) : (
              <>Starting game in <span className="text-lg font-black">{countdown}</span></>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

/**
 * 3. IN-GAME PLATO SETTINGS MODAL (••• Button)
 */
interface SettingsModalProps {
  open: boolean;
  settings: MatchSettings;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<MatchSettings>) => void;
  onReturnToLobby: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  settings,
  onClose,
  onUpdateSettings,
  onReturnToLobby,
}) => {
  const [activeTab, setActiveTab] = useState<'formation' | 'team' | 'stadium' | 'rules'>(
    'formation'
  );
  const [teamSubTab, setTeamSubTab] = useState<'premium' | 'regular'>('premium');

  if (!open) return null;
  const isFa = settings.lang === 'fa';
  const teamsList = teamSubTab === 'premium' ? PREMIUM_TEAMS : REGULAR_TEAMS;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3">
      <div className="w-full max-w-[420px] max-h-[88dvh] flex flex-col rounded-xl bg-[#07080a] border border-white/10 shadow-2xl overflow-hidden font-en">
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-[#0d0f12]">
          <span className="text-[15px] font-extrabold text-[#e9e6ff] uppercase tracking-wide">
            {activeTab === 'formation'
              ? isFa ? 'انتخاب ترکیب' : 'SELECT YOUR FORMATION'
              : activeTab === 'team'
              ? isFa ? 'انتخاب تیم' : 'SELECT YOUR TEAM'
              : activeTab === 'stadium'
              ? isFa ? 'انتخاب استادیوم' : 'SELECT THE STADIUM'
              : isFa ? 'تنظیمات مسابقه' : 'MATCH SETTINGS'}
          </span>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => onUpdateSettings({ lang: isFa ? 'en' : 'fa' })}
              className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-[11px] font-bold text-slate-200 transition cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5 text-sky-400" />
              <span>{isFa ? 'EN' : 'فارسی'}</span>
            </button>
            <button
              onClick={onClose}
              className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-300 transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-4 border-b border-white/10 bg-[#0b0c0e] text-[11px] font-extrabold uppercase shrink-0">
          {(
            [
              { id: 'formation', label: isFa ? 'ترکیب' : 'FORMATION' },
              { id: 'team', label: isFa ? 'تیم' : 'TEAM' },
              { id: 'stadium', label: isFa ? 'استادیوم' : 'STADIUM' },
              { id: 'rules', label: isFa ? 'گزینه‌ها' : 'OPTIONS' },
            ] as const
          ).map((tb) => (
            <button
              key={tb.id}
              onClick={() => setActiveTab(tb.id)}
              className={`py-2.5 border-b-2 transition cursor-pointer ${
                activeTab === tb.id
                  ? 'text-white border-[#2189ea]'
                  : 'text-neutral-400 border-transparent hover:text-neutral-200'
              }`}
            >
              {tb.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto custom-scroll p-3.5">
          {activeTab === 'formation' && (
            <div className="space-y-4 py-1">
              <div className="space-y-2">
                <h4 className="text-center text-xs font-extrabold text-white uppercase tracking-wider">
                  {isFa ? 'هجومی' : 'ATTACKING'}
                </h4>
                <div className="grid grid-cols-4 gap-2">
                  {ATTACKING_FORMATIONS.map((f) => (
                    <FormationMiniPitch
                      key={f.id}
                      formation={f}
                      selected={settings.bottomFormation === f.id}
                      onClick={() => onUpdateSettings({ bottomFormation: f.id })}
                    />
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="text-center text-xs font-extrabold text-white uppercase tracking-wider">
                  {isFa ? 'دفاعی' : 'DEFENSIVE'}
                </h4>
                <div className="grid grid-cols-4 gap-2">
                  {DEFENSIVE_FORMATIONS.map((f) => (
                    <FormationMiniPitch
                      key={f.id}
                      formation={f}
                      selected={settings.bottomFormation === f.id}
                      onClick={() => onUpdateSettings({ bottomFormation: f.id })}
                    />
                  ))}
                </div>
              </div>
              <p className="text-center text-[11px] text-neutral-400 font-fa">
                {isFa
                  ? 'ترکیب انتخابی در شروع مجدد بعدی اعمال می‌شود'
                  : 'Selected formation applies on next kickoff'}
              </p>
            </div>
          )}

          {activeTab === 'team' && (
            <div className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2 mb-2">
                <button
                  onClick={() => setTeamSubTab('regular')}
                  className={`py-1.5 rounded-lg text-xs font-extrabold uppercase cursor-pointer ${
                    teamSubTab === 'regular'
                      ? 'bg-gradient-to-l from-[#7c3aed] to-[#6366f1] text-white'
                      : 'bg-white/5 text-neutral-400'
                  }`}
                >
                  {isFa ? 'تیم‌های ملی' : 'REGULAR'}
                </button>
                <button
                  onClick={() => setTeamSubTab('premium')}
                  className={`py-1.5 rounded-lg text-xs font-extrabold uppercase cursor-pointer ${
                    teamSubTab === 'premium'
                      ? 'bg-gradient-to-l from-[#7c3aed] to-[#6366f1] text-white'
                      : 'bg-white/5 text-neutral-400'
                  }`}
                >
                  {isFa ? 'تیم‌های ویژه' : 'PREMIUM'}
                </button>
              </div>

              {teamsList.map((team) => {
                const homeId: PuckStyleId = `${team.id}:home`;
                const awayId: PuckStyleId = `${team.id}:away`;
                const homeSelected = settings.bottomPuck === homeId;
                const awaySelected = settings.bottomPuck === awayId;
                return (
                  <div
                    key={team.id}
                    className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#1c1e20]"
                  >
                    <span className="text-xs font-extrabold text-[#e9e6ff] truncate pr-2">
                      {isFa ? team.nameFa : team.name}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => onUpdateSettings({ bottomPuck: homeId })}
                        className="flex items-center gap-1 cursor-pointer"
                      >
                        <span className="text-[10px] font-bold text-neutral-300">{isFa ? 'اصلی' : 'HOME'}</span>
                        <PuckCanvasIcon puckStyle={homeId} size={42} selected={homeSelected} />
                      </button>
                      <button
                        onClick={() => onUpdateSettings({ bottomPuck: awayId })}
                        className="flex items-center gap-1 cursor-pointer"
                      >
                        <PuckCanvasIcon puckStyle={awayId} size={42} selected={awaySelected} />
                        <span className="text-[10px] font-bold text-neutral-300">{isFa ? 'دوم' : 'AWAY'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {activeTab === 'stadium' && (
            <div className="space-y-2.5">
              {STADIUM_LIST.map((st) => {
                const isSelected = settings.stadium === st.id;
                return (
                  <div
                    key={st.id}
                    onClick={() => onUpdateSettings({ stadium: st.id })}
                    className={`flex items-center justify-between pl-3.5 pr-1.5 py-1.5 rounded-lg cursor-pointer ${
                      isSelected ? 'bg-[#23262a]' : 'bg-[#1a1c1e]'
                    }`}
                  >
                    <span className="text-xs font-extrabold text-[#e9e6ff]">{isFa ? st.nameFa : st.name}</span>
                    <StadiumPreviewThumb stadiumId={st.id} selected={isSelected} />
                  </div>
                );
              })}
            </div>
          )}

          {activeTab === 'rules' && (
            <div className="space-y-3.5 font-fa" dir={isFa ? 'rtl' : 'ltr'}>
              {/* 3D Ball Design Selector */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-neutral-300 block">
                  {isFa ? 'طرح توپ سه‌بعدی مسابقه' : '3D Match Ball Style'}
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {BALL_STYLE_LIST.map((b) => {
                    const active = settings.ballStyle === b.id;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => onUpdateSettings({ ballStyle: b.id })}
                        className={`flex flex-col items-center gap-1 p-2 rounded-xl border transition cursor-pointer ${
                          active
                            ? 'bg-violet-500/25 border-violet-400 text-white'
                            : 'bg-white/5 border-white/10 text-neutral-400 hover:bg-white/10'
                        }`}
                      >
                        <BallPreviewIcon ballStyle={b.id} size={38} selected={active} />
                        <span className="text-[10px] font-bold truncate max-w-full">
                          {isFa ? b.nameFa.replace('توپ ', '') : b.name.split(' ')[0]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {settings.mode !== 'online' && (
                <>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-neutral-300 block">
                      {isFa ? 'سطح هوش مصنوعی' : 'AI Difficulty'}
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: 'easy', fa: 'آسان', en: 'Easy' },
                          { id: 'medium', fa: 'متوسط', en: 'Medium' },
                          { id: 'pro', fa: 'حرفه‌ای ★', en: 'Pro ★' },
                        ] as Array<{ id: Difficulty; fa: string; en: string }>
                      ).map((d) => (
                        <button
                          key={d.id}
                          onClick={() => onUpdateSettings({ difficulty: d.id })}
                          className={`py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                            settings.difficulty === d.id
                              ? 'bg-violet-500/30 border-violet-400 text-white'
                              : 'bg-white/5 border-white/10 text-neutral-400'
                          }`}
                        >
                          {isFa ? d.fa : d.en}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    onClick={() =>
                      onUpdateSettings({
                        mode: settings.mode === '2p' ? 'ai' : '2p',
                        topName:
                          settings.mode === '2p'
                            ? 'itachi7799'
                            : isFa
                            ? 'بازیکن ۲'
                            : 'Player 2',
                      })
                    }
                    className={`w-full flex items-center justify-between py-2.5 px-3.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                      settings.mode === '2p'
                        ? 'bg-emerald-500/25 border-emerald-400 text-emerald-100'
                        : 'bg-white/5 border-white/10 text-neutral-300'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4 text-sky-400" />
                      <span>{isFa ? 'حالت دونفره روی یک دستگاه' : '2-Player Local Mode'}</span>
                    </div>
                    <span className="text-[11px] font-extrabold">
                      {settings.mode === '2p' ? (isFa ? 'فعال' : 'ON') : isFa ? 'غیرفعال' : 'OFF'}
                    </span>
                  </button>
                </>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => onUpdateSettings({ aimStyle: 'slingshot' })}
                  className={`py-2 px-2 rounded-xl text-[11px] font-bold border cursor-pointer ${
                    settings.aimStyle === 'slingshot'
                      ? 'bg-violet-500/30 border-violet-400 text-white'
                      : 'bg-white/5 border-white/10 text-neutral-400'
                  }`}
                >
                  {isFa ? 'کشیدن به عقب (کمانی پلاتو)' : 'Pull Back (Plato)'}
                </button>
                <button
                  onClick={() => onUpdateSettings({ aimStyle: 'direct' })}
                  className={`py-2 px-2 rounded-xl text-[11px] font-bold border cursor-pointer ${
                    settings.aimStyle === 'direct'
                      ? 'bg-violet-500/30 border-violet-400 text-white'
                      : 'bg-white/5 border-white/10 text-neutral-400'
                  }`}
                >
                  {isFa ? 'کشیدن به جلو (مستقیم)' : 'Drag Forward (Direct)'}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
                  className={`flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold border cursor-pointer ${
                    settings.soundEnabled
                      ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                      : 'bg-white/5 border-white/10 text-neutral-400'
                  }`}
                >
                  {settings.soundEnabled ? (
                    <Volume2 className="w-4 h-4" />
                  ) : (
                    <VolumeX className="w-4 h-4" />
                  )}
                  <span>{isFa ? 'صدای بازی' : 'Sound'}</span>
                </button>

                <button
                  onClick={() => onUpdateSettings({ aimGuide: !settings.aimGuide })}
                  className={`flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold border cursor-pointer ${
                    settings.aimGuide
                      ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                      : 'bg-white/5 border-white/10 text-neutral-400'
                  }`}
                >
                  <Crosshair className="w-4 h-4" />
                  <span>{isFa ? 'نشانگر برخورد پلاتو' : 'Plato Impact Guide'}</span>
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 border-t border-white/10 bg-[#0b0d10]">
          <button
            onClick={() => {
              onClose();
              onReturnToLobby();
            }}
            className="py-3.5 text-xs font-extrabold text-red-400 hover:bg-white/5 uppercase transition cursor-pointer font-fa"
          >
            {isFa ? 'مسابقه جدید / لابی' : 'NEW MATCH LOBBY'}
          </button>
          <button
            onClick={onClose}
            className="py-3.5 bg-[#2189ea] hover:bg-[#2b95f8] text-white text-sm font-extrabold uppercase transition cursor-pointer"
          >
            {isFa ? 'تایید' : 'CONFIRM'}
          </button>
        </div>
      </div>
    </div>
  );
};

/**
 * 4. VICTORY / FULL-TIME MODAL
 */
interface VictoryModalProps {
  winner: PlayerSide | null;
  bottomScore: number;
  topScore: number;
  settings: MatchSettings;
  stats: MatchStats;
  onRematch: () => void;
  onBackToLobby: () => void;
}

export const VictoryModal: React.FC<VictoryModalProps> = ({
  winner,
  bottomScore,
  topScore,
  settings,
  stats,
  onRematch,
  onBackToLobby,
}) => {
  if (!winner) return null;
  const isFa = settings.lang === 'fa';
  const playerWon = winner === 'bottom';
  const winningPuck = winner === 'bottom' ? settings.bottomPuck : settings.topPuck;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
      dir={isFa ? 'rtl' : 'ltr'}
    >
      <div className="w-full max-w-[385px] rounded-2xl bg-[#0b0d10] border border-amber-400/35 shadow-2xl p-6 text-center space-y-5 animate-goal-pop font-fa">
        <div className="relative mx-auto w-20 h-20 rounded-full bg-amber-500/20 border-2 border-amber-400/60 flex items-center justify-center shadow-[0_0_30px_rgba(251,191,36,0.35)]">
          <Trophy className="w-10 h-10 text-amber-300" />
        </div>

        <div className="space-y-1">
          <h2 className="text-2xl font-black text-white">
            {settings.mode !== '2p'
              ? playerWon
                ? isFa
                  ? 'تبریک! شما برنده شدید 🏆'
                  : 'Victory! You Won! 🏆'
                : isFa
                ? 'پایان مسابقه! برد حریف'
                : 'Match Over! Opponent Won'
              : winner === 'bottom'
              ? 'بازیکن ۱ برنده شد! 🏆'
              : 'بازیکن ۲ برنده شد! 🏆'}
          </h2>
          <p className="text-xs text-[#e9e6ff] font-bold font-fa">
            {getTeamDisplayName(winningPuck, settings.lang)}
          </p>
        </div>

        <div className="flex items-center justify-around py-3 px-4 rounded-xl bg-white/5 border border-white/10">
          <div className="flex flex-col items-center gap-1">
            <PuckCanvasIcon puckStyle={settings.topPuck} size={46} />
            <span className="text-xs font-bold text-slate-300 font-en">{settings.topName}</span>
          </div>

          <div className="text-3xl font-black text-white font-en" dir="ltr">
            {topScore} <span className="text-[#2189ea] mx-1">-</span> {bottomScore}
          </div>

          <div className="flex flex-col items-center gap-1">
            <PuckCanvasIcon puckStyle={settings.bottomPuck} size={46} />
            <span className="text-xs font-bold text-sky-300 font-en">{settings.bottomName}</span>
          </div>
        </div>

        <div className="rounded-xl bg-white/5 border border-white/10 p-3 space-y-2 text-xs">
          <div className="flex items-center justify-between text-slate-300">
            <span className="font-bold text-white">{stats.topShots}</span>
            <span className="text-slate-400">{isFa ? 'تعداد ضربات' : 'Shots'}</span>
            <span className="font-bold text-sky-300">{stats.bottomShots}</span>
          </div>
          <div className="flex items-center justify-between text-slate-300">
            <span className="font-bold text-white">{stats.topBallTouches}</span>
            <span className="text-slate-400">{isFa ? 'لمس توپ' : 'Ball Touches'}</span>
            <span className="font-bold text-sky-300">{stats.bottomBallTouches}</span>
          </div>
          <div className="flex items-center justify-between text-slate-300">
            <span className="font-bold text-white">{stats.topPostHits}</span>
            <span className="text-slate-400">{isFa ? 'برخورد به تیرک' : 'Post Hits'}</span>
            <span className="font-bold text-sky-300">{stats.bottomPostHits}</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            onClick={onBackToLobby}
            className="py-3 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold transition cursor-pointer"
          >
            {isFa ? 'لابی / تغییر حریف' : 'Main Lobby'}
          </button>
          <button
            onClick={onRematch}
            className="flex items-center justify-center gap-1.5 py-3 px-3 rounded-xl bg-[#2189ea] hover:bg-[#2b95f8] text-white text-xs font-extrabold shadow-lg transition cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{isFa ? 'بازی مجدد' : 'Rematch'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
