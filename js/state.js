// What the two windows share. The host window owns the state; it keeps it in localStorage, so either
// window can be closed or reloaded at any time, and sends a copy down a channel on every change.
import { store } from './common.js';

const KEY = 'bush-zoo.state', NAME = 'bush-zoo';
export const BATCH = 5, UPGRADES = 26;
export const fresh = () => ({ v: 1, rev: 0, setId: null, setRev: 0, step: 0, paws: 0, done: {}, mode: 'zoo', topic: null, qid: null, found: false, at: 0,
  reveal: { ms: 0, since: null }, rate: 1, sound: { n: 0, on: false }, party: 0, effects: true });
export function loadState() {
  try { const s = JSON.parse(store.get(KEY)); if (s?.v === 1) return { ...fresh(), ...s, step: Math.min(UPGRADES, Math.max(0, s.step | 0)), paws: Math.min(BATCH, Math.max(0, s.paws | 0)) }; } catch { /* unreadable: start again */ }
  return fresh();
}
export const saveState = (s) => store.set(KEY, JSON.stringify(s));
// How far a card's reveal has run, in milliseconds. Both windows are on one computer, so they share its clock.
export const revealAt = (s, now = Date.now()) => s.reveal.ms + (s.reveal.since == null ? 0 : Math.max(0, now - s.reveal.since) * s.rate);

export function channel(hear) {
  const c = new BroadcastChannel(NAME);
  c.onmessage = (e) => e.data && typeof e.data.type === 'string' && hear(e.data);
  return (type, data = {}) => c.postMessage({ type, ...data });
}
