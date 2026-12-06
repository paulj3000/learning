import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

// base './' keeps every asset URL relative, so the build works from a bucket root,
// a key prefix (s3://bucket/dashboard/) or behind CloudFront without changes.
// Sample data is served only by the dev server; it is never copied into dist/,
// so a deploy can never overwrite the orchestrator's real status/ files.
export default defineConfig(({ command }) => ({
  base: './',
  plugins: [svelte()],
  publicDir: command === 'serve' ? 'sample-data' : false,
  build: { outDir: 'dist', emptyOutDir: true },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
}));
