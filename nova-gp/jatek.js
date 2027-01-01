import { createTrack, HELPS } from "./vezetes.js";
import { createRace, WAIT, FIELD, LEVELS, MEDALS, medal } from "./verseny.js";
import { createSound, loadSamples, KINDS } from "./hang.js";
import { createView } from "./latvany.js";
import { createControls } from "./iranyitas.js";
import { createDisplay } from "./kijelzo.js";
import { createText, TEXTS } from "./szoveg.js";
import { PALYAK } from "./palyak.js";
import { bendsOf, nextBend } from "./kanyar.js";
import { pack, unpack, isSave } from "./mentes.js";
import * as BAJ from "./bajnoksag.js";

const $ = (id) => document.getElementById(id), q = new URLSearchParams(location.search), DT = 1 / 120, ME = FIELD.length - 1, body = document.body.classList;
// phones: the game always lies, also when the phone is locked upright. The classes must be right before the picture measures itself.
const finger = () => matchMedia("(pointer: coarse)").matches, layout = () => { const w = innerWidth, h = innerHeight, touch = finger(), small = touch ? Math.min(w, h) < 520 : h < 460; body.toggle("ujj", touch); body.toggle("kicsi", small); body.toggle("allo", touch && !small && w < 940); body.toggle("forgat", touch && small && h > w); document.body.style.setProperty("--szel", w + "px"); document.body.style.setProperty("--hossz", h + "px"); }; addEventListener("resize", layout); layout();
const lieDown = async () => { if (!body.contains("kicsi") || !finger() || document.fullscreenElement) return; try { await document.documentElement.requestFullscreen(); await screen.orientation.lock("landscape"); } catch { /* not every browser lets us; then our own turned picture stays */ } };
// what the player chose and reached; kept on this device only
const save = { szint: "konnyu", korok: 3, seged: "teljes", hangero: 80, motorhang: KINDS[0].id, mozgas: matchMedia("(prefers-reduced-motion: reduce)").matches ? "be" : "ki", nyelv: "hu", arena: PALYAK[0].id, erem: {}, legjobb: {}, arenak: {}, bajnok: BAJ.ures() }; // erem and legjobb at the top belong to NOVA HELIX, as before; the other arenas are in arenak
/** The results in kept data of any age or damage, from this device or from a save link: only what makes sense. */
const results = (old) => { const flat = (v, good) => Object.fromEntries(Object.entries(Object(v)).filter(([k, x]) => good(k, x))), won = (o) => ({ erem: flat(o.erem, (k, x) => ["celba", "dobogo", "gyozelem"].includes(k) && x === true), legjobb: flat(o.legjobb, (k, x) => ["teljes", "sport"].includes(k) && Number.isInteger(x) && x > 0) }); return { ...won(old), arenak: Object.fromEntries(PALYAK.slice(1).map((p) => [p.id, won(Object(Object(old.arenak)[p.id]))])), bajnok: BAJ.rendbe(old.bajnok, FIELD) }; };
{ let old = {}; try { old = Object(JSON.parse(localStorage.getItem("novagp-mentes"))); } catch { /* nothing kept yet */ } const ok = { arena: (v) => PALYAK.some((p) => p.id === v), szint: (v) => typeof v === "string" && Object.hasOwn(LEVELS, v), korok: (v) => [3, 5, 8].includes(v), seged: (v) => v === "teljes" || v === "sport", hangero: (v) => Number.isFinite(v) && v >= 0 && v <= 100, motorhang: (v) => KINDS.some((k) => k.id === v), mozgas: (v) => v === "be" || v === "ki", nyelv: (v) => typeof v === "string" && Object.hasOwn(TEXTS, v) }; for (const k in ok) if (Object.hasOwn(old, k) && ok[k](old[k])) save[k] = old[k]; Object.assign(save, results(old)); if (ok.nyelv(q.get("nyelv"))) save.nyelv = q.get("nyelv"); }
const keep = () => { try { localStorage.setItem("novagp-mentes", JSON.stringify(save)); } catch { /* not kept */ } };
if (q.has("nyelv")) { keep(); const l = new URL(location.href); l.searchParams.delete("nyelv"); history.replaceState(null, "", l); } // the language of the main page counts on arrival only; after that the one chosen here
const mine = (id = save.arena, s = save) => (id === PALYAK[0].id ? s : s.arenak[id]); // where the results of an arena are kept
const words = createText(save.nyelv), note = (t) => { if ($("allapot").textContent !== t) $("allapot").textContent = t; };

try {
  const datas = await Promise.all(PALYAK.map((p) => fetch("./modell/" + p.adat).then((r) => { if (!r.ok) throw new Error(p.adat + " " + r.status); return r.json(); }))), lines = PALYAK.map((p, i) => Object.assign(createTrack(datas[i]), { gates: p.kapuk })).map((t) => Object.assign(t, { bends: bendsOf(t) })), here = () => PALYAK.findIndex((p) => p.id === save.arena);
  let palya = PALYAK[here()], track = lines[here()]; const view = await createView($("kep"), track, palya, (f) => { $("toltes").style.setProperty("--f", f); note(`${words.t("toltes")} ${Math.round(f * 100)}%`); }, { keep: q.has("proba") });
  const looks = FIELD.map((f) => view.createCarView(f)), look = looks[ME], cam = view.cam, leans = FIELD.map(() => ({ p: 0, r: 0, vp: 0, vr: 0, ax: 0 })), eye = { dir: 0, v: 0, shake: 0 }, calm = () => save.mozgas === "be";
  // what is open to the player: the paints are earned in both ways of racing
  const earned = { arany: (id) => ["teljes", "sport"].some((h) => medal(h, mine(id).legjobb[h], id) === "arany"), gyozelem: (id) => !!mine(id).erem.gyozelem, dobogo: () => PALYAK.some((p) => mine(p.id).erem.dobogo), kupa: (liga, hely) => save.bajnok.kupak.some((k) => k.liga >= liga && k.hely <= hely) };
  const opened = () => BAJ.FESTESEK.filter((f) => f.kell(earned)).map((f) => f.id), wear = (id) => look.repaint(BAJ.FESTESEK.find((f) => f.id === id).szin), dress = () => { if (!opened().includes(save.bajnok.festes)) save.bajnok.festes = BAJ.FESTESEK[0].id; wear(save.bajnok.festes); };
  let mod = "gyors", viewed = save.bajnok.festes, had = []; const season = () => (mod === "bajnok" && save.bajnok.szezon && save.bajnok.szezon.hely === null ? save.bajnok.szezon : null); // mod: "gyors", the quick race with equal cars, or "bajnok"; season: the one being driven
  // page: which full screen is on (null: the race itself); scene: "boksz" while the car stands in the pit lane, "futam" on the track
  let race, car, laps, page = "nyito", before = "nyito", scene = "boksz", going = false, want = { gas: 0 }, a, b, ahead = null, result = null, sure = false, sound = null, soundTrouble = "nincs", quiet = false;
  let lamp = -1, lapFor = 0, gateFor = 0, gate = null, listAt = 0, mapAt = 0, list = [], slowFor = 0, boardAt = 0, fine = new Set(), used = "", bestWith = null; // used: the help of the running lap, "" when it was changed on the way
  const pose = () => race.cars.map((c) => ({ x: c.x, y: c.y, z: c.z, head: c.head, dir: c.dir }));
  const newRace = () => { const S = season(), B = save.bajnok; race = S ? createRace(track, { laps: BAJ.KOROK, level: S.szint, field: BAJ.mezony(B, FIELD), tune: { me: BAJ.hangol(B.reszek), riv: BAJ.rivalis(B) } }) : createRace(track, { laps: save.korok, level: save.szint }); had = opened(); car = race.me; car.setHelp(save.seged); laps = race.laps; used = save.seged; bestWith = null; a = b = pose(); Object.assign(eye, { dir: car.dir, v: 0, shake: 0 }); lamp = -1; lapFor = gateFor = listAt = slowFor = boardAt = 0; gate = ahead = result = null; list = []; };
  const wake = () => { if (sound && !document.hidden && sound.ctx.state !== "running") sound.ctx.resume().catch(() => {}); }; // phones put the sound to sleep; the next touch wakes it
  const startSound = () => { try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch { /* only on Apple devices: play also when the device is on silent */ } try { if (!sound) { sound = createSound(new (window.AudioContext ?? window.webkitAudioContext)()); loadSamples(sound.ctx).then((x) => sound.setSamples(x), (e) => console.warn("samples", e)); } sound.setKind(save.motorhang); sound.setVolume(save.hangero / 100); sound.setQuiet(quiet); wake(); } catch (e) { console.warn("no sound", e); soundTrouble = String(e.message ?? e); } };

  // ---- the screens
  const outlines = Object.fromEntries(PALYAK.map((p, i) => { const q = datas[i].pont, x = q.map((a) => a[0]), y = q.map((a) => a[1]), l = Math.min(...x) - 20, o = Math.min(...y) - 20; return [p.id, { ut: "M" + q.map((a) => a[0].toFixed(0) + " " + a[1].toFixed(0)).join("L") + "Z", keret: [l, o, Math.max(...x) + 20 - l, Math.max(...y) + 20 - o].map(Math.round).join(" ") }]; }));
  const medals = () => Object.fromEntries(PALYAK.map((p) => { const m = mine(p.id), best = m.legjobb[save.seged]; return [p.id, { ...m.erem, vanido: !!MEDALS[p.id]?.[save.seged], ido: medal(save.seged, best, p.id), legjobb: best }]; }));
  /** Another arena: the new one stands before the page comes back; the loading page covers the work. Until then no button counts, and a save link waits. */
  let busy = false; const use = (p, then) => { if (p === palya) return then(); busy = true; palya = p; track = lines[PALYAK.indexOf(p)]; $("toltes").hidden = false; $("toltes").style.setProperty("--f", 1); note(palya.nev); setTimeout(() => { try { view.setArena(track, palya); pit = pitAt(); then(); } finally { busy = false; $("toltes").hidden = true; fromLink(); } }, 40); };
  const move = (id) => { if (!PALYAK.some((p) => p.id === id)) return; save.arena = id; keep(); act.arena(); };
  /** Everything the championship and garage pages show. */
  const standing = () => { const B = save.bajnok, S = B.szezon; return { kredit: B.kredit, liga: B.liga, kupak: B.kupak, festes: B.festes, nezett: viewed, festesek: BAJ.FESTESEK.map((f) => ({ id: f.id, minta: f.minta, nyitva: opened().includes(f.id) })), reszek: BAJ.RESZEK.map((id) => ({ id, szint: B.reszek[id], ar: BAJ.ara(B, id) })), ...(S ? { szint: S.szint, szezonliga: S.liga, hely: S.hely, futam: S.futamok.length, sorok: BAJ.tabla(B, FIELD).map((r) => ({ ...r, me: r.no === FIELD[ME].no })), naptar: Array.from({ length: BAJ.FUTAMOK }, (_, i) => ({ nev: BAJ.palyaja(i).nev, szin: BAJ.palyaja(i).szin, hely: S.futamok[i] ? S.futamok[i].indexOf(FIELD[ME].no) + 1 : null })) } : {}) }; };
  const pageData = () => (page === "eredmeny" ? result : { ...save, biztos: sure, ermek: medals(), mod, bajnok: standing(), ...(page === "mentes" ? { link: location.origin + location.pathname + "#" + pack(save) } : page === "betoltes" ? { ketto: incoming && [save, incoming].map((s) => ({ arenak: PALYAK.map((p) => ({ nev: p.nev, legjobb: Math.min(...Object.values(mine(p.id, s).legjobb)) })).map((a) => ({ ...a, legjobb: Number.isFinite(a.legjobb) ? a.legjobb : null })), liga: s.bajnok.liga, kupak: s.bajnok.kupak.length, fokok: BAJ.RESZEK.reduce((n, r) => n + s.bajnok.reszek[r], 0), kredit: s.bajnok.kredit })) } : {}) });
  const show = (name, same = false) => { const l = same ? [...display.nk.querySelectorAll(".oldal button")].indexOf(document.activeElement) : -1; page = name; display.show(name, name ? pageData() : {}); if (l >= 0) display.nk.querySelectorAll(".oldal button")[l]?.focus({ preventScroll: true }); going = scene === "futam" && (name === null || name === "eredmeny"); controls.letGo(); if (going && !document.hidden) sound?.start(); else sound?.stop(); was = performance.now(); };
  const go = () => { newRace(); scene = "futam"; show(null); rest = 0; }, home = (name) => { scene = "boksz"; newRace(); show(name); };
  const pause = () => { if (page === null && !race.end) show("szunet"); else if (page === "szunet") show(null); };
  const act = { nyito: () => { mod = "gyors"; home("nyito"); }, arena: () => { mod = "gyors"; use(PALYAK[here()], () => home("arena")); },
    bajnoksag: () => { mod = "bajnok"; const S = season(); use(S ? BAJ.palyaja(S.futamok.length) : palya, () => home("bajnoksag")); }, futamrajt: () => { if (season()) go(); else act.bajnoksag(); }, indit: () => { BAJ.indit(save.bajnok, save.szint); keep(); act.bajnoksag(); }, felad: () => { if (sure) { save.bajnok.szezon = null; sure = false; keep(); return act.bajnoksag(); } sure = true; show(page, true); },
    garazs: () => { before = page === "bajnoksag" ? page : "nyito"; viewed = save.bajnok.festes; show("garazs"); }, garazsbol: () => { dress(); show(before); }, vesz: (id) => { if (BAJ.vesz(save.bajnok, id)) { keep(); sound?.beep(660, 0.09); } show(page, true); }, festes: (id) => { if (!BAJ.FESTESEK.some((f) => f.id === id)) return; viewed = id; wear(id); if (opened().includes(id)) { save.bajnok.festes = id; keep(); } show(page, true); },
    beallitas: () => { before = page; show("beallitas"); }, vissza: () => show(before), rajt: go, ujra: go, folytat: () => show(null), szunet: pause, palyara: () => reset(),
    torles: () => { if (sure) { for (const p of PALYAK) Object.assign(mine(p.id), { erem: {}, legjobb: {} }); save.bajnok = BAJ.ures(); dress(); keep(); if (before === "szunet") before = "nyito"; } sure = !sure; show(page, true); sure = sure && page === "beallitas"; }, hangero: (v) => { save.hangero = v; sound?.setVolume(v / 100); keep(); }, valaszt: move,
    mentes: () => show("mentes"), mentesbol: () => show("beallitas"), megse: () => { incoming = null; act.nyito(); },
    betolt: () => { if (!incoming) return act.megse(); for (const p of PALYAK) { const a = mine(p.id), b = mine(p.id, incoming); a.erem = { ...a.erem, ...b.erem }; for (const h in b.legjobb) a.legjobb[h] = Math.min(a.legjobb[h] ?? Infinity, b.legjobb[h]); } save.bajnok = incoming.bajnok; incoming = null; dress(); keep(); act.nyito(); } };
  /** A save link was opened: nothing is taken over before the player says so. */
  let incoming = null; const fromLink = () => { if (busy || !isSave(location.hash)) return false; settle(); dress(); const o = unpack(location.hash); incoming = o && results(o); history.replaceState(null, "", location.pathname + location.search); mod = "gyors"; home("betoltes"); return true; }; addEventListener("hashchange", fromLink);
  const on = (k, v) => { if (busy) return; lieDown(); startSound(); if (k !== "torles" && k !== "felad") sure = false; if (act[k]) return act[k](v); if (!(k in save)) return; save[k] = v; keep(); if (k === "nyelv") display.setLang(v); if (k === "motorhang") sound?.setKind(v); if (k === "seged" && !race.end) { if (car.margin !== HELPS[v].margin) used = laps.lap && race.go ? "" : v; car.setHelp(v); } show(page, true); };
  const reset = () => { if (!going || !race.go || race.end) return; race.reset(); a = b = pose(); eye.dir = car.dir; eye.v = 0; slowFor = 0; };
  const flip = () => { quiet = !quiet; sound?.setQuiet(quiet); };
  addEventListener("blur", () => { if (!finger() && page === null && !race.end) pause(); }); // on a computer: another window came to the front
  const controls = createControls($("jatek"), { onReset: reset, onSound: flip, onPause: pause, racing: () => page === null }), display = createDisplay($("jatek"), { lang: save.nyelv, outlines, on });
  document.addEventListener("visibilitychange", () => { if (document.hidden) { sound?.ctx.suspend().catch(() => {}); if (page === null && !race.end) pause(); } else wake(); }); for (const t of ["pointerdown", "pointerup", "touchend", "click", "keydown"]) addEventListener(t, wake, true);

  // ---- the picture
  const turn = (x) => Math.atan2(Math.sin(x), Math.cos(x)), mix = (p, r, f) => p + (r - p) * f;

  const at = (i, f) => { const p = a[i], r = b[i]; return { x: mix(p.x, r.x, f), y: mix(p.y, r.y, f), z: mix(p.z, r.z, f), head: p.head + turn(r.head - p.head) * f, dir: p.dir + turn(r.dir - p.dir) * f }; };
  // the body leans on its springs: forward under the brakes (1 degree at most), back under power, outwards in a bend; the wheels do not
  const cap = (x, a, b) => Math.max(a, Math.min(b, x)), lean = (l, c, dt) => { l.ax += (c.ax - l.ax) * (c === car ? 1 : Math.min(1, dt * 3)); /* the rivals tap their brakes in a queue: without this their rear wings hop */ const p = cap(-l.ax * (c === car ? 0.0006 : 0.0003), -0.0105, 0.0175), q = cap(c.ay * 0.0007, -0.026, 0.026); for (let i = 0; i < 4; i++) { const h = Math.min(dt, 0.1) / 4; l.vp += ((p - l.p) * 190 - l.vp * 17) * h; l.p += l.vp * h; l.vr += ((q - l.r) * 150 - l.vr * 16) * h; l.r += l.vr * h; } };
  const wheels = (i, c, dt) => { for (const w of looks[i].wheels) { w.spin.rotation.x = (w.spin.rotation.x + (c.v * dt) / w.r) % (Math.PI * 200); if (w.front) w.steer.rotation.y = c.steer * (0.42 - Math.min(0.3, Math.abs(c.v) * 0.005)); } };
  const stand = (i, c, p, dt, away) => { i = c.who?.grid ?? i; lean(leans[i], c, dt); wheels(i, c, dt); return looks[i].place(p.x, p.z, p.head, (x, z) => track.ground(x, z, c.u), leans[i].p, leans[i].r, away); };
  function drawRace(f, dt, t) {
    const p = at(ME, f), { x, z, head, dir } = p, v = car.v;
    stand(ME, car, p, dt, null); const y = p.y, a0 = track.point(car.u - 0.5), a1 = track.point(car.u + 0.5), slope = Math.atan2(a1.y - a0.y, 4) * Math.cos(turn(head - a0.t)); if (sound && car.hit > 2.5) sound.crash(car.hit);
    // the camera hangs behind the car: it turns a little later than the car, and drops back as the car pulls away
    eye.dir += turn(dir - eye.dir) * Math.min(1, dt * 7); eye.v += (v - eye.v) * Math.min(1, dt * 2.5); eye.shake = Math.max(0, eye.shake - dt * 2.5); if (car.hit > 3 && !calm()) eye.shake = Math.min(1, car.hit / 25); car.hit = 0;
    const tall = cam.aspect < 1, back = (tall ? 7.6 : 6.1) + Math.max(-0.8, Math.min(1, (v - eye.v) * 0.05)), s = Math.sin(eye.dir), c = Math.cos(eye.dir), rough = calm() ? 0 : (car.on === "razoko" ? 0.02 : car.on === "fu" ? 0.03 : 0) * Math.min(1, Math.abs(v) / 25) + eye.shake * 0.16;
    cam.position.set(x - s * back, y + (tall ? 2.7 : 2.05) - slope * back * 0.6 + Math.sin(t * 61) * rough, z - c * back); cam.lookAt(x + s * 9, y + 0.75 + slope * 9, z + c * 9); const fov = (tall ? 66 : 54) + Math.min(14, Math.abs(eye.v) * 0.15); if (Math.abs(cam.fov - fov) > 0.02) { cam.fov = fov; cam.updateProjectionMatrix(); }
    // only the nearest ones in the picture get the detailed model: twelve of them would be too much drawing. Whoever has it keeps it until another one is clearly nearer, because the change can be seen (the rear wing jumps)
    const wide = Math.tan((cam.fov * Math.PI) / 360) * cam.aspect, far = race.rivals.map((o, i) => { const dx = o.x - cam.position.x, dz = o.z - cam.position.z, on = dx * s + dz * c; return on < -3 || Math.abs(dx * c - dz * s) > Math.max(0, on) * wide + 6 ? 1e3 : Math.hypot(dx, dz) - (fine.has(i) ? 6 : 0); });
    fine = new Set(far.map((_, i) => i).sort((p, q) => far[p] - far[q]).slice(0, body.contains("kicsi") ? 4 : 5).filter((i) => far[i] < 42)); race.rivals.forEach((c, i) => { stand(i, c, at(i, f), dt, fine.has(i)); c.hit = 0; });
    if (sound) sound.update(car, race.go ? want.gas * (1 - car.help) : want.gas, [...race.rivals].sort((p, q) => (p.x - x) ** 2 + (p.z - z) ** 2 - (q.x - x) ** 2 - (q.z - z) ** 2).slice(0, 2).map((o) => { const dx = o.x - car.x, dz = o.z - car.z, far = Math.hypot(dx, dz) || 1, vel = (c, k) => (k ? Math.cos(c.dir) : Math.sin(c.dir)) * c.v; return { car: o, gas: race.go ? 1 - Math.max(o.help, o.brake) : 0.3, x: -(dx * Math.cos(eye.dir) - dz * Math.sin(eye.dir)), far, closing: ((vel(car, 0) - vel(o, 0)) * dx + (vel(car, 1) - vel(o, 1)) * dz) / far }; }), dt);
  }
  // before the race the car stands in the pit lane, in front of its garage, and the camera goes slowly to and fro
  const pitAt = () => { const u = 14, p = track.point(u, -21.6); return { x: p.x, z: p.z, head: p.t + 0.16, u }; }; let pit = pitAt();
  function drawPit(t) {
    const s = { v: 0, ax: 0, ay: 0, steer: 0.35, u: pit.u }, y = stand(ME, s, pit, 0.016, null); race.rivals.forEach((c, i) => stand(i, c, a[i], 0.016, false));
    const w = pit.head + 0.62 + (calm() ? 0 : Math.sin(t * 0.22) * 0.2), tall = cam.aspect < 1, r = tall ? 8.4 : 7.1, side = tall ? 0 : 2.5; cam.position.set(pit.x + Math.sin(w) * r, y + 1.55, pit.z + Math.cos(w) * r); cam.lookAt(pit.x + Math.cos(w) * side * -1, y + (tall ? 0.2 : 0.75), pit.z + Math.sin(w) * side); if (cam.fov !== 46) { cam.fov = 46; cam.updateProjectionMatrix(); }
  }
  function draw(f, dt, t) { if (scene === "boksz") drawPit(t); else drawRace(f, dt, t); boards(dt); view.render(t); }

  /** The screens beside the track: the first five with their distance from the leader; a new fastest lap for five seconds. */
  function boards(dt) {
    if ((boardAt -= dt) > 0) return; boardAt = 0.5; const LIGHT = palya.szin;
    view.arena.screen.draw((g, w, h) => {
      const text = (s, x, y, size, c = "#f2f6fa", al = "left", st = save.nyelv === "zh" ? "700" : "italic 700") => { g.font = `${st} ${size}px Saira, "PingFang SC", "Noto Sans CJK SC", sans-serif`; g.fillStyle = c; g.textAlign = al; g.fillText(s, x, y); };
      if (scene === "boksz") { view.arena.idle(g, w, h); text("NOVA GP", 34, 150, 92); text("2126", 34, 236, 92, LIGHT); return; }
      g.fillStyle = "#10141a"; g.fillRect(0, 0, w, h); const fast = race.fast && race.since - race.fast.at < 5 ? race.fast : null;
      if (fast) { g.fillStyle = fast.who.colour; g.fillRect(0, 0, 22, h); text(display.t("legjobbkor"), 46, 78, 58); text("#" + fast.who.no, 46, 164, 78, fast.who.colour); text(display.time(fast.ms), 46, 256, 88, LIGHT); return; }
      const o = race.order(); g.fillStyle = "#1f2731"; g.fillRect(0, 0, w, 52); text(palya.nev, 16, 39, 34, LIGHT); text(`${display.t("kor")} ${Math.min(race.LAPS, Math.max(1, o[0].laps.lap))}/${race.LAPS}`, w - 16, 39, 34, "#f2f6fa", "right");
      o.slice(0, 5).forEach((c, i) => { const y = 58 + i * 46; if (c === car) { g.fillStyle = "rgb(111 208 255 / .25)"; g.fillRect(0, y, w, 45); } g.fillStyle = c.who.colour; g.fillRect(12, y + 5, 10, 35); text(String(i + 1), 40, y + 37, 38); text("#" + c.who.no, 92, y + 37, 38); if (i && race.go) text(display.diff(behind(o[0], c)), w - 16, y + 37, 38, "#f2f6fa", "right"); });
    });
  }
  const behind = (p, c) => (p.done !== null && c.done !== null ? c.done - p.done : ((s) => (s === null ? null : Math.round(s * 1000)))(race.between(p, c)));

  function panel(dt) {
    if (laps.gate !== null) { gate = laps.gate; gateFor = 3; } gateFor = Math.max(0, gateFor - dt); if (laps.news) lapFor = 2.5; lapFor = Math.max(0, lapFor - dt); const fresh = lapFor > 0 && laps.last !== null; // a finished lap stays on the clock for a moment; nothing covers the road
    slowFor = race.go && !race.end && race.since > 4 && Math.abs(car.v) < 2.5 ? slowFor + dt : 0;
    // three red lights one after the other, then green
    const l = race.wait > 0 ? Math.min(3, Math.floor((WAIT - race.wait) / 0.9)) : race.since < 1.2 ? 4 : 5; if (l !== lamp) { if (l > 0 && l < 4) sound?.beep(440, 0.16); if (l === 4 && lamp >= 0) sound?.beep(880, 0.5); lamp = l; }
    if ((listAt -= dt) <= 0) { // the list: the first, two before us, us, one behind us; distances in time, four times a second so that they can be read
      listAt = 0.25; const o = race.order(), m = o.indexOf(car), pick = new Set([0, m - 2, m - 1, m, m + 1].filter((i) => i >= 0 && i < o.length)); for (let i = 0; pick.size < 5 && i < o.length; i++) pick.add(i); list = [...pick].sort((x, y) => x - y).map((i) => ({ place: i + 1, no: o[i].who.no, colour: o[i].who.colour, me: o[i] === car, gap: race.go && o[i] !== car ? behind(car, o[i]) : null }));
    }
    const map = (mapAt -= dt) <= 0 ? { arena: palya.id, cars: race.cars.map((c) => ({ x: c.x, z: c.z, colour: c.who.colour, me: c === car })) } : null; if (map) mapAt = 0.06;
    display.update({ bend: race.end ? null : nextBend(track.bends, track.N, car.u), map, place: race.place, count: FIELD.length, rows: list, lap: Math.min(race.LAPS, Math.max(1, fresh ? laps.lap - 1 : laps.lap)), laps: race.LAPS, time: fresh ? laps.last : laps.time, best: laps.best, sectors: fresh ? laps.lastSectors : laps.split, gate: gateFor > 0 ? gate : null, speed: Math.round(Math.abs(car.v) * 3.6), assist: save.seged, braking: false, wind: car.tow > 0.06, lights: l < 5 ? l : -1, news: car.wrong ? ["fordulj"] : null, stuck: slowFor > 2 || car.wrong });
    if (race.end && !result) finish();
  }
  /** After our flag: a copy of the race runs ahead without the picture, a little in every frame, so everybody gets a real time. */
  function finish(ms = 6, now = false) {
    ahead ??= { R: race.copy(), n: 0 }; const Q = ahead.R, t0 = performance.now(), idle = { gas: 0, brake: 0, steer: 0 }; let open = true; while (performance.now() - t0 < ms && (open = Q.cars.some((c) => c.done === null) && ahead.n < 120 * 180)) { for (let i = 0; i < 12; i++) Q.step(DT, idle); ahead.n += 12; }
    if (open || (!now && race.since < race.end.at + 1.5)) return; const o = Q.order(), e = race.end, place = o.indexOf(Q.me) + 1;
    result = { seged: bestWith, szint: race.level, erem: bestWith && medal(bestWith, e.best, palya.id), vanido: !!MEDALS[palya.id]?.[bestWith ?? save.seged], place, best: e.best, sectors: e.sectors, rows: o.map((c, i) => ({ place: i + 1, no: c.who.no, colour: c.who.colour, me: c === Q.me, time: c.done, gap: c.done === null ? null : c.done - o[0].done })) };
    if (season()) { result.jutalom = BAJ.rogzit(save.bajnok, o.map((c) => c.who.no), FIELD); keep(); } else { const m = mine(); m.erem = { ...m.erem, celba: true, dobogo: m.erem.dobogo || place <= 3, gyozelem: m.erem.gyozelem || place === 1 }; keep(); } result.festesek = opened().filter((f) => !had.includes(f)); if (page === null) show("eredmeny");
  }
  /** Whoever leaves between the flag and the result page (another page, a closed or sleeping browser) has still driven the race: it is finished and written down at once. */
  const settle = () => { if (race?.end && !result) finish(Infinity, true); }; addEventListener("pagehide", settle); document.addEventListener("visibilitychange", () => { if (document.hidden) settle(); });
  function advance(dt) { want = controls.read(); a = b; const over = race.end; race.step(dt, want); b = pose();
    if (laps.news && !over) { if (laps.news === "best") bestWith = used || null; const m = mine().legjobb; if (mod === "gyors" && used && !(m[used] <= laps.last)) { m[used] = laps.last; keep(); } used = save.seged; } // a lap belongs to the help it was driven with from line to line
  }

  // speed watcher: when the machine cannot keep up the picture is drawn coarser; when it runs easily again, finer, but it does not try for ever
  const slow = { sum: 0, n: 0, easy: 0, tries: 0 }; const watch = (ms) => {
    if (ms > 200) return; slow.sum += ms; if (++slow.n < 45) return; const m = slow.sum / slow.n; slow.sum = slow.n = 0; slow.easy = m < 18 ? slow.easy + 1 : 0;
    if (m > 21 && view.scale > 0.5) view.setScale(Math.max(0.5, view.scale * (m > 32 ? 0.75 : 0.87))); else if (slow.easy >= 5 + slow.tries * 5 && view.scale < 1) { slow.easy = 0; slow.tries++; view.setScale(Math.min(1, view.scale * 1.15)); }
  };
  let was = performance.now(), rest = 0;
  const frame = (now) => { const ms = Math.max(0, now - was), dt = Math.min(0.1, ms / 1000); was = now; if (going) { rest += dt; let news = null, g = null; while (rest >= DT) { rest -= DT; advance(DT); news = laps.news ?? news; g = laps.gate ?? g; } laps.news = news; laps.gate = g; watch(ms); } draw(going ? rest / DT : 1, going ? dt : 0, now / 1000); if (going) panel(dt); if (q.has("meres")) stat(ms); };
  const st = { n: 0, sum: 0 }, info = view.r.info.render; const stat = (ms) => { st.sum += ms; if (++st.n === 60) { $("meres").textContent = `${Math.round(60000 / st.sum)} kép/mp · ${Math.round(view.scale * 100)}% · ${info.calls} hívás · ${Math.round(info.triangles / 1000)} ezer háromszög · hang: ${sound ? sound.ctx.state + (quiet ? ", némítva" : "") : soundTrouble}`; st.n = st.sum = 0; } };

  dress(); newRace(); draw(1, 0, 0); $("toltes").hidden = true; if (!fromLink()) show("nyito");
  if (q.has("proba")) { view.r.setAnimationLoop(null); window.NOVA = { looks, save, display, get race() { return race; }, get car() { return car; }, get laps() { return laps; }, get sound() { return sound; }, get page() { return page; }, get result() { return result; }, get track() { return track; }, view, controls, look, on, start: () => { on("rajt"); }, a: (n) => { let news = null, g = null; for (let i = 0; i < n; i++) { advance(DT); news = laps.news ?? news; g = laps.gate ?? g; } laps.news = news; laps.gate = g; }, draw: (dt = 1 / 60, t = 1) => { draw(1, dt, t); if (going) panel(dt); }, get going() { return going; }, get palya() { return palya; }, run: () => view.r.setAnimationLoop(frame), watch }; window.dispatchEvent(new Event("nova")); }
  else view.r.setAnimationLoop(frame);
} catch (e) { console.error(e); $("toltes").hidden = false; $("toltes").querySelector("i").hidden = true; note(words.t("hiba")); window.NOVAHIBA = String(e.message ?? "") + "\n" + String(e.stack ?? e); }
