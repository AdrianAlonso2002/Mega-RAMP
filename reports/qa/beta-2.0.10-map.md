# Beta 2.0.10 · Atmósfera del mapa

Chrome en Windows, un navegador por pasada, WebGL ANGLE D3D11 confirmado por sesión. Perfil táctil emulado de 844 × 390 con DPR 2, todos los mundos desbloqueados. Bajo usa la imagen fija. Medio y alto usan su vídeo habitual. La fuente y el código de marcadores son los mismos en ambos estados.

## Comparación principal

Dos repeticiones de cuatro segundos por estado, alternadas en la misma sesión, con el tratamiento original restituido para la referencia. La trayectoria de paneo y zoom se calcula según el tiempo transcurrido, desde el zoom mínimo hasta 1,6 y de vuelta. P95 es la media de los P95 de cada repetición. Se cuentan intervalos de requestAnimationFrame mayores de 33,33 ms.

| GPU | Calidad | FPS antes → después | P95 ms antes → después | Intervalos >33,33 ms antes → después |
|---|---|---:|---:|---:|
| Intel UHD 630 | Bajo | 54.0 → 55.3 | 33.5 → 33.4 | 19.0 → 17.5 |
| Intel UHD 630 | Medio | 53.8 → 55.0 | 33.5 → 33.4 | 19.5 → 17.5 |
| Intel UHD 630 | Alto | 53.8 → 55.0 | 33.5 → 33.5 | 20.5 → 18.5 |
| GTX 1060 | Bajo | 56.9 → 57.5 | 25.1 → 16.9 | 6.0 → 2.5 |
| GTX 1060 | Medio | 55.6 → 59.6 | 16.9 → 16.8 | 5.0 → 0.5 |
| GTX 1060 | Alto | 55.0 → 59.6 | 25.2 → 16.8 | 8.0 → 0.5 |

Los 39 marcadores visibles recibieron el puntero por su centro al volver al zoom mínimo en las muestras principales. Se trata de emulación en el PC. El coste térmico y posibles parpadeos en hardware de teléfono quedan pendientes.

## Pruebas exploratorias

FPS y P95 en ms con gestos táctiles sintéticos. Se probaron tres alternativas por separado sobre la capa Atmos. Cada alternativa tiene una sola pasada por configuración y el zoom efectivamente alcanzado puede variar con la cadencia del navegador.

| GPU | Calidad | Atmos | Grano | Blur | Bokeh |
|---|---|---:|---:|---:|---:|
| Intel UHD 630 | Bajo | 51.9 / 33.5 | 51.9 / 33.5 | 54.5 / 33.4 | 55.5 / 33.4 |
| Intel UHD 630 | Medio | 53.3 / 33.5 | 51.9 / 33.5 | 52.1 / 33.5 | 54.0 / 33.4 |
| Intel UHD 630 | Alto | 54.4 / 33.5 | 55.8 / 33.4 | 55.1 / 33.4 | 56.2 / 33.4 |
| GTX 1060 | Bajo | 57.9 / 16.8 | 59.8 / 16.8 | 58.9 / 16.8 | 59.8 / 16.8 |
| GTX 1060 | Medio | 58.0 / 16.8 | 59.8 / 16.8 | 59.4 / 16.8 | 59.8 / 16.8 |
| GTX 1060 | Alto | 57.9 / 16.8 | 59.3 / 16.9 | 59.4 / 16.8 | 59.8 / 16.8 |

El tratamiento final usa una capa de gradación y viñeta. Las pruebas exploratorias de grano, blur y bokeh quedan fuera del CSS final.

La comprobación visual cubrió el zoom mínimo, 0,55, 1 y 1,6 en 1280 × 720 con pines de escritorio y 844 × 390 con DPR 3 y pines táctiles. Se verificaron las fuentes fija y animada, el modo de movimiento reducido, el acoplamiento en escritorio y los atributos de la capa decorativa.
