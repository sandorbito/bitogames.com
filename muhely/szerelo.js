// The second bench: a whole machine from its parts. It shows the state of bolt.js, it decides nothing.
import * as THREE from "three";
import { load, material, smooth, table, cutMat, wall, longCable, strapCord } from "./szinter.js";
import { PARTS, PIC } from "./adat.js";
import { stuff } from "./bolt.js";
import { plain, reset, mix } from "./nezet.js";

const BOARD_Y = 0.18, FOV = 30, TURN = Math.PI / 2, SLOT_Z = -0.62;
const RAM = { R1: "ddr4_8", R2: "ddr4_16", R3: "ddr5_8", R4: "ddr5_8", R5: "ddr5_8" };
export const slotXs = (n) => (n === 4 ? [0, 1, 2, 3].map((i) => 0.42 + i * 0.155) : [0.5, 0.68]);
/** Middle of every place, for the names and the camera. */
const SPOT = { tray: [0, 0.05, 0.1], socket: [-0.25, 0.3, -0.72], ram: [0.66, 0.2, SLOT_Z], m2: [-0.25, 0.1, -0.02], pcie: [-0.1, 0.25, 0.35], psu: [-0.7, 0.4, 2.0], bay: [1.9, 0.5, 1.95], cMain: [1.12, 0.25, -0.55], cCpu: [-1.02, 0.25, -1.36], cGpu: [0.2, 0.95, 0.45], cDrive: [1.43, 0.55, 2.02], cFan: [0.22, 0.2, -1.36] };

export async function createBuild(kit) {
  const geo = { ...kit.geo, ...(await load("modell/gep.bin")) }, { renderer, size, free, still } = kit;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(FOV, 1, 0.5, 40); scene.background = new THREE.Color("#5b3c26"); scene.environment = kit.env; scene.environmentIntensity = 1.7;
  const sun = new THREE.DirectionalLight("#ffe6ca", 2.6); sun.position.set(-2.4, 6.2, -1.6); sun.target.position.set(0.5, 0, 0.5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -3.4, right: 3.4, top: 3.4, bottom: -3.4, near: 1, far: 13 }); sun.shadow.radius = 7; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.014;
  const fill = new THREE.DirectionalLight("#fff1e0", 2.4); fill.position.set(5, 4, 3); scene.add(sun, sun.target, fill);
  scene.add(table(kit.tex), cutMat(), wall());
  const mat = material(), pale = material({ color: "#fff3df" }), tidy = material({ color: "#d9b48c" }), glass = new THREE.MeshStandardMaterial({ color: "#22333a", transparent: true, opacity: 0.45, roughness: 0.08, metalness: 0.1, depthWrite: false }); pale.color.multiplyScalar(1.7);
  const world = new THREE.Group(); world.position.y = BOARD_Y; scene.add(world);
  const mesh = (n, m = mat) => { const o = new THREE.Mesh(geo[n], m); o.castShadow = o.receiveShadow = m !== glass; return o; };
  const eye = { x: 0.5, y: 0.1, z: 0.8, el: 60, az: 82, ppu: 100, cx: 0, cy: 0 }, look = { still: matchMedia("(prefers-reduced-motion: reduce)").matches };
  let a = null, bodies = new Map(), box = null, leds = [], dirty = 3, time = 0, drawn = -1, gap = null; const view = plain(), wake = () => { dirty = Math.max(dirty, 3); };

  const model = (it) => { const k = it.kind; return k === "lap" ? "lap_" + it.part : k === "ram" ? RAM[it.part] : k === "paste" ? "paszta" : k === "mainCable" ? "k_main" : k === "cpuCable" ? "k_cpu" : k === "gpuCable" ? "k_" + PIC[a.list.gpu] : k === "driveCable" ? "k_drive" : k === "fanCable" ? "k_fan" : PIC[it.part]; };
  /** Where a thing stands when it is in. */
  function home(it) {
    const xs = slotXs(PARTS[a.list.lap].slots), n = it.id.slice(-1); switch (it.kind) {
      case "cpu": return [-0.25, 0.07, -0.72]; case "paste": return [-0.25, 0.185, -0.72]; case "hut": return [-0.25, 0.14, -0.72]; case "ram": { const i = a.slots.indexOf(it.id); return [xs[i < 0 ? 0 : i], 0.045, SLOT_Z]; }
      case "m2": return a.list.tar.findIndex((t) => PARTS[t].m2) === +n ? [-0.25, 0.075, -0.02] : [-0.3, 0.075, 1.22]; case "sata": return a.list.tar.findIndex((t) => !PARTS[t].m2) === +n ? [1.9, 0.42, 1.95] : [1.9, -0.06, 0.95]; case "gpu": return [-0.32, 0.05, 0.28]; case "tap": return [-0.7, -0.06, 2.0]; default: return [0, 0, 0];
    }
  }
  function body(it) { const o = mesh(model(it), it.kind.endsWith("Cable") && api.tidy ? tidy : mat), g = new THREE.Group(); g.add(o); if (it.kind === "ram") o.rotation.y = TURN; world.add(g); const h = home(it), b = { it, g, o, x: 1.1, y: 1.9, z: 0.8, turn: 0, tilt: 0, shake: 0, home: h }; if (/Cable/.test(it.kind)) { b.x = 0; b.y = 1.2; b.z = 0; } return b; }

  function set(assembly) {
    a = assembly; reset(view); world.clear(); bodies.clear(); api.hand = null; api.spot = null; gap = null; const add = (n, x = 0, y = 0, z = 0, m = mat) => { const o = mesh(n, m); o.position.set(x, y, z); world.add(o); return o; }, put = (o, x, y, z) => { o.position.set(x, y, z); world.add(o); return o; }, shell = a.list.haz === "D3" ? pale : mat;
    const p = api.power; box = { floor: add("haz", 0, 0, 0, shell), wall: add("fal", 0, 0, 0, shell), lid: add("oldallap", 0, 1.01, 0, shell), glass: add("uveg", 0, 1.01, 0, glass), button: add("gomb", 2.84, 0.72, 1.95), cable: add("kabel"), inner: new THREE.PointLight("#ffc98a", 0, 7, 1.1), glow: 0, off: p?.open ? 1 : 0, out: p?.plugged ? 0 : 1, dark: 0, spin: 0 }; box.esd = [add("esd", 1.25, -0.14, 3.05), add("pant", 1.25, -0.14, 3.05), put(strapCord(3.05), 1.25, -0.14, 3.05)]; box.button.rotation.z = -TURN; box.button.scale.setScalar(1.5); box.inner.position.set(0.7, 0.8, 0.4); world.add(box.inner); box.cable.add(longCable());
    leds = [0, 1, 2, 3].map((i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.05), new THREE.MeshStandardMaterial({ color: "#59626a", emissive: "#000000" })); m.position.set(0.98, 0.04, -1.42 + i * 0.09); world.add(m); return m; });
    const mark = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.012, 20), new THREE.MeshStandardMaterial({ color: "#e2b04a", metalness: 0.7, roughness: 0.3 })); mark.position.set(-0.66, 0.028, -0.31); world.add(mark); box.mark = mark; sync(true); pose(true); wake();
  }
  const list = () => stuff(a);
  /** Bodies for what is in, and for what is in the hand. */
  function sync(jump = false) {
    if (!a) return; const want = new Map(list().filter((x) => a.in[x.id] || x.id === api.hand).map((x) => [x.id, x]));
    for (const [k, b] of bodies) if (!want.has(k) || (b.it.kind === "ram" && b.it.part !== want.get(k).part)) { world.remove(b.g); bodies.delete(k); }
    for (const [k, it] of want) { if (!bodies.has(k)) { const b = body(it); bodies.set(k, b); if (a.in[k] && jump) [b.x, b.y, b.z] = b.home; } bodies.get(k).home = home(it); } wake();
  }
  const AIM = { ram: { x: 0.62, y: 0.15, z: SLOT_Z, el: 50, az: 42, w: 2.1, h: 1.6 }, socket: { x: -0.25, y: 0.15, z: -0.72, el: 58, az: 74, w: 1.9, h: 1.6 }, gpu: { x: -0.1, y: 0.3, z: 0.4, el: 42, az: 74, w: 3, h: 1.7 } };
  function aim() { if (api.spot && AIM[api.spot]) return AIM[api.spot]; if (api.spot) { const s = SPOT[api.spot]; return { x: s[0], y: s[1], z: s[2], el: 58, az: 80, w: 2.6, h: 2 }; } const near = api.power?.open; return size.w > size.h ? { x: near ? 0.55 : 0.6, y: 0.1, z: near ? 0.45 : 0.6, el: 58, az: 82, w: 5.2, h: 4.7 } : { x: 0.5, y: 0.1, z: near ? 0.4 : 0.7, el: 64, az: 84, w: 4.9, h: 4.9 }; }
  function pose(jump = false, dt = 0) {
    const q = mix(aim(), view, eye), ppu = Math.min(Math.min(free.w / q.w, free.h / q.h) * view.zoom, size.h / 0.75), t = { x: q.x, y: q.y, z: q.z, el: q.el, az: q.az, ppu, cx: free.x + free.w / 2, cy: free.y + free.h / 2 }; let m = false; for (const k in t) if (jump || look.still) eye[k] = t[k]; else m = smooth(eye, k, t[k], dt, view.live ? 24 : 5) || m; return m;
  }
  function lens() {
    const H = size.h, d = H / (2 * Math.tan((FOV * Math.PI) / 360) * eye.ppu), el = (eye.el * Math.PI) / 180, az = (eye.az * Math.PI) / 180, y = eye.y + BOARD_Y;
    cam.aspect = size.w / H; cam.near = Math.max(0.2, Math.min(d - 7, d * 0.3)); cam.far = d + 110; cam.position.set(eye.x + d * Math.cos(el) * Math.cos(az), y + d * Math.sin(el), eye.z + d * Math.cos(el) * Math.sin(az)); cam.up.set(0, 1, 0); cam.lookAt(eye.x, y, eye.z); cam.setViewOffset(size.w, H, size.w / 2 - eye.cx, H / 2 - eye.cy, size.w, H); cam.updateMatrixWorld();
  }

  const api = {
    power: null, hand: null, spot: null, dark: false, lights: 0, stop: -1, tidy: false, set, sync, wake, look, view, aim, eye, held: false, // hand: id in the hand, spot: place under the lens, lights/stop: the four lights
    snap() { pose(true); wake(); }, has: () => !!a,
    project(x, y, z) { lens(); const v = new THREE.Vector3(x, y + BOARD_Y, z).project(cam); return [((v.x + 1) / 2) * size.w, ((1 - v.y) / 2) * size.h]; },
    at: (p) => api.project(...SPOT[p]), slotAt: (i) => api.project(slotXs(PARTS[a.list.lap].slots)[i], 0.1, SLOT_Z + 0.95),
    ends(id) { const b = bodies.get(id); if (!b) return [[0, 0], [0, 0]]; const [x, y, z] = b.home; return b.it.kind === "ram" ? [api.project(x, y + 0.35, z + 0.56), api.project(x, y + 0.35, z - 0.56)] : [api.project(x - 0.8, y + 0.9, z + 0.2), api.project(x + 0.75, y + 0.9, z + 0.2)]; },
    /** The thing in the hand goes over a place; press 0..1 how deep; turned: quarters. */
    over: null, press: [0, 0], turned: 0, shake(id) { const b = bodies.get(id); if (b) { b.shake = 1; wake(); } }, loose(id) { gap = id; wake(); },
    lean: (id) => bodies.get(id)?.tilt, things: () => ({ hold: api.project(2.95, 0.72, 1.95), cable: api.project(-1.9, 0.3, 1.95), lid: api.project(0.6, 1.0, -0.6) }),
    tick(dt) {
      if (!a || (document.hidden && !still)) return false; time += dt; let moving = pose(false, dt); const p = api.power;
      for (const [id, b] of bodies) {
        const held = id === api.hand, h = b.home, cable = /Cable/.test(b.it.kind), over = held && api.over; let t = h, tilt = 0;
        if (held) t = over ? [h[0], h[1] + (b.it.kind === "cpu" ? 0.34 : b.it.kind === "gpu" ? 0.16 : b.it.kind === "ram" ? 0.075 : 0.5) * (1 - (api.press[0] + api.press[1]) / 2), h[2]] : cable ? [0, 0.7, 0] : b.it.kind === "lap" ? [0.3, 0.95, 0.4] : [0.75, 1.25, 0.6];
        if (held && over && api.press[0] !== api.press[1]) { const e = api.ends(id); tilt = (api.press[0] - api.press[1]) * (e[0][0] > e[1][0] ? -0.05 : 0.05); } /* the pads stand left and right on the screen, the ends turn with the view */ if (gap === id) { t = [t[0] + (cable ? 0.14 : 0), t[1] + (cable ? 0.13 : 0.07), t[2] + (cable ? 0.1 : 0)]; if (!cable) tilt = 0.05; }
        for (const [k, v] of [["x", t[0]], ["z", t[2]]]) moving = smooth(b, k, v, dt, 9) || moving; const close = Math.hypot(b.x - t[0], b.z - t[2]) < 0.12; moving = smooth(b, "y", close ? t[1] : Math.max(t[1], Math.min(b.y, 1.2)), dt, 11) || moving; moving = smooth(b, "tilt", tilt, dt, 18) || moving; moving = smooth(b, "turn", held && b.it.kind === "cpu" ? api.turned : 0, dt, 9) || moving; if (b.shake) { b.shake = Math.max(0, b.shake - dt * 2.4); moving = true; }
        b.g.position.set(b.x + Math.sin(b.shake * 26) * b.shake * 0.05, b.y, b.z); b.g.rotation.set(b.it.kind === "ram" ? b.tilt : 0, b.turn * TURN, b.it.kind === "ram" ? 0 : b.tilt); if (b.it.kind === "paste") b.g.visible = !a.in.hut;
      }
      if (box && p) {
        moving = smooth(box, "off", p.open ? 1 : 0, dt, 4.5) || moving; moving = smooth(box, "out", p.plugged ? 0 : 1, dt, 6) || moving; moving = smooth(box, "dark", api.dark ? 1 : 0, dt, 3) || moving; moving = smooth(box, "spin", p.run ? 1 : 0, dt, 2) || moving;
        for (const o of [box.lid, box.glass]) { o.visible = box.off < 0.98; o.position.set(-box.off * 7, 1.01 + Math.min(1, box.off * 4) * 0.7, 0); } box.wall.visible = box.button.visible = box.off < 0.5; box.cable.position.x = -box.out * 0.9; box.cable.visible = !!a.in.tap && box.out < 0.95; box.mark.visible = !!a.in.lap && !a.in.cpu;
        const k = 1 - box.dark * 0.93; sun.intensity = 2.6 * k; fill.intensity = 2.4 * k; scene.environmentIntensity = 1.95 * (1 - box.dark * 0.9); moving = smooth(box, "glow", !p.run ? 0 : api.dark ? 0.35 + api.lights : 0.6, dt, 5) || moving; box.inner.intensity = box.glow * 15; box.esd[1].visible = !p.esd; box.esd[2].visible = p.esd;
        leds.forEach((m, i) => { m.visible = !!a.in.lap; const on = p.run && (i < api.lights || i === api.stop); m.material.emissive.set(i === api.stop ? "#ff9d2e" : "#5fe08a"); m.material.emissiveIntensity = on ? 3 : 0; });
      }
      if (moving) wake(); if (dirty <= 0) return false; if (still && time - drawn < 0.3) { lens(); return true; } drawn = time; dirty--; lens(); renderer.render(scene, cam); return true;
    },
  };
  return api;
}
