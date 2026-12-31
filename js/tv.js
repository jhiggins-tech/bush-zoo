// The TV window: the zoo, with the categories or a question over the top. It never decides anything;
// it shows whatever the host window's state says, and can be reloaded at any moment.
/* global STEPS */
import { h, fill, has } from './common.js';
import { getSet, animalOf, animalPicture, ANIMALS, ARRIVALS, isAudio } from './sets.js';
import { loadState, revealAt, channel, openCategories, BATCH } from './state.js';
import { Card } from './card.js';
import { audio, sound } from './effects.js';
import { Player, gainFor } from './loudness.js';
import * as scene from './scene.js';

const $ = (i) => document.getElementById(i), INK = '#3d2210';
// How each animal stands beside its bubble, on the 1280 x 720 stage: width, height, left edge, and its mouth.
const POSE = { koala: [301, 400, 24, 0.75, 0.37], lori: [361, 370, -34, 0.97, 0.17], roo: [329, 400, -4, 0.95, 0.36], wombat: [352, 299, 0, 0.94, 0.46], croc: [452, 176, -104, 0.97, 0.48], echidna: [366, 246, -52, 0.97, 0.7] };
const PAW = '<ellipse cx="20" cy="27" rx="10.5" ry="8.5"></ellipse><circle cx="7" cy="17" r="4.4"></circle><circle cx="15.3" cy="9.5" r="4.6"></circle><circle cx="24.7" cy="9.5" r="4.6"></circle><circle cx="33" cy="17" r="4.4"></circle>';

let S = loadState(), set = null, setKey = '', shown = S.step, growing = false, party = S.party, view = '', aimed = 'all', card = null, clip = null, clipKey = '', blocked = false, started = false;
const send = channel((m) => {
  if (m.type === 'state') { S = m.state; if (m.act) begin(); apply(); }
  if (m.type === 'ask-tv') report();
});
const report = () => send('tv', { step: shown, growing, blocked, started, info: scene.info(), full: !!document.fullscreenElement });
setInterval(report, 2000);

/* ---------- size ---------- */
const size = () => { $('stage').style.transform = `scale(${$('view').clientWidth / 1280})`; };
new ResizeObserver(size).observe($('view')); size();

/* ---------- starting: browsers only allow sound after someone has pressed something in this window ---------- */
function begin() { started = true; $('cover').hidden = true; }
$('go').onclick = () => { audio().resume(); begin(); sound('hello'); document.documentElement.requestFullscreen?.().catch(() => {}); blocked = false; clipKey = ''; apply(); report(); };
addEventListener('pointerdown', () => { if (!started) return; audio().resume(); if (blocked) { blocked = false; clipKey = ''; apply(); report(); } });
addEventListener('keydown', (e) => { if (e.key === 'f') document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {}); });
let still; const wake = () => { document.body.classList.remove('idle'); clearTimeout(still); still = setTimeout(() => document.body.classList.add('idle'), 3000); }; ['pointermove', 'pointerdown'].forEach((n) => addEventListener(n, wake)); wake();

/* ---------- following the state ---------- */
const topicNow = () => set?.topics.find((t) => t.id === S.topic), questionNow = () => topicNow()?.questions.find((q) => q.id === S.qid);
let applying = false, again = false;
async function apply() {
  if (applying) { again = true; if (growing) scene.hurry(); return; }
  applying = true;
  do { again = false; await follow(); } while (again);
  applying = false; report();
}
async function follow() {
  const key = `${S.setId}/${S.setRev}`;
  if (key !== setKey) { try { set = await getSet(S.setId); } catch { set = null; } setKey = key; view = ''; }
  if (S.step < shown) { shown = S.step; scene.jump(shown); }
  if (S.step > shown) {
    overlay('zoo'); growing = true; report();
    while (S.step > shown) { const from = shown; await scene.grow(() => { shown++; if (S.effects) sound('grow'); report(); }, S.mode === 'meet'); if (shown === from) { shown = S.step; scene.jump(shown); } }
    growing = false; aimed = '';
  }
  if (S.party !== party) { party = S.party; scene.party(); if (S.effects) sound('grow'); }
  overlay(S.mode);
}

function overlay(mode) {
  const q = mode === 'card' ? questionNow() : null; if (mode === 'card' && !q) mode = 'zoo'; if ((mode === 'cats' && !set) || (mode === 'meet' && !S.meet)) mode = 'zoo';
  const next = mode === 'card' ? `card/${q.id}/${S.found}/${S.at}/${setKey}` : mode === 'meet' ? `meet/${S.meet.a}/${S.meet.beat}` : `${mode}/${setKey}/${mode === 'cats' ? `${S.step}/${S.meet?.a || ''}` : ''}`;
  if (next !== view) {
    view = next;
    if (mode === 'cats') { scene.lookOut(); drawCats(); }
    if (mode === 'card') drawAsk(q);
    if (mode === 'meet') { scene.lookHome(S.meet.a); if (S.meet.beat === 2) drawMeet(S.meet.a); }
    const on = { cats: mode === 'cats', ask: mode === 'card', meet: mode === 'meet' && S.meet.beat === 2 };
    for (const [id, yes] of Object.entries(on)) { const box = $(id); box.classList.toggle('off', !yes); if (!yes) setTimeout(() => { if (box.classList.contains('off')) fill(box); }, 700); }
    if (mode !== 'card') { asking = ''; card = null; }
  }
  if (mode !== 'zoo') aimed = ''; else if (S.step === shown && aimed !== S.map) { aimed = S.map; scene.lookMap(aimed); }          // the map view: all of it, one enclosure, or wandering
  paws(mode); play(mode === 'card' ? q : null);
}

/* ---------- an animal arriving: it walks on, big, with its name ---------- */
function drawMeet(a) {
  const [w, ht] = POSE[a], k = Math.min(640 / w, 500 / ht);
  fill($('meet'), h('div', { class: 'star', style: `width:${w * k}px;height:${ht * k}px;left:${640 - w * k / 2}px` }, h('div', { class: 'in' }, h('img', { src: animalPicture(a), alt: '' }))), h('div', { class: 'name' }, h('span', {}, ANIMALS[a])));
  if (S.effects) sound('arrive');
}

/* ---------- the categories ---------- */
// Category selection: one category for each animal living in the zoo. The newest one pops up last, on its own.
function drawCats() {
  const open = openCategories(set, S.step), n = Math.max(1, open.length), w = Math.min(290, 1244 / n);
  fill($('cats'), open.map(({ t, i, a }, k) => {
    const [pw, ph] = POSE[a], z = Math.min((w - 10) / pw, 270 / ph), late = S.meet?.a === a && n > 1;
    const longest = Math.max(...t.name.split(/\s+/).map((x) => x.length), 1), size = Math.min(30, (w - 44) / (longest * 0.79), t.name.length > 22 ? 24 : 30);
    const tail = h('span', {}); tail.innerHTML = `<svg viewBox="0 0 60 40" aria-hidden="true"><path d="M6 3L22 34L50 3" fill="#fffaf0" stroke="${INK}" stroke-width="6" stroke-linejoin="round"></path></svg>`;
    return h('div', { class: 'category', style: `left:${(1280 - n * w) / 2 + k * w}px;width:${w}px;bottom:${k % 2 ? 62 : 24}px;animation-delay:${late ? n * 90 + 700 : k * 90}ms` },
      h('div', { class: 'say', style: `font-size:${size}px` }, h('span', {}, t.name || `Category ${i + 1}`)), tail.firstChild,
      h('div', { class: 'who', style: `width:${pw * z}px;height:${ph * z}px;animation-delay:-${k * 0.7}s` }, h('img', { src: animalPicture(a), alt: ANIMALS[a] })));
  }));
  if (S.effects) sound('pop');
}

/* ---------- a question ---------- */
let asking = '';
function drawAsk(q) {
  const i = set.topics.indexOf(topicNow()), a = animalOf(set, i), [w, ht, left, mx, my] = POSE[a], box = $('ask');
  if (asking !== a || !card) {
    asking = a; scene.lookAt(a);
    const tipX = Math.min(368, left + w * mx + 10), tipY = 690 - ht + ht * my - 8, by = Math.max(130, Math.min(tipY, 492)), X = tipX - 376, Y = tipY - 30, B = by - 30;
    const tail = h('span', {}); tail.innerHTML = `<svg class="tail" aria-hidden="true"><path d="M9 ${B - 36}L${X} ${Y}L9 ${B + 34}" fill="#fffaf0" stroke="${INK}" stroke-width="7" stroke-linejoin="round"></path></svg>`;
    const hold = h('div', { class: 'hold' });
    fill(box, h('div', { class: 'bubble shut' }, h('div', { class: 'paper' }), tail.firstChild, hold),
      h('div', { class: 'asker', style: `left:${left}px;bottom:30px;width:${w}px;height:${ht}px` }, h('div', { class: 'shade', style: a === 'lori' ? 'left:44%;right:10%;bottom:12%' : null }), h('div', { class: 'in' }, h('img', { src: animalPicture(a), alt: ANIMALS[a] }))));
    card = new Card(hold, { onLetter: () => S.effects && sound('pop') });
  }
  const bubble = box.querySelector('.bubble'), who = box.querySelector('.asker'), id = q.id, act = (c) => { who.classList.remove('talk', 'yay'); void who.offsetWidth; who.classList.add(c); };
  const open = () => { if (view.startsWith(`card/${id}/`) && card) { card.show(questionNow() || q, S.found); bubble.classList.remove('shut'); } };
  if (S.found) { open(); act('yay'); if (S.effects) sound('found'); return; }
  const late = S.at - Date.now();
  if (late > 0) { bubble.classList.add('shut'); setTimeout(() => { open(); act('talk'); if (S.effects) sound('hello'); }, late); } else open();
}

/* ---------- five to find, and who they are for. An animal nobody has met yet is only a shadow ---------- */
let pawsShown = S.paws;
function paws(mode) {
  const el = $('paws'), of = S.round?.ids.length || BATCH, nextUp = STEPS[S.step]?.[0], pic = { roo: 'a/roo', koala: 'a/koala', croc: 'a/croc', aviary: 'a/lori', wombat: 'a/wombat', echidna: 'a/echidna' }[nextUp] || 'v/keeper';
  el.style.opacity = mode === 'card' ? 1 : 0; el.classList.toggle('full', S.paws >= of); el.setAttribute('aria-label', `${S.paws} of ${of} found`);
  el.innerHTML = Array.from({ length: of }, (_, i) => `<svg viewBox="0 0 40 40" class="${i < S.paws ? 'y' : ''}${i === S.paws - 1 && S.paws > pawsShown ? ' new' : ''}">${PAW}</svg>`).join('') + `<i></i><img src="zoo/${pic}.webp" alt=""${S.step < ARRIVALS.length ? ' class="secret"' : ''}>`;
  pawsShown = S.paws;
}

/* ---------- a card's sound ---------- */
function play(q) {
  const on = q && isAudio(q.audio) && S.sound.on && !S.found, key = on ? `${q.id}/${S.sound.n}` : '';
  if (key === clipKey) return; clipKey = key; clip?.pause(); card?.playing(false); if (!on) return; gainFor(String(q.audio).trim());
  setTimeout(() => {
    if (clipKey !== key) return; const over = (bad) => { if (clipKey !== key) return; card?.playing(false); send('sound-over', { n: S.sound.n, bad }); };
    (clip ||= new Player()).play(String(q.audio).trim(), q.audioLoop !== false, { still: () => clipKey === key, onended: () => over(false), onerror: () => over(true) })
      .then((on) => { if (on) card?.playing(true); }).catch((e) => { if (e.name === 'NotAllowedError') { blocked = true; report(); } });
  }, Math.max(0, S.at - Date.now() + 500));
}

/* ---------- go ---------- */
let last = 0;
(function frame(t) { requestAnimationFrame(frame); const dt = Math.min(100, (t || 0) - last); last = t || 0; card?.tick(revealAt(S), dt); })();
if (!scene.start($('gl'))) { $('sorry').hidden = false; $('sorry').textContent = 'The zoo needs WebGL 2. Turn on hardware acceleration in the browser settings, then reload. Questions still work.'; }
document.fonts.load('60px Chango').finally(() => { scene.jump(shown); apply(); send('hello-tv'); });
window.zooTv = { clip: () => clip, state: () => S, shown: () => shown, view: () => view, info: scene.info };
