// The picture: sky, light, track, plants and the car. Here the models are packed into few drawing calls.
import * as T from "three";
import { GLTFLoader } from "./three/GLTFLoader.js";
import { mergeGeometries } from "./three/BufferGeometryUtils.js";
import { fest, FESTES } from "./modell/festes.js";

const SUN = new T.Vector3(-0.25, 1, 0.12).normalize(), REACH = 95;
const FLAT = /^(terep|tenger|aszfalt|vonal|fu-|padka|kifuto|perem|razoko|rajtfestes|bokszut|bokszudvar|bokszkifuto)/;

/** One geometry from many meshes, seen from `root`; with colours when the materials differ only in colour. */
function pack(meshes, root, colours = false) {
  const back = root.matrixWorld.clone().invert();
  return mergeGeometries(meshes.map((o) => {
    const g = new T.BufferGeometry(), a = o.geometry.attributes, n = a.position.count; g.setIndex(o.geometry.index); g.setAttribute("position", a.position.clone()); g.setAttribute("normal", a.normal.clone());
    g.setAttribute("uv", a.uv ? a.uv.clone() : new T.BufferAttribute(new Float32Array(n * 2), 2));
    if (colours) { const c = o.material.color, f = new Float32Array(n * 3); for (let i = 0; i < n; i++) f.set([c.r, c.g, c.b], i * 3); g.setAttribute("color", new T.BufferAttribute(f, 3)); }
    else if (a.color) { const f = new Float32Array(n * 3); for (let i = 0; i < n; i++) f.set([a.color.getX(i), a.color.getY(i), a.color.getZ(i)], i * 3); g.setAttribute("color", new T.BufferAttribute(f, 3)); }
    return g.applyMatrix4(new T.Matrix4().multiplyMatrices(back, o.matrixWorld));
  }));
}
const meshesOf = (root, keep = () => true) => { const l = []; root.traverse((o) => { if (o.isMesh && keep(o)) l.push(o); }); return l; };
const byMaterial = (meshes) => { const m = new Map(); for (const o of meshes) m.set(o.material, [...(m.get(o.material) ?? []), o]); return m; };

export async function createView(canvas, track, palya, onLoad, { keep = false } = {}) {
  const r = new T.WebGLRenderer({ canvas, antialias: true, stencil: false, powerPreference: "high-performance", preserveDrawingBuffer: keep });
  r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 0.92; r.shadowMap.enabled = false; r.shadowMap.type = T.PCFShadowMap; r.shadowMap.autoUpdate = false;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(55, 1, 0.3, 1400);
  const contact = new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.85, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  let env = null; const sun = new T.DirectionalLight(0xffffff, 2.8);
  /** The light of an arena: what the cars mirror, the haze far away, the sun. */
  const light = (f) => { const e = new T.Scene(), add = (w, h, d, x, y, z, c, k = 1) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); e.add(m); }; add(60, 30, 200, 0, 14, 0, f.fal); add(60, 0.2, 200, 0, -0.8, 0, "#3c3d42"); for (let z = -90; z <= 90; z += 15) { for (const x of [-14, 0, 14]) add(4, 0.3, 3, x, 26, z, f.lampa, 9); add(44, 0.4, 0.5, 0, 24, z + 7, f.csik, 3); } for (const x of [-28, 28]) add(0.3, 0.6, 200, x, 4, 0, f.csik, 3); const p = new T.PMREMGenerator(r); env?.dispose(); env = p.fromScene(e, 0.01); scene.environment = env.texture; scene.environmentIntensity = 1.5; p.dispose(); e.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); const haze = new T.Color(f.haze); scene.background = haze; scene.fog = new T.FogExp2(haze, 0.0024); sun.color.setHex(f.nap); };
  sun.castShadow = false; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -REACH, right: REACH, top: REACH, bottom: -REACH, near: 1, far: 700 }); sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.06; scene.add(sun, sun.target);

  const size = { "nova-gp-auto.glb": 1169688, "nova-gp-auto-tavoli.glb": 304664 }, all = Object.values(size).reduce((a, b) => a + b), done = {};
  const gltf = new GLTFLoader(), get = (f) => new Promise((ok, no) => gltf.load("./modell/" + f, (g) => ok(g.scene), (e) => { done[f] = Math.min(e.loaded, size[f]); onLoad(Object.values(done).reduce((a, b) => a + b) / all); }, no)), tex = null;
  const [near, far] = await Promise.all([get("nova-gp-auto.glb"), get("nova-gp-auto-tavoli.glb"), document.fonts.load("italic 700 100px Saira", "0123456789").catch(() => {})]);
  const m4 = new T.Matrix4(), v3 = new T.Vector3();
  const pictures = {}, shapes = new Map(), keep1 = (k, f) => { if (!shapes.has(k)) shapes.set(k, f()); return shapes.get(k); }; // what is the same on every car is packed only once
  const plate = (no) => { const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d"); g.fillStyle = "#fff"; g.textAlign = "center"; g.font = "italic 700 212px Saira, sans-serif"; g.fillText(no, 122, 202, 244); const t = new T.CanvasTexture(c); t.flipY = false; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
  const KNOWN = { "07": "borostyan", 21: "ezust", 26: "jegkek" }, tone = (hex, k) => new T.Color(hex).lerp(new T.Color(k < 0 ? 0x000000 : 0xffffff), Math.abs(k)).getHex();
  const sharp = Math.min(8, r.capabilities.getMaxAnisotropy());

  let arena = null;
  /** Another arena around the same cars. The old one gives its memory back first: a phone could not hold two. */
  const setArena = (track, palya) => {
    if (arena) { scene.remove(arena.group); const gone = new Set(); arena.group.traverse((o) => { o.geometry?.dispose(); for (const m of [o.material].flat()) if (m && !gone.has(m)) { gone.add(m); for (const v of Object.values(m)) if (v?.isTexture) v.dispose(); for (const u of Object.values(m.uniforms ?? {})) if (u.value?.isTexture) u.value.dispose(); m.dispose(); } o.dispose?.(); }); arena = null; }
    light(palya.feny); arena = palya.epit(track, { calm: matchMedia("(prefers-reduced-motion: reduce)").matches, sharp }); scene.add(arena.group); lit.set(1e9, 0, 0);
  };
  const lit = new T.Vector3(1e9, 0, 0), look = new T.Vector3(); setArena(track, palya);
  { const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"), k = g.createRadialGradient(32, 32, 0, 32, 32, 32); k.addColorStop(0, "rgba(0,0,0,1)"); k.addColorStop(0.45, "rgba(0,0,0,.72)"); k.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = k; g.fillRect(0, 0, 64, 64); contact.map = new T.CanvasTexture(c); contact.needsUpdate = true; }

  /** The car: body, four wheels that turn, and a shadow on the ground. */
  function createCarView({ no, colour }) {
    pictures[no] ??= plate(no); const paint = KNOWN[no] ?? no; FESTES[paint] ??= { nev: no, szam: no, karbon: 0xffffff, "karbon-festett": tone(colour, 0), "szalcsiszolt-fem": tone(colour, -0.45), jegkek: tone(colour, 0.45), rez: tone(colour, -0.2) };
    const src = fest(near.clone(true), paint, pictures), mats = new Map(), root = new T.Group(), body = new T.Group(), wheels = []; src.updateMatrixWorld(true); root.add(body); scene.add(root);
    const under = (o, re) => { for (let p = o; p; p = p.parent) if (re.test(p.name)) return p; return null; }, own = (o) => !under(o, /^utkozes/);
    for (const [mat, list] of byMaterial(meshesOf(src, (o) => own(o) && !under(o, /^(kormany|forgas)-/)))) { mats.set(mat, { color: mat.color.getHex(), map: mat.map, metalnessMap: mat.metalnessMap, roughnessMap: mat.roughnessMap, metalness: mat.metalness, roughness: mat.roughness }); const o = new T.Mesh(keep1(mat.name, () => pack(list, src)), mat); body.add(o); }
    // from far away: the simple model in one piece, in the car's own colours
    const small = fest(far.clone(true), paint, pictures); small.updateMatrixWorld(true); const plain = meshesOf(small, (o) => own(o) && !/^rajtszam/.test(o.material.name)); for (const o of plain) if (o.material.map) { o.material.map = null; o.material.color.setHex(0x1b1f23); } const distant = new T.Mesh(pack(plain, small, true), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.35 })); distant.visible = false; root.add(distant);
    const matt = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), metal = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.85 });
    for (const k of ["EB", "EJ", "HB", "HJ"]) {
      const s = src.getObjectByName("kormany-" + k), f = src.getObjectByName("forgas-" + k), steer = new T.Group(), spin = new T.Group(); steer.position.setFromMatrixPosition(s.matrixWorld); steer.add(spin); root.add(steer);
      const list = meshesOf(f, own); for (const [m, re] of [[matt, /gumi|belso/], [metal, /felni|rez/]]) { const l = list.filter((o) => re.test(o.material.name)); if (l.length) { const o = new T.Mesh(m === matt ? keep1(k + "gumi", () => pack(l, f, true)) : pack(l, f, true), m); spin.add(o); } }
      for (const o of meshesOf(s, (o) => own(o) && !under(o, /^forgas-/))) { const n = new T.Mesh(keep1(k + o.name + o.material.name, () => pack([o], s)), o.material); steer.add(n); }
      wheels.push({ steer, spin, front: k[0] === "E", r: steer.position.y });
    }
    const spots = [[0, 0, 1.15, 2.75, 0.8], ...wheels.map((w) => [w.steer.position.x, w.steer.position.z, 0.34, 0.52, 1])].map(([x, z, a, b]) => { const g = new T.PlaneGeometry(a * 2.3, b * 2.3); g.rotateX(-Math.PI / 2); g.translate(x, 0.015, z); return g; }), shade = new T.Mesh(mergeGeometries(spots), contact); shade.renderOrder = 2; root.add(shade);
    const at = wheels.map((w) => [w.steer.position.x, w.steer.position.z]), xs = at.reduce((a, p) => a + Math.abs(p[0]), 0) / 4, zs = at.reduce((a, p) => a + Math.abs(p[1]), 0) / 4;
    /** away: null for our own car; for the others whether the detailed model may be used. ground(x, z): height of the road there. Every wheel stands on its own spot; the car lies on the plane through the four; only the body leans by pitch and roll. */
    function place(x, z, head, ground, pitch, roll, away = null) {
      const s = Math.sin(head), c = Math.cos(head), h = at.map(([a, b]) => ground(x + a * c + b * s, z - a * s + b * c)), mid = (h[0] + h[1] + h[2] + h[3]) / 4; let px = 0, pz = 0; at.forEach(([a, b], i) => { px += (h[i] * Math.sign(a)) / (4 * xs); pz += (h[i] * Math.sign(b)) / (4 * zs); });
      if (away !== null) { const l = cam.position.distanceTo(v3.set(x, mid + 0.8, z)), d = l > 55 || !away, ex = cam.position.x - x, ez = cam.position.z - z; root.visible = Math.abs(ex * c - ez * s) > 1.3 || Math.abs(ex * s + ez * c) > 3.1 || cam.position.y - mid > 1.6; /* hidden only when the camera would be inside it */ distant.visible = d; body.visible = !d; for (const w of wheels) w.steer.visible = !d; }
      root.position.set(x, mid, z); root.rotation.set(-Math.atan(pz), head, Math.atan(px), "YXZ"); wheels.forEach((w, i) => { w.steer.position.y = w.r + h[i] - mid - at[i][0] * px - at[i][1] * pz; });
      body.rotation.set(pitch, 0, roll); body.position.y = Math.abs(pitch) * 1.7 + Math.abs(roll) * 0.7; root.updateMatrixWorld(true); return mid;
    }
    /** Other colours on the same car (bajnoksag.js, FESTESEK); {} gives its own ones back. */
    function repaint(f) {
      for (const [m, was] of mats) { Object.assign(m, { map: was.map, metalnessMap: was.metalnessMap, roughnessMap: was.roughnessMap, metalness: was.metalness, roughness: was.roughness }); m.color.setHex(was.color);
        if (/^karbon/.test(m.name) && f[m.name] !== undefined) Object.assign(m, { map: null, metalnessMap: null, roughnessMap: null, metalness: f.fenyes ? 0.85 : 0.35, roughness: f.fenyes ? 0.18 : 0.3 }); if (f[m.name] !== undefined) m.color.setHex(f[m.name]); if (f.sotetszam && m.name === "rajtszam-szarny") m.color.setHex(0x10161c); m.needsUpdate = true; }
    }
    return { root, body, wheels, place, repaint };
  }

  let scale = 1, w = 0, h = 0;
  const resize = () => { w = canvas.clientWidth || innerWidth; h = canvas.clientHeight || innerHeight; r.setPixelRatio(Math.min(devicePixelRatio, 1.5) * scale); r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }; addEventListener("resize", resize); resize();
  return {
    T, r, cam, scene, get arena() { return arena; }, setArena, createCarView, get scale() { return scale; }, setScale(s) { scale = s; resize(); },
    render(t) {
      cam.getWorldDirection(look); look.y = 0; look.normalize().multiplyScalar(REACH * 0.62).add(cam.position); look.y = 5;
      if (look.distanceTo(lit) > 16) { lit.copy(look); sun.target.position.copy(lit); sun.position.copy(lit).addScaledVector(SUN, 320); r.shadowMap.needsUpdate = true; } // the world does not move: its shadows are drawn again only after some metres
      r.render(scene, cam);
    },
  };
}
