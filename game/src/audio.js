// All sound is synthesised with WebAudio: a crowd bed that swells with the
// play, kicks, the post's clang, whistles and the goal roar. No samples,
// nothing loaded. The context only starts after a user gesture.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.crowdGain = null;
    this.master = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    this.master.connect(this.ctx.destination);
    this.startCrowdBed();
    return true;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.9;
  }

  noiseBuffer(seconds) {
    const rate = this.ctx.sampleRate;
    const buffer = this.ctx.createBuffer(1, Math.floor(rate * seconds), rate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04; // brown-ish rumble
      data[i] = last * 3.2;
    }
    return buffer;
  }

  startCrowdBed() {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer(4);
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 520;
    filter.Q.value = 0.45;
    this.crowdGain = this.ctx.createGain();
    this.crowdGain.gain.value = 0.035;
    src.connect(filter).connect(this.crowdGain).connect(this.master);
    src.start();
  }

  // excitement 0..1: how loud the crowd bed sits right now.
  crowdLevel(excitement) {
    if (!this.crowdGain) return;
    const target = 0.03 + excitement * 0.075;
    this.crowdGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.4);
  }

  tone(freqFrom, freqTo, seconds, type, volume) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqTo), t + seconds);
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + seconds + 0.02);
  }

  burst(seconds, filterFreq, volume, type) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer(seconds);
    const filter = this.ctx.createBiquadFilter();
    filter.type = type || 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t);
  }

  kick(power) {
    this.tone(130, 55, 0.12, 'sine', 0.12 + power * 0.2);
    this.burst(0.05, 900, 0.05 + power * 0.08);
  }

  bounce() {
    this.tone(95, 60, 0.07, 'sine', 0.05);
  }

  post() {
    this.tone(1244, 1180, 0.5, 'triangle', 0.16);
    this.tone(1866, 1740, 0.32, 'sine', 0.07);
  }

  tackle() {
    this.burst(0.09, 500, 0.14);
  }

  whistle(blasts) {
    if (!this.ctx) return;
    for (let i = 0; i < blasts; i++) {
      const t = this.ctx.currentTime + i * 0.34;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.value = 2350;
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      lfo.frequency.value = 38;
      lfoGain.gain.value = 260;
      lfo.connect(lfoGain).connect(osc.frequency);
      const dur = blasts > 1 && i === blasts - 1 ? 0.55 : 0.22;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.055, t + 0.02);
      gain.gain.setValueAtTime(0.055, t + dur - 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain).connect(this.master);
      osc.start(t);
      lfo.start(t);
      osc.stop(t + dur + 0.02);
      lfo.stop(t + dur + 0.02);
    }
  }

  goalRoar() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer(2.6);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 0.4;
    filter.frequency.setValueAtTime(700, t);
    filter.frequency.exponentialRampToValueAtTime(1150, t + 0.35);
    filter.frequency.exponentialRampToValueAtTime(620, t + 2.4);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.5, t + 0.22);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 2.6);
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t);
    // A little three-note horn over the roar.
    [392, 523, 659].forEach((f, i) => {
      setTimeout(() => this.tone(f, f, 0.34, 'sawtooth', 0.045), i * 130);
    });
  }

  uiClick() {
    this.tone(660, 880, 0.07, 'triangle', 0.06);
  }
}
