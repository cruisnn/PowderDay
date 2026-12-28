// Small scenery shares one draw per group of rigid parts, including the colours.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { hook } from "./atmos.js";

export function add(parent, object, x = 0, y = 0, z = 0, name = "") {
  object.position.set(x, y, z);
  object.name = name;
  parent.add(object);
  return object;
}
export const group = (parent, ...args) => add(parent, new T.Group(), ...args);
export const mesh = (parent, geo, mat, ...args) => add(parent, new T.Mesh(geo, mat), ...args);
export const bright = (color, power = 1) => new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(power) });
const solid = hook(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.76 }));
const paint = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
const cube = new T.BoxGeometry(), ball = new T.SphereGeometry(1, 12, 8);
const cylinder = new T.CylinderGeometry(1, 1, 1, 12);
export function batch(parent, name, unlit = false) {
  const parts = [];
  function shape(source, color, x, y, z, w, h, d, rz = 0, ry = 0, rx = 0) {
    const geo = source.clone();
    geo.scale(w, h, d).rotateZ(rz).rotateX(rx).rotateY(ry).translate(x, y, z);
    const c = new T.Color(color), rgb = new Float32Array(geo.attributes.position.count * 3);
    for (let i = 0; i < rgb.length; i += 3) c.toArray(rgb, i);
    geo.setAttribute("color", new T.BufferAttribute(rgb, 3));
    parts.push(geo);
  }
  return {
    shape,
    box: (...args) => shape(cube, ...args),
    oval: (...args) => shape(ball, ...args),
    post: (color, x, y, z, r, h, ...rot) => shape(cylinder, color, x, y, z, r, h, r, ...rot),
    finish() {
      const object = mesh(parent, mergeGeometries(parts), unlit ? paint : solid, 0, 0, 0, name);
      object.castShadow = object.receiveShadow = !unlit;
      parts.length = 0;
      return object;
    }
  };
}

export function texture(width, height, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  draw(canvas.getContext("2d"), width, height);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

export function sign(parent, text, bg, w, h, x, y, z, yaw = 0) {
  const map = texture(768, 160, (c, W, H) => {
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    c.strokeStyle = "#ffedbf"; c.lineWidth = 4; c.strokeRect(9, 9, W - 18, H - 18);
    c.fillStyle = "#fff8e7"; c.textAlign = "center"; c.textBaseline = "middle";
    c.font = "900 110px sans-serif";
    c.fillText(text, W / 2, H * 0.53, W - 62);
  });
  const board = mesh(parent, new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map }), x, y, z, text);
  board.rotation.y = yaw;
  return board;
}
