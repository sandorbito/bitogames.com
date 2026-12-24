// Politics at home and between countries: governments, laws, elections, relations, pacts, embargoes, gifts, peace terms.
// Same promises as motor.js: no drawing, no Math.random, everything lives in the saved state.
import { szo } from "./nyelv.js";
import { RULES, GOODS, atWar, enemies, claim, truceLeft, neighbours, deal, balance, power, wantsPeace, income, means, will, links, cheat } from "./motor.js";

export const POL = { govCost: 60, govDays: 365, lawCost: 25, maxLaws: 3, voteDays: 730, napCost: 20, napDays: 730, allyCost: 40, maxAllies: 3, embargoCost: 10, callCost: 20, aidDays: 60 };
/** happy: points of satisfaction; the others multiply (tax, men, price of a soldier, building, cost of a claim); dip: extra points a day. */
export const GOV = [
  { hu: szo("Köztársaság"), txt: szo("+8 elégedettség, de kétévente választás van, és drágább háborút indokolni"), happy: 8, tax: 1, men: 1, price: 1, build: 1, claim: 1.25, dip: 0 },
  { hu: szo("Királyság"), txt: szo("+3 elégedettség, több diplomácia, nincs választás"), happy: 3, tax: 1, men: 1, price: 1, build: 1, claim: 1, dip: 0.15 },
  { hu: szo("Katonai vezetés"), txt: szo("Több és olcsóbb katona, olcsóbb háborús indok, de −8 elégedettség"), happy: -8, tax: 1, men: 1.3, price: 0.8, build: 1, claim: 0.7, dip: 0 },
  { hu: szo("Szakértői kormány"), txt: szo("15%-kal olcsóbb építés, 5%-kal több adó, de −3 elégedettség"), happy: -3, tax: 1.05, men: 1, price: 1, build: 0.85, claim: 1, dip: 0 },
];
/** cost: share of the tax it eats. */
export const LAWS = [
  { id: "green", hu: szo("Zöld energia"), txt: szo("Az erőművek 25%-kal többet termelnek"), cost: 0.03, happy: 1 },
  { id: "health", hu: szo("Ingyenes orvos"), txt: szo("+8 elégedettség"), cost: 0.08, happy: 8 },
  { id: "school", hu: szo("Jó iskolák"), txt: szo("A gyárak és laborok 15%-kal többet termelnek, +3 elégedettség"), cost: 0.05, happy: 3 },
  { id: "farm", hu: szo("Gazdák támogatása"), txt: szo("A farmok 20%-kal többet termelnek"), cost: 0.03, happy: 1 },
  { id: "army", hu: szo("Sorkatonaság"), txt: szo("40%-kal több besorozható ember, −6 elégedettség"), cost: 0, happy: -6 },
  { id: "trade", hu: szo("Szabad kereskedelem"), txt: szo("Feleannyi díj minden adásvételen"), cost: 0.03, happy: 0 },
];
export const PROMISES = [{ id: "tax", hu: szo("Alacsony adó"), txt: szo("A következő választásig 20% fölé nem emeled az adót") }, { id: "build", hu: szo("Építkezés"), txt: szo("A következő választásig legalább 6 szintet építesz") }, { id: "peace", hu: szo("Béke"), txt: szo("A következő választásig senkinek sem üzensz hadat") }];
const KINGS = "GBR ESP SWE NOR DNK NLD BEL LUX LIE MCO AND JPN THA KHM MYS BRN BTN SAU JOR KWT QAT BHR ARE OMN MAR LSO SWZ TON CAN AUS NZL JAM".split(" ");
const key = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`);
const say = (g, kind, data) => { g.s.events.push({ day: g.s.day, kind, ...data }); };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/** New games start here, and so do games saved before politics existed. */
export function setupPolitics(g) {
  const s = g.s; Object.assign(s, { v: 4, rel: {}, pacts: [], embargo: [], aid: {}, call: null, proposal: null });
  s.land.forEach((L, c) => Object.assign(L, { gov: KINGS.includes(g.map.countries[c].id) ? 1 : 0, laws: [], cheer: 0, govDay: -999, vote: s.day + (c === s.player ? 365 : 200 + ((c * 37) % POL.voteDays)), promise: null, choose: false, started: 0 }));
}
/** Quick look-ups that follow from the saved lists. */
export function indexPolitics(g) {
  const s = g.s, n = s.land.length; g.ally = s.land.map(() => new Set()); g.emb = new Array(n).fill(0);
  for (const p of s.pacts) if (p.k === "ally") { g.ally[p.a].add(p.b); g.ally[p.b].add(p.a); }
  if (s.embargo.length) { g.size ||= s.land.map((_, c) => g.map.terr.reduce((x, t) => x + (t.o === c ? Math.sqrt(t.gdp) : 0), 0)); const all = g.size.reduce((x, v) => x + v, 0); for (const e of s.embargo) g.emb[e.b] = Math.min(0.15, g.emb[e.b] + (4 * g.size[e.a]) / all); }
}
export const has = (L, id) => L.laws.includes(id);
export const gov = (L) => GOV[L.gov];
export const taxMult = (L) => { let m = GOV[L.gov].tax; for (const id of L.laws) m -= LAWS.find((x) => x.id === id).cost; return m; };
export const menMult = (L) => GOV[L.gov].men * (has(L, "army") ? 1.4 : 1);
/** What a building of this kind makes, compared with a country without laws. */
export const makeMult = (L, k) => (k === 1 && has(L, "green") ? 1.25 : k === 0 && has(L, "farm") ? 1.2 : (k === 3 || k === 4) && has(L, "school") ? 1.15 : 1);
export const claimCost = (g, c) => Math.round(RULES.justifyCost * GOV[g.s.land[c].gov].claim);

// ---------- relations: -100 (hate) to 100 (friends)
export const allied = (g, a, b) => g.ally[a].has(b);
export const pact = (g, a, b, k) => g.s.pacts.find((p) => ((p.a === a && p.b === b) || (p.a === b && p.b === a)) && (!k || p.k === k));
export const embargo = (g, a, b) => g.s.embargo.some((e) => e.a === a && e.b === b);
export function addRel(g, a, b, n) { const k = key(a, b); g.s.rel[k] = clamp((g.s.rel[k] || 0) + n, -100, 100); }
/** Why two countries like each other or not, as parts. */
export function relParts(g, a, b) {
  const s = g.s, p = { past: s.rel[key(a, b)] || 0, deal: deal(g, a, b) ? 10 : 0, pact: allied(g, a, b) ? 25 : pact(g, a, b, "nap") ? 10 : 0, embargo: -30 * (embargo(g, a, b) + embargo(g, b, a)), trust: s.land[a].bad > s.day || s.land[b].bad > s.day ? -15 : 0, foe: 0 };
  if (Object.keys(s.wars).length) { const e = enemies(g, a); if (e.length && e.some((x) => x !== b && atWar(g, x, b))) p.foe = 15; } return p;
}
export function relation(g, a, b) { if (atWar(g, a, b)) return -100; const p = relParts(g, a, b); return clamp(p.past + p.deal + p.pact + p.embargo + p.trust + p.foe, -100, 100); }

// ---------- pacts
/** How good the relation must be before b signs: the strong are harder to win over. */
export const pactNeed = (g, c, b, k) => Math.round((k === "ally" ? 40 : 0) + (k === "ally" ? 5 : 10) * clamp(Math.log2(power(g, b) / Math.max(1, power(g, c))), 0, 3));
export function pactWhy(g, c, b, k) {
  const s = g.s, L = s.land[c];
  if (!s.land[b]?.alive || b === c) return "target"; if (pact(g, c, b, k) || allied(g, c, b)) return "hasPact";
  if (atWar(g, c, b)) return "atWar"; if (claim(g, c, b) || claim(g, b, c)) return "cold"; if (L.bad > s.day) return "trust";
  if (k === "ally") { if (g.ally[c].size >= POL.maxAllies) return "alliesFull"; if (g.ally[b].size >= POL.maxAllies) return "theirAllies"; for (const x of g.ally[b]) if (atWar(g, x, c)) return "cold"; }
  if (relation(g, c, b) < pactNeed(g, c, b, k)) return "relLow";
  if (L.dip < (k === "ally" ? POL.allyCost : POL.napCost)) return "pactDip"; return null;
}
function sign(g, a, b, k) { const s = g.s; s.pacts = s.pacts.filter((p) => p !== pact(g, a, b)); s.pacts.push({ k, a, b, till: k === "ally" ? 0 : s.day + POL.napDays }); indexPolitics(g); if (a === s.player || b === s.player) say(g, "pact", { a, b, k }); }
function unsign(g, a, b, hurt) { const s = g.s, p = pact(g, a, b); if (!p) return; s.pacts = s.pacts.filter((x) => x !== p); indexPolitics(g); addRel(g, a, b, -hurt); if (a === s.player || b === s.player) say(g, "unpact", { a, b, k: p.k }); }

/** War has begun: friends of the attacked country come to help, contracts of peace between the two are gone. */
export function warBegan(g, c, b, rnd) {
  const s = g.s; addRel(g, c, b, -60); s.land[c].started++; if (s.land[c].promise?.k === "peace") broken(g, c);
  for (const x of [...g.ally[b]]) {
    addRel(g, x, c, -30); if (x === c || atWar(g, x, c)) continue;
    if (x === s.player && (truceLeft(g, x, c) || allied(g, x, c))) say(g, "allyHit", { a: c, b });
    else if (x === s.player) { s.call = { from: b, foe: c, till: s.day + 15 }; say(g, "call", { a: b, b: c }); }
    else if (!allied(g, x, c) && !truceLeft(g, x, c) && !cheat(g, c, "calm") && rnd < 0.9) join(g, x, c, b);
  }
}
function join(g, x, foe, friend) {
  const s = g.s; s.wars[key(x, foe)] = { by: x, day: s.day, taken: { [x]: 0, [foe]: 0 }, got: [], ally: friend }; s.deals = s.deals.filter((d) => !(d.a === x && d.b === foe) && !(d.a === foe && d.b === x)); g.recount(); unsign(g, x, foe, 40); s.claims = s.claims.filter((k) => !(k.a === x && k.b === foe) && !(k.a === foe && k.b === x)); addRel(g, x, friend, 20);
  say(g, "join", { a: x, b: foe, c: friend });
}

// ---------- peace terms
/** How much c has the upper hand over b. */
export function pressure(g, c, b) {
  const w = g.s.wars[key(c, b)]; if (!w) return 0; const d = w.taken[c] - w.taken[b];
  return 25 * clamp(Math.log2(Math.max(1, power(g, c)) / Math.max(1, power(g, b))), -2, 2) + (60 * d) / Math.max(3, d > 0 ? g.own[b].length + d : g.own[c].length - d) + Math.min(20, (g.s.day - w.day) / 15);
}
const grossOf = (g, c) => g.own[c].reduce((n, t) => n + income(g, t), 0);
export const tribute = (g, b) => Math.round(Math.min(g.s.land[b].money * 0.6, means(g, b) * 60));
/** What c pays for peace. Goes by its income too, so an emptied purse does not make peace cheap. */
export const payFor = (g, c) => Math.round(clamp(g.s.land[c].money * 0.6, means(g, c) * 20, means(g, c) * 60));
/** The place b would hand over to c: next to c's land, never the capital. */
export function landFor(g, c, b) { let best = -1, v = -1; if (g.own[b].length < 2) return -1; for (const t of g.own[b]) { if (g.map.terr[t].cap || !links(g, t).some((n) => g.s.terr[n].o === c)) continue; const q = g.map.terr[t].gdp * (g.s.terr[t].by === c ? 3 : 1); if (q > v) { v = q; best = t; } } return best; }
export const taken = (g, c, b) => (g.s.wars[key(c, b)]?.got || []).filter((x) => x.from === b && g.s.terr[x.t].o === c).map((x) => x.t);
export const TERMS = ["status", "tribute", "land", "pay", "back"];
/** Would b accept these terms from c? */
export function accepts(g, b, c, k) {
  const p = pressure(g, c, b), w = g.s.wars[key(b, c)]; if (!w) return false;
  if (k === "status") return wantsPeace(g, b, c); const long = g.s.day - w.day >= 20; // nobody pays on the first day of a war
  if (k === "tribute") return long && p >= 35 && tribute(g, b) >= 1; if (k === "land") return long && w.taken[c] > 0 && p >= 55 && landFor(g, c, b) >= 0;
  if (k === "pay") return payFor(g, c) >= 1 && g.s.land[c].money >= payFor(g, c) && (wantsPeace(g, b, c) || (p > -45 && g.s.day - w.day >= 10)); if (k === "back") return taken(g, c, b).length > 0 && p > -40; return false;
}
/** Carries the terms out; winner is the one who set them. */
export function settleTerms(g, c, b, k, cede) {
  const s = g.s, give = (from, to, sum) => { const n = Math.min(sum, Math.max(0, s.land[from].money)); s.land[from].money -= n; s.land[to].money += n; };
  if (k === "tribute") give(b, c, tribute(g, b)); else if (k === "pay") give(c, b, payFor(g, c)); else if (k === "land") { const t = landFor(g, c, b); if (t >= 0) cede(t, c); } else if (k === "back") for (const t of taken(g, c, b)) if (g.own[c].length > 1) cede(t, b);
}
/** Allies who only came to help go home when their friend makes peace. */
export const helpers = (g, a, b) => Object.entries(g.s.wars).filter(([k, w]) => w.ally !== undefined && ((w.ally === a && k.split("-").map(Number).includes(b)) || (w.ally === b && k.split("-").map(Number).includes(a)))).map(([k]) => k.split("-").map(Number));

// ---------- commands
export function politics(g, c, m) { // undefined: not one of these
  const s = g.s, L = s.land[c], b = m.on, ok = s.land[b]?.alive && b !== c;
  switch (m.type) {
    case "gov": if (!GOV[m.k] || m.k === L.gov) return "unknown"; if (s.day - L.govDay < POL.govDays) return "early"; if (L.dip < POL.govCost) return "govDip"; L.dip -= POL.govCost; L.gov = m.k; L.govDay = s.day; L.cheer -= 15; L.promise = null; L.choose = false; if (!m.k) L.vote = s.day + POL.voteDays; return null;
    case "law": { if (!LAWS.some((x) => x.id === m.id)) return "unknown"; if (has(L, m.id)) { L.laws = L.laws.filter((x) => x !== m.id); return null; } if (L.laws.length >= POL.maxLaws) return "lawsFull"; if (L.dip < POL.lawCost) return "lawDip"; L.dip -= POL.lawCost; L.laws.push(m.id); return null; }
    case "promise": if (!L.choose || !PROMISES.some((x) => x.id === m.id)) return "unknown"; L.choose = false; L.promise = { k: m.id, n: 0 }; return null;
    case "pact": {
      const own = s.proposal?.from === b && s.proposal.k === m.k && c === s.player; if (!ok || !["ally", "nap"].includes(m.k)) return "target";
      const why = pactWhy(g, c, b, m.k); if (why && !(own && ["relLow", "pactDip"].includes(why))) return why; if (own) s.proposal = null; else L.dip -= m.k === "ally" ? POL.allyCost : POL.napCost; sign(g, c, b, m.k); return null;
    }
    case "unpact": { const p = pact(g, c, b); if (!p) return "unknown"; unsign(g, c, b, p.k === "ally" ? 30 : 15); L.bad = Math.max(L.bad, s.day + 90); s.truces[key(c, b)] = Math.max(s.truces[key(c, b)] || 0, s.day + 30); return null; }
    case "embargo": if (!ok) return "target"; if (embargo(g, c, b)) { s.embargo = s.embargo.filter((e) => !(e.a === c && e.b === b)); indexPolitics(g); return null; } if (allied(g, c, b)) return "hasPact"; if (L.dip < POL.embargoCost) return "embDip"; L.dip -= POL.embargoCost; s.embargo.push({ a: c, b }); s.deals = s.deals.filter((d) => !(d.a === c && d.b === b) && !(d.a === b && d.b === c)); g.recount(); addRel(g, c, b, -15); indexPolitics(g); if (b === s.player) say(g, "embargo", { a: c, b }); return null;
    case "gift": { if (!ok) return "target"; if (atWar(g, c, b)) return "atWar"; if (!(m.sum >= 1)) return "amount"; if (L.money < m.sum) return "money"; addRel(g, c, b, giftWorth(g, c, b, m.sum)); (s.gifts ||= {})[`${c}>${b}`] = { sum: given(g, c, b) + m.sum, day: s.day }; L.money -= m.sum; s.land[b].money += m.sum; return null; }
    case "aid": { if (!ok) return "target"; const x = aidFor(g, c, b); if (typeof x === "string") return x; L.stock[x.k] -= x.n; s.land[b].stock[x.k] += x.n; s.aid[key(c, b)] = s.day; addRel(g, c, b, x.worth); L.cheer = Math.min(20, L.cheer + 2); return null; }
    case "call": { // asks a friend to join a war of one's own
      if (!ok || !allied(g, c, b)) return "target"; const f = m.foe; if (!atWar(g, c, f) || atWar(g, b, f)) return "unknown"; if (L.dip < POL.callCost) return "callDip"; if (allied(g, b, f) || pact(g, b, f) || truceLeft(g, b, f) || relation(g, c, b) < 50 || power(g, b) + power(g, c) < power(g, f)) return "noHelp"; L.dip -= POL.callCost; join(g, b, f, c); return null;
    }
    case "answer": { // to an ally who was attacked
      const q = s.call; if (!q) return "unknown"; s.call = null; if (!m.yes) { unsign(g, c, q.from, 40); return null; } if (atWar(g, c, q.foe) || !s.land[q.foe].alive || !atWar(g, q.from, q.foe)) return null; if (truceLeft(g, c, q.foe)) return "truce"; join(g, c, q.foe, q.from); return null;
    }
    case "noPromise": L.choose = false; return null;
    case "noProposal": s.proposal = null; return null;
  }
}
const levelsOf = (g, c) => g.own[c].reduce((n, t) => n + g.s.terr[t].b.reduce((a, b) => a + b, 0), 0);
/** n: levels built since the promise; older saves know only how many levels there were (base). */
export const promiseLeft = (g, c) => { const p = g.s.land[c].promise; return Math.max(0, 6 - (p?.n ?? levelsOf(g, c) - (p?.base ?? 0))); };
/** Points a present is worth: a small country is glad of less, and old friends are no longer surprised. */
export const given = (g, c, b) => { const x = g.s.gifts?.[`${c}>${b}`]; return x ? x.sum * 0.97 ** (g.s.day - x.day) : 0; }; // presents still remembered: many small ones are worth as much as a big one
const giftSum = (g, b, sum) => Math.min(1.4, (sum / Math.max(0.1, grossOf(g, b) * 30)) ** 0.8);
export const giftWorth = (g, c, b, sum) => 18 * (giftSum(g, b, given(g, c, b) + sum) - giftSum(g, b, given(g, c, b))) * (1 - Math.max(0, g.s.rel[key(c, b)] || 0) / 100);
/** Goods c could send to b in need, or why not. */
export function aidFor(g, c, b) {
  const s = g.s, B = s.land[b]; if (atWar(g, c, b)) return "atWar"; const k = B.short[0] > 0.01 ? 0 : B.short[1] > 0.01 ? 1 : enemies(g, b).length ? 0 : -1; if (k < 0) return "noNeed";
  if (s.day - (s.aid[key(c, b)] ?? -999) < POL.aidDays) return "aidSoon"; const want = balance(g, b).need[k] * 10, n = Math.min(want, s.land[c].stock[k] * 0.7); if (n < want * 0.1) return "aidStock"; return { k, n, worth: 4 + (10 * n) / want };
}

// ---------- a day
function broken(g, c) { const L = g.s.land[c]; L.promise = null; L.cheer -= 15; if (c === g.s.player) say(g, "broken", { a: c }); }
export function politicsDay(g) {
  const s = g.s, d = s.day;
  if (s.pacts.some((p) => p.till && p.till <= d)) { for (const p of s.pacts) if (p.till && p.till <= d && (p.a === s.player || p.b === s.player)) say(g, "ended", { a: p.a, b: p.b }); s.pacts = s.pacts.filter((p) => !p.till || p.till > d); }
  if (s.call && s.call.till < d) politics(g, s.player, { type: "answer", yes: false }); if (s.proposal && s.proposal.till < d) s.proposal = null;
  if (d % 30 === 0) { for (const k in s.rel) { s.rel[k] *= 0.98; if (Math.abs(s.rel[k]) < 0.5) delete s.rel[k]; } for (const x of s.deals) if ((s.rel[key(x.a, x.b)] || 0) < 40) addRel(g, x.a, x.b, 2.5); for (const p of s.pacts) if ((s.rel[key(p.a, p.b)] || 0) < 50) addRel(g, p.a, p.b, 1); }
  s.land.forEach((L, c) => {
    if (!L.alive) return; L.cheer *= 0.996; if (L.promise?.k === "tax" && L.tax > 20) broken(g, c); if (L.gov) return;
    if (c === s.player && L.vote - d === 60) say(g, "voteSoon", { a: c }); if (d < L.vote) return; L.vote = d + POL.voteDays;
    let kept = null; if (L.promise) { kept = L.promise.k !== "build" || promiseLeft(g, c) === 0; L.promise = null; if (kept) { L.cheer += 12; L.dip = Math.min(200, L.dip + 25); } else L.cheer -= 15; }
    const won = L.happy >= 45; if (won) L.cheer += 3; else { L.laws = []; L.dip = Math.max(0, L.dip - 30); L.happy = Math.max(L.happy, 50); L.cheer = Math.max(L.cheer, 5); }
    if (c === s.player) { L.choose = true; say(g, "vote", { a: c, won, kept }); }
  });
}

/** Computer countries: laws they need, friends they can get. rnd: a function giving 0..1 from the game's own dice. */
export function politicsThink(g, c, rnd, command) {
  const s = g.s, L = s.land[c], war = enemies(g, c).length > 0;
  if (rnd() < 0.02 && L.dip > 75 && L.laws.length < 2) { const id = war ? "army" : L.short[1] > 0.02 ? "green" : L.short[0] > 0.02 ? "farm" : L.happy < 58 ? "health" : "school"; if (!has(L, id)) command(g, c, { type: "law", id }); }
  if (!war && has(L, "army") && rnd() < 0.05) command(g, c, { type: "law", id: "army" });
  if (rnd() < 0.02 && L.dip > 85) {
    const near = [...neighbours(g, c)].filter((b) => b !== c && s.land[b].alive), pick = near.filter((b) => !allied(g, c, b) && (!pact(g, c, b) || relation(g, c, b) >= 45))[Math.floor(rnd() * near.length)];
    if (pick !== undefined) { const k = relation(g, c, pick) >= 45 && g.ally[c].size < 1 ? "ally" : "nap"; if (pick === s.player) { if (!pactWhy(g, c, pick, k) && !s.proposal && s.day - (s.proposed ?? -999) > 120) { s.proposed = s.day; s.proposal = { from: c, k, till: s.day + 20 }; L.dip -= POL.napCost; say(g, "propose", { a: c, k }); } } else command(g, c, { type: "pact", on: pick, k }); }
  }
  for (const e of s.embargo) if (e.a === c && (s.rel[key(c, e.b)] || 0) > -20 && rnd() < 0.05) { command(g, c, { type: "embargo", on: e.b }); break; }
  if (rnd() < 0.01 && L.dip > 60) { const b = [...neighbours(g, c)].find((x) => s.land[x].alive && !atWar(g, c, x) && !embargo(g, c, x) && (s.rel[key(c, x)] || 0) < -35); if (b !== undefined) command(g, c, { type: "embargo", on: b }); }
}
