// The player's own view: turn with one finger or the mouse, two fingers or the wheel to come closer and to move. It stays where it was left.
import { icon } from "./ikon.js";

export const LOW = 14, HIGH = 86, FAR = 0.55, NEAR = 4;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), RAD = Math.PI / 180;
/** What the player adds to the view of the game: degrees, times closer, steps on the bench. */
export const plain = () => ({ az: 0, el: 0, zoom: 1, x: 0, z: 0, live: false, key: "" });
export const changed = (v) => Math.abs(v.az) > 1 || Math.abs(v.el) > 1 || Math.abs(v.zoom - 1) > 0.02 || Math.hypot(v.x, v.z) > 0.02;
export const reset = (v) => Object.assign(v, plain(), { key: v.key });

/** The view of the game (a) with the player's part on it. A new place starts from its own size and middle, the turning stays. */
export function mix(a, v, eye) {
  const key = [a.x, a.z, a.w].join(); if (key !== v.key) { v.key = key; v.zoom = 1; v.x = v.z = 0; }
  const round = Math.round(v.az / 360) * 360; if (round) { v.az -= round; eye.az -= round; } // home is always the short way
  return { ...a, x: a.x + v.x, z: a.z + v.z, az: a.az + v.az, el: v.el ? clamp(a.el + v.el, LOW, HIGH) : a.el };
}

/** bench(): the bench on the screen or null ({ view, aim, eye, wake }). */
export function createView(canvas, button, bench, label) {
  const on = new Map(); let shown = null; button.innerHTML = icon("home", 24); button.setAttribute("aria-label", label); button.title = label;
  const turn = (b, dx, dy) => { const v = b.view, a = b.aim(); v.az += dx; v.el = clamp(a.el + v.el + dy, LOW, HIGH) - a.el; b.wake(); };
  const closer = (b, k) => { b.view.zoom = clamp(b.view.zoom * k, FAR, NEAR); b.wake(); };
  const slide = (b, dx, dy) => { const v = b.view, az = b.eye.az * RAD, s = Math.sin(az), c = Math.cos(az), x = dx / b.eye.ppu, y = dy / b.eye.ppu / Math.max(0.35, Math.sin(b.eye.el * RAD)); v.x = clamp(v.x - x * s - y * c, -2.4, 2.4); v.z = clamp(v.z + x * c - y * s, -2.4, 2.4); b.wake(); };
  const middle = () => { const [p, q] = [...on.values()]; return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, d: Math.max(30, Math.hypot(p.x - q.x, p.y - q.y)) }; };
  canvas.addEventListener("pointerdown", (e) => { if (!bench() || on.size > 1) return; try { canvas.setPointerCapture(e.pointerId); } catch { /* tests */ } on.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, far: false, slide: e.button === 2 || e.button === 1 || e.shiftKey }); });
  canvas.addEventListener("pointermove", (e) => {
    const p = on.get(e.pointerId), b = bench(); if (!p || !b) return;
    if (on.size === 2) { const was = middle(); p.x = e.clientX; p.y = e.clientY; const now = middle(); for (const q of on.values()) q.far = true; b.view.live = true; slide(b, now.x - was.x, now.y - was.y); closer(b, now.d / was.d); return; }
    if (!p.far && Math.hypot(e.clientX - p.x0, e.clientY - p.y0) <= 9) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; if (!p.far) { p.far = true; return; } if (b.held) return;
    b.view.live = true; if (p.slide) slide(b, dx, dy); else turn(b, dx * 0.35, dy * 0.3);
  });
  const up = (e) => { on.delete(e.pointerId); if (!on.size) { const b = bench(); if (b) b.view.live = false; } }; for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) canvas.addEventListener(t, up);
  canvas.addEventListener("wheel", (e) => { const b = bench(); if (!b) return; e.preventDefault(); closer(b, Math.exp(-clamp(e.deltaY * (e.deltaMode ? 30 : 1), -120, 120) * 0.0016)); }, { passive: false });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  const home = () => { const b = bench(); if (b) { reset(b.view); b.wake(); } }; button.addEventListener("click", home);
  addEventListener("keydown", (e) => {
    const b = bench(); if (!b || e.ctrlKey || e.altKey || e.metaKey || document.querySelector("dialog[open]")) return; const k = e.key.toLowerCase();
    if (k === "a") turn(b, 12, 0); else if (k === "d") turn(b, -12, 0); else if (k === "w") turn(b, 0, 8); else if (k === "s") turn(b, 0, -8); else if (k === "+") closer(b, 1.15); else if (k === "-") closer(b, 1 / 1.15); else if (k === "0") home();
  });
  return { home, frame() { const b = bench(), s = !!b && changed(b.view); if (s !== shown) { shown = s; button.hidden = !s; } } };
}
