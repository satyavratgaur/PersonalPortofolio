import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { BOOTH_WIDTH } from './layout';
import { distanceToSegment, walkerHead } from './occlusion';
import { lanternColor } from './daylight';
import { thumbFor } from './thumbs';

// One wide booth for all the university projects: a long board under the
// front of the roof with each project's picture, numbered as in the page's
// list, so pressing its number opens it.

const WOOD = '#6b3a24';
const WOOD_DARK = '#3b2418';
const PAPER = '#f4ead8';
const BOARD = { width: 4.5, height: 1.5 };

const wrap = (ctx, text, max) => {
  const lines = [''];
  text.split(' ').forEach((word) => {
    const last = lines.length - 1;
    const next = lines[last] ? `${lines[last]} ${word}` : word;
    if (ctx.measureText(next).width > max && lines[last]) lines.push(word);
    else lines[last] = next;
  });
  return lines;
};

const drawBoard = (booth) => {
  const c = document.createElement('canvas');
  c.width = 1536;
  c.height = 512;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  ctx.fillStyle = WOOD_DARK;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = '#8a5a3a';
  ctx.lineWidth = 12;
  ctx.strokeRect(6, 6, c.width - 12, c.height - 12);
  ctx.textAlign = 'center';
  ctx.fillStyle = PAPER;
  ctx.font = 'bold 84px Georgia, "Times New Roman", serif';
  ctx.fillText(booth.title, c.width / 2, 104);

  const gap = 22;
  const w = (c.width - 80 - gap * (booth.projects.length - 1)) / booth.projects.length;
  const h = 200;
  const y = 144;
  booth.projects.forEach((project, i) => {
    const x = 40 + i * (w + gap);
    ctx.fillStyle = PAPER;
    ctx.fillRect(x, y, w, h);
    ctx.font = 'bold 32px Georgia, "Times New Roman", serif';
    wrap(ctx, project.short, w)
      .slice(0, 3)
      .forEach((line, k) => ctx.fillText(line, x + w / 2, y + h + 44 + k * 36, w));
    const number = () => {
      ctx.fillStyle = '#ffb85c';
      ctx.beginPath();
      ctx.arc(x + 30, y + 30, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2a1d16';
      ctx.font = 'bold 30px Arial, sans-serif';
      ctx.fillText(i + 1, x + 30, y + 41);
    };
    number();
    // the picture arrives a moment later, filling its frame
    const img = new Image();
    img.onload = () => {
      const pad = 6;
      const fw = w - pad * 2;
      const fh = h - pad * 2;
      const s = Math.max(fw / img.width, fh / img.height);
      ctx.drawImage(img, (img.width - fw / s) / 2, 0, fw / s, fh / s, x + pad, y + pad, fw, fh);
      number();
      tex.needsUpdate = true;
    };
    img.src = thumbFor(project.image);
  });
  return tex;
};

export default function ProjectsBooth({ stall, near, onSelect }) {
  const texture = useMemo(() => drawBoard(stall), [stall]);
  useEffect(() => () => texture.dispose(), [texture]);
  const roof = useRef();
  const trim = useRef();
  const lanterns = useRef([]);
  const board = useRef();
  // the roof is wide: watch it at three points along its length
  const roofPoints = useMemo(
    () =>
      [-1.4, 0, 1.4].map(
        (k) => new THREE.Vector3(stall.x + Math.cos(stall.facing) * k, 2.6, stall.z - Math.sin(stall.facing) * k)
      ),
    [stall]
  );

  useFrame(({ camera }, delta) => {
    const k = Math.min(1, delta * 6);
    const on = near.current === stall.id;
    if (roof.current) {
      const m = roof.current.material;
      const blocks = roofPoints.some((p) => distanceToSegment(p, camera.position, walkerHead) < 1.8);
      m.opacity += ((blocks ? 0.2 : 1) - m.opacity) * Math.min(1, delta * 7);
      m.depthWrite = m.opacity > 0.95;
    }
    if (trim.current) {
      const m = trim.current.material;
      m.emissiveIntensity += ((on ? 0.9 : 0) - m.emissiveIntensity) * k;
    }
    if (board.current) board.current.position.y += ((on ? 1.42 : 1.3) - board.current.position.y) * k;
    lanterns.current.forEach((l) => {
      if (!l) return;
      l.material.opacity += ((on ? 1 : 0.55) - l.material.opacity) * k;
      lanternColor(l.material.color);
    });
  });

  const half = BOOTH_WIDTH / 2;
  return (
    <group
      position={[stall.x, 0, stall.z]}
      rotation={[0, stall.facing, 0]}
      onPointerDown={(e) => {
        e.stopPropagation();
        onSelect(stall);
      }}
      onPointerOver={() => (document.body.style.cursor = 'pointer')}
      onPointerOut={() => (document.body.style.cursor = 'auto')}
    >
      <mesh position={[0, 0.12, 0]}>
        <boxGeometry args={[BOOTH_WIDTH, 0.24, 2.4]} />
        <meshStandardMaterial color={WOOD_DARK} roughness={0.9} />
      </mesh>
      {[-half + 0.2, half - 0.2].flatMap((x) =>
        [-1, 1].map((z) => (
          <mesh key={`${x}${z}`} position={[x, 1.25, z]}>
            <cylinderGeometry args={[0.08, 0.09, 2.1, 6]} />
            <meshStandardMaterial color={WOOD} roughness={0.8} />
          </mesh>
        ))
      )}
      <mesh ref={trim} position={[0, 2.3, 1.0]}>
        <boxGeometry args={[BOOTH_WIDTH - 0.1, 0.14, 0.14]} />
        <meshStandardMaterial color={WOOD} emissive="#ffb85c" emissiveIntensity={0} roughness={0.7} />
      </mesh>
      {/* the same pitched roof as the stalls, stretched along the booth */}
      <group position={[0, 2.75, 0]} scale={[BOOTH_WIDTH / 2.8, 0.55, 1]}>
        <mesh ref={roof} rotation={[0, Math.PI / 4, 0]}>
          <coneGeometry args={[2.35, 1.6, 4]} />
          <meshStandardMaterial color="#2f3a3a" roughness={0.8} flatShading transparent />
        </mesh>
      </group>
      {[-half + 0.45, half - 0.45].map((x, i) => (
        <mesh key={x} ref={(el) => (lanterns.current[i] = el)} position={[x, 1.98, 0.9]}>
          <sphereGeometry args={[0.16, 10, 8]} />
          <meshBasicMaterial color="#ffb85c" transparent opacity={0.55} toneMapped={false} />
        </mesh>
      ))}
      {[-1.9, 0, 1.9].map((x) => (
        <mesh key={x} position={[x, 0.7, 1.4]}>
          <boxGeometry args={[0.07, 1.4, 0.07]} />
          <meshStandardMaterial color={WOOD_DARK} roughness={0.9} />
        </mesh>
      ))}
      <group ref={board} position={[0, 1.3, 1.46]}>
        <mesh position={[0, 0, -0.03]}>
          <boxGeometry args={[BOARD.width + 0.08, BOARD.height + 0.08, 0.05]} />
          <meshStandardMaterial color={WOOD_DARK} roughness={0.9} />
        </mesh>
        <mesh>
          <planeGeometry args={[BOARD.width, BOARD.height]} />
          <meshBasicMaterial map={texture} toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}
