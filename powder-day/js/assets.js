// The made things: the skier now, the lift and the village as they are dressed in.
// Every model pack shares one small set of materials, chosen by the material names in the files.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { clamp, lerp, smooth, LIFT } from "./land.js";
import { hook } from "./atmos.js";
import { LIFT_DIR, LIFT_SIDE, LIFT_YAW, LINE_OFF, CHAIR_GAP, PROPS, ROPE, POLES, from } from "./places.js";
import { GATE, groomed } from "./course.js";
import { createBody, BONES, boardBinding } from "./pose.js";
import { cloth } from "./cloth.js";
import { fx } from "./fx.js";
import { TOKENS, SIGNS_JA, BEYOND_THE_ROPES, STORY_LEAD, KIT } from "../../shared/content.js";
import { RIDER } from "../../shared/save.js";
import { HONEST } from "../../shared/safety.js";

const url = (file) => new URL("../assets/" + file, import.meta.url).href;

// The packs carry baked occlusion in their vertex colour: it darkens the creases and holds back skylight there.
const OCC = /* glsl */`
	float lopAO = vColor.r;
	diffuseColor.rgb *= mix( 1.0, lopAO, 0.45 );
`;
const made = new Map();
// one material for each name (and each sidedness), built from the first copy the loader hands over
// own: a name for a set of its own, for something whose colours change (the rider), so nothing else changes with it
export function packMaterial(src, own = "", more) {
  const id = src.name + (src.side === THREE.DoubleSide ? "" : "|front") + (own ? "|" + own : "");
  let m = made.get(id);
  if (m) return m;
  m = new THREE.MeshStandardMaterial({
    color: src.color, roughness: src.roughness, metalness: src.metalness, emissive: src.emissive, emissiveIntensity: src.emissiveIntensity,
    vertexColors: true, side: src.side
  });
  m.name = src.name;
  if (src.emissiveIntensity > 0 && src.emissive.getHex() > 0) m.userData.glow = src.emissiveIntensity;
  if (more) more(m); else hook(m, {
    key: "pack", defines: { LOP_NO_FLOOR: "" },
    patch(sh) {
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <color_fragment>", OCC)
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n\ttotalEmissiveRadiance *= vColor.rgb;")
        .replace("#include <aomap_fragment>", "reflectedLight.indirectDiffuse *= lopAO;\n\treflectedLight.indirectSpecular *= lopAO;");
    }
  });
  made.set(id, m);
  return m;
}
// windows and screens: a faint warmth by day, the brightest thing on the mountain at night
function glow(E) {
  const a = lerp(0.12, 1, clamp(E.lamp || 0, 0, 1));
  for (const m of made.values()) if (m.userData.glow) m.emissiveIntensity = m.userData.glow * a;
}
export function dress(root, { shadow = true, own = "" } = {}) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.material = packMaterial(o.material, own);
    o.castShadow = shadow; o.receiveShadow = true;
  });
  return root;
}

// ---------- the words on the signs ----------
// The model packs leave every board blank on purpose. The wording is painted on here, and it is only ever wording that the
// shared content and safety files already carry. The Japanese is a small label beside the English, never on its own.
const SIGN_FACE = '"Saira", "Yu Gothic UI", "Hiragino Sans", "Noto Sans JP", sans-serif';
const TEXT_FACE = '"Hanken Grotesk", "Yu Gothic UI", "Hiragino Sans", "Noto Sans JP", sans-serif';
const boards = [];
// Paint immediately with the available face and refresh when the web fonts arrive.
if (typeof document !== "undefined" && document.fonts) document.fonts.addEventListener("loadingdone", () => { for (const b of boards) b.userData.paint(); });

const fontOf = (weight, narrow, size, face) => `${weight} ${narrow ? "condensed " : ""}${size}px ${face}`;
// One line, shrunk until it fits. Sizes are in centimetres on the real board. Hands back how wide it came out.
function line(g, text, x, y, { size, max = 0, weight = 700, face = SIGN_FACE, narrow = true, color = TOKENS.obsidianPeak, align = "left", track = 0 }) {
  let s = size;
  g.letterSpacing = track * size + "px";
  g.font = fontOf(weight, narrow, s, face);
  while (max && g.measureText(text).width > max && s > 3) { s -= 0.25; g.font = fontOf(weight, narrow, s, face); }
  g.fillStyle = color; g.textAlign = align; g.textBaseline = "alphabetic";
  g.fillText(text, x, y);
  const wide = g.measureText(text).width;
  g.letterSpacing = "0px";
  return wide;
}
// A paragraph, broken at the spaces and shrunk until it fits in the rows it has been given. Hands back where the next line would start.
function para(g, text, x, y, { size, max, rows = 9, lead = 1.28, weight = 500, face = TEXT_FACE, narrow = false, color = TOKENS.obsidianPeak }) {
  let s = size, rowsOut = [];
  for (; s > 3; s -= 0.25) {
    g.font = fontOf(weight, narrow, s, face);
    rowsOut = [];
    let row = "";
    for (const word of text.split(" ")) {
      const next = row ? row + " " + word : word;
      if (row && g.measureText(next).width > max) { rowsOut.push(row); row = word; } else row = next;
    }
    if (row) rowsOut.push(row);
    if (rowsOut.length <= rows) break;
  }
  g.fillStyle = color; g.textAlign = "left"; g.textBaseline = "alphabetic";
  for (const row of rowsOut) { g.fillText(row, x, y); y += s * lead; }
  return y;
}
// English large, the Japanese label small beside it. With centre set, the pair is centred on x.
function pair(g, en, ja, x, y, size, { color = TOKENS.obsidianPeak, small = color, align = "left" } = {}) {
  const EN = { size, color, track: 0.04 }, JA = { size: size * 0.44, weight: 600, face: TEXT_FACE, narrow: false, color: small }, gap = size * 0.34, up = size * 0.06;
  en = en.toUpperCase();
  if (align !== "left") {
    g.letterSpacing = EN.track * size + "px"; g.font = fontOf(700, true, size, SIGN_FACE);
    const we = g.measureText(en).width;
    g.letterSpacing = "0px"; g.font = fontOf(600, false, JA.size, TEXT_FACE);
    const all = we + gap + g.measureText(ja).width;
    x -= align === "right" ? all : all / 2;
  }
  const we = line(g, en, x, y, EN);
  line(g, ja, x + we + gap, y - up, JA);
}
// A painted face, w by h metres. Clear faces carry lettering only and let the board in the model show through.
// res: how many dots along its longer side, for the faces that are metres wide and seen from close
function board(w, h, draw, { clear = false, lit = 0, res = 1024 } = {}) {
  const k = Math.min(res / Math.max(w, h), 720), cv = document.createElement("canvas");
  cv.width = Math.round(w * k); cv.height = Math.round(h * k);
  const g = cv.getContext("2d"), map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const mat = new THREE.MeshStandardMaterial({ map, roughness: 0.84, metalness: 0, transparent: clear, depthWrite: !clear, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  if (lit) { mat.emissive = new THREE.Color(0xffffff); mat.emissiveMap = map; mat.emissiveIntensity = lit; mat.userData.lit = lit; }
  hook(mat, { key: "sign", defines: { LOP_NO_FLOOR: "" } });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  mesh.receiveShadow = true; mesh.name = "sign";
  mesh.userData.paint = () => {
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
    g.setTransform(k / 100, 0, 0, k / 100, 0, 0);
    draw(g, w * 100, h * 100);
    map.needsUpdate = true;
  };
  mesh.userData.paint();
  boards.push(mesh);
  return mesh;
}
export { board, line, para, pair };      // the course's banners are painted the same way (parkscene.js)
const FACES = {
  // on the gate: the line that matters most, largest
  gate: () => board(1.2, 0.8, (g, W, H) => {
    g.fillStyle = TOKENS.morningSnow; g.fillRect(0, 0, W, H);
    g.fillStyle = TOKENS.glacierBluebird; g.fillRect(0, 0, W, 17);
    pair(g, "Gate", SIGNS_JA.gate, 7, 12.7, 10.5);
    const y = para(g, HONEST.never, 7, 34, { size: 12.4, max: W - 14, rows: 2, lead: 1.08, weight: 700, face: SIGN_FACE, narrow: true });
    g.fillStyle = TOKENS.glacierBluebird; g.fillRect(7, y - 7.6, 22, 0.9);
    para(g, HONEST.open, 7, y + 2.6, { size: 5.4, max: W - 14, rows: 2, weight: 600, color: TOKENS.alpineSlate });
  }),
  // on the board beside it: what to do before you go through, and what this game is not
  info: () => board(1.8, 1.2, (g, W, H) => {
    const cut = BEYOND_THE_ROPES.indexOf("? ") + 1, ask = BEYOND_THE_ROPES.slice(0, cut), rest = BEYOND_THE_ROPES.slice(cut + 1);
    g.fillStyle = TOKENS.hokkaidoNight; g.fillRect(0, 0, W, H);
    line(g, ask, 11, 29, { size: 16.5, max: W - 22, color: TOKENS.powderWhite });
    g.fillStyle = TOKENS.sprayCyan; g.fillRect(11, 37, 30, 1.1);
    para(g, rest, 11, 53, { size: 9.6, max: W - 22, rows: 3, lead: 1.3, weight: 600, color: TOKENS.morningSnow });
    g.fillStyle = TOKENS.alpineSlate; g.fillRect(11, 88, W - 22, 0.5);
    line(g, HONEST.game, 11, 99, { size: 6.8, max: W - 22, face: TEXT_FACE, narrow: false, color: TOKENS.sprayCyan });
    para(g, HONEST.course, 11, 107.5, { size: 5.5, max: W - 22, rows: 2, lead: 1.25, color: TOKENS.birchFrost });
  }),
  // the film screen under the hut's porch
  screen: () => board(2.4, 1.35, (g, W, H) => {
    const fade = g.createLinearGradient(0, 0, 0, H), cut = STORY_LEAD.indexOf(". ") + 1, SMALL = { size: 8, max: W - 40, weight: 500, face: TEXT_FACE, narrow: false, color: TOKENS.birchFrost, align: "center" };
    fade.addColorStop(0, TOKENS.hokkaidoNight); fade.addColorStop(1, TOKENS.obsidianPeak);
    g.fillStyle = fade; g.fillRect(0, 0, W, H);
    line(g, "Love of Powder", W / 2, 62, { size: 27, max: W - 40, color: TOKENS.powderWhite, align: "center", narrow: false });
    g.fillStyle = TOKENS.sprayCyan; g.fillRect(W / 2 - 15, 74, 30, 1);
    line(g, STORY_LEAD.slice(0, cut), W / 2, 91, SMALL);
    line(g, STORY_LEAD.slice(cut + 1), W / 2, 102.5, SMALL);
  }, { lit: 1.5 }),
  // the arrow boards and the lift gantries keep the model's own paint and take lettering only
  arrow: (en, ja) => board(0.88, 0.22, (g, W, H) => pair(g, en, ja, W / 2, 16.2, 14.5, { align: "center" }), { clear: true }),
  ahead: (en, ja) => board(0.42, 0.52, (g, W, H) => {
    line(g, en.toUpperCase(), W / 2, 24.5, { size: 10.5, max: W - 4, align: "center", track: 0.03 });
    line(g, ja, W / 2, 36, { size: 6.4, weight: 600, face: TEXT_FACE, narrow: false, align: "center", color: TOKENS.alpineSlate });
  }, { clear: true }),
  gantry: (en, ja, w, h) => board(w, h, (g, W, H) => pair(g, en, ja, W / 2, H * 0.73, H * 0.62, { small: TOKENS.alpineSlate, align: "center" }), { clear: true })
};
// Stand a face on a blank panel. The spot and the way the panel looks are in the model's own axes; base is the height of the model's feet.
function fix(mesh, p, base, at, [nx, nz], roll = 0) {
  const w = from(p, at[0] + nx * 0.008, at[2] + nz * 0.008);
  mesh.position.set(w.x, base + at[1], w.z);
  mesh.rotation.set(0, p.yaw + Math.atan2(nx, nz), roll);
  return mesh;
}

// ---------- the rider ----------
// A jointed figure, not a skinned one. Its root sits on the snow between the feet and faces +z; the scene aims the root
// along the way it is travelling, and the "carve" clip does the rest: 0 s deepest to its right, 1 s tall, 2 s deepest to its left.
// There are two figures, on skis and on a board, wearing one set of materials that belong to the rider alone, so the
// visitor's colours change nothing else on the mountain. The board is fetched the first time someone chooses it.
// The board figure rides left foot forward. Right foot forward is the same figure mirrored, with its turns mirrored to match.
export const HEX = Object.fromEntries(KIT.colours.map(([id, , hex]) => [id, hex]));
const WEARS = { jacket: "jacket", sign_blue: "jacket", pants: "pants", helmet: "helmet", ski: "deck" };   // material name: the part of the kit that colours it
const JOINT = /^(board|pelvis|spine|chest|head|arm|forearm|hand|thigh|shin|ski|pole)(_[LR])?$/;   // a part of the figure, as the model names it
// Keep an undressed source for the independent boot rigs. A clone shares geometry only.
const figures = new Map();
export function loadFigure(ride) {
  if (!figures.has(ride)) {
    const req = new GLTFLoader().loadAsync(url(ride === "board" ? "boarder.glb" : "skier.glb")).catch((err) => {
      figures.delete(ride);
      throw err;
    });
    figures.set(ride, req);
  }
  return figures.get(ride);
}
// Rider artwork uses a separate canvas per surface. Keep the original mark and lettering intact.
function printKit(width, height, draw, brand) {
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  const g = canvas.getContext("2d"), map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  draw(g);
  if (brand) {
    const { file, x, y, w, h } = brand;
    const image = new Image();
    image.onload = () => { g.drawImage(image, x, y, w, h); map.needsUpdate = true; };
    image.src = new URL("../../assets/brand/" + file, import.meta.url).href;
    map.addEventListener("dispose", () => { image.onload = null; });
  }
  return map;
}
import { paintDeck } from "./deck-art.js";

function deckPrint(kit) {
  const art = kit.deckGraphic, colour = HEX[kit.deck];
  return printKit(256, 1536, g => {
    g.fillStyle = colour; g.fillRect(0,0,256,1536);
    g.strokeStyle = "#e2eef7"; g.fillStyle = "#f3f7fb"; g.lineWidth = 5;
    if (paintDeck(g, art, 256, 1536)) return;
    if (art === "checker") {
      for (let y = 0; y < 48; y++) for (let x = y%2; x < 8; x += 2) g.fillRect(x*32,y*32,32,32);
    } else if (art === "topo") {
      for (let y = -100; y < 1650; y += 25) {
        g.beginPath();
        for (let x = 0; x <= 256; x += 4) g.lineTo(x,y + 45*Math.sin(x*.02+y*.008) + 21*Math.sin(x*.04-y*.015));
        g.stroke();
      }
    } else if (art === "birch") {
      for (let x = 12; x < 270; x += 76) {
        g.fillStyle = "#f5f4ee"; g.fillRect(x,0,40,1536);
        g.fillStyle = "#192b39";
        for (let i = 0; i < 50; i++) g.fillRect(x + (i%2)*15,i*31 + 10*Math.sin(x+i),16+8*Math.cos(i),4+i%5);
      }
    } else if (art === "sunset") {
      g.rotate(-.22);
      for (const y of [180, 1200]) ["#e6563c","#fd9166","#ffce75","#fff3d1","#4db6c5"].forEach((c,i) => {
        g.fillStyle = c; g.fillRect(-420,y+50*i,840,48);
      });
    } else if (art === "lop_peaks") {
      g.fillRect(0,110,256,315);
      for (let i = 0; i < 3; i++) {
        g.beginPath(); g.moveTo(0,1350+i*40); g.lineTo(128,1210+i*40); g.lineTo(256,1350+i*40); g.stroke();
      }
    }
    g.fillStyle = "#0d1e31"; g.fillRect(0,0,5,1536); g.fillRect(251,0,5,1536);
  }, art === "lop_peaks" && { file:"icon-512.png", x:8, y:147, w:240, h:240 });
}

function stickerPrint(id) {
  return printKit(256,256,g => {
    const disc = (x,y,r,c) => { g.fillStyle=c; g.beginPath(); g.arc(x,y,r,0,Math.PI*2); g.fill(); };
    const ink = "#0b1017", red = "#d64432";
    disc(128,128,127,ink); disc(128,128,119,"white");
    if (id === "bear") {
      disc(68,79,26,ink); disc(188,79,26,ink); disc(128,131,78,ink);
      for (const x of [99,157]) disc(x,116,8,"white");
      disc(128,160,31,"#edca95"); disc(128,147,13,ink);
    } else if (id === "japan") {
      disc(128,106,63,red);
      g.fillStyle=ink; g.fillRect(42,92,172,12); g.fillRect(55,120,146,10);
      for (const x of [78,166]) g.fillRect(x,104,12,91);
    } else if (id === "shaka") {
      g.lineWidth=22; g.lineCap="round"; g.strokeStyle=ink;
      g.beginPath(); g.moveTo(39,100); g.lineTo(98,178); g.lineTo(160,178); g.lineTo(212,65); g.stroke();
      for (let x=92; x<=152; x+=30) { g.beginPath(); g.moveTo(x,104); g.lineTo(x,151); g.stroke(); }
    } else if (id === "stripes") {
      g.translate(128,128); g.rotate(.46);
      [red,ink,"#1496d4"].forEach((c,i) => { g.fillStyle=c; g.fillRect(i*41-56,-93,31,186); });
    }
  }, id === "lop" && { file:"icon-512.png", x:48, y:48, w:160, h:160 });
}

const capePrint = () => printKit(768,1024,g => {
  g.fillStyle="#10233b"; g.fillRect(0,0,768,1024);
  g.fillStyle="#60d6fc"; g.fillRect(0,900,768,24); g.fillRect(0,942,768,10);
  g.fillStyle="white"; g.fillRect(0,625,768,172);
  g.textAlign="center"; g.font="900 178px sans-serif";
  g.fillText("I",284,289); g.fillStyle="#f56668"; g.fillText("♥",432,289);
  g.fillStyle="white"; g.font="900 151px sans-serif"; g.fillText("POWDER",384,475,698);
}, { file:"wordmark.png", x:30, y:647, w:708, h:708*361/1988 });

// A curved, edged deck in the foot frame (+z nose). The centre notch shortens only the tail.
function deckShape(board, kit, trim) {
  const type = board ? kit.boardType : kit.skiType, width = board ? kit.boardWidth : kit.skiWidth;
  const powder = type === "powder", twin = type === "park";
  const half = (board ? .143 : .057) * (powder ? 1.23 : twin ? .91 : 1) * (width === "wide" ? 1.18 : width === "narrow" ? .84 : 1);
  const length = board ? 1.56 : 1.86, centre = twin ? 0 : powder ? .125 : .07;
  const vertices = [], uv = [], triangles = [], edging = [], rows = 64, cols = 12, stride = cols+1, layer = stride*(rows+1);
  for (let side = 0; side < 2; side++) for (let j=0; j<=rows; j++) {
    const v = j/rows, d = Math.abs(v*2-1), nose = v>.5;
    const end = smooth(.76,1,d), rocker = smooth(powder && nose ? .57 : .74,1,d);
    const radius = Math.sqrt(1 - .96 * smooth(.86,1,d)**2);
    const flare = 1 + .14*d*d + (powder ? .14*(v*2-1) : 0);
    const y = (board ? .022 : -.111) + rocker * (nose ? powder ? .188 : .112 : twin ? .112 : .052) - side * .022;
    for (let i=0; i<=cols; i++) {
      const u = i/cols, x = 2*u-1, fork = board && powder && !nose;
      vertices.push(x*half*flare*(fork ? 1 : radius), y,
        centre + (v-.5)*length + (fork ? .145*end*(1-Math.abs(x)) : 0));
      uv.push(u,v);
      if (i && j) {
        const n = side*layer+j*stride+i;
        const face = trim && (i===1 || i===cols || j===1 || j===rows) ? edging : triangles;
        if (side) face.push(n-stride-1,n-stride,n,n-stride-1,n,n-1);
        else face.push(n-stride-1,n,n-stride,n-stride-1,n-1,n);
      }
    }
  }
  const faces = triangles.length;
  triangles.push(...edging);
  const wall = (a,b) => triangles.push(a,b+layer,b,a,a+layer,b+layer);
  for (let j=0; j<rows; j++) { wall(j*stride,(j+1)*stride); wall((j+1)*stride+cols,j*stride+cols); }
  for (let i=0; i<cols; i++) { wall(i+1,i); wall(rows*stride+i,rows*stride+i+1); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.Float32BufferAttribute(vertices,3));
  geo.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(triangles); geo.computeVertexNormals();
  if (trim) {
    // Use the actual sidewalls, including the swallowtail and rocker.
    geo.addGroup(0, faces, 0);
    geo.addGroup(faces, triangles.length-faces, 1);
  }
  return geo;
}

// The shoulder seam stays fixed. Wind moves progressively more fabric toward the hem.
function flutter(mesh, k, t, scarf, calm, ribbon = false) {
  const a = mesh.geometry.attributes.position, uv = mesh.geometry.attributes.uv;
  const gust = clamp(k.v/25 + (k.air ? .47 : 0),0,1), wave = calm ? .15 : 1;
  for (let i=0; i<a.count; i++) {
    const x = .5-uv.getX(i), v = 1-uv.getY(i), sail = v*(ribbon ? .79 : scarf ? .52 : .93);
    const curl = Math.sin(12*x+v*4+t*2)*.025 + Math.sin(9*v-7*t+x*4)*(.026+gust*.088);
    const lift = gust*.84 + wave*curl;
    a.setXYZ(i, x*(ribbon ? .12 : scarf ? .095 : .38+.32*v) + sail*(.29*k.lean+wave*.055*Math.sin(3*t-6*v) - (ribbon ? .26 : 0)),
      -sail*(1-.73*lift), -.21*Math.sin(Math.min(1,v*4)*Math.PI/2) - sail*(.09+lift+wave*curl));
  }
  a.needsUpdate = true; mesh.geometry.computeVertexNormals();
}

// The GLBs have folds and baked occlusion but no UVs. Project the cut onto each
// local piece once, so the seams flex with the rig and never swim across a turn.
function tailor(mesh, joint) {
  const panel = joint.split("_")[0];
  if (!["chest","arm","forearm","thigh","shin"].includes(panel)) return;
  const legs = panel === "thigh" || panel === "shin";
  if (mesh.material.name !== (legs ? "pants" : "jacket")) return;
  const geo = mesh.geometry = mesh.geometry.clone();
  geo.computeBoundingBox();
  const p = geo.attributes.position, uv = new THREE.BufferAttribute(new Float32Array(p.count*2),2);
  const { min, max } = geo.boundingBox;
  for (let i=0;i<p.count;i++) {
    const u = (p.getX(i)-min.x)/(max.x-min.x);
    uv.setXY(i,joint.endsWith("_R") ? 1-u : u,(p.getY(i)-min.y)/(max.y-min.y));
    if (panel === "shin" && p.getY(i)<-.22) p.setY(i,-.22+(p.getY(i)+.22)*.66);
  }
  if (panel === "shin") { geo.computeBoundingBox(); geo.computeVertexNormals(); }
  geo.setAttribute("uv",uv);
  return panel;
}

function panelPrint(panel, kit) {
  const cut = kit.jacketStyle, legs = kit.pantsStyle;
  const trim = HEX[kit.trim], ink = "#111b29", tape = "#d8e8ea";
  return printKit(256,256,g => {
    const block = (colour,x,y,w,h) => { g.fillStyle=colour; g.fillRect(x,y,w,h); };
    const path = (colour,width,...points) => {
      g.beginPath(); g.moveTo(points[0],points[1]);
      for (let i=2;i<points.length;i+=2) g.lineTo(points[i],points[i+1]);
      if (width) { g.strokeStyle=colour; g.lineWidth=width; g.stroke(); }
      else { g.fillStyle=colour; g.fill(); }
    };
    if (panel === "thigh" || panel === "shin") {
      block(HEX[kit.pants],0,0,256,256);
      const knee = panel === "thigh" ? 210 : 48;
      // Bias-cut knee darts and abrasion guards over the boot cuffs.
      path("#0004",0,0,knee-20,135,knee-3,256,knee-24,256,knee+22,135,knee+6,0,knee+24);
      path(legs === "tour" ? trim : "#ffffff42",3,0,knee-20,135,knee-3,256,knee-24);
      if (panel === "shin") {
        path(ink,0,0,146,68,204,256,228,256,256,0,256);
        path(trim,6,0,156,68,214,256,238);
      } else if (legs !== "cargo") {
        path(ink,8,172,62,210,119); path(tape,2,170,62,208,119);
        block(trim,168,61,12,15);
      }
      if (legs === "race" || legs === "tour") {
        const x = legs === "race" ? 189 : 214;
        block(trim,x,0,256-x,256); block(ink,x-8,0,8,256); block(tape,x+10,0,6,256);
      }
      return;
    }
    block(HEX[kit.jacket],0,0,256,256);
    if (panel === "forearm") {
      path("#0005",0,0,0,256,0,256,132,175,88,0,60);
      block(ink,0,207,256,34); block(trim,139,212,117,23);
      return;
    }
    const chest = panel === "chest";
    if (cut === "ridge") {
      // Offset ridge lines wrap from the back yoke onto the upper sleeves.
      for (const [i,colour] of [trim,tape,ink].entries()) {
        const y = (chest ? 92 : 56)+i*26;
        path(colour,0,0,y,46,y-25,76,y-8,134,y-42,196,y-10,225,y-28,256,y,256,y+34,0,y+34);
      }
    } else if (cut === "coach") {
      for (const y of [93,113]) block(trim,0,y,256,10);
    } else if (cut === "patrol") {
      path(trim,0,0,0,256,0,256,78,0,186);
      path(ink,11,0,186,256,78); path(tape,3,0,186,256,78);
    } else {
      const y = chest ? 95 : 64;
      path(trim,0,0,0,256,0,256,y-15,128,y+14,0,y-15);
      path(ink,6,0,y-15,128,y+14,256,y-15);
      path(tape,2,0,y-9,128,y+20,256,y-9);
    }
    if (chest) {
      for (const x of [0,256]) path("#0004",0,x,94,64+x/2,256,x,256);
    } else {
      block(ink,188,126,68,39); block(trim,194,132,62,6);
      block(tape,198,141,9,14);
    }
  });
}

// One opaque detail draw per joint, irrespective of the number of buckles, vents
// and seams. Keep mapped surfaces and independently toggled parts separate.
function batchDetails(pieces, eyewear, finish) {
  const groups = new Map();
  for (const mesh of pieces) {
    const bone = mesh.parent;
    if (mesh.name || mesh.material.map || eyewear.includes(mesh) || bone.name.startsWith("hand_")) continue;
    if (!groups.has(bone)) groups.set(bone,[]);
    groups.get(bone).push(mesh);
  }
  const merged = new Set();
  for (const [bone,group] of groups) {
    if (group.length < 2) continue;
    const geo = mergeGeometries(group.map(mesh => {
      mesh.updateMatrix();
      const g = mesh.geometry.applyMatrix4(mesh.matrix);
      const colours = new Float32Array(g.attributes.position.count*3);
      for (let i=0;i<colours.length;i+=3) mesh.material.color.toArray(colours,i);
      g.setAttribute("color",new THREE.BufferAttribute(colours,3));
      return g;
    }));
    for (const mesh of group) {
      merged.add(mesh); mesh.removeFromParent(); mesh.geometry.dispose();
    }
    const batch = new THREE.Mesh(geo,finish);
    batch.castShadow = batch.receiveShadow = true;
    batch.frustumCulled = false;
    bone.add(batch); pieces.push(batch);
  }
  return pieces.filter(mesh => !merged.has(mesh));
}

// The two imported characters share their source geometry with the lodge. Only change
// mesh instances on the riding clone. Board boots need independent solver frames.
export function riderGear(body, board, carried = null) {
  for (const s of ["L","R"]) {
    if (board) {
      const foot = new THREE.Group(); foot.name = "ski_"+s; body.add(foot);
      // In the board GLB the hand mesh is itself the wrist. Keep the joint
      // visible even while replacing the stock glove with a custom one.
      const glove = body.getObjectByName("hand_"+s), wrist = new THREE.Group();
      wrist.name = glove.name; glove.name = "";
      glove.parent.add(wrist); wrist.add(glove);
    } else {
      // Preserve the wrist frame when the skier drops the poles.
      const pole = body.getObjectByName("pole_"+s), hand = new THREE.Group();
      hand.name = "hand_"+s;
      hand.position.copy(pole.position); hand.quaternion.copy(pole.quaternion);
      pole.parent.add(hand); hand.add(pole);
      pole.position.set(0,0,0); pole.quaternion.identity(); pole.scale.setScalar(1);
    }
  }
  const nodes = Object.fromEntries(BONES.map(name => [name, body.getObjectByName(name.replace("pole_","hand_"))]));
  // Leave the hardware attached to the deck when a boot steps out.
  if (board) for (const side of ["L","R"]) {
    const mount = new THREE.Group();
    mount.name = "binding_"+side;
    nodes[mount.name] = mount;
    nodes.board.add(mount);
  }
  if (carried) nodes.carried = carried;
  const stock = [];
  body.traverse(o => {
    if (!o.isMesh) return;
    const joint = JOINT.test(o.name) ? o.name : o.parent.name;
    const panel = tailor(o,joint);
    // A skier's shin is itself the joint. Scaling it would also scale the boot
    // and ski in the lodge, then be overwritten by the pose solver on snow.
    const shin = panel === "shin" && o.name === joint ? o.geometry.attributes.position.clone() : null;
    stock.push({ o, joint, material:o.material, scale:o.scale.clone(), panel, shin });
  });
  let previous, keys, cape, tail, streamer;
  let eyewear = [];
  let pieces = [];
  const materials = new Map();
  function clear() {
    for (const mesh of pieces) { mesh.removeFromParent(); mesh.geometry.dispose(); }
    for (const m of materials.values()) { m.map?.dispose(); m.dispose(); }
    materials.clear(); pieces.length = 0; cape = tail = streamer = null;
  }
  function fit(kit) {
    if (previous && keys.every(key => previous[key] === kit[key])) return;
    previous = { ...kit }; keys = Object.keys(kit);
    clear();
    function paint(key, extras = {}) {
      if (!materials.has(key)) {
        const m = new THREE.MeshStandardMaterial({ color: HEX[kit[key]] || HEX[key] || 0xffffff, roughness:.68, ...extras });
        hook(m, { key:"gear", defines:{ LOP_NO_FLOOR:"" } });
        materials.set(key,m);
      }
      return materials.get(key);
    }
    const attach = (bone, geo, colour, x=0, y=0, z=0) => {
      const mesh = new THREE.Mesh(geo, typeof colour === "string" ? paint(colour) : colour);
      mesh.position.set(x,y,z); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
      nodes[bone].add(mesh); pieces.push(mesh);
      return mesh;
    };
    const box = (b,c,x,y,z,w,h,d) => attach(b,new THREE.BoxGeometry(w,h,d),c,x,y,z);
    const oval = (b,c,x,y,z,w,h,d) => attach(b,new THREE.SphereGeometry(1,w<.08 ? 10 : 18,w<.08 ? 6 : 10).scale(w,h,d),c,x,y,z);
    const band = (b,c,y,w,h,d,z=0) => attach(b,new THREE.CylinderGeometry(w,w,h,20).scale(1,1,d/w),c,0,y,z);
    const jacket = kit.jacketStyle, pants = kit.pantsStyle, helmet = kit.head === "helmet";
    const cut = jacket === "anorak" ? 1.17 : jacket === "coach" ? 1.1 : 1;
    const leg = pants === "slim" || pants === "race" ? .82 : pants === "baggy" ? 1.24 : pants === "cargo" ? 1.11 : 1;
    const noPoles = carried || board || kit.poles === "none";
    if (!board) for (const s of ["L","R"]) body.getObjectByName("pole_"+s).visible = !noPoles;
    for (const { o, joint, material, scale, panel, shin } of stock) {
      const name = material.name;
      o.visible = true; o.material = material; o.scale.copy(scale);
      if (panel) {
        // Preserve the mountain cloth shader, including its snow contact uniforms.
        if (!materials.has(panel)) {
          const cloth = material.clone();
          cloth.color.set(0xffffff);
          cloth.map = panelPrint(panel,kit);
          cloth.defines = { ...material.defines };
          cloth.onBeforeCompile = material.onBeforeCompile;
          cloth.customProgramCacheKey = material.customProgramCacheKey;
          materials.set(panel,cloth);
        }
        o.material = materials.get(panel);
      }
      if (joint === "head") {
        o.visible = helmet && ["helmet","cable","rubber"].includes(name);
        if (name === "helmet") o.material = paint("helmet",{roughness:.35,metalness:.08});
      } else if ((joint === "chest" || joint === "spine") && name !== "jacket") {
        // Both packs ship with a fixed backpack, its straps, waist belt and hardware.
        o.visible = false;
      } else if (joint === "board" || joint.startsWith("ski_")) o.visible = false;
      else if (/^(pole|hand)_/.test(joint)) {
        o.visible = !noPoles && name !== "pants";
        if (kit.poles === "short_park") o.scale.z *= .76;
        if (name === "ski") o.material = paint("bindings");
      } else if (joint.startsWith("shin_") && name === "rubber") {
        o.visible = false;
      } else if (shin) {
        const p = o.geometry.attributes.position;
        for (let i=0;i<p.count;i++) p.setXYZ(i,shin.getX(i)*leg,shin.getY(i),shin.getZ(i)*leg);
        p.needsUpdate = true;
        o.geometry.computeVertexNormals();
        o.geometry.computeBoundingBox();
        o.geometry.computeBoundingSphere();
      } else if (/^(thigh|shin)_/.test(joint)) {
        o.scale.x *= leg; o.scale.z *= leg;
      } else if (name === "jacket" && ["spine","chest"].includes(joint)) {
        o.scale.x *= cut; o.scale.z *= cut;
      }
    }
    // Warm layers, pockets and seams follow their own joints through the tuck.
    band("spine","trim",-.128,.226*cut,.042,.187*cut);
    box("chest","night",0,.104,.155*cut,.022,.35,.019).rotation.x = -.12;
    box("chest","trim",0,.104,.166*cut,.008,.35,.013).rotation.x = -.12;
    box("chest","snow",0,.219,.158*cut,.019,.038,.014);
    for (const s of [-1,1]) {
      box("chest","night",s*.122,.093,.132*cut,.017,.135,.018).rotation.z = -.19*s;
      box("chest","trim",s*.131,.15,.14*cut,.017,.033,.014);
    }
    if (jacket === "anorak") {
      box("spine","jacket",0,.06,.197,.37,.176,.072);
      box("spine","trim",0,.136,.234,.34,.016,.008);
      for (const s of [-1,1]) box("spine","trim",.151*s,.045,.235,.015,.104,.009).rotation.z = -.36*s;
    } else if (jacket === "puffer") {
      for (let i=0;i<6;i++) oval(i<2 ? "spine" : "chest","jacket",0,i<2 ? -.07+.105*i : -.018+.09*(i-2),-.012,.26,.082,.206);
    } else if (jacket === "coach") {
      band("spine","jacket",-.018,.254,.26,.205);
      for (const s of [-1,1]) box("chest","trim",s*.079,.254,.123,.129,.09,.044).rotation.z = s*.55;
      for (let i=0;i<4;i++) oval("chest","snow",0,i*.062,.198,.012,.012,.008);
    }
    if (pants === "bib") {
      box("chest","pants",0,-.042,.191*cut,.326,.284,.055);
      for (const s of [-1,1]) {
        box("chest","pants",s*.117,.184,.188*cut,.05,.238,.032).rotation.z = -.13*s;
        box("chest","trim",s*.113,.133,.21*cut,.059,.04,.013);
      }
    }
    // Keep the face continuous under whichever headwear and lens pair is fitted.
    const skin = paint("face",{ color:0xbc815f });
    oval("head",skin,0,.125,.038,.083,.114,.104);
    oval("head",skin,0,.116,.139,.013,.022,.018);
    oval("head","night",0,.025,.02,.101,.079,.107);
    oval("head","night",0,.077,.068,.079,.033,.077);
    if (helmet) {
      // Exhaust slots, side catches and the rear goggle-strap retainer.
      for (const s of [-1,1]) {
        for (const x of [.036,.067]) {
          const slot = oval("head","night",s*x,x<.05 ? .28 : .266,.029,.009,.006,.045);
          slot.rotation.z = -s*x*6;
        }
        oval("head","night",s*.106,.103,.012,.013,.037,.041);
        oval("head","trim",s*.117,.105,.012,.005,.016,.016);
      }
      box("head","night",0,.157,-.132,.036,.075,.021);
      box("head","trim",0,.164,-.145,.021,.04,.008);
      if (kit.helmetSticker !== "none") {
        const badge = paint("badge",{ map:stickerPrint(kit.helmetSticker),alphaTest:.45 });
        for (const s of [-1,1]) {
          const patch = attach("head",new THREE.PlaneGeometry(.085,.085,12,12),badge,s*.118,.202,.012);
          const p = patch.geometry.attributes.position;
          for (let i=0;i<p.count;i++) p.setZ(i,-4*(p.getX(i)**2+p.getY(i)**2));
          patch.geometry.computeVertexNormals();
          patch.rotation.set(0,s*Math.PI/2,s*.32,"ZXY");
        }
      }
      if (kit.headlamp === "beam" || kit.headlamp === "dusk") {
        const light = kit.headlamp === "beam" ? 0xc8f5ff : 0xff9c25;
        const glass = paint("lamp",{color:light, emissive:light, emissiveIntensity:1.5, roughness:.18});
        band("head","night",.24,.105,.022,.112,.014);
        box("head","night",0,.242,.123,.113,.058,.056).name = "lamp_mount";
        for (const s of [-1,1]) {
          oval("head","trim",s*.026,.242,.151,.024,.024,.008);
          oval("head",glass,s*.026,.242,.157,.019,.019,.007).name = "headlamp";
        }
      }
      if (kit.helmetTopper === "visor") {
        oval("head","night",0,.209,.15,.115,.013,.076).rotation.x = .08;
        oval("head","trim",0,.215,.15,.113,.011,.075).rotation.x = .08;
      } else if (kit.helmetTopper === "cam") {
        box("head","night",0,.302,.026,.037,.055,.037);
        box("head","night",0,.348,.028,.086,.06,.045).name = "helmet_camera";
        oval("head","lens",.019,.35,.054,.021,.021,.009);
      } else if (kit.helmetTopper === "mohawk") {
        for (let j=-4;j<=4;j++) attach("head",new THREE.ConeGeometry(.031,.113,6),"torii",0,.324-.003*j*j,.026+j*.03).rotation.x = j*.135;
      } else if (kit.helmetTopper === "ears" || kit.helmetTopper === "horns") {
        const ear = kit.helmetTopper === "ears";
        for (const s of [-1,1]) attach("head",new THREE.ConeGeometry(ear ? .055 : .035,ear ? .105 : .17,ear ? 4 : 12),
          ear ? "trim" : "snow",s*.089,.278,0).rotation.z = -s*(ear ? .22 : .63);
      }
    } else {
      oval("head","helmet",0,.203,.022,.11,.079,.123);
      band("head","helmet",.202,.112,.056,.13,.019);
      if (kit.head === "cap") oval("head","helmet",0,.194,.144,.107,.012,.091);
      else {
        band("head","trim",.189,.115,.016,.132,.019);
        oval("head","trim",0,.296,.016,.039,.039,.039);
      }
    }
    const firstFrame = pieces.length;
    const lens = paint("glass",{ color:HEX[kit.lens], roughness:.16, metalness:.28 });
    const eye = kit.eyewear, goggles = eye.startsWith("goggles");
    if (goggles && helmet) {
      attach("head",new THREE.CylinderGeometry(.126,.126,.038,24,1,true,1.1,4.08)
        .scale(1,1,1.1),"night",0,.15,.004);
      attach("head",new THREE.CylinderGeometry(.127,.127,.01,24,1,true,1.1,4.08)
        .scale(1,1,1.1),"trim",0,.15,.004);
    }
    for (const s of [-1,1]) box("head","night",s*.092,.152,.054,.012,goggles ? .036 : .011,.176).rotation.y = -.115*s;
    if (eye === "goggles_cyl" || eye === "sunnies_sport") {
      const wide = eye === "goggles_cyl";
      for (const frame of [true,false]) {
        const r = frame ? .104 : .107;
        const screen = new THREE.CylinderGeometry(r,r,wide ? .079 : .048,28,1,true,-1.15,2.3);
        const p = screen.attributes.position;
        for (let i=0;i<p.count;i++) {
          const u = p.getX(i)/r;
          p.setY(i,p.getY(i)*(1-.16*u*u)*(frame ? 1.22 : 1) + (p.getY(i)<0 ? .017*Math.exp(-u*u*24) : 0));
        }
        attach("head",screen,frame ? "night" : lens,0,.153,.059);
      }
    } else if (eye === "goggles_sph") {
      oval("head",lens,0,.156,.11,.108,.052,.065);
    } else {
      box("head","night",0,.151,.153,.038,.009,.013);
      for (const s of [-1,1]) {
        const w = goggles ? .049 : .038, h = goggles ? .041 : .033;
        for (const rim of [true,false]) {
          const r = rim ? 1.16 : 1, z = rim ? .135 : .142;
          const shade = eye === "sunnies_wayfarer"
            ? box("head",rim ? "night" : lens,s*.046,.147,z,.075*r,.058*r,.013)
            : oval("head",rim ? "night" : lens,s*.046,.147,z,w*r,h*r,.012);
          shade.rotation.y = s*.32;
          if (goggles) shade.rotation.z = s*.21;
        }
      }
    }
    eyewear = pieces.slice(firstFrame);
    if (kit.scarf !== "none") {
      const knit = kit.scarf === "scarf";
      band("head","scarfColour",.028,.126,.122,.15,.016);
      if (knit) {
        for (let i=0;i<3;i++) oval("head","scarfColour",0,.008+.032*i,.144,.036,.167);
        tail = attach("chest",new THREE.PlaneGeometry(1,1,4,16),paint("knit",{color:HEX[kit.scarfColour],side:THREE.DoubleSide}),.178,.27,-.145);
      }
    }
    if (kit.pack === "camera") {
      // Padded camera insert, storm flap, compression straps and a tripod.
      oval("chest","night",0,.06,-.204,.19,.29,.114);
      box("chest","night",0,.055,-.239,.291,.391,.127);
      oval("chest","trim",0,.216,-.235,.169,.068,.093);
      box("chest","jacket",0,.124,-.307,.137,.041,.011);
      for (const s of [-1,1]) {
        box("chest","night",s*.13,.12,.15*cut,.043,.31,.035).rotation.x = -.18;
        box("chest","trim",s*.09,.03,-.305,.021,.335,.015);
        box("chest","snow",s*.09,.046,-.315,.031,.047,.012);
        box("chest","night",s*.13,.269,-.049,.047,.047,.38).rotation.x = .19;
        if (s > 0) for (let n=0;n<3;n++) box("chest","night",.187,.091,-.193-n*.025,.022,.47,.024);
        box("chest","trim",.186,.068+s*.115,-.222,.043,.03,.094);
      }
    }
    if (kit.streamer === "patrol" || kit.streamer === "fjord") {
      const red = kit.streamer === "patrol";
      const ribbon = printKit(64,384,g=>{
        g.fillStyle = red ? "#d02d23" : "#087ab1";
        g.fillRect(0,0,64,384);
        g.fillStyle = "#fffbec";
        for (const x of [3,57]) g.fillRect(x,0,4,384);
        for (const y of [300,342]) g.fillRect(0,y,64,11);
        g.fillRect(0,316,64,21);
        g.fillStyle = red ? "#152436" : "#ffba30";
        g.fillRect(0,321,64,11);
      });
      const fabric = paint("wind",{map:ribbon,side:THREE.DoubleSide});
      oval("chest",red ? "torii":"bluebird",-.139,.253,-.111,.078,.046,.08);
      streamer = attach("chest",new THREE.PlaneGeometry(1,1,5,24),fabric,-.153,.257,-.157);
      streamer.name = "wind_streamer";
    }
    if (kit.specialCape === "lop_cape") {
      cape = attach("chest",new THREE.PlaneGeometry(1,1,16,24),paint("cape",{map:capePrint(),side:THREE.DoubleSide}),0,.256,-.18);
      cape.name = "lop_cape";
    }
    const graphic = paint("deckPrint",{map:deckPrint(kit),roughness:.38});
    const light = {ice:0x00acff,ember:0xff3708,aurora:0x14fca1}[kit.edgeLight];
    const edging = light && paint("edge",{color:light,emissive:light,emissiveIntensity:1.35,roughness:.28});
    function deck(bone, single, x=0, y=0) {
      const mesh = attach(bone,deckShape(single,kit,edging),edging ? [graphic,edging] : graphic,x,y);
      mesh.name = "topsheet";
    }
    if (carried) {
      if (kit.ride === "board") deck("carried",true);
      else for (const side of [-1,1]) deck("carried",false,side*.078,.08);
    } else if (board) deck("board",true);
    for (const s of [-1,1]) {
      const side = s > 0 ? "L" : "R", foot = "ski_"+side, hand = "pole_"+side;
      if (!board && !carried) deck(foot,false);
      if (jacket === "puffer") for (let i=0;i<5;i++)
        oval((i<3 ? "arm_" : "forearm_")+side,"jacket",0,-.042-.093*(i%3),0,.106,.086,.106);
      band("forearm_"+side,"trim",-.198,.082,.046,.082);
      if (pants === "cargo") {
        box("thigh_"+side,"pants",s*.133,-.21,0,.072,.187,.154);
        box("thigh_"+side,"trim",s*.166,-.143,0,.019,.051,.166);
      }
      const mitt = kit.gloveStyle === "mitts";
      oval(hand,"gloves",0,-.056,0,mitt ? .066 : .053,mitt ? .113 : .094,.061);
      oval(hand,"gloves",-s*.041,-.064,.04,.027,.063,.029).rotation.z = -.32*s;
      if (!mitt) {
        const trigger = kit.gloveStyle === "trigger";
        for (let i=0;i<(trigger ? 2 : 4);i++)
          oval(hand,"gloves",0,-.118,trigger ? (i ? .042 : -.017) : i*.025-.037,.042,.044,trigger && !i ? .041 : .015);
      }
      // These pieces share the solved ankle, including under a mirrored goofy stance.
      const soft = kit.ride === "board";
      box(foot,"night",0,-.071,.066,.13,.029,.31);
      oval(foot,"boots",0,-.018,.073,.071,.07,.155);
      band(foot,"boots",.065,.074,.19,.085);
      band(foot,"night",.119,.077,.032,.088);
      oval(foot,"trim",s*.074,.006,.008,.009,.021,.021);
      if (soft) {
        for (const sign of [-1,1]) for (let j=0;j<3;j++)
          box(foot,"trim",0,.041+j*.026,.092-j*.007,.092,.009,.013).rotation.z = sign*.28;
      } else if (kit.bootStyle === "touring") {
        box(foot,"trim",0,.048,.109,.016,.143,.014).rotation.x = -.56;
        oval(foot,"night",0,.063,.106,.035,.035,.012);
        oval(foot,"trim",0,.063,.116,.023,.023,.008);
      } else {
        const count = kit.bootStyle === "alpine" ? 4 : 2;
        for (let i=0;i<count;i++) {
          const u = i/(count-1);
          box(foot,"bindings",0,.028+.075*u,.152-.075*u,.129,.016,.031).rotation.x = .42;
          box(foot,"snow",s*.051,.033+.075*u,.165-.075*u,.032,.018,.022);
        }
      }
      if (carried) continue;
      const mount = board ? "binding_"+side : foot;
      if (board) {
        const node = nodes[mount];
        boardBinding(node.matrix, side, kit).decompose(node.position,node.quaternion,node.scale);
      }
      box(mount,"bindings",0,-.095,.064,.144,.032,.34);
      if (board) {
        box(mount,"bindings",0,.028,-.093,.14,.22,.036).rotation.x = .13;
        oval(mount,"bindings",0,.137,-.083,.074,.046,.022);
        box(mount,"night",0,.089,-.108,.08,.066,.016).rotation.x = .13;
        for (const z of [.067,.168]) {
          oval(mount,"bindings",0,.024,z,.077,.047,.034);
          box(mount,"snow",s*.073,.026,z,.023,.032,.042);
        }
      } else {
        for (const z of [-.123,.241]) {
          box(foot,"bindings",0,-.066,z,.104,.078,.078);
          box(foot,"night",0,-.024,z,.086,.022,.058);
          box(foot,"trim",0,-.011,z,.055,.009,.025);
        }
        box(foot,"bindings",0,-.028,-.162,.065,.027,.096).rotation.x = .38;
        for (const edge of [-1,1]) box(foot,"snow",edge*.066,-.075,-.118,.01,.01,.133).rotation.x = .32;
      }
    }
    pieces = batchDetails(pieces,eyewear,paint("details",{vertexColors:true,roughness:.55}));
  }
  return {
    update(kit,k,t,calm) {
      fit(kit);
      if (cape) flutter(cape,k,t,false,calm);
      if (tail) flutter(tail,k,t,true,calm);
      if (streamer) flutter(streamer,k,t,true,calm,true);
    }
  };
}

// Both the rack and the mountain apply absolute solver frames to local GLB joints.
export function rigJoints(body) {
  const joints = [], local = new THREE.Matrix4();
  BONES.forEach((bone, i) => {
    const node = body.getObjectByName(bone.replace("pole_", "hand_"));
    if (node) joints.push({ node, i, parent: BONES.indexOf(node.parent.name) });
  });
  return (W, hideGear = false) => {
    for (const { node, i, parent } of joints) {
      if (parent < 0) local.copy(W[i]);
      else local.copy(W[parent]).invert().multiply(W[i]);
      local.decompose(node.position, node.quaternion, node.scale);
      if (node.name === "board" || node.name.startsWith("ski_")) node.visible = !hideGear;
    }
  };
}

// A second joint solver and wardrobe, sharing only the original mesh data.
const partnerKit = { ...RIDER, jacket: "torii", pants: "night", helmet: "night", lens: "larch",
  trim: "larch", helmetTopper: "cam", helmetSticker: "lop", pack: "camera", scarf: "gaiter",
  scarfColour: "night", jacketStyle: "anorak", pantsStyle: "cargo", skiType: "powder",
  skiWidth: "wide", deck: "snow", deckGraphic: "topo" };

export function skier(ctx, { board = false } = {}) {
  const player = makeRig(ctx, board, false), partner = makeRig(ctx, false, true);
  return {
    name: "skier", ready: Promise.all([player.ready, partner.ready]),
    get stats() { return player.stats; },
    update(S, E, camera, time, dt) {
      player.update(S, E, camera, time, dt);
      partner.update(S, E, camera, time, dt);
    }
  };
}

function makeRig(ctx, board, partner) {
  const group = new THREE.Group();
  group.name = partner ? "Blaize" : "skier";
  group.visible = false;
  group.rotation.order = "YXZ";
  ctx.scene.add(group);
  const figs = { ski: null, board: null };
  const bodyPose = createBody();
  let worn = "", asked = false;
  const worn_ = cloth(ctx.lite);   // what the clothes and the kit are made of
  let sunk = 0; const lies = [0, 1, 0];
  const air = partner ? null : fx(ctx);   // the powder they throw, and the weather around them
  const fetchFig = (name, loading) => loading.then((gltf) => {
    const body = gltf.scene.clone();
    body.traverse((o) => {
      if (!o.isMesh) return;
      // the trouser cloth is also the gloves, the straps and the grips. Only the legs take the trouser colour, the trim stays dark.
      const joint = JOINT.test(o.name) ? o.name : o.parent.name, trim = o.material.name === "pants" && !/^(pelvis|thigh|shin)/.test(joint);
      o.material = packMaterial(o.material, partner ? (trim ? "partner-trim" : "partner") : (trim ? "trim" : "rider"), worn_.dress);
      o.castShadow = o.receiveShadow = true; o.frustumCulled = false;
    });
    body.scale.setScalar(1.15); body.visible = false;
    group.add(body);
    // The packs have rigid joints. The solver returns absolute frames in rider space.
    const gear = riderGear(body, name === "board");
    figs[name] = { body, pose: rigJoints(body), gear };
    worn = "";
  });
  let loadingBoard = null;
  const fetchBoard = () => {
    if (figs.board) return Promise.resolve();
    if (loadingBoard) return loadingBoard;
    asked = true;
    loadingBoard = fetchFig("board", loadFigure("board")).catch((e) => {
      asked = false; loadingBoard = null;
      console.warn("The board did not arrive, so the rider stays on skis.", e);
    });
    return loadingBoard;
  };
  // the colours the visitor chose, painted onto the rider's own materials
  function wear(kit) {
    const now = kit.jacket + "|" + kit.pants + "|" + kit.helmet + "|" + kit.deck;
    if (now === worn) return;
    worn = now;
    for (const [id, m] of made) { const hex = id.endsWith(partner ? "|partner" : "|rider") && HEX[kit[WEARS[m.name]]]; if (hex) m.color.set(hex); }
  }
  const part = {
    name: "skier", stats: null,
    ready: Promise.all([worn_.ready, fetchFig("ski", loadFigure("ski")), board ? fetchBoard() : null]).then(() => { part.stats = { skier: 1 }; }),
    update(S, E, camera, time, dt) {
      const k = partner ? S.partner : S.skier, kit = partner ? partnerKit : S.kit;
      if (air) {
        air.update(S, E, camera, time, dt);
        if (part.stats) Object.assign(part.stats, air.stats);
      }
      if (kit && kit.ride === "board") fetchBoard();
      const fig = (kit && kit.ride === "board" && figs.board) || figs.ski;
      const ground = ctx.snow.U;
      if (!k || !k.show || !fig) { group.visible = false; if (!partner) ground.uPress.value = 0; return; }
      group.visible = true;
      for (const f of [figs.ski, figs.board]) if (f) f.body.visible = f === fig;
      if (kit) wear(kit);
      const onBoard = !!(kit && kit.ride === "board" && fig === figs.board), goofy = onBoard && kit.stance === "goofy";
      ctx.groundNormal(k.x, k.z, lies);
      const cross = (lies[2] * Math.sin(k.a) - lies[0] * Math.cos(k.a)) / lies[1];
      const hard = groomed(k.x, k.z);
      if (kit) fig.gear.update(kit, k, time, S.calm);
      const walking = !partner && !!S.walk;
      if (walking) {
        k.walk = true;
        k.carry = S.carry ?? k.carry;
        k.look = S.walk ? Math.atan2(Math.sin((S.walk.yaw || 0) - (S.walk.facing || 0)), Math.cos((S.walk.yaw || 0) - (S.walk.facing || 0))) : (k.look || 0);
        k.motion = S.walk?.motion ?? k.motion ?? 0;
        k.stride = S.walk?.stride ?? k.stride ?? 0;
      } else {
        k.walk = false;
        k.carry = false;
      }
      const W = bodyPose.update(k, { board: onBoard && !walking, goofy, kit, dt, time, cross, hard, S });
      fig.pose(W, walking && !k.carry);
      group.rotation.set(k.air ? k.wallPitch || 0 : Math.atan(-k.slope), k.a + (k.wallTurn || 0) + (k.pivotAtGate || 0), k.bankRoll || 0, "YXZ");
      // in deep snow you ride in it, not on it: down to the ankles, less at speed, not at all where it is packed or on steel
      if (k.steel || S.phase === "creator") sunk = 0;
      else sunk += ((k.air || k.steel ? 0 : 1 - hard) * lerp(0.18, 0.13, smooth(3, 16, k.v)) - sunk) * (dt > 0 ? 1 - Math.exp(-dt * 12) : 1);
      group.position.set(k.x, k.y - sunk, k.z);
      worn_.U.uFeet.value = k.y;
      worn_.U.uLie.value.set(k.x, k.z, -lies[0] / lies[1], -lies[2] / lies[1]); worn_.U.uWay.value.set(Math.sin(k.a), Math.cos(k.a)); worn_.U.uDeep.value = k.air ? 0 : clamp(sunk / 0.13, 0, 1);
      if (partner && S.phase !== "title") return;
      ground.uRider.value.set(k.x, k.z, Math.sin(k.a), Math.cos(k.a)); ground.uPress.value = k.air ? 0 : 1;
    }
  };
  return part;
}

// ---------- putting a pack on the mountain ----------
const _inv = new THREE.Matrix4(), _m = new THREE.Matrix4();
// every mesh under a node, as geometry in that node's own space, with the shared material it wears
function pieces(node, skip) {
  node.updateWorldMatrix(true, true);
  _inv.copy(node.matrixWorld).invert();
  const out = [];
  (function walk(o) {
    if (skip && o !== node && skip(o)) return;
    if (o.isMesh) out.push({ geo: o.geometry, mat: packMaterial(o.material), m: new THREE.Matrix4().multiplyMatrices(_inv, o.matrixWorld) });
    for (const c of o.children) walk(c);
  })(node);
  return out;
}
function sorted(items) {
  const by = new Map();
  for (const it of items) for (const p of pieces(it.node, it.skip)) {
    const g = p.geo.clone().applyMatrix4(it.at ? _m.multiplyMatrices(it.at, p.m) : p.m);
    if (it.drape) { const a = g.attributes.position; for (let i = 0; i < a.count; i++) a.setY(i, a.getY(i) + it.drape(a.getX(i), a.getY(i), a.getZ(i))); }
    if (!by.has(p.mat)) by.set(p.mat, []);
    by.get(p.mat).push(g);
  }
  const out = [];
  for (const [mat, list] of by) {
    const one = list.length > 1 ? mergeGeometries(list) : list[0];
    if (one) out.push({ mat, geo: one }); else for (const geo of list) out.push({ mat, geo });
  }
  return out;
}
// Things that never move, drawn as one mesh for each material. items: [{ node, at (a Matrix4 in the group's space), skip, drape }]
// drape(x, y, z) is how far to lift a corner of the model so that its foot follows the ground.
export function bake(items, { shadow = true } = {}) {
  const group = new THREE.Group();
  for (const { mat, geo } of sorted(items)) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = shadow; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
    group.add(mesh);
  }
  return group;
}
// Many copies of one model that move every frame: the parts share one list of places.
export function swarm(node, cap, parent, { shadow = true } = {}) {
  const arr = new Float32Array(cap * 16), attr = new THREE.InstancedBufferAttribute(arr, 16); attr.setUsage(THREE.DynamicDrawUsage);
  const meshes = sorted([{ node }]).map(({ mat, geo }) => {
    const im = new THREE.InstancedMesh(geo, mat, 0);
    im.instanceMatrix = attr; im.count = 0; im.visible = false; im.frustumCulled = false; im.matrixAutoUpdate = false;
    im.castShadow = shadow; im.receiveShadow = true;
    parent.add(im);
    return im;
  });
  return {
    arr, cap, n: 0,
    flush() {
      for (const im of meshes) { im.count = this.n; im.visible = this.n > 0; }
      if (this.n) { attr.clearUpdateRanges(); attr.addUpdateRange(0, this.n * 16); attr.needsUpdate = true; }
    }
  };
}

// ---------- the chairlift ----------
// The pack is built with the rope along its z and the line that carries you up at x = -2.2; turned by LIFT_YAW that is
// uphill and the +x side of the mountain. Chairs go round and round: up one side, round the top wheel, down, round the bottom.
const WHEEL_IN = 3.4;                                     // each bull wheel sits this far inside its station
const TURN = 2 * WHEEL_IN + Math.PI * LINE_OFF;           // metres of rope inside a station
const LOOP = 2 * (LIFT.length + TURN);
const CHAIRS = Math.round(LOOP / CHAIR_GAP), GAP = LOOP / CHAIRS;
const ROPE_SPEED = 5;                                     // metres a second
const EYE_OFF = LINE_OFF - 0.3;                           // you sit on the inside seat
const HALF = Math.PI;

// where the rope is, p metres round the loop from the bottom station
function round(d, c, s, o) {
  let a, b, yaw;
  if (d < WHEEL_IN) { a = d; b = LINE_OFF; yaw = 0; }
  else if (d < WHEEL_IN + HALF * LINE_OFF) { const phi = (d - WHEEL_IN) / LINE_OFF; a = WHEEL_IN + Math.sin(phi) * LINE_OFF; b = Math.cos(phi) * LINE_OFF; yaw = phi; }
  else { a = WHEEL_IN - (d - WHEEL_IN - HALF * LINE_OFF); b = -LINE_OFF; yaw = HALF; }
  o.x = c.x + s * (LIFT_DIR.x * a + LIFT_SIDE.x * b); o.y = c.y; o.z = c.z + s * (LIFT_DIR.z * a + LIFT_SIDE.z * b);
  o.yaw = LIFT_YAW + (s > 0 ? 0 : HALF) + yaw;
}
const ENDS = [LIFT.rope(0), LIFT.rope(1)];
export function ropeSpot(p, o) {
  const L = LIFT.length;
  if (p < L) { const r = LIFT.rope(p / L); o.x = r.x + LIFT_SIDE.x * LINE_OFF; o.y = r.y; o.z = r.z + LIFT_SIDE.z * LINE_OFF; o.yaw = LIFT_YAW; return o; }
  p -= L;
  if (p < TURN) { round(p, ENDS[1], 1, o); return o; }
  p -= TURN;
  if (p < L) { const r = LIFT.rope(1 - p / L); o.x = r.x - LIFT_SIDE.x * LINE_OFF; o.y = r.y; o.z = r.z - LIFT_SIDE.z * LINE_OFF; o.yaw = LIFT_YAW + HALF; return o; }
  round(p - L, ENDS[0], -1, o);
  return o;
}

// A cable is far thinner than a pixel for most of its length, so it is drawn as a ribbon that always faces you
// and never gets narrower than the screen can show. lines: lists of points; o: the spot the numbers are kept near.
function ribbon(lines, o, { color = 0x1a2027, thick = 0.021, px = 0.62, roughness = 0.55, metalness = 0.4 } = {}) {
  const pos = [], dir = [], side = [], nor = [], idx = [];
  for (const pts of lines) {
    const base = pos.length / 3, n = pts.length;
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], p = pts[i];
      let dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
      for (const w of [-1, 1]) { pos.push(p.x - o.x, p.y - o.y, p.z - o.z); dir.push(dx, dy, dz); side.push(w); nor.push(0, 1, 0); }
      if (i < n - 1) { const A0 = base + i * 2; idx.push(A0, A0 + 1, A0 + 3, A0, A0 + 3, A0 + 2); }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute("aDir", new THREE.Float32BufferAttribute(dir, 3));
  geo.setAttribute("aSide", new THREE.Float32BufferAttribute(side, 1));
  geo.setIndex(idx);
  const mat = new THREE.MeshStandardMaterial({ color, roughness, metalness });
  hook(mat, {
    key: "ribbon" + thick + "_" + px, defines: { LOP_NO_FLOOR: "" },
    patch(sh) {
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nattribute vec3 aDir;\nattribute float aSide;\nuniform float uPix;")
        .replace("#include <begin_vertex>", `#include <begin_vertex>
	vec3 lopTo = cameraPosition - ( modelMatrix * vec4( position, 1.0 ) ).xyz;
	transformed += normalize( cross( aDir, lopTo ) ) * ( aSide * max( ${thick.toFixed(4)}, length( lopTo ) * uPix * ${px.toFixed(3)} ) );`);
    }
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(o.x, o.y, o.z); mesh.frustumCulled = false;
  return mesh;
}
// a line hung between two points: it sags in the middle
function hang(a, b, sag, seg, out = []) {
  for (let s = out.length ? 1 : 0; s <= seg; s++) { const f = s / seg; out.push({ x: lerp(a.x, b.x, f), y: lerp(a.y, b.y, f) - sag * 4 * f * (1 - f), z: lerp(a.z, b.z, f) }); }
  return out;
}
function cables() {
  const SEG = 14, pts = [], T = LIFT.towers;
  for (let k = 0; k < T.length - 1; k++) for (let s = k ? 1 : 0; s <= SEG; s++) pts.push(LIFT.rope(lerp(T[k].u, T[k + 1].u, s / SEG)));
  const lines = [1, -1].map((sign) => pts.map((p) => ({ x: p.x + LIFT_SIDE.x * LINE_OFF * sign, y: p.y, z: p.z + LIFT_SIDE.z * LINE_OFF * sign })));
  const mesh = ribbon(lines, ENDS[0]);
  mesh.name = "cables";
  return mesh;
}

// The eye-space model contains the lowered bar, front seat edge and one arm
// loop. Fill in the missing parts from the full chair, fixed to the same eye.
export function seatedView(root) {
  const view = dress(root.getObjectByName("rider_view"), { shadow: false, own: "seated" });
  const chair = dress(root.getObjectByName("chair_LOD0").clone(), { shadow: false });
  chair.position.set(-.3, 2.3, 0);
  chair.traverse(o => {
    if (!o.isMesh) return;
    const geo = o.geometry.clone(), p = geo.attributes.position, keep = [];
    // Chair-local metres. Exclude the raised bar behind the head, its snow
    // and the pieces already present in rider_view.
    for (let i=0; i<geo.index.count; i+=3) {
      const a = geo.index.getX(i), b = geo.index.getX(i+1), c = geo.index.getX(i+2);
      const x = (p.getX(a)+p.getX(b)+p.getX(c))/3;
      const y = (p.getY(a)+p.getY(b)+p.getY(c))/3;
      const z = (p.getZ(a)+p.getZ(b)+p.getZ(c))/3;
      if (y > -2.64 && y < -1.75 && z < -.125 && Math.abs(x) < .61) continue;
      if (o.material.name === "snow" && y < -2.80) continue;
      if (o.material.name === "rubber" && x > 0) continue;
      if (o.material.name === "wood_light" && z > .30) continue;
      if (o.material.name === "steel_galv" && z > .393) continue;
      keep.push(a,b,c);
    }
    geo.setIndex(keep);
    o.geometry = geo;
  });
  view.add(chair);
  // Join the baked forearms to the shoulders and torso below the moving eye.
  const cloth = new THREE.MeshStandardMaterial({ roughness:.9 });
  const torso = new THREE.Mesh(new THREE.SphereGeometry(1,24,16).scale(.255,.307,.17),cloth);
  torso.position.set(0,-.466,-.014);
  view.add(torso);
  for (const side of [-1,1]) {
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(.105,.255,6,14),cloth);
    sleeve.position.set(side*.257,-.39,.061);
    sleeve.rotation.set(-.19,0,side*.31);
    view.add(sleeve);
  }
  const cuff = view.children.find(o => o.material?.name === "jacket").material;
  return { view, wear(kit) {
    cloth.color.set(HEX[kit.jacket]); cuff.color.copy(cloth.color);
  }};
}

export function lift(ctx) {
  const { lite } = ctx;
  const group = new THREE.Group(); group.name = "lift"; ctx.scene.add(group);
  const P = {}, e = new THREE.Euler(), q = new THREE.Quaternion(), v = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), m4 = new THREE.Matrix4();
  const UP = new THREE.Vector3(0, 1, 0), n3 = [0, 1, 0];
  let near = null, far = null, view = null, seat, wheels = [], towers = [];
  const D0 = (lite ? 16 : 34) ** 2;

  function build(root) {
    const node = (name) => { const o = root.getObjectByName(name); if (!o) throw new Error("lift.glb has no " + name); return o; };
    const yaw = new THREE.Matrix4().makeRotationY(LIFT_YAW);

    // stations: the building stands still, its wheel turns
    for (const [name, wheel, end] of [["station_bottom", "bullwheel_bottom", ENDS[0]], ["station_top", "bullwheel_top", ENDS[1]]]) {
      const w = node(wheel), st = bake([{ node: node(name), skip: (o) => o === w }]);
      st.position.set(end.x, end.y, end.z); st.rotation.y = LIFT_YAW; st.name = name;
      const turning = bake([{ node: w }]);
      turning.position.copy(w.position);
      st.add(turning); wheels.push(turning);
      // the name over the line: the top one faces the riders coming up, the bottom one faces the skiers coming down
      const top = name === "station_top", face = top ? FACES.gantry("Summit", SIGNS_JA.summit, 2.5, 0.78) : FACES.gantry("Lift", SIGNS_JA.lift, 3.1, 0.84);
      face.position.set(0, 1.32, top ? -1.858 : 1.848); face.rotation.y = top ? Math.PI : 0;
      st.add(face);
      group.add(st);
    }

    // towers: the head leans with the rope so the wheels sit under it, the mast stands plumb, the foot lies on the snow
    const head = node("tower_head"), mast = node("tower_mast"), foot = node("tower_foot"), L = LIFT.length;
    for (const t of LIFT.towers.slice(1, -1)) {
      const a = LIFT.rope(t.u - 2.5 / L), b = LIFT.rope(t.u + 2.5 / L), pitch = Math.atan2(b.y - a.y, 5);
      const g = ctx.groundAt(t.x, t.z);
      ctx.groundNormal(t.x, t.z, n3);
      q.setFromUnitVectors(UP, v.set(n3[0], n3[1], n3[2]));
      const tw = bake([
        { node: head, at: new THREE.Matrix4().makeRotationFromEuler(e.set(-pitch, LIFT_YAW, 0, "YXZ")) },
        { node: mast, at: new THREE.Matrix4().makeTranslation(0, -0.6, 0).multiply(yaw) },
        { node: foot, at: new THREE.Matrix4().makeTranslation(0, g - t.top - 0.04, 0).multiply(m4.makeRotationFromQuaternion(q)).multiply(yaw) }
      ]);
      tw.position.set(t.x, t.top, t.z); tw.name = "tower";
      group.add(tw); towers.push(tw);
    }

    group.add(cables());

    // chairs: the full model close to you, a plain one for the rest of the line
    near = swarm(node("chair_LOD0"), 14, group);
    far = swarm(node("chair_LOD1"), CHAIRS, group, { shadow: false });

    // what you see of yourself while you ride
    seat = seatedView(root);
    view = seat.view;
    view.traverse((o) => { o.frustumCulled = false; });
    view.rotation.set(0, LIFT_YAW, 0); view.visible = false;
    group.add(view);
    part.stats = { chairs: CHAIRS, towers: towers.length };
  }

  const part = {
    name: "lift", stats: null,
    ready: new GLTFLoader().loadAsync(url("lift.glb")).then((gltf) => build(gltf.scene)),
    update(S, E, camera, time) {
      if (!near) return;
      glow(E);
      for (const w of wheels) w.rotation.y = time * ROPE_SPEED / LINE_OFF;
      const c = camera.position, reach = (ctx.atmos.shadowR * 1.5 + 30) ** 2;
      for (const t of towers) { const cast = (t.position.x - c.x) ** 2 + (t.position.z - c.z) ** 2 < reach; for (const m of t.children) m.castShadow = cast; }

      // riding, one chair is exactly where you are; otherwise the line just runs
      const riding = S.liftU >= 0, own = riding ? S.liftU * LIFT.length : -1;
      if (riding) {
        const r = LIFT.rope(S.liftU), ex = r.x + LIFT_SIDE.x * EYE_OFF, ey = r.y - 2.3, ez = r.z + LIFT_SIDE.z * EYE_OFF;
        if (S.kit) seat.wear(S.kit);
        view.position.set(ex, ey, ez);
      }
      view.visible = riding;
      const phase = riding ? own % GAP : (time * ROPE_SPEED) % GAP;
      near.n = far.n = 0;
      for (let k = 0; k < CHAIRS; k++) {
        const p = (phase + k * GAP) % LOOP;
        if (riding && Math.abs(p - own) < 0.05) continue;
        ropeSpot(p, P);
        const d2 = (P.x - c.x) ** 2 + (P.y - 1.6 - c.y) ** 2 + (P.z - c.z) ** 2;
        q.setFromEuler(e.set(Math.sin(time * 0.9 + k * 1.7) * 0.018, P.yaw, Math.sin(time * 1.1 + k * 2.4) * 0.012, "YXZ"));
        m4.compose(v.set(P.x, P.y, P.z), q, ONE);
        const b = d2 < D0 && near.n < near.cap ? near : far;
        m4.toArray(b.arr, b.n++ * 16);
      }
      near.flush(); far.flush();
    }
  };
  return part;
}

// ---------- the village, the summit and everything along the runs ----------
// The list in places.js says what stands where. Each part of the mountain becomes a few meshes, one for each material,
// and from far off the bigger parts are drawn from their plain models with the small things left out.
const FAR_AT = { top: 240, base: 300, road: 380 };
const FAR_KEEP = new Set(["pension_A", "pension_B", "hotel_block", "barn_silo", "torii", "utility_pole", "car_snowed", "truck_snowed", "info_board"]);
// where each thing gives off light, in its own metres, and how strongly
const LAMP_AT = {
  lamp_post: [1.108, 3.352, -0.066, 13], stone_lantern: [-0.022, 1.242, 0.33, 2.4], lodge: [-1.74, 1.87, 5.2, 10], screen_hut: [1.98, 2.163, 1.5, 8],
  hatch: [0, 1.7, 2.6, 7], vending: [0, 1.4, 1.3, 4], cabin_A: [1.05, 1.5, 3.6, 5], cabin_B: [0, 3.0, 3.5, 4], pension_A: [-2.3, 2.4, 5.4, 6], pension_B: [-0.2, 2.4, 6.9, 6]
};

export function village(ctx) {
  const group = new THREE.Group(); group.name = "village"; ctx.scene.add(group);
  const zones = [], lamps = ctx.lamps || (ctx.lamps = []), UP = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), q = new THREE.Quaternion(), n3 = [0, 1, 0];
  let swing = null, dots = null, open = -1, screen = null;

  function build(root) {
    const plain = (name) => root.getObjectByName(name + "_LOD1");
    const node = (name) => { const o = root.getObjectByName(name) || root.getObjectByName(name + "_LOD0"); if (!o) throw new Error("village.glb has no " + name); return o; };
    const floor = (p) => ctx.groundAt(p.x, p.z) - p.sink;
    const stand = (p, c) => {
      const m = new THREE.Matrix4().makeTranslation(p.x - c.x, floor(p) - c.y, p.z - c.z);
      if (p.tilt) { ctx.groundNormal(p.x, p.z, n3); m.multiply(new THREE.Matrix4().makeRotationFromQuaternion(q.setFromUnitVectors(UP, v.set(n3[0], n3[1], n3[2])))); }
      return m.multiply(new THREE.Matrix4().makeRotationY(p.yaw));
    };
    // The models stand on flat drifts. On a slope the drift follows the snow and everything above knee height stays plumb.
    const drape = (p, c) => {
      if (p.tilt) return null;
      const base = floor(p) - c.y, here = ctx.groundAt(p.x, p.z);
      return (x, y, z) => { const h = y - base; return h > 1.1 ? 0 : (ctx.groundAt(c.x + x, c.z + z) - here) * (1 - smooth(0.25, 1.1, h)); };
    };

    // the list, a part of the mountain at a time
    const by = new Map();
    for (const p of PROPS) { if (!by.has(p.zone)) by.set(p.zone, []); by.get(p.zone).push(p); }
    let count = 0;
    for (const [zone, list] of by) {
      const c = { x: 0, y: 0, z: 0 };
      for (const p of list) { c.x += p.x / list.length; c.z += p.z / list.length; }
      c.y = ctx.groundAt(c.x, c.z);
      const g = new THREE.Group(); g.name = zone; g.position.set(c.x, c.y, c.z); group.add(g);
      const near = bake(list.map((p) => ({ node: node(p.model), at: stand(p, c), drape: drape(p, c) })));
      g.add(near);
      let far = null;
      if (FAR_AT[zone]) {
        far = bake(list.filter((p) => plain(p.model) || FAR_KEEP.has(p.model)).map((p) => ({ node: plain(p.model) || node(p.model), at: stand(p, c), drape: drape(p, c) })), { shadow: false });
        far.visible = false; g.add(far);
      }
      zones.push({ c, near, far, at2: (FAR_AT[zone] || 0) ** 2 });
      for (const p of list) {
        const L = LAMP_AT[p.model];
        if (L) { const w = from(p, L[0], L[2]); lamps.push({ x: w.x, y: floor(p) + L[1], z: w.z, power: L[3], d: 0 }); }
      }
      count += list.length;
    }

    // the gate: its bar swings and its lamps change, so it is its own thing
    const gp = { x: GATE.x, z: GATE.z, yaw: GATE.a, sink: 0.1 }, bar = node("gate_bar");
    const gc = Math.cos(gp.yaw), gs = Math.sin(gp.yaw), gy = ctx.groundAt(gp.x, gp.z);
    const gate = bake([{
      node: node("gate"), skip: (o) => o === bar,
      drape: (x, y, z) => y > 1.1 ? 0 : (ctx.groundAt(gp.x + x * gc + z * gs, gp.z - x * gs + z * gc) - gy) * (1 - smooth(0.25, 1.1, y))
    }]);
    gate.position.set(gp.x, floor(gp), gp.z); gate.rotation.y = gp.yaw; gate.name = "gate";
    swing = bake([{ node: bar }]); swing.position.copy(bar.position); gate.add(swing);
    const disc = new THREE.CircleGeometry(0.05, 14);
    dots = [1.312, 1.182].map((y) => {
      const d = new THREE.Mesh(disc, new THREE.MeshBasicMaterial({ color: 0x000000 }));
      d.position.set(1.3, y, -0.274); d.rotation.y = Math.PI; gate.add(d);
      return d;
    });
    group.add(gate);

    // the wording, on the blank faces the pack leaves for it
    const words = FACES.gate(); words.position.set(0, 2.985, -0.228); words.rotation.y = Math.PI; gate.add(words);
    const prop = (key) => PROPS.find((p) => p.key === key), info = prop("board"), hut = prop("hut"), top = prop("sign-top"), fin = prop("sign-finish");
    group.add(fix(FACES.info(), info, floor(info), [0, 1.67, -0.06], [0, -1]));
    screen = fix(FACES.screen(), hut, floor(hut), [0, 1.9, 0.975], [0, 1]); group.add(screen);
    // the arrow boards, as the model has them: where the board is, the way it looks, how far it leans
    const LEFT = [[0.36, 2.035, -0.075], [0.122, -0.993], -0.042], RIGHT = [[-0.405, 1.65, -0.07], [-0.139, -0.99], -0.032], AHEAD = [[-0.04, 2.585, -0.12], [0, -1], 0];
    group.add(fix(FACES.arrow("Gate", SIGNS_JA.gate), top, floor(top), ...LEFT));
    group.add(fix(FACES.arrow("Park", SIGNS_JA.park), top, floor(top), ...RIGHT));
    group.add(fix(FACES.ahead("Groomed", SIGNS_JA.groomed), top, floor(top), ...AHEAD));
    group.add(fix(FACES.arrow("Lift", SIGNS_JA.lift), fin, floor(fin), ...RIGHT));

    // the boundary rope: a post every eight metres, and the rope tied to the gate where it meets it
    const posts = [], lines = [];
    for (const length of ROPE) {
      const pts = [];
      for (let i = 0; i < length.length; i++) {
        const p = length[i], tie = { x: p.x, y: ctx.groundAt(p.x, p.z) + (p.post ? 1.28 : 1.22), z: p.z };
        if (p.post) posts.push({ x: p.x, z: p.z, yaw: 0.4 * i, sink: 0.1 });
        if (i) hang(pts[pts.length - 1], tie, 0.09, 3, pts); else pts.push(tie);
      }
      lines.push(pts);
    }
    const c0 = { x: posts[0].x, y: ctx.groundAt(posts[0].x, posts[0].z), z: posts[0].z }, rp = node("rope_post");
    const stakes = bake(posts.map((p) => ({ node: rp, at: stand(p, c0), drape: drape(p, c0) })));
    stakes.position.set(c0.x, c0.y, c0.z); stakes.name = "rope posts"; group.add(stakes);
    const rope = ribbon(lines, c0, { color: 0xb3162b, thick: 0.014, px: 0.75, roughness: 0.8, metalness: 0 });
    rope.name = "rope"; group.add(rope);

    // the wires along the road
    const TIES = [[-0.88, 8.775, 0.17], [-0.3, 8.775, 0.17], [0.88, 8.775, 0.17], [-0.76, 7.945, 0.17], [0.76, 7.945, 0.17]], wires = [];
    for (const t of TIES) {
      const pts = [];
      for (let i = 0; i < POLES.length; i++) {
        const p = POLES[i], w = from(p, t[0], t[2]), tie = { x: w.x, y: floor(p) + t[1], z: w.z };
        if (i) hang(pts[pts.length - 1], tie, 0.85, 8, pts); else pts.push(tie);
      }
      wires.push(pts);
    }
    if (POLES.length > 1) { const w = ribbon(wires, { x: POLES[0].x, y: floor(POLES[0]), z: POLES[0].z }, { thick: 0.012, px: 0.55 }); w.name = "wires"; group.add(w); }

    part.stats = { things: count, posts: posts.length, lamps: lamps.length };
  }

  const part = {
    name: "village", stats: null,
    ready: new GLTFLoader().loadAsync(url("village.glb")).then((gltf) => build(gltf.scene)),
    update(S, E, camera, time, dt) {
      if (!swing) return;
      const c = camera.position;
      for (const z of zones) if (z.far) { const close = (c.x - z.c.x) ** 2 + (c.z - z.c.z) ** 2 < z.at2; z.near.visible = close; z.far.visible = !close; }

      // the gate: red and barred until you have earned it, and on the last ride of the day
      const want = S.gate === "open" ? 1 : 0;
      open = open < 0 || !(dt > 0) ? want : open + (want - open) * (1 - Math.exp(-dt * 2.5));
      swing.rotation.y = -open * 1.42;
      dots[0].material.color.setRGB(want ? 0.16 : 3.4, want ? 0.01 : 0.22, want ? 0.02 : 0.3);
      dots[1].material.color.setRGB(want ? 0.25 : 0.01, want ? 2.6 : 0.1, want ? 1.3 : 0.05);
      if (screen) screen.material.emissiveIntensity = screen.material.userData.lit * lerp(0.5, 1, clamp(E.lamp || 0, 0, 1));

      // the lamps nearest to you are the ones that light the snow
      for (const l of lamps) l.d = (l.x - c.x) ** 2 + (l.y - c.y) ** 2 + (l.z - c.z) ** 2;
      lamps.sort((a, b) => a.d - b.d);
      ctx.atmos.setLamps(lamps);
    }
  };
  return part;
}
