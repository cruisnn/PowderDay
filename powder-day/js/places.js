// Where everything people built stands, as pure maths. No three.js in here, so it can be checked in Node.
// One list feeds the scenery, the clearings in the forest and the things a skier can run into.
// Facing downhill (+z), +x is the rider's left. A yaw of a turns a model's own +z to (sin a, cos a).
import { clamp, smooth, fbm, LIFT } from "./land.js";
import { mid, groomedHalf, RUNS, GATE, FINISH, ROPE_OFF, GATE_Z } from "./course.js";
import { DROP, JUMPS, SPINE, STAGE, inPark, parkSpan, parkX, halfAt } from "./park.js";

// ---------- the lift line ----------
const ldx = LIFT.top.x - LIFT.bottom.x, ldz = LIFT.top.z - LIFT.bottom.z;
export const LIFT_DIR = { x: ldx / LIFT.length, z: ldz / LIFT.length };   // uphill along the rope
export const LIFT_YAW = Math.atan2(ldx, ldz);
export const LIFT_SIDE = { x: -LIFT_DIR.z, z: LIFT_DIR.x };              // towards the line that carries you up (the +x side)
export const LINE_OFF = 2.2;                                             // each rope is this far from the middle
export const CHAIR_GAP = 30;                                             // metres between chairs

// ---------- the road out of the village ----------
export const AVENUE = (z) => -48 - 12 * (z - 1540) / 160;
export const AVENUE_YAW = Math.atan2(-12, 160);

// a spot given in a thing's own metres (lx to its left, lz out of its front), as a place on the map
export function from(p, lx, lz) {
  const c = Math.cos(p.yaw), s = Math.sin(p.yaw);
  return { x: p.x + lx * c + lz * s, z: p.z - lx * s + lz * c };
}

// ---------- the list ----------
// model: its name in village.glb. sink: how far its base is set into the snow. r: the ground it needs clear of trees.
// solid: a skier bounces off it. tilt: laid along the slope instead of standing plumb. key: a name other code asks for.
const LIST = [];
const put = (model, x, z, yaw = 0, o = {}) => { const p = { model, x, z, yaw, sink: 0.1, r: 0, solid: false, zone: "base", ...o }; LIST.push(p); return p; };

// --- the top ---
export const HUT = put("screen_hut", 41.2, 84.5, -2.576, { zone: "top", r: 3.2, solid: true, sink: 0.3, key: "hut" });
export const BOARD = put("info_board", 43.6, 93.2, 0.56, { zone: "top", key: "board" });
put("sign_post", 21.5, 70, 0, { zone: "top", key: "sign-top" });
// the summit: a wind fence behind the station, poles down both edges of the track across to the signs, and lamps for the last chair
for (let x = -108; x <= -64; x += 4) put("fence_run", x, 7 + 0.05 * (x + 86), 0, { zone: "top", sink: 0.05 });
for (const [x, z] of [[-66, 44], [-46, 52], [-26, 58], [-6, 63.5], [-58, 30], [-30, 41.5], [-2, 49.5]]) put("piste_pole", x, z, 0, { zone: "top", sink: 0 });
put("lamp_post", -73, 37, 0.5, { zone: "top" });
put("lamp_post", 23.5, 62, -2.2, { zone: "top" });
put("snow_stake", -72, 17, 2.4, { zone: "top", sink: 0.05 });
{ const p = from(HUT, 3.1, 1.6); put("ski_cluster_A", p.x, p.z, HUT.yaw, { zone: "top" }); }
{ const p = from(HUT, -3.3, 1.2); put("ski_cluster_B", p.x, p.z, HUT.yaw, { zone: "top" }); }
// the gate is not in the list: it is its own object, because its bar and its lamps change
export const GATE_POSTS = [from({ x: GATE.x, z: GATE.z, yaw: GATE.a }, 1.19, 0), from({ x: GATE.x, z: GATE.z, yaw: GATE.a }, -1.19, 0)];

// --- the edges of the runs ---
// Keep marker poles off the rideable snow mound and the open groomed-park crossover.
const poleOnCrossover = (x, z) => inPark(x, z) || (x < mid(z) && parkSpan(z) > 0.05);
for (let z = 140; z <= 1330; z += 38) {
  if (z > 660) {
    const x = mid(z) + groomedHalf(z) + 2.2;
    if (!poleOnCrossover(x, z)) put("piste_pole", x, z, 0, { zone: "piste", sink: 0 });
  }
  if (z > 650) {
    const x = mid(z) - groomedHalf(z) - 2.2;
    if (!poleOnCrossover(x, z)) put("piste_pole", x, z, 0, { zone: "piste", sink: 0 });
  }
}

// --- the slopestyle course: flags at the corners of the start deck and at every lip. The steel and the contest dressing are parkscene.js ---
for (const s of [-1, 1]) put("park_flag", DROP.x + s * (DROP.half - 0.6), DROP.edge - 0.6, 0, { zone: "park", sink: 0 });
for (const J of [...JUMPS, SPINE]) for (const d of [-J.right - 0.8, J.left + 0.8]) {
  const z = J.lipAt(d) - 0.35;
  put("park_flag", J.mid(z) + d, z, 0, { zone: "park", sink: 0 });
}

// --- the finish ---
put("sign_post", FINISH.x + 6.5, FINISH.z + 11, 0, { key: "sign-finish" });
for (let z = FINISH.z - 33; z <= FINISH.z + 7; z += 4) for (const s of [-1, 1]) put("fence_run", mid(z) + s * 14.5, z, Math.PI / 2, { sink: 0.05 });
// The upper edge of the village comes to the timing lane. Leave a clear
// path from the finish through to the patio, away from the lift.
put("cabin_A", FINISH.x + 21, FINISH.z + 25, -2.25, { r: 6.5, sink: .48 });
put("cabin_B", FINISH.x - 31, FINISH.z + 35, 2.18, { r: 6, sink: .5 });
put("ski_cluster_A", FINISH.x + 16, FINISH.z + 20, -2.3);
put("lamp_post", FINISH.x - 17, FINISH.z + 14, 1.67);
put("lamp_post", FINISH.x + 14, FINISH.z + 12, -1.55);

// --- the village ---
export const PATIO = { x: -70, z: 1452, yaw: 0 };
export const LODGE = put("lodge", -54, 1456, -1.35, { r: 11, sink: 0.08, key: "lodge" });
export const TRAIL_BOARD = { x: 13, z: 62, yaw: Math.PI - .32 };
const onLodge = (model, lx, lz, o) => { const p = from(LODGE, lx, lz); return put(model, p.x, p.z, LODGE.yaw, o); };
onLodge("vending", 6.2, 6.1, { key: "vending" });
onLodge("ski_cluster_A", -6.8, 5.9);
onLodge("ski_cluster_B", 1.8, 6.1);
export const HATCH = put("hatch", -90, 1465, 2.12, { r: 4.5, sink: 0.3, key: "hatch" });
export const CABIN = put("cabin_A", -81, 1476, 2.71, { r: 6.5, sink: 0.4, key: "cabin" });
put("cabin_B", -52, 1475, -2.46, { r: 6, sink: 0.4 });
put("woodpile", -88.5, 1475, 2.71);
put("woodpile", -44, 1472, -2.46);
put("snow_stake", -88, 1458, 1.95, { sink: 0.05, key: "stake" });
put("ski_cluster_A", -83, 1466, 2.35);
put("ski_cluster_B", -59, 1469, -2.5);
for (const [x, z] of [[-89, 1452], [-81, 1468], [-62, 1470], [-50, 1467],
    [-50, 1442], [-69, 1433], [-100, 1445], [-47, 1530]]) {
  put("lamp_post", x, z, Math.atan2(z - PATIO.z, PATIO.x - x));
}
export const TORII = put("torii", -96, 1455, 1.69, { r: 3 });
for (const s of [-1, 1]) { const p = from(TORII, s * 2.5, 2.6); put("stone_lantern", p.x, p.z, TORII.yaw, { key: "lantern" }); }
put("car_snowed", -82, 1486, .1); put("car_snowed", -88, 1485, -.06);
put("car_snowed", -94, 1484, .14); put("truck_snowed", -75, 1486, 1.5);

// --- the road: ploughed walls, the arrows that mark its edge, and poles carrying the wires ---
const WALL_GAPS = [[1, 1597, 1607], [-1, 1634, 1646], [1, 1664, 1688]]; // side, from, to: where a way in is kept dug
for (let z = 1551, k = 0; z <= 1697; z += 6, k++) for (const s of [-1, 1]) {
  if (WALL_GAPS.some(([side, a, b]) => side === s && z > a && z < b)) continue;
  put((k + (s > 0 ? 1 : 0)) % 3 ? "snow_wall_A" : "snow_wall_B", AVENUE(z) + s * 7.2, z, AVENUE_YAW - Math.PI / 2 + (s < 0 ? Math.PI : 0), { zone: "road", sink: 0.05 });
}
for (let z = 1560; z <= 1690; z += 32) put("arrow_pole", AVENUE(z) + 8.9, z, Math.PI + AVENUE_YAW, { zone: "road" });
export const POLES = [];
for (let z = 1548; z <= 1700; z += 38) POLES.push(put("utility_pole", AVENUE(z) - 9.6, z, AVENUE_YAW, { zone: "road" }));
put("pension_A", -30.6, 1602, -Math.PI / 2, { zone: "road", r: 9, sink: 0.4 });
put("pension_B", -76.5, 1640, Math.PI / 2, { zone: "road", r: 9, sink: 0.4 });
put("hotel_block", -24.5, 1676, -Math.PI / 2, { zone: "road", r: 19, sink: 0.5 });
put("barn_silo", 58, 1616, -1.9, { zone: "road", r: 12, sink: 0.4 });
put("lamp_post", AVENUE(1576) + 9.2, 1576, Math.PI + AVENUE_YAW, { zone: "road" });
put("lamp_post", AVENUE(1650) - 9.2, 1650, AVENUE_YAW, { zone: "road" });

// The village loader requires a named GLB node for every solid. A buried
// snow stake anchors the collision circle. hitscene draws the exposed basalt.
export const ROCKS = [];
function outcrop(run, z, offset, r) {
  const axis = run === "gate" ? RUNS.gate.centre(z) : LIFT.at((LIFT.bottom.z - z) / (LIFT.bottom.z - LIFT.top.z)).x;
  if (run === "lift" && Math.abs(axis + offset - parkX(z)) <= halfAt(z) + 18 + r) return;
  const rock = put("snow_stake", axis + offset, z, z * 0.37, {
    kind: "rock", run, zone: "basalt", solid: true, sink: 4, r, high: 1.35 * r
  });
  ROCKS.push(rock);
}
for (const [z, offset, r] of [
  [183, -10, 1.7], [242, 12, 2.2], [276, 14, 2.6], [327, -9, 1.7], [371, 18, 2.5],
  [398, 9, 1.8], [449, 14, 2.1], [504, -8, 1.4], [536, 10, 2], [594, -10, 2.2],
  [617, 14, 2.5], [671, -8, 1.55], [701, -20, 2.4], [734, 10, 1.85], [774, -9, 1.5],
  [836, 10, 1.9], [860, -11, 2.1], [902, 8, 1.35], [950, -9, 1.45], [1003, 13, 1.9],
  [1068, -8, 1.6], [1110, 9, 2], [1165, 12, 1.8]
]) outcrop("gate", z, offset, r);
for (const [z, offset, r] of [[328, 5, 1.7], [344, -7, 1.6], [369, 9, 2.2], [378, -6, 1.7], [410, -7, 2.2], [430, 7, 1.9], [506, -5, 1.45], [531, 9, 1.75]]) outcrop("lift", z, offset, r);

export const PROPS = LIST;
export const prop = (key) => LIST.find((p) => p.key === key);

// ---------- the boundary rope ----------
// It runs down the left edge of the groomed run from above the top spot to the trees, and the gate stands in it.
// Two lengths: one down to the gate's upper post, one on from its lower post.
export const ROPE = (() => {
  const upper = [], lower = [];
  for (let z = 64; z <= 640; z += 8) (z < GATE_Z ? upper : lower).push({ x: mid(z) + ROPE_OFF, z, post: true });
  while (upper.length && GATE_Z - upper[upper.length - 1].z < 3) upper.pop();
  while (lower.length && lower[0].z - GATE_Z < 3) lower.shift();
  upper.push({ ...GATE_POSTS[0], post: false }); lower.unshift({ ...GATE_POSTS[1], post: false });
  return [upper, lower];
})();

// ---------- trees placed by hand in the village and beside the summit: model, x, z, size ----------
export const VILLAGE_TREES = [
  ["spruce_A", -99, 1461, 1.25], ["spruce_A", -95, 1470, 1.12], ["spruce_B", -91, 1477, 1.1],
  ["spruce_C", -99, 1473, 1.25], ["birch_A", -73, 1476, 1], ["birch_C", -61, 1477, 1.15],
  ["spruce_B", -44, 1467, 1.2], ["birch_A", -41, 1457, 1.15], ["spruce_C", -42, 1450, 1],
  ["spruce_A", -99, 1450, 1.05], ["birch_C", -101, 1446, 1.2], ["spruce_C", -103, 1436, 1.15],
  // beside the summit, off every run: three huddles of small spruce buried in rime, with the scrub the wind has left round them
  ["spruce_C", -12.5, 84, 0.75], ["spruce_C", -15.5, 87.5, 0.6], ["spruce_C", -14.5, 90.5, 0.45], ["shrub_A", -11.5, 81.5, 1.2], ["pillow_A", -17, 83, 1.3], ["sapling_A", -19, 88, 1.2],
  ["spruce_C", -27, 94, 0.85], ["spruce_C", -31, 97, 0.65], ["spruce_C", -24.5, 98, 0.5], ["birch_C", -34, 92, 0.7], ["shrub_B", -22, 92, 1.3], ["pillow_A", -29, 100, 1.4],
  ["spruce_C", -44, 84, 0.7], ["spruce_C", -47, 88, 0.55], ["sapling_B", -41, 87, 1.3]
];

// ---------- where no wild tree may stand ----------
const seg = (x, z, ax, az, bx, bz) => {
  const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
};
const CLEAR = LIST.filter((p) => p.r > 0).map((p) => ({ x: p.x, z: p.z, r2: (p.r + 3) ** 2 }));
CLEAR.push({ x: LIFT.bottom.x, z: LIFT.bottom.z + 2, r2: 19 ** 2 }, { x: LIFT.top.x, z: LIFT.top.z, r2: 19 ** 2 });
for (const s of [STAGE.tower, STAGE.screen]) CLEAR.push({ x: s.x, z: s.z, r2: (s.r + 3) ** 2 });   // the judges' tower and the scoreboard stand in the trees beside the course
export function blocked(x, z) {
  if (z > FINISH.z) {
    const wob = (fbm(x / 34 + 2.1, z / 34 - 7.3, 2) - 0.37) * 24;          // a ragged edge, not a ruled one
    if (Math.hypot(x - PATIO.x, z - PATIO.z) < 38 + Math.max(0, wob)) return true;
    if (seg(x, z, FINISH.x, FINISH.z, -64, 1434) < 21) return true;
    if (seg(x, z, -56, 1350, -70, 1452) < 23) return true;
    if (seg(x, z, -70, 1452, -48, 1556) < 14 + Math.max(0, wob)) return true;
    if (seg(x, z, -65, 1486, -94, 1484) < 10) return true;
    if (z > 1530 && Math.abs(x - AVENUE(z)) < 11) return true;             // the road and its walls
  }
  for (const c of CLEAR) { const dx = x - c.x, dz = z - c.z; if (dx * dx + dz * dz < c.r2) return true; }
  return false;
}

// ---------- snow that has been walked, skied or ploughed flat ----------
const WAYS = [
  [9, [FINISH.x, FINISH.z], [-35, 1424], [-66, 1440], [-70, 1452]],
  [8, [-56, 1370], [-66, 1425], [-70, 1452]],
  [7, [-70, 1452], [-88, 1438]],
  [6, [-70, 1452], [-67, 1486], [-48, 1540], [AVENUE(1700), 1700]],
  [5, [-67, 1486], [-94, 1484]]
];
// up top: the apron round the station, the track that drops off the bench and runs across to the three signs, and the walk over to the hut
const TOP_WAYS = [
  [11, [-86, 14], [-86, 40]],
  [7, [-80, 32], [-62, 37], [-40, 46], [-8, 55], [18, 62]],
  [4.5, [18, 62], [30, 76], [37.4, 90]]
];
function along(ways, x, z) {
  let best = 0;
  for (const w of ways) {
    const half = w[0];
    for (let i = 1; i < w.length - 1; i++) {
      const d = seg(x, z, w[i][0], w[i][1], w[i + 1][0], w[i + 1][1]);
      if (d < half + 1.5) best = Math.max(best, 1 - smooth(half - 2, half + 1.5, d));
    }
  }
  return best;
}
export function packed(x, z) {
  if (z < 130) return z > -12 ? along(TOP_WAYS, x, z) : 0;
  if (z < FINISH.z - 7) return 0;
  const square = 1 - smooth(17, 21, Math.hypot(x - PATIO.x, z - PATIO.z));
  return Math.max(square, along(WAYS, x, z) * smooth(FINISH.z - 7, FINISH.z + 9, z));
}

// ---------- the town square ----------
// The trodden ground between the lodge and the hatch. The visitor's rider stands here whenever nobody is riding.
export const SQUARE = { x: -65.5, z: 1456.8, a: -.65 };
// Framing heights include the model's 1.15 scale and room for helmet accessories.
export const SHOWCASE = {
  full: { height: .99, span: 2.99, pitch: -.14 },
  head: { height: 1.83, span: 1.08, pitch: -.07 },
  gear: { height: .22, span: 2.2, pitch: -.66 }
};

// ---------- where the camera stands ----------
// pos: x, metres above the snow, z. look: a point in the world (its height is metres above the snow there too).
export const VIEWS = {
  title: { pos: [-96, 20, 1404], look: [-61, 6.2, 1452], fov: 52,
    tall: { pos: [-66, 14, 1418], look: [-70, 6, 1452], fov: 56 } },
  plaza: { pos: [-69, 5, 1470], look: [-70, 2.4, 1450], fov: 66 },
  lodge: { pos: [-69, 2.5, 1451.5], look: [-58, 3.1, 1455], fov: 58 },
  shelf: { pos: [-65, 1.8, 1464], look: [-59, 1.5, 1463.4], fov: 50 },
  story: { pos: [-76, 1.8, 1465], look: [CABIN.x, 2.3, CABIN.z], fov: 50 },
  // close to your rider. On a wide screen the rider stands left of the card, on an upright one above it.
  square: { pos: [SQUARE.x - 4.4, 1.5, SQUARE.z + 5.4], look: [SQUARE.x + 1.1, 0.8, SQUARE.z + 0.9], fov: 42,
    tall: { pos: [SQUARE.x - 3.6, 1.1, SQUARE.z + 4.6], look: [SQUARE.x, -0.62, SQUARE.z], fov: 50 } },
  chair: { pos: [-78, 2, 1449], look: [-88, 4, 1437], fov: 56 },
  top: { pos: [18.3, 2.2, 50], look: [-160, 250, 1300], fov: 58 },
  gate: { pos: [37.4, 1.9, 90.2], look: [45.75, 2.1, 100], fov: 56 }   // behind the hut, on the line through the gate, with the board on your left
};
export { FINISH };
