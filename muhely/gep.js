// The safety of the machine: running, plugged in, charge left, strap on the wrist, side panel. Pure rules, like ules.js.
// Nobody can reach the inside unless it is off, unplugged, discharged and the strap is on.

export const power = (trial) => ({ run: !trial, plugged: true, charge: true, esd: false, open: false, boots: 0 }); // the trial machine is off, but still plugged in

/** What stands between the hand and the inside? The first reason, or null. */
export const danger = (p) => (p.run ? "FB_POWER_ON" : p.plugged ? "FB_PLUGGED" : p.charge ? "FB_RESIDUAL" : !p.esd ? "FB_ESD" : null);
export const inside = (p) => p.open && !danger(p);

function run(p, a) {
  switch (a) {
    case "off": if (!p.run) return "ALREADY"; p.run = false; return null;
    case "unplug": if (p.run) return "FB_POWER_ON"; if (!p.plugged) return "ALREADY"; p.plugged = false; return null;
    case "hold": // the power button, held down
      if (p.run) return "FB_POWER_ON"; if (p.plugged) return p.open ? "FB_CASE_OPEN" : "STARTS"; if (!p.charge) return "ALREADY"; p.charge = false; return null;
    case "strap": if (p.esd) return "ALREADY"; p.esd = true; return null;
    case "open": { if (p.open) return "ALREADY"; const no = danger(p); if (no) return no; p.open = true; return null; }
    case "close": if (!p.open) return "ALREADY"; p.open = false; return null;
    case "plug": if (p.open) return "FB_CASE_OPEN"; if (p.plugged) return "ALREADY"; p.plugged = true; p.charge = true; p.esd = false; return null; // back in the wall: everything has to be done again before the next opening
    case "on": if (p.open) return "FB_CASE_OPEN"; if (!p.plugged) return "FB_NO_POWER"; if (p.run) return "ALREADY"; p.run = true; p.boots++; return null;
  }
  return "UNKNOWN";
}
/** Returns null when done, "STARTS" when holding the button started the machine, else the reason why not. */
export function safety(p, a) { const no = run(p, a); if (no === "STARTS") { p.run = true; return no; } return no; }
