// Upper mountain halfpipe. All dimensions in metres. The transition is
// elliptical in cross-section, with a flat bottom and a rolled deck edge.
import { smooth, clamp, parkX } from "./land.js";

export const PIPE = { x: -218, start: 264, end: 526, half: 15, floor: 4.5, height: 9.6 };
export const pipeSpan = z => smooth(230, PIPE.start, z) * (1 - smooth(PIPE.end, 565, z));
export const pipeRoom = z => 49 * smooth(156, 236, z) * (1 - smooth(565, 689, z));
export const pipeRoute = z => (PIPE.x - parkX(z)) * smooth(124, 263, z) * (1 - smooth(536, 721, z));
export const pipeGroom = (x,z) => {
  if (z < 120 || z > 730) return 0;
  const d = Math.abs(x - parkX(z) - pipeRoute(z));
  return 1 - smooth(7 + pipeSpan(z)*10, 12 + pipeSpan(z)*10, d);
};
export function pipeSnow(x, z) {
  if (z < 230 || z > 565) return 0;
  const width = Math.abs(x - PIPE.x);
  if (width > 28) return 0;
  const t = clamp((width - PIPE.floor) / (PIPE.half - PIPE.floor), 0, 1);
  const wall = (1 - Math.sqrt(1 - .994 * t * t)) / (1 - Math.sqrt(.006));
  return pipeSpan(z) * (PIPE.height * wall - 2.4) * (1 - smooth(17, 28, width));
}
export const inPipe = (x, z) => z >= PIPE.start && z < PIPE.end && Math.abs(x - PIPE.x) < PIPE.half + .65;
export const PIPE_SECTIONS = ["Upper pipe", "Pipe middle", "Lower pipe"].map((name,i) => ({
  name, id:"pipe-" + i, gate:PIPE.start + i * 88, size:"L", kind:"pipe"
}));
export const pipeSection = z => PIPE_SECTIONS[clamp(Math.floor((z-PIPE.start)/88),0,2)];

// Resolve the last metre of transition in downhill coordinates. Carry the
// downhill component along the wall. Only the component across the trough
// is redirected upward. A small inward pitch keeps the rider off the deck.
export function wallExit(k, side, spring, ground, x, z, drag, gravity) {
  const up = Math.min(k.v * .88, clamp(k.v * .59, 4.2, 11.4) + spring);
  const along = Math.max(4, Math.sqrt(Math.max(0, k.v*k.v - up*up)));
  const grade = (ground(PIPE.x, k.z+12) - ground(PIPE.x,k.z)) / 12;
  const vz = along / Math.hypot(1, grade);
  k.vy = up + vz * grade;
  // Solve for a return just inside the rolled edge. A constant lateral
  // velocity carries bigger airs farther down the transition.
  const catchX = PIPE.x + side * (PIPE.half - 1.16);
  let time = 2 * up / gravity, distance = vz * time;
  for (let i=0; i<4; i++) {
    distance = Math.log1p(drag * vz * time) / drag;
    const drop = k.y - ground(catchX, z + distance);
    time = (k.vy + Math.sqrt(Math.max(0,k.vy*k.vy + 2*gravity*drop))) / gravity;
  }
  const across = (catchX - x) * vz / Math.max(1,distance);
  k.vh = Math.hypot(vz, across);
  return Math.atan2(across, vz);
}
