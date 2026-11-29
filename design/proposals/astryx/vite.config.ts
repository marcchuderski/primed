import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Relative base so the built preview works from any sub-path.
export default defineConfig({
  base: './',
  plugins: [react()],
  server: { port: 5180, strictPort: true, fs: { allow: ['../..', '.'] } },
});
