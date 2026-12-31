import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { TWIN } from '../layout';
import { distanceToSegment, walkerHead } from '../occlusion';
import { DISPLAY } from '../fonts';

// "Meet my digital twin": a hexagonal pavilion facing the zen lawn across
// the bridge, with a slowly turning, glowing core on a stone plinth. Standing at its open
// front opens the chat on the page.

const STONE = '#8f8a82';
const POST = '#3b2418';
const ROOF = '#2a2450';
const CORE = '#7fdcff';
const CORE_DEEP = '#790ECB';

const signTexture = () => {
  const c = document.createElement('canvas');
  c.width = 640;
  c.height = 200;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1d1838';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = '#7fdcff';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, c.width - 12, c.height - 12);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9fe6ff';
  ctx.font = '600 24px Arial, sans-serif';
  ctx.fillText('COME SAY HELLO', c.width / 2, 58);
  ctx.fillStyle = '#f4ead8';
  ctx.font = `46px ${DISPLAY}`;
  ctx.fillText("Satya's Digital Twin", c.width / 2, 132);
  ctx.fillStyle = '#c9bfe8';
  ctx.font = 'italic 24px Georgia, "Times New Roman", serif';
  ctx.fillText('Ask it anything about my work', c.width / 2, 172);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
};

export default function TwinPavilion({ near, onSelect }) {
  const core = useRef();
  const coreMaterial = useRef();
  const ring = useRef();
  const roof = useRef();
  const texture = useMemo(signTexture, []);
  useEffect(() => () => texture.dispose(), [texture]);
  const roofCenter = useMemo(() => new THREE.Vector3(TWIN.x, 3.4, TWIN.z), []);

  useFrame(({ clock, camera }, delta) => {
    const t = clock.elapsedTime;
    const on = near.current === TWIN.id;
    if (core.current) {
      core.current.rotation.y = t * 0.4;
      core.current.rotation.x = Math.sin(t * 0.3) * 0.3;
      core.current.position.y = 1.62 + Math.sin(t * 1.2) * 0.06;
    }
    if (coreMaterial.current) {
      // breathes slowly; brighter while you're at the front, talking
      const want = (on ? 1.6 : 0.9) + Math.sin(t * 2) * 0.2;
      coreMaterial.current.emissiveIntensity += (want - coreMaterial.current.emissiveIntensity) * Math.min(1, delta * 4);
    }
    if (ring.current) {
      ring.current.rotation.z = t * 0.6;
      ring.current.position.y = core.current ? core.current.position.y : 1.62;
    }
    if (roof.current) {
      const m = roof.current.material;
      const blocks = distanceToSegment(roofCenter, camera.position, walkerHead) < 2.2;
      m.opacity += ((blocks ? 0.2 : 1) - m.opacity) * Math.min(1, delta * 7);
      m.depthWrite = m.opacity > 0.95;
    }
  });

  const handle = (e) => {
    e.stopPropagation();
    onSelect();
  };

  // six posts, with a flat side (the open front) facing the loop
  const posts = Array.from({ length: 6 }, (_, i) => {
    const a = Math.PI / 6 + (i * Math.PI) / 3;
    return [Math.sin(a) * TWIN.r, Math.cos(a) * TWIN.r];
  });
  const front = TWIN.r * Math.cos(Math.PI / 6);

  return (
    <group
      position={[TWIN.x, 0, TWIN.z]}
      rotation={[0, TWIN.facing, 0]}
      onPointerDown={handle}
      onPointerOver={() => (document.body.style.cursor = 'pointer')}
      onPointerOut={() => (document.body.style.cursor = 'auto')}
    >
      {/* hexagonal stone platform */}
      <mesh position={[0, 0.1, 0]} rotation={[0, Math.PI / 6, 0]}>
        <cylinderGeometry args={[TWIN.r + 0.35, TWIN.r + 0.45, 0.2, 6]} />
        <meshStandardMaterial color={STONE} roughness={0.95} flatShading />
      </mesh>
      {posts.map(([x, z]) => (
        <mesh key={`${x}${z}`} position={[x, 1.55, z]}>
          <cylinderGeometry args={[0.09, 0.1, 2.9, 6]} />
          <meshStandardMaterial color={POST} roughness={0.85} />
        </mesh>
      ))}
      {/* roof, fading when it stands between the camera and you */}
      <mesh ref={roof} position={[0, 3.45, 0]} rotation={[0, Math.PI / 6, 0]} scale={[1, 0.6, 1]}>
        <coneGeometry args={[TWIN.r + 0.75, 1.6, 6]} />
        <meshStandardMaterial color={ROOF} roughness={0.75} flatShading transparent />
      </mesh>
      <mesh position={[0, 4.02, 0]}>
        <sphereGeometry args={[0.1, 10, 8]} />
        <meshBasicMaterial color={CORE} toneMapped={false} />
      </mesh>
      {/* the sign, hung under the eave over the open front */}
      <group position={[0, 2.75, front + 0.02]}>
        <mesh position={[0, 0, -0.03]}>
          <boxGeometry args={[1.66, 0.54, 0.04]} />
          <meshStandardMaterial color={POST} roughness={0.9} />
        </mesh>
        <mesh>
          <planeGeometry args={[1.6, 0.5]} />
          <meshBasicMaterial map={texture} toneMapped={false} />
        </mesh>
      </group>
      {/* plinth and the floating core, with a ring turning round it */}
      <mesh position={[0, 0.6, 0]}>
        <cylinderGeometry args={[0.36, 0.48, 0.8, 8]} />
        <meshStandardMaterial color={STONE} roughness={0.9} flatShading />
      </mesh>
      <mesh position={[0, 1.02, 0]}>
        <cylinderGeometry args={[0.42, 0.36, 0.06, 8]} />
        <meshStandardMaterial color="#6f6a64" roughness={0.9} flatShading />
      </mesh>
      <group ref={core} position={[0, 1.62, 0]} scale={1.25}>
        <mesh>
          <icosahedronGeometry args={[0.32, 1]} />
          <meshStandardMaterial
            ref={coreMaterial}
            color={CORE_DEEP}
            emissive={CORE}
            emissiveIntensity={0.9}
            roughness={0.3}
            flatShading
            toneMapped={false}
          />
        </mesh>
        <mesh scale={1.18}>
          <icosahedronGeometry args={[0.32, 1]} />
          <meshBasicMaterial color={CORE} wireframe transparent opacity={0.35} toneMapped={false} />
        </mesh>
      </group>
      <mesh ref={ring} position={[0, 1.62, 0]} rotation={[Math.PI / 2.3, 0, 0]}>
        <torusGeometry args={[0.72, 0.014, 6, 48]} />
        <meshBasicMaterial color={CORE} toneMapped={false} />
      </mesh>
    </group>
  );
}
