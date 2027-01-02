// The three ways down, as pure maths. No three.js in here, so it can be checked in Node.
// Facing downhill (+z), +x is the rider's left: the gate is out to the left and its run sweeps right round the shoulder of the mountain,
// the slopestyle course is to the right, out under the chairlift and back. All three leave the summit and all three meet again lower down.
// It is one open mountain: nothing fences one run off from the next.
import { clamp, lerp, smooth, fbm, runMid, runHalf } from "./land.js";
import { pipeGroom } from "./pipe.js";
import { runout, parkExtension } from "./lines.js";
import { PARK, halfAt, parkX, parkSpan, apart, inPark } from "./park.js";

export const TOP_Z = 62;          // where you stand at the top to choose
export const FINISH_Z = 1300;     // the groomed run and the trees end here, at the bottom post. The course has a finish of its own
export const GATE_Z = 100;
export const ROPE_OFF = 27;       // the boundary rope runs this far left of the middle of the groomed run

export const mid = runMid;                                                 // the middle of the groomed run
export const groomedHalf = runHalf;
// The gate run goes out through the rope at the angle the gate stands at, right round the shoulder in one long bend, and back in to the village
const GATE_RUN = 51 * 2 / 150, WIDEST = { x: 215, z: 540 }, HOME_Z = 1290;
const GATE_X = mid(GATE_Z) + ROPE_OFF;
const sweep = (z) => {
  if (z <= GATE_Z) return GATE_X - (GATE_Z - z) * GATE_RUN;
  if (z >= WIDEST.z) return lerp(WIDEST.x, mid(z), smooth(WIDEST.z, HOME_Z, z));
  const L = WIDEST.z - GATE_Z, t = (z - GATE_Z) / L, u = t * t * (3 - 2 * t);
  return lerp(GATE_X, WIDEST.x, u) + GATE_RUN * L * t * (1 - t) * (1 - t);
};
// the glade's one sure line weaves, so you still have to turn
const weave = (z) => 5.5 * Math.sin(z / 31) * smooth(560, 640, z) * (1 - smooth(1040, 1110, z));

export const RUNS = {
  groomed: { id: "groomed", centre: mid, half: groomedHalf, start: { z: 74, a: 0 } },
  // you are set down on the course's own start deck
  park: { id: "park", centre: parkX, half: halfAt, start: { z: PARK.startZ, a: 0 }, finish: PARK.finish },
  gate: {
    id: "gate", centre: (z) => sweep(z) + weave(z),
    half: (z) => lerp(lerp(20, 15, smooth(520, 640, z)), groomedHalf(z), smooth(1180, 1290, z)),
    start: { z: GATE_Z - 6, a: Math.atan(GATE_RUN) }
  }
};
for (const r of Object.values(RUNS)) r.start.x = r.centre(r.start.z);
// Hands off, follow the air line from the split and the expert chute through the glade.
RUNS.groomed.off = mid;
RUNS.park.off = parkX;
RUNS.gate.off = RUNS.gate.centre;
// where a run ends
export const finishZ = (run) => RUNS[run].finish || FINISH_Z;
// Short cuts through the trees beyond the gate: straight lanes across the inside of the long bend, for anyone who sees them. [z in, z out]
const lane = (z0, x0, z1, x1, half = 4.5, bow = 0) => ({ z0, z1, x0, m: (x1 - x0) / (z1 - z0), half, bow });
// A swept approach opens into each broad shelf. Use the same centre
// for the corduroy, tree clearance and the rider's downhill heading.
export const laneX = (l,z) => l.x0 + l.m * (z - l.z0) + (l.bow ? l.bow * Math.sin(Math.PI * (z-l.z0) / (l.z1-l.z0)) : 0);
const across = (l, x, z, more = 0) => (z > l.z0 - more && z < l.z1 + more ? Math.abs(x - laneX(l,z)) : 99);      // metres from the middle of a lane, 99 where there is none
export const CUTS = [lane(236, sweep(236), 930, sweep(930)), lane(600, sweep(600), 1010, mid(1010) + groomedHalf(1010) + 2)];
export const cutAt = (x, z) => { let c = 0; for (const l of CUTS) c = Math.max(c, 1 - smooth(l.half - 1, l.half + 2, across(l, x, z, 14))); return c; };      // clear a little past each end, so you see where it comes out

export const TOP = { x: mid(TOP_Z), z: TOP_Z };
// the gate stands in the rope line. You go through it heading left and down.
export const GATE = { x: GATE_X, z: GATE_Z, a: 0.6 };
export const FINISH = { x: mid(FINISH_Z), z: FINISH_Z };

// The outside edges of the groomed snow. On the rider's right it takes in the slopestyle course, and draws back in to the groomed run
// below the finish.
export const leftEdge = (z) => mid(z) + groomedHalf(z);
export const rightEdge = (z) => { const g = mid(z) - groomedHalf(z), p = parkSpan(z); return p > 0 ? lerp(g, parkX(z) - halfAt(z), p) : g; };
// The right edge of the groomed run itself where the course has gone off on its own. Where they lie side by side it is the course's far edge
const innerEdge = (z) => { const a = apart(z), r = rightEdge(z); return a > 0 ? lerp(r, mid(z) - groomedHalf(z), a) : r; };
// Cat tracks through the trees between the groomed run and the course: across to the jumps, back over to the groomed run, and across again
const side = (z) => mid(z) - groomedHalf(z) + 6, course = (z) => parkX(z) + halfAt(z) - 6;
export const TRAILS = [
  lane(226, side(226), 320, course(320), 5.5),
  lane(452, course(452), 600, side(600), 5.5),
  lane(440, side(440), 570, course(570), 5.5),
  // The first traverse enters from the park. The second leaves the
  // groomer through the lower woods and rejoins above the final jump.
  lane(350, course(350), 434, side(434), 8, -7),
  lane(767, side(767), 936, course(936), 8, -14)
];
// metres outside the nearest cat track
const trackOff = (x, z) => { let c = 99; for (const l of TRAILS) c = Math.min(c, across(l, x, z) - l.half); return c; };
// metres outside the nearest groomed snow (negative on the groomed run, on the course or on a cat track)
export function clearance(x, z) {
  const all = Math.max(rightEdge(z) - x, x - leftEdge(z)), a = apart(z);
  if (a <= 0 || all > 0) return all;
  return lerp(all, Math.min(Math.abs(x - mid(z)) - groomedHalf(z), Math.abs(x - parkX(z)) - halfAt(z), trackOff(x, z)), a);
}

// ---------- the banks ----------
// The groomed run has no fence. Its edges roll down from the trees as banks of snow: a shallow gully where the machine stops, then a
// face you can ride up, which rises and falls as it goes so that there is always something to come off. Up by the boundary rope
// the left bank is tucked in under the rope. Beside the course the ridge and the berms (park.js) do this job instead.
const wave = (z, k) => Math.sin(z / 9.7 + k) * 0.5 + Math.sin(z / 23 + 2.1 * k) * 0.5;
// how far past the groomed edge a rider may go up the bank. side: 1 is the rider's left
export function bankRoom(z, side) {
  const open = side > 0 ? lerp(1.8, 7, smooth(646, 700, z)) : lerp(1.5, 7, smooth(96, 160, z));
  return lerp(lerp(open, 1.5, smooth(1280, 1335, z)), 2, side > 0 ? 0 : parkSpan(z));
}
// the same on the groomed run's own right bank, where there are trees between it and the course
const innerRoom = (z) => lerp(bankRoom(z, -1), 7, apart(z));
// and at any spot: how far past the nearest edge people ride. The trunks stand behind that. A berm is 3 m deeper than its crest
export function roomAt(x, z) {
  if (x >= mid(z)) return bankRoom(z, 1);
  const p = parkSpan(z), a = apart(z);
  if (a > 0 && x > parkX(z)) {
    const g = mid(z) - groomedHalf(z) - x, c = x - parkX(z) - halfAt(z);
    return trackOff(x, z) < Math.min(g, c) ? 1.5 : g < c ? innerRoom(z) : 5;
  }
  return bankRoom(z, -1) + 3 * p;
}
// metres of bank above the hill's own snow (below it in the gully)
export function shoulder(x, z) {
  if (z < 104 || z > 1335) return 0;
  // Fade the piste bank in place. Interpolating its position across the
  // merge would drag a ridge right through the final takeoff and bypass.
  const l = x - leftEdge(z), q = mid(z) - groomedHalf(z) - x, side = l > q ? 1 : -1, c = side > 0 ? l : q;
  if (c < -9 || c > 24) return 0;
  const on = smooth(side > 0 ? 122 : 104, side > 0 ? 170 : 160, z) * (1 - smooth(1285, 1335, z)) * (side > 0 ? 1 : 1 - parkSpan(z) * (1 - apart(z)));
  if (on <= 0) return 0;
  const room = side > 0 ? bankRoom(z, 1) : innerRoom(z), d = c - room, k = side > 0 ? 1.3 : 4.4;       // d: metres from the furthest you can ride
  const gully = -0.42 * (0.6 + 0.4 * wave(z, k + 3)) * smooth(-10, -6.5, d) * (1 - smooth(-6, -3, d));
  const tall = (1.75 + 0.75 * wave(z, k)) * smooth(-6.5, 1, d) * (1 - smooth(4, 16, d));
  return (gully + tall) * on * (side > 0 ? 1 : smooth(0, 5, trackOff(x, z)));       // cut down where a cat track goes through
}

// 1 in the heart of the gate run, 0 well outside it
export function glade(x, z) {
  if (z < GATE_Z - 30 || z > 1300) return 0;
  const h = RUNS.gate.half(z), d = Math.abs(x - RUNS.gate.centre(z));
  return 1 - smooth(h - 4, h + 5, d);
}
// how much of the snow here has been groomed: 1 on the piste, 0 in powder
function outerPark(x, z) {
  if (z < 94 || z > 1100 || x >= parkX(z)) return 0;
  return 1 - smooth(-2, 1, parkX(z) - x - halfAt(z) - parkExtension(z));
}
export function groomed(x, z) {
  if (z < 40 || z > 1440) return 0;
  const edge = 1 - smooth(-3, 1.5, clearance(x, z));
  return Math.max(edge * smooth(40, 70, z), outerPark(x, z), pipeGroom(x, z));
}

// ---------- what the snow is like ----------
// Mostly corduroy. Wind scours patches of it to ice, more of them on the steep upper rolls and where a bend lies in shade; the snow the
// machine throws aside is packed and lumpy along the edges; and off the piste it is deep, deepest in the dips.
// ice, powder, compacted and bump all run from 0 to 1. The course is raked every morning, so it is corduroy with only a little chop.
const _s = { type: "corduroy", ice: 0, powder: 0, compacted: 0, bump: 0 };
// 1 where the course's own machine has been over the snow, 0 off it
export function raked(x, z) {
  const p = parkSpan(z);
  if (p <= 0 || x > mid(z)) return 0;
  const core = p * smooth(-2, 4, mid(z) - groomedHalf(z) - x) * lerp(1, 1 - smooth(-1, 3, Math.abs(x - parkX(z)) - halfAt(z)), apart(z));
  return Math.max(core, outerPark(x, z), pipeGroom(x, z));
}
// how skied out the snow is: along the edges, and in patches anywhere on the piste. c: metres outside the groomed edge
export function skiedOut(x, z, c = clearance(x, z)) {
  const off = smooth(-1, 2.5, c);
  if (off >= 1) return 0;
  const chop = smooth(0.54, 0.68, fbm(x / 13 - 5.1, z / 19 + 6.4, 3));
  return Math.max(smooth(-8, -2.5, c) * (0.65 + 0.35 * chop), chop * 0.8) * (1 - off);
}
export function surfaceAt(x, z, out = _s) {
  const c = clearance(x, z), fresh = raked(x, z), up = smooth(40, 90, z) * (1 - smooth(1300, 1380, z));
  const off = smooth(-1, 2.5, c) * (1 - Math.max(outerPark(x, z), pipeGroom(x, z)));
  const bow = (mid(z + 12) - 2 * mid(z) + mid(z - 12)) / 144;                       // which way the run is bending, and how hard
  const shade = clamp((x - mid(z)) / groomedHalf(z) * Math.sign(bow), 0, 1) * smooth(0.0008, 0.0026, Math.abs(bow));
  const steep = smooth(110, 190, z) * (1 - smooth(540, 760, z));
  const scour = fbm(x / 17 + 3.7, z / 31 - 8.2, 3) + 0.075 * steep + 0.07 * shade;
  out.ice = smooth(0.585, 0.66, scour) * (1 - smooth(-5, -1, c)) * (1 - fresh) * up;
  out.compacted = clamp(skiedOut(x, z, c) * (1 - out.ice) * lerp(1, 0.3, fresh) * up, 0, 1);
  const pocket = fbm(x / 21 + 8.8, z / 27 + 1.6, 3);
  out.powder = clamp(off * lerp(0.62, 1, smooth(0.36, 0.56, pocket)), 0, 1) * (z < 40 || z > 1440 ? 1 : lerp(0.6, 1, up));
  out.bump = clamp(out.compacted * 0.75 + off * 0.35 * smooth(0.45, 0.65, pocket), 0, 1);
  out.type = out.powder >= 0.5 ? "powder" : out.ice >= 0.5 ? "ice" : out.compacted >= 0.5 ? "compacted" : "corduroy";
  return out;
}

// ---------- where a skier may go ----------
// The mountain is one open slope, whichever run you set out on: from the far side of the gate run to the outer edge of the course.
// These are its two outside edges, the furthest anyone can go
const BEYOND = 26;                   // how far into the trees past the gate run
export const leftLimit = (z) => {
  const g = leftEdge(z) + bankRoom(z, 1), on = smooth(78, 104, z) * (1 - smooth(1180, HOME_Z, z));
  return on > 0 ? Math.max(g, lerp(g, RUNS.gate.off(z) + RUNS.gate.half(z) + BEYOND, on)) : g;
};
export const rightLimit = (z) => rightEdge(z) - bankRoom(z, -1) - runout(z);
// How far outside the allowed snow, in metres (0 inside), and which way is back: +1 means back is towards +x.
// soft: how close to the edge you are, 0 to 1. The snow turns you round before you reach it, so there is nothing to hit.
const _w = { over: 0, back: 0, soft: 0 };
export function bounds(run, x, z, out = _w) {
  out.over = 0; out.back = 0; out.soft = 0;
  const l = x - leftLimit(z), r = rightLimit(z) - x, c = Math.max(l, r);
  if (c > -6) { out.back = l > r ? -1 : 1; out.soft = clamp((c + 6) / 6, 0, 1); }
  if (c > 0) out.over = c;
  return out;
}
// The short cut or the cat track you are in, if you have left your run for one
export const laneAt = (on, x, z) => (on === "gate" ? Math.abs(x - RUNS.gate.off(z)) < RUNS.gate.half(z) + 2 : apart(z) <= 0 || x > mid(z) - groomedHalf(z) - 1 || x < parkX(z) + halfAt(z) + 1)
  ? null : (on === "gate" ? CUTS : TRAILS).find((l) => across(l, x, z) < l.half + 1) || null;
// Which run you are on here. In the trees between them you are still on the one you left (was).
export function runAt(x, z, was = "groomed") {
  const course = z <= PARK.finish && inPark(x, z), piste = Math.abs(x - mid(z)) < groomedHalf(z) + 2;
  const out = z >= GATE_Z - 10 && z < HOME_Z && Math.abs(x - RUNS.gate.off(z)) < RUNS.gate.half(z) + 5;
  if (was === "park" ? course : was === "gate" ? out : piste) return was;
  return course && !piste ? "park" : piste ? "groomed" : out ? "gate" : was;
}
// The banks between one run and the next turn you back too, but only while you are not steering for the other side. back: which way. soft: how far up it you are
const _b = { back: 0, soft: 0 };
export function bankAt(on, x, z, out = _b) {
  out.back = 0; out.soft = 0;
  let c = -9, back = 0;
  if (on !== "gate" && trackOff(x, z) < 0) return out;          // nothing turns you back where a cat track goes through
  if (on === "groomed") {
    const l = x - leftEdge(z) - bankRoom(z, 1), r = innerEdge(z) - innerRoom(z) - x;
    c = Math.max(l, r); back = l > r ? -1 : 1;
  } else if (on === "park" && apart(z) > 0.5) { c = x - parkX(z) - halfAt(z) - 2; back = -1; }
  else if (on === "gate" && z > GATE_Z + 20 && z < 1180 && cutAt(x, z) < 0.3) { const d = x - RUNS.gate.off(z); c = Math.abs(d) - RUNS.gate.half(z) - 4; back = -Math.sign(d); }
  if (c > -6 && c < 3) { out.back = back; out.soft = clamp((c + 6) / 6, 0, 1); }
  return out;
}
