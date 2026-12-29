import { DEFAULT_TUNING } from "./tuning.js";

const unit = x => Math.max(0, Math.min(1, x));
const inWindow = (then, now, ms) => now >= then && now - then <= ms / 1000 + 1e-12;

// Use a monotonic seconds clock for inputs. step() takes real frame time,
// including during a freeze. The caller advances physics by simDt only.
export function createFeel(tuning = {}) {
  const read = key => Number.isFinite(tuning[key]) ? tuning[key] : DEFAULT_TUNING[key].default;
  const pending = new Map();
  let groundedAt = -Infinity, remaining = 0, rate = 0, clock = 0, trauma = 0;

  function shake(calm = tuning.calm) {
    const strength = trauma ** 2 * read("shakeScale");
    if (calm || !strength) return { yaw: 0, pitch: 0, roll: 0, y: 0 };
    const wave = (a, b) => strength * (.65 * Math.sin(clock * a + b) + .35 * Math.sin(clock * b + a));
    return {
      yaw: .012 * wave(47, 83), pitch: .018 * wave(59, 101),
      roll: .014 * wave(41, 77), y: .045 * wave(67, 109)
    };
  }

  return {
    recordGrounded(isGrounded, nowSec) {
      if (isGrounded) groundedAt = nowSec;
    },
    canCoyoteJump(nowSec) {
      return inWindow(groundedAt, nowSec, read("coyoteMs"));
    },
    bufferAction(name, nowSec) {
      pending.set(name, nowSec);
    },
    consumeAction(name, nowSec) {
      const at = pending.get(name);
      pending.delete(name);
      return inWindow(at, nowSec, read("bufferMs"));
    },
    triggerHitstop(ms = read("hitstopMs"), scale = 0) {
      if (!(ms > 0)) return;
      remaining = Math.max(remaining, ms / 1000);
      rate = unit(scale);
    },
    addTrauma(amount) { trauma = unit(trauma + amount); },
    get trauma() { return trauma; },
    shake,
    step(dt) {
      clock += dt;
      trauma = Math.max(0, trauma - dt * 1.8);
      // Keep the unfrozen portion of the last frame, including at low FPS.
      const held = Math.min(dt, remaining);
      remaining -= held;
      if (remaining < 1e-12) remaining = 0;
      const simDt = dt - held + held * rate;
      return { simDt: simDt < 1e-12 ? 0 : simDt, frozen: held > 0 && simDt < 1e-12 };
    },
    createSpring
  };
}

// Exact unit-mass solution for a fixed target over one frame. Damping defaults
// to critical. reset() and step(target, dt) accept numbers or { x, y, z }.
export function createSpring(stiffness = 12, damping = 2 * Math.sqrt(stiffness)) {
  const half = damping / 2, delta = half * half - stiffness;
  const root = Math.sqrt(Math.abs(delta));
  const position = [0, 0, 0], velocity = [0, 0, 0];
  function reset(value = 0) {
    if (typeof value === "number") position.fill(value);
    else [position[0], position[1], position[2]] = [value.x, value.y, value.z];
    velocity.fill(0);
  }

  function step(target, dt) {
    const decay = Math.exp(-half * dt);
    let c = decay, s = dt * decay;
    if (delta < -1e-8) {
      c = decay * Math.cos(root * dt);
      s = decay * Math.sin(root * dt) / root;
    } else if (delta > 1e-8) {
      const slow = Math.exp((-half + root) * dt), fast = Math.exp((-half - root) * dt);
      c = (slow + fast) / 2;
      s = (slow - fast) / (2 * root);
    }
    function axis(i, goal) {
      const x = position[i] - goal, v = velocity[i];
      position[i] = goal + (c + half * s) * x + s * v;
      velocity[i] = (c - half * s) * v - stiffness * s * x;
      return position[i];
    }
    if (typeof target === "number") return axis(0, target);
    return { x: axis(0, target.x), y: axis(1, target.y), z: axis(2, target.z) };
  }
  return { reset, step };
}
