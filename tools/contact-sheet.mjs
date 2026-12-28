// Ski one real run on a laptop screen and a phone screen, photograph it, and lay
// the frames out on one sheet. Nothing is retouched: every frame is the page itself.
//   node tools/contact-sheet.mjs desktop|phone   take that screen's frames
//   node tools/contact-sheet.mjs sheet           lay them out in reports/
// With no argument it does all three. It needs a server on port 4179 (see README).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

const site = process.env.POWDER_URL || 'http://127.0.0.1:4179/', store = join(tmpdir(), 'powder-frames');
const args = ['--mute-audio', '--enable-unsafe-swiftshader', '--disable-gpu-watchdog', '--enable-gpu', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'];
const SCREENS = {
  desktop: { width: 1440, height: 900, frames: ['title', 'bowl', 'glades', 'jump', 'slash', 'lanterns', 'gate', 'home'] },
  phone: { width: 390, height: 844, frames: ['title', 'glades', 'jump', 'lanterns', 'home', 'keepsake'] }
};
const NAMES = { title: 'Title', bowl: 'Summit Bowl, linked turns', glades: 'Birch Glades', jump: 'The Rollers, big lip', slash: 'Slash', lanterns: 'Lantern Trail', gate: 'Village gate', home: 'Home, looking back at your line', keepsake: 'The picture you keep' };
mkdirSync(store, { recursive: true });

async function photograph(name) {
  const { width, height, frames } = SCREENS[name], phone = name === 'phone', faults = [], notes = {};
  const browser = await chromium.launch({ args });
  const page = await (await browser.newContext({ viewport: { width, height }, hasTouch: phone, isMobile: phone, deviceScaleFactor: phone ? 2 : 1 })).newPage();
  page.on('console', m => { if (['error', 'warning'].includes(m.type()) && !m.text().includes('ReadPixels')) faults.push(m.text()); });
  page.on('pageerror', e => faults.push(e.message));
  page.on('response', r => { if (r.status() >= 400) faults.push(r.status() + ' ' + r.url()); });
  // Stop the clock from the first frame, so a slow renderer still draws at full sharpness.
  await page.addInitScript(() => { let g; Object.defineProperty(window, '__POWDER__', { get: () => g, set: v => { g = v; v.hold(); } }); });
  await page.goto(site);
  await page.waitForFunction(() => window.__POWDER__?.loaded);
  await page.evaluate(async () => {
    const m = await import('/src/mountain.js'), clamp = v => Math.max(-1, Math.min(1, v)), G = __POWDER__;
    // Someone who knows the hill: linked turns down the best line.
    const line = r => { const t = .55 + .01 * r.speed, d = r.d + r.speed * t; return { steer: clamp(3 * (Math.atan2(m.centre(d) + m.line(d) - r.x, r.speed * t) - Math.atan(m.fallLine(r.d + r.speed * .5)))) }; };
    const until = (stop, drive = line) => { for (let i = 0; i < 9000 && !stop(G.ride); i++) G.ski(1 / 60, drive); };
    // Then two committed turns, one each way.
    const linked = (from, way) => { until(r => r.d > from && !r.air); G.ski(1, () => ({ steer: way })); G.ski(1.25, () => ({ steer: -way })); };
    window.shots = {
      title() { G.ski(4); },
      bowl() { document.getElementById('go').click(); linked(285, 1); },
      glades() { if (G.ride.phase === 'ready') document.getElementById('go').click(); until(r => r.d > 742); until(r => Math.abs(r.edge) > .97 && !r.air); G.ski(.25, line); },
      jump() { until(r => r.d > 1488); until(r => r.air && r.airTime > .5); },
      slash() { until(r => r.d > 1700); const way = Math.sign(G.ride.edge) || 1; G.ski(.42, () => ({ steer: way, slash: true })); },
      lanterns() { linked(1870, 1); },
      gate() { until(r => r.d > 2205); },
      home() { until(r => r.phase === 'done'); G.ski(9); }
    };
  });
  for (const frame of frames) {
    if (frame === 'keepsake') {
      await page.evaluate(() => { navigator.canShare = undefined; });
      const [file] = await Promise.all([page.waitForEvent('download'), page.locator('#keep').tap()]);
      await file.saveAs(join(store, `${name}-${frame}.png`));
      continue;
    }
    const s = await page.evaluate(frame => { shots[frame](); const { triangles, calls, sharp } = __POWDER__.draw(); return { triangles, calls, sharp, d: Math.round(__POWDER__.ride.d) }; }, frame);
    notes[frame] = `${Math.round(s.triangles / 1000)}k triangles, ${s.calls} draw calls`;
    console.log(name, frame, JSON.stringify(s));
    if (frame === 'home') await page.waitForFunction(() => getComputedStyle(document.getElementById('finish')).opacity === '1');
    await page.waitForTimeout(2200); // Let the words settle.
    await page.screenshot({ path: join(store, `${name}-${frame}.png`) });
  }
  await browser.close();
  writeFileSync(join(store, name + '.json'), JSON.stringify(notes));
  if (faults.length) { console.error(faults.join('\n')); process.exitCode = 1; } else console.log(name, 'clean: no console errors, page errors or missing files');
}

async function sheet() {
  const note = name => JSON.parse(readFileSync(join(store, name + '.json'), 'utf8')), notes = { desktop: note('desktop'), phone: note('phone') };
  const data = (name, frame) => 'data:image/png;base64,' + readFileSync(join(store, `${name}-${frame}.png`)).toString('base64');
  const card = name => frame => `<figure><img src="${data(name, frame)}"><figcaption><b>${NAMES[frame]}</b><span>${notes[name][frame] ?? '1200 × 1500 PNG'}</span></figcaption></figure>`;
  const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 2680, height: 1200 } });
  await page.goto(site + 'README.md'); // Same origin, for the fonts and the mark.
  await page.setContent(`<!doctype html><meta charset="utf-8"><style>
    @font-face { font-family: Saira; src: url(${site}assets/fonts/saira-headline.woff2); }
    @font-face { font-family: Hanken; src: url(${site}assets/fonts/hanken-grotesk.woff2); }
    * { box-sizing: border-box; margin: 0; }
    body { width: 2680px; padding: 72px; background: #0b1017; color: #fff; font: 500 25px/1.35 Hanken, sans-serif; }
    header { display: flex; align-items: center; gap: 36px; margin-bottom: 52px; }
    header img { width: 132px; }
    h1 { font: 800 104px/.92 Saira, sans-serif; text-transform: uppercase; }
    header p { margin-left: auto; text-align: right; color: #b9cbe0; }
    h2 { font: 800 40px/1 Saira, sans-serif; text-transform: uppercase; margin: 56px 0 24px; color: #7cc7f0; }
    .wide { display: grid; grid-template-columns: 1fr 1fr; gap: 34px 28px; }
    .tall { display: grid; grid-template-columns: repeat(5, 390fr) 675.2fr; gap: 26px; align-items: start; }
    figure img { display: block; width: 100%; border-radius: 6px; }
    figcaption { display: flex; justify-content: space-between; gap: 16px; padding-top: 12px; }
    .tall figcaption { display: block; } span { color: #93a8c0; display: block; }
  </style>
  <header><img src="${site}assets/brand/crest-360.png"><h1>Powder Day</h1><p>One run, top to bottom, as the page draws it.<br>No retouching.</p></header>
  <h2>Laptop, 1440 × 900</h2><div class="wide">${SCREENS.desktop.frames.map(card('desktop')).join('')}</div>
  <h2>Phone, 390 × 844</h2><div class="tall">${SCREENS.phone.frames.map(card('phone')).join('')}</div>`);
  await page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map(i => i.decode())); });
  mkdirSync('reports', { recursive: true });
  await page.screenshot({ path: 'reports/opus_rebuild_contact_sheet.png', fullPage: true });
  await browser.close();
}

const job = process.argv[2];
if (!job || job === 'desktop') await photograph('desktop');
if (!job || job === 'phone') await photograph('phone');
if (!job || job === 'sheet') await sheet();
