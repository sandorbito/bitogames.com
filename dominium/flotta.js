// Ships and aircraft: harbours, warships, blockades, airfields, fighters and bombers.
// Same promises as motor.js: no drawing, no Math.random, everything lives in the saved state.
// A fleet stands in the waters of a coastal territory. A wing stands on an airfield; bombers only aim at armies, forts and bases.
import { szo } from "./nyelv.js";
import { atWar, enemies, cheat, friendly } from "./motor.js";
import { gov } from "./politika.js";

export const FL = { maxBase: 3, perBase: 6, range: 560, guard: 420 }; // distances in map units, 40 = 1 degree
export const ARMS = {
  ship: { hu: szo("Hadihajó"), price: 60, days: 12, up: 0.05, base: "port" }, fighter: { hu: szo("Vadászgép"), price: 40, days: 8, up: 0.03, base: "air" }, bomber: { hu: szo("Bombázó"), price: 70, days: 10, up: 0.05, base: "air" },
};
export const BASES = { port: { hu: szo("Kikötő"), price: 120 }, air: { hu: szo("Repülőtér"), price: 140 } };
const say = (g, kind, data) => { g.s.events.push({ day: g.s.day, kind, ...data }); };
const dist = (g, a, b) => { const p = g.map.terr[a].c, q = g.map.terr[b].c; return Math.hypot(p[0] - q[0], p[1] - q[1]); };
const owner = (g, t) => g.s.terr[t].o;
export const coast = (g, t) => g.shore.has(t);
export const sailDays = (g, a, b) => 2 + Math.ceil(dist(g, a, b) / 70);
export const basePrice = (g, t, k) => { const c = owner(g, t); return cheat(g, c, "free") ? 0 : Math.round(BASES[k].price * (g.s.terr[t][k] + 1) * gov(g.s.land[c]).build); };
export const armPrice = (g, c, k) => (cheat(g, c, "free") ? 0 : ARMS[k].price);
export const wingAt = (g, c, t) => g.s.air.find((w) => w.o === c && w.at === t);
export const waters = (g, t) => g.s.fleets.filter((f) => f.to < 0 && f.at === t);
export const reach = (g, a, b) => dist(g, a, b) <= FL.range;
const pending = (g, c, t, base) => g.s.orders.reduce((n, o) => n + (o.o === c && o.t === t && ARMS[o.k].base === base ? 1 : 0), 0);
/** How many more can be ordered here: a harbour builds two at a time for each level, an airfield has places. */
export const roomFor = (g, c, t, k) => { const b = ARMS[k].base, l = g.s.terr[t][b]; if (b === "port") return l * 2 - pending(g, c, t, b); const w = wingAt(g, c, t); return l * FL.perBase - Math.ceil(w ? w.f + w.b : 0) - pending(g, c, t, b); };

export function setupFleet(g) {
  const s = g.s; Object.assign(s, { v: 6, fleets: [], nextFleet: 1, air: [], orders: [] }); for (const t of s.terr) { t.port = 0; t.air = 0; }
  s.land.forEach((L, c) => {
    if (!L.alive) return; const own = [...g.own[c]].sort((a, b) => g.w[b] - g.w[a] || a - b), want = wanted(g, c), cap = own.find((t) => g.map.terr[t].cap) ?? own[0], sea = own.filter((t) => coast(g, t));
    if (want.fighter) { s.terr[cap].air = want.fighter + want.bomber > 6 ? 2 : 1; s.air.push({ o: c, at: cap, f: Math.min(want.fighter, 8), b: Math.min(want.bomber, 4), on: -1 }); }
    if (want.ship) { sea.slice(0, want.ship > 6 ? 2 : 1).forEach((t, i, l) => { s.terr[t].port = want.ship > 6 ? 2 : 1; addFleet(g, c, t, Math.ceil(want.ship / l.length)); }); }
  });
}
function wanted(g, c) { let q = 0, sea = false; for (const t of g.own[c]) { q += Math.sqrt(g.map.terr[t].gdp) / 60; sea ||= coast(g, t); } return { ship: sea ? Math.min(14, Math.floor(q / 9)) : 0, fighter: q < 4 ? 0 : Math.min(10, 1 + Math.floor(q / 12)), bomber: q < 10 ? 0 : Math.min(7, 1 + Math.floor(q / 22)) }; }
function addFleet(g, o, at, n) { const f = { id: g.s.nextFleet++, o, at, to: -1, p: 0, n }; g.s.fleets.push(f); return f; }
/** Look-ups for the day: which places are blockaded, what the arms cost, how much they add to a country's weight. */
export function indexFleet(g) {
  const s = g.s, n = s.land.length; g.block = new Array(n).fill(0); g.arms = new Array(n).fill(0); g.armsUp = new Array(n).fill(0); g.closed = new Set(); const at = new Map();
  for (const f of s.fleets) { g.armsUp[f.o] += f.n * ARMS.ship.up; g.arms[f.o] += f.n * 0.4; if (f.to < 0) { if (!at.has(f.at)) at.set(f.at, []); at.get(f.at).push(f); } } for (const w of s.air) { g.armsUp[w.o] += w.f * ARMS.fighter.up + w.b * ARMS.bomber.up; g.arms[w.o] += w.f * 0.4 + w.b * 0.8; }
  for (const [t, l] of at) { const c = owner(g, t); let foe = 0, own = 0; for (const f of l) if (atWar(g, f.o, c)) foe += f.n; else if (friendly(g, f.o, t)) own += f.n; if (foe > own && foe >= 0.5) g.closed.add(t); }
  const shut = new Map(); for (const t of g.closed) { const c = owner(g, t); shut.set(c, (shut.get(c) || 0) + 1); } for (const [c, k] of shut) { let all = 0; for (const t of g.own[c]) if (coast(g, t)) all++; g.block[c] = Math.min(1, k / Math.max(1, all ** 0.7)); }
}
/** An army has crossed the sea. With no friendly ships it lands weakened; enemy ships sink part of it. */
export function landing(g, a, from, to) {
  let foe = 0, own = 0; for (const f of g.s.fleets) if (f.to < 0 && (f.at === to || f.at === from)) { if (atWar(g, f.o, a.o)) foe += f.n; else if (f.o === a.o || g.ally[a.o].has(f.o)) own += f.n; }
  if (foe > own && !cheat(g, a.o, "hero")) { const n = a.n * 0.3; a.n -= n; if (a.o === g.s.player) say(g, "sunk", { a: a.o, t: to, n }); } return own > 0 && own >= foe ? 1 : 10;
}
/** A place changed hands: planes fly away, the bases are damaged. */
export function baseLost(g, t, old, to) {
  const s = g.s, x = s.terr[t]; x.port = Math.max(0, x.port - 1); x.air = Math.max(0, x.air - 1); s.orders = s.orders.filter((o) => o.t !== t);
  for (const w of s.air.filter((q) => q.at === t && !g.ally[q.o].has(to) && q.o !== to)) flyHome(g, w);
}
/** To the nearest airfield of one's own; without one the planes are lost. */
function flyHome(g, w) { const s = g.s, best = g.own[w.o].filter((q) => q !== w.at && s.terr[q].air && s.terr[q].by < 0).sort((a, b) => dist(g, a, w.at) - dist(g, b, w.at))[0]; s.air = s.air.filter((q) => q !== w); if (best !== undefined) park(g, w.o, best, w.f, w.b); }
function park(g, o, t, f, b) { const w = wingAt(g, o, t), max = Math.max(FL.perBase, g.s.terr[t].air * FL.perBase); if (w) { w.f += f; w.b += b; const over = (w.f + w.b) / max; if (over > 1) { w.f /= over; w.b /= over; } } else g.s.air.push({ o, at: t, f, b, on: -1 }); }
export function gone(g, c) { const s = g.s; s.fleets = s.fleets.filter((f) => f.o !== c); s.air = s.air.filter((w) => w.o !== c); s.orders = s.orders.filter((o) => o.o !== c); }

export const canSail = (g, c, t) => coast(g, t) && (friendly(g, c, t) || atWar(g, c, owner(g, t)));
export function forces(g, c, m) { // commands; undefined: not one of these
  const s = g.s, L = s.land[c], x = s.terr[m.t], fleet = s.fleets.find((f) => f.id === m.id && f.o === c), w = wingAt(g, c, m.at);
  switch (m.type) {
    case "base": { if (!Object.hasOwn(BASES, m.k)) return "unknown"; if (x?.o !== c) return "notYours"; if (x.by >= 0) return "occupied"; if (m.k === "port" && !coast(g, m.t)) return "noCoast"; if (x[m.k] >= FL.maxBase) return "max"; const p = basePrice(g, m.t, m.k); if (L.money < p) return "money"; L.money -= p; x[m.k]++; return null; }
    case "arm": { if (!Object.hasOwn(ARMS, m.k)) return "unknown"; const k = ARMS[m.k]; if (x?.o !== c) return "notYours"; if (x.by >= 0) return "occupied"; if (!x[k.base]) return k.base === "port" ? "needPort" : "needAir"; if (roomFor(g, c, m.t, m.k) < 1) return "baseFull"; const p = armPrice(g, c, m.k); if (L.money < p) return "money"; L.money -= p; s.orders.push({ o: c, t: m.t, k: m.k, left: cheat(g, c, "fast") ? 1 : k.days }); return null; }
    case "sail": { if (!fleet) return "noArmy"; if (m.n !== undefined && !(m.n >= 0.5)) return "amount"; if (fleet.to >= 0) return "sailing"; if (m.to === fleet.at) return null; if (!s.terr[m.to] || !coast(g, m.to)) return "noCoast"; if (!canSail(g, c, m.to)) return "noSail"; let f = fleet; if (m.n && m.n < f.n) { f.n -= m.n; f = addFleet(g, c, f.at, m.n); } f.to = m.to; f.p = 0; return null; }
    case "raid": if (!w || w.b < 0.5) return "noBomber"; if (m.on < 0) { w.on = -1; return null; } if (!s.terr[m.on] || !atWar(g, c, owner(g, m.on))) return "noTarget"; if (!friendly(g, c, w.at)) return "needAir"; if (!reach(g, w.at, m.on)) return "tooFar"; w.on = m.on; return null;
    case "rebase": { if (!w) return "noBomber"; const y = s.terr[m.to]; if (!y || !friendly(g, c, m.to) || !y.air || y.by >= 0) return "needAir"; if (m.to === w.at) return null; const there = wingAt(g, c, m.to); if (y.air * FL.perBase - (there ? there.f + there.b : 0) < w.f + w.b - 0.5) return "baseFull"; s.air = s.air.filter((q) => q !== w); park(g, c, m.to, w.f, w.b); return null; }
    case "scrap": if (m.id !== undefined) { if (!fleet) return "noArmy"; s.fleets = s.fleets.filter((f) => f !== fleet); return null; } if (!w) return "noArmy"; s.air = s.air.filter((q) => q !== w); return null;
  }
}

export function fleetDay(g, rnd) {
  const s = g.s, me = s.player;
  for (const o of s.orders) if (o.left <= 1 && !s.terr[o.t][ARMS[o.k].base]) o.left = 1; /* bombed flat: it waits for the base */ else if (--o.left <= 0) { if (o.k === "ship") { const f = s.fleets.find((q) => q.o === o.o && q.at === o.t && q.to < 0); if (f) f.n++; else addFleet(g, o.o, o.t, 1); } else park(g, o.o, o.t, o.k === "fighter" ? 1 : 0, o.k === "bomber" ? 1 : 0); if (o.o === me) say(g, "armed", { a: me, t: o.t, k: o.k }); }
  s.orders = s.orders.filter((o) => o.left > 0);
  s.land.forEach((L, c) => { if (!L.alive || !g.armsUp[c]) return; if (L.money >= g.armsUp[c]) L.money -= g.armsUp[c]; else { L.money = 0; for (const f of s.fleets) if (f.o === c) f.n *= 0.98; for (const w of s.air) if (w.o === c) { w.f *= 0.98; w.b *= 0.98; } } });
  // sailing
  for (const f of s.fleets) if (f.to >= 0) { f.p += cheat(g, f.o, "fast") ? 4 : 1; if (f.p >= sailDays(g, f.at, f.to)) { f.at = f.to; f.to = -1; f.p = 0; const c = owner(g, f.at); if (atWar(g, f.o, c) && (c === me || f.o === me)) say(g, "blockade", { a: f.o, b: c, t: f.at }); } }
    else if (!friendly(g, f.o, f.at) && !atWar(g, f.o, owner(g, f.at))) { const home = g.own[f.o].filter((t) => coast(g, t)).sort((a, b) => dist(g, a, f.at) - dist(g, b, f.at))[0]; if (home !== undefined) { f.to = home; f.p = 0; } }
  for (const w of s.air.filter((q) => !friendly(g, q.o, q.at))) flyHome(g, w); // the friendship is over, the host sends them away
  // fights at sea, guns of the forts, guns against the shore
  const at = new Map(); for (const f of s.fleets) { f.hit = 0; if (f.to < 0) { if (!at.has(f.at)) at.set(f.at, []); at.get(f.at).push(f); } }
  const land = new Map(); if (s.fleets.length || s.air.length) for (const a of s.armies) { if (!land.has(a.at)) land.set(a.at, []); land.get(a.at).push(a); }
  for (const [t, l] of at) {
    const c = owner(g, t);
    for (const f of l) { let foe = 0, own = 0; for (const x of l) if (atWar(g, x.o, f.o)) foe += x.n * (cheat(g, x.o, "hero") ? 3 : 1); else if (x.o === f.o) own += x.n; if (foe) { f.hit += (foe * 0.1 * (0.7 + 0.6 * rnd()) * f.n) / own / (friendly(g, f.o, t) ? 1.15 : 1); if (!f.fight && (f.o === me || l.some((x) => x.o === me && atWar(g, x.o, f.o)))) say(g, "seafight", { a: f.o, t }); f.fight = 1; } else f.fight = 0;
      if (atWar(g, f.o, c)) { f.hit += 0.03 * s.terr[t].fort; for (const a of land.get(t) || []) if (atWar(g, a.o, f.o) && !cheat(g, a.o, "hero")) a.n -= Math.min(a.n * 0.03, f.n * 0.05); } }
  }
  for (const f of s.fleets) { if (f.hit && !cheat(g, f.o, "hero")) f.n -= f.hit; delete f.hit; }
  // in the air: fighters meet the bombers, escorts meet the fighters
  const cover = (o, t) => s.air.filter((q) => q.f > 0 && atWar(g, q.o, o) && (q.o === owner(g, t) || g.ally[q.o].has(owner(g, t))) && dist(g, q.at, t) <= FL.guard);
  for (const w of s.air) {
    if (w.on < 0) continue; const t = w.on, x = s.terr[t]; if (w.b < 0.3 || !atWar(g, w.o, x.o) || !reach(g, w.at, t)) { w.on = -1; continue; }
    const def = cover(w.o, t), D = def.reduce((n, q) => n + q.f, 0), A = w.f, hero = cheat(g, w.o, "hero"), r = 0.7 + 0.6 * rnd(); for (const q of def) if (!cheat(g, q.o, "hero")) q.f -= (A * 0.05 * r * q.f) / D;
    const open = Math.max(0, D - A * 0.8); if (!hero) { w.f -= Math.min(w.f, D * 0.05 * r); w.b -= Math.min(w.b * 0.25, open * 0.07 * r) + 0.006 * x.fort; }
    const force = Math.max(0, w.b) * (1 - Math.min(0.75, open / (D + w.b + 1))); let hit = false;
    for (const a of land.get(t) || []) if (atWar(g, a.o, w.o) && !cheat(g, a.o, "hero")) { a.n -= Math.min(a.n * 0.05, force * 0.08); hit = true; } for (const f of at.get(t) || []) if (atWar(g, f.o, w.o) && !cheat(g, f.o, "hero")) { f.n -= Math.min(f.n * 0.05, force * 0.03); hit = true; }
    if (x.fort && rnd() < force * (hit ? 0.004 : 0.012)) { x.fort--; if (w.o === me || x.o === me) say(g, "fortHit", { a: w.o, b: x.o, t }); } else if (!hit && rnd() < force * 0.006) { if (x.air) x.air--; else if (x.port) x.port--; }
  }
  const lost = s.fleets.filter((f) => f.n < 0.3); for (const f of lost) if (f.o === me) say(g, "fleetLost", { a: me, t: f.at }); if (lost.length) s.fleets = s.fleets.filter((f) => f.n >= 0.3);
  for (const w of s.air) { w.f = Math.max(0, w.f < 0.2 ? 0 : w.f); w.b = Math.max(0, w.b < 0.2 ? 0 : w.b); } s.air = s.air.filter((w) => w.f + w.b > 0);
  const rest = new Map(); for (const f of s.fleets) if (f.to < 0) { const k = f.at + ":" + f.o, q = rest.get(k); if (q) { q.n += f.n; f.n = 0; } else rest.set(k, f); } s.fleets = s.fleets.filter((f) => f.n > 0);
  indexFleet(g);
}

/** Computer countries: rebuild what is missing, blockade, defend their waters, bomb where it matters. */
export function fleetThink(g, c, gross, rnd, command) {
  const s = g.s, L = s.land[c], foes = enemies(g, c), war = foes.length > 0, mine = s.fleets.filter((f) => f.o === c), wings = s.air.filter((w) => w.o === c);
  if (L.money > gross * (war ? 8 : 30) && rnd() < 0.25) {
    const want = wanted(g, c), have = { ship: mine.reduce((n, f) => n + f.n, 0), fighter: wings.reduce((n, w) => n + w.f, 0), bomber: wings.reduce((n, w) => n + w.b, 0) }, more = war ? 1.6 : 1; for (const o of s.orders) if (o.o === c) have[o.k]++;
    const k = Object.keys(ARMS).filter((q) => have[q] + 0.5 < want[q] * more).sort((a, b) => have[a] / want[a] - have[b] / want[b])[0];
    if (k) { const b = ARMS[k].base, t = g.own[c].find((q) => s.terr[q][b] && s.terr[q].by < 0 && roomFor(g, c, q, k) > 0); if (t !== undefined) command(g, c, { type: "arm", t, k }); else { const p = [...g.own[c]].filter((q) => s.terr[q].by < 0 && s.terr[q][b] < FL.maxBase && (b === "air" || coast(g, q))).sort((x, y) => g.w[y] - g.w[x])[0]; if (p !== undefined && basePrice(g, p, b) < L.money * 0.5) command(g, c, { type: "base", t: p, k: b }); } }
  }
  if (!war) { for (const w of wings) if (w.on >= 0) w.on = -1; return; }
  for (const f of mine) {
    if (f.to >= 0) continue; const foeAt = (t) => waters(g, t).reduce((n, x) => n + (atWar(g, x.o, c) ? x.n : 0), 0), here = foeAt(f.at);
    if (here > f.n * 1.5) { const home = g.own[c].filter((t) => coast(g, t) && !foeAt(t)).sort((a, b) => dist(g, a, f.at) - dist(g, b, f.at))[0]; if (home !== undefined) command(g, c, { type: "sail", id: f.id, to: home }); continue; }
    if (here || atWar(g, c, owner(g, f.at)) || rnd() > 0.4) continue;
    const goals = []; for (const t of g.own[c]) if (foeAt(t)) goals.push([t, 3]); for (const e of foes) if (e !== s.player || !cheat(g, e, "calm")) for (const t of g.own[e]) if (coast(g, t)) goals.push([t, s.terr[t].port ? 2 : 1]);
    let best = -1, v = 0; for (const [t, q] of goals) { if (foeAt(t) * 1.2 > f.n) continue; const x = (q * Math.sqrt(g.w[t])) / (300 + dist(g, f.at, t)); if (x > v) { v = x; best = t; } } if (best >= 0) command(g, c, { type: "sail", id: f.id, to: best });
  }
  for (const w of wings) {
    if (w.b < 1 || (w.on >= 0 && rnd() > 0.15)) continue; let best = -1, v = 0;
    for (const a of s.armies) { if (!atWar(g, a.o, c) || !atWar(g, c, owner(g, a.at)) || !reach(g, w.at, a.at)) continue; const x = Math.min(a.n, 20) * (s.armies.some((q) => q.o === c && (q.at === a.at || g.map.terr[a.at].l.includes(q.at))) ? 3 : 1); if (x > v) { v = x; best = a.at; } }
    if (best < 0) for (const e of foes) for (const t of g.own[e]) if (s.terr[t].fort && reach(g, w.at, t)) { best = t; break; } if (best !== w.on) command(g, c, { type: "raid", at: w.at, on: best });
  }
}
