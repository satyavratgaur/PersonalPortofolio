import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { POND, onBridge } from './layout';
import { mix } from './daylight';

// Koi in the pond. Each wanders slowly from point to point, keeps off the
// rim and out of the others' way, and drifts over to you when you stand at the
// water's edge or on the bridge. Flat shapes just over the water's surface,
// a little see-through, so they read as swimming below it.

const Y = 0.03;
const LENGTH = 0.95;
const WIDTH = LENGTH / 2;
const ROOM = POND.r - 0.65; // how far from the middle they swim
const NOTICE = 1.7; // metres from the rim

// body colour and patches: [along (0 nose, 1 tail), across, size]
const KOI = [
  { body: '#fbf4ea', patch: '#f0642a', spots: [[0.2, 0, 24], [0.45, 6, 30], [0.66, -5, 18]] },
  { body: '#f58a2e', patch: '#fbf4ea', spots: [[0.3, 10, 14]] },
  { body: '#fbf4ea', patch: '#2b2b30', spots: [[0.28, -12, 18], [0.52, 10, 22], [0.7, -4, 12]] },
  { body: '#f2b632', patch: '#f7d067', spots: [[0.4, 0, 20]] },
  { body: '#f0642a', patch: '#2b2b30', spots: [[0.24, 10, 14], [0.5, -10, 20]] },
  { body: '#fbf4ea', patch: '#e2502a', spots: [[0.17, 0, 20]] },
  { body: '#34343c', patch: '#f58a2e', spots: [[0.3, 0, 22], [0.58, 8, 20]] },
  { body: '#f58a2e', patch: '#fbf4ea', spots: [[0.22, -8, 14], [0.55, 0, 24]] },
];

// The fish from above, nose at the left.
const koiTexture = ({ body, patch, spots }) => {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.translate(0, 64);
  // fins and tail, paler and thinner than the body
  ctx.fillStyle = body;
  ctx.globalAlpha = 0.65;
  [1, -1].forEach((side) => {
    ctx.beginPath();
    ctx.moveTo(78, side * 20);
    ctx.quadraticCurveTo(96, side * 58, 128, side * 50);
    ctx.quadraticCurveTo(116, side * 30, 104, side * 18);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(186, 0);
    ctx.quadraticCurveTo(222, side * 12, 252, side * 40);
    ctx.quadraticCurveTo(240, side * 8, 216, 0);
    ctx.fill();
  });
  ctx.globalAlpha = 1;
  const outline = new Path2D('M8 0 C14 -24 60 -32 100 -26 C140 -20 180 -8 206 0 C180 8 140 20 100 26 C60 32 14 24 8 0 Z');
  ctx.fill(outline);
  ctx.save();
  ctx.clip(outline);
  ctx.fillStyle = patch;
  spots.forEach(([along, across, size]) => {
    ctx.beginPath();
    ctx.ellipse(8 + along * 198, across, size, size * 0.8, along * 3, 0, Math.PI * 2);
    ctx.fill();
  });
  // a soft line down the back
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.14)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(60, 0);
  ctx.lineTo(196, 0);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#1d1a1a';
  [-13, 13].forEach((y) => {
    ctx.beginPath();
    ctx.arc(30, y, 3.4, 0, Math.PI * 2);
    ctx.fill();
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
};

const turnToward = (from, to, most) => {
  const diff = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + THREE.MathUtils.clamp(diff, -most, most);
};

export default function Koi({ state }) {
  const meshes = useRef([]);
  const fish = useMemo(
    () =>
      KOI.map((look, i) => {
        const a = (i / KOI.length) * Math.PI * 2;
        const r = 1.6 + (i % 3) * 0.9;
        const geometry = new THREE.PlaneGeometry(LENGTH, WIDTH, 12, 1);
        geometry.rotateX(-Math.PI / 2); // lie flat; the nose points to -x
        const map = koiTexture(look);
        return {
          geometry,
          rest: geometry.attributes.position.array.slice(),
          map,
          material: new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 0.6 }),
          x: Math.sin(a) * r,
          z: Math.cos(a) * r,
          heading: a + Math.PI / 2, // direction of travel, as atan2(x, z)
          speed: 0.35,
          phase: i * 1.7,
          size: 0.85 + (i % 4) * 0.12,
          goal: null,
        };
      }),
    []
  );
  useEffect(() => () => fish.forEach((f) => [f.geometry, f.map, f.material].forEach((x) => x.dispose())), [fish]);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const w = state.current.position;
    const out = Math.hypot(w.x - POND.x, w.z - POND.z);
    const bridge = onBridge(w.x, w.z);
    const visitor = bridge || out < POND.r + NOTICE;

    fish.forEach((f, i) => {
      if (visitor) {
        // each has its own place in a loose group near you; from the bridge
        // they gather in the open water either side, not hidden under it
        const spread = ((i % 4) - 1.5) * 0.75;
        const row = Math.floor(i / 4);
        if (bridge) {
          const x = THREE.MathUtils.clamp(w.x, -2.6, 2.6);
          f.goal = { x: x + spread, z: (i % 2 ? 1 : -1) * (1.45 + row * 0.7) };
        } else {
          const a = Math.atan2(w.x - POND.x, w.z - POND.z);
          const r = ROOM - 0.1 - row * 0.75;
          f.goal = { x: Math.sin(a + spread / r) * r, z: Math.cos(a + spread / r) * r };
        }
      } else if (!f.goal || f.gathered || Math.hypot(f.goal.x - f.x, f.goal.z - f.z) < 0.4) {
        const a = Math.random() * Math.PI * 2;
        const r = Math.sqrt(Math.random()) * ROOM;
        f.goal = { x: Math.sin(a) * r, z: Math.cos(a) * r };
      }
      f.gathered = visitor;

      let dx = f.goal.x - f.x;
      let dz = f.goal.z - f.z;
      const left = Math.hypot(dx, dz);
      // keep a body's width from the others
      fish.forEach((other) => {
        if (other === f) return;
        const ox = f.x - other.x;
        const oz = f.z - other.z;
        const d = Math.hypot(ox, oz) || 0.01;
        if (d < 0.7) {
          dx += (ox / d) * (0.7 - d) * 3;
          dz += (oz / d) * (0.7 - d) * 3;
        }
      });
      const wander = Math.sin(performance.now() / 1400 + f.phase) * 0.3;
      f.heading = turnToward(f.heading, Math.atan2(dx, dz) + wander, delta * 1.5);
      // arrived near you: hover, nosing about, rather than circle at speed
      const cruise = visitor ? THREE.MathUtils.clamp(left * 0.6, 0.1, 0.9) : 0.32 + (i % 3) * 0.08;
      f.speed += (cruise - f.speed) * Math.min(1, delta * 1.5);
      f.x += Math.sin(f.heading) * f.speed * delta;
      f.z += Math.cos(f.heading) * f.speed * delta;
      const r = Math.hypot(f.x, f.z);
      if (r > ROOM) {
        f.x *= ROOM / r;
        f.z *= ROOM / r;
      }

      // swim: a wave running down the body, widest at the tail
      f.phase += delta * (3 + f.speed * 7);
      const pos = f.geometry.attributes.position;
      for (let v = 0; v < pos.count; v++) {
        const along = f.rest[v * 3] / LENGTH + 0.5;
        pos.array[v * 3 + 2] = f.rest[v * 3 + 2] + Math.sin(f.phase - along * 4) * 0.075 * along * along;
      }
      pos.needsUpdate = true;
      f.material.opacity = mix(0.92, 0.8);

      const mesh = meshes.current[i];
      if (mesh) {
        mesh.position.set(POND.x + f.x, Y + i * 0.0008, POND.z + f.z);
        mesh.rotation.y = f.heading + Math.PI / 2;
      }
    });
    state.current.koi = fish;
  });

  return fish.map((f, i) => (
    <mesh
      key={i}
      ref={(el) => (meshes.current[i] = el)}
      geometry={f.geometry}
      material={f.material}
      scale={f.size}
      frustumCulled={false}
    />
  ));
}
