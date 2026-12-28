// The rider is a jointed model. A second skeleton-free copy shares its geometry,
// but has its own carve pose and a single translucent material.
import * as THREE from "three";

export function ghostRider(scene, body, clip) {
  const group = new THREE.Group(), twin = body.clone();
  const ink = new THREE.MeshBasicMaterial({ color: 0x1496d4, transparent: true, depthWrite: false });
  twin.traverse(o => {
    if (!o.isMesh) return;
    o.material = ink;
    o.castShadow = o.receiveShadow = false;
  });
  group.name = "Personal ghost";
  group.add(twin);
  // Keep a small diamond above the head, visible against both snow and trees.
  const flag = new THREE.Group();
  const rim = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.64), new THREE.MeshBasicMaterial({ color: 0x0d1e31 }));
  const centre = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), new THREE.MeshBasicMaterial({ color: 0x5cc8f2 }));
  centre.position.z = 0.01;
  flag.add(rim, centre);
  scene.add(group, flag);
  const mixer = new THREE.AnimationMixer(twin);
  const pose = mixer.clipAction(clip);
  pose.play(); pose.paused = true;
  return (ghost, skier) => {
    group.visible = flag.visible = false;
    if (!ghost || !skier?.show) return;
    const dz = ghost.z - skier.z, distance = Math.hypot(ghost.x - skier.x, dz);
    if (dz < -2 || distance < 0.6 || distance > 75) return;
    group.visible = true;
    flag.visible = distance > 2.5;
    flag.position.set(ghost.x, ghost.y + 2.9 + distance * 0.035, ghost.z);
    flag.rotation.set(0, Math.PI, Math.PI / 4);
    flag.scale.setScalar(1 + distance * 0.023);
    // Let the two lines coincide without painting over the player.
    ink.opacity = 0.52 * Math.min(1, (distance - 0.6) / 2, (75 - distance) / 15, (dz + 2) / 2);
    group.position.set(ghost.x, ghost.y, ghost.z);
    group.rotation.set(ghost.pitch, ghost.a, 0, "YXZ");
    pose.time = Math.max(0.02, Math.min(1.98, 1 + ghost.lean));
    mixer.update(0);
  };
}
