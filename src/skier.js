// The skier. One soft body, re-posed every frame from springs and simple
// two-bone limbs, so hips, knees, hands and scarf all follow the turn.
import * as THREE from 'three';
import { material, light } from './light.js';
import { TAU, clamp, damp, ease, mix } from './math.js';
import { fallLine } from './mountain.js';
import { Shape, hue } from './shape.js';
import { surface } from './terrain.js';

const RED = [...hue('#e8392b'), 0], EMBER = [...hue('#f25a3c'), 0], NAVY = [...hue('#1b3a5e'), 0], DEEP = [...hue('#12283f'), 0];
const SUNNY = [...hue('#ffc02e'), 0], CREAM = [...hue('#fff6e8'), 0], SKIN = [...hue('#f0b790'), 0], HAIR = [...hue('#6a3a26'), 0];
const BLUE = [...hue('#1496d4'), 0], LENS = [...hue('#ff9a3d'), -.35], STEEL = [...hue('#8fa3b5'), 0];

const pool = Array.from({ length: 1200 }, () => new THREE.Vector3());
let used = 0;
const V = (x = 0, y = 0, z = 0) => pool[used++ % pool.length].set(x, y, z);
const sum = (o, ...pairs) => { const p = V().copy(o); for (let i = 0; i < pairs.length; i += 2) p.addScaledVector(pairs[i], pairs[i + 1]); return p; };
const lerp = (a, b, t) => V().lerpVectors(a, b, t);

function spring(k, c) {
  let x = 0, v = 0;
  return { get x() { return x; }, set(n) { x = n; v = 0; }, kick(n) { v += n; }, to(aim, dt) {
    for (let t = dt; t > 0; t -= 1 / 90) { const h = Math.min(t, 1 / 90); v += ((aim - x) * k - v * c) * h; x += v * h; }
    return x;
  } };
}

function ski() {
  const s = new Shape(), steps = 13, plan = [];
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1), z = mix(.82, -.98, t);
    // Waist, wide powder shovel, and a tip that floats up out of the snow.
    const w = Math.max(.02, (.052 + .024 * Math.abs(2 * t - .85) ** 1.6) * ease(-.03, .06, t) ** .5 * ease(1.03, .9, t) ** .5);
    plan.push([z, w, .018 + .19 * ease(.8, 1.02, t) ** 1.5 + .05 * ease(.07, -.02, t)]);
  }
  for (let i = 0; i < steps - 1; i++) {
    const [z0, w0, y0] = plan[i], [z1, w1, y1] = plan[i + 1], tint = i > 9 ? NAVY : i > 7 || i < 2 ? CREAM : SUNNY;
    s.poly([[-w0, y0 + .02, z0], [w0, y0 + .02, z0], [w1, y1 + .02, z1], [-w1, y1 + .02, z1]], tint);
    s.poly([[w0, y0 - .005, z0], [w1, y1 - .005, z1], [w1, y1 + .02, z1], [w0, y0 + .02, z0]], NAVY);
    s.poly([[-w1, y1 - .005, z1], [-w0, y0 - .005, z0], [-w0, y0 + .02, z0], [-w1, y1 + .02, z1]], NAVY);
    s.poly([[w0, y0 - .005, z0], [-w0, y0 - .005, z0], [-w1, y1 - .005, z1], [w1, y1 - .005, z1]], BLUE);
  }
  s.ball(0, .1, -.03, .062, .075, .15, 10, 6, CREAM);
  s.tube([[0, .1, .03], [0, .24, .0], [0, .33, -.035]], [.07, .072, .076], 9, (i) => i === 1 ? BLUE : CREAM);
  s.box(-.04, .035, -.16, .04, .07, .14, DEEP);
  return s;
}
function head() {
  const s = new Shape();
  s.ball(0, 0, 0, .118, .135, .122, 12, 9, (x, y, z) => z > .25 && y < .35 ? HAIR : SKIN);
  s.ball(0, -.055, .035, .118, .1, .1, 12, 7, HAIR);
  s.skin(6, 14, (i, j) => {
    const [r, y] = [[.127, .012], [.142, .022], [.142, .066], [.128, .074], [.1, .135], [.02, .168]][i], a = -j / 14 * TAU;
    return [Math.cos(a) * r, y, Math.sin(a) * r + .006, Math.cos(a), i < 1 ? -.6 : i > 3 ? 1.1 : .1, Math.sin(a), i < 3 ? BLUE : CREAM];
  });
  s.ball(0, .205, .012, .056, .056, .056, 9, 7, CREAM);
  s.skin(4, 9, (i, j) => {
    const a = mix(-1.25, 1.25, j / 9), y = [-.05, -.045, .02, .028][i], r = [.118, .143, .143, .122][i];
    return [Math.sin(a) * r, y, -Math.cos(a) * r, Math.sin(a), 0, -Math.cos(a), i === 0 || i === 3 || j < 1 || j > 8 ? DEEP : LENS];
  }, false);
  return s;
}
function pole() {
  const s = new Shape();
  s.ball(0, 0, 0, .05, .056, .054, 9, 6, SUNNY);
  s.tube([[0, .09, 0], [0, -1.02, 0]], [.012, .008], 5, STEEL);
  s.tube([[0, .1, 0], [0, -.04, 0]], [.019, .017], 6, DEEP);
  s.tube([[0, -.93, 0], [0, -.945, 0]], [.05, .012], 7, DEEP);
  return s;
}

const parts = { ski: ski(), head: head(), pole: pole() };
const LEG = 10, ARM = 9, BODY = 11, SCARF = 11;

export function skier(scene, shadowScene) {
  const skinned = [], position = [], normal = [], tint = [], index = [];
  function skin(rings, sides, colour) {
    const from = position.length / 3;
    for (let i = 0; i < rings; i++) for (let s = 0; s < sides; s++) {
      position.push(0, 0, 0); normal.push(0, 1, 0); tint.push(...colour(i / (rings - 1), s / sides));
      if (i < rings - 1) { const a = from + i * sides + s, b = from + i * sides + (s + 1) % sides; index.push(a, b, a + sides, b, b + sides, a + sides); }
    }
    return { from, rings, sides };
  }
  function rigid(shape) {
    const from = position.length / 3;
    position.push(...shape.position); normal.push(...shape.normal); tint.push(...shape.tint);
    for (const i of shape.index) index.push(i + from);
    return { from, shape, n: shape.size };
  }
  const legs = [skin(LEG, 10, () => NAVY), skin(LEG, 10, () => NAVY)];
  const body = skin(BODY, 14, t => t < .1 ? DEEP : t > .72 ? EMBER : RED);
  const arms = [skin(ARM, 9, t => t > .93 ? DEEP : t < .3 ? EMBER : RED), skin(ARM, 9, t => t > .93 ? DEEP : t < .3 ? EMBER : RED)];
  const wrap = skin(5, 12, () => SUNNY);
  const skis = [rigid(parts.ski), rigid(parts.ski)], poles = [rigid(parts.pole), rigid(parts.pole)], skull = rigid(parts.head);
  const solid = index.length;
  const scarf = [skin(SCARF, 4, t => t > .86 ? CREAM : SUNNY), skin(SCARF, 4, t => t > .86 ? CREAM : SUNNY)];
  const geometry = new THREE.BufferGeometry(), P = new Float32Array(position), N = new Float32Array(normal);
  geometry.setAttribute('position', new THREE.BufferAttribute(P, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('normal', new THREE.BufferAttribute(N, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 4));
  geometry.setIndex(index);

  const mat = material(`
    attribute vec4 tint;
    varying vec3 vPoint, vNormal; varying vec4 vTint;
    void main() {
      vec4 p = modelMatrix * vec4(position, 1.);
      vPoint = p.xyz; vNormal = normal; vTint = tint;
      gl_Position = projectionMatrix * viewMatrix * p;
    }`, `
    varying vec3 vPoint, vNormal; varying vec4 vTint;
    void main() {
      vec3 n = normalize(vNormal), v = normalize(cameraPosition - vPoint);
      if (!gl_FrontFacing) n = -n;
      float shadow = forestShadow(vPoint + n * .1);
      shadow = shadow < 0. ? 1. : shadow;
      float self = figureShadow(vPoint + n * .05);
      vec3 c = paint(vTint.rgb, n, shadow * self, .3);
      // Snow throws light back up, and the low sun draws a bright edge.
      c += vTint.rgb * uHalf * (.3 + .28 * max(0., -n.y));
      float edge = pow(1. - max(0., dot(n, v)), 2.6);
      c += uWarm * edge * (.12 + .75 * smoothstep(-.2, .7, dot(n, uSun)) * shadow) * (1. - .55 * uDusk);
      // Hold on to the true colour of the clothes, so red stays red at dusk.
      const vec3 grey = vec3(.3, .55, .15);
      c = mix(c, vTint.rgb * dot(c, grey) / max(.03, dot(vTint.rgb, grey)), .5);
      c += vTint.rgb * max(0., -vTint.a) * 1.3;
      gl_FragColor = finish(c);
    }`, { side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geometry, mat), outline = new THREE.BufferGeometry(), cast = new THREE.Mesh(outline, new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }));
  // The scarf is left out of the shadow, where it only muddles the silhouette.
  outline.setAttribute('position', geometry.attributes.position);
  outline.setIndex(index.slice(0, solid));
  mesh.frustumCulled = cast.frustumCulled = false;
  scene.add(mesh); shadowScene.add(cast);

  const side = new THREE.Vector3(), front = new THREE.Vector3(), along = new THREE.Vector3(), out = new THREE.Vector3();
  function sweep(part, points, radii, guide, flat = 1) {
    let k = part.from * 3;
    for (let i = 0; i < part.rings; i++) {
      along.subVectors(points[Math.min(i + 1, part.rings - 1)], points[Math.max(i - 1, 0)]).normalize();
      const g = Array.isArray(guide) ? guide[i] : guide;
      side.copy(g).addScaledVector(along, -g.dot(along)).normalize();
      front.crossVectors(along, side);
      const r = radii[i], rf = r * (Array.isArray(flat) ? flat[i] : flat);
      for (let s = 0; s < part.sides; s++) {
        const a = s / part.sides * TAU, c = Math.cos(a), d = Math.sin(a);
        out.copy(side).multiplyScalar(c * rf).addScaledVector(front, d * r);
        P[k] = points[i].x + side.x * c * r + front.x * d * rf; P[k + 1] = points[i].y + side.y * c * r + front.y * d * rf; P[k + 2] = points[i].z + side.z * c * r + front.z * d * rf;
        out.normalize();
        N[k] = out.x; N[k + 1] = out.y; N[k + 2] = out.z;
        k += 3;
      }
    }
  }
  function set(part, o, x, y, z, scale = 1) {
    const p = part.shape.position, m = part.shape.normal;
    let k = part.from * 3;
    for (let i = 0; i < part.n * 3; i += 3, k += 3) {
      const a = p[i] * scale, b = p[i + 1] * scale, c = p[i + 2] * scale;
      P[k] = o.x + x.x * a + y.x * b + z.x * c; P[k + 1] = o.y + x.y * a + y.y * b + z.y * c; P[k + 2] = o.z + x.z * a + y.z * b + z.z * c;
      N[k] = x.x * m[i] + y.x * m[i + 1] + z.x * m[i + 2]; N[k + 1] = x.y * m[i] + y.y * m[i + 1] + z.y * m[i + 2]; N[k + 2] = x.z * m[i] + y.z * m[i + 1] + z.z * m[i + 2];
    }
  }
  function joint(a, c, l1, l2, hint) {
    const d = V().subVectors(c, a), n = clamp(d.length(), .05, (l1 + l2) * .999);
    d.normalize();
    const x = (n * n + l1 * l1 - l2 * l2) / (2 * n), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    const up = V().copy(hint).addScaledVector(d, -hint.dot(d)).normalize();
    return sum(a, d, x, up, h);
  }
  const chain = (a, b, c, rings) => Array.from({ length: rings }, (_, i) => {
    // Rounded through the joint rather than hinged.
    const t = i / (rings - 1), p = lerp(a, b, clamp(t * 2)), q = lerp(b, c, clamp(t * 2 - 1)), w = lerp(a, c, t);
    return (t < .5 ? p : q).lerp(w, .3 * Math.exp(-(((t - .5) / .16) ** 2)));
  });

  const lean = spring(70, 13), crouch = spring(95, 13), twist = spring(60, 13), bank = spring(60, 11), reach = spring(80, 11), open = spring(90, 12), cheer = spring(30, 8), look = spring(16, 7), plant = spring(130, 15);
  const strands = [0, 1].map(() => Array.from({ length: SCARF }, (_, i) => ({ p: new THREE.Vector3(0, 0, i * .09), q: new THREE.Vector3(0, 0, i * .09) })));
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), neck = new THREE.Vector3(), wind = new THREE.Vector3(), root = new THREE.Vector3(), lastRoot = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0), hands = [new THREE.Vector3(), new THREE.Vector3()], feet = [new THREE.Vector3(), new THREE.Vector3()];
  let style = 0, warm = false;

  return {
    mesh, hands, feet,
    turn(sideways) { plant.kick(sideways * 9); },
    pose(r, dt, time) {
      used = 0;
      dt = Math.min(dt, .1);
      root.set(r.x, r.y, r.z);
      const fast = ease(3, 17, r.speed), air = r.air && r.airTime > .1 ? 1 : 0, still = r.phase === 'ready', done = r.phase === 'done';
      if (r.air && r.airTime < .05) style = r.jumps % 3;
      const e = r.edge * (1 - r.slash) + r.side * -.75 * r.slash;
      lean.to(e * .66 * fast * (air ? .25 : 1), dt);
      crouch.to(still || done ? .06 : air ? mix(.75, .3, ease(.12, .5, r.airTime)) : .3 + .24 * Math.abs(e) + .8 * r.squash + .12 * fast - .16 * clamp(1 - Math.abs(r.edge) * 2) + .18 * r.slash, dt);
      open.to(air * ease(.08, .26, r.airTime), dt);
      cheer.to(done && r.time - r.stopTime > 0 && r.cheer ? 1 : 0, dt);
      reach.to(e * fast, dt);
      bank.to(clamp(r.yawRate * .11, -.35, .35), dt);
      plant.to(0, dt);
      const run = Math.atan(fallLine(r.d + 8));
      twist.to(still || done ? 0 : clamp(run - r.yaw, -1.4, 1.4) * .62, dt);
      look.to(still ? .34 * Math.sin(time * .37) + .2 * Math.sin(time * .83) : done ? .3 * Math.sin(time * .5) : 0, dt);

      // The slope under the skis sets the frame everything else is built from.
      const fx = Math.sin(r.yaw), fz = -Math.cos(r.yaw), s = .55;
      const yf = surface(r.x + fx * s, r.z + fz * s), yb = surface(r.x - fx * s, r.z - fz * s), yr = surface(r.x - fz * s, r.z + fx * s), yl = surface(r.x + fz * s, r.z - fx * s);
      const settle = damp(r.air ? 3 : 24, dt), pitch = r.air ? clamp(r.vy / Math.max(6, r.speed), -.6, .2) * .8 : (yf - yb) / (2 * s), tilt = r.air ? 0 : (yr - yl) / (2 * s);
      if (!warm) { warm = true; this.pitch = pitch; this.tilt = tilt; lean.set(0); crouch.set(.1); }
      this.pitch += (pitch - this.pitch) * settle; this.tilt += (tilt - this.tilt) * settle;
      const F = V(fx, this.pitch, fz).normalize(), R = V(-fz, this.tilt, fx).normalize(), U = V().crossVectors(R, F).normalize();
      R.crossVectors(F, U).normalize();
      const L = lean.x, c = crouch.x, o = open.x, star = style === 0 ? 1 : 0, grab = style === 1 ? 1 : 0;
      const breathe = still || done ? Math.sin(time * 1.9) * .008 : 0;

      // Skis: rolled on edge, inside ski leading, wide apart when flying.
      const wide = mix(.155, .42 * star + .16, o), hipHigh = 1.02 - .4 * c - .05 * Math.abs(L) + breathe, K = [];
      for (let i = 0; i < 2; i++) {
        const q = i ? 1 : -1, inside = Math.sign(L) === q ? 1 : -1;
        const f = V().addScaledVector(R, q * wide).addScaledVector(F, inside * .17 * Math.abs(L) + q * o * (style === 2 ? .3 : 0)).addScaledVector(U, o * (.1 + .16 * grab) + .035);
        const roll = -L * 1.05 + q * o * star * -.3, splay = q * o * star * .42 + (still ? q * .07 : 0);
        const kx = V().copy(F).multiplyScalar(Math.cos(splay)).addScaledVector(R, Math.sin(splay)).addScaledVector(U, o * .16).normalize();
        const rr = V().copy(R).multiplyScalar(Math.cos(roll)).addScaledVector(U, Math.sin(roll));
        rr.addScaledVector(kx, -rr.dot(kx)).normalize();
        const uu = V().crossVectors(rr, kx).normalize();
        Z.copy(kx).negate();
        set(skis[i], f, rr, uu, Z);
        feet[i].copy(f).add(root);
        K.push({ ankle: sum(f, uu, .27, kx, .045), up: uu, f: kx });
      }

      // Hips swing inside the turn; shoulders stay level and face downhill.
      const turnBody = r.yaw + twist.x, bx = Math.sin(turnBody), bz = -Math.cos(turnBody);
      const upright = V().copy(U).lerp(UP, .62).normalize();
      const hip = V().addScaledVector(upright, hipHigh * Math.cos(L * .95)).addScaledVector(R, Math.sin(L) * hipHigh * .86).addScaledVector(F, -.05 - .2 * c);
      const BF = V(bx, this.pitch * .5, bz).normalize(), BR = V(-bz, -Math.sin(L) * .32 - bank.x * .4, bx).normalize();
      const PR = V().copy(R).lerp(BR, .5).normalize();
      const spine = V().copy(upright).addScaledVector(BF, .12 + .5 * c - .12 * o + .06 * fast).addScaledVector(BR, Math.sin(L) * .42).normalize();
      const chest = sum(hip, spine, .4), collar = sum(chest, spine, .16);
      const CF = V().copy(BF).addScaledVector(spine, -BF.dot(spine)).normalize();

      for (let i = 0; i < 2; i++) {
        const q = i ? 1 : -1, h = sum(hip, PR, q * .082), hint = sum(K[i].f, PR, q * .22, U, .18);
        const knee = joint(h, K[i].ankle, .44, .44, hint);
        sweep(legs[i], chain(h, knee, K[i].ankle, LEG), [.105, .104, .1, .094, .09, .086, .082, .084, .094, .098], PR, 1);
      }
      {
        const pts = [], rad = [.12, .178, .172, .16, .162, .174, .188, .196, .182, .122, .066], flat = [.82, .8, .8, .8, .8, .78, .76, .74, .74, .82, .95], guides = [];
        for (let i = 0; i < BODY; i++) {
          const t = i / (BODY - 1), p = sum(hip, spine, i ? mix(-.12, .585, t) : -.06);
          p.addScaledVector(CF, -.035 * Math.sin(t * Math.PI) * (.4 + c));
          pts.push(p); guides.push(V().lerpVectors(PR, BR, ease(.1, .8, t)));
        }
        sweep(body, pts, rad, guides, flat);
      }

      // Arms ride out front for balance, poles sweep behind.
      const lift = cheer.x;
      for (let i = 0; i < 2; i++) {
        const q = i ? 1 : -1, shoulder = sum(chest, BR, q * .15, spine, .1), outer = reach.x * -q;
        const hand = sum(chest, BR, q * (.36 + .1 * fast + .07 * outer), CF, .3 + .1 * outer + .1 * c, UP, -.23 + .08 * outer + breathe * 2);
        hand.addScaledVector(CF, Math.max(0, plant.x * q) * .3).addScaledVector(UP, -Math.max(0, plant.x * q) * .16);
        if (still || done) hand.addScaledVector(CF, .02).addScaledVector(UP, -.06).addScaledVector(BR, q * .02);
        if (o > .01) {
          const wave = Math.sin(time * 9 + i * 2.4) * .06;
          const fly = sum(chest, BR, q * .64, UP, .3 + wave - q * bank.x * .5, CF, .12);
          if (grab && i === 0) fly.copy(K[0].ankle).addScaledVector(R, -.08).addScaledVector(U, .06).addScaledVector(F, .12);
          hand.lerp(fly, clamp(o));
        }
        if (lift > .01) hand.lerp(sum(chest, BR, q * (.34 + .05 * Math.sin(time * 6 + i)), UP, .62 + .04 * Math.sin(time * 7 + i * 2), CF, .1), clamp(lift));
        const elbow = joint(shoulder, hand, .3, .29, sum(V().copy(BR).multiplyScalar(q * .9), UP, -.75, CF, -.45));
        sweep(arms[i], chain(shoulder, elbow, hand, ARM), [.012, .082, .084, .078, .073, .069, .066, .064, .05], CF, 1);
        const rest = V().copy(UP).multiplyScalar(-1).addScaledVector(CF, still || done ? -.05 : -(.55 + .75 * fast)).addScaledVector(BR, q * (.16 + .12 * o));
        rest.addScaledVector(CF, Math.max(0, plant.x * q) * 1.4);
        if (lift > .01) rest.lerp(V().copy(UP).multiplyScalar(.9).addScaledVector(BR, q * .55), clamp(lift));
        const down = rest.normalize();
        Y.copy(down).negate(); X.crossVectors(Y, CF).normalize(); Z.crossVectors(X, Y);
        set(poles[i], hand, X, Y, Z);
        hands[i].copy(hand).add(root);
      }

      // Eyes stay on the line.
      const gaze = mix(r.yaw, run, .45) + r.edge * .22 + look.x, gx = Math.sin(gaze), gz = -Math.cos(gaze);
      const crown = sum(collar, UP, .175, CF, .035 + .04 * c);
      Z.set(-gx, .1 + .1 * c, -gz).normalize(); X.crossVectors(UP, Z).normalize(); X.y -= Math.sin(L) * .16; X.normalize(); Y.crossVectors(Z, X);
      set(skull, crown, X, Y, Z, 1.12);
      const wr = [], base = sum(collar, UP, -.035);
      for (let i = 0; i < 5; i++) wr.push(sum(base, UP, i * .032, CF, .012));
      sweep(wrap, wr, [.06, .108, .122, .108, .06], BR, .95);

      // The scarf is a small rope of its own, trailing in the wind of the run.
      neck.copy(base).addScaledVector(CF, -.095).addScaledVector(UP, .045);
      wind.set(-r.vx, -r.vy * .7, -r.vz).multiplyScalar(1.15);
      wind.x += 2.1 + Math.sin(time * 1.3) * .9; wind.z += 1.1 + Math.sin(time * .9 + 1) * .7;
      const move = V().subVectors(root, lastRoot); lastRoot.copy(root);
      const h = clamp(dt, .001, 1 / 30);
      strands.forEach((strand, k) => {
        const anchor = sum(neck, BR, (k ? 1 : -1) * .032);
        for (let j = 0; j < SCARF; j++) {
          const n = strand[j];
          if (j === 0) { n.p.copy(anchor); n.q.copy(anchor); continue; }
          const vel = V().subVectors(n.p, n.q).multiplyScalar(Math.exp(-3.4 * h));
          n.q.copy(n.p);
          const flap = Math.sin(time * (11 + 3 * k) - j * 1.05 + k * 2) * (.5 + .06 * r.speed) * j / SCARF;
          n.p.add(vel).addScaledVector(wind, h * h * 9).addScaledVector(BR, flap * h * h * 60).addScaledVector(UP, h * h * (-9 + flap * 34));
          if (move.lengthSq() > 9) n.p.copy(anchor);
        }
        const seg = k ? .083 : .1;
        for (let it = 0; it < 5; it++) for (let j = 1; j < SCARF; j++) {
          const a = strand[j - 1].p, b = strand[j].p, d = V().subVectors(b, a), n = d.length() || 1, fix = (n - seg) / n;
          if (j === 1) b.addScaledVector(d, -fix); else { a.addScaledVector(d, fix * .5); b.addScaledVector(d, -fix * .5); }
        }
        // Keep it off the pack of the back and out of the snow.
        for (let j = 1; j < SCARF; j++) {
          const p = strand[j].p, ground = surface(root.x + p.x, root.z + p.z) - root.y + .08;
          if (p.y < ground) p.y = ground;
        }
        sweep(scarf[k], strand.map(n => n.p), strand.map((_, j) => mix(.035, .062, ease(0, .4, j / SCARF)) * (j === SCARF - 1 ? .9 : 1)), sum(V().copy(UP).multiplyScalar(.8), BR, .5), .16);
      });

      mesh.position.copy(root); cast.position.copy(root);
      geometry.attributes.position.needsUpdate = geometry.attributes.normal.needsUpdate = true;
      light.uSkier.value.copy(root).y += .95;
    }
  };
}
