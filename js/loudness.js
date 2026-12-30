// Makes every question's sound come out equally loud, so the TV's volume only has to be set once. Each clip is
// measured the way broadcast meters do it (ITU-R BS.1770: weighted for the ear, loudest 0.4 seconds) and turned
// up or down to one level.
import { audio } from './effects.js';

const TARGET = -17, MOST = 20, CEILING = -1;          // LUFS; the most a quiet clip is turned up, and how close peaks may get to clipping, in dB
const known = new Map();

async function measure(url) {
  const data = Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (c) => c.charCodeAt(0)), clip = await audio().decodeAudioData(data.buffer);
  const rate = clip.sampleRate, off = new OfflineAudioContext(clip.numberOfChannels, clip.length, rate), src = off.createBufferSource(), shelf = off.createBiquadFilter(), low = off.createBiquadFilter();
  src.buffer = clip; Object.assign(shelf, { type: 'highshelf' }); shelf.frequency.value = 1682; shelf.gain.value = 4; low.type = 'highpass'; low.frequency.value = 38; low.Q.value = -6;
  src.connect(shelf).connect(low).connect(off.destination); src.start(); const heard = await off.startRendering();
  const hop = Math.round(rate / 10), sums = new Float64Array(Math.ceil(clip.length / hop)); let peak = 0, most = 0;
  for (let c = 0; c < clip.numberOfChannels; c++) {
    const x = heard.getChannelData(c), raw = clip.getChannelData(c);
    for (let i = 0; i < x.length; i++) { sums[Math.floor(i / hop)] += x[i] * x[i]; const a = Math.abs(raw[i]); if (a > peak) peak = a; }
  }
  for (let i = 0; i < sums.length; i++) most = Math.max(most, (sums[i] + (sums[i + 1] || 0) + (sums[i + 2] || 0) + (sums[i + 3] || 0)) / (4 * hop));
  if (!most || !peak) return 1;
  return 10 ** (Math.min(TARGET - (-0.691 + 10 * Math.log10(most)), MOST, CEILING - 20 * Math.log10(peak)) / 20);
}
// How much to turn a clip up or down. A linked sound can't be measured, so it gets a middling volume.
export function gainFor(url) {
  if (!url.startsWith('data:')) return Promise.resolve(0.5);
  if (!known.has(url)) { if (known.size > 40) known.clear(); known.set(url, measure(url).catch(() => 1)); }
  return known.get(url);
}

// A player whose sound goes through that gain. Linked sounds keep to a plain <audio>, as browsers mute those otherwise.
export class Player {
  constructor() { this.plain = new Audio(); this.kept = new Audio(); this.now = this.plain; this.gain = null; }
  pause() { this.plain.pause(); this.kept.pause(); }
  async play(url, loop, { onended, onerror, still }) {
    const kept = url.startsWith('data:'), level = await gainFor(url); if (!still()) return false; this.pause();
    if (kept && !this.gain) { this.gain = audio().createGain(); audio().createMediaElementSource(this.kept).connect(this.gain).connect(audio().destination); }
    if (kept) { this.gain.gain.value = level; if (audio().state !== 'running') { await Promise.race([audio().resume(), new Promise((ok) => setTimeout(ok, 400))]); if (audio().state !== 'running') throw new DOMException('Sound is off', 'NotAllowedError'); if (!still()) return false; } }
    const el = this.now = kept ? this.kept : this.plain; if (!kept) el.volume = level;
    el.src = url; el.loop = loop; el.onended = onended; el.onerror = onerror; await el.play(); return true;
  }
}
