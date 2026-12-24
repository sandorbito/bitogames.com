// Trade you can see: a cargo ship or a lorry for each side of every contract. Only a picture, the rules do not know about it.
const STEP = 3; // one cell of the sea chart, in board units

/** grid: { id, GW, GH, CELL, GX, GZ }; id is the territory of each fine cell, -1 at sea */
export function createTrade({ grid, at, spots, noise }) {
  const { id, GW, GH, CELL, GX, GZ } = grid, F = Math.max(1, Math.round(STEP / CELL)), S = F * CELL, W = Math.floor(GW / F), H = Math.floor(GH / F), wet = new Float32Array(W * H), ports = new Map();
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let n = 0; for (let y = 0; y < F; y++) for (let x = 0; x < F; x++) if (id[(j * F + y) * GW + i * F + x] < 0) n++; wet[j * W + i] = n / (F * F); }
  // the ocean is the largest connected water; lakes and the Caspian have no ports
  const part = new Int32Array(W * H).fill(-1), size = []; for (let k = 0; k < W * H; k++) if (wet[k] > 0 && part[k] < 0) { const q = [k]; part[k] = size.length; let n = 0; while (q.length) { const c = q.pop(), cx = c % W; n++; for (const d of [-1, 1, -W, W]) { const m = c + d; if (m < 0 || m >= W * H || (d === -1 && !cx) || (d === 1 && cx === W - 1) || part[m] >= 0 || !(wet[m] > 0)) continue; part[m] = part[k]; q.push(m); } } size.push(n); }
  const ocean = size.indexOf(Math.max(...size)), X = (k) => GX + ((k % W) + 0.5) * S, Z = (k) => GZ + (Math.floor(k / W) + 0.5) * S;
  for (let k = 0; k < W * H; k++) if (part[k] === ocean && wet[k] > 0.25 && wet[k] < 1) { const i = (k % W) * F, j = Math.floor(k / W) * F, seen = new Set(); for (let y = 0; y < F; y++) for (let x = 0; x < F; x++) { const t = id[(j + y) * GW + i + x]; if (t >= 0) seen.add(t); } for (const t of seen) { const d = Math.hypot(X(k) - spots[t].x, Z(k) - spots[t].z), o = ports.get(t); if (!o || d < o.d) ports.set(t, { k, d }); } }

  const cost = new Float32Array(W * H), from = new Int32Array(W * H); // A*, reused between searches
  function* search(a, b) { // stops now and then, so a long search is spread over many pictures
    cost.fill(Infinity); const heap = [], bx = b % W, by = Math.floor(b / W), far = (k) => 1.8 * Math.hypot((k % W) - bx, Math.floor(k / W) - by); // more than the true distance: a little longer way, found much sooner
    const push = (f, k) => { let i = heap.push([f, k]) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= f) break; heap[i] = heap[p]; heap[p] = [f, k]; i = p; } };
    const pop = () => { const top = heap[0], l = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= l[0]) break; heap[i] = heap[c]; i = c; } heap[i] = l; } return top; };
    cost[a] = 0; push(far(a), a);
    let steps = 0; while (heap.length) {
      if (++steps % 400 === 0) yield;
      const [f, k] = pop(); if (k === b) break; if (f > cost[k] + far(k) + 1e-3) continue; const x = k % W;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const m = k + dy * W + dx; if ((!dx && !dy) || x + dx < 0 || x + dx >= W || m < 0 || m >= W * H || !(wet[m] > 0)) continue; const c = cost[k] + (dx && dy ? 1.414 : 1) * (1 + 7 * (1 - wet[m])); if (c < cost[m]) { cost[m] = c; from[m] = k; push(c + far(m), m); } }
    }
    if (cost[b] === Infinity) return null; const way = [[X(b), Z(b)]]; for (let k = b; k !== a; ) { k = from[k]; way.unshift([X(k), Z(k)]); } return way;
  }
  /** Rounds the corners and adds the running length to every point. */
  function smooth(p, rounds) { for (let r = 0; r < rounds; r++) { const q = [p[0]]; for (let i = 0; i < p.length - 1; i++) { const [a, b] = [p[i], p[i + 1]]; q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } q.push(p.at(-1)); p = q; } let l = 0; return p.map((v, i) => { if (i) l += Math.hypot(v[0] - p[i - 1][0], v[1] - p[i - 1][1]); return [v[0], v[1], l]; }); }
  let job = null; // the sea route being looked for: one at a time, a few milliseconds in each picture
  function work() { if (!job) return; const end = performance.now() + 4; let q; do q = job.run.next(); while (!q.done && performance.now() < end); if (q.done) { known.set(job.key, q.value ? smooth(q.value, 2) : null); job = null; } }
  const front = (t) => [spots[t].x + 0.3 * spots[t].s, spots[t].z + 3.05 * spots[t].s];

  const known = new Map(); let list = [], clock = 0;
  /** The way, null when there is none, undefined while it is still being looked for. */
  const wayOf = (d) => {
    const key = d.road ? "r" + d.road.join() : `s${d.ta}:${d.tb}`; if (known.has(key)) return known.get(key);
    if (d.road) { const w = d.road.length > 1 ? smooth(d.road.map(front), 2) : null; known.set(key, w); return w; }
    const a = ports.get(d.ta), b = ports.get(d.tb); if (!a || !b || a.k === b.k) { known.set(key, null); return null; }
    job ||= { key, run: search(a.k, b.k) }; return undefined;
  };
  const docks = new Map();
  return {
    ports,
    /** Where a fleet lies off a place, and where its harbour stands: { sea: [x, z], land: [x, z] } or null. */
    dock(t) {
      if (docks.has(t)) return docks.get(t); const h = ports.get(t); let out = null;
      if (h) { const s = [X(h.k), Z(h.k)], p = spots[t], l = Math.hypot(p.x - s[0], p.z - s[1]) || 1, ux = (p.x - s[0]) / l, uz = (p.z - s[1]) / l; let q = 0; while (q < l && at(s[0] + ux * q, s[1] + uz * q) !== t) q += 0.15; let b = q; while (b > q - 4 && at(s[0] + ux * b, s[1] + uz * b) >= 0) b -= 0.15; let sea = [s[0] + ux * (b - 0.9), s[1] + uz * (b - 0.9)]; for (const [o, k] of [[2.6, 2.2], [2.6, -2.2], [2.2, 1.2], [2.2, -1.2], [1.8, 0]]) { const m = [s[0] + ux * (b - o) - uz * k, s[1] + uz * (b - o) + ux * k]; if ([[0, 0], [0.9, 0], [-0.9, 0], [0, 0.9], [0, -0.9]].every(([i, j]) => at(m[0] + i, m[1] + j) < 0)) { sea = m; break; } } out = { land: [s[0] + ux * (q + 0.25), s[1] + uz * (q + 0.25)], sea, face: Math.atan2(-ux, -uz) }; }
      if (!out || at(...out.sea) >= 0) { // no trade port here: the nearest open water around the town
        const p = spots[t], wide = (x, z, r) => at(x, z) < 0 && [[r, 0], [-r, 0], [0, r], [0, -r]].every(([i, j]) => at(x + i, z + j) < 0); let sea = null;
        for (const r of [0.8, 0.3, 0]) { for (let d = 1; d < 60 && !sea; d += 0.5) for (let a = 0; a < 6.28 && !sea; a += 0.2) { const x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; if (wide(x, z, r)) sea = [x, z]; } if (sea) break; }
        if (sea) { const l = Math.hypot(sea[0] - p.x, sea[1] - p.z), ux = (sea[0] - p.x) / l, uz = (sea[1] - p.z) / l; let q = l; while (q > 0.4 && at(p.x + ux * q, p.z + uz * q) !== t) q -= 0.15; out = { sea, land: out ? out.land : [p.x + ux * (q - 0.25), p.z + uz * (q - 0.25)], face: Math.atan2(ux, uz) }; }
      }
      docks.set(t, out); return out;
    },
    /** A point on the sea way between two places, f from 0 to 1: [x, z, heading]. */
    sail(ta, tb, f) { const back = ta > tb, w = wayOf(back ? { ta: tb, tb: ta } : { ta, tb }); if (!w) return null; const u = (back ? 1 - f : f) * w.at(-1)[2]; let i = 0; while (i < w.length - 2 && w[i + 1][2] < u) i++; const p = w[i], q = w[i + 1], k = (u - p[2]) / Math.max(1e-6, q[2] - p[2]), s = back ? -1 : 1; return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, Math.atan2((q[0] - p[0]) * s, (q[1] - p[1]) * s)]; },
    /** list of { a, b, ta, tb, road, colA, colB, own }: ta, tb are harbour places; road is a chain of territories when there is a way on land */
    set(l) { list = l; },
    draw(dt, run, d, vis, put, sea, time) {
      if (run) clock += dt; work(); if (d > 210) return;
      for (const x of list) {
        if (x.way === undefined) x.way = wayOf(x); const w = x.way; if (!w || (x.road && d > 78)) continue;
        const len = w.at(-1)[2], pace = x.road ? 0.75 : 1.5, lap = 2 * len + 6;
        for (let side = 0; side < 2; side++) {
          let u = (clock * pace + noise(x.a * 400 + x.b, 7) * lap + (side * lap) / 2) % lap, back = false; if (u > len + 3) { back = true; u = lap - u; } u = Math.min(len, Math.max(0, u));
          let lo = 0, hi = w.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (w[m][2] <= u) lo = m; else hi = m; } const p = w[lo], q = w[hi], f = (u - p[2]) / Math.max(1e-6, q[2] - p[2]); let px = p[0] + (q[0] - p[0]) * f, pz = p[1] + (q[1] - p[1]) * f; if (!vis(px, pz)) continue;
          const turn = back ? -1 : 1, ry = Math.atan2((q[0] - p[0]) * turn, (q[1] - p[1]) * turn), s = x.road ? 0.42 * Math.min(1.35, Math.max(1, d / 45)) : Math.min(2.6, Math.max(0.5, d / 62)) * 0.9; px += Math.cos(ry) * s * 0.55; pz -= Math.sin(ry) * s * 0.55; // everybody keeps to the right
          const land = at(px, pz) >= 0; put(x.road ? "kamion" : "teherhajo", px, x.road ? (land ? Math.abs(Math.sin(clock * 9 + side)) * 0.012 : sea + 0.05) : (land ? 0.01 : sea) + Math.sin(time * 1.5 + px) * 0.015, pz, s, ry, side ? x.colB : x.colA);
        }
      }
    },
  };
}
