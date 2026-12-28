// Sky, sun, Mount Yotei and ridge after ridge of mist. The far world travels
// with the camera, so it stays as big and still as a real horizon.
import * as THREE from 'three';
import { light, material } from './light.js';
import { TAU, clamp, ease, mix, noise } from './math.js';

const DEG = Math.PI / 180;

function grid(cols, rows, at) {
  const position = [], normal = [], extra = [], index = [], p = [], e = new THREE.Vector3(), f = new THREE.Vector3();
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) p.push(at(i / cols, j / rows));
  const get = (i, j) => p[clamp(j, 0, rows) * (cols + 1) + clamp(i, 0, cols)];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    const l = get(i - 1, j), r = get(i + 1, j), b = get(i, j - 1), t = get(i, j + 1), k = get(i, j);
    e.set(r[0] - l[0], r[1] - l[1], r[2] - l[2]); f.set(t[0] - b[0], t[1] - b[1], t[2] - b[2]);
    e.cross(f).normalize();
    if (e.y < 0) e.negate();
    position.push(k[0], k[1], k[2]); normal.push(e.x, e.y, e.z); extra.push(k[3]);
    if (i < cols && j < rows) { const a = j * (cols + 1) + i; index.push(a, a + 1, a + cols + 1, a + 1, a + cols + 2, a + cols + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('high', new THREE.Float32BufferAttribute(extra, 1));
  g.setIndex(index);
  return g;
}

function yotei() {
  const azimuth = 7 * DEG, away = 5200, wide = 3100, tall = 1330, cx = Math.sin(azimuth) * away, cz = -Math.cos(azimuth) * away;
  // Only the face you can ever see, from ridge to ridge.
  return grid(118, 28, (i, j) => {
    const a = i * 3.7 - .28, r = j ** 1.25, rim = .052;
    // Radial gullies that branch and deepen on the way down, as snow and time leave them.
    const wander = 2.4 * noise(Math.cos(a) * 3 + 5, Math.sin(a) * 3 + 5) + 1.1 * noise(Math.cos(a) * 7, r * 5 + Math.sin(a) * 7);
    const gully = Math.abs(Math.sin(a * 8 + wander)) * .5 + Math.abs(Math.sin(a * 19 + wander * 2.6)) * .32 * ease(.12, .3, r) + Math.abs(Math.sin(a * 41 + wander * 5)) * .2 * ease(.26, .5, r);
    let h = (1 - clamp((r - rim) / (1 - rim))) ** 2.1;
    h -= .062 * (1 - gully) * ease(.04, .26, r) * (1 - ease(.55, 1, r));
    h += .012 * Math.sin(a * 3 + 1) * (1 - ease(.02, .2, r)) - .03 * (1 - ease(0, rim, r));
    const w = wide * r * (1 + .05 * (noise(Math.cos(a) * 2 + 9, Math.sin(a) * 2) - .5));
    return [cx + Math.cos(a) * w, h * tall, cz + Math.sin(a) * w, h];
  });
}

// A jagged range seen side-on, with spurs running down towards you.
function range(from, to, away, base, amp, seed, cols, wood = 0) {
  return grid(cols, wood > .1 ? 2 : 5, (i, j) => {
    const a = mix(from, to, i) * DEG, k = i * (to - from) / (wood > .1 ? 15 : 9);
    // Lower across the middle, so nothing competes with Yotei.
    const open = wood ? 1 : mix(.25, 1, clamp(Math.abs(mix(from, to, i) - 7) / 38));
    const peak = base - (away < 5000 ? 5.5 * (1 - open) : 0) + wood * noise(i * cols * .8, seed) + amp * open * (.62 * (1 - Math.abs(2 * noise(k + seed, seed) - 1)) + .28 * noise(k * 2.7, seed + 4) + .1 * noise(k * 7.1, seed + 8));
    const spur = (noise(k * 3.4 + 20, seed + j * .7) - .5) * .5 * j * (1 - j);
    const h = peak * (1 - j) ** 1.35, r = away * (1 - .34 * j - spur * .12), b = a + spur * .03;
    return [Math.sin(b) * r, h * away * .01 - away * .09 * j, -Math.cos(b) * r, 1 - j];
  });
}

export function sky(scene) {
  const far = new THREE.Group();
  scene.add(far);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(9000, 48, 32), material(`
    varying vec3 vDir;
    void main() { vDir = position; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }`, `
    varying vec3 vDir;
    void main() {
      vec3 dir = normalize(vDir);
      vec3 c = skyColour(dir);
      float h = dir.y, s = dot(dir, uDisc);
      // Long, flat evening cloud, drawn with the side of the brush.
      float az = atan(dir.z, -dir.x) / 6.2831853;
      vec2 q = vec2(az * 3. + uTime * .0007, h * 1.9);
      float n = textureLod(uNoise, q, 0.).r * .62 + textureLod(uNoise, q * vec2(3., 2.3) + .31, 0.).r * .38;
      float band = smoothstep(.5, .72, n) * smoothstep(.035, .12, h) * smoothstep(.55, .2, h);
      float under = smoothstep(.5, .72, textureLod(uNoise, q + vec2(0., .045), 0.).r * .62 + n * .38);
      vec3 cloud = mix(uCloud, mix(uMid, uHaze, .6), under * .55) + uWarm * .22 * pow(max(0., s), 6.);
      c = mix(c, cloud, band * .82);
      // Stars arrive with the dusk.
      vec2 cell = vec2(az * 420., h * 120.);
      vec4 st = texture2D(uNoise, (floor(cell) + .5) / 256.);
      float star = step(.972, st.a) * smoothstep(.12 + .2 * st.b, .0, length(fract(cell) - .5)) * (.35 + .9 * st.b) * (.6 + .4 * sin(uTime * (1. + st.b * 2.) + st.b * 40.));
      c += star * smoothstep(.45, 1., uDusk) * smoothstep(.1, .4, h) * (1. - band);
      float up = 1. - smoothstep(.5, .85, uDusk);
      c += (uWarm * 1.2) * exp((s - 1.) * 900.) * .55 * up;
      vec3 disc = mix(vec3(1., .992, .94), vec3(1., .9, .68), smoothstep(.1, .5, uDusk));
      gl_FragColor = mix(finish(c), vec4(disc, 1.), smoothstep(.99945, .9997, s) * up);
    }`, { side: THREE.BackSide, depthWrite: false }));
  // Drawn last of the solid things, so only open sky pays for its shader.
  dome.renderOrder = 9;
  far.add(dome);

  const rock = (mist, snowline, blue) => material(`
    attribute float high;
    varying vec3 vPoint, vNormal; varying float vHigh;
    void main() {
      vec4 p = modelMatrix * vec4(position, 1.);
      vPoint = p.xyz; vNormal = normal; vHigh = high;
      gl_Position = projectionMatrix * viewMatrix * p;
    }`, `
    varying vec3 vPoint, vNormal; varying float vHigh;
    void main() {
      vec3 n = normalize(vNormal), dir = normalize(vPoint - cameraPosition);
      float grain = texture2D(uNoise, vPoint.xz * .00042).g - .5;
      n = normalize(n + vec3(grain, 0., -grain) * .35);
      float sun = dot(n, normalize(vec3(uSun.x, uSun.y * .7, uSun.z * .4)));
      vec3 c = snowTone(max(0., sun * .95 + .06), .8);
      // Forest skirts below the snowline.
      float wood = smoothstep(${snowline.toFixed(2)} + .1, ${snowline.toFixed(2)} - .06, vHigh + grain * .3);
      c = mix(c, mix(uDeep, uFar, .45) * (.8 + .5 * max(0., sun)), wood * .62);
      vec3 fog = mix(uHaze, uWarm, .6 * pow(max(0., dot(dir, uDisc)), 5.));
      c = mix(c, uFar, ${blue.toFixed(2)});
      c = mix(fog, c, smoothstep(${(-mist * .25).toFixed(2)}, ${mist.toFixed(2)}, vHigh));
      // Mist pools on the valley floor, so nothing ever meets it in a hard line.
      c = mix(fog, c, smoothstep(20., 230., vPoint.y - uFloor + grain * 160.));
      gl_FragColor = finish(c);
    }`);
  const add = (geometry, mat, order) => { const m = new THREE.Mesh(geometry, mat); m.renderOrder = order; m.frustumCulled = false; mat.side = THREE.DoubleSide; far.add(m); return m; };
  const cone = add(yotei(), rock(.4, .2, .16), 7);
  add(range(-95, 100, 5600, 2.2, 8.5, 3, 150), rock(.75, .3, .42), 8);
  add(range(-95, 100, 3300, -.6, 5, 21, 150), rock(.85, .62, .24), 6);
  // The near foothills are all forest: a dark, tree-toothed edge dissolving into mist.
  add(range(-95, 100, 1900, -5.6, 4.6, 33, 640, .3), material(`
    attribute float high; varying vec3 vPoint; varying float vHigh;
    void main() { vec4 p = modelMatrix * vec4(position, 1.); vPoint = p.xyz; vHigh = high; gl_Position = projectionMatrix * viewMatrix * p; }`, `
    varying vec3 vPoint; varying float vHigh;
    void main() {
      vec3 dir = normalize(vPoint - cameraPosition);
      float n = texture2D(uNoise, vec2(atan(dir.x, -dir.z) * 2.1, vHigh * .5)).r;
      vec3 fog = mix(uHaze, uWarm, .6 * pow(max(0., dot(dir, uDisc)), 5.));
      gl_FragColor = finish(mix(fog, mix(uFar, uDeep, .28), smoothstep(.3, 1.05, vHigh + (n - .5) * .5) * .8));
    }`), 5);
  // Behind you: the mountain you came down.
  add(range(105, 255, 3600, 16, 17, 47, 120, .01), rock(.6, .3, .2), 8);

  // The valley floor, fields and woods under the evening mist, rising to meet you.
  const valley = add(new THREE.CircleGeometry(9000, 48).rotateX(-Math.PI / 2), material(`
    varying vec3 vPoint;
    void main() { vec4 p = modelMatrix * vec4(position, 1.); vPoint = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`, `
    varying vec3 vPoint;
    void main() {
      vec3 v = vPoint - cameraPosition;
      float dist = length(v), wood = texture2D(uNoise, vPoint.xz * .00031).r, field = texture2D(uNoise, vPoint.xz * vec2(.0011, .0019)).g;
      vec3 c = mix(uHalf, uLit, field * .8);
      c = mix(c, mix(uDeep, uFar, .35), smoothstep(.47, .53, wood + (field - .5) * .3) * .85);
      vec3 fog = mix(uHaze, uWarm, .6 * pow(max(0., dot(v / dist, uDisc)), 5.));
      float drift = texture2D(uNoise, vPoint.xz * .00017 + uTime * .0004).r;
      gl_FragColor = finish(mix(c, fog, smoothstep(300., 4300., dist + (drift - .5) * 3800.)));
    }`), 5);
  return {
    follow(camera, progress) {
      far.position.set(camera.position.x, camera.position.y, camera.position.z);
      cone.position.y = mix(-150, -40, progress);
      valley.position.y = mix(-660, -70, progress);
      light.uFloor.value = camera.position.y + valley.position.y;
    }
  };
}
