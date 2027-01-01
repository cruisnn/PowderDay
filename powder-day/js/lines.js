// Paths are offsets from the park survey, positive to the rider's left.
// Both colours converge on each snow takeoff, then split for the steel.
import { clamp, lerp, smooth, parkX } from "./land.js";

import { pipeRoute, pipeRoom } from "./pipe.js";

export const LINES = [
  { id: "A", name: "Blue", color: "#0067b2" },
  { id: "B", name: "Red", color: "#d83d27" },
  { id: "P", name: "Pump", color: "#007458" },
  { id: "H", name: "Pipe", color: "#7954b6" }
];

// [start, end, blue offset, red offset]. Each pair of successive
// opposite signs makes an X with space to continue on either branch.
export const STATIONS = [
  [112, 129, 0, 0], [176, 205, 9, -9], [258, 285, -9, 9],
  [331, 399, 3, -3], [466, 528, -3.5, 3.5],
  [576, 606, 9, -9], [658, 690, -9, 9],
  [745, 822, 3, -3], [888, 914, -9, 9],
  [948, 1037, 3, -3], [1086, 1128, 0, 0]
];
export function offsetAt(id, z) {
  if (id === "P") return pumpOffset(z);
  if (id === "H") return z < 721 ? pipeRoute(z) : offsetAt("A", z) * smooth(721, 748, z);
  const col = id === "A" ? 2 : 3;
  for (let i = 1; i < STATIONS.length; ++i) {
    const [a, b] = STATIONS[i];
    if (z > b) continue;
    const prev = STATIONS[i - 1];
    const t = clamp((z - prev[1]) / (a - prev[1]), 0, 1);
    return lerp(prev[col], STATIONS[i][col], t ** 3 * (10 - 15 * t + 6 * t * t));
  }
  return 0;
}
export const routeX = (id, z) => parkX(z) + offsetAt(id, z);

// The right shoulder is open all the way into the first trees.
// The boundary closes gradually as both tracks return to the finish.
export const runout = (z) => pipeRoom(z) + 39 * smooth(84, 154, z) * (1 - smooth(946, 1110, z));
const TAU = Math.PI * 2;
const phase = (z) => TAU * ((z - 229) / 143 + 0.065 * Math.sin((z - 229) / 55));
const pumpSpan = (z) => smooth(178, 239, z) * (1 - smooth(905, 966, z));
export function pumpOffset(z) {
  const bend = 8.5 * Math.sin(phase(z)) * pumpSpan(z);
  return (-46 + bend) * smooth(128, 226, z) * (1 - smooth(977, 1092, z));
}
export const pumpDistance = (x, z) => Math.abs(x - routeX("P", z));
// A narrow groomed ribbon with soft powder shoulders.
export function pumpGroom(x, z) {
  if (z < 174 || z > 990 || x > parkX(z) - 8) return 0;
  return smooth(174, 209, z) * (1 - smooth(944, 990, z)) * (1 - smooth(3.8, 6.7, pumpDistance(x, z)));
}
export const onPump = (x, z) => z > 183 && z < 985 && pumpDistance(x, z) < 6.5;

// The three lips and the two connecting rhythm sections count on the
// same best-five card as the main lines. Use the takeoff, not the landing.
export const PUMP_SECTIONS = [
  [225, "First rollers"], [326, "Pump gap"], [444, "Banked turns"],
  [537, "Step-up"], [739, "Last send"]
].map(([gate, name], i) => ({ gate, name, id: "pump-" + (i + 1), size: i === 0 || i === 2 ? "S" : "M" }));
export function pumpSection(x, z) {
  if (!onPump(x, z) || z > 953) return null;
  return PUMP_SECTIONS.findLast(s => z >= s.gate) || null;
}

// Two rolls on each straight, a steeper send on every third pair.
// The bank builds on the outside of the bend as the rollers die away.
export function pumpSnow(d, z) {
  if (z < 178 || z > 966 || d > -18) return 0;
  const u = d - pumpOffset(z), w = Math.abs(u);
  if (w >= 11) return 0;
  const p = phase(z), turn = Math.sin(p), bank = smooth(0.42, 0.98, Math.abs(turn));
  const crest = Math.cos(6 * p + 0.5);
  const big = smooth(0.1, 0.92, Math.cos(p * 2 / 3));
  const n = Math.round(p / Math.PI);
  const send = n === 2 || n === 5 || n === 8;
  const s = (p - n * Math.PI) * 21;
  const lip = send && s > -8 && s < 5
    ? (s < 0 ? 1.98 * ((s + 8) / 8) ** 1.7 : 1.98 * (1 - s / 5) ** 2) : 0;
  const rollers = lip + (0.5 - 0.5 * crest) * (0.78 + big * 0.72) * (1 - bank) * (send ? 0.55 : 1);
  const wall = smooth(0, 7, u * Math.sign(turn));
  // Open a crossing for the outflow of the upper halfpipe.
  const crossing = 1 - .88 * smooth(585, 606, z) * (1 - smooth(628, 650, z));
  return crossing * pumpSpan(z) * (1 - smooth(6, 11, w)) *
    (rollers * (1 - smooth(3, 7, w)) - 0.42 + 0.52 * smooth(2, 6, w) + 3.1 * bank * wall);
}

// Heading only. No change to position, rotation in the air or speed.
// Look beyond the time it takes the edge to bite and the ski to turn.
export function lineHeading(id, x, z, speed) {
  const reach = clamp(speed * (id === "P" || id === "H" ? .44 : .41), 5, 11);
  return Math.atan2(routeX(id, z + reach) - x, reach);
}
