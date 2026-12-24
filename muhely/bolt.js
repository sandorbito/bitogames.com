// The rules of the workshop: does it fit, does it do what the customer needs, what is it worth, why does it not start. No picture.
import { PARTS as P, KINDS, ORDERS, BONUS, RETURN, START, SMALL, UPGRADES, CAUSES } from "./adat.js";

export const empty = () => ({ cpu: null, lap: null, ram: null, n: 1, tar: [], gpu: null, hut: null, tap: null, haz: null });
export const price = (l) => KINDS.reduce((s, k) => s + (k === "tar" ? l.tar.reduce((a, t) => a + P[t].k, 0) : l[k] ? P[l[k]].k * (k === "ram" ? l.n : 1) : 0), 0);
export const facts = (l) => { const T = l.tar.map((t) => P[t]); return { cpu: P[l.cpu]?.p || 0, img: Math.max(P[l.cpu]?.ig || 0, P[l.gpu]?.p || 0), ram: l.ram ? P[l.ram].gb * l.n : 0, gb: T.reduce((s, t) => s + t.gb, 0), fast: T.reduce((s, t) => s + (t.fast ? t.gb : 0), 0), noise: (P[l.hut]?.noise || 0) + (P[l.haz]?.noise || 0) }; };

/** Everything that does not go together: [{ rule, kinds, a, b }]. Parts that are not chosen yet do not count. */
export function clashes(l) {
  const c = P[l.cpu], b = P[l.lap], r = P[l.ram], g = P[l.gpu], h = P[l.hut], t = P[l.tap], d = P[l.haz], out = [], add = (rule, kinds, a, z) => out.push({ rule, kinds, a, b: z });
  if (c && b && c.s !== b.s) add("S1", ["cpu", "lap"], c.s, b.s);
  if (r && b && r.d !== b.d) add("S2", ["ram", "lap"], r.d, b.d);
  if (b && l.n > b.slots) add("S3", ["ram", "lap"], l.n, b.slots);
  if (b && d && b.big && !d.big) add("S4lap", ["lap", "haz"]);
  if (g && d && g.len > d.len) add("S4gpu", ["gpu", "haz"], g.len, d.len);
  if (h && d && h.h > d.h) add("S4hut", ["hut", "haz"], h.h, d.h);
  if (h && c && h.w < c.w) add("S5", ["hut", "cpu"], h.w, c.w);
  if (g && t && t.w < g.w) add("S6", ["tap", "gpu"], t.w, g.w);
  if (b && l.tar.filter((x) => P[x].m2).length > b.m2) add("S8", ["tar", "lap"], l.tar.filter((x) => P[x].m2).length, b.m2);
  if (l.tar.length && !l.tar.some((x) => P[x].fast)) add("S9", ["tar"]);
  return out;
}
export const missing = (l) => KINDS.filter((k) => k !== "gpu" && (k === "tar" ? !l.tar.length : !l[k]));
/** Where does the picture come from? Only a question at the offer, it may be ordered without it. */
export const noImage = (l) => !!l.cpu && !P[l.cpu].ig && !l.gpu;
export const meets = (need, l) => { const f = facts(l); return Object.fromEntries(Object.entries(need).map(([k, v]) => [k, f[k] >= v])); };
export const good = (need, l) => Object.values(meets(need, l)).every(Boolean);
export const canOrder = (o, l) => !missing(l).length && !clashes(l).length && price(l) + o.fee <= o.budget;
export function wishDone(o, l, lists) { const w = o.wish; if (!w) return true; if (w.left) return o.budget - o.fee - price(l) >= w.left; if (w.haz) return l.haz === w.haz; if (w.noise !== undefined) return facts(l).noise <= w.noise; if (w.allRam) return lists.every((x) => facts(x).ram >= w.allRam); return true; }

/** Every working machine of the catalogue (for the tests and the small jobs). */
export function* machines() {
  const of = (k) => Object.keys(P).filter((i) => P[i].kind === k), T = of("tar"), pairs = T.flatMap((a, i) => [[a], ...T.slice(i).map((b) => [a, b])]);
  for (const cpu of of("cpu")) for (const lap of of("lap")) { if (P[cpu].s !== P[lap].s) continue; for (const ram of of("ram")) { if (P[ram].d !== P[lap].d) continue; for (const n of [1, 2]) for (const tar of pairs) for (const gpu of [null, ...of("gpu")]) for (const hut of of("hut")) for (const tap of of("tap")) for (const haz of of("haz")) { const l = { cpu, lap, ram, n, tar, gpu, hut, tap, haz }; if (!clashes(l).length && !noImage(l)) yield l; } } }
}

// ---- the machine that comes back: what gives it 32 GB?
/** Ways to reach gb: { keep modules?, add which, how many, price }. */
export function ramWays(l, gb) {
  const out = [], b = P[l.lap], has = P[l.ram].gb, free = b.slots - l.n; if (has * l.n >= gb) return [{ type: "none", add: null, n: 0, k: 0 }];
  for (const id of Object.keys(P)) { const r = P[id]; if (r.kind !== "ram" || r.d !== b.d) continue; for (const n of [1, 2]) { if (n <= free && has * l.n + r.gb * n >= gb) out.push({ type: "add", add: id, n, k: r.k * n }); if (n <= b.slots && r.gb * n >= gb) out.push({ type: "swap", add: id, n, k: r.k * n }); } }
  return out.sort((a, z) => a.k - z.k);
}

// ---- putting it together. Every part and cable is one step; what builds on what is Athéné's 8th point
export const PLACE = { lap: "tray", cpu: "socket", paste: "socket", hut: "socket", ram: "ram", m2: "m2", sata: "bay", gpu: "pcie", tap: "psu", mainCable: "cMain", cpuCable: "cCpu", gpuCable: "cGpu", driveCable: "cDrive", fanCable: "cFan" };
/** The things on the table for this list. */
export function items(l) {
  const out = [{ id: "lap", part: l.lap }, { id: "tap", part: l.tap }, { id: "cpu", part: l.cpu }, { id: "paste" }, { id: "hut", part: l.hut }]; for (let i = 0; i < l.n; i++) out.push({ id: "ram" + i, kind: "ram", part: l.ram });
  l.tar.forEach((t, i) => out.push({ id: "tar" + i, kind: P[t].m2 ? "m2" : "sata", part: t })); if (l.gpu) out.push({ id: "gpu", part: l.gpu }); out.push({ id: "mainCable" }, { id: "cpuCable" }, { id: "fanCable" }); if (l.gpu) out.push({ id: "gpuCable" }); if (l.tar.some((t) => !P[t].m2)) out.push({ id: "driveCable" });
  return out.map((x) => ({ kind: x.id.replace(/\d$/, ""), ...x }));
}
/** Everything that belongs to a machine on the bench: its list, new modules, without what was taken out. */
export const stuff = (a) => [...items(a.list), ...(a.extra || [])].filter((x) => !(a.gone || []).includes(x.id));
export const assembly = (l, full = false) => { const a = { list: l, in: {}, slots: Array(P[l.lap].slots).fill(null), faults: [], fixed: {} }; if (full) for (const it of items(l)) a.in[it.id] = true; if (full) bySlots(l).forEach((s, i) => { a.slots[s] = "ram" + i; }); return a; };
/** Slots by the manual: two modules go to the second and the fourth of four. */
export const bySlots = (l) => { const n = P[l.lap].slots; return l.n === 1 ? [n === 4 ? 1 : 0] : n === 4 ? [1, 3] : [0, 1]; };
const NEED = { cpu: ["lap"], paste: ["cpu"], hut: ["cpu", "paste"], ram: ["lap"], m2: ["lap"], gpu: ["lap"], mainCable: ["tap", "lap"], cpuCable: ["tap", "lap"], fanCable: ["hut"], gpuCable: ["tap", "gpu"], driveCable: ["tap", "tar"] };
/** Put a thing somewhere. Returns null or { why, need }. */
export function put(a, id, place, slot) {
  const it = stuff(a).find((x) => x.id === id); if (!it || a.in[id]) return { why: "gone" };
  if (PLACE[it.kind] !== place) return { why: "place" };
  for (const n of NEED[it.kind] || []) if (n === "tar" ? !Object.keys(a.in).some((k) => k.startsWith("tar") && !P[a.list.tar[k.slice(3)]].m2) : !a.in[n]) return { why: "need", need: n };
  if (it.kind === "ram") { if (!(slot in a.slots)) return { why: "place" }; if (a.slots[slot]) return { why: "full" }; a.slots[slot] = id; }
  a.in[id] = true; return null;
}
export const allParts = (a) => stuff(a).every((x) => a.in[x.id] || /Cable|paste/.test(x.id)); // a forgotten cable is allowed: the first start will tell
export const slotsRight = (a) => !!a.extra || bySlots(a.list).every((s) => a.slots[s]);

/** Where does the start stop? "ok" when everything works. cause = the real reason. */
export function boot(a) {
  const no = (c) => a.faults.includes(c), i = a.in, l = a.list, r = (stop, cause) => ({ stop, cause });
  if (!i.mainCable || no("mainCable")) return r("dead", "mainCable"); if (no("tapDead")) return r("dead", "tapDead");
  if (!i.cpuCable || no("cpuCable")) return r("cpu", "cpuCable"); if (no("cpuBad")) return r("cpu", "cpuBad");
  if (no("ramHalf")) return r("mem", "ramHalf"); if (no("ramBad")) return r("mem", "ramBad"); if (no("ramSlot")) return r("mem", "ramSlot");
  if (l.gpu && no("gpuLoose")) return r("img", "gpuLoose"); if (l.gpu && (!i.gpuCable || no("gpuCable"))) return r("img", "gpuCable"); if (noImage(l)) return r("img", "noImage");
  const sys = l.tar.findIndex((t) => P[t].fast); if (!P[l.tar[sys]].m2 && (!i.driveCable || no("driveCable"))) return r("sys", "driveCable"); if (no("noSystem")) return r("sys", "noSystem");
  if (!i.fanCable || no("fanCable")) return r("hot", "fanCable"); if (!i.paste) return r("hot", "noPaste");
  return r("ok", null);
}
export const suspects = (a) => { const s = boot(a).stop; return s === "ok" ? [] : CAUSES[s].filter((c) => a.list.gpu || !/^gpu/.test(c)); };
/** Look at one cause. True = that was it; then it is repaired as well. */
export function inspect(a, cause) {
  const b = boot(a); if (b.cause !== cause) return false; a.faults = a.faults.filter((c) => c !== cause); a.fixed[cause] = true; if (/Cable$/.test(cause)) a.in[cause] = true; if (cause === "noPaste") a.in.paste = true; return true;
}

// ---- money: result = fee + bonus - cost of mistakes. The customer's money for the parts never touches the till
export const settle = (fee, o) => { const bonus = BONUS * (!!o.need + !!o.wish + !!o.reason) * (o.small ? 0 : 1), cost = o.small ? 0 : Math.min(Math.floor(fee / 2), RETURN * (o.returns || 0)); return { fee, bonus, cost, sum: fee + bonus - cost }; };
export const fresh = () => ({ v: 1, money: START, done: {}, small: 0, lastSmall: null, up: [], routine: {}, book: [], zoe: null, job: null, wait: null, fault: null, sign: 0, seen: 0, n: 0 }); // n counts the saves: that is how two open pages notice each other
/** Pay an order once. A second time gives nothing. */
export function payOrder(s, id, r) { if (s.done[id]) return false; s.done[id] = r; s.money += r.sum; return true; }
export function buy(s, u) { const k = UPGRADES[u]; if (!k || s.up.includes(u) || s.money < k) return false; s.money -= k; s.up.push(u); return true; }
export const nextOrder = (s) => ORDERS.find((o) => !s.done[o.id]) || null;

export const KEY = "bito-muhely-1"; const OLD = "bito-muhely-regi", obj = (x) => !!x && typeof x === "object" && !Array.isArray(x), copy = (x) => JSON.parse(JSON.stringify(x));
const sane = (s) => obj(s) && s.v === 1 && Number.isFinite(s.money) && s.money >= 0 && obj(s.done) && Array.isArray(s.up) && Array.isArray(s.book) && obj(s.routine);
const okList = (l) => obj(l) && KINDS.every((k) => (k === "tar" ? Array.isArray(l.tar) && l.tar.length < 3 && l.tar.every((t) => P[t]?.kind === "tar") : l[k] === null || P[l[k]]?.kind === k)) && (l.n === 1 || l.n === 2);
const okBench = (a) => obj(a) && okList(a.list) && !missing(a.list).length && a.list.tar.some((t) => P[t].fast) && obj(a.in) && Array.isArray(a.slots) && a.slots.length === P[a.list.lap].slots && Array.isArray(a.faults) && obj(a.fixed) && (a.extra === undefined || (Array.isArray(a.extra) && a.extra.every((x) => P[x?.part]?.kind === "ram"))) && (a.gone === undefined || Array.isArray(a.gone));
const BENCH = ["build", "close", "guess", "boot", "fix"], PHASES = { build: ["ask", "offer", "parcel", ...BENCH, "hand"], club: ["ask", "offer", ...BENCH, "others", "hand"], upgrade: ["ask", "ways", ...BENCH, "hand"], fix: ["ask", ...BENCH, "hand"], free: ["offer", ...BENCH], cable: BENCH, tight: BENCH, odd: ["odd"], ram: ["ways", ...BENCH] };
/** Can this job be carried on? A job from an older or damaged save may lack what its page needs. */
export function okJob(j) {
  const o = obj(j) && ORDERS.find((x) => x.id === j.id), type = !obj(j) ? "" : j.id === "szabad" ? "free" : j.id === "small" ? j.type : o?.type; if (!Object.hasOwn(PHASES, type) || !PHASES[type].includes(j.phase) || !Array.isArray(j.asked)) return false;
  if (j.returns !== undefined && !Number.isInteger(j.returns)) return false; if (j.kind !== undefined && !KINDS.includes(j.kind)) return false; if (j.wrong && !(P[j.wrong.want] && P[j.wrong.got])) return false;
  if (type === "club" ? !Array.isArray(j.lists) || j.lists.length !== o.needs.length || !j.lists.every(okList) || !j.lists[j.cur] : !(type === "fix" && j.phase === "ask") && !okList(j.list)) return false;
  if (["parcel", "others", ...BENCH].includes(j.phase) && !(okBench(j.a) && obj(j.power))) return false; return j.phase !== "fix" || Array.isArray(j.out);
}
const ZOE = { cpu: "C3", lap: "A1", ram: "R1", n: 2, tar: ["T2"], gpu: "G2", hut: "H1", tap: "P2", haz: "D1" }; // if her machine was lost from the save
/** What was saved, made whole: money and finished orders stay even when the job on the bench is damaged. Null when nothing can be kept. */
export function clean(s) {
  if (!sane(s)) return null; for (const k of ["job", "wait"]) { if (s[k] && !okJob(s[k])) s[k] = null; const j = s[k]; if (j?.phase === "boot") { j.phase = "guess"; j.power.run = false; } } if (!s.job) { s.job = s.wait || null; s.wait = null; }
  if (s.done.zoe && !(okList(s.zoe?.list) && !missing(s.zoe.list).length)) s.zoe = { v: 1, list: copy(ZOE), slots: null }; if (s.fault && !ORDERS.some((o) => o.faults?.includes(s.fault))) s.fault = null; s.n = s.n || 0; return s;
}
const read = (t) => { try { return clean(JSON.parse(t)); } catch { return null; } };
/** Saves; the one before stays as a spare. True, false when the browser does not let us, "other" when another open page has saved since. */
export function save(s, box) {
  const n = s.n || 0; try { box ??= localStorage; const old = box.getItem(KEY), was = old && read(old); if (was && was.n !== n) return "other"; s.n = n + 1; const t = JSON.stringify(s); if (was) box.setItem(KEY + "-elozo", old); box.setItem(KEY, t); return true; } catch { s.n = n; return false; }
}
export function load(box) { for (const k of [KEY, KEY + "-elozo"]) { try { const s = read((box ?? localStorage).getItem(k)); if (s) return s; } catch { return null; } } return null; }
export const canStore = () => { try { localStorage.getItem(KEY); return true; } catch { return false; } };

// ---- workshops put aside: the newest first, none of them is lost by opening or bringing back another
const aside = (box) => { try { const o = JSON.parse((box ?? localStorage).getItem(OLD)); return (Array.isArray(o) ? o : [o]).map(clean).filter(Boolean); } catch { return []; } }, touched = (s) => Object.keys(s.done).length > 0 || s.up.length > 0 || s.small > 0 || !!s.job;
export const hasOld = (box) => aside(box).length > 0;
/** A new workshop, or null when this one could not be put aside. */
export function reset(s, box) { try { box ??= localStorage; if (touched(s)) box.setItem(OLD, JSON.stringify([s, ...aside(box)])); return { ...fresh(), n: s.n || 0 }; } catch { return null; } }
/** The newest one from aside; this one goes to the end of the line. */
export function undo(s, box) { try { box ??= localStorage; const [o, ...rest] = aside(box); if (!o) return null; box.setItem(OLD, JSON.stringify(touched(s) ? [...rest, s] : rest)); return { ...o, n: s.n || 0 }; } catch { return null; } }

// ---- small jobs, made from checked patterns
export const JOBS = ["cable", "tight", "odd", "ram"];
export function smallJob(s, rnd = Math.random) {
  const pool = JOBS.filter((j) => j !== s.lastSmall), type = pool[Math.floor(rnd() * pool.length)], any = (a) => a[Math.floor(rnd() * a.length)], d5 = rnd() < 0.5;
  const list = d5 ? { cpu: any(["C4", "C5"]), lap: any(["A3", "A4"]), ram: "R3", n: 1, tar: [any(["T1", "T2"])], gpu: any([null, "G1"]), hut: "H2", tap: "P2", haz: "D2" } : { cpu: "C1", lap: any(["A1", "A2"]), ram: "R1", n: 1, tar: [any(["T1", "T2"])], gpu: any([null, "G1"]), hut: "H1", tap: "P1", haz: "D2" };
  const causes = { cable: ["mainCable", "cpuCable", "fanCable", ...(list.gpu ? ["gpuCable"] : []), ...(list.tar[0] === "T1" ? ["driveCable"] : [])], tight: ["ramHalf", ...(list.gpu ? ["gpuLoose"] : [])] }[type];
  const odd = type === "odd" ? any(d5 ? [{ ram: "R1" }, { cpu: "C3" }] : [{ ram: "R4" }, { cpu: "C5" }, { gpu: "G3", haz: "D1", lap: "A1", tap: "P3" }]) : null;
  return { type, list: odd ? { ...list, ...odd } : list, fault: causes ? any(causes) : null };
}
export { SMALL };
