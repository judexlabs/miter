import { defineConfig } from 'vite-plus';

export default defineConfig({
  pack: {
    entry: [
      'src/index.ts',
      'src/browser.ts',
      'src/types.ts',
      'src/chrome-discovery.ts',
      'src/cdp-client.ts',
      'src/harness.ts',
      'src/session.ts',
      'src/geometry.ts',
      'src/inspect.ts',
      'src/motion-verify.ts',
    ],
    format: ['esm'],
    target: 'es2023',
    outDir: 'dist',
    clean: true,
    fixedExtension: false,
    dts: true,
  },
});
