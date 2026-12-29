// Freeze the turn: the run is held still and you are the camera. This is only the flying: where the camera goes, what it may
// not go through, and the way back. game.js decides when. It draws nothing and touches nothing in the page, so it can be checked on its own.
// Yaw 0 looks down the hill (+z), and then +x is the left of the screen.
import { clamp, lerp, smooth } from "./land.js";

const LOW = 0.7;               // never closer to the snow than this, in metres
const NEAR = 1.7;              // nor to the middle of the rider
const SOFT = 26, FAR = 40;     // going away gets slower from the first of these, and stops at the second
const GLIDE = 5, FAST = 16;    // metres a second
const STEEP = 1.45;            // how far up or down you can look

const wrap = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));
const ease = (t) => t * t * (3 - 2 * t);

// from: the camera as it stands on the screen now. rider: the middle of the rider, { x, y, z }.
export function createFree(groundAt, from, rider) {
  const cam = { ...from }, vel = { x: 0, y: 0, z: 0 };
  let turnX = 0, turnY = 0, back = null;

  const flat = () => Math.hypot(rider.x - cam.x, rider.z - cam.z);
  const yawTo = () => Math.atan2(rider.x - cam.x, rider.z - cam.z);
  const pitchTo = () => Math.atan2(rider.y - cam.y, flat());
  const stayOut = () => { const low = groundAt(cam.x, cam.z) + LOW; if (cam.y < low) cam.y = low; };
  // how much the camera keeps hold of the rider as it moves: fully while they are in the picture, not at all once you have
  // looked away, and not from straight above them, where a small step would spin the picture round
  function grip() {
    const cp = Math.cos(cam.pitch), bp = pitchTo(), dy = wrap(yawTo() - cam.yaw);
    const off = Math.acos(clamp(Math.sin(cam.pitch) * Math.sin(bp) + cp * Math.cos(bp) * Math.cos(dy), -1, 1));
    return (1 - smooth(0.6, 1.05, off)) * smooth(0.4, 1.4, flat());
  }

  function move(dt) {
    const yaw = yawTo(), pitch = pitchTo(), hold = grip();
    let dx = cam.x - rider.x, dy = cam.y - rider.y, dz = cam.z - rider.z, d = Math.hypot(dx, dy, dz) || 1;
    const out = (vel.x * dx + vel.y * dy + vel.z * dz) / d, slow = out > 0 ? out * smooth(SOFT, FAR, d) / d : 0;
    cam.x += (vel.x - dx * slow) * dt; cam.y += (vel.y - dy * slow) * dt; cam.z += (vel.z - dz * slow) * dt;
    dx = cam.x - rider.x; dy = cam.y - rider.y; dz = cam.z - rider.z; d = Math.hypot(dx, dy, dz) || 1;
    const keep = clamp(d, NEAR, FAR) / d;
    if (keep !== 1) { cam.x = rider.x + dx * keep; cam.y = rider.y + dy * keep; cam.z = rider.z + dz * keep; }
    stayOut();
    // the snow may have lifted the camera back up against the rider: step aside, level with where it is
    const beside = Math.sqrt(Math.max(0, NEAR * NEAR - (cam.y - rider.y) ** 2)), r = flat();
    if (r < beside) { const k = r > 0.01 ? beside / r : 0; cam.x = k ? rider.x + (cam.x - rider.x) * k : rider.x + beside; cam.z = rider.z + (cam.z - rider.z) * k; stayOut(); }
    cam.yaw += wrap(yawTo() - yaw) * hold; cam.pitch += (pitchTo() - pitch) * hold;
  }

  // the way back goes round the rider, not through them, and arrives exactly where the run left off
  function goBack(dt) {
    back.t += dt;
    if (back.t >= back.secs) { Object.assign(cam, back.to); return; }
    const e = ease(back.t / back.secs), a = back.a, b = back.b, turn = a.turn + wrap(b.turn - a.turn) * e, r = lerp(a.r, b.r, e);
    cam.x = rider.x - Math.sin(turn) * r; cam.z = rider.z - Math.cos(turn) * r; cam.y = lerp(back.from.y, back.to.y, e);
    cam.yaw = turn + a.aim + wrap(b.aim - a.aim) * e;
    for (const n of ["pitch", "fov", "roll"]) cam[n] = lerp(back.from[n], back.to[n], e);
    stayOut();
  }
  const seat = (c) => { const turn = Math.atan2(rider.x - c.x, rider.z - c.z); return { turn, r: Math.hypot(rider.x - c.x, rider.z - c.z), aim: wrap(c.yaw - turn) }; };

  return {
    cam,
    // the picture follows the finger: angles, already scaled to the size of the screen
    look(x, y) { if (!back) { turnX += x; turnY += y; } },
    // secs 0 is a straight cut
    leave(to, secs) { back = { to: { ...to }, from: { ...cam }, a: seat(cam), b: seat(to), t: 0, secs }; },
    // changed their mind on the way back
    stay() { back = null; vel.x = vel.y = vel.z = 0; },
    get home() { return !!back && back.t >= back.secs; },
    // want: x to the right, y up, z the way you are looking, each -1 to 1, and fast. Returns whether anything moved.
    step(dt, want, calm) {
      if (back) { goBack(dt); return true; }
      const sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw), sp = Math.sin(cam.pitch), cp = Math.cos(cam.pitch);
      const wx = -want.x * cy + want.z * sy * cp, wy = want.y + want.z * sp, wz = want.x * sy + want.z * cy * cp;
      const speed = (want.fast ? FAST : GLIDE) / Math.max(1, Math.hypot(wx, wy, wz)), e = calm ? 1 : 1 - Math.exp(-dt * 7);
      vel.x += (wx * speed - vel.x) * e; vel.y += (wy * speed - vel.y) * e; vel.z += (wz * speed - vel.z) * e;
      const going = !!(want.x || want.y || want.z) || Math.hypot(vel.x, vel.y, vel.z) > 0.02;
      if (!going) vel.x = vel.y = vel.z = 0;
      if (!(dt > 0) || (!going && !turnX && !turnY)) return false;
      if (going) move(dt);
      cam.yaw += turnX; cam.pitch += turnY; turnX = turnY = 0;
      cam.pitch = clamp(cam.pitch, -STEEP, STEEP);
      cam.roll *= Math.exp(-dt * 3);
      return true;
    }
  };
}
