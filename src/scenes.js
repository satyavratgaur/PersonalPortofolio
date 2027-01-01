// The site's pages. The garden is the home page; each page is downloaded only
// when it is opened.
export const SCENES = {
  GARDEN: { path: '/', load: () => import('./garden/GardenPage') },
  ARCADE: { path: '/arcade', load: () => import('./arcade/ArcadePage') },
  CLASSIC: { path: '/classic', load: () => import('./pages/home') },
};

// Any other address opens the garden, /garden (its first address) included.
export const sceneForPath = (pathname) => {
  const path = pathname.replace(/\/+$/, '') || '/';
  return Object.keys(SCENES).find((key) => SCENES[key].path === path) || 'GARDEN';
};
