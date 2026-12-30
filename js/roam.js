// Auto scroll: a slow, endless walk around the map. The camera follows a loop of cubic Bezier curves that
// join without a corner. It gathers speed between places and slows to a drift as it reaches each one.
const DRIFT = 0.25;                                 // speed at each place, as a share of the average speed between places
const SPEED = 18, LEAST = 12;                        // map units a second on average, and the fewest seconds from one place to the next
const TOUR = ['roo', 'echidna', 'wombat', 'croc', 'gate', 'koala', 'aviary'];

// start: [x, y, zoom], the spot on the map in the middle of the screen now. edge: how much of the map's rim to keep
// off screen, as [across, down]. Returns at(seconds) => [x, y, zoom]; it sets off gently from a standstill.
export function roam(start, look, built, [W, H], edge = [0, 0]) {
  // How far the middle of the screen can go from side to side depends on the zoom, so a place is kept as a share of
  // that room, 0 to 1. Whatever curve runs between two places, the camera can't leave the map.
  const room = (z) => [W / 2 / z + W * edge[0], H / 2 / z + H * edge[1]], share = (v, size, r) => Math.min(1, Math.max(0, (v - r) / Math.max(1e-6, size - 2 * r)));
  const place = ([x, y, z]) => { const [rx, ry] = room(z); return [share(x, W, rx), share(y, H, ry), Math.log(z)]; };
  const spot = ([u, v, l]) => { const z = Math.exp(l), [rx, ry] = room(z); return [rx + u * (W - 2 * rx), ry + v * (H - 2 * ry), z]; };
  const stops = TOUR.map((k) => place([look[k][0], look[k][1], built(k) ? Math.min(2.3, look[k][2] * 0.85) : 1.55])), n = stops.length, here = place(start);          // homes that are there get a closer look
  const apart = (a, b) => { const p = spot(a), q = spot(b); return Math.max(LEAST, Math.hypot(q[0] - p[0], q[1] - p[1]) / SPEED, Math.abs(b[2] - a[2]) * 16); };
  let first = 0, near = Infinity; stops.forEach((p, i) => { const d = apart(here, p); if (built(TOUR[i]) && d < near) { near = d; first = i; } });
  const point = (i) => (i === 0 ? here : stops[(first + i - 1) % n]), secs = (i) => apart(point(i), point(i + 1));
  // How fast the camera is going, and which way, as it passes stop i: along the line between its neighbours, but
  // easing off sideways or up and down where the path turns back, so a curve never swings out too far.
  const pass = (i) => {
    if (i === 0) return [0, 0, 0]; const a = point(i - 1), p = point(i), b = point(i + 1), ta = secs(i - 1), tb = secs(i);
    return p.map((v, k) => { const before = (v - a[k]) / ta, after = (b[k] - v) / tb; return before * after <= 0 ? 0 : Math.sign(after) * DRIFT * Math.min(Math.abs(b[k] - a[k]) / (ta + tb), 2.4 * Math.abs(before), 2.4 * Math.abs(after)); });
  };
  let leg = 0, from = 0;
  return (t) => {
    while (t - from >= secs(leg)) { from += secs(leg); leg++; }
    const D = secs(leg), u = (t - from) / D, s = u - (1 - DRIFT) * Math.sin(2 * Math.PI * u) / (2 * Math.PI), r = 1 - s;
    const a = point(leg), d = point(leg + 1), va = pass(leg), vd = pass(leg + 1), arm = D / DRIFT / 3;
    return spot(a.map((v, k) => r * r * r * v + 3 * r * r * s * (v + va[k] * arm) + 3 * r * s * s * (d[k] - vd[k] * arm) + s * s * s * d[k]));
  };
}
