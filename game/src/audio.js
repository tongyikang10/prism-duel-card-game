// Synthesised sound: no audio files, just WebAudio oscillators shaped into
// card whooshes, hits, chimes and win/lose stingers. Created lazily on the
// first user gesture so the browser never blocks it; M mutes.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, { type = 'sine', gain = 0.12, slide = 0, delay = 0 } = {}) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise(dur, { gain = 0.08, delay = 0, low = 400 } = {}) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = low;
  const amp = ac.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  click: () => tone(660, 0.07, { type: 'triangle', gain: 0.06 }),
  draw: () => noise(0.12, { gain: 0.05, low: 1800 }),
  play: () => { noise(0.16, { gain: 0.09, low: 1200 }); tone(320, 0.14, { type: 'triangle', slide: 240, gain: 0.07 }); },
  hit: () => { tone(140, 0.22, { type: 'sawtooth', slide: -80, gain: 0.13 }); noise(0.18, { gain: 0.1, low: 700 }); },
  shield: () => { tone(520, 0.18, { type: 'triangle', gain: 0.09 }); tone(780, 0.22, { type: 'triangle', gain: 0.07, delay: 0.06 }); },
  heal: () => [523, 659, 784].forEach((f, i) => tone(f, 0.24, { type: 'sine', gain: 0.08, delay: i * 0.07 })),
  burn: () => noise(0.3, { gain: 0.07, low: 900 }),
  turn: () => tone(440, 0.12, { type: 'triangle', gain: 0.06 }),
  denied: () => tone(180, 0.14, { type: 'square', gain: 0.05 }),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.4, { type: 'triangle', gain: 0.1, delay: i * 0.13 })),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.45, { type: 'triangle', gain: 0.1, delay: i * 0.16 })),
};
