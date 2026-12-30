/**
 * v82 — لیگ رسمی هر بازی — «کی بیشترین امتیاز رو داره داخل اون بازی؟»
 * ─────────────────────────────────────────────
 * درخواست کاربر: «لیگ هر بازی رو بساز که کی بیشترین امتیاز رو داره داخل اون بازی، حرفه‌ای».
 * یک شیت حرفه‌ای با تب هر بازی (۶ بازی رسمی کلاب)، سکوی قهرمانیِ سه نفرِ اول،
 * جدول کامل با برد/باخت/مساوی، ردیف طلایی «شما» و جایگاه دقیق شما حتی بیرون از ده نفر اول.
 * داده از همان رنک رسمی هر بازی (bombclub-gamerank-v1) می‌آید — با هر مسابقه زنده به‌روز می‌شود.
 */
import { useMemo, useState, useSyncExternalStore } from "react";
import { Crown, Medal, Trophy, X } from "lucide-react";
import { CATALOG } from "@/lib/catalog";
import { useLang } from "@/lib/i18n";
import { tuneBool, tuneNum, tuneStr } from "@/lib/tune"; /* v82 */
import { cn } from "@/utils/cn";
import { RankShield, shieldForRankTierId } from "@/components/RankShield"; /* v83: نشان سپری رنک */
import { sfx } from "@/game/sound";
import { Sheet } from "@/ui/kit";
import {
  gameLeagueTable,
  gameRankSubscribe,
  gameRankVersion,
  type LeagueRow,
} from "@/game/gameRank";

export type LeagueGameId = "hokm" | "shelem" | "spades" | "backgammon" | "football" | "paintball" | "royale";

export const LEAGUE_GAMES: LeagueGameId[] = ["hokm", "shelem", "spades", "backgammon", "football", "paintball", "royale"];

/** نسخهٔ دادهٔ رنک — برای بازرender شدن زندهٔ جدول با هر مسابقه */
function useRankVersion(): number {
  return useSyncExternalStore(gameRankSubscribe, gameRankVersion, gameRankVersion);
}

const podiumStyle = (i: number): { ring: string; chip: string; label: string } =>
  i === 0
    ? { ring: "#ffd76a", chip: "linear-gradient(160deg,#ffdf7e,#e29013)", label: "قهرمان" }
    : i === 1
      ? { ring: "#dfe7ef", chip: "linear-gradient(160deg,#eef3f8,#94a3b8)", label: "نایب‌قهرمان" }
      : { ring: "#e2a970", chip: "linear-gradient(160deg,#eab98a,#8a5225)", label: "سوم" };

export function LeagueSheet({
  open,
  gameId,
  myName,
  onClose,
  onPickGame,
}: {
  open: boolean;
  gameId: LeagueGameId;
  myName: string;
  onClose: () => void;
  onPickGame: (g: LeagueGameId) => void;
}) {
  const { t, num, tl, digits, isFa } = useLang();
  const [expanded, setExpanded] = useState(false);
  const rankVer = useRankVersion(); /* با هر نتیجهٔ رنک، جدول زنده به‌روز می‌شود — v82: با کلید */
  const liveTick = tuneBool("lgLiveTick", true);
  const table: LeagueRow[] = useMemo(
    () => (open ? gameLeagueTable(gameId).filter((r) => r.pts >= tuneNum("lgMinPts", 0)) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [open, gameId, liveTick ? rankVer : 0],
  );
  const me = myName.trim().toLowerCase();
  const myIdx = table.findIndex((r) => r.name.trim().toLowerCase() === me);
  const podium = table.slice(0, 3);
  const rowsShown = Math.max(6, Math.round(tuneNum("lgRowsShown", 12)));
  const rest = table.slice(3, expanded ? 60 : rowsShown);
  const leader = table[0];

  return (
    <Sheet open={open} onClose={onClose} className="league-sheet">
      {/* ————— سرصفحه ————— */}
      <div className="relative px-5 pt-3">
        <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-white/25" />
        <div className="flex items-center gap-3">
          <span className="league-crown grid h-12 w-12 shrink-0 place-items-center rounded-[18px]">
            <Trophy size={24} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-[20px] font-black leading-tight">{t("لیگ بازی‌ها", "Game Leagues")}</h2>
            <p className="text-[11.5px] text-white/55">
              {t("جدول رسمی امتیاز رنک هر بازی — بیشترین امتیاز، صدر جدول", "The official rank table of every game — top points lead the table")}
            </p>
          </div>
          <button
            onClick={() => { sfx.click(); onClose(); }}
            aria-label={t("بستن لیگ", "Close league")}
            className="glass-lite grid h-9 w-9 shrink-0 place-items-center rounded-full transition active:scale-90"
          >
            <X size={16} />
          </button>
        </div>

        {/* ————— تب بازی‌ها ————— */}
        <div className="no-scrollbar -mx-1 mt-3 flex gap-1.5 overflow-x-auto px-1 pb-1">
          {LEAGUE_GAMES.map((g) => {
            const c = CATALOG.find((x) => x.id === g);
            const on = g === gameId;
            return (
              <button
                key={g}
                type="button"
                data-testid={`league-tab-${g}`}
                onClick={() => { sfx.click(); setExpanded(false); onPickGame(g); }}
                className={cn(
                  "flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-[12px] font-bold transition active:scale-95",
                  on ? "league-tab-on" : "glass-lite text-white/65 hover:text-white",
                )}
              >
                {c?.cover.emoji ?? "🎮"} {tl(c?.name ?? { fa: g, en: g })}
              </button>
            );
          })}
        </div>
      </div>

      {/* ————— v82: چیپ/بنر فصل لیگ ————— */}
      {tuneStr("lgSeasonName", "").trim() !== "" && (
        <div className="px-5 pt-1">
          {tuneBool("lgSeasonBanner", false) ? (
            <div className="league-season-banner rounded-2xl px-4 py-2.5 text-[12.5px] font-black text-amber-100" data-testid="league-season-banner">
              ♛ {tuneStr("lgSeasonName", "")}
            </div>
          ) : (
            <div className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] px-3 py-1 text-[11px] font-bold text-white/60" data-testid="league-season-chip">
              ♛ {tuneStr("lgSeasonName", "")}
            </div>
          )}
        </div>
      )}

      {/* ————— بدنه ————— */}
      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-5 pb-8 pt-1">
        {table.length === 0 ? (
          <div className={cn("mt-8 flex flex-col items-center pb-6 text-center", !tuneBool("lgEmptyHint", true) && "hidden")}>
            <Medal size={40} className="text-white/25" />
            <div className="mt-3 text-[14.5px] font-bold">{t("جدول این بازی هنوز خالی است", "This league table is still empty")}</div>
            <div className="mt-1 text-[12px] text-white/45">{t("اولین مسابقهٔ رنک‌دار را بازی کن تا نامت اینجا ثبت شود", "Play your first ranked match to enter the table")}</div>
          </div>
        ) : (
          <>
            {/* سکوی قهرمانی — v82: با کلید استودیو */}
            <div className={cn("league-podium mt-2 grid grid-cols-3 items-end gap-2", !tuneBool("lgPodium", true) && "hidden")} data-testid="league-podium">
              {[1, 0, 2].map((slot) => {
                const row = podium[slot];
                if (!row) return <div key={slot} />;
                const st = podiumStyle(slot);
                const mine = row.name.trim().toLowerCase() === me;
                return (
                  <button
                    key={row.name}
                    type="button"
                    onClick={() => { sfx.click(); }}
                    data-testid={`league-podium-${slot}`}
                    className={cn("league-pod flex flex-col items-center rounded-[22px] px-2 pb-2.5 pt-3", mine && "league-pod-me")}
                    style={{ ["--pod-ring" as string]: st.ring }}
                  >
                    <span className="league-pod-medal" style={{ background: st.chip }}>
                      {slot === 0 ? <Crown size={15} /> : <Medal size={14} />}
                    </span>
                    <b className="mt-1.5 max-w-full truncate text-[11.5px] font-black">{row.name}</b>
                    <span className="mt-0.5 text-[9.5px] font-bold" style={{ color: st.ring }}>{st.label}</span>
                    <span className="mt-1 rounded-full bg-black/45 px-2 py-0.5 text-[10px] font-black tabular-nums" dir="ltr">
                      {digits(String(row.pts))}
                    </span>
                    <small className="mt-0.5 text-[8.5px] text-white/45">{isFa ? row.tier.fa : row.tier.en}</small>
                  </button>
                );
              })}
            </div>

            {/* نوار صدرنشین — v82: با کلید استودیو */}
            {leader && tuneBool("lgLeaderBar", true) && (
              <div className="league-leader mt-3 flex items-center gap-2 rounded-2xl px-3.5 py-2.5" data-testid="league-leader">
                <Trophy size={15} className="shrink-0 text-amber-300" />
                <span className="text-[11.5px] leading-relaxed text-amber-100/90">
                  {t("صدرنشین فعلی", "Current leader")}: <b>{leader.name}</b>
                  {" "}· {num(leader.pts)} {t("امتیاز رنک", "rank pts")} · {num(leader.wins)}{t("ب", "W")}/{num(leader.losses)}{t("با", "L")}
                </span>
              </div>
            )}

            {/* جدول */}
            <div className="mt-3 overflow-hidden rounded-[22px] border border-white/10">
              <div className={cn("league-head grid items-center gap-1 px-3 py-2 text-[10px] font-black text-white/50", tuneBool("lgWlCol", true) ? "grid-cols-[34px_1fr_58px_66px]" : "grid-cols-[34px_1fr_58px]") }>
                <span>#</span>
                <span>{t("بازیکن", "Player")}</span>
                <span className="text-center">{t("امتیاز", "Points")}</span>
                {tuneBool("lgWlCol", true) && <span className="text-center">{t("برد/باخت", "W/L")}</span>}
              </div>
              {rest.map((r, i) => {
                const mine = r.name.trim().toLowerCase() === me;
                return (
                  <div
                    key={r.name}
                    data-testid={`league-row-${i + 4}`}
                    className={cn(
                      "league-row grid items-center gap-1 px-3 py-2 text-[12px]",
                      tuneBool("lgWlCol", true) ? "grid-cols-[34px_1fr_58px_66px]" : "grid-cols-[34px_1fr_58px]",
                      mine && tuneBool("lgYouHighlight", true) && "league-row-me",
                    )}
                  >
                    <span className="text-[11px] font-black text-white/45 tabular-nums" dir="ltr">{digits(String(i + 4))}</span>
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span className="league-shield"><RankShield variant={shieldForRankTierId(r.tier.id).variant} stars={shieldForRankTierId(r.tier.id).stars} size={22} glow={false} /></span>
                      <span className="truncate font-bold">{r.name}</span>
                      {mine && <span className="league-you">{t("شما", "You")}</span>}
                    </span>
                    <span className="text-center font-black tabular-nums" dir="ltr">{digits(String(r.pts))}</span>
                    {tuneBool("lgWlCol", true) && (
                      <span className="text-center text-[10.5px] font-bold text-white/60 tabular-nums" dir="ltr">
                        {digits(String(r.wins))}/{digits(String(r.losses))}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            {/* جایگاه شما بیرون از جدول */}
            {myIdx >= 12 && (
              <div className="league-row-me league-row mt-2 grid grid-cols-[34px_1fr_58px_66px] items-center gap-1 rounded-[16px] px-3 py-2 text-[12px]" data-testid="league-my-row">
                <span className="text-[11px] font-black text-white/45 tabular-nums" dir="ltr">{digits(String(myIdx + 1))}</span>
                <span className="flex min-w-0 items-center gap-1.5">
                  <span className="league-shield"><RankShield variant={shieldForRankTierId(table[myIdx].tier.id).variant} stars={shieldForRankTierId(table[myIdx].tier.id).stars} size={22} glow={false} /></span>
                  <span className="truncate font-bold">{myName}</span>
                  <span className="league-you">{t("شما", "You")}</span>
                </span>
                <span className="text-center font-black tabular-nums" dir="ltr">{digits(String(table[myIdx].pts))}</span>
                <span className="text-center text-[10.5px] font-bold text-white/60 tabular-nums" dir="ltr">
                  {digits(String(table[myIdx].wins))}/{digits(String(table[myIdx].losses))}
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={() => { sfx.click(); setExpanded((v) => !v); }}
              className="glass-lite mt-3 w-full rounded-2xl py-2.5 text-[12.5px] font-bold text-white/70 transition active:scale-[0.98]"
            >
              {expanded ? t("نمایش کمتر", "Show less") : t("نمایش بازیکنان بیشتر", "Show more players")}
            </button>

            <p className="mt-3 rounded-2xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-[10.5px] leading-relaxed text-white/50">
              {t(
                "امتیاز لیگ همان امتیاز رنک رسمی هر بازی است: برد آنلاین ‎+۴۰‎، برد تمرین ‎+۲۴‎، مساوی ‎+۱۰‎ و باخت ‎−۱۰‎. جدول با هر مسابقه زنده به‌روز می‌شود.",
                "League points are each game's official rank: online win +40, practice win +24, draw +10, loss −10. The table updates live with every match.",
              )}
            </p>
          </>
        )}
      </div>
    </Sheet>
  );
}
