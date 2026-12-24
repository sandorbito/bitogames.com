// Dominium 2060, the screen: input, cards and windows, signs over the board, saving. Rules: motor.js. The board: tabla.js.
import * as M from "./motor.js";
import * as Pol from "./politika.js";
import * as Ex from "./tozsde.js";
import * as Fl from "./flotta.js";
import { createBoard } from "./tabla.js";
import { szo, lang, LANGS, LOCALE, keepLang, firmName, newsText, localMap, localPage } from "./nyelv.js";
import { countryColours, toLinear, toHex, SWATCHES, PATTERNS, EMBLEMS, drawFlag, flagUrl, flagFromFile } from "./kinezet.js";

const $ = (id) => document.getElementById(id);
const SAVE = "dominium-2060-1", DAY_MS = [0, 900, 450, 200], START = Date.UTC(2060, 0, 1);
const SHADE = [1, 0.92, 1.08, 0.96, 1.04], LOOK = "dominium-2060-kinezet";
let HUE = [], BASE = [], look = { c: {}, f: {} }; try { const l = JSON.parse(localStorage.getItem(LOOK)); if (l?.c && l?.f) look = l; } catch { /* first visit */ }
const ME = "#ffd86b", FOE = "#ff7a6b";
const WHY = {
  men: szo("Nincs elég besorozható embered."), money: szo("Nincs rá elég pénzed."), occupied: szo("Itt most ellenség áll."), noRoute: szo("Oda nem vezet út: csak a saját földeden és olyan országban vonulhatsz, amellyel háborúban állsz."),
  dip: szo("Nincs elég diplomáciád."), far: szo("Csak szomszédos vagy tengeren elérhető országgal kezdhetsz."), truce: szo("Fegyverszünet van köztetek."), claim: szo("Előbb indokold meg a háborút."),
  refused: szo("Visszautasították a békét."), max: szo("Ez már a legmagasabb szint."), already: szo("Már dolgoztok az indokláson."), amount: szo("Nincs kit küldeni."), full: szo("Itt nincs több építési hely. Előbb bonts le valamit."), scarce: szo("A világpiacon most nincs elég áru ehhez."),
  pact: szo("Szerződés köt vele. Előbb mondd fel."), hasPact: szo("Ezt már aláírtátok, vagy szövetségesek vagytok."), alliesFull: szo("Legfeljebb három szövetségesed lehet."), theirAllies: szo("Nekik már nincs helyük több szövetségesre."), relLow: szo("Ehhez jobb viszony kell."), pactDip: szo("Nincs elég diplomáciád."), embDip: szo("Az embargóhoz 10 diplomácia kell."),
  noNeed: szo("Most nincs szükségük segélyre."), aidSoon: szo("Nemrég küldtél nekik segélyt. Várj 60 napot."), aidStock: szo("Neked sincs elég a raktárban."), noHelp: szo("A szövetségesed most nem száll be."), callDip: szo("Ehhez 20 diplomácia kell."), early: szo("Évente csak egyszer válthatsz kormányformát."), govDip: szo("Ehhez 60 diplomácia kell."), lawDip: szo("Egy törvényhez 25 diplomácia kell."), lawsFull: szo("Egyszerre legfeljebb három törvényed lehet."), noArmy: szo("Itt nincs sereged."),
  firmPlace: szo("Cég csak a saját városaidban vagy szerződött partnernél alapítható."), firmTown: szo("Ebben a városban már két cég van."), firmMany: szo("Nem alapíthatsz több céget."), firmName: szo("Ilyen nevű cég már van."), frozen: szo("Háború miatt most nem kereskedhetsz ezzel a részvénnyel."), noShares: szo("Ennyi részvény most nem eladó."), notBoss: szo("Ehhez a részvények több mint fele kell."),
  noCoast: szo("Ide csak tengerparton lehet, és ez nem az óceán partja."), needPort: szo("Ehhez előbb kikötő kell."), needAir: szo("Ehhez repülőtér kell."), baseFull: szo("Itt most nincs több hely. Bővítsd, vagy várd meg a rendelést."), sailing: szo("Ez a flotta már úton van."), noSail: szo("Oda csak saját vagy szövetséges partra mehetsz, vagy olyanhoz, akivel háborúban állsz."), noBomber: szo("Itt nincs bevethető bombázód."), noTarget: szo("Csak olyan országot támadhatsz, amellyel háborúban állsz."), tooFar: szo("Túl messze van, a gépek nem érnek oda. Telepítsd őket közelebb."),
  noLoan: szo("Ezt az ajánlatot közben visszavonták."), hasDeal: szo("Már van szerződésetek."), atWar: szo("Háborúban álltok."), dealsFull: szo("Egyszerre legfeljebb hat szerződésed lehet."), theirsFull: szo("Nekik már nincs helyük több szerződésre."), cold: szo("Most túl feszült a viszony köztetek."), trust: szo("Most nem bíznak benned: szerződést szegtél vagy csődbe mentél."),
  noWay: szo("Nincs köztetek se közös határ, se tengeri út."), dealDip: szo("Ehhez 30 diplomácia kell."), half: szo("Legfeljebb a pénzed felét adhatod kölcsön."), rich: szo("Nincs szükségük kölcsönre."), tooMuch: szo("Ennyit nem tudnának visszafizetni."),
};
let map, g = null, choosing = false, win = ``, more = false, razing = -1, speed = 0, sel = -1, order = null, level = 1, lastSpeed = 1, walking = false;
const cv = $("terkep"), top2 = $("jelek"), cx = top2.getContext("2d"), small = matchMedia("(pointer: coarse)").matches || innerWidth < 820, calm = matchMedia("(prefers-reduced-motion: reduce)");
let board, view, W = 0, H = 0, D = 1, fly = null;
const ic = (n) => `<svg class="i" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const flags = new Map();
const flagSrc = (c) => look.f[map.countries[c].id]?.src || `zaszlok/${map.countries[c].id}.svg`;
const flag = (c) => { let i = flags.get(c); if (!i) { i = new Image(); i.onload = () => board?.setFlag(c, i); i.src = flagSrc(c); flags.set(c, i); } return i; };
const flagImg = (c, cls = ``) => `<img class="zaszlo ${cls}" src="${flagSrc(c)}" alt="">`;

const nf = new Intl.NumberFormat(LOCALE), n0 = (x) => nf.format(Math.floor(x));
const men = (x) => people(x);
const people = (k) => lang === "zh" ? (k >= 1e5 ? `${nf.format(Math.round(k / 1e4) / 10)}亿` : k >= 10 ? `${nf.format(k >= 1000 ? Math.round(k / 10) : Math.floor(k) / 10)}万` : `${n0(k)}千`) : k >= 1000 ? szo("{0} millió", nf.format(Math.round(k / 100) / 10)) : lang === "en" ? `${n0(k)}k` : `${n0(k)} ezer`;
const cash = (x) => `${n0(x)} M`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const fold = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ``);
const nameOf = (c) => map.countries[c].n, date = (d) => new Date(START + d * 864e5).toLocaleDateString(LOCALE, { timeZone: "UTC", year: "numeric", month: "short", day: "numeric" });
const me = () => g.s.player, ownerOf = (t) => (g ? g.s.terr[t].o : map.terr[t].o);
const hue = (c) => HUE[c];

// ---------- map geometry
function prepare() {
  for (const a of map.arcs) { const d = a[0], o = [d[0], d[1]]; for (let i = 2; i < d.length; i += 2) o.push(o[i - 2] + d[i], o[i - 1] + d[i + 1]); a.p = o; }
  map.terr.forEach((t, i) => {
    const b = [1e9, 1e9, -1e9, -1e9]; for (const ring of t.r) for (const j of ring) { const p = map.arcs[j < 0 ? ~j : j].p; for (let k = 0; k < p.length; k += 2) { b[0] = Math.min(b[0], p[k]); b[1] = Math.min(b[1], p[k + 1]); b[2] = Math.max(b[2], p[k]); b[3] = Math.max(b[3], p[k + 1]); } }
    t.b = b; const used = new Set(t.l.filter((n) => n < i).map((n) => map.terr[n].shade)); t.shade = SHADE.findIndex((_, k) => !used.has(k)); if (t.shade < 0) t.shade = i % 5; // neighbours get different shades
  });
  const seats = new Set(map.terr.map((t) => t.n)); map.towns = map.cities.filter((c) => !seats.has(c[0]));
}
let named = ``, nameWait = 0, built = ``;
function rebuild() { // after a territory changes hands, or war and peace
  if (!board) return;
  const mark = sel >= 0 && choosing ? ownerOf(sel) : -1, my = g && !choosing ? me() : -1, foes = new Set(my >= 0 ? M.enemies(g, my) : []);
  board.colors((i) => { const s = SHADE[map.terr[i].shade]; return hue(ownerOf(i)).map((v) => v * s); });
  board.lines((a, b) => { const x = ownerOf(a), y = b < 0 ? -1 : ownerOf(b); if (x === y) return [0, 0]; const one = (c) => x === c || y === c; return [1, mark >= 0 && one(mark) ? 3 : foes.has(x) || foes.has(y) ? 2 : my >= 0 && one(my) ? 1 : 0]; });
  if (my >= 0) board.ownColor(hue(my));
}
function lettering() { const key = map.terr.map((_, i) => ownerOf(i)).join(); if (key !== named) { named = key; board.names(ownerOf); } traffic(); }
let traded = ``;
function traffic() { // which ships and lorries the board has to show
  if (!board) return; const deals = g && !choosing ? g.s.deals : [], key = deals.map((d) => d.a + "-" + d.b).join() + named + HUE.join(); if (key === traded) return; traded = key;
  const seat = (c) => g.own[c].find((t) => map.terr[t].cap) ?? g.own[c][0];
  board.trade(deals.map(({ a, b }) => {
    const x = seat(a), y = seat(b), back = new Map([[x, -1]]), q = [x]; for (let i = 0; i < q.length && !back.has(y); i++) for (const n of map.terr[q[i]].l) if (!back.has(n) && (ownerOf(n) === a || ownerOf(n) === b)) { back.set(n, q[i]); q.push(n); }
    const out = { a, b, ta: -1, tb: -1, road: null, colA: hue(a), colB: hue(b) }; if (back.has(y)) { out.road = []; for (let t = y; t >= 0; t = back.get(t)) out.road.unshift(t); return out; }
    let best = 1e9; const pa = g.own[a].filter((t) => board.ports.has(t)), pb = g.own[b].filter((t) => board.ports.has(t)); for (const i of pa) for (const j of pb) { const p = board.spots[i], r = board.spots[j], d = Math.hypot(p.x - r.x, p.z - r.z); if (d < best) { best = d; out.ta = i; out.tb = j; } } return out;
  }).filter((d) => d.road || d.ta >= 0));
}
function cities() { const key = g ? g.s.terr.map((t) => t.fort + t.b.join(``) + t.o + "k" + t.port + t.air).join() + g.s.firms.map((f) => f.t).join() : "x"; if (key !== built) { built = key; board.towns({ fort: (i) => (g ? g.s.terr[i].fort : 0), b: (i) => (g ? g.s.terr[i].b : null), col: (i) => hue(ownerOf(i)), own: ownerOf, firm: (i) => (g ? Ex.inTown(g, i).length : 0), port: (i) => (g ? g.s.terr[i].port : 0), air: (i) => (g ? g.s.terr[i].air : 0) }); } }

// ---------- signs over the board: town names, army sizes, routes
const pos = (t, up = 0) => { const p = board.spots[t]; return board.project(p.x, up, p.z); };
function draw() {
  cx.setTransform(D, 0, 0, D, 0, 0); cx.clearRect(0, 0, W, H);
  const taken = [], now = new Set(), free = (x, y, w, h, id, must) => { const q = signs.has(id) ? 1 : -4; let ok = true; for (const r of taken) if (x + q < r[2] && x + w - q > r[0] && y + q < r[3] && y + h - q > r[1]) { ok = false; break; } if (!ok && !must) return false; taken.push([x, y, x + w, y + h]); now.add(id); return ok; }; // a sign that is up stays up a little longer, so it does not blink
  if (g && !choosing) drawArmies(free);
  drawTowns(free); signs = now;
}
let signs = new Set();
function drawTowns(free) {
  if (view.d > 78) return;
  const label = (s, x, z, cap, own, near = 1.5) => {
    const p = board.project(x, 0, z); if (!p || p[0] < -60 || p[1] < -20 || p[0] > W + 60 || p[1] > H + 20) return; if (Math.hypot(x - view.x, z - view.z) > view.d * near) return;
    const size = cap ? 14 : 13; cx.font = `600 ${size}px "IBM Plex Sans", sans-serif`; const w = cx.measureText(s).width, y = p[1] + (own ? 6 : 10);
    if (!own) { cx.fillStyle = "#fdf6e8"; cx.strokeStyle = "#1b2c4d"; cx.lineWidth = 1.5; cx.beginPath(); cx.arc(p[0], p[1], 3, 0, 7); cx.fill(); cx.stroke(); }
    if (!free(p[0] - w / 2, y - size / 2, w, size + 1, s)) return;
    cx.textAlign = "center"; cx.textBaseline = "middle"; cx.lineJoin = "round"; cx.lineWidth = 3.5; cx.strokeStyle = "rgba(11,20,40,.85)"; cx.strokeText(s, p[0], y); cx.fillStyle = cap ? "#ffe9b0" : own ? "#fff" : "#d5e0f2"; cx.fillText(s, p[0], y);
  };
  const under = (t, i) => { const p = board.spots[i]; return p.z + (t.cap ? 1.55 : t.pop > 1500 ? 1.3 : 0.85) * p.s; };
  const name = (i, near) => label(map.terr[i].n, board.spots[i].x, under(map.terr[i], i), map.terr[i].cap, 1, near), small = view.d < 52, first = (i) => i === sel || (g && !choosing && ownerOf(i) === me()); // the chosen and the own ones have the right of way
  if (sel >= 0 && (small || map.terr[sel].cap)) name(sel);
  for (const cap of [1, 0]) if (cap || small) map.terr.forEach((t, i) => { if (!t.cap === !cap && i !== sel && first(i)) name(i); });
  for (const cap of [1, 0]) if (cap || small) map.terr.forEach((t, i) => { if (!t.cap === !cap && !first(i)) name(i, cap ? 1.5 : 1.1); });
  if (view.d < 20) for (const c of map.towns) label(c[0], c[1] / 10, c[2] / 10, 0, 0);
}
let units = [], fights = [], fleets = [];
function gather() { // what the board has to show today
  units = []; fights = []; fleets = []; if (!g || choosing) { board.forces({ fleets, wings: [] }); return; }
  { const seat = new Map(); for (const f of g.s.fleets) { const k = f.to < 0 ? seat.get(f.at) || 0 : 0; if (f.to < 0) seat.set(f.at, k + 1); fleets.push({ o: f.o, n: f.n, at: f.at, to: f.to, f: f.to < 0 ? 0 : Math.min(1, (f.p + (speed ? dayPart : 0)) / Fl.sailDays(g, f.at, f.to)), slot: k, col: hue(f.o), fight: f.fight }); } board.forces({ fleets, wings: g.s.air.map((w) => ({ at: w.at, on: w.on, f: w.f, b: w.b, col: hue(w.o) })) }); }
  const s = g.s, spot = new Map(), hot = new Set(), seat = new Map(); s.terr.forEach((t, i) => { if (t.fight) hot.add(i); });
  for (const a of s.armies) { const k = a.at + ":" + a.o + ":" + (a.path[0] ?? ``), e = spot.get(k); if (e) e.n += a.n; else spot.set(k, { a, n: a.n }); }
  for (const { a, n } of spot.values()) {
    const to = a.path.length && (M.friendly(g, a.o, a.at) || M.friendly(g, a.o, a.path[0])) ? a.path[0] : -1, k = to < 0 ? seat.get(a.at) || 0 : 0; if (to < 0) seat.set(a.at, k + 1);
    units.push({ at: a.at, to, f: to < 0 ? 0 : Math.min(1, (a.p + (speed ? dayPart : 0)) / M.stepDays(g, a.at, to)), n, o: a.o, col: hue(a.o), slot: k, face: hot.has(a.at) ? (k % 2 ? -1.4 : 1.4) : 0.35, fight: hot.has(a.at) });
  }
  for (const t of hot) fights.push({ t });
}
function drawArmies(free) {
  const s = g.s, foes = new Set(M.enemies(g, me())), t0 = calm.matches ? 0 : performance.now() / 1000;
  for (const a of s.armies) {
    const mine = a.o === me(); if (!a.path.length || (!mine && !(foes.has(a.o) && s.terr[a.path.at(-1)].o === me()))) continue;
    let from = a.at; const line = [];
    for (const t of a.path) { for (let i = 0; i <= 14; i++) { const f = i / 14, p = board.along(from, t, f), q = board.project(p[0], Math.sin(f * Math.PI) * Math.min(6, 0.6 + view.d * 0.03), p[1]); if (q) line.push(q); } from = t; }
    if (line.length < 3) continue; cx.lineCap = "round"; cx.lineJoin = "round"; const way = () => { cx.beginPath(); line.forEach((p, i) => (i ? cx.lineTo(...p) : cx.moveTo(...p))); cx.stroke(); };
    cx.strokeStyle = "rgba(11,20,40,.7)"; cx.lineWidth = 7; way(); cx.strokeStyle = mine ? ME : FOE; cx.lineWidth = 4; cx.setLineDash([12, 9]); cx.lineDashOffset = -t0 * 26; way(); cx.setLineDash([]);
    const e = line.at(-1), b = line.at(-3), an = Math.atan2(e[1] - b[1], e[0] - b[0]); cx.fillStyle = mine ? ME : FOE; cx.strokeStyle = "#0b1428"; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(e[0] + 12 * Math.cos(an), e[1] + 12 * Math.sin(an)); for (const d of [2.5, -2.5]) cx.lineTo(e[0] + 13 * Math.cos(an + d), e[1] + 13 * Math.sin(an + d)); cx.closePath(); cx.stroke(); cx.fill();
  }
  const near = view.d < 130, close = view.d < 60, next = M.neighbours(g, me()), list = units.filter((u) => u.o === me() || foes.has(u.o) || close || (near && next.has(u.o))).sort((a, b) => (b.o === me()) - (a.o === me()) || foes.has(b.o) - foes.has(a.o) || b.n - a.n);
  for (const u of list) {
    const q = u.to >= 0 ? board.along(u.at, u.to, u.f) : board.spot(u.at, u.slot), low = view.d < 78, c = board.project(q[0], low ? q[2] * 1.75 : 0, q[1]); if (!c) continue;
    if (Math.hypot(q[0] - view.x, q[1] - view.z) > view.d * (close ? 1.4 : 3)) continue; let [x, y] = c; if (!low) y -= 14; if (x < -40 || y < -30 || x > W + 40 || y > H + 30) continue;
    const mine = u.o === me(), foe = foes.has(u.o), txt = n0(Math.max(1, u.n)); cx.font = '600 13px "IBM Plex Sans", sans-serif'; const w = cx.measureText(txt).width + 34, h = 20, l = x - w / 2, tp = y - h / 2;
    if (!free(l, tp, w, h, u.at + ":" + u.o + ":" + u.to, mine) && !mine) continue;
    cx.fillStyle = "rgba(13,23,41,.93)"; cx.strokeStyle = mine ? ME : foe ? FOE : "#40557c"; cx.lineWidth = mine || foe ? 2 : 1; cx.beginPath(); cx.moveTo(l + 5, tp); cx.lineTo(l + w, tp); cx.lineTo(l + w, tp + h - 5); cx.lineTo(l + w - 5, tp + h); cx.lineTo(l, tp + h); cx.lineTo(l, tp + 5); cx.closePath(); cx.fill(); cx.stroke();
    const f = flag(u.o); if (f.complete && f.naturalWidth) cx.drawImage(f, l + 6, tp + 4, 16, 12); cx.fillStyle = mine ? "#ffe9b0" : foe ? "#ffc4ba" : "#e8f0ff"; cx.textAlign = "left"; cx.textBaseline = "middle"; cx.fillText(txt, l + 27, tp + h / 2 + 0.5);
  }
  if (view.d < 210) for (const f of fleets) { // fleets carry a sign with waves under the number
    const mine = f.o === me(), foe = foes.has(f.o); if (!mine && !foe && !close) continue; const q = board.fleetAt(f), c = board.project(q[0], 0, q[1]); if (!c) continue; const x = c[0], y = c[1] - 24; if (x < -40 || y < -30 || x > W + 40 || y > H + 30) continue;
    const txt = String(cnt(f.n)); cx.font = '600 13px "IBM Plex Sans", sans-serif'; const w = cx.measureText(txt).width + 36, h = 20, l = x - w / 2, tp = y - h / 2; if (!free(l, tp, w, h, "f" + f.at + ":" + f.o + ":" + f.to, mine) && !mine) continue;
    cx.fillStyle = "rgba(20,62,110,.95)"; cx.strokeStyle = mine ? ME : foe ? FOE : "#5f8fc4"; cx.lineWidth = mine || foe ? 2 : 1; cx.beginPath(); cx.rect(l, tp, w, h); cx.fill(); cx.stroke(); const i = flag(f.o); if (i.complete && i.naturalWidth) cx.drawImage(i, l + 6, tp + 4, 16, 12); cx.fillStyle = "#fff"; cx.textAlign = "left"; cx.textBaseline = "middle"; cx.fillText(txt, l + 28, tp + h / 2 + 0.5);
  }
  s.terr.forEach((t, i) => { // being taken: a ring that fills up
    if (t.by < 0 || (t.o !== me() && t.by !== me() && !near)) return; const c = pos(i); if (!c) return; cx.lineCap = "butt"; cx.lineWidth = 6;
    cx.strokeStyle = "rgba(11,20,40,.8)"; cx.beginPath(); cx.arc(c[0], c[1], 18, 0, 7); cx.stroke();
    cx.strokeStyle = t.by === me() ? ME : FOE; cx.beginPath(); cx.arc(c[0], c[1], 18, -1.57, -1.57 + 6.283 * Math.min(1, t.occ / M.occupyDays(t))); cx.stroke();
  });
}

// ---------- view
function flyTo(x, z, d, len, yaw = view.yaw) {
  if (calm.matches) { Object.assign(view, { x, z, d, yaw }); fly = null; return; }
  const far = Math.hypot(x - view.x, z - view.z); fly = { a: { ...view }, x, z, d, yaw, hump: Math.max(0, Math.min(500, far * 0.9) - Math.max(view.d, d) * 0.5), t: 0, len: len || Math.min(2, 0.6 + far / 260) };
}
function goTo(t, d) { if (walking) return; const p = board.spots[t], e = d || Math.min(view.d, small ? 60 : 48); flyTo(p.x, p.z + e * (small ? 0.09 : 0.05), e); }
function flyStep(dt) { if (!fly) return; const f = fly; f.t = Math.min(1, f.t + dt / f.len); const e = f.t * f.t * (3 - 2 * f.t); view.x = f.a.x + (f.x - f.a.x) * e; view.z = f.a.z + (f.z - f.a.z) * e; view.yaw = f.a.yaw + (f.yaw - f.a.yaw) * e; view.d = f.a.d * (f.d / f.a.d) ** e + f.hump * Math.sin(Math.PI * e) ** 2; if (f.t >= 1) fly = null; }
function resize() { W = innerWidth; H = innerHeight; D = Math.min(2, devicePixelRatio || 1); top2.width = W * D; top2.height = H * D; board.resize(W, H); }
function zoomAt(f, x, y) { fly = null; if (walking) view.d = Math.min(42, Math.max(9, view.d / f)); else board.zoom(1 / f, x, y); }

// ---------- the Commander walks: only for looking around, the rules do not know about it
const keys = new Set(), stick = { x: 0, y: 0 }; let goal = null, walked = false;
const KEY = { ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1], ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0] };
function setWalk(on) {
  if (on === walking) return; walking = on; $("setal").setAttribute("aria-pressed", on); $("kar").hidden = !on; document.body.classList.toggle("setal", on); stick.x = stick.y = 0; goal = null; walked = false; const b = board.boss;
  if (on) { setOrder(null); win = ``; more = false; const h = board.hit(W / 2, H / 2); if (h && board.at(h[0], h[1]) >= 0 && view.d < 90) { b.x = h[0]; b.z = h[1]; } b.show = true; b.want = view.yaw + Math.PI; flyTo(b.x, b.z, small ? 15 : 16, 0.9); toast(small ? szo("Húzd a kart, és a Parancsnok elindul.") : szo("Mozgás: nyilak vagy W A S D. Kattints is, és odamegy.")); }
  else flyTo(b.x, b.z, 48, 0.9, 0); panel();
}
function walkStep(dt) {
  let x = stick.x, y = stick.y; for (const k of keys) { x += KEY[k][0]; y += KEY[k][1]; }
  if (!walking) { if (keys.size && !choosing) { fly = null; view.x += x * view.d * 0.6 * dt; view.z += y * view.d * 0.6 * dt; } return; }
  const b = board.boss; if (x || y) goal = null; else if (goal) { const dx = goal[0] - b.x, dz = goal[1] - b.z, l = Math.hypot(dx, dz); if (l < 0.25) goal = null; else { const c = Math.cos(view.yaw), s = Math.sin(view.yaw); x = (dx * c - dz * s) / l; y = (dx * s + dz * c) / l; } }
  if (x || y) walked = true; board.walk(x, y, dt); if (!fly) { const k = Math.min(1, dt * 6); view.x += (b.x - view.x) * k; view.z += (b.z - view.z) * k; }
  const t = board.at(b.x, b.z); if (walked && t >= 0 && t !== sel && !win && !more) { sel = t; panel(); }
}
addEventListener("keyup", (e) => { keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key); }); addEventListener("blur", () => keys.clear());
{ const k = $("kar"), dot = k.firstElementChild, move = (e) => { const r = k.getBoundingClientRect(), R = r.width / 2, x = (e.clientX - r.left - R) / (R * 0.7), y = (e.clientY - r.top - R) / (R * 0.7), l = Math.max(1, Math.hypot(x, y)); stick.x = x / l; stick.y = y / l; dot.style.transform = `translate(${stick.x * R * 0.55}px,${stick.y * R * 0.55}px)`; }, end = () => { stick.x = stick.y = 0; dot.style.transform = ``; };
  k.addEventListener("pointerdown", (e) => { k.setPointerCapture(e.pointerId); move(e); }); k.addEventListener("pointermove", (e) => { if (e.buttons) move(e); }); k.addEventListener("pointerup", end); k.addEventListener("pointercancel", end); }

// ---------- input
const touch = new Map(); let down = null, pinch = 0;
cv.addEventListener("pointerdown", (e) => {
  cv.setPointerCapture(e.pointerId); touch.set(e.pointerId, [e.clientX, e.clientY]);
  down = touch.size === 1 ? { x: e.clientX, y: e.clientY, moved: false, button: e.button } : null;
  if (touch.size === 2) { const [a, b] = [...touch.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); }
});
cv.addEventListener("pointermove", (e) => {
  const p = touch.get(e.pointerId); if (!p) return;
  const old = [...touch.values()].map((q) => [...q]); p[0] = e.clientX; p[1] = e.clientY;
  if (touch.size === 1) {
    if (down && !down.moved && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 7) { p[0] = old[0][0]; p[1] = old[0][1]; return; }
    if (down) down.moved = true;
    fly = null; walking ? (view.yaw -= (p[0] - old[0][0]) * 0.006) : board.drag(old[0][0], old[0][1], p[0], p[1]);
  } else if (touch.size === 2) {
    const now = [...touch.values()], d = Math.hypot(now[0][0] - now[1][0], now[0][1] - now[1][1]);
    const m0 = [(old[0][0] + old[1][0]) / 2, (old[0][1] + old[1][1]) / 2], m1 = [(now[0][0] + now[1][0]) / 2, (now[0][1] + now[1][1]) / 2];
    fly = null; if (!walking) board.drag(m0[0], m0[1], m1[0], m1[1]);
    if (pinch > 0) zoomAt(d / pinch, m1[0], m1[1]); pinch = d;
  }
});
const up = (e) => {
  touch.delete(e.pointerId);
  if (e.type === "pointerup" && down && !down.moved) tap(board.pick(e.clientX, e.clientY), down.button, e.clientX, e.clientY);
  if (!touch.size) down = null; else if (down) down.moved = true;
};
cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
cv.addEventListener("wheel", (e) => { e.preventDefault(); zoomAt(Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0016)), e.clientX, e.clientY); }, { passive: false });
cv.addEventListener("contextmenu", (e) => e.preventDefault());

function tap(t, button, x, y) {
  if (walking && !order) { goal = board.hit(x, y); return; }
  if (choosing) { sel = t; rebuild(); panel(); return; }
  if (t < 0) { if (!order) { sel = -1; win = ``; more = false; } panel(); return; }
  if (order || (button === 2 && sel >= 0)) {
    if (order?.go) { const why = order.go(t); if (why) return toast(WHY[why] || why, "rossz"); setOrder(null); panel(); if (!speed) toast(szo("Elindul, amint elindítod az időt.")); return; }
    const o = order || { from: sel, half: false }; send(o.from, t, o.half); return;
  }
  sel = t; win = ``; more = false; panel();
}
function send(from, to, half) {
  const units = g.s.armies.filter((a) => a.o === me() && a.at === from);
  if (!units.length || from === to) return setOrder(null);
  let why = null;
  for (const a of units) why = M.command(g, me(), { type: "move", army: a.id, to, n: half ? Math.max(1, Math.floor(a.n / 2)) : undefined });
  if (why) {
    const o = ownerOf(to);
    return toast(why === "noRoute" && o !== me() && !M.atWar(g, me(), o) ? `${szo("{0} földjére csak háborúban léphetsz.", nameOf(o))}` : WHY[why] || why, "rossz");
  }
  setOrder(null); sel = from; panel(); if (!speed) toast(szo("A sereg elindul, amint elindítod az időt."));
}
function setOrder(o) {
  order = o; $("sav").hidden = !o; cv.classList.toggle("cel", !!o);
  if (o) { $("sav").firstElementChild.textContent = o.text || `${szo("Hová menjen {0}? Koppints a célra.", o.half ? szo("a sereg fele") : szo("a sereg"))}`; $("lap").hidden = true; }
}

// ---------- panels
let shown = ``, held = false;
addEventListener("pointerdown", () => { held = true; }, true); for (const e of ["pointerup", "pointercancel"]) addEventListener(e, () => setTimeout(() => { held = false; }, 0), true);
function put(html, card = false) { const l = $("lap"); l.hidden = !html || !!order; l.className = card ? "v kartya" : "ablakos"; board.lift(sel); document.body.classList.toggle("nyitva", !!html && !card && !order); document.querySelectorAll("#nav [data-win]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.win === ({ politika: "orszag", kolcson: "orszag", cegek: "orszag", ceg: "orszag", alapit: "orszag", vele: "dip", flotta: "sereg", legiero: "sereg" }[win] || win))); if (html !== shown) { const y = l.scrollTop, e = document.activeElement, f = l.contains(e) && e.id, at = f && e.type === "text" ? e.selectionStart : null; l.innerHTML = html; l.scrollTop = y; shown = html; if (f && $(f)) { $(f).focus({ preventScroll: true }); if (at !== null) $(f).setSelectionRange(at, at); } hover(); } }
const row = (a, b) => `<div class="sor"><span>${a}</span><b>${b}</b></div>`;
const btn = (act, label, sub, off, cls = ``) => `<button data-act="${act}" class="${cls}" ${off ? "disabled" : ``}>${label}${sub ? `<small>${sub}</small>` : ``}</button>`;

const CLOSE = `<button class="bezar" data-act="close" aria-label="${szo("Bezárás")}">${ic("x")}</button>`;
function card() { // the touched territory, one gold button
  const t = map.terr[sel], s = g.s.terr[sel], c = s.o, own = c === me(), here = g.s.armies.filter((a) => a.at === sel && a.o === (own ? me() : c)).reduce((n, a) => n + a.n, 0), k = M.claim(g, me(), c);
  const main = own ? (here ? btn("send", szo("Sereg küldése"), ``, false, "fo") : btn("more", szo("Toborzás"), ``, false, "fo")) : M.atWar(g, me(), c) ? btn(`with:${c}`, szo("Béketárgyalás"), ``, false, "fo") : (k && k.left <= 0) || (M.cheat(g, me(), "any") && !M.truceLeft(g, me(), c)) ? btn("war", szo("Hadüzenet"), ``, false, "haboru") : !k && !M.truceLeft(g, me(), c) && !Pol.pact(g, me(), c) && M.neighbours(g, me()).has(c) ? btn("justify", szo("Háború indoklása"), ``, g.s.land[me()].dip < Pol.claimCost(g, me()), "fo") : ``;
  put(`<button class="szoveg" data-act="more"><h3>${esc(t.n)}</h3><span>${flagImg(c)}${szo("{0} · erőd {1}", esc(nameOf(c)), s.fort)}</span><span>${here ? `${szo("sereg {0}", men(here))}` : own ? szo("nincs itt sereg") : `${szo("az ország serege {0}", men(M.stats(g, c).army))}`}${s.calm > 0 && own ? ` ${szo("· nyugtalan")}` : ``}</span></button>${main || btn("more", szo("Részletek"), ``, false, ``)}${main ? `<button class="tobb" data-act="more" aria-label="${szo("Részletek")}">${ic("fel")}</button>` : ``}`, true);
}
const bar = (f) => `<s><u style="width:${Math.round(100 * Math.min(1, Math.max(0, f)))}%"></u></s>`;
function armies() {
  const by = new Map(); for (const a of g.s.armies) if (a.o === me()) { const k = a.at + ":" + (a.path.at(-1) ?? ``), e = by.get(k); if (e) e.n += a.n; else by.set(k, { a, n: a.n }); }
  const list = [...by.values()].sort((a, b) => b.n - a.n), all = list.reduce((n, x) => n + x.n, 0), cap = map.terr.findIndex((t, i) => t.cap && t.o === me() && ownerOf(i) === me()), base = cap >= 0 ? cap : g.own[me()][0];
  let h = `${CLOSE}<h2>${szo("Sereg")}</h2>${armTabs(0)}<p class="kie">${szo("{0} fő · {1} egység", men(all), list.length)}</p>`;
  for (const { a, n } of list) { const hot = g.s.terr[a.at].fight, go = a.path.length; h += `<button class="ln a" data-act="go:${a.at}:1">${ic("ser")}<span><b>${esc(map.terr[a.at].n)}${go ? ` → ${esc(map.terr[a.path.at(-1)].n)}` : ``}</b>${bar(n / Math.max(1, list[0].n))}</span><span class="jobb"><b>${men(n)}</b><small class="${hot ? "le" : ``}">${hot ? szo("Harcol") : go ? szo("Úton") : szo("Állomásozik")}</small></span></button>`; }
  if (list.length) h += `<p class="megj">${szo("Koppints egy seregre: küldheted vagy leszerelheted.")}</p>`;
  if (!list.length) h += `<p class="megj">${szo("Nincs sereged. Toborozz a városaidban.")}</p>`;
  const wait = g.s.recruits.filter((r) => r.o === me()); if (wait.length) h += `<p class="megj">${szo("Kiképzés alatt: {0}.", men(wait.reduce((n, r) => n + r.n, 0)))}</p>`;
  put(h + `<div class="gombok alul">${btn(`go:${base}:1`, `${szo("Toborzás itt: {0}", esc(map.terr[base].n))}`, ``, false, "fo")}</div>`);
}
// ---------- fleets and aircraft
let armOpen = ``; const cnt = (x) => (x > 0 ? Math.max(1, Math.round(x)) : 0);
const armTabs = (n) => `<div class="fulek harom" role="group" aria-label="${szo("Haderő")}">${[szo("sereg:Szárazföld"), szo("flotta:Flotta"), szo("legiero:Légierő")].map((x, i) => { const [w, name] = x.split(":"); return `<button data-act="win:${w}" aria-pressed="${i === n}">${name}</button>`; }).join(``)}</div>`;
const where = (t) => `${esc(map.terr[t].n)}${ownerOf(t) === me() ? `` : ` (${esc(nameOf(ownerOf(t)))})`}`;
function basesHtml(t) { // harbour and airfield of one own place
  const my = g.s.land[me()], s = g.s.terr[t], wait = (b) => g.s.orders.filter((o) => o.o === me() && o.t === t && Fl.ARMS[o.k].base === b), shut = s.by >= 0; let h = `<p class="cim">${szo("Flotta és légierő")}</p><div class="gombok">`;
  for (const k of ["port", "air"]) { if (k === "port" && !Fl.coast(g, t)) continue; const p = Fl.basePrice(g, t, k), top5 = s[k] >= Fl.FL.maxBase; h += btn(`base:${t}:${k}`, `${Fl.BASES[k].hu} ${s[k] || ``}`, top5 ? szo("kész") : `${s[k] ? `${szo("bővítés,")} ` : ``}${cash(p)}`, top5 || shut || my.money < p); } h += `</div><div class="gombok">`;
  for (const [k, x] of Object.entries(Fl.ARMS)) if (s[x.base]) { const p = Fl.armPrice(g, me(), k), room = Fl.roomFor(g, me(), t, k); h += btn(`arm:${t}:${k}`, `+1 ${x.hu.toLowerCase()}`, room < 1 ? szo("nincs hely") : `${szo("{0}, {1} nap", cash(p), x.days)}`, room < 1 || shut || my.money < p); } h += "</div>";
  const w = Fl.wingAt(g, me(), t), f = Fl.waters(g, t).filter((x) => x.o === me()).reduce((n, x) => n + x.n, 0), all = [...wait("port"), ...wait("air")], bits = []; if (f) bits.push(`${szo("{0} hadihajó", cnt(f))}`); if (w?.f) bits.push(`${szo("{0} vadászgép", cnt(w.f))}`); if (w?.b) bits.push(`${szo("{0} bombázó", cnt(w.b))}`); if (bits.length || all.length) h += `<p class="megj">${bits.length ? `${szo("Itt van: {0}.", bits.join(", "))} ` : ``}${all.length ? `${szo("Készül: {0}, az első {1} nap múlva.", all.length, Math.min(...all.map((o) => o.left)))}` : ``}</p>`;
  if (f || w) h += `<div class="gombok">${f ? btn("win:flotta", szo("Flotta irányítása")) : ``}${w ? btn("win:legiero", szo("Légierő irányítása")) : ``}</div>`; return h;
}
function fleetHtml() {
  const mine = g.s.fleets.filter((f) => f.o === me()).sort((a, b) => b.n - a.n), foes = M.enemies(g, me()), ports = g.own[me()].filter((t) => Fl.coast(g, t)); let h = `${CLOSE}<h2>${szo("Flotta")}</h2>${armTabs(1)}<p class="kie">${szo("{0} hadihajó", mine.reduce((n, f) => n + cnt(f.n), 0))}</p>`;
  const shut = ports.filter((t) => g.closed.has(t)); if (shut.length) h += `<p class="tanacs le">${szo("Tengeri zár alatt: {0}. Drágább lett a kereskedelmed.", shut.slice(0, 4).map((t) => esc(map.terr[t].n)).join(", "))}</p>`;
  for (const f of mine) {
    const open = armOpen === "f" + f.id, foe = f.to < 0 && M.atWar(g, me(), ownerOf(f.at)), act = f.to >= 0 ? `${szo("Úton ide: {0}", where(f.to))}` : f.fight ? szo("Harcol") : foe ? szo("Tengeri zárat tart") : szo("Kikötőben áll"); h += `<button class="ln a" data-act="armOpen:f${f.id}" aria-expanded="${open}">${ic("ser")}<span><b>${where(f.at)}</b><small>${act}</small></span><span class="jobb"><b>${szo("{0} hajó", cnt(f.n))}</b></span></button>`;
    if (open && f.to < 0) { const goals = foes.flatMap((c) => g.own[c].filter((t) => Fl.coast(g, t))).filter((t) => t !== f.at).sort((a, b) => Fl.sailDays(g, f.at, a) - Fl.sailDays(g, f.at, b)).slice(0, 4), home = ports.filter((t) => t !== f.at).slice(0, 2); h += `<div class="gombok nyilt">${goals.map((t) => btn(`sail:${f.id}:${t}`, `${szo("Zár: {0}", esc(map.terr[t].n))}`, `${szo("{0} nap", Fl.sailDays(g, f.at, t))}`, false, "haboru")).join(``)}${home.map((t) => btn(`sail:${f.id}:${t}`, `${szo("Ide: {0}", esc(map.terr[t].n))}`, `${szo("{0} nap", Fl.sailDays(g, f.at, t))}`)).join(``)}${btn(`sailTo:${f.id}`, szo("Más hely a térképen"))}${btn(`go:${f.at}:0`, szo("Mutasd"))}${btn(`scrapF:${f.id}`, szo("Leszerelés"))}</div>`; }
  }
  if (!mine.length) h += `<p class="megj">${szo("Nincs flottád. {0}", ports.length ? szo("Építs kikötőt egy tengerparti városodban, aztán rendelj hajót.") : szo("Nincs tengerpartod. Ha szerzel egyet, építhetsz kikötőt."))}</p>`;
  const place = ports.find((t) => g.s.terr[t].port) ?? ports[0]; if (place !== undefined) h += `<div class="gombok">${btn(`go:${place}:1`, g.s.terr[place].port ? `${szo("Hajóépítés itt: {0}", esc(map.terr[place].n))}` : `${szo("Kikötő építése itt: {0}", esc(map.terr[place].n))}`, ``, false, "fo")}</div>`;
  return h + `<p class="megj">${szo("Az ellenség partjainál a flotta elzárja a kikötőt: ott kevesebb az adó, és az országnak minden drágább. Lövi a parti sereget, és segít a partraszállásban. Hajók nélkül a partra szálló sereg gyengébben harcol, ellenséges hajók pedig el is süllyeszthetik egy részét.")}</p>`;
}
function airHtml() {
  const mine = g.s.air.filter((w) => w.o === me()).sort((a, b) => b.f + b.b - a.f - a.b), foes = new Set(M.enemies(g, me())), fields = g.own[me()].filter((t) => g.s.terr[t].air); let h = `${CLOSE}<h2>${szo("Légierő")}</h2>${armTabs(2)}<p class="kie">${szo("{0} vadászgép · {1} bombázó", mine.reduce((n, w) => n + cnt(w.f), 0), mine.reduce((n, w) => n + cnt(w.b), 0))}</p>`;
  for (const w of mine) {
    const open = armOpen === "w" + w.at; h += `<button class="ln a" data-act="armOpen:w${w.at}" aria-expanded="${open}">${ic("fel")}<span><b>${where(w.at)}</b><small>${w.on >= 0 ? `${szo("Bombázza: {0}", where(w.on))}` : szo("Őrzi az eget")}</small></span><span class="jobb"><b>${szo("{0} vadász", cnt(w.f))}</b><small>${szo("{0} bombázó", cnt(w.b))}</small></span></button>`; if (!open) continue;
    const by = new Map(); if (w.b >= 0.5) for (const a of g.s.armies) if (foes.has(a.o) && foes.has(ownerOf(a.at)) && Fl.reach(g, w.at, a.at)) by.set(a.at, (by.get(a.at) || 0) + a.n); const goals = [...by].sort((a, b) => b[1] - a[1]).slice(0, 4), other = fields.filter((t) => t !== w.at).slice(0, 3);
    h += `<div class="gombok nyilt">${w.on >= 0 ? btn(`raid:${w.at}:-1`, szo("Visszahívás"), ``, false, "fo") : ``}${goals.map(([t, n]) => btn(`raid:${w.at}:${t}`, `${szo("Bombázás: {0}", esc(map.terr[t].n))}`, `${szo("sereg {0}, erőd {1}", men(n), g.s.terr[t].fort)}`, false, "haboru")).join(``)}${foes.size && w.b >= 0.5 ? btn(`raidTo:${w.at}`, szo("Más cél a térképen")) : ``}${other.map((t) => btn(`rebase:${w.at}:${t}`, `${szo("Áttelepítés: {0}", esc(map.terr[t].n))}`)).join(``)}${btn(`go:${w.at}:0`, szo("Mutasd"))}${btn(`scrapW:${w.at}`, szo("Leszerelés"))}</div>`;
  }
  if (!mine.length) h += `<p class="megj">${szo("Nincs repülőd. Építs repülőteret, aztán rendelj gépeket.")}</p>`;
  const place = fields[0] ?? g.own[me()][0]; h += `<div class="gombok">${btn(`go:${place}:1`, fields.length ? `${szo("Gépek rendelése itt: {0}", esc(map.terr[place].n))}` : `${szo("Repülőtér építése itt: {0}", esc(map.terr[place].n))}`, ``, false, "fo")}</div>`;
  return h + `<p class="megj">${szo("A vadászgépek maguktól védik a közeli területeket, a szövetségeseidét is. A bombázók csak sereget, erődöt, hajót, kikötőt és repülőteret támadnak, várost soha. Ha ugyanott vadászgép is van, elkíséri őket.")}</p>`;
}
function growth() {
  const own = g.own[me()], x = M.advise(g, me()), my = g.s.land[me()];
  let h = `${CLOSE}<h2>${szo("Fejlesztés")}</h2><p class="kie">${szo("{0} van a kincstárban", cash(my.money))}</p>`;
  if (x) h += `<div class="gombok">${btn(`advice:${x.t}:${x.k}`, `${szo("{0} építése itt: {1}", M.BUILD[x.k].hu, esc(map.terr[x.t].n))}`, `${szo("{0}, kb. {1} nap alatt térül meg", cash(x.money), x.days)}`, my.money < x.money, "fo")}</div>`;
  const row2 = (t) => { const s = g.s.terr[t], used = s.b.filter((n) => n).length, all = M.slots(g, t); return [all - used, `<button class="ln a" data-act="go:${t}:1">${ic("or")}<span><b>${esc(map.terr[t].n)}</b><small>${szo("{0} · erőd {1}", s.b.map((n, k) => (n ? `${M.BUILD[k].hu} ${n}` : ``)).filter(Boolean).join(", ") || szo("nincs épület"), s.fort)}</small></span><span class="jobb"><b>${used} / ${all}</b><small>${szo("hely")}</small></span></button>`]; };
  const rows = own.map(row2).sort((a, b) => b[0] - a[0]); put(h + rows.slice(0, 60).map((r) => r[1]).join(``) + (rows.length > 60 ? `<p class="megj">${szo("és még {0} terület", rows.length - 60)}</p>` : ``));
}
const relOf = (c) => Math.round(Pol.relation(g, me(), c)), relWord = (c) => { const r = relOf(c); return `${r <= -100 ? szo("háború") : r < -35 ? szo("ellenséges") : r < -5 ? szo("hűvös") : r < 20 ? szo("semleges") : r < 45 ? szo("jó") : szo("baráti")} (${r > 0 ? "+" : r < 0 ? "−" : ``}${Math.abs(r)})`; };
function diplomacy() {
  const my = g.s.land[me()], foes = M.enemies(g, me()), allies = [...g.ally[me()]], next = [...M.neighbours(g, me())].filter((c) => !foes.includes(c) && !allies.includes(c) && g.own[c].length), rank = (c) => (M.claim(g, me(), c) ? 0 : 1);
  const line = (c, text, b = ``, cls = ``) => `<div class="ln k">${flagImg(c)}<button class="szoveg" data-act="with:${c}"><b>${esc(nameOf(c))}</b><small class="${cls}">${text}</small></button>${b}</div>`;
  let h = `${CLOSE}<h2>${szo("Diplomácia")}</h2><p class="kie">${szo("{0} pont. Koppints egy országra: ajándék, szövetség, embargó, béke. A távoliakat a térképen találod.", n0(my.dip))}</p>`;
  if (g.s.proposal) h += `<p class="cim">${szo("Ajánlat")}</p>` + line(g.s.proposal.from, g.s.proposal.k === "ally" ? szo("szövetséget ajánl") : szo("megnemtámadást ajánl"), btn(`pact:${g.s.proposal.from}:${g.s.proposal.k}`, szo("Elfogadom"), ``, false, "fo"));
  if (foes.length) h += `<p class="cim">${szo("Háborúban")}</p>` + foes.filter((c) => g.own[c].length).map((c) => line(c, `${szo("serege {0}", men(M.stats(g, c).army))}`, btn(`with:${c}`, szo("Béke")), "le")).join(``);
  if (allies.length) h += `<p class="cim">${szo("Szövetségeseid")}</p>` + allies.map((c) => line(c, `${szo("serege {0}{1}", men(M.stats(g, c).army), M.enemies(g, c).length ? szo(", háborúban áll") : ``)}`)).join(``);
  h += `<p class="cim">${szo("Szomszédok")}</p>` + next.sort((a, b) => rank(a) - rank(b) || nameOf(a).localeCompare(nameOf(b), "hu")).slice(0, 40).map((c) => { const k = M.claim(g, me(), c), tr = M.truceLeft(g, me(), c), p = Pol.pact(g, me(), c); return line(c, p ? `${szo("megnemtámadás még {0} napig", p.till - g.s.day)}` : tr ? `${szo("fegyverszünet még {0} napig", tr)}` : k && k.left > 0 ? `${szo("az indoklás kész {0} nap múlva", k.left)}` : `${szo("viszony: {0}", relWord(c))}`, tr || p || (k && k.left > 0) ? `` : k ? btn(`war:${c}`, szo("Hadüzenet"), ``, false, "haboru") : btn(`justify:${c}`, szo("Indoklás"), ``, my.dip < Pol.claimCost(g, me()))); }).join(``);
  const mine = g.s.deals.filter((d) => d.a === me() || d.b === me()), other = (d) => (d.a === me() ? d.b : d.a);
  h += `<p class="cim">${szo("Kereskedelmi szerződések ({0} / {1})", mine.length, M.RULES.maxDeals)}</p>` + (mine.map((d) => line(other(d), `${szo("napi csere {0} M", dec(d.vol))}`, btn(`undeal:${other(d)}`, szo("Felmondás")))).join(``) || `<p class="megj">${szo("Még nincs szerződésed.")}</p>`);
  h += `<p class="megj">${szo("Egy szerződés {0} pont. Díj nélkül cseréltek árut, 2%-kal több az adó, nő az elégedettség, és hajók vagy teherautók járnak köztetek.", M.RULES.dealCost)}</p>`;
  const free = mine.length < M.RULES.maxDeals ? M.partners(g, me()).filter((c) => [null, "dealDip"].includes(M.dealWhy(g, me(), c))).slice(0, 8) : [];
  if (free.length) h += `<p class="cim">${szo("Szívesen kereskednének veled")}</p>` + free.map((c) => line(c, `${szo("{0} terület", g.own[c].length)}`, btn(`deal:${c}`, szo("Szerződés"), ``, my.dip < M.RULES.dealCost))).join(``);
  put(h);
}
// ---------- one country: everything that can be done with it
let withC = 0, relOpen = false;
const REL = { past: szo("Közös múlt, ajándékok"), deal: szo("Kereskedelmi szerződés"), pact: szo("Szövetség vagy megnemtámadás"), embargo: szo("Embargó"), trust: szo("Megingott bizalom"), foe: szo("Közös ellenség") };
const PEACE = { status: [szo("Mindenki megtartja, amit elfoglalt"), () => ``], tribute: [szo("Ők fizetnek hadisarcot"), (c) => cash(Pol.tribute(g, c))], land: [szo("Átadnak egy területet"), (c) => { const t = Pol.landFor(g, me(), c); return t < 0 ? szo("nincs átadható terület") : esc(map.terr[t].n); }], pay: [szo("Én fizetek nekik"), () => cash(Pol.payFor(g, me()))], back: [szo("Visszaadom, amit elvettem"), (c) => Pol.taken(g, me(), c).map((t) => esc(map.terr[t].n)).join(", ") || szo("nincs mit visszaadni")] };
function withHtml() {
  const c = withC, my = g.s.land[me()]; if (!g.own[c].length) return `${CLOSE}<h2>${esc(nameOf(c))}</h2><p class="megj">${szo("Ez az ország már nincs a térképen.")}</p>${btn("win:dip", szo("Vissza a diplomáciához"), ``, false, "vissza")}`;
  const L = g.s.land[c], st = M.stats(g, c), war = M.atWar(g, me(), c), r = relOf(c), foes = M.enemies(g, c), p = Pol.pact(g, me(), c), names = (l) => l.slice(0, 4).map((x) => esc(nameOf(x))).join(", ") + (l.length > 4 ? "…" : ``), t0 = g.own[c].find((t) => map.terr[t].cap) ?? g.own[c][0];
  let h = `${CLOSE}<h2>${flagImg(c)}${esc(nameOf(c))}</h2><button class="viszony" data-act="rel" aria-expanded="${relOpen}"><span>${szo("Viszony:")} <b>${relWord(c)}</b></span><i><u style="left:${(r + 100) / 2}%"></u></i></button>`;
  if (relOpen) { const parts = Object.entries(Pol.relParts(g, me(), c)).filter(([, v]) => Math.abs(v) >= 0.5); h += parts.map(([k, v]) => row(REL[k], `<span class="${v < 0 ? "le" : "fel"}">${v < 0 ? "−" : "+"}${Math.round(Math.abs(v))}</span>`)).join(``) || `<p class="megj">${szo("Még semmi sem történt köztetek.")}</p>`; }
  h += row(szo("Sereg"), `${szo("{0} (a tiéd {1})", men(st.army), men(M.stats(g, me()).army))}`) + row(szo("Kormányforma"), Pol.GOV[L.gov].hu); if (g.ally[c].size) h += row(szo("Szövetségesei"), names([...g.ally[c]])); if (foes.length) h += row(szo("Háborúban vele"), `<span class="le">${names(foes)}</span>`);
  if (war) {
    const pr = Pol.pressure(g, me(), c); h += `<p class="cim">${szo("Béketárgyalás")}</p><p class="tanacs">${pr > 50 ? szo("Nagy fölényben vagy, sokat kérhetsz.") : pr > 20 ? szo("Jobban állsz náluk.") : pr > -20 ? szo("Kiegyenlített a háború.") : szo("Most ők állnak jobban.")}${g.s.day - g.s.wars[Object.keys(g.s.wars).find((k) => { const [x, y] = k.split("-").map(Number); return (x === c && y === me()) || (x === me() && y === c); })].day < 20 ? ` ${szo("Az első 20 napban még nem akarnak alkudni.")}` : ``}</p>`;
    h += Pol.TERMS.map((k) => { const ok = Pol.accepts(g, c, me(), k), sub = PEACE[k][1](c); return `<button class="ln cs" data-act="peace:${c}:${k}" ${ok ? `` : "disabled"}><span><b>${PEACE[k][0]}</b><small>${sub}</small></span><span class="jobb"><b class="${ok ? "fel" : "le"}">${ok ? szo("Elfogadnák") : szo("Most nem")}</b></span></button>`; }).join(``);
    const help = [...g.ally[me()]].filter((x) => !M.atWar(g, x, c)); if (help.length) h += `<p class="cim">${szo("Szövetséges hívása (20 pont)")}</p><div class="gombok">` + help.map((x) => btn(`call:${x}:${c}`, `${flagImg(x)}${esc(nameOf(x))}`, ``, my.dip < 20)).join(``) + "</div>";
  } else {
    const need = (k) => `${szo("viszony kell: +{0}", Pol.pactNeed(g, me(), c, k))}`, pb = (k, name, cost) => { const why = Pol.pactWhy(g, me(), c, k); return btn(`pact:${c}:${k}`, name, why === "relLow" ? need(k) : why && why !== "pactDip" ? (WHY[why] || ``).replace(/[.。]$/, ``) : `${szo("{0} pont", cost)}`, !!why); };
    h += `<p class="cim">${szo("Szerződések")}</p><div class="gombok">` + (p ? btn(`unpact:${c}`, p.k === "ally" ? szo("Szövetség felmondása") : szo("Megnemtámadás felmondása"), p.till ? `${szo("még {0} nap", p.till - g.s.day)}` : ``) : pb("nap", szo("Megnemtámadás"), Pol.POL.napCost)); if (!p || p.k !== "ally") h += pb("ally", szo("Szövetség"), Pol.POL.allyCost);
    const dw = M.dealWhy(g, me(), c); h += (dw === "hasDeal" ? btn(`undeal:${c}`, szo("Kereskedelem felmondása")) : btn(`deal:${c}`, szo("Kereskedelem"), dw && dw !== "dealDip" ? (WHY[dw] || ``).replace(/[.。]$/, ``) : `${szo("{0} pont", M.RULES.dealCost)}`, !!dw)) + "</div>";
    if (!p || p.k !== "ally") h += `<p class="megj">${szo("A szövetségesek segítenek, ha valamelyiküket megtámadják, és átengedik egymás seregét. Aki nem segít, elveszíti a szövetségesét.")}</p>`;
    h += `<p class="cim">${szo("Ajándék")}</p><div class="gombok">` + [5, 15, 30].map((q) => { const sum = Math.max(1, Math.round(st.gross * q)); return btn(`gift:${c}:${sum}`, cash(sum), `${szo("viszony +{0}", Math.round(Pol.giftWorth(g, me(), c, sum)))}`, my.money < sum); }).join(``) + "</div>" + (Pol.given(g, me(), c) > M.stats(g, c).gross * 3 ? `<p class="megj">${szo("Nemrég kaptak tőled ajándékot, ezért most kevesebbet ér. Egy hónap múlva megint jobban örülnek.")}</p>` : ``);
    const aid = Pol.aidFor(g, me(), c), em = Pol.embargo(g, me(), c); h += `<div class="gombok">${btn(`aid:${c}`, szo("Segély"), typeof aid === "string" ? WHY[aid].replace(/[.。]$/, ``) : `${szo("{0} {1}, viszony +{2}", dec(aid.n), M.GOODS[aid.k].hu.toLowerCase(), Math.round(aid.worth))}`, typeof aid === "string")}${btn(`embargo:${c}`, em ? szo("Embargó feloldása") : szo("Embargó"), em ? `` : szo("10 pont, drágul nekik minden"), !em && (my.dip < 10 || (p && p.k === "ally")))}</div>`;
  }
  return h + `<div class="gombok">${btn(`go:${t0}:1`, szo("Mutasd a térképen"))}${btn("win:dip", szo("Vissza"))}</div>`;
}
// ---------- politics at home
const tabs = (n) => `<div class="fulek harom" role="group" aria-label="${szo("Ország")}">${[szo("orszag:Gazdaság"), szo("politika:Politika"), szo("cegek:Tőzsde")].map((x, i) => { const [w, name] = x.split(":"); return `<button data-act="win:${w}" aria-pressed="${i === n}">${name}</button>`; }).join(``)}</div>`;
const promiseText = () => { const L = g.s.land[me()], p = L.promise && Pol.PROMISES.find((x) => x.id === L.promise.k); return p ? `${szo("Ígéreted: {0}. {1}", p.hu.toLowerCase(), p.id === "build" ? (Pol.promiseLeft(g, me()) ? `${szo("Még {0} szintet kell építened.", Pol.promiseLeft(g, me()))}` : szo("Már teljesítetted.")) : p.txt + ".")}` : ``; };
function politicsHtml() {
  const L = g.s.land[me()], wait = Pol.POL.govDays - (g.s.day - L.govDay); let h = `${CLOSE}<h2>${szo("Politika")}</h2>${tabs(1)}<p class="kie">${szo("{0} diplomácia · elégedettség {1}", n0(L.dip), Math.round(L.happy))}</p>`;
  if (!L.gov) { h += `<p class="cim">${szo("Választás")}</p><p class="tanacs ${L.happy < 45 ? "le" : ``}">${szo("{0} nap múlva lesz választás. {1}", L.vote - g.s.day, L.happy < 45 ? szo("Most elveszítenéd: 45 elégedettség kell hozzá.") : szo("Most megnyernéd."))}</p>`; if (L.promise) h += `<p class="megj">${promiseText()}</p>`; if (L.choose) h += `<p class="megj">${szo("Tehetsz egy ígéretet. Ha betartod, +12 bizalom és 25 diplomácia, ha megszeged, −15 bizalom.")}</p>` + Pol.PROMISES.map((x) => `<button class="ln cs" data-act="promise:${x.id}"><span><b>${x.hu}</b><small>${x.txt}</small></span><span class="jobb"><b>${szo("Ígérem")}</b></span></button>`).join(``); }
  h += `<p class="cim">${szo("Törvények ({0} / {1}, egy új {2} pont)", L.laws.length, Pol.POL.maxLaws, Pol.POL.lawCost)}</p>` + Pol.LAWS.map((x) => { const on = Pol.has(L, x.id); return `<button class="ln cs" data-act="law:${x.id}" aria-pressed="${on}" ${!on && (L.laws.length >= Pol.POL.maxLaws || L.dip < Pol.POL.lawCost) ? "disabled" : ``}><span><b>${x.hu}</b><small>${x.txt}${x.cost ? `${szo(", az adó {0}%-ába kerül", Math.round(x.cost * 100))}` : ``}</small></span><span class="jobb"><b>${on ? szo("Él") : szo("Bevezetem")}</b></span></button>`; }).join(``);
  h += `<p class="cim">${szo("Kormányforma ({0} pont, és egy időre csökken a bizalom)", Pol.POL.govCost)}</p>` + Pol.GOV.map((x, k) => `<button class="ln cs" data-act="gov:${k}" aria-pressed="${k === L.gov}" ${k !== L.gov && (wait > 0 || L.dip < Pol.POL.govCost) ? "disabled" : ``}><span><b>${x.hu}</b><small>${x.txt}</small></span><span class="jobb"><b>${k === L.gov ? szo("Most ez van") : szo("Váltok")}</b></span></button>`).join(``) + (wait > 0 ? `<p class="megj">${szo("Legközelebb {0} nap múlva válthatsz.", wait)}</p>` : ``);
  return h;
}
// ---------- colours and flags: any country can be repainted, kept in this browser only
let lookAt = 0;
const COLOURS = ["#c8313a", "#ffffff", "#2f7d4f", "#1f4fa3", "#f2c230", "#1b1f2a", "#e8802e", "#7a4bb5", "#49b3d9", "#e58fb4"];
const design = (c) => ((look.f[map.countries[c].id] ||= {}).spec ||= { p: "v3", c: ["#1f4fa3", "#ffffff", "#c8313a"], e: ``, ec: "#f2c230" });
function keep() { try { localStorage.setItem(LOOK, JSON.stringify(look)); return true; } catch { toast(szo("Nem fért el a böngésző tárában, csak most látszik."), "rossz"); return false; } }
function repaint(c) { const id = map.countries[c].id; HUE[c] = look.c[id] ? toLinear(look.c[id]) : BASE[c]; flags.delete(c); flag(c); rebuild(); built = ``; cities(); $("ki").innerHTML = `${flagImg(me())}<b>${esc(nameOf(me()))}</b>`; keep(); }
const picker = (key, v, label) => `<label class="szinv" title="${label}"><input type="color" data-szin="${key}" value="${v}" aria-label="${label}"></label>`;
function lookHtml() {
  const c = lookAt, id = map.countries[c].id, own = look.f[id], f = own?.src ? own.spec : null, now = toHex(HUE[c]);
  let h = `${CLOSE}<h2>${szo("Szín és zászló")}</h2><div class="elo"><img id="elozaszlo" src="${flagSrc(c)}" alt="${szo("A zászló")}"><div><b>${esc(nameOf(c))}</b><div class="gombok"><button data-act="flagFile">${szo("Saját kép")}</button>${own?.src || look.c[id] ? btn("lookOrig", szo("Eredeti")) : ``}</div></div></div><p class="megj">${szo("A saját kép ezen a gépen marad, nem töltjük fel sehová.")}</p>`;
  h += `<p class="cim">${szo("Az ország színe")}</p><div class="szinek">${SWATCHES.map((s) => `<button data-act="colour:${s.slice(1)}" style="background:${s}" aria-label="${szo("Szín {0}", s)}" aria-pressed="${look.c[id] === s}"></button>`).join(``)}${picker("orszag", now, szo("Bármilyen szín"))}</div>`;
  h += `<p class="cim">${szo("Zászlóminta")}</p><div class="mintak">${PATTERNS.map(([p, n]) => `<button data-act="pattern:${p}" title="${n}" aria-label="${n}" aria-pressed="${f?.p === p}"><canvas data-minta="${p}" width="96" height="64"></canvas></button>`).join(``)}</div>`;
  if (f) { h += `<p class="cim">${szo("A minta színei")}</p>${f.c.map((v, i) => `<div class="szinek sor2"><span>${i + 1}.</span>${COLOURS.map((s) => `<button data-act="fcol:${i}:${s.slice(1)}" style="background:${s}" aria-label="${szo("Szín {0}", s)}" aria-pressed="${v === s}"></button>`).join(``)}${picker(i, v, `${szo("{0}. szín", i + 1)}`)}</div>`).join(``)}`;
    h += `<p class="cim">${szo("Jelkép")}</p><div class="mintak">${EMBLEMS.map(([e, n]) => `<button data-act="emblem:${e}" title="${n}" aria-label="${n}" aria-pressed="${f.e === e}"><canvas data-jel="${e}" width="96" height="64"></canvas></button>`).join(``)}</div>`; if (f.e) h += `<div class="szinek sor2"><span>${szo("Jel")}</span>${COLOURS.map((s) => `<button data-act="ecol:${s.slice(1)}" style="background:${s}" aria-label="${szo("Szín {0}", s)}" aria-pressed="${f.ec === s}"></button>`).join(``)}${picker("jel", f.ec, szo("A jelkép színe"))}</div>`; }
  return h;
}
function lookWin() { const old = shown; put(lookHtml()); if (shown !== old) { const f = look.f[map.countries[lookAt].id]?.spec || { c: ["#1f4fa3", "#ffffff", "#c8313a"], ec: "#f2c230" }; for (const q of $("lap").querySelectorAll("canvas")) drawFlag(q.getContext("2d"), 96, 64, q.dataset.minta ? { p: q.dataset.minta, c: f.c, e: `` } : { p: "sima", c: ["#24375a"], e: q.dataset.jel, ec: "#e8f0ff" }); } }
function setDesign(c, change) { const f = design(c); change(f); look.f[map.countries[c].id].src = flagUrl(f); repaint(c); }
$("lap").addEventListener("input", (e) => { const k = e.target.dataset?.szin; if (k === undefined) return; const v = e.target.value; if (k === "orszag") { look.c[map.countries[lookAt].id] = v; repaint(lookAt); } else setDesign(lookAt, (f) => { if (k === "jel") f.ec = v; else f.c[+k] = v; }); $("elozaszlo").src = flagSrc(lookAt); shown = lookHtml(); }); // the open colour picker must stay, so the window is not redrawn
$("lap").addEventListener("change", (e) => { if (e.target.dataset?.szin !== undefined) { shown = ``; panel(); } });
$("kep").onchange = async () => { const file = $("kep").files[0], c = lookAt; $("kep").value = ``; if (!file) return; try { const src = await flagFromFile(file); look.f[map.countries[c].id] = { src }; repaint(c); toast(szo("Kész, ez az új zászló."), "jo"); } catch { toast(szo("Ezt a képet nem sikerült megnyitni."), "rossz"); } shown = ``; panel(); };

// ---------- cheats: a secret combination opens them
const CODE = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"]; let typed = [], taps = [], secret = localStorage.getItem("dominium-2060-titok") === "1";
function openSecret() { if (!g || choosing || $("ablak").open) return; if (!secret) { secret = true; try { localStorage.setItem("dominium-2060-titok", "1"); } catch { /* fine */ } toast(szo("Megtaláltad a titkos ajtót! A menüből is nyílik."), "jo"); } setWalk(false); setOrder(null); win = "csalas"; more = false; panel(); }
addEventListener("keydown", (e) => { typed = [...typed, e.key.length === 1 ? e.key.toLowerCase() : e.key].slice(-CODE.length); if (typed.join() === CODE.join()) { typed = []; openSecret(); } });
$("datum").onclick = () => { const t = performance.now(); taps = [...taps.filter((x) => t - x < 3000), t]; if (taps.length >= 7) { taps = []; openSecret(); } };
function cheats() { put(`${CLOSE}<h2>${szo("Csalókódok")}</h2><p class="kie">${g.s.cheated ? szo("Ebben a játékban már csaltál.") : szo("Csak a móka kedvéért.")}</p>${M.CHEATS.map((x) => { const on = M.cheat(g, me(), x.id); return `<button class="ln cs" data-act="cheat:${x.id}" ${x.once ? `` : `aria-pressed="${on}"`}><span><b>${x.hu}</b><small>${x.txt}</small></span><span class="jobb"><b>${x.once ? szo("Kérem") : on ? szo("Be") : szo("Ki")}</b></span></button>`; }).join(``)}`); }
const WIN = { kinezet: lookWin, csalas: cheats, orszag: () => put(economy()), kolcson: () => put(loans()), politika: () => put(politicsHtml()), cegek: () => put(marketHtml()), ceg: () => put(firmHtml()), alapit: () => put(foundHtml()), flotta: () => put(fleetHtml()), legiero: () => put(airHtml()), vele: () => put(withHtml()), sereg: armies, fejl: growth, dip: diplomacy };
document.querySelectorAll("[data-win]").forEach((b) => { b.onclick = () => { if (!g || choosing) return; setOrder(null); win = win === b.dataset.win ? `` : b.dataset.win; more = false; $("lap").scrollTop = 0; panel(); }; });
let listing = false;

function panel() {
  if (choosing) return choosePanel(); if (g && !g.own[me()].length) return put(``); // the country is gone
  if (win) return WIN[win]();
  if (sel < 0) return put(``);
  if (!more) return card();
  const t = map.terr[sel], s = g.s.terr[sel], c = s.o, own = c === me(), st = M.stats(g, c), my = g.s.land[me()];
  let h = `${CLOSE}<h2>${esc(t.n)}</h2><p class="kie">${flagImg(c)}${esc(nameOf(c))}${t.cap && c === t.o ? szo(", főváros") : c !== t.o ? `${szo(", eredetileg {0}", esc(nameOf(t.o)))}` : ``}</p>`;
  const units = g.s.armies.filter((a) => a.o === me() && a.at === sel);
  if (own) {
    h += row(szo("Lakosság"), people(t.pop)) + row(szo("Bevétel"), `${szo("{0} M / nap", nf.format(Math.round(M.income(g, sel) * 10) / 10))}`) + row(szo("Erőd"), `${s.fort} / ${M.RULES.maxFort}`) + row(szo("Elfoglalása"), `${szo("{0} nap, ha üres", M.occupyDays(s))}`) + row(szo("Adottság"), M.GOODS.slice(0, 3).map((x, k) => `${x.hu.toLowerCase()} ${stars(g.gift[sel][k])}`).join("<br>"));
    if (s.calm > 0) h += row(szo("Nyugtalan"), `${szo("még {0} nap", s.calm)}`);
  } else {
    h += row(szo("Lakosság"), people(t.pop)) + row(szo("Erőd"), `${s.fort} / ${M.RULES.maxFort}`) + row(szo("Az ország serege"), men(st.army)) + row(szo("Területei"), st.count);
  }
  if (units.length) {
    const n = units.reduce((x, a) => x + a.n, 0), go = units.filter((a) => a.path.length);
    h += `<p class="cim">${szo("Sereged itt: {0}", men(n))}</p>`;
    if (go.length) h += `<p class="megj">${szo("Úton ide: {0}", esc(map.terr[go[0].path.at(-1)].n))}</p>`;
    h += `<div class="gombok">${btn("send", szo("Küldés"), szo("az egész"), false, "fo")}${btn("half", szo("Küldés"), szo("a fele"), n < 2)}${go.length ? btn("stop", szo("Állj")) : ``}</div>`;
    if (own) h += `<p class="cim">${szo("Leszerelés (havonta {0} M zsoldba kerülnek)", dec(n * M.RULES.upkeep * 30))}</p><div class="gombok">${btn("disband:0.25", szo("Negyede"), men(n / 4))}${btn("disband:0.5", szo("Fele"), men(n / 2))}${btn("disband:1", szo("Mind"), men(n))}</div><p class="megj">${szo("Az emberek hazamennek, és később újra besorozhatók.")}</p>`;
  }
  if (own) {
    const max = Math.floor(Math.min(my.men, my.money / Math.max(1e-6, M.menPrice(g, me())))), wait = g.s.recruits.filter((r) => r.o === me() && r.t === sel);
    h += `<p class="cim">${szo("Toborzás ({0} nap)", M.RULES.recruitDays)}</p><div class="gombok">`;
    for (const n of [...new Set([1, 5, 20, max])].filter((n) => n >= 1 && (n <= max || n === 1)).sort((a, b) => a - b)) h += btn(`rec:${n}`, `+${men(n)}`, cash(n * M.menPrice(g, me())), max < n || s.by >= 0);
    h += "</div>"; if (wait.length) h += `<p class="megj">${szo("Kiképzés alatt: {0}, az első {1} nap múlva áll be.", men(wait.reduce((x, r) => x + r.n, 0)), wait[0].left)}</p>`;
    h += basesHtml(sel);
    const used = s.b.filter((n) => n).length, all = M.slots(g, sel), fp = M.price(g, sel, "fort");
    h += `<p class="cim">${szo("Építés ({0} / {1} hely foglalt{2})", used, all, used >= all && used < M.maxSlots(g, sel) ? szo(", új hely nyitható") : ``)}</p><div class="gombok epit">${btn("fort", `${szo("Erőd {0}", s.fort)}`, s.fort < 5 ? cash(fp.money) : szo("kész"), s.fort >= 5 || my.money < fp.money)}`;
    M.BUILD.forEach((x, k) => { if (!s.b[k] && used >= M.maxSlots(g, sel)) return; const c1 = M.price(g, sel, k), p = M.profit(g, sel, k), top5 = s.b[k] >= M.RULES.maxLevel; h += btn(`build:${k}`, `${x.hu} ${s.b[k] || (used >= all ? szo("új helyre") : ``)}`, top5 ? szo("kész") : `${szo("{0}, {1}{2} / nap", cash(c1.money), p >= 0 ? "+" : "−", dec(Math.abs(p)))}`, top5 || my.money < c1.money); });
    h += "</div>";
    if (used) h += razing === sel ? `<p class="megj">${szo("Mit bontasz le? A pénzt nem kapod vissza.")}</p><div class="gombok">${s.b.map((n, k) => (n ? btn(`raze:${k}`, `${szo("{0} bontása", M.BUILD[k].hu)}`) : ``)).join(``)}${btn("razeNo", szo("Mégse"))}</div>` : `<div class="gombok">${btn("razeAsk", szo("Bontás"))}</div>`;
      } else {
    const k = M.claim(g, me(), c), tr = M.truceLeft(g, me(), c), near = M.neighbours(g, me()).has(c);
    h += '<div class="gombok">';
    h += btn(`with:${c}`, M.atWar(g, me(), c) ? szo("Béketárgyalás") : szo("Diplomácia vele"), `${szo("a viszony: {0}", relWord(c))}`, false, "fo"); if (M.atWar(g, me(), c)) { /* the terms are in that window */ } else if (Pol.pact(g, me(), c)) h += `<p class="megj">${Pol.allied(g, me(), c) ? szo("Szövetségesek vagytok.") : szo("Megnemtámadási szerződés van köztetek.")}</p>`;
    else if (tr) h += `<p class="megj">${szo("Fegyverszünet van köztetek, még {0} napig.", tr)}</p>`;
    else if (k && k.left > 0 && !M.cheat(g, me(), "any")) h += `<p class="megj">${szo("Készül a háború indoklása, még {0} nap.", k.left)}</p>`;
    else if (k || M.cheat(g, me(), "any")) h += btn("war", szo("Hadüzenet"), `${szo("serege: {0}, a tiéd: {1}", men(st.army), men(M.stats(g, me()).army))}`, false, "haboru");
    else if (near) h += btn("justify", szo("Háború indoklása"), `${szo("{0} diplomácia, {1} nap", Pol.claimCost(g, me()), M.RULES.justifyDays)}`, my.dip < Pol.claimCost(g, me()));
    else h += `<p class="megj">${szo("Túl messze van: csak szomszéddal vagy tengeren elérhető országgal kezdhetsz háborút.")}</p>`;
    const dw = M.dealWhy(g, me(), c); if (!dw || dw === "dealDip") h += btn(`deal:${c}`, szo("Kereskedelmi szerződés"), `${szo("{0} diplomácia", M.RULES.dealCost)}`, !!dw); else if (dw === "hasDeal") h += btn(`undeal:${c}`, szo("Szerződés felmondása"));
    h += "</div>";
  }
  const firms = Ex.inTown(g, sel); if (firms.length || own || M.deal(g, me(), c)) h += `<p class="cim">${szo("Cégek a városban")}</p>${firms.map(firmRow).join(``)}${firms.length < Ex.EX.perTown && (own || M.deal(g, me(), c)) ? `<div class="gombok">${btn(`foundAt:${sel}`, szo("Cég alapítása itt"))}</div>` : ``}`;
  put(h + `<div class="gombok">${btn(`look:${c}`, szo("Szín és zászló"))}</div>`);
}
const dec = (x) => nf.format(Math.abs(x) < 10 ? Math.round(x * 100) / 100 : Math.round(x)), stars = (n) => `<span class="csillag" role="img" aria-label="${szo("{0} a 3-ból", n)}">${"★".repeat(n)}<i>${"★".repeat(3 - n)}</i></span>`;
const signed = (x) => `${x < 0 ? "−" : "+"}${dec(Math.abs(x))}`;
const MOOD = { tax: szo("Adó"), food: szo("Élelem"), energy: szo("Energia"), war: szo("Háború"), peace: szo("Béke"), deals: szo("Szerződések"), rough: szo("Nyugtalan területek"), gov: szo("Kormányforma"), laws: szo("Törvények"), vote: szo("Bizalom a vezetésben") };
let moodOpen = false, goodOpen = -1;
function expand(k) { // the best places to make more of one thing
  const my = g.s.land[me()], list = g.own[me()].map((t) => { const s = g.s.terr[t], used = s.b.filter((n) => n).length; if (s.b[k] >= M.RULES.maxLevel || s.by >= 0 || (!s.b[k] && used >= M.maxSlots(g, t))) return null; const p = M.price(g, t, k), n = M.output(g, t, k); return { t, p, n, v: n / p.money, s, fresh: !s.b[k] && used >= M.slots(g, t) }; }).filter(Boolean).sort((a, b) => b.v - a.v).slice(0, 4);
  return `<div class="gombok">${list.map((x) => btn(`advice:${x.t}:${k}`, `${szo("{0} itt: {1}", M.BUILD[k].hu, esc(map.terr[x.t].n))}`, `${szo("+{0} naponta, {1}{2}", dec(x.n), cash(x.p.money), x.fresh ? szo(", új hellyel") : x.s.b[k] ? `${szo(", {0}. szint", x.s.b[k] + 1)}` : ``)}`, my.money < x.p.money || x.p.scarce)).join(``) || `<p class="megj">${szo("Minden helyed a legmagasabb szinten van.")}</p>`}</div>`;
}
/** The one thing worth telling now: [text, button, bad]. */
function trouble(b) {
  const L = g.s.land[me()], m = M.mood(g, me()), st = M.stats(g, me()), gap = M.GOODS.map((q, k) => [(Math.max(0, b.need[k] - b.made[k]) * g.s.market.price[k]) / 1000, k]).sort((p, q) => q[0] - p[0])[0], x = (gap[0] > 0.005 && M.advise(g, me(), Infinity, gap[1])) || M.advise(g, me()), build = x ? btn(`advice:${x.t}:${x.k}`, `${szo("{0} építése itt: {1}", M.BUILD[x.k].hu, esc(map.terr[x.t].n))}`, `${szo("{0}, kb. {1} nap alatt térül meg", cash(x.money), x.days)}`, L.money < x.money, "fo") : ``;
  const other = x && gap[0] > 0.005 && x.k !== gap[1] ? ` ${szo("{0} most nem építhető úgy, hogy megtérüljön. Ez hozza a legtöbbet:", M.BUILD[gap[1]].hu)}` : ``;
  if (g.s.loans.some((l) => l.to === me() && l.late > 0)) return [`${szo("Elmaradtál a törlesztéssel. {0} nap késés után csődbe mész.", M.RULES.lateDays)}`, btn("win:kolcson", szo("Kölcsönök"), ``, false, "fo"), 1];
  if (L.happy < 40 || m.goal < 35) { const bad = Object.entries(m.parts).sort((p, q) => p[1] - q[1])[0][0]; return [`${szo("Elégedetlen a nép, a fő ok: {0}. Emiatt kevesebb az adó és az újonc.", MOOD[bad].toLowerCase())}`, bad === "tax" ? btn(`tax:${M.RULES.tax}`, `${szo("Adó {0}%-ra", M.RULES.tax)}`, ``, false, "fo") : build, 1]; }
  if (-st.debt > st.gross * 0.3) return [szo("A törlesztés elviszi a bevételed több mint 30%-át."), btn("win:kolcson", szo("Kölcsönök"), ``, false, "fo"), 1];
  const out = M.GOODS.filter((q, k) => L.short[k] > 0.02).map((q) => q.hu.toLowerCase()), cost = gap;
  return out.length ? [`${szo("Nem jut elég: {0}.{1}", out.join(", "), L.short[0] > 0.02 || L.short[1] > 0.02 ? ` ${szo("Emiatt kevesebb az adó.")}` : ``)}${other}`, build, 1] : [cost[0] > 0.005 ? `${szo("A legdrágább hiány: {0}, naponta {1} M.", M.GOODS[cost[1]].hu.toLowerCase(), dec(cost[0]))}${other}` : szo("Mindenből termelsz eleget."), build, 0];
}
const taxText = () => { const L = g.s.land[me()], goal = M.mood(g, me()).goal, d = goal - L.happy; return `${szo("Naponta {0} M adó. {1}", dec(M.stats(g, me()).gross), Math.abs(d) < 1.5 ? szo("Az elégedettség nem változik.") : `${szo("Az elégedettség {0} felé {1}.", Math.round(goal), d > 0 ? szo("nő") : szo("csökken"))}`)}`; };
function economy() {
  const L = g.s.land[me()], m = g.s.market, b = M.balance(g, me()), st = M.stats(g, me()), debt = M.owed(g, me()); b.need[0] += st.army * M.ARMY_FOOD; const tip = trouble(b), mood = M.mood(g, me());
  let h = `${CLOSE}<h2>${szo("Gazdaság")}</h2>${tabs(0)}<div class="ado"><label for="ado">${szo("Adó")} <b id="adoszam">${L.tax}%</b></label><button class="jelveny ${L.happy < 40 ? "le" : ``}" data-act="mood" aria-expanded="${moodOpen}">${szo("Elégedettség {0}", Math.round(L.happy))}</button><input id="ado" type="range" min="0" max="${M.RULES.maxTax}" step="1" value="${L.tax}" data-csuszka="ado"></div><p class="megj" id="adohatas">${taxText()}</p>`;
  if (moodOpen) h += `<p class="cim">${szo("Mi hat az elégedettségre? (alap: 55)")}</p>` + Object.entries(mood.parts).filter(([, v]) => Math.abs(v) >= 0.5).map(([k, v]) => row(MOOD[k], `<span class="${v < 0 ? "le" : "fel"}">${v < 0 ? "−" : "+"}${Math.round(Math.abs(v))}</span>`)).join(``) + `<p class="megj">${szo("60 fölött mindenki fizet és jön katonának. 20 alatt felkelések lehetnek.")}</p>`;
  h += `<p class="tanacs ${tip[2] ? "le" : ``}">${tip[0]}</p><div class="gombok">${btn("win:kolcson", szo("Kölcsön"), debt ? `${szo("tartozás: {0}", cash(debt))}` : `${szo("minősítés: {0}", M.rating(g, me()))}`)}${tip[1]}</div>`;
  h += `<table class="aruk"><thead><tr><th>${szo("Áru")}</th><th>${szo("Napi")}</th><th>${szo("Készlet")}</th><th>${szo("Ár, ezer")}</th></tr></thead><tbody>`;
  M.GOODS.forEach((q, k) => { const d = b.made[k] - b.need[k], p = m.price[k] / q.price; const open = goodOpen === k; h += `<tr data-act="good:${k}" class="${open ? "nyit" : ``}"><td><button class="arugomb" data-act="good:${k}" aria-expanded="${open}" aria-label="${szo("{0} bővítése", q.hu)}"></button>${ic("aru" + k)}<b>${q.hu}</b><small>${szo("termel {0}, fogy {1}", dec(b.made[k]), dec(b.need[k]))}</small></td><td class="${d < 0 ? "le" : "fel"}">${signed(d)}</td><td>${dec(L.stock[k])}</td><td>${dec(m.price[k])}${p > 1.15 ? " ▲" : p < 0.85 ? " ▼" : ``}</td></tr>`; if (open) h += `<tr class="bov"><td colspan="4">${expand(k)}</td></tr>`; });
  h += `</tbody></table><p class="cim">${szo("Napi mérleg")}</p>${row(szo("Adó"), `${signed(st.gross)} M`)}${row(szo("Kereskedelem"), `${signed(L.trade)} M`)}${row(szo("Sereg"), `${signed(-st.army * M.RULES.upkeep)} M`)}${g.armsUp[me()] ? row(szo("Flotta és légierő"), `${signed(-g.armsUp[me()])} M`) : ``}${st.firm ? row(szo("Cégek"), `${signed(st.firm)} M`) : ``}${st.debt ? row(szo("Kölcsönök"), `${signed(st.debt)} M`) : ``}${row(szo("Összesen"), `${signed(st.net)} M`)}`;
  return h + `<p class="megj">${szo("Koppints egy árura, és megmutatom, hol bővítheted. A hiányt az ország magától megveszi a világpiacon, a felesleget eladja. A területek adottságai kitalált játékértékek.")}</p>`;
}

// ---------- companies and the exchange
let firmId = -1, side = "mine", sorting = "big", hoverX = -1; const plan = { t: -1, k: -1, name: ``, salt: 0 };
const pct = (x) => `<span class="${x < 0 ? "le" : "fel"}">${x < 0 ? "▼ −" : "▲ +"}${dec(Math.abs(x) * 100)}%</span>`, share = (f) => `${dec(f.price / 100)} M`;
const spark = (h) => { const l = h.slice(-24), a = Math.min(...l), b = Math.max(...l) - a || 1; return `<svg class="szikra" viewBox="0 0 60 26" aria-hidden="true"><polyline points="${l.map((v, i) => `${((i / Math.max(1, l.length - 1)) * 56 + 2).toFixed(1)},${(23 - ((v - a) / b) * 20).toFixed(1)}`).join(" ")}"/></svg>`; };
const kindIcon = (k) => ic(k < 5 ? "aru" + k : "haz");
const firmRow = (f) => { const n = Ex.held(f, me()); return `<button class="ln ceg" data-act="firm:${f.id}"><span><b>${esc(firmName(f.name))}</b><small>${szo("{0}, {1}. szint{2}", esc(map.terr[f.t].n), f.level, n ? ` · <em>${szo("{0} a tiéd", dec(n))}</em>` : ``)}</small></span>${spark([...f.hist, f.price])}<span class="jobb"><b>${share(f)}</b><small>${pct(Ex.change(f))}</small></span></button>`; };
/** One line, one scale: h is a value every 5 days, the last one is today. */
function chart(h, unit) {
  const W = 360, H = 168, L = 6, R = 58, T = 14, B = 22, a = Math.min(...h), b = Math.max(...h), pad = (b - a) * 0.08 || 1, lo = a - pad, hi = b + pad, X = (i) => L + (i / Math.max(1, h.length - 1)) * (W - L - R), Y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B), pts = h.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(" "), days = (h.length - 1) * Ex.EX.step, end = h.at(-1);
  const near = (v) => Math.abs(Y(v) - Y(end)) < 14;
  return `<div class="grafikon" data-h="${h.map((v) => +v.toFixed(3)).join(",")}" data-unit="${unit}"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${szo("Árfolyam {0} nap alatt: legkisebb {1}, legnagyobb {2}, most {3} {4}", days, dec(a), dec(b), dec(end), unit)}">${[a, (a + b) / 2, b].map((v) => `<line class="racs" x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}"/>`).join(``)}<polygon class="terulet" points="${X(0)},${H - B} ${pts} ${X(h.length - 1)},${H - B}"/><polyline class="vonal" points="${pts}"/><line class="szal" y1="${T}" y2="${H - B}" x1="-9" x2="-9"/><circle class="most" cx="${X(h.length - 1)}" cy="${Y(end)}" r="4.5"/>${near(b) ? `` : `<text x="${W - R + 9}" y="${Y(b) + 4}">${dec(b)}</text>`}${near(a) ? `` : `<text x="${W - R + 9}" y="${Y(a) + 4}">${dec(a)}</text>`}<text class="ma" x="${W - R + 9}" y="${Y(end) + 4}">${dec(end)}</text><text x="${L}" y="${H - 5}">${szo("{0} napja", days)}</text><text x="${W - R}" y="${H - 5}" text-anchor="end">${szo("ma")}</text></svg><output hidden></output></div>`;
}
function hover() { // the reading under the finger or the mouse
  const box = $("lap").querySelector(".grafikon"); if (!box) return; const o = box.querySelector("output"), line = box.querySelector(".szal"); if (hoverX < 0) { o.hidden = true; line.setAttribute("x1", -9); line.setAttribute("x2", -9); return; }
  const h = box.dataset.h.split(",").map(Number), i = Math.round(Math.max(0, Math.min(1, (hoverX * 360 - 6) / 296)) * (h.length - 1)), x = 6 + (i / Math.max(1, h.length - 1)) * 296; line.setAttribute("x1", x); line.setAttribute("x2", x); const d = (h.length - 1 - i) * Ex.EX.step; o.hidden = false; o.textContent = `${d ? `${szo("{0} napja", d)}` : szo("ma")}: ${dec(h[i])} ${box.dataset.unit}`; o.style.left = `${Math.min(62, (x / 360) * 100)}%`;
}
for (const e of ["pointermove", "pointerdown"]) $("lap").addEventListener(e, (q) => { const b = q.target.closest?.(".grafikon"); const was = hoverX; if (b) { const c = b.getBoundingClientRect(); hoverX = (q.clientX - c.left) / c.width; } else hoverX = -1; if (hoverX !== was) hover(); });
$("lap").addEventListener("pointerleave", () => { hoverX = -1; hover(); });
function marketHtml() {
  const L = g.s.land[me()], all = g.s.firms, mine = all.filter((f) => Ex.held(f, me()) > 0), ix = Ex.index(g), cost = Ex.worth(g, me()); let h = `${CLOSE}<h2>${szo("Tőzsde")}</h2>${tabs(2)}<div class="fulek harom" role="group" aria-label="${szo("Lista")}">${[["mine", `${szo("Enyém ({0})", mine.length)}`], ["all", `${szo("Piac ({0})", all.length)}`], ["news", szo("Hírek")]].map(([k, n]) => `<button data-act="side:${k}" aria-pressed="${side === k}">${n}</button>`).join(``)}</div>`;
  if (side === "mine") {
    const day = mine.reduce((n, f) => n + (f.div * Ex.held(f, me())) / 100, 0); h += row(szo("Részvényeid értéke"), cash(cost)) + row(szo("Mai osztalék"), `${signed(day)} M`) + `<div class="gombok">${btn("foundAt:-1", szo("Cég alapítása"), ``, false, "fo")}</div>`;
    h += mine.sort((a, b) => b.price * Ex.held(b, me()) - a.price * Ex.held(a, me())).map(firmRow).join(``) || `<p class="megj">${szo("Még nincs részvényed. Alapíts céget, vagy vegyél részvényt a Piac fülön.")}</p>`;
    return h + `<p class="megj">${szo("Minden cégnek 100 részvénye van. Akié több mint a fele, az dönt a cégről. Kitalált cégek, játékpénz.")}</p>`;
  }
  if (side === "news") return h + (g.s.news.map((n) => `<${n.id >= 0 && all.some((f) => f.id === n.id) ? `button data-act="firm:${n.id}"` : "div"} class="ln cs hir"><span><b>${esc(firmName(n.name))} ${esc(newsText(n.text))}</b><small>${date(n.day)}</small></span><span class="jobb"><b>${n.x < 0 ? `<span class="le">▼</span>` : `<span class="fel">▲</span>`}</b></span></${n.id >= 0 && all.some((f) => f.id === n.id) ? "button" : "div"}>`).join(``) || `<p class="megj">${szo("Ma még nincs hír.")}</p>`);
  const by = { big: (a, b) => b.price - a.price, up: (a, b) => Ex.change(b) - Ex.change(a), down: (a, b) => Ex.change(a) - Ex.change(b) }[sorting];
  h += `<p class="cim">${szo("Nova index: {0}", dec(ix.at(-1) || 0))}</p>${chart(ix, szo("pont"))}<div class="fulek harom" role="group" aria-label="${szo("Sorrend")}">${[["big", szo("Legnagyobb")], ["up", szo("Emelkedő")], ["down", szo("Eső")]].map(([k, n]) => `<button data-act="sorting:${k}" aria-pressed="${sorting === k}">${n}</button>`).join(``)}</div><p class="megj">${szo("Az ár egy részvényé, a százalék az utolsó 30 napé.")}</p>`;
  return h + [...all].sort(by).slice(0, 40).map(firmRow).join(``) + (all.length > 40 ? `<p class="megj">${szo("És még {0} cég. Más sorrendben mások kerülnek előre.", all.length - 40)}</p>` : ``);
}
function firmHtml() {
  const f = g.s.firms.find((x) => x.id === firmId); if (!f) return `${CLOSE}<h2>${szo("Ez a cég megszűnt")}</h2>${btn("win:cegek", szo("Vissza a tőzsdére"), ``, false, "vissza")}`;
  const my = g.s.land[me()], n = Ex.held(f, me()), free = Ex.floating(f), d = Ex.dayOf(g, f), host = Ex.hostOf(g, f), ice = Ex.frozen(g, f, me()), boss = Ex.boss(f), x = f.price / Ex.fair(g, f), back = d.profit > 0 ? Math.round(f.price / d.profit) : 0;
  let h = `${CLOSE}<h2>${esc(firmName(f.name))}</h2><p class="kie">${flagImg(host)}${szo("{0} · {1} · {2}. szint", esc(map.terr[f.t].n), Ex.KINDS[f.k].hu, f.level)}</p><div class="ado"><b class="nagyar">${share(f)} <small>${szo("egy részvény")}</small></b><b>${pct(Ex.change(f))}</b></div>${chart([...f.hist, f.price].map((v) => v / 100), "M")}`;
  h += `<p class="tanacs">${d.profit <= 0 ? szo("Most veszteséges, óvatosan vele.") : x < 0.88 ? szo("A hasznához képest most olcsó.") : x > 1.14 ? szo("A hasznához képest most drága.") : szo("Az ára nagyjából megfelel a hasznának.")}${ice ? ` ${szo("A háború miatt nem kereskedhetsz vele.")}` : ``}</p>`;
  h += `<p class="cim">${szo("Vétel ({0} eladó)", dec(free))}</p><div class="gombok negy">${[1, 5, 10, 25].map((q) => btn(`buy:${f.id}:${q}`, `+${q}`, `${dec(Ex.buyPrice(f, q))} M`, ice || q > free || my.money < Ex.buyPrice(f, q))).join(``)}</div>`;
  if (n) h += `<p class="cim">${szo("Eladás ({0} a tiéd, {1} M)", dec(n), dec((f.price * n) / 100))}</p><div class="gombok negy">${[1, 5, 10].filter((q) => q < n).map((q) => btn(`sell:${f.id}:${q}`, `−${q}`, `${dec(Ex.sellPrice(f, q))} M`, ice)).join(``)}${btn(`sell:${f.id}:${n}`, szo("Mind"), `${dec(Ex.sellPrice(f, n))} M`, ice)}</div>`;
  if (boss === me()) h += `<p class="cim">${szo("A te döntésed")}</p><div class="gombok">${f.level < Ex.EX.maxLevel ? btn(`grow:${f.id}`, `${szo("Bővítés {0}. szintre", f.level + 1)}`, `${szo("{0} tőled, a többit a cég adja", cash(Ex.growPay(g, f)))}`, ice || my.money < Ex.growPay(g, f), "fo") : ``}</div><div class="fulek harom" role="group" aria-label="${szo("Osztalék")}">${[[0.2, szo("Kevés osztalék")], [0.6, szo("Közepes")], [0.9, szo("Sok osztalék")]].map(([v, t]) => `<button data-act="payout:${f.id}:${v}" aria-pressed="${f.pay === v}">${t}</button>`).join(``)}</div><p class="megj">${szo("Kevés osztaléknál a cég gyorsabban nő, soknál hamarabb kapsz pénzt.")}</p>`;
  h += row(szo("Napi haszon"), `${signed(d.profit)} M`) + (back ? row(szo("Megtérülés"), `${szo("kb. {0} nap", n0(back))}`) : ``) + row(szo("A cég pénze"), cash(f.cash)) + row(szo("Adó az országnak"), `${szo("{0} M / nap", dec(d.tax))}`) + row(szo("Tulajdonosok"), Object.entries(f.own).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([c, q]) => `${flagImg(+c)}${esc(nameOf(+c))} ${dec(q)}`).concat(free ? [`${szo("szabadon {0}", dec(free))}`] : []).join("<br>"));
  return h + `<div class="gombok">${btn(`go:${f.t}:1`, szo("Mutasd a térképen"))}${btn("win:cegek", szo("Vissza"))}</div>`;
}
const placesFor = () => [...g.own[me()], ...g.s.deals.filter((d) => d.a === me() || d.b === me()).flatMap((d) => g.own[d.a === me() ? d.b : d.a])].filter((t) => Ex.inTown(g, t).length < Ex.EX.perTown && g.s.terr[t].by < 0);
function foundHtml() {
  const my = g.s.land[me()], places = placesFor().sort((a, b) => g.w[b] - g.w[a]).slice(0, 40); if (!places.includes(plan.t)) { plan.t = places[0] ?? -1; plan.k = -1; } if (plan.t < 0) return `${CLOSE}<h2>${szo("Cég alapítása")}</h2><p class="megj">${szo("Minden városodban van már két cég.")}</p>${btn("win:cegek", szo("Vissza"), ``, false, "vissza")}`;
  const list = Ex.KINDS.map((x, k) => ({ k, cost: Ex.foundCost(g, plan.t, k), d: Ex.dayOf(g, { t: plan.t, k, level: 1 }) })); if (plan.k < 0) plan.k = [...list].sort((a, b) => b.d.profit / b.cost - a.d.profit / a.cost)[0].k; const x = list[plan.k], name = plan.name || firmName(Ex.freeName(g, plan.k, plan.salt)), why = Ex.foundWhy(g, me(), plan.t, plan.k);
  let h = `${CLOSE}<h2>${szo("Cég alapítása")}</h2><label class="mezo">${szo("Hol?")}<select id="hely" data-hely>${places.map((t) => `<option value="${t}" ${t === plan.t ? "selected" : ``}>${esc(map.terr[t].n)}${ownerOf(t) === me() ? `` : ` (${esc(nameOf(ownerOf(t)))})`}</option>`).join(``)}</select></label><p class="cim">${szo("Mivel foglalkozzon?")}</p>`;
  h += list.map((o) => `<button class="ln a ceg2" data-act="foundKind:${o.k}" aria-pressed="${o.k === plan.k}">${kindIcon(o.k)}<span><b>${Ex.KINDS[o.k].hu}</b><small>${o.d.profit > 0 ? `${szo("kb. {0} nap alatt térül meg", n0(o.cost / o.d.profit))}` : szo("most veszteséges lenne")}</small></span><span class="jobb"><b>${cash(o.cost)}</b><small>${szo("{0} M / nap", signed(o.d.profit))}</small></span></button>`).join(``);
  h += `<label class="mezo">${szo("A cég neve")}<input id="cegnev" type="text" maxlength="26" value="${esc(name)}" autocomplete="off"></label><div class="gombok">${btn("foundName", szo("Másik név"))}${btn("foundGo", szo("Megalapítom"), why ? (WHY[why] || why).replace(/[.。]$/, ``) : cash(x.cost), !!why, "fo")}</div><p class="megj">${szo("Eleinte mind a 100 részvény a tiéd. Ha eladsz belőle, pénzt kapsz, de osztoznod kell a hasznon.")}</p>`;
  return h + btn("win:cegek", szo("Vissza a tőzsdére"), ``, false, "vissza");
}
$("lap").addEventListener("input", (e) => { if (e.target.id !== "cegnev") return; plan.name = e.target.value; shown = foundHtml(); });
$("lap").addEventListener("change", (e) => { if (e.target.id !== "hely") return; plan.t = +e.target.value; plan.k = -1; plan.name = ``; panel(); });

// ---------- loans
const loan = { give: false, sum: 100, years: 2, who: null };
const nice = (max) => { const x = Math.max(1, max / 60), p = 10 ** Math.floor(Math.log10(x)); return Math.max(1, [1, 2, 5, 10].find((k) => k * p >= x) * p); };
const bankName = (c) => (c < 0 ? szo("Nova Bank") : esc(nameOf(c)));
function loanList() { // who gives or takes this much, with the terms
  if (!loan.give) return M.offers(g, me(), loan.sum, loan.years).map((o) => ({ c: o.from, rate: o.rate, note: `` }));
  const out = []; for (const c of M.partners(g, me())) { const o = M.lendTerms(g, me(), c, loan.sum, loan.years); if (typeof o !== "string") out.push({ c, rate: o.rate, note: `${szo(", minősítése {0}", o.mark)}` }); if (out.length > 6) break; } return out;
}
function loans() {
  const L = g.s.land[me()], max = Math.floor(loan.give ? L.money / 2 : M.loanRoom(g, me())), step = nice(max), st = M.stats(g, me()); loan.sum = Math.max(1, Math.min(max, loan.sum));
  const list = max >= 1 ? loanList() : []; if (!list.some((x) => x.c === loan.who)) loan.who = list.length ? list[0].c : null; const x = list.find((y) => y.c === loan.who);
  let h = `${CLOSE}<h2>${szo("Kölcsön")}</h2><div class="fulek" role="group" aria-label="${szo("Kölcsön iránya")}"><button data-act="loanSide:0" aria-pressed="${!loan.give}">${szo("Felveszek")}</button><button data-act="loanSide:1" aria-pressed="${loan.give}">${szo("Adok")}</button></div>`;
  if (max < 1) h += `<p class="megj">${loan.give ? szo("Nincs miből kölcsönadnod.") : szo("Elérted a felső határt: ennél több adósságod nem lehet.")}</p>`;
  else {
    h += `<div class="ado"><label for="osszeg"><b id="osszegszam">${cash(loan.sum)}</b></label><span class="jelveny">${szo("Hitelminősítésed: {0}", M.rating(g, me()))}</span><input id="osszeg" type="range" min="${Math.min(step, max)}" max="${max}" step="${step}" value="${loan.sum}" data-csuszka="osszeg" aria-label="${szo("Összeg")}"></div><div class="fulek harom" role="group" aria-label="${szo("Futamidő")}">${M.RULES.years.map((y) => `<button data-act="loanYears:${y}" aria-pressed="${loan.years === y}">${szo("{0} év", y)}</button>`).join(``)}</div>`;
    h += list.map((o) => `<button class="ln a hitel" data-act="loanWho:${o.c}" aria-pressed="${o.c === loan.who}">${o.c < 0 ? ic("haz") : flagImg(o.c)}<span><b>${bankName(o.c)}</b><small>${szo("{0}% kamat évente{1}", o.rate, o.note)}</small></span><span class="jobb"><b>${cash(M.totalBack(loan.sum, o.rate, loan.years))}</b><small>${szo("naponta {0} M", dec(M.dailyPay(loan.sum, o.rate, loan.years)))}</small></span></button>`).join(``) || `<p class="megj">${loan.give ? szo("Ekkora összeget most senki sem kér. Próbálj kevesebbet.") : szo("Most senki sem ad ennyit. Próbálj kevesebbet, vagy fizesd vissza a régit.")}</p>`;
    if (x) { const back = M.totalBack(loan.sum, x.rate, loan.years), day = M.dailyPay(loan.sum, x.rate, loan.years); h += `<p class="tanacs">${szo("Összesen {0}-t {1} vissza.", cash(back), loan.give ? szo("kapsz") : szo("fizetsz"))}</p><p class="megj">${loan.give ? `${szo("Naponta {0} M jön majd. Ha csődbe mennek, a hátralék fele elvész.", dec(day))}` : `${szo("A napi mérleged {0} M lesz.", signed(st.net - day))}`}</p><div class="gombok">${btn("loanGo", loan.give ? szo("Kölcsönadom") : szo("Felveszem"), ``, false, "fo")}</div>`; }
  }
  const mine = g.s.loans.filter((l) => l.to === me()), out = g.s.loans.filter((l) => l.from === me()), days = (l) => (l.from >= 0 && M.atWar(g, l.from, l.to) ? szo("szünetel a háború miatt") : `${szo("még {0} nap{1}", Math.ceil(l.left / l.pay), l.late ? `, <span class="le">${szo("{0} nap késés", l.late)}</span>` : ``)}`);
  if (mine.length) h += `<p class="cim">${szo("Tartozásaid")}</p>` + mine.map((l) => `<div class="ln k">${l.from < 0 ? ic("haz") : flagImg(l.from)}<span class="szoveg"><b>${bankName(l.from)}: ${cash(l.left)}</b><small>${days(l)}</small></span>${btn(`repay:${l.id}`, szo("Visszafizetem"), ``, L.money < l.left)}</div>`).join(``);
  if (out.length) h += `<p class="cim">${szo("Neked tartoznak")}</p>` + out.map((l) => row(flagImg(l.to) + bankName(l.to), `${cash(l.left)}<br><small>${days(l)}</small>`)).join(``);
  return h + btn("win:orszag", szo("Vissza a gazdasághoz"), ``, false, "vissza");
}
$("lap").addEventListener("input", (e) => { // an open slider stays in place, only the words around it change
  const k = e.target.dataset?.csuszka; if (!k) return; const v = +e.target.value;
  if (k === "ado") { M.command(g, me(), { type: "tax", rate: v }); $("adoszam").textContent = `${v}%`; $("adohatas").textContent = taxText(); top(); } else { loan.sum = v; $("osszegszam").textContent = cash(v); }
});
$("lap").addEventListener("change", (e) => { if (e.target.dataset?.csuszka) panel(); });
$("lap").addEventListener("click", (e) => {
  const b = e.target.closest("[data-act]"); if (!b) return;
  const [a, v, v2] = b.dataset.act.split(":"), c = sel >= 0 ? ownerOf(sel) : -1; let why = null;
  if (a !== "razeAsk") razing = -1;
  if (a === "close") { if (win) win = ``; else if (more) more = false; else sel = -1; }
  else if (a === "more") { more = true; $("lap").scrollTop = 0; }
  else if (a === "go") { win = ``; more = v2 === "1"; sel = +v; $("lap").scrollTop = 0; goTo(sel); }
  else if (a === "sendFrom") { win = ``; sel = +v; goTo(sel); return setOrder({ from: sel, half: false }); }
  else if (a === "list") { listing = !listing; }
  else if (a === "razeAsk") razing = sel;
  else if (a === "razeNo") razing = -1;
  else if (a === "look") { lookAt = +v; win = "kinezet"; $("lap").scrollTop = 0; }
  else if (a === "flagFile") return $("kep").click();
  else if (a === "lookOrig") { delete look.c[map.countries[lookAt].id]; delete look.f[map.countries[lookAt].id]; repaint(lookAt); }
  else if (a === "colour") { look.c[map.countries[lookAt].id] = "#" + v; repaint(lookAt); }
  else if (a === "pattern") setDesign(lookAt, (f) => { f.p = v; });
  else if (a === "fcol") setDesign(lookAt, (f) => { f.c[+v] = "#" + v2; });
  else if (a === "emblem") setDesign(lookAt, (f) => { f.e = v; });
  else if (a === "ecol") setDesign(lookAt, (f) => { f.ec = "#" + v; });
  else if (a === "cheat") { why = M.command(g, me(), { type: "cheat", id: v }); if (!why && M.CHEATS.find((x) => x.id === v).once) toast(szo("Megkaptad."), "jo"); }
  else if (a === "raze") why = M.command(g, me(), { type: "raze", t: sel, k: +v });
  else if (a === "build") why = M.command(g, me(), { type: "build", t: sel, k: +v });
  else if (a === "advice") why = M.command(g, me(), { type: "build", t: +v, k: +v2 });
  else if (a === "win") { win = v; more = false; $("lap").scrollTop = 0; }
  else if (a === "good") goodOpen = goodOpen === +v ? -1 : +v;
  else if (a === "disband") { const n = g.s.armies.filter((x) => x.o === me() && x.at === sel).reduce((q, x) => q + x.n, 0); why = M.command(g, me(), { type: "disband", at: sel, n: n * +v }); if (!why) toast(`${szo("Leszereltél {0} katonát.", men(n * +v))}`, "jo"); }
  else if (a === "with") { withC = +v; win = "vele"; more = false; $("lap").scrollTop = 0; }
  else if (a === "rel") relOpen = !relOpen;
  else if (a === "peace") why = M.command(g, me(), { type: "peace", on: +v, terms: v2 });
  else if (a === "pact") why = M.command(g, me(), { type: "pact", on: +v, k: v2 });
  else if (a === "gift") { why = M.command(g, me(), { type: "gift", on: +v, sum: +v2 }); if (!why) toast(`${szo("Örülnek az ajándéknak: {0}", nameOf(+v))}`, "jo"); }
  else if (a === "aid") { why = M.command(g, me(), { type: "aid", on: +v }); if (!why) toast(`${szo("Megérkezett a segélyed: {0}", nameOf(+v))}`, "jo"); }
  else if (a === "call") why = M.command(g, me(), { type: "call", on: +v, foe: +v2 });
  else if (a === "law" || a === "promise") why = M.command(g, me(), { type: a, id: v });
  else if (a === "gov") { if (+v !== g.s.land[me()].gov) why = M.command(g, me(), { type: "gov", k: +v }); }
  else if (a === "side") { side = v; }
  else if (a === "armOpen") armOpen = armOpen === v ? `` : v;
  else if (a === "base") why = M.command(g, me(), { type: "base", t: +v, k: v2 });
  else if (a === "arm") why = M.command(g, me(), { type: "arm", t: +v, k: v2 });
  else if (a === "sail") why = M.command(g, me(), { type: "sail", id: +v, to: +v2 });
  else if (a === "sailTo") return setOrder({ text: szo("Hová menjen a flotta? Koppints egy tengerparti területre."), go: (t) => M.command(g, me(), { type: "sail", id: +v, to: t }) });
  else if (a === "raid") why = M.command(g, me(), { type: "raid", at: +v, on: +v2 });
  else if (a === "raidTo") return setOrder({ text: szo("Mit támadjanak a bombázók? Koppints a célra."), go: (t) => M.command(g, me(), { type: "raid", at: +v, on: t }) });
  else if (a === "rebase") { why = M.command(g, me(), { type: "rebase", at: +v, to: +v2 }); if (!why) armOpen = "w" + v2; }
  else if (a === "scrapF") why = M.command(g, me(), { type: "scrap", id: +v });
  else if (a === "scrapW") why = M.command(g, me(), { type: "scrap", at: +v });
  else if (a === "sorting") sorting = v;
  else if (a === "firm") { firmId = +v; win = "ceg"; more = false; hoverX = -1; $("lap").scrollTop = 0; }
  else if (a === "foundAt") { plan.t = +v; plan.k = -1; plan.name = ``; win = "alapit"; more = false; $("lap").scrollTop = 0; }
  else if (a === "foundKind") { plan.k = +v; plan.name = ``; }
  else if (a === "foundName") { plan.name = ``; plan.salt++; }
  else if (a === "foundGo") { const name = $("cegnev").value; why = M.command(g, me(), { type: "found", t: plan.t, k: plan.k, name }); if (!why) { firmId = g.s.firms.at(-1).id; toast(`${szo("Megnyílt a céged: {0}", firmName(g.s.firms.at(-1).name))}`, "jo", plan.t); plan.name = ``; win = "ceg"; $("lap").scrollTop = 0; } }
  else if (a === "buy" || a === "sell") { const f = g.s.firms.find((x) => x.id === +v), p = f && (a === "buy" ? Ex.buyPrice(f, +v2) : Ex.sellPrice(f, +v2)); why = M.command(g, me(), { type: a, id: +v, n: +v2 }); if (!why) toast(a === "buy" ? `${szo("Vettél {0} részvényt, {1} M.", dec(+v2), dec(p))}` : `${szo("Eladtál {0} részvényt, {1} M.", dec(+v2), dec(p))}`, "jo"); }
  else if (a === "grow") why = M.command(g, me(), { type: "grow", id: +v });
  else if (a === "payout") why = M.command(g, me(), { type: "payout", id: +v, r: +v2 });
  else if (a === "mood") moodOpen = !moodOpen;
  else if (a === "tax") why = M.command(g, me(), { type: "tax", rate: +v });
  else if (a === "loanSide") { loan.give = v === "1"; loan.who = null; }
  else if (a === "loanYears") loan.years = +v;
  else if (a === "loanWho") loan.who = +v;
  else if (a === "loanGo") { why = M.command(g, me(), loan.give ? { type: "lend", on: loan.who, sum: loan.sum, years: loan.years } : { type: "borrow", from: loan.who, sum: loan.sum, years: loan.years }); if (!why) toast(loan.give ? `${szo("Kölcsönadtál {0}-t.", cash(loan.sum))}` : `${szo("Megkaptad a {0}-t.", cash(loan.sum))}`, "jo"); }
  else if (a === "repay") { why = M.command(g, me(), { type: "repay", id: +v }); if (!why) toast(szo("Visszafizetted a kölcsönt."), "jo"); }
  else if (a === "level") level = +v;
  else if (a === "pick") { sel = map.terr.findIndex((t) => t.o === +v && t.cap); rebuild(); goTo(sel, 110); listing = false; $("keres").value = ``; $("talalat").innerHTML = ``; }
  else if (a === "play") return begin(c);
  else if (a === "send" || a === "half") return setOrder({ from: sel, half: a === "half" });
  else if (a === "stop") g.s.armies.filter((x) => x.o === me() && x.at === sel).forEach((x) => M.command(g, me(), { type: "stop", army: x.id }));
  else if (a === "rec") why = M.command(g, me(), { type: "recruit", t: sel, n: +v });
  else if (a === "fort") why = M.command(g, me(), { type: a, t: sel });
  else why = M.command(g, me(), { type: a, on: v === undefined ? c : +v });
  if (why) toast(WHY[why] || why, "rossz");
  if (choosing) return panel();
  news(); rebuild(); top(); cities(); panel();
});

function choosePanel() {
  if (!listing) {
    if (sel < 0) return put(`<div class="szoveg"><h3>${szo("Válassz országot")}</h3><span>${szo("Koppints rá a térképen.")}</span></div>${btn("list", szo("Keresés"), ``, false, "fo")}`, true);
    const c = ownerOf(sel), k = map.countries[c], p = map.power[c], own = map.terr.filter((t) => t.o === c);
    return put(`<div class="szoveg"><h3>${flagImg(c)}${esc(k.n)}</h3><span>${szo("{0} · {1} terület", p > 0.9 ? szo("Nagyhatalom, könnyebb kezdés") : p > 0.65 ? szo("Erős ország") : p > 0.3 ? szo("Közepes ország") : szo("Kicsi ország, nehéz kezdés"), own.length)}</span><span>${szo("{0} lakos · főváros: {1}", people(k.pop), esc(own.find((t) => t.cap).n))}</span></div>${btn("play", szo("Kezdés"), ``, false, "fo")}<div class="szint" role="group" aria-label="${szo("Ellenfelek")}">${M.LEVELS.map((l, i) => `<button data-act="level:${i}" aria-pressed="${i === level}">${l.hu}</button>`).join(``)}<button data-act="list">${szo("Keresés")}</button></div>`, true);
  }
  const f = document.activeElement?.id === "keres", q = $("keres")?.value || ``, list = (s) => map.countries.map((c, n) => [c.n, n]).filter(([n]) => fold(n).includes(s)).sort((a, b) => a[0].localeCompare(b[0], "hu")).map(([n, k]) => `<button class="ln v2" data-act="pick:${k}">${flagImg(k)}<b>${esc(n)}</b></button>`).join(``) || `<p class="megj">${szo("Nincs ilyen ország.")}</p>`;
  put(`<button class="bezar" data-act="list">${szo("Térkép")}</button><h2>${szo("Válassz országot")}</h2><input id="keres" type="search" placeholder="${szo("Keresés név szerint")}" aria-label="${szo("Ország keresése")}" autocomplete="off"><div id="talalat"></div>`);
  const i = $("keres"); if (i.value !== q) i.value = q; if (f) i.focus(); i.oninput = () => { $("talalat").innerHTML = list(fold(i.value.trim())); }; i.oninput();
}

function top() {
  const s = g.s, l = s.land[me()], st = M.stats(g, me()), set = (id, h) => { if ($(id).innerHTML !== h) $(id).innerHTML = h; };
  set("penz", `${cash(l.money)} <small class="${st.net < 0 ? "le" : ``}">${st.net >= 0 ? "+" : "−"}${nf.format(Math.abs(Math.round(st.net * 10) / 10))}</small>`);
  set("ember", men(l.men)); set("dip", n0(l.dip)); $("datum").textContent = date(s.day);
}
function setSpeed(n) { if (g?.s.over) n = 0; if (n) lastSpeed = n; speed = n; document.querySelectorAll("[data-seb]").forEach((b) => b.setAttribute("aria-pressed", +b.dataset.seb === n)); $("tempo").textContent = ["II", "1×", "2×", "4×"][n]; $("tempo").setAttribute("aria-pressed", !!n); }
$("tempo").onclick = () => setSpeed((speed + 1) % 4); $("setal").onclick = () => setWalk(!walking);
document.querySelectorAll("[data-seb]").forEach((b) => { b.onclick = () => setSpeed(+b.dataset.seb); });
document.querySelectorAll("[data-z]").forEach((b) => { b.onclick = () => zoomAt(+b.dataset.z, W / 2, H / 2); });
$("haza").onclick = () => { setWalk(false); if (g && g.own[me()].length) { const c = map.terr.findIndex((t, i) => t.cap && t.o === me() && ownerOf(i) === me()); goTo(c >= 0 ? c : g.own[me()][0], small ? 62 : 52); } };
$("megse").onclick = () => { setOrder(null); panel(); };
addEventListener("keydown", (e) => {
  if (!g || choosing || $("ablak").open || ["INPUT", "SELECT", "TEXTAREA"].includes(e.target.tagName)) return;
  const mk = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (KEY[mk] && !e.ctrlKey && !e.metaKey && !e.altKey) { keys.add(mk); e.preventDefault(); return; }
  if (e.key === " " && e.target.tagName !== "BUTTON") { e.preventDefault(); setSpeed(speed ? 0 : lastSpeed); }
  if (e.key === "Escape") { if (order) setOrder(null); else if (win) win = ``; else if (more) more = false; else if (walking) setWalk(false); else sel = -1; panel(); }
});

// ---------- news and windows
function toast(s, cls = ``, t = -1) {
  const li = document.createElement("li"); li.textContent = s; li.className = cls;
  if (t >= 0) li.onclick = () => { setWalk(false); sel = t; win = ``; more = false; goTo(t); panel(); };
  $("hirek").append(li); while ($("hirek").children.length > (small ? 2 : 3)) $("hirek").firstChild.remove(); setTimeout(() => li.remove(), 5000);
}
function news() {
  const list = g.s.events.splice(0), was = list.some((e) => ((e.kind === "war" || e.kind === "fall") && e.b === me()) || (e.kind === "broke" && e.a === me()) || e.kind === "offer" || e.kind === "win") ? 0 : speed; for (const e of list) if (e.kind === "capture") board.take(e.t, M.links(g, e.t).find((n) => ownerOf(n) === e.a)); if (list.some((e) => ["capture", "war", "peace", "fall", "cede", "join"].includes(e.kind))) rebuild();
  for (const e of list) {
    const A = e.a === me(), B = e.b === me(), a = e.a === undefined ? `` : nameOf(e.a), b = e.b === undefined ? `` : nameOf(e.b), city = e.t === undefined ? `` : map.terr[e.t].n;
    if (e.kind === "capture") { if (view.d < 90) board.blast(e.t); if (A) toast(`${szo("Elfoglaltad: {0}", city)}`, "jo", e.t); else if (B) toast(`${szo("Elveszett: {0} ({1})", city, a)}`, "rossz", e.t); }
    else if (e.kind === "battle") toast(A ? `${szo("Csata kezdődött itt: {0}", city)}` : `${szo("Megtámadtak itt: {0}", city)}`, A ? `` : "rossz", e.t);
    else if (e.kind === "justify" && B) toast(`${szo("{0} háborúra készül ellened!", a)}`, "rossz");
    else if (e.kind === "ready") toast(`${szo("Megvan az indok: hadat üzenhetsz neki: {0}.", b)}`, "jo", g.own[e.b][0]);
    else if (e.kind === "war") { if (B) { setSpeed(0); say(`${szo("{0} hadat üzent!", a)}`, `<p>${szo("Serege {0}, a tiéd {1}. Toborozz a határon, vagy erősítsd meg a városaidat.", men(M.stats(g, e.a).army), men(M.stats(g, me()).army))}</p>`, [[szo("Rendben"), null]]); } else if (A) toast(`${szo("Háborúban állsz vele: {0}", b)}`, "rossz"); }
    else if (e.kind === "peace" && (A || B)) toast(`${szo("Béke: {0}", A ? b : a)}`, "jo");
    else if (e.kind === "offer") { setSpeed(0); const k = e.k || "status", t = k === "land" ? Pol.landFor(g, e.a, me()) : -1; say(`${szo("{0} békét ajánl", a)}`, `<p>${szo("{0} Utána 180 napig nem harcolhattok egymással.", k === "tribute" ? `${szo("Azt kérik, hogy fizess nekik {0}-t.", cash(Pol.tribute(g, me())))}` : k === "land" ? `${szo("Azt kérik, hogy add át nekik ezt a területet: {0}.", t >= 0 ? esc(map.terr[t].n) : "?")}` : k === "pay" ? `${szo("Ők fizetnek neked {0}-t.", cash(Math.min(Pol.payFor(g, e.a), g.s.land[e.a].money)))}` : k === "back" ? szo("Visszaadják, amit elvettek tőled.") : szo("Mindenki megtartja, amit elfoglalt."))}</p>`, [[szo("Elfogadom"), () => { M.command(g, me(), { type: "accept", on: e.a }); news(); }], [szo("Nem"), () => M.command(g, me(), { type: "refuse" })]], true); }
    else if (e.kind === "fall") { if (B) { setSpeed(0); asks.length = 0; say(szo("Elveszett az országod"), `<p>${szo("Az utolsó területedet {0} foglalta el. {1} napig tartottál ki.", esc(a), g.s.day)}</p>`, [[szo("Új játék"), chooseCountry], [szo("Kilépés"), leave]], true); try { localStorage.removeItem(SAVE); } catch { /* no storage */ } } else toast(A ? `${szo("Legyőzted: {0}!", b)}` : `${szo("{0} eltűnt a térképről ({1})", b, a)}`, A ? "jo" : ``); }
    else if (e.kind === "cede" && (A || B)) toast(A ? `${szo("A tiéd lett: {0}", city)}` : `${szo("Átadtad: {0} ({1})", city, a)}`, A ? "jo" : "rossz", e.t);
    else if (e.kind === "pact") toast(`${e.k === "ally" ? szo("Szövetség") : szo("Megnemtámadási szerződés")}: ${A ? b : a}`, "jo");
    else if (e.kind === "unpact") toast(`${e.k === "ally" ? szo("Vége a szövetségnek") : szo("Vége a megnemtámadásnak")}: ${A ? b : a}`, "rossz");
    else if (e.kind === "ended") toast(`${szo("Lejárt a megnemtámadási szerződés: {0}", A ? b : a)}`);
    else if (e.kind === "embargo") toast(`${szo("{0} embargót hirdetett ellened. Neked minden drágább lett.", a)}`, "rossz");
    else if (e.kind === "join") { if (B) toast(`${szo("{0} is beszállt ellened!", a)}`, "rossz"); else if (e.c === me()) toast(`${szo("{0} melletted harcol!", a)}`, "jo"); else if (A) toast(`${szo("Háborúban állsz vele: {0}", b)}`, "rossz"); }
    else if (e.kind === "call") { setSpeed(0); say(`${szo("{0} segítséget kér", a)}`, `<p>${szo("{0} megtámadta a szövetségesedet. A támadó serege {1}, a tiéd {2}. Ha nem segítesz, vége a szövetségnek.", esc(b), men(M.stats(g, e.b).army), men(M.stats(g, me()).army))}</p>`, [[szo("Segítek"), () => { M.command(g, me(), { type: "answer", yes: true }); news(); setSpeed(was); }], [szo("Kimaradok"), () => { M.command(g, me(), { type: "answer", yes: false }); news(); setSpeed(was); }]], true); }
    else if (e.kind === "allyHit") toast(`${szo("{0} megtámadta a szövetségesedet: {1}. A megállapodásod miatt most nem kell segítened.", a, b)}`);
    else if (e.kind === "propose") { setSpeed(0); say(`${a}: ${e.k === "ally" ? szo("legyünk szövetségesek") : szo("ne támadjuk meg egymást")}`, `<p>${szo("{0} Ez neked nem kerül pontba.", e.k === "ally" ? szo("Ha valamelyikteket megtámadják, a másik segít.") : szo("Két évig egyikőtök sem támadhatja meg a másikat."))}</p>`, [[szo("Elfogadom"), () => { const why = M.command(g, me(), { type: "pact", on: e.a, k: e.k }); if (why) toast(WHY[why] || why, "rossz"); news(); setSpeed(was); }], [szo("Nem"), () => { M.command(g, me(), { type: "noProposal" }); setSpeed(was); }]], true); }
    else if (e.kind === "voteSoon") toast(`${szo("60 nap múlva választás. Az elégedettség {0}, legalább 45 kell.", Math.round(g.s.land[me()].happy))}`);
    else if (e.kind === "broken") toast(szo("Megszegted a választási ígéretedet, csökken a bizalom."), "rossz");
    else if (e.kind === "vote") { setSpeed(0); say(e.again ? szo("Választási ígéret") : e.won ? szo("Megnyerted a választást") : szo("Elvesztetted a választást"), `<p>${szo("{0}{1}Mit ígérsz a következő két évre?", e.again || e.kept === null ? `` : e.kept ? `${szo("Betartottad az ígéretedet, ezért nőtt a bizalom.")} ` : `${szo("Nem tartottad be az ígéretedet, ezért csökkent a bizalom.")} `, e.again || e.won ? `` : `${szo("Az új kormány eltörölte a törvényeidet, és elvesztettél 30 diplomáciát.")} `)}</p><p class="megj">${szo("Ha betartod, +12 bizalom és 25 diplomácia. Ha megszeged, −15 bizalom.")}</p>`, [...Pol.PROMISES.map((x) => [`${x.hu}: ${x.txt.toLowerCase().replace(`${szo("a következő választásig")} `, ``)}`, () => { M.command(g, me(), { type: "promise", id: x.id }); setSpeed(was); }]), [szo("Nem ígérek semmit"), () => { M.command(g, me(), { type: "noPromise" }); setSpeed(was); }]], true); }
    else if (e.kind === "armed") toast(`${szo("Elkészült: {0} ({1})", Fl.ARMS[e.k].hu.toLowerCase(), city)}`, "jo", e.t);
    else if (e.kind === "blockade") toast(A ? `${szo("A flottád elzárta a kikötőt: {0}", city)}` : `${szo("{0} flottája elzárta ezt a kikötőt: {1}", a, city)}`, A ? "jo" : "rossz", e.t);
    else if (e.kind === "seafight") { if (A) toast(`${szo("Tengeri csata: {0}", city)}`, ``, e.t); }
    else if (e.kind === "sunk") toast(`${szo("Ellenséges hajók elsüllyesztették a partra szálló sereged egy részét: {0}.", men(e.n))}`, "rossz", e.t);
    else if (e.kind === "fleetLost") toast(`${szo("Elsüllyedt egy flottád: {0}", city)}`, "rossz", e.t);
    else if (e.kind === "fortHit") toast(A ? `${szo("A bombázóid gyengítették az erődöt: {0}", city)}` : `${szo("Bombázók gyengítették az erődödet: {0}", city)}`, A ? "jo" : "rossz", e.t);
    else if (e.kind === "firm") toast(`${firmName(e.name)} ${newsText(e.text)}${lang === "zh" ? "。" : "."}`, e.up ? "jo" : "rossz");
    else if (e.kind === "crash") toast(e.up ? szo("Szárnyal a tőzsde!") : szo("Tőzsdei pánik! Zuhannak az árfolyamok."), e.up ? "jo" : "rossz");
    else if (e.kind === "deal") toast(`${szo("Kereskedelmi szerződés: {0}", A ? b : a)}`, "jo");
    else if (e.kind === "undeal") toast(`${szo("Megszűnt a szerződés: {0}", A ? b : a)}`, "rossz");
    else if (e.kind === "strike") toast(`${szo("Felkelés itt: {0}. Elégedetlen a nép.", city)}`, "rossz", e.t);
    else if (e.kind === "paid") toast(A ? szo("Kifizetted a kölcsönödet.") : `${szo("{0} visszafizette a kölcsönt.", a)}`, "jo");
    else if (e.kind === "late") toast(szo("Nem volt pénzed a mai törlesztésre!"), "rossz");
    else if (e.kind === "broke") { if (A) { setSpeed(0); say(szo("Csődbe mentél"), `<p>${szo("Az adósságod felét elengedték, de öt évig D a hitelminősítésed, és 20 ponttal csökkent az elégedettség. A hitelezőidnek okuk van háborúra.")}</p>`, [[szo("Rendben"), null]]); } else toast(`${szo("{0} csődbe ment, a tartozása fele elveszett.", a)}`, "rossz"); }
    else if (e.kind === "ask") { const o = M.lendTerms(g, me(), e.a, e.sum, 2); if (typeof o !== "string") { setSpeed(0); say(`${szo("{0} kölcsönt kér", a)}`, `<p>${szo("{0} kellene nekik 2 évre, {1}% éves kamatra. Összesen {2}-t fizetnek vissza. Hitelminősítésük: {3}.", cash(e.sum), o.rate, cash(M.totalBack(e.sum, o.rate, 2)), o.mark)}</p>`, [[szo("Adok"), () => { const why = M.command(g, me(), { type: "lend", on: e.a, sum: e.sum, years: 2 }); if (why) toast(WHY[why] || why, "rossz"); setSpeed(was); }], [szo("Nem adok"), () => setSpeed(was)]], true); } }
    else if (e.kind === "win") { setSpeed(0); say(szo("Tiéd a világ fele!"), `<p>${szo("{0}: a területek felét te irányítod. Ezzel megnyerted a játékot, de folytathatod is.", date(g.s.day))}</p>`, [[szo("Folytatom"), null], [szo("Új játék"), chooseCountry]]); }
  }
}
const langButtons = () => `<div class="fulek harom nyelvek" role="group" aria-label="${szo("Nyelv")}">${Object.entries(LANGS).map(([l, n]) => `<button data-lang="${l}" lang="${l}" aria-pressed="${l === lang}">${n}</button>`).join("")}</div>`;
document.addEventListener("click", (e) => { const l = e.target.closest?.("[data-lang]")?.dataset.lang; if (l && l !== lang) { keepLang(l); location.replace(location.pathname); } });
localPage(); $("nyelvek").innerHTML = langButtons();
const asks = []; let asked = null;
/** A window with buttons, the first one is the harmless answer. must: it has to be answered. A second one waits for its turn. */
function say(title, html, buttons, must = false) {
  const d = $("ablak"); if (d.open) { asks.push([title, html, buttons, must]); return; } d.innerHTML = `<h2>${esc(title)}</h2>${html}<div class="gombok"></div>`;
  const one = { must, done(i) { if (asked !== one) return; asked = null; if (d.open) d.close(); buttons[i][1]?.(); if (g && !choosing && g.own[me()].length) { top(); panel(); } const next = !d.open && asks.shift(); if (next) say(...next); } };
  buttons.forEach(([label], i) => { const b = document.createElement("button"); b.textContent = label; if (!i) b.className = "fo"; b.onclick = () => one.done(i); d.lastElementChild.append(b); });
  asked = one; d.showModal();
}
$("ablak").addEventListener("close", () => { const d = $("ablak"); if (d.open || !asked) return; if (asked.must) d.showModal(); else asked.done(0); }); // Escape: a question stays, a notice counts as read
$("ki").onclick = () => {
  const was = speed; setSpeed(0);
  const rank = map.countries.map((c, i) => [g.own[i].length, i]).filter((x) => x[0]).sort((a, b) => b[0] - a[0]), pos = rank.findIndex((x) => x[1] === me()) + 1;
  say("Dominium 2060", `<p class="cim">${szo("A legnagyobb országok")}</p>${rank.slice(0, 6).map(([n, i]) => row(flagImg(i) + esc(nameOf(i)), `${szo("{0} terület", n)}`)).join(``)}${pos > 6 ? row(`${szo("{0} ({1}. hely)", esc(nameOf(me())), pos)}`, `${szo("{0} terület", rank[pos - 1][0])}`) : ``}
    <p class="cim">${szo("Nyelv")}</p>${langButtons()}<p class="cim">${szo("Így játszd")}</p><ol><li>${szo("Koppints egy saját városodra, és toborozz katonákat.")}</li><li>${szo("Koppints egy szomszéd országra, és indokold meg a háborút.")}</li><li>${szo("Ha kész az indoklás, üzenj hadat.")}</li><li>${szo("Koppints a seregedre, nyomd meg a Sereg küldése gombot, aztán a célt.")}</li><li>${szo("Ha a város védtelen, pár nap alatt a tiéd lesz. A saját városaidban is hagyj őrséget!")}</li></ol>
    <p class="megj">${szo("Cél: a világ területeinek fele. A játék magától ment ezen az eszközön. Térkép: Natural Earth. Hegyek helye: Terrain Tiles (SRTM, GMTED2010, ETOPO1, GEBCO). Zászlók: flag-icons. 3D: Three.js.")}</p>`, [[szo("Vissza"), () => setSpeed(was)], [szo("Szín és zászló"), () => { lookAt = me(); win = "kinezet"; more = false; }], ...(secret ? [[szo("Csalókódok"), openSecret]] : []), [szo("Új játék"), () => safely(chooseCountry)], [szo("Kilépés"), () => safely(leave)]]);
};
const noSave = () => `<p>${szo("Nem sikerült menteni, mert ezen az eszközön nincs hely a mentésnek, vagy a böngésző nem engedi. Ha most kilépsz, ez a játék elvész.")}</p>`;
function safely(go) { if (save()) return go(); say(szo("Nem sikerült menteni"), noSave(), [[szo("Maradok"), null], [szo("Kilépek mentés nélkül"), go]]); }
$("kilep").onclick = () => { if (choosing || !g) return leave(); const was = speed; setSpeed(0); if (!save()) return safely(leave); say(szo("Kilépés"), `<p>${szo("A játékod el van mentve ezen az eszközön. A nyitóképen a Folytatás gombbal mehetsz tovább.")}</p>`, [[szo("Maradok"), () => setSpeed(was)], [szo("Kilépek"), leave]]); };

// ---------- start, save, loop
/** false: there was something to save, and it did not work. */
function save() { if (!g || choosing || g.s.over) return true; try { localStorage.setItem(SAVE, JSON.stringify({ n: map.terr.length, a: map.arcs.length, s: g.s })); return true; } catch { return false; } }
let warned = false;
const whole = (s) => s.terr?.length === map.terr.length && s.land?.length === map.countries.length && !!s.land[s.player]?.alive && Number.isInteger(s.day) && s.terr.every((t) => s.land[t.o] && Array.isArray(t.b)) && ["armies", "recruits", "claims", "events"].every((k) => Array.isArray(s[k])) && !!s.wars && !!s.market;
function saved() { try { const d = JSON.parse(localStorage.getItem(SAVE)); return d && d.n === map.terr.length && d.a === map.arcs.length && [2, 3, 4, 5, 6].includes(d.s.v) && whole(d.s) ? d.s : null; } catch { return null; } }
function open() { $("nyito").hidden = true; $("jatek").hidden = false; }
function offerSaved() { $("folytat").hidden = !saved(); }
function leave() { // back to the first picture; the game waits there under "Folytatás"
  save(); asks.length = 0; setSpeed(0); setOrder(null); setWalk(false); choosing = listing = more = false; g = null; win = ``; sel = -1; shown = ``; document.body.classList.remove("valaszt", "nyitva"); $("lap").hidden = true; $("hirek").innerHTML = ``; $("jatek").hidden = true; $("nyito").hidden = false; offerSaved();
}
function chooseCountry() {
  save(); asks.length = 0; setWalk(false); board.boss.show = false; choosing = true; win = ``; more = listing = false; g = null; sel = -1; setSpeed(0); setOrder(null); shown = ``; open(); document.body.classList.add("valaszt"); $("hirek").innerHTML = ``;
  rebuild(); lettering(); cities(); Object.assign(view, { x: 20, z: -120, d: board.maxD, yaw: 0 }); flyTo(70, -190, W < 820 ? 330 : 300, 2.4); panel();
}
function enter() {
  choosing = false; open(); document.body.classList.remove("valaszt"); $("ki").innerHTML = `${flagImg(me())}<b>${esc(nameOf(me()))}</b>`; shown = ``;
  setSpeed(0); win = ``; more = false; rebuild(); lettering(); cities(); { const c = sel >= 0 && ownerOf(sel) === me() ? sel : g.own[me()][0], p = board.spots[c], b = board.boss; b.x = p.x - 0.6 * p.s; b.z = p.z + 2.1 * p.s; b.y = 0; b.show = true; b.face = 0.4; } $("haza").click(); top(); askAgain(); news(); panel(); warned = !save(); if (warned) toast(szo("A játékot most nem lehet menteni ezen az eszközön."), "rossz");
}
function askAgain() { // questions that were open when the game was saved
  const s = g.s, L = s.land[me()], add = (kind, x) => { if (!s.events.some((e) => e.kind === kind)) s.events.push({ day: s.day, kind, ...x }); };
  if (s.offer) add("offer", { a: s.offer.from, b: me(), k: s.offer.k }); if (s.call) add("call", { a: s.call.from, b: s.call.foe }); if (s.proposal) add("propose", { a: s.proposal.from, k: s.proposal.k }); if (L.choose) add("vote", { a: me(), again: true });
}
function resume() {
  const s = saved(); if (!s) return offerSaved();
  try { g = M.loadGame(map, s); level = g.level; enter(); } catch (e) { console.error(e); leave(); $("folytat").hidden = true; $("hiba").hidden = false; $("hiba").textContent = szo("Ez a mentés megsérült, nem lehet folytatni. Kezdj új játékot."); }
}
function begin(c) { // there is room for one saved game only
  const s = saved(); if (!s) return start(c);
  say(szo("Új játék"), `<p>${szo("Van egy mentett játékod ({0}, {1}). Az új játék felülírja.", esc(map.countries[s.player].n), date(s.day))}</p>`, [[szo("Mégse"), null], [szo("Folytatom a régit"), resume], [szo("Új játék kezdése"), () => start(c)]]);
}
function start(c) {
  asks.length = 0; $("hiba").hidden = true; g = M.newGame(map, { player: c, level, seed: crypto.getRandomValues(new Int32Array(1))[0] }); sel = map.terr.findIndex((t) => t.o === c && t.cap);
  enter(); toast(szo("Nyomd meg az 1× gombot, és elindul az idő."));
}
let last = 0, lastReal = 0, acc = 0, dayPart = 0;
function loop(now) {
  const dt = Math.min(250, now - last); last = now;
  if (g && !choosing && speed && !$("ablak").open) {
    acc += dt; let ran = 0;
    while (acc >= DAY_MS[speed] && ran < 2 && speed) { acc -= DAY_MS[speed]; M.tick(g); ran++; news(); if (g && g.s.day % 10 === 0 && !save() && !warned) { warned = true; toast(szo("A játékot most nem lehet menteni ezen az eszközön."), "rossz"); } }
    if (ran && g) { top(); cities(); if (!held) panel(); }
    dayPart = g && speed ? Math.min(1, acc / DAY_MS[speed]) : 0;
  }
  if (!$("jatek").hidden) { const q = Math.min(0.1, dt / 1000); flyStep(q); walkStep(q); if (now - nameWait > 1200) { nameWait = now; lettering(); } gather(); board.frame(q, units, fights, speed > 0 && !choosing, (now - lastReal) / 1000); lastReal = now; draw(); }
  requestAnimationFrame(loop);
}
addEventListener("visibilitychange", () => { if (document.hidden) { save(); setSpeed(0); } });
addEventListener("pagehide", save);
try {
  map = localMap(await (await fetch("terkep.json")).json()); prepare(); BASE = countryColours(map); HUE = map.countries.map((c, i) => (look.c[c.id] ? toLinear(look.c[c.id]) : BASE[i]));
  const pw = map.countries.map((c) => Math.sqrt(c.pop) * Math.sqrt(c.gdp)), order2 = [...pw].sort((a, b) => a - b); map.power = pw.map((p) => order2.indexOf(p) / pw.length);
  const bar = $("ujJatek"), word = bar.textContent; bar.disabled = true; bar.textContent = szo("Töltés…");
  try { board = await createBoard(cv, map, { phone: small, onProgress: (p) => { bar.textContent = `${szo("Töltés… {0}%", Math.round(p * 100))}`; } }); } catch (e) { console.error(e); throw new Error("3D"); }
  view = board.view; board.onFlag = (c) => { const i = flag(c); if (i.complete && i.naturalWidth) board.setFlag(c, i); }; $("jatek").hidden = false; resize(); rebuild(); lettering(); cities(); await new Promise((r) => setTimeout(r, 30)); board.warm(); $("jatek").hidden = true; bar.disabled = false; bar.textContent = word; resize(); addEventListener("resize", resize);
  $("ujJatek").onclick = chooseCountry; offerSaved();
  $("folytat").onclick = resume;
  window.nova = { get g() { return g; }, map, view, M, Pol, Ex, Fl, board, setWalk, boss: board.boss, stopFly() { fly = null; }, screen: (t) => pos(t) };
  requestAnimationFrame(loop);
} catch (e) { $("hiba").hidden = false; $("hiba").textContent = e.message === "3D" ? szo("A 3D tábla nem indult el. Frissítsd az oldalt, vagy próbáld újabb böngészőben.") : szo("Nem sikerült betölteni a térképet. Frissítsd az oldalt."); console.error(e); }
