/* ————————————————— v91 — نوار پیام ناظران و مدیران (TickerBar) — بازطراحی لوکس —————————————————
   نوار حرکتی (marquee) بالای همهٔ صفحه‌های اصلی کلاب: پیام‌های کادر — مالک،
   مدیر ارشد، ناظر و Operator — به‌صورت قطعه‌های رنگیِ در حال حرکت نمایش داده می‌شود.
   بازطراحی v91 به درخواست مالک («نوار بالا رو خیلی قشنگ‌تر طراحی کن»):
   · پیل شیشه‌ای چندلایه با هالهٔ طلایی-بنفش-فیروزه‌ای و خط مویی گرادیانی
   · چراغ بیکون با حلقهٔ پینگ نبض‌دار + چیپ «زنده/LIVE» با نقطهٔ چشمک‌زن
   · هر پیام در نوار = نقطهٔ رنگی لحن + متن + جداکنندهٔ الماسی
   · شیت پیام‌ها: سرلوحهٔ گرادیانی + کارت‌های رسمی با آیکون لحن، آواتار حرفِ
     اول نویسنده، چیپ عنوان، ساعت و ورش‌دستگی ورود پله‌ای
   · لمس نوار = باز شدن فهرست کامل پیام‌های فعال
   · hover/لمس نگه‌داشته = توقف حرکت برای خواندن راحت
   · احترام کامل به prefers-reduced-motion و سطح انیمیشن کاربر (حالت ساکن)
   · با کلید پنل مدیریت (settings.tickerEnabled) کلاً جمع می‌شود
———————————————————————————————————————————————————————————— */

import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell, Crown, Megaphone, ShieldAlert, Sparkles, X } from 'lucide-react';
import { useApp } from '@/lib/store';
import { useLang } from '@/lib/i18n';
import { usePrefs } from '@/game/prefs';
import { TICKER_TONE_LABEL, useTicker, type TickerItem, type TickerTone } from '@/game/ticker';
import { fmtNum } from '@/game/format';

const timeOf = (ts: number, fa: boolean): string =>
  new Date(ts).toLocaleTimeString(fa ? 'fa-IR' : 'en-US', { hour: '2-digit', minute: '2-digit' });

const toneOf = (it: TickerItem) => TICKER_TONE_LABEL[it.tone] ?? TICKER_TONE_LABEL.info;

/* v91: آیکون هر لحن — اطلاعیه/رویداد/هشدار/ViP */
function ToneIcon({ tone, size = 11 }: { tone: TickerTone; size?: number }) {
  if (tone === 'event') return <Sparkles size={size} />;
  if (tone === 'warn') return <ShieldAlert size={size} />;
  if (tone === 'vip') return <Crown size={size} />;
  return <Bell size={size} />;
}

/* ————— قطعهٔ پیام در نوار متحرک: نقطهٔ لحن + متن + جداکننده ————— */
function Seg({ it }: { it: TickerItem }) {
  const tone = toneOf(it);
  return (
    <span className="mod-ticker-seg">
      <i className="mod-ticker-dot" aria-hidden style={{ background: tone.color, boxShadow: `0 0 8px ${tone.color}` }} />
      <span className="mod-ticker-text">{it.text}</span>
      <span className="mod-ticker-sep" aria-hidden>◆</span>
    </span>
  );
}

/* ————— مسیر متحرک: دو نیمهٔ یکسان برای چرخش بی‌درز ————— */
function TickerRun({ active, staticMode, sig }: { active: TickerItem[]; staticMode: boolean; sig: string }) {
  if (staticMode) return <span className="mod-ticker-text static">{active[0]?.text}</span>;
  const renderHalf = (hidden: boolean) => (
    <span className="mod-ticker-half" aria-hidden={hidden || undefined}>
      {active.map((it) => <Seg key={it.id} it={it} />)}
    </span>
  );
  return (
    <span className="mod-ticker-track" key={sig}>
      {renderHalf(false)}
      {renderHalf(true)}
    </span>
  );
}

/* ————— کارت رسمی هر پیام در شیت ————— */
function TickerCard({ it, fa, i }: { it: TickerItem; fa: boolean; i: number }) {
  const tone = toneOf(it);
  const initial = (it.author || '').trim().charAt(0).toUpperCase() || '◆';
  return (
    <motion.div
      className="mod-ticker-card"
      style={{ ['--tk-c' as string]: tone.color }}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(i * 0.045, 0.32), duration: 0.2, ease: 'easeOut' }}
    >
      <div className="flex items-center gap-2">
        <span
          className="mod-ticker-toneico"
          style={{ background: `${tone.color}20`, color: tone.color, borderColor: `${tone.color}59` }}
          aria-hidden
        >
          <ToneIcon tone={it.tone} />
        </span>
        <span
          className="shrink-0 rounded-full px-1.5 py-0.5 text-[9.5px] font-black"
          style={{ color: tone.color, background: `${tone.color}1c`, border: `1px solid ${tone.color}46` }}
        >
          {fa ? tone.fa : tone.en}
        </span>
        <span className="mod-ticker-ava" aria-hidden style={{ background: `linear-gradient(140deg, ${tone.color}, ${tone.color}7a)` }}>
          {initial}
        </span>
        <span className="truncate text-[11.5px] font-black text-white/90">{it.author}</span>
        <span className="mod-ticker-role" aria-hidden>{it.role}</span>
        <span className="mod-ticker-time" aria-hidden>{timeOf(it.ts, fa)}</span>
      </div>
      <p className="mt-2 whitespace-pre-wrap text-[12.5px] leading-relaxed text-white/85">{it.text}</p>
    </motion.div>
  );
}

export function TickerBar() {
  const { t, isFa, digits } = useLang();
  const [prefs] = usePrefs();
  const { items } = useTicker();
  const app = useApp();
  const [expanded, setExpanded] = useState(false);
  const active = useMemo(() => items.filter((i) => i.active), [items]);
  const sig = useMemo(() => active.map((i) => i.id).join('|'), [active]);
  /* v89: تغییر صفحه = بسته شدن شیت پیام‌ها — شیت هرگز روی صفحهٔ تازه نمی‌ماند */
  useEffect(() => { setExpanded(false); }, [app.screen]);
  if (active.length === 0) return null;

  const staticMode = prefs.anim !== 'full';

  return (
    <div className="mod-ticker-wrap" data-testid="mod-ticker">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        aria-label={t('نوار پیام ناظران و مدیران', 'Moderators & management ticker')}
        className="mod-ticker"
        data-testid="mod-ticker-bar"
      >
        <span className="mod-ticker-head" aria-hidden>
          <Megaphone size={14} />
          <i className="mod-ticker-ping" />
        </span>
        <span className="mod-ticker-live" aria-hidden>
          <i className="mod-ticker-live-dot" />
          {t('زنده', 'LIVE')}
        </span>
        <span className="mod-ticker-viewport">
          <TickerRun active={active} staticMode={staticMode} sig={sig} />
        </span>
        <span className="mod-ticker-count" aria-hidden>{digits(active.length)}</span>
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div
            key="ticker-sheet"
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="mod-ticker-sheet"
            data-testid="mod-ticker-sheet"
          >
            {/* v91: سرلوحهٔ گرادیانی شیت */}
            <div className="mod-ticker-headbar">
              <span className="mod-ticker-headbar-glow" aria-hidden />
              <span className="mod-ticker-headbar-ico" aria-hidden><Megaphone size={16} /></span>
              <div className="min-w-0 flex-1">
                <div className="mod-ticker-headbar-title">{t('پیام‌های ناظران و مدیران', 'Messages from moderators & management')}</div>
                <div className="mod-ticker-headbar-sub">{t('اعلام‌های رسمی کادر بمب کلاب', 'Official staff announcements of BombClub')}</div>
              </div>
              <button
                onClick={() => setExpanded(false)}
                aria-label={t('بستن', 'Close')}
                className="mod-ticker-close"
              >
                <X size={14} />
              </button>
            </div>
            <div className="no-scrollbar max-h-[46vh] space-y-2 overflow-y-auto px-3 pb-3 pt-2.5">
              {active.map((it: TickerItem, i: number) => (
                <TickerCard key={it.id} it={it} fa={isFa} i={i} />
              ))}
              <div className="mod-ticker-foot">
                {t(`${fmtNum(active.length)} پیام فعال از کادر کلاب — تنظیم از پنل مدیریت`, `${active.length} active staff messages — managed in the admin panel`)}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ————— نسخهٔ جمع‌وجور برای سرلوحهٔ بازی (Play) — همان داده، بدون شیت ————— */
export function TickerMini() {
  const { items } = useTicker();
  const [prefs] = usePrefs();
  const active = useMemo(() => items.filter((i) => i.active), [items]);
  const sig = useMemo(() => active.map((i) => i.id).join('|'), [active]);
  if (active.length === 0) return null;
  const staticMode = prefs.anim !== 'full';
  return (
    <div className="mod-ticker mini" data-testid="mod-ticker-mini" aria-hidden>
      <span className="mod-ticker-head"><Megaphone size={12} /><i className="mod-ticker-ping" /></span>
      <span className="mod-ticker-viewport">
        <TickerRun active={active} staticMode={staticMode} sig={sig} />
      </span>
    </div>
  );
}
