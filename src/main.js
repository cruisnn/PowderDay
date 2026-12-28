import * as THREE from 'three';
import { CHUTE, LENGTH, STEP, clamp, dailyGates, ease, grade, heading, mix, position } from './course.js';
import { ghostAt, newRun, start, step } from './run.js';
import { soundscape } from './audio.js';
import { panorama } from './panorama.js';
import { loadModels, mountain, treeViews } from './world.js';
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
const camera = new THREE.PerspectiveCamera(52, 1, .09, 182);
const renderer = new THREE.WebGLRenderer({ canvas: el('slope'), antialias: true, alpha: false });
const sky = panorama(scene);
const trail = tracks(scene), flakes = spray(scene);
function resize() {
  dirty = true;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
  renderer.setSize(innerWidth, innerHeight, false);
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
  r = newRun();
  last = 0;
  dirty = true;
  rival = null;
  follow = elapsed = 0;
  trail.clear();
  flakes.clear();
  audio.update(r);
  hud();
}
function clearInput() {
  keys.clear();
  document.querySelectorAll('.held').forEach(b => b.classList.remove('held'));
}
addEventListener('blur', clearInput);
document.addEventListener('visibilitychange', () => { last = 0; clearInput(); audio.background(document.hidden); });
// Browsers grant touch activation on release, and mouse activation on press.
for (const type of ['pointerdown', 'pointerup', 'touchend']) addEventListener(type, audio.unlock, { capture: true });
addEventListener('keydown', e => {
  audio.unlock();
  if (!loaded || e.repeat) return;
  if (e.code === 'KeyR') { reset(); return; }
  if (e.code === 'KeyM') { mute(); return; }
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
el('slope').onpointerdown = () => { if (loaded && r.phase === 'ready') begin(); };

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
      (r.grab > .2 ? '  ·  Method Grab' : '')) : r.ttl ? r.message : '');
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
const atlas = treeViews(renderer, models);
const runs = [false, true].map(alpine => {
  const group = new THREE.Group();
  scene.add(group);
  return { group, show: mountain(group, models, gates, alpine, atlas) };
});
loaded = true;
window.__POWDER_DEBUG__ = {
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

function draw() {
  const climbing = r.phase === 'hike', alpine = r.alpine || climbing;
  const s = climbing ? CHUTE * ease(0, 1, r.climb) : r.s;
  const x = r.x;
  for (const [i, world] of runs.entries()) {
    world.group.visible = i === +alpine;
    if (world.group.visible) world.show(s, x);
  }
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
  const slow = 1 - ease(0, 26, r.v);
  const portrait = camera.aspect < .86;
  const plaza = ease(1086, 1098, s);
  const distance = (portrait ? 6.25 : 5.91) + .43 * (1 - slow) + 6 * plaza;
  const a = heading(s), pitch = Math.atan(grade(s, alpine));
  // Swing across the plaza after the arch to include both buildings on narrow screens.
  const pan = portrait ? ease(1086, 1095, s) : 0;
  const side = follow * .97 + 4 * pan, finish = ease(1060, 1091, s);
  camera.position.fromArray(position(s, x, alpine));
  camera.position.x -= Math.sin(a) * distance + Math.cos(a) * side;
  camera.position.z += Math.cos(a) * distance - Math.sin(a) * side;
  camera.position.y += 2.34 + distance * Math.tan(pitch) + r.height * .58 + .595 * finish + plaza;
  camera.rotation.set(-pitch - .133 - finish * .023 + .049 * plaza, -a - follow * .126 - finish * .085 - pan * .23, -.043 * follow, 'YXZ');
  camera.fov = (portrait ? 61 : 52) + 7.5 * (1 - slow) + 4 * plaza + 19 * pan;
  camera.updateProjectionMatrix();
  sky(camera.aspect, s, x * .13, follow);
  renderer.render(scene, camera);
}

// Bound the GPU queue on slow devices. Input, the clock and audio keep updating
// even if the previous mountain view is still being rasterized.
const gl = renderer.getContext();
let fence;
function frame(now) {
  const dt = last ? clamp((now - last) / 1000, 0, 1) : 0;
  last = now;
  if (dirty || r.phase !== 'ready' && (r.phase !== 'finish' || r.v > .005)) {
    advance(dt);
    audio.update(r);
    hud();
    dirty = true;
    if (!fence || gl.clientWaitSync(fence, 0, 0) !== gl.TIMEOUT_EXPIRED) {
      if (fence) gl.deleteSync(fence);
      draw();
      fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      dirty = false;
    }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
