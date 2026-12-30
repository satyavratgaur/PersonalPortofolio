import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { EXPERIENCE } from './layout';

// A carved stone tablet in front of each rock group: where I worked or
// studied, and when. Walking up to one opens its card on the page.

const tabletTexture = (g) => {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 300;
  const ctx = c.getContext('2d');
  // weathered stone
  const grad = ctx.createLinearGradient(0, 0, 0, c.height);
  grad.addColorStop(0, '#a8a39a');
  grad.addColorStop(1, '#8c867d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = 'rgba(60, 52, 44, 0.45)';
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, c.width - 28, c.height - 28);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(60, 50, 40, 0.75)';
  ctx.font = '700 24px Muli, Arial, sans-serif';
  ctx.fillText(g.kind.toUpperCase(), c.width / 2, 62);
  // carved letters: a light edge under dark text
  const carve = (text, y, font) => {
    ctx.font = font;
    ctx.fillStyle = 'rgba(255, 250, 240, 0.35)';
    ctx.fillText(text, c.width / 2, y + 2);
    ctx.fillStyle = '#2f2721';
    ctx.fillText(text, c.width / 2, y);
  };
  carve(g.short[0], 132, 'bold 52px Georgia, "Times New Roman", serif');
  carve(g.short[1], 188, 'bold 44px Georgia, "Times New Roman", serif');
  carve(g.years, 250, 'italic 34px Georgia, "Times New Roman", serif');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
};

function Tablet({ g, onSelect }) {
  const texture = useMemo(() => tabletTexture(g), [g]);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <group
      position={[g.tablet.x, 0, g.tablet.z]}
      rotation={[0, g.tablet.facing, 0]}
      scale={1.4}
      onPointerDown={(e) => {
        e.stopPropagation();
        onSelect(g);
      }}
      onPointerOver={() => (document.body.style.cursor = 'pointer')}
      onPointerOut={() => (document.body.style.cursor = 'auto')}
    >
      {/* low plinth, then the slab leaning back a little */}
      <mesh position={[0, 0.08, 0]}>
        <boxGeometry args={[1.25, 0.16, 0.42]} />
        <meshStandardMaterial color="#7d776f" roughness={0.95} flatShading />
      </mesh>
      <group position={[0, 0.16, 0]} rotation={[-0.12, 0, 0]}>
        <mesh position={[0, 0.39, 0]}>
          <boxGeometry args={[1.1, 0.78, 0.14]} />
          <meshStandardMaterial color="#8f8a82" roughness={0.95} flatShading />
        </mesh>
        <mesh position={[0, 0.39, 0.071]}>
          <planeGeometry args={[1.04, 0.72]} />
          <meshStandardMaterial map={texture} roughness={0.9} />
        </mesh>
      </group>
    </group>
  );
}

export default function ExperienceStones({ onSelect }) {
  return EXPERIENCE.map((g) => <Tablet key={g.id} g={g} onSelect={onSelect} />);
}
