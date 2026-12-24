// The world as a painted board game: country tiles with real borders, sea with shallow bands, names cut into the land,
// towns, buildings, armies and the Commander. No game rules here. One world unit = 10 map units = a quarter of a degree.
import { createTrade } from "./kereskedok.js";
import * as THREE from "three";
import { grain, paint, loadPieces } from "./keszlet.js";

const K = 0.1, SEA = -0.3, CELL = 0.5, GX = -775, GZ = -472, GW = 3120, GH = 1490, NAVY = "#232f60";
const BOARD = { x0: -766, x1: 776, z0: -464, z1: 262 };
const lin = (h) => new THREE.Color(h), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), step = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lonX = (lon) => lon * 4, latZ = (lat) => -4 * 1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * lat * Math.PI / 180)) * 180 / Math.PI;
const noise = (a, b) => { let h = Math.imul(a + 1, 374761393) ^ Math.imul(b + 7, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const breathe = () => new Promise((r) => setTimeout(r, 0));

function simplify(p, tol) { // Douglas-Peucker on [x, y, x, y, ...]
  const n = p.length / 2, keep = new Uint8Array(n); keep[0] = keep[n - 1] = 1; const todo = [[0, n - 1]];
  if (n > 3 && p[0] === p[2 * n - 2] && p[1] === p[2 * n - 1]) { let far = 0, fd = -1; for (let i = 1; i < n - 1; i++) { const d = (p[2 * i] - p[0]) ** 2 + (p[2 * i + 1] - p[1]) ** 2; if (d > fd) { fd = d; far = i; } } keep[far] = 1; todo[0] = [0, far]; todo.push([far, n - 1]); }
  while (todo.length) { const [a, b] = todo.pop(); let best = -1, bd = tol * tol; const ax = p[2 * a], ay = p[2 * a + 1], dx = p[2 * b] - ax, dy = p[2 * b + 1] - ay, l = dx * dx + dy * dy || 1e-9;
    for (let i = a + 1; i < b; i++) { const t = clamp(((p[2 * i] - ax) * dx + (p[2 * i + 1] - ay) * dy) / l, 0, 1), d = (p[2 * i] - ax - t * dx) ** 2 + (p[2 * i + 1] - ay - t * dy) ** 2; if (d > bd) { bd = d; best = i; } }
    if (best > 0) { keep[best] = 1; todo.push([a, best], [best, b]); } }
  const o = []; for (let i = 0; i < n; i++) if (keep[i]) o.push(p[2 * i], p[2 * i + 1]); return o;
}

export async function createBoard(cv, map, { phone = false, onProgress = () => {} } = {}) {
  const gl = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: "high-performance", preserveDrawingBuffer: location.search.includes("kep") });
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap; gl.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(31, 1, 0.1, 5000), view = { x: 75, z: -210, d: 500, yaw: 0 };
  let W = 1, H = 1, px = 1, time = 0, maxD = 1500;
  const tex = grain(phone ? 256 : 512), uni = { uT: { value: 0 }, uPx: { value: 1 } }; onProgress(0.05); await breathe();

  // ---------- light, like in the approved picture
  scene.add(new THREE.HemisphereLight("#d3e2ff", "#c2a878", 1.45));
  const sun = new THREE.DirectionalLight("#ffe6b4", 3.0), sunDir = new THREE.Vector3(-0.66, 0.8, 0.34).normalize(); sun.castShadow = true; sun.shadow.mapSize.setScalar(phone ? 1024 : 2048); sun.shadow.radius = 4; sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.04; scene.add(sun, sun.target);
  const fill = new THREE.DirectionalLight("#ffe9d2", 0.7); fill.position.set(4, 4, 12); scene.add(fill); scene.fog = new THREE.Fog("#f2dcae", 50, 400);

  // ---------- shapes: simplified borders, territory polygons
  const T = map.terr, N = T.length, arcs = map.arcs.map((a) => { const p = a.p, w = new Array(p.length); let b = [1e9, 1e9, -1e9, -1e9]; for (let i = 0; i < p.length; i += 2) { w[i] = p[i] * K; w[i + 1] = p[i + 1] * K; b = [Math.min(b[0], w[i]), Math.min(b[1], w[i + 1]), Math.max(b[2], w[i]), Math.max(b[3], w[i + 1])]; } return { q: simplify(w, Math.min(phone ? 0.36 : 0.26, Math.hypot(b[2] - b[0], b[3] - b[1]) * 0.05)), side: a[1], off: false, size: p[0] === p[p.length - 2] && p[1] === p[p.length - 1] ? Math.hypot(b[2] - b[0], b[3] - b[1]) : 9999 }; });
  const area = (r) => { let s = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += r[j].x * r[i].y - r[i].x * r[j].y; return s / 2; };
  const inside = (p, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i].y > p.y) !== (r[j].y > p.y) && p.x < ((r[j].x - r[i].x) * (p.y - r[i].y)) / (r[j].y - r[i].y) + r[i].x) c = !c; return c; };
  const id = new Int16Array(GW * GH).fill(-1), P = [], I = [], X = [], Z = [], polys = [];
  T.forEach((t, k) => {
    let rings = t.r.map((ring) => { const r = []; for (const j of ring) { const p = arcs[j < 0 ? ~j : j].q, n = p.length / 2; for (let i = 0; i < n - 1; i++) { const m = 2 * (j < 0 ? n - 1 - i : i); r.push(new THREE.Vector2(p[m], p[m + 1])); } } return { r, ring, a: r.length > 2 ? Math.abs(area(r)) : 0, holes: [] }; });
    const big = Math.max(...rings.map((x) => x.a)); for (const x of rings) if (x.a < Math.min(0.16, big) || x.r.length < 3) { x.gone = true; if (x.ring.length === 1) { const a = arcs[x.ring[0] < 0 ? ~x.ring[0] : x.ring[0]]; if (a.side.length === 1) a.off = true; } }
    rings = rings.filter((x) => !x.gone); t.area = big; t.tiny = big < 2.2;
    const outer = []; for (const a of rings) { const host = rings.filter((b) => b !== a && b.a > a.a && inside(a.r[0], b.r)); if (host.length % 2) host[0].holes.push(a.r); else outer.push(a); }
    for (const o of outer) { const all = [o.r, ...o.holes].flat(), base = P.length / 3; for (const p of all) { P.push(p.x, 0, p.y); I.push(k); Z.push(Math.sqrt(o.a)); } for (const f of THREE.ShapeUtils.triangulateShape(o.r, o.holes)) { const [a, b, c] = f.map((i) => all[i]), up = (b.y - a.y) * (c.x - a.x) - (b.x - a.x) * (c.y - a.y) > 0; X.push(base + f[0], base + f[up ? 1 : 2], base + f[up ? 2 : 1]); } }
    polys.push(rings.map((x) => x.r));
    if (t.tiny) { const b = P.length / 3, R = Math.max(0.62, Math.sqrt(big) * 0.8); P.push(t.c[0] * K, 0.03, t.c[1] * K); I.push(k); Z.push(99); for (let i = 0; i <= 18; i++) { const q = (i / 18) * Math.PI * 2; P.push(t.c[0] * K + Math.sin(q) * R, 0.03, t.c[1] * K + Math.cos(q) * R); I.push(k); Z.push(99); if (i) X.push(b, b + i, b + i + 1); } }
    // which territory is at each grid cell (even-odd fill)
    let z0 = 1e9, z1 = -1e9; for (const x of rings) for (const p of x.r) { z0 = Math.min(z0, p.y); z1 = Math.max(z1, p.y); }
    const r0 = Math.max(0, Math.ceil((z0 - GZ) / CELL - 0.5)), r1 = Math.min(GH - 1, Math.floor((z1 - GZ) / CELL - 0.5)); if (r1 < r0) return; const rows = Array.from({ length: r1 - r0 + 1 }, () => []);
    for (const { r } of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[j].y < r[i].y ? r[j] : r[i], b = a === r[j] ? r[i] : r[j]; for (let q = Math.max(r0, Math.ceil((a.y - GZ) / CELL - 0.5)); q <= r1; q++) { const z = GZ + (q + 0.5) * CELL; if (z >= b.y) break; if (z >= a.y) rows[q - r0].push(a.x + ((b.x - a.x) * (z - a.y)) / (b.y - a.y)); } }
    rows.forEach((xs, q) => { xs.sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i += 2) { const a = Math.max(0, Math.ceil((xs[i] - GX) / CELL - 0.5)), b = Math.min(GW - 1, Math.floor((xs[i + 1] - GX) / CELL - 0.5)); if (b >= a) id.fill(k, (q + r0) * GW + a, (q + r0) * GW + b + 1); } });
  });
  onProgress(0.25); await breathe();
  const at = (x, z) => { const i = Math.floor((x - GX) / CELL), j = Math.floor((z - GZ) / CELL); return i < 0 || j < 0 || i >= GW || j >= GH ? -1 : id[j * GW + i]; };
  // distance to the edge of the own territory, in thirds of a cell
  const edge = new Uint8Array(GW * GH);
  for (let j = 1; j < GH - 1; j++) for (let i = 1; i < GW - 1; i++) { const k = j * GW + i, t = id[k]; if (t < 0) continue; edge[k] = id[k - 1] !== t || id[k + 1] !== t || id[k - GW] !== t || id[k + GW] !== t ? 2 : Math.min(253, edge[k - 1] + 3, edge[k - GW] + 3, edge[k - GW - 1] + 4, edge[k - GW + 1] + 4); }
  for (let j = GH - 2; j > 0; j--) for (let i = GW - 2; i > 0; i--) { const k = j * GW + i; if (edge[k]) edge[k] = Math.min(edge[k], edge[k + 1] + 3, edge[k + GW] + 3, edge[k + GW + 1] + 4, edge[k + GW - 1] + 4); }
  const room = (x, z) => { const i = Math.floor((x - GX) / CELL), j = Math.floor((z - GZ) / CELL); return i < 0 || j < 0 || i >= GW || j >= GH ? 0 : (edge[j * GW + i] / 3) * CELL; };
  onProgress(0.35); await breathe();

  // ---------- where things stand: town, army, three building places, trees and hills
  let hill = null; try { const im = await createImageBitmap(await (await fetch("fold/magas.webp")).blob()), c = document.createElement("canvas"); c.width = 1024; c.height = 512; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(im, 0, 0, 1024, 512); hill = x.getImageData(0, 0, 1024, 512).data; } catch { /* flat world without the height picture */ }
  const height = (x, z) => { if (!hill) return 0; const lon = x / 4, lat = (2.5 * Math.atan(Math.exp((-z / 4 / 1.25) * Math.PI / 180 )) - 0.625 * Math.PI) * 180 / Math.PI, i = clamp(Math.floor(((lon + 540) % 360) / 360 * 1024), 0, 1023), j = clamp(Math.floor((90 - lat) / 180 * 512), 0, 511); return hill[(j * 1024 + i) * 4]; };
  const spots = T.map((t, k) => {
    const cx = t.c[0] * K, cz = t.c[1] * K, want = t.cap ? 3.4 : 2.4; let best = null;
    const R = Math.min(9, Math.sqrt(t.area) * 0.8) , st = Math.max(CELL, R / 14);
    for (let x = cx - R; x <= cx + R; x += st) for (let z = cz - R; z <= cz + R; z += st) if (at(x, z) === k) { const v = Math.min(want, room(x, z)) - Math.hypot(x - cx, z - cz) * 0.16; if (!best || v > best.v) best = { v, x, z }; }
    const r = best ? room(best.x, best.z) : 0.3, s = t.tiny ? clamp(Math.sqrt(t.area) * 0.22, 0.2, 0.3) : clamp(r / (t.cap ? 3.0 : 2.1), 0.24, t.cap ? 0.74 : 0.9), sp = { x: best && !t.tiny ? best.x : cx, z: best && !t.tiny ? best.z : cz, s, sites: [], nature: [] };
    const own = (t.cap ? 2.7 : t.pop > 1500 ? 1.25 : 0.8) * s, used = [[sp.x, sp.z, own]], fits = (x, z, q) => at(x, z) === k && room(x, z) > q * 0.75 && used.every((u) => Math.hypot(u[0] - x, u[1] - z) > u[2] + q);
    const ps = clamp(s * 1.05, 0.24, 0.9); sp.p = ps; // size of armies and buildings here
    const seek = (q, reach, pref) => { let b = null; for (let i = 0; i < 90; i++) { const a = noise(k, i * 3) * 6.283, d = own + q + noise(k, i * 3 + 1) * reach, x = sp.x + Math.sin(a) * d, z = sp.z + Math.cos(a) * d; if (!fits(x, z, q)) continue; const v = -d * 0.5 + pref * Math.cos(a); if (!b || v > b[3]) b = [x, z, q, v]; } if (b) used.push(b); return b; };
    const a = seek(1.15 * ps, 3, 2.2) || seek(0.7 * ps, 3, 1); sp.army = a ? { x: a[0], z: a[1] } : { x: sp.x + own * 0.45, z: sp.z + own * 0.75, over: true };
    for (let i = 0; i < 6; i++) { const b = seek(1.05 * ps, 4 + i * 2, -0.6) || seek(0.8 * ps * 0.8, 5, 0); if (b) sp.sites.push({ x: b[0], z: b[1], s: ps * (b[2] < 1.0 * ps ? 0.62 : 0.9) }); }
    const many = clamp(Math.round(Math.sqrt(t.area) * 0.75), 0, 14), span = Math.min(26, Math.sqrt(t.area)), lat = Math.abs(cz) / 4;
    for (let i = 0, got = 0; i < many * 5 && got < many; i++) { const x = sp.x + (noise(k, 500 + i) - 0.5) * 2 * span, z = sp.z + (noise(k, 700 + i) - 0.5) * 2 * span, hh = height(x, z), peak = hh > 92, q = peak ? 1.5 * ps : 0.45 * ps; if (!fits(x, z, q)) continue; got++; used.push([x, z, q]);
      const n = noise(k, 900 + i), kind = peak ? "hegy" : lat > 48 ? (n < 0.85 ? "fa" : "szikla") : lat > 27 ? (n < 0.45 ? "fa" : n < 0.8 ? "lombos" : n < 0.92 ? "bokor" : "szikla") : n < 0.4 ? "palma" : n < 0.75 ? "lombos" : "bokor";
      sp.nature.push({ kind, x, z, s: ps * (peak ? 0.55 + Math.min(0.5, (hh - 92) / 160) : 0.75 + n * 0.35), r: n * 6.28 }); if (!peak && kind !== "szikla") for (const [dx, dz, f] of [[0.75, 0.25, 0.8], [-0.15, 0.7, 0.9]]) if (noise(k, 1100 + i) > 0.35) sp.nature.push({ kind, x: x + dx * ps, z: z + dz * ps, s: ps * f * 0.85, r: n * 9 }); }
    return sp;
  });
  onProgress(0.5); await breathe();

  // ---------- land: one mesh, colours come from a small table so a capture costs nothing
  const table = new Float32Array(N * 3 * 4), tt = new THREE.DataTexture(table, N, 3, THREE.RGBAFormat, THREE.FloatType); // row 0: colour + lift, row 1: old colour + how far the new one got, row 2: from where, reach
  for (let i = 0; i < N; i++) { table[(N + i) * 4 + 3] = 1; }
  const landG = new THREE.BufferGeometry(); landG.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); landG.setAttribute("normal", new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); landG.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); landG.setAttribute("aId", new THREE.Float32BufferAttribute(I, 1)); landG.setAttribute("aSz", new THREE.Float32BufferAttribute(Z, 1)); landG.setIndex(X);
  const landM = paint(tex, { flat: 0.17, stroke: 0.15, bump: 1, rough: 0.85, vertex: false, extra: { uniforms: { uTerr: { value: tt }, uPx: uni.uPx }, vhead: "attribute float aId; attribute float aSz; uniform float uPx; uniform sampler2D uTerr; varying vec3 vNew; varying vec4 vOld; varying vec4 vFrom;", vmain: "{ int i=int(aId+.5); vec4 a=texelFetch(uTerr,ivec2(i,0),0); vNew=a.rgb; transformed.y+=a.w; if(aSz<uPx*4.) transformed.y=-9.; vOld=texelFetch(uTerr,ivec2(i,1),0); vFrom=texelFetch(uTerr,ivec2(i,2),0); }",
    head: "varying vec3 vNew; varying vec4 vOld; varying vec4 vFrom;", color: "float fr=vOld.a*vFrom.z, fd=length(vWp.xz-vFrom.xy)+gr*1.5; float on=vOld.a>.999?1.:1.-smoothstep(fr-.5,fr,fd); diffuseColor.rgb*=mix(vOld.rgb,vNew,on); if(vOld.a<=.999) diffuseColor.rgb+=vec3(1.,.8,.35)*(1.-smoothstep(0.,1.1,abs(fd-fr)))*.8;" } });
  const landMesh = new THREE.Mesh(landG, landM); landMesh.receiveShadow = true; landMesh.frustumCulled = false; scene.add(landMesh); // drawn front to back: pieces, land, then the sea only where it shows
  const under = new THREE.Mesh(landG, (() => { const m = new THREE.MeshBasicMaterial({ color: NAVY }); m.onBeforeCompile = (s) => { s.uniforms.uPx = uni.uPx; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float aSz; uniform float uPx;").replace("#include <begin_vertex>", "#include <begin_vertex>\nif(aSz<uPx*4.) transformed.y=-9.;"); }; return m; })()); under.position.y = -0.03; under.frustumCulled = false; under.renderOrder = 1; scene.add(under);
  let lakeMesh = null; try { const lakes = await (await fetch("fold/tavak.json")).json(), LP = [], LX = []; for (const l of lakes) { let r = []; for (let i = 0; i < l.length; i += 2) r.push(lonX(l[i]), latZ(l[i + 1])); r = simplify([...r, r[0], r[1]], 0.12); const v = []; for (let i = 0; i < r.length - 2; i += 2) v.push(new THREE.Vector2(r[i], r[i + 1])); if (v.length < 3 || Math.abs(area(v)) < 0.5) continue; const b = LP.length / 3; for (const p of v) LP.push(p.x, 0.016, p.y); for (const f of THREE.ShapeUtils.triangulateShape(v, [])) { const [a, q, c] = f.map((i) => v[i]), up = (q.y - a.y) * (c.x - a.x) - (q.x - a.x) * (c.y - a.y) > 0; LX.push(b + f[0], b + f[up ? 1 : 2], b + f[up ? 2 : 1]); } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(LP, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(LP.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(LP.length / 3 * 2), 2)); g.setIndex(LX); const m = new THREE.Mesh(g, paint(tex, { color: lin("#3a9fb8"), flat: 0.12, stroke: 0.3, vertex: false, rough: 0.45 })); lakeMesh = m; m.receiveShadow = true; scene.add(m); } catch { /* no lakes */ }

  // ---------- borders: rounded strips; a table says for every line what it is today
  const AW = 128, AH = Math.ceil(arcs.length / AW), atab = new Float32Array(AW * AH * 4), at2 = new THREE.DataTexture(atab, AW, AH, THREE.RGBAFormat, THREE.FloatType), CX = 90, chunks = new Map(), waters = new Map(), PROF = 4;
  const bucket = (m, x, z, make) => { const k = Math.floor(x / CX) + ":" + Math.floor(z / CX); let b = m.get(k); if (!b) m.set(k, (b = make())); return b; };
  arcs.forEach((a, k) => {
    if (a.off) return; const q = a.q, n = q.length / 2, coast = a.side.length === 1; if (n < 2) return; const closed = q[0] === q[2 * n - 2] && q[1] === q[2 * n - 1];
    const b = bucket(chunks, q[0], q[1], () => ({ P: [], N: [], D: [], A: [], X: [], Y: [] })), w = coast && bucket(waters, q[0], q[1], () => ({ P: [], D: [], X: [] })); let run = 0;
    for (let i = 0; i < n; i++) {
      const x = q[2 * i], z = q[2 * i + 1]; if (i && Math.abs(q[2 * i] - q[2 * i - 2]) < 1e-6 && Math.abs(q[2 * i + 1] - q[2 * i - 1]) < 1e-6) { /* zero step keeps the last direction */ }
      const pi = i ? i - 1 : closed ? n - 2 : 0, ni = i < n - 1 ? i + 1 : closed ? 1 : n - 1; let ax = x - q[2 * pi], az = z - q[2 * pi + 1], bx = q[2 * ni] - x, bz = q[2 * ni + 1] - z; const la = Math.hypot(ax, az), lb = Math.hypot(bx, bz); if (la < 1e-6) { ax = bx / (lb || 1); az = bz / (lb || 1); } else { ax /= la; az /= la; } if (lb < 1e-6) { bx = ax; bz = az; } else { bx /= lb; bz /= lb; }
      let tx = ax + bx, tz = az + bz; const lt = Math.hypot(tx, tz); if (lt < 1e-3) { tx = bx; tz = bz; } else { tx /= lt; tz /= lt; } const nx = -tz, nz = tx, mit = 1 / Math.max(0.6, Math.abs(nx * -az + nz * ax)); if (i) run += la;
      const cap = closed ? 0 : i === 0 ? -1 : i === n - 1 ? 1 : 0, base = b.P.length / 3;
      for (let j = 0; j <= PROF; j++) { const f = (j / PROF) * Math.PI, c = Math.cos(f), s = Math.sin(f), cx = -Math.sign(c) * Math.abs(c) ** 0.42, cy = Math.abs(s) ** 0.42; b.P.push(x, 0, z); b.N.push(nx * -c, s + 0.15, nz * -c); b.D.push(nx * cx * mit + tx * cap * 0.7, cy, nz * cx * mit + tz * cap * 0.7, cx); b.A.push(k, run); if (i && j < PROF) { const u = base - PROF - 1 + j, v = base + j; b.X.push(u, u + 1, v, v, u + 1, v + 1); if (j % 2 === 0) b.Y.push(u, u + 2, v, v, u + 2, v + 2); } }
      if (w) { const o = w.P.length / 3; w.P.push(x, 0, z, x, 0, z); w.D.push(nx * mit, nz * mit, -nx * mit, -nz * mit); if (i) w.X.push(w.last, o, w.last + 1, w.last + 1, o, o + 1); w.last = o;
        if (ax * bx + az * bz < 0.5) { const f = w.P.length / 3; w.P.push(x, 0, z); w.D.push(0, 0); for (let j = 0; j <= 6; j++) { const e = (j / 6) * 6.2832; w.P.push(x, 0, z); w.D.push(Math.sin(e), Math.cos(e)); if (j) w.X.push(f, f + j, f + j + 1); } } }
    }
  });
  const rimU = { uArc: { value: at2 }, uPx: uni.uPx, uNavy: { value: lin(NAVY) }, uGold: { value: lin("#ffc93a") }, uFoe: { value: lin("#ff6a4d") }, uT: uni.uT };
  const rimM = paint(tex, { flat: 0.17, stroke: 0.28, bump: 0.5, vertex: false, rough: 0.6, extra: { uniforms: rimU, vhead: "attribute vec4 aD; attribute vec2 aA; uniform sampler2D uArc; uniform float uPx; varying vec3 vL; varying float vRun;",
    vmain: `{ int i=int(aA.x+.5); vec4 a=texelFetch(uArc,ivec2(i%${AW},i/${AW}),0); float w,h,y; if(a.r<.5){ w=max(.07,1.05*uPx); h=.022; y=-.004; } else if(a.r<1.5){ w=max(.26,2.5*uPx); h=.14+uPx*.25; y=-.03; } else { w=max(.32,2.1*uPx); h=${(0.11 - SEA + 0.02).toFixed(2)}+uPx*.2; y=${(SEA - 0.02).toFixed(2)}; } if(a.g>.5){ w*=1.35; w=max(w,4.6*uPx); h+=.03; } { float fl=smoothstep(.05,.13,uPx); y=mix(y,a.r>1.5?.02:.012,fl); h=mix(h,a.g>.5?.05:.02,fl); } y+=a.b; if(a.r>1.5) w*=smoothstep(7.,14.,a.a/uPx); transformed=vec3(position.x+aD.x*w*.5,y+aD.y*h,position.z+aD.z*w*.5); vL=vec3(a.r,a.g,aD.w); vRun=aA.y; vNormal=normalize(mix(vNormal,normalMatrix*vec3(0.,1.,0.),smoothstep(.035,.11,uPx))); }`,
    head: "varying vec3 vL; varying float vRun; uniform vec3 uNavy,uGold,uFoe; uniform float uPx,uT;", color: "{ vec3 bc=uNavy; float mid=1.-smoothstep(.46,.62,abs(vL.z)); if(vL.y>2.5) bc=mix(bc,mix(uGold,vec3(1.,.97,.8),.5+.5*sin(uT*5.)),mid); else if(vL.y>1.5) bc=mix(bc,uFoe,mid*step(.38,fract(vRun/max(1.6,uPx*16.)-uT*.35))); else if(vL.y>.5) bc=mix(bc,uGold,mid); diffuseColor.rgb*=bc; if(vL.x<.5&&vL.y<.5) diffuseColor.a*=.3; }" } });
  rimM.transparent = true; rimM.side = THREE.DoubleSide; const bufG = (o, set) => { const g = new THREE.BufferGeometry(); for (const [n, a, k] of set) g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); g.setIndex(o.X); g.computeBoundingSphere(); g.boundingSphere.radius += 12; return g; };
  const rims = []; for (const c of chunks.values()) { const m = new THREE.Mesh(bufG(c, [["position", c.P, 3], ["normal", c.N, 3], ["aD", c.D, 4], ["aA", c.A, 2], ["uv", new Float32Array(c.A.length), 2]]), rimM); m.receiveShadow = true; m.renderOrder = 1; m.fine = m.geometry.index; m.rough = new THREE.Uint32BufferAttribute(c.Y, 1); rims.push(m); scene.add(m); }

  // ---------- sea, shallow bands, the frame of the board, the sky around it
  const layer = (m, order, y) => { m.renderOrder = order; m.material.depthFunc = THREE.LessDepth; m.position.y = y; // nearest layer first, so nothing is painted twice
    m.receiveShadow = true; scene.add(m); return m; };
  { const g = new THREE.PlaneGeometry(BOARD.x1 - BOARD.x0, BOARD.z1 - BOARD.z0); g.rotateX(-Math.PI / 2); g.translate((BOARD.x0 + BOARD.x1) / 2, 0, (BOARD.z0 + BOARD.z1) / 2);
    layer(new THREE.Mesh(g, paint(tex, { color: lin("#1c528f"), flat: 0.1, stroke: 0.4, bump: 4, vertex: false, rough: 0.42, extra: { uniforms: uni, head: "uniform float uT;", color: "float wv=texture2D(uGrain,vec2(vWp.z*.09+uT*.006,vWp.x*.05)).r+texture2D(uGrain,vec2(vWp.z*.05-uT*.004,vWp.x*.03+.4)).r-1.; diffuseColor.rgb*=1.+wv*.45;" } })), 5, SEA);
    [["#35a3b4", 1.2, 5.5], ["#83d3cf", 0.66, 2.8]].forEach(([c, w, p], i) => { const m = paint(tex, { color: lin(c), flat: 0.12, stroke: 0.28, bump: 1, vertex: false, rough: 0.5, extra: { uniforms: { ...uni, uW: { value: new THREE.Vector2(w, p) }, uSea: { value: lin("#1c528f") } }, head: "uniform float uPx; uniform vec3 uSea;", color: "diffuseColor.rgb=mix(diffuseColor.rgb,uSea,.7*smoothstep(.2,.8,uPx));", normal: "normal*=faceDirection;", vhead: "attribute vec2 aW; uniform vec2 uW; uniform float uPx;", vmain: "transformed.xz+=aW*max(uW.x,uW.y*uPx);" } }); m.side = THREE.DoubleSide; for (const b of waters.values()) { const g = b.G ||= bufG(b, [["position", b.P, 3], ["normal", b.P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3], ["aW", b.D, 2], ["uv", new Float32Array(b.P.length / 3 * 2), 2]]); layer(new THREE.Mesh(g, m), 4 - i, SEA + 0.02 * (i + 1)); } }); }
  { const nav = paint(tex, { color: lin("#141d40"), flat: 0.05, vertex: false }), gold = paint(tex, { color: lin("#e9b440"), flat: 0.1, vertex: false }), box = (x0, x1, z0, z1, y, h, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, h, z1 - z0), m); b.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); b.receiveShadow = true; scene.add(b); }, B = BOARD, F = 16;
    for (const [w0, w1, h, m] of [[0, F, 3, nav], [F * 0.42, F * 0.54, 3.5, gold], [0, 0.9, 3.5, gold]]) { box(B.x0 - w1, B.x1 + w1, B.z0 - w1, B.z0 - w0, 0, h, m); box(B.x0 - w1, B.x1 + w1, B.z1 + w0, B.z1 + w1, 0, h, m); box(B.x0 - w1, B.x0 - w0, B.z0 - w0, B.z1 + w0, 0, h, m); box(B.x1 + w0, B.x1 + w1, B.z0 - w0, B.z1 + w0, 0, h, m); } }
  const skyU = { uN: { value: 0 }, uH: { value: 1 } }, sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: skyU, vertexShader: "varying vec3 p; void main(){ p=position; vec4 q=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=vec4(q.xy,q.w*.99999,q.w); }",
    fragmentShader: "varying vec3 p; uniform float uN; float hs(vec3 q){ return fract(sin(dot(q,vec3(12.9898,78.233,37.7)))*43758.5453); } void main(){ vec3 d=normalize(p); float w=1.-smoothstep(-.62,.25,d.x); vec3 c=mix(vec3(.62,.80,.96),vec3(1.,.86,.55),w); c=mix(c,vec3(.30,.56,.88),smoothstep(0.,.45,d.y)); vec3 n=vec3(.018,.028,.075)+vec3(.02,.05,.10)*smoothstep(-1.,.2,d.y); vec3 g=floor(d*170.); float s=step(.9975,hs(g))*smoothstep(.5,.1,length(fract(d*170.)-.5)); n+=s*vec3(.9,.95,1.); gl_FragColor=vec4(mix(c,n,uN),1.); }" })); sky.frustumCulled = false; sky.renderOrder = 9; scene.add(sky);
  onProgress(0.7); await breathe();

  // ---------- country names, cut into the land
  const glyph = new Map(), FONT = '800 92px "Exo 2", "Noto Sans CJK SC", "PingFang SC", "Microsoft YaHei", sans-serif'; let nameMesh = null, glyphT, GS = 1024;
  { const c = document.createElement("canvas"); const all = [...new Set(map.countries.map((k) => k.n.toUpperCase()).join(""))]; GS = all.length > 88 ? 2048 : 1024; c.width = c.height = GS; const x = c.getContext("2d"), cols = Math.floor(GS / 93); await document.fonts.load(FONT, "AÁŐŰ").catch(() => {}); x.font = FONT; x.textAlign = "center"; x.fillStyle = "#fff"; let i = 0; for (const ch of all) { const cx = (i % cols) * 93 + 46, cy = Math.floor(i / cols) * 128 + 100; x.fillText(ch, cx, cy); glyph.set(ch, { u: cx - 46, v: cy - 100, w: x.measureText(ch).width / 92 }); i++; } glyphT = new THREE.CanvasTexture(c); glyphT.anisotropy = 8; }
  const nameM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uG: { value: glyphT }, uPx: uni.uPx }, vertexShader: "attribute float aS; uniform float uPx; varying vec2 v; varying float a; void main(){ v=uv; float p=aS/uPx; a=smoothstep(13.,17.,p)*(1.-smoothstep(130.,230.,p)*.75); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }", fragmentShader: "uniform sampler2D uG; varying vec2 v; varying float a; void main(){ float t=texture2D(uG,v).a, l=texture2D(uG,v+vec2(0.,.0035)).a*(1.-t); gl_FragColor=vec4(mix(vec3(1.),vec3(.03,.05,.13),t/(t+l+1e-4)),(t*.66+l*.5)*a); }" });
  function names(owner) {
    const by = new Map(), NP = [], U = [], S = [], NX = []; T.forEach((t, i) => { const o = owner(i); if (!by.has(o)) by.set(o, []); by.get(o).push(i); });
    for (const [o, list] of by) {
      const start = list.find((i) => T[i].cap && T[i].o === o) ?? list.reduce((a, b) => (T[b].area > T[a].area ? b : a)), home = new Set([start]), queue = [start]; for (const i of queue) for (const n of T[i].l) if (!home.has(n) && owner(n) === o) { home.add(n); queue.push(n); }
      const pt = [...home].map((i) => ({ x: (T[i].b[0] + T[i].b[2]) / 2 * K, z: (T[i].b[1] + T[i].b[3]) / 2 * K, w: Math.sqrt(T[i].area + 0.01), r: Math.sqrt(T[i].area) / 2 })), sw = pt.reduce((s, p) => s + p.w, 0), mx = pt.reduce((s, p) => s + p.x * p.w, 0) / sw, mz = pt.reduce((s, p) => s + p.z * p.w, 0) / sw;
      let xx = 0, zz = 0, xz = 0; for (const p of pt) { const x = p.x - mx, z = p.z - mz; xx += p.w * (x * x + p.r * p.r * 0.4); zz += p.w * (z * z + p.r * p.r * 0.4); xz += p.w * x * z; }
      const an = clamp(0.5 * Math.atan2(2 * xz, xx - zz), -0.6, 0.6) * Math.min(1, (Math.abs(xx - zz) / (xx + zz + 1e-6)) * 2), ux = Math.cos(an), uz = Math.sin(an); let len = 0, thick = 0; for (const p of pt) { const x = p.x - mx, z = p.z - mz; len = Math.max(len, Math.abs(x * ux + z * uz) + p.r); thick += (p.w * (Math.abs(-x * uz + z * ux) + p.r)) / sw; }
      const s = map.countries[o].n.toUpperCase(), tw = [...s].reduce((a, c) => a + glyph.get(c).w + 0.05, 0); let size = Math.min((len * 1.5) / tw, thick * 0.62, 17), bx = mx, bz = mz;
      const good = (cx, cz, h) => { let ok = 0; for (let i = 0; i <= 12; i++) for (const e of [-0.36, 0.36]) { const f = (i / 12 - 0.5) * tw * h; const t = at(cx + f * ux - e * h * uz, cz + f * uz + e * h * ux); if (t >= 0 && owner(t) === o) ok++; } return ok / 26; };
      for (let n = 0, done = false; n < 9 && !done; n++, size *= done ? 1 : 0.86) { let top = 0; for (const dx of [0, -0.8, 0.8, -1.6, 1.6]) for (const dz of [0, 0.7, -0.7, 1.4, -1.4]) { const q = good(mx + dx * size, mz + dz * size, size) - (Math.abs(dx) + Math.abs(dz)) * 0.004; if (q > top) { top = q; bx = mx + dx * size; bz = mz + dz * size; } } if (top > 0.93) { done = true; break; } }
      let f = -(tw * size) / 2; for (const ch of s) { const g = glyph.get(ch), m = f + (g.w * size) / 2; f += (g.w + 0.05) * size; if (ch === " ") continue; const b = NP.length / 3, hw = (46 / 92) * size; for (const [a, e, u, v] of [[-hw, 0.72 * size, 0, 127], [hw, 0.72 * size, 92, 127], [hw, -0.66 * size, 92, 0], [-hw, -0.66 * size, 0, 0]]) { NP.push(bx + (m + a) * ux - e * uz, 0.1, bz + (m + a) * uz + e * ux); U.push((g.u + u) / GS, 1 - (g.v + v) / GS); S.push(size); } NX.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    }
    if (nameMesh) { scene.remove(nameMesh); nameMesh.geometry.dispose(); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(NP, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); g.setAttribute("aS", new THREE.Float32BufferAttribute(S, 1)); g.setIndex(NX); nameMesh = new THREE.Mesh(g, nameM); nameMesh.frustumCulled = false; nameMesh.renderOrder = 2; scene.add(nameMesh);
  }

  // ---------- pieces, drawn many at once
  const pieces = await loadPieces("modell/keszlet.bin"); onProgress(0.92); await breathe();
  const fixM = paint(tex, {}), natM = paint(tex, {}), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), V2 = new THREE.Vector3(), COL = new THREE.Color();
  const blobT = (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d"), q = x.createRadialGradient(32, 32, 9, 32, 32, 32); q.addColorStop(0, "rgba(14,26,24,.55)"); q.addColorStop(0.6, "rgba(14,26,24,.25)"); q.addColorStop(1, "rgba(14,26,24,0)"); x.fillStyle = q; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const BLOB = { repter: 1.2, ceg: 0.95, kamion: 0.8, fa: 0.55, lombos: 0.55, palma: 0.45, bokor: 0.5, szikla: 0.62, hegy: 1.7, fovaros: 3.1, varos: 1.5, falu: 1, erod: 1.3, eromu: 1.25, farm: 1.25, gyar: 1.2, banya: 1.25, labor: 1.15, piac: 1.1, szelmalom: 0.8, katona: 0.6, tank: 1.08 };
  const FW = 96, FH = 64, FN = 16, flagC = document.createElement("canvas"); flagC.width = FW; flagC.height = FH; const FR = Math.ceil(map.countries.length / FN), flagD = new Uint8Array(FW * FN * FH * FR * 4).fill(232); const flagX = flagC.getContext("2d", { willReadFrequently: true });
  // plain bytes: uploading a canvas stops the game for half a second
  const flagT = new THREE.DataTexture(flagD, FW * FN, FH * FR); flagT.colorSpace = THREE.SRGBColorSpace; flagT.magFilter = THREE.LinearFilter; flagT.minFilter = THREE.LinearMipmapLinearFilter; flagT.generateMipmaps = true; flagT.anisotropy = 4; flagT.needsUpdate = true; const asked = new Set(); let flagDirty = false, flagNext = 0, onFlag = () => {}; const CLOTH = /^(zaszlo|kiszaszlo)(_|$)/;
  const cloth = (g) => { g.computeBoundingBox(); const b = g.boundingBox; return paint(tex, { stroke: 0.12, extra: { uniforms: { uFlags: { value: flagT }, uBox: { value: new THREE.Vector4(b.min.x, b.min.y, b.max.x - b.min.x, b.max.y - b.min.y) } }, vhead: "attribute float aFlag; uniform vec4 uBox; varying vec2 vF;", vmain: `{ vec2 q=clamp((position.xy-uBox.xy)/uBox.zw,.02,.98); vF=vec2((mod(aFlag+.5,${FN}.)-.5+q.x)/${FN}.,(floor((aFlag+.5)/${FN}.)+1.-q.y)/${FR.toFixed(1)}); }`, head: "uniform sampler2D uFlags; varying vec2 vF;", color: "diffuseColor.rgb*=texture2D(uFlags,vF).rgb;" } }); };
  const send = (a, n) => { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }; // only the used part goes to the graphics chip
  function stock() {
    const all = new Map(), make = (n) => { const big = 3200, cap = /^(fa|lombos|palma|bokor|szikla|hegy)_[kt]$/.test(n) ? big : /_[kt]$/.test(n) ? 420 : 90; const l = pieces[n].map((p) => { const fl = p.nation && CLOTH.test(n), g = fl ? p.g.clone() : p.g, m = new THREE.InstancedMesh(g, fl ? cloth(p.g) : p.nation ? natM : fixM, cap); if (fl) { m.flags = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1); g.setAttribute("aFlag", m.flags); } if (p.nation) for (let i = 0; i < (fl ? cap : 1); i++) m.setColorAt(i, COL.set(1, 1, 1)); m.count = 0; m.castShadow = m.receiveShadow = true; m.renderOrder = -1; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); return m; }); l.cap = cap; l.n = 0; all.set(n, l); return l; };
    const blobs = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blobT, transparent: true, depthWrite: false }), 7000); blobs.frustumCulled = false; blobs.renderOrder = 3; blobs.count = 0; scene.add(blobs); let nb = 0;
    return { start() { for (const l of all.values()) l.n = 0; nb = 0; },
      put(name, x, y, z, s, ry = 0, col = null, rx = 0, rz = 0, owner = -1) { const far3 = Math.hypot(x - cam.position.x, z - cam.position.z) / (s > 0.7 ? 1.4 : 1), n = far3 > (phone ? 20 : 28) && pieces[name + "_t"] ? name + "_t" : (lod || far3 > 13) && pieces[name + "_k"] ? name + "_k" : name, l = all.get(n) || make(n); if (l.n >= l.cap) return; M4.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, "YXZ")), V2.setScalar(s)); for (const m of l) { m.setMatrixAt(l.n, M4); if (m.flags) { m.flags.setX(l.n, Math.max(0, owner)); if (owner >= 0 && !asked.has(owner)) { asked.add(owner); onFlag(owner); } } else if (m.instanceColor && col) m.setColorAt(l.n, col); } l.n++;
        const b = BLOB[name]; if (b && nb < 7000 && y > -0.05) { M4.compose(V.set(x, y + 0.008, z), Q.identity(), V2.set(b * s, 1, b * s)); blobs.setMatrixAt(nb++, M4); } },
      end() { for (const l of all.values()) for (const m of l) { m.count = l.n; m.visible = l.n > 0; if (!l.n) continue; send(m.instanceMatrix, l.n); if (m.flags) send(m.flags, l.n); if (m.instanceColor) send(m.instanceColor, l.n); } blobs.count = nb; blobs.visible = nb > 0; if (nb) send(blobs.instanceMatrix, nb); } };
  }
  let lod = true, lifted = -1; const still = stock(), live = stock(); let towns = { fort: () => 0, b: () => null, col: () => [1, 1, 1], own: () => 0 }, stale = true, seen = null; const mills = [];
  const vis = (x, z, m = 1.2) => { V.set(x, 0, z).project(cam); return V.z < 1 && Math.abs(V.x) < m && Math.abs(V.y) < m && Math.hypot(x - cam.position.x, z - cam.position.z) < far(); }, far = () => Math.max(view.d * 4.5, 60);
  const grow = () => clamp(1 + (view.d - 45) / 200, 1, 1.35), SITE = ["farm", "eromu", "banya", "gyar", "labor", "piac"];
  function setTable() {
    const d = view.d; if (!stale && seen && Math.hypot(seen.x - view.x, seen.z - view.z) < d * 0.06 && Math.abs(seen.d / d - 1) < 0.06 && (seen.d > 78) === (d > 78) && seen.yaw === view.yaw) return; seen = { ...view }; stale = false; still.start(); mills.length = 0; const g = grow();
    if (d < 330) T.forEach((t, i) => {
      const p = spots[i]; if (!vis(p.x, p.z, d < 60 ? 1.6 : 1.2)) return; const c = COL2.setRGB(...towns.col(i)); const cap = t.cap, up = i === lifted ? 0.09 : 0, s = p.s * (cap ? g : Math.min(g, 1.3));
      if (d > 78) { if (cap ? d < 330 : d < 190 && !t.tiny) { const q = cap ? clamp(px * 7, 0.55, 2.6) : clamp(px * 3.4, 0.3, 0.8); still.put(cap ? "fokorong" : "korong", p.x, up, p.z, t.tiny ? q * 0.6 : q, 0, c); } }
      else if (cap) { still.put("fovaros", p.x, up, p.z, s, 0, c); still.put("zaszlorud", p.x + 1.02 * s, up + 0.2 * s, p.z - 0.2 * s, s); still.put("zaszlo", p.x + 1.02 * s, up + 0.2 * s, p.z - 0.2 * s, s, 0.06, c, 0, 0, towns.own(i)); }
      else still.put(t.pop > 1500 ? "varos" : "falu", p.x, up, p.z, s, noise(i, 3) * 0.8 - 0.4);
      const f = towns.fort(i); if (f && d < 78) { const r = (cap ? 2.5 : t.pop > 1500 ? 1.45 : 1) * s, fs = p.p * (0.42 + f * 0.09) * Math.min(g, 1.3), fx = p.x + r * 0.95, fz = p.z - r * 0.75; still.put("erod", fx, up, fz, fs, 0.4); }
      if (d < 78) { const b = towns.b(i); let k = 0; if (b) for (let q = 0; q < 6; q++) if (b[q]) { const w = p.sites[k++]; if (!w) break; const ss = w.s * (0.72 + b[q] * 0.07); still.put(SITE[q], w.x, up, w.z, ss, noise(i, 40 + q) * 0.7 - 0.35, c); if (q === 0 && b[0] > 1 && d < 70) { still.put("szelmalom", w.x - 1.15 * ss, up, w.z - 0.75 * ss, ss * 0.85, 0.2); mills.push([w.x - 1.15 * ss + 0.1 * ss, up + 1.0 * ss, w.z - 0.75 * ss + 0.44 * ss * 0.85, ss * 0.85]); } } }
      if (d < 78 && towns.firm) { const n = towns.firm(i), b = towns.b(i); let k = b ? b.filter((q) => q).length : 0; for (let q = 0; q < n; q++) { const w = p.sites[k++]; if (!w) break; still.put("ceg", w.x, up, w.z, w.s * 0.95, noise(i, 60 + q) * 0.5 - 0.25, c); } }
      if (d < 135 && towns.port) { const l = towns.port(i), h = l && trade.dock(i); if (h) still.put("kikoto", h.land[0], up, h.land[1], p.p * (0.85 + l * 0.12) * Math.min(g, 1.3), h.face, c); if (d < 78 && towns.air(i)) { const [x, z, w] = airAt(i); still.put("repter", x, up, z, w * 0.95, 0, c); } }
      if (d < 135) for (const n of p.nature) if (d < 78 || n.kind === "hegy") still.put(n.kind, n.x, up, n.z, n.s, n.r);
    });
    still.end();
  }
  const COL2 = new THREE.Color();

  // ---------- the Commander
  const boss = { x: 0, z: 0, y: 0, face: 0, stepping: 0, s: 0.84, g: new THREE.Group(), boat: new THREE.Group(), show: false }; const ownM = paint(tex, { color: lin("#4fa53e") });
  for (const p of pieces.parancsnok) { const m = new THREE.Mesh(p.g, p.nation ? ownM : fixM); m.castShadow = m.receiveShadow = true; boss.g.add(m); } for (const p of pieces.hajo) { const m = new THREE.Mesh(p.g, fixM); m.castShadow = true; m.scale.setScalar(1.5); boss.boat.add(m); } boss.g.visible = boss.boat.visible = false; scene.add(boss.g, boss.boat);
  function walk(dx, dz, dt) { // direction in screen terms, 0..1
    const l = Math.hypot(dx, dz); if (l < 0.08) { boss.going = 0; return; } const a = Math.atan2(dx, dz) + view.yaw, sp = 6.5 * boss.s * Math.min(1, l) * (at(boss.x, boss.z) < 0 ? 1.7 : 1); boss.x = clamp(boss.x + Math.sin(a) * sp * dt, BOARD.x0 + 2, BOARD.x1 - 2); boss.z = clamp(boss.z + Math.cos(a) * sp * dt, BOARD.z0 + 2, BOARD.z1 - 2); boss.want = a; boss.going = Math.min(1, l);
  }
  function drawBoss(dt) {
    boss.g.visible = boss.show && view.d < 120; if (!boss.g.visible) { boss.boat.visible = false; return; }
    const t = at(boss.x, boss.z), sea = t < 0, k = Math.min(1, dt * 5); boss.s += ((sea ? 0.6 : clamp(spots[t].p * 1.0, 0.36, 0.84)) - boss.s) * k; if (boss.want !== undefined) { let d = ((boss.want - boss.face + 9.42478) % 6.28319) - 3.14159; boss.face += d * Math.min(1, dt * 10); }
    boss.stepping += dt * 11 * (boss.going || 0); const hop = sea ? 0 : Math.abs(Math.sin(boss.stepping)) * 0.12 * (boss.going || 0) * boss.s, base = sea ? SEA + 0.12 : 0; boss.y += (base - boss.y) * Math.min(1, dt * 12); const g = boss.s * clamp(view.d / 34, 1, 1.3);
    boss.g.position.set(boss.x, boss.y + hop + (sea ? 0.12 * g : 0), boss.z); boss.g.rotation.set((boss.going || 0) * 0.08, boss.face, sea ? 0 : Math.sin(boss.stepping) * 0.06 * (boss.going || 0), "YXZ"); boss.g.scale.set(g, g * (1 + Math.sin(time * 2) * 0.006), g); boss.boat.visible = sea; boss.boat.position.set(boss.x, SEA - 0.02 + Math.sin(time * 1.6) * 0.02, boss.z); boss.boat.rotation.y = boss.face; boss.boat.scale.setScalar(g);
  }

  // ---------- cargo ships and lorries of the trade contracts
  const trade = createTrade({ grid: { id, GW, GH, CELL, GX, GZ }, at, spots, noise }), tc = new THREE.Color();

  // ---------- fleets, airfields, raids
  let forces = { fleets: [], wings: [] };
  const fleetAt = (f) => { if (f.to >= 0) { const w = trade.sail(f.at, f.to, f.f); if (w) return w; } const d = trade.dock(f.at), p = d ? d.sea : [spots[f.at].x, spots[f.at].z], k = f.slot ? (f.slot % 2 ? 1 : -1) * Math.ceil(f.slot / 2) : 0, s = shipSize(); return [p[0] + k * 1.9 * s, p[1] + Math.abs(k) * 0.7 * s, 0.9 + (f.slot % 2) * 2.4]; };
  const shipSize = () => clamp(view.d / 50, 0.68, 2.6);
  const siteAt = (i, k) => { const p = spots[i], w = p.sites[k]; return w ? [w.x, w.z, w.s] : [p.x - 1.5 * p.s, p.z + 1.6 * p.s, p.p * 0.6]; };
  const airAt = (i) => { const b = towns.b(i); return siteAt(i, (b ? b.filter((q) => q).length : 0) + (towns.firm ? towns.firm(i) : 0)); };
  function drawForces(dt, run) {
    const d = view.d, ss = shipSize(); if (d > 210) return;
    for (const f of forces.fleets) { const [x, z, ry] = fleetAt(f); if (!vis(x, z)) continue; tc.setRGB(...f.col); const c = Math.cos(ry), sn = Math.sin(ry), set = f.n < 3.5 ? [[0, 0]] : f.n < 7.5 ? [[-0.45, 0.3], [0.5, -0.5]] : [[0, 0.9], [-0.85, -0.5], [0.85, -0.7]]; for (const [ax, az] of set) { const wx = x + (ax * c + az * sn) * ss, wz = z + (-ax * sn + az * c) * ss; live.put("hadihajo", wx, SEA - 0.02 + Math.sin(time * 1.3 + wx) * 0.02, wz, ss, ry, tc, Math.sin(time * 1.1 + wz) * 0.03); } if (f.fight && run && Math.random() < dt * 4) blasts.push({ x: x + (Math.random() - 0.5) * 2 * ss, z: z + (Math.random() - 0.5) * 1.6 * ss, y: 0.4 * ss, t: 0, s: ss * (0.4 + Math.random() * 0.4), star: Math.random() < 0.5, r: Math.random() * 6 }); }
    if (run) flying += dt; const ps = clamp(d / 48, 0.8, 3) * 0.62;
    forces.wings.forEach((w, i) => {
      const [ax, az, as] = airAt(w.at); tc.setRGB(...w.col);
      if (w.on < 0) { if (d < 78 && vis(ax, az)) { if (w.f >= 0.5) live.put("vadasz", ax + 0.32 * as, 0.02, az + 0.45 * as, as * 0.42, 0, tc); if (w.b >= 0.5) live.put("bombazo", ax + 0.32 * as, 0.02, az - 0.35 * as, as * 0.42, 0, tc); } return; }
      const [bx, , ] = spot(w.on), bz = spot(w.on)[1], L = Math.max(1, Math.hypot(bx - ax, bz - az)), ux = (bx - ax) / L, uz = (bz - az) / L, lap = 2 * L + 7, half = lap / 2, u = (flying * 5.2 + i * 9) % lap, out = u < half, q = out ? u : lap - u, along2 = Math.min(L, (q / half) * L * 1.12), side = Math.sin((u / lap) * Math.PI * 2) * Math.min(2.2, L * 0.22), x = ax + ux * along2 + uz * side, z = az + uz * along2 - ux * side, y = Math.min(1, (q / half) * 5) * (1.5 + d * 0.016), ry = Math.atan2(ux, uz) + (out ? 0 : Math.PI);
      if (vis(x, z)) { const c = Math.cos(ry), sn = Math.sin(ry), put = (n, dx, dz) => live.put(n, x + (dx * c + dz * sn) * ps, y, z + (-dx * sn + dz * c) * ps, ps, ry, tc, 0, Math.sin(time * 2 + dx) * 0.06); const nb = Math.min(3, Math.ceil(w.b / 2)); for (let k = 0; k < nb; k++) put("bombazo", (k - (nb - 1) / 2) * 2.6, -Math.abs(k - (nb - 1) / 2) * 1.2); const nf = Math.min(2, Math.ceil(w.f / 3)); for (let k = 0; k < nf; k++) put("vadasz", (k ? 1 : -1) * 2.4, 2); }
      if (run && d < 130 && Math.abs(u - half) < 1.6 && Math.random() < dt * 14) blasts.push({ x: bx + (Math.random() - 0.5) * 2 * ps, z: bz + (Math.random() - 0.5) * 1.4 * ps, y: 0.25, t: 0, s: ps * (0.5 + Math.random() * 0.5), star: Math.random() < 0.4, r: Math.random() * 6 });
    });
  }
  let flying = 0;

  // ---------- armies, battles
  const spot = (t, slot = 0) => { const p = spots[t], a = p.army, k = slot ? (slot % 2 ? 1 : -1) * 1.9 * Math.ceil(slot / 2) * p.p : 0; return [a.x + k, a.z + (slot ? 0.5 * p.p : 0), p.p, a.over ? 0.1 : 0]; };
  /** Place on the way from one territory to the next. */
  const along = (a, b, f) => { const p = spot(a), q = spot(b); return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, p[2] + (q[2] - p[2]) * f]; };
  const uc = new THREE.Color(), blasts = [];
  function drawUnits(units, fights, dt, run) {
    live.start(); const d = view.d, g = grow();
    if (d < 78) for (const u of units) {
      const go = u.to >= 0; let x, z, s, y = 0, ry = u.face; if (go) { [x, z, s] = along(u.at, u.to, u.f); const p = spot(u.at), q = spot(u.to); ry = Math.atan2(q[0] - p[0], q[1] - p[1]); } else { [x, z, s, y] = spot(u.at, u.slot); if (u.at === lifted) y += 0.09; } if (!vis(x, z)) continue; s *= g;
      const sea = go && at(x, z) < 0; uc.setRGB(...u.col); const hop = go && run && !sea ? Math.abs(Math.sin(time * 7 + u.at)) * 0.2 * s : 0, lean = u.fight ? Math.sin(time * 9 + u.o) * 0.14 : 0; if (sea) y = SEA + 0.08;
      const set = u.n <= 5 ? [["katona", 0, 0]] : u.n <= 20 ? [["katona", -0.5, 0.35], ["tank", 0.55, -0.1]] : [["tank", -0.75, 0], ["tank", 0.85, -0.25], ["katona", 0.05, 0.75]];
      const c = Math.cos(ry), sn = Math.sin(ry); for (const [n, ax, az] of set) { const wx = x + (ax * c + az * sn) * s, wz = z + (-ax * sn + az * c) * s, ss = s * (n === "tank" ? 0.8 : 0.9); if (sea) live.put("hajo", wx, SEA - 0.02 + Math.sin(time * 1.6 + wx) * 0.02, wz, ss * (n === "tank" ? 1.35 : 1), ry + Math.PI * 0); live.put(n, wx, y + hop * (n === "tank" ? 0.4 : 1) + (sea ? 0.1 : 0), wz, ss * (sea ? 0.8 : 1), ry, uc, lean); }
      if (u.n > 20) live.put("kiszaszlo", x + (0.42 * c + 0.7 * sn) * s, y + hop, z + (-0.42 * sn + 0.7 * c) * s, s, 0, uc, 0, 0, u.o);
    }
    for (const f of fights) { if (d > 220) break; const [x, z, s] = spot(f.t); f.k = f.k ?? 0; if (run && Math.random() < dt * 5) blasts.push({ x: x + (Math.random() - 0.5) * 2.6 * s, z: z + (Math.random() - 0.5) * 1.2 * s, y: 0.4 * s, t: 0, s: s * g * (0.35 + Math.random() * 0.4), star: Math.random() < 0.45, r: Math.random() * 6 }); }
    for (let i = blasts.length - 1; i >= 0; i--) { const b = blasts[i]; b.t += dt / (b.star ? 0.7 : 1.1); if (b.t >= 1) { blasts.splice(i, 1); continue; } const e = Math.sin(Math.PI * Math.min(1, b.t * 1.05)) ; if (b.star) live.put("csillag", b.x, b.y + b.t * 1.6 * b.s, b.z + 0.1, b.s * 1.1 * e, 0, null, 0, b.r + b.t * 3); else live.put("fust", b.x + b.t * 0.3, b.y + b.t * 1.1 * b.s, b.z, b.s * 1.5 * e, b.r); }
    drawForces(dt, run);
    trade.draw(dt, run, d, vis, (n, x, y, z, s, ry, col) => live.put(n, x, y, z, s, ry, tc.setRGB(...col)), SEA - 0.02, time);
    for (const [x, y, z, s] of mills) live.put("vitorla", x, y, z, s, 0.2, null, 0, -time * 0.6);
    live.end();
  }
  const blast = (t) => { const [x, z, s] = spot(t); for (let i = 0; i < 9; i++) blasts.push({ x: x + (Math.random() - 0.5) * 2.5 * s, z: z + (Math.random() - 0.5) * 2 * s, y: 0.3 * s, t: -Math.random() * 0.25 + 0.01, s: s * (0.4 + Math.random() * 0.5), star: i % 2 === 0, r: Math.random() * 6 }); };

  // ---------- colours and lines
  const pending = new Map();
  function colors(fn) { for (let i = 0; i < N; i++) { const c = fn(i), a = i * 4, o = (N + i) * 4; if (table[a] === Math.fround(c[0]) && table[a + 1] === Math.fround(c[1]) && table[a + 2] === Math.fround(c[2])) continue; const from = pending.get(i); if (from !== undefined) { table[o] = table[a]; table[o + 1] = table[a + 1]; table[o + 2] = table[a + 2]; table[o + 3] = 0; const p = spots[from] || spots[i], f = (2 * N + i) * 4; table[f] = p.x; table[f + 1] = p.z; let reach = 4; for (const r of polys[i]) for (const v of r) reach = Math.max(reach, Math.hypot(v.x - p.x, v.y - p.z)); table[f + 2] = reach + 2; run.add(i); } table[a] = c[0]; table[a + 1] = c[1]; table[a + 2] = c[2]; } pending.clear(); tt.needsUpdate = true; stale = true; }
  const run = new Set(), take = (t, from) => pending.set(t, from);
  /** kind(a, b): 0 region, 1 country; style 0 none, 1 mine, 2 enemy, 3 chosen. b is -1 at the sea. */
  function lines(fn) { arcs.forEach((a, k) => { const [kind, style] = fn(a.side[0], a.side.length > 1 ? a.side[1] : -1); atab[k * 4] = a.side.length > 1 ? kind : 2; atab[k * 4 + 1] = style; atab[k * 4 + 3] = a.size; }); at2.needsUpdate = true; }
  const arcsOf = T.map(() => []); arcs.forEach((a, k) => { for (const t of a.side) arcsOf[t]?.push(k); });
  function lift(t) { if (lifted === t) return; for (const [i, v] of [[lifted, 0], [t, 0.09]]) if (i >= 0) for (const k of arcsOf[i]) atab[k * 4 + 2] = v; at2.needsUpdate = true; lifted = t; stale = true; }
  function animate(dt) {
    let ch = false; for (const i of run) { const o = (N + i) * 4 + 3; table[o] = Math.min(1, table[o] + dt / 0.9); if (table[o] >= 1) run.delete(i); ch = true; }
    for (let i = 0; i < N; i++) { const a = i * 4 + 3, w = i === lifted ? 0.09 : 0; if (table[a] !== w) { const n = table[a] + (w - table[a]) * Math.min(1, dt * 14); table[a] = Math.abs(n - w) < 0.002 ? w : n; ch = true; } } if (ch) tt.needsUpdate = true;
  }

  // ---------- camera
  const pitch = (d) => { const K2 = [[6, 0.27], [14, 0.34], [30, 0.56], [70, 0.86], [180, 1.08], [700, 1.25], [3000, 1.32]]; for (let i = 1; i < K2.length; i++) if (d <= K2[i][0]) { const f = Math.log(d / K2[i - 1][0]) / Math.log(K2[i][0] / K2[i - 1][0]); return K2[i - 1][1] + (K2[i][1] - K2[i - 1][1]) * clamp(f, 0, 1); } return 1.32; };
  const ray = new THREE.Raycaster(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), ndc = new THREE.Vector2();
  const SR = new THREE.Vector3(0, 1, 0).cross(sunDir).normalize(), SU = new THREE.Vector3().crossVectors(sunDir, SR);
  let tickS = 0; sun.shadow.autoUpdate = false;
  function place() {
    view.d = clamp(view.d, 7, maxD); const h = Math.tan((cam.fov / 2) * Math.PI / 180) * view.d, mx = Math.max(0, (BOARD.x1 - BOARD.x0) / 2 + 10 - h * cam.aspect * 0.9), mz = Math.max(0, (BOARD.z1 - BOARD.z0) / 2 + 10 - h * 0.85), cx = (BOARD.x0 + BOARD.x1) / 2, cz = (BOARD.z0 + BOARD.z1) / 2; view.x = clamp(view.x, cx - mx, cx + mx); view.z = clamp(view.z, cz - mz, cz + mz);
    const p = pitch(view.d), c = Math.cos(p) * view.d; cam.position.set(view.x + Math.sin(view.yaw) * c, Math.sin(p) * view.d, view.z + Math.cos(view.yaw) * c); cam.rotation.set(-p, view.yaw, 0, "YXZ"); cam.near = Math.max(0.3, view.d * 0.12); cam.far = view.d * 9 + 700; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); px = (2 * h) / H; uni.uPx.value = px;
    const n = step(70, 240, view.d); skyU.uN.value = n; scene.fog.near = view.d * 3.2 + n * 4000; scene.fog.far = view.d * 9 + 260 + n * 9000;
    const half = 1.2 ** Math.ceil(Math.log(clamp(view.d * 0.58, 7, 90)) / Math.log(1.2)), wide = half * Math.max(1, Math.ceil(cam.aspect * 0.75 * 4) / 4), stepX = (2 * wide) / sun.shadow.mapSize.x, stepY = (2 * half) / sun.shadow.mapSize.y; // the shadow grid only moves by whole cells, or its edges would shiver
    V.set(view.x, 0, view.z - half * 0.18); const ax = V.dot(SR), ay = V.dot(SU), az = V.dot(sunDir); sun.target.position.copy(SR).multiplyScalar(Math.round(ax / stepX) * stepX).addScaledVector(SU, Math.round(ay / stepY) * stepY).addScaledVector(sunDir, az); sun.position.copy(sun.target.position).addScaledVector(sunDir, half * 2.2); const sc = sun.shadow.camera; sun.shadow.normalBias = Math.max(0.03, stepX * 2.4); sc.left = -wide; sc.right = -sc.left; sc.top = half; sc.bottom = -half; sc.near = 0.5; sc.far = half * 5; sc.updateProjectionMatrix(); sun.shadow.intensity = 1 - step(100, 145, view.d); if (view.d < 145 && ++tickS % (phone ? 3 : 2) === 0) sun.shadow.needsUpdate = true;
  }
  function hit(x, y) { ndc.set((x / W) * 2 - 1, 1 - (y / H) * 2); ray.setFromCamera(ndc, cam); const p = ray.ray.intersectPlane(ground, new THREE.Vector3()); return p && Math.hypot(p.x - view.x, p.z - view.z) < view.d * 9 ? [p.x, p.z] : null; }
  const project = (x, y, z) => { V.set(x, y, z).project(cam); return V.z > 1 ? null : [((V.x + 1) / 2) * W, ((1 - V.y) / 2) * H]; };
  function pick(x, y) {
    let best = -1, bd = 15; T.forEach((t, i) => { if (!t.tiny) return; const p = project(spots[i].x, 0, spots[i].z); if (!p) return; const d = Math.hypot(p[0] - x, p[1] - y); if (d < bd) { bd = d; best = i; } }); if (best >= 0) return best;
    const h = hit(x, y); if (!h) return -1; const t = at(h[0], h[1]); if (t >= 0) return t; for (let r = 1; r <= 3; r++) for (let a = 0; a < 8; a++) { const q = at(h[0] + Math.sin(a * 0.785) * r * px * 4, h[1] + Math.cos(a * 0.785) * r * px * 4); if (q >= 0) return q; } return -1;
  }
  let ratio = 1, slow = 0, fast = 0, count = 0, sum = 0; const setRatio = () => { gl.setPixelRatio(ratio * Math.min(phone ? 1.75 : 2, devicePixelRatio || 1)); gl.setSize(W, H, false); };
  // At most two pictures wait in the graphics chip. Without this the queue grows unseen, then everything stops for up to a second.
  const GL = gl.getContext(), fences = []; let owedT = 0, owedR = 0;
  function ready() { while (fences.length && (owedR > 0.5 || GL.getSyncParameter(fences[0], GL.SYNC_STATUS) === GL.SIGNALED)) GL.deleteSync(fences.shift()); return fences.length < 2; }
  function pace(dt) { // counts whole seconds: a busy graphics chip shows as rare long stops, not as evenly slow frames
    if (dt > 1) { count = sum = 0; return; } count++; sum += dt; if (sum < 1.5) return; const fps = count / sum; count = sum = 0;
    if (fps < 42) { fast = 0; if (++slow > 1 && ratio > 0.6) { ratio = Math.max(0.6, ratio - (fps < 30 ? 0.2 : 0.1)); slow = 0; setRatio(); } } else { slow = 0; if (fps > 56 && ++fast > 12 && ratio < 1) { ratio = Math.min(1, ratio + 0.1); fast = 0; setRatio(); } }
  }

  onProgress(1);
  return {
    view, spots, at, boss, walk, colors, lines, names, lift, take, blast, hit, pick, project, along, spot,
    get px() { return px; }, get maxD() { return maxD; },
    towns(t) { Object.assign(towns, t); stale = true; }, set onFlag(f) { onFlag = f; }, askFlags() { asked.clear(); stale = true; },
    setFlag(c, img) { flagX.fillStyle = "#e9e2d2"; flagX.fillRect(0, 0, FW, FH); flagX.drawImage(img, 0, 0, FW, FH); const d = flagX.getImageData(0, 0, FW, FH).data, x0 = (c % FN) * FW, y0 = Math.floor(c / FN) * FH; for (let y = 0; y < FH; y++) flagD.set(d.subarray(y * FW * 4, (y + 1) * FW * 4), ((y0 + y) * FW * FN + x0) * 4); flagDirty = true; },
    trade(l) { trade.set(l); }, forces(f) { forces = f; }, fleetAt, ports: trade.ports,
    ownColor(c) { ownM.color.setRGB(...c); },
    resize(w, h) { W = w; H = h; cam.aspect = w / h; cam.fov = w < h ? 46 : 31; const t = Math.tan((cam.fov / 2) * Math.PI / 180); maxD = Math.min((BOARD.x1 - BOARD.x0 + 40) / (2 * t * cam.aspect), ((BOARD.z1 - BOARD.z0 + 50) / (2 * t)) * 1.12); setRatio(); stale = true; place(); },
    drag(x0, y0, x1, y1) { const a = hit(x0, y0), b = hit(x1, y1); if (a && b) { const m = view.d * 0.6; view.x += clamp(a[0] - b[0], -m, m); view.z += clamp(a[1] - b[1], -m, m); } place(); },
    zoom(f, x, y) { const a = hit(x, y); view.d = clamp(view.d * f, 7, maxD); place(); const b = hit(x, y); if (a && b) { const m = view.d * 0.8; view.x += clamp(a[0] - b[0], -m, m); view.z += clamp(a[1] - b[1], -m, m); place(); } },
    frame(dt, units, fights, running, real = dt) {
      owedT += dt; owedR += real; if (real < 1 && !ready()) return; dt = owedT; real = real < 1 ? owedR : real; owedT = owedR = 0; time += dt; uni.uT.value = time; place(); lod = phone || view.d > 30; const far2 = view.d > (phone ? 60 : 150); if (far2 !== rims.far) { rims.far = far2; for (const m of rims) m.geometry.setIndex(far2 ? m.rough : m.fine); } if (seen && seen.lod !== lod) stale = true; setTable(); if (seen) seen.lod = lod; if (flagDirty && time > flagNext) { flagDirty = false; flagNext = time + 0.4; flagT.needsUpdate = true; } pace(real); animate(dt); drawBoss(dt); drawUnits(units, fights, dt, running); gl.render(scene, cam); if (real < 1) { fences.push(GL.fenceSync(GL.SYNC_GPU_COMMANDS_COMPLETE, 0)); GL.flush(); } },
    warm() { const v = { ...view }, all = rims.map((m) => m); for (const m of all) m.frustumCulled = false; for (const [d, x, z] of [[maxD, 0, -100], [110, 70, -200], [50, 70, -200], [12, 76, -203]]) { Object.assign(view, { d, x, z }); sun.shadow.needsUpdate = true; this.frame(0.001, [], [], false, 9); } for (const m of all) m.frustumCulled = true; gl.getContext().finish(); Object.assign(view, v); stale = true; },
    scene, info: () => ({ ratio, d: view.d, tris: gl.info.render.triangles, calls: gl.info.render.calls }), kill: () => gl.dispose(),
  };
}
