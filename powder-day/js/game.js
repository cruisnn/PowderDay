// Powder Day, the game: which phase it is in, where the camera stands and what the skier is doing.
// The contract with the interface is docs/GAME-API.md. world.js draws the mountain, ski.js works out the skiing.
// Facing downhill (+z), +x is the rider's left and the left of the screen.
import { clamp, lerp, smooth, LIFT } from "./land.js";
import { RUNS, finishZ, glade } from "./course.js";
import { POSTS, STAGE, points, judge, inPark } from "./park.js";
import { VIEWS, PROPS, LIFT_YAW, LIFT_SIDE, LINE_OFF, SQUARE, SHOWCASE } from "./places.js";
import { createWalk } from "./lodge.js";
import { createAudio } from "./audio.js";
import { clampTuning, mountTuningPanel } from "./tuning.js";
import { createBus } from "./bus.js";
import { movesFor, moveFor } from "./moves.js";
import { rideMouse, GRAB_LIST } from "./ride-input.js";
import { PIPE, pipeSpan } from "./pipe.js";
import { LINES } from "./lines.js";
import { openingPass, openingView } from "./opening.js";
import { createPartner } from "./partner.js";
import { createSkier } from "./ski.js";
import { createFree } from "./free.js";
import { createStyle, nameOf, flair, reached, medal, GOALS } from "./style.js";

const BASE_ALT = 596;          // metres above the sea at the foot of the lift
const RIDE = 42;               // seconds on the chair
// The light. Five rides make a day: a dawn climb through the cloud, two in full sun, a late one, and last chair at dusk.
// The numbers are hours on the clock in atmos.js.
const RIDE_HOUR = [null, 3.3, 3.3, 3.62, 3.93];
const BASE_HOUR = [1.12, 3.3, 3.3, 3.62, 3.93];
const LAST = 4;                // on the last ride of the day the gate is shut
const UP = 0.3, DOWN = 0.55;   // a cut: the snow-light comes up, the picture changes behind it, it clears again

const TAU = Math.PI * 2;
const wrap = (a) => a - TAU * Math.round(a / TAU);
const ease = (t) => t * t * (3 - 2 * t);
// a rider nobody is riding: standing, straight, hands at their sides
const AT_REST = { swapLift:0, move:"", moveT:0, axis:"", axisTilt:0, styleLoad:0, styleLand:0, stylePress:0, loose:false, slope: 0, pitch: 0, lean: 0, v: 0, air: false, high: 0, stun: 0, slide: false, steel: false, tuck: false, give: 0, spin: 0, twist: 0, sw: false, grab: false, check: false, flip: 0, tip: 0, crouch: 0, hold: "", hit: 0, fallen: 0, brake: false, slash: 0, hot: false, steer: 0, load: 0, vy: 0,
  butter: 0, butterSpin: 0, catchRisk: 0, wobble: 0, nollie: false, slideKind: "", alt: false, tweak: 0, shifty: false, peak: 0, stomp: 0, swT: 0, surface: "corduroy", ice: 0, powder: 0, rattle: 0 };
// what the skier's own state hands on to the scenery, the pose, the snow and the sound, name for name
const SHOWN = ["swapLift", "loose", "move", "moveT", "styleLand", "styleLoad", "stylePress", "axis", "axisTilt", "butter", "butterSpin", "catchRisk", "wobble", "nollie", "slideKind", "alt", "tweak", "shifty", "peak", "stomp", "swT", "surface", "ice", "powder", "rattle"];
// Looked up in lower case, so Shift and Caps Lock change nothing. q and e press the nose and the tail; so do Shift with up and down.
const KEYS = { arrowleft: "l", a: "l", arrowright: "r", d: "r", arrowdown: "d", s: "d", arrowup: "u", w: "u", " ": "p", q: "q", e: "e", shift: "shift" };
const low = (e) => String(e.key || "").toLowerCase();
// the same keys while the run is frozen, when they move the camera instead: which way, and how much
const FLY = { w: ["z", 1], arrowup: ["z", 1], s: ["z", -1], arrowdown: ["z", -1], a: ["x", -1], arrowleft: ["x", -1], d: ["x", 1], arrowright: ["x", 1], e: ["y", 1], q: ["y", -1] };

export function createGame(world, { save, testMode = false, talk = [], calm = () => false, canvas = null, hour: fixedHour = null, onQuality = null, showTuning = true } = {}) {
  const bus = createBus();
  const audio = createAudio({ save }), tuning = clampTuning();
  const sound = name => audio.event(name);
  const gestures = ["keydown", "pointerdown", "touchend", "click"];
  const unlock = async () => { if (await audio.unlock()) detach(); };
  const detach = () => gestures.forEach(type => removeEventListener(type, unlock, true));
  gestures.forEach(type => addEventListener(type, unlock, true));
  const panel = showTuning && mountTuningPanel({ tuning,
    getTelemetry: () => ({ phase: state.phase, speed: state.speed, calls: world.renderer.info.render.calls, tris: world.renderer.info.render.triangles }),
    onChange(values) {
      for (const stem of ["Ambience","Carve","Wind","Impacts"]) audio.setStemGain(stem.toLowerCase(),values["stem" + stem]);
    }
  });
  const rider = () => save.data.rider;
  const g = (x, z) => { const h = world.groundAt(x, z); return Number.isFinite(h) ? h : 0; };
  const state = {
    camera: "chase", lens: true, ticket: true, line: "", grabIndex: 0,
    specialId: movesFor()[0].id, armed: "", move: "", loose: false,
    phase: "loading", testMode, lighting: "day", inspect: null, walk: null, loaded: 0, place: "plaza", run: null, gate: "locked",
    welcome: false, readyPlay: false, gearParked: true, hike: false, carry: false,
    speed: 0, alt: BASE_ALT, drop: 0, time: 0, progress: 0, air: false, score: 0, paused: false, frozen: false,
    // the string of tricks being put together (pot points times mult, left: 0 to 1 of the time to add to it), flow 0 to 1, and which letters are found
    combo: { pot: 0, mult: 0, left: 0 }, flow: 0, hot: false, letters: 0, goals: 0, canSkip: false,
    // the snow under you (corduroy, compacted, ice, powder), whether you are riding switch, the press you are holding (nose 1, tail -1), and whether the frozen picture is clear of the interface
    surface: "corduroy", sw: false, butter: 0, clean: false, quality: world.lite ? "lite" : "full"
  };
  // what the scenery needs to know each frame
  // kit: the visitor's rider (shared/save.js). It changes how the rider looks and the track they leave, never how they ride.
  // score: what the scoreboard at the bottom of the course is showing
  const S = { tuning, hasGlass: save.hasGlass, phase: "loading", gate: "locked", day: 1, liftU: -1, kit: save.data.rider, score: { run: 0, total: 0, name: "", pts: 0 }, hunt: { run: null, flags: new Set(), letters: 0 }, skier: { show: false, x: 0, y: 0, z: 0, a: 0, ...AT_REST } };

  // On the course every trick is named for the way this rider rides, given its points, and added to the run the judges are keeping
  let tricks = [], practice = false;
  // Everywhere else the mountain keeps a score of its own (style.js): tricks string together, and flow makes them worth more
  const st = createStyle({ emit: (type, data) => {
    bus.emit(type, data);
    if (type === "flow") buzz(data.on ? 0.5 : 0, 180);
    if (type === "bank") { audio.event("bank", data); if (data.count >= 3 && data.sum >= 4000 && !k.air && k.stun <= 0) k.stomp = 1; }   // a big string home: they know it too
  } });
  let won = [], splits = [], before = null;
  // goals that these numbers reach, done once and kept
  function goals(finished = false) {
    if (practice) return;
    for (const g of reached(state.run, st.s.n, save.data.goals, finished)) if (save.goal(g.id)) { won.push(g); state.goals = won.length; bus.emit("goal", { id: g.id, words: g.words }); }
  }
  // a knock in the hands: a gamepad's motors, or the phone itself
  function buzz(hard, ms) {
    if (hard <= 0 || save.setting("buzz") === false) return;
    try {
      if (pad && pad.vibrationActuator && pad.vibrationActuator.playEffect) pad.vibrationActuator.playEffect("dual-rumble", { duration: ms, strongMagnitude: Math.min(1, hard), weakMagnitude: Math.min(1, hard * 0.7) }).catch(() => {});
      else if (navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate(Math.round(ms * Math.min(1, hard) * 0.5));
    } catch { /* no motors here */ }
  }
  const partner = createPartner(g, text => bus.emit("partner", text));
  let opening = null;
  const openingSkier = { ...AT_REST };
  const ski = createSkier({
    groundAt: world.groundAt,
    emit: (type, data) => {
      if (state.phase !== "run") return;
      if (type === "jump") sound("land");
      if (type === "bump") sound("wipeout");
      if (type === "trick") {
        if (state.run === "gate") partner.trick(data, k);
        if (!data.fell && (data.grab || data.flip || data.half || data.kind === "slide")) save.unlockCape();
        const kit = rider(), goofy = kit.stance === "goofy";
        if (state.run === "park") {
          // the judges' points, and a little more for how it was done: a pressed slide, a nollie, a tweak, a spin off the steel
          const name = nameOf(data, kit.ride, goofy), pts = Math.round(Math.min(20, points(data) + flair(data)) * 10) / 10;
          st.trick(data, name);
          tricks.push({ section: data.section, name, pts });
          state.score = st.s.n.judged = judge(tricks).total;
          Object.assign(S.score, { total: state.score, name: data.fell ? "" : name, pts });
          data = { ...data, name, pts, score: state.score };
        } else {
          const name = nameOf(data, kit.ride, goofy);
          data = { ...data, name, pts: st.trick(data, name) };
        }
      } else if (type === "jump") { st.air(data.air); buzz(k.hit, 90); }
      else if (type === "near") data = { ...data, pts: st.near(data.tight) };
      else if (type === "slash") data = { ...data, pts: st.slash() };
      else if (type === "carve") st.carve(data.power);
      else if (type === "bump" && data.kind !== "fence") { st.fall(); buzz(1, 220); }
      bus.emit(type, data);
    }
  });
  const k = ski.k;
  world.ready.then(() => {
    const forest = world.part("forest");
    const obstacles = [...(forest && forest.trunks || []), ...PROPS.filter((p) => p.solid).map((p) => ({ x: p.x, z: p.z, r: p.r, kind: p.kind === "rock" ? "rock" : "fence" })), ...POSTS.map((p) => ({ ...p, kind: "fence" })), { x: STAGE.sign.x, z: STAGE.sign.z, r: STAGE.sign.r, kind: "fence" }];
    ski.obstacles(obstacles); partner.obstacles(obstacles);
  });

  // ---------- the camera ----------
  // a named view from places.js, as a place to stand and the way to face
  function stand(name) {
    if (name === "title") return openingView(g, innerWidth / innerHeight);
    const base = VIEWS[name], v = (innerHeight >= innerWidth && base.tall) || base;   // a view may stand somewhere else on an upright screen
    const x = v.pos[0], z = v.pos[2], y = g(x, z) + v.pos[1];
    const dx = v.look[0] - x, dz = v.look[2] - z, dy = g(v.look[0], v.look[2]) + v.look[1] - y;
    return { x, y, z, yaw: Math.atan2(dx, dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)), fov: v.fov, roll: 0 };
  }
  const cam = stand("title"), aim = { ...cam };
  let mode = "hold", rest = stand("title");       // hold: stand at rest. lift: ride the chair. chase: follow the skier.
  let mix = null, cut = null, veil = 0;
  let camA = 0, camY = 0, camP = 0, camLow = 0, camRush = 0, camAir = 0, camStyle = 0, camHot = 0, camDip = 0, camHuge = 0, camRoll = 0, stompAt = 9, stompBy = 0, shake = 0, slowed = 1;
  const blend = (a, b, e, out) => {
    out.x = lerp(a.x, b.x, e); out.y = lerp(a.y, b.y, e); out.z = lerp(a.z, b.z, e);
    out.yaw = a.yaw + wrap(b.yaw - a.yaw) * e; out.pitch = lerp(a.pitch, b.pitch, e); out.fov = lerp(a.fov, b.fov, e); out.roll = lerp(a.roll, b.roll, e);
  };
  function cutTo(change) { if (cut && !cut.did) cut.change(); cut = { t: 0, change, did: false }; mix = null; }
  // move the camera somewhere else: a glide if it is near, a cut if it is far or if movement should be calm
  function shift(change, secs) {
    if (!secs || calm()) { cutTo(change); return; }
    if (cut && !cut.did) { const first = cut.change; cut.change = () => { first(); change(); }; return; }   // a cut is already on its way: go with it
    const from = { ...cam };
    change();
    mix = { from, t: 0, secs };
  }

  const lead = (run, z) => { const off = RUNS[run].off; return Math.atan((off(z + 3) - off(z - 3)) / 6); };
  let headYaw = 0, headPitch = 0, headHeight = 1.55, effort = 0, breath = 0;
  // Follow the direction of travel, independently of the rider's spin.
  function aimHelmet(dt, snap) {
    const ease = snap ? 1 : 1 - Math.exp(-dt * 9);
    headYaw += wrap(k.a - k.drift - headYaw) * ease;
    const sx = Math.sin(headYaw), sz = Math.cos(headYaw);
    const look = clamp(k.v * 0.78, 8, 19);
    const slope = (g(k.x + look * sx, k.z + look * sz) - k.y) / look;
    headPitch += (clamp(Math.atan(slope) - 0.044, -0.78, 0.23) - headPitch) * (snap ? 1 : 1 - Math.exp(-dt * 5));
    headHeight += (1.59 - k.crouch * 0.31 - camLow * 0.23 - 0.16 * k.hit - headHeight) * ease;
    Object.assign(aim, { x: k.x + sx * 0.14, z: k.z + sz * 0.14, y: k.y + headHeight,
      yaw: headYaw, pitch: headPitch, roll: calm() ? 0 : -k.lean * 0.078,
      fov: 76 + (calm() ? 0 : 8 * smooth(10, 28, k.v)) });
  }
  function aimChase(dt, snap) {
    const on = k.on || k.run;
    // Keep both walls in view through a reversal. Blend back into chase on the aprons.
    const trough = on === "park" ? pipeSpan(k.z) * (1 - smooth(15, 22, Math.abs(k.x - PIPE.x))) : 0;
    const hill = lead(on, k.z), wantA = lerp(hill + (k.a - hill) * .5, k.a * .16, trough);
    camA = snap ? wantA : camA + wrap(wantA - camA) * (1 - Math.exp(-dt * 2.6));
    const fz = finishZ(on), tree = smooth(520, 720, k.z), stop = smooth(fz - 60, fz + 4, k.z);
    // folded into a tuck the camera drops in behind you, and the picture opens out as the speed comes up
    camLow = snap ? 0 : camLow + ((k.tuck && !k.air ? 1 : 0) - camLow) * (1 - Math.exp(-dt * 3));
    camRush = snap ? 0 : camRush + ((k.give > 0 ? 1 : 0) - camRush) * (1 - Math.exp(-dt * (k.give > 0 ? 9 : 2.5)));
    // off the ground it falls back to show you the whole trick, and full flow opens the picture up
    camAir = snap ? 0 : camAir + ((k.air && k.airT > 0.12 ? clamp(0.35 + k.high * 0.3, 0, 1) : 0) - camAir) * (1 - Math.exp(-dt * (k.air ? 4.5 : 3)));
    // properly high up it swings wider and lower still, so the trick hangs against the sky and the peaks instead of the snow
    camHuge = snap || calm() ? 0 : camHuge + ((k.air ? smooth(3.5, 7, k.high) : 0) - camHuge) * (1 - Math.exp(-dt * (k.air ? 2.4 : 2.8)));
    camHot = snap ? 0 : camHot + ((k.hot ? 1 : 0) - camHot) * (1 - Math.exp(-dt * 2.5));
    camDip = snap ? 0 : camDip + (k.hit - camDip) * (1 - Math.exp(-dt * 14));
    shake = snap ? 0 : k.fallen && k.stun > 0.55 ? Math.min(1, shake + dt * 14) : shake * Math.exp(-dt * 6);
    // Let the skier rise through the frame and keep the landing in sight.
    const flight = on === "park" && !calm() ? camAir * smooth(.15, 3, k.high) : 0;
    // Keep the boots, grab and landing readable. The ordinary wide chase
    // would pull away just as a rider extends into the pose.
    const focus = k.air && k.move ? 1 - smooth(.72, 1, k.moveT) : k.styleLoad * .6;
    camStyle = snap || calm() ? 0 : lerp(camStyle, focus * (1-trough), 1 - Math.exp(-dt*5));
    const wide = lerp(lerp(8.6, 7.2, tree), 8.0, stop) - camLow * 1.3 + camAir * 2.3 + camHuge * 2.8 + flight * 1.8;
    const back = lerp(wide, 5.65, camStyle) * tuning.camDistance / 8;
    const up = (lerp(lerp(2.7, 2.25, tree), 2.4, stop) - camLow * 0.6 + camAir * 0.7 - camHuge * 1.1 + trough * 2.8) * tuning.camHeight / 2.6;
    const x = k.x - Math.sin(camA) * back - (k.x - PIPE.x) * trough * .22, z = k.z - Math.cos(camA) * back, floor = g(x, z);
    const wantY = Math.max(floor + up, k.y + 1.9 - camHuge * 1.2) + k.high * 0.5 * (1 - camHuge * 0.85) - Math.min(3, k.high * .55) * flight;
    camY = snap ? wantY : camY + (wantY - camY) * (1 - Math.exp(-dt * 7));
    if (camY < floor + 1.3) camY = floor + 1.3;
    // the skier sits a little below the middle, so the valley and the volcano stay in the picture
    const wantP = Math.atan2(k.y + 1.1 - camY, back) + lerp(lerp(.19, .14, stop) - .28 * flight, .035, camStyle);
    camP = snap ? wantP : camP + (wantP - camP) * (1 - Math.exp(-dt * 5));
    aim.x = x; aim.y = camY; aim.z = z; aim.yaw = camA; aim.pitch = camP;
    if (!calm()) {
      // a big one put down: the weight goes through the picture in 40 ms and floats back out
      stompAt = snap ? 9 : stompAt + dt;
      const sink = stompAt > 1.2 ? 0 : stompBy * (stompAt < 0.04 ? stompAt / 0.04 : Math.exp(-(stompAt - 0.04) * 8));
      aim.y = Math.max(floor + 1.1, camY - camDip * 0.34 - sink * 0.2); aim.pitch -= camDip * 0.02 + sink * 0.007;
      if (shake > 0.01) { aim.yaw += Math.sin(clock * 47) * 0.012 * shake; aim.pitch += Math.sin(clock * 61) * 0.011 * shake; aim.y += Math.sin(clock * 53) * 0.05 * shake; }
    }
    aim.fov = calm() ? 60 + 6 * smooth(10, 27, k.v) : 58 + 15 * smooth(8, 34, k.v) + camLow * 3 + camRush * 1.5 + camHot * 5 + camHuge * 5;
    aim.fov = tuning.fovBase + (lerp(aim.fov,55,camStyle) - 60) * tuning.fovKick / 10;
    // the horizon leans into a carve, more the faster you go, and rolls through from edge to edge instead of snapping
    camRoll = snap || calm() ? 0 : camRoll + (-k.lean * lerp(0.042, 0.06, smooth(8, 26, k.v)) * (k.air ? 0.35 : 1) - camRoll) * (1 - Math.exp(-dt * 6.5));
    aim.roll = camRoll;
  }

  const MID_TOWERS = LIFT.towers.slice(1, -1);
  let lift = null;
  // Exact critically damped response, including on a slow frame.
  function axis(value) { return { value, target: value, velocity: 0 }; }
  function turn(yaw, pitch) {
    lift.yaw.target = clamp(lift.yaw.target + yaw, -2.75, 2.75);
    lift.pitch.target = clamp(lift.pitch.target + pitch, -.78, .92);
  }
  function follow(a, dt) {
    if (calm()) { a.velocity = 0; return a.value = a.target; }
    const k = 19, decay = Math.exp(-k * dt), d = a.value - a.target, v = a.velocity + k * d;
    a.velocity = (a.velocity - k * v * dt) * decay;
    return a.value = a.target + (d + v * dt) * decay;
  }
  function aimLift(dt) {
    const u = lerp(.015, .992, state.progress), r = LIFT.rope(u);
    const t = state.time, motion = calm() ? 0 : 1;
    let clunk = 0;
    if (motion) for (const tower of MID_TOWERS) {
      const d = (u - tower.u) * LIFT.length;
      clunk += Math.exp(-d * d / 6);
      if (S.liftU >= 0 && S.liftU < tower.u && u >= tower.u) sound("tower");
    }
    // (positive is to the rider's right)
    turn(((keys.r || keys.e ? 1 : 0) - (keys.l || keys.q ? 1 : 0)) * dt * 1.65,
      ((keys.u ? 1 : 0) - (keys.d ? 1 : 0)) * dt * 1.05);
    const headYaw = follow(lift.yaw, dt), headPitch = follow(lift.pitch, dt);
    aim.x = r.x + LIFT_SIDE.x * (LINE_OFF - .3);
    aim.z = r.z + LIFT_SIDE.z * (LINE_OFF - .3);
    aim.y = r.y - 2.3 - clunk * .05 + Math.sin(t * .8) * .02 * motion;
    aim.yaw = LIFT_YAW - headYaw + Math.sin(t * .31) * .012 * motion;
    // Look above the slope going up, towards the valley when looking back.
    aim.pitch = .115 * Math.cos(headYaw) + headPitch + Math.sin(t * .23) * .006 * motion;
    aim.fov = 66;
    // looking far over a shoulder, the shoulder drops and the head goes with it
    const over = Math.sin(clamp(headYaw, -Math.PI / 2, Math.PI / 2)) * smooth(.2, 1.3, Math.abs(headYaw)) * motion;
    aim.x -= Math.cos(LIFT_YAW) * over * .1; aim.z += Math.sin(LIFT_YAW) * over * .1; aim.y -= Math.abs(over) * .05;
    aim.roll = (Math.sin(t * .8) * .006 + clunk * .012 * Math.sin(t * 9)) * motion - over * .055;
    S.liftU = u;
  }

  // ---------- the light ----------
  let day = 1, hour = BASE_HOUR[save.data.rides % 5], hourWant = hour, hourRate = 0.22;
  const light = (want, rate = 0.22) => { hourWant = want; hourRate = rate; };

  // ---------- things that happen a little later, on the game's own clock ----------
  let timers = [];
  const later = (secs, fn) => { const t = { secs, fn }; timers.push(t); return t; };
  const never = (t) => { timers = timers.filter((x) => x !== t); };

  // ---------- phases ----------
  const paintGate = () => { state.gate = testMode ? "open" : !save.gateUnlocked() ? "locked" : day === LAST ? "closed" : "open"; };
  // The training stamp stays earned when the rider takes their backpack off.
  function requirePack() {
    if (rider().pack === "camera") return true;
    if (state.phase !== "top") arriveTop();
    if (state.gate === "open") bus.emit("packRequired");
    return false;
  }
  const offKit = save.on((_, what) => {
    if (what === "rider" && state.phase === "run" && state.run === "gate") requirePack();
  });
  function to(next) {
    const from = state.phase;
    if (from === "creator") world.camera.clearViewOffset();
    state.inspect = null;
    if (from === "title" && next !== "title") { opening = null; world.snow.line.clear(); }
    if (next !== "run") partner.stop();
    if (panel) panel.setCompact(["run","lift","top","gate","finish","loading","title","creator"].includes(next));
    if (next !== "lodge" && next !== "patio") { walk = null; state.walk = null; state.hike = false; }
    if (next !== "patio" && next !== "title") state.welcome = false;
    audio.setSpace(next === "lodge" ? "indoor" : ["base","patio"].includes(next) ? "patio" : "mountain");
    letGo();
    state.phase = next; state.paused = false; state.air = false; state.frozen = false; state.clean = false; free = null;
    if (next === "base") { state.place = "plaza"; state.run = null; state.alt = BASE_ALT; state.speed = 0; }
    if (next === "top") { state.run = null; state.alt = Math.round(stand("top").y + BASE_ALT); state.speed = 0; state.progress = 1; paintGate(); }
    if (next === "top" && state.gate === "open") partner.reset();
    bus.emit("phase", { phase: next, from });
  }

  // ---------- freeze the turn: the run stands still and you fly the camera round it (free.js) ----------
  // held is every second spent frozen, taken back off the clock the scenery runs on, so the wind and the snow in the air wait too
  let free = null, held = 0, flyKeys = {}, flyPad = { x: 0, y: 0, z: 0 };
  // Everything anybody is holding down, let go of at once: keys, pads, the drag across the picture and the frozen camera. The pads on the screen hear about it too.
  function letGo() {
    mouse.clear(); ski.cancelInput();
    keys = {}; heldBy = {}; tapped = false; flyKeys = {}; flyPad = { x: 0, y: 0, z: 0 }; drag = null; dragSteer = 0;
    actSteer = 0; actBrake = false; actTuck = false; actGrab = false; actButter = 0;
    bus.emit("letgo");
  }
  function freeze(on) {
    if (on === state.frozen) return;
    if (on) {
      if (state.phase !== "run" || state.paused || cut) return;
      if (free) free.stay();
      else {
        // Start the orbit behind the rider, outside the helmet.
        if (S.helmet) aimChase(0, true);
        free = createFree(g, S.helmet ? aim : cam, { x: k.x, y: k.y + 1, z: k.z });
      }
    } else {
      const c = free.cam;
      if (state.camera === "helmet") free = null;
      else free.leave(cam, calm() ? 0 : clamp(Math.hypot(c.x - cam.x, c.y - cam.y, c.z - cam.z) / 22, 0.45, 0.9));
    }
    letGo();
    state.frozen = on; state.clean = false;
    if (on) S.helmet = false;
    bus.emit("freeze", { frozen: on });
  }
  function fly() {
    const w = { ...flyPad, fast: !!flyKeys.shift };
    for (const c in FLY) if (flyKeys[c]) w[FLY[c][0]] += FLY[c][1];
    for (const n of ["x", "y", "z"]) w[n] = clamp(w[n], -1, 1);
    return w;
  }

  let walk = null, entry = 0;
  function sorryLodge() {
    window.sorry?.("The lodge did not arrive. Check the connection and try again.", true);
  }
  function partLodge() {
    return world.part("lodge") || { elevation: (x, z) => g(x, z), interiorReadyDone: true, interiorReady: Promise.resolve() };
  }
  function gearFlags() {
    const w = walk?.w;
    state.gearParked = !!(w && w.parked);
    state.carry = !!(w && !w.clipped && !w.parked);
  }
  function arriveRack(direct = false) {
    enter("patio", direct);
    if (!walk) return;
    walk.atRack();
    walk.w.parked = true;
    walk.w.clipped = false;
    state.welcome = true;
    state.readyPlay = false;
    gearFlags();
    bus.emit("clip", false);
    bus.emit("welcome", { welcome: true, readyPlay: false });
  }
  function hikeHere() {
    if (state.phase !== "run" || state.paused || state.frozen) return;
    letGo();
    walk = createWalk(false, { mountain: true, elevation: g, sound, tuning, prompt: () => {},
      x: k.x, z: k.z, yaw: k.a, facing: k.a, clipped: false, parked: false });
    state.walk = walk.w;
    state.hike = true;
    state.speed = 0;
    gearFlags();
    mode = "walk";
    S.walk = walk.w;
    S.skier.show = false;
    S.skier.walk = true;
    S.skier.carry = true;
    sound("unclip");
    bus.emit("clip", false);
  }
  function clipHere() {
    if (!walk?.w.mountain) return;
    const w = walk.w, run = state.run || "groomed";
    ski.begin(run, { x: w.x, z: w.z, a: w.facing, v: 1.5 });
    k.ride = rider().ride; k.poles = rider().poles;
    syncTricks();
    walk = null; state.walk = null; state.hike = false;
    gearFlags();
    mode = "chase";
    S.walk = null;
    Object.assign(S.skier, { show: true, walk: false, carry: false, x: k.x, y: k.y, z: k.z, a: k.a, v: k.v, lean: 0, air: false, spin: 0, flip: 0 });
    sound("clip_in");
    bus.emit("clip", true);
  }
  let gateHinted = false;
  function detectRun() {
    if (state.phase !== "run" || state.hike || state.paused) return;
    let next = k.on || k.run || "groomed";
    if (!k.on && !k.run) {
      if (inPark(k.x, k.z)) next = "park";
      else if (state.gate === "open" && glade(k.x, k.z) > .55) next = "gate";
      else next = "groomed";
    }
    const blocked = next === "gate" && state.gate !== "open";
    if (blocked && !gateHinted) {
      const words = state.gate === "closed" ? "The gate is closed for the day." : "The gate is locked. Finish Avalanche Training from the summit.";
      bus.emit("run", { run: state.run, from: state.run, words });
    }
    gateHinted = blocked;
    if (next === "gate" && !requirePack()) return;
    if (blocked) next = state.run && state.run !== "gate" ? state.run : "groomed";
    if (next === state.run) return;
    const from = state.run;
    state.run = next;
    if (next !== "park") state.line = "";
    if (next === "gate" && state.gate === "open") partner.reset(k); else partner.stop();
    S.hunt.run = next;
    const words = next === "park" ? "Entered Terrain Park" : next === "gate" ? "Entered the Gate run" : from === "park" ? "Back on Groomed Run" : "Back on Groomed Run";
    bus.emit("run", { run: next, from, words });
  }
  function enter(phase, direct = false, crossing = null) {
    const indoor = phase === "lodge", lodge = partLodge(), request = ++entry;
    if (indoor && !lodge.interiorReadyDone) {
      const origin = state.phase;
      lodge.interiorReady.then(() => {
        if (request === entry && state.phase === origin) enter(phase, direct, crossing);
      }, () => {
        if (request === entry) sorryLodge();
      });
      return;
    }
    walk = createWalk(indoor, { elevation: lodge.elevation, sound, tuning, prompt: p => bus.emit("prompt", p) });
    if (crossing) {
      walk.cross(crossing);
      mix = null;
    }
    state.walk = walk.w;
    state.run = null; state.speed = 0; state.alt = BASE_ALT; state.hike = false;
    state.gearParked = !indoor; state.carry = false;
    if (!indoor) { walk.w.parked = true; walk.w.clipped = false; }
    const w = walk.w;
    const change = () => { mode = "walk"; S.walk = w; S.skier.show = false; S.liftU = -1; };
    if (direct) change(); else cutTo(change);
    to(phase);
    light(BASE_HOUR[save.data.rides % 5]);
  }
  function inspect(id) {
    if (!walk || walk.w.open) return;
    walk.stop(); drag = null;
    sound("ui_click");
    const w = walk.w;
    shift(() => { w.inspect = id; }, .62);
    state.inspect = id;
    bus.emit("inspect", id);
  }
  function interact(id = walk?.w.near?.id) {
    if (!walk || walk.w.open || !walk.spots.some(s => s.id === id)) return;
    const w = walk.w;
    if (id === "lift") {
      if (!w.clipped) { w.clipped = true; sound("clip_in"); }
      beginLift();
    } else if (id.startsWith("seat")) {
      walk.stop();
      const seat = w.seat ? null : id;
      if (calm()) walk.sit(seat);
      else shift(() => walk.sit(seat), .35);
    } else if (id === "door") {
      const target = w.indoor ? "patio" : "lodge";
      sound("door");
      if (w.clipped) sound("unclip");
      if (w.near?.id !== "door" || calm() || !partLodge().interiorReadyDone) {
        enter(target);
      } else {
        w.open = .001;
        shift(() => { w.inspect = null; }, .29);
        later(.55, () => { if (state.walk === w) enter(target, true, walk); });
      }
    } else {
      if (id === "rack") {
        walk.atRack();
        if (!w.clipped) w.parked = w.parked ? false : true;
        gearFlags();
      }
      inspect(id);
    }
  }

  let placeTimer = null;
  function goBase(secs) {
    to("base");
    shift(() => { mode = "hold"; rest = stand("plaza"); lift = null; standInSquare(); S.liftU = -1; }, secs);
    light(BASE_HOUR[save.data.rides % 5]);
  }
  function beginLift(t = 0, yaw = 0) {
    day = save.data.rides % 5;
    state.canSkip = true;
    save.ride();
    paintGate();
    const time = clamp(t || 0, 0, RIDE);
    Object.assign(state, { progress: time / RIDE, speed: 18, drop: 0, time });
    lift = { yaw: axis(clamp(yaw || 0, -2.75, 2.75)), pitch: axis(0), said: time > 1.4 };
    liftLight();
    hudClock = .1;
    to("lift");
    cutTo(() => { mode = "lift"; S.skier.show = false; });
  }
  function liftLight() {
    light(day === 0 ? lerp(BASE_HOUR[0], 2.25, state.progress) : RIDE_HOUR[day], 1);
  }
  function arriveTop() {
    to("top");
    cutTo(() => { mode = "hold"; rest = stand("top"); lift = null; standAtTop(); S.liftU = -1; if (day === 0) hour = 2.25; });
    if (day === 0) light(3.3, 0.05); else light(RIDE_HOUR[day]);
  }
  // in the village your rider waits in the town square
  function standInSquare() {
    Object.assign(S.skier, { show: true, x: SQUARE.x, y: g(SQUARE.x, SQUARE.z), z: SQUARE.z, a: SQUARE.a, ...AT_REST });
  }
  let framing = "full", preview = null, turntable = 0;
  function showRider(fromRack = false) {
    state.returnToRack = fromRack;
    walk = state.walk = S.walk = null;
    S.skier.walk = false;
    state.hike = false;
    if (placeTimer) { never(placeTimer); placeTimer = null; }
    mix = cut = null; veil = 0; mode = "hold";
    standInSquare();
    framing = "full"; turntable = .27; preview = null;
    if (fixedHour === null) hour = hourWant = 3.3;
    to("creator");
    frameRider();
  }
  function frameRider() {
    const { height, span, pitch } = SHOWCASE[framing], { x, z, a } = SQUARE;
    const w = innerWidth, h = innerHeight, rect = preview || { x: 0, y: 0, width: w, height: h };
    // Shift the optical centre into the uncovered part of the scene. The board needs room across it.
    const scale = Math.max(span / rect.height, (framing === "head" ? .95 : 2.91) / rect.width);
    const distance = Math.max(framing === "head" ? 2.1 : 5.1, scale * h / 1.48);
    const fov = 360 / Math.PI * Math.atan(scale * h / (2 * distance)) / (1 + .42 * Math.max(0, 1 - w/h));
    world.camera.setViewOffset(w, h, (w-rect.width)/2 - rect.x, (h-rect.height)/2 - rect.y, w, h);
    const r = distance * Math.cos(pitch);
    rest = { x: x + Math.sin(a)*r, z: z + Math.cos(a)*r, y: S.skier.y + height - distance*Math.sin(pitch),
      yaw: a + Math.PI, pitch, roll: 0, fov };
  }
  function standAtTop() {
    const s = RUNS.groomed.start, sk = S.skier;
    Object.assign(sk, { show: true, x: s.x, y: g(s.x, s.z), z: s.z, a: s.a, ...AT_REST });
  }
  function syncTricks() {
    state.armed = k.armed;
    state.move = k.air ? k.move : "";
    state.loose = false;
  }
  function beginRun(run, at) {
    if (run === "gate" && (state.gate !== "open" || !requirePack())) return;
    state.run = run; steer = 0;
    if (run !== "park") state.line = "";
    Object.assign(state, { progress: 0, time: 0, drop: 0, speed: 0, score: 0 });
    tricks = []; practice = !!at;      // a run joined part of the way down is for looking at: it is not kept as a best
    st.begin(); won = []; splits = []; before = save.data.splits[run] || null; slowed = 1;
    Object.assign(state, { flow: 0, hot: false, letters: 0, goals: 0, surface: "corduroy", sw: false, butter: 0 }); Object.assign(state.combo, { pot: 0, mult: 0, left: 0 });
    Object.assign(S.hunt, { run, flags: new Set(), letters: 0 });
    Object.assign(S.score, { run: S.score.run + 1, total: 0, name: "", pts: 0 });
    walk = null; state.walk = null; state.hike = false;
    ski.begin(run, at);
    k.ride = rider().ride; k.poles = rider().poles;
    state.specialId = moveFor(k.ride, state.specialId, k.poles).id;
    syncTricks();
    if (run === "gate" && state.gate === "open") partner.reset(at); else partner.stop();
    world.snow.line.clear();
    to("run");
    const change = () => { mode = "chase"; aimChase(0, true); S.skier.show = true; };
    if (run !== "groomed" || at) cutTo(change); else shift(change, 1.3);   // the gate and the course start somewhere else on the mountain
  }
  function splitTime() {
    const n = splits.length + 1;
    if (n < 4 && state.progress >= n / 4) { splits.push(Math.round(k.t * 100) / 100); if (before && before[n - 1]) bus.emit("split", { n, time: k.t, diff: Math.round((k.t - before[n - 1]) * 10) / 10 }); }
  }
  function finishRun() {
    st.bank();
    const time = Math.round(k.t * 10) / 10, top = Math.round(k.top * 3.6), n = st.s.n;
    Object.assign(n, { top, time, score: st.s.score });
    const judged = state.run === "park" ? judge(tricks) : null, score = judged ? judged.total : st.s.score;
    if (judged) n.judged = judged.total;
    const old = save.data.runs[state.run], had = old && old.score !== undefined ? medal(state.run, old.score) : 0;
    goals(true);
    const best = practice ? { first: false, faster: false, higher: false } : save.recordRun(state.run, { time, top, score });
    if (best.faster && splits.length === 3) save.splits(state.run, splits);
    const got = medal(state.run, score);
    const out = { run: state.run, time, top, drop: Math.round(k.y0 - k.y), jumps: k.jumps, ...best, score, judged: !!judged, medal: got, medalNew: got > had, goals: won, n: { ...n }, high: { ...st.s.high } };
    if (judged) out.sections = judged.sections;
    state.speed = Math.round(k.v * 3.6);
    to("finish");
    bus.emit("finish", out);
    light(day === LAST ? 4.3 : BASE_HOUR[save.data.rides % 5]);
  }

  // ---------- what the interface may ask for ----------
  let actSteer = 0, actBrake = false, actTuck = false, actGrab = false, actButter = 0, dragSteer = 0, drag = null, keys = {}, heldBy = {}, steer = 0, tapped = false;
  const acts = {
    welcome() { if (state.phase === "title" || state.phase === "loading") arriveRack(true); },
    guest() {
      if (state.phase === "title") arriveRack(true);
      state.welcome = false; state.readyPlay = true; state.guest = true;
      bus.emit("welcome", { open: false });
    },
    roam() {
      if (state.phase === "title") arriveRack(true);
      state.welcome = false; state.readyPlay = true;
      if (state.phase !== "patio") enter("patio", true);
      if (walk) { walk.w.clipped = false; }
      gearFlags();
    },
    start({ asGuest } = {}) {
      if (asGuest) { acts.guest(); return; }
      if (["title", "patio", "base"].includes(state.phase)) showRider();
    },
    preview({ rect, angle = 0, focus, back }) {
      if (state.phase !== "creator") return;
      turntable = back === undefined ? wrap(turntable + angle) : back ? Math.PI : .27;
      if (rect?.width && rect.height) preview = rect;
      if (SHOWCASE[focus]) framing = focus;
      if (rect || focus) frameRider();
    },
    plaza() {
      if (state.phase !== "creator") return;
      if (!state.returnToRack) { goBase(0); return; }
      state.returnToRack = false;
      enter("patio", true);
      walk.atRack();
      walk.w.parked = true;
      walk.w.clipped = false;
      gearFlags();
      bus.emit("clip", false);
    },
    lighting({ mode }) {
      if (mode === "day" || mode === "cycle" || mode === "dusk") state.lighting = mode;
    },
    lodge() { if (state.phase === "base") enter("lodge"); },
    village() { if (walk && !walk.w.open) goBase(0); },
    interact({ id }) { interact(id); },
    back() { if (state.inspect) inspect(null); },
    walk({ x = 0, y = 0 }) { if (walk && !state.inspect) walk.stick(x,y); },
    clip() {
      if (state.phase === "run" && !state.hike) { hikeHere(); return; }
      if (state.hike) { clipHere(); return; }
      if (!walk) return;
      const w = walk.w;
      if (!w.clipped && w.parked) w.parked = false;
      w.clipped = !w.clipped;
      if (!w.clipped) w.parked = false;
      sound(w.clipped ? "clip_in" : "unclip");
      gearFlags();
      bus.emit("clip", w.clipped);
    },
    park() {
      if (!walk || walk.w.mountain) return;
      walk.w.clipped = false;
      walk.w.parked = !walk.w.parked;
      gearFlags();
      bus.emit("clip", false);
    },
    gear() { if (state.phase === "base" || state.phase === "patio") showRider(state.phase === "patio"); },
    place({ place: p }) {
      if (state.phase !== "base" || !VIEWS[p]) return;
      if (p === "square") { showRider(); return; }
      if (placeTimer) never(placeTimer);
      const there = stand(p), dist = Math.hypot(rest.x - there.x, rest.z - there.z), far = dist > 110, secs = clamp(dist / 42, 0.8, 1.7);
      shift(() => { rest = there; }, far ? 0 : secs);
      placeTimer = later(calm() || far ? UP + 0.1 : secs * 0.85, () => { placeTimer = null; if (state.phase !== "base") return; state.place = p; bus.emit("place", { place: p }); });
    },
    ride() {
      if (state.phase === "patio") {
        if (walk && !walk.w.clipped) { walk.w.clipped = true; walk.w.parked = false; gearFlags(); sound("clip_in"); }
        beginLift();
        return;
      }
      if (["title", "creator", "base", "finish"].includes(state.phase)) beginLift();
    },
    skip() { if (state.phase === "lift" && state.canSkip) arriveTop(); },
    recentre() { if (state.phase === "lift") lift.yaw.target = lift.pitch.target = 0; },
    liftChoose({ run }) {
      if (state.phase !== "lift" || state.paused || !["groomed", "park", "gate"].includes(run)) return;
      if (run === "gate" && state.gate === "closed") return;
      arriveTop();
      if (run === "gate" && state.gate === "locked") acts.gate();
      else acts.choose({ run });
    },
    choose({ run, equipPack = false }) {
      if (state.phase !== "top" || !RUNS[run]) return;
      if (run === "gate") {
        paintGate();
        if (state.gate !== "open") return;
        if (equipPack) save.rider("pack", "camera");
      }
      beginRun(run);
    },
    gate() { if (state.phase !== "top") return; to("gate"); shift(() => { rest = stand("gate"); }, 1.4); },
    leaveGate() { if (state.phase !== "gate") return; to("top"); shift(() => { rest = stand("top"); }, 1.4); },
    home() { if (["top", "finish", "run", "lift"].includes(state.phase)) goBase(0); },
    summit() {
      if (state.paused) { state.paused = false; bus.emit("pause", { paused: false }); }
      if (["run", "lift", "top", "finish", "gate", "patio", "lodge", "base"].includes(state.phase) || state.hike) arriveTop();
    },
    pause({ on }) { if (!["lift", "run"].includes(state.phase) || state.paused === !!on || state.frozen) return; state.paused = !!on; letGo(); walk?.stop(); bus.emit("pause", { paused: state.paused }); },
    steer({ x }) { if (state.phase === "run") actSteer = -clamp(+x || 0, -1, 1); },
    brake({ on }) { if (state.phase === "run") actBrake = !!on; },
    tuck({ on }) { if (state.phase === "run") actTuck = !!on; },
    // a press on the snow: 1 up on the nose, -1 back on the tail, 0 flat again. In the air, with a hand on, it tweaks the grab
    butter({ dir = 0 } = {}) { if (state.phase === "run") actButter = clamp(Math.sign(+dir || 0), -1, 1); },
    // straight back to the top of the same run, from anywhere on it or from the finish
    again() { if (!state.run || !["run", "finish"].includes(state.phase) || state.frozen || free || cut && !cut.did) return; if (state.paused) { state.paused = false; bus.emit("pause", { paused: false }); } beginRun(state.run); },
    pop() { if (state.phase === "run" && !state.paused && !free) ski.pop(); },
    grab({ on }) { if (state.phase === "run") actGrab = !!on; },      // held in the air on the course: a hand on the ski or the board
    freeze({ on }) { freeze(!!on); },
    cycle({ dir }) {
      if (!riding()) return;
      state.grabIndex = (state.grabIndex + Math.sign(dir) + GRAB_LIST.length) % GRAB_LIST.length;
      bus.emit("controls");
    },
    selectMove({ id }) {
      if (!riding() || moveFor(k.ride, id, k.poles).id !== id) return;
      if (k.armed && k.armed !== id) ski.special(k.armed);
      state.specialId = id;
      syncTricks();
      bus.emit("controls");
    },
    cycleMove({ dir }) {
      if (!riding()) return;
      const list = movesFor(k.ride, k.poles), index = list.findIndex(m => m.id === state.specialId);
      acts.selectMove({ id:list[(index + Math.sign(dir) + list.length) % list.length].id });
    },
    special() {
      if (!riding()) return;
      ski.special(state.specialId);
      syncTricks();
      bus.emit("controls");
    },
    selectGrab({ index }) {
      if (!riding() || !Number.isInteger(index) || index < 0 || index >= GRAB_LIST.length) return;
      state.grabIndex = index;
      bus.emit("controls");
    },
    guide({ line }) {
      if (!riding() || state.run !== "park") return;
      state.line = LINES.some(l => l.id === line) && state.line !== line ? line : "";
      bus.emit("controls");
    },
    camera() {
      if (!riding()) return;
      state.camera = state.camera === "chase" ? "helmet" : "chase";
      mix = null;
      if (state.camera === "helmet") aimHelmet(0, true);
      bus.emit("controls");
    },
    lens() { if (riding()) { state.lens = !state.lens; bus.emit("controls"); } },
    ticket() { if (riding()) { state.ticket = !state.ticket; bus.emit("controls"); } },
    // the frozen picture with nothing over it, for a wallpaper
    clean({ on = !state.clean } = {}) { const want = !!on && state.frozen; if (want === state.clean) return; state.clean = want; bus.emit("clean", { clean: want }); },
    fly({ x = 0, y = 0, z = 0 }) { if (state.frozen) flyPad = { x: +x || 0, y: +y || 0, z: +z || 0 }; },      // x to the right, y up, z the way you are looking
    quality({ level }) { state.quality = (onQuality && onQuality(level)) || (level === "lite" ? "lite" : "full"); }
  };

  // ---------- steering the engine reads for itself: the keys, and a drag across the picture ----------
  const typing = (e) => { const t = e.target; return t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)); };
  const dialogOpen = () => typeof document !== "undefined" && !!document.querySelector?.("dialog[open]");
  // riding, with nothing in the way: Space and Tab belong to the skier
  const riding = () => state.phase === "run" && !walk && !state.paused && !state.frozen && !dialogOpen();
  const flyKey = (e) => {
    const c = low(e);
    if (c !== "shift" && !FLY[c]) return;
    if (!state.frozen || e.altKey || e.ctrlKey || e.metaKey || typing(e)) return;
    flyKeys[c] = true;
    if (c.startsWith("arrow")) e.preventDefault();
  };
  // A key that comes up is let go of, always: whatever phase it is, whatever else is held with it, paused or not. This runs before any other question is asked.
  // heldBy remembers what each key was called when it went down, because Shift, Option and Caps Lock can change its name before it comes back up.
  const ku = (e) => {
    for (const c of [low(e), heldBy[e.code]]) {
      if (c === undefined) continue;
      keys[KEYS[c] || c] = false; flyKeys[c] = false; walk?.keys.delete(c);
    }
    delete heldBy[e.code];
    if (e.shiftKey === false) keys.shift = flyKeys.shift = false;
  };
  const kd = (e) => {
    const c = low(e);
    if (e.code) heldBy[e.code] = c;
    if (walk) {
      if (typing(e) || e.altKey || e.ctrlKey || e.metaKey || dialogOpen() || state.inspect) return;
      if (c === "e" && walk.w.near && !e.repeat) { e.preventDefault(); interact(); return; }
      if (FLY[c] && !e.repeat) { e.preventDefault(); walk.keys.add(c); }
      return;
    }
    if (state.phase === "lift") {
      const n = KEYS[c];
      if (!["l", "r", "u", "d", "q", "e"].includes(n)) return;
      if (state.paused || typing(e) || e.altKey || e.ctrlKey || e.metaKey) return;
      keys[n] = true; e.preventDefault(); return;
    }
    if (state.frozen) {
      if (c === "h" && !e.repeat && !e.altKey && !e.ctrlKey && !e.metaKey && !typing(e) && !dialogOpen()) { e.preventDefault(); acts.clean(); return; }
      flyKey(e); return;
    }
    if (riding() && !typing(e) && !e.ctrlKey && !e.altKey && !e.metaKey && "zx12340cvhgt[]".includes(c) && c.length === 1) {
      e.preventDefault();
      if (e.repeat) return;
      if (c === "z" || c === "x") acts.cycle({ dir: c === "z" ? -1 : 1 });
      else if (c === "t") acts.special();
      else if (c === "[" || c === "]") acts.cycleMove({ dir:c === "[" ? -1 : 1 });
      else if (c === "g") keys.g = true;
      else if (c === "c") acts.camera();
      else if (c === "v") acts.lens();
      else if (c === "h") acts.ticket();
      else acts.guide({ line: LINES[+c - 1]?.id });
      return;
    }
    const n = KEYS[c];
    if (!n || e.altKey || e.ctrlKey || e.metaKey) return;
    if (!riding() || typing(e)) return;
    if (n === "p") { if (!e.repeat) tapped = true; keys.p = true; e.preventDefault(); return; }
    keys[n] = true;
    if (c.startsWith("arrow")) e.preventDefault();
  };
  // Heard before anything on the page: a button that still has the focus would otherwise take the Space and press itself, and Tab would walk the focus onto Replay.
  // Paused, frozen or with a card open, both keys go back to doing what they do everywhere else.
  const guard = (e) => {
    if ((e.key !== " " && e.key !== "Tab") || typing(e) || !riding()) return;
    if (e.key === "Tab" && (e.altKey || e.ctrlKey || e.metaKey)) return;
    e.preventDefault();
    if (e.type === "keydown") {
      const on = typeof document !== "undefined" ? document.activeElement : null, held = [on, e.target].find((n) => n?.closest?.("button, a, [role=button]"));
      held?.blur?.();
    }
  };
  // ---------- a gamepad ----------
  // Left stick or the cross steers, A jumps and grabs, the right trigger tucks and the left one brakes, and the shoulder buttons press the nose (right) and the tail (left). In the air the stick flips you too.
  let pad = null, padWas = [];
  const padNow = { x: 0, up: false, down: false, jump: false, butter: 0 };
  function readPad() {
    padNow.x = padNow.butter = 0; padNow.up = padNow.down = padNow.jump = false; pad = null;
    if (!navigator.getGamepads) return;
    try { for (const p of navigator.getGamepads()) if (p && p.connected && p.mapping === "standard") { pad = p; break; } } catch { return; }
    if (!pad) return;
    const b = pad.buttons.map((o) => o.pressed || o.value > 0.35), hit = (i) => b[i] && !padWas[i], ax = pad.axes[0] || 0, ay = pad.axes[1] || 0;
    if (state.phase === "run" && !state.paused && !state.frozen) {
      padNow.x = clamp((Math.abs(ax) > 0.16 ? Math.sign(ax) * (Math.abs(ax) - 0.16) / 0.74 : 0) + (b[15] ? 1 : 0) - (b[14] ? 1 : 0), -1, 1);
      padNow.up = b[7] || b[12] || (k.air && ay < -0.55); padNow.down = b[6] || b[1] || b[13] || (k.air && ay > 0.55); padNow.jump = b[0]; padNow.butter = (b[5] ? 1 : 0) - (b[4] ? 1 : 0);
    }
    if (riding()) {
      if (hit(2)) acts.special();   // west face button
      if (hit(3)) acts.cycleMove({ dir: 1 });
    }
    if (hit(9)) { if (state.phase === "finish") acts.again(); else if (state.frozen) acts.freeze({ on: false }); else acts.pause({ on: !state.paused }); }
    if (hit(8) || (hit(3) && state.phase === "finish")) acts.again();
    padWas = b;
  }

  // the window loses the focus, the tab is put away or the system takes a touch: nothing that was held is still held
  const blur = () => { walk?.stop(); letGo(); }, hide = () => { if (document.hidden) blur(); }, pc = () => letGo();
  addEventListener("keydown", guard, true); addEventListener("keyup", guard, true);
  addEventListener("keydown", kd); addEventListener("keyup", ku); addEventListener("blur", blur); addEventListener("pointercancel", pc);
  if (typeof document !== "undefined") document.addEventListener?.("visibilitychange", hide);
  // turn the phone in the square and the camera steps round, so the rider stays clear of the card
  addEventListener("resize", () => { if (state.phase === "base" && state.place === "square" && mode === "hold" && !placeTimer) rest = stand("square"); });
  const mouse = rideMouse(canvas, { riding, frozen: () => state.frozen && !dialogOpen(),
    freeze: () => freeze(!state.frozen), pop: acts.pop, cycle: dir => acts.cycle({ dir }), cycleMove: dir => acts.cycleMove({ dir }),
    steer: dx => { dragSteer = -clamp(dx / clamp(innerWidth * 0.16, 56, 150), -1, 1); } });
  const pd = (e) => { if (e.pointerType === "mouse" && (riding() || e.button !== 0)) return; if ((!walk && state.phase !== "run" && state.phase !== "lift") || state.inspect || state.paused || drag) return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; };
  // frozen, a drag looks round instead, and the picture stays under the finger
  const pm = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (e.pointerType === "mouse" && e.buttons === 0) { pu(e); return; }      // the button came up somewhere we could not see it
    if (state.phase === "lift") {
      const scale = 3.8 / Math.min(innerWidth, innerHeight);
      turn((e.clientX - drag.x) * scale, (drag.y - e.clientY) * scale);
      drag.x = e.clientX; drag.y = e.clientY; return;
    }
    if (walk) { walk.look(e.clientX - drag.x, e.clientY - drag.y); drag.x = e.clientX; drag.y = e.clientY; return; }
    if (state.frozen) { const a = free.cam.fov * Math.PI / 180 / innerHeight; free.look((e.clientX - drag.x) * a, (e.clientY - drag.y) * a); drag.x = e.clientX; drag.y = e.clientY; return; }
    dragSteer = -clamp((e.clientX - drag.x) / clamp(innerWidth * 0.16, 56, 150), -1, 1);
  };
  const pu = (e) => { if (drag && e.pointerId === drag.id) { drag = null; dragSteer = 0; } };
  if (canvas) {
    canvas.addEventListener("pointerdown", pd); addEventListener("pointermove", pm); addEventListener("pointerup", pu);
    canvas.style.touchAction = "none";
  }

  // ---------- one frame ----------
  let last = 0, hudClock = 0, clock = 0;
  const view = { pos: [0, 0, 0], yaw: 0, pitch: 0, roll: 0, fov: 58, hour: 0, veil: 0, free: false, time: 0, hold: false, still: false };      // time: the scenery's clock. hold: nothing in it moves on. still: and neither did the camera, so there is nothing to draw
  const look = (c) => { view.pos[0] = c.x; view.pos[1] = c.y; view.pos[2] = c.z; view.yaw = c.yaw; view.pitch = c.pitch; view.roll = c.roll; view.fov = c.fov; };
  let dialogHeld = false;
  function tick(time) {
    const gap = last ? time - last : 0;
    let dt = clamp(gap, 0, 0.1); last = time;
    readPad(); clock = time;
    if (free) {
      audio.update({ paused: true });
      held += gap;
      const moved = free.step(dt, fly(), calm());
      look(free.cam);
      view.time = time - held; view.hold = true; view.still = !moved; view.free = true;
      if (free.home) free = null;      // back where the run left off: the next frame carries on from here
      return view;
    }
    if (state.paused) dt = 0;
    if (state.phase === "run" && dialogOpen() && !state.paused) {
      if (!dialogHeld) letGo();
      dialogHeld = true; dt = 0;
    } else dialogHeld = false;

    for (const t of [...timers]) { t.secs -= dt; if (t.secs <= 0) { never(t); t.fn(); } }

    if (walk && mode === "walk" && S.walk === walk.w) {
      const w = walk.w;
      if (w.open) w.open = Math.min(1,w.open + dt * 1.9);
      if (typeof document !== "undefined" && document.querySelector?.("dialog[open]")) walk.stop();
      else if (walk.move(dt) === "door") interact("door");
      if (w.near?.id === "lift" && !state.inspect) interact("lift");
      if (w.mountain) {
        state.alt = Math.round((w.y || g(w.x, w.z)) + BASE_ALT);
        state.speed = 0;
      }
    }
    if (state.phase === "lift" && lift && mode === "lift") {
      state.time = Math.min(RIDE, state.time + dt);
      state.progress = state.time / RIDE;
      if (!lift.said && state.time > 1.4) { lift.said = true; if (talk.length) bus.emit("talk", { text: talk[save.data.rides % talk.length] }); }
      liftLight();
      if (state.time >= RIDE) arriveTop();
    }

    if (!state.hike && (state.phase === "run" || (state.phase === "finish" && mode === "chase"))) {
      const want = state.phase === "run" ? clamp((keys.l ? 1 : 0) - (keys.r ? 1 : 0) + actSteer + dragSteer - padNow.x, -1, 1) : 0, riding = state.phase === "run";
      // with Shift down, up and down press the nose and the tail, and stop tucking and braking
      const plain = !keys.shift, press = riding ? clamp((keys.q ? 1 : 0) - (keys.e ? 1 : 0) + (plain ? 0 : (keys.u ? 1 : 0) - (keys.d ? 1 : 0)) + actButter + padNow.butter, -1, 1) : 0;
      steer += (want - steer) * (1 - Math.exp(-dt * (Math.abs(want) > Math.abs(steer) ? 10 : 14)));
      if (state.line && !k.air && !k.slide && Math.abs(want) > 0.18) { state.line = ""; bus.emit("controls"); }
      // the top of a big one hangs a moment longer, so there is time to see it and to finish it
      slowed += ((riding && k.air && k.high > 2.2 && !calm() ? 0.92 : 1) - slowed) * (1 - Math.exp(-dt * 7));
      k.hot = riding && st.s.hot > 0;
      k.ride = rider().ride; k.poles = rider().poles;
      const airborne = k.air, grinding = k.slide, stunned = k.stun > 0, sprung = k.crouch;
      const runDt = dt * slowed;
      const takeOver = !!(want || press || keys.u || keys.d || keys.p || tapped || actBrake || actTuck || actGrab || padNow.jump || padNow.up || padNow.down);
      const wait = riding && partner.active ? partner.step(runDt, k, takeOver) : 0;
      ski.step(runDt - wait, steer, riding && (actBrake || plain && !!keys.d || padNow.down), riding && (actTuck || plain && !!keys.u || padNow.up), riding && (actGrab || !!keys.p || tapped || padNow.jump), press,
        { pick: GRAB_LIST[state.grabIndex], reach: riding && (mouse.reach || keys.g), line: riding && state.line });
      syncTricks();
      // up again after a fall: nothing pressed before it carries on turning you
      if (stunned && k.stun <= 0) { letGo(); steer = 0; }
      if (riding && k.air && !airborne) { if (k.nollie) audio.event("nollie"); else { sound("jump"); if (sprung > 0.2 || tapped) audio.event("pop"); } }
      if (airborne && !k.air && !k.slide && k.stun <= 0 && k.peak > 3.5) { stompAt = 0; stompBy = clamp(0.45 + (k.peak - 3.5) * 0.14, 0, 1); }
      if (riding && k.slide && !grinding) sound("grind");
      tapped = false;
      if (riding && dt > 0) { st.step(runDt - wait, k.air, k.v, k.sw && k.swT > 1 && !k.slide ? Math.min(1, Math.abs(k.lean)) : 0); splitTime(); goals(); }
      const sk = S.skier;
      sk.x = k.x; sk.y = k.y; sk.z = k.z; sk.a = k.a; sk.lean = k.lean; sk.v = wait ? 0 : k.v; sk.air = k.air; sk.high = k.high; sk.stun = k.stun; sk.slide = k.check; sk.steel = k.slide; sk.tuck = k.tuck; sk.give = k.give;      // snow flies in a speed check, never off steel
      sk.spin = k.spin; sk.twist = k.twist; sk.sw = k.sw; sk.grab = k.grab; sk.check = k.check;
      sk.flip = k.flip; sk.tip = k.tip; sk.crouch = k.crouch; sk.hold = k.hold; sk.hit = k.hit; sk.fallen = k.fallen; sk.brake = k.brake; sk.slash = k.slash; sk.hot = k.hot; sk.steer = steer; sk.load = k.load; sk.vy = k.vy;
      sk.slope = k.slope; for (const n of SHOWN) sk[n] = k[n];
      sk.pitch = k.air ? Math.atan2(-k.vy, Math.max(4, k.vh)) * 0.5 : Math.atan(-k.slope);
      if (dt > 0) {
        world.snow.line.put(k.z, k.x, Math.tan(clamp(k.a, -1.3, 1.3)), -k.lean, k.air ? 0 : 1);
        if (partner.active) {
          const p = partner.p;
          world.snow.line.partner?.put(p.z, p.x, Math.tan(clamp(p.a - p.drift, -1.3, 1.3)), -p.lean, p.air ? 0 : 1);
        }
      }
      if (state.phase === "run") {
        const z0 = RUNS[k.on || k.run].start.z;
        state.speed = Math.round(sk.v * 3.6); state.alt = Math.round(k.y + BASE_ALT); state.drop = Math.round(k.y0 - k.y);
        if (state.run !== "park") state.score = st.s.score;
        const c = state.combo; c.pot = st.s.pot; c.mult = st.s.mult; c.left = clamp(st.s.left / 4.2, 0, 1); state.flow = st.s.flow; state.hot = st.s.hot > 0;
        state.time = k.t; state.progress = clamp((k.z - z0) / (finishZ(k.run) - z0), 0, 1); state.air = k.air && k.high > 0.4;
        if (!k.air && !k.slide) state.surface = k.surface;
        state.sw = !!k.sw && k.stun <= 0; state.butter = k.butter;
        if (k.done) finishRun();
        else detectRun();
      }
    }

    S.partner = null;
    if (state.phase === "title") {
      rest = stand("title");
    }
    if (state.phase === "title" && opening) {
      const frame = opening(dt, calm());
      if (frame) S.partner = Object.assign(openingSkier, frame);
      else opening = null;
    } else if (partner.active && (state.phase === "top" || state.phase === "run") && !state.hike) {
      S.partner = partner.p;
    }
    // the camera
    if (cut) {
      cut.t += dt || 0.016;                               // a cut still finishes while the game is paused
      if (!cut.did && cut.t >= UP) { cut.did = true; cut.change(); }
      veil = cut.did ? 1 - (cut.t - UP) / DOWN : cut.t / UP;
      if (cut.t >= UP + DOWN) { cut = null; veil = 0; }
    }
    if (mode !== "walk") S.walk = null;
    if (mode === "walk" && walk && S.walk === walk.w) walk.aim(aim);
    else if (mode === "walk") Object.assign(aim, cam);
    else if (mode === "chase") {
      aimChase(dt, false);
      if (!mix && state.camera === "helmet" && state.phase === "run") aimHelmet(dt, !S.helmet);
    }
    else if (mode === "lift" && lift && state.phase === "lift") aimLift(dt);
    else if (mode === "lift") Object.assign(aim, cam);
    else {
      Object.assign(aim, rest);
      if (state.phase === "creator") S.skier.a = SQUARE.a + turntable + (rider().ride === "board" ? (rider().stance === "goofy" ? -1 : 1) * Math.PI / 2 : 0);
      else if (state.phase !== "title" && state.phase !== "loading" && !calm()) { aim.yaw += Math.sin(time * 0.17) * 0.006; aim.pitch += Math.sin(time * 0.13) * 0.003; }   // nobody stands perfectly still
    }
    if (mix) {
      mix.t += dt;
      if (mix.t >= mix.secs) { mix = null; Object.assign(cam, aim); } else blend(mix.from, aim, ease(mix.t / mix.secs), cam);
    } else Object.assign(cam, aim);
    if (state.phase === "lift") state.alt = Math.round(cam.y + BASE_ALT);

    // the light
    if (fixedHour !== null) hour = fixedHour;
    else if (veil > 0.97) hour = hourWant;
    else { let d = ((hourWant - hour) % 5 + 5) % 5; if (d > 4.6) d -= 5; hour = ((hour + clamp(d, -1, hourRate * dt)) % 5 + 5) % 5; }

    if (state.phase === "lift" || state.phase === "run") { hudClock += dt; if (hudClock >= 0.1) { hudClock = 0; bus.emit("hud"); } }

    S.phase = state.phase; S.gate = state.gate; S.day = day;
    S.calm = calm();
    const running = state.phase === "run";
    S.helmet = running && !state.hike && mode === "chase" && state.camera === "helmet" && !mix;
    S.lens = !running || state.lens;
    const work = clamp(0.42 * Math.abs(k.lean) + 0.38 * smooth(9, 27, k.v) + 0.6 * smooth(0.5, 4, k.high) + 0.55 * k.hit, 0, 1);
    effort += (work - effort) * (1 - Math.exp(-dt * (work > effort ? 1.1 : 0.42)));
    breath += dt * (1.83 + effort * 2.35);
    S.exhale = Math.max(0, Math.sin(breath)) ** 2 * (0.24 + 0.76 * effort);
    S.fog = S.helmet && S.lens && !S.calm ? S.exhale * (1 - 0.52 * smooth(6, 24, k.v)) : 0;
    audio.update({ phase: state.phase, breath: S.helmet && S.lens ? S.exhale : 0, inhale: S.helmet && S.lens ? Math.max(0, -Math.sin(breath)) ** 2 * (0.25 + effort) : 0, paused: state.paused, speed: running || state.phase === "lift" ? state.speed : 0,
      edge: running ? k.lean : 0, air: running && k.air, rail: running && k.slide, steel: running && k.slide, slideKind: running ? k.slideKind : "",
      // speed is in km/h here, as it always was, and v in metres a second. The nollie has its own cue at the take-off, so it is not sent twice
      v: running ? k.v : 0, high: running ? k.high : 0, hot: running && k.hot, hit: running ? k.hit : 0, tuck: running && k.tuck,
      ice: running ? k.ice : 0, powder: running ? k.powder : 0, butter: running ? k.butter : 0 });
    S.kit = rider(); world.snow.U.uBoard.value = state.phase !== "title" && S.kit.ride === "board" ? 1 : 0;
    look(cam);
    view.time = time - held; view.hold = false; view.still = false;
    view.hour = fixedHour ?? (state.lighting === "cycle" ? hour : state.lighting === "dusk" ? 3.82 : 3.3); view.veil = clamp(veil, 0, 1); view.free = state.phase === "lift" || mode === "lift" || mode === "walk";
    return view;
  }

  return {
    state, S, audio, tuning, skier: k, style: st.s, GOALS,
    on: bus.on,
    act(name, data = {}) { if (acts[name]) acts[name](data); else console.warn("The engine has no act called " + name); },
    tick,
    load(p) { state.loaded = clamp(p, 0, 1); bus.emit("load", { p: state.loaded }); },
    // open the game, by default on the title. Anything else is for looking at one state directly.
    begin({ phase = "title", run = "groomed", z = null, place = null, t = null, yaw = 0, inspect: focus = null, npc = null } = {}) {
      state.loaded = 1; bus.emit("load", { p: 1 });
      paintGate();
      if (phase === "creator") { showRider(); return; }
      if (phase === "title") {
        mode = "hold"; mix = cut = null; veil = 0;
        S.skier.show = false; rest = stand("title");
        if (fixedHour === null) hour = hourWant = 3.3;
        opening = openingPass(g, world.snow.line, () => bus.emit("reveal"));
        to("title");
        return;
      }
      day = save.data.rides > 0 ? (save.data.rides - 1) % 5 : 1;
      if (phase === "lodge" || phase === "patio") {
        state.readyPlay = true;
        enter(phase,true);
        const id = npc !== null ? "npc" + npc : focus;
        if (id && !["door","lift"].includes(id) && walk.spots.some(s => s.id === id)) { interact(id); mix = null; }
      }
      else if (phase === "base") { goBase(0); if (place && place !== "plaza") acts.place({ place }); }
      else if (phase === "lift") beginLift(t, yaw);
      else if (phase === "top" || phase === "gate") { arriveTop(); if (phase === "gate") acts.gate(); }
      else {
        const r = RUNS[run] ? run : "groomed", at = z === null ? null : { x: RUNS[r].centre(z), z, a: lead(r, z), v: 15 };
        state.phase = "top"; light(RIDE_HOUR[day] || 3.3);
        // Direct scene previews need the kit, without awarding any training stamps.
        if (r === "gate" && (phase === "run" || phase === "finish")) {
          state.gate = "open";
          save.rider("pack", "camera");
        }
        const end = finishZ(r) - (r === "park" ? 8 : 40);      // the course's last landing runs almost to its finish
        beginRun(r, phase === "finish" ? { x: RUNS[r].centre(end), z: end, a: 0, v: 12 } : at);
      }
      if (cut && !cut.did) { cut.did = true; cut.change(); cut.t = UP; }      // no need to fade in from a picture nobody saw
      if (phase === "lift") cut = null;
      hour = hourWant;
    },
    end() {
      offKit();
      mouse.destroy(); entry++; detach(); audio.destroy(); if (panel) panel.destroy();
      removeEventListener("keydown", guard, true); removeEventListener("keyup", guard, true);
      removeEventListener("keydown", kd); removeEventListener("keyup", ku); removeEventListener("blur", blur); removeEventListener("pointercancel", pc);
      if (typeof document !== "undefined") document.removeEventListener?.("visibilitychange", hide);
      if (canvas) { canvas.removeEventListener("pointerdown", pd); removeEventListener("pointermove", pm); removeEventListener("pointerup", pu); }
    }
  };
}
