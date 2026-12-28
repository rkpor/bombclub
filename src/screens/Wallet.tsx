import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowDownLeft, ArrowLeft, ArrowUpRight, Bot, Eye, EyeOff, Gift, ShieldCheck, ShoppingBag, Trophy, Wallet as WalletIcon, type LucideIcon } from 'lucide-react';
import { useApp } from '@/lib/store';
import { useLang } from '@/lib/i18n';
import { IMG } from '@/lib/assets';
import { api, apiState } from '@/lib/api'; /* v95: ثبت رسید روی سرور — گلد فقط با تأیید ادمین */
import type { Tx } from '@/lib/data';
import { WalletModal } from '@/components/ClubModals';
import { Pay3DButton, Pay3DMedal } from '@/components/Pay3D';
import { bombToToman, BOMB_CHIPS, type Rates } from '@/game/currency';
import { fmtMG, fmtNum } from '@/game/format';
import { fakeTxHash, levelOf, type DepositRecord } from '@/game/club';
import { sfx } from '@/game/sound'; /* v62: صدا */
import { adminLog, type AdminTx } from '@/game/admin';
import { recordEvent } from '@/game/events';
import { cn } from '@/utils/cn';

/**
 * کیف پول — از نسخهٔ ۲۹ داخل پروفایل است (تب «کیف پول»)،
 * جایگزینش در نوار پایین «باشگاه آنلاین» شد.
 */
export function WalletTab() {
  const app = useApp();
  const { t, num, ago, digits, isFa } = useLang();
  /* v62: مخفی بودن موجودی بین باز و بسته شدن اپ هم می‌ماند */
  const [hidden, setHidden] = useState(() => {
    try { return localStorage.getItem('bombclub-wallet-hidden') === '1'; } catch { return false; }
  });
  const [topUp, setTopUp] = useState(false);
  const toggleHidden = () => {
    setHidden((h) => {
      try { localStorage.setItem('bombclub-wallet-hidden', h ? '0' : '1'); } catch { /* حافظهٔ مسدود — اشکالی ندارد */ }
      return !h;
    });
    sfx.click();
  };

  const level = levelOf(app.club.xp);
  const depositFlow = (_mg: number) => {
    /* the real, admin-approved flow lives in the rich wallet modal */
    setTopUp(true);
  };

  const onDeposit = (rec: DepositRecord) => {
    /* ————— v95: حفرهٔ گلد بسته شد — هیچ سکه‌ای بدون تأیید ادمین اضافه نمی‌شود —————
       · حالت زندهٔ سرور: رسید فقط ثبت می‌شود (pending)؛ تنها تأیید ادمین روی سرور سکه اضافه می‌کند
       · حالت آفلاین: فقط اگر مدیر «تأیید خودکار تراکنش» را روشن کرده باشد بلافاصله اعمال می‌شود؛
         وگرنه درخواست pending در صندوق مدیریت می‌نشیند و با تأیید همان‌جا اعمال می‌شود */
    const kindLabel = rec.currency === 'CARD' ? 'شارژ کیف پول — کارت‌به‌کارت' : 'شارژ کیف پول — ترون TRX';
    if (app.live && apiState.token) {
      api.walletDeposit({ currency: rec.currency, payAmount: rec.payAmount, coins: rec.coinsAdded, ref: rec.txHash })
        .then((r) => {
          app.updateClub((c) => ({
            ...c,
            deposits: [{ ...rec, id: r.deposit.id, status: 'pending' as const }, ...c.deposits].slice(0, 12),
          }));
          app.setEvents(recordEvent(app.events, {
            kind: 'deposit',
            label: kindLabel,
            detail: `${fmtMG(rec.coinsAdded)} بمب گلد — در انتظار تأیید مدیریت`,
            gold: 0,
          }));
          app.pushNotif({
            icon: 'wallet',
            title: { fa: 'درخواست شارژ ثبت شد', en: 'Top-up request submitted' },
            body: {
              fa: `درخواست ${rec.currency === 'CARD' ? 'شارژ کارت‌به‌کارت' : 'شارژ ترون (TRX)'} به ${fmtMG(rec.coinsAdded)} بمب گلد روی سرور ثبت شد و در صندوق مدیریت است — پس از تأیید ادمین، بمب گلد به حساب شما اضافه می‌شود.`,
              en: `Your ${rec.currency === 'CARD' ? 'card-to-card' : 'TRON (TRX)'} top-up for ${fmtMG(rec.coinsAdded)} BombGold was submitted to the server — gold is credited only after the admin approves it.`,
            },
          });
          app.showToast('رسید ثبت شد — پس از تأیید مدیریت بمب گلد اضافه می‌شود');
        })
        .catch(() => {
          app.showToast('ثبت رسید روی سرور ناموفق بود — اتصال را چک کنید و دوباره تلاش کنید', 'error');
        });
      return;
    }
    /* ————— مسیر آفلاین (بدون سرور) ————— */
    const auto = app.admin.settings.autoApproveTx;
    const nm = app.name.trim() || 'شما';
    const recLocal: DepositRecord = { ...rec, status: auto ? 'approved' : 'pending' };
    app.updateClub((c) => ({
      ...c,
      coins: auto ? c.coins + rec.coinsAdded : c.coins,
      xp: auto ? c.xp + 80 : c.xp,
      deposits: [recLocal, ...c.deposits].slice(0, 12),
    }));
    app.setEvents(recordEvent(app.events, {
      kind: 'deposit',
      label: kindLabel,
      detail: auto ? `${fmtMG(rec.coinsAdded)} بمب گلد` : `${fmtMG(rec.coinsAdded)} بمب گلد — در انتظار تأیید مدیریت`,
      gold: auto ? rec.coinsAdded : 0,
    }));
    const tx: AdminTx = {
      id: `tx-${Date.now()}`,
      player: nm,
      currency: rec.currency,
      payAmount: rec.payAmount,
      coins: rec.coinsAdded,
      status: auto ? 'approved' : 'pending',
      ts: rec.ts,
      hash: rec.txHash || fakeTxHash(),
    };
    app.updateAdmin(
      adminLog(
        {
          ...app.admin,
          txs: [tx, ...app.admin.txs],
          players: auto
            ? app.admin.players.some((p) => p.name === nm)
              ? app.admin.players.map((p) => (p.name === nm ? { ...p, coins: p.coins + rec.coinsAdded } : p))
              : [
                  {
                    id: `u-local-${Date.now()}`,
                    name: nm,
                    level: level.level,
                    xp: app.club.xp,
                    coins: app.club.coins + rec.coinsAdded,
                    wins: 0,
                    losses: 0,
                    status: 'active',
                    lastSeen: Date.now(),
                    joined: Date.now(),
                    vip: false,
                  },
                  ...app.admin.players,
                ]
            : app.admin.players,
        },
        'wallet',
        `درخواست شارژ ${rec.currency === 'CARD' ? `${fmtNum(rec.payAmount)} تومان کارت‌به‌کارت` : `${rec.payAmount} TRX`} از ${nm} (${fmtNum(rec.coinsAdded)} بمب گلد)${auto ? ' — تأیید خودکار' : ''}`,
      ),
    );
    /* v38: هر شارژ کاربر = نوتیف واقعی — تأیید خودکار یا ثبت درخواست pending */
    app.pushNotif({
      icon: 'wallet',
      title: {
        fa: auto ? 'شارژ شما تأیید شد' : 'درخواست شارژ ثبت شد',
        en: auto ? 'Top-up approved' : 'Top-up request submitted',
      },
      body: {
        fa: auto
          ? `${fmtMG(rec.coinsAdded)} بمب گلد بابت ${rec.currency === 'CARD' ? 'شارژ کارت‌به‌کارت' : 'شارژ ترون (TRX)'} شما تأیید و به حساب اضافه شد.`
          : `درخواست ${rec.currency === 'CARD' ? 'شارژ کارت‌به‌کارت' : 'شارژ ترون (TRX)'} به ${fmtMG(rec.coinsAdded)} بمب گلد ثبت شد — تا تأیید مدیریت، بمب گلدی به حساب اضافه نمی‌شود و نتیجه از همین‌جا اطلاع داده می‌شود.`,
        en: auto
          ? `${fmtMG(rec.coinsAdded)} BombGold for your ${rec.currency === 'CARD' ? 'card-to-card' : 'TRON (TRX)'} top-up was approved and added to your account.`
          : `Your ${rec.currency === 'CARD' ? 'card-to-card' : 'TRON (TRX)'} top-up request for ${fmtMG(rec.coinsAdded)} BombGold was submitted — no gold is credited until the admin approves it.`,
      },
    });
  };

  const txMeta: Record<Tx['type'], { icon: LucideIcon; label: string; cls: string; sign: string }> = {
    deposit: { icon: ArrowDownLeft, label: t('شارژ', 'Deposit'), cls: 'bg-emerald-500/15 text-emerald-300', sign: '+' },
    withdraw: { icon: ArrowUpRight, label: t('خرید/هزینه', 'Spend'), cls: 'bg-orange-500/15 text-orange-300', sign: '−' },
    win: { icon: Trophy, label: t('برد', 'Win'), cls: 'bg-amber-500/15 text-amber-300', sign: '+' },
    bonus: { icon: Gift, label: t('جایزه', 'Bonus'), cls: 'bg-violet-500/15 text-violet-300', sign: '+' },
  };

  const rates: Rates = {
    bombGoldToman: app.admin.settings.bombGoldToman,
    trxToman: app.admin.settings.trxToman,
  } as Rates;

  return (
    <div className="relative">
      {/* balance card */}
        <div
          className="wallet-balance-card relative overflow-hidden rounded-[30px] border border-white/10 p-5 shadow-[0_24px_50px_-24px_rgba(99,102,241,.85)]"
          style={{ background: 'radial-gradient(120% 130% at 100% 0%, rgba(168,85,247,.55) 0%, transparent 50%), radial-gradient(100% 120% at 0% 100%, rgba(59,130,246,.45) 0%, transparent 55%), linear-gradient(135deg,#1e1b4b,#100e26)' }}
        >
          <div className="pointer-events-none absolute -bottom-16 -end-10 h-48 w-48 rounded-full border border-white/10" />
          <div className="pointer-events-none absolute -bottom-8 -end-2 h-32 w-32 rounded-full border border-white/10" />
          <img src={IMG.deposit} alt="" className="animate-float pointer-events-none absolute -bottom-3 end-1 h-[120px] w-[120px] rounded-full object-cover [mask-image:radial-gradient(circle,black_52%,transparent_70%)]" />
          <div className="relative flex items-center gap-2 text-[13px] text-white/65">
            {t('بمب گلد شما', 'Your BombGold')}
            <button onClick={toggleHidden} aria-label="toggle balance" className="text-white/60 hover:text-white">
              {hidden ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
            {/* v37: مدال سه‌بعدی کارت بانکی — همان هویت کادر شارژ */}
            <span className="wallet-balance-medal" aria-hidden>
              <Pay3DMedal sm tone="violet" />
            </span>
          </div>
          <div className="relative mt-1 flex items-baseline gap-2">
            <span className="text-[36px] font-black tabular-nums" dir="ltr" data-testid="wallet-balance">
              {hidden ? '••••••' : fmtMG(app.balance)}
            </span>
            <span className="text-[13px] font-bold text-amber-300">MG</span>
          </div>
          <div className="relative mt-1 text-[12px] text-white/55" dir="ltr">
            ≈ {hidden ? '•••' : fmtNum(bombToToman(app.balance))} {t('تومان', 'Toman')}
          </div>
          <div className="relative mt-4 flex gap-2">
            <div className="rounded-2xl bg-black/25 px-3 py-2 backdrop-blur">
              <div className="text-[10.5px] text-white/50">{t('سطح کلاب', 'Club level')}</div>
              <div className="text-[14px] font-bold tabular-nums text-violet-200">
                {digits(level.level)} · {level.rank}
              </div>
            </div>
            <div className="rounded-2xl bg-black/25 px-3 py-2 backdrop-blur">
              <div className="text-[10.5px] text-white/50">{t('امتیاز تجربه', 'XP')}</div>
              <div className="text-[14px] font-bold tabular-nums">{num(app.club.xp)}</div>
            </div>
          </div>
        </div>

        {/* top-up */}
        <div className="glass mt-4 rounded-[24px] p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-[15px] font-bold">
              <WalletIcon size={17} className="text-amber-300" />
              {t('شارژ کیف پول', 'Top up')}
            </div>
            <span className="text-[11.5px] text-white/45">1 MG = {fmtNum(app.admin.settings.bombGoldToman)} {t('تومان', 'Toman')}</span>
          </div>
          <div className="mt-3 flex gap-1.5">
            {BOMB_CHIPS.map((p) => (
              <button key={p} onClick={() => depositFlow(p)} className="mg-chip h-9 flex-1 rounded-full bg-white/[0.06] text-[12px] font-semibold text-white/85 transition active:scale-95" dir="ltr">
                {digits(p)} MG
              </button>
            ))}
          </div>
          {/* v37: دکمهٔ سه‌بعدی پرداخت — کارت‌به‌کارت / ترون */}
          <Pay3DButton
            className="wallet-pay3d"
            label={t('پرداخت با کارت‌به‌کارت یا تتر', 'Pay by card or USDT')}
            sub={t('کارت‌به‌کارت تومانی یا ترون TRX · تأیید در پنل مدیریت', 'Toman card-to-card or TRON TRX · admin-approved')}
            onClick={() => setTopUp(true)}
          />
          <div className="mt-2.5 flex items-center justify-center gap-1.5 text-[11.5px] text-white/40">
            <ShieldCheck size={13} className="text-emerald-400" />
            {t('تأیید تراکنش در مرکز مدیریت کلاب', 'Transactions are approved in the club admin center')}
          </div>
        </div>

        {/* store shortcut — spending starts here (فروشگاه) */}
        <button onClick={() => app.open('store')} className="glass mt-3 flex w-full items-center gap-3 rounded-[24px] p-4 text-start transition active:scale-[0.98]">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-fuchsia-500 to-violet-600">
            <ShoppingBag size={20} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[14.5px] font-bold">{t('فروشگاه BombClub', 'BombClub store')}</span>
            <span className="mt-0.5 block text-[12px] text-white/55">{t('میزهای کارتی، زمینه، مهر نرد و تاس سه‌بعدی با بمب گلد', 'Card tables, backgrounds, backgammon checkers & 3D dice in BombGold')}</span>
          </span>
          <ArrowLeft size={16} className="shrink-0 text-white/40 rtl:-scale-x-100" />
        </button>

        {/* history */}
        <div className="mb-2.5 mt-6 flex items-center justify-between">
          <div className="text-[15px] font-bold">{t('تراکنش‌های اخیر', 'Recent transactions')}</div>
          {/* v62: شمارندهٔ تراکنش‌های ثبت‌شده */}
          {app.transactions.length > 0 && (
            <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] font-black text-white/50 ring-1 ring-white/10 tabular-nums" dir="ltr">
              {digits(String(app.transactions.length))}
            </span>
          )}
        </div>
        <div className="glass-lite divide-y divide-white/[0.06] rounded-[24px] px-3">
          {app.transactions.length === 0 && <div className="py-6 text-center text-[13px] text-white/40">{t('هنوز تراکنشی ثبت نشده', 'No transactions yet')}</div>}
          {app.transactions.slice(0, 8).map((tx) => {
            const meta = txMeta[tx.type];
            return (
              <motion.div layout key={tx.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="tx-row flex items-center gap-3 py-3">
                <span className={cn('tx-ico grid h-10 w-10 shrink-0 place-items-center rounded-2xl', meta.cls)}>
                  <meta.icon size={18} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13.5px] font-semibold">
                    {meta.label} · <span className="font-normal text-white/60">{isFa ? tx.method.fa : tx.method.en}</span>
                  </div>
                  <div className="text-[11.5px] text-white/40">{ago(tx.date)}</div>
                </div>
                <div className="text-end">
                  <div className={cn('text-[13.5px] font-bold tabular-nums', tx.type === 'withdraw' ? 'text-orange-300' : 'text-emerald-300')} dir="ltr">
                    {meta.sign}
                    {fmtMG(tx.amount)}
                  </div>
                  <div className="text-[10.5px] text-white/40">MG</div>
                </div>
              </motion.div>
            );
          })}
        </div>

        <div className="mt-4 flex items-center gap-2 rounded-[20px] border border-white/[0.07] bg-white/[0.03] px-4 py-3 text-[12.5px] text-white/55">
          <Bot size={16} className="shrink-0 text-emerald-300" />
          {t('هر برد آفلاین ۰.۰۱ بمب گلد جایزه دارد و صندوق‌های مسیر گنجینه هم بمب گلد می‌دهند', 'Each offline win pays 0.01 MG and the daily treasure chests grant BombGold too')}
        </div>

      {topUp && (
        <WalletModal
          coins={app.balance}
          deposits={app.club.deposits}
          rates={rates}
          minDepositToman={app.admin.settings.minDepositToman}
          cardInfo={{
            number: app.admin.settings.cardNumber,
            holder: app.admin.settings.cardHolder,
            bank: app.admin.settings.cardBank,
          }}
          trxAddress={app.admin.settings.trxAddress}
          onClose={() => setTopUp(false)}
          onDeposit={onDeposit}
        />
      )}
    </div>
  );
}
