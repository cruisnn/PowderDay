import * as T from "three";
import { LODGE } from "./places.js";
import { patio, SCANNER } from "./town.js";
import { group, mesh, batch, bright, sign } from "./scenery.js";
import { lodge } from "./lodge.js";
import { crowd } from "./visitors.js";

function courtyard(parent, height) {
  const stones = batch(parent, "Plaza cobbles");
  for (let j = 0; j < 27; j++) for (let i = -12; i <= 12; i++) {
    const x = i * 0.72 + (j % 2) * 0.36, z = 7.5 + j * 0.42;
    const r = Math.sin(i * 71 + j * 136);
    if (Math.hypot(x, (z - 11) * 1.15) > 8.8 + r * 0.56) continue;
    stones.box([0x8595a2, 0xcbd6de, 0x99a5ac, 0xb4beca][(i + 16 + 3 * j) % 4],
      x, height(x, z) - 0.012 + r * 0.018, z, 0.702, 0.108, 0.404, 0, r * 0.03);
  }
  stones.finish();
}

function turnstile(scene, groundAt) {
  const { x, z, half, front, back } = SCANNER;
  const root = group(scene, x, groundAt(x, z), z, "Chairlift entrance");
  const fence = batch(root, "Corral"), bands = batch(root, "Safety stripes", true);
  const metal = 0x344451, wood = 0x995635, cream = 0xfff1d7;
  const led = bright(0xff9e24, 2);
  const arms = [-1, 1].map(side => {
    const u = side * half;
    for (const offset of [back, -4, -2, 2, 4, front]) {
      fence.post(wood, u, 0.62, offset, 0.098, 1.48);
      fence.post(cream, u, 1.36, offset, 0.105, 0.12);
    }
    for (const h of [0.55, 1.04]) {
      fence.box(wood, u, h, (front + back) / 2, 0.12, 0.16, front - back);
      bands.box(0xe73113, u, h + 0.071, (front + back) / 2, 0.14, 0.07, front - back);
    }
    fence.box(wood, u, 1.42, 0, 0.32, 3.16, 0.37);
    fence.box(metal, u, 0.86, 0, 0.51, 1.98, 0.58);
    fence.box(0x9da7b4, u, 1.28, 0.296, 0.41, 0.79, 0.05);
    fence.box(0x172430, u, 1.31, 0.33, 0.344, 0.62, 0.035);
    sign(root, "RFID", "#102336", 0.32, 0.14, u, 1.45, 0.36);
    for (let j = 0; j < 3; j++) bands.box(cream, u + (j - 1) * 0.056, 1.2, 0.361, 0.029, 0.07 + 0.053 * j, 0.01);
    mesh(root, new T.BoxGeometry(0.43, 0.17, 0.612), led, u, 1.92, 0, "Pass light");
    const hinge = group(root, u - side * 0.195, 0.98, 0, "Barrier arm");
    const arm = batch(hinge, "Swing leaf");
    arm.post(metal, 0, 0, 0, 0.108, 0.42);
    arm.box(cream, -side * 0.72, 0, 0, 1.43, 0.235, 0.12);
    for (let j = 0; j < 4; j++) arm.box(0xe43017, -side * (0.24 + j * 0.33), 0, 0, 0.148, 0.238, 0.13, side * 0.36);
    arm.finish();
    return hinge;
  });
  fence.box(wood, 0, 2.98, 0, 4.13, 0.73, 0.43);
  fence.box(cream, 0, 3.38, 0, 4.24, 0.14, 0.54);
  sign(root, "CHAIRLIFT   ↑", "#103e5d", 3.8, 0.59, 0, 2.98, 0.23);
  fence.finish(); bands.finish();
  return pass => {
    const radians = (pass?.angle || 0) * Math.PI / 180;
    arms[0].rotation.y = radians; arms[1].rotation.y = -radians;
    led.color.setHex(pass?.green ? 0x21ff65 : 0xff9e24).multiplyScalar(2.4);
  };
}

export function square({ scene, groundAt }) {
  const root = group(scene, LODGE.x, groundAt(LODGE.x, LODGE.z), LODGE.z, "Town square");
  root.rotation.y = LODGE.yaw;
  courtyard(root, (x, z) => {
    const p = patio(x, z);
    return groundAt(p.x, p.z) - root.position.y;
  });
  const windowBay = lodge(root), gate = turnstile(scene, groundAt), people = crowd(scene, groundAt);
  return {
    name: "square", people,
    update(S, E, camera, time, dt) {
      const p = camera.position;
      const distance = Math.hypot(p.x - LODGE.x, p.z - LODGE.z);
      root.visible = distance < 65;
      if (root.visible) windowBay(time, S.glass || 0, distance < 14);
      gate(S.boarding);
      people.update(S, camera, dt);
    }
  };
}
