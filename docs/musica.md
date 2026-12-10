# Música y mezcla de audio

## Canciones de los niveles

Las asignaciones están en `src/config/music.json`. Los 32 niveles tienen su MP3 enlazado, con nombres de `M1-N1.mp3` a `M8-N4.mp3` dentro de `public/audio/levels/`. La canción se mantiene durante E1–E4 y E6–E10; E5 utiliza el tema común de coleccionables. Avanzar o reiniciar una etapa con la misma canción reutiliza la reproducción existente.

1. Copia el MP3 en `public/audio/levels/`.
2. En la entrada del nivel escribe la ruta pública, sin `public`.
3. Conserva el resto de las entradas y comprueba la reproducción en una etapa del nivel.

Ejemplo de una entrada, no del archivo completo:

```json
"M1-N1": "/audio/levels/M1-N1.mp3"
```

Puedes afinar un audio sustituyendo su MP3 y conservando el nombre: no hay que volver a enlazarlo. Recarga para comprobarlo y compila/publica para actualizar GitHub Pages. Se carga la canción seleccionada, no los 32 MP3 al iniciar el menú.

`specialStages.collectibles` asigna `/audio/levels/E5.mp3` a las 32 etapas E5. Al entrar y salir se realiza un fundido cruzado de 750 ms: la pista anterior permanece audible mientras se prepara la nueva, se mezclan suavemente y se libera el recurso anterior al terminar. Solo existen dos pistas durante la transición; el temporizador se elimina después y al salir. Los cambios de volumen siguen aplicándose durante el fundido. La música de los menús, los minijuegos y los avisos conserva su flujo propio.

Para desactivar el tema común, pon `specialStages.collectibles` en `null`; para cambiarlo, sustituye la ruta o el MP3. Las selecciones explícitas guardadas desde el editor siguen teniendo prioridad.

El plugin `scripts/music-catalog.ts` descubre los audios para el selector **Música de fondo (BGM Track)** del editor. Si Ajustes estaba abierto al añadir un archivo, vuelve a abrirlo para ver el catálogo actualizado. Las rutas se adaptan a la carpeta de GitHub Pages.

## Prioridad de una etapa

La música de la etapa tiene prioridad cuando `musicTrack` usa una ruta `file:` o cuando `properties.musicOverride` es `true`. En su ausencia, E5 usa el tema común de coleccionables y las demás etapas la canción global del nivel. Si no hay asignación global ni especial, se conserva la selección heredada de la etapa y su alternativa sintetizada.

## Ambiente de las etapas de coleccionables

E5 añade coral, amarillo y turquesa al shader existente del panorama, con una vuelta lenta de unos 35 segundos. El camino, los personajes, los coleccionables y la interfaz conservan sus materiales y colores. No se añaden mallas, luces, texturas ni pasadas de renderizado. En calidad baja el color es más tenue y estático; el movimiento reducido también detiene el giro. Al pasar a E6 el efecto se desactiva. El Editor 3D utiliza los mismos uniformes y la misma selección de etapa para mostrarlo.

La velocidad angular es constante a 30 y 60 FPS durante E5. Al pausar el juego también se detiene la animación. Volver al menú cancela cualquier fundido pendiente, libera las pistas de la etapa y vuelve a reproducir `menu1.mp3`, incluso si se sale mientras E5 todavía se está preparando.

Si asignas una canción global y una etapa sigue usando otra, revisa su selección guardada y `musicOverride`: no es necesario renombrar ni duplicar el MP3.

Cuando un archivo no carga, el sistema dispone de una alternativa sintetizada. Comprueba los avisos y la reproducción real: añadir una ruta al JSON no comprueba por sí solo que exista ni que el archivo se decodifique en cada navegador.

## Menús, minijuegos y avisos

| Situación | Archivo |
|---|---|
| Menú principal | `public/audio/menu1.mp3` |
| Hub de minijuegos | `public/audio/minigames/menu2.mp3` |
| Sota | `public/audio/minigames/minijuego1.mp3` |
| Bombas | `public/audio/minigames/minijuego2.mp3` |
| Buscados | `public/audio/minigames/minijuego3.mp3` |
| Victoria | `public/audio/win.mp3` |
| Derrota | `public/audio/lose.mp3` |
| Final y créditos | `public/audio/end.mp3` |

Las tres canciones de juego están asignadas en `music.json`. Las dos de menú y las de avisos/final tienen rutas específicas en el sistema de audio.

Al entrar a un minijuego, la reproducción se solicita desde el gesto del usuario y las nubes esperan su preparación junto con la de los recursos visuales. Si está silenciado no se espera sonido; hay una salida de seguridad ante una carga fallida o prolongada. El cronómetro empieza al descubrir la pantalla.

`win` y `lose` utilizan un canal independiente y no sustituyen a la música. La navegación no los corta. Sota utiliza ambos según el resultado; Bombas reproduce win desde 5.000 puntos y Buscados desde 10.000, también si la bola ya estaba desbloqueada. Estos dos juegos no reproducen lose al terminar por debajo de su objetivo. `end.mp3` acompaña la pantalla final, después del resultado normal de M8-N4.

## Volúmenes

Los factores están centralizados en `src/audio/AudioMix.ts` y se multiplican por el volumen de música o efectos elegido en Opciones:

| Canal | Factor base |
|---|---:|
| Música del menú | 0,40 |
| Música de nivel desde archivo | 0,50 |
| Música de minijuego desde archivo | 0,22 |
| Efectos del juego | 0,55 |
| Efectos de minijuego | 0,90 |
| Avisos win/lose | 0,22 |

La música sintetizada tiene sus propias envolventes. Estos valores son ganancias, no una normalización de sonoridad de los archivos: dos MP3 con distinto volumen de origen pueden seguir sonando diferentes. Conviene preparar las canciones con una sonoridad coherente y margen para los efectos antes de asignarlas.

MP3 es la opción utilizada por los recursos actuales. El peso total dependerá de duración y tasa de bits; evita exportar archivos enormes solo por usar la calidad máxima. Revisa también que los bucles no incorporen silencios o saltos audibles. En iOS el sistema utiliza ganancia Web Audio para controlar la mezcla de los archivos una vez activado el audio mediante un gesto.
