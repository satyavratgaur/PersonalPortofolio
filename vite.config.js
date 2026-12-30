import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The codebase keeps JSX in .js files (a Create React App habit), so esbuild
// is told to parse src/**/*.js as JSX both for the build and the dep prebundle.
export default defineConfig({
  plugins: [react({ include: /\.(js|jsx)$/ })],
  esbuild: {
    loader: 'jsx',
    include: /src\/.*\.jsx?$/,
    exclude: [],
  },
  optimizeDeps: {
    esbuildOptions: { loader: { '.js': 'jsx' } },
    // Pre-bundle the 3D libraries up front, so opening a lazy 3D page for the
    // first time doesn't make the dev server re-optimize and reload.
    include: ['three', '@react-three/fiber'],
  },
  resolve: { dedupe: ['react', 'react-dom'] },
  build: {
    outDir: 'build',
    target: 'es2019',
    // three.js lives in the lazy /arcade chunk; it must not be split into a
    // shared chunk, or the home page would preload it.
    chunkSizeWarningLimit: 1000,
  },
  server: { port: 3000 },
});
