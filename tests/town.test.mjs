import { test } from "node:test";
import assert from "node:assert/strict";
import { SCANNER, boarding, destination, walk, patio, local, PIT } from "../js/town.js";
import { GATE } from "../js/course.js";
import { heightAt } from "../js/land.js";
import { createSkier } from "../js/ski.js";

test("the window can be approached on foot and the fire ring is solid", () => {
  const visitor = patio(0, 20);
  const target = patio(0, 8);
  for (let i = 0; i < 50; i++) walk(visitor, (target.x - visitor.x) / 10, (target.z - visitor.z) / 10);
  assert.equal(destination(visitor), "shelf");
  const p = patio(PIT[0], PIT[1] + 3), pit = patio(...PIT);
  for (let i = 0; i < 30; i++) walk(p, (pit.x - p.x) / 6, (pit.z - p.z) / 6);
  assert.ok(local(p).z >= PIT[1] + 1.5);
});

test("both corral walls repel a rider from either side, including at the scanners", () => {
  const { x, z, half } = SCANNER;
  for (const side of [-1, 1]) for (const facing of [-1, 1]) {
    const edge = x + side * half;
    for (const gap of [-4, 0, 3]) {
      const p = { x: edge + facing, z: z + gap };
      for (let i = 0; i < 12; i++) walk(p, -0.415 * facing, 0);
      assert.ok((p.x - edge) * facing > 0.55);
    }
  }
  const centre = { x, z: z + 7 };
  for (let i = 0; i < 10; i++) walk(centre, 0, -0.4);
  assert.equal(destination(centre), "chair");
  for (let i = 0; i < 30; i++) walk(centre, 0, -0.4);
  assert.ok(centre.z >= z + 0.67);
});

test("the scanner beeps once and clears the tips and tails at any frame rate", () => {
  for (const dt of [1 / 120, 1 / 30, 0.1]) {
    const pass = boarding(SCANNER.x + 0.94, SCANNER.z + 3.4);
    let count = 0;
    for (let i = 0; !pass.done && i < 1200; i++) {
      pass.advance(dt, () => count++);
      const gap = pass.z - SCANNER.z;
      if (gap < 1.2 && gap > -3) {
        assert.equal(pass.angle, 85);
        assert.ok(Math.abs(pass.x - SCANNER.x) < 0.05);
      }
    }
    assert.equal(count, 1);
    assert.ok(pass.done);
    assert.equal(pass.angle, 0);
  }
});

test("the summit chute goes between the gate posts even under full steering", () => {
  for (const steer of [-1, 0, 1]) {
    const skier = createSkier({ groundAt: heightAt });
    skier.begin("gate");
    for (let i = 0; i < 600 && skier.k.z < GATE.z; i++) skier.step(1 / 120, steer, false);
    assert.ok(Math.abs(skier.k.x - GATE.x) < 0.1);
  }
});
