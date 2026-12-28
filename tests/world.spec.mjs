import { test, expect } from "@playwright/test";

// Use the built-in still camera clock to sample real simulation frames at fixed
// intervals. This keeps jump and scanner assertions independent of GPU speed.
let page;
const issues = [];
test.beforeAll(async ({ browser }, info) => {
  const { baseURL, viewport, isMobile, hasTouch } = info.project.use;
  page = await browser.newPage({ baseURL, viewport, isMobile, hasTouch, ignoreHTTPSErrors: true });
  page.on("console", m => { if (m.type() === "error") issues.push(m.text()); });
  page.on("pageerror", error => issues.push(error.message));
  page.on("response", r => { if (r.status() >= 400) issues.push(r.status() + " " + r.url()); });
  page.on("requestfailed", r => issues.push(r.url() + " " + r.failure()?.errorText));
  await page.route(baseURL + "/?*", async route => {
    const response = await route.fetch();
    const html = await response.text();
    const start = html.indexOf("world.frame(view, t, game.S);");
    const end = html.indexOf("} else {", start);
    expect(start).toBeGreaterThan(0);
    const clock = `
      const tricks = [], scans = [];
      game.on("trick", r => tricks.push(r));
      game.on("scan", () => scans.push(t));
      window.hill = { game, world, tricks, scans, save, advance(seconds, render) {
        for (let i = 0; i < Math.round(seconds * 60); i++) view = game.tick(t += 1 / 60);
        if (render) world.frame(view, t, game.S);
      }};
    `;
    await route.fulfill({ response, body: html.slice(0, start) + clock + html.slice(end) });
  });
  await page.goto("/?still&aa=0");
  await page.waitForFunction(() => window.hill, null, { timeout: 90000 });
  await page.evaluate(() => document.fonts.ready);
});

test.afterAll(async () => { await page?.close(); });
test.afterEach(async () => {
  expect(issues).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
const advance = (seconds, render = false) => page.evaluate(([t, draw]) => hill.advance(t, draw), [seconds, render]);
async function capture(name) {
  const problem = await page.evaluate(() => {
    const view = document.querySelector(".view.is-in:not([inert])");
    const areas = [document.documentElement, document.body, view, ...document.querySelectorAll("dialog[open]")];
    return areas.filter(el => el && el.scrollWidth > el.clientWidth).map(el => el.className || el.tagName);
  });
  expect(problem).toEqual([]);
  await page.screenshot({ path: test.info().outputPath(name + ".png"), timeout: 120000, animations: "disabled" });
}
async function begin(phase) {
  await page.evaluate(phase => hill.game.begin({ phase }), phase);
  await expect(page.locator(".view[inert]")).toHaveCount(0);
}

test("walk through the square, meet a moving rider and get a reply", async () => {
  await begin("title");
  await page.locator(".stub--go").click();
  await advance(1.1, true);
  const crowd = () => page.evaluate(() => hill.world.part("square").people.guests.map(g => g.root.position.toArray()));
  const before = await crowd();
  expect(before).toHaveLength(10);
  const bubble = page.locator(".banter");
  await expect(bubble).toBeVisible();
  const first = await bubble.textContent();
  await capture("square");
  await bubble.click();
  await advance(0.8, true);
  expect(await crowd()).not.toEqual(before);
  await expect(bubble).not.toHaveText(first);
});

test("walk up to real shot glasses, collect one and reopen by shortcut", async () => {
  await begin("base");
  await advance(1);
  if (test.info().project.use.hasTouch) {
    const pad = page.getByRole("button", { name: "Walk forward" });
    const rect = await pad.boundingBox();
    await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
    await page.mouse.down();
    await advance(6.6, true);
    await page.mouse.up();
  } else {
    await page.keyboard.down("w");
    await advance(5.3, true);
    await page.keyboard.up("w");
  }
  await expect(page.locator(".counter")).toBeVisible();
  const detail = await page.evaluate(() => {
    const { scene, camera } = hill.world, glass = scene.getObjectByName("Shot glass · Powder Day");
    const crystal = glass.getObjectByName("Crystal");
    const centre = glass.getWorldPosition(camera.position.clone());
    return {
      kind: crystal.geometry.type, transparent: crystal.material.transparent,
      distance: camera.position.distanceTo(centre), x: centre.project(camera).x,
      cups: scene.getObjectsByProperty("name", "Enamel mug").length, fov: camera.fov
    };
  });
  expect(detail.kind).toBe("LatheGeometry");
  expect(detail.transparent).toBe(true);
  expect(detail.distance).toBeLessThan(1.15);
  expect(Math.abs(detail.x)).toBeLessThan(0.1);
  expect(detail.cups).toBeGreaterThan(1);
  expect(detail.fov).toBeLessThan(55);
  await capture("windowsill");
  await page.getByRole("button", { name: "Next glass" }).click();
  await advance(0.5);
  await page.getByRole("button", { name: "Add to shelf" }).click();
  expect(await page.evaluate(() => hill.save.hasGlass("niseko"))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(page.locator(".counter")).toHaveCount(0);
  await advance(2);
  await page.locator(".window-go").click();
  await advance(2);
  await expect(page.locator(".counter")).toBeVisible();
});

test("RFID scan opens both arms before crossing, closes behind and boards", async () => {
  await begin("title");
  await begin("base");
  await advance(1);
  await page.locator(".lift-go").click();
  const gate = () => page.evaluate(() => {
    const { game, world, scans } = hill, entrance = world.scene.getObjectByName("Chairlift entrance");
    return {
      angles: entrance.getObjectsByProperty("name", "Barrier arm").map(o => o.rotation.y * 180 / Math.PI),
      green: game.S.boarding.green, gap: game.S.skier.z - entrance.position.z, scans: scans.length
    };
  });
  await advance(1.1, true);
  expect((await gate()).angles.map(Math.abs)).toEqual([0, 0]);
  await advance(1.05, true);
  const moving = await gate();
  expect(moving.green).toBe(true);
  expect(moving.angles[0]).toBeGreaterThan(0);
  expect(moving.angles[0]).toBeLessThan(85);
  expect(moving.gap).toBeGreaterThan(1);
  await advance(1.1, true);
  const open = await gate();
  expect(open.angles[0]).toBeCloseTo(85);
  expect(open.angles[1]).toBeCloseTo(-85);
  expect(Math.abs(open.gap)).toBeLessThan(0.6);
  expect(open.scans).toBe(1);
  await capture("open-gate");
  await advance(2.15, true);
  const exit = await gate();
  expect(exit.gap).toBeLessThan(-3);
  expect(exit.green).toBe(false);
  expect(exit.angles[0]).toBe(0);
  await advance(1);
  expect(await page.evaluate(() => hill.game.state.phase)).toBe("lift");
});

test("trail map drops at the arch, ski every feature and score tricks", async () => {
  await begin("title");
  await page.getByRole("radio", { name: "Terrain Park" }).check();
  await page.getByRole("button", { name: "Drop into Terrain Park" }).click();
  await advance(0.9, true);
  const park = await page.evaluate(() => {
    const { world, game } = hill, root = world.scene.getObjectByName("Terrain park");
    const names = ["TERRAIN PARK", "Kicker S", "Kicker M", "Kicker XL", "Funbox", "Rainbow rail", "Straight rail", "Safety net"];
    const banner = root.getObjectByName(names[0]);
    return {
      run: game.state.run, z: game.skier.z,
      features: names.filter(n => root.getObjectByName(n)?.isMesh),
      projected: banner.getWorldPosition(world.camera.position.clone()).project(world.camera).toArray()
    };
  });
  expect(park.run).toBe("park");
  expect(park.z).toBeLessThan(179);
  expect(park.features).toHaveLength(8);
  for (const axis of park.projected) expect(Math.abs(axis)).toBeLessThan(1);
  await capture("arch");
  await page.locator(".spin").click();
  await advance(1.5, true);
  await capture("takeoff");
  await advance(0.7);
  expect(await page.evaluate(() => hill.game.skier.park.flying)).toBe(true);
  await advance(1);
  await page.locator(".spin").click();
  await page.locator(".spin").click();
  await advance(6.7);
  await page.locator(".grab").click();
  const grind = await page.evaluate(() => {
    const { game, world, advance } = hill;
    for (let i = 0; i < 180 && !game.skier.slide; i++) advance(1 / 60);
    advance(0.07, true);
    return world.scene.getObjectByName("Grind sparks").visible;
  });
  expect(grind).toBe(true);
  await capture("rail");
  await advance(9);
  const result = await page.evaluate(() => hill.tricks.map(t => t.name));
  expect(result).toEqual(["360°", "Funbox Grind", "720°", "Rail Grind", "Grab", "Rail Grind"]);
});

test("summit park choice, daily course, ghost recording and aurora remain available", async () => {
  await begin("top");
  await advance(1);
  await page.getByRole("button", { name: /Terrain Park/i }).click();
  await advance(1);
  expect(await page.evaluate(() => hill.game.skier.park.eligible)).toBe(true);
  await begin("title");
  await page.getByRole("radio", { name: "Slalom" }).check();
  await page.locator(".view:not([inert]) .map-go").click();
  await advance(1, true);
  expect(await page.evaluate(() => hill.game.S.slalom.gates.length)).toBe(16);
  await begin("title");
  await page.locator(".view:not([inert]) .map-go").click();
  await advance(119);
  await page.getByRole("button", { name: /Race ghost/ }).click();
  await advance(1);
  expect(await page.evaluate(() => !!hill.game.S.ghost)).toBe(true);
  await begin("title");
  await page.getByRole("button", { name: /Sky and snow/ }).click();
  await page.getByRole("button", { name: "Aurora" }).click();
  await advance(0.5, true);
  expect(await page.evaluate(() => hill.world.atmos.E.aurora)).toBe(1);
});
