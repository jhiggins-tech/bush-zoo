// The painted zoo: camera, painting each upgrade on, and who lives there. The drawing itself is in
// zoo/*.js (plain scripts, loaded first): Gfx, Zoo, People, STEPS and LAYERS come from there.
/* global Gfx, Zoo, People, STEPS, LAYERS */
import { roam } from './roam.js';
const W = 1536, H = 864, rm = matchMedia('(prefers-reduced-motion: reduce)');
const LOOK = { roo: [352, 200, 2.15], koala: [392, 520, 2.25], croc: [1137, 488, 1.92], aviary: [672, 440, 3.2], wombat: [1110, 142, 3], echidna: [790, 190, 3.5], gate: [752, 716, 2.4] };
const HOME = { roo: 'roo', koala: 'koala', croc: 'croc', lori: 'aviary', wombat: 'wombat', echidna: 'echidna' };
const DUR = 2000;                                   // one upgrade dissolving on
let at = 0, token = 0, cvs = null, hurried = null;

// Waits that can be cut short, so the host never sits through a camera move.
let rush = false;
const wait = (ms, skip) => new Promise((ok) => { if (skip && rush) return ok(); const t = setTimeout(done, rm.matches ? Math.min(ms, 250) : ms); function done() { clearTimeout(t); hurried = null; ok(); } if (skip) hurried = done; });
export const hurry = () => { rush = true; hurried?.(); };

const load = (src) => new Promise((yes, no) => { const i = new Image(); i.onload = () => i.decode().catch(() => {}).then(() => yes(i)); i.onerror = no; i.src = src; });
const pics = {}, pic = (f) => pics[f] || (pics[f] = load('zoo/z/' + f).then((i) => Gfx.texture(i)).catch(() => { delete pics[f]; return null; }));
const drop = (f) => { const p = pics[f]; if (p) { delete pics[f]; p.then(Gfx.drop); } };

/* easing, as in CSS cubic-bezier */
const bez = (a, b, c, d) => (x) => { if (x <= 0) return 0; if (x >= 1) return 1; let t = x; for (let i = 0; i < 8; i++) { const e = 3 * (1 - t) * (1 - t) * t * a + 3 * (1 - t) * t * t * c + t * t * t - x, g = 3 * (1 - t) * (1 - t) * a + 6 * (1 - t) * t * (c - a) + 3 * t * t * (1 - c); if (Math.abs(e) < 1e-5 || !g) break; t -= e / g; } return 3 * (1 - t) * (1 - t) * t * b + 3 * (1 - t) * t * t * d + t * t * t; };
const glide = bez(0.45, 0.05, 0.2, 1), melt = bez(0.45, 0, 0.4, 1);

/* what is painted on each enclosure: a stack of stages, normally one; two while a new one dissolves on */
const land = {}, plate = [];
async function show(k, s, live) {
  const L = LAYERS[k][s - 1], t = token, x = await pic(L[0]); if (!x || t !== token) return;
  const o = { t: x, L, t0: performance.now(), d: !live || rm.matches ? 0 : DUR }; land[k].push(o);
  await wait(o.d ? DUR * 1.25 + 100 : 0);
  if (t === token) { for (const q of land[k]) if (q !== o) drop(q.L[0]); land[k] = [o]; }
}

/* the camera. put = where on the screen (0 to 1) the place being looked at should sit */
const cam = [1.02, 0, 0], from = [1.02, 0, 0], to = [1.02, 0, 0], drift = [0, 0, 0]; let cam0 = -1e9, walk = null, walk0 = 0;
const fit1 = (v, s, e) => Math.min(-e * s, Math.max(100 - 100 * s + e * s, v * 100)) / 100;          // e keeps the outermost sliver of the painting off screen
function camera(k, now, put = [0.5, 0.5], near = 1) {
  const [x, y, z] = k ? [LOOK[k][0], LOOK[k][1], LOOK[k][2] * near] : [W / 2, H / 2, 1.02], fit = (v, s, e, p) => fit1(p - v * s / 100, s, e), old = walk ? '' : to.join();
  to[0] = z; to[1] = fit(x / W * 100, z, 0.5, put[0]); to[2] = fit(y / H * 100, z, 0.9, put[1]); if (to.join() === old && !now) { return performance.now() - cam0 < 1800; }          // already there, or on the way
  if (!walk || now || rm.matches) drift.fill(0); walk = null;          // leaving a walk, the camera carries its last bit of speed into the move
  for (let i = 0; i < 3; i++) from[i] = cam[i];
  cam0 = now || rm.matches ? -1e9 : performance.now(); return true;
}
export const lookAt = (animal, now) => camera(HOME[animal] || null, now, [0.3, 0.52], animal === 'croc' ? 1.3 : 1);
export const lookHome = (animal, now) => camera(HOME[animal], now);
export const lookOut = (now) => camera(null, now);
// The map view: 'all' of it, one enclosure by its name in LOOK, or 'roam' to wander around by itself.
export function lookMap(k) {
  if (k !== 'roam') return camera(LOOK[k] ? k : null);
  if (walk) return; const z = cam[0], done = STEPS.slice(0, at).map((s) => s[0]);
  walk = roam([(0.5 - cam[1]) / z * W, (0.5 - cam[2]) / z * H, z], LOOK, (n) => done.includes(n), [W, H], [0.0051, 0.0091]); walk0 = performance.now();
}

/* one picture per screen refresh. If the card can't keep up the picture is drawn smaller; once it is
   comfortably ahead again it goes back up a step, and gives up on sizes that keep failing */
let born = 0, scale = 1, seenT = 0, cnt = 0, sum = 0, was = 0, floor = false, easy = 0, falls = 0, fps = 0;
function fit() { const r = cvs.clientWidth * Math.min(2, devicePixelRatio || 1), w = Math.round(Math.min(2560, Math.max(320, r)) * scale), hh = Math.round(w * 9 / 16); if (cvs.width !== w || cvs.height !== hh) { cvs.width = w; cvs.height = hh; } }
function pace(ms) {
  if (ms > 200 || performance.now() - born < 4000) return; sum += ms; if (++cnt < 75) return; const a = sum / cnt; cnt = sum = 0; fps = 1000 / a;
  if (was) { const helped = a < was * 0.88; was = 0; if (!helped) { scale = Math.min(1, scale / 0.8); floor = true; } return; }       // smaller didn't help, so the hold-up is elsewhere
  if (a > 21 && scale > 0.55 && !floor) { was = a; scale *= 0.8; easy = 0; falls++; return; }
  if (a < 18 && scale < 1 && falls < 4) { if (++easy >= 8) { easy = 0; scale = Math.min(1, scale / 0.8); } } else easy = 0;
}
export const info = () => `${Math.round(fps)} frames a second at ${cvs?.width} x ${cvs?.height}`;

function frame(t) {
  requestAnimationFrame(frame); const ms = t - seenT; seenT = t; if (!plate.length) return; pace(ms); fit();
  const c = (t - cam0) / 1800;
  if (walk) {
    const [x, y, z] = walk(Math.max(0, t - walk0) / 1000), next = [z, fit1(0.5 - x / W * z, z, 0.5), fit1(0.5 - y / H * z, z, 0.9)];
    for (let i = 0; i < 3; i++) { if (ms > 0 && ms < 200) drift[i] = (next[i] - cam[i]) / ms; cam[i] = next[i]; }
  } else {
    const e = glide(c), left = c < 1 ? Math.max(0, t - cam0) * (1 - c) ** 3 : 0; for (let i = 0; i < 3; i++) cam[i] = from[i] + (to[i] - from[i]) * e + drift[i] * left;
    if (left) { cam[1] = fit1(cam[1], cam[0], 0.5); cam[2] = fit1(cam[2], cam[0], 0.9); }
  }
  Gfx.begin(cam);
  const all = Object.values(land).flat(), busy = walk || c < 1 || all.some((o) => o.d && t - o.t0 < o.d);
  Gfx.still(busy ? '' : cam.join() + plate.length + all.map((o) => o.L[0]).join(), () => {
    for (const p of plate) Gfx.pic(...p);
    for (const o of all) { const u = o.d ? Math.min(1, Math.max(0, (t - o.t0) / o.d)) : 1; Gfx.pic(o.t, ...o.L.slice(1), u >= 1 ? 1 : melt(u), 0, 0); }
  });
  Zoo.frame(Math.min(0.1, ms / 1000)); lights(t / 1000);
  if (fest && t - fest < 8200 && !rm.matches) Gfx.confetti((t - fest) / 1000);
}
/* lamps that glow and flicker once they have been painted on: [enclosure, stage, radius, x, y ...] */
const LAMPS = [['gate', 2, 9, 695.7, 726.7, 706.7, 731, 718.3, 733.7, 730, 734.3, 741.7, 731.7, 754, 727.7, 766, 730.3, 778.3, 733.7, 790.7, 734.3, 803.3, 731.7, 815, 728.3, 826, 724.3], ['gate', 2, 17, 672.3, 737.3, 840, 737.3, 971.7, 735], ['koala', 4, 13, 346, 414, 375, 405], ['croc', 4, 8, 1309, 409, 1328, 418, 1351, 411, 1378, 403, 1397, 393, 1420, 382, 1303, 424, 1324, 439, 1347, 447, 1378, 442, 1405, 432, 1424, 424]];
let fest = 0, tier = {};
function lights(t) { for (const [k, s, r, ...p] of LAMPS) if ((tier[k] || 0) >= s) for (let i = 0; i < p.length; i += 2) Gfx.glow(p[i], p[i + 1], r, 0.34 + 0.16 * Math.sin(t * 2.3 + i * 1.7) + 0.05 * Math.sin(t * 9 + i * 5)); }
export const party = () => { fest = performance.now(); };

/* tell everything that lives in the zoo what has been built */
function life(live, k) { tier = {}; for (let i = 0; i < at; i++) tier[STEPS[i][0]] = STEPS[i][1]; ['roo', 'koala', 'croc', 'aviary', 'wombat', 'echidna', 'gate'].forEach((n, i) => { Gfx.built[i] = tier[n] || 0; }); People.set(at, tier, live, k); }
const preload = () => STEPS.slice(at, at + 2).forEach(([k, s]) => pic(LAYERS[k][s - 1][0]));

export function start(canvas) {
  cvs = canvas; for (const k in LAYERS) land[k] = [];
  if (!Gfx.ok) return false;
  load('zoo/z/low.jpg').then((i) => Gfx.texture(i)).then((t) => {
    plate.unshift([t, 0, 0, W, H]); born = performance.now(); cvs.classList.add('up');
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) load(`zoo/z/bg${r}${c}.jpg`).then((i) => Gfx.texture(i)).then((x) => plate.push([x, c * 512, r * 288, 512, 288])).catch(() => {});
  }).catch(() => {});
  cvs.addEventListener('webglcontextlost', (e) => { e.preventDefault(); setTimeout(() => location.reload(), 600); });
  camera(null, true); requestAnimationFrame(frame); return true;
}
// Straight to a given number of upgrades, with nothing animated.
export function jump(n) {
  token++; at = n; fest = 0; const top = {}; for (let i = 0; i < at; i++) top[STEPS[i][0]] = STEPS[i][1];
  for (const k in LAYERS) { const f = top[k] && LAYERS[k][top[k] - 1][0]; land[k] = land[k].filter((o) => o.L[0] === f || (drop(o.L[0]), false)); for (const o of land[k]) o.d = 0; if (f && !land[k].length) show(k, top[k], false); if (Gfx.ok) Zoo.set(k, top[k] || 0, false); }
  if (Gfx.ok) { life(false); preload(); }
}
// The next upgrade: fly in, paint it on, let the animals and visitors arrive, fly out.
// stay: keep looking at it afterwards, while the host is talking.
export async function grow(painted, stay) {
  if (!Gfx.ok || at >= STEPS.length) return; rush = false;
  const t = ++token, go = async (ms) => { await wait(ms, true); return token === t; }, [k, s] = STEPS[at], last = k === 'gate' && s === 2;
  if (camera(k)) await wait(2000); if (token !== t) return;
  await show(k, s, true); if (token !== t) return;
  at++; painted?.(); preload(); Zoo.set(k, s, true); life(true, k); if (last) party();
  if (!await go(k === 'gate' ? (last ? 7500 : 3500) : Zoo.arrives(k, s) ? 4400 : 1800)) return;
  if (stay) return; camera(); await go(1800);
}
