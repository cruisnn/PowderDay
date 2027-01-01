// First-person rig. Model the sleeves, gloves and pole grips in camera
// space, with the same kit swatches and lighting as the downhill rider.
import * as THREE from "three";
import { KIT } from "../../shared/content.js";
import { clamp } from "./land.js";

const colour = Object.fromEntries(KIT.colours.map(([id, , hex]) => [id, hex]));
const frames = Object.keys(KIT.options.eyewear);

function makeHand(sign) {
  const root = new THREE.Group();
  const cloth = new THREE.MeshStandardMaterial({ roughness: 0.88 });
  const glove = new THREE.MeshStandardMaterial({ roughness: 0.63 });
  const trim = new THREE.MeshStandardMaterial({ roughness: 0.65 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x182431, roughness: 0.72 });
  const pole = new THREE.Group();
  root.add(pole);
  const mesh = (geo, mat, x, y, z, parent = root) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const pad = (mat, x, y, z, w, h, l) => {
    const m = mesh(new THREE.SphereGeometry(1, 16, 10), mat, x, y, z);
    m.scale.set(w, h, l);
    return m;
  };
  const sleeve = mesh(new THREE.CylinderGeometry(.078, .12, .42, 16, 10), cloth, .086, -.097, .22);
  sleeve.rotation.set(-1.18, 0, .42);
  const p = sleeve.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const f = 1 + .055 * Math.sin(p.getY(i) * 85 + 14 * p.getX(i));
    p.setXYZ(i, p.getX(i) * f, p.getY(i), p.getZ(i) * f);
  }
  sleeve.geometry.computeVertexNormals();
  pad(rubber, .018, -.03, .066, .078, .077, .068);
  pad(glove, 0, 0, 0, .069, .071, .096);
  pad(glove, -.049, .025, -.022, .033, .037, .072).rotation.y = -.35;
  for (let i = 0; i < 4; i++)
    pad(glove, -.012, .04 - i * .027, -.063, .057 - .003 * i, .019, .042);
  for (const [z, mat, len] of [[.067, rubber, .038], [.051, trim, .008]]) {
    mesh(new THREE.CylinderGeometry(.078, .078, len, 16), mat, .016, -.03, z).rotation.copy(sleeve.rotation);
  }
  for (let i = 0; i < 3; i++) pad(trim, -.016 + .014 * i, .069, -.003, .003, .002, .014);
  mesh(new THREE.CylinderGeometry(.019, .017, .19, 12), rubber, 0, 0, 0, pole);
  mesh(new THREE.CylinderGeometry(.023, .023, .012, 12), trim, 0, .092, 0, pole);
  mesh(new THREE.CylinderGeometry(.008, .005, 1.02, 8), trim, 0, -.606, 0, pole);
  pole.position.set(-.033, 0, -.042);
  pole.rotation.z = .25;
  root.scale.x = sign;
  return { root, pole, cloth, glove, trim, sign };
}

export function helmet(scene, uniforms, sun) {
  const root = new THREE.Group();
  root.name = "Rider gloves";
  root.visible = false;
  scene.add(root);
  const hands = [makeHand(-1), makeHand(1)];
  for (const h of hands) root.add(h.root);
  const light = new THREE.Vector3();
  let reach = 0;
  return (S, camera, dt, E) => {
    root.visible = !!S.helmet;
    uniforms.uFrame.value = 0;
    if (!S.helmet) return;
    const kit = S.kit, k = S.skier, board = kit.ride === "board";
    root.position.copy(camera.position);
    root.quaternion.copy(camera.quaternion);
    const half = Math.tan(camera.fov * Math.PI / 360) * .58;
    const spread = Math.min(.49, half * camera.aspect * .65);
    reach += ((k.grab ? 1 : 0) - reach) * (1 - Math.exp(-dt * 10));
    for (const { root: arm, pole, sign, cloth, glove, trim } of hands) {
      pole.visible = !board && kit.poles !== "none";
      cloth.color.set(colour[kit.jacket] || "#4089af");
      glove.color.set(colour[kit.gloves] || "#101b2b");
      trim.color.set(colour[kit.trim] || "#de843d");
      const turn = S.calm ? 0 : sign * k.lean;
      const balance = board ? sign * (kit.stance === "goofy" ? -1 : 1) : 0;
      const grab = reach * (k.hold === (sign < 0 ? "left" : "right") || k.alt ? 1 : .45);
      arm.position.set(sign * (spread * (1 - .32 * grab) + .035 * turn),
        -.77 * half + .065 * turn - .055 * grab + .04 * balance + .017 * (S.lens && !S.calm ? S.exhale : 0) + .07 * k.crouch,
        -.58 + .044 * turn - .026 * balance);
      arm.rotation.set(-.1 + .4 * grab, sign * (.26 + turn * .24), sign * (.14 - .52 * grab));
    }
    if (!S.lens) return;
    uniforms.uFrame.value = Math.max(0, frames.indexOf(kit.eyewear)) + 1;
    uniforms.uLens.value.set(colour[kit.lens] || "#4295d2");
    light.copy(sun).transformDirection(camera.matrixWorldInverse);
    uniforms.uGlint.value.set(light.x, light.y, S.calm ? 0 : E.sunAmt * clamp(.8 - light.z, 0, 1), S.fog);
  };
}
