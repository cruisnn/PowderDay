// A pretend game that follows docs/GAME-API.md, so the interface can be built and checked without the engine.
// Timers stand in for the chairlift and the run. Nothing here ships in the real page.
import { createBus } from "../js/bus.js";

const RUNS = { groomed: { secs: 34, drop: 412, top: 58 }, park: { secs: 38, drop: 356, top: 47 }, gate: { secs: 46, drop: 438, top: 41 } };
const BASE = 596, TOP = 1034;

export function createMockGame(save, talk, { phase = "loading", place = "plaza", run = null, gate, paused = false, quick = 1, still = false, canSkip } = {}) {
  const bus = createBus(), timers = new Set();
  const state = {
    phase: "loading", loaded: 0, place: "plaza", run: null, gate: "locked",
    speed: 0, alt: BASE, drop: 0, time: 0, progress: 0, air: false, paused: false, canSkip: false, quality: "full", score: 0
  };
  const after = (ms, fn) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms / quick); timers.add(t); return t; };
  let tick = 0, steer = 0, brake = false, keys = {}, jumps = 0, top = 0, glide = 0, closedNext = gate === "closed";

  // the slopestyle course is judged: what a tidy run looks like on the card
  const CARD = [["rail-1", "Rail one", "Rail slide", 14], ["rail-2", "Rail two", "50-50", 10], ["jump-1", "Jump one", "Left 360", 12], ["jump-2", "Jump two", "Safety grab", 10], ["jump-3", "Jump three", "", 0]];
  const card = (n = CARD.length) => { const sections = CARD.map(([id, name, trick, pts], i) => i < n ? { id, name, trick, pts } : { id, name, trick: "", pts: 0 }); return { score: sections.reduce((a, c) => a + c.pts, 0), sections }; };
  const paintGate = () => { state.gate = !save.gateUnlocked() ? "locked" : closedNext ? "closed" : "open"; };
  const to = (next) => {
    const from = state.phase;
    clearInterval(tick); tick = 0; steer = 0; brake = false;
    state.phase = next; state.paused = false; state.air = false;
    if (next === "base") { state.place = "plaza"; state.run = null; state.alt = BASE; state.speed = 0; }
    if (next === "top") { state.run = null; state.alt = TOP; state.speed = 0; state.progress = 1; paintGate(); }
    bus.emit("phase", { phase: next, from });
    if (next === "lift") lift();
    if (next === "run") ski();
  };

  function clockwork(fn) { // ten times a second, like the engine
    if (still) { fn(0); bus.emit("hud"); return; }
    let last = performance.now();
    tick = setInterval(() => { const now = performance.now(), dt = Math.min(0.25, (now - last) / 1000) * quick; last = now; if (state.paused) return; fn(dt); bus.emit("hud"); }, 100);
  }
  function lift() {
    state.progress = still ? 0.42 : 0; state.speed = 18; state.drop = 0; state.time = 0;
    state.canSkip = canSkip === undefined ? save.data.rides > 0 : canSkip;
    if (!still) save.ride();
    after(still ? 0 : 1400, () => { if (state.phase === "lift") bus.emit("talk", { text: talk[save.data.rides % talk.length] }); });
    clockwork((dt) => { state.progress = Math.min(1, state.progress + dt / 40); state.alt = BASE + (TOP - BASE) * state.progress; if (state.progress >= 1) to("top"); });
  }
  function ski() {
    const r = RUNS[state.run] || RUNS.groomed;
    Object.assign(state, { progress: still ? 0.46 : 0, time: still ? 15.6 : 0, drop: 0, speed: still ? r.top * 0.9 : 0, score: still && state.run === "park" ? card(2).score : 0 });
    jumps = 0; top = state.speed;
    let nextJump = 0.35;
    clockwork((dt) => {
      const lean = steer || (keys.r ? 1 : 0) - (keys.l ? 1 : 0), slow = brake || keys.d;
      const want = slow ? 9 : r.top * (0.82 + 0.18 * Math.sin(state.time * 0.9)) * (1 - Math.abs(lean) * 0.22);
      state.speed += (want - state.speed) * Math.min(1, dt * 1.1);
      top = Math.max(top, state.speed);
      state.time += dt; state.progress = Math.min(1, state.progress + (dt / r.secs) * (state.speed / (r.top * 0.85) || 0.2));
      state.drop = r.drop * state.progress; state.alt = TOP - state.drop;
      if (state.run === "park" && state.progress > nextJump) {
        nextJump += 0.25; jumps++; bus.emit("jump", { air: 0.8 + jumps * 0.3 });
        const c = CARD[Math.min(jumps, CARD.length) - 1]; state.score = card(jumps).score;
        if (c[2]) bus.emit("trick", { kind: "air", section: c[0], name: c[2], pts: c[3], score: state.score, fell: false });
      }
      if (state.progress >= 1) done(r);
    });
  }
  function done(r) {
    clearInterval(tick); tick = 0;
    const time = Math.round(state.time * 10) / 10, judged = state.run === "park" ? card(jumps) : null;
    const best = save.recordRun(state.run, judged ? { time, top: Math.round(top), score: judged.score } : { time, top: Math.round(top) });
    const out = { run: state.run, time, top: Math.round(top), drop: r.drop, jumps, ...judged, ...best };
    if (state.run === "gate") closedNext = !closedNext;
    to("finish");
    bus.emit("finish", out);
  }

  const acts = {
    start: () => state.phase === "title" && to("base"),
    place({ place: p }) {
      if (state.phase !== "base") return;
      clearTimeout(glide); glide = after(still ? 0 : 700, () => { if (state.phase !== "base") return; state.place = p; bus.emit("place", { place: p }); });
    },
    ride: () => (state.phase === "base" || state.phase === "finish") && to("lift"),
    skip: () => state.phase === "lift" && state.canSkip && to("top"),
    choose({ run: r }) { if (state.phase !== "top" || !RUNS[r] || (r === "gate" && state.gate !== "open")) return; state.run = r; to("run"); },
    gate: () => state.phase === "top" && to("gate"),
    leaveGate: () => state.phase === "gate" && to("top"),
    home: () => ["top", "finish", "run"].includes(state.phase) && to("base"),
    pause({ on }) { if (!["lift", "run"].includes(state.phase) || state.paused === !!on) return; state.paused = !!on; bus.emit("pause", { paused: state.paused }); },
    steer({ x }) { if (state.phase === "run") steer = Math.max(-1, Math.min(1, x)); },
    brake({ on }) { if (state.phase === "run") brake = !!on; },
    tuck() {}, pop() {}, grab() {},
    quality({ level }) { state.quality = level === "lite" ? "lite" : "full"; }
  };
  const log = []; // every request the interface made, for checks
  const key = (down) => (e) => {
    const k = { ArrowLeft: "l", a: "l", A: "l", ArrowRight: "r", d: "r", D: "r", ArrowDown: "d", s: "d", S: "d" }[e.key];
    if (k && state.phase === "run") keys[k] = down;
  };
  const kd = key(true), ku = key(false);
  addEventListener("keydown", kd); addEventListener("keyup", ku);

  const game = {
    state,
    on: bus.on,
    act(name, data = {}) { log.push([name, data]); if (acts[name]) acts[name](data); else console.warn("The engine has no act called " + name); },
    log,
    begin() { // open straight into any state
      if (phase === "loading") {
        if (still) { state.loaded = 0.42; bus.emit("load", { p: 0.42 }); return; }
        const step = () => { state.loaded = Math.min(1, state.loaded + 0.04 + Math.random() * 0.09); bus.emit("load", { p: state.loaded }); if (state.loaded >= 1) after(250, () => to("title")); else after(110, step); };
        after(200, step);
        return;
      }
      state.loaded = 1;
      paintGate();
      if (gate) state.gate = gate;
      if (phase === "run") state.run = run || "groomed";
      if (phase === "finish") {
        const r = RUNS[run] ? run : "groomed", d = RUNS[r];
        state.run = r;
        const time = r === "gate" ? 71.4 : 52.3, judged = r === "park" ? card() : null, best = save.recordRun(r, judged ? { time, top: d.top, score: judged.score } : { time, top: d.top });
        state.phase = "finish";
        bus.emit("phase", { phase: "finish", from: "run" });
        bus.emit("finish", { run: r, time, top: d.top, drop: d.drop, jumps: r === "park" ? 3 : 0, ...judged, ...best });
        return;
      }
      const keep = state.gate;
      to(phase);
      state.gate = keep;
      if (phase === "base" && place !== "plaza") acts.place({ place });
      if (paused) acts.pause({ on: true });
    },
    end() { clearInterval(tick); for (const t of timers) clearTimeout(t); timers.clear(); removeEventListener("keydown", kd); removeEventListener("keyup", ku); }
  };
  return game;
}
