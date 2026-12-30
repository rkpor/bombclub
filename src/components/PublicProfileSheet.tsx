/* ————————————————— پروفایل عمومی بازیکن — نسخهٔ ۶۱ —————————————————
   نما به سبک اینستاگرام: بنر شفق ۵بعدی، هالهٔ آواتار، شمارندهٔ دنبال‌کننده/
   دنبال‌شده، دکمهٔ «دنبال کردن»، بیو، آمار مسابقه، ویترین رنک پنج بازی و
   نشان‌ها/قاب — از چت و لابی و دایرکتوری اعضا با یک لمس باز می‌شود. ———— */

import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, Crown, Flag, Gamepad2, Heart, Lock, MessageCircle, Shield, Timer, UserPlus, Users, X, Zap } from 'lucide-react';
import { useApp } from '@/lib/store';
import { useLang } from '@/lib/i18n';
import { AVATARS } from '@/lib/data';
import { HonorsMark, nameFx } from '@/components/HonorsBits';
import { LevelBadge } from '@/components/LevelBadge';
import { VerifiedTick, FramedAvatar } from '@/ui/kit';
import { STAR_ICON, HORSE_ICON } from '@/components/HonorIcons';
import { RankShield, shieldForRankTierId } from '@/components/RankShield'; /* v83: نشان سپری رنک‌ها */
import { resolveAvatarFrame, useAvatarFrames } from '@/game/frames'; /* v78: قاب آواتار بازیکنِ درحال‌مشاهده */
import { roleOfName } from '@/game/access'; /* v78: نقش کادرِ بازیکنِ درحال‌مشاهده */
import {
  clubMembers, followersOf, followMember, memberBio, memberHonors,
  memberRanks, followingCountOf, unfollowMember, useSocial, myFollowersDisplay,
  type ClubMember,
} from '@/game/social';
import { demoLevelOf, realUserOf } from '@/game/levelBadge'; /* v93: لول و XP واقعی از رجیستری سرور */
import { sfx } from '@/game/sound';
import { auraOf } from '@/game/honors';
import { CREDIT_MAX, creditMuteFor, creditMuteRemaining, creditTierOf, useCredit } from '@/game/credit'; /* v65: اعتبار بازیکن */
import { filePlayerReport, REPORT_REASONS, type PlayerReportReason } from '@/game/playerReports'; /* v65: ریپورت کاربر */

const sameName = (a: string, b: string) => (a || '').trim().toLowerCase() === (b || '').trim().toLowerCase();

const hash = (n: string): number => {
  let h = 2166136261;
  const s = (n || '').trim().toLowerCase();
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

/* v92: رستر فرضی حذف شد — نام‌های واقعی فقط از سرور (serverUsers) می‌آیند */
const ROSTER_NAMES: string[] = [];

/** دیتای کامل یک عضو (خود بازیکن یا رستر چت) */
export function memberOf(name: string, selfName: string): ClubMember | null {
  const k = (name || '').trim();
  if (!k) return null;
  const list = clubMembers(selfName);
  const hit = list.find((m) => sameName(m.name, k));
  if (hit) return hit;
  /* v93: هیچ آمار ساختگی‌ای ساخته نمی‌شود و از آمار «خود بازیکن» هم قرض گرفته نمی‌شود —
     بازیکن ناشناخته (نه در سرور)، صفرِ واقعی کامل می‌گیرد */
  const b = memberBio(k);
  return {
    name: k,
    level: demoLevelOf(k),
    self: false,
    online: true,
    wins: 0,
    losses: 0,
    matches: 0,
    winRate: 0,
    rp: 0,
    joinedDaysAgo: 0,
    bio: b.fa,
    bioEn: b.en,
  };
}

export function PublicProfileSheet({
  name,
  selfName,
  adminOwn,
  onClose,
  onInvite,
  onModerate,
  onDm,
  onDmLocked,
}: {
  name: string;
  selfName: string;
  adminOwn?: boolean;
  onClose: () => void;
  onInvite?: () => void;
  onModerate?: (cmd: 'mute' | 'ban') => void;
  /* v65: ChatPass — چت خصوصی (فقط وقتی خریداری شده و رابطهٔ اجتماعی باشد پاس داده می‌شود) */
  onDm?: (name: string) => void;
  onDmLocked?: () => void;
}) {
  const app = useApp();
  const social = useSocial();
  const { t, digits, lang } = useLang();
  const [tab, setTab] = useState<'about' | 'ranks' | 'honors'>('about');
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState<PlayerReportReason>('swear');
  const [reportNote, setReportNote] = useState('');
  const credit = useCredit(name);
  const creditTier = creditTierOf(credit.score);
  const creditMute = creditMuteFor(name);

  const m = useMemo(() => memberOf(name, selfName), [name, selfName]);
  const self = !!m?.self;
  const h = hash(name);
  const avatar = AVATARS[Math.min(AVATARS.length - 1, h % AVATARS.length)];
  const realPhoto = realUserOf(name)?.photo || '';
  const avatarSrc = realPhoto || avatar.img;
  const bio = memberBio(name);
  const honors = memberHonors(name);
  const ranks = useMemo(() => memberRanks(name, selfName), [name, selfName]);
  const topRanks = [...ranks].sort((a, b) => b.pts - a.pts).slice(0, 3);
  const followingNow = social.following.includes(name.trim().toLowerCase().replace(/\s+/g, ' '));
  const followers = followersOf(name);
  const aura = auraOf(name);
  const xpLevel = m ? Math.max(1, m.level) : 1;
  /* v93: درصد پیشرفت واقعی از XP سرور — نه عدد هشی ساختگی */
  const xpPct = (() => {
    const u = realUserOf(name);
    const xp = u ? Math.max(0, Math.round(u.xp || 0)) : 0;
    return Math.round(((xp % 250) / 250) * 100);
  })();
  const isBuddy = app.buddies.some((b) => sameName(b.name, name));
  /* v91: قاب آواتار بازیکنِ درحال‌مشاهده — فقط قاب خریداری‌شده/اهدایی خودش؛ قاب‌های خودکار کادر حذف شدند */
  useAvatarFrames();
  const viewedRole = roleOfName(name, app.admin.settings.adminName, app.admin.accounts);
  const viewedFrame = resolveAvatarFrame(viewedRole, name);

  if (!m) return null;

  const followBtn = () => {
    sfx.click();
    if (self) return;
    if (followingNow) {
      unfollowMember(name, selfName);
      app.showToast(t(`دنبال کردن ${name} لغو شد`, `Unfollowed ${name}`), 'info');
    } else {
      followMember(name, selfName);
      sfx.coin();
      app.showToast(t(`${name} دنبال شد ✓`, `${name} followed ✓`), 'success');
    }
  };

  const addBuddy = () => {
    sfx.click();
    const r = app.sendBuddyRequest(name, t('پروفایل', 'Profile'));
    app.showToast(
      r === 'sent'
        ? t(`درخواست دوستی برای ${name} ارسال شد`, `Friend request sent to ${name}`)
        : r === 'exists'
          ? t('از قبل دوست هستید', 'Already friends')
          : r === 'pending'
            ? t('درخواست باز دارید', 'You already have an open request')
            : r === 'self'
              ? t('این خودت هستی!', 'That is you!')
              : t('ارسال درخواست ممکن نشد', 'Could not send the request'),
      r === 'sent' ? 'success' : 'info',
    );
  };

  /* v61: چرخهٔ کامل درخواست دوستی — درخواست ورودی → پذیرش، درخواست باز → «در انتظار» */
  const reqIn = app.buddyReqs.find((r) => r.dir === 'in' && sameName(r.name, name));
  const reqOut = app.buddyReqs.find((r) => r.dir === 'out' && sameName(r.name, name));

  return (
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-[86] flex items-end justify-center bg-black/75 backdrop-blur-[7px] sm:items-center"
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        onClick={onClose}
      >
        <motion.div
          className="pp-sheet w-full max-w-[420px]"
          initial={{ opacity: 0, y: 44, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 30, scale: 0.97 }}
          transition={{ type: 'spring', stiffness: 300, damping: 28 }}
          onClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-label={`${name} — ${t('پروفایل بازیکن', 'Player profile')}`}
        >
          {/* ————— بنر شفق ۵بعدی ————— */}
          <div className="pp-banner" aria-hidden>
            <i className="pp-b1" /><i className="pp-b2" /><i className="pp-b3" />
            <em className="pp-sheen" />
            <span className="pp-pattern" />
          </div>

          <button onClick={onClose} aria-label={t('بستن', 'Close')} className="pp-close">
            <X size={15} />
          </button>

          {/* ————— هویت ————— */}
          <div className="pp-head">
            {/* v85 فیکس: قاب‌دار → جعبهٔ هنر با reserve بیرون جعبهٔ overflow-hidden رندر می‌شود
                تا بال‌ها و ربان قاب بریده نشوند؛ بدون قاب، همان جعبهٔ قبلی */}
            {viewedFrame ? (
              <span className="pp-avatar-frame">
                <FramedAvatar src={avatarSrc} hue={avatar.hue} size={68} frame={viewedFrame} reserve />
              </span>
            ) : (
              <span className={`pp-avatar ${aura ? 'pp-avatar-aura' : ''}`}>
                <img src={avatarSrc} alt="" draggable={false} onError={(e) => { if (e.currentTarget.src !== avatar.img) e.currentTarget.src = avatar.img; }} />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
                <span className="pp-name" style={nameFx(name, adminOwn)}>{name}</span>
                <HonorsMark name={name} adminOwn={adminOwn} size={16} />
                {adminOwn && <VerifiedTick size={14} />}
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10.5px] font-bold">
                <LevelBadge level={xpLevel} size="xs" />
                {honors.observer === 2 && (
                  <span className="pp-obs pp-obs2"><img src={HORSE_ICON} alt="" className="pp-obs-ic" draggable={false} />{t('ناظر سطح ۲', 'Observer Lv2')}</span>
                )}
                {honors.observer === 1 && (
                  <span className="pp-obs pp-obs1"><img src={STAR_ICON} alt="" className="pp-obs-ic" draggable={false} />{t('ناظر سطح ۱', 'Observer Lv1')}</span>
                )}
                <span className="pp-online-dot" aria-hidden />
                <span className="text-emerald-300">{t('آنلاین', 'online')}</span>
              </div>
            </div>
          </div>

          {/* ————— شمارنده‌ها — اینستاگرامی ————— */}
          <div className="pp-counters">
            <div className="pp-counter">
              <b data-testid="pp-followers">{digits(String(followers + (followingNow ? 1 : 0)))}</b>
              <span>{t('دنبال‌کننده', 'followers')}</span>
            </div>
            <div className="pp-counter">
              <b>{digits(String(followingCountOf(name)))}</b>
              <span>{t('دنبال‌شده', 'following')}</span>
            </div>
            <div className="pp-counter">
              <b>{digits(String(m.rp))}</b>
              <span>{t('امتیاز رپ', 'RP')}</span>
            </div>
            <div className="pp-counter">
              <b>{digits(String(m.winRate))}٪</b>
              <span>{t('نرخ برد', 'win rate')}</span>
            </div>
          </div>

          {/* ————— اکشن‌ها ————— */}
          <div className="pp-actions">
            {!self && (
              <button onClick={followBtn} data-testid="pp-follow" className={`pp-follow ${followingNow ? 'is-on' : ''}`}>
                {followingNow ? <><Check size={14} /> {t('دنبال‌شده', 'Following')}</> : <><Heart size={14} fill="currentColor" /> {t('دنبال کردن', 'Follow')}</>}
              </button>
            )}
            {self ? (
              <button onClick={() => { sfx.click(); onClose(); app.navigate('profile'); }} className="pp-follow is-on">
                <Users size={14} /> {t('پروفایل کامل من', 'My full profile')}
              </button>
            ) : isBuddy ? (
              <button onClick={() => { sfx.click(); onClose(); app.navigate('live'); }} className="pp-msg">
                <MessageCircle size={14} /> {t('پیام در باشگاه', 'Message')}
              </button>
            ) : reqIn ? (
              <button
                onClick={() => {
                  sfx.click();
                  const r = reqIn;
                  if (r) app.acceptBuddyReq(r.id);
                  app.showToast(t(`${name} اکنون دوست شماست ✓`, `${name} is now your friend ✓`), 'success');
                  onClose();
                }}
                className="pp-msg is-accept"
              >
                <Check size={14} /> {t('پذیرش درخواست دوستی', 'Accept friend request')}
              </button>
            ) : reqOut ? (
              <div className="pp-msg is-pending">
                <Timer size={14} /> {t('درخواست دوستی فرستاده شد', 'Friend request sent')}
              </div>
            ) : (
              <button onClick={addBuddy} className="pp-msg">
                <UserPlus size={14} /> {t('افزودن دوست', 'Add friend')}
              </button>
            )}
            {onInvite && !self && (
              <button onClick={() => { sfx.click(); onClose(); onInvite(); }} className="pp-invite" title={t('دعوت به بازی', 'Invite to play')}>
                <Gamepad2 size={14} />
              </button>
            )}
            {/* v65/v67: چت خصوصی با ChatPass — وقتی onDm پاس داده می‌شود یعنی باز است و دیگر قفل نشان داده نمی‌شود */}
            {!self && onDm && (
              <button
                onClick={() => { sfx.click(); onClose(); onDm(name); }}
                className="pp-invite is-dm"
                title={t('چت خصوصی', 'Private chat')}
                data-testid="pp-dm"
              >
                <MessageCircle size={14} />
              </button>
            )}
            {!self && !onDm && onDmLocked && (
              <button
                onClick={() => { sfx.click(); onDmLocked(); }}
                className="pp-invite is-locked"
                title={t('چت خصوصی — با ChatPass باز می‌شود؛ با دوستان آزاد است', 'Private chat — ChatPass opens it; free with friends')}
              >
                <Lock size={14} />
              </button>
            )}
            {/* v65: ریپورت کاربر — فعال شدن گزینهٔ گزارش با دلیل */}
            {!self && (
              <button
                onClick={() => { sfx.click(); setReportOpen((v) => !v); }}
                data-testid="pp-report"
                className={`pp-invite ${reportOpen ? 'is-report-open' : 'is-report'}`}
                title={t('گزارش کاربر', 'Report user')}
              >
                <Flag size={13} />
              </button>
            )}
          </div>

          {/* ————— v65: پنل ریپورت کاربر ————— */}
          <AnimatePresence>
            {reportOpen && !self && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.24 }}
                className="overflow-hidden"
                data-testid="pp-report-panel"
              >
                <div className="pp-report-box">
                  <div className="text-[11.5px] font-extrabold text-white/80">{t('گزارش این بازیکن به کادر — با دلیل', 'Report this player to staff — with a reason')}</div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {REPORT_REASONS.map((r) => (
                      <button
                        key={r.id}
                        onClick={() => { sfx.click(); setReportReason(r.id); }}
                        className={`pp-report-pill ${reportReason === r.id ? 'on' : ''}`}
                      >
                        {r.icon} {lang === 'fa' ? r.fa : r.en}
                      </button>
                    ))}
                  </div>
                  <input
                    value={reportNote}
                    onChange={(e) => setReportNote(e.target.value)}
                    maxLength={90}
                    placeholder={t('توضیح کوتاه (اختیاری)', 'Short note (optional)')}
                    className="modm-input mt-2"
                  />
                  <button
                    onClick={() => {
                      sfx.click();
                      const r = filePlayerReport({ from: selfName, target: name, reason: reportReason, note: reportNote });
                      setReportOpen(false);
                      setReportNote('');
                      app.showToast(
                        r.ok
                          ? t(`گزارش شما دربارهٔ ${name} برای کادر ثبت شد ✓`, `Your report about ${name} was filed for staff ✓`)
                          : t('این گزارش را امروز از قبل ثبت کرده‌اید', 'You already filed this report today'),
                        r.ok ? 'success' : 'info',
                      );
                    }}
                    className="modm-btn is-rose mt-2"
                    data-testid="pp-report-send"
                  >
                    <Flag size={13} /> {t('ثبت گزارش برای کادر', 'File the report for staff')}
                  </button>
                  <div className="modm-note">{t('گزارش‌ها در تب چت پنل مدیریت بررسی می‌شود؛ ریپورت دروغ خودش اعتبار می‌سوزاند.', 'Reports are triaged in the admin panel’s chat tab; false reports cost credit too.')}</div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* ————— بیو ————— */}
          <p className="pp-bio">{lang === 'fa' ? bio.fa : bio.en}</p>

          {/* ————— تب‌ها ————— */}
          <div className="pp-tabs" role="tablist">
            {([
              { id: 'about', label: t('درباره', 'About') },
              { id: 'ranks', label: t('رنک بازی‌ها', 'Game ranks') },
              { id: 'honors', label: t('افتخارات', 'Honors') },
            ] as const).map((x) => (
              <button key={x.id} role="tab" aria-selected={tab === x.id} className={`pp-tab ${tab === x.id ? 'on' : ''}`} onClick={() => { sfx.click(); setTab(x.id); }}>
                {x.label}
              </button>
            ))}
          </div>

          <div className="pp-body">
            {tab === 'about' && (
              <div className="pp-grid">
                <div className="pp-stat"><span>{t('مسابقه', 'matches')}</span><b>{digits(String(m.matches))}</b></div>
                <div className="pp-stat"><span>{t('برد', 'wins')}</span><b className="text-emerald-300">{digits(String(m.wins))}</b></div>
                <div className="pp-stat"><span>{t('باخت', 'losses')}</span><b className="text-rose-300">{digits(String(m.losses))}</b></div>
                <div className="pp-stat"><span>{t('سطح کلاب', 'club level')}</span><b>{digits(String(xpLevel))}</b></div>
                <div className="pp-stat"><span>{t('عضویت', 'joined')}</span><b>{t(`${digits(String(m.joinedDaysAgo))} روز پیش`, `${digits(String(m.joinedDaysAgo))} days ago`)}</b></div>
                <div className="pp-stat"><span>{t('رتبهٔ رپ', 'RP rank')}</span><b>#{digits(String(3 + (h % 42)))}</b></div>
                {/* ————— v65: کارت اعتبار بازیکن (Credit score) ————— */}
                <div className="pp-credit" data-testid="pp-credit">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-extrabold text-white/75">{t('اعتبار بازیکن', 'Credit score')}</span>
                    <b className="text-[15px] font-black" style={{ color: creditTier.tone === 'good' ? '#34d399' : creditTier.tone === 'ok' ? '#fbbf24' : creditTier.tone === 'warn' ? '#fb923c' : '#f87171' }}>
                      {digits(String(credit.score))}<span className="text-[10px] font-bold text-white/45"> / {digits(String(CREDIT_MAX))}</span>
                    </b>
                  </div>
                  <div className="modm-bar mt-1.5">
                    <i style={{ width: `${Math.round((credit.score / CREDIT_MAX) * 100)}%`, background: creditTier.tone === 'good' ? '#34d399' : creditTier.tone === 'ok' ? '#fbbf24' : creditTier.tone === 'warn' ? '#fb923c' : '#f87171' }} />
                    <em style={{ left: '72.7%' }} />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[10px] font-bold text-white/50">
                    <span>{lang === 'fa' ? creditTier.fa : creditTier.en}</span>
                    {creditMute.active
                      ? <span className="modm-chip is-rose"><Lock size={9} /> {t('میوت', 'muted')} · {creditMuteRemaining(creditMute.remainingMs)}</span>
                      : <span>{t('هشدارها', 'warnings')}: {digits(String(credit.warnings))}</span>}
                  </div>
                </div>
                <div className="pp-xpbar">
                  <div className="pp-xpfill" style={{ width: `${xpPct}%` }} />
                  <span>{t('پیشرفت تا سطح بعدی', 'Progress to next level')} · {digits(String(xpPct))}٪</span>
                </div>
              </div>
            )}

            {tab === 'ranks' && (
              <div className="pp-ranks">
                {ranks.map((r) => {
                  const sh = shieldForRankTierId(r.tier.id); /* v83 */
                  return (
                  <div key={r.game} className="pp-rank-row" style={{ ['--rk' as string]: r.tier.color }}>
                    <span className="pp-rank-gif"><RankShield variant={sh.variant} stars={sh.stars} size={30} glow={false} /></span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[11.5px] font-extrabold text-white/85">{lang === 'fa' ? r.label : r.labelEn}</div>
                      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                        <i className="block h-full rounded-full" style={{ width: `${Math.max(6, Math.min(100, Math.round((r.pts % 400) / 4)))}%`, background: `linear-gradient(90deg, ${r.tier.color}, ${r.tier.color2})` }} />
                      </div>
                    </div>
                    <b className="pp-rank-pts" style={{ color: r.tier.color }}>{digits(String(r.pts))}</b>
                  </div>
                  );
                })}
                <div className="pp-best">
                  <Zap size={12} className="text-amber-300" />
                  <span>{t('بهترین تیرها', 'Best tiers')}: </span>
                  {topRanks.map((r) => <b key={r.game} style={{ color: r.tier.color }}>{lang === 'fa' ? r.tier.fa : r.tier.en}</b>)}
                </div>
              </div>
            )}

            {tab === 'honors' && (
              <div className="pp-honors">
                {honors.frame && (
                  <div className="pp-honor-card" data-testid="pp-frame">
                    <span className="pp-honor-label">{t('قاب اسم', 'Name frame')}</span>
                    <span className="pp-frame-chip" style={{ backgroundImage: `url(${honors.frame.img})` }}>{name}</span>
                  </div>
                )}
                {honors.badge && (
                  <div className="pp-honor-card" data-testid="pp-badge">
                    <span className="pp-honor-label">{t('نشان فعال', 'Active badge')}</span>
                    <span className="flex items-center gap-2 text-[11.5px] font-bold text-white/85">
                      <img src={honors.badge.img} alt="" className="h-7 w-7 rounded-lg" draggable={false} />
                      {lang === 'fa' ? honors.badge.fa : honors.badge.en}
                    </span>
                  </div>
                )}
                {!honors.frame && !honors.badge && (
                  <div className="pp-empty">{t('هنوز قاب یا نشان رسمی ندارد — از فروشگاه می‌تواند تهیه کند', 'No official frame or badge yet — the store has them')}</div>
                )}
                {honors.observer > 0 && (
                  <div className="pp-honor-card">
                    <span className="pp-honor-label">{t('سمت رسمی', 'Official role')}</span>
                    <span className="flex items-center gap-1.5 text-[11.5px] font-bold text-amber-200">
                      <Crown size={13} /> {honors.observer === 2 ? t('ناظر سطح ۲', 'Observer Lv2') : t('ناظر سطح ۱', 'Observer Lv1')}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* ————— ابزار ناظر ————— */}
          {onModerate && ROSTER_NAMES.some((u) => sameName(u, name)) && (
            <div className="pp-mod">
              <button onClick={() => { sfx.click(); onModerate('mute'); }} className="pp-mod-btn text-sky-200">
                <Shield size={13} /> {t('میوت چت', 'Mute chat')}
              </button>
              <button onClick={() => { sfx.click(); onModerate('ban'); }} className="pp-mod-btn text-rose-200">
                <X size={13} /> {t('مسدودسازی', 'Ban')}
              </button>
            </div>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

/** شمارندهٔ دنبال‌کنندهٔ خودم — برای چیپ پروفایل شخصی */
export function useMyFollowers(selfName: string | undefined | null): number {
  useSocial();
  return myFollowersDisplay(selfName);
}