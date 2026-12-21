# Herramientas históricas de Mega RAMP

Se trasladaron desde `scripts/` para la Beta 2.0.5. No forman parte de la compilación ni del flujo habitual de pruebas.

- Los seis scripts de coleccionables corresponden a la auditoría, propuesta, generación y revisión de posiciones.
- `package-character-skins.cjs` y `package-scary-skins.cjs` empaquetaban variantes de personajes.
- `prepare-stage-times.mjs` preparaba tiempos de etapa y `split-editor-saved.mjs` migraba los datos del editor.

Conservan rutas relativas a la raíz del proyecto. Antes de repetir una migración, revisa las entradas y salidas en una copia de trabajo aislada. Algunas herramientas sobrescriben archivos o eliminan datos del formato anterior.
