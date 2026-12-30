import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { SPAWN, ZEN, groundHeight, isBlocked } from './layout';
import { walkerHead } from './occlusion';
import { arcadeScreen } from './ArcadeStall';

const SPEED = 4.2; // m/s
const JUMP_SPEED = 4.6; // m/s up: about 0.9 m high, 0.75 s in the air
const GRAVITY = 12;
const TURN_RATE = 12;
const ARRIVE_DISTANCE = 0.18;

const PURPLE = '#790ECB';

// Moves the walker one frame by (dx, dz). If that's blocked, it tries
// steering a little to either side (up to about 80°), so it walks round small
// obstacles like lanterns and rocks instead of stopping dead, then falls back
// to sliding along one axis.
const STEER_ANGLES = [0.45, -0.45, 0.9, -0.9, 1.4, -1.4];
const moveWithCollisions = (pos, dx, dz) => {
  if (!isBlocked(pos.x + dx, pos.z + dz)) {
    pos.x += dx;
    pos.z += dz;
    return true;
  }
  for (const a of STEER_ANGLES) {
    const c = Math.cos(a);
    const sn = Math.sin(a);
    const rx = dx * c - dz * sn;
    const rz = dx * sn + dz * c;
    if (!isBlocked(pos.x + rx, pos.z + rz)) {
      pos.x += rx;
      pos.z += rz;
      return true;
    }
  }
  if (dx && !isBlocked(pos.x + dx, pos.z)) {
    pos.x += dx;
    return true;
  }
  if (dz && !isBlocked(pos.x, pos.z + dz)) {
    pos.z += dz;
    return true;
  }
  return false;
};

// A small low-poly figure: legs and arms swing while walking, body bobs.
function Figure({ parts }) {
  return (
    <group>
      {/* legs */}
      {[-0.1, 0.1].map((x, i) => (
        <group key={x} position={[x, 0.55, 0]} ref={(el) => (parts.current[`leg${i}`] = el)}>
          <mesh position={[0, -0.27, 0]}>
            <boxGeometry args={[0.13, 0.55, 0.14]} />
            <meshStandardMaterial color="#2b2b38" roughness={0.8} />
          </mesh>
        </group>
      ))}
      <group ref={(el) => (parts.current.body = el)}>
        {/* torso */}
        <mesh position={[0, 0.85, 0]}>
          <boxGeometry args={[0.38, 0.55, 0.22]} />
          <meshStandardMaterial color={PURPLE} roughness={0.7} />
        </mesh>
        {/* arms */}
        {[-0.25, 0.25].map((x, i) => (
          <group key={x} position={[x, 1.08, 0]} ref={(el) => (parts.current[`arm${i}`] = el)}>
            <mesh position={[0, -0.24, 0]}>
              <boxGeometry args={[0.1, 0.48, 0.12]} />
              <meshStandardMaterial color="#9b3fe8" roughness={0.7} />
            </mesh>
          </group>
        ))}
        {/* head */}
        <mesh position={[0, 1.33, 0]}>
          <icosahedronGeometry args={[0.17, 1]} />
          <meshStandardMaterial color="#c99a74" roughness={0.8} flatShading />
        </mesh>
        <mesh position={[0, 1.43, -0.02]}>
          <icosahedronGeometry args={[0.16, 1]} />
          <meshStandardMaterial color="#1d1712" roughness={0.9} flatShading />
        </mesh>
      </group>
      {/* soft shadow */}
      <mesh ref={(el) => (parts.current.shadow = el)} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <circleGeometry args={[0.32, 16]} />
        <meshBasicMaterial color="#000" transparent opacity={0.25} depthWrite={false} />
      </mesh>
    </group>
  );
}

// state: a shared ref the page fills with { keys, target } and reads { position }.
export default function Walker({ state }) {
  const group = useRef();
  const parts = useRef({});
  const facing = useRef(Math.PI); // face north, into the garden
  const phase = useRef(0);
  const stuckFor = useRef(0);
  const jumpY = useRef(0);
  const vy = useRef(0);
  const progress = useRef({ target: null, best: Infinity });
  const sit = useRef(0); // 0 standing, 1 seated on the zen cushion

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const s = state.current;
    const pos = s.position;
    const { keys } = s;
    // while playing the cabinet the walker stands still; while sitting it
    // walks itself to the cushion (the page sets the target)
    if (s.mode === 'play') s.target = null;

    // Keys move relative to the camera: up walks away from it, left and
    // right go sideways across the screen.
    const fwd = (keys.up ? 1 : 0) - (keys.down ? 1 : 0);
    const side = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    const yaw = s.camYaw;
    let dx = fwd * Math.sin(yaw) - side * Math.cos(yaw);
    let dz = fwd * Math.cos(yaw) + side * Math.sin(yaw);
    if (dx || dz) {
      s.target = null;
      s.focus = null;
    }
    else if (s.target) {
      dx = s.target.x - pos.x;
      dz = s.target.z - pos.z;
      if (Math.hypot(dx, dz) < ARRIVE_DISTANCE) {
        s.target = s.nextTarget || null; // a detour goes on to its second leg
        s.nextTarget = null;
        dx = dz = 0;
      }
    }

    let moving = false;
    const len = Math.hypot(dx, dz);
    s.moveDir = len > 0 ? { x: dx / len, z: dz / len } : null;
    if (len > 0) {
      const step = Math.min(SPEED * delta, s.target ? len : Infinity);
      const moved = moveWithCollisions(pos, (dx / len) * step, (dz / len) * step);
      moving = moved;
      // Give up on a click target we can't reach (e.g. inside the pond):
      // stop once we've gone half a second without getting any closer.
      if (s.target) {
        if (s.target !== progress.current.target) {
          progress.current = { target: s.target, best: len };
          stuckFor.current = 0;
        }
        if (len < progress.current.best - 0.05) {
          progress.current.best = len;
          stuckFor.current = 0;
        } else stuckFor.current += delta;
        if (stuckFor.current > 0.5) {
          s.target = s.nextTarget || null;
          s.nextTarget = null;
          stuckFor.current = 0;
        }
      }
      const want = Math.atan2(dx, dz);
      let diff = want - facing.current;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      facing.current += diff * Math.min(1, delta * TURN_RATE);
    }
    s.moving = moving;

    // Jump: Space (or the jump button) launches only from the ground. Jumps
    // are for fun; collisions stay on the ground plane, so you can't hop over
    // rocks or the fence.
    if (s.jumpRequest) {
      s.jumpRequest = false;
      if (jumpY.current === 0) vy.current = JUMP_SPEED;
    }
    if (jumpY.current > 0 || vy.current > 0) {
      vy.current -= GRAVITY * delta;
      jumpY.current = Math.max(0, jumpY.current + vy.current * delta);
      if (jumpY.current === 0) vy.current = 0;
    }
    const airborne = jumpY.current > 0;
    s.jumpHeight = jumpY.current; // the ball reads it: you can hop over it

    // Sitting: once at the cushion (or if the walk there was blocked), settle
    // onto it facing the bonsai.
    const atCushion = Math.hypot(pos.x - ZEN.cushion.x, pos.z - ZEN.cushion.z) < 0.25;
    if (s.mode === 'sit' && !s.target && !atCushion) {
      pos.x += (ZEN.cushion.x - pos.x) * Math.min(1, delta * 4);
      pos.z += (ZEN.cushion.z - pos.z) * Math.min(1, delta * 4);
    }
    const seated = s.mode === 'sit' && !s.target && atCushion;
    sit.current += ((seated ? 1 : 0) - sit.current) * Math.min(1, delta * 5);
    const k = sit.current;

    // after walking to a stall, turn to face it
    if (!moving && !s.target && s.focus) {
      const want = Math.atan2(s.focus.x - pos.x, s.focus.z - pos.z);
      let diff = want - facing.current;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      facing.current += diff * Math.min(1, delta * 8);
    }

    // walk cycle
    phase.current += moving ? delta * 10 : 0;
    const swing = moving ? Math.sin(phase.current) * 0.6 : 0;
    const p = parts.current;
    const ease = (obj, value) => {
      if (obj) obj.rotation.x += (value - obj.rotation.x) * Math.min(1, delta * 14);
    };
    // in the air: legs tuck, arms go up
    // seated: legs forward, hands resting on the knees
    ease(p.leg0, k > 0.5 ? -1.45 : airborne ? -0.7 : swing);
    ease(p.leg1, k > 0.5 ? -1.45 : airborne ? 0.4 : -swing);
    ease(p.arm0, k > 0.5 ? -0.6 : airborne ? -2.6 : -swing * 0.8);
    ease(p.arm1, k > 0.5 ? -0.6 : airborne ? -2.6 : swing * 0.8);
    if (p.body) p.body.position.y = moving && !airborne ? Math.abs(Math.sin(phase.current)) * 0.05 : 0;

    const g = group.current;
    // seated, the hips drop onto the cushion (about 0.23 m up)
    g.position.set(pos.x, groundHeight(pos.x, pos.z) + jumpY.current - k * 0.32, pos.z);
    if (p.shadow) {
      // the shadow stays on the ground and shrinks as the walker rises
      p.shadow.position.y = 0.02 - jumpY.current + k * 0.32;
      p.shadow.scale.setScalar(1 - Math.min(0.5, jumpY.current * 0.5));
    }
    walkerHead.set(pos.x, g.position.y + 1.2, pos.z);
    g.rotation.y = facing.current;
  });

  return (
    <group ref={group} position={[SPAWN.x, 0, SPAWN.z]}>
      <Figure parts={parts} />
    </group>
  );
}

// Third-person camera that follows behind the walker. It turns to follow the
// direction of travel, except when the walker heads back toward it, so walking
// "down" doesn't spin the view. It starts high above the gate for a short reveal.
const CAMERA_DISTANCE = 7.4;
const CAMERA_HEIGHT = 4.6;

// Sitting on the zen lawn: a calm view from behind and to one side of the
// cushion, looking past you to the bonsai, drifting very slowly. The chant
// panel covers the right side on wide screens and the bottom on narrow ones,
// so the view is aimed to keep you and the bonsai in the clear part.
const sitView = (time, width, out, look) => {
  const sheet = width <= 720; // the panel is a bottom sheet (see ChantPanel)
  const dx = ZEN.bonsai.x - ZEN.cushion.x;
  const dz = ZEN.bonsai.z - ZEN.cushion.z;
  const toBonsai = Math.atan2(dx, dz);
  const a = toBonsai + Math.PI + (sheet ? 0.3 : 0.75) + Math.sin(time * 0.07) * (sheet ? 0.1 : 0.18);
  const d = sheet ? 6.8 : 4.6;
  out.set(ZEN.cushion.x + Math.sin(a) * d, sheet ? 4.2 : 2.4, ZEN.cushion.z + Math.cos(a) * d);
  look.set(ZEN.cushion.x + dx * 0.4, 0.75, ZEN.cushion.z + dz * 0.4);
  if (sheet) {
    look.y -= 2.1; // aim low, so the scene sits in the top half
  } else {
    // aim to the right, so the scene sits left of the panel
    const fx = look.x - out.x;
    const fz = look.z - out.z;
    const len = Math.hypot(fx, fz);
    look.x += (-fz / len) * 1.3;
    look.z += (fx / len) * 1.3;
  }
};

// Playing the arcade stall's cabinet: head-on to its screen, at the distance
// that fits the screen to the viewport.
const playView = (camera, aspect, out, look) => {
  const fov = THREE.MathUtils.degToRad(camera.fov);
  const fitH = (arcadeScreen.height * 1.24) / 2 / Math.tan(fov / 2);
  const fitW = (arcadeScreen.width * 1.24) / 2 / (Math.tan(fov / 2) * aspect);
  out.copy(arcadeScreen.center).addScaledVector(arcadeScreen.normal, Math.max(fitH, fitW));
  look.copy(arcadeScreen.center);
};

export function FollowCamera({ state }) {
  const { camera, size } = useThree();
  const look = useRef(new THREE.Vector3(SPAWN.x, 1, SPAWN.z - 2));
  const started = useRef(false);
  const desired = useRef(new THREE.Vector3());
  const lookTarget = useRef(new THREE.Vector3());

  useFrame(({ clock }, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const s = state.current;
    const pos = s.position;
    const aspect = size.width / size.height;
    // pull back further on tall, narrow screens so the path ahead stays in view
    const pull = aspect < 1 ? 1 + (1 - aspect) * 0.8 : 1;

    if (s.mode === 'play' && arcadeScreen) {
      playView(camera, aspect, desired.current, lookTarget.current);
      const t = 1 - Math.exp(-delta * 4);
      camera.position.lerp(desired.current, t);
      look.current.lerp(lookTarget.current, t);
      camera.lookAt(look.current);
      return;
    }
    if (s.mode === 'sit') {
      sitView(clock.elapsedTime, size.width, desired.current, lookTarget.current);
      const t = 1 - Math.exp(-delta * 1.6);
      camera.position.lerp(desired.current, t);
      look.current.lerp(lookTarget.current, t);
      camera.lookAt(look.current);
      return;
    }

    if (s.moveDir) {
      const fx = Math.sin(s.camYaw);
      const fz = Math.cos(s.camYaw);
      const toward = s.moveDir.x * fx + s.moveDir.z * fz;
      // follow the heading unless walking back toward the camera
      if (toward > -0.35) {
        const want = Math.atan2(s.moveDir.x, s.moveDir.z);
        let diff = want - s.camYaw;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        s.camYaw += diff * Math.min(1, delta * (s.target ? 2.4 : 1.6));
      }
    }

    if (!s.moveDir && !s.target && s.focus) {
      const want = Math.atan2(s.focus.x - pos.x, s.focus.z - pos.z);
      let diff = want - s.camYaw;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      s.camYaw += diff * Math.min(1, delta * 2.2);
    }

    const fx = Math.sin(s.camYaw);
    const fz = Math.cos(s.camYaw);
    const ground = groundHeight(pos.x, pos.z);
    desired.current.set(pos.x - fx * CAMERA_DISTANCE * pull, ground + CAMERA_HEIGHT * pull, pos.z - fz * CAMERA_DISTANCE * pull);
    lookTarget.current.set(pos.x + fx * 2.2, ground + 0.9, pos.z + fz * 2.2);

    if (!started.current) {
      camera.position.set(pos.x, 24, pos.z + 20);
      started.current = true;
    }
    const t = 1 - Math.exp(-delta * 3.2);
    camera.position.lerp(desired.current, t);
    look.current.lerp(lookTarget.current, t);
    camera.lookAt(look.current);
  });

  return null;
}
