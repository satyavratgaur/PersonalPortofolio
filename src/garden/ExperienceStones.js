import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { EXPERIENCE } from './layout';

// Where I worked or studied, and when, at each rock group. My two employers
// float a balloon over their rocks that rises as you come near, carrying the
// company's signboard; the two universities have a carved stone tablet.
// Walking up to either opens its card on the page.

const BALLOON_SHOWS_WITHIN = 6.5; // metres from the rocks

const balloonSign = (g) => {
  const c = document.createElement('canvas');
  c.width = 640;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = g.colors.board;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = g.colors.ink;
  ctx.lineWidth = 8;
  ctx.strokeRect(12, 12, c.width - 24, c.height - 24);
  ctx.textAlign = 'center';
  ctx.fillStyle = g.colors.ink;
  ctx.font = 'bold 64px Georgia, "Times New Roman", serif';
  ctx.fillText(g.short[0], c.width / 2, 100);
  ctx.font = 'bold 50px Georgia, "Times New Roman", serif';
  ctx.fillText(g.short[1], c.width / 2, 160);
  ctx.font = 'italic 34px Georgia, "Times New Roman", serif';
  ctx.fillText(g.years, c.width / 2, 216);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
};

// The balloon rises out of the rocks and grows as you approach, bobs and
// sways while you're near, turns its sign to face you, and sinks back down
// when you walk on.
function Balloon({ g, state, onSelect }) {
  const lift = useRef();
  const sway = useRef();
  const string = useRef();
  const shown = useRef(0);
  const texture = useMemo(() => balloonSign(g), [g]);
  useEffect(() => () => texture.dispose(), [texture]);
  const top = 1.1; // just above the tallest rock

  useFrame(({ clock, camera }, delta) => {
    const w = state.current.position;
    const near = Math.hypot(w.x - g.x, w.z - g.z) < BALLOON_SHOWS_WITHIN;
    shown.current += ((near ? 1 : 0) - shown.current) * Math.min(1, delta * (near ? 2.2 : 3));
    const k = shown.current;
    const t = clock.elapsedTime;
    if (lift.current) {
      lift.current.visible = k > 0.01;
      // a little overshoot as it pops up
      const pop = k < 1 ? 1 - (1 - k) ** 3 * (1 - 2.2 * k) : 1;
      lift.current.scale.setScalar(Math.max(0.001, pop));
      lift.current.position.y = top + k * 1.3 + Math.sin(t * 1.3) * 0.08 * k;
      lift.current.rotation.y = Math.atan2(camera.position.x - g.x, camera.position.z - g.z);
    }
    if (sway.current) {
      sway.current.rotation.z = Math.sin(t * 0.9) * 0.06;
      sway.current.rotation.x = Math.sin(t * 0.7 + 1) * 0.04;
    }
    if (string.current && lift.current) {
      // the string runs from the rocks up to the bottom of the sign
      const length = Math.max(0.01, lift.current.position.y - top + 0.1);
      string.current.scale.y = length;
      string.current.position.y = top - 0.1 + length / 2;
      string.current.visible = k > 0.05;
    }
  });

  return (
    <group
      position={[g.x, 0, g.z]}
      onPointerDown={(e) => {
        e.stopPropagation();
        onSelect(g);
      }}
      onPointerOver={() => (document.body.style.cursor = 'pointer')}
      onPointerOut={() => (document.body.style.cursor = 'auto')}
    >
      <mesh ref={string}>
        <cylinderGeometry args={[0.008, 0.008, 1, 4]} />
        <meshBasicMaterial color="#efe6d6" />
      </mesh>
      <group ref={lift}>
        <group ref={sway}>
          {/* the signboard hangs from the balloon on two cords */}
          <mesh position={[0, 0.36, -0.02]}>
            <boxGeometry args={[1.5, 0.62, 0.04]} />
            <meshStandardMaterial color={g.colors.ink} roughness={0.7} />
          </mesh>
          {[1, -1].map((side) => (
            <mesh key={side} position={[0, 0.36, side * 0.001]} rotation={[0, side > 0 ? 0 : Math.PI, 0]}>
              <planeGeometry args={[1.44, 0.576]} />
              <meshBasicMaterial map={texture} toneMapped={false} />
            </mesh>
          ))}
          {[-0.6, 0.6].map((x) => (
            <mesh key={x} position={[x * 0.55, 0.92, 0]} rotation={[0, 0, x > 0 ? 0.55 : -0.55]}>
              <cylinderGeometry args={[0.006, 0.006, 0.62, 4]} />
              <meshBasicMaterial color="#efe6d6" />
            </mesh>
          ))}
          {/* the balloon, a little taller than wide, with its knot */}
          <mesh position={[0, 1.22, 0]}>
            <coneGeometry args={[0.07, 0.1, 8]} />
            <meshStandardMaterial color={g.colors.balloon} roughness={0.4} />
          </mesh>
          <mesh position={[0, 1.86, 0]} scale={[1, 1.18, 1]}>
            <sphereGeometry args={[0.58, 24, 18]} />
            <meshStandardMaterial color={g.colors.balloon} roughness={0.28} metalness={0.05} emissive={g.colors.balloon} emissiveIntensity={0.12} />
          </mesh>
          {/* a highlight, so it reads as shiny rubber */}
          <mesh position={[-0.2, 2.1, 0.42]} scale={[0.12, 0.2, 0.05]}>
            <sphereGeometry args={[1, 10, 8]} />
            <meshBasicMaterial color="#ffffff" transparent opacity={0.55} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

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

export default function ExperienceStones({ state, onSelect }) {
  return EXPERIENCE.map((g) =>
    g.marker === 'balloon' ? (
      <Balloon key={g.id} g={g} state={state} onSelect={onSelect} />
    ) : (
      <Tablet key={g.id} g={g} onSelect={onSelect} />
    )
  );
}
