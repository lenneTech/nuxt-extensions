import ui from '@nuxt/ui/vite';
import vue from '@vitejs/plugin-vue';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vitest/config';

/**
 * Components of this module, rendered with the REAL Nuxt UI (`test/ui`).
 *
 * Its own configuration: Nuxt UI's Vite plugin brings a theme build and its own `#imports`, which the
 * other suites must not see. Run by `pnpm test`.
 */
export default defineConfig({
  define: { 'import.meta.client': 'true', 'import.meta.dev': 'true', 'import.meta.server': 'false' },
  plugins: [vue(), ui({ autoImport: { dts: false }, colorMode: false, components: { dts: false }, router: false })] as Plugin[],
  resolve: { alias: { '#imports': fileURLToPath(new URL('./test/ui/imports.ts', import.meta.url)) } },
  test: {
    environment: 'happy-dom',
    include: ['test/ui/**/*.test.ts'],
    server: { deps: { inline: ['@nuxt/ui'] } },
    setupFiles: ['test/support/signal-guard.setup.ts'],
    testTimeout: 15_000,
  },
});
