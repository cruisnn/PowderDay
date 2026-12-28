// Everything you hear is made here: snow under the skis, wind, and a felt piano
// that plays a little more when your turns are flowing.
import { clamp, ease, mix, random } from './math.js';

export function levels(r) {
  const speed = clamp(r.speed / 22), grip = r.air ? 0 : 1, bite = clamp(r.load), moving = ease(.4, 4, r.speed);
  return {
    carve: grip * moving * (.035 + .3 * bite * speed + .3 * r.slash * speed),
    carveHz: 620 + 1250 * bite + 500 * speed,
    hiss: grip * moving * (.012 * speed + .085 * bite * bite * speed),
    wind: .03 + .13 * speed * speed + (r.air ? .05 : 0),
    windHz: 260 + 620 * speed + (r.air ? 420 : 0)
  };
}

const midi = n => 440 * 2 ** ((n - 69) / 12);
// D major, open and unhurried. Each chord: bass, pad voices, then notes to wander over.
export const CHORDS = [
  { bass: 38, pad: [57, 62, 66, 69], tune: [66, 69, 74, 76, 78, 81] },
  { bass: 35, pad: [54, 59, 62, 69], tune: [66, 69, 71, 74, 78, 81] },
  { bass: 43, pad: [55, 59, 62, 69], tune: [67, 71, 74, 76, 78, 83] },
  { bass: 45, pad: [57, 62, 64, 69], tune: [64, 69, 71, 74, 76, 81] }
];
const BAR = 5.4;

export function soundscape(Context = globalThis.AudioContext ?? globalThis.webkitAudioContext) {
  let ctx, master, music, dry, wave, white, soft, carve, hiss, wind, meter, pad = [], bar = 0, nextBar = 0, muted = false, hidden = false;
  const rng = random(626), events = {}, scope = new Float32Array(512);
  const state = { get ready() { return Boolean(ctx); }, get running() { return ctx?.state === 'running'; }, get muted() { return muted; }, events, notes: 0, peak: 0 };

  function buffer(seconds, fill, channels = 1) {
    const b = ctx.createBuffer(channels, Math.round(ctx.sampleRate * seconds), ctx.sampleRate);
    for (let c = 0; c < channels; c++) fill(b.getChannelData(c), ctx.sampleRate);
    return b;
  }
  function loop(source, type, hz, q) {
    const node = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    node.buffer = source; node.loop = true; filter.type = type; filter.frequency.value = hz; filter.Q.value = q; gain.gain.value = 0;
    node.connect(filter).connect(gain).connect(dry);
    node.start();
    return { gain: gain.gain, hz: filter.frequency };
  }

  function build() {
    ctx = new Context({ latencyHint: 'interactive' });
    master = ctx.createGain(); master.gain.value = 0;
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -14; limit.ratio.value = 5; limit.attack.value = .004; limit.release.value = .22;
    meter = ctx.createAnalyser(); meter.fftSize = scope.length;
    master.connect(limit).connect(meter).connect(ctx.destination);
    dry = ctx.createGain(); dry.connect(master);
    music = ctx.createGain(); music.gain.value = .5;
    const room = ctx.createConvolver(), wet = ctx.createGain();
    room.buffer = buffer(3.2, (d, rate) => {
      let low = 0;
      for (let i = 0; i < d.length; i++) { const t = i / rate; low += ((rng() * 2 - 1) - low) * mix(.5, .08, clamp(t / 2)); d[i] = low * Math.exp(-t * 2.1) * Math.min(1, t * 60); }
    }, 2);
    wet.gain.value = .85;
    music.connect(master); music.connect(room).connect(wet).connect(master);
    white = buffer(3, d => { for (let i = 0; i < d.length; i++) d[i] = rng() * 2 - 1; });
    // Soft noise with a crumble in it, like cold snow giving way.
    soft = buffer(5, d => {
      let a = 0, b = 0, g = .6, aim = .6;
      for (let i = 0; i < d.length; i++) {
        const n = rng() * 2 - 1;
        a += (n - a) * .3; b += (n - b) * .04;
        if (i % 900 === 0) aim = .35 + rng() * .9;
        g += (aim - g) * .002;
        d[i] = (a * .9 + b * 1.6) * g;
      }
      for (let i = 0; i < 4000; i++) { const t = i / 4000; d[i] = d[i] * t + d[d.length - 4000 + i] * (1 - t); }
    });
    carve = loop(soft, 'bandpass', 900, .55);
    hiss = loop(white, 'highpass', 4300, .4);
    wind = loop(soft, 'lowpass', 320, .5);
    const n = 9, real = new Float32Array(n), imag = new Float32Array(n);
    for (let i = 1; i < n; i++) imag[i] = 1 / i ** 2.1 * (i % 2 ? 1 : .72);
    wave = ctx.createPeriodicWave(real, imag);
    pad = [0, 1, 2, 3].map(i => {
      const gain = ctx.createGain(), filter = ctx.createBiquadFilter();
      filter.type = 'lowpass'; filter.frequency.value = 520; gain.gain.value = 0;
      const voices = [-4, 5].map(cents => { const o = ctx.createOscillator(); o.type = 'triangle'; o.detune.value = cents + i; o.frequency.value = midi(CHORDS[0].pad[i]); o.connect(filter); o.start(); return o; });
      filter.connect(gain).connect(music);
      return { voices, gain: gain.gain, hz: filter.frequency };
    });
    nextBar = ctx.currentTime + .25;
    master.gain.setTargetAtTime(muted ? 0 : .85, ctx.currentTime, .5);
  }

  // A felted hammer on a string, near and quiet.
  function note(n, when, loud, ring = 2.6) {
    const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    o.setPeriodicWave(wave); o.frequency.value = midi(n); o.detune.value = (rng() - .5) * 5;
    f.type = 'lowpass'; f.frequency.setValueAtTime(Math.min(5200, midi(n) * 5 + 500), when); f.frequency.exponentialRampToValueAtTime(midi(n) * 1.6 + 120, when + ring * .5);
    g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(loud, when + .012); g.gain.exponentialRampToValueAtTime(loud * .32, when + ring * .28); g.gain.exponentialRampToValueAtTime(.0001, when + ring);
    o.connect(f).connect(g).connect(music);
    o.start(when); o.stop(when + ring + .05);
    state.notes++;
  }
  function puff(hz, to, loud, length, q = .8, source = soft) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime;
    s.buffer = source; f.type = 'bandpass'; f.Q.value = q;
    f.frequency.setValueAtTime(hz, t); f.frequency.exponentialRampToValueAtTime(to, t + length);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + length * .22); g.gain.exponentialRampToValueAtTime(.0001, t + length);
    s.connect(f).connect(g).connect(dry);
    s.start(t, rng() * 3); s.stop(t + length + .05);
  }
  function thump(hz, loud, length) {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
    o.frequency.setValueAtTime(hz, t); o.frequency.exponentialRampToValueAtTime(hz * .45, t + length);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + length);
    o.connect(g).connect(dry); o.start(t); o.stop(t + length + .05);
  }
  function compose(r) {
    if (ctx.currentTime < nextBar - .3) return;
    const chord = CHORDS[bar % CHORDS.length], start = Math.max(nextBar, ctx.currentTime + .03), flow = r.phase === 'run' ? r.flow : .15;
    pad.forEach((p, i) => {
      for (const o of p.voices) o.frequency.setTargetAtTime(midi(chord.pad[i]), start, .35);
      p.gain.setTargetAtTime(.034 + .02 * flow, start, 1.4);
      p.hz.setTargetAtTime(430 + 620 * flow, start, 1.6);
    });
    note(chord.bass, start, .2, 5);
    if (bar % 2 === 0) note(chord.bass + 12, start + .02, .07, 4);
    const steps = 8, wanted = Math.round(mix(2, 6, flow));
    let last = 2 + Math.floor(rng() * 2);
    for (let i = 0, left = wanted; i < steps && left > 0; i++) {
      if (i && rng() > left / (steps - i)) continue;
      last = clamp(last + Math.round((rng() - .46) * 3.4), 0, chord.tune.length - 1);
      note(chord.tune[last], start + i * BAR / steps + rng() * .02, (.1 + .05 * rng()) * (i % 4 ? .82 : 1), 2.4 + rng());
      left--;
    }
    nextBar = start + BAR;
    bar++;
  }

  return {
    state,
    unlock() {
      if (!Context) return;
      if (!ctx) build();
      if (!hidden && ctx.state !== 'running') ctx.resume();
    },
    background(on) {
      hidden = on;
      if (ctx) on ? ctx.suspend() : ctx.resume();
    },
    mute(on = !muted) {
      muted = on;
      if (ctx) master.gain.setTargetAtTime(on ? 0 : .85, ctx.currentTime, .06);
      return muted;
    },
    update(r) {
      if (!ctx || ctx.state !== 'running') return;
      const l = levels(r), t = ctx.currentTime, gust = .82 + .18 * Math.sin(t * .47) + .1 * Math.sin(t * 1.31);
      carve.gain.setTargetAtTime(l.carve, t, .045); carve.hz.setTargetAtTime(l.carveHz, t, .06);
      hiss.gain.setTargetAtTime(l.hiss, t, .04);
      wind.gain.setTargetAtTime(l.wind * gust, t, .16); wind.hz.setTargetAtTime(l.windHz * gust, t, .2);
      compose(r);
      meter.getFloatTimeDomainData(scope);
      let peak = 0;
      for (const v of scope) peak = Math.max(peak, Math.abs(v));
      state.peak = peak;
    },
    event(name, power = .6) {
      events[name] = (events[name] || 0) + 1;
      if (!ctx || ctx.state !== 'running') return;
      if (name === 'turn') puff(420, 1500, .1 + .2 * power, .42);
      if (name === 'jump') puff(900, 300, .12, .3);
      if (name === 'land') { thump(96, .14 + .3 * power, .26); puff(1100, 260, .16 + .34 * power, .55); }
      if (name === 'tree') { thump(70, .2, .3); puff(700, 180, .4, .9, .5); }
      if (name === 'home') { puff(1500, 320, .45, 1.1, .5); const t = ctx.currentTime + .5; [62, 66, 69, 74, 78, 81].forEach((n, i) => note(n, t + i * .17, .13, 4)); nextBar = Math.max(nextBar, t + 2.6); }
      if (name === 'drop') { const t = ctx.currentTime + .05; note(74, t, .13, 3.4); note(81, t + .16, .11, 3.4); }
    }
  };
}
