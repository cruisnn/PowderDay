import { moveFor, knuckleMove } from "./moves.js";
import { clamp, smooth } from "./land.js";

const PI = Math.PI;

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
    k.stylePress = k.styleLand = 0;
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
  function ground(dt, nearLip, onKnuckle = 0) {
    k.styleLand = Math.max(0, k.styleLand - dt / .45);
    if (!k.styleLand) k.stylePress = 0;
    if (!queued) return false;
    if (knuckleMove(queued)) {
      k.styleLoad = onKnuckle;
      k.stylePress = queued.hold ? 1 : 0;
      k.move = k.styleLoad ? queued.id : "";
      return onKnuckle > .72;
    }
    k.styleLoad = Math.max(k.crouch, nearLip);
    k.stylePress = queued.hold ? (queued.id === "layback-360" ? -1 : 1) : 0;
    k.move = k.styleLoad ? queued.id : "";
    return false;
  }
  function beginAir(seconds, steer, out) {
    if (!queued) return;
    const move = queued;
    if (knuckleMove(move) && !out?.knuckle && !k.knuckle) {
      if (queuedInAir) cancel();
      return;
    }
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
    const rotate = smooth(0, .94, u);
    k.spin = a.yaw + (a.end - a.yaw) * rotate;
    k.flip = a.pitch + (a.pitchEnd - a.pitch) * smooth(.025, .92, u);
    const tilt = m.axis === "cork" ? 1.18 : m.axis === "misty" ? -.64 : m.axis === "rodeo" ? .76 : m.axis === "flatspin" ? .92 : 0;
    k.axisTilt = a.dir * tilt * Math.sin(Math.PI * rotate);
    if (m.axis === "flatspin") k.flip += a.dir * 0.55 * Math.sin(Math.PI * rotate);
    return m;
  }
  function landed(fell) {
    if (fell) { reset(); return; }
    if (active && k.moveT >= .9) {
      k.styleLand = 1;
      k.stylePress = active.move.hold ? (active.move.id === "layback-360" ? 1 : -1) : 0;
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
