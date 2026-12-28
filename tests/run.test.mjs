import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { CHUTE, dailyGates, drop, fork, grade, heading, LENGTH, position, STEP, width } from '../src/course.js';
import { ghostAt, newRun, reference, start, step } from '../src/run.js';
import { rangeAt, sample, summit } from '../src/land.js';
import { mixLevels } from '../src/audio.js';

const gates = dailyGates('2026-01-20');
const near = (x, y, e = .001) => assert.ok(Math.abs(x - y) < e, x + ' ≈ ' + y);
function ride(driver, stop = r => r.phase === 'finish', r = newRun(), events = []) {
  start(r);
  for (let i = 0; i < 26000 && !stop(r); i++) step(r, driver(r), STEP, gates, null, t => events.push(t));
  assert.ok(stop(r));
  return r;
}

test('three equal sections end in an exactly level 216 metre drop', () => {
  assert.equal(LENGTH, 360 * 3);
  near(drop(0), 0);
  near(grade(70), .32);
  near(drop(LENGTH), 216);
  near(drop(LENGTH + 45), 216);
  assert.ok(Math.max(...Array.from({ length: 360 }, (_, s) => heading(s))) > 2.4);
  assert.equal(fork(365), 1);
  near(fork(735), 0);
  assert.ok(width(392) > 2 * width(905));
});

test('the centreline runs at unit speed with orthogonal edges', () => {
  for (let s = 1; s < LENGTH; s += 7) {
    const [x,,z] = position(s, 0);
    const [a,,b] = position(s + 1, 0);
    const [u,,v] = position(s, 1);
    near(Math.hypot(a - x, b - z), 1);
    near((a - x) * (u - x) + (b - z) * (v - z), 0, .011);
  }
});

test('the upper line joins seamlessly after 200 m of 28% powder', () => {
  near(drop(CHUTE, true), -18);
  near(grade(CHUTE + 100, true), .28);
  near(drop(CHUTE + 200 - .0001, true), drop(136));
  const r = newRun();
  start(r, true);
  for (let t = 0; t < 9.02; t += STEP) step(r, {}, STEP, gates);
  assert.equal(r.phase, 'ready');
  assert.equal(r.s, CHUTE);
  assert.equal(r.time, 0);
  ride(() => ({ tuck: true }), undefined, r);
  assert.ok(r.time > 38 && r.time < 46);
});

test('UTC daily seed repeats exactly, varies by day and alternates colours and sides', () => {
  assert.deepEqual(gates, dailyGates('2026-01-20'));
  assert.notDeepEqual(gates, dailyGates('2026-01-21'));
  assert.equal(gates.length, 8);
  gates.forEach((g, i) => {
    assert.equal(g.blue, !!(i % 2));
    assert.equal(g.x > -10, g.blue);
    assert.ok(g.s > 360 && g.s < 720);
    near(reference(gates, g.s).x, g.x);
  });
});

test('holding tuck runs in 38–46 seconds and coasting stops the timer', () => {
  const r = ride(() => ({ tuck: true }));
  assert.ok(r.time >= 38 && r.time <= 46);
  const t = r.time;
  step(r, {}, STEP, gates);
  assert.equal(r.time, t);
  assert.ok(r.s > LENGTH);
  assert.equal(r.samples.length, 1081);
});

test('alternating full carves run in 50–65 seconds', () => {
  const r = ride(r => ({ steer: Math.sign(Math.sin(r.time * 3.5)) }));
  assert.ok(r.time >= 50 && r.time <= 65);
});

test('edges bite progressively and release without teleporting', () => {
  const r = ride(() => ({ steer: -1 }), r => r.time > .43);
  assert.ok(r.edge < -.9 && r.edge > -1 && r.x < 0 && r.vx < 0);
  const x = r.x;
  for (let i = 0; i < 100; i++) step(r, {}, STEP, gates);
  near(r.edge, 0);
  assert.ok(r.x < x);
});

test('braking sheds speed and tuck accelerates', () => {
  const atFive = controls => ride(() => controls, r => r.time >= 5).v;
  assert.ok(atFive({ brake: true }) < atFive({}));
  assert.ok(atFive({}) < atFive({ tuck: true }));
});

test('clean charge and release beats a tap and triggers one landing', () => {
  const events = [];
  const jump = (duration, log) => ride(r => ({ jump: r.time < duration }), r => r.air && r.vy < 0, newRun(), log);
  const big = jump(.72, events);
  assert.ok(big.height > jump(.08).height);
  const v = big.v;
  ride(() => ({}), r => !r.air, big, events);
  assert.ok(big.v > v);
  assert.deepEqual(events, ['jump', 'land']);
});

test('under-rotation skids without awarding points', () => {
  const r = ride(r => ({ jump: r.time < .35, steer: r.air && r.spin < 172 ? 1 : 0 }), r => r.landing > 0);
  assert.equal(r.score, 0);
  assert.equal(r.message, 'Skidded landing');
});

test('both progressive lips land tricks, the rail locks and releases once', () => {
  const events = [];
  const r = ride(r => ({ tuck: true, grab: true,
    steer: r.s > 310 && r.s < 322 || r.air && r.s < 500 && r.spin < 360 || r.air && r.s > 600 ? 1 : 0
  }), undefined, newRun(), events);
  assert.equal(r.route, 'Park');
  assert.deepEqual(r.tricks, ['360° · Method Grab', 'Rail Grind', 'Method Grab', '720° · Method Grab']);
  assert.equal(events.filter(x => x === 'grind').length, 1);
  assert.equal(r.rail, false);
  assert.equal(r.score, 2230);
});

test('beside the rail there is no false lock or kicker jump', () => {
  const r = Object.assign(newRun(), { s: 361, x: 16, route: 'Park' });
  const events = [];
  ride(() => ({}), a => a.s > 700, r, events);
  assert.deepEqual(events, []);
});

test('each slalom pass emits once and a saved run replays at its original times', () => {
  const events = [];
  const r = ride(r => {
    const target = gates[r.gate];
    return { steer: r.route && target ? Math.sign(target.x - r.x - .21 * r.vx) : 0 };
  }, undefined, newRun(), events);
  assert.equal(r.gates, 8);
  assert.equal(events.filter(e => e === 'gate').length, 8);
  for (const { s } of gates) {
    const [time, x] = r.samples[s];
    const ghost = ghostAt(gates, r.samples, time);
    near(ghost.s, s);
    near(ghost.x, x);
  }
});

test('missing a gate cannot produce a split', () => {
  const r = ride(() => ({}), r => r.gate === 1);
  assert.equal(r.gates, 0);
  assert.equal(r.split, null);
});

test('edge noise follows the snow and airborne edges are silent', () => {
  const r = { ...newRun(), v: 20 };
  const flat = mixLevels(r);
  r.edge = -1;
  const groomed = mixLevels(r);
  r.powder = true;
  const powder = mixLevels(r);
  assert.ok(groomed.carve > flat.carve && groomed.q > powder.q);
  assert.deepEqual([flat.carveHz, groomed.carveHz, powder.carveHz], [2500, 4000, 1800]);
  r.edge = 0;
  assert.equal(mixLevels(r).carveHz, 800);
  r.air = 1;
  assert.equal(mixLevels(r).carve, 0);
});

test('wind rises quadratically with speed, howl and base hum have separate envelopes', () => {
  const r = newRun(), base = mixLevels(r).wind;
  r.v = 10;
  const slow = mixLevels(r);
  r.v = 20;
  const fast = mixLevels(r);
  near(fast.wind - base, 4 * (slow.wind - base));
  r.air = 1;
  assert.ok(mixLevels(r).windHz > fast.windHz);
  assert.equal(fast.hum, 0);
  r.s = LENGTH;
  assert.ok(mixLevels(r).hum > 0 && mixLevels(r).breeze > 0);
});

test('the full Blender payload fits 6 MB and the skier has all articulated joints', () => {
  let size = 0;
  for (const file of readdirSync('assets/models')) {
    const bytes = readFileSync('assets/models/' + file);
    size += bytes.length;
    assert.equal(bytes.toString('ascii', 0, 4), 'glTF');
    const glb = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)));
    assert.match(glb.asset.generator, /Blender/);
    for (const mesh of glb.meshes) {
      const part = mesh.primitives[0];
      for (const attr of ['POSITION', 'NORMAL', 'COLOR_0', 'TEXCOORD_0']) {
        assert.ok(attr in part.attributes, file + ' missing ' + attr);
      }
    }
    if (file === 'skier.glb') for (const joint of ['Torso','Head','ArmL','ArmR','LegL','LegR','KneeL','KneeR','SkiL','SkiR','PoleL','PoleR','Pack','DeckL','DeckR']) {
      assert.ok(glb.nodes.some(n => n.name === joint));
    }
  }
  assert.ok(size < 6000000);
});

test('committed alternating edges build speed, tapping and wall riding do not', () => {
  const r = ride(r => ({ steer: Math.sign(Math.sin(4.5*r.time)) }), r => r.chain >= 3);
  assert.ok(r.boost > .75);
  const v = r.v;
  step(r,{ brake: true },STEP,gates);
  assert.equal(r.chain,0);
  assert.ok(r.v < v);
  const tap = ride(r => ({ steer: Math.sign(Math.sin(38*r.time)) }),r => r.time>8);
  assert.equal(tap.chain,0);
  const wall = ride(() => ({ steer: 1 }),r => r.time>8);
  assert.equal(wall.chain,0);
});

test('park trick chain carries momentum without changing the value of a trick', () => {
  const r = ride(r => ({ steer: r.s>307 && r.s<321 || r.air && !r.rail && (r.s<500 || r.s>605) ? 1 : 0,
    grab: r.s<500 || r.s>605 }), r=>r.s>680);
  assert.equal(r.combo,3);
  assert.equal(r.score,1980);
  assert.deepEqual(r.tricks,['360° · Method Grab','Rail Grind','720° · Method Grab']);
});

test('both lines stay on the mountain through the switchback, split and runout', () => {
  for (const alpine of [false, true]) {
    for (let s = alpine ? CHUTE : 0; s <= LENGTH; s += 1.17) {
      for (const side of [-1, 1]) {
        const [x, y, z] = position(s, side * fork(s) * 10, alpine);
        const [base, offset] = sample(x, z);
        near(base + (alpine ? offset : 0), y, .03);
      }
    }
  }
});

test('the summit has a crater and a continuous descent into the far valley', () => {
  const [x,z] = summit;
  const rim = rangeAt(x,z+150);
  assert.ok(rim > rangeAt(x,z) + 60);
  assert.ok(rim > rangeAt(x,z+2400) + 950);
  for (let i=0; i<12; i++) {
    const a = i * Math.PI / 6;
    const at = radius => rangeAt(x + Math.sin(a)*radius, z + Math.cos(a)*radius);
    assert.ok(at(160) > at(350) && at(350) > at(550));
    // On the back side another ridge crosses the lower slopes.
    if (Math.cos(a) >= 0) assert.ok(at(550) > at(1000));
  }
});
