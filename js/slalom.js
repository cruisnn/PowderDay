// One shared course per UTC date. The date is fixed at drop-in, even across midnight.
import { rng, lerp } from "./land.js";
import { RUNS } from "./course.js";

export const today = () => new Date().toISOString().slice(0, 10);
export const COUNT = 16;
export function slalom(day = today()) {
  const random = rng(Number(day.replaceAll("-", ""))), slope = RUNS.groomed;
  const side = random() < 0.5 ? -1 : 1;
  const gates = Array.from({ length: COUNT }, (_, i) => {
    const z = 143 + 78 * i + Math.round(random() * 14);
    const half = i < 3 ? 6 : 4.8;
    const swing = i ? (slope.half(z) - half - 1) * (0.45 + 0.5 * random()) : 0;
    const x = slope.centre(z) + (i % 2 ? side : -side) * swing;
    return { x, z, half };
  });
  const race = { day, gates, passed: 0, hits: 0, streak: 0, longest: 0, hit: false };
  let prevX = slope.start.x, prevZ = slope.start.z;
  race.advance = ({ x, z }) => {
    // Cross the gate plane once, even if a slow frame spans several metres.
    while (race.passed < gates.length && z >= gates[race.passed].z) {
      const g = gates[race.passed++];
      const at = lerp(prevX, x, (g.z - prevZ) / (z - prevZ));
      race.hit = Math.abs(at - g.x) <= g.half;
      if (race.hit) { race.hits++; race.streak++; } else race.streak = 0;
      race.longest = Math.max(race.longest, race.streak);
    }
    prevX = x; prevZ = z;
  };
  return race;
}

export function scoreSlalom(race, time, save) {
  const { day, hits, longest } = race;
  const last = save.data.slalom;
  const better = !last || last.day !== day || hits > last.hits || (hits === last.hits && time < last.time);
  const best = better ? { day, hits, time } : last;
  if (better) save.recordSlalom(best);
  return { day, hits, longest, time, better, best };
}

// Poles, inward-pointing pennants and dashed dye on the snow, batched into one draw.
export function slalomFlags({ THREE, scene, groundAt }) {
  let current, flags;
  function build(gates) {
    const points = [], colours = [];
    const ink = new THREE.Color(0x0d1e31), blue = new THREE.Color(0x1496d4), white = new THREE.Color(0xffffff);
    const tri = (a, b, c, col) => {
      points.push(...a, ...b, ...c);
      for (let n = 0; n < 3; n++) colours.push(col.r, col.g, col.b);
    };
    const quad = (a, b, c, d, col) => { tri(a, b, c, col); tri(a, c, d, col); };
    for (const [i, g] of gates.entries()) {
      const { x, z, half } = g;
      const colour = i % 2 ? ink : blue;
      for (const side of [-1, 1]) {
        const edge = x + side * half, y = groundAt(edge, z);
        const p = (u, h, depth = 0) => [edge - side * u, y + h, z + depth];
        quad(p(-0.09, -0.3), p(0.09, -0.3), p(0.09, 3.4), p(-0.09, 3.4), ink);
        quad(p(0, -0.3, -0.09), p(0, -0.3, 0.09), p(0, 3.4, 0.09), p(0, 3.4, -0.09), ink);
        quad(p(-0.1, 0.55, -0.1), p(0.1, 0.55, -0.1), p(0.1, 1.1, -0.1), p(-0.1, 1.1, -0.1), blue);
        tri(p(0, 3.32), p(2.1, 2.53), p(0, 1.74), colour);
        tri(p(0.14, 2.89, -0.03), p(1.16, 2.53, -0.03), p(0.14, 2.17, -0.03), white);
      }
      const snow = (u, v) => [x + u, groundAt(x + u, z + v) + 0.07, z + v];
      for (let u = -half; u < half - 0.5; u += 1.2) {
        quad(snow(u, -0.16), snow(u + 0.76, -0.16), snow(u + 0.76, 0.16), snow(u, 0.16), blue);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, vertexColors: true }));
    mesh.name = "Daily slalom";
    scene.add(mesh);
    return mesh;
  }
  return {
    name: "slalom",
    update(S) {
      const race = S.phase === "run" ? S.slalom : null;
      if (race === current) return;
      if (flags) { scene.remove(flags); flags.geometry.dispose(); flags.material.dispose(); }
      current = race;
      flags = race ? build(race.gates) : null;
    }
  };
}
