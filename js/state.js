// What the two windows share. The host window owns the state; it keeps it in localStorage, so either
// window can be closed or reloaded at any time, and sends a copy down a channel on every change.
import { store } from './common.js';
import { ARRIVALS, MAX_TOPICS, animalsFor, isEmpty } from './sets.js';

const KEY = 'bush-zoo.state', NAME = 'bush-zoo';
export const BATCH = 5, UPGRADES = 26;
// mode: zoo, meet (an animal arriving), cats (the category selection) or card (a question).
// map: what the TV looks at in zoo mode: all, one enclosure (roo, koala, croc, aviary, wombat, echidna, gate) or roam.
// round: the category being played and the questions dealt for it; paws counts how many are found.
// used: for each set, when each question was last found, as a running number.
export const fresh = () => ({ v: 2, rev: 0, setId: null, setRev: 0, step: 0, paws: 0, round: null, meet: null, used: {}, count: 0, mode: 'zoo', map: 'all', topic: null, qid: null, found: false, at: 0,
  reveal: { ms: 0, since: null }, rate: 1, sound: { n: 0, on: false }, party: 0, effects: true });
export function loadState() {
  try { const s = JSON.parse(store.get(KEY));
    if (s?.v === 1) {          // the first version ticked questions off a list and counted paws across categories
      const n = fresh(); n.setId = s.setId; n.step = Math.min(UPGRADES, Math.max(0, s.step | 0)); n.rate = s.rate || 1; n.effects = s.effects !== false;
      for (const [id, list] of Object.entries(s.done || {})) n.used[id] = Object.fromEntries(list.map((q) => [q, ++n.count])); return n;
    }
    if (s?.v === 2) return { ...fresh(), ...s, step: Math.min(UPGRADES, Math.max(0, s.step | 0)), paws: Math.min(BATCH, Math.max(0, s.paws | 0)) }; } catch { /* unreadable: start again */ }
  return fresh();
}
// The animals living in the zoo, and the categories they have opened: [{ t, i, a }].
export const arrived = (step) => ARRIVALS.slice(0, step);
export function openCategories(set, step) {
  const here = arrived(step), who = set ? animalsFor(set) : [];
  return (set?.topics || []).slice(0, MAX_TOPICS).map((t, i) => ({ t, i, a: who[i] })).filter((x) => here.includes(x.a) && x.t.questions.some((q) => !isEmpty(q)));
}
// A round's questions: ones never used first, in the order they were written, then the ones used longest ago.
export const deal = (t, used = {}) => t.questions.filter((q) => !isEmpty(q)).map((q, i) => ({ q, i })).sort((a, b) => (used[a.q.id] || 0) - (used[b.q.id] || 0) || a.i - b.i).slice(0, BATCH).map((x) => x.q.id);
export const saveState = (s) => store.set(KEY, JSON.stringify(s));
// How far a card's reveal has run, in milliseconds. Both windows are on one computer, so they share its clock.
export const revealAt = (s, now = Date.now()) => s.reveal.ms + (s.reveal.since == null ? 0 : Math.max(0, now - s.reveal.since) * s.rate);

export function channel(hear) {
  const c = new BroadcastChannel(NAME);
  c.onmessage = (e) => e.data && typeof e.data.type === 'string' && hear(e.data);
  return (type, data = {}) => c.postMessage({ type, ...data });
}
