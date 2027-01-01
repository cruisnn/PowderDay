// One continuous pass over the upper shoulder. The camera stays fixed, so
// the skier can disappear behind the roll and leave the turn in the frame.
import { clamp, smooth } from "./land.js";
import { RUNS } from "./course.js";

const centre = RUNS.gate.centre;
const entry = 119.1;
const arc = z => centre(z) + 6.8 - 12.3 * smooth(123, 137, z)
  + smooth(137, 159, z) * (5.5 + 3 * Math.sin((z - 150) * .099));
// Approach on the tangent so the grooves enter the shot cleanly.
const entryX = arc(128), entrySlope = (arc(128.1) - arc(127.9)) * 5;
const path = z => z < 128 ? entryX + (z - 128) * entrySlope : arc(z);
const tangent = z => (path(z + .15) - path(z - .15)) / .3;
export function openingView(g, aspect) {
  const wide = smooth(.55, 1.5, aspect);
  const z = 124, x = centre(z) + 2.65 - wide * 1.55;
  return { x, y: g(x,z) + 1.28, z, yaw: .04 + wide * .155,
    pitch: -.204 + wide * .022, fov: 59 - 3 * wide, roll: 0 };
}

export function openingPass(g, line, reveal) {
  const p = { show: true, ride: "ski", air: false, high: 0, crouch: 0, spin: 0, twist: 0,
    vy: 0, tuck: false, slash: 0, sw: false, flip: 0, tip: 0, hit: 0, stun: 0, fallen: 0,
    brake: false, slide: false, steel: false, ice: 0, powder: 1, deep: 1, v: 0 };
  let clock = 0, z = entry, told = false;
  line.clear();
  function step(dt, calm) {
    if (z >= 242) return null;
    clock += dt;
    // Integrate along the arc length of the turn. Keep the track smooth
    // through a long frame and on devices rendering at 30 Hz.
    const speed = 10.6 + 11 * smooth(1.7, 4.3, clock);
    let left = calm ? 200 : speed * dt;
    while (left > 0 && z < 242) {
      const ds = Math.min(left, .22);
      left -= ds;
      z += ds / Math.hypot(1, tangent(z));
      const a = tangent(z);
      const bend = (tangent(z + 1) - tangent(z - 1)) / (2 * Math.pow(1 + a * a, 1.5));
      p.lean = clamp(7 * bend, -.94, .94);
      line.put(z, path(z), a, -p.lean, 1);
    }
    const x = path(z);
    p.x = x; p.y = g(x, z); p.z = z; p.a = Math.atan(tangent(z));
    p.slope = (g(path(z + .35), z + .35) - g(path(z - .35), z - .35)) * Math.cos(p.a) / .7;
    p.v = speed; p.steer = p.lean; p.pitch = Math.atan(-p.slope);
    p.plume = smooth(123, 127, z) * (1 - smooth(130, 133, z));
    // Let the rider emerge on the far side of the plume.
    p.sprayScale = 1 - .78 * smooth(130, 135, z);
    if (!told && z >= 132) { told = true; reveal(); }
    return z < 242 ? p : null;
  }
  return step;
}
