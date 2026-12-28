// A calm camera. It stays above and behind, looks where you are going, and
// keeps the horizon in frame. At the bottom it turns to show you your line.
import * as THREE from 'three';
import { clamp, damp, ease, mix } from './math.js';
import { fallLine } from './mountain.js';
import { surface } from './terrain.js';

const DEG = Math.PI / 180;
const near = (a, b) => b + Math.atan2(Math.sin(a - b), Math.cos(a - b));

export function chase(camera) {
  const eye = new THREE.Vector3(), at = new THREE.Vector3(), forward = new THREE.Vector3(0, 0, -1);
  const pose = {}, want = {};
  let yaw = 0, slope = .3, lag = 0, lift = 0, shake = 0, reveal = 0, intro = 0, first = true, roll = 0;

  function choose(r, dt) {
    const tall = camera.aspect < .8, wide = clamp((camera.aspect - .8) / .8);
    const fast = ease(6, 23, r.speed);
    const heading = r.speed > 2 ? Math.atan2(r.vx, -r.vz) : 0, run = Math.atan(fallLine(r.d + 16));
    yaw += (mix(run, near(heading, run), .42) - yaw) * damp(3.1, dt);
    const ahead = Math.max(2, 13);
    const fx = Math.sin(yaw), fz = -Math.cos(yaw);
    const tilt = (surface(r.x - fx * 5, r.z - fz * 5) - surface(r.x + fx * ahead, r.z + fz * ahead)) / (ahead + 5);
    slope += (tilt - slope) * damp(1.9, dt);
    lift += (clamp(r.y - surface(r.x, r.z), 0, 7) - lift) * damp(5, dt);
    lag += (r.edge * (tall ? .5 : 1.25) - lag) * damp(2.4, dt);
    roll += (r.edge * fast - roll) * damp(3.4, dt);
    const angle = Math.atan(slope);
    // Down the hill
    want.yaw = yaw;
    want.dist = (tall ? 8.6 : 7.7) + 1 * fast + lift * .5;
    want.high = (tall ? 4.1 : 3.4) + want.dist * slope - lift * .28;
    want.side = -lag;
    want.pitch = (tall ? 11 : 7.6) * DEG + angle * .62 - lift * .012;
    want.fov = (tall ? 68 : 56) + 9 * fast + lift * .8;
    want.roll = -roll * .055;
    if (intro < 1) {
      // Opening view: beside them on the ridge, with the whole valley ahead.
      const t = 1 - ease(0, 1, intro);
      const title = tall
        ? { yaw: .1, dist: 6.8, high: 2.1, side: .1, pitch: 3.2 * DEG, fov: 62, roll: 0 }
        : { yaw: -.085, dist: 6.4, high: 1.75, side: mix(-.2, -1.75, wide), pitch: -.6 * DEG, fov: 46, roll: 0 };
      for (const k in title) want[k] = mix(want[k], title[k], t);
    }
    if (reveal > 0) {
      const t = ease(0, 1, reveal), base = near(Math.PI, yaw) ;
      const back = tall
        ? { yaw: base - .1, dist: 11.5, high: 6.8, side: .2, pitch: 13 * DEG, fov: 64, roll: 0 }
        : { yaw: base - .13, dist: 10.4, high: 5.3, side: -2.7 * wide, pitch: 5 * DEG, fov: 50, roll: 0 };
      for (const k in back) want[k] = mix(want[k], back[k], t);
    }
  }

  return {
    forward,
    reset() { yaw = slope = lag = lift = shake = reveal = intro = roll = 0; slope = .3; first = true; },
    skip() { intro = 1; first = true; },
    knock(amount) { shake = Math.max(shake, amount); },
    frame(r, dt, time) {
      if (r.phase !== 'ready') intro = Math.min(1, intro + dt / 2.6);
      if (r.phase === 'done' || r.phase === 'home' && r.stopTime > 2.2) reveal = Math.min(1, reveal + dt / 4.4);
      choose(r, first ? 10 : dt);
      Object.assign(pose, want);
      first = false;
      const drift = r.phase === 'ready' || r.phase === 'done' ? 1 : 0;
      const a = pose.yaw + drift * Math.sin(time * .16) * .035;
      forward.set(Math.sin(a), 0, -Math.cos(a));
      eye.set(r.x - forward.x * pose.dist - forward.z * pose.side, r.y + pose.high + drift * Math.sin(time * .23) * .07, r.z - forward.z * pose.dist + forward.x * pose.side);
      const floor = Math.max(surface(eye.x, eye.z), surface(eye.x + forward.x * 2, eye.z + forward.z * 2));
      eye.y = Math.max(eye.y, floor + 1.15);
      shake *= Math.exp(-7 * dt);
      eye.y += Math.sin(time * 47) * shake * .12;
      camera.position.copy(eye);
      at.set(eye.x + forward.x, eye.y - Math.tan(pose.pitch), eye.z + forward.z);
      camera.up.set(0, 1, 0);
      camera.lookAt(at);
      camera.rotateZ(pose.roll);
      if (camera.fov !== pose.fov) { camera.fov = pose.fov; camera.updateProjectionMatrix(); }
      camera.updateMatrixWorld();
      return forward;
    }
  };
}
