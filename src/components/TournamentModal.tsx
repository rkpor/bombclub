import { useEffect, useMemo, useState } from "react";
import { fmtMG, fmtDate } from "../game/format";
import {
  bracketOf,
  fameOf,
  FameEntry,
  opponentOf,
  roundName,
  totalRoundsOf,
  TourPlayer,
  TourTicket,
  tourGameTitle,
  Tournament,
} from "../game/tournament";
import { I } from "./icons";
import { BombVerifiedTick } from "@/ui/kit";
import { useLang } from "../lib/i18n";
import { tuneBool, tuneNum } from "../lib/tune"; /* v82 */

/* ————————————————— بخش تورنومنت BombClub — نسخهٔ حرفه‌ای (الگوگیری از پلاتو) ————————
   · براکت زندهٔ راند‌به‌راند با پیشرفت مرحله‌ای و کارت قهرمان
   · صندوقچهٔ جایزه با بنر استخر جایزه (فقط مدیر دسترسی دارد)
   · تالار افتخارات: قهرمانان تورنومنت‌های قبلی + قهرمانی‌های خود بازیکن
   · تماشای زنده: بعد از حذف بازیکن، دورها یکی‌یکی جلو می‌رود
   · ورود فقط با بلیط · نشان وریفای قرمز بمبات در همهٔ بخش‌ها ————— */

/** «بمبات» + نشان وریفای قرمز (جایگزین متن «نظارت کامل») */
function BombBotTick({ line }: { line?: string }) {
  const { t } = useLang();
  return (
    <span className="mb-tick" title={t("بمبات", "BombBot")}>
      <BombVerifiedTick size={14} />
      <span>{t("بمبات", "BombBot")}{line ? ` · ${line}` : ""}</span>
    </span>
  );
}

/** deterministic avatar hue per name */
const hueOf = (n: string): number => {
  let h = 0;
  for (let i = 0; i < n.length; i++) h = (h * 31 + n.charCodeAt(i)) % 360;
  return h;
};

function Av({ name, you, sm }: { name: string; you?: boolean; sm?: boolean }) {
  return (
    <i
      className={`brk-av ${sm ? "sm" : ""} ${you ? "you" : ""}`}
      style={{ background: `hsl(${hueOf(name)} 55% 42%)` }}
      aria-hidden
    >
      {name.slice(0, 1)}
    </i>
  );
}

/** status chip in the modal head (پلاتو-سبز: LIVE پالس‌دار) */
function StatusChip({ t: tour }: { t: Tournament }) {
  const { t } = useLang();
  if (tour.status === "live") {
    return (
      <span className="t-status-chip s-live" title={t("رقابت زنده", "Live competition")}>
        {t(`زنده — دور ${roundName(tour.capacity, tour.round)}`, `Live — ${roundName(tour.capacity, tour.round)} round`)}
      </span>
    );
  }
  if (tour.status === "lobby") {
    return <span className="t-status-chip s-lobby">{t("لابی باز است", "Lobby open")}</span>;
  }
  if (tour.status === "cancelled") return <span className="t-status-chip s-cancel">{t("لغو شد", "Cancelled")}</span>;
  return <span className="t-status-chip s-finished">{t("پایان‌یافته", "Finished")}</span>;
}

/** golden prize-pool banner (استخر جایزه — الگوگیری از پلاتو) */
function PrizePool({ t: tour, compact }: { t: Tournament; compact?: boolean }) {
  const items = tour.chestItems.length;
  const { t } = useLang();
  return (
    <div className={`tn-pool ${compact ? "compact" : ""}`} role="status" aria-label={t("صندوقچهٔ جایزهٔ تورنومنت", "Tournament prize chest")}>
      <span className="tn-pool-chest" aria-hidden>
        <svg viewBox="0 0 44 36">
          <path d="M4 16 h36 v14 a4 4 0 0 1 -4 4 h-28 a4 4 0 0 1 -4 -4 z" fill="#b8862e" stroke="#5c3c10" strokeWidth="1.6" />
          <path d="M4 16 a18 12 0 0 1 36 0 z" fill="#d9a944" stroke="#5c3c10" strokeWidth="1.6" />
          <rect x="17.5" y="13" width="9" height="10" rx="2" fill="#f3d27c" stroke="#5c3c10" strokeWidth="1.4" />
          <circle cx="22" cy="18.5" r="1.6" fill="#5c3c10" />
          <path d="M12 30 h20" stroke="#8a5a1d" strokeWidth="1.2" opacity=".7" />
        </svg>
      </span>
      <span className="tn-pool-main">
        <small>{t("صندوقچهٔ جایزه · فقط مدیر دسترسی دارد", "Prize chest · managed by the club owner")}</small>
        <b dir="ltr">{fmtMG(tour.chestGold)} <em>MG</em></b>
        <span className="tn-pool-items">
          {tour.chestHealth > 0 && (
            <em className="tn-pool-health">{I.bolt} {t(`${tour.chestHealth} انرژی سلامت`, `${tour.chestHealth} health energy`)}</em>
          )}
          {items > 0 ? t(`${items} قلم جایزهٔ فروشگاه همراه جایزهٔ نقدی`, `${items} store item(s) bundled with the cash prize`) : tour.chestHealth > 0 ? t("انرژی سلامت به‌عنوان جایزه — با برد تورنومنت شارژ می‌شوید", "Health energy as a prize — charged when you win the tournament") : t("جایزهٔ نقدی بمب گلد — مدیر می‌تواند اقلام فروشگاه هم اضافه کند", "BombGold cash prize — the owner can bundle store items too")}
        </span>
      </span>
      <span className="tn-pool-go">{I.gift}</span>
    </div>
  );
}

/** one slot inside a bracket match card */
function SlotRow({
  slot,
  isWinner,
  decided,
}: {
  slot: { p?: TourPlayer; label?: string };
  isWinner: boolean;
  decided: boolean;
}) {
  const { t } = useLang();
  if (!slot.p) {
    return (
      <span className="brk-slot tbd">
        <i className="brk-av tbd" aria-hidden>؟</i>
        <em>{slot.label ?? t("منتظر برنده", "Awaiting a winner")}</em>
      </span>
    );
  }
  const p = slot.p;
  return (
    <span className={`brk-slot ${decided ? (isWinner ? "win" : "lose") : ""} ${p.you ? "you" : ""}`}>
      <Av name={p.you ? t("شما", "You") : p.name} you={p.you} sm />
      <b title={p.bot ? t("بازیکن ربات", "Bot player") : t("بازیکن واقعی", "Real player")}>{p.you ? t("شما", "You") : p.name}</b>
      {decided && isWinner && (
        <svg className="brk-win-tick" viewBox="0 0 16 16" width="12" height="12" aria-hidden>
          <circle cx="8" cy="8" r="7" fill="#2c9e63" />
          <path d="M4.4 8.4 L7 11 L11.8 5.6" fill="none" stroke="#eafff2" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </span>
  );
}

/** the live bracket board (براکت زنده — الگوگیری از پلاتو) */
function BracketBoard({ t: tour }: { t: Tournament }) {
  const rounds = useMemo(() => bracketOf(tour), [tour]);
  const champ = tour.status === "finished" ? tour.participants.find((p) => p.outIn === undefined) : null;
  const { t } = useLang();
  return (
    <div className="brk-board" dir="rtl">
      {rounds.map((r) => (
        <div className={`brk-round ${r.done ? "done" : ""}`} key={r.idx}>
          <div className="brk-round-head">
            <span className="brk-round-name">{r.name}</span>
            <span className={`brk-round-state ${r.done ? "ok" : r.matches.some((m) => m.isCurrent) ? "live" : "wait"}`}>
              {r.done ? t("پایان یافت", "Finished") : r.matches.some((m) => m.isCurrent) ? t("در جریان", "In progress") : t("در انتظار", "Waiting")}
            </span>
          </div>
          <div className="brk-matches">
            {r.matches.map((m) => (
              <div
                className={`brk-match ${m.isYou ? "you" : ""} ${m.done ? "done" : ""} ${m.isCurrent && !m.done ? "current" : ""}`}
                key={`${r.idx}-${m.idx}`}
              >
                <SlotRow slot={m.a} isWinner={!!m.winner && m.winner === m.a.p} decided={m.done} />
                <SlotRow slot={m.b} isWinner={!!m.winner && m.winner === m.b.p} decided={m.done} />
                {m.isYou && !m.done && <span className="brk-you-flag">{t("مسابقهٔ شما", "Your match")}</span>}
              </div>
            ))}
          </div>
        </div>
      ))}
      {/* champion card */}
      <div className={`brk-round final ${champ ? "done" : ""}`}>
        <div className="brk-round-head">
          <span className="brk-round-name">{t("قهرمان", "Champion")}</span>
          <span className={`brk-round-state ${champ ? "ok" : "wait"}`}>{champ ? t("تاج‌گذاری شد", "Crowned") : t("در انتظار فینال", "Awaiting the final")}</span>
        </div>
        <div className="brk-matches">
          <div className={`brk-match champ ${champ ? "done" : ""}`}>
            {champ ? (
              <span className="brk-slot win">
                <Av name={champ.you ? t("شما", "You") : champ.name} you={champ.you} />
                <b>{champ.you ? t("شما قهرمان شدید!", "You are the champion!") : champ.name}</b>
                <span className="brk-crown">{I.trophy}</span>
              </span>
            ) : (
              <span className="brk-slot tbd">
                <span className="brk-crown dim">{I.trophy}</span>
                <em>{t("قهرمان پس از فینال مشخص می‌شود", "The champion is decided after the final")}</em>
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/** تالار افتخارات — previous champions (الگوگیری از Leaderboard پلاتو) */
function FameStrip({ fame, playerName }: { fame: FameEntry[]; playerName: string }) {
  const mine = fameOf(fame, playerName);
  const { t } = useLang();
  if (fame.length === 0) {
    return (
      <div className="tn-fame empty">
        <div className="tn-sec-title">{I.trophy} {t("تالار افتخارات", "Hall of fame")}</div>
        <small>{t("اولین قهرمان تاریخ باشگاه می‌تواند شما باشید — در تورنومنت بعدی شرکت کنید!", "You could be the club's first ever champion — enter the next tournament!")}</small>
      </div>
    );
  }
  return (
    <div className="tn-fame">
      <div className="tn-sec-title">
        {I.trophy} {t("تالار افتخارات", "Hall of fame")}
        <small>{mine.length > 0 ? t(` · ${mine.length} قهرمانی در کارنامهٔ شما`, ` · ${mine.length} title(s) to your name`) : t(" · قهرمانان باشگاه", " · club champions")}</small>
      </div>
      <div className="tn-fame-list">
        {fame.slice(0, Math.max(4, Math.round(tuneNum('trnFameRows', 12)))).map((f, i) => ( /* v82 */
          <div className={`tn-fame-row ${f.you ? "you" : ""}`} key={f.id}>
            <span className={`tf-medal m${i + 1}`}>{i + 1}</span>
            <Av name={f.you ? t("شما", "You") : f.champion} you={f.you} sm />
            <span className="tf-main">
              <b>{f.you ? t("شما", "You") : f.champion}</b>
              <small>{f.title} · {tourGameTitle(f.game)}</small>
            </span>
            <span className="tf-gold" dir="ltr">+{fmtMG(f.gold)} MG</span>
            <small className="tf-date">{fmtDate(f.ts)}</small>
          </div>
        ))}
      </div>
    </div>
  );
}

/** countdown ring (حلقهٔ شمارش معکوس) */
function CountdownRing({ startsAt, createdAt, now }: { startsAt: number; createdAt: number; now: number }) {
  const { t } = useLang();
  const total = Math.max(60_000, startsAt - createdAt);
  const left = Math.max(0, startsAt - now);
  const pct = Math.min(1, left / total);
  const ring = 2 * Math.PI * 30;
  const secsLeft = Math.round(left / 1000);
  const h = Math.floor(secsLeft / 3600);
  const m = Math.floor((secsLeft % 3600) / 60);
  const s = secsLeft % 60;
  const cd = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return (
    <div className="tn-ring-wrap">
      <svg className="tn-ring" viewBox="0 0 72 72" aria-hidden>
        <circle cx="36" cy="36" r="30" fill="none" stroke="rgba(0,0,0,.5)" strokeWidth="5" />
        <circle
          cx="36" cy="36" r="30" fill="none" stroke="#a78bfa" strokeWidth="5" strokeLinecap="round"
          strokeDasharray={`${ring * pct} ${ring}`} transform="rotate(-90 36 36)"
        />
      </svg>
      <b dir="ltr">{cd}</b>
      <small>{t("تا شروع رسمی", "until official start")} · {fmtDate(startsAt)}</small>
    </div>
  );
}

function PlayerChip({ p, seat }: { p: TourPlayer; seat: number }) {
  const { t } = useLang();
  return (
    <span className={`tp-chip ${p.you ? "you" : ""} ${p.outIn !== undefined ? "out" : ""}`} title={p.bot ? t("بازیکن ربات", "Bot player") : t("بازیکن واقعی", "Real player")}>
      <i style={{ background: `hsl(${hueOf(p.name)} 55% 42%)` }}>{p.name.slice(0, 1)}</i>
      <b>{p.you ? t("شما", "You") : p.name}</b>
      <em>#{seat}</em>
    </span>
  );
}

export function TournamentModal({
  open,
  onClose,
  tour,
  ticket,
  playerName,
  chestItemNames,
  canStartRound,
  onClaimTicket,
  onPlayRound,
  fame,
}: {
  open: boolean;
  onClose: () => void;
  tour: Tournament | null;
  /** the player's ticket — ورود فقط با بلیط */
  ticket: TourTicket | null;
  playerName: string;
  /** store item names inside the prize chest (prebuilt) */
  chestItemNames: string;
  /** the selected game is not in maintenance & the app can launch it */
  canStartRound: boolean;
  /** claim a ticket and join the lobby (هر بازیکن یک بلیط) */
  onClaimTicket: () => void;
  /** launch the round match of the tournament game */
  onPlayRound: () => void;
  /** تالار افتخارات — champions of previous tournaments */
  fame: FameEntry[];
}) {
  const [now, setNow] = useState(Date.now());
  const { t } = useLang();

  useEffect(() => {
    if (!open) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [open]);

  if (!open || !tour) return null;

  const ticketValid = !!ticket && ticket.tourId === tour.id;
  const me = tour.participants.find((p) => p.you);
  const imAlive = tour.status === "live" && me && me.outIn === undefined;
  const seats = tour.participants.length;
  const full = seats >= tour.capacity;
  const secsLeft = Math.max(0, Math.round((tour.startsAt - now) / 1000));
  const cd = (() => {
    const h = Math.floor(secsLeft / 3600);
    const m = Math.floor((secsLeft % 3600) / 60);
    const s = secsLeft % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  })();

  const gameTitle = tourGameTitle(tour.game);
  const opponent = opponentOf(tour);

  /* ————— winner ceremony (winner is derived defensively if missing) ————— */
  const champName = tour.winner ?? tour.participants.find((p) => p.outIn === undefined)?.name;
  const championView =
    tour.status === "finished" && (
      <div className="tn-champion">
        <div className="tn-crown">{I.trophy}</div>
        <b>{champName === playerName ? t("قهرمان شدید!", "You are the champion!") : t(`قهرمان: ${champName ?? "—"}`, `Champion: ${champName ?? "—"}`)}</b>
        {champName === playerName ? (
          <div className="tn-prize-box">
            <span className="tn-prize-title">{I.gift} {t("صندوقچهٔ جایزهٔ تورنومنت به شما رسید", "The tournament prize chest has arrived for you")}</span>
            <div className="tn-prize-row">
              <b dir="ltr">+{fmtMG(tour.chestAwarded ?? tour.chestGold)}</b>
              <span>{t("بمب گلد", "BombGold")}</span>
            </div>
            {(tour.chestHealth ?? 0) > 0 && (
              <div className="tn-prize-row health">
                <b dir="ltr">+{tour.chestHealth}</b>
                <span>{t("انرژی سلامت", "health energy")}</span>
              </div>
            )}
            {tuneBool("trnChestItemsShow", true) && chestItemNames && <div className="tn-prize-items">{chestItemNames}</div>} /* v82 */
          </div>
        ) : (
          <small>{t("صندوقچهٔ جایزه توسط مدیر باشگاه به قهرمان اهداء شد — نام قهرمان در تالار افتخارات ثبت شد.", "The prize chest was awarded to the champion by the club owner — their name is recorded in the hall of fame.")}</small>
        )}
        <BombBotTick line={t("نتایج تأیید شد", "Results verified")} />
      </div>
    );

  return (
    <div className="overlay tn-overlay" onPointerDown={onClose}>
      <div className="panel tn-panel" onPointerDown={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div className="tn-head-title">
            {I.trophy}
            <span className="overline-fa">{t("تورنومنت", "Tournament")} · {tour.title}</span>
            <StatusChip t={tour} />
          </div>
          <button type="button" className="icon-btn sm" onClick={onClose} aria-label={t("بستن", "Close")}>{I.close}</button>
        </div>

        {/* info strip */}
        <div className="tn-info">
          <div className="tn-cell"><small>{t("بازی", "Game")}</small><b>{gameTitle}</b></div>
          <div className="tn-cell"><small>{t("ظرفیت", "Capacity")}</small><b dir="ltr">{seats}/{tour.capacity}</b></div>
          <div className="tn-cell">
            <small>{t("شروع", "Start")}</small>
            <b>{tour.status === "lobby" ? (secsLeft > 0 ? cd : t("آمادهٔ شروع", "Ready to start")) : tour.status === "live" ? t("آغاز شده", "Started") : t("پایان یافت", "Finished")}</b>
          </div>
          <div className="tn-cell chest"><small>{t("استخر جایزه", "Prize pool")}</small><b dir="ltr">{fmtMG(tour.chestGold)} MG</b></div>
          {(tour.chestHealth ?? 0) > 0 && (
            <div className="tn-cell health"><small>{t("انرژی سلامت", "Health")}</small><b dir="ltr">+{tour.chestHealth} ⚡</b></div>
          )}
          <BombBotTick line={tour.status === "lobby" ? t("لابی باز است", "Lobby open") : tour.status === "live" ? t("براکت زنده", "Live bracket") : t("پایان رقابت", "Competition over")} />
        </div>

        {/* prize pool banner (الگوگیری از پلاتو) */}
        {tour.status !== "cancelled" && <PrizePool t={tour} />}

        {/* ————— ticket gate (بدون بلیط ورود ممنوع) ————— */}
        {!ticketValid && (
          <div className="tn-gate">
            <div className="tn-ticket" aria-hidden>
              <svg viewBox="0 0 220 92">
                <path d="M6 6 h178 a14 14 0 0 1 14 14 v10 a12 12 0 0 0 0 32 v10 a14 14 0 0 1 -14 14 h-178 a10 10 0 0 1 -10 -10 v-60 a10 10 0 0 1 10 -10 z"
                  fill="#2c2650" stroke="#c4b5fd" strokeWidth="2" />
                <path d="M172 6 v80" stroke="#6d5bb8" strokeWidth="1.6" strokeDasharray="4 5" />
                <text x="84" y="44" textAnchor="middle" fontSize="17" fontWeight="900" fill="#8a2c1f" fontFamily="Trebuchet MS, sans-serif">BOMBCLUB</text>
                <text x="84" y="63" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#6b4413" fontFamily="Trebuchet MS, sans-serif">TOURNAMENT TICKET</text>
                <text x="194" y="52" textAnchor="middle" fontSize="12" fontWeight="900" fill="#c4b5fd" fontFamily="Trebuchet MS, sans-serif" transform="rotate(90 194 52)">★</text>
              </svg>
            </div>
            {tuneBool("trnEntryBadge", true) && (
              <div className="tn-entry-badge" data-testid="trn-entry-badge">{t("ورودی رایگان · جایزهٔ صندوقچه", "Free entry · chest prize")}</div>
            )}
            <h3>{t("ورود به تورنومنت فقط با بلیط است", "Entry to the tournament is ticket-only")}</h3>
            <p>
              {t("وقتی تورنومنت فعال شود، در صفحهٔ اصلی باشگاه یک بلیط ظاهر می‌شود. با دریافت بلیط،", "When the tournament activates, a ticket appears on the club's home screen. Claiming it", )}
              {" "}{t("عضو لابی تورنومنت می‌شوید و در زمان مقرر وارد رقابت می‌شوید.", "puts you in the tournament lobby and into the competition at the scheduled time.")}
            </p>
            {tour.status === "lobby" ? (
              full ? (
                <div className="tn-gate-msg warn">{I.warn} {t(`ظرفیت لابی پر است (${tour.capacity} نفر) — جا باز شد اطلاع داده می‌شود.`, `The lobby is full (${tour.capacity} players) — you'll be notified when a spot opens.`)}</div>
              ) : (
                <button type="button" className="btn tn-claim" onClick={onClaimTicket}>
                  {I.check} {t("دریافت بلیط و عضویت در لابی", "Claim a ticket and join the lobby")}
                </button>
              )
            ) : (
              <div className="tn-gate-msg">
                {I.lock} {t("این تورنومنت از قبل شروع شده است و ورود با بلیط جدید ممکن نیست —", "This tournament has already started and new tickets can't join —")}
                {" "}{t("می‌توانید پیشرفت براکت را همین‌جا به‌صورت زنده دنبال کنید.", "you can still watch the bracket progress live right here.")}
              </div>
            )}
            <small className="tn-gate-note">{t("هر بازیکن برای هر تورنومنت فقط یک بلیط دریافت می‌کند.", "Each player gets only one ticket per tournament.")}</small>
          </div>
        )}

        {/* ————— lobby view ————— */}
        {ticketValid && tour.status === "lobby" && (
          <div className="tn-lobby">
            <CountdownRing startsAt={tour.startsAt} createdAt={tour.createdAt} now={now} />
            <div className="tn-sec-title">{I.user} {t(`لابی تورنومنت — ${seats} از ${tour.capacity} صندلی پر شده`, `Tournament lobby — ${seats} of ${tour.capacity} seats filled`)}</div>
            <div className="tn-capbar"><i style={{ width: `${Math.min(100, (seats / tour.capacity) * 100)}%` }} /></div>
            <div className="tn-players">
              {tour.participants.map((p, i) => <PlayerChip p={p} seat={i + 1} key={`${p.name}-${i}`} />)}
              {Array.from({ length: Math.max(0, tour.capacity - seats) }, (_, i) => (
                <span className="tp-chip empty" key={`e${i}`}><i>؟</i><b>{t("صندلی خالی", "Empty seat")}</b></span>
              ))}
            </div>
            <div className="tn-note">{I.play} {t("در زمان مقرر تورنومنت خودکار شروع می‌شود؛ مدیر هم می‌تواند زودتر شروع کند.", "The tournament starts automatically on schedule; the owner can start it early too.")}</div>
          </div>
        )}

        {/* ————— live bracket — everyone can watch (پخش زندهٔ براکت، الگوگیری از پلاتو) ————— */}
        {tour.status === "live" && (
          <div className="tn-live">
            <div className="tn-sec-title">
              {I.chart} {t("براکت زندهٔ تورنومنت", "Live tournament bracket")}
              <small> ({t(`${totalRoundsOf(tour.capacity)} دور · الگوی حذف مستقیم`, `${totalRoundsOf(tour.capacity)} rounds · single elimination`)})</small>
            </div>
            <BracketBoard t={tour} />
            {!ticketValid ? (
              <div className="tn-you out">
                <b>{I.lock} {t("این تورنومنت را بدون بلیط تماشا می‌کنید", "You're watching this tournament without a ticket")}</b>
                <p>{t("پیشرفت دورها به‌صورت زنده همین‌جا اعلام می‌شود — برای تورنومنت بعدی، بلیط را از صفحهٔ اصلی باشگاه دریافت کنید.", "Round progress is announced live right here — claim your ticket from the club home screen for the next tournament.")}</p>
              </div>
            ) : imAlive ? (
              <div className="tn-you">
                <b>{I.check} {t(`شما به دور «${roundName(tour.capacity, tour.round)}» راه یافتید`, `You advanced to the ${roundName(tour.capacity, tour.round)} round`)}</b>
                {opponent && (
                  <div className="tn-opponent">
                    <small>{t("حریف شما در این دور", "Your opponent in this round")}</small>
                    <span className="tn-opp-card">
                      <Av name={opponent.name} sm />
                      <b>{opponent.name}</b>
                      <em>{opponent.bot ? t("بازیکن ربات", "Bot player") : t("بازیکن واقعی", "Real player")}</em>
                    </span>
                  </div>
                )}
                <p>
                  {t("مسابقهٔ شما با بازی", "Your match runs with")} <b>{gameTitle}</b> {t("اجرا می‌شود — با برد، به دور بعد می‌روید", "— win and you advance")}
                  {" "}{t("و با باخت از تورنومنت حذف می‌شوید. سایر جدول‌ها به‌صورت زنده شبیه‌سازی می‌شود.", "and a loss eliminates you. Other brackets are simulated live.")}
                </p>
                <button
                  type="button"
                  className="btn tn-play"
                  disabled={!canStartRound}
                  onClick={onPlayRound}
                  title={canStartRound ? t("شروع مسابقهٔ دور فعلی", "Start the current round match") : t("این بازی فعلاً در حالت تعمیر است", "This game is under maintenance")}
                >
                  {I.play} {t(`شروع مسابقهٔ دور «${roundName(tour.capacity, tour.round)}»`, `Start the ${roundName(tour.capacity, tour.round)} round match`)}
                </button>
                {!canStartRound && <small className="tn-warn">{I.warn} {t("بازی انتخاب‌شده در حالت تعمیر است.", "The selected game is under maintenance.")}</small>}
              </div>
            ) : (
              <div className="tn-you out">
                <b>{I.warn} {t("شما در این تورنومنت حذف شدید", "You were eliminated from this tournament")}</b>
                <p>
                  {t("ادامهٔ رقابت‌ها به‌صورت زنده پخش می‌شود — هر چند ثانیه یک دور پیش می‌رود و نتایج در", "The rest of the competition streams live — a round advances every few seconds, with results in")}
                  {" "}{t("براکت بالا و گزارش پایین اعلام می‌گردد.", "the bracket above and the feed below.")}
                </p>
              </div>
            )}
          </div>
        )}

        {/* ————— finished: champion + final bracket — everyone can watch ————— */}
        {championView}
        {tour.status === "finished" && (
          <div className="tn-live">
            <div className="tn-sec-title">{I.chart} {t("براکت نهایی تورنومنت", "Final tournament bracket")}</div>
            <BracketBoard t={tour} />
          </div>
        )}

        {/* ————— تالار افتخارات ————— */}
        <FameStrip fame={fame} playerName={playerName} />

        {/* رخدادنامهٔ بمبات */}
        <div className="tn-feed">
          <div className="tn-sec-title"><span className="inline-flex items-center gap-1.5"><BombVerifiedTick size={13} /> {t("رخدادنامهٔ بمبات", "BombBot feed")}</span></div>
          <div className="tn-feed-list">
            {[...tour.feed].reverse().slice(0, 7).map((f) => (
              <div className="tn-feed-row" key={f.id}>
                <BombVerifiedTick size={11} />
                <span>{f.text}</span>
                <small dir="ltr">{new Date(f.ts).toLocaleTimeString("fa-IR-u-nu-latn", { hour: "2-digit", minute: "2-digit" })}</small>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
