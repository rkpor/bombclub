import { useState } from 'react';
import { ArrowLeft, Ban, Lock, ShieldAlert } from 'lucide-react';
import { useApp } from '@/lib/store';
import { useLang } from '@/lib/i18n';
import { AdminPanel } from '@/components/AdminPanel';
import { itemById } from '@/game/store';
import { IconBtn, VerifiedTick } from '@/ui/kit';
import { useShell } from '@/ui/Chrome';
import { ROLE_CHIP, ROLE_LABEL } from '@/game/access';

/** Admin center as a full-bleed screen (مرکز مدیریت) — the redesigned v29 panel on the template shell.
 *  دسترسی محدود: فقط حساب مدیر کلاب اجازهٔ ورود دارد؛ بازیکنان صفحهٔ قفل می‌بینند.
 *  سطح دسترسی هر مدیر (مالک/مدیر ارشد/ناظر/صندوق‌دار) تب‌ها و کنش‌های پنل را گیت می‌کند. */
export function AdminScreen() {
  const app = useApp();
  const { t } = useLang();
  const { framed } = useShell();
  const [open, setOpen] = useState(true);

  const goBack = () => {
    setOpen(false);
    app.back();
  };

  /* ————— role gate: بدون حساب مدیر، ناحیهٔ مدیریت قفل است ————— */
  if (!app.isAdmin) {
    return (
      <div className="grid h-full place-items-center px-8">
        <div className="glass w-full max-w-[320px] rounded-[30px] p-7 text-center">
          <span className="mx-auto grid h-16 w-16 place-items-center rounded-3xl bg-rose-500/15 text-rose-300 ring-1 ring-rose-400/30">
            <Lock size={30} />
          </span>
          <h1 className="mt-4 text-[20px] font-extrabold">{t('دسترسی محدود', 'Restricted access')}</h1>
          <p className="mt-2 text-[13px] leading-relaxed text-white/55">
            {t('مرکز مدیریت فقط برای مالک کلاب باز می‌شود — کاربری که سرور، شناسهٔ تلگرامش را با ADMIN_ID تأیید کرده باشد. ورود مدیریتی دیگر از صفحهٔ ورود انجام نمی‌شود؛ مالک با ورود تلگرامی واقعی به‌طور خودکار دسترسی می‌گیرد.', 'The admin center opens only for the club owner — the user whose Telegram ID the server verified against ADMIN_ID. No more admin sign-in form: the owner gets access automatically via real Telegram sign-in.')}
          </p>
          <button onClick={goBack} className="btn-dark mt-5 h-12 w-full rounded-full text-[14px] font-bold">
            {t('بازگشت', 'Back')}
          </button>
        </div>
      </div>
    );
  }

  /* ————— دسترسی لغو شده: حساب مدیریتی این دستگاه دیگر در پنل مالک وجود ندارد ————— */
  if (!app.adminRole) {
    return (
      <div className="grid h-full place-items-center px-8">
        <div className="glass w-full max-w-[320px] rounded-[30px] p-7 text-center">
          <span className="mx-auto grid h-16 w-16 place-items-center rounded-3xl bg-amber-400/15 text-amber-200 ring-1 ring-amber-300/30">
            <ShieldAlert size={30} />
          </span>
          <h1 className="mt-4 text-[20px] font-extrabold">{t('دسترسی شما لغو شده', 'Your access was revoked')}</h1>
          <p className="mt-2 text-[13px] leading-relaxed text-white/55">
            {t('حساب مدیریتی این دستگاه از پنل «اعطای ادمینی» حذف شده است. از مالک کلاب بخواهید دسترسی را دوباره اعطا کند.', 'The admin account of this device was removed from the grant panel. Ask the club owner to grant access again.')}
          </p>
          <button onClick={app.signOutAdmin} className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-rose-500/15 text-[13.5px] font-bold text-rose-200 ring-1 ring-rose-400/40 transition active:scale-95">
            <Ban size={15} /> {t('خروج از حساب مدیر', 'Leave admin account')}
          </button>
          <button onClick={goBack} className="btn-dark mt-2.5 h-12 w-full rounded-full text-[14px] font-bold">
            {t('بازگشت', 'Back')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full overflow-hidden">
      <div
        className="absolute inset-x-0 top-0 z-[1] flex items-center gap-3 px-4"
        style={{ paddingTop: framed ? 52 : 'calc(env(safe-area-inset-top) + 12px)' }}
      >
        <IconBtn onClick={goBack} label="Back">
          <ArrowLeft size={18} className="rtl:-scale-x-100" />
        </IconBtn>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-[17px] font-bold">{t('مرکز مدیریت کلاب', 'Club admin center')}</span>
            <VerifiedTick size={16} />
          </div>
          <div className="flex items-center gap-1.5 truncate text-[12px] text-white/50">
            <span className="text-white/40">{t('سطح دسترسی:', 'Access level:')}</span>
            <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10.5px] font-bold ring-1 ${ROLE_CHIP[app.adminRole]}`}>{ROLE_LABEL[app.adminRole]}</span>
          </div>
        </div>
      </div>
      <div className="absolute inset-0 z-[2]" style={{ paddingTop: framed ? 108 : 'calc(env(safe-area-inset-top) + 66px)' }}>
        <AdminPanel
          open={open}
          onClose={goBack}
          admin={app.admin}
          onChange={app.updateAdmin}
          myRole={app.adminRole}
          myName={app.myAdminName}
          onChargeLocal={(playerName, amount) => {
            /* v38: کسر دستی هم پشتیبانی می‌شود — مبلغ منفی با کف صفر */
            app.updateClub((c) => ({ ...c, coins: Math.max(0, c.coins + amount) }));
            app.showToast(`${playerName}: ${amount >= 0 ? "+" : "−"}${Math.abs(amount)} MG`);
          }}
          /* v38: هر پیام ادمین به‌صورت نوتیف واقعی به صندوق بازیکن می‌رود */
          onBroadcastNotif={(title, body) => {
            app.pushNotif({ icon: 'check', title: { fa: title, en: title }, body: { fa: body, en: body } });
          }}
          onOpenTreasureTest={() => {
            app.setTreasureTest(true);
            app.open('treasure');
          }}
          tour={app.tour}
          onChangeTour={app.setTour}
          onAwardLocal={(playerName, gold, itemIds, health) => {
            app.updateClub((c) => ({ ...c, coins: c.coins + gold }));
            if (itemIds.length > 0) {
              app.updateCosmetics((prev) => ({ ...prev, owned: [...new Set([...prev.owned, ...itemIds])] }));
            }
            /* v35: انرژی سلامت صندوقچه — فقط وقتی هدفِ اهداء بازیکن همین دستگاه است */
            const local = app.name.trim();
            if (health > 0 && (!playerName || playerName === local)) {
              app.grantHealth(health);
            }
            app.showToast(`${playerName}: ${t('اهداء شد', 'awarded')} ${fmtShort(gold, itemIds)}${health > 0 ? (gold > 0 || itemIds.length ? ' + ' : '') + `${health} ⚡` : ''}`);
          }}
          onGrantLocal={(target, amount) => {
            /* v35: اهدای سلامت — اگر هدف بازیکن همین دستگاه است، موجودی واقعی به‌روز می‌شود */
            const local = app.name.trim();
            if (!target || target === local) {
              app.grantHealth(amount);
              app.showToast(`${target || local}: +${amount} ${t('انرژی سلامت ⚡', 'health energy ⚡')}`);
            }
          }}
          onGrantXpLocal={(playerName, amount) => {
            /* v40: اهدای XP از مدیریت — XP واقعی بازیکن همین دستگاه بالا می‌رود و لول/نشان ارتقا می‌گیرد */
            const gain = Math.max(0, Math.round(amount));
            app.updateClub((c) => ({ ...c, xp: c.xp + gain }));
            app.showToast(`${playerName}: +${gain} XP ⚡`);
          }}
          playerName={app.name.trim()}
          fame={app.fame}
          bans={app.bans}
          setBans={app.setBans}
        />
      </div>
    </div>
  );
}

const fmtShort = (gold: number, itemIds: string[]): string => {
  const items = itemIds.map((id) => itemById(id)?.name ?? '').filter(Boolean).join(' + ');
  return `${gold > 0 ? `${gold} MG` : ''}${items ? (gold > 0 ? ' + ' : '') + items : ''}` || '—';
};
