// The rules of seating a memory module. No picture, no sound: only what is true in the world.
// Every order either changes the world or answers with a feedback id (FB_*) and leaves everything as it was.

export const MODULES = {
  r1: { type: "ddr4", size: "dimm", gb: 8, model: "ddr4_8" },
  r2: { type: "ddr4", size: "dimm", gb: 16, model: "ddr4_16" },
  r3: { type: "ddr5", size: "dimm", gb: 8, model: "ddr5_8" },
  // the trial: same colour, no printed type
  p1: { type: "ddr4", size: "dimm", gb: 8, model: "sima_ddr4" },
  p3: { type: "ddr5", size: "dimm", gb: 8, model: "sima_ddr5" },
  p6: { type: "ddr5", size: "sodimm", gb: 16, model: "sima_laptop" },
};

/** Where the notch and the ridge are, from the middle. The side is the real one, the distance is made larger on purpose:
 * really it is 5.575 mm (DDR4), 1.425 mm (DDR5) and -1.25 mm (laptop DDR5), from Micron's drawings (Hermész, #4729). */
export const NOTCH = { ddr4: 0.14, ddr5: 0.03, laptop: -0.12 };

export const MACHINES = {
  ilka: { board: "lap_ddr4_4", type: "ddr4", size: "dimm", latches: 2, slots: ["A1", "A2", "B1", "B2"], xs: [0.42, 0.575, 0.73, 0.885], two: ["A2", "B2"], inside: { A2: "r1" }, tray: ["r1", "r2", "r3"], trial: false },
  proba: { board: "lap_ddr5_2", type: "ddr5", size: "dimm", latches: 1, slots: ["A", "B"], xs: [0.5, 0.68], two: ["A", "B"], inside: { A: "p3" }, tray: ["p1", "p6", "p3"], trial: true },
};

/** A new job on a machine. rnd decides which way round a module comes to the hand. */
export function start(id, rnd = Math.random) {
  const m = MACHINES[id];
  return { id, m, rnd, hand: null, sel: -1, picks: 0, errors: 0, help: 0, top: 0, firstPick: null, log: [],
    slots: m.slots.map((s) => ({ id: s, open: false, seat: m.inside[s] ? "full" : "empty", mod: m.inside[s] ? { id: m.inside[s], flip: false } : null })) };
}

const half = (g) => g.slots.findIndex((s) => s.seat === "half");
export const halfAt = half;
export const seated = (g) => g.slots.filter((s) => s.seat === "full").length;
/** Is the job done, and are the modules where the manual wants them? */
export const done = (g) => !g.hand && half(g) < 0 && seated(g) === 2;
export const byManual = (g) => g.slots.every((s) => (s.seat === "full") === g.m.two.includes(s.id));
/** Highest step of the help: on the trial the light would give the answer away. */
export const helpTop = (g) => (g.m.trial ? 2 : 4);

/** Would it go in here? The order of the checks is the order of the lesson. */
export function fits(g, i) {
  const s = g.slots[i], h = g.hand, k = h && MODULES[h.id];
  if (!h) return "NO_HAND";
  if (!s) return "NO_SLOT";
  if (s.mod) return "FULL";
  if (k.size !== g.m.size) return "FB_WRONG_SIZE";
  if (k.type !== g.m.type) return "FB_WRONG_TYPE";
  if (h.flip) return "FB_REVERSED";
  if (!s.open) return "FB_LATCH";
  return null;
}

const MISTAKES = new Set(["FB_WRONG_SIZE", "FB_WRONG_TYPE", "FB_REVERSED", "FB_LATCH", "FB_HALF"]);

function run(g, o) {
  const s = g.slots[o.slot], h = half(g);
  switch (o.type) {
    case "pick": // from the tray; what was in the hand goes back there
      if (!g.m.tray.includes(o.mod)) return "NO_MOD";
      if (h >= 0) return "FB_HALF";
      if (done(g)) return "DONE";
      g.hand = { id: o.mod, flip: g.m.trial ? g.rnd() < 0.5 : g.picks === 0 || g.rnd() < 0.5 }; g.picks++; g.firstPick ??= o.mod; return null; // the very first one is always the wrong way round: turning it is part of the lesson
    case "drop": if (!g.hand) return "NO_HAND"; g.hand = null; return null;
    case "flip": if (!g.hand) return "NO_HAND"; g.hand.flip = !g.hand.flip; return null;
    case "select": if (!s) return "NO_SLOT"; if (h >= 0 && h !== o.slot) return "FB_HALF"; g.sel = o.slot; return null;
    case "latch":
      if (!s) return "NO_SLOT";
      if (h >= 0) return "FB_HALF";
      g.sel = o.slot; s.open = !s.open; if (s.mod) { s.seat = "half"; s.open = true; } return null; // opening it lifts the module a little
    case "insert": {
      const no = fits(g, o.slot); if (no) return no;
      s.mod = g.hand; s.seat = "half"; g.hand = null; g.sel = o.slot; return null;
    }
    case "press": if (!s || s.seat !== "half") return "NO_MOD"; if (!o.both) return "FB_HALF"; s.seat = "full"; s.open = false; return null;
    case "take":
      if (!s?.mod) return "NO_MOD"; if (s.seat !== "half") return "FB_LATCH"; if (g.hand) return "HAND_FULL";
      g.hand = s.mod; s.mod = null; s.seat = "empty"; g.sel = o.slot; return null;
    case "help": if (g.help >= helpTop(g)) return "TOP"; g.help++; g.top = Math.max(g.top, g.help); g.errors = 0; return null;
  }
  return "UNKNOWN";
}

/** Give an order. Returns null when it was done, else the reason. */
export function act(g, o) {
  const no = run(g, o); g.log.push({ op: o.type, slot: o.slot, mod: o.mod, no, help: g.help });
  if (MISTAKES.has(no)) g.errors++;
  if (!no && ["insert", "press", "pick"].includes(o.type)) { g.help = 0; g.errors = 0; } // the next step starts without help
  return no;
}

/** What is the next thing to understand? The help speaks about this. */
export function step(g) {
  if (done(g)) return byManual(g) ? "done" : "place";
  if (half(g) >= 0) return "press";
  if (!g.hand) return "choose";
  const k = MODULES[g.hand.id];
  if (k.size !== g.m.size) return "size";
  if (k.type !== g.m.type) return "type";
  if (g.sel < 0 || g.slots[g.sel].mod) return "slot";
  if (g.hand.flip) return "flip";
  if (!g.slots[g.sel].open) return "latch";
  return "insert";
}
