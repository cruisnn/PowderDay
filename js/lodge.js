import * as T from "three";
import { batch, group, bright, mesh, sign, texture } from "./scenery.js";
import { BENCHES, PIT, POST, glassX } from "./town.js";
import { RESORTS, TROPHY } from "../shared/content.js";

const timber = 0x874326, oak = 0xc5753e, trim = 0x412620, snow = 0xe4f6ff;
const stone = [0x685854, 0x9b8072, 0x806861, 0x78665d];
const gold = 0xffc363;
const torus = (radius, tube) => new T.TorusGeometry(radius, tube, 8, 32);

function vessels(parent) {
  const palette = [0x00bcd4, 0xf47722, 0xff3565, 0x10c998, 0x7656ea, 0xf8b22b];
  const glass = new T.LatheGeometry([[0, 0], [0.052, 0], [0.074, 0.185], [0.068, 0.185], [0.047, 0.022], [0, 0.022]].map(([x, y]) => new T.Vector2(x, y)), 32);
  const water = new T.CylinderGeometry(0.062, 0.047, 0.125, 32);
  const glints = batch(parent, "Crystal rims", true), bases = batch(parent, "Coasters and mugs");
  const top = torus(0.071, 0.003), foot = torus(0.052, 0.004);
  const list = [TROPHY.home, ...RESORTS];
  // From across the square the pours occupy only a few pixels. Draw them together.
  const distant = batch(parent, "Window collection", true);
  const cups = list.map((g, i) => {
    const x = glassX(i), tint = palette[i % palette.length];
    distant.shape(water, tint, x, 1.145, 7.02, 1, 1, 1);
    const cup = group(parent, x, 1.06, 7.02, "Shot glass · " + g.name);
    mesh(cup, glass, new T.MeshStandardMaterial({
      color: 0xbcefff, metalness: 0.15, roughness: 0.12, transparent: true,
      opacity: 0.28, depthWrite: false, side: T.DoubleSide
    }), 0, 0, 0, "Crystal");
    const drink = new T.MeshBasicMaterial({ color: tint, transparent: true, opacity: 0.86, depthWrite: false });
    mesh(cup, water, drink, 0, 0.085, 0, "Pour").renderOrder = -1;
    const etching = texture(256, 160, (c, w, h) => {
      c.fillStyle = "#fff9de";
      c.beginPath();
      for (const [u, v] of [[42, 93], [105, 24], [136, 60], [161, 38], [214, 93], [183, 93], [161, 66], [143, 86], [106, 51], [67, 93]]) c.lineTo(u, v);
      c.fill();
      c.textAlign = "center"; c.font = "900 31px sans-serif";
      c.fillText(g.name.toUpperCase(), w / 2, h - 26, 216);
    });
    mesh(cup, new T.CylinderGeometry(0.073, 0.06, 0.105, 24, 1, true, -1.05, 2.1),
      new T.MeshBasicMaterial({ map: etching, alphaTest: 0.35 }), 0, 0.09, 0, "Resort crest");
    glints.shape(top, 0xfff3dc, x, 1.245, 7.02, 1, 1, 1, 0, 0, Math.PI / 2);
    glints.shape(foot, 0xc0e4ee, x, 1.065, 7.02, 1, 1, 1, 0, 0, Math.PI / 2);
    glints.oval(0xfff4ca, x - 0.052, 1.173, 7.062, 0.002, 0.057, 0.002, 0.095);
    bases.post(trim, x, 1.052, 7.02, 0.081, 0.015);
    return cup;
  });
  for (const x of [-2.4, -1.2, -0.39, 0.39, 1.45, 2.4]) {
    const mug = group(parent, x, 1.05, 6.69, "Enamel mug");
    const enamel = new T.MeshStandardMaterial({ color: x < 0 ? 0x006e7e : 0xc33728, roughness: 0.28 });
    mesh(mug, new T.CylinderGeometry(0.13, 0.117, 0.28, 24), enamel, 0, 0.14);
    mesh(mug, torus(0.079, 0.019), enamel, Math.sign(x) * 0.13, 0.15);
    bases.post(0x482019, x, 1.33, 6.69, 0.12, 0.005);
    glints.shape(torus(0.126, 0.01), 0xffecc5, x, 1.33, 6.69, 1, 1, 1, 0, 0, Math.PI / 2);
    glints.post(0xffecc5, x, 1.105, 6.69, 0.124, 0.015);
  }
  bases.finish(); glints.finish();
  const row = distant.finish();
  const ring = mesh(parent, torus(0.082, 0.005), bright(gold, 2), 0, 1.06, 7.02, "Selected glass");
  ring.rotation.x = Math.PI / 2;
  return (index, close) => {
    ring.position.x = glassX(index);
    row.visible = !close;
    for (const cup of cups) cup.visible = close;
  };
}

function flames(parent, x, y, z, scale) {
  const root = group(parent, x, y, z, "Hearth");
  root.scale.setScalar(scale);
  const fire = batch(root, "Firelight", true);
  for (let j = 0; j < 15; j++) {
    const a = j * 2.4, r = 0.46 * (j % 4) / 4;
    fire.shape(new T.ConeGeometry(1, 1, 6), j % 2 ? 0xff550c : 0xffc42e, Math.cos(a) * r, 0.18, Math.sin(a) * r,
      0.17, 0.7 + 0.35 * Math.sin(a), 0.18, 0.45 * Math.cos(a));
  }
  const blaze = fire.finish();
  const glow = new T.PointLight(0xff8d32, 12 * scale, 5 * scale);
  glow.position.y = 0.55; root.add(glow);
  const sparks = new T.BufferGeometry(), p = new T.BufferAttribute(new Float32Array(24 * 3), 3);
  sparks.setAttribute("position", p);
  root.add(new T.Points(sparks, new T.PointsMaterial({ color: 0xffc354, size: 0.034 })));
  return time => {
    blaze.scale.y = 1 + 0.15 * Math.sin(time * 9) + 0.1 * Math.cos(time * 15);
    glow.intensity = 11 * scale * blaze.scale.y;
    for (let i = 0; i < p.count; i++) {
      const h = (time * 0.73 + i * 0.67) % 1.7;
      p.setXYZ(i, 0.37 * Math.sin(i + h * 2), h, 0.31 * Math.sin(i * 7 + h));
    }
    p.needsUpdate = true;
  };
}

export function lodge(parent) {
  const frame = batch(parent, "Timber and fieldstone"), lights = batch(parent, "Lanterns", true);
  // A projecting service window, with depth between the counter, hearth and back bar.
  frame.box(trim, 0, 1.38, 5.9, 6.7, 2.95, 0.12);
  for (let i = -5; i <= 5; i++) {
    const x = i * 0.57;
    lights.box(i % 3 ? 0xffad50 : 0xffca71, x, 1.83, 6.02, 0.52, 1.67, 0.06);
    frame.box(timber, x, 1.87, 6.09, 0.57, 0.07, 0.1);
    for (let j = 0; j < 4; j++) {
      const bx = x + (j - 1.5) * 0.13;
      const bottle = [0x1b5949, 0x933327, 0x291f28, 0xad5520][(i + 6 + j) % 4];
      frame.post(bottle, bx, 1.165, 6.19, 0.052, 0.27);
      frame.post(bottle, bx, 1.325, 6.19, 0.023, 0.11);
      frame.post(0xf6d89a, bx, 1.18, 6.19, 0.054, 0.068);
    }
  }
  for (const side of [-1, 1]) {
    frame.box(timber, side * 3.18, 1.36, 6.33, 0.27, 2.9, 1.64);
    frame.post(oak, side * 3.19, 1.34, 7.15, 0.16, 3.03);
    frame.box(trim, side * 0.52, 1.36, 6.28, 0.16, 0.68, 0.26);
    for (let i = 0; i < 4; i++) frame.box(stone[i], side * 0.52, 1.11 + i * 0.155, 6.42, 0.16, 0.148, 0.17);
  }
  frame.box(0x321d1b, 0, 1.35, 6.29, 1, 0.66, 0.06);
  frame.box(oak, 0, 1.69, 6.4, 1.37, 0.09, 0.34);
  const hearth = flames(parent, 0, 1.125, 6.44, 0.61);
  frame.box(trim, 0, 0.43, 6.63, 6.4, 1, 1);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 13; j++)
    frame.box(stone[(i + j * 3) % 4], (j - 6) * 0.48 + (i % 2) * 0.16, 0.1 + i * 0.23, 7.14, 0.46, 0.217, 0.15);
  for (let i = 0; i < 6; i++) frame.box(i % 2 ? oak : 0xaa5f35, 0, 0.985, 6.075 + 0.207 * i, 6.8, 0.13, 0.204);
  frame.box(trim, 0, 0.876, 7.145, 6.7, 0.086, 0.11);
  frame.box(timber, 0, 2.71, 6.47, 7.34, 0.48, 2.37);
  frame.box(snow, 0, 3.08, 6.46, 7.48, 0.34, 2.52, 0, 0, 0.12);
  sign(parent, "P O W D E R    L O D G E", "#49251b", 4.52, 0.44, 0, 2.65, 7.74);
  for (let i = -15; i <= 15; i++) {
    const y = 2.3 + 0.115 * Math.cos(i * 0.42);
    frame.box(trim, i * 0.218, y + 0.08, 7.28, 0.222, 0.02, 0.02);
    lights.oval(0xffde80, i * 0.218, y, 7.28, 0.043, 0.064, 0.043);
  }
  const bar = new T.PointLight(0xffb460, 3.4, 4);
  bar.position.set(0, 1.9, 7.43); parent.add(bar);
  const select = vessels(parent);
  const [fx, fz] = PIT;
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8;
    frame.box(stone[i % 4], fx + Math.sin(a) * 0.92, 0.26, fz + Math.cos(a) * 0.92, 0.353, 0.47, 0.33, 0, a);
  }
  frame.post(trim, fx, 0.27, fz, 0.91, 0.2);
  for (let i = 0; i < 4; i++) frame.post(timber, fx, 0.44 + i * 0.057, fz, 0.107, 1.46, 1.48, i * 0.8);
  const fire = flames(parent, fx, 0.74, fz, 1.55);
  for (const [x, z, yaw] of BENCHES) {
    const bench = group(parent, x, 0, z); bench.rotation.y = yaw;
    const wood = batch(bench, "Timber bench");
    for (const side of [-1, 1]) {
      wood.post(timber, side * 0.92, 0.23, 0, 0.19, 0.53);
      wood.box(oak, 0, 0.52, side * 0.158, 2.54, 0.13, 0.3);
      wood.box(timber, side * 0.94, 0.78, -0.27, 0.12, 0.63, 0.11);
    }
    wood.box(oak, 0, 1.02, -0.26, 2.54, 0.26, 0.1);
    wood.box(snow, 0, 1.18, -0.26, 2.57, 0.08, 0.13);
    wood.finish();
  }
  const [px, pz] = POST;
  frame.post(timber, px, 1.67, pz, 0.126, 3.6);
  for (const [i, label] of ["LODGE   ↖", "←   CHAIRLIFT", "←   TERRAIN PARK"].entries()) {
    const y = 3.06 - i * 0.49;
    frame.box(oak, px, y, pz + 0.12, 2.68, 0.466, 0.14);
    sign(parent, label, ["#702f17", "#094966", "#ae341c"][i], 2.55, 0.398, px, y, pz + 0.2);
  }
  frame.box(snow, px, 3.33, pz + 0.1, 2.76, 0.13, 0.28);
  frame.finish(); lights.finish();
  return (time, index, close) => {
    hearth(time); fire(time); select(index, close);
    bar.position.x = glassX(index);
  };
}
