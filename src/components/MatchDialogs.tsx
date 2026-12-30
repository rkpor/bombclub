import { BgSnapshot } from "../game/backgammon";
import { GameMode, MODE_MAP, MODE_EN } from "../game/modes";
import { useLang } from "../lib/i18n";
import { I } from "./icons";

/* ————————————————— Leave / forfeit warning ————————————————— */

export function LeaveDialog({
  kind,
  mode,
  onStay,
  onLeave,
}: {
  kind: "menu" | "restart";
  mode: GameMode;
  onStay: () => void;
  onLeave: () => void;
}) {
  const { t } = useLang();
  return (
    <div className="overlay leave-overlay" onPointerDown={onStay}>
      <div className="panel leave-panel" onPointerDown={(e) => e.stopPropagation()}>
        <div className="leave-ico" aria-hidden>{I.warn}</div>
        <h2 className="display-title" style={{ fontSize: "clamp(26px,6vw,36px)", margin: "4px 0 2px" }}>
          {kind === "restart" ? t("شروع دوباره = انصراف؟", "Restart = forfeit?") : t("خروج از میز؟", "Leave the table?")}
        </h2>
        <div className="overline-fa">{t(MODE_MAP[mode].title, MODE_EN[mode].title)} · {t("میز رایگان", "free table")}</div>
        <div className="ornament">✦</div>

        <p className="leave-text">
          {t("اگر الآن این میز را ترک کنید، مسابقه", "If you leave this table now the match is recorded as a")} <b className="bad">{t("باخت ثبت می‌شود", "loss")}</b> {t("و در کارنامه و", "and shows in your profile history and")}
          {" "}{t("نمودار برد/باخت پروفایل شما دیده می‌شود.", "win/loss chart.")}
        </p>

        <div className="btn-col leave-btns">
          <button className="btn" autoFocus onClick={onStay}>
            {I.play} {t("می‌مانم و ادامه می‌دهم", "I'll stay and keep playing")}
          </button>
          <button className="btn danger" onClick={onLeave}>
            {kind === "restart" ? t("انصراف و شروع دوباره", "Forfeit and restart") : t("خروج و ثبت باخت", "Leave and take the loss")}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ————————————————— v82: خروج حرفه‌ای از پل پینت‌بال / فوتبال انگشتی —————————————————
   گزارش کاربر: «وقتی از بازی خروج میزنم مثل باقی بازی‌ها خطا میزنه که امتیاز کم بشه —
   قوانین حرفه‌ای پیاده‌سازی کن». همان قواعد جدی میزهای کارتی حالا برای پل‌های
   اکشن هم اجرا می‌شود: مسابقهٔ زنده = تأیید + ثبت باخت + کسر اعتبار آنلاین. ————— */

export function BridgeLeaveDialog({
  game,
  online,
  onStay,
  onLeave,
}: {
  game: "paintball" | "football" | "royale";
  online: boolean;
  onStay: () => void;
  onLeave: () => void;
}) {
  const { t } = useLang();
  const title = game === "paintball" ? t("پینت‌بال بمب کلاب", "BombClub Paintball") : game === "royale" ? t("بمب رویال · ۱ به ۱ آنلاین", "Bomb Royale · 1v1 online") : t("فوتبال انگشتی", "Finger Football");
  return (
    <div className="overlay leave-overlay bridge-leave" data-testid="bridge-leave" onPointerDown={onStay}>
      <div className="panel leave-panel" onPointerDown={(e) => e.stopPropagation()}>
        <div className="leave-ico" aria-hidden>{I.warn}</div>
        <h2 className="display-title" style={{ fontSize: "clamp(26px,6vw,36px)", margin: "4px 0 2px" }}>
          {t("از مسابقه خارج می‌شوید؟", "Leave the match?")}
        </h2>
        <div className="overline-fa">{title} · {online ? t("مسابقهٔ رنک‌دار", "ranked match") : t("تمرین آفلاین", "practice match")}</div>
        <div className="ornament">✦</div>

        <p className="leave-text">
          {t("اگر الآن مسابقه را ترک کنید، این بازی", "If you leave now, this match is recorded as a")} <b className="bad">{t("باخت ثبت می‌شود", "loss")}</b>
          {" "}{t("و امتیاز رنک شما در همین بازی کم می‌شود.", "and you lose rank points in this game.")}
          {online ? " " + t("طبق قوانین کلاب، خروج از مسابقهٔ آنلاین ۵ اعتبار هم دارد.", "Per club rules, leaving a live online match also costs 5 credit.") : ""}
        </p>

        <div className="btn-col leave-btns">
          <button className="btn" autoFocus onClick={onStay} data-testid="bridge-leave-stay">
            {I.play} {t("می‌مانم و ادامه می‌دهم", "I'll stay and keep playing")}
          </button>
          <button className="btn danger" onClick={onLeave} data-testid="bridge-leave-confirm">
            {t("خروج و ثبت باخت", "Leave and take the loss")}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ————————————————— Backgammon: between games of a 3/5-hand match ————————————————— */

export function BgGameOverPanel({
  snap,
  oppName,
  onContinue,
  onGiveUp,
}: {
  snap: BgSnapshot;
  oppName: string;
  onContinue: () => void;
  onGiveUp: () => void;
}) {
  const won = snap.winner === 0;
  const played = snap.gamesWon[0] + snap.gamesWon[1];
  const total = snap.matchTarget * 2 - 1;
  const { t } = useLang();
  return (
    <div className="overlay light">
      <div className="panel" style={{ maxWidth: 440 }}>
        <div className="overline-fa">{t(`مسابقهٔ ${total} دسته · پایان دست ${played}`, `${total}-game match · game ${played} finished`)}</div>
        <h2 className="display-title result-word" style={{ color: won ? "var(--gold-bright)" : "#ff9d8a", fontSize: "clamp(30px,7vw,44px)" }}>
          {won ? (snap.isMars ? t("مارس کردید!", "You scored a mars!") : t("این دست را بردید!", "You won this game!")) : snap.isMars ? t("مارس شدید!", "You were mars'd!") : t("این دست را باختید", "You lost this game")}
        </h2>
        <div className="bg-tally">
          <div className={`tally-side me ${won ? "won" : ""}`}>
            <span className="tally-name">{t("شما", "You")}</span>
            <b>{snap.gamesWon[0]}</b>
          </div>
          <span className="tally-sep">–</span>
          <div className={`tally-side ai ${!won ? "won" : ""}`}>
            <span className="tally-name">{oppName}</span>
            <b>{snap.gamesWon[1]}</b>
          </div>
        </div>
        <div className="tally-note">
          {t("اولین نفر به", "The first to")} <b>{snap.matchTarget}</b> {t("برد برسد، پات میز را می‌برد.", "wins takes the whole table.")}
        </div>
        <div className="btn-row" style={{ marginTop: 14 }}>
          <button className="btn" autoFocus onClick={onContinue}>
            {I.play} {t("دست بعدی", "Next game")} <span className="keycap">Enter</span>
          </button>
        </div>
        <button type="button" className="admin-link giveup-link" onClick={onGiveUp}>
          {t("انصراف از مسابقه (ثبت باخت)", "Forfeit the match (recorded as a loss)")}
        </button>
      </div>
    </div>
  );
}
