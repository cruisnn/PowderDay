import { CHUTE, KICKERS, LANE, LENGTH, RAIL, RAIL_LENGTH, clamp, ease, fork, grade, mix, width } from './course.js';

export function newRun() {
  return {
    phase: 'ready', alpine: false, climb: 0, s: 0, x: 0, v: 0, vx: 0, edge: 0,
    time: 0, route: '', gate: 0, gates: 0, split: null, score: 0, tricks: [],
    air: 0, height: 0, vy: 0, spin: 0, grab: 0, held: 0, charge: 0, rail: false,
    chain: 0, boost: 0, edgeSide: 0, edgeTime: 0, lastLink: 0, combo: 0, comboTime: 0,
    tuck: 0, powder: false, landing: 0, samples: [], message: '', ttl: 0
  };
}

export function start(r, hike = false) {
  if (r.phase === 'hike') {
    r.phase = 'ready';
    r.alpine = true;
    r.s = CHUTE;
    r.climb = 1;
  } else if (r.phase === 'ready') {
    if (hike && !r.alpine) r.phase = 'hike';
    else {
      r.phase = 'run';
      r.v = r.alpine ? 17 : 6;
    }
  }
}

function launch(r, speed, emit) {
  r.air = .001;
  r.vy = speed;
  r.spin = r.held = r.charge = 0;
  emit('jump');
}

function award(r, name, points, emit) {
  r.tricks.push(name);
  r.score += points;
  r.combo = r.time - r.comboTime < 7 ? r.combo + 1 : 1;
  r.comboTime = r.time;
  r.v += .42 * Math.min(3,r.combo-1);
  r.message = name + '  +' + points + (r.combo>1 ? '  ·  '+r.combo+' linked' : '');
  r.ttl = 1.6;
  emit('chime');
}

function land(r, emit) {
  const turns = Math.round(Math.abs(r.spin) / 360);
  const clean = Math.abs(Math.abs(r.spin) - turns * 360) < 74;
  r.landing = 1;
  r.air = r.vy = r.height = 0;
  emit('land');
  if (clean) {
    const tricks = [];
    if (turns) tricks.push(turns * 360 + '°');
    if (r.held > .21) tricks.push('Method Grab');
    if (tricks.length) award(r, tricks.join(' · '), turns * 360 + (r.held > .21 ? 250 : 0), emit);
    r.v += 2.8;
  } else {
    r.v *= .68;
    r.combo = 0;
    r.message = 'Skidded landing';
    r.ttl = 1.1;
  }
  r.spin = 0;
}

export function reference(gates, s) {
  const i = clamp(Math.floor((s - 388) / 41), -1, 7);
  const left = gates[i] ?? { s: 332, x: 0 };
  const right = gates[i + 1] ?? { s: 734, x: 0 };
  return { x: mix(left.x, right.x, ease(left.s, right.s, s)), time: 1.92 + s / 23.7 };
}

export function ghostAt(gates, record, time) {
  if (!record) {
    const s = (time - 1.92) * 23.7;
    return { s, ...reference(gates, s) };
  }
  let lo = 0, hi = record.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (record[mid][0] < time) lo = mid;
    else hi = mid;
  }
  const t = clamp((time - record[lo][0]) / (record[hi][0] - record[lo][0]), 0, 1);
  return { s: lo + t, x: mix(record[lo][1], record[hi][1], t) };
}

// Count committed edge changes, rejecting wall pushes and rapid key taps.
// Reward pressure release at the transition, while the skis point downhill.
function carve(r, dt, brake) {
  r.boost *= Math.exp(-2.8*dt);
  const side = Math.sign(r.edge);
  if (brake || r.air || r.rail || r.time-r.lastLink>1.86 || r.v<9) {
    r.edgeSide = r.edgeTime = r.chain = 0;
    if (brake || r.air || r.rail || r.v<9) return;
  }
  if (Math.abs(r.edge)<.53) return;
  if (side!==r.edgeSide) {
    if (r.edgeSide && r.edgeTime>.26 && r.time-r.lastLink>.43) {
      r.chain++;
      r.boost = Math.min(1,.48+r.chain*.105);
      r.v += .96*r.boost;
    } else r.chain = 0;
    r.edgeSide = side;
    r.lastLink = r.time;
    r.edgeTime = 0;
  }
  r.edgeTime += dt;
}

export function step(r, input, dt, gates, record, emit = () => {}) {
  if (r.phase === 'ready') return;
  if (r.phase === 'hike') {
    r.climb += dt / 9;
    if (r.climb >= 1) start(r);
    return;
  }
  if (r.phase === 'finish') {
    r.s += r.v * dt;
    r.v *= Math.exp(-1.39 * dt);
    r.x *= Math.exp(-2 * dt);
    r.edge *= Math.exp(-5 * dt);
    return;
  }
  const { steer = 0, brake, tuck, jump, grab } = input;
  r.ttl = Math.max(0, r.ttl - dt);
  r.landing *= Math.exp(-6 * dt);
  const airborne = r.air > 0;
  r.edge += ((airborne || r.rail ? 0 : steer) - r.edge) * (1 - Math.exp(-10.8 * dt));
  r.tuck += ((tuck ? 1 : 0) - r.tuck) * (1 - Math.exp(-7 * dt));
  const alpine = r.alpine && r.s < 136, split = fork(r.s);
  const sign = r.route === 'Park' ? 1 : -1;
  const lane = (r.route ? sign : Math.sign(r.x) || -1) * LANE * split;
  r.powder = alpine || Math.abs(r.x - lane) > width(r.s, r.alpine) - 3 - split * LANE;
  carve(r,dt,brake);
  const bite = Math.abs(r.edge);
  const slope = grade(r.s, r.alpine);
  const drag = .0082 - .0021 * r.tuck + .0022 * bite + (r.powder && !alpine ? .0022 : 0);
  const drive = 2.94 + 7.1 * slope + (alpine ? 1.7 : 0) + .7 * r.tuck;
  r.v = clamp(r.v + dt * (drive - drag * r.v ** 2 - (brake && !airborne ? 11 : 0)), 4, alpine ? 34 : 30);
  // Edge pressure redirects momentum across the fall line.
  const assist = r.s > 1002 || !r.route && r.s > 324 && r.s < 360 || r.route && r.s > 685 && r.s < 761;
  const target = r.edge * r.v * .59 + (assist ? ((r.route ? lane : (Math.sign(r.x) || -1) * LANE) - r.x) * 2.62 : 0);
  r.vx += (target - r.vx) * (1 - Math.exp(-(airborne ? 1.55 : 12.8) * dt));
  const prev = r.s;
  r.s += dt * r.v * (1 - .169 * bite * bite);
  r.x += dt * r.vx;
  const bound = Math.min(width(r.s, r.alpine) - .93, 30 - 25.5 * ease(1001, 1061, r.s));
  const wall = 1.72 * split - 10 * (1 - split);
  const limit = r.route && r.s < 735;
  const x = clamp(r.x, limit && sign > 0 ? wall : -bound, limit && sign < 0 ? -wall : bound);
  if (r.x !== x) {
    r.vx = r.chain = r.edgeTime = r.edgeSide = 0;
    r.edge *= Math.exp(-11 * dt);
    r.v *= Math.exp(-.19 * dt);
    r.x = x;
  }
  r.time += dt;
  if (r.s >= 360 && !r.route) {
    r.route = r.x > 0 ? 'Park' : 'Slalom';
    r.referenceOffset = r.time - reference(gates, 367).time;
  }
  if (r.s >= 0 && r.samples.length <= Math.floor(r.s)) r.samples.push([r.time, r.x]);
  if (r.route === 'Slalom') {
    const g = gates[r.gate];
    if (g && r.s >= g.s) {
      r.gate++;
      if (Math.abs(r.x - g.x) < 3.75) {
        r.gates++;
        r.split = r.time - (record?.[g.s][0] ?? (reference(gates, g.s).time + r.referenceOffset));
        emit('gate');
      } else {
        r.message = 'Missed gate';
        r.ttl = .85;
      }
    }
  }

  const park = r.route === 'Park' && Math.abs(r.x - LANE) < 3.85;
  const lip = park && KICKERS.find(s => r.s >= s - 12 && prev < s);
  r.grab += ((airborne && grab ? 1 : 0) - r.grab) * (1 - Math.exp(-13 * dt));
  if (airborne) {
    r.air += dt;
    r.height += r.vy * dt;
    r.vy -= 10.8 * dt;
    // Spot the landing during a grab. Once a full spin is complete, hold
    // the skis down the fall line unless there is time for another rotation.
    const remaining = (r.vy + Math.sqrt(Math.max(0,r.vy*r.vy + 21.6*r.height))) / 10.8;
    const squared = Math.round(r.spin / 360) * 360;
    const spot = grab && squared && Math.abs(r.spin-squared)<4 && remaining < .7;
    r.spin = spot ? squared : r.spin + steer * dt * (grab ? 455 : 416);
    if (grab) r.held += dt;
    if (r.height <= 0) land(r, emit);
  } else if (r.rail) {
    r.x = LANE;
    r.vx = 0;
    if (r.s >= RAIL + RAIL_LENGTH / 2) {
      r.rail = false;
      award(r, 'Rail Grind', 400, emit);
      launch(r, 2.5, emit);
    }
  } else {
    r.height = lip ? 2.4 * (lip === KICKERS[0] ? .72 : 1) * ((r.s - lip + 12) / 12) ** 2 : 0;
    if (jump) r.charge = Math.min(1, r.charge + dt * 1.65);
    if (lip && r.s >= lip) launch(r, (lip === KICKERS[0] ? 6 : 9.35) + 1.38 * r.charge, emit);
    else if (!jump && r.charge > 0) launch(r, 3.8 + 3.69 * r.charge, emit);
  }
  if (park && !r.rail && Math.abs(r.x - LANE) < 1.65 && r.s >= RAIL - RAIL_LENGTH / 2
    && r.s < RAIL + RAIL_LENGTH / 2 - 2 && r.height <= 1.2 && r.vy <= 0) {
    r.rail = true;
    r.air = r.vy = r.charge = r.spin = 0;
    r.height = 1.06;
    r.x = LANE;
    emit('grind');
  }
  if (r.s >= LENGTH) {
    r.time -= (r.s - LENGTH) / (r.s - prev) * dt;
    r.s = LENGTH;
    r.phase = 'finish';
    r.height = r.air = r.spin = r.vy = r.charge = r.grab = r.tuck = 0;
    emit('finish');
  }
}
