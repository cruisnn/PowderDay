// Everything on the two long runs that you ride over, along or between: bamboo at the lips, birch logs, pairs of flags
// and the six letters hung over the snow. hits.js says where it all is and how it rides. This file only draws it.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { clamp, BENCHES, runHalf } from "./land.js";
import { hook } from "./atmos.js";
import { board, line } from "./assets.js";
import { lineX } from "./park.js";
import { ROCKS } from "./places.js";
import { HITS, LOGS, FLAGS, LETTERS, WORD } from "./hits.js";
import { TOKENS } from "../../shared/content.js";

const CANE = "#b9975a", KNOT = "#6f5630", BLUE = TOKENS.glacierBluebird, DONE = TOKENS.sprayCyan;
export const LETTER_HALF = 1.7;                     // metres from the letter to the poles it hangs between

// one length of bamboo standing at the origin, darker at the joints
function cane(h, r) {
  const parts = [], paint = (g, hex) => {
    const n = g.attributes.position.count, c = new THREE.Color(hex), a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], 3 * i);
    g.setAttribute("color", new THREE.BufferAttribute(a, 3)); parts.push(g);
  };
  paint(new THREE.CylinderGeometry(r * 0.72, r, h + 0.5, 8, 1).translate(0, h / 2 - 0.25, 0), CANE);
  for (let y = 0.28, i = 0; y < h - 0.05; y += 0.3 + 0.05 * (i++ % 3)) paint(new THREE.CylinderGeometry(r * 1.12, r * 1.12, 0.014, 8, 1, true).translate(0, y, 0), KNOT);
  return mergeGeometries(parts, false);
}
// a pennant flying away from its pole along +x, already carrying a ripple
function pennant(w, h) {
  const g = new THREE.PlaneGeometry(w, h, 10, 3).translate(w / 2, 0, 0), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const t = p.getX(i) / w; p.setY(i, p.getY(i) * (1 - 0.55 * t) - 0.05 * t * t); p.setZ(i, Math.sin(t * 6.2) * 0.045 * t); }
  g.computeVertexNormals();
  return g;
}
// a trunk lying along +z with sawn ends. The bark picture runs up a trunk, so v goes along it.
function trunk(len, r, seed) {
  const rings = Math.ceil(len / 0.35), g = new THREE.CylinderGeometry(r * 0.9, r, len, 18, rings, true), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i));
    const k = 1 + 0.035 * Math.sin(a * 2 + y * 1.1 + seed) + 0.02 * Math.sin(a * 5 - y * 2.7 + seed * 3);
    p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k);
    uv.setXY(i, uv.getX(i) * 1, uv.getY(i) * len / 2.2 + seed);
  }
  g.computeVertexNormals();
  g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(p.count * 3).fill(1), 3));
  return g.rotateX(Math.PI / 2).translate(0, 0, len / 2);
}

// Batch all the faceted stone, cornices and timber into one vertex-colour
// mesh. The dark ring under the overhang keeps each drop legible in shade.
function mountainDetails(G) {
  const parts = [], colour = new THREE.Color();
  function paint(geo, tint) {
    const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position;
    const rgb = new Float32Array(p.count * 3);
    colour.set(tint);
    for (let i = 0; i < p.count; i++) colour.toArray(rgb, i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(rgb, 3));
    parts.push(g);
  }
  function stone(x, y, z, rx, ry, rz, yaw, stump = false) {
    const sides = stump ? 8 : 7;
    const layer = (top, bottom, height, at, tint, flare) => {
      const g = new THREE.CylinderGeometry(top, bottom, height, sides, 1).rotateY(yaw).toNonIndexed();
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const a = p.getX(i), b = p.getZ(i), t = p.getY(i);
        const facet = 1 + 0.12 * Math.sin(5 * a + yaw + 3 * b);
        p.setXYZ(i, x + rx * (a * facet + t * 0.12), y + ry * (at + t + 0.07 * a - b * 0.06), z + rz * (b * facet + flare));
      }
      g.computeVertexNormals();
      paint(g, tint);
    };
    layer(0.8, 1.08, 1.45, 0.015, stump ? 0x49352b : 0x333942, 0);
    layer(0.96, 0.82, 0.19, 0.76, 0xbad4e4, 0.065);
    layer(0.53, 0.96, 0.22, 0.96, 0xf8fcff, 0.065);
  }
  for (const r of ROCKS) stone(r.x, G(r.x, r.z), r.z, r.r, r.high, r.r, r.yaw);
  for (const j of HITS) {
    if (j.kind === "cliff" || j.kind === "drop") {
      for (let i = -3; i <= 3; i++) {
        const x = j.x + i * j.wide / 7, z = j.z + j.tail * 0.55;
        const h = j.high * (0.87 + 0.05 * Math.sin(i * 7 + z));
        stone(x, G(x, j.z) - h - 0.06, z, j.wide / 9, h, j.tail * 0.59, i * 1.7);
      }
    } else if (j.kind === "pillow") {
      const x = j.x + 0.9, z = j.z + 1;
      stone(x, G(x, j.z) - 1.3, z, 0.66, 1.15, 0.7, j.z, true);
    }
  }
  // Rest bench and the patrol's rack, tucked uphill of the trail board.
  const x = 7, z = 55, y = G(x, z), timber = 0x7e4931;
  const plank = (dx, dy, dz, w, h, d, c = timber) => paint(new THREE.BoxGeometry(w, h, d).translate(x + dx, y + dy, z + dz), c);
  for (const d of [-1.05, 1.05]) plank(d, 0.13, 0, 0.16, 0.7, 0.48);
  for (const d of [-0.2, 0, 0.2]) plank(0, 0.49, d, 2.65, 0.095, 0.18);
  plank(0, 0.57, 0, 2.57, 0.08, 0.52, 0xf3f8ff);
  for (const d of [2, 3.6]) plank(d, 0.5, 0, 0.1, 1.8, 0.12);
  for (const h of [0.35, 1.14]) plank(2.8, h, 0, 1.8, 0.14, 0.08);
  for (let i = 0; i < 8; i++) {
    const h = 1.95 + Math.sin(i * 4) * 0.18;
    paint(new THREE.CylinderGeometry(0.024, 0.034, h, 6).rotateZ(-0.09).translate(x + 2.22 + i * 0.16, y + h / 2, z - 0.1), i % 2 ? CANE : 0xc73529);
  }
  return mergeGeometries(parts, false);
}

export function hitscene(ctx) {
  const G = ctx.groundAt, group = new THREE.Group(); group.name = "hits"; ctx.scene.add(group);
  const std = (o, key) => hook(new THREE.MeshStandardMaterial(o), { key: "hits-" + key, defines: { LOP_NO_FLOOR: "" } });
  const O = new THREE.Object3D(), tint = new THREE.Color();
  const letters = [], pops = new Map();
  let cloth = null, spots = [], seenRun = null, seenFlags = -1;

  function build(forest) {
    const bamboo = std({ vertexColors: true, roughness: 0.55, metalness: 0 }, "cane");
    const details = new THREE.Mesh(mountainDetails(G), std({ vertexColors: true, roughness: 0.91 }, "basalt"));
    details.name = "basalt and cornices"; details.castShadow = details.receiveShadow = true;
    group.add(details);
    const hazards = [];
    for (const b of BENCHES) for (const side of [-1, 1]) {
      const dx = side * (runHalf(b.z) - 1);
      hazards.push([b.x + dx, b.z + b.half + b.dir * 0.24 * dx]);
    }
    for (const j of HITS) if (j.kind === "cliff" || j.kind === "drop") {
      for (const side of [-1, 1]) hazards.push([j.x + side * (j.wide / 2 + 0.35), j.z - 0.65]);
    }
    const stake = new THREE.CylinderGeometry(0.033, 0.045, 2.4, 7, 12).translate(0, 0.9, 0).toNonIndexed();
    const pos = stake.attributes.position, paint = new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3);
    stake.setAttribute("color", paint);
    for (let i = 0; i < pos.count; i++) {
      const row = Math.floor(i / (7 * 6));
      tint.set(row > 8 ? CANE : row % 2 ? 0xd62d20 : 0xffedaa);
      paint.setXYZ(i, tint.r, tint.g, tint.b);
    }
    const markers = new THREE.InstancedMesh(stake, bamboo, hazards.length);
    hazards.forEach(([x, z], i) => {
      O.position.set(x, G(x, z), z); O.rotation.z = i % 2 ? 0.065 : -0.065; O.updateMatrix();
      markers.setMatrixAt(i, O.matrix);
    });
    markers.name = "striped hazard bamboo"; group.add(markers);
    // ---------- bamboo: a pair at every lip worth marking, and a pair for each pair of flags ----------
    const poles = [];
    for (const j of HITS) {
      if (!j.bend || j.kind === "cliff" || j.kind === "drop") continue;     // a roller is only the shape of the hill, and nobody marks what the wind built
      for (const s of [-1, 1]) poles.push({ x: lineX(j, j.z - 0.1) + s * (j.wide / 2 + 0.55), z: j.z - 0.1, h: 1.25, lean: s * 0.05, flag: null });
    }
    for (const f of FLAGS) for (const s of [-1, 1]) poles.push({ x: f.x + s * f.half, z: f.z, h: 1.7, lean: s * 0.04, flag: f, s });
    const im = new THREE.InstancedMesh(cane(1.7, 0.021), bamboo, poles.length);
    poles.forEach((p, i) => { O.position.set(p.x, G(p.x, p.z), p.z); O.rotation.set(0.03 * Math.sin(i * 5.1), i * 1.7, p.lean); O.scale.set(1, p.h / 1.7, 1); O.updateMatrix(); im.setMatrixAt(i, O.matrix); });
    im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.name = "bamboo"; group.add(im);

    // ---------- the pennants: blue to ride between, pale once you have ----------
    spots = poles.filter((p) => p.flag || p.h < 1.5).map((p) => ({ ...p, y: G(p.x, p.z) + p.h - 0.17, k: p.flag ? 1 : 0.6 }));
    cloth = new THREE.InstancedMesh(pennant(0.62, 0.36), std({ roughness: 0.75, metalness: 0, side: THREE.DoubleSide }, "pennant"), spots.length);
    spots.forEach((_, i) => cloth.setColorAt(i, tint.set(BLUE)));
    cloth.castShadow = cloth.receiveShadow = true; cloth.frustumCulled = false; cloth.name = "pennants";
    group.add(cloth); wave(0, null);

    // ---------- the logs, in the forest's own scanned bark ----------
    const bark = [], ends = [];
    LOGS.forEach((L, i) => {
      // it lies along the run, leaning with the bend and down the hill, from (L.x, L.z) to (lineX, L.z + L.len)
      const r = 0.2, high = (s) => G(lineX(L, L.z + s), L.z + s) + L.top() - L.ramp(s) - r + 0.01, y0 = high(0.5), fall = (high(L.len - 0.5) - y0) / (L.len - 1), long = L.len * Math.hypot(1, L.m, fall);
      O.position.set(L.x, y0 - fall * 0.5, L.z); O.scale.set(1, 1, 1); O.lookAt(L.x + L.m, O.position.y + fall, L.z + 1); O.updateMatrix();
      bark.push(trunk(long, r, i * 1.7).applyMatrix4(O.matrix));
      for (const [z, a] of [[0, Math.PI], [long, 0]]) ends.push(new THREE.CircleGeometry(r * (z ? 0.9 : 1), 18).rotateY(a).translate(0, 0, z).applyMatrix4(O.matrix));
      // two crossed stakes at each end keep it from rolling
    });
    const mat = forest && forest.mats ? forest.mats.bark_birch : std({ color: 0xd8d6d0, roughness: 0.8, vertexColors: true }, "bark");
    for (const [list, m] of [[bark, mat], [ends, std({ color: 0xb58a55, roughness: 0.85 }, "sawn")]]) { const x = new THREE.Mesh(mergeGeometries(list, false), m); x.castShadow = x.receiveShadow = true; x.name = "logs"; group.add(x); }

    // ---------- the letters: a plate on a line between two canes, high enough to ride under ----------
    const faces = board(WORD.length, 1, (g, W, H) => {
      for (let i = 0; i < WORD.length; i++) {
        const x = i * 100;
        g.fillStyle = TOKENS.powderWhite; g.fillRect(x, 0, 100, H);
        g.strokeStyle = TOKENS.obsidianPeak; g.lineWidth = 3; g.strokeRect(x + 6, 6, 88, 88);
        line(g, WORD[i], x + 50, 79, { size: 84, color: TOKENS.obsidianPeak, align: "center" });
      }
    }, { res: 1536 });
    const got = std({ color: DONE, roughness: 0.6, metalness: 0 }, "got"), back = std({ color: TOKENS.hokkaidoNight, roughness: 0.6 }, "back"), cord = std({ color: 0x2b3036, roughness: 0.9 }, "cord");
    const tall = 3.35, pole = cane(tall, 0.026);
    for (const l of LETTERS) {
      const at = new THREE.Group(), y = G(l.x, l.z), size = 0.82;
      const hy = Math.max(G(l.x - LETTER_HALF, l.z), G(l.x + LETTER_HALF, l.z), y) + tall - 0.12;
      at.position.set(l.x, y, l.z);
      for (const s of [-1, 1]) { const c = new THREE.Mesh(pole, bamboo); c.position.set(s * LETTER_HALF, G(l.x + s * LETTER_HALF, l.z) - y, 0); c.rotation.z = -s * 0.03; c.castShadow = true; at.add(c); }
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, LETTER_HALF * 2, 5).rotateZ(Math.PI / 2), cord); rope.position.y = hy - y; at.add(rope);
      const plate = new THREE.Group(); plate.position.y = hy - y;
      const slab = new THREE.Mesh(new THREE.BoxGeometry(size, size, 0.025).translate(0, -size / 2 - 0.05, 0), back); slab.castShadow = true;
      const fg = new THREE.PlaneGeometry(size - 0.02, size - 0.02).rotateY(Math.PI).translate(0, -size / 2 - 0.05, -0.014), uv = fg.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) + l.i) / WORD.length);
      plate.add(slab, new THREE.Mesh(fg, faces.material)); at.add(plate);
      group.add(at);
      letters.push({ ...l, at, plate, slab, back, got });
    }
    part.stats = { rocks: ROCKS.length, hazards: hazards.length, hits: HITS.length, logs: LOGS.length, flags: FLAGS.length };
  }

  const near = (z, cam) => { const d = z - cam; return d > -25 && d < 190; };
  function wave(t, camera) {
    if (!cloth) return;
    const cz = camera ? camera.position.z : NaN;
    for (let i = 0; i < spots.length; i++) {
      const p = spots[i];
      if (camera && !near(p.z, cz)) continue;
      O.position.set(p.x, p.y, p.z); O.rotation.set(0.12 * Math.sin(t * 3.1 + i), -0.55 + 0.3 * Math.sin(t * 2.3 + i * 1.9) + 0.09 * Math.sin(t * 8.7 + i), 0.05 * Math.sin(t * 5.3 + i)); O.scale.setScalar(p.k); O.updateMatrix();
      cloth.setMatrixAt(i, O.matrix);
    }
    cloth.instanceMatrix.needsUpdate = true;
  }

  const part = {
    name: "hits", stats: null,
    ready: Promise.resolve(ctx.forest?.ready).then(() => build(ctx.forest)),
    update(S, E, camera, time, dt) {
      if (!cloth) return;
      wave(time, camera);
      const H = S.hunt;
      if (!H) return;
      if (H.run !== seenRun || H.flags.size !== seenFlags) {
        seenRun = H.run; seenFlags = H.flags.size;
        spots.forEach((p, i) => cloth.setColorAt(i, tint.set(p.flag && H.flags.has(p.flag.i) ? DONE : BLUE)));
        cloth.instanceColor.needsUpdate = true;
      }
      for (const l of letters) {
        l.at.visible = l.run === (H.run || "groomed") && near(l.z, camera.position.z);
        const got = H.run === l.run && !!(H.letters & 1 << l.i);
        if (got && !pops.has(l)) pops.set(l, 0);
        if (!got && pops.has(l)) { pops.delete(l); l.slab.material = l.back; l.plate.rotation.x = 0; }
        if (pops.has(l)) { const p = pops.get(l) + dt; pops.set(l, p); l.slab.material = l.got; const k = clamp(p / 1.6, 0, 1); l.plate.rotation.x = (1 - (1 - k) ** 3) * Math.PI * 6; }      // twice, three times round the line
        else if (l.at.visible) l.plate.rotation.x = 0.07 * Math.sin(time * 1.7 + l.z);
      }
    }
  };
  return part;
}
