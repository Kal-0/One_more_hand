/**
 * audio.js — Procedural Audio Manager for One More Hand
 * Uses Web Audio API for all sound effects (no external files)
 */

window.AudioManager = (() => {
  let ctx = null;
  let masterGain = null;
  let initialized = false;

  function init() {
    if (initialized) return;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      masterGain = ctx.createGain();
      masterGain.gain.value = 0.3;
      masterGain.connect(ctx.destination);
      initialized = true;
    } catch (e) {
      console.warn('Web Audio API not available:', e);
    }
  }

  function noise(duration, gainVal = 0.15) {
    if (!ctx) return;
    const bufferSize = ctx.sampleRate * duration;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * gainVal;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    return src;
  }

  function tone(freq, duration, type = 'sine', gainVal = 0.15) {
    if (!ctx) return {};
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.value = gainVal;
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    return { osc, gain };
  }

  return {
    init,

    playDeal() {
      if (!ctx) return;
      const src = noise(0.05, 0.3);
      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 3000;
      src.connect(filter);
      filter.connect(masterGain);
      src.start(ctx.currentTime);
      src.stop(ctx.currentTime + 0.05);
    },

    playChip() {
      if (!ctx) return;
      const { osc, gain } = tone(1000 + Math.random() * 400, 0.1, 'sine', 0.12);
      gain.connect(masterGain);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.1);
    },

    playFlip() {
      if (!ctx) return;
      const src = noise(0.08, 0.2);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 2000;
      filter.Q.value = 2;
      src.connect(filter);
      filter.connect(masterGain);
      src.start(ctx.currentTime);
      src.stop(ctx.currentTime + 0.08);
    },

    playGlitch() {
      if (!ctx) return;
      const { osc, gain } = tone(120, 0.3, 'sawtooth', 0.15);
      osc.frequency.exponentialRampToValueAtTime(40, ctx.currentTime + 0.3);
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 30;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 50;
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      gain.connect(masterGain);
      osc.start(ctx.currentTime);
      lfo.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.3);
      lfo.stop(ctx.currentTime + 0.3);
    },

    playHeartbeat() {
      if (!ctx) return;
      const playBeat = (time) => {
        const { osc, gain } = tone(60, 0.2, 'sine', 0.25);
        gain.connect(masterGain);
        osc.start(time);
        osc.stop(time + 0.15);
      };
      playBeat(ctx.currentTime);
      playBeat(ctx.currentTime + 0.25);
    },

    playDeath() {
      if (!ctx) return;
      const { osc, gain } = tone(200, 2, 'sine', 0.2);
      osc.frequency.exponentialRampToValueAtTime(40, ctx.currentTime + 2);
      gain.connect(masterGain);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 2);
    },

    playWin() {
      if (!ctx) return;
      [523, 659, 784].forEach((freq, i) => {
        const { osc, gain } = tone(freq, 0.3, 'sine', 0.12);
        gain.connect(masterGain);
        osc.start(ctx.currentTime + i * 0.15);
        osc.stop(ctx.currentTime + i * 0.15 + 0.25);
      });
    },

    playAlert() {
      if (!ctx) return;
      const { osc, gain } = tone(1200, 0.15, 'sine', 0.15);
      gain.connect(masterGain);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.12);
    },

    playBodyLoss() {
      if (!ctx) return;
      const src = noise(0.4, 0.2);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 400;
      src.connect(filter);
      const { osc, gain } = tone(50, 0.5, 'sine', 0.2);
      filter.connect(masterGain);
      gain.connect(masterGain);
      src.start(ctx.currentTime);
      src.stop(ctx.currentTime + 0.4);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.5);
    },

    setVolume(v) {
      if (masterGain) masterGain.gain.value = Math.max(0, Math.min(1, v));
    }
  };
})();
