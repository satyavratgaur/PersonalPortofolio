// Replaces webpack's require()/require.context with Vite's import.meta.glob.
// Icon components are looked up by the name used in portfolioContentConfig.json.
const iconModules = import.meta.glob(['./*.js', '!./index.js'], { eager: true });
const imageModules = import.meta.glob('./*.{png,jpg,jpeg,svg}', {
  eager: true,
  import: 'default',
});

export const getIcon = (name) => {
  const mod = iconModules[`./${name.replace(/\.js$/, '')}.js`];
  return mod ? mod.default : null;
};

export const images = Object.fromEntries(
  Object.entries(imageModules).map(([path, url]) => [path.replace('./', ''), url])
);
