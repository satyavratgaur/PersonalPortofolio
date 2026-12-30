import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { SOCIALS_BOARD } from './layout';
import { distanceToSegment, walkerHead } from './occlusion';
import { DISPLAY } from './fonts';

// An ema board, the wooden plaque board found at shrines, with one plaque per
// social profile: a band in the network's colour with its name, and the
// handle below. Walking up makes the plaques sway and shows the links.

const WOOD = '#6b3a24';
const WOOD_DARK = '#3b2418';
const PLAQUE = '#e9d5b0';

const PLAQUE_W = 0.3;
const PLAQUE_H = 0.36;

// Ema plaques are a rectangle with a pointed top.
const plaqueShape = () => {
  const s = new THREE.Shape();
  const w = PLAQUE_W / 2;
  const h = PLAQUE_H / 2;
  s.moveTo(-w, -h);
  s.lineTo(w, -h);
  s.lineTo(w, h * 0.55);
  s.lineTo(0, h);
  s.lineTo(-w, h * 0.55);
  s.closePath();
  return s;
};

const drawPlaque = (profile) => {
  const w = 200;
  const h = 240;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = PLAQUE;
  ctx.fillRect(0, 0, w, h);
  // the network's colour as a band across the middle
  ctx.fillStyle = profile.color;
  ctx.fillRect(0, 96, w, 58);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  let size = 30;
  ctx.font = `bold ${size}px Arial, sans-serif`;
  while (ctx.measureText(profile.name).width > w - 20 && size > 16) {
    size -= 2;
    ctx.font = `bold ${size}px Arial, sans-serif`;
  }
  ctx.fillText(profile.name, w / 2, 125 + size / 3);
  ctx.fillStyle = WOOD_DARK;
  size = 24;
  ctx.font = `italic ${size}px Georgia, serif`;
  while (ctx.measureText(profile.handle).width > w - 16 && size > 14) {
    size -= 2;
    ctx.font = `italic ${size}px Georgia, serif`;
  }
  ctx.fillText(profile.handle, w / 2, 196);
  // the cord hole
  ctx.fillStyle = '#8a6a48';
  ctx.beginPath();
  ctx.arc(w / 2, 46, 7, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
};

const drawHeader = () => {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const ctx = c.getContext('2d');
  ctx.fillStyle = WOOD_DARK;
  ctx.fillRect(0, 0, 512, 96);
  ctx.fillStyle = '#f4ead8';
  ctx.font = `42px ${DISPLAY}`;
  ctx.textAlign = 'center';
  ctx.fillText('Find me online', 256, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
};

function Plaque({ profile, x, near, index }) {
  const ref = useRef();
  const texture = useMemo(() => drawPlaque(profile), [profile]);
  const geometry = useMemo(() => {
    const g = new THREE.ShapeGeometry(plaqueShape());
    // map the canvas over the shape's bounding box
    const uv = g.attributes.uv;
    const pos = g.attributes.position;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, pos.getX(i) / PLAQUE_W + 0.5, pos.getY(i) / PLAQUE_H + 0.5);
    }
    return g;
  }, []);
  useEffect(
    () => () => {
      texture.dispose();
      geometry.dispose();
    },
    [texture, geometry]
  );

  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.elapsedTime;
    // a gentle sway, livelier when the walker is close
    const amp = near.current === SOCIALS_BOARD.id ? 0.12 : 0.03;
    ref.current.rotation.z = Math.sin(t * 2.2 + index * 1.3) * amp;
  });

  return (
    // hangs from its cord at the rail
    <group ref={ref} position={[x, 1.38, 0.04]}>
      <mesh position={[0, -0.05, 0]}>
        <boxGeometry args={[0.008, 0.1, 0.008]} />
        <meshBasicMaterial color="#c43c2c" />
      </mesh>
      <mesh geometry={geometry} position={[0, -0.1 - PLAQUE_H / 2, 0]}>
        <meshStandardMaterial map={texture} roughness={0.85} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

export default function SocialsBoard({ near, onSelect }) {
  const header = useMemo(drawHeader, []);
  useEffect(() => () => header.dispose(), [header]);

  // Fade the whole board when it stands between the camera and the walker.
  const group = useRef();
  const opacity = useRef(1);
  const center = useMemo(() => new THREE.Vector3(SOCIALS_BOARD.x, 1.3, SOCIALS_BOARD.z), []);
  useFrame(({ camera }, delta) => {
    const blocks = distanceToSegment(center, camera.position, walkerHead) < 1.2;
    const want = blocks ? 0.2 : 1;
    if (Math.abs(want - opacity.current) < 0.005 || !group.current) return;
    opacity.current += (want - opacity.current) * Math.min(1, delta * 7);
    group.current.traverse((obj) => {
      if (!obj.material) return;
      obj.material.transparent = true;
      obj.material.opacity = opacity.current;
      obj.material.depthWrite = opacity.current > 0.95;
    });
  });
  const { profiles } = SOCIALS_BOARD;
  const spacing = 0.36;
  const width = profiles.length * spacing + 0.2;

  const handleClick = (e) => {
    e.stopPropagation();
    onSelect();
  };

  return (
    <group
      ref={group}
      position={[SOCIALS_BOARD.x, 0, SOCIALS_BOARD.z]}
      rotation={[0, SOCIALS_BOARD.facing, 0]}
      scale={SOCIALS_BOARD.scale}
      onPointerDown={handleClick}
      onPointerOver={() => (document.body.style.cursor = 'pointer')}
      onPointerOut={() => (document.body.style.cursor = 'auto')}
    >
      {/* posts */}
      {[-width / 2, width / 2].map((x) => (
        <mesh key={x} position={[x, 0.95, 0]}>
          <boxGeometry args={[0.09, 1.9, 0.09]} />
          <meshStandardMaterial color={WOOD} roughness={0.85} />
        </mesh>
      ))}
      {/* back panel the plaques hang in front of */}
      <mesh position={[0, 1.12, -0.03]}>
        <boxGeometry args={[width, 0.62, 0.04]} />
        <meshStandardMaterial color={WOOD_DARK} roughness={0.9} />
      </mesh>
      {/* hanging rail */}
      <mesh position={[0, 1.38, 0.03]}>
        <boxGeometry args={[width, 0.035, 0.035]} />
        <meshStandardMaterial color={WOOD} roughness={0.8} />
      </mesh>
      {/* header board */}
      <mesh position={[0, 1.62, 0.0]}>
        <planeGeometry args={[width * 0.8, width * 0.8 * (96 / 512)]} />
        <meshBasicMaterial map={header} toneMapped={false} />
      </mesh>
      {/* small gabled roof */}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[0, 1.98, side * 0.14]} rotation={[side * 0.5, 0, 0]}>
          <boxGeometry args={[width + 0.3, 0.04, 0.34]} />
          <meshStandardMaterial color="#2f3a3a" roughness={0.8} />
        </mesh>
      ))}
      {profiles.map((profile, i) => (
        <Plaque
          key={profile.icon}
          profile={profile}
          index={i}
          near={near}
          x={(i - (profiles.length - 1) / 2) * spacing}
        />
      ))}
    </group>
  );
}
