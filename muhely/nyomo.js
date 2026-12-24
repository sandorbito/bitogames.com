// Pressing something home at its two ends (Athéné, #4727): two fingers on the two ends, or one finger held on the middle, where two hands do it together.
// No clock runs. One end alone tips the part and leaves it half in; a slip of the finger is not a mistake.
import { icon } from "./ikon.js";
const REAL = 350, HOLD = 650; // ms: a press that was meant, and how long the middle is held

/** el: the layer over the picture. labels: left, right, middle. tilt(k, 0..1), both(), single(). */
export function createPress(el, labels, { tilt, both, single }) {
  const down = [0, 0]; let timer = 0, over = false; el.innerHTML = labels.map((t, k) => `<button class="nyomo ${k === 2 ? "kozepso" : ""}" data-nyom="${k}" aria-label="${t}">${icon(k === 2 ? "both" : "down", k === 2 ? 40 : 34)}</button>`).join("");
  const kids = [...el.children], finish = () => { if (over) return; over = true; clearTimeout(timer); both(); };
  function end(k, on) {
    if (over || !!down[k] === on) return; kids[k]?.classList.toggle("le", on); const long = performance.now() - down[k] > REAL; down[k] = on ? performance.now() : 0; tilt(k, on ? 1 : 0); if (on && down[1 - k]) finish(); else if (!on && !down[1 - k] && long) single();
  }
  function mid(on) { if (over) return; kids[2]?.classList.toggle("le", on); clearTimeout(timer); tilt(0, on ? 0.5 : 0); tilt(1, on ? 0.5 : 0); if (on) timer = setTimeout(finish, HOLD); }
  kids.forEach((e, k) => {
    const set = (on) => (k === 2 ? mid(on) : end(k, on)); e.addEventListener("pointerdown", (v) => { v.preventDefault(); try { e.setPointerCapture(v.pointerId); } catch { /* a made up finger in the tests */ } set(true); }); for (const t of ["pointerup", "pointercancel"]) e.addEventListener(t, () => set(false));
    e.addEventListener("click", (v) => { if (v.detail === 0) { set(true); if (k < 2) setTimeout(() => set(false), REAL + 60); } }); // a keyboard or a screen reader holds it for the player
    e.addEventListener("contextmenu", (v) => v.preventDefault());
  });
  return { end, mid, finish, get live() { return !over; }, clear() { over = true; clearTimeout(timer); el.innerHTML = ""; },
    /** Put the three pads on the picture: points of the two ends, left first. */
    move(e) { const pad = (c, x, y) => { c.style.left = Math.max(44, Math.min(innerWidth - 44, x)) + "px"; c.style.top = y + "px"; }; kids.forEach((c, k) => (k < 2 ? pad(c, ...e[k]) : pad(c, (e[0][0] + e[1][0]) / 2, (e[0][1] + e[1][1]) / 2 - (Math.abs(e[1][0] - e[0][0]) < 190 ? 92 : 14)))); },
    key(name, on) { if (name === "ArrowLeft") end(0, on); else if (name === "ArrowRight") end(1, on); else if (name === "ArrowDown") mid(on); else return false; return true; } };
}
