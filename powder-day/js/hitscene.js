// Granite in the snow and a rest bench at the top station.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { clamp, smooth } from "./land.js";
import { hook } from "./atmos.js";
import { lineX } from "./park.js";
import { ROCKS } from "./places.js";
import { RUNS } from "./course.js";
import { HITS, RIBS, ribFoot } from "./hits.js";

const ROCK = (() => {
  const flat = new THREE.DataTexture(new Uint8Array([132, 128, 124, 255]), 1, 1);
  flat.needsUpdate = true;
  const U = { uRock: { value: flat }, uRockShape: { value: flat }, uScan: { value: 0 } };
  const ready = loadRockMaps(U);
  return { U, ready };
})();

function loadRockMaps(U) {
  try {
    if (typeof Image === "undefined" && typeof createImageBitmap === "undefined") return Promise.resolve();
    const loader = new THREE.TextureLoader();
    const scan = (name, file, colour) => loader.loadAsync(new URL("../assets/scans/" + file, import.meta.url).href).then((t) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
      if (colour) t.colorSpace = THREE.SRGBColorSpace;
      U[name].value = t;
    });
    return Promise.all([scan("uRock", "rock.webp", true), scan("uRockShape", "rock_shape.webp", false)]).then(() => { U.uScan.value = 1; }, () => {});
  } catch {
    return Promise.resolve();
  }
}

const GRANITE_PARS = /* glsl */`
uniform sampler2D uRock; uniform sampler2D uRockShape; uniform float uScan;
`;
const GRANITE_PATCH = /* glsl */`
{
	vec3 wp = lopWorld();
	vec3 Nw = inverseTransformDirection( normal, viewMatrix );
	vec3 bw = pow( abs( Nw ), vec3( 5.0 ) ); bw /= max( bw.x + bw.y + bw.z, 0.0001 );
	const float PER = 3.2;
	vec3 c = vec3( 0.0 ), s = vec3( 0.0 ); float hh = 0.0;
	if ( bw.x > 0.08 ) { vec3 t = texture2D( uRockShape, wp.zy / PER ).xyz; c += texture2D( uRock, wp.zy / PER ).rgb * bw.x; s += vec3( 0.0, t.y - 0.5, t.x - 0.5 ) * bw.x; hh += t.z * bw.x; }
	if ( bw.y > 0.08 ) { vec3 t = texture2D( uRockShape, wp.xz / PER ).xyz; c += texture2D( uRock, wp.xz / PER ).rgb * bw.y; s += vec3( t.x - 0.5, 0.0, t.y - 0.5 ) * bw.y; hh += t.z * bw.y; }
	if ( bw.z > 0.08 ) { vec3 t = texture2D( uRockShape, wp.xy / PER ).xyz; c += texture2D( uRock, wp.xy / PER ).rgb * bw.z; s += vec3( t.x - 0.5, t.y - 0.5, 0.0 ) * bw.z; hh += t.z * bw.z; }
	float lum = dot( c, vec3( 0.3, 0.59, 0.11 ) );
	c = mix( vec3( lum ), c, 0.3 );
	vec3 granite = mix( vec3( 0.062, 0.06, 0.064 ), vec3( 0.2, 0.185, 0.172 ), 0.45 + 0.55 * vColor.r );
	granite = mix( granite, granite * 0.35 + c * 0.62, uScan );
	s -= Nw * dot( s, Nw );
	Nw = normalize( Nw + s * ( 2.2 * uScan ) );
	float crackNoise = 0.5 + 0.3 * sin( wp.x * 1.15 + wp.z * 0.92 ) * cos( wp.y * 1.65 - wp.x * 0.53 ) + 0.2 * sin( wp.z * 2.4 - wp.y * 1.9 );
	float snowAmt = smoothstep( 0.54, 0.78, Nw.y + ( crackNoise - 0.5 ) * 0.22 + ( 0.5 - hh ) * 0.22 );
	vec3 snowCol = mix( vec3( 0.68, 0.75, 0.84 ), vec3( 0.91, 0.935, 0.965 ), vColor.r );
	diffuseColor.rgb = mix( granite, snowCol, snowAmt );
	roughnessFactor = mix( 0.92, 0.62, snowAmt );
	normal = normalize( ( viewMatrix * vec4( Nw, 0.0 ) ).xyz );
}
`;

function hash3(x, y, z, s) {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + s * 19.19) * 43758.5453;
  return n - Math.floor(n);
}
function noise3(x, y, z, s) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = x - ix, fy = y - iy, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy), uz = fz * fz * (3 - 2 * fz);
  const n = (a, b, c) => hash3(a, b, c, s);
  const x00 = n(ix, iy, iz) + (n(ix + 1, iy, iz) - n(ix, iy, iz)) * ux;
  const x10 = n(ix, iy + 1, iz) + (n(ix + 1, iy + 1, iz) - n(ix, iy + 1, iz)) * ux;
  const x01 = n(ix, iy, iz + 1) + (n(ix + 1, iy, iz + 1) - n(ix, iy, iz + 1)) * ux;
  const x11 = n(ix, iy + 1, iz + 1) + (n(ix + 1, iy + 1, iz + 1) - n(ix, iy + 1, iz + 1)) * ux;
  const y0 = x00 + (x10 - x00) * uy, y1 = x01 + (x11 - x01) * uy;
  return y0 + (y1 - y0) * uz;
}
function fbm3(x, y, z, s) {
  let a = 0, amp = 0.55, f = 1;
  for (let i = 0; i < 4; i++) { a += (noise3(x * f, y * f, z * f, s + i * 17) - 0.5) * amp; amp *= 0.5; f *= 2.07; }
  return a;
}

function paintAO(g) {
  const geo = g.index ? g.toNonIndexed() : g, p = geo.attributes.position, nrm = geo.attributes.normal;
  if (!nrm) geo.computeVertexNormals();
  const n = geo.attributes.normal, rgb = new Float32Array(p.count * 3);
  let y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < p.count; i++) { y0 = Math.min(y0, p.getY(i)); y1 = Math.max(y1, p.getY(i)); }
  const span = Math.max(0.2, y1 - y0);
  for (let i = 0; i < p.count; i++) {
    const h = (p.getY(i) - y0) / span, up = Math.max(0, n.getY(i));
    const ao = clamp(0.38 + 0.42 * h + 0.22 * up - 0.12 * Math.max(0, -n.getY(i)), 0.28, 1);
    rgb[i * 3] = ao; rgb[i * 3 + 1] = ao * 0.98; rgb[i * 3 + 2] = ao * 0.96;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(rgb, 3));
  return geo;
}

function sculptRock(seed, sx, sy, sz) {
  const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const len = Math.hypot(x, y, z) || 1;
    x /= len; y /= len; z /= len;
    const strata = 0.07 * Math.sin(y * 9.4 + seed * 1.7) + 0.035 * Math.sin(y * 18.0 - seed);
    const cleavage = 0.11 * Math.abs(Math.sin((x * 1.7 + z * 1.1 + y * 0.55) * 3.4 + seed));
    const ridge = 1 - Math.abs(fbm3(x * 1.8, y * 1.8, z * 1.8, seed) * 2);
    let r = 0.78 + 0.2 * ridge + strata + cleavage + 0.08 * fbm3(x * 3.4, y * 2.2, z * 3.4, seed + 9);
    if (y < -0.08) {
      const bury = clamp((-0.08 - y) / 0.92, 0, 1);
      r *= 1 + 0.42 * bury;
      y -= 0.55 * bury;
    }
    p.setXYZ(i, x * r * sx, y * r * sy, z * r * sz);
  }
  g.deleteAttribute("uv"); // the granite shader samples in world space
  g.computeVertexNormals();
  return paintAO(g);
}

function placeGeo(g, x, y, z, yaw) {
  return g.rotateY(yaw).translate(x, y, z);
}

function clusterAt(parts, G, x, z, yaw, r, high, seed) {
  const y = G(x, z), sink = 1.5 + 0.35 * hash3(x, z, seed, 3);
  parts.push(placeGeo(sculptRock(seed, r * 0.92, high * 0.72, r * 0.84), x, y + high * 0.28 - sink * 0.18, z, yaw));
  const nTalus = 1 + (hash3(seed, z, x, 5) > 0.45 ? 1 : 0);
  for (let i = 0; i < nTalus; i++) {
    const a = yaw + 1.3 + i * 2.1, d = r * (0.72 + 0.18 * i), tx = x + Math.sin(a) * d, tz = z + Math.cos(a) * d;
    const tr = r * (0.34 + 0.1 * hash3(i, seed, z, 8)), th = high * (0.32 + 0.08 * i);
    parts.push(placeGeo(sculptRock(seed + 11 + i * 5, tr, th, tr * 0.9), tx, G(tx, tz) + th * 0.12 - 1.15, tz, a));
  }
}

// Facets break along a shared bedding plane. The first and last rows
// and both ends are buried. Every vertex samples the actual snow face.
function escarpment(j, G) {
  const pos = [], bands = [-0.18, 0.12, 0.34, 0.52, 0.81, 1.08];
  const vertex = (i, b) => {
    const d = -6 + 21 * i / 32, t = bands[b], edge = Math.min(i, 32 - i);
    const ledge = Math.sin(d * 0.82 + j.z) + 0.5 * Math.sin(d * 2.65 - j.z);
    const rim = j.z - (1 + 0.7 * Math.sin(0.8 * d + j.z)) * smooth(1, d < 0 ? 7 : 17, Math.abs(d));
    const z = rim + j.tail * t + ledge * 0.14;
    const x = lineX(j, z) + j.across * d;
    const face = Math.sin(Math.PI * clamp(t, 0, 1)) * smooth(0, 5, edge);
    const h = face * (0.61 + 0.18 * ledge + 0.13 * Math.sin(b * 4 + d)) - 0.21;
    return [x, G(x, z) + h, z];
  };
  for (let i = 0; i < 32; i++) for (let b = 0; b < bands.length - 1; b++) {
    const a = vertex(i,b), c = vertex(i+1,b+1), l = vertex(i,b+1), r = vertex(i+1,b);
    if (j.across > 0) pos.push(...a,...l,...r, ...r,...l,...c);
    else pos.push(...a,...r,...l, ...r,...c,...l);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  return paintAO(g);
}

// A strip of exposed granite in the lee of each wind lip. Break it into
// angled courses, fading through the snow at either end and in the gullies.
function ribFace(r, G) {
  const pos = [], snow = [], steps = Math.ceil((r.end - r.start) / .85), bands = 7;
  const point = (i, j) => {
    const t = j / bands, z = r.start + (r.end - r.start) * i / steps + .32 * Math.sin(t * 5 + i * .57);
    const toe = ribFoot(r, z);
    const x = RUNS.gate.centre(z) + r.side * (toe + r.width * (t * 1.3 - .15));
    const depth = Math.sin(Math.PI * t) * smooth(0, 14, Math.min(i, steps - i));
    const seam = .48 + .23 * Math.sin(z * .51 + 2.8 * t) + .11 * Math.cos(i * 1.75 + t) + .12 * Math.sin(j * 2.4);
    const exposed = depth * seam - .22;
    return [x, G(x, z) + exposed, z, 1 - smooth(.02, .19, exposed)];
  };
  const add = ([x,y,z,cover]) => { pos.push(x,y,z); snow.push(cover); };
  let prev;
  for (let i = 0; i <= steps; i++) {
    const row = Array.from({ length: bands + 1 }, (_, j) => point(i, j));
    if (prev) for (let j = 0; j < bands; j++) {
      const a = prev[j], b = row[j], c = row[j+1], d = prev[j+1];
      if (r.side === 1) { add(a); add(b); add(d); add(b); add(c); add(d); }
      else { add(a); add(d); add(b); add(b); add(d); add(c); }
    }
    prev = row;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  // Round the snow at the seam without moving the granite. The material
  // settles snow on upward-facing surfaces, leaving the high facets bare.
  geometry.computeVertexNormals();
  const normal = geometry.attributes.normal, v = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < snow.length; i++) {
    if (!snow[i]) continue;
    v.fromBufferAttribute(normal, i).lerp(up, .8 * snow[i]).normalize();
    normal.setXYZ(i, v.x, v.y, v.z);
  }
  return paintAO(geometry);
}

// Sculpted granite and cliff bands. Rocks carry baked AO in vertex colour.
function mountainDetails(G) {
  const rocks = RIBS.map(r => ribFace(r, G));
  for (const r of ROCKS) clusterAt(rocks, G, r.x, r.z, r.yaw, r.r, r.high * 0.72, r.z * 0.37 + r.x);
  for (const j of HITS) rocks.push(escarpment(j, G));
  return mergeGeometries(rocks, false);
}

function restBench(G) {
  const parts = [], colour = new THREE.Color();
  function paint(geo, tint) {
    const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position;
    const rgb = new Float32Array(p.count * 3);
    colour.set(tint);
    for (let i = 0; i < p.count; i++) colour.toArray(rgb, i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(rgb, 3));
    parts.push(g);
  }
  const x = 7, z = 55, y = G(x, z), timber = 0x7e4931;
  const plank = (dx, dy, dz, w, h, d, c = timber) => paint(new THREE.BoxGeometry(w, h, d).translate(x + dx, y + dy, z + dz), c);
  for (const d of [-1.05, 1.05]) plank(d, 0.13, 0, 0.16, 0.7, 0.48);
  for (const d of [-0.2, 0, 0.2]) plank(0, 0.49, d, 2.65, 0.095, 0.18);
  plank(0, 0.57, 0, 2.57, 0.08, 0.52, 0xf3f8ff);
  for (const d of [2, 3.6]) plank(d, 0.5, 0, 0.1, 1.8, 0.12);
  for (const h of [0.35, 1.14]) plank(2.8, h, 0, 1.8, 0.14, 0.08);
  for (let i = 0; i < 8; i++) {
    const h = 1.95 + Math.sin(i * 4) * 0.18;
    paint(new THREE.CylinderGeometry(0.024, 0.034, h, 6).rotateZ(-0.09).translate(x + 2.22 + i * 0.16, y + h / 2, z - 0.1), i % 2 ? 0xb9975a : 0xc73529);
  }
  return mergeGeometries(parts, false);
}

export function hitscene(ctx) {
  const G = ctx.groundAt, group = new THREE.Group(); group.name = "hits"; ctx.scene.add(group);
  function build() {
    const built = { rock: mountainDetails(G), camp: restBench(G) };
    const granite = hook(new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0.02, vertexColors: true }), {
      key: "hits-granite", defines: { LOP_NO_FLOOR: "" }, uniforms: ROCK.U,
      patch(sh) {
        sh.fragmentShader = sh.fragmentShader
          .replace("#include <common>", "#include <common>\n" + GRANITE_PARS)
          .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n" + GRANITE_PATCH);
      }
    });
    const details = new THREE.Mesh(built.rock, granite);
    details.name = "basalt and cornices"; details.castShadow = details.receiveShadow = true;
    group.add(details);
    const camp = new THREE.Mesh(built.camp, hook(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.91 }), { key: "hits-camp", defines: { LOP_NO_FLOOR: "" } }));
    camp.name = "rest bench"; camp.castShadow = camp.receiveShadow = true;
    group.add(camp);
  }
  return {
    name: "hits",
    stats: { rocks: ROCKS.length, hits: HITS.length, hazards: 0, logs: 0, flags: 0 },
    ready: ROCK.ready.then(build)
  };
}
