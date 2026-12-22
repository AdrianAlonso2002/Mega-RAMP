# Beta 2.0.10 · Descarga y compatibilidad

Medición local en Chrome para Windows, GTX 1060, gráficos altos. Recorrido de inicio a Mundos, seguido de Villamanta, Calle Río Tajo, etapas 1 y 2. Se desactivó la intervención del service worker en esta medición para observar lo que llega desde el servidor y la reutilización de la caché HTTP. Los bytes proceden de Resource Timing y solo cuentan peticiones terminadas durante la ventana observada.

| Recorrido | Caché fría | Segunda visita |
|---|---:|---:|
| Inicio y Mundos | 14.886.600 bytes | 0 bytes transferidos |
| Etapa 1 y primeros 2,3 s de precarga | 12.653.780 bytes | 0 bytes transferidos |
| Cambio a la etapa 2 | 0 bytes adicionales | 0 bytes adicionales |
| Tiempo hasta completar startStage en etapa 1 | 2,71 s | 0,87 s |
| Tiempo hasta completar startStage en etapa 2 | 0,62 s | 0,28 s |

En cada pasada sin limitación de red se registró una sola petición terminada para la canción M1-N1 y una para E5. La muestra lenta limitó la descarga a 200.000 bytes/s y añadió 150 ms de latencia desde la entrada en Mundos. La primera etapa tardó 30,01 s y el cambio a etapa 2 tardó 4,11 s. En la primera etapa se registraron 3.781.020 bytes de peticiones terminadas. Las canciones aún estaban pendientes al cerrar la ventana de muestreo. Estas cifras corresponden al servidor local con limitación artificial.

El selector de personajes completó ocho ciclos de montaje y cierre en Chrome, con liberación del contexto, pérdida forzada y restauración en el primer ciclo, y continuidad del contexto principal. La orientación y el bloqueo simultáneo de la interfaz se comprobaron con pruebas automatizadas. La validación en iPhone, iPad y Android físicos, las partidas completas y los bytes de VRAM quedan pendientes.
