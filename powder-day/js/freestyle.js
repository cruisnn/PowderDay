import { moveFor } from "./moves.js";
import { clamp, smooth } from "./land.js";

const PI = Math.PI;

// Accelerate into a steady rotation, then unwind at the same rate.
// One shared phase keeps the heading and all three cork dips in step.
function turn(t) {
  const ramp = .16;
  if (t < ramp) return t*t / (2*ramp*(1-ramp));
  if (t > 1-ramp) return 1 - (1-t)**2 / (2*ramp*(1-ramp));
  return (t - .5*ramp) / (1-ramp);
}

// An armed move is a request for the next suitable feature. An active move
// describes one flight. Neither changes where the skier meets the snow.
export function freestyle(k) {
  let queued, queuedInAir, active, loading;
  function cancel() {
    queued = active = null;
    loading = 0;
    k.armed = k.move = k.axis = "";
    k.styleLoad = k.axisTilt = k.moveT = 0;
  }
  function reset() {
    k.styleLand = 0;
    cancel();
  }
  reset();

  function request(id) {
    if (k.stun > 0 || k.done) return;
    if (active || queued) { cancel(); return; }
    const m = moveFor(k.ride, id, k.poles);
    if (m.id !== id) return;
    queued = m;
    queuedInAir = k.air;
    k.armed = id;
  }
  function ground(dt, nearLip) {
    k.styleLand = Math.max(0, k.styleLand - dt / .45);
    if (!queued) return;
    k.styleLoad = Math.max(k.crouch, nearLip);
    k.move = k.styleLoad ? queued.id : "";
  }
  function beginAir(seconds, steer, out) {
    if (!queued) return;
    const move = queued;
    const remaining = seconds - k.airT;
    const full = 2 * PI;
    const dir = Math.sign(Math.abs(k.spin) > .45 ? k.spin : Math.abs(steer) > .25 ? steer : k.spin || 1);
    let end = move.half ? dir * move.half * PI : Math.round(k.spin / PI) * PI;
    if (move.half && dir * k.spin > dir * end) end += dir * full * Math.ceil((dir * (k.spin - end)) / full);
    const progress = Math.abs(k.flip) / full;
    const turns = Math.floor(progress) + (progress % 1 > .24 ? 1 : 0);
    if (move.flip * k.flip < -1.5) { cancel(); return; }
    const pitchEnd = move.flip ? move.flip * full : Math.sign(k.flip) * turns * full;
    const need = Math.max(.28, Math.abs(end - k.spin) / PI * .195, Math.abs(pitchEnd - k.flip) / full * .42);
    if (remaining < need) {
      if (out || queuedInAir) cancel();
      return;
    }
    active = { move, start: k.airT, duration: remaining, yaw: k.spin, pitch: k.flip, dir, end, pitchEnd };
    k.move = move.id; k.armed = ""; k.axis = move.axis; k.styleLoad = 0;
    queued = null;
  }
  function air(total, steer, out) {
    if (queued) beginAir(total, steer, out);
    if (!active) return null;
    const a = active, m = a.move;
    const u = k.moveT = clamp((k.airT - a.start) / a.duration, 0, 1);
    const phase = turn(clamp(u / .94, 0, 1));
    const inversion = turn(clamp((u - m.start) / (m.end - m.start), 0, 1));
    k.spin = a.yaw + (a.end - a.yaw) * phase;
    k.flip = a.pitch + (a.pitchEnd - a.pitch) * inversion;
    // Keep the spin axis stable between takeoff and spotting. A large,
    // drifting roll made the flip counteract the yaw halfway through.
    const bank = smooth(0, .22, u) * (1 - smooth(.69, .94, u));
    k.axisTilt = a.dir * m.bank * bank;
    return m;
  }
  function landed(fell) {
    if (fell) { reset(); return; }
    if (active && k.moveT >= .9) {
      k.styleLand = 1;
    }
    if (active || (queued && queuedInAir)) cancel();
    k.axis = ""; k.axisTilt = k.styleLoad = 0;
    k.move = "";
  }
  return { reset, request, ground, air, landed,
    get pending() { return !!queued; },
    get completed() { return active && k.moveT >= .9 ? active.move.id : ""; }
  };
}
