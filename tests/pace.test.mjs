import test from 'node:test';
import assert from 'node:assert/strict';
import { pacer } from '../src/pace.js';

// Run a pretend device for a while and return where its sharpness settles.
function run(cost, frames = 600) {
  const pace = pacer(), seen = [];
  let sharp = 1;
  for (let i = 0; i < frames; i++) seen.push(sharp = pace(cost(sharp, i)));
  return { sharp, seen };
}

test('a device that keeps up stays perfectly sharp, even through one long stall', () => {
  assert.equal(run(() => 16.7).sharp, 1);
  assert.deepEqual([...new Set(run((_, i) => i === 40 ? 900 : 16.7).seen)], [1]);
});
test('a frame cap, like low power mode, never costs any sharpness for long', () => {
  const { sharp, seen } = run(() => 33.4);
  assert.equal(sharp, 1);
  assert.ok(seen.filter(s => s < 1).length <= 24);
});
test('a slow graphics chip trades pixels for a smooth frame', () => {
  const cost = s => Math.max(16.7, 5 + 26 * s * s), { sharp } = run(cost);
  assert.ok(sharp < 1 && sharp >= .45, `sharp ${sharp}`);
  assert.ok(cost(sharp) < 20.5, `frame ${cost(sharp)}`);
});
test('a struggling device never jumps back to full sharpness when the view gets busier', () => {
  const { sharp, seen } = run((s, i) => (40 + i * .2) * (.3 + .7 * s * s) + 25, 300);
  assert.equal(sharp, .45);
  assert.ok(seen.every((s, i) => !i || s <= seen[i - 1]));
});
