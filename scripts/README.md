# Scripts de Mega RAMP

Los scripts de esta carpeta no forman parte del paquete que se publica en `dist/`. Se agrupan por uso:

## Compilación y desarrollo

- `editor-stage-sync.ts`, `editor-stage-fragments.ts`, `music-catalog.ts`, `game-cache.ts` y `game-cache.mjs`: plugins y service worker que usa `vite.config.ts`.
- `patch-rapier-init.mjs`: parche de `postinstall` sobre `@dimforge/rapier3d-compat`.
- `project-file-write.ts`, `editor-stage-data.mjs` y `lib/media-inputs.mjs`: utilidades compartidas por el servidor de desarrollo y las herramientas de medios.

## Comprobaciones habituales

- `check-level-bundles.mjs`: comprueba los límites de los chunks de `dist/` tras `npm run build`.
- `qa/check-runtime.mjs`, `qa/check-responsive.mjs` y `qa/benchmark-map.mjs`: QA de navegador con `npm run qa:serve`; sus resultados se guardan en `reports/qa/`.
- `qa/audit-project.mjs`: inventario de solo lectura del proyecto.
- `check-responsive.mjs`: punto de entrada compatible que delega en `qa/check-responsive.mjs`.

## Mantenimiento de recursos (acciones explícitas)

- `optimize-media.mjs`, `audit-audio.mjs` y `audio-lossless.mjs`: optimización y auditoría de imágenes/audio. `audio-lossless.mjs` usa `@ffmpeg-installer/ffmpeg`, por eso la dependencia se mantiene mientras exista esta herramienta.
- `normalize-character-outlines.mjs` y `character-outline-pixels.mjs`: reparación determinista de contornos de personajes (`npm run outline:characters`).
- `build-minigame-art.mjs`: regenera el arte de minijuegos (`npm run art:minigames`).

## Utilidades manuales de un solo uso

Estos archivos se conservan como referencia para repetir una preparación concreta de arte o una revisión puntual. No se ejecutan en CI, no tienen script de npm y pueden sobrescribir recursos de `public/` o `art/`; úsanse solo a propósito y sobre una copia de trabajo:

- `batch_clean_characters.cjs`: limpieza masiva puntual de PNG de personajes.
- `prepare-funko-art.mjs`: convierte las fuentes de figuras de `art/source/media/assets/toys/` a WebP publicados.
- `generate-app-icons.mjs`: regenera los iconos PWA de 192 y 512 px.
- `skin-render-check.html`: página manual de comprobación de poses de skins con el servidor de desarrollo.
- `qa/check-editor-open.mjs`, `qa/check-minigames.mjs`, `qa/audit-art.mjs` y `qa/models*.{mjs,js}`: arneses de revisión concretos (apertura del editor, minijuegos, arte aprobado y comparación de modelos) que se lanzan a mano.

## Histórico

`archive/` contiene las herramientas retiradas del flujo habitual; su alcance y advertencias están en [archive/README.md](archive/README.md).
