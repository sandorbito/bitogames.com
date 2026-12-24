// Small workshop sounds, made on the spot: no sound files. Every sound has a visible pair.
let ctx = null, on = true;
const ac = () => { if (!ctx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; ctx = new A(); } if (ctx.state === "suspended") ctx.resume(); return ctx; };
function hit(at, { f = 1800, q = 4, len = 0.05, gain = 0.4, body = 0 } = {}) {
  const c = ac(); if (!c) return; const t = c.currentTime + at, n = Math.floor(c.sampleRate * len), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3;
  const s = c.createBufferSource(), p = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; p.type = "bandpass"; p.frequency.value = f; p.Q.value = q; g.gain.value = gain; s.connect(p).connect(g).connect(c.destination); s.start(t);
  if (body) { const o = c.createOscillator(), h = c.createGain(); o.frequency.setValueAtTime(body, t); o.frequency.exponentialRampToValueAtTime(body * 0.6, t + 0.09); h.gain.setValueAtTime(gain * 0.5, t); h.gain.exponentialRampToValueAtTime(0.001, t + 0.1); o.connect(h).connect(c.destination); o.start(t); o.stop(t + 0.11); }
}
const buzz = (p) => { try { navigator.vibrate?.(p); } catch { /* not on this device */ } };
export const sound = {
  get on() { return on; }, set on(v) { on = v; try { localStorage.setItem("bito-muhely-hang", v ? "be" : "ki"); } catch { /* not allowed here */ } },
  click(n = 2) { if (on) for (let i = 0; i < n; i++) hit(i * 0.075, { f: 2600 - i * 500, gain: 0.9, len: 0.045, body: 210 - i * 30 }); buzz(n === 2 ? [14, 60, 18] : 16); }, // one for each latch
  latch() { if (on) hit(0, { f: 3200, gain: 0.35, len: 0.03 }); buzz(8); },
  touch() { if (on) hit(0, { f: 900, q: 2, gain: 0.5, len: 0.05, body: 150 }); buzz(10); },
  no() { if (on) { hit(0, { f: 420, q: 2, gain: 0.7, len: 0.08, body: 110 }); hit(0.09, { f: 380, q: 2, gain: 0.35, len: 0.06 }); } buzz([22, 40, 12]); },
  turn() { if (on) hit(0, { f: 700, q: 0.7, gain: 0.16, len: 0.16 }); },
};
