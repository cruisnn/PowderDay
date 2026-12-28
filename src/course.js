export const LENGTH = 1080, STEP = 1 / 120, LANE = 10, CHUTE = -64;
export const KICKERS = [444, 609], RAIL = 520, RAIL_LENGTH = 24;
export const clamp = (x, lo, hi) => Math.max(lo, Math.min(x, hi));
export const mix = (a, b, t) => a + (b - a) * t;
export function ease(a, b, s) {
  const t = clamp((s - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}
export function random(seed) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
}
export function dailyGates(day) {
  const next = random(Number(day.replaceAll('-', '')));
  return Array.from({ length: 8 }, (_, i) => ({
    s: 388 + 41 * i, x: -LANE + (i % 2 ? 1 : -1) * (3.8 + next() * 1.65), blue: i % 2 === 1
  }));
}

// Integral of a linear grade transition. The runout becomes level at the arch.
function ramp(s, start, end) {
  const u = clamp(s - start, 0, end - start);
  return u * u / (2 * (end - start)) + Math.max(0, s - end);
}
const middle = (216 - .32 * 202.75) / 840;
export function drop(s, alpine = false) {
  if (alpine && s < 136) return .28 * (s - CHUTE) - 18;
  return .32 * ramp(s, 0, 34.5) + (middle - .32) * ramp(s, 200, 240)
    - middle * ramp(s, 1040, LENGTH);
}
export const grade = (s, alpine) => (drop(s + .1, alpine) - drop(s - .1, alpine)) * 5;
export const fork = s => ease(302, 365, s) * (1 - ease(685, 735, s));
export function width(s, alpine) {
  return 10 + 10 * fork(s) + 4 * ease(25, 77, s) * (1 - ease(243, 304, s))
    - 3.6 * ease(728, 812, s) * (1 - ease(985, 1040, s))
    - (alpine ? 5.4 * (1 - ease(89, 136, s)) : 0) + 16 * ease(1043, 1100, s);
}
export const heading = s => 2.48 * ease(44, 251, s) - .83 * ease(228, 310, s)
  + .26 * Math.sin((s - 734) / 38) * ease(720, 760, s) * (1 - ease(968, 1035, s));

// Arc-length centreline and its right normal. Features, tracks and snow all use this frame.
const path = [{ x: 0, z: 0 }];
for (let s = -100; s <= 1230; s++) {
  const a = heading(s + .5), prev = path.at(-1);
  path.push({ x: prev.x + Math.sin(a), z: prev.z - Math.cos(a) });
}
export function position(s, x, alpine = false) {
  const i = Math.floor(s), t = s - i, a = heading(s), p = path[i + 100], q = path[i + 101];
  return [mix(p.x, q.x, t) + x * Math.cos(a), -drop(s, alpine), mix(p.z, q.z, t) + x * Math.sin(a)];
}
