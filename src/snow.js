import * as THREE from 'three';
import { air, daylight } from './atmosphere.js';
import { heading, position, random } from './course.js';

export function tracks(scene, ground) {
  const rows = 6400, n = 10;
  const geom = new THREE.BufferGeometry();
  const coordinates = new THREE.BufferAttribute(new Float32Array(rows * n * 3), 3);
  const profile = new THREE.BufferAttribute(new Float32Array(rows * n), 1);
  const indices = new THREE.BufferAttribute(new Uint16Array(rows * 48), 1);
  geom.setAttribute('position', coordinates.setUsage(THREE.DynamicDrawUsage));
  geom.setAttribute('profile', profile);
  geom.setIndex(indices.setUsage(THREE.DynamicDrawUsage));
  for (let i=0; i<rows*n; i++) profile.setX(i,[-1,-.56,-.21,.56,1][i%5]);
  const mesh = new THREE.Mesh(geom, new THREE.ShaderMaterial({
    transparent:true, depthWrite:false, side:THREE.DoubleSide, forceSinglePass:true,
    polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-1,
    vertexShader: `
      attribute float profile;
      varying float lip, depth;
      void main(){
        lip=profile;
        vec4 p=modelViewMatrix*vec4(position,1.);
        depth=-p.z;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      varying float lip, depth;
      void main(){
        float cut=1.-smoothstep(.24,.96,abs(lip));
        vec3 ice=mix(vec3(.132,.285,.484),vec3(.69,.94,1.14),smoothstep(-.43,.57,lip));
        ice+=vec3(1.34)*exp(-65.*(lip-.63)*(lip-.63));
        gl_FragColor=vec4(ice,cut*.76*(1.-smoothstep(17.,56.,depth)));
      }`
  }));
  mesh.renderOrder=2;
  scene.add(mesh);
  mesh.frustumCulled = false;
  let row, count, prev, cut;
  function clear() {
    coordinates.clearUpdateRanges();
    indices.clearUpdateRanges();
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
    const spacing = [-.131, -.072, -.028, .072, .131];
    for (let j = 0; j < n; j++) {
      const offset = (j < 5 ? -.195 : .195) + spacing[j % 5];
      const p = position(r.s, r.x + offset, r.alpine);
      coordinates.setXYZ(start + j, p[0], ground(p[0],p[2],r.alpine) + .009 + (j % 5 === 4 ? .014 : 0), p[2]);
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
  const n = 1200, geom = new THREE.BufferGeometry();
  let rng = random(41);
  const attr = (name, k) => {
    const a = new THREE.BufferAttribute(new Float32Array(n * k), k);
    geom.setAttribute(name, a);
    return a;
  };
  const coords = attr('position', 3), size = attr('size', 1), alpha = attr('alpha', 1), hot = attr('hot', 1);
  const material = new THREE.ShaderMaterial({
    uniforms: { ...daylight, pixels: { value: 900 } },
    transparent: true, depthWrite: false,
    vertexShader: `
      uniform vec3 sunDir;
      attribute float size, alpha, hot;
      uniform float pixels;
      varying float opacity, spark, rim;
      void main() {
        rim=pow(max(0.,dot(normalize(position-cameraPosition),sunDir)),3.);
        opacity = alpha*smoothstep(.52,1.73,length(position-cameraPosition));
        spark = hot;
        vec4 eye = modelViewMatrix*vec4(position,1.);
        gl_Position = projectionMatrix*eye;
        // Bias depth toward the lens so the slope does not slice soft puffs.
        vec4 front = projectionMatrix*vec4(eye.xy,min(eye.z+1.4*size,-.1),1.);
        gl_Position.z = front.z/front.w*gl_Position.w;
        gl_PointSize = max(1., pixels * size / max(1., -eye.z));
      }`,
    fragmentShader: `
      ${air}
      varying float opacity, spark, rim;
      void main() {
        vec2 p = gl_PointCoord - .5;
        float r = length(p);
        float turbulent = noiseAt(p*8.6+opacity*.47)*.62+noiseAt(p*26.)*.38;
        float f = smoothstep(.0,.42,.48-r+.235*(turbulent-.5));
        vec3 snow = mix(vec3(.35,.56,.94),vec3(2.2,2.1,1.93),clamp(.51-p.x-p.y,0.,1.));
        snow *= (.61+.85*turbulent)*(1.+rim*1.72);
        gl_FragColor = vec4(mix(snow,vec3(5.,1.56,.15),spark),opacity * mix(f,1.-smoothstep(.32,.5,r),spark));
      }`
  });
  const plume = new THREE.Points(geom, material);
  plume.frustumCulled = false;
  plume.renderOrder = 5;
  scene.add(plume);
  const particles = [];
  const crystals = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1),
    new THREE.MeshStandardMaterial({ color:0xe9f8ff, roughness:.23, emissive:0x6683aa }), 240);
  crystals.frustumCulled=false;
  crystals.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(crystals);
  const flake=new THREE.Object3D();
  let debt = 0;
  function step(r, dt) {
    const power = Math.abs(r.edge) + (r.powder ? .31 : 0) + .8 * r.landing;
    if (!r.air) debt += dt * r.v * (3.2 + 61 * power + (r.rail ? 9 : 0));
    while (debt >= 1) {
      debt--;
      if (particles.length >= n) { debt = 0; break; }
      const d = r.edge && rng() < .92 ? -Math.sign(r.edge) : rng() < .5 ? 1 : -1;
      const a = heading(r.s), force = d * (.43 + .57*rng()) * (1.5 + power * 7.7);
      const [x, y, z] = position(r.s - .29 - rng() * .46, r.x + .201 * d, r.alpine);
      const puff = rng() < .34 && !r.rail;
      const speed = (.28 + rng()*.29)*r.v;
      particles.push({ x, y: y + .103 + r.height, z, dx: force * Math.cos(a)+speed*Math.sin(a), dz: force*Math.sin(a)-speed*Math.cos(a),
        vy: (.94 + rng() * 6.87) * (r.rail ? 1 : .36 + power), t: 0, life: .26 + rng() * .48,
        radius: puff ? .156 + rng() * .486 : .006 + rng() * .029, puff, spark: r.rail });
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.t += dt;
      if (p.t >= p.life) particles.splice(i, 1);
    }
  }
  function update(pixels) {
    material.uniforms.pixels.value = pixels;
    crystals.count=0;
    particles.forEach((p, i) => {
      const t = p.t;
      coords.setXYZ(i, p.x + t * p.dx, p.y + t * (p.vy - 6.4 * t), p.z + p.dz * t);
      const solid = !p.puff && !p.spark && crystals.count<crystals.instanceMatrix.count && p.radius>.019;
      if (solid) {
        flake.position.fromBufferAttribute(coords,i);
        flake.rotation.set(p.x+t*6,p.z-t*7,p.vy);
        flake.scale.set(1,.54,.73).multiplyScalar(p.radius*(1-t/p.life));
        flake.updateMatrix();
        crystals.setMatrixAt(crystals.count++,flake.matrix);
      }
      size.setX(i, p.radius * (p.puff ? 1 + t * 4.7 : 1));
      alpha.setX(i, solid ? 0 : (1 - t / p.life) * (p.puff ? .58 : 1.87));
      hot.setX(i, +p.spark);
    });
    crystals.instanceMatrix.needsUpdate=true;
    coords.needsUpdate = size.needsUpdate = alpha.needsUpdate = hot.needsUpdate = true;
    geom.setDrawRange(0, particles.length);
  }
  return { step, update, clear() { rng=random(41); crystals.count=0; particles.length = debt = 0; geom.setDrawRange(0, 0); }, size: () => particles.length };
}
