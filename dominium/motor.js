// NOVA game rules. No drawing, no browser calls, no Math.random: the same state plus the
// same commands always give the same result, so a server can run it for online play later.
//
//   const g = newGame(map, { player: 77, level: 1, seed: 1 });
//   command(g, 77, { type: "recruit", t: 12, n: 5 });   // null = done, string = why not
//   tick(g);                                            // one day
//
// Units: men in thousands, money in millions, map distance in map units (40 = 1 degree).

import { szo } from "./nyelv.js";
import * as Pol from "./politika.js";
import * as Ex from "./tozsde.js";
import * as Fl from "./flotta.js";

export const RULES = {
  menPrice: 5, upkeep: 0.04, recruitDays: 8, justifyCost: 40, justifyDays: 12, claimDays: 90,
  truceDays: 180, maxFort: 5, maxLevel: 5, fee: 0.1, keepDays: 10, winShare: 0.5, captureCost: 6,
  tax: 20, maxTax: 50, dealCost: 30, maxDeals: 6, dealTax: 0.02, years: [1, 2, 5], capDays: 180, lateDays: 60, badDays: 1825,
};
export const LEVELS = [
  // ai: how often neighbours start wars; grace: days before anyone may turn on the player; edge: how much stronger they want to be first
  // skill 1: plans attacks together, saves its towns, picks the best target (nobody gets extra money or men)
  { hu: szo("Könnyű"), ai: 0.12, grace: 730, edge: 3, skill: 0 }, { hu: szo("Közepes"), ai: 0.3, grace: 365, edge: 2.2, skill: 1 }, { hu: szo("Nehéz"), ai: 1, grace: 120, edge: 1.6, skill: 1 }, { hu: szo("Legendás"), ai: 3, grace: 60, edge: 1.25, skill: 1 },
];
/** Cheats, for fun. once: happens at once; the others switch on and off. They live in the saved state, so everyone in an online room would play by the same rules. */
export const CHEATS = [
  { id: "money", hu: szo("Kincseskamra"), txt: szo("+10 000 M pénz"), once: 1 }, { id: "men", hu: szo("Népfelkelés"), txt: szo("+500 ezer besorozható ember"), once: 1 }, { id: "dip", hu: szo("Aranynyelv"), txt: szo("200 diplomácia"), once: 1 }, { id: "goods", hu: szo("Tele raktár"), txt: szo("300 napi készlet mindenből"), once: 1 },
  { id: "free", hu: szo("Ingyen építés"), txt: szo("Az építés és a toborzás semmibe sem kerül") }, { id: "fast", hu: szo("Villámtempó"), txt: szo("Gyors menet, toborzás és foglalás") }, { id: "hero", hu: szo("Legyőzhetetlen sereg"), txt: szo("A katonáid nem vesznek el, és háromszor akkorát ütnek") }, { id: "calm", hu: szo("Békebura"), txt: szo("Senki sem üzen neked hadat") }, { id: "any", hu: szo("Szabad hadüzenet"), txt: szo("Indoklás nélkül, bárki ellen") },
];
export const cheat = (g, c, id) => !!g.s.mods?.[c]?.[id];
export const menPrice = (g, c) => (cheat(g, c, "free") ? 0 : RULES.menPrice * Pol.gov(g.s.land[c]).price);

// ---------- goods and buildings
// Prices are in thousands per unit. Everything a place makes or needs grows with the square root of its people.
export const GOODS = [
  { id: "food", hu: szo("Élelem"), price: 20, need: 0.8 }, { id: "energy", hu: szo("Energia"), price: 45, need: 0.5 },
  { id: "metal", hu: szo("Fém"), price: 35, need: 0.05 }, { id: "machine", hu: szo("Gép"), price: 200, need: 0.05 }, { id: "chip", hu: szo("Chip"), price: 300, need: 0.02 },
];
export const BUILD = [
  { id: "farm", hu: szo("Farm"), good: 0, out: 0.3 }, { id: "power", hu: szo("Erőmű"), good: 1, out: 0.24 }, { id: "mine", hu: szo("Bánya"), good: 2, out: 0.24 },
  { id: "factory", hu: szo("Gyár"), good: 3, out: 0.08, use: [0, 1, 2] }, { id: "lab", hu: szo("Labor"), good: 4, out: 0.04, use: [0, 2, 1] }, { id: "market", hu: szo("Piac"), good: -1, tax: 0.12 },
];
const STAR = [0.4, 0.8, 1.2, 1.7], WILD = [0.25, 0.08, 0.04]; // what a star rating is worth, and what grows without buildings
export const ARMY_FOOD = 0.6;

function rnd(s) { // mulberry32, state kept in the game
  s.rng = (s.rng + 0x6d2b79f5) | 0;
  let t = Math.imul(s.rng ^ (s.rng >>> 15), 1 | s.rng);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const key = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`);

export function newGame(map, { player, level = 1, seed = 1 }) {
  const s = {
    v: 4, day: 0, rng: seed | 0, player, level, nextArmy: 1, over: null,
    terr: map.terr.map((t) => ({ o: t.o, fort: t.cap ? 1 : 0, b: [0, 0, 0, 0, 0, 0], calm: 0, occ: 0, by: -1 })),
    land: map.countries.map(() => ({ money: 0, men: 0, dip: 60, alive: true, stock: [0, 0, 0, 0, 0], keep: GOODS.map(() => RULES.keepDays), short: [0, 0, 0, 0, 0], trade: 0, tax: RULES.tax, happy: 65, lastWar: 0, bad: 0 })),
    market: { price: GOODS.map((x) => x.price), stock: [0, 0, 0, 0, 0], made: [0, 0, 0, 0, 0], need: [0, 0, 0, 0, 0] },
    armies: [], recruits: [], wars: {}, claims: [], truces: {}, events: [], loans: [], nextLoan: 1, deals: [],
  };
  const g = { s, map };
  Pol.setupPolitics(g);
  index(g);
  settle(g);
  s.land.forEach((c, i) => {
    const st = stats(g, i);
    c.money = Math.round(st.gross * 40);
    c.men = st.maxMen * 0.6;
    const cap = map.terr.findIndex((t) => t.o === i && t.cap);
    const own = g.own[i];
    addArmy(g, i, cap, Math.max(1, Math.round(st.maxMen * 0.2)));
    const edge = own.filter((t) => t !== cap && map.terr[t].l.some((n) => map.terr[n].o !== i));
    for (const t of edge) {
      const n = Math.round((st.maxMen * 0.2) / edge.length);
      if (n >= 1) addArmy(g, i, t, n);
    }
  });
  firstDeals(g);
  Ex.setupFirms(g);
  Fl.setupFleet(g); Fl.indexFleet(g);
  return g;
}
export function loadGame(map, s) {
  if (s.v === 2) { s.v = 3; s.loans = []; s.nextLoan = 1; s.deals = []; for (const L of s.land) Object.assign(L, { tax: RULES.tax, happy: 65, lastWar: s.day, bad: 0 }); } // saved before taxes and loans existed
  const g = { s, map }; if (s.v === 3) Pol.setupPolitics(g); index(g); if (s.v === 4) Ex.setupFirms(g); if (s.v === 5) Fl.setupFleet(g); Fl.indexFleet(g); return g;
}

function index(g) {
  g.gift ||= g.map.terr.map((t) => gifts(g.map, t));
  g.w ||= g.map.terr.map((t) => Math.sqrt(t.pop));
  g.own = g.s.land.map(() => []);
  g.s.terr.forEach((t, i) => g.own[t.o].push(i));
  g.shore ||= shores(g.map);
  g.recount = () => countDeals(g);
  countDeals(g);
  Pol.indexPolitics(g);
}
function addArmy(g, o, at, n) {
  const a = { id: g.s.nextArmy++, o, at, n, path: [], p: 0, sea: 0 };
  g.s.armies.push(a);
  return a;
}
const say = (g, kind, data) => { g.s.events.push({ day: g.s.day, kind, ...data }); if (g.s.events.length > 400) g.s.events.splice(0, 200); };

/** Food, energy and metal stars (0-3) of a place. Invented for the game, fixed for each place; not real data. */
function gifts(map, t) {
  let h = 2166136261;
  for (const ch of map.countries[t.o].id + t.n) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  const roll = (k) => { let x = Math.imul(h ^ (k * 0x9e3779b1), 0x85ebca6b); x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };
  const lat = Math.abs(t.c[1]) / 40, wide = t.km > 60000 ? 0.12 : 0, star = (v) => (v < 0.18 ? 0 : v < 0.55 ? 1 : v < 0.85 ? 2 : 3);
  return [star(roll(1) - (lat > 58 ? 0.4 : 0) + (t.pop / t.km > 0.05 ? 0.08 : -0.08)), star(roll(2) + wide), star(roll(3) + wide)];
}
export const slots = (g, t) => { const p = g.map.terr[t].pop; return p < 800 ? 1 : p < 3000 ? 2 : 3; };
/** Beyond the first places two more can be opened in every town, for a price. */
export const maxSlots = (g, t) => slots(g, t) + 2;
const calmed = (g, t) => (g.s.terr[t].calm > 0 ? 0.4 : 1);
/** What one level of a building makes here in a day. */
export const output = (g, t, k) => { const b = BUILD[k]; return b.good < 0 ? 0 : b.out * g.w[t] * (b.good < 3 ? STAR[g.gift[t][b.good]] : 1) * calmed(g, t) * Pol.makeMult(g.s.land[g.s.terr[t].o], k); };
const levels = (b) => b[0] + b[1] + b[2] + b[3] + b[4] + b[5];

/** People use more of what is cheap and less of what is dear; this keeps the world market from getting stuck. */
const thirst = (g, k) => Math.min(1.35, Math.max(0.75, Math.pow(GOODS[k].price / g.s.market.price[k], k ? 0.45 : 0.25)));

/** A country's day before trade: what it makes, what it needs. */
export function balance(g, c) {
  const L = g.s.land[c], made = [0, 0, 0, 0, 0], need = [0, 0, 0, 0, 0], use = GOODS.map((x, k) => x.need * thirst(g, k)), law = GOODS.map((_, k) => Pol.makeMult(L, k));
  for (const t of g.own[c]) {
    const w = g.w[t], b = g.s.terr[t].b, z = calmed(g, t);
    for (let k = 0; k < 5; k++) need[k] += use[k] * w;
    for (let k = 0; k < 3; k++) made[k] += (WILD[k] * w * z + (b[k] ? BUILD[k].out * w * z * b[k] * law[k] : 0)) * STAR[g.gift[t][k]];
    for (let k = 3; k < 5; k++) if (b[k]) {
      const n = BUILD[k].out * w * z * b[k], u = BUILD[k].use;
      need[1] += n * u[1]; need[2] += n * u[2];
      made[k] += n * law[k] * (1 - Math.max(L.short[1], L.short[2]));
    }
  }
  return { made, need };
}
/** Share lost on every trade; market halls lower it. */
export const fee = (g, c) => { let n = 0; for (const t of g.own[c]) n += g.s.terr[t].b[5]; return (RULES.fee * (Pol.has(g.s.land[c], "trade") ? 0.5 : 1)) / (1 + (2 * n) / Math.max(1, g.own[c].length)) + g.emb[c] + (g.block ? 0.3 * g.block[c] : 0); };

/** The first buildings: rich places get higher levels, and the kind the world lacks most goes first. */
function settle(g) {
  const s = g.s, made = [0, 0, 0, 0, 0], need = [0, 0, 0, 0, 0];
  g.w.forEach((w, t) => { for (let k = 0; k < 5; k++) { need[k] += GOODS[k].need * w; if (k < 3) made[k] += WILD[k] * w * STAR[g.gift[t][k]]; } });
  for (const c of s.land.keys()) need[0] += stats(g, c).maxMen * 0.4 * ARMY_FOOD;
  const order = g.w.map((w, t) => t).sort((a, b) => g.w[b] - g.w[a] || a - b);
  for (let round = 0; round < 3; round++) for (const t of order) {
    if (round >= slots(g, t)) continue;
    const m = g.map.terr[t], rich = m.gdp / Math.max(1, m.pop), lvl = rich > 25 ? 3 : rich > 6 ? 2 : 1, b = s.terr[t].b;
    let best = -1, bs = 0;
    for (let k = 0; k < 5; k++) {
      if (b[k] || (k > 2 && rich < 4)) continue;
      const lack = 1.03 - made[k] / need[k], v = lack * (k < 3 ? STAR[g.gift[t][k]] : 1.2);
      if (v > bs) { bs = v; best = k; }
    }
    if (best < 0) { if (rich > 25) b[5] = 1; continue; }
    b[best] = lvl;
    const n = output(g, t, best) * lvl; made[best] += n;
    if (best > 2) { need[1] += n * BUILD[best].use[1]; need[2] += n * BUILD[best].use[2]; }
  }
  // then raise levels where the world would still go short
  for (let pass = 0; pass < 4; pass++) for (const k of [3, 4, 2, 1, 0]) for (const t of order) {
    if (made[k] >= need[k]) break;
    const b = s.terr[t].b; if (!b[k] || b[k] > pass + 1 || (k < 3 && g.gift[t][k] < 2)) continue;
    b[k]++; const n = output(g, t, k); made[k] += n;
    if (k > 2) { need[1] += n * BUILD[k].use[1]; need[2] += n * BUILD[k].use[2]; }
  }
  s.land.forEach((L, c) => { const x = balance(g, c); L.stock = x.need.map((n) => n * RULES.keepDays); });
  s.market.stock = need.map((n) => n * 30);
}

/** One day of making, using and trading. Only what somebody sold can be bought. */
function trade(g, army) {
  const s = g.s, m = s.market, n = s.land.length, want = [0, 0, 0, 0, 0], buy = new Array(n), sold = new Map();
  m.made = g.fm.made; m.need = g.fm.need; // companies have already worked today
  for (let c = 0; c < n; c++) {
    const L = s.land[c]; if (!L.alive) continue;
    const x = balance(g, c), cut = 1 - fee(g, c), b = [0, 0, 0, 0, 0];
    x.need[0] += army[c] * ARMY_FOOD; L.trade = 0;
    for (let k = 0; k < 5; k++) {
      m.made[k] += x.made[k]; m.need[k] += x.need[k];
      const hold = x.need[k] * L.keep[k], left = L.stock[k] + x.made[k] - x.need[k];
      if (left > hold) { const sell = left - hold; L.stock[k] = hold; m.stock[k] += sell; L.trade += (sell * m.price[k] * cut) / 1000; if (g.dealN[c]) { if (!sold.has(c)) sold.set(c, [0, 0, 0, 0, 0]); sold.get(c)[k] = sell; } }
      else { L.stock[k] = left; b[k] = Math.max(0, -left) + Math.max(0, hold - Math.max(0, left)) * 0.1; }
    }
    // no money, no goods
    L.money += L.trade;
    let cost = 0; for (let k = 0; k < 5; k++) cost += (b[k] * m.price[k] * (2 - cut)) / 1000;
    // a poor country never spends its last coin on goods: part of the tax stays for building a way out
    let tax = 0; for (const t of g.own[c]) tax += income(g, t);
    const purse = Math.min(L.money, Math.max(L.trade + tax * 0.6, L.money - tax * 30));
    if (cost > purse) { const f = Math.max(0, purse) / cost; for (let k = 0; k < 5; k++) b[k] *= f; }
    for (let k = 0; k < 5; k++) want[k] += b[k];
    buy[c] = { b, need: x.need, dear: 2 - cut };
  }
  const part = want.map((w, k) => (w > m.stock[k] ? m.stock[k] / w : 1));
  for (let c = 0; c < n; c++) if (buy[c]) {
    const L = s.land[c], { b, need, dear } = buy[c];
    for (let k = 0; k < 5; k++) {
      const got = b[k] * part[k], pay = (got * m.price[k] * dear) / 1000;
      buy[c].b[k] = got; m.stock[k] = Math.max(0, m.stock[k] - got); L.stock[k] += got; L.money -= pay; L.trade -= pay;
      const miss = L.stock[k] < 0 ? Math.min(1, -L.stock[k] / Math.max(1e-9, need[k])) : 0;
      if (L.stock[k] < 0) L.stock[k] = 0;
      L.short[k] = miss < 0.001 ? 0 : miss;
    }
    if (L.money < 0) L.money = 0;
  }
  // partners with a contract trade with each other first, and nobody takes a fee
  for (const d of s.deals) {
    d.vol = 0;
    for (const [a, b] of [[d.a, d.b], [d.b, d.a]]) { const from = sold.get(a), to = buy[b]?.b; if (from && to) for (let k = 0; k < 5; k++) { const q = Math.min(from[k], to[k]); if (!(q > 0)) continue; from[k] -= q; to[k] -= q; const v = (q * m.price[k]) / 1000, A = v * (buy[a].dear - 1), B = v * (buy[b].dear - 1); s.land[a].money += A; s.land[a].trade += A; s.land[b].money += B; s.land[b].trade += B; d.vol += v; } }
  }
  for (let k = 0; k < 5; k++) {
    const goal = GOODS[k].price * Math.min(3, Math.max(0.5, (m.need[k] / Math.max(1e-9, m.made[k])) * Math.sqrt((m.need[k] * 30) / Math.max(1, m.stock[k]))));
    m.price[k] = Math.min(m.price[k] * 1.03, Math.max(m.price[k] * 0.97, goal));
  }
}
/** Tax of one place in a day, in millions. */
/** What a place brings in at the usual tax. */
const usual = (g, t) => { const L = g.s.land[g.s.terr[t].o]; return (Math.sqrt(g.map.terr[t].gdp) / 60) * Pol.taxMult(L) * will(L) * (1 + RULES.dealTax * Math.min(5, g.dealN[g.s.terr[t].o])) * (1 + BUILD[5].tax * g.s.terr[t].b[5]) * calmed(g, t) * (g.closed?.has(t) ? 0.7 : 1) * (1 - 0.3 * L.short[0] - 0.3 * L.short[1]); };
export const income = (g, t) => usual(g, t) * (g.s.land[g.s.terr[t].o].tax / RULES.tax);
/** A country's strength in money for loans and peace terms: the tax slider, which moves freely, must not change it. */
export const means = (g, c) => { let n = 0; for (const t of g.own[c]) n += usual(g, t); return n; };

// ---------- people: tax and satisfaction
/** How willing people are to pay and to serve: 1 while they are fairly content, 0.4 at the worst. */
export const will = (L) => 0.4 + 0.6 * Math.min(1, L.happy / 60);
/** Where satisfaction is heading and why; every part can be shown to the player. */
export function mood(g, c, war = -1) {
  const s = g.s, L = s.land[c], own = g.own[c];
  if (war < 0) { war = 0; for (const [k, w] of Object.entries(s.wars)) if (k.split("-").map(Number).includes(c)) war = Math.max(war, s.day - w.day); }
  let rough = 0; for (const t of own) if (s.terr[t].calm > 0) rough++;
  const parts = {
    tax: L.tax > RULES.tax ? (RULES.tax - L.tax) * 2 : RULES.tax - L.tax, food: L.short[0] ? -40 * L.short[0] : 3, energy: L.short[1] ? -25 * L.short[1] : 2,
    war: -Math.min(25, war / 12), peace: war ? 0 : Math.min(10, (s.day - L.lastWar) / 36), deals: 2 * Math.min(5, g.dealN[c]), rough: (-20 * rough) / Math.max(1, own.length),
    gov: Pol.gov(L).happy, laws: L.laws.reduce((n, id) => n + Pol.LAWS.find((x) => x.id === id).happy, 0), vote: Math.max(-25, Math.min(25, L.cheer)),
  };
  let goal = 55; for (const k in parts) goal += parts[k];
  return { goal: Math.max(0, Math.min(100, goal)), parts };
}

// ---------- trade contracts
/** Countries with a sea coast. The Caspian is a lake: from there no ship gets out. */
function shores(map) {
  const out = new Set(); for (const [t, x] of map.terr.entries()) if (!["KAZ", "TKM", "UZB", "AZE"].includes(map.countries[x.o].id)) for (const ring of x.r) for (const j of ring) if (map.arcs[j < 0 ? ~j : j][1].length < 2) { out.add(t); break; }
  return out;
}
function countDeals(g) { g.dealN = g.s.land.map(() => 0); for (const d of g.s.deals || []) { g.dealN[d.a]++; g.dealN[d.b]++; } }
export const deal = (g, a, b) => g.s.deals.find((d) => (d.a === a && d.b === b) || (d.a === b && d.b === a));
function endDeal(g, a, b) { const d = deal(g, a, b); if (!d) return; g.s.deals = g.s.deals.filter((x) => x !== d); countDeals(g); if (a === g.s.player || b === g.s.player) say(g, "undeal", { a, b }); }
const landNear = (g, a, b) => g.own[a].some((t) => g.map.terr[t].l.some((n) => g.s.terr[n].o === b));
const coastal = (g, c) => g.own[c].some((t) => g.shore.has(t));
/** null when b would sign with c, else the reason. */
export function dealWhy(g, c, b) {
  const s = g.s;
  if (deal(g, c, b)) return "hasDeal";
  if (atWar(g, c, b)) return "atWar";
  if (g.dealN[c] >= RULES.maxDeals) return "dealsFull";
  if (g.dealN[b] >= RULES.maxDeals) return "theirsFull";
  if (claim(g, c, b) || claim(g, b, c) || truceLeft(g, c, b) || Pol.embargo(g, c, b) || Pol.embargo(g, b, c) || Pol.relation(g, c, b) < -20) return "cold";
  if (s.land[c].bad > s.day) return "trust";
  if (!landNear(g, c, b) && !(coastal(g, c) && coastal(g, b))) return "noWay";
  if (s.land[c].dip < RULES.dealCost) return "dealDip";
  return null;
}
const seat = (g, c) => { const own = g.own[c]; return g.map.terr[own.find((t) => g.map.terr[t].cap) ?? own[0]].c; };
/** Possible partners, the most useful first: big and near. */
export function partners(g, c) {
  if (!g.own[c].length) return [];
  const p = seat(g, c), size = (b) => { let n = 0; for (const t of g.own[b]) n += Math.sqrt(g.map.terr[t].gdp); return n; }, v = new Map();
  g.s.land.forEach((L, b) => { if (b === c || !L.alive) return; const q = seat(g, b); v.set(b, Math.sqrt(size(b)) / (400 + Math.hypot(p[0] - q[0], p[1] - q[1])) * (landNear(g, c, b) ? 1.5 : 1)); });
  return [...v.keys()].sort((a, b) => v.get(b) - v.get(a) || a - b);
}
/** The world does not start from nothing: most countries already have a partner or two. The player signs their own. */
function firstDeals(g) {
  g.s.land.forEach((L, c) => { if (c === g.s.player) return; const d = L.dip; L.dip = 999; for (const b of partners(g, c).slice(0, 8)) { if (g.dealN[c] >= 2) break; if (b !== g.s.player && g.dealN[b] < 4 && !dealWhy(g, c, b)) { g.s.deals.push({ a: c, b, day: 0, vol: 0 }); countDeals(g); } } L.dip = d; });
}

// ---------- loans: simple interest, paid back in equal daily parts. from -1 is the Nova Bank.
const RATE = { A: 3, B: 5, C: 9, D: 15 };
const grossOf = (g, c) => { let n = 0; for (const t of g.own[c]) n += income(g, t); return n; };
export const owed = (g, c) => g.s.loans.reduce((n, l) => n + (l.to === c ? l.left : 0), 0);
export const totalBack = (sum, rate, years) => sum * (1 + (rate / 100) * years);
export const dailyPay = (sum, rate, years) => totalBack(sum, rate, years) / (365 * years);
/** What loans bring (+) or take (-) in a day. */
export const loanFlow = (g, c) => { let n = 0; for (const l of g.s.loans) if (l.from < 0 || !atWar(g, l.from, l.to)) { if (l.to === c) n -= Math.min(l.pay, l.left); else if (l.from === c && !l.late) n += Math.min(l.pay, l.left); } return n; };
/** The most a country may owe: 180 days of income. */
export const loanRoom = (g, c) => Math.max(0, Math.floor(means(g, c) * RULES.capDays - owed(g, c)));
export function rating(g, c) {
  const s = g.s, L = s.land[c]; if (L.bad > s.day) return "D";
  const x = (2 * owed(g, c)) / Math.max(0.01, means(g, c) * RULES.capDays) + 0.35 * enemies(g, c).length + (s.loans.some((l) => l.to === c && l.late > 0) ? 1 : 0);
  return x < 0.4 ? "A" : x < 1 ? "B" : x < 1.8 ? "C" : "D";
}
/** Who would lend this much, the cheapest first. */
export function offers(g, c, sum, years) {
  const s = g.s, out = []; if (!(sum >= 1) || !RULES.years.includes(years) || sum > loanRoom(g, c)) return out;
  const mark = rating(g, c), near = neighbours(g, c);
  if (mark !== "D") out.push({ from: -1, rate: RATE[mark] + 3 });
  s.land.forEach((L, b) => {
    if (b === c || b === s.player || !L.alive || atWar(g, b, c) || claim(g, b, c) || claim(g, c, b)) return;
    const friend = deal(g, b, c); if (!friend && (!near.has(b) || mark === "D")) return;
    if (L.money - sum < grossOf(g, b) * 30 || sum > L.money / 2) return;
    out.push({ from: b, rate: Math.max(1, RATE[mark] + (friend ? -1 : ((b * 7 + c * 3) % 3))) });
  });
  out.sort((a, b) => a.rate - b.rate || b.from - a.from); let n = 0; return out.filter((o) => o.from < 0 || n++ < 4); // the bank is always on the list
}
/** Terms under which b takes a loan from c, or the reason why not. */
export function lendTerms(g, c, b, sum, years) {
  const L = g.s.land[b]; if (!L?.alive || b === c) return "target";
  if (!(sum >= 1) || !RULES.years.includes(years)) return "amount";
  if (atWar(g, b, c)) return "atWar";
  if (sum > g.s.land[c].money / 2) return "half";
  const gross = grossOf(g, b), mark = rating(g, b), rate = RATE[mark];
  if (L.money > gross * 60) return "rich";
  if (sum > loanRoom(g, b) || dailyPay(sum, rate, years) - loanFlow(g, b) > gross * 0.2) return "tooMuch";
  return { rate, mark };
}
function newLoan(g, from, to, sum, years, rate) {
  const s = g.s; if (from >= 0) s.land[from].money -= sum; s.land[to].money += sum;
  s.loans.push({ id: s.nextLoan++, from, to, sum, years, rate, left: totalBack(sum, rate, years), pay: dailyPay(sum, rate, years), late: 0 });
}
function pay(g) {
  const s = g.s; let done = false;
  for (const l of s.loans) {
    if (l.from >= 0 && atWar(g, l.from, l.to)) continue; // waits until peace
    const L = s.land[l.to], n = Math.min(l.pay, l.left);
    if (L.money >= n) { L.money -= n; l.left -= n; if (l.from >= 0) s.land[l.from].money += n; if (l.late > 0) l.late--; if (l.left < 1e-6) { done = true; if (l.to === s.player || l.from === s.player) say(g, "paid", { a: l.to, b: l.from, sum: l.sum }); } continue; }
    l.left += n * 0.2; l.late++;
    if (l.late === 1 && l.to === s.player) say(g, "late", { a: l.to });
    if (l.late > RULES.lateDays) { // bankrupt: half of every debt is lost, and trust with it
      for (const x of s.loans) if (x.to === l.to) { x.left /= 2; x.pay /= 2; x.late = 0; if (x.from >= 0 && !claim(g, x.from, x.to) && !truceLeft(g, x.from, x.to) && !atWar(g, x.from, x.to)) s.claims.push({ a: x.from, b: x.to, left: 0, till: s.day + RULES.claimDays }); }
      L.bad = s.day + RULES.badDays; L.happy = Math.max(0, L.happy - 20); if (l.to === s.player || s.loans.some((x) => x.to === l.to && x.from === s.player)) say(g, "broke", { a: l.to });
    }
  }
  if (done) s.loans = s.loans.filter((l) => l.left >= 1e-6);
}
/** Debt goes with the land: each place takes its share to the new owner. */
function moveDebt(g, old, c) {
  const s = g.s, part = 1 / Math.max(1, g.own[old].length), add = [];
  for (const l of s.loans) if (l.to === old) {
    const n = l.left * part, q = l.pay * part; l.left -= n; l.pay -= q; if (n < 0.01 || l.from === c) continue; // a winner owes nothing to itself
    const same = s.loans.find((x) => x.to === c && x.from === l.from && x.moved); if (same) { same.left += n; same.pay += q; same.sum += l.sum * part; } else { const have = add.find((x) => x.from === l.from); if (have) { have.left += n; have.pay += q; have.sum += l.sum * part; } else add.push({ ...l, id: s.nextLoan++, to: c, left: n, pay: q, sum: l.sum * part, late: 0, moved: 1 }); }
  }
  s.loans.push(...add); s.loans = s.loans.filter((l) => l.left >= 1e-6);
}

export function stats(g, c) {
  let gross = 0, maxMen = 0, army = 0;
  for (const t of g.own[c]) { gross += income(g, t); maxMen += Math.sqrt(g.map.terr[t].pop) * 0.25 * (g.s.terr[t].calm > 0 ? 0.4 : 1); }
  for (const a of g.s.armies) if (a.o === c) army += a.n;
  for (const r of g.s.recruits) if (r.o === c) army += r.n;
  return { gross, maxMen: Math.max(3, maxMen * Pol.menMult(g.s.land[c])), army, trade: g.s.land[c].trade, firm: g.s.land[c].firm || 0, debt: loanFlow(g, c), net: gross + (g.s.land[c].firm || 0) + g.s.land[c].trade - army * RULES.upkeep - (g.armsUp ? g.armsUp[c] : 0) + loanFlow(g, c), count: g.own[c].length };
}
export const atWar = (g, a, b) => a !== b && !!g.s.wars[key(a, b)];
export const enemies = (g, c) => Object.keys(g.s.wars).map((k) => k.split("-").map(Number)).filter((p) => p.includes(c)).map((p) => (p[0] === c ? p[1] : p[0]));
export const truceLeft = (g, a, b) => Math.max(0, (g.s.truces[key(a, b)] || 0) - g.s.day);
export const claim = (g, a, b) => g.s.claims.find((x) => x.a === a && x.b === b);
export const links = (g, t) => g.map.terr[t].l.concat(g.map.terr[t].s);
export function neighbours(g, c) {
  const out = new Set();
  for (const t of g.own[c]) for (const n of links(g, t)) if (g.s.terr[n].o !== c) out.add(g.s.terr[n].o);
  return out;
}
/** Price of the next level: money, and goods from the third level on. Missing goods are bought on the world market. */
export function price(g, t, k) { // k: number of a building, or "fort"
  if (cheat(g, g.s.terr[t].o, "free")) return { money: 0, goods: [0, 0, 0, 0, 0], scarce: false };
  const x = g.s.terr[t], L = g.s.land[x.o], w = g.w[t], n = k === "fort" ? x.fort : x.b[k], goods = [0, 0, 0, 0, 0];
  let money = k === "fort" ? 60 * (n + 1) : (30 + 2.2 * w) * (1 + 0.35 * n) * Pol.gov(L).build;
  if (k !== "fort" && !n) money += (40 + 1.5 * w) * Math.max(0, x.b.filter((q) => q > 0).length - slots(g, t) + 1); // opening a new place
  if (k === "fort") goods[2] = 40 * (n + 1);
  else { if (n >= 2) goods[3] = 0.4 * w * (n - 1); if (n >= 4) goods[4] = 0.3 * w; }
  let scarce = false;
  for (let i = 0; i < 5; i++) if (goods[i] > L.stock[i]) { const miss = goods[i] - L.stock[i]; money += (miss * g.s.market.price[i] * (1 + RULES.fee)) / 1000; if (miss > g.s.market.stock[i]) scarce = true; }
  return { money: Math.round(money), goods, scarce };
}
/** What one more level would earn in a day at today's prices, in millions. */
export function profit(g, t, k) {
  const b = BUILD[k], p = g.s.market.price;
  if (b.good < 0) { const L = g.s.land[g.s.terr[t].o]; return (Math.sqrt(g.map.terr[t].gdp) / 60) * b.tax * calmed(g, t) * (L.tax / RULES.tax) * will(L); }
  return (output(g, t, k) * (p[b.good] - (b.use ? b.use[1] * p[1] + b.use[2] * p[2] : 0))) / 1000;
}
/** The best thing to build in a country, or null. */
export function advise(g, c, spare = Infinity, only = -1) {
  let best = null;
  const lack = g.s.land[c].short;
  for (const t of g.own[c]) {
    const x = g.s.terr[t]; if (x.by >= 0 || x.calm > 0) continue;
    const free = x.b.filter((n) => n > 0).length < maxSlots(g, t);
    for (let k = 0; k < 6; k++) {
      if ((only >= 0 && k !== only) || x.b[k] >= RULES.maxLevel || (!x.b[k] && !free)) continue;
      const cost = price(g, t, k); if (cost.scarce || cost.money > spare) continue;
      const v = (profit(g, t, k) * (1 + (k < 5 ? 3 * lack[k] : 0))) / Math.max(1, cost.money);
      if (v > 0 && (!best || v > best.v)) best = { t, k, v, money: cost.money, days: Math.round(1 / v) };
    }
  }
  return best && (only >= 0 || best.days < 1500) ? best : null;
}
export function stepDays(g, a, b) {
  const p = g.map.terr[a].c, q = g.map.terr[b].c;
  const sea = !g.map.terr[a].l.includes(b);
  return Math.max(2, Math.ceil(Math.hypot(p[0] - q[0], p[1] - q[1]) / (sea ? 90 : 50))) + (sea ? 3 : 0);
}
/** Days an unopposed army needs to take a place. */
export const occupyDays = (t) => 5 + 3 * t.fort;
/** Own land or an ally's: no fight needed to pass. */
export const friendly = (g, c, t) => g.s.terr[t].o === c || g.ally[c].has(g.s.terr[t].o);
const passable = (g, c, t) => friendly(g, c, t) || atWar(g, c, g.s.terr[t].o);

/** Cheapest route over own and enemy land; enemy land is only entered when needed. */
export function route(g, c, from, to) {
  if (from === to || !passable(g, c, to)) return null;
  const best = new Map([[from, 0]]), prev = new Map(), open = [[0, from]], done = new Set();
  while (open.length) {
    let k = 0;
    for (let i = 1; i < open.length; i++) if (open[i][0] < open[k][0]) k = i;
    const [d, t] = open[k];
    open[k] = open[open.length - 1]; open.pop();
    if (done.has(t)) continue;
    done.add(t);
    if (t === to) { const path = []; for (let x = to; x !== from; x = prev.get(x)) path.unshift(x); return path; }
    for (const n of links(g, t)) {
      if (done.has(n) || !passable(g, c, n)) continue;
      const nd = d + stepDays(g, t, n) + (friendly(g, c, n) ? 0 : 12);
      if (nd < (best.get(n) ?? Infinity)) { best.set(n, nd); prev.set(n, t); open.push([nd, n]); }
    }
  }
  return null;
}

const WHOLE = ["t", "to", "on", "at", "army", "from", "foe"], NUMBER = ["n", "sum", "years", "days", "rate", "r"], BY_KIND = ["build", "raze", "found", "gov", "keep"];
export function command(g, c, m) {
  const s = g.s, me = s.land[c];
  if (WHOLE.some((q) => m[q] !== undefined && !Number.isInteger(m[q])) || NUMBER.some((q) => m[q] !== undefined && !Number.isFinite(m[q])) || (BY_KIND.includes(m.type) && !(Number.isInteger(m.k) && m.k >= 0))) return "unknown"; // orders may come from anywhere once the game is online
  if (s.over && c === s.player) return "over";
  if (!me?.alive) return "dead";
  if (m.type === "recruit") {
    const n = Math.floor(m.n);
    if (!(n >= 1)) return "amount";
    if (s.terr[m.t]?.o !== c) return "notYours";
    if (s.terr[m.t].by >= 0) return "occupied";
    if (me.men < n) return "men";
    const pay = n * menPrice(g, c); if (me.money < pay) return "money";
    me.men -= n; me.money -= pay;
    s.recruits.push({ o: c, t: m.t, n, left: cheat(g, c, "fast") ? 1 : RULES.recruitDays });
    return null;
  }
  if (m.type === "move") {
    const a = s.armies.find((x) => x.id === m.army && x.o === c);
    if (!a) return "noArmy";
    const path = route(g, c, a.at, m.to);
    if (!path) return "noRoute";
    const n = m.n === undefined ? a.n : Math.min(Math.floor(m.n), a.n);
    if (!(n > 0)) return "amount";
    let u = a;
    if (n < a.n) { a.n -= n; u = addArmy(g, c, a.at, n); u.sea = a.sea; }
    if (u.path[0] !== path[0]) u.p = 0;
    u.path = path;
    return null;
  }
  if (m.type === "disband") { // the men go home and can be called up again; at: a place, n: how many (all without it)
    if (s.terr[m.at]?.o !== c) return "notYours";
    const here = s.armies.filter((a) => a.o === c && a.at === m.at); if (!here.length) return "noArmy";
    if (s.terr[m.at].by >= 0 || s.armies.some((a) => a.at === m.at && atWar(g, a.o, c))) return "occupied";
    let left = m.n === undefined ? Infinity : m.n; if (!(left > 0)) return "amount";
    for (const a of here) { const n = Math.min(a.n, left); a.n -= n; left -= n; me.men += n; }
    s.armies = s.armies.filter((a) => a.n > 0.01); return null;
  }
  if (m.type === "stop") {
    const a = s.armies.find((x) => x.id === m.army && x.o === c);
    if (!a) return "noArmy";
    a.path = []; a.p = 0;
    return null;
  }
  if (m.type === "fort" || m.type === "build") {
    const t = s.terr[m.t], k = m.type === "fort" ? "fort" : m.k;
    if (t?.o !== c) return "notYours";
    if (t.by >= 0) return "occupied";
    if (k !== "fort" && !BUILD[k]) return "unknown";
    if ((k === "fort" ? t.fort : t.b[k]) >= (k === "fort" ? RULES.maxFort : RULES.maxLevel)) return "max";
    if (k !== "fort" && !t.b[k] && t.b.filter((n) => n > 0).length >= maxSlots(g, m.t)) return "full";
    const cost = price(g, m.t, k);
    if (cost.scarce) return "scarce";
    if (me.money < cost.money) return "money";
    me.money -= cost.money;
    cost.goods.forEach((n, i) => { const own = Math.min(n, me.stock[i]); me.stock[i] -= own; s.market.stock[i] -= n - own; });
    if (k === "fort") t.fort++; else { t.b[k]++; if (me.promise?.n !== undefined) me.promise.n++; }
    return null;
  }
  if (m.type === "raze") { // clears a slot, nothing is paid back
    const t = s.terr[m.t];
    if (t?.o !== c) return "notYours";
    if (!(t.b[m.k] > 0)) return "unknown";
    t.b[m.k] = 0;
    return null;
  }
  if (m.type === "keep") { // days of need to hold back from sale
    if (!GOODS[m.k] || !(m.days >= 0 && m.days <= 90)) return "amount";
    me.keep[m.k] = Math.floor(m.days);
    return null;
  }
  if (m.type === "cheat") {
    const x = CHEATS.find((k) => k.id === m.id); if (!x) return "unknown";
    s.cheated = true; (s.mods ||= {})[c] ||= {};
    if (m.id === "money") me.money += 10000; else if (m.id === "men") me.men += 500; else if (m.id === "dip") me.dip = 200;
    else if (m.id === "goods") { const q = balance(g, c); me.stock = me.stock.map((n, k) => Math.max(n, q.need[k] * 300)); me.keep = me.keep.map(() => 90); }
    else s.mods[c][m.id] = !s.mods[c][m.id];
    return null;
  }
  if (m.type === "tax") { if (!(m.rate >= 0 && m.rate <= RULES.maxTax)) return "amount"; me.tax = Math.round(m.rate); return null; }
  if (m.type === "repay") { // all that is left, at once
    const l = s.loans.find((x) => x.id === m.id && x.to === c); if (!l) return "unknown";
    if (me.money < l.left) return "money";
    me.money -= l.left; if (l.from >= 0) s.land[l.from].money += l.left; s.loans = s.loans.filter((x) => x !== l); return null;
  }
  if (m.type === "borrow") {
    const o = offers(g, c, m.sum, m.years).find((x) => x.from === m.from); if (!o) return "noLoan";
    newLoan(g, m.from, c, m.sum, m.years, o.rate); return null;
  }
  const pol = Pol.politics(g, c, m); if (pol !== undefined) return pol;
  const ex = Ex.exchange(g, c, m); if (ex !== undefined) return ex;
  const fl = Fl.forces(g, c, m); if (fl !== undefined) return fl;
  if (m.type === "refuse") { if (s.offer) (s.offerWait ||= {})[s.offer.from] = s.day + 30; s.offer = null; return null; }
  const b = m.on;
  if (!s.land[b]?.alive || b === c) return "target";
  if (m.type === "lend") {
    const o = lendTerms(g, c, b, m.sum, m.years); if (typeof o === "string") return o;
    newLoan(g, c, b, m.sum, m.years, o.rate); return null;
  }
  if (m.type === "deal") {
    const why = dealWhy(g, c, b); if (why) return why;
    me.dip -= RULES.dealCost; s.deals.push({ a: c, b, day: s.day, vol: 0 }); countDeals(g); if (c === s.player || b === s.player) say(g, "deal", { a: c, b }); return null;
  }
  if (m.type === "undeal") { if (!deal(g, c, b)) return "unknown"; endDeal(g, c, b); return null; }
  if (m.type === "justify") {
    if (atWar(g, c, b)) return "atWar";
    if (truceLeft(g, c, b)) return "truce";
    if (claim(g, c, b)) return "already";
    if (Pol.pact(g, c, b)) return "pact";
    if (!neighbours(g, c).has(b)) return "far";
    if (me.dip < Pol.claimCost(g, c)) return "dip";
    me.dip -= Pol.claimCost(g, c); Pol.addRel(g, c, b, -20);
    s.claims.push({ a: c, b, left: RULES.justifyDays, till: s.day + RULES.justifyDays + RULES.claimDays });
    say(g, "justify", { a: c, b });
    return null;
  }
  if (m.type === "war") {
    const k = claim(g, c, b);
    if (atWar(g, c, b)) return "atWar";
    if (truceLeft(g, c, b)) return "truce";
    if (Pol.pact(g, c, b)) return "pact";
    if ((!k || k.left > 0) && !cheat(g, c, "any")) return "claim";
    s.claims = s.claims.filter((x) => x !== k && !(x.a === b && x.b === c));
    s.wars[key(c, b)] = { by: c, day: s.day, taken: { [c]: 0, [b]: 0 }, got: [] };
    // breaking a contract or attacking your own creditor: nobody trusts you for a year
    if (deal(g, c, b) || s.loans.some((l) => l.from === b && l.to === c)) me.bad = Math.max(me.bad, s.day + 365);
    endDeal(g, c, b);
    say(g, "war", { a: c, b });
    Pol.warBegan(g, c, b, rnd(s));
    return null;
  }
  if (m.type === "peace") { // everyone keeps what they hold
    if (!atWar(g, c, b)) return "noWar";
    const k = m.terms || "status"; if (!Pol.TERMS.includes(k)) return "unknown";
    if (b === s.player) { if ((s.offerWait?.[c] || 0) > s.day) return "refused"; if (!s.offer) { s.offer = { from: c, till: s.day + 20, k }; say(g, "offer", { a: c, b, k }); } return null; }
    if (!Pol.accepts(g, b, c, k)) return "refused";
    makePeace(g, c, b, k);
    return null;
  }
  if (m.type === "accept") {
    if (s.offer?.from !== b) return "noOffer";
    const k = s.offer.k || "status"; s.offer = null;
    if (atWar(g, c, b)) makePeace(g, b, c, k);
    return null;
  }
  return "unknown";
}

/** Hands a place over without a fight. */
function cede(g, t, to) {
  const s = g.s, tt = s.terr[t], old = tt.o; if (g.own[old].length < 2) return;
  moveDebt(g, old, to); Fl.baseLost(g, t, old, to); tt.o = to; tt.by = -1; tt.occ = 0; tt.calm = 90; s.recruits = s.recruits.filter((r) => r.t !== t); index(g); say(g, "cede", { a: to, b: old, t }); checkWin(g, to);
}
function checkWin(g, c) { const s = g.s; if (c === s.player && !s.over && !s.won && g.own[c].length >= s.terr.length * RULES.winShare) { s.won = true; say(g, "win", { a: c }); } }
/** a set the terms (see politika.js), b accepted them. */
function makePeace(g, a, b, k = "status") {
  const s = g.s; if (k !== "status") Pol.settleTerms(g, a, b, k, (t, to) => cede(g, t, to));
  for (const [x, y] of Pol.helpers(g, a, b)) if (atWar(g, x, y) && key(x, y) !== key(a, b)) { delete s.wars[key(x, y)]; s.truces[key(x, y)] = s.day + RULES.truceDays; say(g, "peace", { a: x, b: y }); }
  delete s.wars[key(a, b)];
  s.truces[key(a, b)] = s.day + RULES.truceDays;
  if (s.offer && [a, b].includes(s.offer.from)) s.offer = null;
  // troops left on the other's land go home
  goHome(g);
  for (const t of s.terr) if (t.by >= 0 && !atWar(g, t.by, t.o)) { t.by = -1; t.occ = 0; }
  say(g, "peace", { a, b });
}
function goHome(g) {
  for (const x of g.s.armies) {
    if (!passable(g, x.o, x.at)) { const h = homeFor(g, x); if (h < 0) x.n = 0; else { x.at = h; x.path = []; x.p = 0; x.sea = 0; } }
    if (x.path.length && x.path.some((t) => !passable(g, x.o, t))) { x.path = []; x.p = 0; }
  }
  g.s.armies = g.s.armies.filter((x) => x.n > 0);
}
function homeFor(g, x) {
  let best = -1, bd = Infinity;
  const p = g.map.terr[x.at].c;
  for (const t of g.own[x.o]) { const q = g.map.terr[t].c, d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < bd) { bd = d; best = t; } }
  return best;
}
export const power = (g, c) => { const st = stats(g, c); return st.army + (g.arms ? g.arms[c] : 0) + Math.min(g.s.land[c].men, g.s.land[c].money / RULES.menPrice) * 0.6; };
export function wantsPeace(g, me, other) {
  const w = g.s.wars[key(me, other)];
  if (!w) return false;
  const days = g.s.day - w.day, ratio = power(g, me) / Math.max(1, power(g, other)), net = w.taken[me] - w.taken[other];
  if (days < 20) return false;
  return (ratio < 0.7 && net <= 0) || (net < 0 && ratio < 1.1) || days > 240 || (days > 100 && ratio < 1.4) || (net >= 3 && me !== g.s.player);
}

function capture(g, t, c) {
  const s = g.s, tt = s.terr[t], old = tt.o;
  const w = s.wars[key(c, old)];
  if (w) { w.taken[c]++; w.got = (w.got || []).filter((x) => x.t !== t); w.got.push({ t, from: old }); }
  s.land[c].dip = Math.max(0, s.land[c].dip - RULES.captureCost);
  moveDebt(g, old, c);
  Fl.baseLost(g, t, old, c);
  tt.o = c; tt.by = -1; tt.occ = 0; tt.fort = Math.max(0, tt.fort - 1); tt.calm = 120;
  s.recruits = s.recruits.filter((r) => r.t !== t);
  index(g);
  say(g, "capture", { a: c, b: old, t });
  if (!g.own[old].length) {
    s.land[old].alive = false;
    s.land[c].money += Math.max(0, s.land[old].money) * 0.5;
    s.armies = s.armies.filter((a) => a.o !== old);
    s.recruits = s.recruits.filter((r) => r.o !== old);
    s.claims = s.claims.filter((k) => k.a !== old && k.b !== old);
    for (const k of Object.keys(s.wars)) if (k.split("-").map(Number).includes(old)) delete s.wars[k];
    for (const x of s.terr) if (x.by === old) { x.by = -1; x.occ = 0; }
    if (s.offer?.from === old) s.offer = null;
    s.deals = s.deals.filter((d) => d.a !== old && d.b !== old); countDeals(g);
    s.pacts = s.pacts.filter((p) => p.a !== old && p.b !== old); s.embargo = s.embargo.filter((e) => e.a !== old && e.b !== old); Pol.indexPolitics(g); if (s.call && (s.call.from === old || s.call.foe === old)) s.call = null; if (s.proposal?.from === old) s.proposal = null;
    for (const l of s.loans) if (l.from === old) l.from = l.to === c ? -1 : c; // what others owed is now owed to the winner; the winner's own debt goes to the bank
    s.loans = s.loans.filter((l) => l.to !== old);
    Ex.inherit(g, old, c); Fl.gone(g, old);
    say(g, "fall", { a: c, b: old });
    if (old === s.player) s.over = "lost";
  }
  checkWin(g, c);
}

export function tick(g) {
  const s = g.s;
  s.day++;
  // economy
  const army = new Array(s.land.length).fill(0);
  for (const a of s.armies) army[a.o] += a.n;
  Ex.firmsDay(g);
  trade(g, army);
  pay(g);
  Pol.politicsDay(g);
  const tired = new Map(); for (const [k, w] of Object.entries(s.wars)) for (const c of k.split("-")) tired.set(+c, Math.max(tired.get(+c) || 0, s.day - w.day));
  s.land.forEach((c, i) => {
    if (!c.alive) return;
    let gross = 0, max = 0;
    for (const t of g.own[i]) { gross += income(g, t); max += Math.sqrt(g.map.terr[t].pop) * 0.25 * (s.terr[t].calm > 0 ? 0.4 : 1); }
    c.money += gross - army[i] * RULES.upkeep;
    const top = Math.max(3, max * Pol.menMult(c)); if (c.men <= top) c.men = Math.min(top, c.men + (top / 150) * (1 - c.short[0]) * will(c)); // men sent home or called up by a cheat stay
    c.dip = Math.min(200, c.dip + 0.4 + Pol.gov(c).dip);
    if (tired.has(i)) c.lastWar = s.day;
    const goal = mood(g, i, tired.get(i) || 0).goal; c.happy += Math.max(-0.6, Math.min(0.4, goal - c.happy));
    if (c.happy < 20 && rnd(s) < 0.03) { const at = g.own[i].filter((t) => !s.terr[t].calm && s.terr[t].by < 0); if (at.length) { const t = at[Math.floor(rnd(s) * at.length)]; s.terr[t].calm = 60; if (i === s.player) say(g, "strike", { a: i, t }); } }
    if (c.money < 0) { for (const a of s.armies) if (a.o === i) a.n *= 0.98; c.money = 0; } // unpaid men leave
  });
  for (const t of s.terr) if (t.calm > 0) t.calm--;
  // recruits
  for (const r of s.recruits) if (--r.left <= 0) {
    const a = s.armies.find((x) => x.o === r.o && x.at === r.t && !x.path.length);
    if (a) a.n += r.n; else addArmy(g, r.o, r.t, r.n);
  }
  s.recruits = s.recruits.filter((r) => r.left > 0);
  // claims
  for (const k of s.claims) if (k.left > 0 && --k.left === 0 && k.a === s.player) say(g, "ready", { a: k.a, b: k.b });
  s.claims = s.claims.filter((k) => k.till > s.day);
  if (s.offer && s.offer.till < s.day) command(g, s.player, { type: "refuse" });
  // movement: foreign ground must be taken before marching on
  for (const a of s.armies) {
    if (!a.path.length) continue;
    const next = a.path[0];
    if (!friendly(g, a.o, a.at) && !friendly(g, a.o, next)) continue;
    if (!passable(g, a.o, next)) { a.path = []; a.p = 0; continue; }
    a.p += cheat(g, a.o, "fast") ? 4 : 1;
    if (a.p >= stepDays(g, a.at, next)) {
      a.sea = g.map.terr[a.at].l.includes(next) ? 0 : Fl.landing(g, a, a.at, next);
      a.at = next; a.path.shift(); a.p = 0;
    }
  }
  Fl.fleetDay(g, () => rnd(s));
  // battles and occupation
  const here = new Map();
  for (const a of s.armies) { if (a.sea > 0) a.sea--; const l = here.get(a.at); if (l) l.push(a); else here.set(a.at, [a]); }
  for (const [t, list] of here) {
    const tt = s.terr[t];
    const inv = list.filter((a) => a.o !== tt.o && atWar(g, a.o, tt.o));
    if (!inv.length) continue;
    const def = list.filter((a) => a.o === tt.o || (g.ally[tt.o].has(a.o) && inv.some((x) => atWar(g, x.o, a.o)))); // allies standing here fight too
    const lead = inv.reduce((x, a) => (a.n > x.n ? a : x)).o;
    if (def.length) {
      const hero = (a) => cheat(g, a.o, "hero"), A = inv.reduce((x, a) => x + a.n * (a.sea ? 0.75 : 1) * (hero(a) ? 3 : 1), 0), D = def.reduce((x, a) => x + a.n, 0), DH = D * (cheat(g, tt.o, "hero") ? 3 : 1);
      const hitD = A * 0.09 * (0.8 + 0.4 * rnd(s)), hitA = DH * 0.09 * (1.1 + 0.15 * tt.fort) * (0.8 + 0.4 * rnd(s));
      const sum = inv.reduce((x, a) => x + a.n, 0);
      for (const a of inv) if (!hero(a)) a.n -= hitA * (a.n / sum) + 0.03;
      for (const a of def) if (!hero(a)) a.n -= hitD * (a.n / D) + 0.03;
      if (!tt.fight) { tt.fight = 1; if (lead === s.player || tt.o === s.player) say(g, "battle", { a: lead, b: tt.o, t }); }
    } else {
      tt.fight = 0;
      if (tt.by !== lead) { tt.by = lead; tt.occ = 0; }
      tt.occ += cheat(g, lead, "fast") ? 4 : 1;
      if (tt.occ >= occupyDays(tt)) capture(g, t, lead);
    }
  }
  s.armies = s.armies.filter((a) => a.n >= 0.3);
  goHome(g); // the land under a unit may have gone to a third country
  const held = new Set(s.armies.map((a) => a.at + ":" + a.o));
  s.terr.forEach((t, i) => { if (t.by >= 0 && !held.has(i + ":" + t.by)) { t.by = -1; t.occ = 0; } if (t.fight && !here.has(i)) t.fight = 0; });
  // resting units in one place become one army
  const rest = new Map();
  for (const a of s.armies) if (!a.path.length) {
    const k = a.at + ":" + a.o, b = rest.get(k);
    if (b) { b.n += a.n; b.sea = Math.max(b.sea, a.sea); a.n = 0; } else rest.set(k, a);
  }
  s.armies = s.armies.filter((a) => a.n > 0);
  // computer players, a fifth of them each day
  // (clever ones look at a war every other day)
  const busy = new Set(Object.keys(s.wars).flatMap((k) => k.split("-").map(Number)));
  s.land.forEach((l, i) => { if (i === s.player || !l.alive) return; const clever = skill(g, i) > 0; if ((i + s.day) % 5 === 0 || (clever && busy.has(i) && (i + s.day) % 2 === 0)) think(g, i, clever); });
}
const skill = (g, c) => (g.skill ? g.skill(c) : LEVELS[g.s.level].skill);

function think(g, c, clever) {
  const s = g.s, me = s.land[c], lvl = LEVELS[s.level], st = stats(g, c), foes = enemies(g, c), war = foes.length > 0;
  const mine = s.armies.filter((a) => a.o === c);
  const strength = new Map();
  for (const a of s.armies) strength.set(a.at + ":" + a.o, (strength.get(a.at + ":" + a.o) || 0) + a.n);
  const foeAt = (t) => foes.reduce((x, f) => x + (strength.get(t + ":" + f) || 0), 0);
  const mineAt = (t) => strength.get(t + ":" + c) || 0;
  const isFront = (t) => links(g, t).some((n) => foes.includes(s.terr[n].o));

  // recruit
  const want = Math.min(st.maxMen * (war ? (clever ? 1.5 : 1.2) : 0.5), (Math.max(st.gross * 0.3, st.gross + st.trade) / RULES.upkeep) * (war ? 0.9 : 0.55));
  const can = Math.floor(Math.min(me.men, me.money / RULES.menPrice, want - st.army));
  if (can >= 1) {
    const free = g.own[c].filter((t) => s.terr[t].by < 0 && !foeAt(t));
    const front = war ? free.filter(isFront) : free.filter((t) => g.map.terr[t].l.some((n) => s.terr[n].o !== c));
    const pool = front.length ? front : free;
    const worst = (t) => links(g, t).reduce((x, n) => x + foeAt(n), 0) - mineAt(t); // clever: where the danger is
    if (pool.length) command(g, c, { type: "recruit", t: clever && war ? pool.reduce((a, b) => (worst(b) > worst(a) ? b : a)) : pool[Math.floor(rnd(s) * pool.length)], n: clever && war ? can : Math.min(can, Math.max(2, Math.ceil(st.maxMen / 8))) });
  }
  // build: whatever pays best at today's prices, which is what the world or the country lacks
  if (!war && me.money > st.gross * (clever ? 30 : 45) && rnd(s) < (clever ? 0.5 : 0.3)) {
    if (rnd(s) < (clever ? 0.85 : 0.75)) { const x = advise(g, c, me.money - st.gross * 15); if (x && x.days < 450) command(g, c, { type: "build", t: x.t, k: x.k }); }
    else { const edge = clever ? g.own[c].filter((t) => s.terr[t].fort < 3 && (g.map.terr[t].cap || links(g, t).some((n) => s.terr[n].o !== c))) : g.own[c]; if (edge.length) command(g, c, { type: "fort", t: edge[Math.floor(rnd(s) * edge.length)] }); }
  }
  // tax: as high as people bear it
  if (clever) { const m = mood(g, c).goal; if (m > 66 && me.tax < 40) me.tax++; else if (m < 60 && me.tax > 5) me.tax -= m < 45 ? 3 : 1; }
  // a loan when the treasury is empty, a contract now and then
  if (me.money < st.gross * 8 && rnd(s) < 0.03) { const sum = Math.round(st.gross * 30), o = sum >= 1 && offers(g, c, sum, 2)[0]; if (o && dailyPay(sum, o.rate, 2) - loanFlow(g, c) < st.gross * 0.2 && st.net > 1.5 * dailyPay(sum, o.rate, 2)) command(g, c, { type: "borrow", from: o.from, sum, years: 2 }); }
  if (me.dip > 90 && g.dealN[c] < 3 && rnd(s) < 0.02) { const l = partners(g, c).filter((b) => b !== s.player && !dealWhy(g, c, b)); if (l.length) command(g, c, { type: "deal", on: l[0] }); }
  if (!s.asked || s.day - s.asked > 150) if (s.day > 60 && rnd(s) < 0.02 && me.money < st.gross * 40 && typeof lendTerms(g, s.player, c, Math.round(st.gross * 30), 2) !== "string") { s.asked = s.day; say(g, "ask", { a: c, sum: Math.round(st.gross * 30) }); }
  Pol.politicsThink(g, c, () => rnd(s), command);
  Ex.exchangeThink(g, c, command);
  Fl.fleetThink(g, c, st.gross, () => rnd(s), command);
  // start a war
  if (!war) {
    const ready = s.claims.find((k) => k.a === c && k.left <= 0);
    if (ready && cheat(g, ready.b, "calm")) s.claims = s.claims.filter((k) => k !== ready);
    else if (ready) { if (power(g, c) > power(g, ready.b) * 1.3) command(g, c, { type: "war", on: ready.b }); }
    else if (me.dip >= Pol.claimCost(g, c) && !s.claims.some((k) => k.a === c) && rnd(s) < 0.006 * lvl.ai) {
      const my = power(g, c);
      const weak = [...neighbours(g, c)].filter((b) => !truceLeft(g, c, b) && !cheat(g, b, "calm") && (b !== s.player || (s.day > lvl.grace && !enemies(g, b).length && !s.claims.some((k) => k.b === b))) && !Pol.pact(g, c, b) && Pol.relation(g, c, b) < 35 && my > (power(g, b) + 0.5 * [...g.ally[b]].reduce((n, x) => n + power(g, x), 0)) * lvl.edge * (deal(g, c, b) ? 1.5 : 1));
      const gain = (b) => (my / power(g, b)) * Math.sqrt(g.own[b].length) * (enemies(g, b).length ? 1.6 : 1) * (deal(g, c, b) ? 0.35 : 1);
      if (weak.length) command(g, c, { type: "justify", on: clever ? weak.reduce((a, b) => (gain(b) > gain(a) ? b : a)) : weak[Math.floor(rnd(s) * weak.length)] });
    }
  }
  // orders
  if (clever && war) plan(g, c, foes, mine, foeAt);
  else if (clever) { const k = s.claims.find((x) => x.a === c); if (k) for (const a of mine) if (!a.path.length && !links(g, a.at).some((n) => s.terr[n].o === k.b)) { const t = nearest(g, c, a.at, (n) => links(g, n).some((x) => s.terr[x].o === k.b)); if (t >= 0) command(g, c, { type: "move", army: a.id, to: t }); } } // gather before the war
  if (!(clever && war)) for (const a of mine) {
    if (a.path.length) continue;
    if (s.terr[a.at].o !== c) { // on enemy ground: hold unless the fight is hopeless
      if (foeAt(a.at) > a.n * 1.8) { const back = links(g, a.at).find((n) => s.terr[n].o === c); if (back !== undefined) command(g, c, { type: "move", army: a.id, to: back }); }
      continue;
    }
    if (!war || foeAt(a.at)) continue;
    const near = links(g, a.at).filter((n) => foes.includes(s.terr[n].o)).sort((x, y) => foeAt(x) - foeAt(y));
    if (near.length) {
      const t = near[0], sea = !g.map.terr[a.at].l.includes(t), need = foeAt(t) * (1.25 + 0.15 * s.terr[t].fort) * (sea ? 1.4 : 1);
      if (a.n >= Math.max(1, need) && !(sea && mineAt(t))) {
        const keep = links(g, a.at).some((n) => foeAt(n) > 0) ? 0.2 : 0;
        command(g, c, { type: "move", army: a.id, to: t, n: Math.max(1, Math.floor(a.n * (1 - keep))) });
      }
      continue;
    }
    const goal = nearest(g, c, a.at, (t) => foeAt(t) > 0 || isFront(t));
    if (goal >= 0) command(g, c, { type: "move", army: a.id, to: goal });
  }
  // peace, with terms when one side is clearly on top
  for (const f of foes) { if (!atWar(g, c, f)) continue; const p = Pol.pressure(g, c, f), land = g.own[f].length > 2 && Pol.landFor(g, c, f) >= 0; if (f === s.player) { if (rnd(s) < 0.03 && s.day - s.wars[key(c, f)].day > 30 && (p > 45 || p < -45)) command(g, c, { type: "peace", on: f, terms: p < 0 ? (Pol.taken(g, c, f).length ? "back" : "pay") : land && p > 65 ? "land" : "tribute" }); } else if (p > 60 && rnd(s) < 0.06 && Pol.accepts(g, f, c, land ? "land" : "tribute")) command(g, c, { type: "peace", on: f, terms: land ? "land" : "tribute" }); }
  for (const f of foes) if (atWar(g, c, f) && wantsPeace(g, c, f) && rnd(s) < 0.25 && (f === s.player || wantsPeace(g, f, c) || rnd(s) < 0.15)) command(g, c, { type: "peace", on: f });
}
/** Clever orders in war: first save own towns, then strike together where it is sure to work, the rest closes up. */
function plan(g, c, foes, mine, foeAt) {
  const s = g.s, idle = new Set(mine.filter((a) => !a.path.length && a.n >= 1)), go = (a, t, n) => { idle.delete(a); return command(g, c, { type: "move", army: a.id, to: t, n }); };
  const near = (t) => links(g, t).flatMap((n) => [...idle].filter((a) => a.at === n && s.terr[n].o === c && !foeAt(n))), sum = (l) => l.reduce((x, a) => x + a.n, 0);
  for (const a of [...idle]) { // in a fight now
    const f = foeAt(a.at); if (!f && s.terr[a.at].o === c) continue;
    if (s.terr[a.at].o !== c) { if (f > a.n * 1.5) { const back = links(g, a.at).find((n) => s.terr[n].o === c && !foeAt(n)); if (back !== undefined) { go(a, back); continue; } } }
    idle.delete(a); // stays: holding a town or taking one
  }
  for (const t of g.own[c]) { const f = foeAt(t); if (!f) continue; const l = near(t), have = sum(mine.filter((a) => a.at === t)); if (sum(l) + have > f * 1.15) { let left = f * 1.5 - have; for (const a of l.sort((x, y) => y.n - x.n)) { if (left <= 0) break; left -= a.n; go(a, t); } } }
  const goals = new Set(); for (const a of idle) for (const n of links(g, a.at)) if (foes.includes(s.terr[n].o)) goals.add(n);
  const worth = (t) => (g.map.terr[t].cap ? 3 : 1) * (1 + Math.sqrt(g.map.terr[t].gdp) / 400) / (1 + foeAt(t) * 0.05 + s.terr[t].fort * 0.3);
  for (const t of [...goals].sort((a, b) => worth(b) - worth(a) || a - b)) {
    if (mine.some((a) => a.path.at(-1) === t || a.at === t)) continue; // already on it
    const l = near(t).sort((x, y) => y.n - x.n), sea = l.length && l.every((a) => !g.map.terr[a.at].l.includes(t)), need = Math.max(1, foeAt(t) * (1.3 + 0.15 * s.terr[t].fort) * (sea ? 1.4 : 1)); if (sum(l) < need) continue;
    let sent = 0; for (const a of l) { if (sent >= need * 1.25) break; const risk = links(g, a.at).reduce((x, n) => x + (n === t ? 0 : foeAt(n)), 0), n = Math.floor(risk > 0 ? Math.max(a.n * 0.35, a.n - risk * 0.8) : a.n); if (n >= 1) { sent += n; go(a, t, Math.min(n, Math.ceil(need * 1.6 - sent + n))); } }
  }
  for (const a of idle) { if (links(g, a.at).some((n) => foes.includes(s.terr[n].o))) continue; const t = nearest(g, c, a.at, (x) => foeAt(x) > 0 || links(g, x).some((n) => foes.includes(s.terr[n].o))); if (t >= 0) go(a, t); }
}
function nearest(g, c, from, ok) { // breadth-first over own land
  const seen = new Set([from]);
  let ring = [from];
  while (ring.length) {
    const next = [];
    for (const t of ring) for (const n of links(g, t)) {
      if (seen.has(n) || g.s.terr[n].o !== c) continue;
      if (ok(n)) return n;
      seen.add(n); next.push(n);
    }
    ring = next;
  }
  return -1;
}
