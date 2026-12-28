import { RESORTS } from "../shared/content.js";
// The patio uses lodge coordinates. The queue faces uphill, with the lift on its centre line.
import { clamp, LIFT, smooth } from "./land.js";
import { LODGE, PROPS, from, VILLAGE_TREES, LINE_OFF } from "./places.js";

export const PIT = [-3.85, 14.3], POST = [3.7, 15.2];
export const BENCHES = [[-6.3, 14.3, Math.PI / 2], [-3.85, 11.9, 0], [6.6, 11, -Math.PI / 2]];
export const SCANNER = { x: LIFT.bottom.x + LINE_OFF, z: LIFT.bottom.z + 10, half: 1.65, front: 6, back: -7 };
export const patio = (x, z) => from(LODGE, x, z);
// Keep the house glass in the middle of the bar. The arrows travel in resort order.
export const glassX = i => (((i + 14) % (RESORTS.length + 1)) - 14) * 0.195;

const c = Math.cos(LODGE.yaw), s = Math.sin(LODGE.yaw);
export function local(p) {
  const x = p.x - LODGE.x, z = p.z - LODGE.z;
  return { x: c * x - s * z, z: s * x + c * z };
}
const obstacles = PROPS.filter(p => p.zone === "base" && p !== LODGE)
  .map(p => ({ x: p.x, z: p.z, r: p.r || (p.model === "lamp_post" ? 0.2 : 0.8) }));
for (const [, x, z] of VILLAGE_TREES) if (z > 1400) obstacles.push({ x, z, r: 0.55 });
for (const [x, z, r] of [[...PIT, 1.1], [...POST, 0.24]]) obstacles.push({ ...patio(x, z), r });

// A capsule along a fence, including its ends. A walk step is always shorter than its radius.
function barrier(p, x, z, dx, dz, r) {
  const u = clamp(((p.x - x) * dx + (p.z - z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  const ax = p.x - x - dx * u, az = p.z - z - dz * u, d = Math.hypot(ax, az);
  if (d >= r) return;
  if (d === 0) { p.z += r; return; }
  p.x += ax * (r / d - 1); p.z += az * (r / d - 1);
}
export function walk(p, dx, dz) {
  p.x = clamp(p.x + dx, -128, 10);
  p.z = clamp(p.z + dz, 1420, 1506);
  const q = local(p);
  for (const z of [-5, 6.2]) barrier(q, -8, z, 16, 0, 0.85);
  for (const x of [-8, 8]) barrier(q, x, -5, 0, 11.2, 0.85);
  barrier(q, -3.6, 7.2, 7.2, 0, 0.55);
  for (const [x, z, yaw] of BENCHES) {
    const a = Math.cos(yaw), b = Math.sin(yaw);
    barrier(q, x - a, z + b, 2 * a, -2 * b, 0.78);
  }
  Object.assign(p, patio(q.x, q.z));
  for (const o of obstacles) barrier(p, o.x, o.z, 0, 0, o.r + 0.45);
  const { x, z, half, front, back } = SCANNER;
  for (const side of [-1, 1]) barrier(p, x + side * half, z + back, 0, front - back, 0.6);
  barrier(p, x - half, z, 2 * half, 0, 0.68);
  barrier(p, x - half, z + back, 2 * half, 0, 0.6);
}
export function destination(p) {
  const q = local(p);
  if (Math.abs(q.x) < 3.6 && q.z > 7 && q.z < 9.3) return "shelf";
  if (Math.abs(p.x - SCANNER.x) < SCANNER.half - 0.45 && p.z > SCANNER.z && p.z < SCANNER.z + 3.5) return "chair";
  return null;
}

// Stop short of the arms until both have cleared the skis. Keep them open until the tails pass.
export function boarding(startX, startZ) {
  const gate = { x: startX, z: startZ, angle: 0, green: false, done: false };
  let open = 0;
  gate.advance = (dt, signal) => {
    const gap = gate.z - SCANNER.z;
    if (gap <= 3.5 && gap > -3) {
      if (!gate.green) signal();
      gate.green = true;
      open = Math.min(1, open + dt / 0.64);
    } else {
      gate.green = false;
      open = Math.max(0, open - dt / 0.7);
    }
    gate.angle = smooth(0, 1, open) * 85;
    gate.x += (SCANNER.x - gate.x) * Math.min(1, dt * 5);
    gate.z -= dt * 2.35;
    if (gap > 0 && open < 1) gate.z = Math.max(SCANNER.z + 1.25, gate.z);
    gate.done = gate.z <= SCANNER.z - 6.7;
  };
  return gate;
}
