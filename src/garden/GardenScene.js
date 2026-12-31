import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import {
  BRIDGE,
  HALF_SIZE,
  LANTERNS,
  PATH_STONES,
  POND,
  POND_RIM,
  ROCK_GROUPS,
  TREES,
} from './layout';
import { distanceToSegment, walkerHead, withInstanceOpacity } from './occlusion';
import { DaylightClock, daylight, lanternColor, mix } from './daylight';
import Koi from './Koi';

// The garden, by day or at dusk (see daylight.js), built from low-poly shapes in code. Anything repeated
// (stones, fence posts, rocks, trees, lanterns) is one InstancedMesh, so the
// whole garden is a few dozen draw calls.

export const COLORS = {
  sand: '#d9c9a8',
  sandLine: '#b9a684',
  stone: '#8f8a82',
  rock: '#6f6a64',
  moss: '#5d7444',
  bamboo: '#a7a35d',
  torii: '#b23a2a',
  wood: '#7a3b26',
  blossom: '#f2a7c3',
  blossomDeep: '#e48aae',
  trunk: '#4a3328',
  lanternStone: '#9a958c',
  lanternGlow: '#ffb85c',
  water: '#1d3f55',
  skyTop: '#1b1f45',
  skyMid: '#6a4a78',
  horizon: '#e9a27c',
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

const useDisposable = (factory) => {
  const value = useMemo(factory, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => value.dispose && value.dispose(), [value]);
  return value;
};

// One InstancedMesh from a list of { position, rotation, scale } transforms.
function Instances({ geometry, material, items }) {
  const ref = useRef();
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const p = new THREE.Vector3();
    const s = new THREE.Vector3();
    items.forEach((it, i) => {
      p.set(...it.position);
      e.set(...(it.rotation || [0, 0, 0]));
      q.setFromEuler(e);
      const sc = it.scale === undefined ? 1 : it.scale;
      if (Array.isArray(sc)) s.set(...sc);
      else s.set(sc, sc, sc);
      m.compose(p, q, s);
      ref.current.setMatrixAt(i, m);
      if (it.color) ref.current.setColorAt(i, new THREE.Color(it.color));
    });
    ref.current.instanceMatrix.needsUpdate = true;
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
    ref.current.computeBoundingSphere();
  }, [items]);
  return <instancedMesh ref={ref} args={[geometry, material, items.length]} frustumCulled={false} />;
}

// ---- sky and ground -------------------------------------------------------

const skyTexture = (top, mid, horizon) =>
  canvasTexture(4, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, top);
    g.addColorStop(0.42, mid);
    g.addColorStop(0.5, horizon);
    g.addColorStop(1, horizon);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });

// Two skies, one inside the other: the day one fades out over the evening one.
function Sky() {
  const evening = useDisposable(() => skyTexture(COLORS.skyTop, COLORS.skyMid, COLORS.horizon));
  const day = useDisposable(() => skyTexture('#3f8fd6', '#a5d3ef', '#dcebf0'));
  const over = useRef();
  useFrame(() => {
    over.current.visible = daylight.evening < 0.999;
    over.current.material.opacity = 1 - daylight.evening;
  });
  return (
    <>
      <mesh>
        <sphereGeometry args={[80, 24, 12]} />
        <meshBasicMaterial map={evening} side={THREE.BackSide} fog={false} depthWrite={false} />
      </mesh>
      {/* drawn before the other see-through things, so it stays behind them */}
      <mesh ref={over} renderOrder={-1}>
        <sphereGeometry args={[79, 24, 12]} />
        <meshBasicMaterial map={day} side={THREE.BackSide} fog={false} depthWrite={false} transparent toneMapped={false} />
      </mesh>
    </>
  );
}

// Raked sand: parallel furrows drawn once and tiled.
function Ground() {
  const texture = useDisposable(() => {
    const tex = canvasTexture(256, 256, (ctx, w, h) => {
      ctx.fillStyle = COLORS.sand;
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 16) {
        ctx.strokeStyle = COLORS.sandLine;
        ctx.lineWidth = 3;
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.moveTo(0, y + 4);
        ctx.lineTo(w, y + 4);
        ctx.stroke();
        ctx.strokeStyle = '#efe3c7';
        ctx.lineWidth = 2;
        ctx.globalAlpha = 0.5;
        ctx.beginPath();
        ctx.moveTo(0, y + 8);
        ctx.lineTo(w, y + 8);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    });
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(14, 14);
    tex.anisotropy = 4;
    return tex;
  });
  const size = HALF_SIZE * 2 + 6;
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow name="ground">
        <planeGeometry args={[size, size]} />
        <meshStandardMaterial map={texture} roughness={1} />
      </mesh>
      {/* grass beyond the fence, so the garden doesn't float */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
        <planeGeometry args={[200, 200]} />
        <meshStandardMaterial color="#3e4d33" roughness={1} />
      </mesh>
    </group>
  );
}

// Raked rings round each rock group, and moss under it.
function RakedRings() {
  const material = useDisposable(() => new THREE.MeshBasicMaterial({ color: COLORS.sandLine, transparent: true, opacity: 0.6 }));
  const geometries = useDisposable(() => {
    const list = [1.4, 1.85, 2.3, 2.75].map((r) => new THREE.RingGeometry(r, r + 0.07, 48));
    return { list, dispose: () => list.forEach((g) => g.dispose()) };
  });
  return ROCK_GROUPS.map((g, i) => (
    <group key={i} position={[g.x, 0.012, g.z]} rotation={[-Math.PI / 2, 0, 0]}>
      <mesh>
        <circleGeometry args={[1.15, 9]} />
        <meshStandardMaterial color={COLORS.moss} roughness={1} />
      </mesh>
      {geometries.list.map((geo, k) => (
        <mesh key={k} geometry={geo} material={material} />
      ))}
    </group>
  ));
}

function PathStones() {
  const geometry = useDisposable(() => new THREE.CylinderGeometry(1, 1.05, 0.08, 7));
  const material = useDisposable(() => new THREE.MeshStandardMaterial({ color: COLORS.stone, roughness: 0.9 }));
  const items = useMemo(
    () => PATH_STONES.map((s, i) => ({ position: [s.x, 0.03, s.z], rotation: [0, i * 1.7, 0], scale: [s.s, 1, s.s * 0.85] })),
    []
  );
  return <Instances geometry={geometry} material={material} items={items} />;
}

// ---- edges ----------------------------------------------------------------

function Fence() {
  const post = useDisposable(() => new THREE.CylinderGeometry(0.05, 0.055, 1.5, 6));
  const rail = useDisposable(() => new THREE.CylinderGeometry(0.035, 0.035, 1, 6));
  const material = useDisposable(() => new THREE.MeshStandardMaterial({ color: COLORS.bamboo, roughness: 0.7 }));
  const { posts, rails } = useMemo(() => {
    const p = [];
    const r = [];
    const L = HALF_SIZE;
    const sides = [
      [(t) => [t, L], 0],
      [(t) => [t, -L], 0],
      [(t) => [L, t], Math.PI / 2],
      [(t) => [-L, t], Math.PI / 2],
    ];
    sides.forEach(([at, rot], side) => {
      for (let t = -L; t <= L; t += 0.42) {
        // leave an opening for the gate on the south side
        if (side === 0 && Math.abs(t) < 2.4) continue;
        const [x, z] = at(t);
        p.push({ position: [x, 0.75, z], scale: [1, 0.9 + ((t * 7.3) % 1 + 1) % 1 * 0.2, 1] });
      }
      [0.45, 1.15].forEach((y) => {
        const segments = side === 0 ? [[-L, -2.4], [2.4, L]] : [[-L, L]];
        segments.forEach(([a, b]) => {
          const [x, z] = at((a + b) / 2);
          r.push({ position: [x, y, z], rotation: [0, rot, Math.PI / 2], scale: [1, b - a, 1] });
        });
      });
    });
    return { posts: p, rails: r };
  }, []);
  return (
    <>
      <Instances geometry={post} material={material} items={posts} />
      <Instances geometry={rail} material={material} items={rails} />
    </>
  );
}

// The gate fades out while the camera is just behind it, so its beams never
// fill the screen as the visitor walks in.
function Torii() {
  const red = useDisposable(() => new THREE.MeshStandardMaterial({ color: COLORS.torii, roughness: 0.6, transparent: true }));
  const dark = useDisposable(() => new THREE.MeshStandardMaterial({ color: '#2a1a16', roughness: 0.6, transparent: true }));
  // the quote on the plaque above the top beam, readable from both sides
  const quote = useDisposable(() =>
    canvasTexture(1024, 224, (ctx, w, h) => {
      ctx.fillStyle = '#2a1a16';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#c9a25c';
      ctx.lineWidth = 5;
      ctx.strokeRect(10, 10, w - 20, h - 20);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f4ead8';
      ctx.font = 'italic 64px Georgia, "Times New Roman", serif';
      ctx.fillText('\u201cThe world is its own magic.\u201d', w / 2, 112);
      ctx.fillStyle = '#e0b36a';
      ctx.font = '700 38px Muli, Arial, sans-serif';
      ctx.fillText('SHUNRYU SUZUKI', w / 2, 180);
    })
  );
  const plaque = useDisposable(() => new THREE.MeshBasicMaterial({ map: quote, toneMapped: false, transparent: true }));
  useFrame(({ camera }, delta) => {
    const behind = camera.position.z - 18.6;
    const want = behind > -1.5 && behind < 4.8 && Math.abs(camera.position.x) < 6 ? 0.12 : 1;
    const next = red.opacity + (want - red.opacity) * Math.min(1, delta * 6);
    red.opacity = dark.opacity = plaque.opacity = next;
    red.depthWrite = dark.depthWrite = plaque.depthWrite = next > 0.95;
  });
  return (
    <group position={[0, 0, 18.6]}>
      {[-2.1, 2.1].map((x) => (
        <mesh key={x} position={[x, 1.7, 0]} material={red}>
          <cylinderGeometry args={[0.16, 0.19, 3.4, 10]} />
        </mesh>
      ))}
      <mesh position={[0, 3.55, 0]} material={dark}>
        <boxGeometry args={[5.6, 0.26, 0.36]} />
      </mesh>
      <mesh position={[0, 3.3, 0]} material={red}>
        <boxGeometry args={[5.0, 0.22, 0.3]} />
      </mesh>
      <mesh position={[0, 2.75, 0]} material={red}>
        <boxGeometry args={[4.6, 0.16, 0.2]} />
      </mesh>
      {/* plaque standing on the top beam: a frame, then the quote on each face */}
      <mesh position={[0, 4.08, 0]} material={dark}>
        <boxGeometry args={[3.5, 0.8, 0.1]} />
      </mesh>
      {[1, -1].map((side) => (
        <mesh key={side} position={[0, 4.08, side * 0.052]} rotation={[0, side > 0 ? 0 : Math.PI, 0]} material={plaque}>
          <planeGeometry args={[3.36, 0.735]} />
        </mesh>
      ))}
    </group>
  );
}

// ---- plants and rocks -----------------------------------------------------

function Trees() {
  const trunk = useDisposable(() => new THREE.CylinderGeometry(0.12, 0.2, 2.2, 6));
  const canopy = useDisposable(() => {
    const g = new THREE.IcosahedronGeometry(1, 0);
    // one opacity per canopy piece (4 per tree), so a single tree can fade
    g.setAttribute('instanceOpacity', new THREE.InstancedBufferAttribute(new Float32Array(TREES.length * 4).fill(1), 1));
    return g;
  });
  const trunkMat = useDisposable(() => new THREE.MeshStandardMaterial({ color: COLORS.trunk, roughness: 0.9 }));
  const canopyMat = useDisposable(() =>
    withInstanceOpacity(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8, flatShading: true }))
  );
  const opacity = useRef(new Float32Array(TREES.length).fill(1));
  const center = useRef(new THREE.Vector3());
  const { trunks, blossoms } = useMemo(() => {
    const t = [];
    const b = [];
    TREES.forEach((tree, i) => {
      t.push({ position: [tree.x, 1.1 * tree.s, tree.z], rotation: [0.06, i, -0.05], scale: tree.s });
      [
        [0, 2.5, 0, 1.15],
        [0.75, 2.2, 0.3, 0.8],
        [-0.65, 2.25, -0.25, 0.85],
        [0.1, 2.15, -0.75, 0.7],
      ].forEach(([dx, dy, dz, r], k) =>
        b.push({
          position: [tree.x + dx * tree.s, dy * tree.s, tree.z + dz * tree.s],
          rotation: [i + k, k * 1.3, 0],
          scale: r * tree.s,
          color: k % 2 ? COLORS.blossomDeep : COLORS.blossom,
        })
      );
    });
    return { trunks: t, blossoms: b };
  }, []);

  // Fade a tree's whole canopy when it stands between the camera and the walker.
  const opacityAttr = canopy.getAttribute('instanceOpacity');
  useFrame(({ camera }, delta) => {
    let changed = false;
    TREES.forEach((tree, i) => {
      center.current.set(tree.x, 2.4 * tree.s, tree.z);
      const blocks = distanceToSegment(center.current, camera.position, walkerHead) < 1.5 * tree.s;
      const want = blocks ? 0.18 : 1;
      const cur = opacity.current[i];
      if (Math.abs(want - cur) < 0.005) return;
      const next = cur + (want - cur) * Math.min(1, delta * 7);
      opacity.current[i] = next;
      for (let k = 0; k < 4; k++) opacityAttr.array[i * 4 + k] = next;
      changed = true;
    });
    if (changed) opacityAttr.needsUpdate = true;
  });

  return (
    <>
      <Instances geometry={trunk} material={trunkMat} items={trunks} />
      <Instances geometry={canopy} material={canopyMat} items={blossoms} />
    </>
  );
}

function Rocks() {
  const geometry = useDisposable(() => new THREE.DodecahedronGeometry(1, 0));
  const material = useDisposable(() => new THREE.MeshStandardMaterial({ color: COLORS.rock, roughness: 0.95, flatShading: true }));
  const items = useMemo(
    () => [
      ...ROCK_GROUPS.flatMap((g) =>
        g.rocks.map((r) => ({ position: [r.x, r.s * 0.45, r.z], rotation: [r.r, r.r * 2, 0], scale: [r.s, r.s * 0.8, r.s * 0.9] }))
      ),
      ...POND_RIM.map((r) => ({ position: [r.x, r.s * 0.3, r.z], rotation: [r.r, r.r, 0], scale: r.s })),
    ],
    []
  );
  return <Instances geometry={geometry} material={material} items={items} />;
}

// ---- water and bridge -----------------------------------------------------

const WATER_DAY = new THREE.Color('#4fa3ab');
const WATER_EVENING = new THREE.Color(COLORS.water);

function Pond() {
  const water = useRef();
  useFrame(() => {
    const m = water.current;
    m.color.lerpColors(WATER_DAY, WATER_EVENING, daylight.evening);
    m.metalness = mix(0.05, 0.4);
    m.roughness = mix(0.3, 0.15);
  });
  const lily = useDisposable(() => new THREE.CircleGeometry(0.28, 7));
  const lilyMat = useDisposable(() => new THREE.MeshStandardMaterial({ color: '#4f7a3c', roughness: 0.8 }));
  const lilies = useMemo(
    () =>
      [[-2.6, 2.1], [-3.1, 1.4], [2.9, -2.2], [2.2, -2.9], [1.2, 3.3], [-1.5, -3.4]].map(([x, z], i) => ({
        position: [x, 0.05, z], // over the koi
        rotation: [-Math.PI / 2, 0, i],
        scale: 0.8 + (i % 3) * 0.2,
      })),
    []
  );
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[POND.x, 0.02, POND.z]}>
        <circleGeometry args={[POND.r, 40]} />
        <meshStandardMaterial ref={water} color={COLORS.water} roughness={0.15} metalness={0.4} />
      </mesh>
      <Instances geometry={lily} material={lilyMat} items={lilies} />
    </group>
  );
}

function Bridge() {
  const plank = useDisposable(() => new THREE.BoxGeometry(0.34, 0.07, BRIDGE.halfWidth * 2 + 0.2));
  const post = useDisposable(() => new THREE.BoxGeometry(0.1, 0.6, 0.1));
  const wood = useDisposable(() => new THREE.MeshStandardMaterial({ color: COLORS.torii, roughness: 0.6 }));
  const { planks, posts, railGeometry } = useMemo(() => {
    const L = BRIDGE.halfLength;
    const height = (x) => BRIDGE.height * (1 - (x / L) ** 2);
    const slope = (x) => (-2 * BRIDGE.height * x) / (L * L);
    const p = [];
    for (let x = -L; x <= L + 0.001; x += 0.36) {
      p.push({ position: [x, height(x) - 0.03, 0], rotation: [0, 0, Math.atan(slope(x))] });
    }
    const q = [];
    for (let x = -L + 0.2; x <= L; x += 1.4) {
      [-1, 1].forEach((side) => q.push({ position: [x, height(x) + 0.3, side * (BRIDGE.halfWidth + 0.05)] }));
    }
    const curve = new THREE.CatmullRomCurve3(
      Array.from({ length: 13 }, (_, i) => {
        const x = -L + (i / 12) * 2 * L;
        return new THREE.Vector3(x, height(x) + 0.6, 0);
      })
    );
    return { planks: p, posts: q, railGeometry: new THREE.TubeGeometry(curve, 40, 0.04, 6, false) };
  }, []);
  useEffect(() => () => railGeometry.dispose(), [railGeometry]);
  return (
    <group>
      <Instances geometry={plank} material={wood} items={planks} />
      <Instances geometry={post} material={wood} items={posts} />
      {[-1, 1].map((side) => (
        <mesh key={side} geometry={railGeometry} material={wood} position={[0, 0, side * (BRIDGE.halfWidth + 0.05)]} />
      ))}
    </group>
  );
}

// ---- lanterns -------------------------------------------------------------

// Stone lanterns with a warm light box. Rather than a real light per lantern,
// each casts a soft glow pool on the sand, which costs one draw call for all.
function Lanterns() {
  const base = useDisposable(() => new THREE.CylinderGeometry(0.22, 0.28, 0.2, 6));
  const shaft = useDisposable(() => new THREE.CylinderGeometry(0.09, 0.11, 0.6, 6));
  const box = useDisposable(() => new THREE.BoxGeometry(0.34, 0.28, 0.34));
  const roof = useDisposable(() => new THREE.ConeGeometry(0.36, 0.26, 6));
  const pool = useDisposable(() => new THREE.PlaneGeometry(3.2, 3.2));
  const stone = useDisposable(() => new THREE.MeshStandardMaterial({ color: COLORS.lanternStone, roughness: 0.9 }));
  const glow = useDisposable(() => new THREE.MeshBasicMaterial({ color: COLORS.lanternGlow, toneMapped: false }));
  const poolTexture = useDisposable(() =>
    canvasTexture(64, 64, (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(255,184,92,0.55)');
      g.addColorStop(1, 'rgba(255,184,92,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    })
  );
  const poolMat = useDisposable(
    () => new THREE.MeshBasicMaterial({ map: poolTexture, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  useFrame(() => {
    lanternColor(glow.color);
    poolMat.opacity = daylight.evening;
  });
  const at = (y, extra = {}) => LANTERNS.map((l) => ({ position: [l.x, y, l.z], ...extra }));
  const items = useMemo(
    () => ({
      base: at(0.1),
      shaft: at(0.5),
      box: at(0.94),
      roof: at(1.21),
      pool: LANTERNS.map((l) => ({ position: [l.x, 0.015, l.z], rotation: [-Math.PI / 2, 0, 0] })),
    }),
    [] // eslint-disable-line react-hooks/exhaustive-deps
  );
  return (
    <>
      <Instances geometry={base} material={stone} items={items.base} />
      <Instances geometry={shaft} material={stone} items={items.shaft} />
      <Instances geometry={box} material={glow} items={items.box} />
      <Instances geometry={roof} material={stone} items={items.roof} />
      <Instances geometry={pool} material={poolMat} items={items.pool} />
    </>
  );
}

// Fireflies drifting over the garden: one Points object.
function Fireflies({ count = 70 }) {
  const ref = useRef();
  const { positions, seeds } = useMemo(() => {
    const p = new Float32Array(count * 3);
    const s = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      p[i * 3] = (Math.random() - 0.5) * 34;
      p[i * 3 + 1] = 0.6 + Math.random() * 2.2;
      p[i * 3 + 2] = (Math.random() - 0.5) * 34;
      s[i] = Math.random() * 100;
    }
    return { positions: p, seeds: s };
  }, [count]);
  const base = useMemo(() => positions.slice(), [positions]);
  useFrame(({ clock }) => {
    // out only in the evening
    ref.current.visible = daylight.evening > 0.01;
    if (!ref.current.visible) return;
    const t = clock.elapsedTime;
    const attr = ref.current.geometry.attributes.position;
    for (let i = 0; i < count; i++) {
      const s = seeds[i];
      attr.array[i * 3] = base[i * 3] + Math.sin(t * 0.3 + s) * 0.8;
      attr.array[i * 3 + 1] = base[i * 3 + 1] + Math.sin(t * 0.7 + s * 2) * 0.25;
      attr.array[i * 3 + 2] = base[i * 3 + 2] + Math.cos(t * 0.25 + s) * 0.8;
    }
    attr.needsUpdate = true;
    ref.current.material.opacity = (0.75 + Math.sin(t * 2) * 0.15) * daylight.evening;
  });
  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial color="#ffe9a0" size={0.09} transparent opacity={0.8} depthWrite={false} toneMapped={false} />
    </points>
  );
}

// Cherry petals drifting down by day: one InstancedMesh, tumbling as it falls.
function Petals({ count = 90 }) {
  const ref = useRef();
  const petals = useMemo(
    () =>
      Array.from({ length: count }, () => ({
        x: (Math.random() - 0.5) * 36,
        z: (Math.random() - 0.5) * 36,
        y: Math.random() * 6,
        fall: 0.3 + Math.random() * 0.35,
        seed: Math.random() * 100,
      })),
    [count]
  );
  const tools = useMemo(() => ({ o: new THREE.Object3D() }), []);
  useFrame(({ clock }) => {
    const mesh = ref.current;
    mesh.visible = daylight.evening < 0.99;
    if (!mesh.visible) return;
    mesh.material.opacity = 0.95 * (1 - daylight.evening);
    const t = clock.elapsedTime;
    const { o } = tools;
    petals.forEach((p, i) => {
      const y = 6 - ((t * p.fall + 6 - p.y) % 6);
      o.position.set(p.x + Math.sin(t * 0.5 + p.seed) * 0.9 - (6 - y) * 0.25, y + 0.03, p.z + Math.cos(t * 0.4 + p.seed) * 0.7);
      o.rotation.set(t * 0.9 + p.seed, t * 0.6 + p.seed * 2, 0);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]} frustumCulled={false}>
      <circleGeometry args={[0.06, 5]} />
      <meshBasicMaterial color="#f7b6cf" side={THREE.DoubleSide} transparent depthWrite={false} toneMapped={false} />
    </instancedMesh>
  );
}

// The light at each end of the fade: [day, evening]. Fog is written as shown on
// screen, because three.js applies it after converting colours for display.
const LIGHT = {
  hemisphere: { sky: ['#e4f2ff', '#c9a0c8'], ground: ['#b9a680', '#3a3322'], intensity: [1.2, 0.9] },
  ambient: [0.45, 0.25],
  sun: { color: ['#fff3da', '#ffbf8f'], intensity: [2.2, 1.5], from: [[-16, 30, 14], [-30, 14, 10]] },
  fill: [0.45, 0.35],
  fog: { color: [[0.863, 0.922, 0.941], new THREE.Color('#c88a7d').toArray()], near: [34, 24], far: [95, 70] },
};
const pair = (list) => list.map((c) => new THREE.Color(c));

function Lights() {
  const hemisphere = useRef();
  const ambient = useRef();
  const sun = useRef();
  const fill = useRef();
  const fog = useRef();
  const shown = useRef(-1);
  const colors = useMemo(
    () => ({
      sky: pair(LIGHT.hemisphere.sky),
      ground: pair(LIGHT.hemisphere.ground),
      sun: pair(LIGHT.sun.color),
      fog: LIGHT.fog.color.map((c) => new THREE.Color().fromArray(c)),
    }),
    []
  );
  useFrame(() => {
    const e = daylight.evening;
    if (e === shown.current) return;
    shown.current = e;
    hemisphere.current.color.lerpColors(...colors.sky, e);
    hemisphere.current.groundColor.lerpColors(...colors.ground, e);
    hemisphere.current.intensity = mix(...LIGHT.hemisphere.intensity);
    ambient.current.intensity = mix(...LIGHT.ambient);
    sun.current.color.lerpColors(...colors.sun, e);
    sun.current.intensity = mix(...LIGHT.sun.intensity);
    const [day, evening] = LIGHT.sun.from;
    sun.current.position.set(mix(day[0], evening[0]), mix(day[1], evening[1]), mix(day[2], evening[2]));
    fill.current.intensity = mix(...LIGHT.fill);
    fog.current.color.lerpColors(...colors.fog, e);
    fog.current.near = mix(...LIGHT.fog.near);
    fog.current.far = mix(...LIGHT.fog.far);
  });
  return (
    <>
      <fog ref={fog} attach="fog" args={['#c88a7d', 24, 70]} />
      <hemisphereLight ref={hemisphere} args={['#c9a0c8', '#3a3322', 0.9]} />
      <ambientLight ref={ambient} intensity={0.25} />
      {/* the sun: high and white by day, low and warm from the west by evening */}
      <directionalLight ref={sun} position={[-30, 14, 10]} intensity={1.5} color="#ffbf8f" />
      <directionalLight ref={fill} position={[20, 25, -15]} intensity={0.35} color="#8f9cff" />
    </>
  );
}

export default function GardenScene({ state, onGroundPointer }) {
  return (
    <>
      <DaylightClock />
      <Lights />
      <Sky />
      <group onPointerDown={onGroundPointer}>
        <Ground />
      </group>
      <RakedRings />
      <PathStones />
      <Fence />
      <Torii />
      <Trees />
      <Rocks />
      <Pond />
      <Koi state={state} />
      <Bridge />
      <Lanterns />
      <Fireflies />
      <Petals />
    </>
  );
}
