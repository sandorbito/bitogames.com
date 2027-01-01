// The arenas that can be raced: the line of the track, the arena around it, the sector gates and the light. One place for everything that belongs to one arena only.
import { createArena as helix } from "./arena.js";
import { createArena as amber } from "./arena-amber.js";
import { createArena as silva } from "./arena-silva.js";
import { createArena as apex } from "./arena-apex.js";
import { createArena as aurum } from "./arena-aurum.js";
import { createArena as abyss } from "./arena-abyss.js";
export const PALYAK = [
  { id: "nova-helix", nev: "NOVA HELIX", szin: "#6fd0ff", adat: "palya.json", epit: helix, kapuk: [0, 217, 396], feny: { haze: "#343940", fal: "#4a4f57", csik: "#6fd0ff", lampa: "#f2f6ff", nap: 0xf2f6ff } },
  { id: "nova-amber", nev: "NOVA AMBER", szin: "#ffb347", adat: "palya-amber.json", epit: amber, kapuk: [0, 178, 385], feny: { haze: "#453d36", fal: "#524d48", csik: "#ffb347", lampa: "#fff6ea", nap: 0xfff3e2 } },
  { id: "nova-silva", nev: "NOVA SILVA", szin: "#63d98a", adat: "palya-silva.json", epit: silva, kapuk: [0, 224, 427], feny: { haze: "#35443b", fal: "#48544c", csik: "#63d98a", lampa: "#eefff2", nap: 0xf0fff0 } },
  { id: "nova-apex", nev: "NOVA APEX", szin: "#b08cff", adat: "palya-apex.json", epit: apex, kapuk: [0, 217, 428], feny: { haze: "#39344a", fal: "#4b4660", csik: "#b08cff", lampa: "#f5f0ff", nap: 0xf0e8ff } },
  { id: "nova-aurum", nev: "NOVA AURUM", szin: "#f3c765", adat: "palya-aurum.json", epit: aurum, kapuk: [0, 225, 408], feny: { haze: "#8f887a", fal: "#a39c8c", csik: "#ffd98a", lampa: "#fffaf0", nap: 0xfff6e4 } },
  { id: "nova-abyss", nev: "NOVA ABYSS", szin: "#ff8069", adat: "palya-abyss.json", epit: abyss, kapuk: [0, 227, 554], feny: { haze: "#1f3a52", fal: "#2f4a63", csik: "#ff8069", lampa: "#e8f8ff", nap: 0xe6f4ff } },
];
