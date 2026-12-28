import { useMemo, useState } from "react";
import { BUG_CATEGORIES, BUG_STATUS_FA, BugCategory, BugReport, BugStatus, loadBugs, newBug, saveBugs } from "../game/reports";
import { fmtDate } from "../game/format";
import { sfx } from "../game/sound";
import { I } from "./icons";
import { useLang } from "../lib/i18n";

const BUG_STATUS_EN: Record<BugStatus, string> = {
  new: "New",
  reviewing: "Reviewing",
  fixed: "Fixed",
};

const BUG_CAT_EN: Record<BugCategory, string> = {
  crash: "Crash / disconnect",
  payment: "Payments & top-up",
  gameplay: "Rules & gameplay",
  chat: "Chat & players",
  visual: "Visuals & sound",
  suggestion: "Improvement idea",
};

/** bilingual category label (BUG_CATEGORIES labels are Persian data) */
const bugCatLabel = (id: BugCategory, t: (fa: string, en: string) => string): string =>
  t(BUG_CATEGORIES.find((c) => c.id === id)?.label ?? "", BUG_CAT_EN[id]);

/** Player-facing bug report station (گزارش باگ). */
export function BugReportModal({
  open,
  onClose,
  playerName,
  onSubmitted,
}: {
  open: boolean;
  onClose: () => void;
  playerName: string;
  /** called with the fresh total count so the menu badge can update */
  onSubmitted?: (total: number) => void;
}) {
  const [cat, setCat] = useState<BugCategory>("crash");
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [contact, setContact] = useState(playerName);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [list, setList] = useState<BugReport[]>(() => loadBugs());

  const myCount = useMemo(() => list.length, [list]);
  const { t } = useLang();

  if (!open) return null;

  const submit = () => {
    if (title.trim().length < 3) { setError(t("عنوان گزارش را کوتاه و مشخص بنویسید.", "Write a short, clear title for the issue.")); return; }
    if (desc.trim().length < 10) { setError(t("توضیحات حداقل ۱۰ کاراکتر باشد تا تیم فنی بتواند مشکل را بازتولید کند.", "The description needs at least 10 characters so the tech team can reproduce the issue.")); return; }
    const bug = newBug({ title, category: cat, desc, contact: contact || playerName });
    const next = [bug, ...loadBugs()];
    saveBugs(next);
    setList(next);
    onSubmitted?.(next.length);
    sfx.handWin();
    setDone(true);
    setError("");
    setTitle("");
    setDesc("");
  };

  const statusChip = (s: BugStatus) => <span className={`bug-status st-${s}`}>{t(BUG_STATUS_FA[s], BUG_STATUS_EN[s])}</span>;

  return (
    <div className="overlay" onPointerDown={onClose}>
      <div className="panel bug-panel" onPointerDown={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div className="bug-head-title">
            {I.bug}
            <span className="overline-fa">{t("گزارش باگ و پیشنهاد · تیم فنی BombClub", "Bug report & suggestions · BombClub tech team")}</span>
          </div>
          <button type="button" className="icon-btn sm" onClick={onClose} aria-label={t("بستن", "Close")}>{I.close}</button>
        </div>

        {done ? (
          <div className="bug-done">
            <span className="bug-done-ico">{I.check}</span>
            <b>{t("گزارش شما با موفقیت ثبت شد", "Your report was submitted successfully")}</b>
            <p>
              {t("کد پیگیری:", "Tracking code:")} <bdi dir="ltr">{list[0]?.id}</bdi><br />
              {t("تیم فنی BombClub گزارش شما را بررسی می‌کند و نتیجه در همین بخش و پنل مدیر نمایش داده می‌شود.", "The BombClub tech team will review your report — results appear here and in the admin panel.")}
            </p>
            <div className="btn-row">
              <button type="button" className="btn ghost sm-btn" onClick={() => { sfx.click(); setDone(false); }}>{t("گزارش جدید", "New report")}</button>
              <button type="button" className="btn sm-btn" onClick={onClose}>{t("بستن", "Close")}</button>
            </div>
          </div>
        ) : (
          <>
            <div className="bug-cats">
              {BUG_CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={`bug-cat ${cat === c.id ? "on" : ""}`}
                  onClick={() => { sfx.click(); setCat(c.id); }}
                >
                  <span className="bc-ico">{c.icon}</span>
                  <span>{bugCatLabel(c.id, t)}</span>
                </button>
              ))}
            </div>

            <label className="bug-field">
              <span>{t("عنوان مشکل", "Issue title")}</span>
              <input value={title} maxLength={80} placeholder={t("مثلاً: تاس تخته نرد دو بار پشت سر هم می‌چرخد", "e.g. the backgammon dice spin twice in a row")} onChange={(e) => setTitle(e.target.value)} />
            </label>
            <label className="bug-field">
              <span>{t("توضیح کامل اتفاق", "Full description")}</span>
              <textarea
                value={desc}
                maxLength={600}
                rows={4}
                placeholder={t("چه زمانی، در کدام بازی و چه چیزی اتفاق افتاد؟ اگر خطا دیدید متن آن را بنویسید…", "When did it happen, in which game, and what exactly occurred? If you saw an error, paste its text…")}
                onChange={(e) => setDesc(e.target.value)}
              />
            </label>
            <label className="bug-field">
              <span>{t("راه ارتباطی (اختیاری)", "Contact (optional)")}</span>
              <input value={contact} maxLength={40} placeholder={t("آیدی تلگرام یا ایمیل", "Telegram ID or email")} onChange={(e) => setContact(e.target.value)} />
            </label>

            <div className="bug-meta-hint">
              <span>{I.shield}</span>
              {t("نسخهٔ دستگاه و جزئیات فنی به‌صورت خودکار ضمیمه می‌شود؛ گزارش‌ها فقط برای تیم فنی نمایش داده می‌شوند.", "Device version & technical details are attached automatically; reports are visible only to the tech team.")}
            </div>
            {error && <div className="admin-error">{error}</div>}

            <button type="button" className="btn bug-submit" onClick={submit}>
              {I.bug} {t("ارسال گزارش به تیم فنی", "Send report to the tech team")}
            </button>
          </>
        )}

        {myCount > 0 && (
          <div className="bug-history">
            <div className="ac-head">{I.book} {t(`گزارش‌های ثبت‌شده (${myCount})`, `Submitted reports (${myCount})`)}</div>
            <div className="bug-list">
              {list.map((b) => (
                <div className="bug-row" key={b.id}>
                  <div className="bug-row-main">
                    <b>{b.title}</b>
                    <small>{bugCatLabel(b.category, t)} · {fmtDate(b.ts)}</small>
                  </div>
                  {statusChip(b.status)}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
