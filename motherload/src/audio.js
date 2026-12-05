// Synthesized Web Audio API retro sound engine (zero external audio files, 100% offline PWA)

export class SoundEngine {
  constructor(muted = false) {
    this.ctx = null;
    this.muted = muted;
    this.noiseBuffer = null;
    this.thrustGain = null;
    this.drillGain = null;
    this.drillOsc = null;
    this.unlocked = false;
    this.lastAlarmAt = 0;
  }

  unlock() {
    if (this.unlocked && this.ctx && this.ctx.state === 'running') return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this._createNoiseBuffer();
      this._setupContinuousLoops();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.unlocked = true;
  }

  setMuted(muted) {
    this.muted = muted;
    if (muted) {
      this.setContinuous(0, 0);
    }
  }

  _createNoiseBuffer() {
    const sampleRate = this.ctx.sampleRate;
    const len = sampleRate * 1.5;
    const buf = this.ctx.createBuffer(1, len, sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
  }

  _setupContinuousLoops() {
    // Rocket thruster filtered noise loop
    const thrustSrc = this.ctx.createBufferSource();
    thrustSrc.buffer = this.noiseBuffer;
    thrustSrc.loop = true;

    const thrustFilter = this.ctx.createBiquadFilter();
    thrustFilter.type = 'bandpass';
    thrustFilter.frequency.value = 175;
    thrustFilter.Q.value = 0.9;

    this.thrustGain = this.ctx.createGain();
    this.thrustGain.gain.value = 0;

    thrustSrc.connect(thrustFilter);
    thrustFilter.connect(this.thrustGain);
    this.thrustGain.connect(this.ctx.destination);
    thrustSrc.start();

    // Drill rumble loop (sawtooth + lowpass)
    this.drillOsc = this.ctx.createOscillator();
    this.drillOsc.type = 'sawtooth';
    this.drillOsc.frequency.value = 64;

    const drillFilter = this.ctx.createBiquadFilter();
    drillFilter.type = 'lowpass';
    drillFilter.frequency.value = 260;

    this.drillGain = this.ctx.createGain();
    this.drillGain.gain.value = 0;

    this.drillOsc.connect(drillFilter);
    drillFilter.connect(this.drillGain);
    this.drillGain.connect(this.ctx.destination);
    this.drillOsc.start();
  }

  setContinuous(thrustLevel, drillLevel) {
    if (!this.ctx || !this.thrustGain || !this.drillGain) return;
    const now = this.ctx.currentTime;
    const tVal = this.muted ? 0 : Math.max(0, Math.min(1, thrustLevel)) * 0.14;
    const dVal = this.muted ? 0 : Math.max(0, Math.min(1, drillLevel)) * 0.11;
    this.thrustGain.gain.setTargetAtTime(tVal, now, 0.04);
    this.drillGain.gain.setTargetAtTime(dVal, now, 0.03);
    if (drillLevel > 0) {
      this.drillOsc.frequency.setTargetAtTime(55 + Math.random() * 28, now, 0.04);
    }
  }

  playMineral(tierIndex = 0) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const baseFreq = 420 + Math.min(tierIndex, 9) * 65;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = tierIndex >= 6 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.48, now + 0.14);

    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  playArtifact() {
    if (this.muted || !this.ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    const now = this.ctx.currentTime;
    notes.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t0 = now + idx * 0.07;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.15, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.25);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.26);
    });
  }

  playCash() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    [880, 1318.5].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.065;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.15, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.19);
    });
  }

  playClank() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.08);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  playDamage(heavy = false) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(heavy ? 140 : 210, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + (heavy ? 0.35 : 0.18));
    gain.gain.setValueAtTime(heavy ? 0.24 : 0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.38 : 0.2));
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + (heavy ? 0.4 : 0.21));
  }

  playExplosion(big = false) {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const dur = big ? 0.75 : 0.45;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(big ? 950 : 650, now);
    filter.frequency.exponentialRampToValueAtTime(65, now + dur);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(big ? 0.34 : 0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  playTeleport() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(1600, now + 0.35);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  playTransmission(eerie = false) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const freqs = eerie ? [320, 290, 210] : [680, 920];
    freqs.forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = eerie ? 'sawtooth' : 'square';
      const t = now + i * 0.09;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.13);
    });
  }

  playWarningBeep() {
    if (this.muted || !this.ctx) return;
    const now = performance.now();
    if (now - this.lastAlarmAt < 950) return;
    this.lastAlarmAt = now;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(860, t);
    gain.gain.setValueAtTime(0.06, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  playEarthquake() {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 110;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.4);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.8);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + 1.85);
  }
}
