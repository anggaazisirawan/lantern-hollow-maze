// Synthesised sound: no audio files, just oscillators with soft envelopes.

let context = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}
export function isMuted() {
  return muted;
}

function ensureContext() {
  if (!context) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    context = new AudioCtor();
  }
  if (context.state === 'suspended') context.resume();
  return context;
}

function tone(freq, seconds, type = 'sine', gain = 0.08, when = 0, slideTo = null) {
  const ctx = ensureContext();
  if (!ctx || muted) return;
  const start = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
  amp.gain.setValueAtTime(0, start);
  amp.gain.linearRampToValueAtTime(gain, start + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  osc.connect(amp).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + seconds + 0.02);
}

export function playEvent(event) {
  if (muted) return;
  switch (event) {
    case 'step': tone(190, 0.05, 'triangle', 0.015); break;
    case 'bump': tone(90, 0.09, 'square', 0.03); break;
    case 'locked': tone(140, 0.14, 'square', 0.04); tone(110, 0.16, 'square', 0.04, 0.09); break;
    case 'shard': tone(880, 0.16, 'sine', 0.06); tone(1318, 0.22, 'sine', 0.05, 0.07); break;
    case 'flask': tone(520, 0.18, 'sine', 0.06, 0, 780); break;
    case 'key': tone(1046, 0.14, 'triangle', 0.07); tone(1568, 0.24, 'triangle', 0.06, 0.09); break;
    case 'unlock': tone(392, 0.16, 'square', 0.04); tone(587, 0.26, 'triangle', 0.07, 0.12); break;
    case 'dark': tone(320, 0.7, 'sine', 0.07, 0, 70); break;
    case 'win':
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.34, 'triangle', 0.07, i * 0.11));
      break;
    default: break;
  }
}
