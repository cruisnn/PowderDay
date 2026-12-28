// Equal-distance samples give the clock at any point on the hill in constant time.
// A stopped skier can wait indefinitely without making the recording any larger.
import { RUNS, FINISH_Z } from "./course.js";
import { clamp, lerp } from "./land.js";

const SEGMENTS = 512;
const start = run => RUNS[run].start.z;
const position = (origin, z) => clamp((z - origin) / (FINISH_Z - origin), 0, 1) * SEGMENTS;
const fields = ["t", "x", "y", "a", "lean", "pitch"];
const scales = [1000, 100, 100, 1000, 1000, 1000];

export function recorder(run, k) {
  const tape = [];
  let prev = null, prevAt = 0;
  function add(p) {
    const at = position(start(run), p.z);
    if (at < prevAt) return;
    const pitch = p.air ? Math.atan2(-p.vy, Math.max(4, p.vh)) * 0.5 : Math.atan(-p.slope);
    const sample = [p.t, p.x, p.y, p.a, p.lean, pitch];
    while (tape.length <= at) {
      const u = at === prevAt ? 1 : (tape.length - prevAt) / (at - prevAt);
      tape.push(sample.map((v, i) => Math.round(scales[i] * (prev ? lerp(prev[i], v, u) : v))));
    }
    prevAt = at; prev = sample;
  }
  add(k);
  return { add, tape };
}

export function validTape(tape) {
  return Array.isArray(tape) && tape.length === SEGMENTS + 1 && tape.every((row, i) =>
    Array.isArray(row) && row.length === fields.length && row.every(Number.isSafeInteger) &&
    (i ? row[0] > tape[i - 1][0] : row[0] === 0));
}

export function playback(run, tape) {
  const skier = {};
  // Older park ghosts include the traverse from the summit. Start their clock at the new drop.
  const traverse = 74;
  const legacy = run === "park" && tape[0][1] === Math.round(RUNS.park.centre(traverse) * scales[1]);
  const origin = legacy ? traverse : start(run);
  const first = position(origin, start(run)), lower = Math.floor(first);
  const offset = lerp(tape[lower][0], tape[lower + 1][0], first - lower);
  const time = i => (tape[i][0] - offset) / 1000;
  return {
    best: time(SEGMENTS),
    at(z) {
      const u = position(origin, z), lo = Math.min(SEGMENTS - 1, Math.floor(u));
      return lerp(time(lo), time(lo + 1), u - lo);
    },
    frame(t) {
      if (t < 0 || t > time(SEGMENTS)) return null;
      let lo = 0, hi = SEGMENTS;
      while (hi - lo > 1) {
        const m = (lo + hi) >> 1;
        if (time(m) <= t) lo = m; else hi = m;
      }
      const u = (t - time(lo)) / (time(hi) - time(lo));
      for (let i = 1; i < fields.length; i++) skier[fields[i]] = lerp(tape[lo][i], tape[hi][i], u) / scales[i];
      skier.z = lerp(origin, FINISH_Z, (lo + u) / SEGMENTS);
      return skier;
    }
  };
}

export function paceRun({ bus, save, state, S, k }) {
  let recording, rival;
  function clear() { S.ghost = state.gap = rival = recording = null; }
  const off = save.on((_, what) => {
    if (what === "reset" || save.setting("ghost") === "off") clear();
  });
  bus.on("phase", ({ phase }) => {
    S.ghost = null;
    if (phase === "finish") return;
    clear();
    if (phase !== "run" || S.slalom || k.z !== start(k.run) || save.setting("ghost") === "off") return;
    recording = recorder(k.run, k);
    const tape = save.data.paces?.[k.run];
    if (validTape(tape)) rival = playback(k.run, tape);
  });
  bus.on("finish", result => {
    if (!recording || !validTape(recording.tape)) return;
    const elapsed = recording.tape[SEGMENTS][0] / 1000;
    const faster = !rival || elapsed < rival.best;
    if (faster) save.keepPace(k.run, recording.tape);
    result.pace = { best: faster ? elapsed : rival.best, delta: rival ? elapsed - rival.best : null };
    clear();
  });
  return {
    step() {
      if (!recording) return;
      recording.add(k);
      if (!rival) return;
      state.gap = k.t - rival.at(k.z);
      S.ghost = save.setting("ghost") === "splits" ? null : rival.frame(k.t);
    },
    end: off
  };
}
