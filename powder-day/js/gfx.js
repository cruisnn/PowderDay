// Shared uniforms, the atmosphere, and every material in Powder Day.
// All colours are written as display sRGB and sent to the screen untouched, so a brand hex stays that hex.
import * as THREE from "../../vendor/three.module.min.js";
THREE.ColorManagement.enabled = false;
export { THREE };

export const NL = 8; // lamps that can light the snow
const C = (hex) => new THREE.Color(hex);

export const U = {
  uTime: { value: 0 },
  uSunDir: { value: new THREE.Vector3(0.5, 0.42, 0.75).normalize() },
  uSunAmt: { value: 1 },
  uLit: { value: C("#ffffff") }, uShade: { value: C("#7faad4") },
  uRockLit: { value: C("#56697e") }, uRockShade: { value: C("#2b3b4e") },
  uPropLit: { value: C("#ffffff") }, uPropShade: { value: C("#6f8fb3") },
  uSkyTop: { value: C("#0f7ec4") }, uSkyHor: { value: C("#a8dcf5") },
  uFogCol: { value: C("#cfe8f7") }, uFogDen: { value: 0.00016 },
  uCloudBase: { value: 110 }, uCloudTop: { value: 250 }, uCloudDen: { value: 0.05 },
  uCloudLit: { value: C("#ffffff") }, uCloudShade: { value: C("#a9cbe6") },
  uStars: { value: 0 }, uSnow: { value: 0 }, uSnowCol: { value: C("#ffffff") }, uDust: { value: 0 },
  uLampAmt: { value: 0 }, uLampCol: { value: C("#dff3ff") },
  uLamps: { value: Array.from({ length: NL }, () => new THREE.Vector4(0, -999, 0, 1)) },
  uReveal: { value: 0 }, uTrackAmt: { value: 1 },
  uPix: { value: 900 }, uShadowLen: { value: 1 }, uShadowAmt: { value: 1 }
};
const pick = (...names) => Object.fromEntries(names.map((n) => [n, U[n]]));
const ATMOS_U = ["uTime", "uSunDir", "uFogCol", "uFogDen", "uCloudBase", "uCloudTop", "uCloudDen", "uCloudLit", "uCloudShade"];

// Distance haze plus one slab of cloud between uCloudBase and uCloudTop.
// From below it is a ceiling the mountain disappears into, inside it is a whiteout, from above it is a sea.
const ATMOS = /* glsl */ `
uniform float uTime; uniform vec3 uSunDir;
uniform vec3 uFogCol; uniform float uFogDen;
uniform float uCloudBase, uCloudTop, uCloudDen; uniform vec3 uCloudLit, uCloudShade;
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float fbm3(vec2 p){ return vn(p)*0.5 + vn(p*2.03+7.1)*0.25 + vn(p*4.1+3.3)*0.125; }
vec3 cloudTopCol(vec2 xz, float dist){
  vec2 q = xz * 0.0032 + vec2(uTime * 0.0035, 0.0);
  float n = fbm3(q), n2 = fbm3(q + uSunDir.xz * 0.055);
  float lit = smoothstep(-0.015, 0.03, n - n2);
  float puff = smoothstep(0.36, 0.46, n);
  vec3 c = mix(uCloudShade, uCloudLit, clamp(lit * 0.75 + puff * 0.35, 0.0, 1.0));
  return mix(uFogCol, c, exp(-dist * uFogDen * 2.2));
}
// length of the ray cam + t*seg, t in [0, tMax], that lies inside the slab. Also returns where it enters.
float slab(vec3 cam, vec3 seg, float tMax, out float tIn){
  tIn = 0.0;
  if (abs(seg.y) < 1e-4) return (cam.y > uCloudBase && cam.y < uCloudTop) ? tMax : 0.0;
  float ta = (uCloudBase - cam.y) / seg.y, tb = (uCloudTop - cam.y) / seg.y;
  float t0 = max(0.0, min(ta, tb)), t1 = min(tMax, max(ta, tb));
  tIn = t0; return max(0.0, t1 - t0);
}
vec3 atmos(vec3 col, vec3 world){
  vec3 seg = world - cameraPosition; float len = length(seg);
  col = mix(uFogCol, col, exp(-len * uFogDen));
  if (uCloudDen > 0.0) {
    float tIn; float through = slab(cameraPosition, seg, 1.0, tIn) * len;
    float a = 1.0 - exp(-through * uCloudDen);
    vec3 cc = uFogCol;
    if (cameraPosition.y > uCloudTop) { vec3 hit = cameraPosition + seg * tIn; cc = cloudTopCol(hit.xz, tIn * len); }
    col = mix(col, cc, a);
  }
  return col;
}`;

// ---------- snow ----------
export function snowMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: pick(...ATMOS_U, "uSunAmt", "uLit", "uShade", "uRockLit", "uRockShade", "uLamps", "uLampAmt", "uLampCol"),
    vertexShader: /* glsl */ `
      attribute float aRock; varying vec3 vW; varying vec3 vN; varying float vRock;
      void main(){ vW = position; vN = normal; vRock = aRock; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec3 vW; varying vec3 vN; varying float vRock;
      uniform vec3 uLit, uShade, uRockLit, uRockShade, uLampCol; uniform float uSunAmt, uLampAmt; uniform vec4 uLamps[${NL}];
      ${ATMOS}
      // What the wind left overnight: long drifts lying across the hill. The light reads them, the mesh never has to.
      float drift(vec2 p){ return fbm3(vec2(p.x * 0.012 + p.y * 0.004, p.y * 0.029)); }
      float ripple(vec2 p){ return vn(vec2(p.x * 0.07 + p.y * 0.03, p.y * 0.36)); }
      void main(){
        float dist = distance(cameraPosition, vW);
        vec2 p = vW.xz; const float e = 1.5;
        float h0 = drift(p), n2 = vn(p * 0.33);
        vec2 gr = vec2(drift(p + vec2(e, 0.0)) - h0, drift(p + vec2(0.0, e)) - h0) / e * 11.0 * (1.0 - 0.55 * smoothstep(350.0, 1500.0, dist));
        float close = smoothstep(130.0, 12.0, dist);
        if (close > 0.0) { float r0 = ripple(p); gr += vec2(ripple(p + vec2(0.4, 0.0)) - r0, ripple(p + vec2(0.0, 0.4)) - r0) / 0.4 * 0.5 * close; }
        vec3 N = normalize(normalize(vN) + vec3(-gr.x, 0.0, -gr.y));
        // three flat tones in the sun, three under a night sky. No gradients: this hill is cut from paper.
        float d = dot(N, uSunDir), w = clamp(fwidth(d) * 1.2, 0.008, 0.08);
        float sunT = smoothstep(0.04 - w, 0.04 + w, d) * 0.58 + smoothstep(0.29 - w, 0.29 + w, d) * 0.27 + smoothstep(0.5 - w, 0.5 + w, d) * 0.15;
        float k = dot(N, vec3(-0.3, 0.72, 0.625));
        float ambT = 0.16 + smoothstep(0.5 - w, 0.5 + w, k) * 0.5 + smoothstep(0.86 - w, 0.86 + w, k) * 0.34;
        float l = mix(ambT, sunT, uSunAmt);
        vec3 col = mix(uShade, uLit, l);
        float rk = smoothstep(0.50, 0.55, vRock + (n2 - 0.5) * 0.2 + (h0 - 0.44) * 0.32);
        vec3 rock = mix(uRockShade, uRockLit, mix(0.45, smoothstep(0.0, 0.22, d), uSunAmt));
        col = mix(col, rock, rk);
        // lamp pools, with an edge you could cut out
        float g = 0.0;
        for (int i = 0; i < ${NL}; i++) { vec3 dl = vW - uLamps[i].xyz; dl.y *= 0.3; g += exp(-dot(dl, dl) / (uLamps[i].w * uLamps[i].w)); }
        g = clamp(g * uLampAmt, 0.0, 1.0);
        float pool = smoothstep(0.10, 0.13, g) * 0.34 + smoothstep(0.38, 0.42, g) * 0.3 + smoothstep(0.0, 1.0, g) * 0.22;
        col = mix(col, uLampCol * mix(0.8, 1.0, l), pool * (1.0 - rk * 0.5));
        gl_FragColor = vec4(atmos(col, vW), 1.0);
      }`
  });
}

// ---------- everything built: trees, lift, village, skier ----------
// aCol is the paint. aGlow is 1 for things that shine at night (windows, lamps, the screen).
export function propMaterial(opts = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { ...pick(...ATMOS_U, "uSunAmt", "uPropLit", "uPropShade", "uLampAmt", "uLampCol", "uLamps"), uFlat: { value: opts.flat ? 1 : 0 } },
    side: opts.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
    vertexShader: /* glsl */ `
      attribute vec3 aCol; attribute float aGlow;
      varying vec3 vW; varying vec3 vN; varying vec3 vCol; varying float vGlow;
      void main(){
        mat4 m = modelMatrix;
        #ifdef USE_INSTANCING
          m = modelMatrix * instanceMatrix;
        #endif
        vec4 wp = m * vec4(position, 1.0);
        vW = wp.xyz; vN = mat3(m) * normal; vCol = aCol; vGlow = aGlow;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec3 vW; varying vec3 vN; varying vec3 vCol; varying float vGlow;
      uniform vec3 uPropLit, uPropShade, uLampCol; uniform float uSunAmt, uLampAmt, uFlat; uniform vec4 uLamps[${NL}];
      ${ATMOS}
      void main(){
        vec3 N = normalize(vN);
        float d = dot(N, uSunDir);
        float sunT = smoothstep(-0.02, 0.05, d) * 0.65 + smoothstep(0.42, 0.5, d) * 0.35;
        float ambT = 0.3 + 0.7 * smoothstep(-0.2, 0.9, N.y);
        float l = mix(mix(ambT, sunT, uSunAmt), 1.0, uFlat);
        vec3 col = vCol * mix(uPropShade, uPropLit, l);
        float g = 0.0;
        for (int i = 0; i < ${NL}; i++) { vec3 dl = vW - uLamps[i].xyz; dl.y *= 0.45; g += exp(-dot(dl, dl) / (uLamps[i].w * uLamps[i].w * 0.8)); }
        col = mix(col, vCol * uLampCol, clamp(g * uLampAmt, 0.0, 1.0) * 0.8);
        col = mix(col, uLampCol, vGlow * (0.25 + 0.75 * uLampAmt));
        gl_FragColor = vec4(atmos(col, vW), 1.0);
      }`
  });
}

// ---------- sky ----------
export function skyMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: pick(...ATMOS_U, "uSkyTop", "uSkyHor", "uStars", "uSunAmt", "uLit", "uShade"),
    side: THREE.BackSide, depthTest: false, depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main(){ vDir = position; vec4 p = projectionMatrix * viewMatrix * vec4(position * 900.0 + cameraPosition, 1.0); gl_Position = p; }`,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec3 vDir;
      uniform vec3 uSkyTop, uSkyHor, uLit, uShade; uniform float uStars, uSunAmt;
      ${ATMOS}
      float ridge(vec2 c, float f, float o){ float n = vn(c * f + o) * 0.6 + vn(c * f * 2.3 + o * 1.7) * 0.28 + vn(c * f * 5.1 + o) * 0.12; return 1.0 - abs(n * 2.0 - 1.0); }
      // front = 0 for the farthest sheet, 1 for the closest
      vec3 range(vec3 col, vec2 c, vec2 tg, float te, float base, float tall, float f, float o, float front){
        float h = base + tall * ridge(c, f, o);
        if (te > h) return col;
        float h2 = base + tall * ridge(normalize(c + tg * (0.03 + (h - te) * 1.4)), f, o);
        float face = smoothstep(-0.001, 0.001, h - h2 - (h - te) * 0.25);
        vec3 lit = mix(uSkyHor, uLit, 0.92 - 0.2 * (1.0 - front)), shd = mix(uSkyHor, uShade, 0.5 + 0.4 * front);
        vec3 m = mix(shd, lit, face * uSunAmt + (1.0 - uSunAmt) * 0.22);
        return mix(mix(uSkyHor, shd, 0.55), m, smoothstep(h - tall * 1.25, h - tall * 0.25, te));
      }
      void main(){
        vec3 d = normalize(vDir);
        vec3 col = mix(uSkyHor, uSkyTop, pow(smoothstep(-0.02, 0.62, d.y), 0.62));
        // stars, for the clear nights
        vec2 g = d.xz / (abs(d.y) + 0.4) * 46.0; vec2 cell = floor(g); float hs = h21(cell);
        vec2 off = vec2(h21(cell + 3.1), h21(cell + 7.7)) - 0.5;
        float star = smoothstep(0.09, 0.0, length(fract(g) - 0.5 - off * 0.6)) * step(0.82, hs);
        col += star * uStars * smoothstep(0.02, 0.2, d.y) * (0.5 + 0.5 * sin(uTime * 1.3 + hs * 40.0));
        // the sun is white. No orange anywhere on this mountain.
        float s = max(dot(d, uSunDir), 0.0);
        float sun = smoothstep(0.99962, 0.99978, s) + pow(s, 420.0) * 0.55 + pow(s, 26.0) * 0.2;
        col += (vec3(1.0) - col) * clamp(sun, 0.0, 1.0) * uSunAmt;
        // ranges a long way off: three sheets of paper, white where they face the sun
        float lxz = max(1e-4, length(d.xz)); vec2 c = d.xz / lxz; float te = d.y / lxz;
        if (te < 0.13) {
          vec2 sc = normalize(uSunDir.xz), tg = sc - c * dot(sc, c);
          col = range(col, c, tg, te, 0.020, 0.074, 2.2, 1.3, 0.0);
          col = range(col, c, tg, te, 0.006, 0.058, 3.4, 9.1, 0.5);
          col = range(col, c, tg, te, -0.006, 0.044, 5.2, 4.4, 1.0);
        }
        col = mix(col, uFogCol, smoothstep(0.05, -0.03, d.y));
        // the cloud slab, seen along a ray that never lands
        if (uCloudDen > 0.0) {
          float tIn; float through = slab(cameraPosition, d, 60000.0, tIn);
          float a = 1.0 - exp(-through * uCloudDen);
          vec3 cc = uFogCol;
          if (cameraPosition.y > uCloudTop) { vec3 hit = cameraPosition + d * tIn; cc = cloudTopCol(hit.xz, tIn); }
          col = mix(col, cc, a);
        }
        gl_FragColor = vec4(col, 1.0);
      }`
  });
}

// ---------- falling snow: a box of flakes that follows the camera but stays put in the world ----------
export function snowfall(count, box) {
  const seed = new Float32Array(count * 3), size = new Float32Array(count), rnd = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    seed[i * 3] = Math.random(); seed[i * 3 + 1] = Math.random(); seed[i * 3 + 2] = Math.random();
    size[i] = 0.5 + Math.pow(Math.random(), 2.2) * 1.5; rnd[i] = Math.random();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(seed, 3));
  geo.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
  geo.setAttribute("aRnd", new THREE.BufferAttribute(rnd, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...pick("uTime", "uSnow", "uSnowCol", "uPix", "uLamps", "uLampAmt", "uLampCol", "uFogCol", "uFogDen"), uBox: { value: new THREE.Vector3(box[0], box[1], box[2]) }, uWind: { value: new THREE.Vector3(0.9, 0, 0.35) } },
    transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `
      attribute float aSize, aRnd;
      uniform float uTime, uSnow, uPix, uLampAmt, uFogDen; uniform vec3 uBox, uWind; uniform vec4 uLamps[${NL}];
      varying float vA; varying float vGlow;
      void main(){
        vec3 p = position * uBox;
        p.y -= uTime * (0.9 + aSize * 0.7);
        p.xz += uWind.xz * uTime * (0.5 + aRnd);
        p.x += sin(uTime * 0.6 + aRnd * 40.0) * 0.4; p.z += cos(uTime * 0.47 + aRnd * 31.0) * 0.4;
        p = mod(p - cameraPosition, uBox) - uBox * 0.5 + cameraPosition;
        vec4 mv = viewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float dist = max(0.5, -mv.z);
        gl_PointSize = clamp(aSize * 0.075 * uPix / dist, 1.2, 34.0);
        vec3 q = abs(p - cameraPosition) / (uBox * 0.5);
        float edge = 1.0 - smoothstep(0.7, 1.0, max(q.x, max(q.y, q.z)));
        float g = 0.0;
        for (int i = 0; i < ${NL}; i++) { vec3 dl = p - uLamps[i].xyz; float under = smoothstep(1.0, -0.5, dl.y); float r = uLamps[i].w * (0.3 + 0.07 * max(0.0, -dl.y)); g += exp(-dot(dl.xz, dl.xz) / (r * r)) * under; }
        vGlow = clamp(g * uLampAmt, 0.0, 1.0);
        vA = edge * step(aRnd, uSnow) * exp(-dist * uFogDen * 3.0) * smoothstep(0.4, 1.6, dist);
      }`,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform vec3 uSnowCol, uLampCol; varying float vA; varying float vGlow;
      void main(){
        float r = length(gl_PointCoord - 0.5);
        float disc = smoothstep(0.5, 0.18, r);
        vec3 col = mix(uSnowCol, uLampCol, vGlow);
        gl_FragColor = vec4(col, disc * vA * (0.5 + 0.5 * vGlow));
      }`
  });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 20;
  return pts;
}

// ---------- the skier's twin tracks ----------
// aCentre is the middle of one ski's track, aSide is the half width. They widen with distance so the line still reads from across the valley.
export function trackMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { ...pick(...ATMOS_U, "uReveal", "uTrackAmt", "uLit", "uShade", "uSunAmt") },
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec3 aSide; attribute vec3 aT; attribute float aZ; // aT = (half the gap between the skis, half a track's width, which edge)
      uniform vec3 uSunDir;
      varying vec3 vW; varying float vZ; varying float vEdge; varying float vSun;
      void main(){
        float dist = distance(cameraPosition, position);
        float grow = 1.0 + max(0.0, dist - 30.0) * 0.011;
        vec3 p = position + aSide * (aT.x + aT.y * aT.z) * grow; p.y += 0.05 + (grow - 1.0) * 0.2;
        vW = p; vZ = aZ; vEdge = aT.z; vSun = dot(normalize(aSide.xz), normalize(uSunDir.xz));
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec3 vW; varying float vZ; varying float vEdge; varying float vSun;
      uniform float uReveal, uTrackAmt, uSunAmt; uniform vec3 uLit, uShade;
      ${ATMOS}
      void main(){
        float a = smoothstep(uReveal, uReveal - 3.0, vZ) * uTrackAmt;
        if (a < 0.01) discard;
        // a trench: the wall on the sun's side is in shade, the far wall catches the light
        float e = abs(vEdge), s = vEdge * clamp(vSun * 4.0, -1.0, 1.0);
        vec3 col = mix(uShade, uLit, 0.34);
        col = mix(col, uShade * 0.94, smoothstep(-0.15, 0.35, s) * uSunAmt);
        col = mix(col, uLit, smoothstep(-0.5, -0.78, s) * uSunAmt);
        col = mix(col, mix(uShade, uLit, 0.2), 1.0 - uSunAmt);
        gl_FragColor = vec4(atmos(col, vW), a * smoothstep(1.0, 0.86, e) * 0.95);
      }`
  });
}

// ---------- powder in the air ----------
export function sprayMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: pick(...ATMOS_U, "uPix", "uLit", "uShade"),
    transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `
      attribute float aSize, aAlpha; uniform float uPix; varying float vA; varying vec3 vW;
      void main(){ vec4 mv = viewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; vW = position;
        gl_PointSize = clamp(aSize * uPix / max(1.0, -mv.z), 1.0, 220.0); vA = aAlpha; }`,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying float vA; varying vec3 vW; uniform vec3 uLit, uShade;
      ${ATMOS}
      void main(){
        vec2 c = gl_PointCoord - 0.5; float r = length(c);
        float disc = smoothstep(0.5, 0.41, r);
        // a puff with a lit top and a blue belly, like the rest of the hill
        float belly = smoothstep(0.03, 0.09, c.y - 0.04 + c.x * c.x * 1.1);
        vec3 col = mix(uLit, mix(uShade, uLit, 0.52), belly);
        gl_FragColor = vec4(atmos(col, vW), disc * min(1.0, vA * 1.7));
      }`
  });
}

// ---------- diamond dust: ice crystals hanging in cold sunlit air, each one catching the sun for a moment ----------
export function diamondDust(count, box) {
  const seed = new Float32Array(count * 3), rnd = new Float32Array(count);
  for (let i = 0; i < count; i++) { seed[i * 3] = Math.random(); seed[i * 3 + 1] = Math.random(); seed[i * 3 + 2] = Math.random(); rnd[i] = Math.random(); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(seed, 3));
  geo.setAttribute("aRnd", new THREE.BufferAttribute(rnd, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...pick("uTime", "uDust", "uPix"), uBox: { value: new THREE.Vector3(box[0], box[1], box[2]) } },
    transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `
      attribute float aRnd; uniform float uTime, uDust, uPix; uniform vec3 uBox; varying float vA;
      void main(){
        vec3 p = position * uBox;
        p.y -= uTime * (0.05 + aRnd * 0.1); p.x += uTime * 0.12 + sin(uTime * 0.3 + aRnd * 50.0) * 0.3;
        p = mod(p - cameraPosition, uBox) - uBox * 0.5 + cameraPosition;
        vec4 mv = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
        float dist = max(0.5, -mv.z);
        gl_PointSize = clamp((0.05 + aRnd * 0.05) * uPix / dist, 2.0, 9.0);
        vec3 q = abs(p - cameraPosition) / (uBox * 0.5);
        float glint = pow(max(0.0, sin(uTime * (0.9 + aRnd * 1.6) + aRnd * 190.0)), 14.0);
        vA = glint * uDust * (1.0 - smoothstep(0.7, 1.0, max(q.x, max(q.y, q.z)))) * smoothstep(0.8, 2.5, dist);
      }`,
    fragmentShader: /* glsl */ `
      precision highp float; varying float vA;
      void main(){
        vec2 c = abs(gl_PointCoord - 0.5);
        float star = max(1.0 - (c.x * 9.0 + c.y * 2.2), 1.0 - (c.y * 9.0 + c.x * 2.2));
        gl_FragColor = vec4(1.0, 1.0, 1.0, clamp(star, 0.0, 1.0) * vA);
      }`
  });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 21;
  return pts;
}

// ---------- long blue tree shadows ----------
export function shadowMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: pick(...ATMOS_U, "uShade", "uShadowLen", "uShadowAmt"),
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec3 iBase; attribute vec3 iNormal; attribute vec2 iSize;
      uniform float uShadowLen; uniform vec3 uSunDir; varying vec2 vUv; varying vec3 vW;
      void main(){
        vec2 dir = normalize(-uSunDir.xz); vec2 right = vec2(dir.y, -dir.x);
        float along = position.z * iSize.y * uShadowLen, across = position.x * iSize.x * (1.0 + position.z * 1.6);
        vec2 o = dir * along + right * across;
        vec3 p = iBase + vec3(o.x, 0.0, o.y);
        p.y = iBase.y - (o.x * iNormal.x + o.y * iNormal.z) / max(0.3, iNormal.y) + 0.06;
        vUv = position.xz; vW = p;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv; varying vec3 vW; uniform vec3 uShade; uniform float uShadowAmt;
      ${ATMOS}
      void main(){
        float x = abs(vUv.x) * 2.0, z = vUv.y;
        float stem = smoothstep(1.0, 0.45, x) * smoothstep(1.0, 0.55, z);
        float crown = smoothstep(0.34, 0.1, length(vec2(vUv.x * 0.9, (z - 0.72) * 0.75)));
        float a = max(stem * 0.8, crown * 0.6) * smoothstep(0.0, 0.03, z);
        gl_FragColor = vec4(atmos(uShade * 0.86, vW), a * uShadowAmt * 0.62);
      }`
  });
}
