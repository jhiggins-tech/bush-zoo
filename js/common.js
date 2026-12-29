// Small helpers shared by every screen.
export const uid = () => (crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '') : Date.now().toString(36) + Math.random().toString(36).slice(2)).slice(0, 10);
export const clone = (o) => JSON.parse(JSON.stringify(o));
export const has = (v) => String(v ?? '').trim() !== '';
export const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } },
};
// Tiny DOM builder. All user text goes in as text nodes (no innerHTML).
export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  if (props) for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'class') el.className = v;
    else if (k === 'value') el.value = v;
    else if (k === 'checked') el.checked = !!v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(Infinity)) if (kid != null && kid !== false) el.append(kid instanceof Node ? kid : String(kid));
  return el;
}
export function fill(el, ...kids) {
  el.replaceChildren(...kids.flat(Infinity).filter((k) => k != null && k !== false).map((k) => (k instanceof Node ? k : String(k))));
  return el;
}
export const btn = (label, onClick, cls = '', attrs = {}) => h('button', { type: 'button', class: 'b ' + cls, onClick, ...attrs }, label);
// Two-tap confirm (no native dialogs).
export function confirmButton(label, onConfirm, cls = '', attrs = {}, armedLabel = 'Tap again to confirm') {
  const b = h('button', { class: cls, type: 'button', ...attrs }, label);
  let t;
  b.addEventListener('click', () => {
    if (b.dataset.armed) { clearTimeout(t); delete b.dataset.armed; b.textContent = label; onConfirm(); }
    else { b.dataset.armed = '1'; b.textContent = armedLabel; t = setTimeout(() => { delete b.dataset.armed; b.textContent = label; }, 3000); }
  });
  return b;
}
