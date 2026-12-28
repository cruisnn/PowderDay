import * as THREE from 'three';
import { random } from './course.js';

// Linear daylight. The dome, snow, gilded spray and shadow camera share this vector.
export const sun = new THREE.Vector3(.73, .57, -.52).normalize();
const rng = random(712);
const field = new THREE.DataTexture(Uint8Array.from({ length: 256 ** 2 }, () => rng() * 256),
  256, 256, THREE.RedFormat);
field.wrapS = field.wrapT = THREE.RepeatWrapping;
field.magFilter = THREE.LinearFilter;
field.minFilter = THREE.LinearMipmapLinearFilter;
field.generateMipmaps = field.needsUpdate = true;

export const daylight = { sunDir: { value: sun }, grainMap: { value: field } };
export const air = /* glsl */`
  uniform vec3 sunDir;
  uniform sampler2D grainMap;
  float noiseAt(vec2 uv) { return texture2D(grainMap, uv / 256.).r; }
  vec3 horizon(vec3 d) {
    return mix(vec3(.39,.66,1.04), vec3(1.48,1.35,1.14), pow(max(0.,dot(d,sunDir)),6.));
  }
  vec3 haze(vec3 color, vec3 point) {
    vec3 ray = point - cameraPosition;
    float dist = length(ray);
    float dy = ray.y / 490.;
    float column = abs(dy) > .001 ? (1. - exp(-dy)) / dy : 1.;
    float low = smoothstep(70., 480., dist) * (1.-smoothstep(-295., -105., point.y));
    float depth = dist * (.000075 + .000235 * exp(-cameraPosition.y / 490.) * column) + low * .43;
    return mix(horizon(ray/max(dist,.001)), color, exp(-depth));
  }`;

function dome() {
  const material = new THREE.ShaderMaterial({
    uniforms: daylight, side: THREE.BackSide, depthWrite: false,
    vertexShader: `varying vec3 direction;
      void main(){
        direction = position;
        gl_Position = (projectionMatrix * vec4(mat3(viewMatrix)*position,1.)).xyww;
      }`,
    fragmentShader: `${air}
      varying vec3 direction;
      void main(){
        vec3 d = normalize(direction);
        float h = max(.001,d.y), mu = dot(d,sunDir);
        // Single scattering with wavelength-dependent extinction and a forward Mie lobe.
        vec3 betaR = vec3(.0058,.0135,.0331);
        float betaM = .006, g = .79;
        float mass = 1./(h+.025*exp(-h*12.));
        vec3 optical = (betaR*8.4 + betaM*1.25)*mass;
        vec3 transmission = exp(-optical);
        float rayleigh = .0596831*(1.+mu*mu);
        float mie = .0795775*(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5);
        vec3 scatter = (betaR*8.4*rayleigh + betaM*1.25*mie)*mass/optical;
        vec3 sky = vec3(4.1,6.8,11.)*scatter*(1.-transmission);
        // Wisps at cloud level, thinned out above the peaks.
        vec2 st = d.xz/max(h,.025)*vec2(1.4,1.3)+17.;
        float cloud = noiseAt(st)*.54+noiseAt(st*2.9)*.26+noiseAt(st*7.7)*.14+noiseAt(st*19.)*.06;
        sky = mix(sky,vec3(1.47,1.57,1.72),smoothstep(.56,.795,cloud)*.43*(1.-smoothstep(.14,.55,h)));
        sky = mix(horizon(d),sky,1.-exp(-h*12.));
        sky += vec3(1.,.86,.68)*(2.*pow(max(mu,0.),360.)+25.*smoothstep(.99991,.99997,mu));
        gl_FragColor = vec4(sky,1.);
      }`
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 8;
  return mesh;
}

export function lights() {
  return [new THREE.HemisphereLight(0xc5deff, 0x9abbee, 1.72),
    new THREE.DirectionalLight(0xffe6c6, 4.15)];
}

export function atmosphere(scene, renderer, mobile) {
  const [ambient, key] = lights();
  const radius = 23, res = mobile ? 1024 : 2048;
  key.castShadow = true;
  key.shadow.mapSize.set(res, res);
  Object.assign(key.shadow.camera, { left: -radius, right: radius, bottom: -radius, top: radius, near: .5, far: 140 });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.bias = -.00016;
  key.shadow.normalBias = .026;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  scene.add(dome(), ambient, key, key.target);
  const ax = new THREE.Vector3(sun.z, 0, -sun.x).normalize();
  const ay = new THREE.Vector3().crossVectors(sun, ax);
  return focus => {
    const p = key.target.position.copy(focus);
    for (const axis of [ax, ay]) {
      const t = 2 * radius / res, u = p.dot(axis);
      p.addScaledVector(axis, Math.round(u / t) * t - u);
    }
    key.position.copy(p).addScaledVector(sun, 67);
  };
}

// The two channels of the glTF surface attribute carry roughness and finish.
// Reserve the upper range for glass, the mirror coating and emissive paper.
export function finish({ blue = false, ghost = false, atlas = false } = {}) {
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true, side: THREE.DoubleSide, transparent: ghost, depthWrite: !ghost,
    opacity: ghost ? .41 : 1, forceSinglePass: true
  });
  mat.customProgramCacheKey = () => [blue, ghost, atlas].join('/');
  mat.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, daylight);
    shader.vertexShader = 'varying vec2 surface;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n surface = uv;');
    shader.fragmentShader = air + '\nvarying vec2 surface;\n' + shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 point = cameraPosition - vViewPosition*mat3(viewMatrix);
        ${blue ? 'if(diffuseColor.r>.68 && diffuseColor.g<.17) diffuseColor.rgb=vec3(.008,.139,.93);' : ''}
        float coat = surface.y;
        vec3 paint = diffuseColor.rgb;
        if(coat > 2.5) totalEmissiveRadiance = paint * 7.;
        else if(abs(coat-1.5)<.1) totalEmissiveRadiance = paint * 2.8;
        if(paint.r>.49 && paint.g<.23 && paint.b<.086) totalEmissiveRadiance+=paint*.31;
        if(paint.r>0.17 && paint.g<.19 && paint.b<.09)
          diffuseColor.rgb *= .89+.18*noiseAt(point.xz*vec2(5.,28.)+point.y*13.);
      `)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = surface.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = coat < 1. ? coat : 0.;')
      .replace('#include <opaque_fragment>', `
        vec3 eye = normalize(vViewPosition);
        vec3 reflected = reflect(-eye,normal)*mat3(viewMatrix);
        float rim = pow(1.-abs(dot(eye,normal)),3.);
        if(abs(coat-2.) < .1){
          outgoingLight = mix(vec3(.014,.19,.56),vec3(.08,1.3,1.4),smoothstep(-.4,.4,reflected.y));
          outgoingLight = mix(outgoingLight,vec3(1.42,.19,.48),smoothstep(.01,.34,rim));
          outgoingLight += vec3(1.1,.92,.6)*exp(-abs(reflected.y)*19.);
        } else if(coat>.25 && coat<1.) {
          outgoingLight += (.11 + rim*.53)*mix(vec3(.17,.28,.46),vec3(.77,.94,1.1),smoothstep(-.2,.1,reflected.y));
        }
        ${ghost ? 'outgoingLight = mix(outgoingLight,vec3(.04,.77,1.6),.66);' : ''}
        ${atlas ? '' : 'outgoingLight = haze(outgoingLight,point);'}
        #include <opaque_fragment>`);
  };
  return mat;
}
