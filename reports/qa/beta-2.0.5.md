# Mega RAMP · Beta 2.0.4 → 2.0.5

Chrome sin ventana, WebGL ANGLE D3D11, 1280 × 720, Intel UHD 630 y GeForce GTX 1060 de 6 GB. Versiones de producción servidas en local. Una sesión por GPU, perfil y versión. Orden M1-N1-E1 hasta M8-N4-E10. Se comprueba la etapa activa y el perfil.

| GPU | Calidad | FPS | Carga media ms | Carga p95 ms | Cámara ms/frame | Etapas <30 FPS | Etapas con algún intervalo >33 ms redondeado |
|---|---|---:|---:|---:|---:|---:|---:|
| UHD 630 | Bajo | 59.4 → 59.9 | 216 → 222 | 722 → 727 | 0.552 → 0.169 | 1 → 0 | 18 → 10 |
| UHD 630 | Medio | 60.4 → 60.3 | 238 → 231 | 729 → 726 | 0.488 → 0.160 | 0 → 0 | 11 → 11 |
| UHD 630 | Alto | 56.0 → 55.8 | 298 → 293 | 749 → 745 | 0.496 → 0.204 | 0 → 0 | 94 → 91 |
| GTX 1060 | Bajo | 59.6 → 59.7 | 213 → 213 | 720 → 720 | 0.621 → 0.153 | 0 → 0 | 6 → 5 |
| GTX 1060 | Medio | 59.7 → 59.7 | 239 → 227 | 722 → 722 | 0.496 → 0.143 | 0 → 0 | 6 → 6 |
| GTX 1060 | Alto | 59.9 → 59.9 | 291 → 288 | 724 → 730 | 0.667 → 0.166 | 0 → 0 | 5 → 3 |

Carga desde startStage hasta su resolución, con continuación a partir de E2 y caché progresiva. No incluye internet ni la introducción completa. FPS por media armónica de las tasas de cada etapa. Se registran 14 renders iniciales sin introducción y se descarta el primer intervalo. La medida de cámara suma computeArmFraction por fotograma. worst es el intervalo máximo en ms, calls corresponde al último render y scale a la resolución interna.

Muestras cortas, sensibles a planificación, cachés y otras tareas del equipo. Algunas coincidieron con diagnósticos auxiliares. Las diferencias pequeñas no prueban una mejora ni una regresión. No mide una partida completa, la meta ni la estabilidad prolongada.

## M4-N4-E2 · comprobación adicional

Se retiró el índice de cámara para los muros de esta etapa tras observar tirones. Solo se sustituyó esa etapa en cada serie, por la primera repetición con el código final desde E1 en sesión nueva. Las otras dos repeticiones son de 120 intervalos y no se mezclan en la media. El estado de la caché puede variar frente al recorrido completo.

| GPU | Calidad | Intento descartado FPS | Peor intervalo ms | Final corto FPS / ms máx. | Final largo 1 | Final largo 2 |
|---|---|---:|---:|---:|---:|---:|
| UHD 630 | Bajo | 37.97 | 92 | 59.78 / 23 | 59.96 / 18 | 59.93 / 18 |
| UHD 630 | Medio | 39.51 | 73 | 59.94 / 25 | 59.87 / 18 | 59.92 / 18 |
| UHD 630 | Alto | 50.21 | 52 | 48.21 / 24 | 48.29 / 24 | 47.88 / 24 |
| GTX 1060 | Bajo | 23.88 | 283 | 59.83 / 18 | 59.85 / 18 | 59.78 / 17 |
| GTX 1060 | Medio | 24.25 | 261 | 59.89 / 26 | 59.7 / 20 | 59.17 / 30 |
| GTX 1060 | Alto | 24.45 | 273 | 59.54 / 25 | 59.87 / 18 | 59.67 / 21 |

Al repetir M4-N4-E1 → E2 en una sesión aislada en alto con la UHD 630, la 2.0.4 dio 48,11 / 48,07 / 47,99 FPS en tres muestras largas. En la 2.0.5 las dos muestras largas dieron 48,29 / 47,88 FPS. En la GTX 1060 las dos últimas muestras largas de la 2.0.4 dieron 59,81 / 59,73 FPS. Estas repeticiones de control se mantienen separadas del recorrido de referencia.

[Datos de las 1.920 comparaciones](beta-2.0.5.csv)
