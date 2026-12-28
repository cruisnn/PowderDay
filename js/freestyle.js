// Call a spin on the approach. One tap for 360, two for 720, a third to cancel.
// Only the rider turns in the air. The skis keep their original ballistic path.
import { FEATURES, RUNS } from "./course.js";

const jumps = FEATURES.filter(f => f.kind === "kicker");
const metal = FEATURES.filter(f => f.kind !== "kicker");
const turnTime = 0.61;
export function parkLine(k, emit) {
  let next = jumps.findIndex(f => f.z > k.z);
  if (next < 0) next = jumps.length;
  let flight = null, sliding = null, distance = 0, lastZ = k.z;
  const line = {
    eligible: k.z === RUNS.park.start.z,
    points: 0, landed: 0, slides: 0, chain: 0, longest: 0, call: 0, spin: 0, flying: false, grab: false,
    get target() { return jumps[next]; },
    hold() {
      if (line.target && k.stun <= 0) line.grab = !line.grab;
    },
    arm() {
      if (line.target && !flight && !k.air && k.stun <= 0) line.call = (line.call + 1) % 3;
    },
    step
  };

  function judge(name, base) {
    line.chain = base ? line.chain + 1 : 0;
    line.longest = Math.max(line.longest, line.chain);
    const multiplier = Math.min(3, line.chain);
    const points = base * multiplier;
    line.points += points;
    emit("trick", { name, points, multiplier });
  }

  function step(predict) {
    if (k.stun > 0) line.chain = 0;
    const jump = line.target;
    if (!flight && jump) {
      if (k.air && Math.abs(k.z - jump.z) <= 2 && Math.abs(k.x - jump.x) < jump.r) {
        const air = line.call ? predict() : 0;
        const turns = Math.min(line.call, Math.floor(air / turnTime));
        flight = { turns, duration: Math.min(air, 0.86 * turns), side: k.lean < 0 ? -1 : 1 };
        line.flying = true;
      } else if (k.z > jump.z + 2) {
        if (line.call || line.grab) judge("Missed the lip", 0);
        line.grab = false;
        line.chain = line.call = 0;
        next++;
      }
    }
    if (flight) {
      const { turns, duration, side } = flight;
      if (k.air && turns) {
        const u = Math.min(1, k.airT / duration);
        // A small ease at both ends, with nearly constant angular speed in the middle.
        line.spin = side * turns * Math.PI * 2 * (u - 0.07 * Math.sin(2 * Math.PI * u));
      }
      if (!k.air) {
        if (k.stun > 0) judge("Rough landing", 0);
        else if (turns < line.call) judge("Short of " + line.call * 360 + "°", 0);
        else if (turns) {
          line.landed++;
          judge(turns * 360 + "°" + (line.grab ? " + Grab" : ""), (turns === 2 ? 900 : 360) + (line.grab ? 180 : 0));
        } else if (k.z - jump.z >= 5) judge(line.grab ? "Grab" : "Straight air", line.grab ? 280 : 100);
        line.grab = false;
        next++; flight = null; line.flying = false; line.spin = line.call = 0;
      }
    }
    // Steel contact must last for at least a metre. Never score the same rail twice.
    if (k.slide) {
      const feature = metal.find(f => k.z >= f.z0 && k.z <= f.z1 + 0.5);
      if (feature !== sliding) { sliding = feature; distance = 0; }
      if (feature && distance < 1) {
        distance += Math.max(0, k.z - lastZ);
        if (distance >= 1) {
          line.slides++;
          judge(feature.kind === "rail" ? "Rail Grind" : "Funbox Grind", feature.kind === "rail" ? 500 : 250);
        }
      }
    }
    lastZ = k.z;
  }
  return line;
}

export function parkResult(line, save) {
  const { points, landed, slides, longest } = line;
  const best = Math.max(points, save.data.styleBest || 0);
  if (best > (save.data.styleBest || 0)) save.keepStyle(best);
  return { points, best, landed, slides, longest };
}

// Blue chevrons point at the centre of each take-off. The shorter, single
// chevrons mark the box and rail approaches. Paint stays inside the park.
export function parkPaint({ THREE, scene, groundAt }) {
  const points = [];
  const at = (x, z) => [x, groundAt(x, z) + 0.065, z];
  for (const f of FEATURES) {
    const jump = f.kind === "kicker", width = jump ? 2.5 : 1.3;
    for (let i = 0; i < (jump ? 3 : 1); i++) {
      const z = f.z0 - 1 - 3.5 * i;
      for (const sign of [-1, 1]) {
        const a = at(f.x, z), b = at(f.x + sign * width, z - 1.6);
        const c = at(f.x + sign * width, z - 2.4), d = at(f.x, z - 0.8);
        points.push(...a, ...b, ...c, ...a, ...c, ...d);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  const marks = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x1496d4, side: THREE.DoubleSide }));
  marks.name = "Park approaches";
  scene.add(marks);
  return marks;
}
