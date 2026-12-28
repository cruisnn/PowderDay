// Company on the way down: red-crowned cranes, a fox in the birches, and a
// Hokkaido dog who has been waiting at the bottom all afternoon.
import * as THREE from 'three';
import { material } from './light.js';
import { clamp, damp, ease, mix } from './math.js';
import { FINISH, centre, line } from './mountain.js';
import { Shape, hue } from './shape.js';
import { surface } from './terrain.js';

const WHITE = [...hue('#ffffff'), 0], INK = [...hue('#1c2230'), 0], CROWN = [...hue('#e02e2a'), 0];

function coat() {
  // tint.a carries how far a wing point sits from the shoulder.
  return material(`
    attribute vec4 tint; uniform float uFlap;
    varying vec3 vNormal, vPoint; varying vec3 vTint;
    void main() {
      vec3 p = position; float w = tint.a;
      p.y += abs(w) * abs(w) * uFlap * .42 + abs(w) * uFlap * .3; p.x -= sign(w) * abs(uFlap) * abs(w) * .12;
      vec4 q = modelMatrix * vec4(p, 1.);
      vPoint = q.xyz; vTint = tint.rgb;
      vNormal = mat3(modelMatrix) * normalize(normal + vec3(-w * uFlap * .5, 0., 0.));
      gl_Position = projectionMatrix * viewMatrix * q;
    }`, `
    varying vec3 vNormal, vPoint; varying vec3 vTint;
    void main() {
      vec3 n = normalize(vNormal);
      if (!gl_FrontFacing) n = -n;
      vec3 c = paint(vTint, n, 1., .5) + vTint * uHalf * .22;
      gl_FragColor = finish(air(c, vPoint, 210., 520.));
    }`, { side: THREE.DoubleSide, uniforms: { uFlap: { value: 0 } } });
}

function crane() {
  const s = new Shape();
  s.tube([[0, 0, .42], [0, .03, .1], [0, .02, -.25], [0, .04, -.5], [0, .09, -.98]], [.02, .13, .13, .06, .028], 7, i => i > 3 ? INK : WHITE);
  s.ball(0, .1, -1.05, .045, .045, .07, 6, 5, (x, y) => y > .35 ? CROWN : WHITE);
  s.tube([[0, .095, -1.1], [0, .085, -1.3]], [.02, .003], 4, [...hue('#7c7a55'), 0]);
  for (const q of [-.035, .035]) s.tube([[q, -.03, .35], [q, -.05, 1.05]], [.014, .008], 3, INK);
  for (const q of [-1, 1]) for (let i = 0; i < 5; i++) {
    const a = i / 5, b = (i + 1) / 5, x0 = q * (.08 + 1.32 * a), x1 = q * (.08 + 1.32 * b);
    const f = t => -.2 - .16 * Math.sin(t * 2.4) + .24 * t * t, k = t => .26 - .02 * t + .1 * Math.sin(t * 3);
    const ids = [[x0, f(a), a, WHITE], [x1, f(b), b, WHITE], [x1, mix(f(b), k(b), .62), b, WHITE], [x0, mix(f(a), k(a), .62), a, WHITE], [x1, mix(f(b), k(b), .62), b, a > .7 ? WHITE : INK], [x0, mix(f(a), k(a), .62), a, a > .7 ? WHITE : INK], [x1, k(b), b, a > .5 ? WHITE : INK], [x0, k(a), a, a > .5 ? WHITE : INK]]
      .map(([x, z, t, c]) => s.point(x, .06, z, 0, 1, 0, [c[0], c[1], c[2], q * t]));
    s.face(ids[0], ids[1], ids[2], ids[0], ids[2], ids[3], ids[5], ids[4], ids[6], ids[5], ids[6], ids[7]);
  }
  return s.geometry();
}

// One four-legged friend, two coats.
function animal(fox) {
  const s = new Shape(), A = fox ? [...hue('#d9682b'), 0] : [...hue('#fff3df'), 0], B = fox ? WHITE : [...hue('#ffffff'), 0], C = fox ? INK : [...hue('#f3d9b4'), 0];
  s.tube([[0, .37, .3], [0, .39, .12], [0, .39, -.12], [0, .43, -.3], [0, .5, -.4]], [.075, .125, .125, .12, .07], 9, i => i > 3 ? A : A);
  s.ball(0, .36, -.24, .1, .13, .12, 8, 6, B);
  s.ball(0, .58, -.45, .122, .108, .12, 10, 7, A);
  s.tube([[0, .555, -.52], [0, .54, -.645]], [.07, .032], 8, B);
  s.ball(0, .56, -.655, .022, .018, .016, 6, 5, INK);
  if (!fox) s.ball(0, .46, -.35, .115, .035, .1, 9, 5, CROWN);
  for (const q of [-1, 1]) {
    s.poly([[q * .11, .64, -.43], [q * .03, .67, -.46], [q * .085, .8, -.43]], fox ? INK : A).poly([[q * .03, .67, -.43], [q * .11, .64, -.4], [q * .085, .8, -.415]], C);
    s.ball(q * .052, .6, -.553, .015, .018, .01, 6, 5, INK);
    for (const z of [-.27, .24]) s.tube([[q * .07, .34, z], [q * .072, .17, z + (z > 0 ? .03 : 0)], [q * .07, 0, z]], [.05, .034, .03], 6, i => i ? (fox ? INK : A) : A);
  }
  if (fox) s.tube([[0, .38, .3], [0, .4, .5], [0, .44, .72], [0, .5, .9]], [.04, .09, .1, .015], 8, i => i > 1 ? B : A);
  else s.tube([[0, .42, .3], [0, .58, .4], [0, .68, .3], [0, .6, .2]], [.04, .075, .07, .02], 8, i => i > 1 ? B : A);
  return s.geometry();
}

export function life(scene) {
  const cg = crane(), flock = Array.from({ length: 3 }, (_, i) => {
    const m = new THREE.Mesh(cg, coat());
    m.frustumCulled = false;
    m.scale.setScalar(1.25 - i * .08);
    scene.add(m);
    return { m, side: [0, 2.7, -2.5][i], back: [0, 3.4, 4.1][i], x: 0, bank: 0, phase: i * 1.9 };
  });
  const fox = new THREE.Mesh(animal(true), coat()), dog = new THREE.Mesh(animal(false), coat());
  fox.scale.setScalar(1.25); dog.scale.setScalar(1.3);
  scene.add(fox, dog);
  const FOX = 742, foxU = line(FOX) - 12;
  let gap = 60, high = 12, seen = 0, foxRun = 0, near = 0;
  return {
    fox, dog,
    reset() { gap = 60; seen = foxRun = near = 0; },
    update(r, dt, time) {
      // The cranes fly the best line down the hill. Follow them if you like.
      const show = r.phase === 'run' && r.d > 40 && r.d < 1960;
      seen += ((show ? 1 : 0) - seen) * damp(.8, dt);
      gap += ((r.d > 1130 ? 40 : 31) + 8 * Math.sin(time * .11) - gap) * damp(.5, dt);
      high += ((r.d > 560 && r.d < 1130 ? 15.5 : 8.6) - high) * damp(.4, dt);
      flock.forEach((b, i) => {
        const d = r.d + gap - b.back, x = centre(d) + line(d) * .8 + b.side + .4 * Math.sin(time * .7 + b.phase);
        if (dt > .5) b.x = x;
        const slide = (x - b.x) / Math.max(dt, .001); b.x += (x - b.x) * damp(2.4, dt);
        const y = surface(centre(d), -d) + high + (1 - seen) * 26 + .5 * Math.sin(time * .9 + b.phase);
        const glide = ease(.1, .6, Math.sin(time * .33 + b.phase * .6));
        b.m.material.uniforms.uFlap.value = mix(Math.sin(time * 5.6 + b.phase) * .95, .16, glide);
        b.bank += (clamp(-slide * .05, -.5, .5) - b.bank) * damp(2, dt);
        b.m.position.set(b.x, y, -d);
        b.m.rotation.set(-.1, Math.atan2(-(centre(d + 5) - centre(d)), 5), b.bank);
        b.m.visible = seen > .02;
      });
      // The fox watches you come, then bounds along beside you.
      const close = r.d > FOX - 42 && r.d < FOX + 260;
      if (close && r.phase === 'run') foxRun += Math.min(13.5, 4 + foxRun * .4) * dt * ease(-42, -14, r.d - FOX);
      const fd = FOX + foxRun, fx = centre(fd) + foxU - foxRun * .11, hop = foxRun > .4 && foxRun < 190 ? Math.abs(Math.sin(foxRun * .62)) : 0;
      fox.visible = Math.abs(r.d - fd) < 160 && foxRun < 190;
      fox.position.set(fx, surface(fx, -fd) + hop * .55 - .05, -fd);
      fox.rotation.set(foxRun > .4 ? Math.cos(foxRun * .62) * .38 * Math.sign(Math.sin(foxRun * .62)) : 0, foxRun > .4 ? .1 : -1.9, 0, 'YXZ');
      fox.material.uniforms.uFlap.value = 0;
      // And someone is very pleased you are home.
      dog.visible = r.d > 1900;
      const home = r.phase === 'home' || r.phase === 'done';
      near += ((home ? ease(.4, 3.4, r.stopTime + (r.phase === 'done' ? 9 : 0)) : 0) - near) * damp(1.5, dt);
      const sx = centre(FINISH) + 9, sz = -FINISH - 40, tx = r.x + 1.75, tz = r.z - .9, dx = mix(sx, tx, near), dz = mix(sz, tz, near);
      const run = near > .02 && near < .97 ? 1 : 0, bounce = run ? Math.abs(Math.sin(time * 9)) * .3 : home ? Math.abs(Math.sin(time * 5)) * .045 : 0;
      dog.position.set(dx, surface(dx, dz) + bounce, dz);
      dog.rotation.set(run ? Math.cos(time * 9) * .22 : 0, Math.atan2(-(r.x - dx), -(r.z - dz)) + (run ? 0 : Math.sin(time * 11) * .07), 0, 'YXZ');
      dog.material.uniforms.uFlap.value = 0;
    }
  };
}
