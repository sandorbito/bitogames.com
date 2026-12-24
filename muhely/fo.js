// Opens the workshop: language, picture, lesson and shop. One canvas, two benches.
import { createScene } from "./szinter.js";
import { createLesson } from "./jatek.js";
import { createShop } from "./uzlet.js";
import { sound } from "./hang.js";
import { createView } from "./nezet.js";

const $ = (id) => document.getElementById(id), q = new URLSearchParams(location.search), HAS = ["hu", "en", "zh"], keep = (k, v) => { try { localStorage.setItem("bito-muhely-" + k, v); } catch { /* not allowed here */ } }, kept = (k) => { try { return localStorage.getItem("bito-muhely-" + k); } catch { return null; } };
const code = [q.get("nyelv"), kept("nyelv"), ...(navigator.languages || [navigator.language]).map((l) => l.slice(0, 2))].find((l) => HAS.includes(l)) || (HAS.includes("en") ? "en" : "hu"); document.documentElement.lang = code; sound.on = kept("hang") !== "ki";
let words;
try {
  words = await Promise.all([import(`./nyelv/${code}.js`), import(`./nyelv/bolt-${code}.js`)]); const [LT, T] = words.map((m) => m.default); document.title = LT.title;
  const S = await createScene($("kep"), { still: q.has("kep") }); let b = null; const build = () => (b ||= import("./szerelo.js").then((m) => m.createBuild(S.kit)).catch((e) => { b = null; throw e; }));
  let shop; const lesson = createLesson(S, LT, { leave: () => shop.lessonDone(), ended: (r) => shop.lessonEnd(r) }), openLesson = (id, jump) => lesson.job(id, jump);
  shop = createShop(S, T, { openLesson, build, language: { has: HAS, keep, set(l) { keep("nyelv", l); q.set("nyelv", l); location.replace(location.pathname + "?" + q); /* the front page sends its own language in the address: the choice made here replaces it */ } } });
  document.addEventListener("click", (e) => { const t = e.target.closest("[data-act]"); if (t && t.getAttribute("aria-disabled") !== "true") (lesson.active ? lesson.go : shop.act)(t.dataset.act); });
  document.addEventListener("contextmenu", (e) => { if (e.target.closest("[data-hold], #nyomok")) e.preventDefault(); });
  const layout = () => { lesson.layout(); shop.layout(); }; addEventListener("resize", () => { layout(); if (lesson.active) S.snap(); else shop.stage?.b.snap(); }); document.fonts?.ready.then(() => { layout(); if (lesson.active) S.snap(); });
  if (["lecke", "ram", "proba"].some((k) => q.has(k))) { shop.leave(); openLesson(q.has("proba") ? "proba" : "ilka", q.has("ram")); } else shop.open();
  const view = createView($("kep"), $("nezet"), () => (lesson.active ? (lesson.g ? S : null) : shop.bench), LT.view);
  let last = performance.now(); const loop = (t) => { const dt = Math.min(0.05, Math.max(0, (t - last) / 1000)); last = t; if (lesson.active) { if (S.tick(dt)) lesson.marks(); } else shop.frame(dt); view.frame(); requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  window.muhely = { get g() { return lesson.g; }, get phase() { return lesson.phase; }, get busy() { return lesson.busy; }, get p() { return lesson.p; }, S, shop, lesson, view, T: LT };
} catch (e) { console.error(e); document.body.insertAdjacentHTML("beforeend", `<p id="hiba" style="position:fixed;inset:auto 16px 45%;padding:16px;background:#fbf4e8;border-radius:14px">${words?.[0].default.fail || "Hiba / Error"}</p>`); }
