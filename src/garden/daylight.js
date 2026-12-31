import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

// Day or evening. One number drives the whole garden: `daylight.evening` goes
// from 0 (day) to 1 (evening), and everything that changes (sky, sun, fog,
// lanterns, pond, petals, fireflies) reads it each frame, so it all fades
// together. The page sets where it's heading.

const FADE = 3; // seconds from one to the other
const KEY = 'garden-light';
const DAY_FROM = 6;
const DAY_TO = 18;

export const daylight = { evening: 1 };
let progress = 1;
let target = 1;

export const setEvening = (evening, { instantly = false } = {}) => {
  target = evening ? 1 : 0;
  if (instantly) {
    progress = target;
    daylight.evening = target;
  }
};

// What the visitor chose last time, or else what their clock says.
export const startsInEvening = (now = new Date()) => {
  try {
    const saved = window.localStorage.getItem(KEY);
    if (saved) return saved === 'evening';
  } catch (e) {
    // storage can be blocked: go by the clock
  }
  const hour = now.getHours();
  return hour < DAY_FROM || hour >= DAY_TO;
};
export const rememberEvening = (evening) => {
  try {
    window.localStorage.setItem(KEY, evening ? 'evening' : 'day');
  } catch (e) {
    // not remembered, and that's fine
  }
};

export const mix = (day, evening) => day + (evening - day) * daylight.evening;

// A lantern's light box: plain paper by day, glowing by evening.
const PAPER = new THREE.Color('#cfc4ae');
const GLOW = new THREE.Color('#ffb85c');
export const lanternColor = (color) => color.copy(PAPER).lerp(GLOW, daylight.evening);

// Moves the fade along. Mounted first in the scene, so everything else reads
// this frame's value.
export function DaylightClock() {
  useFrame((_, delta) => {
    if (progress === target) return;
    const step = Math.min(delta, 0.05) / FADE;
    progress = target > progress ? Math.min(target, progress + step) : Math.max(target, progress - step);
    daylight.evening = THREE.MathUtils.smoothstep(progress, 0, 1);
  });
  return null;
}
