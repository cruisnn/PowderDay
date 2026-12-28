import * as THREE from 'three';
import { grade, heading, position } from './course.js';
import { finish } from './atmosphere.js';

const vec = (x, y, z) => new THREE.Vector3(x, y, z);
export function athlete(scene, model, ghost = false) {
  const pivot = new THREE.Group(), body = model.clone(), paint = finish({ ghost });
  scene.add(pivot);
  pivot.add(body);
  const joints = {};
  body.traverse(obj => {
    if (!obj.isMesh) return;
    obj.material = paint;
    obj.renderOrder = 3;
    joints[obj.name] = obj;
    obj.castShadow = obj.receiveShadow = !ghost;
  });
  const { Torso, Head, Pack } = joints;
  const limbs = [-1, 1].map(d => {
    const find = name => joints[name + (d === 1 ? 'R' : 'L')];
    const leg = find('Leg'), knee = find('Knee');
    const carried = find('Deck').clone();
    carried.position.set(d*.098, .032, .139);
    carried.rotation.set(Math.PI/2, 0, -.14, 'ZXY');
    Pack.add(carried);
    return { d, leg, knee, deck: find('Deck'), ski: find('Ski'), arm: find('Arm'), pole: find('Pole'),
      femur: knee.position.clone(), tibia: vec(0, -.329, .148) };
  });

  function pose(s, x, r, steer, hike = false) {
    pivot.visible = true;
    Pack.visible = hike;
    const cadence = hike ? Math.sin(r.climb * 97) : 0;
    pivot.position.fromArray(position(s, x, r.alpine || hike));
    pivot.rotation.set(-Math.atan(grade(s, r.alpine || hike)), -heading(s), 0, 'YXZ');
    const grab = ghost ? 0 : r.grab * Math.min(1, r.height * 1.35);
    const air = ghost ? 0 : r.air;
    const lean = steer * .59;
    const crouch = ghost ? .08 : .14 * r.tuck * (1 - grab) + .117 * r.charge + .116 * r.landing + grab * .126;
    // Lift along world up. Roll around the hips so a grab cannot swing the
    // torso a metre out of the camera's orbit or into the uphill face.
    if (!ghost) pivot.position.y += r.height;
    body.rotation.set(grab * .22, hike ? Math.PI : -steer * .54 - (ghost ? 0 : r.spin * Math.PI / 180),
      -grab * 1.03, 'YXZ');
    body.position.set(0, -.81, 0).applyQuaternion(body.quaternion);
    body.position.y += .81;
    Torso.position.set(lean * .76, .925 - crouch - .171 * Math.abs(steer) + .035 * Math.abs(cadence), .115 + crouch * .47);
    Torso.rotation.set(-crouch * 2.99 - (hike ? .54 : .042), steer * .32, -lean * .68 - grab * .53);
    Head.rotation.set(crouch * 2.71, -steer * .31, lean * .36);
    for (const { d, leg, knee, deck, ski, arm, pole, femur, tibia } of limbs) {
      deck.visible = !hike;
      ski.position.z = d * (.104 * steer + cadence * .23) - .18 * grab;
      ski.position.y = (hike ? -.041 : .044) + .13 * Math.max(0, d * cadence) + (.355 + .089 * d) * grab;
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
      // Keep pole grips at the palms and point the shafts outside the hips
      // independently of the shoulder roll, including deep tucks.
      const shaft = vec(d*.196,-.88,.792).normalize();
      const direction = air ? vec(d*.96, -.31, .48)
        : vec(d*.26, -.77+.34*Math.abs(steer), .84-cadence*d*.66);
      direction.applyQuaternion(Torso.quaternion.clone().invert()).applyQuaternion(arm.quaternion.clone().invert());
      pole.quaternion.setFromUnitVectors(shaft,direction.normalize());
    }
    if (!air) pivot.position.y += .012;
  }
  return { pose, hide: () => { pivot.visible = false; } };
}
