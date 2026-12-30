import { useState } from 'react';
import { motion } from 'framer-motion';
import { Bot, Globe, Timer, Trophy, Users, Zap, type LucideIcon } from 'lucide-react';
import { useApp, type QuickGame } from '@/lib/store';
import { useLang } from '@/lib/i18n';
import { IMG } from '@/lib/assets';
import { CATALOG } from '@/lib/catalog';
import { Sheet, SectionHeader } from '@/ui/kit';
import { ScreenScroll, TopBar } from '@/ui/Chrome';
import { cn } from '@/utils/cn';

/** بنرهای رسمی بازی‌ها — official promo banners, one per quick-play game */
const BANNERS: Record<QuickGame, string> = {
  hokm: IMG.bannerHokm,
  shelem: IMG.bannerShelem,
  spades: IMG.bannerSpades,
  football: IMG.bannerFootball,
  backgammon: IMG.bannerBackgammon,
  paintball: IMG.bannerPaintball,
  royale: IMG.bannerRoyale,
};

interface QuickEntry {
  id: QuickGame;
  /** admin maintenance key of the game itself */
  section: string;
  /** needs the club online switch (باشگاه آنلاین) on top of the game switch */
  usesOnline: boolean;
  /** short format label shown under the banner name */
  format: string;
  /** can choose between 2 and 4 real players */
  sizeable: boolean;
}

const ORDER: QuickEntry[] = [
  { id: 'royale', section: 'royale', usesOnline: true, format: '۱ به ۱ آنلاین · نبرد برج‌ها', sizeable: false },
  { id: 'hokm', section: 'hokm', usesOnline: true, format: 'مسابقهٔ ۳ دسته', sizeable: true },
  { id: 'shelem', section: 'shelem', usesOnline: true, format: 'مسابقهٔ ۳ دسته', sizeable: true },
  { id: 'spades', section: 'spades', usesOnline: true, format: 'مسابقهٔ ۳ دسته', sizeable: true },
  { id: 'football', section: 'fingersoccer', usesOnline: false, format: '۱ به ۱ · تا ۳ گل', sizeable: false },
  { id: 'paintball', section: 'paintball', usesOnline: false, format: '۴ به ۴ · تا پایان دور', sizeable: false },
  { id: 'backgammon', section: 'backgammon', usesOnline: true, format: 'تک‌بازی آنلاین', sizeable: false },
];

const STEPS: { icon: LucideIcon; title: string; sub: string }[] = [
  { icon: Trophy, title: '۱ · بازی را انتخاب کن', sub: 'از بنرهای بازی' },
  { icon: Globe, title: '۲ · وارد صف آنلاین شو', sub: 'اتصال مستقیم بازیکن‌ها' },
  { icon: Zap, title: '۳ · مسابقه شروع می‌شود', sub: 'حریف واقعی یا ربات بمب' },
];

export function QuickScreen() {
  const { t, num, digits, tl } = useLang();
  const { online, sectionEnabled, openQuick, navigate, admin } = useApp();
  const [sel, setSel] = useState<QuickGame | null>(null);
  const [size, setSize] = useState<2 | 4>(2);
  const onlineOff = !sectionEnabled('online');
  /* v33: بازی‌های خاموش‌شدهٔ بازی سریع + طول مسابقه از پنل مدیریت */
  const qh = admin.settings.quickHands;
  const quickOff = (id: QuickGame) => (admin.settings.quickPerGame as Record<string, boolean | undefined>)[id] === false;
  const fmtFor = (id: QuickGame): [string, string] => {
    if (id === 'royale') return ['۱ به ۱ آنلاین · نبرد برج‌ها', '1v1 online · tower duel'];
    if (id === 'backgammon') return ['تک‌بازی آنلاین', 'Single online game'];
    if (id === 'football') return ['۱ به ۱ · تا ۳ گل', '1v1 · first to 3 goals'];
    if (id === 'paintball') return ['۴ به ۴ · رنک‌دار', '4v4 · ranked'];
    return qh === 0
      ? ['مسابقهٔ کامل', 'Full match']
      : qh === 5
        ? ['مسابقهٔ ۵ دسته', '5-hand match']
        : ['مسابقهٔ ۳ دسته', '3-hand match'];
  };
  const visible = ORDER.filter((e) => !quickOff(e.id));

  return (
    <ScreenScroll>
      <TopBar />

      {/* ————— hero ————— */}
      <div className="relative mt-1 overflow-hidden rounded-[30px] border border-white/10 p-5 shadow-[0_24px_50px_-24px_rgba(16,185,129,0.55)]" style={{ background: 'linear-gradient(135deg,#0b3b33 0%,#0e2a4d 48%,#2a1660 100%)' }}>
        <div className="pointer-events-none absolute -end-10 -top-14 h-44 w-44 rounded-full bg-emerald-400/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-16 -start-8 h-40 w-40 rounded-full bg-violet-500/25 blur-3xl" />
        <div className="relative flex items-center gap-3">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-[18px] bg-linear-to-br from-emerald-400 to-teal-600 shadow-[0_10px_24px_-8px_rgba(16,185,129,.9)]">
            <Zap size={24} fill="currentColor" className="text-white" />
          </span>
          <div className="min-w-0 flex-1">
            {/* v98: عنوان صریح «بازی سریع آنلاین» — بازیکن بداند این مسیر آنلاین و با حریف واقعی است */}
            <div className="flex items-center gap-2">
              <h1 className="text-[23px] font-black leading-tight">{t('بازی سریع آنلاین', 'Quick online play')}</h1>
              <span className="flex shrink-0 items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-black text-emerald-200">
                <Globe size={10} />
                {t('آنلاین', 'Online')}
              </span>
            </div>
            <span className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-black/35 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300 backdrop-blur">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
              </span>
              {num(online)} {t('بازیکن آنلاین', 'players online')}
            </span>
          </div>
        </div>
        <p className="relative mt-3.5 text-[13.5px] leading-relaxed text-white/75">
          {t(
            'بازی‌ات را از بنرها انتخاب کن و بدون کد و بدون انتظار، همین حالا به‌صورت آنلاین بازی کن.',
            'Pick a game from the banners and play online instantly — no codes, no waiting.',
          )}
        </p>
        <div className="relative mt-4 grid grid-cols-3 gap-2">
          {STEPS.map((s) => (
            <div key={s.title} className="rounded-[18px] border border-white/10 bg-black/30 p-2.5 backdrop-blur">
              <s.icon size={17} className="text-emerald-300" />
              <div className="mt-1.5 text-[11.5px] font-bold leading-snug">{t(s.title, s.title)}</div>
              <div className="mt-0.5 text-[10px] leading-snug text-white/50">{t(s.sub, s.sub)}</div>
            </div>
          ))}
        </div>
      </div>

      {onlineOff && (
        <div className="mt-3 flex items-center gap-2 rounded-[20px] border border-amber-400/25 bg-amber-500/10 px-4 py-3 text-[13px] text-amber-200">
          🛠️ {t('باشگاه آنلاین در حالت تعمیر است — تا باز شدن بخش، بازی‌های کارتی آنلاین غیرفعال‌اند', 'The online club is under maintenance — online card tables are off until it reopens')}
        </div>
      )}

      {/* ————— banners ————— */}
      <SectionHeader
        title={t('بنر بازی‌ها', 'Game banners')}
        icon={<Zap size={18} className="text-emerald-400" />}
        action={t('بازی‌های آفلاین', 'Offline games')}
        onAction={() => navigate('games')}
      />
      <div className="mt-3 space-y-3.5">
        {visible.map((e, i) => {
          const cat = CATALOG.find((g) => g.id === e.id);
          const gameOff = !sectionEnabled(e.section);
          const off = gameOff || (e.usesOnline && onlineOff);
          const fmt = fmtFor(e.id);
          return (
            <motion.button
              key={e.id}
              type="button"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.05 * i, duration: 0.35, ease: 'easeOut' }}
              onClick={() => { if (!off) { setSize(2); setSel(e.id); } }}
              className={cn(
                'group relative block w-full overflow-hidden rounded-[26px] border border-white/10 text-start shadow-[0_18px_40px_-22px_rgba(0,0,0,.95)] transition active:scale-[0.982]',
                off && 'cursor-not-allowed',
              )}
              aria-label={`${cat ? tl(cat.name) : e.id} — ${fmt[0]}`}
            >
              <img src={BANNERS[e.id]} alt={cat?.name.fa ?? e.id} draggable={false} className={cn('w-full object-cover transition duration-500 group-hover:scale-[1.025]', off && 'opacity-45 grayscale')} />
              <div className="pointer-events-none absolute inset-0 bg-linear-to-t from-black/55 via-transparent to-black/25" />

              {/* live players chip */}
              {cat && cat.players > 0 && !off && (
                <span className="absolute start-3 top-3 flex items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1 text-[10.5px] font-bold text-white/90 backdrop-blur">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399]" />
                  <span className="tabular-nums">{num(cat.players)}</span>
                  <span className="text-white/65">{t('در حال بازی', 'playing')}</span>
                </span>
              )}

              {/* format chip */}
              {!off && (
                <span className="absolute end-3 top-3 flex items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1 text-[10.5px] font-bold text-white/90 backdrop-blur">
                  <Timer size={11} className="text-emerald-300" />
                  {t(fmt[0], fmt[1])}
                </span>
              )}

              {/* maintenance overlay */}
              {off && (
                <span className="absolute inset-x-0 top-1/2 mx-auto w-fit -translate-y-1/2 rounded-full bg-black/70 px-3.5 py-1.5 text-[11.5px] font-bold text-amber-300 backdrop-blur">
                  🛠️ {t('حالت تعمیر — به‌زودی برمی‌گردد', 'Under maintenance — back soon')}
                </span>
              )}

              {/* bottom meta strip */}
              <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 px-4 pb-3">
                <span className="truncate text-[12.5px] font-semibold text-white/85">{cat ? tl(cat.provider) : ""}</span>
                <span className="flex shrink-0 items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-black text-[#10231d]">
                  <Zap size={11} fill="currentColor" />
                  {t('شروع بازی آنلاین', 'Start online')}
                </span>
              </div>
            </motion.button>
          );
        })}
      </div>

      {/* ————— v94: قاعدهٔ تازهٔ بازی سریع — فقط بازیکن واقعی ————— */}
      <div className="mt-4 flex items-start gap-2.5 rounded-[20px] border border-white/10 bg-white/[0.04] px-4 py-3">
        <Globe size={16} className="mt-0.5 shrink-0 text-emerald-300" />
        <p className="text-[12px] leading-relaxed text-white/60">
          {t(
            'بازی‌های کارتی بازی سریع فقط با بازیکن واقعی شروع می‌شوند — ربات جایی ندارد؛ اگر حریف همان لحظه نباشد، جستجو خودکار ادامه و تلاش مجدد می‌شود تا واقعی پیدا شود.',
            'Quick-play card tables start with real players only — no bots; if nobody is searching right now, the search keeps retrying automatically until a real player joins.',
          )}
        </p>
      </div>
      <div className="pb-2 pt-1 text-center text-[11px] text-white/30">{digits('BombClub · v102')} {t('· بازی سریع آنلاین', '· Quick online play')}</div>

      {/* ————— launch config sheet ————— */}
      <Sheet open={!!sel} onClose={() => setSel(null)}>
        {sel && <QuickConfig game={sel} size={size} setSize={setSize} onLaunch={() => { setSel(null); openQuick(sel, size); }} />}
      </Sheet>
    </ScreenScroll>
  );
}

/* ————— launch config sheet ————— */
function QuickConfig({ game, size, setSize, onLaunch }: { game: QuickGame; size: 2 | 4; setSize: (s: 2 | 4) => void; onLaunch: () => void }) {
  const { t, num, tl } = useLang();
  const { sectionEnabled, admin } = useApp();
  const entry = ORDER.find((e) => e.id === game)!;
  const cat = CATALOG.find((g) => g.id === game)!;
  const gameOff = !sectionEnabled(entry.section);
  const onlineOff = entry.usesOnline && !sectionEnabled('online');
  const off = gameOff || onlineOff;
  const isFootball = game === 'football';
  const isBg = game === 'backgammon';
  const isPb = game === 'paintball';
  const isRoyale = game === 'royale';
  const fmt: [string, string] = game === 'royale'
    ? ['۱ به ۱ آنلاین · نبرد برج‌ها', '1v1 online · tower duel']
    : game === 'backgammon'
    ? ['تک‌بازی آنلاین', 'Single online game']
    : game === 'football'
      ? ['۱ به ۱ · تا ۳ گل', '1v1 · first to 3 goals']
      : game === 'paintball'
        ? ['۴ به ۴ · رنک‌دار', '4v4 · ranked']
        : admin.settings.quickHands === 0
        ? ['مسابقهٔ کامل', 'Full match']
        : admin.settings.quickHands === 5
          ? ['مسابقهٔ ۵ دسته', '5-hand match']
          : ['مسابقهٔ ۳ دسته', '3-hand match'];

  return (
    <div className="px-5 pb-8">
      <div className="relative mt-1 h-[150px] overflow-hidden rounded-[24px] border border-white/10">
        <img src={BANNERS[game]} alt={cat.name.fa} draggable={false} className="absolute inset-0 h-full w-full object-cover" />
      </div>
      <div className="mt-3 flex items-center justify-between gap-2">
        <h3 className="text-[20px] font-extrabold">{tl(cat.name)}</h3>
        <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-300">
          <Timer size={11} />
          {t(fmt[0], fmt[1])}
        </span>
      </div>
      <p className="mt-0.5 text-[11.5px] text-white/50">{tl(cat.provider)}</p>

      {!isFootball && !isBg && !isPb && !isRoyale && (
        <>
          <div className="mt-4 text-[13px] font-bold text-white/80">{t('تعداد بازیکن واقعی', 'Real players at the table')}</div>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {([2, 4] as const).map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setSize(n)}
                className={cn(
                  'rounded-[18px] border px-3 py-2.5 text-center transition active:scale-[0.97]',
                  size === n ? 'border-emerald-400/50 bg-emerald-500/15' : 'border-white/10 bg-white/[0.04]',
                )}
              >
                <Users size={15} className={cn('mx-auto', size === n ? 'text-emerald-300' : 'text-white/55')} />
                <b className="mt-1 block text-[13.5px] font-bold">{t(`${n} نفره`, `${n} players`)}</b>
                <small className="mt-0.5 block text-[10.5px] leading-snug text-white/50">
                  {n === 2 ? t('شما و یک حریف واقعی روبه‌رو — بدون ربات', 'you and one real opponent facing you — no bots') : t('۴ بازیکن واقعی', '4 real players')}
                </small>
              </button>
            ))}
          </div>
        </>
      )}

      <div className="mt-3.5 flex items-start gap-2.5 rounded-[18px] border border-white/10 bg-white/[0.04] px-3.5 py-3">
        {isFootball ? <Globe size={15} className="mt-0.5 shrink-0 text-emerald-300" /> : <Bot size={15} className="mt-0.5 shrink-0 text-emerald-300" />}
        <p className="text-[11.5px] leading-relaxed text-white/60">
          {isRoyale
            ? t('نبرد ۱به۱ آنلاین بمب رویال — اتاق بساز و کدش را برای حریف بفرست، یا با کد وارد نبرد حریف شو؛ هر دو روی یک نقشه و با دیک خودت. حریف واقعی، رنک کامل.', 'Bomb Royale 1v1 online — create a room and share the code with your rival, or join theirs with a code; same map, your own deck, a real opponent and full rank.')
            : isFootball
              ? t('جستجوی خودکار حریف روی سرورهای زندهٔ فوتبال انگشتی؛ بعد از اتصال، زمین، تیم و شکل‌مربی را انتخاب می‌کنی.', 'Auto matchmaking on the live finger-football servers; after connecting you pick the pitch, team and coach formation.')
              : isBg
                ? t('تک‌بازی آنلاین نرد فقط با حریف واقعی؛ اگر حریفی در صف نباشد، جستجو خودکار ادامه پیدا می‌کند.', 'Online 1v1 backgammon with a real opponent only; if nobody is in the queue the search keeps retrying automatically.')
                : isPb
                  ? t('نبرد ۴به۴ رنگ‌پاشی با ربات‌های بمب — زمین را رنگ کن یا تیم حریف را حذف کن؛ برد در حالت رنک‌دار امتیاز رنک کامل می‌دهد.', '4v4 paint war against Bomb bots — paint the turf or eliminate the rival team; a ranked win grants full rank points.')
                  : t('حریف‌ها به‌صورت تصادفی از بین بازیکنانی که همین حالا در صف هستند انتخاب می‌شوند.', 'Opponents are matched randomly from players currently in the queue.')}
        </p>
      </div>

      {off && (
        <div className="mt-3 rounded-[18px] border border-amber-400/25 bg-amber-500/10 px-4 py-3 text-[12.5px] text-amber-200">
          🛠️ {gameOff
            ? t('این بازی در حالت تعمیر است — به‌زودی برمی‌گردد', 'This game is under maintenance — back soon')
            : t('باشگاه آنلاین در حالت تعمیر است', 'The online club is under maintenance')}
        </div>
      )}

      <button
        type="button"
        onClick={onLaunch}
        disabled={off}
        className="mt-4 flex h-14 w-full items-center justify-center gap-2 rounded-full text-[15.5px] font-black text-white transition active:scale-[0.98] disabled:opacity-45"
        style={{ background: 'linear-gradient(135deg,#10b981 0%,#0d9488 55%,#059669 100%)', boxShadow: '0 16px 34px -14px rgba(16,185,129,.8)' }}
      >
        <Zap size={18} fill="currentColor" />
        {isFootball || isPb || isRoyale ? t('ورود سریع به بازی', 'Quick-enter game') : t('شروع جستجوی بازیکن', 'Start player search')}
      </button>
      <p className="mt-2 text-center text-[11px] text-white/45">
        {num(cat.players)} {t('بازیکن در این بازی · ورودی رایگان', 'players in this game · free entry')}
      </p>
    </div>
  );
}
