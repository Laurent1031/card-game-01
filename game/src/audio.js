// Lantern Duel — tiny WebAudio synth: paper, flame and chime, no files.
let ctx = null;
let muted = false;

function ensure() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === "suspended") ctx.resume();
  return ctx;
}

function tone(freq, dur, type, gain, slideTo) {
  if (muted || !ensure()) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noise(dur, gain, freq) {
  if (muted || !ensure()) return;
  const t = ctx.currentTime;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = freq;
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(amp).connect(ctx.destination);
  src.start(t);
}

export const sfx = {
  deal() { noise(0.12, 0.12, 1800); },
  play() { noise(0.1, 0.16, 1200); tone(660, 0.12, "triangle", 0.08, 880); },
  hit() { noise(0.18, 0.25, 500); tone(140, 0.2, "sawtooth", 0.1, 70); },
  shield() { tone(520, 0.25, "sine", 0.1, 780); },
  heal() { tone(523, 0.3, "sine", 0.09); setTimeout(() => tone(784, 0.35, "sine", 0.09), 90); },
  chain() { tone(880, 0.15, "triangle", 0.1, 1320); },
  turn() { tone(440, 0.12, "triangle", 0.07); },
  win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.5, "triangle", 0.11), i * 140)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.55, "sine", 0.11), i * 170)); },
  toggleMute() { muted = !muted; return muted; },
  get muted() { return muted; },
};
