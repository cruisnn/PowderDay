import * as THREE from 'three';
import { GLTFLoader } from '../vendor/addons/loaders/GLTFLoader.js';
import { grade, heading, KICKERS, LANE, position, RAIL, random, width } from './course.js';
import { air, daylight, finish, lights, sun } from './atmosphere.js';
import { terrain } from './terrain.js';
import { local, noise } from './land.js';

const names = ['skier', 'pine', 'birch', 'rock', 'pennant', 'slalom_gate', 'park_arch',
  'park_kicker', 'park_rail', 'lodge_base', 'lift_station'];
export async function loadModels() {
  const loader = new GLTFLoader();
  const models = {};
  await Promise.all(names.map(async name => {
    const { scene } = await loader.loadAsync('./assets/models/' + name + '.glb');
    models[name] = name === 'skier' ? scene : scene.children[0];
  }));
  return models;
}

// Render the sculpted trees once to mipmapped atlases for the valley. Only
// nearby trees carry full branch geometry and cast live directional shadows.
function portraits(renderer, models) {
  const canopy = new THREE.Scene(), lens = new THREE.OrthographicCamera(-3,3,9,-1,.1,17);
  lens.position.z = 7;
  const [ambient,key] = lights();
  key.position.copy(sun);
  canopy.add(ambient,key);
  const atlas = {}, paint = finish({ atlas: true });
  const card = new THREE.PlaneGeometry(6,10).translate(0,4,0);
  for (const species of ['pine','birch']) {
    const view = new THREE.WebGLRenderTarget(384,640,{
      generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter
    });
    const tree = new THREE.Mesh(models[species].geometry,paint);
    canopy.add(tree);
    renderer.setRenderTarget(view);
    renderer.setClearColor(0,0);
    renderer.render(canopy,lens);
    renderer.setRenderTarget(null);
    canopy.remove(tree);
    atlas[species] = new THREE.ShaderMaterial({
      uniforms: { ...daylight, portrait: { value: view.texture } },
      vertexShader: `${air}
        varying vec2 st;
        varying vec3 fog, tint;
        void main(){
          vec3 root = instanceMatrix[3].xyz;
          vec3 right = normalize(vec3(viewMatrix[0].x,0.,viewMatrix[2].x));
          vec3 p = root+right*length(instanceMatrix[0].xyz)*position.x;
          p.y += instanceMatrix[1].y*position.y;
          st=uv;
          fog=haze(vec3(0.),p);
          tint=(haze(vec3(1.),p)-fog)*(.76+.23*fract(root.x*.37));
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        }`,
      fragmentShader: `
        uniform sampler2D portrait;
        varying vec2 st;
        varying vec3 fog,tint;
        void main(){
          vec4 texel=texture2D(portrait,st);
          if(texel.a<.32) discard;
          gl_FragColor=vec4(texel.rgb*tint/texel.a+fog,1.);
        }`
    });
  }
  paint.dispose();
  renderer.setClearColor(0,1);
  return { atlas,card };
}

function shadowFloor() {
  const sheet = document.createElement('canvas');
  sheet.width=3072;
  sheet.height=1536;
  const g=sheet.getContext('2d');
  g.setTransform(2,0,0,2,470,1040);
  g.fillStyle='rgba(0,0,0,.67)';
  function stamp(x,z,size) {
    if (x < -222 || x > 1280 || z < -502 || z > 232) return;
    g.beginPath();
    g.ellipse(x-3.1*sun.x*size,z-3.1*sun.z*size,4.7*size,1.52*size,Math.atan2(sun.z,sun.x),0,Math.PI*2);
    g.fill();
  }
  const texture=new THREE.CanvasTexture(sheet);
  texture.flipY=false;
  return { stamp,texture };
}

export function mountain(scene,renderer,models,gates,mobile) {
  const rng=random(4631), floor=shadowFloor();
  const land=terrain(scene,floor.texture), { atlas,card }=portraits(renderer,models);
  const paint=finish(), blue=finish({ blue: true });
  const dummy=new THREE.Object3D(), batches=new Map(), close=[];
  let trees=0;
  function place(name,x,z,scale,yaw=0,pitch=0,alt=false,s=null,upper=false) {
    const tree=!!atlas[name];
    const sector=s===null ? 'far' : Math.floor(s/54);
    const id=[name,sector,alt,upper].join('/');
    if (!batches.has(id)) batches.set(id,{ name,alt,upper,items:[], sector });
    dummy.position.set(x,land.height(x,z,upper),z);
    dummy.rotation.set(pitch,yaw,0,'YXZ');
    dummy.scale.setScalar(scale);
    if (name==='park_kicker' && s===KICKERS[0]) dummy.scale.y=.72;
    if (tree) {
      dummy.scale.y*=.87+rng()*.29;
      dummy.scale.x*=.8+rng()*.43;
      dummy.scale.z=dummy.scale.x;
      floor.stamp(x,z,scale);
      trees++;
    }
    dummy.updateMatrix();
    batches.get(id).items.push({ matrix:dummy.matrix.clone(),s,x,z });
    if (s!==null && (name==='park_arch' || name==='lodge_base')) {
      const hearth=name==='lodge_base';
      for (const side of (hearth ? [0] : [-1,1])) {
        const lamp=new THREE.PointLight(0xff9834,hearth ? 58 : 14,hearth ? 9 : 5);
        lamp.position.set(side*4.78,hearth ? 1.8 : 3.49,hearth ? 4.81 : .64).applyMatrix4(dummy.matrix);
        scene.add(lamp);
      }
    }
  }
  function plant(name,s,lateral,scale=1,yaw=0,pitch=0,alt=false,upper=false) {
    const [x,,z]=position(s,lateral,upper);
    place(name,x,z,scale,yaw-heading(s),pitch,alt,s,upper);
  }

  // Break the tree line into groves and open lookouts along the exposed ridge.
  for (const side of [-1,1]) {
    for (let s=-85; s<1160; s+=3.8+rng()*6.4) {
      if (s>1059 && s<1145 || s>-10 && s<19) continue;
      const outside=s>19 && s<270 && side<0 || s>719 && s<850 && side>0;
      const size=.74+rng()*.81;
      const x=side*(width(s)+1.25+rng()*4.6);
      if (!outside || rng()<.24) {
        const species=rng()<(s>721 ? .64 : .21) ? 'birch' : 'pine';
        plant(species,s,x,size,rng()*6);
      }
      if (rng()<.35 || outside && rng()<.58)
        plant('rock',s+.6,side*(width(s)+2.96),.58+rng()*1.14,rng()*6);
      if (!outside) for (let j=0;j<2;j++)
        plant('pine',s+2*rng(),side*(width(s)+8+rng()*15),.88+rng()*1.46,rng()*6);
    }
    for (let s=-75; s<111; s+=6+rng()*9)
      plant(rng()<.5?'rock':'birch',s,side*(width(s,true)+1.63),.87+rng()*.68,rng()*5,0,false,true);
    plant('pennant',6.9,side*5.96,1.14,side<0 ? .09 : -.09);
    plant('pine',7.9,side*10.86,1.35);
    plant('birch',11.29,side*9.24,1.09);
    plant('rock',7.31,side*9.61,1.3);
    plant('pine',17.84,side*15.3,1.8);
    for (let s=1012;s<1080;s+=14) plant('pennant',s,side*6.98,1,side<0 ? Math.PI : 0);
  }
  for (let s=379;s<686;s+=11+rng()*5)
    plant(rng()<.35?'rock':'pine',s,0,.56+rng()*.47,rng()*6);
  for (const g of gates) plant('slalom_gate',g.s,g.x,1,0,0,g.blue);
  plant('park_arch',363,LANE);
  for (const s of KICKERS) plant('park_kicker',s,LANE,1,0,-Math.atan(grade(s)));
  plant('park_rail',RAIL,LANE,1,0,-Math.atan(grade(RAIL)));
  plant('park_arch',1080,0);
  plant('lodge_base',1122,-5.5,1.21,.12);
  plant('lift_station',1121,19.8,1.15,-.28);

  // Clumped woodland, exposed basalt spurs, and scattered huts beyond the ski area.
  for (let i=0;i<(mobile ? 31500 : 52700);i++) {
    const x=rng()*2980-960, z=rng()*2220-1410;
    if (x>-50 && x<1140 && z>-290 && z<4 && local(x,z).distance<42) continue;
    const y=land.height(x,z);
    if (y>145 || noise(x,z,122)*.68+noise(x,z,33)*.32 < .467) continue;
    const cliff=Math.abs(land.height(x+6,z+5)-y)>5.2;
    if (cliff) {
      if (rng()<.016) place('rock',x,z,2+rng()*5,rng()*6);
    } else place(rng()<.14?'birch':'pine',x,z,1.1+rng()*1.79,rng()*6);
  }
  for (let i=0;i<6;i++) {
    const x=220+rng()*920,z=-603-rng()*412;
    place('lodge_base',x,z,.63+rng()*.77,rng()*6);
  }

  for (const { name,alt,upper,items,sector } of batches.values()) {
    const distant=sector==='far', tree=atlas[name];
    function batch(geom,material,dynamic) {
      const mesh=new THREE.InstancedMesh(geom,material,items.length);
      mesh.castShadow=mesh.receiveShadow=!distant && geom!==card;
      if (dynamic) {
        mesh.frustumCulled=false;
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      } else {
        items.forEach(({matrix},i)=>mesh.setMatrixAt(i,matrix));
        mesh.computeBoundingSphere();
      }
      scene.add(mesh);
      return mesh;
    }
    if (tree && distant) batch(card,tree,false);
    else {
      const mesh=batch(models[name].geometry,alt ? blue : paint,!!tree);
      if (distant) continue;
      const stand={mesh,items,upper,sector};
      if (tree) {
        stand.far=batch(card,tree,true);
      }
      close.push(stand);
    }
  }
  let active;
  return {
    height:land.height, trees,
    show(s,x,upper,compact) {
      land.select(upper);
      if (active!==upper) {
        for (const {mesh,far,items,sector} of close) {
          if (sector>2) continue;
          items.forEach((item,i) => {
            item.matrix.elements[13]=land.height(item.x,item.z,upper);
            if (!far) mesh.setMatrixAt(i,item.matrix);
          });
          if (!far) {
            mesh.instanceMatrix.needsUpdate=true;
            mesh.computeBoundingSphere();
          }
        }
        active=upper;
      }
      const [u,,v]=position(s,x,upper);
      for (const {mesh,far,items,upper:onlyUpper,sector} of close) {
        const visible=(!onlyUpper || upper) && (far || sector*54<s+320 && sector*54>s-320);
        mesh.visible=!!visible;
        if (!far) continue;
        far.visible=!!visible;
        if (!visible) continue;
        mesh.count=far.count=0;
        for (const tree of items) {
          const d=(tree.x-u)**2+(tree.z-v)**2;
          const radius=compact ? 12 : mobile ? 17 : 21;
          const target=d<radius**2 ? mesh : far;
          target.setMatrixAt(target.count++,tree.matrix);
        }
        mesh.instanceMatrix.needsUpdate=far.instanceMatrix.needsUpdate=true;
        mesh.visible=mesh.count>0;
        far.visible=far.count>0;
      }
    }
  };
}
