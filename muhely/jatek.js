// The hand of the player: fingers, buttons, keys and words. The rules are in ules.js, the picture in szinter.js.
import { HOVER, HALF, STOP } from "./szinter.js";
import { start, act, done, byManual, step, fits, halfAt, helpTop, MODULES, NOTCH } from "./ules.js";
import { power, safety, danger } from "./gep.js";
import { desk } from "./asztalka.js";
import { sound } from "./hang.js";
import { icon } from "./ikon.js";
import { createPress } from "./nyomo.js";

export function createLesson(S, T, { leave, ended }) {

const $ = (id) => document.getElementById(id), wait = (ms) => new Promise((r) => setTimeout(r, ms));

let p, safeHelp = 0, safeErr = 0, lights = 0, guess = null, holding = null, g, pics = {}, msg = null, phase = "play", card = null, active = false, right = false, busy = false, rings = null, lastFocus = null;
let press = null; // the three pads, while a module is half in

/** Words for the bar at the bottom: { kind, title, lines } */
const say = (kind, title, ...lines) => { msg = { kind, title, lines: lines.filter(Boolean) }; $("hirek").textContent = [title, ...lines].join(" "); };
const feedback = (id) => { const f = T.fb[id]; say(id === "FB_SEATED" ? "jo" : id === "FB_SLOT" ? "segit" : "nem", ...f); };

function begin(id, jump) {
  g = start(id); p = power(g.m.trial); msg = null; phase = g.m.trial ? "safe" : "start"; if (jump) { Object.assign(p, { run: false, plugged: false, charge: false, esd: true, open: true }); phase = "play"; } card = null; safeHelp = safeErr = lights = 0; guess = null; S.power = p; S.whole = !jump; S.dark = false; S.lights = 0; desk.stop(); endPress(); rings = null; S.set(g); S.glow(-1); draw(); layout(); S.snap();
}

/** The words of the moment, when nothing special happened. */
function calm() {
  if (T.say[phase]) return { kind: "", title: T.say[phase][0], lines: [T.say[phase][1]] };
  const h = halfAt(g), k = h >= 0 ? "press" : g.hand ? (g.sel < 0 ? "slot" : "hand") : g.m.trial ? "chooseTrial" : "choose"; return { kind: "", title: T.say[k][0], lines: [T.say[k][1]] };
}

function order(o) { const no = act(g, o); S.sync(); return no; }
function clearHelp() { rings = null; S.look.zoom = null; S.glow(-1); S.noGhost(); }

async function doInsert() {
  if (busy || !g.hand) return; clearHelp(); const i = g.sel, hand = g.hand;
  if (i < 0) { say("", ...T.say.slot); S.pull = null; draw(); return; }
  const no = fits(g, i), b = S.body(hand); if (no === "FULL") { say("", ...T.say.full); S.pull = null; draw(); return; }
  busy = true; const stop = no === "FB_LATCH" ? 0.19 : no ? STOP : HALF; // a shut latch stops it higher than the rib does
  S.pull = stop; S.wake(); for (let n = 0; n < 40 && Math.abs(b.y - stop) > 0.012; n++) await wait(16);
  order({ type: "insert", slot: i });
  if (no) { sound.no(); b.shake = 1; feedback(no); if (no !== "FB_LATCH") { S.look.zoom = { x: S.slots()[i].x, y: 0.17, z: S.slots()[i].rib.position.z, el: 24, az: 14, w: 0.95, h: 0.62 }; if (!g.m.trial) rings = { slot: i, hand }; } S.wake(); draw(); await wait(no === "FB_LATCH" ? 350 : 500); S.pull = 0.24; S.wake(); if (no === "FB_LATCH") S.pull = null; }
  else { sound.touch(); S.pull = null; msg = null; draw(); }
  busy = false; layout();
}

function pick(id) { if (busy) return; clearHelp(); S.pull = null; const no = order({ type: "pick", mod: id }); if (no?.startsWith("FB")) feedback(no); else { msg = null; if (!no) sound.turn(); if (g.sel >= 0 && g.slots[g.sel].mod) g.sel = -1; } draw(); }
function drop() { clearHelp(); S.pull = null; order({ type: "drop" }); msg = null; draw(); }
function flip() { if (busy) return; clearHelp(); S.pull = null; if (!order({ type: "flip" })) sound.turn(); msg = null; draw(); }
function select(i) { if (busy) return; clearHelp(); S.pull = null; const no = order({ type: "select", slot: i }); if (no?.startsWith("FB")) feedback(no); else msg = null; draw(); }
function latch(i) {
  if (busy) return; clearHelp(); S.pull = null; const no = order({ type: "latch", slot: i });
  if (no) { if (no.startsWith("FB")) { feedback(no); sound.no(); } } else { sound.latch(); msg = null; const s = g.slots[i]; if (s.mod) { const b = S.body(s.mod); b.tl = b.tr = 0; } } draw();
}
function take(i) { if (busy) return; clearHelp(); const no = order({ type: "take", slot: i }); if (!no) { sound.touch(); say("", ...T.say.taken); } draw(); }

const endPress = () => { press?.clear(); press = null; };
/** The module is half in: two ends or the middle bring it home; one end alone tips it, and it stays half in. */
function pressing() {
  const i = halfAt(g), b = S.body(g.slots[i].mod), deep = [0, 0]; return createPress($("nyomok"), [T.btn.left, T.btn.right, T.btn.middle], {
    tilt(k, v) { clearHelp(); deep[k] = v * 0.55; const e = S.ends(i), back = e[0][0] > e[1][0] ? 1 : 0; b.tl = deep[back]; b.tr = deep[1 - back]; /* seen from behind the ends change sides */ if (v) sound.touch(); S.wake(); },
    both() { b.tl = b.tr = 1; order({ type: "press", slot: i, both: true }); setTimeout(() => sound.click(g?.m.latches || 1), 45); home(); },
    single() { order({ type: "press", slot: i, both: false }); feedback("FB_HALF"); draw(); },
  });
}

async function home() {
  feedback("FB_SEATED"); draw(); if (!done(g)) return; const was = g; await wait(1500); if (g !== was || !done(g)) return;
  if (byManual(g)) ask("card"); else { feedback("FB_SLOT"); phase = "place"; draw(); }
}

// ---------------------------------------------------------------- the machine around the lesson
/** A question with three answers; every answer says why. */
function ask(name) { card = { name, ...T[name], order: [0, 1, 2].sort(() => Math.random() - 0.5), pick: null }; phase = "card"; msg = null; draw(); }
function answered() {
  const n = card.name; if (n === "roleCard") right = card.pick === 0; if (n === "safeCard") { phase = "safe"; msg = null; draw(); } else if (n === "roleCard") { phase = "end"; ended({ reason: right }); draw(); } else { phase = "close"; msg = null; clearHelp(); S.whole = true; draw(); }
}
/** One move of the safety: stop, pull, hold, strap, open, close, plug, start. */
function doSafe(a) {
  if (phase !== "safe" && phase !== "close") return; const was = p.run; let no; if (a === "on" && !p.open && p.plugged && !p.run) { phase = "guess"; msg = null; draw(); return; }
  no = safety(p, a); S.wake(); if (no === "ALREADY" || no === "UNKNOWN") return; if (no) { feedback(no); if (no === "STARTS") sound.turn(); else { sound.no(); safeErr++; } draw(); return; }
  safeErr = safeHelp = 0; msg = null; if (a === "strap") sound.latch(); else sound.touch();
  if (a === "off" && was && !g.m.trial && !card) { ask("safeCard"); return; } if (a === "open") { S.whole = false; phase = "play"; } else if (phase === "safe" && !danger(p)) say("jo", ...T.say.safeOk); draw();
}
function safeStep() { return phase === "safe" ? danger(p) || "open" : p.open ? "FB_CASE_OPEN" : !p.plugged ? "FB_NO_POWER" : "on"; }
/** Holding the power button: it has to be held, a tap is not enough. */
function hold(down) {
  const b = document.querySelector('[data-hold]'); clearTimeout(holding); b?.classList.toggle("tart", down); if (!down) return; holding = setTimeout(() => { b?.classList.remove("tart"); doSafe("hold"); }, 1500);
}
async function boot(i) {
  guess = i; phase = "boot"; msg = null; lights = 0; safety(p, "on"); S.dark = true; sound.touch(); draw(); const was = g; for (let n = 1; n <= 4; n++) { await wait(n === 1 ? 1300 : 750); if (g !== was) return; lights = S.lights = n; sound.latch(); draw(); }
  await wait(600); if (g !== was) return; S.dark = false; say("jo", T.say.booted[0], guess === 0 ? T.hit : T.miss); phase = "booted"; sound.click(2); draw();
}
function stop() { active = false; g = null; desk.stop(); endPress(); $("jelek").innerHTML = ""; clearTimeout(holding); }
async function watch(k) { phase = k + "1"; msg = null; draw(); const was = g; await desk.play(k === "watch" ? 5 : 10, S.look.still); if (g !== was || phase !== k + "1") return; phase = k + "2"; draw(); }

function help() {
  if (phase === "safe" || phase === "close") { const k = T.helpSafe[safeStep()]; safeHelp = Math.min(2, safeHelp + 1); safeErr = 0; g.top = Math.max(g.top, safeHelp); say("segit", T.helpName[safeHelp], k[safeHelp - 1]); if (safeHelp === 2) manual(); draw(); return; }
  if (phase !== "play" && phase !== "place") return; const no = act(g, { type: "help" }), st = step(g); if (st === "done") return; clearHelp();
  if (no === "TOP" && g.m.trial) { say("segit", T.helpName[2], T.help[st][1], T.noMore); manual(); draw(); return; }
  say("segit", T.helpName[g.help], T.help[st][g.help - 1]);
  const good = g.sel >= 0 && !g.slots[g.sel].mod ? g.sel : g.slots.findIndex((s) => g.m.two.includes(s.id) && !s.mod), h = halfAt(g);
  if (g.help === 2) manual();
  if (g.help >= 3) { const i = h >= 0 ? h : st === "slot" || st === "place" || st === "choose" ? g.slots.findIndex((s) => g.m.two.includes(s.id) && !s.mod) : good; if (i >= 0) S.glow(i); if (g.hand && g.sel >= 0 && ["type", "flip", "insert", "size"].includes(st)) rings = { slot: g.sel, hand: g.hand }; if (g.help === 4 && i >= 0 && h < 0) S.ghost(g.m.tray.find((id) => MODULES[id].type === g.m.type && MODULES[id].size === g.m.size), i); }
  draw();
}

// ---------------------------------------------------------------- what is on the page
function head() {
  const now = { start: 0, watch1: 0, watch2: 0, advice: 0, safe: 1, close: 4, guess: 5, boot: 5, booted: 5, after1: 5, after2: 5, end: 6 }[phase] ?? (phase === "card" ? { safeCard: 1, card: 3, roleCard: 5 }[card.name] : halfAt(g) >= 0 || done(g) ? 3 : 2), offer = (g.errors >= 2 && g.help < helpTop(g)) || (safeErr >= 2 && (phase === "safe" || phase === "close"));
  $("fejlec").innerHTML = `<button class="kerek halk" data-act="leave" aria-label="${T.btn.leave}">${icon("back")}</button><div><h1>${T.jobs[g.id]}</h1><div class="sav" aria-hidden="true">${[0, 1, 2, 3, 4, 5].map((i) => `<i class="${i < now ? "kesz" : i === now ? "most" : ""}"></i>`).join("")}</div></div><button class="kerek" data-act="sound" aria-label="${T.btn.sound}" aria-pressed="${sound.on}">${icon(sound.on ? "loud" : "mute")}</button><button class="kerek ${offer ? "int" : ""}" data-act="help" aria-label="${T.btn.help}">${icon("q")}</button>`;
}
const btn = (a, text, cls = "", i = "") => `<button class="gomb ${cls}" data-act="${a}">${i ? icon(i, 21) : ""}<span>${text}</span></button>`;
function chips(i, s) { const free = !s.mod; return `<button data-act="slot:${i}" class="${free ? "" : "foglalt"}" aria-pressed="${g.sel === i}">${s.id}${free ? "" : icon("ram", 16)}</button>`; }

function draw() {
  if (!active) return; head(); const m = msg || calm(), h = halfAt(g); let b = "";
  const talk = `<div class="uzenet ${m.kind}"><div class="ikon">${icon({ jo: "ok", nem: "x", segit: "q" }[m.kind] || "ram", 27)}</div><div><h2>${m.title}</h2><p>${m.lines.map((l, i) => (i && m.kind === "nem" ? `<b>${l}</b>` : l)).join(" ")}</p></div></div>`;
  const offer = g.errors >= 2 && g.help < helpTop(g) && phase === "play" ? `<p class="ajanl">${T.offer}</p>` : "", cards = `<div class="kartyak">${g.m.tray.map((id) => `<button class="kartya" data-act="pick:${id}" aria-pressed="${g.hand?.id === id}"><img src="${pics[id] || ""}" alt="" width="432" height="120"><b>${T.mod[id][0]}</b>${T.mod[id][1] ? `<small>${T.mod[id][1]}</small>` : ""}</button>`).join("")}</div>`;
  const safe = `<div class="biztos">${T.chips.map((c) => `<span>${icon("ok", 14)}${c}</span>`).join("")}</div>`;
  if (phase === "start") b = talk + btn("look", T.btn.look, "fo");
  else if (phase === "watch1" || phase === "after1") b = talk;
  else if (phase === "watch2") b = talk + btn("advice", T.btn.tell, "fo");
  else if (phase === "after2") b = talk + btn("role", T.btn.next, "fo");
  else if (phase === "advice") b = talk + `<div class="valaszok">${btn("pc", T.btn.pc)}${btn("ram", T.btn.ram)}</div>`;
  else if (phase === "advised") b = talk + btn("tosafe", T.btn.next, "fo");
  else if (phase === "safe" || phase === "close") { const l = phase === "safe" ? ["open", "strap", "hold", "unplug", "off"] : ["on", "plug", "close"]; b = talk + (safeErr >= 2 ? `<p class="ajanl">${T.offer}</p>` : "") + `<div class="sor harom">${l.map((a) => (a === "hold" ? `<button class="gomb" data-hold aria-label="${T.btn.hold}"><span>${T.btn.hold}</span></button>` : btn("safe:" + a, T.btn[a]))).join("")}${btn("manual", T.btn.manual, "", "book")}</div>` + (phase === "safe" ? `<div class="biztos">${T.chips.map((c, i) => ([!p.run, !p.plugged, !p.charge, p.esd][i] ? `<span>${icon("ok", 14)}${c}</span>` : `<span class="meg">${c}</span>`)).join("")}</div>` : ""); }
  else if (phase === "guess") b = talk + `<div class="valaszok">${T.guesses.map((t, i) => `<button class="valasz" data-act="guess:${i}">${t}</button>`).join("")}</div>`;
  else if (phase === "boot" || phase === "booted") b = talk + `<div class="fenyek">${T.lights.map(([t], i) => `<div class="${i < lights ? "eg" : ""}">${icon(i < lights ? "ok" : ["chip", "ram", "screen", "disk"][i], 24)}<span><b>${t}</b><small>${i < lights ? T.lightOn : T.lightOff}</small></span></div>`).join("")}</div>` + (phase === "booted" ? btn("booted", T.btn.next, "fo") : "");
  else if (phase === "card") {
    b = `<div class="uzenet"><div class="ikon">${icon("q", 27)}</div><h2>${card.q}</h2></div><div class="valaszok">${card.order.map((i) => { const a = card.a[i]; return `<button class="valasz ${card.pick !== null ? (i === 0 ? "jo" : "") + (card.pick === i ? " valasztott" : "") : ""}" data-act="answer:${i}" ${card.pick !== null ? 'aria-disabled="true"' : ""}>${a[0]}${card.pick !== null ? `<span>${a[1]}</span>` : ""}</button>`; }).join("")}</div>${card.pick !== null ? btn("next", T.btn.next, "fo") : ""}`;
  } else if (phase === "end") {
    const e = T.end[g.id]; b = `<div class="uzenet jo"><div class="ikon">${icon("ok", 27)}</div><div><h2>${e[0]}</h2><p>${e[1]}${g.m.trial && g.top > 1 ? " " + T.end.helped : ""}</p></div></div><p class="igazi">${T.real}</p>${g.id === "ilka" ? btn("trial", T.btn.trial, "fo") : btn("leave", T.btn.leave, "fo")}${btn("again", T.btn.again, "csendes")}`;
  } else if (phase === "place") b = talk + `<div class="sor">${btn("manual", T.btn.manual, "", "book")}${btn("keep", T.btn.keep)}</div>` + btn("move", T.btn.move, "fo");
  else if (h >= 0) b = talk + offer + `<div class="sor">${btn("take:" + h, T.btn.take)}${btn("manual", T.btn.manual, "", "book")}</div>` + safe;
  else if (g.hand) {
    const s = g.slots[g.sel]; b = talk + offer + `<div class="helyek" role="group" aria-label="${T.btn.slots}">${g.slots.map((x, i) => chips(i, x)).join("")}</div><div class="sor">${btn("flip", T.btn.flip, "", "turn")}${s ? btn("latch:" + g.sel, s.open ? T.btn.shut : T.btn.latchOpen, "", s.open ? "lock" : "free") : btn("manual", T.btn.manual, "", "book")}</div>${s && !s.mod ? btn("insert", T.btn.insert, "fo") : ""}<div class="sor">${btn("drop", T.btn.back, "csendes")}${s ? btn("manual", T.btn.manual, "csendes") : ""}</div>`;
  } else if (done(g)) b = talk;
  else b = talk + offer + cards + btn("manual", T.btn.manual, "", "book") + safe;
  const had = document.activeElement?.closest?.("#panel, #fejlec") && document.activeElement.dataset.act; $("panel").innerHTML = b; pads();
  if (had || lastFocus) { const same = document.querySelector(`[data-act="${had || lastFocus}"]`) || (h >= 0 && document.querySelector(".nyomo")) || $("panel").querySelector("button"); if (document.activeElement === document.body) same?.focus({ preventScroll: true }); } lastFocus = null; layout();
}

function pads() { const want = !!g && halfAt(g) >= 0 && phase === "play"; if (!want) endPress(); else if (!press?.live) press = pressing(); }

/** The free part of the screen, between the bar and the panel, belongs to the machine. */
function layout() {
  if (!active) return; const w = innerWidth, h = innerHeight, p = $("panel").getBoundingClientRect(), f = $("fejlec").getBoundingClientRect(), side = p.left > w * 0.3; { const a = $("asztalka").style, r = side ? p.left : w; a.left = a.top = "0"; a.width = r + (side ? 26 : 0) + "px"; a.height = (side ? h : p.top + 26) + "px"; }
  S.resize(w, h, { x: 12, y: f.bottom + 10, w: (side ? p.left : w) - 24, h: Math.max(90, (side ? h : p.top) - f.bottom - 30) });
}

/** Names of the slots, rings and pads follow the picture. */
function marks() {
  if (!active || !g) return; let s = ""; const h = halfAt(g), at = (c, [x, y], t = "") => { s += `<div class="${c}" style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px">${t}</div>`; };
  if (phase === "play" || phase === "place") g.slots.forEach((q, i) => { if (h >= 0 ? i === h : !S.look.zoom && (g.sel < 0 || !g.hand || i === g.sel)) { const e = S.slotEnd(i); if (e[0] > 22) at("cimke" + (g.sel === i && g.hand ? " valasztott" : ""), e, q.id); } });
  if (S.whole && (phase === "safe" || phase === "close")) for (const [k, q] of Object.entries(S.things())) if (!(k === "strap" && p.esd) && !(k === "lid" && p.open)) { const half = T.things[k].length * 3.8 + 10, side = $("panel").getBoundingClientRect(), r = side.left > innerWidth * 0.3 ? side.left : innerWidth; at("cimke", [Math.max(half, Math.min(r - half, q[0])), q[1]], T.things[k]); };
  if (rings && S.body(rings.hand) && phase === "play") { at("karika", S.notch(rings.hand), `<span>${T.tag.notch}</span>`); at("karika", S.rib(rings.slot), `<span>${T.tag.rib}</span>`); }
  if ($("jelek").innerHTML !== s) $("jelek").innerHTML = s;
  if (h >= 0) press?.move(S.ends(h).sort((a, b) => a[0] - b[0]));
}

function manual() {
  const m = T.manual[g.id], d = NOTCH[g.m.type], n = g.slots.length, D = $("konyv"), cx = 118 + d * 130;
  const board = `<rect x="14" y="14" width="150" height="172" rx="8" fill="#dbe8df" stroke="#3e6b5c" stroke-width="2"/><circle cx="58" cy="72" r="26" fill="none" stroke="#3e6b5c" stroke-width="2"/><rect x="30" y="122" width="80" height="8" rx="2" fill="#3e6b5c"/><rect x="30" y="148" width="80" height="8" rx="2" fill="#3e6b5c"/>` + g.slots.map((s, i) => { const x = 100 + i * (n === 4 ? 16 : 24), two = g.m.two.includes(s.id); return `<rect x="${x}" y="36" width="9" height="74" rx="2" fill="${two ? "#a95826" : "#fffaf1"}" stroke="#2b2f34" stroke-width="1.5"/><text x="${x + 4.5}" y="${n === 4 && i % 2 ? 29 : 31}" font-size="10" font-weight="700" text-anchor="middle" fill="#2b2f34">${s.id}</text>`; }).join("");
  const key = `<g transform="translate(150 0)"><path d="M40 40H196V96H${cx + 4}V86H${cx - 4}V96H40Z" fill="#f0dfc5" stroke="#2b2f34" stroke-width="2"/><path d="M32 124H204V146H32Z" fill="#59626a"/><rect x="${cx - 3}" y="114" width="6" height="14" fill="#a95826"/><path d="M${cx} 99v12" stroke="#a95826" stroke-width="2" stroke-dasharray="3 3"/><text x="118" y="70" font-size="13" font-weight="700" text-anchor="middle" fill="#2b2f34">${g.m.type.toUpperCase()}</text><text x="118" y="170" font-size="12" text-anchor="middle" fill="#2b2f34">${T.tag.notch} + ${T.tag.rib}</text></g>`;
  D.innerHTML = `<h2>${T.btn.manual}</h2><svg class="rajz" viewBox="0 0 370 200" font-family="IBM Plex Sans" aria-hidden="true">${board}${key}</svg><ul>${m.map((l) => `<li>${l}</li>`).join("")}</ul><button class="gomb fo" data-act="close">${T.btn.close}</button>`;
  if (!D.open) D.showModal();
}

// ---------------------------------------------------------------- hands
function go(a) {
  const [k, v] = a.split(":"); lastFocus = a;
  if (k === "pick") pick(v); else if (k === "slot") select(+v); else if (k === "latch") latch(+v); else if (k === "flip") flip(); else if (k === "insert") doInsert(); else if (k === "drop") drop(); else if (k === "take") take(+v);
  else if (k === "help") help(); else if (k === "manual") manual(); else if (k === "close") $("konyv").close(); else if (k === "sound") { sound.on = !sound.on; head(); }
  else if (k === "keep") ask("card"); else if (k === "look") watch("watch"); else if (k === "advice") { phase = "advice"; msg = null; desk.stop(); draw(); } else if (k === "pc") { say("nem", ...T.wrongAdvice); draw(); } else if (k === "ram") { say("jo", ...T.goodAdvice); phase = "advised"; draw(); } else if (k === "tosafe") { phase = "safe"; msg = null; draw(); } else if (k === "safe") doSafe(v); else if (k === "guess") boot(+v); else if (k === "booted") { if (g.m.trial) { phase = "end"; msg = null; draw(); } else watch("after"); } else if (k === "role") { desk.stop(); ask("roleCard"); } else if (k === "move") { phase = "play"; const i = g.slots.findIndex((s) => s.mod && !g.m.two.includes(s.id)); msg = null; latch(i); take(i); }
  else if (k === "leave") { stop(); leave(); } else if (k === "answer") { if (card.pick === null) { card.pick = +v; draw(); } } else if (k === "next") answered(); else if (k === "again") job(g.id); else if (k === "trial") job("proba");
}
function job(id, jump = false) { begin(id, jump); }

function fingers(c) {
  let f = null; const y0 = () => S.body(g.hand)?.y ?? HOVER;
  c.addEventListener("pointerdown", (e) => { if (active && f && e.pointerId !== f.id) { if (f.mode === "pull") S.pull = null; f.mode = "look"; S.wake(); return; } /* two fingers are for the view */ S.held = false; if (!active || f || busy || !g) return; try { c.setPointerCapture(e.pointerId); } catch { /* tests */ } f = { id: e.pointerId, x: e.clientX, y: e.clientY, hand: !!g.hand && phase === "play" && S.onHand(e.clientX, e.clientY), mode: null, from: y0() }; S.held = f.hand; });
  c.addEventListener("pointermove", (e) => {
    if (!f || e.pointerId !== f.id || busy) return; const dx = e.clientX - f.x, dy = e.clientY - f.y;
    if (!f.mode && Math.hypot(dx, dy) > 9) { f.mode = !f.hand ? "look" : Math.abs(dx) > Math.abs(dy) * 1.3 ? "flip" : "pull"; if (f.mode === "pull") clearHelp(); }
    if (f.mode === "flip" && Math.abs(dx) > 55) { f.mode = "done"; flip(); }
    if (f.mode === "pull") { const y = f.from - dy / (S.pxPerUnit() * 0.87); S.pull = Math.max(0.1, Math.min(HOVER + 0.15, y)); S.wake(); if (g.sel >= 0 && y < 0.2) { f.mode = "done"; doInsert(); } } // the finger brings it down until it touches something
  });
  const up = (e) => {
    if (!f || e.pointerId !== f.id) return; const q = f; f = null; S.held = false; if (!active || !g) return; if (q.mode === "pull") { S.pull = null; S.wake(); if (g.sel < 0) { say("", ...T.say.slot); draw(); } }
    if (S.whole && !q.mode && (phase === "safe" || phase === "close") && e.type !== "pointercancel") { const t = Object.entries(S.things()).map(([k, v]) => [Math.hypot(v[0] - e.clientX, v[1] - e.clientY), k]).sort((a, b) => a[0] - b[0])[0]; if (t[0] < 60) doSafe({ hold: phase === "close" ? "on" : p.run ? "off" : "none", cable: p.plugged ? "unplug" : "plug", strap: "strap", lid: p.open ? "close" : "open" }[t[1]]); return; }
    if (q.mode || busy || (phase !== "play") || e.type === "pointercancel") return;
    if (S.look.zoom) { clearHelp(); S.pull = null; msg = null; draw(); return; }
    if (halfAt(g) >= 0 || (q.hand && g.sel >= 0)) return; const hit = S.slotAt(e.clientX, e.clientY); if (!hit) return;
    if (hit.latch && (g.sel === hit.slot || !g.hand)) latch(hit.slot); else if (g.hand) select(hit.slot);
  };
  c.addEventListener("pointerup", up); c.addEventListener("pointercancel", up);
}

  const key = (f) => (e) => { if (active && g) f(e); };
  document.addEventListener("keydown", key((e) => {
    if ($("konyv").open || e.repeat || e.ctrlKey || e.altKey || e.metaKey) return; const k = e.key.toLowerCase();
    if (press?.live && press.key(e.key, true)) e.preventDefault();
    else if (phase === "play" && g.hand) { if (k === "f") flip(); else if (k === "r" && g.sel >= 0) latch(g.sel); else if (k === "arrowdown") { e.preventDefault(); doInsert(); } else if (/^[1-4]$/.test(k) && g.slots[k - 1]) select(k - 1); }
    if (k === "h" || k === "?") help();
  }));
  document.addEventListener("keyup", key((e) => press?.key(e.key, false)));
  document.addEventListener("pointerdown", key((e) => { if (e.target.closest("[data-hold]")) { e.preventDefault(); hold(true); } })); for (const t of ["pointerup", "pointercancel"]) document.addEventListener(t, key(() => { if (holding) hold(false); }));
  document.addEventListener("click", key((e) => { if (e.detail === 0 && e.target.closest("[data-hold]")) hold(true); })); // keyboard or screen reader: held for the player
  fingers($("kep"));
  return { job(id, jump) { active = true; if (!Object.keys(pics).length) pics = S.portraits(["r1", "r2", "r3", "p1", "p3", "p6"]); job(id, jump); }, go, layout, marks, stop, get active() { return active; }, get g() { return g; }, get phase() { return phase; }, get busy() { return busy; }, get p() { return p; } };
}
