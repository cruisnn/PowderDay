// How a skier moves on this mountain. Pure maths: hand it the height of the snow and it can ski a whole run in Node.
// Facing downhill (+z), +x is the rider's left. steer runs from -1 to 1, and 1 turns towards +x.
// Four things to do with your hands: steer, tuck, brake and jump. A turn held on its edge gives its speed back when you let it go.
// Hold jump to crouch and let go to spring: the longer the crouch, the higher you go. Ride off a lip in a crouch and it springs for you.
// The same four do the tricks, anywhere there is air under you: steer spins, tuck and brake flip you forwards and back, and jump is a grab.
// The fifth thing is a press. On the snow it is a butter: you stand on the nose or the tail and steer spins you round on it. Jump off the nose and
// it is a nollie. In the air the same press turns a grab into the other one that hand can reach. On steel, tuck and brake press the ends, and jump takes you off.
import { takeoffRates } from "./ride-input.js";
import { freestyle } from "./freestyle.js";
import { createRailTricks, SIDEWAYS } from "./rail-tricks.js";
import { PIPE, inPipe, pipeSection, wallExit } from "./pipe.js";
import { clamp, lerp, smooth } from "./land.js";
import { RUNS, GATE_Z, finishZ, bounds, bankAt, runAt, laneAt, laneX, groomed, surfaceAt } from "./course.js";
import { inPark, railEntry, steelAt, steelTop, jumpAt, landedAt, zoneAt, lineX, railHeading, bankFeature } from "./park.js";
import { routeX, lineHeading } from "./lines.js";
import { hitAt, logAt } from "./hits.js";

const GRAV = 9.81;
const BODY = 0.45;        // metres from the middle of the skier to where they touch a tree
const SWING = 0.86;       // how far off the hill's own line a full turn takes you, in radians
const TURN = 4.8, RATE = 3.0;   // how hard the skis come round to where you point them, and the fastest they can
// How each kind of snow holds an edge. roll: how quickly you can lay the skis over. bite: how much of the turn you ask for you get.
// snap: how quickly the turn builds and dies. hold: how closely you travel the way the skis point (low means you drift).
// rub: friction. drag: how much more the snow pushes back the faster you go
const SNOW = {
  corduroy: { roll: 11, bite: 1, snap: 15, hold: 26, rub: 0.034, drag: 0 },
  compacted: { roll: 10, bite: 0.93, snap: 12, hold: 17, rub: 0.04, drag: 0.0003 },
  powder: { roll: 7, bite: 0.84, snap: 8.5, hold: 9, rub: 0.066, drag: 0.0019 },
  ice: { roll: 9, bite: 0.7, snap: 7, hold: 3.2, rub: 0.019, drag: 0 }
};
const GRIP = Object.keys(SNOW.corduroy);
const DRAG = 0.0050, TUCK = 0.0036;   // the air on a skier standing tall, and folded up small
const SPRING = 2.1;       // metres a second a full carve gives back when the edge lets go
// A pop is legs, not an engine: metres a second straight up, and never any faster forward. LIP is less because the lip itself is already throwing you
const POP = 1.62, SPRUNG = 1.38;   // from a quick pop off flat snow, and how much more a full crouch gives
const LIP = 0.35, LIP_SPRUNG = 0.65;   // the same off the lip of a jump
// A faster transition already provides more lift. Give the same pop
// whether the rider releases just before the edge or holds through it.
const lipPop = (charge, speed) => (LIP + LIP_SPRUNG * charge) * (1 - .35 * smooth(14, 18, speed));
const FALL = 11.2, HEAVY = 8.4;   // on the course: how hard you can come down and stay up, and where it starts to cost you
const DEG = Math.PI / 180, TIPPED = 58 * DEG;   // how far from straight you can land
const WALL = 0.3;         // away from a lip that was built to throw you, how steeply a bank or the side of a kicker can, over and above the way the hill falls: metres up for each metre along
const FACE = 0.1;         // and the most a face that rises ahead of you adds to a landing
const CROUCH = 0.55;      // seconds to crouch all the way down
const SKI = 0.85;         // half a ski: the snow is read over the length of the skis, so ripples do not launch you
const CELL = 8;
const AIR = { grab: .25, neutral: .25, shifty: .3 };
const PARK_AIR = { grab: .16, neutral: .12, shifty: .48 };
const RAIL_AIR = { grab: .10, neutral: .16, shifty: .35 };
// Short rail pops use the leverage of the rail to turn before touchdown.
const EXIT = { yaw: 12.4, pitch: 13.5 };
const CLOSE = 1.15;       // how near a tree has to pass, in metres from your shoulder, to count as close
const TIGHT = 0.6, TIGHT_V = 17;   // and how near, and how fast you have to be going, for it to be a tight line
// Butters. PRESS: how far over the end you have to lean before the other end is off the snow. ROLL: how fast steer spins you on it, in radians a second
const PRESS = 0.25, ROLL = 5.4, HELD = 0.35;
const CATCH_V = 18, CATCH_T = 0.42;    // the speed at which spinning back against yourself can catch an edge, and how long you have to ease off
// Jumping off steel: metres a second up, how much a crouch adds, how far steer sends you to the side, and how long the steel leaves you alone
const OUT = 3.05, OUT_SPRUNG = 1.15, KICK = 0.10, COOL = 0.28;
const _w = { over: 0, back: 0, soft: 0 }, _b = { back: 0, soft: 0 }, _zn = { v: 0, help: false }, _sn = { type: "corduroy", ice: 0, powder: 0, compacted: 0, bump: 0 };

// surface: what the snow is like at a spot, so that a test can lay one kind everywhere
export function createSkier({ groundAt, emit = () => {}, surface = surfaceAt }) {
  // a: heading, v: speed along the snow, vh and vy: speed across the ground and upward while in the air
  const k = {
    // run: the run whose finish you are heading for. on: the one under you now, which changes as you cross from one to the next
    run: "groomed", on: "groomed", x: 0, y: 0, z: 0, a: 0, v: 0, vh: 0, vy: 0, lean: 0, slope: 0, deep: 0,
    air: false, airT: 0, high: 0, slide: false, stun: 0, t: 0, top: 0, jumps: 0, y0: 0, done: false, stopped: false,
    tuck: false, load: 0, give: 0,     // folded up, the spring stored in the edge (signed like lean), and how hard it is giving back right now (0 to 1)
    // on the course. spin: how far round you have turned since you last rode straight (+ to your left). twist: what is left of it to shake out after landing.
    // sw: riding switch (tails first). grab: a hand is on the ski or the board. check: the course is scrubbing your speed for the next feature
    spin: 0, twist: 0, sw: false, grab: false, check: false,
    // flip: how far head over heels since you left the snow (+ forwards). tip: what is left of it to shake out after landing.
    // crouch: how far down you are, ready to spring. hold: which grab. hit: how hard the last landing was, dying away. hot: full flow, and faster for it
    flip: 0, tip: 0, crouch: 0, hold: "", hit: 0, hot: false, fallen: 0, brake: false, slash: 0,
    // the snow under you: its name, how much of each kind it is, how far you are drifting off the way the skis point, and how much the skis are rattling
    surface: "corduroy", ice: 0, powder: 0, bump: 0, drift: 0, rattle: 0,
    // ride: "ski" or "board", which the game sets, and which only changes what a slide is called.
    // butter: how far you are pressed onto the nose (+) or the tail (-). butterSpin: how far round you have come on it. catchRisk: how near an edge is to catching (0 to 1).
    // wobble: a catch you saved, shaking out. nollie: you left the snow off the nose. slideKind: what you are doing on the steel
    // alt: the press is held with a grab, for the other grab that hand can reach. tweak: how far that is pushed. shifty: turned part way and brought back
    // peak: the highest you have been in this air. stomp: a big one landed clean, dying away. swT: seconds you have been riding switch
    ride: "ski", butter: 0, butterSpin: 0, catchRisk: 0, wobble: 0, nollie: false, slideKind: "", alt: false, tweak: 0, shifty: false, peak: 0, stomp: 0, swT: 0
  };
  const moves = freestyle(k);
  let flightTime = 0, rates, yawTime = 0, pitchTime = 0;
  let chute = false;
  // way: the direction you are travelling in, which on a hard edge is the way the skis point. edge: how far the skis are laid over. turn: how fast they are coming round
  let entry = null;
  let pipeDir = 1, returnWall = 0, launchHeading = 0;
  let way = 0, edge = 0, turn = 0, heavy = false, home = 0;
  const feel = { ...SNOW.corduroy };
  let cells = new Map(), carry = 0, popT = 0;
  let rail = null, slid = null, slidFrom = 0, trick = false, from = null, sw0 = false, spinV = 0, grabT = 0;
  let flipV = 0, flipOk = false, spinOk = false, holdOver0 = 0, deliberate = false, popP = 0, fresh = true, pressT = 0, touched = 0, carved = 0, slashT = 0, grabW = "", held = "";
  let halfTurn = 0, controls = AIR, entrySteer = 0, carriedPress = 0, slidePress = false;
  // railCool: how long the steel leaves you alone after you jump off it. off: the one you jumped off, which does not take you back until you are clear of it. out: what you jumped out of
  const grinds = createRailTricks(k);
  let railCool = 0, off = null, out = null, spin0 = 0, spun = 0, cheer = false;
  let tail = false, buttering = false, butterV = 0, butterT = 0, butterNose = 1, butterSw = false, slam = 0;
  const steel = (x, z) => steelAt(x, z) || logAt(x, z);
  // everything that is turning you stops. After a fall you get up facing down the hill, whatever you were in the middle of
  function settle() { spinV = flipV = turn = edge = butterV = slam = butterT = 0; buttering = false; k.spin = k.twist = k.butter = k.butterSpin = k.catchRisk = 0; }

  // the snow, read over the length of the skis, or the steel you are on
  function H(x, z, sx, sz) {
    if (rail) { const t = steelTop(rail, z); if (t >= 0) return groundAt(x, z) + t; }
    return (groundAt(x - sx * SKI, z - sz * SKI) + groundAt(x, z) + groundAt(x + sx * SKI, z + sz * SKI)) / 3;
  }
  // Sample the downhill landing once, using the same drag and boot contact
  // as the live flight. Only the animation and release timing use this
  // estimate. The physical collision below still decides the outcome.
  function touchdown(sx, sz) {
    let prev = k.high;
    for (let i = 1; i <= 80; i++) {
      const t = i * .05, distance = Math.log1p(DRAG * k.vh * t) / DRAG;
      const gap = k.y + t * (k.vy - .5 * GRAV * t) - H(k.x + sx * distance, k.z + sz * distance, sx, sz);
      if (gap <= 0) return k.airT + t - .05 * gap / (gap - prev || -1);
      prev = gap;
    }
    return k.airT + 4;
  }
  // Never sample the snow below the end of a bar as its final tangent.
  function grade(j, z) {
    const a = Math.max(j.z, z - .33), b = Math.min(j.z + j.len, z + .33);
    const top = z => groundAt(lineX(j,z),z) + steelTop(j,z);
    return (top(b) - top(a)) / Math.hypot(b - a, lineX(j,b) - lineX(j,a));
  }
  function hold() {
    let j = steel(k.x, k.z);
    if (off && j !== off) off = null;
    if (off || (railCool > 0 && !j?.tier)) j = null;       // you have just jumped off it
    // Meet the rail at its ramp or from above, never from underneath.
    const aligned = j && Math.abs(way - railHeading(j, k.z)) < 0.38;
    // A quarter turn lands across steel. Test travel and base contact
    // independently of yaw, while still rejecting inverted entries.
    const upright = Math.abs(k.flip - Math.round(k.flip / (Math.PI * 2)) * Math.PI * 2) < .45 && Math.abs(k.axisTilt) < .65;
    const gap = j && k.air ? k.y - groundAt(k.x,k.z) - steelTop(j,k.z) : Infinity;
    // At speed a low roll-on can meet the nose while still extending
    // the legs. Plant on the intended post, never pull up from below.
    const plant = entry && entry.rail === j && Math.abs(k.airT - entry.time) < .025;
    const landing = aligned && upright && gap <= 0 && gap >= -.16 &&
      (plant || k.vy <= k.vh * grade(j,k.z));
    const now = j && (k.air ? landing : rail === j) ? j : null;
    if (now && now !== slid && !k.air) {
      const across = k.x - lineX(now, k.z), turned = way - railHeading(now, k.z);
      carriedPress = Number(k.tuck) - Number(k.brake);
      slid = now; slidFrom = k.z;
      grinds.start(Math.abs(across) > .12 ? -Math.sign(across) : Math.abs(turned) > .05 ? Math.sign(turned) : 0);
    }
    rail = now;
  }
  // A coast clears the gap to the nose. Popping carries farther down the
  // feature. Use a shorter target at low speed and before an S bend.
  function hopOn(j, vh, charge) {
    const reach = j.bow ? 3.65 : j.len * .48;
    const depth = charge < 0 ? .85 : clamp(vh * (.57 + .1 * charge) - j.gap, clamp(vh*.84-j.gap,1.8,3.4),reach);
    const z = j.z + depth, x = j.mid(z);
    // Sight the actual touchdown on a curved bar. Limit the correction
    // at the lip to three degrees, then fly the entire gap ballistically.
    if (j.bow) point(way + clamp(Math.atan2(x-k.x,z-k.z)-way,-.052,.052));
    const dist = (z - k.z) / Math.cos(way);
    const time = Math.expm1(DRAG * dist) / (DRAG * vh);
    entry = { rail: j, time, pop: charge >= 0 };
    // Aim just through the contact plane so a grazing trajectory on a
    // convex bar still intersects it between the fixed physics samples.
    const height = groundAt(k.x + Math.sin(way)*dist,z) + steelTop(j,z);
    return (height - k.y - .008) / time + .5 * GRAV * time;
  }
  // Commit one result for the judges and carry it into the exit call.
  function letGo(jumped = false) {
    if (!slid) return null;
    const part = clamp((k.z - slidFrom) / slid.len, 0, 1);
    const grind = grinds.result();
    const section = slid.section, size = slid.size;
    if (part > (jumped ? 0.05 : 0.2)) {
      emit("trick", {kind:"slide",section,size,part,...grind,out:jumped,x:k.x,z:k.z});
      if (part > .45 && grind.slideKind !== "50-50" && grind.side) cheer = true;
    }
    const dir = grinds.turnIn;
    grinds.reset();
    slid = null;
    return { section, size, jumped, grind:grind.slideKind, swap:grind.swap, dir };
  }
  // off the snow: what you do in the air now counts. Lifting off a ripple in mid turn does not start a spin: that takes a jump, a pop or a moment in the air
  function takeOff(sprung, tuck, brake, steer, jumped = false) {
    // what is left of a butter goes with you: it is the start of the spin
    const roll = buttering ? butterV : 0, rest = endButter(), last = slid;
    k.butter = 0;
    rail = null; out = letGo(jumped);
    entry = null;
    halfTurn = flightTime = yawTime = pitchTime = 0;
    rates = jumped ? EXIT : takeoffRates(tuck || Math.abs(roll) > 3, steer);
    if (!jumped) off = null;
    k.spin += rest; spin0 = k.spin; spun = 0; k.peak = 0; k.shifty = false; k.alt = false; k.tweak = 0;
    course = inPark(k.x, k.z);
    from = !jumped && course ? jumpAt(k.x, k.z) : null;
    hit = course || from ? null : hitAt(k.x, k.z);
    holdOver0 = Number(tuck) - Number(brake);
    // Leave an approach tuck or brake alone. Give a rider holding a
    // blunt a short window to let go of the press and leave upright.
    flipOk = (jumped && holdOver0 !== carriedPress) || holdOver0 === 0;
    slidePress = jumped && flipOk && !!holdOver0 && Math.abs(k.spin) > SIDEWAYS;
    deliberate = !!(from || hit || sprung);
    controls = jumped ? RAIL_AIR : course && from ? PARK_AIR : AIR;
    // Riding off a lip on an edge is a carve. A new push, reversal,
    // deliberate pop or butter can still put a spin into the jump.
    entrySteer = steer;
    spinOk = jumped || (course && from && tuck && Math.abs(steer) >= .55) || Math.abs(steer) <= controls.neutral || (!last && deliberate && (controls === AIR || sprung));
    trick = course || deliberate; sw0 = k.sw; spinV = 0; grabT = 0; flipV = 0; fresh = false; pressT = 0; grabW = held = ""; k.crouch = 0; slashT = 0;
    if (roll) { spinV = roll; spinOk = trick = true; }
  }
  // Standing on one end of it. You go on down the hill, bending a little the way you steer, while the rest of it comes round under you
  function butters(dt, steer, press) {
    const want = rail || k.stun > 0 || k.done || k.v < 2.5 ? 0 : clamp(press, -1, 1);
    k.butter += (want - k.butter) * Math.min(1, dt * (want ? 8 : 11));
    if (!want && Math.abs(k.butter) < 0.01) k.butter = 0;
    const on = Math.abs(k.butter) > PRESS && !rail && k.v > 3;
    if (!on || buttering && k.butter * butterNose < 0) { if (buttering) k.twist += endButter(); }
    if (on && !buttering) { buttering = true; butterNose = Math.sign(k.butter); butterV = butterT = slam = 0; butterSw = k.sw; k.butterSpin = 0; }
    if (!buttering) { k.catchRisk = Math.max(0, k.catchRisk - dt * 2.5); return; }
    butterT += dt;
    const across = Math.abs(Math.sin(k.butterSpin));
    let to;
    if (Math.abs(steer) > 0.25) to = steer * ROLL;
    else { const d = Math.sign(butterV) || Math.sign(k.butterSpin) || 1, h = k.butterSpin * d / Math.PI, n = Math.floor(h + 1e-4); to = clamp(((n + (h - n > 0.4 ? 1 : 0)) * d * Math.PI - k.butterSpin) * 7, -ROLL, ROLL); }
    // Fast, right over the end of it and side on to the hill, throwing yourself back the other way puts the downhill edge in the snow.
    // Ease off and you get away with it
    if (!slam && k.v > CATCH_V && Math.abs(k.butter) > 0.7 && Math.abs(steer) > 0.85 && steer * butterV < -1.5 && across > 0.5) slam = Math.sign(steer);
    if (slam && (steer * slam < 0.6 || k.v < CATCH_V - 4)) { slam = 0; if (k.catchRisk > 0.25) k.wobble = 1; }
    if (slam) { to *= 0.12; k.catchRisk += dt / CATCH_T; } else k.catchRisk = Math.max(0, k.catchRisk - dt * 2.5);
    butterV += (to - butterV) * Math.min(1, dt * 9);
    k.butterSpin += butterV * dt;
    if (k.catchRisk >= 1) { settle(); k.sw = false; k.stomp = 0; cheer = false; k.v *= 0.4; k.stun = 1.1; k.fallen = 1; emit("bump", { kind: "edge" }); }
  }
  // Off the end of it: say what you did, and hand back how far you are from straight
  function endButter() {
    if (!buttering) return 0;
    const n = Math.round(k.butterSpin / Math.PI), rest = k.butterSpin - n * Math.PI;
    buttering = false; slam = 0; k.butterSpin = 0;
    if (butterT > HELD || n) emit("trick", { kind: "butter", nose: butterNose > 0, half: n, sw: butterSw, held: Math.round(butterT * 10) / 10, clean: Math.abs(rest) < 1, fell: false, section: "", size: "", air: 0, thump: 0, x: k.x, z: k.z });
    if (n % 2) k.sw = !k.sw;
    return rest;
  }
  let course = false, hit = null;
  // The snow a turn ahead sets the resting direction of the skis.
  const lead = () => { const cut = laneAt(k.on, k.x, k.z), off = RUNS[k.on].off, ahead = k.on === "park" ? 0.22 : (1 / (TURN * feel.bite) + 1 / feel.snap + 1 / feel.hold), z = k.z + k.v * ahead; return Math.atan(cut ? (laneX(cut, z+3) - laneX(cut, z-3)) / 6 : (off(z + 3) - off(z - 3)) / 6); };
  const point = (a) => { k.a = way = a; turn = 0; };

  function obstacles(list) {
    cells = new Map();
    for (const o of list) {
      const key = (Math.floor(o.x / CELL) + 512) * 1024 + Math.floor(o.z / CELL) + 512;
      let c = cells.get(key); if (!c) cells.set(key, c = []);
      c.push(o);
    }
  }

  function begin(run, at) {
    const s = at || RUNS[run].start;
    Object.assign(k, { run, on: run, x: s.x, z: s.z, a: s.a, v: at && at.v !== undefined ? at.v : run === "gate" ? 2.5 : 5.4, vh: 0, vy: 0, lean: 0, air: false, airT: 0, high: 0, slide: false, stun: 0, t: 0, top: 0, jumps: 0, done: false, stopped: false, tuck: false, load: 0, give: 0, spin: 0, twist: 0, sw: false, grab: false, check: false, flip: 0, tip: 0, crouch: 0, hold: "", hit: 0, hot: false, fallen: 0, brake: false, slash: 0, surface: "corduroy", ice: 0, powder: 0, bump: 0, drift: 0, rattle: 0,
      butter: 0, butterSpin: 0, catchRisk: 0, wobble: 0, nollie: false, slideKind: "", alt: false, tweak: 0, shifty: false, peak: 0, stomp: 0, swT: 0 });
    moves.reset(); flightTime = 0;
    entry = null; k.bankRoll = k.wallTurn = k.wallPitch = 0; pipeDir = 1; returnWall = 0;
    settle(); railCool = 0; off = out = null; grinds.reset(); spin0 = spun = 0; cheer = false;
    way = k.a; edge = 0; turn = 0; heavy = false; home = 0; chute = run === "gate" && s.z < GATE_Z + 10;
    rail = null; slid = null; trick = false; from = null; spinV = 0; grabT = 0; flipV = 0; popP = 0; fresh = true; pressT = 0; touched = 0; carved = 0; slashT = 0; course = false; hit = null;
    const sx = Math.sin(k.a), sz = Math.cos(k.a);
    k.y = H(k.x, k.z, sx, sz); k.y0 = k.y; carry = 0; popT = 0;
    // already moving when you are set down: moving with the slope, not launched off it
    k.slope = (H(k.x + sx * 0.7, k.z + sz * 0.7, sx, sz) - k.y) / 0.7;
    k.vy = k.v * k.slope / Math.sqrt(1 + k.slope * k.slope);
  }

  function trees(z0) {
    const cx = Math.floor(k.x / CELL) + 512, cz = Math.floor(k.z / CELL) + 512;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const c = cells.get((cx + i) * 1024 + cz + j);
      if (!c) continue;
      for (const o of c) {
        const dx = k.x - o.x, dz = k.z - o.z, rr = o.r + BODY, d2 = dx * dx + dz * dz;
        if (d2 >= rr * rr) {
          // trees count, and so do rocks. Fences, posts and people do not: nobody should be paid to buzz the lift queue
          if ((!o.kind || o.kind === "tree" || o.kind === "rock" || o.kind === "cliff") && z0 < o.z && k.z >= o.z && k.v > 9 && d2 < (rr + CLOSE) * (rr + CLOSE) && touched <= 0 && k.stun <= 0) {
            const gap = Math.sqrt(d2) - rr;
            emit("near", { gap, side: Math.sign(o.x - k.x), x: o.x, z: o.z, tight: gap < TIGHT && k.v > TIGHT_V, what: o.kind || "tree" });
          }
          continue;
        }
        touched = 0.5;
        const d = Math.sqrt(d2) || 0.001, nx = dx / d, nz = dz / d, sx = Math.sin(way), sz = Math.cos(way);
        k.x = o.x + nx * rr; k.z = o.z + nz * rr;
        const into = -(sx * nx + sz * nz) * k.v;
        if (into > 3.5 && k.stun <= 0) {
          // straight into it: you stop, shake the snow off and set off again round the side you were nearest
          settle(); k.v *= 0.18; k.stun = 0.9; k.fallen = 1; point(k.a + (sx * nz - sz * nx > 0 ? 1 : -1) * 0.55);
          emit("bump", { kind: o.kind || "tree" });
        } else if (into > 0) {
          // leaning on it: you lose speed and shuffle round the side you are nearest, so nobody gets stuck behind a trunk
          const s = sx * nz - sz * nx > 0 ? 0.012 : -0.012;
          k.v = Math.max(0, k.v - into * 0.5); k.x += nz * s; k.z -= nx * s;
        }
      }
    }
  }

  function sub(dt, steer, brake, tuck, grab, press, input) {
    if (k.stopped) return;
    if ((k.done || k.stun > 0) && (k.armed || k.move)) moves.reset();
    if (!k.done) k.t += dt;
    if (popT > 0) popT -= dt; else popP = 0;
    if (touched > 0) touched -= dt;
    if (k.hit > 0) k.hit = Math.max(0, k.hit - dt * (heavy ? 1.7 : 3));
    if (k.stun > 0) { k.stun -= dt; steer = 0; tuck = false; popT = 0; grab = false; press = 0; if (k.stun <= 0) { k.stun = 0; k.fallen = 0; settle(); } }
    if (k.done) { steer = 0; brake = !k.air; tuck = false; popT = 0; grab = false; press = 0; }
    if (railCool > 0) railCool -= dt;
    if (k.wobble > 0) k.wobble = Math.max(0, k.wobble - dt * 1.3);
    if (k.stomp > 0 && !k.air) k.stomp = Math.max(0, k.stomp - dt / 1.9);
    k.swT = k.sw && k.stun <= 0 ? k.swT + dt : 0;
    if (brake) tuck = false;
    k.tuck = tuck && !k.air; k.brake = !!brake && !k.air;
    // jump, held on the snow, is a crouch. Let it go and you spring
    if (!grab) {
      if (k.crouch > 0 && !k.air) { popT = 0.05; popP = k.crouch; }
      else if (k.air && pressT > 0 && pressT < 0.16) { popT = 0.14; popP = 0; }      // tapped just before landing: it goes off when you touch down
      k.crouch = 0; pressT = 0; fresh = true;
    } else if (rail && !k.air && fresh && k.crouch === 0 && k.stun <= 0) { popT = 0.05; popP = 0.35; fresh = false; }      // pressed on the steel: straight off it. A crouch you brought with you goes when you let go
    else { pressT += dt; if (!k.air && fresh && !rail) k.crouch = Math.min(1, k.crouch + dt / CROUCH); }
    // you are set down pointing through the gate: the skis are yours once you are through it
    if (chute) { steer *= smooth(GATE_Z + 1, GATE_Z + 10, k.z); chute = k.z < GATE_Z + 10; }
    // Cross from one run to the next and you are on it: its line, its features, its banks. The groomed run and the one beyond the gate end at the same post
    k.on = runAt(k.x, k.z, k.on);
    if (k.run !== "park") k.run = k.on === "gate" ? "gate" : "groomed";
    const pipe = inPipe(k.x, k.z);
    const bank = !k.air && !rail && bankFeature(k.x,k.z);
    const climb = bank ? 1 - (k.x-bank.mid(k.z))/bank.width : 0;
    k.bankRoll = bank ? -Math.atan((groundAt(k.x-.12,k.z)-groundAt(k.x+.12,k.z))/.24) * Math.cos(way) : 0;
    const sx = Math.sin(way), sz = Math.cos(way), z00 = k.z;

    if (k.air) {
      k.airT += dt;
      k.vh -= DRAG * k.vh * k.vh * dt;                       // the air still pushes back: time off the snow is not free speed
      k.x += sx * k.vh * dt; k.z += sz * k.vh * dt;
      k.y += k.vy * dt - 0.5 * GRAV * dt * dt; k.vy -= GRAV * dt;
      bounds(k.run, k.x, k.z, _w); if (_w.over > 0) k.x += _w.back * _w.over;   // you come no further than the top of the bank in the air either
      if (!trick && k.airT > 0.12 && k.high > 0.25) trick = true;
      if (trick) {
        if (!flightTime && moves.pending) flightTime = touchdown(sx, sz);
        const move = moves.air(flightTime, steer, out);
        const over = Number(tuck) - Number(brake);
        if (!move) {
          if (Math.abs(steer) <= controls.neutral || entrySteer * steer < 0 || Math.abs(steer) > Math.abs(entrySteer) + .35) spinOk = true;
          const yaw = spinOk && Math.abs(steer) > .25 ? steer : 0;
          const exit = controls === RAIL_AIR;
          // Accelerate independently on each axis. A reversal starts a new hold.
          yawTime = yaw ? (yaw * spinV < 0 ? 0 : yawTime) + dt : 0;
          // A committed flick carries the first half turn. Let a brush unwind,
          // and release the assist on a reversal, a flip or a longer hold.
          const quick = !exit && !out && !spin0 && !over && Math.abs(k.flip) < .1;
          if (!quick || yaw * halfTurn < 0 || (controls === AIR ? yawTime > .42 : Math.abs(k.spin) >= 2.32)) halfTurn = 0;
          else if (yawTime >= .13 && Math.abs(yaw) > .56 && Math.abs(k.spin) < 1.6) halfTurn = Math.sign(yaw) * Math.PI;
          const yawRate = rates.yaw * (.44 + .56 * smooth(0, exit ? .26 : .88, yawTime));
          if (entry?.pop && !over && !spin0) {
            // Use the compressed approach flight for a full turn. A short
            // flick finishes at 180, release later to set a sideways base.
            if (yaw) spinV = yaw * Math.min(15, 2 * Math.PI / Math.max(.3, entry.time - .085));
            else {
              const target = Math.round(k.spin / (Math.PI / 2)) * Math.PI / 2;
              spinV = clamp(((halfTurn && Math.abs(k.spin) < Math.PI ? halfTurn : target) - k.spin) * 24, -14, 14);
            }
          } else if (halfTurn && (controls === AIR || !yaw)) {
            const left = halfTurn - k.spin;
            spinV = clamp(left * 24, -14, 14);
          } else {
            const rate = quick && controls === AIR && yawTime < .13 ? 10 : yawRate;
            spinV += (yaw * rate - spinV) * (1 - Math.exp(-dt * (exit ? 24 : yaw ? 13 : 17)));
          }
          k.spin += spinV * dt;
          // A shifty can come back underneath you. Beyond that, let the
          // rider choose where to stop, including short of the next 180.
          if (!yaw && Math.abs(spinV) < .6 && Math.abs(k.spin) < .72) k.spin *= Math.exp(-dt * 9);
          // Assist a neutral ride-off, never wind a reverse exit back
          // through the starting angle after the rider has unwound.
          if (out && !yaw && Math.abs(spin0) > SIDEWAYS && spin0 * k.spin > 0 && spin0 * spinV >= -1 && Math.abs(k.spin) < Math.PI) {
            k.spin += (Math.sign(spin0) * Math.PI - k.spin) * Math.min(1, dt * 16);
          }
          spun = Math.max(spun, Math.abs(k.spin - spin0));
          k.shifty = Math.abs(spin0) < 0.3 && spun > controls.shifty && spun < 1.75 && Math.abs(steer) <= 0.25 && Math.abs(k.spin) < 1.2;       // part of a turn, brought back
          // Carry a tuck or speed check across the lip. Flip on a fresh input.
          if (over !== holdOver0) { flipOk = true; slidePress = false; }
          const pitch = flipOk && (!slidePress || k.airT >= .095) ? over : 0;
          pitchTime = pitch ? (pitch * flipV < 0 ? 0 : pitchTime) + dt : 0;
          const pitchRate = rates.pitch * (.55 + .45 * smooth(0, exit ? .26 : .56, pitchTime));
          flipV += (pitch * pitchRate - flipV) * (1 - Math.exp(-dt * (exit ? 24 : pitch ? 14 : 18)));
          k.flip += flipV * dt;
          if (!pitch && Math.abs(flipV) < .6 && Math.abs(k.flip) < .86) k.flip *= Math.exp(-dt * 8);
        } else {
          yawTime = pitchTime = spinV = flipV = 0;
          spinOk = flipOk = true;
        }
        // A held pop button should not add a grab to every short exit.
        const reaching = (!!grab && pressT > (out?.jumped && !fresh ? .20 : .05)) || !!input?.reach;
        const styled = move?.hold && k.moveT >= .11 && k.moveT < .80 && !reaching;
        k.grab = !!(reaching || styled);
        if (!move) {
          const spinning = smooth(.12, .85, Math.abs(k.spin));
          const pitch = smooth(.08, .76, Math.abs(Math.sin(k.flip / 2)) * 2);
          const bank = press && !k.grab ? press : Math.sign(k.spin * k.flip) * pitch * .68;
          const tilt = spinning * bank;
          k.axisTilt += (tilt - k.axisTilt) * (1 - Math.exp(-dt * 12));
          if (spinning && Math.abs(k.axisTilt) > .12) {
            k.axis = Math.abs(k.flip) > 1 ? (k.flip < 0 ? "rodeo" : "misty") : "cork";
          }
        }
        if (k.grab) {
          grabT += dt;
          if (styled) { grabW = move.hold; k.alt = move.alt; }
          else if (input?.pick) {
            grabW = input.pick.hold;
            k.alt = input.pick.alt;
          } else if (pressT < 0.2 || !grabW || input?.reach) {
            if (input?.reach) k.alt = !!press;
            grabW = over > 0 ? "up" : over < 0 ? "down" : steer > 0.4 ? "left" : steer < -0.4 ? "right" : "none";
          }
          if (press && !input?.pick) k.alt = true;
          k.hold = held = grabW;
        } else k.hold = "";
        k.tweak += ((k.grab ? 1 : 0) - k.tweak) * Math.min(1, dt * 9);
      }
      hold();
      const h = H(k.x, k.z, sx, sz);
      k.high = Math.max(0, k.y - h); if (k.high > k.peak) k.peak = k.high;
      if (k.y <= h) {
        const s = rail ? grade(rail,k.z) : (H(k.x + sx * 0.7, k.z + sz * 0.7, sx, sz) - h) / 0.7, inv = 1 / Math.sqrt(1 + s * s);
        const reentry = from?.kind === "pipe" && pipe;
        const thump = (Math.min(s, FACE) * k.vh - k.vy) * inv * (reentry ? .42 : 1); // how hard the snow comes up to meet you. The face of a pile takes you up it: it is not a wall to fly into
        k.v = Math.max(k.vh * 0.6, (k.vh + k.vy * s) * inv);
        k.y = h; k.air = false; k.slide = !!rail; k.high = 0; k.vy = k.v * inv * s; k.slope = s;
        const air = Math.round(k.airT * 10) / 10;
        if (k.airT > 0.35) { k.jumps++; emit("jump", { air }); }
        // packed snow is harder than powder: on the course a flat landing puts you down sooner. Short of that your knees take it, and you pay in speed
        const firm = inPark(k.x, k.z), knees = !firm ? 11.9 : out && out.jumped ? 9.6 : HEAVY;     // you chose to jump off that rail, so your knees are ready for it
        let fell = thump > (firm ? 18 : 14.2);
        heavy = thump > knees; k.hit = clamp(thump / 8, 0, 1);
        let caught = false;
        if (trick) {
          const quarters = Math.round(k.spin / (Math.PI / 2));
          const n = rail ? Math.trunc(quarters / 2) : Math.round(k.spin / Math.PI);
          const across = rail ? (quarters % 2) * Math.PI / 2 : 0;
          const twist = k.spin - n * Math.PI - across;
          const m = Math.round(k.flip / (2 * Math.PI)), tip = k.flip - m * 2 * Math.PI;
          const off = Math.abs(twist), bad = Math.abs(tip), roll = Math.abs(k.axisTilt);
          const lean = clamp(steer + .4 * k.lean - k.axisTilt, -1, 1);
          const carving = Math.abs(lean) > .2 || off > 8 * DEG || roll > .16;
          const withEdge = lean * twist > .45;
          caught = off > TIPPED + (withEdge ? 6 * DEG : 0) || bad > 60 * DEG || roll > .94;
          fell ||= caught;
          const rough = !fell && ((!rail && off >= 25 * DEG) || bad > 22 * DEG || roll > .5 || heavy);
          const landing = fell ? "fall" : rough ? "save" : carving ? "carve" : "stomp";
          if (!fell && !rail && !reentry && k.airT > .25) {
            if (rough) k.wobble = 1;
            // Plant the leading edge and let the existing snow model take over.
            edge = carving ? clamp(lean * .72 + twist * .92, -1, 1) : 0;
            if (rough) edge *= .52;
            turn = edge * RATE * .72;
            k.lean = edge;
          }
          // jumped off steel, or came off the end of it still turning: a turn out is counted from the way you were facing on it
          const turned = Math.round(Math.abs(n * Math.PI - spin0) / Math.PI * 2) * 90, spunOut = out && (out.jumped || turned >= 225), wasOut = spunOut && out.jumped && !from;
          const grabbed = grabT > controls.grab;
          const shifty = !n && !m && spun > controls.shifty && Math.abs(spin0) < 0.3;
          if (landing === "stomp" && (n || m || grabbed || k.peak > 2)) cheer = true;
          if (n || across || m || grabbed || (!rail && k.airT > .35)) emit("trick", {
            landing, move: fell ? "" : moves.completed, ride: k.ride, poles: k.poles, axis: k.axis,
            grind: spunOut ? out.grind : "", swap: spunOut ? out.swap : "",
            exitWay: spunOut && !fell && !m && turned>=270 && turned%180===90 &&
              Math.abs(Math.abs(spin0)-Math.PI/2)<.35 && out.dir
              ? (out.dir*(n*Math.PI-spin0)<0 ? "Pretzel" : "Same Way") : "",
            flip: m, hold: held, held: Math.round(grabT * 10) / 10, hit: hit ? hit.kind : "", x: k.x, z: k.z,  kind: "air", section: from ? from.id : wasOut ? out.section : "", size: from ? from.size : wasOut ? out.size : "", half: rail ? quarters / 2 : n, grab: grabbed, sw: sw0,
            nollie: k.nollie, tail, alt: k.alt && grabbed, shifty, out: !!spunOut, turned: spunOut ? turned : 0, high: Math.round(k.peak * 10) / 10, at: from?.land0 ? landedAt(from, k.z) : "", air, clean: !rough && !fell, fell, thump: Math.round(thump * 10) / 10 });
          if (fell) k.sw = false; else if (n % 2) k.sw = !k.sw;   // an odd half turn lands you facing the other way
          k.twist = twist; k.spin = across; k.tip = tip; k.flip = 0;
          if (cheer && !fell && !rail) { k.stomp = 1; cheer = false; }
          if (rough) k.v *= heavy ? lerp(0.86, 0.68, smooth(knees, firm ? FALL : 14.2, thump)) : 0.86;
        }
        moves.landed(fell);
        if (reentry && !fell) {
          // Absorb into the transition. Point down the wall before
          // accepting a new turn, even if the old edge is still held.
          point(pipeDir * .36);
          returnWall = .78;
          k.v = Math.max(k.v, k.vh);
          // Match the new edge tangent immediately. Carrying the old
          // vertical speed here kicks the skis away from the transition.
          const dx = Math.sin(way), dz = Math.cos(way);
          k.slope = (H(k.x+dx*.55,k.z+dz*.55,dx,dz) - H(k.x,k.z,dx,dz)) / .55;
          k.vy = k.v * k.slope / Math.hypot(1,k.slope);
        }
        if (fell) { k.v *= 0.4; k.stun = 1.1; k.fallen = 1; k.stomp = 0; cheer = false; emit("bump", { kind: caught ? "edge" : "fall" }); }
        // Press before touchdown to catch a clean landing on the nose
        // or tail. Preserve the normal edge-catch risk as the press builds.
        if (!fell && !rail && press && !k.grab && k.v > 3) k.butter = Math.sign(press) * PRESS;
        if (fell || rail || reentry) { turn = 0; edge = 0; }
        k.airT = 0; k.grab = false; k.hold = ""; trick = false; spinV = 0; flipV = 0; k.flip = 0; pressT = 0;
        k.nollie = false; k.alt = false; k.tweak = 0; k.shifty = false; out = null;
      }
    } else {
      const hill = lead(), sn = surface(k.x, k.z, _sn);
      k.surface = sn.type; k.ice = sn.ice; k.powder = sn.powder; k.bump = sn.bump;
      for (const n of GRIP) feel[n] = lerp(lerp(lerp(SNOW.corduroy[n], SNOW.compacted[n], sn.compacted), SNOW.powder[n], sn.powder), SNOW.ice[n], sn.ice);
      // you roll the skis onto their edges, the edges bite, and the bite brings you round: the further over, the tighter the turn
      edge += ((buttering ? steer * 0.45 : steer) - edge) * Math.min(1, dt * feel.roll);
      let want = hill + edge * (0.8 + 0.2 * Math.abs(edge)) * SWING * (tuck ? 0.6 : 1);
      if (k.on === "park" && Math.abs(edge) > 0.08) want = hill + edge * (.62 + .48 * smooth(.25, .95, Math.abs(edge))) * SWING * (tuck ? .67 : 1);
      // A chosen line steers through the same turning model. An edge
      // input takes over and the controller releases the guide.
      if (input?.line && k.on === "park" && !rail && !buttering && !press && !k.stun) {
        const guide = input.line === "H" && pipe && k.z < PIPE.end - 41 ? pipeDir * .86 : lineHeading(input.line, k.x, k.z, k.v);
        want = lerp(clamp(guide, -0.86, 0.86), want, smooth(0.025, 0.4, Math.abs(edge)));
      }
      // On a straight run-in hold the jib's tangent instead of drifting
      // with the hill's camber. The first steering input releases it.
      const approach = !rail && k.on === "park" && k.v > 5 ? railEntry(k.x,k.z,way) : null;
      if (approach && !input?.line && !buttering && !press && !brake && Math.abs(steer)+Math.abs(edge) < .04) {
        want = railHeading(approach,k.z);
      }
      if (climb > .25 && !brake && Math.abs(steer)<.2) want = lerp(want, .56, smooth(.25, .85, climb));
      if (pipe && (returnWall > 0 || (Math.abs(k.x - PIPE.x) > 8 && k.v < 6))) {
        pipeDir = -Math.sign(k.x - PIPE.x) || 1;
        want = pipeDir * lerp(.48,.91,1-smooth(.51,.78,returnWall));
      }
      returnWall = Math.max(0, returnWall - dt);
      // The glade partner asks for a heading, then uses the same turn,
      // edge, grip, weight transfer and obstacle response as the player.
      if (Number.isFinite(input?.heading) && !rail && !k.stun) want = input.heading;
      // up on a bank the snow itself turns you: the higher you ride, the harder it brings you back down to the run
      // The banks between one run and the next do it too, until you steer up and over
      bounds(k.run, k.x, k.z, _w);
      let up = _w.soft, back = _w.back;
      if (!up) { bankAt(k.on, k.x, k.z, _b); back = _b.back; up = _b.soft * (1 - smooth(0.1, 0.4, -steer * back)); if (k.on === "park" && Math.abs(steer) > 0.08) up *= 0.22; }
      home = up > 0 && (want - hill) * back < 0.35 ? smooth(0, 0.9, up) : 0;
      if (home) want = lerp(want, hill + back * 0.35, home);
      want = clamp(want, -1.35, 1.35);
      hold();
      // fast skis come round in a longer arc
      const most = RATE * lerp(1, 0.82, smooth(12, 24, k.v)) * lerp(feel.bite, 1, home);
      turn += (clamp((want - k.a) * TURN * lerp(feel.bite, 1, home), -most, most) - turn) * Math.min(1, dt * feel.snap);
      if (rail) turn = 0;
      const rate = turn;
      k.a += rate * dt;
      // on corduroy you go where the skis point. Powder gives a little, and on ice they wash out sideways before they hold
      way += (k.a - way) * Math.min(1, dt * (rail ? 26 : lerp(feel.hold, 26, home)));
      k.drift = k.a - way;
      const quick = smooth(5, 16, k.v);
      k.rattle = rail ? 0 : Math.max(sn.bump * 0.8, sn.ice * Math.min(1, Math.abs(edge) + 0.15)) * quick;
      if (rail) {
        // The rail sets the heading. A board can travel across the deck of a wide box.
        const e = Math.min(1, dt * 18);
        if (Number(tuck) - Number(brake) !== carriedPress) carriedPress = 0;
        // Continued pressure after turning broadside takes the board
        // off the edge. Releasing or countersteering centres it again.
        const pressing = !grinds.onEnd && Math.abs(press)<.25 && steer * k.spin > 1.45;
        const weight = (Math.abs(press)>=.25 || grinds.onEnd ? 0 : steer) * (pressing ? rail.cw + .18 : Math.max(.045, rail.hw - .14));
        k.x += (lineX(rail, k.z) + weight - k.x) * (pressing ? dt * 2.5 : e);
        way = k.a = railHeading(rail, k.z);
        grinds.ride(dt, steer, press, Number(tuck) - Number(brake));
      } else {
        if (!bank || slid !== bank) letGo();
        if (cheer) { cheer = false; k.stomp = 1; }
        if (k.spin) k.spin = Math.abs(k.spin) < 0.01 ? 0 : k.spin * (1 - Math.min(1, dt * 8));
      }
      butters(dt, steer, press);
      if (k.tip) k.tip = Math.abs(k.tip) < 0.01 ? 0 : k.tip * (1 - Math.min(1, dt * 7));
      if (k.twist) k.twist = Math.abs(k.twist) < 0.01 ? 0 : k.twist * Math.exp(-dt * (9 - 5.5 * k.wobble));
      k.lean += (clamp(rate / RATE * 0.8 + (k.a - hill) / SWING * 0.42, -1, 1) - k.lean) * Math.min(1, dt * 9);
      if (sn.ice > 0.3 && !rail) k.lean = clamp(k.lean + Math.sin(k.t * 70) * 0.9 * sn.ice * Math.abs(edge) * quick * dt, -1, 1);       // the edge chatters

      const h0 = H(k.x, k.z, sx, sz); k.slide = !!rail; k.y = h0;
      const s = rail ? grade(rail,k.z) : (H(k.x + sx * 0.7, k.z + sz * 0.7, sx, sz) - h0) / 0.7, inv = 1 / Math.sqrt(1 + s * s);
      k.slope = s; k.deep = 1 - groomed(k.x, k.z);
      const grip = k.slide ? 0.02 : feel.rub;
      let acc = -GRAV * s * inv - grip * GRAV * inv - ((tuck ? TUCK : DRAG) + 0.0006 * Math.abs(k.lean) + (k.slide ? 0 : feel.drag * lerp(0.6, 1, Math.abs(edge)))) * k.v * k.v;
      if (!k.slide) acc -= 5 * Math.max(0, Math.abs(Math.sin(k.drift)) - 0.1);        // skis going sideways scrape
      // the carve: an edge held hard bends the ski, and the ski gives that back as speed when you let it go or roll onto the other edge
      const over = Math.abs(k.lean), with_ = k.lean * k.load >= 0;
      k.give = 0;
      if (k.load === 0 || over > 0.45 && with_) carved = 0;
      else if (!carved && Math.abs(k.load) > 0.35 && !brake && !k.slide) { carved = 1; emit("carve", { power: Math.abs(k.load) }); }
      if (k.slide || brake || k.stun > 0) k.load = 0;
      else if (over > 0.45 && with_ && k.v > 6) k.load = clamp(k.load + Math.sign(k.lean) * dt * 1.5 * lerp(1, 0.45, sn.ice), -1, 1);      // nothing to bend the ski against on ice
      else if (k.load !== 0 && (over < 0.3 || !with_)) {
        const out = Math.min(Math.abs(k.load), dt * 3.2);
        k.load -= Math.sign(k.load) * out; k.give = 1;
        acc += out / dt * SPRING;
      }
      // Set up a jump only inside its approach. A rider carving past a
      // rail keeps control of speed unless a line guide is active.
      k.check = false;
      zoneAt(k.x, k.z, _zn);
      if (k.on === "park" && !pipe) acc -= 0.0024 * k.v * k.v;
      // full flow: everything runs
      if (k.hot && !brake && k.v < 34 && !inPark(k.x, k.z)) acc += 2.4;
      // brake and steer together in deep snow is a slash: the tails wash round, the snow goes up, and you keep most of your speed
      const slash = brake && Math.abs(steer) > 0.5 && k.deep > 0.5 && k.v > 7 && !k.done && !buttering && !rail;
      k.slash += ((slash ? Math.sign(steer) : 0) - k.slash) * Math.min(1, dt * 9);
      if (slash) { slashT += dt; if (slashT > 0.35 && slashT - dt <= 0.35) emit("slash", {}); } else slashT = 0;
      if (brake) acc -= slash ? 2.6 : rail ? (k.railLoad ? 0.5 : 3) : 7;       // steel has nothing for an edge to bite: pressing the tail on it hardly slows you
      if (buttering) acc -= Math.abs(k.butter) * (0.5 + 0.9 * Math.abs(Math.sin(k.butterSpin)));
      if (k.stun > 0) acc -= 5;
      else if (!brake && k.v < 7) {
        const push = 1 - smooth(3, 7, k.v);
        acc = Math.max(acc + push * (tuck ? 3.4 : 1.8), lerp(acc, tuck ? 2.4 : 1.2, push));
      }
      k.v = Math.max(0, k.v + acc * dt);
      if (k.done && k.v < 0.5) { k.v = 0; k.stopped = true; return; }

      const vh = k.v * inv, nx = k.x + sx * vh * dt, nz = k.z + sz * vh * dt; let hn = H(nx, nz, sx, sz);
      const follow = (hn - k.y) / dt;                           // how fast you would have to drop to stay on the snow
      const bare = (groundAt(k.x + sx * 0.7, k.z + sz * 0.7) - groundAt(k.x, k.z)) / 0.7, J = inPark(k.x, k.z) ? jumpAt(k.x, k.z) : hitAt(k.x, k.z);
      // The ski tip passes the edge before the boot. Sample the trailing
      // contact for both a manual release and a natural departure. The
      // front contact flattens out here and would add horizontal speed.
      const kicker = J?.lipAt && k.z > J.lipAt(k.x - J.mid(k.z)) - 1.5;
      const nearLip = J?.lipAt && k.z <= J.lip ? smooth(J.lip - 10, J.lip - 1, k.z) : 0;
      if (!rail) moves.ground(dt, nearLip);
      const pitch = kicker ? groundAt(k.x, k.z) - groundAt(k.x - sx, k.z - sz) : 0;
      const speed = kicker ? k.v / Math.hypot(1, pitch) : vh;
      // a lip can only throw you as steeply as it is built: steel met side-on lifts you onto it, it does not fire you into the sky
      let throws = vh * (bare + 0.42);
      if (!J && !rail && follow > vh * -0.2) throws = Math.min(throws, vh * ((groundAt(k.x + sx * 9, k.z + sz * 9) - groundAt(k.x - sx * 9, k.z - sz * 9)) / 18 + WALL));
      // Load the last section of transition. A release just below the rim
      // uses the wall normal at takeoff, even between two physics ticks.
      const wallRun = pipe && k.z < PIPE.end - 31 && k.v > 8 && !k.stun && !brake &&
        Math.abs(k.x - PIPE.x) < PIPE.half - .5 && (nx - k.x) * (k.x - PIPE.x) > 0;
      const loadingWall = wallRun && Math.abs(nx - PIPE.x) > PIPE.half - 4;
      // Buffer a slightly early tap until the marked snow lip. Never
      // wait on a rider steering away, braking or passing beside the jib.
      const loadingRail = approach && !brake && k.z < approach.lip && approach.lip - k.z < Math.max(4.25, vh * .28);
      const lip = approach && k.z >= approach.lip && k.z < approach.z - 1.6 && !k.stun;
      if ((loadingWall || loadingRail) && popT > 0) popT = Math.max(popT, dt * 2);
      if (bank && climb > .5 && k.v > 5 && (popT > 0 || nx <= bank.mid(nz)+.14)) {
        // Carve or pop off the planks. With brake held the coping
        // carries the rider along its top edge until released.
        const quarter = bank.kind === "quarterpipe";
        if (brake && !popT && !quarter && nz < bank.z + bank.len) {
          if (slid !== bank) { slid = bank; slidFrom = k.z; grinds.start(0); }
          point(Math.atan(bank.mid(nz+1)-bank.mid(nz)));
          k.x = bank.mid(nz); k.z = nz; k.y = groundAt(k.x,nz) + .08;
          k.slide = true; k.bankRoll = 0; k.slideKind = "50-50"; k.vy = 0;
          return;
        }
        const up = Math.min(k.v * .72, (quarter ? 9 : 4.5) + popP);
        k.vh = Math.max(4,Math.sqrt(Math.max(0,k.v*k.v-up*up)));
        const along = bank.mid(k.z+1) - bank.mid(k.z);
        k.vy = up + k.vh*(groundAt(k.x+along,k.z+1)-groundAt(k.x,k.z));
        k.air = true; k.airT = 0; k.load = popT = 0;
        takeOff(true,tuck,brake,steer,slid === bank);
        from = { id:bank.section, kind:bank.kind, size:"L" };
        point(Math.atan(along + (quarter ? .075 : .23)));
        k.y = Math.max(k.y, H(nx,nz,Math.sin(way),Math.cos(way))) + up*dt;
        k.slide = false; k.bankRoll = 0; spinOk = Math.abs(steer)<.25;
      } else if (wallRun && Math.abs(nx - PIPE.x) >= PIPE.half - .5) {
        const side = Math.sign(nx - PIPE.x);
        const spring = popT > 0 ? 1 + popP : k.crouch;
        popT = 0;
        k.air = true; k.airT = 0; k.y = hn; k.load = 0;
        takeOff(true, tuck, brake, steer);
        from = pipeSection(k.z);
        spinOk = Math.abs(steer) <= .25;
        pipeDir = -side;
        launchHeading = k.a;
        point(wallExit(k, side, spring, groundAt, nx, nz, DRAG, GRAV));
      } else if (lip || (popT > 0 && !loadingWall && !loadingRail && k.stun <= 0)) {
        const spring = k.crouch, sprung = popT > 0 || spring > .05;
        // a pop: straight up off the snow, on top of whatever the slope or the lip was already giving you. How far it carries is down to your speed alone.
        // Hardly moving, you hop on the spot
        popT = 0;
        const given = Math.max(Math.min(follow, throws), k.vy - GRAV * dt), jumped = !!rail, nose = !jumped && (k.butter > PRESS || tuck), low = !jumped && k.butter < -PRESS;
        if (jumped) {
          // Off the steel: up, and away to the side you are steering. Hands off, you still drift clear of it, so you come down beside it and not back on top
          const side = rail.next || Math.abs(steer) > 0.25 ? 0 : Math.sign(k.spin) || (k.x < lineX(rail, k.z) ? -1 : 1);
          k.a += steer * KICK; way = k.a + side * clamp((rail.hw + 0.55) / (Math.max(vh, 4) * 0.8), 0, KICK);
          // Leave along the bar, with a normal impulse. A rising face needs
          // more clearance, a disappearing downslope must never pull us down.
          const impulse = OUT + OUT_SPRUNG * popP;
          const tangent = s * vh, normal = Math.hypot(1, s);
          const time = .84 + .16 * popP;
          const dist = Math.log1p(DRAG * vh * time) / DRAG;
          const snow = groundAt(k.x + Math.sin(way)*dist, k.z + Math.cos(way)*dist);
          // Soften the impulse over a falling runout, never reverse it.
          const target = (snow - k.y) / time + .5 * GRAV * time;
          // At a sharp kink the next tangent may already point down.
          // Keep some of the spring relative to the incoming velocity.
          k.vy = Math.max(k.vy + .65, tangent + clamp(target - tangent, 1.25 * normal, (impulse + 1.5) * normal));
          if (rail.next) {
            way = k.a = railHeading(rail,k.z);
          }
          railCool = COOL; off = rail;
        } else if (J?.lipAt) {
          k.vy = (kicker ? speed * pitch : given) + lipPop(popP, speed);
        } else k.vy = given + (nose ? 0.4 : 0) + (J && J.bend !== 0 ? LIP + LIP_SPRUNG * popP : (POP + SPRUNG * popP) * lerp(0.8, 1, smooth(2, 10, k.v)));
        k.air = true; k.airT = 0; k.vh = jumped ? vh : speed; k.slide = false; k.load = 0; takeOff(sprung, tuck, brake, steer, jumped); k.nollie = nose; tail = low;
        if (jumped) {
          hn = H(nx, nz, sx, sz);
          if (off.next) k.vy = hopOn(off.next, vh, .5);
        }
        else if (lip) k.vy = hopOn(approach, vh, sprung ? Math.max(popP, spring) : -1);
        k.y += k.vy * dt - .5 * GRAV * dt * dt;
        k.vy -= GRAV * dt;
        k.high = Math.max(0, k.y - hn);       // up from where you stood, not from the snow ahead: on a slope that snow is already lower
      } else if (rail && (nz > rail.z + rail.len || Math.abs(nx - lineX(rail,nz)) >= rail.cw - .03)) {
        if (nz <= rail.z + rail.len) {
          way += Math.sign(nx - lineX(rail,nz)) * KICK;
          railCool = COOL;
          hn = groundAt(nx,nz);
        }
        const leaving = rail;
        k.vy = s * vh; k.vh = vh; k.air = true; k.airT = 0; k.slide = false;
        takeOff(false, tuck, brake, steer);
        if (leaving.next && nz > leaving.z + leaving.len) k.vy = hopOn(leaving.next, vh, .35);
        if ((leaving.kind === "polejam" || leaving.kind === "cannon") && nz > leaving.z+leaving.len) {
          from = {id:leaving.section, kind:leaving.kind, size:"L"};
          spinOk = true;
        }
        k.y += k.vy * dt - .5 * GRAV * dt * dt; k.vy -= GRAV * dt;
        k.high = Math.max(0, k.y - hn);
      } else if (!approach && !bank && !(pipe && Math.abs(k.x - PIPE.x) > PIPE.floor) && follow < k.vy - GRAV * dt - Math.max(0.3, k.v * 0.03) && k.v > 5 && !(rail && steelTop(rail, nz) >= 0)) {   // steel holds you until it ends
        if (kicker) {
          k.vy = speed * pitch;
          // On a guided kicker sight the landing instead of the next few metres
          // of snow. Never correct a player's carve or steer in flight.
          if (input?.line && !steer && J.sweet > nz) {
            const target = Math.atan2(routeX(input.line, J.sweet) - nx, J.sweet - nz);
            point(way + clamp(target - way, -.017, .017));
          }
        }
        const spring = k.crouch; k.nollie = spring > 0.2 && k.butter > PRESS; tail = spring > 0.2 && k.butter < -PRESS; k.air = true; k.airT = 0; k.vh = speed; k.slide = false; takeOff(spring > 0.2, tuck, brake, steer);
        if (spring > 0) k.vy += kicker ? lipPop(spring, speed) : (hit || from ? 1 : 0.6) * (LIP + LIP_SPRUNG * spring);
        k.y += k.vy * dt - 0.5 * GRAV * dt * dt; k.vy -= GRAV * dt;
        k.high = Math.max(0, k.y - hn);
      } else {
        k.vy = Math.min(follow, throws); k.y = hn;
      }
      k.x = nx; k.z = nz;
      const px = k.x, pz = k.z;

      bounds(k.run, k.x, k.z, _w);
      if (_w.over > 0) {
        k.x += _w.back * _w.over;
        // the outside edge of the mountain, the top of the last bank: too steep to climb, so you run along under it and it turns you down. Nothing to hit
        if ((k.a - hill) * _w.back < 0.12) { const e = Math.min(1, dt * 9); k.a += (hill + _w.back * 0.2 - k.a) * e; way += (hill + _w.back * 0.2 - way) * e; turn = 0; k.v *= 1 - 0.35 * dt; }
      }
      if (k.high < 1.5) trees(z00);
      if (!k.air && (k.x !== px || k.z !== pz)) k.y = H(k.x, k.z, sx, sz);   // pushed aside by a fence or a tree: stay on the snow
    }
    // Follow the wall normal on the way up and roll back onto the new
    // edge before touchdown. Turning the rig never redirects a flight.
    k.wallTurn = k.wallPitch = 0;
    if (pipe && Math.abs(k.x - PIPE.x) > PIPE.floor && (!k.air || from?.kind === "pipe")) {
      const leaving = k.air ? 1 - smooth(0,.28,k.airT) : 0;
      const returning = k.air && k.vy < 0 ? 1 - smooth(.05,2.2,k.high) : 0;
      const weight = k.air ? Math.max(leaving,returning) : 1;
      const yaw = lerp(lerp(k.a,launchHeading,leaving), pipeDir*.36,returning);
      const dx = Math.sin(yaw), dz = Math.cos(yaw);
      const gx = (groundAt(k.x+.15,k.z) - groundAt(k.x-.15,k.z))/.3;
      const gz = (groundAt(k.x,k.z+.15) - groundAt(k.x,k.z-.15))/.3;
      const pitch = Math.atan(-(gx*dx + gz*dz));
      k.wallTurn = yaw-k.a;
      k.wallPitch = k.air ? pitch * weight : 0;
      k.bankRoll = Math.atan((gx*dz - gz*dx)*Math.cos(pitch)) * weight;
    }
    if (k.v > k.top) k.top = k.v;
    if (!k.done && k.z >= finishZ(k.run)) {
      if (k.run === "park" && !inPark(k.x, k.z)) k.run = "groomed";       // set out on the course and rode past its finish on another run: that run's finish is yours
      else k.done = true;
    }
  }

  // dt can be any length: the motion is worked out in small even steps
  function step(dt, steer, brake, tuck = false, grab = false, butter = 0, input = null) {
    carry += Math.min(dt, 0.1);
    while (carry >= 1 / 120) { carry -= 1 / 120; sub(1 / 120, steer, brake, tuck, grab, butter, input); }
  }
  // ask for a pop. Asked a moment early, or in the last of the air, it still goes off when the skis are next on the snow
  function pop() { popT = 0.14; popP = 0.35; }
  function cancelInput() { popT = popP = pressT = k.crouch = 0; fresh = true; }
  function special(id) {
    if (typeof id !== "string") return;
    if (k.slide && !moves.pending && !k.move) { pop(); return; }
    moves.request(id);
  }
  return { k, begin, step, pop, cancelInput, obstacles, special, get rail() { return rail; } };
}
