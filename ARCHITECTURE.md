# Arquitectura de Mega RAMP

Estado documentado: 9 de diciembre de 2026. La descripción funcional y los comandos están en [README.md](README.md).

## Flujo de ejecución

1. `src/main.ts` carga los estilos, crea `Game` y gestiona el título de la pestaña.
2. `Game` coordina renderizador, cámara, entrada, físicas, progreso, HUD y menús. El bucle principal respeta 30/60 FPS y renderiza la escena 3D durante juego/editor.
3. `UIManager` muestra pantallas y mantiene la transición de nubes mientras se preparan sus recursos. `LevelEditor` y el hub de minijuegos se importan al abrirlos.
4. Rapier se importa e inicializa bajo demanda en `PhysicsWorld.waitForReady()`. Entrar al mapa anticipa la preparación del juego.
5. `LevelLoader` combina la definición registrada y los guardados locales/publicados según su versión. `PreparedLevel` mantiene los datos de un nivel de diez etapas y detecta cambios locales.
6. `LevelBuilder` construye la etapa; el editor utiliza el mismo constructor y los mismos modelos. `Renderer.prepareScene()` prepara materiales y compila antes de descubrir la escena.

Durante esa compilación asíncrona, `MaterialDisposalGuard` aplaza las solicitudes de liberar materiales hasta que finalice el sondeo de programas de Three.js. Así se puede cancelar la carga y volver al menú inmediatamente sin invalidar un programa que el compilador aún consulta. Las solicitudes se liberan al terminar, también si la preparación falla; no añade trabajo por fotograma.

Los modelos de decoraciones quedan en la carga diferida de `LevelBuilder`, fuera de la entrada del menú. Las pequeñas funciones compartidas se separan de los modelos al compilar: no se agrupan todos los archivos de un mundo en el mismo chunk. Entrar al mapa anticipa esa carga mientras se elige nivel; las definiciones de cada uno de los 32 niveles siguen siendo independientes. `scripts/check-level-bundles.mjs` comprueba ambas fronteras en la compilación.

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

`SceneQuality` registra altas, bajas y cambios de material sin recorrer todos los materiales en cada fotograma. `StaticInstances` agrupa únicamente decoraciones estáticas compatibles; conserva sus fuentes de raycast y las colisiones. Algunos modelos complejos disponen de índice espacial para raycasts.

Paletas, niebla y efectos están definidos en `ArtDirection`, `BackdropHaze`, `WorldAtmosphere` y sus módulos asociados. La lluvia 3D está reservada a calidad alta. Las preferencias de movimiento reducido disminuyen los efectos; no hay una opción independiente de efectos visuales en el menú.

## Memoria y carga

- Las diez etapas se preparan como datos y recursos comunes; sus diez escenas físicas no se mantienen construidas simultáneamente.
- Cada etapa se construye y compila durante su propia transición.
- `disposeStageResources` libera materiales, geometrías, instancias y texturas propias, preservando las compartidas.
- Las cachés de texturas, retratos, panoramas e imágenes tienen políticas y límites; las referencias activas y algunos recursos pequeños permanecen protegidos.
- Los módulos ya importados de los niveles permanecen en la caché del navegador. La memoria no debe interpretarse como una única escena completamente descargada al cambiar de mundo.
- Una pérdida del contexto WebGL principal pausa la partida y prepara de nuevo los recursos. El área de prueba de personajes tiene un renderizador independiente y merece su propia comprobación de recuperación.

El diagnóstico local de entradas de etapa se consulta con:

```js
console.table(window.megaRampDiagnostics.loading())
```

Incluye tiempos de construcción/compilación y contadores de recursos; no mide por sí solo el coste GPU por fotograma ni las pausas de una sesión larga.

## Progreso, tiempos y audio

`ProgressionManager`, `ProgressionData` y `ProgressBackup` gestionan récords, medallas, skins, minijuegos y JSON exportados. La clave heredada `monkey-ball-progress-v1` se conserva para no perder compatibilidad con partidas existentes.

Los récords de tiempo y colección son independientes. Los tiempos bomba y retos por etapa están en `StageTimeLimits.json`; los de platino por nivel completo, en `src/config/medal-times.json`. El campo `admin` habilita herramientas de desarrollo locales.

`AudioManager` coordina música de archivos, alternativa sintetizada y efectos. `AudioMix` contiene los ajustes de ganancia. `ResultAudio` mantiene un canal de avisos independiente para que navegar no corte win/lose. La configuración de asignaciones está en `src/config/music.json`; la guía es [docs/musica.md](docs/musica.md).

Los minijuegos tienen un bucle Canvas 2D propio con `FramePacer`; no necesitan crear otro mundo Rapier. La selección de personajes sí utiliza una vista 3D independiente, limitada también a 30/60 FPS. `FrameRateMeter` mide la cadencia de cada bucle activo para el indicador; esta medición es independiente del ajuste automático de resolución. `MotionPreference` observa los cambios de movimiento reducido del sistema y retira su suscripción al destruir el juego. La versión visible se obtiene de `package.json` (1.0.0).

## Criterios de mantenimiento

- Conservar los diseños guardados, IDs y posiciones al realizar optimizaciones del motor.
- Compartir geometría y reglas entre editor y juego; comprobar la paridad después de cambios visuales o físicos.
- Usar pools y temporales reutilizables para efectos continuos; reservar la construcción de geometría para la carga.
- Medir CPU, GPU, carga y memoria por separado antes de atribuir una mejora a los FPS.
- Mantener actualizados los contratos de los recursos cuando cambien resolución, encuadre o expresiones de una skin.
- Ejecutar TypeScript, pruebas, lint y build; conservar los fallos reales en los informes en vez de silenciarlos.

La revisión vigente, sus límites y los problemas encontrados se detallan en [docs/auditoria-2026-12-09.md](docs/auditoria-2026-12-09.md).
