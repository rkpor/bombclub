import { useState } from 'react';
import { motion } from 'framer-motion';
import { Gamepad2, Heart, Lock, Play, Power, Search, Sparkles, Trophy, WifiOff, X, Zap } from 'lucide-react';
import { useApp } from '@/lib/store';
import { useLang } from '@/lib/i18n';
import { tuneBool, tuneStr, useTuneVersion } from '@/lib/tune'; /* v81: استودیو به‌روزرسانی */
import { sfx } from '@/game/sound'; /* v82: بنر لیگ */
import { tuneNum, tuneStr as ts82 } from '@/lib/tune'; /* v82 */
import { LeagueSheet, type LeagueGameId } from '@/components/LeagueSheet'; /* v82: لیگ هر بازی */
import { levelOf } from '@/game/club'; /* v82: گیت لول لیگ */

/* v81: کلید نمایش چیپ رنک از پنل مدیریت */
const rankChipOn = (): boolean => tuneBool('rankChipShow', true);
import { CATALOG, PLAYABLE_IDS, type CatalogGame } from '@/lib/catalog';
import { Badge, GameCover } from '@/ui/kit';
import { gameRankLeaderboard, rankTierOf, useGameRank } from '@/game/gameRank'; /* v58: چیپ رنک هر بازی */
import { RankShield, shieldForRankTierId } from '@/components/RankShield'; /* v83: نشان سپری رنک */
import { ScreenScroll, TopBar } from '@/ui/Chrome';
import { cn } from '@/utils/cn';

/* v66: نوار باتری صفحهٔ بازی‌ها بازنشسته شد — باتری فقط در نوار بالا (تراشهٔ hover انگلیسی)
   و کارت باتری پروفایل دیده می‌شود؛ صفحهٔ بازی‌ها تمیز و بی‌حاشیه ماند. */

type Cat = 'all' | 'fav' | 'card' | 'board' | 'action' | 'special';

const CARD_IDS = ['hokm', 'shelem', 'spades'];
const BOARD_IDS = ['backgammon', 'football'];
/* v79: پینت‌بال — دستهٔ تازهٔ «اکشن» — v99: بمب رویال هم به اکشن نشست */
const ACTION_IDS = ['paintball', 'royale'];
const SPECIAL_IDS = ['tournament', 'treasure'];

export function GamesScreen() {
  useTuneVersion(); /* v81: واکنش زنده به استودیو به‌روزرسانی */
  const { t, num, tl } = useLang();
  const app = useApp();
  const { favorites, openGame, sectionEnabled, admin } = app;
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<Cat>('all');
  /* v82: لیگ رسمی هر بازی — شیت جدول رنک */
  const [leagueOpen, setLeagueOpen] = useState(false);
  const [leagueGame, setLeagueGame] = useState<LeagueGameId>('hokm');
  const cats: { v: Cat; l: string; n: number }[] = [
    { v: 'all', l: t('همه', 'All'), n: CATALOG.length },
    { v: 'fav', l: t('علاقه‌مندی‌ها', 'Favorites'), n: favorites.length },
    { v: 'card', l: t('بازی کارتی', 'Cards'), n: CARD_IDS.length },
    { v: 'board', l: t('مهارتی', 'Skill'), n: BOARD_IDS.length },
    { v: 'action', l: t('اکشن', 'Action'), n: ACTION_IDS.length },
    { v: 'special', l: t('رویدادها', 'Events'), n: SPECIAL_IDS.length },
  ];
  const s = q.trim().toLowerCase();
  const list = CATALOG.filter((g) => {
    if (cat === 'fav' && !favorites.includes(g.id)) return false;
    if (cat === 'card' && !CARD_IDS.includes(g.id)) return false;
    if (cat === 'board' && !BOARD_IDS.includes(g.id)) return false;
    if (cat === 'action' && !ACTION_IDS.includes(g.id)) return false;
    if (cat === 'special' && !SPECIAL_IDS.includes(g.id)) return false;
    return !s || g.name.fa.includes(s) || g.name.en.toLowerCase().includes(s);
  });
  const featured = CATALOG[0];
  const globalOff = admin.settings.maintenance && !app.isAdmin;
  /* v98: کلید خاموش/روشن بازی‌های آفلاین — از صفحهٔ بازی‌ها (مدیریت) و پنل مدیریت */
  const offlineOff = admin.settings.offlineGamesOff === true;
  const toggleOfflineGames = () => {
    const next = !offlineOff;
    /* v98: هم‌گامی کامل — حافظهٔ محلی + دیتابیس سرور (با SSE به همهٔ دستگاه‌ها push می‌شود) */
    app.updateAdmin({ ...admin, settings: { ...admin.settings, offlineGamesOff: next } });
    app.pushAdminConfig({ offlineGamesOff: next });
    sfx.click();
    app.showToast(
      next
        ? 'بازی‌های آفلاین خاموش شد — روی همهٔ دستگاه‌ها درجا اعمال می‌شود'
        : 'بازی‌های آفلاین روشن شد — همهٔ بازی‌ها در دسترس است',
      next ? 'info' : 'success',
    );
  };
  /* v82: آستانهٔ قفل بازی‌ها از استودیو — صفر یعنی فقط انرژی صفر مطلق */
  const lowPct = Math.max(0, Math.round(tuneNum('gateLowHealthPct', 0)));
  const batteryEmpty = admin.settings.healthEnabled && !app.isAdmin && app.health <= lowPct;

  return (
    <ScreenScroll>
      <TopBar />
      {/* ————— v98: عنوان صریح «بازی‌های آفلاین» + کلید خاموش/روشن (مدیریت) ————— */}
      <div className="mb-3 mt-1 flex items-end justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="text-[26px] font-bold">{t('بازی‌های آفلاین', 'Offline games')}</h1>
            <span className="flex shrink-0 items-center gap-1 rounded-full border border-violet-400/30 bg-violet-500/15 px-2 py-0.5 text-[10px] font-black text-violet-200">
              <WifiOff size={10} />
              {t('آفلاین', 'Offline')}
            </span>
          </div>
          <p className="mt-1 text-[11.5px] leading-snug text-white/45">
            {t('همین‌جا روی دستگاه شما و مقابل ربات بمب — بدون اینترنت و بدون انتظار', 'Right on your device against Bomb bots — no internet, no waiting')}
          </p>
        </div>
        <span className="shrink-0 pb-1 text-[12.5px] text-white/45">
          {num(list.length)} {t('بخش', 'items')}
        </span>
      </div>

      {app.isAdmin && (
        <button
          type="button"
          data-testid="offline-games-switch"
          onClick={toggleOfflineGames}
          className={cn(
            'mt-1 flex w-full items-center gap-2.5 rounded-[20px] border px-4 py-3 text-start transition active:scale-[0.985]',
            offlineOff ? 'border-rose-400/35 bg-rose-500/[0.12]' : 'border-emerald-400/25 bg-emerald-500/[0.08] hover:bg-emerald-500/[0.12]',
          )}
        >
          <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-[14px]', offlineOff ? 'bg-rose-500/20 text-rose-300' : 'bg-emerald-500/20 text-emerald-300')}>
            <Power size={17} />
          </span>
          <span className="min-w-0 flex-1">
            <b className="block text-[13px] font-black">{offlineOff ? t('روشن کردن بازی‌های آفلاین', 'Turn offline games back on') : t('خاموش کردن بازی‌های آفلاین', 'Turn offline games off')}</b>
            <small className="mt-0.5 block text-[10.5px] text-white/45">{t('فقط مدیر می‌بیند — روی همهٔ دستگاه‌ها درجا اعمال می‌شود', 'Only you see this — applies to every device instantly')}</small>
          </span>
          <span className={cn('shrink-0 rounded-full px-2.5 py-1 text-[10.5px] font-black', offlineOff ? 'bg-rose-500/25 text-rose-200' : 'bg-emerald-500/25 text-emerald-200')}>
            {offlineOff ? t('خاموش', 'Off') : t('روشن', 'On')}
          </span>
        </button>
      )}

      {!app.isAdmin && offlineOff && (
        <div className="mt-1 flex items-center gap-2 rounded-[20px] border border-amber-400/25 bg-amber-500/10 px-4 py-3 text-[12.5px] text-amber-200">
          <Power size={14} className="shrink-0" />
          {t('بازی‌های آفلاین موقتاً خاموش است — برای بازی آنلاین به «بازی سریع آنلاین» بروید', 'Offline games are temporarily off — for online play head to Quick online play')}
        </div>
      )}

      <label className="glass search-bar flex h-12 items-center gap-2.5 rounded-full px-4">
        <Search size={18} className="shrink-0 text-white/45" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('جستجوی بازی...', 'Search games...')} className="h-full w-full min-w-0 bg-transparent text-[14px] outline-none placeholder:text-white/35" />
        {q && (
          <button onClick={() => setQ('')} aria-label="clear">
            <X size={16} className="text-white/50" />
          </button>
        )}
      </label>

      <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1">
        {cats.map((c) => (
          <button
            key={c.v}
            onClick={() => setCat(c.v)}
            className={cn('flex h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold transition', cat === c.v ? 'cat-chip-on bg-white text-[#14112b]' : 'glass-lite text-white/70 hover:text-white')}
          >
            {c.v === 'special' ? <Trophy size={14} /> : c.v === 'fav' ? <Heart size={14} /> : <Gamepad2 size={14} />}
            {c.l}
            {/* v62: شمارندهٔ هر دسته — قبل از لمس معلوم است چند بازی داخلش هست */}
            <span className={cn('rounded-full px-1.5 py-px text-[9.5px] font-black tabular-nums', cat === c.v ? 'bg-black/15 text-[#14112b]' : 'bg-white/10 text-white/55')} dir="ltr">{num(c.n)}</span>
          </button>
        ))}
      </div>

      {/* v66: نوار باتری این صفحه بازنشسته شد — باتری در نوار بالا و پروفایل است */}

      {/* ————— v61: بنر رویداد دوبرابر — وقتی مدیریت رویداد ×۲ فعال کرده باشد ————— */}
      {(() => {
        const ev = admin.settings.event2x;
        if (!ev?.on || ev.until <= Date.now()) return null;
        return (
          <div data-testid="event-2x-banner" className="mt-3 flex items-center gap-2 rounded-2xl border border-amber-300/35 bg-linear-to-l from-amber-500/[0.16] to-amber-400/[0.04] px-3 py-2.5">
            <Zap size={15} className="shrink-0 text-amber-300" />
            <span className="min-w-0 flex-1 text-[11.5px] font-extrabold text-amber-100">
              {t('رویداد دوبرابر فعال است — XP، رنک و بمب گلد مسابقه‌ها ×۲', 'Double event is live — match XP, rank & BombGold ×2')}
            </span>
            <span className="adm-2x-chip">×۲</span>
          </div>
        );
      })()}

      {/* ————— v81: بنر رویداد سفارشی از استودیو به‌روزرسانی ————— */}
      {tuneBool('evtBannerOn', false) && tuneStr('evtBannerText', '').trim() !== '' && (
        <div
          data-testid="tune-event-banner"
          className={cn(
            'mt-3 flex items-center gap-2 rounded-2xl border px-3 py-2.5',
            tuneStr('evtBannerTone', 'event') === 'warn'
              ? 'border-rose-400/35 bg-linear-to-l from-rose-500/[0.16] to-rose-400/[0.04] text-rose-100'
              : tuneStr('evtBannerTone', 'event') === 'info'
                ? 'border-sky-400/35 bg-linear-to-l from-sky-500/[0.16] to-sky-400/[0.04] text-sky-100'
                : 'border-amber-300/35 bg-linear-to-l from-amber-500/[0.16] to-amber-400/[0.04] text-amber-100',
          )}
        >
          <Zap size={15} className="shrink-0" />
          <span className="min-w-0 flex-1 text-[11.5px] font-extrabold">{tuneStr('evtBannerText', '')}</span>
        </div>
      )}

      {s && (
        /* v62: شمارندهٔ نتیجهٔ جستجو — زیر خود جستجو */
        <div className="mt-2 text-[11px] font-semibold text-white/45">
          {t(`${num(list.length)} نتیجه برای «${q.trim()}»`, `${num(list.length)} results for “${q.trim()}”`)}
        </div>
      )}

      {cat === 'all' && !s && (
        <div className="relative mt-4 h-[210px] overflow-hidden rounded-[28px] border border-white/10 shadow-[0_24px_50px_-26px_rgba(124,58,237,.8)] gotw">
          <GameCover game={featured} className="gotw-art absolute inset-0" />
          <div className="absolute inset-0 bg-linear-to-r from-[#0b0820]/95 via-[#0b0820]/55 to-transparent rtl:bg-linear-to-l" />
          {/* shine sweep */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <div className="banner-shine absolute -inset-y-8 w-1/3 rotate-12" />
          </div>
          <div className="relative flex h-full flex-col justify-between p-5">
            <div className="flex items-center gap-2">
              <Badge kind="hot" />
              <span className="flex items-center gap-1.5 rounded-full bg-black/45 px-2.5 py-1 text-[10.5px] font-bold tabular-nums backdrop-blur">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative h-1.5 w-1.5 rounded-full bg-emerald-400" />
                </span>
                {num(featured.players)} {t('در حال بازی', 'playing now')}
              </span>
            </div>
            <div>
              <div className="text-[12px] font-semibold text-violet-300">{t('بازی هفته', 'Game of the week')}</div>
              <h3 className="text-[25px] font-extrabold leading-tight drop-shadow-[0_4px_14px_rgba(0,0,0,.7)]">{tl(featured.name)}</h3>
              <div className="mt-0.5 text-[12px] text-white/55">{tl(featured.tagline)}</div>
            </div>
            <button
              onClick={() => openGame('hokm')}
              disabled={offlineOff || globalOff}
              className="btn-primary group/btn relative flex h-12 w-fit items-center gap-2 overflow-hidden rounded-full px-6 text-[14.5px] font-bold transition active:scale-95 disabled:opacity-45"
            >
              <Gamepad2 size={17} />
              {offlineOff || globalOff ? t('بازی آفلاین خاموش است', 'Offline play is off') : t('همین الان بازی کن', 'Play now')}
            </button>
          </div>
        </div>
      )}

      <motion.div layout className="mt-4 grid grid-cols-2 gap-3">
        {list.map((g, gi) => (
          <GameCard key={g.id} game={g} idx={gi} globalOff={globalOff} offlineOff={offlineOff} batteryEmpty={batteryEmpty} disabled={!sectionEnabled(g.section)} onOpen={() => openGame(g.id as 'hokm')} />
        ))}
      </motion.div>

      {/* ————— v82: بنر لیگ رسمی هر بازی — کی بیشترین امتیاز را دارد؟ ————— */}
      {!s && (
        <button
          type="button"
          data-testid="league-entry"
          onClick={() => {
            /* v82: گیت لول لیگ — صفر یعنی باز برای همه */
            const minLvl = Math.round(tuneNum('gateLeagueMinLevel', 0));
            const myLvl = levelOf(app.club.xp).level;
            if (minLvl > 0 && myLvl < minLvl) {
              sfx.illegal();
              return;
            }
            sfx.click();
            setLeagueOpen(true);
          }}
          className="league-banner relative mt-4 flex w-full items-center gap-3 overflow-hidden rounded-[24px] border border-amber-300/25 px-4 py-3.5 text-start transition active:scale-[0.985]"
        >
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-[16px] bg-linear-to-br from-amber-300 to-amber-600 text-[#3a2203] shadow-[0_10px_22px_-8px_rgba(250,204,21,.8)]">
            <Trophy size={22} />
          </span>
          <span className="min-w-0 flex-1">
            <b className="block text-[15px] font-black">{t('لیگ بازی‌ها — جدول رسمی هر بازی', 'Game Leagues — the official table of every game')}</b>
            <span className="mt-0.5 block text-[11.5px] text-white/55">{t('کی بیشترین امتیاز را دارد؟ برد/باخت و رتبهٔ خودت را هم ببین', 'Who has the top points? See W/L and your own position too')}</span>
          </span>
          <span className="league-banner-arrow shrink-0 rounded-full bg-black/35 px-3 py-1.5 text-[11px] font-black text-amber-200">{t('مشاهده', 'View')}</span>
        </button>
      )}

      {/* v82: شیت لیگ */}
      <LeagueSheet
        open={leagueOpen}
        gameId={leagueGame}
        myName={app.name || 'بازیکن'}
        onClose={() => setLeagueOpen(false)}
        onPickGame={(g) => setLeagueGame(g)}
      />

      {PLAYABLE_IDS.length === 0 && null}
      {list.length === 0 && (
        <div className="mt-10 flex flex-col items-center text-center">
          <div className="empty-float text-[48px]">🕹️</div>
          <div className="mt-2 text-[15px] font-semibold">{cat === 'fav' ? t('هنوز علاقه‌مندی نداری', 'No favorites yet') : t('بازی‌ای پیدا نشد', 'No games found')}</div>
          <div className="mt-1 text-[12.5px] text-white/45">{cat === 'fav' ? t('روی ❤️ بازی‌ها بزن تا اینجا ذخیره شوند', 'Tap ❤️ on a game to save it here') : t('عبارت دیگری را جستجو کنید', 'Try a different search')}</div>
        </div>
      )}
      {globalOff && (
        <div className="mt-4 flex items-center gap-2 rounded-[20px] border border-amber-400/25 bg-amber-500/10 px-4 py-3 text-[13px] text-amber-200">
          <Sparkles size={16} />
          {t('حالت تعمیر کل سایت فعال است — مدیر می‌تواند بخش‌ها را یکی‌یکی روشن کند', 'Site-wide maintenance is on — the admin re-enables sections one by one')}
        </div>
      )}
    </ScreenScroll>
  );
}

function GameCard({ game, idx, globalOff, offlineOff, batteryEmpty, disabled, onOpen }: { game: CatalogGame; idx: number; globalOff: boolean; offlineOff: boolean; batteryEmpty: boolean; disabled: boolean; onOpen: () => void }) {
  const { t, num, tl, digits, isFa } = useLang();
  const { favorites, toggleFav, name: playerName } = useApp();
  /* v58: رنک شخصی همین بازی — با امتیاز صفر چیپ نمی‌گیرد تا کارت تازه‌کار شلوغ نشود */
  const rankStats = useGameRank(playerName, game.id);
  const rankTier = rankStats.pts > 0 ? rankTierOf(rankStats.pts) : null;
  const gShield = rankTier ? shieldForRankTierId(rankTier.id) : null; /* v83: نشان سپری */
  const rankPos = rankStats.pts > 0 ? gameRankLeaderboard(game.id, 9999).findIndex((r) => r.name === (playerName || 'بازیکن')) + 1 : 0;
  const fav = favorites.includes(game.id);
  const off = disabled || (globalOff && !game.special);
  /* v98: کلید خاموش/روشن بازی‌های آفلاین — فقط بازی‌های آفلاین قفل می‌شوند، رویدادها نه */
  /* v99: بازی‌های آنلاین‌محور (بمب رویال) با کلید بازی‌های آفلاین قفل نمی‌شوند */
  const offlineLocked = offlineOff && !game.special && !game.onlineOnly;
  const batteryLocked = batteryEmpty && !game.special;
  const accent = game.cover?.from ?? '#7c3aed';
  const accent2 = game.cover?.to ?? '#1e1b4b';
  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.94, y: 12 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ delay: Math.min(idx * 0.045, 0.4), duration: 0.35, ease: 'easeOut' }}
      role="button"
      tabIndex={0}
      onClick={() => { if (!batteryLocked) onOpen(); /* v98: قفل آفلاین با توست مرکزی بازخورد می‌دهد */ }}
      onKeyDown={(e) => e.key === 'Enter' && !batteryLocked && onOpen()}
      data-testid={`game-card-${game.id}`}
      aria-label={tl(game.name)}
      title={tl(game.name)}
      className={cn(
        'game-card group relative cursor-pointer overflow-hidden rounded-[24px] border border-white/10 transition active:scale-[0.97]',
        (off || batteryLocked || offlineLocked) && 'saturate-50',
        batteryLocked && 'cursor-not-allowed opacity-75',
        offlineLocked && 'cursor-not-allowed opacity-70',
      )}
      style={{
        background: `linear-gradient(165deg, ${accent}38 0%, ${accent}14 42%, #14102a 100%)`,
        boxShadow: `0 16px 38px -20px ${accent}88, inset 0 1px 0 rgba(255,255,255,.06)`,
      }}
    >
      {/* accent glow blob */}
      <div className="pointer-events-none absolute -top-14 start-1/2 h-40 w-40 -translate-x-1/2 rounded-full blur-2xl rtl:translate-x-1/2" style={{ background: `${accent}55`, opacity: 0.6 }} />
      {/* shine sweep on hover */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="banner-shine absolute -inset-y-8 w-1/3 rotate-12 opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
      </div>

      <div className="relative flex aspect-[5/6] flex-col">
        {/* hero art */}
        <div className="relative flex flex-1 items-center justify-center overflow-hidden">
          {/* v57: لوگوی رسمی کامل با object-contain — کاشی شناور روی گرادیان کارت */}
          {game.img ? (
            <GameCover game={game} className="absolute inset-0 p-1.5 object-contain transition duration-500 group-hover:scale-110" />
          ) : (
            <>
              <div className="absolute inset-0" style={{ background: `radial-gradient(circle at 50% 30%, ${accent2}66, transparent 70%)` }} />
              <span
                className="relative select-none text-[58px] leading-none drop-shadow-[0_10px_24px_rgba(0,0,0,.6)] transition-transform duration-500 group-hover:-rotate-6 group-hover:scale-115"
                aria-hidden
              >
                {game.cover.emoji}
              </span>
              {/* orbit ring */}
              <span className="pointer-events-none absolute h-24 w-24 rounded-full border border-dashed border-white/15 transition-transform duration-[2.5s] group-hover:rotate-90" aria-hidden />
            </>
          )}
          {rankTier && rankChipOn() && (
            /* v58 فیکس: چیپ رنک نباید کلیک را بلعاید کند — لمس آن هم شیت بازی را باز می‌کند
               v81: کلید نمایش چیپ رنک از استودیو به‌روزرسانی */
            /* v67: چیپ جمع‌وجورتر شد تا با عنوان هنر کارت تداخل نکند */
            <button
              type="button"
              data-testid={`rank-chip-${game.id}`}
              className="absolute bottom-2 start-2 flex items-center gap-1.5 rounded-full py-0.5 ps-1 pe-2.5 font-black backdrop-blur-md transition-transform active:scale-95"
              style={{
                color: rankTier.color,
                background: 'linear-gradient(180deg, rgba(12,10,26,.86), rgba(4,3,12,.92))',
                border: `1.2px solid ${rankTier.color}66`,
                boxShadow: `0 4px 13px -4px ${rankTier.color}99, inset 0 1px 0 rgba(255,255,255,.14)`,
              }}
            >
              <span
                className="grid h-[26px] w-[26px] shrink-0 place-items-center rounded-full"
                style={{
                  background: `radial-gradient(circle at 30% 25%, ${rankTier.color}44, rgba(0,0,0,.62) 72%)`,
                  boxShadow: `0 0 9px ${rankTier.color}66, inset 0 0 0 1.5px ${rankTier.color}77`,
                }}
              >
                {gShield && <RankShield variant={gShield.variant} stars={gShield.stars} size={20} glow={false} />}
              </span>
              <span className="flex flex-col items-start leading-none">
                <span className="text-[10.5px] font-black tracking-tight drop-shadow-[0_1px_4px_rgba(0,0,0,.8)]">{isFa ? rankTier.fa : rankTier.en}</span>
                <span className="mt-0.5 flex items-center gap-1 text-[8.5px] font-bold text-white/70">
                  <span className="tabular-nums" dir="ltr">{digits(rankStats.pts)}</span>
                  {rankPos > 0 && <span className="tabular-nums text-white/50" dir="ltr">#{digits(rankPos)}</span>}
                </span>
              </span>
            </button>
          )}
          {game.badge && <Badge kind={game.badge} className="absolute start-2.5 top-2.5" />}
          {off && (
            <span className="absolute inset-x-0 top-1/2 mx-auto w-fit rounded-full bg-black/70 px-3 py-1 text-[11px] font-bold text-amber-300 backdrop-blur">
              🛠️ {ts82('gateMaintText', '').trim() || t('حالت تعمیر', 'Maintenance')}
            </span>
          )}
          {offlineLocked && !off && (
            <span data-testid="offline-lock" className="absolute inset-x-3 top-1/2 mx-auto flex w-fit -translate-y-1/2 items-center gap-1.5 rounded-full bg-black/75 px-3 py-1.5 text-[10.5px] font-bold text-violet-200 ring-1 ring-violet-400/40 backdrop-blur">
              <Power size={11} />
              {t('بازی‌های آفلاین خاموش است', 'Offline games are off')}
            </span>
          )}
          {batteryLocked && !off && (
            <span className="absolute inset-x-3 top-1/2 mx-auto flex w-fit -translate-y-1/2 items-center gap-1.5 rounded-full bg-black/75 px-3 py-1.5 text-[10.5px] font-bold text-rose-200 ring-1 ring-rose-400/40 backdrop-blur" data-testid="battery-lock">
              <Lock size={11} />
              {t('باتری خالی — تا شارژ بعدی', 'Battery empty — wait for charge')}
            </span>
          )}
          <button
            onClick={(e) => {
              e.stopPropagation();
              toggleFav(game.id);
            }}
            aria-label="favorite"
            className="absolute end-2.5 top-2.5 grid h-8 w-8 place-items-center rounded-full bg-black/45 backdrop-blur transition active:scale-75 hover:bg-black/60"
          >
            <Heart size={15} className={fav ? 'fill-rose-500 text-rose-500 drop-shadow-[0_0_6px_rgba(244,63,94,.7)]' : 'text-white'} />
          </button>
        </div>

        {/* bottom info — v67: برای بازی‌هایی که هنر رسمی‌شان نام دارد، عنوان تکراری حذف شد؛
            فقط بازی‌های بی‌تصویر (اموجی) عنوان گرادیانی می‌گیرند تا صفحه جمع‌وجور بماند.
            نام بازی با sr-only و aria-label برای دسترس‌پذیری و جستجو حفظ می‌شود. */}
        <div className="relative p-3 pt-0">
          {game.img && <span className="sr-only">{tl(game.name)}</span>}
          {!game.img && (
            <div
              className="truncate text-[16.5px] font-black tracking-tight"
              style={{
                backgroundImage: `linear-gradient(92deg, #ffffff 12%, ${accent} 55%, ${accent2} 100%)`,
                WebkitBackgroundClip: 'text',
                backgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                filter: 'drop-shadow(0 2px 8px rgba(0,0,0,.8))',
              }}
            >
              {tl(game.name)}
            </div>
          )}
          <span
            className="mt-1 block h-[2.5px] w-11 rounded-full"
            style={{ background: `linear-gradient(90deg, ${accent}, ${accent2}00)`, boxShadow: `0 0 8px ${accent}88` }}
            aria-hidden
          />
          <div className="mt-1.5 flex items-center gap-1.5 truncate text-[10.5px] text-white/50">
            <Sparkles size={10} className="shrink-0" style={{ color: accent }} />
            <span className="truncate">{tl(game.tagline)}</span>
          </div>
          <div className="mt-2 flex items-center justify-between gap-2">
            <span
              className={cn(
                'flex h-8 items-center gap-1.5 rounded-full px-3 text-[11.5px] font-extrabold shadow-lg transition active:scale-95',
                off || batteryLocked || offlineLocked ? 'bg-white/10 text-white/50' : 'bg-linear-to-b from-white to-white/85 text-[#161228] group-hover:shadow-[0_6px_18px_-4px_rgba(255,255,255,.35)]',
              )}
            >
              {batteryLocked ? <Lock size={12} /> : offlineLocked ? <Power size={12} /> : <Play size={12} fill="currentColor" />}
              {batteryLocked ? t('قفل', 'Locked') : offlineLocked ? t('خاموش', 'Off') : t('شروع', 'Play')}
            </span>
            {game.players > 0 ? (
              <span className="flex shrink-0 items-center gap-1 rounded-full bg-black/40 px-2 py-1 text-[10px] font-bold tabular-nums backdrop-blur">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative h-1.5 w-1.5 rounded-full bg-emerald-400" />
                </span>
                {num(game.players)}
              </span>
            ) : (
              <span className="truncate text-[9.5px] text-white/35">{tl(game.provider)}</span>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
