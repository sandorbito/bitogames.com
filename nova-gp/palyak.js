// The arenas that can be raced: the line of the track, the arena around it, the sector gates and the light. One place for everything that belongs to one arena only.
import { createArena as helix } from "./arena.js";
import { createArena as amber } from "./arena-amber.js";
export const PALYAK = [
  { id: "nova-helix", nev: "NOVA HELIX", szin: "#6fd0ff", adat: "palya.json", epit: helix, kapuk: [0, 217, 396], feny: { haze: "#343940", fal: "#4a4f57", csik: "#6fd0ff", lampa: "#f2f6ff", nap: 0xf2f6ff } },
  { id: "nova-amber", nev: "NOVA AMBER", szin: "#ffb347", adat: "palya-amber.json", epit: amber, kapuk: [0, 178, 385], feny: { haze: "#453d36", fal: "#524d48", csik: "#ffb347", lampa: "#fff6ea", nap: 0xfff3e2 } },
];
