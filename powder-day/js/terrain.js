// The snow surface. land.js holds the mountain's shape on a coarse grid; this turns it into a smooth,
// finely meshed surface, adds wind drifts, and answers "how high is the snow here?" for everything that stands on it.
import * as THREE from "three";
import { clamp, lerp, smooth, fbm, grid, Z_MIN, Z_MAX, X_HALF } from "./land.js";
import { G, SUN_AZ } from "./atmos.js";
import { RUNS, groomed, clearance, shoulder, surfaceAt, skiedOut, raked } from "./course.js";
import { packed, PATIO, ROCKS } from "./places.js";
import { lift, PATCHES } from "./park.js";
import { rise, HIT_PATCHES, ribHeight, opening } from "./hits.js";

const { xs, nx, nz, dz, ys } = grid;
function col(x) {
  let lo = 0, hi = nx - 1;
  if (x <= xs[0]) return 0; if (x >= xs[hi]) return hi - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (xs[m] <= x) lo = m; else hi = m; }
  return lo;
}
const cr = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
// the coarse grid, read as a smooth surface
function smoothH(x, z) {
  const i = col(x), fzr = clamp((z - Z_MIN) / dz, 0, nz - 1.0001), j = Math.floor(fzr), fz = fzr - j;
  const j0 = Math.max(0, j - 1) * nx, j1 = j * nx, j2 = (j + 1) * nx, j3 = Math.min(nz - 1, j + 2) * nx;
  const i0 = Math.max(0, i - 1), i2 = i + 1, i3 = Math.min(nx - 1, i + 2);
  const p0 = cr(ys[j0 + i0], ys[j1 + i0], ys[j2 + i0], ys[j3 + i0], fz), p1 = cr(ys[j0 + i], ys[j1 + i], ys[j2 + i], ys[j3 + i], fz);
  const p2 = cr(ys[j0 + i2], ys[j1 + i2], ys[j2 + i2], ys[j3 + i2], fz), p3 = cr(ys[j0 + i3], ys[j1 + i3], ys[j2 + i3], ys[j3 + i3], fz);
  const x1 = xs[i], x2 = xs[i2], h = x2 - x1, t = clamp((x - x1) / h, 0, 1), t2 = t * t, t3 = t2 * t;
  const m1 = i0 === i ? (p2 - p1) / h : (p2 - p0) / (x2 - xs[i0]), m2 = i3 === i2 ? (p2 - p1) / h : (p3 - p1) / (xs[i3] - x1);
  return (2 * t3 - 3 * t2 + 1) * p1 + (t3 - 2 * t2 + t) * h * m1 + (-2 * t3 + 3 * t2) * p2 + (t3 - t2) * h * m2;
}
// between these two the mesh is fine: from the outer bank of the slopestyle course to the far edge of the gate run
const FINE = [-160, 232];
// wind drifts and soft lumps, quieter where the village keeps its snow ploughed
function drift(x, z) {
  if (z > PATIO.z - 26 && Math.hypot(x - PATIO.x, z - PATIO.z) < 26) return 0;
  const v = smooth(1330, 1440, z), wide = Math.max(smooth(-FINE[0], 230, -x), smooth(FINE[1], 300, x), smooth(-70, -130, z));   // out where the mesh is coarse, lumps finer than it can carry turn into streaks
  // Shallow, wind-combed ridges out on the high shoulder.
  let ripple = 0;
  if (z < 450 && z > -70) {
    const wind = smooth(0, 16, clearance(x, z)) * smooth(-70, 10, z) * (1 - smooth(345, 450, z));
    if (wind) ripple = wind * 0.055 * Math.sin(x * 0.55 + z * 0.83 + 4 * fbm(x / 33, z / 18, 2));
  }
  return ripple + ((fbm(x / 9 + 11.3, z / 14 - 4.1, 3) - 0.47) * 0.55 * (1 - 0.8 * wide) + (fbm(x / 2.6 - 7.7, z / 3.1 + 2.9, 2) - 0.46) * 0.09 * (1 - wide)) * (1 - 0.7 * v);
}
// What you feel through your knees. Chop where the snow has been skied out, and soft mounds
// off the piste. None is steep enough to throw you at an easy pace. The slopestyle course is raked flat between its features.
export function bumps(x, z) {
  if (z < 84 || z > 1330) return 0;
  const c = clearance(x, z);
  if (c > 34) return 0;
  const calm = raked(x, z);
  if (calm >= 1) return 0;
  const off = smooth(-2, 4, c), skied = off < 1 ? skiedOut(x, z, c) : 0;
  let h = 0;
  if (skied > 0) h += (fbm(x / 4.2 - 3.3, z / 5.4 + 7.1, 2) - 0.46) * 0.12 * skied;
  if (off > 0) h += (fbm(x / 7.5 + 6.6, z / 9.5 - 2.7, 2) - 0.46) * 0.32 * off;
  return h * (1 - calm) * smooth(84, 130, z) * (1 - smooth(1290, 1330, z)) * (1 - smooth(24, 34, c));
}
// Above the birches a convex shoulder rolls into a steep central chute.
// Long ribs rise out of the same face on either side and fade under the
// powder below. Leave the station and the maintained trail untouched.
function headwall(x, z) {
  if (z < 107 || z > 565 || x < 32) return 0;
  const d = x - RUNS.gate.centre(z), w = Math.abs(d);
  if (w > 68) return 0;
  const roll = -14 * smooth(132, 183, z) * (1 - smooth(215, 532, z));
  const spine = 17 + 4 * Math.sin(z * 0.044 + (d > 0 ? 0 : 2));
  const ribs = (5.5 + 2.2 * Math.cos(z * 0.047 + d * 0.1))
    * smooth(4, spine, w) * (1 - smooth(spine, 42, w));
  return smooth(107, 136, z) * (1 - smooth(300, 565, z)) * smooth(0, 17, clearance(x,z))
    * (roll * (1 - smooth(10, 68, w)) + ribs + ribHeight(d, z));
}

// Sweeping shoulders run out of the forest and end in the cliff bands.
// Each crest curves in towards the line, then fans out downhill.
// [uphill end, crest, downhill end, side, height, nearest crest offset]
const SPURS = [
  [356, 468, 535, -1, 3.6, 22],
  [430, 554, 662, 1, 7.8, 19],
  [543, 681, 737, -1, 5.4, 17],
  [724, 794, 844, -1, 3.5, 24],
  [744, 853, 978, 1, 6.6, 18],
  [869, 923, 990, -1, 3.1, 21],
  [955, 1033, 1105, -1, 5.8, 19],
  [1004, 1124, 1186, 1, 5.2, 22]
];
function gladeRelief(x, z) {
  if (z <= 356 || z >= 1186) return 0;
  const d = x - RUNS.gate.centre(z), w = Math.abs(d);
  if (w >= 70) return 0;
  const clear = smooth(2, 22, clearance(x, z));
  if (!clear) return 0;
  // Long oblique rolls continue across the open snow between spurs.
  const roll = 1.15 * Math.sin(z / 24 + d / 31) + 0.56 * Math.cos(z / 15 - d / 17);
  let height = roll * smooth(356, 438, z) * (1 - smooth(1055, 1186, z)) * (1 - smooth(21, 54, w));
  for (const [start, crest, end, side, high, offset] of SPURS) {
    if (z <= start || z >= end || d * side <= 3) continue;
    const t = smooth(start, crest, z) * (1 - smooth(crest, end, z));
    const ridge = offset + 14 * (1 - t) + 2.7 * Math.sin(z / 23 + side);
    height += high * t * smooth(3 + 6 * (1 - t), ridge, w) * (1 - smooth(ridge, 68, w));
  }
  // Leave the open shoulder between the two rock bands on its original
  // snow profile. Ease the extra relief back in beyond the clearing.
  const clearing = smooth(456, 500, z) * (1 - smooth(546, 608, z));
  return height * clear * (1 - clearing);
}

function pisteBank(x, z) {
  const bank = shoulder(x, z);
  if (!bank || x < RUNS.groomed.centre(z)) return bank;
  return bank * (1 - 0.94 * opening(z));
}

// Lee-side snow collects against outcrops. The taper runs much further
// uphill than downhill, leaving the fractured face exposed.
const scree = new Map();
for (const r of ROCKS) for (let i = Math.floor((r.z - 14) / 16); i <= Math.floor((r.z + 5) / 16); i++) {
  if (!scree.has(i)) scree.set(i, []);
  scree.get(i).push(r);
}
function apron(x, z) {
  const list = scree.get(Math.floor(z / 16));
  if (!list) return 0;
  let y = 0;
  for (const r of list) {
    const dz = z - r.z, dx = x - r.x;
    if (Math.abs(dx) > r.r * 2.5) continue;
    const d = Math.hypot(dx / (r.r * 2.5), dz / (dz < 0 ? 13 : 4));
    if (d < 1) y += r.high * 0.48 * (1 - smooth(0, 1, d));
  }
  return y;
}
// The piste machine irons most of the lumps out of the groomed runs.
// Level ground (the bench under the top station, the shelf under the hut) is shaped in land.js, where the lift line is worked out too.
// On top of all that lie the banks along the groomed run (course.js), the slopestyle course with the ridge beside it (park.js) and the natural hits (hits.js).
export const groundAt = (x, z) => smoothH(x, z) + drift(x, z) * (1 - 0.75 * Math.max(groomed(x, z), packed(x, z)))
  + bumps(x, z) + pisteBank(x, z) + lift(x, z) + rise(x, z) + headwall(x, z) + gladeRelief(x, z) + apron(x, z);
export function groundNormal(x, z, out) {
  const e = 0.8, hx = groundAt(x + e, z) - groundAt(x - e, z), hz = groundAt(x, z + e) - groundAt(x, z - e), l = Math.hypot(hx, 2 * e, hz);
  out[0] = -hx / l; out[1] = 2 * e / l; out[2] = -hz / l; return out;
}

// spacing that is fine in the middle and stretches towards the edges
export function ruler(a, b, lo, hi, fine, coarse, grow) {
  const out = [];
  for (let v = a; v < b - fine * 0.4; v += fine) out.push(v);
  out.push(b);
  let v = b, s = fine; while (v < hi) { s = Math.min(s * grow, coarse); v = hi - v < s * 1.5 ? hi : v + s; out.push(v); }
  v = a; s = fine; while (v > lo) { s = Math.min(s * grow, coarse); v = v - lo < s * 1.5 ? lo : v - s; out.unshift(v); }
  return Float32Array.from(out);
}

export function meshFrom(X, Z, H, colourAt, keep) {
  const cx = X.length, cz = Z.length, n = cx * cz;
  const pos = new Float32Array(n * 3), nor = new Int8Array(n * 3), colr = new Uint8Array(n * 3), tmp = [0, 0, 0];
  for (let j = 0; j < cz; j++) for (let i = 0; i < cx; i++) {
    const k = j * cx + i, i0 = Math.max(0, i - 1), i1 = Math.min(cx - 1, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(cz - 1, j + 1);
    const hx = (H[j * cx + i1] - H[j * cx + i0]) / (X[i1] - X[i0]), hz = (H[j1 * cx + i] - H[j0 * cx + i]) / (Z[j1] - Z[j0]), l = Math.hypot(hx, 1, hz);
    pos[k * 3] = X[i]; pos[k * 3 + 1] = H[k]; pos[k * 3 + 2] = Z[j];
    nor[k * 3] = Math.round(-hx / l * 127); nor[k * 3 + 1] = Math.round(127 / l); nor[k * 3 + 2] = Math.round(-hz / l * 127);
    colourAt(i, j, k, tmp); colr[k * 3] = tmp[0] * 255; colr[k * 3 + 1] = tmp[1] * 255; colr[k * 3 + 2] = tmp[2] * 255;
  }
  return { cx, cz, pos, nor, colr, keep };
}
// cut a big grid into strips so the camera only draws the ones it can see
export function strips(m, rowsPer, material, group, setup) {
  const { cx, cz, pos, nor, colr, keep } = m;
  for (let r0 = 0; r0 < cz - 1; r0 += rowsPer) {
    const r1 = Math.min(cz - 1, r0 + rowsPer), rows = r1 - r0 + 1, a = r0 * cx * 3, b = (r1 + 1) * cx * 3, idx = [];
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cx - 1; i++) {
      if (keep && !keep(i, r0 + j)) continue;
      const p = j * cx + i, q = p + 1, s = p + cx, t = s + 1; idx.push(p, s, q, q, s, t);
    }
    if (!idx.length) continue;
    const mesh = new THREE.Mesh(snowGeo(pos.slice(a, b), nor.slice(a, b), colr.slice(a, b), idx), material); setup(mesh); group.add(mesh);
  }
}
function snowGeo(pos, nor, colr, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nor, 3, true));
  g.setAttribute("color", new THREE.BufferAttribute(colr, 3, true));
  g.setIndex(new THREE.BufferAttribute(pos.length / 3 > 65535 ? Uint32Array.from(idx) : Uint16Array.from(idx), 1));
  g.computeBoundingSphere(); g.computeBoundingBox();
  return g;
}

// ---------- shaped snow ----------
// A lip is a crease and the ramp onto a rail is a metre wide: finer than the mountain's mesh can carry. So each shaped stretch takes over
// whole cells of the mountain and splits each into smaller ones, as fine as that stretch asks for. The cells need not make a rectangle, so
// they can follow a bend. Where they meet the rest they are the mountain's own surface, shade and colour, so there is no seam,
// and a short skirt hangs from that edge so no gap can show sky.
const RIM = 2;
function shaped(m, X, Z, H, level, own, fine, creases, rowsPer, material, group, setup) {
  const cx = X.length, wide = cx - 1, tall = Z.length - 1, mine = (i, j) => i >= 0 && j >= 0 && i < wide && j < tall && level[j * wide + i] === own;
  // the fine lines: every line of the mountain's mesh, the creases, and as many between as it takes
  const split = (C, more) => {
    const P = [], first = [];
    for (let i = 0; i < C.length - 1; i++) {
      first.push(P.length); P.push(C[i]);
      const marks = [C[i], ...more.filter((v) => v > C[i] + fine * 0.25 && v < C[i + 1] - fine * 0.25), C[i + 1]];
      for (let k = 0; k < marks.length - 1; k++) {
        const n = Math.max(1, Math.round((marks[k + 1] - marks[k]) / fine));
        for (let q = k ? 0 : 1; q < n; q++) P.push(marks[k] + (marks[k + 1] - marks[k]) * q / n);
      }
    }
    first.push(P.length); P.push(C[C.length - 1]);
    return { P: Float32Array.from(P), first };
  };
  const sx = split(X, []), sz = split(Z, [...creases].sort((p, q) => p - q)), px = sx.P.length;
  // how much of the shaped surface to use at a spot: none where these cells end, all of it RIM metres in
  const weight = (i, j, x, z) => {
    let d = RIM;
    for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) {
      if (mine(i + u, j + v)) continue;
      const ex = u < 0 ? x - X[i] : u > 0 ? X[i + 1] - x : 0, ez = v < 0 ? z - Z[j] : v > 0 ? Z[j + 1] - z : 0;
      d = Math.min(d, Math.max(ex, ez));
    }
    return smooth(0, RIM, d);
  };
  let tris = 0;
  for (let r0 = 0; r0 < tall; r0 += rowsPer) {
    const r1 = Math.min(tall, r0 + rowsPer), ids = new Map(), pos = [], nor = [], colr = [], idx = [], high = new Map();
    const snow = (x, z, key) => { let h = high.get(key); if (h === undefined) high.set(key, h = groundAt(x, z)); return h; };
    const vertex = (a, b, i, j) => {
      const key = b * px + a; let id = ids.get(key);
      if (id !== undefined) return id;
      const x = sx.P[a], z = sz.P[b], fx = (x - X[i]) / (X[i + 1] - X[i]), fz = (z - Z[j]) / (Z[j + 1] - Z[j]), p = j * cx + i;
      const read = (arr, n, o) => (arr[p * n + o] * (1 - fx) + arr[(p + 1) * n + o] * fx) * (1 - fz) + (arr[(p + cx) * n + o] * (1 - fx) + arr[(p + cx + 1) * n + o] * fx) * fz;
      const w = weight(i, j, x, z); let y = read(H, 1, 0), nx = read(m.nor, 3, 0), ny = read(m.nor, 3, 1), nz = read(m.nor, 3, 2);
      if (w > 0) {
        y = lerp(y, snow(x, z, key), w);
        const xa = sx.P[a - 1], xb = sx.P[a + 1], za = sz.P[b - 1], zb = sz.P[b + 1];
        const hx = (snow(xb, z, key + 1) - snow(xa, z, key - 1)) / (xb - xa), hz = (snow(x, zb, key + px) - snow(x, za, key - px)) / (zb - za), l = 127 / Math.hypot(hx, 1, hz);
        nx = lerp(nx, -hx * l, w); ny = lerp(ny, l, w); nz = lerp(nz, -hz * l, w);
      }
      const l = 127 / Math.hypot(nx, ny, nz);
      ids.set(key, id = pos.length / 3); pos.push(x, y, z); nor.push(Math.round(nx * l), Math.round(ny * l), Math.round(nz * l));
      for (let o = 0; o < 3; o++) colr.push(read(m.colr, 3, o));
      return id;
    };
    const skirt = (v, v2) => {
      const d = pos.length / 3;
      for (const s of [v, v2]) { pos.push(pos[s * 3], pos[s * 3 + 1] - 0.5, pos[s * 3 + 2]); nor.push(nor[s * 3], nor[s * 3 + 1], nor[s * 3 + 2]); colr.push(colr[s * 3], colr[s * 3 + 1], colr[s * 3 + 2]); }
      idx.push(v, v2, d, v2, d + 1, d, v, d, v2, v2, d, d + 1);
    };
    for (let j = r0; j < r1; j++) for (let i = 0; i < wide; i++) {
      if (!mine(i, j)) continue;
      const a0 = sx.first[i], a1 = sx.first[i + 1], b0 = sz.first[j], b1 = sz.first[j + 1];
      for (let b = b0; b < b1; b++) for (let a = a0; a < a1; a++) { const p = vertex(a, b, i, j), q = vertex(a + 1, b, i, j), s = vertex(a, b + 1, i, j), t = vertex(a + 1, b + 1, i, j); idx.push(p, s, q, q, s, t); }
      for (let a = a0; a < a1; a++) { if (!mine(i, j - 1)) skirt(vertex(a, b0, i, j), vertex(a + 1, b0, i, j)); if (!mine(i, j + 1)) skirt(vertex(a, b1, i, j), vertex(a + 1, b1, i, j)); }
      for (let b = b0; b < b1; b++) { if (!mine(i - 1, j)) skirt(vertex(a0, b, i, j), vertex(a0, b + 1, i, j)); if (!mine(i + 1, j)) skirt(vertex(a1, b, i, j), vertex(a1, b + 1, i, j)); }
    }
    if (!idx.length) continue;
    const mesh = new THREE.Mesh(snowGeo(Float32Array.from(pos), Int8Array.from(nor), Uint8Array.from(colr), idx), material); setup(mesh); mesh.name = "shaped snow"; group.add(mesh);
    tris += idx.length / 3;
  }
  return tris;
}

// ---------- the mountain you ski on ----------
export function buildTerrain(material, opts = {}) {
  const k = opts.lite ? 1.7 : 1;
  const X = ruler(...FINE, -X_HALF, X_HALF, (opts.lite ? 1.4 : 2.3) * k, 6.5 * k, 1.1), Z = ruler(-70, 1630, Z_MIN, Z_MAX, (opts.lite ? 2 : 3) * k, 5 * k, 1.1);
  const cx = X.length, cz = Z.length, H = new Float32Array(cx * cz);
  for (let j = 0; j < cz; j++) for (let i = 0; i < cx; i++) H[j * cx + i] = groundAt(X[i], Z[j]);
  const at = (i, j) => H[clamp(j, 0, cz - 1) * cx + clamp(i, 0, cx - 1)];
  const hollow = (i, j, di, dj) => { // how far this spot sits below its surroundings, per metre of reach
    const ring = (at(i - di, j) + at(i + di, j) + at(i, j - dj) + at(i, j + dj) + at(i - di, j - dj) + at(i + di, j - dj) + at(i - di, j + dj) + at(i + di, j + dj)) / 8;
    const reach = (X[clamp(i + di, 0, cx - 1)] - X[clamp(i - di, 0, cx - 1)] + Z[clamp(j + dj, 0, cz - 1)] - Z[clamp(j - dj, 0, cz - 1)]) / 4;
    return (ring - at(i, j)) / Math.max(reach, 0.5);
  };
  // which cells of this mesh are meshed finely instead, and how finely. Where two stretches want the same cell, the finer one has it
  const patches = [...PATCHES, ...HIT_PATCHES], fines = [...new Set(patches.map((p) => p.fine))].sort((a, b) => b - a), wide = cx - 1, level = new Uint8Array(wide * (cz - 1));
  const below = (C, v) => { let i = 0; while (i < C.length - 2 && C[i + 1] <= v) i++; return i; };
  for (const p of patches) {
    const own = fines.indexOf(p.fine) + 1, i1 = below(X, p.x1 + RIM), j1 = below(Z, p.z1 + RIM);
    for (let j = below(Z, p.z0 - RIM); j <= j1; j++) for (let i = below(X, p.x0 - RIM); i <= i1; i++) level[j * wide + i] = Math.max(level[j * wide + i], own);
  }
  const whole = (i, j) => !level[j * wide + i];
  const m = meshFrom(X, Z, H, (i, j, _k, out) => {
    const x = X[i], z = Z[j];
    const s = surfaceAt(x, z);
    out[0] = s.ice;                                                                                                      // where the wind has scoured it to ice
    out[1] = clamp(1 - Math.max(0, hollow(i, j, 3, 2)) * 2.4 - Math.max(0, hollow(i, j, 14, 9)) * 1.6, 0.45, 1);         // sky hidden by the land around
    out[2] = Math.min(1 - 0.5 * groomed(x, z) * (1 - 0.32 * s.compacted), 1 - 0.25 * packed(x, z));                       // 1 deep snow, 0.5 where the piste machine has been, a little more where that has been skied out
  }, whole);
  const group = new THREE.Group(); group.name = "terrain";
  // the land's own long shadows come from bakeHorizon(); only things standing on the snow go in the shadow map
  const setup = (mesh) => { mesh.receiveShadow = true; mesh.castShadow = false; };
  strips(m, 44, material, group, setup);
  let tris = 0;
  for (const v of level) if (!v) tris += 2;
  fines.forEach((fine, n) => { tris += shaped(m, X, Z, H, level, n + 1, fine * (opts.lite ? 1.8 : 1), new Set(patches.filter((p) => p.fine === fine).flatMap((p) => p.zs || [])), 44, material, group, setup); });
  return { group, tris };
}

// The country beyond the mountain (the valley floor, the ranges, the volcano) lives in far.js.

// ---------- shade from far ridgelines ----------
// For each spot: how high the land stands in the direction of the sun. One bake serves every sun height,
// because the sun in this story climbs and sinks along one bearing.
export function bakeHorizon() {
  const step = 6, W = Math.round(2 * X_HALF / step) + 1, D = Math.round((Z_MAX - Z_MIN) / step) + 1;
  const Hg = new Float32Array(W * D);
  for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) Hg[j * W + i] = smoothH(-X_HALF + i * step, Z_MIN + j * step);
  const sx = Math.sin(SUN_AZ) / step, sz = Math.cos(SUN_AZ) / step, out = new Uint16Array(W * D * 2), half = THREE.DataUtils.toHalfFloat;
  for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) {
    const h0 = Hg[j * W + i] + 0.4; let best = 0;
    for (let d = 10; d < 1500; d *= 1.14) {
      const fx = i + sx * d, fz = j + sz * d;
      if (fx < 0 || fz < 0 || fx > W - 1.001 || fz > D - 1.001) break;
      const ix = fx | 0, iz = fz | 0, tx = fx - ix, tz = fz - iz, p = iz * W + ix;
      const h = (Hg[p] * (1 - tx) + Hg[p + 1] * tx) * (1 - tz) + (Hg[p + W] * (1 - tx) + Hg[p + W + 1] * tx) * tz;
      const tan = (h - h0) / d; if (tan > best) best = tan;
    }
    out[(j * W + i) * 2] = half(best); out[(j * W + i) * 2 + 1] = half(Hg[j * W + i]);
  }
  const t = new THREE.DataTexture(out, W, D, THREE.RGFormat, THREE.HalfFloatType);
  t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true;
  G.uHorizon.value = t;
  return t;
}
