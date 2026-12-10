# Comprobaciones y datos de trabajo

Esta carpeta no se publica con el juego. Contiene resultados, herramientas de revisión y algunas entradas de pruebas o de procesos de edición.

## Archivos que se conservan

- `coleccionables-mundos-1-8.json` y `collectibles-correction-audit.json`: los leen las pruebas de balance y soporte de coleccionables.
- Los datos de entrada de las herramientas de coleccionables y las copias de migraciones: permiten reproducir esas operaciones; no son recursos del juego.
- Los HTML y MJS de `qa/` y `ui-review.html`: preparan escenas y ejecutan revisiones visuales. Los comandos de `scripts/qa/` utilizan esas páginas.
- Los resultados JSON y documentos: dejan constancia de las comprobaciones realizadas.
- `partidas/`: contiene una partida exportada del usuario; no se elimina como salida de pruebas.

## Salidas regenerables

`ui-review/` conserva una lámina por nivel, de `M1-N1.png` a `M8-N4.png`. Cada lámina contiene las diez etapas en dos columnas y cinco filas, en orden E1–E10. Para completar las que falten, inicia `npm run qa:serve` y ejecuta `node reports/qa/build-level-atlas.mjs`. La opción `--refresh` regenera las 32.

Las capturas PNG/JPG/WebP y los logs antiguos se han eliminado. Las comprobaciones pueden volver a generarlos, pero `.gitignore` los excluye para evitar que se acumulen en el repositorio. Los archivos ya publicados en commits anteriores permanecen en el historial de Git.

`qa/resource-cleanup.json` registra los archivos retirados y su tamaño. Se conservan las herramientas que generan las capturas; el juego, el editor y los minijuegos usan sus recursos de `public/`.

La limpieza posterior de informes de pruebas antiguos y cachés temporales queda registrada en `qa/unused-cleanup.json`. Las 32 láminas de `ui-review/` se incluyen en Git para que la galería del README pueda mostrarlas al publicar el repositorio.
