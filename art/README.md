# Recursos de trabajo y archivos del juego

**Las imágenes que utiliza el juego están en `public/`.** Esa carpeta se copia a `dist/` al compilar. El navegador no carga esta carpeta `art/` ni mezcla sus imágenes con las publicadas.

## Por qué existe `art/`

- `source/media/`: fuentes usadas por herramientas y pruebas: icono, cajas de figuras y los siete estados aprobados de Adri SSJ.
- `character-skins/`: hojas de trabajo, referencias y contratos de revisiones aprobadas de skins.
- `character-outlines/`: originales recuperables y manifiesto de la reparación de bordes.
- `editor-saves/`: materiales de trabajo del editor; las etapas publicadas se guardan en `src/levels/editor-saved/`.
- `media-backups/`: se crea al ejecutar el optimizador actualizado. Conserva la entrada vigente de `public/` por su hash y registra qué salida ya ha sido procesada.

Estas carpetas sirven para recuperar trabajo, reproducir procesos de edición y validar que una revisión artística no haya cambiado por accidente. No es necesario copiarlas al alojamiento del juego. Se conservan las entradas de herramientas y pruebas; las imágenes históricas sin consumidor activo se han eliminado.

El [inventario completo por uso](USOS.md) distingue fuentes de herramientas y contratos de pruebas, con una fila por imagen. Se actualiza con `node scripts/qa/audit-art.mjs`. Se han retirado 135 imágenes históricas, el audio antiguo del menú, el texto de referencia del cartel de Popeye y los seis montajes de comparación/previsualización. Las futuras salidas de revisión se guardan en `reports/ui-review/character-packaging/` y están excluidas de Git.

## Cambiar una imagen

1. Sustituye el archivo de `public/` manteniendo nombre y extensión.
2. Recarga el juego para verlo; compila y publica para llevarlo a GitHub Pages.
3. No necesitas sustituir también una copia de `art/source/media/` para que se muestre.

`npm run dev`, `npm run build` y el optimizador actualizado **no restauran automáticamente imágenes antiguas de `art/source/media/`**. No hay sincronización bidireccional automática entre las dos carpetas.

## Optimizar sin recuperar una versión obsoleta

`npm run optimize:media` procesa los mapas y revisa todos los MP3 de `public/audio/`. Para el audio solo considera retirar etiquetas ID3 grandes si el PCM decodificado se mantiene idéntico. Usa `npm run audit:audio` para revisar los MP3 sin publicar cambios. El optimizador hace una copia recuperable antes de publicar y solo publica una salida si pesa menos. Si el autor cambia el archivo durante la optimización, la publicación se cancela para no pisarlo.

Los sprites de personajes quedan fuera de ese comando para preservar sus píxeles, transparencia y revisiones aprobadas. Tampoco se ejecuta una reparación de contorno como efecto secundario.

Los comandos de generación, empaquetado o reparación de personajes son herramientas de edición explícitas: pueden generar nuevas imágenes desde sus referencias. No forman parte del arranque ni de la compilación normal; comprueba el origen elegido antes de ejecutarlos.

Los dos empaquetadores de hojas antiguas respetan las revisiones registradas en `current-art.json`: no reemplazan sus sprites ni sus recortes por los de una hoja anterior.

## Revisiones verificadas

`character-outlines/manifest.json` conserva el contrato y los originales históricos de 72 PNG. Una revisión artística completa no se valida contra los píxeles de la ilustración antigua.

`character-skins/current-art.json` registra la revisión vigente de Adri SSJ: sus siete estados, dimensiones, hashes de publicación y de sus fuentes, y la región de cabeza compartida al caminar. Las pruebas verifican también transparencia, proporciones, color y el contenido publicado frente a su fuente actual. Los demás personajes conservan sus contratos anteriores.

Cuando se aprueba una revisión artística nueva debe actualizarse su contrato y conservarse su procedencia; no se deben eliminar esas comprobaciones para ocultar diferencias.
