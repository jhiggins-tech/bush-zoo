// A question card. It is only ever a few plain parts: a picture (which may zoom), a word (whose letters
// may arrive one by one), some text and a sound. Any mix will do: the card measures what it has been given
// and picks the arrangement that shows it largest. There are no fixed layouts to fill in.
import { h, fill, has } from './common.js';
import { imageUrl, isAudio, ZOOM_MS, ZOOM_MIN, ZOOM_MAX } from './sets.js';

const GAP = 24, LEAST = 22, WORD_START = 800;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), num = (v, d) => (Number.isFinite(v) ? v : d);
const isLetter = (ch) => /[\p{L}\p{N}]/u.test(ch);

// Where a picture (iw x ih) sits in its window (C x H) at progress p, 0 to 1, of a zoom reveal r. It pulls
// back from the anchor to the whole picture, or with r.reverse goes the other way.
export function zoomRect(C, H, iw, ih, r, p) {
  const fit = Math.min(C / iw, H / ih), zoom = Math.pow(r.zoom, r.reverse ? p : 1 - p), w = iw * fit * zoom, hh = ih * fit * zoom;
  return { w, h: hh, x: w >= C ? clamp(C / 2 - r.x * w, C - w, 0) : (C - w) / 2, y: hh >= H ? clamp(H / 2 - r.y * hh, H - hh, 0) : (H - hh) / 2 };
}
const lastStep = (w) => Math.max(0, ...(w.order || []).filter(Number.isFinite));
// How long a card's reveal runs, in milliseconds. 0 = nothing on it moves.
export const revealLength = (q) => Math.max(q && imageUrl(q.image) && q.imageReveal ? ZOOM_MS : 0, q && has(q.wordReveal?.word) && lastStep(q.wordReveal) ? WORD_START + lastStep(q.wordReveal) * num(q.wordReveal.every, 3) * 1000 : 0);
// The moments worth stopping at: each step of a word reveal.
export const nextStep = (q, ms) => { const e = num(q.wordReveal?.every, 3) * 1000; return Math.min(revealLength(q), WORD_START + (Math.floor(Math.max(0, ms - WORD_START + 1) / e) + 1) * e); };
// Jepoody replies are phrased as questions. "What is a wombat?" reads "A wombat" here; anything else is left as written.
export function plainAnswer(v) {
  const s = String(v ?? '').trim(), m = s.match(/^(?:what|who|where)(?:['’]s| is| are| was| were)\s+(.+?)\?+$/i);
  return m ? m[1][0].toUpperCase() + m[1].slice(1) : s;
}
export const SPEAKER = '<svg viewBox="0 0 64 48" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 17h9l13-11v36L14 31H5z" fill="currentColor"></path><path class="w1" d="M36 17q5 7 0 14"></path><path class="w2" d="M44 11q10 13 0 26"></path><path class="w3" d="M52 5q15 19 0 38"></path></svg>';

export class Card {
  // el: the box to fill, already sized. onLetter: called as letters land.
  constructor(el, { onLetter } = {}) { this.el = el; el.classList.add('card'); this.onLetter = onLetter; this.p = 0; this.qid = null; }

  show(q, found = false) {
    const same = this.qid === q?.id && this.q; if (!same) { this.p = 0; this.lit = 0; } this.qid = q?.id; this.q = q; this.found = found; this.last = 0;
    if (!q) { fill(this.el); this.parts = null; return; }
    const swap = found && imageUrl(q.question_image), src = swap || imageUrl(q.image), word = has(q.wordReveal?.word) ? q.wordReveal : null, reply = plainAnswer(q.question);
    let text = found ? reply || (word || swap ? '' : String(q.answer ?? '').trim()) : String(q.answer ?? '').trim();
    if (found && word && text.toLowerCase() === word.word.trim().toLowerCase()) text = '';
    const P = this.parts = { zoom: !swap && src && q.imageReveal ? { x: clamp(num(q.imageReveal.x, 0.5), 0, 1), y: clamp(num(q.imageReveal.y, 0.5), 0, 1), zoom: clamp(num(q.imageReveal.zoom, 4), ZOOM_MIN, ZOOM_MAX), reverse: !!q.imageReveal.reverse } : null };
    if (src) {
      P.img = h('img', { alt: '', referrerpolicy: 'no-referrer', draggable: 'false' }); P.pic = h('div', { class: 'pic' + (P.zoom ? ' zoom' : '') }, P.img);
      P.img.addEventListener('load', () => this.parts === P && this.arrange());
      P.img.addEventListener('error', () => { if (this.parts !== P) return; P.pic.remove(); P.pic = P.img = null; P.zoom = null; this.arrange(); this.onBroken?.(); });
      P.img.src = src;
    }
    if (word) {
      let i = 0; const tiles = [];
      P.word = h('div', { class: 'word', role: 'img', 'aria-label': found ? word.word : 'Word being revealed' }, word.word.trim().split(/( +)/).map((part) => { if (/^ +$/.test(part)) { i += part.length; return null; }
        return h('span', { class: 'wd' }, [...part].map((ch) => { const n = i++, t = isLetter(ch) ? h('span', { class: 'tile' }, h('b', {}, ch)) : h('span', { class: 'mark' }, ch); if (isLetter(ch)) tiles.push({ el: t, step: word.order?.[n], on: false }); return t; })); }));
      P.tiles = tiles; P.every = num(word.every, 3) * 1000; P.longest = Math.max(...word.word.trim().split(/ +/).map((w) => [...w].length));
    }
    if (text) P.text = h('p', { class: 'text' + (found ? ' yes' : '') + (text.length > 90 ? ' long' : '') }, text);
    if (!found && isAudio(q.audio)) { P.spk = h('div', { class: 'spk' + (P.pic || P.word ? '' : ' big') }); P.spk.innerHTML = SPEAKER; }
    P.foot = P.text || P.spk ? h('div', { class: 'foot' }, P.spk?.classList.contains('big') ? null : P.spk, P.text) : null;
    fill(this.el, P.pic, P.word, P.spk?.classList.contains('big') ? P.spk : null, P.foot?.childElementCount ? P.foot : null);
    this.arrange(); this.tick(this.ms || 0, 1e4);
  }
  playing(on) { this.parts?.spk?.classList.toggle('on', !!on); }

  // The largest type, up to "most", that fits a box w by hh. Returns the height it takes.
  fit(w, hh, most) {
    const t = this.parts.text; if (!t) return { font: 0, h: 0 };
    t.style.width = w + 'px'; let a = LEAST, b = most;
    const ok = (f) => { t.style.fontSize = f + 'px'; return t.scrollHeight <= hh + 1 && t.scrollWidth <= w + 1; };
    if (!ok(b)) { while (b - a > 1) { const m = (a + b) / 2; if (ok(m)) a = m; else b = m; } ok(a); } else a = b;
    return { font: a, h: t.offsetHeight };
  }
  // Tries each arrangement and keeps the one that shows the picture and the words largest.
  arrange() {
    const P = this.parts; if (!P) return; const W = this.el.clientWidth, H = this.el.clientHeight; if (!W || !H) return;
    const icon = P.spk && !P.spk.classList.contains('big') ? 92 + 20 : 0, tile = (w, hh) => Math.min(150, w / (P.longest * 1.12), hh / (1.36 * Math.max(1, P.word?.childElementCount || 1)));
    const iw = P.img?.naturalWidth || 16, ih = P.img?.naturalHeight || 9;
    this.el.classList.remove('beside');
    if (!P.pic) {
      const seen = P.word || P.spk?.classList.contains('big'), t = this.fit(W - icon, seen ? H * 0.5 : H, seen ? 76 : P.text?.textContent.length > 16 ? 92 : 170);
      const left = H - (t.h ? t.h + GAP * 1.5 : 0);
      if (P.word) this.sizeTiles(tile(W, left)); else if (seen) P.spk.style.width = Math.min(300, left * 1.1) + 'px';
      return;
    }
    let best = null; const wordH = P.word ? H * (0.14 + 0.1 * Math.min(2, P.word.childElementCount)) : 0, s = P.word ? tile(W, wordH) : 0, lines = P.word?.childElementCount || 0, below = P.word ? s * (1.24 * lines + 0.12 * (lines - 1)) + GAP : 0;
    const consider = (row, w, share) => {
      const f = P.text ? this.fit(row ? W * share : W - icon, row ? H : H * share, row ? 84 : 92) : { font: 0, h: icon ? 70 : 0 }, foot = Math.max(f.h, icon ? 70 : 0);
      const bw = row ? W - W * share - GAP * 1.5 : W, bh = row ? H : H - below - (foot ? foot + GAP : 0), k = Math.min(bw / iw, bh / ih); if (k <= 0) return;
      const score = (iw * k * ih * k) / (W * H) + 0.4 * Math.min(1, f.font / 66); if (!best || score > best.score + 0.01) best = { score, row, share, w: iw * k, h: ih * k };
    };
    for (const share of P.text ? [0.14, 0.2, 0.28, 0.38, 0.5] : [0]) consider(false, W, share);
    if (P.text && !P.word && !icon && iw / ih < 1.25) for (const share of [0.32, 0.4, 0.48]) consider(true, W, share);
    if (!best) return;
    this.el.classList.toggle('beside', best.row);
    if (P.text) this.fit(best.row ? W * best.share : W - icon, best.row ? H : H * best.share, best.row ? 84 : 92);
    if (P.word) this.sizeTiles(s);
    Object.assign(P.pic.style, { width: best.w + 'px', height: best.h + 'px' }); this.draw();
  }
  sizeTiles(s) { this.parts.word.style.setProperty('--s', Math.max(20, s) + 'px'); }

  // ms: how far the reveal has run. Moves smoothly forward to it; anything earlier (a slider) is shown at once.
  tick(ms, dt = 16) {
    this.ms = ms; const P = this.parts; if (!P) return;
    if (P.zoom) { const goal = this.found ? 1 : clamp(ms / ZOOM_MS, 0, 1), step = dt / 900; this.p = goal < this.p ? goal : Math.min(goal, this.p + step); if (this.p !== this.drawn) this.draw(); }
    if (P.tiles) {
      const due = P.tiles.filter((t) => this.found || t.step === 0 || (t.step != null && ms >= WORD_START + t.step * P.every)), now = performance.now(); let fresh = 0;
      for (const t of P.tiles) if (t.on && !due.includes(t)) { t.on = false; t.el.classList.remove('on'); }
      for (const t of due) if (!t.on) { if (this.found && dt < 1e3 && now - this.last < 90) break; t.on = true; t.el.classList.add('on'); this.last = now; if (t.step !== 0) fresh++; }
      if (fresh && dt < 1e3) this.onLetter?.();
    }
  }
  draw() {
    const { img, pic, zoom } = this.parts; this.drawn = this.p; if (!img?.naturalWidth) return;
    const C = pic.clientWidth, H = pic.clientHeight, r = zoom ? zoomRect(C, H, img.naturalWidth, img.naturalHeight, zoom, this.p) : { x: 0, y: 0, w: C, h: H };
    Object.assign(img.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px', visibility: 'visible' });
  }
}
