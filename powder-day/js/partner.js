// An independent skier on the glade line. The partner has a separate
// clock, momentum and edges. Only the partner chooses to wait or give way.
import { clamp, smooth } from "./land.js";
import { RUNS, GATE_Z } from "./course.js";
import { createSkier } from "./ski.js";

const centre = RUNS.gate.centre;
const yaw = z => Math.atan((centre(z + 2) - centre(z - 2)) / 4);
const track = z => (2.25 * Math.sin((z - 97) / 15) + .6 * Math.cos(z / 8)) * smooth(105, 136, z);
const LEAD = 2.27;
const WAIT = 1.19;

export function createPartner(groundAt, say = () => {}) {
  const ski = createSkier({ groundAt }), p = ski.k;
  let time, waiting, intro, avoid, cooldown, contact, active = false, passing, braking, lastTurn;
  const reset = (at = null) => {
    const z = at ? at.z + 8 : GATE_Z - 4;
    ski.begin("gate", { x: centre(z) + track(z), z, v: at ? at.v : 2.8, a: yaw(z) });
    Object.assign(p, { show: true, pivotAtGate: 0, ride: "ski", wave: 0, glance: 0, steer: 0, steel: false, pitch: 0 });
    active = true;
    waiting = !at;
    time = contact = 0;
    cooldown = at ? 5 : 9;
    avoid = -1;
    passing = braking = false;
    lastTurn = 0;
    intro = !at;
    if (waiting) {
      p.pivotAtGate = 1.58;
      p.v = 0;
      p.slope = 0;
      p.glance = 1;
    }
  };
  function reaction(text) {
    if (cooldown > 0) return;
    say(text);
    cooldown = 12;
  }
  function trick(e, player) {
    if (!active || Math.abs(p.z - player.z) > 26 || e.fell || e.clean === false) return;
    if (e.kind === "air" && (e.high > 2 || e.grab || e.flip || Math.abs(e.half) > 1)) reaction("That was sick!");
    if (e.kind === "butter" && e.half) reaction("Nice press!");
  }
  // Never move the player onto a prescribed line. When shoulders really
  // meet at snow level, the partner yields and each loses a little speed.
  function touch(player) {
    const dx = p.x - player.x, dz = p.z - player.z, d = Math.hypot(dx, dz);
    if (d >= 1.04 || p.air || player.air || Math.abs(player.y - p.y) > 1.1) return;
    const side = Math.sign(dx) || avoid;
    p.x += side * (Math.sqrt(1.04 ** 2 - dz ** 2) - Math.abs(dx));
    p.y = groundAt(p.x, p.z);
    avoid = side;
    if (time < contact) return;
    contact = time + 1;
    p.v *= .8;
    player.v *= .94;
    p.wobble = .5;
    player.wobble = Math.max(player.wobble, .32);
  }
  function step(dt, player, skip = false) {
    if (!active || dt <= 0) return 0;
    const prev = time;
    time += dt;
    cooldown -= dt;
    // The player's timer starts on their own drop. Movement skips the
    // little gate exchange, also on a repeat lap.
    if (intro && prev === 0) say("Let's go. I'll drop first.");
    const hold = intro && !skip ? Math.min(dt, Math.max(0, LEAD - prev)) : 0;
    if (skip || time >= LEAD) intro = false;
    if (waiting) {
      p.wave = Math.sin(Math.PI * smooth(.47, WAIT, time));
      if (!skip && time < WAIT) return hold;
      waiting = false;
      p.v = 3.7;
    }
    const dz = p.z - player.z, distance = Math.abs(dz);
    if (!passing && dz < -2) passing = true;
    else if (passing && dz > 3) passing = false;
    const aim = passing ? -7 : 9 + 3 * Math.sin(p.z / 47);
    const desired = Math.max(0, player.v + clamp((aim - dz) * .54, -12, 5));
    braking = !p.air && (dz > 28 || p.v > desired + (braking ? .1 : 1.35));
    // Once the chute opens, stand up to let a tucked rider go by.
    const yielding = player.tuck && !passing && distance < 9 && p.z > 250;
    const tuck = !yielding && !braking && !p.air && p.v < desired - 1 && p.z > 110;
    const look = clamp(p.v * .53, 5.2, 13);
    const z = p.z + look, gap = player.x - centre(player.z);
    if (distance > 9) avoid = Math.sign(track(z) - gap) || avoid;
    const space = (1 - smooth(3, 10, distance)) * (1 - smooth(3, 6, Math.abs(gap)));
    // Leave space for a rider cutting past. At speed a long airborne
    // traverse can use a metre of the gap before either ski can turn.
    const margin = 3 + smooth(14, 22, p.v);
    const side = track(z) * (1 - space) + clamp(gap + avoid * margin, -4.6, 4.6) * space;
    // Follow the gate centre through both posts before giving the rider room.
    const offset = smooth(GATE_Z + 2, GATE_Z + 17, p.z) * side;
    const heading = Math.atan2(centre(z) + offset - p.x, look);
    ski.step(dt, 0, braking, tuck, false, 0, { heading });
    p.pivotAtGate = intro && p.z < 101 ? 1.58 * (1 - smooth(WAIT, WAIT + .55, time)) : 0;
    // Pose inputs separate from the physics fields.
    p.steer = clamp((heading - yaw(z)) * 2.8, -1, 1);
    p.pitch = p.air ? Math.atan2(-p.vy, Math.max(4, p.vh)) * .5 : Math.atan(-p.slope);
    p.steel = p.slide;
    p.wave = 0;
    const check = distance < 22 && (braking || Math.sin(time * 1.23) > .78 || cooldown > 10);
    p.glance = !p.air && check ? Math.sign(gap - (p.x - centre(p.z))) * .84 : 0;
    if (!hold) touch(player);
    const lean = Math.abs(player.lean);
    if (lean > .41 && player.v > 11) lastTurn = Math.sign(player.lean);
    if (lastTurn && lean < .17) {
      if (distance < 24 && !player.air && !player.stun && player.v > 11) reaction("Nice turn!");
      lastTurn = 0;
    }
    return hold;
  }
  return { p, reset, step, trick, obstacles: ski.obstacles,
    stop() { active = false; }, get active() { return active; } };
}
