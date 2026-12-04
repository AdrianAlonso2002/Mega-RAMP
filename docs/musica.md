# Asignar música

La configuración está en `src/config/music.json`. Un valor `null` conserva la música sintetizada. Cada nivel tiene una entrada; su música se mantiene entre sus diez etapas.

1. Copia las canciones de niveles en `public/audio/levels/` y las de minijuegos en `public/audio/minigames/`.
2. Escribe su ruta pública en el JSON, sin `public`:

```json
{
  "levels": { "M1-N1": "/audio/levels/villamanta.mp3" },
  "minigames": { "sota": "/audio/minigames/minijuego1.mp3", "bombas": "/audio/minigames/minijuego2.mp3", "buscados": "/audio/minigames/minijuego3.mp3" }
}
```

Este ejemplo muestra una entrada de nivel y las tres asignaciones actuales de minijuegos: conserva las demás al editar el archivo. MP3 es una opción compatible con Android e iOS. Los archivos se reproducen en bucle y solo se cargan al entrar en su nivel o minijuego. Las rutas respetan la carpeta de GitHub Pages automáticamente.

Al pulsar Jugar se detiene la música del menú y se solicita la reproducción del minijuego dentro del mismo gesto, para permitirla también en móvil. Las nubes esperan tanto a sus recursos visuales como a la confirmación de reproducción del navegador; el cronómetro permanece detenido hasta que termina la transición. Si el audio está silenciado no se espera sonido. Si la carga falla o tarda más de 15 segundos, se utiliza la música sintetizada para evitar bloquear la entrada.

La música asignada al nivel tiene prioridad sobre la música indicada por sus etapas. Si un archivo no carga, se usa la alternativa sintetizada. El volumen y el silencio se controlan desde las opciones habituales. Al salir del minijuego se recupera la canción del menú.

Los minijuegos tienen una mezcla propia: los MP3 usan un nivel base del 32 % y el canal de efectos un factor de 0,9, siempre multiplicados por los volúmenes elegidos en Opciones. La música pasa por una ganancia Web Audio para aplicar el ajuste también en iOS. Al salir se restaura la mezcla habitual; no se modifican las preferencias guardadas.
