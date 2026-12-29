// Dragging questions about in the builder's list. With a mouse a row can be dragged from anywhere;
// on a touch screen only its grip drags, so the list still scrolls.
import { h, fill } from '../common.js';

const EDGE = 0.28;      // the top and bottom of a row mean "between"; its middle means "swap with this one"

// list: holds .topic[data-t] boxes of .line[data-k] rows. drop(k, { swap: k2 } or { topic, before: k2 or null }).
export function dragRows(list, drop) {
  let d = null;
  const clear = () => list.querySelectorAll('.swap,.before,.after,.into').forEach((e) => e.classList.remove('swap', 'before', 'after', 'into'));
  const scroller = () => (list.scrollHeight > list.clientHeight + 1 && getComputedStyle(list).overflowY !== 'visible' ? list : document.scrollingElement);

  function aim() {
    clear(); d.to = null;
    const under = document.elementFromPoint(d.x, d.y), topic = under?.closest('.topic'), over = under?.closest('.line'); let say = '';
    if (topic && list.contains(topic)) {
      const lines = [...topic.querySelectorAll('.line')], name = topic.querySelector('.tname').value.trim() || 'this category';
      if (over === d.line) { /* back where it started */ }
      else {
        const r = over?.getBoundingClientRect(), at = r ? (d.y - r.top) / r.height : 0;
        if (over && at >= EDGE && at <= 1 - EDGE) { d.to = { swap: over.dataset.k }; over.classList.add('swap'); say = 'Swap places'; }
        else {
          let i = over ? lines.indexOf(over) + (at > 0.5 ? 1 : 0) : under.closest('.th') ? 0 : lines.length;
          const own = lines.indexOf(d.line);
          if (own < 0 || (i !== own && i !== own + 1)) {
            d.to = { topic: topic.dataset.t, before: lines[i]?.dataset.k ?? null }; say = own < 0 ? `Move to ${name}` : 'Move here';
            if (lines[i]) lines[i].classList.add('before'); else if (lines.length) lines.at(-1).classList.add('after'); else topic.classList.add('into');
          }
        }
      }
    }
    fill(d.tag, say); d.tag.hidden = !say;
  }
  function begin() {
    d.on = true; document.activeElement?.blur?.(); list.setPointerCapture(d.id);
    const r = d.line.getBoundingClientRect(), copy = d.line.cloneNode(true); d.dx = d.x0 - r.left; d.dy = d.y0 - r.top;
    d.tag = h('b', { hidden: true }); d.ghost = h('div', { class: 'ghost', 'aria-hidden': 'true', style: `width:${r.width}px` }, copy, d.tag);
    document.body.append(d.ghost); document.body.classList.add('dragging'); d.line.classList.add('lifted');
    const step = () => {                      // near the top or bottom edge the list scrolls by itself
      if (!d?.on) return;
      const s = scroller(), b = s === list ? list.getBoundingClientRect() : { top: 0, bottom: innerHeight }, zone = 70;
      const v = d.y < b.top + zone ? (d.y - b.top - zone) / zone : d.y > b.bottom - zone ? (d.y - b.bottom + zone) / zone : 0;
      if (v) { const was = s.scrollTop; s.scrollTop += Math.max(-1, Math.min(1, v)) * 14; if (s.scrollTop !== was) aim(); }
      d.raf = requestAnimationFrame(step);
    };
    d.raf = requestAnimationFrame(step);
  }
  const place = () => { d.ghost.style.transform = `translate(${d.x - d.dx}px,${d.y - d.dy}px)`; };
  function end(keep) {
    if (!d) return; const was = d; d = null; if (!was.on) return;
    cancelAnimationFrame(was.raf); was.ghost.remove(); was.line.classList.remove('lifted'); document.body.classList.remove('dragging'); clear();
    // The click that follows a drag must not open the question.
    const eat = (e) => { e.stopPropagation(); e.preventDefault(); }; addEventListener('click', eat, { capture: true, once: true }); setTimeout(() => removeEventListener('click', eat, { capture: true }), 60);
    if (keep && was.to) drop(was.line.dataset.k, was.to);
  }
  list.addEventListener('pointerdown', (e) => {
    const line = e.target.closest('.line'); if (d || !line || e.button || (e.pointerType !== 'mouse' && !e.target.closest('.grip'))) return;
    d = { id: e.pointerId, line, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY };
  });
  // On the window, so a quick pull that leaves the list before the drag begins still counts.
  const mine = (e) => d && e.pointerId === d.id;
  const on = { pointermove: (e) => { if (!mine(e)) return; d.x = e.clientX; d.y = e.clientY; if (!d.on) { if (Math.hypot(d.x - d.x0, d.y - d.y0) < 5) return; begin(); } place(); aim(); },
    pointerup: (e) => { if (mine(e)) end(true); }, pointercancel: (e) => { if (mine(e)) end(false); }, keydown: (e) => { if (e.key === 'Escape' && d?.on) end(false); } };
  for (const [t, f] of Object.entries(on)) addEventListener(t, f);
  list.addEventListener('dragstart', (e) => e.preventDefault());        // the browser's own picture dragging
  return () => { end(false); for (const [t, f] of Object.entries(on)) removeEventListener(t, f); };
}

// "Flag Day" when there is one already: Flag Day (2), then (3) and so on. taken: lower-case names in use.
export function freeName(name, taken) {
  const plain = String(name ?? '').trim(); if (!plain || !taken.has(plain.toLowerCase())) return plain;
  const root = plain.replace(/\s*\(\d+\)$/, '') || plain; let n = 2; while (taken.has(`${root} (${n})`.toLowerCase())) n++;
  return `${root} (${n})`;
}
