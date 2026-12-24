// The sound, made here from waves and noise; there are no sound files.
const GEARS = [82, 120, 158, 195, 230, 264, 298, 350].map((k) => k / 3.6), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** Which gear and how fast the motor turns, 0..1. The gear is kept in g so it does not jump up and down. */
export function gearbox(g, v, gas) { v = Math.abs(v); if (g.n < 7 && v > GEARS[g.n]) { g.n++; g.cut = 0.07; } else if (g.n > 0 && v < GEARS[g.n - 1] * 0.8) { g.n--; g.cut = 0.04; } const r = clamp(v / GEARS[g.n], 0, 1); return g.n === 0 && v < 9 ? Math.max(r, 0.16 + gas * 0.28 * (1 - v / 14)) : r; }

/** The motors to choose from. The first one, the default, is the recorded one; it needs the files in hang/. low and high: explosions a second at the bottom and the top of a gear (the electric one: the note itself). */
export const KINDS = [
  { id: "nova", nev: "Nova", samples: true, low: 296, high: 1626, loud: 1 },
  { id: "verseny", nev: "Verseny", cyl: 10, low: 105, high: 610, notes: [105, 175, 280, 430, 625], pipe: 0.0021, rings: [[260, 1.4, 0.8], [620, 1.8, 0.9], [1350, 2, 0.5], [2700, 2, 0.2]], rough: 0.06, dark: 800, bright: 5200, loud: 0.6 },
  { id: "mely", nev: "Mély", cyl: 8, low: 42, high: 215, notes: [42, 68, 105, 155, 225], pipe: 0.0062, rings: [[95, 1.5, 1], [210, 2, 0.8], [430, 2.5, 0.45], [980, 2, 0.16]], rough: 0.13, dark: 420, bright: 3000, loud: 1.45 },
  { id: "jovo", nev: "Jövő", cyl: 0, low: 88, high: 560, dark: 700, bright: 5000, loud: 0.33 },
];
const FILES = ["motor-kozep", "motor-magas", "szel", "gumicsikorgas", "razoko", "valtas"];
/** The recorded sounds. Some Apple devices cannot read ogg: they get the same as flac. */
export async function loadSamples(ctx) { const one = async (n) => { for (const t of ["ogg", "flac"]) { try { const r = await fetch(`./hang/${n}.${t}`); if (!r.ok) throw new Error(n + " " + r.status); return await ctx.decodeAudioData(await r.arrayBuffer()); } catch (e) { if (t === "flac") throw e; } } }; return Object.fromEntries(await Promise.all(FILES.map(async (n) => [n, await one(n)]))); }
const soft = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, TOPS = [17, 27, 37, 47, 56, 65, 73, 82]; // m/s at the top of each gear, from kever.py
/** A second of a motor running at one speed, as a loop without a seam: every explosion is a small puff, and the puffs ring in the exhaust pipe. */
export function makeLoop(ctx, k, note) {
  const sr = 44100, turns = Math.max(4, Math.round((1.3 * note) / k.cyl)), n = Math.round((turns * k.cyl * sr) / note), f = (turns * k.cyl * sr) / n, puffs = new Float32Array(n); let s = 7 + Math.round(note); const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1;
  const own = Array.from({ length: k.cyl }, () => [1 + rnd() * k.rough * 1.6, rnd() * k.rough * 0.16]), len = Math.min(0.011, 1.5 / f), rise = 0.0007; // no two cylinders are quite alike
  for (let i = 0; i < turns * k.cyl; i++) { const [a, late] = own[i % k.cyl], at = ((i + late + rnd() * k.rough * 0.05) * sr) / f, size = a * (1 + rnd() * k.rough), m = Math.ceil(len * 3 * sr); for (let j = 0; j < m; j++) { const t = j / sr, p = (1 - Math.exp(-t / rise)) * Math.exp(-t / (len * 0.42)); puffs[(((Math.floor(at) + j) % n) + n) % n] += size * p * (1 + rnd() * 0.22); } }
  const out = new Float32Array(n), d = Math.round(k.pipe * sr), pipe = new Float32Array(d); let mean = 0; for (const x of puffs) mean += x / n; const R = k.rings.map(([hz, q, a]) => { const w = (2 * Math.PI * hz) / sr, al = Math.sin(w) / (2 * q), a0 = 1 + al; return { b: al / a0, c: (-2 * Math.cos(w)) / a0, e: (1 - al) / a0, a, x1: 0, x2: 0, y1: 0, y2: 0 }; }); let soft = 0;
  for (let i = 0; i < n * 2; i++) { const x0 = puffs[i % n] - mean, back = pipe[i % d]; soft += (back - soft) * 0.42; const x = x0 - soft * 0.5; pipe[i % d] = x; let y = 0.22 * x; for (const r of R) { const o = r.b * (x - r.x2) - r.c * r.y1 - r.e * r.y2; r.x2 = r.x1; r.x1 = x; r.y2 = r.y1; r.y1 = o; y += o * r.a; } if (i >= n) out[i - n] = y; } // round twice, so the end already flows into the beginning
  let e = 0; for (const x of out) e += x * x; const by = 0.2 / Math.sqrt(e / n); for (let i = 0; i < n; i++) out[i] = Math.tanh(out[i] * by * 1.1) / 1.1; const buffer = ctx.createBuffer(1, n, sr); buffer.copyToChannel(out, 0); return { buffer, f };
}

export function createSound(ctx, out = ctx.destination) {
  const main = ctx.createGain(), press = ctx.createDynamicsCompressor(); main.gain.value = 0; press.threshold.value = -16; press.ratio.value = 5; press.attack.value = 0.004; press.release.value = 0.16; const last = ctx.createGain(); last.gain.value = 0.72; main.connect(press).connect(last).connect(out);
  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; }, set = (p, v, t = 0.03) => p.setTargetAtTime(v, ctx.currentTime, t);
  const filter = (type, f, q, to) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; };
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); { const d = noise.getChannelData(0); let s = 1; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = s / 1073741823.5 - 1; } }
  const hiss = (to, rate = 1) => { const n = ctx.createBufferSource(); n.buffer = noise; n.loop = true; n.playbackRate.value = rate; n.connect(to); n.start(); return n; };
  let samples = null, real = null; const loop = (name, to) => { const n = ctx.createBufferSource(), w = gain(0, to); n.buffer = samples[name]; n.loop = true; n.connect(w); n.start(); return { n, w }; };
  const once = (name, to, v, len) => { const n = ctx.createBufferSource(), g = gain(v, to), t = ctx.currentTime; n.buffer = samples[name]; n.connect(g); g.gain.setValueAtTime(v, t); g.gain.linearRampToValueAtTime(0, t + len); n.start(t); n.stop(t + len); };
  let kind = KINDS[0].id; const banks = {}, bank = (k) => (banks[k.id] ??= k.cyl ? k.notes.map((f) => makeLoop(ctx, k, f)) : []);

  /** One motor. From recorded-like loops (made in makeLoop) or, for the electric one, from soft pure tones. */
  function motor(to, id) {
    if (id === "nova" && !samples) id = "verseny"; // until the files are here
    if (id === "nova") {
      const vol = gain(0, to), a = loop("motor-kozep", vol), b = loop("motor-magas", vol), g = { n: 0, cut: 0 }; let load = 0.72, turns = 0.2;
      return { gear: g, id, stop() { set(vol.gain, 0, 0.03); for (const x of [a, b]) x.n.stop(ctx.currentTime + 0.2); setTimeout(() => vol.disconnect(), 400); },
        set(v, gas, loud, shift = 1, dt = 1 / 60) {
          v = Math.abs(v); const was = g.n; if (g.n < 7 && v > TOPS[g.n] * 0.985) g.n++; else if (g.n > 0 && v < TOPS[g.n - 1] * 0.8) g.n--; if (g.n !== was) { g.cut = 0.05; if (loud > 0.05) once("valtas", vol, g.n > was ? 0.5 : 0.35, 0.3); }
          turns += (Math.max(0.2, v / TOPS[g.n], g.n ? 0 : 0.2 + gas * 0.25 * (1 - v / 17)) - turns) * Math.min(1, dt * 28); load += ((gas > 0.5 ? 1 : gas > 0.05 ? 0.72 : 0.42) - load) * Math.min(1, dt * 12); const f = 1478 * turns * shift, m = soft(0.4, 0.68, turns), dip = g.cut > 0 ? 0.3 : 1; g.cut -= dt;
          set(a.n.playbackRate, f / 406, 0.015); set(b.n.playbackRate, f / 1478, 0.015); set(a.w.gain, Math.sqrt(1 - m), 0.02); set(b.w.gain, Math.sqrt(m), 0.02); set(vol.gain, loud * dip * load * (0.55 + 0.45 * turns), 0.012);
        } };
    }
    const k = KINDS.find((x) => x.id === id), vol = gain(0, to), tone = filter("lowpass", 900, 0.5, vol), g = { n: 0, cut: 0 }, nodes = []; let loudest = 0;
    if (k.cyl) for (const l of bank(k)) { const n = ctx.createBufferSource(), w = gain(0, tone); n.buffer = l.buffer; n.loop = true; n.connect(w); n.start(0, l.buffer.duration * 0.37 * nodes.length % l.buffer.duration); nodes.push({ n, w, f: l.f }); }
    else for (const [m, a, c] of [[0.5, 0.5, 0], [1, 0.42, 3], [1, 0.1, -6], [1.5, 0.16, 4], [2, 0.13, -3], [3, 0.05, 2], [4.02, 0.025, 0]]) { const n = ctx.createOscillator(), w = gain(a, tone); n.type = "sine"; n.detune.value = c; n.connect(w); n.start(); nodes.push({ n, w, m }); }
    const low = k.cyl ? null : gain(0, vol); if (low) nodes.push({ n: hiss(filter("bandpass", 1500, 1.6, low), 0.9) });
    return { gear: g, id, stop() { set(vol.gain, 0, 0.03); for (const x of nodes) x.n.stop(ctx.currentTime + 0.2); setTimeout(() => vol.disconnect(), 400); },
      set(v, gas, loud, shift = 1, dt = 1 / 60) {
        v = Math.abs(v); const t = k.cyl ? gearbox(g, v, gas) : clamp(v / 92, 0, 1) ** 0.8, f = (k.low + (k.high - k.low) * t) * shift, on = k.cyl && g.cut > 0 ? 0.35 : 1; g.cut -= dt; loudest += (gas - loudest) * Math.min(1, dt * 9); // the load follows the pedal softly
        if (k.cyl) { let i = 0; while (i < nodes.length - 2 && f > nodes[i + 1].f) i++; const x = clamp(Math.log(f / nodes[i].f) / Math.log(nodes[i + 1].f / nodes[i].f), 0, 1); nodes.forEach((o, j) => { set(o.w.gain, j === i ? Math.cos(x * Math.PI / 2) : j === i + 1 ? Math.sin(x * Math.PI / 2) : 0, 0.02); set(o.n.playbackRate, clamp(f / o.f, 0.4, 2.5), 0.018); }); }
        else { for (const o of nodes) if (o.m) set(o.n.frequency, f * o.m, 0.03); set(low.gain, 0.16 * t * loudest, 0.05); }
        set(tone.frequency, k.dark + (k.bright - k.dark) * (0.25 * t + 0.75 * loudest * (0.45 + 0.55 * t)), 0.04); set(vol.gain, loud * on * k.loud * (0.36 + 0.24 * t + 0.4 * loudest), 0.025);
      } };
  }
  const myOut = gain(1.5, main), theirOut = []; let mine = null, others = []; const pans = [0, 1].map(() => { const p = ctx.createStereoPanner(); p.connect(main); return p; });
  for (const p of pans) theirOut.push(gain(1.6, p)); const build = () => { mine?.stop(); for (const o of others) o.stop(); mine = motor(myOut, kind); others = theirOut.map((o) => motor(o, kind)); }; build();
  const wind = gain(0, main); hiss(filter("bandpass", 620, 0.4, wind)); const grass = gain(0, main); hiss(filter("lowpass", 260, 0.6, grass), 0.6); const kerb = gain(0, main), knock = ctx.createOscillator(); knock.type = "sawtooth"; knock.connect(filter("lowpass", 240, 1, kerb)); knock.start(); const tyre = gain(0, main); hiss(filter("bandpass", 1050, 5, tyre), 0.8);
  let quiet = false, alive = false, volume = 1; const level = () => set(main.gain, quiet || !alive ? 0 : volume, 0.05);
  const beep = (f, len, v = 0.22) => { if (quiet) return; const o = ctx.createOscillator(), g = gain(0, main), t = ctx.currentTime; o.type = "triangle"; o.frequency.value = f; o.connect(g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.01); g.gain.setTargetAtTime(0, t + len, 0.05); o.start(t); o.stop(t + len + 0.5); };
  return {
    ctx, beep, get kind() { return kind; }, setSamples(x) { samples = x; real = { wind: loop("szel", main), tyre: loop("gumicsikorgas", main), kerb: loop("razoko", main) }; if (kind === "nova") build(); }, get ready() { return !!samples; }, setKind(id) { if (id === kind || !KINDS.some((k) => k.id === id)) return; kind = id; build(); }, get quiet() { return quiet; }, setVolume(v) { volume = v; level(); }, setQuiet(q) { quiet = q; level(); }, start() { alive = true; level(); }, stop() { alive = false; level(); },
    crash(speed) { const n = ctx.createBufferSource(), g = gain(0, main), t = ctx.currentTime; n.buffer = noise; n.connect(filter("lowpass", 420 + speed * 45, 0.8, g)); g.gain.setValueAtTime(clamp(speed / 22, 0.12, 0.9), t); g.gain.setTargetAtTime(0, t + 0.02, 0.09); n.start(t, Math.random()); n.stop(t + 0.7); },
    /** car: ours; gas 0..1; rivals: [{ car, gas, x: metres to the right, far: metres, closing: m/s towards us }] */
    update(car, gas, rivals, dt) {
      const v = Math.abs(car.v); mine.set(car.v, gas, 1, 1, dt); const road = car.on !== "fu", slip = road ? Math.max(0.35 * soft(0.86, 1.02, car.use ?? 0), soft(0.015, 0.09, car.ex ?? 0), 0.5 * soft(0.85, 1, car.brake)) * soft(8, 20, v) : 0, bump = car.on === "razoko" ? soft(3, 25, v) : 0;
      set(grass.gain, car.on === "fu" ? 0.9 * clamp(v / 22, 0, 1) : 0);
      if (real) { set(real.wind.n.playbackRate, 0.7 + (0.5 * v) / 80, 0.05); set(real.wind.w.gain, 0.9 * (v / 80) ** 2, 0.05); set(real.tyre.w.gain, 0.55 * slip, 0.05); set(real.kerb.w.gain, 0.8 * bump, 0.02); set(real.kerb.n.playbackRate, 0.6 + v / 90, 0.03); set(wind.gain, 0); set(kerb.gain, 0); set(tyre.gain, 0); }
      else { set(wind.gain, 0.3 * (v / 90) ** 2); set(knock.frequency, 12 + v * 0.75); set(kerb.gain, 0.4 * bump); set(tyre.gain, 0.4 * slip, 0.06); }
      rivals.forEach((r, i) => { const near = 1 / (1 + (r.far / 11) ** 2); set(pans[i].pan, clamp(r.x / 7, -0.85, 0.85), 0.05); others[i].set(r.car.v, r.gas, r.far > 130 ? 0 : near, clamp(1 + r.closing / 340, 0.8, 1.25), dt); });
    },
  };
}
