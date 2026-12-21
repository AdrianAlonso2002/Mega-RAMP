# Mega RAMP · Beta 2.0.7 y Beta 2.0.8

El [CSV por etapa](beta-2.0.8.csv) contiene 1.920 comparaciones. Cada fila identifica la gráfica, la calidad y la etapa. Los sufijos 207 y 208 identifican las compilaciones de producción.

| Gráfica | Calidad | FPS 207 → 208 | Carga media en ms | Mediana en ms | Llamadas de dibujo |
|---|---|---:|---:|---:|---:|
| UHD 630 | Bajo | 59,76 → 59,86 | 246,6 → 248,6 | 142,5 → 142 | 53,8 → 54,7 |
| UHD 630 | Medio | 57,99 → 59,36 | 293,2 → 264,2 | 191,5 → 175,5 | 57,3 → 57,3 |
| UHD 630 | Alto | 52,08 → 51,54 | 336,6 → 345,6 | 238,5 → 250 | 58,1 → 58,1 |
| GTX 1060 | Bajo | 59,65 → 59,82 | 248,5 → 256,1 | 147 → 142 | 53,7 → 54,8 |
| GTX 1060 | Medio | 58,82 → 59,58 | 290,7 → 271,2 | 191,5 → 173,5 | 57,1 → 57,2 |
| GTX 1060 | Alto | 59,85 → 59,86 | 305,6 → 302,3 | 196,5 → 194,5 | 58,1 → 58,2 |

## Método

Chrome sin interfaz en Windows, WebGL 2 y ANGLE D3D11. Se verificó el adaptador en cada sesión. La resolución fue 1280 × 720 con escala interna 1. La referencia incluye los cambios locales presentes al iniciar las pruebas. Ambas versiones usaron los mismos datos de las etapas.

Se cronometró startStage con recursos servidos en local, recorriendo las etapas en orden y reutilizando la caché dentro de cada sesión. Se simuló la introducción con las tres cámaras y se midieron 20 intervalos de renderizado al comienzo de la partida con la cámara original. Los FPS son la media armónica de las 320 tasas por perfil. P95 y peor intervalo están en milisegundos. Las llamadas corresponden al último fotograma de cada muestra. Las columnas de geometrías y texturas cuentan objetos registrados por Three.js. El consumo en bytes de VRAM queda sin medir.

En bajo y medio se ejecutaron dos navegadores simultáneos, uno por GPU. En alto, la pasada simultánea pasó de 50,74 a 48,94 FPS en Intel y de 59,36 a 40,27 en NVIDIA. Se repitió alto completo en ambas versiones con cada GPU por separado. La tabla usa estas repeticiones. Las columnas de ejecución simultánea conservan los resultados iniciales. La actividad compartida del equipo introduce variación y parte de la referencia coincidió con compilaciones y comprobaciones visuales.

## Repeticiones y revisión visual

Las últimas cuatro columnas contienen las 13 repeticiones individuales con 90 intervalos, elegidas por una muestra inferior a 30 FPS o una pérdida mayor de 10 FPS. En la integrada en alto, M2-N2-E4 pasó de 31,13 a 30,72 FPS y M3-N3-E4 de 32,33 a 32,85. Las 13 repeticiones superaron los 30 FPS de media. Las muestras cubren el inicio de la partida y permiten detectar caídas, con alcance limitado para evaluar recorridos completos y descargas por Internet.

Se comprobaron los márgenes de la bomba en ocho tamaños de pantalla y se inspeccionaron capturas de Airport, Mesegal y Japón. Escena y vista previa del editor comparten la actualización del clima de SceneManager. Queda pendiente la comparación visual exhaustiva del editor y la prueba en móviles físicos.
