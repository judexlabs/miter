import { defineConfig } from 'vite-plus';

export default defineConfig({
  pack: {
    entry: [
      'src/index.ts',
      'src/types.ts',
      'src/diagnostics.ts',
      'src/catalog.ts',
      'src/parser.ts',
      'src/profile.ts',
      'src/config.ts',
      'src/engine.ts',
      'src/fixer.ts',
      'src/formatters.ts',
    ],
    format: ['esm'],
    target: 'es2023',
    outDir: 'dist',
    clean: true,
    fixedExtension: false,
    dts: true,
  },
});
