// The mountain itself: one continuous heightfield, skied down the -Z axis.
// `d` is metres down the hill, `u` is metres right of the middle of the run.
import { TAU, clamp, curve, ease, mix, noise, random } from './math.js';

export const BACK = -110, FINISH = 2270, END = 2700;

export const ZONES = [
  { d: -200, name: 'Summit bowl' },
  { d: 545, name: 'Birch glades' },
  { d: 1130, name: 'The rollers' },
  { d: 1745, name: 'Lantern trail' },
  { d: FINISH, name: 'Home' }
];
export const zoneAt = d => ZONES.findLastIndex(z => d >= z.d);

export const grade = curve([[BACK, .02], [-30, .06], [30, .34], [300, .31], [520, .25], [1090, .235], [1180, .28],
  [1660, .27], [1760, .2], [1880, .25], [2170, .235], [2290, .02], [2320, 0], [END, 0]]);
const bend = d => (.4 * Math.sin(d / 148) + .17 * Math.sin(d / 61 + 1)) * ease(30, 230, d) * (1 - ease(1880, 2050, d));

// Integrated once at load: how far down, and how far across, the run has gone.
const STEP = 2, dropTable = [], centreTable = [];
for (let d = BACK, y = 0, x = 0; d <= END + 8; d += STEP) {
  dropTable.push(y);
  centreTable.push(x);
  for (let i = 0; i < 4; i++) {
    y += grade(d + (i + .5) * STEP / 4) * STEP / 4;
    x += Math.sin(bend(d + (i + .5) * STEP / 4)) * STEP / 4;
  }
}
function lookup(table, d) {
  const t = clamp((d - BACK) / STEP, 0, table.length - 1.001), i = Math.floor(t);
  return mix(table[i], table[i + 1], t - i);
}
export const drop = d => lookup(dropTable, d);
export const centre = d => lookup(centreTable, d);
export const fallLine = d => (centre(d + 6) - centre(d - 6)) / 12;

export const halfWidth = curve([[0, 46], [430, 40], [590, 31], [1080, 30], [1180, 27], [1660, 26], [1770, 15],
  [1870, 16], [1990, 32], [2200, 36], [2300, 48], [END, 60]]);
const bankLeft = curve([[0, .85], [480, .9], [620, .6], [1130, .7], [1700, .75], [2000, .5], [2260, .16], [END, .16]]);
const bankRight = curve([[0, .7], [480, .8], [620, .42], [1080, .3], [1200, -.55], [1640, -.5], [1760, .6], [2000, .45], [2260, .16], [END, .16]]);
const swell = curve([[-40, .3], [90, 2.5], [470, 2.3], [600, 1.35], [1100, 1.2], [1200, .85], [1700, .9], [2000, 1.25], [2180, .7], [2280, 0], [END, 0]]);
const ripple = curve([[-20, .1], [60, .3], [500, .34], [1100, .3], [1200, .16], [1700, .2], [2200, .2], [2270, 0], [END, 0]]);

// The skier's line: long linked turns that find every lip and gap in the trees.
export const line = d => 11 * Math.sin(d / 37) * ease(20, 140, d) * (1 - ease(2060, 2230, d)) * mix(1, .62, ease(1690, 1790, d) * (1 - ease(1880, 1990, d)));

// Wind-built lips. Each ramps up gently, then falls away into a landing.
export const LIPS = [
  [262, 1.9, 12], [436, 2.4, 14], [812, 1.9, 10], [1018, 1.7, 10], [1206, 2.4, 13], [1300, 2.7, 12],
  [1402, 3, 13], [1516, 4.6, 14], [1622, 2.6, 13], [1652, 2, 13], [2012, 2.6, 16]
].map(([d, h, w]) => ({ d, h, w, u: line(d) }));
const RUNUP = 22, FALL = 8;

function lips(u, d) {
  let y = 0;
  for (const lip of LIPS) {
    const s = d - lip.d;
    if (s < -RUNUP || s > FALL) continue;
    const across = 1 - ease(lip.w * .55, lip.w * 1.5, Math.abs(u - lip.u));
    const t = s < 0 ? (s + RUNUP) / RUNUP : 0;
    y += lip.h * across * (s < 0 ? t * t : 1 - ease(0, FALL, s));
  }
  return y;
}

function side(e, bank) {
  if (e <= 0) return 0;
  const rise = e * e / (e + 13) * .6;
  return bank >= 0 ? bank * 40 * (1 - Math.exp(-rise / 40)) : bank * rise;
}

export function height(x, z) {
  const d = -z, u = x - centre(d), a = Math.abs(u), e = a - halfWidth(d);
  const bank = u < 0 ? bankLeft(d) : bankRight(d);
  const open = 1 - ease(520, 700, d);
  let y = -drop(d) + side(e, bank);
  // The open bowl is a shallow scoop, so gravity always brings you home.
  y += (.0019 * open + .0007) * Math.min(a, 90) ** 2 * (1 - ease(2200, 2290, d));
  // Where the hill falls away, a wind lip marks the edge.
  if (bank < 0) y -= bank * 2.8 * Math.exp(-(((e - 1) / 5) ** 2));
  y += (noise(x / 44, z / 44) - .5) * 2 * swell(d) * mix(1, 2.2, ease(0, 60, e));
  y += (noise(x / 15.5 + 40, z / 15.5) - .5) * 2 * ripple(d) * mix(1, 2.6, ease(0, 30, e));
  return y + lips(u, d);
}

export function normal(x, z, out = {}, r = .6) {
  const gx = (height(x + r, z) - height(x - r, z)) / (2 * r);
  const gz = (height(x, z + r) - height(x, z - r)) / (2 * r);
  const n = 1 / Math.hypot(gx, gz, 1);
  out.gx = gx; out.gz = gz; out.x = -gx * n; out.y = n; out.z = -gz * n;
  return out;
}

export const PINE = 0, BIRCH = 1, RIME = 2;

// Clearings for the village, so no tree grows through a roof.
export const VILLAGE = { d: 2352, reach: 74 };

function plant() {
  const rng = random(20180201), trees = [], cells = new Map();
  const near = (x, z, gap) => {
    const i = Math.floor(x / 12), j = Math.floor(z / 12);
    for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) {
      for (const t of cells.get(a + ',' + b) ?? []) if (Math.hypot(t.x - x, t.z - z) < gap) return true;
    }
    return false;
  };
  const add = (kind, x, z, h, inRun) => {
    const tree = { kind, x, z, y: height(x, z), h, r: kind === BIRCH ? .26 : .42, yaw: rng() * TAU, tint: rng(), d: -z, inRun };
    trees.push(tree);
    const key = Math.floor(x / 12) + ',' + Math.floor(z / 12);
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(tree);
  };

  // Trees you ski between. The best line is always left open.
  for (let d = 560; d < 1120; d += 3.1) {
    for (let k = 0; k < 2; k++) {
      const w = halfWidth(d), u = (rng() * 2 - 1) * (w - 1), x = centre(d) + u, z = -d;
      const lane = Math.abs(u - line(d)), edge = ease(4, w, Math.abs(u));
      if (lane < 5.4 || rng() > .4 + .6 * edge) continue;
      if (LIPS.some(l => d > l.d - 26 && d < l.d + 34 && Math.abs(u - l.u) < l.w + 2)) continue;
      if (near(x, z, 7.6)) continue;
      const pine = rng() < .14;
      add(pine ? PINE : BIRCH, x, z, pine ? 8 + 4 * rng() : 9.5 + 5 * rng(), true);
    }
  }

  // The forest either side, thinning out as it climbs away from the run.
  for (let d = BACK + 4; d < END; d += 5.6) for (let u = -228; u < 228; u += 5.6) {
    const jd = d + (rng() - .5) * 5.2, ju = u + (rng() - .5) * 5.2, a = Math.abs(ju), w = halfWidth(jd), e = a - w;
    const roll = rng(), sort = rng(), size = rng();
    if (e < 4) continue;
    if (Math.abs(jd - VILLAGE.d) < VILLAGE.reach && a < 78) continue;
    if (jd > 2230 && a < 50) continue;
    const x = centre(jd) + ju, z = -jd;
    const alpine = 1 - ease(400, 640, jd), grove = noise(x / 34 + 9, z / 34);
    const open = ju > 0 ? ease(1150, 1230, jd) * (1 - ease(1630, 1720, jd)) : 0;
    let density = mix(.74, .4, ease(30, 130, e)) * (grove > .4 ? 1 : .42);
    density *= mix(1, .045 + .5 * ease(.62, .8, grove) * ease(8, 40, e), alpine) * mix(1, .55, open);
    if (roll > density) continue;
    if (near(x, z, e < 16 ? 4.6 : 3.8)) continue;
    let kind = PINE;
    if (alpine > .55) kind = RIME;
    else if (jd > 545 && jd < 1180 && e < 40 && sort < .62 * (1 - ease(10, 40, e))) kind = BIRCH;
    else if (sort < .07 && e < 26) kind = BIRCH;
    const h = kind === RIME ? 2.6 + 3.4 * size : kind === BIRCH ? 9 + 6 * size : mix(9, 19, size * .75 + .25 * rng()) * mix(1, .74, alpine);
    add(kind, x, z, h, false);
  }
  return trees.sort((a, b) => a.d - b.d);
}
export const trees = plant();

// Index the trees by distance so skiing and drawing only visit nearby ones.
export function treesFrom(d) {
  let lo = 0, hi = trees.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (trees[mid].d < d) lo = mid + 1; else hi = mid;
  }
  return lo;
}
