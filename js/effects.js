// Little sounds, made on the spot: a pop, a chime when something is found and a fanfare for an upgrade.
let ctx = null;
export const audio = () => (ctx ||= new (window.AudioContext || window.webkitAudioContext)());
function note(f, at, len, { type = 'triangle', gain = 0.16, to = f } = {}) {
  const c = audio(), t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.012); g.gain.exponentialRampToValueAtTime(0.001, t + len);
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + len + 0.05);
}
const tunes = {
  pop: () => note(420, 0, 0.11, { to: 820, gain: 0.12 }),
  hello: () => { note(392, 0, 0.16); note(523, 0.1, 0.22); },
  arrive: () => { [262, 330, 392].forEach((f, i) => note(f, i * 0.22, 0.2, { to: f * 1.25 })); [523, 659, 784].forEach((f) => note(f, 0.95, 0.9, { gain: 0.09 })); },
  found: () => [523, 659, 784, 1047].forEach((f, i) => note(f, i * 0.09, 0.42)),
  grow: () => { [392, 523, 659, 784].forEach((f, i) => note(f, i * 0.14, 0.32)); [523, 659, 784, 1047].forEach((f) => note(f, 0.62, 1.3, { gain: 0.09 })); },
};
export const sound = (name) => { if (ctx?.state === 'running') tunes[name]?.(); };
