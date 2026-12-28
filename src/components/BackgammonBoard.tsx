import { memo, useEffect, useMemo, useState, CSSProperties } from "react";
import { BgLoc, BgSnapshot } from "../game/backgammon";
import { DiceTheme } from "../game/store";
import { GuestAv } from "../game/online";
import { AVATARS } from "../lib/data";
import { useLang } from "../lib/i18n";
import { I } from "./icons";

/** Standard die pips, positioned in % of the face. */
const DIE_DOTS: Record<number, Array<[number, number]>> = {
  1: [[50, 50]],
  2: [[30, 30], [70, 70]],
  3: [[28, 28], [50, 50], [72, 72]],
  4: [[30, 30], [70, 30], [30, 70], [70, 70]],
  5: [[30, 30], [70, 30], [50, 50], [30, 70], [70, 70]],
  6: [[30, 24], [70, 24], [30, 50], [70, 50], [30, 76], [70, 76]],
};

/** Cube rotation [rotateX, rotateY] that brings the face with value v to the viewer.
 *  Opposite faces sum to 7 (1-6, 2-5, 3-4) — a real die. */
const FACE_ROT: Record<number, [number, number]> = {
  1: [0, 0],
  2: [90, 0],
  3: [0, -90],
  4: [0, 90],
  5: [-90, 0],
  6: [0, 180],
};
const ALL_FACES = [1, 2, 3, 4, 5, 6];

/** deterministic pseudo-random in [-1, 1] — stable across renders */
const jitter = (seed: number, salt: number) => {
  const x = Math.sin(seed * 127.1 + salt * 311.7) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
};

/* Landing zones on the felt (% of the board frame):
   the roller tosses from their side — player bottom-right, AI top-left. */
const ME_SPOTS = [
  { left: 59, top: 55 },
  { left: 68.5, top: 62 },
];
const AI_SPOTS = [
  { left: 17.5, top: 17 },
  { left: 27, top: 24 },
];

const DieCube = memo(function DieCube({
  value,
  rolling,
  used,
  side,
  rollKey,
  spot,
  clickable,
  onRoll,
}: {
  value: number;                    // 0 = not rolled yet (waiting face)
  rolling: boolean;
  used: boolean;
  side: 0 | 1;
  rollKey: number;
  spot: { left: number; top: number };
  clickable: boolean;
  onRoll: () => void;
}) {
  const { t } = useLang();
  const j = side === 0 ? 0 : 20;
  const jx = jitter(rollKey, j + 1) * 2.4;
  const jy = jitter(rollKey, j + 2) * 2.4;
  const [rx, ry] = FACE_ROT[value] ?? [0, 0];
  const flyX = (side === 0 ? 120 : -120) + jitter(rollKey, j + 5) * 26;
  const flyY = (side === 0 ? 140 : -140) + jitter(rollKey, j + 7) * 26;

  const style: CSSProperties = {
    left: `${(spot.left + jx).toFixed(2)}%`,
    top: `${(spot.top + jy).toFixed(2)}%`,
    "--dx": `${rx}deg`,
    "--dy": `${ry}deg`,
    "--fx": `${flyX.toFixed(0)}px`,
    "--fy": `${flyY.toFixed(0)}px`,
  } as CSSProperties;

  return (
    <div
      className={[
        "die-cube",
        rolling ? "tumbling" : "",
        used ? "used" : "",
        value === 0 ? "blank" : "",
        side === 1 ? "ai" : "",
        clickable && !rolling ? "clickable" : "",
      ].join(" ")}
      style={style}
      role={clickable && !rolling ? "button" : undefined}
      aria-label={clickable && !rolling ? t("ریختن تاس روی تخته", "Roll the dice onto the board") : `${t("تاس", "Die")} ${value}`}
      onClick={clickable && !rolling ? (e) => { e.stopPropagation(); onRoll(); } : undefined}
    >
      <i className="die-shadow" aria-hidden />
      <div className="die-body" aria-hidden>
        {ALL_FACES.map((v) => (
          <div key={v} className={`die-face df-${v}`}>
            {(DIE_DOTS[v] ?? []).map(([x, y], i) => (
              <span key={i} className="die-pip" style={{ left: `${x}%`, top: `${y}%` }} />
            ))}
          </div>
        ))}
      </div>
      {value === 0 && (
        <span className="die-mark" aria-hidden>
          {I.dice}
        </span>
      )}
    </div>
  );
});

/** Top row (indices 12..17 = points 13..18) etc. — standard board orientation. */
const TOP_LEFT = [12, 13, 14, 15, 16, 17];
const TOP_RIGHT = [18, 19, 20, 21, 22, 23];
const BOT_LEFT = [11, 10, 9, 8, 7, 6];
const BOT_RIGHT = [5, 4, 3, 2, 1, 0];

export function BackgammonBoard({
  snap,
  diceSkin,
  rollFx,
  oppName,
  oppInitial,
  oppAvatar,
  oppMuted,
  onToggleOppMute,
  oppBubble,
  myBubble,
  onRoll,
  onMove,
  onUndo,
}: {
  snap: BgSnapshot;
  diceSkin: DiceTheme;
  /** dice values announced by the roll FX — available a beat before the snapshot settles */
  rollFx: { dice: [number, number]; by: 0 | 1 } | null;
  oppName: string;
  oppInitial: string;
  /** v56: عکس پروفایل حریف واقعی — ربات‌ها آواتار قطعی دارند */
  oppAvatar?: GuestAv;
  oppMuted: boolean;
  onToggleOppMute: () => void;
  oppBubble?: { id: number; text: string };
  myBubble?: { id: number; text: string };
  onRoll: () => void;
  onMove: (from: BgLoc, to: BgLoc) => void;
  onUndo: () => void;
}) {
  const [selected, setSelected] = useState<BgLoc | null>(null);
  const { t, isFa } = useLang();

  const isPlayerTurn = snap.phase === "playerTurn" && snap.turn === 0 && !snap.paused;
  const canRoll = snap.phase === "rolling" && snap.turn === 0 && !snap.rolling && !snap.paused;

  const validSources = useMemo(() => {
    const s = new Set<BgLoc>();
    if (!isPlayerTurn) return s;
    for (const m of snap.legalMoves) s.add(m.from);
    return s;
  }, [isPlayerTurn, snap.legalMoves]);

  const targets = useMemo(() => {
    const map = new Map<BgLoc, { hit: boolean; die: number }>();
    if (!isPlayerTurn || selected === null) return map;
    for (const m of snap.legalMoves) if (m.from === selected) map.set(m.to, { hit: m.hit, die: m.die });
    return map;
  }, [isPlayerTurn, selected, snap.legalMoves]);

  /** Smart auto-selection: bar first, otherwise the unique legal source. */
  useEffect(() => {
    if (!isPlayerTurn) {
      setSelected(null);
      return;
    }
    if (snap.bar[0] > 0 && snap.legalMoves.some((m) => m.from === -1)) {
      setSelected(-1);
      return;
    }
    const srcs = new Set<BgLoc>();
    for (const m of snap.legalMoves) srcs.add(m.from);
    setSelected((prev) => {
      if (prev !== null && srcs.has(prev)) return prev;
      return srcs.size === 1 ? [...srcs][0] : null;
    });
  }, [isPlayerTurn, snap.bar, snap.legalMoves]);

  const bestMoveFrom = (from: BgLoc) => {
    const opts = snap.legalMoves.filter((m) => m.from === from);
    return [...opts].sort(
      (a, b) =>
        Number(b.hit) - Number(a.hit) ||
        Number(b.to === 24) - Number(a.to === 24) ||
        b.die - a.die
    )[0];
  };

  const handlePoint = (idx: BgLoc) => {
    if (!isPlayerTurn) return;
    if (selected !== null && targets.has(idx)) {
      onMove(selected, idx);
      return;
    }
    if (validSources.has(idx)) {
      if (selected === idx) {
        const best = bestMoveFrom(idx);
        if (best) onMove(idx, best.to);
        return;
      }
      setSelected(idx);
      return;
    }
    setSelected(null);
  };

  /* ——— on-board dice state machine ———
     waiting (phase "rolling", not tumbling): blank pulsing dice, click = roll
     tumbling (snap.rolling): 3D toss from the roller's side, lands on the felt
     afterwards: settled values; spent dice sink & fade                   */
  const aiTurn = snap.turn === 1;
  const waiting = snap.phase === "rolling" && !snap.rolling;
  const shown = snap.rolling && rollFx ? rollFx.dice : snap.dice;
  const [d1, d2] = shown;
  const isDouble = d1 === d2;
  const liveRoll = snap.phase === "playerTurn" || snap.phase === "aiTurn";
  const left = liveRoll ? [...snap.diceLeft] : [];
  const d1Used = liveRoll && left.length > 0 && !left.includes(d1);
  const i1 = left.indexOf(d1);
  if (i1 >= 0) left.splice(i1, 1);
  const d2Used = liveRoll && left.length > 0 && !left.includes(d2);
  const rollKey = snap.turnsCount * 2 + snap.turn;
  const spots = aiTurn ? AI_SPOTS : ME_SPOTS;
  const dieValue1 = waiting ? 0 : d1;
  const dieValue2 = waiting ? 0 : d2;

  const canBearNow = targets.has(24);

  // Newest table-chat message takes over the hint slot (always one tidy line).
  const oppMsg = !oppMuted && oppBubble ? { ...oppBubble, who: oppName } : null;
  const myMsg = myBubble ? { ...myBubble, who: t("شما", "You") } : null;
  const lastMsg =
    oppMsg && myMsg ? (myMsg.id > oppMsg.id ? myMsg : oppMsg) : (myMsg ?? oppMsg);

  const renderPoint = (idx: number, isTop: boolean) => {
    const val = snap.points[idx];
    const isPlayer = val > 0;
    const count = Math.abs(val);
    const shown = Math.min(count, 5);
    const isSrc = validSources.has(idx);
    const isSel = selected === idx;
    const tgt = targets.get(idx);
    const isLast = snap.lastMove && (snap.lastMove.to === idx || snap.lastMove.from === idx);

    return (
      <button
        key={idx}
        type="button"
        className={[
          "bg-pt",
          isTop ? "top" : "bot",
          idx % 2 === 0 ? "dark" : "light",
          isSrc ? "src" : "",
          isSel ? "sel" : "",
          tgt ? (tgt.hit ? "tgt-hit" : "tgt") : "",
          isLast ? "last" : "",
        ].join(" ")}
        onClick={() => handlePoint(idx)}
        aria-label={t(`خانه ${idx + 1}، ${count} مهره`, `Point ${idx + 1}, ${count} checkers`)}
      >
        <span className="bg-tri" aria-hidden />
        <span className="bg-pt-num">{idx + 1}</span>
        <span className={`bg-stack ${isTop ? "down" : "up"}`} aria-hidden>
          {Array.from({ length: shown }, (_, i) => (
            <span
              key={i}
              className={`bgc ${isPlayer ? "me" : "ai"}`}
            >
              {i === shown - 1 && count > 5 && <em className="chk-cnt">{count}</em>}
            </span>
          ))}
        </span>
        {tgt && <span className={`bg-dest ${tgt.hit ? "hit" : ""}`} aria-hidden>{tgt.hit ? "✕" : tgt.die}</span>}
      </button>
    );
  };

  return (
    <div className="bgv2-shell">
      {/* ——— Scoreboard strip: opponent | roll station | you ——— */}
      <div className="bgv2-top">
        <button
          type="button"
          className={`bgv2-player ai ${snap.turn === 1 && !snap.paused ? "turn" : ""} ${oppMuted ? "muted" : ""}`}
          onClick={onToggleOppMute}
          title={oppMuted ? t("وصل کردن چت حریف", "Unmute opponent chat") : t("میوت کردن چت حریف", "Mute opponent chat")}
        >
          <span className={`bgv2-av dark ${oppAvatar ? "has-photo" : ""}`}>
            {oppAvatar ? (
              <img
                src={oppAvatar.img ?? AVATARS[Math.max(0, Math.min(AVATARS.length - 1, oppAvatar.i ?? 0))].img}
                alt={oppName}
                draggable={false}
                data-testid="opp-photo"
                style={oppAvatar.img ? undefined : { filter: `hue-rotate(${oppAvatar.h ?? 0}deg) saturate(1.12)` }}
              />
            ) : (
              oppInitial
            )}
          </span>
          <span className="bgv2-pname">
            <b className="bgv2-nm">{oppName}</b>
            <small className="bgv2-sub">{oppMuted ? t("میوت", "Muted") : `${t("پیپ", "Pips")} ${snap.pips[1]}`}</small>
          </span>
          {snap.turn === 1 && !snap.paused && <span className="think"><i /><i /><i /></span>}
        </button>

        <div className="bgv2-center">
          {canRoll ? (
            <button type="button" className="btn bgv2-roll" onClick={onRoll}>
              {I.dice}
              <span>{t("تاس بریز", "Roll")}</span>
            </button>
          ) : (
            <span className={`bgv2-status ${isPlayerTurn ? "mine" : aiTurn ? "ai" : ""}`}>
              {snap.statusText || "…"}
            </span>
          )}
        </div>

        <div className={`bgv2-player me ${snap.turn === 0 && !snap.paused ? "turn" : ""}`}>
          <span className="bgv2-av light">{isFa ? "ش" : "Y"}</span>
          <span className="bgv2-pname">
            <b className="bgv2-nm">{t("شما", "You")}</b>
            <small className="bgv2-sub">{t("پیپ", "Pips")} {snap.pips[0]}</small>
          </span>
        </div>
      </div>

      {/* Action bar: Undo + turn hint (always one tidy line) */}
      <div className="bgv2-actionbar">
        {snap.canUndo ? (
          <button type="button" className="bgv2-undo" onClick={onUndo} title={t("برگرداندن حرکت (Z)", "Undo move (Z)")}>
            {I.undo}
            <span>{t("برگردان", "Undo")}</span>
          </button>
        ) : (
          <span className={`bgv2-turnchip ${snap.turn === 0 ? "me" : "ai"}`}>
            <i />
            {snap.paused ? t("توقف", "Paused") : snap.turn === 0 ? t("نوبت شما", "Your turn") : t(`نوبت ${oppName}`, `${oppName}'s turn`)}
          </span>
        )}
        {lastMsg ? (
          <span className="bgv2-hint has-msg" key={lastMsg.id}>
            <b className="bgv2-msg-from">{lastMsg.who}</b>
            <span className="bgv2-msg-text">{lastMsg.text}</span>
          </span>
        ) : (
          <span className="bgv2-hint">
            {isPlayerTurn
              ? selected === -1
                ? t("مهرهٔ بار را به خانهٔ روشن وارد کنید", "Enter a bar checker onto a lit point")
                : selected !== null
                  ? t("روی خانهٔ سبز بزنید یا دوباره روی مهره", "Tap a green point or tap the checker again")
                  : t("مهرهٔ درخشان را انتخاب کنید", "Pick a glowing checker")
              : canRoll || snap.phase === "rolling"
                ? t("روی «تاس بریز» بزنید یا تاس را روی تخته لمس کنید", "Tap “Roll” or touch the dice on the board")
                : t("کمی صبر کنید…", "Just a moment…")}
          </span>
        )}
        {snap.hits[0] > 0 && <span className="bgv2-hitchip">{t("زدن:", "Hits:")} {snap.hits[0]}</span>}
      </div>

      {/* ——— Board ——— */}
      <div className="bgv2-board" dir="ltr">
        {/* AI bear-off tray */}
        <div className="bgv2-tray ai" title={`${t("خارج‌شده حریف:", "Opponent borne off:")} ${snap.off[1]}`}>
          <span className="bgv2-tray-n">{snap.off[1]}</span>
          <span className="bgv2-tray-slots">
            {Array.from({ length: 15 }, (_, i) => (
              <i key={i} className={`tray-piece dark ${i < snap.off[1] ? "full" : ""}`} />
            ))}
          </span>
          <span className="bgv2-tray-cap">{t("خارج", "Off")}</span>
        </div>

        <div className="bgv2-half">
          <div className="bgv2-row top">{TOP_LEFT.map((i) => renderPoint(i, true))}</div>
          <div className="bgv2-midline" aria-hidden />
          <div className="bgv2-row bot">{BOT_LEFT.map((i) => renderPoint(i, false))}</div>
        </div>

        {/* Center bar */}
        <div className="bgv2-bar">
          <button
            type="button"
            className={`bgv2-barzone ai ${snap.bar[1] > 0 ? "has" : ""}`}
            title={`${t("بار حریف:", "Opponent bar:")} ${snap.bar[1]}`}
            tabIndex={-1}
          >
            {snap.bar[1] > 0 && (
              <span className="bgc ai">
                <em className="chk-cnt">{snap.bar[1]}</em>
              </span>
            )}
          </button>
          <span className="bgv2-bar-label">BAR</span>
          <button
            type="button"
            className={`bgv2-barzone me ${snap.bar[0] > 0 ? "has" : ""} ${validSources.has(-1) ? "src" : ""} ${selected === -1 ? "sel" : ""}`}
            onClick={() => handlePoint(-1)}
            title={`${t("بار شما:", "Your bar:")} ${snap.bar[0]}`}
          >
            {snap.bar[0] > 0 && (
              <span className="bgc me">
                <em className="chk-cnt">{snap.bar[0]}</em>
              </span>
            )}
          </button>
        </div>

        <div className="bgv2-half">
          <div className="bgv2-row top">{TOP_RIGHT.map((i) => renderPoint(i, true))}</div>
          <div className="bgv2-midline" aria-hidden />
          <div className="bgv2-row bot">{BOT_RIGHT.map((i) => renderPoint(i, false))}</div>
        </div>

        {/* Player bear-off tray — clickable target */}
        <button
          type="button"
          className={`bgv2-tray me ${canBearNow ? "tgt" : ""}`}
          onClick={() => handlePoint(24)}
          title={t("خروج مهره (Bear-off)", "Bear-off tray")}
        >
          <span className="bgv2-tray-n">{snap.off[0]}</span>
          <span className="bgv2-tray-slots">
            {Array.from({ length: 15 }, (_, i) => (
              <i key={i} className={`tray-piece light ${i < snap.off[0] ? "full" : ""}`} />
            ))}
          </span>
          <span className="bgv2-tray-cap">{canBearNow ? t("خروج!", "Bear off!") : t("خارج", "Off")}</span>
        </button>

        {/* ——— on-board dice: tossed onto the felt, land INSIDE the board ——— */}
        <div
          className={`bg-dice-board ${canRoll ? "ready" : ""} ${aiTurn ? "ai" : ""} ${snap.paused ? "frozen" : ""}`}
          data-dice={diceSkin}
        >
          <DieCube
            value={dieValue1}
            rolling={snap.rolling}
            used={d1Used}
            side={aiTurn ? 1 : 0}
            rollKey={rollKey}
            spot={spots[0]}
            clickable={canRoll}
            onRoll={onRoll}
          />
          <DieCube
            value={dieValue2}
            rolling={snap.rolling}
            used={d2Used}
            side={aiTurn ? 1 : 0}
            rollKey={rollKey}
            spot={spots[1]}
            clickable={canRoll}
            onRoll={onRoll}
          />
          {isDouble && liveRoll && snap.diceLeft.length > 0 && (
            <span className="bgv2-double">×{snap.diceLeft.length}</span>
          )}
        </div>
      </div>
    </div>
  );
}
