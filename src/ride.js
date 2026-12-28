// How it feels to ski. Skis steer, edges grip, gravity does the rest.
import { clamp, damp, ease, mix } from './math.js';
import { FINISH, centre, fallLine, halfWidth, height, normal, trees, treesFrom, zoneAt } from './mountain.js';

export const STEP = 1 / 120;
const G = 9.4, FLOAT = 8.1, HUG = .17, CARVE = 1;

export function newRide() {
  const x = centre(0);
  return {
    phase: 'ready', time: 0, x, z: 0, y: height(x, 0), d: 0,
    vx: 0, vy: 0, vz: 0, speed: 0, yaw: 0, yawRate: 0, edge: 0, side: 1,
    air: false, airTime: 0, gap: 0, squash: 0, slip: 0, load: 0, slash: 0,
    flow: 0, turns: 0, jumps: 0, bestAir: 0, lastTurn: -9, peak: 0, bump: 0, zone: 0, stopTime: 0, path: []
  };
}

export function drop(r) {
  if (r.phase !== 'ready') return;
  r.phase = 'run';
  r.vz = -5;
}

const n = {};
export function step(r, input, dt, emit = () => {}) {
  if (r.phase === 'ready' || r.phase === 'done') return;
  r.time += dt;
  const home = r.phase === 'home';
  const steer = home ? 0 : clamp(input.steer || 0, -1, 1);
  const slash = home || Boolean(input.slash);
  const u = r.x - centre(r.d), w = halfWidth(r.d), over = Math.abs(u) - w;
  r.edge += (steer - r.edge) * damp(r.air ? 5 : 9.5, dt);
  r.slash += ((slash && !r.air ? 1 : 0) - r.slash) * damp(8, dt);
  r.bump *= Math.exp(-2.6 * dt);
  r.squash *= Math.exp(-6 * dt);

  // Where the skis want to point: down the run, plus however far you lean.
  let aim = Math.atan(fallLine(r.d + r.speed * .5));
  aim -= Math.sign(u) * ease(-3, 13, over) * .85;
  if (home) {
    const across = clamp((centre(r.d) + 5 - r.x) * .06, -.4, .4);
    aim += mix(across, r.side * 1.42, ease(FINISH + 5, FINISH + 13, r.d));
  } else if (slash) aim += r.side * 1.32;
  else aim += steer * CARVE * (steer * u > 0 ? 1 - ease(-6, 9, over) : 1) + gapAssist(r, steer);
  const quick = mix(9.5, 6.4, ease(7, 23, r.speed)) * (r.air ? .3 : 1) * (slash ? 1.7 : 1);
  r.yawRate += ((aim - r.yaw) * quick - r.yawRate * 5.1 * (r.air ? .7 : 1)) * dt;
  r.yaw += r.yawRate * dt;
  if (Math.abs(r.edge) > .25) r.side = Math.sign(r.edge);

  const fx = Math.sin(r.yaw), fz = -Math.cos(r.yaw);
  normal(r.x, r.z, n);
  if (!r.air) {
    const pull = -G * n.y * n.y;
    r.vx += pull * n.gx * dt;
    r.vz += pull * n.gz * dt;
    // Split momentum along and across the skis. A carved edge keeps nearly all
    // of it and simply redirects it. A slash scrubs it into flying snow.
    let along = r.vx * fx + r.vz * fz, across = -r.vx * fz + r.vz * fx;
    const before = across;
    across *= Math.exp(-mix(5.6 + 3.4 * Math.abs(r.edge), 1.9, r.slash) * dt);
    const kept = along < 0 ? 0 : mix(.96, 0, r.slash) * (before * before - across * across);
    along = Math.sign(along || 1) * Math.sqrt(along * along + Math.max(0, kept));
    const bite = Math.abs(r.edge);
    const drag = (.0049 + .0008 * bite) * (1 - .26 * r.flow) + .012 * ease(0, 14, over);
    along -= Math.sign(along) * Math.min(Math.abs(along), (.3 + drag * along * along + (home ? 5.5 : 5) * r.slash * ease(0, 3, Math.abs(along))) * dt);
    across -= Math.sign(across) * Math.min(Math.abs(across), 6.5 * r.slash * dt);
    if (!home && !slash && along < 7) along += 2.6 * (1 - along / 7) * dt;
    r.slip = across;
    r.vx = along * fx - across * fz;
    r.vz = along * fz + across * fx;
  } else {
    r.slip *= Math.exp(-3 * dt);
    r.vx += -fz * steer * 2.6 * dt;
    r.vz += fx * steer * 2.6 * dt;
  }
  r.load = r.air ? 0 : clamp(Math.abs(r.yawRate) * r.speed / 21 + Math.abs(r.slip) / 11, 0, 1.4);

  if (input.jump && !r.air && !home && r.speed > 3) {
    r.vy = Math.max(r.vy, n.gx * r.vx + n.gz * r.vz) + 4.5;
    r.y += .02 + HUG;
    takeOff(r, emit);
  }

  // Outside the run the hill gathers you back in, harder the further you stray.
  // There is no wall to hit.
  if (over > 0) r.vx -= Math.sign(u) * (Math.min(over, 14) * 1.25 + 4 * Math.max(0, over - 14)) * dt;
  if (over > 16) r.vx *= Math.exp(-3 * dt * (r.vx * u > 0 ? 1 : 0));
  r.x += r.vx * dt;
  r.z += r.vz * dt;
  hitTrees(r, emit);
  r.d = -r.z;
  r.speed = Math.hypot(r.vx, r.vz);

  // Fly when the ground falls away faster than legs can stretch.
  const ground = height(r.x, r.z);
  normal(r.x, r.z, n);
  const follow = n.gx * r.vx + n.gz * r.vz;
  r.vy -= (r.air ? FLOAT : G + (r.gap > 0 ? 7 : 0)) * dt;
  r.y += r.vy * dt;
  if (r.y <= ground) {
    const impact = Math.max(0, follow - r.vy);
    r.y = ground;
    r.vy = follow;
    if (r.air) {
      r.air = false;
      r.squash = clamp(impact / 9, .25, 1);
      r.bestAir = Math.max(r.bestAir, r.airTime);
      if (r.airTime > .45) { r.jumps++; r.flow = clamp(r.flow + .1); }
      emit('land', clamp(impact / 9, .15, 1));
      r.airTime = 0;
    }
  }
  r.gap = r.y - ground;
  if (!r.air && r.gap > HUG) takeOff(r, emit);
  if (r.air) r.airTime += dt;

  rhythm(r, dt, emit);
  const zone = zoneAt(r.d);
  if (zone > r.zone) { r.zone = zone; emit('zone', zone); }
  const last = r.path.at(-1);
  if (!last || Math.hypot(r.x - last[0], r.z - last[1]) > 1.6) r.path.push([r.x, r.z, r.air ? 1 : 0]);
  if (r.phase === 'run' && r.d >= FINISH) { r.phase = 'home'; emit('home'); }
  if (home) {
    r.stopTime += dt;
    if (r.speed < .5 || r.stopTime > 9) { r.phase = 'done'; r.vx = r.vz = r.vy = r.speed = r.load = r.slip = 0; emit('done'); }
  }
}

function takeOff(r, emit) {
  r.air = true;
  r.airTime = 0;
  emit('jump');
}

// Linked turns build flow: a little more glide, light and music.
function rhythm(r, dt, emit) {
  r.flow = clamp(r.flow - .022 * dt * (r.air ? 0 : 1));
  if (r.air) return;
  const lean = r.edge;
  if (Math.sign(lean) === Math.sign(r.peak) || Math.abs(lean) < .3) {
    if (Math.abs(lean) > Math.abs(r.peak)) r.peak = lean;
    return;
  }
  if (Math.abs(r.peak) > .5) {
    const beat = r.time - r.lastTurn;
    if (beat > .32) {
      r.turns++;
      if (beat < 3.2) r.flow = clamp(r.flow + .085);
      r.lastTurn = r.time;
      emit('turn', clamp(r.speed / 20, .2, 1));
    }
  }
  r.peak = lean;
}

// When you are not steering, the skis drift gently into the nearest gap.
function gapAssist(r, steer) {
  if (r.d < 540 || r.speed < 5) return 0;
  const fx = r.vx / r.speed, fz = r.vz / r.speed;
  let nudge = 0;
  for (let i = treesFrom(r.d - 2); i < trees.length && trees[i].d < r.d + 20; i++) {
    const t = trees[i], dx = t.x - r.x, dz = t.z - r.z, ahead = dx * fx + dz * fz;
    if (ahead < 1 || ahead > 19) continue;
    const across = -dx * fz + dz * fx;
    if (Math.abs(across) < 2.1) nudge -= Math.sign(across || 1) * (1 - Math.abs(across) / 2.1) * (1 - ahead / 19) * .62;
  }
  return clamp(nudge, -.42, .42) * (1 - .7 * Math.abs(steer));
}

// Trees never end the day. You glance off, they drop their snow, you ski on.
function hitTrees(r, emit) {
  for (let i = treesFrom(-r.z - 2); i < trees.length && trees[i].d < -r.z + 2; i++) {
    const t = trees[i], dx = r.x - t.x, dz = r.z - t.z, gap = Math.hypot(dx, dz), reach = t.r + .42;
    if (gap > reach || r.y > t.y + t.h * .8) continue;
    const nx = dx / (gap || 1), nz = dz / (gap || 1), into = r.vx * nx + r.vz * nz;
    r.x = t.x + nx * reach;
    r.z = t.z + nz * reach;
    if (into < 0) {
      // Slide round the trunk on whichever side still leads downhill.
      const hit = clamp(-into / 12), inward = r.x > centre(t.d) ? -1 : 1;
      const way = Math.abs(nx) > .45 ? Math.sign(nx) : nz > 0 ? inward : -inward;
      const keep = Math.hypot(r.vx, r.vz) * (1 - .4 * hit);
      r.vx = way * nz * keep + nx * 1.5;
      r.vz = -way * nx * keep - 1.5;
      // The skis come round with you, so the next metre is already downhill.
      r.yaw = mix(r.yaw, Math.atan2(r.vx, -r.vz), .8);
      r.yawRate *= .3;
      if (hit > .12) { r.bump = Math.max(r.bump, hit); r.flow *= 1 - .6 * hit; emit('tree', t); }
    }
  }
}
