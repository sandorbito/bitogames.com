// The championship, the garage and the paints, as plain numbers: no picture, no page. Credits are play money, earned by driving only.
import { PALYAK } from "./palyak.js";
export const FUTAMOK = 6, KOROK = 3, PONTOK = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1, 0, 0], LIGAK = ["ujonc", "mester", "nova"], SZINTEK = ["konnyu", "kozepes", "nehez"];
/** Prize of a race by place, of a season by place (the first three), and how much more the harder rivals pay. */
export const DIJ = [1000, 850, 750, 650, 580, 520, 460, 410, 360, 320, 280, 250], KUPA = [2000, 1200, 800], SZORZO = { konnyu: 1, kozepes: 1.2, nehez: 1.4 };
export const RESZEK = ["motor", "fek", "gumi", "szarny"], ARAK = [300, 600, 1000, 1500, 2200], TETO = ARAK.length;
/** What the parts do to the car; l: the level of each part, 0..5, for the rivals also between two levels. Level 0 is exactly the car of the quick race. */
export const hangol = (l) => ({ motor: 1 + 0.04 * l.motor, fek: 1 + 0.09 * l.fek, gumi: 1 + 0.02 * l.gumi, szarny: 1 + 0.05 * l.szarny, leg: 1 - 0.01 * l.szarny });
/** The rivals build their cars too: their level at the first and at the last race of a season, league by league. */
export const RIVALIS = [[0.5, 2.5], [3, 4.8], [5.2, 6.4]];
export const rivalis = (B) => { const s = B.szezon, [a, b] = RIVALIS[s.liga], l = a + ((b - a) * Math.min(s.futamok.length, FUTAMOK - 1)) / (FUTAMOK - 1); return hangol(Object.fromEntries(RESZEK.map((r) => [r, l]))); };
export const ures = () => ({ kredit: 0, reszek: Object.fromEntries(RESZEK.map((r) => [r, 0])), festes: "jegkek", liga: 0, hanyadik: 0, szezon: null, kupak: [] });
export const palyaja = (n) => PALYAK[n % PALYAK.length];
export const ara = (B, r) => (B.reszek[r] < TETO ? ARAK[B.reszek[r]] : null);
export const vesz = (B, r) => { const a = RESZEK.includes(r) ? ara(B, r) : null; if (a === null || B.kredit < a) return false; B.kredit -= a; B.reszek[r]++; return true; };
export const indit = (B, szint) => { B.hanyadik++; B.szezon = { szint, liga: B.liga, futamok: [], hely: null }; };
/** The table: points, then more first places, more second places and so on. */
export function tabla(B, field) {
  const l = field.map((f) => ({ no: f.no, colour: f.colour, pont: 0, helyek: field.map(() => 0) }));
  for (const sor of B.szezon?.futamok ?? []) sor.forEach((no, i) => { const x = l.find((y) => y.no === no); x.pont += PONTOK[i]; x.helyek[i]++; });
  return l.sort((a, b) => { if (a.pont !== b.pont) return b.pont - a.pont; const i = a.helyek.findIndex((h, j) => h !== b.helyek[j]); return i < 0 ? 0 : b.helyek[i] - a.helyek[i]; });
}
/** The start: who is in form today starts in front and is a little quicker; the player starts last. The same race has the same start when it is begun again. */
export function mezony(B, field) { let s = (B.hanyadik * 97 + B.szezon.futamok.length * 31 + 7) * 16807 % 2147483647; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; rnd(); return [...field.slice(0, -1).map((f, i) => [i + rnd() * 9, f]).sort((a, b) => a[0] - b[0]).map((x) => x[1]), field.at(-1)]; }
/** A finished race. sor: starting numbers in the order of the finish. Gives back what the player got for it. */
export function rogzit(B, sor, field) {
  const S = B.szezon, no = field.at(-1).no, hely = sor.indexOf(no), dij = (x) => Math.round((x * SZORZO[S.szint]) / 10) * 10, r = { pont: PONTOK[hely], kredit: dij(DIJ[hely]), vege: null };
  S.futamok.push([...sor]); B.kredit += r.kredit; if (S.futamok.length < FUTAMOK) return r;
  S.hely = tabla(B, field).findIndex((x) => x.no === no) + 1; const k = S.hely <= 3 ? dij(KUPA[S.hely - 1]) : 0; B.kredit += k; r.vege = { hely: S.hely, kredit: k };
  if (S.hely <= 3) { B.kupak.push({ liga: S.liga, hely: S.hely, szint: S.szint }); B.liga = Math.min(LIGAK.length - 1, Math.max(B.liga, S.liga + 1)); } return r;
}
/** Kept data of any age or damage: only what makes sense comes back. */
export function rendbe(o, field) {
  const B = ures(), x = Object(o), whole = (v, a, b) => Number.isInteger(v) && v >= a && v <= b, nos = field.map((f) => f.no).sort().join(), R = Object(x.reszek), S = x.szezon;
  if (whole(x.kredit, 0, 1e7)) B.kredit = x.kredit; for (const r of RESZEK) if (whole(R[r], 0, TETO)) B.reszek[r] = R[r]; if (whole(x.liga, 0, LIGAK.length - 1)) B.liga = x.liga; if (whole(x.hanyadik, 0, 1e6)) B.hanyadik = x.hanyadik; if (FESTESEK.some((f) => f.id === x.festes)) B.festes = x.festes;
  if (Array.isArray(x.kupak)) B.kupak = x.kupak.filter((k) => k && whole(k.liga, 0, LIGAK.length - 1) && whole(k.hely, 1, 3) && SZINTEK.includes(k.szint)).map(({ liga, hely, szint }) => ({ liga, hely, szint }));
  if (S && SZINTEK.includes(S.szint) && whole(S.liga, 0, LIGAK.length - 1) && Array.isArray(S.futamok) && S.futamok.length <= FUTAMOK && S.futamok.every((f) => Array.isArray(f) && f.every((n) => typeof n === "string") && [...f].sort().join() === nos)) { B.szezon = { szint: S.szint, liga: S.liga, futamok: S.futamok.map((f) => [...f]), hely: null }; if (S.futamok.length === FUTAMOK) B.szezon.hely = tabla(B, field).findIndex((t) => t.no === field.at(-1).no) + 1; }
  return B;
}
/** The paints of the player's car. szin: the four paints of the model; minta: what the button shows; kell: how it is earned, e: { arany(arena), gyozelem(arena), dobogo, kupa(league, place) } */
export const FESTESEK = [
  { id: "jegkek", minta: ["#1b1f23", "#38b6ee"], szin: {}, kell: () => true },
  { id: "tuz", minta: ["#d3261a", "#ffb02e"], szin: { karbon: 0xa81a12, "karbon-festett": 0xd3261a, "szalcsiszolt-fem": 0x7d0f0a, jegkek: 0xffb02e, rez: 0xffcf6a }, kell: (e) => e.dobogo() },
  { id: "gleccser", minta: ["#eef6fb", "#1f8fe0"], szin: { karbon: 0xd4e2ec, "karbon-festett": 0xeef6fb, "szalcsiszolt-fem": 0xbcd3e2, jegkek: 0x1f8fe0, rez: 0x6fd0ff, sotetszam: true }, kell: (e) => e.arany("nova-helix") },
  { id: "borostyan", minta: ["#f08a1c", "#2a1d10"], szin: { karbon: 0x23201d, "karbon-festett": 0xf08a1c, "szalcsiszolt-fem": 0x5a3413, jegkek: 0xffe0a0, rez: 0xffb347, sotetszam: true }, kell: (e) => e.arany("nova-amber") },
  { id: "smaragd", minta: ["#0c8a57", "#b7f5d0"], szin: { karbon: 0x086b43, "karbon-festett": 0x0c8a57, "szalcsiszolt-fem": 0x07402a, jegkek: 0xb7f5d0, rez: 0xe8c14a }, kell: (e) => PALYAK.filter((p) => e.gyozelem(p.id)).length >= 2 },
  { id: "ibolya", minta: ["#6a35d9", "#ff7ae0"], szin: { karbon: 0x4a22a6, "karbon-festett": 0x6a35d9, "szalcsiszolt-fem": 0x2b1466, jegkek: 0xff7ae0, rez: 0xc9a8ff }, kell: (e) => e.kupa(0, 3) },
  { id: "krom", minta: ["#c9d2da", "#ff3d5a"], szin: { karbon: 0x9aa6b0, "karbon-festett": 0xc9d2da, "szalcsiszolt-fem": 0x8a949d, jegkek: 0xff3d5a, rez: 0xffffff, fenyes: true, sotetszam: true }, kell: (e) => e.kupa(1, 3) },
  { id: "arany", minta: ["#e2b02c", "#fff3c4"], szin: { karbon: 0xb8871a, "karbon-festett": 0xe2b02c, "szalcsiszolt-fem": 0x9a6b10, jegkek: 0xfff3c4, rez: 0xffffff, fenyes: true, sotetszam: true }, kell: (e) => e.kupa(2, 1) },
];
