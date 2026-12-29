import React, { Suspense, lazy } from 'react';
import Home from './pages/home';
import styled from 'styled-components';
import config from './portfolioContentConfig.json';
import { ExternalLink } from 'react-feather';

export const StyledExternalLink = styled(ExternalLink)`
  padding-left: 10px;
  width: 16px;
  height: 16px;
  &:visited {
    color: inherit;
  }
`;

// The arcade (and three.js with it) is only downloaded on /arcade, so the
// portfolio home page stays as light as before.
const ArcadePage = lazy(() => import('./arcade/ArcadePage'));
const isArcade = () => window.location.pathname.replace(/\/+$/, '') === '/arcade';

function App() {
  if (isArcade()) {
    return (
      <Suspense fallback={<div style={{ position: 'fixed', inset: 0, background: '#07060a' }} />}>
        <ArcadePage />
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
