/* Tiny WebAudio synth for game feedback. All sounds, no assets. */

/* v81: بلندی صدا + سکوت شبانه از استودیو به‌روزرسانی پنل مدیریت */
import { tuneNum, tuneBool } from "@/lib/tune";

const MUTE_KEY = "hokm3d-muted";

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = false;
try {
  muted = localStorage.getItem(MUTE_KEY) === "1";
} catch {
  muted = false;
}

function ac(): AudioContext | null {
  try {
    if (!ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    }
    // iOS Safari can transition AudioContext into "interrupted" after backgrounding
    if (ctx.state !== "running") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/** v81: بلندی اصلی (۱۰..۱۰۰٪) + سکوت شبانهٔ ۲۳ تا ۷ صبح
 *  v82: تریم گین اصلی (sndMaster) — ضریب نهایی روی همهٔ افکت‌ها */
function masterVol(): number {
  const trim = Math.max(0.2, Math.min(1.5, tuneNum("sndMaster", 100) / 100));
  const vol = Math.max(0.1, Math.min(1, (tuneNum("uiSoundVol", 50) / 100 / 0.5 * 0.5) * trim));
  if (tuneBool("secNightQuiet", false)) {
    try {
      const h = new Date().getHours();
      if (h >= 23 || h < 7) return 0;
    } catch {
      /* بی‌اهمیت */
    }
  }
  return vol;
}

interface ToneOpts {
  type?: OscillatorType;
  vol?: number;
  delay?: number;
  slide?: number; // Hz drift over duration
  attack?: number;
}

function tone(freq: number, dur: number, opts: ToneOpts = {}) {
  const c = ac();
  if (!c || !master || muted) return;
  const vol0 = masterVol();
  if (vol0 <= 0) return;
  try {
    const { type = "sine", vol = 0.25, delay = 0, slide = 0, attack = 0.006 } = opts;
    const t0 = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol * vol0, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(master);
    osc.onended = () => {
      try {
        osc.disconnect();
        g.disconnect();
      } catch {
        /* noop */
      }
    };
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  } catch {
    /* noop */
  }
}

let noiseBuf: AudioBuffer | null = null;
function noise(dur: number, opts: { vol?: number; freq?: number; delay?: number } = {}) {
  const c = ac();
  if (!c || !master || muted) return;
  const vol0 = masterVol();
  if (vol0 <= 0) return;
  try {
    const { vol = 0.2, freq = 1600, delay = 0 } = opts;
    if (!noiseBuf) {
      const len = Math.max(1, Math.round(c.sampleRate * 0.4));
      noiseBuf = c.createBuffer(1, len, c.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const t0 = c.currentTime + delay;
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const f = c.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = freq;
    f.Q.value = 0.9;
    const g = c.createGain();
    g.gain.setValueAtTime(vol * vol0, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f).connect(g).connect(master);
    src.onended = () => {
      try {
        src.disconnect();
        f.disconnect();
        g.disconnect();
      } catch {
        /* noop */
      }
    };
    src.start(t0);
    src.stop(t0 + dur + 0.05);
  } catch {
    /* noop */
  }
}

let lastDeal = 0;

export const sfx = {
  unlock() {
    ac();
  },
  isMuted: () => muted,
  toggleMuted(): boolean {
    muted = !muted;
    try {
      localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
    } catch {
      /* noop */
    }
    return muted;
  },
  click() {
    if (!tuneBool("sndUi", true)) return; /* v82 */
    tone(760, 0.07, { type: "triangle", vol: 0.16 });
    tone(1240, 0.05, { type: "sine", vol: 0.07, delay: 0.02 });
  },
  hoverTick() {
    if (!tuneBool("sndUi", true)) return; /* v82 */
    tone(980, 0.03, { type: "sine", vol: 0.05 });
  },
  deal() {
    const now = performance.now();
    if (now - lastDeal < 45) return;
    lastDeal = now;
    if (!tuneBool("sndCards", true) || !tuneBool("cardDealSound", true)) return; /* v82 */
    noise(0.06, { vol: 0.3, freq: 2200 });
    tone(340, 0.05, { type: "triangle", vol: 0.06, slide: -80 });
  },
  shuffle() {
    if (!tuneBool("sndCards", true)) return; /* v82 */
    for (let i = 0; i < 4; i++) noise(0.08, { vol: 0.22, freq: 1400 + i * 300, delay: i * 0.07 });
  },
  play() {
    if (!tuneBool("sndCards", true)) return; /* v82 */
    tone(210, 0.09, { type: "triangle", vol: 0.3, slide: -70 });
    noise(0.045, { vol: 0.25, freq: 900 });
  },
  turn() {
    if (!tuneBool("sndCards", true) || !tuneBool("cardTurnSound", true)) return; /* v82 */
    tone(640, 0.05, { type: "sine", vol: 0.07 });
  },
  coin() {
    if (!tuneBool("sndCoin", true) || !tuneBool("cardCoinSound", true)) return; /* v82 */
    tone(988, 0.07, { type: "square", vol: 0.05 });
    tone(1319, 0.16, { type: "square", vol: 0.05, delay: 0.07 });
  },
  cut() {
    if (!tuneBool("sndCards", true)) return; /* v82 */
    tone(190, 0.14, { type: "sawtooth", vol: 0.16, slide: -70 });
    noise(0.12, { vol: 0.18, freq: 700 });
  },
  dice() {
    if (!tuneBool("sndCards", true)) return; /* v82 */
    for (let i = 0; i < 5; i++) {
      noise(0.045, { vol: 0.22 - i * 0.025, freq: 1700 + i * 320, delay: i * 0.06 });
      tone(420 + (i % 3) * 140, 0.04, { type: "triangle", vol: 0.11, delay: i * 0.06, slide: -120 });
    }
  },
  checker() {
    tone(270, 0.055, { type: "triangle", vol: 0.24, slide: -110 });
    noise(0.03, { vol: 0.2, freq: 1200 });
  },
  hit() {
    tone(150, 0.14, { type: "sawtooth", vol: 0.2, slide: -60 });
    noise(0.08, { vol: 0.25, freq: 650 });
  },
  illegal() {
    if (!tuneBool("sndAlarm", true)) return; /* v82 */
    tone(130, 0.16, { type: "sawtooth", vol: 0.16, slide: -45 });
    tone(98, 0.18, { type: "square", vol: 0.08, delay: 0.03, slide: -30 });
  },
  trump() {
    tone(392, 0.14, { type: "triangle", vol: 0.24 });
    tone(523, 0.2, { type: "triangle", vol: 0.24, delay: 0.11 });
    tone(659, 0.26, { type: "sine", vol: 0.16, delay: 0.22 });
    noise(0.25, { vol: 0.08, freq: 3200, delay: 0.2 });
  },
  trickWin() {
    const notes = [523, 659, 784];
    notes.forEach((n, i) => tone(n, 0.14, { type: "triangle", vol: 0.2, delay: i * 0.07 }));
  },
  trickLose() {
    if (!tuneBool("sndLose", true)) return; /* v82 */
    tone(330, 0.14, { type: "triangle", vol: 0.16 });
    tone(262, 0.2, { type: "triangle", vol: 0.16, delay: 0.1 });
  },
  handWin() {
    if (!tuneBool("sndWin", true)) return; /* v82 */
    const notes = [523, 659, 784, 1047];
    notes.forEach((n, i) => tone(n, 0.2, { type: "triangle", vol: 0.24, delay: i * 0.1 }));
    noise(0.5, { vol: 0.1, freq: 4000, delay: 0.3 });
  },
  handLose() {
    const notes = [392, 330, 262, 196];
    notes.forEach((n, i) => tone(n, 0.22, { type: "triangle", vol: 0.18, delay: i * 0.12 }));
  },
  matchWin() {
    const seq = [523, 523, 659, 784, 659, 1047];
    seq.forEach((n, i) =>
      tone(n, i === seq.length - 1 ? 0.6 : 0.16, { type: "triangle", vol: 0.26, delay: i * 0.14 })
    );
    noise(0.9, { vol: 0.12, freq: 5000, delay: 0.6 });
  },
  matchLose() {
    const seq = [330, 311, 262, 196];
    seq.forEach((n, i) => tone(n, 0.4, { type: "sawtooth", vol: 0.1, delay: i * 0.24 }));
  },
  pause() {
    tone(500, 0.08, { type: "sine", vol: 0.14 });
    tone(350, 0.1, { type: "sine", vol: 0.12, delay: 0.07 });
  },
  resume() {
    tone(350, 0.08, { type: "sine", vol: 0.14 });
    tone(500, 0.1, { type: "sine", vol: 0.12, delay: 0.07 });
  },
  start() {
    if (!tuneBool("sndStart", true)) return; /* v82 */
    tone(262, 0.12, { type: "triangle", vol: 0.2 });
    tone(392, 0.12, { type: "triangle", vol: 0.2, delay: 0.09 });
    tone(523, 0.22, { type: "triangle", vol: 0.24, delay: 0.18 });
    noise(0.3, { vol: 0.14, freq: 2400, delay: 0.1 });
  },
};
