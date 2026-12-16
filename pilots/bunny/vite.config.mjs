import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';
const path = (s) => fileURLToPath(new URL(s, import.meta.url));
export default defineConfig({
  root: path('./ui'), publicDir: false, envDir: false,
  plugins: [react(), tailwindcss()],
  resolve: { alias: [
    { find: '@tanstack/react-start', replacement: path('./ui/stubs.js') },
    { find: '@/lib/settings.functions', replacement: path('./ui/stubs.js') },
    { find: '@/lib/proposals.functions', replacement: path('./ui/stubs.js') },
    { find: /^@\/lib\/(tickets|passhub|booking|airbnb)\.functions$/, replacement: path("./ui/stubs.js") },
    { find: /^@\/integrations\/supabase\/(client|session)$/, replacement: path("./ui/stubs.js") },
    { find: '@', replacement: path('../../src') },
  ]},
  build: { outDir: path('./dist'), emptyOutDir: true },
});
