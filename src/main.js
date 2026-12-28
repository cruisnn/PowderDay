import * as THREE from 'three';
import { CHUTE, LENGTH, STEP, clamp, dailyGates, ease, mix } from './course.js';
import { ghostAt, newRun, start, step } from './run.js';
import { soundscape } from './audio.js';
import { chase } from './camera.js';
import { atmosphere } from './atmosphere.js';
import { post } from './post.js';
import { loadModels, mountain } from './world.js';
import { athlete } from './skier.js';
import { tracks, spray } from './snow.js';

const el = id => document.getElementById(id);
const audio = soundscape(), keys = new Set();
const day = new Date().toISOString().slice(0, 10), gates = dailyGates(day);
const key = 'powder-ghost-' + day;
let record = null;
try { record = JSON.parse(localStorage.getItem(key)); } catch { /* Storage is optional. */ }
let r = newRun(), loaded = false, last = 0, elapsed = 0, follow = 0, rival = null, dirty = true;
const scene = new THREE.Scene();
const mobile = matchMedia('(pointer:coarse), (max-width:820px)').matches;
const camera = new THREE.PerspectiveCamera(52, 1, .19, 11000);
const renderer = new THREE.WebGLRenderer({ canvas: el('slope'), antialias: false, alpha: false });
const light = atmosphere(scene, renderer, mobile), picture = post(renderer, mobile);
renderer.info.autoReset = false;

// Sustained GPU stalls reduce the moving view only. Keep the start, finish
// and photo views at full resolution, even on a software rasterizer.
let expensive = 0, compact = false;
function resize() {
  dirty = true;
  renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 1.25) * (compact ? .75 : 1));
  renderer.setSize(innerWidth, innerHeight, false);
  picture.resize(renderer.domElement.width, renderer.domElement.height, compact);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
resize();
addEventListener('resize', resize);
const input = () => ({
  steer: +(keys.has('ArrowRight') || keys.has('KeyD')) - +(keys.has('ArrowLeft') || keys.has('KeyA')),
  tuck: keys.has('ArrowUp') || keys.has('KeyW'), brake: keys.has('ArrowDown') || keys.has('KeyS'),
  jump: keys.has('Space'), grab: keys.has('KeyG')
});
function begin(hike = false) {
  start(r, hike);
  last = 0;
  dirty = true;
  hud();
}
function reset() {
  clearInput();
  const paused = view.frozen;
  view.reset();
  if (paused) freezeUI();
  r = newRun();
  sinceDraw = last = 0;
  dirty = true;
  rival = null;
  follow = elapsed = 0;
  trail.clear();
  flakes.clear();
  document.body.dataset.phase = 'ready';
}
function clearInput() {
  keys.clear();
  document.querySelectorAll('.held').forEach(b => b.classList.remove('held'));
}
addEventListener('blur', clearInput);
document.addEventListener('visibilitychange', () => { last = 0; clearInput(); audio.background(document.hidden || view?.frozen); });
// Browsers grant touch activation on release, and mouse activation on press.
for (const type of ['pointerdown', 'pointerup', 'touchend']) addEventListener(type, () => { if (!view?.frozen) audio.unlock(); }, { capture: true });
addEventListener('keydown', e => {
  if (!loaded || e.repeat) return;
  if (e.code === 'KeyF') { toggleFreeze(); return; }
  if (e.code === 'KeyR') { reset(); return; }
  if (!view.frozen) audio.unlock();
  if (e.code === 'KeyM') { mute(); return; }
  if (view.frozen) return;
  if (!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyS','KeyA','KeyD','Space','KeyG','Enter'].includes(e.code)) return;
  if (e.target.tagName === 'BUTTON' && (e.code === 'Enter' || e.code === 'Space')) return;
  e.preventDefault();
  if (r.phase === 'ready' || r.phase === 'hike') {
    begin();
    if (e.code === 'Space') return;
  }
  keys.add(e.code);
});
addEventListener('keyup', e => keys.delete(e.code));
for (const b of document.querySelectorAll('[data-key]')) {
  b.onpointerdown = e => {
    b.setPointerCapture(e.pointerId);
    b.classList.add('held');
    keys.add(b.dataset.key);
  };
  b.onlostpointercapture = () => { keys.delete(b.dataset.key); b.classList.remove('held'); };
}
function mute() {
  audio.toggle();
  el('sound').setAttribute('aria-pressed', String(audio.state.muted));
  el('sound').setAttribute('aria-label', audio.state.muted ? 'Enable audio' : 'Mute audio');
}
for (const b of document.querySelectorAll('button')) b.addEventListener('click', () => b.blur());
el('sound').onclick = mute;
el('restart').onclick = el('again').onclick = () => { if (loaded) reset(); };
el('hike').onclick = () => begin(true);
el('go').onclick = el('skip').onclick = () => begin();
let view, drag;
function freezeUI() {
  const paused = view.frozen;
  document.body.toggleAttribute('data-frozen', paused);
  el('freeze').setAttribute('aria-pressed', String(paused));
  el('freeze').setAttribute('aria-label', paused ? 'Resume run' : 'Freeze the turn');
  audio.background(document.hidden || paused);
  drag = null;
}
function toggleFreeze() {
  if (!loaded || r.phase !== 'run') return;
  view.toggle();
  last = 0;
  freezeUI();
}
el('freeze').onclick = el('resume').onclick = toggleFreeze;
el('slope').onpointerdown = e => {
  if (!loaded) return;
  if (view.frozen) {
    el('slope').setPointerCapture(e.pointerId);
    drag = e;
  } else if (r.phase === 'ready') begin();
};
el('slope').onpointermove = e => {
  if (!drag || drag.pointerId !== e.pointerId) return;
  view.drag(e.clientX-drag.clientX,e.clientY-drag.clientY);
  drag = e;
  dirty = true;
};
el('slope').onlostpointercapture = () => { drag = null; };

function clock(t) {
  const centis = Math.floor(t * 100);
  const two = i => String(i).padStart(2, '0');
  return two(Math.floor(centis / 6000)) + ':' + two(Math.floor(centis / 100) % 60) + '.' + two(centis % 100);
}
function write(id, value) {
  if (el(id).textContent !== value) el(id).textContent = value;
}
function hud() {
  const { s, phase, route } = r;
  const alpine = r.alpine && s < 136;
  if (document.body.dataset.phase !== phase) document.body.dataset.phase = phase;
  write('time', clock(r.time));
  write('speed', String(Math.round(3.6 * r.v)));
  write('stage', phase === 'hike' ? 'Bootpack' : alpine ? 'Alpine chute' : s < 360 ? '01  /  Ridgeline' :
    s < 720 ? '02  /  ' + (route === 'Slalom' ? 'Daily slalom' : 'Terrain park') : '03  /  Birch run');
  write('distance', phase === 'hike' ? '+' + Math.floor(18 * r.climb) + ' m' : Math.max(0, Math.ceil(LENGTH - s)).toLocaleString('en-US') + ' m');
  el('fill').style.width = (phase === 'hike' ? r.climb : clamp(s / LENGTH, 0, 1)) * 100 + '%';
  el('hike').style.display = alpine ? 'none' : '';
  el('split').style.display = s > 253 && s < 360 ? 'flex' : '';
  const delta = r.split === null ? '' : '  ·  ' + (r.comparingPB ? 'PB ' : 'Pace ') +
    (r.split > 0 ? '+' : '') + r.split.toFixed(2) + 's';
  write('delta', route === 'Slalom' ? r.gates + '/8 gates' + delta : route ? r.score + ' pts' : '');
  write('notice', phase !== 'run' ? '' : r.rail ? 'Rail Grind' : r.air ? (Math.round(Math.abs(r.spin)) + '°' +
      (r.grab > .2 ? '  ·  Method Grab' : '')) : r.ttl ? r.message : r.chain && r.boost > .1 ? `Linked turns  ×${r.chain+1}` : '');
  if (phase === 'finish') {
    write('total', clock(r.time));
    write('summary', route === 'Slalom' ? 'Daily Slalom  ·  ' + r.gates + '/8 gates' + delta : 'Terrain Park  ·  ' + r.score + ' pts');
  }
}

function event(type) {
  if (type === 'gate') r.comparingPB = Boolean(record);
  audio.event(type);
  if (type === 'finish' && r.route === 'Slalom' && r.gates === 8 && (!record || r.time < record.at(-1)[0])) {
    record = r.samples;
    try { localStorage.setItem(key, JSON.stringify(record)); } catch { /* Retain the session best. */ }
  }
}

const models = await loadModels();
const player = athlete(scene, models.skier), ghost = athlete(scene, models.skier, true);
const world = mountain(scene,renderer,models,gates,mobile);
const trail = tracks(scene,world.height), flakes = spray(scene);
view = chase(camera,world.height);
let frames = 0;
window.__POWDER_DEBUG__ = {
  get frozen() { return view.frozen; }, get angle() { return view.angle; },
  get frames() { return frames; },
  get settled() { return !dirty && !fence; },
  get clearance() { return camera.position.y - world.height(camera.position.x,camera.position.z,r.alpine); },
  get render() { return { frames, trees: world.trees, ...renderer.info.render, ...renderer.info.memory,
    programs: renderer.info.programs.length, gl: renderer.getContext().getError() }; },
  audio: audio.state, models: Object.keys(models), gates, day,
  get run() { return r; }, get ghost() { return rival; }, get personalBest() { return record?.at(-1)[0]; },
  get tracks() { return trail.size(); }, get spray() { return flakes.size(); }
};

// Playback and live frames share the same fixed-rate input and snow simulation.
function advance(dt) {
  elapsed += dt;
  const controls = input();
  while (elapsed >= STEP) {
    step(r, controls, STEP, gates, record, event);
    if (r.phase === 'run' || r.phase === 'finish') {
      trail.add(r);
      flakes.step(r, STEP);
    }
    follow = mix(follow, r.edge, 1 - Math.exp(-5 * STEP));
    elapsed -= STEP;
  }
}

function draw(dt) {
  const climbing = r.phase === 'hike', alpine = r.alpine || climbing;
  const s = climbing ? CHUTE * ease(0, 1, r.climb) : r.s;
  const x = r.x;
  const reduce = expensive >= 3 && !view.frozen && (r.phase === 'run' || climbing);
  if (compact !== reduce) {
    compact = reduce;
    resize();
  }
  world.show(s,x,alpine,compact);
  player.pose(s, x, r, r.edge, climbing);
  ghost.hide();
  rival = null;
  if (s >= 360 && s < 721 && r.route === 'Slalom') {
    const past = record ? r.time : r.time - r.referenceOffset;
    rival = ghostAt(gates, record, past);
    if (rival.s > s - 2 && rival.s < 747 && (Math.abs(x - rival.x) > 1.1 || rival.s > s + 3)) {
      rival.visible = true;
      const next = ghostAt(gates, record, past + .09);
      ghost.pose(rival.s, rival.x, r, clamp((next.x - rival.x) / 1.1, -1, 1));
    }
  }
  flakes.update(renderer.domElement.height);
  light(view.frame(s,r,follow,dt));
  renderer.info.reset();
  picture.render(scene,camera);
  frames++;
}

// Bound the GPU queue on slow devices. Input, the clock and audio keep updating
// even if the previous mountain view is still being rasterized.
const gl = renderer.getContext();
let fence, submitted;
let sinceDraw = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (document.hidden) return;
  const dt = last ? clamp((now - last) / 1000, 0, 2.5) : 0;
  last = now;
  if (!view.frozen && (dirty || r.phase !== 'ready' && (r.phase !== 'finish' || r.v > .005))) {
    advance(dt);
    sinceDraw += dt;
    audio.update(r);
    if (loaded) hud();
    dirty = true;
  }
  if (fence && gl.clientWaitSync(fence, 0, 0) !== gl.TIMEOUT_EXPIRED) {
    const latency = now-submitted;
    if (!loaded) {
      // Only offer the start gesture when the summit is actually on screen.
      loaded = true;
      if (latency > 550) expensive = 3;
      hud();
    } else if (!compact && r.phase === 'run') {
      expensive = clamp(expensive + (latency > 85 ? 1 : -1),0,3);
    } else if (compact && latency < 34) expensive = 0;
    gl.deleteSync(fence);
    fence = null;
  }
  if (dirty && !fence) {
    draw(sinceDraw);
    sinceDraw = 0;
    submitted = now;
    fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    dirty = false;
  }
}
requestAnimationFrame(frame);
