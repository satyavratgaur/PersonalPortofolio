import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { EXPERIENCE } from './layout';

// Where I worked or studied, and when, at each rock group: a balloon that
// rises over the rocks as you come near, carrying the place's signboard, and
// on some an emblem (drawn here, not the official artwork). Walking up opens
// its card on the page.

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

// Initials painted on a balloon, in heavy serif capitals; `edge` outlines them.
const INITIALS = {
  asu: { text: 'ASU', size: 104, color: '#ffc627', edge: '#3d0a1a' },
  sps: { text: 'SPS', size: 112, color: '#ffffff' },
  ti: { text: 'TI', size: 150, color: '#d0202a' },
};

// Emblems painted on the balloon's front.
const emblemTexture = (kind) => {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  ctx.translate(128, 128);
  if (kind === 'lion') {
    // a lion's head: a spiky mane, round face, ears, eyes, nose and muzzle
    const mane = '#5a3a12';
    ctx.fillStyle = mane;
    ctx.beginPath();
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const r = i % 2 ? 84 : 112;
      ctx.lineTo(Math.sin(a) * r, -Math.cos(a) * r * 1.05 + 4);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f0cf78';
    [[-40, -46], [40, -46]].forEach(([x, y]) => {
      ctx.beginPath();
      ctx.arc(x, y, 16, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.beginPath();
    ctx.ellipse(0, 6, 60, 66, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = mane;
    [[-22, -10], [22, -10]].forEach(([x, y]) => {
      ctx.beginPath();
      ctx.ellipse(x, y, 7, 9, 0, 0, Math.PI * 2);
      ctx.fill();
    });
    // muzzle
    ctx.fillStyle = '#f8e3a8';
    ctx.beginPath();
    ctx.ellipse(0, 34, 30, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = mane;
    ctx.beginPath();
    ctx.moveTo(-12, 16);
    ctx.lineTo(12, 16);
    ctx.lineTo(0, 30);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = mane;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 30);
    ctx.lineTo(0, 40);
    ctx.moveTo(0, 40);
    ctx.quadraticCurveTo(-10, 50, -20, 42);
    ctx.moveTo(0, 40);
    ctx.quadraticCurveTo(10, 50, 20, 42);
    ctx.stroke();
  } else if (INITIALS[kind]) {
    const { text, size, color, edge } = INITIALS[kind];
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${size}px Georgia, "Times New Roman", serif`;
    if (edge) {
      ctx.lineJoin = 'round';
      ctx.lineWidth = 12;
      ctx.strokeStyle = edge;
      ctx.strokeText(text, 0, 10);
    }
    ctx.fillStyle = color;
    ctx.fillText(text, 0, 10);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
};

// A gold pitchfork standing on top of the balloon: a handle, a crossbar and
// three pointed tines, the middle one tallest.
function Pitchfork({ y }) {
  const gold = useMemo(() => new THREE.MeshStandardMaterial({ color: '#ffc627', roughness: 0.35, metalness: 0.4 }), []);
  useEffect(() => () => gold.dispose(), [gold]);
  return (
    <group position={[0, y, 0]}>
      <mesh position={[0, 0.16, 0]} material={gold}>
        <cylinderGeometry args={[0.025, 0.025, 0.32, 6]} />
      </mesh>
      <mesh position={[0, 0.32, 0]} rotation={[0, 0, Math.PI / 2]} material={gold}>
        <cylinderGeometry args={[0.025, 0.025, 0.34, 6]} />
      </mesh>
      {[-0.16, 0, 0.16].map((x) => {
        const h = x === 0 ? 0.3 : 0.22;
        return (
          <group key={x} position={[x, 0.32, 0]}>
            <mesh position={[0, h / 2, 0]} material={gold}>
              <cylinderGeometry args={[0.022, 0.022, h, 6]} />
            </mesh>
            <mesh position={[0, h + 0.05, 0]} material={gold}>
              <coneGeometry args={[0.045, 0.1, 6]} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

// The balloon rises out of the rocks and grows as you approach, bobs and
// sways while you're near, turns its sign to face you, and sinks back down
// when you walk on.
function Balloon({ g, state, onSelect }) {
  const lift = useRef();
  const sway = useRef();
  const string = useRef();
  const shown = useRef(0);
  const texture = useMemo(() => balloonSign(g), [g]);
  const emblem = useMemo(() => (g.emblem ? emblemTexture(g.emblem) : null), [g]);
  useEffect(() => () => [texture, emblem].forEach((t) => t && t.dispose()), [texture, emblem]);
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
      lift.current.position.y = top + k * 0.7 + Math.sin(t * 1.3) * 0.08 * k;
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
            <meshStandardMaterial color={g.colors.balloon} roughness={0.28} metalness={0.05} emissive={g.colors.balloon} emissiveIntensity={g.colors.glow || 0.12} />
          </mesh>
          {emblem && (
            <mesh position={[0, 1.86, 0.6]}>
              <planeGeometry args={[0.72, 0.72]} />
              <meshBasicMaterial map={emblem} transparent depthWrite={false} toneMapped={false} />
            </mesh>
          )}
          {g.topper === 'pitchfork' && <Pitchfork y={1.86 + 0.58 * 1.18 - 0.03} />}
          {/* a highlight, so it reads as shiny rubber */}
          <mesh position={[-0.3, 2.18, 0.36]} scale={[0.1, 0.17, 0.05]}>
            <sphereGeometry args={[1, 10, 8]} />
            <meshBasicMaterial color="#ffffff" transparent opacity={0.55} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

export default function ExperienceStones({ state, onSelect }) {
  return EXPERIENCE.map((g) => <Balloon key={g.id} g={g} state={state} onSelect={onSelect} />);
}
