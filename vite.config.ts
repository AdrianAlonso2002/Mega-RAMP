import {gameCache} from './scripts/game-cache.ts';
import {musicCatalog} from './scripts/music-catalog';
import { defineConfig } from "vitest/config";
import type { Plugin } from "vite";
import { editorStageSync } from './scripts/editor-stage-sync';
import {editorStageFragments} from './scripts/editor-stage-fragments';

// Rapier compat embeds WASM in its lazy physics chunk (currently about 2,146 kB).
// Keep a bounded allowance for that dependency and the existing 1,200 kB budget elsewhere.
function chunkSizeBudgets(): Plugin {
  return {
    name: 'mega-ramp-chunk-size-budgets',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      for (const output of Object.values(bundle)) {
        if (output.type !== 'chunk') continue;
        const rapierChunk = output.name === 'physics' &&
          Object.keys(output.modules).some(id => id.includes('@dimforge/rapier3d-compat'));
        const limitKB = rapierChunk ? 2250 : 1200;
        const sizeKB = Buffer.byteLength(output.code, 'utf8') / 1000;
        if (sizeKB > limitKB) {
          this.warn(`${output.fileName} occupies ${sizeKB.toFixed(2)} kB and exceeds its ${limitKB} kB budget.`);
        }
      }
    },
  };
}

export default defineConfig({
  plugins: [editorStageSync(),editorStageFragments(),musicCatalog(),chunkSizeBudgets(),gameCache()],
  base: "./",
  // Compat already ships a self-contained ESM/WASM bundle; use its patched initializer directly.
  optimizeDeps:{exclude:["@dimforge/rapier3d-compat"]},
  build: {
    target: "es2022",
    sourcemap: false,
    cssMinify: true,
    reportCompressedSize: false,
    // The per-chunk budgets above replace Vite's single global warning threshold.
    chunkSizeWarningLimit: Number.POSITIVE_INFINITY,
    rollupOptions: {
      output: {
        onlyExplicitManualChunks:true,
        manualChunks(id) {
          if(/StageRegistry\.ts|StageBudgets\.json/.test(id))return 'stage-index';
          const saved=/editor-saved\/world-(\d{2})-(\d{2})\.json$/.exec(id);if(saved)return `stages-${saved[1]}-${saved[2]}`;
          const stages=/world-(\d{2})\/level-(\d{2})-stages\.ts/.exec(id);if(stages)return `stages-${stages[1]}-${stages[2]}`;
          if (id.includes("node_modules/three")) {
            return "three";
          }
          if (id.includes("@dimforge/rapier3d-compat")) {
            return "physics";
          }
          if (id.includes("/src/editor/")) {
            return "editor";
          }
          // Let Rollup separate shared helpers from lazy model factories. Grouping
          // every world folder forced a tiny startup helper to load all its models.
          // The 32 authored level bundles above retain their explicit boundaries.
        }
      }
    }
  },
  server: {
    host: true,
    port: 5173
  },
  test: {
    testTimeout: 15000,
    hookTimeout: 15000
  }
});

