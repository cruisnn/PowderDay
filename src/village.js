// Home: a timber lodge, warm windows, paper lanterns and hot-spring steam.
import * as THREE from 'three';
import { material } from './light.js';
import { TAU, ease, mix, random } from './math.js';
import { FINISH, centre, halfWidth } from './mountain.js';
import { Shape, hue, place } from './shape.js';
import { surface } from './terrain.js';

const WOOD = [...hue('#6b432e'), 0], DARK = [...hue('#3a2520'), 0], PALE = [...hue('#a8744c'), 0], STONE = [...hue('#59606e'), 0];
const SNOW = [1, 1, 1, 1], GLOW = [1, .47, .13, -1], PAPER = [1, .36, .1, -1.25], PLASTER = [...hue('#e9dcc6'), 0];

// A pillow of snow on each roof: thick, rounded, hanging just over the eaves.
function roof(s, w, d, y, rise, thick) {
  const steps = 7, sides = 2, lap = .75;
  for (let q = 0; q < sides; q++) {
    const dir = q ? 1 : -1, at = i => { const t = i / steps; return [dir * (w / 2 + lap) * t, y + rise * (1 - t) - .25 * Math.sin(t * Math.PI)]; };
    for (let i = 0; i < steps; i++) {
      const [x0, y0] = at(i), [x1, y1] = at(i + 1), t0 = thick * (1 - .35 * (i / steps) ** 4), t1 = i + 1 === steps ? thick * .5 : thick * (1 - .35 * ((i + 1) / steps) ** 4);
      const a = [[x0, y0 + t0, d], [x1, y1 + t1, d], [x1, y1 + t1, -d], [x0, y0 + t0, -d]];
      s.poly(dir > 0 ? a : a.reverse(), SNOW);
      for (const z of [d, -d]) {
        const e = [[x0, y0, z], [x1, y1, z], [x1, y1 + t1, z], [x0, y0 + t0, z]];
        s.poly(dir * z > 0 ? e : e.reverse(), SNOW);
        const b = [[x0, y0 - .3, z * .97], [x1, y1 - .22, z * .97], [x1, y1 + .01, z * .97], [x0, y0 + .01, z * .97]];
        s.poly(dir * z > 0 ? b : b.reverse(), DARK);
      }
      const u = [[x0, y0 - .01, d], [x0, y0 - .01, -d], [x1, y1 - .01, -d], [x1, y1 - .01, d]];
      s.poly(dir > 0 ? u : u.reverse(), DARK);
    }
    const [x, yy] = at(steps), lip = [[x, yy, d], [x, yy, -d], [x, yy + thick * .5, -d], [x, yy + thick * .5, d]];
    s.poly(dir > 0 ? lip : lip.reverse(), SNOW);
  }
}

function windows(s, x0, x1, y0, y1, z, cols, rows) {
  s.box(x0 - .09, y0 - .09, z - .1, x1 + .09, y1 + .09, z + .03, DARK);
  const w = (x1 - x0) / cols, h = (y1 - y0) / rows;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const warm = mix(.86, 1.1, ((i * 7 + j * 5) % 4) / 3);
    s.poly([[x0 + i * w + .05, y0 + j * h + .05, z + .05], [x0 + (i + 1) * w - .05, y0 + j * h + .05, z + .05], [x0 + (i + 1) * w - .05, y0 + (j + 1) * h - .05, z + .05], [x0 + i * w + .05, y0 + (j + 1) * h - .05, z + .05]],
      [GLOW[0] * warm, GLOW[1] * warm, GLOW[2], -1]);
  }
}

function house(w, d, h, rise, thick = .75, wall = WOOD) {
  const s = new Shape(), x = w / 2, z = d / 2;
  s.box(-x - .1, -2, -z - .1, x + .1, .7, z + .1, STONE);
  s.box(-x, .7, -z, x, h, z, wall);
  for (const q of [1, -1]) {
    const g = [[-x, h, q * z], [x, h, q * z], [0, h + rise, q * z]];
    s.poly(q > 0 ? g : [g[1], g[0], g[2]], wall);
  }
  const posts = Math.max(2, Math.round(w / 2.4));
  for (let i = 0; i <= posts; i++) { const p = mix(-x, x, i / posts); s.box(p - .11, .7, z, p + .11, h + rise * (1 - Math.abs(p) / x) * .96, z + .1, DARK); }
  for (const y of [.75, h - .1]) s.box(-x, y, z, x, y + .2, z + .14, DARK);
  roof(s, w, z + .9, h, rise, thick);
  return s;
}

function lantern(size = 1) {
  const s = new Shape();
  s.skin(6, 9, (i, j) => {
    const t = i / 5, a = -j / 9 * TAU, r = (.16 + .1 * Math.sin(Math.PI * (t * .84 + .08))) * size;
    return [Math.cos(a) * r, (t - .5) * .62 * size, Math.sin(a) * r, Math.cos(a), 0, Math.sin(a), i === 0 || i === 5 ? DARK : PAPER];
  });
  s.box(-.13 * size, .29 * size, -.13 * size, .13 * size, .36 * size, .13 * size, DARK, SNOW);
  s.box(-.1 * size, -.35 * size, -.1 * size, .1 * size, -.29 * size, .1 * size, DARK);
  return s;
}

export function village(scene, shadowScene) {
  const all = new Shape(), rng = random(2018), lamps = [], steam = [];
  const ground = (u, d) => { const x = centre(d) + u, z = -d; return [x, surface(x, z), z]; };
  const put = (shape, u, d, yaw = 0, sink = 0) => { const [x, y, z] = ground(u, d); all.add(shape, place(x, y - sink, z, yaw)); return new THREE.Vector3(x, y - sink, z); };

  // The lodge
  const lodge = house(19, 12, 6.2, 6.6, 1.05);
  windows(lodge, -7.6, -2.1, 1.3, 3, 6.1, 5, 2); windows(lodge, 2.1, 7.6, 1.3, 3, 6.1, 5, 2);
  windows(lodge, -6.2, 6.2, 4, 5.7, 6.1, 10, 2); windows(lodge, -2.1, 2.1, 7.2, 9.4, 6.1, 4, 3);
  lodge.box(-1.2, .7, 6, 1.2, 3.1, 6.16, PALE); windows(lodge, -.9, .9, 1, 2.8, 6.15, 2, 3);
  lodge.box(-8.4, 3.35, 6, 8.4, 3.6, 8, DARK, SNOW);
  for (let i = 0; i <= 8; i++) lodge.box(-8.4 + i * 2.1 - .1, .2, 7.7, -8.4 + i * 2.1 + .1, 3.4, 7.95, WOOD);
  lodge.box(-8.4, 4.2, 7.8, 8.4, 4.32, 7.95, PALE, SNOW);
  lodge.box(5.2, 8, -2, 6.6, 13.4, -.6, STONE, SNOW);
  for (let i = -3; i <= 3; i++) lodge.add(lantern(1.1), place(i * 2.4, 2.85, 7.8));
  const at = put(lodge, -7, 2352, .1);
  steam.push([at.x + 6.4, at.y + 13.6, at.z - 1.3, .75]);
  for (let i = -3; i <= 3; i++) lamps.push([at.x + i * 2.4 * Math.cos(.1) + 7.8 * Math.sin(.1), at.y + 2.85, at.z + 7.8 * Math.cos(.1) - i * 2.4 * Math.sin(.1), 1]);
  lamps.push([at.x, at.y + 5, at.z + 9, 4.4]);

  // Its neighbours, no two quite alike
  const homes = [[-34, 2338, 9.5, 8, 4.1, 4.6, .45], [-52, 2362, 10, 9, 4.6, 5, .3], [19, 2346, 9, 8.5, 4.4, 4.8, -.28], [37, 2336, 10.5, 8, 3.9, 4.4, -.5], [31, 2372, 9, 9, 5, 5.4, -.2], [-24, 2382, 11, 9, 5, 5.6, .15], [58, 2358, 9, 8, 4, 4.6, -.6]];
  homes.forEach(([u, d, w, l, h, r, yaw], i) => {
    const s = house(w, l, h, r, .7 + .2 * rng(), i % 3 === 1 ? PLASTER : WOOD), z = l / 2 + .1;
    windows(s, -w * .36, -w * .08, 1.3, 2.7, z, 3, 2); windows(s, w * .1, w * .36, 1.3, 2.7, z, 3, 2);
    windows(s, -w * .16, w * .16, h - .1, h + 1.5, z, 3, 2);
    const p = put(s, u, d, yaw);
    lamps.push([p.x + Math.sin(yaw) * (z + 1), p.y + 2.4, p.z + Math.cos(yaw) * (z + 1), 2.5]);
    if (i % 2 === 0) steam.push([p.x + 2, p.y + h + r, p.z, .5]);
  });

  // The hot spring beside the trail, ringed with snow-capped stones
  const [ox, oy, oz] = ground(27, 2314);
  for (let i = 0; i < 15; i++) { const a = i / 15 * TAU, r = .6 + .45 * rng(); all.ball(ox + Math.cos(a) * 5, oy + .1, oz + Math.sin(a) * 3.6, r, r * .75, r, 7, 5, (x, y) => y > .15 ? SNOW : STONE); }
  all.skin(2, 18, (i, j) => { const a = -j / 18 * TAU; return [ox + Math.cos(a) * 4.7 * i, oy + .22, oz + Math.sin(a) * 3.3 * i, 0, 1, 0, [.16, .42, .5, -.12]]; });
  for (let i = 0; i < 6; i++) steam.push([ox + (rng() - .5) * 6, oy + .3, oz + (rng() - .5) * 4, 1.15]);
  lamps.push([ox, oy + 1, oz, 2]);

  // Lanterns on posts: a string of them through the dark pines, then the way in.
  const post = new Shape().box(-.08, -.6, -.08, .08, 2.5, .08, DARK, SNOW).box(-.08, 2.3, -.07, .75, 2.42, .07, DARK, SNOW);
  post.add(lantern(1.15), place(.62, 1.84, 0));
  const light = (u, d) => {
    const [x, y, z] = ground(u, d), flip = u > 0 ? Math.PI : 0;
    all.add(post, place(x, y, z, flip));
    lamps.push([x + (flip ? -.62 : .62), y + 1.84, z, 1.5]);
  };
  for (let d = 1772; d < 1900; d += 21) { light(-halfWidth(d) + .5, d); light(halfWidth(d) - .5, d + 9); }
  for (let d = 2200; d < 2268; d += 16) { const w = mix(24, 12, ease(2200, 2270, d)); light(-w, d); light(w, d); }

  // The gate, and strings of light above the square
  const gate = new Shape();
  for (const q of [-1, 1]) gate.box(q * 6.6 - .24, -1, -.24, q * 6.6 + .24, 5.6, .24, WOOD);
  gate.box(-7.9, 5.1, -.2, 7.9, 5.55, .2, DARK).box(-8.3, 5.7, -.42, 8.3, 6, .42, WOOD, SNOW).box(-7, 4.35, -.12, 7, 4.6, .12, DARK, SNOW);
  gate.add(new Shape().ball(0, 0, 0, 8.2, .3, .5, 14, 6, SNOW), place(0, 6.05, 0));
  for (let i = -2; i <= 2; i++) gate.add(lantern(1.5), place(i * 2.2, 3.75, 0));
  const g = put(gate, 0, FINISH + 1);
  for (let i = -2; i <= 2; i++) lamps.push([g.x + i * 2.2, g.y + 3.75, g.z, 1.35]);
  for (const [a, b] of [[[-12, 2290], [-7, 2342]], [[12, 2290], [17, 2339]], [[-24, 2300], [-12, 2338]]]) {
    const p = ground(...a), q = ground(...b);
    for (let i = 0; i <= 15; i++) {
      const t = i / 15, x = mix(p[0], q[0], t), z = mix(p[2], q[2], t), y = mix(p[1] + 4.6, q[1] + 6, t) - 1.5 * Math.sin(t * Math.PI);
      all.ball(x, y, z, .075, .09, .075, 5, 4, PAPER);
      lamps.push([x, y, z, .45]);
    }
  }

  const mat = material(`
    attribute vec4 tint;
    varying vec3 vPoint, vNormal; varying vec4 vTint;
    void main() { vPoint = position; vNormal = normal; vTint = tint; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`, `
    varying vec3 vPoint, vNormal; varying vec4 vTint;
    void main() {
      vec3 toEye = cameraPosition - vPoint, toSkier = cameraPosition - uSkier;
      float along = clamp(dot(toEye, toSkier) / dot(toSkier, toSkier), 0., 1.);
      float clear = min(along < .9 ? smoothstep(.4, 2.2, length(toEye - toSkier * along)) : 1., smoothstep(3., 9., length(toEye)));
      clear = smoothstep(.3, 1., clear);
      if (clear < 1. && fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) > clear) discard;
      vec3 n = normalize(vNormal);
      if (!gl_FrontFacing) n = -n;
      float shadow = forestShadow(vPoint + n * .2);
      shadow = shadow < 0. ? 1. : shadow;
      float glow = max(0., -vTint.a);
      vec3 c = mix(paint(vTint.rgb, n, shadow, .2), snowTone(max(0., dot(n, uSun)) * shadow, .5 + .5 * n.y), max(0., vTint.a));
      float grain = texture2D(uNoise, vPoint.xy * vec2(.9, .06) + vPoint.z * .3).g;
      c *= mix(1., .72 + .56 * grain, step(abs(vTint.a), .01));
      // Lamplight warms the timber as the day goes.
      c += vTint.rgb * vec3(1., .5, .2) * uDusk * .16 * (1. - glow) * step(vTint.a, .5);
      // Paper glows brightest at its heart.
      float heart = glow > 1.1 ? .75 + .5 * abs(dot(n, normalize(toEye))) : 1.;
      c = mix(c, vTint.rgb * mix(.8, 1.22, uDusk) * heart + vec3(.1, .07, .02) * uDusk, min(1., glow));
      gl_FragColor = finish(air(c, vPoint, 330., 640.));
    }`, { side: THREE.DoubleSide });
  const geometry = all.geometry();
  geometry.computeBoundingSphere();
  scene.add(new THREE.Mesh(geometry, mat));
  shadowScene.add(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide })));

  // Pools of lamplight on the snow, and a soft halo round every flame.
  const pool = new Shape();
  for (const [x, , z, s] of lamps) {
    if (s < .6) continue;
    const r = 2.6 + 2.1 * s, from = pool.size, N = 4;
    for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
      const a = (i / N * 2 - 1), b = (j / N * 2 - 1), px = x + a * r, pz = z + b * r;
      pool.point(px, surface(px, pz) + .06, pz, 0, 1, 0, [a, b, .34 + .07 * s, 0]);
      if (i < N && j < N) { const k = from + i * (N + 1) + j; pool.face(k, k + 1, k + N + 1, k + 1, k + N + 2, k + N + 1); }
    }
  }
  const pools = new THREE.Mesh(pool.geometry(), material(`
    attribute vec4 tint; varying vec4 vTint; varying vec3 vPoint;
    void main() { vTint = tint; vPoint = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`, `
    varying vec4 vTint; varying vec3 vPoint;
    void main() {
      float r = dot(vTint.xy, vTint.xy), a = pow(max(0., 1. - r), 2.) * vTint.z * smoothstep(.15, 1., uDusk);
      a *= 1. - smoothstep(330., 520., distance(vPoint, cameraPosition));
      // Lamplight on snow: amber near the flame, melting back into the blue hour.
      gl_FragColor = finish(mix(vec3(1., .3, .12), vec3(1.05, .6, .24), smoothstep(.0, .5, a)));
      gl_FragColor.a = min(.86, a * 1.5);
    }`, { transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  pools.renderOrder = 2;
  scene.add(pools);

  const dots = new THREE.BufferGeometry(), size = { value: 900 };
  dots.setAttribute('position', new THREE.Float32BufferAttribute(lamps.flatMap(l => l.slice(0, 3)), 3));
  dots.setAttribute('big', new THREE.Float32BufferAttribute(lamps.map(l => l[3]), 1));
  const halo = new THREE.Points(dots, material(`
    attribute float big; uniform float uSize; varying float vA;
    void main() {
      vec4 p = viewMatrix * vec4(position, 1.);
      vA = smoothstep(560., 200., -p.z) * smoothstep(5., 12., length(p.xyz)); // Fades with its lamp.
      gl_PointSize = min(300., uSize * (1. + 1.7 * big) / max(1., -p.z) + 5.);
      gl_Position = projectionMatrix * p;
    }`, `
    varying float vA;
    void main() {
      float r = length(gl_PointCoord - .5) * 2., a = pow(max(0., 1. - r), 2.4) * .62;
      gl_FragColor = vec4(vec3(1., .49, .13) * a * vA * mix(.12, 1., smoothstep(.1, .9, uDusk)), 1.);
    }`, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uSize: size } }));
  halo.renderOrder = 3;
  scene.add(halo);

  // Steam and chimney smoke, rising and leaning with the breeze
  const wisps = steam.flatMap(([x, y, z, s]) => Array.from({ length: 6 }, (_, i) => [x, y, z, s, i / 6 + rng() * .1, rng()]));
  const quad = new THREE.InstancedBufferGeometry();
  quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  quad.setIndex([0, 1, 2, 0, 2, 3]);
  quad.setAttribute('from', new THREE.InstancedBufferAttribute(new Float32Array(wisps.flatMap(w => w.slice(0, 4))), 4));
  quad.setAttribute('when', new THREE.InstancedBufferAttribute(new Float32Array(wisps.flatMap(w => w.slice(4))), 2));
  quad.instanceCount = wisps.length;
  const mist = new THREE.Mesh(quad, material(`
    attribute vec4 from; attribute vec2 when;
    uniform float uTime; varying vec2 vAt; varying float vA, vS;
    void main() {
      float t = fract(when.x + uTime * .075), s = from.w;
      vec3 p = from.xyz + vec3(1.7 * t * t + sin(t * 5. + when.y * 9.) * .35, 5.4 * t, .7 * t) * s;
      vec4 v = viewMatrix * vec4(p, 1.);
      v.xy += position.xy * s * mix(.5, 2.6, t);
      vAt = position.xy; vS = when.y; vA = smoothstep(0., .15, t) * (1. - t) * .5 * smoothstep(2., 9., -v.z) * smoothstep(420., 260., -v.z);
      gl_Position = projectionMatrix * v;
    }`, `
    varying vec2 vAt; varying float vA, vS;
    void main() {
      float n = texture2D(uNoise, vAt * .14 + vS * 5. + vec2(0., -uTime * .012)).g, a = smoothstep(0., .7, 1. - dot(vAt, vAt) - (n - .3) * .9);
      gl_FragColor = finish(mix(uHaze, uLit, .5) * 1.06 + vec3(.12, .06, .02) * uDusk);
      gl_FragColor.a = a * vA;
    }`, { transparent: true, depthWrite: false }));
  mist.frustumCulled = false;
  mist.renderOrder = 3;
  scene.add(mist);
  const parts = [pools, halo, mist];
  return {
    gate: g, lamps: lamps.length,
    update(d, height, fov) {
      size.value = height / (2 * Math.tan(fov * Math.PI / 360));
      for (const p of parts) p.visible = d > 1240;
    }
  };
}
