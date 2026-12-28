/* ————————————————— BombGold currency engine —————————————————
   The in-game currency is «BombGold / بمب گلد».
   Official peg (editable from the admin panel):
     1 BombGold = 25,000 Toman
   Top-up methods (ONLY these two, per club policy):
     · کارت به کارت تومانی  (Iranian bank card, admin-managed card number)
     · ترون TRX             (Tron Mainnet, 1 TRX ≈ 84,000 Toman)
—————————————————————————————————————————————— */

export interface Rates {
  /** price of 1 BombGold in Toman */
  bombGoldToman: number;
  /** price of 1 TRX in Toman */
  trxToman: number;
}

export const DEFAULT_RATES: Rates = {
  bombGoldToman: 25000,
  trxToman: 84000,
};

/** Live rates, synced from the admin panel settings on every App render. */
let live: Rates = { ...DEFAULT_RATES };

export function syncRates(r: Partial<Rates>) {
  live = {
    bombGoldToman: r.bombGoldToman && r.bombGoldToman > 0 ? r.bombGoldToman : DEFAULT_RATES.bombGoldToman,
    trxToman: r.trxToman && r.trxToman > 0 ? r.trxToman : DEFAULT_RATES.trxToman,
  };
}

export const getRates = (): Rates => live;

export const CURRENCY_FA = "بمب گلد";

/* ————— converters (all round sensibly) ————— */

export const bombToToman = (mg: number): number => Math.round(mg * live.bombGoldToman);

/** BombGold credited for a Toman payment */
export const tomanToBomb = (toman: number): number => Math.max(0, Math.floor(toman / live.bombGoldToman));

/** TRX needed for a Toman amount (1 decimal) */
export const tomanToTrx = (toman: number): number => Math.round((toman / live.trxToman) * 10) / 10;

/** Toman value of a TRX amount */
export const trxToToman = (trx: number): number => Math.round(trx * live.trxToman);

/** BombGold credited for a TRX deposit */
export const trxToBomb = (trx: number): number => tomanToBomb(trxToToman(trx));

/* ————— formatting helpers ————— */

/** 1250000 → «1,250,000 تومان» (latin digits for consistency with the rest of the UI) */
export function fmtToman(toman: number): string {
  return `${Math.round(toman).toLocaleString("en-US")} تومان`;
}

export function fmtTrx(trx: number): string {
  const v = Math.round(trx * 10) / 10;
  return `${v >= 100 ? v.toFixed(0) : v.toFixed(1)} TRX`;
}

/** Suggested BombGold amounts for the top-up calculator chips (3.5 MG = ارزان‌ترین قلم فروشگاه). */
export const BOMB_CHIPS = [5, 15, 35, 70, 120, 250];
