// Question builder. A question is a handful of plain parts: words, a picture that may zoom, a word whose
// letters arrive one by one, and a sound. Any mix works and the card arranges itself (js/card.js), so
// there are no layouts to choose. Everything is saved in this browser as you type; Export makes a file.
import { h, fill, btn, confirmButton, uid, clone, has, store } from '../common.js';
import { clipEditor, isEmbedded } from './clip.js';
import { pictureDrop, isInside } from './shot.js';
import { wordEditor } from './letters.js';
import { dragRows, freeName } from './arrange.js';
import { check, readSet, blankSet, newQuestion, newTopic, questionsOf, isImage, imageUrl, isAudio, isEmpty, listSets, getSet, putSet, dropSet, addStarter, download, fileName, animalsFor, animalPicture, ANIMALS, CUES, ZOOM_MIN, ZOOM_MAX, ZOOM_MS, MAX_TOPICS } from '../sets.js';
import { Card, revealLength, zoomRect, plainAnswer } from '../card.js';
import { channel } from '../state.js';

const app = document.getElementById('app'), $ = (s) => app.querySelector(s), OPEN = 'bush-zoo.builder';
let set = null, sets = [], sel = null, side = 'clue', note = '', saved = 'Saved in this browser';
const opened = new Map();        // question id -> parts opened but still empty
const tell = channel(() => {});

/* ---------- the set ---------- */
const locate = (k = sel) => { for (const t of set.topics) { const i = t.questions.findIndex((q) => q.id === k); if (i >= 0) return { t, i, q: t.questions[i] }; } return null; };
const parts = (q) => { const o = opened.get(q.id) || {}; return { picture: has(q.image) || !!o.picture, word: !!q.wordReveal, sound: has(q.audio) || !!o.sound, answer: has(q.question_image) || !!o.answer }; };
const openPart = (q, p, on) => opened.set(q.id, { ...opened.get(q.id), [p]: on });
// Values are Jepoody's dollar ladder. The zoo ignores them, but they are kept in order so a set still plays there.
function ladder(t) { const v = t.questions.map((q) => q.value).filter(Number.isFinite).sort((a, b) => a - b); if (v.length === t.questions.length) t.questions.forEach((q, i) => { q.value = v[i]; }); }

/* ---------- saving, as you go ---------- */
let timer = 0;
function touched() { saved = 'Saving…'; clearTimeout(timer); timer = setTimeout(save, 350); paintSaved(); paintList(); paintChecks(); preview(); }
async function save() {
  clearTimeout(timer); timer = 0; const it = set; if (!it) return;
  try { await putSet(it); saved = 'Saved in this browser'; tell('set-saved', { id: it.id }); const s = sets.find((x) => x.id === it.id); if (s && s.name !== it.name) { s.name = it.name; paintHead(); } }
  catch (e) { saved = 'Not saved'; say(`This browser could not save the set (${e.message}). Export it so nothing is lost.`); }
  paintSaved();
}
addEventListener('pagehide', () => { if (timer) save(); });
addEventListener('beforeunload', (e) => { if (timer) { save(); e.preventDefault(); } });
async function use(next, text = '') { if (timer) await save(); set = next; opened.clear(); sel = questionsOf(set)[0]?.id ?? null; side = 'clue'; note = text; adding = null; saved = 'Saved in this browser'; store.set(OPEN, set.id); document.body.classList.remove('editing'); sets = await listSets(); render(); }
async function keep(next, text) { await putSet(next); tell('set-saved', { id: next.id }); await use(next, text); }
const named = (name) => freeName(name, new Set(sets.map((s) => s.name.toLowerCase())));
async function openFiles(files) {
  for (const f of files) try { const s = readSet(JSON.parse(await f.text()), f.name.replace(/\.json$/i, '')); s.name = named(s.name); await keep(s, `Opened ${f.name}. It now lives in this browser as ${s.name}.`); } catch (e) { say(`Could not open ${f.name}: ${e instanceof SyntaxError ? 'it is not a JSON file' : e.message}.`); }
}
const say = (text) => { note = text; paintNote(); };

/* ---------- add categories from another set ---------- */
let adding = null; const addBox = h('div', { class: 'adder' });
const starter = () => set.topics.every((t) => /^Category \d+$/.test(t.name) && t.questions.every(isEmpty));
async function readFrom(id) { const s = await getSet(id); adding = { id, name: s.name, topics: s.topics.map((t) => ({ t, on: true })) }; paintAdder(); }
function paintAdder() {
  const others = sets.filter((s) => s.id !== set.id);
  if (!adding) { fill(addBox, others.length ? btn('+ Add categories from another set', () => { adding = { topics: [] }; paintAdder(); }, 'add big') : null); return; }
  const n = adding.topics.filter((p) => p.on).length;
  fill(addBox, h('div', { class: 'panel' }, h('b', {}, 'Add categories from another set'),
    h('select', { 'aria-label': 'Set', onChange: (e) => e.target.value && readFrom(e.target.value) }, h('option', { value: '' }, 'Choose a set…'), others.map((s) => h('option', { value: s.id, selected: s.id === adding.id }, s.name))),
    adding.topics.length ? h('div', { class: 'picks' }, adding.topics.map((p, i) => tick(`${p.t.name || `Category ${i + 1}`} (${p.t.questions.length})`, p.on, (on) => { p.on = on; paintAdder(); }))) : null,
    h('div', { class: 'grp' }, adding.topics.length ? btn(`Add ${n} categor${n === 1 ? 'y' : 'ies'}`, addPicked, 'gold', { disabled: !n }) : null, btn('Cancel', () => { adding = null; paintAdder(); }))));
}
function addPicked() {
  const blank = starter(), taken = new Set((blank ? [] : set.topics).map((t) => t.name.trim().toLowerCase()));
  const fresh = adding.topics.filter((p) => p.on).map(({ t }) => { const c = clone(t); c.id = uid(); c.questions.forEach((q) => { q.id = uid(); }); c.name = freeName(c.name, taken); taken.add(c.name.toLowerCase()); return c; });
  if (blank) set.topics = []; set.topics.push(...fresh); adding = null; sel = fresh[0].questions[0]?.id ?? sel; structural();
}

// Each animal has one category, so choosing one that is taken swaps the two.
function giveAnimal(ti, a) { const now = animalsFor(set), other = now.indexOf(a); set.topics.forEach((t, i) => { t.animal = now[i]; }); if (other >= 0) set.topics[other].animal = now[ti]; set.topics[ti].animal = a; structural(); }
// The words the host reads out when an animal arrives. Only the ones that have been changed are kept in the set.
let cuesOpen = false;
const cueCards = () => h('details', { class: 'cues', open: cuesOpen, onToggle: (e) => { cuesOpen = e.target.open; } }, h('summary', {}, 'Cue cards'), h('p', { class: 'mut' }, 'For you to read out as each animal arrives. Only the host window shows them.'),
  Object.entries(ANIMALS).map(([a, name]) => h('label', { class: 'cuecard' }, h('img', { src: animalPicture(a), alt: '' }), h('span', {}, name), h('textarea', { id: 'set-cue-' + a, rows: 3, placeholder: CUES[a], value: set.cues?.[a] ?? '', onInput: (e) => { const v = e.target.value; set.cues = { ...set.cues, [a]: v }; if (!has(v)) delete set.cues[a]; if (!Object.keys(set.cues).length) delete set.cues; touched(); } }))));

/* ---------- building blocks ---------- */
const field = (label, input, hint) => h('label', { class: 'f' }, h('span', {}, label), input, hint ? h('small', {}, hint) : null);
const tick = (label, on, fn) => h('label', { class: 'tick' }, h('input', { type: 'checkbox', checked: on, onChange: (e) => fn(e.target.checked) }), h('span', {}, label));
function bind(obj, key, attrs = {}, after) { const { rows, ...rest } = attrs; return h(rows ? 'textarea' : 'input', { rows, autocomplete: 'off', ...rest, value: obj[key] ?? '', onInput: (e) => { obj[key] = e.target.value; touched(); after?.(); } }); }
const part = (title, remove, ...kids) => h('section', { class: 'part', 'aria-label': title }, h('header', {}, h('b', {}, title), btn('Remove', remove, 'danger')), kids);

/* ---------- page ---------- */
let endDrag = null;
function render() {
  fill(app, h('header', { class: 'bar' }), h('p', { class: 'note', role: 'status', hidden: true }), h('div', { class: 'checks' }),
    h('main', {}, h('nav', { class: 'list', 'aria-label': 'Questions' }), h('section', { class: 'work' }, h('div', { class: 'crumbs' }), h('div', { class: 'tv' }, h('div', { class: 'tvbox' }, hold), h('div', { class: 'tvctl' }), h('div', { class: 'manage' })), h('div', { class: 'edit' }))));
  endDrag?.(); endDrag = dragRows($('.list'), dropped); new ResizeObserver(fitTv).observe($('.tvbox'));
  paintHead(); paintNote(); paintChecks(); paintList(); paintEditor(); preview(0);
}
const paintSaved = () => { const s = $('.saved'); if (s) s.textContent = saved; };
const paintNote = () => { const n = $('.note'); if (n) { n.hidden = !note; n.textContent = note; } };
function paintHead() {
  const file = h('input', { type: 'file', accept: '.json,application/json', multiple: true, hidden: true, id: 'import', onChange: (e) => { openFiles([...e.target.files]); e.target.value = ''; } });
  fill($('.bar'), h('b', { class: 'brand' }, 'Question builder'), h('span', { class: 'saved', role: 'status' }, saved),
    h('select', { id: 'which', 'aria-label': 'Question set', onChange: async (e) => use(await getSet(e.target.value)) }, sets.map((s) => h('option', { value: s.id, selected: s.id === set.id }, s.name))),
    btn('New', () => { const s = blankSet(); s.name = named(s.name); keep(s, 'Started a new set.'); }), btn('Copy', () => { const s = clone(set); s.id = uid(); s.name = named(s.name); keep(s, `This is a copy, called ${s.name}.`); }),
    confirmButton('Delete', async () => { clearTimeout(timer); timer = 0; const name = set.name; await dropSet(set.id); tell('set-saved', { id: set.id }); sets = await listSets(); if (sets.length) use(await getSet(sets[0].id), `Deleted ${name}.`); else keep(blankSet(), `Deleted ${name}.`); }, 'b danger', {}, 'Delete this set?'),
    btn('Import', () => file.click()), file, sets.some((s) => /^Bush zoo starter/.test(s.name) && s.count >= 60) ? null : btn('Add the starter set', async () => { try { await save(); const s = await addStarter(); s.name = named(s.name); await keep(s, `Added the starter set, called ${s.name}.`); } catch (e) { say(`Could not add the starter set: ${e.message}`); } }), btn('Export JSON', () => { download(set); say(`Saved ${fileName(set)} to your downloads.`); }, 'gold'), h('a', { class: 'b', href: 'host.html', target: 'bush-zoo-host' }, 'Host'));
}
function paintChecks() { const all = check(set), was = $('.checks details')?.open; fill($('.checks'), all.length ? h('details', { open: was || null }, h('summary', {}, `${all.length} thing${all.length === 1 ? '' : 's'} to check`), h('ul', {}, all.map((x) => h('li', {}, x)))) : null); }
function paintList() {
  const box = $('.list'), top = box.scrollTop, focus = document.activeElement?.id || ''; if (/^(topic|set)-/.test(focus)) return markRows();          // never rebuild a field being typed in
  const whose = animalsFor(set);
  fill(box, h('div', { class: 'names' }, field('Set name', bind(set, 'name', { id: 'set-name', maxlength: 60 })), cueCards()),
    set.topics.map((t, ti) => h('div', { class: 'topic', 'data-t': t.id }, h('div', { class: 'th' },
      h('span', { class: 'face', title: `${ANIMALS[whose[ti]]} asks these questions` }, h('img', { src: animalPicture(whose[ti]), alt: '' }), h('select', { 'aria-label': 'Animal that asks these questions', onChange: (e) => giveAnimal(ti, e.target.value) }, Object.entries(ANIMALS).map(([k, v]) => h('option', { value: k, selected: k === whose[ti] }, v)))),
      bind(t, 'name', { id: 'topic-' + t.id, class: 'tname', placeholder: `Category ${ti + 1}`, 'aria-label': `Category ${ti + 1} name`, maxlength: 40 }),
      btn('↑', () => { set.topics.splice(ti - 1, 0, ...set.topics.splice(ti, 1)); structural(); }, 'i', { disabled: !ti, 'aria-label': 'Move category up' }), confirmButton('✕', () => { set.topics.splice(ti, 1); if (!locate()) sel = questionsOf(set)[0]?.id ?? null; structural(); }, 'b i', { 'aria-label': 'Remove category' }, 'Remove?')),
      t.questions.map(row), btn('+ Question', () => { const q = newQuestion(); t.questions.push(q); structural(); select(q.id, true); }, 'add'))),
    btn('+ Category', () => { const t = newTopic(`Category ${set.topics.length + 1}`); set.topics.push(t); sel = t.questions[0].id; structural(); }, 'add big', { disabled: set.topics.length >= MAX_TOPICS }), addBox);
  paintAdder(); box.scrollTop = top;
}
function row(q, i) {
  const thumb = [q.image, q.question_image].find((v) => has(v) && isImage(v)), tags = [has(q.image) && q.imageReveal && 'Zoom', has(q.wordReveal?.word) && 'Word', has(q.audio) && 'Sound'].filter(Boolean);
  return h('div', { class: 'line', 'data-k': q.id }, h('span', { class: 'grip', 'aria-hidden': 'true', title: 'Drag to move' }), h('button', { type: 'button', class: 'row' + (q.id === sel ? ' on' : ''), 'data-k': q.id, 'aria-current': q.id === sel ? 'true' : null, onClick: () => select(q.id, true) },
    h('span', { class: 'val' }, i + 1), h('span', { class: 'tx' }, h('span', {}, has(q.answer) ? q.answer : isEmpty(q) ? 'Empty' : '(no words)'), h('em', {}, plainAnswer(q.question) || (has(q.wordReveal?.word) ? q.wordReveal.word : has(q.question_image) ? 'Picture answer' : 'No answer yet'))),
    h('span', { class: 'md' }, thumb ? h('img', { src: imageUrl(thumb), alt: '', loading: 'lazy', referrerpolicy: 'no-referrer', onError: (e) => e.target.replaceWith(h('span', { class: 'th0 bad', title: 'Picture will not load' }, '!')) }) : null, tags.map((x) => h('i', {}, x)))));
}
const markRows = () => app.querySelectorAll('.row').forEach((r) => r.classList.toggle('on', r.dataset.k === sel));
function structural() { document.activeElement?.blur?.(); touched(); paintEditor(); }
function select(k, open) { sel = k; side = 'clue'; if (open) document.body.classList.add('editing'); markRows(); paintEditor(); preview(0); if (open && matchMedia('(max-width: 899px)').matches) scrollTo(0, 0); }

/* ---------- editor ---------- */
let clipper = null, drops = [], scrubAt = null;
function paintEditor() {
  const at = set && locate(), box = $('.edit'); clipper?.stop(); clipper = null; drops.forEach((d) => d.stop()); drops = []; scrubAt = null;
  if (!at) { fill($('.crumbs')); fill($('.manage')); fill(box, h('p', { class: 'mut' }, 'Pick a question, or add one.')); return; }
  const { t, i, q } = at, P = parts(q), order = questionsOf(set), n = order.indexOf(q);
  fill($('.crumbs'), btn('‹ All questions', () => { document.body.classList.remove('editing'); $(`.row[data-k="${sel}"]`)?.scrollIntoView({ block: 'center' }); }, 'back'), h('b', {}, `${t.name || 'Untitled category'}, question ${i + 1}`),
    btn('‹', () => select(order[n - 1].id), 'i', { disabled: !n, 'aria-label': 'Previous question' }), btn('›', () => select(order[n + 1].id), 'i', { disabled: n === order.length - 1, 'aria-label': 'Next question' }));
  const add = (p, label, make) => (P[p] ? null : btn('+ ' + label, () => { openPart(q, p, true); make?.(); side = p === 'answer' ? 'reply' : 'clue'; structural(); }));
  fill(box, field('Question', bind(q, 'answer', { id: 'q-clue', rows: 2, placeholder: 'Leave empty if the picture says it all', onFocus: () => show('clue') })),
    P.picture ? part('Picture', () => { openPart(q, 'picture', false); delete q.image; delete q.imageReveal; structural(); }, pictureField(q, 'image', 'q-image', 'Picture', 'clue'), zoomPart(q)) : null,
    P.word ? part('Word that fills in', () => { delete q.wordReveal; structural(); }, wordBox(q)) : null,
    P.sound ? part('Sound', () => { openPart(q, 'sound', false); delete q.audio; delete q.audioLoop; structural(); },
      (clipper = clipEditor(q.audio, (clip) => { q.audio = clip; if (clip && q.audioLoop === undefined) q.audioLoop = false; structural(); }, () => app.querySelectorAll('.edit audio').forEach((a) => a.pause()))).el,
      isEmbedded(q.audio) ? null : h('input', { type: 'url', id: 'q-audio', 'aria-label': 'Sound web address', placeholder: 'or its address: https://… .mp3', value: q.audio ?? '', onChange: (e) => { q.audio = e.target.value; structural(); } }),
      has(q.audio) && isAudio(q.audio) ? h('audio', { controls: true, preload: 'metadata', src: String(q.audio).trim() }) : null, tick('Keep repeating until it is found', q.audioLoop !== false, (on) => { if (on) delete q.audioLoop; else q.audioLoop = false; touched(); })) : null,
    h('div', { class: 'adds' }, add('picture', 'Picture'), add('word', 'Word that fills in', () => { q.wordReveal = { word: '', order: [], every: 3 }; }), add('sound', 'Sound', () => { q.audioLoop = false; })),
    field('Answer', bind(q, 'question', { id: 'q-reply', rows: 2, onFocus: () => show('reply') }), 'Shown when you press Found it! The host sees it from the start.'),
    P.answer ? part('Answer picture', () => { openPart(q, 'answer', false); delete q.question_image; structural(); }, pictureField(q, 'question_image', 'q-replyimg', 'Answer picture', 'reply')) : h('div', { class: 'adds' }, add('answer', 'Answer picture')));
  fill($('.manage'), h('span', {}, 'This question'), h('div', { class: 'grp' }, btn('Move up', () => moveTo(t, i, i - 1), '', { disabled: !i }), btn('Move down', () => moveTo(t, i, i + 1), '', { disabled: i === t.questions.length - 1 }),
    set.topics.length > 1 ? h('select', { class: 'b', id: 'q-to', 'aria-label': 'Move to another category', onChange: (e) => dropped(q.id, { topic: e.target.value, before: null }) }, h('option', { value: '', selected: true, disabled: true }, 'Move to…'), set.topics.map((x, k) => (x === t ? null : h('option', { value: x.id }, x.name || `Category ${k + 1}`)))) : null,
    btn('Duplicate', () => { const c = { ...clone(q), id: uid() }; t.questions.splice(i + 1, 0, c); sel = c.id; structural(); }), confirmButton('Delete question', () => { t.questions.splice(i, 1); sel = (t.questions[i] || t.questions[i - 1] || questionsOf(set)[0])?.id ?? null; structural(); }, 'b danger')));
}
function moveTo(t, i, j) { t.questions.splice(j, 0, ...t.questions.splice(i, 1)); ladder(t); structural(); }
function dropped(k, to) {
  const a = locate(k), b = to.swap && locate(to.swap); if (!a) return;
  if (b) { [a.q.value, b.q.value] = [b.q.value, a.q.value]; a.t.questions[a.i] = b.q; b.t.questions[b.i] = a.q; }
  else { const t = set.topics.find((x) => x.id === to.topic); if (!t) return; a.t.questions.splice(a.i, 1); const i = to.before ? t.questions.findIndex((q) => q.id === to.before) : -1; t.questions.splice(i < 0 ? t.questions.length : i, 0, a.q); ladder(t); }
  sel = k; side = 'clue'; structural();
}
// A picture: a drop area, then its web address, with a button to swap that for a copy kept in the set.
function pictureField(q, key, id, label, face) {
  const d = pictureDrop(id, () => q[key] ?? '', (value) => { q[key] = value; side = face; structural(); }); drops.push(d);
  const seeKeep = () => { d.keep.hidden = !d.isLink(); }; seeKeep();
  return h('div', { class: 'f' }, d.el, isInside(q[key]) ? null : h('div', { class: 'addr' }, h('input', { id, type: 'url', 'aria-label': `${label}, web address`, placeholder: 'or its address: https://…', value: q[key] ?? '', onFocus: () => show(face), onPaste: d.onPaste, onChange: (e) => { q[key] = e.target.value; structural(); } }), d.keep));
}
function wordBox(q) { const w = wordEditor(q.wordReveal, () => touched(), (ms) => scrub(ms)); scrubAt = w.at; return w.el; }
/* the zoom: drag the frame on the picture, set how close it gets */
function zoomPart(q) {
  if (!has(q.image)) return null;
  const on = tick('Zoom reveal: start close up and slowly show it all', !!q.imageReveal, (v) => { if (v) q.imageReveal = { x: 0.5, y: 0.5, zoom: 6 }; else delete q.imageReveal; structural(); }); if (!q.imageReveal) return on;
  const r = q.imageReveal, lim = (v, a, b) => Math.min(b, Math.max(a, v)), num = (v, d) => (Number.isFinite(v) ? v : d); r.x = lim(num(r.x, 0.5), 0, 1); r.y = lim(num(r.y, 0.5), 0, 1); r.zoom = lim(num(r.zoom, 4), ZOOM_MIN, ZOOM_MAX);
  const img = h('img', { src: imageUrl(q.image), alt: 'The whole picture. Tap or drag to choose where the zoom starts.', draggable: 'false', referrerpolicy: 'no-referrer' }), near = h('div', { class: 'win' }), stage = h('div', { class: 'stage' }, img, near), info = h('small', {});
  // The slider runs on a log scale, so each step looks like the same amount of zoom.
  const Z = h('input', { id: 'z-zoom', type: 'range', min: 0, max: 100, step: 1 }), zv = h('output', {}), V = h('input', { id: 'z-scrub', type: 'range', min: 0, max: ZOOM_MS, step: 50 }), vv = h('output', {});
  const paint = () => {
    Z.value = 100 * Math.log(r.zoom / ZOOM_MIN) / Math.log(ZOOM_MAX / ZOOM_MIN); zv.textContent = r.zoom + '×'; vv.textContent = (V.value / 1000).toFixed(1) + ' s'; const iw = img.naturalWidth, ih = img.naturalHeight; if (!iw) return;
    const w = zoomRect(iw, ih, iw, ih, { ...r, reverse: false }, 0), W = iw / w.w; Object.assign(near.style, { left: -w.x / w.w * 100 + '%', top: -w.y / w.h * 100 + '%', width: W * 100 + '%', height: ih / w.h * 100 + '%' });
    const px = Math.round(W * iw); info.textContent = px < 150 ? `The close-up is only ${px} pixels wide, so it will look soft. A larger picture or less zoom would sharpen it.` : '';
  };
  const edited = () => { V.value = r.reverse ? ZOOM_MS : 0; paint(); touched(); };
  img.addEventListener('load', paint); img.addEventListener('error', () => { stage.remove(); info.className = 'bad'; info.textContent = 'This picture will not load. The site may refuse to share it, so save it and drop the file here.'; });
  const aim = (e) => { const b = stage.getBoundingClientRect(); r.x = +lim((e.clientX - b.left) / b.width, 0, 1).toFixed(3); r.y = +lim((e.clientY - b.top) / b.height, 0, 1).toFixed(3); edited(); };
  stage.addEventListener('pointerdown', (e) => { e.preventDefault(); side = 'clue'; stage.setPointerCapture(e.pointerId); aim(e); }); stage.addEventListener('pointermove', (e) => { if (stage.hasPointerCapture(e.pointerId)) aim(e); });
  Z.addEventListener('input', () => { const z = ZOOM_MIN * Math.pow(ZOOM_MAX / ZOOM_MIN, Z.value / 100); r.zoom = z < 10 ? Math.round(z * 10) / 10 : Math.round(z); edited(); }); V.addEventListener('input', () => { paint(); scrub(+V.value); });
  V.value = r.reverse ? ZOOM_MS : 0; scrubAt = () => +V.value; paint();
  return [on, h('div', { class: 'zoomer' }, stage, info, h('label', { class: 'f' }, h('span', {}, 'How close'), h('div', { class: 'sl' }, Z, zv)), h('label', { class: 'f' }, h('span', {}, 'Try the reveal'), h('div', { class: 'sl' }, V, vv)), tick('Other way round: start with it all and zoom in', !!r.reverse, (v) => { if (v) r.reverse = true; else delete r.reverse; edited(); }))];
}

/* ---------- preview ---------- */
const hold = h('div', { class: 'hold' }), card = new Card(hold); let wait = 0, playFrom = null, still = 0;
const fitTv = () => { const b = $('.tvbox'); if (!b) return; const k = b.clientWidth / 878; hold.style.transform = `translate(${38 * k}px,${34 * k}px) scale(${k})`; };
const show = (which) => { if (side === which && playFrom == null) return; side = which; preview(0); };
const scrub = (ms) => { if (side !== 'clue' || playFrom != null) { side = 'clue'; preview(0, ms); } else { still = ms; card.tick(ms, 1e4); } };
function preview(ms = 150, at) {
  clearTimeout(wait); const go = () => { const q = set && locate()?.q; playFrom = null; still = side === 'reply' ? 1e9 : at ?? scrubAt?.() ?? 0; card.ms = still; card.show(q ? clone(q) : null, side === 'reply'); paintControls(); }; if (ms) wait = setTimeout(go, ms); else go();
}
function paintControls() {
  const box = $('.tvctl'), q = set && locate()?.q; if (!box) return; const len = q ? revealLength(q) : 0;
  fill(box, h('div', { class: 'grp' }, btn('Question', () => show('clue'), side === 'clue' && playFrom == null ? 'on' : ''), btn('Answer', () => show('reply'), side === 'reply' ? 'on' : ''), len ? btn(playFrom == null ? 'Play the reveal' : 'Stop', () => { if (playFrom != null) return preview(0); side = 'clue'; preview(0, 0); playFrom = performance.now(); paintControls(); }, 'gold') : null), h('p', { class: 'mut' }, 'This is how it will look in the speech bubble on the TV. It arranges itself to fit.'));
}
(function frame(t) { requestAnimationFrame(frame); if (playFrom != null) card.tick(Math.max(0, performance.now() - playFrom), 16); })();

// A file dropped outside a drop area would otherwise replace the page. A question set dropped anywhere is opened.
addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', (e) => { const f = [...(e.dataTransfer?.files || [])].filter((x) => /\.json$/i.test(x.name)); if (!e.defaultPrevented && f.length) openFiles(f); e.preventDefault(); });

(async () => {
  try {
    sets = await listSets(); const last = store.get(OPEN), id = sets.find((s) => s.id === last)?.id || sets[0]?.id; let first = id && await getSet(id);
    if (!first) { try { first = await addStarter(); } catch { first = blankSet(); await putSet(first); } }
    await document.fonts.load('60px Chango').catch(() => {}); await use(first);
  } catch (e) { fill(app, h('p', { class: 'note' }, `This browser would not open its storage, so the builder cannot start: ${e.message}`)); }
})();
