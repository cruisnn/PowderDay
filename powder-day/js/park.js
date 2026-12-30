// The slopestyle course, as pure maths. No three.js in here, so a whole run can be ridden and judged in Node.
// It starts at the top of the mountain, on the rider's right of the groomed run, laid out the way a parkstyle contest is: a start gate on a
// raised deck and two rail sections with three lines to choose from. Then a banked twist carries it out under the chairlift to the first jump,
// it bends back under the chairs over rollers and a hip, and it comes down beside the groomed run for the two biggest jumps and a finish corral.
// Nothing fences it off. Where the two runs lie side by side a long ridge of snow divides them, and where they part there are trees between.
// You can ride across anywhere, either way. Facing downhill (+z), +x is the rider's left. There is room to ride round everything.
import { clamp, lerp, smooth, heightAt, runMid, runHalf, LIFT } from "./land.js";
import { airName } from "./names.js";

export const PARK = { x: 0, half: 24, top: 112, startZ: 117, end: 0, finish: 0, stop: 0 };
// The ridge between the two runs: gap is the snow it has to itself, foot how far its sides reach from its crest.
export const MOUND = { gap: 7, foot: 4, high: 1.5 };
// Where the course lies when it is right beside the groomed run: the same distance from its edge all the way down, so it bends as the run does.
const side = (z) => runMid(z) - runHalf(z) - MOUND.gap - PARK.half;
// The middle of the course. From beside the run it twists out to the far side of the lift line, and then it comes back.
const OUT = -122, TWIST = [178, 352], BACK = [424, 700];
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
const hill = (z) => (heightAt(parkX(z - 2), z - 2) - heightAt(parkX(z + 2), z + 2)) / 4;        // how steeply the hill itself falls here, along the course
const under = (z) => heightAt(parkX(z), z);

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
function build(z0, knotsFor, least = 0) {
  const y0 = under(z0);
  const miss = (free, out) => { const kn = knotsFor(free, out), len = kn[kn.length - 1][0]; return y0 - dropBy(kn, len) - under(z0 + len); };
  const solve = (high) => { let lo = 0, hi = 90; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (high(m)) lo = m; else hi = m; } return q((lo + hi) / 2); };
  let free = solve((m) => miss(m, 0) > 0), out = 0;
  if (free < least) { free = least; out = solve((m) => miss(free, m) < 0); }
  const knots = knotsFor(free, out), len = knots[knots.length - 1][0], n = Math.round(len / STEP) + 1, off = new Float32Array(n), left = miss(free, out);
  let most = 0;
  for (let i = 0; i < n; i++) {
    const s = i * STEP;
    off[i] = y0 - dropBy(knots, s) - under(z0 + s) - left * smooth(len - 8, len, s);
    most = Math.max(most, Math.abs(off[i]));
  }
  off[n - 1] = 0;
  return { z0, z1: z0 + len, len, off, free, most, knots, mid: parkX };
}
const offAt = (sh, z) => { const f = clamp((z - sh.z0) / STEP, 0, sh.off.length - 1.001), i = Math.floor(f); return lerp(sh.off[i], sh.off[i + 1], f - i); };
// The higher the pile, the wider its sides. A kicker's cheeks are cut steep; beside the in-run and the landing they are laid back until you can ride up and over them
const sides = (h, back = 0) => 0.8 + lerp(0.75, 1.3, back) * Math.abs(h);

// ---------- the start ----------
// A level deck to stand on, raised at its downhill end, and a steep roll-in off the front of it.
export const DROP = (() => {
  const z0 = PARK.top, g0 = hill(z0);
  const D = build(z0, (free) => [[0, g0], [1.5, 0.05], [8.5, 0.05], [11.5, tan(35)], [11.5 + free, tan(35)], [19.5 + free, hill(z0 + 19.5 + free)]]);
  Object.assign(D, { kind: "drop", id: "drop", x: parkX(z0 + 9), edge: z0 + 9, half: 9 });
  D.reach = D.half + sides(D.most) + 0.5;
  D.at = (u, z) => { const h = offAt(D, z); return u <= D.half ? h : h * (1 - smooth(D.half, D.half + sides(h), u)); };
  return D;
})();

// ---------- boxes and rails ----------
// len: metres of steel. hw: half its width. top(s): how high the steel stands above the snow s metres along it.
// cw: how close you have to be to be drawn onto it (the smaller ones forgive more).
const flat = (h) => () => h;
const jib = (id, name, size, kind, len, hw, cw, top) => ({ id, name, size, kind, len, hw, cw, top });
const LINES = [12, 0, -12];     // the easy line on the rider's left, the middle one, and the hard one on the right
const ROWS = [
  [jib("box", "Flat box", "S", "box", 6, 0.45, 1.3, flat(0.3)),
    jib("flatdown", "Flat-down box", "M", "box", 9, 0.32, 1.0, (s) => 0.3 + 0.5 * (s < 4 ? s / 4 : (9 - s) / 5)),
    jib("rail", "Flat rail", "L", "rail", 9, 0.07, 0.7, flat(0.45))],
  [jib("floor", "Dance floor", "S", "box", 6, 0.75, 1.4, flat(0.3)),
    jib("rainbow", "Rainbow box", "M", "box", 7, 0.32, 1.0, (s) => 0.3 + 0.7 * Math.sin(Math.PI * s / 7)),
    jib("kink", "Kinked rail", "L", "rail", 12, 0.07, 0.65, (s) => 0.5 + 0.5 * (s < 4 ? 0 : s < 8 ? (s - 4) / 4 : (12 - s) / 4))]
];
export const JIBS = [], SECTIONS = [];
let cursor = Math.ceil(DROP.z1) + 10, last = DROP.z1 - 6;
ROWS.forEach((row, r) => {
  const sec = { id: "rail-" + (r + 1), name: r ? "Rail two" : "Rail one", kind: "rails", from: last, gate: cursor, v: 9.5 };
  row.forEach((j, i) => {
    j.z = cursor; j.x = parkX(cursor) + LINES[i]; j.m = bend(cursor + j.len / 2); j.section = sec.id; j.h0 = j.top(0); j.R = 3.5 + 5 * j.h0; j.wide = Math.max(j.hw + 0.5, 0.95);
    j.z0 = j.z - j.R; j.z1 = j.z + 2; j.reach = j.wide + 1.2; j.mid = (z) => lineX(j, z);
    j.ramp = (s) => s < 0 ? j.h0 * smooth(-j.R, -0.4, s) : j.h0 * (1 - smooth(0.4, 2, s));       // the snow that carries you up onto it
    j.at = (u, z) => j.ramp(z - j.z) * (1 - smooth(j.wide, j.wide + 1, u));
    JIBS.push(j);
  });
  sec.z0 = cursor - 8; sec.z1 = cursor + Math.max(...row.map((j) => j.len)) + 2;
  const near = [sec.z0, sec.z1].map(parkX);
  sec.x0 = Math.min(...near) - 16; sec.x1 = Math.max(...near) + 16;
  last = sec.z1 - 1; cursor = Math.ceil(sec.z1) + (r ? 0 : 16);
  SECTIONS.push(sec);
});

// ---------- the jumps ----------
// take: degrees above level at the lip. run: metres of in-run that is part of the shape. curve and ramp: the kicker.
// table: metres from lip to knuckle, falling at `fall` degrees. land: the landing's angle. ease: where the landing lets you back onto the hill.
// least: the shortest the landing may be. gap: hill left alone above it.
// dig: how far the in-run is dug down to find the snow the jump is built from. wK, wL: kicker and landing widths.
// v: the speed the course sets you up for at the lip, in metres a second. It is worked out from the flight itself (see aim).
const JUMP_AT = [352, 724, 0];     // where each one starts. The last follows straight on from the one before
const SIZES = {
  M: { take: 21, run: 14, curve: 10, ramp: 4.5, table: 14, fall: 12, knuckle: 2.5, land: 31, least: 18, ease: 9, dig: 1.6, wK: 10, wL: 16, gap: 6 },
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
function jump(size, z0, n) {
  const J = { ...SIZES[size], size, kind: "jump", id: "jump-" + n, name: ["Jump one", "Jump two", "Jump three"][n - 1] };
  const pre = J.run + J.curve + J.ramp, g0 = hill(z0), gA = g0 + J.dig / (0.8 * J.run);
  const sh = build(z0, (free, out) => {
    const a = pre + J.table, b = a + J.knuckle, c = b + free, d = c + J.ease + out + (out ? 6 : 0), g = hill(z0 + d);
    return [[0, g0], [q(J.run * 0.4), gA], [J.run, gA], [J.run + J.curve, -tan(J.take)], [pre, -tan(J.take)], [pre, tan(J.fall)], [a, tan(J.fall)],
      [b, tan(J.land)], [c, tan(J.land)], ...(out ? [[c + J.ease, g - 0.13], [c + J.ease + out, g - 0.13]] : []), [d, g]];
  }, J.least);
  Object.assign(J, sh, { pre, lip: z0 + pre, kick: z0 + J.run, knuckleZ: z0 + pre + J.table, land0: z0 + pre + J.table + J.knuckle });
  J.x = parkX(J.lip); J.land1 = J.land0 + sh.free;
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
  return J;
}
export const JUMPS = [];
["M", "L", "XL"].forEach((size, i) => {
  const J = jump(size, JUMP_AT[i] || cursor + SIZES[size].gap, i + 1);
  JUMPS.push(J);
  SECTIONS.push({ id: J.id, name: J.name, kind: "jump", from: Math.max(last, J.kick - 80), gate: J.kick, v: J.vin, size });      // above that, the speed is your own
  last = J.land0; cursor = Math.ceil(J.z1);
});
PARK.end = JUMPS[2].z1; PARK.finish = Math.round(PARK.end + 10); PARK.stop = PARK.finish + 36;

// ---------- the contest dressing ----------
// How wide the course is, from its middle to its edge: widest at the rails and the big jumps, and a narrow banked track where it winds between them.
const wide = (z) => { const a = apart(z), J = JUMPS[0]; return a > 0 ? lerp(PARK.half, lerp(15, 20, smooth(J.z0 - 30, J.z0, z) * (1 - smooth(J.z1 - 8, J.z1 + 30, z))), a) : PARK.half; };
// Below the last landing the outer edge comes in, so that a run ends under the finish arch. The groomed run's side stays open.
export const CORRAL = 12;
export const halfAt = (z) => lerp(wide(z), CORRAL, smooth(PARK.end - 9, PARK.finish + 4, z));
// How much of the course there is here: 0 above and below it, 1 all the way down it
export const parkSpan = (z) => smooth(PARK.top - 46, PARK.top - 6, z) * (1 - smooth(PARK.finish + 8, PARK.stop + 110, z));
// Where the built things stand. All of it is off the snow people ride, except the legs of the two gantries.
const beside = (z, d) => ({ x: parkX(z) + d, z });
export const STAGE = {
  gate: { ...beside(PARK.top + 14, 0), half: 7.2, high: 6.6 },                                       // the gantry you drop in under, a little way down the in-run so it frames the course
  arch: { ...beside(PARK.finish, 0), half: CORRAL + 1, high: 7.2 },                                  // the finish
  tower: { ...beside(Math.round(JUMPS[2].land0 + 2), -PARK.half - 9), r: 4.5 },                      // the judges, on the outer bank beside the last landing
  screen: { ...beside(PARK.finish + 14, -CORRAL - 8), r: 5 },                                           // the scoreboard, beside the corral
  sign: { ...beside(PARK.top + 13.4, 9.7), r: 0.9 }                                                  // what a park asks of you, beside the start gate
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
  ...LIFT.towers.filter((t) => t.z > PARK.top && t.z < BACK[1]).map((t) => ({ x: t.x, z: t.z, r: 0.6 }))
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
// The twists are banked: the outside of each bend is built up and the inside is cut down, so the snow carries you round. BANK: metres past the
// edge that it takes to run out into the hill
const BANK = 12;
const tilt = (z) => {
  const J = JUMPS[0], on = smooth(SECTIONS[1].z1 + 2, SECTIONS[1].z1 + 30, z) * (1 - smooth(BACK[1] - 40, BACK[1], z)) * (1 - smooth(J.z0 - 24, J.z0 - 4, z) * (1 - smooth(J.z1 + 2, J.z1 + 26, z)));
  return on > 0 ? clamp((parkX(z + 9) - 2 * parkX(z) + parkX(z - 9)) / 81 * -15, -0.15, 0.15) * on : 0;
};
// Between the first jump and the second: two rollers right across the course, and a hip on the rider's right to carve up and come off sideways.
// at: metres left of the middle. long, wide: how far it reaches from its top
export const WAVES = [
  { kind: "roller", z: 506, at: 0, high: 1.15, long: 13, wide: 0 },
  { kind: "roller", z: 545, at: 0, high: 1.25, long: 13, wide: 0 },
  { kind: "hip", z: 612, at: -8, high: 1.9, long: 12, wide: 8 }
];
const hump = (t) => { if (t >= 1) return 0; const c = Math.cos(t * Math.PI / 2); return c * c; };
function waves(d, z, w) {
  let h = 0;
  for (const v of WAVES) if (Math.abs(z - v.z) < v.long) h += v.high * hump(Math.abs(z - v.z) / v.long) * (v.wide ? hump(Math.abs(d - v.at) / v.wide) : 1 - smooth(w - 4, w + 3, Math.abs(d)));
  return h;
}

const SHAPES = [DROP, ...JIBS, ...JUMPS];
export const inPark = (x, z) => z >= PARK.top && z <= PARK.stop && Math.abs(x - parkX(z)) <= wide(z) + 2;
// metres of shaped snow above (or below) the hill's own snow
export function lift(x, z) {
  if (z < PARK.top - 26 || z > PARK.finish + 14) return 0;
  let h = mound(x, z);
  const d = x - parkX(z), w = wide(z), u0 = Math.abs(d);
  if (u0 > w + BANK) return h;
  const t = tilt(z);
  h += berm(d, z, w) + waves(d, z, w);
  if (t) h += t * (u0 <= w ? d : Math.sign(d) * w * (1 - smooth(w, w + BANK, u0)));
  for (const s of SHAPES) {
    if (z < s.z0 || z > s.z1) continue;
    const u = Math.abs(x - s.mid(z));
    if (u < s.reach) h += s.at(u, z);
  }
  return h;
}
// the box or rail lying past (x, z), near enough to be drawn onto it
export function steelAt(x, z) {
  if (z < SECTIONS[0].z0 || z > SECTIONS[1].z1) return null;
  for (const j of JIBS) if (z >= j.z && z <= j.z + j.len && Math.abs(x - lineX(j, z)) < j.cw) return j;
  return null;
}
// how far its steel stands above the snow that is drawn there (the snow ramp is already in the snow), or -1 off either end
export const steelTop = (j, z) => { const s = z - j.z; return s < 0 || s > j.len ? -1 : j.top(s) - j.ramp(s); };
// the jump whose kicker you are on
export function jumpAt(x, z) {
  for (const J of JUMPS) if (z >= J.kick - 1 && z <= J.lip + 2 && Math.abs(x - parkX(z)) < J.wK / 2 + 1) return J;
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
  const u = Math.abs(x - parkX(z));
  if (u > wide(z)) return out;
  for (const s of SECTIONS) {
    if (z >= s.gate) continue;
    if (z >= s.from && u < (s.kind === "jump" ? 13 : 16)) { out.v = s.v; out.help = s.kind === "jump" && z > s.gate - 22; }
    break;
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
const SLIDE = { S: 7, M: 10, L: 13 }, AIR = { S: 5, M: 7, L: 9, XL: 11 };
// what the judges give it, out of the 20 a section is worth
export function points(t) {
  if (t.fell) return 1;
  if (t.kind === "slide") return Math.min(20, (SLIDE[t.size] + (t.side ? 4 : 0) + (t.sw ? 2 : 0)) * clamp(t.part / 0.8, 0, 1));
  if (!t.section) return 0;
  const p = AIR[t.size] + 2.5 * Math.abs(t.half) + 6 * Math.abs(t.flip || 0) + (t.grab ? 3 : 0) + (t.sw ? 2 : 0);
  return Math.min(20, p * (t.at === "short" ? 0.5 : 1) * (t.clean ? 1 : 0.6));
}
// A run's score out of 100: the best thing you did in each of the five sections, and less for doing the same thing twice.
// tricks: [{ section, name, pts }] in the order they happened
export function judge(tricks) {
  const best = new Map(), seen = new Set();
  for (const t of tricks) {
    if (!t.section) continue;
    const pts = t.pts * (seen.has(t.name) ? 0.7 : 1);
    if (t.pts > 1) seen.add(t.name);
    if (!best.has(t.section) || pts > best.get(t.section).pts) best.set(t.section, { pts, name: t.name });
  }
  const sections = SECTIONS.map((s) => ({ id: s.id, name: s.name, pts: Math.round((best.get(s.id)?.pts || 0) * 10) / 10, trick: best.get(s.id)?.name || "" }));
  return { total: Math.round(sections.reduce((a, s) => a + s.pts, 0) * 10) / 10, sections };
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
const ridge = (a, b) => follow(a, b, -MOUND.foot, MOUND.foot, 1, [], 6, moundX);
export const PATCHES = [
  ...follow(DROP.z0 - 1, DROP.z1 + 1, -DROP.reach, DROP.reach, 0.7, [DROP.z0 + 1.5, DROP.edge, DROP.z0 + 11.5]),
  ...JIBS.map((j) => { const xs = [j.z0 - 0.5, j.z + j.len + 1].map((z) => lineX(j, z)); return { x0: Math.min(...xs) - j.reach, x1: Math.max(...xs) + j.reach, z0: j.z0 - 0.5, z1: j.z + 3, fine: 0.5, zs: [j.z] }; }),
  ...JUMPS.flatMap((J) => follow(J.z0 - 1, J.z1 + 1, -J.reach, J.reach, 0.7, [J.kick, J.lip, J.knuckleZ, J.land0, J.land1])),
  // the ridge, where there is one
  ...[[PARK.top - 26, TWIST[0]], [BACK[1], PARK.finish + 14]].flatMap(([a, b]) => { while (apart(a) < 1 && a > PARK.top) a -= 2; while (b < BACK[0] && apart(b) < 0.97) b += 2; return ridge(a, b); }),
  // the hip
  ...WAVES.filter((v) => v.kind === "hip").map((v) => ({ x0: parkX(v.z) + v.at - v.wide - 4, x1: parkX(v.z) + v.at + v.wide + 4, z0: v.z - v.long, z1: v.z + v.long, fine: 1, zs: [] }))
];
