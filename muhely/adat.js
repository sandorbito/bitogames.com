// Catalogue and orders (Athéné, terv v2, points 4, 5 and 7). Numbers can be tuned here without touching the rules.
export const PARTS = {
  C1: { kind: "cpu", s: 4, p: 30, w: 65, ig: 5, k: 95 }, C2: { kind: "cpu", s: 4, p: 30, w: 65, ig: 0, k: 75 }, C3: { kind: "cpu", s: 4, p: 50, w: 65, ig: 0, k: 140 }, C4: { kind: "cpu", s: 5, p: 50, w: 65, ig: 10, k: 180 }, C5: { kind: "cpu", s: 5, p: 70, w: 105, ig: 10, k: 270 }, C6: { kind: "cpu", s: 5, p: 90, w: 125, ig: 10, k: 390 },
  A1: { kind: "lap", s: 4, d: 4, slots: 2, big: false, m2: 1, k: 80 }, A2: { kind: "lap", s: 4, d: 4, slots: 4, big: true, m2: 2, k: 115 }, A3: { kind: "lap", s: 5, d: 5, slots: 2, big: false, m2: 1, k: 125 }, A4: { kind: "lap", s: 5, d: 5, slots: 4, big: true, m2: 2, k: 175 },
  R1: { kind: "ram", d: 4, gb: 8, k: 35 }, R2: { kind: "ram", d: 4, gb: 16, k: 60 }, R3: { kind: "ram", d: 5, gb: 8, k: 45 }, R4: { kind: "ram", d: 5, gb: 16, k: 80 }, R5: { kind: "ram", d: 5, gb: 32, k: 150 },
  T1: { kind: "tar", m2: false, gb: 500, fast: true, k: 45 }, T2: { kind: "tar", m2: true, gb: 1000, fast: true, k: 90 }, T3: { kind: "tar", m2: true, gb: 2000, fast: true, k: 165 }, T4: { kind: "tar", m2: false, gb: 4000, fast: false, k: 85 },
  G1: { kind: "gpu", p: 35, len: 200, w: 350, k: 170 }, G2: { kind: "gpu", p: 60, len: 245, w: 550, k: 320 }, G3: { kind: "gpu", p: 80, len: 310, w: 650, k: 480 },
  H1: { kind: "hut", w: 70, h: 70, noise: 3, k: 20 }, H2: { kind: "hut", w: 130, h: 158, noise: 1, k: 50 },
  P1: { kind: "tap", w: 450, k: 50 }, P2: { kind: "tap", w: 650, k: 80 }, P3: { kind: "tap", w: 850, k: 120 },
  D1: { kind: "haz", big: false, len: 250, h: 120, noise: 1, k: 55 }, D2: { kind: "haz", big: true, len: 330, h: 165, noise: 1, k: 75 }, D3: { kind: "haz", big: true, len: 300, h: 165, noise: 0, k: 110 },
};
export const KINDS = ["cpu", "lap", "ram", "tar", "gpu", "hut", "tap", "haz"];
export const PIC = { C1: "cpu4", C2: "cpu4", C3: "cpu4", C4: "cpu5", C5: "cpu5", C6: "cpu5", A1: "lapkicsi", A2: "lapnagy", A3: "lap5", A4: "lap5", R1: "ddr4", R2: "ddr4b", R3: "ddr5", R4: "ddr5", R5: "ddr5", T1: "sata", T2: "m2", T3: "m2", T4: "hdd", G1: "gpu1", G2: "gpu2", G3: "gpu3", H1: "huto1", H2: "huto2", P1: "tap1", P2: "tap2", P3: "tap3", D1: "haz1", D2: "haz2", D3: "haz3" };

const office = { cpu: 25, img: 5, ram: 8, gb: 500 }, game = { cpu: 45, img: 55, ram: 16, gb: 1000, fast: 1000 }, video = { cpu: 70, img: 35, ram: 32, gb: 2000, fast: 1000 };
/** need: what the customer needs. ask: which question tells it (index of the five), wish: one more thing they would be glad of. */
export const ORDERS = [
  { id: "ilka", who: "ilka", type: "lesson", budget: 480, fee: 40, bonus: 30 },
  { id: "bence", who: "bence", type: "build", budget: 480, fee: 60, need: office, ask: { cpu: 0, ram: 0, gb: 1, img: 2 }, wish: { left: 20, ask: 3 }, start: null },
  { id: "zoe", who: "zoe", type: "build", budget: 1100, fee: 110, need: game, ask: { cpu: 0, img: 0, ram: 1, gb: 1 }, wish: { haz: "D1", ask: 2 }, swap: { kind: "ram" }, keep: true },
  { id: "marci", who: "marci", type: "build", budget: 1400, fee: 140, need: video, ask: { cpu: 0, img: 0, ram: 1, gb: 2 }, wish: { noise: 1, ask: 3 }, swap: { kind: "tap" } },
  { id: "rita", who: "rita", type: "fix", budget: 60, fee: 60, list: { cpu: "C4", lap: "A3", ram: "R3", n: 2, tar: ["T2"], gpu: "G1", hut: "H1", tap: "P2", haz: "D2" }, faults: ["ramHalf", "gpuCable", "gpuLoose"] },
  { id: "zoe2", who: "zoe", type: "upgrade", budget: 230, fee: 50, need: { ram: 32 }, from: "zoe" },
  { id: "klub", who: "rita", type: "club", budget: 1900, fee: 180, needs: [office, { cpu: 50, img: 5, ram: 16, gb: 500 }, { cpu: 50, img: 35, ram: 16, gb: 1000, fast: 1000 }], wish: { allRam: 16, ask: 2 } },
];
export const BONUS = 10, RETURN = 15, START = 100, SMALL = 25;
export const UPGRADES = { tabla: 50, macska: 40, kabel: 60, polc: 80, mero: 100, pad: 120, asztal: 180 };
/** What may be behind a light. A light tells the place, never the reason. */
export const CAUSES = { dead: ["mainCable", "tapDead"], cpu: ["cpuCable", "cpuBad"], mem: ["ramHalf", "ramBad", "ramSlot"], img: ["gpuCable", "gpuLoose", "noImage"], sys: ["driveCable", "noSystem"], hot: ["fanCable", "noPaste"] };
export const CAUSE_KIND = { mainCable: "tap", tapDead: "tap", cpuCable: "cpu", cpuBad: "cpu", ramHalf: "ram", ramBad: "ram", ramSlot: "ram", gpuCable: "gpu", gpuLoose: "gpu", noImage: "gpu", driveCable: "tar", noSystem: "tar", fanCable: "hut", noPaste: "hut" };
