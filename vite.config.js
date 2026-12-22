import { defineConfig } from 'vite';
// Relative paths, so the finished site works from any folder or host. The 3D engine goes in its own file: it hardly ever changes, so returning visitors keep it.
export default defineConfig({ base: './', build: { chunkSizeWarningLimit: 1200, rollupOptions: { output: { manualChunks: (id) => (/node_modules[\\/](three|gsap)[\\/]/.test(id) ? 'engine' : undefined) } } } });
