import * as THREE from 'three';
import { heading, position, random } from './course.js';

export function tracks(scene) {
  const rows = 6400, n = 10;
  const geom = new THREE.BufferGeometry();
  const coordinates = new THREE.BufferAttribute(new Float32Array(rows * n * 3), 3);
  const colors = new THREE.BufferAttribute(new Float32Array(rows * n * 3), 3);
  const indices = new THREE.BufferAttribute(new Uint16Array(rows * 48), 1);
  geom.setAttribute('position', coordinates.setUsage(THREE.DynamicDrawUsage));
  geom.setAttribute('color', colors);
  geom.setIndex(indices.setUsage(THREE.DynamicDrawUsage));
  const tints = [0xc1ebf5, 0x409fb8, 0x59c1d4, 0x86dae8, 0xffffff].map(hex => new THREE.Color(hex));
  for (let i = 0; i < rows * n; i++) colors.setXYZ(i, ...tints[i % 5].toArray());
  const mesh = new THREE.Mesh(geom, new THREE.MeshBasicMaterial({
    vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1
  }));
  scene.add(mesh);
  mesh.frustumCulled = false;
  let row, count, prev, cut;
  function clear() {
    row = count = 0;
    prev = -Infinity;
    cut = true;
    geom.setDrawRange(0, 0);
  }
  clear();
  function add(r) {
    if (r.air || r.height > .02) { cut = true; return; }
    if (r.s - prev < .193 || row >= rows) return;
    const start = row * n;
    const spacing = [-.101, -.064, -.045, .061, .092];
    for (let j = 0; j < n; j++) {
      const offset = (j < 5 ? -.195 : .195) + spacing[j % 5];
      const p = position(r.s, r.x + offset, r.alpine);
      coordinates.setXYZ(start + j, p[0], p[1] + .023 + (j % 5 === 4 ? .012 : 0), p[2]);
      if (!cut && j % 5 !== 0) {
        const k = start + j;
        indices.array.set([k - n - 1, k - n, k, k, k - 1, k - n - 1], count);
        count += 6;
      }
    }
    coordinates.addUpdateRange(start * 3, 30);
    indices.addUpdateRange(Math.max(0, count - 48), 48);
    coordinates.needsUpdate = indices.needsUpdate = true;
    prev = r.s;
    cut = false;
    row++;
    geom.setDrawRange(0, count);
  }
  return { add, clear, size: () => row };
}

export function spray(scene) {
  const n = 480, geom = new THREE.BufferGeometry(), rng = random(41);
  const attr = (name, k) => {
    const a = new THREE.BufferAttribute(new Float32Array(n * k), k);
    geom.setAttribute(name, a);
    return a;
  };
  const coords = attr('position', 3), size = attr('size', 1), alpha = attr('alpha', 1), hot = attr('hot', 1);
  const material = new THREE.ShaderMaterial({
    uniforms: { pixels: { value: 900 } },
    transparent: true, depthWrite: false,
    vertexShader: `
      attribute float size, alpha, hot;
      uniform float pixels;
      varying float opacity, spark;
      void main() {
        opacity = alpha;
        spark = hot;
        vec4 eye = modelViewMatrix*vec4(position,1.);
        gl_Position = projectionMatrix*eye;
        // Bias depth toward the lens so the slope does not slice soft puffs.
        vec4 front = projectionMatrix*vec4(eye.xy,min(eye.z+1.4*size,-.1),1.);
        gl_Position.z = front.z/front.w*gl_Position.w;
        gl_PointSize = max(1., pixels * size / max(1., -eye.z));
      }`,
    fragmentShader: `
      varying float opacity, spark;
      void main() {
        vec2 p = gl_PointCoord - .5;
        float r = length(p);
        float f = smoothstep(.0,.355, .5 - r);
        vec3 snow = mix(vec3(.52,.74,.955),vec3(1.,1.,.99),clamp(.52-p.x-p.y,0.,1.));
        gl_FragColor = vec4(mix(snow,vec3(1.,.62,.15),spark),opacity * mix(f,1.-smoothstep(.32,.5,r),spark));
      }`
  });
  const plume = new THREE.Points(geom, material);
  plume.frustumCulled = false;
  plume.renderOrder = 5;
  scene.add(plume);
  const particles = [];
  let debt = 0;
  function step(r, dt) {
    const power = Math.abs(r.edge) + (r.powder ? .31 : 0) + .8 * r.landing;
    if (!r.air) debt += dt * r.v * (2.3 + 24 * power + (r.rail ? 9 : 0));
    while (debt >= 1) {
      debt--;
      if (particles.length >= n) { debt = 0; break; }
      const d = r.edge && rng() < .72 ? -Math.sign(r.edge) : rng() < .5 ? 1 : -1;
      const a = heading(r.s), force = d * rng() * (1.5 + power * 6);
      const [x, y, z] = position(r.s - rng() * .54, r.x + .201 * d, r.alpine);
      const puff = rng() < .48 && !r.rail;
      particles.push({ x, y: y + .103 + r.height, z, dx: force * Math.cos(a), dz: force * Math.sin(a),
        vy: (.94 + rng() * 5.11) * (r.rail ? 1 : .36 + power), t: 0, life: .19 + rng() * .42,
        radius: puff ? .12 + rng() * .432 : .012 + rng() * .048, puff, spark: r.rail });
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.t += dt;
      if (p.t >= p.life) particles.splice(i, 1);
    }
  }
  function update(pixels) {
    material.uniforms.pixels.value = pixels;
    particles.forEach((p, i) => {
      const t = p.t;
      coords.setXYZ(i, p.x + t * p.dx, p.y + t * (p.vy - 6.4 * t), p.z + p.dz * t);
      size.setX(i, p.radius * (p.puff ? 1 + t * 3 : 1));
      alpha.setX(i, (1 - t / p.life) * (p.puff ? 1.085 : 1.87));
      hot.setX(i, +p.spark);
    });
    coords.needsUpdate = size.needsUpdate = alpha.needsUpdate = hot.needsUpdate = true;
    geom.setDrawRange(0, particles.length);
  }
  return { step, update, clear() { particles.length = debt = 0; geom.setDrawRange(0, 0); }, size: () => particles.length };
}
