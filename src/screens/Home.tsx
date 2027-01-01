import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { AnimatePresence, motion, type PanInfo } from 'framer-motion';
import { Bomb, Bot, Coins, Eye, Flame, ScrollText, Sparkles, Target, Trophy, WifiOff, Zap } from 'lucide-react';
import { useApp } from '@/lib/store';
import { sfx } from '@/game/sound';
import { useSupportThreadOf } from '@/game/support';
import { useLang } from '@/lib/i18n';
import { tuneBool, tuneStr, useTuneVersion } from '@/lib/tune'; /* v81+82: استودیو به‌روزرسانی */
import { isVip } from '@/game/vip'; /* v82 */
import { Crown, Users } from 'lucide-react';
import { IMG } from '@/lib/assets';
import promoBanner from '@/assets/promo-banner.jpg';
import { CATALOG } from '@/lib/catalog';
import { pad2, splitTime, useNow } from '@/lib/hooks';
import { Badge, GameCover, BombVerifiedTick, BombBotName, SectionHeader } from '@/ui/kit';
import { ScreenScroll, TopBar } from '@/ui/Chrome';
import { fmtMG } from '@/game/format';
import { Pay3DCardArt } from '@/components/Pay3D';
import { SECTIONS_FA } from '@/game/admin';
import { cn } from '@/utils/cn';
import { ProHub } from '@/components/ProHub';


function PromoBanner() {
  return (
    <a href="https://t.me/bombclub_bot" target="_blank" rel="noreferrer" className="block overflow-hidden rounded-[20px] border border-amber-300/25 shadow-lg shadow-black/40">
      <img src={promoBanner} alt="بنر تبلیغاتی بمب کلاب" className="block w-full" />
    </a>
  );
}

export function HomeScreen() {
  /* v82: ویجت‌های تازهٔ خانه + خط خبری — همه با کلید استودیو */
  const widgets = tuneStr('homeWidgets', 'compact');
  const news = tuneStr('homeNewsLine', '').trim();
  return (
    <ScreenScroll>
      <TopBar />
      <div className="home-stagger space-y-3">
        <HomeGreeting />
        <DailyMission />
        <PromoBanner />
        <ProHub />
        <MaintenanceBanner />
        <AnnouncementBanner />
        {tuneBool('homeOnlineChip', true) && <ChampionsTicker />}
        {/* v99: جای‌به‌جایی به درخواست کاربر — «بازی‌های آفلاین» بالا (جای بنر چرخان)،
            بنر چرخان پایین (جای بازی‌ها) — بازیکن اول بازی‌ها را می‌بیند */}
        <OfflineGamesStrip />
        {news && (
          <div className="home-news-line flex items-center gap-2 rounded-[18px] border border-white/10 bg-white/[0.04] px-4 py-2.5 text-[12px] font-semibold text-white/70" data-testid="home-news-line">
            <Sparkles size={13} className="shrink-0 text-amber-300" />
            <span className="min-w-0 flex-1 truncate">{news}</span>
          </div>
        )}
        {widgets !== 'hidden' && <HomeWidgetRow full={widgets === 'full'} />}
        <ActionCards />
        <TournamentCard />
        <HeroCarousel />
        <Footer />
      </div>
    </ScreenScroll>
  );
}

/* ————— v82: ردیف ویجت‌های تازهٔ خانه — میان‌بر لیگ، ViP، کادر و فصل ————— */
function HomeWidgetRow({ full }: { full: boolean }) {
  const { t } = useLang();
  const { navigate, open, name } = useApp();
  const myVip = isVip(name || '');
  const season = tuneStr('evtBannerText', '').trim();
  const tile = (on: boolean) => cn('home-widget relative flex flex-col items-start gap-1 rounded-[20px] border border-white/10 px-3.5 py-3 text-start transition active:scale-[0.97]', !on && 'opacity-55');
  return (
    <div className={cn('grid gap-2', full ? 'grid-cols-2' : 'grid-cols-4')}>
      {tuneBool('homeLeagueTile', true) && (
        <button type="button" data-testid="home-widget-league" onClick={() => { sfx.click(); navigate('games'); }} className={tile(true)} title={t('لیگ بازی‌ها — جدول رسمی هر بازی', 'Game leagues — the official table')}>
          <Trophy size={17} className="text-amber-300" />
          <b className="text-[11.5px] font-black leading-tight">{full ? t('لیگ بازی‌ها', 'Game Leagues') : t('لیگ', 'League')}</b>
          <small className="text-[9px] leading-tight text-white/45">{t('جدول رنک', 'rank table')}</small>
        </button>
      )}
      {tuneBool('homeVipTile', true) && (
        <button type="button" data-testid="home-widget-vip" onClick={() => { sfx.click(); open('store'); }} className={tile(myVip)}>
          <Crown size={17} className="text-amber-300" />
          <b className="text-[11.5px] font-black leading-tight">{full ? (myVip ? t('فروشگاه ViP', 'ViP Shop') : t('اکانت ViP', 'ViP account')) : 'ViP'}</b>
          <small className="text-[9px] leading-tight text-white/45">{myVip ? t('عضو ویژه ✓', 'member ✓') : t('ویژه‌شو', 'go ViP')}</small>
        </button>
      )}
      {tuneBool('homeCrewTile', true) && (
        <button type="button" data-testid="home-widget-crew" onClick={() => { sfx.click(); navigate('live'); }} className={tile(true)}>
          <Users size={17} className="text-sky-300" />
          <b className="text-[11.5px] font-black leading-tight">{full ? t('کادر تیم', 'Game Team') : t('کادر', 'Crew')}</b>
          <small className="text-[9px] leading-tight text-white/45">{t('باشگاه آنلاین', 'online club')}</small>
        </button>
      )}
      {tuneBool('homeSeasonTile', true) && season !== '' && (
        <button type="button" data-testid="home-widget-season" onClick={() => { sfx.click(); navigate('games'); }} className={tile(true)}>
          <Zap size={17} className="text-emerald-300" />
          <b className="line-clamp-1 text-[11.5px] font-black leading-tight">{t('رویداد', 'Event')}</b>
          <small className="line-clamp-1 text-[9px] leading-tight text-white/45">{season}</small>
        </button>
      )}
    </div>
  );
}

/* ————— v68: سلام روز + زنجیرهٔ روزانه + آمار هفته — خانه حالا صبح/عصر را می‌داند ————— */

function DailyMission() {
  const { mission, navigate } = useApp();
  const { t, digits } = useLang();
  if (!mission) return null;
  const pct = Math.min(100, Math.round((mission.progress / mission.target) * 100));
  return (
    <button onClick={() => navigate('live')} className="mission-card flex w-full items-center gap-3 px-4 py-3 text-start transition active:scale-[.99]">
      <span className="mission-icon grid h-12 w-12 shrink-0 place-items-center rounded-2xl"><Target size={26} strokeWidth={2.4} /></span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center justify-between gap-2">
          <b className="truncate text-[14px] font-black">{t('مأموریت امروز', "Today's mission")}: {mission.title}</b>
          <b className="flex shrink-0 items-center gap-1 rounded-full bg-amber-400/20 px-2 py-0.5 text-[11px] font-black text-amber-300"><Coins size={13} />+{digits(String(mission.reward))} B</b>
        </span>
        <span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-white/10">
          <span className="block h-full rounded-full bg-gradient-to-l from-amber-300 to-orange-500 transition-all" style={{ width: `${pct}%` }} />
        </span>
        <span className="mt-1 block text-[11px] font-bold text-white/55">
          {mission.claimed ? t('✅ انجام شد! جایزه به حسابت اومد', '✅ Done! Reward credited') : `${digits(String(mission.progress))} / ${digits(String(mission.target))} · ${t('بزن بریم بازی آنلاین', 'Tap to play online')}`}
        </span>
      </span>
    </button>
  );
}

function HomeGreeting() {
  const { name, events } = useApp();
  const { t, num, digits } = useLang();
  /* زنجیرهٔ بازدید روزانه — در حافظهٔ محلی می‌ماند و روزی یک پله بالا می‌رود */
  const streak = useMemo(() => {
    try {
      const today = new Date().toDateString();
      const raw = JSON.parse(localStorage.getItem('bombclub-visit-streak') || '{}');
      if (raw.last === today) return Math.max(1, Number(raw.n) || 1);
      const yest = new Date(Date.now() - 864e5).toDateString();
      const n = raw.last === yest ? (Number(raw.n) || 0) + 1 : 1;
      localStorage.setItem('bombclub-visit-streak', JSON.stringify({ last: today, n }));
      return n;
    } catch { return 1; }
  }, []);
  const h = new Date().getHours();
  const greet = h < 5 ? { fa: t('هنوز بیداری قهرمان؟', 'Still up, champion?'), en: 'night', ic: '💣' } : h < 12 ? { fa: t('صبحت بخیر قهرمان', 'Morning, champion'), en: 'morning', ic: '💣' } : h < 19 ? { fa: t('وقت ترکوندنه', 'Time to blast'), en: 'afternoon', ic: '💣' } : { fa: t('شب بازی شروع شد', 'Game night is on'), en: 'night', ic: '💣' };
  /* آمار هفتهٔ اخیر از رویدادهای واقعی بازیکن */
  const weekAgo = Date.now() - 7 * 864e5;
  const wk = events.events.filter((e) => e.ts >= weekAgo);
  const wkGold = wk.reduce((s, e) => s + (e.gold && e.gold > 0 ? e.gold : 0), 0);
  return (
    <div className="greet-card flex items-center gap-3 px-4 py-3">
      <span className="greet-bomb grid h-12 w-12 shrink-0 place-items-center rounded-2xl text-white"><Bomb size={27} strokeWidth={2.2} /></span>
      <div className="min-w-0 flex-1">
        <div className="greet-title truncate text-[17px] font-black">
          {greet.fa}{tuneBool('homeGreetName', true) && name ? `، ${name}` : ''} 👋
        </div>
        <div className="truncate text-[11.5px] text-white/55">{t('بزن بریم؛ رفقا منتظرن، تورنمنت ساعت ۸ 🔥', 'Let\'s go — friends are waiting, tournament at 8 🔥')}</div>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        <span className={cn('flex items-center gap-1 rounded-full bg-orange-500/15 px-2.5 py-1 text-[10.5px] font-black text-orange-300 ring-1 ring-orange-400/30', !tuneBool('uiStreakFlame', true) && 'hidden')} data-testid="streak-flame-chip" title={t('روزهای پیوستهٔ بازدید', 'Daily visit streak')}>
          <Flame size={13} className="streak-flame" />
          <span className="tabular-nums" dir="ltr">{digits(String(streak))}</span>
          {t('روز', 'day')}
        </span>
        {wk.length > 0 && (
          <span className="rounded-full bg-white/[.06] px-2.5 py-1 text-[9.5px] font-bold text-white/60 ring-1 ring-white/10 tabular-nums">
            {num(wk.length)} {t('رویداد این هفته', 'events this week')}{wkGold > 0 ? ` · +${num(wkGold)} 🪙` : ''}
          </span>
        )}
      </div>
    </div>
  );
}

/* ---------------- maintenance banner (حالت تعمیر) ---------------- */
function MaintenanceBanner() {
  const { admin, navigate, isAdmin } = useApp();
  const { t } = useLang();
  const off = useMemo(() => {
    const s = admin.settings;
    const list: string[] = [];
    if (s.maintenance) return [t('همهٔ بخش‌ها', 'All sections')];
    for (const [k, v] of Object.entries(s.gameMaintenance ?? {})) if (v === false) list.push(SECTIONS_FA[k] ?? k);
    if (!s.storeEnabled) list.push(SECTIONS_FA.store);
    if (!s.treasureEnabled) list.push(SECTIONS_FA.treasure);
    return list;
  }, [admin, t]);
  if (off.length === 0 || !isAdmin) return null; /* v92: بنر تعمیر و مسیر ادمین فقط برای مالک */
  return (
    <button onClick={() => navigate('admin')} className="flex w-full items-center gap-2.5 rounded-[20px] border border-amber-400/25 bg-amber-500/10 px-4 py-3 text-start">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-amber-400/20 text-amber-300">🛠️</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13.5px] font-bold text-amber-200">{t('حالت تعمیر فعال است', 'Maintenance mode is on')}</span>
        <span className="block truncate text-[11.5px] text-amber-200/70">{off.join(' · ')}</span>
      </span>
    </button>
  );
}

/* ---------------- v33: اطلاعیهٔ کلاب — بنر دستور مدیر ---------------- */
const ANNOUNCE_TONE = {
  info: { icon: '📣', cls: 'border-sky-400/25 bg-sky-500/10 text-sky-200', sub: 'اطلاعیه' },
  event: { icon: '🎉', cls: 'border-violet-400/25 bg-violet-500/10 text-violet-200', sub: 'رویداد' },
  warn: { icon: '⚠️', cls: 'border-amber-400/25 bg-amber-500/10 text-amber-200', sub: 'هشدار' },
} as const;

function AnnouncementBanner() {
  useTuneVersion(); /* v81: واکنش زنده به استودیو به‌روزرسانی */
  const { admin } = useApp();
  const { t } = useLang();
  const [closed, setClosed] = useState<string | null>(null);
  const a = admin.settings.announce;
  /* v81: سنجاق اطلاعیهٔ کادر در خانه از استودیو به‌روزرسانی */
  if (!tuneBool('evtAnnouncePin', true)) return null;
  if (!a?.active || !a.text?.trim()) return null;
  const key = `${a.tone}-${a.text}`;
  if (closed === key) return null;
  const tone = ANNOUNCE_TONE[a.tone];
  return (
    <div className={cn('flex w-full items-center gap-2.5 rounded-[20px] border px-4 py-3', tone.cls)}>
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/10">{tone.icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[11px] font-bold opacity-70">{t(tone.sub, a.tone === 'info' ? 'Notice' : a.tone === 'event' ? 'Event' : 'Warning')} · {t('مدیریت کلاب', 'Club management')}</span>
        <span className="block whitespace-pre-wrap text-[13px] font-semibold leading-relaxed">{a.text}</span>
      </span>
      <button
        onClick={() => setClosed(key)}
        aria-label={t('بستن اطلاعیه', 'Dismiss announcement')}
        className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white/10 text-[13px] font-bold transition active:scale-90"
      >
        ×
      </button>
    </div>
  );
}

/* ---------------- champions marquee (تالار افتخارات) ---------------- */
function ChampionsTicker() {
  const { fame } = useApp();
  const items = fame.length > 0 ? fame.slice(0, 8) : [];
  if (items.length === 0) return null;
  const list = [...items, ...items];
  return (
    <div className="fade-x -mx-4 overflow-hidden">
      <div className="flex w-max py-0.5 ltr:animate-marquee rtl:animate-marquee-rtl">
        {list.map((w, i) => (
          <div key={`${w.id}-${i}`} className="glass-lite me-2 flex shrink-0 items-center gap-2.5 rounded-full py-1 pe-4 ps-1">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-amber-400/20 text-amber-300">
              <Trophy size={16} />
            </span>
            <div className="leading-tight">
              <div className="text-[13px] font-semibold">{w.champion}</div>
              <div className="text-[11.5px] tabular-nums text-white/50">
                {w.title} · +{fmtMG(w.gold)}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------- hero carousel ---------------- */
function HeroCarousel() {
  const { t, isFa } = useLang();
  const { navigate, open, tour, balance, setProfileTab } = useApp();
  const [i, setI] = useState(0);
  const slides = [
    {
      img: IMG.tournament,
      flip: true,
      pos: '72% 40%',
      bottom: false,
      title: tour ? t('تورنومنت\nفعال است!', 'Tournament\nis live!') : t('تورنومنت\nباشگاه', 'Club\nTournament'),
      sub: tour
        ? t('با بلیط وارد لابی شو و صندوقچهٔ جایزه را ببر', 'Enter the lobby with a ticket and take the prize chest')
        : t('مدیر کلاب هر لحظه می‌تواند تورنومنت برگزار کند', 'The club admin can host a tournament anytime'),
      cta: t('مشاهده تورنومنت', 'View tournament'),
      go: () => open('tournament'),
    },
    {
      img: IMG.hero,
      flip: true,
      pos: '72% 50%',
      bottom: false,
      title: t('شارژ کن.\nبچرخان. ببر.', 'Top up.\nSpin. Win.'),
      sub: t('هر بمب گلد فقط ۲۵٬۰۰۰ تومان — موجودی فعلی', 'Each BombGold is only 25,000 Toman — current balance'),
      cta: `${t('بمب گلد شما', 'Your BombGold')}: ${fmtMG(balance)}`,
      go: () => {
        setProfileTab('wallet');
        navigate('profile');
      },
    },
    {
      img: IMG.live,
      flip: false,
      pos: '28% 40%',
      bottom: true,
      title: t('باشگاه آنلاین', 'Online club'),
      sub: t('میز بساز، کد بده، با دوستانت بازی کن', 'Host a table, share the code, play with friends'),
      cta: t('ورود به باشگاه', 'Enter the club'),
      go: () => navigate('live'),
    },
  ];
  const count = slides.length;
  useEffect(() => {
    const id = window.setTimeout(() => setI((v) => (v + 1) % count), 6000);
    return () => window.clearTimeout(id);
  }, [i, count]);
  const s = slides[i];
  const onDragEnd = (_: unknown, info: PanInfo) => {
    const dx = info.offset.x * (isFa ? -1 : 1);
    if (dx < -50) setI((v) => (v + 1) % count);
    else if (dx > 50) setI((v) => (v - 1 + count) % count);
  };
  return (
    <div className="relative h-[324px] overflow-hidden rounded-[30px] border border-white/10 bg-[#120d2c] shadow-[0_24px_50px_-24px_rgba(124,58,237,0.8)] hero-parallax">
      <AnimatePresence initial={false}>
        <motion.div
          key={i}
          className="absolute inset-0 touch-pan-y"
          initial={{ opacity: 0, scale: 1.08 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.5 } }}
          transition={{ duration: 0.8, ease: [0.2, 0.7, 0.2, 1] }}
          drag="x"
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.18}
          onDragEnd={onDragEnd}
        >
          <img src={s.img} alt="" draggable={false} className={cn('absolute inset-0 h-full w-full object-cover', s.flip && 'rtl:-scale-x-100')} style={{ objectPosition: s.pos }} />
          {s.bottom ? (
            <div className="absolute inset-0 bg-linear-to-t from-[#0b0820] via-[#0b0820]/60 to-transparent" />
          ) : (
            <div className="absolute inset-0 bg-linear-to-r from-[#0b0820]/95 via-[#0b0820]/50 to-transparent rtl:bg-linear-to-l" />
          )}
          <div className={cn('relative z-10 flex h-full flex-col p-[22px]', s.bottom && 'justify-end pb-6')}>
            <h2 className={cn('whitespace-pre-line font-extrabold drop-shadow-[0_4px_18px_rgba(0,0,0,.55)]', isFa ? 'text-[33px] leading-[1.35]' : 'text-[40px] leading-[1.02] tracking-tight')}>{s.title}</h2>
            <p className="mt-3 max-w-[70%] text-[14px] leading-snug text-white/80">{s.sub}</p>
            <button onClick={s.go} className={cn('btn-dark relative h-[56px] w-fit overflow-hidden rounded-full px-9 text-[15px] font-semibold transition active:scale-95', s.bottom ? 'mt-4' : 'mt-auto')}>
              <span className="relative z-10">{s.cta}</span>
              <span className="animate-shine pointer-events-none absolute inset-y-0 -left-1/2 w-1/3 bg-linear-to-r from-transparent via-white/20 to-transparent" />
            </button>
          </div>
        </motion.div>
      </AnimatePresence>
      <div className="pointer-events-none absolute -end-12 -top-16 h-44 w-44 rounded-full bg-fuchsia-500/25 blur-3xl" />
      <div className="absolute bottom-6 end-6 z-20 flex gap-1.5">
        {slides.map((_, k) => (
          <button key={k} aria-label={`slide ${k + 1}`} onClick={() => setI(k)} className={cn('h-1.5 rounded-full transition-all duration-300', k === i ? 'w-6 bg-white' : 'w-1.5 bg-white/60')} />
        ))}
      </div>
    </div>
  );
}

/* ---------------- deposit / treasure action cards ---------------- */
function ActionCard({ title, sub, img, pos, bg, glow, onClick, art }: { title: string; sub: string; img: string; pos: string; bg: string; glow: string; onClick: () => void; art?: ReactNode }) {
  return (
    <button
      onClick={onClick}
      className="home-action group relative flex h-[108px] w-full items-center overflow-hidden rounded-[26px] border border-white/10 text-start shadow-[0_16px_34px_-18px_rgba(0,0,0,.9)] transition active:scale-[0.98]"
      style={{ background: bg }}
    >
      <span className="pointer-events-none absolute inset-0 bg-linear-to-b from-white/[0.09] to-transparent" />
      <span className="pointer-events-none absolute end-10 top-1/2 h-28 w-32 -translate-y-1/2 rounded-full blur-2xl" style={{ background: glow }} />
      {art ?? (
        <img
          src={img}
          alt=""
          draggable={false}
          className="absolute end-0 top-0 h-full w-[48%] object-cover transition duration-500 group-hover:scale-105 ltr:[mask-image:linear-gradient(to_left,black_55%,transparent)] rtl:[mask-image:linear-gradient(to_right,black_55%,transparent)]"
          style={{ objectPosition: pos }}
        />
      )}
      <span className="relative z-10 block ps-5">
        <span className="block text-[17px] font-bold">{title}</span>
        <span className="mt-1 block text-[13.5px] text-white/60">{sub}</span>
      </span>
    </button>
  );
}

function ActionCards() {
  const { t } = useLang();
  const { navigate, open, treasure, sectionEnabled, setProfileTab } = useApp();
  /* fix: was inverted (`!maintenance`) and flagged the treasure as closed in normal mode */
  const treasureOff = !sectionEnabled('treasure');
  const storeOff = !sectionEnabled('store');
  return (
    <>
      <ActionCard
        title={t('بازی سریع', 'Quick play')}
        sub={t('از بنرها انتخاب کن و آنی آنلاین بازی کن', 'Pick a banner and go online instantly')}
        img={IMG.bannerHokm}
        pos="62% 42%"
        bg="linear-gradient(100deg,#123a35 0%,#14523f 45%,#0f4c4a 100%)"
        glow="rgba(16,185,129,.55)"
        onClick={() => navigate('quick')}
      />
      <ActionCard
        title={t('شارژ بمب گلد', 'Top up BombGold')}
        sub={t('کارت‌به‌کارت یا تتر · آنی', 'Card or USDT · instant')}
        img={IMG.deposit}
        pos="50% 30%"
        bg="linear-gradient(100deg,#272463 0%,#34328a 45%,#3f3a9e 100%)"
        glow="rgba(168,85,247,.55)"
        onClick={() => {
          setProfileTab('wallet');
          navigate('profile');
        }}
        art={
          /* v37: کارت سه‌بعدی شناور شارژ — همان هویت بصری کادر شارژ در بقیهٔ صفحات */
          <span className="p3-homeart" aria-hidden>
            <Pay3DCardArt holder="BOMBCLUB" badge={undefined} />
          </span>
        }
      />
      <ActionCard
        title={t('مسیر گنجینهٔ روزانه', 'Daily Treasure Path')}
        sub={
          treasureOff
            ? t('در حالت تعمیر است', 'Under maintenance')
            : `${t('امروز', 'Today')}: ${treasure.played}/10 ${t('بازی', 'games')} · ${treasure.claimed.length} ${t('صندوق باز شد', 'chests opened')}`
        }
        img={IMG.verify}
        pos="50% 32%"
        bg="linear-gradient(100deg,#1d2559 0%,#283a86 50%,#24307a 100%)"
        glow="rgba(59,130,246,.5)"
        onClick={() => open('treasure')}
      />
      <ActionCard
        title={t('فروشگاه اقلام ظاهری', 'Cosmetics store')}
        sub={
          storeOff
            ? t('توسط مدیر بسته شده است', 'Closed by the admin')
            : t('میز کارتی، زمینه، مهر و تاس — با بمب گلد', 'Card tables, backgrounds, checkers & dice — in BombGold')
        }
        img={IMG.slots}
        pos="50% 42%"
        bg="linear-gradient(100deg,#31194f 0%,#4c2a7a 50%,#5f3595 100%)"
        glow="rgba(217,70,239,.5)"
        onClick={() => open('store')}
      />
    </>
  );
}

/* ---------------- tournament card (بلیط + لابی + بمبات) ---------------- */
function TournamentCard() {
  const { t, digits } = useLang();
  const { open, tour, ticket, admin } = useApp();
  const now = useNow(1000);
  const closed = admin.settings.maintenance || admin.settings.gameMaintenance?.tournament;

  if (!tour) {
    return (
      <div className="relative overflow-hidden rounded-[28px] border border-white/10">
        <img src={IMG.tournament} alt="" draggable={false} className="absolute inset-0 h-full w-full object-cover rtl:-scale-x-100" style={{ objectPosition: '80% 30%' }} />
        <div className="absolute inset-0 bg-linear-to-r from-[#0d0a24] via-[#0d0a24]/80 to-transparent rtl:bg-linear-to-l" />
        <div className="relative p-5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 px-2.5 py-1 text-[11px] font-bold text-amber-300">
            <Trophy size={13} /> {t('تورنومنت', 'TOURNAMENT')}
          </span>
          <h3 className="mt-2 text-[22px] font-extrabold">{t('منتظر تورنومنت بعدی باش', 'Wait for the next event')}</h3>
          <div className="text-[12px] text-white/55">{t('مدیر کلاب زمان و بازی تورنومنت را تعیین می‌کند', 'The admin sets the game and start time')}</div>
          <div className="mt-3 flex items-center gap-1.5 text-[12px] font-semibold text-white/75">
            <Bot size={14} className="text-emerald-300" />
            <BombBotName size={14} />
          </div>
        </div>
      </div>
    );
  }

  const left = splitTime(tour.startsAt - now);
  const parts = [
    { v: left.d, l: t('روز', 'days') },
    { v: left.h, l: t('ساعت', 'hrs') },
    { v: left.m, l: t('دقیقه', 'min') },
    { v: left.s, l: t('ثانیه', 'sec') },
  ];
  const mine = tour.participants.some((p) => p.you);
  const hasTicket = !!ticket && ticket.tourId === tour.id;
  const prize = tour.chestGold;

  return (
    <div className="relative overflow-hidden rounded-[28px] border border-white/10">
      <img src={IMG.tournament} alt="" draggable={false} className="absolute inset-0 h-full w-full object-cover rtl:-scale-x-100" style={{ objectPosition: '80% 30%' }} />
      <div className="absolute inset-0 bg-linear-to-r from-[#0d0a24] via-[#0d0a24]/80 to-transparent rtl:bg-linear-to-l" />
      <div className="relative p-5">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 px-2.5 py-1 text-[11px] font-bold text-amber-300">
            <Trophy size={13} /> {t('تورنومنت', 'TOURNAMENT')}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/90 px-2 py-0.5 text-[10px] font-black text-white">
            {t('بمبات', 'BombBot')} <BombVerifiedTick size={12} />
          </span>
        </div>
        <h3 className="mt-2 text-[22px] font-extrabold">{tour.title}</h3>
        <div className="text-[12px] text-white/55">{t('مجموع صندوقچهٔ جایزه', 'Prize chest total')}</div>
        <div className="gold-text text-[28px] font-black leading-tight" dir="ltr">
          {fmtMG(prize)}
        </div>
        {tour.status === 'lobby' && !closed && (
          <div className="mt-3 flex gap-1.5">
            {parts.map((p) => (
              <div key={p.l} className="w-[52px] rounded-xl border border-white/10 bg-black/45 py-1.5 text-center backdrop-blur">
                <div className="text-[16px] font-bold tabular-nums">{digits(pad2(p.v))}</div>
                <div className="text-[9.5px] text-white/50">{p.l}</div>
              </div>
            ))}
          </div>
        )}
        <div className="mt-2 text-[12px] text-white/60">
          {t('ظرفیت', 'Capacity')}: {digits(tour.participants.length)}/{digits(tour.capacity)}
        </div>
        <button
          onClick={() => open('tournament')}
          className={cn(
            'mt-4 h-11 rounded-full px-6 text-[14px] font-bold transition active:scale-95',
            tour.status === 'finished' ? 'glass-lite text-white/80' : hasTicket ? 'border border-emerald-400/30 bg-emerald-500/20 text-emerald-300' : 'btn-primary',
          )}
        >
          {tour.status === 'finished' ? t('آرشیو تورنومنت', 'Tournament archive') : tour.status === 'live' ? t('ورود به مسابقه', 'Enter the match') : hasTicket || mine ? t('لابی تورنومنت ✓', 'Lobby ✓') : t('دریافت بلیط و عضویت', 'Get ticket & join')}
        </button>
      </div>
    </div>
  );
}

/* ---------------- v99: بازی‌های آفلاین — جای بنر چرخان نشست؛ عنوان صریح آفلاین ---------------- */
function OfflineGamesStrip() {
  const { t, num, tl } = useLang();
  const { navigate, openGame } = useApp();
  /* v99: همهٔ ۷ بازی — بمب رویال هم در ویترین خانه */
  const list = CATALOG.filter((g) => !g.special).slice(0, 7);
  return (
    <section className="pt-3">
      <SectionHeader
        title={t('بازی‌های آفلاین', 'Offline games')}
        icon={<WifiOff size={17} className="text-violet-300" />}
        action={t('همه بازی‌ها', 'See all')}
        onAction={() => navigate('games')}
      />
      <div className="mt-2 flex items-center gap-2 text-[11px] font-semibold text-white/45">
        <span className="flex items-center gap-1 rounded-full border border-violet-400/30 bg-violet-500/15 px-2 py-0.5 text-[9.5px] font-black text-violet-200">
          <WifiOff size={9} />
          {t('آفلاین · روی دستگاه شما', 'Offline · on your device')}
        </span>
        <span>{t('مقابل ربات بمب، بدون اینترنت — برای بازی آنلاین به «بازی سریع آنلاین» بروید', 'Against Bomb bots, no internet — for online play use Quick online play')}</span>
      </div>
      <div className="no-scrollbar -mx-4 mt-3 flex snap-x gap-3 overflow-x-auto px-4 pb-1">
        {list.map((g) => (
          <button key={g.id} onClick={() => openGame(g.id as 'hokm')} className="group w-[136px] shrink-0 snap-start text-start">
            <div className="relative h-[164px] overflow-hidden rounded-[22px] border border-white/10">
              {/* v57: لوگوی رسمی کامل با object-contain */}
              <GameCover game={g} className="absolute inset-0 p-1.5 object-contain transition duration-500 group-hover:scale-105" />
              <div className="absolute inset-0 bg-linear-to-t from-black/70 to-transparent" />
              {g.badge && <Badge kind={g.badge} className="absolute start-2 top-2" />}
              <span className="absolute bottom-2 end-2 grid h-8 w-8 place-items-center rounded-full bg-white text-black opacity-0 shadow-lg transition group-hover:opacity-100">
                <Eye size={14} />
              </span>
            </div>
            <div className="mt-2 truncate text-[13.5px] font-semibold">{tl(g.name)}</div>
            <div className="flex items-center gap-1.5 text-[11.5px] text-white/50">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              {num(g.players)} {t('نفر', 'playing')}
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}

function Footer() {
  const { navigate, open, admin, name, isAdmin } = useApp();
  const { t, digits } = useLang();
  /* v51: نشان ناخواندهٔ پاسخ کادر روی تراشهٔ بمبات */
  const supUnread = useSupportThreadOf(name || '').unread;
  return (
    <div className="flex flex-col items-center gap-2 py-6 text-center">
      <div className="flex items-center justify-center gap-2">
        <button onClick={() => open('treasure')} className="glass-lite flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12px] font-semibold text-white/80">
          <Sparkles size={14} className="text-sky-300" /> {t('مسیر گنجینه', 'Treasure path')}
        </button>
        <button onClick={() => open('support')} className="glass-lite relative flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12px] font-semibold text-white/80">
          <Bot size={14} className="text-emerald-300" /> {t('بمبات', 'BombBot')}
          {supUnread > 0 && <span data-testid="home-bombbot-dot" className="absolute -top-1 -end-1 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-rose-500 px-1 text-[9px] font-black text-white ring-2 ring-[#0e0c22]">{digits(supUnread)}</span>}
        </button>
        {/* v89: ورود سریع به اساسنامهٔ کامل کلاب */}
        <button onClick={() => navigate('rules')} data-testid="home-rules-chip" className="glass-lite flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12px] font-semibold text-white/80">
          <ScrollText size={14} className="text-amber-300" /> {t('قوانین کلاب', 'Club rules')}
        </button>
        {admin.settings.maintenance && isAdmin && ( /* v92: مسیر ادمین فقط برای مالک */
          <button onClick={() => navigate('admin')} className="glass-lite flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12px] font-semibold text-amber-300">
            🛠️ {t('حالت تعمیر', 'Maintenance')}
          </button>
        )}
      </div>
      <div className="mt-1 flex items-center gap-2 text-white/45">
        <span className="text-[12px]">{t('بمب کلاب؛ جایی که رفقا جمعن 💣', 'BombClub — where friends gather 💣')}</span>
      </div>
      <div className="footer-ver-chip rounded-full bg-white/[.05] px-3.5 py-1.5 text-[11px] font-bold text-white/45 ring-1 ring-white/10">
        {t('هر شب ساعت ۸ تورنمنت · هر روز ۵ گلد جایزه 🎁', 'Tournament nightly at 8 · 5 gold daily bonus 🎁')}
      </div>
      <div className="text-[11px] text-white/25">© 2026 BombClub</div>
    </div>
  );
}
