import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';

// Everything here is built from simple low-poly shapes in code, so the arcade
// loads with no model files. A Blender .glb can later replace <Cabinet> or
// <Room> without touching the game or the camera.

const PURPLE = '#790ECB';
const PURPLE_LIGHT = '#B87FF0';
const CABINET_BODY = '#141018';
const CABINET_PANEL = '#1E1A24';

// Cabinet layout (metres). The screen is portrait, matching the game's 480x800.
export const SCREEN_H = 0.62;
export const SCREEN_W = SCREEN_H * 0.6;
const SCREEN_TILT = -0.16; // leans back a little, like a real cabinet monitor
export const SCREEN_CENTER = new THREE.Vector3(0, 1.42, 0.13);
export const SCREEN_NORMAL = new THREE.Vector3(0, Math.sin(-SCREEN_TILT), Math.cos(SCREEN_TILT)).normalize();
const ROOM_VIEW = { position: new THREE.Vector3(0.9, 1.65, 3.6), target: new THREE.Vector3(0, 1.2, 0) };

// Side panel silhouette, in the x/y plane (x = depth from front, y = height).
const sideShape = () => {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(0.62, 0);
  s.lineTo(0.62, 2.0);
  s.lineTo(0.18, 2.0);
  s.lineTo(0.1, 1.78); // marquee overhang
  s.lineTo(0.2, 1.72);
  s.lineTo(0.3, 1.1); // screen recess
  s.lineTo(0.02, 0.98); // control deck lip
  s.lineTo(0.02, 0.9);
  s.lineTo(0.06, 0.86);
  s.lineTo(0.06, 0);
  s.closePath();
  return s;
};

const makeTextTexture = (draw, width, height) => {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  draw(c.getContext('2d'), width, height);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
};

function Marquee() {
  const texture = useMemo(
    () =>
      makeTextTexture(
        (ctx, w, h) => {
          const g = ctx.createLinearGradient(0, 0, w, 0);
          g.addColorStop(0, '#2a0650');
          g.addColorStop(0.5, PURPLE);
          g.addColorStop(1, '#2a0650');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, w, h);
          ctx.font = 'bold 76px Arial';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.shadowColor = '#ffffff';
          ctx.shadowBlur = 18;
          ctx.fillStyle = '#ffffff';
          ctx.fillText('CAR LANES', w / 2, h / 2 + 4);
        },
        512,
        128
      ),
    []
  );
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <mesh position={[0, 1.86, 0.2]} rotation={[0.08, 0, 0]}>
      <planeGeometry args={[0.66, 0.2]} />
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  );
}

// The live game screen: the game's offscreen canvas as a texture, redrawn and
// re-uploaded every frame. Unlit, so it glows like a monitor. `live`, if
// given, is asked each frame whether to animate at all (the garden's cabinet
// rests while the visitor is far away).
function Screen({ game, active, live }) {
  const texture = useMemo(() => {
    const tex = new THREE.CanvasTexture(game.canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }, [game]);
  useEffect(() => () => texture.dispose(), [texture]);

  useFrame((_, delta) => {
    if (live && !active && !live()) return;
    // A run in progress freezes while the visitor is away from the cabinet;
    // the start screen, crashes and confetti keep animating as an attract loop.
    if (active || game.getState() !== 'playing') game.step(delta * 1000);
    game.draw();
    texture.needsUpdate = true;
  });

  return (
    <group position={SCREEN_CENTER} rotation={[SCREEN_TILT, 0, 0]}>
      <mesh position={[0, 0, -0.012]}>
        <boxGeometry args={[SCREEN_W + 0.1, SCREEN_H + 0.1, 0.02]} />
        <meshStandardMaterial color="#050505" roughness={0.4} />
      </mesh>
      <mesh>
        <planeGeometry args={[SCREEN_W, SCREEN_H]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
    </group>
  );
}

function ControlDeck() {
  return (
    <group position={[0, 0.98, 0.38]} rotation={[-0.22, 0, 0]}>
      <mesh>
        <boxGeometry args={[0.66, 0.04, 0.3]} />
        <meshStandardMaterial color={CABINET_PANEL} roughness={0.6} />
      </mesh>
      {/* joystick */}
      <mesh position={[-0.15, 0.06, 0]}>
        <cylinderGeometry args={[0.008, 0.008, 0.1, 8]} />
        <meshStandardMaterial color="#222" metalness={0.6} roughness={0.3} />
      </mesh>
      <mesh position={[-0.15, 0.12, 0]}>
        <sphereGeometry args={[0.026, 16, 12]} />
        <meshStandardMaterial color="#d22" roughness={0.35} />
      </mesh>
      {/* buttons */}
      {[
        [0.06, PURPLE_LIGHT],
        [0.13, '#FFD700'],
        [0.2, '#00d26a'],
      ].map(([x, color]) => (
        <mesh key={x} position={[x, 0.025, 0]}>
          <cylinderGeometry args={[0.022, 0.022, 0.02, 16]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.35} roughness={0.4} />
        </mesh>
      ))}
    </group>
  );
}

export function Cabinet({ game, active, live, onSelect, position = [0, 0, 0], rotation = [0, 0, 0], scale = 1, dim = false }) {
  const side = useMemo(() => new THREE.ExtrudeGeometry(sideShape(), { depth: 0.04, bevelEnabled: false }), []);
  const outline = useMemo(() => new THREE.BufferGeometry().setFromPoints(sideShape().getPoints()), []);
  useEffect(
    () => () => {
      side.dispose();
      outline.dispose();
    },
    [side, outline]
  );

  const handleClick = (e) => {
    if (!onSelect) return;
    e.stopPropagation();
    onSelect();
  };
  const setCursor = (value) => () => {
    if (onSelect) document.body.style.cursor = value;
  };

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      onClick={handleClick}
      onPointerOver={setCursor('pointer')}
      onPointerOut={setCursor('auto')}
    >
      {/* side panels: the profile is drawn front-to-back along +x, so rotate it to run along -z */}
      {[-0.35, 0.31].map((x) => (
        <mesh key={x} geometry={side} position={[x, 0, 0.32]} rotation={[0, Math.PI / 2, 0]}>
          <meshStandardMaterial color={CABINET_BODY} roughness={0.7} />
        </mesh>
      ))}
      {/* neon outline traced around the outside of each side panel */}
      {!dim &&
        [-0.352, 0.352].map((x) => (
          <lineLoop key={x} geometry={outline} position={[x, 0, 0.32]} rotation={[0, Math.PI / 2, 0]}>
            <lineBasicMaterial color={PURPLE_LIGHT} toneMapped={false} />
          </lineLoop>
        ))}
      {/* body */}
      <mesh position={[0, 0.43, 0]}>
        <boxGeometry args={[0.62, 0.86, 0.52]} />
        <meshStandardMaterial color={CABINET_PANEL} roughness={0.6} />
      </mesh>
      {/* coin door */}
      <mesh position={[0, 0.5, 0.265]}>
        <boxGeometry args={[0.22, 0.16, 0.01]} />
        <meshStandardMaterial color="#333" metalness={0.7} roughness={0.35} />
      </mesh>
      {[-0.045, 0.045].map((x) => (
        <mesh key={x} position={[x, 0.52, 0.272]}>
          <boxGeometry args={[0.012, 0.05, 0.004]} />
          <meshBasicMaterial color={dim ? '#3a1a1a' : '#ff3b3b'} toneMapped={false} />
        </mesh>
      ))}
      {/* upper back and roof */}
      <mesh position={[0, 1.38, -0.13]}>
        <boxGeometry args={[0.62, 1.1, 0.26]} />
        <meshStandardMaterial color={CABINET_BODY} roughness={0.7} />
      </mesh>
      <mesh position={[0, 1.99, 0.02]}>
        <boxGeometry args={[0.7, 0.03, 0.6]} />
        <meshStandardMaterial color={CABINET_BODY} roughness={0.7} />
      </mesh>
      <ControlDeck />
      {game ? (
        <>
          <Screen game={game} active={active} live={live} />
          <Marquee />
        </>
      ) : (
        <group position={SCREEN_CENTER} rotation={[SCREEN_TILT, 0, 0]}>
          <mesh>
            <planeGeometry args={[SCREEN_W + 0.06, SCREEN_H + 0.06]} />
            <meshStandardMaterial color="#07060a" roughness={0.2} metalness={0.3} />
          </mesh>
        </group>
      )}
    </group>
  );
}

const floorTexture = () => {
  const tex = makeTextTexture(
    (ctx, w, h) => {
      ctx.fillStyle = '#0d0b12';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#16121e';
      ctx.fillRect(0, 0, w / 2, h / 2);
      ctx.fillRect(w / 2, h / 2, w / 2, h / 2);
    },
    64,
    64
  );
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(12, 12);
  tex.magFilter = THREE.NearestFilter;
  return tex;
};

const blobShadowTexture = () =>
  makeTextTexture(
    (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(0,0,0,0.75)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    },
    64,
    64
  );

// Neon "ARCADE" sign on the back wall: tube-style lettering drawn once to a
// canvas (layered glow, then a white-hot core), with a faint neon flicker.
const NEON_BLUE = '#1ec8ff';

function NeonSign() {
  const material = useRef();
  const glow = useRef();
  const texture = useMemo(
    () =>
      makeTextTexture(
        (ctx, w, h) => {
          ctx.font = 'bold 150px Arial';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const x = w / 2;
          const y = h / 2 + 6;
          ctx.lineJoin = 'round';
          // wide soft halo, then tighter glow, then the tube itself
          [[60, 14], [30, 10], [12, 8]].forEach(([blur, width]) => {
            ctx.shadowColor = NEON_BLUE;
            ctx.shadowBlur = blur;
            ctx.strokeStyle = NEON_BLUE;
            ctx.lineWidth = width;
            ctx.strokeText('ARCADE', x, y);
          });
          ctx.shadowBlur = 0;
          ctx.strokeStyle = '#d8f6ff';
          ctx.lineWidth = 3;
          ctx.strokeText('ARCADE', x, y);
        },
        1024,
        256
      ),
    []
  );
  useEffect(() => () => texture.dispose(), [texture]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    // mostly steady, with a brief stutter every few seconds
    const stutter = t % 7 > 6.75 && Math.sin(t * 90) > 0 ? 0.55 : 1;
    const level = (0.94 + Math.sin(t * 2.1) * 0.03 + Math.sin(t * 13.7) * 0.02) * stutter;
    if (material.current) material.current.opacity = level;
    if (glow.current) glow.current.intensity = 2.2 * level;
  });

  return (
    <group position={[0, 2.55, -0.86]}>
      <mesh>
        <planeGeometry args={[2.4, 0.6]} />
        <meshBasicMaterial
          ref={material}
          map={texture}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </mesh>
      {/* the sign's light washing the wall and the cabinet tops */}
      <pointLight ref={glow} position={[0, 0, 0.5]} distance={3.2} color={NEON_BLUE} />
    </group>
  );
}

function Room() {
  const floor = useMemo(floorTexture, []);
  const shadow = useMemo(blobShadowTexture, []);
  useEffect(
    () => () => {
      floor.dispose();
      shadow.dispose();
    },
    [floor, shadow]
  );

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 1]}>
        <planeGeometry args={[12, 12]} />
        <meshStandardMaterial map={floor} roughness={0.85} />
      </mesh>
      {[[0, 0.3], [-1.25, 0.1], [1.25, 0.1]].map(([x, z]) => (
        <mesh key={x} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.002, z]}>
          <planeGeometry args={[1.2, 1.2]} />
          <meshBasicMaterial map={shadow} transparent depthWrite={false} />
        </mesh>
      ))}
      {/* back and side walls */}
      <mesh position={[0, 2, -0.9]}>
        <planeGeometry args={[12, 4]} />
        <meshStandardMaterial color="#16121c" roughness={0.95} />
      </mesh>
      <mesh position={[-3.2, 2, 1]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[6, 4]} />
        <meshStandardMaterial color="#120f17" roughness={0.95} />
      </mesh>
      <mesh position={[3.2, 2, 1]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[6, 4]} />
        <meshStandardMaterial color="#120f17" roughness={0.95} />
      </mesh>
      <NeonSign />
      {/* neon tube along the floor of the back wall */}
      <mesh position={[0, 0.06, -0.88]}>
        <boxGeometry args={[6, 0.02, 0.02]} />
        <meshBasicMaterial color={PURPLE} toneMapped={false} />
      </mesh>
      {[-2.4, 2.4].map((x) => (
        <mesh key={x} position={[x, 1.6, -0.88]}>
          <boxGeometry args={[0.035, 1.6, 0.035]} />
          <meshBasicMaterial color={x < 0 ? '#00e0ff' : '#ff4fd8'} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

// Glides between the room view and a head-on view that fits the screen to the
// viewport, whatever its shape.
function CameraRig({ active }) {
  const { camera, size } = useThree();
  const target = useRef(ROOM_VIEW.target.clone());
  const playView = useMemo(() => {
    const fov = THREE.MathUtils.degToRad(camera.fov);
    const aspect = size.width / size.height;
    const fitH = (SCREEN_H * 1.24) / 2 / Math.tan(fov / 2);
    const fitW = (SCREEN_W * 1.24) / 2 / (Math.tan(fov / 2) * aspect);
    const distance = Math.max(fitH, fitW);
    return {
      position: SCREEN_CENTER.clone().addScaledVector(SCREEN_NORMAL, distance),
      target: SCREEN_CENTER.clone(),
    };
  }, [camera.fov, size.width, size.height]);

  // On tall, narrow screens step back so the cabinet and the ARCADE sign fit.
  const roomView = useMemo(() => {
    const aspect = size.width / size.height;
    const k = THREE.MathUtils.clamp(0.8 / aspect, 1, 2.2);
    if (k === 1) return ROOM_VIEW;
    const target = ROOM_VIEW.target.clone().setY(1.45);
    return { position: target.clone().add(ROOM_VIEW.position.clone().sub(target).multiplyScalar(k)), target };
  }, [size.width, size.height]);

  useFrame((state, delta) => {
    const view = active ? playView : roomView;
    const t = 1 - Math.exp(-delta * 3.2);
    let px = view.position.x;
    let py = view.position.y;
    if (!active) {
      // a gentle idle sway in the room so the scene feels alive
      const s = state.clock.elapsedTime;
      px += Math.sin(s * 0.35) * 0.25;
      py += Math.sin(s * 0.5) * 0.04;
    }
    camera.position.x += (px - camera.position.x) * t;
    camera.position.y += (py - camera.position.y) * t;
    camera.position.z += (view.position.z - camera.position.z) * t;
    target.current.lerp(view.target, t);
    camera.lookAt(target.current);
  });

  return null;
}

function Lights() {
  return (
    <>
      <ambientLight intensity={0.5} />
      <hemisphereLight args={['#6b4a9a', '#0a0810', 0.6]} />
      <spotLight position={[0, 3.6, 1.6]} angle={0.55} penumbra={0.6} intensity={18} distance={7} color="#ffffff" />
      {/* screen glow spilling onto the deck and floor */}
      <pointLight position={[0, 1.4, 0.7]} intensity={1.6} distance={2.5} color={PURPLE_LIGHT} />
      <pointLight position={[-2.4, 1.6, -0.5]} intensity={1.2} distance={3} color="#00e0ff" />
      <pointLight position={[2.4, 1.6, -0.5]} intensity={1.2} distance={3} color="#ff4fd8" />
    </>
  );
}

export default function ArcadeScene({ game, active, onSelect }) {
  return (
    <>
      <color attach="background" args={['#07060a']} />
      <fog attach="fog" args={['#07060a', 4, 9]} />
      <Lights />
      <Room />
      <Cabinet game={game} active={active} onSelect={onSelect} position={[0, 0, 0]} />
      {/* two unplugged cabinets either side, for a sense of place */}
      <Cabinet dim position={[-1.25, 0, -0.15]} rotation={[0, 0.18, 0]} />
      <Cabinet dim position={[1.25, 0, -0.15]} rotation={[0, -0.18, 0]} />
      <CameraRig active={active} />
    </>
  );
}
