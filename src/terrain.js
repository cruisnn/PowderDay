import * as THREE from 'three';
import { air, daylight, sun } from './atmosphere.js';
import { ease, mix } from './course.js';
import { sample } from './land.js';

function snow(floor) {
  return new THREE.ShaderMaterial({
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights), ...daylight,
      floorMap: { value: floor }, upper: { value: 0 } },
    lights: true,
    vertexShader: `
      #include <common>
      #include <shadowmap_pars_vertex>
      attribute vec4 piste;
      attribute vec2 shelter;
      uniform float upper;
      varying vec3 point, slope;
      varying vec2 cover;
      varying vec3 trail;
      void main(){
        point=position;
        point.y+=upper*piste.w;
        trail=vec3(piste.xy,piste.z*mix(1.,smoothstep(102.,136.,piste.y),upper));
        slope=normal;
        cover=shelter;
        vec4 worldPosition=vec4(point,1.);
        vec3 transformedNormal=mat3(viewMatrix)*normal;
        #include <shadowmap_vertex>
        gl_Position=projectionMatrix*viewMatrix*worldPosition;
      }`,
    fragmentShader: `
      #include <common>
      #include <packing>
      #include <lights_pars_begin>
      #include <shadowmap_pars_fragment>
      #include <shadowmask_pars_fragment>
      ${air}
      uniform sampler2D floorMap;
      varying vec3 point, slope, trail;
      varying vec2 cover;
      float hash(vec2 p) {
        vec3 q = fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
        q += dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      void main(){
        vec3 view=cameraPosition-point;
        float dist=length(view);
        view/=dist;
        vec3 n=normalize(slope);
        vec2 st=point.xz;
        float crust=noiseAt(st*.21), drift=noiseAt(st*.047);
        float rock=1.-smoothstep(.59,.87,n.y + .22*(crust-.5) + .27*(drift-.5));
        float textureLight=1.;
        float glitter=0.;
        float closeUp=1.-smoothstep(12.,61.,dist);
        float visibility=cover.x;
        vec2 uv=(st+vec2(235.,520.))/vec2(1536.,768.);
        float shade = 0.;
        if(all(greaterThan(uv,vec2(0.))) && all(lessThan(uv,vec2(1.))))
          shade=texture2D(floorMap,uv).a;
        float light=1.;
        if(dist < 52.) light=getShadowMask();
        light *= visibility*(1.-shade*mix(.19,.68,smoothstep(14.,42.,dist)));
        if(dist < 64.){
          // Centimetre grooves follow the course frame. Filter before Nyquist.
          float groom=smoothstep(.15,.9,trail.z+.3*(crust-.5));
          float u=trail.x*13.4;
          float lines=(1.-smoothstep(.14,.55,fwidth(u)))*groom;
          float tooth=sin(6.28318*u);
          vec2 ripple=vec2(dot(st,vec2(.77,.64)),dot(st,vec2(-.64,.77)));
          vec2 wave=vec2(noiseAt(ripple*vec2(.83,5.6)+crust*1.7),noiseAt(ripple*vec2(1.8,14.)))-.5;
          float detail=noiseAt(st*119.)-.5;
          vec2 across=vec2(dFdx(trail.x),dFdy(trail.x));
          vec2 dir=normalize(across.x*dFdx(st)+across.y*dFdy(st)+vec2(.0001));
          n.xz+=closeUp*(dir*tooth*lines*.089 + wave*mix(.25,.069,groom) + detail*.071);
          n=normalize(n);
          textureLight+=closeUp*(.071*lines*tooth + (.18-.11*groom)*wave.x+.115*detail);
          // Random grains in world space with a view-dependent half-vector.
          vec2 cell=st*32.;
          float seed=hash(floor(cell));
          vec2 offset=fract(cell)-.24-.52*vec2(hash(floor(cell)-3.),hash(floor(cell)+31.));
          float crystal=1.-smoothstep(.055,.25,length(offset));
          float fresnel=pow(1.-clamp(dot(n,view),0.,1.),3.);
          vec3 flake=normalize(n+vec3(seed-.5,0.,hash(floor(cell)+7.)-.5)*2.);
          float spec=pow(max(0.,dot(flake,normalize(view+sunDir))),115.);
          glitter=crystal*spec*(19.+68.*fresnel)*(1.-smoothstep(4.,16.,dist));
        }
        float ndl=dot(n,sunDir);
        // Blue light diffuses back out at the penumbra; warmer direct light stays directional.
        vec3 scatter=vec3(.112,.209,.435)*(.68+.32*n.y)*cover.y;
        scatter+=vec3(.048,.092,.17)*smoothstep(-.4,.31,ndl)*(1.-light);
        float direct=light*max(.0,ndl);
        vec3 powder=scatter+vec3(2.07,1.66,1.19)*direct;
        powder*=textureLight*(.86+.155*crust+.129*drift);
        float beds=noiseAt(vec2(st.x+st.y,point.y*4.)*.18);
        vec3 stone=mix(vec3(.021,.03,.051),vec3(.21,.22,.266),beds*crust)*(.59+direct*1.72);
        vec3 color=mix(powder+glitter*light*smoothstep(.05,.4,ndl),stone,rock);
        gl_FragColor=vec4(haze(color,point),1.);
      }`
  });
}

// Continuous nonuniform grid. Tile indices share the same vertices, normals
// and baked horizon values at the boundaries, including on the upper route.
function axis(start, end) {
  const values = [];
  let x = -6400;
  while (x <= 6400) {
    values.push(x);
    const d = Math.max(start-x,x-end);
    x += d > 3800 ? 56 : d > 1360 ? 24 : d > 335 ? 16 : d > 58 ? 7 : d > 0 ? 4 : 2;
  }
  return values;
}

function lookup(values) {
  const table = new Uint16Array(12801);
  let i = 0;
  for (let j = 0; j < table.length; j++) {
    if (i < values.length-2 && j-6400 >= values[i+1]) i++;
    table[j] = i;
  }
  return x => table[Math.floor(x)+6400];
}

export function terrain(scene, floor) {
  const xs=axis(-26,1060), zs=axis(-260,-48), nx=xs.length, nz=zs.length;
  const ix=lookup(xs), iz=lookup(zs);
  const pos=new THREE.BufferAttribute(new Float32Array(nx*nz*3),3);
  const normal=new THREE.BufferAttribute(new Float32Array(nx*nz*3),3);
  const piste=new THREE.BufferAttribute(new Float32Array(nx*nz*4),4);
  const shelter=new THREE.BufferAttribute(new Float32Array(nx*nz*2),2);
  for (let j=0; j<nz; j++) for (let i=0; i<nx; i++) {
    const k=j*nx+i, x=xs[i], z=zs[j];
    const [y,delta,across,s,groom]=sample(x,z);
    pos.setXYZ(k,x,y,z);
    piste.setXYZW(k,across,s,groom,delta);
  }
  const altitude = (k,upper) => pos.getY(k) + (upper ? piste.getW(k) : 0);
  function height(x,z,upper=false) {
    const i=ix(x), j=iz(z), k=j*nx+i;
    const a=(x-xs[i])/(xs[i+1]-xs[i]), b=(z-zs[j])/(zs[j+1]-zs[j]);
    // Match the diagonal in the triangle index, including tree and rock roots.
    if (a+b<1) return altitude(k,upper)*(1-a-b)+altitude(k+1,upper)*a+altitude(k+nx,upper)*b;
    return altitude(k+nx+1,upper)*(a+b-1)+altitude(k+nx,upper)*(1-a)+altitude(k+1,upper)*(1-b);
  }
  for (let j=0; j<nz; j++) for (let i=0; i<nx; i++) {
    const k=j*nx+i, x=xs[i], z=zs[j], y=pos.getY(k);
    const l=i ? k-1 : k, r=i<nx-1 ? k+1 : k, a=j ? k-nx : k, b=j<nz-1 ? k+nx : k;
    const dx=(pos.getY(l)-pos.getY(r))/(pos.getX(r)-pos.getX(l));
    const dz=(pos.getY(a)-pos.getY(b))/(pos.getZ(b)-pos.getZ(a));
    const len=Math.sqrt(dx*dx+dz*dz+1);
    normal.setXYZ(k,dx/len,1/len,dz/len);
    let horizon=-1;
    for (let d=16; d<1600; d*=1.53) {
      const u=x+sun.x*d, v=z+sun.z*d;
      if (u>6300 || v < -6300) break;
      horizon=Math.max(horizon,(height(u,v)-y)/d);
    }
    const hollow=(pos.getY(l)+pos.getY(r)+pos.getY(a)+pos.getY(b)-4*y);
    shelter.setXY(k,1-ease(sun.y-.055,sun.y+.055,horizon),1-.4*ease(0,20,hollow));
  }
  const mat=snow(floor), size=80;
  for (let j=0; j<nz-1; j+=size) for (let i=0; i<nx-1; i+=size) {
    const geom=new THREE.BufferGeometry(), indices=[], box=new THREE.Box3();
    const right=Math.min(nx-1,i+size), end=Math.min(nz-1,j+size);
    for (let t=j; t<=end; t++) for (let q=i; q<=right; q++) {
      const k=t*nx+q;
      if (q<right && t<end) indices.push(k,k+nx,k+1,k+1,k+nx,k+nx+1);
      box.expandByPoint(new THREE.Vector3(xs[q],pos.getY(k),zs[t]));
    }
    geom.setAttribute('position',pos);
    geom.setAttribute('normal',normal);
    geom.setAttribute('piste',piste);
    geom.setAttribute('shelter',shelter);
    geom.setIndex(indices);
    geom.boundingSphere=box.expandByScalar(19).getBoundingSphere(new THREE.Sphere());
    const mesh=new THREE.Mesh(geom,mat);
    mesh.receiveShadow=true;
    scene.add(mesh);
  }
  return { height, select(upper) { mat.uniforms.upper.value=+upper; } };
}
