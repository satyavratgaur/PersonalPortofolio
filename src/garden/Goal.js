import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { GOAL } from './layout';

// A small soccer goal: white posts and crossbar, a frame at the back, and a
// see-through net. Kick the ball in for a celebration.

const netTexture = () => {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 3;
  for (let i = 0; i <= 128; i += 16) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 128);
    ctx.moveTo(0, i);
    ctx.lineTo(128, i);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
};

export default function Goal() {
  const { width: w, depth: d, height: h } = GOAL;
  const net = useMemo(netTexture, []);
  const frame = useMemo(() => new THREE.MeshStandardMaterial({ color: '#f4f1ea', roughness: 0.5 }), []);
  useEffect(() => () => [net, frame].forEach((x) => x.dispose()), [net, frame]);
  const tiled = (sx, sy) => {
    const t = net.clone();
    t.repeat.set(sx * 3, sy * 3);
    t.needsUpdate = true;
    return t;
  };
  const back = useMemo(() => tiled(w, h * 0.8), []); // eslint-disable-line react-hooks/exhaustive-deps
  const side = useMemo(() => tiled(d, h), []); // eslint-disable-line react-hooks/exhaustive-deps
  const top = useMemo(() => tiled(w, d), []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => [back, side, top].forEach((t) => t.dispose()), [back, side, top]);

  const bar = (key, pos, len, axis) => (
    <mesh key={key} position={pos} rotation={axis === 'x' ? [0, 0, Math.PI / 2] : axis === 'z' ? [Math.PI / 2, 0, 0] : [0, 0, 0]} material={frame}>
      <cylinderGeometry args={[0.05, 0.05, len, 8]} />
    </mesh>
  );
  // the back of the net slopes down from the crossbar to the ground frame
  const slope = Math.hypot(d, h * 0.2);
  return (
    <group position={[GOAL.x, 0, GOAL.z]} rotation={[0, GOAL.facing, 0]}>
      {bar('l', [-w / 2, h / 2, 0], h)}
      {bar('r', [w / 2, h / 2, 0], h)}
      {bar('cross', [0, h, 0], w + 0.1, 'x')}
      {bar('bl', [-w / 2, h * 0.4, -d], h * 0.8)}
      {bar('br', [w / 2, h * 0.4, -d], h * 0.8)}
      {bar('bt', [0, h * 0.8, -d], w, 'x')}
      {bar('gb', [0, 0.03, -d], w, 'x')}
      {bar('gl', [-w / 2, 0.03, -d / 2], d, 'z')}
      {bar('gr', [w / 2, 0.03, -d / 2], d, 'z')}
      <mesh position={[0, h * 0.4, -d]}>
        <planeGeometry args={[w, h * 0.8]} />
        <meshBasicMaterial map={back} transparent side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[(s * w) / 2, h / 2, -d / 2]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[d, h]} />
          <meshBasicMaterial map={side} transparent side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
      ))}
      <mesh position={[0, h * 0.9, -d / 2]} rotation={[-Math.PI / 2 + Math.atan2(h * 0.2, d), 0, 0]}>
        <planeGeometry args={[w, slope]} />
        <meshBasicMaterial map={top} transparent side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
    </group>
  );
}
