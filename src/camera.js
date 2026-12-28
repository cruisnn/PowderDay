import * as THREE from 'three';
import { clamp, ease, grade, heading, mix, position } from './course.js';

export function chase(camera, ground) {
  const centre = new THREE.Vector3(), delta = new THREE.Vector3();
  const saved = new THREE.Quaternion();
  let angle = 0, tilt = 0, focus = 0, returning = 0;
  let frozen = false;
  function drag(dx, dy) {
    angle -= dx * Math.PI * 2 / innerWidth;
    tilt = clamp(tilt + dy * 2.4 / innerHeight, -1.1, 1.15);
    focus = Math.min(1,focus + (Math.abs(dx)+Math.abs(dy))/90);
  }
  function toggle() {
    frozen = !frozen;
    if (!frozen) {
      angle = Math.atan2(Math.sin(angle),Math.cos(angle));
      returning = .48;
    } else returning = 0;
  }
  function reset() { angle = tilt = focus = returning = 0; frozen = false; }

  function frame(s, r, follow, dt) {
    const alpine = r.alpine || r.phase === 'hike', x = r.x;
    const portrait = camera.aspect < .86;
    const fast = ease(2,29,r.v), lift = ease(.05,4,r.height);
    const plaza = ease(1084,1096,s), finish = ease(1060,1091,s);
    const pan = portrait ? ease(1086,1095,s) : 0;
    const distance = (portrait ? 6.14 : 5.93) + .4*fast + 6*plaza + .94*lift;
    const a = heading(s), pitch = Math.atan(grade(s,alpine));
    const side = follow*1.04 + 4*pan + lift*.54;
    centre.fromArray(position(s,x,alpine));
    camera.position.copy(centre);
    camera.position.x -= Math.sin(a)*distance + Math.cos(a)*side;
    camera.position.z += Math.cos(a)*distance - Math.sin(a)*side;
    camera.position.y += 2.36 + distance*Math.tan(pitch) + r.height*.64 + .63*finish + plaza - .18*r.landing;
    const look = .118 + .044*fast + .03*finish - .058*plaza;
    camera.rotation.set(-pitch-look + .083*lift, -a-follow*.147-finish*.085-pan*.23-.077*lift,
      -.094*follow-.038*lift, 'YXZ');
    camera.fov = (portrait ? 60 : 52) + 9.2*fast + 2.4*r.boost + 3*lift + 4*plaza + 18*pan;
    centre.y += r.height+.91;

    if (r.phase === 'hike') {
      // Follow the bootpack uphill with the strapped skis facing the lens.
      const orbit = 2.45 + .62*ease(0,1,r.climb);
      camera.position.copy(centre).addScaledVector(delta.set(Math.sin(orbit),.045,Math.cos(orbit)),portrait ? 5.3 : 4.65);
      camera.lookAt(centre);
    }
    if (!frozen && returning>0) {
      const t = ease(0,.48,Math.max(0,returning-dt))/ease(0,.48,returning);
      angle *= t;
      tilt *= t;
      focus *= t;
      returning = Math.max(0,returning-dt);
    }
    if (focus>0) {
      delta.subVectors(camera.position,centre);
      const yaw = Math.atan2(delta.x,delta.z)+angle;
      const elevation = clamp(Math.atan2(delta.y, Math.hypot(delta.x,delta.z))+tilt,-.7,1.43);
      const radius = mix(delta.length(), (portrait ? 4.65 : 3.92) + .58*r.grab, focus);
      delta.setFromSphericalCoords(radius,Math.PI/2-elevation,yaw);
      camera.position.copy(centre).add(delta);
      camera.position.y = Math.max(camera.position.y,ground(camera.position.x,camera.position.z,alpine)+.33);
      saved.copy(camera.quaternion);
      camera.lookAt(centre);
      camera.quaternion.slerp(saved,1-focus);
      camera.fov = mix(camera.fov,portrait ? 56 : 46,focus);
    }
    camera.updateProjectionMatrix();
    return centre;
  }
  return { frame, reset, drag, toggle, get frozen() { return frozen; }, get angle() { return angle; } };
}
