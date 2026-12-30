// The slopestyle course, as pure maths. No three.js in here, so a whole run can be ridden and judged in Node.
// Facing downhill, +x is left. The air line and the street line share a start,
// a central spine and a finish. A snow ridge links the park to the piste.
import { clamp, lerp, smooth, heightAt, runMid, runHalf, LIFT } from "./land.js";
import { airName } from "./names.js";

export const PARK = { x: 0, half: 31, top: 112, startZ: 117, end: 0, finish: 0, stop: 0 };
// The ridge between the two runs: gap is the snow it has to itself, foot how far its sides reach from its crest.
export const MOUND = { gap: 7, foot: 4, high: 1.5 };
// Where the course lies when it is right beside the groomed run: the same distance from its edge all the way down, so it bends as the run does.
const side = (z) => runMid(z) - runHalf(z) - MOUND.gap - PARK.half;
// The middle of the course. From beside the run it twists out to the far side of the lift line, and then it comes back.
const OUT = -131, TWIST = [216, 330], BACK = [480, 700];
export const parkX = (z) => { const w = smooth(TWIST[0], TWIST[1], z) * (1 - smooth(BACK[0], BACK[1], z)); return w > 0 ? lerp(side(z), OUT, w) : side(z); };
PARK.x = parkX(PARK.top);
// 0 where the course and the groomed run lie side by side with the ridge between them, 1 where there are trees between
export const apart = (z) => z <= TWIST[0] || z >= BACK[1] ? 0 : smooth(3, 16, side(z) - parkX(z));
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
  ["plaza", "Steps and step-up", 184, "rails"],
  ["transfer", "Rainbow transfer", 266, "rails"],
  ["jump-1", "Table and down-flat-down", 360, "jump"],
  ["spine", "Giant hip-spine", 466, "jump"],
  ["wall", "Wallride and cannon", 568, "rails"],
  ["frame", "A-frame plaza", 667, "rails"],
  ["jump-2", "Big air and side hip", 765, "jump"],
  ["gap", "Roller to gap rail", 883, "rails"],
  ["jump-3", "Money booter and corner", 987, "jump"]
].map(([id, name, gate, kind]) => ({ id, name, gate, kind }));
const A = 11, B = -11;
export const JIBS = [];
// Knots give height above the local grade. A climb at the same rate as
// the hill falls makes a level segment in world space.
function rail(section, id, name, z, offset, len, profile, opts = {}) {
  const x = parkX(z) + offset, m = bend(z + len / 2) + (opts.angle || 0);
  const grade = (heightAt(x, z) - heightAt(x + m * len, z + len)) / len;
  const top = (s) => profile(clamp(s, 0, len), grade);
  const h0 = top(0), gap = opts.gap || 0, R = 9 + gap;
  const j = { section, id, name, x, z, m, len, top, h0, R, gap, track: offset > 0 ? "A" : "B",
    size: "L", kind: opts.hubba ? "hubba" : "rail", hw: opts.hubba ? 0.42 : 0.075,
    cw: opts.hubba ? 1.05 : 0.82, stairs: opts.stairs || 0, wide: 1.1,
    z0: z - R, z1: z + 2, reach: 2.2 };
  j.mid = (z) => lineX(j, z);
  const edge = gap ? -gap : j.stairs ? 0.65 : 0;
  j.ramp = (s) => s < -gap ? h0 * smooth(-R, -gap, s) : h0 * (1 - smooth(edge, gap ? -0.2 : 2, s));
  j.at = (u, z) => j.ramp(z - j.z) * (1 - smooth(j.wide, j.reach, u));
  // Support the last metre and the ski tips as they clear the cannon.
  // Beyond that, the snow falls away below the rider's launch tangent.
  if (id === "cannon") {
    const entry = j.ramp;
    j.z1 = z + len + 3;
    j.ramp = (s) => s < 2 ? entry(s) : (top(s) + (grade + 0.16) * Math.max(0, s - len))
      * smooth(len - 3, len, s) * (1 - smooth(len + 1.6, len + 3, s));
  }
  JIBS.push(j);
}
const down = (s) => 1.04 - 0.023 * s;
const kink = (s, g) => 1.05 + g * clamp(s - 5, 0, 3) - 0.16 * Math.max(0, s - 8);
rail("plaza", "down", "Stair down-rail", 184, B, 13, down, { stairs: 20 });
for (const side of [-1, 1]) rail("plaza", "hubba" + side, "Angled hubba", 184, B + 3.8 * side, 13, down, { hubba: true, angle: side * 0.065 });
rail("transfer", "gap-down", "Gap to down-bar", 266, B - 4, 14, down, { gap: 1.25 });
rail("transfer", "rainbow", "High rainbow", 266, B + 4, 15, (s) => 1 + 3.1 * Math.sin(Math.PI * s / 15));
rail("jump-1", "dfd", "Down-flat-down", 361, B, 17, kink);
rail("wall", "cannon", "Cannon", 566, A, 9, (s, g) => 0.92 + (g + 0.16) * Math.max(0, s - 5));
rail("frame", "a-frame", "Up-flat-down", 666, A, 15, (s, g) => 0.9 + (g + 0.18) * Math.min(s, 3) + g * clamp(s - 3, 0, 2) - (5 * g + 0.54) * Math.max(0, s - 5) / 10);
rail("frame", "stairs", "Lower stair rail", 666, B, 16, down, { stairs: 23 });
for (const side of [-1, 1]) rail("frame", "kink" + side, "Double-kink hubba", 666, B + 3.9 * side, 16, kink, { hubba: true });
rail("gap", "flat-down", "Gap to flat-down", 884, B, 16, (s, g) => 0.95 + g * Math.min(s, 4) - 0.12 * Math.max(0, s - 4), { gap: 1.35 });
rail("gap", "roller-rail", "Roller to rainbow", 899, A, 13, (s) => 0.88 + 1.2 * Math.sin(Math.PI * s / 13));

// ---------- the jumps ----------
// take: degrees above level at the lip. run: metres of in-run that is part of the shape. curve and ramp: the kicker.
// table: metres from lip to knuckle, falling at `fall` degrees. land: the landing's angle. ease: where the landing lets you back onto the hill.
// least: the shortest the landing may be. gap: hill left alone above it.
// dig: how far the in-run is dug down to find the snow the jump is built from. wK, wL: kicker and landing widths.
// v: the speed the course sets you up for at the lip, in metres a second. It is worked out from the flight itself (see aim).
const SIZES = {
  M: { take: 21, run: 14, curve: 10, ramp: 4.5, table: 15, fall: 12, knuckle: 2.5, land: 31, least: 18, ease: 9, dig: 1.6, wK: 10, wL: 16, gap: 6 },
  L: { take: 23, run: 16, curve: 11.5, ramp: 5, table: 21, fall: 10, knuckle: 3, land: 33, least: 21, ease: 10, dig: 2, wK: 11, wL: 18, gap: 6 },
  XL: { take: 25, run: 18, curve: 13, ramp: 5.5, table: 28, fall: 11, knuckle: 3.5, land: 35, least: 24, ease: 11, dig: 2.4, wK: 12, wL: 20, gap: 12 }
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
function jump(size, z0, id, name, offset, spec = SIZES[size]) {
  const mid = (z) => parkX(z) + offset;
  const J = { ...spec, size, kind: spec.kind || "jump", track: offset === A ? "A" : offset === B ? "B" : "AB", id, name };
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
  J.reach = J.wL / 2 + sides(sh.most, 1) + 0.5;
  J.at = (u, z) => { const h = offAt(J, z), w = J.halfAt(z); return u <= w ? h : h * (1 - smooth(w, w + sides(h, Math.max(smooth(J.lip, J.lip + 7, z), 1 - smooth(J.kick, J.kick + 6, z))), u)); };
  // The speed controller also accelerates over the last part of the in-run.
  // Allow for that extra speed, especially on the short, steep spine.
  J.approach = J.vin - (J.kind === "spine" ? 1.5 : 0.4);
  return J;
}
export const JUMPS = [
  jump("M", 330, "jump-1", "First air", A),
  jump("L", 733, "jump-2", "Big air", A),
  jump("XL", 953, "jump-3", "Money booter", A)
];
export const SPINE = jump("L", 437, "spine", "Giant hip-spine", 0, {
  ...SIZES.M, kind: "spine", take: 30, curve: 8, ramp: 3, dig: 1.48, fall: 19, land: 32, wK: 32, wL: 38
});
// A pitched roof. Each wing rises to a narrow ridge at the middle of the lip.
// The landing opens out beyond the knuckle for a diagonal crossing.
const roof = SPINE.at;
SPINE.at = (u, z) => roof(u, z) - 0.61 * Math.min(u, 2.5) * smooth(SPINE.kick, SPINE.lip, z)
  * (1 - smooth(SPINE.lip, SPINE.land0, z)) * (1 - smooth(3, 10, u));
PARK.end = Math.max(1060, JUMPS[2].z1); PARK.finish = Math.round(PARK.end + 18); PARK.stop = PARK.finish + 36;

// Below the last landing the outer edge comes in, so that a run ends under the finish arch. The groomed run's side stays open.
export const CORRAL = 18;
export const halfAt = (z) => lerp(PARK.half, CORRAL, smooth(PARK.end - 9, PARK.finish + 4, z));
// How much of the course there is here: 0 above and below it, 1 all the way down it
export const parkSpan = (z) => smooth(PARK.top - 46, PARK.top - 6, z) * (1 - smooth(PARK.finish + 8, PARK.stop + 110, z));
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

// ---------- the ridge, the banks, the rollers and the hip ----------
// The ridge rises and falls as it runs down the hill, so each place to cross it is a little different. The bank on the far side of the
// course is a berm: ride up it and it turns you back into the line. Where the course is on its own there is a berm on both sides.
const span = (z) => smooth(PARK.top - 26, PARK.top + 4, z) * (1 - smooth(PARK.end, PARK.finish + 14, z));
export function mound(x, z) {
  const t = Math.abs(x - moundX(z)) / MOUND.foot;
  if (t >= 1) return 0;
  const c = Math.cos(t * Math.PI / 2);
  return (MOUND.high + 0.3 * Math.sin(z / 11 + 0.8)) * c * c * span(z) * (1 - apart(z));
}
function berm(d, z, w) {
  const o = Math.abs(d) - w;                 // metres past the course's edge
  if (o <= -5 || o >= 7) return 0;
  return (1.6 + 0.35 * Math.sin(z / 17 + (d > 0 ? 2 : 0))) * smooth(-5, 1, o) * (1 - smooth(1, 7, o)) * span(z) * (d > 0 ? apart(z) : 1);
}
// The hips crest on a diagonal. Their downhill side opens into the next
// lane. A wallride has a rising outside edge with a timber coping above it.
export const WAVES = [
  { id: "plaza", kind: "step-up", track: "A", z: 181, at: A, high: 3.1, long: 14, wide: 7, skew: 0.34 },
  { id: "transfer", kind: "berm", track: "A", z: 267, at: 6, high: 2.7, long: 17, wide: 10, skew: -0.48 },
  { id: "wall", kind: "wallride", track: "B", z: 570, at: -19, high: 5, long: 23, wide: 10, skew: 0 },
  { id: "jump-2", kind: "hip", track: "B", z: 766, at: B, high: 4.3, long: 18, wide: 9, skew: 0.58 },
  { id: "gap", kind: "roller", track: "A", z: 850, at: A, high: 0.88, long: 10, wide: 7, skew: 0 },
  { id: "gap", kind: "roller", track: "A", z: 873, at: A, high: 1.1, long: 10, wide: 7, skew: 0 },
  { id: "jump-3", kind: "corner", track: "B", z: 991, at: B, high: 5.3, long: 22, wide: 10, skew: -0.65 }
];
for (const v of WAVES) {
  const skew = v.wide * Math.abs(v.skew);
  Object.assign(v, { z0: v.z - v.long - skew, z1: v.z + v.long + skew, mid: (z) => parkX(z) + v.at,
    reach: v.wide, kick: v.z - v.long, lip: v.z, size: v.high > 4 ? "L" : "M",
    land0: v.z + 2, land1: v.z + 2 * v.long, ease: 5 });
  v.atSnow = (dx, z) => {
    const t = (z - v.z - dx * v.skew) / v.long, u = Math.abs(dx) / v.wide;
    if (Math.abs(t) >= 1 || u >= 1) return 0;
    const bell = 0.5 + 0.5 * Math.cos(t * Math.PI);
    if (v.kind === "wallride") return v.high * bell * (dx > 0 ? (1 - u) ** 2 : 1 - smooth(0, 0.32, u));
    const profile = v.kind === "roller" ? bell : t < 0 ? (1 + t) ** 2.5 : 1 - smooth(0, 1, t);
    return v.high * profile * (1 - smooth(0.48, 1, u));
  };
}
const AIRS = [...JUMPS, SPINE];
for (const section of SECTIONS) {
  const features = [...AIRS, ...WAVES, ...JIBS, DROP].filter((f) => (f.section || f.id) === section.id);
  section.features = features;
  section.z0 = Math.min(...features.map((f) => f.z0));
  section.z1 = Math.max(...features.map((f) => f.section ? f.z + f.len : f.z1));
}
const SHAPES = [DROP, ...JIBS, ...AIRS, ...WAVES];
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
  for (const J of AIRS) if (z >= J.kick - 1 && z <= J.lip + 2 && Math.abs(x - J.mid(z)) < J.wK / 2 + 1) return J;
  for (const v of WAVES) if (v.kind !== "roller" && z >= v.z0 && z < v.z1 && Math.abs(x - v.mid(z)) < v.wide) return v;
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
    if (z < J.kick - 74 || z >= J.kick || Math.abs(x - J.mid(z)) > J.wK / 2 + 4) continue;
    out.v = J.approach; out.help = z > J.kick - 22;
    return out;
  }
  for (const j of JIBS) {
    if (z < j.z - 42 || z > j.z || Math.abs(d - (j.x - parkX(j.z))) > 6) continue;
    out.v = 10.5;
    return out;
  }
  for (const v of WAVES) {
    if (z >= v.z0 - 30 && z < v.z && Math.abs(d - v.at) < v.wide) out.v = 13.5;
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
  ...JIBS.map((j) => { const xs = [j.z0 - 0.5, j.z + j.len + 1].map((z) => lineX(j, z)); return { x0: Math.min(...xs) - j.reach, x1: Math.max(...xs) + j.reach, z0: j.z0 - 0.5, z1: j.z1 + 1, fine: 0.5, zs: [j.z, j.z1 - 1.4] }; }),
  ...AIRS.flatMap((J) => {
    const marks = [J.kick, J.lip, J.knuckleZ, J.land0, J.land1];
    return follow(J.z0 - 1, J.z1 + 1, 0, 0, 0.75, marks, 6, J.mid).map((p) => {
      let reach = 0;
      for (let z = p.z0; z <= p.z1 + 0.5; z += 0.5) {
        reach = Math.max(reach, J.halfAt(z) + sides(offAt(J, z), 1) + 0.5);
      }
      return { ...p, x0: p.x0 - reach, x1: p.x1 + reach };
    });
  }),
  // the ridge, where there is one
  ...[[PARK.top - 26, TWIST[0]], [BACK[1], PARK.finish + 14]].flatMap(([a, b]) => { while (apart(a) < 1 && a > PARK.top) a -= 2; while (b < BACK[0] && apart(b) < 0.97) b += 2; return ridge(a, b); }),
  ...WAVES.flatMap((v) => follow(v.z0, v.z1, -v.wide, v.wide, 0.75, [v.z], 6, v.mid))
];
