# Beta 2.0.7 · Mapa táctil, sonido, HUD y clima

Se compararon compilaciones de producción servidas en local en Chrome sin interfaz con ANGLE D3D11. El [CSV](beta-2.0.7.csv) recoge las 320 etapas de cada GPU en alto, 1280 × 720 y escala 1. Se inició cada etapa, se simuló la introducción con las tres cámaras y se midieron 18 intervalos de renderizado, ampliados a 60 en las 91 etapas seleccionadas por el informe de 2.0.5. La carga mide la llamada a startStage. Las llamadas de dibujo corresponden al último fotograma de cada muestra.

| GPU | FPS antes → después | Carga local media (ms) | Etapas con algún intervalo redondeado superior a 33 ms |
|---|---:|---:|---:|
| UHD 630 | 51,88 → 52,11 | 317,5 → 317,8 | 75 → 66 |
| GTX 1060 | 59,85 → 59,84 | 308,6 → 291,0 | 3 → 2 |

Los FPS agregados usan la media armónica por etapa. Una pasada corta permite detectar cambios grandes, pero no garantiza fluidez sostenida ni mide la descarga por Internet. Parte de la referencia de la GTX coincidió con pruebas de CPU, por lo que la diferencia de carga no puede atribuirse al parche.

## Mapa y audio

Chrome con UHD 630, entrada táctil emulada, 844 × 390 y densidad 2. Con todos los mundos desbloqueados se repitieron dos series de tres gestos de zoom con desplazamiento por modo, partiendo del mínimo. El mapa animado pasó de 52,0 y 51,5 FPS a 53,8 y 58,2. El estático pasó de 51,7 y 51,7 a 58,2 y 57,9. En reposo al mínimo se midieron 59,8 FPS en las dos versiones. El centro de 39 de 39 marcadores visibles recibió la prueba de puntero, antes 31 de 39. La desviación máxima de posición fue 0,26 píxeles CSS o menos.

Antes, la música arrancó con el volumen del elemento multimedia y cambió a Web Audio tras los toques. Ahora la ganancia de Web Audio fue 0,32 al entrar y tras cinco toques. Esto verifica la ruta del audio, no el volumen físico de los altavoces.

## HUD y partículas

En M6-N1-E2 Airport se midió el reloj con la bomba y la pausa en 568 × 320, 667 × 375, 740 × 360, 844 × 390, 932 × 430, 1024 × 768, 1366 × 768 y 1920 × 1080. Se revisaron capturas de 568 y 844 píxeles de ancho. En la integrada se mantuvieron 42 llamadas de dibujo en Airport.

Quedan pendientes la reproducción del parpadeo y los 15 FPS en teléfono físico, la comprobación auditiva en el dispositivo y las partidas completas.
