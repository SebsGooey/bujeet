import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base: './' so the built bundle works on GitHub Pages at any path.
export default defineConfig({
  base: './',
  plugins: [react()],
});
