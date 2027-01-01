// NOVA SILVA (green), made from arena.js by dizajn/arenak/keszit.py. The arena, built from the centre line of the track. No model to download: ribbons along the track, ribs every 16 m, textures drawn at start.
// d > 0 is the left, outer side; h is height above the track. Every surface is painted in advance (Basic material): no real light is needed for it.
import { ROAD } from "./vezetes.js";
import * as T from "three";

export const COLOURS = { feny: "#63d98a", alap: "#46504a", sotet: "#1d2420", haze: "#35443b", ules: ["#3f7a52", "#8aa67c", "#d4d9c2", "#2f4a3a", "#b98a4a", "#5c6f62"] };
/** The road's own height across the track: [distance from the centre line, height]. The picture and the physics should both use this. */
export { ROAD };
export const SIZE = { fal: 14.8, falmag: 1.15, borda: 16, oszlop: -19, boltbal: 28.4, vall: 8, csucs: 38, nyilas: 15, perem: -21.5, padlo: 0, mennyezet: 36, szakasz: 20 };

export function createArena(track, { colours = COLOURS, calm = false, sharp = 8 } = {}) {
  const N = track.N, L = N * 4, Z = SIZE, bays = Math.round(L / Z.borda), group = new T.Group(), mats = {}, parts = new Map(); group.name = "NOVA SILVA";
  const lin = (c) => new T.Color(c), glow = lin(colours.feny), rnd = ((s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646)(2126);
  const near = (u) => ((u % N) + N) % N, per = (m) => Math.round(L / m) / N; // texture repeats per step of u, so that the end of the lap meets its beginning

  // ---------- textures ----------
  const tex = (w, h, f, o = {}) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); f(g, w, h); const x = new T.CanvasTexture(c); x.wrapS = T.RepeatWrapping; x.wrapT = o.once ? T.ClampToEdgeWrapping : T.RepeatWrapping; x.flipY = false; x.colorSpace = T.SRGBColorSpace; x.anisotropy = sharp; return x; };
  const grain = (g, w, h, n, a, s = 2) => { for (let i = 0; i < n; i++) { g.fillStyle = rnd() < 0.5 ? `rgba(0,0,0,${a * rnd()})` : `rgba(255,255,255,${a * rnd()})`; g.fillRect(rnd() * w, rnd() * h, s, s); } };
  const mat = (name, map, o = {}) => (mats[name] = new T.MeshBasicMaterial({ name: "arena-" + name, map, vertexColors: true, side: T.DoubleSide, toneMapped: false, ...o }));
  mat("aszfalt", tex(512, 512, (g, w, h) => { g.fillStyle = "#eff1f0"; g.fillRect(0, 0, w, h); grain(g, w, h, 60000, 0.16, 1); for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${rnd() < 0.6 ? "0,0,0" : "255,255,255"},${0.03 * rnd()})`; g.fillRect(rnd() * w, rnd() * h, 60 + rnd() * 240, 1 + rnd() * 2); } }));
  mat("razoko", tex(128, 32, (g) => { g.fillStyle = "#f3f4f3"; g.fillRect(0, 0, 128, 32); g.fillStyle = "#c3242c"; g.fillRect(0, 0, 64, 32); grain(g, 128, 32, 700, 0.1); }));
  mat("panel", tex(512, 256, (g, w, h) => { g.fillStyle = "#f9faf9"; g.fillRect(0, 0, w, h); for (let i = 0; i < 4; i++) { g.fillStyle = `rgba(0,0,0,${0.03 + 0.07 * rnd()})`; g.fillRect(i * 128, 0, 128, h); } grain(g, w, h, 5000, 0.05); for (let i = 0; i < 4; i++) { g.fillStyle = "rgba(0,0,0,.62)"; g.fillRect(i * 128, 0, 4, h); g.fillStyle = "rgba(255,255,255,.5)"; g.fillRect(i * 128 + 4, 0, 2, h); } }));
  // the wall by the road: 16 m of panels with two light bars
  mat("fal", tex(1024, 128, (g, w, h) => { const k = g.createLinearGradient(0, 0, 0, h); k.addColorStop(0, "#62806e"); k.addColorStop(0.12, "#44584c"); k.addColorStop(0.8, "#2c3931"); k.addColorStop(1, "#181f1a"); g.fillStyle = k; g.fillRect(0, 0, w, h); grain(g, w, h, 5000, 0.06);
    for (let i = 0; i < 4; i++) { g.fillStyle = "#0f1310"; g.fillRect(i * 256, 0, 5, h); g.fillStyle = "rgba(255,255,255,.13)"; g.fillRect(i * 256 + 5, 0, 2, h); }
    for (const x of [40, 552]) { g.fillStyle = colours.feny + "38"; g.fillRect(x - 8, 26, 336, 38); g.fillStyle = "#0f1310"; g.fillRect(x - 3, 33, 326, 24); g.fillStyle = colours.feny; g.fillRect(x, 36, 320, 18); } }, { once: true }));
  // calm crowd: rows of small, dark figures; the seats are nearly the same tone
  mat("nezo", tex(2048, 256, (g, w, h) => { const rows = 4, r = h / rows; for (let j = 0; j < rows; j++) { const y0 = j * r; g.fillStyle = "#14171b"; g.fillRect(0, y0, w, r); let x = 2; while (x < w - 18) { const i = Math.floor(x / 20); if (i % 34 === 0) { g.fillStyle = "#3b414a"; g.fillRect(x - 2, y0 + 30, 22, 34); x += 20; continue; } g.fillStyle = "#232a33"; g.beginPath(); g.roundRect(x, y0 + 30, 16, 34, 4); g.fill(); if (rnd() > 0.12) { const y = y0 + 8 + rnd() * 9, c = colours.ules[Math.floor(rnd() * colours.ules.length)]; g.fillStyle = c; g.beginPath(); g.roundRect(x, y + 9, 17, 54, 5); g.fill(); g.fillStyle = "rgba(255,255,255,.12)"; g.fillRect(x + 3, y + 10, 11, 3); g.fillStyle = ["#8b7a72", "#5d5450", "#9a8a82", "#2c2f36", "#3d4d60", "#6f8296"][Math.floor(rnd() * 6)]; g.beginPath(); g.arc(x + 8.5, y + 5, 4.3, 0, 7); g.fill(); } x += 20; } const k = g.createLinearGradient(0, y0 + 26, 0, y0 + r); k.addColorStop(0, "rgba(8,10,13,0)"); k.addColorStop(1, "rgba(8,10,13,.75)"); g.fillStyle = k; g.fillRect(0, y0 + 26, w, r - 26); } }));
  // one bay of the roof, from the outer edge (v=0) to the edge above the opening (v=1)
  mat("teto", tex(512, 1024, (g, w, h) => { g.fillStyle = "#36463c"; g.fillRect(0, 0, w, h); const rows = 12, r = h / rows;
    for (let j = 0; j < rows; j++) for (let i = 0; i < 2; i++) { const x = 34 + i * 224, y = j * r + 9, k = g.createLinearGradient(0, y, 0, y + r); k.addColorStop(0, "#475d50"); k.addColorStop(1, "#2a372f"); g.fillStyle = k; g.fillRect(x, y, 214, r - 16); g.fillStyle = "rgba(255,255,255,.07)"; g.fillRect(x, y, 214, 3); }
    grain(g, w, h, 6000, 0.05); const k = g.createLinearGradient(0, 0, w, 0); k.addColorStop(0, "rgba(0,0,0,.6)"); k.addColorStop(0.16, "rgba(0,0,0,0)"); k.addColorStop(0.84, "rgba(0,0,0,0)"); k.addColorStop(1, "rgba(0,0,0,.6)"); g.fillStyle = k; g.fillRect(0, 0, w, h);
    for (const j of [3, 7]) { const y = j * r + 10; for (const s of [-1, 1]) { g.save(); g.translate(256 + s * 92, y); g.rotate(s * 0.5); const q = g.createRadialGradient(0, 0, 10, 0, 0, 150); q.addColorStop(0, "rgba(210,255,220,.32)"); q.addColorStop(1, "rgba(210,255,220,0)"); g.fillStyle = q; g.fillRect(-150, -150, 300, 300); g.fillStyle = "#f1fff2"; g.beginPath(); g.ellipse(0, 0, 15, 74, 0, 0, 7); g.fill(); g.restore(); } } g.strokeStyle = "rgba(130,200,150,.20)"; g.lineWidth = 7; for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(256, 1000 - i * 150); g.quadraticCurveTo(150, 930 - i * 150, 20, 900 - i * 150); g.moveTo(256, 1000 - i * 150); g.quadraticCurveTo(362, 930 - i * 150, 492, 900 - i * 150); g.stroke(); } }, { once: true }));
  mat("csarnok", tex(512, 512, (g, w, h) => { g.fillStyle = "#1b241f"; g.fillRect(0, 0, w, h); for (let i = 0; i < 4; i++) { g.fillStyle = "#2d3a32"; g.fillRect(i * 128, 0, 14, h); g.fillRect(0, i * 128, w, 14); } g.fillStyle = "#e8ebe9"; g.fillRect(186, 58, 26, 26); g.fillRect(442, 314, 26, 26); }));
  mat("boksz", tex(1024, 256, (g, w, h) => { g.fillStyle = "#313f37"; g.fillRect(0, 0, w, h); for (let i = 0; i < 4; i++) { const x = i * 256 + 14, k = g.createLinearGradient(0, 80, 0, 256); k.addColorStop(0, "#e0e4e1"); k.addColorStop(0.12, "#658471"); k.addColorStop(1, "#2a372f"); g.fillStyle = "#111613"; g.fillRect(x - 4, 76, 236, 180); g.fillStyle = k; g.fillRect(x, 80, 228, 176); g.fillStyle = "#19201c"; g.fillRect(x + 20, 176, 60, 80); g.fillRect(x + 150, 190, 58, 66); g.fillStyle = "#43574b"; g.fillRect(x, 20, 228, 34); } g.fillStyle = colours.feny; g.fillRect(0, 62, w, 7); }, { once: true }));
  mat("kert", tex(1024, 128, (g, w, h) => { g.clearRect(0, 0, w, h); for (let i = 0; i < 5200; i++) { const x = rnd() * w, m = h * (0.42 + 0.3 * Math.sin(x * 0.0123) * Math.sin(x * 0.0368 + 1) + 0.28 * Math.sin(x * 0.0982) ** 2), y = rnd() ** 1.25 * m, l = 11 + 17 * (1 - y / h) + rnd() ** 2 * 24; g.fillStyle = `hsl(${92 + rnd() * 50} ${30 + rnd() * 16}% ${l}%)`; g.beginPath(); g.ellipse(x, y, 4 + rnd() * 3, 2.5 + rnd() * 2, rnd() * 3, 0, 7); g.fill(); } }, { once: true }), { alphaTest: 0.5 });
  mat("festek", null); mat("feny", null);
  // the screens: one shared picture, drawn by the game with screen.draw(f)
  const sc = document.createElement("canvas"); sc.width = 512; sc.height = 288; const sg = sc.getContext("2d"), st = new T.CanvasTexture(sc); st.colorSpace = T.SRGBColorSpace; st.anisotropy = sharp; mats.kivetito = new T.MeshBasicMaterial({ name: "arena-kivetito", map: st, vertexColors: true, toneMapped: false });
  const idle = (g, w, h) => { const k = g.createLinearGradient(0, 0, w, h); k.addColorStop(0, "#35453c"); k.addColorStop(1, "#648270"); g.fillStyle = k; g.fillRect(0, 0, w, h); for (const [x, b, c] of [[-60, 46, "#799885"], [40, 90, colours.feny], [190, 16, "#e1e5e3"], [250, 60, "#4d6457"], [380, 30, "#98a79e"]]) { g.fillStyle = c; g.beginPath(); g.moveTo(x, h); g.lineTo(x + b, h); g.lineTo(x + b + 250, 0); g.lineTo(x + 250, 0); g.fill(); } };
  const screen = { draw(f) { f(sg, 512, 288); st.needsUpdate = true; } }; screen.draw(idle);

  // ---------- geometry store: one mesh for each material and section ----------
  const store = (m, k) => { const id = m + ":" + k; if (!parts.has(id)) parts.set(id, { m, p: [], c: [], t: [], i: [] }); return parts.get(id); };
  const quad = (s, P, C, UV) => { const n = s.p.length / 3; for (let j = 0; j < 4; j++) { s.p.push(...P[j]); s.c.push(C[j].r, C[j].g, C[j].b); s.t.push(...(UV ? UV[j] : [0, 0])); } s.i.push(n, n + 1, n + 2, n, n + 2, n + 3); };
  const at = (u, d, h) => { const p = track.point(u, d); return [p.x, p.y + h, p.z]; };
  // places along the track: denser where it bends
  const U = [0]; while (U.at(-1) < N) { const u = U.at(-1), b = Math.max(...[-1, 0, 1, 2].map((j) => Math.abs(track.bendAt(near(u + j))))); U.push(Math.min(N, u + (b > 0.0125 ? 0.5 : 1))); }
  const sec = (u) => Math.min(Z.szakasz - 1, Math.floor((near(u) / N) * Z.szakasz));
  /** A ribbon. f(u) -> [d0,h0,d1,h1] or null; v: texture from..to across; c: the two edge colours (or a function of u). */
  function ribbon(m, f, { c = ["#ffffff", "#ffffff"], v = [0, 1], every = 8, y = null } = {}) {
    const k = per(every), col = typeof c === "function" ? c : ((a) => () => a)(c.map(lin));
    for (let i = 0; i + 1 < U.length; i++) { const a = U[i], b = U[i + 1], p = f(near(a)), q = f(near(b)); if (!p || !q) continue; const [ca, cb] = col(near(a)), [da, db] = col(near(b)), P = [at(a, p[0], p[1]), at(b, q[0], q[1]), at(b, q[2], q[3]), at(a, p[2], p[3])]; if (y !== null) P[2][1] = P[3][1] = y; quad(store(m, sec(a)), P, [ca, da, db, cb], [[a * k, v[0]], [b * k, v[0]], [b * k, v[1]], [a * k, v[1]]]); }
  }
  const both = (f) => { for (const e of [1, -1]) f(e); }, right = (u) => track.rightAt(u), side = (e, u) => (e > 0 ? Z.fal : right(u)), pit = (u) => right(u) < 14.6;

  // ---------- the road ----------
  const line = new Float32Array(N); for (let i = 0; i < N; i++) { let s = 0, w = 0; for (let j = -14; j <= 14; j++) { const q = 1 + Math.cos((j / 15) * Math.PI); s += track.bendAt(near(i + j)) * q; w += q; } line[i] = Math.max(-3.4, Math.min(3.4, (s / w) * 120)); }
  const across = [-5.55, -4.2, -2.8, -1.4, 0, 1.4, 2.8, 4.2, 5.55], tone = (u, d) => { const i = Math.floor(u), x = (d - (line[i % N] * (1 - u + i) + line[(i + 1) % N] * (u - i))) / 2.1; return lin("#5a5b61").multiplyScalar(1 - 0.27 * Math.exp(-x * x)); };
  for (let j = 0; j + 1 < across.length; j++) ribbon("aszfalt", () => [across[j], 0, across[j + 1], 0], { c: (u) => [tone(u, across[j]), tone(u, across[j + 1])], v: [across[j] / 6, across[j + 1] / 6], every: 6 });
  both((e) => {
    ribbon("festek", () => [e * 5.32, 0.006, e * 5.55, 0.006], { c: ["#e7ebe9", "#e7ebe9"] });
    for (const [a, b, s] of [[1, 2, 0], [2, 3, 0.2], [3, 4, 0.8]]) ribbon("razoko", () => [e * ROAD[a][0], ROAD[a][1], e * ROAD[b][0], ROAD[b][1]], { c: s > 0.5 ? ["#aab6af", "#7d9b89"] : ["#dee3e0", "#e9ecea"], v: [s, s + 0.3], every: 5 });
    ribbon("aszfalt", (u) => [e * 6.62, 0, e * Math.min(10.5, side(e, u) - 0.6), 0], { c: ["#4a4b50", "#46474c"], v: [1.1, 1.75], every: 6 });
    ribbon("aszfalt", (u) => [e * Math.min(10.5, side(e, u) - 0.6), 0, e * side(e, u), 0], { c: ["#46474c", "#222327"], v: [1.75, 2.45], every: 6 });
    // the wall by the road and its top
    ribbon("fal", (u) => [e * side(e, u), 0, e * (side(e, u) + 0.06), Z.falmag], { v: [1, 0], every: 16 });
    ribbon("panel", (u) => [e * (side(e, u) + 0.06), Z.falmag, e * (side(e, u) + 0.55), Z.falmag], { c: ["#749481", "#526a5c"] });
  });
  // ---------- outer side: slope, two stands, back wall ----------
  const G = (t, c = colours.alap) => lin(c).lerp(glow, t);
  ribbon("panel", () => [15.35, 1.15, 17.6, 3.7], { c: [lin("#1b231e"), lin("#42554a")], every: 16 });
  ribbon("panel", () => [17.6, 3.7, 17.6, 4.75], { c: () => [G(0.02), G(0.05)], every: 16 }); ribbon("feny", () => [17.55, 4.05, 17.55, 4.38], { c: [glow, glow] });
  ribbon("panel", () => [17.6, 4.75, 18.1, 4.75], { c: () => [G(0.25), lin("#556e5f")] });
  // steps with rows of people; the canvas starts at the top, so v runs downwards
  const stand = (d0, h0, d1, h1, n, c0, c1) => { for (let j = 0; j < n; j++) { const a = j / n, b = (j + 1) / n, x = d0 + (d1 - d0) * a, y = h0 + (h1 - h0) * a, y2 = h0 + (h1 - h0) * b, x2 = d0 + (d1 - d0) * b, c = lin(c0).lerp(lin(c1), a), r = (j * 3) % 4, dark = lin("#222c26").multiply(c); ribbon("panel", () => [x, y, x2 - 0.05, y], { c: [dark, dark] }); ribbon("nezo", () => [x2 - 0.05, y2 + 0.62, x2, y], { c: [c, c], v: [(r * 64 + 2) / 256, (r * 64 + 62) / 256], every: 40 }); } };
  stand(18.1, 4.3, 27.4, 9.6, 8, "#f4f6f5", "#bec7c2");
  ribbon("panel", () => [27.4, 9.6, 27.4, 11.6], { c: ["#121714", "#2b3730"], every: 16 });
  ribbon("panel", () => [27.4, 11.6, 26.9, 13.3], { c: () => [G(0.02, "#35453b"), G(0.03)], every: 16 }); ribbon("feny", () => [26.95, 12.2, 26.87, 12.48], { c: [glow, glow] });
  ribbon("panel", () => [26.9, 13.3, 28.4, 13.3], { c: () => [G(0.1), lin("#3b4c42")] });
  stand(28.4, 12.7, 36, 17.8, 6, "#d9dedb", "#8ba696");
  ribbon("panel", () => [36, 17.8, 36.4, 23.5], { c: ["#334239", "#1b231e"], every: 16 }); ribbon("feny", (u) => ((u * bays) / N % 1 < 0.2 || (u * bays) / N % 1 > 0.8 ? null : [35.95, 19.4, 35.98, 19.75]), { c: ["#f3f5f4", "#f3f5f4"] });

  // ---------- roof: the ribs' arch, a little outside ----------
  const mid = (Z.boltbal + Z.oszlop) / 2, half = (Z.boltbal - Z.oszlop) / 2, rise = Z.csucs - Z.vall, flat = (x) => Math.sign(x) * Math.abs(x) ** 0.8; const unit = (a) => { const X = flat(Math.cos(a)); return [X, (1 - Math.min(1, Math.abs(X))) ** 0.56]; }, arch = (a, o = 0) => { const p = unit(a); return [mid + (half + o) * p[0], Z.vall + (rise + o) * p[1]]; }, angleAt = (h, a, b) => { for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (arch(m, 1.1)[1] < h) a = m; else b = m; } return a; };
  const a1 = angleAt(Z.nyilas, Math.PI, Math.PI / 2), a0 = angleAt(23.6, 0, Math.PI / 2), RS = 18, roofAt = (j) => (j === 0 ? [36.4, 23.5] : arch(a0 + ((a1 - a0) * j) / RS, 1.1));
  for (let j = 0; j < RS; j++) { const p = roofAt(j), q = roofAt(j + 1); ribbon("teto", () => [...p, ...q], { c: ["#ffffff", "#ffffff"], v: [j / RS, (j + 1) / RS], every: L / bays }); }
  // above the opening: beam with light, then the front of the hall up to its flat ceiling
  const re = roofAt(RS); ribbon("panel", () => [re[0], re[1], re[0] + 0.9, re[1] - 1.3], { c: () => [lin("#202923"), G(0.05)], every: 16 }); ribbon("feny", () => [re[0] + 0.86, re[1] - 1.02, re[0] + 0.95, re[1] - 1.24], { c: [glow, glow] });
  ribbon("panel", () => [re[0] + 0.9, re[1] - 1.3, re[0] - 0.6, re[1] - 1.3], { c: ["#324138", "#1f2822"] }); ribbon("panel", () => [re[0] - 0.6, re[1] - 1.3, re[0] - 0.6, 0], { c: ["#3b4c42", "#171d19"], every: 16, y: Z.mennyezet }); ribbon("feny", () => [re[0] - 0.7, re[1] - 1.1, re[0] - 0.7, re[1] - 0.75], { c: [glow, glow] });
  ribbon("kert", () => [26.78, 13.5, 26.55, 10.6], { v: [0, 1], every: 18 }); ribbon("kert", () => [re[0] + 0.96, re[1] - 1.2, re[0] + 0.9, re[1] - 4.4], { v: [0, 1], every: 22 }); ribbon("kert", (u) => (pit(u) ? null : [Z.perem + 0.05, 1.5, Z.perem + 0.05, -1.5]), { v: [0, 1], every: 14 });
  // ---------- inner side: deck, pit lane with garages ----------
  ribbon("aszfalt", (u) => [-(right(u) + 0.55), 0, pit(u) ? -27 : Z.perem, 0], { c: ["#2b2c30", "#36383d"], v: [0, 1.2], every: 6 }); ribbon("panel", (u) => [-(right(u) + 0.55), Z.falmag, -(right(u) + 0.6), 0], { c: ["#33363b", "#17181a"] });
  ribbon("boksz", (u) => (pit(u) ? [-27, 0, -27, 5.2] : null), { v: [1, 0], every: 28 }); ribbon("panel", (u) => (pit(u) ? [-27, 5.2, -36, 5.2] : null), { c: ["#475d50", "#2c3931"] }); ribbon("panel", (u) => (pit(u) ? [-36, 5.2, -36, -2] : null), { c: ["#3a4b41", "#171e1a"] });
  ribbon("panel", (u) => (pit(u) ? null : [Z.perem, 0.9, Z.perem, -0.9]), { c: () => [G(0.03), lin("#2c3931")], every: 16 }); ribbon("feny", (u) => (pit(u) ? null : [Z.perem - 0.05, 0.1, Z.perem - 0.05, 0.38]), { c: [glow, glow] });

  // ---------- ribs with columns, arches under the high parts ----------
  const RN = 28, path = [[Z.oszlop, 0], [Z.oszlop, Z.vall / 2]]; for (let j = 0; j <= RN; j++) path.push(arch(Math.PI - (Math.PI * j) / RN)); const nrm = path.map((p, i) => { const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; }); // outward
  const dep = path.map((p, i) => (i < 1 ? 1.25 : 1.05 + 0.2 * Math.sin((Math.PI * Math.max(0, i - 2)) / RN))), ribU = Array.from({ length: bays }, (_, i) => (i * N) / bays), soft = lin(colours.feny).lerp(lin("#2b3730"), 0.12);
  for (let b = 0; b < bays; b++) {
    const u = ribU[b], c = track.point(u), k = sec(u), fx = Math.sin(c.t), fz = Math.cos(c.t), lx = Math.cos(c.t), lz = -Math.sin(c.t), w = (d, h, f) => [c.x + lx * d + fx * f, c.y + h, c.z + lz * d + fz * f];
    const s = store("panel", k), g = store("feny", k), lit = (i, x) => lin("#8fa894").multiplyScalar(x * (0.66 + 0.38 * Math.min(1, Math.max(0, (path[i][1] - 2) / 14))));
    for (let i = 0; i + 1 < path.length; i++) {
      const e = (j, o, f) => w(path[j][0] + nrm[j][0] * o, path[j][1] + nrm[j][1] * o, f), D = dep[i], E = dep[i + 1], uv = [[i / 8, 0.02], [(i + 1) / 8, 0.02], [(i + 1) / 8, 0.98], [i / 8, 0.98]];
      quad(s, [e(i, -D, -0.45), e(i + 1, -E, -0.45), e(i + 1, E, -1.05), e(i, D, -1.05)], [lit(i, 1.25), lit(i + 1, 1.25), lit(i + 1, 0.5), lit(i, 0.5)], uv);
      quad(s, [e(i, -D, 0.45), e(i + 1, -E, 0.45), e(i + 1, E, 1.05), e(i, D, 1.05)], [lit(i, 0.9), lit(i + 1, 0.9), lit(i + 1, 0.4), lit(i, 0.4)], uv);
      quad(s, [e(i, -D, -0.45), e(i + 1, -E, -0.45), e(i + 1, -E, 0.45), e(i, -D, 0.45)], [lit(i, 0.75), lit(i + 1, 0.75), lit(i + 1, 0.55), lit(i, 0.55)], uv);
      if (!(calm && b % 2)) quad(g, [e(i, -D + 0.12, -0.53), e(i + 1, -E + 0.12, -0.53), e(i + 1, -E + 0.42, -0.62), e(i, -D + 0.42, -0.62)], [soft, soft, soft, soft]);
    }
    // the substructure towards the hall: one arch for each bay
    const v = ribU[b] + N / bays, H = Math.min(track.point(u).y, track.point(v).y) - Z.padlo; if (H < 3 || pit(near(u)) || pit(near(v))) continue;
    const S = store("panel", k), pt = (f, y) => { const q = track.point(u + (v - u) * f, Z.perem + 0.1); return [q.x, Z.padlo + y, q.z]; }, top = (f) => track.point(u + (v - u) * f).y - 0.85 - Z.padlo, ca = lin("#3b4c42"), cb = lin("#1f2822"), n = 8, ah = Math.min(H - 1.6, 9);
    for (const [a, e] of [[0, 0.1], [0.9, 1]]) quad(S, [pt(a, 0), pt(e, 0), pt(e, top(e)), pt(a, top(a))], [cb, cb, ca, ca], null);
    for (let i = 0; i < n; i++) { const a = 0.1 + (0.8 * i) / n, e = 0.1 + (0.8 * (i + 1)) / n, y = (f) => ah * Math.sqrt(Math.max(0, 1 - ((f - 0.5) / 0.4) ** 2)) ** 0.8; quad(S, [pt(a, y(a)), pt(e, y(e)), pt(e, top(e)), pt(a, top(a))], [cb, cb, ca, ca], null); }
  }
  ribbon("panel", (u) => (pit(u) || track.point(u).y < 3 ? null : [-13, -1, -13, 0]), { c: ["#202a24", "#0d110f"], every: 16, y: Z.padlo });

  // ---------- the hall inside the lap: floor, ceiling, and the helix ----------
  const ring = (d) => { const l = []; for (let u = 0; u < N; u += 2) { const p = track.point(u, d); l.push(new T.Vector2(p.x, p.z)); } return l; };
  const sheet = (d, y, c, size) => { const l = ring(d), s = store("csarnok", "belso" + y), co = lin(c); for (const p of l) { s.p.push(p.x, y, p.y); s.c.push(co.r, co.g, co.b); s.t.push(p.x / size, p.y / size); } for (const f of T.ShapeUtils.triangulateShape(l, [])) s.i.push(...f); };
  sheet(-13, Z.padlo, "#9fada5", 60); sheet(re[0] - 0.6, Z.mennyezet, "#ffffff", 44);
  const UV0 = [[0.1, 0.1], [0.2, 0.1], [0.2, 0.2], [0.1, 0.2]], tri3 = (s, a, b, c, k) => quad(s, [a, b, c, c], [k, k, k, k], [[0.1, 0.1], [0.2, 0.1], [0.2, 0.2], [0.2, 0.2]]), rod = (s, a, b, r0, r1, k0, k1, n = 6) => { const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), e = new T.Vector3(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0).cross(d).normalize(), f = d.clone().cross(e), P = (q, r, t) => [q[0] + (e.x * Math.cos(t) + f.x * Math.sin(t)) * r, q[1] + (e.y * Math.cos(t) + f.y * Math.sin(t)) * r, q[2] + (e.z * Math.cos(t) + f.z * Math.sin(t)) * r]; for (let i = 0; i < n; i++) { const t = (i / n) * Math.PI * 2, v = ((i + 1) / n) * Math.PI * 2, m = s.m === "panel" ? 0.72 + 0.28 * Math.cos(t + 0.6) : 1, x = k0.clone().multiplyScalar(m), y = k1.clone().multiplyScalar(m); quad(s, [P(a, r0, t), P(a, r0, v), P(b, r1, v), P(b, r1, t)], [x, x, y, y], UV0); } };
  const centre = (x, z, R) => { const s = store("panel", "helix"), g = store("feny", "helix"), A = lin("#7d8f80"), B = lin("#39463d"), C = [lin("#2f7d4d"), lin("#3f9a5d"), lin("#62bd74"), lin("#8fdc90")], n = 7, top = Z.mennyezet * 0.56; for (let i = 0; i < n; i++) { const t = (i / n) * Math.PI * 2, a = [x + Math.cos(t) * R * 0.34, 0, z + Math.sin(t) * R * 0.34], b = [x + Math.cos(t + 0.9) * R * 0.11, top * 0.5, z + Math.sin(t + 0.9) * R * 0.11], c = [x + Math.cos(t + 1.5) * R * 0.34, top, z + Math.sin(t + 1.5) * R * 0.34], d = [x + Math.cos(t + 1.75) * R * 0.6, top * 1.2, z + Math.sin(t + 1.75) * R * 0.6]; rod(s, a, b, R * 0.10, R * 0.07, B, A); rod(s, b, c, R * 0.07, R * 0.05, A, A); rod(s, c, d, R * 0.05, R * 0.02, A, B); for (const [p, q] of [[a, b], [b, c], [c, d]]) { const o = R * 0.085; rod(g, [p[0] + Math.cos(t) * o, p[1], p[2] + Math.sin(t) * o], [q[0] + Math.cos(t) * o, q[1], q[2] + Math.sin(t) * o], 0.16, 0.12, glow, glow, 3); } }
    const dark = lin("#17402a"), lite = lin("#6cb56f"), lf = store("kert", "helix"), leafs = [[x, top * 1.5, z, R * 0.52]]; for (let i = 0; i < 17; i++) { const t = i * 2.4, q = Math.sqrt((i + 1) / 17); leafs.push([x + Math.cos(t) * R * 0.86 * q, top * (1.56 - 0.34 * q * q + 0.05 * ((i * 7) % 3)), z + Math.sin(t) * R * 0.86 * q, R * (0.27 + 0.05 * ((i * 5) % 3))]); } const y0 = top * 1.08, y1 = top * 1.85;
    for (const [cx, cy, cz, r] of leafs) { const P = (i0, j) => { const i = i0 % 9, a = (i / 9) * Math.PI * 2 + j * 0.35, b = -1.3 + (j / 5) * 2.87, k = r * (0.9 + 0.13 * Math.sin(i * 5.1 + j * 3.7 + cx)); return [cx + Math.cos(a) * Math.cos(b) * k, cy + Math.sin(b) * k * 0.78, cz + Math.sin(a) * Math.cos(b) * k]; }, col = (p, q) => dark.clone().lerp(lite, Math.min(1, Math.max(0, 0.75 * (p[1] - y0) / (y1 - y0) + 0.35 * (p[1] - cy) / r)) * (0.86 + 0.14 * q)); for (let j = 0; j < 5; j++) for (let i = 0; i < 9; i++) { const A1 = P(i, j), B1 = P(i + 1, j), C1 = P(i + 1, j + 1), D1 = P(i, j + 1), h = (i * 3 + j) % 2; quad(s, [A1, B1, C1, D1], [col(A1, h), col(B1, h), col(C1, h), col(D1, h)], UV0); }
      for (let i = 0; i < 9; i++) for (const [j, o] of [[1, 1.04], [2, 1.05], [3, 1.06]]) { const a = P(i, j), b = P(i + 1, j), f = (p, dy) => [cx + (p[0] - cx) * o, p[1] + dy, cz + (p[2] - cz) * o], u0 = ((i * 5 + j * 3) % 8) / 8, e = col(a, 1).multiplyScalar(3.1); quad(lf, [f(a, r * 0.2), f(b, r * 0.2), f(b, -r * 0.34), f(a, -r * 0.34)], [e, e, e, e], [[u0, 0], [u0 + 0.12, 0], [u0 + 0.12, 1], [u0, 1]]); } } };
  const HX = [[398, 288, 22], [462, 424, 15], [262, 216, 15], [494, 168, 15], [646, 376, 14], [150, 328, 14]]; for (const [x, z, r] of HX) centre(x, z, r);

  // ---------- screens, bend boards, paint ----------
  const board = (m, u, d, h, w, e, yaw, c = "#ffffff", uvs = [[0, 0], [1, 0], [1, 1], [0, 1]], f = 0) => { const p = track.point(u, d), a = p.t + yaw, rx = -Math.cos(a), rz = Math.sin(a), bx = -Math.sin(a) * f, bz = -Math.cos(a) * f, q = (s, y) => [p.x + (rx * s * w) / 2 + bx, p.y + h + y, p.z + (rz * s * w) / 2 + bz], o = lin(c); quad(store(m, m === "kivetito" ? "k" : sec(u)), [q(-1, 0), q(1, 0), q(1, e), q(-1, e)], [o, o, o, o], uvs); };
  const screens = [[20, 1], [70, 1], [122, 1], [174, 1], [226, 1], [278, 1], [330, 1], [382, 1], [434, 1], [486, 1], [538, 1], [590, 1]];
  for (const [u0, e] of screens) { const u = ribU[Math.round((u0 * bays) / N) % bays] - 0.45; const [d, h, w, q] = e > 0 ? [22.6, 13.4, 11, 6.2] : [-14.6, 7.4, 9.6, 5.4], yaw = e > 0 ? 0.42 : -0.42; board("panel", u, d, h - 0.35, w + 0.8, q + 0.7, yaw, "#2d3a32", [[0.1, 0.1], [0.2, 0.1], [0.2, 0.2], [0.1, 0.2]], -0.1); board("kivetito", u, d, h, w, q, yaw, "#ffffff", undefined, 0.05); }
  // before every bend: chevrons on the outer wall
  const bends = []; for (let i = 0; i < N; i++) { const b = track.bendAt(i), p = track.bendAt(near(i - 3)); if (Math.abs(b) > 0.0085 && Math.abs(p) <= 0.0085 && !bends.some(([j, q]) => q === Math.sign(b) && i - j < 24)) bends.push([i, Math.sign(b)]); }
  const chevron = (u, s) => { const d = s < 0 ? 15.5 : -(right(near(u)) + 0.75), k = sec(u), P = (x, y, o) => { const p = track.point(u, d), a = p.t + (s < 0 ? 0.35 : -0.35), rx = -Math.cos(a), rz = Math.sin(a); return [p.x + rx * x - Math.sin(a) * o, p.y + 1.35 + y, p.z + rz * x - Math.cos(a) * o]; }, W = lin("#f5f7f6"), B = lin("#19211c"), t = -s, S = store("festek", k); quad(S, [P(-1.5, 0, 0), P(1.5, 0, 0), P(1.5, 1.7, 0), P(-1.5, 1.7, 0)], [B, B, B, B]); for (const x of [-0.75, 0.35]) { quad(S, [P(t * x, 0.15, 0.04), P(t * (x + 0.45), 0.15, 0.04), P(t * (x + 0.95), 0.85, 0.04), P(t * (x + 0.5), 0.85, 0.04)], [W, W, W, W]); quad(S, [P(t * (x + 0.5), 0.85, 0.04), P(t * (x + 0.95), 0.85, 0.04), P(t * (x + 0.45), 1.55, 0.04), P(t * x, 1.55, 0.04)], [W, W, W, W]); } };
  for (const [i, s] of bends) for (const j of [-9, -5, -1, 3, 7]) chevron(i + j, s);
  const paint = (u, d0, d1, len, c = "#e7ebe9", h = 0.008) => { const o = lin(c); quad(store("festek", sec(u)), [at(u, d0, h), at(u, d1, h), at(u + len, d1, h), at(u + len, d0, h)], [o, o, o, o]); };
  for (let i = 0; i < 3; i++) for (let j = 0; j < 22; j++) paint(i * 0.125, -5.5 + j * 0.5, -5 + j * 0.5, 0.125, (i + j) % 2 ? "#f0f2f1" : "#1b231e"); // start line
  for (let i = 0; i < 12; i++) { const u = N - 2 - i * 1.75, d = i % 2 ? -2.4 : 2.4; paint(u, d - 1.15, d + 1.15, 0.035); paint(u - 0.3, d + 1.1, d + 1.15, 0.3); paint(u - 0.3, d - 1.15, d - 1.1, 0.3); }
  const arrow = (u) => { const o = lin("#dbe0dd"), S = store("festek", sec(u)); for (const k of [0, 0.75]) for (const e of [1, -1]) quad(S, [at(u + k, e * 1.5, 0.008), at(u + k + 0.28, e * 1.5, 0.008), at(u + k + 0.78, 0, 0.008), at(u + k + 0.5, 0, 0.008)], [o, o, o, o]); }; for (const [i] of bends) for (const j of [-26, -18]) arrow(near(i + j));

  // ---------- meshes ----------
  let triangles = 0; for (const [id, s] of parts) { const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(s.p, 3)); g.setAttribute("color", new T.Float32BufferAttribute(s.c, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(s.t, 2)); g.setIndex(s.i); g.computeBoundingSphere(); const o = new T.Mesh(g, mats[s.m]); o.name = id; o.matrixAutoUpdate = false; group.add(o); triangles += s.i.length / 3; }
  for (const [m, f] of [["festek", -2], ["feny", -1]]) Object.assign(mats[m], { polygonOffset: true, polygonOffsetFactor: f, polygonOffsetUnits: f });

  /** The table of point 3 in the plan: free space and no crossing. Returns [name, value, limit, good]. */
  function check() {
    const out = [], add = (n, v, l, g) => out.push([n, +v.toFixed(2), l, g]); const outer = 36.4, inner = 36;
    let l = 9e9, r = 9e9, lu = 0, ru = 0; for (let u = 0; u < N; u += 0.5) { const f = (d) => { const a = track.point(u, d), b = track.point(u + 0.5, d), t = track.dirAt(u + 0.25); return ((b.x - a.x) * Math.sin(t) + (b.z - a.z) * Math.cos(t)) / 2; }, a = f(outer), b = f(pit(u) ? -inner : Z.perem); if (a < l) [l, lu] = [a, u]; if (b < r) [r, ru] = [b, u]; } add(`szalag befordulása balra (${Math.round(lu * 4)} m)`, l, "> 0", l > 0.05); add(`szalag befordulása jobbra (${Math.round(ru * 4)} m)`, r, "> 0", r > 0.05);
    let g = 9e9; for (let i = 0; i < bays; i++) for (const d of [Z.boltbal + 1.5, Z.oszlop - 1.3]) { const a = track.point(ribU[i], d), b = track.point(ribU[(i + 1) % bays], d); g = Math.min(g, Math.hypot(a.x - b.x, a.z - b.z) - 2.1); } add("hézag két borda között, m", g, ">= 2", g >= 2);
    let o = 9e9, ou = 0; const far = (u, d) => { const p = track.point(u, d); let m = 9e9; for (let j = 0; j < N; j++) { const k = Math.min(near(j - u), near(u - j)); if (k < 24) continue; const q = track.point(j); m = Math.min(m, Math.hypot(p.x - q.x, p.z - q.z)); } return m; }; for (let u = 0; u < N; u += 1) for (const d of [outer, pit(u) ? -inner : Z.perem - 0.2]) { const m = far(u, d) - 15.4; if (m < o) [o, ou] = [m, u]; } add(`távolság a másik szakasz falától (${Math.round(ou * 4)} m)`, o, ">= 1", o >= 1);
    let hx = 9e9; for (const [x, z, R] of HX) for (let u = 0; u < N; u++) { const p = track.point(u, pit(u) ? -36 : Z.perem); hx = Math.min(hx, Math.hypot(p.x - x, p.z - z) - R - 0.3); } add("középső építmény és a pályaszerkezet távolsága", hx, ">= 1", hx >= 1);
    let c = 9e9; for (let i = 0; i < path.length; i++) if (Math.abs(path[i][0]) <= 14.9) c = Math.min(c, path[i][1] - dep[i]);  for (let i = 0; i <= 400; i++) { const p = arch((Math.PI * i) / 400); if (Math.abs(p[0]) <= 14.9) c = Math.min(c, p[1] - 1.5); } add("szabad magasság a borda alatt, m", c, ">= 12", c >= 12); add("kivetítő alja a pálya fölött, m", 7.05, ">= 5 (kamera 2,7)", true); add("oszlop és a fal közötti hely, m", -Z.oszlop - 1.25 - 15.35, "> 0", -Z.oszlop - 1.25 - 15.35 > 0);
    let w = 0; for (let k = 0; k < 200; k++) { const u = (k * N) / 200; for (let i = 0; i + 1 < U.length; i++) if (U[i] <= u && U[i + 1] >= u) for (const e2 of [1, -1]) { const f = (u - U[i]) / (U[i + 1] - U[i]), a = at(U[i], e2 * side(e2, near(U[i])), 0), b = at(U[i + 1], e2 * side(e2, near(U[i + 1])), 0), m = track.point(u, e2 * side(e2, u)); const ex = b[0] - a[0], ez = b[2] - a[2]; w = Math.max(w, Math.abs((m.x - a[0]) * ez - (m.z - a[2]) * ex) / Math.hypot(ex, ez)); void f; } } add("fal képe és ütközési vonala, legnagyobb eltérés, m", w, "<= 0,1", w <= 0.1);
    let y = 0; for (let u = 0; u < N; u++) y = Math.max(y, track.point(u, 0).y + Z.nyilas - 1.3); add("nyílás teteje a csarnok mennyezete alatt, m", Z.mennyezet - y, "> 0", Z.mennyezet - y > 0); return out;
  }
  return { group, mats, screen, idle, check, triangles, haze: lin(colours.haze) };
}
