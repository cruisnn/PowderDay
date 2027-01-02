// The slopestyle course as you see it: the steel, the dye lines, the nets and banners, the start gate, the finish arch,
// the judges' tower and the scoreboard. park.js says where everything is and how it rides. This file only draws it.
// It all bends down the hill with the course. Everything that stands up stands on the far side, behind the berm: on the groomed
// run's side there is only the ridge of snow, and you can ride over that wherever you like. Nets stand only where a course has them, at
// the start, beside the jumps and round the corral. The rest of the mountain is open.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { clamp, lerp } from "./land.js";
import { hook } from "./atmos.js";
import { board, line, pair } from "./assets.js";
import { PARK, CORRAL, DROP, STEEL, BANKS, JUMPS, SPINE, steelTop, SECTIONS, STAGE, WORDS, parkX, lineX } from "./park.js";
import { PIPE } from "./pipe.js";
import { LINES, routeX } from "./lines.js";
import { rightLimit } from "./course.js";
import { TOKENS } from "../../shared/content.js";

const C = {
  ink: TOKENS.obsidianPeak, night: TOKENS.hokkaidoNight, slate: TOKENS.alpineSlate, frost: TOKENS.birchFrost, snow: TOKENS.powderWhite,
  blue: TOKENS.glacierBluebird, cyan: TOKENS.sprayCyan, alu: "#c3ccd4", steel: "#e6ecf1", glass: "#12283f"
};
const BRAND = "LOVE OF POWDER", GAME = "POWDER DAY";

// ---------- putting pieces together ----------
// Everything is collected by what it is made of and becomes one mesh for each. Points are in the world's own metres.
const Z = new THREE.Vector3(0, 0, 1), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _o = new THREE.Object3D(), _c = new THREE.Color();
function maker(O) {
  const lists = new Map();
  const add = (bucket, g, hex) => {
    const n = g.attributes.position.count, c = new Float32Array(n * 3);
    _c.set(hex);
    for (let i = 0; i < n; i++) { c[3 * i] = _c.r; c[3 * i + 1] = _c.g; c[3 * i + 2] = _c.b; }
    g.setAttribute("color", new THREE.BufferAttribute(c, 3));
    if (!lists.has(bucket)) lists.set(bucket, []);
    lists.get(bucket).push(g);
  };
  // lay something made along z between two points
  const between = (g, a, b) => {
    _a.set(a[0], a[1], a[2]); _b.set(b[0], b[1], b[2]);
    _o.position.copy(_a).add(_b).multiplyScalar(0.5).sub(O);
    _o.quaternion.setFromUnitVectors(Z, _d.copy(_b).sub(_a).normalize());
    _o.updateMatrix();
    return g.applyMatrix4(_o.matrix);
  };
  const far = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const M = {
    tube(bucket, a, b, r, hex, sides = 6, open = true) {
      const len = far(a, b);
      if (len > 1e-3) add(bucket, between(new THREE.CylinderGeometry(r, r, len, sides, 1, open).rotateX(Math.PI / 2), a, b), hex);
    },
    bar(bucket, a, b, w, h, hex) {
      const len = far(a, b);
      if (len > 1e-3) add(bucket, between(new THREE.BoxGeometry(w, h, len), a, b), hex);
    },
    slab(bucket, x, y, z, w, h, d, yaw, hex) { add(bucket, new THREE.BoxGeometry(w, h, d).rotateY(yaw).translate(x - O.x, y - O.y, z - O.z), hex); },
    ball(bucket, p, r, hex) { add(bucket, new THREE.SphereGeometry(r, 10, 6).translate(p[0] - O.x, p[1] - O.y, p[2] - O.z), hex); },
    // four corners, anticlockwise as you look at its face
    quad(bucket, bl, br, tr, tl, hex, u0 = 0, u1 = 1, v0 = 0, v1 = 1) {
      const p = new Float32Array(12), n = new Float32Array(12), pts = [bl, br, tr, tl];
      for (let i = 0; i < 4; i++) { p[3 * i] = pts[i][0] - O.x; p[3 * i + 1] = pts[i][1] - O.y; p[3 * i + 2] = pts[i][2] - O.z; }
      _a.set(br[0] - bl[0], br[1] - bl[1], br[2] - bl[2]); _b.set(tl[0] - bl[0], tl[1] - bl[1], tl[2] - bl[2]); _d.crossVectors(_a, _b).normalize();
      for (let i = 0; i < 4; i++) { n[3 * i] = _d.x; n[3 * i + 1] = _d.y; n[3 * i + 2] = _d.z; }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(p, 3));
      g.setAttribute("normal", new THREE.BufferAttribute(n, 3));
      g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array([u0, v0, u1, v0, u1, v1, u0, v1]), 2));
      g.setIndex([0, 1, 2, 0, 2, 3]);
      add(bucket, g, hex);
    },
    // a square lattice truss, the kind a stage is hung from
    truss(a, b, size, hex, r = 0.03) {
      const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length(); d.normalize();
      const u = new THREE.Vector3().crossVectors(d, Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize(), v = new THREE.Vector3().crossVectors(d, u).normalize();
      const h = size / 2, at = (i, t) => {
        const su = i === 0 || i === 3 ? -h : h, sv = i < 2 ? -h : h;
        return [a[0] + d.x * t + u.x * su + v.x * sv, a[1] + d.y * t + u.y * su + v.y * sv, a[2] + d.z * t + u.z * su + v.z * sv];
      };
      for (let i = 0; i < 4; i++) M.tube("steel", at(i, 0), at(i, len), r, hex, 6);
      const n = Math.max(1, Math.round(len / size)), step = len / n;
      for (let k = 0; k <= n; k++) for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        M.tube("steel", at(i, k * step), at(j, k * step), r * 0.6, hex, 4);
        if (k < n) M.tube("steel", at(k % 2 ? j : i, k * step), at(k % 2 ? i : j, (k + 1) * step), r * 0.6, hex, 4);
      }
    },
    mesh(bucket, material, cast = true) {
      const list = lists.get(bucket);
      if (!list || !list.length) return null;
      const g = mergeGeometries(list, false);
      for (const x of list) x.dispose();
      const m = new THREE.Mesh(g, material);
      m.castShadow = cast; m.receiveShadow = true; m.name = "course " + bucket;
      return m;
    }
  };
  return M;
}

// the safety net between the banners: a blue mesh with a tape along the top and the bottom
function netTexture() {
  const cv = document.createElement("canvas"); cv.width = 256; cv.height = 256;
  const g = cv.getContext("2d");
  g.fillStyle = "rgba(20, 150, 212, 0.16)"; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = "rgba(20, 150, 212, 0.95)"; g.lineWidth = 2.6;
  for (let i = -256; i < 512; i += 21.333) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 256, 256); g.stroke();
    g.beginPath(); g.moveTo(i + 256, 0); g.lineTo(i, 256); g.stroke();
  }
  g.fillStyle = "rgba(243, 247, 251, 0.98)"; g.fillRect(0, 0, 256, 14); g.fillRect(0, 242, 256, 14);
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace; map.wrapS = THREE.RepeatWrapping; map.anisotropy = 8;
  return map;
}

export function course(ctx) {
  const G = ctx.groundAt;
  const O = new THREE.Vector3(parkX(760), G(parkX(760), 760), 760);
  const group = new THREE.Group(); group.name = "course"; group.position.copy(O); ctx.scene.add(group);
  const lamps = ctx.lamps || (ctx.lamps = []);
  const show = { run: -1, total: 0, name: "", pts: 0 };
  let screen = null, seen = "", glow = null, amber = null, fabric = null;
  const put = (mesh, x, y, z, yaw) => { mesh.position.set(x - O.x, y - O.y, z - O.z); mesh.rotation.y = yaw; mesh.castShadow = true; group.add(mesh); return mesh; };
  const twin = (face) => new THREE.Mesh(face.geometry, face.material);      // the same face again, for its other side

  function build() {
    const M = maker(O);

    // ---------- the steel ----------
    for (const j of STEEL) {
      const route = LINES.find(l => l.id === j.track).color;
      const n = Math.max(2, Math.round(j.len / 0.25)), P = [];
      for (let i = 0; i <= n; i++) { const s = j.len * i / n, x = lineX(j, j.z + s), g = G(x, j.z + s); P.push([x, g + steelTop(j, j.z + s), j.z + s, g]); }
      // where it bends: straight lengths are one piece
      const K = [0];
      for (let i = 1; i < n; i++) if (j.bow && i % 4 === 0 || Math.abs((P[i + 1][1] - P[i][1]) - (P[i][1] - P[i - 1][1])) > 2e-3) K.push(i);
      K.push(n);
      if (j.kind === "culvert") {
        // The top of each rib is the same ridge the binding slides on.
        const centre = (p,dy=0) => [p[0],p[1]-1.45+dy,p[2]];
        for (let i=0; i<n; i+=2) {
          const a=P[i], b=P[Math.min(i+2,n)];
          M.tube("steel",centre(a),centre(b),1.39,C.slate,32);
          M.tube("steel",centre(a),centre(P[i+1]),1.45,C.alu,32);
        }
        for(const i of [0,n]) {
          const end = centre(P[i]), out = [...end]; out[2] += i ? .15 : -.15;
          M.tube("paint",end,out,1.45,route,32);
          M.tube("paint",centre(P[i? n-5 : 5]),centre(P[i?n-4:4]),1.36,C.ink,32,false);
        }
        continue;
      }
      if (j.kind === "cannon" || j.kind === "polejam") {
        const body = j.kind === "cannon", rad = j.radius;
        const end = i => [P[i][0], P[i][1]-rad, P[i][2]];
        const a=end(0), b=end(n);
        M.tube("paint",a,b,rad,body?C.night:route,24);
        const at = t => a.map((v,i)=>lerp(v,b[i],t));
        for (const t of [.02,.14,.81,.96]) M.tube("paint",at(t),at(t+.035),rad+.045,body ? C.blue : C.cyan,24,false);
        M.tube("paint",at(.993),b,rad-.02,C.ink,24,false);
        if (!body) {
          M.tube("paint",at(-.46),a,rad,route,18,false);
          M.truss([a[0],G(a[0],a[2])-.16,a[2]],at(.09),.23,C.slate);
        }
        if(body) for(const t of [.15,.53,.76]) {
          const q=at(t), y=G(q[0],q[2]);
          for(const sign of [-1,1]) {
            const foot=[q[0]+sign*.87,y-.15,q[2]];
            M.truss(foot,[q[0],q[1]-.21,q[2]],.19,C.slate,.022);
            M.slab("paint",foot[0],y,foot[2],.62,.22,.69,0,route);
          }
        }
        continue;
      }
      if(j.tier) for(let i=0;i<=n;i+=8) {
        const [x,y,z,g]=P[i];
        for(const side of [-1,1]) M.bar("paint",[x+side*.58,g-.08,z],[x,y-.1,z],.1,.1,"#ec8d23");
      }
      if (j.stairs) {
        // Horizontal treads with exposed downhill risers. Shear the sides
        // along the rail so both stair flights fit their angled hubbas.
        // A high-contrast end plate keeps the narrow centre bar visible
        // between the ledges when the approach is directly head-on.
        const [x0,y0,z0] = P[0];
        M.slab("paint",x0,y0-.37,z0,.31,.58,.12,Math.atan(j.m),C.night);
        for (const d of [.21,.35]) M.slab("paint",x0,y0-d,z0-.065,.3,.073,.018,Math.atan(j.m),"#ff7819");
        const dz = j.len / j.stairs, w = 3.35;
        for (let k = 0; k < j.stairs; k++) {
          const z = j.z + k * dz, x = lineX(j, z), x1 = lineX(j, z + dz);
          const y = G(x, z), bottom = G(x1, z + dz);
          const left = [x1 - w, y, z + dz], right = [x1 + w, y, z + dz];
          M.quad("paint", [x - w, y, z], left, right, [x + w, y, z], k % 2 ? "#b8c0c7" : "#a5b0ba");
          M.quad("paint", [x1 - w, bottom, z + dz], [x1 + w, bottom, z + dz], right, left, C.slate);
          M.bar("steel", left, right, 0.047, 0.045, C.alu);
        }
      }
      if (j.kind === "hubba" || j.kind === "box") {
        const w = j.hw;
        for (let i = 0; i < n; i++) {
          const a = P[i], b = P[i + 1];
          M.quad("paint", [a[0] + w, a[1], a[2]], [a[0] - w, a[1], a[2]], [b[0] - w, b[1], b[2]], [b[0] + w, b[1], b[2]], j.kind === "box" ? C.night : C.frost);       // the sheet you slide on
          for (const sg of [-1, 1]) {
            const L = sg > 0 ? b : a, R = sg > 0 ? a : b, xl = L[0] + sg * w, xr = R[0] + sg * w;
            M.quad("paint", [xl, L[1] - 0.08, L[2]], [xr, R[1] - 0.08, R[2]], [xr, R[1], R[2]], [xl, L[1], L[2]], C.snow);
            M.quad("paint", [xl, L[3] - 0.3, L[2]], [xr, R[3] - 0.3, R[2]], [xr, R[1] - 0.08, R[2]], [xl, L[1] - 0.08, L[2]], j.kind === "box" ? route : "#8c979f");
          }
        }
        const a = P[0], b = P[n];
        M.quad("paint", [a[0] + w, a[3] - 0.3, a[2]], [a[0] - w, a[3] - 0.3, a[2]], [a[0] - w, a[1], a[2]], [a[0] + w, a[1], a[2]], C.night);
        M.quad("paint", [b[0] - w, b[3] - 0.3, b[2]], [b[0] + w, b[3] - 0.3, b[2]], [b[0] + w, b[1], b[2]], [b[0] - w, b[1], b[2]], C.night);
        // steel coping down both edges
        for (const sg of [-1, 1]) for (let k = 0; k < K.length - 1; k++) {
          const p = P[K[k]], q = P[K[k + 1]], xp = p[0] + sg * (w - 0.02), xq = q[0] + sg * (w - 0.02);
          M.tube("steel", [xp, p[1] - 0.012, p[2]], [xq, q[1] - 0.012, q[2]], 0.032, C.steel, 8);
          M.ball("steel", [xp, p[1] - 0.012, p[2]], 0.032, C.steel);
          if (k === K.length - 2) M.ball("steel", [xq, q[1] - 0.012, q[2]], 0.032, C.steel);
        }
      } else {
        const pipe = j.id === "kink" || j.id === "gap-down";
        const frame = j.stairs || j.id === "a-frame" || j.id === "rainbow" || j.kind === "srail";
        const r = j.kind === "srail" ? .12 : pipe ? 0.16 : frame ? .107 : .075;
        for (let k = 0; k < K.length - 1; k++) {
          const p = P[K[k]], q = P[K[k + 1]];
          M.tube("steel", [p[0], p[1] - r, p[2]], [q[0], q[1] - r, q[2]], r, pipe ? C.slate : C.steel, pipe ? 16 : 12);
          M.ball("steel", [p[0], p[1] - r, p[2]], r, pipe ? C.slate : C.steel);
          if (k === K.length - 2) M.ball("steel", [q[0], q[1] - r, q[2]], r, C.steel);
          M.bar("paint", [p[0], p[1] - 2 * r - 0.05, p[2]], [q[0], q[1] - 2 * r - 0.05, q[2]], .08, .13, route);
          if (frame) {
            // A solid gusset at each kink leaves open triangles beneath.
            const foot = a => [a[0], Math.max(a[3] - .12, a[1] - .91), a[2]];
            M.bar("paint", foot(p), foot(q), .1, .09, route);
          }
        }
        const legs = Math.max(2, Math.round(j.len / (frame ? 2 : 1.65)));
        for (let i = 0; i <= legs; i++) {
          const a = Math.round(lerp(1, n - 1, i / legs)), p = P[a];
          if (p[1] - p[3] < 2 * r + .04) continue;
          const depth = p[1] - 2 * r;
          M.bar("paint", [p[0], p[3] - .24, p[2]], [p[0], depth, p[2]], pipe ? .21 : .12, .13, C.slate);
          if (frame && i < legs) {
            const next = P[Math.round(lerp(1, n - 1, (i + 1) / legs))];
            M.bar("paint", [p[0], depth - .11, p[2]], [next[0], Math.max(next[3] - .1, next[1] - .91), next[2]], .08, .08, route);
          }
          if (pipe) {
            M.slab("paint", p[0], depth - .11, p[2], .46, .19, .24, Math.atan(j.m), route);
            M.slab("steel", p[0], p[3], p[2], .66, .08, .42, Math.atan(j.m), C.alu);
          }
        }
      }
    }

    // ---------- the dye: blue lines on every lip, knuckle and landing, so the snow can be read in flat light ----------
    const stripe = (pts, wide, tint = C.blue) => {
      const E = pts.map(([x, z], i) => {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const px = (b[1] - a[1]) / l * wide / 2, pz = -(b[0] - a[0]) / l * wide / 2;
        return [[x + px, G(x + px, z + pz) + 0.045, z + pz], [x - px, G(x - px, z - pz) + 0.045, z - pz]];
      });
      for (let i = 0; i < E.length - 1; i++) M.quad("dye", E[i][0], E[i][1], E[i + 1][1], E[i + 1][0], tint);
    };
    const across = (half, z, wide = 0.16, mid = parkX) => { const x = mid(z), n = Math.max(1, Math.round(half * 4)), pts = []; for (let i = 0; i <= n; i++) pts.push([lerp(x - half, x + half, i / n), z]); stripe(pts, wide); };
    const along = (xAt, z0, z1, wide = 0.12, dash = 0) => {
      const n = Math.max(1, Math.round((z1 - z0) / 0.5));
      let pts = [];
      for (let i = 0; i <= n; i++) {
        const z = lerp(z0, z1, i / n), x = xAt(z);
        if (x === null || (dash && Math.floor((z - z0) / dash) % 2)) { if (pts.length > 1) stripe(pts, wide); pts = []; } else pts.push([x, z]);
      }
      if (pts.length > 1) stripe(pts, wide);
    };
    across(DROP.half - 1, DROP.edge - 0.35);
    for (const j of STEEL) {
      if (j.kind === "hubba" || j.tier === 2) continue;
      const w = j.wide - .35;
      // Keep the entire band on the approach face, flush at the crest.
      across(w, j.lip - .18, .36, j.mid);
      for (const side of [-1, 1]) along(z => j.mid(z) + side * w, j.lip - 4, j.lip, .1);
    }
    for (const J of [...JUMPS, SPINE]) {
      const lip = [], knuckle = [];
      for (let i = 0; i <= 100; i++) {
        const d = lerp(-J.right + 0.2, J.left - 0.2, i / 100);
        const z = J.lipAt(d) - 0.32;
        lip.push([J.mid(z) + d, z]);
        const u = lerp(-J.width(-1, J.knuckleZ) + 0.4, J.width(1, J.knuckleZ) - 0.4, i / 100);
        const k = J.knuckleZ + J.shift(u);
        knuckle.push([J.mid(k) + u, k]);
      }
      stripe(lip, .42, "#0061ad");
      stripe(knuckle, .31, "#1587c6");
      if (J === SPINE) {
        const hip = [];
        for(let u=0;u<=1;u+=.025) {
          const z=lerp(J.lip,J.land0+8,u);
          hip.push([J.mid(z)-lerp(4,11,u),z]);
        }
        stripe(hip,.37,"#d34223");
      }
      for (const z of [J.lip,J.knuckleZ]) for (const side of [-1,1]) {
        const x=J.mid(z)+side*(J.width(side,z)+.48), y=G(x,z);
        M.tube("paint",[x,y-.22,z],[x,y+1.38,z],.047,"#bc8541",7,false);
        for(const h of [.77,1.12]) M.tube("paint",[x,y+h,z],[x,y+h+.25,z],.061,z===J.lip?"#ec5025":C.blue,8,false);
      }
      for (const sign of [-1, 1]) {
        const d = sign < 0 ? -J.right + 0.25 : J.left - 0.25;
        along((z) => J.mid(z) + d, J.kick, J.lipAt(d) - 0.35, 0.16);
        along((z) => J.mid(z) + sign * (J.width(sign, z) - 0.6), J.land0, J.land1, 0.16, 1.5);
      }
    }
    for (const b of BANKS) {
      const timber = b.kind === "wallride", z0=b.z, z1=z0+b.len;
      const face = (z,u,dy=0) => {
        const x=b.mid(z)+(1-u)*b.width;
        return [x,G(x,z)+dy,z];
      };
      for(let z=z0;z<z1;z++) {
        if(timber) for(let i=0;i<10;i++) {
          const u=.4+i*.06, v=u+.057;
          M.quad("paint",face(z,u,.065),face(z,v,.065),face(z+1,v,.065),face(z+1,u,.065),
            ["#ac6633","#93512d","#cf8c53","#be7840"][i%4]);
        }
        const a=face(z,1,.085), c=face(z+1,1,.085);
        M.tube("steel",a,c,.105,C.steel,12,false);
        if ((z-z0)%4===0) {
          const back=a[0]-b.width-2;
          M.truss([back,G(back,z),z],a,.25,C.slate);
        }
        if (!timber) {
          const [x,y]=a,[xx,yy]=c, u=(z-z0)/16;
          M.quad("cloth",[xx-.27,yy+.2,z+1],[x-.27,y+.2,z],[x-.27,y+1.65,z],[xx-.27,yy+1.65,z+1],C.snow,1-u-1/16,1-u,0,1);
          if((z-z0)%3===0) M.bar("paint",a,[x-.27,y+1.7,z],.07,.07,C.night);
        }
      }
      for(const u of [.12,.87]) along(z=>b.mid(z)+(1-u)*b.width,z0,z1,.22);
      for(let z=z0; z<z1; z+=4) stripe(Array.from({length:25},(_,i)=>[face(z,i/25)[0],z]),.13,"#1670aa");
    }
    // Sight the coping and the transition from either side of the trough.
    for (const side of [-1,1]) {
      const rim = PIPE.x + side * PIPE.half;
      along(() => rim + side * .34, PIPE.start - 9, PIPE.end + 7, .38);
      for (let z = PIPE.start; z < PIPE.end; z += 14) {
        const cross = [];
        for (let u = PIPE.floor; u < PIPE.half; u += .2) cross.push([PIPE.x + u*side, z]);
        stripe(cross,.105,"#297ba5");
      }
    }
    // Dyed shoulders show the shape of each roll-on from uphill, before
    // the rider can see over the lip to the steel or the landing.
    for (const j of STEEL) if (j.kind !== "hubba" && j.tier !== 2) {
      const w = j.stairs ? 4.3 : j.wide, tint = LINES.find(l => l.id === j.track).color;
      for (const sign of [-1, 1]) {
        const pts = [];
        for (let a = -10; a <= .01; a += .5) {
          pts.push([j.mid(j.z + a) + sign * (w - .26 + .008 * a * a), j.z + a]);
        }
        pts.push([j.mid(j.z) + sign * .61, j.z]);
        stripe(pts, .115, tint);
      }
    }
    // The start identifies the three choices. Beyond that, let riders
    // read the terrain, the coloured lips and the steel itself.
    for (const line of LINES) {
      for (let z = 142; z < 174; z += 5) {
        const pts = [];
        for (let i = 0; i <= 5; i++) {
          const u = z + i * .4;
          pts.push([routeX(line.id, u), u]);
        }
        stripe(pts, .24, line.color);
      }
    }
    across(CORRAL, PARK.finish, 0.4);


    // ---------- the nets and the banners down the far side, behind the berm ----------
    // Banners where the cameras would be: the start, beside every jump and all the way round the corral. Net between.
    const cloth = (z) => z < STAGE.gate.z + 6 || z > PARK.end - 9 || JUMPS.some((J) => z > J.lip - 8 && z < J.land0 + 7);
    const fenced = (z) => z < STAGE.gate.z + 16 || z > PARK.end - 18;
    const post = (x, z) => M.tube("paint", [x, G(x, z) - 0.25, z], [x, G(x, z) + 1.42, z], 0.03, C.blue, 6, false);
    // one length between two posts. nx, nz: the way its face looks (into the course). run: how far along the fence A is, so the
    // words carry on unbroken from one length to the next even where the fence bends in to the finish
    const span = (A, B, nx, nz, banner, run) => {
      const rx = nz, rz = -nx, flip = A[0] * rx + A[1] * rz > B[0] * rx + B[1] * rz, L = flip ? B : A, R = flip ? A : B;
      const gl = G(L[0], L[1]), gr = G(R[0], R[1]), len = Math.hypot(R[0] - L[0], R[1] - L[1]), at = flip ? -(run + len) : run;
      if (banner) {
        M.quad("cloth", [L[0], gl + 0.2, L[1]], [R[0], gr + 0.2, R[1]], [R[0], gr + 1.2, R[1]], [L[0], gl + 1.2, L[1]], C.snow, at / 16, (at + len) / 16);
        const bx = -nx * 0.015, bz = -nz * 0.015;      // its back, plain
        M.quad("paint", [R[0] + bx, gr + 0.2, R[1] + bz], [L[0] + bx, gl + 0.2, L[1] + bz], [L[0] + bx, gl + 1.2, L[1] + bz], [R[0] + bx, gr + 1.2, R[1] + bz], C.night);
      } else M.quad("net", [L[0], gl + 0.1, L[1]], [R[0], gr + 0.1, R[1]], [R[0], gr + 1.34, R[1]], [L[0], gl + 1.34, L[1]], C.snow, at, at + len);
    };
    // the fence stands just past the furthest you can ride, so nobody ever reaches it
    const z0 = PARK.top - 2, z1 = PARK.stop + 3.5, n = Math.round((z1 - z0) / 4), edge = (z) => rightLimit(z) - 0.9;
    for (let i = 0, run = 0; i <= n; i++) {
      const za = lerp(z0, z1, i / n), zb = lerp(z0, z1, (i + 1) / n);
      const on = i < n && fenced((za + zb) / 2);
      if (on || (i > 0 && fenced((za + lerp(z0, z1, (i - 1) / n)) / 2))) post(edge(za), za);
      if (on) { span([edge(za), za], [edge(zb), zb], 1, 0, cloth((za + zb) / 2), run); run += Math.hypot(edge(zb) - edge(za), zb - za); }
    }

    // ---------- the start gate and the finish arch ----------
    const gantry = (S, draw, res) => {
      const size = 0.6, xl = S.x - S.half, xr = S.x + S.half, top = Math.max(G(xl, S.z), G(xr, S.z), G(S.x, S.z)) + S.high;
      for (const x of [xl, xr]) {
        const foot = G(x, S.z);
        M.slab("paint", x, foot + 0.98, S.z, 0.94, 1.95, 0.94, 0, C.night);
        M.slab("paint", x, foot + 1.58, S.z, 0.96, 0.57, 0.96, 0, "#ce343b");
        M.tube("amber", [x, top, S.z], [x, top + 0.33, S.z], 0.14, C.snow, 8, false);
        M.truss([x, G(x, S.z) - 0.3, S.z], [x, top, S.z], size, C.alu);
        M.slab("paint", x, G(x, S.z) + 0.2, S.z, 1.0, 0.5, 1.0, 0, C.night);      // the ballast it stands in
      }
      M.truss([xl - size / 2, top - size / 2, S.z], [xr + size / 2, top - size / 2, S.z], size, C.alu);
      const w = 2 * S.half - 0.9, h = 1.15, face = board(w, h, draw, { res });
      put(face, S.x, top - h / 2, S.z - size / 2 - 0.04, Math.PI);
      put(twin(face), S.x, top - h / 2, S.z + size / 2 + 0.04, 0);
      lamps.push({ x: S.x, y: top - 1.5, z: S.z - 1.2, power: 16, d: 0 });
    };
    const head = (words) => (g, W, H) => {
      g.fillStyle = C.night; g.fillRect(0, 0, W, H);
      g.fillStyle = C.blue; g.fillRect(0, H - 10, W, 10);
      pair(g, words[0], words[1], W / 2, H * 0.66, H * 0.6, { color: C.snow, small: C.cyan, align: "center" });
      line(g, BRAND, 46, H * 0.57, { size: H * 0.3, color: C.snow, track: 0.08 });
      line(g, GAME + " " + WORDS.name[0].toUpperCase(), W - 46, H * 0.57, { size: H * 0.3, color: C.snow, align: "right", track: 0.08 });
    };
    gantry(STAGE.gate, head(WORDS.start), 2048);
    gantry(STAGE.arch, head(WORDS.finish), ctx.lite ? 2048 : 4096);

    // ---------- the judges' tower: a scaffold with a cabin on it, looking up the jump line ----------
    {
      const T = STAGE.tower, a = Math.atan2(parkX(JUMPS.at(-1).lip - 6) - T.x, JUMPS.at(-1).lip - 6 - T.z), ca = Math.cos(a), sa = Math.sin(a);
      const W = (lx, lz) => [T.x + lx * ca + lz * sa, T.z - lx * sa + lz * ca];
      const XS = [-2.2, 0, 2.2], ZS = [-1.8, 0, 1.8];
      let base = -1e9;
      for (const lx of XS) for (const lz of ZS) { const [x, z] = W(lx, lz); base = Math.max(base, G(x, z)); }
      const deck = base + 4.4, P = (lx, y, lz) => { const [x, z] = W(lx, lz); return [x, y, z]; };
      for (const lx of XS) for (const lz of ZS) { const [x, z] = W(lx, lz); M.tube("steel", [x, G(x, z) - 0.3, z], [x, deck, z], 0.032, C.alu, 6, false); }
      for (const y of [deck - 0.2, deck - 2.2]) {
        for (const lz of ZS) M.tube("steel", P(-2.2, y, lz), P(2.2, y, lz), 0.026, C.alu, 5);
        for (const lx of XS) M.tube("steel", P(lx, y, -1.8), P(lx, y, 1.8), 0.026, C.alu, 5);
      }
      // the bracing on its four faces
      for (const lz of [-1.8, 1.8]) for (const [x0, x1] of [[-2.2, 0], [0, 2.2]]) { M.tube("steel", P(x0, deck - 2.2, lz), P(x1, deck - 0.2, lz), 0.02, C.alu, 5); M.tube("steel", P(x1, deck - 4.1, lz), P(x0, deck - 2.2, lz), 0.02, C.alu, 5); }
      for (const lx of [-2.2, 2.2]) for (const [q0, q1] of [[-1.8, 0], [0, 1.8]]) { M.tube("steel", P(lx, deck - 2.2, q0), P(lx, deck - 0.2, q1), 0.02, C.alu, 5); M.tube("steel", P(lx, deck - 4.1, q1), P(lx, deck - 2.2, q0), 0.02, C.alu, 5); }
      const S = (lx, y, lz, w, h, d, hex, bucket = "paint") => { const [x, z] = W(lx, lz); M.slab(bucket, x, y, z, w, h, d, a, hex); };
      S(0, deck + 0.06, 0, 5.0, 0.12, 4.2, C.slate);                       // the deck
      S(0, deck + 1.32, -0.45, 4.4, 2.4, 2.9, C.night);                    // the cabin
      S(0, deck + 1.52, 1.02, 4.0, 0.95, 0.06, C.glass, "steel");          // its long window, looking at the jumps
      for (const sx of [-1, 1]) S(sx * 2.21, deck + 1.52, -0.3, 0.06, 0.95, 1.7, C.glass, "steel");
      S(0, deck + 2.58, -0.2, 5.3, 0.1, 4.0, C.frost);                     // the roof, and the snow that has settled on it
      S(0, deck + 2.74, -0.2, 5.1, 0.22, 3.8, C.snow);
      for (const sx of [-2.2, 2.2]) {
        M.tube("amber", P(sx, deck + 2.84, 1.37), P(sx, deck + 3.27, 1.37), 0.15, C.snow, 8, false);
      }
      // a rail round the front of the deck
      for (const lx of [-2.45, -1.2, 0, 1.2, 2.45]) M.tube("steel", P(lx, deck + 0.1, 2.05), P(lx, deck + 1.1, 2.05), 0.022, C.alu, 5, false);
      for (const y of [deck + 0.6, deck + 1.1]) {
        M.tube("steel", P(-2.45, y, 2.05), P(2.45, y, 2.05), 0.022, C.alu, 5);
        for (const sx of [-1, 1]) M.tube("steel", P(sx * 2.45, y, 1.0), P(sx * 2.45, y, 2.05), 0.022, C.alu, 5);
      }
      const face = board(4.9, 1.0, (g, Wd, H) => {
        g.fillStyle = C.blue; g.fillRect(0, 0, Wd, H);
        pair(g, WORDS.judges[0], WORDS.judges[1], Wd / 2, H * 0.7, H * 0.56, { color: C.snow, small: C.snow, align: "center" });
      });
      const [fx, fz] = W(0, 2.14);
      put(face, fx, deck - 0.5, fz, a);
      const [lx2, lz2] = W(0, 2.6);
      lamps.push({ x: lx2, y: deck + 2.2, z: lz2, power: 9, d: 0 });
    }

    // ---------- the scoreboard at the bottom of the corral ----------
    {
      const S = STAGE.screen, w = 10, h = 5.625, bottom = Math.max(G(S.x - 4.2, S.z), G(S.x + 4.2, S.z)) + 2.3;
      for (const x of [S.x - 4.2, S.x + 4.2]) {
        M.truss([x, G(x, S.z + 0.5) - 0.3, S.z + 0.5], [x, bottom + h + 0.25, S.z + 0.5], 0.6, C.alu);
        M.tube("steel", [x, bottom + h - 0.3, S.z + 0.8], [x, G(x, S.z + 4) - 0.2, S.z + 4], 0.04, C.alu, 6);      // a prop behind, against the wind
      }
      M.slab("paint", S.x, bottom + h / 2, S.z, w + 0.5, h + 0.5, 0.36, 0, C.ink);
      for (const y of [bottom - 0.12, bottom + h + 0.12]) M.slab("amber", S.x, y, S.z - 0.2, w, 0.07, 0.05, 0, C.snow);
      screen = board(w, h, (g, W, H) => {
        const fade = g.createLinearGradient(0, 0, 0, H);
        fade.addColorStop(0, C.night); fade.addColorStop(1, C.ink);
        g.fillStyle = fade; g.fillRect(0, 0, W, H);
        g.fillStyle = C.blue; g.fillRect(0, 0, W, 64);
        line(g, GAME, 28, 46, { size: 34, color: C.snow, track: 0.08 });
        pair(g, WORDS.name[0], WORDS.name[1], W - 28, 46, 34, { color: C.snow, small: C.snow, align: "right" });
        line(g, WORDS.score[0].toUpperCase(), W / 2, 118, { size: 24, color: C.cyan, align: "center", track: 0.3 });
        line(g, show.total.toFixed(1), W / 2, 318, { size: 236, color: C.snow, align: "center", narrow: false });
        g.fillStyle = C.slate; g.fillRect(28, 352, W - 56, 1.6);
        if (show.name) {
          const wide = line(g, "+" + show.pts.toFixed(1), W - 28, 414, { size: 46, color: C.cyan, align: "right" });
          line(g, show.name.toUpperCase(), 28, 414, { size: 46, max: W - 90 - wide, color: C.snow });
        } else line(g, show.total > 0 ? BRAND : "DROP IN", 28, 414, { size: 46, color: C.frost, track: 0.06 });
      }, { lit: 1.5, res: 512 });
      const map = screen.material.map;
      map.generateMipmaps = false;
      map.minFilter = THREE.LinearFilter;
      put(screen, S.x, bottom + h / 2, S.z - 0.2, Math.PI);
      lamps.push({ x: S.x, y: bottom + 1.5, z: S.z - 3.5, power: 12, d: 0 });
    }

    // ---------- the sign beside the start: what a park asks of everyone who rides it ----------
    {
      const S = STAGE.sign, yaw = Math.PI + 0.3, g0 = G(S.x, S.z), w = 1.5, h = 2.0;
      const face = board(w, h, (g, W, H) => {
        g.fillStyle = TOKENS.morningSnow; g.fillRect(0, 0, W, H);
        g.fillStyle = C.blue; g.fillRect(0, 0, W, 30);
        pair(g, WORDS.name[0], WORDS.name[1], 9, 21, 14.5, { color: C.snow, small: C.snow });
        WORDS.duties.forEach(([en, ja], i) => {
          const y = 52 + i * 29.5;
          g.fillStyle = C.blue; g.beginPath(); g.arc(17, y - 3, 7.2, 0, 6.2832); g.fill();
          line(g, String(i + 1), 17, y + 0.6, { size: 10, color: C.snow, align: "center" });
          line(g, en, 31, y - 2, { size: 8.6, max: W - 40, color: C.ink });
          line(g, ja, 31, y + 8, { size: 5.2, max: W - 40, weight: 600, face: '"Hanken Grotesk", "Yu Gothic UI", "Hiragino Sans", "Noto Sans JP", sans-serif', narrow: false, color: C.slate });
        });
        g.fillStyle = C.night; g.fillRect(0, 166, W, H - 166);
        line(g, "PARK SMART", 9, 180, { size: 7.4, color: C.cyan, track: 0.16 });
        line(g, WORDS.smart.join("  /  "), 9, 192, { size: 6.4, max: W - 18, weight: 600, color: C.snow, narrow: false, face: '"Hanken Grotesk", sans-serif' });
      });
      const c = Math.cos(yaw), s = Math.sin(yaw);
      for (const sx of [-0.62, 0.62]) { const x = S.x + sx * c, z = S.z - sx * s; M.bar("paint", [x, G(x, z) - 0.3, z], [x, g0 + 2.95, z], 0.08, 0.08, C.slate); }
      M.slab("paint", S.x, g0 + 1.85, S.z, w + 0.08, h + 0.08, 0.05, yaw, C.night);
      put(face, S.x + s * 0.03, g0 + 1.85, S.z + c * 0.03, yaw);
    }

    // All three bilingual plaques share an atlas in the same draw call.
    const labels = [
      [168, "Street stairs", "\u30b9\u30c6\u30a2"],
      [SPINE.lip - 60, "Banked hip", "\u30d2\u30c3\u30d7"],
      [610, "A-frame", "A\u30d5\u30ec\u30fc\u30e0"]
    ];
    const atlas = board(4, 3, (g, W, H) => {
      g.fillStyle = C.night; g.fillRect(0, 0, W, H);
      labels.forEach(([, en, ja], i) => {
        g.fillStyle = C.cyan; g.fillRect(0, i * 100, 7, 100);
        pair(g, en, ja, W / 2, i * 100 + 60, 42, { color: C.snow, small: C.cyan, align: "center" });
      });
    });
    labels.forEach(([z], i) => {
      const x = parkX(z) + (i === 0 ? -16 : 29), y = G(x, z) + 2.45;
      for (const side of [-1, 1]) M.bar("steel", [x + side, y - 3, z], [x + side, y, z], 0.075, 0.075, C.alu);
      M.quad("plaques", [x + 2, y, z], [x - 2, y, z], [x - 2, y + 1, z], [x + 2, y + 1, z], C.snow, 0, 1, 1 - (i + 1) / 3, 1 - i / 3);
    });
    // A parked fan gun beyond the fence, with a twin skid and swivel fork.
    {
      const z = PARK.finish - 20, x = edge(z) - 7, y = G(x, z);
      for (const s of [-1, 1]) {
        M.bar("steel", [x + s, G(x + s, z - 1) + 0.1, z - 1], [x + s, G(x + s, z + 1) + 0.1, z + 1], 0.22, 0.22, C.slate);
        M.bar("paint", [x + s, y, z], [x + s * 0.8, y + 2.85, z], 0.21, 0.21, C.blue);
      }
      M.slab("paint", x, y + 0.33, z, 2.2, 0.55, 1.05, 0, C.night);
      M.tube("paint", [x, y + 2.41, z + 0.98], [x, y + 3.19, z - 0.98], 0.82, C.blue, 12, false);
      M.tube("steel", [x, y + 3.19, z - 0.98], [x, y + 3.27, z - 1.18], 0.87, C.slate, 12, false);
    }
    for (const dir of [-1, 1]) for (const dz of [6, 14, 22]) {
      const z = PARK.finish + dz, x = parkX(z) + dir * (CORRAL + 3), y = G(x, z);
      M.tube("paint", [x, y - 0.25, z], [x, y + 2.85, z], 0.065, C.night);
      M.tube("amber", [x, y + 2.82, z], [x, y + 3.32, z], 0.17, C.snow, 8, false);
      M.slab("paint", x, y + 3.4, z, 0.48, 0.16, 0.48, 0, C.night);
    }

    // ---------- feather flags behind the nets, and the masts that light the course after dark ----------
    const feather = board(1.4, 3.4, (g, W, H) => {
      [[C.blue, BRAND], [C.night, GAME]].forEach(([ground, words], k) => {
        g.fillStyle = ground; g.fillRect(k * 70, 0, 70, H);
        g.save(); g.translate(k * 70 + 47, H - 34); g.rotate(-Math.PI / 2);
        line(g, words, 0, 0, { size: 34, max: H - 80, color: C.snow, track: 0.06 });
        g.restore();
      });
    });
    const s = -1;             // the far side of the course, which is the rider's right
    let flags = 0;
    const flag = (z, x = edge(z) + s * 1.3) => {
      const g0 = G(x, z), k = flags++ % 2, rows = 12, wide = 0.7;
      M.tube("steel", [x, g0 - 0.25, z], [x, g0 + 4.1, z], 0.02, C.alu, 5, false);
      // the cloth is square at the foot and curves in to the tip of the pole
      const at = (i) => { const t = i / rows, w = wide * (t < 0.7 ? lerp(0.86, 1, t / 0.7) : Math.cos((t - 0.7) / 0.3 * 1.5708)); return [g0 + 0.7 + 3.4 * t, w, t]; };
      for (let i = 0; i < rows; i++) {
        const [ya, wa, ta] = at(i), [yb, wb, tb] = at(i + 1), u = (v) => (k + v / wide) / 2;
        const p = [[x, ya, z], [x + s * wa, ya, z], [x + s * Math.max(wb, 0.02), yb, z], [x, yb, z]];
        const g = new THREE.BufferGeometry(), q = new Float32Array(12);
        p.forEach((v, n) => { q[3 * n] = v[0] - O.x; q[3 * n + 1] = v[1] - O.y; q[3 * n + 2] = v[2] - O.z; });
        g.setAttribute("position", new THREE.BufferAttribute(q, 3));
        // two faces back to back, each with the words the right way round for whoever is looking at it
        for (const up of [1, -1]) {
          const f = up > 0 ? g : g.clone(), m = up * s > 0, w = (v) => m ? u(wide - v) : u(v);      // up: the face that looks back up the hill
          f.setAttribute("normal", new THREE.BufferAttribute(new Float32Array([0, 0, -up, 0, 0, -up, 0, 0, -up, 0, 0, -up]), 3));
          f.setAttribute("uv", new THREE.BufferAttribute(new Float32Array([w(0), ta, w(wa), ta, w(wb), tb, w(0), tb]), 2));
          f.setIndex(up * s < 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]);
          flagGeo.push(f);
        }
      }
    };
    const flagGeo = [];
    const flagZ = [PARK.top + 3, PARK.top + 12, ...SECTIONS.filter((S) => S.kind === "rails").flatMap((S) => [S.gate - 3, S.gate + 9]), ...JUMPS.flatMap((J) => [J.kick, J.lip, J.knuckleZ - 4, J.land1 - 4]), PARK.finish - 4, PARK.finish + 5, PARK.finish + 22, PARK.finish + 34];
    flagZ.forEach((z) => flag(z));
    for (const z of [PARK.top + 8, SPINE.kick, SPINE.lip, SPINE.land0, JUMPS.at(-1).kick, JUMPS.at(-1).lip, PARK.finish + 9]) {
      for (const side of [-1, 1]) flag(z, parkX(z) + side * (z > PARK.finish ? CORRAL + 2 : 27));
    }
    const mastZ = [...SECTIONS.filter((S) => S.kind === "rails").map((S) => S.gate + 4), ...JUMPS.map((J) => J.lip - 5), PARK.finish + 28];
    mastZ.forEach((z) => {
      const x = edge(z) + s * 1.1, g0 = G(x, z), top = Math.max(g0 + 8.2, G(parkX(z), z) + 7);      // well above the deck it lights
      M.tube("steel", [x, g0 - 0.3, z], [x, top, z], 0.07, C.alu, 8, false);
      M.bar("steel", [x - s * 0.9, top - 0.15, z], [x + s * 0.2, top - 0.15, z], 0.08, 0.08, C.alu);
      for (const dz of [-0.45, 0.45]) {
        M.slab("paint", x - s * 0.75, top - 0.42, z + dz, 0.5, 0.36, 0.6, 0, C.ink);
        M.quad("glow", [x - s * 0.52, top - 0.61, z + dz - 0.26], [x - s * 0.98, top - 0.61, z + dz - 0.26], [x - s * 0.98, top - 0.61, z + dz + 0.26], [x - s * 0.52, top - 0.61, z + dz + 0.26], C.snow);
      }
      lamps.push({ x: x - s * 3, y: top - 1, z, power: 18, d: 0 });
    });

    // ---------- what each is made of ----------
    const std = (o, key) => hook(new THREE.MeshStandardMaterial(o), { key: "course-" + key, defines: { LOP_NO_FLOOR: "" } });
    const strip = board(16, 1, (g, W, H) => {
      const panel = (i, ground, ink, en, ja) => {
        const x = i * 400;
        g.fillStyle = ground; g.fillRect(x, 0, 400, H);
        g.fillStyle = "rgba(11, 16, 23, 0.28)"; g.fillRect(x, 0, 1.2, H); g.fillRect(x + 398.8, 0, 1.2, H);      // the seam at each post
        if (ja) pair(g, en, ja, x + 200, 66, 44, { color: ink, small: ink, align: "center" });
        else line(g, en, x + 200, 66, { size: 46, max: 350, color: ink, align: "center", track: 0.08 });
      };
      panel(0, C.night, C.snow, BRAND);
      panel(1, C.blue, C.snow, WORDS.name[0], WORDS.name[1]);
      panel(2, TOKENS.morningSnow, C.night, GAME);
      panel(3, C.night, C.cyan, BRAND);
    }, { res: ctx.lite ? 1024 : 2048 });
    strip.material.map.wrapS = THREE.RepeatWrapping; strip.material.map.needsUpdate = true;
    glow = std({ color: 0x0b1017, emissive: 0xeaf4ff, emissiveIntensity: 0.2, side: THREE.DoubleSide }, "glow");
    amber = std({ color: 0xffb14d, emissive: 0xff861e, emissiveIntensity: 0.6 }, "amber");
    const made = [
      M.mesh("amber", amber, false),
      M.mesh("plaques", atlas.material),
      M.mesh("paint", std({ vertexColors: true, roughness: 0.62, metalness: 0.05 }, "paint")),
      M.mesh("steel", std({ vertexColors: true, roughness: 0.3, metalness: 0.85 }, "steel")),
      M.mesh("cloth", strip.material),
      M.mesh("dye", std({ vertexColors: true, roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }, "dye"), false),
      M.mesh("glow", glow, false),
      M.mesh("net", std({ map: netTexture(), transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.9, metalness: 0 }, "net"), false)
    ];
    if (flagGeo.length) { const f = new THREE.Mesh(mergeGeometries(flagGeo, false), feather.material); f.castShadow = true; f.receiveShadow = true; f.name = "course flags"; made.push(f);
      const p = f.geometry.attributes.position;
      fabric = { p, base: p.array.slice() }; }
    for (const m of made) if (m) group.add(m);
    part.stats = { steel: STEEL.length, flags, lamps: mastZ.length + 4 };
  }

  const part = {
    name: "course", stats: null,
    ready: Promise.resolve().then(build),
    update(S, E) {
      if (!screen) return;
      const lamp = clamp(E.lamp || 0, 0, 1), sc = S.score || show, key = sc.run + "|" + sc.total + "|" + sc.name + "|" + sc.pts;
      if (key !== seen) { seen = key; Object.assign(show, sc); screen.userData.paint(); }
      screen.material.emissiveIntensity = screen.material.userData.lit * lerp(0.55, 1, lamp);
      amber.emissiveIntensity = lerp(0.45, 3.4, lamp);
      if (fabric) {
        const { p, base } = fabric, time = E.time || 0;
        // Free edges only. The two faces use identical positions.
        for (let i = 0; i < p.count; i += 4) for (let j = i + 1; j <= i + 2; j++) {
          const z = base[j * 3 + 2], w = Math.abs(p.getX(j) - p.getX(i));
          p.setZ(j, z + 0.19 * w * Math.sin(time * 4.2 + z + p.getY(j) * 3));
        }
        p.needsUpdate = true;
      }
      glow.emissiveIntensity = lerp(0.2, 8, lamp);
    }
  };
  return part;
}
