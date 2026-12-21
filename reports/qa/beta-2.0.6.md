# Mega RAMP · Beta 2.0.5 → 2.0.6

## Resultados en alta con Intel UHD 630

| Grupo | FPS | Carga local en ms | Etapas con pico >33 ms | >50 ms | >100 ms |
|---|---:|---:|---:|---:|---:|
| 320 etapas | 48.55 → 51.81 | 332.96 → 312.34 | 136 → 64 | 66 → 32 | 9 → 3 |
| Mundo 1 | 53.4 → 56.13 | 324.45 → 288.05 | 15 → 5 | 6 → 2 | 1 → 0 |
| Mundo 2 | 45.43 → 49 | 299.7 → 255.4 | 21 → 14 | 14 → 9 | 3 → 0 |
| Mundo 3 | 53.41 → 54.91 | 210.32 → 214.15 | 9 → 5 | 5 → 5 | 1 → 1 |
| Mundo 4 | 50.64 → 55.04 | 315.65 → 278.48 | 20 → 6 | 10 → 3 | 1 → 0 |
| Mundo 5 | 46.38 → 49.18 | 396.1 → 391.7 | 18 → 13 | 8 → 3 | 0 → 0 |
| Mundo 6 | 44.51 → 48.42 | 429.65 → 402.2 | 23 → 8 | 11 → 5 | 2 → 1 |
| Mundo 7 | 52.89 → 54.78 | 409.18 → 387.32 | 10 → 4 | 4 → 2 | 0 → 0 |
| Mundo 8 | 44.22 → 48.59 | 278.63 → 281.43 | 20 → 9 | 8 → 3 | 1 → 1 |
| Grupo de 91 | 41.47 → 44.74 | 339.66 → 329.33 | 71 → 37 | 40 → 21 | 7 → 3 |

En las 320 etapas, 80 dejaron de superar los 33 ms y 8 pasaron a superarlos. En el grupo original de 91, fueron 38 y 4 respectivamente. La carga media total bajó 20,62 ms. La carga subió 3,83 ms en el mundo 3 y 2,8 ms en el 8. El recorrido completo incluye seis etapas bajo 30 FPS de media en 2.0.5 y una en 2.0.6. El máximo de intervalo superó los 100 ms en M3-N3-E8 (121 ms), M6-N2-E2 (115 ms) y M8-N1-E1 (101 ms).

## Comprobaciones específicas

En el conjunto de 960 trayectorias por versión, el número de etapas con algún paso de giro superior a 10° bajó de 56 a 0 y con cambio de longitud del paso superior a 2 unidades, de 77 a 0. En M1-N2-E1, incluyendo el enlace con la cámara del autobús, el máximo de giro pasó de 38,76° a 1,41°. En M6-N4-E10 pasó de 18,98° a 6,41°. Nueve etapas necesitaron la toma corta de seguridad.

En cuatro etapas se probaron por separado la actualización de sombras, la resolución y el orden de dibujo. Al bajar temporalmente la escala a 0,55 los FPS se acercaron a 60. Se descartó esa reducción y se mantuvo la actualización de sombras. Ordenar toda la geometría por distancia alteraba píxeles en superficies superpuestas. La versión final dibuja el cielo tras las superficies opacas en alta durante el juego en M5-N1-E7, M5-N4-E7, M5-N4-E8 y M6-N2-E5. En la prueba de orden del cielo, los cuatro encuadres iniciales de juego dieron los mismos píxeles. En el vuelo de M5-N4-E7 se detectaron diferencias, por lo que todas las cinemáticas mantienen el orden anterior.

La comprobación adicional de 180 intervalos en 22 etapas se conserva aparte. En esta serie se repitieron los cuatro escenarios del cielo y Big Ben tras sus cambios finales. M5-N4-E8 (29,98 FPS) y M6-N2-E5 (28,46 FPS) quedaron por debajo de 30. Hubo picos de más de 100 ms incluso en algunas etapas con mejor media. Las repeticiones son sesiones selectivas con diferentes condiciones de caché. Los resultados fluctúan con la carga del equipo.

## Método y límites

- Chrome sin ventana a 1280 × 720 con ANGLE D3D11. Se comprobó el adaptador WebGL, el perfil alto, el identificador de cada etapa y la escala interna, que coincidió en las 320 parejas. Se usaron compilaciones de producción en un servidor local, una sesión por versión con caché progresiva. No se midió Internet ni una GTX.
- El grupo de 91 procede de [la medición anterior](beta-2.0.5.csv). Se volvió a medir la versión anterior con el mismo protocolo que la actual. Los recuentos pueden variar entre pasadas. Se cuentan intervalos redondeados al milisegundo, no etapas con FPS medios inferiores a 30.
- La carga mide la llamada a startStage hasta su resolución. Incluye la preparación y la cobertura mínima al entrar en un nivel. Las introducciones se simularon a 30 pasos por segundo hasta la entrega del control en los modos 1, 3 y 2, sin esperar su duración real. La prueba de dibujo usa el encuadre resultante tras el último modo, con 60 intervalos en las 91 etapas y 18 en el resto, excluyendo el primer intervalo. Los FPS son la media armónica de las tasas por etapa. Se conservaron los resultados de la pasada completa sin sustituir sus tiempos por las repeticiones.
- Las pruebas de trayectoria miden el mayor desplazamiento en unidades del juego, el mayor giro en grados y el mayor cambio de longitud del paso. El control de saltos marca giros por encima de 10° o variaciones de paso superiores a 2 unidades. No equivale a una inspección visual continua de todas las perspectivas ni a jugar las 320 etapas hasta la meta. Los obstáculos móviles pueden cambiar después de planificar el recorrido.
- Una primera prueba que interrumpía la introducción mostró que esperar hasta 65 ms al trabajo pendiente de la GPU elevaba la carga. La versión final limita esa espera a 32 ms, la solapa con la limpieza y reduce el área sombreada únicamente en el dibujo de preparación oculto. Los resultados de la prueba intermedia no forman parte de la tabla.

## Transiciones de nubes

En la referencia, cuatro fallos inducidos en diez transiciones dejaron cero fotogramas intermedios de salida. En la prueba final se alternaron 100 transiciones hacia delante y atrás, incluyendo 20 cancelaciones nativas, 20 errores al crear la animación, 20 bloqueos de 490 ms durante la preparación, cinco esperas de 1,6 s y pulsaciones repetidas. Se observó el desplazamiento del primer panel de nubes con requestAnimationFrame. En las 100 se registraron al menos 16 fotogramas intermedios, cobertura durante la preparación y retirada al terminar. Es una prueba del componente en Chrome, sin reproducir cada ruta de menú en dispositivos físicos.

## Datos

- [Rendimiento de las 320 etapas](beta-2.0.6-rendimiento.csv)
- [Trayectorias de las tres cámaras](beta-2.0.6-camaras.csv)
- [Repeticiones de 180 intervalos](beta-2.0.6-repeticiones.csv)
- [Pruebas de interrupción de nubes](beta-2.0.6-nubes.csv)
