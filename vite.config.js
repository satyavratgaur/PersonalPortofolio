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
  },
  build: {
    outDir: 'build',
    target: 'es2019',
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three', '@react-three/fiber'],
        },
      },
    },
  },
  server: { port: 3000 },
});
