// The workshop around the bench: orders, offer, parcels, building, first start, finding the fault, handing over. Rules: bolt.js, picture: szerelo.js.
import { PARTS, KINDS, PIC, ORDERS, UPGRADES, RETURN, SMALL } from "./adat.js";
import * as B from "./bolt.js";
import { safety } from "./gep.js";
import { icon } from "./ikon.js";
import { sound } from "./hang.js";
import { createPress } from "./nyomo.js";

const $ = (id) => document.getElementById(id), wait = (ms) => new Promise((r) => setTimeout(r, ms)), ICON = { cpu: "chip", lap: "board", ram: "ram", tar: "disk", gpu: "card", hut: "fan", tap: "plug", haz: "box", paste: "drop", cable: "cable" };
const LIGHTS = ["cpu", "mem", "img", "sys"], isCable = (k) => /Cable$/.test(k);

export function createShop(S, T, { openLesson, build, language }) {
  const U = T.ui, btn = (a, text, cls = "", i = "") => `<button class="gomb ${cls}" data-act="${a}">${i ? icon(i, 21) : ""}<span>${text}</span></button>`, pic = (id, cls = "") => `<img class="${cls}" src="kep/${PIC[id]}.webp" alt="" loading="lazy">`, face = (w, cls = "arc") => `<img class="${cls}" src="kep/${w}.webp" alt="">`;
  let s = B.load() || B.fresh(), canSave = B.canStore(), active = false, page = "home", view = {}, stage = null, msg = null, busy = false, holding = 0, press = [0, 0], pad = null, starts = 0, other = false, owed = null;
  const job = () => s.job, order = (id = s.job?.id) => ORDERS.find((o) => o.id === id), text = (id = s.job?.id) => T.orders[id], store = () => { const r = B.save(s); canSave = r !== false; if (r === "other") queueMicrotask(adopt); }, say = (kind, title, line = "") => { msg = { kind, title, line }; $("hirek").textContent = title + " " + line; };
  const L = () => (job().lists ? job().lists[job().cur] : job().list), name = (id) => T.part[id], label = (it) => (it.part ? name(partOf(it)) : T.build.item[it.kind]), partOf = (it) => (job()?.wrong && it.part === job().wrong.want && job().wrong.kind === kindOf(it) ? job().wrong.got : it.part), kindOf = (it) => (it.kind === "m2" || it.kind === "sata" ? "tar" : it.kind);
  const go = (p) => { page = p; msg = null; view.sure = null; draw(); $("lap").scrollTop = 0; }, phase = (p) => { job().phase = p; msg = null; view = {}; store(); page = "job"; draw(); $("lap").scrollTop = 0; };
  /** Another open page has gone further: take over what it saved, never write over it. */
  function adopt() { const o = B.load(); if (!o) return; s = o; starts++; busy = false; stage = null; view = {}; msg = null; owed = null; page = "home"; other = true; if ($("konyv").open && active) $("konyv").close(); draw(); }
  /** A start that was left half way begins again at the guess. */
  function rest() { const j = job(); if (j?.phase !== "boot") return; starts++; busy = false; j.phase = "guess"; safety(j.power, "off"); view = {}; if (stage) Object.assign(stage.b, { dark: false, lights: 0, stop: -1 }); store(); }
  const small = () => job()?.id === "small", budgetFor = (o) => o.budget - o.fee - (o.needs ? job().lists.reduce((q, l, i) => q + (i === job().cur ? 0 : B.price(l)), 0) : 0), spent = () => (job().lists ? job().lists.reduce((q, l) => q + B.price(l), 0) : B.price(L()));

  // ---------------------------------------------------------------- the top bar, the same everywhere
  const STEPS = { ask: 0, offer: 1, ways: 1, odd: 1, parcel: 2, build: 3, close: 3, guess: 4, boot: 4, fix: 5, hand: 6, trial: 6 };
  function head() {
    const j = page === "job" && job(), title = j ? (small() ? T.smallJobs[j.type][0] : j.id === "szabad" ? U.test : text().title) : { home: "", book: T.book.title, till: U.till, desk: U.desk, menu: U.menu, done: view.title || "", quiz: view.title || "", sign: U.sign }[page], now = j ? STEPS[j.phase] : -1; $("fejlec").className = page === "home" ? "otthon" : "";
    if (page === "home") { $("fejlec").innerHTML = `<button class="penz" data-act="page:till" aria-label="${U.till}: ${s.money} ${T.kr}">${icon("coin")}<b>${s.money} ${T.kr}</b></button><span class="kozep nevtabla"><b>${T.game[0]}</b><small>${T.game[1]}</small></span><button class="kerek" data-act="page:book" aria-label="${U.book}">${icon("book")}</button><button class="kerek" data-act="page:menu" aria-label="${U.menu}">${icon("menu")}</button>`; return; }
    $("fejlec").innerHTML = `<button class="kerek halk" data-act="home" aria-label="${U.home}">${icon("back")}</button><div><h1>${title}</h1>${now >= 0 && !small() && j.id !== "szabad" ? `<div class="sav" role="img" aria-label="${T.step[now]}">${T.step.map((_, i) => `<i class="${i < now ? "kesz" : i === now ? "most" : ""}"></i>`).join("")}</div>` : ""}</div>${j ? `<button class="kerek" data-act="page:book" aria-label="${U.book}">${icon("book")}</button>` : ""}${j && j.phase === "build" ? `<button class="kerek" data-act="help" aria-label="${U.help}">${icon("q")}</button>` : ""}`;
  }

  // ---------------------------------------------------------------- pages
  const P = {
    home() {
      const o = B.nextOrder(s), j = job(), who = j ? (small() ? null : order()?.who) : o?.who, spot = (c, a, i, t) => `<button class="hely ${c}" data-act="${a}">${icon(i, 18)}${t}</button>`, has = (u) => s.up.includes(u);
      const card = j ? [U.goOn, small() ? T.smallJobs[j.type][0] : j.id === "szabad" ? U.test : text().title, btn("resume", U.resume, "fo")] : o ? [U.newOrder, text(o.id).title, btn("take", U.look, "fo")] : [U.none, U.noneText, btn("page:desk", U.look, "fo")];
      return `<div class="muhely"><div class="szoba"><div class="alap"></div>${["tabla", "macska", "polc", "mero", "asztal"].filter(has).map((u) => `<div class="uj u-${u}"></div>`).join("")}${has("tabla") ? `<b class="cegtabla">${T.signs[s.sign] || T.signs[0]}</b>` : ""}${spot("h-rend", j ? "resume" : "take", "star", U.orders)}${spot("h-asztal", "page:desk", "board", U.desk)}${spot("h-kassza", "page:till", "coin", U.till)}</div><div class="hivo">${who ? face(who) : `<span class="ikon">${icon(j ? "board" : "star", 27)}</span>`}<div><small>${card[0]}</small><h2>${card[1]}</h2></div>${card[2]}</div></div>`;
    },
    desk() {
      const free = !job() || (s.up.includes("asztal") && !s.wait);
      return `<div class="kozepre"><section class="tabla"><h2>${U.desk}</h2><p>${U.smallText}</p>${job() ? `<p class="ajanl">${U.busy}</p>${btn("resume", U.resume, "fo")}` : ""}${free ? btn("small", U.small, job() ? "" : "fo") : ""}${!job() || small() ? "" : job().id === "szabad" ? btn("sure:quit", U.quit, "csendes") : btn("sure:drop", U.drop, "csendes")}${["drop", "quit"].includes(view.sure) ? sure(view.sure) : ""}</section>${free && !job() ? `<section class="tabla"><h2>${U.test}</h2><p>${U.freeText}</p>${btn("free", U.free)}</section>` : ""}${free && !job() && Object.keys(s.done).some((k) => k !== "ilka") ? `<section class="tabla"><h2>${U.practice}</h2><p>${U.practiceText}</p><div class="valaszok">${ORDERS.filter((o) => s.done[o.id] && o.type !== "lesson").map((o) => `<button class="valasz sorban" data-act="take:${o.id}">${face(o.who)}<b>${text(o.id).title}</b></button>`).join("")}</div></section>` : ""}</div>`;
    },
    till: () => `<div class="kozepre szeles"><section class="tabla"><h2>${U.upgrades}</h2><p>${U.upText}</p><div class="penzsor">${icon("coin")}<b>${s.money} ${T.kr}</b></div></section><div class="fejl">${Object.entries(UPGRADES).map(([u, k]) => { const has = s.up.includes(u); return `<section class="tabla ${has ? "megvan" : ""}"><h3>${T.up[u][0]}</h3><p>${T.up[u][1]}</p>${has ? (u === "tabla" ? btn("page:sign", U.sign) : `<span class="cimek jo">${icon("ok", 15)}${U.bought}</span>`) : view.sure === "buy-" + u ? `<div class="kerdes biztosan" role="alert"><p><b>${U.buySure}</b><br>${U.buyLeft.replace("%1", k).replace("%2", s.money - k)}</p><div class="sor">${btn("buy:" + u, U.yes, "fo")}${btn("sure:", U.no)}</div></div>` : `<button class="gomb ${s.money >= k ? "fo" : ""}" data-act="${s.money < k ? "" : "sure:buy-" + u}" ${s.money < k ? "aria-disabled=true" : ""}><span>${U.buy}, ${k} ${T.kr}</span></button>`}</section>`; }).join("")}</div></div>`,
    sign: () => `<div class="kozepre"><section class="tabla"><h2>${U.sign}</h2><div class="valaszok">${T.signs.map((n, i) => `<button class="valasz ${s.sign === i ? "jo" : ""}" data-act="sign:${i}">${n}</button>`).join("")}</div></section></div>`,
    menu: () => `<div class="kozepre"><section class="tabla"><h2>${U.lang}</h2><div class="sor harmas">${[["hu", "Magyar"], ["en", "English"], ["zh", "中文"]].filter(([k]) => language.has.includes(k)).map(([k, n]) => `<button class="gomb ${T.code === k ? "valasztva" : ""}" data-act="lang:${k}" aria-pressed="${T.code === k}" lang="${k}">${n}</button>`).join("")}</div>${btn("sound", `${U.sound}: ${sound.on ? U.on2 : U.off2}`, "", sound.on ? "loud" : "mute")}</section><section class="tabla"><p>${U.saved}</p><p>${U.private}</p><p><b>${U.real}</b></p>${btn("sure:reset", U.reset, "csendes")}${view.sure === "reset" ? sure("reset") : ""}${B.hasOld() ? btn("sure:undo", U.undo, "csendes") : ""}${view.sure === "undo" ? sure("undo") : ""}${view.fail ? `<p class="ajanl nemment" role="alert">${U.noRoom}</p>` : ""}</section></div>`,
    book() {
      const w = T.book; return `<div class="konyv2"><section><h2>${w.words}</h2>${w.w.map(([i, a, b]) => `<div class="szo"><span class="ikon">${icon(i, 26)}</span><div><b>${a}</b><p>${b}</p></div></div>`).join("")}${s.book.includes("master") ? `<div class="szo mester"><span class="ikon">${icon("star", 26)}</span><div><b>${w.master}</b><p>${w.masterText}</p></div></div>` : ""}</section><section><h2>${w.causes}</h2>${s.book.filter((c) => T.cause[c]).map((c) => `<div class="szo"><span class="ikon">${icon("ok", 24)}</span><div><b>${T.cause[c][0]}</b><p>${T.cause[c][1]}</p></div></div>`).join("") || `<p>${w.none}</p>`}<div class="kerdes"><b>${w.family}</b><p>${w.familyText}</p></div></section></div>`;
    },
    done() { // what came of it: shown after the money is already counted
      const r = view.r, o = order(view.id), t = text(view.id); return `<div class="ket">${customer(o, view.line)}<section class="tabla"><div class="uzenet ${view.good ? "jo" : "segit"}"><div class="ikon">${icon(view.good ? "ok" : "q", 27)}</div><p>${view.why}</p></div><h2>${U.till2}</h2><div class="szamla"><div><b>${U.came}</b><small>${U.feeBonus(r.fee, r.bonus)}</small><strong>${r.fee + r.bonus}</strong></div><div class="ki"><b>${U.went}</b><small>${r.cost ? U.returns : U.noCost}</small><strong>${r.cost ? "−" + r.cost : 0}</strong></div><div class="ossz"><b>${U.kept}</b><strong>${r.sum} ${T.kr}</strong></div></div>${view.parts !== undefined ? `<p class="kulon"><b>${U.theirs}</b> ${U.theirsText(view.parts, view.rest)}</p>` : ""}${view.marks ? `<div class="biztos">${view.marks.map(([k, ok]) => `<span class="${ok ? "" : "meg"}">${icon(ok ? "ok" : "x", 14)}${U[k]}</span>`).join("")}</div>` : ""}${view.practice ? `<p class="ajanl">${U.practiceEnd}</p>` : ""}${view.end ? `<div class="kerdes"><b>${T.end[0]}</b><p>${T.end[1]}</p></div>` : ""}${t?.trial ? btn("trial", U.trial, "fo") : ""}${btn("home", U.home, t?.trial ? "csendes" : "fo")}</section></div>`;
    },
    quiz() { const q = view.quiz; return `<div class="kozepre"><section class="tabla"><h2>${q.q}</h2>${answers(q.a, view.order, view.pick, "quiz")}${view.pick !== null ? btn("home", U.home, "fo") : ""}</section></div>`; },
    job: () => (J[job().phase] || J.ask)(),
  };
  const sure = (k) => `<div class="kerdes"><p>${{ reset: U.resetSure, undo: U.undoSure, quit: U.quit + "?" }[k] || U.drop + "?"}</p><div class="sor">${btn("do:" + k, U.yes)}${btn("sure:", U.no)}</div></div>`;
  const answers = (a, ord, pick, act) => `<div class="valaszok">${ord.map((i) => `<button class="valasz ${pick !== null ? (i === 0 ? "jo" : "") + (pick === i ? " valasztott" : "") : ""}" data-act="${act}:${i}" ${pick !== null ? 'aria-disabled="true"' : ""}>${a[i][0]}${pick !== null ? `<span>${a[i][1]}</span>` : ""}</button>`).join("")}</div>`, mix = () => [0, 1, 2].sort(() => Math.random() - 0.5);
  const customer = (o, line) => `<section class="ugyfel">${o ? face(o.who, "nagyarc") : `<div class="nagyarc ures">${icon("talk", 70)}</div>`}<p class="buborek">${line}</p></section>`;
  const note = () => (msg ? `<div class="uzenet ${msg.kind}"><div class="ikon">${icon({ jo: "ok", nem: "x", segit: "q" }[msg.kind] || "talk", 27)}</div><div><h2>${msg.title}</h2>${msg.line ? `<p>${msg.line}</p>` : ""}</div></div>` : "");

  /** What the customer wants: only what was asked for is known. */
  function needs(o, l) {
    const j = job(), need = o.needs ? o.needs[j.cur] : o.need, m = B.meets(need, l), f = B.facts(l), any = Object.keys(need);
    return any.filter((k) => k !== "fast").map((k) => { const known = o.needs || j.id === "zoe2" || j.asked.includes(o.ask[k]), chosen = { cpu: l.cpu, img: l.cpu || l.gpu, ram: l.ram, gb: l.tar.length }[k], ok = m[k] && (k !== "gb" || !need.fast || m.fast), n = need[k], soft = k === "img" && n <= 10; return `<div class="igeny ${known && chosen ? (ok ? "ok" : "keves") : ""}">${icon({ cpu: "chip", img: "screen", ram: "ram", gb: "disk" }[k], 22)}<div><b>${known ? (soft ? T.picture : `${T.need[k][0]} ${n}${T.need[k][1]}`) : T.need[k][0]}</b><small>${known ? (k === "gb" && need.fast ? `${T.need.fast[0]} ${need.fast}${T.need.fast[1]}. ` : "") + (chosen ? U_has(soft ? (f.img ? T.verdict.ok : "–") : f[k] + T.need[k][1]) : "") : T.unknown}</small></div>${known && chosen ? icon(ok ? "ok" : "x", 20) : ""}</div>`; }).join("") + (o.wish ? `<div class="igeny ${j.asked.includes(o.wish.ask) && B.wishDone(o, l, j.lists) && !B.missing(l).length ? "ok" : ""}">${icon("star", 22)}<div><b>${j.asked.includes(o.wish.ask) ? text().wish : U.wish}</b><small>${j.asked.includes(o.wish.ask) ? "" : T.unknown}</small></div></div>` : "");
  }
  const U_has = (v) => T.has + v;

  // ---------------------------------------------------------------- pages of a job
  const J = {
    ask() { const o = order(), t = text(), j = job(), left = 3 - j.asked.length; return `<div class="ket">${customer(o, view.answer || t.line)}<section class="tabla"><div class="cimsor"><h2>${t.title}</h2><span class="cimek">${icon("coin", 16)}${U.budget}: ${o.budget} ${T.kr}</span></div><p>${U.three}</p><div class="valaszok">${t.qs.map(([q, a], i) => { const on = j.asked.includes(i); return `<button class="valasz ${on ? "jo" : ""}" data-act="ask:${i}" ${on || !left ? 'aria-disabled="true"' : ""}>${q}${on ? `<span>${a}</span>` : ""}</button>`; }).join("")}</div><p class="cimek">${U.left(left)}</p><div class="sor">${btn("decline", U.decline)}${btn("asked", o.type === "fix" ? U.look : U.offer, "fo")}</div></section></div>`; },
    offer() {
      const o = order(), j = job(), l = L(), free = j.id === "szabad", k = j.kind || "cpu", at = KINDS.indexOf(k), sum = spent(), fee = o?.fee || 0, rest = free ? 0 : o.budget - fee - sum, tab = view.tab || "cat";
      const ids = Object.keys(PARTS).filter((i) => PARTS[i].kind === k), max = { cpu: 90, gpu: 80 }[k], mark = o && (o.needs ? o.needs[j.cur] : o.need), nk = { cpu: "cpu", gpu: "img" }[k], want = mark && nk && (o.needs || j.asked.includes(o.ask[nk])) ? mark[nk] : 0;
      const cards = ids.map((id) => { const v = verdict(id, want), p = PARTS[id], on = v.in; return `<button class="arucikk ${on ? "bent" : ""}" data-act="part:${id}" aria-pressed="${on}">${pic(id)}<span class="ar"><b>${name(id)}</b><b>${p.k} ${T.kr}</b></span>${max ? `<span class="mero"><small>${T.measure[k]}</small><i style="--v:${(p.p / max) * 100}%;--n:${(want / max) * 100}%" class="${want ? "" : "nincs"}"></i><small>${p.p}</small></span>` : ""}<small class="adat">${T.spec[k](p)}</small><span class="cimek ${v.kind}">${icon(v.kind === "jo" ? "ok" : v.kind === "rossz" ? "x" : "q", 14)}${v.word}</span>${v.why ? `<small class="miert">${v.why}</small>` : ""}</button>`; }).join("");
      const qty = k === "ram" ? `<div class="sor">${[1, 2].map((n) => `<button class="gomb ${l.n === n ? "valasztva" : ""}" data-act="qty:${n}" aria-pressed="${l.n === n}"><span>${n === 1 ? U.one : U.two}</span></button>`).join("")}</div>` : k === "gpu" ? `<button class="gomb ${l.gpu ? "" : "valasztva"}" data-act="nogpu" aria-pressed="${!l.gpu}"><span>${U.without}</span></button>` : "";
      const row = (x) => { const v = x === "tar" ? l.tar : l[x] ? [l[x]] : [], c = B.clashes(l).some((q) => q.kinds.includes(x)); return `<button class="lista ${x === k ? "itt" : ""} ${c ? "baj" : ""}" data-act="kind:${x}">${icon(ICON[x], 21)}<b>${T.kind[x]}</b><small>${v.length ? (x === "ram" ? l.n + " × " : "") + v.map(name).join(" + ") : x === "gpu" ? "–" : U.empty}</small><b>${v.length ? v.reduce((q, i) => q + PARTS[i].k, 0) * (x === "ram" ? l.n : 1) : ""}</b></button>`; };
      const bar = free ? `<div class="keret"><b>${sum} ${T.kr}</b></div>` : `<div class="keret"><div class="cimsor"><b>${U.budget}</b><b>${o.budget} ${T.kr}</b></div><div class="csik" role="img" aria-label="${U.parts} ${sum}, ${U.fee} ${fee}, ${rest < 0 ? U.over + " " + -rest : U.rest + " " + rest}"><i class="${rest < 0 ? "tul" : ""}" style="width:${Math.min(100, (sum / o.budget) * 100)}%"></i><i class="dij" style="width:${Math.min(100, (fee / o.budget) * 100)}%"></i></div><div class="kulcs"><span><i></i>${U.parts} <b>${sum}</b></span><span><i class="dij"></i>${U.fee} <b>${fee}</b></span><span class="${rest < 0 ? "tul" : ""}"><i class="marad"></i>${rest < 0 ? U.over : U.rest} <b>${Math.abs(rest)}</b></span></div></div>`;
      const tabs = o?.needs ? `<div class="sor harmas">${text().machines.map((m, i) => `<button class="gomb ${j.cur === i ? "valasztva" : ""}" data-act="cur:${i}" aria-pressed="${j.cur === i}"><span>${m}</span>${B.missing(j.lists[i]).length || B.clashes(j.lists[i]).length ? "" : icon("ok", 17)}</button>`).join("")}</div>` : "";
      return `<div class="ajanlat ful-${tab}">${free ? "" : `<section class="tabla igenyek"><div class="ki">${face(o.who)}<div><h2>${T.who[o.who]}</h2><small>${U.want}</small></div></div>${needs(o, l)}<p class="halk2">${o.needs || Object.values(o.ask).concat(o.wish?.ask ?? []).every((q) => j.asked.includes(q)) ? T.offer.good : T.offer.ask}</p></section>`}<section class="tabla kat">${tabs}<div class="fulek sor"><button class="gomb ${tab === "cat" ? "valasztva" : ""}" data-act="tab:cat"><span>${U.catalog}</span></button><button class="gomb ${tab === "list" ? "valasztva" : ""}" data-act="tab:list"><span>${U.list}</span></button></div><div class="katbelso"><div class="cimsor"><h2>${T.kind[k]}</h2>${want ? `<small>${U.needLine}: ${want}</small>` : `<small>${at + 1} / 8</small>`}</div>${qty}<div class="aruk">${cards}</div><div class="sor">${at ? btn("kind:" + KINDS[at - 1], T.kind[KINDS[at - 1]], "", "back") : "<span></span>"}${at < 7 ? btn("kind:" + KINDS[at + 1], T.kind[KINDS[at + 1]] + " ›") : "<span></span>"}</div></div></section><section class="tabla reszek"><h2>${U.list}</h2><div class="sorok">${KINDS.map(row).join("")}</div>${s.up.includes("mero") ? `<small>${U.noise}: ${B.facts(l).noise}</small>` : ""}${note()}${bar}${btn("show", view.sureLow ? U.again : U.show, "fo")}</section></div>`;
    },
    parcel() { const j = job(), l = L(), rows = B.items(l).filter((x) => x.part); return `<div class="kozepre szeles"><section class="tabla"><h2>${U.parcels}</h2><p>${U.parcelsText}</p>${note()}</section><div class="aruk">${rows.map((it) => { const got = partOf(it); return `<button class="arucikk" data-act="parcel:${it.id}">${pic(got)}<small>${U.ordered}: <b>${name(it.part)}</b></small><b>${name(got)}</b><small class="adat">${T.spec[kindOf(it)](PARTS[got])}</small></button>`; }).join("")}</div>${btn("parcels", j.checked ? U.next : U.allGood, "fo")}</div>`; },
    ways() {
      const j = job(), l = j.list, o = order(), need = o ? o.need.ram : B.facts(l).ram * 2, list = view.ways || (view.ways = ways(l, need)); return `<div class="ket">${o ? customer(o, view.answer || text().line) : customer(null, T.smallJobs.ram[1])}<section class="tabla"><h2>${U.waysText}</h2><p class="kerdes">${T.kind.lap}: ${name(l.lap)}, ${T.spec.lap(PARTS[l.lap])}<br>${T.kind.ram}: ${l.n} × ${name(l.ram)}</p>${note()}<div class="valaszok">${list.map((w, i) => `<button class="valasz sorban" data-act="way:${i}">${w.add ? pic(w.add) : `<span class="ikon">${icon("ok", 24)}</span>`}<b>${w.add ? (w.type === "swap" ? U.swapText : U.addText)(w.n, name(w.add)) : U.nothing}</b><b>${w.k} ${T.kr}</b></button>`).join("")}</div>${o ? `<span class="cimek">${icon("coin", 16)}${U.budget}: ${o.budget} ${T.kr}, ${U.fee}: ${o.fee}</span>` : ""}</section></div>`;
    },
    odd() { const l = job().list; return `<div class="kozepre szeles"><section class="tabla"><h2>${U.odd}</h2><p>${U.oddText}</p>${note()}${job().found ? btn("smalldone", U.next, "fo") : ""}</section><div class="aruk">${KINDS.flatMap((k) => (k === "tar" ? l.tar : l[k] ? [l[k]] : []).map((id) => `<button class="arucikk" data-act="odd:${k}">${pic(id)}<b>${T.kind[k]}: ${name(id)}</b><small class="adat">${T.spec[k](PARTS[id])}</small></button>`)).join("")}</div></div>`; },
    others() { const j = job(); return `<div class="kozepre"><section class="tabla"><h2>${U.others}</h2><p>${U.othersText}</p>${text().machines.slice(0, 2).map((m, i) => `<div class="igeny ${j.built > i ? "ok" : ""}">${icon("box", 22)}<div><b>${m}</b><small>${name(j.lists[i].cpu)}, ${B.facts(j.lists[i]).ram} GB</small></div>${j.built > i ? icon("ok", 20) : ""}</div>`).join("")}${j.built >= 2 ? btn("hand", U.next, "fo") : `<button class="gomb fo" data-hold="others"><span>${U.othersHold}</span></button>`}</section></div>`; },
    hand() { const o = order(), t = text(); if (!view.order) view.order = mix(); return `<div class="ket">${customer(o, outcome().line)}<section class="tabla"><h2>${U.why}</h2><div class="valaszok">${view.order.map((i) => `<button class="valasz" data-act="reason:${i}">${t.reasons[i][0]}</button>`).join("")}</div></section></div>`; },
  };
  /** Choices for more memory: the good ones, one that is too little, one of the wrong type. */
  function ways(l, need) {
    const good = B.ramWays(l, need), pick = [], b = PARTS[l.lap], has = PARTS[l.ram].gb, seen = new Set(); if (good[0].type !== "none") for (const w of good) { const k = w.type; if (!seen.has(k) || pick.length < 2) { pick.push(w); seen.add(k); } if (pick.length === 3) break; }
    const less = Object.keys(PARTS).find((i) => PARTS[i].kind === "ram" && PARTS[i].d === b.d && has * l.n + PARTS[i].gb < need); if (less) pick.push({ type: "add", add: less, n: 1, k: PARTS[less].k, bad: "low" }); const other = Object.keys(PARTS).filter((i) => PARTS[i].kind === "ram" && PARTS[i].d !== b.d).pop(); pick.push({ type: "add", add: other, n: 1, k: PARTS[other].k, bad: "type" });
    if (small() && s.up.includes("polc") && !pick[0].bad) pick[0] = { ...pick[0], k: 0 }; return [...pick.sort((x, y) => x.add.localeCompare(y.add) || x.n - y.n), { type: "none", add: null, n: 0, k: 0, bad: good[0].type === "none" ? null : "low" }];
  }
  function verdict(id, want) {
    const l = L(), p = PARTS[id], k = p.kind, on = k === "tar" ? l.tar.includes(id) : l[k] === id, test = { ...l, tar: k === "tar" ? (on ? l.tar : [...l.tar, id].slice(-2)) : l.tar }; if (k !== "tar") test[k] = id; const c = B.clashes(test).filter((q) => q.kinds.includes(k) && (q.rule !== "S9" || !p.fast));
    if (c.length) return { in: on, kind: "rossz", word: T.verdict.clash, why: c.map((q) => T.clash[q.rule](q)).join(" ") }; if (want && p.p < want && !(k === "cpu" ? false : (PARTS[l.cpu]?.ig || 0) >= want)) return { in: on, kind: "figy", word: T.verdict.low, why: T.lowWhy(p.p, want) }; return { in: on, kind: "jo", word: on ? T.verdict.in : T.verdict.ok };
  }

  // ---------------------------------------------------------------- the bench: building, closing, starting, looking for the fault
  const onBench = () => active && page === "job" && !!job() && ["build", "close", "guess", "boot", "fix"].includes(job().phase);
  const steady = (k) => (s.routine[k] || 0) >= 3, learned = (k, ok) => { s.routine[k] = ok ? (s.routine[k] || 0) + 1 : Math.min(s.routine[k] || 0, 2); };
  async function bench() {
    if (stage && stage.job === job()) return stage.b; const b = await build(); if (!job()) return b; stage = { b, job: job() }; b.power = job().power; b.tidy = s.up.includes("kabel"); b.dark = false; b.lights = 0; b.stop = -1; b.loose(null); b.set(job().a); layout(); b.snap(); return b;
  }
  const sync = () => { const b = stage?.b; if (!b) return; b.hand = view.hand || null; b.over = !!view.over; b.press = press; b.turned = view.turned || 0; b.spot = view.spot || null; b.sync(); };
  const next = () => { const a = job().a, ord = ["lap", "cpu", "paste", "hut", "ram", "m2", "sata", "tap", "mainCable", "cpuCable", "fanCable", "gpu", "gpuCable", "driveCable"]; return B.stuff(a).filter((x) => !a.in[x.id]).sort((x, y) => ord.indexOf(x.kind) - ord.indexOf(y.kind))[0]; };
  function panel() {
    const j = job(), a = j.a, t = T.build, p = j.power, on = (h, x) => `<div class="uzenet ${msg?.kind || ""}"><div class="ikon">${icon(msg ? { jo: "ok", nem: "x", segit: "q" }[msg.kind] || "talk" : x || "board", 27)}</div><div><h2>${msg?.title || h[0]}</h2><p>${msg ? msg.line : h[1]}</p></div></div>`; let h = "";
    if (j.phase === "build") {
      const it = view.hand && B.stuff(a).find((x) => x.id === view.hand), rest = B.stuff(a).filter((x) => !a.in[x.id]), blocked = a.extra && j.swap && !a.gone?.length;
      if (!p.esd) h = on(t.strap, "plug") + btn("strap", U.strap, "fo");
      else if (blocked) h = on(t.old, "ram") + btn("takeold", U.takeOld, "fo");
      else if (it && view.mode === "slot") h = on(t.slot, "ram") + `<div class="helyek" role="group" aria-label="${U.slots}">${a.slots.map((q, i) => `<button data-act="slot:${i}" class="${q ? "foglalt" : ""}">${slotName(i)}${q ? icon("ram", 16) : ""}</button>`).join("")}</div><div class="sor">${btn("back", U.toTray, "csendes")}${btn("manual", T.ui.book === "" ? "" : view.m || U_manual(), "", "book")}</div>`;
      else if (it && view.mode === "turn") h = on(t.turn, "chip") + `<div class="sor">${btn("turn", U.turn, "", "turn")}${btn("down", U.down, "fo", "down")}</div>`;
      else if (it && view.mode === "press") h = on(t.press, "down") + btn("back", U.toTray, "csendes");
      else if (it) h = on(t.where, iconOf(it)).replace("<h2>", `<h2>${msg ? "" : label(it) + ". "}`) + `<div class="sor">${btn("back", U.toTray)}${btn("manual", U_manual(), "", "book")}</div>`;
      else h = on(rest.length ? (a.extra ? t.added : t.pick) : t.done, rest.length ? "board" : "ok") + (rest.length ? `<div class="talca">${rest.map((x) => `<button class="darab ${view.mark === x.id ? "kell" : ""}" data-act="pick:${x.id}">${x.part ? pic(partOf(x)) : `<span class="ikon">${icon(iconOf(x), 30)}</span>`}<b>${label(x)}</b></button>`).join("")}</div>` : "") + `<div class="sor">${btn("manual", U_manual(), "", "book")}${btn("case", U.closeCase, rest.length ? "" : "fo", "box")}</div>`;
    } else if (j.phase === "close") h = on(t.close, "plug") + btn(p.plugged ? "on" : "plug", p.plugged ? U.on : U.plug, "fo", "plug");
    else if (j.phase === "guess") h = `<div class="uzenet"><div class="ikon">${icon("q", 27)}</div><div><h2>${T.guess.t[0]}</h2><p>${T.guess.t[1]}</p></div></div><div class="valaszok">${T.guess.a.map((x, i) => `<button class="valasz" data-act="guess:${i}">${x}</button>`).join("")}</div>`;
    else if (j.phase === "boot") h = on(T.boot.going, "screen") + lights() + (view.ended ? btn("booted", U.next, "fo") : "");
    else if (j.phase === "fix") {
      const st = B.boot(a).stop, sus = B.suspects(a); if (!j.cut) h = `<div class="uzenet segit"><div class="ikon">${icon("q", 27)}</div><div><h2>${T.stop[st][0]}</h2><p>${T.stop[st][1] || T.stopText}</p></div></div>${lights(st)}<p>${T.fix.cut}</p><button class="gomb fo" data-hold="cut"><span>${U.cutHold}</span></button>`;
      else if (j.solved) h = on(["", ""]) + btn("rebuild", U.closeUp, "fo", "plug");
      else h = on(T.fix.ask, "q") + `<div class="valaszok">${sus.map((c) => { const out = j.out.includes(c); return `<button class="valasz ${view.cause === c ? "kijelolt" : ""}" data-act="cause:${c}" ${out ? 'aria-disabled="true"' : ""}>${out ? `<s>${T.cause[c][0]}</s> <small>${T.fix.out}</small>` : T.cause[c][0]}</button>`; }).join("")}</div>${view.cause ? `<div class="sor">${btn("inspect", U.see, "fo")}${small() || view.cause === "noImage" ? "" : btn("swap", U.order)}</div>` : ""}`;
      if (j.cut) h += `<div class="biztos">${T.fix.chips.map((c) => `<span>${icon("ok", 14)}${c}</span>`).join("")}</div>`;
    }
    $("panel").innerHTML = h;
  }
  const U_manual = () => U.manual, iconOf = (it) => ICON[isCable(it.kind) ? "cable" : kindOf(it)] || "board", slotName = (i) => (job().a.slots.length === 4 ? ["A1", "A2", "B1", "B2"] : ["A2", "B2"])[i];
  function lights(st) { const n = st ? (st === "hot" || st === "ok" ? 4 : LIGHTS.indexOf(st)) : view.n || 0, stop = st ? LIGHTS.indexOf(st) : view.stop ?? -1; return `<div class="fenyek">${T.boot.light.map((t, i) => `<div class="${i < n ? "eg" : i === stop ? "all" : ""}">${icon(i < n ? "ok" : i === stop ? "q" : ["chip", "ram", "screen", "disk"][i], 24)}<span><b>${t}</b><small>${T.boot.st[i < n ? 0 : i === stop ? 1 : 2]}</small></span></div>`).join("")}</div>`; }

  const pick = (id) => { view = { hand: id, m: view.m }; press = [0, 0]; msg = null; sound.turn(); draw(); };
  const back = () => { view = {}; press = [0, 0]; msg = null; draw(); };
  /** The place was touched. Wrong places cost nothing, they say why. */
  function place(where) {
    const j = job(), a = j.a, it = B.stuff(a).find((x) => x.id === view.hand); if (!it || view.mode) return; const dry = JSON.parse(JSON.stringify(a)), free = dry.slots.findIndex((q) => !q), no = B.put(dry, it.id, where, free);
    if (no) { sound.no(); stage.b.shake(it.id); if (no.why === "place" || no.why === "gone") { view.err = (view.err || 0) + 1; j.err = (j.err || 0) + 1; say("nem", T.build.wrong.place, T.build.hint[it.kind]); } else say("nem", no.why === "full" ? T.build.wrong.full : T.build.need[no.need], ""); draw(); return; }
    if (partOf(it) !== it.part) { const w = j.wrong; j.wrong = null; j.returns = (j.returns || 0) + 1; view = {}; sound.no(); say("nem", T.parcel.found, T.build.late(name(w.want), name(w.got))); store(); draw(); return; } // the parcel was not checked well
    view.over = true; msg = null; if (it.kind === "ram") { view.mode = "slot"; view.spot = "ram"; } else if (it.kind === "cpu" && !steady("cpu")) { view.mode = "turn"; view.turned = 1 + Math.floor(Math.random() * 3); view.spot = "socket"; } else if (it.kind === "gpu" && !steady("gpu")) { view.mode = "press"; view.spot = "gpu"; } else { settle(it, where); return; } draw();
  }
  function settle(it, where, slot) {
    const j = job(); const no = B.put(j.a, it.id, where, slot); if (no) { say("nem", T.build.wrong[no.why] || "", ""); sound.no(); draw(); return; } if (["cpu", "gpu", "ram"].includes(it.kind)) learned(it.kind, !view.err); view = {}; press = [0, 0]; if (["ram", "gpu"].includes(it.kind)) sound.click(2); else sound.latch(); say("jo", label(it), T.build.in[isCable(it.kind) ? "cable" : it.kind]); store(); draw();
  }
  const held = () => B.stuff(job().a).find((x) => x.id === view.hand);
  function slot(i) { const it = held(), a = job().a; if (a.slots[i]) { say("nem", T.build.wrong.full, ""); sound.no(); draw(); return; } view.slot = i; a.slots[i] = it.id; stage.b.sync(); a.slots[i] = null; if (steady("ram")) { settle(it, "ram", i); return; } view.mode = "press"; msg = null; draw(); }
  const both = () => { const it = held(); if (view.mode === "press" && it) settle(it, B.PLACE[it.kind], view.slot); };
  function down() { if (view.turned % 4) { view.err = 1; sound.no(); stage.b.shake("cpu"); say("nem", T.build.wrong.turn, ""); draw(); return; } settle(held(), "socket"); }
  function closeCase() {
    const j = job(), a = j.a, t = T.build; if (!B.allParts(a)) { say("segit", ...t.missing); draw(); return; }
    if (!B.slotsRight(a) && !view.slow) { view.slow = true; say("segit", ...t.slow); $("panel").innerHTML = note() + `<div class="sor">${btn("keep", U.keep)}${btn("move", U.move, "fo")}</div>`; msg = null; return; }
    if (s.up.includes("pad") && !j.tested) { j.tested = true; const st = B.boot(a).stop; if (st !== "ok") { say("segit", t.padStop[st], t.padEnd); draw(); return; } }
    safety(j.power, "close"); sound.latch(); phase("close");
  }
  async function start(guess) {
    const j = job(), from = j.phase, b = await bench(); if (busy || job() !== j || j.phase !== from || !onBench()) return; const run = ++starts, r = B.boot(j.a), n = r.stop === "dead" ? 0 : r.stop === "ok" || r.stop === "hot" ? 4 : LIGHTS.indexOf(r.stop); safety(j.power, "on"); j.phase = "boot"; msg = null; view = { n: 0, stop: -1 }; b.dark = true; b.lights = 0; b.stop = -1; sound.touch(); draw(); busy = true; const here = () => run === starts && job() === j && j.phase === "boot" && active;
    for (let i = 1; i <= n; i++) { await wait(i === 1 ? 1200 : 700); if (!here()) return; view.n = b.lights = i; b.wake(); sound.latch(); draw(); }
    await wait(900); if (!here()) return; busy = false; const st = LIGHTS.indexOf(r.stop); view.stop = b.stop = st; b.dark = false; b.wake(); const hit = guess === undefined ? "" : (guess === 0 && r.stop === "ok") || (guess === 1 && st >= 0) || (guess === 2 && r.stop === "dead") ? T.guess.hit : T.guess.miss;
    if (r.stop === "ok") { sound.click(2); say("jo", T.boot.ok, T.boot.okText + " " + hit); } else { sound.no(); safety(j.power, "off"); say("segit", T.stop[r.stop][0], (T.stop[r.stop][1] || T.stopText) + " " + hit); } view.ended = true; view.ok = r.stop === "ok"; draw();
  }
  function booted() {
    const j = job(); if (!view.ended || !stage) return; stage.b.dark = false; if (!view.ok) { j.cut = false; j.solved = false; j.out = j.out || []; phase("fix"); return; } stage.b.stop = -1;
    if (small()) { smallDone(); return; } if (j.id === "szabad") { s.job = s.wait; s.wait = null; store(); go("home"); return; } if (j.lists && !j.built) { j.built = 0; phase("others"); return; } phase("hand");
  }
  async function cut() {
    const j = job(), p = j.power, b = await bench(); if (busy || job() !== j || j.cut || !onBench()) return; const run = ++starts; busy = true; try { for (const a of ["off", "unplug", "hold", "strap", "open"]) { safety(p, a); sound.latch(); b.wake(); await wait(b.look.still ? 60 : 260); } } finally { if (run === starts) busy = false; } if (job() !== j) return;
    learned("safe", true); j.cut = true; msg = null; b.lights = 0; b.stop = -1; const g = j.a.faults.find((f) => /gpu|ram/.test(f)); b.loose({ gpuCable: "gpuCable", gpuLoose: "gpu", ramHalf: "ram0" }[g] || null); store(); draw();
  }
  function inspect(replace) {
    const j = job(), a = j.a, c = view.cause; if (!c) return; const real = B.boot(a).cause;
    if (replace) { if (real === c && /Bad$|Dead$/.test(c)) { B.inspect(a, c); solved(c, T.fix.saved); return; } j.returns = (j.returns || 0) + 1; if (c !== real) j.out.push(c); view.cause = null; sound.no(); say("nem", T.fix.not, T.fix.wasted); store(); draw(); return; }
    if (c === "noImage" && real === c) { a.list = { ...a.list, gpu: "G1" }; a.in.gpu = a.in.gpuCable = true; if (PARTS[a.list.tap].w < PARTS.G1.w) a.list.tap = "P1"; j.returns = (j.returns || 0) + 1; solved(c); return; }
    if (B.inspect(a, c)) { solved(c); return; } j.out.push(c); view.cause = null; sound.touch(); say("", T.fix.not, T.fix.notText); store(); draw();
  }
  function solved(c, extra) { const j = job(); j.solved = c; if (!s.book.includes(c)) s.book.push(c); stage?.b.loose(null); view = {}; sound.click(2); say("jo", T.fix.found, extra || T.cause[c][1]); store(); draw(); }
  function rebuild() { const p = job().power; for (const a of ["close", "plug"]) safety(p, a); job().out = []; start(); }

  // ---------------------------------------------------------------- the offer
  function choose(id) {
    const l = L(), k = PARTS[id].kind; if (k === "tar") l.tar = l.tar.includes(id) ? l.tar.filter((x) => x !== id) : [...l.tar, id].slice(-2); else l[k] = l[k] === id ? null : id; view.sureLow = false; msg = null; sound.touch(); store(); draw();
  }
  function show() {
    const j = job(), o = order(), lists = j.lists || [L()], free = j.id === "szabad", bad = (title, line, i, k) => { if (j.lists) j.cur = i; if (k) j.kind = k; say("nem", title, line); sound.no(); draw(); document.querySelector(".reszek .uzenet")?.scrollIntoView({ block: "center" }); };
    for (let i = 0; i < lists.length; i++) { const m = B.missing(lists[i]), c = B.clashes(lists[i]); if (m.length) { bad(T.offer.missing(T.kind[m[0]]), j.lists ? text().machines[i] : "", i, m[0]); return; } if (c.length) { bad(T.verdict.clash, T.clash[c[0].rule](c[0]), i, c[0].kinds[0]); return; } }
    if (!free && spent() + o.fee > o.budget) { bad(T.offer.over(spent() + o.fee - o.budget), "", j.cur); return; }
    if (!view.sureLow) { const i = lists.findIndex((l) => B.noImage(l)), low = free ? -1 : lists.findIndex((l, q) => Object.entries(B.meets(o.needs ? o.needs[q] : o.need, l)).some(([k, v]) => !v && (o.needs || j.asked.includes(o.ask[k === "fast" ? "gb" : k])))); if (i >= 0 || low >= 0) { bad(i >= 0 ? U.needAsk : U.sureTitle, i >= 0 ? T.offer.img : T.offer.low, i >= 0 ? i : low, i >= 0 ? "gpu" : null); view.sureLow = true; draw(); return; } }
    if (j.lists) j.cur = 2; const l = L(), swap = o?.swap?.kind; if (swap === "ram") j.wrong = { kind: "ram", want: l.ram, got: { R1: "R3", R2: "R4", R3: "R1", R4: "R2", R5: "R2" }[l.ram] }; if (swap === "tap") j.wrong = { kind: "tap", want: l.tap, got: { P1: "P2", P2: "P1", P3: "P2" }[l.tap] };
    j.list = l; j.a = B.assembly(l); j.power = { run: false, plugged: false, charge: false, esd: false, open: true, boots: 0 }; sound.click(2); if (free || j.lists) phase("build"); else phase("parcel");
  }
  function parcel(id) { const j = job(), it = B.items(L()).find((x) => x.id === id); if (partOf(it) !== it.part) { j.wrong = null; j.checked = true; sound.click(1); say("jo", T.parcel.found, T.parcel.foundText); store(); } else say("", T.parcel.fine, ""); draw(); }
  function way(i) {
    const j = job(), w = view.ways[i], o = order(), l = j.list, need = o ? o.need.ram : B.facts(l).ram * 2; if (w.bad === "type") { say("nem", T.verdict.clash, T.clash.S2({ a: PARTS[w.add].d, b: PARTS[l.lap].d })); sound.no(); draw(); return; } if (w.bad === "low") { say("nem", T.verdict.low, T.lowWhy(`${B.facts(l).ram + (w.add ? PARTS[w.add].gb * w.n : 0)} GB`, `${need} GB`)); sound.no(); draw(); return; }
    if (o && w.k + o.fee > o.budget) { say("nem", T.offer.over(w.k + o.fee - o.budget)); draw(); return; } j.parts = w.k; j.way = w.type; if (w.type === "none") { if (small()) smallDone(); else phase("hand"); return; }
    const a = (j.a = B.assembly(l, true)); if (j.slots) a.slots = [...j.slots]; a.extra = Array.from({ length: w.n }, (_, n) => ({ id: "uj" + n, kind: "ram", part: w.add })); j.swap = w.type === "swap"; j.power = { run: false, plugged: false, charge: false, esd: false, open: true, boots: 0 }; phase("build");
  }
  function takeOld() { const a = job().a; a.gone = Array.from({ length: a.list.n }, (_, i) => "ram" + i); for (const g of a.gone) delete a.in[g]; a.slots = a.slots.map(() => null); sound.touch(); store(); draw(); }

  // ---------------------------------------------------------------- taking a job, handing it over
  function take(id) {
    if (job()) return;
    const practice = typeof id === "string" && !!s.done[id], o = practice ? order(id) : B.nextOrder(s); if (!o) { go("desk"); return; } if (o.type === "lesson") { leave(); openLesson(o.id); return; } s.job = { id: o.id, phase: "ask", asked: [], returns: 0, kind: "cpu" };
    if (o.type === "build") s.job.list = B.empty(); if (o.type === "club") { s.job.lists = o.needs.map(B.empty); s.job.cur = 0; } if (o.type === "upgrade") { const z = JSON.parse(JSON.stringify(s.zoe)); s.job.list = z.list; s.job.slots = z.slots; } if (practice) s.job.practice = true; phase("ask");
  }
  function asked() {
    const j = job(), o = order(); if (o.type === "upgrade") { phase("ways"); return; } if (o.type !== "fix") { phase("offer"); return; } j.list = { ...B.empty(), ...JSON.parse(JSON.stringify(o.list)) }; if (!s.fault) s.fault = o.faults[Math.floor(Math.random() * o.faults.length)]; fixJob(j, s.fault);
  }
  function fixJob(j, fault) { j.a = B.assembly(j.list, true); j.a.faults = [fault]; j.out = []; j.power = { run: false, plugged: true, charge: true, esd: false, open: false, boots: 0 }; phase("guess"); }
  function outcome() {
    const j = job(), o = order(), t = text(), built = j.a?.list || j.list, lists = j.lists ? [...j.lists.slice(0, -1), built] : [built]; const need = o.needs ? o.needs.every((n, i) => B.good(n, lists[i])) : o.type === "build" ? B.good(o.need, built) : true, wish = o.type === "fix" ? !j.returns : o.type === "upgrade" ? true : B.wishDone(o, j.list, lists); return { need, wish, line: !need ? t.bad : wish ? t.glad : t.ok };
  }
  function reason(i) {
    if (!job() || job().phase !== "hand") return; const j = job(), o = order(), out = outcome(), r = B.settle(o.fee, { need: out.need, wish: out.wish, reason: i === 0, returns: j.returns }), parts = j.parts ?? (o.type === "fix" ? undefined : spent()); if (o.keep && !j.practice) s.zoe = JSON.parse(JSON.stringify({ v: 1, list: j.a?.list || j.list, slots: j.a?.slots || null })); if (o.id === "klub" && !j.help && !s.book.includes("master")) s.book.push("master");
    if (!j.practice) B.payOrder(s, o.id, { ...r, reason: i === 0 }); if (o.type === "fix") s.fault = null; s.job = s.wait; s.wait = null; stage = null; store(); view = { id: o.id, r, line: out.line, why: text(o.id).reasons[i][1], good: i === 0, title: T.step[6], marks: [["need", out.need], ["wish", out.wish], ["reason", i === 0]], end: o.id === "klub" && !j.practice, practice: j.practice, ...(parts === undefined ? {} : { parts, rest: o.budget - o.fee - parts }) }; page = "done"; msg = null; sound.click(2); draw(); $("lap").scrollTop = 0;
  }
  function smallJob() { if (job() && (s.wait || small() || !s.up.includes("asztal"))) return; const q = B.smallJob(s); if (job()) s.wait = s.job; s.lastSmall = q.type; s.job = { id: "small", type: q.type, list: q.list, returns: 0, asked: [] }; if (q.type === "odd") phase("odd"); else if (q.type === "ram") phase("ways"); else fixJob(s.job, q.fault); }
  function smallDone() { if (!small()) return; const j = job(); s.money += SMALL; s.small++; s.job = s.wait; s.wait = null; stage = null; store(); view = { id: null, r: { fee: SMALL, bonus: 0, cost: 0, sum: SMALL }, line: T.orders.zoe2.ok && U.thanks, why: j.solved ? T.cause[j.solved][1] : U.smallOk, good: true, title: T.smallJobs[j.type][0] }; page = "done"; msg = null; sound.click(2); draw(); }
  /** Mrs Ilka's job is paid when it is finished, whatever is pressed after that; the bill waits until the player is back. */
  function lessonEnd(r) { if (s.done.ilka) return; const q = B.settle(40, { need: true, wish: true, reason: r.reason }); B.payOrder(s, "ilka", q); s.routine.safe = 2; owed = { id: "ilka", r: q, line: U.ilkaGlad, why: U.ilkaWhy, good: true, title: T.step[6], marks: [["need", true], ["wish", true], ["reason", r.reason]] }; store(); }
  function lessonDone() { active = true; msg = null; view = owed || {}; page = owed ? "done" : "home"; owed = null; draw(); }

  // ---------------------------------------------------------------- help and the manual on the bench
  function help() {
    const j = job(), it = view.hand ? held() : next(); j.help = (j.help || 0) + 1; view.h = (view.h || 0) + 1; if (!it) { say("segit", U.help, T.build.helpDone); draw(); return; } const k = it.kind;
    if (view.h === 1) say("segit", U.help, view.hand ? T.build.helpHand : T.build.help[k]); else if (view.h === 2) { say("segit", U.help, T.build.hint[k]); manual(); } else { say("segit", label(it), T.build.hint[k]); if (view.hand) view.show = B.PLACE[k]; else view.mark = it.id; } draw();
  }
  function manual() { const D = $("konyv"); D.innerHTML = `<h2>${U.manual}</h2><ul>${T.build.manual.map((x) => `<li>${x}</li>`).join("")}</ul><p class="igazi">${U.real}</p><button class="gomb fo" data-act="close">${U.close}</button>`; if (!D.open) D.showModal(); }

  // ---------------------------------------------------------------- drawing
  function draw() {
    if (!active) return; const on = onBench(), had = document.activeElement?.dataset?.act, y = $("lap").scrollTop, tray = document.querySelector(".talca")?.scrollLeft || 0, list = document.querySelector(".aruk")?.scrollLeft; document.body.classList.toggle("pad", on); head(); $("lap").hidden = on; $("panel").hidden = !on; $("kep").style.visibility = on ? "visible" : "hidden";
    if (on) { panel(); layout(); bench().then(() => { if (onBench()) { sync(); layout(); spots(); } }, () => {}); const c = document.querySelector(".talca"); if (c) c.scrollLeft = tray; } else { $("lap").innerHTML = P[page]() + (other ? `<p class="ajanl nemment" role="status">${U.other}</p>` : "") + (canSave ? "" : `<p class="ajanl nemment">${U.noSave}</p>`); $("lap").scrollTop = y; $("nyomok").innerHTML = $("jelek").innerHTML = ""; const c = document.querySelector(".aruk"); if (c && list) c.scrollLeft = list; }
    if (had && document.activeElement === document.body) document.querySelector(`[data-act="${had}"]`)?.focus({ preventScroll: true });
  }
  function layout() {
    if (!active) return; const w = innerWidth, h = innerHeight; if (!onBench()) { S.resize(w, h, {}); return; } const p = $("panel").getBoundingClientRect(), f = $("fejlec").getBoundingClientRect(), side = p.left > w * 0.3; S.resize(w, h, { x: 10, y: f.bottom + 8, w: (side ? p.left : w) - 20, h: Math.max(90, (side ? h : p.top) - f.bottom - 22) }); stage?.b.wake(); spots();
  }
  /** Buttons over the picture: the places while something is in the hand, the two ends while pressing. */
  function spots() {
    const n = $("nyomok"), b = stage?.b, it = b && view.hand && held(); if (!onBench() || !it || (view.mode && view.mode !== "press")) { pad?.clear(); pad = null; n.innerHTML = ""; n.dataset.k = ""; return; }
    const a = job().a, k = view.mode === "press" ? "ends" : `${view.hand}|${view.show || ""}`; if (n.dataset.k === k) { move(); return; } n.dataset.k = k;
    if (view.mode === "press") pad = createPress(n, [...U.ends, U.middle], { tilt(k, v) { press = [...press]; press[k] = v * 0.6; if (v) sound.touch(); stage.b.press = press; stage.b.wake(); }, both, single() { say("nem", ...T.build.half); draw(); } });
    else { const all = isCable(it.kind) ? ["cMain", "cCpu", "cFan", "cGpu", "cDrive"] : ["tray", "socket", "ram", "m2", "pcie", "psu", "bay"]; n.innerHTML = all.filter((p) => (a.in.lap ? p !== "tray" : !["socket", "ram", "m2", "pcie", "cMain", "cCpu", "cFan"].includes(p)) && (p !== "psu" || !a.in.tap) && (p !== "cGpu" || a.in.gpu)).map((p) => `<button class="cel ${view.show === p ? "kell" : ""}" data-act="place:${p}">${T.build.place[p]}</button>`).join(""); }
    move();
  }
  function move() {
    const n = $("nyomok"), b = stage?.b; if (!b || !n.children.length) return; if (view.mode === "press") { pad?.move(b.ends(view.hand).sort((p, q) => p[0] - q[0])); return; }
    const f = $("fejlec").getBoundingClientRect().bottom, p = $("panel").getBoundingClientRect(), side = p.left > innerWidth * 0.3, right = side ? p.left : innerWidth, low = side ? innerHeight : p.top, q = [...n.children].map((c) => { const [x, y] = b.at(c.dataset.act.slice(6)); return { c, w: c.offsetWidth / 2 + 5, h: 25, x, y, X: x, Y: y }; });
    for (let r = 0; r < 24; r++) for (const i of q) { for (const j of q) if (i !== j) { const dx = i.x - j.x, dy = i.y - j.y, ox = i.w + j.w - Math.abs(dx), oy = i.h + j.h - Math.abs(dy); if (ox > 0 && oy > 0) { if (oy < ox) { const m = (oy / 2 + 0.5) * (i.Y < j.Y ? -1 : 1); i.y += m; j.y -= m; } else { const m = (ox / 2 + 0.5) * (i.X < j.X ? -1 : 1); i.x += m; j.x -= m; } } } i.x = Math.max(i.w, Math.min(right - i.w, i.x)); i.y = Math.max(f + 30, Math.min(low - 30, i.y)); }
    for (const i of q) { i.c.style.left = i.x + "px"; i.c.style.top = i.y + "px"; }
  }

  // ---------------------------------------------------------------- every button of the workshop
  function act(a) {
    const [k, v = ""] = a.split(":"), j = job(); if (busy && !["home", "page"].includes(k)) return; other = false;
    const f = {
      home: () => { if (page === "job" && onBench()) { rest(); view = {}; press = [0, 0]; store(); } go("home"); }, page: () => { rest(); if (page === "job" && v === "book") view.from = true; go(v); }, resume: () => { if (!j) return; rest(); view = {}; press = [0, 0]; msg = null; page = "job"; draw(); }, take: () => take(v || undefined), decline: () => { s.job = s.wait; s.wait = null; store(); go("home"); }, small: smallJob, free: () => { if (j) return; s.job = { id: "szabad", asked: [], list: B.empty(), kind: "cpu" }; phase("offer"); },
      ask: () => { if (j.asked.length < 3 && !j.asked.includes(+v)) { j.asked.push(+v); view.answer = text().qs[+v][1]; store(); draw(); } }, asked, part: () => choose(v), qty: () => { L().n = +v; store(); draw(); }, nogpu: () => { L().gpu = null; store(); draw(); }, kind: () => { j.kind = v; view.tab = "cat"; msg = null; draw(); $("lap").scrollTop = 0; }, tab: () => { view.tab = v; draw(); }, cur: () => { j.cur = +v; msg = null; store(); draw(); }, show, parcel: () => parcel(v), parcels: () => phase("build"), way: () => way(+v),
      odd: () => { if (j.found) return; const c = B.clashes(j.list); if (c.some((q) => q.kinds.includes(v))) { j.found = true; sound.click(2); say("jo", T.fix.found, T.clash[c[0].rule](c[0])); } else { sound.touch(); say("", T.verdict.ok, U.lookOn); } draw(); $("lap").scrollTop = 0; }, smalldone: smallDone,
      strap: () => { safety(j.power, "strap"); sound.latch(); store(); draw(); }, takeold: takeOld, pick: () => pick(v), back, place: () => place(v), slot: () => slot(+v), turn: () => { view.turned = (view.turned % 4) + 1; msg = null; sound.turn(); draw(); }, down, both, case: closeCase, keep: () => { view.slow = true; closeCase(); }, move: () => { for (const [i, id] of j.a.slots.entries()) if (id) { delete j.a.in[id]; j.a.slots[i] = null; } view = {}; draw(); }, manual, close: () => $("konyv").close(), help,
      plug: () => { safety(j.power, "plug"); sound.latch(); store(); draw(); }, on: () => phase("guess"), guess: () => start(+v), booted, cause: () => { if (!j.out.includes(v)) { view.cause = v; view.spot = { cpu: "socket", ram: "ram", gpu: "gpu" }[{ m: "", c: "cpu", r: "ram", g: "gpu" }[v[0]]] || null; msg = null; draw(); } }, inspect: () => inspect(false), swap: () => inspect(true), rebuild, hand: () => phase("hand"), reason: () => reason(+v),
      trial: () => { view = { quiz: text(view.id).trial, order: mix(), pick: null, title: U.trial }; page = "quiz"; draw(); }, quiz: () => { if (view.pick === null) { view.pick = +v; sound[+v ? "touch" : "click"](1); draw(); } }, buy: () => { if (view.sure !== "buy-" + v) { view.sure = "buy-" + v; draw(); return; } view.sure = null; if (B.buy(s, v)) { sound.click(2); store(); if (v === "tabla") { go("sign"); return; } draw(); } }, sign: () => { s.sign = +v; store(); go("home"); },
      sound: () => { sound.on = !sound.on; draw(); }, lang: () => language.set(v), sure: () => { view.sure = v; draw(); }, do: () => {
        if (v === "reset" || v === "undo") { const o = B[v](s); if (!o) { view.sure = null; view.fail = true; draw(); return; } s = o; stage = null; view = {}; store(); go("home"); return; }
        const old = j?.practice ? j.id : undefined; s.job = v === "quit" ? s.wait : null; if (v === "quit") s.wait = null; stage = null; view = {}; store(); if (v === "quit") go("home"); else take(old);
      },
    }[k]; f?.();
  }
  const HOLD = { cut, others: async () => { const j = job(); for (let i = 0; i < 2; i++) { j.built = i + 1; sound.click(2); draw(); await wait(350); } store(); } };
  function hold(on) { const b = document.querySelector("[data-hold]"); clearTimeout(holding); holding = 0; b?.classList.toggle("tart", on); if (on && b && !busy) holding = setTimeout(() => { b.classList.remove("tart"); holding = 0; HOLD[b.dataset.hold]?.(); }, 1500); }
  document.addEventListener("pointerdown", (e) => { if (active && e.target.closest("[data-hold]")) { e.preventDefault(); hold(true); } }); for (const t of ["pointerup", "pointercancel"]) document.addEventListener(t, () => { if (active && holding) hold(false); });
  document.addEventListener("click", (e) => { if (active && e.detail === 0 && e.target.closest("[data-hold]")) hold(true); }); document.addEventListener("keydown", (e) => { if (!active || !onBench() || $("konyv").open || e.ctrlKey || e.altKey || e.metaKey) return; if (e.repeat) return; if (view.mode === "press" && pad?.key(e.key, true)) e.preventDefault(); else if (e.key === "Escape" && view.hand) back(); });
  document.addEventListener("keyup", (e) => { if (active) pad?.key(e.key, false); });
  addEventListener("storage", (e) => { if (e.key === B.KEY && e.newValue) adopt(); });
  const leave = () => { active = false; document.body.classList.remove("pad"); $("lap").hidden = true; $("panel").hidden = false; $("fejlec").className = ""; $("kep").style.visibility = "visible"; $("nyomok").innerHTML = ""; $("nyomok").dataset.k = ""; };
  return { open() { active = true; draw(); }, act, layout, lessonDone, leave, lessonEnd, frame(dt) { if (onBench() && stage?.b.tick(dt)) move(); }, get active() { return active; }, get s() { return s; }, set s(v) { s = v; stage = null; page = "home"; view = {}; draw(); }, get view() { return view; }, get page() { return page; }, get busy() { return busy; }, get stage() { return stage; }, get bench() { return active && onBench() && stage?.b.has() ? stage.b : null; } };
}
