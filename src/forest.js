// Snow-laden pines, winter birches and the rime-crusted ghosts of the summit.
import * as THREE from 'three';
import { material, light } from './light.js';
import { TAU, clamp, mix, random } from './math.js';
import { trees, treesFrom } from './mountain.js';
import { Shape, hue } from './shape.js';

const NEEDLE = hue('#2a6462'), SHADOW = hue('#1b4350'), BARK = hue('#4d3b3a');

function pine(tiers, lobes, detail, girth = 1) {
  const s = new Shape(), rng = random(77);
  if (detail) s.tube([[0, -.08, 0], [0, .2, 0]], [.02, .016], 5, [...BARK, 0]);
  for (let i = 0; i < tiers; i++) {
    const t = i / tiers, r = (.2 * (1 - t) ** .8 + .018) * girth, low = mix(.09, .83, t ** .92), tall = mix(.3, .19, t) * (detail ? 1 : 5.4 / (tiers + 1.4)), spin = rng() * TAU;
    const sway = [(rng() - .5) * .012, (rng() - .5) * .012], jag = Array.from({ length: lobes }, () => .86 + .28 * rng());
    const sides = detail ? lobes * 2 : lobes;
    // tip, shoulder, bough ends, and the dark underneath
    const rows = detail ? [[.04, 1], [.5, .4], [1, 0], [.4, .13]] : [[.3, 1], [1, 0]];
    s.skin(rows.length, sides, (k, j) => {
      const [out, up] = rows[k], end = k === (detail ? 2 : 1), under = k === 3;
      const bough = detail ? j % 2 === 0 : true, lobe = jag[(detail ? j >> 1 : j) % lobes];
      let radius = r * out * (k ? lobe : 1), y = low + tall * up;
      if (!detail && !k && i === tiers - 1) { radius *= .05; y = 1.02; }
      if (end) { radius *= bough ? 1 : .74; y -= bough ? .02 : -.014; }
      const a = -(j / sides * TAU + spin), x = Math.cos(a), z = Math.sin(a);
      const snow = under ? 0 : end ? (bough ? .5 : 0) : k ? .82 : .95;
      return [x * radius + sway[0], y, z * radius + sway[1], x * (under ? .5 : 1), under ? -.8 : k === 0 ? 1.1 : .62, z * (under ? .5 : 1),
        [...(under ? SHADOW : NEEDLE), detail ? snow : under ? 0 : end ? .04 : 1.05]];
    });
  }
  return s;
}

// `slim` keeps every branch where it is but spends fewer triangles, for the shadow map.
function birch(detail, slim = false) {
  const s = new Shape(), rng = random(11), PALE = hue('#efe9e4'), TWIG = hue('#7b5c6c'), TIP = hue('#b592a4');
  const bend = y => [.035 * Math.sin(y * 3.1), y, .028 * Math.sin(y * 2.3 + 1)];
  const steps = slim ? [-.05, .32, .66, .98] : detail ? [-.05, .12, .32, .54, .76, .98] : [-.05, .45, .96];
  s.tube(steps.map(bend), steps.map(y => mix(.0165, .003, clamp(y))), detail && !slim ? 7 : 4, i => [...(steps[i] > .8 ? TWIG : PALE), 0]);
  const count = detail ? 15 : 9;
  for (let i = 0; i < count; i++) {
    const y = mix(.3, .9, (i + rng() * .6) / count), a = i * 2.4 + rng(), length = mix(.27, .1, y) * (.8 + .5 * rng());
    const from = bend(y), dx = Math.cos(a), dz = Math.sin(a), rise = .75 + .5 * rng();
    const at = t => [from[0] + dx * length * t, from[1] + length * rise * (t + .25 * t * t), from[2] + dz * length * t];
    if (detail && !slim) s.tube([from, at(.5), at(1)], [.0052, .0034, .0008], 3, [...TWIG, .001]);
    else s.tube([from, at(1)], [.0055, .001], 3, [...TWIG, .001]);
    for (let k = 0; k < (detail ? 5 : 2); k++) {
      const p = at(.35 + .6 * rng()), b = a + (rng() - .5) * 2.3, l = length * (.35 + .35 * rng()), w = detail ? .0024 : .005;
      const tip = [p[0] + Math.cos(b) * l, p[1] + l * (.35 + rng() * .8), p[2] + Math.sin(b) * l];
      if (slim && k > 2) continue;
      const i0 = s.point(p[0] - w, p[1], p[2] + w, dx, .6, dz, [...TWIG, .001]), i1 = s.point(p[0] + w, p[1], p[2] - w, dx, .6, dz, [...TWIG, .001]);
      s.face(i0, i1, s.point(...tip, dx, .8, dz, [...TIP, .001]));
    }
  }
  return s;
}

const PLACE = /* glsl */`
  attribute vec4 spot, look;
  vec3 stand(vec3 p) {
    p.xz *= spot.w * look.z; p.y *= spot.w;
    return vec3(p.x * look.x - p.z * look.y, p.y, p.x * look.y + p.z * look.x) + spot.xyz;
  }`;

export function forest(scene, shadowScene) {
  const paintwork = material(`
    attribute vec4 tint;
    ${PLACE}
    varying vec3 vPoint, vNormal; varying vec4 vTint; varying float vVary, vUp;
    void main() {
      vPoint = stand(position);
      vNormal = vec3(normal.x * look.x - normal.z * look.y, normal.y, normal.x * look.y + normal.z * look.x);
      vTint = tint; vVary = look.w; vUp = position.y * spot.w;
      gl_Position = projectionMatrix * viewMatrix * vec4(vPoint, 1.);
    }`, `
    varying vec3 vPoint, vNormal; varying vec4 vTint; varying float vVary, vUp;
    uniform float uBark, uCrust;
    void main() {
      vec3 toEye = cameraPosition - vPoint, toSkier = cameraPosition - uSkier;
      float dist = length(toEye);
      // Anything between you and the skier thins out like breath on glass.
      float along = clamp(dot(toEye, toSkier) / dot(toSkier, toSkier), 0., 1.);
      float clear = along < .93 ? smoothstep(.7, 2.8, length(toEye - toSkier * along)) : 1.;
      clear = min(clear, smoothstep(2.4, 8.5, dist));
      clear = smoothstep(.3, 1., clear);
      if (clear < 1. && fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) > clear) discard;
      vec3 n = normalize(vNormal);
      if (uBark > .5 && !gl_FrontFacing) n = -n;
      float shadow = forestShadow(vPoint + n * .25);
      shadow = shadow < 0. ? 1. : mix(1., shadow, 1. - smoothstep(70., 118., distance(uSkier.xz, vPoint.xz)));
      vec3 albedo = vTint.rgb * mix(.82, 1.22, vVary);
      float snow = vTint.a;
      if (uBark > .5) {
        if (vTint.r > .6) {
          float ring = texture2D(uNoise, vec2(atan(n.x, n.z) * .09 + vVary, vUp * .62 + vVary * 7.)).g;
          albedo = mix(albedo, vec3(.075, .06, .075), smoothstep(.57, .63, ring) * (1. - smoothstep(25., 70., dist)));
          snow = smoothstep(.35, -.25, vUp) * .9;
        } else snow = smoothstep(.45, .85, n.y) * .8;
      } else {
        float rag = texture2D(uNoise, vec2(vUp * .23 + vVary * 3., (vPoint.x + vPoint.z) * .21)).g - .5;
        snow = smoothstep(.4, .58, snow * uCrust + rag * .7);
      }
      float sun = dot(n, uSun);
      vec3 c = mix(paint(albedo, n, shadow, .25), snowTone(max(0., sun * .82 + .1) * shadow, .55 + .45 * n.y), snow);
      // Light passes through frosted edges on the sunny side.
      float rim = pow(1. - abs(dot(n, toEye / dist)), 3.) * max(0., dot(-toEye / dist, uDisc));
      c += uWarm * rim * .42 * shadow * (1. - uDusk * .6);
      gl_FragColor = finish(air(c, vPoint, 210., 520.));
    }`, { uniforms: { uBark: { value: 0 }, uCrust: { value: 1 } } });
  const bark = paintwork.clone();
  bark.uniforms = { ...light, uBark: { value: 1 }, uCrust: { value: 1 } };
  bark.side = THREE.DoubleSide;
  // Up high the wind plasters everything white.
  const crust = paintwork.clone();
  crust.uniforms = { ...light, uBark: { value: 0 }, uCrust: { value: 1.75 } };
  const depth = new THREE.ShaderMaterial({ side: THREE.DoubleSide, colorWrite: false,
    vertexShader: `${PLACE} void main() { gl_Position = projectionMatrix * viewMatrix * vec4(stand(position), 1.); }`,
    fragmentShader: 'void main() { gl_FragColor = vec4(1.); }' });

  function crowd(shape, mat, room, world, shadow = false) {
    const geometry = shape.geometry(true);
    const spot = new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4), look = new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4);
    spot.setUsage(THREE.DynamicDrawUsage); look.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('spot', spot);
    geometry.setAttribute('look', look);
    const mesh = new THREE.Mesh(geometry, shadow ? depth : mat);
    mesh.frustumCulled = false;
    world.add(mesh);
    let count = 0;
    return {
      clear() { count = 0; },
      add(t) {
        if (count >= room) return;
        spot.array.set([t.x, t.y, t.z, t.h], count * 4);
        look.array.set([Math.cos(t.yaw), Math.sin(t.yaw), .86 + .3 * t.tint, t.tint], count * 4);
        count++;
      },
      done() {
        geometry.instanceCount = count;
        mesh.visible = count > 0;
        spot.clearUpdateRanges(); look.clearUpdateRanges();
        spot.addUpdateRange(0, count * 4); look.addUpdateRange(0, count * 4);
        spot.needsUpdate = look.needsUpdate = true;
        return count;
      }
    };
  }
  const near = [crowd(pine(7, 7, true), paintwork, 260, scene), crowd(birch(true), bark, 200, scene), crowd(pine(6, 7, true, 1.6), crust, 160, scene)];
  const far = [crowd(pine(4, 6, false), paintwork, 2200, scene), crowd(birch(false), bark, 500, scene), crowd(pine(4, 6, false, 1.6), crust, 400, scene)];
  const cast = [crowd(pine(4, 7, false), null, 420, shadowScene, true), crowd(birch(true, true), null, 200, shadowScene, true), crowd(pine(3, 6, false, 1.75), null, 120, shadowScene, true)];
  const ahead = new THREE.Vector3(), p = new THREE.Vector3();
  let drawn = 0;
  return {
    get drawn() { return drawn; },
    show(camera, reach = 480, close = 46) {
      camera.getWorldDirection(ahead);
      const flat = Math.hypot(ahead.x, ahead.z) || 1, fx = ahead.x / flat, fz = ahead.z / flat;
      const half = Math.tan(camera.fov * Math.PI / 360) * camera.aspect * 1.12 / camera.zoom;
      for (const c of near) c.clear();
      for (const c of far) c.clear();
      const cd = -camera.position.z;
      drawn = 0;
      for (let i = treesFrom(cd - reach); i < trees.length && trees[i].d < cd + reach; i++) {
        const t = trees[i];
        p.set(t.x - camera.position.x, 0, t.z - camera.position.z);
        const front = p.x * fx + p.z * fz, across = Math.abs(p.z * fx - p.x * fz);
        if (front < -6 || front > reach || across > front * half + 9) continue;
        const away = Math.hypot(p.x, p.z);
        // Further back the forest is thinned, and each tree drawn a touch wider.
        if (away > 180 && t.tint > 1.16 - (away - 180) / 370) continue;
        (away < close ? near : far)[t.kind].add(t);
        drawn++;
      }
      for (const c of near) c.done();
      for (const c of far) c.done();
    },
    castFrom(x, z, reach) {
      for (const c of cast) c.clear();
      for (let i = treesFrom(-z - reach); i < trees.length && trees[i].d < -z + reach; i++) {
        const t = trees[i];
        if (Math.abs(t.x - x) < reach) cast[t.kind].add(t);
      }
      for (const c of cast) c.done();
    }
  };
}
