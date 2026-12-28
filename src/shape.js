// A tiny modelling kit: every object in the game is grown from these few moves.
import * as THREE from 'three';
import { TAU } from './math.js';

const v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), q = new THREE.Vector3();
export const hue = hex => new THREE.Color(hex).toArray();

// tint = [r, g, b, k]. k above 0 is lying snow, below 0 is a light.
export class Shape {
  constructor() { this.position = []; this.normal = []; this.tint = []; this.index = []; }
  get size() { return this.position.length / 3; }
  point(x, y, z, nx, ny, nz, tint) {
    const n = Math.hypot(nx, ny, nz) || 1;
    this.position.push(x, y, z);
    this.normal.push(nx / n, ny / n, nz / n);
    this.tint.push(tint[0], tint[1], tint[2], tint[3] ?? 0);
    return this.size - 1;
  }
  face(...ids) { this.index.push(...ids); }
  // Rings of points joined into a skin. ring(i, s) returns [x,y,z,nx,ny,nz,tint].
  skin(rings, sides, ring, closed = true) {
    const from = this.size, wide = closed ? sides : sides + 1;
    for (let i = 0; i < rings; i++) for (let s = 0; s < wide; s++) this.point(...ring(i, s));
    for (let i = 0; i < rings - 1; i++) for (let s = 0; s < sides; s++) {
      const p = from + i * wide + s, q = from + i * wide + (s + 1) % wide;
      this.face(p, q, p + wide, q, q + wide, p + wide);
    }
    return this;
  }
  tube(points, radii, sides, tint) {
    const frames = points.map((p, i) => {
      const next = points[Math.min(i + 1, points.length - 1)], prev = points[Math.max(i - 1, 0)];
      a.set(next[0] - prev[0], next[1] - prev[1], next[2] - prev[2]).normalize();
      b.set(Math.abs(a.y) > .9 ? 1 : 0, Math.abs(a.y) > .9 ? 0 : 1, 0).cross(a).normalize();
      c.crossVectors(a, b);
      return [b.toArray(), c.toArray()];
    });
    return this.skin(points.length, sides, (i, s) => {
      const t = s / sides * TAU, u = Math.cos(t), w = Math.sin(t), [e, f] = frames[i], p = points[i], r = radii[i];
      const nx = e[0] * u + f[0] * w, ny = e[1] * u + f[1] * w, nz = e[2] * u + f[2] * w;
      return [p[0] + nx * r, p[1] + ny * r, p[2] + nz * r, nx, ny, nz, typeof tint === 'function' ? tint(i, s) : tint];
    });
  }
  ball(x, y, z, rx, ry, rz, sides, rings, tint) {
    return this.skin(rings + 1, sides, (i, s) => {
      const p = Math.PI * i / rings, t = -s / sides * TAU, r = Math.sin(p), nx = Math.cos(t) * r, ny = -Math.cos(p), nz = Math.sin(t) * r;
      return [x + nx * rx, y + ny * ry, z + nz * rz, nx / rx, ny / ry, nz / rz, typeof tint === 'function' ? tint(nx, ny, nz) : tint];
    });
  }
  // Flat-sided polygon with its own normal, wound anticlockwise seen from outside.
  poly(points, tint) {
    a.fromArray(points[0]); b.fromArray(points[1]).sub(a); c.fromArray(points[2]).sub(a);
    v.crossVectors(b, c).normalize();
    const ids = points.map(p => this.point(p[0], p[1], p[2], v.x, v.y, v.z, tint));
    for (let i = 1; i < ids.length - 1; i++) this.face(ids[0], ids[i], ids[i + 1]);
    return this;
  }
  box(x0, y0, z0, x1, y1, z1, tint, top = tint) {
    const p = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
    this.poly([p[4], p[5], p[6], p[7]], tint).poly([p[1], p[0], p[3], p[2]], tint);
    this.poly([p[0], p[4], p[7], p[3]], tint).poly([p[5], p[1], p[2], p[6]], tint);
    return this.poly([p[7], p[6], p[2], p[3]], top);
  }
  add(shape, matrix) {
    const from = this.size, n = new THREE.Matrix3().getNormalMatrix(matrix);
    for (let i = 0; i < shape.size; i++) {
      q.fromArray(shape.position, i * 3).applyMatrix4(matrix);
      v.fromArray(shape.normal, i * 3).applyMatrix3(n);
      this.point(q.x, q.y, q.z, v.x, v.y, v.z, shape.tint.slice(i * 4, i * 4 + 4));
    }
    for (const i of shape.index) this.index.push(i + from);
    return this;
  }
  geometry(instanced = false) {
    const g = instanced ? new THREE.InstancedBufferGeometry() : new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3));
    g.setAttribute('tint', new THREE.Float32BufferAttribute(this.tint, 4));
    g.setIndex(this.index);
    return g;
  }
}

export const place = (x = 0, y = 0, z = 0, yaw = 0, scale = 1) => new THREE.Matrix4()
  .makeRotationY(yaw).scale(v.setScalar(scale)).setPosition(x, y, z);
