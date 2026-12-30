// How the rider moves. No clips are played: every frame the body is worked out from what the ride is doing.
// A pose says where the hips are, how the trunk is tipped and turned, and where the feet and hands go; knees and elbows are solved.
// Every number of the pose sits on its own spring, feet quickest and hands loosest, so the parts of the body arrive one after another.
//
// The poses are written as the figure was built: x to the rider's left, y behind them, z up, degrees. Out come matrices in the
// scene's axes (y up, facing +z), one for each bone.
import * as THREE from "three";
import { clamp, lerp, smooth } from "./land.js";

const THIGH = 0.43, SHIN = 0.425, ARM = 0.285, FORE = 0.255, ANKLE = 0.135, RAD = Math.PI / 180;
export const BONES = ["pelvis", "spine", "chest", "head", "arm_L", "armroll_L", "forearm_L", "pole_L", "thigh_L", "shin_L", "ski_L", "arm_R", "armroll_R", "forearm_R", "pole_R", "thigh_R", "shin_R", "ski_R", "board"];
const ID = Object.fromEntries(BONES.map((n, i) => [n, i]));
const N = 51, TRUNK = [3, 6, 9, 12], SIDE = [["L", 1, 15], ["R", -1, 33]];     // what each side holds: foot, ski, knee, wrist, elbow, pole: three numbers each
const V = (x, y, z) => new THREE.Vector3(x, z, -y);                             // as built, into scene axes

// ---------- writing a pose ----------
const put = (o, i, x, y, z) => { o[i] = x; o[i + 1] = y; o[i + 2] = z; };
const put3 = (o, i, a) => put(o, i, a[0], a[1], a[2]);
const mix = (o, p, w) => { if (w > 0) for (let i = 0; i < N; i++) o[i] += (p[i] - o[i]) * w; };
const trunk = (o, a, b, c, d) => { put3(o, 3, a); put3(o, 6, b); put3(o, 9, c); put3(o, 12, d); };
// a pair of limbs, given for the left and mirrored to the right
const both = (o, foot, ski, knee, wrist, elbow, pole) => { for (const [, s, i] of SIDE) { put(o, i, foot[0] * s, foot[1], foot[2]); put(o, i + 3, ski[0] * s, ski[1] * s, ski[2]); put(o, i + 6, knee[0] * s, knee[1], knee[2]); put(o, i + 9, wrist[0] * s, wrist[1], wrist[2]); put(o, i + 12, elbow[0] * s, elbow[1], elbow[2]); put(o, i + 15, pole[0] * s, pole[1], pole[2]); } };
const nudge = (o, i, x, y, z) => { o[i] += x; o[i + 1] += y; o[i + 2] += z; };
const P = () => new Float64Array(N);
const make = (f) => { const o = P(); f(o); return o; };

// ---------- on skis ----------
export const BIND = make((o) => { put(o, 0, 0, 0.105, 0.8); trunk(o, [0, 0, 17], [0, 0, 27], [0, 0, 34], [0, 0, 12]); both(o, [0.135, 0.01, ANKLE], [0, 0, 0], [0.06, -1, 0], [0.355, -0.33, 0.96], [0.8, 0.62, -0.45], [0.1, 0.3, -0.95]); });
const STAND = make((o) => {
  put(o, 0, 0.018, 0.05, 0.935); trunk(o, [13, 1.5, 7], [17, 0, 11], [21, -1.5, 15], [2, 2, 10]);
  for (const [, s, i] of SIDE) { put(o, i, s * 0.13, 0.035 * s, ANKLE); put(o, i + 3, 4 * s + 1, 0, 0); put(o, i + 6, 0.1 * s, -1, 0); put(o, i + 9, s * 0.36 + 0.015, -0.27 + 0.02 * s, 1.05 - 0.02 * s); put(o, i + 12, s * 0.75, 0.75, -0.45); put(o, i + 15, s * 0.1, -0.02 - 0.05 * s, -1); }
});
const TUCK = make((o) => { put(o, 0, 0, 0.29, 0.62); trunk(o, [0, 0, 40], [0, 0, 64], [0, 0, 76], [0, 0, 22]); both(o, [0.13, -0.01, ANKLE], [0, 0, 0], [0.12, -1, 0], [0.085, -0.56, 0.8], [0.35, -0.1, -1], [0.2, 1, 0.06]); });
const CROUCH = make((o) => { put(o, 0, 0, 0.23, 0.63); trunk(o, [0, 0, 30], [0, 0, 48], [0, 0, 56], [0, 0, 8]); both(o, [0.14, 0, ANKLE], [0, 0, 0], [0.1, -1, 0], [0.4, -0.04, 0.68], [0.8, 0.5, 0.1], [0.12, 0.85, -0.5]); });
const PLOUGH = make((o) => { put(o, 0, 0, 0.15, 0.79); trunk(o, [0, 0, 18], [0, 0, 26], [0, 0, 32], [0, 0, 10]); both(o, [0.27, 0.02, ANKLE], [-17, 13, 0], [-0.1, -1, 0], [0.42, -0.42, 0.98], [0.8, 0.5, -0.4], [0.12, 0.4, -0.9]); });
const AIR = make((o) => { put(o, 0, 0, 0.13, 0.9); trunk(o, [0, 0, 18], [0, 0, 26], [0, 0, 30], [0, 0, 12]); both(o, [0.15, -0.02, 0.33], [-3, 0, 3], [0.14, -1, 0], [0.6, -0.26, 1.08], [0.7, 0.6, -0.5], [0.45, 0.75, -0.45]); });
const REACH = make((o) => { put(o, 0, 0, 0.07, 0.9); trunk(o, [0, 0, 13], [0, 0, 21], [0, 0, 27], [0, 0, 16]); both(o, [0.16, -0.02, 0.15], [0, 0, 0], [0.08, -1, 0], [0.5, -0.4, 1.12], [0.7, 0.6, -0.5], [0.3, 0.6, -0.6]); });
const BALL = make((o) => { put(o, 0, 0, 0.14, 0.84); trunk(o, [0, 0, 32], [0, 0, 56], [0, 0, 68], [0, 0, 44]); both(o, [0.14, -0.02, 0.47], [0, 0, 4], [0.2, -1, 0], [0.3, -0.3, 0.72], [0.9, 0.3, 0], [0.3, 0.9, -0.2]); });
const BACKBALL = make((o) => {
  put(o, 0, 0, 0.04, 0.88);
  trunk(o, [0, 0, 10], [0, 0, -6], [0, 0, -18], [0, 0, -42]);
  both(o, [0.16, -0.025, 0.42], [0, 0, 7], [0.16, -1, 0],
    [0.69, 0.19, 1.56], [1, 0.1, -0.32], [0.46, 0.82, 0.31]);
});
const STEEL = make((o) => { put(o, 0, 0, 0.13, 0.75); trunk(o, [0, 0, 20], [0, 0, 30], [0, 0, 34], [0, 0, 8]); both(o, [0.17, 0, ANKLE], [0, 0, 0], [0.05, -1, 0], [0.64, -0.16, 1.02], [0.6, 0.6, -0.6], [0.6, 0.6, -0.4]); });
const CHEER = make((o) => { put(o, 0, 0, 0.05, 0.92); trunk(o, [0, 0, 4], [0, 0, 2], [0, 0, 0], [0, 0, -10]); both(o, [0.15, 0, ANKLE], [3, 0, 0], [0.1, -1, 0], [0.42, -0.1, 1.86], [1, 0.2, -0.2], [0.3, 0.1, 1]); });
const SPRAWL = make((o) => {   // on their right side, everything everywhere
  put(o, 0, 0, 0.06, 0.25); trunk(o, [18, 74, 14], [26, 80, 22], [34, 84, 26], [20, 62, 10]);
  put(o, 15, 0.56, -0.22, 0.44); put(o, 18, 30, 44, -14); put(o, 21, 0, -1, 0.2); put(o, 24, -0.28, -0.56, 0.52); put(o, 27, 0.4, -0.2, 0.9); put(o, 30, -0.5, -0.6, 0.6);
  put(o, 33, 0.6, 0.24, 0.17); put(o, 36, -24, 58, 6); put(o, 39, 0, -1, 0); put(o, 42, -0.72, -0.4, 0.12); put(o, 45, -0.2, 0.8, 0.3); put(o, 48, -0.9, -0.3, 0.12);
});
const three = (o, i, n, u) => n + (u - i) / 2 * o + ((u + i) / 2 - n) * o * o;   // a side of the body, from the inside of the turn through flat to the outside
// c: which way the body lies over, + to the rider's right. ath: 0 strolling, 1 riding fast
function carve(o, c, ath) {
  const d = c * c, m = (a, b) => a + (b - a) * d;
  put(o, 0, -0.345 * c, m(lerp(0.05, 0.12, ath), 0.165), m(lerp(0.93, 0.835, ath), 0.606));
  trunk(o, [7 * c, 15 * c, m(lerp(10, 18, ath), 27)], [11 * c, 12 * c, m(lerp(16, 29, ath), 40)], [17 * c, 7 * c, m(lerp(22, 38, ath), 50)], [13 * c, 5 * c, m(9, 14)]);
  for (const [, s, i] of SIDE) {
    const u = s * c, edge = 35 * c + (u < 0 ? 2.5 * c : 0);
    put(o, i, s * three(u, 0.15, 0.125, 0.128), three(u, -0.105, -0.012, 0.045), three(u, -0.052, 0, -0.062) + ANKLE * Math.cos(edge * RAD));
    put(o, i + 3, -4 * c, edge, -m(0, 2.5)); put(o, i + 6, s * three(u, 0.02, 0.03, -0.05), -1, 0);
    put(o, i + 9, s * three(u, 0.64, lerp(0.36, 0.41, ath), 0.365 - 0.2), three(u, -0.47, -0.43, -0.49), three(u, 0.59, lerp(1.1, 1.0, ath), 0.85));
    put(o, i + 12, s * three(u, 0.75, 0.75, 0.8), three(u, 0.55, 0.58, 0.3), -0.52); put(o, i + 15, s * three(u, 0.22, 0.13, 0.17), three(u, 0.82, 0.6, -0.2), three(u, -0.46, -0.72, -0.83));
  }
}
// sideways to a stop, chest still down the hill. g: which way the skis go round
function skid(o, g, deep) {
  put(o, 0, 0.04 * g, 0.25 + 0.05 * deep, 0.69 - 0.06 * deep); trunk(o, [g * 34, -g * 4, 24], [g * 20, 0, 36], [g * 8, 0, 43], [0, 0, 8]);
  for (const [, s, i] of SIDE) {
    const yaw = g * 74; put(o, i, Math.cos(yaw * RAD) * s * 0.17 + 0.03 * g, Math.sin(yaw * RAD) * s * 0.17 - 0.05, ANKLE + (s * g > 0 ? 0.045 : -0.02));
    put(o, i + 3, yaw, -g * 30, 0); put(o, i + 6, 0.05 * s, -1, 0); put(o, i + 9, s * 0.54, s * g > 0 ? -0.28 : -0.44, 0.9); put(o, i + 12, s * 0.8, 0.5, -0.4); put(o, i + 15, s * 0.3, 0.7, -0.6);
  }
}
// One independent ankle target per ski. Contact is in ski-local coordinates.
const GRAB = {
  none:  { hand: -1, foot: -1, at: [-.068, .015, -.103], lean: 21, pitch: 0 },
  left:  { hand:  1, foot: -1, at: [ .065,-.405, -.103], lean: -13, pitch: -6 },
  right: { hand: -1, foot: -1, at: [-.06, .205, -.103], lean: 26, pitch: 15 },
  up:    { hand: -1, foot: -1, at: [-.04,-.86, -.053], lean: 12, pitch: -49 },
  down:  { hand: -1, foot: -1, at: [-.05, .72, -.068], lean: 24, pitch: 50 }
};
function skiGrab(o, g, back) {
  const lean = g.lean, fold = g === GRAB.down ? 32 : 64;
  put(o, 0, 0, .12, .86);
  trunk(o, [0, lean * .42, lerp(27, 9, back)], [0, lean, lerp(fold * .83, 6, back)],
    [-g.hand * 8, lean * 1.2, lerp(fold, 2, back)], [0, 4, lerp(26, -24, back)]);
  both(o, [.16, -.066, .49], [0, 0, g.pitch], [.08, -1, 0],
    [.73, .08, 1.33], [.78, .42, -.2], [.66, .7, .1]);
  const hand = g.hand > 0 ? 24 : 42;
  put(o, hand, g.hand * .32, -.16, .62);
  put(o, hand + 3, g.hand * .9, .3, .1);
  put(o, hand + 6, g.hand * .25, 1, .1);
  o[35] = .57;
  if (g === GRAB.left) {
    o[18] = -24; o[36] = 24; o[17] = .44; o[35] = .58;
    o[21] = .42; o[39] = -.42; // keep knees separate above the X
  } else if (g === GRAB.right) {
    o[15] = .065; o[33] = -.29; o[18] = o[36] = -19;
    o[21] = o[39] = -.15;
  } else if (g === GRAB.up) {
    o[20] = -14; o[34] = -.15; o[33] = -.22; o[35] = .46;
  } else if (g === GRAB.down) {
    o[18] = o[36] = 14; o[16] = o[34] = -.025; o[33] = -.21;
  }
}

// ---------- on a board ----------
// Written with the rider facing forward and the nose of the board to their left; the whole figure is turned side on at the end.
// The left foot slot carries the board itself: where it is, and how it is turned (swing), tipped (nose, + down) and edged (+ on the toes).
const STANCES = { narrow: .22, medium: .26, wide: .31 };
const ANGLES = { duck15: [15, -15], park12: [12, -12], allmtn: [15, -6], carve: [21, 6] };
const riding = (o, h, turn, pelvis, a, b, c, d, L, R) => { put3(o, 0, pelvis); trunk(o, a, b, c, d); put3(o, 15, h); put3(o, 18, turn); put3(o, 33, h); put3(o, 36, turn); [L, R].forEach((q, j) => { const i = j ? 33 : 15; put(o, i + 6, q[0], 0, 0); put3(o, i + 9, q[1]); put3(o, i + 12, q[2]); put3(o, i + 15, q[3]); }); };
const B = {
  toe: make((o) => riding(o, [0, 0, 0.032], [-6, 1, 36], [-0.045, -0.505, 0.75], [12, 0, 31], [14, 0, 28], [16, 2, 27], [78, 6, 8], [0.1, [0.35, -0.245, -0.17], [0.35, 0.75, -0.55], [0.1, -0.7, 0.7]], [0.02, [-0.29, 0.04, -0.385], [-0.6, 0.75, 0.1], [0.15, -1, 0.1]])),
  flat: make((o) => riding(o, [0, 0, 0.001], [0, 0, 0], [-0.03, 0.06, 0.83], [16, 1, 18], [20, 1, 26], [24, 1, 31], [86, 0, 8], [0.08, [0.29, -0.17, -0.3], [0.55, 0.65, -0.5], [0.15, -0.9, 0.45]], [-0.06, [-0.28, -0.1, -0.34], [-0.55, 0.7, -0.45], [-0.1, -0.95, 0.3]])),
  heel: make((o) => riding(o, [0, 0, 0.03], [6, 1, -34], [-0.03, 0.62, 0.655], [22, 2, 4], [28, 2, 16], [34, 2, 24], [95, 0, 10], [0.16, [0.27, -0.365, -0.12], [0.7, 0.3, -0.65], [-0.35, -0.35, 0.85]], [-0.12, [-0.12, -0.42, -0.155], [-0.8, 0.2, -0.6], [0.45, -0.3, 0.85]])),
  stand: make((o) => riding(o, [0, 0, 0.001], [0, 0, 0], [-0.025, 0.062, 0.935], [15, 1, 6], [20, 1, 9], [26, 1, 12], [88, 0, 6], [0.05, [0.19, -0.1, -0.47], [0.55, 0.8, -0.2], [0.05, -1, 0.15]], [-0.03, [-0.18, -0.075, -0.475], [-0.55, 0.8, -0.2], [-0.05, -1, 0.15]])),
  tuck: make((o) => riding(o, [0, 0, 0.001], [0, 0, 0], [-0.05, 0.16, 0.62], [28, 0, 26], [40, 0, 44], [50, 0, 52], [92, 0, 14], [0.16, [0.24, -0.26, -0.24], [0.6, 0.3, -0.6], [0, -1, 0.3]], [-0.14, [0.02, 0.16, -0.36], [-0.7, 0.7, 0.1], [0, -1, 0.3]])),
  crouch: make((o) => riding(o, [0, 0, 0.001], [0, 0, 0], [-0.04, 0.17, 0.62], [14, 0, 26], [18, 0, 42], [22, 0, 50], [86, 0, 6], [0.14, [0.3, 0.0, -0.34], [0.6, 0.6, -0.3], [0, -1, 0.3]], [-0.14, [-0.3, 0.06, -0.34], [-0.6, 0.6, -0.3], [0, -1, 0.3]])),
  air: make((o) => riding(o, [0, -0.02, 0.2], [0, 0, 0], [-0.02, 0.11, 0.9], [12, 0, 18], [16, 0, 28], [20, 0, 34], [84, 0, 14], [0.14, [0.42, -0.12, -0.14], [0.5, 0.6, -0.6], [0, -1, 0.3]], [-0.14, [-0.42, 0.0, -0.1], [-0.5, 0.6, -0.6], [0, -1, 0.3]])),
  reach: make((o) => riding(o, [0, -0.01, 0.03], [0, 0, 0], [-0.02, 0.07, 0.9], [14, 0, 14], [18, 0, 20], [22, 0, 26], [86, 0, 14], [0.08, [0.36, -0.2, -0.24], [0.5, 0.6, -0.6], [0, -1, 0.3]], [-0.08, [-0.36, -0.12, -0.24], [-0.5, 0.6, -0.6], [0, -1, 0.3]])),
  ball: make((o) => riding(o, [0, 0, 0.36], [0, 0, 0], [0, 0.13, 0.86], [4, 0, 32], [6, 0, 54], [8, 0, 66], [50, 0, 34], [0.18, [0.16, -0.12, -0.42], [0.8, 0.3, 0], [0, -1, 0.3]], [-0.18, [-0.16, -0.12, -0.42], [-0.8, 0.3, 0], [0, -1, 0.3]])),
  backball: make(o => riding(o, [0, .18, .34], [0, -12, 8], [0, .04, .88],
    [14, 0, 10], [30, 0, -4], [48, 0, -16], [86, 0, -40],
    [.18, [.36, .16, .34], [.8, .32, -.3], [0, -1, .3]],
    [-.18, [-.36, .16, .34], [-.8, .32, -.3], [0, -1, .3]])),
  steel: make((o) => riding(o, [0, 0, 0.001], [0, 0, 0], [0, 0.1, 0.74], [8, 0, 20], [14, 0, 30], [20, 0, 36], [80, 0, 8], [0.12, [0.44, -0.12, -0.12], [0.5, 0.6, -0.6], [0, -1, 0.3]], [-0.12, [-0.44, 0.02, -0.08], [-0.5, 0.6, -0.6], [0, -1, 0.3]])),
  cheer: make((o) => riding(o, [0, 0, 0.001], [0, 0, 0], [0, 0.05, 0.92], [14, 0, 3], [18, 0, 0], [20, 0, -2], [40, 0, -12], [0.06, [0.22, -0.08, 0.46], [1, 0.2, -0.2], [0, 0.2, 1]], [-0.06, [-0.22, -0.08, 0.46], [-1, 0.2, -0.2], [0, 0.2, 1]])),
  sprawl: make((o) => riding(o, [0.2, 0.42, 0.16], [6, 0, -66], [-0.03, 0.02, 0.2], [10, 20, -64], [14, 16, -58], [18, 14, -50], [40, 0, -24], [0.2, [0.42, -0.06, -0.06], [0.4, 0.8, 0.3], [0, 0, 1]], [-0.2, [-0.44, 0.14, 0.02], [-0.4, 0.8, 0.3], [0, 0, 1]]))
};
const lump = (lean, turn, back = 0, trunkUp = 0) => (o) => riding(o, [0, back, 0.44], turn, [0, 0.12 - back * 0.4, 0.86], [6, lean * 0.7, 30 - trunkUp * 0.4], [10, lean, 56 - trunkUp], [14, lean * 1.2, 68 - trunkUp * 1.2], [80, 0, 14], [0.2, [0.5, -0.06, 0.1], [0.5, 0.6, -0.5], [0, -1, 0.3]], [-0.2, [-0.5, 0.0, 0.12], [-0.5, 0.6, -0.5], [0, -1, 0.3]]);
const HOLD = {   // on the board: hand (+ front), and where along it (+ nose), across it (- toes)
  none: { hand: -1, at: [-0.06, -0.15, 0.0], f: lump(5, [0, 0, -8]) },
  left: { hand: 1, at: [0.02, 0.15, 0.0], f: lump(-6, [0, 0, 16]) },
  right: { hand: -1, at: [-0.04, 0.15, 0.0], f: lump(8, [0, 0, 18]) },
  up: { hand: 1, at: [0.7, -0.02, 0.07], f: lump(-10, [0, 30, 0]) },
  down: { hand: 1, at: [0.1, 0.15, 0.0], f: lump(-8, [-12, 0, 58], 0.26, 46) }
};

// board and body turned across the hill together; the eyes stay where they were going
function swing(o, deg) {
  const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD), r = (i) => { const x = o[i], y = o[i + 1]; o[i] = x * c - y * s; o[i + 1] = x * s + y * c; };
  for (const i of [0, 24, 27, 30, 42, 45, 48]) r(i);
  o[18] += deg; o[36] += deg; o[3] += deg * 0.92; o[6] += deg * 0.86; o[9] += deg * 0.8;
}

// ---------- the solver ----------
const E = new THREE.Euler(0, 0, 0, "YZX"), _a = V(0, 0, 0), _b = V(0, 0, 0), _c = V(0, 0, 0), _u = V(0, 0, 0), _n = V(0, 0, 0), _h = V(0, 0, 0), _x = V(0, 0, 0), _z = V(0, 0, 0), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
const turn = (m, yaw, lean, pitch) => m.makeRotationFromEuler(E.set(pitch * RAD, yaw * RAD, lean * RAD, "YZX"));
const at = (m, v) => m.setPosition(v);
const OFF = { spine: V(0, 0.008, 0.105), chest: V(0, 0, 0.16), head: V(0, -0.012, 0.292), arm: [V(0.186, 0.006, 0.212), V(-0.186, 0.006, 0.212)], thigh: [V(0.095, 0, 0), V(-0.095, 0, 0)] };
const col = (m, i, v) => v.setFromMatrixColumn(m, i);
// the joint between a and c, bent toward the hint
function joint(a, c, l1, l2, hint, out) {
  _u.subVectors(c, a); const L = clamp(_u.length(), Math.abs(l1 - l2) + .001, (l1 + l2) * .9995); _u.normalize();
  const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(l1 * l1 - x * x, 0));
  _n.copy(hint).addScaledVector(_u, -hint.dot(_u)).normalize();
  return out.copy(a).addScaledVector(_u, x).addScaledVector(_n, h);
}
// a limb's frame: y back up the bone, x along the hinge
function limb(m, up, hinge) { _x.copy(hinge).addScaledVector(up, -hinge.dot(up)).normalize(); _z.crossVectors(_x, up); return m.makeBasis(_x, up, _z); }
const _k = V(0, 0, 0), _e = V(0, 0, 0), _w = V(0, 0, 0), _ank = V(0, 0, 0), _hip = V(0, 0, 0), _up1 = V(0, 0, 0), _up2 = V(0, 0, 0), _hinge = V(0, 0, 0), _f = V(0, 0, 0), _g = V(0, 0, 0), _foot = [new THREE.Matrix4(), new THREE.Matrix4()], _m = new THREE.Matrix4();
const pull = new THREE.Vector3();
const DUCK = new THREE.Matrix4();
function binding(s, j, kit) {
  const angle = (ANGLES[kit.bindingAngles] || ANGLES.duck15)[j];
  turn(DUCK, angle, 0, 0);
  // The binding centre sits under the arch, 64 mm ahead of the ankle.
  _a.set(0, ANKLE, -.064).applyMatrix4(DUCK);
  _a.x += s * (STANCES[kit.stanceWidth] || STANCES.medium);
  return DUCK.setPosition(_a);
}

// o: a pose. W: a matrix for each bone. grip: { w, hand, foot, at } a hand on its way to the ski
export function solve(o, W, board = false, grip = null, kit = {}) {
  const w = (n) => W[ID[n]];
  at(turn(w("pelvis"), o[3], o[4], o[5]), _a.set(o[0], o[2], -o[1]));
  let up = w("pelvis");
  ["spine", "chest", "head"].forEach((n, j) => { _a.copy(OFF[n]).applyMatrix4(up); up = at(turn(w(n), o[TRUNK[j + 1]], o[TRUNK[j + 1] + 1], o[TRUNK[j + 1] + 2]), _a); });
  if (board) at(turn(w("board"), o[18], o[19], o[20]), _a.set(o[15], o[17], -o[16])); else w("board").identity();
  // A board is rigid. On skis the free leg keeps its own target.
  pull.set(0, 0, 0);
  if (grip?.w > 0) {
    const i = grip.foot > 0 ? 15 : 33;
    const deck = board ? w("board") : at(turn(_m, o[i+3], o[i+4], o[i+5]), _a.set(o[i], o[i+2], -o[i+1]));
    const shoulder = _b.copy(OFF.arm[grip.hand > 0 ? 0 : 1]).applyMatrix4(w("chest"));
    const [x,y,z] = grip.at;
    pull.set(x,z,-y).applyMatrix4(deck).sub(shoulder);
    const distance = pull.length(), reach = ARM + FORE + .095;
    if (distance > reach) pull.multiplyScalar((reach / distance - 1) * grip.w);
    else pull.set(0,0,0);
    if (board) deck.setPosition(_a.setFromMatrixPosition(deck).add(pull));
  }
  SIDE.forEach(([S, s, i], j) => {
    // the leg: from the hip to where the boot is, the knee over the toes
    const foot = _foot[j];
    if (board) foot.multiplyMatrices(w("board"), binding(s, j, kit));
    else at(turn(foot, o[i + 3], o[i + 4], o[i + 5]), _a.set(o[i], o[i + 2], -o[i + 1]));
    _ank.setFromMatrixPosition(foot); _hip.copy(OFF.thigh[j]).applyMatrix4(w("pelvis"));
    if (!board && grip?.w > 0 && grip.foot === s) {
      // Lift under the same hip. Never translate across the other leg or up through the seat.
      _ank.y = Math.min(_hip.y - .235, _ank.y + clamp(pull.y, 0, .115));
      _ank.z += clamp(pull.z, -.065, .065);
      _ank.sub(_hip).clampLength(.285, (THIGH + SHIN) * .96).add(_hip);
    }
    col(foot, 2, _f); col(foot, 0, _g);
    if (board) _h.copy(_f).addScaledVector(col(w("board"), 0, _g), o[i + 6]);
    else {
      // Project the toe direction onto the hip-ankle plane before adding turnout.
      // Limit lateral bias to keep a highly pitched boot from reversing the bend.
      _u.subVectors(_ank, _hip).normalize();
      _h.copy(_f).addScaledVector(_u, -_u.dot(_f));
      if (_h.lengthSq() < 1e-10) _h.crossVectors(_u, _g);
      _h.normalize().addScaledVector(_g, clamp(o[i + 6], -.48, .48));
    }
    joint(_hip, _ank, THIGH, SHIN, _h, _k);
    _up1.subVectors(_hip, _k).normalize(); _up2.subVectors(_k, _ank).normalize();
    // The projected toe hint already chose the knee side. Keep the hinge on
    // that side even when a steeply tipped board swings past the thigh.
    _hinge.crossVectors(_up1, _up2).normalize();
    if (!board && _hinge.dot(_g) < 0) _hinge.negate();
    at(limb(w("thigh_" + S), _up1, _hinge), _hip); at(limb(w("shin_" + S), _up2, _hinge), _k);
    w("ski_" + S).copy(foot).setPosition(_a.copy(_k).addScaledVector(_up2, -SHIN));
  });
  SIDE.forEach(([S, s, i], j) => {
    // the arm: from the shoulder to where the hand is
    const chest = w("chest"), arm = w("arm_" + S), sh = _hip.copy(OFF.arm[j]).applyMatrix4(chest);
    _w.set(o[i + 9], o[i + 11], -o[i + 10]); if (board) _w.add(sh);
    const mine = grip && grip.w > 0 && grip.hand === s;
    if (mine) {
      const on = board ? w("board") : w(grip.foot > 0 ? "ski_L" : "ski_R");
      _g.set(grip.at[0], grip.at[2], -grip.at[1]).applyMatrix4(on); _u.subVectors(sh, _g).normalize(); _g.addScaledVector(_u, 0.1);        // the wrist stops a hand's length short
      _w.lerp(_g, grip.w);
    }
    joint(sh, _w, ARM, FORE, _h.set(o[i + 12], o[i + 14], -o[i + 13]), _e);
    _up1.subVectors(sh, _e).normalize(); _up2.subVectors(_e, _w).normalize(); _hinge.crossVectors(_up2, _up1).normalize();
    at(limb(arm, _up1, _hinge), sh);
    at(limb(w("forearm_" + S), _up2, _hinge), _e); _w.copy(_e).addScaledVector(_up2, -FORE);
    // the top of the sleeve turns half as far as the arm does: no wrung-out shoulder
    const roll = w("armroll_" + S); _q.setFromUnitVectors(_a.copy(col(chest, 1, _g)), _up1); _m.makeRotationFromQuaternion(_q).multiply(_c2.extractRotation(chest));
    _q.setFromRotationMatrix(_m); _q2.setFromRotationMatrix(arm); roll.makeRotationFromQuaternion(_q.slerp(_q2, 0.5)); at(roll, sh);
    // the glove, with the pole through it
    _u.set(o[i + 15], o[i + 17], -o[i + 16]).normalize(); if (board || kit.poles === "none") { _h.copy(_up2).add(_a.set(0, 0.16, 0)).normalize(); _u.negate().addScaledVector(_h, -_u.dot(_h)).normalize(); } else { _h.copy(_up2).addScaledVector(_u, -_up2.dot(_u)).normalize(); }
    at(w("pole_" + S).makeBasis(_x.crossVectors(_u, _h), _h, _z.copy(_u).negate()), _w);
  });
  return W;
}
const _c2 = new THREE.Matrix4();
export const frames = () => BONES.map(() => new THREE.Matrix4());
export const bindFrames = () => solve(BIND, frames());

// ---------- the springs ----------
const FREQ = new Float64Array(N), DAMP = new Float64Array(N).fill(0.9);
for (let i = 0; i < 3; i++) { FREQ[i] = 15; FREQ[3 + i] = 14; FREQ[6 + i] = 12; FREQ[9 + i] = 10.5; FREQ[12 + i] = 9; for (const [, , b] of SIDE) { FREQ[b + i] = 26; FREQ[b + 3 + i] = 24; FREQ[b + 6 + i] = 14; FREQ[b + 9 + i] = 11; DAMP[b + 9 + i] = 0.62; FREQ[b + 12 + i] = 9; FREQ[b + 15 + i] = 10; DAMP[b + 15 + i] = 0.55; } }
const wave = (t, a, b) => Math.sin(t * a) * 0.6 + Math.sin(t * b + 1.7) * 0.4;

export function createBody() {
  const now = P(), vel = P(), goal = P(), tmp = P(), W = frames(), out = frames(), root = new THREE.Matrix4(), t1 = new THREE.Matrix4(), t2 = new THREE.Matrix4();
  const grip = { w: 0, hand: -1, foot: -1, at: [0, 0, 0] };
  let corkMix = 0;
  let first = true, wasBoard = false, wasGoofy = false, bump = 0, slow = 0, vyWas = 0, yWas = 0, side = 1, plant = 0, plantS = 1, lastC = 0, spinWas = 0, spinV = 0, flipWas = 0, flipV = 0, airT = 0, pivot = 0, roll = 0, tum = 0, stunT = 0, cheerT = 0, moved = false, xWas = 0, zWas = 0;
  const SIDES = { x: 0 };
  function aim(k, t, dt, board, goofy, cross, hard, S, kit) {
    const o = goal, v = k.v, ath = smooth(1.5, 13, v), c = clamp(-k.lean * (board && goofy ? -1 : 1), -1, 1) * (0.34 + 0.66 * smooth(4, 15, v)), ride = smooth(0.4, 2.6, v), air = k.air;
    const idle = 1 - ride, breath = Math.sin(t * 1.7) * 0.5 + 0.5;
    if (k.walk) {
      o.set(board && B.stand ? B.stand : STAND);
      const gait = clamp(k.motion || 0, 0, 1), swing = Math.sin(k.stride || 0) * 0.2 * gait;
      o[16] += swing; o[34] -= swing;
      o[2] += Math.abs(Math.cos(k.stride || 0)) * 0.018 * gait;
      o[12] += clamp(k.look || 0, -1.1, 1.1) / RAD;
      if (k.carry) {
        if (board) { put(o, 42, -0.2, -0.16, 0.98); o[18] = 78; o[45] = 0.4; }
        else { put(o, 24, 0.16, -0.02, 1.24); put(o, 27, 0.55, 0.2, -0.2); }
      }
      return;
    }
    if (Math.abs(k.lean) > 0.3) side = k.lean > 0 ? 1 : -1;
    if (board) {
      o.set(B.flat); if (c > 0) mix(o, B.toe, Math.min(1, c * 0.55 + c * c * 0.45)); else mix(o, B.heel, Math.min(1, -c * 0.55 + c * c * 0.45));
      if (idle > 0) mix(o, B.stand, idle);
    } else { carve(o, c, ath); if (idle > 0) mix(o, STAND, idle); }
    if (idle > 0.4 && !air) {     // waiting: breathing, shifting from one foot to the other, having a look about
      const sh = wave(t, 0.43, 0.71) * 0.03 * idle; o[0] += sh; o[2] += (breath - 0.5) * 0.008; o[11] -= breath * 1.6; o[12] += wave(t, 0.29, 0.53) * 24 * idle; o[14] += wave(t, 0.37, 0.9) * 5; o[4] += sh * 60; o[24] += sh * 0.6; o[42] += sh * 0.6; o[26] += (breath - 0.5) * 0.012; o[44] += (breath - 0.5) * 0.012;
    }
    if (!air) {
      o[2] += 0.05 * (k.give || 0);
      if (k.steel) {
        mix(o, board ? B.steel : STEEL, 1); const y = (k.spin / RAD) * (board && goofy ? -1 : 1), w = wave(t, 3.1, 5.3);
        o[3] -= y * 0.12; o[6] -= y * 0.26; o[9] -= y * 0.42; o[12] -= clamp(y * 0.85, -70, 70) * (board ? 0.5 : 1);
        o[4] += w * 3; o[7] += w * 5; o[10] += w * 7; o[26] += w * 0.1; o[44] -= w * 0.1; o[0] -= w * 0.02;
      }
      if (k.tuck) { mix(o, board ? B.tuck : TUCK, 0.94 * ride); if (!board) { o[0] -= 0.12 * c; for (const i of [4, 7, 10]) o[i] += 12 * c; for (const i of [18, 36]) o[i + 1] += 18 * c; } }
      if (k.brake && v > 0.4) {
        if (board) { if (c > 0.25) mix(o, B.toe, 0.8); else mix(o, B.heel, 0.8); swing(o, (c > 0.25 ? -1 : 1) * 66 * smooth(1, 5, v)); }
        else { const fast = smooth(3.5, 7.5, v); mix(o, PLOUGH, 1 - fast * 0.98); if (fast > 0) { skid(tmp, (k.slash ? Math.sign(k.slash) : side), Math.abs(k.slash || 0)); mix(o, tmp, fast); } }
      }
      if (k.crouch > 0) mix(o, board ? B.crouch : CROUCH, k.crouch * 0.95);
      // the poles: the hand on the inside of the coming turn reaches down the hill as the edges change over
      if (!board && kit.poles === "none") {
        plant = 0;
        for (const [, s, i] of SIDE) put(o, i + 9, o[0] + s * (.31 + .18 * ride), o[1] - .12 - .15 * ride, o[2] + .03 + .12 * ride);
      } else if (!board && lastC * c < 0 && v > 5 && !k.tuck && !k.brake && plant <= 0) { plant = 0.46; plantS = c > 0 ? 1 : 0; }
      if (Math.abs(c) > 0.04) lastC = c;
      if (plant > 0) { plant -= dt; const w = Math.sin(Math.PI * clamp(1 - plant / 0.46, 0, 1)), i = plantS ? 33 : 15; nudge(o, i + 9, 0, -0.16 * w, -0.15 * w); o[i + 16] += (-0.42 - o[i + 16]) * w; o[i + 17] += (-1 - o[i + 17]) * w; }
      // what the snow does to the skis: they chatter, the head does not
      const rough = 0.0045 * smooth(7, 26, v) * (0.5 + hard) * (1 + c * c);
      if (rough > 0 && !k.steel) { const a = wave(t, 71, 113) * rough, b = wave(t + 5, 67, 127) * rough; o[17] += a; o[35] += board ? a : b; o[5] += a * 90; nudge(o, 24, 0, 0, b * 1.6); nudge(o, 42, 0, 0, a * 1.6); }
      const ab = bump; o[2] += ab; o[1] += Math.max(0, -ab) * 0.35; o[8] += -ab * 60; o[11] += -ab * 70; if (!board) { o[26] += ab * 0.55; o[44] += ab * 0.55; }
      if (k.hit > 0) { const h = k.hit; o[2] = Math.max(.41, o[2] - .41 * h); o[1] += .12 * h; o[5] += 16 * h; o[8] += 27 * h; o[11] += 32 * h; o[14] -= 6 * h; if (board) { nudge(o, 24, 0.08 * h, 0, 0); nudge(o, 42, -0.08 * h, 0, 0); } else { nudge(o, 24, 0.14 * h, 0.04 * h, -0.26 * h); nudge(o, 42, -0.14 * h, 0.04 * h, -0.26 * h); } }
      if (!board && cross) for (const [, , i] of SIDE) o[i + 2] += clamp(o[i] * cross, -0.09, 0.09);     // a foot each on the slope across them
      o[12] += clamp((k.steer || 0), -1, 1) * 13 * ride * (board && goofy ? -1 : 1);
    } else {
      const land = k.vy < 0 ? 1 - smooth(0.25, 1.7, k.high) : 0, up = smooth(0, 0.22, airT), A = board ? B.air : AIR, R = board ? B.reach : REACH;
      mix(o, R, 1); mix(o, A, up * (1 - land));
      const f = clamp(Math.abs(flipV) / 5, 0, 1) * (1 - land), sp = clamp(spinV / 6, -1, 1) * (board && goofy ? -1 : 1);
      if (f > 0) {
        const back = flipV < 0;
        mix(o, board ? (back ? B.backball : B.ball) : (back ? BACKBALL : BALL), f);
      }
      if (Math.abs(sp) > 0.05) {    // the shoulders lead a spin and one arm comes across
        o[3] += sp * 12; o[6] += sp * 26; o[9] += sp * 44; o[12] += sp * (board ? 20 : 46); const L = sp > 0, q = Math.abs(sp) * (1 - .65 * f);
        if (!board) { const a = L ? 33 : 15, s = L ? -1 : 1; o[a + 9] += (-s * 0.16 - o[a + 9]) * q * 0.8; o[a + 10] += (-0.42 - o[a + 10]) * q * 0.8; nudge(o, L ? 24 : 42, 0, 0.3 * q, 0.02); }
        else { nudge(o, L ? 42 : 24, sp * .5, -.26 * q, .16 * q); }
      } else if (f < 0.2 && airT > 0.5) { const w = Math.min(1, (airT - 0.5) * 2) * (1 - land), a = t * 8.5; nudge(o, 24, 0, Math.sin(a) * 0.1 * w, Math.cos(a) * 0.12 * w); nudge(o, 42, 0, -Math.sin(a) * 0.1 * w, -Math.cos(a) * 0.12 * w); }
      o[4] += c * 5; o[7] += c * 5;
      if (!board) {
        const shift = sp * f * (1 - land);
        o[18] -= shift * 18; o[36] -= shift * 18; o[10] += shift * 9;
      }
      if (k.grab && k.hold) {
        const table = board ? HOLD : GRAB, g = table[k.hold] || table.none;
        if (board) { g.f(tmp); put(tmp, g.hand > 0 ? 42 : 24, -g.hand * .44, .09, .3); }
        else { skiGrab(tmp, g, flipV < 0 ? f : 0); tmp[12] += sp * 32; }
        mix(o, tmp, board ? .99 : 1 - land);
      }
    }
    if (k.sw && !k.steel) { if (board) { o[12] = -40; o[9] -= 10; } else if (!air || Math.abs(spinV) < 1) { o[6] += 14; o[9] += 30; o[12] = Math.max(o[12], 0) + 78; } }
    // the end of a run
    const party = S && S.phase === "finish" && v < 1.2 && !(k.stun > 0);
    cheerT = party ? cheerT + dt : 0;
    if (party) { const w = smooth(0.1, 0.5, cheerT) * (1 - smooth(3.2, 4.2, cheerT)); if (w > 0) { mix(o, board ? B.cheer : CHEER, w); const b = Math.sin(cheerT * 9); o[2] += b * 0.03 * w; o[26] += b * 0.07 * w; o[44] += b * 0.07 * w; } }
    // a fall: over they go, slide, then up again
    if (k.stun > 0 && k.fallen !== 0) { stunT += dt; mix(o, board ? B.sprawl : SPRAWL, Math.min(smooth(0, 0.05, stunT), smooth(0.05, 0.5, k.stun))); } else stunT = 0;
  }
  return {
    W: out, names: BONES, tumble: () => tum,
    // k: what the ride is doing. cross: how the slope tilts across the skis. hard: 0 powder to 1 packed snow
    update(k, { board = false, goofy = false, dt = 0, time = 0, cross = 0, hard = 0, S = null, kit = S?.kit || {} } = {}) {
      const far = (k.x - xWas) ** 2 + (k.z - zWas) ** 2 > 16;
      if (first || board !== wasBoard || goofy !== wasGoofy || far) { first = true; wasBoard = board; wasGoofy = goofy; corkMix = bump = slow = 0; plant = 0; spinV = flipV = 0; airT = 0; pivot = k.air ? 0.9 : 0; grip.w = 0; tum = 0; stunT = 0; lastC = 0; }
      // how fast the snow is rising under the skis, against how fast it has been: the knees take the difference
      const vy = dt > 0 && !first ? (k.y - yWas) / dt : 0;
      if (dt > 0) {
        if (first) { slow = 0; vyWas = 0; } else if (k.air) { bump *= Math.exp(-dt * 6); slow = vy; }
        else { slow += (vy - slow) * (1 - Math.exp(-dt * 5)); bump = clamp((bump + (slow - vy) * dt) * Math.exp(-dt * 4.5), -0.2, 0.09); }
        spinV += ((k.spin - spinWas) / dt - spinV) * (1 - Math.exp(-dt * 16)); if (Math.abs(spinV) > 30) spinV = 0;
        flipV += ((k.flip - flipWas) / dt - flipV) * (1 - Math.exp(-dt * 16)); if (Math.abs(flipV) > 30) flipV = 0;
        airT = k.air ? airT + dt : 0;
      }
      yWas = k.y; xWas = k.x; zWas = k.z; spinWas = k.spin; flipWas = k.flip; if (!k.air) { spinV *= 0.8; flipV *= 0.8; }
      aim(k, time, dt, board, goofy, cross, hard, S, kit);
      if (first) { now.set(goal); vel.fill(0); first = false; }
      else if (dt > 0) {
        const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n, quick = k.stun > 0 ? 1.25 : 1;
        for (let s = 0; s < n; s++) for (let i = 0; i < N; i++) { const f = FREQ[i] * quick; vel[i] += (f * f * (goal[i] - now[i]) - 2 * DAMP[i] * f * vel[i]) * h; now[i] += vel[i] * h; }
      }
      const g = k.grab && k.hold ? (board ? HOLD : GRAB)[k.hold] || (board ? HOLD : GRAB).none : null;
      if (g) { if (grip.at !== g.at) { grip.w = 0; grip.hand = g.hand; grip.foot = g.foot || 0; grip.at = g.at; } grip.w = Math.min(1, grip.w + dt * 11); } else grip.w = Math.max(0, grip.w - dt * 9);
      solve(now, W, board, grip, kit);
      // over and round: about the middle of the body in the air, about the feet on the snow
      const e = dt > 0 ? 1 - Math.exp(-dt * 9) : 1; pivot += ((k.air ? 0.86 : 0) - pivot) * (k.air ? 1 : e);
      const down = k.stun > 0 && k.fallen !== 0; if (down) { tum = Math.min(1, tum + dt / 0.62); } else tum = 0;
      const ease = tum * tum * (3 - 2 * tum), yaw = (k.spin || 0) + (k.twist || 0) + (k.sw ? Math.PI : 0) + ease * Math.PI * 2 * side, over = (k.flip || 0) + (k.tip || 0);
      const cork = k.air && Math.max(Math.abs(k.flip), Math.abs(flipV)) > 1 &&
        Math.max(Math.abs(k.spin), Math.abs(spinV)) > 1;
      const bank = cork ? Math.sign(k.spin || spinV) * Math.sign(k.flip || flipV) : 0;
      corkMix += (bank - corkMix) * (1 - Math.exp(-dt * 12));
      if (!k.air) corkMix = 0;
      const level = k.vy < 0 ? smooth(.05, 1.4, k.high) : 1;
      root.makeTranslation(0, pivot + (down ? Math.sin(Math.PI * Math.min(1, tum * 1.3)) * 0.12 : 0), 0)
        .multiply(t2.makeRotationY(yaw)).multiply(t1.makeRotationZ(.60 * corkMix * level))
        .multiply(t2.makeRotationX(over)).multiply(t1.makeTranslation(0, -pivot, 0));
      if (board) root.multiply(t1.makeRotationY(goofy ? Math.PI / 2 : -Math.PI / 2));
      for (let i = 0; i < BONES.length; i++) out[i].copy(W[board && goofy ? MIRROR[i] : i]);
      if (board && goofy) for (const m of out) { const q = m.elements; q[1] *= -1; q[2] *= -1; q[4] *= -1; q[8] *= -1; q[12] *= -1; }
      if (board) out[ID.board].multiply(t1.makeRotationY(goofy ? -Math.PI / 2 : Math.PI / 2));
      for (const m of out) m.premultiply(root);
      return out;
    },
    reset() { first = true; }
  };
}
const MIRROR = BONES.map((n) => ID[n.replace(/_([LR])$/, (_, s) => (s === "L" ? "_R" : "_L"))]);
