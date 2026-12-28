import { useEffect, useRef, useState } from "react";
import {
  FlickballEngine, FbSnapshot, FbPiece, FbTeam,
  PITCH_W, PITCH_H, GOAL_W, GOAL_DEPTH, GOALS_TO_WIN, MAX_DRAG, MAX_SPEED,
} from "../game/flickball";
import { fmtNum } from "../game/format";
import { I } from "./icons";

/* ————— flag discs (drawn on canvas) ————— */

function drawIranDisc(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, active: boolean) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  // green / white / red stripes
  ctx.fillStyle = "#239f55"; ctx.fillRect(x - r, y - r, r * 2, (r * 2) / 3);
  ctx.fillStyle = "#f4f4ef"; ctx.fillRect(x - r, y - r / 3, r * 2, (r * 2) / 3);
  ctx.fillStyle = "#da0000"; ctx.fillRect(x - r, y + r / 3, r * 2, (r * 2) / 3);
  ctx.restore();
  ring(ctx, x, y, r, active, "#2fe08c");
}

function drawBrazilDisc(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, active: boolean) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = "#ffdf3c"; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  // green band
  ctx.fillStyle = "#159b3f";
  ctx.beginPath();
  ctx.moveTo(x - r, y - r * 0.55);
  ctx.lineTo(x + r, y - r * 0.05);
  ctx.lineTo(x - r, y + r * 0.6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#0b3f8f";
  ctx.beginPath();
  ctx.arc(x + r * 0.15, y + r * 0.25, r * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ring(ctx, x, y, r, active, "#ffd94a");
}

function ring(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, active: boolean, color: string) {
  // base border
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.lineWidth = Math.max(1.6, r * 0.14);
  ctx.strokeStyle = "rgba(20,16,8,.85)";
  ctx.stroke();
  // gloss
  ctx.beginPath();
  ctx.arc(x - r * 0.3, y - r * 0.36, r * 0.42, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,.22)";
  ctx.fill();
  if (active) {
    ctx.beginPath();
    ctx.arc(x, y, r + 3.2, 0, Math.PI * 2);
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = color;
    ctx.setLineDash([4, 3.4]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawBall(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.5, r * 0.2, x, y, r);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(1, "#c9c4b8");
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = "rgba(30,26,18,.6)";
  ctx.stroke();
  // pentagon hint
  ctx.fillStyle = "#2b2b30";
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    const px = x + Math.cos(a) * r * 0.52;
    const py = y + Math.sin(a) * r * 0.52;
    ctx.beginPath();
    ctx.arc(px, py, r * 0.17, 0, Math.PI * 2);
    ctx.fill();
  }
}

/* ————— the game screen ————— */

export function FlickFootball({
  snap, engine, playerName, coinsReward, muted, onToggleMute, onLeave, onRestart,
}: {
  snap: FbSnapshot;
  engine: FlickballEngine;
  playerName: string;
  coinsReward: number;
  muted: boolean;
  onToggleMute: () => void;
  onLeave: () => void;
  onRestart: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const pitchRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ id: string; sx: number; sy: number; dx: number; dy: number } | null>(null);
  const [dragging, setDragging] = useState<{ dx: number; dy: number; power: number } | null>(null);
  const [scale, setScale] = useState(1);
  const [passToast, setPassToast] = useState<{ key: number; extra: boolean; mine: boolean } | null>(null);
  const passTimerRef = useRef<number | null>(null);

  /* ——— pass celebration (v17) ——— */
  useEffect(() => {
    const show = (extra: boolean, team: FbTeam) => {
      if (passTimerRef.current) window.clearTimeout(passTimerRef.current);
      setPassToast({ key: Date.now(), extra, mine: team === 0 });
      passTimerRef.current = window.setTimeout(() => setPassToast(null), 1600);
    };
    const unPass = engine.onFx((e) => {
      if (e.type === "pass") show(false, e.team);
      else if (e.type === "passTurn") show(true, e.team);
    });
    return () => {
      unPass();
      if (passTimerRef.current) window.clearTimeout(passTimerRef.current);
    };
  }, [engine]);

  /* ——— resize to fit ——— */
  useEffect(() => {
    const fit = () => {
      const wrap = pitchRef.current;
      const cv = canvasRef.current;
      if (!wrap || !cv) return;
      const avail = Math.min(wrap.clientWidth, 460);
      const availH = wrap.clientHeight;
      if (avail < 80 || availH < 80) return;
      let w = avail;
      let h = (w * PITCH_H) / PITCH_W;
      if (h > availH) {
        h = availH;
        w = (h * PITCH_W) / PITCH_H;
      }
      const dpr = Math.min(2.5, window.devicePixelRatio || 1);
      cv.style.width = `${Math.round(w)}px`;
      cv.style.height = `${Math.round(h)}px`;
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      setScale(w / PITCH_W);
    };
    fit();
    const ro = new ResizeObserver(fit);
    if (pitchRef.current) ro.observe(pitchRef.current);
    window.addEventListener("resize", fit);
    return () => { ro.disconnect(); window.removeEventListener("resize", fit); };
  }, []);

  /* ——— render loop ——— */
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const loop = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      engine.tick(dt);
      draw(t);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, scale]);

  function draw(time: number) {
    const cv = canvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const dpr = cv.width / (parseFloat(cv.style.width) || PITCH_W);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const W = PITCH_W, H = PITCH_H;
    ctx.clearRect(0, 0, W, H);

    // surround
    ctx.fillStyle = "#101a14";
    ctx.fillRect(0, 0, W, H);

    // pitch stripes
    const stripe = H / 9;
    for (let i = 0; i < 9; i++) {
      ctx.fillStyle = i % 2 ? "#1e8a4c" : "#1b7f45";
      ctx.fillRect(0, i * stripe, W, stripe);
    }
    // subtle vignette
    const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.2, W / 2, H / 2, H * 0.75);
    vg.addColorStop(0, "rgba(255,255,255,.05)");
    vg.addColorStop(1, "rgba(0,0,0,.28)");
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);

    // lines
    ctx.strokeStyle = "rgba(240,255,244,.8)";
    ctx.lineWidth = 2;
    ctx.strokeRect(7, 7, W - 14, H - 14);
    ctx.beginPath();
    ctx.moveTo(7, H / 2);
    ctx.lineTo(W - 7, H / 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, 2.6, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(240,255,244,.85)";
    ctx.fill();
    // penalty boxes
    const boxW = GOAL_W + 56;
    ctx.strokeRect((W - boxW) / 2, 7, boxW, 52);
    ctx.strokeRect((W - boxW) / 2, H - 59, boxW, 52);

    // VIP watermark
    ctx.save();
    ctx.globalAlpha = 0.10;
    ctx.fillStyle = "#ffd94a";
    ctx.font = "900 30px Lalezar, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("VIP GaMe", W / 2, H / 2 - 52);
    ctx.restore();

    // goals + nets
    drawGoal(ctx, W / 2, 0, true);
    drawGoal(ctx, W / 2, H, false);

    // pieces
    const active = snap.phase === "aim" && snap.turn === 0;
    for (const p of snap.pieces) {
      // shadow
      ctx.beginPath();
      ctx.ellipse(p.x + 1.5, p.y + 2.6, p.r * 0.94, p.r * 0.68, 0, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(0,0,0,.35)";
      ctx.fill();
      if (p.team === 2) drawBall(ctx, p.x, p.y, p.r);
      else if (p.team === 0) drawIranDisc(ctx, p.x, p.y, p.r, active && !p.gk);
      else drawBrazilDisc(ctx, p.x, p.y, p.r, snap.phase === "aim" && snap.turn === 1 && !p.gk);
      if (p.gk) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r + 1.6, 0, Math.PI * 2);
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = "rgba(243,210,124,.9)";
        ctx.stroke();
        // glove hint
        ctx.fillStyle = "rgba(243,210,124,.95)";
        ctx.font = `700 ${Math.round(p.r * 0.72)}px sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("✋", p.x, p.y + 0.5);
      }
    }

    // aim trajectory
    const drag = dragRef.current;
    if (drag && dragging) {
      const p = snap.pieces.find((q) => q.id === drag.id);
      if (p) {
        const ex = p.x - drag.dx;
        const ey = p.y - drag.dy;
        const power = dragging.power;
        ctx.save();
        ctx.setLineDash([7, 6]);
        ctx.lineDashOffset = -((time / 40) % 13);
        ctx.strokeStyle = power > 0.85 ? "#ff9d5c" : "#f3d27c";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.setLineDash([]);
        // arrow head
        const ang = Math.atan2(ey - p.y, ex - p.x);
        ctx.translate(ex, ey);
        ctx.rotate(ang);
        ctx.fillStyle = power > 0.85 ? "#ff9d5c" : "#f3d27c";
        ctx.beginPath();
        ctx.moveTo(9, 0);
        ctx.lineTo(-5, 5.5);
        ctx.lineTo(-5, -5.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        // power ring
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r + 7, -Math.PI / 2, -Math.PI / 2 + power * Math.PI * 2);
        ctx.strokeStyle = power > 0.85 ? "#ff9d5c" : "#48e090";
        ctx.lineWidth = 3.4;
        ctx.stroke();
      }
    }
  }

  function drawGoal(ctx: CanvasRenderingContext2D, cx: number, lineY: number, top: boolean) {
    const hw = GOAL_W / 2;
    const depth = GOAL_DEPTH;
    const dir = top ? 1 : -1; // nets are painted inward, inside the pitch
    // net box
    ctx.save();
    ctx.fillStyle = "rgba(12,20,14,.88)";
    ctx.fillRect(cx - hw, top ? 0 : PITCH_H - depth, hw * 2, depth);
    ctx.strokeStyle = "rgba(235,245,238,.4)";
    ctx.lineWidth = 1;
    for (let x = cx - hw; x <= cx + hw; x += 9) {
      ctx.beginPath();
      ctx.moveTo(x, top ? 0 : PITCH_H - depth);
      ctx.lineTo(x, top ? depth : PITCH_H);
      ctx.stroke();
    }
    for (let i = 0; i <= depth; i += 9) {
      const yy = top ? i : PITCH_H - i;
      ctx.beginPath();
      ctx.moveTo(cx - hw, yy);
      ctx.lineTo(cx + hw, yy);
      ctx.stroke();
    }
    ctx.restore();
    // golden frame
    ctx.strokeStyle = "#f3d27c";
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(cx - hw, lineY);
    ctx.lineTo(cx - hw, lineY + dir * depth);
    ctx.lineTo(cx + hw, lineY + dir * depth);
    ctx.lineTo(cx + hw, lineY);
    ctx.stroke();
    // posts
    ctx.fillStyle = "#ffd94a";
    ctx.beginPath();
    ctx.arc(cx - hw, lineY, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx + hw, lineY, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }

  /* ——— pointer input ——— */

  const logicalFromNative = (e: PointerEvent): { x: number; y: number } => {
    const cv = canvasRef.current;
    if (!cv) return { x: -999, y: -999 };
    const rect = cv.getBoundingClientRect();
    const s = rect.width / PITCH_W;
    return { x: (e.clientX - rect.left) / s, y: (e.clientY - rect.top) / s };
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (snap.phase !== "aim" || snap.turn !== 0 || snap.paused) return;
    const p = logicalFromNative(e.nativeEvent);
    let hit: FbPiece | undefined;
    let best = 1e9;
    for (const q of snap.pieces) {
      if (q.team !== 0) continue;
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      if (d < q.r + 14 && d < best) { best = d; hit = q; }
    }
    if (!hit) return;
    dragRef.current = { id: hit.id, sx: p.x, sy: p.y, dx: 0, dy: 0 };
    setDragging({ dx: 0, dy: 0, power: 0 });
  };

  /* window-level drag tracking — release may happen outside the canvas */
  useEffect(() => {
    const move = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      const p = logicalFromNative(e);
      let dx = p.x - drag.sx;
      let dy = p.y - drag.sy;
      const d = Math.hypot(dx, dy);
      if (d > MAX_DRAG) { dx = (dx / d) * MAX_DRAG; dy = (dy / d) * MAX_DRAG; }
      drag.dx = dx;
      drag.dy = dy;
      setDragging({ dx, dy, power: Math.min(1, d / MAX_DRAG) });
    };
    const up = () => {
      const drag = dragRef.current;
      if (!drag) return;
      dragRef.current = null;
      setDragging(null);
      const sp = Math.hypot(drag.dx, drag.dy) * (MAX_SPEED / MAX_DRAG);
      if (sp < 40) return;
      engine.flick(drag.id, -drag.dx * (MAX_SPEED / MAX_DRAG), -drag.dy * (MAX_SPEED / MAX_DRAG));
    };
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, [engine]);

  const me = snap.score[0];
  const them = snap.score[1];
  const myTurn = snap.phase === "aim" && snap.turn === 0 && !snap.paused;
  const goalBanner = snap.phase === "goalPause" && snap.lastGoal !== null;
  const over = snap.phase === "over";
  const won = snap.winner === 0;

  return (
    <div className="fb-root" ref={wrapRef}>
      {/* ——— scoreboard ——— */}
      <div className="fb-scoreboard">
        <div className="fb-side me">
          <span className="fb-flag f-iran" />
          <span className="fb-name">{playerName || "شما"}</span>
        </div>
        <div className="fb-score-num" dir="ltr">
          <b className={goalBanner && snap.lastGoal === 0 ? "flash" : ""}>{me}</b>
          <i>–</i>
          <b className={goalBanner && snap.lastGoal === 1 ? "flash" : ""}>{them}</b>
        </div>
        <div className="fb-side opp">
          <span className="fb-name">{engine.opponentName}</span>
          <span className="fb-flag f-bra" />
        </div>
      </div>

      <div className="fb-status-row">
        <span className={`fb-turn-pill ${myTurn ? "mine" : ""}`}>
          {over
            ? "پایان مسابقه"
            : goalBanner
              ? snap.lastGoal === 0 ? "گُــل! عالی بود" : "گل خوردی…"
              : snap.paused
                ? "بازی متوقف است"
                : myTurn
                  ? "نوبت شماست — یک مهره را بکش و رها کن"
                  : "نوبت حریف…"}
        </span>
        <span className="fb-goal-target">گل برای برد: <b>{GOALS_TO_WIN}</b></span>
      </div>

      {/* ——— pitch ——— */}
      <div className="fb-pitch-wrap" ref={pitchRef}>
        <canvas
          ref={canvasRef}
          className="fb-canvas"
          onPointerDown={onPointerDown}
        />
        {goalBanner && (
          <div className={`fb-goal-banner ${snap.lastGoal === 0 ? "us" : "them"}`}>
            <b>گُــل!</b>
            <span>{snap.lastGoal === 0 ? "چه شوتِ قشنگی! ثبت شد" : "دروازهٔ شما باز شد"}</span>
          </div>
        )}
        {passToast && !goalBanner && !over && (
          <div
            key={passToast.key}
            className={`fb-pass-toast ${passToast.mine ? "mine" : "them"} ${passToast.extra ? "extra" : ""}`}
          >
            {passToast.extra
              ? (passToast.mine ? "پاسِ تمیز! یک نوبتِ اضافه داری" : "حریف پاس داد و نوبت گرفت")
              : (passToast.mine ? "پاس!" : "حریف: پاس!")}
          </div>
        )}
        {snap.paused && !over && (
          <div className="fb-pause-overlay">
            <div className="panel" style={{ maxWidth: 320 }}>
              <h2 className="display-title" style={{ fontSize: 26, margin: "0 0 6px" }}>بازی متوقف شد</h2>
              <p className="leave-text">هر وقت آماده بودی ادامه بده — نوبتِ <b>{myTurn ? "شما" : "حریف"}</b> محفوظ می‌ماند.</p>
              <div className="btn-row">
                <button className="btn" onClick={() => engine.togglePause()}>{I.play} ادامه</button>
                <button className="btn ghost" onClick={onLeave}>خروج از میز</button>
              </div>
            </div>
          </div>
        )}
        {over && (
          <div className="fb-over-overlay">
            <div className="panel fb-over-panel">
              <div className="overline-fa">فوتبال انگشتی · پایان مسابقه</div>
              <h2 className="display-title result-word" style={{ color: won ? "var(--gold-bright)" : "#ff9d8a", fontSize: "clamp(30px,7vw,42px)", margin: "2px 0 0" }}>
                {won ? "بردی!" : "باختی"}
              </h2>
              <div className="fb-over-score" dir="ltr">
                <span>{me}</span><i>–</i><span>{them}</span>
              </div>
              <p className="leave-text">
                {won
                  ? <>جایزهٔ برد: <b className="gold">{fmtNum(coinsReward)} میراگلد</b></>
                  : <>جایزهٔ شرکت: <b>{fmtNum(coinsReward)} میراگلد</b></>}
              </p>
              <div className="btn-row">
                <button className="btn" autoFocus onClick={onRestart}>{I.play} بازی دوباره</button>
                <button className="btn ghost" onClick={onLeave}>بازگشت به باشگاه</button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ——— controls ——— */}
      <div className="fb-controls">
        <button className="btn ghost sm-btn" onClick={onLeave} title="خروج از میز — خروج وسط بازی باخت ثبت می‌شود">{I.close} خروج</button>
        <button className="btn ghost sm-btn" onClick={() => engine.togglePause()}>{snap.paused ? I.play : I.pause} توقف</button>
        <button className="btn ghost sm-btn" onClick={onToggleMute}>{muted ? I.soundOff : I.soundOn} صدا</button>
        <button className="btn ghost sm-btn" onClick={onRestart}>{I.play} از نو</button>
      </div>

      <div className="fb-hint">
        <span>مهرهٔ خودت را بگیر، به عقب بکش و رها کن — اگر توپ به هم‌تیمی‌ات برسد «پاس» می‌شود و نوبتِ اضافه می‌گیری</span>
        <span className="fb-hint-teams"><i className="f-iran" /> ایران مقابل <i className="f-bra" /> برزیل</span>
      </div>
    </div>
  );
}
