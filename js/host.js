// The host window: the adult's controls. It owns the state (see state.js); every button changes the
// state and sends it to the TV.
import { h, fill, btn, confirmButton, clone, has, uid } from './common.js';
import { getSet, listSets, addStarter, needsStarter, animalsFor, animalPicture, imageUrl, isAudio, isEmpty, cueFor, ANIMALS, ARRIVALS, MAX_TOPICS } from './sets.js';
import { loadState, saveState, revealAt, channel, openCategories, deal, BATCH, UPGRADES } from './state.js';
import { Card, revealLength, nextStep, plainAnswer } from './card.js';

const app = document.getElementById('app'), me = uid(), $ = (s) => app.querySelector(s);
const HOMES = { roo: 'kangaroos', koala: 'koalas', croc: 'crocodiles', aviary: 'birds', wombat: 'wombats', echidna: 'echidnas', gate: 'front gate' };
const ORDER = ['roo', 'koala', 'croc', 'aviary', 'wombat', 'echidna'], STEPS = [...ORDER, ...ORDER, 'gate', ...ORDER, ...ORDER, 'gate'];
const MAPS = { all: 'showing the whole map', roam: 'wandering around the map' }, built = (k) => STEPS.slice(0, S.step).includes(k);          // the map view: homes can be looked at once they are there
let S = loadState(), set = null, sets = [], tv = null, tvSeen = 0, tvWin = null, note = '', past = [], asleep = false;

const send = channel((m) => {
  if (asleep && m.type !== 'claim') return;
  if (m.type === 'claim' && m.id !== me) { asleep = true; block(); }
  if (m.type === 'hello-tv') push(false);
  if (m.type === 'tv') { const before = JSON.stringify([tv?.step, tv?.growing, tv?.blocked, tv?.started, !tv]); tv = m; tvSeen = Date.now(); if (before !== JSON.stringify([m.step, m.growing, m.blocked, m.started, false])) paintTop(); }
  if (m.type === 'sound-over' && m.n === S.sound.n && S.sound.on) { S.sound.on = false; if (m.bad) note = 'That sound would not play.'; push(false); paintNow(); }
  if (m.type === 'set-saved') { if (m.id === S.setId) { S.setRev++; openSet(S.setId, true); } else refresh(); }
});
function push(act = true) { if (HOMES[S.map] && !built(S.map)) S.map = 'all'; S.rev++; saveState(S); send('state', { state: S, act }); }

/* ---------- what can happen ---------- */
const used = () => (S.used[S.setId] ||= {}), isUsed = (q) => !!used()[q.id];
const topics = () => (set?.topics || []).slice(0, MAX_TOPICS), usable = (t) => t.questions.filter((q) => !isEmpty(q)), open = () => openCategories(set, S.step);
const topic = () => topics().find((t) => t.id === S.topic), question = () => (S.mode === 'card' ? topic()?.questions.find((q) => q.id === S.qid) : null);
const roundTopic = () => S.round && topics().find((t) => t.id === S.round.topic), size = () => S.round?.ids.length || BATCH, complete = () => !!S.round && S.paws >= size();
const dealt = () => roundTopic()?.questions.find((q) => q.id === S.round.ids[S.paws]);          // the question this round is up to
const the = (a) => `the ${ANIMALS[a].toLowerCase()}`, coming = () => ARRIVALS[S.step];              // who arrives next, if anyone is left
// Every step can be taken back. The reveal is remembered paused, so a card comes back where it was left.
function step(fn) { const was = clone(S); was.reveal = { ms: revealAt(S), since: null }; past.push(was); if (past.length > 40) past.shift(); note = ''; fn(); push(); paint(); }
function undo() { const was = past.pop(); if (!was) return; const { effects, rate, rev, sound } = S; S = { ...was, effects, rate, rev, at: 0, sound: { n: sound.n + 1, on: false } }; push(); paint(); }

const showCats = () => step(() => { S.mode = 'cats'; S.qid = null; S.found = false; });
// The map view. Looking around is not a step of the game, so once the map is up, Undo skips it.
const toMap = (look = 'all') => Object.assign(S, { mode: 'zoo', map: look, meet: null, qid: null, found: false });
const showMap = (look) => { if (S.mode !== 'zoo') return step(() => toMap(look)); S.map = look; push(); paint(); };
function ask(t, q) {
  if (!q) return;
  step(() => {
    if (S.round?.topic !== t.id) { S.round = { topic: t.id, ids: deal(t, used()) }; S.paws = 0; }          // a new round: five from this animal's bank
    const ids = S.round.ids, k = ids.indexOf(q.id); if (k > S.paws) [ids[k], ids[S.paws]] = [ids[S.paws], ids[k]]; else if (k < 0) ids[S.paws] = q.id;
    const now = Date.now(), near = S.mode === 'card' && S.topic === t.id; S.at = now + (near ? 450 : 1700); S.meet = null;          // time for the camera to get there
    Object.assign(S, { mode: 'card', topic: t.id, qid: q.id, found: false, reveal: { ms: 0, since: S.at + 500 }, sound: { n: S.sound.n + 1, on: isAudio(q.audio) } });
  });
}
const pick = (t) => ask(t, S.round?.topic === t.id ? dealt() : t.questions.find((q) => q.id === deal(t, used())[0]));
const found = () => step(() => { const q = question(); S.reveal = { ms: revealAt(S), since: null }; S.found = true; S.sound.on = false; used()[q.id] = ++S.count; S.paws = Math.min(size(), S.paws + 1); });
const endRound = () => Object.assign(S, { round: null, paws: 0, topic: null, qid: null, found: false });
const unlock = () => step(() => { endRound(); toMap(); if (S.step < UPGRADES) S.step++; else S.party++; });
// An animal arrives in three beats, each waiting for the host to finish talking: the empty patch, the animal, its home.
const arriving = () => S.mode === 'meet' && S.meet.beat < 3;          // on its way, but not yet living in the zoo
const meet = () => step(() => { endRound(); S.meet = { a: coming(), beat: 1 }; S.mode = 'meet'; });
const beat = () => step(() => { S.meet = { ...S.meet, beat: S.meet.beat + 1 }; if (S.meet.beat === 3) S.step++; });
// The big button is always the next sensible thing, so a whole session can be run from it (or the space bar).
function main() {
  if (!set) return { label: 'Choose a question set', off: true };
  if (arriving()) return { label: S.meet.beat === 1 ? `Bring in ${the(S.meet.a)}` : 'Build its home', go: beat };
  if (S.mode === 'card' && !S.found) return { label: 'Found it!', go: found };
  if (complete()) return coming() ? { label: 'Meet the next animal!', go: meet } : { label: S.step < UPGRADES ? 'Grow the zoo!' : 'Celebrate!', go: unlock };
  if (S.round) return { label: S.mode === 'card' ? 'Next question' : `Carry on with ${roundTopic().name || 'the round'}`, go: () => ask(roundTopic(), dealt()) };
  if (!open().length) return coming() ? { label: `Meet ${the(coming())}`, go: meet } : { label: 'This set has no questions', off: true };
  if (S.mode === 'cats') return { label: 'Pick a category', off: true };
  return S.mode === 'meet' && open().some((x) => x.a === S.meet.a) ? { label: 'Show its category', go: showCats } : { label: 'Show the categories', go: showCats };
}
const setReveal = (ms, run) => { S.reveal = { ms, since: run ? Date.now() : null }; push(); paintNow(); };
const setSound = (on) => { S.sound = { n: S.sound.n + 1, on }; push(); paintNow(); };

/* ---------- sets ---------- */
async function refresh() { sets = await listSets(); paint(); }
async function openSet(id, keep) {
  set = await getSet(id).catch(() => null); S.setId = set ? id : null; if (!keep) past = [];
  const t = keep && roundTopic();                                       // an edited set carries on where it was, without any questions that have gone
  if (t) S.round.ids = S.round.ids.filter((q, i) => i < S.paws || t.questions.some((x) => x.id === q && !isEmpty(x)));
  if (S.round && !t) endRound();
  if ((S.mode === 'card' && !question()) || (!keep && S.mode === 'cats')) toMap();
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
const cue = ({ a, beat }) => h('div', { class: 'cue' }, h('img', { src: animalPicture(a), alt: '' }), h('div', {}, h('b', {}, ANIMALS[a]), h('p', {}, cueFor(set, a)), h('p', { class: 'fine' }, ['', 'The TV shows an empty patch. Who could be coming?', `The TV shows ${the(a)} and its name.`, 'The TV shows its new home being built.'][beat])));
// What the TV shows of the map, whenever the host likes. It is hidden while an animal is arriving: leaving then would lose the animal the kids have earned.
function mapPanel() {
  if (arriving()) return null;
  const look = (k, label) => btn(label, () => showMap(k), S.mode === 'zoo' && S.map === k ? 'on' : '', { 'aria-pressed': String(S.mode === 'zoo' && S.map === k) });
  const homes = [...ORDER, 'gate'].filter(built);
  return h('div', { class: 'panel' }, h('h2', {}, 'Map view'), h('div', { class: 'tools' }, look('all', 'Whole map'), look('roam', 'Auto scroll')),
    homes.length ? h('div', { class: 'tools', role: 'group', 'aria-label': 'Zoom in on' }, h('span', { class: 'fine' }, 'Zoom in on'), homes.map((k) => look(k, HOMES[k][0].toUpperCase() + HOMES[k].slice(1)))) : null);
}
let mini = null, slider = null, clock = null;
function paintNow() {
  const box = $('.now'), q = question(), m = main(), len = q ? revealLength(q) : 0, running = S.reveal.since != null;
  const hold = h('div', { class: 'hold' }), view = h('div', { class: 'mini' }, q ? hold : S.mode === 'meet' ? cue(S.meet) : h('div', { class: 'empty' }, S.mode === 'cats' ? 'The TV is showing the category selection. Ask the kids to pick one.' : `The TV is ${MAPS[S.map] || `close up on the ${HOMES[S.map]}`}.`));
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
    h('div', { class: 'tools' }, btn('Undo', undo, '', { disabled: !past.length }), S.round && !complete() ? confirmButton('End this round', () => step(() => { endRound(); if (open().length) S.mode = 'cats'; else toMap(); }), 'b', {}, 'Lose its paw prints?') : null),
    mapPanel());
  const toggle = clock || {};
  if (q) { const fit = () => { const k = Math.min(view.clientWidth / 878, view.clientHeight / 566); hold.style.transform = `translate(${(view.clientWidth - 802 * k) / 2}px,${(view.clientHeight - 498 * k) / 2}px) scale(${k})`; }; new ResizeObserver(fit).observe(view); fit(); mini = new Card(hold); mini.show(q, S.found); }
}
function paintSide() {
  const cur = question();
  fill($('.side'),
    h('div', { class: 'tools' }, sets.length ? h('select', { 'aria-label': 'Question set', onChange: (e) => openSet(e.target.value) }, S.setId ? null : h('option', { value: '' }, 'Choose a question set'), sets.map((s) => h('option', { value: s.id, selected: s.id === S.setId }, `${s.name} (${s.count})`))) : h('p', {}, 'There are no question sets in this browser yet.'),
      needsStarter(sets) ? btn(sets.some((s) => /^Bush zoo starter/.test(s.name)) ? 'Add the new starter set' : 'Add the starter set', async () => { try { const s = await addStarter(sets); await openSet(s.id); } catch (e) { note = `Could not add the starter set: ${e.message}`; paintTop(); } }, sets.length ? '' : 'gold') : null),
    topics().map((t, i) => {
      const a = animalsFor(set)[i], all = usable(t), fresh = all.filter((q) => !isUsed(q)).length, ready = open().some((x) => x.t === t), mine = S.round?.topic === t.id, off = !ready || (S.round && !mine) || (mine && complete()) || S.mode === 'meet';
      return h('div', { class: 'cat' + (mine ? ' on' : '') + (ready ? '' : ' shut') }, h('button', { type: 'button', class: 'top', disabled: off, onClick: () => pick(t) }, h('img', { src: animalPicture(a), alt: '' }), h('span', { class: 'nm' }, t.name || `Category ${i + 1}`),
        h('span', { class: 'count' }, !all.length ? 'No questions' : !ready ? `Opens with ${the(a)}` : fresh ? `${fresh} fresh of ${all.length}` : `All ${all.length} used, repeating`)),
        h('div', { class: 'qs' }, t.questions.map((q, k) => { const got = mine && S.round.ids.indexOf(q.id) >= 0 && S.round.ids.indexOf(q.id) < S.paws;
          return h('button', { type: 'button', class: (isUsed(q) ? 'did ' : '') + (cur?.id === q.id ? 'cur ' : '') + (mine && !got && S.round.ids.includes(q.id) ? 'next' : ''), disabled: isEmpty(q) || off || got, title: [q.answer, plainAnswer(q.question)].filter(has).join(': ') || 'Question ' + (k + 1), 'aria-label': `Question ${k + 1}${isUsed(q) ? ', used before' : ''}`, onClick: () => ask(t, q) }, k + 1); }))); }),
    set && Object.keys(used()).length ? confirmButton('Make every question fresh again', () => step(() => { S.used[S.setId] = {}; }), 'b', {}, 'Untick them all?') : null,
    h('div', { class: 'panel' }, h('div', { class: 'paws' }, Array.from({ length: size() }, (_, i) => h('i', { class: i < S.paws ? 'y' : '' })), complete() ? 'Round finished' : S.round ? `${size() - S.paws} more this round` : 'No round going'),
      h('div', { class: 'meter', role: 'img', 'aria-label': `${S.step} of ${UPGRADES} upgrades` }, h('div', { style: `width:${S.step / UPGRADES * 100}%` })),
      h('p', { class: 'fine' }, `${S.step} of ${UPGRADES} upgrades built. ${S.step < UPGRADES ? `Next: ${HOMES[STEPS[S.step]]}.` : 'The zoo is finished!'}`),
      h('div', { class: 'tools' }, btn('Grow the zoo now', () => step(() => { toMap(); S.step++; }), '', { disabled: S.step >= UPGRADES }), btn('Take one upgrade back', () => step(() => { if (S.mode === 'meet') toMap(); S.step--; if (S.round && !open().some((x) => x.t.id === S.round.topic)) { endRound(); if (S.mode === 'card') toMap(); } }), '', { disabled: !S.step || arriving() }),
        confirmButton('Start the zoo over', () => step(() => { endRound(); toMap(); S.step = 0; }), 'b danger', {}, 'Empty the whole zoo?'))),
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
  try { if (S.setId) set = await getSet(S.setId); if (!set) { S.setId = null; endRound(); if (S.mode !== 'zoo') toMap(); } sets = await listSets(); if (!set && sets.length === 1) return openSet(sets[0].id); }
  catch (e) { note = `This browser would not open its storage: ${e.message}`; }
  push(false); paint();
});
