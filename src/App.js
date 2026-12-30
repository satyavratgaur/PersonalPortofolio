import React, { Suspense, lazy } from 'react';
import Home from './pages/home';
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

// 3D scenes (and three.js with them) are only downloaded on their own pages,
// so the portfolio home page stays as light as before.
const scenePages = Object.fromEntries(Object.entries(SCENES).map(([key, scene]) => [key, lazy(scene.load)]));

function App() {
  const scene = sceneForPath(window.location.pathname);
  if (scene) {
    const ScenePage = scenePages[scene];
    return (
      <Suspense fallback={<div style={{ position: 'fixed', inset: 0, background: '#07060a' }} />}>
        <ScenePage />
      </Suspense>
    );
  }
  return (
    <div className='App'>
      {/* <NavbarTabs navbarContent={config.navbar}/> */}
      <Home config={config} />
    </div>
  );
}

export default App;
