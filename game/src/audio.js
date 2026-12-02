// Tiny WebAudio synth: every sound is generated, no audio files. The context is created on the
// first user gesture; until then (and in screenshot scenes) every call is a no-op.
let ctx = null;
let master = null;
let muted = false;

export function ensureAudio() {
  if (ctx !== null) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.15;
    master.connect(ctx.destination);
  } catch {
    ctx = null;
  }
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.15;
  return muted;
}

function tone({ type = 'sine', from = 440, to = null, dur = 0.1, gain = 0.4, delay = 0 }) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t0);
  if (to !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise({ dur = 0.2, gain = 0.3, delay = 0, lowpass = 1600, highpass = 0 }) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = lowpass;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  let node = src.connect(lp);
  if (highpass > 0) {
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = highpass;
    node = node.connect(hp);
  }
  node.connect(g).connect(master);
  src.start(t0);
}

export const sfx = {
  select() {
    tone({ type: 'sine', from: 700, dur: 0.05, gain: 0.15 });
  },
  plant() {
    tone({ type: 'triangle', from: 220, to: 140, dur: 0.1, gain: 0.35 });
    noise({ dur: 0.06, gain: 0.1, lowpass: 800 });
  },
  water() {
    noise({ dur: 0.45, gain: 0.22, lowpass: 2600, highpass: 900 });
  },
  harvest() {
    tone({ type: 'sine', from: 520, to: 880, dur: 0.12, gain: 0.3 });
    tone({ type: 'sine', from: 1040, dur: 0.1, gain: 0.18, delay: 0.06 });
  },
  sell() {
    [880, 1108, 1318, 1760].forEach((f, i) => tone({ type: 'triangle', from: f, dur: 0.09, gain: 0.22, delay: i * 0.05 }));
  },
  buy() {
    tone({ type: 'triangle', from: 660, dur: 0.07, gain: 0.2 });
    tone({ type: 'triangle', from: 990, dur: 0.09, gain: 0.2, delay: 0.05 });
  },
  day() {
    tone({ type: 'sine', from: 523, dur: 0.14, gain: 0.25 });
    tone({ type: 'sine', from: 659, dur: 0.18, gain: 0.25, delay: 0.1 });
  },
  season() {
    [392, 523, 659, 784].forEach((f, i) => tone({ type: 'sine', from: f, dur: 0.16, gain: 0.22, delay: i * 0.09 }));
  },
  goal() {
    [523, 659, 784, 1046].forEach((f, i) => tone({ type: 'triangle', from: f, dur: 0.14, gain: 0.25, delay: i * 0.07 }));
  },
  error() {
    tone({ type: 'square', from: 180, to: 120, dur: 0.12, gain: 0.12 });
  },
  wither() {
    tone({ type: 'sine', from: 400, to: 160, dur: 0.3, gain: 0.2 });
  },
};
