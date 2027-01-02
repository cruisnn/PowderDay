// Paths are offsets from the park survey, positive to the rider's left.
// Blue follows the lift. Red fans out into the wide shoulder beside the pipe.
import { clamp, lerp, smooth, parkX } from "./land.js";

import { pipeRoute, pipeRoom } from "./pipe.js";

export const LINES = [
  { id: "A", name: "Blue", color: "#0067b2" },
  { id: "B", name: "Red", color: "#d83d27" },
  { id: "H", name: "Pipe", color: "#7954b6" }
];

// [start, end, blue offset, red offset]. Keep the line straight through
// the approach, steel and exit before easing into the next set.
export const STATIONS = [
  [112, 128, 0, 0], [179, 216, 22, -24], [265, 306, 23, -45],
  [362, 411, 22, -53], [482, 535, 23, -41], [619, 669, 22, -51],
  [777, 834, 23, -44], [934, 990, 22, -34], [1086, 1128, 0, 0]
];
export function offsetAt(id, z) {
  if (id === "H") return pipeRoute(z);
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
// Continue the same corduroy across the whole former outer trail.
export const parkExtension = z => 33 * smooth(94, 180, z) * (1 - smooth(935, 1100, z));

// Heading only. No change to position, rotation in the air or speed.
// Look beyond the time it takes the edge to bite and the ski to turn.
export function lineHeading(id, x, z, speed) {
  const reach = clamp(speed * (id === "H" ? .44 : .41), 5, 11);
  return Math.atan2(routeX(id, z + reach) - x, reach);
}
