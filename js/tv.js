// The TV window: the zoo, with the categories or a question over the top. It never decides anything;
// it shows whatever the host window's state says, and can be reloaded at any moment.
/* global STEPS */
import { h, fill, has } from './common.js';
import { getSet, animalOf, animalPicture, ANIMALS, MAX_TOPICS, isAudio, isEmpty } from './sets.js';
import { loadState, revealAt, channel, BATCH } from './state.js';
import { Card } from './card.js';
import { audio, sound } from './effects.js';
import * as scene from './scene.js';

const $ = (i) => document.getElementById(i), INK = '#3d2210';
// How each animal stands beside its bubble, on the 1280 x 720 stage: width, height, left edge, and its mouth.
const POSE = { koala: [301, 400, 24, 0.75, 0.37], lori: [361, 370, -34, 0.97, 0.17], roo: [329, 400, -4, 0.95, 0.36], wombat: [352, 299, 0, 0.94, 0.46], croc: [452, 176, -104, 0.97, 0.48], echidna: [366, 246, -6, 0.97, 0.7] };
const PAW = '<ellipse cx="20" cy="27" rx="10.5" ry="8.5"></ellipse><circle cx="7" cy="17" r="4.4"></circle><circle cx="15.3" cy="9.5" r="4.6"></circle><circle cx="24.7" cy="9.5" r="4.6"></circle><circle cx="33" cy="17" r="4.4"></circle>';

let S = loadState(), set = null, setKey = '', shown = S.step, growing = false, party = S.party, view = '', card = null, clip = null, clipKey = '', blocked = false, started = false;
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
    while (S.step > shown) { const from = shown; await scene.grow(() => { shown++; if (S.effects) sound('grow'); report(); }); if (shown === from) { shown = S.step; scene.jump(shown); } }
    growing = false;
  }
  if (S.party !== party) { party = S.party; scene.party(); if (S.effects) sound('grow'); }
  overlay(S.mode);
}

function overlay(mode) {
  const q = mode === 'card' ? questionNow() : null; if (mode === 'card' && !q) mode = 'zoo'; if (mode === 'cats' && !set) mode = 'zoo';
  const next = mode === 'card' ? `card/${q.id}/${S.found}/${S.at}/${setKey}` : `${mode}/${setKey}/${mode === 'cats' ? JSON.stringify(S.done[S.setId] || []) : ''}`;
  if (next !== view) {
    const was = view.split('/')[0]; view = next;
    if (mode === 'zoo' && was !== 'zoo' && S.step === shown) scene.lookOut();
    if (mode === 'cats') { scene.lookOut(); drawCats(); }
    if (mode === 'card') drawAsk(q);
    $('cats').classList.toggle('off', mode !== 'cats'); $('ask').classList.toggle('off', mode !== 'card');
    if (mode !== 'card') { asking = ''; card = null; setTimeout(() => { if (view === next) fill($('ask')); }, 400); }
    if (mode !== 'cats') setTimeout(() => { if (!view.startsWith('cats')) fill($('cats')); }, 400);
  }
  paws(mode); play(mode === 'card' ? q : null);
}

/* ---------- the categories ---------- */
function drawCats() {
  const topics = set.topics.slice(0, MAX_TOPICS), n = topics.length, w = Math.min(290, 1244 / n), done = new Set(S.done[S.setId] || []);
  fill($('cats'), topics.map((t, i) => {
    const a = animalOf(set, i), all = t.questions.filter((q) => !isEmpty(q)), over = all.length > 0 && all.every((q) => done.has(q.id)), [pw, ph] = POSE[a], k = Math.min((w - 10) / pw, 270 / ph);
    const longest = Math.max(...t.name.split(/\s+/).map((x) => x.length), 1), size = Math.min(30, (w - 44) / (longest * 0.79), t.name.length > 22 ? 24 : 30);
    const tail = h('span', {}); tail.innerHTML = `<svg viewBox="0 0 60 40" aria-hidden="true"><path d="M6 3L22 34L50 3" fill="${over ? '#e7e0c0' : '#fffaf0'}" stroke="${INK}" stroke-width="6" stroke-linejoin="round"></path></svg>`;
    const tick = h('span', {}); tick.innerHTML = '<svg class="tick" viewBox="0 0 34 34" fill="none" stroke="#2f7a3c" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="Finished"><path d="M6 18l8 9L29 7"></path></svg>';
    return h('div', { class: 'sign' + (over ? ' done' : ''), style: `left:${(1280 - n * w) / 2 + i * w}px;width:${w}px;bottom:${i % 2 ? 62 : 24}px;animation-delay:${i * 90}ms` },
      h('div', { class: 'say', style: `font-size:${size}px` }, over ? tick.firstChild : null, h('span', {}, t.name || `Category ${i + 1}`)), tail.firstChild,
      h('div', { class: 'who', style: `width:${pw * k}px;height:${ph * k}px;animation-delay:-${i * 0.7}s` }, h('img', { src: animalPicture(a), alt: ANIMALS[a] })));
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

/* ---------- five to find, and who they are for ---------- */
let pawsShown = S.paws;
function paws(mode) {
  const el = $('paws'), on = mode !== 'zoo', nextUp = STEPS[S.step]?.[0], pic = { roo: 'a/roo', koala: 'a/koala', croc: 'a/croc', aviary: 'a/lori', wombat: 'a/wombat', echidna: 'a/echidna' }[nextUp] || 'v/keeper';
  el.style.opacity = on ? 1 : 0; if (on) { el.classList.toggle('cats', mode === 'cats'); el.style.left = (mode === 'cats' ? 640 : 815) + 'px'; }
  el.classList.toggle('full', S.paws >= BATCH); el.setAttribute('aria-label', `${S.paws} of ${BATCH} found`);
  el.innerHTML = Array.from({ length: BATCH }, (_, i) => `<svg viewBox="0 0 40 40" class="${i < S.paws ? 'y' : ''}${i === S.paws - 1 && S.paws > pawsShown ? ' new' : ''}">${PAW}</svg>`).join('') + `<i></i><img src="zoo/${pic}.webp" alt="">`;
  pawsShown = S.paws;
}

/* ---------- a card's sound ---------- */
function play(q) {
  const on = q && isAudio(q.audio) && S.sound.on && !S.found, key = on ? `${q.id}/${S.sound.n}` : '';
  if (key === clipKey) return; clipKey = key; clip?.pause(); card?.playing(false); if (!on) return;
  setTimeout(() => {
    if (clipKey !== key) return; const el = clip ||= new Audio(); el.src = String(q.audio).trim(); el.loop = q.audioLoop !== false; el.currentTime = 0;
    el.onended = () => { card?.playing(false); send('sound-over', { n: S.sound.n }); };
    el.onerror = () => { card?.playing(false); send('sound-over', { n: S.sound.n, bad: true }); };
    el.play().then(() => { card?.playing(true); }).catch((e) => { if (e.name === 'NotAllowedError') { blocked = true; report(); } });
  }, Math.max(0, S.at - Date.now() + 500));
}

/* ---------- go ---------- */
let last = 0;
(function frame(t) { requestAnimationFrame(frame); const dt = Math.min(100, (t || 0) - last); last = t || 0; card?.tick(revealAt(S), dt); })();
if (!scene.start($('gl'))) { $('sorry').hidden = false; $('sorry').textContent = 'The zoo needs WebGL 2. Turn on hardware acceleration in the browser settings, then reload. Questions still work.'; }
document.fonts.load('60px Chango').finally(() => { scene.jump(shown); apply(); send('hello-tv'); });
window.zooTv = { state: () => S, shown: () => shown, view: () => view, info: scene.info };
