// How the rider moves. No clips are played: every frame the body is worked out from what the ride is doing.
// A pose says where the hips are, how the trunk is tipped and turned, and where the feet and hands go; knees and elbows are solved.
// Every number of the pose sits on its own spring, feet quickest and hands loosest, so the parts of the body arrive one after another.
//
// The poses are written as the figure was built: x to the rider's left, y behind them, z up, degrees. Out come matrices in the
// scene's axes (y up, facing +z), one for each bone.
import * as THREE from "three";
import { clamp, lerp, smooth } from "./land.js";

const THIGH = 0.43, SHIN = 0.425, ARM = 0.285, FORE = 0.255, ANKLE = 0.135, SEAT = 0.25, RAD = Math.PI / 180;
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
// how high the ankle is when the gear is tipped deg degrees and stands on a point d metres along it
const lift = (deg, d, h = ANKLE) => h * Math.cos(deg * RAD) + d * Math.sin(deg * RAD);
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
// The other grab each hand can reach, with the press held as well. two: the second hand has hold of something too. shape: what the legs do for it
const ALT = {
  // legs crossed in a ball, a hand under each boot
  none: { hand: -1, foot: -1, at: [-.068, .015, -.103], lean: 4, pitch: -4, fold: 78, two: { hand: 1, foot: 1, at: [.068, .015, -.103] }, shape(o) {
    put(o,15,.207,-.139,.629); put(o,33,-.227,-.081,.63);
    o[18] = -10; o[36] = 30; o[20] = -38; o[38] = -17; o[21] = -.493; o[39] = .48;
    put(o,27,1.22,-.065,.07); put(o,45,-1.22,.36,.22);
  } },
  // the X pushed out in front, both hands down between the legs to it
  left: { hand: -1, foot: -1, at: [.06, -.24, -.103], lean: -3, pitch: -24, fold: 68, two: { hand: 1, foot: 1, at: [-.06, -.24, -.103] }, shape(o) {
    put(o,15,.437,-.371,.546); put(o,33,-.197,-.275,.659);
    o[18] = -21; o[36] = 16; o[20] = -42; o[38] = -27; o[21] = .03; o[39] = -.055;
    put(o,27,.61,-.31,.4); put(o,45,-1.1,-.6,.29);
  } },
  // both boots pulled up under the seat with the tails high, a hand back behind each
  right: { hand: -1, foot: -1, at: [-.06, .205, -.103], lean: 3, pitch: 32, fold: 60, two: { hand: 1, foot: 1, at: [.06, .205, -.103] }, shape(o) {
    put(o,15,.228,-.076,.569); put(o,33,-.254,-.06,.551);
    o[18] = 11; o[36] = -9; o[20] = 39; o[38] = 37;
    put(o,27,.86,.22,.03); put(o,45,-.93,.22,.05);
  } },
  // folded in half with a tip in each hand
  up: { hand: -1, foot: -1, at: [-.04, -.86, -.053], lean: 0, pitch: -50, fold: 60, two: { hand: 1, foot: 1, at: [.04, -.86, -.053] }, shape(o) { put(o, 15, .19, -.17, .47); put(o, 33, -.19, -.17, .47); } },
  // the tail just behind the boot, that ski hauled up across and the other leg poked straight
  down: { hand: -1, foot: -1, at: [-.05, .44, -.075], lean: 21, pitch: 36, fold: 38, shape(o) { o[18] = o[36] = 27; put(o, 15, .2, -.12, .3); put(o, 33, -.2, .02, .55); o[20] = 12; o[9] -= 14; o[12] += 10; } }
};
function skiGrab(o, g, back) {
  const lean = g.lean, fold = g.fold || (g === GRAB.down ? 32 : 64);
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
  if (g === GRAB.none) {
    put(o,15,.29,-.22,.25); o[18] = -28; o[20] = -19;
    put(o,33,-.08,-.20,.615); o[36] = -5; o[38] = -22; o[39] = .39;
    o[9] += 16*(1-back); put(o,24,.63,.31,1.61); put(o,45,-1,.01,.07);
  }
  if (g === GRAB.left) {
    put(o,15,.137,-.042,.334); put(o,33,-.141,-.101,.568);
    o[18] = -24; o[36] = 24; o[20] = -17; o[38] = -7;
    o[21] = .07; o[39] = -.37; put(o,27,.93,.14,.08); put(o,42,-.6,.18,1.69);
  } else if (g === GRAB.right) {
    // Sweep both skis together. Open the leading knee away from the grabbing arm.
    put(o,15,.147,-.248,.306); put(o,33,-.297,-.093,.585);
    o[21] = .24; o[39] = .32; put(o,45,-.83,.43,.02);
    o[18] = o[36] = -34; o[20] = o[38] = 23; put(o,24,.65,-.36,1.58);
  } else if (g === GRAB.up) {
    o[20] = -14; o[17] = .26; o[18] = 19; put(o,24,.46,.31,1.55); o[34] = -.15; o[33] = -.22; o[35] = .46;
  } else if (g === GRAB.down) {
    o[18] = 32; o[36] = 14; o[17] = .29; o[20] = 21; put(o,24,.68,-.46,1.48); o[16] = o[34] = -.025; o[33] = -.21;
  }
  if (g.two) { put(o, 24, .32, -.16, .62); put(o, 27, .9, .3, .1); put(o, 30, .25, 1, .1); }
  if (g.shape) g.shape(o);
  if (g === ALT.up) { o[18] = -9; o[36] = 9; o[20] = -57; }
  if (g === ALT.down) { o[17] = .21; put(o,24,.51,-.21,1.73); }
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
// Hand (+ front), contact (nose, heel edge, height), board centre,
// shifty / nose lift / edge, shoulders, knee turnout and free arm.
// Turning the deck relative to the chest gives each grab its own line.
function boardGrab(hand, at, deck, turn, upper, knees, free, elbow) {
  const [yaw, lean, fold] = upper;
  const pose = make(o => {
    riding(o, deck, turn, [0,.06,.9],
      [-turn[0]*.28,lean*.46,fold*.43], [yaw*.55,lean*.84,fold*.82],
      upper, [clamp(58+yaw*.38,-10,83),lean*.35,fold*.32],
      [knees[0],[.36,-.22,-.19],[.8,.4,-.3],[0,-1,.3]],
      [knees[1],[-.36,-.22,-.19],[-.8,.4,-.3],[0,-1,.3]]);
    put3(o, hand>0 ? 27 : 45, elbow);
    put3(o, hand>0 ? 42 : 24, free);
  });
  return { hand, at, pose };
}
const HOLD = {
  // Indy: fold over the front knee, extend the rear leg past the hand.
  none: boardGrab(-1,[-.06,-.15,0], [-.127,-.183,.361], [-14,33,-34], [21,23,82], [.375,-.388], [.48,.07,.19], [-.4,-1,.2]),
  left: boardGrab(1,[.02,.15,0], [.264,.009,.369], [22,-32,52], [-11,-23,45], [.231,-.178], [-.32,-.17,.4], [1,.6,.12]),
  right: boardGrab(-1,[-.04,.15,0], [-.122,.116,.349], [-28,10,51], [-2,38,29], [.388,-.155], [.5,-.23,-.04], [-1,.75,.1]),
  up: boardGrab(1,[.7,-.02,.07], [-.1,-.08,.331], [18,38,-9], [-19,-24,51], [.23,-.211], [-.5,.13,.14], [1,-.58,.1]),
  down: boardGrab(1,[.1,.15,0], [.105,.411,.483], [26,-4,84], [-12,-33,-16], [.326,-.169], [-.35,-.27,.33], [.94,.65,-.1]),
  weddle: boardGrab(1,[.05,-.15,0], [.085,-.113,.35], [25,-14,-20], [-24,-15,71], [.255,-.435], [-.42,.3,.21], [.24,-1,-.2]),
  tailfish: boardGrab(-1,[-.49,.14,.02], [.004,.025,.352], [-18,-27,44], [9,32,25], [.223,-.195], [.27,-.18,.43], [-1,.51,.1])
};
const HOLD_ALT = {
  // Nuclear reaches across. Roast Beef threads the rear hand between open knees.
  none: boardGrab(-1,[.13,.15,0], [.063,-.317,.372], [-36,13,32], [67,4,59], [.2,-.412], [.24,.12,.46], [-.28,-.93,.12]),
  left: boardGrab(1,[.17,-.15,0], [.056,.413,.448], [-30,-6,-12], [30,-37,13], [.12,.5], [-.5,-.16,.15], [1,.52,-.24]),
  right: boardGrab(-1,[0,.15,0], [.023,-.14,.342], [-22,-10,18], [31,23,85], [.68,-.8], [.42,.22,.26], [-.05,-1,.18]),
  up: boardGrab(-1,[.42,-.14,.01], [-.053,-.111,.355], [-29,36,-16], [60,-17,72], [.104,-.244], [.38,.14,.36], [-.28,-.92,.13]),
  down: boardGrab(-1,[-.68,-.03,.07], [.15,-.044,.293], [-22,-35,11], [22,28,45], [.254,-.127], [.48,-.14,.17], [-1,-.45,.06])
};

const with_ = (f, g) => (o) => { f(o); g(o); };

// Authored in regular stance only. The free ankle target is measured from
// its hip (out, up, forward in the rider's frame). The deck stays rigid.
const ONE_FOOT = {
  benihana: {
    hand:-1, at:[-.65,-.035,.05], kick:[-.44,-.2,-.59], toe:[-24,8,43],
    pose:make(with_(lump(16, [9,-36,-8],-.05,14), o => {
      put(o,24,.42,-.17,.22); o[9] = -18; o[12] = 57;
    }))
  },
  madonna: {
    hand:1, at:[.73,-.035,.06], kick:[-.59,-.25,.45], toe:[-47,-7,-17],
    pose:make(with_(lump(-16, [-17,36,-6],.02,12), o => {
      put(o,42,-.45,.18,.07); o[9] = 28; o[12] = 75;
    }))
  },
  "no-comply": {
    kick:[-.26,-.72,.21], toe:[-8,0,16],
    pose:make(o => {
      o.set(B.air);
      put(o,15,.04,.13,.32); put(o,18,14,28,9);
      put(o,24,.34,-.19,.32); put(o,42,-.38,.23,-.19);
      o[9] = -10; o[12] = 67;
    })
  },
  "bean-plant": {
    hand:1, at:[.45,.14,.025], kick:[-.57,-.42,-.22], toe:[-33,11,32],
    pose:make(with_(lump(-18, [16,21,17],-.04,8), o => {
      put(o,42,-.3,.16,.36); o[9] = 36; o[12] = 74;
    }))
  }
};

const showMove = t => smooth(.02,.31,t) * (1-smooth(.62,.93,t));

// Solve the rear leg before mirroring, so goofy unclips the left foot.
function freeBoot(ankle, hip, foot, style) {
  const { loose, kick, one, step } = style;
  if (loose || step) {
    // Step to the toe side, lifting past the straps as the boot comes out.
    const lift = Math.max(loose,step);
    ankle.addScaledVector(col(foot,2,_f),.275*lift + .105*step);
    ankle.y = lerp(Math.max(.1*lift,ankle.y+.05*lift),.086,step) + .1*Math.sin(Math.PI*lift);
  }
  if (kick) {
    ankle.lerp(_a.fromArray(one.kick).add(hip),kick);
    _q.setFromRotationMatrix(foot);
    _q2.setFromRotationMatrix(turn(_m,...one.toe));
    foot.makeRotationFromQuaternion(_q.slerp(_q2,kick));
  }
  ankle.sub(hip).clampLength(.28,(THIGH+SHIN)*.995).add(hip);
}

// ---------- hands ----------
const TR = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()], SH = [new THREE.Vector3(), new THREE.Vector3()], EASY = [.72, .7, -.36];
function shoulders(o) {
  let up = at(turn(TR[0], o[3], o[4], o[5]), _a.set(o[0], o[2], -o[1]));
  _a.copy(OFF.spine).applyMatrix4(up); up = at(turn(TR[1], o[6], o[7], o[8]), _a);
  _a.copy(OFF.chest).applyMatrix4(up); up = at(turn(TR[2], o[9], o[10], o[11]), _a);
  for (const j of [0, 1]) SH[j].copy(OFF.arm[j]).applyMatrix4(up);
}
// Where a hand is, told from its own shoulder: out, behind, up, and which way the elbow points. Side on, the board poses are already written like that
function hand(o, board, j, out, behind, up, w = 1, elbow = EASY) {
  if (!(w > 0)) return;
  const s = j ? -1 : 1, i = j ? 42 : 24, q = board ? 0 : o[9] * 0.75 * RAD, cs = Math.cos(q), sn = Math.sin(q), x = out * s;
  const X = x * cs - behind * sn + (board ? 0 : SH[j].x), Y = x * sn + behind * cs - (board ? 0 : SH[j].z), Z = up + (board ? 0 : SH[j].y);
  o[i] += (X - o[i]) * w; o[i + 1] += (Y - o[i + 1]) * w; o[i + 2] += (Z - o[i + 2]) * w;
  o[i + 3] += (elbow[0] * s - o[i + 3]) * w; o[i + 4] += (elbow[1] - o[i + 4]) * w; o[i + 5] += (elbow[2] - o[i + 5]) * w;
  if (!board) { o[i + 6] += (.55 * s - o[i + 6]) * w; o[i + 7] += (.7 - o[i + 7]) * w; o[i + 8] += (-.45 - o[i + 8]) * w; }     // a pole held out of the way
}

// ---------- pressed onto one end ----------
// end: +1 the nose, -1 the tail. The other end comes up deg degrees and the snow takes the weight d metres from the feet, so the gear lies on it and not in it
const BUTTER = 29;
const NOSE = [make((o) => {
  put(o, 0, 0, -.35, 1.07); trunk(o, [0, 0, 27], [0, 0, 36], [0, 0, 42], [0, 0, 44]);
  both(o, [.15, -.1, lift(BUTTER, .6)], [0, 0, BUTTER], [.1, -1, 0], [.6, -.5, 1.5], EASY, [.55, .7, -.45]);
}), make((o) => {
  riding(o, [.06, 0, lift(BUTTER, .5, 0)], [0, -BUTTER, 0], [.27, .1, .93], [14, -7, 18], [16, -10, 27], [18, -8, 34], [66, 0, 42], [.1, [.4, -.12, .02], EASY, [0, -1, .3]], [-.24, [-.42, .02, .1], [-.6, .6, -.4], [0, -1, .3]]);
})];
const TAIL = [make((o) => {
  put(o, 0, 0, .45, .82); trunk(o, [0, 0, 24], [0, 0, 38], [0, 0, 47], [0, 0, 36]);
  both(o, [.15, .1, lift(BUTTER, .5)], [0, 0, -BUTTER], [.1, -1, 0], [.6, -.3, 1.2], EASY, [.55, .7, -.45]);
  o[16] = -.03; o[17] += .055; o[34] = .17; o[35] -= .03;      // a foot ahead with the leg long, the other back under a bent knee
}), make((o) => {
  riding(o, [-.05, 0, lift(BUTTER - 1, .45, 0)], [0, BUTTER - 1, 0], [-.5, .14, .7], [12, 10, 20], [18, 2, 30], [22, -8, 38], [60, 0, 38], [.04, [.42, -.16, .06], EASY, [0, -1, .3]], [-.3, [-.42, -.02, .06], [-.6, .6, -.4], [0, -1, .3]]);
})];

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
const PULL = [new THREE.Vector3(), new THREE.Vector3()];
const DUCK = new THREE.Matrix4();
function binding(s, j, kit) {
  const angle = (ANGLES[kit.bindingAngles] || ANGLES.duck15)[j];
  turn(DUCK, angle, 0, 0);
  // The binding centre sits under the arch, 64 mm ahead of the ankle.
  _a.set(0, ANKLE, -.064).applyMatrix4(DUCK);
  _a.x += s * (STANCES[kit.stanceWidth] || STANCES.medium);
  return DUCK.setPosition(_a);
}

// Deck space has +z along the nose. The solver authors the stance with
// +x along the nose and reflects the whole skeleton after solving for goofy.
export function boardBinding(out, side, kit) {
  const goofy = kit.stance === "goofy", front = side === (goofy ? "R" : "L");
  const mount = binding(front ? 1 : -1, front ? 0 : 1, kit);
  if (goofy) mirror(mount);
  return out.makeRotationY(goofy ? Math.PI/2 : -Math.PI/2).multiply(mount);
}

function mirror(m) {
  const q = m.elements;
  q[1] *= -1; q[2] *= -1; q[4] *= -1; q[8] *= -1; q[12] *= -1;
}

// The shortest route to the deck often cuts straight through a bent knee.
// During the reach and release, project each sleeve outside the jacket and
// both trouser legs, then restore the two bone lengths at the shoulder.
const hullBones = ["pelvis","chest","head","thigh_L","shin_L","ski_L","thigh_R","shin_R","ski_R"];
const hull = Array.from({length:hullBones.length}, () => new THREE.Vector3());
const shell = [[0,1,.193],[1,2,.19],[3,4,.16],[4,5,.145],[6,7,.16],[7,8,.145]];
const along = new THREE.Vector3(), away = new THREE.Vector3(), sample = new THREE.Vector3();
function fitSleeves(w) {
  let i = 0;
  for (const bone of hullBones) {
    hull[i++].setFromMatrixPosition(w(bone));
  }
  hull[2].lerp(hull[1],.27);
}
function clearSleeve(shoulder, elbow, wrist) {
  wrist.sub(elbow).setLength(FORE).add(elbow);
  for (let pass=0;pass<8;pass++) {
    let moved = false;
    for (const [a,b,radius] of shell) {
      along.subVectors(hull[b],hull[a]);
      const length2 = along.lengthSq();
      for (let i=1;i<=6;i++) {
        const upper = i<=3, t = upper ? i/3 : (i-3)/3;
        sample.copy(upper ? shoulder : elbow).lerp(upper ? elbow : wrist,t);
        away.subVectors(sample,hull[a]);
        away.addScaledVector(along,-clamp(away.dot(along)/length2,0,1));
        const d = away.lengthSq();
        if (d >= radius*radius) continue;
        moved = true;
        away.setLength(radius - Math.sqrt(d) + .003);
        if (upper) elbow.addScaledVector(away,1/t);
        else {
          elbow.addScaledVector(away,1-t);
          wrist.addScaledVector(away,t);
        }
      }
    }
    if (!moved) break;
    elbow.sub(shoulder).setLength(ARM).add(shoulder);
    wrist.sub(elbow).setLength(FORE).add(elbow);
  }
}

// o: a pose. W: a matrix for each bone. grip: { w, hand, foot, at, two } a hand on its way to the ski, and the other hand if both have hold
export function solve(o, W, board = false, grip = null, kit = {}, style = null) {
  const w = (n) => W[ID[n]];
  at(turn(w("pelvis"), o[3], o[4], o[5]), _a.set(o[0], o[2], -o[1]));
  let up = w("pelvis");
  ["spine", "chest", "head"].forEach((n, j) => { _a.copy(OFF[n]).applyMatrix4(up); up = at(turn(w(n), o[TRUNK[j + 1]], o[TRUNK[j + 1] + 1], o[TRUNK[j + 1] + 2]), _a); });
  if (board) at(turn(w("board"), o[18], o[19], o[20]), _a.set(o[15], o[17], -o[16])); else w("board").identity();
  // A board is rigid. On skis the free leg keeps its own target.
  const both_ = !board && grip?.w > 0 && grip.two || null;
  PULL[0].set(0, 0, 0); PULL[1].set(0, 0, 0);
  for (let q = 0; q < 2 && grip?.w > 0; q++) {
    const g = q ? both_ : grip, pull = PULL[q];
    if (!g) break;
    const i = g.foot > 0 ? 15 : 33;
    const deck = board ? w("board") : at(turn(_m, o[i+3], o[i+4], o[i+5]), _a.set(o[i], o[i+2], -o[i+1]));
    const shoulder = _b.copy(OFF.arm[g.hand > 0 ? 0 : 1]).applyMatrix4(w("chest"));
    const [x,y,z] = g.at;
    pull.set(x,z,-y).applyMatrix4(deck).sub(shoulder);
    const distance = pull.length(), reach = ARM + FORE + .095;
    if (distance > reach) pull.multiplyScalar((reach / distance - 1) * grip.w);
    else pull.set(0,0,0);
    if (board) deck.setPosition(_a.setFromMatrixPosition(deck).add(pull));
  }
  // Snapping into a grab, the springs can carry the board past where it is going. It stops short of the seat
  if (board) for (let n = 0; n < 3; n++) SIDE.forEach(([, s], j) => {
    _ank.setFromMatrixPosition(_m.multiplyMatrices(w("board"), binding(s, j, kit))).sub(_a.setFromMatrixPosition(w("pelvis")));
    const gap = _ank.length();
    if (gap < SEAT && gap > 1e-4) w("board").setPosition(_a.setFromMatrixPosition(w("board")).addScaledVector(_ank, SEAT / gap - 1));
  });
  SIDE.forEach(([S, s, i], j) => {
    // the leg: from the hip to where the boot is, the knee over the toes
    const foot = _foot[j];
    if (board) foot.multiplyMatrices(w("board"), binding(s, j, kit));
    else at(turn(foot, o[i + 3], o[i + 4], o[i + 5]), _a.set(o[i], o[i + 2], -o[i + 1]));
    _ank.setFromMatrixPosition(foot); _hip.copy(OFF.thigh[j]).applyMatrix4(w("pelvis"));
    if (board && j === 1 && (style?.loose || style?.kick || style?.step)) freeBoot(_ank,_hip,foot,style);
    const pull = !board && grip?.w > 0 ? (grip.foot === s ? PULL[0] : both_?.foot === s ? PULL[1] : null) : null;
    if (pull) {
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
  const protect = style?.air || grip?.w > 0;
  if (protect) fitSleeves(w);
  SIDE.forEach(([S, s, i], j) => {
    // the arm: from the shoulder to where the hand is
    const chest = w("chest"), arm = w("arm_" + S), sh = _hip.copy(OFF.arm[j]).applyMatrix4(chest);
    _w.set(o[i + 9], o[i + 11], -o[i + 10]); if (board) _w.add(sh);
    const planting = style?.plant && (style.vault || s>0) ? style.plant : 0;
    if (planting) _w.lerp(_a.set(.37*s,kit.poles==="short_park" ? .69 : .88,.23),planting);
    const mine = grip && grip.w > 0 ? (grip.hand === s ? grip : both_?.hand === s ? both_ : null) : null;
    if (mine) {
      const on = board ? w("board") : w(mine.foot > 0 ? "ski_L" : "ski_R");
      _g.set(mine.at[0], mine.at[2], -mine.at[1]).applyMatrix4(on);
      _u.subVectors(sh, _g).normalize();
      // Approach the ski beside the boot, with the glove spanning the
      // last hand's length from the wrist to the edge.
      if (!board && Math.abs(mine.at[1]) < .06) _u.lerp(col(on,0,_a).multiplyScalar(s),.78).normalize();
      _g.addScaledVector(_u, .1);
      _w.lerp(_g, grip.w);
    }
    joint(sh, _w, ARM, FORE, _h.set(o[i + 12], o[i + 14], -o[i + 13]), _e);
    if (protect) clearSleeve(sh, _e, _w);
    _up1.subVectors(sh, _e).normalize(); _up2.subVectors(_e, _w).normalize(); _hinge.crossVectors(_up2, _up1).normalize();
    at(limb(arm, _up1, _hinge), sh);
    at(limb(w("forearm_" + S), _up2, _hinge), _e); _w.copy(_e).addScaledVector(_up2, -FORE);
    // the top of the sleeve turns half as far as the arm does: no wrung-out shoulder
    const roll = w("armroll_" + S); _q.setFromUnitVectors(_a.copy(col(chest, 1, _g)), _up1); _m.makeRotationFromQuaternion(_q).multiply(_c2.extractRotation(chest));
    _q.setFromRotationMatrix(_m); _q2.setFromRotationMatrix(arm); roll.makeRotationFromQuaternion(_q.slerp(_q2, 0.5)); at(roll, sh);
    // the glove, with the pole through it
    _u.set(o[i + 15], o[i + 17], -o[i + 16]).normalize();
    if (planting) {
      // The GLB tip is 1.092 m down the grip axis. Aim it from the
      // solved wrist, including the shorter length of park poles.
      const length = 1.092 * (kit.poles==="short_park" ? .76 : 1);
      const down = clamp((_w.y-.025)/length,0,.99), reach = Math.sqrt(1-down*down);
      _u.lerp(_a.set(s*.22*reach,-down,-.9755*reach),planting).normalize();
    }
    if (board || kit.poles === "none") {
      _h.copy(_up2).add(_a.set(0, 0.16, 0)).normalize();
      if (mine && board) {
        _a.set(mine.at[0],mine.at[2],-mine.at[1]).applyMatrix4(w("board"));
        _h.lerp(_b.subVectors(_w,_a).normalize(),grip.w).normalize();
      }
      _u.negate().addScaledVector(_h,-_u.dot(_h)).normalize();
    } else _h.copy(_up2).addScaledVector(_u,-_up2.dot(_u)).normalize();
    at(w("pole_" + S).makeBasis(_x.crossVectors(_u, _h), _h, _z.copy(_u).negate()), _w);
  });
  return W;
}
const _c2 = new THREE.Matrix4();
export const frames = () => BONES.map(() => new THREE.Matrix4());
export const bindFrames = () => solve(BIND, frames());

// ---------- the springs ----------
const FREQ = new Float64Array(N), DAMP = new Float64Array(N).fill(0.9);
for (let i = 0; i < 3; i++) { FREQ[i] = 15; FREQ[3 + i] = 14; FREQ[6 + i] = 12; FREQ[9 + i] = 10.5; FREQ[12 + i] = i === 0 ? 13 : 9; for (const [, , b] of SIDE) { FREQ[b + i] = 26; FREQ[b + 3 + i] = 24; FREQ[b + 6 + i] = 14; FREQ[b + 9 + i] = 11; DAMP[b + 9 + i] = 0.62; FREQ[b + 12 + i] = 9; FREQ[b + 15 + i] = 10; DAMP[b + 15 + i] = 0.55; } }
const wave = (t, a, b) => Math.sin(t * a) * 0.6 + Math.sin(t * b + 1.7) * 0.4;

// what a hand has hold of, or is going for
const held = (k, board) => { const table = k.alt ? (board ? HOLD_ALT : ALT) : board ? HOLD : GRAB; return table[k.hold] || table.none; };

// One pole and scissored skis for the plant. The vault pushes on both
// poles and brings the two tips up together as the hands sweep back.
function polePose(o, vault, short, t, load, show) {
  if (load) for (const [,s,i] of SIDE) {
    if (!vault && s < 0) continue;
    const height = short ? .69 : .88;
    const reach = i+9;
    o[reach] = lerp(o[reach],s*.37,load);
    o[reach+1] = lerp(o[reach+1],-.23,load);
    o[reach+2] = lerp(o[reach+2],height,load);
    o[i+15] = lerp(o[i+15],s*.16,load);
    o[i+16] = lerp(o[i+16],.57,load);
    o[i+17] = lerp(o[i+17],-.83,load);
  }
  if (!show) return;
  const sweep = smooth(.12,.65,t);
  o[11] += (vault ? 21 : -12)*show;
  o[9] += (vault ? 0 : 48)*show;
  for (const [,s,i] of SIDE) {
    const plant = vault || s>0;
    nudge(o,i, s*show*(vault ? -.04 : .18), show*(vault ? -.21 : s*.14), show*(vault ? .2 : s>0 ? .21 : -.08));
    o[i+5] += show*(vault ? -25 : 16*s);
    o[i+3] += show*(vault ? 0 : s*18);
    hand(o,false,s>0 ? 0 : 1,plant ? .16 : .38,plant ? -.28+.61*sweep : -.08,
      plant ? -.34+.44*sweep : .26,show);
    o[i+15] = lerp(o[i+15],s*(plant ? .28 : .83),show);
    o[i+16] = lerp(o[i+16],plant ? .63+.4*sweep : .25,show);
    o[i+17] = lerp(o[i+17],plant ? -.9+1.16*sweep : .55,show);
  }
}

function freestyle(o,k,board,style,kit) {
  const { one, pole, show } = style;
  if (!k.air) {
    const load = k.styleLoad || 0, land = k.styleLand || 0;
    if (!load && !land) return;
    if (load) {
      mix(o,board ? B.crouch : CROUCH,load*.82);
      o[9] -= load*(board ? 28 : 19);
      if (pole) polePose(o,style.vault,kit.poles==="short_park",0,load,0);
    }
    if (land) {
      o[2] = Math.max(.39,o[2]-.16*land);
      o[11] += 14*land; o[14] -= 9*land;
      if (!board) shoulders(o);
      for (const j of [0,1]) hand(o,board,j,.34,-.23,-.14,land*.8);
    }
    return;
  }
  if (!show || one) return;
  if (pole) {
    shoulders(o);
    polePose(o,style.vault,false,k.moveT,0,show);
    return;
  }

  // Let the lead shoulder initiate the entry. The head opens towards
  // the landing before the legs come down. Manual grabs own both arms.
  const side = Math.sign(k.spin || k.axisTilt || 1), t = k.moveT;
  const flat = k.axis === "flat", twist = k.axis === "mctwist";
  const misty = k.axis === "misty", rodeo = k.axis === "rodeo", under = k.axis === "underflip";
  const late = under ? smooth(.16,.42,t) : 1;
  const open = flat || rodeo || (under && t < .3);
  const spot = smooth(.48,.79,t), lead = side * show;
  if (k.grab && k.hold) return;
  o[12] += lead * (12 + 32*spot);
  const tuck = flat ? .13 : twist ? .4 : misty ? (k.move==="misty-720" ? .43 : .32)
    : rodeo ? .22 : under ? .12 + .29*late : .37;
  const kick = flat ? 21 : twist ? -22 : misty ? -13 : rodeo ? 25 : under ? -22*late : -8;
  const turn = flat ? 32 : twist ? -28 : misty ? -16 : rodeo ? 22 : under ? 26-42*late : -8;
  o[9] += lead * (flat ? -30 : twist ? 14 : rodeo ? -22 : 13) * (1-spot);
  o[10] += lead * (twist ? -14 : rodeo ? 17 : misty ? 15 : 0);
  o[11] += show * (flat ? -16 : twist ? 10 : misty ? 14 : rodeo ? -31 : under ? -22*late : 0);
  if (board) {
    o[17] = lerp(o[17],tuck,show);
    o[19] += kick*lead;
    o[18] += turn*lead;
  } else for (const [,s,i] of SIDE) {
    o[i+2] = lerp(o[i+2],tuck+.12+side*s*(open ? .13 : .06),show);
    o[i+5] += (kick+s*7)*show;
    o[i+3] += turn*lead;
  }
  if (!board) shoulders(o);
  for (const [,s] of SIDE) {
    const front = side===s;
    const up = flat ? (front ? .26 : -.12) : twist ? (front ? -.37 : .28)
      : rodeo ? (front ? .43 : .06) : misty ? (front ? -.28 : .14) : under ? .3-.55*late : -.12;
    hand(o, board, s>0 ? 0 : 1, open ? .43 : .21, front ? -.27 : .24, up, show);
  }
}

export function createBody() {
  const now = P(), vel = P(), goal = P(), tmp = P(), W = frames(), out = frames(), root = new THREE.Matrix4(), t1 = new THREE.Matrix4(), t2 = new THREE.Matrix4();
  const release = P();
  let holdWeight = 0;
  const grip = { w: 0, reach: 0, hand: -1, foot: -1, at: [0, 0, 0], two: null };
  let beat = 0, groove = 0, pressEnd = 1, coil = 0, sprung = 0, buttV = 0, buttWas = 0, deep = 0;
  const style = { air:false, one:null, pole:false, vault:false, plant:0, loose:0, step:0, kick:0, show:0 };
  let corkMix = 0, tilt = null;
  let first = true, wasBoard = false, wasGoofy = false, wasWalk = false, bump = 0, slow = 0, vyWas = 0, yWas = 0, side = 1, plant = 0, plantS = 1, lastC = 0, spinWas = 0, spinV = 0, flipWas = 0, flipV = 0, airT = 0, pivot = 0, roll = 0, tum = 0, stunT = 0, cheerT = 0, moved = false, xWas = 0, zWas = 0;
  const SIDES = { x: 0 };
  function aim(k, t, dt, board, goofy, cross, hard, S, kit) {
    const o = goal, v = k.v, ath = smooth(1.5, 13, v), c = clamp(-k.lean * (board && goofy ? -1 : 1), -1, 1) * (0.34 + 0.66 * smooth(4, 15, v)), ride = smooth(0.4, 2.6, v), air = k.air;
    const free = !board && kit.poles === "none", flip = board && goofy ? -1 : 1, steer = clamp(k.steer || 0, -1, 1) * flip;
    const idle = 1 - ride, breath = Math.sin(t * 1.7) * 0.5 + 0.5;
    if (k.walk) {
      o.set(board && B.stand ? B.stand : STAND);
      const gait = clamp(k.motion || 0, 0, 1), swing = Math.sin(k.stride || 0) * 0.2 * gait;
      o[16] += swing; o[34] -= swing;
      o[2] += Math.abs(Math.cos(k.stride || 0)) * 0.018 * gait;
      o[12] += clamp(k.look || 0, -1.1, 1.1) / RAD;
      if (!board && (kit.poles === "none" || kit.ride === "board")) {      // empty hands hang, and swing against the feet
        shoulders(o);
        for (const j of [0, 1]) hand(o, false, j, .12, -.05 + (j ? 1 : -1) * swing * -.9, -.45 + Math.abs(swing) * .16, 1, [.5, .85, -.1]);
      }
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
      // every so often the looking about stops, and they lean out for a good look down the line
      const look = smooth(0.35, 0.8, Math.sin(t * 0.47)) * idle, sh = wave(t, 0.43, 0.71) * 0.03 * idle; o[0] += sh; o[2] += (breath - 0.5) * 0.008; o[11] -= breath * 1.6; o[12] += wave(t, 0.29, 0.53) * 24 * idle * (1 - look); o[14] += wave(t, 0.37, 0.9) * 5 * (1 - look);
      if (!(k.butter || k.crouch || k.tuck)) { o[1] -= 0.035 * look; o[2] -= 0.03 * look; o[5] += 4 * look; o[8] += 7 * look; o[11] += 10 * look; o[14] += 5 * look; o[7] += 2.5 * look * Math.sin(t * 1.3); } o[4] += sh * 60; o[24] += sh * 0.6; o[42] += sh * 0.6; o[26] += (breath - 0.5) * 0.012; o[44] += (breath - 0.5) * 0.012;
    }
    if (!air) {
      o[2] += 0.05 * (k.give || 0);
      if (k.steel) {
        mix(o, board ? B.steel : STEEL, 1); const y = (k.spin / RAD) * (board && goofy ? -1 : 1), w = wave(t, 3.1, 5.3);
        const kind = k.slideKind || "", blunt = kind === "blunt", nblunt = kind === "noseblunt", lip = kind === "lipslide", turned = clamp(y, -110, 110), way = Math.sign(turned) || 1;
        // The loaded binding comes across the bar. Straight presses
        // balance farther out, where the tip begins to curl upwards.
        const end = k.railLoad ?? ((blunt ? -1 : nblunt ? 1 : 0) * (k.sw ? -1 : 1));
        const up = Math.abs(end), cross = Math.abs(Math.sin(k.spin));
        const tip = end * lerp(13,blunt || nblunt ? 20 : 9,cross);
        if (end) {
          const d = up * lerp(board ? .57 : .66,blunt || nblunt ? .41 : .32,cross), sign = Math.sign(end);
          if (board) {
            o[15] = -d * sign * Math.cos(tip * RAD);
            o[17] = d * Math.sin(Math.abs(tip) * RAD) + .001;
            o[19] = -tip;
            o[0] = lerp(-.13,.015,cross) * end;
            o[2] -= .025 * up;
            o[1] += .03 * up;
            o[4] -= 7 * end;
            o[7] += 5 * end;
            o[14] += 14 * up;
            o[21] += end > 0 ? .06 : .16;
            o[39] -= end > 0 ? .16 : .06;
          } else {
            for (const i of [15,33]) {
              o[i+1] = (d*Math.cos(tip*RAD) - ANKLE*Math.sin(Math.abs(tip)*RAD)) * sign;
              o[i+2] = lift(Math.abs(tip),d);
              o[i+5] = tip;
            }
            o[1] = lerp(.13,lerp(.24,.085,cross)*sign,up);
            o[2] += (end > 0 ? .07 : .04) * up;
            for (const i of [5,8,11]) o[i] += (end > 0 ? 9 : -5) * up;
            o[14] += 14 * up;
          }
        }
        // On a straight 50-50 put the rail under the loaded ski, not
        // in the gap between the two bases. Centre both for a rail slide.
        if (!board) {
          const load = 1 - smooth(0, 36, Math.abs(turned));
          o[15] -= .17 * load; o[33] -= .17 * load;
          o[35] += .045 * load; o[0] -= .055 * load;
        }
        // Unweight the board/skis during the pivot into the second grind.
        if (k.swapLift) {
          o[2] -= .09*k.swapLift;
          o[9] -= 16*k.swapLift*Math.sign(turned || 1);
          o[11] += 10*k.swapLift;
        }
        if (lip) { o[2] -= 0.075; o[1] += 0.03; o[5] += 4; o[8] += 7; o[11] += 9; }
        // hips stay with the gear, shoulders go back down the line: further round the harder the slide
        const wring = blunt || nblunt ? 0.6 : lip ? 0.56 : 0.42;
        o[3] -= turned * (wring * 0.3); o[6] -= turned * (wring * 0.62); o[9] -= turned * wring; o[12] -= clamp(turned * 0.85, -70, 70) * (board ? 0.5 : 1);
        o[4] += w * 3; o[7] += w * 5; o[10] += w * 7; o[0] -= w * 0.02;
        if (!board) shoulders(o);
        const lead = way > 0 ? 1 : 0, w2 = wave(t + 2, 3.7, 6.1) * 0.07;      // the arm that points down the steel, and the one left behind
        const A = blunt ? [0.38, -0.2, 0.16, 0.42, 0.06, 0.2] : nblunt ? [0.44, 0.1, 0.12, 0.38, 0.2, 0.02] : lip ? [0.4, -0.12, 0.2, 0.42, 0.12, -0.16] : [0.45, -0.07, -0.02, 0.45, 0.03, -0.02];
        hand(o, board, lead, A[0], A[1] + w2, A[2] + w * 0.1, 1); hand(o, board, 1 - lead, A[3], A[4] - w2, A[5] - w * 0.1, 1);
      }
      if (k.tuck && !k.steel) { mix(o, board ? B.tuck : TUCK, 0.94 * ride); if (!board) { o[0] -= 0.12 * c; for (const i of [4, 7, 10]) o[i] += 12 * c; for (const i of [18, 36]) o[i + 1] += 18 * c; } }
      if (k.brake && v > 0.4 && !k.steel) {
        if (board) { if (c > 0.25) mix(o, B.toe, 0.8); else mix(o, B.heel, 0.8); swing(o, (c > 0.25 ? -1 : 1) * 66 * smooth(1, 5, v)); }
        else { const fast = smooth(3.5, 7.5, v); mix(o, PLOUGH, 1 - fast * 0.98); if (fast > 0) { skid(tmp, (k.slash ? Math.sign(k.slash) : side), Math.abs(k.slash || 0)); mix(o, tmp, fast); } }
      }
      if (k.crouch > 0) {      // wound right down, eyes up on where they are going to jump
        const q = k.crouch;
        if (k.steel) { o[2] -= 0.13 * q; for (const i of [5, 8, 11]) o[i] += 8 * q; }
        else { mix(o, board ? B.crouch : CROUCH, q * 0.95); o[2] -= 0.065 * q * q; o[1] += 0.03 * q * q; o[8] += 5 * q; o[11] += 7 * q; }
        o[14] -= (k.steel ? 6 : 13) * q;
      }
      // the poles: the hand on the inside of the coming turn reaches down the hill as the edges change over
      if (free) plant = 0;
      else if (!board && lastC * c < 0 && v > 5 && !k.tuck && !k.brake && plant <= 0) { plant = 0.46; plantS = c > 0 ? 1 : 0; }
      if (Math.abs(c) > 0.04) lastC = c;
      if (plant > 0) { plant -= dt; const w = Math.sin(Math.PI * clamp(1 - plant / 0.46, 0, 1)), i = plantS ? 33 : 15; nudge(o, i + 9, 0, -0.16 * w, -0.15 * w); o[i + 16] += (-0.42 - o[i + 16]) * w; o[i + 17] += (-1 - o[i + 17]) * w; }
      // what the snow does to the skis: they chatter, the head does not
      const rough = 0.0045 * smooth(7, 26, v) * (0.5 + hard) * (1 + c * c);
      if (rough > 0 && !k.steel) { const a = wave(t, 71, 113) * rough, b = wave(t + 5, 67, 127) * rough; o[17] += a; o[35] += board ? a : b; o[5] += a * 90; nudge(o, 24, 0, 0, b * 1.6); nudge(o, 42, 0, 0, a * 1.6); }
      const ab = bump; o[2] += ab; o[1] += Math.max(0, -ab) * 0.35; o[8] += -ab * 60; o[11] += -ab * 70; if (!board) { o[26] += ab * 0.55; o[44] += ab * 0.55; }
      if (k.hit > 0) { const h = k.hit; o[2] = Math.max(.41 - .04 * deep, o[2] - .41 * h); o[1] += .12 * h; o[5] += 16 * h; o[8] += 27 * h; o[11] += 32 * h; o[14] -= 6 * h; if (board) { nudge(o, 24, 0.08 * h, 0, 0); nudge(o, 42, -0.08 * h, 0, 0); } else { nudge(o, 24, 0.14 * h, 0.04 * h, -0.26 * h); nudge(o, 42, -0.14 * h, 0.04 * h, -0.26 * h); } }
      if (!board && cross) for (const [, , i] of SIDE) o[i + 2] += clamp(o[i] * cross, -0.09, 0.09);     // a foot each on the slope across them
      // a heavy one takes longer to stand up out of than the hit itself: hips low and back, knees doing the work, eyes already up
      if (deep > 0 && !k.steel) { const d = deep * (1 - 0.6 * (k.crouch || 0)); o[2] = Math.max(.39, o[2] - .13 * d); o[1] += .04 * d; o[11] += 5 * d; o[14] -= 9 * d; }
      // riding along to whatever is in their ears: the knees keep the beat, hips and shoulders sway against each other at half the speed, the head nods a touch late
      const g = groove, p = Math.sin(beat), q = Math.sin(beat / 2), r = Math.sin(beat / 2 + 0.8), drop = (0.62 * p + 0.26 * Math.sin(beat * 2 + 0.8)) * 0.021 * g;
      if (g > 0.01) {
        o[2] -= drop; o[1] += drop * 0.45; o[0] += q * (board ? 0.011 : 0.017) * g;
        o[4] -= q * 1.7 * g; o[7] += q * 2.2 * g; o[10] += q * 3.6 * g; o[6] += r * 2.4 * g; o[9] += r * 4.6 * g;
        o[8] += p * 1.4 * g; o[11] += p * 2.4 * g; o[13] += q * 2.6 * g; o[14] += Math.sin(beat - 0.7) * 4.6 * g;
        if (!free) for (const i of [24, 42]) { const s = i === 24 ? 1 : -1; nudge(o, i, 0, r * s * 0.03 * g, Math.sin(beat - 0.5 + s * 0.35) * 0.02 * g); }
      }
      // the look goes round first and the body follows it
      o[13] -= steer * 5 * ride; o[9] += steer * 4 * ride;
      if (free && !k.steel) {     // no poles: elbows soft, hands loose, the outside one coming through ahead of the turn and the inside one trailing low
        shoulders(o);
        const h = Math.max(k.hit || 0, deep * 0.8), tuck = k.tuck ? 0.9 * ride : 0, down = k.crouch || 0, lead = clamp(0.7 * c - 0.45 * steer * ride, -1, 1);
        for (const j of [0, 1]) {
          const s = j ? -1 : 1, u = s * lead, a = Math.sin(beat / 2 + 0.8 + (j ? Math.PI : 0)) * g, b = wave(t + j * 4.1, 0.83, 1.57), lag = Math.sin(beat - 0.9 + j * 0.8) * g;
          let out = lerp(0.13, 0.23, ride) + 0.07 * Math.abs(lead) + 0.015 * b, behind = lerp(-0.05, -0.2, ride) - 0.12 * u + 0.055 * a + 0.02 * b, up = lerp(-0.45, -0.35, ride) + (u > 0 ? 0.13 : 0.03) * u - 0.022 * lag + 0.02 * a;
          out = lerp(out, 0.25, down); behind = lerp(behind, 0.24, down); up = lerp(up, -0.33, down);            // swung back, ready to throw
          out = lerp(out, 0.37, h); behind = lerp(behind, -0.17, h); up = lerp(up, -0.27 - 0.04 * s, h);          // caught wide and low
          hand(o, false, j, out, behind, up, 1 - tuck, [0.62 + 0.2 * h, 0.8, lerp(-0.32, 0.05, down)]);
        }
      }
      // on the nose or the tail
      if (Math.abs(k.butter || 0) < 0.05) pressEnd = k.sw ? -1 : 1;      // which end that is was settled when they leaned on it
      // A slow grab rolls through the same nose or tail pose as a hand
      // butter. This is visual only and cannot farm extra butter points.
      const by = clamp((k.butter || 0) * pressEnd, -1, 1), press = k.steel ? 0 : smooth(0, 0.8, Math.abs(by)), loose_ = clamp((k.wobble || 0) + 0.7 * (k.catchRisk || 0), 0, 1);
      const w1 = wave(t, 3.9, 6.3), w2 = wave(t + 3, 4.7, 7.9), flail = 0.045 + 0.15 * loose_;
      if (press > 0) {
        const set = (by > 0 ? NOSE : TAIL)[board ? 1 : 0], round = clamp(buttV / 4, -1, 1) * flip, down = k.crouch || 0;
        const poke = tmp; poke.set(set);
        poke[2] -= 0.13 * down; for (const i of [5, 8, 11]) poke[i] += 7 * down;
        poke[0] += (board ? 0 : -0.07 * c) + w1 * 0.012; if (board) poke[1] -= 0.09 * c; else for (const i of [4, 7, 10]) poke[i] += 8 * c;
        poke[2] -= drop * 0.6;
        poke[4] += w1 * (2 + 8 * loose_); poke[7] += w1 * (3 + 12 * loose_); poke[10] += w2 * (4 + 14 * loose_);
        poke[6] += round * 12; poke[9] += round * 24; poke[12] += round * 26 + steer * 8;      // shoulders wind the turn up, eyes stay down on the feet
        if (!board) shoulders(poke);
        for (const j of [0, 1]) {
          const s = j ? -1 : 1, across = round * s;      // one arm comes through in front, the other is thrown out behind
          hand(poke, board, j, 0.42 - 0.12 * Math.max(0, -across), (by > 0 ? (board ? -0.04 : 0.02) : -0.19) + 0.2 * across + w2 * flail * s, (by > 0 ? 0.07 : 0.05) + (j ? w1 : w2) * flail * 1.5 - 0.16 * down, 1);
        }
        mix(o, poke, press);
      }
      if (loose_ > 0.02) {      // that nearly went: arms going round, everything else trying to stay over the feet
        const w = loose_ * (1 - 0.6 * press), a = t * 13;
        // Counter-rotate over the planted edge as the tails skid back in line.
        const pivot = clamp((k.twist || 0) / RAD, -45, 45) * w;
        o[6] -= pivot * .45; o[9] -= pivot * .7; o[12] -= pivot;
        if (!board) shoulders(o);
        o[4] += Math.sin(t * 9) * 7 * w; o[7] += Math.sin(t * 9 + 0.6) * 10 * w; o[10] += Math.sin(t * 9 + 1.2) * 12 * w; o[2] -= 0.05 * w;
        for (const j of [0, 1]) { const s = j ? -1 : 1; hand(o, board, j, 0.38, Math.sin(a * s) * 0.2, 0.08 + Math.cos(a + j) * 0.22, w * 0.85); }
      }
      // rode away from a big one: a nod or two, and a loose pump of one hand
      if (k.stomp > 0 && !k.tuck && !k.brake && !k.steel && press < 0.2 && !(k.stun > 0)) {
        const u = 1 - k.stomp, w = smooth(0.1, 0.3, u) * (1 - smooth(0.74, 1, u)) * (1 - (k.hit || 0)) * (1 - (k.crouch || 0)), n = Math.sin(u * Math.PI * 2 * 2.6);
        if (w > 0) {
          if (!board) shoulders(o);
          o[14] += (4 + 11 * n) * w; o[11] -= (6 - 3 * n) * w; o[8] -= 4 * w; o[2] += (0.03 - 0.014 * n) * w; o[10] += 4 * w;
          const j = board ? 0 : 1; hand(o, board, j, 0.2, -0.27, 0.05 + 0.13 * n, w, [0.7, 0.35, -0.75]); hand(o, board, 1 - j, 0.17, -0.02, -0.41, w * 0.6, [0.5, 0.85, -0.1]);
        }
      }
    } else {
      const land = k.vy < 0 ? 1 - smooth(0.25, 1.7, k.high) : 0, up = smooth(0, 0.22, airT), A = board ? B.air : AIR, R = board ? B.reach : REACH;
      mix(o, R, 1); mix(o, A, up * (1 - land));
      o[14] -= 9 * land;     // spotted it
      if (free) {      // open hands, thrown up off the lip, floating uneven at the top, then out in front to meet the snow
        shoulders(o);
        const thrown = sprung * (1 - smooth(0.12, 0.42, airT)), b = wave(t, 2.3, 3.9) * 0.05;
        for (const j of [0, 1]) {
          const s = (j ? -1 : 1) * side; let out = 0.38, behind = -0.05 - 0.1 * s + b * s, rise = -0.02 + 0.09 * s + b;
          out = lerp(out, 0.33, land); behind = lerp(behind, -0.26, land); rise = lerp(rise, -0.17, land);
          hand(o, false, j, lerp(out, 0.28, thrown), lerp(behind, -0.36, thrown), lerp(rise, 0.14, thrown), 1);
        }
      }
      // the jump itself: everything they had wound up goes into the legs at once, and the end they left off is the last to leave
      const e = sprung * (1 - smooth(0.08, 0.3, airT));
      if (e > 0) {
        o[2] += (1.0 - o[2]) * e; o[1] += (0.03 - o[1]) * e; o[5] -= 6 * e; o[8] -= 11 * e; o[11] -= 14 * e; o[14] -= 5 * e;
        const off = (k.nollie ? 1 : -1) * (k.sw ? -1 : 1) * e;
        if (board) { o[17] += (0.05 - o[17]) * e; o[19] -= 17 * off; } else for (const i of [15, 33]) { o[i + 2] += (0.17 - o[i + 2]) * e; o[i + 5] += (k.nollie ? 15 : 9) * off; }
        if (!free) for (const i of [24, 42]) nudge(o, i, 0, -0.06 * e, 0.16 * e);
      }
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
      // a shifty: the legs take the gear round and the shoulders stay where they were going
      if (k.shifty && f < 0.2 && Math.abs(k.spin || 0) < 1.4) { const y = (k.spin || 0) / RAD * flip * (1 - land); o[3] -= y * 0.25; o[6] -= y * 0.6; o[9] -= y * 0.95; o[12] -= y * 0.9; }
      if (style.one) mix(o,style.one.pose,style.show);
      else if (!style.pole && k.grab && k.hold) {
        const g = held(k, board), more = clamp(k.tweak ?? 1, 0, 1);
        if (board) tmp.set(g.pose);
        else { skiGrab(tmp, g, flipV < 0 && !g.two ? f : 0); tmp[12] += sp * 32; }
        // pushed all the way: a little more turn in the hips, and the spare hand up
        if (more > 0) { const s = -g.hand; tmp[3] += 7 * s * more; tmp[9] -= 7 * s * more * (board ? 1 : 1 - f); if (!g.two) nudge(tmp, g.hand > 0 ? 42 : 24, 0, 0.05 * more, 0.1 * more); }
        mix(o, tmp, board ? 1 : 1 - land);
      }
    }
    if (k.move || k.styleLoad || k.styleLand) freestyle(o,k,board,style,kit);
    if (k.sw && !k.steel && !k.grab && Math.abs(k.butter || 0) < 0.2) { if (board) { o[12] = -40; o[9] -= 10; } else if (!air || Math.abs(spinV) < 1) { o[6] += 14; o[9] += 30; o[12] = Math.max(o[12], 0) + 78; } }
    if (k.glance) { o[12] += k.glance * 52; o[9] += k.glance * 19; }
    if (k.wave) {
      shoulders(o);
      hand(o, false, 1, .33, -.18, .21, k.wave, [.6, .8, .08]);
    }
    o[12] += steer * (board ? 19 : 25) * ride * (air ? 0.35 : k.steel ? 0 : 1 - Math.min(1, Math.abs(k.butter || 0)));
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
      if (first || board !== wasBoard || goofy !== wasGoofy || far || !!k.walk !== !!wasWalk) { first = true; wasBoard = board; wasGoofy = goofy; wasWalk = !!k.walk; tilt = null; corkMix = bump = slow = 0; plant = 0; spinV = flipV = 0; airT = 0; pivot = k.air ? 0.9 : 0; holdWeight = grip.reach = grip.w = 0; tum = 0; stunT = 0; lastC = 0; groove = sprung = coil = buttV = deep = 0; }
      // how fast the snow is rising under the skis, against how fast it has been: the knees take the difference
      const vy = dt > 0 && !first ? (k.y - yWas) / dt : 0;
      if (dt > 0) {
        if (first) { slow = 0; vyWas = 0; } else if (k.air) { bump *= Math.exp(-dt * 6); slow = vy; }
        else { slow += (vy - slow) * (1 - Math.exp(-dt * 5)); bump = clamp((bump + (slow - vy) * dt) * Math.exp(-dt * 4.5), -0.2, 0.09); }
        spinV += ((k.spin - spinWas) / dt - spinV) * (1 - Math.exp(-dt * 16)); if (Math.abs(spinV) > 30) spinV = 0;
        flipV += ((k.flip - flipWas) / dt - flipV) * (1 - Math.exp(-dt * 16)); if (Math.abs(flipV) > 30) flipV = 0;
        const off = k.air && !airT;
        airT = k.air ? airT + dt : 0;
        if (off) { sprung = coil; if (coil > 0.15 && !k.steel) { vel[2] += 2.4 * coil; vel[8] -= 160 * coil; vel[11] -= 200 * coil; vel[26] += 2.2 * coil; vel[44] += 2.2 * coil; } }     // all of it at once
        coil = k.air ? 0 : k.crouch > 0 ? k.crouch : coil * Math.exp(-dt * 14);
        if (!k.air) sprung = 0;
        const bs = k.butterSpin || 0; let was = (bs - buttWas) / dt; if (Math.abs(was) > 12) was = 0;
        buttV += (was - buttV) * (1 - Math.exp(-dt * 10)); buttWas = bs;
        const heavy = k.air || k.stun > 0 ? 0 : smooth(0.45, 0.95, k.hit || 0); deep = Math.max(heavy, deep * Math.exp(-dt * 3.4)); if (deep < 0.01) deep = 0;
        // the groove: strongest when cruising, put away for a tuck, a hard turn, steel or a landing
        const easy = smooth(0.4, 4, k.v) * (1 - 0.7 * smooth(17, 27, k.v)) * (1 - 0.6 * Math.min(1, Math.abs(k.lean || 0))) + 0.32 * (1 - smooth(0.4, 2.6, k.v));
        const want = k.air || k.walk || k.stun > 0 || k.brake ? 0 : easy * (k.tuck ? 0.12 : 1) * (k.steel ? 0.2 : 1) * (1 - 0.75 * (k.crouch || 0)) * (1 - 0.55 * Math.min(1, Math.abs(k.butter || 0))) * (1 - Math.min(1, (k.hit || 0) * 1.6 + deep)) * (S?.calm ? 0.35 : 1);
        groove += (want - groove) * (1 - Math.exp(-dt * (want < groove ? 7 : 1.8)));
        beat = (beat + dt * 9.3 * (1 + 0.05 * Math.sin(time * 0.21))) % (Math.PI * 4);
      }
      yWas = k.y; xWas = k.x; zWas = k.z; spinWas = k.spin; flipWas = k.flip; if (!k.air) { spinV *= 0.8; flipV *= 0.8; }
      style.air = k.air;
      style.one = board && ONE_FOOT[k.move];
      style.vault = k.move === "pole-vault";
      style.pole = !board && (k.move === "pole-plant" || style.vault);
      style.plant = style.pole ? (k.air ? 1-smooth(0,.16,k.moveT || 0) : k.styleLoad || 0) : 0;
      const stepping = board && (k.move === "no-comply" || k.move === "bean-plant");
      style.step = stepping ? (k.air ? 1-smooth(0,.30,k.moveT || 0) : k.styleLoad || 0) : 0;
      style.show = k.air && k.move ? showMove(k.moveT || 0) : 0;
      style.kick = style.one ? style.show : 0;
      const step = board && k.loose && !k.walk && !k.stun ? 1 : 0;
      style.loose = first ? step : style.loose + clamp(step-style.loose,-dt*7,dt*7);
      // Hold an Indy through the inverted part of the McTwist. It is
      // choreography only. A chosen grab owns the hands and the score.
      if (board && k.air && k.axis === "mctwist" && !k.grab && k.moveT >= .18 && k.moveT < .65) {
        k = {...k, grab:true, hold:"none", alt:false, tweak:0};
      }
      aim(k, time, dt, board, goofy, cross, hard, S, kit);
      // Let go before opening the knees. Otherwise the departing arm
      // pulls the board through the hip as the switch stance unwinds.
      if (board && k.air && !style.one && !style.pole) {
        if (k.grab && k.hold) {
          release.set(goal);
          holdWeight = 1;
        } else {
          holdWeight = Math.max(0,holdWeight - dt*5);
          mix(goal,release,smooth(0,1,holdWeight));
        }
      } else holdWeight = 0;
      if (first) { now.set(goal); vel.fill(0); first = false; }
      else if (dt > 0) {
        const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n, quick = k.stun > 0 ? 1.25 : 1;
        for (let s = 0; s < n; s++) for (let i = 0; i < N; i++) { const f = FREQ[i] * quick; vel[i] += (f * f * (goal[i] - now[i]) - 2 * DAMP[i] * f * vel[i]) * h; now[i] += vel[i] * h; }
      }
      // The bindings make hard contact on the first frame of a slide.
      // Leave the hips and shoulders on springs so the knees absorb it.
      if (k.steel) {
        for (const first of [15, 33]) for (let i = first; i < first + 6; i++) {
          now[i] = goal[i]; vel[i] = 0;
        }
        grip.reach = grip.w = 0;
        pivot = 0;
      }
      const g = style.one ? (style.one.hand && style.show ? style.one : null) : !style.pole && k.grab && k.hold ? held(k, board) : null;
      // Fold first, then close the hand. Pulling a rigid board all the
      // way to the wrist on the first frame folds a knee through the hip.
      if (g && grip.at !== g.at) {
        grip.reach = 0;
        grip.hand = g.hand; grip.foot = g.foot || 0; grip.at = g.at; grip.two = g.two || null;
      }
      grip.reach = clamp(grip.reach + dt * (g ? 4.8 : -9),0,1);
      grip.w = smooth(.25,1,grip.reach);
      if (style.one) grip.w = g ? style.show : 0;
      solve(now, W, board, grip, kit, style);
      // over and round: about the middle of the body in the air, about the feet on the snow
      const e = dt > 0 ? 1 - Math.exp(-dt * 9) : 1; pivot += ((k.air ? 0.86 : 0) - pivot) * (k.air ? 1 : e);
      const down = k.stun > 0 && k.fallen !== 0; if (down) { tum = Math.min(1, tum + dt / 0.62); } else tum = 0;
      const ease = tum * tum * (3 - 2 * tum), yaw = (k.spin || 0) + (k.twist || 0) + (k.butterSpin || 0) + (k.sw ? Math.PI : 0) + ease * Math.PI * 2 * side, over = (k.flip || 0) + (k.tip || 0);
      // Manual simultaneous yaw and pitch also name their axis, but have no roll curve.
      const authoredAxis = k.move || k.axisTilt || k.axis === "cork" || k.axis === "flat" || k.axis === "flatspin";
      const cork = k.air && !authoredAxis && Math.max(Math.abs(k.flip), Math.abs(flipV)) > 1 &&
        Math.max(Math.abs(k.spin), Math.abs(spinV)) > 1;
      const bank = cork ? Math.sign(k.spin || spinV) * Math.sign(k.flip || flipV) : 0;
      corkMix += (bank - corkMix) * (1 - Math.exp(-dt * 12));
      if (!k.air) corkMix = 0;
      const level = k.vy < 0 ? smooth(.05, 1.4, k.high) : 1;
      // Passing control between a hand-flown rotation and a special must
      // not right the entire rig in one frame. Let the bank follow through.
      const target = k.air && authoredAxis ? (k.axisTilt || 0) : .60 * corkMix * level;
      tilt = tilt === null ? target : tilt + clamp(target - tilt, -dt*6.6, dt*6.6);
      const pivotHop = k.steel ? (k.swapLift || 0)*.095 : 0;
      root.makeTranslation(0, pivot + pivotHop + (down ? Math.sin(Math.PI * Math.min(1, tum * 1.3)) * 0.12 : 0), 0)
        .multiply(t2.makeRotationY(yaw)).multiply(t1.makeRotationZ(tilt))
        .multiply(t2.makeRotationX(over)).multiply(t1.makeTranslation(0, -pivot, 0));
      if (board) root.multiply(t1.makeRotationY(goofy ? Math.PI / 2 : -Math.PI / 2));
      for (let i = 0; i < BONES.length; i++) out[i].copy(W[board && goofy ? MIRROR[i] : i]);
      if (board && goofy) for (const m of out) mirror(m);
      if (board) out[ID.board].multiply(t1.makeRotationY(goofy ? -Math.PI / 2 : Math.PI / 2));
      for (const m of out) m.premultiply(root);
      return out;
    },
    reset() { first = true; }
  };
}
const MIRROR = BONES.map((n) => ID[n.replace(/_([LR])$/, (_, s) => (s === "L" ? "_R" : "_L"))]);
