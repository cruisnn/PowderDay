// The slopestyle course, as pure maths. No three.js in here, so a whole run can be ridden and judged in Node.
// Facing downhill, +x is left. Three lanes share a start deck and finish.
import { clamp, lerp, smooth, heightAt, runMid, runHalf, LIFT, PARK, parkX, parkHalf as halfAt, parkSpan, CORRAL } from "./land.js";
import { parkExtension, offsetAt } from "./lines.js";
import { PIPE, PIPE_SECTIONS, pipeSnow } from "./pipe.js";
import { airName, slideName } from "./names.js";

export { PARK, parkX, halfAt, parkSpan, CORRAL };
export const MOUND = { gap: 7, foot: 5, high: 1.05 };
// The island of trees ends where the last jump opens onto the piste.
export const apart = (z) => 1 - smooth(958, 1010, z);
export const moundX = (z) => runMid(z) - runHalf(z) - MOUND.gap / 2;
// how far the course moves to the side for each metre down the hill
export const bend = (z) => (parkX(z + 3) - parkX(z - 3)) / 6;
// Mesh, snow, attraction and takeoff all use the same centre and tangent.
export const lineX = (j, z) => j.x + (j.m || 0) * (z - j.z) + (j.bow ? j.bow(z) : 0);
export const railHeading = (j, z) => Math.atan(j.bow ? lineX(j, z + .5) - lineX(j, z - .5) : j.m || 0);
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
  const D = build(z0, (free) => [[0, g0], [1.5, 0.05], [8.5, 0.05], [11.5, tan(40)], [11.5 + free, tan(40)], [19.5 + free, hill(z0 + 19.5 + free)]]);
  Object.assign(D, { kind: "drop", id: "drop", track: "AB", x: parkX(z0 + 9), edge: z0 + 9, half: 13 });
  D.reach = D.half + sides(D.most) + 0.5;
  D.at = (u, z) => { const h = offAt(D, z); return u <= D.half ? h : h * (1 - smooth(D.half, D.half + sides(h), u)); };
  return D;
})();

// A section is a judging slot. Its two lines share the same score, but each
// rail and transition has its own speed, centre and span on the snow.
export const SECTIONS = [
  ["drop", "Split deck", 121, "drop"],
  ["opening", "Summit air", 205, "jump"],
  ["plaza", "Street stairs", 195, "rails"],
  ["transfer", "Rainbow and down rail", 280, "rails"],
  ["jump-1", "First air", 349, "jump"],
  ["garden", "Rail garden", 382, "rails"],
  ["spine", "Banked hip", 484, "jump"],
  ["wall", "Twin steel", 502, "rails"],
  ["step", "Step over", 612, "jump"],
  ["frame", "A-frame plaza", 641, "rails"],
  ["jump-2", "Middle air", 768, "jump"],
  ["gap", "Straight rails", 800, "rails"],
  ["jump-3", "Final air", 957, "jump"],
  ["outlet", "Home stretch", 957, "rails"]
].map(([id, name, gate, kind]) => ({ id, name, gate, kind }));
export const JIBS = [];
// Launchers and paired rails have their own takeoff and ride-out tests.
// All steel shares one contact surface and one position in the renderer.
export const TRANSFERS = [];

// Steel clearance is measured from the finished snow. Each raised section
// carries its own packed base, so the posts stay short even through a kink.
function rail(section, id, name, z, lane, len, { stairs = 0, hubba = false, box = false, side = 0, deck, profile, kind, offset, bow, radius, tier } = {}) {
  const track = lane > 0 ? "A" : "B";
  const m = bend(z + len / 2), x = parkX(z) + (offset ?? offsetAt(track, z)) + 3.72 * side;
  const plaza = stairs || hubba, R = plaza ? 18 : 15;
  const wide = plaza ? 4.55 : box ? 2.75 : 1.95;
  const j = { section, id, name, x, z, m, len, R, gap: 6.4, track,
    size: "L", bow, radius, tier, kind: kind || (stairs ? "plaza" : hubba ? "hubba" : box ? "box" : "rail"), hw: radius || (hubba ? 0.42 : box ? 0.65 : 0.085),
    cw: hubba || box ? 0.82 : 0.69, stairs, wide, reach: wide + 3.5,
    z0: z - R, z1: z + len + 8 };
  j.mid = (z) => lineX(j, z);
  // The stair plinth drops through the flight, leaving a raised runout.
  const base = deck || (s => plaza
    ? (2.38 - 1.16 * clamp(s / len, 0, 1)) * (1 - smooth(len, len + 8, s))
    : 1.12 * (1 - smooth(len - 3, len + 8, s)));
  // On the DFD reverse the fall of both the stairs and hill for the flat.
  const grade = stairs ? hill(z + len/2, j.mid) + 1.16/len : 0;
  const clearance = profile || (s => stairs ? 1.36 - 1.25 * grade * (clamp(s/7.5,0,1) - clamp((s-7.5)/1.25,0,1))
    : hubba ? 1.36 : box ? .65 : .79);
  j.top = s => base(s) + clearance(s);
  j.h0 = j.top(0);
  j.lip = z - j.gap;
  // The stripe is the crest. The snow falls away before the first post.
  const lip = j.h0 - (plaza ? 1.03 : .60);
  j.ramp = s => s < -j.gap ? lip * clamp((s + R) / (R - j.gap), 0, 1) ** 1.65
    : s < 0 ? lerp(lip, base(0), smooth(-j.gap, -.45, s)) : base(s);
  j.at = (u, z) => {
    const s = z - j.z;
    const top = j.ramp(s);
    // Bench the outside cheeks. Leave the approach wide, pull in the
    // shoulders under the deck, then fan out again below the exit.
    const waist = (plaza ? 0 : box ? .64 : .45) * smooth(-5, 5, s) * (1 - smooth(len - 4, len + 4, s));
    return top * (1 - smooth(wide - waist, j.reach, u));
  };
  (tier || kind === "cannon" || kind === "polejam" ? TRANSFERS : JIBS).push(j);
  return j;
}
function plaza(section, id, z, len, stairs) {
  rail(section, id, "Down-flat-down", z, -1, len, { stairs });
  for (const sign of [-1, 1]) rail(section, id + "-ledge" + sign, "Concrete hubba", z, -1, len, { hubba: true, side: sign });
}
plaza("plaza", "down", 195, 16, 20);
rail("plaza", "street", "Ride-on butter box", 195, 1, 16, {
  box: true, deck: s => 1.9 * smooth(-11, 2, s) * (1 - smooth(11, 22, s))
});
rail("transfer", "gap-down", "Step-down tube", 280, -1, 15, {
  deck: s => 1.82 * smooth(-11, 1, s) - 0.91 * smooth(8, 12, s) - 0.91 * smooth(12, 23, s) + 0.69 * smooth(0, 5, s) * (1 - smooth(5, 12, s))
});
rail("transfer", "rainbow", "Rainbow", 280, 1, 19, {
  deck: s => 1.45 * smooth(-11, 0, s) * (1 - smooth(19, 27, s)) + 2.35 * Math.sin(Math.PI * clamp(s / 19, 0, 1)),
  profile: s => .77 + .54 * Math.sin(Math.PI * s / 19)
});
rail("wall", "kink", "High kink", 502, 1, 20, {
  deck: s => 1.2 * smooth(-11, 1, s) + .52 * smooth(0, 3, s) * (1 - smooth(4, 10, s)) + 1.2 * smooth(3, 17, s) - 2.4 * smooth(17, 28, s),
  profile: s => .81 + .42 * smooth(8, 16, s) - .3 * smooth(16, 20, s)
});
rail("wall", "long", "Long down-bar", 502, -1, 25);
plaza("frame", "stairs", 641, 17, 23);
rail("frame", "a-frame", "A-frame", 641, 1, 24, {
  deck: s => 1.4 * smooth(-11, 0, s) * (1 - smooth(21, 32, s)) + 2.65 * smooth(-2, 8, s) * (1 - smooth(10, 25, s)),
  profile: s => .82 + .49 * Math.min(s / 9, (24 - s) / 15)
});
rail("gap", "flat-down", "Flat-down box", 800, -1, 16, {
  box: true, deck: s => (1.38 * smooth(-11, 0, s) + hill(800) * clamp(s, 0, 5)) * (1 - smooth(5, 23, s))
});
rail("gap", "roller-rail", "Double roller", 800, 1, 18, {
  deck: s => 1.1 * smooth(-11, 1, s) * (1 - smooth(17, 26, s)) + 0.86 * Math.sin(Math.PI * clamp(s / 9, 0, 2)) ** 2 + 0.5 * smooth(3, 9, s) * (1 - smooth(9, 14, s))
});

rail("garden", "culvert", "Storm drain", 382, 1, 22, {
  kind: "culvert", radius: .42, profile: () => 1.12
});
rail("garden", "wave", "Wave rail", 382, -1, 23, {
  kind: "srail",
  // Ease into the curve tangent to the approach so the gap stays clear.
  bow: z => { const u = clamp((z-382)/23, 0, 1); return 1.88 * Math.sin(2*Math.PI*u) * Math.sin(Math.PI*u) ** 2; },
  profile: s => .9 + .29 * Math.sin(2 * Math.PI * s / 23)
});
rail("outlet", "finish-tube", "Finish tube", 957, 1, 21);
rail("outlet", "finish-box", "Up-flat box", 957, -1, 24, {
  box: true, deck: s => (1.1 + 1.6 * smooth(0, 9, s)) * (1 - smooth(19, 32, s))
});

// Set the barrel angle in world space, cancelling the fall of the hill.
// Only the approach is packed. The muzzle projects over a scooped exit.
function launcher(id, name, z, offset, len, degrees, radius, section) {
  const base = 1.3, rise = tan(degrees) + hill(z + len/2);
  const deck = s => base * (1 - smooth(0, len, s)) - 1.55 * smooth(len/2,len+2,s) * (1 - smooth(len+2,len+16,s));
  const j = rail(section, id, name, z, -1, len, {
    kind:id, offset, radius, deck, profile:s => base + .82 + rise*s - deck(s)
  });
  j.z1 = z + len + 16;
}
launcher("cannon", "Freight cannon", 539, -27, 8, 16, .28, "wall");
launcher("polejam", "Pole jam", 434, -46, 4, 30, .14, "garden");

// The upper and lower decks have separate contact intervals. Snow
// bridges the 1.5 m gap beneath them, never the riding surface.
const falls = rail("gap", "falls", "Waterfall", 855, 1, 10, {
  kind:"waterfall", tier:1, deck:s => 2.35 - 1.25 * smooth(10,11.5,s)
});
falls.z1 = falls.z + 11.5;
const lower = rail("gap", "runout", "Waterfall runout", 866.5, 1, 12, {
  kind:"waterfall", tier:2, deck:s => 1.1 * (1-smooth(11,20,s))
});
lower.z0 = lower.z;
lower.x = falls.mid(lower.z);
lower.m = falls.m;
falls.next = lower;

// Two banks facing the middle lane. Beyond the curved entry the wall
// is straight planking. The quarterpipe carries its curve to the coping.
export const BANKS = [
  { kind:"wallride", section:"garden", z:366, len:16, offset:-29, width:2.25, height:3.8 },
  { kind:"quarterpipe", section:"outlet", z:1005, len:36, offset:-44, width:7, height:6.3 }
].map(b => {
  const mid = z => parkX(z) + b.offset;
  const rise = u => b.kind === "wallride"
    ? b.height * (u < .4 ? u*u/.8 : u-.2) / .8
    : b.height * (1-Math.sqrt(1-.995*u*u))/(1-Math.sqrt(.005));
  const span = z => smooth(b.z-9,b.z,z) * (1-smooth(b.z+b.len,b.z+b.len+10,z));
  return { ...b, mid, size:"L", z0:b.z-9, z1:b.z+b.len+10, reach:b.width+3,
    atSnow:(dx,z) => span(z)*rise(clamp(1-dx/b.width,0,1))*(1-smooth(0,b.width+3,-dx)) };
});
export const bankFeature = (x,z) => BANKS.find(b => z>=b.z && z<=b.z+b.len && x>=b.mid(z)-.1 && x<=b.mid(z)+b.width);

// ---------- the jumps ----------
// take: degrees above level at the lip. run: metres of in-run that is part of the shape. curve and ramp: the kicker.
// table: metres from lip to knuckle, falling at `fall` degrees. land: the landing's angle. ease: where the landing lets you back onto the hill.
// least: minimum landing length.
// dig: how far the in-run is dug down to find the snow the jump is built from. wK, wL: kicker and landing widths.
// v: the speed the course sets you up for at the lip, in metres a second. It is worked out from the flight itself.
const SIZES = {
  M:  { take: 23, run: 15, curve: 12, ramp: 4.5, table: 15, fall: 8, knuckle: 5.5, land: 37, least: 50, ease: 10, dig: 0, wK: 7.2, wL: 20 },
  L:  { take: 24, run: 17, curve: 13, ramp: 5, table: 13, fall: 7, knuckle: 6, land: 37, least: 48, ease: 11, dig: 0, wK: 7.8, wL: 22 },
  XL: { take: 25, run: 16, curve: 12, ramp: 4.5, table: 11, fall: 6, knuckle: 6, land: 37, least: 44, ease: 11, dig: 0, wK: 8.4, wL: 24 }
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
  const pre = J.run + J.curve + J.ramp, g0 = hill(z0, mid);
  const sh = build(z0, (free, out) => {
    const a = pre + J.table, b = a + J.knuckle, c = b + free, d = c + J.ease + out + (out ? 6 : 0), g = hill(z0 + d, mid);
    return [[0, g0], [q(J.run * 0.55), g0], [J.run, g0 * 0.92], [J.run + J.curve * 0.55, -tan(J.take * 0.45)], [J.run + J.curve, -tan(J.take)], [pre, -tan(J.take)], [pre, tan(J.fall)], [a, tan(J.fall)],
      [a + J.knuckle * 0.5, tan((J.fall + J.land) / 2)], [b, tan(J.land)], [c, tan(J.land)], ...(out ? [[c + J.ease, g - 0.13], [c + J.ease + out, g - 0.13]] : []), [d, g]];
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
  // Work back from the desired touchdown through rise and drag on the transition.
  const rise = dropBy(sh.knots, J.run) - dropBy(sh.knots, pre);
  J.vin = Math.sqrt(J.v ** 2 + 2 * GRAV * rise + 2 * (.33 + AIR_DRAG * J.v ** 2) * (J.curve + J.ramp));
  return J;
}
export const JUMPS = [
  jump("XL", 172, "opening", "Summit air", { ...SIZES.XL, wL: 18 }),
  jump("M", 318, "jump-1", "First air"),
  jump("M", 579, "step", "Step over"),
  jump("L", 733, "jump-2", "Middle air"),
  jump("XL", 924, "jump-3", "Final air")
];
export const SPINE = jump("L", 455, "spine", "Banked hip", {
  ...SIZES.M, kind: "spine", take: 23, table: 14, knuckle: 5.5, ramp: 4, curve: 11, wK: 8.5, wL: 22, land: 36, least: 28
});

// Taper the landing into the snow before the side lanes.
const AIRS = [...JUMPS, SPINE];
for (const J of AIRS) {
  const hip = J === SPINE, half = J.wK / 2;
  J.left = J.right = half;
  J.shift = hip ? d => -0.2 * clamp(d, -half, half) : () => 0;
  J.lipAt = d => J.lip + J.shift(d);
  J.width = (side, z) => lerp(half, J.wL / 2 + (hip && side > 0 ? 1 : 0), smooth(J.lip, J.land0, z));
  J.reach = 17;
  J.atSnow = (d, z) => {
    const shift = J.shift(d) * smooth(J.z0, J.kick, z) * (1 - smooth(J.land0, J.land1, z));
    const h = offAt(J, z - shift);
    if (hip && d < -5 && z > J.lip) {
      const side = smooth(J.lip, J.land0, z) * (1 - smooth(J.land0, J.land1, z));
      const face = (h - (-5-d)*tan(35)) * (1 - smooth(12, J.reach, -d));
      const edge = h * (1 - smooth(J.width(d,z), J.reach, -d));
      return lerp(edge, face, side * smooth(5,5.6,-d));
    }
    return h * (1 - smooth(J.width(d, z), J.reach, Math.abs(d)));
  };
}
JIBS.sort((a, b) => a.z - b.z);
export const STEEL = [...JIBS, ...TRANSFERS].sort((a,b) => a.z-b.z);

// Where the built things stand. All of it is off the snow people ride, except the legs of the two gantries.
const beside = (z, d) => ({ x: parkX(z) + d, z });
export const STAGE = {
  gate: { ...beside(PARK.top + 14, 0), half: 12.5, high: 6.6 },                                       // the gantry you drop in under, a little way down the in-run so it frames the course
  arch: { ...beside(PARK.finish, 0), half: CORRAL + 1, high: 7.2 },                                  // the finish
  tower: { ...beside(Math.round(JUMPS.at(-1).land0 + 2), -PARK.half - 32), r: 4.5 },                      // the judges, on the outer bank beside the last landing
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
  const features = [...AIRS, ...JIBS, DROP].filter((f) => (f.section || f.id) === section.id);
  section.features = features;
  section.z0 = Math.min(...features.map((f) => f.z0));
  section.z1 = Math.max(...features.map((f) => f.z1));
}
const SHAPES = [DROP, ...STEEL.filter((j) => j.kind !== "hubba"), ...BANKS, ...AIRS];
const rows = new Map();
for (const s of SHAPES) for (let b = Math.floor(s.z0 / 16); b <= Math.floor(s.z1 / 16); b++) {
  if (!rows.has(b)) rows.set(b, []);
  rows.get(b).push(s);
}
export const inPark = (x, z) => z >= PARK.top && z <= PARK.stop && Math.abs(x - parkX(z)) <= halfAt(z) + 2 + (x < parkX(z) ? parkExtension(z) : 0);
export function lift(x, z) {
  if (z < PARK.top - 26 || z > PARK.finish + 14) return 0;
  let h = mound(x, z);
  const d = x - parkX(z);
  h += pipeSnow(x, z);
  const width = halfAt(z) + (d < 0 ? parkExtension(z) : 0);
  if (Math.abs(d) > width + 7) return h;
  h += berm(d, z, width) * (d < 0 ? .18 : 1);
  const shapes = rows.get(Math.floor(z / 16));
  if (shapes) for (const s of shapes) {
    if (z < s.z0 || z > s.z1 || (s.next && z === s.z1)) continue;
    const dx = x - s.mid(z), u = Math.abs(dx);
    if (u < s.reach) h += s.atSnow ? s.atSnow(dx, z) : s.at(u, z);
  }
  return h;
}
// Sight a jib from its last fourteen metres of snow, including either ledge
// on a stair set. The player must actually be heading for the mouth.
export function railEntry(x, z, heading) {
  for (const j of STEEL) {
    if (j.tier === 2) continue;
    const ahead = j.z - z;
    if (ahead > 14) break;
    if (ahead <= 0 || Math.abs(x - j.mid(z)) > j.cw + .18 || Math.abs(heading - railHeading(j,z)) > .16) continue;
    if (Math.abs(x + ahead * Math.tan(heading) - j.x) < j.cw + .28) return j;
  }
  return null;
}
// the ledge or rail lying past (x, z), near enough to be drawn onto it
export function steelAt(x, z) {
  if (z < STEEL[0].z) return null;
  for (const j of STEEL) if (z >= j.z && z <= j.z + j.len && Math.abs(x - lineX(j, z)) < j.cw) return j;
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
  out.v = 0; out.help = false; out.jump = false;
  return out;
}

// ---------- tricks ----------
// A trick is what the rider did, as plain numbers:
//   on steel   { kind: "slide", section, size, part (how much of it you rode, 0 to 1), side (rode it sideways), sw (riding switch) }
//   in the air { kind: "air", section ("" away from a jump), size, half (half turns, + to the rider's left), grab, sw, at ("short", "landing", "long"), clean, fell }
const cap = (s) => s[0].toUpperCase() + s.slice(1);
export function trickName(t, ride = "ski", goofy = false) {
  const board = ride === "board", sw = t.sw ? "switch " : "";
  if (t.kind === "slide") return slideName(t, ride, goofy);
  if (t.alt || t.flip || t.hold && t.hold !== "none") return airName({ ...t, grab: t.grab ? t.hold || "none" : "" }, ride, goofy);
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
  const turns = t.out && t.turned >= 180 ? t.turned/180 : Math.abs(t.half);
  const p = AIR[t.size] + 2.5 * turns + 6 * Math.abs(t.flip || 0) + (t.grab ? 3 : 0) + (t.sw ? 2 : 0);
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
  const course = SECTIONS.filter(s => s.kind !== "drop");
  if (PIPE_SECTIONS.some(s => best.has(s.id))) course.push(...PIPE_SECTIONS);
  course.sort((a, b) => a.gate - b.gate);
  const card = course.map((s) => {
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
  ...follow(228, 567, -19, 19, .6, [PIPE.start,PIPE.end], 12, () => PIPE.x),
  ...follow(DROP.z0 - 1, DROP.z1 + 1, -DROP.reach, DROP.reach, 0.7, [DROP.z0 + 1.5, DROP.edge, DROP.z0 + 11.5]),
  ...BANKS.flatMap(b => follow(b.z0,b.z1,-b.width,b.width+1,.76,[b.z,b.z+b.len],6,b.mid)),
  ...STEEL.filter(j => j.kind !== "hubba").map((j) => { const xs = [j.z0 - 0.5, j.z1 + 1].map((z) => lineX(j, z)); return { x0: Math.min(...xs) - j.reach, x1: Math.max(...xs) + j.reach, z0: j.z0 - 0.5, z1: j.z1 + 1, fine: 0.75, zs: [j.z - 8, j.lip, j.z, j.z1 - 1.4] }; }),
  ...AIRS.flatMap((J) => {
    const marks = [J.kick, J.lip, J.knuckleZ, J.land0, J.land1];
    return follow(J.z0 - 1, J.z1 + 1, -J.reach, J.reach, 0.85, marks, 6, J.mid);
  }),
  // the ridge, where there is one
  ...ridge(958, PARK.finish + 14)
];
