import { clamp, ease, random } from './course.js';

export function mixLevels(r) {
  const speed = clamp(r.v / 31, 0, 1.16);
  const bite = Math.abs(r.edge);
  const base = ease(947, 1090, r.s);
  const ridge = r.alpine && r.s < 136 || r.phase === 'hike';
  return {
    carve: r.air || r.rail ? 0 : speed * (.084 + bite * .63),
    carveHz: r.powder ? 800 + 1000 * bite : 2500 + 1500 * bite,
    q: r.powder ? .77 : 2.9,
    wind: .026 + .27 * speed ** 2 + (ridge ? .068 : 0) + (r.air ? .15 : 0),
    windHz: 335 + 845 * speed ** 2 + (r.air ? 822 : 0),
    hum: .021 * base, breeze: .113 * base
  };
}

export function soundscape() {
  let ctx, master, noise, edge, wind, hum, breeze, meter;
  const samples = new Float32Array(256);
  const state = { initialized: false, unlocked: false, muted: false, events: {} };

  function buffer(pink) {
    const data = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
    const values = data.getChannelData(0), rng = random(939);
    let slow = 0, fast = 0;
    for (let i = 0; i < values.length; i++) {
      const n = rng() * 2 - 1;
      slow = .994 * slow + .036 * n;
      fast = .886 * fast + .184 * n;
      values[i] = pink ? slow * .58 + fast * .84 + n * .22 : n;
    }
    return data;
  }

  function voice(source, hz, type, q = .7) {
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(master);
    let node, filter;
    if (source) {
      node = ctx.createBufferSource();
      node.buffer = source;
      node.loop = true;
      filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = hz;
      filter.Q.value = q;
      node.connect(filter).connect(gain);
    } else {
      node = ctx.createOscillator();
      node.frequency.value = hz;
      node.connect(gain);
    }
    node.start();
    return { node, gain: gain.gain, filter };
  }

  function unlock() {
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = state.muted ? 0 : .72;
      meter = ctx.createAnalyser();
      meter.fftSize = samples.length;
      master.connect(meter).connect(ctx.destination);
      noise = buffer(false);
      const pink = buffer(true);
      edge = voice(noise, 2500, 'bandpass');
      wind = voice(pink, 350, 'lowpass');
      hum = voice(null, 55);
      breeze = voice(pink, 588, 'bandpass');
      state.initialized = true;
      ctx.onstatechange = () => { state.unlocked = ctx.state === 'running'; };
    }
    if (ctx.state !== 'running') ctx.resume();
    state.unlocked = ctx.state === 'running';
  }

  // Background tabs stop animation frames, so silence the held noise with them.
  function background(hidden) {
    if (ctx) hidden ? ctx.suspend() : ctx.resume();
  }

  function update(r) {
    if (!ctx) return;
    const p = mixLevels(r);
    const ramp = (param, target) => param.setTargetAtTime(target, ctx.currentTime, .048);
    ramp(edge.gain, p.carve);
    ramp(edge.filter.frequency, p.carveHz);
    ramp(edge.filter.Q, p.q);
    ramp(wind.gain, p.wind);
    ramp(wind.filter.frequency, p.windHz);
    ramp(hum.gain, p.hum);
    ramp(breeze.gain, p.breeze);
    // Read back actual AudioParams, including the attack and release.
    meter.getFloatTimeDomainData(samples);
    Object.assign(state, {
      peak: Math.max(...samples),
      carveGain: edge.gain.value, carveHz: edge.filter.frequency.value, q: edge.filter.Q.value,
      windGain: wind.gain.value, windHz: wind.filter.frequency.value,
      humGain: hum.gain.value, humHz: hum.node.frequency.value, breezeGain: breeze.gain.value
    });
  }

  function pulse(source, hz, level, length, endHz = hz) {
    const { node, filter, gain } = voice(source, hz, 'bandpass', .93);
    const now = ctx.currentTime;
    gain.linearRampToValueAtTime(level, now + .006);
    gain.exponentialRampToValueAtTime(.0001, now + length);
    (filter || node).frequency.exponentialRampToValueAtTime(endHz, now + length);
    node.stop(now + length);
  }

  function event(name) {
    if (!ctx) return;
    state.events[name] = (state.events[name] || 0) + 1;
    if (name === 'jump') pulse(noise, 1300, .23, .34, 380);
    if (name === 'land') {
      pulse(null, 118, .34, .21, 80);
      pulse(noise, 1880, .65, .15, 600);
    }
    if (name === 'gate') pulse(noise, 3700, .59, .04, 2180);
    if (name === 'grind') pulse(noise, 5600, .248, .76, 2850);
    if (name === 'chime' || name === 'finish') {
      pulse(null, 880, .088, .76);
      pulse(null, 1760, .034, .49);
    }
  }

  function toggle() {
    state.muted = !state.muted;
    if (master) master.gain.setTargetAtTime(state.muted ? 0 : .72, ctx.currentTime, .012);
  }
  return { unlock, background, update, event, toggle, state };
}
