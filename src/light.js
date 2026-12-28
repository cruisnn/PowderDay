// One light for everything. The colours of the last run of the day, from
// bluebird afternoon through alpenglow to lantern-lit dusk.
import * as THREE from 'three';
import { clamp, ease, mix } from './math.js';

const DEG = Math.PI / 180;
export const direction = (azimuth, elevation) => new THREE.Vector3(
  Math.sin(azimuth * DEG) * Math.cos(elevation * DEG), Math.sin(elevation * DEG),
  -Math.cos(azimuth * DEG) * Math.cos(elevation * DEG));
export const SUN = direction(-63, 23);

// at: metres down the run. lit, half and shade are the snow in sun, at a
// glancing angle and in shadow. Everything else in the scene is lit to match.
const SCRIPT = [
  { at: 0, lit: '#fffaf0', half: '#b9d3f3', shade: '#5f95de', deep: '#3a6fc0', haze: '#cfe3f5', warm: '#fff0d6', top: '#1d6cb8', mid: '#5fa9e0', low: '#d9ebf6', cloud: '#ffffff', far: '#7fb0de', sun: 1, height: 13, dusk: 0 },
  { at: 620, lit: '#fff6e4', half: '#c3cdf0', shade: '#6390da', deep: '#3b68b8', haze: '#d6e2f2', warm: '#ffe9c4', top: '#2368b2', mid: '#74aedd', low: '#f0e8dc', cloud: '#fffaf0', far: '#86aedb', sun: 1, height: 10, dusk: 0 },
  { at: 1130, lit: '#ffeed3', half: '#cfc0e6', shade: '#6585cf', deep: '#4060ae', haze: '#e6d9e6', warm: '#ffdcae', top: '#2f62a8', mid: '#8dabd6', low: '#fbdcc2', cloud: '#ffecd6', far: '#94a4d4', sun: 1, height: 7, dusk: .05 },
  { at: 1620, lit: '#ffd2c2', half: '#c79fd2', shade: '#5f72c0', deep: '#4152a0', haze: '#e9b9cb', warm: '#ffbf9c', top: '#3a4f98', mid: '#a58fc6', low: '#ffb9a2', cloud: '#ffc4b8', far: '#8e88c4', sun: .95, height: 3, dusk: .3 },
  { at: 1960, lit: '#eab4d2', half: '#a78bc9', shade: '#4d61ae', deep: '#34458e', haze: '#a98fc0', warm: '#f4a3a8', top: '#263a7c', mid: '#6d6bac', low: '#f09cab', cloud: '#d294b8', far: '#66699f', sun: .62, height: -1, dusk: .72 },
  { at: 2270, lit: '#b9a0d4', half: '#8a83c6', shade: '#4458a4', deep: '#2b3c82', haze: '#7378b4', warm: '#d98ba6', top: '#172a62', mid: '#464f95', low: '#c67fa3', cloud: '#8f73a8', far: '#4c5490', sun: .4, height: -4, dusk: 1 }
].map(k => {
  const out = { ...k };
  for (const name in k) if (typeof k[name] === 'string') out[name] = new THREE.Color(k[name]);
  return out;
});
const COLOURS = ['lit', 'half', 'shade', 'deep', 'haze', 'warm', 'top', 'mid', 'low', 'cloud', 'far'];

export function moodAt(d, out = {}) {
  let i = 0;
  while (i < SCRIPT.length - 2 && d > SCRIPT[i + 1].at) i++;
  const a = SCRIPT[i], b = SCRIPT[i + 1], t = clamp((d - a.at) / (b.at - a.at));
  for (const name of COLOURS) (out[name] ??= new THREE.Color()).lerpColors(a[name], b[name], t);
  for (const name of ['sun', 'height', 'dusk']) out[name] = mix(a[name], b[name], t);
  return out;
}

// Uniform objects are shared by reference, so every material changes together.
export const light = {
  uSun: { value: SUN }, uDisc: { value: new THREE.Vector3() }, uTime: { value: 0 }, uDusk: { value: 0 }, uPower: { value: 1 },
  uNoise: { value: null }, uShadow: { value: null }, uShadowAt: { value: new THREE.Matrix4() },
  uFigure: { value: null }, uFigureAt: { value: new THREE.Matrix4() }, uSkier: { value: new THREE.Vector3() }, uPixel: { value: 1 }, uFloor: { value: -660 }
};
for (const name of COLOURS) light['u' + name[0].toUpperCase() + name.slice(1)] = { value: new THREE.Color() };

const mood = {};
export function setMood(d, time) {
  moodAt(d, mood);
  for (const name of COLOURS) light['u' + name[0].toUpperCase() + name.slice(1)].value.copy(mood[name]);
  light.uDusk.value = mood.dusk;
  light.uPower.value = mood.sun;
  light.uTime.value = time;
  light.uDisc.value.copy(direction(-41, mood.height));
  return mood;
}

export function noiseTexture(random) {
  const size = 256, data = new Uint8Array(size * size * 4), layers = [];
  // Four tileable channels: soft drift, wind ripple, grain, and stars.
  const field = (cells, seed) => {
    const r = random(seed), v = Float32Array.from({ length: cells * cells }, r);
    return (x, y) => {
      const i = Math.floor(x * cells), j = Math.floor(y * cells), a = ease(0, 1, x * cells - i), b = ease(0, 1, y * cells - j);
      const at = (p, q) => v[(q % cells) * cells + (p % cells)];
      return mix(mix(at(i, j), at(i + 1, j), a), mix(at(i, j + 1), at(i + 1, j + 1), a), b);
    };
  };
  const a = [field(4, 1), field(8, 2), field(16, 3), field(32, 4)], b = [field(8, 5), field(16, 6), field(32, 7), field(64, 8)];
  const grain = random(9), star = random(10);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size, k = (y * size + x) * 4;
    data[k] = 255 * (a[0](u, v) * .5 + a[1](u, v) * .27 + a[2](u, v) * .15 + a[3](u, v) * .08);
    data[k + 1] = 255 * (b[0](u, v) * .42 + b[1](u, v) * .28 + b[2](u, v) * .18 + b[3](u, v) * .12);
    data[k + 2] = 255 * grain();
    data[k + 3] = 255 * star();
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

export const LIGHT = /* glsl */`
  uniform vec3 uSun, uDisc, uLit, uHalf, uShade, uDeep, uHaze, uWarm, uTop, uMid, uLow, uCloud, uFar, uSkier;
  uniform float uTime, uDusk, uPower, uPixel, uFloor;
  uniform sampler2D uNoise;
  uniform highp sampler2DShadow uShadow, uFigure;
  uniform mat4 uShadowAt, uFigureAt;

  // Tree shadows come from a map drawn around the skier. The skier has a small
  // one of their own, so their silhouette stays crisp on the snow.
  float forestShadow(vec3 p) {
    vec3 s = (uShadowAt * vec4(p, 1.)).xyz;
    vec2 edge = smoothstep(vec2(.5), vec2(.44), abs(s.xy - .5));
    float inside = edge.x * edge.y;
    if (inside <= 0.) return -1.;
    const float t = 1. / 2048.;
    s.z -= .0011;
    float v = texture(uShadow, s + vec3(-1.3 * t, -.5 * t, 0.)) + texture(uShadow, s + vec3(1.3 * t, .5 * t, 0.))
      + texture(uShadow, s + vec3(-.5 * t, 1.3 * t, 0.)) + texture(uShadow, s + vec3(.5 * t, -1.3 * t, 0.));
    return v * .25;
  }
  float figureShadow(vec3 p) {
    vec3 s = (uFigureAt * vec4(p, 1.)).xyz;
    if (any(greaterThan(abs(s - .5), vec3(.49)))) return 1.;
    const float t = 1.2 / 512.;
    s.z -= .004;
    return .25 * (texture(uFigure, s + vec3(-t, -t, 0.)) + texture(uFigure, s + vec3(t, t, 0.))
      + texture(uFigure, s + vec3(-t, t, 0.)) + texture(uFigure, s + vec3(t, -t, 0.)));
  }

  // Snow in three tones: cobalt shade, a coloured half-light, clean white sun.
  vec3 snowTone(float sun, float open) {
    vec3 shade = mix(uDeep, uShade, open);
    vec3 c = mix(shade, uHalf, smoothstep(.02, .4, sun));
    c = mix(c, uLit, smoothstep(.31, .56, sun));
    // Even in full sun, a slope that leans away is a breath cooler.
    return c * mix(vec3(.9, .94, .985), vec3(1.05), smoothstep(.46, .92, sun));
  }
  // Any other surface, lit so it belongs beside that snow.
  vec3 paint(vec3 albedo, vec3 n, float shadow, float wrap) {
    float k = max(0., (dot(n, uSun) + wrap) / (1. + wrap)) * shadow;
    vec3 sky = mix(uShade * .82, mix(uShade, uHaze, .4), .5 + .5 * n.y);
    return albedo * (sky * .92 + (uLit * 1.12 - uShade * .35) * smoothstep(0., .85, k) * mix(.75, 1., uPower));
  }
  vec3 skyColour(vec3 dir) {
    float h = dir.y;
    vec3 c = mix(uLow, uMid, smoothstep(-.01, .17, h));
    c = mix(c, uTop, smoothstep(.12, .62, h));
    c = mix(c, uHaze, smoothstep(.015, -.09, h));
    float s = max(0., dot(dir, uDisc));
    return c + (uWarm - c) * (.55 * pow(s, 22.) + .32 * pow(s, 5.)) * mix(1., .6, uDusk);
  }
  // Air gathers between ridges, and glows on the sunny side.
  vec3 air(vec3 c, vec3 p, float start, float end) {
    vec3 v = p - cameraPosition;
    float dist = length(v), f = smoothstep(start, end, dist);
    float s = max(0., dot(v / dist, uDisc));
    vec3 h = mix(uHaze, uWarm, .7 * pow(s, 4.));
    float thin = 1. - exp(-dist * .0013);
    return mix(mix(c, mix(uFar, h, .55), thin * .72), h, f * f);
  }
  vec4 finish(vec3 c) {
    c = max(c, 0.);
    c = mix(c, 1. - exp(-c * 1.35), smoothstep(.75, 1.7, max(c.r, max(c.g, c.b))));
    // A little ordered grain keeps long gradients free of banding.
    float d = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5;
    return vec4(pow(c, vec3(1. / 2.2)) + d / 190., 1.);
  }
`;

export function material(vertexShader, fragmentShader, options = {}) {
  const { uniforms, ...rest } = options;
  const m = new THREE.ShaderMaterial({ vertexShader, fragmentShader: LIGHT + fragmentShader, ...rest });
  // Assigned after construction: ShaderMaterial would otherwise clone nothing but share the wrapper.
  m.uniforms = { ...light, ...uniforms };
  return m;
}
