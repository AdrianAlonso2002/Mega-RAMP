# Revisión de partidas, menús y carga

Revisión del 9 de diciembre de 2026. Las pruebas de navegador usan un perfil temporal y el servidor QA en el puerto 5178. No se modifica la partida del navegador habitual ni los mapas, la música o los tiempos.

## Partidas y progreso

- Comprobada una partida nueva sin permisos de administrador ni niveles desbloqueados.
- Añadida una prueba de ida y vuelta con las 320 etapas, récords independientes, medallas, skins, colores de bola y estadísticas de los tres minijuegos. Exportar, borrar, importar y recargar conserva los datos.
- Las pruebas existentes cubren JSON inválido, versiones incompatibles, almacenamiento lleno, copia de recuperación y premios que solo se anuncian una vez.
- Corregida la lectura de la información auxiliar de revelado del mapa. Un JSON válido que contenga `null`, un objeto o identificadores inválidos ya no puede romper la navegación.
- Al importar otra partida se reinicia el historial visual de revelado, evitando arrastrar las animaciones vistas de la partida anterior. Los desbloqueos siguen dependiendo de la partida importada.

## Recorrido de menús

La prueba de navegador recorre la intro, Opciones, confirmación y cancelación del borrado, importación de un archivo real mediante el selector, Personajes, Mundos y los tres minijuegos. Repite entradas y salidas y comprueba la vuelta desde Personajes a la pausa y al juego. Incluye la salida del último nivel hacia los créditos.

Resultado: 43 comprobaciones correctas en cada tamaño, 86 en total, sin errores de ejecución ni de consola.

Se comprueba que las capturas de los minijuegos estén decodificadas, que las transiciones terminen y que no queden los lienzos de pantallas anteriores. La emulación usa 1366 × 726 y 780 × 360, en horizontal.

## Carga y rendimiento

### Correcciones

- La selección de personajes libera ahora las geometrías, materiales y textura del suelo que posee, además del renderizador. Conserva las texturas compartidas del personaje.
- Las partículas de una misma ráfaga conservan su geometría hasta que termina la última partícula y liberan también su material. Antes la primera partícula descartaba la geometría compartida y el material no se liberaba explícitamente.
- Al volver desde el resultado del nivel al mapa se libera la etapa y su jugador. Antes permanecían en memoria hasta cargar otra etapa o regresar al menú principal.
- La destrucción del área de prueba admite llamadas repetidas sin volver a liberar sus recursos.

### Mediciones

En escritorio, después de salir de cada una de las ocho cargas de prueba quedan **7 geometrías** en el renderizador principal. Tras visitar las cuatro etapas diferentes quedan **26 texturas y 13 programas**; esas cifras permanecen estables durante la segunda vuelta. La caché general de texturas queda en 17 entradas. Se trata de contadores de Three.js, no de megabytes de RAM o VRAM.

Preparación observada en la ejecución de escritorio, redondeada al milisegundo. Excluye la espera visual mínima de la pantalla de carga.

| Etapa | Primera visita | Segunda visita |
|---|---:|---:|
| M1-N1-E1 | 594 ms | 138 ms |
| M5-N2-E9 | 337 ms | 193 ms |
| M6-N1-E4 | 698 ms | 536 ms |
| M8-N4-E10 | 514 ms | 394 ms |

Estos tiempos proceden de Chrome sin ventana con SwiftShader y recursos locales. Sirven para detectar bloqueos y revisar la reutilización; no representan los FPS de un móvil físico ni los tiempos de descarga de GitHub Pages.

El análisis de la compilación comprueba los 32 niveles independientes y cinco módulos de arranque, sin cargar estáticamente el editor, Rapier, las etapas ni las factorías completas de modelos.

## Evidencias y límites

Verificación final correcta: `npx tsc --noEmit`, `npm run build`, `npm run lint` y suite completa con **1.426 pruebas pasadas, cero fallidas**. El análisis de separación de carga verifica los 32 niveles.

- `reports/qa/final-flow-browser.json`: comprobaciones y recursos de navegador.
- `reports/qa/final-flow-tests.json`: suite automatizada.
- `reports/qa/check-final-flow.mjs` y `final-flow.html`: recorrido reproducible.
- `tests/character-preview-lifetime.test.ts`: liberación de recursos y ráfagas.
- `tests/progress-final-review.test.ts`: persistencia completa y metadatos de mapa dañados.

La primera ejecución completa tuvo un único agotamiento de tiempo en la construcción de modelos de Covadonga, a los 5.039 ms. Las 15 pruebas de ese archivo pasaron al repetirlo aislado. Se ajustó únicamente el límite de esa comprobación a 20 segundos, como la construcción completa de escenas del test contiguo. No se suprimieron ni relajaron aserciones; el test valida la geometría de diez etapas y no establece un presupuesto de fotograma del juego.

No se han jugado manualmente las 320 etapas en esta revisión. La exportación mediante el diálogo nativo de iOS/Android está cubierta por pruebas de la API de compartir y su alternativa de descarga; comprobar las ventanas del sistema y la GPU requiere un dispositivo físico.
