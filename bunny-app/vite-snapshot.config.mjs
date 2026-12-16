import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
const p = path => fileURLToPath(new URL(path, import.meta.url));
export default defineConfig({
  publicDir: false, envDir: false,
  resolve: { alias: { '@': p('../src') } },
  build: {
    target: 'node22', minify: true, outDir: p('./generated'), emptyOutDir: true,
    lib: { entry: p('../src/lib/bunny-public-snapshot.ts'), formats:['es'], fileName: () => 'public-snapshot.mjs' },
  },
});
