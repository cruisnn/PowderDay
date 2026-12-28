import test from "node:test";
import assert from "node:assert/strict";
import { createGame } from "../js/game.js";
import { heightAt } from "../js/land.js";
import { createSave } from "../shared/save.js";
globalThis.addEventListener = globalThis.removeEventListener = () => {};

test("the title map starts each run once, keeps the gate locked and leaves Start alone", () => {
  const world = { groundAt: heightAt, ready: Promise.resolve(), part() {}, snow: { line: { put() {}, clear() {} } } };
  for (const [run, phase, down] of [["groomed", "run", "groomed"], ["park", "run", "park"], ["slalom", "run", "groomed"], ["gate", "top", null], ["nowhere", "title", null]]) {
    const game = createGame(world, { save: createSave(null) });
    game.act("drop", { run });
    assert.equal(game.state.phase, "loading");
    game.begin({ phase: "title" });
    game.act("drop", { run });
    assert.equal(game.state.phase, phase, run);
    if (down) assert.equal(game.state.run, down);
    assert.equal(!!game.S.slalom, run === "slalom");
    let t = 1;
    for (let i = 0; i < 40; i++) game.tick(t += 0.05);
    if (down) assert.ok(game.skier.v > 2);
    if (run === "gate") { game.act("choose", { run }); assert.equal(game.state.phase, "top"); }
    game.end();
  }
});
