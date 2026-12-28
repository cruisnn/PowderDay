import test from 'node:test';
import assert from 'node:assert/strict';
import { STEP, drop, newRide, step } from '../src/ride.js';
import { FINISH, centre, halfWidth, height, trees } from '../src/mountain.js';
import { CHORDS, levels, soundscape } from '../src/audio.js';

function ski(driver, until = r => r.phase === 'done', limit = 420, r = newRide()) {
  const seen = {};
  if (r.phase === 'ready') drop(r);
  while (!until(r) && r.time < limit) step(r, driver(r), STEP, (name, value) => { (seen[name] ??= []).push(value ?? r.d); });
  assert.ok(until(r), `still skiing after ${r.time.toFixed(0)} s at ${r.d.toFixed(0)} m`);
  return { r, seen };
}
const straight = () => ({ steer: 0 });
const linked = pace => r => ({ steer: Math.sign(Math.sin(r.time * pace)) });

test('nothing moves until you drop in', () => {
  const r = newRide(), before = JSON.stringify(r);
  step(r, { steer: 1, jump: true }, STEP);
  assert.equal(JSON.stringify(r), before);
});

test('hands off, the hill still carries you home in about two minutes', () => {
  const { r, seen } = ski(straight);
  assert.ok(r.time > 105 && r.time < 165, `${r.time}`);
  assert.ok(r.d >= FINISH && r.d < FINISH + 40);
  assert.deepEqual(seen.zone, [1, 2, 3, 4]);
  assert.equal(seen.home.length, 1);
  assert.equal(seen.done.length, 1);
});

test('linked turns are counted, build flow and keep a lively pace', () => {
  for (const pace of [1.5, 2, 2.6]) {
    const { r } = ski(linked(pace));
    assert.ok(r.turns > 60, `${r.turns} turns`);
    assert.ok(r.flow > .6, `flow ${r.flow}`);
    assert.ok(r.time < 235, `${r.time} s`);
  }
});

test('steering answers within a tenth of a second and goes the way you point', () => {
  for (const way of [-1, 1]) {
    const { r } = ski(straight, r => r.time > 6), x = r.x, before = r.x - centre(r.d);
    const from = r.time;
    ski(() => ({ steer: way }), r => r.time > from + .1, 420, r);
    assert.ok(r.edge * way > .55, `edge ${r.edge}`);
    ski(() => ({ steer: way }), r => r.time > from + .9, 420, r);
    assert.ok((r.x - centre(r.d) - before) * way > 2.5, `moved ${r.x - x}`);
    assert.ok(r.yaw * way > .4);
  }
});

test('let go and the skis come back to the fall line by themselves', () => {
  const { r } = ski(() => ({ steer: 1 }), r => r.time > 7), from = r.time;
  ski(straight, r => r.time > from + 1.6, 420, r);
  assert.ok(Math.abs(r.edge) < .01);
  assert.ok(Math.abs(Math.atan2(r.vx, -r.vz) - r.yaw) < .2, 'skis and travel agree');
  assert.ok(Math.abs(r.yaw) < .5, `yaw ${r.yaw}`);
});

test('a carve keeps its speed, a slash spends it', () => {
  const at = ski(straight, r => r.d > 160).r, carve = structuredClone(at), slash = structuredClone(at), until = r => r.time > at.time + 1;
  ski(() => ({ steer: 1 }), until, 420, carve);
  ski(() => ({ slash: true }), until, 420, slash);
  assert.ok(carve.speed > at.speed * .85, `carved to ${carve.speed} from ${at.speed}`);
  assert.ok(slash.speed < at.speed * .66, `slashed to ${slash.speed}`);
});

test('holding one way, or mashing at random, never strands you', () => {
  let seed = 7;
  const wild = () => { let steer = 0, until = 0; return r => { if (r.time > until) { seed = seed * 16807 % 2147483647; steer = seed % 3 - 1; until = r.time + (seed % 90) / 60; } return { steer, slash: seed % 11 === 0, jump: seed % 13 === 0 }; }; };
  for (const driver of [() => ({ steer: -1 }), () => ({ steer: 1 }), ...Array.from({ length: 12 }, wild)]) {
    let widest = 0;
    ski(r => { widest = Math.max(widest, Math.abs(r.x - centre(r.d)) - halfWidth(r.d)); return driver(r); });
    assert.ok(widest < 27, `strayed ${widest}`);
  }
});

test('lips throw you, landings catch you, and a hop works anywhere', () => {
  const { r, seen } = ski(straight, r => r.d > 1700);
  assert.ok(r.jumps >= 5, `${r.jumps} jumps`);
  assert.ok(r.bestAir > .95, `best air ${r.bestAir}`);
  assert.equal(seen.jump.length, seen.land.length);
  const hop = ski(straight, r => r.d > 100).r, from = hop.time;
  let high = 0;
  ski(r => { high = Math.max(high, r.y - height(r.x, r.z)); return { jump: r.time < from + STEP * 1.5 }; }, r => r.time > from + 2.5, 420, hop);
  assert.ok(high > .8 && high < 3, `hop ${high}`);
  assert.equal(hop.air, false);
});

test('a tree turns you aside and never stops the run', () => {
  const tree = trees.find(t => t.inRun && t.d > 700), r = newRide();
  Object.assign(r, { phase: 'run', x: tree.x + .05, z: tree.z + 9, d: tree.d - 9, vz: -15, speed: 15 });
  r.y = height(r.x, r.z);
  const { seen } = ski(() => ({ steer: 0 }), r => r.d > tree.d + 25, 8, r);
  assert.ok(r.speed > 7, `speed ${r.speed}`);
  let slowest = 99;
  const { seen: whole } = ski(r => { if (r.time > 8 && r.phase === 'run') slowest = Math.min(slowest, r.speed); return { steer: Math.sign(Math.sin(r.time * 1.6)) }; });
  assert.ok(whole.tree?.length > 0, 'this blind line does clip trees');
  assert.ok(slowest > 3, `slowest ${slowest}`);
  assert.ok(!seen.tree || seen.tree.length <= 3);
});

test('snow sounds follow the skis: hush in the air, louder on edge', () => {
  const quiet = levels({ speed: 18, load: .1, slash: 0, air: false }), carve = levels({ speed: 18, load: 1, slash: 0, air: false }), air = levels({ speed: 18, load: 0, slash: 0, air: true });
  assert.ok(carve.carve > quiet.carve * 3);
  assert.equal(air.carve, 0);
  assert.equal(air.hiss, 0);
  assert.ok(air.wind > quiet.wind);
  assert.equal(levels({ speed: 0, load: 0, slash: 0, air: false }).carve, 0);
  for (const l of [quiet, carve, air]) for (const v of [l.carve, l.hiss, l.wind]) assert.ok(v >= 0 && v < .75);
});

test('every note belongs to D major, and nothing sounds before a gesture', () => {
  const scale = new Set([2, 4, 6, 7, 9, 11, 1]);
  for (const c of CHORDS) for (const n of [c.bass, ...c.pad, ...c.tune]) assert.ok(scale.has(n % 12), `note ${n}`);
  let made = 0;
  const audio = soundscape(class { constructor() { made++; } });
  audio.update(newRide()); audio.event('land'); audio.background(true); audio.mute();
  assert.equal(made, 0);
});
