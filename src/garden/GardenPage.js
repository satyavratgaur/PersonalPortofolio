import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import styled, { createGlobalStyle, keyframes } from 'styled-components';
import GardenScene from './GardenScene';
import Walker, { FollowCamera } from './Walker';
import Stalls from './Stalls';
import { SOCIALS_BOARD, SPAWN, STALLS } from './layout';
import { getIcon } from '../assets';

const KEYS = {
  ArrowUp: 'up',
  w: 'up',
  W: 'up',
  ArrowDown: 'down',
  s: 'down',
  S: 'down',
  ArrowLeft: 'left',
  a: 'left',
  A: 'left',
  ArrowRight: 'right',
  d: 'right',
  D: 'right',
};

const FullScreen = createGlobalStyle`
  html, body, #root { height: 100%; }
  body { margin: 0; background: #1b1f45; overflow: hidden; }
`;

const Stage = styled.div`
  position: fixed;
  inset: 0;
  font-family: 'Muli', sans-serif;
  color: #fff;
  user-select: none;
  -webkit-user-select: none;
  touch-action: none;
`;

const rise = keyframes`from { opacity: 0; transform: translate(-50%, 8px); } to { opacity: 1; transform: translate(-50%, 0); }`;

const TopBar = styled.div`
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 18px 22px;
  pointer-events: none;
  & > * { pointer-events: auto; }
`;

const Back = styled.a`
  color: #fff;
  text-decoration: none;
  font-weight: 800;
  font-size: 18px;
  text-shadow: 0 1px 8px rgba(0, 0, 0, 0.35);
  span { font-weight: 600; font-size: 14px; margin-left: 8px; color: #ffd9b0; }
  &:hover span { text-decoration: underline; }
  .short { display: none; }
  b { font-weight: 800; }
  @media (max-width: 480px) {
    .full, .full-name { display: none; }
    .short { display: inline; margin-left: 0; font-size: 16px; color: #fff; }
  }
`;

const Pill = styled.a`
  background: rgba(20, 16, 40, 0.45);
  border: 1px solid rgba(255, 217, 176, 0.45);
  color: #fff;
  font: 700 14px 'Muli', sans-serif;
  padding: 9px 16px;
  border-radius: 999px;
  text-decoration: none;
  backdrop-filter: blur(6px);
  &:hover { background: rgba(20, 16, 40, 0.65); }
`;

const Hint = styled.div`
  position: absolute;
  left: 50%;
  bottom: 26px;
  transform: translateX(-50%);
  max-width: min(92vw, 560px);
  text-align: center;
  font-size: 15px;
  color: rgba(255, 255, 255, 0.85);
  text-shadow: 0 1px 8px rgba(0, 0, 0, 0.5);
  pointer-events: none;
  transition: opacity 600ms;
  kbd {
    display: inline-block;
    min-width: 18px;
    padding: 2px 7px;
    margin: 0 2px;
    border-radius: 6px;
    border: 1px solid rgba(255, 255, 255, 0.4);
    background: rgba(0, 0, 0, 0.25);
    font: 700 12px 'Muli', sans-serif;
    color: #fff;
  }
`;

// Shown when the walker reaches a stall.
const Card = styled.div`
  position: absolute;
  left: 50%;
  bottom: 24px;
  transform: translateX(-50%);
  width: min(92vw, 440px);
  box-sizing: border-box;
  padding: 18px 20px;
  border-radius: 14px;
  background: rgba(30, 20, 18, 0.82);
  border: 1px solid rgba(255, 184, 92, 0.45);
  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.35);
  backdrop-filter: blur(8px);
  animation: ${rise} 260ms ease-out;
  h2 {
    margin: 0;
    font: 700 22px Georgia, 'Times New Roman', serif;
    color: #f4ead8;
  }
  p { margin: 4px 0 0; color: #e8c9a0; font: italic 15px Georgia, serif; }
  ul { display: flex; flex-wrap: wrap; gap: 6px; list-style: none; margin: 12px 0 0; padding: 0; }
  li {
    font: 600 12px 'Muli', sans-serif;
    color: #f4ead8;
    border: 1px solid rgba(232, 201, 160, 0.5);
    border-radius: 999px;
    padding: 3px 10px;
  }
  a {
    display: inline-block;
    margin-top: 14px;
    color: #ffb85c;
    font: 700 14px 'Muli', sans-serif;
    text-decoration: none;
  }
  a:hover { text-decoration: underline; }
`;

// The socials card's links: icon, network and handle, in a two-column grid.
const Socials = styled.ul`
  display: grid !important;
  grid-template-columns: 1fr 1fr;
  gap: 8px !important;
  li { border: 0 !important; padding: 0 !important; }
  a {
    display: flex !important;
    align-items: center;
    gap: 10px;
    margin: 0 !important;
    padding: 8px 10px;
    border-radius: 10px;
    border: 1px solid rgba(232, 201, 160, 0.35);
    color: #f4ead8 !important;
    font: 600 13px 'Muli', sans-serif !important;
  }
  a:hover { border-color: var(--brand); background: rgba(255, 255, 255, 0.06); text-decoration: none !important; }
  svg { flex: none; }
  svg path { fill: #f4ead8; }
  a:hover svg path { fill: var(--brand); }
  span { display: flex; flex-direction: column; line-height: 1.25; }
  b { font: 700 14px 'Muli', sans-serif; color: #fff; }
`;

const JumpButton = styled.button`
  position: absolute;
  right: 18px;
  bottom: 110px; /* clear of the hint, within thumb reach */
  width: 64px;
  height: 64px;
  border-radius: 50%;
  border: 1px solid rgba(255, 217, 176, 0.6);
  background: rgba(20, 16, 40, 0.5);
  color: #fff;
  font: 800 13px 'Muli', sans-serif;
  backdrop-filter: blur(6px);
  touch-action: manipulation;
  &:active { background: rgba(121, 14, 203, 0.55); }
`;

const Debug = styled.pre`
  position: absolute;
  left: 12px;
  bottom: 12px;
  margin: 0;
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(0, 0, 0, 0.6);
  color: #9cff9c;
  font: 12px/1.45 ui-monospace, Menlo, monospace;
  pointer-events: none;
`;

const Loading = styled.div`
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  background: #1b1f45;
  color: rgba(255, 255, 255, 0.7);
  font: 600 15px 'Muli', sans-serif;
  pointer-events: none;
  transition: opacity 700ms;
`;

// ?touch forces the touch layout (tap hint, jump button) for testing on a desktop.
const isTouchDevice = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia('(pointer: coarse)').matches || new URLSearchParams(window.location.search).has('touch'));
const debugEnabled = () => typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('debug');

// Frame rate, memory and draw calls, written straight to the DOM twice a
// second so measuring doesn't itself cause React renders.
function DebugProbe({ output }) {
  const { gl } = useThree();
  const frames = useRef(0);
  const last = useRef(performance.now());
  useFrame(() => {
    frames.current += 1;
    const now = performance.now();
    if (now - last.current < 500 || !output.current) return;
    const fps = (frames.current * 1000) / (now - last.current);
    frames.current = 0;
    last.current = now;
    const mem = performance.memory ? `${Math.round(performance.memory.usedJSHeapSize / 1048576)} MB` : 'n/a (Chrome only)';
    const ready = performance.getEntriesByName('garden-first-frame')[0];
    output.current.textContent = [
      `fps        ${fps.toFixed(0)}`,
      `js heap    ${mem}`,
      `draw calls ${gl.info.render.calls}`,
      `triangles  ${gl.info.render.triangles}`,
      `ready at   ${ready ? `${Math.round(ready.startTime)} ms` : '…'}`,
    ].join('\n');
  });
  return null;
}

export default function GardenPage() {
  const [ready, setReady] = useState(false);
  const [near, setNear] = useState(null);
  const [hasMoved, setHasMoved] = useState(false);
  const touch = useMemo(isTouchDevice, []);
  const debug = useMemo(debugEnabled, []);
  const debugOutput = useRef();
  const state = useRef({
    keys: { up: false, down: false, left: false, right: false },
    target: null,
    position: { x: SPAWN.x, z: SPAWN.z },
    moving: false,
    moveDir: null,
    focus: null,
    camYaw: Math.PI, // looking north, into the garden
  });

  // ?debug also exposes the walker's state for testing in the console
  useEffect(() => {
    if (debug) window.__garden = state.current;
  }, [debug]);

  useEffect(() => {
    const set = (e, down) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === ' ') {
        e.preventDefault();
        if (down && !e.repeat) {
          state.current.jumpRequest = true;
          setHasMoved(true);
        }
        return;
      }
      const key = KEYS[e.key];
      if (!key) return;
      e.preventDefault();
      state.current.keys[key] = down;
      if (down) setHasMoved(true);
    };
    const onDown = (e) => set(e, true);
    const onUp = (e) => set(e, false);
    // let go of every key if the window loses focus mid-walk
    const onBlur = () => Object.keys(state.current.keys).forEach((k) => (state.current.keys[k] = false));
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  const walkTo = useCallback((x, z, focus = null) => {
    state.current.target = { x, z };
    state.current.focus = focus;
    setHasMoved(true);
  }, []);

  const onGroundPointer = useCallback(
    (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      walkTo(e.point.x, e.point.z);
    },
    [walkTo]
  );

  // Walk to the path in front of the stall, then turn to face its sign.
  const onSelectStall = useCallback(
    (stall) =>
      walkTo(stall.approach.x, stall.approach.z, {
        x: stall.x + Math.sin(stall.facing) * 1.45,
        z: stall.z + Math.cos(stall.facing) * 1.45,
      }),
    [walkTo]
  );

  // Walk up to the socials board and face it.
  const onSelectSocials = useCallback(
    () => walkTo(SOCIALS_BOARD.approach.x, SOCIALS_BOARD.approach.z, { x: SOCIALS_BOARD.x, z: SOCIALS_BOARD.z }),
    [walkTo]
  );

  const jump = useCallback((e) => {
    e.stopPropagation();
    state.current.jumpRequest = true;
    setHasMoved(true);
  }, []);

  const nearSocials = near === SOCIALS_BOARD.id;
  const nearStall = near && STALLS.find((s) => s.id === near);
  const [name, ...rest] = nearStall ? nearStall.title.split(' - ') : [];

  return (
    <Stage>
      <FullScreen />
      <Canvas
        dpr={[1, 1.75]}
        camera={{ fov: 50, near: 0.1, far: 200, position: [SPAWN.x, 22, SPAWN.z + 22] }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        onCreated={() => {
          setReady(true);
          requestAnimationFrame(() => performance.mark('garden-first-frame'));
        }}
      >
        <GardenScene onGroundPointer={onGroundPointer} />
        <Stalls state={state} onNearChange={setNear} onSelect={onSelectStall} onSelectSocials={onSelectSocials} />
        <Walker state={state} />
        <FollowCamera state={state} />
        {debug && <DebugProbe output={debugOutput} />}
      </Canvas>
      <Loading style={{ opacity: ready ? 0 : 1 }}>Opening the garden gate…</Loading>

      <TopBar>
        <Back href="/">
          <span className="short">← Portfolio</span>
          <b className="full-name">Satyavrat Gaur</b>
          <span className="full">← Classic portfolio</span>
        </Back>
        <Pill href="/arcade">Arcade</Pill>
      </TopBar>

      {nearSocials ? (
        <Card key="socials">
          <h2>Find me online</h2>
          <Socials>
            {SOCIALS_BOARD.profiles.map((profile) => {
              const Icon = getIcon(profile.icon);
              return (
                <li key={profile.icon}>
                  <a href={profile.link} target="_blank" rel="noopener noreferrer" style={{ '--brand': profile.color }}>
                    {Icon && <Icon width={20} height={20} />}
                    <span>
                      <b>{profile.name}</b>
                      {profile.handle}
                    </span>
                  </a>
                </li>
              );
            })}
          </Socials>
        </Card>
      ) : nearStall ? (
        <Card key={nearStall.id}>
          <h2>{name}</h2>
          {rest.length > 0 && <p>{rest.join(' - ')}</p>}
          <ul>
            {nearStall.technologies.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
          {nearStall.link ? (
            <a href={nearStall.link} target="_blank" rel="noopener noreferrer">
              Visit {name} ↗
            </a>
          ) : (
            <a href="/">Read more on the classic portfolio →</a>
          )}
        </Card>
      ) : (
        ready && (
          <Hint style={{ opacity: hasMoved ? 0 : 1 }}>
            {touch ? (
              'Tap the ground to walk, and the button to jump. Each stall along the path is one of my projects.'
            ) : (
              <>
                Walk with <kbd>W</kbd>
                <kbd>A</kbd>
                <kbd>S</kbd>
                <kbd>D</kbd> or the arrow keys, or click the ground. <kbd>Space</kbd> to jump. Each stall along the path is one
                of my projects.
              </>
            )}
          </Hint>
        )
      )}
      {/* hidden while a card is open, so it never covers the card's links */}
      {touch && ready && !near && (
        <JumpButton onPointerDown={jump} aria-label="Jump">
          Jump
        </JumpButton>
      )}
      {debug && <Debug ref={debugOutput}>measuring…</Debug>}
    </Stage>
  );
}
