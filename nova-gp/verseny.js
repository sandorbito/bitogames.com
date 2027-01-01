// The race without any picture: the cars, the start, the rivals' heads, slipstream, the bumps between cars, times and places.
import { createCar, createLaps, STEP } from "./vezetes.js";
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const WAIT = 3.6;
/** How much of the car the rivals use: how early they brake, how much gas they give. Never more than the player's car has. */
export const LEVELS = { konnyu: [0.76, 0.74], kozepes: [0.86, 0.91], nehez: [0.89, 0.97] };
/** The time medals, best lap in ms: real driven laps + 1, 5 and 12 percent. HELIX: 2026-12-24 on a phone; AMBER: 2027-01-01 on an iPad. A help without a real lap has no medals yet. */
const from = (laps) => Object.fromEntries(Object.entries(laps).map(([k, ms]) => [k, { arany: Math.round(ms * 1.01), ezust: Math.round(ms * 1.05), bronz: Math.round(ms * 1.12) }]));
export const MEDALS = { "nova-helix": from({ teljes: 38593, sport: 38054 }), "nova-amber": from({ teljes: 38381, sport: 37798 }) };
export const medal = (help, ms, arena = "nova-helix") => ["arany", "ezust", "bronz"].find((m) => ms != null && ms <= MEDALS[arena]?.[help]?.[m]) ?? null;
const SPREAD = 0.08, BAND = 0.03, TOW = 0.25;
/** The field, first place first. The last one is the player. kind: how it drives. */
export const FIELD = [["12", "#e8c14a", "tiszta", 1.6], ["07", "#ff6a2a", "tamado", -1.6], ["21", "#63d98a", "tiszta", 0.2], ["33", "#b08cff", "ovatos", 2.4], ["44", "#e0483e", "tamado", -2.4], ["05", "#d9dee4", "tiszta", 0.9], ["18", "#4a86e0", "ovatos", -0.9], ["61", "#e56fae", "tamado", 2.1], ["09", "#9fb24a", "tiszta", -2.1], ["72", "#8a939d", "ovatos", 0], ["50", "#c98a5a", "tamado", 1.3], ["26", "#6fd0ff", "tiszta", 0]].map(([no, colour, kind, lane], grid) => ({ no, colour, kind, lane, grid }));
/** Where the cars stand before the start: [x, z] on the painted places. */
export const gridAt = (track, i) => { const p = track.point(-(2.75 + i * 1.75), i % 2 ? -2.4 : 2.4); return [p.x, p.z]; };

export function createRace(track, { laps: LAPS = 3, level = "konnyu", field = FIELD, tune = null } = {}) {
  const n = field.length, cars = field.map((f, i) => Object.assign(createCar(track, gridAt(track, FIELD.length - n + i)), { who: f, lane: 0, stuck: 0, side: 1, ghost: 0, marks: [0], done: null, laps: createLaps(track) })), me = cars[n - 1], rivals = cars.slice(0, -1);
  const R = { cars, me, rivals, laps: me.laps, LAPS, level, wait: WAIT, place: n, end: null, go: false, since: 0, fast: null };
  cars.forEach((c, i) => { if (tune) c.tune = c === me ? tune.me : tune.riv; c.first = Math.floor(c.total); c.lane = c.d; if (c !== me) { const f = 1 - (n > 2 ? i / (n - 2) - 0.5 : 0) * SPREAD; c.pace = [LEVELS[level][0] * f, Math.min(1, LEVELS[level][1] * f)]; c.setHelp("teljes"); } });
  const ahead = (a, b) => { let d = b.u - a.u; if (d > track.N / 2) d -= track.N; if (d < -track.N / 2) d += track.N; return d * STEP; }; // metres from a to b along the track
  const free = (o) => o.ghost > 0 || o.done !== null && o === me; // nobody can touch it

  function think(c, dt) {
    if (c !== me) { const band = R.end ? 0 : clamp((me.total - c.total) * STEP / 120, -1, 1) * BAND; c.margin = Math.min(0.93, c.pace[0] * (1 + band)); c.power = Math.min(1, c.pace[1] * (1 + band)); } // a very little easier far ahead of the player, a very little harder far behind
    const bold = c.who.kind === "tamado", careful = c.who.kind === "ovatos"; let want = c.who.lane + 0.6 * Math.sin(c.u * 0.045 + c.who.grid * 2), brake = 0, gas = 1; const blocked = cars.some((o) => o !== c && o.v < 12 && !free(o) && ahead(c, o) > 0 && ahead(c, o) < 130), wide = blocked ? 8.5 : 4.6, near = c.ghost > 0 || free(c) ? [] : cars; let lo = -wide, hi = wide; // a standing car ahead: the run-off is road too
    for (const o of near) { // the ones beside us: that place is taken
      if (o === c || free(o)) continue; const g = ahead(c, o); if (g < -6.4 || g > 6.4) continue; if (o.d > c.d) hi = Math.min(hi, o.d - 2.5); else lo = Math.max(lo, o.d + 2.5);
    }
    for (const o of near) {
      if (o === c || free(o)) continue; const g = ahead(c, o), close = c.v - o.v; if (g <= 0 || g > (bold ? 16 : 11) + clamp(close * 1.6, 0, o.v < 12 ? 120 : 60)) continue;
      if (g > 6.4 && Math.abs(o.d - want) < 2.7) { // slower car in our way: to the side where there is room
        const l = o.d + 2.9, r = o.d - 2.9, okL = l <= hi, okR = r >= lo; if (okL && okR) c.side = Math.abs(c.d - o.d) > 0.8 ? Math.sign(c.d - o.d) : o.d > 0 ? -1 : 1; else if (okL || okR) c.side = okL ? 1 : -1; want = okL || okR ? o.d + c.side * 2.9 : want;
      }
      if (Math.abs(o.d - c.d) < 2.25) { const room = g - (careful ? 8 : 6.3); if (close > 0 && room < (close * close) / 40 + close * 0.14) brake = Math.max(brake, clamp(close / 5, 0.25, 1)); else if (room < 0.6 && close > -1) gas = 0.4; }
    }
    want = lo <= hi ? clamp(want, lo, hi) : (lo + hi) / 2; if (lo > hi + 0.4) gas = Math.min(gas, 0.6);
    c.lane += clamp(want - c.lane, -dt * 4, dt * 4); const t = track.point(c.u + 5 + Math.max(0, c.v) * 0.06, c.lane);
    c.stuck = c.v < 4 ? c.stuck + dt : 0; if (c.stuck > 3) { c.reset(); c.ghost = 2; c.stuck = 0; c.lane = c.d; }
    return { gas: brake ? 0 : gas, brake, steer: clamp(turn(Math.atan2(t.x - c.x, t.z - c.z) - c.dir) * 5, -1, 1) };
  }

  /** Behind another car the air is thinner: from 25 m it builds up, at 15 m it is full; only the drag changes, never the grip. */
  function slipstream(c, dt) {
    let w = 0; if (c.v > 20 && !free(c)) for (const o of cars) { if (o === c || free(o) || o.v < 20) continue; const g = ahead(c, o); if (g < 3 || g > 25) continue; w = Math.max(w, clamp((25 - g) / 10, 0, 1) * clamp((2 - Math.abs(o.d - c.d)) / 1.2, 0, 1)); }
    c.tow += (w * TOW - c.tow) * Math.min(1, dt / 0.16);
  }

  /** Two cars touching: they are pushed apart and share the speed between them. Each car is three circles in a row. */
  function bump(a, b) {
    if ((a.x - b.x) ** 2 + (a.z - b.z) ** 2 > 36) return false; let deep = 0, nx = 0, nz = 0;
    for (const i of [-1.75, 0, 1.75]) for (const j of [-1.75, 0, 1.75]) { const dx = b.x + Math.sin(b.head) * j - a.x - Math.sin(a.head) * i, dz = b.z + Math.cos(b.head) * j - a.z - Math.cos(a.head) * i, l = Math.hypot(dx, dz) || 0.001; if (2 - l > deep) { deep = 2 - l; nx = dx / l; nz = dz / l; } }
    if (!deep) return false; if (free(a) || free(b)) return true;
    a.x -= (nx * deep) / 2; a.z -= (nz * deep) / 2; b.x += (nx * deep) / 2; b.z += (nz * deep) / 2;
    const into = (Math.sin(a.dir) * a.v - Math.sin(b.dir) * b.v) * nx + (Math.cos(a.dir) * a.v - Math.cos(b.dir) * b.v) * nz; if (into <= 0) return true;
    for (const [c, s] of [[a, -1], [b, 1]]) { const push = into * 0.6 * s, vx = Math.sin(c.dir) * c.v + nx * push, vz = Math.cos(c.dir) * c.v + nz * push, along = vx * Math.sin(c.dir) + vz * Math.cos(c.dir), side = vx * Math.cos(c.dir) - vz * Math.sin(c.dir); c.v = along; if (Math.abs(along) > 3) c.dir = turn(c.dir + clamp(side / along, -0.05, 0.05)); c.hit = Math.max(c.hit, into); }
    return true;
  }

  /** Seconds between two cars, + when b is behind a: how long ago the one in front was where the other is now. null just after the start, while the one behind has not yet reached the place where the other one started. */
  R.between = (a, b) => { const lead = b.total > a.total ? b : a, late = lead === b ? a : b, i = Math.floor(late.total) - lead.first, part = (c) => c.total - Math.floor(c.total); if (i < 0) return null; const last = i + 1 >= lead.marks.length, f = last ? Math.min(1, part(late) / Math.max(1e-6, part(lead))) : part(late), p = lead.marks[i] ?? 0, q = last ? R.since : lead.marks[i + 1]; return (lead === a ? 1 : -1) * Math.max(0, R.since - (p + (q - p) * f)); };
  R.gap = (o) => R.between(me, o);
  /** All cars in order. Whoever has finished stands before the others, by time; on the same thousandth the one who started further back. */
  R.order = () => [...cars].sort((a, b) => (a.done ?? 1e12) - (b.done ?? 1e12) || (a.done === null ? b.total - a.total : b.who.grid - a.who.grid));
  R.reset = () => { if (!R.go || R.end) return; me.reset(); me.ghost = 2; };
  R.step = (dt, want) => {
    me.laps.news = me.laps.gate = null; if (R.wait > 0) { R.wait -= dt; if (R.wait > 0) return; R.go = true; }
    R.since += dt; for (const c of cars) slipstream(c, dt);
    const wants = cars.map((c) => (c === me && !R.end ? want : think(c, dt))); // after the flag the car drives itself, so the result can be read
    cars.forEach((c, i) => {
      const from = c.total; c.step(dt, wants[i]); c.laps.step(dt, c); const m = Math.floor(c.total) - c.first; while (c.marks.length <= m) { const k = c.first + c.marks.length; c.marks.push(R.since - dt * clamp((c.total - k) / Math.max(1e-6, c.total - from), 0, 1)); }
      if (c.done === null && c.laps.ends.length > LAPS) c.done = c.laps.ends[LAPS]; if (c.laps.news && (!R.fast || c.laps.last < R.fast.ms) && c.laps.lap <= LAPS + 1) R.fast = { ms: c.laps.last, who: c.who, at: R.since };
    });
    const touch = new Set(); for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (bump(cars[i], cars[j])) { touch.add(cars[i]); touch.add(cars[j]); }
    for (const c of cars) if (c.ghost > 0) c.ghost = Math.max(touch.has(c) ? 0.1 : 0, c.ghost - dt); // after a restart nobody can hit it until it stands free
    if (!R.end) { R.place = R.order().indexOf(me) + 1; if (me.done !== null) { me.setHelp("teljes"); R.end = { place: R.place, best: me.laps.best, sectors: me.laps.bestSectors, at: R.since }; } }
  };
  /** The same race once more, from this very moment: it can run ahead without the picture, to know everybody's real finishing time. */
  R.copy = () => {
    const Q = createRace(track, { laps: LAPS, level, field, tune }), take = (to, from) => { for (const k in from) { const v = from[k]; if (typeof v === "function" || k === "who" || k === "laps" || k === "LAPS") continue; to[k] = Array.isArray(v) ? v.slice() : v; } };
    cars.forEach((c, i) => { take(Q.cars[i], c); take(Q.cars[i].laps, c.laps); }); for (const k of ["wait", "place", "end", "go", "since", "fast"]) Q[k] = R[k]; return Q;
  };
  return R;
}
