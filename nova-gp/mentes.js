// The save as a link: the results themselves are in the part after the #, which a browser never sends to any server. No account, no name.
import { FIELD } from "./verseny.js";
const KEY = "m=", NOS = FIELD.map((f) => f.no), sum = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36); };
/** { erem, legjobb, arenak, bajnok } -> text for the link. The finishing orders are the long part: one letter for each car. */
export function pack({ erem, legjobb, arenak, bajnok }) {
  const S = bajnok.szezon, o = { v: 1, erem, legjobb, arenak, bajnok: { ...bajnok, szezon: S && { szint: S.szint, liga: S.liga, futamok: S.futamok.map((f) => f.map((no) => NOS.indexOf(no).toString(36)).join("")) } } };
  const t = btoa(JSON.stringify(o)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); return `${KEY}${t}.${sum(t)}`;
}
/** Back from the link; null when it is not ours or a part of it is missing. What is inside is still checked by the one who takes it. */
export function unpack(hash) {
  const [t, h, more] = hash.replace(/^#/, "").replace(KEY, "").split("."); if (!t || more !== undefined || sum(t) !== h) return null;
  try { const o = JSON.parse(atob(t.replace(/-/g, "+").replace(/_/g, "/"))); if (o?.v !== 1) return null; const S = o.bajnok?.szezon; if (S) S.futamok = S.futamok.map((f) => [...f].map((c) => NOS[parseInt(c, 36)])); return o; } catch { return null; }
}
export const isSave = (hash) => hash.startsWith("#" + KEY);
