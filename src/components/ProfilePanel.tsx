import { useMemo, useState } from "react";
import { GAME_MODES, GameMode, MODE_MAP, MODE_EN } from "../game/modes";
import { coinsToToman, coinsToTrx, levelOf, RewardLogEntry } from "../game/club";
import { HistoryEntry } from "../game/highscores";
import { itemById, KIND_FA, KIND_EN, StoreItem, StoreState } from "../game/store";
import { fameOf, FameEntry, tourGameTitle } from "../game/tournament";
import { fmtDate, fmtMG, fmtNum, fmtTime } from "../game/format";
import { sfx } from "../game/sound";
import { useLang } from "../lib/i18n";
import { I } from "./icons";
import { Pay3DMedal } from "./Pay3D";

const MODE_COLOR: Record<GameMode, string> = {
  hokm: "#d9b45b",
  shelem: "#8be0a4",
  spades: "#8bb8ff",
  backgammon: "#ff9d8a",
};

export function ProfilePanel({
  open,
  name,
  setName,
  coins,
  xp,
  history,
  store,
  rewards,
  fame,
  onClose,
  onOpenWallet,
}: {
  open: boolean;
  name: string;
  setName: (n: string) => void;
  coins: number;
  xp: number;
  history: HistoryEntry[];
  store: StoreState;
  rewards: RewardLogEntry[];
  /** تالار افتخارات تورنومنت — قهرمانی‌های ثبت‌شدهٔ باشگاه */
  fame: FameEntry[];
  onClose: () => void;
  /** opens the BombGold top-up (کارت‌به‌کارت / ترون) */
  onOpenWallet?: () => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const { t } = useLang();
  const lv = levelOf(xp);

  const stats = useMemo(() => {
    const wins = history.filter((h) => h.won).length;
    const losses = history.length - wins;
    const forfeits = history.filter((h) => h.forfeited).length;
    const rate = history.length ? Math.round((wins / history.length) * 100) : 0;
    const best = history.reduce((m, h) => Math.max(m, h.score), 0);
    const secs = history.reduce((s, h) => s + h.secs, 0);
    const perMode = GAME_MODES.map((g) => {
      const list = history.filter((h) => h.mode === g.id);
      const w = list.filter((h) => h.won).length;
      return { id: g.id, title: g.title, short: g.short, n: list.length, w, l: list.length - w, rate: list.length ? Math.round((w / list.length) * 100) : 0 };
    });
    return { wins, losses, forfeits, rate, best, secs, perMode };
  }, [history]);

  const chart = useMemo(() => {
    const last = [...history].slice(0, 20).reverse(); // oldest → newest
    const max = Math.max(1, ...last.map((h) => h.score));
    return last.map((h, i) => ({
      i,
      h,
      hgt: Math.max(6, Math.round((h.score / max) * 84)),
      win: h.won,
    }));
  }, [history]);

  /* ——— اقلام دریافتی: owned cosmetics + the chest/purchase journal ——— */
  const inv = useMemo(() => {
    const ownedItems = store.owned
      .map((id) => itemById(id))
      .filter((x): x is StoreItem => !!x);
    const fromChest = new Set<string>();
    for (const r of rewards) for (const id of r.itemIds) fromChest.add(id);
    const kinds: StoreItem["kind"][] = ["dice", "table", "background", "checkers"];
    const groups = kinds.map((kind) => ({ kind, items: ownedItems.filter((i) => i.kind === kind) }));
    return { groups, fromChest, owned: ownedItems.length };
  }, [store, rewards]);

  if (!open) return null;

  const displayName = name.trim() || t("بازیکن بمب", "Bomb player");
  const honors = fameOf(fame, displayName);
  const honorsGold = honors.reduce((s, f) => s + f.gold, 0);
  const ring = 2 * Math.PI * 38;
  const xpInLevel = xp % 250;
  const xpToNext = 250 - xpInLevel;

  return (
    <div className="overlay profile-overlay" onPointerDown={onClose}>
      <div className="panel profile-panel" onPointerDown={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <span className="overline-fa">{t("پروفایل بازیکن BombClub", "BombClub player profile")}</span>
          <button type="button" className="icon-btn sm" onClick={onClose} aria-label={t("بستن", "Close")}>{I.close}</button>
        </div>

        {/* ——— identity card ——— */}
        <div className="pf-idcard">
          <div className="pf-ava-wrap">
            <svg className="pf-ring" viewBox="0 0 84 84" aria-hidden>
              <circle cx="42" cy="42" r="38" fill="none" stroke="rgba(0,0,0,.5)" strokeWidth="4" />
              <circle
                cx="42" cy="42" r="38" fill="none"
                stroke="#a78bfa" strokeWidth="4" strokeLinecap="round"
                strokeDasharray={`${(ring * lv.progress) / 100} ${ring}`}
                transform="rotate(-90 42 42)"
              />
            </svg>
            <span className="pf-avatar">{displayName[0]}</span>
            <b className="pf-lvl-fab">{lv.level}</b>
          </div>
          <div className="pf-idmain">
            {draft === null ? (
              <div className="pf-namerow">
                <b className="pf-name">{displayName}</b>
                <button type="button" className="admin-link" onClick={() => setDraft(name)}>{t("ویرایش نام", "Edit name")}</button>
              </div>
            ) : (
              <div className="pf-namerow edit">
                <input className="ct-input" value={draft} maxLength={14} autoFocus onChange={(e) => setDraft(e.target.value)} />
                <button type="button" className="btn sm-btn" onClick={() => { setName(draft.trim()); setDraft(null); }}>{t("ذخیره", "Save")}</button>
                <button type="button" className="btn ghost sm-btn" onClick={() => setDraft(null)}>{t("انصراف", "Cancel")}</button>
              </div>
            )}
            <div className="pf-level">
              <span className="pf-rank">{lv.rank}</span>
              <div className="pf-xpbar"><i style={{ width: `${lv.progress}%` }} /></div>
              <small dir="ltr">{fmtNum(xpInLevel)}/250 XP · {fmtNum(xp)} total</small>
              <em className="pf-xpnext">{t(`${fmtNum(xpToNext)} XP تا سطح ${lv.level + 1}`, `${fmtNum(xpToNext)} XP to level ${lv.level + 1}`)}</em>
            </div>
          </div>
          <button type="button" className="pf-wallet" onClick={() => { sfx.click(); onOpenWallet?.(); }} title={t("شارژ حساب — کارت‌به‌کارت / ترون", "Top up — card / TRON")}>
            <Pay3DMedal sm tone="violet" />
            {I.coin}
            <b dir="ltr">{fmtMG(coins)}</b>
            <span className="pf-wallet-meta">
              <small dir="ltr">≈ {coinsToTrx(coins)} TRX</small>
              <small dir="ltr">≈ {fmtNum(coinsToToman(coins))} {t("تومان", "Toman")}</small>
            </span>
          </button>
        </div>

        {/* ——— اقلام دریافتی (received items vault) ——— */}
        <div className="pf-chart-card pf-inv">
          <div className="pf-sec-title">
            <span>{I.treasure} {t("اقلام دریافتی من", "My received items")}</span>
            <small>{t(`${inv.owned} قلم در گنجینه`, `${inv.owned} item(s) in the vault`)}</small>
          </div>
          {inv.groups.map((g) => (
            <div className="pf-inv-group" key={g.kind}>
              <div className="pf-inv-kind">{t(KIND_FA[g.kind], KIND_EN[g.kind])}</div>
              <div className="pf-inv-items">
                {g.items.length === 0 ? (
                  <span className="pf-inv-none">—</span>
                ) : (
                  g.items.map((it) => (
                    <span
                      className={`pf-inv-chip ${inv.fromChest.has(it.id) ? "from-chest" : ""}`}
                      key={it.id}
                      title={`${it.name}${inv.fromChest.has(it.id) ? t(" · از صندوق گنجینه", " · from the treasure chest") : ""}`}
                    >
                      <i style={{ background: `linear-gradient(135deg, ${it.swatch[0]}, ${it.swatch[1]})` }} />
                      {it.name}
                      {inv.fromChest.has(it.id) && <em>{t("از صندوق", "from chest")}</em>}
                    </span>
                  ))
                )}
              </div>
            </div>
          ))}
          <div className="pf-inv-log">
            <div className="pf-inv-log-head">{t("دفتر جوایز — آخرین دریافتی‌ها", "Rewards log — latest receipts")}</div>
            {rewards.length === 0 ? (
              <div className="pf-empty">{t("هنوز قلمی از صندوق‌ها دریافت نکرده‌اید — مسیر گنجینه را باز کنید!", "You haven't received any chest items yet — open the treasure path!")}</div>
            ) : (
              rewards.slice(0, 6).map((r, i) => (
                <div className="pf-inv-row" key={`${r.ts}-${i}`}>
                  <span className={`pf-inv-badge ${r.kind === "chest" ? "chest" : "shop"} ${r.pouch ? "pouch" : ""}`}>
                    {r.kind === "chest" ? (r.pouch ? t("پوچ", "Empty") : t("صندوق", "Chest")) : t("خرید", "Shop")}
                  </span>
                  <span className="pf-inv-label">
                    {r.label}
                    {r.itemIds.length > 0 && (
                      <small>
                        {" "}
                        · {r.itemIds.map((id) => itemById(id)?.name ?? id).join(" + ")}
                      </small>
                    )}
                  </span>
                  <span className={`pf-inv-gold ${r.gold < 0 ? "neg" : ""}`} dir="ltr">
                    {r.gold < 0 ? fmtMG(r.gold) : `+${fmtMG(r.gold)}`}
                  </span>
                  <small className="pf-inv-date">{fmtDate(r.ts)}</small>
                </div>
              ))
            )}
          </div>
        </div>

        {/* ——— KPIs ——— */}
        <div className="pf-kpis">
          <div className="pf-kpi"><small>{t("مسابقه‌ها", "Matches")}</small><b>{history.length}</b></div>
          <div className="pf-kpi win"><small>{t("برد", "Wins")}</small><b>{stats.wins}</b></div>
          <div className="pf-kpi loss"><small>{t("باخت", "Losses")}</small><b>{stats.losses}</b></div>
          <div className="pf-kpi"><small>{t("درصد برد", "Win rate")}</small><b>{stats.rate}%</b></div>
          <div className="pf-kpi honor"><small>{t("قهرمانی تورنومنت", "Tournament titles")}</small><b>{honors.length}</b></div>
          <div className="pf-kpi"><small>{t("بهترین امتیاز", "Best score")}</small><b dir="ltr">{fmtNum(stats.best)}</b></div>
          <div className="pf-kpi"><small>{t("زمان بازی", "Play time")}</small><b dir="ltr">{fmtTime(stats.secs)}</b></div>
        </div>

        {/* ——— افتخارات تورنومنت (تالار افتخارات — الگوگیری از پلاتو) ——— */}
        <div className="pf-chart-card pf-honors">
          <div className="pf-sec-title">
            <span>{I.trophy} {t("افتخارات تورنومنت", "Tournament honors")}</span>
            <small>{honors.length > 0 ? t(`${honors.length} قهرمانی · ${fmtMG(honorsGold)} بمب گلد جایزه`, `${honors.length} title(s) · ${fmtMG(honorsGold)} BombGold in prizes`) : t("هنوز قهرمان نشده‌اید", "No titles yet")}</small>
          </div>
          {honors.length === 0 ? (
            <div className="pf-empty">
              {t("هنوز قهرمان تورنومنت نشده‌اید — وقتی تورنومنت باشگاه برگزار شود، بلیط را از صفحهٔ اصلی دریافت کنید و برای صندوقچهٔ جایزه بازی کنید!", "You haven't won a tournament yet — when the club runs one, claim the ticket from the home screen and play for the prize chest!")}
            </div>
          ) : (
            <div className="pf-honors-list">
              {honors.map((f, i) => (
                <div className="pf-honor-row" key={f.id}>
                  <span className="pf-honor-medal">{I.trophy}</span>
                  <span className="pf-honor-main">
                    <b>{f.title}</b>
                    <small>{tourGameTitle(f.game)} · {fmtDate(f.ts)}</small>
                  </span>
                  <span className="pf-honor-gold" dir="ltr">+{fmtMG(f.gold)} MG</span>
                  {i === 0 && <span className="pf-honor-last">{t("آخرین قهرمانی", "Latest title")}</span>}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ——— win/loss chart ——— */}
        <div className="pf-chart-card">
          <div className="pf-sec-title">
            <span>{t("نمودار برد / باخت", "Win / loss chart")}</span>
            <small>{t("20 مسابقهٔ اخیر · قدیمی ← جدید", "Last 20 matches · oldest → newest")}</small>
          </div>
          {history.length === 0 ? (
            <div className="pf-empty">{t("هنوز مسابقه‌ای ثبت نشده — اولین بازی را شروع کنید تا نمودار ساخته شود.", "No matches recorded yet — start your first game to build the chart.")}</div>
          ) : (
            <div className="pf-chart-row">
              <svg viewBox="0 0 320 112" className="pf-bars" role="img" aria-label={t("نمودار نتایج اخیر", "Recent results chart")}>
                {[0, 1, 2, 3].map((g) => (
                  <line key={g} x1="0" x2="320" y1={100 - g * 28} y2={100 - g * 28} stroke="rgba(217,180,91,.16)" strokeWidth="1" />
                ))}
                <line x1="0" x2="320" y1="100.5" y2="100.5" stroke="rgba(217,180,91,.5)" strokeWidth="1.2" />
                {chart.map((c) => {
                  const w = Math.min(18, Math.max(6, Math.floor(300 / chart.length) - 3));
                  const x = 6 + c.i * (308 / chart.length);
                  const col = c.win ? "#48e090" : c.h.forfeited ? "#8f2b3a" : "#e2604f";
                  return (
                    <g key={c.i}>
                      <rect x={x} y={100 - c.hgt} width={w} height={c.hgt} rx="3" fill={col} opacity={c.win ? 0.95 : 0.9}>
                        <title>{`${t(MODE_MAP[c.h.mode].short, MODE_EN[c.h.mode].short)} · ${c.win ? t("برد", "win") : c.h.forfeited ? t("باخت (انصراف)", "loss (forfeit)") : t("باخت", "loss")} · ${fmtNum(c.h.score)} ${t("امتیاز", "points")} · ${fmtDate(c.h.ts)}`}</title>
                      </rect>
                      {c.win && <circle cx={x + w / 2} cy={100 - c.hgt - 4} r="2.2" fill="#a78bfa" />}
                    </g>
                  );
                })}
              </svg>
              <div className="pf-donut">
                <svg viewBox="0 0 90 90">
                  <circle cx="45" cy="45" r="34" fill="none" stroke="rgba(0,0,0,.45)" strokeWidth="10" />
                  <circle
                    cx="45" cy="45" r="34" fill="none"
                    stroke={stats.rate >= 50 ? "#48e090" : "#c4b5fd"}
                    strokeWidth="10" strokeLinecap="round"
                    strokeDasharray={`${(ring * stats.rate) / 100} ${ring}`}
                    transform="rotate(-90 45 45)"
                  />
                  <text x="45" y="50" textAnchor="middle" fontSize="18" fontWeight="800" fill="#fff3d6" fontFamily="Lalezar, sans-serif">{stats.rate}%</text>
                </svg>
                <small>{t("نرخ برد", "Win rate")}</small>
              </div>
            </div>
          )}
          <div className="pf-legend">
            <span><i className="lg-win" />{t("برد", "Win")}</span>
            <span><i className="lg-loss" />{t("باخت", "Loss")}</span>
            <span><i className="lg-ff" />{t("باخت با انصراف", "Loss by forfeit")}</span>
            <span className="lg-extra">{t("بهترین امتیاز:", "Best score:")} <b dir="ltr">{fmtNum(stats.best)}</b></span>
            <span className="lg-extra">{t("مجموع زمان:", "Total time:")} <b dir="ltr">{fmtTime(stats.secs)}</b></span>
          </div>
        </div>

        {/* ——— per-game breakdown ——— */}
        <div className="pf-chart-card">
          <div className="pf-sec-title"><span>{t("کارنامه به تفکیک بازی", "Breakdown by game")}</span></div>
          <div className="pf-modes">
            {stats.perMode.map((m) => (
              <div className="pf-mode" key={m.id}>
                <span className="pf-mode-dot" style={{ background: MODE_COLOR[m.id] }} />
                <span className="pf-mode-name">{t(MODE_MAP[m.id].title, MODE_EN[m.id].title)}</span>
                <div className="pf-mode-bar">
                  <i className="w" style={{ width: `${m.n ? (m.w / m.n) * 100 : 0}%`, background: MODE_COLOR[m.id] }} />
                </div>
                <span className="pf-mode-num" dir="ltr">{m.w}W / {m.l}L</span>
                <span className="pf-mode-rate">{m.n ? `${m.rate}%` : "—"}</span>
              </div>
            ))}
          </div>
        </div>

        {/* ——— recent matches ——— */}
        <div className="pf-chart-card">
          <div className="pf-sec-title"><span>{t("مسابقه‌های اخیر", "Recent matches")}</span><small>{history.length > 6 ? t("6 مورد آخر", "last 6") : t(`${history.length} مورد`, `${history.length} item(s)`)}</small></div>
          {history.length === 0 ? (
            <div className="pf-empty">{t("موردی نیست.", "Nothing here.")}</div>
          ) : (
            <div className="pf-recent">
              {history.slice(0, 6).map((h, i) => (
                <div className="pf-rec" key={`${h.ts}-${i}`}>
                  <span className="pf-rec-dot" style={{ background: h.won ? "#48e090" : "#e2604f" }} />
                  <span className="pf-rec-mode">{t(MODE_MAP[h.mode].short, MODE_EN[h.mode].short)}</span>
                  <span className={`pf-rec-res ${h.won ? "win" : "loss"}`}>{h.won ? t("برد", "Win") : h.forfeited ? t("باخت (انصراف)", "Loss (forfeit)") : t("باخت", "Loss")}</span>
                  <span className="pf-rec-score" dir="ltr">{h.us}–{h.them} · {fmtNum(h.score)}</span>
                  <small>{fmtDate(h.ts)} · {fmtTime(h.secs)}</small>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
