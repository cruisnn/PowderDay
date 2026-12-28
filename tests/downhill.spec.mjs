import { test, expect } from '@playwright/test';
import { readdirSync } from 'node:fs';

let faults, models;
test.beforeEach(async ({ page }) => {
  faults = [];
  models = [];
  page.on('console', msg => {
    if (['error', 'warning'].includes(msg.type())) faults.push(msg.text());
  });
  page.on('pageerror', e => faults.push(e.message));
  page.on('requestfailed', req => faults.push(req.url()));
  page.on('response', res => {
    if (res.status() >= 400) faults.push(res.url());
    if (res.url().endsWith('.glb')) models.push(res.url().split('/').at(-1));
  });
  await page.goto('/');
  await page.waitForFunction(() => document.body.dataset.phase === 'ready');
  expect(models.sort()).toEqual(readdirSync('assets/models').sort());
  expect(models.length).toEqual(11);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(page.viewportSize().width);
});
test.afterEach(async ({ page }) => {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(page.viewportSize().width);
  expect(await page.evaluate(() => window.__POWDER_DEBUG__.render.gl)).toBe(0);
  expect(faults).toEqual([]);
});

async function photo(page, name) {
  if (process.env.POWDER_SHOTS) {
    await page.screenshot({ path: process.env.POWDER_SHOTS + '/pd-' + page.viewportSize().width + '-' + name + '.png' });
  }
}

// Realtime input driver. Read the HUD telemetry and dispatch ordinary key
// transitions. Neither the browser clock nor any simulation state is patched.
async function drive(page, line) {
  await page.evaluate(line => {
    const d = window.__POWDER_DEBUG__;
    const down = new Set();
    const check = window.observed = {
      ghost: false, rail: false, sparks: false, started: performance.now(),
      trackRows: 0, maxSpray: 0, low: 5000, high: 0, maxGain: 0, peak: 0, wind: 0,
      minWind: 10, airWind: 0, splits: [], overflow: false
    };
    function hold(code, on) {
      if (down.has(code) === on) return;
      if (on) down.add(code);
      else down.delete(code);
      window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code, bubbles: true }));
    }
    function steer() {
      const r = d.run, a = d.audio;
      if (r.phase === 'finish') {
        check.wall = (performance.now() - check.started) / 1000;
        check.frames = d.frames - 1;
        for (const key of down) hold(key, false);
        return;
      }
      if (r.phase !== 'run') return;
      check.ghost ||= Boolean(d.ghost?.visible);
      check.rail ||= r.rail;
      check.sparks ||= r.rail && d.spray > 20;
      check.trackRows = Math.max(check.trackRows, d.tracks);
      check.maxSpray = Math.max(check.maxSpray, d.spray);
      check.overflow ||= document.documentElement.scrollWidth > innerWidth;
      if (a.initialized && a.unlocked && r.time > .4) {
        check.low = Math.min(check.low, a.carveHz);
        check.high = Math.max(check.high, a.carveHz);
        check.maxGain = Math.max(check.maxGain, a.carveGain);
        check.peak = Math.max(check.peak, a.peak);
        check.wind = Math.max(check.wind, a.windGain);
        check.minWind = Math.min(check.minWind, a.windGain);
        if (r.air) check.airWind = Math.max(check.airWind, a.windHz);
      }
      let turn = 0, grab = false;
      if (line === 'speed') {
        const next = d.gates[r.gate];
        if (r.gates > check.splits.length) check.splits.push(r.split);
        if (r.route === 'Slalom' && next) {
          const offset = next.x - r.x - .22 * r.vx;
          turn = Math.abs(offset) > .57 ? Math.sign(offset) : 0;
        }
      } else if (r.s < 289 || r.s > 745) {
        turn = Math.sign(Math.sin(r.time * 3.5));
      } else if (r.s < 321) {
        turn = r.x < 4 ? 1 : 0;
      } else if (r.air && (r.s < 505 || r.s > 600)) {
        grab = true;
        turn = r.spin < (r.s > 600 ? 720 : 360) ? 1 : 0;
      }
      hold('KeyG', grab);
      hold('ArrowLeft', turn < 0);
      hold('ArrowRight', turn > 0);
      requestAnimationFrame(steer);
    }
    steer();
  }, line);
}

const reach = (page, distance) => page.waitForFunction(s => window.__POWDER_DEBUG__.run.s >= s, distance);
async function finish(page, line, min, max) {
  await page.waitForFunction(() => window.observed.wall, undefined, { timeout: 90000 });
  const result = await page.evaluate(() => {
    const d = window.__POWDER_DEBUG__;
    return { ...observed, time: d.run.time, score: d.run.score, tricks: d.run.tricks, audio: d.audio, pb: d.personalBest };
  });
  console.log(page.viewportSize().width, line, JSON.stringify(result));
  expect(result.time).toBeGreaterThanOrEqual(min);
  expect(result.time).toBeLessThanOrEqual(max);
  expect(Math.abs(result.wall - result.time)).toBeLessThan(2);
  expect(result.overflow).toBe(false);
  expect(result.trackRows).toBeGreaterThan(3000);
  expect(result.maxSpray).toBeGreaterThan(80);
  expect(result.low).toBeLessThan(2700);
  expect(result.high).toBeGreaterThan(3650);
  expect(result.maxGain).toBeGreaterThan(.25);
  expect(result.peak).toBeGreaterThan(.001);
  expect(result.wind - result.minWind).toBeGreaterThan(.06);
  expect(result.audio.unlocked).toBe(true);
  expect(result.audio.humHz).toBe(55);
  expect(result.audio.humGain).toBeGreaterThan(.01);
  expect(result.audio.breezeGain).toBeGreaterThan(.03);
  expect(result.audio.events.finish).toBe(1);
  return result;
}

test('speedrun · daily gates, ghost, audio, plaza and instant restart', async ({ page }) => {
  await photo(page, 'summit');
  await page.keyboard.down('ArrowUp');
  await drive(page, 'speed');
  await reach(page, 315);
  await photo(page, 'split');
  await reach(page, 377);
  await photo(page, 'ghost');
  const result = await finish(page, 'speed', 38, 46);
  expect(result.ghost).toBe(true);
  expect(result.splits).toHaveLength(8);
  expect(new Set(result.splits).size).toBe(8);
  expect(result.audio.events.gate).toBe(8);
  expect(result.pb).toBeCloseTo(result.time, 1);
  await page.keyboard.up('ArrowUp');
  await page.waitForTimeout(1200);
  await photo(page, 'finish');
  await page.evaluate(() => {
    window.addEventListener('keydown', () => { window.restartAt = performance.now(); }, { capture: true, once: true });
    window.addEventListener('keydown', () => { window.latency = performance.now() - restartAt; }, { once: true });
  });
  await page.keyboard.press('r');
  const reset = await page.evaluate(() => {
    const d = window.__POWDER_DEBUG__;
    return [latency, d.run.phase, d.run.s, d.run.time, d.tracks, d.spray];
  });
  console.log('Restart ms', reset[0]);
  expect(reset[0]).toBeLessThan(1);
  expect(reset.slice(1)).toEqual(['ready', 0, 0, 0, 0]);
  await page.reload();
  await page.waitForFunction(() => window.__POWDER_DEBUG__?.personalBest > 0);
  expect(await page.evaluate(() => window.__POWDER_DEBUG__.personalBest)).toBe(result.pb);
});

test('casual carved run · park lips, spins, grabs, rail sparks, air and landing', async ({ page }) => {
  await page.locator('#go').click();
  await drive(page, 'casual');
  await reach(page, 105);
  await photo(page, 'carve');
  await reach(page, 448);
  await photo(page, 'jump');
  await reach(page, 791);
  await photo(page, 'chute');
  const result = await finish(page, 'casual', 50, 65);
  expect(result.tricks).toEqual(['360° · Method Grab', 'Rail Grind', '720° · Method Grab']);
  expect(result.score).toBe(1980);
  expect(result.rail && result.sparks).toBe(true);
  expect(result.airWind).toBeGreaterThan(1400);
  expect(result.audio.events).toMatchObject({ jump: 3, land: 3, grind: 1, chime: 3 });
});

test('first pointer unlock, mute, bootpack, skip, charge, powder and tap restart', async ({ page, isMobile }) => {
  const press = id => isMobile ? page.locator(id).tap() : page.locator(id).click();
  expect(await page.evaluate(() => window.__POWDER_DEBUG__.audio.initialized)).toBe(false);
  await press('#hike');
  await page.waitForFunction(() => window.__POWDER_DEBUG__.audio.unlocked);
  await press('#sound');
  expect(await page.evaluate(() => window.__POWDER_DEBUG__.audio.muted)).toBe(true);
  await press('#sound');
  await page.waitForFunction(() => window.__POWDER_DEBUG__.run.climb > .26);
  await photo(page, 'bootpack');
  await press('#skip');
  expect(await page.evaluate(() => window.__POWDER_DEBUG__.run.s)).toBe(-64);
  await press('#go');
  await page.waitForFunction(() => window.__POWDER_DEBUG__.audio.carveHz < 1200);
  await page.keyboard.down('Space');
  await page.waitForFunction(() => window.__POWDER_DEBUG__.run.charge > .6);
  await page.keyboard.up('Space');
  await page.waitForFunction(() => window.__POWDER_DEBUG__.run.height > 1);
  await page.waitForFunction(() => window.__POWDER_DEBUG__.audio.events.land === 1);
  // Hidden pages receive no frames. The context must pause and resume with them.
  for (const hidden of [true, false]) {
    await page.evaluate(hidden => {
      Object.defineProperty(document, 'hidden', { value: hidden, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
    await page.waitForFunction(on => window.__POWDER_DEBUG__.audio.unlocked === on, !hidden);
  }
  if (isMobile) {
    const button = await page.locator('[data-key=ArrowLeft]').boundingBox();
    await page.mouse.move(button.x + 12, button.y + 15);
    await page.mouse.down();
    await page.waitForFunction(() => window.__POWDER_DEBUG__.run.edge < -.6);
    await page.mouse.up();
  }
  await press('#restart');
  expect(await page.evaluate(() => window.__POWDER_DEBUG__.run.alpine)).toBe(false);
  await press('#hike');
  await page.waitForFunction(() => window.__POWDER_DEBUG__.run.alpine);
  expect(await page.evaluate(() => window.__POWDER_DEBUG__.run.phase)).toBe('ready');
});

test('freeze during a slash, orbit through spray, hold, resume and reset', async ({ page, isMobile }) => {
  const freeze = () => isMobile ? page.locator('#freeze').tap() : page.keyboard.press('f');
  const settled = () => page.waitForFunction(() => window.__POWDER_DEBUG__.settled);
  const snapshot = () => page.evaluate(() => {
    const d = window.__POWDER_DEBUG__, r = d.run;
    return [r.time, r.s, r.x, r.edge, r.score, d.tracks, d.spray];
  });
  const drag = async fraction => {
    const { width, height } = page.viewportSize();
    await page.mouse.move(width*.12, height*.58);
    await page.mouse.down();
    await page.mouse.move(width*(.12+fraction), height*.515, { steps: 4 });
    await page.mouse.up();
    await settled();
    expect(await page.evaluate(() => window.__POWDER_DEBUG__.clearance)).toBeGreaterThan(.31);
  };

  await page.keyboard.down('ArrowUp');
  await reach(page, 51);
  await page.keyboard.down('ArrowRight');
  await page.waitForFunction(() => window.__POWDER_DEBUG__.run.edge > .97);
  await freeze();
  await page.keyboard.up('ArrowRight');
  await page.keyboard.up('ArrowUp');
  await page.waitForFunction(() => window.__POWDER_DEBUG__.frozen && !window.__POWDER_DEBUG__.audio.unlocked);
  await settled();
  const held = await snapshot();
  expect(held[6]).toBeGreaterThan(100);
  await photo(page,'slash');
  await drag(.34);
  await photo(page,'orbit');
  await drag(.66);
  expect(Math.abs(await page.evaluate(() => window.__POWDER_DEBUG__.angle))).toBeCloseTo(Math.PI*2, 1);
  const scene = await page.evaluate(() => window.__POWDER_DEBUG__.render);
  expect(scene.trees).toBeGreaterThan(1000);
  expect(scene.gl).toBe(0);
  await page.waitForTimeout(330);
  expect(await snapshot()).toEqual(held);
  expect(await page.evaluate(() => window.__POWDER_DEBUG__.render.frames)).toBe(scene.frames);
  await freeze();
  await page.waitForFunction(t => {
    const d = window.__POWDER_DEBUG__;
    return d.audio.unlocked && !d.frozen && d.run.time>t+.1;
  }, held[0]);
  await page.keyboard.press('r');
  await settled();

  const resources = () => page.evaluate(() => {
    const { textures, geometries, programs, gl } = window.__POWDER_DEBUG__.render;
    return { textures, geometries, programs, gl };
  });
  const before = await resources();
  for (let i=0; i<3; i++) {
    await page.keyboard.press('r');
    await settled();
    expect(await snapshot()).toEqual([0,0,0,0,0,0,0]);
  }
  expect(await resources()).toEqual(before);
  console.log('Orbit and reset',page.viewportSize().width,held,scene.trees,before);
});
