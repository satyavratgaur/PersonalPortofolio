import * as THREE from 'three';

// The walker's state is shared through a module-level reference so scenery
// can fade itself when it stands between the camera and the walker.
export const walkerHead = new THREE.Vector3();

const ab = new THREE.Vector3();
const ap = new THREE.Vector3();

// Shortest distance from point p to the segment a-b.
export const distanceToSegment = (p, a, b) => {
  ab.subVectors(b, a);
  ap.subVectors(p, a);
  const t = THREE.MathUtils.clamp(ap.dot(ab) / ab.lengthSq(), 0, 1);
  return ap.sub(ab.multiplyScalar(t)).length();
};

// Adds a per-instance opacity attribute to a standard material, so single
// instances of an InstancedMesh can fade out.
export const withInstanceOpacity = (material) => {
  material.transparent = true;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float instanceOpacity;\nvarying float vInstanceOpacity;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvInstanceOpacity = instanceOpacity;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vInstanceOpacity;')
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a *= vInstanceOpacity;');
  };
  return material;
};
