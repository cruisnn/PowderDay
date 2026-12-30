// The interior is a second scene, in the pack's own metres. The porch and the
// path to the lift use deck coordinates, transformed to the mountain at render time.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clamp, LIFT, smooth } from "./land.js";
import { LODGE, PATIO, TRAIL_BOARD, from } from "./places.js";
import { HEX, loadFigure, boardBindings, packMaterial } from "./assets.js";
import { TROPHY, RESORTS } from "../../shared/content.js";

const locals = [
  ["Kenta", 1.65, 2.4, "torii", "night"],
  ["Sora", -2.9, -.7, "larch", "moss"],
  ["Mina", -2.4, 2.5, "blossom", "plum"],
  ["Haru", 2.6, .4, "moss", "larch"]
];
const stop = (id, label, x, z, radius = 2.6) => ({ id, label, x, z, radius });
const inside = [
  stop("board", "Inspect Notice Board", -4.12, -.3, 2.8),
  stop("sill", "Inspect Shot Glasses", 3.88, -.2, 2.8),
  stop("door", "Exit to Village Square", -1.6, 4.7, 2.7),
  ...locals.map(([name, x, z], i) => stop("npc" + i, "Talk to " + name, x, z, 2.6))
];
const localPoint = p => from({ x: 0, z: 0, yaw: -PATIO.yaw }, p.x - PATIO.x, p.z - PATIO.z);
const station = localPoint(LIFT.bottom), entrance = localPoint(from(LODGE, -2.4, 5.6));
const porch = { ...localPoint(from(LODGE, -2.4, 7.75)), yaw: LODGE.yaw };
const spawn = localPoint(from(LODGE, -2.4, 8.15));
const inward = (x,z) => ({ x,z, yaw: Math.atan2(-x,-z) });
const rack = inward(4.9,-4.65), notice = inward(-4.8,5.1);
const benches = [35,-65,-144].map(deg => {
  const a = deg * Math.PI / 180;
  return inward(3.1 * Math.sin(a), 3.1 * Math.cos(a));
});
const outside = [
  stop("rack", "Ski & Snowboard Rack", rack.x, rack.z, 3.0),
  stop("board", "Inspect Notice Board", notice.x, notice.z, 3.0),
  stop("door", "Enter Lodge", entrance.x, entrance.z, 2.9),
  stop("lift", "Catch Chairlift", station.x + 7.2, station.z + 5.65, 4.4)
];
const relative = (obj, p) => from({ x: 0, z: 0, yaw: -obj.yaw }, p.x - obj.x, p.z - obj.z);
const lodgeBase = { ...localPoint(LODGE), yaw: LODGE.yaw };
const onDeck = p => {
  const q = relative(porch, p);
  return Math.max(Math.abs(q.x) - 2.16, Math.abs(q.z) - 1.42);
};
const roomObstacles = [[.8, 4.1, 1.28], [-.79, -2.26, 1.53], ...locals.map(([,x,z]) => [x,z,.56])];
// Capsules follow the long axis of each prop, with space for shoulders at the ends.
const solids = [
  [inward(0,0), 0, 1.32], ...benches.map(b => [b, 1.12, .61]),
  [rack, 1.16, .97], [notice, 1.14, .69],
  [localPoint(from(LODGE,6.2,6.1)), 0, 1.56],
  [localPoint(from(LODGE,-6.8,5.9)), 0, .95],
  [localPoint(from(LODGE,1.8,6.1)), 0, .95]
];
// Slide smoothly along the tangent of any circle/capsule or wall boundary so corners never snag.
function slideCircle(p, cx, cz, r, vx = 0, vz = 0) {
  const dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
  if (d >= r) return false;
  const nx = d > 1e-6 ? dx / d : 1, nz = d > 1e-6 ? dz / d : 0;
  p.x = cx + nx * r;
  p.z = cz + nz * r;
  const vn = vx * nx + vz * nz;
  if (vn < 0) {
    // Keep tangential momentum along the surface without losing smooth glide.
    p.x += (vx - vn * nx) * 0.012;
    p.z += (vz - vn * nz) * 0.012;
  }
  return true;
}

export function constrain(p, indoor, vel) {
  const vx = vel?.x || 0, vz = vel?.z || 0;
  if (indoor) {
    for (let iter = 0; iter < 2; iter++) {
      p.x = clamp(p.x, -3.45, 3.35);
      p.z = clamp(p.z, -3.95, 3.95);
      for (const [x, z, r] of roomObstacles) {
        slideCircle(p, x, z, r, vx, vz);
      }
    }
    return;
  }
  for (let iter = 0; iter < 2; iter++) {
    const radius = Math.hypot(p.x, p.z);
    if (radius > 17) { p.x *= 17 / radius; p.z *= 17 / radius; }
    for (const [obj, half, r] of solids) {
      if (Math.hypot(p.x - obj.x, p.z - obj.z) >= half + r) continue;
      const c = half ? from(obj, clamp(relative(obj, p).x, -half, half), 0) : obj;
      slideCircle(p, c.x, c.z, r, vx, vz);
    }
    const q = relative(lodgeBase, p);
    if (Math.abs(q.x) < 7.95 && q.z < 5.45) {
      if (7.95 - Math.abs(q.x) < 5.45 - q.z) q.x = (q.x < 0 ? -1 : 1) * 7.95;
      else q.z = 5.45;
      Object.assign(p, from(lodgeBase, q.x, q.z));
    }
    if (p.x < station.x + 7.3 && p.z < station.z + 3.5) {
      if (p.x - station.x > p.z - station.z + 3.8) p.x = station.x + 7.3;
      else p.z = station.z + 3.5;
    }
  }
}

// Keep the deck boards and their supports. The pack's integral rails cross the doorway.
function openPorch(mesh) {
  const geo = mesh.geometry, pos = geo.attributes.position, index = geo.index, keep = [];
  for (let i = 0; i < (index?.count || pos.count); i += 3) {
    const a = index ? index.getX(i) : i, b = index ? index.getX(i+1) : i+1, c = index ? index.getX(i+2) : i+2;
    if (Math.max(pos.getY(a),pos.getY(b),pos.getY(c)) <= .02) keep.push(a,b,c);
  }
  geo.setIndex(keep);
}

// The same stand clip supplies the neutral pose for every pair of walking legs.
// Boots and gloves share joints with the long equipment in the skier pack.
function figure(source, ski, boots, goofy = false) {
  const root = source.scene.clone(), joint = name => root.getObjectByName(name);
  const board = !!joint("board");
  if (board && boots) {
    joint("board").visible = false;
    for (const side of ["L", "R"]) {
      joint("shin_" + side).add(ski.scene.getObjectByName("ski_" + side).clone());
      joint("hand_" + side).name = "pole_" + side;
    }
  }
  const mixer = new THREE.AnimationMixer(root);
  mixer.clipAction((boots ? ski : source).animations.find(c => c.name === "stand")).play();
  mixer.update(0);
  if (goofy) {
    // Reflect each joint's local frame along with the winding-corrected meshes.
    boardBindings(root)(true);
    root.traverse(o => {
      o.position.x *= -1;
      o.quaternion.y *= -1;
      o.quaternion.z *= -1;
    });
  }
  const paints = new Map();
  root.traverse(o => {
    if (!o.isMesh) return;
    const limb = o.parent.name, name = o.material.name;
    if (boots && /^ski_/.test(limb) && !["rubber", "steel_galv", "cable"].includes(name)) o.visible = false;
    if (boots && !board && /^pole_/.test(limb) && !["pants", "rubber"].includes(name)) o.visible = false;
    const key = name === "ski" ? "deck" : name === "sign_blue" ? "jacket" : name;
    if (["helmet","jacket","pants","deck"].includes(key) && !(key === "pants" && /^pole_|^hand_/.test(limb))) {
      if (!paints.has(key)) paints.set(key, o.material.clone());
      o.material = paints.get(key);
    }
    o.castShadow = o.receiveShadow = true;
  });
  const bones = ["thigh_L","thigh_R","arm_L","arm_R","head"].map(joint);
  const neutral = bones.map(b => b.quaternion.clone());
  const y = joint("pelvis").position.y;
  const held = new THREE.Group();
  held.name = "carried_gear";
  held.visible = false;
  if (boots) {
    if (board) {
      const deck = source.scene.getObjectByName("board")?.clone();
      if (deck) {
        deck.visible = true;
        deck.traverse(o => { if (o.isMesh) o.visible = true; });
        deck.position.set(.2, .92, .04);
        deck.rotation.set(.15, 0, 1.15);
        held.add(deck);
      }
    } else {
      for (const side of ["L", "R"]) {
        const skiMesh = skisOrSki(ski, side);
        if (!skiMesh) continue;
        skiMesh.position.set(side === "L" ? -.04 : .04, 0, 0);
        held.add(skiMesh);
      }
      held.position.set(.16, 1.18, -.08);
      held.rotation.set(.2, .1, .95);
    }
    root.add(held);
  }
  return { root, hold: held, pose(kit, t, stride, bounce, look = 0, carry = false) {
    for (const [key, mat] of paints) if (HEX[kit[key]]) mat.color.set(HEX[kit[key]]);
    bones.forEach((b,i) => b.quaternion.copy(neutral[i]));
    bones[0].rotateX(stride); bones[1].rotateX(-stride);
    bones[2].rotateX(-stride * .8); bones[3].rotateX(stride * .8);
    if (carry) {
      bones[3].rotateX(-1.05);
      bones[3].rotateZ(-.35);
    }
    bones[4].rotateY(look);
    joint("pelvis").position.y = y + .005 * Math.sin(t * 1.9) + bounce;
    held.visible = !!carry;
  }};
}
function skisOrSki(ski, side) {
  const node = ski.scene.getObjectByName("ski_" + side)?.clone();
  if (!node) return null;
  node.visible = true;
  node.traverse(o => { if (o.isMesh) o.visible = !/^pole_/.test(o.parent?.name || ""); });
  return node;
}

// Paint the existing outer pane with a distant blue-hour ridge. The inner
// glazing remains reflective and the snow and casement are real pack geometry.
function winterWindow(node) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024; canvas.height = 512;
  const g = canvas.getContext("2d"), sky = g.createLinearGradient(0,0,0,512);
  sky.addColorStop(0,"#10284d"); sky.addColorStop(.7,"#809dc1"); sky.addColorStop(1,"#d1e2f1");
  g.fillStyle = sky; g.fillRect(0,0,1024,512);
  for (let i = 0; i < 3; i++) {
    g.fillStyle = ["#587699","#365879","#1c3857"][i];
    g.beginPath(); g.moveTo(0,512);
    for (let x = 0; x <= 1024; x++) {
      const peak = Math.max(0, 160 - Math.abs(x - 588) * .52);
      const y = 336 + i * 52 - (i ? 0 : peak) + 17 * Math.sin(x * .022 + i * 2) + 5 * Math.cos(x * .097);
      g.lineTo(x, y - (i === 2 ? 45 * (1 - Math.abs(x % 25 - 12) / 12) : 0));
    }
    g.lineTo(1024,512); g.fill();
  }
  g.fillStyle = "#eefaffaa";
  for (let i = 1; i < 280; i++) {
    g.beginPath(); g.arc((i * 377) % 1024, (i * i * 71.3) % 512, .5 + i % 3 * .55, 0, 2 * Math.PI); g.fill();
  }
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace;
  node.traverse(o => {
    if (!o.isMesh) return;
    if (o.material.name === "glass_dark") o.material = new THREE.MeshStandardMaterial({ color: 0x6884ab, transparent: true, opacity: .13, roughness: .22 });
    if (o.material.name !== "ice") return;
    const pos = o.geometry.attributes.position, uv = [];
    for (let i = 0; i < pos.count; i++) uv.push(.5 + pos.getZ(i) / 3.56, (pos.getY(i) - .08) / 1.72);
    o.geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    o.material = new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide });
  });
}

// The hollow profiles run from the underside over the lip and back to the inside floor.
function sillGlasses(room, scene) {
  const shelf = new THREE.Group();
  shelf.name = "lodge_sill_glasses_30";
  shelf.position.y = .96;
  room.add(shelf);
  const shapes = [[28,39,100,17], [23,31,124,14], [31,36,89,12]].map(([foot, lip, h, base], i) => {
    const profile = [[0,0],[foot-3,0],[foot,2],[foot+1,6],[foot+1,base],
      [i === 2 ? 40 : (foot+lip)/2,h*.52],[lip,h-3],[lip-.4,h-1],[lip-1.7,h],
      [lip-3,h-1],[lip-3.4,h-3],[i === 2 ? 36 : (foot+lip)/2-4,h*.52],
      [foot-3,base+4],[foot-6,base+1],[0,base]];
    const body = new THREE.LatheGeometry(profile.map(([r,y]) => new THREE.Vector2(r/1000,y/1000)),20);
    const rim = new THREE.TorusGeometry((lip-1.7)/1000,.0017,6,20);
    rim.rotateX(Math.PI/2); rim.translate(0,(h-1)/1000,0);
    return { body, rim };
  });
  const finishes = [0xd3edf6,0xe39644,0x316bbc,0x525969,0x269076,0xb52e39,0x83cfe9].map((color,i) =>
    new THREE.MeshStandardMaterial({ color, roughness: .1 + .022*i, transparent: true, opacity: .78,
      side: THREE.DoubleSide, emissive: color, emissiveIntensity: .09 }));
  const silver = new THREE.MeshStandardMaterial({ color: 0xc8e5ed, roughness: .18, metalness: .44 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xffd986, roughness: .16, metalness: .49, emissive: 0xff9b26, emissiveIntensity: .9 });
  const glasses = [TROPHY.home, ...RESORTS].map(({ id },i) => {
    const { body, rim } = shapes[(i + Math.floor(i/7)) % shapes.length];
    const glass = new THREE.Mesh(body, finishes[i % finishes.length]);
    glass.name = "glass_" + String(i).padStart(2,"0");
    glass.userData.resort = id;
    // The sill is centred at z = -0.20. Leave room for the timber end and the window frame.
    glass.position.set((i % 2 ? 3.83 : 3.93) + .003*Math.sin(7*i),0,-1.91 + .126*i + .003*Math.cos(5*i));
    const band = new THREE.Mesh(rim, silver);
    glass.add(band); shelf.add(glass);
    return { id, band };
  });
  return hasGlass => {
    // Reflect the mountain sky in the polished lips and walls, leaving the timber in lamplight.
    if (silver.envMap !== scene.environment) {
      for (const mat of [...finishes, silver, gold]) {
        mat.envMap = scene.environment;
        mat.envMapIntensity = .38;
        mat.needsUpdate = true;
      }
    }
    for (const { id, band } of glasses) band.material = hasGlass(id) ? gold : silver;
  };
}

export function lodge({ scene, groundAt, lite, lamps }) {
  const room = new THREE.Scene(), deck = new THREE.Group(), player = new THREE.Group();
  player.name = "player";
  room.background = new THREE.Color(0x284361);
  scene.add(deck); deck.rotation.y = PATIO.yaw;
  const floor = groundAt(PATIO.x, PATIO.z);
  deck.position.set(PATIO.x, floor, PATIO.z);
  const light = (parent, col, power, range, ...pos) => {
    const lamp = new THREE.PointLight(col, power, range);
    lamp.position.set(...pos); parent.add(lamp); return lamp;
  };
  const ember = light(room, 0xff701e, 7, 5, .8,.51,3.72);
  light(room, 0xffb75d, 5, 5, 3.69,2.25,.98);
  light(room, 0x8cc7ff, 9, 6, 4.2,1.85,-.2);
  light(room, 0xffce91, 9, 7, -2.45,2.9,-.4);
  const fill = new THREE.SpotLight(0xffd39c, 19, 11, 1.34, .8, 1.5);
  fill.position.set(.25,3.12,.15); fill.castShadow = true;
  fill.shadow.mapSize.setScalar(lite ? 512 : 1024);
  fill.shadow.normalBias = .015; fill.shadow.bias = -.00035;
  room.add(fill, fill.target, new THREE.HemisphereLight(0xffe1c2,0xcca67e,1.18));
  // Feed the campfire into the shared village lamp list plus a soft ground glow decal instead of a scene-wide PointLight
  // so every mountain shader avoids compiling an extra NUM_POINT_LIGHTS pass.
  const fireLamp = { x: PATIO.x, y: floor + .94, z: PATIO.z, power: 16, d: 0 };
  if (lamps) lamps.push(fireLamp);
  const glowCanvas = document.createElement("canvas");
  glowCanvas.width = glowCanvas.height = 128;
  const gg = glowCanvas.getContext("2d"), rg = gg.createRadialGradient(64, 64, 4, 64, 64, 62);
  rg.addColorStop(0, "rgba(255, 138, 42, 0.72)");
  rg.addColorStop(0.42, "rgba(255, 108, 28, 0.32)");
  rg.addColorStop(1, "rgba(255, 80, 10, 0)");
  gg.fillStyle = rg; gg.fillRect(0, 0, 128, 128);
  const glowTex = new THREE.CanvasTexture(glowCanvas); glowTex.colorSpace = THREE.SRGBColorSpace;
  const fireGlow = new THREE.Mesh(
    new THREE.CircleGeometry(3.3, 24),
    new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: .78, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })
  );
  fireGlow.rotation.x = -Math.PI / 2; fireGlow.position.y = .04; deck.add(fireGlow);
  const flame = new THREE.Group();
  const coal = new THREE.MeshBasicMaterial({ color: 0xff8323 });
  const core = new THREE.MeshBasicMaterial({ color: 0xffdf69 });
  const tongue = new THREE.ConeGeometry(.13,.56,6);
  for (let i = 0; i < 9; i++) {
    const f = new THREE.Mesh(tongue, i % 3 ? coal : core);
    f.position.set(.24*Math.sin(i*2.4), .26, .24*Math.cos(i*2.4));
    f.rotation.z = .27*Math.sin(i);
    flame.add(f);
  }
  flame.position.y = .52; deck.add(flame);
  const loader = new GLTFLoader();
  const pack = name => loader.loadAsync(new URL("../assets/" + name + ".glb", import.meta.url).href);
  let door, updateGlasses, interiorReadyDone = false, boardAsked = false;
  const actors = [], rigs = {};
  const ski = loadFigure("ski");
  const interiorReady = Promise.all([
    pack("lodge_interior").then(({ scene: model }) => {
      door = model.getObjectByName("lodge_door");
      winterWindow(model.getObjectByName("lodge_windowsill"));
      model.getObjectByName("lodge_sill_glasses").visible = false;
      updateGlasses = sillGlasses(room, scene);
      model.traverse(o => {
        if (!o.isMesh) return;
        o.receiveShadow = true;
        if (o.material.name === "glass_lit") { o.material.emissive.set(0xff8c2d); o.material.emissiveIntensity = 4; }
      });
      room.add(model);
    }),
    ski.then(ski => {
      locals.forEach(([,x,z,jacket,pants],i) => {
        const actor = figure(ski, ski, true);
        actor.root.position.set(x,-.03,z); actor.root.rotation.y = Math.atan2(-x,-z);
        actor.root.scale.y = [.99,.96,.93,1.02][i];
        actor.kit = { jacket, pants, helmet: ["night","snow","larch","night"][i] };
        actors.push(actor); room.add(actor.root);
      });
    })
  ]).then(() => { interiorReadyDone = true; });
  // A failed background request is reported if the visitor tries to enter.
  interiorReady.catch(() => {});
  function addRigs(ride, source, skis) {
    function add(key, boots, goofy = false) {
      const rig = figure(source, skis, boots, goofy);
      rig.root.visible = false;
      rigs[key] = rig; player.add(rig.root);
    }
    add(ride + "Boots", true);
    add(ride, false);
    if (ride === "board") add("goofy", false, true);
  }
  scene.add(player);
  const ready = Promise.all([
    ski.then(skis => addRigs("ski",skis,skis)),
    pack("patio_reactive").then(({ scene: model }) => {
      function place(name, spot, y = 0) {
        const obj = model.getObjectByName(name).clone();
        obj.position.set(spot.x, y, spot.z); obj.rotation.y = spot.yaw;
        obj.traverse(o => {
          if (!o.isMesh) return;
          if (name === "patio_deck") {
            if (o.material.name === "snow") o.visible = false;
            else openPorch(o);
          }
          o.receiveShadow = o.castShadow = true;
          if (o.material.name === "glass_lit") {
            o.material.emissive.set(0xff7820); o.material.emissiveIntensity = 4;
            if (o.geometry.attributes.color) o.material = packMaterial(o.material, "fire");
          } else if (o.geometry.attributes.color) o.material = packMaterial(o.material);
        });
        deck.add(obj);
        return obj;
      }
      place("patio_deck", porch, .12).scale.set(.54,1,.57);
      place("patio_firepit", {x:0,z:0,yaw:0}).scale.setScalar(1.15);
      for (const b of benches) place("patio_bench_LOD0", b);
      place("patio_ski_rack_LOD0", rack);
      const sign = place("trail_noticeboard_LOD0", notice).clone();
      const { x, z, yaw } = TRAIL_BOARD;
      sign.position.set(x, groundAt(x,z) - .09, z); sign.rotation.y = yaw; scene.add(sign);
    })
  ]);
  function elevation(x,z) {
    const p = from(PATIO,x,z);
    return groundAt(p.x,p.z) + .12 * (1 - smooth(-.05,.22,onDeck({x,z})));
  }
  return { name: "lodge", room, ready, interiorReady, elevation,
    get interiorReadyDone() { return interiorReadyDone; },
    update(S, E, camera, time) {
      const w = S.walk;
      player.visible = !!w;
      const t = S.calm ? 0 : time;
      const pulse = 1 + .08*Math.sin(t*8) + .05*Math.cos(t*13);
      fireLamp.power = 16 * pulse;
      fireGlow.material.opacity = .74 * pulse;
      flame.children.forEach((f,i) => {
        f.scale.y = .82 + .29*Math.sin(t*7+i*2) + .14*Math.cos(t*13+i);
        f.position.y = f.scale.y * .27;
      });
      if (S.kit?.ride === "board" && !boardAsked) {
        boardAsked = true;
        Promise.all([loadFigure("board"), ski]).then(([board, skis]) => addRigs("board",board,skis)).catch(() => {});
      }
      if (!w || (w.indoor && !interiorReadyDone)) return;
      const indoor = w.indoor;
      const parent = indoor ? room : scene;
      if (player.parent !== parent) parent.add(player);
      const flicker = S.calm ? 1 : 1 + .055 * Math.sin(t * 8) + .04 * Math.cos(t * 13);
      if (indoor) {
        updateGlasses(S.hasGlass);
        ember.intensity = 7 * flicker;
        door.rotation.y = -1.48 * w.open;
        actors.forEach((actor,i) => {
          actor.root.visible = !w.inspect || w.inspect === "npc" + i;
          actor.pose(actor.kit,t + i * 5,0,0);
        });
      }
      player.visible = (!w.inspect && !w.open && !w.firstPerson) || w.inspect === "rack";
      const ride = S.kit.ride, key = ride === "board" && S.kit.stance === "goofy" ? "goofy" : ride;
      const rig = w.clipped ? rigs[key] || rigs.ski : rigs[ride + "Boots"] || rigs.skiBoots;
      if (!rig) return;
      for (const other of Object.values(rigs)) other.root.visible = other === rig;
      const gait = w.clipped ? 0 : w.motion;
      const look = Math.atan2(Math.sin((w.yaw || 0) - (w.facing || 0)), Math.cos((w.yaw || 0) - (w.facing || 0)));
      const carry = !w.clipped && !w.parked;
      rig.pose(S.kit, t, Math.sin(w.stride) * .26 * gait, .024 * Math.abs(Math.cos(w.stride)) * gait, look, carry);
      const mountain = !!w.mountain;
      const p = indoor || mountain ? w : from(PATIO,w.x,w.z);
      const y = indoor ? 0 : mountain ? (w.y ?? elevation(w.x,w.z)) : elevation(w.x,w.z);
      player.position.set(p.x, y - (w.clipped ? 0 : .03), p.z);
      player.rotation.y = w.facing + (indoor || mountain ? 0 : PATIO.yaw);
    }
  };
}


// Input, proximity and the camera share a single walking state. Only game.js
// changes phases, including the cut at the end of the door swing.
export function createWalk(indoor, { elevation, sound, tuning, prompt, mountain = false, x, z, yaw, facing, clipped = false, parked = true } = {}) {
  const across = Math.atan2(-spawn.x,-spawn.z);
  const w = { indoor, mountain, x: mountain ? x : indoor ? -.51 : spawn.x, z: mountain ? z : indoor ? -.43 : spawn.z,
    yaw: mountain ? yaw : indoor ? -.14 : across, facing: mountain ? (facing ?? yaw) : indoor ? 0 : across, motion: 0, stride: 0,
    clipped, parked: mountain ? false : parked, open: 0, inspect: null, near: null, y: 0 };
  const spots = mountain ? [] : indoor ? inside : outside;
  const keys = new Set();
  let stickX = 0, stickY = 0, step = 0, tilt = 0, vx = 0, vz = 0;
  const wrap = a => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));
  function nearby() {
    let best = Infinity, next = null;
    for (const s of spots) {
      const distance = Math.hypot(w.x - s.x, w.z - s.z);
      // Give a wall fixture priority when pressed up against it, even with a host beside it.
      const score = distance - (["board","sill"].includes(s.id) && distance < 1.37 ? 1.2 : 0);
      if (distance <= s.radius && score < best) { next = s; best = score; }
    }
    if (w.near !== next) { w.near = next; prompt(next); }
  }
  function move(dt) {
    if (w.inspect || w.open) return;
    const held = (...names) => Number(names.some(n => keys.has(n)));
    w.yaw += (held("q") - held("e")) * dt * 1.73;
    const side = stickX + held("d","arrowright") - held("a","arrowleft");
    const ahead = stickY + held("w","arrowup") - held("s","arrowdown");
    const length = Math.hypot(side,ahead);
    const speed = indoor ? 2.35 : w.clipped ? 8 : mountain ? 4.4 : 5.6;
    const x0 = w.x, z0 = w.z;
    let wantX = 0, wantZ = 0;
    if (length > .02) {
      const mag = Math.min(1, length);
      const a = w.yaw - Math.atan2(side, ahead);
      wantX = Math.sin(a) * speed * mag;
      wantZ = Math.cos(a) * speed * mag;
    }
    const chase = 1 - Math.exp(-dt * (length > .02 ? 11 : 8));
    vx += (wantX - vx) * chase;
    vz += (wantZ - vz) * chase;
    if (Math.hypot(vx, vz) < .02 && length <= .02) vx = vz = 0;
    const px = w.x, pz = w.z;
    w.x += vx * dt; w.z += vz * dt;
    if (!mountain) {
      constrain(w, indoor, { x: vx, z: vz });
      // Remove only the blocked normal component of velocity so diagonal wall slides stay buttery smooth.
      const movedX = w.x - px, movedZ = w.z - pz;
      const wantStep = Math.hypot(vx * dt, vz * dt);
      if (wantStep > 1e-4 && Math.hypot(movedX, movedZ) < wantStep * 0.92) {
        const rx = (w.x - (px + vx * dt)), rz = (w.z - (pz + vz * dt));
        const rLen = Math.hypot(rx, rz);
        if (rLen > 1e-5) {
          const nx = rx / rLen, nz = rz / rLen, vn = vx * nx + vz * nz;
          if (vn < 0) { vx -= vn * nx; vz -= vn * nz; }
        }
      }
    } else {
      w.z = Math.max(48, Math.min(1488, w.z));
      w.x = Math.max(-260, Math.min(260, w.x));
    }
    const lookGap = wrap(w.yaw - w.facing);
    const moving = Math.hypot(vx, vz) > .18;
    if (moving && ahead > .15) w.facing += lookGap * (1 - Math.exp(-dt * 7.5));
    else if (Math.abs(lookGap) > 35 * Math.PI / 180) w.facing += lookGap * (1 - Math.exp(-dt * 5.5));
    else if (moving) {
      const travel = Math.atan2(vx, vz);
      w.facing += wrap(travel - w.facing) * (1 - Math.exp(-dt * 10));
    }
    w.head = w.yaw;
    if (mountain) w.y = elevation(w.x, w.z);
    const d = Math.hypot(x0-w.x,z0-w.z);
    w.motion += ((d > .0001 ? 1 : 0) - w.motion) * (1 - Math.exp(-dt * 16));
    w.stride += d * Math.PI / (speed > 3 ? 1.23 : .72);
    if (w.stride >= step + Math.PI) {
      step = w.stride;
      if (!w.clipped) sound(indoor || (!mountain && onDeck(w) <= 0) ? "step_wood" : "step_snow");
    }
    nearby();
  }
  function aim(out) {
    const tall = innerWidth < innerHeight;
    const point = (x,y,z,tx,ty,tz,fov) => {
      const p = indoor ? {x,z} : from(PATIO,x,z);
      Object.assign(out, { x:p.x, y:y + (indoor ? 0 : elevation(x,z)), z:p.z,
        yaw:Math.atan2(tx-x,tz-z) + (indoor ? 0 : PATIO.yaw),
        pitch:Math.atan2(ty-y, Math.hypot(tx-x,tz-z)), fov, roll:0 });
    };
    const inspect = (spot, distance, height) => {
      const eye = from(spot,0,distance), target = from(spot,spot === rack ? .48 : tall ? 0 : -1.15,0);
      point(eye.x,1.72,eye.z,target.x,height,target.z,54);
    };
    if (w.inspect === "board") {
      if (indoor) {
        const z = tall ? -.3 : -1.9;
        point(.42,1.68,z,-4.1,tall ? -.4 : 1.48,z,52);
      } else {
        inspect(notice, tall ? 5.3 : 3.9, tall ? -.66 : 1.35);
      }
      return;
    }
    if (w.inspect === "sill") {
      if (tall) return point(3.51,1.36,-2.85,3.84,.32,-1.14,56);
      return point(2.42,1.61,-2.65,3.88,.52,-1.03,46);
    }
    if (w.inspect?.startsWith("npc")) {
      const [,x,z] = locals[+w.inspect.slice(3)];
      return point(x * .24,1.52,z * .24,x,1.14,z,46);
    }
    if (w.inspect === "rack") return inspect(rack, tall ? 6.6 : 5.2, tall ? -1.05 : .43);
    if (w.open) return point(-1.43,1.65,2,-1.6,1.2,4.7,60);
    const back = tuning.camDistance * (indoor ? .485 : mountain ? .62 : .55);
    let x = w.x - Math.sin(w.yaw) * back, z = w.z - Math.cos(w.yaw) * back;
    if (indoor) { x = clamp(x,-3.61,3.54); z = clamp(z,-4.39,4.38); }
    else if (!mountain) {
      const eye = relative(lodgeBase,{x,z});
      if (Math.abs(eye.x) < 8 && eye.z < 6.85) {
        ({x,z} = from(lodgeBase,eye.x,6.85));
      }
    }
    const dist = Math.hypot(x-w.x,z-w.z);
    w.firstPerson = dist < 1.08;
    const y = indoor ? clamp(tuning.camHeight * .81,1.52,2.85) : w.firstPerson ? 1.68 : tuning.camHeight;
    const ahead = indoor ? 1.14 : 1.45;
    if (mountain) {
      const gy = elevation(w.x, w.z), cy = elevation(x, z);
      Object.assign(out, { x, y: Math.max(cy + y, gy + 1.55), z,
        yaw: w.yaw, pitch: Math.atan2((gy + 1.12 + tilt) - Math.max(cy + y, gy + 1.55), Math.hypot(back, .01)),
        fov: tuning.fovBase + 3, roll: 0 });
      return;
    }
    point(x,y,z,w.x + Math.sin(w.yaw)*ahead,1.12 + tilt,w.z + Math.cos(w.yaw)*ahead,tuning.fovBase + (indoor ? 10 : 3));
  }
  if (mountain) w.y = elevation(w.x, w.z);
  return { w, keys, move, aim, spots,
    atRack() { Object.assign(w, from(rack, 1.32, 1.32), { facing: rack.yaw, yaw: rack.yaw, parked: true, clipped: false }); },
    look(dx,dy) { w.yaw -= dx * .0055; tilt = clamp(tilt - dy * .0045,-1,1.3); },
    stick(x,y) { stickX = x; stickY = y; },
    stop() { keys.clear(); stickX = stickY = w.motion = vx = vz = 0; }
  };
}
