import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { ARCADE_STALL_ID, POINTS_OF_INTEREST, STALLS } from './layout';
import { distanceToSegment, walkerHead } from './occlusion';
import { lanternColor } from './daylight';
import SocialsBoard from './SocialsBoard';
import { ArcadeCabinet } from './ArcadeStall';
import ProjectsBooth from './ProjectsBooth';
import ZenCorner from './zen/ZenCorner';
import TwinPavilion from './twin/TwinPavilion';

// A small wooden pavilion per project, with a sign facing the path. When the
// walker comes near, the stall's lantern brightens and its sign lifts.
// Opening a project's full details is Phase 3; for now the page shows the
// project's name, technologies and site link.

// Projects with their own logo carry it as a big sign on the roof, named after
// the project's id. The files are the icons of the live sites.
const LOGOS = import.meta.glob('./logos/*.png', { eager: true, import: 'default' });
const LOGO_SIZE = 1.5;

export const NEAR_DISTANCE = 3.6;

const WOOD = '#6b3a24';
const WOOD_DARK = '#3b2418';
const ROOF = '#2f3a3a';
const PAPER = '#f4ead8';
const GLOW = '#ffb85c';

// Sign face: title in serif (contrasting the page's sans), technologies below.
const drawSign = (stall) => {
  const w = 512;
  const h = 300;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = WOOD_DARK;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#8a5a3a';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, w - 10, h - 10);

  // Split "Name - Tagline" so the name leads.
  const [name, ...rest] = stall.title.split(' - ');
  const tagline = rest.join(' - ');
  ctx.textAlign = 'center';
  ctx.fillStyle = PAPER;
  let size = 58;
  ctx.font = `bold ${size}px Georgia, 'Times New Roman', serif`;
  while (ctx.measureText(name).width > w - 60 && size > 30) {
    size -= 2;
    ctx.font = `bold ${size}px Georgia, 'Times New Roman', serif`;
  }
  const lines = [];
  if (ctx.measureText(name).width > w - 60) {
    // long names wrap onto two lines
    const words = name.split(' ');
    let line = '';
    words.forEach((word) => {
      const next = line ? `${line} ${word}` : word;
      if (ctx.measureText(next).width > w - 60 && line) {
        lines.push(line);
        line = word;
      } else line = next;
    });
    lines.push(line);
  } else lines.push(name);
  const top = tagline ? 88 : 110;
  lines.slice(0, 2).forEach((line, i) => ctx.fillText(line, w / 2, top + i * (size + 6)));
  let y = top + Math.min(lines.length, 2) * (size + 6) - 10;
  if (tagline) {
    ctx.font = `italic 26px Georgia, 'Times New Roman', serif`;
    ctx.fillStyle = '#e8c9a0';
    ctx.fillText(tagline, w / 2, y + 8);
    y += 30;
  }

  // technology chips
  ctx.font = `600 20px Arial, sans-serif`;
  const chips = stall.technologies.slice(0, 4);
  const padX = 14;
  const widths = chips.map((t) => ctx.measureText(t).width + padX * 2);
  const gap = 10;
  let total = widths.reduce((a, b) => a + b, 0) + gap * (chips.length - 1);
  let scale = total > w - 40 ? (w - 40) / total : 1;
  let x = w / 2 - (total * scale) / 2;
  const chipY = Math.min(h - 62, y + 24);
  chips.forEach((t, i) => {
    const cw = widths[i] * scale;
    ctx.strokeStyle = '#c9a47a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    const r = 15;
    ctx.moveTo(x + r, chipY);
    ctx.arcTo(x + cw, chipY, x + cw, chipY + 32, r);
    ctx.arcTo(x + cw, chipY + 32, x, chipY + 32, r);
    ctx.arcTo(x, chipY + 32, x, chipY, r);
    ctx.arcTo(x, chipY, x + cw, chipY, r);
    ctx.stroke();
    ctx.fillStyle = '#e8d8bf';
    ctx.save();
    ctx.translate(x + cw / 2, chipY + 22);
    ctx.scale(scale, 1);
    ctx.fillText(t, 0, 0);
    ctx.restore();
    x += cw + gap * scale;
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
};

const NEON = '#1ec8ff';

// `children` replace the counter: the arcade stall holds a cabinet instead.
// Its sign then stands to one side, so it doesn't hide the screen.
function Stall({ stall, near, onSelect, children }) {
  const arcade = Boolean(children);
  const sign = useRef();
  const lantern = useRef();
  const trim = useRef();
  const roof = useRef();
  const roofCenter = useMemo(() => new THREE.Vector3(stall.x, 2.5, stall.z), [stall]);
  const texture = useMemo(() => drawSign(stall), [stall]);
  useEffect(() => () => texture.dispose(), [texture]);
  const logo = useRef();
  const logoTexture = useMemo(() => {
    const file = LOGOS[`./logos/${stall.id}.png`];
    if (!file) return null;
    const t = new THREE.TextureLoader().load(file);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }, [stall]);
  useEffect(() => () => logoTexture && logoTexture.dispose(), [logoTexture]);

  useFrame(({ camera }, delta) => {
    const k = Math.min(1, delta * 6);
    // fade the roof when it stands between the camera and the walker
    if (roof.current) {
      const m = roof.current.material;
      const blocks = distanceToSegment(roofCenter, camera.position, walkerHead) < 1.9;
      m.opacity += ((blocks ? 0.2 : 1) - m.opacity) * Math.min(1, delta * 7);
      m.depthWrite = m.opacity > 0.95;
      if (logo.current) {
        // the logo turns to face you, and fades along with the roof or when the
        // camera is right beside it
        logo.current.rotation.y = Math.atan2(camera.position.x - stall.x, camera.position.z - stall.z) - stall.facing;
        const board = logo.current.children[0].material;
        const close = camera.position.distanceTo(roofCenter) < 4.6;
        board.opacity += ((close ? 0.12 : m.opacity) - board.opacity) * Math.min(1, delta * 7);
        board.depthWrite = board.opacity > 0.95;
      }
    }
    const on = near.current === stall.id;
    if (sign.current) sign.current.position.y += ((on ? 1.55 : 1.35) - sign.current.position.y) * k;
    if (lantern.current) {
      const m = lantern.current.material;
      m.opacity += ((on ? 1 : 0.55) - m.opacity) * k;
      lanternColor(m.color);
      lantern.current.scale.setScalar(lantern.current.scale.x + ((on ? 1.25 : 1) - lantern.current.scale.x) * k);
    }
    if (trim.current) {
      const m = trim.current.material;
      m.emissiveIntensity += ((on ? 0.9 : arcade ? 0.45 : 0) - m.emissiveIntensity) * k;
    }
  });

  const handleClick = (e) => {
    e.stopPropagation();
    onSelect(stall);
  };

  return (
    <group
      position={[stall.x, 0, stall.z]}
      rotation={[0, stall.facing, 0]}
      onPointerDown={handleClick}
      onPointerOver={() => (document.body.style.cursor = 'pointer')}
      onPointerOut={() => (document.body.style.cursor = 'auto')}
    >
      {/* platform */}
      <mesh position={[0, 0.12, 0]}>
        <boxGeometry args={[2.8, 0.24, 2.4]} />
        <meshStandardMaterial color={WOOD_DARK} roughness={0.9} />
      </mesh>
      {/* posts */}
      {[
        [-1.2, -1.0],
        [1.2, -1.0],
        [-1.2, 1.0],
        [1.2, 1.0],
      ].map(([x, z]) => (
        <mesh key={`${x}${z}`} position={[x, 1.25, z]}>
          <cylinderGeometry args={[0.08, 0.09, 2.1, 6]} />
          <meshStandardMaterial color={WOOD} roughness={0.8} />
        </mesh>
      ))}
      {/* beam under the roof, lights up when near */}
      <mesh ref={trim} position={[0, 2.3, 1.0]}>
        <boxGeometry args={[2.7, 0.14, 0.14]} />
        <meshStandardMaterial color={WOOD} emissive={arcade ? NEON : GLOW} emissiveIntensity={0} roughness={0.7} />
      </mesh>
      {/* pitched roof: a four-sided pyramid, flattened */}
      <mesh ref={roof} position={[0, 2.75, 0]} rotation={[0, Math.PI / 4, 0]} scale={[1, 0.55, 1]}>
        <coneGeometry args={[2.35, 1.6, 4]} />
        <meshStandardMaterial color={ROOF} roughness={0.8} flatShading transparent />
      </mesh>
      {logoTexture && (
        <group ref={logo} position={[0, 3.15 + LOGO_SIZE / 2, 0]}>
          <mesh>
            <planeGeometry args={[LOGO_SIZE, LOGO_SIZE]} />
            <meshBasicMaterial map={logoTexture} transparent toneMapped={false} />
          </mesh>
        </group>
      )}
      {children || (
        <mesh position={[0, 0.7, 0.55]}>
          {/* counter */}
          <boxGeometry args={[2.2, 0.9, 0.5]} />
          <meshStandardMaterial color={WOOD} roughness={0.85} />
        </mesh>
      )}
      {/* hanging paper lantern */}
      <mesh ref={lantern} position={[0.85, 1.9, 1.0]}>
        <sphereGeometry args={[0.16, 10, 8]} />
        <meshBasicMaterial color={GLOW} transparent opacity={0.55} toneMapped={false} />
      </mesh>
      {/* sign on two posts at the front edge, facing the path */}
      <group position={arcade ? [-1.75, 0, 1.25] : [0, 0, 1.45]} rotation={[0, arcade ? 0.35 : 0, 0]} scale={arcade ? 0.72 : 1}>
        {[-0.75, 0.75].map((x) => (
          <mesh key={x} position={[x, 0.7, -0.02]}>
            <boxGeometry args={[0.07, 1.4, 0.07]} />
            <meshStandardMaterial color={WOOD_DARK} roughness={0.9} />
          </mesh>
        ))}
        <group ref={sign} position={[0, 1.35, 0]}>
          <mesh position={[0, 0, -0.03]}>
            <boxGeometry args={[1.86, 1.12, 0.05]} />
            <meshStandardMaterial color={WOOD_DARK} roughness={0.9} />
          </mesh>
          <mesh>
            <planeGeometry args={[1.8, 1.05]} />
            <meshBasicMaterial map={texture} toneMapped={false} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

// Tracks which stall (or the socials board, zen lawn or twin) the walker is
// nearest, within reach, and reports changes.
export default function Stalls({ state, game, mode, onNearChange, onSelect, onSelectSocials, onSelectZen, onSelectTwin }) {
  const near = useRef(null);
  useFrame(() => {
    const pos = state.current.position;
    let best = null;
    let bestDist = Infinity;
    POINTS_OF_INTEREST.forEach((p) => {
      const d = Math.hypot(pos.x - p.x, pos.z - p.z);
      if (d >= (p.reach || NEAR_DISTANCE)) return;
      const rank = p.zone ? -1 : d; // inside a zone, that's where you are
      if (rank < bestDist) {
        best = p.id;
        bestDist = rank;
      }
    });
    if (best !== near.current) {
      near.current = best;
      onNearChange(best);
    }
  });
  return (
    <>
      {STALLS.map((stall) =>
        stall.id === ARCADE_STALL_ID && game ? (
          <Stall key={stall.id} stall={stall} near={near} onSelect={onSelect}>
            <ArcadeCabinet game={game} active={mode === 'play'} state={state} />
          </Stall>
        ) : stall.projects ? (
          <ProjectsBooth key={stall.id} stall={stall} near={near} onSelect={onSelect} />
        ) : (
          <Stall key={stall.id} stall={stall} near={near} onSelect={onSelect} />
        )
      )}
      <SocialsBoard near={near} onSelect={onSelectSocials} />
      <ZenCorner near={near} onSelect={onSelectZen} />
      <TwinPavilion near={near} onSelect={onSelectTwin} />
    </>
  );
}
