/** Every sound is synthesised on the fly, so there is nothing to download. */

const KEY = "rj-muted";

interface Tone {
  f: number;
  to?: number;
  t: number;
  g: number;
  type?: OscillatorType;
  at?: number;
  pan?: number;
}

interface Hiss {
  f: number;
  to?: number;
  q?: number;
  t: number;
  g: number;
  type?: BiquadFilterType;
  at?: number;
  pan?: number;
}

/** Bayat-e Esfahan on D, for the little santur phrases. */
const NOTE = { a4: 440, d5: 587.3, e5: 659.3, f5: 698.5, g5: 784, a5: 880, bb5: 932.3, cs6: 1108.7, d6: 1174.7 };

export class Sound {
  muted = false;
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private lastShot = 0;
  private lastSplat = 0;

  constructor() {
    try {
      this.muted = localStorage.getItem(KEY) === "1";
    } catch {
      // Storage can be blocked inside an embedded page.
    }
  }

  /** Browsers only allow audio after a touch or click, so call this from one. */
  unlock(): void {
    if (!this.ctx) {
      try {
        this.ctx = new AudioContext({ latencyHint: "interactive" });
      } catch {
        return;
      }
      const squash = this.ctx.createDynamicsCompressor();
      squash.threshold.value = -14;
      squash.ratio.value = 5;
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.7;
      this.master.connect(squash).connect(this.ctx.destination);
      const len = this.ctx.sampleRate;
      this.noise = this.ctx.createBuffer(1, len, len);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    try {
      localStorage.setItem(KEY, muted ? "1" : "0");
    } catch {
      // Not worth telling anyone about.
    }
  }

  private route(node: AudioNode, pan = 0): void {
    if (pan) {
      const p = this.ctx!.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      node.connect(p).connect(this.master!);
    } else {
      node.connect(this.master!);
    }
  }

  private envelope(t0: number, t: number, g: number): GainNode {
    const node = this.ctx!.createGain();
    node.gain.setValueAtTime(0.0001, t0);
    node.gain.exponentialRampToValueAtTime(Math.max(0.0002, g), t0 + 0.004);
    node.gain.exponentialRampToValueAtTime(0.0001, t0 + t);
    return node;
  }

  private tone(o: Tone): void {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + (o.at ?? 0);
    const osc = this.ctx.createOscillator();
    osc.type = o.type ?? "sine";
    osc.frequency.setValueAtTime(o.f, t0);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t0 + o.t);
    const env = this.envelope(t0, o.t, o.g);
    osc.connect(env);
    this.route(env, o.pan);
    osc.start(t0);
    osc.stop(t0 + o.t + 0.03);
  }

  private hiss(o: Hiss): void {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + (o.at ?? 0);
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = this.ctx.createBiquadFilter();
    filter.type = o.type ?? "bandpass";
    filter.Q.value = o.q ?? 1;
    filter.frequency.setValueAtTime(o.f, t0);
    if (o.to) filter.frequency.exponentialRampToValueAtTime(o.to, t0 + o.t);
    const env = this.envelope(t0, o.t, o.g);
    src.connect(filter).connect(env);
    this.route(env, o.pan);
    src.start(t0, Math.random() * 0.8, o.t + 0.05);
  }

  /** The dry "pock" of a paintball marker. */
  shot(mk: number, gain = 1, pan = 0): void {
    const now = performance.now();
    if (gain < 0.04 || now - this.lastShot < 22) return;
    this.lastShot = now;
    const v = 0.94 + Math.random() * 0.12;
    if (mk === 2) {
      this.tone({ f: 190 * v, to: 52, t: 0.13, g: 0.55 * gain, pan });
      this.hiss({ f: 1300, to: 420, t: 0.13, g: 0.5 * gain, q: 0.7, pan });
    } else {
      const f = mk === 1 ? 360 : 290;
      this.tone({ f: f * v, to: 95, t: 0.055, g: 0.36 * gain, pan });
      this.hiss({ f: 2300 * v, to: 900, t: 0.045, g: 0.3 * gain, q: 0.9, pan });
    }
  }

  splat(gain = 1, pan = 0): void {
    const now = performance.now();
    if (gain < 0.05 || now - this.lastSplat < 30) return;
    this.lastSplat = now;
    const v = 0.8 + Math.random() * 0.4;
    this.hiss({ f: 950 * v, to: 190, t: 0.11, g: 0.26 * gain, type: "lowpass", q: 5, pan });
  }

  hit(): void {
    this.tone({ f: 1350, to: 1750, t: 0.05, g: 0.17, type: "triangle" });
  }

  blocked(): void {
    this.tone({ f: 520, to: 430, t: 0.09, g: 0.14, type: "triangle" });
  }

  hurt(): void {
    this.tone({ f: 170, to: 62, t: 0.16, g: 0.5 });
    this.hiss({ f: 700, to: 200, t: 0.18, g: 0.45, type: "lowpass", q: 4 });
  }

  kill(): void {
    this.tone({ f: NOTE.d5, t: 0.16, g: 0.2, type: "triangle" });
    this.tone({ f: NOTE.a5, t: 0.26, g: 0.2, type: "triangle", at: 0.07 });
    this.hiss({ f: 800, to: 160, t: 0.28, g: 0.35, type: "lowpass", q: 3 });
  }

  out(): void {
    this.tone({ f: 420, to: 105, t: 0.45, g: 0.32, type: "triangle" });
    this.hiss({ f: 900, to: 140, t: 0.4, g: 0.5, type: "lowpass", q: 3 });
  }

  toss(): void {
    this.hiss({ f: 500, to: 1500, t: 0.2, g: 0.16, q: 1.5 });
  }

  boom(gain = 1, pan = 0): void {
    this.tone({ f: 120, to: 36, t: 0.42, g: 0.85 * gain, pan });
    this.hiss({ f: 1500, to: 130, t: 0.5, g: 0.75 * gain, type: "lowpass", q: 2, pan });
  }

  reload(): void {
    this.hiss({ f: 3000, t: 0.03, g: 0.18, q: 3 });
    for (let i = 0; i < 6; i++) {
      this.tone({ f: 1500 + Math.random() * 900, t: 0.03, g: 0.05, type: "triangle", at: 0.12 + i * 0.05 });
    }
  }

  pickup(): void {
    [NOTE.d5, NOTE.f5, NOTE.a5, NOTE.d6].forEach((f, i) => this.pluck(f, i * 0.055, 0.17));
  }

  beep(last: boolean): void {
    this.tone({ f: last ? 990 : 560, t: last ? 0.38 : 0.13, g: 0.22, type: "triangle" });
  }

  tap(): void {
    this.tone({ f: 420, to: 260, t: 0.05, g: 0.14, type: "triangle" });
  }

  win(): void {
    const line: [number, number][] = [
      [NOTE.a4, 0], [NOTE.d5, 0.13], [NOTE.e5, 0.26], [NOTE.f5, 0.39], [NOTE.a5, 0.58],
      [NOTE.bb5, 0.71], [NOTE.cs6, 0.84], [NOTE.d6, 1.02], [NOTE.d6, 1.12], [NOTE.d6, 1.22],
    ];
    for (const [f, at] of line) this.pluck(f, at, 0.22);
  }

  lose(): void {
    const line: [number, number][] = [[NOTE.a5, 0], [NOTE.g5, 0.2], [NOTE.f5, 0.4], [NOTE.e5, 0.6], [NOTE.d5, 0.86]];
    for (const [f, at] of line) this.pluck(f, at, 0.17);
  }

  private pluck(f: number, at: number, g: number): void {
    this.tone({ f, t: 0.5, g, type: "triangle", at });
    this.tone({ f: f * 2.003, t: 0.24, g: g * 0.4, at });
  }
}
