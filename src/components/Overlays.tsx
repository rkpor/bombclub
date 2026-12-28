import { CSSProperties, ReactNode } from "react";
import { Card, SUITS, SUIT_FA, SUIT_EN, SUIT_RED, seatName, Seat } from "../game/cards";
import { useLang } from "../lib/i18n";
import { estimateShelemBid, estimateSpadesBid } from "../game/ai";
import { Snapshot, HandKind, SHELEM_TARGET } from "../game/engine";
import { GameMode, MODE_MAP, MODE_EN, TrumpChoice } from "../game/modes";
import { coinsToToman } from "../game/club";
import { fmtToman } from "../game/currency";
import { ScoreEntry } from "../game/highscores";
import { fmtMG, fmtNum, fmtTime } from "../game/format";
import { SuitIcon } from "./SuitIcon";
import { I } from "./icons";
import { levelOf } from "../game/club"; /* v72: مدال واقعی در پایان مسابقه */
import { badgeTierOf } from "../game/levelBadge";
import { medalImgOfTier } from "../game/medals";
import { useApp } from "../lib/store";


const vars = (v: Record<string, string | number>) => v as CSSProperties;

/* ————————————————— Trump picker (Classic Hokm) ————————————————— */

export function TrumpPicker({
  hand,
  onPick,
}: {
  hand: Card[];
  onPick: (c: TrumpChoice) => void;
}) {
  const { t } = useLang();
  return (
    <div className="overlay top">
      <div className="panel">
        <div className="overline-fa">{t("شما حاکم این دست هستید", "You are the hakem of this hand")}</div>
        <h2 className="display-title" style={{ fontSize: "clamp(24px,5.6vw,36px)", margin: "4px 0 0" }}>
          {t("حکم را انتخاب کنید", "Choose the trump")}
        </h2>
        <div className="ornament">✦</div>
        <div className="trump-grid">
          {SUITS.map((s, i) => {
            const ofSuit = hand.filter((c) => c.suit === s);
            const strength =
              ofSuit.length * 2 + ofSuit.reduce((sum, c) => sum + (c.rank >= 11 ? c.rank - 9 : 0), 0);
            const pct = Math.max(8, Math.min(100, strength * 5));
            return (
              <button
                key={s}
                className={`trump-btn ${SUIT_RED[s] ? "is-red" : ""}`}
                style={vars({ "--d": `${i * 0.05}s` })}
                onClick={() => onPick(s)}
              >
                <span className="g"><SuitIcon suit={s} /></span>
                <span className="n">{t(SUIT_FA[s], SUIT_EN[s])}</span>
                <span className="str"><i style={{ width: `${pct}%` }} /></span>
                <span className="k">{t(`${ofSuit.length} کارت`, `${ofSuit.length} cards`)}</span>
              </button>
            );
          })}
        </div>
        <div className="hide-touch" style={{ fontSize: 11.5, color: "#bfae8c", marginTop: 10 }}>
          {t("کلیدهای", "Keys")} <span className="keycap">1</span> {t("تا", "to")} <span className="keycap">4</span> {t("هم کار می‌کنند", "work too")}
        </div>
      </div>
    </div>
  );
}

/* ————————————————— Spades Bid Picker ————————————————— */

export function BidPicker({
  hand,
  bids,
  seatNames,
  onPick,
}: {
  hand: Card[];
  bids: [number | null, number | null, number | null, number | null];
  seatNames?: Partial<Record<Seat, string>>;
  onPick: (b: number) => void;
}) {
  const suggested = estimateSpadesBid(hand);
  const revealed = ([1, 2, 3] as const).filter((s) => bids[s] !== null);
  const { t } = useLang();

  return (
    <div className="overlay top">
      <div className="panel" style={{ maxWidth: 500 }}>
        <div className="overline-fa">
          <SuitIcon suit="spades" inheritColor style={{ color: "#f3d27c", marginInlineEnd: 5 }} />
          {t("حکم اسپیک · پیک همیشه حکم است", "Spades · spades is always trump")}
        </div>
        <h2 className="display-title" style={{ fontSize: "clamp(24px,5.4vw,34px)", margin: "3px 0 0" }}>
          {t("چند دست می‌برید؟", "How many tricks will you win?")}
        </h2>
        <div className="ornament">✦</div>

        {revealed.length > 0 && (
          <div className="bid-others">
            {revealed.map((s) => (
              <span key={s} className="chip">
                {seatName(s, seatNames)}: <b style={{ color: "var(--gold-bright)" }}>{bids[s] === 0 ? t("نیل (0)", "Nil (0)") : bids[s]}</b>
              </span>
            ))}
          </div>
        )}

        <div className="bid-suggest">
          {t("پیشنهاد هوشمند با دست فعلی شما:", "Smart suggestion for your current hand:")} <b>{t(`${suggested} دست`, `${suggested} tricks`)}</b>
        </div>

        <button className="nil-btn" onClick={() => onPick(0)}>
          <span>{t("نیل (0 دست)", "Nil (0 tricks)")}</span>
          <small>{t("هیچ دستی نبرید:", "Win no tricks:")} <bdi dir="ltr">+100</bdi> {t("امتیاز · ببرید:", "points · win any:")} <bdi dir="ltr">-100</bdi></small>
        </button>

        <div className="bid-grid">
          {Array.from({ length: 13 }, (_, i) => i + 1).map((n) => (
            <button
              key={n}
              className={`bid-num ${n === suggested ? "is-rec" : ""}`}
              onClick={() => onPick(n)}
            >
              {n}
            </button>
          ))}
        </div>
        <div className="hide-touch" style={{ fontSize: 11.5, color: "#bfae8c", marginTop: 10 }}>
          {t("کلید", "Key")} <span className="keycap">Enter</span> = {t("پیشنهاد هوشمند · کلیدهای", "smart suggestion · keys")} <span className="keycap">0</span> {t("تا", "to")} <span className="keycap">9</span>
        </div>
      </div>
    </div>
  );
}

/* ————————————————— Shelem pledge picker (تعهد) ————————————————— */

export function ShelemBidPicker({
  hand,
  pledge,
  players = 4,
  onPick,
}: {
  hand: Card[];
  pledge: number | null;
  /** v95: دونفرهٔ واقعی — مقیاس تعهد ۶۰–۱۱۰ و شلم = ۱۲۰ */
  players?: 2 | 4;
  onPick: (b: number) => void;
}) {
  const duo = players === 2;
  const minBid = duo ? 60 : 100;
  const maxBid = duo ? 110 : 165;
  const slamAt = duo ? 120 : 330;
  const slamGate = duo ? 105 : 160;
  const suggested = estimateShelemBid(hand, duo);
  const rec = Math.min(maxBid, Math.max(minBid, Math.ceil(Math.max(suggested, (pledge ?? 0) + 5) / 5) * 5));
  const slamAllowed = (pledge ?? 0) >= slamGate;
  const options = Array.from({ length: duo ? 11 : 14 }, (_, i) => minBid + i * 5).filter((n) => (pledge ?? 0) < n);
  const { t } = useLang();

  return (
    <div className="overlay top">
      <div className="panel" style={{ maxWidth: 520 }}>
        <div className="overline-fa">
          {t("شلم · تعهد امتیاز از", "Shelem · pledge between")} <bdi dir="ltr">{minBid}</bdi> {t("تا", "and")} <bdi dir="ltr">{maxBid}</bdi>
        </div>
        <h2 className="display-title" style={{ fontSize: "clamp(24px,5.4vw,34px)", margin: "3px 0 0" }}>
          {t("چند امتیاز تعهد می‌کنید؟", "How many points do you pledge?")}
        </h2>
        <div className="ornament">✦</div>

        <div className="bid-others">
          {pledge !== null && pledgerChip(pledge, t)}
        </div>

        <div className="bid-suggest">
          {duo ? t("برآورد دست شما (بدون یار):", "Your hand estimate (solo):") : t("برآورد دست شما (+ یار):", "Your hand estimate (+ partner):")} <b>{fmtNum(suggested)}</b> {t("امتیاز — هر ۵ = ۵ · هر ۱۰ و آس = ۱۰ امتیاز", "points — each 5 = 5 · each 10 and ace = 10 points")}
        </div>

        <div className="bid-grid shl-grid">
          {options.map((n) => (
            <button
              key={n}
              className={`bid-num ${n === rec ? "is-rec" : ""}`}
              onClick={() => onPick(n)}
            >
              {n}
            </button>
          ))}
        </div>

        {slamAllowed && (
          <button className="nil-btn slam-btn" onClick={() => onPick(slamAt)}>
            <span>{t("شلم", "Shelem")} (<bdi dir="ltr">{slamAt}</bdi>)</span>
            <small>{t("همهٔ دست‌ها را ببرید:", "Win every hand:")} <bdi dir="ltr">+{slamAt}</bdi> · {t("حتی یک دست بدهید:", "lose even one:")} <bdi dir="ltr">-{slamAt}</bdi></small>
          </button>
        )}

        <button className="pass-btn" onClick={() => onPick(0)}>
          <span>{t("پاس", "Pass")}</span>
          <small>{pledge === null ? t("بدون تعهد — اگر همه پاس بدهند دست دوباره پخش می‌شود", "No pledge — if everyone passes the hand is re-dealt") : t("از رقابت خارج شو", "Sit this one out")}</small>
        </button>

        <div className="hide-touch" style={{ fontSize: 11.5, color: "#bfae8c", marginTop: 10 }}>
          {t("کلید", "Key")} <span className="keycap">Enter</span> = {t("پیشنهاد هوشمند", "smart suggestion")}
        </div>
      </div>
    </div>
  );
}

function pledgerChip(pledge: number, t: (fa: string, en: string) => string): ReactNode {
  const slam = pledge >= 120;
  return (
    <span className="chip">
      {t("تعهد فعلی:", "Current pledge:")} <b style={{ color: "var(--gold-bright)" }} dir="ltr">{slam ? `${t("شلم", "Shelem")} (${pledge})` : fmtNum(pledge)}</b>
    </span>
  );
}

/* ————————————————— Shelem talah discard (دورریز تاله) ————————————————— */

export function TalahDiscardPicker({
  count,
  onConfirm,
}: {
  count: number;
  onConfirm: () => void;
}) {
  const { t } = useLang();
  return (
    <div className="overlay top talah-overlay">
      <div className="panel talah-panel">
        <div className="overline-fa">{t("شلم · تاله را برداشتید", "Shelem · you took the talah")}</div>
        <h2 className="display-title" style={{ fontSize: "clamp(24px,5.4vw,34px)", margin: "3px 0 0" }}>
          {t("۴ کارت دور بریزید", "Discard 4 cards")}
        </h2>
        <div className="ornament">✦</div>
        <p className="talah-hint">
          {t("از روی دست ۱۶ کارتی‌تان", "From your 16-card hand pick")} <b>{t("۴ کارت کم‌ارزش", "4 low-value cards")}</b> — {t("کارت‌های دورریز جزو", "discarded cards count as")}
          {" "}{t("برگ‌های بردهٔ تیم شما حساب می‌شوند (هر ۵ = ۵، هر ۱۰ و آس = ۱۰ امتیاز).", "your team's won cards (each 5 = 5, each 10 and ace = 10 points).")}
        </p>
        <div className="talah-count">
          {t("انتخاب‌شده:", "Selected:")} <b className={count === 4 ? "ok" : ""}>{fmtNum(count)}</b> {t("از ۴", "of 4")}
        </div>
        <div className="btn-row">
          <button className="btn" disabled={count !== 4} autoFocus onClick={onConfirm}>
            {I.check} {t("ثبت دورریز", "Confirm discard")}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ————————————————— Hand over (Hokm & Spades & Shelem) ————————————————— */

const KIND_TEXT: Record<HandKind, string> = {
  normal: "برد معمولی",
  kot: "کُت! حریف هیچ دستی نگرفت",
  hakemLost: "تیم حاکم باخت",
  hakemKot: "حکم‌کُت! تیم حاکم هیچ دستی نگرفت",
  spades: "نتیجهٔ تخمین دست‌ها",
  shelem: "تعهد انجام شد!",
  shelemFail: "تعهد ناکام ماند",
  shelemSlam: "شلم! همهٔ برگ‌ها جمع شد",
  shelemSlamFail: "شلم نگرفتید",
};

/** v33: English counterpart of KIND_TEXT — chosen with t() so the result panels follow the app language */
const KIND_TEXT_EN: Record<HandKind, string> = {
  normal: "Regular win",
  kot: "Kot! The opponents took no hand",
  hakemLost: "The hakem team lost",
  hakemKot: "Hakem kot! The hakem team took no hand",
  spades: "Bid result",
  shelem: "Pledge fulfilled!",
  shelemFail: "The pledge fell short",
  shelemSlam: "Shelem! Every card collected",
  shelemSlamFail: "Shelem failed",
};

export function HandOverPanel({ snap, onContinue }: { snap: Snapshot; onContinue: () => void }) {
  const won = snap.handWinner === 0;
  const isSpades = snap.mode === "spades";
  const isShelem = snap.mode === "shelem";
  const { t } = useLang();

  return (
    <div className="overlay light">
      <div className="panel">
        <div className="overline-fa">
          BombClub · {t(MODE_MAP[snap.mode].title, MODE_EN[snap.mode].title)} · {t("پایان دست", "End of hand")} {snap.handNum}
        </div>
        <h2 className="display-title result-word" style={{ color: won ? "var(--gold-bright)" : "#ff9d8a" }}>
          {won ? t("دست را بردیم!", "We won the hand!") : t("دست را باختیم", "We lost the hand")}
        </h2>
        <div className="ornament">✦</div>

        {isShelem ? (
          <>
            <div style={{ fontSize: 13.5, fontWeight: 700, color: "#e6d7b4", marginBottom: 6 }}>
              {t(KIND_TEXT[snap.handKind], KIND_TEXT_EN[snap.handKind])}
              {" — "}{t("تعهد", "Pledge")}{" "}
              <span style={{ color: "var(--gold-bright)", fontFamily: "var(--font-display)" }} dir="ltr">
                {(snap.pledge ?? 0) >= (snap.players === 2 ? 120 : 330) ? `${t("شلم", "Shelem")} (${snap.pledge})` : snap.pledge}
              </span>
              {" · "}{t("جمع‌آوری تیم حاکم:", "Hakem team's collection:")}
              <span style={{ color: "#8be0a4", direction: "ltr", display: "inline-block" }}>{snap.hakamPts}</span>
            </div>
            <div style={{ fontSize: 13.5, fontWeight: 700, color: "#e6d7b4", marginBottom: 6 }}>
              {t("ما:", "Us:")}{" "}
              <span style={{ color: snap.handDelta[0] >= 0 ? "#8be0a4" : "#ff9d8a", direction: "ltr", display: "inline-block" }}>
                {snap.handDelta[0] >= 0 ? `+${snap.handDelta[0]}` : snap.handDelta[0]}
              </span>
              {"  ·  "}
              {t("حریف:", "Opponents:")}{" "}
              <span style={{ color: snap.handDelta[1] >= 0 ? "#f3d27c" : "#bfae8c", direction: "ltr", display: "inline-block" }}>
                {snap.handDelta[1] >= 0 ? `+${snap.handDelta[1]}` : snap.handDelta[1]}
              </span>
            </div>
            <div className="stat-grid">
              <div className="stat-cell">
                <div className="v">{snap.points[0]} – {snap.points[1]}</div>
                <div className="l">{t(`امتیاز بازی (تا ${SHELEM_TARGET})`, `Game points (to ${SHELEM_TARGET})`)}</div>
              </div>
              <div className="stat-cell">
                <div className="v">{snap.trickCounts[0]} – {snap.trickCounts[1]}</div>
                <div className="l">{t("دست‌های گرفته‌شده (از ۱۲)", "Tricks taken (of 12)")}</div>
              </div>
            </div>
          </>
        ) : isSpades ? (
          <>
            <div style={{ fontSize: 13.5, fontWeight: 700, color: "#e6d7b4", marginBottom: 6 }}>
              {t("ما:", "Us:")}{" "}
              <span style={{ color: snap.handDelta[0] >= 0 ? "#8be0a4" : "#ff9d8a", direction: "ltr", display: "inline-block" }}>
                {snap.handDelta[0] >= 0 ? `+${snap.handDelta[0]}` : snap.handDelta[0]}
              </span>
              {"  ·  "}
              {t("حریف:", "Opponents:")}{" "}
              <span style={{ color: snap.handDelta[1] >= 0 ? "#f3d27c" : "#bfae8c", direction: "ltr", display: "inline-block" }}>
                {snap.handDelta[1] >= 0 ? `+${snap.handDelta[1]}` : snap.handDelta[1]}
              </span>
            </div>
            <div className="stat-grid">
              <div className="stat-cell">
                <div className="v">{snap.points[0]} – {snap.points[1]}</div>
                <div className="l">{t(`امتیاز بازی (تا ${snap.winTarget})`, `Game points (to ${snap.winTarget})`)}</div>
              </div>
              <div className="stat-cell">
                <div className="v">{snap.trickCounts[0]} – {snap.trickCounts[1]}</div>
                <div className="l">{t("دست‌های گرفته‌شده", "Tricks taken")}</div>
              </div>
            </div>
          </>
        ) : (
          <>
            <div style={{ fontSize: 14.5, fontWeight: 700, color: "#e6d7b4" }}>
              {t(KIND_TEXT[snap.handKind], KIND_TEXT_EN[snap.handKind])}
              {" — "}
              <span style={{ color: won ? "var(--gold-bright)" : "#ff9d8a", fontFamily: "var(--font-display)", fontSize: 19 }}>
                {t(`${snap.handPts} دست`, `${snap.handPts} hands`)}
              </span>{" "}
              {t("برای", "for")} {won ? t("ما", "us") : t("حریف", "the opponents")}
            </div>
            <div className="stat-grid">
              <div className="stat-cell">
                <div className="v">{snap.points[0]} – {snap.points[1]}</div>
                <div className="l">{t(`دست‌های مسابقه (تا ${snap.winTarget})`, `Match hands (to ${snap.winTarget})`)}</div>
              </div>
              <div className="stat-cell">
                <div className="v">{snap.trickCounts[0]} – {snap.trickCounts[1]}</div>
                <div className="l">{t("دست‌های این راند", "Tricks this round")}</div>
              </div>
            </div>
          </>
        )}

        <div style={{ fontSize: 13, color: "#bfae8c", marginBottom: 12 }}>
          {t("امتیاز کل شما:", "Your total score:")} <b style={{ color: "var(--gold-bright)" }}>{fmtNum(snap.score)}</b>
          {snap.handGain > 0 && <b style={{ color: "#8be0a4" }}> (<bdi dir="ltr">+{fmtNum(snap.handGain)}</bdi>)</b>}
        </div>
        <div className="btn-row">
          <button className="btn" autoFocus onClick={onContinue}>
            {t("دست بعدی", "Next hand")} <span className="keycap">Enter</span>
          </button>
        </div>
      </div>
    </div>
  );
}

/* ————————————————— Match over (Hokm, Spades, Backgammon) ————————————————— */

const MEDAL_TIERS = [
  { name: "نشان زرین — پیروزی بی‌نقص", c1: "#f7dc94", c2: "#8a6a2a" },
  { name: "نشان سیمین — پیروزی قاطع", c1: "#e8edf2", c2: "#77848f" },
  { name: "نشان برنزی — پیروزی", c1: "#e0a86c", c2: "#8a5a26" },
];

/** v33: English medal names (paired with MEDAL_TIERS by index) */
const MEDAL_TIERS_EN = ["Gold medal — flawless win", "Silver medal — decisive win", "Bronze medal — win"];

function Medal({ tier }: { tier: number }) {
  const m = MEDAL_TIERS[tier];
  const { t } = useLang();
  /* v72: مدال واقعی کلاب (رتبهٔ نشان بازیکن) با حلقهٔ کیفیت زرین/سیمین/برنزی */
  const app = useApp();
  const lvl = levelOf(app.club.xp);
  const art = medalImgOfTier(badgeTierOf(lvl.level));
  return (
    <div>
      <div className="medal">
        <svg className="medal-ribbon" viewBox="0 0 80 44" aria-hidden>
          <path d="M25 2 L40 34 L27 41 L12 9 Z" fill="#8f2b3a" />
          <path d="M55 2 L40 34 L53 41 L68 9 Z" fill="#c8453c" />
        </svg>
        <span className="medal-art-wrap" style={{ ['--mq1' as string]: m.c1, ['--mq2' as string]: m.c2 }}>
          <img src={art} alt="" draggable={false} />
        </span>
      </div>
      <div className="medal-title">{t(m.name, MEDAL_TIERS_EN[tier])}</div>
    </div>
  );
}

export function MatchOverPanel({
  mode,
  won,
  us,
  them,
  isMars = false,
  matchNote,
  score,
  bonus,
  coinsReward,
  healthDelta = 0,
  hands,
  secs,
  lastRank,
  scores,
  onRestart,
  onMenu,
  oppName,
  likedOpponent = false,
  likeTick = 0,
  onLikeOpponent,
}: {
  mode: GameMode;
  won: boolean;
  us: number;
  them: number;
  isMars?: boolean;
  matchNote?: string;
  score: number;
  bonus: number;
  coinsReward: number;
  /** v35: واحد انرژی سلامتی که با این باخت کسر شد (۰ = بدون تغییر) */
  healthDelta?: number;
  hands: number;
  secs: number;
  lastRank: number;
  scores: ScoreEntry[];
  onRestart: () => void;
  onMenu: () => void;
  /* ————— v65: لایک حریف بعد از پایان بازی — ۱ اعتبار به حریف می‌دهد ————— */
  oppName?: string;
  likedOpponent?: boolean;
  /** تغییرش نشان می‌دهد لایک تازه ثبت شده */
  likeTick?: number;
  onLikeOpponent?: () => void;
}) {
  const diff = us - them;
  const tier =
    isMars || them <= 0 || (mode === "spades" && diff >= 140)
      ? 0
      : diff >= (mode === "spades" ? 70 : 4)
        ? 1
        : 2;
  const isRecord = lastRank === 0 && score > 0;
  const modeScores = scores.filter((s) => s.mode === mode);
  const { t } = useLang();

  return (
    <div className="overlay">
      <div className="panel">
        <div className="overline-fa">
          BombClub · {t(MODE_MAP[mode].title, MODE_EN[mode].title)} · {t("نتیجه", "Result")} <bdi dir="ltr">{us} – {them}</bdi>
        </div>
        <h2 className="display-title result-word" style={{ color: won ? "var(--gold-bright)" : "#ff9d8a" }}>
          {won ? (isMars ? t("مارس کردید!", "You scored a mars!") : t("پیروز شدید!", "Victory!")) : isMars ? t("مارس شدید!", "You were mars'd!") : t("شکست خوردید", "Defeat")}
        </h2>
        {matchNote && <div className="match-note">{matchNote}</div>}
        {won && <Medal tier={tier} />}
        <div className="ornament">✦</div>
        <div className="overline-fa">{t("امتیاز نهایی", "Final score")}</div>
        <div className="big-score">{fmtNum(score)}</div>
        {!won && (healthDelta ?? 0) > 0 && (
          <div className="health-cost-note" style={{ marginTop: -4, marginBottom: 10, display: "inline-flex", alignItems: "center", gap: 6, padding: "5px 12px", borderRadius: 999, background: "rgba(244,63,94,.12)", boxShadow: "inset 0 0 0 1px rgba(244,63,94,.35)", color: "#fda4af", fontWeight: 800, fontSize: 12.5 }}>
            <span className="hc-bolt" style={{ display: "grid", placeItems: "center", width: 18, height: 18, borderRadius: 999, background: "linear-gradient(135deg,#fda4af,#f43f5e)", color: "#4c0519" }}>{I.bolt}</span>
            <span>{t(`−${healthDelta} انرژی سلامت`, `−${healthDelta} health energy`)}</span>
          </div>
        )}
        {won && bonus > 0 && (
          <div style={{ fontSize: 12, color: "#8be0a4", fontWeight: 700 }}>
            {t("شامل پاداش پیروزی", "Includes the win bonus")} <bdi dir="ltr">+{fmtNum(bonus)}</bdi>
          </div>
        )}
        {coinsReward > 0 && (
          <div className="coin-reward-pill">
            {I.coin}
            <span>{t("پاداش میز:", "Table reward:")} <bdi dir="ltr">+{fmtMG(coinsReward)}</bdi> {t("بمب گلد (≈", "BombGold (≈")} {fmtToman(coinsToToman(coinsReward))})</span>
          </div>
        )}
        {isRecord ? (
          <div style={{ display: "flex", gap: 10, justifyContent: "center", alignItems: "center", fontFamily: "var(--font-display)", fontSize: 18, color: "var(--gold-bright)", marginTop: 6 }}>
            <span>★</span><span>{t(`رکورد جدید در ${MODE_MAP[mode].short}!`, `New record in ${MODE_EN[mode].short}!`)}</span><span>★</span>
          </div>
        ) : lastRank > 0 ? (
          <div style={{ fontSize: 12.5, color: "#cdbb96", marginTop: 6 }}>
            {t(`جایگاه شما در جدول ${MODE_MAP[mode].short}:`, `Your rank on the ${MODE_EN[mode].short} leaderboard:`)} {lastRank + 1}
          </div>
        ) : null}

        <div className="stat-grid">
          <div className="stat-cell">
            <div className="v">{hands}</div>
            <div className="l">{mode === "backgammon" ? t("تعداد نوبت", "Turns played") : t("تعداد دست", "Hands played")}</div>
          </div>
          <div className="stat-cell">
            <div className="v">{fmtTime(secs)}</div>
            <div className="l">{t("مدت بازی", "Duration")}</div>
          </div>
        </div>

        {modeScores.length > 0 && (
          <div className="rec-list" style={{ maxHeight: 130, marginTop: 0, marginBottom: 12 }}>
            {modeScores.slice(0, 5).map((s, i) => (
              <div className={`rec-row ${i === lastRank ? "new-rec" : ""}`} key={`${s.ts}-${i}`}>
                <span className="rec-rank">{i + 1}</span>
                <span className="rec-name">{s.name}</span>
                <span className="rec-score">{fmtNum(s.score)}</span>
                <span className={`rec-badge ${s.won ? "win" : "loss"}`}>{s.won ? t("برد", "Win") : t("باخت", "Loss")}</span>
              </div>
            ))}
          </div>
        )}

        <div className="btn-row">
          <button className="btn" autoFocus onClick={onRestart}>
            {I.restart} {t("بازی دوباره", "Play again")} <span className="keycap">R</span>
          </button>
          <button className="btn ghost" onClick={onMenu}>{I.home} {t("لابی BombClub", "BombClub lobby")}</button>
        </div>
        {/* ————— v65: لایک حریف — بعد از پایان بازی، هر بازیکن می‌تواند یک لایک بدهد (+۱ اعتبار حریف) ————— */}
        {oppName && onLikeOpponent && (
          <button
            type="button"
            className={`btn like-opp-btn ${likedOpponent ? "is-liked" : ""}`}
            style={{ marginTop: -6 }}
            onClick={likedOpponent ? undefined : onLikeOpponent}
            data-testid="like-opponent"
            data-like-tick={likeTick}
          >
            <span className={likedOpponent ? "text-emerald-300" : "text-rose-300"}>{likedOpponent ? "❤" : "♡"}</span>
            {likedOpponent
              ? t(`لایک شما به ${oppName} امروز ثبت شد`, `You already liked ${oppName} today`)
              : t(`لایک به ${oppName} — اعتبار او +۱`, `Like ${oppName} — +1 credit for them`)}
          </button>
        )}
      </div>
    </div>
  );
}

/* ————————————————— Pause ————————————————— */

export function PausePanel({
  mode,
  muted,
  chatMuted,
  isOnline,
  onResume,
  onRestart,
  onMute,
  onToggleChatMute,
  onOpenTheme,
  onGyro,
  gyroOn,
  onMenu,
}: {
  mode: GameMode;
  muted: boolean;
  chatMuted: boolean;
  isOnline: boolean;
  onResume: () => void;
  onRestart: () => void;
  onMute: () => void;
  onToggleChatMute: () => void;
  onOpenTheme: () => void;
  onGyro: () => void;
  gyroOn: boolean;
  onMenu: () => void;
}) {
  const { t } = useLang();
  return (
    <div className="overlay pause-dim" style={{ zIndex: 85 }}>
      <div className="panel" style={{ maxWidth: 380 }}>
        <div className="overline-fa">
          BombClub · {t(MODE_MAP[mode].title, MODE_EN[mode].title)} {isOnline ? t("· مسابقهٔ آنلاین", "· online match") : ""}
        </div>
        <h2 className="display-title" style={{ fontSize: "clamp(28px,7vw,40px)", margin: "4px 0" }}>{t("توقف بازی", "Game paused")}</h2>
        <div className="ornament">✦</div>
        <div className="btn-col">
          <button className="btn" autoFocus onClick={onResume}>{I.play} {t("ادامه بازی", "Resume")} <span className="keycap">P</span></button>
          <button className="btn ghost" onClick={onRestart}>{I.restart} {t("شروع دوباره", "Restart")}</button>
          <div className="btn-row" style={{ gap: 8 }}>
            <button className="btn ghost" style={{ flex: 1, fontSize: 15, padding: "7px 10px" }} onClick={onMute}>
              {muted ? I.soundOff : I.soundOn} {t("صدا:", "Sound:")} {muted ? t("بسته", "off") : t("باز", "on")}
            </button>
            <button className="btn ghost" style={{ flex: 1, fontSize: 15, padding: "7px 10px" }} onClick={onToggleChatMute}>
              {chatMuted ? I.chatOff : I.chat} {t("چت:", "Chat:")} {chatMuted ? t("میوت", "muted") : t("فعال", "on")}
            </button>
          </div>
          <button className="btn ghost" style={{ fontSize: 16 }} onClick={onOpenTheme}>
            {I.palette} {t("تغییر رنگ و تم میز", "Change table colors & theme")}
          </button>
          <button className="btn ghost" style={{ fontSize: 16 }} onClick={onGyro}>
            {I.play} {t("چرخش میز با چرخش گوشی:", "Rotate table with the phone:")} {gyroOn ? t("روشن", "on") : t("خاموش", "off")}
          </button>
          <button className="btn ghost" onClick={onMenu}>{I.home} {t("بازگشت به BombClub", "Back to BombClub")}</button>
        </div>
      </div>
    </div>
  );
}

/* ————————————————— BombClub Mini-Game Hub ————————————————— */


