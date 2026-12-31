import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import styled, { createGlobalStyle, keyframes } from 'styled-components';
import GardenScene from './GardenScene';
import Walker, { FollowCamera } from './Walker';
import Stalls from './Stalls';
import SoccerBall from './SoccerBall';
import Goal from './Goal';
import ExperienceBanners from './ExperienceBanners';
import { thumbFor } from './thumbs';
import { rememberEvening, setEvening, startsInEvening } from './daylight';
import { ARCADE_STALL_ID, BOOTH_ID, EXPERIENCE, SOCIALS_BOARD, SPAWN, STALLS, TWIN, ZEN } from './layout';
import { getIcon, images } from '../assets';
import { CAR_LANES_KEYS, createCarLanes } from '../arcade/carLanes/carLanes';
import { CHANTS } from './zen/chants';
import { createZenAudio } from './zen/zenAudio';
import ChantPanel from './zen/ChantPanel';
import TwinChat from './twin/TwinChat';
import { askTwin } from './twin/askTwin';
import { DISPLAY, displayFontReady } from './fonts';

// start fetching the sign font as soon as this page's code arrives
const fontLoading = displayFontReady();

const hostOf = (link) => {
  try {
    return new URL(link).host.replace(/^www\./, '');
  } catch (e) {
    return link;
  }
};
const openInNewTab = (link) => window.open(link, '_blank', 'noopener,noreferrer');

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
  &.compact .full-name { display: none; }
  transition: color 1.5s;
  span { transition: color 1.5s; }
  .day & { color: #2a1d16; text-shadow: 0 1px 8px rgba(255, 255, 255, 0.6); }
  .day & span { color: #7a3b26; }
  @media (max-width: 480px) {
    .full, .full-name { display: none; }
    .short { display: inline; margin-left: 0; font-size: 16px; color: #fff; }
    .day & .short { color: #2a1d16; }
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

// Switches between day and evening: shows what a click brings.
const LightSwitch = styled(Pill)`
  display: inline-flex;
  align-items: center;
  gap: 7px;
  cursor: pointer;
  svg { flex: none; }
  @media (max-width: 480px) {
    span { display: none; }
  }
`;
const Sun = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#ffd27a" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
    <circle cx="12" cy="12" r="4.4" fill="#ffd27a" />
    <path d="M12 2v2.4M12 19.6V22M2 12h2.4M19.6 12H22M4.9 4.9l1.7 1.7M17.4 17.4l1.7 1.7M4.9 19.1l1.7-1.7M17.4 6.6l1.7-1.7" />
  </svg>
);
const Moon = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="#dfe4ff" aria-hidden="true">
    <path d="M20.5 14.2A8.6 8.6 0 0 1 9.8 3.5a8.6 8.6 0 1 0 10.7 10.7Z" />
  </svg>
);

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
  transition: opacity 600ms, color 1.5s;
  .day & { color: #2a1d16; text-shadow: 0 0 10px rgba(255, 255, 255, 0.8); }
  .day & kbd { background: rgba(42, 29, 22, 0.75); }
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
  max-height: calc(100% - 110px);
  overflow-y: auto;
  &.details { width: min(92vw, 560px); }
  h2 {
    margin: 0;
    font: 700 22px Georgia, 'Times New Roman', serif;
    color: #f4ead8;
  }
  h2.display { font: 400 21px/1.3 ${DISPLAY}; }
  p { margin: 4px 0 0; color: #e8c9a0; font: italic 15px Georgia, serif; }
  ul { display: flex; flex-wrap: wrap; gap: 6px; list-style: none; margin: 12px 0 0; padding: 0; }
  li {
    font: 600 12px 'Muli', sans-serif;
    color: #f4ead8;
    border: 1px solid rgba(232, 201, 160, 0.5);
    border-radius: 999px;
    padding: 3px 10px;
  }
  > a:not(.thumb), .row > a:not(.action) {
    display: inline-block;
    margin-top: 14px;
    color: #ffb85c;
    font: 700 14px 'Muli', sans-serif;
    text-decoration: none;
  }
  > a:not(.thumb):hover, .row > a:not(.action):hover { text-decoration: underline; }
  .row { display: flex; flex-wrap: wrap; align-items: center; }
  .summary {
    margin: 10px 0 0;
    font: 400 14px/1.5 'Muli', sans-serif;
    font-style: normal;
    color: #f4ead8;
  }
  .summary.clamped {
    display: -webkit-box;
    -webkit-line-clamp: 3;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  .summary + .summary { margin-top: 8px; }
  .label { font: 800 11px 'Muli', sans-serif; letter-spacing: 0.14em; color: #e0b36a; margin-bottom: 4px; }
  .role { margin-top: 12px; }
  .role b { display: block; font: 700 14px 'Muli', sans-serif; color: #fff; }
  .role span { font: italic 13px Georgia, serif; color: #e8c9a0; }
  .role .summary { margin-top: 4px; }
  .role a { display: inline-block; margin-top: 4px; color: #ffb85c; font: 700 13px 'Muli', sans-serif; text-decoration: none; }
`;

// "SIUUUUUUU": a goal celebration that bursts in, holds, and fades away.
const siuIn = keyframes`
  0% { opacity: 0; transform: translate(-50%, -50%) scale(0.3) rotate(-8deg); }
  14% { opacity: 1; transform: translate(-50%, -50%) scale(1.18) rotate(-3deg); }
  24% { transform: translate(-50%, -50%) scale(0.96) rotate(-4deg); }
  32% { transform: translate(-50%, -50%) scale(1) rotate(-4deg); }
  80% { opacity: 1; transform: translate(-50%, -54%) scale(1.04) rotate(-4deg); }
  100% { opacity: 0; transform: translate(-50%, -64%) scale(1.1) rotate(-4deg); }
`;
const Siu = styled.div`
  position: absolute;
  left: 50%;
  top: 38%;
  pointer-events: none;
  white-space: nowrap;
  font: italic 900 clamp(48px, 11vw, 140px) 'Muli', sans-serif;
  letter-spacing: 0.02em;
  color: #fff;
  -webkit-text-stroke: 3px #b23a2a;
  text-shadow: 0 6px 0 #ffb85c, 0 14px 30px rgba(0, 0, 0, 0.45);
  animation: ${siuIn} 2.4s cubic-bezier(0.2, 0.8, 0.2, 1) both;
  small { display: block; text-align: center; font: 800 16px 'Muli', sans-serif; letter-spacing: 0.3em; -webkit-text-stroke: 0; text-shadow: 0 2px 8px rgba(0, 0, 0, 0.5); }
`;

// A project's picture at the top of its card: a strip while walking past,
// the whole picture in the details view.
const Thumb = styled.a`
  display: block;
  margin: -6px -8px 12px;
  border-radius: 10px;
  overflow: hidden;
  background: #fff;
  img { display: block; width: 100%; height: 110px; object-fit: cover; object-position: top; }
  &.whole img { height: auto; max-height: 42vh; object-fit: contain; }
  &.short img { max-height: 24vh; } /* leaves room for the way back to the list */
`;

// The university booth's list: a numbered row per project, with its picture.
const ProjectList = styled.div`
  display: grid;
  gap: 6px;
  margin-top: 12px;
  button {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    padding: 6px 10px 6px 6px;
    border-radius: 10px;
    border: 1px solid rgba(232, 201, 160, 0.35);
    background: none;
    color: #fff;
    font: 700 14px/1.3 'Muli', sans-serif;
    text-align: left;
    cursor: pointer;
  }
  button:hover, button:focus-visible { border-color: #ffb85c; background: rgba(255, 255, 255, 0.06); }
  img { flex: none; width: 64px; height: 40px; border-radius: 6px; object-fit: cover; object-position: top; background: #fff; }
  span { flex: 1; }
  kbd { font: 700 12px 'Muli', sans-serif; color: #ffb85c; }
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

// The résumé offered on the "More from me" card: whichever PDF is in ./resume.
// With no file there, the card leaves the button out.
const RESUME = Object.values(import.meta.glob('./resume/*.pdf', { eager: true, query: '?url', import: 'default' }))[0];

// The button on a card that starts something: play the cabinet, sit down.
const Action = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-top: 14px;
  margin-right: 14px;
  padding: 9px 16px;
  border-radius: 999px;
  border: 0;
  background: #ffb85c;
  color: #2a1d16;
  font: 800 14px 'Muli', sans-serif;
  cursor: pointer;
  text-decoration: none;
  &:hover { background: #ffc77d; }
  /* the second choice beside a filled one */
  &.quiet { background: none; color: #ffd9b0; box-shadow: inset 0 0 0 1px rgba(255, 184, 92, 0.7); }
  &.quiet:hover { background: rgba(255, 184, 92, 0.14); }
  kbd { font: 700 11px 'Muli', sans-serif; opacity: 0.65; }
`;

// The socials card's two buttons, side by side even on a phone.
const Buttons = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 14px;
  && a { margin: 0; }
`;

// Full-screen layer while playing the cabinet: catches clicks and taps so they
// reach the game instead of walking the visitor away.
const PlayLayer = styled.div`
  position: absolute;
  inset: 0;
`;

const PlayHint = styled(Hint)`
  bottom: 18px;
  pointer-events: none;
  .day && { color: rgba(255, 255, 255, 0.85); text-shadow: 0 1px 8px rgba(0, 0, 0, 0.5); } /* over the cabinet */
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

// When the visitor stands up from the cushion, the camera looks back out
// toward the loop.
const FROM_ZEN_YAW = Math.atan2(-ZEN.x, -ZEN.z);

const isTyping = (el) => el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);

export default function GardenPage() {
  const [ready, setReady] = useState(false);
  const [fontReady, setFontReady] = useState(false);
  useEffect(() => {
    let live = true;
    fontLoading.then(() => live && setFontReady(true));
    return () => {
      live = false;
    };
  }, []);
  const [near, setNear] = useState(null);
  // the details view of a project with no live link (Enter, or "Read more")
  const [details, setDetails] = useState(false);
  const [goals, setGoals] = useState(0);
  const [siu, setSiu] = useState(false);
  const siuTimer = useRef();
  const celebrate = useCallback(() => {
    setGoals((n) => n + 1);
    setSiu(true);
    clearTimeout(siuTimer.current);
    siuTimer.current = setTimeout(() => setSiu(false), 2400);
    state.current.jumpRequest = true; // the walker leaps too
  }, []);
  useEffect(() => () => clearTimeout(siuTimer.current), []);
  // which of the university booth's projects is open, or null for the list
  const [picked, setPicked] = useState(null);
  useEffect(() => {
    setDetails(false);
    setPicked(null);
  }, [near]);
  // day or evening: the visitor's own clock, unless they chose before
  const [evening, setEveningShown] = useState(() => {
    const starts = startsInEvening();
    setEvening(starts, { instantly: true });
    return starts;
  });
  const switchLight = useCallback(
    (e) => {
      setEvening(!evening);
      setEveningShown(!evening);
      rememberEvening(!evening);
      // after a mouse click, Space goes back to jumping
      if (e.detail > 0) e.currentTarget.blur();
    },
    [evening]
  );
  const [hasMoved, setHasMoved] = useState(false);
  // what the visitor is doing: 'walk', 'play' (at the cabinet) or 'sit' (zen lawn)
  const [mode, setMode] = useState('walk');
  const [muted, setMuted] = useState(false);
  const [chantId, setChantId] = useState(CHANTS[0].id);
  const [twinMessages, setTwinMessages] = useState([]);
  const [twinPending, setTwinPending] = useState(false);
  const twinInput = useRef();
  const nearRef = useRef(null);
  nearRef.current = near;
  const chantRef = useRef(chantId);
  chantRef.current = chantId;
  const game = useMemo(() => createCarLanes(), []);
  const zen = useMemo(() => createZenAudio(), []);
  const justEntered = useRef(false);
  const swipe = useRef(null);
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
    mode: 'walk',
  });

  // ?debug also exposes the walker's state for testing in the console
  useEffect(() => {
    if (debug) window.__garden = state.current;
  }, [debug]);

  useEffect(
    () => () => {
      game.dispose();
      zen.dispose();
    },
    [game, zen]
  );
  useEffect(() => {
    game.setMuted(muted);
    zen.setMuted(muted);
  }, [game, zen, muted]);

  const releaseKeys = useCallback(() => Object.keys(state.current.keys).forEach((k) => (state.current.keys[k] = false)), []);

  const switchMode = useCallback(
    (next) => {
      releaseKeys();
      state.current.mode = next;
      setMode(next);
    },
    [releaseKeys]
  );

  // ---- the arcade stall ----
  const startPlaying = useCallback(() => {
    justEntered.current = true;
    setTimeout(() => (justEntered.current = false), 300);
    state.current.target = null;
    game.resume();
    switchMode('play');
    setHasMoved(true);
  }, [game, switchMode]);

  const stopPlaying = useCallback(() => {
    game.pause();
    switchMode('walk');
  }, [game, switchMode]);

  // ---- the zen lawn ----
  const sitDown = useCallback(() => {
    const s = state.current;
    s.target = { x: ZEN.cushion.x, z: ZEN.cushion.z };
    s.focus = { x: ZEN.bonsai.x, z: ZEN.bonsai.z };
    zen.play(chantId); // inside the key press or click, so the browser allows audio
    switchMode('sit');
    setHasMoved(true);
  }, [zen, chantId, switchMode]);

  const standUp = useCallback(() => {
    zen.stop();
    const s = state.current;
    s.target = null;
    s.focus = null;
    s.camYaw = FROM_ZEN_YAW;
    switchMode('walk');
  }, [zen, switchMode]);

  const chooseChant = useCallback(
    (id) => {
      setChantId(id);
      zen.play(id);
    },
    [zen]
  );

  // ---- the twin ----
  const sendToTwin = useCallback(
    async (message) => {
      const asked = [...twinMessages, { from: 'you', text: message }];
      setTwinMessages(asked);
      setTwinPending(true);
      // the answer grows in place while it is being written
      const show = (text, failed = false) => setTwinMessages([...asked, { from: 'twin', text, failed }]);
      const { text, failed } = await askTwin(message, twinMessages, show);
      show(text, failed);
      setTwinPending(false);
    },
    [twinMessages]
  );

  useEffect(() => {
    const onDown = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      // typing to the twin: keys are letters, not footsteps; Esc leaves the box
      if (isTyping(e.target)) {
        if (e.key === 'Escape') e.target.blur();
        return;
      }
      const s = state.current;
      if (s.mode === 'play') {
        if (e.key === 'Escape') return stopPlaying();
        const action = CAR_LANES_KEYS[e.key];
        if (!action) return;
        e.preventDefault();
        if (!e.repeat) game.input(action, true);
        return;
      }
      if (s.mode === 'sit') {
        const index = CHANTS.findIndex((c) => c.id === chantRef.current);
        if (e.key === 'Escape' || e.key === 'Enter') {
          e.preventDefault();
          standUp();
        } else if (/^[1-4]$/.test(e.key)) chooseChant(CHANTS[Number(e.key) - 1].id);
        else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
          e.preventDefault();
          chooseChant(CHANTS[(index + 1) % CHANTS.length].id);
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
          e.preventDefault();
          chooseChant(CHANTS[(index + CHANTS.length - 1) % CHANTS.length].id);
        } else if (e.key === 'm' || e.key === 'M') setMuted((m) => !m);
        return;
      }
      if (e.key === 'Enter' && !e.repeat) {
        const at = nearRef.current;
        if (at === ARCADE_STALL_ID) {
          e.preventDefault();
          startPlaying();
        } else if (at === ZEN.id) {
          e.preventDefault();
          sitDown();
        } else if (at === TWIN.id && twinInput.current) {
          e.preventDefault();
          twinInput.current.focus();
        } else {
          // a rock of my experience: read the whole story
          if (EXPERIENCE.some((g) => g.id === at)) {
            e.preventDefault();
            setDetails((d) => !d);
            return;
          }
          // a project stall: open the live project, or read about it here
          const stall = STALLS.find((st) => st.id === at);
          if (!stall || stall.projects) return;
          e.preventDefault();
          if (stall.link) openInNewTab(stall.link);
          else setDetails((d) => !d);
        }
        return;
      }
      if (e.key === 'Escape') {
        setDetails(false);
        setPicked(null);
        return;
      }
      if (nearRef.current === BOOTH_ID && /^[1-5]$/.test(e.key)) {
        setPicked(Number(e.key) - 1);
        return;
      }
      if (e.key === ' ') {
        e.preventDefault();
        if (!e.repeat) {
          s.jumpRequest = true;
          setHasMoved(true);
        }
        return;
      }
      const key = KEYS[e.key];
      if (!key) return;
      e.preventDefault();
      s.keys[key] = true;
      setHasMoved(true);
    };
    const onUp = (e) => {
      const s = state.current;
      if (s.mode === 'play') {
        const action = CAR_LANES_KEYS[e.key];
        if (action) game.input(action, false);
        return;
      }
      const key = KEYS[e.key];
      if (key) s.keys[key] = false;
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    // let go of every key if the window loses focus mid-walk
    window.addEventListener('blur', releaseKeys);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', releaseKeys);
    };
  }, [game, startPlaying, stopPlaying, sitDown, standUp, chooseChant, releaseKeys]);

  const walkTo = useCallback((x, z, focus = null) => {
    state.current.target = { x, z };
    state.current.focus = focus;
    setHasMoved(true);
  }, []);

  const onGroundPointer = useCallback(
    (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      if (state.current.mode !== 'walk') return;
      walkTo(e.point.x, e.point.z);
    },
    [walkTo]
  );

  // Walk to the path in front of the stall, then turn to face its sign. At
  // the arcade stall, a click when you're already there starts a game.
  const onSelectStall = useCallback(
    (stall) => {
      if (state.current.mode !== 'walk') return;
      if (stall.id === ARCADE_STALL_ID && nearRef.current === ARCADE_STALL_ID) return startPlaying();
      walkTo(stall.approach.x, stall.approach.z, {
        x: stall.x + Math.sin(stall.facing) * 1.45,
        z: stall.z + Math.cos(stall.facing) * 1.45,
      });
    },
    [walkTo, startPlaying]
  );

  // Walk to the cushion's edge, facing the bonsai; sitting is a separate step.
  const onSelectZen = useCallback(() => {
    if (state.current.mode !== 'walk') return;
    const dx = ZEN.cushion.x - ZEN.bonsai.x;
    const dz = ZEN.cushion.z - ZEN.bonsai.z;
    const d = Math.hypot(dx, dz);
    walkTo(ZEN.cushion.x + (dx / d) * 0.9, ZEN.cushion.z + (dz / d) * 0.9, ZEN.bonsai);
  }, [walkTo]);

  const onSelectTwin = useCallback(() => {
    if (state.current.mode !== 'walk') return;
    walkTo(TWIN.front.x, TWIN.front.z, { x: TWIN.x, z: TWIN.z });
  }, [walkTo]);

  // Walk up to a banner and face the rocks.
  const onSelectExperience = useCallback(
    (g) => {
      if (state.current.mode !== 'walk') return;
      walkTo(g.front.x, g.front.z, { x: g.x, z: g.z });
    },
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

  // Touch while playing: tap to start, tap a half of the screen or swipe to
  // switch lanes. A mouse click starts or restarts, like on /arcade.
  const onPlayPointerDown = (e) => {
    swipe.current = { x: e.clientX };
  };
  const onPlayPointerUp = (e) => {
    if (!swipe.current || justEntered.current) return;
    const dx = e.clientX - swipe.current.x;
    swipe.current = null;
    const gameState = game.getState();
    if (e.pointerType === 'mouse' || gameState === 'start' || gameState === 'gameOver') {
      game.input('start');
      return;
    }
    if (Math.abs(dx) > 30) game.input(dx < 0 ? 'left' : 'right');
    else game.input(e.clientX < window.innerWidth / 2 ? 'left' : 'right');
  };

  const walking = mode === 'walk';
  const nearSocials = near === SOCIALS_BOARD.id;
  const nearZen = near === ZEN.id;
  const nearTwin = near === TWIN.id;
  const nearStall = near && STALLS.find((s) => s.id === near);
  const nearExp = near && EXPERIENCE.find((g) => g.id === near);
  const nearArcade = near === ARCADE_STALL_ID;
  const pickedProject = near === BOOTH_ID && picked !== null ? nearStall.projects[picked] : null;
  const [name, ...rest] = nearStall ? nearStall.title.split(' - ') : [];

  return (
    <Stage className={evening ? undefined : 'day'}>
      <FullScreen />
      {fontReady && (
        <Canvas
          dpr={[1, 1.75]}
          camera={{ fov: 50, near: 0.1, far: 200, position: [SPAWN.x, 22, SPAWN.z + 22] }}
          gl={{ antialias: true, powerPreference: 'high-performance' }}
          onCreated={() => {
            setReady(true);
            requestAnimationFrame(() => performance.mark('garden-first-frame'));
          }}
        >
          <GardenScene state={state} onGroundPointer={onGroundPointer} />
          <Stalls
            state={state}
            game={game}
            mode={mode}
            onNearChange={setNear}
            onSelect={onSelectStall}
            onSelectSocials={onSelectSocials}
            onSelectZen={onSelectZen}
            onSelectTwin={onSelectTwin}
          />
          <Walker state={state} />
          <SoccerBall state={state} onGoal={celebrate} />
          <Goal />
          <ExperienceBanners onSelect={onSelectExperience} />
          <FollowCamera state={state} />
          {debug && <DebugProbe output={debugOutput} />}
        </Canvas>
      )}
      {siu && (
        <Siu key={goals} aria-live="polite">
          SIUUUUUUU
          <small>{goals === 1 ? 'GOAL' : `GOAL ${goals}`}</small>
        </Siu>
      )}
      <Loading style={{ opacity: ready ? 0 : 1 }}>Opening the garden gate…</Loading>

      <TopBar>
        <Back href="/" className={walking ? undefined : 'compact'}>
          <span className="short">← Portfolio</span>
          <b className="full-name">Satyavrat Gaur</b>
          <span className="full">← Classic portfolio</span>
        </Back>
        {mode === 'play' ? (
          <span style={{ display: 'flex', gap: 8 }}>
            <Pill as="button" onClick={() => setMuted((m) => !m)} aria-pressed={muted}>
              {muted ? 'Sound off' : 'Sound on'}
            </Pill>
            <Pill as="button" onClick={stopPlaying}>
              {touch ? 'Step back' : 'Step back · Esc'}
            </Pill>
          </span>
        ) : (
          <span style={{ display: 'flex', gap: 8 }}>
            <LightSwitch
              as="button"
              type="button"
              onClick={switchLight}
              aria-label={evening ? 'Switch the garden to day' : 'Switch the garden to evening'}
            >
              {evening ? <Sun /> : <Moon />}
              <span>{evening ? 'Day' : 'Evening'}</span>
            </LightSwitch>
            <Pill href="/arcade">Arcade</Pill>
          </span>
        )}
      </TopBar>

      {mode === 'play' && (
        <>
          <PlayLayer onPointerDown={onPlayPointerDown} onPointerUp={onPlayPointerUp} />
          <PlayHint>
            {touch ? (
              'Tap to start. Tap left or right, or swipe, to switch lanes.'
            ) : (
              <>
                <kbd>Space</kbd> start · <kbd>←</kbd>
                <kbd>→</kbd> switch lanes · <kbd>↑</kbd> boost · <kbd>Esc</kbd> step back
              </>
            )}
          </PlayHint>
        </>
      )}

      {mode === 'sit' && (
        <ChantPanel
          chantId={chantId}
          onSelect={chooseChant}
          onStand={standUp}
          muted={muted}
          onToggleMute={() => setMuted((m) => !m)}
          touch={touch}
        />
      )}

      {!walking ? null : nearTwin ? (
        <TwinChat messages={twinMessages} pending={twinPending} onSend={sendToTwin} inputRef={twinInput} />
      ) : nearZen ? (
        <Card key="zen">
          <h2 className="display">Zen Lawn</h2>
          <p>Sit on the cushion, listen, and read one of four chants: the Gita, Psalm 23, the Heart Sutra, or simply strings.</p>
          <Action onClick={sitDown}>
            Sit a while{!touch && <kbd>Enter</kbd>}
          </Action>
        </Card>
      ) : nearSocials ? (
        <Card key="socials">
          <h2 className="display">More from me</h2>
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
          <Buttons>
            {RESUME && (
              <Action as="a" href={RESUME} download="Satyavrat-Gaur-Resume.pdf">
                Download résumé
              </Action>
            )}
            <Action as="a" href="/" className="quiet">
              Classic portfolio
            </Action>
          </Buttons>
        </Card>
      ) : nearExp ? (
        <Card key={nearExp.id} className={details ? 'details' : undefined}>
          <div className="label">{nearExp.kind.toUpperCase()}</div>
          <h2>{nearExp.name}</h2>
          <p>{nearExp.degree || nearExp.years}</p>
          {nearExp.roles.map((role, i) => (
            <div className="role" key={role.title + role.duration}>
              <b>{role.title}</b>
              <span>{role.duration}</span>
              {(details || i === 0) && (
                <p className={details ? 'summary' : 'summary clamped'}>{role.description}</p>
              )}
              {details && role.link && (
                <a href={role.link} target="_blank" rel="noopener noreferrer">
                  {role.link.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')} ↗
                </a>
              )}
            </div>
          ))}
          {nearExp.roles.length > 0 && (
            <div className="row">
              <Action onClick={() => setDetails((d) => !d)}>
                {details ? 'Show less' : 'Read more'}
                {!touch && <kbd>{details ? 'Esc' : 'Enter'}</kbd>}
              </Action>
            </div>
          )}
        </Card>
      ) : pickedProject ? (
        <Card key={pickedProject.id} className="details">
          <Thumb
            className="thumb whole short"
            href={images[pickedProject.image]}
            target="_blank"
            rel="noopener noreferrer"
            title="Open the full picture"
          >
            <img src={thumbFor(pickedProject.image)} alt={`${pickedProject.title}: a picture of the project`} />
          </Thumb>
          <div className="label">UNIVERSITY PROJECTS · {picked + 1} OF {nearStall.projects.length}</div>
          <h2>{pickedProject.title}</h2>
          {pickedProject.paragraphs.map((para) => (
            <p key={para} className="summary">
              {para}
            </p>
          ))}
          <ul>
            {pickedProject.technologies.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
          <div className="row">
            <Action onClick={() => setPicked(null)}>
              All projects
              {!touch && <kbd>Esc</kbd>}
            </Action>
            {pickedProject.link && (
              <a href={pickedProject.link} target="_blank" rel="noopener noreferrer">
                Open {hostOf(pickedProject.link)} ↗
              </a>
            )}
          </div>
        </Card>
      ) : near === BOOTH_ID ? (
        <Card key={BOOTH_ID}>
          <h2>{name}</h2>
          <p>{touch ? 'Tap one to read about it' : 'Click one, or press its number'}</p>
          <ProjectList>
            {nearStall.projects.map((project, i) => (
              <button type="button" key={project.id} onClick={() => setPicked(i)}>
                <img src={thumbFor(project.image)} alt="" />
                <span>{project.title}</span>
                {!touch && <kbd>{i + 1}</kbd>}
              </button>
            ))}
          </ProjectList>
        </Card>
      ) : nearStall ? (
        <Card key={nearStall.id} className={details ? 'details' : undefined}>
          {thumbFor(nearStall.image) && (
            <Thumb
              className={details ? 'thumb whole' : 'thumb'}
              href={images[nearStall.image]}
              target="_blank"
              rel="noopener noreferrer"
              title="Open the full picture"
            >
              <img src={thumbFor(nearStall.image)} alt={`${name}: a picture of the project`} />
            </Thumb>
          )}
          <h2>{name}</h2>
          {rest.length > 0 && <p>{rest.join(' - ')}</p>}
          {(details ? nearStall.paragraphs : nearStall.paragraphs.slice(0, 1)).map((para) => (
            <p key={para} className={details ? 'summary' : 'summary clamped'}>
              {para}
            </p>
          ))}
          <ul>
            {nearStall.technologies.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
          <div className="row">
            {nearArcade ? (
              <>
                <Action onClick={startPlaying}>
                  Play {name}
                  {!touch && <kbd>Enter</kbd>}
                </Action>
                {nearStall.link && (
                  <a href={nearStall.link} target="_blank" rel="noopener noreferrer">
                    Play it full-size ↗
                  </a>
                )}
              </>
            ) : nearStall.link ? (
              <Action as="a" className="action" href={nearStall.link} target="_blank" rel="noopener noreferrer">
                Open {hostOf(nearStall.link)} ↗{!touch && <kbd>Enter</kbd>}
              </Action>
            ) : (
              <Action onClick={() => setDetails((d) => !d)}>
                {details ? 'Show less' : 'Read more'}
                {!touch && <kbd>{details ? 'Esc' : 'Enter'}</kbd>}
              </Action>
            )}
          </div>
        </Card>
      ) : (
        ready && (
          <Hint style={{ opacity: hasMoved ? 0 : 1 }}>
            {touch ? (
              'Tap the ground to walk, and the button to jump. The stalls hold my projects and the banners my experience; at the two ends of the bridge are a zen lawn and my digital twin.'
            ) : (
              <>
                Walk with <kbd>W</kbd>
                <kbd>A</kbd>
                <kbd>S</kbd>
                <kbd>D</kbd> or the arrow keys, or click the ground. <kbd>Space</kbd> to jump. The stalls hold my
                projects and the banners my experience; at the two ends of the bridge are a zen lawn and my
                digital twin.
              </>
            )}
          </Hint>
        )
      )}
      {/* hidden while a card is open, so it never covers the card's links */}
      {touch && ready && walking && !near && (
        <JumpButton onPointerDown={jump} aria-label="Jump">
          Jump
        </JumpButton>
      )}
      {debug && <Debug ref={debugOutput}>measuring…</Debug>}
    </Stage>
  );
}
