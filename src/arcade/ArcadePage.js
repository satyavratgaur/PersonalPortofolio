import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import styled, { createGlobalStyle, keyframes } from 'styled-components';
import ArcadeScene from './ArcadeScene';
import { createCarLanes } from './carLanes/carLanes';

import { SCENES } from '../scenes';

const KEY_ACTIONS = {
  ArrowLeft: 'left',
  a: 'left',
  A: 'left',
  ArrowRight: 'right',
  d: 'right',
  D: 'right',
  ArrowUp: 'boost',
  ' ': 'start',
};

const FullScreen = createGlobalStyle`
  html, body, #root { height: 100%; }
  body { margin: 0; background: #07060a; overflow: hidden; }
`;

const Stage = styled.div`
  position: fixed;
  inset: 0;
  background: #07060a;
  color: #fff;
  font-family: 'Muli', sans-serif;
  user-select: none;
  -webkit-user-select: none;
  touch-action: none;
`;

const fadeIn = keyframes`from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; }`;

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

const Brand = styled.a`
  color: #fff;
  text-decoration: none;
  font-weight: 800;
  font-size: 18px;
  letter-spacing: 0.02em;
  opacity: 0.9;
  &:hover { opacity: 1; }
  span { color: #b87ff0; font-weight: 600; font-size: 14px; margin-left: 8px; }
  @media (max-width: 480px) { span { display: none; } }
`;

const Pill = styled.button`
  background: rgba(121, 14, 203, 0.18);
  border: 1px solid rgba(184, 127, 240, 0.45);
  color: #fff;
  font: 700 14px 'Muli', sans-serif;
  padding: 9px 16px;
  border-radius: 999px;
  cursor: pointer;
  backdrop-filter: blur(6px);
  &:hover { background: rgba(121, 14, 203, 0.35); }
  &:focus-visible { outline: 2px solid #b87ff0; outline-offset: 2px; }
`;

const Actions = styled.div`
  display: flex;
  gap: 10px;
`;

const Hint = styled.div`
  position: absolute;
  left: 50%;
  bottom: 28px;
  transform: translateX(-50%);
  text-align: center;
  pointer-events: none;
  animation: ${fadeIn} 400ms ease-out;
  h1 { margin: 0 0 6px; font-size: 26px; font-weight: 800; }
  p { margin: 0; font-size: 15px; color: rgba(255, 255, 255, 0.72); }
  kbd {
    display: inline-block;
    min-width: 18px;
    padding: 2px 7px;
    margin: 0 2px;
    border-radius: 6px;
    border: 1px solid rgba(255, 255, 255, 0.3);
    background: rgba(255, 255, 255, 0.08);
    font: 700 12px 'Muli', sans-serif;
    color: #fff;
  }
`;

const Loading = styled.div`
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  color: rgba(255, 255, 255, 0.6);
  font: 600 15px 'Muli', sans-serif;
  pointer-events: none;
  transition: opacity 400ms;
`;

const isTouchDevice = () => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;

export default function ArcadePage() {
  const [scene] = useState('ARCADE');
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [ready, setReady] = useState(false);
  const game = useMemo(() => createCarLanes(), []);
  const touch = useMemo(isTouchDevice, []);
  const swipe = useRef(null);

  useEffect(() => () => game.dispose(), [game]);
  useEffect(() => game.setMuted(muted), [game, muted]);

  // The click that walks up to the cabinet must not also press Start.
  const justEntered = useRef(false);

  const enter = useCallback(() => {
    justEntered.current = true;
    setTimeout(() => (justEntered.current = false), 300);
    setPlaying(true);
    game.resume();
  }, [game]);

  const leave = useCallback(() => {
    setPlaying(false);
    game.pause();
  }, [game]);

  // Keys only reach the game while the visitor is at the cabinet.
  useEffect(() => {
    const onDown = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (!playing) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          enter();
        }
        return;
      }
      if (e.key === 'Escape') {
        leave();
        return;
      }
      const action = KEY_ACTIONS[e.key];
      if (!action) return;
      e.preventDefault();
      if (!e.repeat) game.input(action, true);
    };
    const onUp = (e) => {
      const action = KEY_ACTIONS[e.key];
      if (playing && action) game.input(action, false);
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [playing, enter, leave, game]);

  // Touch: tap to start, tap a half of the screen or swipe to switch lanes.
  const onPointerDown = (e) => {
    if (!playing || e.pointerType === 'mouse') return;
    swipe.current = { x: e.clientX, y: e.clientY };
  };
  const onPointerUp = (e) => {
    if (!playing || e.pointerType === 'mouse' || !swipe.current || justEntered.current) return;
    const dx = e.clientX - swipe.current.x;
    swipe.current = null;
    const state = game.getState();
    if (state === 'start' || state === 'gameOver') {
      game.input('start');
      return;
    }
    if (Math.abs(dx) > 30) game.input(dx < 0 ? 'left' : 'right');
    else game.input(e.clientX < window.innerWidth / 2 ? 'left' : 'right');
  };
  // A mouse click on the screen while playing starts or restarts, like the original.
  const onClick = () => {
    if (playing && !touch && !justEntered.current) game.input('start');
  };

  return (
    <Stage onPointerDown={onPointerDown} onPointerUp={onPointerUp} onClick={onClick}>
      <FullScreen />
      {scene === 'ARCADE' && (
        <Canvas
          dpr={[1, 1.75]}
          camera={{ fov: 45, near: 0.05, far: 30, position: [0.9, 1.65, 3.6] }}
          gl={{ antialias: true, powerPreference: 'high-performance' }}
          onCreated={() => {
            setReady(true);
            // lets the load budget (5s) be checked in the field and in tests
            requestAnimationFrame(() => performance.mark('arcade-first-frame'));
            // While the visitor plays, quietly fetch the garden so the Phase 3
            // exit from the cabinet lands in a scene that's already loaded.
            const idle = window.requestIdleCallback || ((cb) => setTimeout(cb, 1500));
            idle(() => SCENES.GARDEN.load());
          }}
        >
          <ArcadeScene game={game} active={playing} onSelect={playing ? undefined : enter} />
        </Canvas>
      )}
      <Loading style={{ opacity: ready ? 0 : 1 }}>Powering up the arcade…</Loading>

      <TopBar>
        <Brand href="/">
          Satyavrat Gaur<span>← portfolio</span>
        </Brand>
        <Actions>
          <Pill
            onClick={(e) => {
              e.stopPropagation();
              setMuted((m) => !m);
            }}
            aria-pressed={muted}
          >
            {muted ? '🔇 Sound off' : '🔊 Sound on'}
          </Pill>
          {playing && (
            <Pill
              onClick={(e) => {
                e.stopPropagation();
                leave();
              }}
            >
              {touch ? 'Step back' : 'Step back · Esc'}
            </Pill>
          )}
        </Actions>
      </TopBar>

      {ready && !playing && (
        <Hint>
          <h1>Insert coin</h1>
          <p>{touch ? 'Tap the cabinet to play Car Lanes' : <>Click the cabinet or press <kbd>Enter</kbd> to play Car Lanes</>}</p>
        </Hint>
      )}
      {ready && playing && (
        <Hint>
          <p>
            {touch ? (
              'Tap left or right, or swipe, to switch lanes'
            ) : (
              <>
                <kbd>←</kbd>
                <kbd>→</kbd> switch lanes · <kbd>↑</kbd> boost · <kbd>Space</kbd> start · <kbd>Esc</kbd> step back
              </>
            )}
          </p>
        </Hint>
      )}
    </Stage>
  );
}
