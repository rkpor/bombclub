/* ————————————————— منوی مدیریت بازیکن — Mod Menu (v65) —————————————————
   درخواست کاربر: «یک منو جمع‌وجور برای چت درست کن که دستورات نوشته شده در آن؛
   هر خطایی که کاربر کند، ادمین یا ناظر روی آن کاربر کلیک کند، منو باز شود —
   mute / ban / warn با جزئیات کامل طراحی شده باشد.»

   این شیت وقتی کادر (مالک / مدیر ارشد / ناظر) روی نام یک بازیکن در چت کلاب
   می‌زند باز می‌شود و همهٔ ابزارها را با جزئیات کامل می‌دهد:
   · هشدار (warn) با دلیل‌های آماده و یادداشت دلخواه → ۱ اعتبار کم می‌شود
   · میوت چت با مدت (۱۵ دقیقه تا ۲۴ ساعت) + آزادسازی
   · بن کلاب با مدت (۱ ساعت تا دائمی) + رفع مسدودی
   · فهرست ریپورت‌های ثبت‌شده دربارهٔ همین بازیکن + بررسی/رد
   · تنظیم دستی اعتبار (±)
   · پرش به پروفایل کامل
   همهٔ اقدامات در دفتر مدیریت (adminLog) ثبت می‌شوند. ———————————————— */

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertTriangle, Ban, Clock, FileWarning, Mic, MicOff, Minus, Plus,
  ShieldCheck, StickyNote, ThumbsUp, User, X,
} from 'lucide-react';
import { useLang } from '@/lib/i18n';
import { AVATARS } from '@/lib/data';
import { HonorsMark, nameFx } from '@/components/HonorsBits';
import { LevelBadge } from '@/components/LevelBadge';
import { sfx } from '@/game/sound';
import { BAN_DURATIONS } from '@/game/bans';
import { getPlayerNote } from '@/game/playerNotes'; /* v71: یادداشت مدیریتی */
import {
  CREDIT_MAX, CREDIT_MUTE_AT, creditMuteFor, creditMuteRemaining, creditTierOf, useCredit,
} from '@/game/credit';
import { reportReasonLabel, setReportStatus, usePlayerReports } from '@/game/playerReports';
import { demoLevelOf } from '@/game/levelBadge';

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

/** دلیل‌های آمادهٔ هشدار */
const WARN_REASONS = ['فحاشی و توهین', 'تبلیغ و اسپم', 'رفتار نامناسب', 'نقض قوانین بازی', 'آزار سایر بازیکنان'];
/** مدت‌های میوت چت */
const MUTE_MINUTES = [
  { ms: 15, label: '۱۵ دقیقه' },
  { ms: 60, label: '۱ ساعت' },
  { ms: 360, label: '۶ ساعت' },
  { ms: 1440, label: '۲۴ ساعت' },
];

export function ModMenuSheet({
  name,
  roleLabel,
  isMuted,
  isBanned,
  onClose,
  onWarn,
  onMute,
  onUnmute,
  onBan,
  onUnban,
  onCredit,
  onOpenProfile,
  onNote,
}: {
  name: string;
  selfName?: string;
  roleLabel: string;
  isMuted: boolean;
  isBanned: boolean;
  onClose: () => void;
  /* v66: کسر اعتبار دلخواه کادر — warn/mute/ban هر سه می‌توانند همراه با کسر اعتبار اجرا شوند */
  onWarn: (reason: string, deduct?: number) => void;
  onMute: (minutes: number, reason: string, deduct?: number) => void;
  onUnmute: () => void;
  onBan: (durId: string, reason: string, deduct?: number) => void;
  onUnban: () => void;
  onCredit: (delta: number, reason: string) => void;
  onOpenProfile: () => void;
  /* v71: یادداشت مدیریتی روی بازیکن — متن خالی یعنی پاک کردن */
  onNote?: (note: string) => void;
}) {
  const { t, digits, lang, num } = useLang();
  const credit = useCredit(name);
  const reports = usePlayerReports().filter((r) => sameName(r.target, name));
  const [warnReason, setWarnReason] = useState<string>(WARN_REASONS[0]);
  const [warnNote, setWarnNote] = useState('');
  const [banDur, setBanDur] = useState<string>('24h');
  const [banReason, setBanReason] = useState('');
  const [creditDelta, setCreditDelta] = useState('');
  /* v71: یادداشت مدیریتی — پیش‌فرض از حافظه */
  const existingNote = getPlayerNote(name);
  const [noteDraft, setNoteDraft] = useState(existingNote?.text ?? '');
  /* v66: کسر اعتبار دلخواه — warn پیش‌فرض ۱، mute/ban پیش‌فرض ۰ (اختیاری) */
  const [warnCut, setWarnCut] = useState('1');
  const [muteCut, setMuteCut] = useState('0');
  const [banCut, setBanCut] = useState('0');
  const [section, setSection] = useState<'warn' | 'mute' | 'ban' | 'credit' | 'reports' | 'note'>('warn');

  const parseCut = (v: string, fallback: number): number => {
    const n = parseInt(v, 10);
    return isFinite(n) && n > 0 ? Math.min(110, n) : fallback;
  };

  const h = hash(name);
  const avatar = AVATARS[Math.min(AVATARS.length - 1, h % AVATARS.length)];
  const tier = creditTierOf(credit.score);
  const mute = creditMuteFor(name);
  const toneColor = tier.tone === 'good' ? '#34d399' : tier.tone === 'ok' ? '#fbbf24' : tier.tone === 'warn' ? '#fb923c' : '#f87171';
  const level = Math.max(1, demoLevelOf(name));

  const close = () => {
    sfx.click();
    onClose();
  };

  const act = (fn: () => void) => {
    sfx.click();
    fn();
    onClose();
  };

  const SECTIONS = [
    { id: 'warn' as const, label: t('هشدار', 'Warn'), icon: <AlertTriangle size={13} /> },
    { id: 'mute' as const, label: t('میوت', 'Mute'), icon: <MicOff size={13} /> },
    { id: 'ban' as const, label: t('بن', 'Ban'), icon: <Ban size={13} /> },
    { id: 'credit' as const, label: t('اعتبار', 'Credit'), icon: <ThumbsUp size={13} /> },
    { id: 'reports' as const, label: t('ریپورت‌ها', 'Reports'), icon: <FileWarning size={13} /> },
    /* v71: قابلیت تازهٔ مدیریت — یادداشت مدیریتی روی بازیکن */
    { id: 'note' as const, label: t('یادداشت', 'Note'), icon: <StickyNote size={13} /> },
  ];

  return (
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-[88] flex items-end justify-center bg-black/75 backdrop-blur-[7px] sm:items-center"
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        onClick={close}
        data-testid="mod-menu"
      >
        <motion.div
          className="pp-sheet w-full max-w-[420px]"
          initial={{ opacity: 0, y: 44, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 30, scale: 0.97 }}
          transition={{ type: 'spring', stiffness: 300, damping: 28 }}
          onClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-label={`${name} — ${t('منوی مدیریت', 'Moderation menu')}`}
        >
          <div className="pp-banner modm-banner" aria-hidden>
            <i className="pp-b1" /><i className="pp-b2" /><i className="pp-b3" />
            <em className="pp-sheen" />
          </div>
          <button onClick={close} aria-label={t('بستن', 'Close')} className="pp-close">
            <X size={15} />
          </button>

          {/* ————— سربرگ: هویت + اعتبار ————— */}
          <div className="pp-head">
            <span className="pp-avatar">
              <img src={avatar.img} alt="" draggable={false} style={avatar.img ? undefined : { filter: `hue-rotate(${avatar.hue ?? 0}deg) saturate(1.12)` }} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
                <span className="pp-name" style={nameFx(name)}>{name}</span>
                <HonorsMark name={name} size={15} />
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10.5px] font-bold">
                <LevelBadge level={level} size="xs" />
                <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-amber-200 ring-1 ring-amber-400/30">
                  {roleLabel} · {t('منوی مدیریت', 'Mod menu')}
                </span>
              </div>
            </div>
          </div>

          {/* ————— چیپ اعتبار + وضعیت ————— */}
          <div className="modm-credit">
            <div className="modm-score" style={{ color: toneColor }}>
              <b>{digits(String(credit.score))}</b>
              <span>/ {digits(String(CREDIT_MAX))}</span>
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-[11px] font-extrabold" style={{ color: toneColor }}>
                {tier.tone === 'bad' ? <Ban size={11} /> : <ShieldCheck size={11} />} {lang === 'fa' ? tier.fa : tier.en}
              </div>
              <div className="modm-bar mt-1.5">
                <i style={{ width: `${Math.round((credit.score / CREDIT_MAX) * 100)}%`, background: toneColor }} />
                <em style={{ left: `${Math.round((CREDIT_MUTE_AT / CREDIT_MAX) * 100)}%` }} title={t('آستانهٔ ۸۰', '80 threshold')} />
              </div>
            </div>
            {mute.active && (
              <span className="modm-chip is-rose" data-testid="modm-mute-chip">
                <MicOff size={10} /> {t('میوت', 'muted')} · {creditMuteRemaining(mute.remainingMs)}
              </span>
            )}
          </div>

          {/* ————— تب‌های ابزار ————— */}
          <div className="pp-tabs modm-tabs" role="tablist">
            {SECTIONS.map((x) => (
              <button key={x.id} role="tab" aria-selected={section === x.id} className={`pp-tab ${section === x.id ? 'on' : ''}`} onClick={() => { sfx.click(); setSection(x.id); }}>
                {x.icon} {x.label}
              </button>
            ))}
          </div>

          <div className="pp-body">
            {/* ————— هشدار ————— */}
            {section === 'warn' && (
              <div className="modm-sec" data-testid="modm-warn">
                <div className="modm-sec-title">
                  <AlertTriangle size={13} className="text-amber-300" />
                  {t('هشدار رسمی به بازیکن — با کسر دلخواه اعتبار', 'Official warning — with a custom credit cut')}
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {WARN_REASONS.map((r) => (
                    <button key={r} onClick={() => { sfx.click(); setWarnReason(r); }} className={`modm-pill ${warnReason === r ? 'on' : ''}`}>{r}</button>
                  ))}
                </div>
                <input
                  value={warnNote}
                  onChange={(e) => setWarnNote(e.target.value)}
                  maxLength={80}
                  placeholder={t('یادداشت دلخواه (اختیاری)', 'Custom note (optional)')}
                  className="modm-input mt-2"
                />
                {/* v66: کسر اعتبار دلخواه — قانون کلاب ۱ است؛ کادر می‌تواند بیشتر بگذارد */}
                <div className="mt-2.5" data-testid="modm-warn-cut">
                  <div className="mb-1.5 flex items-center gap-1.5 text-[10.5px] font-extrabold text-amber-200/90">
                    <Minus size={11} /> {t('کسر اعتبار همراه با هشدار', 'Credit cut with this warning')}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[-1, -3, -5].map((d) => (
                      <button key={d} onClick={() => { sfx.click(); setWarnCut(String(Math.abs(d))); }} className={`modm-pill is-bad ${warnCut === String(Math.abs(d)) ? 'on' : ''}`}>
                        −{digits(String(Math.abs(d)))}
                      </button>
                    ))}
                    <input
                      value={warnCut}
                      onChange={(e) => setWarnCut(e.target.value.replace(/[^\d]/g, '').slice(0, 3))}
                      placeholder={t('عدد دلخواه', 'custom')}
                      className="modm-input w-[86px] flex-none"
                      dir="ltr"
                      aria-label={t('کسر دلخواه اعتبار', 'Custom credit cut')}
                    />
                  </div>
                </div>
                <button
                  onClick={() => act(() => onWarn(warnNote.trim() ? `${warnReason} — ${warnNote.trim()}` : warnReason, parseCut(warnCut, 1)))}
                  className="modm-btn is-amber mt-2.5"
                >
                  <AlertTriangle size={14} /> {t(`ثبت هشدار برای ${name}`, `Warn ${name}`)} — −{digits(String(parseCut(warnCut, 1)))} {t('اعتبار', 'credit')}
                </button>
                <div className="modm-note">{t(`هشدارهای فعلی: ${num(credit.warnings)}`, `Current warnings: ${num(credit.warnings)}`)}</div>
              </div>
            )}

            {/* ————— میوت ————— */}
            {section === 'mute' && (
              <div className="modm-sec" data-testid="modm-mute">
                <div className="modm-sec-title">
                  <MicOff size={13} className="text-sky-300" />
                  {t('محدود کردن چت بازیکن با مدت مشخص', 'Restrict the player’s chat with a fixed duration')}
                </div>
                {!isMuted && !mute.active ? (
                  <>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {MUTE_MINUTES.map((m) => (
                        <button
                          key={m.ms}
                          onClick={() => act(() => onMute(m.ms, t('میوت از منوی مدیریت', 'Muted from the mod menu'), parseCut(muteCut, 0)))}
                          className="modm-pill"
                        >
                          <Clock size={11} /> {m.label}
                        </button>
                      ))}
                    </div>
                    {/* v66: کسر اعتبار اختیاری همراه با میوت */}
                    <div className="mt-2.5">
                      <div className="mb-1.5 flex items-center gap-1.5 text-[10.5px] font-extrabold text-amber-200/90">
                        <Minus size={11} /> {t('کسر اعتبار اختیاری همراه با میوت', 'Optional credit cut with the mute')}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {[0, -1, -5].map((d) => (
                          <button key={d} onClick={() => { sfx.click(); setMuteCut(String(Math.abs(d))); }} className={`modm-pill ${muteCut === String(Math.abs(d)) ? 'on' : ''} ${d < 0 ? 'is-bad' : ''}`}>
                            {d === 0 ? t('بدون کسر', 'no cut') : `−${digits(String(Math.abs(d)))}`}
                          </button>
                        ))}
                        <input
                          value={muteCut}
                          onChange={(e) => setMuteCut(e.target.value.replace(/[^\d]/g, '').slice(0, 3))}
                          placeholder={t('عدد دلخواه', 'custom')}
                          className="modm-input w-[86px] flex-none"
                          dir="ltr"
                          aria-label={t('کسر دلخواه اعتبار با میوت', 'Custom credit cut with mute')}
                        />
                      </div>
                    </div>
                    <div className="modm-note">{t('میوت با مدت، هم چت کلاب و هم ارسال پیام بازی را می‌بندد و در دفتر امنیت ثبت می‌شود.', 'Timed mute closes club chat and message sending, and is logged in the security journal.')}</div>
                  </>
                ) : (
                  <button onClick={() => act(onUnmute)} className="modm-btn is-sky mt-2.5">
                    <Mic size={14} /> {t('آزادسازی چت', 'Unmute chat')}
                  </button>
                )}
              </div>
            )}

            {/* ————— بن ————— */}
            {section === 'ban' && (
              <div className="modm-sec" data-testid="modm-ban">
                <div className="modm-sec-title">
                  <Ban size={13} className="text-rose-300" />
                  {t('مسدودسازی کلاب — صفحهٔ قفل تا پایان مدت نشان داده می‌شود', 'Club ban — a lock screen shows until it ends')}
                </div>
                {!isBanned ? (
                  <>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {BAN_DURATIONS.map((d) => (
                        <button key={d.id} onClick={() => { sfx.click(); setBanDur(d.id); }} className={`modm-pill ${banDur === d.id ? 'on' : ''}`}>
                          <Clock size={11} /> {d.label}
                        </button>
                      ))}
                    </div>
                    <input
                      value={banReason}
                      onChange={(e) => setBanReason(e.target.value)}
                      maxLength={80}
                      placeholder={t('دلیل مسدودسازی', 'Ban reason')}
                      className="modm-input mt-2"
                    />
                    {/* v66: کسر اعتبار اختیاری همراه با بن */}
                    <div className="mt-2.5">
                      <div className="mb-1.5 flex items-center gap-1.5 text-[10.5px] font-extrabold text-amber-200/90">
                        <Minus size={11} /> {t('کسر اعتبار اختیاری همراه با بن', 'Optional credit cut with the ban')}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {[0, -5, -15].map((d) => (
                          <button key={d} onClick={() => { sfx.click(); setBanCut(String(Math.abs(d))); }} className={`modm-pill ${banCut === String(Math.abs(d)) ? 'on' : ''} ${d < 0 ? 'is-bad' : ''}`}>
                            {d === 0 ? t('بدون کسر', 'no cut') : `−${digits(String(Math.abs(d)))}`}
                          </button>
                        ))}
                        <input
                          value={banCut}
                          onChange={(e) => setBanCut(e.target.value.replace(/[^\d]/g, '').slice(0, 3))}
                          placeholder={t('عدد دلخواه', 'custom')}
                          className="modm-input w-[86px] flex-none"
                          dir="ltr"
                          aria-label={t('کسر دلخواه اعتبار با بن', 'Custom credit cut with ban')}
                        />
                      </div>
                    </div>
                    <button
                      onClick={() => act(() => onBan(banDur, banReason.trim() || t('نقض قوانین کلاب', 'Violating club rules'), parseCut(banCut, 0)))}
                      className="modm-btn is-rose mt-2.5"
                    >
                      <Ban size={14} /> {t(`مسدود کردن ${name}`, `Ban ${name}`)}
                    </button>
                  </>
                ) : (
                  <button onClick={() => act(onUnban)} className="modm-btn is-emerald mt-2.5">
                    <ShieldCheck size={14} /> {t('رفع مسدودی', 'Lift the ban')}
                  </button>
                )}
              </div>
            )}

            {/* ————— اعتبار دستی ————— */}
            {section === 'credit' && (
              <div className="modm-sec" data-testid="modm-credit">
                <div className="modm-sec-title">
                  <ThumbsUp size={13} className="text-emerald-300" />
                  {t('تنظیم دستی اعتبار — با دلیل', 'Manual credit adjustment — with a reason')}
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {[+5, +1, -1, -5, -15].map((d) => (
                    <button
                      key={d}
                      onClick={() => act(() => onCredit(d, d > 0 ? t('اهدای مدیریت', 'Management grant') : t('تنظیم دستی مدیریت', 'Management adjustment')))}
                      className={`modm-pill ${d > 0 ? 'is-good' : 'is-bad'}`}
                    >
                      {d > 0 ? <Plus size={11} /> : <Minus size={11} />} {digits(String(Math.abs(d)))}
                    </button>
                  ))}
                </div>
                <div className="mt-2 flex gap-1.5">
                  <input
                    value={creditDelta}
                    onChange={(e) => setCreditDelta(e.target.value.replace(/[^\d-]/g, '').slice(0, 4))}
                    placeholder={t('عدد دلخواه مثل ۱۲ یا -۷', 'custom number like 12 or -7')}
                    className="modm-input flex-1"
                    dir="ltr"
                  />
                  <button
                    onClick={() => {
                      const v = parseInt(creditDelta, 10);
                      if (!isFinite(v) || v === 0) return;
                      act(() => onCredit(v, t('تنظیم دستی مدیریت', 'Management adjustment')));
                    }}
                    className="modm-btn is-emerald !mt-0 w-auto shrink-0 px-3"
                  >
                    {t('اعمال', 'Apply')}
                  </button>
                </div>
                <div className="modm-note">{t('اعتبار بین ۰ تا ۱۱۰ محدود می‌شود؛ در ۸۰ یا پایین‌تر، میوت خودکار ۲ تا ۴ ساعت فعال می‌شود.', 'Credit is clamped to 0–110; at 80 or below, an automatic 2–4h mute kicks in.')}</div>
              </div>
            )}

            {/* ————— ریپورت‌ها ————— */}
            {section === 'reports' && (
              <div className="modm-sec" data-testid="modm-reports">
                <div className="modm-sec-title">
                  <FileWarning size={13} className="text-violet-300" />
                  {t('ریپورت‌های ثبت‌شده دربارهٔ این بازیکن', 'Reports filed about this player')}
                </div>
                {reports.length === 0 ? (
                  <div className="modm-note">{t('هنوز ریپورتی ثبت نشده است.', 'No reports filed yet.')}</div>
                ) : (
                  <div className="mt-2 space-y-1.5">
                    {reports.slice(0, 6).map((r) => (
                      <div key={r.id} className={`modm-report ${r.status === 'new' ? 'is-new' : ''}`}>
                        <div className="flex min-w-0 items-center gap-1.5 text-[11.5px] font-bold">
                          <span>{reportReasonLabel(r.reason, lang === 'fa')}</span>
                          <span className="truncate text-white/45">— {t('از', 'by')} {r.from}</span>
                        </div>
                        {r.note && <div className="truncate text-[10.5px] text-white/50">{r.note}</div>}
                        <div className="mt-1 flex items-center gap-1.5">
                          {r.status === 'new' && <span className="modm-chip is-amber">{t('جدید', 'new')}</span>}
                          {r.status === 'reviewed' && <span className="modm-chip is-good">{t('بررسی شد', 'reviewed')}</span>}
                          {r.status === 'dismissed' && <span className="modm-chip">{t('رد شد', 'dismissed')}</span>}
                          {r.status === 'new' && (
                            <>
                              <button onClick={() => { sfx.click(); setReportStatus(r.id, 'reviewed'); }} className="modm-mini is-good">{t('بررسی', 'Review')}</button>
                              <button onClick={() => { sfx.click(); setReportStatus(r.id, 'dismissed'); }} className="modm-mini">{t('رد', 'Dismiss')}</button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
            {/* ————— یادداشت مدیریتی (v71) ————— */}
            {section === 'note' && (
              <div className="modm-sec" data-testid="modm-note">
                <div className="modm-sec-title">
                  <StickyNote size={13} className="text-sky-300" />
                  {t('یادداشت مدیریتی دربارهٔ این بازیکن — فقط کادر می‌بیند', 'Staff note about this player — visible to the crew only')}
                </div>
                {existingNote && (
                  <div className="modm-note mt-2" data-testid="modm-note-existing">
                    {t(`یادداشت فعلی (${existingNote.by}): ${existingNote.text}`, `Current note (${existingNote.by}): ${existingNote.text}`)}
                  </div>
                )}
                <textarea
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value.slice(0, 160))}
                  maxLength={160}
                  rows={2}
                  placeholder={t('مثلاً: دو اخطار قبلی، قرار توافقی رعایت قوانین…', 'e.g. two prior warnings, agreed to follow rules…')}
                  className="modm-input mt-2 w-full resize-none"
                  data-testid="modm-note-input"
                />
                <div className="mt-2 flex gap-1.5">
                  <button
                    onClick={() => {
                      sfx.click();
                      onNote?.(noteDraft.trim());
                      onClose();
                    }}
                    className="modm-btn is-sky flex-1"
                    data-testid="modm-note-save"
                  >
                    <StickyNote size={14} /> {t('ذخیرهٔ یادداشت', 'Save note')}
                  </button>
                  <button
                    onClick={() => {
                      sfx.click();
                      setNoteDraft('');
                      onNote?.('');
                      onClose();
                    }}
                    className="modm-btn w-auto shrink-0 px-3"
                  >
                    <X size={14} /> {t('پاک کردن', 'Clear')}
                  </button>
                </div>
                <div className="modm-note">{t('یادداشت در منوی مدیریت همین بازیکن دوباره دیده می‌شود و در دفتر فعالیت ناظران ثبت می‌شود.', 'The note reappears in this player’s mod menu and is logged in the moderators’ journal.')}</div>
              </div>
            )}
          </div>

          {/* ————— پرش به پروفایل ————— */}
          <button onClick={() => act(onOpenProfile)} className="modm-profile">
            <User size={14} /> {t('مشاهدهٔ پروفایل کامل', 'Open the full profile')}
          </button>
          <div className="modm-foot">
            <ShieldCheck size={11} />
            {t('همهٔ اقدامات شما در دفتر مدیریت کلاب ثبت می‌شود', 'All of your actions are logged in the club management journal')}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
