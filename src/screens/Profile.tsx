import { useMemo, useState, useEffect, useSyncExternalStore, type ChangeEvent, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Activity, Ban, Bot, CalendarDays, Check, ChevronDown, Coins, Crown, Database, Download, Flame, Gamepad2, Gem, Headphones, Heart, Layers, Lock, Medal, Palette, Pencil, RotateCcw, ScrollText, Search, Send, Shield, ShieldCheck, ShoppingBag, Sparkles, Swords, Target, Trash2, Trophy, Upload, UserPlus, Users, Volume2, Wallet, Wrench, XCircle, X, Zap, type LucideIcon } from 'lucide-react';
import { useApp } from '@/lib/store';
import type { BuddySendResult } from '@/game/buddies'; /* v93: کد تازهٔ offline */
import { useLang } from '@/lib/i18n';
import { AVATARS } from '@/lib/data';
import { IMG } from '@/lib/assets';
import { LevelBadge } from '@/components/LevelBadge';
import { badgeTierOf, demoLevelOf } from '@/game/levelBadge';
import { MEDAL_SHELF, shelfIdxOfTier } from '@/game/medals'; /* v72: مدال‌های افسانه‌ای کلاب */
import { FramedAvatar, frameGeomCapped, Field, LangSwitch, Toggle, VerifiedTick } from '@/ui/kit';
import { resolveAvatarFrame, AVATAR_FRAMES, ownedAvatarFramesOf, equipAvatarFrame, useAvatarFrames, GIFTABLE_AVATAR_FRAME_IDS, type AvatarFrameId } from '@/game/frames'; /* v91: قاب‌های خودکار کادر حذف شدند — فقط قاب خریدنی/اهدایی */
import { ScreenScroll, TopBar } from '@/ui/Chrome';
import { BugReportModal } from '@/components/BugReportModal';
import { WalletTab } from '@/screens/Wallet';
import { ROLE_LABEL } from '@/game/access';
import { loadBugs } from '@/game/reports';
import { sfx } from '@/game/sound';
import { loadSupportBot, saveSupportBot } from '@/lib/supportBot';
import { levelOf } from '@/game/club';
import { applyImport, ACCENTS, buildExport, getPrefs, resetPrefs, storageUsage, usePrefs, haptic, type AnimLevel, type AccentId } from '@/game/prefs';
import { loadSessions, SESSION_KIND_FA } from '@/game/vault';
import { HonorsMark, nameFx } from '@/components/HonorsBits';
import { PublicProfileSheet, useMyFollowers } from '@/components/PublicProfileSheet'; /* v61: شبکهٔ اجتماعی · v62: شیت پروفایل خودم */ /* v59: قاب اسم و آیکون‌های سیستمی */
import { useHonors, FRAMES, BADGES, honorsOf, storedRecOf, equipFrame, equipBadge, setCrownVisible, STARTER_FRAME, type FrameDef, type BadgeDef } from '@/game/honors'; /* v59 */
import { RankShield, shieldForRankTierId, shieldOfBadgeTier, SHIELD_VARIANTS, VIP_SHIELD_STARS } from '@/components/RankShield'; /* v83: نشان سپری رنک‌ها — مدل ارسالی کاربر */
import { STORE_ITEMS, FRAME_STORE_ITEMS, AVA_FRAME_STORE_ITEMS, avaFrameIdFromItemId, KIND_FA, KIND_EN, themeFromItemId, saveStore, type StoreItem, type StoreState, type BgTheme, type CheckerTheme, type DiceTheme, type BoardTheme, type DeckTheme } from '@/game/store'; /* v60: خریدهای من · v78: فروشگاه قاب اسم + قاب آواتار */
import { renameIdentity } from '@/game/identity'; /* v65: Change ID */
import { useVip } from '@/game/vip'; /* v82: حساب ViP — رنک ویژه و آیکون‌های اختصاصی */
import { tuneBool, tuneNum, tuneStr } from '@/lib/tune'; /* v82: استودیو */
import { CREDIT_MAX, CREDIT_MUTE_AT, creditMuteFor, creditMuteRemaining, creditTierOf, useCredit, dailyLoginDone } from '@/game/credit'; /* v65: اعتبار بازیکن */
import type { TableTheme } from '@/game/club';
import { useSecEvents } from '@/game/security';
import { scoreStats } from '@/game/highscores';
import { RAP_TIERS, rapRankOf, rapTierOf, useRap } from '@/game/rap';
import { gameRankGetState, gameRankPosition, gameRankSubscribe, rankProgressOf, useGameRank, type GameRankId } from '@/game/gameRank'; /* v58: رنک‌بندی هر بازی در پروفایل */
import { useTuneVersion } from '@/lib/tune'; /* v81: استودیو به‌روزرسانی */
import bannerProfileGif from '@/assets/ranks/banner-profile.webp'; /* v58: گیف متحرک هدر پروفایل */
import trophyGif from '@/assets/ranks/trophy.webp'; /* v58: گیف متحرک جام */
import { GAME_FA, winRateOf, type PlayerEvent } from '@/game/events';
import { fmtMG } from '@/game/format';
import { msToNextUnit } from '@/game/health'; /* v55: باتری شارژ */
import type { GameMode } from '@/game/modes';
import { cn } from '@/utils/cn';

const MODE_FA: Record<GameMode, string> = {
  hokm: 'حکم کلاسیک',
  shelem: 'شلم حرفه‌ای',
  spades: 'حکم اسپیک',
  backgammon: 'تخته نرد',
};

/* v62: حروف روزهای هفته برای میله‌های فعالیت ۷ روزه */
const WEEK_FA = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];
const WEEK_EN = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

/* رنگ رتبهٔ کلاب — چیپ رتبه در کارت پروفایل (v31) */
const RANK_TONE: Record<string, string> = {
  'برنزی': 'from-orange-600 to-amber-400',
  'نقره‌ای': 'from-slate-300 to-slate-500',
  'طلایی': 'from-amber-300 to-yellow-500',
  'الماسی': 'from-cyan-300 to-violet-500',
};

export function ProfileScreen() {
  useTuneVersion(); /* v81: واکنش زنده به استودیو به‌روزرسانی */
  const { profileTab, setProfileTab } = useApp();
  const { t } = useLang();
  const pendingIn = useApp().buddyReqs.filter((r) => r.dir === 'in').length;
  return (
    <ScreenScroll>
      <TopBar />
      <h1 className="mb-3 mt-1 text-[26px] font-bold">{t('پروفایل', 'Profile')}</h1>
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-1">
        {(
          [
            { v: 'general', l: t('عمومی', 'General') },
            { v: 'friends', l: pendingIn > 0 ? t(`دوستان (${pendingIn})`, `Friends (${pendingIn})`) : t('دوستان', 'Friends') },
            { v: 'progress', l: t('پیشرفت من', 'My progress') },
            { v: 'wallet', l: t('کیف پول', 'Wallet') },
            { v: 'security', l: t('تنظیمات', 'Settings') },
          ] as const
        ).map((it) => (
          <button
            key={it.v}
            onClick={() => setProfileTab(it.v)}
            className={cn(
              'relative h-11 shrink-0 rounded-full px-5 text-[14px] font-semibold transition-colors',
              profileTab === it.v ? 'text-white' : 'glass-lite text-white/60 hover:text-white/90',
            )}
          >
            {profileTab === it.v && (
              <motion.span layoutId="profile-tab" className="absolute inset-0 rounded-full border border-sky-300/30 bg-linear-to-b from-[#1f1c3f] to-[#0a0916] shadow-[0_8px_24px_-6px_rgba(99,102,241,.6),inset_0_1px_0_rgba(255,255,255,.12)]" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />
            )}
            <span className="relative">{it.l}</span>
          </button>
        ))}
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={profileTab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }} className="mt-4">
          {profileTab === 'general' ? <GeneralTab /> : profileTab === 'friends' ? <FriendsTab /> : profileTab === 'progress' ? <ProgressTab /> : profileTab === 'wallet' ? <WalletTab /> : <SecurityTab />}
        </motion.div>
      </AnimatePresence>
    </ScreenScroll>
  );
}

function Label({ children }: { children: ReactNode }) {
  return <div className="mb-2.5 mt-5 text-[15px] font-bold text-white/90">{children}</div>;
}

/* ---------------- General ---------------- */
/* ————— v72: قفسهٔ مدال‌ها — ده مدال افسانه‌ای کلاب از هنر اختصاصی؛
   بازشده‌ها رنگی و درخشان، قفل‌ها سایه‌انداخته؛ مدالِ رتبهٔ فعلی حلقهٔ نبض‌دار دارد ————— */
function MedalShelfCard() {
  const app = useApp();
  const { t, isFa, digits } = useLang();
  const level = levelOf(app.club.xp);
  const tier = badgeTierOf(level.level);
  const unlocked = MEDAL_SHELF.filter((m) => level.level >= m.min).length;
  const currentIdx = shelfIdxOfTier(tier);
  return (
    <div data-testid="medal-shelf" className="glass mt-2.5 rounded-[24px] p-4">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-[12px] font-bold text-white/70">
          <Medal size={14} className="text-amber-300" />
          {t('قفسهٔ مدال‌ها', 'Medal shelf')}
        </span>
        <span className="rounded-full bg-amber-400/10 px-2.5 py-0.5 text-[10.5px] font-extrabold text-amber-200 ring-1 ring-amber-300/30 tabular-nums" dir="ltr">
          {digits(unlocked)}/{digits(MEDAL_SHELF.length)}
        </span>
      </div>
      {/* پنج‌تایی دو ردیف — جمع‌وجور، بدون اسکرول */}
      <div className="mt-3 grid grid-cols-5 gap-x-1 gap-y-2.5">
        {MEDAL_SHELF.map((m, i) => {
          const open = level.level >= m.min;
          const current = i === currentIdx;
          return (
            <button
              key={m.tierFa}
              type="button"
              onClick={() => {
                sfx.click();
                app.showToast(
                  open
                    ? `${isFa ? m.artFa : m.artEn} — ${isFa ? m.tierFa : m.tierEn} · ${t('لول', 'Level')} ${digits(m.min)}${m.legendary ? '+' : ''}`
                    : t(`قفل — با رسیدن به لول ${digits(m.min)} باز می‌شود`, `Locked — unlocks at level ${digits(m.min)}`),
                  open ? 'success' : 'info',
                );
              }}
              className={cn('shelf-medal', open && 'on', current && 'cur', m.legendary && 'lgd')}
              title={open ? `${m.artFa} · ${m.tierFa}` : `${m.tierFa} — لول ${m.min}+`}
            >
              <img src={m.img} alt={m.artFa} draggable={false} loading="lazy" />
              {!open && <Lock size={9} className="shelf-lock" />}
              {current && <span className="shelf-cur-dot" aria-hidden />}
            </button>
          );
        })}
      </div>
      <div className="mt-2.5 flex items-center justify-between text-[10px] font-semibold text-white/45">
        <span>{isFa ? tier.fa : tier.en} — {t('مدال فعلی شما', 'your current medal')}</span>
        <span className="tabular-nums">{t('لول', 'Level')} {digits(level.level)}</span>
      </div>
    </div>
  );
}

function GeneralTab() {
  const app = useApp();
  const { t, isFa, digits } = useLang();
  const [name, setLocalName] = useState(app.name);
  /* v52: فیکس آواتار شخصی — قبلاً با URL.createObjectURL ذخیره می‌شد که بعد از رفرش از
     بین می‌رفت و حافظه هم درز می‌کرد؛ حالا تصویر کوچک‌سازی و به dataURL ماندگار تبدیل می‌شود */
  const onUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!f.type.startsWith('image/')) {
      sfx.illegal();
      app.showToast(t('یک فایل تصویری انتخاب کنید', 'Pick an image file'), 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const src = String(reader.result || '');
      const img = new Image();
      img.onload = () => {
        const max = 256;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        try {
          const cv = document.createElement('canvas');
          cv.width = w;
          cv.height = h;
          const cx = cv.getContext('2d');
          if (cx) cx.drawImage(img, 0, 0, w, h);
          app.setCustomAvatar(cx ? cv.toDataURL('image/png') : src);
        } catch {
          app.setCustomAvatar(src);
        }
        sfx.coin();
        app.showToast(t('آواتار جدید ذخیره شد — بعد از رفرش هم می‌ماند ✨', 'New avatar saved — it survives reload now ✨'));
      };
      img.onerror = () => {
        sfx.illegal();
        app.showToast(t('خواندن تصویر ممکن نشد', 'Could not read the image'), 'error');
      };
      img.src = src;
    };
    reader.onerror = () => {
      sfx.illegal();
      app.showToast(t('خواندن فایل ممکن نشد', 'Could not read the file'), 'error');
    };
    reader.readAsDataURL(f);
  };
  const save = () => {
    const next = name.trim().slice(0, 14) || 'مهمان بمب';
    if (next === (app.name || '').trim()) {
      app.showToast(t('تغییری برای ذخیره نیست', 'Nothing to save'), 'info');
      return;
    }
    /* ————— v65: تغییر شناسهٔ بازی فقط با Change ID (ViP فروشگاه) —————
       شناسهٔ تلگرام محرمانه می‌ماند؛ هر تغییر شناسه، یک اعتبار از خرید Change ID
       مصرف می‌کند و همهٔ رنک‌ها و اعتبار و رپ به شناسهٔ تازه منتقل می‌شود. */
    const uses = app.cosmetics.changeIdUses ?? 0;
    if (uses <= 0) {
      sfx.illegal();
      app.showToast(
        t('تغییر شناسه با قلم ViP «Change ID» است — از فروشگاه تهیه کنید', 'Changing your game ID needs the ViP “Change ID” item — get it from the store'),
        'error',
      );
      return;
    }
    const r = renameIdentity(app.name || '', next);
    if (!r.ok) {
      sfx.illegal();
      app.showToast(t(r.error ?? 'شناسهٔ نامعتبر است', r.error ?? 'Invalid game ID'), 'error');
      return;
    }
    app.updateCosmetics((prev: StoreState) => {
      const n: StoreState = { ...prev, changeIdUses: Math.max(0, (prev.changeIdUses ?? 0) - 1) };
      saveStore(n);
      return n;
    });
    app.setName(next);
    sfx.coin();
    app.showToast(
      t(`شناسهٔ بازی شما «${next}» شد — رنک‌ها، رپ و اعتبار منتقل شد ✓`, `Your game ID is now “${next}” — ranks, RP and credit moved over ✓`),
      'success',
    );
  };

  /* ————— v42: «ربات پشتیبان» دلخواه ادمین — تصویر و متن آزاد —————
     قبلاً این کادر اسپرایت آزمایشی با برچسب «جهت تست» بود؛ حالا ادمین هر عکس و
     متنی می‌تواند بگذارد و در پنل «کادر تیم بازی» باشگاه هم دیده می‌شود. ————— */
  const [sbSaved, setSbSaved] = useState(() => loadSupportBot());
  const [sbDraft, setSbDraft] = useState(sbSaved);
  const [sbEdit, setSbEdit] = useState(false);
  /* v62: شیت پروفایل عمومی خود بازیکن — با لمس کاشی دنبال‌کننده باز می‌شود */
  const [openSelfProfile, setOpenSelfProfile] = useState(false);
  const sbCaption = sbSaved.caption.trim() || t('ربات پشتیبان', 'Support bot');

  const openSbEditor = () => {
    setSbDraft(sbSaved);
    setSbEdit(true);
    sfx.click();
  };

  const onSbImage = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!f.type.startsWith('image/')) {
      sfx.illegal();
      app.showToast(t('یک فایل تصویری انتخاب کنید', 'Pick an image file'), 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const src = String(reader.result || '');
      const img = new Image();
      img.onload = () => {
        /* کوچک‌سازی تا ۳۲۰px تا حافظهٔ localStorage سبک بماند */
        const max = 320;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        try {
          const cv = document.createElement('canvas');
          cv.width = w;
          cv.height = h;
          const cx = cv.getContext('2d');
          if (cx) cx.drawImage(img, 0, 0, w, h);
          setSbDraft((d) => ({ ...d, img: cx ? cv.toDataURL('image/png') : src }));
        } catch {
          setSbDraft((d) => ({ ...d, img: src }));
        }
        sfx.click();
        app.showToast(t('تصویر آماده شد — با «ذخیره» ثبت کنید', 'Image ready — confirm with Save'), 'info');
      };
      img.onerror = () => {
        sfx.illegal();
        app.showToast(t('خواندن تصویر ممکن نشد', 'Could not read the image'), 'error');
      };
      img.src = src;
    };
    reader.onerror = () => {
      sfx.illegal();
      app.showToast(t('خواندن فایل ممکن نشد', 'Could not read the file'), 'error');
    };
    reader.readAsDataURL(f);
  };

  const saveSb = () => {
    const next = { img: sbDraft.img, caption: sbDraft.caption.trim().slice(0, 30) };
    setSbSaved(next);
    saveSupportBot(next);
    setSbEdit(false);
    sfx.coin();
    app.showToast(t('ربات پشتیبان به‌روز شد — در باشگاه هم دیده می‌شود', 'Support bot updated — it shows in the club too'), 'success');
  };

  const resetSb = () => {
    setSbDraft({ img: null, caption: '' });
    sfx.click();
    app.showToast(t('به پیش‌فرض برگشت — برای ثبت «ذخیره» را بزنید', 'Back to default — hit Save to confirm'), 'info');
  };

  const level = levelOf(app.club.xp);
  const st = app.events.stats;
  const rankTone = RANK_TONE[level.rank] ?? 'from-violet-400 to-indigo-500';
  const tier = badgeTierOf(level.level);
  const idShield = shieldOfBadgeTier(tier); /* v83: نشان سپری کارت هویت */
  /* v91: قاب آواتار من — فقط قاب اهدایی/خریدنیِ فعال؛ قاب‌های خودکار کادر حذف شدند */
  useAvatarFrames(); /* هم‌گامی زندهٔ قاب با اهدای مدیریت */
  const identityFrame = resolveAvatarFrame(app.adminRole, app.name?.trim() || app.user.username);
  /* v85: هندسهٔ هنر قاب — فضای بال‌ها/ربان در چیدمان رزرو می‌شود تا «بهم ریختگی» رخ ندهد
     v86: با سقفِ سخت (frameGeomCapped) — هنر قاب در کارت هویت هرگز نمی‌تواند از ۱۱۲px بزرگ‌تر شود */
  const idFrameGeom = frameGeomCapped(identityFrame, 62, 112);
  /* v61: شمارندهٔ دنبال‌کنندهٔ خودم به سبک اینستاگرام */
  const myFollowers = useMyFollowers(app.user.username);
  const sinceFmt = ((): Intl.DateTimeFormatOptions => {
    const fmt = tuneStr('locDateFmt', 'medium');
    return fmt === 'short' ? { year: '2-digit', month: '2-digit', day: '2-digit' } : fmt === 'long' ? { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' } : { year: 'numeric', month: 'short', day: 'numeric' };
  })();
  const sinceLocale = tuneBool('locJalaliMonth', true) ? (isFa ? 'fa-IR' : 'en-GB') : 'en-US';
  const sinceLabel = (() => {
    try {
      return new Intl.DateTimeFormat(sinceLocale, sinceFmt).format(new Date(app.club.since));
    } catch {
      return digits(new Date(app.club.since).toISOString().slice(0, 10));
    }
  })();
  /* کامل بودن پروفایل (v31 · v52): حالا ۶ شاخص — نام، آواتار، سطح، اولین برد، اولین دوست و ۵ بازی ثبت‌شده */
  const checks = [
    { ok: !!app.name.trim() && app.name.trim() !== 'مهمان بمب', label: t('نام بازیکن', 'Player name') },
    { ok: !!app.customAvatar || app.avatarIdx > 0, label: t('آواتار شخصی', 'Personal avatar') },
    { ok: level.level >= 2, label: t('سطح ۲ کلاب', 'Club level 2') },
    { ok: st.wins >= 1, label: t('اولین برد', 'First win') },
    { ok: app.buddies.length >= 1, label: t('اولین دوست', 'First friend') },
    { ok: app.events.events.length >= 5, label: t('۵ بازی ثبت‌شده', '5 games logged') },
  ];
  const done = checks.filter((c) => c.ok).length;
  const pct = Math.round((done / checks.length) * 100);
  /* v52: کارت‌های افتخار — از آمار واقعی بازیکن مشتق می‌شود */
  const feats = [
    { ok: st.wins >= 1, label: t('اولین برد', 'First win') },
    { ok: st.wins >= 5, label: t('۵ برد', '5 wins') },
    { ok: st.wins >= 20, label: t('۲۰ برد', '20 wins') },
    { ok: level.level >= 5, label: t('سطح ۵', 'Level 5') },
    { ok: level.rank === 'الماسی', label: t('رتبهٔ الماسی', 'Diamond rank') },
    { ok: app.events.events.length >= 100, label: t('۱۰۰ بازی', '100 games') },
  ];
  /* v52: نوار فعالیت ۷ روز اخیر — شمار بازی‌های هر روز از دفتر رویدادها */
  const daily = useMemo(() => {
    const out: number[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      out.push(app.events.events.filter((e) => new Date(e.ts).toDateString() === new Date(key).toDateString()).length);
    }
    return out;
  }, [app.events.events]);
  const dailyMax = Math.max(1, ...daily);
  /* ————— v82: حساب ViP — رنک ViP، آیکون‌های ویژه، هالهٔ طلایی و فروشگاه ویژه —————
     عضویت فقط با اعطای ادمین یا خرید رسمی؛ اقلام ویژه (vipx-*) از فروشگاه ویژهٔ ViP */
  const vipRec = useVip(app.name || app.user.username);
  const vipOn = !!vipRec && app.admin.settings.vipProfileShow !== false;
  const vipOwned = (id: string): boolean => app.cosmetics.owned.includes(id);
  /* v82: کلیدهای ظاهری پروفایل از استودیو */
  const prof = (id: string, fb: boolean): boolean => tuneBool(id, fb);

  return (
    <div>
      {/* ————— کارت هویت حرفه‌ای پروفایل (v31 · بازچینش کامل v62: چیدمان سه‌ردیفی متوازن) —————
          v82: عضو ViP → هالهٔ طلایی ویژه دور کارت */}
      <div data-testid="profile-identity" className={cn('relative overflow-hidden rounded-[28px] border border-violet-400/25 p-4', vipOn && vipOwned('vipx-aura') && 'vip-id-aura')} style={{ background: 'radial-gradient(120% 130% at 85% 0%, rgba(139,92,246,.4), transparent 55%), linear-gradient(155deg,#261c50,#12102a)' }}>
      {/* v86 فیکس ریشه‌ای «وقتی اکانت ViP از فروشگاه خرید می‌کنم پروفایل این‌جور می‌شود»:
          همهٔ لایه‌های تزئینی (شفق، هالهٔ محو) داخل یک ظرفِ برش‌خوردهٔ مطلق با استایل
          درون‌خطی نشسته‌اند — حتی اگر مرورگر (خصوصاً iOS Safari با ماسک روی وب‌پی
          متحرک) هنر را در اندازهٔ ذاتی نقاشی کند، فیزیکاً از نوار ۱۱۲ پیکسلی بالای
          کارت بیرون نمی‌زند و در جریانِ چیدمان هم هیچ اثری ندارد؛ دیگر هیچ محیطی
          نمی‌تواند «بک‌گراند بزرگ» یا «فضای خالی بالا» بسازد */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden" style={{ borderRadius: 28 }}>
        <img
          src={bannerProfileGif}
          alt=""
          draggable={false}
          data-testid="profile-banner-gif"
          className="pointer-events-none absolute top-0 left-0 select-none"
          style={{ width: '100%', height: 112, objectFit: 'cover', opacity: 0.4, maskImage: 'linear-gradient(180deg, rgba(0,0,0,.9), rgba(0,0,0,.4) 60%, transparent)', WebkitMaskImage: 'linear-gradient(180deg, rgba(0,0,0,.9), rgba(0,0,0,.4) 60%, transparent)' }}
        />
        {/* محوِ نرم زیر شفق — مطمئن‌تر از ماسک در موتورهای قدیمی‌تر */}
        <span className="absolute left-0 top-0" style={{ width: '100%', height: 112, background: 'linear-gradient(180deg, rgba(18,14,40,0) 55%, rgba(24,18,48,.55) 82%, rgba(24,18,48,.92) 100%)' }} />
        {/* هالهٔ محو گوشه — با استایل درون‌خطی تا هیچ کلاسی نتواند آن را بزرگ کند */}
        <span className="absolute" style={{ bottom: -64, insetInlineEnd: -56, width: 144, height: 144, borderRadius: 999, background: 'rgba(124,58,237,.2)', filter: 'blur(40px)' }} />
      </div>
        <div className="relative">
          {/* ردیف ۱ — آواتار + نام و نشان‌ها */}
          <div className="flex items-center gap-3.5">
            {/* v85 فیکس «بهم ریختگی»: جعبهٔ بیرونی به اندازهٔ کل هنر قاب (بال‌ها + ربان + سپر)
                بزرگ می‌شود تا فضایش در چیدمان رزرو شود؛ خوشهٔ آواتار (هاله + عکس + مدال)
                دقیقاً روی سوراخ حلقه می‌نشیند و دیگر روی نام، نشان‌ها، تاریخ و کاشی‌ها نمی‌افتد */}
            {/* v86 فیکس «بهم ریختگی پس از خرید ViP»: جعبهٔ هنر قاب با سقف سخت ۱۱۲px —
                خوشهٔ آواتار (هاله + عکس + مدال) دقیقاً روی سوراخ حلقه می‌نشیند */}
            <div className="relative shrink-0" style={idFrameGeom ? { width: idFrameGeom.w, height: idFrameGeom.h } : undefined}>
              <div
                className="relative"
                style={idFrameGeom ? { position: 'absolute', left: idFrameGeom.ax, top: idFrameGeom.ay, width: 62, height: 62 } : { width: 62, height: 62 }}
              >
                {/* v58: هالهٔ چرخان دو رنگ دور آواتار — v73 فیکس: عکس آواتار با z بالای هاله نقاشی می‌شود تا «کادر خالی» رخ ندهد */}
                <span className={cn('avatar-halo', vipOn && vipOwned('vipx-ring') && 'vip-ring')} aria-hidden />
                <span className="absolute -inset-1 rounded-full bg-linear-to-br from-violet-400 via-fuchsia-400 to-sky-400 opacity-90 blur-[3px]" />
                {/* v74: قاب آواتار — هنر اختصاصی کلاب دور عکس پروفایل */}
                <FramedAvatar src={app.avatar.img} hue={app.avatar.hue} size={62} ring frame={identityFrame} className="relative z-[1]" />
                {/* v72: مدال واقعی کلاب با قرص عدد لول — v83: نشان سپری با پالت رتبهٔ نشان —
                    v84: فقط عضو ViP نشان VIP می‌گیرد (سپر طلایی + واژهٔ VIP)؛ رنک‌های بازی هرگز VIP نمی‌گویند */}
                {getPrefs().showLevelBadge && (
                  <span className="avatar-medal" title={`${tier.fa} · ${t('لول', 'Level')} ${digits(level.level)}${vipOn ? ` · ${t('عضو ViP کلاب', 'Club ViP member')}` : ''}`}>
                    <RankShield
                      variant={vipOn ? SHIELD_VARIANTS.gold : idShield.variant}
                      stars={vipOn ? VIP_SHIELD_STARS.gold : idShield.stars}
                      vipWord={vipOn}
                      size={30}
                    />
                    <b dir="ltr">{digits(level.level)}</b>
                  </span>
                )}
              </div>
            </div>
            <div className="min-w-0 flex-1">
              {/* v59: نام با قاب اسم + آیکون سیستمی (تاج فقط ادمین — قابل خاموش/روشن)
                  v82: عضو ViP با قلم «نام طلایی» → نام طلایی + تاج کوچک ویژه */}
              <div className="flex min-w-0 items-center gap-1.5">
                <span className={cn('truncate text-[17px] font-bold', vipOn && vipOwned('vipx-name') && 'vip-name-gold')} style={nameFx(app.user.username, app.isAdmin)}>{app.user.username}</span>
                {vipOn && vipOwned('vipx-crown') && <span className="text-[14px] leading-none" title={t('تاج طلایی ViP', 'Golden ViP crown')}>♛</span>}
                <HonorsMark name={app.user.username} adminOwn={app.isAdmin} size={16} />
                {app.isAdmin && <VerifiedTick size={16} />}
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <span className={cn('inline-flex shrink-0 items-center gap-1 rounded-full bg-linear-to-r px-2.5 py-0.5 text-[11px] font-black text-white/95 shadow-sm', rankTone)}>
                  <Crown size={11} /> {level.rank}
                </span>
                {/* v83: رنک ViP — نشان سپری طلایی مدل ارسالی کاربر جای چیپ متنی — v84: با واژهٔ VIP */}
                {vipOn && tuneBool("vipRankChip", true) && (
                  <span className="vip-rank-chip vip-rank-shield" data-testid="vip-rank-chip" title={vipRec?.source === 'shop' ? t('عضویت ViP با خرید از فروشگاه', 'ViP via shop purchase') : t('اعطای مستقیم مدیریت کلاب', 'Granted by club management')}>
                    <RankShield variant={SHIELD_VARIANTS.gold} stars={VIP_SHIELD_STARS.gold} size={22} glow={false} vipWord />
                    {t('رنک ViP', 'ViP Rank')}
                  </span>
                )}
                {app.isAdmin && (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-violet-500/20 px-2 py-0.5 text-[10.5px] font-bold text-violet-200 ring-1 ring-violet-400/40">
                    <ShieldCheck size={10} /> {app.adminRole ? ROLE_LABEL[app.adminRole] : t('مدیر کلاب', 'Club admin')}
                  </span>
                )}
              </div>
              {/* v82: آیکون‌های ویژهٔ ViP — اقلام فروشگاه ویژه؛ قلم‌های خریداری‌شده می‌درخشند */}
              {vipOn && tuneBool("vipIconsRow", true) && (
                <div className="vip-icons-row mt-1.5" data-testid="vip-icons">
                  {([
                    ['vipx-crown', '♛'],
                    ['vipx-aura', '✦'],
                    ['vipx-ring', '◎'],
                    ['vipx-name', '✎'],
                    ['vipx-badge', '★'],
                  ] as const).map(([id, ic]) => (
                    <span key={id} className={cn('vip-icon', !vipOwned(id) && 'vip-icon-off')} title={vipOwned(id) ? t('فعال — از فروشگاه ویژهٔ ViP', 'Active — from the ViP shop') : t('از فروشگاه ویژهٔ ViP خریداری کنید', 'Buy it in the ViP shop')}>
                      {ic}
                    </span>
                  ))}
                </div>
              )}
              {/* v62: تاریخ عضویت — خط تمیز زیر نشان‌ها */}
              {prof("profSinceLine", true) && (
              <div className="mt-1 flex items-center gap-1 text-[10px] font-semibold text-white/45">
                <CalendarDays size={10} className="shrink-0" /> {t('عضو از', 'since')} {sinceLabel}
              </div>
              )}
            </div>
          </div>
          {/* ردیف ۲ — سه کاشی آمار: بمب گلد، XP، دنبال‌کننده (v62) */}
          <div className="mt-3 grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => { sfx.click(); app.setProfileTab('wallet'); }}
              className="id-tile text-start transition active:scale-95"
              title={t('رفتن به کیف پول', 'Open wallet')}
            >
              <Coins size={14} className="text-amber-300" />
              <b className="tabular-nums text-amber-200" dir="ltr">{fmtMG(app.club.coins)}</b>
              <span className="lbl">{t('بمب گلد', 'BombGold')}</span>
            </button>
            <div className="id-tile">
              <Zap size={14} className="text-violet-300" />
              <b className="tabular-nums text-violet-200" dir="ltr">{digits(app.club.xp)}</b>
              <span className="lbl">{t('امتیاز XP', 'XP points')}</span>
            </div>
            {/* v61: شمارندهٔ دنبال‌کننده به سبک اینستاگرام — v62: با لمس، پروفایل عمومی خودت باز می‌شود */}
            <button
              type="button"
              onClick={() => { sfx.click(); setOpenSelfProfile(true); }}
              className="id-tile text-start transition active:scale-95"
              data-testid="profile-followers"
              title={t('دیدن پروفایل عمومی خودم', 'Open my public profile')}
            >
              <Heart size={14} fill="currentColor" className="text-rose-300" />
              <b className="tabular-nums text-rose-200" dir="ltr">{digits(String(myFollowers))}</b>
              <span className="lbl">{t('دنبال‌کننده', 'followers')}</span>
            </button>
          </div>
          {/* ردیف ۳ — نوار ویترین: ویترین لول بازیکن یا ربات پشتیبان ادمین (v62 افقی و کم‌ارتفاع)
              کلاس‌های lvl-showcase/ghost-frame حفظ شده‌اند — سازگاری کامل با اسکریپت‌های رگرسیون */}
          <div className={cn("id-showcase mt-2", !prof("profShowLevelCard", true) && "hidden")}>
            {app.isAdmin ? (
              <button
                type="button"
                onClick={openSbEditor}
                className="id-show-btn ghost-frame ghost-frame-edit"
                title={t('ربات پشتیبان — برای تغییر تصویر و متن بزنید', 'Support bot — tap to change its image and text')}
              >
                <img src={sbSaved.img || IMG.ghostAdmin} alt="" draggable={false} className="id-show-img" />
                <span className="ghost-tag">{sbCaption}</span>
                <span className="ghost-edit-dot"><Pencil size={10} /></span>
              </button>
            ) : (
              <div className="id-show-btn lvl-showcase">
                <LevelBadge level={level.level} size="md" />
                <span className="min-w-0 flex-1">
                  <span className="lvl-tier-name block truncate">{isFa ? tier.fa : tier.en}</span>
                  <span className="lvl-bracket block">{t('لول', 'Level')} {digits(level.level)}</span>
                </span>
              </div>
            )}
          </div>
          {/* ردیف ۴ — نوار XP با جاروی نور زنده (v58) */}
          <div className="relative mt-3">
            <div className="flex items-center justify-between text-[11px] font-semibold text-white/55">
              <span>{t('تا سطح بعدی کلاب', 'to the next club level')}</span>
              <span className="tabular-nums text-violet-200" dir="ltr">{digits(level.progress)}٪</span>
            </div>
            <div className="xp-shimmer mt-1.5 h-2.5 overflow-hidden rounded-full bg-black/45">
              <motion.div initial={{ width: 0 }} animate={{ width: `${level.progress}%` }} transition={{ duration: 1, ease: 'easeOut' }} className="h-full rounded-full bg-linear-to-r from-violet-400 via-fuchsia-400 to-sky-400 shadow-[0_0_10px_rgba(167,139,250,.6)]" />
            </div>
          </div>
        </div>
      </div>

      {/* v62: شیت پروفایل عمومی خودِ بازیکن — با لمس کاشی دنبال‌کننده */}
      {openSelfProfile && (
        <PublicProfileSheet name={app.user.username} selfName={app.user.username} adminOwn={app.isAdmin} onClose={() => setOpenSelfProfile(false)} />
      )}

      {/* ————— v72: قفسهٔ مدال‌ها — ویترین ده مدال افسانه‌ای ————— */}
      <MedalShelfCard />

      {/* ————— کامل بودن پروفایل (v31) — v72: جمع‌وجورتر — v82: کلید نمایش ————— */}
      <div className={cn("glass mt-2.5 rounded-[24px] p-3.5", !prof("profShowCompleteness", true) && "hidden")}>
        <div className="flex items-center justify-between text-[12px] font-bold text-white/70">
          <span className="flex items-center gap-1.5"><Sparkles size={14} className="text-violet-300" /> {t('کامل بودن پروفایل', 'Profile completeness')}</span>
          <span className="tabular-nums text-violet-200" dir="ltr">{digits(done)}/{digits(checks.length)} · {digits(pct)}٪</span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-black/40">
          <motion.div initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 1, ease: 'easeOut' }} className="h-full rounded-full bg-linear-to-r from-emerald-400 to-sky-400" />
        </div>
        {/* v62: شاخص‌های کامل بودن در شبکهٔ دو ستونی مرتب — نه ردیف شلوغ */}
        <div className="mt-2.5 grid grid-cols-2 gap-1.5">
          {checks.map((c) => (
            <span key={c.label} className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold', c.ok ? 'bg-emerald-500/15 text-emerald-200 ring-1 ring-emerald-400/30' : 'bg-white/[0.05] text-white/45 ring-1 ring-white/10')}>
              {c.ok ? <Check size={10} /> : <Lock size={9} />} {c.label}
            </span>
          ))}
        </div>
      </div>

      {/* ————— v52: کارت‌های افتخار — نشان‌های دریافتی از آمار واقعی — v82: کلید ————— */}
      <div className={cn("mt-2.5", !prof("profShowFeats", true) && "hidden")}>
        <div className="mb-2 flex items-center justify-between px-1">
          <span className="text-[12.5px] font-extrabold text-white/70">{t('کارت‌های افتخار', 'Honor cards')}</span>
          <span className="rounded-full bg-black/40 px-2 py-0.5 text-[10.5px] font-bold text-amber-200 tabular-nums">{digits(feats.filter((f) => f.ok).length)}/{digits(feats.length)}</span>
        </div>
        {/* v62: اسکرول با قفل کارت — هر کارت از لبه شروع می‌شود */}
        <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-2 overflow-x-auto px-4 py-1">
          {feats.map((f) => (
            <span key={f.label} className={cn('inline-flex shrink-0 snap-start items-center gap-1.5 rounded-2xl px-3 py-2 text-[11px] font-bold ring-1 transition', f.ok ? 'bg-amber-400/10 text-amber-200 ring-amber-300/35' : 'bg-white/[0.03] text-white/35 ring-white/10')}>
              <Medal size={13} className={f.ok ? 'text-amber-300' : 'text-white/25'} />
              {f.label}
            </span>
          ))}
        </div>
      </div>

      {/* ————— v59: قاب و نشان‌های من — تجهیز قاب اسم + ویترین نشان‌های سیستمی ————— */}
      <MyHonorsCard />

      {/* ————— v60: خریدهای من — محصولات فروشگاهی با فعال‌سازی یک‌لمسی ————— */}
      <MyPurchasesCard />

      {/* ————— v58: رنک بازی‌ها — رنک مستقل هر بازی با نشان متحرک ————— */}
      <GameRanksCard />

      {/* ————— v52: فعالیت ۷ روز اخیر — میله‌های کوچک شمار بازی — v82: کلید ————— */}
      <div className={cn("glass mt-2.5 rounded-[24px] p-3.5", !prof("profShowActivity", true) && "hidden")}>
        <div className="flex items-center justify-between text-[12px] font-bold text-white/70">
          <span className="flex items-center gap-1.5"><Activity size={14} className="text-emerald-300" /> {t('فعالیت ۷ روز اخیر', 'Last 7 days')}</span>
          <span className="text-[10.5px] font-semibold text-white/40">{digits(daily.reduce((a, b) => a + b, 0))} {t('بازی', 'games')}</span>
        </div>
        {/* v62: حروف روزهای هفته زیر هر میله — ش ی د س چ پ ج */}
        <div className="mt-2.5 flex h-14 items-end justify-between gap-1.5">
          {daily.map((v, i) => (
            <div key={i} className="flex flex-1 flex-col items-center gap-1">
              <motion.div
                initial={{ height: 0 }}
                animate={{ height: `${Math.max(6, (v / dailyMax) * 46)}px` }}
                transition={{ duration: 0.6, delay: i * 0.05, ease: 'easeOut' }}
                className={cn('w-full max-w-[26px] rounded-lg', v > 0 ? 'bg-linear-to-t from-emerald-500 to-teal-300' : 'bg-white/[0.06]')}
              />
              <span className={cn('text-[9px]', i === 6 ? 'font-black text-emerald-300' : 'text-white/35')}>{(tuneBool('locWeekdayFa', true) ? WEEK_FA : WEEK_EN)[i]}</span>
            </div>
          ))}
        </div>
      </div>

      {/* ————— v52: کپی کارت پروفایل — خلاصهٔ بازیکن برای اشتراک‌گذاری ————— */}
      <button
        onClick={() => {
          const summary = `${app.name || app.user.username} — ${t('سطح', 'Level')} ${level.level} (${level.rank}) · ${fmtMG(app.club.coins)} MG · ${st.wins} ${t('برد', 'wins')} · ${digits(String(myFollowers))} ${t('دنبال‌کننده', 'followers')} · ${t('عضو از', 'since')} ${sinceLabel}`;
          navigator.clipboard?.writeText(summary).then(
            () => app.showToast(t('کارت پروفایل کپی شد — هرجا خواستی بچسبان ✨', 'Profile card copied — paste it anywhere ✨'), 'success'),
            () => app.showToast(t('کپی ممکن نشد', 'Could not copy'), 'error'),
          );
        }}
        className="glass-lite mt-2.5 flex h-11 w-full items-center justify-center gap-2 rounded-full text-[13px] font-bold text-white/80 transition active:scale-95"
      >
        <Sparkles size={15} className="text-violet-300" />
        {t('کپی کارت پروفایل', 'Copy profile card')}
      </button>

      <Label>{t('آواتار', 'Avatar')}</Label>
      <div className="no-scrollbar -mx-4 flex items-center gap-3 overflow-x-auto px-4 py-1">
        <label className="grid h-[62px] w-[62px] shrink-0 cursor-pointer place-items-center rounded-full border-2 border-dashed border-sky-400/40 bg-sky-400/[0.06] text-sky-300 transition hover:bg-sky-400/10">
          <Upload size={20} />
          <input type="file" accept="image/*" className="hidden" onChange={onUpload} />
        </label>
        {app.customAvatar && <AvatarOption img={app.customAvatar} hue={0} selected onClick={() => undefined} />}
        {AVATARS.map((a, i) => (
          <AvatarOption
            key={i}
            img={a.img}
            hue={a.hue}
            locked={a.locked}
            selected={!app.customAvatar && app.avatarIdx === i}
            onClick={() => (a.locked ? app.showToast(t('با سطح بالاتر کلاب باز می‌شود 🔒', 'Unlocks at a higher club level 🔒'), 'info') : app.setAvatarIdx(i))}
          />
        ))}
      </div>

      {/* ————— v74: قاب آواتار — شش قاب افسانه‌ای کلاب دور عکس پروفایل ————— */}
      <FramePicker />

      <Label>{t('نام بازیکن', 'Player name')}</Label>
      <div className="glass rounded-[24px] px-4 py-3">
        {/* v65: شناسهٔ بازی = شناسهٔ امن (تلگرام هرگز نشان داده نمی‌شود) — تغییر فقط با Change ID */}
        <Field placeholder={t('نام شما', 'Your name')} maxLength={14} value={name} onChange={(e) => setLocalName(e.target.value)} />
        <div className="mt-1.5 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-200 ring-1 ring-emerald-400/30">
            <ShieldCheck size={10} /> {t('شناسهٔ بازی محرمانه است — تلگرام نمایش داده نمی‌شود', 'Game ID is private — your Telegram ID is never shown')}
          </span>
          <span
            className={cn('inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold', (app.cosmetics.changeIdUses ?? 0) > 0 ? 'bg-amber-500/15 text-amber-200 ring-1 ring-amber-400/30' : 'bg-white/[0.06] text-white/45 ring-1 ring-white/10')}
            data-testid="changeid-uses"
          >
            {t(`اعتبار تغییر شناسه: ${digits(String(app.cosmetics.changeIdUses ?? 0))}`, `Change ID credits: ${app.cosmetics.changeIdUses ?? 0}`)}
          </span>
        </div>
        {/* v62: شمارندهٔ حروف نام — تا ۱۴ حرف مجاز */}
        <div className="mt-1 flex justify-end text-[10px] font-bold text-white/35" dir="ltr">
          {digits(String(name.length))}/۱۴
        </div>
      </div>

      <Label>{t('زبان', 'Language')}</Label>
      <LangSwitch />

      <button onClick={save} className="btn-primary mt-5 h-14 w-full rounded-full text-[15px] font-bold transition active:scale-[0.98]">
        {t('ذخیره تغییرات', 'Save changes')}
      </button>

      {/* ————— v42: ویرایشگر «ربات پشتیبان» — فقط حساب ادمین ————— */}
      <AnimatePresence>
        {sbEdit && (
          <motion.div
            className="fixed inset-0 z-[90] flex items-end justify-center bg-black/70 backdrop-blur-[6px] sm:items-center sm:p-4"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => setSbEdit(false)}
          >
            <motion.div
              className="glass-dark w-full max-w-[400px] rounded-t-[30px] p-4 sm:rounded-[30px]"
              initial={{ y: 60, opacity: 0, scale: 0.97 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 40, opacity: 0, scale: 0.97 }}
              transition={{ type: 'spring', stiffness: 340, damping: 30 }}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-label={t('ویرایش ربات پشتیبان', 'Edit support bot')}
            >
              <div className="flex items-center gap-2">
                <span className="grid h-10 w-10 place-items-center rounded-2xl bg-linear-to-br from-violet-500 to-fuchsia-600">
                  <Bot size={19} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[15.5px] font-extrabold">{t('ربات پشتیبان', 'Support bot')}</div>
                  <div className="text-[11px] text-white/55">{t('هر تصویر و متنی دلخواه — پیش‌نمایش همان لحظه', 'Any image and caption you like — live preview')}</div>
                </div>
                <button onClick={() => setSbEdit(false)} aria-label={t('بستن', 'Close')} className="grid h-8 w-8 place-items-center rounded-full bg-black/50 text-white/80 ring-1 ring-white/15 transition active:scale-90">
                  <X size={15} />
                </button>
              </div>

              {/* پیش‌نمایش زندهٔ کادر */}
              <div className="mt-4 flex justify-center">
                <div className="ghost-frame">
                  <img src={sbDraft.img || IMG.ghostAdmin} alt="" draggable={false} />
                  <span className="ghost-tag">{sbDraft.caption.trim() || t('ربات پشتیبان', 'Support bot')}</span>
                </div>
              </div>

              {/* آپلود تصویر دلخواه */}
              <div className="mt-4 flex items-center gap-2">
                <label className="flex h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl border border-violet-400/35 bg-violet-500/15 text-[12.5px] font-bold text-violet-100 transition active:scale-95">
                  <Upload size={15} /> {sbDraft.img ? t('تصویر دیگر آپلود کنید', 'Upload a different image') : t('آپلود تصویر دلخواه', 'Upload your image')}
                  <input type="file" accept="image/*" className="hidden" onChange={onSbImage} />
                </label>
                {sbDraft.img && (
                  <button
                    onClick={() => { setSbDraft((d) => ({ ...d, img: null })); sfx.click(); }}
                    className="flex h-11 items-center gap-1.5 rounded-2xl border border-white/12 bg-black/30 px-3 text-[12px] font-bold text-white/70 transition active:scale-95"
                    title={t('حذف تصویر — برگشت به روحِ شنل‌قرمز', 'Remove image — back to the red-cloaked ghost')}
                  >
                    <Trash2 size={14} /> {t('حذف تصویر', 'Remove')}
                  </button>
                )}
              </div>

              {/* متن دلخواه زیر کادر */}
              <div className="mb-2 mt-3.5 text-[12px] font-bold text-white/65">{t('متن زیر کادر', 'Caption under the frame')}</div>
              <Field
                placeholder={t('مثلاً: پشتیبانی بمب — همه‌روزه پاسخگو', 'e.g. Bomb support — always here')}
                maxLength={Math.max(10, Math.round(tuneNum("profAboutMax", 30)))} /* v82: سقف از استودیو */
                value={sbDraft.caption}
                onChange={(e) => setSbDraft((d) => ({ ...d, caption: e.target.value }))}
              />

              <div className="mt-4 flex gap-2">
                <button onClick={resetSb} className="flex h-12 items-center justify-center gap-1.5 rounded-2xl border border-white/12 bg-black/30 px-4 text-[12.5px] font-bold text-white/70 transition active:scale-95">
                  <RotateCcw size={14} /> {t('پیش‌فرض', 'Default')}
                </button>
                <button onClick={saveSb} className="btn-primary flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl text-[14px] font-extrabold transition active:scale-[0.98]">
                  <Check size={16} /> {t('ذخیره', 'Save')}
                </button>
              </div>
              <div className="mt-2 text-center text-[10px] text-white/40">
                {t('این تصویر در پنل «کادر تیم بازی» باشگاه آنلاین هم نمایش داده می‌شود', 'This image also shows in the «Game Team Crew» panel of the online club')}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}

/* ————— v78: انتخابگر قاب آواتار — «آینهٔ قاب» حرفه‌ای —————
   ۱) قاب‌های آواتار در فروشگاه هم فروخته می‌شوند (موج ۲۸، قهرمانی ۴۵ بمب گلد) —
      لمس قابِ نداشته، مستقیم فروشگاه را باز می‌کند و بعد از خرید قاب واقعاً روی عکس می‌نشیند.
   ۲) «آینهٔ قاب»: پیش‌نمایش بزرگ زندهٔ قاب فعال با درخشش — کاربر همیشه می‌بیند چه چیزی روی عکسش است.
   v91: قاب‌های خودکارِ نقش‌های کادر (سپر، بال‌وتاج، بال‌های ناظر، حلقهٔ رسمی) کامل حذف شدند —
      فقط قاب خریدنی/اهداییِ فعال روی عکس می‌نشیند؛ اهدای مدیریت هم مثل v77 سر جایش است. ————— */
function FramePicker() {
  const app = useApp();
  const { t, digits } = useLang();
  useAvatarFrames(); /* هم‌گامی زندهٔ ویترین با اهدای مدیریت و خرید فروشگاه */
  const me = app.name?.trim() || app.user.username;
  const owned = ownedAvatarFramesOf(me);
  const active = resolveAvatarFrame(app.adminRole, me);
  const equip = (id: AvatarFrameId | null) => {
    sfx.click();
    equipAvatarFrame(me, id);
    const fa = id === null ? t('بدون قاب', 'No frame') : AVATAR_FRAMES[id].fa;
    const en = id === null ? 'No frame' : AVATAR_FRAMES[id].en;
    app.showToast(t(`قاب «${fa}» روی عکس پروفایل شما نشست ✨`, `The “${en}” frame now wraps your profile photo ✨`), 'success');
  };
  /* v78: لمس قابِ نداشته = راهنمای قیمت + باز شدن مستقیم دستهٔ «قاب آواتار» فروشگاه */
  const goShop = (id: AvatarFrameId) => {
    sfx.click();
    const price = AVA_FRAME_STORE_ITEMS.find((i) => i.id === `avaframe-${id}`)?.price ?? 0;
    app.showToast(
      t(`قاب «${AVATAR_FRAMES[id].fa}» در فروشگاه باشگاه هست — ${digits(price)} بمب گلد؛ دستهٔ «قاب آواتار» برای شما باز شد`, `The “${AVATAR_FRAMES[id].en}” frame is in the club store — ${price} BombGold; the “Avatar Frames” category is open for you`),
      'info',
    );
    app.open('store');
  };
  /* v85: reserve — در کارت‌های کنارِ متن، فضای هنر قاب رزرو می‌شود تا بال‌ها روی متن نیفتند */
  const preview = (id: AvatarFrameId | null, sz = 50, reserve = false) => (
    <FramedAvatar src={app.avatar.img} hue={app.avatar.hue} size={sz} ring frame={id} reserve={reserve} />
  );

  return (
    <>
      <Label>{t('قاب آواتار', 'Avatar frame')}</Label>
      {/* ————— v78: آینهٔ قاب — پیش‌نمایش بزرگ زندهٔ قاب فعال ————— */}
      <div className="fx-mirror" data-testid="frame-mirror">
        <span className="fx-mirror-glow" aria-hidden />
        <div className="fx-mirror-ava">
          {preview(active, 86, true)}
          {active && <><i className="fx-spark s1" aria-hidden /><i className="fx-spark s2" aria-hidden /><i className="fx-spark s3" aria-hidden /></>}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-[13px] font-black text-white/92">{active ? AVATAR_FRAMES[active].fa : t('بدون قاب', 'No frame')}</span>
            {active && <span className="shrink-0 rounded-full bg-emerald-400/15 px-1.5 py-0.5 text-[8.5px] font-black text-emerald-200 ring-1 ring-emerald-300/40">{t('فعال', 'Active')}</span>}
          </div>
          <p className="mt-0.5 text-[10.5px] font-semibold leading-relaxed text-white/50">
            {active
              ? t('قاب فعال روی عکس پروفایل شماست — در کارت هویت، نوار بالا و منو دیده می‌شود.', 'This frame is live on your profile photo — visible in the identity card, top bar and menu.')
              : t('فعلاً عکس ساده دارید — از ویترین پایین یک قاب بردارید یا از فروشگاه بخرید.', 'Plain photo for now — pick a frame below or grab one from the store.')}
          </p>
        </div>
      </div>
      <div className="no-scrollbar -mx-4 flex items-center gap-2.5 overflow-x-auto px-4 py-1">
        {/* بدون قاب — همیشه در دسترس */}
        <button
          type="button"
          onClick={() => equip(null)}
          className={cn('relative grid w-[76px] shrink-0 place-items-center gap-1 rounded-2xl px-1.5 py-2 ring-1 transition active:scale-95', active === null ? 'bg-white/10 ring-white/30' : 'bg-white/[0.04] ring-white/10')}
        >
          {preview(null)}
          <span className="w-full truncate text-center text-[9px] font-bold text-white/75">{t('بدون قاب', 'No frame')}</span>
          <span className="rounded-full bg-white/10 px-1.5 text-[8px] font-black text-white/60">{t('ساده', 'Plain')}</span>
          {active === null && (
            <span className="absolute -top-1 -end-1 grid h-4.5 w-4.5 place-items-center rounded-full bg-white/70 ring-2 ring-[#110e29]">
              <Check size={10} strokeWidth={3} className="text-[#110e29]" />
            </span>
          )}
        </button>
        {/* v78: قاب‌های آواتار — دارایی با یک لمس، نداشته با قیمت + باز شدن فروشگاه */}
        {GIFTABLE_AVATAR_FRAME_IDS.map((id) => {
          const has = owned.includes(id);
          const meta = AVATAR_FRAMES[id];
          const price = AVA_FRAME_STORE_ITEMS.find((i) => i.id === `avaframe-${id}`)?.price ?? 0;
          const chip = has
            ? { label: t('دارایی', 'Owned'), cls: 'bg-emerald-400/15 text-emerald-200' }
            : { label: `${digits(price)} ${t('بمب گلد', 'MG')}`, cls: 'bg-amber-400/15 text-amber-200' };
          const activeTone = id === 'champion' ? 'bg-amber-400/10 ring-amber-300/60' : 'bg-violet-400/10 ring-violet-300/60';
          const dotTone = id === 'champion' ? 'bg-amber-500' : 'bg-violet-500';
          return (
            <button
              key={id}
              type="button"
              onClick={() => (has ? equip(id) : goShop(id))}
              className={cn('relative grid w-[76px] shrink-0 place-items-center gap-1 rounded-2xl px-1.5 py-2 ring-1 transition active:scale-95',
                active === id ? activeTone : 'bg-white/[0.04] ring-white/10')}
            >
              <span className={cn('relative', !has && 'opacity-45 grayscale')}>
                {preview(id)}
                {!has && (
                  <span className="absolute inset-0 grid place-items-center">
                    <span className="grid h-6 w-6 place-items-center rounded-full bg-black/65 ring-1 ring-white/20">
                      <Lock size={11} className="text-amber-200" />
                    </span>
                  </span>
                )}
              </span>
              <span className="w-full truncate text-center text-[9px] font-bold text-white/75">{meta.fa}</span>
              <span className={cn('rounded-full px-1.5 text-[8px] font-black', chip.cls)}>{chip.label}</span>
              {active === id && (
                <span className={cn('absolute -top-1 -end-1 grid h-4.5 w-4.5 place-items-center rounded-full ring-2 ring-[#110e29]', dotTone)}>
                  <Check size={10} strokeWidth={3} />
                </span>
              )}
            </button>
          );
        })}
      </div>
      <p className="mt-1.5 text-[10px] font-semibold leading-relaxed text-white/40">
        {t('قاب‌های تازه در دستهٔ «قاب آواتار» فروشگاه باشگاه فروخته می‌شوند — و مدیر کلاب هم می‌تواند قاب را به شما اهدا کند.', 'New frames are sold in the club store’s “Avatar Frames” category — and the club admin can still gift you one.')}
      </p>
    </>
  );
}

function AvatarOption({ img, hue, selected, locked, onClick }: { img: string; hue: number; selected: boolean; locked?: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={cn('relative h-[62px] w-[62px] shrink-0 rounded-full p-[2.5px] transition active:scale-90', selected ? 'bg-linear-to-br from-violet-400 via-blue-400 to-cyan-300 shadow-[0_0_20px_rgba(99,102,241,.6)]' : 'bg-white/10')}
    >
      <img src={img} alt="" className="h-full w-full rounded-full object-cover" style={hue ? { filter: `hue-rotate(${hue}deg) saturate(1.15)` } : undefined} />
      {locked && (
        <span className="absolute inset-[2.5px] grid place-items-center rounded-full bg-black/60 backdrop-blur-[1px]">
          <Lock size={18} className="text-amber-200" />
        </span>
      )}
      {selected && (
        <span className="absolute -bottom-0.5 -end-0.5 grid h-5 w-5 place-items-center rounded-full bg-violet-500 ring-2 ring-[#110e29]">
          <Check size={12} strokeWidth={3} />
        </span>
      )}
    </button>
  );
}

/* ---------------- v55: باتری شارژ — کارد باتری در پروفایل ----------------
   v56: جمع‌وجورتر شد — یک ردیف فشرده + نوار باتری باریک؛ همان داده‌ها و شمارش معکوس زنده،
   فقط بدون فضای اضافه. واحد بعدی با تایمر پر می‌شود (پیش‌فرض هر ۴۵ دقیقه)؛ پایان هر مسابقه
   دقیقاً یک واحد کم می‌کند (فیکس v56)؛ وقتی خالی است ورود به میز جدید بسته است. */
function BatteryCard() {
  const { t, digits, num } = useLang();
  const app = useApp();
  const st = app.admin.settings;
  const [, forceTick] = useState(0);
  /* شمارش معکوس زنده — هر ثانیه رندر می‌شود */
  useEffect(() => {
    const id = window.setInterval(() => forceTick((n) => n + 1), 1000);
    return () => window.clearInterval(id);
  }, []);
  if (!st.healthEnabled) return null;
  const cap = Math.max(1, Math.round(st.healthDailyFree));
  const cells = Math.min(12, Math.max(1, cap));
  const health = Math.max(0, Math.min(cap, app.health));
  const full = health >= cap;
  const msLeft = msToNextUnit({ day: '', health: app.health, lastTick: app.healthLastTick }, st.healthRefillMin);
  const secs = Math.ceil(msLeft / 1000);
  const mm = String(Math.floor(secs / 60)).padStart(2, '0');
  const ss = String(secs % 60).padStart(2, '0');
  const filledCells = Math.round((health / cap) * cells);
  const chargingIdx = full ? -1 : filledCells; /* خانهٔ در حال شارژ */
  const status = full
    ? { label: t('باتری پر است', 'Battery full'), cls: 'text-emerald-300', chip: 'bg-emerald-500/15 text-emerald-200 ring-emerald-400/30', ico: 'bg-linear-to-br from-lime-200 to-emerald-500 text-[#052e12]' }
    : health <= 0
      ? { label: t('خالی — برای بازی جدید منتظر شارژ بمانید', 'Empty — wait for a charge to play again'), cls: 'text-rose-300', chip: 'bg-rose-500/15 text-rose-200 ring-rose-400/30', ico: 'bg-linear-to-br from-rose-300 to-rose-500 text-[#3d0508]' }
      : { label: t('در حال شارژ…', 'Charging…'), cls: 'text-amber-300', chip: 'bg-amber-500/15 text-amber-200 ring-amber-400/30', ico: 'bg-linear-to-br from-amber-200 to-orange-500 text-[#3d2504]' };
  return (
    <div data-testid="health-battery" className="relative overflow-hidden rounded-[20px] border border-lime-300/20 p-3.5" style={{ background: 'radial-gradient(120% 100% at 0% 0%, rgba(163,230,53,.18), transparent 55%), linear-gradient(150deg,#12251a,#0d1b12)' }}>
      <div className="flex items-center gap-2.5">
        <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-xl', status.ico)}>
          <Zap size={17} fill="currentColor" />
        </span>
        <div className="min-w-0">
          <div className="truncate text-[11px] text-white/55">{t('باتری شارژ بازی', 'Game charge battery')}</div>
          <div className={cn('text-[15px] font-extrabold leading-tight tabular-nums', status.cls)} dir="ltr">
            {digits(health)}/{digits(cap)} <span className="text-[10.5px] font-bold text-white/45">{t('واحد', 'units')}</span>
          </div>
        </div>
        <span className={cn('ms-auto shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold ring-1', status.chip)}>{status.label}</span>
      </div>
      {/* بدنهٔ باتری — نوار باریک؛ خانهٔ در حال پر شدن نبض می‌زند */}
      <div className="mt-2.5 flex h-5 items-center gap-1 rounded-lg bg-black/45 p-1 ring-1 ring-white/10" aria-hidden>
        {Array.from({ length: cells }, (_, i) => (
          <span
            key={i}
            className={cn(
              'h-full flex-1 rounded-[3px] transition-colors duration-500',
              i < filledCells ? 'bg-linear-to-b from-lime-300 to-emerald-500 shadow-[0_0_6px_rgba(132,204,22,.45)]' : 'bg-white/[0.07]',
              i === chargingIdx && 'battery-charging bg-linear-to-b from-amber-200 to-orange-400',
            )}
          />
        ))}
        <span className="ms-0.5 h-full w-1.5 rounded-e-md bg-white/25" />
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[10.5px] text-white/55">
        <span>
          {full
            ? t('شارژ کامل — تایمر مکث می‌کند', 'Fully charged — timer paused')
            : <span className="tabular-nums">{t('واحد بعدی تا', 'Next unit in')} <b className="text-lime-300" dir="ltr">{digits(mm)}:{digits(ss)}</b> {t('پر می‌شود', 'fills up')}</span>}
        </span>
        <span className="rounded-full bg-black/35 px-2 py-0.5 text-[9.5px] font-bold text-lime-200/90 ring-1 ring-lime-300/25">
          {t(`هر ${digits(st.healthRefillMin)} دقیقه یک واحد`, `1 unit every ${num(st.healthRefillMin)} min`)}
        </span>
      </div>
    </div>
  );
}

/* ---------------- Progress ---------------- */
function ProgressTab() {
  const { t, num, digits } = useLang();
  const app = useApp();
  const level = levelOf(app.club.xp);
  const st = scoreStats(app.scores);
  const stats = [
    { icon: Gamepad2, label: t('مسابقه‌های ثبت‌شده', 'Matches logged'), value: num(app.history.length), cls: 'bg-violet-500/15 text-violet-300' },
    { icon: Trophy, label: t('بردها', 'Wins'), value: num(st.wins), cls: 'bg-amber-500/15 text-amber-300' },
    { icon: Target, label: t('نرخ برد', 'Win rate'), value: `${st.total ? Math.round((st.wins / st.total) * 100) : 0}٪`, cls: 'bg-emerald-500/15 text-emerald-300' },
    { icon: Zap, label: t('بهترین امتیاز', 'Best score'), value: num(st.best), cls: 'bg-sky-500/15 text-sky-300' },
  ];
  const fame = app.fame.slice(0, 6);

  return (
    <div className="space-y-4">
      <div className="relative overflow-hidden rounded-[26px] border border-amber-300/20 p-5" style={{ background: 'radial-gradient(120% 100% at 100% 0%, rgba(251,191,36,.28), transparent 55%), linear-gradient(150deg,#2b1d4f,#151131)' }}>
        <div className="flex items-center gap-3">
          {/* v39: نشان لول جای نشان سادهٔ تاج — همان هویت لول‌بندی */}
          <LevelBadge level={level.level} size="lg" />
          <div>
            <div className="text-[12px] text-white/55">{t('سطح کلاب', 'Club level')}</div>
            <div className="text-[20px] font-extrabold">
              {t(`${level.rank} — سطح ${digits(level.level)}`, `${level.rank} · Level ${digits(level.level)}`)}
            </div>
          </div>
          <span className="ms-auto rounded-full bg-white/10 px-3 py-1 text-[11.5px] font-semibold">{num(app.club.xp)} XP</span>
        </div>
        <div className="mt-4 h-3 overflow-hidden rounded-full bg-black/40">
          <motion.div initial={{ width: 0 }} animate={{ width: `${level.progress}%` }} transition={{ duration: 1.2, ease: 'easeOut' }} className="lvl-fill h-full rounded-full bg-linear-to-r from-amber-200 via-orange-400 to-pink-500 shadow-[0_0_12px_rgba(251,191,36,.6)]" />
        </div>
        <div className="mt-2 text-[12px] text-white/50">{t('با هر بازی و برد، XP بگیر و سطحت را بالا ببر', 'Earn XP with every game and climb the ranks')}</div>
      </div>

      {/* ————— v55: باتری شارژ — واحد بعدی با تایمر پر می‌شود ————— */}
      <BatteryCard />

      {/* ————— v44: امتیاز رپ — رتبهٔ رسمی بازیکن ————— */}
      <RapCard />

      {/* ————— v65: اعتبار بازیکن (Credit score) ————— */}
      <CreditScoreCard />

      <div className="grid grid-cols-2 gap-3">
        {stats.map((s) => (
          <div key={s.label} className="glass rounded-[22px] p-4">
            <span className={cn('grid h-10 w-10 place-items-center rounded-2xl', s.cls)}>
              <s.icon size={19} />
            </span>
            <div className="mt-3 text-[20px] font-extrabold tabular-nums">{s.value}</div>
            <div className="text-[12px] text-white/50">{s.label}</div>
          </div>
        ))}
      </div>

      {/* ————— رکورد برد و باخت (v28) ————— */}
      <RecordCard />
      <PerGameBreakdown />

      {/* ————— ارتقای پروفایل (v31): نشان‌ها، فعالیت و بازی محبوب ————— */}
      <AchievementsGrid />
      <ActivityStrip />
      <FavoriteGame />

      <EventTimeline />

      <div>
        <Label>{t('تالار افتخارات — قهرمانان تورنومنت', 'Hall of fame — tournament champions')}</Label>
        <div className="glass divide-y divide-white/[0.06] rounded-[24px] px-4">
          {fame.length === 0 && <div className="py-5 text-center text-[13px] text-white/40">{t('هنوز قهرمانی ثبت نشده — اولین تورنومنت را ببر!', 'No champions yet — win the first tournament!')}</div>}
          {fame.map((f, i) => (
            <div key={`${f.id}-${i}`} className="flex items-center gap-3 py-3">
              <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-full text-[14px] font-black', i === 0 ? 'bg-amber-400/20 text-amber-300' : 'bg-white/[0.06] text-white/60')}>
                {digits(i + 1)}
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13.5px] font-semibold">{f.champion}</div>
                <div className="truncate text-[11.5px] text-white/45">{f.title}</div>
              </div>
              <span className="shrink-0 text-[13px] font-bold tabular-nums text-amber-300" dir="ltr">
                +{fmtMG(f.gold)}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div>
        <Label>{t('آخرین مسابقه‌ها', 'Recent matches')}</Label>
        <div className="glass divide-y divide-white/[0.06] rounded-[24px] px-4">
          {app.history.length === 0 && <div className="py-5 text-center text-[13px] text-white/40">{t('هنوز مسابقه‌ای بازی نکردی', 'No matches yet')}</div>}
          {app.history.slice(0, 8).map((h, i) => (
            <div key={i} className="flex items-center gap-3 py-3">
              <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-xl', h.won ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300')}>
                {h.won ? <Trophy size={15} /> : <Target size={15} />}
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13.5px] font-semibold">{MODE_FA[h.mode] ?? h.mode}</div>
                <div className="text-[11.5px] text-white/45">
                  {digits(h.us ?? 0)}–{digits(h.them ?? 0)} · {digits(h.hands ?? 0)} دست
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------------- رکورد برد و باخت (donut + streaks) ---------------- */
function RecordCard() {
  const { t, digits } = useLang();
  const app = useApp();
  const s = app.events.stats;
  const rate = winRateOf(s);
  const R = 52;
  const CIRC = 2 * Math.PI * R;
  const arc = (rate / 100) * CIRC;
  const decided = s.wins + s.losses;

  return (
    <div className="glass relative overflow-hidden rounded-[26px] p-5">
      <div className="pointer-events-none absolute -end-14 -top-14 h-40 w-40 rounded-full bg-violet-500/20 blur-3xl" />
      <div className="flex items-center gap-1.5">
        <Swords size={16} className="text-violet-300" />
        <span className="text-[14.5px] font-bold">{t('رکورد برد و باخت', 'Win / Loss record')}</span>
        <span className="ms-auto rounded-full bg-white/[0.07] px-2.5 py-1 text-[11px] font-semibold text-white/60">{t('همهٔ زمان‌ها', 'all-time')}</span>
      </div>

      <div className="mt-4 flex items-center gap-5">
        <div className="relative h-[128px] w-[128px] shrink-0">
          <svg viewBox="0 0 128 128" className="h-full w-full -rotate-90">
            <circle cx="64" cy="64" r={R} fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="13" />
            <motion.circle
              cx="64" cy="64" r={R} fill="none" stroke="url(#wr-grad)" strokeWidth="13" strokeLinecap="round"
              strokeDasharray={`${arc} ${CIRC - arc}`}
              initial={{ strokeDasharray: `0 ${CIRC}` }}
              animate={{ strokeDasharray: `${arc} ${CIRC - arc}` }}
              transition={{ duration: 1.1, ease: 'easeOut' }}
            />
            <defs>
              <linearGradient id="wr-grad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#34d399" />
                <stop offset="1" stopColor="#a78bfa" />
              </linearGradient>
            </defs>
          </svg>
          <div className="absolute inset-0 grid place-items-center">
            <div className="text-center">
              <div className="text-[26px] font-black tabular-nums" dir="ltr">{digits(rate)}٪</div>
              <div className="text-[10.5px] text-white/50">{t('نرخ برد', 'win rate')}</div>
            </div>
          </div>
        </div>

        <div className="min-w-0 flex-1 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[13px] font-semibold text-emerald-300"><Trophy size={14} /> {t('بردها', 'Wins')}</span>
            <span className="text-[17px] font-extrabold tabular-nums" dir="ltr">{digits(s.wins)}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[13px] font-semibold text-rose-300"><XCircle size={14} /> {t('باخت‌ها', 'Losses')}</span>
            <span className="text-[17px] font-extrabold tabular-nums" dir="ltr">{digits(s.losses)}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[13px] font-semibold text-white/60"><Target size={14} /> {t('مساوی', 'Draws')}</span>
            <span className="text-[17px] font-extrabold tabular-nums" dir="ltr">{digits(s.draws)}</span>
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-white/[0.07] pt-2.5">
            <span className="text-[12px] text-white/55">{t('مسابقه‌های ثبت‌شده', 'Total matches')}</span>
            <span className="text-[14px] font-bold tabular-nums" dir="ltr">{digits(s.played)}</span>
          </div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl border border-amber-300/20 bg-amber-500/[0.08] px-3.5 py-2.5">
          <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-amber-200"><Flame size={13} /> {t('برد متوالی فعلی', 'Current streak')}</div>
          <div className="mt-0.5 text-[19px] font-black tabular-nums" dir="ltr">{digits(s.streakCur)}</div>
        </div>
        <div className="rounded-2xl border border-violet-400/20 bg-violet-500/[0.08] px-3.5 py-2.5">
          <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-violet-200"><Crown size={13} /> {t('بهترین رکورد برد', 'Best streak')}</div>
          <div className="mt-0.5 text-[19px] font-black tabular-nums" dir="ltr">{digits(s.streakBest)}</div>
        </div>
      </div>

      {s.forfeits > 0 && (
        <div className="mt-2.5 text-center text-[11px] text-white/40">
          {digits(s.forfeits)} {t('انصراف از میز (شمرده شد باخت)', 'mid-match leaves (counted as a loss)')}
        </div>
      )}
      {decided === 0 && (
        <div className="mt-3 text-center text-[12px] text-white/40">{t('اولین مسابقه‌ات را کامل کن تا رکورد ثبت شود', 'Finish your first match to start the record')}</div>
      )}
    </div>
  );
}

/* ---------------- عملکرد به تفکیک بازی ---------------- */
function PerGameBreakdown() {
  const { t, digits } = useLang();
  const app = useApp();
  const entries = Object.entries(app.events.stats.perGame)
    .map(([game, tally]) => ({ game, ...tally }))
    .filter((e) => e.played > 0)
    .sort((a, b) => b.played - a.played);
  if (entries.length === 0) return null;
  return (
    <div>
      <Label>{t('عملکرد به تفکیک بازی', 'Per-game performance')}</Label>
      <div className="glass space-y-3 rounded-[24px] p-4">
        {entries.map((e) => {
          const name = GAME_FA[e.game] ?? e.game;
          const total = Math.max(1, e.played);
          const w = Math.round((e.wins / total) * 100);
          const l = Math.round((e.losses / total) * 100);
          const d = Math.max(0, 100 - w - l);
          return (
            <div key={e.game}>
              <div className="flex items-center justify-between gap-2 text-[12.5px]">
                <span className="truncate font-semibold">{name}</span>
                <span className="shrink-0 tabular-nums text-white/50">
                  <span className="text-emerald-300" dir="ltr">{digits(e.wins)}</span>
                  {' / '}
                  <span className="text-rose-300" dir="ltr">{digits(e.losses)}</span>
                  {e.draws > 0 && <> · <span dir="ltr">{digits(e.draws)}</span></>}
                </span>
              </div>
              <div className="mt-1.5 flex h-2.5 overflow-hidden rounded-full bg-black/40">
                <span className="bg-linear-to-r from-emerald-500 to-emerald-400" style={{ width: `${w}%` }} />
                <span className="bg-white/15" style={{ width: `${d}%` }} />
                <span className="bg-linear-to-r from-rose-500 to-rose-400" style={{ width: `${l}%` }} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------- نشان‌ها و دستاوردها (v31) ---------------- */
interface Achievement {
  id: string;
  icon: LucideIcon;
  title: string;
  value: number;
  goal: number;
  tone: string;
}

function AchievementsGrid() {
  const { t, digits } = useLang();
  const app = useApp();
  const s = app.events.stats;
  const level = levelOf(app.club.xp);
  const list: Achievement[] = [
    { id: 'win1', icon: Trophy, title: t('اولین برد', 'First win'), value: s.wins, goal: 1, tone: 'from-emerald-400 to-teal-600' },
    { id: 'wins10', icon: Medal, title: t('ده برد', 'Ten wins'), value: s.wins, goal: 10, tone: 'from-sky-400 to-blue-600' },
    { id: 'wins50', icon: Gem, title: t('پنجاه برد', 'Fifty wins'), value: s.wins, goal: 50, tone: 'from-fuchsia-400 to-purple-600' },
    { id: 'streak5', icon: Flame, title: t('رکورد برد متوالی', 'Win streak record'), value: s.streakBest, goal: 5, tone: 'from-orange-400 to-rose-600' },
    { id: 'tour1', icon: Crown, title: t('قهرمان تورنومنت', 'Tournament champion'), value: s.tournamentsWon, goal: 1, tone: 'from-amber-300 to-yellow-600' },
    { id: 'chest10', icon: Sparkles, title: t('شکارچی گنجینه', 'Treasure hunter'), value: s.chestsOpened, goal: 10, tone: 'from-teal-300 to-emerald-600' },
    { id: 'shop5', icon: ShoppingBag, title: t('کلکسیونر فروشگاه', 'Store collector'), value: s.shopBuys, goal: 5, tone: 'from-violet-400 to-indigo-600' },
    { id: 'played25', icon: Gamepad2, title: t('کهنه‌کار میز', 'Table veteran'), value: s.played, goal: 25, tone: 'from-lime-300 to-green-600' },
    { id: 'level8', icon: Zap, title: t('ستارهٔ کلاب', 'Club star'), value: level.level, goal: 8, tone: 'from-amber-300 to-orange-500' },
  ];
  const unlocked = list.filter((a) => a.value >= a.goal).length;

  return (
    <div>
      <Label>{t('نشان‌ها و دستاوردها', 'Badges & achievements')}</Label>
      <div className="glass rounded-[24px] p-4">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-[12px] text-white/55">{t('نشان‌های کسب‌شده از رکورد بازی‌های شما', 'Earned from your match record')}</span>
          <span className="rounded-full bg-amber-400/15 px-2.5 py-1 text-[11.5px] font-bold text-amber-200 ring-1 ring-amber-300/30" dir="ltr">
            {digits(unlocked)} / {digits(list.length)}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-2.5">
          {list.map((a) => {
            const ok = a.value >= a.goal;
            const p = Math.min(100, Math.round((a.value / Math.max(1, a.goal)) * 100));
            return (
              <div key={a.id} className={cn('relative rounded-2xl border p-2.5 text-center transition', ok ? 'border-amber-300/35 bg-amber-400/[0.07] shadow-[0_0_18px_-6px_rgba(251,191,36,.5)]' : 'border-white/[0.06] bg-white/[0.03]')}>
                {ok && (
                  <span className="absolute -end-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full bg-linear-to-br from-amber-300 to-orange-500 text-amber-950 ring-2 ring-[#17142f]">
                    <Check size={11} strokeWidth={3} />
                  </span>
                )}
                <span className={cn('mx-auto grid h-9 w-9 place-items-center rounded-xl', ok ? cn('bg-linear-to-br text-white shadow-md', a.tone) : 'bg-white/[0.06] text-white/35')}>
                  <a.icon size={17} />
                </span>
                <div className={cn('mt-1.5 truncate text-[10.5px] font-bold', ok ? 'text-amber-100' : 'text-white/60')}>{a.title}</div>
                {ok ? (
                  <div className="text-[9.5px] font-bold text-emerald-300">{t('کسب شد', 'unlocked')}</div>
                ) : (
                  <>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-black/40">
                      <span className="block h-full rounded-full bg-linear-to-r from-violet-400 to-fuchsia-400" style={{ width: `${p}%` }} />
                    </div>
                    <div className="mt-1 text-[9px] tabular-nums text-white/40" dir="ltr">{digits(Math.min(a.value, a.goal))}/{digits(a.goal)}</div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ---------------- فعالیت ۱۴ روز اخیر (v31) ---------------- */
function ActivityStrip() {
  const { t, digits } = useLang();
  const app = useApp();
  const days = useMemo(() => {
    const counts = new Array(14).fill(0) as number[];
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const startMs = start.getTime() - 13 * 86400000;
    for (const e of app.events.events) {
      if (e.kind !== 'match' && e.kind !== 'forfeit') continue;
      if (e.ts < startMs) continue;
      const idx = Math.floor((e.ts - startMs) / 86400000);
      if (idx >= 0 && idx < 14) counts[idx] += 1;
    }
    return counts;
  }, [app.events.events]);
  const total = days.reduce((a, b) => a + b, 0);
  const max = Math.max(1, ...days);

  return (
    <div>
      <Label>{t('فعالیت ۱۴ روز اخیر', 'Last 14 days activity')}</Label>
      <div className="glass rounded-[24px] p-4">
        <div className="mb-3 flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-[12px] text-white/55"><Activity size={13} className="text-sky-300" /> {t('مسابقه‌های کامل‌شده در هر روز', 'matches finished per day')}</span>
          <span className="rounded-full bg-sky-400/15 px-2.5 py-1 text-[11.5px] font-bold text-sky-200 ring-1 ring-sky-300/30">
            {digits(total)} {t('مسابقه', 'matches')}
          </span>
        </div>
        {total === 0 ? (
          <div className="py-3 text-center text-[12px] text-white/40">{t('هنوز مسابقه‌ای این روزها بازی نکردی — شروع کن!', 'No matches recently — jump into a table!')}</div>
        ) : (
          <div className="flex h-16 items-end gap-1">
            {days.map((c, i) => (
              <div key={i} className="flex h-full min-w-0 flex-1 flex-col justify-end" title={`${digits(c)} ${t('مسابقه', 'matches')}`}>
                {c > 0 ? (
                  <span
                    className={cn('w-full rounded-t-md', i === days.length - 1 ? 'bg-linear-to-t from-violet-500 to-fuchsia-400 shadow-[0_0_10px_rgba(167,139,250,.55)]' : 'bg-linear-to-t from-indigo-500/70 to-sky-400/80')}
                    style={{ height: `${Math.max(10, Math.round((c / max) * 100))}%` }}
                  />
                ) : (
                  <span className="h-[3px] w-full rounded-full bg-white/10" />
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------------- بازی محبوب شما (v31) ---------------- */
function FavoriteGame() {
  const { t, digits } = useLang();
  const app = useApp();
  const top = Object.entries(app.events.stats.perGame)
    .map(([game, tally]) => ({ game, ...tally }))
    .filter((e) => e.played > 0)
    .sort((a, b) => b.played - a.played)[0];
  if (!top) return null;
  const name = GAME_FA[top.game] ?? top.game;
  const wr = Math.round((top.wins / Math.max(1, top.played)) * 100);
  return (
    <div className="relative overflow-hidden rounded-[24px] border border-sky-300/20 p-4" style={{ background: 'radial-gradient(130% 120% at 90% 10%, rgba(56,189,248,.22), transparent 55%), linear-gradient(150deg,#1b2340,#10131f)' }}>
      <div className="flex items-center gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-sky-400 to-indigo-600 text-white shadow-lg shadow-sky-500/30">
          <Gamepad2 size={21} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[11px] text-white/55">{t('بازی محبوب شما', 'Your favourite game')}</div>
          <div className="truncate text-[15.5px] font-extrabold">{name}</div>
        </div>
        <div className="shrink-0 text-center">
          <div className="text-[18px] font-black tabular-nums text-sky-200" dir="ltr">{digits(wr)}٪</div>
          <div className="text-[10px] text-white/45">{t('نرخ برد', 'win rate')}</div>
        </div>
      </div>
      <div className="mt-3 flex items-center gap-2 text-[11px] font-semibold">
        <span className="rounded-full bg-white/[0.07] px-2.5 py-1 text-white/65" dir="ltr">{digits(top.played)} {t('مسابقه', 'matches')}</span>
        <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-emerald-200 ring-1 ring-emerald-400/25" dir="ltr">{digits(top.wins)} {t('برد', 'wins')}</span>
        <span className="rounded-full bg-rose-500/15 px-2.5 py-1 text-rose-200 ring-1 ring-rose-400/25" dir="ltr">{digits(top.losses)} {t('باخت', 'losses')}</span>
      </div>
    </div>
  );
}

/* ---------------- تایم‌لاین رویدادهای بازیکن ---------------- */
const EVENT_META: Record<PlayerEvent['kind'], { icon: LucideIcon; cls: string }> = {
  match: { icon: Swords, cls: 'bg-emerald-500/15 text-emerald-300' },
  forfeit: { icon: XCircle, cls: 'bg-rose-500/15 text-rose-300' },
  tournament: { icon: Crown, cls: 'bg-amber-500/15 text-amber-300' },
  chest: { icon: Sparkles, cls: 'bg-sky-500/15 text-sky-300' },
  shop: { icon: ShoppingBag, cls: 'bg-violet-500/15 text-violet-300' },
  deposit: { icon: Wallet, cls: 'bg-emerald-500/15 text-emerald-300' },
  reward: { icon: Sparkles, cls: 'bg-amber-500/15 text-amber-300' },
  level: { icon: Zap, cls: 'bg-violet-500/15 text-violet-300' },
};

function EventTimeline() {
  const { t, ago } = useLang();
  const app = useApp();
  const events = app.events.events.slice(0, 14);
  return (
    <div>
      <Label>{t('رویدادهای اخیر شما', 'Your recent events')}</Label>
      <div className="glass divide-y divide-white/[0.06] rounded-[24px] px-4">
        {events.length === 0 && (
          <div className="py-5 text-center text-[13px] text-white/40">
            {t('هنوز رویدادی ثبت نشده — برد و باخت، خرید، شارژ و قهرمانی همه اینجا ثبت می‌شود', 'No events yet — wins, losses, purchases, top-ups and titles all land here')}
          </div>
        )}
        {events.map((e) => {
          const meta = EVENT_META[e.kind];
          const won = e.kind === 'match' || e.kind === 'forfeit' ? (e.draw ? 'bg-white/[0.06] text-white/70' : e.won ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300') : meta.cls;
          const Icon = e.kind === 'match' || e.kind === 'forfeit' ? (e.draw ? Swords : e.won ? Trophy : XCircle) : meta.icon;
          return (
            <div key={e.id} className="flex items-center gap-3 py-3">
              <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-xl', won)}>
                <Icon size={15} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13px] font-semibold">{e.label}</div>
                {e.detail && <div className="truncate text-[11.5px] text-white/45">{e.detail}</div>}
              </div>
              <div className="shrink-0 text-end">
                {typeof e.gold === 'number' && e.gold !== 0 && (
                  <div className={cn('text-[12px] font-bold tabular-nums', e.gold > 0 ? 'text-emerald-300' : 'text-orange-300')} dir="ltr">
                    {e.gold > 0 ? `+${fmtMG(e.gold)}` : `−${fmtMG(-e.gold)}`}
                  </div>
                )}
                <div className="text-[10.5px] text-white/35">{ago(e.ts)}</div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------- Settings ---------------- */
/* ---------------- v52: مرکز تنظیمات کامل (تب تنظیمات پروفایل) ----------------
   شش بخش: صدا و لرزش · نمایش و تم رنگی · اعلان‌ها · حریم خصوصی · امنیت من · ابزار داده
   همه در «bombclub-prefs-v2» با گارد یکپارچگی ذخیره می‌شود و روی ریشهٔ اپ اعمال می‌گردد. */
function SecurityTab() {
  const app = useApp();
  const { t, isFa, setLang, digits } = useLang();
  const [bugsOpen, setBugsOpen] = useState(false);
  const [bugCount, setBugCount] = useState(() => loadBugs().length);
  const [prefs, patch] = usePrefs();
  const [impText, setImpText] = useState('');
  const [impMsg, setImpMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [showImp, setShowImp] = useState(false);
  const [secTick, setSecTick] = useState(0);
  const secEvents = useSecEvents();
  const myName = app.name?.trim() || 'مهمان بمب';
  const mySessions = loadSessions().filter((s) => s.kind === 'out' || s.who === myName || s.kind !== 'admin').slice(0, 5);
  const mySecEvents = secEvents.filter((e) => (e.who && e.who === myName) || (e.kind === 'tamper' || e.kind === 'pin' || e.kind === 'login')).slice(0, 6);
  const usage = useMemo(() => storageUsage(), [secTick]);

  const toggles: { icon: typeof Volume2; label: string; sub: string; v: boolean; set: (v: boolean) => void; tone?: string }[] = [
    { icon: Volume2, label: t('جلوه‌های صوتی', 'Sound effects'), sub: t('صدا در بازی‌ها و منو', 'Sounds in games and menus'), v: !app.muted, set: (v: boolean) => app.setMuted(!v) },
    { icon: Activity, label: t('لرزش لمسی', 'Haptic feedback'), sub: t('لرزش کوتاه روی رویدادهای مهم', 'Short vibration on key moments'), v: prefs.haptics, set: (v: boolean) => patch({ haptics: v }) },
    {
      icon: ScrollText,
      label: t('فیلتر گفتگو', 'Chat filter'),
      sub: t('پالایش الفاظ نامناسب چت', 'Mask profanity in chat'),
      v: app.admin.settings.chatFilter,
      set: (v: boolean) => app.updateAdmin({ ...app.admin, settings: { ...app.admin.settings, chatFilter: v } }),
    },
    { icon: Send, label: t('صدای اعلان', 'Notification sound'), sub: t('زنگ کوتاه هنگام اعلان تازه', 'A short chime for new notifications'), v: prefs.notifSound, set: (v: boolean) => patch({ notifSound: v }) },
    { icon: Bot, label: t('پیش‌نمایش اعلان', 'Notification preview'), sub: t('متن اعلان در فهرست دیده شود', 'Show the body text in the list'), v: prefs.notifPreview, set: (v: boolean) => patch({ notifPreview: v }) },
    { icon: Users, label: t('نمایش وضعیت آنلاین من', 'Show my online status'), sub: t('دوستان ببینند آنلاینم', 'Friends can see when I am online'), v: prefs.showOnline, set: (v: boolean) => patch({ showOnline: v }) },
    { icon: Medal, label: t('نمایش نشان سطح من', 'Show my level badge'), sub: t('عدد سطح کنار آواتارم', 'The level number beside my avatar'), v: prefs.showLevelBadge, set: (v: boolean) => patch({ showLevelBadge: v }) },
    { icon: Layers, label: t('کارت‌های فشرده', 'Compact cards'), sub: t('لیست‌های لابی جمع‌وجورتر', 'Tighter lobby lists for small screens'), v: prefs.density === 'compact', set: (v: boolean) => patch({ density: v ? 'compact' : 'cozy' }) },
  ];

  const animOptions: { id: AnimLevel; label: string }[] = [
    { id: 'full', label: t('کامل', 'Full') },
    { id: 'lite', label: t('سبک', 'Lite') },
    { id: 'off', label: t('خاموش', 'Off') },
  ];

  const Section = ({ icon: Ico, title, sub, tone = 'text-violet-200', children }: { icon: LucideIcon; title: string; sub?: string; tone?: string; children: ReactNode }) => (
    <div className="glass rounded-[24px] p-4">
      <div className="mb-2 flex items-center gap-2">
        <span className={cn('grid h-9 w-9 place-items-center rounded-2xl bg-white/[0.06]', tone)}>
          <Ico size={17} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[13.5px] font-bold">{title}</div>
          {sub && <div className="text-[11px] text-white/45">{sub}</div>}
        </div>
      </div>
      {children}
    </div>
  );

  return (
    <div className="space-y-4">
      {/* ————— صدا و لرزش ————— */}
      <Section icon={Volume2} title={t('صدا و لرزش', 'Sound & haptics')} sub={t('حس لمسی کلاب را خودت تنظیم کن', 'Tune how the club feels')}>
        <div className="divide-y divide-white/[0.06]">
          {toggles.slice(0, 3).map((x) => (
            <div key={x.label} className="flex items-center gap-3 py-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-white/[0.06] text-violet-200">
                <x.icon size={18} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-[13px] font-semibold">{x.label}</div>
                <div className="text-[11px] text-white/45">{x.sub}</div>
              </div>
              <Toggle checked={x.v} onChange={x.set} />
            </div>
          ))}
        </div>
      </Section>

      {/* ————— نمایش و تم رنگی ————— */}
      <Section icon={Palette} title={t('نمایش و تم رنگی', 'Display & accent')} sub={t('چهار تم زندهٔ کلاب + سطح انیمیشن', 'Four live accents + the animation level')}>
        <div className="mb-1 text-[11.5px] font-bold text-white/60">{t('تم رنگی', 'Accent theme')}</div>
        <div className="grid grid-cols-2 gap-2">
          {ACCENTS.map((a) => (
            <button
              key={a.id}
              data-testid={`accent-${a.id}`}
              onClick={() => { patch({ accent: a.id as AccentId }); sfx.click(); haptic(12); }}
              className={cn('flex items-center gap-2.5 rounded-2xl border p-2.5 text-start transition active:scale-95', prefs.accent === a.id ? 'border-violet-300/60 bg-white/[0.07]' : 'border-white/10 bg-white/[0.03]')}
            >
              <span className="h-8 w-8 shrink-0 rounded-xl shadow-inner" style={{ background: a.swatch }} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12px] font-bold">{a.name}</span>
                <span className="block truncate text-[10px] text-white/40">{a.desc}</span>
              </span>
              {prefs.accent === a.id && <Check size={14} className="shrink-0 text-emerald-300" />}
            </button>
          ))}
        </div>
        <div className="mb-1 mt-3 text-[11.5px] font-bold text-white/60">{t('سطح انیمیشن', 'Animation level')}</div>
        <div className="grid grid-cols-3 gap-1 rounded-full bg-black/30 p-1 ring-1 ring-white/10">
          {animOptions.map((o) => (
            <button
              key={o.id}
              onClick={() => { patch({ anim: o.id }); sfx.click(); }}
              className={cn('grid h-9 place-items-center rounded-full text-[12px] font-bold transition', prefs.anim === o.id ? 'bg-white/15 text-white shadow-sm' : 'text-white/50')}
            >
              {o.label}
            </button>
          ))}
        </div>
        <div className="mt-2.5 divide-y divide-white/[0.06]">
          {toggles.slice(3).map((x) => (
            <div key={x.label} className="flex items-center gap-3 py-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-white/[0.06] text-violet-200">
                <x.icon size={18} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-[13px] font-semibold">{x.label}</div>
                <div className="text-[11px] text-white/45">{x.sub}</div>
              </div>
              <Toggle checked={x.v} onChange={x.set} />
            </div>
          ))}
        </div>
      </Section>

      {/* ————— اعلان‌ها ————— */}
      <Section icon={Send} title={t('اعلان‌ها', 'Notifications')} sub={t('خواندن و گروه‌بندی اعلان‌های کلاب', 'Reading & grouping the club notifications')}>
        <div className="divide-y divide-white/[0.06]">
          <div className="flex items-center gap-3 py-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-white/[0.06] text-sky-200">
              <Layers size={18} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-semibold">{t('گروه‌بندی امروز/دیروز', 'Today / Yesterday groups')}</div>
              <div className="text-[11px] text-white/45">{t('فهرست اعلان‌ها بر اساس روز دسته می‌شود', 'The list is grouped by day')}</div>
            </div>
            <Toggle checked={prefs.notifGroups} onChange={(v: boolean) => patch({ notifGroups: v })} />
          </div>
          <div className="flex items-center gap-3 py-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-white/[0.06] text-sky-200">
              <Bot size={18} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-semibold">{t('پیش‌نمایش متن اعلان', 'Show notification body')}</div>
              <div className="text-[11px] text-white/45">{t('خلاصهٔ پیام زیر عنوان دیده می‌شود', 'A summary shows under the title')}</div>
            </div>
            <Toggle checked={prefs.notifPreview} onChange={(v: boolean) => patch({ notifPreview: v })} />
          </div>
        </div>
      </Section>

      {/* ————— حریم خصوصی ————— */}
      <Section icon={ShieldCheck} title={t('حریم خصوصی', 'Privacy')} sub={t('چه چیزی از شما دیده شود', 'What others can see')}>
        <div className="divide-y divide-white/[0.06]">
          {toggles.slice(5, 7).map((x) => (
            <div key={x.label} className="flex items-center gap-3 py-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-white/[0.06] text-emerald-200">
                <x.icon size={18} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-[13px] font-semibold">{x.label}</div>
                <div className="text-[11px] text-white/45">{x.sub}</div>
              </div>
              <Toggle checked={x.v} onChange={x.set} />
            </div>
          ))}
        </div>
      </Section>

      {/* ————— امنیت من — نشست‌ها، رویدادهای امنیتی و وضعیت دستگاه ————— */}
      <Section icon={Shield} title={t('امنیت من', 'My security')} sub={t('نشست‌های اخیر، رویدادهای امنیتی و سلامت داده', 'Recent sessions, security events & data health')}>
        <div data-testid="my-sessions" className="rounded-2xl bg-white/[0.04] p-2.5">
          <div className="mb-1.5 text-[11px] font-bold text-white/55">{t('نشست‌های اخیر', 'Recent sessions')}</div>
          {mySessions.length === 0 ? (
            <div className="text-[11px] text-white/40">{t('هنوز نشستی ثبت نشده — با اولین ورود اینجا می‌آید', 'No sessions yet — your first sign-in shows up here')}</div>
          ) : (
            <div className="space-y-1">
              {mySessions.map((s) => (
                <div key={s.id} className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="rounded-full bg-white/[0.07] px-2 py-0.5 text-[9.5px] font-bold text-white/65">{SESSION_KIND_FA[s.kind]}</span>
                  <b className="text-white/80">{s.who}</b>
                  <span className="ms-auto text-white/35" dir="ltr">{prefs.showOnline ? `IP ${s.ip}` : 'IP •••••'}</span>
                </div>
              ))}
            </div>
          )}
        </div>
        <div data-testid="my-sec-events" className="mt-2 rounded-2xl bg-white/[0.04] p-2.5">
          <div className="mb-1.5 text-[11px] font-bold text-white/55">{t('رویدادهای امنیتی اخیر', 'Recent security events')}</div>
          {mySecEvents.length === 0 ? (
            <div className="text-[11px] text-white/40">{t('دفتر امنیت شما پاک است ✓', 'Your security journal is clean ✓')}</div>
          ) : (
            <div className="space-y-1">
              {mySecEvents.map((e) => (
                <div key={e.id} className="flex items-center gap-2 text-[11px]">
                  <span className={cn('rounded-full px-2 py-0.5 text-[9.5px] font-bold', e.sev === 'high' ? 'bg-rose-500/15 text-rose-200' : e.sev === 'warn' ? 'bg-amber-500/15 text-amber-200' : 'bg-white/[0.07] text-white/60')}>{e.kind === 'login' ? 'ورود' : e.kind === 'pin' ? 'PIN' : e.kind === 'tamper' ? 'دستکاری' : e.kind === 'mute' ? 'میوت' : e.kind === 'ipban' ? 'بن' : 'سامانه'}</span>
                  <span className="min-w-0 flex-1 truncate text-white/70">{e.text}</span>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="mt-2 flex items-center gap-2 rounded-2xl bg-white/[0.04] px-3 py-2.5 text-[11px] text-white/60">
          <Check size={13} className="shrink-0 text-emerald-300" />
          {t('امضای یکپارچگی داده‌های شما فعال است — دستکاری حافظه ثبت می‌شود', 'Your data integrity signature is active — tampering gets logged')}
        </div>
      </Section>

      {/* ————— ابزار داده — خروجی، ورودی، مصرف حافظه ————— */}
      <Section icon={Database} title={t('ابزار داده', 'Data tools')} sub={t('خروجی و بازگردانی بستهٔ دادهٔ شما', 'Export & restore your data bundle')}>
        <div className="grid grid-cols-2 gap-2">
          <button
            data-testid="export-data"
            onClick={() => {
              const json = JSON.stringify(buildExport());
              const blob = new Blob([json], { type: 'application/json' });
              const a = document.createElement('a');
              a.href = URL.createObjectURL(blob);
              a.download = `bombclub-backup-${new Date().toISOString().slice(0, 10)}.json`;
              a.click();
              window.setTimeout(() => URL.revokeObjectURL(a.href), 1500);
              navigator.clipboard?.writeText(json).catch(() => undefined);
              sfx.coin();
              app.showToast(t('بستهٔ داده دانلود و در کلیپ‌بورد هم کپی شد', 'Your data bundle was downloaded & copied'), 'success');
            }}
            className="flex h-12 items-center justify-center gap-2 rounded-2xl border border-emerald-400/30 bg-emerald-500/10 text-[12.5px] font-bold text-emerald-200 transition active:scale-95"
          >
            <Download size={15} /> {t('خروجی داده', 'Export data')}
          </button>
          <button
            data-testid="import-open"
            onClick={() => { setShowImp((v) => !v); sfx.click(); }}
            className="flex h-12 items-center justify-center gap-2 rounded-2xl border border-sky-400/30 bg-sky-500/10 text-[12.5px] font-bold text-sky-200 transition active:scale-95"
          >
            <Upload size={15} /> {t('بازگردانی', 'Restore')}
          </button>
        </div>
        {showImp && (
          <div className="mt-2.5 space-y-2 rounded-2xl border border-white/10 bg-black/30 p-3" data-testid="import-panel">
            <textarea
              value={impText}
              onChange={(e) => { setImpText(e.target.value); setImpMsg(null); }}
              rows={4}
              dir="ltr"
              placeholder={t('متن JSON بستهٔ خروجی را اینجا بچسبانید…', 'Paste the exported JSON bundle here…')}
              className="no-scrollbar w-full rounded-xl bg-black/40 p-2.5 text-[11px] text-white/80 outline-none ring-1 ring-white/10 placeholder:text-white/30"
            />
            <button
              onClick={() => {
                const r = applyImport(impText);
                setImpMsg({ ok: r.ok, text: r.msg });
                if (r.ok) window.setTimeout(() => location.reload(), 1200);
              }}
              disabled={!impText.trim()}
              className="btn-primary h-10 w-full rounded-full text-[12.5px] font-bold disabled:opacity-50"
            >
              {t('بازگردانی بسته', 'Restore bundle')}
            </button>
            {impMsg && <div className={cn('rounded-xl px-3 py-2 text-[11.5px] font-bold ring-1', impMsg.ok ? 'bg-emerald-500/12 text-emerald-200 ring-emerald-400/40' : 'bg-rose-500/12 text-rose-200 ring-rose-400/40')}>{impMsg.text}</div>}
          </div>
        )}
        <div className="mt-2.5 rounded-2xl bg-white/[0.04] p-3" data-testid="storage-meter">
          <div className="flex items-center justify-between text-[11px] font-bold text-white/60">
            <span>{t('مصرف حافظهٔ محلی', 'Local storage usage')}</span>
            <span className="tabular-nums text-white/45" dir="ltr">{(usage.total / 1024).toFixed(1)} KB</span>
          </div>
          <div className="mt-2 space-y-1.5">
            {usage.groups.filter((g) => g.bytes > 0).slice(0, 4).map((g) => (
              <div key={g.id} className="flex items-center gap-2">
                <span className="w-[110px] shrink-0 truncate text-[10px] text-white/50">{g.label}</span>
                <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-black/40">
                  <div className="h-full rounded-full bg-linear-to-r from-violet-400 to-sky-400" style={{ width: `${Math.max(3, Math.min(100, (g.bytes / Math.max(1, usage.total)) * 100))}%` }} />
                </div>
                <span className="w-[54px] shrink-0 text-end text-[9.5px] tabular-nums text-white/35" dir="ltr">{(g.bytes / 1024).toFixed(1)}K</span>
              </div>
            ))}
          </div>
        </div>
        <button
          onClick={() => { resetPrefsConfirm(); }}
          className="mt-2.5 flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/[0.04] text-[12.5px] font-bold text-white/70 transition active:scale-95"
          data-testid="prefs-reset"
        >
          <RotateCcw size={14} /> {t('بازگشت تنظیمات به پیش‌فرض', 'Reset settings to defaults')}
        </button>
      </Section>

      {/* ————— زبان ————— */}
      <Section icon={Headphones} title={t('زبان رابط', 'Interface language')} sub={t('فارسی / English', 'Persian / English')}>
        <button onClick={() => setLang(isFa ? 'en' : 'fa')} className="glass-lite h-10 w-full rounded-full text-[13px] font-bold">
          {isFa ? t('تغییر به English', 'Switch to English') : t('تغییر به فارسی', 'Switch to فارسی')}
        </button>
      </Section>

      {/* ————— دربارهٔ کلاب ————— */}
      <Section icon={Sparkles} title={t('دربارهٔ بمب کلاب', 'About BombClub')} sub={t('نسخهٔ ۱۰۲ — حریف فقط با اجازهٔ شما، ریست نوتیف‌های مدیریت و ۱۰۰ مورد اپدیت تازه', 'v102 — consent-only opponents, admin notification reset and 100 fresh updates')}>
        <div className="flex flex-wrap gap-1.5 text-[10px] font-bold">
          {tuneBool('proVersionChip', true) && <span className="rounded-full bg-violet-500/15 px-2 py-0.5 text-violet-200 ring-1 ring-violet-400/30" data-testid="profile-version-chip">{t('نسخهٔ ۱۰۲', 'v102')}</span>}
          <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-amber-200 ring-1 ring-amber-400/30">{t('سپر حافظهٔ مرورگر', 'Storage shield')}</span>
          <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-emerald-200 ring-1 ring-emerald-400/30">{t('گارد یکپارچگی فعال', 'Integrity guard on')}</span>
          <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-sky-200 ring-1 ring-sky-400/30">{t('لیمیتر خرید فعال', 'Purchase limiter on')}</span>
          <button onClick={() => app.open('support')} className="rounded-full bg-white/[0.07] px-2 py-0.5 text-white/70">{t('گفت‌وگو با بمبات', 'Talk to BombBot')}</button>
        </div>
        <button onClick={() => setBugsOpen(true)} className="mt-2.5 flex h-11 w-full items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] px-3 text-start transition hover:bg-white/[0.07]">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-sky-500/15 text-sky-300">
            <Bot size={16} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[12.5px] font-semibold">{t('گزارش باگ به بمبات', 'Report a bug to BombBot')}</span>
            <span className="block text-[10.5px] text-white/45">
              {bugCount > 0 ? `${digits(bugCount)} ${t('گزارش ثبت شده', 'reports filed')}` : t('مشکلی دیدی؟ بگو', 'See a problem? Tell us')}
            </span>
          </span>
          <Send size={14} className="text-white/40 rtl:-scale-x-100" />
        </button>
      </Section>

      {/* ————— مرکز مدیریت ————— */}
      {app.isAdmin ? (
        <div className="space-y-2.5">
          <button onClick={() => app.navigate('admin')} className="flex h-14 w-full items-center gap-3 rounded-[24px] border border-violet-400/20 bg-violet-500/10 px-4 text-start transition hover:bg-violet-500/20">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-violet-500/20 text-violet-200">
              <Wrench size={19} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5 text-[13.5px] font-semibold">
                {t('مرکز مدیریت کلاب', 'Club admin center')}
                <VerifiedTick size={14} />
              </span>
              <span className="block text-[11.5px] text-white/45">{t('حالت تعمیر، تورنومنت، صندوقچه، فروشگاه و…', 'Maintenance, tournaments, chest, store and more')}</span>
            </span>
          </button>
          <button
            onClick={() => {
              app.signOutAdmin();
              app.showToast(t('از حساب مدیر خارج شدید', 'Signed out of the admin account'), 'info');
            }}
            className="flex h-14 w-full items-center gap-3 rounded-[24px] border border-white/[0.07] bg-white/[0.03] px-4 text-start transition hover:bg-white/[0.06]"
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-white/[0.06] text-white/70">
              <Lock size={19} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13.5px] font-semibold">{t('خروج از حالت مدیر', 'Leave admin mode')}</span>
              <span className="block text-[11.5px] text-white/45">{t('بازگشت به دسترسی بازیکن معمولی', 'Return to normal player access')}</span>
            </span>
          </button>
        </div>
      ) : (
        <button
          onClick={() => app.showToast(t('دسترسی محدود — مرکز مدیریت فقط با حساب مدیر کلاب باز می‌شود', 'Restricted — the admin center opens only with the club admin account'), 'error')}
          className="flex h-14 w-full items-center gap-3 rounded-[24px] border border-white/[0.07] bg-white/[0.03] px-4 text-start transition hover:bg-white/[0.06]"
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-white/[0.06] text-white/60">
            <Lock size={19} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[13.5px] font-semibold text-white/70">{t('مرکز مدیریت کلاب', 'Club admin center')}</span>
            <span className="block text-[11.5px] text-white/45">{t('قفل است — فقط حساب مدیر', 'Locked — admin account only')}</span>
          </span>
        </button>
      )}

      <button
        onClick={() => {
          if (confirm(t('همهٔ داده‌های محلی پاک شود؟', 'Clear all local data?'))) {
            try {
              localStorage.clear();
            } catch {
              /* noop */
            }
            location.reload();
          }
        }}
        className="flex h-14 w-full items-center justify-center gap-2 rounded-full border border-rose-400/20 bg-rose-500/10 text-[14px] font-semibold text-rose-300 transition hover:bg-rose-500/20"
      >
        <Trash2 size={17} />
        {t('پاک کردن داده‌های محلی', 'Clear local data')}
      </button>

      {bugsOpen && (
        <BugReportModal
          open
          playerName={app.name}
          onClose={() => setBugsOpen(false)}
          onSubmitted={(n) => setBugCount(n)}
        />
      )}
    </div>
  );

  function resetPrefsConfirm() {
    if (confirm(t('همهٔ تنظیمات به پیش‌فرض برگردد؟', 'Reset all settings to defaults?'))) {
      resetPrefs();
      sfx.click();
      app.showToast(t('تنظیمات به پیش‌فرض برگشت', 'Settings reset to defaults'), 'info');
      setSecTick((v) => v + 1);
    }
  }
}

/* ---------------- v41: Friends (دوستان) — درخواست دوستی، پذیرش/رد و فهرست ---------------- */
function FriendsTab() {
  const app = useApp();
  const { t, digits, lang } = useLang();
  const [addName, setAddName] = useState('');
  const [addMsg, setAddMsg] = useState<{ ok: boolean; text: string } | null>(null);
  /* v62: جستجوی فهرست دوستان + باز کردن پروفایل عمومی هر دوست */
  const [fq, setFq] = useState('');
  const [viewBuddy, setViewBuddy] = useState<string | null>(null);

  const inReqs = app.buddyReqs.filter((r) => r.dir === 'in');
  const outReqs = app.buddyReqs.filter((r) => r.dir === 'out');

  /* v93: پیام نتیجهٔ درخواست دوستی — با کد تازهٔ «offline» برای حالت بدون سرور */
  const buddyMsgFor = (r: BuddySendResult, n: string): { ok: boolean; text: string } => {
    switch (r) {
      case 'sent':
        return { ok: true, text: t(`درخواست دوستی برای ${n} ارسال شد — با پذیرشِ واقعیِ او، دوست می‌شوید`, `Friend request sent to ${n} — you will be friends once they accept`) };
      case 'exists':
        return { ok: false, text: t(`${n} از قبل دوست شماست`, `${n} is already your friend`) };
      case 'pending':
        return { ok: false, text: t(`یک درخواست باز با ${n} دارید`, `You already have an open request with ${n}`) };
      case 'self':
        return { ok: false, text: t('نمی‌توانید به خودتان درخواست دهید', "You can't send a request to yourself") };
      case 'full':
        return { ok: false, text: t('سقف دوستان پر شده است', 'Your friends list is full') };
      case 'offline':
        return { ok: false, text: t('برای درخواست دوستی باید آنلاین باشید — سرور در دسترس نیست', 'Friend requests need the club server — you are offline') };
      default:
        return { ok: false, text: t('نام بازیکن نامعتبر است', 'Invalid player name') };
    }
  };

  const send = () => {
    const n = addName.trim();
    if (!n) {
      setAddMsg({ ok: false, text: t('نام بازیکن را بنویس', 'Write the player name') });
      return;
    }
    const r = app.sendBuddyRequest(n, t('پروفایل', 'Profile'));
    setAddMsg(buddyMsgFor(r, n));
    if (r === 'sent') setAddName('');
  };

  /* پیشنهادها: بازیکنان حاضر باشگاه + بازیکنان پنل مدیریت که هنوز دوست نیستند */
  const suggestions = useMemo(() => {
    const me = app.name.trim().toLowerCase();
    const taken = new Set<string>([
      me,
      ...app.buddies.map((b) => b.name.trim().toLowerCase()),
      ...app.buddyReqs.map((r) => r.name.trim().toLowerCase()),
    ]);
    /* v92: نام‌های فرضی حذف شد — فقط کاربران واقعی سرور و بازیکنان محلی پنل */
    const pool = [...app.serverUsers.map((u) => u.name), ...app.admin.players.map((p) => p.name)];
    const seen = new Set<string>();
    return pool
      .map((n) => n.trim())
      .filter((n) => {
        const k = n.toLowerCase();
        if (!k || taken.has(k) || seen.has(k)) return false;
        seen.add(k);
        return true;
      })
      .slice(0, 10);
  }, [app.name, app.buddies, app.buddyReqs, app.admin.players]);

  const sinceLabel = (ts: number) => {
    try {
      return new Intl.DateTimeFormat(lang === 'fa' ? 'fa-IR' : 'en-GB', { month: 'short', day: 'numeric' }).format(new Date(ts));
    } catch {
      return digits(new Date(ts).toISOString().slice(0, 10));
    }
  };

  /* v62: فیلتر زندهٔ فهرست دوستان */
  const friendsFiltered = useMemo(() => {
    const q = fq.trim().toLowerCase();
    if (!q) return app.buddies;
    return app.buddies.filter((b) => b.name.toLowerCase().includes(q));
  }, [app.buddies, fq]);

  return (
    <div>
      {/* کارت آمار دوستان */}
      <div className="relative overflow-hidden rounded-[24px] border border-white/10 bg-linear-to-br from-violet-600/25 via-indigo-600/15 to-transparent p-4">
        <div className="pointer-events-none absolute -end-6 -top-8 h-28 w-28 rounded-full bg-violet-500/25 blur-2xl" />
        <div className="flex items-center gap-3">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-violet-500 to-indigo-600 shadow-lg shadow-violet-900/40">
            <Users size={22} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[17px] font-extrabold">{t('دوستان', 'Friends')}</div>
            <div className="mt-0.5 text-[12px] text-white/60">
              {digits(String(app.buddies.length))} {t('دوست', 'friends')} · {digits(String(inReqs.length))} {t('درخواست باز', 'open requests')}
            </div>
          </div>
          <button onClick={() => app.navigate('live')} className="btn-primary flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[12px] font-bold transition active:scale-95">
            <Send size={13} className="rtl:-scale-x-100" />
            {t('لابی باشگاه', 'Club lobby')}
          </button>
        </div>
      </div>

      {/* افزودن دوست */}
      <Label>{t('افزودن دوست', 'Add a friend')}</Label>
      <div className="glass rounded-[22px] p-3.5">
        <div className="flex items-center gap-2">
          <input
            value={addName}
            onChange={(e) => { setAddName(e.target.value); setAddMsg(null); }}
            onKeyDown={(e) => e.key === 'Enter' && send()}
            placeholder={t('نام دقیق بازیکن، مثل آرش_۷۷', "Exact player name, e.g. Arash_77")}
            className="h-11 min-w-0 flex-1 rounded-xl border border-white/10 bg-white/[0.05] px-3.5 text-[14px] outline-none placeholder:text-white/30 focus:border-violet-400/60"
          />
          <button onClick={send} className="btn-primary flex h-11 shrink-0 items-center gap-1.5 rounded-xl px-4 text-[13px] font-bold transition active:scale-95">
            <UserPlus size={15} />
            {t('درخواست دوستی', 'Send request')}
          </button>
        </div>
        {addMsg && (
          <div className={cn('mt-2.5 rounded-xl px-3 py-2 text-[12.5px] font-semibold ring-1', addMsg.ok ? 'bg-emerald-500/12 text-emerald-200 ring-emerald-400/40' : 'bg-rose-500/12 text-rose-200 ring-rose-400/40')}>{addMsg.text}</div>
        )}
        <div className="mt-1.5 text-[11px] leading-relaxed text-white/45">
          {t('می‌توانی از چت یا لابی باشگاه آنلاین هم روی نام هر بازیکن بزنی و «افزودن دوست» را انتخاب کنی — درخواست دوستی از همان‌جا می‌رود.', 'You can also tap any player in the club chat or lobby and choose «Add friend» — the request goes from there too.')}
        </div>
        {suggestions.length > 0 && (
          <div className="mt-3">
            <div className="mb-1.5 text-[11.5px] font-bold text-white/55">{t('پیشنهادهای باشگاه', 'Club suggestions')}</div>
            <div className="flex flex-wrap gap-1.5">
              {suggestions.map((n) => (
                <button
                  key={n}
                  onClick={() => { const r = app.sendBuddyRequest(n, t('پروفایل', 'Profile')); setAddMsg(buddyMsgFor(r, n)); if (r === 'sent') setAddName(n); }}
                  className="glass-lite flex h-8 items-center gap-1 rounded-full px-2.5 text-[11.5px] font-semibold text-white/75 transition hover:text-white active:scale-95"
                >
                  <UserPlus size={11} />
                  {n}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* درخواست‌های دریافتی */}
      {inReqs.length > 0 && (
        <>
          <Label>{t('درخواست‌های دریافتی', 'Friend requests')}</Label>
          <div className="flex flex-col gap-2">
            {inReqs.map((r) => (
              <div key={r.id} className="flex items-center gap-2.5 rounded-2xl border border-violet-400/25 bg-violet-500/[0.08] p-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-linear-to-br from-violet-500 to-fuchsia-600 text-[14px] font-black">{r.name[0]}</span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13.5px] font-bold">{r.name}</div>
                  <div className="text-[10.5px] text-white/55">{t(`از ${r.via} — لول ${demoLevelOf(r.name)}`, `${r.via} · level ${demoLevelOf(r.name)}`)}</div>
                </div>
                <button onClick={() => app.acceptBuddyReq(r.id)} className="btn-primary grid h-9 w-9 place-items-center rounded-full transition active:scale-90" aria-label={t('پذیرش', 'Accept')} title={t('پذیرش دوستی', 'Accept friend request')}>
                  <Check size={16} />
                </button>
                <button onClick={() => app.rejectBuddyReq(r.id)} className="grid h-9 w-9 place-items-center rounded-full bg-white/[0.06] text-white/60 transition hover:text-rose-300 active:scale-90" aria-label={t('رد', 'Reject')} title={t('رد درخواست', 'Reject request')}>
                  <X size={15} />
                </button>
              </div>
            ))}
          </div>
        </>
      )}

      {/* درخواست‌های ارسالی */}
      {outReqs.length > 0 && (
        <>
          <Label>{t('در انتظار پاسخ', 'Awaiting reply')}</Label>
          <div className="flex flex-col gap-2">
            {outReqs.map((r) => (
              <div key={r.id} className="flex items-center gap-2.5 rounded-2xl border border-white/10 bg-black/25 p-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/10 text-[14px] font-black text-white/70">{r.name[0]}</span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13.5px] font-bold text-white/85">{r.name}</div>
                  <div className="text-[10.5px] text-white/50">{t('درخواست ارسالی — در انتظار پذیرش', 'Request sent — awaiting acceptance')}</div>
                </div>
                <button onClick={() => app.cancelBuddyReq(r.id)} className="rounded-full bg-white/[0.06] px-3 py-1.5 text-[11px] font-bold text-white/60 transition hover:text-rose-300" title={t('لغو درخواست', 'Cancel request')}>
                  {t('لغو', 'Cancel')}
                </button>
              </div>
            ))}
          </div>
        </>
      )}

      {/* فهرست دوستان */}
      <div className="flex items-center justify-between gap-2">
        <Label>{t('فهرست دوستان', 'Friends list')}</Label>
        {app.buddies.length > 3 && (
          <span className="mb-2.5 mt-5 shrink-0 text-[11px] font-semibold text-white/40" dir="ltr">{digits(String(app.buddies.length))}</span>
        )}
      </div>
      {app.buddies.length > 3 && (
        <label className="glass mb-2.5 flex h-10 items-center gap-2 rounded-full px-3.5">
          <Search size={15} className="shrink-0 text-white/40" />
          <input
            value={fq}
            onChange={(e) => setFq(e.target.value)}
            placeholder={t('جستجو در دوستان...', 'Search friends...')}
            className="h-full w-full min-w-0 bg-transparent text-[13px] outline-none placeholder:text-white/30"
          />
          {fq && (
            <button onClick={() => setFq('')} aria-label="clear">
              <X size={14} className="text-white/50" />
            </button>
          )}
        </label>
      )}
      {app.buddies.length === 0 ? (
        <div className="glass flex flex-col items-center rounded-[22px] px-4 py-7 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-full bg-white/[0.06] text-white/50">
            <UserPlus size={24} />
          </span>
          <div className="mt-2.5 text-[14px] font-bold">{t('هنوز دوستی نداری', 'No friends yet')}</div>
          <div className="mt-1 text-[12px] leading-relaxed text-white/45">
            {t('از باشگاه آنلاین روی نام بازیکنی که می‌شناسی بزن و درخواست دوستی بفرست؛ بعد از پذیرش، اینجا می‌بینیش و می‌توانی دعوتش کنی.', 'Tap a player you know in the online club and send a friend request; once accepted they appear here and you can invite them to play.')}
          </div>
        </div>
      ) : friendsFiltered.length === 0 ? (
        <div className="glass rounded-[22px] px-4 py-5 text-center text-[12.5px] font-semibold text-white/55">
          {t('هیچ دوستی با این نام پیدا نشد', 'No friend matches this name')}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {friendsFiltered.map((b) => (
            <div key={b.id} className="flex items-center gap-2.5 rounded-2xl border border-white/10 bg-black/25 p-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-linear-to-br from-emerald-500 to-sky-600 text-[15px] font-black shadow-lg shadow-emerald-900/30">{b.name[0]}</span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-[13.5px] font-bold">{b.name}</span>
                  <LevelBadge level={demoLevelOf(b.name)} size="xs" />
                </div>
                <div className="mt-0.5 text-[10.5px] text-white/50">
                  {t('دوست از', 'Friends since')} {sinceLabel(b.since)} · {b.via}
                </div>
              </div>
              <button
                onClick={() => { sfx.click(); setViewBuddy(b.name); }}
                className="grid h-9 w-9 place-items-center rounded-full bg-white/[0.06] text-violet-200 transition hover:text-violet-100 active:scale-90"
                aria-label={t('پروفایل', 'Profile')}
                title={t('دیدن پروفایل عمومی', 'Open public profile')}
              >
                <Users size={14} />
              </button>
              <button
                onClick={() => app.openClubHub('quick')}
                className="btn-primary grid h-9 w-9 place-items-center rounded-full transition active:scale-90"
                aria-label={t('دعوت به بازی', 'Invite to play')}
                title={t('دعوت به بازی', 'Invite to play')}
              >
                <Gamepad2 size={15} />
              </button>
              <button
                onClick={() => app.removeBuddy(b.id)}
                className="grid h-9 w-9 place-items-center rounded-full bg-white/[0.06] text-white/50 transition hover:text-rose-300 active:scale-90"
                aria-label={t('حذف دوست', 'Remove friend')}
                title={t('حذف از دوستان', 'Remove from friends')}
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* v62: شیت پروفایل عمومی دوست — لمس دکمهٔ پروفایل هر ردیف
          v67 ChatPass: گفت‌وگو با دوستان همیشه آزاد است — همین‌جا دکمهٔ چت خصوصی */}
      {viewBuddy && (
        <PublicProfileSheet
          name={viewBuddy}
          selfName={app.name || app.user.username}
          onClose={() => setViewBuddy(null)}
          onDm={(nm) => app.openDm(nm)}
        />
      )}
    </div>
  );
}

/* ————— v58: رنک بازی‌ها — هر بازی رنک مستقل خودش را دارد؛ این کارت ویترین آن است ————— */
const RANK_GAME_IDS: Array<{ id: GameRankId; fa: string; en: string }> = [
  { id: 'hokm', fa: 'حکم کلاسیک', en: 'Classic Hokm' },
  { id: 'shelem', fa: 'شلم حرفه‌ای', en: 'Pro Shelem' },
  { id: 'spades', fa: 'حکم اسپیک', en: 'Spades' },
  { id: 'backgammon', fa: 'تخته نرد حرفه‌ای', en: 'Pro Backgammon' },
  { id: 'football', fa: 'فوتبال انگشتی', en: 'Finger Football' },
  { id: 'paintball', fa: 'پینت‌بال', en: 'Paintball' },
];

/* ————— v59: قاب و نشان‌های من — گنجینهٔ افتخارات بازیکن —————
   قاب اسم: تجهیز از قاب‌های دارایی؛ از نسخهٔ ۷۶ قاب‌ها در فروشگاه فروخته نمی‌شوند و
   قاب‌های تازه فقط با «اهدای قاب اسم» از پنل مدیریت کلاب باز می‌شوند.
   نشان‌های سیستمی: هر نشان یک کار خاص واقعی دارد و با عملکرد بازی یا اهدای
   مدیر کل باز می‌شود؛ با لمس نشانِ آزاد، آن کنار نام شما در چت فعال می‌شود. ———— */
/* ————— v60: خریدهای من — همهٔ محصولات فروشگاهیِ خریداری‌شده، با فعال‌سازی یک‌لمسی —————
   هر چیزی که از فروشگاه بخرید این‌جا ثبت می‌شود؛ قلم فعال با نشان سبز مشخص است
   و با یک لمس همان‌جا فعال می‌شود — بدون باز کردن فروشگاه. ———— */
const KIND_ICON: Record<string, typeof Palette> = {
  table: Palette,
  background: Layers,
  checkers: Target,
  dice: Gamepad2,
  board: Gem,
  deck: Crown,
  frame: ShoppingBag,
  avaframe: Medal, /* v78: قاب آواتار در خریدهای من */
  health: Flame,
  pack: Coins,
};

function MyPurchasesCard() {
  const { t, digits, isFa } = useLang();
  const app = useApp();
  const store = app.cosmetics;
  const view = honorsOf(app.name?.trim() || app.user.username);
  const rec = storedRecOf(app.name?.trim() || app.user.username);

  const items = useMemo(() => {
    /* v78: قاب‌های دارایی (اسم + آواتار) هم داخل «خریدهای من» می‌آیند */
    const ids = new Set<string>([
      ...store.owned,
      ...(rec?.frames ?? []).map((f) => `frame-${f}`),
      ...ownedAvatarFramesOf(app.name?.trim() || app.user.username).map((f) => `avaframe-${f}`),
    ]);
    return [...STORE_ITEMS].filter((i) => ids.has(i.id));
  }, [store.owned, rec, app.name, app.user.username]);
  const wearables = items.filter((i) => i.kind !== 'health' && i.kind !== 'pack');
  const consumables = items.filter((i) => i.kind === 'health' || i.kind === 'pack');

  const isActive = (item: StoreItem): boolean => {
    switch (item.kind) {
      case 'table': return item.id === `table-${app.club.theme}`;
      case 'background': return item.id === `bg-${store.background}`;
      case 'dice': return item.id === `dice-${store.dice}`;
      case 'board': return item.id === `board-${store.board}`;
      case 'deck': return item.id === `deck-${store.deck}`;
      case 'checkers': return item.id === `chk-${store.checkers}`;
      case 'frame': return view.frame ? item.id === `frame-${view.frame.id}` : false;
      /* v91: قاب آواتار فعال — فقط قاب اهدایی/خریدنیِ فعال؛ قاب‌های کادر حذف شدند */
      case 'avaframe': {
        const act = resolveAvatarFrame(app.adminRole, app.name?.trim() || app.user.username);
        return act ? item.id === `avaframe-${act}` : false;
      }
      default: return false;
    }
  };

  const activate = (item: StoreItem) => {
    if (isActive(item)) return;
    sfx.click();
    switch (item.kind) {
      case 'table': app.updateClub((c) => ({ ...c, theme: themeFromItemId(item.id) as TableTheme })); break;
      case 'background': app.updateCosmetics((p) => ({ ...p, background: item.id.replace('bg-', '') as BgTheme })); break;
      case 'checkers': app.updateCosmetics((p) => ({ ...p, checkers: item.id.replace('chk-', '') as CheckerTheme })); break;
      case 'dice': app.updateCosmetics((p) => ({ ...p, dice: item.id.replace('dice-', '') as DiceTheme })); break;
      case 'board': app.updateCosmetics((p) => ({ ...p, board: item.id.replace('board-', '') as BoardTheme })); break;
      case 'deck': app.updateCosmetics((p) => ({ ...p, deck: item.id.replace('deck-', '') as DeckTheme })); break;
      case 'frame': equipFrame(app.name?.trim() || app.user.username, item.id.replace('frame-', '')); break;
      /* v78: فعال‌سازی یک‌لمسی قاب آواتار از خریدهای من */
      case 'avaframe': equipAvatarFrame(app.name?.trim() || app.user.username, avaFrameIdFromItemId(item.id) as AvatarFrameId); break;
      default: return;
    }
    app.showToast(t(`«${item.name}» فعال شد — همین حالا روی بازی‌ها نشست`, `“${item.name}” is now active — applied everywhere`), 'success');
  };

  return (
    <div className="glass mt-3 rounded-[24px] p-4" data-testid="profile-purchases">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] font-bold text-white/70">
        <span className="flex items-center gap-1.5"><ShoppingBag size={14} className="text-emerald-300" /> {t('خریدهای من', 'My purchases')}</span>
        <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] font-black text-white/55 ring-1 ring-white/10">{digits(items.length)} {t('قلم دارایی', 'items owned')}</span>
      </div>

      {items.length === 0 ? (
        <div className="mt-3 flex flex-col items-center gap-2 rounded-2xl bg-white/[0.03] py-5 text-center">
          <ShoppingBag size={22} className="text-white/25" />
          <p className="text-[11px] font-semibold text-white/40">{t('هنوز چیزی از فروشگاه نخریده‌اید', 'You have not bought anything from the store yet')}</p>
          <button
            type="button"
            data-testid="purchases-open-store"
            onClick={() => { sfx.click(); app.open('store'); }}
            className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-linear-to-b from-emerald-400 to-emerald-600 px-4 py-1.5 text-[11px] font-black text-white shadow-lg shadow-emerald-900/40 transition active:scale-95"
          >
            <ShoppingBag size={12} /> {t('رفتن به فروشگاه', 'Open the store')}
          </button>
        </div>
      ) : (
        <>
          <div className="mt-2.5 grid grid-cols-3 gap-2 sm:grid-cols-5">
            {wearables.map((item) => {
              const on = isActive(item);
              const [c1, c2] = item.swatch;
              const Icon = KIND_ICON[item.kind] ?? ShoppingBag;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`purchase-${item.id}`}
                  onClick={() => activate(item)}
                  className={cn(
                    'relative flex flex-col items-center gap-1 overflow-hidden rounded-2xl p-1.5 pb-2 ring-1 transition active:scale-95',
                    on ? 'bg-emerald-500/15 ring-emerald-300/60' : 'bg-white/[0.04] ring-white/10 hover:bg-white/[0.07]',
                  )}
                  title={`${item.name} — ${isFa ? KIND_FA[item.kind] : KIND_EN[item.kind]}`}
                >
                  {/* کاشی هنر قلم — گرادیان اختصاصی همان محصول */}
                  <span
                    className="relative grid h-11 w-full place-items-center rounded-xl"
                    style={{ background: `radial-gradient(85% 90% at 50% 22%, ${c1} 0%, ${c2} 100%)`, boxShadow: on ? `0 0 12px ${c1}77, inset 0 1px 0 rgba(255,255,255,.35)` : 'inset 0 1px 0 rgba(255,255,255,.25), 0 2px 6px rgba(0,0,0,.35)' }}
                  >
                    <span className="pointer-events-none absolute inset-x-1 top-0.5 h-1/3 rounded-lg bg-white/20" aria-hidden />
                    {item.kind === 'frame' && item.img
                      ? <img src={item.img} alt="" draggable={false} className="relative h-8 w-auto max-w-[86%] select-none object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,.45)]" />
                      : <Icon size={17} strokeWidth={2.2} className="relative text-white drop-shadow-[0_2px_5px_rgba(0,0,0,.5)]" />}
                  </span>
                  <span className="w-full truncate px-0.5 text-center text-[10px] font-extrabold text-white/85">{item.name}</span>
                  <span className="text-[8.5px] font-bold text-white/40">{isFa ? KIND_FA[item.kind] : KIND_EN[item.kind]}</span>
                  {on && (
                    <span className="absolute end-1 top-1 grid h-4.5 w-4.5 place-items-center rounded-full bg-emerald-400 text-black shadow-md shadow-emerald-900/50">
                      <Check size={10} strokeWidth={3} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-[10px] leading-relaxed text-white/35">
            {t('هر قلم با یک لمس همان‌جا فعال می‌شود؛ نشان سبز یعنی همین حالا روی بازی‌ها فعال است. مصرفی‌ها (انرژی و بسته‌ها) لحظهٔ خرید حساب شده‌اند.', 'Tap any item to activate it instantly; the green mark means it is live on your games right now. Consumables (energy & packs) were applied at purchase.')}
          </p>
          {consumables.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {consumables.map((item) => (
                <span key={item.id} className="inline-flex items-center gap-1 rounded-full bg-white/[0.05] px-2 py-0.5 text-[9.5px] font-bold text-white/50 ring-1 ring-white/10">
                  <Check size={9} className="text-emerald-300" /> {item.name} · {t('دریافت شد', 'applied')}
                </span>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function MyHonorsCard() {
  const { t, isFa, digits } = useLang();
  const app = useApp();
  const honors = useHonors();
  const me = app.name?.trim() || app.user.username;
  const rec = storedRecOf(me);
  const ownedFrames = rec?.frames?.length ? rec.frames : [STARTER_FRAME];
  const ownedBadges = rec?.badges ?? [];
  const view = honorsOf(me);
  const equippedFrame = view.frame;
  const equippedBadge = view.badge;

  /* v78: قاب اسم دوباره در فروشگاه فروخته می‌شود — قفل یعنی «در فروشگاه موجود است» */
  const buyHint = t('این قاب در دستهٔ «قاب اسم» فروشگاه باشگاه فروخته می‌شود — یا از مدیریت کلاب هدیه بگیرید', 'This frame is sold in the club store’s “Name Frames” category — or ask the club management for a gift');

  /* v78: لمس قابِ نداشته = راهنمای قیمت + باز شدن مستقیم دستهٔ «قاب اسم» فروشگاه */
  const framePrice = (fid: string): number => FRAME_STORE_ITEMS.find((i) => i.id === `frame-${fid}`)?.price ?? 0;
  const tryEquipFrame = (f: FrameDef) => {
    if (ownedFrames.includes(f.id)) {
      sfx.click();
      equipFrame(me, f.id);
      app.showToast(t(`قاب «${f.fa}» فعال شد — دور نام شما در چت و پروفایل می‌درخشد`, `“${f.en}” frame equipped — it wraps your chat & profile name`), 'success');
    } else {
      sfx.click();
      app.showToast(
        t(`قاب «${f.fa}» در فروشگاه باشگاه هست — ${digits(framePrice(f.id))} بمب گلد؛ دستهٔ «قاب اسم» برای شما باز شد`, `“${f.en}” is in the club store — ${framePrice(f.id)} BombGold; the “Name Frames” category is open for you`),
        'info',
      );
      app.open('store');
    }
  };

  const tryEquipBadge = (b: BadgeDef) => {
    if (ownedBadges.includes(b.id)) {
      sfx.click();
      equipBadge(me, b.id);
      app.showToast(t(`نشان «${b.fa}» کنار نام شما فعال شد — ${b.faDesc}`, `“${b.en}” badge equipped — ${b.enDesc}`), 'success');
    } else {
      sfx.click();
      app.showToast(
        b.auto
          ? t(`نشان «${b.fa}» با عملکرد خودت باز می‌شود (${b.faDesc}) یا از مدیر کل بخواه`, `“${b.en}” unlocks with your own performance (${b.enDesc}) — or ask the owner`)
          : t(`نشان «${b.fa}» فقط با اهدای مدیر کل باز می‌شود — ${b.faDesc}`, `“${b.en}” is granted by the club owner only — ${b.enDesc}`),
        'info',
      );
    }
  };

  const obsText = view.observer === 2 ? t('ناظر سطح ۲ — نشان ناظری کنار نام شماست', 'Observer Lv2 — the observer mark sits beside your name')
    : view.observer === 1 ? t('ناظر سطح ۱ — ستاره کنار نام شماست', 'Observer Lv1 — star beside your name') : null;

  return (
    <div className="glass mt-3 rounded-[24px] p-4" data-testid="profile-honors">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] font-bold text-white/70">
        <span className="flex items-center gap-1.5"><Sparkles size={14} className="text-violet-300" /> {t('قاب و نشان‌های من', 'My frames & badges')}</span>
        <span className="flex items-center gap-1.5">
          {obsText && <span className="rounded-full bg-amber-400/15 px-2 py-0.5 text-[10px] font-black text-amber-200 ring-1 ring-amber-300/30">{obsText}</span>}
          {app.isAdmin && (
            <button
              type="button"
              data-testid="crown-toggle"
              onClick={() => { sfx.click(); setCrownVisible(!honors.crown); app.showToast(honors.crown ? t('تاج کنار نام شما در چت خاموش شد', 'Crown hidden from your chat name') : t('تاج کنار نام شما در چت روشن شد', 'Crown shown beside your chat name'), 'info'); }}
              className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-black ring-1 transition active:scale-95', honors.crown ? 'bg-amber-400/20 text-amber-100 ring-amber-300/50' : 'bg-white/[0.05] text-white/45 ring-white/10')}
            >
              <Crown size={10} /> {honors.crown ? t('تاج روشن', 'Crown on') : t('تاج خاموش', 'Crown off')}
            </button>
          )}
        </span>
      </div>

      {/* ————— قاب اسم ————— */}
      <div className="mt-2.5 text-[10.5px] font-extrabold text-white/45">{t('قاب اسم — دور نام شما در چت و پروفایل', 'Name frames — around your chat & profile name')}</div>
      <div className="no-scrollbar -mx-1 mt-1.5 flex gap-2 overflow-x-auto px-1 py-1">
        <button
          type="button"
          onClick={() => { sfx.click(); equipFrame(me, null); app.showToast(t('قاب اسم برداشته شد', 'Name frame removed'), 'info'); }}
          className={cn('flex h-[64px] w-[86px] shrink-0 flex-col items-center justify-center gap-1 rounded-2xl text-[10px] font-bold ring-1 transition active:scale-95', !equippedFrame ? 'bg-white/[0.08] text-white/85 ring-white/30' : 'bg-white/[0.03] text-white/40 ring-white/10')}
        >
          <X size={13} />
          {t('بدون قاب', 'No frame')}
        </button>
        {FRAMES.map((f) => {
          const owned = ownedFrames.includes(f.id);
          const on = equippedFrame?.id === f.id;
          return (
            <button
              key={f.id}
              type="button"
              data-testid={`frame-${f.id}`}
              onClick={() => tryEquipFrame(f)}
              className={cn(
                'profile-honor-row relative flex h-[64px] w-[110px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-2xl ring-1 transition active:scale-95',
                on ? 'bg-violet-500/20 ring-violet-300/60' : owned ? 'bg-white/[0.05] ring-white/15 hover:bg-white/[0.08]' : 'bg-black/30 ring-white/[0.06]',
              )}
              title={owned ? t(f.fa, f.en) : `${t(f.fa, f.en)} — ${buyHint}`}
            >
              {f.img && <img src={f.img} alt="" draggable={false} className={cn('h-[30px] w-auto max-w-[92px] select-none object-contain', !owned && 'opacity-35 grayscale')} />}
              <span className={cn('max-w-[98px] truncate text-[9px] font-bold', owned ? 'text-white/70' : 'text-white/35')}>
                {/* v78: قیمت روی کارت قاب‌های قفل برگشت — قاب در فروشگاه فروخته می‌شود */}
                {isFa ? f.fa : f.en}
              </span>
              {!owned && f.price > 0 && (
                <span className="absolute bottom-1 start-1 rounded-full bg-amber-400/15 px-1.5 text-[8px] font-black text-amber-200">{digits(f.price)} {t('بمب گلد', 'MG')}</span>
              )}
              {on && <span className="absolute end-1 top-1 grid h-4 w-4 place-items-center rounded-full bg-emerald-400 text-[9px] text-black"><Check size={10} /></span>}
              {!owned && <Lock size={9} className="absolute end-1 top-1 text-white/30" />}
            </button>
          );
        })}
      </div>
      {/* v78: میان‌بر فروشگاه قاب اسم — خرید قاب تازه با یک لمس */}
      <button
        type="button"
        data-testid="honors-open-store"
        onClick={() => { sfx.click(); app.open('store'); }}
        className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-linear-to-b from-violet-400 to-violet-600 px-4 py-1.5 text-[11px] font-black text-white shadow-lg shadow-violet-900/40 transition active:scale-95"
      >
        <ShoppingBag size={12} /> {t('قاب‌های تازه در فروشگاه باشگاه', 'New frames in the club store')}
      </button>

      {/* ————— نشان‌های سیستمی ————— */}
      <div className="mt-3 text-[10.5px] font-extrabold text-white/45">{t('نشان‌های سیستمی — هر نشان یک کار خاص دارد', 'System badges — each one does a special job')}</div>
      <div className="mt-1.5 grid grid-cols-6 gap-1.5 sm:grid-cols-8">
        {BADGES.map((b) => {
          const owned = ownedBadges.includes(b.id);
          const on = equippedBadge?.id === b.id;
          return (
            <button
              key={b.id}
              type="button"
              data-testid={`badge-${b.id}`}
              onClick={() => tryEquipBadge(b)}
              title={owned ? `${b.fa} — ${b.faDesc}` : `${b.fa} — ${b.auto ? t('با عملکرد خودت باز می‌شود', 'unlocks with your performance') : t('با اهدای مدیر کل', 'granted by the owner')}`}
              className={cn(
                'profile-honor-row relative flex aspect-square flex-col items-center justify-center gap-0.5 rounded-2xl ring-1 transition active:scale-95',
                on ? 'bg-emerald-500/15 ring-emerald-300/50' : owned ? 'bg-white/[0.05] ring-white/15 hover:bg-white/[0.08]' : 'bg-black/30 ring-white/[0.06]',
              )}
            >
              <img src={b.img} alt="" draggable={false} className={cn('h-7 w-7 select-none object-contain', !owned && 'opacity-30 grayscale')} />
              <span className={cn('w-full truncate px-0.5 text-center text-[7.5px] font-bold', owned ? 'text-white/65' : 'text-white/30')}>{isFa ? b.fa : b.en}</span>
              {on && <span className="absolute -end-0.5 -top-0.5 grid h-4 w-4 place-items-center rounded-full bg-emerald-400 text-[8px] text-black"><Check size={9} /></span>}
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-[10px] leading-relaxed text-white/35">
        {t('با لمس نشان دارایی، همان کنار نام شما در چت فعال می‌شود و «کار خاص»ش همه‌جا اعمال است: پاداش XP، سپر رنک، بمب گلد بیشتر، شانس جایزه، تخفیف فروشگاه، انرژی روزانه و هالهٔ نام. تاج فقط برای مدیر کل است و خودش روشن/خاموشش می‌کند.', 'Tap an owned badge to wear it beside your chat name — its special job applies everywhere: XP bonus, rank shield, bonus gold, lucky chance, store discount, daily energy and name glow. The crown belongs to the club owner alone, who can toggle it.')}
      </p>
    </div>
  );
}

function GameRanksCard() {
  const { t, digits } = useLang();
  const app = useApp();
  const playerName = app.name?.trim() || '';
  /* شمارش بازی‌های رنک‌دار — یک هوک در بالای کامپوننت (نه داخل حلقه) */
  const rankState = useSyncExternalStore(gameRankSubscribe, gameRankGetState, gameRankGetState);
  const games = rankState.byName[playerName] ?? {};
  const played = RANK_GAME_IDS.filter((g) => (games[g.id]?.pts ?? 0) > 0).length;
  return (
    <div className="glass mt-3 rounded-[24px] p-4" data-testid="profile-game-ranks">
      <div className="flex items-center justify-between text-[12px] font-bold text-white/70">
        <span className="flex items-center gap-1.5"><Trophy size={14} className="text-amber-300" /> {t('رنک بازی‌ها', 'Game ranks')}</span>
        <span className="flex items-center gap-1.5">
          {/* v62: مجموع امتیاز رنک همهٔ بازی‌ها — یک نگاه کافی است */}
          <span className="rounded-full bg-amber-400/10 px-2 py-0.5 text-[10px] font-black text-amber-200 ring-1 ring-amber-300/30 tabular-nums" dir="ltr">
            {digits(RANK_GAME_IDS.reduce((s, g) => s + (games[g.id]?.pts ?? 0), 0))}
          </span>
          <span className="text-[10.5px] font-semibold text-white/40">{digits(played)}/{digits(RANK_GAME_IDS.length)} {t('بازی رنک‌دار', 'ranked games')}</span>
        </span>
      </div>
      <div className="mt-3 space-y-2">
        {RANK_GAME_IDS.filter((g) => g.id !== 'paintball' || tuneBool('rankPbShow', true)).map((g) => ( /* v81: ویترین رنک پینت‌بال با کلید پنل */
          <GameRankRow key={g.id} gameId={g.id} fa={g.fa} en={g.en} playerName={playerName} />
        ))}
      </div>
      <p className="mt-2.5 text-[10px] leading-relaxed text-white/35">
        {t('با هر برد، رنک همان بازی بالا می‌رود — برد آنلاین ‎+۴۰‎، آفلاین ‎+۲۴‎، مساوی ‎+۱۰‎ و باخت ‎−۱۰‎ امتیاز؛ برد تورنومنت دوبرابر.', 'Every win raises that game’s rank — online win +40, offline +24, draw +10, loss −10; tournament wins count double.')}
      </p>
    </div>
  );
}

function GameRankRow({ gameId, fa, en, playerName }: { gameId: GameRankId; fa: string; en: string; playerName: string }) {
  const { t, digits, isFa } = useLang();
  const st = useGameRank(playerName, gameId);
  const rp = rankProgressOf(st.pts);
  const pbShield = shieldForRankTierId(rp.tier.id); /* v83: نشان سپری هر تیر رنک */
  const pos = gameRankPosition(playerName, gameId);
  const matches = st.wins + st.losses + st.draws;
  const C = rp.tier.color;
  /* v60: ردیف قهرمانی — نشان بزرگ در قاب نورانی تیر + نوار پیشرفت پهن با گرادیان تیر */
  return (
    <div
      className="relative flex items-center gap-3 overflow-hidden rounded-2xl px-3 py-2.5"
      data-testid={`profile-rank-${gameId}`}
      style={{
        background: `linear-gradient(115deg, ${C}1c 0%, rgba(255,255,255,.045) 52%, rgba(0,0,0,.18) 100%)`,
        boxShadow: `inset 0 0 0 1px ${C}30, 0 4px 14px -8px ${C}66`,
      }}
    >
      {/* هالهٔ رنگ تیر + برق لبه */}
      <span className="pointer-events-none absolute -end-7 -top-9 h-20 w-20 rounded-full blur-2xl" style={{ background: `${C}2e` }} aria-hidden />
      <span className="pointer-events-none absolute inset-x-4 top-0 h-px" style={{ background: `linear-gradient(90deg, transparent, ${C}55, transparent)` }} aria-hidden />
        {/* نشان سپری رنک در قاب نورانی — v83: هنر برداری مدل ارسالی کاربر */}
      <span
        className="relative grid h-[58px] w-[58px] shrink-0 place-items-center rounded-[18px]"
        style={{
          background: `radial-gradient(circle at 32% 24%, ${C}38, rgba(0,0,0,.55) 74%)`,
          boxShadow: `0 0 16px ${C}59, inset 0 0 0 1.5px ${C}70, inset 0 1.5px 0 rgba(255,255,255,.16)`,
        }}
      >
        <RankShield variant={pbShield.variant} stars={pbShield.stars} size={46} glow={false} title={`${isFa ? rp.tier.fa : rp.tier.en} · ${digits(st.pts)}`} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-[14px] font-extrabold tracking-tight drop-shadow-[0_1px_4px_rgba(0,0,0,.55)]">{isFa ? fa : en}</span>
          <span className="shrink-0 text-[12px] font-black tabular-nums" style={{ color: C, textShadow: `0 0 12px ${C}55` }}>
            {isFa ? rp.tier.fa : rp.tier.en} · <span dir="ltr">{digits(st.pts)}</span>
          </span>
        </div>
        <div className="relative mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-black/45" style={{ boxShadow: 'inset 0 1px 2px rgba(0,0,0,.65)' }}>
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${rp.pct}%` }}
            transition={{ duration: 0.9, ease: 'easeOut' }}
            className="relative h-full rounded-full"
            style={{
              background: `linear-gradient(90deg, ${C} 0%, ${C}cc 55%, ${rp.next?.color ?? rp.tier.color2} 100%)`,
              boxShadow: `0 0 10px ${C}77`,
            }}
          >
            <span className="absolute inset-x-0 top-0 h-1/2 rounded-full bg-white/25" aria-hidden />
          </motion.div>
        </div>
        <div className="mt-1 flex items-center justify-between text-[9.5px] font-semibold text-white/45">
          <span>
            {rp.next
              ? t(`${digits(rp.toNext)} تا ${isFa ? rp.next.fa : rp.next.en}`, `${digits(rp.toNext)} to ${isFa ? rp.next.en : rp.next.fa}`)
              : t('افسانه‌ای 👑', 'Legendary 👑')}
          </span>
          <span>
            {matches > 0
              ? `${tuneBool('rankShowPos', true) ? `${t('رتبه', 'Rank')} ${pos.rank > 0 ? `#${digits(pos.rank)}` : '—'} · ` : ''}${digits(matches)} ${t('مسابقه', 'matches')}`
              : t('هنوز بازی نشده', 'not played yet')}
          </span>
        </div>
      </div>
    </div>
  );
}

/* ————— v65: اعتبار بازیکن (Credit score) — v66: بازطراحی جمع‌وجور دایره‌ای سه‌بعدی —————
   درخواست کاربر: «قسمت credit score خیلی سایزش بزرگه؛ جمع‌وجورتر، دایره‌ای سه‌بعدی جذاب، شلوغه نباشه».
   حلقهٔ سه‌بعدی با کمان رنگ لَه، عدد در مرکز دیسک عمقی، چیپ وضعیت و پوشِ جزئیات — بدون شلوغی. */
function CreditScoreCard() {
  const { t, num, digits, lang } = useLang();
  const app = useApp();
  const me = app.name?.trim() || 'مهمان بمب';
  const credit = useCredit(me);
  const tier = creditTierOf(credit.score);
  const mute = creditMuteFor(me);
  const daily = dailyLoginDone(me);
  const gate = app.admin.settings.creditGateEnabled !== false;
  const [open, setOpen] = useState(false);
  /* v69: XP و رپ برای قاب یکپارچهٔ امتیازها */
  const lv = levelOf(app.club.xp);
  const rep = useRap(app.name?.trim() || '');
  const repTierIdx = RAP_TIERS.reduce((acc, tt, i) => (rep.rp >= tt.min ? i : acc), 0);
  const repCur = RAP_TIERS[repTierIdx];
  const repNext = RAP_TIERS[Math.min(repTierIdx + 1, RAP_TIERS.length - 1)];
  const repPct = Math.min(100, Math.max(0, Math.round(((rep.rp - repCur.min) / Math.max(1, repNext.min - repCur.min)) * 100)));
  const tone = tier.tone === 'good' ? '#34d399' : tier.tone === 'ok' ? '#fbbf24' : tier.tone === 'warn' ? '#fb923c' : '#f87171';
  const toneHi = tier.tone === 'good' ? '#a7f3d0' : tier.tone === 'ok' ? '#fde68a' : tier.tone === 'warn' ? '#fdba74' : '#fecaca';
  const recent = credit.history.slice(0, 5);

  /* حلقهٔ دایره‌ای — کمان پیشرفت + تیک آستانهٔ ۸۰ */
  const R = 40;
  const CIRC = 2 * Math.PI * R;
  const pct = Math.max(0, Math.min(1, credit.score / CREDIT_MAX));
  const tickA = ((CREDIT_MUTE_AT / CREDIT_MAX) * 2 * Math.PI) - Math.PI / 2;
  const tickX = 48 + R * Math.cos(tickA);
  const tickY = 48 + R * Math.sin(tickA);

  return (
    <div data-testid="credit-card" className="relative overflow-hidden rounded-[24px] border p-4" style={{ borderColor: `${tone}30`, background: `radial-gradient(130% 110% at 12% 0%, ${tone}24, transparent 52%), linear-gradient(150deg,#121f3f,#0e1230)` }}>
      <div className="flex items-center gap-3.5">
        {/* ————— حلقهٔ سه‌بعدی اعتبار ————— */}
        <div className="relative h-[88px] w-[88px] shrink-0" style={{ ['--tone' as string]: tone }}>
          <svg viewBox="0 0 96 96" className="credit-ring-arc absolute inset-0 h-full w-full">
            <defs>
              <linearGradient id="creditRingGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor={toneHi} />
                <stop offset="100%" stopColor={tone} />
              </linearGradient>
            </defs>
            <circle cx="48" cy="48" r={R} fill="none" stroke="rgba(255,255,255,.09)" strokeWidth="7" />
            <circle
              cx="48" cy="48" r={R} fill="none"
              stroke="url(#creditRingGrad)" strokeWidth="7" strokeLinecap="round"
              strokeDasharray={`${pct * CIRC} ${CIRC}`} transform="rotate(-90 48 48)"
              style={{ transition: 'stroke-dasharray .8s cubic-bezier(.22,1,.36,1)' }}
            />
            <circle cx={tickX} cy={tickY} r="2.6" fill="#f87171" stroke="#0e1230" strokeWidth="1.6" />
          </svg>
          {/* دیسک مرکزی سه‌بعدی */}
          <span className="credit-disc" aria-hidden>
            <i className="credit-disc-hi" />
          </span>
          <span className="absolute inset-0 grid place-items-center">
            <span className="text-center leading-none">
              <b className="block text-[21px] font-black tracking-tight" style={{ color: tone, textShadow: '0 1px 1px rgba(255,255,255,.14), 0 -2px 6px rgba(0,0,0,.6)' }} dir="ltr">
                {digits(String(credit.score))}
              </b>
              <span className="mt-1 block text-[8.5px] font-bold text-white/40" dir="ltr">/ {digits(String(CREDIT_MAX))}</span>
            </span>
          </span>
        </div>

        {/* ————— وضعیت — جمع‌وجور ————— */}
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-bold text-white/50">{t('اعتبار بازیکن', 'Credit score')}</div>
          <div className="mt-0.5 flex items-center gap-1.5 text-[14px] font-extrabold" style={{ color: tone }}>
            {tier.tone === 'bad' ? <Ban size={14} /> : <ShieldCheck size={14} />}
            {lang === 'fa' ? tier.fa : tier.en}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {gate && mute.active ? (
              <span className="rounded-full bg-rose-500/20 px-2.5 py-1 text-[10px] font-black text-rose-200 ring-1 ring-rose-400/40" data-testid="credit-mute-chip">
                {t(`میوت ${creditMuteRemaining(mute.remainingMs)}`, `muted ${creditMuteRemaining(mute.remainingMs)}`)}
              </span>
            ) : (
              <span className={cn('rounded-full px-2.5 py-1 text-[10px] font-bold ring-1', daily ? 'bg-emerald-500/15 text-emerald-200 ring-emerald-400/30' : 'bg-white/[.07] text-white/55 ring-white/15')}>
                {daily ? t('پاداش امروز ✓', 'Daily bonus ✓') : t('پاداش ورود: +۱ تا +۴', 'Login bonus: +1..+4')}
              </span>
            )}
            <span className="rounded-full bg-black/30 px-2.5 py-1 text-[10px] font-bold text-white/50 ring-1 ring-white/10">
              {t('ورود روزانه تا ۸۰ = میوت خودکار', 'Drop to 80 = auto mute')}
            </span>
          </div>
        </div>

        {/* ————— دکمهٔ جزئیات ————— */}
        <button
          onClick={() => { sfx.click(); setOpen((v) => !v); }}
          className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/[.06] text-white/60 ring-1 ring-white/10 transition hover:bg-white/[.12] hover:text-white active:scale-90"
          aria-expanded={open}
          aria-label={t('جزئیات اعتبار', 'Credit details')}
          data-testid="credit-details-btn"
        >
          <motion.span animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.25 }} className="grid place-items-center">
            <ChevronDown size={15} />
          </motion.span>
        </button>
      </div>

      {/* ————— v69: XP و رپ کنار اعتبار — در همان قاب قشنگ — درخواست کاربر:
          «xp و رپ رو در کنار credit که گرد درستش کردی در یک قاب قشنگ زیبا انجامش بده» ————— */}
      <div className="mt-3 grid grid-cols-2 gap-2" data-testid="credit-xp-rep">
        <div className="rounded-2xl bg-black/25 p-3 ring-1 ring-amber-300/15">
          <div className="flex items-center gap-1.5 text-[10px] font-black text-amber-200/80">
            <Sparkles size={11} /> {t('تجربه — XP', 'Experience — XP')}
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-[10px] font-bold text-white/45">{t('لول', 'Level')}</span>
            <b className="text-[17px] font-black text-amber-200" dir="ltr">{digits(lv.level)}</b>
            <span className="ms-auto text-[10px] font-bold tabular-nums text-white/55" dir="ltr">{digits(app.club.xp)}</span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
            <i className="block h-full rounded-full bg-linear-to-r from-amber-300 to-orange-400" style={{ width: `${lv.progress}%`, transition: 'width .6s' }} data-testid="credit-xp" />
          </div>
          <div className="mt-1 text-[9px] font-semibold text-white/35" dir="ltr">
            {digits(250 - (app.club.xp % 250))} XP → {t('لول بعد', 'next level')}
          </div>
        </div>
        <div className="rounded-2xl bg-black/25 p-3 ring-1 ring-sky-300/15">
          <div className="flex items-center gap-1.5 text-[10px] font-black text-sky-200/80">
            <Medal size={11} /> {t('امتیاز رپ', 'Rank points')}
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-[10px] font-bold text-white/45">{t('رپ', 'RP')}</span>
            <b className="text-[17px] font-black text-sky-200" dir="ltr">{digits(rep.rp)}</b>
            <span className="ms-auto truncate text-[9.5px] font-bold text-white/50">{rapTierOf(rep.rp)}</span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
            <i className="block h-full rounded-full bg-linear-to-r from-sky-300 to-violet-400" style={{ width: `${repPct}%`, transition: 'width .6s' }} data-testid="credit-rep" />
          </div>
          <div className="mt-1 truncate text-[9px] font-semibold text-white/35">
            {repNext.min > repCur.min
              ? t(`تا تیتر بعدی: ${digits(repNext.min)} رپ`, `Next tier at ${digits(repNext.min)} RP`)
              : t('بالاترین تیتر رپ ✓', 'Top RP tier ✓')}
          </div>
        </div>
      </div>

      {/* ————— پوش جزئیات — فقط با باز شدن؛ خود کارت شلوغ نیست ————— */}
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.28, ease: 'easeOut' }}
            className="overflow-hidden"
            data-testid="credit-details"
          >
            <div className="mt-3 border-t border-white/[.08] pt-3">
              <div className="flex flex-wrap gap-1.5 text-[10px] font-bold">
                <span className="rounded-full bg-emerald-400/15 px-2 py-1 text-emerald-200">{t('لایک حریف: +۱', 'Match like: +1')}</span>
                <span className="rounded-full bg-emerald-400/15 px-2 py-1 text-emerald-200">{t('پیشرفت گنجینه: +۱', 'Chest progress: +1')}</span>
                <span className="rounded-full bg-amber-400/15 px-2 py-1 text-amber-200">{t('هر هشدار: −۱', 'Each warn: −1')}</span>
                <span className="rounded-full bg-orange-400/15 px-2 py-1 text-orange-200">{t('خروج آنلاین ریپورت‌شده: −۵', 'Reported online leave: −5')}</span>
                <span className="rounded-full bg-rose-400/15 px-2 py-1 text-rose-200">{t('خروج از ترنومنت: −۸', 'Tournament quit: −8')}</span>
                <span className="rounded-full bg-rose-400/15 px-2 py-1 text-rose-200">{t('ریپورت تأییدشده: تا −۱۵', 'Confirmed report: up to −15')}</span>
              </div>
              {recent.length > 0 && (
                <div className="mt-2.5 space-y-1">
                  {recent.map((r, i) => (
                    <div key={`${r.ts}-${i}`} className="flex items-center gap-2 rounded-xl bg-black/25 px-2.5 py-1.5 text-[10.5px]">
                      <b className={(r.delta >= 0 ? 'text-emerald-300' : 'text-rose-300')} dir="ltr">{r.delta >= 0 ? `+${num(r.delta)}` : num(r.delta)}</b>
                      <span className="min-w-0 flex-1 truncate text-white/70">{r.reason}</span>
                      <em className="shrink-0 text-[9px] not-italic text-white/35">
                        {new Date(r.ts).toLocaleDateString('fa-IR-u-nu-latn', { month: 'short', day: 'numeric' })}
                      </em>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ————— v44: امتیاز رپ — کارت رتبهٔ رسمی بازیکن در تب پیشرفت ————— */
function RapCard() {
  const { t, num, digits } = useLang();
  const app = useApp();
  const rap = useRap(app.name?.trim() || '');
  const rank = rapRankOf(app.name?.trim() || '');
  const rateOn = app.admin.settings.rapPerWinOnline;
  const rateOff = app.admin.settings.rapPerWinOffline;
  const recent = rap.history.slice(0, 5);

  return (
    <div className="relative overflow-hidden rounded-[26px] border border-sky-300/20 p-5" style={{ background: 'radial-gradient(120% 100% at 0% 0%, rgba(56,189,248,.22), transparent 55%), linear-gradient(150deg,#122647,#101431)' }}>
      <div className="flex items-center gap-3">
        {/* v58: گیف متحرک جام جای ایموجی ثابت */}
        <img src={trophyGif} alt="" draggable={false} className="h-12 w-12 shrink-0 select-none drop-shadow-[0_6px_18px_rgba(250,204,21,.35)]" />
        <div className="min-w-0 flex-1">
          <div className="text-[12px] text-white/55">{t('امتیاز رپ — رتبهٔ رسمی کلاب', 'Rank Points — official club rating')}</div>
          <div className="text-[18px] font-extrabold">{t(`${num(rap.rp)} رپ · ${rapTierOf(rap.rp)}`, `${num(rap.rp)} RP · ${rapTierOf(rap.rp)}`)}</div>
        </div>
        {rank.rank > 0 && (
          <span className="rounded-full bg-white/10 px-3 py-1 text-[11.5px] font-semibold">
            {t(`رتبهٔ ${digits(rank.rank)} از ${digits(rank.total)}`, `#${digits(rank.rank)} of ${digits(rank.total)}`)}
          </span>
        )}
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5 text-[10.5px] font-bold">
        <span className="rounded-full bg-emerald-400/15 px-2.5 py-1 text-emerald-200">{t(`برد آنلاین: +${num(rateOn)} رپ`, `Online win: +${num(rateOn)} RP`)}</span>
        <span className="rounded-full bg-violet-400/15 px-2.5 py-1 text-violet-200">{t(`برد آفلاین: +${num(rateOff)} رپ`, `Offline win: +${num(rateOff)} RP`)}</span>
        <span className="rounded-full bg-amber-400/15 px-2.5 py-1 text-amber-200">{t('اهدای رپ: فقط از مدیریت', 'RP grants: management only')}</span>
      </div>
      {recent.length > 0 && (
        <div className="mt-3 space-y-1">
          {recent.map((r, i) => (
            <div key={`${r.ts}-${i}`} className="flex items-center gap-2 rounded-xl bg-black/25 px-3 py-1.5 text-[11px]">
              <b className={r.amount >= 0 ? 'text-emerald-300' : 'text-rose-300'} dir="ltr">{r.amount >= 0 ? `+${num(r.amount)}` : num(r.amount)}</b>
              <span className="min-w-0 flex-1 truncate text-white/70">{r.reason}</span>
              <em className="shrink-0 text-[9.5px] not-italic text-white/35">
                {new Date(r.ts).toLocaleDateString('fa-IR-u-nu-latn', { month: 'short', day: 'numeric' })}
              </em>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
