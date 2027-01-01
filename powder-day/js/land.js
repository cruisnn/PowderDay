// The mountain as pure maths. No three.js in here, so it can be checked in Node.
// Units are metres. Y is up. The summit sits near z = 0 and the fall line runs towards +z.
// The village is near z = 1480 at y = 0.

import { reliefAt } from "./relief.js";
const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

function hash2(ix, iz) {
  let n = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}
function vnoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz), b = hash2(ix + 1, iz), c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}
export function fbm(x, z, oct) {
  let s = 0, a = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { s += a * vnoise(x * f, z * f); a *= 0.5; f *= 2.03; }
  return s;
}
function ridged(x, z) {
  let s = 0, a = 0.55, f = 1;
  for (let i = 0; i < 4; i++) { const n = 1 - Math.abs(vnoise(x * f, z * f) * 2 - 1); s += a * n * n; a *= 0.5; f *= 2.1; }
  return s;
}
export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Noise with no grain to it. The noise above is laid on a square lattice, and a ridge drawn from it runs in boxes:
// fine for drifts a few metres across, wrong for a mountain. This one is used for every landform bigger than a roller.
function gnoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10), uz = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
  const a0 = hash2(ix, iz) * TAU, a1 = hash2(ix + 1, iz) * TAU, a2 = hash2(ix, iz + 1) * TAU, a3 = hash2(ix + 1, iz + 1) * TAU;
  const a = Math.cos(a0) * fx + Math.sin(a0) * fz, b = Math.cos(a1) * (fx - 1) + Math.sin(a1) * fz;
  const c = Math.cos(a2) * fx + Math.sin(a2) * (fz - 1), d = Math.cos(a3) * (fx - 1) + Math.sin(a3) * (fz - 1);
  return (a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz) * 1.41;
}
// about -1..1; every layer is turned as well as shrunk, so no direction is favoured
export function gfbm(x, z, oct) {
  let s = 0, a = 0.5;
  for (let i = 0; i < oct; i++) { s += a * gnoise(x, z); a *= 0.5; const t = 1.62 * x - 1.22 * z; z = 1.22 * x + 1.62 * z + 7.3; x = t - 3.1; }
  return s;
}
// ridges that branch: where one layer makes a crest the next layer is laid on stronger, so spurs grow off ridgelines
// and the valleys between stay plain. About 0..1.
export function crags(x, z, oct) {
  let s = 0, a = 0.5, w = 1;
  for (let i = 0; i < oct; i++) {
    const g = gnoise(x, z); let n = 1.07 - Math.sqrt(g * g + 0.005); n *= n * w; w = clamp(n * 1.8, 0, 1); // crests rounded, as deep snow leaves them
    s += a * n; a *= 0.5; const t = 1.62 * x - 1.22 * z; z = 1.22 * x + 1.62 * z + 7.3; x = t - 3.1;
  }
  return s;
}

// ---------- the fall line ----------
export const Z_MIN = -560, Z_MAX = 1700, X_HALF = 430;
export const RUN_Z0 = 74, RUN_Z1 = 1392;      // where the skier drops in and where they stop
export const TREELINE_Z = 610;                // birch start here
export const VILLAGE_Z = 1480;

function slopeAt(z) {
  // tan of the pitch along the fall line
  let s = 0.02;
  s += smooth(40, 135, z) * 0.43;     // upper face, 24 degrees
  s -= smooth(414, 462, z) * 0.07;    // middle face, 21 degrees
  s -= smooth(740, 790, z) * 0.06;    // lower face, 18 degrees
  s -= smooth(1110, 1320, z) * 0.27;
  s -= smooth(1340, 1430, z) * 0.05;
  if (z < 0) s = lerp(0.02, -0.05, smooth(0, -140, z)); // behind the summit the ground dips a little before the headwall
  return s;
}
const PROFILE_STEP = 2;
const profile = (() => {
  const n = Math.ceil((Z_MAX - Z_MIN) / PROFILE_STEP) + 1, t = new Float32Array(n);
  // integrate from the village upwards so the village is y = 0
  const iVillage = Math.round((1440 - Z_MIN) / PROFILE_STEP);
  for (let i = iVillage - 1; i >= 0; i--) t[i] = t[i + 1] + slopeAt(Z_MIN + (i + 0.5) * PROFILE_STEP) * PROFILE_STEP;
  for (let i = iVillage + 1; i < n; i++) t[i] = t[i - 1] - slopeAt(Z_MIN + (i - 0.5) * PROFILE_STEP) * PROFILE_STEP * 0;
  return t;
})();
function base(z) {
  const f = clamp((z - Z_MIN) / PROFILE_STEP, 0, profile.length - 1.001), i = Math.floor(f);
  return lerp(profile[i], profile[i + 1], f - i);
}
// The line the whole run hangs from. The top station and the village keep the places they were built for; between them the
// run swings right, left and right again in three long bends, 90 m from side to side, easing in and out so nothing kinks.
const ease5 = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); };
let lastZ = NaN, lastX = 0;           // asked for several times over at each spot, so the last answer is kept
export const axisX = (z) => {
  if (z === lastZ) return lastX;
  const home = 16 * Math.sin(z / 250) + 9 * Math.sin(z / 97 + 1.3);
  const w = ease5(104, 400, z) * (1 - ease5(1080, 1320, z));
  lastZ = z;
  return lastX = w > 0 ? lerp(home, 6 + 46 * Math.cos(TAU * (z - 730) / 790), w) : home;
};
// The middle and half width of the groomed run. Here rather than in course.js so the park can be laid beside it.
export const runMid = (z) => axisX(z) + 6;
export const runHalf = (z) => lerp(24, 13, smooth(520, 720, z));

// One surveyed corridor for the mountain grid, rider, dressing and finish.
// Ease out beside the chair, then return towards the piste past the last tower.
export const PARK = { half: 31, top: 112, startZ: 117, end: 1068, finish: 1092, stop: 1128 };
export const CORRAL = 24;
export const parkX = (z) => -121 - 10 * smooth(145, 320, z) + 7 * smooth(510, 720, z) + 20 * smooth(910, 1110, z);
PARK.x = parkX(PARK.top);
export const parkHalf = (z) => lerp(PARK.half, CORRAL, smooth(PARK.end - 36, PARK.finish, z));
export const parkSpan = (z) => smooth(PARK.top - 46, PARK.top - 6, z) * (1 - smooth(PARK.finish + 8, PARK.stop + 110, z));

// The old summit survives only as its lowest skirt on the skied side, which is all of it anybody skis or stands on.
const cone = (u) => Math.pow(u, 1.7) * 0.72 + Math.pow(u, 5) * 0.28;
function skirt(x, z, cx, cz, H, R, stretch) {
  const d = Math.hypot(x - cx, (z - cz) * stretch), t = Math.max(0, 1 - d / R);
  if (t <= 0 || t >= 0.42 || z < -140) return 0;
  return H * cone(t) * (0.8 + 0.45 * ridged(x / 150 + 3.1, z / 150 - 1.7)) * (1 - smooth(0.2, 0.42, t)) * smooth(-140, -20, z);
}

// Noise that also reports its slope, and land built from it the way water leaves land: each finer layer is laid on thinner
// wherever the layers above it are already steep, so ridges run long and the valleys between them stay smooth.
const _n = [0, 0, 0];
function vnoised(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10), uz = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
  const dux = 30 * fx * fx * (fx * (fx - 2) + 1), duz = 30 * fz * fz * (fz * (fz - 2) + 1);
  const a = hash2(ix, iz), b = hash2(ix + 1, iz), c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1), k = a - b - c + d;
  _n[0] = a + (b - a) * ux + (c - a) * uz + k * ux * uz; _n[1] = dux * (b - a + k * uz); _n[2] = duz * (c - a + k * ux);
  return _n;
}
export function worn(x, z, oct) {
  let s = 0, a = 0.5, dx = 0, dz = 0;
  for (let i = 0; i < oct; i++) {
    const n = vnoised(x, z); dx += n[1]; dz += n[2];
    s += a * n[0] / (1 + dx * dx + dz * dz);
    a *= 0.5; const t = 1.6 * x - 1.2 * z; z = 1.2 * x + 1.6 * z; x = t;
  }
  return s;
}

// The top station stands on the mountain's shoulder, with the peaks behind it. First a low snowy mound beside the station,
// then the Main Peak behind that. Its ridge comes down on the gate's side in one long shoulder, past the top of the rope, and
// rounds off onto the open face. A second, higher peak stands a kilometre back, over that shoulder. Nothing starts within
// 130 m of the middle of the summit flat, so the ground the lift and the signs stand on is untouched.
const WALL = { x: -20, z: 40 };
const MOUND = { x: -190, z: -85, H: 40, R: 125 };
// each ridge: points along its crest, [x, z, height above the shoulder, how wide it stands]
const RIDGES = [
  [[-190, -430, 372, 440], [-80, -405, 232, 340], [50, -335, 122, 240], [205, -220, 50, 185], [335, -85, 5, 150]],   // the Main Peak and its shoulder
  [[-190, -430, 372, 440], [-330, -490, 205, 330], [-540, -570, 85, 280]],                                          // and the ridge it sends away over the lift's side
  [[400, -1040, 455, 640], [250, -1130, 300, 420], [20, -1260, 150, 420]],                                          // the second peak
  [[400, -1040, 455, 640], [560, -930, 300, 420], [760, -860, 150, 420]]
];
const REACH = RIDGES.map((r) => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of r) { const w = p[3] + 90; x0 = Math.min(x0, p[0] - w); x1 = Math.max(x1, p[0] + w); z0 = Math.min(z0, p[1] - w); z1 = Math.max(z1, p[1] + w); } return [x0, x1, z0, z1]; });
function crown(x, z) {
  const r = Math.hypot(x - WALL.x, z - WALL.z);
  if (r < 130 || z > 140) return 0;
  let y = 0, wx = NaN, wz = 0;
  for (let i = 0; i < RIDGES.length; i++) {
    const b = REACH[i]; if (x < b[0] || x > b[1] || z < b[2] || z > b[3]) continue;
    // nothing out here is a circle: the plan is pushed about before it is measured
    if (wx !== wx) { wx = x + 90 * gfbm(x / 260 + 4.4, z / 260 - 9.2, 2); wz = z + 90 * gfbm(x / 260 - 7.7, z / 260 + 2.6, 2); }
    let best = 0; const R = RIDGES[i];
    for (let k = 0; k < R.length - 1; k++) {
      const A = R[k], B = R[k + 1], ex = B[0] - A[0], ez = B[1] - A[1], f = clamp(((wx - A[0]) * ex + (wz - A[1]) * ez) / (ex * ex + ez * ez), 0, 1);
      const w = lerp(A[3], B[3], f), t = 1 - Math.sqrt((wx - A[0] - ex * f) ** 2 + (wz - A[1] - ez * f) ** 2 + 90) / w;
      if (t > 0) best = Math.max(best, lerp(A[2], B[2], f) * t * (0.55 + 0.45 * t));
    }
    const soft = Math.max(0, 36 - Math.abs(y - best)) / 36 * Math.min(1, Math.min(y, best) / 60);   // where two ridges meet the snow has filled the corner
    y = Math.max(y, best) + 9 * soft * soft;
  }
  // spurs and gullies down its sides, deeper the higher the ground stands
  if (y > 0) y *= lerp(0.86 + 0.42 * crags(wx / 330 + 12.3, wz / 330 - 5.1, 4), 1.04, smooth(290, 372, y));
  const m = Math.hypot(x - MOUND.x, z - MOUND.z) / MOUND.R;
  if (m < 1) y += MOUND.H * (1 - m * m) * (1 - m * m);
  return y * smooth(130, 250, r) * smooth(140, 20, z);
}

// The face on the gate's side. There is no wall there: the mountain is round, and going out across it is also going down it.
// Heights are measured from a point behind the summit, so every line that heads away from the summit keeps falling.
const ROUND = { z: -200, from: 60 };
function round(x, z) {
  const lat = x - axisX(z) - ROUND.from;
  if (lat <= 0) return base(z);
  const fwd = z > ROUND.z ? z - ROUND.z : 0.42 * (ROUND.z - z);
  return base(z + Math.sqrt(fwd * fwd + lat * lat) - fwd);
}

// The arm: on the lift's side the mountain runs down as a ridge. Up by the summit there is no arm, and the shoulder just
// rounds off towards its edge.
function arms(x, z, ax) {
  if (ax <= 270 || x > axisX(z)) return 0;
  const k = 8.6, zz = z;
  const foot = 270 + 40 * vnoise(zz / 120, k), t = clamp((ax - foot) / (425 - foot), 0, 1);
  const low = smooth(60, 520, z), tall = 46 * (0.55 + 0.9 * vnoise(zz / 340, k + 2.4)) * (1 - 0.45 * smooth(1250, 1420, z));
  const rise = lerp(-26, tall, low) * t * t * (3 - 2 * t);   // eases out at the crest, so no edge runs along it
  return rise + gfbm(x / 250 + k, z / 250 - k, 4) * 34 * t * low;
}

// The mountain as a whole. The runs lie in a bowl cut into its southern face; this is the skin of that face, measured
// down the fall line as if the bowl had never been cut, and never rising on the way down.
const PEAK = { x: -120, z: -380 };
const SKIN_STEP = 4, SKIN_Z0 = -40;
const skinTable = (() => {
  const n = Math.ceil((2400 - SKIN_Z0) / SKIN_STEP) + 1, t = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const z = SKIN_Z0 + i * SKIN_STEP;
    t[i] = base(z) + lerp(-10, 72, smooth(-40, 520, z)) * (1 - smooth(1100, 1500, z));
    if (i && t[i] > t[i - 1]) t[i] = t[i - 1];
  }
  return t;
})();
function skin(z) {
  const f = clamp((z - SKIN_Z0) / SKIN_STEP, 0, skinTable.length - 1.001), i = Math.floor(f);
  return lerp(skinTable[i], skinTable[i + 1], f - i);
}
// Beyond the arms and behind the summit the same mountain carries on. It is the end of a long ridge: behind the peak
// the ground stays high and runs back to join the range, and to either side it falls away, ribbed with spurs, to rolling
// low country. Close in it is still the ground the arms left; further out it is this.
// Nothing changes within 280 m of the fall line or in front of the peak, so the map people ski is untouched.
function massif(x, z, ax, y) {
  const wx = x + 170 * gfbm(x / 900 + 3.1, z / 900 - 7.7, 2), wz = z + 170 * gfbm(x / 900 - 5.2, z / 900 + 1.4, 2);
  const lat = Math.max(0, Math.abs(wx - axisX(z)) - 400), back = Math.max(0, PEAK.z - wz);
  if (lat <= 0 && back <= 0) return y;
  const zr = Math.max(z, PEAK.z), fwd = zr - PEAK.z + 0.42 * back, zeff = PEAK.z + Math.sqrt(fwd * fwd + 1.32 * lat * lat);
  const w = smooth(0, 260, lat + back), high = skin(zeff);
  const spurs = (crags(wx / 760 + 31.4, wz / 760 - 12.9, 3) - 0.42) * 150 * clamp(high / 260, 0.04, 1);
  const hills = (gfbm(wx / 1150 - 8.8, wz / 1150 + 4.1, 4) + 0.3) * 85 * (1 - clamp(high / 200, 0, 1)) * smooth(1350, 950, z);
  const side = smooth(-200, 200, x - axisX(z)), left = side < 1 ? high + (y - skin(zr)) * (1 - w) + (spurs + hills) * w : 0;
  if (side <= 0) return left;
  // on the gate's side it simply goes on being round, with the ribs laid on thinner; far behind the peak both sides are one ridge
  return lerp(left, lerp(y, lerp(round(x, z), high, smooth(0, 700, back)) + spurs * 0.55 + hills, w), side);
}
// where stone may break through the snow, 0..1. These hills hold their snow.
export function rockAt(x, z) { return 0; }

// Ground somebody levelled: the bench the top of the lift stands on, and the shelf under the hut by the gate.
const BENCH = { x: -86, z: 26, flat: 17, edge: 40 };
const PADS = [BENCH, { x: -70, z: 1452, flat: 26, edge: 46 }, { x: 40.6, z: 83.6, flat: 5, edge: 11 }];

// The continuous height function. The mesh samples this; everything placed on the snow uses the mesh sampler below.
export function heightFn(x, z) {
  let y = wild(x, z);
  for (const p of PADS) {
    const d = Math.hypot(x - p.x, z - p.z);
    if (d >= p.edge) continue;
    if (p.y === undefined) p.y = wild(p.x, p.z);
    y = lerp(p.y, y, smooth(p.flat, p.edge, d));
  }
  return y;
}
// Across the piste the traverse falls 8.5 cm per metre. The uphill cut and
// downhill fill taper back into the mountain beyond the edges of the bench.
export const BENCHES = [438, 765, 1110].map((z, i) => ({
  x: runMid(z), z, dir: i === 1 ? -1 : 1, y: base(z), half: 10.3
}));
function piste(x, z) {
  for (const b of BENCHES) {
    if (Math.abs(z - b.z) > 72) continue;
    const across = (x - b.x) * b.dir, along = z - b.z - 0.24 * across;
    const d = Math.abs(along) - b.half;
    if (d >= 48) continue;
    const cut = b.y - 0.085 * across - 0.052 * along;
    // Blend the grade at each edge over four metres, then repay the
    // difference in height gradually on the face beyond it.
    const edge = z - Math.sign(along) * d;
    const beyond = d > 2 ? d : Math.max(0, d + 2) ** 2 / 8;
    const face = cut + Math.sign(along) * beyond * (0.052 - slopeAt(edge));
    return lerp(face, base(z), smooth(3, 48, d));
  }
  return base(z);
}
function wild(x, z) {
  // Leave a grid cell beyond the rideable edge before blending the cut
  // back into the mountain. Even the outermost floor triangles stay level.
  const d = x - parkX(z);
  const edge = Math.abs(d) - parkHalf(z) - 2 - (d < 0 ? 49 * smooth(156, 236, z) * (1 - smooth(565, 689, z)) + 33 * smooth(94, 180, z) * (1 - smooth(935, 1100, z)) : 0);
  const bench = smooth(54, 92, z) * (1 - smooth(1140, 1240, z)) * (1 - smooth(6, 24, edge));
  if (bench === 1) return base(z);
  const ax = Math.abs(x - axisX(z));
  const open = x > axisX(z);
  let y = open ? round(x, z) : base(z);
  const inVillage = smooth(1330, 1440, z);
  const walls = lerp(1, 0.55, smooth(560, 760, z)) * (1 - inVillage * 0.8) * smooth(-40, 120, z);
  // the lift's side: wide and even for the first 130 m, where the terrain park has its room, then up to the ridge
  if (!open) y += 54 * Math.pow(smooth(120, 370, ax), 1.4) * walls + arms(x, z, ax) * (1 - inVillage * 0.6);
  y += skirt(x, z, -205, -310, 265, 440, 1.12);
  const rollers = (fbm(x / 165 + 7, z / 165, 4) - 0.47) * 17 + (fbm(x / 36, z / 36 + 4, 3) - 0.46) * 2.1;
  y += rollers * (1 - inVillage) * smooth(-80, 150, z + 60);
  y += (fbm(x / 60, z / 60, 2) - 0.45) * 1.2 * inVillage;                 // the village is not perfectly flat
  // the baked wear belongs to the old bowl: it is kept on the lift's side, and left off the new face and the new peaks
  const raw = massif(x, z, ax, y) + crown(x, z) + reliefAt(x, z) * (1 - smooth(-60, 60, x - axisX(z))) * smooth(-200, -60, z);
  const natural = bench ? lerp(raw, base(z), bench) : raw;
  if (z < 105 || z > 1435 || ax > 55) return natural;
  const on = smooth(105, 180, z) * (1 - smooth(1375, 1435, z)) * (1 - smooth(runHalf(z) + 1, runHalf(z) + 21, Math.abs(x - runMid(z))));
  return on ? lerp(natural, piste(x, z), on) : natural;
}

// ---------- the grid the mesh is built from ----------
export const grid = (() => {
  const xs = [];
  let x = 0; const half = [0];
  while (x < X_HALF) { const step = lerp(3.2, 7.5, smooth(70, 330, x)); x += step; half.push(Math.min(x, X_HALF)); }
  for (let i = half.length - 1; i > 0; i--) xs.push(-half[i]);
  for (let i = 0; i < half.length; i++) xs.push(half[i]);
  const dz = 5.2, nz = Math.ceil((Z_MAX - Z_MIN) / dz) + 1, nx = xs.length;
  const ys = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) ys[j * nx + i] = heightFn(xs[i], Z_MIN + j * dz);
  return { xs: Float32Array.from(xs), nx, nz, dz, ys };
})();

function col(x) {
  const xs = grid.xs; let lo = 0, hi = grid.nx - 1;
  if (x <= xs[0]) return 0; if (x >= xs[hi]) return hi - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (xs[m] <= x) lo = m; else hi = m; }
  return lo;
}
// Height of the rendered surface (exact to the triangles), so nothing floats or sinks.
export function heightAt(x, z) {
  const { xs, nx, nz, dz, ys } = grid;
  const i = col(x), fzr = clamp((z - Z_MIN) / dz, 0, nz - 1.0001), j = Math.floor(fzr);
  const fx = clamp((x - xs[i]) / (xs[i + 1] - xs[i]), 0, 1), fz = fzr - j;
  const a = ys[j * nx + i], b = ys[j * nx + i + 1], c = ys[(j + 1) * nx + i], d = ys[(j + 1) * nx + i + 1];
  return fx + fz <= 1 ? a + (b - a) * fx + (c - a) * fz : d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
}
export function normalAt(x, z, out) {
  const e = 1.6, hx = heightAt(x + e, z) - heightAt(x - e, z), hz = heightAt(x, z + e) - heightAt(x, z - e);
  const nx = -hx, ny = 2 * e, nz = -hz, l = Math.hypot(nx, ny, nz);
  out[0] = nx / l; out[1] = ny / l; out[2] = nz / l; return out;
}

// ---------- the skier's line: linked turns that tighten in the trees ----------
const PATH_STEP = 1;
const pathTable = (() => {
  const n = Math.ceil((RUN_Z1 - RUN_Z0) / PATH_STEP) + 1, phase = new Float32Array(n);
  for (let i = 1; i < n; i++) {
    const z = RUN_Z0 + i * PATH_STEP;
    const wavelength = lerp(lerp(84, 44, smooth(520, 720, z)), 70, smooth(1230, 1360, z));
    phase[i] = phase[i - 1] + (TAU / wavelength) * PATH_STEP;
  }
  return { n, phase };
})();
function pathPhase(z) {
  const f = clamp((z - RUN_Z0) / PATH_STEP, 0, pathTable.n - 1.001), i = Math.floor(f);
  return lerp(pathTable.phase[i], pathTable.phase[i + 1], f - i);
}
export function pathAmp(z) {
  const open = lerp(26, 8.5, smooth(520, 720, z));
  return open * smooth(RUN_Z0, RUN_Z0 + 46, z) * (1 - smooth(1300, RUN_Z1, z));
}
export const pathX = (z) => axisX(z) + 6 + pathAmp(z) * Math.sin(pathPhase(z));
// signed turn strength, -1..1. Positive means the skier is out on the +x side of the turn.
export const pathTurn = (z) => Math.sin(pathPhase(z)) * smooth(RUN_Z0, RUN_Z0 + 46, z) * (1 - smooth(1300, RUN_Z1, z));

// ---------- the chairlift ----------
export const LIFT = (() => {
  const bottom = { x: -88, z: 1438 }, top = { x: BENCH.x, z: BENCH.z };
  const at = (u) => ({ x: lerp(bottom.x, top.x, u), z: lerp(bottom.z, top.z, u) });
  // Keep the lower support beyond the park merge and the others off the crossings.
  const us = [0];
  for (let k = 1; k <= 9; k++) us.push(k / 10);
  us[2] = (bottom.z - 1175) / (bottom.z - top.z);
  us[3] = (bottom.z - 945) / (bottom.z - top.z);
  us[6] = (bottom.z - 624) / (bottom.z - top.z);
  us.push(0.96, 1);
  const N = us.length - 2;
  // the first and last are the stations: their rope height is fixed by the building, so only towers are raised
  // the pack's loading deck is 3.6 m under the rope, so 4.3 leaves it one step above the snow instead of up on a plinth
  const heights = us.map((u, k) => (k === 0 || k === us.length - 1 ? 4.3 : 12));
  // The final landing runs under this span. Keep chair footrests above
  // the new landing shoulder, including the low point of the cable.
  for (let k = 1; k + 1 < us.length; k++) {
    const z = at(us[k]).z;
    if (z >= 944 && z <= 1176) heights[k] += 15;
  }
  const ground = (u) => { const p = at(u); return heightAt(p.x, p.z); };
  // raise towers until the rope clears the snow everywhere
  for (let pass = 0; pass < 6; pass++) {
    for (let k = 0; k < us.length - 1; k++) {
      let worst = 1e9;
      for (let s = 1; s < 24; s++) {
        const f = s / 24, u = lerp(us[k], us[k + 1], f);
        const rope = lerp(ground(us[k]) + heights[k], ground(us[k + 1]) + heights[k + 1], f) - 1.1 * 4 * f * (1 - f);
        worst = Math.min(worst, rope - ground(u));
      }
      const need = k === 0 || k === us.length - 2 ? 3.4 : 7.5; // chairs come in low at the stations
      if (worst < need) {
        const lift = (need - worst) * 0.6, a = k > 0, b = k + 1 < us.length - 1;
        if (a) heights[k] += lift * (b ? 1 : 2);
        if (b) heights[k + 1] += lift * (a ? 1 : 2);
      }
    }
  }
  const towers = us.map((u, k) => { const p = at(u), g = heightAt(p.x, p.z); return { u, x: p.x, z: p.z, ground: g, top: g + heights[k], height: heights[k] }; });
  const length = Math.hypot(top.x - bottom.x, top.z - bottom.z);
  function rope(u) {
    const uu = clamp(u, 0, 1); let k = 0;
    while (k < us.length - 2 && us[k + 1] < uu) k++;
    const f = (uu - us[k]) / (us[k + 1] - us[k]), p = at(uu);
    return { x: p.x, y: lerp(towers[k].top, towers[k + 1].top, f) - 1.1 * 4 * f * (1 - f), z: p.z };
  }
  return { bottom, top, towers, rope, at, length, count: N };
})();

// ---------- where things may stand ----------
export function nearRun(x, z, margin) { return z > RUN_Z0 - 30 && z < RUN_Z1 + 40 && Math.abs(x - pathX(clamp(z, RUN_Z0, RUN_Z1))) < margin; }
export function nearLift(x, z, margin) { const u = clamp((LIFT.bottom.z - z) / (LIFT.bottom.z - LIFT.top.z), 0, 1); return Math.abs(x - LIFT.at(u).x) < margin && z > LIFT.top.z - 20 && z < LIFT.bottom.z + 20; }
export const ALTITUDE_OFFSET = 262; // so the top station reads about 1,308 m, like a certain mountain in Hokkaido
