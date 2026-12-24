// The picture: bench, board, modules, latches, camera. It shows the state of the rules, it decides nothing.
import * as THREE from "three";
import { plain, reset, mix } from "./nezet.js";
import { MODULES, NOTCH } from "./ules.js";

const BOARD_Y = 0.18, SLOT_Z = -0.62, HALF_LEN = 0.7; // where Aphrodité's board stands on the bench
export const HOVER = 0.6, HALF = 0.115, SEAT = 0.045, STOP = 0.105; // heights of a module's lower edge above the board
const FOV = 30, TURN = Math.PI / 2;

export async function load(url) {
  const r = await fetch(url); if (!r.ok) throw Error(url + " " + r.status);
  const buf = await r.arrayBuffer(), n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), out = {};
  for (const [name, p] of Object.entries(head)) {
    let at = 4 + n + p.at; const take = (T, k, len) => { const a = new T(buf, at, len); at += a.byteLength; return a; }, g = new THREE.BufferGeometry();
    const q = take(Int16Array, 2, p.v * 4), P = new Float32Array(p.v * 3); for (let i = 0; i < p.v; i++) for (let k = 0; k < 3; k++) P[i * 3 + k] = (q[i * 4 + k] / 32767) * p.m;
    g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.BufferAttribute(take(Int8Array, 1, p.v * 4), 4, true));
    g.setAttribute("szin", new THREE.BufferAttribute(take(Uint8Array, 1, p.v * 4), 4, true)); g.setAttribute("anyag", new THREE.BufferAttribute(take(Uint8Array, 1, p.v * 4), 4, true));
    g.setIndex(new THREE.BufferAttribute(take(p.w ? Uint32Array : Uint16Array, 1, p.i), 1)); g.computeBoundingSphere(); out[name] = g;
  }
  return out;
}

/** Colour, roughness and metal come from the vertices, so one part is one draw. */
export function material(opt = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1, ...opt });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 szin; attribute vec4 anyag; varying vec3 vSz; varying vec2 vRm;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvSz=pow(szin.rgb,vec3(2.2)); vSz=mix(vec3(dot(vSz,vec3(.3,.59,.11))),vSz,.84); vRm=anyag.xy;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vSz; varying vec2 vRm;").replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb*=vSz;")
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor=roughness*vRm.x;").replace("#include <metalnessmap_fragment>", "float metalnessFactor=metalness*vRm.y;");
  };
  return m;
}

/** A small room of soft lamps, only for the reflections. */
function room(renderer) {
  const s = new THREE.Scene(), add = (c, k, x, y, z, w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  s.background = new THREE.Color("#6d6259").multiplyScalar(0.55);
  add("#ffe2c0", 7, -5, 6, -4, 4, 4); add("#fbf0e2", 3.4, 6, 5, 3, 6, 4); add("#fff0dc", 2.4, 2, 5, -7, 7, 2.5); add("#3b2a1c", 1, 0, -6, 0, 14, 14);
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, 0.03).texture; p.dispose(); return t;
}

const ROOM = 60, DOWN = -9; // the wall stands so far from the middle of the bench, the floor so low
/** The bench: a wooden top with an edge and metal legs, on the floor of the workshop. No wider than the work needs. */
export function table(tex) {
  const o = new THREE.Group(), W = 13.6, H = 9.4, D = 0.5, r = 0.35, s = new THREE.Shape(), x = W / 2 - 0.06, y = H / 2 - 0.06; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
  const g = new THREE.ExtrudeGeometry(s, { depth: D - 0.12, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 3, curveSegments: 6 }); g.translate(0, 0, 0.06 - D); const p = g.attributes.position, u = g.attributes.uv, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), l = Math.hypot(n.getX(i), n.getY(i)), a = Math.abs(n.getX(i)) / (l || 1), along = a < 0.4 ? X : a > 0.92 ? Y : r * Math.atan2(Y - Math.sign(Y) * (y - r), X - Math.sign(X) * (x - r)); if (Math.abs(n.getZ(i)) > 0.8) u.setXY(i, X / 14 + 0.5, Y / 14 + 0.5); else u.setXY(i, along / 14 + 0.5, p.getZ(i) / 14 + 0.53); } // the grain runs around the edge
  const top = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.62, metalness: 0 })); top.rotation.x = -TURN; top.position.set(0.3, 0, 0.35); top.receiveShadow = true; o.add(top);
  const leg = new THREE.MeshStandardMaterial({ color: "#3f454b", roughness: 0.5 }); for (const a of [-1, 1]) for (const b of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.6, -DOWN - D, 0.6), leg); m.position.set(0.3 + a * (W / 2 - 0.8), (DOWN - D) / 2, 0.35 + b * (H / 2 - 0.8)); o.add(m); }
  const f = new THREE.RingGeometry(0.001, ROOM, 72, 14), q = f.attributes.position, v = f.attributes.uv, c = new Float32Array(q.count * 3); for (let i = 0; i < q.count; i++) { const X = q.getX(i), Y = q.getY(i), k = 0.42 - 0.2 * THREE.MathUtils.smoothstep(Math.hypot(X, Y), 12, ROOM); v.setXY(i, Y / 26, X / 26); c.set([k, k * 0.93, k * 0.86], i * 3); } f.setAttribute("color", new THREE.BufferAttribute(c, 3));
  const floor = new THREE.Mesh(f, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, metalness: 0, vertexColors: true })); floor.rotation.x = -TURN; floor.position.y = DOWN; o.add(floor);
  const k = document.createElement("canvas"); k.width = k.height = 128; const z = k.getContext("2d"), e = z.createRadialGradient(64, 64, 10, 64, 64, 64); e.addColorStop(0, "rgba(20,10,4,.75)"); e.addColorStop(0.55, "rgba(20,10,4,.5)"); e.addColorStop(1, "rgba(20,10,4,0)"); z.fillStyle = e; z.fillRect(0, 0, 128, 128);
  const dim = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.7, H * 1.8), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(k), transparent: true, depthWrite: false })); dim.rotation.x = -TURN; dim.position.set(1.2, DOWN + 0.05, 1); o.add(dim); return o;
}
/** The wall of the workshop far around the bench, out of focus: seen when the player looks from low. */
export function wall() {
  const W = 512, c = document.createElement("canvas"); c.width = c.height = W; const q = c.getContext("2d"), fade = (y, h, a, b) => { const g = q.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, a); g.addColorStop(1, b); return g; };
  q.fillStyle = fade(0, 430, "#8d8274", "#b8ac9c"); q.fillRect(0, 0, W, 430); q.fillStyle = fade(430, 82, "#456b5d", "#294238"); q.fillRect(0, 430, W, 82); // cream above, green boards below, a rail between
  for (let x = 0; x < W; x += 32) { q.fillStyle = fade(430, 82, "#24392f", "#1b2c25"); q.fillRect(x, 430, 3, 82); q.fillStyle = "#ffffff14"; q.fillRect(x + 4, 430, 3, 82); } q.fillStyle = fade(420, 12, "#8a5a36", "#53331d"); q.fillRect(0, 420, W, 12);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.repeat.set(5, 1); t.anisotropy = 4; const o = new THREE.Mesh(new THREE.CylinderGeometry(ROOM, ROOM, 62, 72, 1, true), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, toneMapped: false })); o.position.y = DOWN + 31; return o;
}
/** The cord of the wrist strap: over the bench to the player, over its edge and in under the top. No end hangs in the air. z = where the box stands. */
export function strapCord(z) {
  const E = 5.05 - z, P = [[-0.25, 0.33, 0.03], [-0.34, 0.33, 0.2], [-0.3, 0.17, 0.55], [-0.08, 0.02, 0.92], [0.16, 0.01, 1.25], [0.28, 0.01, E - 0.3], [0.32, 0, E - 0.02], [0.33, -0.12, E + 0.09], [0.33, -0.42, E + 0.09], [0.32, -0.6, E - 0.05], [0.3, -0.64, E - 0.6], [0.3, -0.64, E - 2]].map((q) => new THREE.Vector3(...q));
  const o = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P, false, "centripetal"), 120, 0.035, 10), new THREE.MeshStandardMaterial({ color: "#2f6c9e", roughness: 0.55 })); o.castShadow = true; return o;
}
/** The rest of the mains cable: it lies on the bench and goes to the wall, it does not end in the air. */
export function longCable() {
  const P = [[-5.0, -0.14, 2.2], [-5.6, -0.14, 2.17], [-6.1, -0.14, 2.1], [-6.5, -0.16, 2.05], [-6.72, -0.55, 2.0], [-6.85, -3, 1.9], [-6.95, -6.5, 1.85], [-7.1, DOWN + 0.6, 1.75], [-7.6, DOWN + 0.02, 1.5], [-9.5, DOWN + 0.02, 0.8], [-18, DOWN + 0.02, -3], [-32, DOWN + 0.02, -6], [-ROOM, DOWN + 0.02, -14]].map((p) => new THREE.Vector3(...p));
  const o = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P, false, "centripetal"), 400, 0.056, 10), new THREE.MeshStandardMaterial({ color: "#1b1a19", roughness: 0.6 })); o.castShadow = o.receiveShadow = true; return o;
}
/** The green mat the machine lies on. */
export function cutMat() {
  const c = document.createElement("canvas"), q = c.getContext("2d"), w = 8.2, h = 5.4, k = 125; c.width = w * k; c.height = h * k; const path = (d, r) => { q.beginPath(); q.roundRect(d, d, c.width - 2 * d, c.height - 2 * d, r); };
  path(0, 26); q.fillStyle = "#3d6b5b"; q.fill(); q.lineWidth = 1.5; for (let i = 1; i < 32; i++) { q.strokeStyle = i % 4 ? "#ffffff00" : "#ffffff24"; q.beginPath(); q.moveTo(i * 32 + 1, 32); q.lineTo(i * 32 + 1, c.height - 32); q.stroke(); if (i < 21) { q.beginPath(); q.moveTo(32, i * 32 + 2); q.lineTo(c.width - 32, i * 32 + 2); q.stroke(); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.85, transparent: true })); o.rotation.x = -TURN; o.position.set(0.19, 0.015, -0.11); o.receiveShadow = true; return o;
}
export const smooth = (o, k, t, dt, speed) => { const d = t - o[k]; if (Math.abs(d) < 1e-4) { o[k] = t; return false; } o[k] += d * (1 - Math.exp(-dt * speed)); return true; };

export async function createScene(canvas, { still = false } = {}) {
  const geo = await load("modell/muhely.bin");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: still, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1)); renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.02; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(FOV, 1, 0.5, 40); scene.background = new THREE.Color("#5b3c26"); scene.environment = room(renderer); scene.environmentIntensity = 2;
  const sun = new THREE.DirectionalLight("#ffe6ca", 2.6); sun.position.set(-2.6, 5.2, -2.6); sun.target.position.set(0.3, 0, -0.4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: 1, far: 12 }); sun.shadow.radius = 7; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.012;
  const fill = new THREE.DirectionalLight("#fff1e0", 2.6); fill.position.set(5, 3.4, 2.2); scene.add(sun, sun.target, fill);

  const tex = await new THREE.TextureLoader().loadAsync("modell/asztal.webp"); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; tex.wrapS = tex.wrapT = THREE.MirroredRepeatWrapping;
  scene.add(table(tex), cutMat(), wall());

  const mat = material(), world = new THREE.Group(); world.position.y = BOARD_Y; scene.add(world);
  const ghostMat = material({ transparent: true, opacity: 0.5, depthWrite: false }); ghostMat.emissive = new THREE.Color("#ffb45e"); ghostMat.emissiveIntensity = 0.25;
  const glassMat = new THREE.MeshStandardMaterial({ color: "#22333a", transparent: true, opacity: 0.5, roughness: 0.08, metalness: 0.1, depthWrite: false });
  const mesh = (name, m = mat) => { const o = new THREE.Mesh(geo[name], m); o.castShadow = o.receiveShadow = m === mat; return o; };

  let g = null, slots = [], bodies = new Map(), ghost = null, box = null, dirty = 3, time = 0, drawn = -1; const free = { x: 0, y: 0, w: 1, h: 1 }, size = { w: 1, h: 1 };
  const eye = { x: 0.65, y: 0.2, z: SLOT_Z, el: 62, az: 16, ppu: 200, cx: 0, cy: 0 }, look = { zoom: null, still: matchMedia("(prefers-reduced-motion: reduce)").matches };
  const view = plain(), wake = () => { dirty = Math.max(dirty, 3); };

  /** One module with its own movement: position, which way round, how deep its two ends are. */
  function body(id) {
    const flip = new THREE.Group(), tilt = new THREE.Group(), outer = new THREE.Group(); flip.add(mesh(MODULES[id].model)); tilt.add(flip); outer.add(tilt); outer.rotation.y = TURN; world.add(outer);
    return { outer, tilt, flip, x: 1.5, y: 1.5, z: SLOT_Z + 1.6, turn: 0, l: 0, r: 0, tl: 0, tr: 0, shake: 0 };
  }

  function set(game) {
    g = game; world.clear(); bodies.clear(); ghost = null; look.zoom = null; reset(view); world.add(mesh(g.m.board));
    const add = (name, x = 0, y = 0, z = 0, m = mat) => { const o = mesh(name, m); o.position.set(x, y, z); world.add(o); return o; }, put = (o, x, y, z) => { o.position.set(x, y, z); world.add(o); return o; }, lamp = material(); lamp.emissive = new THREE.Color("#6df08a"); lamp.emissiveIntensity = 0;
    box = { wall: add("fal"), lid: add("oldallap", 0, 1.01, 0), glass: add("uveg", 0, 1.01, 0, glassMat), button: add("gomb", 2.84, 0.72, 1.95), cable: add("kabel"), esd: add("esd", 1.25, -0.14, 3.19), lamp: add("lampa", 1.25, -0.14, 3.19, lamp), strap: add("pant", 1.25, -0.14, 3.19), cord: put(strapCord(3.19), 1.25, -0.14, 3.19), fan: add("lapat", -0.25, 0.45, -0.72), off: api.power?.open ? 1 : 0, out: api.power?.plugged === false ? 1 : 0, spin: 0, dark: 0, inner: new THREE.PointLight("#ffc98a", 0, 7, 1.1), glow: 0 }; box.cable.add(longCable());
    box.button.rotation.z = -TURN; box.button.scale.setScalar(1.5); box.inner.position.set(0.6, 0.8, 0.3); world.add(box.inner);
    slots = g.m.xs.map((x) => {
      const ends = (g.m.latches === 2 ? [1, -1] : [1]).map((s) => { const p = new THREE.Group(); p.position.set(x, 0.03, SLOT_Z - s * 0.745); p.rotation.y = s > 0 ? 0 : Math.PI; const o = mesh("retesz"); p.add(o); world.add(p); return { p, a: 0.02, s }; });
      const m = material(); m.emissive = new THREE.Color("#ffa340"); m.emissiveIntensity = 0; const rib = mesh("borda", m); rib.position.set(x, 0.02, SLOT_Z - NOTCH[g.m.type]); world.add(rib); return { x, ends, rib, glow: 0 };
    });
    sync(true); wake();
  }

  /** Which body belongs to what: slot modules by place, the hand by name. */
  function sync(jump = false) {
    const want = new Map(); g.slots.forEach((s, i) => { if (s.mod) want.set(s.mod, i); }); if (g.hand) want.set(g.hand, -1);
    for (const [k, b] of bodies) if (!want.has(k)) { world.remove(b.outer); bodies.delete(k); }
    for (const [k, i] of want) if (!bodies.has(k)) { const b = body(k.id); b.turn = k.flip ? Math.PI : 0; bodies.set(k, b); if (i >= 0) { b.x = slots[i].x; b.z = SLOT_Z; b.y = SEAT; b.l = b.r = b.tl = b.tr = 1; } }
    if (jump) { pose(true); } wake();
  }

  /** Where the camera should be now. */
  function aim() {
    if (look.zoom) return look.zoom;
    if (api.whole) return size.w > size.h ? { x: 0.6, y: 0.1, z: 0.9, el: 58, az: 78, w: 5.6, h: 4.9 } : { x: 0.45, y: 0.1, z: 1.0, el: 62, az: 82, w: 6.1, h: 5.2 };
    const i = g.sel, x = i >= 0 ? slots[i].x : 0.65, half = g.slots.findIndex((s) => s.seat === "half");
    if (half >= 0) return { x: slots[half].x, y: 0.2, z: SLOT_Z, el: 34, az: 20, w: 1.62, h: 0.95 };
    if (g.hand && i >= 0) return { x, y: 0.42, z: SLOT_Z, el: 30, az: 20, w: 1.62, h: 1.25 };
    if (g.hand) return { x: 0.7, y: 0.36, z: SLOT_Z, el: 48, az: 14, w: 1.72, h: 1.45 };
    return { x: 0.55, y: 0.1, z: SLOT_Z, el: 58, az: 12, w: 1.85, h: 1.25 };
  }
  function pose(jump = false, dt = 0) {
    const v = api.view, a = mix(aim(), v, eye), ppu = Math.min(Math.min(free.w / a.w, free.h / a.h) * v.zoom, size.h / 0.75), t = { x: a.x, y: a.y, z: a.z, el: a.el, az: a.az, ppu, cx: free.x + free.w / 2, cy: free.y + free.h / 2 }; let moving = false;
    for (const k in t) if (jump || look.still) eye[k] = t[k]; else moving = smooth(eye, k, t[k], dt, v.live ? 24 : 5.5) || moving;
    return moving;
  }
  function place() {
    const H = size.h, d = H / (2 * Math.tan((FOV * Math.PI) / 360) * eye.ppu), el = (eye.el * Math.PI) / 180, az = (eye.az * Math.PI) / 180, y = eye.y + BOARD_Y;
    cam.aspect = size.w / H; cam.near = Math.max(0.2, Math.min(d - 6, d * 0.3)); cam.far = d + ROOM * 2.4; cam.position.set(eye.x + d * Math.cos(el) * Math.cos(az), y + d * Math.sin(el), eye.z + d * Math.cos(el) * Math.sin(az)); cam.up.set(0, 1, 0); cam.lookAt(eye.x, y, eye.z);
    cam.setViewOffset(size.w, H, size.w / 2 - eye.cx, H / 2 - eye.cy, size.w, H); cam.updateMatrixWorld();
  }

  const api = {
    kit: { renderer, geo, tex, env: scene.environment, size, free, still }, // the other bench (szerelo.js) draws with the same card
    power: null, whole: false, dark: false, lights: 0, // the state of the machine, whole = the case from above, dark = the first start
    set, sync, wake, look, slots: () => slots, pull: null, // pull: height given by the finger, or null
    aim, eye, held: false, get view() { return look.zoom ? (look.zoom.view ??= plain()) : view; }, // the player's own turning (nezet.js); held: the finger is on the module
    resize(w, h, f) { if (w !== size.w || h !== size.h) { size.w = w; size.h = h; renderer.setSize(w, h, false); } Object.assign(free, f); wake(); },
    snap() { pose(true); wake(); },
    body: (k) => bodies.get(k),
    /** From a point of the board to the screen. */
    project(x, y, z) { place(); const v = new THREE.Vector3(x, y + BOARD_Y, z).project(cam); return [((v.x + 1) / 2) * size.w, ((1 - v.y) / 2) * size.h]; },
    pxPerUnit: () => eye.ppu,
    /** Things of the case that can be touched. */
    things: () => ({ hold: api.project(2.95, 0.72, 1.95), cable: api.project(-1.9, 0.3, 1.95), strap: api.project(1.0, 0.1, 3.19), lid: api.project(0.6, 1.0, -0.6) }),
    /** Which slot is under the finger? Nearest one, so small slots are easy to hit. */
    slotAt(px, py) { place(); const r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2((px / size.w) * 2 - 1, 1 - (py / size.h) * 2), cam); const p = r.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -(BOARD_Y + 0.08)), new THREE.Vector3()); if (!p || Math.abs(p.z - SLOT_Z) > 1) return null;
      let best = -1, far = 0.13; slots.forEach((s, i) => { const d = Math.abs(s.x - p.x); if (d < far) { far = d; best = i; } }); if (best < 0) return null; const end = Math.abs(p.z - SLOT_Z) > 0.62; return { slot: best, latch: end && (g.m.latches === 2 || p.z < SLOT_Z) }; },
    /** Is the finger on the module in the hand? */
    onHand(px, py) { const b = bodies.get(g.hand); if (!b) return false; const a = api.project(b.x, b.y + 0.02, b.z + HALF_LEN), c = api.project(b.x, b.y + 0.34, b.z - HALF_LEN), m = 26; return px > Math.min(a[0], c[0]) - m && px < Math.max(a[0], c[0]) + m && py > Math.min(a[1], c[1]) - m && py < Math.max(a[1], c[1]) + m; },
    /** Ends of a module in a slot, for the two press pads: left and right as seen. */
    ends(i) { const b = bodies.get(g.slots[i].mod), y = b.y + 0.32; return [api.project(b.x, y, b.z + 0.56), api.project(b.x, y, b.z - 0.56)]; },
    notch(k) { const b = bodies.get(k), n = NOTCH[MODULES[k.id].size === "sodimm" ? "laptop" : MODULES[k.id].type]; return api.project(b.x, b.y + 0.02, b.z - n * Math.cos(b.turn)); },
    rib(i) { return api.project(slots[i].x, 0.1, slots[i].rib.position.z); },
    slotEnd(i) { return api.project(slots[i].x, 0.12, SLOT_Z + 0.86); },
    glow(i) { slots.forEach((s, j) => { s.glowT = j === i ? 1 : 0; }); wake(); },
    ghost(id, i) { api.noGhost(); const f = new THREE.Group(), o = mesh(MODULES[id].model, ghostMat); f.add(o); f.rotation.y = TURN; world.add(f); ghost = { f, x: slots[i].x, t: 0 }; wake(); },
    noGhost() { if (ghost) { world.remove(ghost.f); ghost = null; wake(); } },
    hasGhost: () => !!ghost,
    /** A little picture of every module, turned so that its notch can be seen. */
    portraits(ids) {
      const keep = renderer.getPixelRatio(), s = new THREE.Scene(), out = {}; s.environment = scene.environment; s.environmentIntensity = 1; const l = new THREE.DirectionalLight("#fff2e0", 2.4); l.position.set(-1, 2, 3); s.add(l); const c = new THREE.OrthographicCamera(-0.72, 0.72, 0.2, -0.2, 0.1, 10); c.position.set(0, 0.5, 4); c.lookAt(0, 0.15, 0);
      renderer.setPixelRatio(1); renderer.setSize(432, 120, false); const bg = renderer.getClearAlpha();
      for (const id of ids) { const o = mesh(MODULES[id].model); s.add(o); s.background = new THREE.Color("#fdf9f1"); renderer.render(s, c); const p = document.createElement("canvas"); p.width = 432; p.height = 120; p.getContext("2d").drawImage(canvas, 0, 0); out[id] = p.toDataURL("image/png"); s.remove(o); }
      renderer.setClearAlpha(bg); renderer.setPixelRatio(keep); renderer.setSize(size.w, size.h, false); wake(); return out;
    },
    /** One step of time. Returns true when something was drawn. */
    tick(dt) {
      if (!g || (document.hidden && !still)) return false; time += dt; let moving = pose(false, dt);
      for (const [k, b] of bodies) {
        const i = g.slots.findIndex((s) => s.mod === k), s = g.slots[i]; let x, y, z = SLOT_Z;
        if (i >= 0) { x = slots[i].x; y = s.seat === "full" ? SEAT : HALF; b.tl = s.seat === "full" ? 1 : b.tl; b.tr = s.seat === "full" ? 1 : b.tr; }
        else { x = g.sel >= 0 ? slots[g.sel].x : 0.98; y = api.pull ?? HOVER + (g.sel >= 0 ? 0 : 0.02) + (look.still ? 0 : Math.sin(time * 2.1) * 0.008); if (!look.still && !document.hidden) moving = true; b.tl = b.tr = 0; }
        moving = smooth(b, "x", x, dt, 11) || moving; moving = smooth(b, "z", z, dt, 9) || moving; moving = smooth(b, "turn", k.flip ? Math.PI : 0, dt, 9) || moving;
        moving = smooth(b, "l", b.tl, dt, 26) || moving; moving = smooth(b, "r", b.tr, dt, 26) || moving; if (b.shake) { b.shake = Math.max(0, b.shake - dt * 2.6); moving = true; }
        const mid = i >= 0 ? HALF - ((b.l + b.r) / 2) * (HALF - SEAT) : y; moving = smooth(b, "y", mid, dt, api.pull !== null && i < 0 ? 40 : i >= 0 ? 24 : 10) || moving;
        b.outer.position.set(b.x, b.y, b.z + Math.sin(b.shake * 26) * b.shake * 0.02); b.flip.rotation.y = b.turn; b.tilt.rotation.z = -(b.r - b.l) * ((HALF - SEAT) / 1.33) * 1.4; // screen left is +z, that is the module's -x end
      }
      slots.forEach((s, i) => { for (const e of s.ends) { moving = smooth(e, "a", g.slots[i].open ? 0.55 : 0.02, dt, 20) || moving; e.p.children[0].rotation.x = -e.a; } moving = smooth(s, "glow", s.glowT || 0, dt, 8) || moving; s.rib.material.emissiveIntensity = s.glow * (1.7 + (look.still ? 0 : Math.sin(time * 4) * 0.5)); if (s.glowT && !look.still) moving = true; });
      if (box && api.power) {
        const p = api.power, near = !api.whole; moving = smooth(box, "off", p.open ? 1 : 0, dt, 4.5) || moving; moving = smooth(box, "out", p.plugged ? 0 : 1, dt, 6) || moving; moving = smooth(box, "spin", p.run ? 1 : 0, dt, 1.6) || moving; moving = smooth(box, "dark", api.dark ? 1 : 0, dt, 3) || moving;
        for (const o of [box.lid, box.glass]) { o.visible = box.off < 0.98; o.position.set(-box.off * 7, 1.01 + Math.min(1, box.off * 4) * 0.7, 0); } box.wall.visible = !near; box.button.visible = !near; box.cable.position.x = -box.out * 0.9; box.strap.visible = !p.esd; box.cord.visible = p.esd; box.lamp.material.emissiveIntensity = p.esd ? 2.4 : 0;
        if (box.spin > 0.01) { box.fan.rotation.y -= dt * 9 * box.spin; if (!look.still && (api.whole || p.run)) moving = true; } const k = 1 - box.dark * 0.93; sun.intensity = 2.6 * k; fill.intensity = 2.6 * k; scene.environmentIntensity = 2 * (1 - box.dark * 0.9); moving = smooth(box, "glow", api.dark ? 0.35 + api.lights : 0, dt, 5) || moving; box.inner.intensity = box.glow * 15;
      }
      if (ghost) { ghost.t += dt; const p = (ghost.t % 2.6) / 2.6, e = Math.min(1, Math.max(0, (p - 0.15) / 0.6)), k = e * e * (3 - 2 * e); ghost.f.position.set(ghost.x, HOVER + 0.15 - k * (HOVER + 0.15 - SEAT), SLOT_Z); moving = true; }
      if (moving) wake(); if (dirty <= 0) return false; if (still && time - drawn < 0.25) { place(); return true; } drawn = time; dirty--; /* the tests run without a graphics card: fewer pictures */ place(); renderer.render(scene, cam); return true;
    },
    info: () => ({ draws: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
  };
  return api;
}
