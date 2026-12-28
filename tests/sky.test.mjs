import test from "node:test";
import assert from "node:assert/strict";
import { skyHour, weather } from "../js/sky.js";
import { createGame } from "../js/game.js";
import { createSave } from "../shared/save.js";

const makeLight = () => ({ zen: { lerp() {} }, stars: 0, fogDen: 0.00014, sunI: 5, lamp: 0, amb: 1, dust: 1, snow: 0, cloudDen: 0.05 });
const night = { light: 100, snow: 0 }, storm = { light: 42, snow: 100 };

test("sky dial maps continuously across the daylight cycle with safe defaults", () => {
  let previous = 0;
  for (let light = 0; light <= 100; light++) {
    const j = skyHour({ light, snow: 0 }, 0);
    assert.ok(j > previous && j <= 4.3);
    previous = j;
  }
  assert.equal(skyHour(night, 3), 4.3);
  for (const value of [null, {}, { light: -1, snow: 45 }, { light: 50, snow: "4" }]) {
    assert.equal(skyHour(value, 2.1), 2.1);
  }
});

test("clear nights show the aurora, storms shade the sun and calm mode stops flakes", () => {
  const clear = makeLight(), white = makeLight(), quiet = makeLight();
  weather(clear, night, false);
  weather(white, storm, false);
  weather(quiet, storm, true);
  assert.equal(clear.aurora, 1);
  assert.equal(white.aurora, 0);
  assert.equal(white.snow, 1);
  assert.ok(white.fogDen > clear.fogDen && white.sunI < clear.sunI && white.lamp > 0);
  assert.equal(quiet.snow, 0);
  assert.equal(quiet.fogDen, white.fogDen);
});

test("temporary preview, auto, cancel, reset and paused game clock", () => {
  globalThis.addEventListener = globalThis.removeEventListener = () => {};
  const save = createSave(null);
  const game = createGame({ ready: Promise.resolve(), part() {}, groundAt: () => 0, snow: { line: { put() {}, clear() {} } } }, { save });
  save.setting("sky", night);
  game.begin({ phase: "run" });
  game.act("pause", { on: true });
  game.act("previewSky", { sky: storm });
  assert.equal(game.tick(1).sky, storm);
  assert.equal(save.setting("sky"), night);
  game.act("previewSky", { sky: null });
  assert.equal(game.tick(2).sky, null);
  game.act("previewSky");
  assert.equal(game.tick(3).sky, night);
  assert.equal(game.state.time, 0);
  save.reset();
  assert.equal(game.tick(4).sky, undefined);
  game.end();
});
