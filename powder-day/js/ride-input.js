import { GRABS, TWEAKS } from "./names.js";

// Manual keeps the original direction + press combinations. A selection
// overrides only the hand pose, leaving steering, spins and flips independent.
const skiGrabs = [null, ...[false, true].flatMap(alt =>
  Object.keys(GRABS.ski).map(hold => ({ hold, alt })))];
export const GRAB_LIST = [...skiGrabs, {hold:"weddle",alt:false}, {hold:"tailfish",alt:false}];
export const grabsFor = ride => ride === "board" ? GRAB_LIST : skiGrabs;
export function grabLabel(index, ride) {
  const pick = grabsFor(ride)[index];
  return pick ? (pick.alt ? TWEAKS : GRABS)[ride === "board" ? "board" : "ski"][pick.hold] : "Manual";
}

export function rideMouse(canvas, { riding, frozen, freeze, cycle, cycleMove, pop, steer }) {
  let left = null, right = false, wheel = 0, last = 0, special = false;
  function clear() {
    if (left) steer(0);
    left = null; right = false; wheel = last = 0;
  }
  // Mouse events report the second button in a chord. Pointerdown only
  // reports the first. Leave touch steering with the original pad handler.
  const down = e => {
    if (e.ctrlKey || e.altKey || e.metaKey || e.button > 2 || (!riding() && !frozen())) return;
    if (e.button === 1) { e.preventDefault(); freeze(); return; }
    if (!riding()) return;
    e.preventDefault();
    if (e.button === 2) right = true;
    if (e.button === 0) left = { x: e.clientX, y: e.clientY, drag: false };
  };
  const move = e => {
    if (!left && !right) return;
    if (!riding()) { clear(); return; }
    if (!(e.buttons & 2)) right = false;
    if (!left) return;
    if (!(e.buttons & 1)) { left = null; steer(0); return; }
    if (Math.hypot(e.clientX - left.x, e.clientY - left.y) > 6) left.drag = true;
    if (left.drag) steer(e.clientX - left.x);
  };
  const up = e => {
    if (e.button === 2) right = false;
    if (e.button !== 0 || !left) return;
    if (!left.drag && riding() && e.target === canvas) pop();
    left = null; steer(0);
  };
  const menu = e => { if (riding() || frozen()) e.preventDefault(); };
  const aux = e => { if (e.button === 1) menu(e); };
  const scroll = e => {
    // Shift-wheel is reported as a horizontal wheel on some browsers.
    const moves = !!e.shiftKey && !!cycleMove;
    const amount = moves ? e.deltaY || e.deltaX : e.deltaY;
    if (!riding() || e.ctrlKey || e.metaKey || e.altKey || !amount || (!moves && Math.abs(e.deltaX) > Math.abs(e.deltaY))) return;
    e.preventDefault();
    const delta = amount * (e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? 96 : 1);
    if (e.timeStamp - last > 160 || wheel * delta < 0 || moves !== special) wheel = 0;
    special = moves;
    last = e.timeStamp;
    wheel += delta;
    if (Math.abs(wheel) >= 44) { (moves ? cycleMove : cycle)(Math.sign(wheel)); wheel = 0; }
  };
  const pickerWheel = e => { if (e.target?.closest?.(".ride-grab, .ride-tricks")) scroll(e); };
  const hooks = [["mousedown", down], ["wheel", scroll], ["contextmenu", menu], ["auxclick", aux]];
  if (canvas) {
    for (const [type, fn] of hooks) canvas.addEventListener(type, fn, { passive: false });
    addEventListener("wheel", pickerWheel, { passive: false });
    addEventListener("mousemove", move);
    addEventListener("mouseup", up);
  }
  return {
    get reach() { return right; },
    clear,
    destroy() {
      if (!canvas) return;
      for (const [type, fn] of hooks) canvas.removeEventListener(type, fn);
      removeEventListener("wheel", pickerWheel);
      removeEventListener("mousemove", move);
      removeEventListener("mouseup", up);
    }
  };
}

// The approach sets the available rate. Pitch and yaw use the same preparation.
export function takeoffRates(tuck, steer) {
  return !tuck ? slow : Math.abs(steer) < .55 ? tucked : wound;
}
const slow = { yaw: 5.6, pitch: 8.6 };
const tucked = { yaw: 7.9, pitch: 10 };
const wound = { yaw: 11.8, pitch: 12.5 };
