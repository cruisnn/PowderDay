import test from "node:test";
import assert from "node:assert/strict";
import { createGame } from "../js/game.js";
import { slalom, scoreSlalom, COUNT } from "../js/slalom.js";
import { RUNS, FINISH_Z } from "../js/course.js";
import { heightAt } from "../js/land.js";
import { createSave } from "../shared/save.js";

test("UTC seeded sets stay on the piste with space between gates", () => {
  const day = "2026-12-28", course = slalom(day);
  assert.deepEqual(course.gates, slalom(day).gates);
  assert.notDeepEqual(course.gates, slalom("2026-12-29").gates);
  for (let i = 1; i <= 31; i++) {
    const { gates } = slalom("2026-12-" + String(i).padStart(2, "0"));
    assert.equal(gates.length, COUNT);
    for (const [index, { x, z, half }] of gates.entries()) {
      assert.ok(z < FINISH_Z && z - (gates[index - 1]?.z || 0) > 60);
      assert.ok(Math.abs(x - RUNS.groomed.centre(z)) + half < RUNS.groomed.half(z));
    }
  }
});

test("crossings are interpolated once, misses break streaks and time breaks ties", () => {
  const race = slalom(), save = createSave(null);
  for (const [i, { x, z }] of race.gates.entries()) {
    race.advance({ x: x - 8, z: z - 1 });
    race.advance({ x: x + (i === 5 ? 26 : 8), z: z + 1 });
    race.advance({ x, z: z + 1 });
  }
  assert.deepEqual([race.passed, race.hits, race.longest], [16, 15, 10]);
  assert.ok(scoreSlalom(race, 79, save).better);
  assert.ok(!scoreSlalom(race, 81, save).better);
  assert.ok(scoreSlalom(race, 78, save).better);
  assert.ok(scoreSlalom({ ...race, hits: 16 }, 120, save).better);
  assert.ok(!scoreSlalom(race, 67, save).better);
  assert.ok(scoreSlalom({ ...race, day: "2027-01-01" }, 130, save).better);
  save.reset();
  assert.equal(save.data.slalom, undefined);
});

test("full game, pause, finish, instant retry and free ski stay separate", () => {
  globalThis.addEventListener = globalThis.removeEventListener = () => {};
  const save = createSave(null);
  const game = createGame({ groundAt: heightAt, ready: Promise.resolve(), part() {}, snow: { line: { put() {}, clear() {} } } }, { save });
  let t = 1, result;
  game.on("finish", r => result = r);
  game.begin({ phase: "top" });
  game.act("slalom");
  game.act("pause", { on: true });
  for (let i = 0; i < 100; i++) game.tick(t += 0.1);
  assert.equal(game.skier.t, 0);
  game.act("pause", { on: false });
  for (let i = 0; i < 2500 && game.state.phase === "run"; i++) game.tick(t += 0.1);
  assert.equal(game.state.phase, "finish");
  assert.equal(game.S.slalom.passed, COUNT);
  assert.equal(result.slalom.hits, save.data.slalom.hits);
  assert.deepEqual(save.data.runs, {});
  game.act("slalom");
  assert.equal(game.S.slalom.passed, 0);
  game.act("home");
  game.begin({ phase: "top" });
  game.act("choose", { run: "groomed" });
  assert.equal(game.S.slalom, null);
  game.end();
});
