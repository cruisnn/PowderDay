// The slopestyle course, as pure maths. No three.js in here, so a whole run can be ridden and judged in Node.
// Facing downhill, +x is left. Both lines share a start, quarter-hip and finish.
import { clamp, lerp, smooth, heightAt, runMid, runHalf, LIFT, PARK, parkX, parkHalf as halfAt, parkSpan, CORRAL } from "./land.js";
import { airName } from "./names.js";

export { PARK, parkX, halfAt, parkSpan, CORRAL };
export const MOUND = { gap: 7, foot: 5, high: 1.05 };
// The island of trees ends where the last jump opens onto the piste.
export const apart = (z) => 1 - smooth(958, 1010, z);
export const moundX = (z) => runMid(z) - runHalf(z) - MOUND.gap / 2;
// how far the course moves to the side for each metre down the hill
export const bend = (z) => (parkX(z + 3) - parkX(z - 3)) / 6;
// Steel and logs are straight: each lies along the bend where its middle is
export const lineX = (j, z) => j.x + (j.m || 0) * (z - j.z);
const STEP = 0.25, RAD = Math.PI / 180, tan = (d) => Math.tan(d * RAD), q = (v) => Math.round(v / STEP) * STEP;
const hill = (z, mid = parkX) => (heightAt(mid(z - 2), z - 2) - heightAt(mid(z + 2), z + 2)) / 4;        // how steeply the hill itself falls here, along the course


// ---------- shaped snow ----------
// A shaped line is a list of knots: [metres down the line, how steeply it falls there]. Between knots the fall changes evenly,
// and two knots at one spot make a crease (a lip). Metres dropped by the time you are s down the line:
function dropBy(knots, s) {
  let d = 0;
  for (let i = 0; i < knots.length - 1; i++) {
    const [a, ga] = knots[i], [b, gb] = knots[i + 1];
    if (s <= a) break;
    if (b <= a) continue;
    const e = Math.min(s, b);
    d += (ga + lerp(ga, gb, (e - a) / (b - a))) / 2 * (e - a);
  }
  return d;
}
// The line starts on the hill's own snow. One stretch of it (the landing) is left free, and is made as long as it takes
// for the far end to come back down onto the hill's own snow. A landing that has to be longer than that (least) is dug in below the hill,
// and a gentle run-out brings it back up level. What is kept is how far the line stands above or below the hill.
function build(z0, knotsFor, least = 0, mid = parkX) {
  const under = (z) => heightAt(mid(z), z);
  const y0 = under(z0);
  const miss = (free, out) => { const kn = knotsFor(free, out), len = kn[kn.length - 1][0]; return y0 - dropBy(kn, len) - under(z0 + len); };
  const solve = (high) => { let lo = 0, hi = 90; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (high(m)) lo = m; else hi = m; } return q((lo + hi) / 2); };
  let free = solve((m) => miss(m, 0) > 0), out = 0;
  if (free < least) { free = least; out = Math.min(24, solve((m) => miss(free, m) < 0)); }
  const knots = knotsFor(free, out), len = knots[knots.length - 1][0], n = Math.round(len / STEP) + 1, off = new Float32Array(n), left = miss(free, out);
  let most = 0;
  for (let i = 0; i < n; i++) {
    const s = i * STEP;
    off[i] = y0 - dropBy(knots, s) - under(z0 + s) - left * smooth(len - (out ? out + 10 : 8), len, s);
    most = Math.max(most, Math.abs(off[i]));
  }
  off[n - 1] = 0;
  return { z0, z1: z0 + len, len, off, free, most, knots, mid };
}
const offAt = (sh, z) => { const f = clamp((z - sh.z0) / STEP, 0, sh.off.length - 1.001), i = Math.floor(f); return lerp(sh.off[i], sh.off[i + 1], f - i); };
// The higher the pile, the wider its sides. A kicker's cheeks are cut steep; beside the in-run and the landing they are laid back until you can ride up and over them
const sides = (h, back = 0) => 0.8 + lerp(0.75, 1.3, back) * Math.abs(h);

// ---------- the start ----------
// A level deck to stand on, raised at its downhill end, and a steep roll-in off the front of it.
export const DROP = (() => {
  const z0 = PARK.top, g0 = hill(z0);
  const D = build(z0, (free) => [[0, g0], [1.5, 0.05], [8.5, 0.05], [11.5, tan(35)], [11.5 + free, tan(35)], [19.5 + free, hill(z0 + 19.5 + free)]]);
  Object.assign(D, { kind: "drop", id: "drop", track: "AB", x: parkX(z0 + 9), edge: z0 + 9, half: 13 });
  D.reach = D.half + sides(D.most) + 0.5;
  D.at = (u, z) => { const h = offAt(D, z); return u <= D.half ? h : h * (1 - smooth(D.half, D.half + sides(h), u)); };
  return D;
})();

// A section is a judging slot. Its two lines share the same score, but each
// rail and transition has its own speed, centre and span on the snow.
export const SECTIONS = [
  ["drop", "Split deck", 121, "drop"],
  ["plaza", "Street stairs", 184, "rails"],
  ["transfer", "Rainbow and down rail", 266, "rails"],
  ["jump-1", "First air and down-flat-down", 349, "jump"],
  ["spine", "Giant Quarter-Hip", 484, "jump"],
  ["wall", "Twin steel", 574, "rails"],
  ["frame", "A-frame plaza", 666, "rails"],
  ["jump-2", "Big air and battleship", 766, "jump"],
  ["gap", "Straight rails", 884, "rails"],
  ["jump-3", "Final air and transfer", 982, "jump"]
].map(([id, name, gate, kind]) => ({ id, name, gate, kind }));
export const JIBS = [];

// Steel clearance is measured from the finished snow. Each raised section
// carries its own packed base, so the posts stay short even through a kink.
function rail(section, id, name, z, offset, len, { stairs = 0, hubba = false, deck, profile } = {}) {
  const m = bend(z + len / 2), x = parkX(z) + offset;
  const R = stairs || hubba ? 0 : 10;
  const j = { section, id, name, x, z, m, len, R, gap: 0, track: offset > 0 ? "A" : "B",
    size: "L", kind: hubba ? "hubba" : "rail", hw: hubba ? 0.42 : 0.085,
    cw: hubba ? 1.05 : 0.82, stairs, wide: 1.65, reach: 3.6,
    z0: z - R, z1: z + len + (R ? 6 : 0) };
  j.mid = (z) => lineX(j, z);
  j.ramp = R ? (s) => 0.34 * smooth(-R, 0, s) * (1 - smooth(0, 5, s)) + (deck ? deck(s) : 0) : () => 0;
  j.top = (s) => j.ramp(s) + (profile ? profile(s) : hubba ? 0.59 : 0.8);
  j.h0 = j.top(0);
  j.at = (u, z) => j.ramp(z - j.z) * (1 - smooth(j.wide, j.reach, u));
  JIBS.push(j);
  return j;
}
function plaza(section, id, z, len, stairs) {
  rail(section, id, "Stair down-rail", z, -9, len, { stairs });
  for (const sign of [-1, 1]) rail(section, id + "-ledge" + sign, "Concrete hubba", z, -9 + 3.72 * sign, len, { hubba: true });
}
plaza("plaza", "down", 184, 13, 20);
rail("plaza", "street", "Street flat bar", 184, 9, 14);
rail("transfer", "gap-down", "Down-bar", 266, -9, 15);
rail("transfer", "rainbow", "Rainbow", 266, 9, 11, {
  deck: (s) => 1.65 * Math.sin(Math.PI * clamp(s / 11, 0, 1)),
  profile: (s) => 0.72 + 0.5 * Math.sin(Math.PI * s / 11)
});
rail("wall", "cannon", "Short up-kink", 574, 9, 14, {
  deck: (s) => 0.6 * smooth(9, 12, s) * (1 - smooth(15, 20, s)),
  profile: (s) => 0.74 + 0.24 * smooth(9, 12, s) - 0.26 * smooth(12, 14, s)
});
rail("wall", "long", "Long down-bar", 574, -9, 19);
plaza("frame", "stairs", 666, 16, 23);
rail("frame", "a-frame", "A-frame", 666, 9, 15, {
  deck: (s) => 1.85 * smooth(-1, 4, s) * (1 - smooth(4, 17, s)),
  profile: (s) => 0.68 + 0.5 * Math.min(s / 5, (15 - s) / 10)
});
rail("gap", "flat-down", "Straight down-rail", 884, -9, 16);
rail("gap", "roller-rail", "Long flat bar", 884, 9, 18);

// ---------- the jumps ----------
// take: degrees above level at the lip. run: metres of in-run that is part of the shape. curve and ramp: the kicker.
// table: metres from lip to knuckle, falling at `fall` degrees. land: the landing's angle. ease: where the landing lets you back onto the hill.
// least: the shortest the landing may be. gap: hill left alone above it.
// dig: how far the in-run is dug down to find the snow the jump is built from. wK, wL: kicker and landing widths.
// v: the speed the course sets you up for at the lip, in metres a second. It is worked out from the flight itself (see aim).
const SIZES = {
  M: { take: 19, run: 14, curve: 10, ramp: 4.5, table: 12, fall: 12, knuckle: 2.5, land: 31, least: 18, ease: 9, dig: 1.6, wK: 10, wL: 16, gap: 6 },
  L: { take: 21, run: 16, curve: 11.5, ramp: 5, table: 16, fall: 10, knuckle: 3, land: 33, least: 21, ease: 10, dig: 2, wK: 11, wL: 18, gap: 6 },
  XL: { take: 22, run: 18, curve: 13, ramp: 5.5, table: 20, fall: 11, knuckle: 3.5, land: 35, least: 24, ease: 11, dig: 2.4, wK: 12, wL: 20, gap: 12 }
};
const GRAV = 9.81, AIR_DRAG = 0.005;      // the same air ski.js flies you through
// Where a rider who leaves the lip at v metres a second, straight down the course and without a spring, comes back to the snow.
export function flight(J, v, pop = 0) {
  const c = 1 / Math.hypot(1, bend(J.lip)), t = tan(J.take) * c, inv = 1 / Math.hypot(1, t), dt = 1 / 240;
  let vh = v * inv, vy = vh * t + pop, s = J.pre, y = -dropBy(J.knots, s), high = 0;
  while (s < J.len + 60) {
    vh -= AIR_DRAG * vh * vh * dt; s += vh * c * dt; y += vy * dt - 0.5 * GRAV * dt * dt; vy -= GRAV * dt;
    const snow = J.shape(s);
    high = Math.max(high, y - snow);
    if (y <= snow) { const g = (J.shape(s + 0.35) - J.shape(s - 0.35)) / 0.7 * c; return { z: J.z0 + s, thump: (g * vh - vy) / Math.hypot(1, g), high, vh }; }
  }
  return { z: J.z0 + s, thump: 99, high, vh };
}
function jump(size, z0, id, name, spec = SIZES[size]) {
  const mid = parkX;
  const J = { ...spec, size, kind: spec.kind || "jump", track: "AB", id, name };
  const pre = J.run + J.curve + J.ramp, g0 = hill(z0, mid), gA = g0 + J.dig / (0.8 * J.run);
  const sh = build(z0, (free, out) => {
    const a = pre + J.table, b = a + J.knuckle, c = b + free, d = c + J.ease + out + (out ? 6 : 0), g = hill(z0 + d, mid);
    return [[0, g0], [q(J.run * 0.4), gA], [J.run, gA], [J.run + J.curve, -tan(J.take)], [pre, -tan(J.take)], [pre, tan(J.fall)], [a, tan(J.fall)],
      [b, tan(J.land)], [c, tan(J.land)], ...(out ? [[c + J.ease, g - 0.13], [c + J.ease + out, g - 0.13]] : []), [d, g]];
  }, J.least, mid);
  Object.assign(J, sh, { pre, lip: z0 + pre, kick: z0 + J.run, knuckleZ: z0 + pre + J.table, land0: z0 + pre + J.table + J.knuckle });
  J.x = mid(J.lip); J.land1 = J.land0 + sh.free;
  const under = (z) => heightAt(mid(z), z);
  const y0 = under(z0);
  J.shape = (s) => s <= sh.len ? -dropBy(sh.knots, s) : under(z0 + s) - y0;           // the snow down the middle, measured from where the jump starts
  // the speed that sets you down a quarter of the way into the landing: past the knuckle with metres to spare, and with most of the slope still to come
  J.sweet = J.land0 + Math.min(6, sh.free * 0.26);
  let slow = 6, quick = 30;
  for (let i = 0; i < 30; i++) { const v = (slow + quick) / 2; if (flight(J, v).z < J.sweet) slow = v; else quick = v; }
  J.v = (slow + quick) / 2;
  const rise = dropBy(sh.knots, J.run) - dropBy(sh.knots, pre);            // metres the kicker lifts you: speed you have to bring with you
  J.vin = Math.sqrt(J.v * J.v + 2 * GRAV * rise + 2 * (0.33 + AIR_DRAG * J.v * J.v) * (J.curve + J.ramp));
  J.halfAt = (z) => z <= J.lip ? J.wK / 2 : lerp(J.wK / 2, J.wL / 2, clamp((z - J.lip) / J.table, 0, 1));
  // Account for the speed gained on the last part of the in-run.
  J.approach = J.vin - (J.kind === "spine" ? 1.6 : 0.7);
  return J;
}
export const JUMPS = [
  jump("M", 320, "jump-1", "First air"),
  jump("L", 733, "jump-2", "Big air"),
  jump("XL", 945, "jump-3", "Final air")
];
export const SPINE = jump("L", 459, "spine", "Giant Quarter-Hip", {
  ...SIZES.M, kind: "spine", take: 28, curve: 8, ramp: 3, dig: 1.7, fall: 15, land: 32, wK: 26, wL: 36
});

// The main table and its side takeoff share one continuous surface. Move
// the outside of the lip uphill, then fan the landing out towards +x.
// Both paint and flags use this same curved edge.
const AIRS = [...JUMPS, SPINE];
export const WAVES = [];
for (const J of AIRS) {
  const hip = J === SPINE, half = J.wK / 2;
  J.left = hip ? half : half + 9;
  J.right = half;
  J.shift = hip
    ? (d) => -0.24 * clamp(d, -half, half) - 0.008 * clamp(d, -half, half) ** 2
    : (d) => -3.7 * smooth(half - 1, J.left + 1, d);
  J.lipAt = (d) => J.lip + J.shift(d);
  J.width = (side, z) => lerp(side > 0 ? J.left : J.right, side > 0 ? (hip ? 22 : 19) : J.wL / 2,
    smooth(J.lip - 3, J.land0, z));
  J.reach = 31;
  J.atSnow = (d, z) => {
    const shift = J.shift(d) * smooth(J.z0, J.kick, z) * (1 - smooth(J.land0, J.land1, z));
    const h = offAt(J, z - shift), w = J.width(d, z);
    // Blend directly into the steel lane instead of stacking two snow
    // piles. Its outer cheek rolls away to leave a bypass.
    if (!hip && d < -w) {
      const j = J.rail, u = J.mid(z) + d - j.mid(z);
      const shelf = j.at(Math.max(0, -u), z);
      return lerp(h, shelf, smooth(w, J.mid(z) - j.mid(z) - 1, -d));
    }
    // Keep the outside toe fixed as the landing widens. A moving toe can
    // turn an otherwise clear bypass into a second takeoff at speed.
    const toe = d > 0 ? 26 : w + Math.min(7, sides(h, 1) + 1);
    return h * (1 - smooth(w, toe, Math.abs(d)));
  };
  if (hip) continue;
  const i = JUMPS.indexOf(J), len = J.table + 8;
  // Recover the fall of the hill under the level part of the steel.
  // The battleship has an extra rising bow before it levels off.
  const grade = hill(J.lip + 3);
  const kink = (s) => (grade * clamp(s - 5, 0, 3) + (i === 1 ? 0.55 * smooth(3, 5, s) : 0))
    * (1 - smooth(8, len - 2, s));
  const j = rail(J.id, ["dfd", "battleship", "transfer"][i], ["Down-flat-down", "Battleship", "Deck transfer"][i],
    J.lip - 3.5, -half - 7, len, {
      deck: (s) => 1.45 * smooth(-10, 2, s) * (1 - smooth(len - 5, len + 6, s)) + 0.72 * kink(s),
      profile: (s) => 0.73 + 0.28 * kink(s)
    });
  J.rail = j;
  j.integrated = true;
  WAVES.push({ kind: "hip", id: J.id, track: "A", mid: (z) => J.mid(z) + half + 4.5, z0: J.z0,
    z1: J.z1, z: J.lipAt(half + 4.5), wide: 4.5, lip: J.lipAt(half + 4.5), land0: J.land0, land1: J.land1 });
}
JIBS.sort((a, b) => a.z - b.z);

// Where the built things stand. All of it is off the snow people ride, except the legs of the two gantries.
const beside = (z, d) => ({ x: parkX(z) + d, z });
export const STAGE = {
  gate: { ...beside(PARK.top + 14, 0), half: 12.5, high: 6.6 },                                       // the gantry you drop in under, a little way down the in-run so it frames the course
  arch: { ...beside(PARK.finish, 0), half: CORRAL + 1, high: 7.2 },                                  // the finish
  tower: { ...beside(Math.round(JUMPS[2].land0 + 2), -PARK.half - 9), r: 4.5 },                      // the judges, on the outer bank beside the last landing
  screen: { ...beside(PARK.finish + 14, -CORRAL - 8), r: 5 },                                           // the scoreboard, beside the corral
  sign: { ...beside(PARK.top + 13.4, 15.5), r: 0.9 }                                                  // what a park asks of you, beside the start gate
};
// The wording on the course. The four duties are the ones a park in Japan asks of everyone who rides it.
export const WORDS = {
  name: ["Slopestyle", "\u30b9\u30ed\u30fc\u30d7\u30b9\u30bf\u30a4\u30eb"], start: ["Start", "\u30b9\u30bf\u30fc\u30c8"], finish: ["Finish", "\u30d5\u30a3\u30cb\u30c3\u30b7\u30e5"],
  judges: ["Judges", "\u30b8\u30e3\u30c3\u30b8"], score: ["Score", "\u30b9\u30b3\u30a2"],
  duties: [
    ["Read the signs and do what they ask", "\u63b2\u793a\u677f\u306a\u3069\u306e\u6ce8\u610f\u66f8\u306b\u5f93\u3046"],
    ["Ride inside what you can do", "\u81ea\u3089\u306e\u80fd\u529b\u3068\u6280\u8853\u306e\u7bc4\u56f2\u5185\u3067\u6ed1\u8d70\u3059\u308b"],
    ["See that the landing is clear before you drop", "\u7740\u5730\u70b9\u306e\u5468\u56f2\u306e\u5b89\u5168\u3092\u78ba\u8a8d\u3057\u3066\u304b\u3089\u30b9\u30bf\u30fc\u30c8\u3059\u308b"],
    ["Wear a helmet and the padding you need", "\u30d8\u30eb\u30e1\u30c3\u30c8\u305d\u306e\u4ed6\u5fc5\u8981\u306a\u9632\u5177\u3092\u7740\u7528\u3059\u308b"]
  ],
  smart: ["Start small", "Make a plan", "Always look", "Respect", "Take it easy"]
};
// What stands on the snow and is solid: the legs of the gantries, and the lift towers beside the course where it winds under the chairs
export const POSTS = [
  ...[STAGE.gate, STAGE.arch].flatMap((g) => [-1, 1].map((s) => ({ x: g.x + s * g.half, z: g.z, r: 0.3 }))),
  ...LIFT.towers.filter((t) => t.z > PARK.top && t.z < PARK.stop).map((t) => ({ x: t.x, z: t.z, r: 0.6 }))
];

// ---------- the ridge and the banks ----------
// The ridge rises and falls as it runs down the hill, so each place to cross it is a little different. The bank on the far side of the
// course is a berm: ride up it and it turns you back into the line. Where the course is on its own there is a berm on both sides.
const span = (z) => smooth(PARK.top - 26, PARK.top + 4, z) * (1 - smooth(PARK.end, PARK.finish + 14, z));
export function mound(x, z) {
  const t = Math.abs(x - moundX(z)) / MOUND.foot;
  if (t >= 1) return 0;
  const c = Math.cos(t * Math.PI / 2);
  return (MOUND.high + 0.1 * Math.sin(z / 11 + 0.8)) * c * c * span(z) * (1 - apart(z));
}
function berm(d, z, w) {
  const o = Math.abs(d) - w;                 // metres past the course's edge
  if (o <= -5 || o >= 7) return 0;
  return (1.08 + 0.1 * Math.sin(z / 17 + (d > 0 ? 2 : 0))) * smooth(-5, 1, o) * (1 - smooth(1, 7, o)) * span(z) * (d > 0 ? apart(z) : 1);
}
for (const section of SECTIONS) {
  const features = [...AIRS, ...WAVES, ...JIBS, DROP].filter((f) => (f.section || f.id) === section.id);
  section.features = features;
  section.z0 = Math.min(...features.map((f) => f.z0));
  section.z1 = Math.max(...features.map((f) => f.section ? f.z + f.len : f.z1));
}
const SHAPES = [DROP, ...JIBS.filter((j) => !j.integrated), ...AIRS];
const rows = new Map();
for (const s of SHAPES) for (let b = Math.floor(s.z0 / 16); b <= Math.floor(s.z1 / 16); b++) {
  if (!rows.has(b)) rows.set(b, []);
  rows.get(b).push(s);
}
export const inPark = (x, z) => z >= PARK.top && z <= PARK.stop && Math.abs(x - parkX(z)) <= halfAt(z) + 2;
export function lift(x, z) {
  if (z < PARK.top - 26 || z > PARK.finish + 14) return 0;
  let h = mound(x, z);
  const d = x - parkX(z);
  if (Math.abs(d) > PARK.half + 7) return h;
  h += berm(d, z, halfAt(z));
  const shapes = rows.get(Math.floor(z / 16));
  if (shapes) for (const s of shapes) {
    if (z < s.z0 || z > s.z1) continue;
    const dx = x - s.mid(z), u = Math.abs(dx);
    if (u < s.reach) h += s.atSnow ? s.atSnow(dx, z) : s.at(u, z);
  }
  return h;
}
// the ledge or rail lying past (x, z), near enough to be drawn onto it
export function steelAt(x, z) {
  if (z < JIBS[0].z || z > JIBS.at(-1).z + JIBS.at(-1).len) return null;
  for (const j of JIBS) if (z >= j.z && z <= j.z + j.len && Math.abs(x - lineX(j, z)) < j.cw) return j;
  return null;
}
// how far its steel stands above the snow that is drawn there (the snow ramp is already in the snow), or -1 off either end
export const steelTop = (j, z) => { const s = z - j.z; return s < 0 || s > j.len ? -1 : j.top(s) - j.ramp(s); };
// the jump whose kicker you are on
export function jumpAt(x, z) {
  for (const J of AIRS) {
    const d = x - J.mid(z);
    if (d >= -J.right - 1 && d <= J.left + 1 && z >= J.kick - 6 && z <= J.lipAt(d) + 2) return J;
  }
  return null;
}
// where a jump put you down: short of the landing, on it, or past it
export const landedAt = (J, z) => z < J.land0 - 1 ? "short" : z > J.land1 + J.ease * 0.8 ? "long" : "landing";

// What the course is doing for you here. v: the speed it settles you to on the way in to the next feature (0 when it leaves you be).
// help: it is also bringing you up to that speed, so the line through the middle always makes the landing.
// Beside the features, and out on the ridge and the bank, it leaves you alone.
const _zone = { v: 0, help: false };
export function zoneAt(x, z, out = _zone) {
  out.v = 0; out.help = false;
  if (z < PARK.top || z > PARK.end) return out;
  const d = x - parkX(z);
  if (Math.abs(d) > PARK.half) return out;
  for (const J of AIRS) {
    if (z < J.kick - 74 || z >= J.kick || d < -J.right - 2 || d > J.width(1, J.land0) + 0.5) continue;
    // The earlier, angled edge shortens the table for a transfer.
    out.v = J.approach - (J === SPINE ? 0 : (J.size === "XL" ? 0.15 : 0.36) * smooth(J.wK / 2 - 2, J.wK / 2 + 1, d));
    out.help = z > J.kick - 22;
    return out;
  }
  for (const j of JIBS) {
    if (z < j.z - 42 || z > j.z || Math.abs(d - (j.x - parkX(j.z))) > 6) continue;
    out.v = 10.5;
    return out;
  }
  return out;
}

// ---------- tricks ----------
// A trick is what the rider did, as plain numbers:
//   on steel   { kind: "slide", section, size, part (how much of it you rode, 0 to 1), side (rode it sideways), sw (riding switch) }
//   in the air { kind: "air", section ("" away from a jump), size, half (half turns, + to the rider's left), grab, sw, at ("short", "landing", "long"), clean, fell }
const cap = (s) => s[0].toUpperCase() + s.slice(1);
export function trickName(t, ride = "ski", goofy = false) {
  const board = ride === "board", sw = t.sw ? "switch " : "";
  if (t.kind === "slide") return cap(sw + (board ? (t.side ? "boardslide" : "50-50") : (t.side ? "rail slide" : "50-50")));
  if (t.flip || t.hold && t.hold !== "none") return airName({ ...t, grab: t.grab ? t.hold || "none" : "" }, ride, goofy);
  const grab = t.grab ? (board ? "Indy" : "Safety") : "";
  if (!t.half) return cap(sw + (grab ? grab + " grab" : "straight air"));
  const left = t.half > 0, way = board ? (left !== goofy ? "frontside" : "backside") : (left ? "left" : "right");
  return cap(sw + way + " " + Math.abs(t.half) * 180 + (grab ? " " + grab : ""));
}
const SLIDE = { S: 7, M: 10, L: 14 }, AIR = { S: 5, M: 7, L: 9, XL: 11 };
// what the judges give it, out of the 20 a section is worth
export function points(t) {
  if (t.fell) return 1;
  if (t.kind === "slide") return Math.min(20, (SLIDE[t.size] + (t.side ? 4 : 0) + (t.sw ? 2 : 0)) * clamp(t.part / 0.8, 0, 1));
  if (!t.section) return 0;
  const p = AIR[t.size] + 2.5 * Math.abs(t.half) + 6 * Math.abs(t.flip || 0) + (t.grab ? 3 : 0) + (t.sw ? 2 : 0);
  return Math.min(20, p * (t.at === "short" ? 0.5 : 1) * (t.clean ? 1 : 0.6));
}
// A run's score out of 100: the best five distinct sections, and less for doing the same thing twice.
// tricks: [{ section, name, pts }] in the order they happened
export function judge(tricks) {
  const best = new Map(), seen = new Set();
  for (const t of tricks) {
    if (!t.section) continue;
    const pts = t.pts * (seen.has(t.name) ? 0.7 : 1);
    if (t.pts > 1) seen.add(t.name);
    if (!best.has(t.section) || pts > best.get(t.section).pts) best.set(t.section, { pts, name: t.name });
  }
  // Keep the finish card in course order and show only the five scores
  // that add up to its headline total. The split deck is an approach.
  const card = SECTIONS.filter((s) => s.kind !== "drop").map((s) => {
    const hit = best.get(s.id);
    return { id: s.id, name: s.name, pts: Math.round(clamp(hit?.pts || 0, 0, 20) * 10) / 10, trick: hit?.name || "" };
  });
  const counted = new Set([...card].sort((a, b) => b.pts - a.pts).slice(0, 5));
  const sections = card.filter((s) => counted.has(s));
  return { total: Math.round(sections.reduce((sum, s) => sum + s.pts, 0) * 10) / 10, sections };
}

// where the finely meshed snow has to go (x0, x1, z0, z1), as short boxes that follow the bend
// fine: how fine, in metres. zs: the creases, which need a row of the mesh of their own
const follow = (z0, z1, a, b, fine, zs = [], step = 6, at = parkX) => {
  const out = [], n = Math.ceil((z1 - z0) / step), d = (z1 - z0) / n;
  for (let i = 0; i < n; i++) {
    const p = z0 + i * d, r = p + d, xa = at(p), xb = at(r);
    out.push({ x0: Math.min(xa, xb) + a, x1: Math.max(xa, xb) + b, z0: p, z1: r, fine, zs: zs.filter((z) => z >= p && z < r) });
  }
  return out;
};
const ridge = (a, b) => follow(a, b, -MOUND.foot, MOUND.foot, 0.75, [], 6, moundX);
export const PATCHES = [
  ...follow(DROP.z0 - 1, DROP.z1 + 1, -DROP.reach, DROP.reach, 0.7, [DROP.z0 + 1.5, DROP.edge, DROP.z0 + 11.5]),
  ...JIBS.map((j) => { const xs = [j.z0 - 0.5, j.z1 + 1].map((z) => lineX(j, z)); return { x0: Math.min(...xs) - j.reach, x1: Math.max(...xs) + j.reach, z0: j.z0 - 0.5, z1: j.z1 + 1, fine: 0.5, zs: [j.z, j.z1 - 1.4] }; }),
  ...AIRS.flatMap((J) => {
    const marks = [J.kick, J.lip, J.knuckleZ, J.land0, J.land1];
    return follow(J.z0 - 1, J.z1 + 1, -J.wL / 2 - 8, J.reach, 0.75, marks, 6, J.mid);
  }),
  // the ridge, where there is one
  ...ridge(958, PARK.finish + 14)
];
