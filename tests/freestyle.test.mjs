import test from "node:test";
import assert from "node:assert/strict";
import { parkLine, parkResult } from "../js/freestyle.js";
import { createSkier } from "../js/ski.js";
import { createGame } from "../js/game.js";
import { heightAt } from "../js/land.js";
import { createSave } from "../shared/save.js";

function ride(calls, frame) {
  const tricks = [];
  const skier = createSkier({ groundAt: heightAt, emit: (type, r) => { if (type === "trick") tricks.push(r); } });
  const { k } = skier;
  skier.begin("park");
  let current = null, maxSpin = 0;
  while (k.z < 530 && k.t < 60) {
    if (current !== k.park.target) {
      current = k.park.target;
      const n = calls.shift() || 0;
      for (let i = 0; i < n; i++) k.park.arm();
    }
    skier.step(frame, 0, false);
    maxSpin = Math.max(maxSpin, Math.abs(k.park.spin));
    if (!k.air) assert.equal(k.park.spin, 0);
  }
  return { tricks, maxSpin, k };
}

test("called spins use real airtime and leave the downhill path unchanged", () => {
  const { tricks, maxSpin, k } = ride([1, 2, 2], 1 / 60);
  const straight = ride([], 1 / 60);
  assert.deepEqual(tricks.map(t => t.name), ["360°", "Missed the lip", "720°"]);
  assert.ok(maxSpin > Math.PI * 3.9);
  assert.equal(k.park.points, 1260);
  assert.equal(k.park.landed, 2);
  assert.equal(k.park.longest, 1);
  assert.deepEqual([k.x, k.y, k.z, k.v], [straight.k.x, straight.k.y, straight.k.z, straight.k.v]);
  assert.deepEqual(ride([1, 2, 2], 1 / 12).tricks, tricks);
  assert.equal(ride([2], 1 / 30).tricks[0].name, "Short of 720°");
  assert.equal(ride([3], 1 / 30).tricks[0].name, "Straight air");
});

test("steel scores once per feature, chain bonus and rough landing", () => {
  const k = { z: 255, x: 0, slide: true, stun: 0 };
  const line = parkLine(k, () => {});
  assert.ok(!line.eligible);
  for (; k.z < 265; k.z += 0.1) line.step();
  assert.equal(line.slides, 1);
  assert.equal(line.points, 250);
  k.slide = false; k.z = 317; k.x = line.target.x; k.air = true; k.airT = 0;
  line.step();
  k.air = false; k.z = 330;
  line.step();
  assert.equal(line.longest, 2);
  assert.equal(line.points, 450);
  k.z = 439; k.x = line.target.x; k.air = true;
  line.step();
  k.air = false; k.z = 460; k.stun = 1;
  line.step();
  assert.equal(line.chain, 0);
  assert.equal(line.points, 450);
  const save = createSave(null);
  assert.equal(parkResult(line, save).best, 450);
  assert.equal(parkResult({ ...line, points: 50 }, save).best, 450);
  save.reset();
  assert.equal(save.data.styleBest, undefined);
});

test("Calm retains judging without rotation, pause blocks input, other slopes stay unchanged", () => {
  globalThis.addEventListener = globalThis.removeEventListener = () => {};
  const save = createSave(null);
  const game = createGame({ groundAt: heightAt, ready: Promise.resolve(), part() {}, snow: { line: { put() {}, clear() {} } } }, { save, calm: () => true });
  game.begin({ phase: "run", run: "park" });
  game.act("pause", { on: true });
  game.act("spin");
  assert.equal(game.skier.park.call, 0);
  game.act("pause", { on: false });
  game.act("spin");
  let result;
  game.on("finish", r => result = r);
  for (let i = 1; i < 2000 && game.state.phase === "run"; i++) {
    game.tick(i / 10);
    assert.equal(game.S.spin, 0);
  }
  assert.ok(result.park.points >= 360);
  assert.equal(save.data.styleBest, result.park.points);
  game.begin({ phase: "run", run: "groomed" });
  game.act("spin");
  assert.equal(game.skier.park, null);
  game.end();
});
