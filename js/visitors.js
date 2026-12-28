import * as T from "three";
import { patio, SCANNER } from "./town.js";
import { group, mesh, batch } from "./scenery.js";
import { smooth } from "./land.js";

// Short clear routes leave room around the benches, fire ring and scanner.
const routes = [
  [-2.1, 16.1, 2.5, 16.1], [-5.7, 9.4, -0.9, 9.4], [1.7, 11.5, 4.9, 11.5],
  [-5.3, 15.64, -5.45, 15.7], [-2.03, 13.65, -2.12, 13.8], [2.3, 8.2, 4.5, 8.2],
  [2.05, 13.35, 5.25, 13.6], [-7.6, 16.85, -3.3, 17.8],
  [-2.7, 2.5, -2.7, 5.7], [2.8, -1.4, 2.8, 3.2]
];
const names = ["Yuki", "Rae", "Zak", "Bea", "Tomo", "Mo", "Jin", "Sam", "Jo", "Aki"];
const chat = ["Fresh 30cm up top!", "Meet you at the lodge window", "Park booters are mint today",
  "One more lap?", "Save me a seat by the fire", "Hot cocoa before last chair?",
  "Send a 720 off the big kicker!", "First tracks in the birch!", "Singles line over here!", "See you at the summit!"];
const replies = ["Hey! Fancy a lap?", "Coming up with us?", "Race you to the lift!", "Grab a seat!", "You made it!"];

function rider(parent, i) {
  const root = group(parent, 0, 0, 0, names[i]);
  const jacket = [0xff3a22, 0x158ceb, 0xffab04, 0xfa347f, 0x00c5aa, 0xd047ed, 0x247bdc, 0xb8ed20, 0xf35129, 0xffb621][i];
  const navy = 0x192841, white = 0xfff5da, cuff = i % 2 ? 0xffcb30 : white;
  const parka = group(root, 0, 0.77, 0, "Parka");
  const body = batch(parka, "Jacket and gear");
  body.oval(jacket, 0, 0.36, 0, 0.32, 0.45, 0.224);
  body.box(jacket, 0, 0.2, 0, 0.55, 0.37, 0.35);
  body.box(cuff, 0, 0.31, 0.005, 0.565, 0.089, 0.405);
  body.box(navy, 0, 0.29, 0.222, 0.02, 0.56, 0.014);
  body.oval(cuff, 0, 0.635, 0, 0.266, 0.11, 0.22);
  body.oval([0xe9a369, 0xa66043, 0xffcfa0][i % 3], 0, 0.84, 0.022, 0.207, 0.231, 0.193);
  body.oval(navy, 0, 0.863, 0.144, 0.23, 0.119, 0.121);
  body.oval(0x38dfff, 0, 0.873, 0.176, 0.203, 0.084, 0.103);
  body.oval(white, -0.078, 0.893, 0.267, 0.04, 0.01, 0.009, 0.42);
  body.oval(jacket, 0, 1.012, -0.006, 0.222, 0.186, 0.221);
  body.post(cuff, 0, 0.988, 0, 0.232, 0.074);
  if (i % 3) body.oval(white, 0, 1.21, 0, 0.081, 0.08, 0.081);
  for (const side of i % 2 ? [0] : [-1, 1]) {
    const w = side ? 0.109 : 0.3, x = side * 0.064, tilt = i % 2 ? -0.36 : 0.315;
    body.box(navy, x, 0.41, -0.26, w, 1.66, 0.05, tilt);
    for (const s of [-1, 1]) {
      body.oval(cuff, x - s * Math.sin(tilt) * 0.82, 0.41 + s * Math.cos(tilt) * 0.82, -0.26, w / 2, 0.113, 0.026, tilt);
      body.box(jacket, x - s * Math.sin(tilt) * 0.64, 0.41 + s * Math.cos(tilt) * 0.64, -0.26, w, 0.137, 0.055, tilt);
    }
  }
  body.finish();
  const limbs = [-1, 1].map(s => {
    const leg = group(root, s * 0.143, 0.82, 0, "Leg"), arm = group(parka, s * 0.303, 0.536, 0, "Arm");
    const pants = batch(leg, "Snow pants"), sleeve = batch(arm, "Sleeve");
    pants.post(navy, 0, -0.316, 0, 0.125, 0.681);
    pants.box(0x323849, 0, -0.696, 0.068, 0.24, 0.213, 0.385);
    pants.box(cuff, 0, -0.596, 0.024, 0.232, 0.05, 0.277);
    sleeve.oval(jacket, s * 0.06, -0.208, 0, 0.115, 0.313, 0.132, s * 0.21);
    sleeve.oval(navy, s * 0.105, -0.49, 0.04, 0.096, 0.121, 0.109);
    pants.finish(); sleeve.finish();
    return { leg, arm, s };
  });
  root.scale.setScalar(0.91 + 0.04 * (i % 4));
  const shadow = mesh(root, new T.CircleGeometry(0.5, 16), new T.MeshBasicMaterial({ color: 0x16223c, transparent: true, opacity: 0.33, depthWrite: false }), 0, 0.014);
  shadow.rotation.x = -Math.PI / 2;
  return { root, parka, limbs };
}

export function crowd(scene, groundAt) {
  const root = group(scene, 0, 0, 0, "Local riders"), v = new T.Vector3();
  const guests = routes.map(([x, z, ex, ez], i) => {
    const spot = i < 8 ? patio : (x, z) => ({ x: SCANNER.x + x, z: SCANNER.z + z });
    return { ...rider(root, i), start: spot(x, z), end: spot(ex, ez), i, name: names[i], near: false };
  });
  let time = 0, talking = null, until = 0, next = 0, turn = 0;
  function reply(guest) {
    if (!guest) return;
    talking = guest; until = time + 3; next = until + 1.5;
    guest.words = replies[(guest.i + turn++) % replies.length];
  }
  function update(S, camera, dt) {
    root.visible = S.phase === "base" && !S.inspect;
    if (!root.visible) return;
    time += dt;
    const visible = [];
    for (const g of guests) {
      const { root: body, start, end, i } = g;
      const t = (time * 0.103 + i * 0.331 + 0.13) % 1, u = smooth(0.065, 0.435, Math.min(t, 1 - t));
      const dx = end.x - start.x, dz = end.z - start.z;
      const x = start.x + dx * u, z = start.z + dz * u, d = Math.hypot(x - camera.position.x, z - camera.position.z);
      body.visible = d < 40 && d > 0.66;
      if (!body.visible) continue;
      const stride = Math.sin(8 * time + i) * Math.min(1, Math.hypot(dx, dz)) * Math.sin(Math.PI * u);
      const facing = d < 2.8 || (talking === g && time < until) ? Math.atan2(camera.position.x - x, camera.position.z - z)
        : Math.atan2(dx, dz) + (t > 0.5 ? Math.PI : 0);
      const angle = facing - body.rotation.y;
      body.rotation.y += Math.atan2(Math.sin(angle), Math.cos(angle)) * Math.min(1, dt * 6);
      body.position.set(x, groundAt(x, z) + (i < 8 ? 0.066 : 0.025), z);
      g.parka.rotation.z = 0.032 * Math.sin(2 * time + i);
      g.parka.position.y = 0.77 + 0.034 * Math.abs(stride);
      for (const { leg, arm, s } of g.limbs) {
        leg.rotation.x = s * 0.42 * stride;
        arm.rotation.x = -s * 0.5 * stride;
        arm.rotation.z = s < 0 && talking === g && time < until ? -2.3 + Math.sin(time * 8) * 0.23 : 0;
      }
      v.copy(body.position); v.y += 2.18; v.project(camera);
      if (v.z > 1 || v.z < -1 || Math.abs(v.x) > 0.99 || Math.abs(v.y) > 0.95 || d > 23) continue;
      g.left = (v.x + 1) / 2; g.top = (1 - v.y) / 2;
      v.copy(body.position).project(camera);
      g.bottom = (1 - v.y) / 2;
      visible.push(g);
      if (d < 2.35 && !g.near) reply(g);
      g.near = d < 2.35;
    }
    if (time >= next && visible.length) {
      const centre = visible.filter(g => Math.abs(g.left - 0.5) < 0.33);
      const choices = centre.length ? centre : visible;
      talking = choices[turn++ % choices.length];
      talking.words = chat[talking.i]; until = time + 3.9; next = time + 5;
    }
    S.bubble?.(time < until && visible.includes(talking) ? talking : null, visible);
  }
  return { update, reply, guests };
}
