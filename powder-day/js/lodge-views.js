import * as THREE from "three";
import { LODGE, from } from "./places.js";

// A view through a rectangular opening. Move the camera with the eye, keeping
// its frustum on the four corners. The near plane clips the exterior shell.
export function opening(renderer, parent, other, width, height, pixels, origin, destination) {
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial());
  plane.position.set(origin.x, origin.y, origin.z);
  plane.rotation.y = origin.yaw;
  plane.visible = false;
  parent.add(plane);
  const eye = new THREE.Vector3(), previous = new THREE.Vector3(Infinity,0,0);
  const camera = new THREE.PerspectiveCamera();
  camera.rotation.y = destination.yaw;
  const frame = new THREE.Frustum(), clip = new THREE.Matrix4(), bounds = new THREE.Box3();
  let target, lastHour;
  return (viewer, hour, active) => {
    plane.visible = active;
    if (!active) return;
    plane.updateWorldMatrix(true, false);
    frame.setFromProjectionMatrix(clip.multiplyMatrices(viewer.projectionMatrix, viewer.matrixWorldInverse));
    if (!frame.intersectsBox(bounds.setFromObject(plane))) return;
    plane.worldToLocal(eye.copy(viewer.position));
    if (eye.z < .05 || (previous.distanceToSquared(eye) < .0004 && Math.abs(hour - lastHour) < .02)) return;
    if (!target) {
      target = new THREE.WebGLRenderTarget(pixels, Math.round(pixels * height / width), { type: THREE.HalfFloatType });
      plane.material.map = target.texture;
      plane.material.needsUpdate = true;
    }
    previous.copy(eye);
    lastHour = hour;
    const p = from(destination, eye.x, eye.z);
    camera.position.set(p.x, destination.y + eye.y, p.z);
    camera.projectionMatrix.makePerspective(-width/2-eye.x, width/2-eye.x, height/2-eye.y, -height/2-eye.y, eye.z, 26000);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    const before = renderer.getRenderTarget(), shadows = renderer.shadowMap.autoUpdate;
    try {
      renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(target);
      renderer.render(other, camera);
    } finally {
      renderer.setRenderTarget(before);
      renderer.shadowMap.autoUpdate = shadows;
    }
  };
}

export function lodgeViews(renderer, scene, room, lite, groundAt) {
  const exterior = (x,y,z,yaw) => {
    const p = from(LODGE, x,z);
    return { ...p, y: groundAt(p.x,p.z) + y, yaw: LODGE.yaw + yaw };
  };
  const sill = opening(renderer, room, scene, 3.55, 1.72, lite ? 512 : 1024,
    {x:4.215,y:1.855,z:-.2,yaw:-Math.PI/2}, exterior(8.55,1.855,-.2,-Math.PI/2));
  const outside = opening(renderer, room, scene, 1.17, 2.4, lite ? 256 : 512,
    {x:-1.6,y:1.2,z:4.85,yaw:Math.PI}, exterior(-2.6,1.2,4.68,Math.PI));
  const inside = opening(renderer, scene, room, 1, 2.02, lite ? 256 : 512,
    exterior(-2.6,1.01,4.68,0), {x:-1.6,y:1.01,z:4.51,yaw:0});
  return (camera, hour, w) => {
    // Withdraw the reverse view before drawing its destination.
    if (w?.indoor) {
      inside(camera,hour,false);
      sill(camera,hour,true);
      outside(camera,hour,!!w.open);
    } else {
      outside(camera,hour,false);
      inside(camera,hour,!!w?.open);
    }
  };
}
