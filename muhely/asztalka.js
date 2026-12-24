// The one picture that stays the same through the game: memory = desk, storage = cupboard, processor = the boy who works.
// Thoth's painted corner, Aphrodité's boy, desk and sheets (made by eszkoz/festett.py).
import { AT, SIZE } from "./helyek.js";
const $ = (id) => document.getElementById(id), wait = (ms) => new Promise((r) => setTimeout(r, ms));
let run = 0;
const pic = (n, c = "", dx = 0) => { const [x, y, w, h] = AT["m-" + n]; return `<image class="${c}" href="kep/m-${n}.webp" x="${x + dx}" y="${y}" width="${w}" height="${h}"/>`; };
const place = (i, room) => [room > 5 ? -455 + i * 130 : -281 + i * 140.5, 0]; // the holder of sheet i, from the middle of the desk
/** The room is drawn as high as the stage: the ceiling goes up, the plain part of the wall (rows CUT) grows between. No frame, no card. */
const CUT = [342, 368], LEFT = 385, WIDE = 1262;
function picture(room, w, h) {
  const high = Math.max(620, (WIDE * h) / w), floor = Math.min(330, Math.max(0, high - 941) * 0.3), up = Math.max(0, high - 941 - floor), top = high < 941 ? 941 - high : -up, slice = (y, sh, a, b) => `<svg x="0" y="${a}" width="${SIZE[0]}" height="${b - a}" viewBox="0 ${y} ${SIZE[0]} ${sh}" preserveAspectRatio="none"><image href="kep/sarok.webp" width="${SIZE[0]}" height="${SIZE[1]}" preserveAspectRatio="none"/></svg>`;
  return `<svg viewBox="${LEFT} ${top} ${WIDE} ${high}" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${slice(0, CUT[0], -up, CUT[0] - up + 1)}${slice(CUT[0], CUT[1] - CUT[0], CUT[0] - up, CUT[1] + 1)}${slice(CUT[1], 690 - CUT[1], CUT[1], 691)}${slice(690, 251, 690, 941 + floor)}
<g id="mester">${pic("fiu", "nyugodt")}${pic("fiu-oh", "oh")}</g>${pic(room > 5 ? "asztal10" : "asztal5")}
${[0, 1, 2, 3, 4, 5].map((i) => `<g class="lap" style="opacity:0;transform:translate(${i < room ? place(i, room)[0] : 395}px,-130px)">${pic("lap" + i)}</g>`).join("")}${[4, 5].map((i) => `<g class="foldon" id="fold${i}" style="opacity:0">${pic("fold" + i)}</g>`).join("")}
<g id="varj" style="transform:translate(1230px,190px) scale(0)"><circle r="74" fill="#fbf4e8" stroke="#8a5a34" stroke-width="10"/><path d="M0-40v40l27 17" fill="none" stroke="#6b4708" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/></g></svg>`;
}
const mid = (n) => { const [x, y, w, h] = AT["m-" + n]; return [x + w / 2, y + h / 2]; };
export const desk = {
  stop() { run++; $("asztalka").hidden = true; },
  /** Six sheets come down to the desk. room = how many fit. The boy stays where he is: what has no place falls to the floor. */
  async play(room, still) {
    const me = ++run, box = $("asztalka"); box.hidden = false; box.innerHTML = picture(room, box.clientWidth || 390, box.clientHeight || 600);
    const laps = [...box.querySelectorAll(".lap")], m = box.querySelector("#mester"), clock = box.querySelector("#varj"), oh = (on) => m.classList.toggle("meglepve", on), pause = async (ms) => { if (!still) await wait(ms); return me === run; };
    const move = (e, x, y, t = "", ms = 420, ease = "ease-out") => { e.style.transition = still ? "none" : `transform ${ms}ms ${ease}, opacity .18s`; e.style.opacity = 1; e.style.transform = `translate(${x}px,${y}px) ${t}`; };
    /** Over the edge of the desk, then down, faster and faster; there it lies. */
    const fall = async (i) => {
      const [x0, y0] = mid("lap" + i), [x1, y1] = mid("fold" + i), lies = box.querySelector("#fold" + i); if (i === 4) { move(laps[i], 395, -26, "rotate(12deg)", 340); if (!(await pause(340))) return false; }
      move(laps[i], x1 - x0, y1 - y0, `rotate(${i === 5 ? 62 : 96}deg) scale(1,.55)`, 520, "cubic-bezier(.5,0,.9,.6)"); if (!(await pause(500))) return false; laps[i].style.transition = "none"; laps[i].style.opacity = 0; lies.style.opacity = 1; return true;
    };
    const lift = async (i, k) => { box.querySelector("#fold" + i).style.opacity = 0; laps[i].style.opacity = 1; move(laps[i], place(k, room)[0] + 60, -150, "", 620, "ease-in-out"); if (!(await pause(620))) return false; move(laps[i], ...place(k, room), "", 260); return pause(300); };
    await wait(60); for (let i = 0; i < Math.min(6, room); i++) { move(laps[i], ...place(i, room)); if (!(await pause(460))) return; }
    if (room > 5) { await pause(900); return; }
    move(laps[5], 395, -10, "rotate(8deg)"); if (!(await pause(430))) return; oh(true); if (!(await fall(5)) || !(await pause(1000))) return; // no place for the sixth
    oh(false); clock.style.transform = "translate(1230px,190px)"; if (!(await pause(400)) || !(await fall(4)) || !(await lift(5, 4))) return; oh(true); await pause(900); // to work with it, another one has to go: that takes time
  },
};
