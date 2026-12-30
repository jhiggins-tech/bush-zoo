// Audio for the question builder: drop or choose a file, or record with the microphone, then pick the part you want, and it is
// cut, converted to MP3 and written into the question set as a data: URL. All of it happens in
// this browser; nothing is uploaded.
import { h, fill } from '../common.js';
import { AUDIO_MAX_BYTES } from '../sets.js';

const RATE = 44100, KBPS = 96, MIN = 2, MAX = 60, USUAL = 30, LONGEST = 180;     // MAX seconds at KBPS is about 0.7 MB, well under the game's limit; LONGEST is the most one recording can run
const mmss = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
const size = (n) => (n < 1e6 ? `${Math.round(n / 1000)} KB` : `${(n / 1e6).toFixed(1)} MB`);
export const isEmbedded = (v) => /^data:audio\//i.test(String(v ?? '').trim());
const embeddedBytes = (v) => Math.floor(String(v).split(',')[1]?.length * 0.75 || 0);

let ctx = null;
const audio = () => (ctx ||= new (window.AudioContext || window.webkitAudioContext)());
const toDataUrl = (blob) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(blob); });

// Mono at 44.1 kHz, with a touch of fade at each end so a cut never clicks.
async function cut(buffer, start, length) {
  const off = new OfflineAudioContext(1, Math.ceil(length * RATE), RATE), src = off.createBufferSource(), gain = off.createGain(), end = Math.min(0.25, length / 4);
  src.buffer = buffer; src.connect(gain).connect(off.destination);
  gain.gain.setValueAtTime(start > 0.05 ? 0 : 1, 0); gain.gain.linearRampToValueAtTime(1, 0.03);
  gain.gain.setValueAtTime(1, length - end); gain.gain.linearRampToValueAtTime(0, length);
  src.start(0, start, length);
  return (await off.startRendering()).getChannelData(0);
}
const encode = (samples) => new Promise((ok, no) => {
  const w = new Worker(new URL('./mp3-worker.js', import.meta.url));
  w.onmessage = ({ data }) => { w.terminate(); data.error ? no(new Error(data.error)) : ok(data.blob); };
  w.onerror = () => { w.terminate(); no(new Error('the converter could not start')); };
  w.postMessage({ samples, rate: RATE, kbps: KBPS }, [samples.buffer]);
});

// value: the question's audio now. use(url): called with the finished clip, or '' to remove it.
// quiet(): called before recording, to stop anything the page is playing.
export function clipEditor(value, use, quiet) {
  const box = h('div', { class: 'clipper' }), file = h('input', { type: 'file', accept: 'audio/*,.mp3,.m4a,.wav,.ogg,.flac,.aac', hidden: true, id: 'a-file', onChange: (e) => { open(e.target.files[0]); e.target.value = ''; } });
  let playing = null, turn = 0;
  let rec = null;            // the recording under way: { stream, machine, raf, keep }
  const micOff = () => { const r = rec; rec = null; if (!r) return; cancelAnimationFrame(r.raf); r.source?.disconnect(); if (r.machine?.state === 'recording') r.machine.stop(); r.stream.getTracks().forEach((t) => t.stop()); };
  const hush = () => { const p = playing; playing = null; try { p?.stop(); } catch { /* already over */ } };
  const btn = (label, onClick, cls = '', attrs = {}) => h('button', { type: 'button', class: 'b ' + cls, onClick, ...attrs }, label);
  const dropZone = (label) => {
    const z = h('div', { class: 'drop' }, h('b', {}, label), h('small', {}, 'MP3, M4A, WAV and most other audio. It stays on this device until you save the set.'), h('div', { class: 'grp' }, btn('Choose a file', () => file.click()), btn('● Record', record, 'rec')));
    for (const t of ['dragenter', 'dragover']) z.addEventListener(t, (e) => { e.preventDefault(); z.classList.add('over'); });
    z.addEventListener('dragleave', (e) => { if (!z.contains(e.relatedTarget)) z.classList.remove('over'); });
    z.addEventListener('drop', (e) => { e.preventDefault(); z.classList.remove('over'); open(e.dataTransfer.files[0]); });
    return z;
  };
  async function record() {
    micOff(); hush(); quiet?.(); const mine = ++turn;
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return rest('This browser cannot record here. Record with another app, then choose the file.');
    audio().resume?.();                                  // while this still counts as a tap
    fill(box, file, h('small', { role: 'status' }, 'Waiting for the microphone. Your browser may ask you to allow it.'), h('div', { class: 'grp' }, btn('Cancel', () => rest())));
    let stream;
    // Echo and noise clean-up is made for calls: it eats music, humming and sound effects.
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true } }); }
    catch (e) {
      if (mine === turn) rest({ NotAllowedError: 'The microphone is blocked for this page. Allow it in your browser\'s site settings, then try again.', NotFoundError: 'No microphone was found on this device.', NotReadableError: 'The microphone is busy. Close any other app that is using it, then try again.' }[e.name] || 'The microphone could not be started.');
      return;
    }
    if (mine !== turn) { stream.getTracks().forEach((t) => t.stop()); return; }          // cancelled while the browser was asking
    try {
      const machine = new MediaRecorder(stream, { audioBitsPerSecond: 160000 }), parts = [], me = rec = { stream, machine, keep: true };
      machine.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
      machine.onstop = async () => {                     // also when the microphone is unplugged or taken by a call
        if (rec === me) micOff(); if (mine !== turn || !me.keep) return;
        try { await load(await new Blob(parts, { type: machine.mimeType }).arrayBuffer(), 'Your recording', true); } catch { rest('Nothing was recorded. Try again.'); }
      };
      const ear = audio().createAnalyser(), data = new Float32Array(ear.fftSize = 2048); me.source = audio().createMediaStreamSource(stream); me.source.connect(ear);
      const bar = h('i', {}), clock = h('b', {}, mmss(0)), stop = btn('■ Stop', () => machine.state === 'recording' && machine.stop(), 'no');
      let began = 0, level = 0;
      const tick = () => {
        if (rec !== me) return; me.raf = requestAnimationFrame(tick);
        ear.getFloatTimeDomainData(data); let top = 0; for (const v of data) top = Math.max(top, Math.abs(v));
        level = Math.max(top, level * 0.9); bar.style.width = Math.min(100, Math.sqrt(level) * 100) + '%';
        clock.textContent = mmss(began ? (performance.now() - began) / 1000 : 0);
      };
      machine.onstart = () => { began = performance.now(); setTimeout(() => { if (rec === me && machine.state === 'recording') machine.stop(); }, LONGEST * 1000); };
      fill(box, file, h('div', { class: 'taping' }, h('span', { class: 'dotrec', 'aria-hidden': 'true' }), h('span', { role: 'status' }, 'Recording'), clock, h('div', { class: 'level', 'aria-hidden': 'true' }, bar)),
        h('small', {}, `Up to ${LONGEST / 60} minutes. You can trim it next.`), h('div', { class: 'grp' }, stop, btn('Cancel', () => rest())));
      machine.start(); tick(); stop.focus();
    } catch { if (!rec) stream.getTracks().forEach((t) => t.stop()); rest('The recording could not be started.'); }
  }
  function rest(problem) {
    if (rec) rec.keep = false; micOff(); hush(); turn++;
    const embedded = isEmbedded(value);
    fill(box, file, problem ? h('small', { class: 'bad', role: 'alert' }, problem) : null, embedded
      ? [h('div', { class: 'have' }, h('b', {}, 'Clip saved inside this question'), h('small', {}, size(embeddedBytes(value))), btn('Trim', () => reopen())), dropZone('Drop another file here to replace it')]
      : dropZone('Drop an audio file here'));
  }
  async function reopen() { try { const b = await (await fetch(value)).blob(); await load(await b.arrayBuffer(), 'This clip'); } catch { rest('That clip could not be opened again.'); } }
  async function open(f) {
    if (!f) return;
    if (f.size > 200e6) return rest(`${f.name} is ${size(f.size)}, which is too big to open here. Cut it down first.`);
    try { await load(await f.arrayBuffer(), f.name); } catch { rest(`${f.name} could not be read as audio. It may be a video, copy-protected, or a type this browser cannot play. Try an MP3.`); }
  }
  async function load(bytes, name, taped) {
    hush(); const mine = ++turn; fill(box, file, h('small', { role: 'status' }, `Opening ${name}…`));
    const buffer = await audio().decodeAudioData(bytes);
    if (mine === turn) trim(buffer, name, taped);
  }
  function trim(buffer, name, taped) {
    const total = buffer.duration, longest = Math.min(MAX, total), least = Math.min(MIN, total);
    let start = 0, length = Math.min(taped ? MAX : USUAL, total);
    let loudest = 0; if (taped) for (const v of buffer.getChannelData(0)) loudest = Math.max(loudest, Math.abs(v));
    const canvas = h('canvas', {}), win = h('i', {}), wave = h('div', { class: 'wave' }, canvas, win), said = h('small', { role: 'status' });
    const A = h('input', { id: 'a-start', type: 'range', min: 0, step: 0.1, 'aria-label': 'Where the clip starts' }), av = h('output', {});
    const B = h('input', { id: 'a-length', type: 'range', min: least, max: longest, step: 0.1, value: length, 'aria-label': 'How long the clip is' }), bv = h('output', {});
    const paint = () => {
      start = Math.max(0, Math.min(start, total - length)); A.max = Math.max(0, total - length); A.value = start; B.value = length;
      av.textContent = mmss(start); bv.textContent = length.toFixed(1) + ' s';
      Object.assign(win.style, { left: (start / total) * 100 + '%', width: (length / total) * 100 + '%' });
      said.className = ''; said.textContent = `${name} is ${mmss(total)} long. This clip will be about ${size(length * KBPS * 125)}.${taped && loudest < 0.02 ? ' It is very quiet, so check the right microphone is on and move closer.' : ''}`;
    };
    // One bar for every few pixels, as tall as the loudest moment it covers.
    const draw = () => {
      const d = Math.min(2, devicePixelRatio || 1), W = canvas.width = wave.clientWidth * d, H = canvas.height = wave.clientHeight * d, c = canvas.getContext('2d'), data = buffer.getChannelData(0), n = Math.max(1, Math.floor(W / (4 * d))), per = data.length / n, skip = Math.max(1, Math.floor(per / 300));
      const peaks = Array.from({ length: n }, (_, i) => { let m = 0; for (let k = Math.floor(i * per); k < (i + 1) * per; k += skip) m = Math.max(m, Math.abs(data[k] || 0)); return m; }), top = Math.max(0.01, ...peaks);
      c.fillStyle = '#b98d4d'; peaks.forEach((p, i) => { const t = Math.max(2 * d, (p / top) * H * 0.88); c.fillRect(i * 4 * d, (H - t) / 2, 3 * d, t); });
    };
    const replay = () => { if (playing) preview(); };
    const preview = () => { hush(); audio().resume?.(); const s = playing = audio().createBufferSource(); s.buffer = buffer; s.connect(audio().destination); s.onended = () => { if (playing === s) { playing = null; hear.textContent = '▶ Hear it'; } }; s.start(0, start, length); hear.textContent = '■ Stop'; };
    const hear = btn('▶ Hear it', () => { if (playing) { hush(); hear.textContent = '▶ Hear it'; } else preview(); });
    const go = btn('Use this clip', async () => {
      hush(); go.disabled = hear.disabled = true; said.className = ''; said.textContent = 'Converting…'; const mine = turn;
      try {
        const blob = await encode(await cut(buffer, start, length));
        if (blob.size > AUDIO_MAX_BYTES) throw new Error('it came out too big, so choose a shorter part');
        const url = await toDataUrl(blob); if (mine === turn) use(url);
      } catch (e) { go.disabled = hear.disabled = false; said.className = 'bad'; said.textContent = `That did not convert: ${e.message}.`; }
    }, 'gold');
    A.addEventListener('input', () => { start = +A.value; paint(); }); A.addEventListener('change', replay);
    B.addEventListener('input', () => { length = +B.value; paint(); }); B.addEventListener('change', replay);
    // Drag the gold window along the sound, or tap to move it there.
    const move = (e) => { const r = wave.getBoundingClientRect(); start = ((e.clientX - r.left) / r.width) * total - grab; paint(); }; let grab = 0;
    wave.addEventListener('pointerdown', (e) => { e.preventDefault(); wave.setPointerCapture(e.pointerId); const r = wave.getBoundingClientRect(), at = ((e.clientX - r.left) / r.width) * total; grab = at >= start && at <= start + length ? at - start : length / 2; move(e); });
    wave.addEventListener('pointermove', (e) => { if (wave.hasPointerCapture(e.pointerId)) move(e); }); wave.addEventListener('pointerup', replay);
    fill(box, file, wave, said, h('label', { class: 'f' }, h('span', {}, 'Start'), h('div', { class: 'sl' }, A, av)), h('label', { class: 'f' }, h('span', {}, `Length (up to ${Math.round(longest)} seconds)`), h('div', { class: 'sl' }, B, bv)),
      h('div', { class: 'grp' }, hear, go, taped ? btn('● Record again', record, 'rec') : null, btn('Cancel', () => rest())));
    paint(); draw();
  }
  rest();
  return { el: box, stop: () => { turn++; micOff(); hush(); } };
}
