// Tiny synthesized soundtrack and SFX. No audio files, so the whole game stays
// static and deployable on Cloudflare Pages with zero external requests.
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.muted = false;
    this.musicTimer = null;
    this.step = 0;
    this.ready = false;
  }

  // Must be called from a user gesture (click/keydown) to satisfy autoplay rules.
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    try {
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.16;
      this.musicGain.connect(this.master);
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.4;
      this.sfxGain.connect(this.master);
      this.ready = true;
      this.startMusic();
    } catch {
      this.ready = false;
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.5, this.ctx.currentTime, 0.05);
    }
  }

  tone({ freq = 220, end = freq, type = 'sine', duration = 0.18, gain = 0.3, delay = 0, dest = null }) {
    if (!this.ready || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, end), t0 + duration);
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(Math.max(0.001, gain), t0 + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(env).connect(dest || this.sfxGain);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  noise({ duration = 0.2, gain = 0.2, filter = 1200, delay = 0 }) {
    if (!this.ready || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const frames = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, frames, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / frames) ** 2;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const biquad = this.ctx.createBiquadFilter();
    biquad.type = 'lowpass';
    biquad.frequency.value = filter;
    const env = this.ctx.createGain();
    env.gain.value = gain;
    src.connect(biquad).connect(env).connect(this.sfxGain);
    src.start(t0);
  }

  play(name) {
    if (!this.ready) return;
    switch (name) {
      case 'swing':
        this.noise({ duration: 0.16, gain: 0.16, filter: 2400 });
        break;
      case 'swingHeavy':
        this.noise({ duration: 0.28, gain: 0.24, filter: 1600 });
        this.tone({ freq: 320, end: 140, type: 'triangle', duration: 0.2, gain: 0.12 });
        break;
      case 'hit':
        this.tone({ freq: 260, end: 90, type: 'square', duration: 0.11, gain: 0.16 });
        this.noise({ duration: 0.1, gain: 0.14, filter: 900 });
        break;
      case 'hurt':
        this.tone({ freq: 180, end: 60, type: 'sawtooth', duration: 0.28, gain: 0.2 });
        break;
      case 'enemyDie':
        this.tone({ freq: 200, end: 50, type: 'square', duration: 0.3, gain: 0.14 });
        this.noise({ duration: 0.24, gain: 0.12, filter: 700 });
        break;
      case 'jump':
        this.tone({ freq: 300, end: 520, type: 'triangle', duration: 0.14, gain: 0.1 });
        break;
      case 'land':
        this.noise({ duration: 0.1, gain: 0.1, filter: 500 });
        break;
      case 'checkpoint':
        [523, 659, 784].forEach((freq, i) => this.tone({ freq, type: 'sine', duration: 0.32, gain: 0.14, delay: i * 0.08 }));
        break;
      case 'heal':
        [440, 660, 880].forEach((freq, i) => this.tone({ freq, type: 'sine', duration: 0.22, gain: 0.1, delay: i * 0.05 }));
        break;
      case 'pickup':
        this.tone({ freq: 720, end: 1180, type: 'sine', duration: 0.18, gain: 0.12 });
        break;
      case 'lightning':
        this.noise({ duration: 0.22, gain: 0.2, filter: 5000 });
        this.tone({ freq: 980, end: 220, type: 'sawtooth', duration: 0.26, gain: 0.14 });
        break;
      case 'bossDown':
        [392, 330, 262, 196].forEach((freq, i) => this.tone({ freq, type: 'triangle', duration: 0.5, gain: 0.18, delay: i * 0.13 }));
        this.noise({ duration: 0.7, gain: 0.16, filter: 600 });
        break;
      case 'win':
        [523, 659, 784, 1047].forEach((freq, i) => this.tone({ freq, type: 'sine', duration: 0.6, gain: 0.16, delay: i * 0.15 }));
        break;
      case 'gameover':
        [392, 330, 262].forEach((freq, i) => this.tone({ freq, type: 'triangle', duration: 0.6, gain: 0.16, delay: i * 0.2 }));
        break;
      case 'ui':
        this.tone({ freq: 620, type: 'sine', duration: 0.1, gain: 0.08 });
        break;
      default:
        break;
    }
  }

  // A slow, ominous arpeggio so silence never dominates.
  startMusic() {
    if (!this.ready || this.musicTimer) return;
    const progression = [
      [110, 164.81, 220, 261.63],
      [98, 146.83, 196, 246.94],
      [87.31, 130.81, 174.61, 220],
      [82.41, 123.47, 164.81, 207.65],
    ];
    const tick = () => {
      if (!this.ready) return;
      const chord = progression[Math.floor(this.step / 4) % progression.length];
      const note = chord[this.step % 4];
      this.tone({ freq: note, type: 'triangle', duration: 1.4, gain: 0.05, dest: this.musicGain });
      if (this.step % 8 === 0) {
        this.tone({ freq: chord[0] / 2, type: 'sine', duration: 2.6, gain: 0.06, dest: this.musicGain });
      }
      this.step += 1;
      this.musicTimer = window.setTimeout(tick, 520);
    };
    tick();
  }

  suspend() {
    if (this.ctx?.state === 'running') this.ctx.suspend().catch(() => {});
  }

  resume() {
    if (this.ctx?.state === 'suspended') this.ctx.resume().catch(() => {});
  }
}
