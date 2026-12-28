/**
 * v82 — فروشگاه ویژهٔ ViP — فقط و فقط دارندهٔ اکانت ViP
 * ─────────────────────────────────────────────
 * درخواست کاربر: «یک شاپ ویژهٔ افراد VIP … فقط کاربری که این اکانت رو داره
 * امکان دیدن فروشگاهشو داره و خریدش جداست؛ ادمین می‌تونه باز/بسته کنه».
 * · ورود به این شیت فقط با اکانت ViP (از فروشگاه اصلی) باز می‌شود
 * · هر قلم با کلید جداگانهٔ پنل مدیریت (settings.vipShopItemOff) باز/بسته می‌شود
 * · کل خرید هم با settings.vipShopOpen گیت می‌شود
 * · خرید از همین‌جا مستقیم به buyVipx در ClubOverlays می‌رود (اعتبار + لاگ + نوتیف)
 */
import { X } from "lucide-react";
import { Sheet } from "@/ui/kit";
import { useLang } from "@/lib/i18n";
import { cn } from "@/utils/cn";
import { sfx } from "@/game/sound";
import { VIPX_ITEMS } from "@/game/store";
import { tuneBool } from "@/lib/tune"; /* v82 */
import { fmtMG } from "@/game/format";

export function VipShopSheet({
  open,
  owned,
  coins,
  shopOpen,
  itemOff,
  onClose,
  onBuy,
}: {
  open: boolean;
  owned: string[];
  coins: number;
  /** کلید کل خرید ViP از پنل مدیریت */
  shopOpen: boolean;
  /** کلید باز/بستهٔ هر قلم از پنل مدیریت */
  itemOff: Record<string, boolean>;
  onClose: () => void;
  onBuy: (id: string, price: number, name: string) => void;
}) {
  const { t } = useLang();

  const buy = (id: string, price: number, name: string, closed: boolean) => {
    if (closed) {
      sfx.illegal();
      return;
    }
    sfx.click();
    onBuy(id, price, name);
  };

  return (
    <Sheet open={open} onClose={onClose} className="vipshop-sheet">
      <div className="relative px-5 pt-3">
        <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-white/25" />
        <div className="flex items-center gap-3">
          <span className="vipshop-gem grid h-12 w-12 shrink-0 place-items-center rounded-[18px] text-[22px]">♛</span>
          <div className="min-w-0 flex-1">
            <h2 className="text-[20px] font-black leading-tight">{t("فروشگاه ویژهٔ ViP", "Exclusive ViP Shop")}</h2>
            <p className="text-[11.5px] text-white/55">
              {t("مخصوص اعضای ViP — این فروشگاه فقط با اکانت ویژه دیده و خریداری می‌شود", "For ViP members only — visible and purchasable only with a ViP account")}
            </p>
          </div>
          <button
            onClick={() => { sfx.click(); onClose(); }}
            aria-label={t("بستن", "Close")}
            className="glass-lite grid h-9 w-9 shrink-0 place-items-center rounded-full transition active:scale-90"
          >
            <X size={16} />
          </button>
        </div>

        {tuneBool("vipShopHero", true) && (
          <div className="vipshop-hero mt-3 flex items-center gap-2 rounded-2xl border border-amber-300/25 bg-amber-400/[0.08] px-3.5 py-2.5 text-[11.5px] font-bold text-amber-100/90" data-testid="vip-shop-hero">
            <span aria-hidden>✦</span>
            {t("اقلام این فروشگاه فقط و فقط برای اعضای ViP ساخته شده — خرید مستقیم و جدا از حساب اصلی", "These items are crafted exclusively for ViP members — direct, separate purchases")}
          </div>
        )}

        <div className="vipshop-balance mt-3 flex items-center justify-between rounded-2xl px-4 py-2.5">
          <span className="text-[12px] font-bold text-white/70">{t("موجودی شما", "Your balance")}</span>
          <span className="text-[14px] font-black text-amber-200 tabular-nums" dir="ltr">{fmtMG(coins)} {t("بمب گلد", "MG")}</span>
        </div>

        {!shopOpen && (
          <div className="mt-3 rounded-2xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-[12px] font-bold text-rose-100" data-testid="vip-shop-closed">
            {t("خرید فروشگاه ویژهٔ ViP فعلاً توسط مدیریت کلاب بسته شده است.", "ViP shop purchases are currently closed by club management.")}
          </div>
        )}
      </div>

      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-5 pb-8 pt-1">
        <div className="mt-3 space-y-2.5">
          {VIPX_ITEMS.map((item) => {
            const closed = !shopOpen || !!itemOff[item.id];
            const has = owned.includes(item.id);
            const poor = coins < item.price;
            return (
              <div
                key={item.id}
                data-testid={`vipx-${item.id}`}
                className={cn(
                  "vipshop-item rounded-[22px] border px-3.5 py-3",
                  closed && "opacity-60",
                  has && "vipshop-owned",
                )}
              >
                <div className="flex items-center gap-3">
                  <span className="vipshop-swatch h-11 w-11 shrink-0 rounded-[14px]" style={{ background: `linear-gradient(150deg, ${item.swatch[0]}, ${item.swatch[1]})` }} />
                  <div className="min-w-0 flex-1">
                    <b className="block text-[13.5px] font-black leading-snug">{item.name}</b>
                    <small className="mt-0.5 block text-[10.5px] leading-relaxed text-white/50">{item.desc}</small>
                  </div>
                </div>
                <div className="mt-2.5 flex items-center justify-between gap-2">
                  {tuneBool("vipPriceTag", true) && (
                    <span className="rounded-full bg-black/40 px-2.5 py-1 text-[11px] font-black text-amber-200 tabular-nums" dir="ltr">
                      {fmtMG(item.price)} {t("بمب گلد", "MG")}
                    </span>
                  )}
                  {has ? (
                    <span className="rounded-full bg-emerald-500/20 px-3.5 py-1.5 text-[11.5px] font-black text-emerald-300">{t("خریداری شد ✓", "Owned ✓")}</span>
                  ) : (
                    <button
                      type="button"
                      data-testid={`vipx-buy-${item.id}`}
                      disabled={closed}
                      onClick={() => buy(item.id, item.price, item.name, closed)}
                      className={cn(
                        "rounded-full px-4 py-1.5 text-[12px] font-black transition active:scale-95",
                        closed
                          ? "bg-white/10 text-white/40"
                          : poor
                            ? "bg-white/10 text-white/45"
                            : "vipshop-buy",
                      )}
                    >
                      {closed
                        ? t("بسته", "Closed")
                        : poor
                          ? t("بمب گلد کم است", "Need BombGold")
                          : t("خرید ویژه", "Buy")}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <p className="mt-3.5 rounded-2xl border border-amber-300/20 bg-amber-400/[0.07] px-3.5 py-2.5 text-[10.5px] leading-relaxed text-amber-100/80">
          {t(
            "اقلام این فروشگاه فقط و فقط برای اعضای ViP است و خریدش از حساب اصلی شما جداگانه ثبت می‌شود. مدیریت کلاب می‌تواند هر قلم یا کل فروشگاه را باز و بسته کند.",
            "These items are exclusively for ViP members; purchases are recorded separately from your main account. Club management can open or close any item — or the whole shop.",
          )}
        </p>
      </div>
    </Sheet>
  );
}
