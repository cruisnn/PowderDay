import * as THREE from 'three';
import { grade, heading, position } from './course.js';
import { enamel } from './world.js';

const vec = (x, y, z) => new THREE.Vector3(x, y, z);
const project = new THREE.Matrix4();
const contact = new THREE.MeshBasicMaterial({
  color: 0x6596c7, transparent: true, opacity: .7, side: THREE.DoubleSide,
  depthWrite: false, forceSinglePass: true
});

export function athlete(scene, model, ghost = false) {
  const pivot = new THREE.Group(), body = model.clone(), paint = enamel(false, ghost);
  scene.add(pivot);
  pivot.add(body);
  const shadow = new THREE.Group();
  if (!ghost) scene.add(shadow);
  const joints = {};
  body.traverse(obj => {
    if (!obj.isMesh) return;
    obj.material = paint;
    obj.renderOrder = 3;
    joints[obj.name] = obj;
    if (ghost) return;
    const silhouette = new THREE.Mesh(obj.geometry, contact);
    silhouette.matrixAutoUpdate = false;
    silhouette.renderOrder = 1;
    shadow.add(silhouette);
  });
  const { Torso, Head } = joints;
  const limbs = [-1, 1].map(d => {
    const find = name => joints[name + (d === 1 ? 'R' : 'L')];
    const leg = find('Leg'), knee = find('Knee');
    return { d, leg, knee, ski: find('Ski'), arm: find('Arm'), pole: find('Pole'),
      femur: knee.position.clone(), tibia: vec(0, -.329, .148) };
  });

  function pose(s, x, r, steer, hike = false) {
    pivot.visible = true;
    const cadence = hike ? Math.sin(r.climb * 97) : 0;
    pivot.position.fromArray(position(s, x, r.alpine || hike));
    pivot.rotation.set(-Math.atan(grade(s, r.alpine || hike)), -heading(s), 0, 'YXZ');
    const grab = ghost ? 0 : r.grab * Math.min(1, r.height * 1.35);
    const air = ghost ? 0 : r.air;
    const lean = steer * .43;
    const crouch = ghost ? .08 : .14 * r.tuck * (1 - grab) + .117 * r.charge + .116 * r.landing + grab * .126;
    body.position.y = ghost ? 0 : r.height;
    body.rotation.set(grab * .22, hike ? Math.PI : -steer * .49 - (ghost ? 0 : r.spin * Math.PI / 180),
      -grab * 1.03, 'YXZ');
    Torso.position.set(lean * .79, .925 - crouch - .107 * Math.abs(steer) + .035 * Math.abs(cadence), .115 + crouch * .47);
    Torso.rotation.set(-crouch * 2.99 - (hike ? .22 : .006), steer * .25, -lean * .81 - grab * .53);
    Head.rotation.set(crouch * 2.71, -steer * .31, lean * .36);
    for (const { d, leg, knee, ski, arm, pole, femur, tibia } of limbs) {
      ski.position.z = d * (.104 * steer + cadence * .23) - .18 * grab;
      ski.position.y = .044 + .04 * Math.max(0, d * cadence) + (.355 + .089 * d) * grab;
      ski.rotation.set(air ? .124 - grab * (.56 + d * .13) : 0, d * (.008 + grab * .266), -lean);
      leg.position.copy(Torso.position);
      leg.position.x += d * .114;
      // Two-bone inverse kinematics keeps boots on the bindings throughout a carve.
      const delta = ski.position.clone().add(vec(0, .147, .008).applyQuaternion(ski.quaternion)).sub(leg.position);
      const len = delta.length(), axis = delta.normalize();
      const l = (femur.lengthSq() - tibia.lengthSq() + len * len) / (2 * len);
      const bend = vec(steer * .357, 0, -1);
      bend.addScaledVector(axis, -bend.dot(axis)).normalize();
      const upper = axis.clone().multiplyScalar(l).addScaledVector(bend, Math.sqrt(Math.max(0, femur.lengthSq() - l * l)));
      const lower = axis.multiplyScalar(len).sub(upper);
      leg.quaternion.setFromUnitVectors(femur.clone().normalize(), upper.normalize());
      knee.quaternion.setFromUnitVectors(tibia.clone().normalize(), lower.normalize())
        .premultiply(leg.quaternion.clone().invert());
      arm.rotation.set(.31 * d * steer + crouch * 2.5 + cadence * d * .85,
        .109 * d - steer * .21, d * (.22 * Math.abs(steer) - crouch + (air ? .7 : 0)) - grab * .87);
      if (d === 1 && grab) {
        const target = vec(0, .025, .355).applyQuaternion(ski.quaternion).add(ski.position)
          .sub(Torso.position).applyQuaternion(Torso.quaternion.clone().invert()).sub(arm.position);
        const reach = new THREE.Quaternion().setFromUnitVectors(pole.position.clone().normalize(), target.normalize());
        arm.quaternion.slerp(reach, grab);
      }
      pole.rotation.set(-.41 * d * steer - .5 * Math.abs(steer) + crouch * .17 + (air ? .68 : 0), d * -.14, 0);
    }
    if (!ghost) {
      if (!air) pivot.position.y += .021;
      shadow.position.copy(pivot.position);
      shadow.rotation.copy(pivot.rotation);
      pivot.updateMatrixWorld();
      project.set(1, 1.49, 0, 0, 0, .0004, 0, .018, 0, .63, 1, 0, 0, 0, 0, 1)
        .multiply(pivot.matrixWorld.clone().invert());
      Object.values(joints).forEach((joint, i) => {
        const part = shadow.children[i];
        part.matrix.multiplyMatrices(project, joint.matrixWorld);
        part.matrixWorldNeedsUpdate = true;
      });
    }
  }
  return { pose, hide: () => { pivot.visible = false; } };
}
