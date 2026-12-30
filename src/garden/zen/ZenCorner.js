import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { ZEN } from '../layout';
import { DISPLAY } from '../fonts';

// The zen lawn on the west side, at the end of the bridge path: a round patch of green grass in
// the raked sand, one bonsai on a stone stand, an incense stick, and a
// meditation cushion facing the bonsai. The page sits you on the cushion.

const GRASS = '#5b8a3c';
const GRASS_DARK = '#3f6e2c';
const FOLIAGE = '#3d6b34';
const FOLIAGE_LIGHT = '#5a8a44';
const TRUNK = '#5a3d2b';
const STONE = '#8f8a82';
const POT = '#2f3e4a';
const SAFFRON = '#c0631d';
const MAT = '#3a2a4a';

const seeded = (seed) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

const canvasTexture = (w, h, draw) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
};

// Mottled grass with a soft edge, so the lawn blends into the sand.
const lawnTexture = () =>
  canvasTexture(256, 256, (ctx, w, h) => {
    const rand = seeded(42);
    ctx.clearRect(0, 0, w, h);
    const g = ctx.createRadialGradient(w / 2, h / 2, w * 0.36, w / 2, h / 2, w / 2);
    g.addColorStop(0, GRASS);
    g.addColorStop(1, 'rgba(91,138,60,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const d = Math.hypot(x - w / 2, y - h / 2) / (w / 2);
      if (d > 0.92) continue;
      ctx.fillStyle = rand() < 0.5 ? 'rgba(63,110,44,0.5)' : 'rgba(120,165,80,0.35)';
      ctx.fillRect(x, y, 2 + rand() * 3, 2 + rand() * 3);
    }
  });

const disposeAll = (...items) => () => items.forEach((item) => item && item.dispose && item.dispose());

// Grass tufts: small three-sided blades, one InstancedMesh with a colour each.
function Tufts() {
  const ref = useRef();
  const geometry = useMemo(() => new THREE.ConeGeometry(0.035, 0.22, 3).translate(0, 0.11, 0), []);
  const material = useMemo(() => new THREE.MeshStandardMaterial({ roughness: 0.9 }), []);
  useEffect(disposeAll(geometry, material), [geometry, material]);
  const tufts = useMemo(() => {
    const rand = seeded(7);
    const out = [];
    while (out.length < 380) {
      const a = rand() * Math.PI * 2;
      const r = Math.sqrt(rand()) * (ZEN.r - 0.25);
      const x = ZEN.x + Math.sin(a) * r;
      const z = ZEN.z + Math.cos(a) * r;
      // keep the cushion, the bonsai stand and the path in clear
      if (Math.hypot(x - ZEN.cushion.x, z - ZEN.cushion.z) < 0.75) continue;
      if (Math.hypot(x - ZEN.bonsai.x, z - ZEN.bonsai.z) < 0.75) continue;
      out.push({ x, z, s: 0.6 + rand() * 0.8, r: rand() * Math.PI, tilt: (rand() - 0.5) * 0.4, c: rand() });
    }
    return out;
  }, []);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const color = new THREE.Color();
    const dark = new THREE.Color(GRASS_DARK);
    const light = new THREE.Color('#86b659');
    tufts.forEach((t, i) => {
      q.setFromEuler(e.set(t.tilt, t.r, 0));
      m.compose(new THREE.Vector3(t.x, 0, t.z), q, new THREE.Vector3(t.s, t.s, t.s));
      ref.current.setMatrixAt(i, m);
      ref.current.setColorAt(i, color.copy(dark).lerp(light, t.c));
    });
    ref.current.instanceMatrix.needsUpdate = true;
    ref.current.instanceColor.needsUpdate = true;
  }, [tufts]);
  return <instancedMesh ref={ref} args={[geometry, material, tufts.length]} />;
}

// A small, old tree: a twisting trunk, two branches, and flat foliage pads,
// in a shallow glazed pot on a stone stand.
function Bonsai({ onSelect }) {
  const pads = useRef();
  const { trunk, branchA, branchB } = useMemo(() => {
    const tube = (points, radius) =>
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), 16, radius, 6, false);
    return {
      trunk: tube([[0, 0, 0], [0.14, 0.22, 0.04], [-0.06, 0.48, 0], [0.12, 0.74, -0.04], [0.02, 0.98, 0]], 0.07),
      branchA: tube([[-0.04, 0.5, 0], [-0.3, 0.6, 0.06], [-0.48, 0.66, 0.02]], 0.035),
      branchB: tube([[0.1, 0.72, -0.03], [0.34, 0.8, -0.08], [0.5, 0.84, -0.02]], 0.03),
    };
  }, []);
  useEffect(disposeAll(trunk, branchA, branchB), [trunk, branchA, branchB]);

  useFrame(({ clock }) => {
    // the foliage breathes very slightly in the breeze
    if (pads.current) pads.current.rotation.z = Math.sin(clock.elapsedTime * 0.6) * 0.015;
  });

  const handle = (e) => {
    e.stopPropagation();
    onSelect();
  };

  // the pads: [x, y, z, width, height, depth, light?]
  const padList = [
    [0.02, 1.06, 0, 0.42, 0.16, 0.36, true],
    [-0.5, 0.72, 0.03, 0.34, 0.12, 0.3, false],
    [0.52, 0.9, -0.02, 0.32, 0.12, 0.28, true],
    [-0.22, 0.88, -0.1, 0.24, 0.1, 0.22, false],
    [0.26, 1.2, 0.06, 0.2, 0.09, 0.18, false],
  ];

  return (
    <group
      position={[ZEN.bonsai.x, 0, ZEN.bonsai.z]}
      rotation={[0, Math.atan2(ZEN.cushion.x - ZEN.bonsai.x, ZEN.cushion.z - ZEN.bonsai.z), 0]}
      scale={1.2}
      onPointerDown={handle}
      onPointerOver={() => (document.body.style.cursor = 'pointer')}
      onPointerOut={() => (document.body.style.cursor = 'auto')}
    >
      {/* stone stand */}
      <mesh position={[0, 0.2, 0]}>
        <boxGeometry args={[1.0, 0.4, 0.7]} />
        <meshStandardMaterial color={STONE} roughness={0.95} flatShading />
      </mesh>
      {/* shallow pot with soil and moss */}
      <mesh position={[0, 0.5, 0]}>
        <boxGeometry args={[0.8, 0.2, 0.5]} />
        <meshStandardMaterial color={POT} roughness={0.35} metalness={0.1} />
      </mesh>
      <mesh position={[0, 0.605, 0]}>
        <boxGeometry args={[0.74, 0.02, 0.44]} />
        <meshStandardMaterial color="#4a6b34" roughness={1} />
      </mesh>
      <group position={[0, 0.6, 0]} scale={1.45}>
        <mesh geometry={trunk}>
          <meshStandardMaterial color={TRUNK} roughness={0.95} flatShading />
        </mesh>
        <mesh geometry={branchA}>
          <meshStandardMaterial color={TRUNK} roughness={0.95} flatShading />
        </mesh>
        <mesh geometry={branchB}>
          <meshStandardMaterial color={TRUNK} roughness={0.95} flatShading />
        </mesh>
        <group ref={pads}>
          {padList.map(([x, y, z, w, h, d, light]) => (
            <mesh key={`${x}${y}`} position={[x, y, z]} scale={[w, h, d]}>
              <icosahedronGeometry args={[1, 1]} />
              <meshStandardMaterial color={light ? FOLIAGE_LIGHT : FOLIAGE} roughness={0.9} flatShading />
            </mesh>
          ))}
        </group>
      </group>
      {/* incense stick in a small bowl at the front of the stand */}
      <group position={[0.36, 0.4, 0.24]}>
        <mesh position={[0, 0.03, 0]}>
          <cylinderGeometry args={[0.06, 0.045, 0.06, 10]} />
          <meshStandardMaterial color="#2a2a2e" roughness={0.6} />
        </mesh>
        <mesh position={[0, 0.2, 0]} rotation={[0, 0, 0.12]}>
          <cylinderGeometry args={[0.006, 0.006, 0.3, 4]} />
          <meshStandardMaterial color="#6b3a24" />
        </mesh>
        <mesh position={[-0.018, 0.35, 0]}>
          <sphereGeometry args={[0.012, 6, 4]} />
          <meshBasicMaterial color="#ff6a2a" toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}

// A round saffron cushion (zafu) on a dark square mat (zabuton), with a warm
// glow beneath it that brightens when you're near enough to sit.
function Cushion({ near, onSelect }) {
  const glow = useRef();
  const glowTexture = useMemo(
    () =>
      canvasTexture(64, 64, (ctx, w, h) => {
        const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
        g.addColorStop(0, 'rgba(255,184,92,0.7)');
        g.addColorStop(1, 'rgba(255,184,92,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      }),
    []
  );
  useEffect(disposeAll(glowTexture), [glowTexture]);
  useFrame(({ clock }, delta) => {
    if (!glow.current) return;
    const on = near.current === ZEN.id;
    const m = glow.current.material;
    const want = on ? 0.85 + Math.sin(clock.elapsedTime * 1.6) * 0.15 : 0.25;
    m.opacity += (want - m.opacity) * Math.min(1, delta * 4);
  });
  const handle = (e) => {
    e.stopPropagation();
    onSelect();
  };
  const facing = Math.atan2(ZEN.bonsai.x - ZEN.cushion.x, ZEN.bonsai.z - ZEN.cushion.z);
  return (
    <group
      position={[ZEN.cushion.x, 0, ZEN.cushion.z]}
      rotation={[0, facing, 0]}
      onPointerDown={handle}
      onPointerOver={() => (document.body.style.cursor = 'pointer')}
      onPointerOut={() => (document.body.style.cursor = 'auto')}
    >
      <mesh ref={glow} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <planeGeometry args={[2.2, 2.2]} />
        <meshBasicMaterial map={glowTexture} transparent opacity={0.25} depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
      <mesh position={[0, 0.04, 0]}>
        <boxGeometry args={[0.9, 0.06, 0.9]} />
        <meshStandardMaterial color={MAT} roughness={0.95} />
      </mesh>
      <mesh position={[0, 0.15, 0]}>
        <cylinderGeometry args={[0.3, 0.32, 0.16, 16]} />
        <meshStandardMaterial color={SAFFRON} roughness={0.85} />
      </mesh>
    </group>
  );
}

// A small wooden plaque where the stepping stones reach the lawn.
function Plaque() {
  const texture = useMemo(
    () =>
      canvasTexture(512, 256, (ctx, w, h) => {
        ctx.fillStyle = '#3b2418';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#8a5a3a';
        ctx.lineWidth = 10;
        ctx.strokeRect(5, 5, w - 10, h - 10);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#e8c9a0';
        ctx.font = '600 26px Arial, sans-serif';
        ctx.fillText('ZEN LAWN', w / 2, 70);
        ctx.fillStyle = '#f4ead8';
        ctx.font = `52px ${DISPLAY}`;
        ctx.fillText('Sit a while', w / 2, 146);
        ctx.fillStyle = '#e8c9a0';
        ctx.font = 'italic 26px Georgia, "Times New Roman", serif';
        ctx.fillText('Four chants, and music to think by', w / 2, 200);
      }),
    []
  );
  useEffect(disposeAll(texture), [texture]);
  // at the lawn's edge, beside where the bridge path arrives, turned toward the path
  const toPath = Math.atan2(ZEN.cushion.x - ZEN.x, ZEN.cushion.z - ZEN.z);
  const x = ZEN.x + Math.sin(toPath - 0.6) * (ZEN.r - 0.1);
  const z = ZEN.z + Math.cos(toPath - 0.6) * (ZEN.r - 0.1);
  return (
    <group position={[x, 0, z]} rotation={[0, toPath, 0]}>
      <mesh position={[0, 0.45, -0.03]}>
        <boxGeometry args={[0.07, 0.9, 0.07]} />
        <meshStandardMaterial color="#3b2418" roughness={0.9} />
      </mesh>
      <mesh position={[0, 1.05, 0]}>
        <boxGeometry args={[1.04, 0.54, 0.05]} />
        <meshStandardMaterial color="#3b2418" roughness={0.9} />
      </mesh>
      <mesh position={[0, 1.05, 0.03]}>
        <planeGeometry args={[1.0, 0.5]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
    </group>
  );
}

export default function ZenCorner({ near, onSelect }) {
  const lawn = useMemo(lawnTexture, []);
  useEffect(disposeAll(lawn), [lawn]);
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[ZEN.x, 0.012, ZEN.z]}>
        <circleGeometry args={[ZEN.r + 0.5, 48]} />
        <meshStandardMaterial map={lawn} transparent depthWrite={false} roughness={1} />
      </mesh>
      <Tufts />
      <Bonsai onSelect={onSelect} />
      <Cushion near={near} onSelect={onSelect} />
      <Plaque />
      {/* the lawn's two lanterns are instanced with the garden's others */}
    </group>
  );
}
