import React, { useCallback } from 'react';
import * as THREE from 'three';
import { Cabinet, SCREEN_CENTER, SCREEN_H, SCREEN_NORMAL, SCREEN_W } from '../arcade/ArcadeScene';
import { ARCADE_STALL_ID, STALLS } from './layout';

// The Car Lanes stall holds the same cabinet as /arcade, playable in place.
// Walk up, press Enter (or Play) and the camera moves onto its screen.

export const ARCADE_STALL = STALLS.find((s) => s.id === ARCADE_STALL_ID);

// Where the cabinet stands inside the stall (stall-local metres), set back
// behind where the counter would be, and a touch smaller so it clears the roof.
const CABINET = { y: 0.24, z: -0.35, scale: 0.95 };

// The screen's centre and facing in garden coordinates, for the play camera.
export const arcadeScreen = (() => {
  if (!ARCADE_STALL) return null;
  const f = ARCADE_STALL.facing;
  const localZ = CABINET.z + SCREEN_CENTER.z * CABINET.scale;
  const center = new THREE.Vector3(
    ARCADE_STALL.x + localZ * Math.sin(f),
    CABINET.y + SCREEN_CENTER.y * CABINET.scale,
    ARCADE_STALL.z + localZ * Math.cos(f)
  );
  const normal = new THREE.Vector3(SCREEN_NORMAL.z * Math.sin(f), SCREEN_NORMAL.y, SCREEN_NORMAL.z * Math.cos(f)).normalize();
  return { center, normal, height: SCREEN_H * CABINET.scale, width: SCREEN_W * CABINET.scale };
})();

// Past this distance the cabinet's attract loop rests, so it costs nothing
// while you're on the other side of the garden.
const LIVE_DISTANCE = 14;

export function ArcadeCabinet({ game, active, state }) {
  const live = useCallback(() => {
    const p = state.current.position;
    return Math.hypot(p.x - ARCADE_STALL.x, p.z - ARCADE_STALL.z) < LIVE_DISTANCE;
  }, [state]);
  return <Cabinet game={game} active={active} live={live} position={[0, CABINET.y, CABINET.z]} scale={CABINET.scale} />;
}
