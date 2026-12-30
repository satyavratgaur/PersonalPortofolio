// The scene manager's states. Each scene is its own page for now (/arcade,
// /garden); Phase 3 joins them with the exit from the arcade cabinet.
export const SCENES = {
  ARCADE: { path: '/arcade', load: () => import('./arcade/ArcadePage') },
  GARDEN: { path: '/garden', load: () => import('./garden/GardenPage') },
};

export const sceneForPath = (pathname) => {
  const path = pathname.replace(/\/+$/, '');
  return Object.keys(SCENES).find((key) => SCENES[key].path === path) || null;
};
