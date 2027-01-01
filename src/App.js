import React, { Component, Suspense, lazy } from 'react';
import styled from 'styled-components';
import config from './portfolioContentConfig.json';
import { SCENES, sceneForPath } from './scenes';
import { ExternalLink } from 'react-feather';

export const StyledExternalLink = styled(ExternalLink)`
  padding-left: 10px;
  width: 16px;
  height: 16px;
  &:visited {
    color: inherit;
  }
`;

const scenePages = Object.fromEntries(Object.entries(SCENES).map(([key, scene]) => [key, lazy(scene.load)]));
const Classic = scenePages.CLASSIC;

const canShow3D = () => {
  try {
    return Boolean(document.createElement('canvas').getContext('webgl2'));
  } catch {
    return false;
  }
};

// The home page is 3D, so a browser that can't draw it, or a scene that breaks
// while opening, gets the classic portfolio instead of an empty page.
class ClassicIfBroken extends Component {
  state = { broken: false };
  static getDerivedStateFromError() {
    return { broken: true };
  }
  render() {
    return this.state.broken ? <Classic config={config} /> : this.props.children;
  }
}

function App() {
  const scene = sceneForPath(window.location.pathname);
  if (scene === 'CLASSIC' || !canShow3D()) {
    return (
      <Suspense fallback={null}>
        <Classic config={config} />
      </Suspense>
    );
  }
  const ScenePage = scenePages[scene];
  return (
    <Suspense fallback={<div style={{ position: 'fixed', inset: 0, background: '#07060a' }} />}>
      <ClassicIfBroken>
        <ScenePage />
      </ClassicIfBroken>
    </Suspense>
  );
}

export default App;
