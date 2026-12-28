import { useEffect, useMemo, useRef, useState } from "react";
import {
  CARD_INFO_FALLBACK,
  ChestRevealData,
  coinsToToman,
  coinsToTrx,
  DepositRecord,
  fakeTxHash,
  GOLD_TICKET_PRICE,
  BOMB_PACKS,
  PayMethod,
  TRX_FALLBACK,
  TREASURE_CHESTS,
  TreasureChest,
  TreasureState,
  treasureResetMs,
  TREASURE_MAX,
} from "../game/club";
import {
  fmtToman,
  fmtTrx,
  bombToToman,
  Rates,
  tomanToBomb,
  tomanToTrx,
  trxToToman,
} from "../game/currency";
import { itemById, StoreItem } from "../game/store";
import { fmtDate, fmtMG, fmtNum } from "../game/format";
import { sfx } from "../game/sound";
import { I } from "./icons";
import { Pay3DCardArt, Pay3DMedal } from "./Pay3D";

/* v37: فرمت شمارهٔ کارت به گروه‌های چهارتایی برای کارت سه‌بعدی */
const fmtCardNum = (n: string) => n.replace(/\D/g, "").replace(/(\d{4})(?=\d)/g, "$1 ");
/* v37: نمایش کوتاه آدرس ترون روی کارت سه‌بعدی */
const shortAddr = (a: string) => (a.length > 16 ? `${a.slice(0, 8)}···${a.slice(-6)}` : a);

/* the 3D chest-opening ceremony renderer (user-supplied canvas model) */
import { Chest3DHandle, mountChest3D } from "./chest3d";

/* ————————————————— Top-Up Wallet · Toman card-to-card + TRX only ————————————————— */

/** Deterministic crisp decorative QR matrix SVG for a deposit address. */
function MiniQrSvg({ seed }: { seed: string }) {
  const cells: Array<[number, number]> = [];
  const size = 15;
  const isFinder = (r: number, c: number) =>
    (r < 4 && c < 4) || (r < 4 && c >= size - 4) || (r >= size - 4 && c < 4);

  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) hash = Math.imul(hash ^ seed.charCodeAt(i), 16777619);

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (isFinder(r, c)) continue;
      hash = Math.imul(hash ^ (r * 31 + c * 17), 16777619);
      if ((hash >>> 0) % 100 < 48) cells.push([c, r]);
    }
  }

  return (
    <svg viewBox="0 0 17 17" className="qr-svg" aria-label="کد QR کیف پول">
      <rect width="17" height="17" rx="1.2" fill="#fffdf7" />
      {[
        [1, 1],
        [12, 1],
        [1, 12],
      ].map(([x, y], i) => (
        <g key={i}>
          <rect x={x} y={y} width="4" height="4" fill="#1b1410" />
          <rect x={x + 0.7} y={y + 0.7} width="2.6" height="2.6" fill="#fffdf7" />
          <rect x={x + 1.3} y={y + 1.3} width="1.4" height="1.4" fill="#1b1410" />
        </g>
      ))}
      {cells.map(([c, r], i) => (
        <rect key={i} x={c + 1} y={r + 1} width="0.92" height="0.92" fill="#1b1410" />
      ))}
    </svg>
  );
}

type CalcUnit = "bomb" | "toman" | "trx";

const CALC_UNITS: Array<{ id: CalcUnit; label: string; hint: string }> = [
  { id: "bomb", label: "بمب گلد", hint: "مثلاً 120" },
  { id: "toman", label: "تومان", hint: "مثلاً 3000000" },
  { id: "trx", label: "ترون TRX", hint: "مثلاً 36" },
];

/** a short C2C tracking code, e.g. C2C-8F3K2Q */
const c2cCode = (): string => {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 6; i++) s += abc[Math.floor(Math.random() * abc.length)];
  return `C2C-${s}`;
};

export function WalletModal({
  coins,
  deposits,
  rates,
  minDepositToman,
  cardInfo,
  trxAddress,
  onClose,
  onDeposit,
}: {
  coins: number;
  deposits: DepositRecord[];
  rates: Rates;
  /** minimum top-up in Toman (card-to-card) */
  minDepositToman: number;
  cardInfo: { number: string; holder: string; bank: string };
  trxAddress: string;
  onClose: () => void;
  onDeposit: (rec: DepositRecord) => void;
}) {
  const [method, setMethod] = useState<PayMethod>("CARD");
  const [unit, setUnit] = useState<CalcUnit>("bomb");
  const [amount, setAmount] = useState("120");
  /** bonus BombGold granted on top of the entered amount when a pack is selected */
  const [bonusMg, setBonusMg] = useState(0);
  const [copied, setCopied] = useState("");
  const [stage, setStage] = useState<"idle" | "checking" | "done">("idle");
  const [lastAdded, setLastAdded] = useState<DepositRecord | null>(null);
  const [refCode, setRefCode] = useState("");
  const timerRef = useRef<number>(0);

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  const amtNum = Number(amount.replace(/[^\d.]/g, "")) || 0;
  const validAmount = amtNum > 0;

  /* ————— the auto calculator: entered unit → everything else ————— */
  const calc = useMemo(() => {
    if (!validAmount) return { toman: 0, trx: 0, bomb: 0 };
    const toman =
      unit === "bomb" ? bombToToman(amtNum)
        : unit === "toman" ? Math.round(amtNum)
          : trxToToman(amtNum);
    return { toman, trx: tomanToTrx(toman), bomb: tomanToBomb(toman) };
  }, [unit, amtNum, validAmount, rates]); // eslint-disable-line react-hooks/exhaustive-deps

  const packs = useMemo(
    () => BOMB_PACKS.map((p) => ({ ...p, bombTotal: Math.round(p.bomb * (1 + p.bonusPct / 100)) })),
    []
  );

  const minTrx = tomanToTrx(minDepositToman);
  /** gold actually credited: entered amount + pack bonus (packs only, unit=bomb) */
  const creditedMg = calc.bomb + (unit === "bomb" ? bonusMg : 0);
  const minOk = method === "CARD" ? calc.toman >= minDepositToman : calc.trx >= minTrx;
  const canConfirm = validAmount && creditedMg > 0 && minOk && stage !== "checking";

  const copy = async (key: string, text: string) => {
    sfx.click();
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      /* noop */
    }
    setCopied(key);
    window.setTimeout(() => setCopied(""), 1800);
  };

  const simulateDeposit = () => {
    if (!canConfirm) return;
    sfx.click();
    setStage("checking");
    timerRef.current = window.setTimeout(() => {
      const rec: DepositRecord = {
        id: `tx-${Date.now()}`,
        currency: method,
        payAmount: method === "TRX" ? calc.trx : calc.toman,
        coinsAdded: creditedMg,
        txHash: method === "CARD" ? c2cCode() : fakeTxHash(),
        ts: Date.now(),
      };
      setLastAdded(rec);
      setStage("done");
      sfx.handWin();
      onDeposit(rec);
    }, 1350);
  };

  return (
    <div className="overlay" onPointerDown={stage === "checking" ? undefined : onClose}>
      <div className="panel wallet-panel" onPointerDown={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
            {I.wallet}
            <span className="overline-fa">شارژ حساب BombClub · بمب گلد</span>
          </div>
          <button type="button" className="icon-btn sm" disabled={stage === "checking"} onClick={onClose} aria-label="بستن">
            {I.close}
          </button>
        </div>

        {/* Current balance summary */}
        <div className="wallet-balance-card">
          <div>
            <small>موجودی فعلی کیف پول</small>
            <div className="wb-val" dir="ltr">{fmtMG(coins)} <span>بمب گلد</span></div>
          </div>
          <div className="wb-usd">
            <span dir="rtl">{fmtToman(coinsToToman(coins))}</span>
            <span dir="ltr"> · ≈ {coinsToTrx(coins)}</span>
          </div>
        </div>

        {/* fixed gold price + the two payment channels */}
        <div className="gold-price-pill">
          <span className="gpp-main">{I.coin}<span>قیمت هر بمب گلد: <b dir="ltr">{fmtToman(rates.bombGoldToman)}</b> تومان</span></span>
          <span className="gpp-sub">شارژ فقط از دو طریق: کارت‌به‌کارت تومانی یا ترون (TRX) — روش پرداخت را انتخاب کنید</span>
        </div>

        {/* ————— payment method tabs ————— */}
        <div className="crypto-tabs">
          <button
            type="button"
            className={`crypto-tab c2c ${method === "CARD" ? "on" : ""}`}
            onClick={() => { sfx.click(); setMethod("CARD"); setStage("idle"); }}
          >
            <Pay3DMedal tone="violet" />
            <div>
              <b>کارت به کارت (تومان)</b>
              <small>واریز ریالی · رسید ثبت می‌شود</small>
            </div>
          </button>
          <button
            type="button"
            className={`crypto-tab trx ${method === "TRX" ? "on" : ""}`}
            onClick={() => { sfx.click(); setMethod("TRX"); setStage("idle"); }}
          >
            <Pay3DMedal tone="tron">{I.tron}</Pay3DMedal>
            <div>
              <b>ترون (TRX)</b>
              <small>شبکه ترون · تأیید سریع</small>
            </div>
          </button>
        </div>

        {/* ————— Auto BombGold calculator ————— */}
        <div className="calc-card">
          <div className="calc-head">{I.calc} ماشین‌حساب خودکار شارژ</div>
          <div className="calc-units units3">
            {CALC_UNITS.map((u) => (
              <button key={u.id} type="button" className={`calc-unit ${unit === u.id ? "on" : ""}`} onClick={() => { sfx.click(); setUnit(u.id); setBonusMg(0); setStage("idle"); }}>
                {u.label}
              </button>
            ))}
          </div>
          <input
            className="calc-input"
            dir="ltr"
            inputMode="decimal"
            placeholder={CALC_UNITS.find((u) => u.id === unit)?.hint}
            value={amount}
            onChange={(e) => { setAmount(e.target.value); setBonusMg(0); setStage("idle"); }}
          />

          <div className="calc-rows">
            <div className="calc-row main">
              <span>بمب گلد دریافتی{bonusMg > 0 && unit === "bomb" ? <small className="calc-bonus"> شامل بونوس بسته</small> : null}</span>
              <b dir="ltr">{fmtMG(creditedMg)} <em>BombGold</em></b>
            </div>
            <div className="calc-row"><span>معادل تومان</span><b dir="ltr">{fmtToman(calc.toman)}</b></div>
            <div className="calc-row trx"><span>{method === "TRX" ? "مبلغ قابل پرداخت" : "معادل با ترون"}</span><b dir="ltr">{calc.trx > 0 ? fmtTrx(calc.trx) : "—"}</b></div>
          </div>
          <div className="calc-rates" dir="ltr">
            1 BombGold = {fmtToman(rates.bombGoldToman)} · 1 TRX = {fmtToman(rates.trxToman)}
          </div>
        </div>

        {/* Quick BombGold packs — pay the base price, receive base + bonus gold live */}
        <div className="pack-grid">
          {packs.map((pk) => (
            <button
              key={pk.id}
              type="button"
              className="pack-card"
              onClick={() => {
                sfx.click();
                setUnit("bomb");
                setAmount(String(pk.bomb));
                setBonusMg(pk.bombTotal - pk.bomb);
                setStage("idle");
              }}
            >
              {pk.tag && <span className="pack-tag">{pk.tag}</span>}
              <b className="pack-crypto" dir="ltr">{fmtMG(pk.bomb)} MG</b>
              <span className="pack-coins" dir="ltr">دریافت +{fmtMG(pk.bombTotal)} بمب گلد</span>
              <small className="pack-price" dir="ltr">پرداخت: {fmtToman(bombToToman(pk.bomb))}</small>
              <small className="pack-price trx" dir="ltr">≈ {fmtTrx(tomanToTrx(bombToToman(pk.bomb)))}</small>
              {pk.bonusPct > 0 && <small className="pack-bonus">+{pk.bonusPct}% بونوس</small>}
            </button>
          ))}
        </div>

        {method === "CARD" ? (
          /* ————— کارت بانکی سه‌بعدی کارت‌به‌کارت (v37) ————— */
          <div className="p3-deposit c2c">
            <Pay3DCardArt
              lg
              tone="violet"
              bank={cardInfo.bank || CARD_INFO_FALLBACK.bank}
              number={fmtCardNum(cardInfo.number || CARD_INFO_FALLBACK.number)}
              holder={(cardInfo.holder || CARD_INFO_FALLBACK.holder).toUpperCase()}
              badge={<span className="p3-badge-txt">تومانی</span>}
            />
            <div className="dep-row">
              <span className="dep-info">
                <span className="dep-net">واریز کارت‌به‌کارت · رسید شما در پنل مدیریت بررسی و تأیید می‌شود</span>
                <span className="dep-min">شمارهٔ کارت مبدأ و کد پیگیری را در یادداشت واریز بنویسید</span>
              </span>
            </div>
            <button type="button" className="btn ghost sm-btn" onClick={() => copy("card", (cardInfo.number || CARD_INFO_FALLBACK.number).replace(/\D/g, ""))}>
              {I.copy} {copied === "card" ? "شماره کارت کپی شد!" : "کپی شماره کارت"}
            </button>
          </div>
        ) : (
          /* ————— کارت سه‌بعدی ترون + آدرس ولت (v37) ————— */
          <div className="p3-deposit tron">
            <Pay3DCardArt
              lg
              tone="tron"
              bank="TRON NETWORK · TRC-20"
              number={shortAddr(trxAddress || TRX_FALLBACK.address)}
              holder="USDT / TRX"
              badge={I.tron}
            />
            <div className="dep-row">
              <MiniQrSvg seed={`TRX-${trxAddress}`} />
              <div className="dep-info">
                <div className="dep-net">{TRX_FALLBACK.network}</div>
                <div className="dep-addr" dir="ltr">{trxAddress || TRX_FALLBACK.address}</div>
                <div className="dep-min">
                  پرداخت: {calc.trx > 0 ? `${fmtTrx(calc.trx)}` : "—"} · {TRX_FALLBACK.minLabel}
                </div>
              </div>
            </div>
            <button type="button" className="btn ghost sm-btn" onClick={() => copy("trx", trxAddress || TRX_FALLBACK.address)}>
              {I.copy} {copied === "trx" ? "آدرس کپی شد!" : "کپی آدرس ولت ترون"}
            </button>
          </div>
        )}

        {method === "CARD" && (
          <input
            className="calc-input ref-input"
            dir="ltr"
            placeholder="کد پیگیری/۴ رقم آخر کارت مبدأ (اختیاری)"
            value={refCode}
            onChange={(e) => setRefCode(e.target.value.slice(0, 24))}
          />
        )}

        {!minOk && validAmount && (
          <div className="admin-error">
            {method === "CARD"
              ? `حداقل شارژ کارت‌به‌کارت ${fmtToman(minDepositToman)} (≈ ${fmtMG(tomanToBomb(minDepositToman))} بمب گلد) است.`
              : `حداقل شارژ با ترون ${fmtTrx(minTrx)} (≈ ${fmtMG(tomanToBomb(minDepositToman))} بمب گلد) است.`}
          </div>
        )}

        {/* Action / Confirmation — v95: رسید فقط ثبت می‌شود؛ گلد بعد از تأیید ادمین اعمال می‌شود */}
        {stage === "done" && lastAdded ? (
          <div className="tx-success">
            <b>درخواست شارژ ثبت شد! ✓</b>
            <div>
              درخواستِ <bdi dir="ltr">+{fmtMG(lastAdded.coinsAdded)}</bdi> بمب گلد بابت{" "}
              <bdi dir="ltr">
                {lastAdded.currency === "CARD" ? `${lastAdded.payAmount.toLocaleString("en-US")} تومان` : `${lastAdded.payAmount} TRX`}
              </bdi>{" "}
              · کد پیگیری: <bdi dir="ltr">{lastAdded.txHash}</bdi>
            </div>
            <small>⏳ تا تأیید مدیریت، بمب گلدی به حساب اضافه نمی‌شود — نتیجه با اعلان اعلام می‌شود.</small>
          </div>
        ) : null}

        <button
          type="button"
          className="btn wallet-confirm-btn"
          disabled={!canConfirm}
          onClick={simulateDeposit}
        >
          {stage === "checking" ? (
            <>
              <span className="think"><i /><i /><i /></span>
              <span>{method === "CARD" ? "در حال ثبت رسید کارت‌به‌کارت…" : "در حال بررسی شبکه ترون…"}</span>
            </>
          ) : (
            <span>
              {method === "CARD" ? "ثبت واریز کارت‌به‌کارت" : "تأیید واریز ترون"} <bdi dir="ltr">+{fmtMG(creditedMg)}</bdi> بمب گلد
            </span>
          )}
        </button>

        {/* Recent Deposits — v95: چیپ وضعیت هر رسید */}
        {deposits.length > 0 && (
          <div className="tx-history">
            <div className="tx-h-title">تراکنش‌های اخیر کیف پول</div>
            {deposits.slice(0, 3).map((d) => (
              <div key={d.id} className="tx-row">
                <span className={`tx-cur ${d.currency === "CARD" ? "c2c" : d.currency.toLowerCase()}`}>{d.currency === "CARD" ? "کارت" : d.currency}</span>
                <span dir="ltr">{d.currency === "CARD" ? `${d.payAmount.toLocaleString("en-US")} T` : `${d.payAmount} TRX`}</span>
                <b style={{ color: d.status === "rejected" ? "#ffb3a3" : "#8be0a4" }} dir="ltr">+{fmtMG(d.coinsAdded)}</b>
                <small>
                  {d.status === "approved" ? "✅ تأیید شد" : d.status === "rejected" ? "❌ رد شد" : "⏳ در انتظار تأیید"} · {fmtDate(d.ts)}
                </small>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ————————————————— مسیر گنجینه (Daily Treasure Path) ————————————————— */

const CHEST_PALETTE: Record<TreasureChest["tier"], { lid: string; body: string; trim: string; glow: string; deep: string }> = {
  bronze: { lid: "#a4692e", body: "#7c4a1d", trim: "#e9b45f", glow: "#59e0c8", deep: "#3d2408" },
  bronze2: { lid: "#9c5f28", body: "#734318", trim: "#dfa94f", glow: "#59e0c8", deep: "#38210a" },
  silver: { lid: "#b9c5d1", body: "#8fa0b0", trim: "#eef3f8", glow: "#7ec8ff", deep: "#4a5866" },
  legend: { lid: "#e3b64f", body: "#b8891f", trim: "#ffe9a8", glow: "#ffd76b", deep: "#6b4a08" },
};

/** v60: صندوق پنج‌بعدی — چوب چندلایه با رگهٔ نور، نوارهای طلایی برجسته با برق و پرچ،
    درخشش درون درز درب، جاروی نور متحرک، جرقه‌های شناور و سایهٔ زمین —
    closed / cracked-open (glowing) / fully opened (coin pile + gems). */
function ChestArt({ tier, state }: { tier: TreasureChest["tier"]; state: "locked" | "ready" | "claimed" }) {
  const P = CHEST_PALETTE[tier];
  const cracked = state === "ready";
  const wide = state === "claimed";
  const u = `c5d-${tier}`;
  return (
    <svg viewBox="0 0 120 106" className={`chest-svg st-${state}`} aria-hidden>
      <defs>
        <linearGradient id={`${u}-lid`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={P.trim} stopOpacity=".45" />
          <stop offset=".3" stopColor={P.lid} />
          <stop offset="1" stopColor={P.deep} />
        </linearGradient>
        <linearGradient id={`${u}-body`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={P.lid} stopOpacity=".35" />
          <stop offset=".25" stopColor={P.body} />
          <stop offset="1" stopColor={P.deep} />
        </linearGradient>
        <linearGradient id={`${u}-trim`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff6d8" />
          <stop offset=".5" stopColor={P.trim} />
          <stop offset="1" stopColor={P.deep} />
        </linearGradient>
        <radialGradient id={`${u}-coin`} cx=".35" cy=".3" r=".85">
          <stop offset="0" stopColor="#fff3c4" />
          <stop offset=".55" stopColor="#f3c96b" />
          <stop offset="1" stopColor="#8a5a12" />
        </radialGradient>
        <radialGradient id={`${u}-ground`} cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#000" stopOpacity=".55" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${u}-sheen`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset=".5" stopColor="#fff" stopOpacity=".3" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* سایهٔ زمین — عمق صحنه */}
      <ellipse cx="60" cy="96" rx="41" ry="6.5" fill={`url(#${u}-ground)`} />

      {/* درخشش درز درب */}
      {cracked && <ellipse className="chest-glow" cx="60" cy="47" rx="40" ry="12" fill={P.glow} opacity="0.75" />}
      {wide && <ellipse cx="60" cy="46" rx="36" ry="11" fill={P.glow} opacity="0.5" />}

      {/* درب — گرادیان چندلایه + نوار طلایی برجسته + پرچ‌ها */}
      <g transform={cracked ? "translate(0 -6) rotate(-7 60 48)" : wide ? "translate(0 -13) rotate(-13 60 48)" : undefined}>
        <path
          d="M20 48 h80 a7 7 0 0 0 7 -7 v-9 a16 16 0 0 0 -16 -16 h-62 a16 16 0 0 0 -16 16 v9 a7 7 0 0 0 7 7 Z"
          fill={`url(#${u}-lid)`}
          stroke={`url(#${u}-trim)`}
          strokeWidth="2.6"
        />
        {/* برق لبهٔ بالای درب */}
        <path d="M26 21 a15 15 0 0 1 10 -4 h48 a15 15 0 0 1 10 4" stroke="#fff" strokeWidth="1.6" fill="none" opacity=".5" strokeLinecap="round" />
        {/* رگه‌های چوب */}
        <path d="M24 34 h72 M26 39 h68" stroke={P.deep} strokeWidth="1" opacity=".4" />
        <path d="M28 28 h64" stroke="#fff" strokeWidth=".8" opacity=".22" />
        {/* نوار طلایی عمودی برجستهٔ درب */}
        <rect x="50" y="14" width="20" height="33" fill={`url(#${u}-trim)`} opacity=".28" rx="2" />
        <rect x="50" y="14" width="20" height="33" fill="none" stroke={P.trim} strokeWidth="1.2" opacity=".8" rx="2" />
        {/* پرچ‌های طلایی */}
        <circle cx="25" cy="27" r="2.3" fill={`url(#${u}-coin)`} stroke="#5c4010" strokeWidth=".7" />
        <circle cx="95" cy="27" r="2.3" fill={`url(#${u}-coin)`} stroke="#5c4010" strokeWidth=".7" />
        {/* صفحهٔ قفل */}
        <rect x="51" y="15.5" width="18" height="11" rx="2.5" fill={`url(#${u}-trim)`} stroke="#5c4010" strokeWidth="1" />
        <circle cx="60" cy="21" r="2.6" fill="none" stroke="#5c4010" strokeWidth="1.3" />
        {/* جاروی نور متحرک روی نوار طلایی */}
        {cracked && <rect className="chest-sheen" x="48" y="13" width="24" height="34" fill={`url(#${u}-sheen)`} />}
      </g>

      {/* داخل صندوق */}
      {cracked && <path d="M27 47 h66 l-4 4 h-58 Z" fill={P.glow} opacity="0.65" />}
      {wide && (
        <>
          <rect x="26" y="42" width="68" height="9" rx="3" fill={P.deep} />
          {/* تپهٔ سکه‌های گرادیانی + جواهر تراش‌دار */}
          <circle cx="44" cy="44" r="5" fill={`url(#${u}-coin)`} stroke="#8a5a12" strokeWidth=".9" />
          <circle cx="60" cy="42.5" r="5.8" fill={`url(#${u}-coin)`} stroke="#8a5a12" strokeWidth=".9" />
          <circle cx="76" cy="44" r="5" fill={`url(#${u}-coin)`} stroke="#8a5a12" strokeWidth=".9" />
          <circle cx="52" cy="46.5" r="4" fill={`url(#${u}-coin)`} stroke="#8a5a12" strokeWidth=".8" opacity=".95" />
          <circle cx="68" cy="46.5" r="4" fill={`url(#${u}-coin)`} stroke="#8a5a12" strokeWidth=".8" opacity=".95" />
          <path d="M56 41 l4 -3.4 4 3.4 -4 3.4 Z" fill="#59e0c8" stroke="#1c8f7d" strokeWidth="0.8" />
          <path d="M35 42.5 l2.6 -2.2 2.6 2.2 -2.6 2.2 Z" fill="#c084fc" stroke="#6d28d9" strokeWidth="0.7" />
        </>
      )}

      {/* بدنه — تخته‌های چوبی + نوارهای طلایی + برق بالای بدنه */}
      <rect x="20" y="48" width="80" height="40" rx="7" fill={`url(#${u}-body)`} stroke={`url(#${u}-trim)`} strokeWidth="2.6" />
      <path d="M40 50 v36 M60 50 v36 M80 50 v36" stroke={P.deep} strokeWidth="1" opacity=".35" />
      <rect x="23" y="50" width="74" height="5" rx="2.5" fill="#fff" opacity=".16" />
      <rect x="27" y="48" width="7" height="40" fill={`url(#${u}-trim)`} opacity=".92" />
      <rect x="86" y="48" width="7" height="40" fill={`url(#${u}-trim)`} opacity=".92" />
      <path d="M29.5 48 v40 M88.5 48 v40" stroke="#fff" strokeWidth="1" opacity=".4" />
      <rect x="20" y="53" width="80" height="6" fill={`url(#${u}-trim)`} opacity=".5" />
      <rect x="20" y="81" width="80" height="4" rx="2" fill={`url(#${u}-trim)`} opacity=".35" />
      <circle cx="30.5" cy="84" r="1.8" fill={`url(#${u}-coin)`} opacity=".9" />
      <circle cx="60" cy="84" r="1.8" fill={`url(#${u}-coin)`} opacity=".9" />
      <circle cx="89.5" cy="84" r="1.8" fill={`url(#${u}-coin)`} opacity=".9" />

      {/* قفل / جرقه‌ها */}
      {state === "locked" && (
        <g>
          <rect x="54.5" y="54" width="11" height="10" rx="2.4" fill={`url(#${u}-trim)`} stroke="#8a6a2a" strokeWidth="1.6" />
          <path d="M57 54 v-3.4 a3 3 0 0 1 6 0 V54" fill="none" stroke="#f3d27c" strokeWidth="2.2" />
          <circle cx="60" cy="58.4" r="1.5" fill="#5c4010" />
        </g>
      )}
      {cracked && (
        <g className="chest-spark" fill="#fff3d6">
          <path d="M30 34 l1.6 3.4 3.4 1.6 -3.4 1.6 -1.6 3.4 -1.6 -3.4 -3.4 -1.6 3.4 -1.6 Z" />
          <path d="M92 30 l1.2 2.6 2.6 1.2 -2.6 1.2 -1.2 2.6 -1.2 -2.6 -2.6 -1.2 2.6 -1.2 Z" opacity="0.85" />
          <path d="M104 52 l1 2.2 2.2 1 -2.2 1 -1 2.2 -1 -2.2 -2.2 -1 2.2 -1 Z" opacity="0.7" />
        </g>
      )}
      {wide && (
        <g className="chest-spark" fill="#fff3d6">
          <path d="M98 38 l1.4 3 3 1.4 -3 1.4 -1.4 3 -1.4 -3 -3 -1.4 3 -1.4 Z" />
          <path d="M22 40 l1 2.2 2.2 1 -2.2 1 -1 2.2 -1 -2.2 -2.2 -1 2.2 -1 Z" opacity="0.75" />
        </g>
      )}
    </svg>
  );
}

const fmtCountdown = (ms: number): string => {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
};

const TIER_FA: Record<TreasureChest["tier"], string> = {
  bronze: "برنزی",
  bronze2: "برنزی",
  silver: "نقره‌ای",
  legend: "طلایی",
};

export function TreasurePathModal({
  treasure,
  coins,
  enabled,
  test = false,
  onClose,
  onClaim,
  onBuyTicket,
  onPlay,
  onResetTest,
}: {
  treasure: TreasureState;
  coins: number;
  enabled: boolean;
  /** admin free-test mode: every chest openable regardless of today's progress */
  test?: boolean;
  onClose: () => void;
  onClaim: (chest: TreasureChest) => void;
  onBuyTicket: () => void;
  onPlay: () => void;
  onResetTest?: () => void;
}) {
  const [left, setLeft] = useState(() => treasureResetMs());
  useEffect(() => {
    const iv = window.setInterval(() => setLeft(treasureResetMs()), 1000);
    return () => window.clearInterval(iv);
  }, []);

  const pct = Math.round((Math.min(treasure.played, TREASURE_MAX) / TREASURE_MAX) * 100);

  const chestState = (c: TreasureChest): "locked" | "ready" | "claimed" => {
    if (treasure.claimed.includes(c.id)) return "claimed";
    if (test || treasure.played >= c.threshold) return "ready";
    return "locked";
  };

  return (
    <div className="overlay" onPointerDown={onClose}>
      <div className="panel treasure-panel" onPointerDown={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div className="treasure-head-title">
            <span className="treasure-gem">{I.gift}</span>
            <div>
              <span className="overline-fa">با ادامهٔ بازی، صندوق‌ها را باز کن</span>
              <b className="treasure-title">مسیر گنجینهٔ روزانه</b>
            </div>
          </div>
          <button type="button" className="icon-btn sm" onClick={onClose} aria-label="بستن">{I.close}</button>
        </div>

        {/* admin free-test banner */}
        {test && (
          <div className="treasure-test-banner" style={{ flex: "none" }}>
            {I.shield}
            <span>
              <b>حالت تست مدیر</b> — همهٔ صندوق‌ها بدون شرطِ بازی و کاملاً رایگان باز می‌شوند تا انیمیشن و جوایز بررسی شود.
            </span>
            {onResetTest && (
              <button type="button" className="tt-reset" onClick={() => { sfx.click(); onResetTest(); }}>
                {I.close} ریست صندوق‌ها
              </button>
            )}
          </div>
        )}

        {/* balance + daily reset countdown */}
        <div className="treasure-top" style={{ flex: "none" }}>
          <div className="sb-coin">{I.coin}<b dir="ltr">{fmtMG(coins)}</b><small>بمب گلد</small></div>
          <span className="treasure-reset" dir="ltr">ریست مسیر: {fmtCountdown(left)}</span>
        </div>

        {!enabled && (
          <div className="store-closed-banner" style={{ flex: "none" }}>
            {I.lock}
            <span>مسیر گنجینه توسط مدیر باشگاه موقتاً غیرفعال شده است.</span>
          </div>
        )}

        {/* ————— the four chests ————— */}
        <div className="treasure-scroll">
          <div className="treasure-chests">
            {TREASURE_CHESTS.map((c, i) => {
              const st = chestState(c);
              const item = c.itemId ? itemById(c.itemId) : undefined;
              const isGolden = c.loot === "dice+ground";
              return (
                <div key={c.id} className={`chest-card ct-${c.tier} ${st} ${isGolden ? "golden" : ""}`} style={{ "--i": i } as React.CSSProperties}>
                  <span className={`chest-tier t-${c.tier}`}>{TIER_FA[c.tier]}</span>
                  <ChestArt tier={c.tier} state={st} />
                  <b className="chest-name">{c.label}</b>
                  <small className="chest-req">
                    {st === "claimed"
                      ? "امروز باز شد"
                      : st === "ready"
                        ? test
                          ? "باز کردن رایگان (تست)"
                          : "آمادهٔ باز شدن!"
                        : `${fmtNum(c.threshold - treasure.played)} بازی مانده`}
                  </small>
                  <small className="chest-reward">
                    {isGolden ? (
                      <><i>{I.dice}</i> یک تاس شانسی <em className="golden-plus">+</em> <i>{I.palette}</i> یک زمین بازی شانسی · </>
                    ) : item ? (
                      <><i>{I.dice}</i> {item.name} · </>
                    ) : null}
                    <bdi dir="ltr">+{fmtMG(c.gold)}</bdi> بمب گلد
                    {!test && c.pouchChance > 0 && <em className="chest-pouch-odds"> · احتمال پوچ {Math.round(c.pouchChance * 100)}٪</em>}
                    {!test && isGolden && <em className="chest-pouch-odds never"> · هرگز پوچ نمی‌شود</em>}
                  </small>
                  {st === "ready" ? (
                    <button type="button" className="chest-claim" disabled={!enabled && !test} onClick={() => { sfx.coin(); onClaim(c); }}>
                      {test ? "باز کن (تست)" : "باز کردن صندوق"}
                    </button>
                  ) : st === "claimed" ? (
                    <span className="chest-done">{I.check} دریافت شد</span>
                  ) : (
                    <span className="chest-lock">{I.lock}</span>
                  )}
                </div>
              );
            })}
          </div>

          {/* ————— 10-step glowing progress bar ————— */}
          <div className="treasure-progress">
            <div className="tp-head">
              <span>تکمیل {fmtNum(pct)}٪</span>
              <span>{fmtNum(Math.min(treasure.played, TREASURE_MAX))}/{fmtNum(TREASURE_MAX)} بازی امروز</span>
            </div>
            <div className="tp-bar">
              {Array.from({ length: TREASURE_MAX }, (_, i) => (
                <span key={i} className={`tp-seg ${i < treasure.played ? "on" : ""} ${i + 1 === treasure.played ? "edge" : ""}`}>
                  <em>{i + 1}</em>
                </span>
              ))}
            </div>
            <small className="tp-hint">
              {test
                ? "حالت تست: هر بار با «ریست صندوق‌ها» می‌توانید دوباره همه را باز کنید."
                : treasure.played >= TREASURE_MAX
                  ? "همهٔ صندوق‌ها باز شدند — آفرین! فردا دوباره."
                  : "برای گرفتن صندوق بعدی به بازی ادامه بده (هر مسابقهٔ کامل = ۱ قدم)"}
            </small>
          </div>

          {/* ————— golden ticket ————— */}
          <div className={`treasure-ticket ${treasure.ticket ? "on" : ""}`}>
            <span className="tt-art" aria-hidden>
              <svg viewBox="0 0 40 24" width="42" height="26">
                <rect x="1" y="2" width="38" height="20" rx="4" fill="#f0c64f" stroke="#8a5a12" strokeWidth="1.6" />
                <circle cx="6" cy="12" r="2.2" fill="#8a5a12" />
                <circle cx="34" cy="12" r="2.2" fill="#8a5a12" />
                <text x="20" y="16.4" textAnchor="middle" fontSize="9" fontWeight="900" fill="#5c4010" fontFamily="Trebuchet MS, sans-serif">VIP</text>
              </svg>
            </span>
            <div className="tt-meta">
              <b>بلیت طلایی</b>
              <small>تمام پاداش‌های طلایی امروز <bdi dir="ltr">×2</bdi> می‌شود</small>
            </div>
            {treasure.ticket ? (
              <span className="tt-on">{I.check} فعال است</span>
            ) : (
              <button
                type="button"
                className="tt-buy"
                disabled={!enabled || coins < GOLD_TICKET_PRICE}
                onClick={() => { sfx.coin(); onBuyTicket(); }}
              >
                {I.coin} خرید <bdi dir="ltr">{fmtMG(GOLD_TICKET_PRICE)}</bdi>
              </button>
            )}
          </div>
        </div>

        <button type="button" className="btn treasure-play" onClick={() => { sfx.click(); onPlay(); }}>
          {I.play} شروع بازی
        </button>
      </div>
    </div>
  );
}

/* ————————————————— Ceremony ————————————————————
   Gift-style chest opening: the closed chest rattles, bursts open with a
   flash of light, then either reveals its reward (gold + dice/board item)
   or turns out empty (پوچ). Rendered above the Treasure Path panel. ———— */

type RevealPhase = "shake" | "result";

export function ChestRevealOverlay({ reveal, onClose }: { reveal: ChestRevealData; onClose: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chestRef = useRef<Chest3DHandle | null>(null);
  const [phase, setPhase] = useState<RevealPhase>("shake");
  /** true once the lid has burst open (drives the CSS rays/flash accents) */
  const [opened, setOpened] = useState(false);
  const items = reveal.itemIds
    .map((id) => itemById(id))
    .filter((x): x is StoreItem => !!x);

  /* the canvas model performs the whole ceremony in one continuous take:
     rattle → lock flies off → lid swings open → treasure (or dust, پوچ).
     Sound beats ride along at the matching moments. */
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    let h: Chest3DHandle | null = null;
    try {
      h = mountChest3D(cv, reveal.chest.tier);
    } catch {
      h = null;
    }
    chestRef.current = h;
    sfx.dice(); // the rattle
    h?.play(reveal.pouch ? "empty" : "prize");
    const tOpen = window.setTimeout(() => {
      setOpened(true);
      if (reveal.pouch) sfx.handLose();
      else sfx.handWin();
    }, 1250);
    const tRes = window.setTimeout(() => setPhase("result"), 3100);
    return () => {
      window.clearTimeout(tOpen);
      window.clearTimeout(tRes);
      h?.destroy();
      chestRef.current = null;
    };
  }, [reveal]);

  const tap = () => {
    if (phase === "result") return;
    chestRef.current?.finish();
    setOpened(true);
    setPhase("result");
  };

  return (
    <div className="overlay chest-reveal-overlay" onPointerDown={tap}>
      <div className="cr-backdrop" aria-hidden />
      {opened && !reveal.pouch && <div className="cr-rays" aria-hidden />}
      {opened && <div className="cr-flash" aria-hidden />}

      <div className={`cr-stage ph-${phase} ${reveal.pouch ? "pouch" : "prize"}`} onPointerDown={(e) => e.stopPropagation()}>
        <div className="cr-halo" aria-hidden />
        <canvas ref={canvasRef} className="cr-chest3d" width={600} height={600} aria-hidden />

        {phase === "result" && !reveal.pouch && (
          <div className="cr-reward">
            <span className="cr-badge">
              {I.gift} {reveal.chest.label} {reveal.test ? "· تست" : ""}
            </span>
            {reveal.gold > 0 && (
              <div className="cr-chip cr-gold">
                {I.coin}
                <bdi dir="ltr">+{fmtMG(reveal.gold)}</bdi>
                <small>بمب گلد</small>
              </div>
            )}
            {items.map((it, idx) => (
              <div key={it.id} className="cr-chip cr-item" style={{ animationDelay: `${idx * 0.25}s` }}>
                {it.kind === "dice" ? I.dice : I.palette}
                <span>
                  <b>{it.name}</b>
                  <small>{it.kind === "dice" ? "تاس گرافیکی" : "زمین بازی"} — به مجموعهٔ شما اضافه شد</small>
                </span>
              </div>
            ))}
            <button type="button" className="cr-cta" onClick={onClose}>
              {I.check} فوق‌العاده بود!
            </button>
          </div>
        )}

        {phase === "result" && reveal.pouch && (
          <div className="cr-reward">
            <span className="cr-badge gray">{I.gift} {reveal.chest.label}</span>
            <div className="cr-pouch-title">پوچ!</div>
            <div className="cr-pouch-sub">این صندوق خالی بود… شانس دفعهٔ بعد با شماست!</div>
            <button type="button" className="cr-cta ghost" onClick={onClose}>
              متوجه شدم
            </button>
          </div>
        )}

        {phase !== "result" && (
          <div className="cr-skip" dir="rtl">
            صندوق در حال لرزیدن… برای رد شدن لمس کنید
          </div>
        )}
      </div>
    </div>
  );
}
