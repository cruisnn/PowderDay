// The snow surface: a grid that follows the run, fine underfoot and coarse in
// the hills, with far shadows and hollows worked out once at load.
import * as THREE from 'three';
import { material, SUN } from './light.js';
import { clamp, ease } from './math.js';
import { BACK, END, BIRCH, centre, grade, height, trees } from './mountain.js';

const ROW = 2, CHUNK = 32;
const cols = [];
for (let u = -236; u <= 236;) {
  cols.push(u);
  const a = Math.abs(u + .01);
  u += a > 140 ? 19 : a > 92 ? 12 : a > 58 ? 6.5 : a > 40 ? 3.2 : 2;
}
const NX = cols.length, NZ = Math.floor((END - BACK) / ROW / CHUNK) * CHUNK + 1;
const finder = new Uint8Array(4760);
for (let i = 0, c = 0; i < finder.length; i++) {
  while (c < NX - 2 && i / 10 - 238 >= cols[c + 1]) c++;
  finder[i] = c;
}
const mid = Float32Array.from({ length: NZ }, (_, j) => centre(BACK + j * ROW));
const heights = new Float32Array(NX * NZ);
for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) heights[j * NX + i] = height(mid[j] + cols[i], -BACK - j * ROW);

// The exact height of the drawn triangles, so tracks and feet sit on the snow.
export function surface(x, z) {
  const f = clamp((-z - BACK) / ROW, 0, NZ - 1.001), j = Math.floor(f), t = f - j;
  const u = x - (mid[j] + (mid[j + 1] - mid[j]) * t);
  const i = finder[clamp(Math.floor((u + 238) * 10), 0, finder.length - 1)];
  const s = clamp((u - cols[i]) / (cols[i + 1] - cols[i])), k = j * NX + i;
  if (s + t < 1) return heights[k] * (1 - s - t) + heights[k + 1] * s + heights[k + NX] * t;
  return heights[k + NX + 1] * (s + t - 1) + heights[k + NX] * (1 - s) + heights[k + 1] * (1 - t);
}

function bake() {
  const shade = new Float32Array(NX * NZ).fill(1), reach = Math.hypot(SUN.x, SUN.z), rise = SUN.y / reach;
  const sx = SUN.x / reach, sz = SUN.z / reach;
  // Ridges between the snow and the sun.
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const k = j * NX + i, x = mid[j] + cols[i], z = -BACK - j * ROW;
    let clear = 1;
    for (let t = 5; t < 150; t *= 1.42) {
      const lift = heights[k] + t * rise - surface(x + sx * t, z + sz * t);
      clear = Math.min(clear, ease(-.6, 1.6 + t * .05, lift));
    }
    shade[k] = clear;
  }
  // Long tree shadows, laid down softly for the part of the hill the map misses.
  const forest = new Float32Array(NX * NZ).fill(1);
  for (const t of trees) {
    const wide = t.kind === BIRCH ? 1.1 : t.h * .17, strength = t.kind === BIRCH ? .4 : .85;
    for (let s = 1; s < t.h / rise + 6; s += 1.7) {
      const x = t.x - sx * s, z = t.z - sz * s, j = Math.round((-z - BACK) / ROW);
      if (j < 0 || j >= NZ) continue;
      const up = (surface(x, z) + s * rise - t.y) / t.h;
      if (up < 0 || up > 1) continue;
      const r = wide * (1.1 - up) + .5, u = x - mid[j];
      for (let i = finder[clamp(Math.floor((u - r + 238) * 10), 0, finder.length - 1)]; i < NX && cols[i] < u + r; i++) {
        const fall = 1 - ease(r * .5, r + .6, Math.abs(cols[i] - u));
        forest[j * NX + i] = Math.min(forest[j * NX + i], 1 - strength * fall);
      }
    }
  }
  return { shade, forest };
}

export function terrain(scene) {
  const { shade, forest } = bake(), group = new THREE.Group();
  const position = new Float32Array(NX * NZ * 3), normal = new Int8Array(NX * NZ * 4), baked = new Uint8Array(NX * NZ * 4);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const k = j * NX + i, x = mid[j] + cols[i], z = -BACK - j * ROW, y = heights[k];
    const near = Math.abs(cols[i]) < 60, r = near ? .9 : 3;
    const l = height(x - r, z), e = height(x + r, z), b = height(x, z - r), f = height(x, z + r);
    // Shade the relief a little deeper than it really is, so every roll reads early.
    const base = grade(-z), deep = near ? 1.7 : 1.25, gx = (e - l) / (2 * r) * deep, gz = base + ((f - b) / (2 * r) - base) * deep, n = 127 / Math.hypot(gx, gz, 1);
    position.set([x, y, z], k * 3);
    normal.set([-gx * n, n, -gz * n], k * 4);
    const wide = (surface(x - 7, z) + surface(x + 7, z) + surface(x, z - 7) + surface(x, z + 7)) / 4 - y;
    baked.set([255 * shade[k], 255 * forest[k], 255 * clamp(.5 - wide * .22), 0], k * 4);
  }
  const share = { position: [position, 3, false], normal: [normal, 4, true], baked: [baked, 4, true] };
  const attributes = {};
  for (const name in share) attributes[name] = new THREE.BufferAttribute(share[name][0], share[name][1], share[name][2]);
  const mat = material(`
    attribute vec4 baked;
    varying vec3 vPoint, vNormal; varying vec3 vBaked;
    void main() {
      vPoint = position; vNormal = normal; vBaked = baked.xyz;
      gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
    }`, `
    varying vec3 vPoint, vNormal; varying vec3 vBaked;
    void main() {
      vec2 st = vPoint.xz;
      float dist = distance(cameraPosition, vPoint);
      vec3 n = normalize(vNormal);
      // Wind ripples: long soft lines across the slope, felt more than seen.
      float close = 1. - smoothstep(9., 70., dist);
      vec2 g = vec2(st.x * .031 + st.y * .014, st.y * .19 - st.x * .05);
      vec4 a = texture2D(uNoise, g), b = texture2D(uNoise, g + vec2(.008, .02));
      vec4 fine = texture2D(uNoise, st * .61);
      n.xz += (a.g - b.g) * vec2(.4, 1.) * .26 * close + (fine.gr - .5) * .09 * close;
      // Broad drifts left by the wind, so open snow never goes blank in full sun.
      vec2 w = vec2(st.x * .0085 + st.y * .0042, st.y * .026 - st.x * .007);
      float da = texture2D(uNoise, w).r, db = texture2D(uNoise, w + vec2(.004, .012)).r;
      float drift = (da - db) * (1. - smoothstep(120., 330., dist));
      n.xz += vec2(.35, 1.) * drift * 2.3;
      n = normalize(n);
      float forest = forestShadow(vPoint);
      forest = forest < 0. ? vBaked.y : mix(vBaked.y, forest, 1. - smoothstep(70., 118., distance(uSkier.xz, st)));
      float shadow = min(vBaked.x, forest) * figureShadow(vPoint);
      float sun = dot(n, uSun) * shadow;
      vec3 c = snowTone(sun, smoothstep(.12, .62, vBaked.z));
      // Sunlit snow cools as it leans away, long before it falls into shade.
      c *= mix(vec3(.82, .865, 1.045), vec3(1.), smoothstep(.5, .84, sun + (1. - smoothstep(.3, .5, sun))));
      // Crests catch extra light, hollows hold blue. This is what lets you read the hill.
      c *= 1. + .16 * (vBaked.z - .5);
      // Low, stray light still models the surface inside shadows.
      c += uShade * .2 * (dot(n, normalize(vec3(.45, .55, -.7))) - .62) * (1. - shadow);
      // Diamond dust: a few crystals flash as you pass.
      float near = 1. - smoothstep(5., 34., dist);
      if (near > 0.) {
        vec2 cell = floor(st * 17.);
        vec4 h = texture2D(uNoise, (cell + .5) / 256.);
        vec3 v = normalize(cameraPosition - vPoint);
        float flash = pow(.5 + .5 * sin(h.a * 40. + dot(v, vec3(31., 17., 23.)) * (3. + 5. * h.b)), 26.);
        float dotted = 1. - smoothstep(.1, .34, length(fract(st * 17.) - .5));
        c += uLit * step(.9, h.b) * flash * dotted * near * (.12 + .85 * smoothstep(.1, .4, sun));
      }
      gl_FragColor = finish(air(c, vPoint, 210., 520.));
    }`);
  const index = skip => {
    const out = [];
    for (let j = 0; j < CHUNK; j += skip) for (let i = 0; i < NX - 1; i++) {
      const a = j * NX + i, b = a + skip * NX;
      out.push(a, a + 1, b, a + 1, b + 1, b);
    }
    return new THREE.BufferAttribute(new Uint16Array(out), 1);
  };
  const fine = index(1), coarse = index(2), chunks = [];
  for (let j = 0; j + CHUNK < NZ; j += CHUNK) {
    const from = j * NX, count = (CHUNK + 1) * NX, geometry = new THREE.BufferGeometry();
    for (const name in attributes) {
      const a = attributes[name], n = a.itemSize;
      geometry.setAttribute(name, new THREE.BufferAttribute(a.array.subarray(from * n, (from + count) * n), n, a.normalized));
    }
    geometry.computeBoundingSphere();
    geometry.setIndex(fine);
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.matrixAutoUpdate = false;
    mesh.userData.d = BACK + j * ROW;
    chunks.push(mesh);
    group.add(mesh);
  }
  scene.add(group);
  const span = CHUNK * ROW;
  return {
    // Only the stretch of hill in view is drawn, whichever way the camera looks.
    show(d, back, ahead) {
      for (const mesh of chunks) {
        const from = mesh.userData.d;
        mesh.visible = from + span > d - back && from < d + ahead;
        const away = Math.max(from - d, d - from - span);
        mesh.geometry.index = away > 84 ? coarse : fine;
      }
    }
  };
}
