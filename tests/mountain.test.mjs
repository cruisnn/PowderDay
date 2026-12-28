import './three.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { BACK, END, FINISH, LIPS, PINE, ZONES, centre, drop, grade, halfWidth, height, line, trees, zoneAt } from '../src/mountain.js';

const { surface } = await import('../src/terrain.js');
const { moodAt } = await import('../src/light.js');

test('the run falls almost 600 metres and only levels out at the village', () => {
  const fall = drop(FINISH) - drop(0);
  assert.ok(fall > 585 && fall < 600, `${fall}`);
  for (let d = 30; d < 2170; d += 5) assert.ok(grade(d) > .19 && grade(d) < .345, `grade at ${d}`);
  assert.ok(grade(2320) < .001);
  assert.deepEqual(ZONES.map(z => zoneAt(z.d)), [0, 1, 2, 3, 4]);
});

test('the snow is one unbroken surface with no cliffs or holes', () => {
  for (let d = -40; d < 2400; d += 3.7) for (let u = -60; u <= 60; u += 6) {
    const x = centre(d) + u, y = height(x, -d);
    assert.ok(Number.isFinite(y));
    assert.ok(Math.abs(height(x, -d - .5) - y) < .75, `step down the hill at ${d}, ${u}`);
    assert.ok(Math.abs(height(x + .5, -d) - y) < .75, `step across the hill at ${d}, ${u}`);
  }
});

test('the drawn snow matches the snow you ski on', () => {
  let worst = 0, total = 0, n = 0;
  for (let d = 10; d < 2300; d += 1.7) for (let u = -24; u <= 24; u += 4) {
    const x = centre(d) + u, gap = Math.abs(surface(x, -d) - height(x, -d));
    worst = Math.max(worst, gap); total += gap; n++;
  }
  assert.ok(total / n < .02, `mean gap ${total / n}`);
  assert.ok(worst < .4, `worst gap ${worst}`);
});

test('the best line is always open: no tree within four metres, all the way down', () => {
  for (let d = 0; d < FINISH; d += 1) {
    const x = centre(d) + line(d);
    for (const t of trees) if (Math.abs(t.d - d) < 5) assert.ok(Math.hypot(t.x - x, t.d - d) > 4, `tree on the line at ${d}`);
  }
});

test('every lip sits on the best line, and the trees stay out of its landing', () => {
  assert.equal(LIPS.length, 11);
  for (const lip of LIPS) {
    assert.equal(lip.u, line(lip.d));
    const x = centre(lip.d) + lip.u;
    assert.ok(height(x, -lip.d) - height(x, -lip.d - 9) > lip.h * .8, `lip at ${lip.d} falls away`);
    assert.ok(!trees.some(t => t.d > lip.d && t.d < lip.d + 26 && Math.abs(t.x - centre(t.d) - lip.u) < 4));
  }
});

test('the forest is planted once, sorted, rooted in the snow and clear of the village', () => {
  assert.ok(trees.length > 6000 && trees.length < 12000);
  assert.ok(trees.filter(t => t.inRun).length > 80);
  trees.forEach((t, i) => {
    if (i) assert.ok(t.d >= trees[i - 1].d);
    assert.ok(t.d > BACK && t.d < END + 5);
    if (!t.inRun) assert.ok(Math.abs(t.x - centre(t.d)) > halfWidth(t.d), 'forest stays off the run');
    if (t.d > 2300 && t.d < 2400) assert.ok(Math.abs(t.x - centre(t.d)) > 45);
    assert.ok(t.kind !== PINE || t.h > 5);
  });
});

test('sun and shade never blur together, at any point in the day', () => {
  const luminance = c => .2126 * c.r + .7152 * c.g + .0722 * c.b;
  for (let d = 0; d <= FINISH; d += 10) {
    const m = moodAt(d), ratio = (luminance(m.lit) + .05) / (luminance(m.shade) + .05);
    assert.ok(ratio > 2.2, `sun to shade ${ratio.toFixed(2)} at ${d}`);
    assert.ok(m.shade.b > m.shade.r, 'shadows on snow stay blue');
  }
  const start = moodAt(0);
  assert.ok(Math.min(start.lit.r, start.lit.g, start.lit.b) > .85, 'daylight snow is white');
});
