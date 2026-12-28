import * as THREE from 'three';
import { GLTFLoader } from '../vendor/addons/loaders/GLTFLoader.js';
import { ease, grade, heading, KICKERS, LANE, position, RAIL, random, width } from './course.js';

const names = ['skier', 'pine', 'birch', 'rock', 'pennant', 'slalom_gate', 'park_arch',
  'park_kicker', 'park_rail', 'lodge_base', 'lift_station'];
export async function loadModels() {
  const loader = new GLTFLoader();
  const models = {};
  await Promise.all(names.map(async name => {
    const { scene } = await loader.loadAsync('./assets/models/' + name + '.glb');
    models[name] = name === 'skier' ? scene : scene.children[0];
  }));
  return models;
}

// The palette is specified in display space. The same aerial perspective applies to
// the snow and the objects on it, then dissolves into the distant panorama.
const haze = `
  float fog = smoothstep(10., 148., depth);
  vec3 mist = mix(vec3(.38,.63,.83),vec3(.72,.86,.96),fog);
  rgb = mix(rgb, mist, .86*fog);
  gl_FragColor = vec4(rgb, 1. - smoothstep(119., 162., depth));`;

export function enamel(blue = false, ghost = false) {
  return new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide, forceSinglePass: true,
    vertexShader: `
      attribute vec4 color;
      varying vec3 pigment;
      varying float depth;
      void main() {
        vec4 pos = vec4(position, 1.);
        vec3 n = normal;
        #ifdef USE_INSTANCING
          pos = instanceMatrix * pos;
          n = mat3(instanceMatrix) * n;
        #endif
        n = normalize(mat3(modelMatrix) * n);
        float light = dot(n,normalize(vec3(-.96,.79,-.45)));
        vec3 tint = pow(color.rgb, vec3(.4545));
        ${blue ? 'if (tint.r > .78 && tint.g < .42) tint = vec3(.045,.35,.95);' : ''}
        vec3 shade = mix(vec3(.5,.63,.85),vec3(1.05,1.01,.94),smoothstep(-.36,.53,light));
        pigment = tint * shade + vec3(.075,.084,.125)*max(0.,n.y);
        if(tint.r>.93 && tint.g<.92) pigment = max(pigment, tint*vec3(.89,.78,.74));
        vec4 eye = modelViewMatrix * pos;
        depth = -eye.z;
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: `
      varying vec3 pigment;
      varying float depth;
      void main() {
        vec3 rgb = pigment;
        ${haze}
        ${ghost ? 'gl_FragColor = vec4(mix(rgb, vec3(.18,.86,1.),.54),.49);' : ''}
      }`
  });
}

function snow(shadowMap) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide, transparent: true, forceSinglePass: true,
    uniforms: { shadowMap: { value: shadowMap } },
    vertexShader: `
      attribute float bank;
      varying vec2 slope;
      varying float depth, rise;
      void main() {
        slope = uv;
        rise = bank;
        vec4 eye = modelViewMatrix * vec4(position, 1.);
        depth = -eye.z;
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: `
      uniform sampler2D shadowMap;
      varying float depth, rise;
      varying vec2 slope;
      void main() {
        float shade = texture2D(shadowMap, (slope+vec2(48.,96.))/vec2(96.,1280.)).a;
        float undulation = sin(.53*slope.x+.19*slope.y) + sin(.93*slope.x-.3*slope.y);
        vec3 white = mix(vec3(1.,.984,.952),vec3(.75,.88,1.),clamp(.29+.06*undulation+rise,0.,1.));
        vec3 rgb = mix(white,vec3(.47,.685,.93) + .021*undulation,.77*shade);
        float groove = sin(97.*slope.x);
        rgb += .012*groove*(1.-smoothstep(4.,13.,depth));
        ${haze}
      }`
  });
}

// Flatten a model onto the local slope in the direction of sunlight. Cache each
// silhouette so even a long forest casts shadows in a single texture lookup.
function shadows(models) {
  const sheet = document.createElement('canvas');
  sheet.width = 576;
  sheet.height = 4096;
  const g = sheet.getContext('2d', { willReadFrequently: true }), stamps = {};
  g.scale(.75, .5);
  function stamp(name, scale, s, x) {
    if (Math.abs(x) > 37 || name === 'park_kicker') return;
    if (!stamps[name]) {
      const tile = document.createElement('canvas');
      const n = name === 'lodge_base' || name === 'lift_station' ? 42 : 16;
      tile.width = tile.height = 2 * n * 10;
      const c = tile.getContext('2d');
      const geom = models[name].geometry, pos = geom.attributes.position;
      const points = [];
      for (let i = 0; i < pos.count; i++) {
        const y = Math.max(0, pos.getY(i));
        points.push([(n + pos.getX(i) + y * 1.54) * 10, (n - pos.getZ(i) - y * .69) * 10]);
      }
      c.beginPath();
      const indices = geom.index.array;
      for (let i = 0; i < indices.length; i += 3) {
        const [a, b, d] = [points[indices[i]], points[indices[i + 1]], points[indices[i + 2]]];
        if ((b[0]-a[0])*(d[1]-a[1]) <= (b[1]-a[1])*(d[0]-a[0])) continue;
        c.moveTo(...a);
        c.lineTo(...b);
        c.lineTo(...d);
        c.closePath();
      }
      c.fill();
      stamps[name] = { tile, n };
    }
    const { tile, n } = stamps[name], r = n * scale;
    g.drawImage(tile, (x + 48 - r) * 8, (s + 96 - r) * 6.4, 16 * r, 12.8 * r);
  }
  const texture = new THREE.CanvasTexture(sheet);
  texture.flipY = false;
  return { stamp, texture };
}

function bank(s, x, alpine) {
  const edge = Math.abs(x) - width(s, alpine);
  const outside = ease(-1, 14, edge);
  const island = ease(350, 401, s) * (1 - ease(661, 728, s)) * ease(3.5, 0, Math.abs(x));
  return island * 1.69 + outside * (2.53 + 1.1 * Math.sin(x * .47 + s * .203)
    + .76 * Math.sin(s * .37)) + ease(11, 40, edge) * (6 + 3 * Math.sin(s * .088));
}

function surface(start, alpine, material) {
  const points = [], uv = [], rise = [], indices = [];
  const columns = [-48, -39, -32, -28, -25, -23];
  for (let j = -21; j <= 21; j += 1.5) columns.push(j);
  columns.push(23, 25, 28, 32, 39, 48);
  const n = columns.length;
  for (let i = 0; i <= 24; i++) {
    const s = start + i * 1.5;
    for (let j = 0; j < n; j++) {
      const x = columns[j], p = position(s, x, alpine), h = bank(s, x, alpine);
      p[1] += h;
      points.push(...p);
      uv.push(x, s);
      rise.push(.19 * h + .15 * (bank(s, x - .8, alpine) - h));
      const k = i * n + j;
      if (i && j) indices.push(k - n - 1, k - n, k, k, k - 1, k - n - 1);
    }
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geom.setAttribute('bank', new THREE.Float32BufferAttribute(rise, 1));
  geom.setIndex(indices);
  const mesh = new THREE.Mesh(geom, material);
  mesh.renderOrder = -10;
  return mesh;
}

// Distant trees use a mipmapped view of the actual glTF mesh. Keep the sculpted
// mesh near the skier and instance both levels in the same course chunks.
export function treeViews(renderer, models) {
  const canopy = new THREE.Scene(), lens = new THREE.OrthographicCamera(-3, 3, 9, -1, .1, 17);
  lens.position.z = 7;
  const atlas = {};
  for (const species of ['pine', 'birch']) {
    const view = new THREE.WebGLRenderTarget(384, 640, {
      generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter
    });
    const tree = new THREE.Mesh(models[species].geometry, enamel());
    canopy.add(tree);
    renderer.setRenderTarget(view);
    renderer.setClearColor(0, 0);
    renderer.render(canopy, lens);
    renderer.setRenderTarget(null);
    canopy.remove(tree);
    tree.material.dispose();
    atlas[species] = new THREE.ShaderMaterial({
      uniforms: { portrait: { value: view.texture } }, transparent: true,
      vertexShader: `varying vec2 st;
        varying float depth;
        void main() {
          vec4 root = modelViewMatrix * instanceMatrix * vec4(0.,0.,0.,1.);
          float scale = length(instanceMatrix[0].xyz);
          root.x += position.x * scale;
          root.xyz += scale * position.y * viewMatrix[1].xyz;
          st = uv;
          depth = -root.z;
          gl_Position = projectionMatrix * root;
        }`,
      fragmentShader: `uniform sampler2D portrait;
        varying vec2 st;
        varying float depth;
        void main() {
          vec4 texel = texture2D(portrait,st);
          if(texel.a < .42) discard;
          vec3 rgb = texel.rgb / texel.a;
          ${haze}
        }`
    });
  }
  renderer.setClearColor(0, 1);
  return atlas;
}

export function mountain(scene, models, gates, alpine, atlas) {
  const rand = random(3), map = shadows(models);
  const ground = snow(map.texture), standard = enamel(), blue = enamel(true);
  const chunks = [], forest = [];
  const card = new THREE.BufferGeometry();
  card.setAttribute('position', new THREE.Float32BufferAttribute([-3,-1,0, 3,-1,0, 3,9,0, -3,9,0], 3));
  card.setAttribute('uv', new THREE.Float32BufferAttribute([0,0, 1,0, 1,1, 0,1], 2));
  card.setIndex([0,1,2, 0,2,3]);
  const dummy = new THREE.Object3D();
  const batches = new Map();
  const span = 36;
  for (let s = -90; s < 1170; s += span) {
    const group = new THREE.Group();
    group.add(surface(s, alpine, ground));
    chunks.push({ group, s });
    scene.add(group);
  }
  function plant(name, s, x, scale = 1, yaw = 0, pitch = 0, alternate = false) {
    const chunk = Math.floor((s + 90) / span);
    const id = chunk + name + alternate;
    if (!batches.has(id)) batches.set(id, { chunk, name, alternate, matrices: [] });
    dummy.position.fromArray(position(s, x, alpine));
    dummy.position.y += bank(s, x, alpine);
    dummy.rotation.set(pitch, -heading(s) + yaw, 0, 'YXZ');
    dummy.scale.setScalar(scale);
    if (name === 'park_kicker' && s === KICKERS[0]) dummy.scale.y = .72;
    dummy.updateMatrix();
    batches.get(id).matrices.push({ matrix: dummy.matrix.clone(), s, x });
    if (alpine || s > 10 || s < -10 || x > 0 || name !== 'pine') map.stamp(name, scale, s, x);
  }

  for (let side of [-1, 1]) {
    for (let s = -77; s < 1145; s += 3.79 + rand() * 4.83) {
      if (s >= 1068 && s < 1125 && side > 0) continue;
      const w = width(s, alpine);
      const size = .87 + rand() * .948;
      const x = side * (w + .92 + rand() * 3.1);
      const species = rand() < (s > 720 ? .48 : .21) ? 'birch' : 'pine';
      if (alpine || Math.abs(s) > 13) plant(species, s, x, size, rand() * 6);
      if (rand() < .34) plant('rock', s + 1.04, side * (w + 2.62), .73 + rand() * 1.19, rand() * 3);
      for (let i = 0; i < 2; i++) {
        plant('pine', s + rand() * 6, side * (w + 6 + 12 * rand()), 1.15 + rand() * 1.48, rand() * 6);
      }
    }
    if (!alpine) {
      plant('pennant', 6.35, side * 5.59, 1.23, side < 0 ? .09 : -.09);
      plant('pine', 5.75, side * 9.03, 1.45);
      plant('birch', 8.82, side * 8.34, 1.29);
      plant('rock', 6.55, side * 9, 1.12);
      plant('pine', 11.75, side * 10.76, 1.925);
      plant('pine', 2.9, side * 10.48, 1.16);
      if (side < 0) map.stamp('pine', 1.11, 8.63, -10.16);
    }
    for (let s = 1012; s < 1080; s += 14) {
      plant('pennant', s, side * 6.98, 1, side < 0 ? Math.PI : 0);
    }
  }
  for (let s = 379; s < 693; s += 8.54 + 4 * rand()) {
    plant(rand() < .25 ? 'rock' : 'pine', s, 0, .73 + rand() * .52, rand() * 6);
  }
  for (const g of gates) plant('slalom_gate', g.s, g.x, 1, 0, 0, g.blue);
  plant('park_arch', 363, LANE);
  for (const s of KICKERS) plant('park_kicker', s, LANE, 1, 0, -Math.atan(grade(s)));
  plant('park_rail', RAIL, LANE, 1, 0, -Math.atan(grade(RAIL)));
  plant('park_arch', 1080, 0);
  plant('lodge_base', 1122, -5.5, 1.21, .12);
  plant('lift_station', 1121, 19.8, 1.15, -.28);
  for (const { chunk, name, alternate, matrices } of batches.values()) {
    const mesh = new THREE.InstancedMesh(models[name].geometry, alternate ? blue : standard, matrices.length);
    if (atlas[name]) {
      const far = new THREE.InstancedMesh(card, atlas[name], matrices.length);
      chunks[chunk].group.add(far);
      mesh.frustumCulled = far.frustumCulled = false;
      forest.push({ group: chunks[chunk].group, mesh, far, matrices });
    } else matrices.forEach(({ matrix }, i) => mesh.setMatrixAt(i, matrix));
    chunks[chunk].group.add(mesh);
  }
  return (s, x) => {
    for (const chunk of chunks) chunk.group.visible = chunk.s < s + 166 && chunk.s + span > s - 14;
    for (const { group, mesh, far, matrices } of forest) {
      if (!group.visible) continue;
      mesh.count = far.count = 0;
      for (const tree of matrices) {
        const delta = tree.s - s, across = Math.abs(x - tree.x);
        if (delta < -3 || delta > 163 || across > (delta + 9) * 1.43) continue;
        const batch = delta < 19 && across < 17 ? mesh : far;
        batch.setMatrixAt(batch.count++, tree.matrix);
      }
      mesh.instanceMatrix.needsUpdate = far.instanceMatrix.needsUpdate = true;
    }
  };
}
