# Arquitectura de Mega RAMP

Beta 2.0.12. La descripción funcional y los comandos están en [README.md](README.md).

La presentación general de una etapa obtiene el encuadre de entrada de `Camera.stageEntryPose`. `StageIntroPlan` comprueba la trayectoria de la cámara contra las mallas al preparar la toma. El museo, Big Ben y el recorrido especial de Japón conservan sus planes propios. Durante la partida se mantienen las comprobaciones de obstáculos en tiempo real.

En calidad alta, solo el dibujo de preparación bajo la cubierta usa un recorte temporal. Antes del primer dibujo visible se restaura el estado del renderizador. La transición de menús espera a que se presente la cubierta y cuenta con una animación de respaldo si se interrumpe la nativa.

## Flujo de ejecución

1. `src/main.ts` carga los estilos, crea `Game` y gestiona el título de la pestaña.
2. `Game` coordina renderizador, cámara, entrada, físicas, progreso, HUD y menús. El bucle principal respeta 30/60 FPS y renderiza la escena 3D durante juego/editor.
3. `UIManager` muestra pantallas y mantiene la transición de nubes mientras se preparan sus recursos. `LevelEditor` y el hub de minijuegos se importan al abrirlos.
4. Rapier se importa e inicializa bajo demanda en `PhysicsWorld.waitForReady()`. Entrar al mapa anticipa la preparación del juego.
5. `LevelLoader` combina la definición registrada y los guardados locales/publicados según su versión. `PreparedLevel` mantiene los datos de un nivel de diez etapas y detecta cambios locales.
6. `LevelBuilder` construye la etapa; el editor utiliza el mismo constructor y los mismos modelos. `Renderer.prepareScene()` prepara materiales y compila antes de descubrir la escena.

Durante esa compilación asíncrona, `MaterialDisposalGuard` aplaza las solicitudes de liberar materiales hasta que finalice el sondeo de programas de Three.js. Así se puede cancelar la carga y volver al menú inmediatamente sin invalidar un programa que el compilador aún consulta. Las solicitudes se liberan al terminar, también si la preparación falla; no añade trabajo por fotograma.

Los modelos de decoraciones quedan en la carga diferida de `LevelBuilder`, fuera de la entrada del menú. Las pequeñas funciones compartidas se separan de los modelos al compilar: no se agrupan todos los archivos de un mundo en el mismo chunk. Entrar al mapa anticipa esa carga mientras se elige nivel; las definiciones de cada uno de los 32 niveles siguen siendo independientes. `scripts/check-level-bundles.mjs` comprueba ambas fronteras en la compilación.

## Mapa de selección

`OverworldMap` separa cuatro capas: `media` (imagen o vídeo original y nubes), `depth` (atmósfera precalculada y luz focal), `markers` (hubs, niveles y destellos) y `hud` (controles y panel fijos). Los gestos táctiles y la rueda solo actualizan el estado objetivo; un único `requestAnimationFrame` aplica el último estado y escribe únicamente las propiedades CSS que cambian. En dispositivos táctiles los pines se proyectan en el viewport (`screenPins`) sin medir el layout en cada fotograma. Hubs y niveles se reconcilian por `id` y el lienzo de nubes solo se repinta cuando cambia su estado; su deriva es una única animación CSS de transformación sobre el compositor (mismo vaivén de 10 s que 2.0.11, un poco más amplio, con traslación y escala suave), sin filtros ni trabajo por fotograma, pausada al ocultar la pestaña y desactivada con calidad baja, mapa estático o movimiento reducido.

La atmósfera es una capa de gradientes precalculados con bruma azulada, viñeta y una luz cálida que sigue al mundo seleccionado; su intensidad depende de `--map-dof`, calculado por zoom. Sobre el mapa y las nubes (y siempre bajo los marcadores) aplica también un grano estático de papel y tinta con una textura 256×256 repetida, sin animación, filtros ni modos de mezcla, que gana presencia al acercar para disimular la ampliación del vídeo y unificar el acabado como un atlas grabado. No se aplica `backdrop-filter` ni desenfoque global sobre el vídeo: los marcadores y sus textos quedan siempre nítidos. El tratamiento de color original de imagen y vídeo se conserva porque mantiene la ruta de composición filtrada de Chrome, claramente más rápida en GPU integrada.

## Contenido y publicación de etapas

Hay 8 mundos × 4 niveles × 10 etapas. Las definiciones están en `src/levels/world-WW/level-NN-stages.ts`; los diseños guardados se publican en 32 JSON de `src/levels/editor-saved/`.

`StageRegistry` importa cada nivel por separado y registra sus etapas. `BakedStages.ts` conserva una agregación estática usada por las pruebas; el juego y el editor usan el registro diferido.

Los plugins de Vite tienen responsabilidades distintas:

- `editor-stage-sync`: añade el puente de guardado en desarrollo y escribe los diseños locales en el proyecto. El endpoint de escritura acepta la conexión local; no existe en la compilación publicada.
- `editor-stage-fragments`: permite compartir fragmentos concretos sin importar otro nivel completo.
- `music-catalog`: construye el catálogo de archivos de audio disponibles sin empaquetar el contenido binario dentro del JavaScript.

`ProjectStageSync.ts` es una entrada inyectada en HTML por el plugin de desarrollo: que no aparezca importada desde `main.ts` no la convierte en código sin uso.

## Renderizado y físicas

Three.js dibuja los modelos y los sprites; Rapier mantiene cuerpos, colisiones y mecanismos. Los objetos visuales no sustituyen por sí solos a sus colliders. Los cambios en un modelo compartido deben conservar la correspondencia física y verificarse en juego y editor.

| Perfil | Sombras | Límites de salida |
|---|---|---|
| Bajo | Sin sombras dinámicas | Hasta 1280 × 720, ratio máximo 0,75 |
| Medio | Una direccional de 1024 px | Hasta 1600 × 900, ratio máximo 1 |
| Alto | Tres cascadas de 2048 px | Hasta 1920 × 1080, ratio máximo 2 |

Son techos de presupuesto, no una resolución fija garantizada: `graphicsPixelRatio` tiene en cuenta el tamaño de pantalla y `PerformanceManager` puede reducir la escala de resolución.

El personaje dentro de la bola es un billboard con recorte alfa (`alphaToCoverage`), de modo que el borde se suaviza con el antialiasing que ya pide el renderer sin añadir dibujados. Cuando la cámara de persecución se aleja con la velocidad, `Player.updateSpriteScale` agranda el billboard como máximo un 9 %, siempre dentro del cristal, para que la imagen no pierda legibilidad sin cambiar el encuadre ni la resolución.

`SceneQuality` registra altas, bajas y cambios de material sin recorrer todos los materiales en cada fotograma. `StaticInstances` agrupa únicamente decoraciones estáticas compatibles; conserva sus fuentes de raycast y las colisiones. Algunos modelos complejos disponen de índice espacial para raycasts.

Paletas, niebla y efectos están definidos en `ArtDirection`, `BackdropHaze`, `WorldAtmosphere` y sus módulos asociados. La lluvia 3D usa un presupuesto de gotas distinto en calidad baja, media y alta. Las preferencias de movimiento reducido disminuyen los efectos; no hay una opción independiente de efectos visuales en el menú.

### Agua y fluidos

- `Game.enterStage` dibuja una vez, tras la portada o el flash, los pools ocultos de salpicadura y de partículas de impacto. El primer contacto real reutiliza pipeline, VAO y estado ya creados, sin el tirón inicial.
- `WaterWaveSimulator` duerme cuando la superficie simulada baja de 2 mm y se despierta con `disturb`; la ola ambiente analítica sigue animando el agua mientras el solver está en reposo.
- La deformación visual se limita por `waterVisualHz` (20/30/60) y por distancia al jugador, pero un impacto fuerza la actualización inmediata de su grupo. `sampleHeightAndSlope` obtiene altura y gradiente en una sola pasada.
- Agua y miel comparten solver con distinta amortiguación, altura máxima y escala visual; la miel es más densa y baja, sin cambiar el arrastre ni el gameplay.
- En el Sella, `SellaWater` conserva el segmento del río entre consultas, desvanece la ola simulada en el borde de su ventana móvil y solo recalcula la malla a la frecuencia visual elegida.
- El tinte subacuático conserva sus colores, pero usa gradientes estáticos y una transición solo de `opacity` con `contain: paint`; no repinta sombras interiores ni patrones animados.

## Memoria y carga

- Las diez etapas se preparan como datos y recursos comunes; sus diez escenas físicas no se mantienen construidas simultáneamente.
- Cada etapa se construye y compila durante su propia transición.
- `disposeStageResources` libera materiales, geometrías, instancias y texturas propias, preservando las compartidas.
- En producción y en un contexto seguro, `src/main.ts` registra `game-cache.js`. El service worker separa los archivos de arranque de los recursos descargados durante el uso. Estos últimos se identifican por URL y huella de contenido y tienen límites de 220 archivos, 120 MiB en total y 10 MiB por archivo. Las solicitudes parciales de tipo `Range` quedan fuera de esta caché.
- Las cachés de texturas, retratos, panoramas e imágenes tienen políticas y límites. Las referencias activas y algunos recursos pequeños permanecen protegidos.
- Los módulos ya importados de los niveles permanecen en la caché del navegador. La memoria no debe interpretarse como una única escena completamente descargada al cambiar de mundo.
- Una pérdida del contexto WebGL principal pausa la partida y prepara de nuevo los recursos. El área de prueba de personajes tiene un renderizador independiente y merece su propia comprobación de recuperación.
- La caché atrás/adelante (bfcache) conserva la página viva: `pagehide` pausa sin destruir, `pageshow` con `persisted` rehace el tamaño del lienzo, reinicia el reloj y el bucle, y dibuja un fotograma para que nunca quede en negro. Solo un cierre real (`pagehide` sin `persisted`) destruye el juego. Si el contexto WebGL no vuelve, aparece un aviso con un botón «Recargar» con el estilo del juego.

El diagnóstico local de entradas de etapa se consulta con:

```js
console.table(window.megaRampDiagnostics.loading())
```

Incluye tiempos de construcción/compilación y contadores de recursos; no mide por sí solo el coste GPU por fotograma ni las pausas de una sesión larga.

## Celebración de meta y cambio de etapa

- La meta conserva la órbita de cámara 360°, los colores y el confeti. El teletransporte anima únicamente `transform` y `opacity` sobre capas de tamaño fijo; nunca `width`/`height` ni gradientes cónicos gigantes.
- El flash se retiene opaco mientras se destruye y construye la etapa siguiente, y se funde después de dibujar el primer fotograma de la nueva etapa. La intro cinematográfica se revela debajo del fundido, sin congelar el último fotograma.
- El HUD (vidas, tiempo, etapa y pausa) y el indicador de FPS siguen visibles por encima del flash. El confeti continúa cayendo durante el cambio y se cancela solo al ocultar el HUD. Una pausa pedida durante la carga se aplica al reanudar el juego.
- Presupuesto de confeti por calidad: bajo ~60 partículas a 30 FPS y sin estrellas; medio ~100; alto ~135 (hasta 170 en reto). El lienzo se limita a ~1150 px de lado y se estira por CSS, y cada partícula usa `setTransform` en vez de `save`/`restore`.
- `PerformanceManager` no ajusta la resolución durante la intro ni el outro, para que un efecto 2D no provoque un cambio de resolución del WebGL.
- La textura `happy` del personaje se sube a la GPU al cargar la etapa, antes de que la meta la necesite.

## Progreso, tiempos y audio

`ProgressionManager`, `ProgressionData` y `ProgressBackup` gestionan récords, medallas, skins, minijuegos y JSON exportados. La clave heredada `monkey-ball-progress-v1` se conserva para no perder compatibilidad con partidas existentes.

Los récords de tiempo y colección son independientes. Los tiempos bomba y retos por etapa están en `StageTimeLimits.json`; los de platino por nivel completo, en `src/config/medal-times.json`. El campo `admin` habilita herramientas de desarrollo locales.

`AudioManager` coordina música de archivos, alternativa sintetizada y efectos. `AudioMix` contiene los ajustes de ganancia. `ResultAudio` mantiene un canal de avisos independiente para que navegar no corte win/lose. Las pistas de los 32 niveles están asignadas en `src/config/music.json`; la guía es [docs/musica.md](docs/musica.md).

Los minijuegos tienen un bucle Canvas 2D propio con `FramePacer`; no necesitan crear otro mundo Rapier. La selección de personajes sí utiliza una vista 3D independiente, limitada también a 30/60 FPS. `FrameRateMeter` mide la cadencia de cada bucle activo para el indicador; esta medición es independiente del ajuste automático de resolución. `MotionPreference` observa los cambios de movimiento reducido del sistema y retira su suscripción al destruir el juego. El menú muestra la versión declarada en [package.json](package.json).

## Criterios de mantenimiento

- Conservar los diseños guardados, IDs y posiciones al realizar optimizaciones del motor.
- Compartir geometría y reglas entre editor y juego; comprobar la paridad después de cambios visuales o físicos.
- Usar pools y temporales reutilizables para efectos continuos; reservar la construcción de geometría para la carga.
- Medir CPU, GPU, carga y memoria por separado antes de atribuir una mejora a los FPS.
- Mantener actualizados los contratos de los recursos cuando cambien resolución, encuadre o expresiones de una skin.
- Ejecutar TypeScript, pruebas, lint y build; conservar los fallos reales en los informes en vez de silenciarlos.

La [auditoría del 9 de diciembre](docs/auditoria-2026-12-09.md) conserva los resultados históricos de aquella revisión.
