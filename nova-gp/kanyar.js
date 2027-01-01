// What comes next on the road: the bends of a track, found from its own centre line, so that a new arena needs nothing by hand.
import { STEP } from "./vezetes.js";
const SMALL = (20 * Math.PI) / 180;
/** [{ from, to, mid: points along the line, turn: radians, + is left, tight: the smallest radius in m }], in order. */
export function bendsOf(track) {
  const l = []; let r = null; const close = () => { if (r && Math.abs(r.turn) >= SMALL) l.push(r); r = null; };
  for (let i = 0; i < track.N; i++) { const b = track.bend[i], s = Math.abs(b) < 0.003 ? 0 : Math.sign(b); if (!r || Math.sign(r.turn) !== s) { close(); if (s) r = { from: i, to: i, turn: 0, tight: 1e9 }; } if (r) { r.to = i; r.turn += b * STEP; r.tight = Math.min(r.tight, 1 / Math.abs(b)); } } close();
  for (const b of l) { let t = 0; b.mid = b.to; for (let i = b.from; i <= b.to; i++) if ((t += Math.abs(track.bend[i]) * STEP) >= Math.abs(b.turn) * 0.55) { b.mid = i; break; } } return l;
}
/** The bend to think of at u: the present one until a little after its middle, then the next. far: metres to its beginning, 0 inside. */
export function nextBend(bends, N, u) { if (!bends.length) return null; const b = bends.find((x) => x.mid >= u) ?? bends[0], d = b.from - u; return { bend: b, far: b.mid >= u ? Math.max(0, d * STEP) : (d + N) * STEP }; }
/** An arrow that turns as much as the road does: up, round the bend, and a little further. In a 100 by 100 box. */
export function arrow(turn) {
  const a = Math.min(Math.PI, Math.abs(turn)), s = turn > 0 ? -1 : 1, r = a > 2.2 ? 15 : 24, p = [[0, 30], [0, 0]], n = 10; for (let i = 1; i <= n; i++) { const t = (a * i) / n; p.push([s * r * (1 - Math.cos(t)), -r * Math.sin(t)]); }
  const [x, y] = p.at(-1), dx = s * Math.sin(a), dy = -Math.cos(a), e = [x + dx * 14, y + dy * 14], w = 15, head = [[e[0] + dx * 17, e[1] + dy * 17], [e[0] - dy * w, e[1] + dx * w], [e[0] + dy * w, e[1] - dx * w]]; p.push(e);
  const all = [...p, ...head], box = [0, 1].map((k) => [Math.min(...all.map((q) => q[k])), Math.max(...all.map((q) => q[k]))]), c = box.map(([lo, hi]) => 50 - (lo + hi) / 2), f = (l) => l.map((q) => `${(q[0] + c[0]).toFixed(1)} ${(q[1] + c[1]).toFixed(1)}`).join("L"); return { line: "M" + f(p), head: "M" + f(head) + "Z" };
}
