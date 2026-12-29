// The host window: the adult's controls. It owns the state (see state.js); every button changes the
// state and sends it to the TV.
import { h, fill, btn, confirmButton, clone, has, uid } from './common.js';
import { getSet, listSets, addStarter, animalOf, animalPicture, imageUrl, isAudio, isEmpty, MAX_TOPICS } from './sets.js';
import { loadState, saveState, revealAt, channel, BATCH, UPGRADES } from './state.js';
import { Card, revealLength, nextStep, plainAnswer } from './card.js';

const app = document.getElementById('app'), me = uid(), $ = (s) => app.querySelector(s);
const HOMES = { roo: 'kangaroos', koala: 'koalas', croc: 'crocodiles', aviary: 'birds', wombat: 'wombats', echidna: 'echidnas', gate: 'front gate' };
const ORDER = ['roo', 'koala', 'croc', 'aviary', 'wombat', 'echidna'], STEPS = [...ORDER, ...ORDER, 'gate', ...ORDER, ...ORDER, 'gate'];
let S = loadState(), set = null, sets = [], tv = null, tvSeen = 0, tvWin = null, note = '', past = [], asleep = false;

const send = channel((m) => {
  if (asleep && m.type !== 'claim') return;
  if (m.type === 'claim' && m.id !== me) { asleep = true; block(); }
  if (m.type === 'hello-tv') push(false);
  if (m.type === 'tv') { const before = JSON.stringify([tv?.step, tv?.growing, tv?.blocked, tv?.started, !tv]); tv = m; tvSeen = Date.now(); if (before !== JSON.stringify([m.step, m.growing, m.blocked, m.started, false])) paintTop(); }
  if (m.type === 'sound-over' && m.n === S.sound.n && S.sound.on) { S.sound.on = false; if (m.bad) note = 'That sound would not play.'; push(false); paintNow(); }
  if (m.type === 'set-saved') { if (m.id === S.setId) { S.setRev++; openSet(S.setId, true); } else refresh(); }
});
function push(act = true) { S.rev++; saveState(S); send('state', { state: S, act }); }

/* ---------- what can happen ---------- */
const done = () => (S.done[S.setId] ||= []), isDone = (q) => done().includes(q.id);
const topics = () => (set?.topics || []).slice(0, MAX_TOPICS), usable = (t) => t.questions.filter((q) => !isEmpty(q));
const topic = () => topics().find((t) => t.id === S.topic), question = () => (S.mode === 'card' ? topic()?.questions.find((q) => q.id === S.qid) : null);
const nextIn = (t) => t && usable(t).find((q) => !isDone(q));
// Every step can be taken back. The reveal is remembered paused, so a card comes back where it was left.
function step(fn) { const was = clone(S); was.reveal = { ms: revealAt(S), since: null }; past.push(was); if (past.length > 40) past.shift(); note = ''; fn(); push(); paint(); }
function undo() { const was = past.pop(); if (!was) return; const { effects, rate, rev, sound } = S; S = { ...was, effects, rate, rev, at: 0, sound: { n: sound.n + 1, on: false } }; push(); paint(); }

const showCats = () => step(() => { S.mode = 'cats'; S.qid = null; S.found = false; });
const showZoo = () => step(() => { S.mode = 'zoo'; S.qid = null; S.found = false; });
function ask(t, q) {
  if (!q) return;
  step(() => {
    const now = Date.now(), near = S.mode === 'card' && S.topic === t.id; S.at = now + (near ? 450 : 1700);          // time for the camera to get there
    Object.assign(S, { mode: 'card', topic: t.id, qid: q.id, found: false, reveal: { ms: 0, since: S.at + 500 }, sound: { n: S.sound.n + 1, on: isAudio(q.audio) } });
  });
}
const found = () => step(() => { const q = question(); S.reveal = { ms: revealAt(S), since: null }; S.found = true; S.sound.on = false; if (!isDone(q)) { done().push(q.id); S.paws = Math.min(BATCH, S.paws + 1); } });
const unlock = () => step(() => { S.mode = 'zoo'; S.qid = null; S.found = false; S.paws = 0; if (S.step < UPGRADES) S.step++; else S.party++; });
// The big button is always the next sensible thing, so a whole session can be run from it (or the space bar).
function main() {
  if (!set) return { label: 'Choose a question set', off: true };
  if (S.mode === 'card' && !S.found) return { label: 'Found it!', go: found };
  if (S.paws >= BATCH) return { label: S.step < UPGRADES ? 'Unlock the zoo!' : 'Celebrate!', go: unlock };
  if (S.mode === 'card') { const t = topic(), q = nextIn(t); return q ? { label: 'Next question', go: () => ask(t, q) } : { label: 'Back to the categories', go: showCats }; }
  if (S.mode === 'cats') return { label: topics().some(nextIn) ? 'Pick a category' : 'Every question is found', off: true };
  return { label: 'Show the categories', go: showCats };
}
const setReveal = (ms, run) => { S.reveal = { ms, since: run ? Date.now() : null }; push(); paintNow(); };
const setSound = (on) => { S.sound = { n: S.sound.n + 1, on }; push(); paintNow(); };

/* ---------- sets ---------- */
async function refresh() { sets = await listSets(); paint(); }
async function openSet(id, keep) {
  set = await getSet(id).catch(() => null); S.setId = set ? id : null;
  if (!keep || !topic()?.questions.some((q) => q.id === S.qid)) { if (S.mode !== 'zoo') { S.mode = 'zoo'; S.qid = null; S.found = false; } if (!keep) past = []; }
  push(false); await refresh();
}

/* ---------- page ---------- */
const openTv = () => { tvWin = window.open('tv.html', 'bush-zoo-tv', 'popup,width=1280,height=720'); if (!tvWin) { note = 'The browser blocked the new window. Allow pop-ups for this page, or open the TV page yourself.'; paintTop(); } };
function paint() {
  if (!$('.bar')) fill(app, h('header', { class: 'bar' }), h('div', { class: 'warn', role: 'status', hidden: true }), h('main', {}, h('section', { class: 'now', 'aria-label': 'On the TV now' }), h('section', { class: 'side' })));
  paintTop(); paintNow(); paintSide();
}
const live = () => tv && Date.now() - tvSeen < 6000;
function paintTop() {
  if (!$('.bar')) return;
  const on = live();
  fill($('.bar'), h('b', { class: 'brand' }, 'Bush zoo host'), h('span', { class: 'lamp' + (on ? ' ok' : ''), role: 'status' }, !on ? 'TV window is closed' : tv.growing ? 'The zoo is growing…' : 'TV is on'),
    btn(on ? 'Reopen the TV window' : 'Open the TV window', openTv, on ? '' : 'gold'), h('a', { class: 'b', href: 'builder.html', target: 'bush-zoo-builder' }, 'Edit questions'));
  const say = note || (on && !tv.started ? 'Drag the TV window to the TV, then press Start the zoo on it.' : on && tv.blocked ? 'The TV has no sound yet. Click once anywhere on the TV window.' : '');
  $('.warn').hidden = !say; $('.warn').textContent = say;
}
let mini = null, slider = null, clock = null;
function paintNow() {
  const box = $('.now'), q = question(), m = main(), len = q ? revealLength(q) : 0, running = S.reveal.since != null;
  const hold = h('div', { class: 'hold' }), view = h('div', { class: 'mini' }, q ? hold : h('div', { class: 'empty' }, S.mode === 'cats' ? 'The TV is showing the categories. Ask the kids to pick an animal.' : 'The TV is showing the zoo.'));
  slider = clock = mini = null;
  const answer = q && (plainAnswer(q.question) || q.wordReveal?.word), pic = q && imageUrl(q.question_image);
  fill(box, view, q ? h('div', { class: 'answer' }, 'Answer: ', h('b', {}, answer || (pic ? '' : 'none written')), pic ? h('img', { src: pic, alt: 'Answer picture', referrerpolicy: 'no-referrer' }) : null) : null,
    h('button', { type: 'button', class: 'main', disabled: !!m.off, onClick: () => { const now = main(); if (!now.off) now.go(); } }, m.label),
    q && !S.found && len ? h('div', { class: 'panel' }, h('h2', {}, 'Reveal'),
      slider = h('input', { type: 'range', min: 0, max: len, step: 50, 'aria-label': 'How much is showing', onInput: (e) => { S.reveal = { ms: +e.target.value, since: null }; push(); toggle.textContent = 'Play'; } }),
      h('div', { class: 'tools' }, clock = btn(running ? 'Pause' : 'Play', () => { const ms = revealAt(S); if (S.reveal.since != null) setReveal(ms, false); else setReveal(ms >= len ? 0 : ms, true); }),
        q.wordReveal ? btn('Next letters', () => setReveal(nextStep(q, revealAt(S)), false)) : null, btn('Show it all', () => setReveal(len, false)),
        [[0.5, 'Slow'], [1, 'Normal'], [2, 'Fast']].map(([r, l]) => btn(l, () => { const ms = revealAt(S), on = S.reveal.since != null; S.rate = r; setReveal(ms, on); }, S.rate === r ? 'on' : '', { 'aria-pressed': String(S.rate === r) })))) : null,
    q && !S.found && isAudio(q.audio) ? h('div', { class: 'panel' }, h('h2', {}, 'Sound'), h('div', { class: 'tools' }, btn(S.sound.on ? 'Play from the start' : 'Play again', () => setSound(true)), btn('Stop', () => setSound(false), '', { disabled: !S.sound.on }))) : null,
    h('div', { class: 'tools' }, btn('Undo', undo, '', { disabled: !past.length }), S.mode !== 'cats' && set ? btn('Categories', showCats) : null, S.mode !== 'zoo' ? btn('Just the zoo', showZoo) : null));
  const toggle = clock || {};
  if (q) { const fit = () => { const k = Math.min(view.clientWidth / 878, view.clientHeight / 566); hold.style.transform = `translate(${(view.clientWidth - 802 * k) / 2}px,${(view.clientHeight - 498 * k) / 2}px) scale(${k})`; }; new ResizeObserver(fit).observe(view); fit(); mini = new Card(hold); mini.show(q, S.found); }
}
function paintSide() {
  const cur = question();
  fill($('.side'),
    h('div', { class: 'tools' }, sets.length ? h('select', { 'aria-label': 'Question set', onChange: (e) => openSet(e.target.value) }, S.setId ? null : h('option', { value: '' }, 'Choose a question set'), sets.map((s) => h('option', { value: s.id, selected: s.id === S.setId }, `${s.name} (${s.count})`))) : h('p', {}, 'There are no question sets in this browser yet.'),
      sets.length ? null : btn('Add the starter set', async () => { try { const s = await addStarter(); await openSet(s.id); } catch (e) { note = `Could not add the starter set: ${e.message}`; paintTop(); } }, 'gold')),
    topics().map((t, i) => { const all = usable(t), n = all.filter(isDone).length, next = nextIn(t);
      return h('div', { class: 'cat' + (cur && S.topic === t.id ? ' on' : '') }, h('button', { type: 'button', class: 'top', disabled: !all.length, onClick: () => ask(t, next || all[0]) }, h('img', { src: animalPicture(animalOf(set, i)), alt: '' }), h('span', { class: 'nm' }, t.name || `Category ${i + 1}`), h('span', { class: 'count' }, `${n} of ${all.length} found`)),
        h('div', { class: 'qs' }, t.questions.map((q, k) => h('button', { type: 'button', class: (isDone(q) ? 'did ' : '') + (cur?.id === q.id ? 'cur' : ''), disabled: isEmpty(q), title: [q.answer, plainAnswer(q.question)].filter(has).join(': ') || 'Question ' + (k + 1), 'aria-label': `Question ${k + 1}${isDone(q) ? ', found' : ''}`, onClick: () => ask(t, q) }, k + 1)))); }),
    set && done().length ? confirmButton('Use these questions again', () => step(() => { S.done[S.setId] = []; if (S.mode === 'card') { S.mode = 'cats'; S.qid = null; S.found = false; } }), 'b', {}, 'Untick them all?') : null,
    h('div', { class: 'panel' }, h('div', { class: 'paws' }, Array.from({ length: BATCH }, (_, i) => h('i', { class: i < S.paws ? 'y' : '' })), S.paws >= BATCH ? 'Ready to unlock' : `${BATCH - S.paws} more to unlock`),
      h('div', { class: 'meter', role: 'img', 'aria-label': `${S.step} of ${UPGRADES} upgrades` }, h('div', { style: `width:${S.step / UPGRADES * 100}%` })),
      h('p', { class: 'fine' }, `${S.step} of ${UPGRADES} upgrades built. ${S.step < UPGRADES ? `Next: ${HOMES[STEPS[S.step]]}.` : 'The zoo is finished!'}`),
      h('div', { class: 'tools' }, btn('Grow the zoo now', () => step(() => { S.mode = 'zoo'; S.qid = null; S.found = false; S.step++; }), '', { disabled: S.step >= UPGRADES }), btn('Take one upgrade back', () => step(() => { S.step--; }), '', { disabled: !S.step }),
        confirmButton('Start the zoo over', () => step(() => { Object.assign(S, { step: 0, paws: 0, mode: 'zoo', qid: null, found: false }); }), 'b danger', {}, 'Empty the whole zoo?'))),
    h('label', { class: 'tick' }, h('input', { type: 'checkbox', checked: S.effects, onChange: (e) => { S.effects = e.target.checked; push(false); } }), 'Chimes and pops on the TV'),
    h('p', { class: 'fine' }, 'The space bar presses the big button. Everything is kept in this browser, so you can stop and carry on another day.'));
}
function block() { document.body.append(h('div', { class: 'block', role: 'alertdialog', 'aria-label': 'Host is open in another window' }, h('div', {}, h('b', {}, 'The host is open in another window.'), btn('Use this one instead', () => location.reload(), 'gold')))); }

addEventListener('keydown', (e) => {
  if (asleep || e.repeat || !(e.key === ' ' || e.key === 'ArrowRight' || e.key === 'PageDown')) return;
  if (e.target.closest('input,select,textarea') || (e.key === ' ' && e.target.closest('button,a') && !e.target.closest('.main'))) return;
  e.preventDefault(); const m = main(); if (!m.off) m.go();
});
let wasLive = null; setInterval(() => { if (live() !== wasLive) { wasLive = live(); paintTop(); } }, 1000);
let last = 0; (function frame(t) { requestAnimationFrame(frame); const dt = Math.min(100, (t || 0) - last); last = t || 0; const ms = revealAt(S); mini?.tick(ms, dt); if (slider && S.reveal.since != null) { slider.value = ms; if (ms >= +slider.max) { S.reveal = { ms: +slider.max, since: null }; clock.textContent = 'Play'; push(false); } } })();

send('claim', { id: me }); send('ask-tv');
document.fonts.load('60px Chango').finally(async () => {
  try { if (S.setId) set = await getSet(S.setId); if (!set) { S.setId = null; if (S.mode !== 'zoo') S.mode = 'zoo'; } sets = await listSets(); if (!set && sets.length === 1) return openSet(sets[0].id); }
  catch (e) { note = `This browser would not open its storage: ${e.message}`; }
  push(false); paint();
});
