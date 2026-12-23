// Languages. The code speaks Hungarian: szo("text with {0}", value) gives it in the chosen language.
// Translations: nyelv/en.js and nyelv/zh.js, built by eszkoz/nyelvek.py. "one~many" picks the form for {0}.
export const LANGS = { hu: "Magyar", en: "English", zh: "中文" };
const KEY = "dominium-2060-nyelv", known = (l) => (LANGS[l] ? l : null);
let kept = null; try { kept = localStorage.getItem(KEY); } catch { /* storage is off */ }
const ask = known(new URLSearchParams(location.search).get("lang"));
export const lang = ask || known(kept) || (navigator.languages || []).map((l) => known(l.slice(0, 2))).find(Boolean) || "en";
if (ask) keepLang(ask);
const { texts, names } = lang === "hu" ? { texts: {}, names: null } : await import(`./nyelv/${lang}.js`);
export const LOCALE = { hu: "hu-HU", en: "en-GB", zh: "zh-CN" }[lang];
export function szo(key, ...v) {
  let t = texts[key] ?? key; if (lang !== "hu" && t.includes("~")) t = t.split("~")[+v[0] === 1 ? 0 : 1];
  return v.length ? t.replace(/\{(\d+)\}/g, (_, i) => v[i]) : t;
}
export function keepLang(l) { try { localStorage.setItem(KEY, l); } catch { /* only for now */ } }
/** Saved texts of the exchange are Hungarian too: names like "Kék Bagoly Farm" and the news. */
export const firmName = (n) => { if (lang === "hu") return n; const w = String(n).split(" "); return w.length === 3 && w.every((x) => texts[x]) ? w.map((x) => texts[x]).join(lang === "zh" ? "" : " ") : n; };
export const newsText = (t) => { const m = /^bővült, már (\d+)\. szintű$/.exec(t); return m ? szo("bővült, már {0}. szintű", m[1]) : szo(t); };
/** Names on the map and the fixed texts of the page. */
export function localMap(map) { if (names) { map.countries.forEach((c, i) => { c.n = names.c[i]; }); map.terr.forEach((t, i) => { t.n = names.t[i]; }); map.cities.forEach((c, i) => { c[0] = names.v[i]; }); } return map; }
export function localPage() {
  document.documentElement.lang = lang === "zh" ? "zh-Hans" : lang; if (lang === "hu") return;
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const s = w.currentNode.data, k = s.trim(); if (k && texts[k]) w.currentNode.data = s.replace(k, texts[k]); }
  for (const e of document.body.querySelectorAll("[title], [aria-label]")) for (const a of ["title", "aria-label"]) if (texts[e.getAttribute(a)]) e.setAttribute(a, texts[e.getAttribute(a)]);
}
