// Pictures for the question builder: drop, paste or choose one, or turn a web address into a copy
// kept inside the question as a data: URL. All of it happens in this browser.
import { h, fill } from '../common.js';

const WIDE = 2400, ROOMY = 700e3, MOST = 5e6;      // longest side kept; a file smaller than ROOMY is left alone; the most an animation may be
export const size = (n) => (n < 1e6 ? `${Math.max(1, Math.round(n / 1000))} KB` : `${(n / 1e6).toFixed(1)} MB`);
export const isInside = (v) => /^data:image\//i.test(String(v ?? '').trim());
const bytesIn = (v) => { const [head, data = ''] = String(v).split(','); return /;base64/i.test(head) ? Math.floor(data.length * 0.75) : data.length; };
const isLink = (v) => /^https?:\/\//i.test(String(v ?? '').trim());
const toDataUrl = (blob) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(blob); });
const canvasBlob = (c, type, q) => new Promise((ok) => c.toBlob(ok, type, q));

// What a file really is, from its first bytes: names and labels are often wrong.
async function look(blob) {
  const b = new Uint8Array(await blob.arrayBuffer()), s = (i, n) => String.fromCharCode(...b.subarray(i, i + n));
  if (s(0, 4) === 'GIF8') { let n = 0; for (let i = 0; i < b.length - 8 && n < 2; i++) if (b[i] === 0x21 && b[i + 1] === 0xf9 && b[i + 2] === 4) n++; return { type: 'image/gif', moves: n > 1 }; }
  if (s(0, 4) === 'RIFF' && s(8, 4) === 'WEBP') return { type: 'image/webp', moves: s(12, 4) === 'VP8X' && !!(b[20] & 2) };
  if (b[0] === 0x89 && s(1, 3) === 'PNG') return { type: 'image/png', moves: false };
  if (b[0] === 0xff && b[1] === 0xd8) return { type: 'image/jpeg', moves: false };
  if (/^\s*(<\?xml|<!--|<svg)/i.test(s(0, 200)) && /<svg/i.test(new TextDecoder().decode(b.subarray(0, 4000)))) return { type: 'image/svg+xml', moves: true };   // drawn at any size, so kept as it is
  return { type: blob.type, moves: false };
}
const drawn = (url) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('unreadable')); i.src = url; });

// A data: URL small enough to live in a question set. Moving pictures are kept whole; still ones are
// brought down to WIDE pixels and re-saved when that makes them smaller.
export async function shrink(blob) {
  const { type, moves } = await look(blob), url = URL.createObjectURL(blob);
  try {
    const img = await drawn(url), w = img.naturalWidth || 1, hgt = img.naturalHeight || 1, k = Math.min(1, WIDE / Math.max(w, hgt));
    const asIs = async () => { if (blob.size > MOST) throw new Error(`too big: this ${moves ? 'animation' : 'picture'} is ${size(blob.size)} and the most is ${size(MOST)}`); return toDataUrl(new Blob([blob], { type })); };
    if (moves || (k === 1 && blob.size <= ROOMY && /^image\/(jpeg|png|webp|gif)$/.test(type))) return await asIs();
    const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(hgt * k);
    const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height);
    // WebP where the browser can write it; otherwise JPEG, or PNG if anything shows through.
    let out = await canvasBlob(c, 'image/webp', 0.86);
    if (out?.type !== 'image/webp') { const d = g.getImageData(0, 0, c.width, c.height).data; let clear = false; for (let i = 3; i < d.length; i += 4) if (d[i] < 250) { clear = true; break; } out = await canvasBlob(c, clear ? 'image/png' : 'image/jpeg', 0.88); }
    return out && (k < 1 || out.size < blob.size) ? await toDataUrl(out) : await asIs();
  } finally { URL.revokeObjectURL(url); }
}
// A picture dragged from another web page often arrives as its address rather than a file.
const linkIn = (dt) => { const u = dt.getData('text/uri-list').split('\n').find(isLink), m = dt.getData('text/html').match(/<img[^>]+src="([^"]+)"/i), s = m && new DOMParser().parseFromString(m[1], 'text/html').documentElement.textContent; return s && (isLink(s) || isInside(s)) ? s : u || (isLink(dt.getData('text/plain')) ? dt.getData('text/plain').trim() : ''); };

// value(): the picture's address now. use(url): called with a finished picture or address, or '' to remove it.
export function pictureDrop(id, value, use) {
  const box = h('div', { class: 'clipper' }), file = h('input', { type: 'file', accept: 'image/*', hidden: true, id: id + '-file', onChange: (e) => { take(e.target.files[0]); e.target.value = ''; } });
  const btn = (label, onClick, attrs = {}) => h('button', { type: 'button', class: 'b', onClick, ...attrs }, label);
  let dead = false;
  const busy = (text) => fill(box, file, h('small', { role: 'status' }, text));
  async function take(blob) {
    if (!blob) return; busy('Preparing the picture…');
    try { const url = await shrink(blob); if (!dead) use(url); }
    catch (e) { if (!dead) rest(/^too big/.test(e.message) ? `That is ${e.message}. Use a smaller one, or its web address.` : `${blob.name || 'That'} could not be read as a picture. Try a JPEG, PNG, GIF or WebP.`); }
  }
  async function fetchLink() {
    const link = String(value()).trim(); busy('Copying the picture from its site…');
    let blob; try { const r = await fetch(link, { referrerPolicy: 'no-referrer' }); if (!r.ok) throw new Error(); blob = await r.blob(); }
    catch { if (!dead) rest('This site shows its pictures but does not let other pages copy them. You can leave it as a link, or copy the picture itself and use Paste, or save it and drop it here.'); return; }
    await take(blob);
  }
  function dropped(dt) {
    const f = [...dt.files].find((x) => !x.type || x.type.startsWith('image/')) || dt.files[0]; if (f) return take(f);
    const link = linkIn(dt); if (link) use(link); else rest('There was no picture in that. Try saving it and dropping the file.');
  }
  async function paste() {
    try { for (const item of await navigator.clipboard.read()) { const t = item.types.find((x) => x.startsWith('image/')); if (t) return take(await item.getType(t)); }
      const text = (await navigator.clipboard.readText()).trim(); if (isLink(text) || isInside(text)) return use(text); rest('There is no picture on the clipboard. Copy one first.'); }
    catch { rest('This browser did not allow pasting with the button. Click in the address box and press Ctrl+V or ⌘V.'); }
  }
  function rest(problem) {
    const inside = isInside(value()), canPaste = !!navigator.clipboard?.read;
    const z = h('div', { class: 'drop slim' }, h('b', {}, inside ? 'Drop another picture to replace it' : 'Drop a picture here'), h('div', { class: 'grp' }, btn('Choose a file', () => file.click()), canPaste ? btn('Paste', paste) : null));
    for (const t of ['dragenter', 'dragover']) z.addEventListener(t, (e) => { e.preventDefault(); z.classList.add('over'); });
    z.addEventListener('dragleave', (e) => { if (!z.contains(e.relatedTarget)) z.classList.remove('over'); });
    z.addEventListener('drop', (e) => { e.preventDefault(); z.classList.remove('over'); dropped(e.dataTransfer); });
    fill(box, file, problem ? h('small', { class: 'bad', role: 'alert' }, problem) : null,
      inside ? h('div', { class: 'have' }, h('b', {}, 'Picture saved inside this question'), h('small', {}, size(bytesIn(value())))) : null, z);
  }
  rest();
  return {
    el: box, stop: () => { dead = true; }, isLink: () => isLink(value()),
    keep: btn('Save a copy inside the question', fetchLink, { class: 'b keep' }),
    // For the address box: Ctrl+V with a picture on the clipboard.
    onPaste: (e) => { const f = [...e.clipboardData.files].find((x) => x.type.startsWith('image/')); if (f) { e.preventDefault(); take(f); } },
  };
}
