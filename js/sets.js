// Question sets: what a set looks like, and where this browser keeps them.
// The JSON is Jepoody's format, so a set opens in both games. In that format "answer" is the clue,
// shown first, and "question" is the reply, shown once it has been found.
import { uid, clone, has } from './common.js';

export const STARTER = 2;                             // the starter set's edition, so browsers with an older one can be offered the new one
export const PER_TOPIC = 5, MAX_TOPICS = 6, WORD_MAX = 60, ZOOM_MIN = 1.5, ZOOM_MAX = 40, ZOOM_MS = 15000;
export const AUDIO_MAX_BYTES = 2 * 1024 * 1024;
const VERSION = 4;
export const isImage = (v) => /^(https?:\/\/|\/static\/|data:image\/|iVBOR|\/9j\/|R0lGOD|UklGR|PHN2Zy|PD94bW)/i.test(String(v ?? '').trim());
export const isAudio = (v) => /^(https?:\/\/|\/static\/|data:audio\/)/i.test(String(v ?? '').trim());
const KINDS = [['iVBOR', 'png'], ['/9j/', 'jpeg'], ['R0lGOD', 'gif'], ['UklGR', 'webp'], ['PHN2Zy', 'svg+xml'], ['PD94bW', 'svg+xml']];
// A picture's address, ready for <img>. Bare base64 gets the label it is missing.
export function imageUrl(v) { const s = String(v ?? '').trim(), k = KINDS.find(([a]) => s.startsWith(a)); return !isImage(s) ? '' : k ? `data:image/${k[1]};base64,${s}` : s; }

// The animals that ask questions, in the order they arrive. Each has one category, which opens when it moves in.
export const ANIMALS = { roo: 'Kangaroo', koala: 'Koala', croc: 'Crocodile', lori: 'Lorikeet', wombat: 'Wombat', echidna: 'Echidna' };
export const ARRIVALS = Object.keys(ANIMALS);
// Which animal has which category: the ones chosen in the builder first, then whoever is left, in order.
export function animalsFor(set) {
  const got = set.topics.map(() => null), free = new Set(ARRIVALS);
  set.topics.forEach((t, i) => { if (free.delete(t.animal)) got[i] = t.animal; });
  return got.map((a, i) => { if (a) return a; const [b] = free; free.delete(b); return b || ARRIVALS[i % ARRIVALS.length]; });
}
export const animalOf = (set, i) => animalsFor(set)[i];
// What the host can read out when an animal arrives. A set can carry its own words in "cues".
export const CUES = {
  roo: 'Kangaroos get about by hopping. A baby is called a joey, and it rides in mum’s pouch.',
  koala: 'Koalas sleep for most of the day and eat gum leaves. They look like bears, but they aren’t: they have a pouch.',
  croc: 'Crocodiles can hold their breath for a very long time. They lie still in the water and wait.',
  lori: 'Lorikeets are noisy little parrots. The tip of their tongue is like a brush, for licking up nectar.',
  wombat: 'Wombats are great diggers and live in burrows. Their poo is shaped like cubes!',
  echidna: 'Echidnas are covered in spines and lay eggs. They slurp up ants with a long, sticky tongue.',
};
export const cueFor = (set, a) => (has(set?.cues?.[a]) ? set.cues[a] : CUES[a]);
export const animalPicture = (a) => `zoo/a/${a}.webp`;

export const newQuestion = () => ({ id: uid(), answer: '', question: '' });
export const newTopic = (name = '') => ({ id: uid(), name, questions: Array.from({ length: PER_TOPIC }, newQuestion) });
export const blankSet = () => ({ id: uid(), name: 'New set', topics: [newTopic('Category 1')] });
export const questionsOf = (set) => set.topics.flatMap((t) => t.questions);

// A file someone opened, made safe to use: everything has an id of its own and lists are lists.
export function readSet(data, fallback) {
  if (!data || typeof data !== 'object' || !Array.isArray(data.topics)) throw new Error('it has no "topics" list, so it is not a question set');
  if ((data.schemaVersion ?? VERSION) > VERSION) throw new Error('it was made by a newer version');
  const { teams, settings, schemaVersion, title, ...set } = clone(data), ids = new Set();
  const own = (o) => { if (typeof o.id !== 'string' || !o.id || ids.has(o.id)) o.id = uid(); ids.add(o.id); };
  set.id = uid(); set.name = String(set.name || title || fallback || 'Untitled set');
  set.topics = set.topics.filter((t) => t && typeof t === 'object');
  for (const t of set.topics) {
    own(t); t.name = String(t.name ?? '');
    t.questions = (Array.isArray(t.questions) ? t.questions : []).filter((q) => q && typeof q === 'object');
    t.questions.forEach(own);
  }
  return set;
}
// The file to keep. Jepoody wants a dollar value on every card, so any that are missing are filled in; the zoo never shows them.
export function writeSet(set) {
  const { id, ...rest } = clone(set);
  return { schemaVersion: VERSION, title: rest.name, ...rest, topics: rest.topics.map((t) => ({ ...t, questions: t.questions.map((q, i) => {
    const c = { ...q, value: Number.isFinite(q.value) ? q.value : (i + 1) * 400 };
    for (const k of ['image', 'question_image', 'audio']) if (!has(c[k])) delete c[k]; else c[k] = String(c[k]).trim();
    if (!c.image) delete c.imageReveal;
    if (!c.audio) delete c.audioLoop;
    if (!has(c.wordReveal?.word)) delete c.wordReveal;
    return c;
  }) })) };
}
export const isEmpty = (q) => !['answer', 'image', 'audio'].some((k) => has(q[k])) && !has(q.wordReveal?.word);
// Things worth a look before the kids arrive.
export function check(set) {
  const out = [];
  set.topics.forEach((t, ti) => {
    const tn = t.name.trim() || `Category ${ti + 1}`;
    if (!t.name.trim()) out.push(`Category ${ti + 1} has no name.`);
    const n = t.questions.filter((q) => !isEmpty(q)).length; if (n && n < PER_TOPIC) out.push(`${tn} has ${n} question${n === 1 ? '' : 's'}, so its rounds will be shorter than ${PER_TOPIC}.`);
    t.questions.forEach((q, i) => {
      const w = `${tn}, question ${i + 1}`;
      if (isEmpty(q)) return out.push(`${w} is empty, so it will be skipped.`);
      if (!has(q.question) && !has(q.question_image) && !has(q.wordReveal?.word)) out.push(`${w} has no answer.`);
      if (has(q.image) && !isImage(q.image)) out.push(`${w}: the picture needs a web address that starts with https://.`);
      if (has(q.question_image) && !isImage(q.question_image)) out.push(`${w}: the answer picture needs a web address that starts with https://.`);
      if (has(q.audio) && !isAudio(q.audio)) out.push(`${w}: the sound needs a web address that starts with https://.`);
      if (q.mapReveal) out.push(`${w}: map reveals only work in Jepoody. The zoo shows the rest of the card.`);
    });
  });
  if (set.topics.length > MAX_TOPICS) out.push(`There are ${set.topics.length} categories. The TV shows the first ${MAX_TOPICS}.`);
  return out;
}
export const fileName = (set) => (set.name.toLowerCase().normalize('NFD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_-]+/g, '-') || 'questions') + '.json';
export function download(set) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(writeSet(set), null, 2) + '\n'], { type: 'application/json' }));
  const a = document.createElement('a'); a.href = url; a.download = fileName(set); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/* ---------- this browser's shelf of sets (IndexedDB, as sets with sound and pictures outgrow localStorage) ---------- */
let opening = null;
const db = () => (opening ||= new Promise((ok, no) => {
  const r = indexedDB.open('bush-zoo', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('sets', { keyPath: 'id' });
  r.onsuccess = () => ok(r.result); r.onerror = () => { opening = null; no(r.error); };
}));
async function run(mode, fn) {
  const d = await db();
  return new Promise((ok, no) => { const t = d.transaction('sets', mode), r = fn(t.objectStore('sets')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error || new Error('storage is full')); });
}
export const getSet = async (id) => (id ? (await run('readonly', (s) => s.get(id)))?.set ?? null : null);
export const putSet = (set) => run('readwrite', (s) => s.put({ id: set.id, name: set.name, updated: Date.now(), count: questionsOf(set).filter((q) => !isEmpty(q)).length, starter: set.starter || 0, set }));
export const dropSet = (id) => run('readwrite', (s) => s.delete(id));
export const listSets = async () => (await run('readonly', (s) => s.getAll())).map(({ id, name, updated, count, starter = 0 }) => ({ id, name, updated, count, starter })).sort((a, b) => a.name.localeCompare(b.name));
export const needsStarter = (sets) => !sets.some((s) => s.starter >= STARTER);
export async function addStarter(taken = []) {
  const res = await fetch('sets/starter.json'); if (!res.ok) throw new Error(`the site said ${res.status}`);
  const set = readSet(await res.json()), names = taken.map((s) => s.name); for (let n = 2, base = set.name; names.includes(set.name); n++) set.name = `${base} (${n})`;
  await putSet(set); return set;
}
