import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bot,
  Check,
  CheckCheck,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  Crown,
  Gamepad2,
  Gift,
  Headset,
  House,
  Info,
  Languages,
  Lock,
  LogOut,
  Radio,
  ScrollText,
  Send,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trophy,
  User,
  Users,
  Wallet,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { useApp } from '@/lib/store';
import { useLang } from '@/lib/i18n';
import { CATALOG } from '@/lib/catalog';
import type { Notif } from '@/lib/data';
import { fmtMG } from '@/game/format';
import { todayKey, TREASURE_CHESTS } from '@/game/club';
import { sfx } from '@/game/sound';
import { usePrefs, haptic } from '@/game/prefs';
import { stripInvisible } from '@/game/security';
import { BOT_FAQ, BOMBBOT_LINES, STAFF_TOPICS, matchFaq } from '@/game/bombBot';
import {
  SUPPORT_IDENTITY_META,
  SUPPORT_LOCK_TEXT,
  markSupportRead,
  playerTicketLocked,
  pushPlayerSupport,
  rateSupportThread,
  supportAwaitingStaff,
  supportIdentityLabel,
  supportNeedsRating,
  useSupportThreadOf,
  type SupportIdentity,
  type SupportMsg,
} from '@/game/support';
import { FramedAvatar, GameCover, IconBtn, LangSwitch, BombVerifiedTick, Sheet, VerifiedTick } from './kit';
import { resolveAvatarFrame } from '@/game/frames'; /* v74: قاب آواتار */
import { gameRankPosition, rankProgressOf, useGameRank } from '@/game/gameRank'; /* v58: رنک هر بازی در شیت جزئیات */
import { RankShield, shieldForRankTierId } from '@/components/RankShield'; /* v83: نشان سپری رنک */
import { useShell } from './Chrome';
import { cn } from '@/utils/cn';

/* Portal into the phone (so modals sit above the bottom nav) */
export function Portal({ children }: { children: React.ReactNode }) {
  const { portal } = useShell();
  return portal ? createPortal(children, portal) : null;
}

/* ---------------- Side drawer ---------------- */
/** v52: شمارندهٔ متحرک — عدد با انیمیشن نرم به مقدار تازه می‌رسد (برای موجودی بمب گلد) */
function TickerNumber({ value, render }: { value: number; render: (v: number) => string }) {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);
  useEffect(() => {
    const from = prevRef.current;
    prevRef.current = value;
    if (from === value) return;
    const start = performance.now();
    const dur = 650;
    let raf = 0;
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(from + (value - from) * eased);
      if (p < 1) raf = requestAnimationFrame(step);
      else setDisplay(value);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{render(display)}</>;
}
export function Drawer() {
  const { overlay, close, navigate, open, user, name, avatar, balance, logout, sectionEnabled, play, tour, showToast, isAdmin, adminRole, setProfileTab, treasure } = useApp();
  const { t, isFa, digits } = useLang();
  /* v91: قاب آواتار کشو — فقط قاب اهدایی/خریدنیِ فعال؛ قاب‌های خودکار کادر حذف شدند */
  const drawerFrame = resolveAvatarFrame(adminRole, name || user?.username);
  const { framed } = useShell();
  const isOpen = overlay === 'drawer';
  /* v51: نشان ناخواندهٔ پاسخ کادر روی آیتم بمبات */
  const supUnread = useSupportThreadOf(name || '').unread;
  /* v36: نقطهٔ کهربایی «صندوق آماده» — جای نشانِ دکمهٔ 🎁 که از نوار بالا حذف شد */
  const chestReady =
    sectionEnabled('treasure') &&
    treasure.day === todayKey() &&
    TREASURE_CHESTS.some((c) => treasure.played >= c.threshold && !treasure.claimed.includes(c.id));
  const items: { icon: LucideIcon; label: string; go: () => void; badge?: string; hidden?: boolean; lock?: boolean; dot?: boolean }[] = [
    { icon: House, label: t('خانه', 'Home'), go: () => navigate('home') },
    /* v98: برچسب صریح «آفلاین» — بازیکن بداند این بازی‌ها روی دستگاه خودش و مقابل ربات است */
    { icon: Gamepad2, label: t('بازی‌های آفلاین', 'Offline games'), go: () => navigate('games') },
    { icon: Zap, label: t('بازی سریع آنلاین', 'Quick online play'), go: () => navigate('quick') },
    { icon: Users, label: t('باشگاه آنلاین', 'Online club'), go: () => play('online-hub'), hidden: !sectionEnabled('online') },
    {
      icon: Trophy,
      label: t('تورنومنت', 'Tournament'),
      go: () => {
        if (tour) open('tournament');
        else showToast(t('هنوز تورنومنتی برگزار نشده — مدیر کلاب زمانش را تعیین می‌کند 🏆', 'No tournament yet — the admin sets one up 🏆'), 'info');
      },
      badge: t('بلیط', 'Ticket'),
    },
    { icon: Sparkles, label: t('مسیر گنجینه', 'Treasure path'), go: () => open('treasure'), hidden: !sectionEnabled('treasure'), dot: chestReady },
    {
      icon: ShoppingBag,
      label: t('فروشگاه', 'Store'),
      go: () => open('store'),
      /* never silently hidden again — when the admin closes it, the item stays with a «بسته» badge */
      badge: sectionEnabled('store') ? undefined : t('بسته', 'Closed'),
    },
    /* v29: کیف پول داخل پروفایل است (تب کیف پول) */
    { icon: Wallet, label: t('کیف پول', 'Wallet'), go: () => { setProfileTab('wallet'); navigate('profile'); } },
    { icon: User, label: t('پروفایل', 'Profile'), go: () => navigate('profile') },
    { icon: ScrollText, label: t('قوانین کلاب', 'Club rules'), go: () => navigate('rules') },
    /* v92 امنیت: ورودی پنل مدیریت فقط برای مالک تأییدشدهٔ سرور (ADMIN_ID) ساخته می‌شود —
       برای بقیهٔ کاربران اصلاً نمایش داده نمی‌شود؛ حتی مسیر مستقیم هم روی سرور گیت است */
    ...(isAdmin
      ? [{
          icon: ShieldCheck,
          label: t('مرکز مدیریت', 'Admin center'),
          go: () => navigate('admin'),
          badge: t('مدیر', 'Admin'),
        }]
      : []),
    { icon: Headset, label: t('پشتیبانی بمبات', 'BombBot support'), go: () => open('support'), badge: supUnread > 0 ? digits(supUnread) : undefined },
  ];
  const off = isFa ? '105%' : '-105%';
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div key="dr-bd" className="absolute inset-0 z-50 bg-black/60 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={close} />
      )}
      {isOpen && (
        <motion.aside
          key="dr-panel"
          className="glass-dark absolute inset-y-0 start-0 z-50 flex w-[84%] flex-col rounded-e-[34px] px-5 pb-6"
          style={{ paddingTop: framed ? 58 : 'calc(env(safe-area-inset-top) + 20px)' }}
          initial={{ x: off }}
          animate={{ x: 0 }}
          exit={{ x: off }}
          transition={{ type: 'spring', damping: 30, stiffness: 280 }}
        >
          <div className="flex items-center gap-3">
            {/* v85: reserve — فضای هنر قاب در چیدمان رزرو می‌شود؛ بال‌ها روی اسم نمی‌افتند */}
            <FramedAvatar src={avatar.img} hue={avatar.hue} size={52} frame={drawerFrame} ring reserve />
            <div className="min-w-0 flex-1">
              <div className="flex min-w-0 items-center gap-1.5">
                <span className="truncate text-[16px] font-bold">{user.username}</span>
                {isAdmin && <VerifiedTick size={17} />}
              </div>
              {isAdmin ? (
                <span className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-violet-500/25 px-2 py-0.5 text-[11px] font-bold text-violet-200 ring-1 ring-violet-400/40">
                  <ShieldCheck size={11} /> {t('مدیر کلاب · دسترسی محدود', 'Club admin · limited access')}
                </span>
              ) : (
                <span className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-amber-400/15 px-2 py-0.5 text-[11px] font-bold text-amber-300">
                  <Crown size={11} /> {t('عضو بمب کلاب', 'BombClub member')}
                </span>
              )}
            </div>
            <IconBtn onClick={close} label="Close" size={36}>
              <X size={16} />
            </IconBtn>
          </div>

          <div className="mt-5 rounded-[22px] border border-white/10 p-4" style={{ background: 'linear-gradient(135deg, rgba(124,58,237,.38), rgba(37,99,235,.25))' }}>
            <div className="text-[12px] text-white/60">{t('بمب گلد', 'BombGold')}</div>
            <div className="mt-0.5 flex items-end justify-between gap-2">
              <div className="text-[24px] font-extrabold tabular-nums" dir="ltr">
                <TickerNumber value={balance} render={(v) => fmtMG(v)} />
              </div>
              <button
                onClick={() => {
                  setProfileTab('wallet');
                  navigate('profile');
                }}
                className="flex h-9 shrink-0 items-center gap-1 rounded-full bg-white px-3.5 text-[12.5px] font-bold text-[#15122b]"
              >
                <Wallet size={14} />
                {t('شارژ', 'Top up')}
              </button>
            </div>
            <div className="mt-1 text-[11.5px] text-violet-200/80">{t('هر بمب گلد = ۲۵٬۰۰۰ تومان', '1 BombGold = 25,000 Toman')}</div>
          </div>

          <nav className="no-scrollbar mt-4 min-h-0 flex-1 space-y-1 overflow-y-auto">
            {items
              .filter((it) => !it.hidden)
              .map((it) => (
                <button
                  key={it.label}
                  onClick={it.go}
                  className="flex h-12 w-full items-center gap-3 rounded-2xl px-3 text-start text-[14.5px] font-medium text-white/80 transition hover:bg-white/[0.06] hover:text-white"
                >
                  <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/[0.06]">
                    <it.icon size={18} />
                  </span>
                  <span className="flex-1">{it.label}</span>
                  {it.dot && <span className="chest-dot" aria-hidden />}
                  {it.badge && (
                    <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-bold', it.label === t('مرکز مدیریت', 'Admin center') ? (isAdmin ? 'bg-violet-500 text-white' : 'bg-white/10 text-white/60') : 'bg-rose-500 text-white')}>
                      {it.badge}
                    </span>
                  )}
                  <ChevronRight size={16} className="text-white/30 rtl:-scale-x-100" />
                </button>
              ))}
          </nav>

          <div className="mt-3">
            <div className="mb-2 flex items-center gap-2 text-[12px] text-white/50">
              <Languages size={14} />
              {t('زبان', 'Language')}
            </div>
            <LangSwitch />
          </div>
          <button onClick={logout} className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-full border border-rose-400/20 bg-rose-500/10 text-[14px] font-semibold text-rose-300 transition hover:bg-rose-500/20">
            <LogOut size={17} className="rtl:-scale-x-100" />
            {t('خروج از حساب', 'Log out')}
          </button>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

/* ---------------- Notifications ---------------- */
const NOTIF_ICON: Record<Notif['icon'], [LucideIcon, string]> = {
  gift: [Gift, 'from-violet-500 to-fuchsia-500'],
  trophy: [Trophy, 'from-amber-400 to-orange-500'],
  rocket: [Radio, 'from-sky-400 to-blue-600'],
  check: [Check, 'from-emerald-400 to-teal-500'],
  wallet: [Wallet, 'from-indigo-400 to-violet-600'],
  sparkles: [Sparkles, 'from-fuchsia-400 to-purple-600'],
};

export function NotificationsSheet() {
  const { overlay, close, notifications, markAllRead } = useApp();
  const { t, tl, ago } = useLang();
  const [prefs] = usePrefs();
  /* v52: گروه‌بندی اعلان‌ها بر اساس روز (امروز / دیروز / قدیمی‌تر) — به تنظیم کاربر احترام می‌گذارد */
  const groups = useMemo(() => {
    const dayKey = (ts: number) => {
      const d = new Date(ts);
      return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    };
    const today = dayKey(Date.now());
    const yesterday = dayKey(Date.now() - 86_400_000);
    const g: { id: string; label: string; items: Notif[] }[] = [];
    if (!prefs.notifGroups) return [{ id: 'all', label: '', items: notifications }];
    for (const n of notifications) {
      const k = dayKey(n.time);
      const id = k === today ? 'today' : k === yesterday ? 'yesterday' : 'older';
      const label = id === 'today' ? t('امروز', 'Today') : id === 'yesterday' ? t('دیروز', 'Yesterday') : t('قدیمی‌تر', 'Older');
      let bucket = g.find((x) => x.id === id);
      if (!bucket) {
        bucket = { id, label, items: [] };
        g.push(bucket);
      }
      bucket.items.push(n);
    }
    return g;
  }, [notifications, prefs.notifGroups, t]);
  return (
    <Sheet open={overlay === 'notifications'} onClose={close}>
      <div className="px-5 pb-8">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h3 className="text-[20px] font-bold">{t('اعلان‌ها', 'Notifications')}</h3>
            {/* v62: شمارندهٔ ناخوانده‌ها در سرلوحهٔ شیت */}
            {(() => {
              const unread = notifications.filter((n) => !n.read).length;
              if (unread === 0) return null;
              return (
                <span data-testid="notifs-unread-chip" className="rounded-full bg-rose-500/15 px-2 py-0.5 text-[10.5px] font-black text-rose-200 ring-1 ring-rose-400/30 tabular-nums" dir="ltr">
                  {unread}
                </span>
              );
            })()}
          </div>
          <button onClick={markAllRead} className="rounded-full bg-violet-500/15 px-3 py-1.5 text-[12.5px] font-medium text-violet-200 transition hover:bg-violet-500/25">
            {t('خواندن همه', 'Mark all read')}
          </button>
        </div>
        {/* v62: حالت خالی گرم — وقتی هیچ اعلانی نیست */}
        {notifications.length === 0 && (
          <div className="flex flex-col items-center gap-2 rounded-[22px] bg-white/[0.03] py-8 text-center">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-violet-500/15 text-violet-300">
              <Gift size={22} />
            </span>
            <p className="text-[13px] font-bold text-white/60">{t('هنوز اعلانی نداری', 'No notifications yet')}</p>
            <p className="text-[11.5px] text-white/40">{t('خبرهای کلاب، پاداش‌ها و پیام‌های مدیریت همین‌جا می‌رسد', 'Club news, rewards and management messages land here')}</p>
          </div>
        )}
        <div className="space-y-2">
          {groups.map((grp) => (
            <div key={grp.id}>
              {grp.label && (
                <div className="mb-1.5 mt-2 flex items-center gap-2 px-1">
                  <span className="text-[11px] font-black text-white/45">{grp.label}</span>
                  <span className="h-px min-w-0 flex-1 bg-white/[0.07]" />
                  {grp.id === 'today' && <span className="live-counter" />}
                </div>
              )}
              <div className="space-y-2">
                {grp.items.map((n) => {
                  const [Icon, grad] = NOTIF_ICON[n.icon] ?? NOTIF_ICON.gift;
                  return (
                    <motion.div layout key={n.id} className={cn('flex gap-3 rounded-[20px] border p-3', n.read ? 'border-white/5 bg-white/[0.03]' : 'border-violet-400/20 bg-violet-500/[0.08]')}>
                      <span className={cn('grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-linear-to-br shadow-lg', grad)}>
                        <Icon size={20} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-[14px] font-semibold">{tl(n.title)}</span>
                          <span className="shrink-0 text-[11px] text-white/40">{ago(n.time)}</span>
                        </div>
                        {prefs.notifPreview && <p className="mt-0.5 text-[12.5px] leading-snug text-white/55">{tl(n.body)}</p>}
                      </div>
                      {!n.read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-violet-400 shadow-[0_0_8px_#a78bfa]" />}
                    </motion.div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </Sheet>
  );
}

/* ————— پشتیبانی بمب بات حرفه‌ای (v51) — درگاه واحد پشتیبانی —————
   یک چت، دو توانایی:
     · حالت «پرسش از بمبات» → پاسخ فوری هوشمند از پایگاه دانش ۱۰ موضوعی (game/bombBot.ts)
     · حالت «گفت‌وگو با کادر» → پیام با pushPlayerSupport مستقیم به ناظر و Operator
       در پنل مدیریت می‌رود و پاسخ کادر با کادر رنگی و عنوان رسمی (Owner طلایی،
       GM بنفش، Operator آبی) در همان چت می‌آید + وضعیت درخواست + تیک خوانده‌شدن
       + امتیازدهی ستاره‌ای که در پنل مدیریت هم دیده می‌شود.
   ورودی‌ها: آیتم منوی کناری، تراشهٔ بمبات صفحهٔ خانه و دکمهٔ نوار بالا — همه با نشان ناخواندهٔ زنده. */
type BotMsg = { from: 'bot' | 'me'; text: string };
type SupportMode = 'bot' | 'staff';

const SUPPORT_IDENTS = Object.keys(SUPPORT_IDENTITY_META) as SupportIdentity[];

export function SupportSheet() {
  const { overlay, close } = useApp();
  const { t, tl, isFa, lang, digits } = useLang();
  const app = useApp();
  const myName = app.name?.trim() || 'مهمان بمب';
  const thread = useSupportThreadOf(myName);
  const names = { owner: app.admin.settings.gmNameOwner, gm: app.admin.settings.gmNameGm, operator: app.admin.settings.gmNameOperator };
  const [botMsgs, setBotMsgs] = useState<BotMsg[]>([]);
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState('');
  const [mode, setMode] = useState<SupportMode>('bot');
  const listRef = useRef<HTMLDivElement>(null);
  const isOpen = overlay === 'support';
  /* v55: قفل تیکت — بعد از اولین پیام، تا بسته‌شدن تیکت از سمت کادر، ارسال جدید نیست */
  const ticketLocked = playerTicketLocked(thread);

  /* تغییر زبان → گفت‌وگوی فوری پاک می‌شود */
  useEffect(() => {
    setBotMsgs([]);
  }, [lang]);

  /* باز شدن شیت یا رسیدن پاسخ تازهٔ کادر → همهٔ پاسخ‌های کادر خوانده‌شده می‌شود */
  useEffect(() => {
    if (isOpen) markSupportRead(myName);
  }, [isOpen, myName, thread.messages.length]);

  /* پیام تازه → اسکرول نرم به پایین */
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [botMsgs, typing, thread.messages.length, mode]);

  /* حالت بمبات: پاسخ فوری از پایگاه دانش — بدون تطبیق، پیشنهاد ارتقا به کادر */
  const askBot = (raw: string) => {
    const s = stripInvisible(raw.trim());
    if (!s) { sfx.illegal(); return; }
    setBotMsgs((m) => [...m, { from: 'me', text: s }]);
    setText('');
    setTyping(true);
    window.setTimeout(() => {
      setTyping(false);
      const faq = matchFaq(s);
      setBotMsgs((m) => [...m, { from: 'bot', text: tl(faq ? faq.answer : BOMBBOT_LINES.faqMiss) }]);
    }, 950);
  };

  /* حالت کادر: ارسال مستقیم به ناظر و Operator (همان کانال پنل مدیریت)
     v55: وقتی تیکت قفل است، هیچ پیام جدیدی پذیرفته نمی‌شود — تُست قفل می‌آید */
  const sendStaff = () => {
    const v = stripInvisible(text.trim());
    if (ticketLocked) {
      sfx.illegal();
      app.showToast(t(SUPPORT_LOCK_TEXT, 'Ticket locked — no new message until the ticket is closed') + ' — ' + t('منتظر پاسخ پشتیبان بمانید', 'wait for the staff reply'), 'error');
      return;
    }
    if (!v) { sfx.illegal(); return; }
    const sent = pushPlayerSupport(myName, myName, v);
    if (!sent) {
      sfx.illegal();
      app.showToast(t(SUPPORT_LOCK_TEXT, 'Ticket locked — no new message until the ticket is closed'), 'error');
      return;
    }
    setText('');
    setBotMsgs((m) => [...m, { from: 'bot', text: tl(BOMBBOT_LINES.handoff) }]);
    sfx.click();
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (mode === 'bot') askBot(text);
    else sendStaff();
  };

  const needRating = thread.messages.length > 0 && supportNeedsRating(thread);

  return (
    <Sheet open={isOpen} onClose={close}>
      <div className="flex h-[620px] max-h-full flex-col px-5 pb-5">
        {/* سرلوحهٔ بمبات */}
        <div className="flex items-center gap-3 pb-3">
          <div className="relative">
            <span className="btn-primary grid h-[46px] w-[46px] place-items-center rounded-full">
              <Bot size={24} />
            </span>
            <span className="absolute -bottom-0.5 -end-0.5 grid h-4 w-4 place-items-center rounded-full bg-emerald-400 ring-2 ring-[#15122b]">
              <Check size={10} strokeWidth={3.5} className="text-[#052e16]" />
            </span>
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-1.5 text-[16px] font-bold">
              {t('پشتیبانی بمبات', 'BombBot support')}
              <BombVerifiedTick size={16} />
            </div>
            <div className="text-[11.5px] text-emerald-300">{t('آنلاین · پاسخ فوری · وصل به کادر کلاب', 'Online · instant answers · connected to staff')}</div>
          </div>
          <IconBtn onClick={close} label="Close" size={36}>
            <X size={16} />
          </IconBtn>
        </div>

        <div ref={listRef} className="no-scrollbar min-h-0 flex-1 space-y-2.5 overflow-y-auto rounded-[24px] bg-black/20 p-3">
          {/* کارت خوش‌آمد رسمی */}
          <div className="rounded-[20px] border border-violet-400/25 p-3.5" style={{ background: 'radial-gradient(120% 140% at 90% 0%, rgba(139,92,246,.30), transparent 55%), rgba(20,16,36,.6)' }}>
            <div className="flex items-center gap-2 text-[13.5px] font-extrabold">
              <Bot size={16} className="text-violet-300" />
              {t('سلام! من بمبات هستم', 'Hi — I am BombBot')}
              <BombVerifiedTick size={14} />
            </div>
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-white/60">
              {t('هر سوال از من بپرس — همان لحظه جواب می‌دهم؛ اگر جوابم کافی نبود، حالت «گفت‌وگو با کادر» پیامت را مستقیم به ناظر و Operator پشتیبانی می‌رساند.', 'Ask me anything — I answer instantly; if I fall short, «Talk to staff» delivers your message straight to the support moderator and Operator.')}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-200 ring-1 ring-emerald-400/30">{t('پاسخ فوری ۲۴/۷', 'Instant 24/7 answers')}</span>
              <span className="rounded-full bg-violet-500/15 px-2 py-0.5 text-[10px] font-bold text-violet-200 ring-1 ring-violet-400/30">{t('کانال رسمی کادر', 'Official staff channel')}</span>
              <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-200 ring-1 ring-sky-400/30">{t('۱۲ موضوع پرتکرار', '12 common topics')}</span>
            </div>
          </div>

          {/* راهنمای عنوان‌های رسمی کادر */}
          <div className="rounded-2xl border border-white/10 bg-black/25 px-3 py-2 text-[10.5px] leading-relaxed text-white/55">
            {t('پاسخ کادر با عنوان رسمی و کادر رنگی می‌آید:', 'Staff replies arrive with an official title and a colored frame:')}
            <span className="mt-1 flex flex-wrap gap-1.5">
              {SUPPORT_IDENTS.map((id) => (
                <span key={id} className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ring-1', SUPPORT_IDENTITY_META[id].chip)}>
                  <span className={cn('h-1.5 w-1.5 rounded-full', SUPPORT_IDENTITY_META[id].dot)} />
                  {supportIdentityLabel(id, names)}
                </span>
              ))}
            </span>
          </div>

          {/* کانال کادر — پیام‌های ماندگار بازیکن + تأیید سیستمی + پاسخ‌های رنگی کادر */}
          {thread.messages.length > 0 && (
            <div className="rounded-[20px] bg-violet-500/[0.06] p-2.5 ring-1 ring-violet-400/25">
              <div className="flex flex-wrap items-center gap-2 px-1 pb-2 text-[10.5px] font-bold text-violet-200">
                <Headset size={12} />
                {t('کانال کادر پشتیبانی — مستقیم به ناظر و Operator', 'Staff channel — direct to the moderator & Operator')}
                {ticketLocked && (
                  <span data-testid="ticket-lock" className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2 py-0.5 text-[9.5px] font-bold text-rose-200 ring-1 ring-rose-300/40">
                    <Lock size={9} />
                    {t('قفل — منتظر پاسخ پشتیبان', 'Locked — awaiting staff reply')}
                  </span>
                )}
                {supportAwaitingStaff(thread) && (
                  <span data-testid="awaiting-chip" className="ms-auto rounded-full bg-amber-400/15 px-2 py-0.5 text-[9.5px] font-bold text-amber-200 ring-1 ring-amber-300/40">
                    {t('در انتظار پاسخ کادر', 'Awaiting staff reply')}
                  </span>
                )}
              </div>
              <div className="space-y-2">
                {thread.messages.map((m, i) => (
                  <BombBotThreadRow
                    key={m.id}
                    m={m}
                    i={i}
                    names={names}
                    isFa={isFa}
                    read={thread.messages.some((x) => x.side !== 'player' && x.ts > m.ts)}
                  />
                ))}
              </div>
              {/* امتیازدهی ستاره‌ای به پاسخ کادر — در پنل مدیریت هم دیده می‌شود */}
              {needRating && (
                <div data-testid="rate-row" className="mt-2 rounded-2xl border border-amber-300/25 bg-amber-400/[0.07] px-3 py-2">
                  <div className="text-[11px] font-bold text-amber-100">{t('به پاسخ کادر امتیاز بده:', 'Rate the staff reply:')}</div>
                  <div className="mt-1.5 flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <button
                        key={s}
                        type="button"
                        data-testid="support-rate"
                        aria-label={t(`امتیاز ${s} ستاره`, `Rate ${s} stars`)}
                        onClick={() => {
                          rateSupportThread(myName, s);
                          app.showToast(t('امتیازت ثبت شد — ممنون! ⭐', 'Rating saved — thanks! ⭐'), 'success');
                          sfx.click();
                        }}
                        className="grid h-8 w-8 place-items-center rounded-full bg-amber-400/10 text-[15px] text-amber-300 ring-1 ring-amber-300/30 transition hover:bg-amber-400/25 active:scale-90"
                      >
                        ★
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {!needRating && thread.rating > 0 && (
                <div className="mt-2 text-center text-[10px] text-white/40">
                  {t('امتیاز شما به آخرین پاسخ:', 'Your rating for the last reply:')} <b className="text-amber-300">★ {digits(thread.rating)}/۵</b>
                </div>
              )}
            </div>
          )}

          {/* گفت‌وگوی فوری با بمبات */}
          {botMsgs.map((m, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className={cn(
                'max-w-[85%] rounded-[20px] px-3.5 py-2.5 text-[13px] leading-relaxed',
                m.from === 'me' ? 'ms-auto rounded-ee-md bg-linear-to-br from-violet-500 to-indigo-600' : 'rounded-es-md bg-white/[0.08]',
              )}
            >
              {m.text}
            </motion.div>
          ))}
          {typing && (
            <div className="flex w-fit gap-1 rounded-[20px] bg-white/[0.08] px-4 py-3">
              {[0, 1, 2].map((d) => (
                <motion.span key={d} className="h-1.5 w-1.5 rounded-full bg-white/70" animate={{ y: [0, -4, 0] }} transition={{ repeat: Infinity, duration: 0.8, delay: d * 0.15 }} />
              ))}
            </div>
          )}
        </div>

        {/* کلید دو حالته: پرسش فوری یا ارسال به کادر */}
        <div className="mt-2.5 grid grid-cols-2 gap-1 rounded-full bg-black/30 p-1 ring-1 ring-white/10">
          <button
            type="button"
            onClick={() => { setMode('bot'); sfx.click(); }}
            className={cn('grid h-9 place-items-center rounded-full text-[12px] font-bold transition', mode === 'bot' ? 'bg-white/15 text-white shadow-sm' : 'text-white/50')}
          >
            {t('پرسش از بمبات', 'Ask BombBot')}
          </button>
          <button
            type="button"
            data-testid="staff-mode"
            onClick={() => { setMode('staff'); sfx.click(); }}
            className={cn('grid h-9 place-items-center rounded-full text-[12px] font-bold transition', mode === 'staff' ? 'bg-violet-500/40 text-white shadow-sm' : 'text-white/50')}
          >
            {t('گفت‌وگو با کادر', 'Talk to staff')}
          </button>
        </div>

        {/* چیپ‌های زمینه‌ای — پاسخ فوری یا موضوع‌های آمادهٔ کادر */}
        <div className="no-scrollbar -mx-5 mt-2.5 flex gap-2 overflow-x-auto px-5">
          {mode === 'bot'
            ? BOT_FAQ.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  data-testid="bot-faq"
                  onClick={() => askBot(tl(f.label))}
                  className="glass-lite flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[12px] font-semibold text-white/80 transition hover:text-white"
                >
                  <f.icon size={13} className="text-emerald-300" />
                  {tl(f.label)}
                </button>
              ))
            : ticketLocked
              ? (
                <div data-testid="ticket-lock-banner" className="flex w-full items-center gap-2 rounded-2xl bg-rose-500/[0.08] px-3.5 py-2.5 ring-1 ring-rose-300/30">
                  <Lock size={14} className="shrink-0 text-rose-300" />
                  <p className="text-[11.5px] font-semibold leading-relaxed text-rose-100/90">{t(SUPPORT_LOCK_TEXT, 'Ticket locked — no new message until the ticket is closed')} — {t('منتظر پاسخ پشتیبان بمانید؛ پاسخ همین‌جا با کادر رنگی می‌آید.', 'wait for the staff reply — the answer lands right here in a colored frame.')}</p>
                </div>
              )
              : STAFF_TOPICS.map((tp) => (
                <button
                  key={tp.fa}
                  type="button"
                  data-testid="support-topic"
                  onClick={() => { setText(tp.fa); sfx.click(); }}
                  className={cn('inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[12px] font-bold ring-1 transition active:scale-95', SUPPORT_IDENTITY_META.gm.ringBtn)}
                >
                  <tp.icon size={13} />
                  {t(tp.fa, tp.en)}
                </button>
              ))}
        </div>

        <form onSubmit={onSubmit} className="glass mt-2.5 flex h-12 items-center rounded-full pe-1.5 ps-4">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            disabled={mode === 'staff' && ticketLocked}
            placeholder={
              mode === 'bot'
                ? t('سوالت را از بمبات بپرس…', 'Ask BombBot anything…')
                : ticketLocked
                  ? t('تیکت قفل شد — در انتظار پاسخ پشتیبان…', 'Ticket locked — awaiting the staff reply…')
                  : t('درخواست یا مشکل خود را بنویسید…', 'Describe your request or issue…')
            }
            className="h-full min-w-0 flex-1 bg-transparent text-[14px] outline-none placeholder:text-white/35 disabled:cursor-not-allowed"
          />
          <button
            type={mode === 'staff' && ticketLocked ? 'button' : 'submit'}
            aria-label={
              mode === 'staff' && ticketLocked
                ? t('تیکت قفل است', 'Ticket is locked')
                : mode === 'bot'
                  ? t('پرسیدن از بمبات', 'Ask BombBot')
                  : t('ارسال به پشتیبانی', 'Send to support')
            }
            data-testid={mode === 'staff' && ticketLocked ? 'ticket-lock-send' : undefined}
            onClick={mode === 'staff' && ticketLocked ? () => { sfx.illegal(); app.showToast(t(SUPPORT_LOCK_TEXT, 'Ticket locked — no new message until the ticket is closed'), 'error'); } : undefined}
            className={cn('grid h-9 w-9 place-items-center rounded-full', mode === 'staff' && ticketLocked ? 'bg-white/10 text-rose-300 ring-1 ring-rose-300/40' : 'btn-primary')}
          >
            {mode === 'staff' && ticketLocked ? <Lock size={14} /> : <Send size={15} className="rtl:-scale-x-100" />}
          </button>
        </form>
        <div className="mt-1.5 text-center text-[10px] text-white/35">
          {mode === 'bot'
            ? t('پاسخ‌های فوری بمبات از پایگاه دانش رسمی کلاب می‌آید', 'BombBot’s instant answers come from the club’s official knowledge base')
            : ticketLocked
              ? t('فقط همان پیام اول شما ارسال می‌شود — تا بسته‌شدن تیکت از سمت کادر، پیام جدیدی نمی‌توانید بفرستید.', 'Only your first message is sent — until the staff closes this ticket, no new message can be sent.')
              : t('پس از ارسال، تیکت قفل می‌شود و پاسخ کادر با کادر رنگی همین‌جا می‌آید — تا بسته‌شدن تیکت پیام جدید ندارید.', 'Once sent, the ticket locks — the staff reply lands here in a colored frame; no new messages until it closes.')}
        </div>
      </div>
    </Sheet>
  );
}

/** v51: یک پیام رشتهٔ کادر داخل چت بمبات — کادر رنگی عنوان + تیک ارسال/خوانده‌شدن برای پیام بازیکن */
function BombBotThreadRow({ m, i, names, isFa, read }: { m: SupportMsg; i: number; names: { owner?: string; gm?: string; operator?: string }; isFa: boolean; read: boolean }) {
  const { t } = useLang();
  const id = m.side === 'staff' ? m.identity : null;
  const meta = id ? SUPPORT_IDENTITY_META[id] : null;
  const label = id ? supportIdentityLabel(id, names) : null;
  const time = new Date(m.ts).toLocaleTimeString(isFa ? 'fa-IR' : 'en-US', { hour: '2-digit', minute: '2-digit' });
  if (m.side === 'system') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: Math.min(0.3, i * 0.06) }}
        className="mx-auto max-w-[94%]"
      >
        <div className="flex items-start gap-2 rounded-2xl border border-emerald-300/25 bg-emerald-400/[0.07] px-3 py-2">
          <Check size={13} className="mt-0.5 shrink-0 text-emerald-300" />
          <p className="text-[11.5px] leading-relaxed text-emerald-100/90">{m.text}</p>
        </div>
        <div className="mt-0.5 text-center text-[9px] text-white/30">{time}</div>
      </motion.div>
    );
  }
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(0.3, i * 0.06) }}
      className={cn('max-w-[92%]', m.side === 'player' && 'ms-auto')}
    >
      <div className={cn('rounded-2xl px-3 py-2.5 ring-1', meta ? meta.frame : 'ring-white/15 bg-white/[0.06]')}>
        <div className="flex items-center gap-1.5 text-[10.5px] font-bold">
          {label && meta ? (
            <span className={cn('rounded-full px-1.5 py-0.5 text-[9px] font-black', meta.badge)}>{label}</span>
          ) : (
            <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[9px] font-black text-white/70">{t('شما', 'You')}</span>
          )}
          <span className="truncate text-white/55">{m.from}</span>
          {m.side === 'player' && (
            <span
              title={read ? t('خوانده شد', 'Read') : t('ارسال شد', 'Sent')}
              className={cn('shrink-0', read ? 'text-sky-300' : 'text-white/40')}
            >
              {read ? <CheckCheck size={12} /> : <Check size={12} />}
            </span>
          )}
          <span className="ms-auto shrink-0 text-[9.5px] font-medium text-white/35">{time}</span>
        </div>
        <p className="mt-1.5 whitespace-pre-wrap break-words text-[13px] leading-relaxed text-white/90">{m.text}</p>
      </div>
    </motion.div>
  );
}

/* ---------------- Game details sheet ---------------- */
export function GameSheet() {
  const { overlay, close, gameId, play, favorites, toggleFav, open, sectionEnabled, name: playerName } = useApp();
  const { t, tl, num, digits, isFa } = useLang();
  const game = CATALOG.find((g) => g.id === gameId);
  const fav = game ? favorites.includes(game.id) : false;
  const enabled = game ? sectionEnabled(game.section) : true;
  /* v58: رنک شخصی این بازی داخل شیت جزئیات */
  const rankStats = useGameRank(playerName ?? "", gameId ?? "hokm");
  const rp = rankProgressOf(rankStats.pts);
  const ovShield = shieldForRankTierId(rp.tier.id); /* v83: نشان سپری همین تیر */
  const rPos = gameRankPosition(playerName ?? "", gameId ?? "hokm");
  return (
    <Sheet open={overlay === 'game' && !!game} onClose={close}>
      {game && (
        <div className="px-5 pb-7">
          <div className="relative mt-1 h-[200px] overflow-hidden rounded-[26px] border border-white/10">
            <GameCover game={game} className="absolute inset-0" />
            <div className="absolute inset-0 bg-linear-to-t from-black/85 via-black/10 to-transparent" />
            <div className="absolute bottom-4 start-4 end-4">
              <h3 className="text-[24px] font-extrabold">{tl(game.name)}</h3>
              <p className="text-[12.5px] text-white/65">
                {tl(game.provider)}
                {game.players > 0 && <> · {num(game.players)} {t('نفر در حال بازی', 'playing now')}</>}
              </p>
            </div>
          </div>
          <p className="mt-4 text-[13.5px] leading-relaxed text-white/60">{tl(game.tagline)}</p>
          {/* ————— v58: رنک بازیکن در همین بازی — نشان متحرک + پیشرفت تیر + رتبه در کلاب ————— */}
          {!game.special && (
            <div data-testid="game-sheet-rank" className="mt-4 rounded-[22px] border border-white/10 bg-white/[0.04] p-3.5">
              <div className="flex items-center gap-3">
                <RankShield variant={ovShield.variant} stars={ovShield.stars} size={44} glow={false} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-black" style={{ color: rp.tier.color }}>
                      {t(`رنک شما: ${isFa ? rp.tier.fa : rp.tier.en}`, `Your rank: ${isFa ? rp.tier.en : rp.tier.fa}`)}
                    </span>
                    <span className="shrink-0 text-[11px] font-bold tabular-nums text-white/70" dir="ltr">
                      {digits(rankStats.pts)} {t('امتیاز', 'pts')}
                      {rPos.rank > 0 && <span className="text-white/45"> · #{digits(rPos.rank)}</span>}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-black/45">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${rp.pct}%` }}
                      transition={{ duration: 0.9, ease: 'easeOut' }}
                      className="h-full rounded-full"
                      style={{ background: `linear-gradient(90deg, ${rp.tier.color}, ${rp.next?.color ?? rp.tier.color2})` }}
                    />
                  </div>
                  <div className="mt-1 text-[10px] font-semibold text-white/45">
                    {rp.next
                      ? t(`${digits(rp.toNext)} امتیاز تا رنک ${isFa ? rp.next.fa : rp.next.en}`, `${digits(rp.toNext)} pts to ${isFa ? rp.next.en : rp.next.fa}`)
                      : t('بالاترین رنک کلاب — افسانه‌ای 👑', 'Top club rank — Legendary 👑')}
                    {rankStats.wins + rankStats.losses + rankStats.draws > 0 && (
                      <span className="text-white/35">
                        {" · "}{t(`برد ${digits(rankStats.wins)} · باخت ${digits(rankStats.losses)} · مساوی ${digits(rankStats.draws)}`, `W ${digits(rankStats.wins)} · L ${digits(rankStats.losses)} · D ${digits(rankStats.draws)}`)}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
          {!enabled && (
            <div className="mt-3 rounded-2xl border border-amber-400/25 bg-amber-500/10 px-4 py-3 text-[13px] text-amber-200">
              {t('این بخش در حالت تعمیر است — به‌زودی برمی‌گردد ⚠️', 'This section is under maintenance — back soon ⚠️')}
            </div>
          )}
          <div className="mt-5 flex gap-3">
            <button onClick={() => toggleFav(game.id)} aria-label="Favorite" className="glass grid h-14 w-14 shrink-0 place-items-center rounded-full transition active:scale-90">
              <svg width="20" height="20" viewBox="0 0 24 24" fill={fav ? '#f43f5e' : 'none'} stroke={fav ? '#f43f5e' : 'white'} strokeWidth="2">
                <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21.2l7.8-7.8 1-1a5.5 5.5 0 0 0 0-7.8Z" />
              </svg>
            </button>
            <button
              onClick={() => {
                close();
                if (game.special === 'tournament') open('tournament');
                else if (game.special === 'treasure') open('treasure');
                else play(game.id as 'hokm');
              }}
              disabled={!enabled && !game.special}
              className="btn-primary flex h-14 flex-1 items-center justify-center gap-2 rounded-full text-[16px] font-bold transition active:scale-[0.98] disabled:opacity-50"
            >
              <Gamepad2 size={18} />
              {game.special === 'tournament' ? t('مشاهده تورنومنت', 'View tournament') : game.special === 'treasure' ? t('باز کردن صندوقچه‌ها', 'Open chests') : t('شروع بازی', 'Play now')}
            </button>
          </div>
        </div>
      )}
    </Sheet>
  );
}

/* ---------------- Toast ---------------- */
export function ToastView() {
  const { toast } = useApp();
  const Icon = toast?.kind === 'error' ? CircleAlert : toast?.kind === 'info' ? Info : CircleCheck;
  const color = toast?.kind === 'error' ? 'bg-rose-500/20 text-rose-300' : toast?.kind === 'info' ? 'bg-sky-500/20 text-sky-300' : 'bg-emerald-500/20 text-emerald-300';
  /* v52: لرزش لمسی کوتاه روی توست‌های مهم — به تنظیم کاربر احترام می‌گذارد */
  useEffect(() => {
    if (toast) haptic(toast.kind === 'error' ? [20, 60, 20] : 10);
  }, [toast?.id]);
  /* v87 فیکس بهم‌ریختگی: توست باید زیر توپک نوار بالا بنشیند، نه روی آن.
     ارتفاع توپک با قاب آواتار (reserve) بلندتر شده است؛ جابه‌جاییِ نوار (حالت قاب ۴۶px
     + چیپ مهمان ۳۶px) هم لحاظ می‌شود تا توست همیشه پایین‌تر از سرلوحه بنشیند.
     v90 فیکس رگرسیون v89: با آمدن «نوار پیام ناظران و مدیران» سرلوحهٔ نوار بالا
     پایین‌تر رفته بود و فرمول ثابت ۸۰px توست را روی توپک می‌نشاند — حالا جای توست
     زنده از خودِ توپک نوار بالا (topbar-ring) خوانده می‌شود؛ چون توست ممکن است همان
     لحظهٔ گذار صفحه (ورود → خانه) بیاید و توپک هنوز نصب نباشد، موقعیت هر ۳۰۰ms تا
     پایان عمر توست دوباره خوانده می‌شود تا هیچ‌وقت روی سرلوحه نیفتد. روی صفحه‌های
     بدون نوار بالا (بازی/ادمین/ورود) همان فرمول قبلی می‌ماند. */
  const { framed } = useShell();
  const guestPad = typeof window !== 'undefined' && window.__bombStorageVolatile === true ? 36 : 0;
  const [liveTop, setLiveTop] = useState<number | null>(null);
  useEffect(() => {
    if (!toast) { setLiveTop(null); return; }
    const calc = () => {
      const appTop = document.querySelector('.app-bg')?.getBoundingClientRect().top ?? 0;
      const pillBottom = document.querySelector('.topbar-ring')?.getBoundingClientRect().bottom;
      setLiveTop(pillBottom == null ? null : pillBottom - appTop + 14);
    };
    calc();
    const id = window.setInterval(calc, 300);
    return () => window.clearInterval(id);
  }, [toast?.id]);
  const toastTop = liveTop != null && liveTop > 40 ? liveTop : (framed ? 46 : 0) + guestPad + 80;
  return (
    <div className="pointer-events-none absolute inset-x-0 z-[95] flex justify-center px-4" style={{ top: toastTop }}>
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ y: -24, opacity: 0, scale: 0.95 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: -24, opacity: 0, scale: 0.95 }}
            className={cn('toast-v52 relative overflow-hidden flex max-w-full items-center gap-2.5 rounded-full py-2 pe-4 ps-2.5 text-[13px] font-medium', `toast-${toast.kind}`)}
          >
            <span className={cn('grid h-7 w-7 shrink-0 place-items-center rounded-full', color)}>
              <Icon size={16} />
            </span>
            <span className="truncate">{toast.text}</span>
            {/* v68: نوار پیشرفت عمر تُست */}
            <span className="toast-life" style={{ animationDuration: '2.6s' }} aria-hidden />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* v64 — اسپلش قدیمی (۲.۱ ثانیه‌ای) حذف شد: کاربر خواست «این لودینگ را حذف کن».
   باز کردن اپ حالا مستقیم به فرم ورود یا لابی می‌رسد؛ فقط لودینگ جهانی صفحهٔ اول
   (یک‌بار به‌ازای هر دستگاه) و لودینگ لوگوموشن ورود به بازی باقی مانده‌اند. */
