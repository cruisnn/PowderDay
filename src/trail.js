// Twin powder tracks. They swell through the turn and thin out between, the way
// a ski presses into snow, and the whole run stays drawn on the hill behind you.
import * as THREE from 'three';
import { material } from './light.js';
import { clamp, ease } from './math.js';
import { surface } from './terrain.js';

const ROOM = 9000, GAP = .3;

export function trail(scene) {
  const P = new Float32Array(ROOM * 4 * 3), A = new Float32Array(ROOM * 4 * 4), index = new Uint32Array(ROOM * 12);
  for (let i = 0, k = 0; i < ROOM - 1; i++) for (let s = 0; s < 2; s++) {
    const a = i * 4 + s * 2, b = a + 4;
    index.set([a, a + 1, b, a + 1, b + 1, b], k); k += 6;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(P, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('press', new THREE.BufferAttribute(A, 4).setUsage(THREE.DynamicDrawUsage)); // across.x, across.z, u, depth
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  const mat = material(`
    attribute vec4 press;
    varying vec3 vPoint; varying vec2 vSide; varying float vU, vDepth;
    uniform float uPixel;
    void main() {
      vPoint = position; vSide = press.xy; vU = press.z; vDepth = press.w;
      // Far up the hill, keep the line at least a pixel or so wide.
      float dist = distance(cameraPosition, position);
      vPoint.xz += press.xy * press.z * max(0., dist * uPixel * 2.6 - .22) * step(.02, press.w);
      gl_Position = projectionMatrix * viewMatrix * vec4(vPoint, 1.);
    }`, `
    varying vec3 vPoint; varying vec2 vSide; varying float vU, vDepth;
    void main() {
      float a = abs(vU), depth = clamp(vDepth, 0., 1.);
      // Cross-section: a trough with steep walls and a soft thrown bank each side.
      float rough = texture2D(uNoise, vPoint.xz * .43).g - .5;
      float wall = smoothstep(.2, .46, a) * (1. - smoothstep(.5, .66, a)), bank = smoothstep(.55, .7, a) * (1. - smoothstep(.76, 1., a));
      vec2 side = normalize(vSide) * sign(vU);
      vec3 n = normalize(vec3(-side.x * (wall * 1.7 - bank * .9) * depth, 1., -side.y * (wall * 1.7 - bank * .9) * depth) + vec3(rough, 0., rough) * .3 * depth);
      float shadow = forestShadow(vPoint);
      shadow = (shadow < 0. ? 1. : shadow) * figureShadow(vPoint);
      // The sunny lip shades the floor of the track.
      vec2 toSun = normalize(uSun.xz);
      float across = dot(normalize(vSide), toSun), lipShade = smoothstep(-.62, .1, vU * sign(across)) * (1. - smoothstep(.42, .56, a)) * abs(across);
      float sun = dot(n, uSun) + .1;
      vec3 c = snowTone(sun * shadow * (1. - .95 * lipShade * depth), 1. - .85 * (1. - smoothstep(.1, .52, a)) * depth);
      c = mix(c, uShade, .34 * (1. - smoothstep(.34, .54, a)) * depth);
      float alpha = (1. - smoothstep(.7, 1., a + rough * .28)) * smoothstep(.02, .22, depth);
      gl_FragColor = finish(air(c, vPoint, 330., 640.));
      gl_FragColor.a = alpha;
    }`, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  scene.add(mesh);
  let count = 0, sent = 0, lx = 1e9, lz = 0, wasAir = true;

  function put(r, depth) {
    const speed = r.speed || 1, spin = r.slash * .8, fx = r.vx / speed, fz = r.vz / speed;
    const sx = -fz, sz = fx, lean = r.edge;
    for (let s = 0; s < 2; s++) {
      const q = s ? 1 : -1, outer = clamp(-lean * q), k = count * 4 + s * 2;
      const at = q * (.2 + spin * .16), half = .15 + .16 * r.load + .1 * outer * Math.abs(lean) + spin * .34;
      const press = depth * (.62 + .38 * clamp(r.load) + .1 * outer);
      const cx = r.x + sx * at - Math.sin(r.yaw) * .55, cz = r.z + sz * at + Math.cos(r.yaw) * .55;
      for (let e = 0; e < 2; e++) {
        const u = e ? 1 : -1, x = cx + sx * half * u, z = cz + sz * half * u;
        P[(k + e) * 3] = x; P[(k + e) * 3 + 1] = surface(x, z) + .028; P[(k + e) * 3 + 2] = z;
        A.set([sx, sz, u, press], (k + e) * 4);
      }
    }
  }
  return {
    get count() { return count; },
    add(r) {
      if (r.speed < .3 || count >= ROOM - 2) return;
      const far = Math.hypot(r.x - lx, r.z - lz), touching = !r.air;
      if (touching && wasAir) { put(r, 0); count++; }
      // The newest row rides under the skis until it is far enough to set.
      put(r, touching ? 1 : 0);
      if (far > GAP && (touching || !wasAir)) { count++; lx = r.x; lz = r.z; put(r, touching ? 1 : 0); }
      wasAir = r.air;
    },
    clear() { count = sent = 0; lx = 1e9; wasAir = true; geometry.setDrawRange(0, 0); },
    // Upload only the new rows. Draw only what can be in view.
    update(all) {
      const from = Math.max(0, sent - 1), rows = count + 1 - from;
      if (rows > 0) for (const name of ['position', 'press']) {
        const a = geometry.attributes[name];
        a.clearUpdateRanges();
        a.addUpdateRange(from * 4 * a.itemSize, rows * 4 * a.itemSize);
        a.needsUpdate = true;
      }
      sent = count;
      const first = all ? Math.max(0, count - 2600) : Math.max(0, count - 420);
      geometry.setDrawRange(first * 12, Math.max(0, count - first) * 12);
    }
  };
}
