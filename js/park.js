// Snow, paint and steel are sampled on the same profiles that support the skis.
import * as T from "three";
import { FEATURES, PARK_ARCH, RUNS, featureHeight, metalHeight } from "./course.js";
import { mesh, group, batch, sign, texture, bright } from "./scenery.js";
import { hook } from "./atmos.js";

const blue = 0x007ed5, red = 0xff4614, timber = 0x844729, white = 0xeaf7ff;
const park = RUNS.park;

function entrance(parent, groundAt) {
  const z = PARK_ARCH, x = park.centre(z);
  const root = group(parent, x, groundAt(x, z), z, "Terrain park arch");
  const wood = batch(root, "Gantry"), trim = batch(root, "Pads", true), flags = [];
  wood.box(timber, 0, 5.85, 0, 20.1, 0.72, 0.63);
  wood.box(white, 0, 6.32, 0, 20.3, 0.3, 0.8);
  wood.box(timber, 0, 5.71, -0.44, 13.86, 2.54, 0.36);
  wood.box(white, 0, 7, -0.44, 14, 0.22, 0.54);
  sign(root, "TERRAIN PARK", "#063660", 13.56, 2.31, 0, 5.71, -0.64, Math.PI);
  for (const side of [-1, 1]) {
    const u = side * 9.23;
    wood.post(timber, u, 2.9, 0, 0.36, 7.5);
    wood.box(timber, u - side * 1.21, 4.6, 0, 0.39, 3.7, 0.41, -side * Math.PI / 4);
    trim.post(red, u, 0.91, 0, 0.51, 2.8);
    trim.post(white, u, 1.84, 0, 0.52, 0.3);
    wood.post(0x5a6c80, u, 7.5, 0, 0.076, 4.5);
    const flag = mesh(root, new T.PlaneGeometry(3.25, 1.66, 12, 2), new T.MeshBasicMaterial({ color: red, side: T.DoubleSide }), u + side * 1.625, 8.7, 0, "Wind flag");
    flags.push({ side, position: flag.geometry.attributes.position });
  }
  wood.finish(); trim.finish();
  return t => {
    for (const { position, side } of flags) {
      for (let i = 0; i < position.count; i++) {
        const l = 1.625 + side * position.getX(i);
        position.setZ(i, 0.14 * l * Math.sin(3 * l - t * 6));
      }
      position.needsUpdate = true;
    }
  };
}

function nets(parent, groundAt) {
  const map = texture(128, 64, (c, w, h) => {
    c.fillStyle = "#ff4810";
    c.fillRect(0, 0, w, 10); c.fillRect(0, h - 7, w, 7);
    for (let i = 0; i < w; i += 16) c.fillRect(i, 0, 4, h);
    for (let i = 16; i < h; i += 16) c.fillRect(0, i, w, 4);
  });
  map.wrapS = T.RepeatWrapping;
  const mat = new T.MeshBasicMaterial({ map, side: T.DoubleSide, transparent: true, depthWrite: false });
  const stakes = batch(parent, "Park poles", true);
  for (const side of [-1, 1]) {
    const points = [], uv = [], faces = [];
    for (let i = 0; i <= 84; i++) {
      const z = 175 + i * 4, x = park.centre(z) + side * park.half(z), y = groundAt(x, z);
      points.push(x, y + 0.17, z, x, y + 1.44, z);
      uv.push(i * 1.5, 0, i * 1.5, 1);
      stakes.post(red, x, y + 0.77, z, 0.072, 1.82);
      if (i) { const n = i * 2; faces.push(n - 2, n - 1, n, n, n - 1, n + 1); }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); geo.setIndex(faces);
    mesh(parent, geo, mat, 0, 0, 0, "Safety net");
  }
  stakes.finish();
}

function features(parent, groundAt) {
  const snow = hook(new T.MeshStandardMaterial({ color: 0xf4fbff, roughness: 0.9 }));
  const ink = bright(blue), orange = bright(red);
  const surface = (x, z) => groundAt(x, z) + featureHeight(x, z);
  // Strips conform to the curved jump face, even on the lighter terrain grid.
  function strip(name, x, z0, z1, width, material, raise, nx = 2) {
    const nz = Math.max(2, Math.ceil((z1 - z0) * 4)), geo = new T.PlaneGeometry(width, z1 - z0, nx, nz);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = x + p.getX(i), z = (z0 + z1) * 0.5 - p.getY(i);
      p.setXYZ(i, u, surface(u, z) + raise, z);
    }
    geo.computeVertexNormals();
    const model = mesh(parent, geo, material, 0, 0, 0, name);
    model.receiveShadow = material === snow;
    return model;
  }
  for (const f of FEATURES) {
    const { x, z, z0, z1 } = f;
    if (f.kind === "kicker") {
      strip("Kicker " + f.size, x, z0, z1, 2 * f.r, snow, 0.026, 32);
      strip("Blue lip", x, z - 0.65, z, f.W, ink, 0.067, 16);
      const landing = z + ({ S: 14, M: 23, XL: 33 })[f.size];
      for (const side of [-1, 1]) {
        const u = x + side * (f.W / 2 - 0.12);
        strip("Lip edge", u, z0, z, 0.24, ink, 0.069);
        strip("Landing zone", u, landing - 4, landing + 4, 0.28, ink, 0.08);
        strip("Landing mark", u - side * 0.59, landing - 4, landing - 3.62, 1.42, ink, 0.081);
      }
      const u = x - f.W * 0.5 - 1.2;
      sign(parent, f.size, "#0867a1", 1.85, 1.05, u, groundAt(u, z) + 1.43, z - 0.65, Math.PI);
      continue;
    }
    const start = z + f.from, box = f.kind === "box";
    strip("Steel approach", x, z0, start - 0.025, f.r * 2, snow, 0.032, 24);
    strip("Entry stripe", x, start - 0.7, start - 0.22, 1.26, orange, 0.081);
    const frame = batch(parent, box ? "Funbox" : f.rainbow ? "Rainbow rail" : "Straight rail");
    const edge = batch(parent, "Grind edge", true);
    const y = z => groundAt(x, z) + metalHeight(f, z);
    const dz = (z1 - start) / 16;
    for (let i = 0; i < 16; i++) {
      const a = start + i * dz, b = a + dz, mid = a + dz / 2, h = (y(a) + y(b)) / 2;
      const length = Math.hypot(dz, y(b) - y(a)) + 0.015, pitch = Math.atan2(y(a) - y(b), dz);
      frame.box(0x627b95, x, h - 0.082, mid, f.width, 0.17, length, 0, 0, pitch);
      edge.box(0xff7032, x, h - 0.19, mid, f.width + 0.03, 0.085, length, 0, 0, pitch);
      for (const side of [-1, 1]) edge.box(white, x + side * (f.width / 2 - 0.021), h, mid, 0.043, 0.025, length, 0, 0, pitch);
      if (box) frame.box(0x164875, x, h - 0.47, mid, f.width - 0.07, 0.65, length, 0, 0, pitch);
      else if (i % 5 === 0) {
        const height = metalHeight(f, mid);
        frame.post(0x37546d, x, h - height * 0.5 - 0.1, mid, 0.112, height);
        frame.box(0xbc492a, x, h - height, mid, 1.05, 0.13, 0.26);
      }
    }
    frame.finish(); edge.finish();
  }
}

export function terrainPark({ scene, groundAt }) {
  const root = group(scene, 0, 0, 0, "Terrain park");
  const flutter = entrance(root, groundAt);
  features(root, groundAt); nets(root, groundAt);
  const sparks = new T.BufferGeometry(), p = new T.BufferAttribute(new Float32Array(36 * 3), 3);
  sparks.setAttribute("position", p);
  const spray = new T.Points(sparks, new T.PointsMaterial({ color: 0xffac24, size: 0.09 }));
  spray.name = "Grind sparks"; root.add(spray);
  return {
    name: "park",
    update(S, E, camera, time) {
      root.visible = camera.position.z < 570;
      if (!root.visible) return;
      flutter(time);
      const k = S.skier;
      spray.visible = !!(S.park && k?.slide);
      if (!spray.visible) return;
      spray.position.set(k.x, k.y + 0.095, k.z);
      for (let i = 0; i < p.count; i++) {
        const u = (time * 4 + 0.618 * i) % 1;
        p.setXYZ(i, Math.sin(i) * u * 0.83, u * (1 - u) * 1.52 + u * 0.9, -2.7 * u);
      }
      p.needsUpdate = true;
    }
  };
}
