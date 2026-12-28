// Powder in the air: billows that catch the light, crystals, and falling snow.
import * as THREE from 'three';
import { material } from './light.js';
import { clamp, mix, random } from './math.js';
import { surface } from './terrain.js';

const ROOM = 620;

export function spray(scene) {
  const rng = random(41), rand = (a, b) => mix(a, b, rng());
  const x = new Float32Array(ROOM * 3), v = new Float32Array(ROOM * 3), life = new Float32Array(ROOM), age = new Float32Array(ROOM).fill(9), size = new Float32Array(ROOM), grow = new Float32Array(ROOM), kind = new Uint8Array(ROOM), floor = new Float32Array(ROOM), seed = Float32Array.from({ length: ROOM }, rng);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const spot = new THREE.InstancedBufferAttribute(new Float32Array(ROOM * 4), 4).setUsage(THREE.DynamicDrawUsage);
  const look = new THREE.InstancedBufferAttribute(new Float32Array(ROOM * 4), 4).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('spot', spot); geometry.setAttribute('look', look);
  const mat = material(`
    attribute vec4 spot, look;
    uniform vec3 uSkier;
    varying vec2 vAt; varying vec4 vLook; varying vec3 vPoint;
    void main() {
      vAt = position.xy; vLook = look;
      vec4 p = viewMatrix * vec4(spot.xyz, 1.);
      p.xy += position.xy * spot.w;
      vPoint = spot.xyz;
      // Never let a cloud fill the lens.
      vLook.x *= smoothstep(2., 6., -p.z);
      // Billow behind and beside the skier, never across them.
      vec3 toSkier = uSkier - cameraPosition, toMe = spot.xyz - cameraPosition;
      float along = dot(toMe, toSkier) / dot(toSkier, toSkier);
      float gap = length(toMe - toSkier * along) - spot.w * .55;
      vLook.x *= mix(1., mix(.1, 1., smoothstep(.15, .95, gap)), step(along, 1.02) * step(look.w, .5));
      gl_Position = projectionMatrix * p;
    }`, `
    varying vec2 vAt; varying vec4 vLook; varying vec3 vPoint;
    void main() {
      float r = dot(vAt, vAt);
      if (r > 1.) discard;
      vec3 inView = vec3(vAt, sqrt(1. - r));
      vec3 n = normalize(vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]) * inView.x + vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]) * inView.y + vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]) * inView.z);
      vec3 eye = normalize(vPoint - cameraPosition);
      float shadow = forestShadow(vPoint);
      shadow = shadow < 0. ? 1. : mix(.12, 1., shadow);
      if (vLook.w > .5) {
        // A single crystal
        gl_FragColor = finish(mix(uHalf, uLit * 1.15, shadow));
        gl_FragColor.a = vLook.x * (1. - smoothstep(.4, 1., r));
        return;
      }
      float puff = texture2D(uNoise, vAt * .16 + vLook.y * 7.).g * .6 + texture2D(uNoise, vAt * .37 + vLook.y * 3.).g * .4;
      float body = (1. - r) * 1.25 - (puff - .28) * (1.1 + vLook.z * 1.3);
      float alpha = smoothstep(.0, mix(1.05, .5, vLook.z), body) * vLook.x;
      // Shade the plume as one soft body, not as a bag of balls.
      n = normalize(n * mix(.6, .9, vLook.z) + (puff - .5) * 1.5 + vec3(uSun.x * .15, .28, uSun.z * .15));
      float sun = dot(n, uSun), back = pow(max(0., dot(eye, uSun)), 2.);
      vec3 c = mix(uShade * .96, uHalf, smoothstep(-.6, .3, sun));
      c = mix(c, uLit * 1.04, smoothstep(.1, .72, sun + .35 * (1. - smoothstep(.1, .55, body))) * shadow);
      // Low sun shines straight through thin powder.
      c += uWarm * back * shadow * .35 * (1. - smoothstep(.2, .8, body));
      gl_FragColor = finish(c);
      gl_FragColor.a = alpha;
    }`, { transparent: true, depthWrite: false });
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  scene.add(mesh);
  let next = 0, owed = 0, alive = 0;
  const order = [], depth = new Float32Array(ROOM);

  function emit(px, py, pz, vx, vy, vz, s, g, l, k = 0) {
    const i = next; next = (next + 1) % ROOM;
    x.set([px, py, pz], i * 3); v.set([vx, vy, vz], i * 3);
    size[i] = s; grow[i] = g; life[i] = l; age[i] = 0; kind[i] = k;
    floor[i] = surface(px, pz);
  }
  return {
    get alive() { return alive; },
    clear() { age.fill(9); life.fill(1); owed = 0; },
    burst(r, power) {
      for (let i = 0; i < 18 + 30 * power; i++) {
        const a = rng() * Math.PI * 2, s = rand(1.6, 6) * (.4 + power);
        emit(r.x + Math.cos(a) * .4, r.y + .1, r.z + Math.sin(a) * .4, r.vx * .5 + Math.cos(a) * s, rand(.5, 2.6) * (.35 + power), r.vz * .5 + Math.sin(a) * s, i % 3 ? rand(.1, .24) : rand(.014, .036), i % 3 ? rand(.4, 1) : 0, rand(.5, 1.1), i % 3 ? 0 : 1);
      }
    },
    // A brushed tree lets go of its snow.
    shed(t) {
      for (let i = 0; i < 46; i++) {
        const a = rng() * 6.3, h = rand(.18, .8), r = t.h * .17 * (1 - h) + .3;
        emit(t.x + Math.cos(a) * r, t.y + t.h * h, t.z + Math.sin(a) * r, Math.cos(a) * .7, rand(-1.4, 0), Math.sin(a) * .7 - 2, i % 3 ? rand(.18, .4) : rand(.02, .045), i % 3 ? rand(.4, .9) : 0, rand(1, 2.2), i % 3 ? 0 : 1);
      }
    },
    step(r, dt) {
      const ground = !r.air && r.speed > 1.5;
      const power = ground ? clamp(r.load * 1.05 - .1, 0, 1.3) * clamp(r.speed / 15, .2, 1.15) + r.slash * .8 * clamp(r.speed / 10) : 0;
      if (ground) owed += dt * (11 * clamp(r.speed / 18) + 235 * power);
      const fx = Math.sin(r.yaw), fz = -Math.cos(r.yaw), out = Math.abs(r.slip) > 1.2 ? Math.sign(r.slip) : -Math.sign(r.edge || 1);
      while (owed > 1) {
        owed--;
        const back = rand(-.9, .7), side = out * rand(.0, .4), grain = rng() < (power < .12 ? .85 : .36), big = rng() ** 3, push = rand(.35, 1.4);
        const px = r.x + fx * back - fz * side, pz = r.z + fz * back + fx * side;
        const throwOut = out * (1 + 6 * power) * push, lift = (.5 + 3.3 * power) * rand(.45, 1.2);
        emit(px, r.y + .06, pz, r.vx * rand(.28, .5) - fz * throwOut, lift * (grain ? 1.35 : 1), r.vz * rand(.28, .5) + fx * throwOut,
          grain ? rand(.012, .034) : rand(.09, .2), grain ? 0 : rand(.16, .4) + 1.25 * big * power, rand(.35, .7) + .75 * power * (.3 * rng() + .7 * big), grain ? 1 : 0);
      }
      for (let i = 0; i < ROOM; i++) {
        if (age[i] >= life[i]) continue;
        age[i] += dt;
        const k = i * 3, drag = Math.exp(-(kind[i] ? .8 : 2.5) * dt);
        v[k] *= drag; v[k + 2] *= drag; v[k + 1] = v[k + 1] * drag - (kind[i] ? 7.5 : 2.3) * dt;
        x[k] += v[k] * dt; x[k + 1] += v[k + 1] * dt; x[k + 2] += v[k + 2] * dt;
        const low = floor[i] - 1.2 + (kind[i] ? 0 : size[i] * .3);
        if (x[k + 1] < low) { x[k + 1] = low; v[k + 1] = 0; }
      }
    },
    draw(camera) {
      order.length = 0;
      const e = camera.matrixWorldInverse.elements;
      for (let i = 0; i < ROOM; i++) if (age[i] < life[i]) {
        depth[i] = e[2] * x[i * 3] + e[6] * x[i * 3 + 1] + e[10] * x[i * 3 + 2];
        order.push(i);
      }
      order.sort((a, b) => depth[a] - depth[b]);
      alive = order.length;
      for (let j = 0; j < alive; j++) {
        const i = order[j], t = age[i] / life[i], k = i * 3;
        spot.array[j * 4] = x[k]; spot.array[j * 4 + 1] = x[k + 1]; spot.array[j * 4 + 2] = x[k + 2];
        spot.array[j * 4 + 3] = size[i] + grow[i] * (1 - (1 - t) ** 2);
        look.array[j * 4] = kind[i] ? 1 - t * t : clamp(t * 14) * (1 - t) ** 1.3 * .72;
        look.array[j * 4 + 1] = seed[i]; look.array[j * 4 + 2] = t; look.array[j * 4 + 3] = kind[i];
      }
      geometry.instanceCount = alive;
      mesh.visible = alive > 0;
      for (const a of [spot, look]) { a.clearUpdateRanges(); a.addUpdateRange(0, alive * 4); a.needsUpdate = true; }
    }
  };
}

// Air that is never quite empty: diamond dust by day, soft flakes by lantern light.
export function flurry(scene, count = 420) {
  const geometry = new THREE.BufferGeometry(), rng = random(8);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: count * 3 }, rng), 3));
  geometry.setAttribute('seed', new THREE.Float32BufferAttribute(Array.from({ length: count }, rng), 1));
  const uSize = { value: 900 };
  const mat = material(`
    attribute float seed;
    uniform float uTime, uDusk, uSize;
    varying float vGlow;
    void main() {
      vec3 box = vec3(34., 18., 34.);
      vec3 drift = vec3(uTime * (.5 + seed * .6) + sin(uTime * .7 + seed * 40.) * .6, -uTime * mix(.22, .95, uDusk) * (.6 + seed), uTime * .3);
      vec3 p = mod(position * box + drift - cameraPosition, box) - box * .5 + cameraPosition;
      vec4 at = viewMatrix * vec4(p, 1.);
      float dist = -at.z, flash = pow(.5 + .5 * sin(uTime * (2. + seed * 5.) + seed * 90.), 8.);
      vGlow = mix(flash * .95, .85, uDusk) * smoothstep(1., 4., dist) * (1. - smoothstep(12., 17., dist)) * step(seed, mix(.55, 1., uDusk));
      gl_PointSize = uSize * mix(.017, .05 + .035 * seed, uDusk) / max(dist, .5);
      gl_Position = projectionMatrix * at;
    }`, `
    varying float vGlow;
    void main() {
      float r = length(gl_PointCoord - .5);
      gl_FragColor = finish(mix(uLit * 1.1, uHaze + .25, uDusk));
      gl_FragColor.a = vGlow * (1. - smoothstep(.2, .5, r));
    }`, { transparent: true, depthWrite: false, uniforms: { uSize } });
  const points = new THREE.Points(geometry, mat);
  points.frustumCulled = false;
  points.renderOrder = 5;
  scene.add(points);
  return { size(height, fov) { uSize.value = height / (2 * Math.tan(fov * Math.PI / 360)); } };
}
