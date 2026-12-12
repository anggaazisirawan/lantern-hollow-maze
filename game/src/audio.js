// Small synthesized sounds — no audio files, just oscillators with
// envelopes. The context is created on the first user gesture, as
// browsers require, and everything degrades to silence without it.

export function createAudio() {
  let ctx = null;
  let muted = false;
  let hum = null;

  function ensure() {
    if (ctx || typeof window === 'undefined') return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    return ctx;
  }

  function tone(freq, seconds, type, gain, slideTo) {
    if (muted || !ensure()) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + seconds);
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.exponentialRampToValueAtTime(gain, t + 0.015);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    osc.connect(amp).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + seconds + 0.05);
  }

  return {
    unlock() {
      const c = ensure();
      if (c && c.state === 'suspended') c.resume();
    },
    toggleMute() {
      muted = !muted;
      if (muted && hum) {
        hum.stop();
        hum = null;
      }
      return muted;
    },
    get muted() {
      return muted;
    },
    step() {
      tone(180 + Math.random() * 40, 0.07, 'triangle', 0.05, 120);
    },
    bump() {
      tone(90, 0.12, 'sine', 0.10, 60);
    },
    key() {
      tone(880, 0.18, 'sine', 0.10);
      setTimeout(() => tone(1318, 0.28, 'sine', 0.09), 90);
    },
    flask() {
      tone(520, 0.22, 'sine', 0.09, 780);
    },
    moth() {
      tone(1400, 0.30, 'sawtooth', 0.025, 700);
    },
    locked() {
      tone(220, 0.16, 'square', 0.05, 180);
      setTimeout(() => tone(220, 0.16, 'square', 0.05, 180), 140);
    },
    gate() {
      [392, 523, 659, 784].forEach((freq, i) => {
        setTimeout(() => tone(freq, 0.4, 'triangle', 0.10), i * 120);
      });
    },
    dark() {
      tone(440, 1.1, 'sine', 0.09, 110);
    },
    startHum() {
      if (muted || hum || !ensure()) return;
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 58;
      amp.gain.value = 0.012;
      osc.connect(amp).connect(ctx.destination);
      osc.start();
      hum = osc;
    },
  };
}
