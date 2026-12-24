// Companies in the towns and the stock exchange. All companies are invented and the money is play money.
// Same promises as motor.js: no drawing, no Math.random, everything lives in the saved state. A company has 100 shares.
import { szo } from "./nyelv.js";
import { RULES, GOODS, BUILD, atWar, enemies, deal, stats, output, will, cheat } from "./motor.js";

export const EX = { perTown: 2, maxOwn: 10, maxLevel: 5, fee: 0.01, push: 0.004, years: 450, step: 5, keep: 73, wage: 0.4, scale: 0.7, world: 48, maxFirms: 110 };
export const KINDS = [
  { hu: szo("Farm"), word: "Farm" }, { hu: szo("Energia"), word: "Energia" }, { hu: szo("Bánya"), word: "Bánya" }, { hu: szo("Gépgyár"), word: "Gépgyár" }, { hu: szo("Chipgyár"), word: "Chip" }, { hu: szo("Áruház"), word: "Áruház" },
];
const COLOUR = ["Kék", "Piros", "Zöld", "Arany", "Ezüst", "Fehér", "Lila", "Narancs", "Bátor", "Vidám", "Fürge", "Okos"], ANIMAL = ["Bagoly", "Róka", "Medve", "Sas", "Teknős", "Delfin", "Farkas", "Tigris", "Nyúl", "Hód", "Sárkány", "Gólya", "Bölény", "Mókus"];
const NEWS = [["új találmányt mutatott be", 0.16], ["rekordévet zárt", 0.12], ["nagy megrendelést kapott", 0.1], ["leállt egy gépsora", -0.1], ["drágább lett a szállítása", -0.08], ["tűz volt a raktárában", -0.15]];
const say = (g, kind, data) => { g.s.events.push({ day: g.s.day, kind, ...data }); };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), r1 = (x) => Math.round(x * 10) / 10;
function roll(s) { // its own dice, so the exchange never changes how battles fall
  s.dice = (s.dice + 0x6d2b79f5) | 0; let t = Math.imul(s.dice ^ (s.dice >>> 15), 1 | s.dice); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const held = (f, c) => f.own[c] || 0;
/** Shares anybody may buy. */
export const floating = (f) => { let n = 100; for (const c in f.own) n -= f.own[c]; return Math.max(0, r1(n)); };
export const boss = (f) => { for (const c in f.own) if (f.own[c] > 50) return +c; return -1; };
export const hostOf = (g, f) => g.s.terr[f.t].o;
export const frozen = (g, f, c) => atWar(g, hostOf(g, f), c);
export const inTown = (g, t) => g.s.firms.filter((f) => f.t === t);
export const worth = (g, c) => g.s.firms.reduce((n, f) => n + (f.price * held(f, c)) / 100, 0);

/** One day of a company: what it makes, sells, pays. level can be asked for a plan too. */
export function dayOf(g, f, level = f.level) {
  const k = f.k, p = g.s.market.price, host = hostOf(g, f), L = g.s.land[host]; let units = 0, gain;
  if (k === 5) gain = (Math.sqrt(g.map.terr[f.t].gdp) / 60) * 0.09 * level * will(L) * (0.7 + 0.12 * Math.min(6, g.dealN[host])) * (1 - 0.3 * L.short[0]);
  else {
    units = output(g, f.t, k) * EX.scale * level * (k > 2 ? 1 - Math.max(L.short[1], L.short[2]) : 1); const u = BUILD[k].use, cost = (q) => (u ? u[1] * q(1) + u[2] * q(2) : 0), base = GOODS[k].price - cost((i) => GOODS[i].price);
    gain = (units * (p[k] - cost((i) => p[i]) - base * EX.wage)) / 1000;
  }
  const tax = gain > 0 ? (gain * L.tax) / 100 : 0; return { units, gain, tax, profit: gain - tax };
}
export const foundCost = (g, t, k) => Math.round(k === 5 ? 25 + (Math.sqrt(g.map.terr[t].gdp) / 60) * 26 : (30 + 2.2 * g.w[t]) * 0.6);
export const growCost = (g, f) => Math.round(foundCost(g, f.t, f.k) * (1 + 0.3 * f.level));
/** What the company is worth by its earnings; the price swings around it. */
export const fair = (g, f) => Math.max(foundCost(g, f.t, f.k) * 0.25, f.avg * EX.years + Math.max(0, f.cash)) * (1 + f.mood);
/** Price of n shares: the more you want at once, the dearer. Exactly reversible, so nobody earns by going round. */
export const buyPrice = (f, n) => ((f.price * (Math.exp(EX.push * n) - 1)) / EX.push / 100) * (1 + EX.fee);
export const sellPrice = (f, n) => ((f.price * (1 - Math.exp(-EX.push * n))) / EX.push / 100) * (1 - EX.fee);
export const change = (f, days = 30) => { const old = f.hist[Math.max(0, f.hist.length - Math.round(days / EX.step))]; return old ? f.price / old - 1 : 0; };
export const index = (g) => { const l = g.s.firms; if (!l.length) return []; const n = Math.max(...l.map((f) => f.hist.length)), out = []; for (let i = 0; i < n; i++) { let v = 0, m = 0; for (const f of l) { const h = f.hist[f.hist.length - n + i]; if (h) { v += Math.log(h / f.base); m++; } } out.push(1000 * Math.exp(v / Math.max(1, m))); } return out; };

export const freeName = (g, k, salt = 0) => { const used = new Set(g.s.firms.map((f) => f.name)); for (let i = 0; i < 400; i++) { const x = Math.imul(g.s.firms.length * 31 + g.s.day * 7 + salt * 101 + i * 53 + k * 17 + 11, 2654435761) >>> 0, n = `${COLOUR[x % COLOUR.length]} ${ANIMAL[(x >>> 9) % ANIMAL.length]} ${KINDS[k].word}`; if (!used.has(n)) return n; } return KINDS[k].word + " " + g.s.nextFirm; };
function create(g, c, t, k, name) {
  const s = g.s, f = { id: s.nextFirm++, name, k, t, by: c, born: s.day, own: { [c]: 100 }, level: 1, cash: 0, avg: 0, price: 0, base: 0, mood: 0, pay: 0.6, div: 0, hist: [] };
  f.avg = dayOf(g, f).profit; f.price = f.base = Math.max(foundCost(g, t, k) * 0.5, Math.min(foundCost(g, t, k) * 1.05, fair(g, f))); f.hist.push(f.price); s.firms.push(f); return f;
}
export function setupFirms(g) {
  const s = g.s; Object.assign(s, { v: 5, firms: [], nextFirm: 1, trend: [0, 0, 0, 0, 0, 0], news: [], dice: (s.rng ^ 0x5bd1e995) | 0, crash: 0 }); for (const L of s.land) L.firm = 0;
  const size = s.land.map((_, c) => g.own[c].reduce((n, t) => n + Math.sqrt(g.map.terr[t].gdp), 0)), big = s.land.map((_, c) => c).filter((c) => s.land[c].alive && c !== s.player).sort((a, b) => size[b] - size[a] || a - b);
  const home = s.land[s.player].alive ? s.player : big[0], list = [...big.slice(0, EX.world - 2), home, home];
  list.forEach((c, i) => {
    const towns = [...g.own[c]].sort((a, b) => g.w[b] - g.w[a] || a - b), t = towns[Math.min(towns.length - 1, i === list.length - 1 ? 1 : 0)]; let best = 0, v = -1; for (let k = 0; k < 6; k++) { const q = dayOf(g, { t, k, level: 1 }).profit / foundCost(g, t, k) * (0.6 + 0.8 * roll(s)); if (q > v) { v = q; best = k; } }
    const f = create(g, c, t, best, freeName(g, best, i)); f.level = 1 + Math.floor(roll(s) * 3); f.avg = dayOf(g, f).profit; f.own = { [c]: c === home ? 20 : 51 }; f.price = fair(g, f);
    let p = f.price; const h = [p]; for (let q = 1; q < 40; q++) { p *= Math.exp(-(roll(s) - 0.47) * 0.09); h.unshift(r1(p)); } f.hist = h; f.base = h[0]; // the exchange is older than the game
  });
}

/** Before trade: companies work, sell on the world market, pay tax and their owners. */
export function firmsDay(g) {
  const s = g.s, m = s.market, out = { made: [0, 0, 0, 0, 0], need: [0, 0, 0, 0, 0] }; for (const L of s.land) L.firm = 0;
  for (let k = 0; k < 6; k++) s.trend[k] = clamp(s.trend[k] * 0.995 + (roll(s) - 0.5) * 0.012, -0.35, 0.35);
  if (!s.crash && roll(s) < 1 / 1100) { s.crash = roll(s) < 0.55 ? -1 : 1; report(g, null, s.crash < 0 ? "Tőzsdei pánik! Minden árfolyam zuhan." : "Mindenki részvényt vesz, szárnyal a tőzsde!", s.crash * 0.25); say(g, "crash", { up: s.crash > 0 }); for (const f of s.firms) f.price *= s.crash < 0 ? 0.76 : 1.2; for (let k = 0; k < 6; k++) s.trend[k] += s.crash * 0.15; } else if (s.crash && roll(s) < 1 / 200) s.crash = 0;
  for (const f of s.firms) {
    const host = hostOf(g, f), d = dayOf(g, f), raw = f.k < 5 && BUILD[f.k].use; if (raw && d.units > 0) { const part = Math.min(1, ...[1, 2].map((i) => (raw[i] ? m.stock[i] / (d.units * raw[i]) : 1))); for (const q in d) d[q] *= part; } // no metal or energy on the world market: the machines stand
    if (f.k < 5) { m.stock[f.k] += d.units; out.made[f.k] += d.units; const u = BUILD[f.k].use; if (u) for (const i of [1, 2]) { out.need[i] += d.units * u[i]; m.stock[i] = Math.max(0, m.stock[i] - d.units * u[i]); } }
    s.land[host].money += d.tax; s.land[host].firm += d.tax; f.avg += (d.profit - f.avg) * 0.03; f.div = 0;
    if (d.profit > 0) { f.div = d.profit * f.pay; f.cash += d.profit - f.div; for (const c in f.own) { const n = (f.div * f.own[c]) / 100; if (frozen(g, f, +c)) { f.cash += n; continue; } s.land[c].money += n; s.land[c].firm += n; } /* in war the enemy's share stays in the company */ } else f.cash += d.profit;
    if (f.cash >= growCost(g, f) && f.level < EX.maxLevel && f.avg > 0) grow(g, f, 0);
    f.mood += (s.trend[f.k] - f.mood) * 0.05; f.price = Math.max(1, f.price * Math.exp((roll(s) + roll(s) + roll(s) - 1.5) * 0.026) + (fair(g, f) - f.price) * 0.02);
    if (roll(s) < 1 / 500) { const [t, x] = NEWS[Math.floor(roll(s) * NEWS.length)]; f.price *= 1 + x; f.mood += x / 2; report(g, f, t, x); if (held(f, s.player) > 0) say(g, "firm", { id: f.id, name: f.name, text: t, up: x > 0 }); }
    if (s.day % EX.step === 0) { f.hist.push(r1(f.price)); if (f.hist.length > EX.keep) f.hist.shift(); }
    if (f.cash < -0.4 * foundCost(g, f.t, f.k)) f.dead = true;
  }
  for (const f of s.firms) if (f.dead) { report(g, f, "csődbe ment", -1); if (held(f, s.player) > 0) say(g, "firm", { id: -1, name: f.name, text: "csődbe ment, a részvényei elvesztek", up: false }); }
  s.firms = s.firms.filter((f) => !f.dead); g.fm = out;
}
function report(g, f, text, x) { g.s.news.unshift({ day: g.s.day, id: f ? f.id : -1, name: f ? f.name : ``, text, x }); g.s.news.length = Math.min(12, g.s.news.length); }
function grow(g, f, paid) { const cost = growCost(g, f), was = dayOf(g, f).profit; f.cash -= cost - paid; f.level++; f.avg += dayOf(g, f).profit - was; report(g, f, `bővült, már ${f.level}. szintű`, 0.05); }
/** A country has disappeared: what it held goes to the winner. */
export function inherit(g, old, c) { for (const f of g.s.firms) if (f.own[old]) { f.own[c] = r1(held(f, c) + f.own[old]); delete f.own[old]; } }

export function foundWhy(g, c, t, k) {
  const s = g.s, o = s.terr[t]?.o; if (o === undefined || !KINDS[k]) return "unknown"; if (o !== c && !deal(g, c, o)) return "firmPlace"; if (s.terr[t].by >= 0) return "occupied";
  if (inTown(g, t).length >= EX.perTown) return "firmTown"; if (s.firms.length >= EX.maxFirms || s.firms.filter((f) => f.by === c && held(f, c) > 0).length >= EX.maxOwn) return "firmMany"; if (s.land[c].money < foundCost(g, t, k)) return "money"; return null;
}
export function exchange(g, c, m) { // undefined: not one of these
  const s = g.s, L = s.land[c], f = s.firms.find((x) => x.id === m.id), n = r1(m.n), whole = n >= 0.1 && Math.abs(n - m.n) < 1e-6; // shares go by tenths
  switch (m.type) {
    case "found": { const why = foundWhy(g, c, m.t, m.k); if (why) return why; const name = String(m.name || ``).replace(/[<>&"]/g, ``).replace(/\s+/g, " ").trim().slice(0, 26) || freeName(g, m.k); if (s.firms.some((x) => x.name.toLowerCase() === name.toLowerCase())) return "firmName"; L.money -= foundCost(g, m.t, m.k); const made = create(g, c, m.t, m.k, name); report(g, made, "megnyílt", 0.01); return null; }
    case "buy": { if (!f) return "unknown"; if (!whole) return "amount"; if (frozen(g, f, c)) return "frozen"; if (n > floating(f) + 1e-9) return "noShares"; const p = buyPrice(f, n); if (L.money < p) return "money"; L.money -= p; f.price *= Math.exp(EX.push * n); f.own[c] = r1(held(f, c) + n); return null; }
    case "sell": { if (!f) return "unknown"; if (!whole || n > held(f, c) + 1e-9) return "amount"; if (frozen(g, f, c)) return "frozen"; L.money += sellPrice(f, n); f.price *= Math.exp(-EX.push * n); f.own[c] = r1(held(f, c) - n); if (f.own[c] < 0.05) delete f.own[c]; return null; }
    case "grow": { if (!f || boss(f) !== c) return "notBoss"; if (frozen(g, f, c)) return "frozen"; if (f.level >= EX.maxLevel) return "max"; const p = growPay(g, f); if (L.money < p) return "money"; L.money -= p; grow(g, f, p); return null; }
    case "payout": if (!f || boss(f) !== c) return "notBoss"; if (![0.2, 0.6, 0.9].includes(m.r)) return "amount"; f.pay = m.r; return null;
  }
}
/** What the owner adds so the company can grow today. */
export const growPay = (g, f) => Math.ceil(Math.max(0, growCost(g, f) - Math.max(0, f.cash)));

/** Computer countries: rich ones buy what is cheap or found something new, poor ones sell. */
export function exchangeThink(g, c, command) {
  const s = g.s, L = s.land[c]; if (roll(s) > 0.03) return; const gross = stats(g, c).gross;
  if (L.money < gross * 4) { const f = s.firms.find((x) => held(x, c) > 0 && !frozen(g, x, c)); if (f) command(g, c, { type: "sell", id: f.id, n: Math.min(10, held(f, c)) }); return; }
  if (L.money < gross * 60 || enemies(g, c).length) return;
  if (roll(s) < 0.25 && s.firms.length < EX.maxFirms - 10) { const t = [...g.own[c]].sort((a, b) => g.w[b] - g.w[a])[Math.floor(roll(s) * Math.min(4, g.own[c].length))]; let best = -1, v = 1 / 700; for (let k = 0; k < 6; k++) { const q = dayOf(g, { t, k, level: 1 }).profit / foundCost(g, t, k); if (q > v) { v = q; best = k; } } if (best >= 0 && foundCost(g, t, best) < L.money * 0.4 && !command(g, c, { type: "found", t, k: best })) command(g, c, { type: "sell", id: s.nextFirm - 1, n: 45 }); return; }
  const f = s.firms[Math.floor(roll(s) * s.firms.length)]; if (f && fair(g, f) > f.price * 1.08 && floating(f) >= 15) { const n = Math.min(10, floating(f) - 10); if (buyPrice(f, n) < L.money * 0.2) command(g, c, { type: "buy", id: f.id, n }); }
}
