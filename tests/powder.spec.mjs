import { test, expect } from '@playwright/test';

// The same limits on both screens. The build this replaces drew 1.35 million triangles in 174 calls.
const BUDGET = { triangles: 200000, calls: 40 };
let faults;

test.beforeEach(async ({ page }) => {
  faults = [];
  page.on('console', m => { if (['error', 'warning'].includes(m.type()) && !m.text().includes('GPU stall due to ReadPixels')) faults.push(m.text()); });
  page.on('pageerror', e => faults.push(e.message));
  page.on('requestfailed', r => faults.push('failed ' + r.url()));
  page.on('response', r => { if (r.status() >= 400) faults.push(r.status() + ' ' + r.url()); });
  await page.goto('/');
  await page.waitForFunction(() => document.body.dataset.phase === 'ready' && window.__POWDER__?.loaded);
});
test.afterEach(async ({ page }) => {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  expect(await page.evaluate(() => __POWDER__.stats.gl)).toBe(0);
  expect(faults).toEqual([]);
});

const ride = page => page.evaluate(() => { const { phase, d, x, speed, edge, turns, jumps, flow, bestAir, air, slash } = __POWDER__.ride; return { phase, d, x, speed, edge, turns, jumps, flow, bestAir, air, slash }; });
const press = (page, isMobile, id) => isMobile ? page.locator(id).tap() : page.locator(id).click();

// Skis on without drawing every frame, with the same input the keys produce. 'line' aims
// for the lips like someone who knows the hill; a number just swings left and right.
const skiTo = (page, distance, how = 2) => page.evaluate(async ([distance, how]) => {
  const G = __POWDER__, m = await import('/src/mountain.js');
  const line = r => { const t = .55 + .01 * r.speed, d = r.d + r.speed * t; return { steer: Math.max(-1, Math.min(1, 3 * (Math.atan2(m.centre(d) + m.line(d) - r.x, r.speed * t) - Math.atan(m.fallLine(r.d + r.speed * .5))))) }; };
  G.hold();
  for (let i = 0; i < 9000 && G.ride.d < distance && G.ride.phase === 'run'; i++) G.ski(1 / 60, how === 'line' ? line : r => ({ steer: how ? Math.sign(Math.sin(r.time * how)) : 0 }));
  return G.draw();
}, [distance, how]);
function light(stats, where) {
  expect(stats.triangles, where + ' triangles').toBeLessThan(BUDGET.triangles);
  expect(stats.calls, where + ' draw calls').toBeLessThan(BUDGET.calls);
}

test('opens on a clean title with the real mark, and drops in on a real press', async ({ page, isMobile }) => {
  await expect(page).toHaveTitle('Powder Day · Love of Powder');
  await expect(page.locator('h1')).toBeVisible();
  await expect(page.locator('#go')).toBeInViewport();
  expect(await page.locator('#crest').evaluate(i => i.complete && i.naturalWidth)).toBeGreaterThan(100);
  expect((await page.request.get(await page.locator('link[rel=icon]').getAttribute('href'))).status()).toBe(200);
  expect(await page.evaluate(() => document.fonts.check('800 40px "Saira Condensed Brand"') && document.fonts.check('500 16px "Hanken Grotesk"'))).toBe(true);
  light(await page.evaluate(() => __POWDER__.stats), 'title');
  await press(page, isMobile, '#go');
  await page.waitForFunction(() => __POWDER__.ride.d > 3);
  expect((await ride(page)).phase).toBe('run');
});

const thumb = async page => {
  const touch = await page.context().newCDPSession(page);
  return (type, x, y) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
};
test('carves both ways from real input', async ({ page, isMobile }) => {
  if (isMobile) {
    const send = await thumb(page);
    await send('touchStart', 200, 640); // Touching the snow is enough to drop in.
    await page.waitForFunction(() => __POWDER__.ride.phase === 'run');
    for (const x of [225, 250, 275]) await send('touchMove', x, 640);
    await page.waitForFunction(() => __POWDER__.ride.edge > .8);
    // The centre follows the thumb, so a small move back reverses the turn.
    for (const x of [250, 220, 190, 160]) await send('touchMove', x, 640);
    await page.waitForFunction(() => __POWDER__.ride.edge < -.8);
    await send('touchEnd');
    await page.waitForFunction(() => Math.abs(__POWDER__.ride.edge) < .1);
  } else {
    await page.keyboard.press('Space');
    await page.waitForFunction(() => __POWDER__.ride.phase === 'run');
    for (const [key, way] of [['ArrowRight', 1], ['ArrowLeft', -1], ['d', 1], ['a', -1]]) {
      await page.keyboard.down(key);
      await page.waitForFunction(way => __POWDER__.ride.edge * way > .8, way);
      await page.keyboard.up(key);
    }
  }
});

test('slashes and hops from real input', async ({ page, isMobile }) => {
  await press(page, isMobile, '#go');
  await skiTo(page, 60);
  await page.evaluate(() => __POWDER__.hold(false));
  if (isMobile) {
    const send = await thumb(page);
    await send('touchStart', 200, 600);
    for (const y of [640, 700]) await send('touchMove', 200, y);
    await page.waitForFunction(() => __POWDER__.ride.slash > .6);
    await send('touchEnd');
    await page.waitForFunction(() => __POWDER__.ride.slash < .1 && __POWDER__.ride.speed > 4);
    await send('touchStart', 200, 700);
    for (const y of [640, 560]) await send('touchMove', 200, y);
    await send('touchEnd');
    await page.waitForFunction(() => __POWDER__.ride.air || __POWDER__.audio.events.jump > 0);
  } else {
    await page.keyboard.down('ArrowDown');
    await page.waitForFunction(() => __POWDER__.ride.slash > .6);
    await page.keyboard.up('ArrowDown');
    await page.waitForFunction(() => __POWDER__.ride.slash < .1 && __POWDER__.ride.speed > 4);
    await page.keyboard.press('Space');
    await page.waitForFunction(() => __POWDER__.ride.air || __POWDER__.audio.events.jump > 0);
  }
});

test('the whole run: bowl, glades, jump, slash, lanterns, home, and again', async ({ page, isMobile }) => {
  await press(page, isMobile, '#go');
  const bowl = await skiTo(page, 330);
  light(bowl, 'bowl');
  expect(bowl.puffs).toBeGreaterThan(30);
  expect(bowl.tracks).toBeGreaterThan(700);
  light(await skiTo(page, 800), 'glades');
  await skiTo(page, 1512, 'line');
  const jump = await page.evaluate(() => { for (let i = 0; i < 200 && !(__POWDER__.ride.air && __POWDER__.ride.airTime > .3); i++) __POWDER__.ski(1 / 60); return __POWDER__.draw(); });
  light(jump, 'jump');
  expect((await ride(page)).air).toBe(true);
  await skiTo(page, 1700, 0);
  const slash = await page.evaluate(() => { const before = __POWDER__.ride.speed; __POWDER__.ski(.6, () => ({ slash: true })); return { before, after: __POWDER__.ride.speed, ...__POWDER__.draw() }; });
  expect(slash.after).toBeLessThan(slash.before * .8);
  expect(slash.puffs).toBeGreaterThan(60);
  light(await skiTo(page, 1960), 'lanterns');
  await skiTo(page, 2275);
  const end = await page.evaluate(() => { __POWDER__.ski(15); return __POWDER__.draw(); });
  light(end, 'home');
  const r = await ride(page);
  expect(r.phase).toBe('done');
  expect(r.turns).toBeGreaterThan(40);
  expect(r.jumps).toBeGreaterThan(2);
  await expect(page.locator('body')).toHaveAttribute('data-phase', 'done');
  await expect(page.locator('#story')).toHaveText(/^\d+ linked turns, \d+ jumps and 587 metres of powder, top to bottom\.$/);
  await expect(page.locator('#again')).toBeInViewport();
  // The words sit above the night drawn behind them, not under it.
  expect(await page.evaluate(() => { const { position, zIndex } = getComputedStyle(document.querySelector('main')); return position !== 'static' && +zIndex > 0; })).toBe(true);
  await page.waitForTimeout(3600);
  await press(page, isMobile, '#again');
  expect(await page.evaluate(() => [__POWDER__.ride.phase, __POWDER__.ride.d, __POWDER__.stats.tracks])).toEqual(['run', 0, 0]);
  await page.evaluate(() => __POWDER__.hold(false));
  await page.waitForFunction(() => __POWDER__.ride.d > 2);
});

test('sound waits for a gesture, plays cleanly, mutes, and rests when the tab is hidden', async ({ page, isMobile }) => {
  expect(await page.evaluate(() => __POWDER__.audio.ready)).toBe(false);
  await press(page, isMobile, '#go');
  await page.waitForFunction(() => __POWDER__.audio.running);
  // Listen for a number of drawn frames, not seconds: a software renderer can pause for several seconds.
  const heard = await page.evaluate(async () => {
    const G = __POWDER__, first = G.stats.frames, start = performance.now();
    let peak = 0;
    while ((G.stats.frames < first + 12 || performance.now() - start < 4000) && performance.now() - start < 40000) {
      await new Promise(r => setTimeout(r, 50));
      peak = Math.max(peak, G.audio.peak);
    }
    return { peak, notes: G.audio.notes, frames: G.stats.frames - first };
  });
  expect(heard.frames).toBeGreaterThanOrEqual(12);
  expect(heard.peak).toBeGreaterThan(.005);
  expect(heard.peak).toBeLessThan(.98);
  expect(heard.notes).toBeGreaterThan(3);
  await press(page, isMobile, '#sound');
  await expect(page.locator('#sound')).toHaveAttribute('aria-label', 'Turn sound on');
  await page.waitForFunction(() => __POWDER__.audio.peak < .001);
  await press(page, isMobile, '#sound');
  for (const hidden of [true, false]) {
    const at = await page.evaluate(hidden => {
      Object.defineProperty(document, 'hidden', { value: hidden, configurable: true });
      document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));
      return __POWDER__.ride.d;
    }, hidden);
    await page.waitForFunction(on => __POWDER__.audio.running === on, !hidden);
    if (hidden) { await page.waitForTimeout(500); expect(await page.evaluate(() => __POWDER__.ride.d)).toBe(at); }
  }
});

test('the picture saves, and replays never leak', async ({ page, isMobile }) => {
  await press(page, isMobile, '#go');
  await skiTo(page, 2275, 2.2);
  await page.evaluate(() => { __POWDER__.ski(15); __POWDER__.draw(); });
  const count = () => page.evaluate(() => { const { geometries, textures, programs } = __POWDER__.stats; return { geometries, textures, programs }; });
  await page.evaluate(() => { navigator.canShare = undefined; });
  const [file] = await Promise.all([page.waitForEvent('download'), page.evaluate(() => document.getElementById('keep').click())]);
  expect(file.suggestedFilename()).toBe('powder-day.png');
  if (process.env.POWDER_SHOTS) await file.saveAs(process.env.POWDER_SHOTS + `/keepsake-${isMobile ? 'phone' : 'desktop'}.png`);
  const before = await count();
  for (let i = 0; i < 3; i++) {
    await page.evaluate(() => { document.getElementById('restart').click(); __POWDER__.ski(6, r => ({ steer: Math.sin(r.time * 2) })); __POWDER__.draw(); });
  }
  const after = await count();
  expect(after.textures).toBe(before.textures);
  expect(after.programs).toBe(before.programs);
  expect(after.geometries).toBeLessThanOrEqual(before.geometries + 8); // Only stretches of hill seen for the first time.
});
