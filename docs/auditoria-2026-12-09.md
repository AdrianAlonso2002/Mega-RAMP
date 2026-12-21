# Revisión general de Mega RAMP · 9 de diciembre de 2026

> **Documento histórico.** La Beta 2.0.4 supera varias conclusiones de esta revisión. Los 32 niveles tienen pistas asignadas en [music.json](../src/config/music.json), [main.ts](../src/main.ts) registra el service worker en producción en contextos seguros y [package.json](../package.json) declara la versión 2.0.4. Consulta la [arquitectura](../ARCHITECTURE.md) para el funcionamiento actual.

> Limpieza posterior autorizada: se han retirado 135 imágenes históricas de `art`, 467 capturas, 29 logs, una copia obsoleta de la música del menú y un texto de referencia sin consumidor. Son 633 archivos y 237,13 MiB. Se conservan las 94 imágenes usadas por herramientas/pruebas, los datos necesarios de `reports`, los resultados JSON, las páginas/scripts de comprobación y la partida exportada. Los tamaños iniciales y las referencias a capturas/logs de esta auditoría describen el estado anterior. Las capturas de suites duplicadas mencionadas más abajo también son históricas y se retiraron en una limpieza posterior; se conserva `reports/qa/final-flow-tests.json` como ejecución completa más reciente. Detalle: `reports/qa/resource-cleanup.json` y [reports/README.md](../reports/README.md).

Revisión del código, recursos, carga, renderizado, audio, guardados, editor, minijuegos, documentación, pruebas y compilación. Se han conservado los diseños de las etapas, las físicas, los tiempos y las imágenes que el autor está actualizando.

## Correcciones aplicadas después de la auditoría

Esta sección describe el seguimiento solicitado; las cifras y los cuatro fallos de la auditoría inicial se conservan debajo como referencia histórica.

**Resultado final del seguimiento:** 1.408 pruebas correctas y 0 fallos; TypeScript, build y lint correctos. Chrome confirma 6 comprobaciones de interfaz, 3 de materiales, 25 de ejecución y paridad en las 320 etapas/5.981 objetos. Permanece el aviso previo del tamaño de Rapier.

- Contratos de arte revisados: los PNG se decodifican con Sharp sin asumir filtros ni 512 px para todas las skins; las revisiones nuevas tienen procedencia explícita. Los archivos históricos conservan su prueba de interior y copia recuperable. Adri SSJ valida sus siete estados, alfa, colores, proporciones y cabeza idéntica en las dos poses de movimiento.
- Contrato de música actualizado a los factores de `AudioMix`, conservando pruebas de conexiones, volúmenes del usuario y liberación de canales.
- `optimize:media` usa las imágenes vigentes de `public/`, no los originales antiguos de `art/source/media/`. Guarda entradas por hash, evita conversiones repetidas y detecta cambios concurrentes. Los sprites y su contorno no se modifican como efecto secundario.
- El indicador de FPS utiliza mediciones del bucle activo; el ajuste de resolución sigue siendo independiente. La preferencia de movimiento reducido se actualiza sin recargar y su suscripción se libera al cerrar el juego.
- Paquete y menú comparten la versión **1.0.0** desde `package.json`.
- Madera, piedra y comida comparten el programa de su shader de detalle, manteniendo sus uniformes y materiales independientes. En la escena comparativa de Chrome se pasó de **3 programas a 1**, con **0 píxeles diferentes** y sin errores WebGL. Esto reduce duplicación/compilación; no constituye una medición de mejora de FPS en todos los niveles.

Evidencia del seguimiento: `reports/qa/project-fixes-tests.json`, `project-fixes-build.log`, `project-fixes-lint.log`, `live-interface.json` y `material-programs.json`. La documentación de la carpeta artística está en [art/README.md](../art/README.md).

### Seguimiento: arranque y clasificación del arte

La agrupación manual por carpeta de mundo hacía que una pequeña función compartida arrastrara modelos completos al paquete inicial. Se ha retirado esa agrupación, conservando los 32 chunks independientes de etapas. El grafo inicial pasa de **12 a 5 módulos**, de **1.706.199 a 1.396.623 bytes** y de **449.664 a 335.281 bytes gzip** (**25,4 % menos comprimido**). Las cifras comparan la misma revisión antes y después del ajuste de chunks; son JavaScript, no el total de recursos de la página. Rapier, editor, etapas y fábricas completas de modelos quedan fuera del grafo inicial; la preparación se anticipa al entrar al mapa.

`scripts/check-level-bundles.mjs` comprueba también esta frontera de arranque. Evidencia: `reports/qa/startup-before.json`, `startup-after.json` y `startup-build.log`. Chrome verifica seis comprobaciones sobre la compilación real: intro, menú, opciones y personajes sin modelos completos/Rapier, preparación al entrar al mapa y carga de M1-N1-E1 sin errores (`reports/qa/startup-browser.json`). El aviso previo de tamaño de Rapier permanece. Tras la limpieza y separación, siguen pasando las **1.408 pruebas**, TypeScript y lint (`startup-art-tests.json`, `startup-art-lint.log`).

Se han retirado seis montajes de comparación/previsualización sin consumidores (**7.769.285 bytes**). Las **229 imágenes restantes de art** están clasificadas individualmente en [art/USOS.md](../art/USOS.md): 79 para pruebas/recuperación, 15 fuentes de herramientas y 135 referencias históricas. Ninguna se publica directamente. Las salidas futuras de empaquetado van a `reports/ui-review/character-packaging/`; los empaquetadores respetan los sprites y recortes de las revisiones aprobadas. Se ha comprobado ejecutándolos en una copia temporal: los siete estados de Adri SSJ y sus recortes permanecen intactos.

Las canciones, tiempos bomba, diseños y físicas permanecen como estaban.

## Resultado inicial de las comprobaciones

| Comprobación | Resultado |
|---|---|
| `npm test` | **1.391 correctas y 4 fallidas**, de 1.395 pruebas |
| TypeScript, ejecutado por `npm run build` | Sin errores |
| `npm run build` | Correcto; aviso de tamaño de Rapier compat |
| ESLint sobre `src`, `scripts`, `tests` y Vite | 0 errores y 0 avisos |
| Comparación de geometría juego/editor | **320 etapas, 5.981 objetos, sin diferencias detectadas** |
| Separación de paquetes de niveles | **32/32**, sin importar otro nivel completo estáticamente |
| Pruebas de ejecución en Chrome | **25 comprobaciones correctas**, sin errores ni avisos registrados |

La prueba de ejecución incluye arranque diferido de físicas, entrada a los ocho mundos, cambio de etapa, pérdida/restauración de WebGL, contactos de la canoa y celebración de meta. La comparación juego/editor comprueba la construcción geométrica; no sustituye a jugar cada recorrido ni a revisar visualmente todas sus animaciones.

Las capturas y pruebas de navegador usan Chrome de Windows con perfil temporal y renderizado de software cuando corresponde. **No se han medido aquí FPS ni temperatura en un Android/iPhone físico**, ni se ha certificado Safari o cada posible dispositivo. Tampoco se ha hecho una auditoría de permisos de todas las músicas/imágenes.

Evidencia:

- Suite completa: captura histórica `reports/qa/project-audit-tests.json` (retirada en la limpieza posterior).
- [ESLint](../reports/qa/project-audit-lint.json).
- [Compilación](../reports/qa/project-audit-build.log).
- [Inventario](../reports/qa/project-audit-inventory.json).
- [Juego/editor](../reports/qa/editor-parity.json).
- [Paquetes por nivel](../reports/editor-saved-bundle-split.json).
- [Ejecución y carga](../reports/qa/runtime.json).

## Problemas comprobados y cómo abordarlos

### 1. Actualizar los contratos de las imágenes y de audio

Los cuatro fallos actuales son:

| Archivo | Fallos | Causa observada y corrección propuesta |
|---|---:|---|
| `tests/character-outline-assets.test.js` | 1 | El manifiesto de hashes conserva la versión anterior de Adri SSJ. Separar las revisiones artísticas: mantener la garantía de contorno para las imágenes que no cambiaron y registrar el nuevo conjunto con su procedencia y contrato propio. |
| `tests/character-skin-assets.test.js` | 2 | Exige PNG de 512 px y un lector que asume filtro PNG 0; Adri SSJ ahora utiliza 1024 px y PNG válidos con otros filtros. También contiene un contrato antiguo de identidad de píxeles de los dos sustos. Decodificar con una librería PNG real, comprobar dimensiones por conjunto y validar el nuevo registro de cabezas sin imponer que dos expresiones distintas sean idénticas. |
| `tests/minigame-music.test.ts` | 1 | Sigue esperando factores 0,32 para música y 0,35 al restaurar efectos. La mezcla actual usa 0,22 y 0,55, centralizados en `AudioMix.ts`. Actualizar el contrato y mantener las comprobaciones de conexión/liberación del canal. |

No se han cambiado esas pruebas, los sprites ni el audio para convertir esta revisión en un resultado artificialmente verde. Hay que resolver estos contratos antes de convertir la suite en requisito obligatorio de publicación.

### 2. El optimizador puede recuperar imágenes antiguas

`npm run optimize:media` lee los originales de `art/source/media/`. Si una imagen nueva solo se sustituye en `public/`, puede sobrescribirla con el original antiguo cuando su salida resulte más pequeña. También ejecuta la reparación de contornos de personajes.

**Propuesta:** distinguir explícitamente importar una imagen nueva, optimizar una fuente vigente y publicar su salida; detectar cambios de hash y ofrecer primero un informe de diferencias. Durante la revisión de imágenes, actualizar la fuente correspondiente o no ejecutar ese comando. No eliminar `art/` sin revisar estas dependencias.

### 3. La publicación no ejecuta pruebas

`.github/workflows/pages.yml` ejecuta `npm ci` y build, pero no Vitest ni lint. Por tanto una compilación correcta puede publicar un proyecto con regresiones detectables por pruebas.

**Propuesta:** una vez corregidos los cuatro contratos, añadir las comprobaciones de código y pruebas antes de publicar `dist`. Mantener los tests pesados de navegador en un trabajo aparte; los scripts actuales de captura asumen Chrome instalado en Windows y necesitan adaptarse para ejecutarse en Linux/CI.

### 4. Indicador de FPS fuera del juego

`Game.loop` sigue refrescando el indicador en menús, pero llama a `PerformanceManager.update(..., active=false)` cuando no se dibuja juego/editor. Esa clase no toma una medición nueva en ese estado y `getFPS()` conserva el último valor.

**Propuesta:** separar el contador visible de FPS de la lógica que reduce resolución. El contador puede medir la cadencia del bucle activo y mostrar claramente si corresponde al juego, a la vista de personajes o a un minijuego. No interpretar un 60 congelado en un menú como medición de la animación del mapa.

### 5. Dos detalles de coherencia

- El paquete declara `0.1.0`, mientras el pie del menú muestra `Versión 1.0.0`. Usar una única fuente para la versión pública antes del lanzamiento.
- `Game` consulta movimiento reducido al inicializar, sin suscribirse después al cambio de esa preferencia. CSS sí reacciona al cambio del sistema; los efectos controlados por JavaScript requieren recargar. Añadir la suscripción y retirarla al destruir el juego.

## Optimización con más beneficio potencial

### Descarga y recursos: prioridad alta

El contenido de `public/` ocupa **81,63 MiB** y se copia a `dist/`. No se descarga todo al entrar: cada pantalla/etapa solicita lo necesario.

| Grupo | Peso en disco |
|---|---:|
| Audio | 25,74 MiB |
| Imágenes de mundos/niveles y vídeo de mapa | 21,65 MiB |
| Sprites y expresiones | 30,53 MiB |
| Recursos de minijuegos | 1,07 MiB |

- Preparar variantes de mapa adecuadas para iconos, descripción y panorama. Ahora una miniatura puede solicitar el mismo JPG de 1200×896 que otra vista grande. Comparten caché, pero la primera petición sigue siendo grande. Los iconos pequeños se beneficiarían de imágenes específicas.
- Comparar WebP/AVIF/JPEG con las imágenes nuevas, incluyendo alfa y bordes de personajes. No convertir automáticamente todos los originales ni prometer ahorro sin medir la calidad.
- El mapa general mide 4128×2304: son unos **36,3 MiB RGBA** si se decodifica a cuatro canales, independientemente de sus 2,1 MiB de JPG. Probar una variante menor para móvil conservando legibilidad al acercarse.
- Ajustar sonoridad, duración y tasa de bits de las canciones definitivas. Los tres MP3 de minijuegos suman aproximadamente **13,9 MiB**; cada uno está entre 3,8 y 5,6 MiB. No son un fallo, pero muestran la importancia de fijar presupuesto antes de añadir las 32 canciones.
- No se han encontrado duplicados binarios de recursos públicos que merezca eliminar: la única coincidencia es la de dos `.gitkeep` vacíos.

### Primera entrada: prioridad media/alta

La compilación tiene **12 módulos JavaScript estáticos iniciales**, con **1.705.208 bytes sin comprimir** y una suma de **449.356 bytes gzip**. Es una estimación a partir de los archivos compilados; no incluye CSS, imágenes, audio, cabeceras ni la política real de compresión del alojamiento.

Aunque Rapier, el editor y las definiciones de cada nivel están diferidos, el paquete inicial conserva dependencias de módulos compartidos de los mundos 5, 6 y 7, además de Three.js y utilidades de agua/recorridos.

**Propuesta:** aislar el menú de `Game/SceneManager` mediante una frontera real de carga; preparar el juego al elegir Mundos. Evitar que utilidades de cámara, modelos o mecanismos arrastren módulos grandes solo por una función compartida. Extraer esas funciones pequeñas a módulos independientes, midiendo la diferencia del grafo compilado.

El archivo de Rapier mide **2.145.490 bytes**, unos **784.198 bytes gzip**. Se carga diferido y es el responsable del aviso de tamaño. Dividirlo a mano no implica que desaparezca el WebAssembly ni que se aceleren las físicas; no elevaría el umbral para ocultar el aviso.

### CPU/GPU durante el juego: medir antes de modificar

- Las muestras de entrada registran **162–168 llamadas de dibujo** en M1-N1-E1/E2 y menos en varias etapas iniciales de otros mundos. Son contadores de esas entradas, no un ranking de FPS. Ampliar instancias de decoraciones estáticas repetidas donde el perfil señale coste de dibujo; conservar IDs, raycasts y físicas.
- Alto usa tres mapas de sombras de 2048 px. Ya existe la alternativa media con una única sombra de 1024 px. Optimizar qué objetos pequeños emiten sombras y reutilizar geometría/materiales antes de añadir luces o efectos nuevos. Conservar la cobertura lejana solicitada en calidad alta.
- La física tiene paso fijo y las escenas no se construyen cada fotograma. La lluvia y la estela ya evitan reconstruir su geometría de forma continua. No hay motivo para sustituir estos sistemas sin una medición que lo justifique.
- La vista de personajes y los minijuegos ya respetan 30/60 FPS. El bucle general de `Game` sigue atendiendo entrada/indicadores mientras esas vistas tienen su propio bucle: se puede reducir trabajo duplicado en pantallas estáticas, midiendo batería y reactividad, sin alterar los límites elegidos.

### Memoria y estabilidad: prioridad media

`CharacterFrameCache` utiliza texturas de 1024×1024 para siete estados de la skin activa. Siete RGBA equivalen a unos **28 MiB**, aproximadamente **37,3 MiB con una cadena completa de mipmaps**, antes de otras imágenes y recursos. No es una medición exacta de VRAM: depende de la implementación del navegador/GPU.

**Propuesta:** evaluar texturas GPU de 512 px en calidad baja, manteniendo originales y alta a 1024. Reduciría a una cuarta parte ese grupo de texturas, pero requiere comprobar rostros y contornos en móvil; comprimir PNG/WebP no reduce por sí solo esta memoria GPU.

La prueba de ejecución cruzó los ocho mundos y terminó con cachés registradas de 29 texturas procedurales y 15 retratos, sin fallos de contexto. Esa muestra corta no demuestra ausencia de fugas en una sesión de una hora.

**Siguiente medición:** repetir varias rondas de mundos, cambios de skin, reinicios y minijuegos; registrar heap, geometrías, texturas y tiempos de fotograma. Medir pendientes de crecimiento tras volver al mismo estado, no confundir cachés previstas o módulos importados con fugas.

## Calidad gráfica

La dirección artística por mundo, bruma de fondo, gradación, materiales diferenciados y sombras por perfil ya existen. El mayor salto visual próximo vendría de la coherencia de los recursos, no de añadir más efectos permanentes.

1. Revisar las nuevas imágenes en su contexto: cielo y horizonte del panorama, contraste del camino, recorte en las tarjetas y exposición. Una imagen más nítida no necesita usarse sin desenfoque como fondo.
2. Mantener el suelo transitable más legible que las decoraciones y evitar que el brillo del hielo, cristal o neón oculte los bordes.
3. Revisar uniones coplanares y contacto con el suelo en movimiento, especialmente plataformas móviles. La comparación geométrica juego/editor no detecta automáticamente cada Z-fighting que solo aparece desde un ángulo.
4. Homogeneizar bordes, rugosidad y escala de detalle. Hay modelos de distinta complejidad y no todos necesitan más vértices: curvas visibles requieren suavidad; una base oculta normalmente no.
5. Evaluar las escenas con las dos curvas de tone mapping actuales: Reinhard en baja y ACES en media/alta. Las diferencias de color entre perfiles no provienen únicamente de resolución/sombras. Ajustar cualquier cambio artístico con capturas comparables de los 32 niveles.

## Limpieza y mantenimiento

- `art/` ocupa aproximadamente **193,2 MiB** y `reports/`, **120,3 MiB**. No entran en la web compilada. Archivarlos puede aligerar el repositorio y las revisiones, **no subir los FPS**.
- `ProjectStageSync.ts` se inyecta desde el plugin de Vite en desarrollo: no es código muerto.
- `BakedStages.ts` tiene consumidores de pruebas; `ShadowTexelGrid.ts` también. Se pueden mover ayudas de pruebas fuera de la ruta de producción si aporta claridad, adaptando sus consumidores. No deben borrarse basándose solo en que no aparezcan en el paquete inicial.
- `LevelBuilder.ts` tiene unas **17.654 líneas**, `LevelEditor.ts` unas **4.827** y `SpriteTextures.ts` unas **4.603**. Separarlos por responsabilidades mejoraría mantenimiento y aislamiento de carga. La separación de archivos por sí sola no garantiza más rendimiento; introducir fronteras diferidas donde tengan sentido y comprobar paridad.
- Limpiar herramientas históricas una a una: algunos scripts regeneran, migran o publican datos y no forman parte del uso diario. Están relacionados con recursos fuente; no se han eliminado sin comprobar sus dependencias y finalidad.
- Mantener las claves heredadas de guardado para preservar partidas. Un nombre interno antiguo como `monkey-ball-progress-v1` no necesita cambiarse por estética.
- Preparar un inventario de licencias/atribuciones de dependencias y contenido antes de publicar la versión final. La presente revisión no acredita derechos sobre músicas o imágenes.

## Pendientes de contenido que afectan a la salida

- **Música:** 32 asignaciones globales de nivel todavía vacías; las de los tres minijuegos sí están configuradas. Puede haber selecciones particulares en etapas del editor.
- **Tiempo bomba:** 320 entradas, entre **15 y 420 segundos**, más posibles overrides guardados. Calibrarlas con el personaje lento, colecciones completas, esperas de mecanismos y controles táctiles; separar dificultad intencional de tiempos inviables.
- **Platino:** 32 objetivos distintos para el tiempo del nivel completo. Revisarlos después de los límites bomba para que no se contradigan los objetivos de juego.
- Probar una partida nueva sin admin y el ciclo exportar/importar/reiniciar en Android e iOS reales. Ya existe implementación y cobertura automatizada, pero esa cobertura no sustituye al diálogo nativo de compartir de cada sistema.
- La instalación desde el manifiesto no incluye service worker: verificar el arranque instalado con conexión y no anunciar todavía un modo sin conexión.

## Orden propuesto

1. Corregir los cuatro contratos de prueba, el flujo seguro de actualización de recursos, el indicador de FPS y la versión visible.
2. Incorporar la música y ajustar tiempos bomba/platino; repetir las comprobaciones desde una partida nueva.
3. Añadir pruebas a la publicación y un inventario de derechos/atribuciones.
4. Medir tamaño inicial, imágenes y memoria de sprites; aplicar las optimizaciones con mayor ahorro demostrado.
5. Perfilar los mecanismos más pesados y hacer la revisión artística final en móvil real.

## Documentación actualizada en esta revisión

Se han actualizado `README.md`, `ARCHITECTURE.md`, `docs/musica.md` y las indicaciones vigentes de `docs/medallas-y-rendimiento.md`. Se ha añadido `scripts/qa/audit-project.mjs` para repetir el inventario sin modificar contenido. No se han cambiado mapas, colisiones, progreso del usuario, canciones ni tiempos de juego.
