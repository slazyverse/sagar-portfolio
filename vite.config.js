import { defineConfig } from 'vite';
// Relative paths, so the finished site works from any folder or host.
export default defineConfig({ base: './', build: { chunkSizeWarningLimit: 1200 } });
