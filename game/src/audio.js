// Every sound is synthesised with WebAudio — no audio files, no network.
let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function tone(freq, dur, type = "sine", gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
    const t = ctx.currentTime + delay;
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
  } catch { /* audio is decoration; never break the game for it */ }
}

export const sfx = {
  step() { tone(180, 0.07, "triangle", 0.05, 120); },
  select() { tone(660, 0.08, "sine", 0.06); },
  hit() { tone(220, 0.16, "sawtooth", 0.1, 70); },
  crit() { tone(880, 0.22, "square", 0.09, 220); tone(1320, 0.18, "sine", 0.08, null, 0.05); },
  miss() { tone(500, 0.14, "sine", 0.05, 900); },
  heal() { [523, 659, 784].forEach((f, i) => tone(f, 0.22, "sine", 0.07, null, i * 0.09)); },
  skill() { tone(330, 0.3, "triangle", 0.1, 990); },
  banner() { tone(392, 0.25, "triangle", 0.1); tone(587, 0.35, "triangle", 0.1, null, 0.12); },
  death() { tone(300, 0.4, "sawtooth", 0.08, 60); },
  victory() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.4, "triangle", 0.1, null, i * 0.14)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.45, "triangle", 0.09, null, i * 0.16)); },
};
