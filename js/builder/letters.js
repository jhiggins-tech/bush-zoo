// The word reveal editor: type a word, pick a step, tap the letters that should appear at it.
import { h, fill } from '../common.js';
import { WORD_MAX } from '../sets.js';

const isLetter = (ch) => /[\p{L}\p{N}]/u.test(ch), VOWEL = /[aeiou]/i;
const PRIME = 800;        // from the card opening to the first gap
export const tidyWord = (v) => [...String(v ?? '').normalize('NFC').replace(/\s+/g, ' ').trim()].slice(0, WORD_MAX).join('').trim();
export const lastStep = (r) => Math.max(0, ...(r.order || []).filter((n) => n != null));
export const revealLength = (r) => PRIME + lastStep(r) * (r.every || 3) * 1000;

// r: the question's wordReveal, changed in place. changed(): called after every edit. scrub(ms): show that moment on the TV.
export function wordEditor(r, changed, scrub) {
  r.word = tidyWord(r.word); r.every = Math.min(15, Math.max(0.5, Number(r.every) || 3));
  const chars = () => [...r.word], fix = () => { const given = Array.isArray(r.order) ? r.order : []; r.order = chars().map((ch, i) => (isLetter(ch) && Number.isInteger(given[i]) && given[i] >= 0 ? Math.min(99, given[i]) : null)); };
  fix();
  let brush = 1;          // the step a tap gives; null keeps a letter hidden until the answer
  const btn = (label, onClick, cls = '', attrs = {}) => h('button', { type: 'button', class: 'b ' + cls, onClick, ...attrs }, label);
  const tiles = h('div', { class: 'tiles', role: 'group', 'aria-label': 'Letters' }), steps = h('div', { class: 'grp', role: 'group', 'aria-label': 'Step to give' }), info = h('small', { role: 'status' });
  const word = h('input', { id: 'w-word', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', maxlength: WORD_MAX, placeholder: 'e.g. MOZAMBIQUE', value: r.word });
  const E = h('input', { id: 'w-every', type: 'range', min: 0.5, max: 10, step: 0.5, value: r.every, 'aria-label': 'Seconds between steps' }), ev = h('output', {});
  const S = h('input', { id: 'w-scrub', type: 'range', min: 0, step: 100, 'aria-label': 'Reveal position' }), sv = h('output', {});
  const times = () => { ev.textContent = r.every + ' s'; sv.textContent = (S.value / 1000).toFixed(1) + ' s'; };
  const paint = (toEnd = true) => {
    const top = lastStep(r), letters = chars().filter(isLetter).length, held = chars().filter((ch, i) => isLetter(ch) && r.order[i] == null).length;
    fill(tiles, chars().map((ch, i) => (!isLetter(ch) ? h('span', { class: 'gap' }, ch === ' ' ? '' : ch) : h('button', { type: 'button', class: 'tile' + (r.order[i] == null ? ' held' : r.order[i] === 0 ? ' start' : ''), 'aria-label': `${ch}, ${r.order[i] == null ? 'hidden until it is found' : 'step ' + r.order[i]}`,
      onClick: () => { r.order[i] = r.order[i] === brush ? null : brush; done(); tiles.children[i]?.focus(); } }, h('b', {}, ch), h('i', {}, r.order[i] ?? '–')))));
    const offer = Math.min(99, Math.max(top + 1, brush ?? 0));
    const pick = (n, label, hint) => btn(label, () => { brush = n; paint(false); }, 'st' + (brush === n ? ' on' : ''), { 'aria-pressed': String(brush === n), title: hint });
    fill(steps, pick(0, '0 start', 'Showing when the card opens'), Array.from({ length: offer }, (_, k) => pick(k + 1, String(k + 1))), pick(null, '– hidden', 'Stays hidden until it is found'));
    info.textContent = !letters ? 'Type a word to begin.' : `${top ? `${top} step${top === 1 ? '' : 's'}, so the last letters land about ${Math.round(top * r.every + 1)} seconds after the card opens. ` : 'No letters appear by themselves. '}${held ? `${held} letter${held === 1 ? ' stays' : 's stay'} hidden until it is found.` : 'The whole word will show by itself.'}`;
    S.max = revealLength(r); if (toEnd) S.value = S.max; times();
  };
  const done = () => { paint(); changed(); };
  const deal = (rank) => { const at = chars().map((ch, i) => i).filter((i) => isLetter(chars()[i])); r.order = chars().map(() => null); rank(at).forEach((i, n) => { r.order[i] = n + 1; }); brush = 1; done(); };
  const quick = [['Left to right', (a) => a], ['Random', (a) => { const x = [...a]; for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; }],
    ['Vowels first', (a) => [...a.filter((i) => VOWEL.test(chars()[i])), ...a.filter((i) => !VOWEL.test(chars()[i]))]], ['Vowels last', (a) => [...a.filter((i) => !VOWEL.test(chars()[i])), ...a.filter((i) => VOWEL.test(chars()[i]))]], ['Hide all', () => []]];
  // Letters either side of an edit keep the steps they had.
  word.addEventListener('input', () => {
    const was = chars(), had = r.order, now = [...tidyWord(word.value)]; let a = 0, z = 0;
    while (a < was.length && a < now.length && was[a] === now[a]) a++;
    while (z < was.length - a && z < now.length - a && was[was.length - 1 - z] === now[now.length - 1 - z]) z++;
    r.word = now.join(''); r.order = now.map((_, i) => (i < a ? had[i] : i >= now.length - z ? had[was.length - (now.length - i)] : null)); fix(); done();
  });
  E.addEventListener('input', () => { r.every = +E.value; paint(); changed(); });
  S.addEventListener('input', () => { times(); scrub(+S.value); });
  paint();
  const field = (label, ...kids) => h('div', { class: 'f' }, h('span', {}, label), ...kids);
  return { at: () => +S.value, el: h('div', { class: 'zoomer' }, h('label', { class: 'f' }, h('span', {}, 'Word or phrase'), word),
    field('Pick a step, then tap its letters. Tap again to clear.', steps, tiles), info,
    field('Or fill them all in one go', h('div', { class: 'grp' }, quick.map(([l, f]) => btn(l, () => deal(f))))),
    h('label', { class: 'f' }, h('span', {}, 'Seconds between steps'), h('div', { class: 'sl' }, E, ev)),
    h('label', { class: 'f' }, h('span', {}, 'Step through the reveal on the TV'), h('div', { class: 'sl' }, S, sv))) };
}
