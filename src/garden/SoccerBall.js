import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { BRIDGE, COLLIDERS, GOAL, POND, WALKER_RADIUS, WALK_LIMIT, groundHeight, onBridge } from './layout';

// A little soccer ball by the gate path. Walk into it to kick it: the harder
// you're moving, the further it goes. It rolls, slows on the gravel, bounces
// off stalls, trees, lanterns, the pond's rim and the fence, and rolls over
// the bridge. Jump and you can hop over it.

const R = 0.2;
const START = { x: 2.3, z: 13.2 };
const FRICTION = 1.6; // per second, while rolling
const BOUNCE = 0.55; // speed kept off an obstacle
const GRAVITY = 14;
const LIMIT = WALK_LIMIT + 0.3;

// A low-poly ball: an icosphere whose faces round the 12 icosahedron corners
// are black, giving the twelve pentagon patches of a classic ball.
const ballGeometry = () => {
  const g = new THREE.IcosahedronGeometry(R, 2).toNonIndexed();
  const corners = new THREE.IcosahedronGeometry(1, 0).toNonIndexed();
  const dirs = [];
  const v = new THREE.Vector3();
  for (let i = 0; i < corners.attributes.position.count; i++) {
    v.fromBufferAttribute(corners.attributes.position, i).normalize();
    if (!dirs.some((d) => d.distanceTo(v) < 1e-3)) dirs.push(v.clone());
  }
  const pos = g.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (let f = 0; f < pos.count; f += 3) {
    a.fromBufferAttribute(pos, f);
    b.fromBufferAttribute(pos, f + 1);
    c.fromBufferAttribute(pos, f + 2);
    const center = a.add(b).add(c).normalize();
    const dark = dirs.some((d) => d.dot(center) > 0.93);
    const shade = dark ? 0.08 : 0.95;
    for (let k = 0; k < 3; k++) colors.set([shade, shade, shade], (f + k) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
};

export default function SoccerBall({ state, onGoal }) {
  const ball = useRef();
  const shadow = useRef();
  const geometry = useMemo(ballGeometry, []);
  const material = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, flatShading: true }), []);
  useEffect(() => () => {
    geometry.dispose();
    material.dispose();
  }, [geometry, material]);

  const b = useRef({ x: START.x, z: START.z, y: 0, vx: 0, vz: 0, vy: 0 });
  const lastWalker = useRef(null);
  const spin = useMemo(() => ({ axis: new THREE.Vector3(), q: new THREE.Quaternion() }), []);

  const step = (dt) => {
    const p = b.current;
    const s = state.current;
    const w = s.position;

    // the walker's velocity, from how far it moved since the last step
    const last = lastWalker.current || { x: w.x, z: w.z };
    const wvx = (w.x - last.x) / dt;
    const wvz = (w.z - last.z) / dt;
    lastWalker.current = { x: w.x, z: w.z };

    // kick: the walker's feet touch the ball (unless it's jumping over it)
    const dx = p.x - w.x;
    const dz = p.z - w.z;
    const dist = Math.hypot(dx, dz);
    const reach = R + WALKER_RADIUS * 0.8;
    if (dist < reach && (s.jumpHeight || 0) < R * 1.5 && s.mode === 'walk') {
      const nx = dist > 1e-4 ? dx / dist : Math.sin(s.camYaw);
      const nz = dist > 1e-4 ? dz / dist : Math.cos(s.camYaw);
      p.x = w.x + nx * reach;
      p.z = w.z + nz * reach;
      const toward = wvx * nx + wvz * nz; // how fast the walker moves into it
      if (toward > 0.3) {
        const kick = Math.min(8, 1.8 + toward * 1.3);
        p.vx = nx * kick + wvx * 0.25;
        p.vz = nz * kick + wvz * 0.25;
        if (toward > 2.5 && p.y < 0.01) p.vy = 1.6 + Math.random() * 1.2; // a lofted kick
      } else {
        // a nudge: just don't let it pass through the walker
        const vn = p.vx * nx + p.vz * nz;
        if (vn < 0) {
          p.vx -= vn * nx;
          p.vz -= vn * nz;
        }
      }
    }

    p.x += p.vx * dt;
    p.z += p.vz * dt;

    // up and down: falls back to the ground (or the bridge) and bounces
    const floor = groundHeight(p.x, p.z);
    p.vy -= GRAVITY * dt;
    p.y += p.vy * dt;
    if (p.y <= floor) {
      p.y = floor;
      p.vy = p.vy < -1 ? -p.vy * 0.45 : 0;
    }
    if (p.y <= floor + 0.001) {
      const k = Math.exp(-FRICTION * dt);
      p.vx *= k;
      p.vz *= k;
      if (Math.hypot(p.vx, p.vz) < 0.05) p.vx = p.vz = 0;
    }

    // fence
    if (Math.abs(p.x) > LIMIT) {
      p.x = Math.sign(p.x) * LIMIT;
      p.vx = -p.vx * BOUNCE;
    }
    if (Math.abs(p.z) > LIMIT) {
      p.z = Math.sign(p.z) * LIMIT;
      p.vz = -p.vz * BOUNCE;
    }
    // round obstacles, and the pond's rim (from either side of the bridge)
    const bounceOff = (cx, cz, r, keep = BOUNCE) => {
      const ox = p.x - cx;
      const oz = p.z - cz;
      const d = Math.hypot(ox, oz);
      if (d >= r + R || d < 1e-4) return;
      const nx = ox / d;
      const nz = oz / d;
      p.x = cx + nx * (r + R);
      p.z = cz + nz * (r + R);
      const vn = p.vx * nx + p.vz * nz;
      if (vn < 0) {
        p.vx -= (1 + keep) * vn * nx;
        p.vz -= (1 + keep) * vn * nz;
      }
    };
    for (const c of COLLIDERS) bounceOff(c.x, c.z, c.r, c.soft ? 0.08 : BOUNCE); // the net swallows the ball
    if (!onBridge(p.x, p.z) && Math.abs(p.z) > BRIDGE.halfWidth - 0.05) bounceOff(POND.x, POND.z, POND.r);
    // the bridge has rails: keep it on the deck
    if (Math.abs(p.x) < BRIDGE.halfLength - 0.3 && Math.abs(p.z) > BRIDGE.halfWidth - R && Math.abs(p.z) < BRIDGE.halfWidth + R) {
      p.z = Math.sign(p.z) * (BRIDGE.halfWidth - R);
      p.vz = -p.vz * BOUNCE;
    }

    // goal: the whole ball over the line, between the posts, inside the net
    if (p.resetIn > 0) {
      p.resetIn -= dt;
      if (p.resetIn <= 0) Object.assign(p, { x: GOAL.spot.x, z: GOAL.spot.z, y: 0, vx: 0, vz: 0, vy: 0 });
    } else {
      const g = GOAL.toLocal(p.x, p.z);
      if (g.out < -R && g.out > -GOAL.depth && Math.abs(g.across) < GOAL.width / 2 && p.y < GOAL.height) {
        p.resetIn = 2.6; // then the ball comes back to the spot
        if (onGoal) onGoal();
      }
    }

    if (!Number.isFinite(p.x + p.z + p.y)) Object.assign(p, { x: START.x, z: START.z, y: 0, vx: 0, vz: 0, vy: 0 });
    s.ball = p;
  };

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    // small steps, so a hard kick can't tunnel through a lantern
    const n = Math.ceil(delta / (1 / 120));
    for (let i = 0; i < n; i++) step(delta / n);
    const p = b.current;
    if (ball.current) {
      ball.current.position.set(p.x, p.y + R, p.z);
      const speed = Math.hypot(p.vx, p.vz);
      if (speed > 0.01) {
        // roll: turn about the axis across the direction of travel
        spin.axis.set(p.vz, 0, -p.vx).normalize();
        spin.q.setFromAxisAngle(spin.axis, (speed * delta) / R);
        ball.current.quaternion.premultiply(spin.q);
      }
    }
    if (shadow.current) {
      const floor = groundHeight(p.x, p.z);
      shadow.current.position.set(p.x, floor + 0.015, p.z);
      shadow.current.scale.setScalar(1 / (1 + (p.y - floor) * 1.5));
    }
  });

  return (
    <>
      <mesh ref={ball} geometry={geometry} material={material} position={[START.x, R, START.z]} />
      <mesh ref={shadow} rotation={[-Math.PI / 2, 0, 0]} position={[START.x, 0.015, START.z]}>
        <circleGeometry args={[R * 0.95, 14]} />
        <meshBasicMaterial color="#000" transparent opacity={0.28} depthWrite={false} />
      </mesh>
    </>
  );
}
