/* ————————————————— v89 — حالت GoD «چشم خدا» — کنسول نظارت کامل —————————————————
   فقط برای حساب مالک (adminRole === 'owner'):
   · گوی چشم شناور — فقط وقتی GoD روشن است برای خودِ مالک دیده می‌شود
   · کنسول با چهار تب: نمای کلی / بازی‌ها / پیام‌ها / کاربران
   · نظارت بدون دیده شدن: خواندن دفتر پیام‌ها هیچ اثری روی گفت‌وگوها ندارد
   · طراحی «سامانهٔ نظارتی» حرفه‌ای: زمینهٔ شب کهکشانی، تایل‌های آماری، ردیف‌های شیشه‌ای
———————————————————————————————————————————————————————————— */

import { useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity, Ban, Battery, Eye, EyeOff, Gamepad2, Landmark, LayoutDashboard, Megaphone,
  MessageSquare, ScrollText, ShieldAlert, Sparkles, Trophy, Users, X, Zap, type LucideIcon,
} from 'lucide-react';
import { useApp } from '@/lib/store';
import { useLang } from '@/lib/i18n';
import { useGod, godLog } from '@/game/god';
import { useWatchLog, watchClear, WATCH_KIND_LABEL, type WatchKind } from '@/game/watchLog';
import { vipMembers, useVipVersion } from '@/game/vip';
import { loadModLog, MOD_ACTION_LABEL } from '@/game/modLog';
import { gameRankLeaderboard, GAME_RANK_LABEL } from '@/game/gameRank';
import { useTickets } from '@/game/tickets';
import { levelOf } from '@/game/club';
import { fmtNum, fmtMG } from '@/game/format';
import { sfx } from '@/game/sound';
import { cn } from '@/utils/cn';

/* ————— وضعیت باز بودن کنسول — استور کوچک تا گوی و کنسول هم‌گام بمانند ————— */
let consoleOpen = false;
let consoleVersion = 0;
const consoleListeners = new Set<() => void>();
export function setGodConsoleOpen(v: boolean): void {
  if (consoleOpen === v) return;
  consoleOpen = v;
  consoleVersion++;
  consoleListeners.forEach((l) => l());
}
const subscribeConsole = (l: () => void): (() => void) => {
  consoleListeners.add(l);
  return () => consoleListeners.delete(l);
};
const consoleOpenOf = (): number => consoleVersion;

/* ————— تایل آماری ————— */
function StatTile({ icon: Icon, label, value, hint, tone = 'violet' }: { icon: LucideIcon; label: string; value: string; hint?: string; tone?: 'violet' | 'amber' | 'cyan' | 'rose' | 'emerald' }) {
  const toneMap: Record<string, string> = {
    violet: '#c4b5fd', amber: '#fcd34d', cyan: '#7dd3fc', rose: '#fda4af', emerald: '#86efac',
  };
  const c = toneMap[tone];
  return (
    <div className="god-tile" style={{ ['--gt-c' as string]: c }}>
      <div className="flex items-center gap-1.5">
        <span className="god-tile-ico"><Icon size={13} /></span>
        <span className="truncate text-[10px] font-bold text-white/55">{label}</span>
      </div>
      <div className="mt-1 text-[17px] font-black tabular-nums" style={{ color: c }}>{value}</div>
      {hint && <div className="mt-0.5 truncate text-[9px] text-white/35">{hint}</div>}
    </div>
  );
}

function GodRow({ icon: Icon, title, sub, side }: { icon: LucideIcon; title: ReactNode; sub?: ReactNode; side?: ReactNode }) {
  return (
    <div className="god-row">
      <span className="god-row-ico"><Icon size={13} /></span>
      <div className="min-w-0 flex-1">
        <div className="truncate text-[12px] font-bold text-white/85">{title}</div>
        {sub && <div className="truncate text-[10px] text-white/45">{sub}</div>}
      </div>
      {side}
    </div>
  );
}

const Chip = ({ ok, children }: { ok: boolean; children: ReactNode }) => (
  <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-[9.5px] font-black ring-1', ok ? 'bg-emerald-400/15 text-emerald-200 ring-emerald-300/30' : 'bg-rose-400/15 text-rose-200 ring-rose-300/30')}>
    {children}
  </span>
);

type GodTab = 'overview' | 'games' | 'messages' | 'users';

export function GodConsole() {
  const app = useApp();
  const { t, isFa, digits, num } = useLang();
  const god = useGod();
  useVipVersion();
  const openVersion = useSyncExternalStore(subscribeConsole, consoleOpenOf, consoleOpenOf);
  const [tab, setTab] = useState<GodTab>('overview');
  const [kindFilter, setKindFilter] = useState<WatchKind | 'all'>('all');
  /* تیک زندهٔ سبک — آمار و دفترها تازه می‌شوند */
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setTick((v) => v + 1), 3000);
    return () => window.clearInterval(id);
  }, []);

  const owner = app.isAdmin && app.adminRole === 'owner';
  const open = owner && god.on && consoleOpen;
  const watch = useWatchLog();
  const tickets = useTickets();
  const vips = useMemo(() => vipMembers(), [openVersion, god.on]);
  const modlog = useMemo(() => (open ? loadModLog().slice(-8).reverse() : []), [open, openVersion]);

  if (!owner || !open) return null;

  const st = app.admin.settings;
  const filtered = kindFilter === 'all' ? watch : watch.filter((w) => w.kind === kindFilter);
  const games = Object.keys(GAME_RANK_LABEL);
  const openTickets = tickets.filter((x) => x.status === 'open');
  const clock = (ts: number) => new Date(ts).toLocaleTimeString(isFa ? 'fa-IR' : 'en-US', { hour: '2-digit', minute: '2-digit' });

  const tabs: { id: GodTab; label: string; icon: LucideIcon }[] = [
    { id: 'overview', label: t('نمای کلی', 'Overview'), icon: LayoutDashboard },
    { id: 'games', label: t('بازی‌ها', 'Games'), icon: Gamepad2 },
    { id: 'messages', label: t('پیام‌ها', 'Messages'), icon: MessageSquare },
    { id: 'users', label: t('کاربران', 'Users'), icon: Users },
  ];

  return (
    <AnimatePresence>
      <motion.div
        key="god-console"
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 18 }}
        transition={{ duration: 0.22, ease: 'easeOut' }}
        className="absolute inset-0 z-[92] flex flex-col god-bg"
        data-testid="god-console"
        dir={isFa ? 'rtl' : 'ltr'}
      >
        {/* سرلوحه */}
        <div className="god-head shrink-0 px-4 pb-3 pt-[calc(env(safe-area-inset-top,0px)+14px)]">
          <div className="flex items-center gap-3">
            <span className="god-eye-ico"><Eye size={22} /></span>
            <div className="min-w-0 flex-1">
              <div className="text-[10.5px] font-bold tracking-[0.18em] text-amber-200/70" dir="ltr">GoD MODE — {t('فقط مالک', 'OWNER ONLY')}</div>
              <div className="text-[18px] font-black text-white">{t('چشم خدا — نظارت کامل کلاب', 'God Eye — full club oversight')}</div>
            </div>
            <button
              onClick={() => { setGodConsoleOpen(false); godLog(t('کنسول بسته شد', 'console closed')); }}
              aria-label={t('بستن کنسول', 'Close console')}
              className="grid h-9 w-9 place-items-center rounded-full bg-black/50 text-white/80 ring-1 ring-white/15 transition active:scale-90"
            >
              <X size={15} />
            </button>
          </div>
          <div className="mt-2 rounded-2xl border border-amber-300/20 bg-amber-400/[0.06] px-3 py-2 text-[10.5px] leading-relaxed text-amber-100/75">
            {t('حالت نامرئی فعال است: بدون هیچ پرداختی به همهٔ بخش‌ها دسترسی داری و خواندن پیام‌ها هیچ اثری برای بازیکنان ندارد — نه نشان ناخوانده، نه حضور.', 'Invisible mode active: you access every section with zero payments and reading messages leaves no trace for players — no unread marks, no presence.')}
          </div>
          {/* تب‌ها */}
          <div className="mt-2.5 flex gap-1.5">
            {tabs.map((tb) => (
              <button
                key={tb.id}
                onClick={() => { setTab(tb.id); sfx.click(); }}
                className={cn('flex h-9 flex-1 items-center justify-center gap-1.5 rounded-2xl text-[11px] font-bold transition active:scale-95', tab === tb.id ? 'god-tab-on' : 'bg-white/[0.05] text-white/50 ring-1 ring-white/10 hover:bg-white/[0.09]')}
              >
                <tb.icon size={14} />
                {tb.label}
              </button>
            ))}
          </div>
        </div>

        {/* بدنه */}
        <div className="no-scrollbar flex-1 space-y-2 overflow-y-auto px-4 pb-8">
          {tab === 'overview' && (
            <>
              <div className="grid grid-cols-3 gap-2" data-testid="god-overview">
                <StatTile icon={Users} label={t('بازیکنان کلاب', 'Club players')} value={num(app.admin.players.length)} tone="violet" />
                <StatTile icon={Activity} label={t('آنلاین الان', 'Online now')} value={num(app.online)} tone="emerald" />
                <StatTile icon={Sparkles} label={t('اعضای ViP', 'ViP members')} value={num(vips.length)} tone="amber" />
                <StatTile icon={ScrollText} label={t('تیکت رسمی باز', 'Open official tickets')} value={num(openTickets.length)} tone="rose" />
                <StatTile icon={MessageSquare} label={t('پیام در دفتر نظارت', 'Watch journal messages')} value={num(watch.length)} tone="cyan" />
                <StatTile icon={Ban} label={t('مسدود/میوت', 'Banned/muted')} value={num(app.admin.players.filter((p) => p.status !== 'active').length)} tone="rose" />
              </div>

              <div className="god-card">
                <div className="god-card-title"><ShieldAlert size={13} /> {t('موتورهای امنیت', 'Security engines')}</div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <Chip ok={st.antiCheatEnabled !== false}>{t('ضد تقلب', 'Anti-cheat')}</Chip>
                  <Chip ok={st.antiDdosEnabled !== false}>{t('ضد حمله', 'Anti-DDoS')}</Chip>
                  <Chip ok={st.antiCopyEnabled !== false}>{t('ضد کپی', 'Anti-copy')}</Chip>
                  <Chip ok={st.creditGateEnabled !== false}>{t('دروازهٔ اعتبار', 'Credit gate')}</Chip>
                  <Chip ok={st.healthEnabled !== false}>{t('سلامت', 'Health')}</Chip>
                  <Chip ok={st.clubChatEnabled !== false}>{t('چت کلاب', 'Club chat')}</Chip>
                  <Chip ok={!st.maintenance}>{st.maintenance ? t('تعمیرات فعال!', 'Maintenance ON!') : t('سامانه فعال', 'System live')}</Chip>
                  {st.event2x?.on && <Chip ok>{t('رویداد ×۲ فعال', '×2 event ON')}</Chip>}
                </div>
              </div>

              <div className="god-card">
                <div className="god-card-title"><Landmark size={13} /> {t('اقتصاد کلاب', 'Club economy')}</div>
                <div className="mt-1.5 space-y-1 text-[11px] text-white/70">
                  <div className="flex justify-between"><span>{t('نرخ بمب گلد', 'BombGold rate')}</span><b className="text-amber-200">{fmtNum(st.bombGoldToman)} {t('تومان', 'Toman')}</b></div>
                  <div className="flex justify-between"><span>{t('نرخ ترون', 'TRX rate')}</span><b className="text-amber-200">{fmtNum(st.trxToman)} {t('تومان', 'Toman')}</b></div>
                  <div className="flex justify-between"><span>{t('حداقل شارژ', 'Min deposit')}</span><b className="text-amber-200">{fmtNum(st.minDepositToman)} {t('تومان', 'Toman')}</b></div>
                  <div className="flex justify-between"><span>{t('واریزهای در انتظار', 'Pending deposits')}</span><b className="text-rose-200">{num(app.admin.txs.filter((x) => x.status === 'pending').length)}</b></div>
                </div>
              </div>

              <div className="god-card">
                <div className="god-card-title"><Zap size={13} /> {t('آخرین کنش‌های مدیریت', 'Latest management actions')}</div>
                <div className="mt-1.5 space-y-1">
                  {app.admin.logs.slice(-6).reverse().map((l) => (
                    <GodRow key={l.id} icon={Megaphone} title={l.text} sub={clock(l.ts)} />
                  ))}
                  {app.admin.logs.length === 0 && <div className="py-2 text-center text-[10.5px] text-white/35">{t('ثبتی نیست', 'Nothing yet')}</div>}
                </div>
              </div>

              <div className="god-card">
                <div className="god-card-title"><Eye size={13} /> {t('دفتر ناظران (آخرین)', 'Moderators journal (latest)')}</div>
                <div className="mt-1.5 space-y-1">
                  {modlog.map((m) => (
                    <GodRow
                      key={m.id}
                      icon={ShieldAlert}
                      title={`${MOD_ACTION_LABEL[m.action]?.fa ?? m.action} → ${m.target}`}
                      sub={`${m.actor} · ${m.detail} · ${clock(m.ts)}`}
                    />
                  ))}
                  {modlog.length === 0 && <div className="py-2 text-center text-[10.5px] text-white/35">{t('دفتر ناظران خالی است', 'Moderator journal is empty')}</div>}
                </div>
              </div>

              <div className="god-card">
                <div className="god-card-title"><EyeOff size={13} /> {t('دفتر کنش‌های GoD (خصوصی)', 'GoD journal (private)')}</div>
                <div className="mt-1.5 space-y-1">
                  {god.journal.slice(-5).reverse().map((j) => (
                    <GodRow key={j.id} icon={EyeOff} title={j.text} sub={clock(j.ts)} />
                  ))}
                  {god.journal.length === 0 && <div className="py-2 text-center text-[10.5px] text-white/35">{t('هنوز کنشی ثبت نشده', 'No actions recorded yet')}</div>}
                </div>
              </div>
            </>
          )}

          {tab === 'games' && (
            <>
              {games.map((g) => {
                const lb = gameRankLeaderboard(g, 3);
                const maintKey = g === 'football' ? 'fingersoccer' : g;
                const off = st.gameMaintenance?.[maintKey];
                const tablesClosed = st.tablesOpen?.[g] === false;
                return (
                  <div key={g} className="god-card" data-testid={`god-game-${g}`}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="god-card-title !mb-0"><Gamepad2 size={13} /> {GAME_RANK_LABEL[g]}</div>
                      <div className="flex gap-1.5">
                        <Chip ok={!off}>{off ? t('تعمیرات', 'Maintenance') : t('فعال', 'Live')}</Chip>
                        <Chip ok={!tablesClosed}>{tablesClosed ? t('میزها بسته', 'Closed') : t('میزها باز', 'Open')}</Chip>
                      </div>
                    </div>
                    <div className="mt-2 space-y-1">
                      {lb.length === 0 && <div className="py-1.5 text-center text-[10.5px] text-white/35">{t('هنوز رنکی ثبت نشده', 'No ranks recorded yet')}</div>}
                      {lb.map((r, i) => (
                        <GodRow
                          key={r.name}
                          icon={Trophy}
                          title={<span>{r.name} <span className="text-[9.5px] font-black" style={{ color: r.tier.color }}>{isFa ? r.tier.fa : r.tier.en}</span></span>}
                          sub={`${t('رتبه', 'Rank')} ${digits(i + 1)}`}
                          side={<b className="shrink-0 text-[11px] font-black tabular-nums text-amber-200">{digits(r.pts)}</b>}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
              <div className="god-card">
                <div className="god-card-title"><Trophy size={13} /> {t('تورنومنت', 'Tournament')}</div>
                {app.tour ? (
                  <div className="mt-1.5 flex justify-between text-[11.5px] text-white/75">
                    <span>{app.tour.title || t('مسابقهٔ جاری', 'Current contest')}</span>
                    <b className="text-emerald-200">{t('برگزار می‌شود', 'Running')}</b>
                  </div>
                ) : (
                  <div className="mt-1.5 py-1 text-center text-[10.5px] text-white/35">{t('تورنومنتی برگزار نشده', 'No tournament running')}</div>
                )}
              </div>
              <div className="god-card">
                <div className="god-card-title"><Battery size={13} /> {t('قواعد بازی سریع', 'Quick-play rules')}</div>
                <div className="mt-1.5 space-y-1 text-[11px] text-white/70">
                  <div className="flex justify-between"><span>{t('مهلت جستجو تا پیشنهاد ربات', 'Search deadline before bot offer')}</span><b className="text-white/90">{digits(Math.max(60, st.quickBotFillSec))} {t('ثانیه', 'sec')}</b></div>
                  <div className="flex justify-between"><span>{t('تعداد دست مسابقه', 'Hands per match')}</span><b className="text-white/90">{st.quickHands === 0 ? t('مسابقهٔ کامل', 'Full match') : digits(st.quickHands)}</b></div>
                  <div className="flex justify-between"><span>{t('رپ برد آنلاین/آفلاین', 'Rap win online/offline')}</span><b className="text-white/90">{digits(st.rapPerWinOnline)}/{digits(st.rapPerWinOffline)}</b></div>
                </div>
              </div>
            </>
          )}

          {tab === 'messages' && (
            <>
              <div className="god-card">
                <div className="god-card-title"><EyeOff size={13} /> {t('فیلتر دفتر نظارت', 'Watch journal filter')}</div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {(['all', 'room', 'dm', 'group', 'support', 'ticket'] as const).map((k) => (
                    <button
                      key={k}
                      onClick={() => { setKindFilter(k); sfx.click(); }}
                      className={cn('rounded-full px-2.5 py-1 text-[10px] font-bold transition active:scale-95', kindFilter === k ? 'bg-amber-300/20 text-amber-100 ring-1 ring-amber-300/40' : 'bg-white/[0.05] text-white/50 ring-1 ring-white/10')}
                    >
                      {k === 'all' ? t('همه', 'All') : isFa ? WATCH_KIND_LABEL[k].fa : WATCH_KIND_LABEL[k].en}
                    </button>
                  ))}
                  <button onClick={() => { watchClear(); godLog(t('دفتر نظارت پاک شد', 'watch journal cleared')); }} className="rounded-full bg-rose-400/15 px-2.5 py-1 text-[10px] font-bold text-rose-200 ring-1 ring-rose-300/30 transition active:scale-95">
                    {t('پاک‌سازی', 'Clear')}
                  </button>
                </div>
              </div>
              {filtered.length === 0 && (
                <div className="god-card py-6 text-center text-[11px] leading-relaxed text-white/40">
                  {t('هنوز پیامی در دفتر نظارت نیست — با گفت‌وگو در چت کلاب، پیام‌های شخصی و گروه‌ها این‌جا بدون دیده شدن ثبت می‌شود', 'Nothing in the journal yet — club chat, DMs and groups are mirrored here invisibly as they happen')}
                </div>
              )}
              {filtered.slice(0, 120).map((w) => {
                const kl = WATCH_KIND_LABEL[w.kind];
                return (
                  <div key={w.id} className="god-msg" style={{ ['--wk-c' as string]: kl.color }} data-testid="god-watch-msg">
                    <div className="flex items-center gap-2">
                      <span className="rounded-full px-1.5 py-0.5 text-[9px] font-black" style={{ color: kl.color, background: `${kl.color}1c`, border: `1px solid ${kl.color}40` }}>
                        {isFa ? kl.fa : kl.en}
                      </span>
                      <span className="truncate text-[10.5px] font-bold text-white/70">{w.roomName || w.roomId}</span>
                      <span className="ms-auto shrink-0 text-[9px] text-white/30">{clock(w.ts)}</span>
                    </div>
                    <div className="mt-1 text-[11px] font-bold text-white/85">{w.from}{w.voice ? ` — 🎙 ${t('پیام صوتی', 'voice message')}` : ''}</div>
                    {w.text && <p className="mt-0.5 whitespace-pre-wrap text-[11.5px] leading-relaxed text-white/65">{w.text}</p>}
                  </div>
                );
              })}
            </>
          )}

          {tab === 'users' && (
            <>
              {app.admin.players.map((p) => (
                <div key={p.id} className="god-card !py-2.5" data-testid="god-user-row">
                  <div className="flex items-center gap-2.5">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-violet-400/15 text-[12px] font-black text-violet-200 ring-1 ring-violet-300/25">
                      {p.name.slice(0, 2)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-[12.5px] font-bold text-white/90">{p.name}</span>
                        {p.vip && <span className="rounded-full bg-amber-400/15 px-1.5 py-0.5 text-[8.5px] font-black text-amber-200 ring-1 ring-amber-300/40">VIP</span>}
                      </div>
                      <div className="text-[9.5px] text-white/40">
                        {t('لول', 'Lv')} {digits(levelOf(p.xp).level)} · {t('برد/باخت', 'W/L')} {num(p.wins)}/{num(p.losses)} · {fmtMG(p.coins)}
                      </div>
                    </div>
                    {p.status === 'active' && <Chip ok>{t('فعال', 'Active')}</Chip>}
                    {p.status === 'muted' && <Chip ok={false}>{t('میوت', 'Muted')}</Chip>}
                    {p.status === 'banned' && <Chip ok={false}>{t('مسدود', 'Banned')}</Chip>}
                  </div>
                </div>
              ))}
              <div className="god-card">
                <div className="god-card-title"><Sparkles size={13} /> {t('اعضای ViP', 'ViP members')}</div>
                <div className="mt-1.5 space-y-1">
                  {vips.length === 0 && <div className="py-1.5 text-center text-[10.5px] text-white/35">{t('عضوی ثبت نشده', 'No members yet')}</div>}
                  {vips.map((v) => (
                    <GodRow
                      key={v.name}
                      icon={Eye}
                      title={v.name}
                      sub={`${t('منبع', 'source')}: ${v.rec.source === 'admin' ? t('اعطای مدیریت', 'granted by management') : t('خرید فروشگاه', 'shop purchase')} · ${new Date(v.rec.since).toLocaleDateString(isFa ? 'fa-IR' : 'en-US')}`}
                    />
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </motion.div>
    </AnimatePresence>
  );
}

/* ————— گوی چشم شناور — فقط مالک، فقط وقتی GoD روشن است ————— */
export function GodEyeOrb() {
  const app = useApp();
  const god = useGod();
  const { t } = useLang();
  const owner = app.isAdmin && app.adminRole === 'owner';
  const visible = owner && god.on && !app.decorative;
  if (!visible) return null;
  return (
    <motion.button
      initial={{ scale: 0, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      whileTap={{ scale: 0.9 }}
      onClick={() => { setGodConsoleOpen(true); sfx.click(); godLog(t('کنسول چشم خدا باز شد', 'God console opened')); }}
      aria-label={t('چشم خدا — کنسول نظارت', 'God Eye — oversight console')}
      title={t('چشم خدا — نظارت کامل بدون دیده شدن', 'God Eye — full invisible oversight')}
      data-testid="god-orb"
      className="god-orb"
    >
      <Eye size={17} />
      <span className="god-orb-ring" aria-hidden />
    </motion.button>
  );
}
