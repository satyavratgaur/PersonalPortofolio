import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { EXPERIENCE } from './layout';
import { distanceToSegment, walkerHead } from './occlusion';

// Where I worked or studied, and when: a samurai banner (nobori) behind each
// rock group. A tall, narrow cloth hangs from a dark pole and its crossbar,
// printed on both faces, and moves in the wind. Emblems are drawn here, not
// the official artwork. Walking up to the rocks opens the card on the page.

const CLOTH = { width: 1.05, height: 3.1, bottom: 1.05 };
const POLE_X = -CLOTH.width / 2 - 0.07;
const CLOSE = 4.6; // metres from the camera
const TOP = CLOTH.bottom + CLOTH.height;
const SERIF = 'Georgia, "Times New Roman", serif';

// a lion's head: a spiky mane, round face, ears, eyes, nose and muzzle
const drawLion = (ctx) => {
  const mane = '#5a3a12';
  const ellipse = (x, y, rx, ry, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  ctx.fillStyle = mane;
  ctx.beginPath();
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const r = i % 2 ? 84 : 112;
    ctx.lineTo(Math.sin(a) * r, -Math.cos(a) * r * 1.05 + 4);
  }
  ctx.closePath();
  ctx.fill();
  [-40, 40].forEach((x) => ellipse(x, -46, 16, 16, '#f0cf78'));
  ellipse(0, 6, 60, 66, '#f0cf78');
  [-22, 22].forEach((x) => ellipse(x, -10, 7, 9, mane));
  ellipse(0, 34, 30, 22, '#f8e3a8');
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
  ctx.quadraticCurveTo(-10, 50, -20, 42);
  ctx.moveTo(0, 40);
  ctx.quadraticCurveTo(10, 50, 20, 42);
  ctx.stroke();
};

// a pitchfork: a handle, a crossbar and three pointed tines
const drawPitchfork = (ctx, color) => {
  ctx.strokeStyle = ctx.fillStyle = color;
  ctx.lineWidth = 15;
  ctx.beginPath();
  ctx.moveTo(0, 105);
  ctx.lineTo(0, -70);
  ctx.moveTo(-62, -66);
  ctx.lineTo(-62, 6);
  ctx.lineTo(62, 6);
  ctx.lineTo(62, -66);
  ctx.stroke();
  [-62, 0, 62].forEach((x) => {
    const y = x ? -62 : -68;
    ctx.beginPath();
    ctx.moveTo(x - 19, y);
    ctx.lineTo(x + 19, y);
    ctx.lineTo(x, y - 44);
    ctx.closePath();
    ctx.fill();
  });
};

const EMBLEMS = { lion: drawLion, pitchfork: drawPitchfork };

// The print: emblem, the initials running down the cloth, then the full name
// and the years.
const clothCanvas = (g) => {
  const w = 384;
  const h = Math.round((w * CLOTH.height) / CLOTH.width);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  const { cloth, ink } = g.colors;
  ctx.fillStyle = cloth;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = ink;
  ctx.fillRect(0, 0, w, 26);
  ctx.fillRect(0, h - 26, w, 26);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let top = 60;
  if (g.emblem) {
    ctx.save();
    ctx.translate(w / 2, 180);
    EMBLEMS[g.emblem](ctx, ink);
    ctx.restore();
    top = 312;
  }
  const bottom = h - 250;
  const letters = [...g.initials];
  const row = (bottom - top) / letters.length;
  const size = Math.min(300, row * 1.18);
  ctx.fillStyle = ink;
  ctx.font = `900 ${size}px ${SERIF}`;
  letters.forEach((letter, i) => ctx.fillText(letter, w / 2, top + row * (i + 0.5), w - 50));

  ctx.fillRect(w / 2 - 60, h - 232, 120, 5);
  ctx.font = `bold 40px ${SERIF}`;
  g.short.forEach((line, i) => ctx.fillText(line, w / 2, h - 190 + i * 46, w - 36));
  ctx.font = `italic bold 42px ${SERIF}`;
  ctx.fillText(g.years, w / 2, h - 72, w - 36);
  return c;
};

const texturesFor = (g) => {
  const canvas = clothCanvas(g);
  const make = (mirrored) => {
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    if (mirrored) {
      // seen from behind, the print is flipped back so it still reads
      t.wrapS = THREE.RepeatWrapping;
      t.repeat.x = -1;
    }
    return t;
  };
  return [make(false), make(true)];
};

function Banner({ g, onSelect }) {
  const cloth = useMemo(() => {
    const geometry = new THREE.PlaneGeometry(CLOTH.width, CLOTH.height, 8, 18);
    geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geometry.attributes.position.count * 3).fill(1), 3));
    // the wind moves it out of its resting box
    geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), CLOTH.height * 0.6);
    const textures = texturesFor(g);
    const materials = textures.map(
      (map, i) =>
        new THREE.MeshBasicMaterial({
          map,
          vertexColors: true,
          toneMapped: false,
          transparent: true,
          side: i ? THREE.BackSide : THREE.FrontSide,
        })
    );
    const wood = new THREE.MeshStandardMaterial({ color: '#2a1d16', roughness: 0.7, transparent: true });
    const gold = new THREE.MeshStandardMaterial({ color: '#d9ab4a', roughness: 0.35, metalness: 0.4, transparent: true });
    const center = new THREE.Vector3(g.banner.x, CLOTH.bottom + CLOTH.height / 2, g.banner.z);
    return { geometry, textures, materials, wood, gold, center };
  }, [g]);
  useEffect(() => () => [cloth.geometry, ...cloth.textures, ...cloth.materials, cloth.wood, cloth.gold].forEach((x) => x.dispose()), [cloth]);
  const phase = g.x * 0.7 + g.z;
  const opacity = useRef(1);

  useFrame(({ clock, camera }, delta) => {
    const t = clock.elapsedTime;
    const pos = cloth.geometry.attributes.position;
    const color = cloth.geometry.attributes.color;
    for (let i = 0; i < pos.count; i++) {
      // held along the pole and the crossbar, loose at the far bottom corner
      const across = pos.getX(i) / CLOTH.width + 0.5;
      const down = 0.5 - pos.getY(i) / CLOTH.height;
      const loose = across * (0.25 + 0.75 * down);
      const wave = across * 4.2 + down * 3.4 - t * 2.1 + phase;
      pos.setZ(i, (Math.sin(wave) * 0.12 + Math.sin(t * 0.6 + phase) * 0.06) * loose);
      const shade = 0.93 + Math.cos(wave) * 0.07 * Math.min(1, loose * 2.5);
      color.setXYZ(i, shade, shade, shade);
    }
    pos.needsUpdate = true;
    color.needsUpdate = true;

    // see-through while it hangs between the camera and the walker, or so close
    // to the camera that it would fill the view
    const blocks =
      camera.position.distanceTo(cloth.center) < CLOSE || distanceToSegment(cloth.center, camera.position, walkerHead) < 1.2;
    opacity.current += ((blocks ? 0.12 : 1) - opacity.current) * Math.min(1, delta * 7);
    [...cloth.materials, cloth.wood, cloth.gold].forEach((m) => {
      m.opacity = opacity.current;
      m.depthWrite = opacity.current > 0.95;
    });
  });

  return (
    <group
      position={[g.banner.x, 0, g.banner.z]}
      rotation={[0, g.banner.facing, 0]}
      onPointerDown={(e) => {
        e.stopPropagation();
        onSelect(g);
      }}
      onPointerOver={() => (document.body.style.cursor = 'pointer')}
      onPointerOut={() => (document.body.style.cursor = 'auto')}
    >
      {/* pole with a gold tip, and the crossbar the cloth hangs from */}
      <mesh position={[POLE_X, (TOP + 0.2) / 2, 0]} material={cloth.wood}>
        <cylinderGeometry args={[0.035, 0.045, TOP + 0.2, 8]} />
      </mesh>
      <mesh position={[POLE_X, TOP + 0.26, 0]} material={cloth.gold}>
        <sphereGeometry args={[0.075, 10, 8]} />
      </mesh>
      <mesh position={[0, TOP + 0.03, 0]} rotation={[0, 0, Math.PI / 2]} material={cloth.wood}>
        <cylinderGeometry args={[0.025, 0.025, CLOTH.width + 0.2, 6]} />
      </mesh>
      {cloth.materials.map((material, i) => (
        <mesh key={i} position={[0, CLOTH.bottom + CLOTH.height / 2, 0]} geometry={cloth.geometry} material={material} />
      ))}
    </group>
  );
}

export default function ExperienceBanners({ onSelect }) {
  return EXPERIENCE.map((g) => <Banner key={g.id} g={g} onSelect={onSelect} />);
}
