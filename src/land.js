import { clamp, drop, ease, heading, mix, position, width } from './course.js';

function hash(x, y) {
  let m = Math.imul(x, 1597334677) ^ Math.imul(y, 3812015801);
  m = Math.imul(m ^ m >>> 16, 2246822519);
  return ((m ^ m >>> 13) >>> 0) / 4294967296;
}

export function noise(x, z, scale) {
  x /= scale;
  z /= scale;
  const i = Math.floor(x), j = Math.floor(z);
  const a = ease(0, 1, x - i), b = ease(0, 1, z - j);
  return mix(mix(hash(i,j), hash(i+1,j), a), mix(hash(i,j+1), hash(i+1,j+1),a), b);
}

// An eroded caldera with a broken rim and long radial drainage channels.
export const summit = [-242, -3120];
function volcano(x, z) {
  const u = x - summit[0], v = z - summit[1], r = Math.hypot(u, v);
  if (r > 1940) return -600;
  const a = Math.atan2(v,u), b = a + .04 * Math.sin(4*a+r*.003);
  const gullies = Math.abs(Math.sin(17*b + .8*Math.cos(23*a))) +
    .55*Math.abs(Math.sin(39*b + Math.sin(9*a))) + .24*Math.abs(Math.sin(81*b));
  const cone = 1004 * (1-clamp((r-161)/1780,0,1)) ** 1.64;
  const crest = Math.min(1, r/148)**2;
  return -356 + cone - 103*(1-crest) + crest * (11*Math.sin(7*a+.6) + 26*(gullies-1.1)*ease(120,590,r)
    + 36*(noise(x,z,127)-.5) + 16*(noise(x,z,49)-.5)) * (1-ease(760,1780,r));
}

export function rangeAt(x, z) {
  const front = Math.hypot(x*.94, z+150);
  const warp = 320*(noise(x,z,670)-.5) + 117*(noise(x,z,216)-.5);
  const east = x + warp - 3290 - .28*z;
  const west = -x - 1460 + .26*z + warp;
  const spine = Math.min(Math.abs(east), Math.abs(west), Math.abs(z-1490-warp), Math.abs(z+4220-warp));
  const ridges = 1 - ease(0, 1390, spine);
  const rugged = (1-Math.abs(2*noise(x+warp,z,522)-1))*.59 + noise(x,z,321)*.41;
  const shoulders = ease(830,2050,front) * (.16 + .84*ridges);
  const relief = (noise(x,z,96)-.5)*119 + (noise(x,z,41)-.5)*49 + (noise(x,z,21)-.5)*24;
  const hills = -358 + shoulders*(423 + 735*rugged - .31*spine + relief) +
    (noise(x,z,358)-.5)*101 + (noise(x,z,174)-.5)*55;
  const near = 318*(1-ease(180,845,front)) - Math.max(0,x)*.11 + 29*Math.sin(z*.012) + .27*relief;
  const basin = -335 + near + Math.min(0, z+165)*.16;
  // A second, lower spur crosses the valley in front of the main divide.
  const spur = 294 - .59*Math.abs(x-2210-.5*z+warp*.45) - 348*noise(x,z,559)
    - .24*Math.abs(z+90) + .52*relief;
  return Math.max(volcano(x,z), hills, basin, spur);
}

// Project onto the real arc rather than a straight cut across the mountain.
// Only the inner apron needs metre-scale sampling.
const spine = [];
for (let s = -96; s <= 1216; s += 4) {
  const [x,,z] = position(s,0), a = heading(s);
  spine.push({ x, z, s, sn: Math.sin(a), cs: Math.cos(a) });
}
export function local(x, z) {
  let best = Infinity, j;
  const start = x > 260 ? Math.max(0, Math.floor((x+143)/4)) : 0;
  const end = Math.min(spine.length, Math.ceil((Math.max(0,x)+440)/4));
  for (let i = start; i < end; i++) {
    const p = spine[i], d = (x-p.x)**2 + (z-p.z)**2;
    if (d < best) { best = d; j = p; }
  }
  if (!j) return null;
  const dx = x-j.x, dz = z-j.z;
  return { s: j.s+clamp(dx*j.sn-dz*j.cs,-2,2), x: dx*j.cs+dz*j.sn, distance: Math.sqrt(best) };
}

function apron(s, x, distance, alpine, ground, wind) {
  const edge = Math.abs(x)-width(s,alpine);
  const island = ease(346,393,s)*(1-ease(669,730,s))*ease(3,0,Math.abs(x));
  const bank = ease(-.38,11,edge) * (.65 + 2.95*wind + .56*Math.sin(.28*s+.87*x))
    + ease(10,38,edge) * (3+8*wind) * ease(105,185,s);
  const height = -drop(s,alpine) + 1.37*island + bank;
  return mix(height,ground,ease(29,109,distance));
}

export function sample(x, z) {
  const ground = rangeAt(x,z);
  if (x < -112 || x > 1210 || z < -346 || z > 110) return [ground,0,0,0,0];
  const p = local(x,z);
  if (!p || p.distance > 110) return [ground,0,0,0,0];
  const wind = noise(x,z,11), h = upper => apron(p.s,p.x,p.distance,upper,ground,wind);
  const groom = ease(-.3,3.8,width(p.s)-Math.abs(p.x)) *
    (1-ease(339,383,p.s)*(1-ease(670,725,p.s))*ease(4,1,Math.abs(p.x)));
  const y = h(false);
  return [y, p.s < 136 ? h(true)-y : 0, p.x, p.s, groom];
}
