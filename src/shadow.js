// Two shadow maps: a wide one for the forest, redrawn only every few metres,
// and a small crisp one for the skier.
import * as THREE from 'three';
import { SUN, light } from './light.js';

const BIAS = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1);

function map(size, width, depth) {
  const target = new THREE.WebGLRenderTarget(size, size, { depthBuffer: true, generateMipmaps: false });
  target.depthTexture = new THREE.DepthTexture(size, size, THREE.UnsignedIntType);
  target.depthTexture.compareFunction = THREE.LessEqualCompare;
  target.depthTexture.minFilter = target.depthTexture.magFilter = THREE.LinearFilter;
  const camera = new THREE.OrthographicCamera(-width / 2, width / 2, width / 2, -width / 2, 0, depth);
  camera.up.set(0, 1, 0);
  const right = new THREE.Vector3(), up = new THREE.Vector3(), snap = width / size;
  return {
    target, camera,
    render(renderer, scene, centre, matrix) {
      camera.position.copy(centre).addScaledVector(SUN, depth / 2);
      camera.lookAt(centre);
      camera.updateMatrixWorld();
      // Move in whole texels so shadow edges never shimmer.
      right.setFromMatrixColumn(camera.matrixWorld, 0); up.setFromMatrixColumn(camera.matrixWorld, 1);
      const x = camera.position.dot(right), y = camera.position.dot(up);
      camera.position.addScaledVector(right, Math.round(x / snap) * snap - x).addScaledVector(up, Math.round(y / snap) * snap - y);
      camera.updateMatrixWorld();
      matrix.copy(BIAS).multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse);
      const before = renderer.getRenderTarget();
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setRenderTarget(before);
    }
  };
}

export function shadows(renderer, forest, forestScene, figureScene) {
  const wide = map(2048, 176, 420), small = map(512, 9, 40), at = new THREE.Vector3(), last = new THREE.Vector3(1e9, 0, 0);
  light.uShadow.value = wide.target.depthTexture;
  light.uFigure.value = small.target.depthTexture;
  return {
    update(skier, forward, force) {
      at.copy(skier).addScaledVector(forward, 44);
      if (force || at.distanceTo(last) > 9) {
        last.copy(at);
        forest.castFrom(at.x, at.z, 128);
        wide.render(renderer, forestScene, at, light.uShadowAt.value);
      }
      at.copy(skier);
      at.y += .8;
      small.render(renderer, figureScene, at, light.uFigureAt.value);
    }
  };
}
