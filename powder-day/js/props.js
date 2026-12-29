// Everything on the mountain that was built or grew there, as small hand-made models.
// Each one is a single merged geometry with paint (aCol) and glow (aGlow) per vertex.
import { THREE } from "./gfx.js";
import { rng, lerp, smooth } from "./land.js";

const INK = "#0b1017", NIGHT = "#0d1e31", SLATE = "#475b70", FROST = "#e2eef7", SNOW = "#ffffff", MORNING = "#f3f7fb", BLUEBIRD = "#1496d4", CYAN = "#5cc8f2";
const GLOW = "#dff3ff";
const Y = new THREE.Vector3(0, 1, 0);

export function M(px = 0, py = 0, pz = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  return new THREE.Matrix4().compose(new THREE.Vector3(px, py, pz), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, "YXZ")), new THREE.Vector3(sx, sy, sz));
}
const mul = (...ms) => ms.reduce((a, b) => a.clone().multiply(b));

export class Build {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.glow = []; }
  // paint is a hex string, or a function of the vertex's own position (before it is moved) returning a hex or THREE.Color
  add(geo, paint, matrix, glow = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    const p0 = g.attributes.position, cols = new Float32Array(p0.count * 3), c = new THREE.Color();
    for (let i = 0; i < p0.count; i++) {
      const v = typeof paint === "function" ? paint(p0.getX(i), p0.getY(i), p0.getZ(i)) : paint;
      if (v.isColor) c.copy(v); else c.set(v);
      cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
    }
    if (matrix) g.applyMatrix4(matrix);
    const p = g.attributes.position.array, n = g.attributes.normal.array;
    for (let i = 0; i < p.length; i++) { this.pos.push(p[i]); this.nor.push(n[i]); this.col.push(cols[i]); }
    for (let i = 0; i < p0.count; i++) this.glow.push(glow);
    g.dispose(); return this;
  }
  box(w, h, d, paint, m, glow) { return this.add(new THREE.BoxGeometry(w, h, d), paint, m, glow); }
  cyl(rTop, rBot, h, seg, paint, m, glow) { return this.add(new THREE.CylinderGeometry(rTop, rBot, h, seg, 1, false), paint, m, glow); }
  cone(r, h, seg, paint, m) { return this.add(new THREE.ConeGeometry(r, h, seg, 3, false), paint, m); }
  ball(r, detail, paint, m, glow) {
    const g = new THREE.IcosahedronGeometry(r, detail), p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { const l = Math.hypot(p.getX(i), p.getY(i), p.getZ(i)); n.setXYZ(i, p.getX(i) / l, p.getY(i) / l, p.getZ(i) / l); }
    return this.add(g, paint, m, glow);
  }
  // a tapered tube from a to b
  tube(a, b, r0, r1, seg, paint, glow = 0, open = false) {
    const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), d = vb.clone().sub(va), len = d.length();
    const q = new THREE.Quaternion().setFromUnitVectors(Y, d.normalize());
    const m = new THREE.Matrix4().compose(va.clone().add(vb).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1));
    return this.add(new THREE.CylinderGeometry(r1, r0, len, seg, 1, open), paint, m, glow);
  }
  // one tier of a fir: a snow-loaded skirt of boughs, long and short by turns, flat-faced like folded paper
  skirt(r, h, seg, droop, top, hem, under, m) {
    const pts = [], apex = [0, h, 0], core = [0, h * 0.16, 0], mid = [], bot = [];
    for (let i = 0; i < seg; i++) {
      const a = i / seg * Math.PI * 2, long = i % 2 === 0;
      mid.push([Math.cos(a) * r * 0.58, h * 0.4, Math.sin(a) * r * 0.58]);
      bot.push([Math.cos(a) * r * (long ? 1 : 0.7), long ? -droop : 0, Math.sin(a) * r * (long ? 1 : 0.7)]);
    }
    for (let i = 0; i < seg; i++) {
      const j = (i + 1) % seg;
      pts.push(apex, mid[j], mid[i], mid[i], bot[j], bot[i], mid[i], mid[j], bot[j], core, bot[i], bot[j]);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pts.flat()), 3));
    g.computeVertexNormals();
    return this.add(g, (x, y, z) => (x === 0 && z === 0 && y < h * 0.5 ? under : y < h * 0.02 ? hem : top), m);
  }
  // a roof-shaped prism: length along x, span along z, rise in y, sitting on y = 0
  prism(len, span, rise, paint, m) {
    const x = len / 2, z = span / 2, g = new THREE.BufferGeometry();
    const A = [-x, 0, -z], B = [x, 0, -z], C2 = [x, 0, z], D = [-x, 0, z], E = [-x, rise, 0], F = [x, rise, 0];
    const tris = [D, C2, F, D, F, E, B, A, E, B, E, F, A, D, E, C2, B, F, A, B, C2, A, C2, D];
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(tris.flat()), 3));
    g.computeVertexNormals();
    return this.add(g, paint, m);
  }
  done() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(this.nor), 3));
    g.setAttribute("aCol", new THREE.BufferAttribute(new Float32Array(this.col), 3));
    g.setAttribute("aGlow", new THREE.BufferAttribute(new Float32Array(this.glow), 1));
    g.computeBoundingSphere(); return g;
  }
}

// ---------- trees ----------
// Hokkaido birch: white trunk, dark flecks, bare limbs carrying last night's snow.
export function birch(seed, lean = false) {
  const r = rng(seed), b = new Build(), H = 7.6 + r() * 1.8, bark = "#34435a";
  const tilt = M(0, 0, 0, (r() - 0.5) * 0.1, r() * 6.28, (r() - 0.5) * 0.1 + (lean ? 0.14 : 0));
  const at = (p) => new THREE.Vector3(p[0], p[1], p[2]).applyMatrix4(tilt).toArray();
  // the trunk never grows quite straight
  const mid = H * 0.46, kx = (r() - 0.5) * 0.55, kz = (r() - 0.5) * 0.55;
  const trunk = (y) => { const f = y < mid ? y / mid : 1 - (y - mid) / (H - mid) * 0.7; return [kx * f, y, kz * f]; };
  const rad = (y) => lerp(0.19, 0.05, y / H);
  b.tube(at(trunk(0)), at(trunk(mid)), rad(0), rad(mid), 7, MORNING, 0, true);
  b.tube(at(trunk(mid)), at(trunk(H)), rad(mid), rad(H), 7, MORNING, 0, true);
  // the dark dashes that make a birch a birch
  for (let k = 0; k < 6; k++) {
    const y = 0.45 + r() * H * 0.66, p = trunk(y), R = rad(y) + 0.007;
    b.add(new THREE.CylinderGeometry(R, R, 0.045 + r() * 0.07, 6, 1, true), "#232d3b", mul(tilt, M(p[0], p[1], p[2])));
  }
  // limbs reach out, then up, and carry last night's snow along the top of every one
  const limbs = 4 + Math.floor(r() * 3);
  for (let k = 0; k < limbs; k++) {
    const f = k / limbs, y0 = H * (0.36 + 0.54 * f + r() * 0.05), yaw = k * 2.4 + r() * 0.9, len = (3.3 - 1.7 * f) * (0.8 + r() * 0.4);
    const dx = Math.sin(yaw), dz = Math.cos(yaw);
    let p = trunk(y0), r0 = rad(y0) * 0.6;
    for (let s = 0; s < 3; s++) {
      const L = len * [0.42, 0.34, 0.24][s], a = [0.32, 0.78, 1.22][s] + (r() - 0.5) * 0.24, r1 = r0 * 0.6;
      const q = [p[0] + dx * Math.cos(a) * L, p[1] + Math.sin(a) * L, p[2] + dz * Math.cos(a) * L];
      b.tube(at(p), at(q), r0, r1, 4, bark, 0, true);
      if (s < 2) b.tube(at([p[0], p[1] + r0 * 1.15, p[2]]), at([q[0], q[1] + r1 * 1.15, q[2]]), r0 * 1.3, r1 * 1.3, 4, SNOW, 0, true);
      if (s > 0 || r() < 0.5) {
        const ya = yaw + (r() < 0.5 ? 1 : -1) * (0.7 + r() * 0.6), tl = L * (0.7 + r() * 0.5);
        b.tube(at(q), at([q[0] + Math.sin(ya) * tl * 0.72, q[1] + tl * 0.7, q[2] + Math.cos(ya) * tl * 0.72]), r1 * 0.85, 0.008, 3, bark, 0, true);
      }
      p = q; r0 = r1;
    }
  }
  const tip = trunk(H);
  for (let k = 0; k < 3; k++) { const a = k * 2.1 + r(), l = 1.1 + r() * 0.8; b.tube(at(tip), at([tip[0] + Math.sin(a) * l * 0.35, H + l, tip[2] + Math.cos(a) * l * 0.35]), 0.04, 0.008, 3, bark, 0, true); }
  b.ball(0.42, 1, SNOW, M(0, 0.05, 0, 0, 0, 0, 1.5, 0.35, 1.5)); // snow banked up at the foot
  return b.done();
}

// Snow-loaded fir. Slate blue under the snow, because nothing on this mountain is green except a trail sign.
export function conifer(seed) {
  const r = rng(seed), b = new Build(), tiers = 5 + Math.floor(r() * 2), H = 8 + r() * 3.5;
  const under = new THREE.Color("#1c2c40"), hem = new THREE.Color("#3f5a78"), top = new THREE.Color(SNOW);
  b.cyl(0.13, 0.2, 1.7, 5, "#18222e", M(0, 0.85, 0));
  for (let k = 0; k < tiers; k++) {
    const t = k / (tiers - 1), rad = lerp(2.5, 0.62, Math.pow(t, 0.85)) * (0.9 + r() * 0.2), h = lerp(3.0, 1.9, t), y = 1.1 + (H - 3.0) * t;
    b.skirt(rad, h, 8, rad * 0.24, top, hem, under, M((r() - 0.5) * 0.3, y, (r() - 0.5) * 0.3, (r() - 0.5) * 0.1, r() * 6, (r() - 0.5) * 0.1));
  }
  b.ball(0.3, 1, SNOW, M(0.1, H + 0.15, 0, 0, 0, 0.3, 1, 1.3, 1)); // the tip, bent over by its load
  b.ball(0.8, 1, SNOW, M(0, 0.1, 0, 0, 0, 0, 2.2, 0.35, 2.2));
  return b.done();
}

// ---------- the lift ----------
export function tower(h) {
  const b = new Build();
  b.cyl(0.2, 0.34, h, 8, "#3d4f63", M(0, h / 2, 0));
  b.box(5.7, 0.26, 0.4, "#263442", M(0, h, 0));
  b.box(5.8, 0.13, 0.5, SNOW, M(0, h + 0.2, 0));
  for (const s of [-1, 1]) {
    b.box(0.2, 0.26, 2.7, "#141c26", M(s * 2.2, h - 0.02, 0));
    for (const z of [-1.0, -0.35, 0.35, 1.0]) b.cyl(0.19, 0.19, 0.12, 8, "#10161f", M(s * 2.2, h - 0.2, z, 0, 0, Math.PI / 2));
  }
  b.box(0.72, 0.72, 0.06, MORNING, M(0, 3.3, 0.36)); // the number plate. The number itself is in the page, so it can be read aloud.
  b.box(0.72, 0.16, 0.07, BLUEBIRD, M(0, 3.02, 0.365));
  b.ball(0.7, 1, SNOW, M(0, 0.05, 0, 0, 0, 0, 1.6, 0.4, 1.6));
  return b.done();
}
// Hangs from the rope at its origin. Riders face -z.
export function chair() {
  const b = new Build(), steel = "#1a2430";
  b.box(0.16, 0.12, 0.5, steel, M(0, 0, 0));
  b.tube([0, 0, 0], [0, -1.45, 0.12], 0.04, 0.04, 5, steel);
  b.tube([-1.08, -1.45, 0.12], [1.08, -1.45, 0.12], 0.035, 0.035, 5, steel);
  for (const s of [-1, 1]) { b.tube([s * 1.08, -1.45, 0.12], [s * 1.08, -3.05, 0.2], 0.03, 0.03, 5, steel); b.tube([s * 1.08, -3.05, 0.2], [s * 1.08, -3.05, -0.3], 0.03, 0.03, 5, steel); }
  b.box(2.16, 0.07, 0.5, "#0f1720", M(0, -3.05, -0.05));
  b.box(2.16, 0.5, 0.06, "#0f1720", M(0, -2.62, 0.22, 0.12));
  b.box(2.06, 0.12, 0.42, SNOW, M(0, -2.96, -0.05)); // nobody has sat here yet
  b.box(2.1, 0.07, 0.1, SNOW, M(0, -2.34, 0.26));
  return b.done();
}
// h is how high the rope runs through it
export function station(h) {
  const b = new Build();
  b.box(3.4, 2.7, 3.4, "#16263a", M(-5.4, 1.35, 1.5));
  b.box(3.8, 0.5, 3.8, SNOW, M(-5.4, 2.95, 1.5));
  b.box(1.5, 0.9, 0.08, GLOW, M(-5.4, 1.7, 3.22), 1);
  b.box(0.08, 0.9, 1.5, GLOW, M(-3.68, 1.7, 1.5), 1);
  for (const z of [-2.6, 2.6]) b.cyl(0.26, 0.34, h + 0.4, 8, "#3d4f63", M(0, (h + 0.4) / 2, z));
  b.box(6.6, 1.5, 9.4, "#2a3848", M(0, h + 1.15, 0));
  b.box(6.9, 0.45, 9.7, SNOW, M(0, h + 2.1, 0));
  b.box(6.62, 0.3, 9.42, BLUEBIRD, M(0, h + 0.5, 0));
  b.cyl(2.2, 2.2, 0.22, 20, "#141c26", M(0, h, 0));
  return b.done();
}

// ---------- the village ----------
export function lodge() {
  const b = new Build(), W = 15, D = 9.5, H = 5.2;
  b.box(W + 0.4, 1.0, D + 0.4, "#2b3b4e", M(0, 0.5, 0));
  b.box(W, H, D, "#16263a", M(0, H / 2 + 0.4, 0));
  for (let k = 0; k < 9; k++) b.box(W + 0.06, 0.05, D + 0.06, "#0f1b2b", M(0, 1.3 + k * 0.5, 0)); // board lines
  b.prism(W + 1.8, D + 2.6, 3.9, "#0f1b2b", M(0, H + 0.4, 0));
  b.prism(W + 2.1, D + 2.1, 3.7, SNOW, M(0, H + 1.05, 0));
  b.box(W + 2.2, 0.5, 1.1, SNOW, M(0, H + 4.5, 0)); // the fat ridge of snow that never slides off
  for (const row of [1.9, 4.0]) for (let k = 0; k < 5; k++) {
    if (row < 3 && k === 0) continue;
    const x = -W / 2 + 2.2 + k * 2.65;
    b.box(1.35, 1.45, 0.1, GLOW, M(x, row + 0.4, D / 2 + 0.03), 1);
    b.box(0.07, 1.45, 0.12, "#0f1b2b", M(x, row + 0.4, D / 2 + 0.04)); b.box(1.35, 0.07, 0.12, "#0f1b2b", M(x, row + 0.4, D / 2 + 0.04));
    b.box(1.6, 0.16, 0.34, SNOW, M(x, row - 0.38, D / 2 + 0.16));
  }
  for (const row of [1.9, 4.0]) for (const z of [-2.2, 2.2]) { b.box(0.1, 1.45, 1.35, GLOW, M(-W / 2 - 0.03, row + 0.4, z), 1); b.box(0.34, 0.16, 1.6, SNOW, M(-W / 2 - 0.16, row - 0.38, z)); }
  b.box(1.5, 2.35, 0.12, INK, M(-W / 2 + 2.2, 1.6, D / 2 + 0.04));
  b.box(2.6, 0.14, 1.5, "#0f1b2b", M(-W / 2 + 2.2, 3.0, D / 2 + 0.75, 0.16)); b.box(2.7, 0.3, 1.6, SNOW, M(-W / 2 + 2.2, 3.2, D / 2 + 0.75, 0.16));
  b.box(0.95, 2.6, 0.95, "#2b3b4e", M(W / 2 - 3.2, H + 3.6, -1.6)); b.box(1.15, 0.35, 1.15, SNOW, M(W / 2 - 3.2, H + 5.05, -1.6));
  return b.done();
}
// The Noodle Hatch: one lit window and a counter.
export function hatch() {
  const b = new Build();
  b.box(5.2, 3.0, 4.0, "#16263a", M(0, 1.5, 0));
  b.box(6.0, 0.22, 5.0, "#0f1b2b", M(0, 3.25, 0.2, 0.2)); b.box(6.1, 0.6, 5.1, SNOW, M(0, 3.62, 0.2, 0.2));
  b.box(2.6, 1.05, 0.1, GLOW, M(0.3, 1.75, 2.03), 1);
  b.box(3.0, 0.1, 0.6, "#2b3b4e", M(0.3, 1.14, 2.3)); b.box(3.0, 0.1, 0.5, SNOW, M(0.3, 1.24, 2.34));
  for (const k of [-0.6, 0.3, 1.2]) b.box(0.62, 0.5, 0.03, BLUEBIRD, M(k, 2.06, 2.1)); // the little curtain over the hatch
  b.box(0.7, 2.0, 0.1, INK, M(-1.8, 1.0, 2.03));
  return b.done();
}
// The Screening Hut, out in the birch. The screen is the only light for a long way.
export function screeningHut() {
  const b = new Build();
  b.box(5.0, 2.8, 3.6, "#16263a", M(-4.4, 1.4, 0));
  b.prism(5.6, 4.4, 1.6, "#0f1b2b", M(-4.4, 2.8, 0)); b.prism(5.8, 4.0, 1.55, SNOW, M(-4.4, 3.2, 0));
  b.box(0.9, 0.9, 0.08, GLOW, M(-4.4, 1.6, 1.83), 1);
  for (const x of [-1.2, 3.4]) b.cyl(0.08, 0.1, 3.6, 5, INK, M(x, 1.8, 0));
  b.box(4.9, 2.8, 0.12, INK, M(1.1, 2.6, 0)); b.box(4.6, 2.5, 0.06, GLOW, M(1.1, 2.6, 0.08), 1);
  b.box(5.0, 0.3, 0.3, SNOW, M(1.1, 4.12, 0));
  b.box(3.0, 0.12, 0.6, "#2b3b4e", M(1.1, 0.5, 4.2)); b.box(3.0, 0.16, 0.56, SNOW, M(1.1, 0.64, 4.2));
  for (const x of [-0.2, 2.4]) b.box(0.14, 0.5, 0.5, "#2b3b4e", M(x, 0.25, 4.2));
  return b.done();
}
export const LAMP_HEAD = [0.9, 3.9, 0];
export function lamp() {
  const b = new Build();
  b.cyl(0.055, 0.08, 4.3, 6, INK, M(0, 2.15, 0));
  b.tube([0, 4.25, 0], [0.9, 4.12, 0], 0.035, 0.03, 5, INK);
  b.box(0.46, 0.14, 0.46, INK, M(0.9, 4.07, 0)); b.box(0.52, 0.12, 0.52, SNOW, M(0.9, 4.2, 0));
  b.ball(0.17, 1, GLOW, M(0.9, 3.94, 0, 0, 0, 0, 1, 0.7, 1), 1);
  b.ball(0.4, 1, SNOW, M(0, 0.05, 0, 0, 0, 0, 1.5, 0.4, 1.5));
  return b.done();
}
// The snow stake. Marked every ten centimetres, read every morning.
export function stake() {
  const b = new Build();
  b.box(0.16, 2.6, 0.06, MORNING, M(0, 1.3, 0));
  for (let k = 1; k <= 12; k++) b.box(k % 5 === 0 ? 0.16 : 0.09, 0.022, 0.065, INK, M(k % 5 === 0 ? 0 : -0.035, 0.2 * k, 0.001));
  b.box(0.2, 0.2, 0.08, BLUEBIRD, M(0, 2.68, 0));
  b.box(0.24, 0.1, 0.14, SNOW, M(0, 2.83, 0));
  b.ball(0.55, 2, SNOW, M(0, 0, 0, 0, 0, 0, 1.5, 0.42, 1.5));
  return b.done();
}
// The Bottom Post. Where you wait.
export function bottomPost() {
  const b = new Build();
  b.cyl(0.07, 0.09, 3.3, 6, INK, M(0, 1.65, 0));
  b.box(1.5, 0.36, 0.07, MORNING, M(0.62, 2.85, 0)); b.box(0.2, 0.36, 0.075, BLUEBIRD, M(1.27, 2.85, 0));
  b.box(1.2, 0.3, 0.07, MORNING, M(-0.5, 2.38, 0, 0, 0.5)); b.box(0.16, 0.3, 0.075, BLUEBIRD, M(-1.0, 2.38, -0.27, 0, 0.5));
  b.box(1.56, 0.1, 0.14, SNOW, M(0.62, 3.08, 0)); b.ball(0.16, 1, SNOW, M(0, 3.34, 0, 0, 0, 0, 1, 0.8, 1));
  b.ball(0.5, 1, SNOW, M(0, 0.03, 0, 0, 0, 0, 1.5, 0.4, 1.5));
  return b.done();
}

// ---------- people ----------
// Stands on the origin, faces +z (downhill). Bluebird jacket, so you can find them in a white room.
export function skier() {
  const b = new Build(), pants = INK, jacket = BLUEBIRD;
  for (const s of [-1, 1]) {
    b.box(0.11, 0.022, 1.78, INK, M(s * 0.2, 0.011, 0.12));
    b.box(0.11, 0.024, 0.3, CYAN, M(s * 0.2, 0.05, 1.12, -0.28));
    b.box(0.13, 0.22, 0.32, "#1a2430", M(s * 0.2, 0.13, 0));
    b.tube([s * 0.2, 0.2, 0.0], [s * 0.2, 0.62, 0.2], 0.075, 0.085, 6, pants);
    b.tube([s * 0.2, 0.62, 0.2], [s * 0.15, 0.95, -0.1], 0.09, 0.105, 6, pants);
    b.tube([s * 0.27, 1.4, 0.16], [s * 0.37, 1.15, 0.36], 0.07, 0.062, 6, jacket);
    b.tube([s * 0.37, 1.15, 0.36], [s * 0.4, 1.08, 0.62], 0.062, 0.055, 6, jacket);
    b.ball(0.075, 1, INK, M(s * 0.4, 1.07, 0.66));
    b.tube([s * 0.4, 1.07, 0.66], [s * 0.56, 0.2, -0.38], 0.012, 0.012, 4, INK);
    b.cyl(0.05, 0.05, 0.012, 6, INK, M(s * 0.55, 0.26, -0.34));
  }
  // jacket: wide at the shoulders, leaning into the hill, with a pack on the back because there's always a pack
  b.cyl(0.26, 0.2, 0.62, 8, jacket, M(0, 1.2, 0.03, 0.4, 0, 0, 1, 1, 0.68));
  b.cyl(0.205, 0.215, 0.13, 8, "#0f7ab0", M(0, 0.96, -0.07, 0.4, 0, 0, 1, 1, 0.7));
  for (const s of [-1, 1]) b.ball(0.095, 1, jacket, M(s * 0.25, 1.43, 0.14));
  b.box(0.3, 0.42, 0.15, "#16263a", M(0, 1.27, -0.14, 0.4)); b.box(0.3, 0.05, 0.16, SNOW, M(0, 1.47, -0.07, 0.4));
  b.cyl(0.085, 0.1, 0.1, 8, jacket, M(0, 1.53, 0.19, 0.3));
  // helmet, goggles
  b.ball(0.145, 2, MORNING, M(0, 1.68, 0.23, 0, 0, 0, 1, 0.95, 1.08));
  b.box(0.235, 0.085, 0.1, INK, M(0, 1.685, 0.325)); b.box(0.2, 0.06, 0.105, CYAN, M(0, 1.685, 0.328));
  b.box(0.295, 0.04, 0.2, INK, M(0, 1.69, 0.22));
  return b.done();
}

// What you see from the chair: the safety bar, your mitts on it, and your ski tips going up the hill.
// Built in camera space: -z is away from you.
export function chairView() {
  const b = new Build(), steel = "#141c26";
  b.tube([-1.15, -0.44, -0.78], [1.15, -0.44, -0.78], 0.022, 0.022, 8, steel);
  for (const s of [-1, 1]) b.tube([s * 1.15, -0.44, -0.78], [s * 1.2, 0.9, -0.1], 0.022, 0.022, 6, steel);
  b.tube([0, -0.44, -0.78], [0, -1.22, -1.02], 0.02, 0.02, 6, steel);
  b.tube([-0.62, -1.22, -1.02], [0.62, -1.22, -1.02], 0.02, 0.02, 6, steel);
  for (const s of [-1, 1]) {
    b.ball(0.078, 1, INK, M(s * 0.46, -0.41, -0.77, 0, 0, 0, 1.15, 0.9, 1));
    b.tube([s * 0.46, -0.41, -0.74], [s * 0.6, -0.7, -0.3], 0.062, 0.075, 6, BLUEBIRD);
    b.tube([s * 0.23, -0.75, -0.42], [s * 0.23, -1.12, -0.98], 0.085, 0.075, 6, INK);
    b.box(0.13, 0.2, 0.33, "#1a2430", M(s * 0.23, -1.13, -1.0, 0.2));
    b.box(0.1, 0.02, 1.9, INK, M(s * 0.23, -1.13, -1.55, 0.2));
    b.box(0.1, 0.022, 0.3, CYAN, M(s * 0.23, -0.915, -2.6, 0.5));
    b.box(0.08, 0.02, 0.5, SNOW, M(s * 0.23, -1.03, -2.0, 0.2));
  }
  return b.done();
}
