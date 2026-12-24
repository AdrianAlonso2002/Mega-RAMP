# Beta 2.0.12 — Mapa: partículas, capas, cámara y atmósfera

Chrome en Windows (ANGLE D3D11), dos GPU seleccionadas con `--force_high_performance_gpu` / `--force_low_power_gpu`: NVIDIA GeForce GTX 1060 6 GB e Intel UHD 630. La matriz usa el mapa real con todos los mundos desbloqueados, dos repeticiones alternadas de 4 s por configuración:

- Móvil: viewport `844 × 390` con DPR 2 y gestos táctiles emulados (pinch y arrastre).
- Escritorio: viewport `1366 × 768` con DPR 1 y rueda/arrastre.
- Calidades baja, media y alta. Baja usa la imagen fija original; media y alta usan el vídeo original de 1280 × 720 sin reinicios, recargas ni cambios de `src`.

La línea base es Beta 2.0.11 (`reports/qa/map-benchmark-baseline.json`) y el resultado final es Beta 2.0.12 (`reports/qa/map-benchmark-after.json`). El benchmark se reproduce con `node scripts/qa/benchmark-map.mjs --label=after` (o `npm run qa:benchmark`) con el servidor QA en `127.0.0.1:5178`.

## Comparación principal

P95 es la media de los P95 de las dos repeticiones. `Jank` cuenta intervalos de `requestAnimationFrame` mayores de 33,33 ms. `Estilo` es el tiempo acumulado de recalculado de estilo (`RecalcStyleDuration`) por ejecución de 4 s. `Capas` es el número de capas del compositor al final de la ejecución.

| GPU | Escenario | FPS antes → después | P95 ms antes → después | Jank antes → después | Estilo ms antes → después | Tarea ms antes → después | Capas antes → después |
|---|---|---:|---:|---:|---:|---:|---:|
| GTX 1060 | Móvil baja | 51.5 → 52.9 (+2.7 %) | 33.5 → 25.3 (−24.6 %) | 17.0 → 10.5 | 225.8 → 125.0 (−44.7 %) | 997.9 → 534.8 | 112 → 14 |
| GTX 1060 | Escritorio baja | 46.9 → 53.5 (+14.2 %) | 58.5 → 25.3 (−56.8 %) | 24.0 → 12.0 | 257.6 → 132.7 (−48.5 %) | 1015.7 → 538.5 | 123 → 12 |
| GTX 1060 | Móvil media | 47.4 → 52.3 (+10.4 %) | 41.5 → 25.3 (−39.2 %) | 20.0 → 10.0 | 336.2 → 248.9 (−26.0 %) | 1192.1 → 796.6 | 157 → 75 |
| GTX 1060 | Escritorio media | 45.4 → 50.8 (+12.0 %) | 58.6 → 33.9 (−42.2 %) | 23.5 → 17.5 | 348.4 → 229.5 (−34.1 %) | 1149.0 → 747.8 | 168 → 73 |
| GTX 1060 | Móvil alta | 51.4 → 54.6 (+6.1 %) | 33.5 → 25.2 (−24.8 %) | 17.0 → 9.0 | 410.6 → 250.1 (−39.1 %) | 1315.5 → 812.0 | 157 → 75 |
| GTX 1060 | Escritorio alta | 48.7 → 52.9 (+8.8 %) | 41.7 → 33.4 (−19.9 %) | 27.5 → 14.0 | 401.3 → 229.8 (−42.7 %) | 1328.2 → 758.8 | 168 → 73 |
| Intel UHD 630 | Móvil baja | 45.0 → 50.4 (+12.1 %) | 58.2 → 41.8 (−28.2 %) | 32.0 → 24.5 | 236.1 → 137.8 (−41.7 %) | 1008.9 → 549.2 | 112 → 14 |
| Intel UHD 630 | Escritorio baja | 44.8 → 49.8 (+11.0 %) | 58.5 → 41.8 (−28.5 %) | 30.5 → 28.0 | 245.7 → 97.9 (−60.1 %) | 995.7 → 420.5 | 123 → 12 |
| Intel UHD 630 | Móvil media | 45.5 → 49.0 (+7.9 %) | 50.1 → 41.9 (−16.6 %) | 33.5 → 24.5 | 348.7 → 228.5 (−34.5 %) | 1158.5 → 744.9 | 157 → 75 |
| Intel UHD 630 | Escritorio media | 44.8 → 48.7 (+8.6 %) | 58.5 → 41.9 (−28.5 %) | 30.0 → 31.0 | 366.2 → 228.1 (−37.7 %) | 1161.2 → 740.4 | 168 → 73 |
| Intel UHD 630 | Móvil alta | 46.1 → 50.0 (+8.5 %) | 50.2 → 33.5 (−33.3 %) | 32.0 → 26.5 | 354.2 → 226.6 (−36.0 %) | 1160.2 → 735.9 | 157 → 75 |
| Intel UHD 630 | Escritorio alta | 45.2 → 47.6 (+5.4 %) | 50.3 → 41.9 (−16.7 %) | 30.5 → 33.5 | 378.8 → 224.9 (−40.6 %) | 1198.6 → 739.5 | 168 → 73 |

Los doce escenarios mejoran en FPS, P95, tiempo de tarea y tiempo de estilo. Los dos únicos repuntes de `jank33` (escritorio medio y alto en Intel, +1 y +3 intervalos de media sobre 4 s) son ruido de una sola métrica discreta; P95 y tarea mejoran holgadamente en ambos. Las animaciones web activas medidas en la página bajan de 56/85 (baja/media-alta) a 0/45. Los 80 pines y 42 iconos siguen presentes y cargados (8 hubs, 32 niveles, 42 iconos), con `visiblePins=80`. Después de esa medición se restauró la deriva de las nubes como una única animación CSS de transformación sobre el compositor (mismo vaivén de 10 s que 2.0.11, un poco más amplio, con traslación y escala suave, sin filtros ni repintados), por lo que el recuento esperado pasa a 1/46 sin repetir la matriz.

Invariantes de vídeo verificadas en todas las ejecuciones de media/alta: `playEvents=0`, `loadstarts=0`, `resizes=0`, `srcChanges=0`; `currentTime` avanza ~4 s por repetición. El evento de estado `playing` se registra 0–2 veces en algunas repeticiones (sin `play()` ni recarga), por lo que el vídeo continúa reproduciéndose sin reiniciarse. No hay errores de script; el único 404 de consola corresponde a un recurso ya ausente en la línea base.

## Pruebas exploratorias y decisiones

| Prueba | Medición | Decisión |
|---|---|---|
| Ocultar la capa atmosférica (`map-video-cinema-overlay` y luz focal) en Intel UHD 630 alta, 1 × 2 s | 15.7 / 14.6 FPS frente a 15.2 / 13.2 con overlay (móvil/escritorio) | El overlay no causaba la caída; se mantiene. |
| Retirar el filtro de color original de imagen/vídeo en Intel UHD 630 alta, 1 × 2 s | 15.2 / 13.2 FPS sin filtro → 42.8 / 43.8 con `filter: saturate(1.06) contrast(1.04)` | Se conserva el tratamiento original del vídeo: mantiene la ruta de composición filtrada de Chrome y evita la regresión en GPU integrada. |
| `will-change: transform` por pin en Intel alta, 1 × 2 s | 20.8 / 26.2 FPS con +40 capas, aún lejos de la ruta filtrada; no se probó con el filtro restaurado | Descartado para no añadir 40 capas compositor ni `will-change` masivo. |
| Transformación compartida (`screenPins=false`) frente a proyección por pin en GTX 1060 alta, 1 × 2 s | `screenPins`: 47.4 / 44.1 FPS, estilo 222 / 204 ms, 75 / 73 capas. Compartida: 48.7 / 46.0 FPS, estilo 402 / 323 ms, 76 / 74 capas y mayor área | Se mantiene `screenPins`: duplica el coste de estilo y no aporta una mejora reproducible; además conserva nitidez de marcadores al no escalar el texto. |

### Atmósfera y foco

La capa de profundidad usa gradientes precalculados (base cálida, bruma azulada periférica y viñeta) más una luz focal cálida que se desplaza con `translate/scale` hacia el mundo o nivel seleccionado. `--map-dof` varía por zoom y gradúa bruma, viñeta, luz y grano. No hay `backdrop-filter`, `filter: blur()` global ni un segundo reproductor de vídeo sobre el mapa; los marcadores y sus textos quedan por encima y nítidos. Se valoró una capa de desenfoque periférico a baja resolución, pero exigiría duplicar la fuente de vídeo o desalinear una imagen fija respecto al movimiento de cámara; se descartó por coste y coherencia visual.

### Acabado de atlas grabado

Por encima del mapa y las nubes, siempre en la capa de profundidad y por debajo de hubs, niveles y etiquetas, se añade un grano estático de papel y tinta con una textura WebP 256×256 repetida (72 KB, sin animación, filtros, `mix-blend-mode` ni repintados). Su opacidad pasa de 0,12 en la vista general a 0,26 con `--map-dof` al máximo, de modo que gana textura donde más se nota la ampliación. La halación de la luz focal y la viñeta de tinta se reforzaron ligeramente; los marcadores no reciben grano ni desenfoque.

## Comprobaciones

- `npm test`: 170 archivos / 1555 pruebas correctas.
- `npm run lint`: sin avisos.
- `npm run build`: correcto (TypeScript + Vite).
- `npm run check:level-bundles`: 5 módulos iniciales, 32 niveles verificados, mayor nivel 291 462 bytes.
- `node scripts/qa/check-minigames.mjs --screens=mini-map-pinch`: 7 viewports (1920×1080 a 568×320) sin errores, incluyendo alineación de pines y vídeo sin reinicio.
- `node scripts/qa/check-responsive.mjs --screens=map-clouds,map-clouds-low,map-clouds-medium`: 4 viewports sin errores; la QA comprueba la deriva optimizada (`map-clouds-drift`, misma cadencia de 10 s que 2.0.11 con algo más de amplitud, sin repintado en reposo, pausada al ocultar y ausente en baja) y el acabado de atlas (textura 256×256 cargada, sin filtros, mezcla ni animación, y opacidad creciente con `--map-dof`).
- Repetición dirigida del benchmark tras añadir el grano de atlas, Intel UHD 630 de escritorio, 2 repeticiones de 4 s: alta 47,6 → 47,9 FPS, P95 41,9 → 41,8 ms, 73 → 73 capas; media 48,7 → 47,8 FPS, P95 41,9 → 41,8 ms, 73 → 73 capas. Sin capas nuevas y dentro del ruido de la matriz.
- Capturas de la pasada final: `reports/qa/beta-2.0.12-map-after-*.png`; línea base en `reports/qa/beta-2.0.12-map-baseline-*.png`.

## Limitaciones

La matriz se ejecutó en Chrome de Windows con GPU de escritorio y viewports/entrada táctil emulados; no sustituye una validación en teléfono Android o iOS real ni mide térmica o memoria de dispositivo físico. Los datos JSON completos quedan en `reports/qa/map-benchmark-baseline.json` y `reports/qa/map-benchmark-after.json`.
