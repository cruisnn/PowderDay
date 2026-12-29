// What hangs in the air: powder thrown off the skis, snow coming down, and ice crystals glinting on a clear cold morning.
// All three read their light from the same numbers as the rest of the mountain.
import * as THREE from "three";
import { G, GLSL_UNIFORMS, GLSL_FOG } from "./atmos.js";
import { clamp, lerp, smooth } from "./land.js";
import { groomed } from "./course.js";

// light from the lamps on something small and white hanging in the air, and how much air is in front of it
const GLSL_AIR = /* glsl */`
vec3 lopLampGlow( vec3 p ) {
	vec3 sum = vec3( 0.0 );
	if ( uLampAmt > 0.002 ) for ( int k = 0; k < uLampCount; k ++ ) {
		vec4 lamp = uLamps[ k ];
		vec3 toL = lamp.xyz - p;
		float d2 = dot( toL, toL ), r2 = lamp.w * 30.0;
		if ( d2 < r2 ) { float f = 1.0 - d2 / r2; sum += uLampCol * ( uLampAmt * lamp.w * f * f / max( d2, 0.3 ) ); }
	}
	return sum * 0.3;
}
vec4 lopBehindAir( vec3 p ) {
	vec3 d = p - cameraPosition; float dist = length( d ); d /= max( dist, 0.0001 );
	return vec4( lopAirCol( d ), exp( - lopAir( cameraPosition, d, dist ) ) );
}
`;
const HEAD = GLSL_UNIFORMS + GLSL_FOG + GLSL_AIR;

// ---------- powder off the skis ----------
// Two sizes of thing: torn wisps of fine powder that hang, and grains that fly and fall. A wisp is a ragged piece of noise that
// wears away from its edges as it ages, darker on the side turned from the sun, and it sits in the same shade as the snow below it.
const SPRAY_VS = /* glsl */`
${HEAD}
attribute float aSize; attribute float aAlpha; attribute float aSeed; attribute float aAge;
varying float vA; varying vec3 vGlow; varying vec4 vAir; varying float vSun; varying float vShade; varying vec4 vPick; varying vec2 vToSun; varying float vWear;
void main() {
	vec4 mv = viewMatrix * vec4( position, 1.0 );
	gl_Position = projectionMatrix * mv;
	// a wisp has thickness: judge its depth from its near side, or the slope would slice it off along a straight line
	vec4 lift = projectionMatrix * vec4( mv.xyz * ( 1.0 - min( 0.4, aSize * 0.75 / max( 0.6, length( mv.xyz ) ) ) ), 1.0 );
	gl_Position.z = lift.z / lift.w * gl_Position.w;
	float grain = step( aSeed, 0.0 ), px = aSize / ( max( 0.6, - mv.z ) * uPix );
	gl_PointSize = clamp( px, mix( 2.0, 1.3, grain ), 150.0 );
	// a grain smaller than a pixel is drawn a pixel wide and fainter instead
	vA = aAlpha * mix( 1.0, min( 1.0, px * px / 1.7 ), grain ) * smoothstep( 0.5, 2.2, - mv.z );
	if ( vA <= 0.0 ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );
	vGlow = lopLampGlow( position ); vAir = lopBehindAir( position );
	float s = max( dot( normalize( position - cameraPosition ), uSunDir ), 0.0 );
	vSun = s * s * s * s;
	vec2 uv = ( position.xz - uDomain.xy ) * uDomain.zw;
	vec4 fl = texture2D( uFloor, uv );
	vShade = smoothstep( -0.03, 0.035, uFar.x - texture2D( uHorizon, uv ).r ) * ( 1.0 - 0.85 * mix( fl.g, fl.b, uFar.w ) * uFar.y );
	float k = abs( aSeed ), a = k * 6.2832 * 7.0 + ( k - 0.5 ) * aAge * 1.4;
	vPick = vec4( cos( a ), sin( a ), fract( k * 17.31 ), fract( k * 5.77 ) );
	vec3 sv = mat3( viewMatrix ) * uSunDir; vToSun = normalize( vec2( sv.x, - sv.y ) + 0.0001 ) * ( 1.0 - 0.6 * abs( sv.z ) );
	vWear = grain > 0.5 ? -1.0 : aAge;
}`;
const SPRAY_FS = /* glsl */`
precision highp float;
uniform vec3 uLit; uniform vec3 uDim; uniform vec3 uSunCol; uniform sampler2D uWisp;
varying float vA; varying vec3 vGlow; varying vec4 vAir; varying float vSun; varying float vShade; varying vec4 vPick; varying vec2 vToSun; varying float vWear;
float wisp( vec2 c ) {
	vec2 q = mat2( vPick.x, vPick.y, - vPick.y, vPick.x ) * c;
	float n = texture2D( uWisp, q * 0.26 + vPick.zw ).r * 0.74 + texture2D( uWisp, q * 1.1 + vPick.wz ).g * 0.26;
	return clamp( ( 1.0 - length( c ) * 2.0 ) * 0.9 + ( n - 0.5 ) * 1.7 - 0.12 - 0.42 * vWear, 0.0, 1.0 );
}
void main() {
	vec2 c = gl_PointCoord - 0.5;
	float body, lit = 0.8;
	if ( vWear < 0.0 ) body = smoothstep( 0.5, 0.2, length( c ) );
	else {
		float rim = smoothstep( 0.5, 0.36, length( c ) );
		body = wisp( c ) * rim;
		if ( body > 0.0 ) lit = clamp( 0.8 - 0.95 * ( wisp( c + vToSun * 0.2 ) - body ) - 0.2 * body, 0.45, 1.0 );
		body = body * body * ( 2.2 - 1.2 * body );
	}
	if ( body * vA < 0.004 ) discard;
	vec3 col = uDim * ( 0.82 + 0.18 * lit ) + ( uLit * lit + uSunCol * ( 0.16 * vSun * ( 1.0 - 0.6 * body ) ) ) * vShade + vGlow;
	gl_FragColor = vec4( mix( vAir.rgb, col, vAir.a ), body * vA );
}`;

// ragged noise that tiles, two independent sheets of it: soft clumps in red, fine tearing in green
function wispTexture() {
  const S = 128, d = new Uint8Array(S * S * 4), at = [];
  let r = 91; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 65536; i++) at.push(rnd());
  const layer = (x, y, f, o) => {
    const u = x / S * f, v = y / S * f, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b);
    const h = (m, n) => at[(((m % f) + (n % f) * 61 + o * 7919) & 65535)];
    return lerp(lerp(h(i, j), h(i + 1, j), p), lerp(h(i, j + 1), h(i + 1, j + 1), p), q);
  };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) for (let c = 0; c < 2; c++) {
    let s = 0, w = 0;
    for (let o = 0, f = c ? 8 : 4, a = 1; o < 4; o++, f *= 2, a *= 0.6) { s += a * (1 - Math.abs(layer(x, y, f, o + c * 9) * 2 - 1) * (o ? 1 : 0.6)); w += a; }
    d[(y * S + x) * 4 + c] = clamp((s / w - 0.28) * 1.75, 0, 1) * 255;
  }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

function createSpray(lite, groundAt) {
  const N = lite ? 600 : 1200;
  const pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), age = new Float32Array(N), life = new Float32Array(N), big = new Float32Array(N);
  const size = new Float32Array(N), alpha = new Float32Array(N), seed = new Float32Array(N), worn = new Float32Array(N), ride = new Float32Array(N);   // seed below zero: a grain
  const geo = new THREE.BufferGeometry();
  const aPos = new THREE.BufferAttribute(pos, 3), aSize = new THREE.BufferAttribute(size, 1), aAlpha = new THREE.BufferAttribute(alpha, 1), aSeed = new THREE.BufferAttribute(seed, 1), aAge = new THREE.BufferAttribute(worn, 1);
  for (const a of [aPos, aSize, aAlpha, aSeed, aAge]) a.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute("position", aPos); geo.setAttribute("aSize", aSize); geo.setAttribute("aAlpha", aAlpha); geo.setAttribute("aSeed", aSeed); geo.setAttribute("aAge", aAge);
  const U = { ...G, uLit: { value: new THREE.Color() }, uDim: { value: new THREE.Color() }, uWisp: { value: wispTexture() } };
  const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: SPRAY_VS, fragmentShader: SPRAY_FS, transparent: true, depthWrite: false, fog: false, toneMapped: false });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false; points.renderOrder = 19; points.visible = false;

  let next = 0, live = 0, owed = 0, wasAir = false, wasStun = 0, seen = false;
  const rnd = Math.random;
  // one puff: where, which way, how big it ends up, how long it hangs, and how old it already is
  function puff(x, y, z, vx, vy, vz, s, secs, old = 0, grain = false) {
    const i = next; next = (next + 1) % N;
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
    vel[i * 3] = vx; vel[i * 3 + 1] = vy; vel[i * 3 + 2] = vz;
    big[i] = s; life[i] = secs; age[i] = 0; seed[i] = (rnd() * 0.98 + 0.01) * (grain ? -1 : 1); ride[i] = -1;
    if (old > 0) move(i, old);
  }
  function move(i, dt) {
    // powder is stopped by the air and settles; a grain keeps going and drops
    const g = seed[i] < 0, drag = Math.exp(-dt * (g ? 0.9 : 2.5)), j = i * 3;
    if (ride[i] >= 0) {     // the wave round the shins keeps up with the rider and follows the ground
      ride[i] += vel[j + 1] * dt; pos[j] += vel[j] * dt; pos[j + 2] += vel[j + 2] * dt; pos[j + 1] = groundAt(pos[j], pos[j + 2]) + ride[i];
      age[i] += dt; return;
    }
    vel[j] *= drag; vel[j + 2] *= drag; vel[j + 1] = vel[j + 1] * drag - (g ? 7.5 : 1.7) * dt;
    pos[j] += vel[j] * dt; pos[j + 1] += vel[j + 1] * dt; pos[j + 2] += vel[j + 2] * dt;
    age[i] += dt;
  }
  // what the skis throw right now: more with speed, with the edge set, in a skid and in deep snow
  function rate(k, deep) {
    if (k.air || k.steel || k.v < 2.2) return 0;
    const edge = Math.abs(clamp(k.lean, -1, 1));
    return Math.min(N / 2.6, k.v * (1.5 + deep * 7 + edge * edge * 24 * lerp(0.5, 1, deep) + (k.slide ? 26 : 0)));
  }
  function throwFrom(k, deep, back, old) {
    const fx = Math.sin(k.a), fz = Math.cos(k.a), lx = fz, lz = -fx;        // forward, and the rider's left
    const lean = clamp(k.lean, -1, 1), out = k.slide ? (rnd() < 0.5 ? -1 : 1) : -Math.sign(lean || (rnd() - 0.5));
    const edge = Math.abs(lean), push = k.v * (0.1 + 0.26 * edge) * (0.5 + rnd());
    const side = out * (0.25 + rnd() * 0.3), along = -0.7 + rnd() * 1.1 - back;
    const x = k.x + fx * along + lx * side, z = k.z + fz * along + lz * side;
    const fwd = k.v * (k.slide ? 0.55 : 0.3) * (0.6 + rnd() * 0.6);
    const thin = deep < 0.3 && !k.slide;      // a combed piste gives up a dusting, not a cloud
    const y = (back > 0 ? groundAt(x, z) : k.y) + 0.06, up = (1.2 + edge * 2.6 + k.v * 0.07) * lerp(0.6, 1, deep);
    if (!thin || rnd() < 0.5) puff(x, y + (thin ? 0.02 : 0.1) + rnd() * 0.15, z,
      lx * out * push + fx * fwd + (rnd() - 0.5) * 1.2, 0.5 + rnd() * up, lz * out * push + fz * fwd + (rnd() - 0.5) * 1.2,
      (0.5 + rnd() * 1.1 + edge * 0.8) * (thin ? 0.3 : 1), (0.7 + rnd() * 1.2) * (thin ? 0.45 : 1), old);
    // the wave that rolls along at shin height with the rider, so the legs come up out of the snow rather than through it
    if (deep > 0.3 && old < 0.45) {
      const f = 0.75 - rnd() * 0.8 - back, s = (rnd() - 0.5) * 0.75, i = next, keep = k.v * (0.93 + rnd() * 0.04);
      puff(k.x + fx * f + lx * s, k.y, k.z + fz * f + lz * s, fx * keep, 0.25 + rnd() * 0.5, fz * keep, 0.22 + rnd() * 0.3, 0.3 + rnd() * 0.3);
      ride[i] = 0.02 + rnd() * 0.05; move(i, old + 0.001);
    }
    for (let n = 0; n < 4; n++) {
      const far = 0.7 + rnd() * 0.9;
      puff(x + (rnd() - 0.5) * 0.3, y + rnd() * 0.15, z + (rnd() - 0.5) * 0.3,
        lx * out * push * far + fx * fwd + (rnd() - 0.5) * 1.6, 0.8 + rnd() * up * 1.25, lz * out * push * far + fz * fwd + (rnd() - 0.5) * 1.6,
        n === 0 && deep > 0.3 ? 0.014 + rnd() * rnd() * 0.03 : 0.008 + rnd() * rnd() * rnd() * 0.05, 0.35 + rnd() * 0.6, old, true);
    }
  }
  function burst(k, n, power) {
    for (let i = 0; i < n; i++) {
      const a = rnd() * 6.2832, r = rnd() * 0.8, sp = power * (0.3 + rnd());
      puff(k.x + Math.cos(a) * r, k.y + 0.15, k.z + Math.sin(a) * r, Math.cos(a) * sp + Math.sin(k.a) * k.v * 0.3, 1 + rnd() * power * 0.7, Math.sin(a) * sp + Math.cos(k.a) * k.v * 0.3, 0.8 + rnd() * 1.2, 0.7 + rnd() * 0.9);
    }
  }

  function update(S, E, dt) {
    const k = S && S.skier;
    if (!k || !k.show) { if (live === 0) { points.visible = false; seen = false; return; } }
    else {
      const deep = 1 - groomed(k.x, k.z), per = rate(k, deep);
      if (!seen && per > 0 && k.v > 8) {
        // first sight of someone already at speed: lay down the last second of spray behind them
        for (let i = 0, n = Math.min(N, per * 0.9); i < n; i++) { const old = rnd() * 0.95; throwFrom(k, deep, k.v * old, old); }
      }
      seen = true;
      owed += per * dt;
      while (owed >= 1) { owed -= 1; throwFrom(k, deep, 0, rnd() * dt); }
      if (wasAir && !k.air && k.v > 3) burst(k, lite ? 22 : 46, 2.2 + k.v * 0.12);
      if (k.stun > 0 && wasStun <= 0) burst(k, lite ? 40 : 90, 4.5);
      wasAir = k.air; wasStun = k.stun;
    }
    live = 0;
    for (let i = 0; i < N; i++) {
      if (life[i] <= 0) { alpha[i] = 0; continue; }
      if (dt > 0) move(i, dt);
      const t = age[i] / life[i];
      if (t >= 1) { life[i] = 0; alpha[i] = 0; continue; }
      live++;
      worn[i] = t;
      if (seed[i] < 0) { size[i] = big[i]; alpha[i] = 0.9 * (1 - t * t); continue; }
      size[i] = big[i] * (0.4 + 1.5 * Math.sqrt(t));
      alpha[i] = 0.55 * smooth(0, 0.08, t) * Math.pow(1 - t, 1.35);
    }
    aPos.needsUpdate = aSize.needsUpdate = aAlpha.needsUpdate = aSeed.needsUpdate = aAge.needsUpdate = true;
    points.visible = live > 0;
    // the sky's share and the sun's share of the light on a cloud of snow
    // and what the snow around it throws back up, which is nearly white: powder in the shade is pale slate, not blue
    U.uDim.value.copy(E.zen).lerp(E.hor, 0.55).multiplyScalar(E.skyI * E.amb * 0.56);
    const d = U.uDim.value, grey = d.r * 0.25 + d.g * 0.6 + d.b * 0.15;
    d.setRGB(lerp(d.r, grey, 0.3) * 1.04, lerp(d.g, grey, 0.25) * 0.99, lerp(d.b, grey, 0.1) * 1.08).multiply(E.shade).add(_c.copy(E.sunCol).multiplyScalar(E.sunI * 0.008));
    // A cloud of ice bounces the sun around inside itself, so it reads whiter than the light that hits it.
    U.uLit.value.copy(E.sunCol).lerp(_c.setRGB(1, 1, 1), 0.5).multiplyScalar(E.sunI * 0.185);
  }
  return { points, update, count: () => live };
}

// ---------- snow coming down: a box of flakes that follows the camera but stays put in the world ----------
const FLAKE_VS = /* glsl */`
${HEAD}
attribute float aSize; attribute float aRnd;
uniform float uSnow; uniform vec3 uBox; uniform vec3 uWind; uniform vec3 uFlake;
varying float vA; varying vec3 vCol;
void main() {
	vec3 p = position * uBox;
	p.y -= uTime * ( 0.9 + aSize * 0.7 );
	p.xz += uWind.xz * uTime * ( 0.5 + aRnd );
	p.x += sin( uTime * 0.6 + aRnd * 40.0 ) * 0.4; p.z += cos( uTime * 0.47 + aRnd * 31.0 ) * 0.4;
	p = mod( p - cameraPosition, uBox ) - uBox * 0.5 + cameraPosition;
	vec4 mv = viewMatrix * vec4( p, 1.0 );
	gl_Position = projectionMatrix * mv;
	float dist = max( 0.5, - mv.z );
	gl_PointSize = clamp( aSize * 0.05 / ( dist * uPix ), 1.3, 30.0 );
	vec3 q = abs( p - cameraPosition ) / ( uBox * 0.5 );
	float edge = 1.0 - smoothstep( 0.7, 1.0, max( q.x, max( q.y, q.z ) ) );
	vec4 air = lopBehindAir( p );
	vCol = mix( air.rgb, uFlake + lopLampGlow( p ) * 3.0, air.a );
	vA = edge * step( aRnd, uSnow ) * smoothstep( 0.4, 1.6, dist ) * mix( 0.35, 1.0, air.a );
	if ( vA <= 0.0 ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );
}`;
const FLAKE_FS = /* glsl */`
precision highp float;
varying float vA; varying vec3 vCol;
void main() {
	float disc = smoothstep( 0.5, 0.16, length( gl_PointCoord - 0.5 ) );
	gl_FragColor = vec4( vCol, disc * vA * 0.85 );
}`;

// ---------- diamond dust: ice crystals hanging in cold sunlit air, each one catching the sun for a moment ----------
const DUST_VS = /* glsl */`
${HEAD}
attribute float aRnd;
uniform float uDust; uniform vec3 uBox;
varying float vA;
void main() {
	vec3 p = position * uBox;
	p.y -= uTime * ( 0.05 + aRnd * 0.1 ); p.x += uTime * 0.12 + sin( uTime * 0.3 + aRnd * 50.0 ) * 0.3;
	p = mod( p - cameraPosition, uBox ) - uBox * 0.5 + cameraPosition;
	vec4 mv = viewMatrix * vec4( p, 1.0 );
	gl_Position = projectionMatrix * mv;
	float dist = max( 0.5, - mv.z );
	gl_PointSize = clamp( ( 0.05 + aRnd * 0.05 ) / ( dist * uPix ), 2.0, 9.0 );
	vec3 q = abs( p - cameraPosition ) / ( uBox * 0.5 );
	float glint = pow( max( 0.0, sin( uTime * ( 0.9 + aRnd * 1.6 ) + aRnd * 190.0 ) ), 14.0 );
	vA = glint * uDust * ( 1.0 - smoothstep( 0.7, 1.0, max( q.x, max( q.y, q.z ) ) ) ) * smoothstep( 0.8, 2.5, dist );
	if ( vA <= 0.003 ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );
}`;
const DUST_FS = /* glsl */`
precision highp float;
uniform vec3 uSunCol;
varying float vA;
void main() {
	vec2 c = abs( gl_PointCoord - 0.5 );
	float star = max( 1.0 - ( c.x * 9.0 + c.y * 2.2 ), 1.0 - ( c.y * 9.0 + c.x * 2.2 ) );
	gl_FragColor = vec4( uSunCol * 0.42, clamp( star, 0.0, 1.0 ) * vA );
}`;

function cloud(count, box, vs, fs, extra, order, blending) {
  const seed = new Float32Array(count * 3), size = new Float32Array(count), rnd = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    seed[i * 3] = Math.random(); seed[i * 3 + 1] = Math.random(); seed[i * 3 + 2] = Math.random();
    size[i] = 0.5 + Math.pow(Math.random(), 2.2) * 1.5; rnd[i] = Math.random();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(seed, 3));
  geo.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
  geo.setAttribute("aRnd", new THREE.BufferAttribute(rnd, 1));
  const uniforms = { ...G, uBox: { value: new THREE.Vector3(box[0], box[1], box[2]) }, ...extra };
  const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: vs, fragmentShader: fs, transparent: true, depthWrite: false, fog: false, toneMapped: false, blending: blending || THREE.NormalBlending });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false; pts.renderOrder = order; pts.visible = false;
  return pts;
}

const _c = new THREE.Color();
// A part for the world: fx(ctx) → { name, update }.
export function fx(ctx) {
  const lite = !!ctx.lite;
  const spray = createSpray(lite, ctx.groundAt);
  const flakes = cloud(lite ? 3200 : 9000, [56, 36, 56], FLAKE_VS, FLAKE_FS, { uSnow: { value: 0 }, uWind: { value: new THREE.Vector3(0.9, 0, 0.35) }, uFlake: { value: new THREE.Color() } }, 20);
  const dust = cloud(lite ? 500 : 1300, [40, 24, 40], DUST_VS, DUST_FS, { uDust: { value: 0 } }, 21, THREE.AdditiveBlending);
  ctx.scene.add(spray.points, flakes, dust);
  const FU = flakes.material.uniforms, DU = dust.material.uniforms;
  // &spray=0.8 in the address pretends the skier is that far on edge, so a still picture can show a turn
  const pretend = typeof location === "undefined" ? NaN : parseFloat(new URLSearchParams(location.search).get("spray"));
  const part = {
    name: "fx", stats: null,
    update(S, E, camera, time, dt) {
      spray.update(pretend === pretend && S.skier ? { skier: { ...S.skier, lean: pretend } } : S, E, dt);
      FU.uSnow.value = E.snow; flakes.visible = E.snow > 0.004;
      // a flake is lit by the whole sky, and a little by the sun when there is one
      FU.uFlake.value.copy(E.zen).lerp(E.hor, 0.6).multiplyScalar(E.skyI * E.amb * 1.5).add(_c.copy(E.sunCol).multiplyScalar(E.sunI * 0.12));
      DU.uDust.value = E.dust * E.sunAmt; dust.visible = DU.uDust.value > 0.01;
      part.stats = { spray: spray.count() };
    }
  };
  return part;
}
