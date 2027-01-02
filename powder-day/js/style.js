// How a run is scored, as pure maths: what a trick is called and worth, how tricks string together, and what there is to aim for.
// The slopestyle course keeps its own judges (park.js). This is for the whole mountain.
import { clamp } from "./land.js";
import { changedGrind, landedMove } from "./names.js";
export { airName, slideName, butterName, nameOf, grabName, GRABS, TWEAKS } from "./names.js";

// the harder ways across the steel: what each adds to the score, and to the marks out of 20 the judges give on the course
const PRESSED = {
  nosepress: [140, 2], tailpress: [140, 2], noseslide: [210, 3], tailslide: [210, 3],
  nosebutter: [340, 4], tailbutter: [340, 4], lipslide: [140, 2], blunt: [280, 3], noseblunt: [320, 4]
};
// [style points, judge marks]. Rotation, grab time and flips already earn
// their own points. A second grind gets one bonus plus the harder stance.
const SPECIAL = { Air: [100, 1] };
// A sideways start can finish a 270 facing either way. Count the exit
// from the grind, not from the skier's heading before mounting the rail.
const spinDegrees = t => t.out && t.turned >= 180 ? t.turned : Math.abs(t.half || 0) * 180;
function technique(t, column) {
  if (t.kind === "slide") {
    const first = PRESSED[t.slideKind]?.[column] || 0;
    if (!changedGrind(t)) return first;
    return Math.max(first, PRESSED[t.swap]?.[column] || 0) + (column ? 2 : 120);
  }
  const m = landedMove(t);
  return m ? SPECIAL[m.group][column] : 0;
}
// what one thing is worth before the string it is part of multiplies it
export function worth(t) {
  if (t.fell) return 0;
  if (t.kind === "slide") return Math.round((250 + (t.side ? 150 : 0) + technique(t, 0) + (t.sw ? 80 : 0)) * clamp(t.part / 0.8, 0.2, 1) / 10) * 10;
  if (t.kind === "butter") { const n = Math.min(6, Math.abs(t.half || 0)); return Math.round((90 + n * 110 + n * n * 20 + clamp(t.held || 0, 0, 2) * 60 + (t.sw ? 60 : 0)) * (t.clean ? 1.2 : 0.7) / 10) * 10; }
  const n = spinDegrees(t) / 180, f = Math.abs(t.flip || 0);
  let p = n * 140 + n * n * 25 + f * 600 + f * f * 150 + (n && f ? 200 : 0) + (t.sw ? 120 : 0);
  if (t.grab) p += 150 + Math.round(clamp(t.held || 0, 0, 2) * 200);
  p += Math.max(0, (t.air || 0) - 0.7) * 220 + technique(t, 0);
  if (t.nollie) p += n || f || t.grab ? 140 : 40;      // a hop off the nose with nothing in it is not worth farming
  if (t.alt) p += 110;
  if (t.shifty) p += 120;
  if (t.out && t.turned >= 180) p += t.exitWay === "Pretzel" ? 240 : 160;
  return Math.round(p * (t.clean ? 1.2 : 0.7) / 10) * 10;
}
// What park.js's judges do not know about yet: the marks for how it was done, on top of what they give for what it was. A section is still out of 20
export function flair(t) {
  if (t.fell || !t.section) return 0;
  if (t.kind === "slide") return technique(t, 1) * clamp(t.part / 0.8, 0, 1);
  return (technique(t, 1) + (t.nollie ? 2 : 0) + (t.alt ? 1 : 0) + (t.out && t.turned >= 180 ? (t.exitWay === "Pretzel" ? 3 : 2) : 0)) * (t.clean ? 1 : 0.5);
}
export const SMALL = { near: 120, tight: 320, flags: 80, slash: 90, letter: 300, carve: 20 };
export const HOLD = 4.2;       // seconds on the snow before a string of tricks is banked
export const MOST = 10;        // the most a string can multiply by

// One run's score. The game tells it what happened; it answers with what to show.
export function createStyle({ emit = () => {} } = {}) {
  const s = {
    score: 0, pot: 0, mult: 0, left: 0, flow: 0, hot: 0, names: [],
    // what the goals look at
    n: { flips: 0, spin: 0, grabs: 0, near: 0, flags: 0, row: 0, letters: 0, falls: 0, air: 0, slides: 0, tricks: 0, best: 0, combo: 0, top: 0, time: 0, score: 0, flow: 0, slash: 0, carves: 0, sw: 0 }, got: 0,
    // the best of this run, for the scorecard at the bottom: the one trick, the one string and how many tight lines
    high: { trick: "", pts: 0, combo: 0, mult: 0, count: 0, tight: 0 }
  };
  let row = 0, flagLast = -1, seen = new Map();
  const feel = (d) => { if (s.hot <= 0) s.flow = clamp(s.flow + d, 0, 1); if (s.flow >= 1 && s.hot <= 0) { s.hot = 9; s.n.flow++; emit("flow", { on: true }); } };
  function bank() {
    if (!s.pot) return;
    const sum = Math.round(s.pot * Math.max(1, s.mult));
    s.score += sum; s.n.score = s.score; if (sum > s.n.combo) s.n.combo = sum;
    if (sum > s.high.combo) Object.assign(s.high, { combo: sum, mult: s.mult, count: s.names.length });
    if (s.mult > 1) emit("bank", { sum, mult: s.mult, count: s.names.length });
    s.pot = 0; s.mult = 0; s.left = 0; s.names = []; seen = new Map();
  }
  // step: how much this adds to the multiplier. The same thing again is worth less each time
  function add(name, pts, step, big) {
    const again = seen.get(name) || 0; seen.set(name, again + 1);
    pts = Math.round(pts * Math.pow(0.6, big ? again : 0) * (s.hot > 0 ? 2 : 1) / 10) * 10;
    if (!pts) return 0; // An exhausted repeat cannot extend the combo.
    s.pot += pts; s.mult = Math.min(MOST, (s.mult || (step < 1 ? 1 : 0)) + step * (big && again ? 0.5 : 1)); s.left = HOLD;
    if (big) s.names.push(name);
    return pts;
  }
  return {
    s, bank, feel,
    begin() { Object.assign(s, { score: 0, pot: 0, mult: 0, left: 0, flow: 0, hot: 0, names: [], got: 0 }); Object.assign(s.high, { trick: "", pts: 0, combo: 0, mult: 0, count: 0, tight: 0 }); for (const k in s.n) s.n[k] = 0; row = 0; flagLast = -1; seen = new Map(); },
    trick(t, name) {
      const n = s.n;
      if (t.fell) return 0;
      const pts = worth(t);
      if (pts < 60) return 0;
      n.tricks++;
      if (t.kind === "slide") n.slides++;
      else if (t.kind === "butter") { if (t.sw) n.sw++; }       // a turn on the snow is not a spin in the air: the goals that ask for one want the real thing
      else { n.flips += Math.abs(t.flip || 0); n.spin = Math.max(n.spin, spinDegrees(t)); if (t.grab) n.grabs++; if (t.sw) n.sw++; }
      if (pts > n.best) { n.best = pts; s.high.trick = name; s.high.pts = pts; }
      const got = add(name, pts, 1, true);
      if (got) feel(clamp(got / 5500, 0.05, 0.4));
      return got;
    },
    air(secs) { if (secs > s.n.air) s.n.air = secs; },
    // tight: near enough, and fast enough, to be worth a lot more than a close one
    near(tight = false) { s.n.near++; if (tight) s.high.tight++; feel(tight ? 0.12 : 0.07); return add(tight ? "Tight Line" : "Close one", tight ? SMALL.tight : SMALL.near, 0.5); },
    slash() { s.n.slash++; feel(0.06); return add("Slash", SMALL.slash, 0.25); },
    carve(power) { s.n.carves++; feel(0.035 * power); if (s.pot) s.left = Math.min(HOLD, s.left + 0.9 * power); },
    flags(i) { row = i === flagLast + 1 ? row + 1 : 1; flagLast = i; s.n.flags++; if (row > s.n.row) s.n.row = row; feel(0.05); return { pts: add("Flags", SMALL.flags * Math.min(row, 5), 0.25), row }; },
    letter(i) { s.got |= 1 << i; s.n.letters++; feel(0.1); return add("Letter", SMALL.letter, 0.5); },
    fall() { s.n.falls++; const lost = s.pot; s.pot = 0; s.mult = 0; s.left = 0; s.names = []; seen = new Map(); s.flow = Math.max(0, s.flow - 0.4); if (s.hot > 0) { s.hot = 0; s.flow = 0; emit("flow", { on: false }); } if (lost) emit("lost", { lost }); },
    // on the ground the string runs out; in the air it waits for you
    // sw: how hard you are carving switch, 0 to 1. Keep it going and the flow builds
    step(dt, inAir, v, sw = 0) {
      if (sw > 0 && !inAir && v > 8) feel(dt * 0.045 * sw);
      if (s.pot && !inAir) { s.left -= dt; if (s.left <= 0) bank(); }
      if (s.hot > 0) { s.hot -= dt; s.flow = clamp(s.hot / 9, 0, 1); if (s.hot <= 0) { s.hot = 0; s.flow = 0; emit("flow", { on: false }); } }
      else s.flow = Math.max(0, s.flow - dt * (v < 7 ? 0.04 : 0.006));
    }
  };
}

// ---------- what there is to aim for ----------
// Each goal is done once and stays done. at: what to look at, min or max: how much of it.
const G = (id, run, words, at, min, max) => ({ id, run, words, at, min, max });
export const GOALS = [
  G("g-first", "groomed", "Land any trick", "tricks", 1), G("g-carve", "groomed", "Carve 6 turns in one run", "carves", 6), G("g-flip", "groomed", "Land a flip", "flips", 1),
  G("g-grabs", "groomed", "Land 2 grabs in one run", "grabs", 2), G("g-score", "groomed", "Score 15,000", "score", 15000), G("g-time", "groomed", "Get down in under 1:05", "time", 1, 65),
  G("g-big", "groomed", "Score 40,000", "score", 40000), G("g-clean", "groomed", "Score 10,000 without falling", "clean", 10000),
  G("p-60", "park", "Score 45 with the judges", "judged", 45), G("p-flip", "park", "Flip on the course", "flips", 1), G("p-both", "park", "Slide two rails in one run", "slides", 2),
  G("p-80", "park", "Score 75 with the judges", "judged", 75),
  G("b-near", "gate", "Pass 8 trees close enough to touch", "near", 8), G("b-air", "gate", "Stay in the air for 2 seconds", "air", 2), G("b-slash", "gate", "Make 2 powder slashes in one run", "slash", 2),
  G("b-flow", "gate", "Reach full flow", "flow", 1), G("b-score", "gate", "Score 20,000", "score", 20000), G("b-540", "gate", "Land a 540 or more", "spin", 540)
];
const pass = (g, n) => (g.min === undefined || n[g.at] >= g.min) && (g.max === undefined || n[g.at] <= g.max);
// which of a run's goals these numbers reach, leaving out the ones already done
export function reached(run, n, done = {}, finished = false) {
  const m = { ...n, clean: n.falls ? 0 : n.score };
  return GOALS.filter((g) => g.run === run && !done[g.id] && (finished || !["time", "clean", "judged"].includes(g.at)) && pass(g, m));
}
// bronze, silver, gold
export const MEDALS = { groomed: [6000, 20000, 60000], gate: [6000, 20000, 60000], park: [35, 60, 80] };
export const medal = (run, score) => MEDALS[run].filter((v) => score >= v).length;
