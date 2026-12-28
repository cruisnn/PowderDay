// One thumb or two keys. A drag steers from wherever you first touched, and the
// centre follows your thumb, so changing direction always answers at once.
import { clamp } from './math.js';

const LEFT = ['ArrowLeft', 'KeyA'], RIGHT = ['ArrowRight', 'KeyD'], DOWN = ['ArrowDown', 'KeyS'], UP = ['ArrowUp', 'KeyW', 'Space'];
const REACH = 64;

export function controls(surface, { onStart, onRestart, onMute, onAny, live }) {
  const keys = new Set();
  let finger = null, ox = 0, oy = 0, steer = 0, slash = false, hop = false, hopUntil = 0, trailY = 0, trailT = 0;
  const has = list => list.some(k => keys.has(k));
  const jump = () => { hop = true; hopUntil = performance.now() + 160; };
  const clear = () => { keys.clear(); finger = null; steer = 0; slash = hop = false; };

  addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    onAny();
    if (e.code === 'KeyR') { if (!e.repeat) onRestart(); return; }
    if (e.code === 'KeyM') { if (!e.repeat) onMute(); return; }
    const button = e.target instanceof Element && e.target.closest('button');
    if (button && (e.code === 'Enter' || e.code === 'Space')) return;
    if (![...LEFT, ...RIGHT, ...DOWN, ...UP, 'Enter'].includes(e.code)) return;
    e.preventDefault();
    if (!live()) { if (!e.repeat) onStart(); if (!LEFT.includes(e.code) && !RIGHT.includes(e.code)) return; }
    if (UP.includes(e.code) && !e.repeat) jump();
    keys.add(e.code);
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', clear);

  surface.addEventListener('pointerdown', e => {
    onAny();
    if (!live()) { onStart(); }
    if (finger !== null) { jump(); return; }
    finger = e.pointerId; ox = e.clientX; oy = trailY = e.clientY; trailT = e.timeStamp;
    try { surface.setPointerCapture(finger); } catch { /* The pointer has already gone. */ }
  });
  surface.addEventListener('pointermove', e => {
    if (e.pointerId !== finger) return;
    const dx = e.clientX - ox;
    if (Math.abs(dx) > REACH) ox = e.clientX - Math.sign(dx) * REACH;
    steer = clamp((e.clientX - ox) / (REACH * .82), -1, 1);
    slash = e.clientY - oy > 74;
    if (e.clientY < oy) oy = e.clientY;
    // A quick flick upwards is a hop.
    if (e.timeStamp - trailT > 110) { trailY = e.clientY; trailT = e.timeStamp; }
    else if (trailY - e.clientY > 42) { jump(); trailY = e.clientY; }
  });
  const lift = e => { if (e.pointerId === finger) { finger = null; steer = 0; slash = false; } onAny(); };
  for (const name of ['pointerup', 'pointercancel']) surface.addEventListener(name, lift);
  surface.addEventListener('contextmenu', e => e.preventDefault());

  return {
    clear,
    read() {
      const keyed = +has(RIGHT) - +has(LEFT);
      const jump = hop;
      if (hop && performance.now() > hopUntil) hop = false; // Read once even after a long frame.
      return { steer: keyed || steer, slash: has(DOWN) || slash, jump };
    },
    used() { hop = false; }
  };
}
