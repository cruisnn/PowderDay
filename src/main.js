import * as THREE from 'three';
import { soundscape } from './audio.js';
import { pacer } from './pace.js';
import { chase } from './camera.js';
import { controls } from './controls.js';
import { forest } from './forest.js';
import { life } from './life.js';
import { light, noiseTexture, setMood } from './light.js';
import { clamp, random } from './math.js';
import { FINISH, ZONES, centre as middle, drop as fall } from './mountain.js';
import { STEP, drop, newRide, step } from './ride.js';
import { shadows } from './shadow.js';
import { skier } from './skier.js';
import { sky } from './sky.js';
import { flurry, spray } from './spray.js';
import { surface, terrain } from './terrain.js';
import { trail } from './trail.js';
import { village } from './village.js';

const el = id => document.getElementById(id);
const canvas = el('slope'), body = document.body;
const audio = soundscape();
let r = newRide(), clock = 0, owed = 0, last = 0, loaded = false, sharp = 1, frames = 0, spent = 0;
const pace = pacer();

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false }); }
catch (e) { body.dataset.phase = 'sorry'; throw e; }
renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // Colour is finished in the shaders.
renderer.info.autoReset = false;
light.uNoise.value = noiseTexture(random);
const scene = new THREE.Scene(), forestShadows = new THREE.Scene(), figureShadows = new THREE.Scene();
for (const s of [scene, forestShadows, figureShadows]) s.matrixWorldAutoUpdate = true;
const camera = new THREE.PerspectiveCamera(56, 1, .3, 12000);
const hill = terrain(scene), wood = forest(scene, forestShadows), far = sky(scene), home = village(scene, forestShadows);
const figure = skier(scene, figureShadows), tracks = trail(scene), snow = spray(scene), flakes = flurry(scene), friends = life(scene);
const shade = shadows(renderer, wood, forestShadows, figureShadows), view = chase(camera);

function resize() {
  const { innerWidth: w, innerHeight: h } = window, most = Math.sqrt(3.4e6 / (w * h));
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2, Math.max(1, most)) * sharp);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

let hintTimer = 0;
function phase(name) { if (body.dataset.phase !== name) body.dataset.phase = name; }
function say(id, text, seconds) {
  const node = el(id);
  node.textContent = text;
  node.classList.remove('show');
  void node.offsetWidth;
  node.classList.add('show');
  clearTimeout(node.timer);
  node.timer = setTimeout(() => node.classList.remove('show'), seconds * 1000);
}

function event(name, value) {
  audio.event(name, typeof value === 'number' ? value : .6);
  if (name === 'land') { snow.burst(r, value); view.knock(value * .8); }
  if (name === 'tree') { snow.shed(value); view.knock(.6); }
  if (name === 'turn') figure.turn(r.side);
  if (name === 'zone' && value < ZONES.length - 1) say('place', ZONES[value].name, 3.4);
  if (name === 'home') { phase('home'); r.cheer = false; }
  if (name === 'done') finish();
}
function start() {
  if (!loaded || r.phase !== 'ready') return;
  drop(r);
  audio.event('drop');
  phase('run');
  hintTimer = 1;
  say('place', ZONES[0].name, 3);
}
function finish() {
  const turns = r.turns === 1 ? '1 linked turn' : r.turns + ' linked turns', air = r.jumps === 1 ? '1 jump' : r.jumps + ' jumps';
  el('story').textContent = `${turns}, ${air} and ${Math.round(fall(FINISH) - fall(0))} metres of powder, top to bottom.`;
  r.cheer = true;
  phase('done');
}
function restart() {
  if (!loaded) return;
  const again = r.phase !== 'ready';
  r = newRide();
  owed = 0;
  keys.clear();
  tracks.clear(); snow.clear(); friends.reset(); view.reset();
  settle();
  phase('ready');
  el('place').classList.remove('show'); el('hint').classList.remove('show');
  if (again) { view.skip(); start(); }
}
const mute = () => {
  const off = audio.mute();
  el('sound').setAttribute('aria-pressed', String(off));
  el('sound').setAttribute('aria-label', off ? 'Turn sound on' : 'Turn sound off');
};
const keys = controls(canvas, { onStart: start, onRestart: restart, onMute: mute, onAny: () => audio.unlock(), live: () => r.phase === 'run' || r.phase === 'home' || r.phase === 'done' });
el('go').onclick = () => { audio.unlock(); start(); el('go').blur(); };
el('again').onclick = el('restart').onclick = e => { audio.unlock(); e.currentTarget.blur(); restart(); };
el('sound').onclick = e => { audio.unlock(); mute(); e.currentTarget.blur(); };
el('keep').onclick = keepsake;
addEventListener('visibilitychange', () => { last = 0; keys.clear(); audio.background(document.hidden); });

// Physics always runs at 120 steps a second. Drawing happens whenever it can.
function advance(dt, input) {
  owed += dt;
  while (owed >= STEP) {
    owed -= STEP;
    step(r, input, STEP, event);
    if (input.jump) { input = { ...input, jump: false }; keys.used(); }
    if (r.phase !== 'ready') { tracks.add(r); snow.step(r, STEP); }
  }
  clock += dt;
  friends.update(r, dt, clock);
}
function draw(dt, width = canvas.width, height = canvas.height) {
  setMood(r.d, clock);
  const forward = view.frame(r, dt, clock), back = forward.z > 0;
  light.uPixel.value = 2 * Math.tan(camera.fov * Math.PI / 360) / height;
  figure.pose(r, dt, clock);
  hill.show(-camera.position.z, back ? 560 : 40, back ? 40 : 560);
  wood.show(camera);
  far.follow(camera, clamp(r.d / FINISH));
  home.update(r.d, height, camera.fov);
  flakes.size(height, camera.fov);
  tracks.update(back || r.phase === 'home' || r.phase === 'done');
  snow.draw(camera);
  renderer.info.reset();
  shade.update(light.uSkier.value, forward, false);
  renderer.render(scene, camera);
  frames++;
}
function settle() {
  friends.update(r, 1, clock);
  for (let i = 0; i < 40; i++) figure.pose(r, 1 / 30, clock + i / 30);
}

function frame(now) {
  requestAnimationFrame(frame);
  if (document.hidden || held) return;
  const dt = last ? clamp((now - last) / 1000, 0, .12) : 1 / 60;
  if (last) { const next = pace(now - last); if (next !== sharp) { sharp = next; resize(); } }
  last = now;
  const before = performance.now();
  advance(dt, keys.read());
  draw(dt);
  audio.update(r);
  spent = spent * .95 + (performance.now() - before) * .05;
  if (hintTimer && r.time > 1.2) { hintTimer = 0; say('hint', matchMedia('(pointer: coarse)').matches ? 'Slide your thumb to carve. Flick up to hop.' : 'Hold ← or → to carve. Space to hop, ↓ to slash.', 6); }
}

// A picture to keep: your own line, the mountain, and the mark.
async function keepsake() {
  const w = 1200, h = 1500, page = document.createElement('canvas'), pen = page.getContext('2d');
  page.width = w; page.height = h;
  const keep = [renderer.getPixelRatio(), camera.aspect];
  renderer.setPixelRatio(1); renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.zoom = .86;
  camera.setViewOffset(w, h, 0, h * .08, w, h); // Room for the words under the skis.
  draw(0, w, h);
  pen.drawImage(canvas, 0, 0);
  renderer.setPixelRatio(keep[0]); renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = keep[1]; camera.zoom = 1; camera.clearViewOffset(); draw(0);
  const shadeUp = pen.createLinearGradient(0, h, 0, h - 460);
  shadeUp.addColorStop(0, 'rgba(13,30,49,.82)'); shadeUp.addColorStop(1, 'rgba(13,30,49,0)');
  pen.fillStyle = shadeUp; pen.fillRect(0, h - 460, w, 460);
  pen.fillStyle = '#fff';
  pen.font = '800 132px "Saira Condensed Brand", "Arial Narrow", sans-serif';
  pen.fillText('POWDER DAY', 70, h - 128);
  pen.font = '500 32px "Hanken Grotesk", sans-serif';
  pen.fillText(`${r.turns} turns under Mount Yotei, ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`, 74, h - 72);
  const mark = el('crest');
  pen.drawImage(mark, w - 70 - 132, h - 72 - 132, 132, 132);
  const blob = await new Promise(done => page.toBlob(done, 'image/png')), file = new File([blob], 'powder-day.png', { type: 'image/png' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Powder Day' }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob); link.download = file.name; link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}

// Draw the village once behind the curtain, so nothing compiles mid-run.
let held = false;
r.z = -2150; r.x = middle(2150); r.d = 2150; r.phase = 'run'; r.speed = 9;
r.y = surface(r.x, r.z);
settle(); snow.burst(r, 1); tracks.add(r); draw(1 / 60);
r = newRide();
tracks.clear(); snow.clear(); friends.reset(); view.reset();
settle();
draw(0);
loaded = true;
phase('ready');
requestAnimationFrame(frame);

// A small window into the game for the tests.
window.__POWDER__ = {
  get ride() { return r; }, get loaded() { return loaded; }, audio: audio.state,
  hold(on = true) { held = on; last = 0; },
  // Ski forward without drawing. `driver` returns the same input the keys do.
  ski(seconds, driver = () => ({})) {
    for (let t = 0; t < seconds; t += 1 / 60) { advance(1 / 60, driver(r)); view.frame(r, 1 / 60, clock); if (t > seconds - 2.5) figure.pose(r, 1 / 60, clock); }
    return r.d;
  },
  draw() { draw(1 / 60); return this.stats; },
  get stats() {
    const { triangles, calls } = renderer.info.render, gl = renderer.getContext();
    return { triangles, calls, trees: wood.drawn, tracks: tracks.count, puffs: snow.alive, frames, ms: spent, sharp, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, programs: renderer.info.programs.length, gl: gl.getError() };
  }
};
