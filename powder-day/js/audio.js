import { DEFAULT_TUNING } from "./tuning.js";

const stems = {
  ambience: "stemAmbience", carve: "stemCarve", wind: "stemWind",
  impacts: "stemImpacts", music: "stemMusic"
};
const spaces = ["indoor", "patio", "mountain"];
const clamp = (n, max = 1) => Math.max(0, Math.min(max, n));
const number = (n, fallback = 0) => Number.isFinite(n) ? n : fallback;

function scene({ space, phase, place }) {
  if (spaces.includes(space)) return space;
  if (phase === "lodge" || (phase === "base" && ["lodge", "shelf", "story"].includes(place))) return "indoor";
  return phase === "patio" || phase === "base" ? "patio" : "mountain";
}

// Game state speed is km/h. ski.js supplies v in m/s, lean, deep and slide.
// Voice levels precede the five independent stem faders in mix.stems.
export function computeMix(snapshot = {}, tuning = {}) {
  const s = snapshot, space = scene(s);
  const lift = s.phase === "lift" || s.lift;
  const speed = s.paused ? 0 : clamp(number(s.speed, number(s.v) * 3.6) / 108, 1.25);
  const bite = clamp(Math.abs(number(s.edge, number(s.lean))));
  const depth = s.powder ?? s.deep ?? (s.run === "gate");
  const powder = typeof depth === "boolean" ? Number(depth) : clamp(number(depth));
  const air = s.air && !s.paused;
  const whistle = air ? .105 : lift && !s.paused ? .058 : 0;
  const levels = {};
  for (const stem in stems) {
    const key = stems[stem], spec = DEFAULT_TUNING[key];
    levels[stem] = clamp(number(tuning[key], spec.default), spec.max);
  }
  return {
    space, stems: levels,
    ambience: {
      indoor: space === "indoor" ? 1 : 0,
      patio: space === "patio" ? 1 : 0,
      mountain: space === "mountain" ? 1 : 0
    },
    carve: air || lift || s.rail || s.slide ? 0 : speed * (.065 + .43 * bite),
    carveHz: (3000 + bite * 1400) * (1 - powder) + (740 + bite * 810) * powder,
    carveQ: 2.65 - powder * 1.95,
    wind: .34 * speed ** 2,
    windHz: 330 + 1060 * speed ** 2,
    whistle, whistleHz: 1540 + speed * 670,
    muffleHz: 18000 * (420 / 18000) ** clamp(number(s.muffle)),
    music: { warm: space === "indoor" ? 1 : .25, airy: space === "indoor" ? .1 : 1 }
  };
}

// A layer is [source, start Hz, end Hz, peak, seconds, delay, attack].
// 'skin' is a short pitched body resonance, 'snow' a swept noise band.
const cues = {
  step_wood: [["skin", 165, 83, .19, .14], ["snow", 950, 380, .22, .09, .024]],
  step_snow: [["snow", 610, 320, .38, .21], ["snow", 2300, 920, .19, .16, .04]],
  clip_in: [["snow", 3100, 1700, .45, .07], ["skin", 1280, 800, .09, .09, .046]],
  unclip: [["skin", 880, 1210, .07, .06], ["snow", 2150, 3800, .36, .11, .075]],
  door: [["skin", 174, 83, .14, .42], ["snow", 520, 160, .54, .28, .22], ["skin", 94, 51, .2, .24, .23]],
  jump: [["snow", 530, 2360, .34, .36, 0, .055]],
  land: [["skin", 132, 49, .33, .24], ["snow", 2270, 430, .64, .38]],
  grind: [["snow", 4710, 2350, .29, .84, 0, .035], ["skin", 920, 772, .05, .52]],
  branch_snap: [["snow", 3500, 640, .64, .095], ["skin", 462, 143, .17, .12, .021]],
  sluff: [["snow", 112, 68, 1.4, 2.2, 0, .24], ["snow", 1680, 340, .39, 1.95, .1, .32]],
  wipeout: [
    ["skin", 117, 39, .43, .45], ["snow", 1120, 220, .66, .56],
    ["snow", 4120, 1840, .56, .1, .09], ["skin", 1560, 680, .1, .12, .1],
    ["snow", 510, 1260, .36, .31, .22, .06], ["snow", 1070, 260, .43, .55, .47, .08]
  ],
  ski_pickup: [["snow", 640, 1500, .3, .26], ["skin", 610, 535, .1, .16, .12]],
  tower: [["skin", 124, 58, .11, .15], ["skin", 181, 82, .065, .09, .07]],
  stamp: [["skin", 211, 72, .22, .13], ["snow", 1600, 430, .39, .105]],
  ui_click: [["skin", 1060, 750, .065, .055]],
  card_whoosh: [["snow", 670, 3100, .24, .37, 0, .07]]
};

const randomSigned = () => Math.random() * 2 - 1;
const vary = () => 1 + (Math.random() < .5 ? -1 : 1) * (.05 + Math.random() * .05);

function impulse(ctx, inside) {
  const duration = inside ? .55 : 1.4;
  const ir = ctx.createBuffer(2, Math.round(ctx.sampleRate * duration), ctx.sampleRate);
  for (let side = 0; side < 2; side++) {
    const data = ir.getChannelData(side);
    let warmth = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / ctx.sampleRate;
      const sample = randomSigned();
      warmth = .79 * warmth + .21 * sample;
      data[i] = (inside ? warmth : .047 * sample) * (1 - t / duration) ** 3;
    }
    if (!inside) {
      data[Math.round((.127 + .019 * side) * ctx.sampleRate)] += 1;
      data[Math.round((.31 - .013 * side) * ctx.sampleRate)] -= .56;
    }
  }
  return ir;
}

function buildGraph(ctx) {
  function gain(to, level = 0) {
    const node = ctx.createGain();
    node.gain.value = level;
    node.connect(to);
    return node;
  }
  function filter(type, hz, q) {
    const node = ctx.createBiquadFilter();
    node.type = type;
    node.frequency.value = hz;
    node.Q.value = q;
    return node;
  }
  const master = gain(ctx.destination);
  const muffle = filter("lowpass", 18000, 0);
  muffle.connect(master);
  const dry = gain(muffle, 1);
  const faders = {};
  for (const key in stems) faders[key] = gain(dry);

  // Keep both returns live so opening the door never cuts off a reverb tail.
  function send(inside) {
    const reverb = ctx.createConvolver();
    reverb.buffer = impulse(ctx, inside);
    reverb.connect(muffle);
    const input = gain(reverb);
    dry.connect(input);
    return input.gain;
  }
  const timber = send(true), valley = send(false);
  const noise = ctx.createBuffer(1, ctx.sampleRate * 5, ctx.sampleRate);
  const fire = ctx.createBuffer(1, ctx.sampleRate * 7, ctx.sampleRate);
  const white = noise.getChannelData(0), coals = fire.getChannelData(0);
  for (let i = 0; i < white.length; i++) white[i] = randomSigned();
  let ember = 0;
  const fall = Math.exp(-1 / (.009 * ctx.sampleRate));
  for (let i = 0; i < coals.length; i++) {
    ember *= fall;
    if (Math.random() < 11 / ctx.sampleRate) ember = Math.random() ** 3;
    coals[i] = randomSigned() * ember;
  }

  function bed(to, hz, q, level = 0, buffer = noise) {
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const band = filter("bandpass", hz, q);
    const volume = gain(to, level);
    source.connect(band).connect(volume);
    source.start(0, Math.random() * buffer.duration);
    return { band, volume: volume.gain };
  }
  const indoor = gain(faders.ambience), patio = gain(faders.ambience), mountain = gain(faders.ambience);
  bed(indoor, 115, .65, .22);
  bed(indoor, 1480, .76, .23, fire);
  bed(patio, 2700, .87, .19, fire);
  bed(patio, 665, .62, .066);
  bed(mountain, 165, 1.1, .14);
  bed(mountain, 945, .68, .101);
  const edge = bed(faders.carve, 2700, 2);
  const wind = bed(faders.wind, 330, .59);
  const whistle = bed(faders.wind, 1940, 4.2);

  // Original sustained voicings. Slow asynchronous swells keep the pad breathing.
  const warm = gain(faders.music), airy = gain(faders.music);
  function pad(to, hz, rate, level) {
    const tone = ctx.createOscillator(), swell = ctx.createOscillator();
    tone.frequency.value = hz;
    swell.frequency.value = rate;
    const volume = gain(to, level);
    swell.connect(gain(volume.gain, level * .63));
    tone.connect(volume);
    tone.start();
    swell.start();
  }
  pad(warm, 146.83, .043, .022);
  pad(warm, 220, .066, .014);
  pad(warm, 369.99, .037, .009);
  pad(airy, 220.5, .033, .013);
  pad(airy, 329.63, .058, .011);
  pad(airy, 587.33, .047, .006);

  const targets = new Map();
  function ramp(param, value, time = .045) {
    if (targets.get(param) === value) return;
    targets.set(param, value);
    param.setTargetAtTime(value, ctx.currentTime, time);
  }
  function apply(mix, muted) {
    ramp(master.gain, muted ? 0 : .68, .012);
    for (const key in faders) ramp(faders[key].gain, mix.stems[key], .018);
    ramp(muffle.frequency, mix.muffleHz, .035);
    ramp(indoor.gain, mix.ambience.indoor, .23);
    ramp(patio.gain, mix.ambience.patio, .23);
    ramp(mountain.gain, mix.ambience.mountain, .23);
    ramp(timber, mix.space === "indoor" ? .24 : 0, .12);
    ramp(valley, mix.space === "indoor" ? 0 : .14, .12);
    ramp(edge.volume, mix.carve, mix.carve ? .032 : .008);
    ramp(edge.band.frequency, mix.carveHz);
    ramp(edge.band.Q, mix.carveQ);
    ramp(wind.volume, mix.wind);
    ramp(wind.band.frequency, mix.windHz);
    ramp(whistle.volume, mix.whistle);
    ramp(whistle.band.frequency, mix.whistleHz);
    ramp(warm.gain, mix.music.warm, .85);
    ramp(airy.gain, mix.music.airy, .85);
  }

  function play(layers, intensity) {
    const pitch = vary(), velocity = vary() * intensity, now = ctx.currentTime;
    for (const [type, hz, endHz, level, length, delay = 0, attack = .004] of layers) {
      const start = now + delay, end = start + length;
      const volume = gain(faders.impacts);
      const source = type === "skin" ? ctx.createOscillator() : ctx.createBufferSource();
      let voice = source;
      if (type === "snow") {
        source.buffer = noise;
        voice = filter("bandpass", hz, .85);
        source.connect(voice);
        source.start(start, Math.random() * (noise.duration - length));
      } else source.start(start);
      voice.connect(volume);
      voice.frequency.setValueAtTime(hz * pitch, start);
      voice.frequency.exponentialRampToValueAtTime(endHz * pitch, end);
      volume.gain.setValueAtTime(0, start);
      volume.gain.linearRampToValueAtTime(level * velocity, start + attack);
      volume.gain.exponentialRampToValueAtTime(.00001, end);
      source.stop(end);
    }
  }
  return { apply, play };
}

// Call unlock directly in a user gesture. All other setters work before unlock.
// Explicit setSpace/setMuffle persist across updates until a snapshot overrides them.
export function createAudio({ save } = {}) {
  let ctx, graph, destroyed = false;
  let space, muffle = 0, snapshot = {};
  let manualMute = false, muted = save?.setting("sound") === false;
  const tuning = {};
  let mix = computeMix();

  function refresh() {
    mix = computeMix({ ...snapshot, space, muffle }, tuning);
    graph?.apply(mix, muted);
  }
  function syncMute() {
    muted = manualMute || save?.setting("sound") === false;
    graph?.apply(mix, muted);
  }
  const unsubscribe = save?.on?.(syncMute);

  async function unlock() {
    const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (destroyed || !Context) return false;
    if (ctx?.state === "running") return true;
    if (globalThis.navigator?.userActivation?.isActive === false) return false;
    try {
      if (!ctx || ctx.state === "closed") {
        ctx = new Context();
        graph = buildGraph(ctx);
        refresh();
      }
      if (ctx.state !== "running") await ctx.resume();
      return ctx?.state === "running";
    } catch {
      ctx?.close?.().catch(() => {});
      graph = ctx = undefined;
      return false;
    }
  }

  return {
    unlock,
    setMuted(value) {
      manualMute = !!value;
      syncMute();
    },
    setSpace(value) {
      if (!spaces.includes(value)) return;
      space = value;
      refresh();
    },
    setMuffle(amount) {
      muffle = clamp(number(amount));
      refresh();
    },
    setStemGain(stem, value) {
      if (!Object.hasOwn(stems, stem) || !Number.isFinite(value)) return;
      tuning[stems[stem]] = clamp(value, 1.5);
      refresh();
    },
    update(state = {}) {
      snapshot = state;
      if (spaces.includes(state.space)) space = state.space;
      if (Number.isFinite(state.muffle)) muffle = clamp(state.muffle);
      refresh();
    },
    event(name, opts = {}) {
      if (muted || ctx?.state !== "running" || !Object.hasOwn(cues, name)) return false;
      const intensity = clamp(number(opts.intensity, 1), 1.5);
      if (!intensity) return false;
      graph.play(cues[name], intensity);
      return true;
    },
    getState() {
      return {
        initialized: !!graph, unlocked: ctx?.state === "running", muted,
        space: mix.space, muffle, stems: { ...mix.stems },
        mix: { ...mix, stems: { ...mix.stems }, ambience: { ...mix.ambience }, music: { ...mix.music } }
      };
    },
    destroy() {
      destroyed = true;
      unsubscribe?.();
      ctx?.close().catch(() => {});
      graph = ctx = undefined;
    }
  };
}
