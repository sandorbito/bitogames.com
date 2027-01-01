// The driving itself, without any picture: the track as numbers and the car on it. Metres, seconds, radians. d > 0 is left of the centre line.
const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), turn = (a) => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;
/** Height of the road beside the centre line, [metres out, metres up]. The picture (arena.js) and the wheels use this same one. */
export const ROAD = [[0, 0], [5.55, 0], [5.8, 0.035], [6.45, 0.05], [6.62, 0], [14.8, 0]];
const rise = (d) => { d = Math.abs(d); for (let i = 1; i < ROAD.length; i++) if (d <= ROAD[i][0]) return ROAD[i - 1][1] + ((ROAD[i][1] - ROAD[i - 1][1]) * (d - ROAD[i - 1][0])) / (ROAD[i][0] - ROAD[i - 1][0]); return 0; };
export const STEP = 4; // the points of the centre line are about 4 m apart

export function createTrack(data) {
  const P = data.pont, N = P.length, at = (i) => ((i % N) + N) % N, grassy = new Set(data.fu), blocks = new Set(data.terelo);
  const T = P.map((_, i) => { const a = P[at(i - 1)], b = P[at(i + 1)]; return Math.atan2(b[0] - a[0], b[1] - a[1]); });
  const raw = P.map((_, i) => turn(T[at(i + 1)] - T[at(i - 1)]) / (2 * STEP)), bend = raw.map((_, i) => { let s = 0; for (let j = -2; j <= 2; j++) s += raw[at(i + j)]; return s / 5; }); // + is a left bend
  const mix = (A, u) => { const i = Math.floor(u), f = u - i; return A[at(i)] * (1 - f) + A[at(i + 1)] * f; };
  return {
    N, bend, blocks, bendAt: (u) => mix(bend, u), rightAt: (u) => mix(data.jobb, u), left: data.bal,
    dirAt(u) { const i = Math.floor(u); return T[at(i)] + turn(T[at(i + 1)] - T[at(i)]) * (u - i); },
    /** A point of the track: u in points along the line, d metres to the left. */
    point(u, d = 0) { const i = Math.floor(u), f = u - i, [p, a, b, c] = [-1, 0, 1, 2].map((j) => P[at(i + j)]), k = (n) => 0.5 * (2 * a[n] + (b[n] - p[n]) * f + (2 * p[n] - 5 * a[n] + 4 * b[n] - c[n]) * f * f + (3 * a[n] - p[n] - 3 * b[n] + c[n]) * f * f * f), t = this.dirAt(u); return { x: k(0) + Math.cos(t) * d, z: k(1) - Math.sin(t) * d, y: k(2), t }; },
    /** Where a place is on the track. near: the last known u, so two close parts of the track cannot be mixed up. */
    find(x, z, near = null) {
      let best = 0, m = 1e18; const from = near === null ? 0 : Math.floor(near) - 9, n = near === null ? N : 19;
      for (let j = 0; j < n; j++) { const i = at(from + j), q = (P[i][0] - x) ** 2 + (P[i][1] - z) ** 2; if (q < m) { m = q; best = i; } }
      let u = best; for (let k = 0; k < 3; k++) { const p = this.point(u), al = (x - p.x) * Math.sin(p.t) + (z - p.z) * Math.cos(p.t); u += clamp(al / STEP, -1, 1); }
      const p = this.point(u); return { u: (u + N) % N, d: (x - p.x) * Math.cos(p.t) - (z - p.z) * Math.sin(p.t), t: p.t, y: p.y };
    },
    /** Height of the road at a place in the world. */
    ground(x, z, near) { const f = this.find(x, z, near); return f.y + rise(f.d); },
    /** What is under the wheels: asphalt, kerb, run-off or grass. */
    under(u, d) { const a = Math.abs(d), g = grassy.has(at(Math.round(u))); if (a <= 5.6) return "aszfalt"; if (a <= 6.62) return g ? "aszfalt" : "razoko"; if (!grassy.size || (d < 0 && this.rightAt(u) < 14.7)) return "kifuto"; return a <= 11 && !g ? "kifuto" : "fu"; },
  };
}

const GRIP = { aszfalt: 1, razoko: 0.94, kifuto: 0.84, fu: 0.5 };
/** Sideways grip in m/s2: the wings press the car down as it goes faster. */
export const grip = (v, t = TUNE) => 27 * t.gumi + 0.0028 * t.szarny * v * v;
/** The plain car. The garage of the championship changes these: motor, brakes, tyres, wings (grip at speed), and the air it has to push away. */
export const TUNE = Object.freeze({ motor: 1, fek: 1, gumi: 1, szarny: 1, leg: 1 });

/** The driving helps. slide: how far the car may be asked beyond its grip; margin: how early it brakes for a bend. "regi" is the first model, without sliding. */
export const HELPS = { teljes: { nev: "Teljes", slide: 0.1, margin: 0.87 }, sport: { nev: "Sport", slide: 0.15, margin: 0.95 }, regi: { nev: "Régi", slide: 0, margin: 0.9, old: true } };

export function createCar(track, start) {
  const c = { x: 0, z: 0, y: 0, v: 0, dir: 0, head: 0, k: 0, steer: 0, u: 0, d: 0, on: "aszfalt", total: 0, best: 0, hit: 0, brake: 0, help: 0, wrong: false, easy: true, margin: 0.87, power: 1, slide: 0.1, tow: 0, old: false, tune: TUNE, ex: 0, ax: 0, ay: 0, use: 0 }; c.setHelp = (id) => { const h = HELPS[id]; c.slide = h.slide; c.margin = h.margin; c.old = !!h.old; };
  c.put = (x, z, t) => { const f = track.find(x, z); Object.assign(c, { x, z, u: f.u, d: f.d, y: f.y, dir: t ?? f.t, head: t ?? f.t, v: 0, k: 0, steer: 0, hit: 0, ex: 0, ax: 0, ay: 0 }); };
  c.put(...start); c.best = c.total = c.u > track.N / 2 ? c.u - track.N : c.u;
  c.reset = () => { const p = track.point(c.u, clamp(c.d, -3, 3)), keep = c.total; c.put(p.x, p.z, p.t); c.total = keep; };
  /** How hard to brake now for the bends ahead, 0..1. */
  c.need = (margin = 1) => { let w = 0; const v = Math.max(0, c.v), far = Math.min(70, 6 + (v * v) / 200); for (let j = 1; j <= far; j++) { const b = Math.abs(track.bend[Math.floor(c.u + j) % track.N]); if (b < 0.003) continue; let s = 40; for (let q = 0; q < 3; q++) s = Math.sqrt(grip(s, c.tune) / b); s = Math.min(s, 95) * margin; w = Math.max(w, (v * v - s * s) / (2 * Math.max(3, (j - 1.5) * STEP)) / (27 * c.tune.fek)); } return clamp((w - 0.72) * 4, 0, 1); };

  /** One small step. want: { gas, brake: 0..1, steer: -1..1, left is + } */
  c.step = (dt, want) => {
    const v = Math.abs(c.v), g = GRIP[c.on], rel = turn(c.dir - track.dirAt(c.u)), back = c.v < -0.1;
    let gas = want.gas, brake = want.brake; c.help = 0;
    if (c.easy && !back && Math.cos(rel) > 0.3) { c.help = c.need(c.margin); if (c.help > 0.05) { gas *= 1 - c.help; brake = Math.max(brake, c.help); } }
    c.brake = c.v > 0.5 ? brake : 0;
    // steering: the wheel needs time to turn, more of it at speed
    const goal = clamp(want.steer, -1, 1), rate = Math.abs(goal) < Math.abs(c.steer) || goal * c.steer < 0 ? 7 : 4.6 - Math.min(2.4, v * 0.03);
    c.steer += clamp(goal - c.steer, -rate * dt, rate * dt);
    // one grip for everything: what the brakes or the motor use is missing in the bend
    const push = c.v > 0 ? c.power * c.tune.motor * gas * Math.min(14 * (0.45 + 0.55 * g), 694 / Math.max(v, 1)) : 0, full = grip(v, c.tune) * g, side = full * Math.sqrt(1 - Math.min(0.6, (0.55 * c.brake) ** 2 + (c.old ? 0 : (push / Math.max(full, 1)) ** 2))), kMax = Math.min(0.12, side / Math.max(v * v, 1)), most = kMax * (1 + c.slide); let k = c.steer * Math.min(0.12, most);
    if (c.easy && !back && Math.abs(rel) < 0.6 && Math.abs(c.d) < 9) { // the easy way leans into the bend a little by itself, and more so when the car is about to leave the asphalt
      const soon = c.d + Math.sin(rel) * v * 0.45, over = Math.sign(soon) * Math.max(0, Math.abs(soon) - 3.6); k = clamp(k + 0.5 * track.bendAt(c.u + v * 0.03) - clamp(over * 0.0035, -0.012, 0.012) + (Math.abs(goal) < 0.05 ? -rel * 0.012 : 0), -most, most);
    }
    // asked for more than the tyres hold: the slide builds up slowly and goes faster, takes some grip and turns the nose in; letting the wheel go brings it back
    { const q = Math.abs(k) / kMax, ex = v > 6 ? Math.max(0, q - 1) : 0; c.ex += (ex - c.ex) * Math.min(1, dt * (ex > c.ex ? 4 : 8)); if (q > 1) k = Math.sign(k) * kMax * Math.max(0.85, 1 - 0.4 * c.ex); }
    c.k += (k - c.k) * Math.min(1, dt * 9);
    if (Math.abs(c.k) > kMax) c.k = Math.sign(c.k) * kMax;
    // along: motor, air, brakes, grass
    let a = -Math.sign(c.v) * (0.0009 * c.tune.leg * (1 - c.tow) * v * v + 6 * c.ex + 0.05 * Math.abs(c.k) * v * v + (gas > 0.05 ? 0 : 2.6)); if (c.on === "kifuto" && v > 22) a -= Math.sign(c.v) * (2 + 0.05 * v); if (c.on === "fu" && v > 11) a -= Math.sign(c.v) * (7 + 0.16 * v);
    if (gas > 0 && c.v > -0.5) a += c.v > 0 ? push : c.power * gas * 14 * (0.45 + 0.55 * g); else if (gas > 0) a += 26 * gas;
    if (brake > 0) { if (c.v > 0.4) a -= brake * c.tune.fek * (30 + 0.002 * v * v) * (0.35 + 0.65 * g); else if (want.brake > 0 && gas < 0.05) a = c.v > -9 ? -6 * want.brake : 0; }
    const was = c.v; c.v += a * dt; if (was * c.v < 0 && want.brake < 0.05) c.v = 0; if (Math.abs(c.v) < 0.12 && gas < 0.05 && want.brake < 0.05) c.v = 0;
    c.dir = turn(c.dir + c.v * c.k * dt); const slip = c.v > 3 ? (c.k * v * v / Math.max(side, 1)) * (c.on === "fu" ? 0.16 : 0.055) + Math.sign(c.k) * Math.min(0.3, 0.7 * c.ex) : 0; c.ax = (c.v - was) / dt; c.ay = c.k * v * v; c.use = Math.abs(c.ay) / Math.max(side, 1);
    c.head = turn(c.head + turn(c.dir + slip - c.head) * Math.min(1, dt * 10));
    c.x += Math.sin(c.dir) * c.v * dt; c.z += Math.cos(c.dir) * c.v * dt;
    // where are we now
    let f = track.find(c.x, c.z, c.u); const lean = Math.abs(Math.sin(turn(c.head - f.t))), room = 1 + 2.3 * lean, L = track.left - room, R = track.rightAt(f.u) - room;
    if (f.d > L || f.d < -R) {
      const out = f.d > 0 ? 1 : -1, d = out > 0 ? L : -R, r = turn(c.dir - f.t), into = Math.sin(r) * out * Math.sign(c.v || 1), p = track.point(f.u, d); c.x = p.x; c.z = p.z;
      if (into > 0) { // the wall takes the speed that goes into it and turns the car along itself
        const vn = into * v; c.hit = Math.max(c.hit, vn); c.v *= 1 - Math.min(0.85, into * 0.95 + (vn > 2 ? 0.03 : 0)); const fwd = c.v < 0 ? Math.cos(r) > 0 : Math.cos(r) > -0.25; c.dir = turn(f.t + (fwd ? 0 : Math.PI) - out * (fwd ? 1 : -1) * 0.035 * Math.sign(c.v || 1)); c.k = 0;
      }
      f = { ...f, d };
    }
    let du = f.u - c.u; if (du > track.N / 2) du -= track.N; if (du < -track.N / 2) du += track.N;
    c.total += du; c.best = Math.max(c.best, c.total); c.u = f.u; c.d = f.d; c.y = f.y; c.on = track.under(f.u, f.d); c.wrong = c.v > 4 && Math.cos(turn(c.dir - f.t)) < -0.3;
  };
  return c;
}

/** Sector gates of the first arena; another arena brings its own (track.gates). The clock of one car, in whole milliseconds. Every gate (the line and the two sector gates) is timed inside the step, by how far the car was from it. */
export const GATES = [0, 217, 396];
export function createLaps(track) {
  // lap, time: the running lap; last, best, lastSectors, bestSectors: finished ones; split: this lap's sectors [{ t, d }], d against the best lap as it stood at the start of the lap; ends: race time at every crossing of the line
  const L = { lap: 0, time: 0, last: null, best: null, lastSectors: null, bestSectors: null, ref: null, split: [null, null, null], gate: null, news: null, ends: [], t: 0, from: 0, next: 0, was: null }, G = track.gates ?? GATES;
  L.step = (dt, car) => {
    const b0 = L.was ?? car.total, b1 = car.total; L.was = b1; L.news = L.gate = null; L.t += dt;
    for (;;) {
      const k = L.next % 3, goal = Math.floor(L.next / 3) * track.N + G[k]; if (car.best < goal) break; const ms = Math.round((L.t - dt * (1 - (b1 > b0 ? clamp((goal - b0) / (b1 - b0), 0, 1) : 1))) * 1000);
      const add = (i, t) => { L.split[i] = { t, d: L.ref ? t - L.ref[i] : null }; L.gate = L.split[i].d; };
      if (k) add(k - 1, ms - L.from - (k === 2 ? L.split[0].t : 0));
      else {
        L.ends.push(ms); if (L.next) { L.last = ms - L.from; add(2, L.last - L.split[0].t - L.split[1].t); L.lastSectors = L.split.map((x) => ({ ...x })); L.news = L.best === null || L.last < L.best ? "best" : "lap"; if (L.news === "best") { L.best = L.last; L.bestSectors = L.lastSectors; } }
        L.lap++; L.from = ms; L.ref = L.bestSectors?.map((x) => x.t) ?? null; L.split = [null, null, null];
      }
      L.next++;
    }
    L.time = L.lap ? Math.max(0, Math.round(L.t * 1000) - L.from) : 0;
  };
  return L;
}
