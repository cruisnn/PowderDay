// What there is to do on the two long runs, as pure maths: snow built up to jump off, logs to slide, pairs of flags to
// ride between and six letters to find. No three.js in here, so a whole run can be ridden and scored in Node.
// Facing downhill (+z), +x is the rider's left. hitscene.js draws all of this, terrain.js puts the snow in the ground.
import { clamp, lerp, smooth, heightAt } from "./land.js";
import { lineX } from "./park.js";
import { RUNS } from "./course.js";

// ---------- jumps ----------
// high: metres from the hill to the lip. ramp: metres of ramp. wide: across the lip. The ramp curves up, so the snow throws you.
const KINDS = {
  kicker: { high: 1.35, ramp: 8, wide: 5.5, bend: 1.9, tail: 1.5 },       // shaped by hand beside the piste
  booter: { high: 2.05, ramp: 10.5, wide: 7, bend: 1.9, tail: 2.2 },      // the big one (backcountry only)
  roller: { high: 1.05, ramp: 9, wide: 13, bend: 0, tail: 9 },            // a broad wave in the snow across the run: no lip, natural flow
  crest: { high: 1.25, ramp: 11, wide: 11, bend: 0, tail: 13 },           // a natural sloping snow crest that rolls smoothly downhill
  bump: { high: 0.78, ramp: 6.5, wide: 7.5, bend: 0, tail: 7.5 },         // a natural off-centre sloping snow bump
  lip: { high: 1.5, ramp: 7.5, wide: 8, bend: 1.7, tail: 2.2 },           // a wind lip: soft, wide, in the powder
  side: { high: 0.95, ramp: 9.5, wide: 6, bend: 0, tail: 8.5 },           // a natural wind-drifted swell on the bank beside the piste
  pillow: { high: 1.0, ramp: 4.5, wide: 4.5, bend: 1.5, tail: 1.6 }       // a boulder or a stump with a metre of snow on its head
};
// [run, kind, z of the crest or lip, metres to the left of the middle of the run]
// Main groomed run carries only natural sloping bumps, rollers, crests and side banks (no built jumps).
const JUMPS = [
  ["groomed", "bump", 196, 7], ["groomed", "roller", 292, 0], ["groomed", "crest", 372, -6], ["groomed", "bump", 486, 8],
  ["groomed", "roller", 590, 0], ["groomed", "roller", 616, 0], ["groomed", "crest", 708, 4], ["groomed", "bump", 838, -5],
  ["groomed", "roller", 930, 0], ["groomed", "crest", 1016, -3], ["groomed", "bump", 1128, 4], ["groomed", "crest", 1236, -2],
  ["gate", "lip", 214, 0], ["gate", "lip", 306, 6], ["gate", "pillow", 408, -4], ["gate", "pillow", 424, -4], ["gate", "pillow", 440, -4],
  ["gate", "lip", 528, 0], ["gate", "pillow", 636, 1], ["gate", "pillow", 654, 1], ["gate", "lip", 752, 0], ["gate", "booter", 872, 0],
  ["gate", "pillow", 972, 0], ["gate", "pillow", 990, 0], ["gate", "lip", 1078, 0], ["gate", "booter", 1206, 0],
  // natural wind-drifted snow swells along the bank beside the piste
  ["groomed", "side", 232, -27], ["groomed", "side", 318, -27], ["groomed", "side", 448, -27],
  ["groomed", "side", 738, 15.5], ["groomed", "side", 876, 15.5], ["groomed", "side", 1046, 15.5], ["groomed", "side", 1168, 15.5], ["groomed", "side", 1204, -15.5]
];
const lead = (run, z) => Math.atan((RUNS[run].off(z + 3) - RUNS[run].off(z - 3)) / 6);
const heading = (run, z) => Math.atan((RUNS[run].centre(z + 4) - RUNS[run].centre(z - 4)) / 8);
const sides = (h) => 0.7 + h * 1.15;
export const HITS = JUMPS.map(([run, kind, z, left], i) => {
  const K = KINDS[kind], x = RUNS[run].centre(z) + left;
  // m: how far it leans to the side for each metre down the hill, so its ramp lies along the run where the run bends
  return { ...K, id: run + "-" + i, run, kind, x, m: Math.tan(heading(run, z)), z, z0: z - K.ramp, z1: z + K.tail, reach: K.wide / 2 + sides(K.high) };
});
const riseOf = (j, u, z) => {
  const s = z - j.z0;
  if (s <= 0 || z >= j.z1) return 0;
  let h;
  if (!j.bend) h = j.high * (0.5 - 0.5 * Math.cos(Math.PI * 2 * s / (j.ramp + j.tail)));
  else if (z <= j.z) h = j.high * Math.pow(s / j.ramp, j.bend);
  else { const t = (z - j.z) / j.tail; h = j.high * (1 - t) * (1 - t * 0.35); }
  const w = j.wide / 2;
  return u <= w ? h : h * (1 - smooth(w, w + sides(j.high), u));
};

// ---------- logs ----------
// A fallen birch, trimmed and set in the snow: ride straight up onto it and it carries you. The same numbers as a rail on the slopestyle course.
const log = (run, z, left, len, i) => {
  const L = { id: "log-" + i, name: "Birch log", size: "M", kind: "log", run, len, hw: 0.17, cw: 0.95, x: RUNS[run].centre(z) + left, m: Math.tan(lead(run, z + len / 2)), z, section: "", h0: 0.42, R: 4.2, wide: 1.1 };
  L.top = () => L.h0;
  L.ramp = (s) => s < 0 ? L.h0 * smooth(-L.R, -0.3, s) : L.h0 * (1 - smooth(0.3, 1.8, s));
  L.z0 = z - L.R; L.z1 = z + 1.8; L.reach = L.wide + 1.1;
  return L;
};
export const LOGS = [log("groomed", 246, -10, 9, 0), log("groomed", 430, 10, 10, 1), log("groomed", 772, -7, 9, 2), log("groomed", 1072, 6, 10, 3), log("gate", 480, 5, 9, 4), log("gate", 820, 3, 9, 5)];
const logRise = (L, u, z) => z <= L.z0 || z >= L.z1 ? 0 : L.ramp(z - L.z) * (1 - smooth(L.wide, L.wide + 1, u));

// Everything that lifts the snow, in order down the hill, in bins a quick look can find
const BIN = 16, bins = new Map();
for (const j of [...HITS, ...LOGS]) for (let b = Math.floor(j.z0 / BIN); b <= Math.floor((j.z1 + (j.len || 0)) / BIN); b++) { if (!bins.has(b)) bins.set(b, []); bins.get(b).push(j); }
// metres of built snow above the hill's own here
export function rise(x, z) {
  const list = bins.get(Math.floor(z / BIN));
  if (!list) return 0;
  let h = 0;
  for (const j of list) {
    const u = Math.abs(x - lineX(j, z));
    if (u < j.reach) h = Math.max(h, j.len ? logRise(j, u, z) : riseOf(j, u, z));
  }
  return h;
}
// the log lying past (x, z), near enough to be drawn onto it
export function logAt(x, z) {
  const list = bins.get(Math.floor(z / BIN));
  if (list) for (const j of list) if (j.len && z >= j.z && z <= j.z + j.len && Math.abs(x - lineX(j, z)) < j.cw) return j;
  return null;
}
// the jump whose ramp you are on, and how far it is to the lip
export function hitAt(x, z) {
  const list = bins.get(Math.floor(z / BIN));
  if (list) for (const j of list) if (!j.len && z >= j.z0 && z <= j.z + (j.bend ? 1.2 : 2) && Math.abs(x - lineX(j, z)) < j.wide / 2 + 0.9) return j;
  return null;
}

// Nothing grows where you take off, where you come down, or along a log.
export function kept(x, z, room = 0) {
  if (z < 150 || z > 1330) return false;
  for (const j of HITS) {
    if (z < j.z0 - 14 || z > j.z + 46) continue;
    if (Math.abs(x - lineX(j, z)) < j.wide / 2 + 1.6 + room) return true;
  }
  for (const L of LOGS) if (z > L.z - 12 && z < L.z + L.len + 12 && Math.abs(x - lineX(L, z)) < 2.6 + room) return true;
  return false;
}

// ---------- the flags ----------
// Pairs of flags on the piste. Ride between them, left and right in turn, and the string of them is worth more each time.
const GATES = [120, 146, 172, 226, 262, 326, 400, 458, 516, 546, 652, 676, 744, 800, 866, 896, 962, 988, 1044, 1100, 1160, 1190, 1268, 1296, 1324];
export const FLAGS = GATES.map((z, i) => {
  const half = RUNS.groomed.half(z), side = (i % 2 ? 1 : -1) * Math.min(half * 0.42, 9);
  return { i, run: "groomed", z, x: RUNS.groomed.centre(z) + side, half: 3.1 };
});

// ---------- the letters ----------
export const WORD = "POWDER";
const SPOTS = { groomed: [[158, -13], [276, 14], [420, -15], [628, 12], [904, -8], [1180, 9]], gate: [[180, 9], [352, -9], [502, 9], [708, -7], [918, 7], [1130, -6]] };
export const LETTERS = Object.entries(SPOTS).flatMap(([run, list]) => list.map(([z, left], i) => ({ i, run, letter: WORD[i], z, x: RUNS[run].centre(z) + left })));

// where the finely meshed snow has to go, in the same form as the course's own (park.js)
const box = (j, reach, z0, z1, zs) => { const a = lineX(j, z0), b = lineX(j, z1); return { x0: Math.min(a, b) - reach, x1: Math.max(a, b) + reach, z0, z1, fine: 0.5, zs }; };
export const HIT_PATCHES = [
  ...HITS.map((j) => box(j, j.reach, j.z0 - 1, j.z1 + 1, j.bend ? [j.z, j.z1] : [])),
  ...LOGS.map((L) => box(L, L.reach, L.z0 - 1, L.z1 + 1, [L.z]))
];
export { lead };
