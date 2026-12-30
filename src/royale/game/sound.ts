class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private battleSilent = true;
  private lastPlayed: Record<string, number> = {};

  setBattleSilent(silent: boolean) {
    this.battleSilent = silent;
  }

  private ensureContext(isBattleSfx = false): AudioContext | null {
    if (this.muted) return null;
    if (isBattleSfx && this.battleSilent) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.ctx && !this.noiseBuffer) {
      const sampleRate = this.ctx.sampleRate;
      const length = sampleRate * 1.5;
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }
    return this.ctx;
  }

  private throttle(key: string, minMs: number): boolean {
    const now = performance.now();
    if (this.lastPlayed[key] && now - this.lastPlayed[key] < minMs) return false;
    this.lastPlayed[key] = now;
    return true;
  }

  setMuted(muted: boolean) {
    this.muted = muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  unlock() {
    this.ensureContext();
  }

  playClick() {
    const ctx = this.ensureContext();
    if (!ctx || !this.throttle('click', 40)) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(620, t);
    osc.frequency.exponentialRampToValueAtTime(980, t + 0.045);
    gain.gain.setValueAtTime(0.08, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.06);
  }

  playError() {
    const ctx = this.ensureContext();
    if (!ctx || !this.throttle('error', 160)) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, t);
    osc.frequency.linearRampToValueAtTime(125, t + 0.11);
    gain.gain.setValueAtTime(0.085, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.14);
  }

  playDeploy(isSpell = false) {
    const ctx = this.ensureContext();
    if (!ctx || !this.throttle('deploy', 70)) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isSpell ? 'sawtooth' : 'sine';
    osc.frequency.setValueAtTime(isSpell ? 440 : 280, t);
    osc.frequency.exponentialRampToValueAtTime(isSpell ? 150 : 520, t + 0.14);
    gain.gain.setValueAtTime(0.14, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.2);
  }

  playRifle() {
    const ctx = this.ensureContext(true);
    if (!ctx || !this.noiseBuffer || !this.throttle('rifle', 55)) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600 + Math.random() * 400, t);
    filter.Q.value = 1.4;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.085, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t, Math.random() * 0.5, 0.065);
  }

  playSniper() {
    const ctx = this.ensureContext(true);
    if (!ctx || !this.noiseBuffer || !this.throttle('sniper', 120)) return;
    const t = ctx.currentTime;
    // High-energy crack
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(1100, t);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t, 0, 0.18);

    // Metallic railgun ping
    const osc = ctx.createOscillator();
    const og = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(1400, t);
    osc.frequency.exponentialRampToValueAtTime(180, t + 0.14);
    og.gain.setValueAtTime(0.09, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    osc.connect(og).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.16);
  }

  playFlame() {
    const ctx = this.ensureContext(true);
    if (!ctx || !this.noiseBuffer || !this.throttle('flame', 140)) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(520, t);
    filter.frequency.linearRampToValueAtTime(280, t + 0.2);
    filter.Q.value = 0.8;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.09, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t, Math.random() * 0.4, 0.24);
  }

  playMeleeSlam() {
    const ctx = this.ensureContext(true);
    if (!ctx || !this.throttle('slam', 130)) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.17);
  }

  playRocketLaunch() {
    const ctx = this.ensureContext(true);
    if (!ctx || !this.noiseBuffer || !this.throttle('rocket', 120)) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(750, t);
    filter.frequency.exponentialRampToValueAtTime(1900, t + 0.18);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.11, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t, 0, 0.24);
  }

  playBombWhistle() {
    const ctx = this.ensureContext(true);
    if (!ctx || !this.throttle('whistle', 180)) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1350, t);
    osc.frequency.exponentialRampToValueAtTime(320, t + 0.55);
    gain.gain.setValueAtTime(0.07, t);
    gain.gain.linearRampToValueAtTime(0.12, t + 0.42);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.58);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.6);
  }

  playExplosion(power: 'small' | 'medium' | 'mega' | 'tower') {
    const ctx = this.ensureContext(true);
    if (!ctx || !this.noiseBuffer) return;
    const minGap = power === 'small' ? 75 : power === 'medium' ? 95 : 140;
    if (!this.throttle('exp_' + power, minGap)) return;

    const t = ctx.currentTime;
    const dur = power === 'small' ? 0.25 : power === 'medium' ? 0.42 : power === 'mega' ? 0.95 : 1.15;
    const vol = power === 'small' ? 0.14 : power === 'medium' ? 0.22 : power === 'mega' ? 0.34 : 0.38;

    // Sub bass punch
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(power === 'small' ? 130 : power === 'medium' ? 105 : 88, t);
    sub.frequency.exponentialRampToValueAtTime(24, t + dur * 0.85);
    subGain.gain.setValueAtTime(vol, t);
    subGain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    sub.connect(subGain).connect(ctx.destination);
    sub.start(t);
    sub.stop(t + dur + 0.02);

    // Explosion rumble noise
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(power === 'small' ? 950 : power === 'medium' ? 750 : 620, t);
    filter.frequency.exponentialRampToValueAtTime(95, t + dur);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(vol * 0.95, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter).connect(ng).connect(ctx.destination);
    src.start(t, 0, dur);
  }

  playOverdriveSiren() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    [0, 0.28].forEach((offset) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(520, t + offset);
      osc.frequency.linearRampToValueAtTime(780, t + offset + 0.14);
      osc.frequency.linearRampToValueAtTime(520, t + offset + 0.25);
      gain.gain.setValueAtTime(0.08, t + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.26);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t + offset);
      osc.stop(t + offset + 0.27);
    });
  }

  playMinigun() {
    const ctx = this.ensureContext(true);
    if (!ctx || !this.noiseBuffer || !this.throttle('minigun', 42)) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1950 + Math.random() * 500, t);
    filter.Q.value = 1.8;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.065, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t, Math.random() * 0.5, 0.045);
  }

  playHeal() {
    const ctx = this.ensureContext(true);
    if (!ctx || !this.throttle('heal', 220)) return;
    const t = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t + i * 0.04);
      g.gain.setValueAtTime(0.05, t + i * 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.04 + 0.16);
      osc.connect(g).connect(ctx.destination);
      osc.start(t + i * 0.04);
      osc.stop(t + i * 0.04 + 0.18);
    });
  }

  playCryoFreeze() {
    const ctx = this.ensureContext(true);
    if (!ctx || !this.noiseBuffer || !this.throttle('cryo', 180)) return;
    const t = ctx.currentTime;
    // Crystalline frost chime
    [1318, 1760, 2349].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + i * 0.03);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.6, t + 0.42);
      g.gain.setValueAtTime(0.09, t + i * 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.46);
      osc.connect(g).connect(ctx.destination);
      osc.start(t + i * 0.03);
      osc.stop(t + 0.48);
    });
    // Cold blast air hiss
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(2200, t);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.14, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    src.connect(filter).connect(ng).connect(ctx.destination);
    src.start(t, 0, 0.38);
  }

  playPlasma() {
    const ctx = this.ensureContext(true);
    if (!ctx || !this.throttle('plasma', 120)) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(420, t);
    osc.frequency.exponentialRampToValueAtTime(75, t + 0.22);
    g.gain.setValueAtTime(0.15, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.25);
  }

  playMortar() {
    const ctx = this.ensureContext(true);
    if (!ctx || !this.throttle('mortar', 150)) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(52, t + 0.22);
    g.gain.setValueAtTime(0.2, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.26);
  }

  playEmote() {
    const ctx = this.ensureContext(false);
    if (!ctx || !this.throttle('emote', 120)) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(540, t);
    osc.frequency.exponentialRampToValueAtTime(920, t + 0.09);
    g.gain.setValueAtTime(0.11, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.16);
  }

  playShotgun() {
    const ctx = this.ensureContext(true);
    if (!ctx || !this.noiseBuffer || !this.throttle('shotgun', 110)) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, t);
    filter.frequency.exponentialRampToValueAtTime(220, t + 0.19);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.22, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.21);
    src.connect(filter).connect(ng).connect(ctx.destination);
    src.start(t, 0, 0.22);

    const sub = ctx.createOscillator();
    const sg = ctx.createGain();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(145, t);
    sub.frequency.exponentialRampToValueAtTime(38, t + 0.15);
    sg.gain.setValueAtTime(0.18, t);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
    sub.connect(sg).connect(ctx.destination);
    sub.start(t);
    sub.stop(t + 0.18);
  }

  playTeslaZap() {
    const ctx = this.ensureContext(true);
    if (!ctx || !this.throttle('tesla', 95)) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(1680, t);
    osc.frequency.exponentialRampToValueAtTime(340, t + 0.14);
    g.gain.setValueAtTime(0.1, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.17);
  }

  playInfernoTick(heat = 1) {
    const ctx = this.ensureContext(true);
    if (!ctx || !this.throttle('inferno', 165)) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190 + heat * 110, t);
    osc.frequency.linearRampToValueAtTime(240 + heat * 135, t + 0.14);
    g.gain.setValueAtTime(0.065, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.16);
  }

  playRageAura() {
    const ctx = this.ensureContext(true);
    if (!ctx || !this.throttle('rage', 180)) return;
    const t = ctx.currentTime;
    [330, 495, 660, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + i * 0.055);
      g.gain.setValueAtTime(0.11, t + i * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.055 + 0.28);
      osc.connect(g).connect(ctx.destination);
      osc.start(t + i * 0.055);
      osc.stop(t + i * 0.055 + 0.3);
    });
  }

  playKatanaSlash() {
    const ctx = this.ensureContext(true);
    if (!ctx || !this.noiseBuffer || !this.throttle('katana', 90)) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2600, t);
    filter.frequency.exponentialRampToValueAtTime(850, t + 0.13);
    filter.Q.value = 3.0;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.14, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t, 0, 0.16);
  }

  playRailgun() {
    const ctx = this.ensureContext(true);
    if (!ctx || !this.noiseBuffer || !this.throttle('railgun', 150)) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(980, t);
    osc.frequency.exponentialRampToValueAtTime(52, t + 0.28);
    g.gain.setValueAtTime(0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.31);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.32);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, t);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.16, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    src.connect(filter).connect(ng).connect(ctx.destination);
    src.start(t, 0, 0.24);
  }

  playShieldPulse() {
    const ctx = this.ensureContext(true);
    if (!ctx || !this.throttle('shield_pulse', 220)) return;
    const t = ctx.currentTime;
    [440, 659.25, 880, 1174.66].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t + i * 0.04);
      g.gain.setValueAtTime(0.075, t + i * 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.04 + 0.26);
      osc.connect(g).connect(ctx.destination);
      osc.start(t + i * 0.04);
      osc.stop(t + i * 0.04 + 0.28);
    });
  }

  playDragonBreath() {
    const ctx = this.ensureContext(true);
    if (!ctx || !this.noiseBuffer || !this.throttle('dragon', 180)) return;
    const t = ctx.currentTime;
    // Deep dragon roar + blazing fire swoosh
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(165, t);
    osc.frequency.exponentialRampToValueAtTime(58, t + 0.36);
    g.gain.setValueAtTime(0.14, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.4);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(680, t);
    filter.frequency.linearRampToValueAtTime(240, t + 0.34);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.16, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
    src.connect(filter).connect(ng).connect(ctx.destination);
    src.start(t, 0, 0.38);
  }

  playBowTwang() {
    const ctx = this.ensureContext(true);
    if (!ctx || !this.throttle('bow', 85)) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(720, t);
    osc.frequency.exponentialRampToValueAtTime(260, t + 0.09);
    g.gain.setValueAtTime(0.1, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.12);
  }

  playArcaneCast() {
    const ctx = this.ensureContext(true);
    if (!ctx || !this.throttle('wizard', 140)) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(1180, t + 0.14);
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.2);
  }

  playNukeExplosion() {
    const ctx = this.ensureContext(true);
    if (!ctx || !this.noiseBuffer || !this.throttle('nuke', 300)) return;
    const t = ctx.currentTime;
    const sub = ctx.createOscillator();
    const sg = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(95, t);
    sub.frequency.exponentialRampToValueAtTime(18, t + 1.35);
    sg.gain.setValueAtTime(0.42, t);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 1.45);
    sub.connect(sg).connect(ctx.destination);
    sub.start(t);
    sub.stop(t + 1.48);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(840, t);
    filter.frequency.exponentialRampToValueAtTime(75, t + 1.38);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.36, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 1.42);
    src.connect(filter).connect(ng).connect(ctx.destination);
    src.start(t, 0, 1.45);
  }

  playUpgrade() {
    const ctx = this.ensureContext(false);
    if (!ctx) return;
    const t = ctx.currentTime;
    [440, 554.37, 659.25, 880].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const st = t + idx * 0.075;
      osc.frequency.setValueAtTime(freq, st);
      g.gain.setValueAtTime(0.13, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.32);
      osc.connect(g).connect(ctx.destination);
      osc.start(st);
      osc.stop(st + 0.35);
    });
  }

  playCoinReward() {
    const ctx = this.ensureContext(false);
    if (!ctx) return;
    const t = ctx.currentTime;
    [987.77, 1318.51].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const st = t + idx * 0.08;
      osc.frequency.setValueAtTime(freq, st);
      g.gain.setValueAtTime(0.12, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.24);
      osc.connect(g).connect(ctx.destination);
      osc.start(st);
      osc.stop(st + 0.26);
    });
  }

  playMatchFound() {
    const ctx = this.ensureContext(false);
    if (!ctx) return;
    const t = ctx.currentTime;
    [330, 440, 659.25].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const st = t + idx * 0.09;
      osc.frequency.setValueAtTime(freq, st);
      g.gain.setValueAtTime(0.14, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.36);
      osc.connect(g).connect(ctx.destination);
      osc.start(st);
      osc.stop(st + 0.38);
    });
  }

  playVictory(won: boolean) {
    const ctx = this.ensureContext(false);
    if (!ctx) return;
    const t = ctx.currentTime;
    const notes = won ? [392, 493.88, 587.33, 783.99] : [349.23, 311.13, 277.18, 220];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = won ? 'triangle' : 'sawtooth';
      const start = t + idx * 0.13;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.14, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.42);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.45);
    });
  }
}

export const soundEngine = new SoundEngine();
