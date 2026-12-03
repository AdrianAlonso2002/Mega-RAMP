# Asignar música

La configuración está en `src/config/music.json`. Un valor `null` conserva la música sintetizada. Cada nivel tiene una entrada; su música se mantiene entre sus diez etapas.

1. Copia las canciones de niveles en `public/audio/levels/` y las de minijuegos en `public/audio/minigames/`.
2. Escribe su ruta pública en el JSON, sin `public`:

```json
{
  "levels": { "M1-N1": "/audio/levels/villamanta.mp3" },
  "minigames": { "sota": "/audio/minigames/sota.mp3" }
}
```

Este ejemplo muestra solo dos entradas: conserva las demás al editar el archivo. MP3 es una opción compatible con Android e iOS. Los archivos se reproducen en bucle y solo se cargan al entrar en su nivel o minijuego. Las rutas respetan la carpeta de GitHub Pages automáticamente.

La música asignada al nivel tiene prioridad sobre la música indicada por sus etapas. Si un archivo no carga, se usa la alternativa sintetizada. El volumen y el silencio se controlan desde las opciones habituales. Al salir del minijuego se recupera la canción del menú.
