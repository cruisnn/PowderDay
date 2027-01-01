// Rideable rock faces on the ungroomed run. The snow mesh, ski physics
// and cliff renderer use the same crest and approach.
import { smooth } from "./land.js";
import { lineX } from "./park.js";
import { RUNS } from "./course.js";

const KINDS = {
  cliff: { high: 3.8, ramp: 19, wide: 8, bend: 1.45, tail: 2.8 },
  drop: { high: 2.6, ramp: 14, wide: 6, bend: 1.6, tail: 2.4 }
};
// [kind, crest z, offset from the expert line]
const CRAGS = [
  ["cliff", 263, -11], ["drop", 364, 10], ["cliff", 476, -13],
  ["drop", 578, 12], ["cliff", 695, -12], ["drop", 801, -12],
  ["cliff", 872, 12], ["drop", 929, -11], ["cliff", 1036, -12],
  ["drop", 1146, 10]
];
const lead = (run, z) => Math.atan((RUNS[run].off(z + 3) - RUNS[run].off(z - 3)) / 6);
const heading = (run, z) => Math.atan((RUNS[run].centre(z + 4) - RUNS[run].centre(z - 4)) / 8);
export const HITS = CRAGS.map(([kind, z, left], i) => {
  const K = KINDS[kind], x = RUNS.gate.centre(z) + left;
  return { ...K, id: "gate-" + i, run: "gate", kind, x, m: Math.tan(heading("gate", z)), z,
    z0: z - K.ramp, z1: z + K.tail, crag: true, across: Math.sign(left), reach: 17 };
});
const riseOf = (j, dx, z) => {
  // The outward shoulder runs into the ridge. The inside end tapers
  // low enough to skim, with a rounded wind lip above the rock.
  const u = Math.abs(dx), d = dx * j.across, end = d < 0 ? 7 : j.reach;
  const span = 1 - smooth(2.5, end, u);
  const cap = j.high * span * (1 + 0.12 * Math.sin(d * 0.72 + j.z) * smooth(0, 5, u));
  const rim = j.z - smooth(1, end, u) * (1 + 0.7 * Math.sin(0.8 * d + j.z));
  if (z < rim) return cap * smooth(j.z0, rim + 2, z) / smooth(j.z0, rim + 2, rim);
  return cap * (1 - smooth(rim, rim + j.tail, z));
};

// Lengthwise wind-scoured ribs above the first tree line. Their top and
// foot are part of the rideable height field. The stone follows that cut.
export const RIBS = [
  { side: -1, start: 123, end: 183, height: 4.4, width: 3.7, offset: 12.5 },
  { side: 1, start: 140, end: 224, height: 7.7, width: 4.7, offset: 14 },
  { side: -1, start: 191, end: 242, height: 3.9, width: 3.5, offset: 16 }
];
export function ribFoot(r, z) {
  return r.offset + 1.8 * Math.sin(z * .13 + r.side) + .45 * Math.cos(z * .39);
}
export function ribHeight(d, z) {
  let h = 0;
  for (const r of RIBS) {
    if (z <= r.start || z >= r.end || d * r.side < 9) continue;
    const w = d * r.side - ribFoot(r, z);
    const bulk = smooth(0, r.width, w) * (1 - smooth(r.width, r.width + 15, w));
    const taper = smooth(r.start, r.start + 17, z) * (1 - smooth(r.end - 15, r.end, z));
    h += r.height * bulk * taper * (.94 + .14 * Math.sin(.34 * z) + .055 * Math.cos(.76 * z));
  }
  return h;
}

// The skier and score tracker still query these on both long runs.
export const LOGS = [], FLAGS = [], LETTERS = [];
export const WORD = "POWDER";
export const logAt = () => null;

// Gaps in the bank below the boundary rope. The snow and trees both
// recede at the same crossings, leaving room to turn into the woods.
export function opening(z) {
  if (z < 650 || z > 1260) return 0;
  return smooth(650, 690, z) * (1 - smooth(1210, 1260, z))
    * smooth(-0.45, 0.65, Math.cos((z - 710) / 24) + 0.47 * Math.sin(z / 13));
}

// Cliff bands are spaced far enough apart that only one can be in range.
const BIN = 16, bins = new Map();
for (const j of HITS) for (let b = Math.floor(j.z0 / BIN); b <= Math.floor(j.z1 / BIN); b++) bins.set(b, j);
export function rise(x, z) {
  const j = bins.get(Math.floor(z / BIN));
  if (!j || z <= j.z0 || z >= j.z1) return 0;
  const dx = x - lineX(j, z);
  return Math.abs(dx) < j.reach ? riseOf(j, dx, z) : 0;
}
export function hitAt(x, z) {
  const j = bins.get(Math.floor(z / BIN));
  return j && z >= j.z0 && z <= j.z + 1.2 && Math.abs(x - lineX(j, z)) < j.wide / 2 + 0.9 ? j : null;
}

// Nothing grows on a takeoff or in its landing zone.
export function kept(x, z, room = 0) {
  if (z < 150 || z > 1330) return false;
  for (const j of HITS) {
    if (z < j.z0 - 14 || z > j.z + 46) continue;
    if (Math.abs(x - lineX(j, z)) < j.wide / 2 + 1.6 + room) return true;
  }
  return false;
}

// where the finely meshed snow has to go, in the same form as the course's own (park.js)
const box = (j, reach, z0, z1, zs, fine = 0.5) => { const a = lineX(j, z0), b = lineX(j, z1); return { x0: Math.min(a, b) - reach, x1: Math.max(a, b) + reach, z0, z1, fine, zs }; };
export const HIT_PATCHES = [
  ...RIBS.flatMap(r => Array.from({ length: Math.ceil((r.end - r.start) / 10) }, (_, i) => {
    const z0 = r.start + 10 * i, z1 = Math.min(z0 + 10, r.end);
    const x = z => RUNS.gate.centre(z) + r.side * (r.offset + r.width / 2);
    return { x0: Math.min(x(z0), x(z1)) - 6, x1: Math.max(x(z0), x(z1)) + 6, z0, z1, fine: .8, zs: [] };
  })),
  ...HITS.map(j => box(j, j.reach, j.z0 - 1, j.z1 + 1, [j.z, j.z1], 0.85))
];
export { lead };
