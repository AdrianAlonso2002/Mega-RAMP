# Beta 2.0.10

Comparación local con Beta 2.0.9. El [CSV](beta-2.0.10.csv) contiene 1.920 pares.

| GPU | Calidad | FPS | Carga media (ms) | Muestras por debajo de 30 FPS |
|---|---|---:|---:|---:|
| Intel UHD 630 | Bajo | 59.94 → 59.92 | 233.8 → 222.4 | 0 → 0 |
| Intel UHD 630 | Medio | 59.75 → 60.03 | 256.5 → 231.1 | 0 → 0 |
| Intel UHD 630 | Alto | 50.98 → 51.58 | 330.2 → 328.8 | 0 → 0 |
| GTX 1060 | Bajo | 59.75 → 59.78 | 219.6 → 216.1 | 0 → 0 |
| GTX 1060 | Medio | 59.82 → 59.79 | 229.1 → 228.7 | 0 → 0 |
| GTX 1060 | Alto | 59.88 → 59.87 | 299.8 → 297.3 | 0 → 0 |

Chrome en Windows, 1280 × 720, WebGL ANGLE D3D11 confirmado por sesión. Una GPU por ejecución. Se recorrieron las 320 etapas y se simularon las introducciones con las tres cámaras. Se midieron 20 intervalos al inicio de cada etapa, con la cámara de juego original. Agregación de FPS por media armónica. Carga local medida en startStage, con caché reutilizada en la sesión. Los contadores de geometrías y texturas de Three.js son recuentos de objetos y no miden bytes de VRAM.

La comparación mide el inicio de cada etapa. Quedan pendientes los recorridos completos y pruebas físicas en iOS, Android e iPad.
